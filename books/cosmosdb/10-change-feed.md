<!-- part: Building apps -->
# Change Feed
> The change feed is a persistent, ordered-per-partition log of inserts and updates (and optionally deletes) that lets you react to data changes without polling or dual writes.

## What the change feed is

Every container has a change feed: a sorted list of documents in the order they were modified, **per logical partition key**. There is no ordering guarantee across partitions. It is not an extra copy that you pay storage for or must enable; it is read from the container itself, and reading it costs RUs like any other read.

Key properties:

- **Persistent**: changes stay as long as the item exists (latest-version mode), so a new consumer can start from the beginning of time.
- **Per-partition ordering**: changes for one partition key value arrive in modification order.
- **Resumable**: a continuation token (or lease) marks the position.
- **At-least-once**: consumers must be idempotent. After a crash, the last batch may be redelivered.
- Inserts and updates appear. Deletes do not appear in latest-version mode (use a soft-delete flag plus TTL, or all-versions-and-deletes mode).
- Only the **latest** state of an item is delivered. If an item is updated three times between two reads, you may see only the last version.

```mermaid
flowchart LR
    A["App writes"] --> C["Container orders"]
    C --> CF["Change feed"]
    CF --> P["Change feed processor"]
    CF --> FN["Azure Function trigger"]
    CF --> PM["Pull model reader"]
    P --> V["Materialized view"]
    FN --> Q["Service Bus / Event Hubs"]
    PM --> S["Search index"]
```

## Modes: latest version vs all versions and deletes

| Aspect | Latest version (default) | All versions and deletes |
|--------|--------------------------|--------------------------|
| Items returned | Latest state of each changed item | Every create, update and delete, with metadata (`operationType`, `previous`) |
| Deletes | Not captured | Captured (including TTL expiry, marked `ttl`) |
| Intermediate updates | Can be collapsed | All preserved |
| History window | Whole life of the container | Limited to the continuous backup retention (7 or 30 days) |
| Start point | Beginning, now, or a point in time | Now or a point in time inside retention |
| Prerequisite | None | Continuous backup enabled on the account |
| SDK support | All SDKs, processor, Functions | .NET (and recent SDKs) pull model and processor, check current support |

All-versions-and-deletes returns an envelope like this:

```json
{
  "current":  { "id": "o-1001", "customerId": "c-42", "status": "paid" },
  "previous": { "id": "o-1001", "customerId": "c-42", "status": "new" },
  "metadata": {
    "operationType": "replace",
    "lsn": 4821,
    "crts": 1766000000,
    "previousImageLSN": 4810
  }
}
```

For a delete, `current` is empty and `previous` holds the removed document. Use this mode for audit trails, cache invalidation and event sourcing where a missed delete would be a bug.

## Change feed processor (.NET)

The change feed processor library hides partition management. It has four elements:

1. **Monitored container**: where changes come from.
2. **Lease container**: stores one lease document per feed range with the continuation token and the owner.
3. **Compute instance**: a host running the processor, identified by an instance name.
4. **Delegate**: your handler called with each batch.

```csharp
using Microsoft.Azure.Cosmos;

var client = new CosmosClient(endpoint, key);
Container monitored = client.GetContainer("shop", "orders");
Container leases = (await client.GetDatabase("shop")
    .CreateContainerIfNotExistsAsync("leases", "/id")).Container;

ChangeFeedProcessor processor = monitored
    .GetChangeFeedProcessorBuilder<Order>("orderProjector", HandleChangesAsync)
    .WithInstanceName(Environment.MachineName)     // unique per host
    .WithLeaseContainer(leases)
    .WithStartTime(DateTime.MinValue.ToUniversalTime())  // first run only: from the beginning
    .WithMaxItems(100)
    .WithPollInterval(TimeSpan.FromSeconds(2))
    .Build();

await processor.StartAsync();
Console.WriteLine("running, press Enter to stop");
Console.ReadLine();
await processor.StopAsync();

static async Task HandleChangesAsync(
    ChangeFeedProcessorContext ctx, IReadOnlyCollection<Order> changes, CancellationToken ct)
{
    Console.WriteLine($"lease={ctx.LeaseToken} RU={ctx.Headers.RequestCharge} n={changes.Count}");
    foreach (Order o in changes)
        await UpsertIntoViewAsync(o, ct);       // must be idempotent
}
```

**How it flows — one batch through the processor**

```mermaid
flowchart LR
  A["Poll feed range<br/>from lease continuation token"]:::step --> B{"New changes?"}:::logic
  B -->|no, 304| W["Wait poll interval<br/>2 s"]:::step
  W --> A
  B -->|yes| C["Batch of up to 100 items<br/>latest version of each"]:::data
  C --> D["Your delegate<br/>idempotent upsert into view"]:::step
  D --> E{"Delegate returned<br/>without error?"}:::logic
  E -->|yes| F["Checkpoint<br/>write new token to lease"]:::data
  E -->|throws| G["No checkpoint<br/>same batch redelivered"]:::warn
  F --> A
  G --> A
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The checkpoint is saved only after the handler succeeds. A crash or exception therefore replays the batch, which is why delivery is at least once and handlers must be idempotent.

The first argument, `"orderProjector"`, is the **processor name**. All instances sharing that name and lease container form one consumer group and split the work. A different name creates an independent consumer that reads the full feed again.

### Leases and scaling

- One lease per **feed range** (roughly per physical partition). A lease has a `Owner`, a `ContinuationToken` and a `Timestamp`.
- Instances claim leases and renew them periodically (every 17 s by default, expiring after 60 s). If a host dies, its leases expire and others take them.
- Scale-out is automatic: start more instances with the same processor name and leases get balanced. The maximum useful parallelism equals the number of leases (feed ranges). Extra instances sit idle.
- When physical partitions split, leases split too. No code change is needed.
- A checkpoint is written after your delegate returns successfully. If it throws, the batch is retried; use a dead-letter container for poison messages.

```mermaid
flowchart TD
    subgraph MON["Monitored container"]
        R1["Feed range 1"]
        R2["Feed range 2"]
        R3["Feed range 3"]
        R4["Feed range 4"]
    end
    subgraph LC["Lease container"]
        L1["lease 1 owner A"]
        L2["lease 2 owner A"]
        L3["lease 3 owner B"]
        L4["lease 4 owner B"]
    end
    R1 --> L1
    R2 --> L2
    R3 --> L3
    R4 --> L4
    L1 --> A["Instance A"]
    L2 --> A
    L3 --> B["Instance B"]
    L4 --> B
```

**How it flows — lease failover when an instance dies**

```mermaid
flowchart LR
  A["Instance A owns lease 1 and 2<br/>renews every 17 s"]:::step --> B{"Instance A alive?"}:::logic
  B -->|yes| A
  B -->|crash| C["Renewals stop<br/>lease timestamp ages"]:::warn
  C --> D["Lease expires<br/>after 60 s"]:::warn
  D --> E["Instance B sees expired leases<br/>and claims them"]:::step
  E --> F["B reads lease continuation token<br/>resumes at last checkpoint"]:::data
  F --> G["Processing continues<br/>uncheckpointed batch replayed"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Leases are heartbeats. When an owner stops renewing, another instance takes over from the stored token without any manual step.

To monitor lag, use `processor.GetChangeFeedProcessorEstimator` / `GetChangeFeedEstimator`, which returns the estimated number of pending changes per lease. Alert when it keeps growing.

## Azure Functions Cosmos DB trigger (Python)

The trigger is a managed change feed processor. It needs a lease container (created automatically if `createLeaseContainerIfNotExists` is true). Python v2 programming model:

```python
# function_app.py
import json
import logging
import azure.functions as func

app = func.FunctionApp()

@app.cosmos_db_trigger(
    arg_name="docs",
    connection="CosmosConnection",              # app setting prefix or connection string
    database_name="shop",
    container_name="orders",
    lease_container_name="leases",
    create_lease_container_if_not_exists=True,
    max_items_per_invocation=100,
    feed_poll_delay=2000,
)
@app.cosmos_db_output(
    arg_name="out",
    connection="CosmosConnection",
    database_name="shop",
    container_name="orderSummaryByStatus",
)
def project_orders(docs: func.DocumentList, out: func.Out[func.DocumentList]) -> None:
    results = func.DocumentList()
    for d in docs:
        logging.info("changed order %s status=%s", d["id"], d.get("status"))
        results.append(func.Document.from_dict({
            "id": d["id"],
            "status": d.get("status"),
            "total": d.get("total"),
            "sourceLsn": d.get("_lsn"),
        }))
    out.set(results)
```

`local.settings.json` with identity-based connection (preferred over keys):

```json
{
  "IsEncrypted": false,
  "Values": {
    "AzureWebJobsStorage": "UseDevelopmentStorage=true",
    "FUNCTIONS_WORKER_RUNTIME": "python",
    "CosmosConnection__accountEndpoint": "https://myacct.documents.azure.com:443/",
    "CosmosConnection__credential": "managedidentity"
  }
}
```

Notes:

- Execution is **at least once**. If your function throws, the batch is retried from the same checkpoint, so one poison document can block a lease. Catch per-item errors and route failures to a dead-letter container or queue.
- Scale-out is automatic on the Consumption and Premium plans, up to the number of leases.
- A write by your function into the same container re-triggers it. Avoid loops by writing to a different container or marking items (`"processedBy": "fn"`) and skipping them.

## Pull model

With the pull model you control the pace and the checkpointing yourself. It suits batch jobs, serverless workers that wake up on a timer, or when you want to parallelize reading manually. The Python SDK supports it through `query_items_change_feed`.

```python
import json
from azure.cosmos import CosmosClient

client = CosmosClient(ENDPOINT, credential=KEY)
container = client.get_database_client("shop").get_container_client("orders")

def load_token():
    try:
        return open("cf.token").read() or None
    except FileNotFoundError:
        return None

token = load_token()
kwargs = {"continuation": token} if token else {"start_time": "Beginning"}

feed = container.query_items_change_feed(**kwargs)          # all partitions
count = 0
for doc in feed:
    count += 1
    print(doc["id"], doc.get("status"))

# Save the token AFTER successful processing
new_token = container.client_connection.last_response_headers["etag"]
open("cf.token", "w").write(new_token)
print("processed", count)
```

You can also scope to one partition key with `partition_key="c-42"`, or to a feed range (`feed_range=...`, from `container.read_feed_ranges()`), which lets several workers read disjoint ranges in parallel. When the feed has no new items you get an empty result (HTTP 304 on the wire), so poll with a sleep.

.NET equivalent:

```csharp
FeedIterator<Order> it = monitored.GetChangeFeedIterator<Order>(
    ChangeFeedStartFrom.Beginning(), ChangeFeedMode.LatestVersion);
while (it.HasMoreResults)
{
    FeedResponse<Order> page = await it.ReadNextAsync();
    if (page.StatusCode == System.Net.HttpStatusCode.NotModified) break; // caught up
    foreach (var o in page) Console.WriteLine(o.id);
    SaveToken(page.ContinuationToken);
}
```

## Patterns

### Materialized views

Your orders are partitioned by `customerId`, but the business also wants "orders by status per day". Instead of a cross-partition query, maintain a second container partitioned for that access pattern.

```python
# handler used by the function or pull worker
def apply_to_view(view_container, order):
    day = order["_ts"] // 86400
    pk = f'{order["status"]}|{day}'
    view_container.upsert_item({
        "id": order["id"],             # idempotent: same id, same result
        "statusDay": pk,
        "customerId": order["customerId"],
        "total": order["total"],
    })
```

**How it flows — materialized view**

```mermaid
flowchart LR
  A["Order written<br/>pk /customerId"]:::input --> B["orders container<br/>change feed"]:::data
  B --> C["Processor or Function<br/>reads changed order"]:::step
  C --> D["Build view key<br/>statusDay = shipped_20800"]:::logic
  D --> E["Upsert into view container<br/>same id, pk /statusDay"]:::data
  E --> F["Query by status and day<br/>single partition"]:::output
  C -.->|status changed| G["Delete row under old key<br/>else stale duplicate"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The feed copies each change into a second container keyed for a different access pattern. A deterministic id makes replays harmless, but a changed key needs an explicit delete of the old row.

Because the id is deterministic, redelivery just overwrites the same document. If the status changes, the old view row (with another partition key) must be deleted, so also emit a delete for the previous key, or key the view on something immutable.

### Denormalization sync

You copy `customerName` into every order for fast reads. When the customer changes name, the feed on `customers` triggers a fan-out update on the orders partition. Use patch to limit RU cost:

```python
def on_customer_changed(customer):
    cid = customer["id"]
    orders = orders_container.query_items(
        "SELECT c.id FROM c WHERE c.customerId = @c",
        parameters=[{"name": "@c", "value": cid}], partition_key=cid)
    for o in orders:
        orders_container.patch_item(o["id"], cid, [
            {"op": "set", "path": "/customerName", "value": customer["name"]}])
```

### Event sourcing

Store events as immutable items partitioned by aggregate id: `{id, aggregateId, version, type, data}`. The change feed becomes the publication mechanism for projections (read models) and integrations. Optimistic concurrency uses a unique key on `(/aggregateId, version)` so two writers cannot both write version 7 (409 on conflict). Projections can be rebuilt by restarting a processor from the beginning with a new processor name.

### Transactional outbox

The classic dual-write problem: you update your database and then publish a message to Service Bus, and the process crashes between the two. In Cosmos DB, write the business item and an **outbox item** in one transactional batch (same partition key), and let the change feed publish.

```python
ops = [
    ("create", ({"id": "o-3001", "customerId": "c-9", "type": "order", "total": 99},)),
    ("create", ({"id": "evt-o-3001", "customerId": "c-9", "type": "outbox",
                 "topic": "order.created", "payload": {"orderId": "o-3001"}, "ttl": 86400},)),
]
container.execute_item_batch(batch_operations=ops, partition_key="c-9")
```

```mermaid
sequenceDiagram
    participant A as Order API
    participant C as Cosmos container
    participant F as Change feed function
    participant B as Service Bus
    A->>C: batch create order and outbox item
    C-->>A: 200 atomic
    C->>F: change feed delivers outbox item
    F->>B: publish order.created
    F->>F: filter type equals outbox
    Note over F,B: at least once so consumers dedupe by event id
```

The `ttl` on the outbox item removes it after a day so the container does not grow forever. Consumers dedupe by event id because delivery is at least once.

## Operational tips

- **RU cost**: reading the feed consumes RUs from the monitored container, and each lease write consumes RUs in the lease container (provision 400 RU/s or autoscale there).
- **Filtering**: the feed delivers everything. Filter in the handler (`type == "outbox"`). The pull model with a feed range can narrow by partition key, but there is no server-side predicate.
- **Reprocessing**: change the processor name (new leases) or delete lease documents, then restart with `WithStartTime` or "Beginning".
- **Hot partition**: a hot key produces a hot lease, because one lease is served by one instance at a time.
- **Ordering**: only per partition key. Do not assume global order across customers.
- **Schema evolution**: handlers should tolerate missing fields because old items stay in the feed.

## Key points
- The change feed is a per-partition-ordered, persistent, at-least-once log of item changes in a container, readable at any time.
- Latest-version mode sees only the final state and no deletes. All-versions-and-deletes captures every change, including deletes, but needs continuous backup and has a retention window.
- The change feed processor keeps leases (one per feed range) in a lease container and rebalances automatically across instances sharing a processor name.
- Maximum useful parallelism equals the number of leases; extra instances stay idle.
- The Azure Functions Cosmos DB trigger is a managed processor; handlers must be idempotent and must not re-trigger themselves.
- The pull model gives manual control over tokens, pace and feed ranges, which suits batch and custom workers.
- Use the feed for materialized views, denormalization sync, event sourcing projections and the transactional outbox.
- Combine a transactional batch (business item plus outbox item) with the feed to avoid the dual-write problem.
- Monitor lag through the estimator and provision RUs for the lease container.

## Quiz
Q: What ordering guarantee does the change feed provide?
- [ ] Global ordering across the whole container
- [x] Ordering by modification time within each logical partition key
- [ ] Ordering by id
- [ ] No ordering at all

Why: Changes are sorted per logical partition, and there is no cross-partition ordering.

Q: Which mode captures deletes?
- [ ] Latest version mode
- [x] All versions and deletes mode
- [ ] Pull model only
- [ ] Neither, deletes are never available

Why: All versions and deletes returns create, update and delete operations, and requires continuous backup.

Q: What does the lease container store?
- [ ] A copy of every document
- [x] One lease per feed range with the continuation token and owner
- [ ] The indexing policy
- [ ] The query cache

Why: Leases coordinate which instance reads which range and persist the checkpoint.

Q: You run 12 processor instances against a container with 4 feed ranges. What happens?
- [ ] All 12 process data in parallel
- [ ] The container splits into 12 ranges
- [x] About 4 instances hold leases and the rest are idle
- [ ] Processing stops

Why: Parallelism is capped by the number of leases, one per feed range.

Q: Why is the transactional outbox pattern built with a transactional batch?
- [ ] Batches are faster than single writes
- [x] The business item and the outbox item commit atomically, then the change feed publishes, avoiding dual writes
- [ ] Batches bypass the change feed
- [ ] It removes the need for idempotent consumers

Why: Atomic commit guarantees the event exists if and only if the state change exists, but delivery is still at least once.

Q: Which delivery semantics must change feed consumers assume?
- [ ] Exactly once
- [ ] At most once
- [x] At least once
- [ ] Best effort with no redelivery

Why: Checkpoints are written after processing, so a crash can redeliver the last batch.
