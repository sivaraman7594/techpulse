<!-- part: Foundations -->
# Request Units and Throughput
> A Request Unit (RU) is Cosmos DB's currency for CPU, memory and IOPS; understanding what operations cost and how throughput is provisioned is the key to both performance and the bill.

## What is a Request Unit?

Every operation in Cosmos DB, whether a read, a write, a query or a stored procedure call, consumes a normalized amount of system resources: CPU, memory and I/O. That amount is expressed as **Request Units (RUs)**. You buy capacity as **RU per second (RU/s)** and the service guarantees you can spend that many RUs each second on a container (or database).

The anchor definition: **a point read of a 1 KB item by `id` and partition key costs exactly 1 RU**. Everything else is relative to that.

```mermaid
flowchart LR
    OP["Operation: read, write, query"] --> RES["CPU + memory + IOPS"]
    RES --> RU["Normalized to Request Units"]
    RU --> BUDGET["Spend against RU/s budget per second"]
    BUDGET -->|"within budget"| OK["200, 201 success"]
    BUDGET -->|"over budget"| THR["429 Too Many Requests"]
```

Every response tells you what it cost, in the `x-ms-request-charge` header. In the SDKs it is a property:

```csharp
ItemResponse<dynamic> r = await container.ReadItemAsync<dynamic>("order-1001", new PartitionKey("cust-42"));
Console.WriteLine($"RU charge: {r.RequestCharge}");   // 1 for a 1 KB item
```

```python
item = container.read_item(item="order-1001", partition_key="cust-42")
print(container.client_connection.last_response_headers["x-ms-request-charge"])  # '1'
```

## Typical costs

The following numbers are for a **1 KB item** with default indexing, session consistency and a single region. They are close approximations; always measure your own workload.

| Operation | Approx. RU | Notes |
|---|---|---|
| Point read (id + partition key) | 1 | Cheapest operation. Scales linearly with size: ~2 RU for 2 KB (sub-linear above) |
| Point read 100 KB item | ~10 | Roughly 1 RU per 10 KB beyond the first |
| Insert (create) | ~5.5 | Includes indexing every property |
| Replace / upsert | ~10 | Roughly twice the insert as old index entries are removed and new ones added |
| Delete | ~5.5 | Includes index removal |
| Single-partition query returning 1 item with an index hit | ~2.5 | Fixed query overhead of about 2 RU plus read cost |
| Query returning 100 items | ~10 to 40 | Depends on size, projection, sorting |
| Cross-partition query | fan-out cost | At least the per-partition cost times physical partition count |
| Query with a full scan (no index) | hundreds to thousands | Proportional to items scanned |

Expressed as a rule of thumb: **a point read is about 5x cheaper than the cheapest query for the same item**. Use `ReadItemAsync` whenever you know both `id` and partition key.

### Point read vs query, side by side

Given an item:

```json
{
  "id": "order-1001",
  "customerId": "cust-42",
  "status": "shipped",
  "total": 129.9
}
```

```sql
SELECT * FROM c WHERE c.id = "order-1001" AND c.customerId = "cust-42"
```

Query charge: about 2.9 RU. The equivalent `ReadItemAsync` charge: 1 RU. At 10,000 operations per second that is the difference between 10,000 RU/s and 29,000 RU/s.

Response of a query includes the metrics in headers:

```text
x-ms-request-charge: 2.89
x-ms-documentdb-query-metrics: totalExecutionTimeInMs=0.61;queryCompileTimeInMs=0.09;
    indexLookupTimeInMs=0.17;documentLoadTimeInMs=0.07;retrievedDocumentCount=1;
    retrievedDocumentSize=212;outputDocumentCount=1;outputDocumentSize=181
```

## What drives the RU charge

| Factor | Effect |
|---|---|
| **Item size** | Bigger items cost more to read, write and index. Reading 1 KB = 1 RU, 100 KB roughly 10 RU |
| **Number of indexed properties** | Every indexed path adds write cost. An item with 100 properties indexed by default costs far more to write than one with 5 |
| **Indexing policy** | Excluding paths you never filter on lowers write RU and storage |
| **Data complexity** | Deep nesting and large arrays create many index terms |
| **Consistency level** | Strong and bounded staleness reads cost about **2x** a session/consistent prefix/eventual read because two replicas are consulted (quorum) |
| **Query shape** | Operators, number of predicates, sorting, aggregates, `JOIN` fan-out and UDFs all add cost |
| **Query result size / count** | More items loaded and returned means more RU |
| **Script usage** | Stored procedures and triggers consume RU for the work they do |
| **Cross-partition fan-out** | Each physical partition queried adds its own cost |

### Write cost example: the effect of indexing

Item with 20 scalar properties, ~1 KB:

| Indexing policy | Insert RU |
|---|---|
| Default (index everything) | ~10 |
| Exclude `/*`, include only `/customerId/?` and `/status/?` | ~6 |
| Indexing mode `none` (point reads only) | ~5 |

Chapter 7 shows the policies. Remember the direction: **fewer indexed paths means cheaper writes**.

### Consistency effect

| Level | Read RU multiplier (relative) |
|---|---|
| Strong | ~2x |
| Bounded staleness | ~2x |
| Session | 1x |
| Consistent prefix | 1x |
| Eventual | 1x |

A 1 KB point read costs 1 RU at session and about 2 RU at strong.

## Provisioned, autoscale and serverless

Cosmos DB has three capacity modes. All three charge in RUs; they differ in how capacity is reserved and billed.

| Aspect | Provisioned (manual) | Autoscale | Serverless |
|---|---|---|---|
| You set | Fixed RU/s (min 400, increments of 100) | Max RU/s (scales between 10% and 100% of max) | Nothing |
| Billing | Hourly on provisioned RU/s | Hourly on the **highest** RU/s the system scaled to in that hour (min 10% of max) | Per million RUs consumed plus storage |
| Min throughput | 400 RU/s per container | Lowest max setting is 1,000 RU/s (scales between 100 and 1,000) | None |
| Max throughput | Unlimited by request (scales via physical partitions) | Unlimited by request | 5,000 RU/s per container burst (varies; larger limits are available per region) |
| Storage per container | Unlimited | Unlimited | Up to 1 TB |
| Multi-region | Yes | Yes | **No**, single region only |
| Best for | Steady, predictable workloads | Spiky or unpredictable, variable workloads | Dev/test, intermittent small apps |
| Cost per RU | Lowest if well utilized | About 1.5x per-RU rate vs manual, but you only pay for what you use | Pay per use, cheapest at low utilization |

**How it flows — choosing a capacity mode**

```mermaid
flowchart TD
  A["New container<br/>workload profile"]:::input --> B{"Dev/test or tiny<br/>intermittent app?"}:::logic
  B -->|yes| C["Serverless<br/>pay per RU consumed, single region"]:::data
  B -->|no| D{"Load steady and<br/>above 66% utilised?"}:::logic
  D -->|yes| E["Provisioned manual<br/>fixed RU/s, lowest rate"]:::data
  D -->|no, spiky| F["Autoscale<br/>max RU/s, scales 10% to 100%"]:::data
  E --> G["Billed hourly<br/>on provisioned RU/s"]:::output
  F --> H["Billed hourly<br/>on peak RU/s reached"]:::output
  C --> I["Billed per million RUs<br/>plus storage"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Serverless fits small intermittent apps, manual provisioning fits steady high utilisation, and autoscale fits variable load because it follows demand and bills the hourly peak.

Rough rule: if your container is above **66% average utilization** most hours, manual provisioned is cheaper than autoscale; below that, autoscale wins. Serverless wins if average utilization is a small fraction (a few percent) of a provisioned container.

Creating each mode:

```bash
# Provisioned 1000 RU/s
az cosmosdb sql container create -g rg -a myacct -d shop -n orders \
  --partition-key-path /customerId --throughput 1000

# Autoscale, scales 1000 - 10000 RU/s
az cosmosdb sql container create -g rg -a myacct -d shop -n events \
  --partition-key-path /deviceId --max-throughput 10000

# Serverless account (capability set at account creation)
az cosmosdb create -g rg -n myserverless --capabilities EnableServerless
```

```csharp
// Autoscale
await db.CreateContainerIfNotExistsAsync(
    new ContainerProperties("events", "/deviceId"),
    ThroughputProperties.CreateAutoscaleThroughput(maxAutoscaleThroughput: 10000));

// Manual
await db.CreateContainerIfNotExistsAsync(
    new ContainerProperties("orders", "/customerId"),
    ThroughputProperties.CreateManualThroughput(1000));
```

Switching manual to autoscale (and back) is supported through the portal/CLI without downtime. Serverless vs provisioned is an **account** level choice.

## Database versus container throughput

Throughput can be assigned at two levels.

| | Dedicated container throughput | Shared database throughput |
|---|---|---|
| Scope | One container | Up to 25 containers share the pool |
| Guarantee | Guaranteed for that container | No per-container guarantee: containers compete |
| Minimum | 400 RU/s | 400 RU/s for the database, growing by 100 RU/s for each container beyond the first 4 |
| Noisy neighbours | None | Possible |
| Use case | Critical, predictable | Many small containers (dev, many tenants) |

You can mix: a database with shared throughput can also contain containers with their own dedicated throughput; dedicated ones do not draw from the shared pool.

```mermaid
flowchart TD
    DB["Database shop (shared 1000 RU/s)"] --> C1["orders (shares)"]
    DB --> C2["products (shares)"]
    DB --> C3["carts (shares)"]
    DB --> C4["audit (dedicated 400 RU/s)"]
```

Important: with shared throughput the container's physical partitions each get a slice of the pool; a hot partition in one container can starve others. Dedicated throughput is recommended for production.

## Throughput per partition

Provisioned throughput is divided **evenly** across physical partitions. A container at 6,000 RU/s with 3 physical partitions gives each partition 2,000 RU/s. If one partition sees 3,000 RU/s of demand, it throttles even though the container as a whole is under-used. This is the hot partition problem (chapter 3). A physical partition can serve at most **10,000 RU/s** and stores up to **50 GB**.

The number of physical partitions is derived from the larger of:

```text
partitions_by_throughput = ceil(RU/s / 10,000)
partitions_by_storage    = ceil(storage_GB / 50)
```

Example: 40,000 RU/s and 300 GB: throughput says 4, storage says 6, so you get 6 physical partitions and each gets 40,000/6 = about 6,667 RU/s. **How it flows — hot partition throttling**

```mermaid
flowchart LR
  A["Container<br/>6,000 RU/s provisioned"]:::data --> B["Split evenly<br/>3 physical partitions"]:::logic
  B --> P1["Partition 1<br/>2,000 RU/s, demand 800"]:::data
  B --> P2["Partition 2<br/>2,000 RU/s, demand 700"]:::data
  B --> P3["Partition 3<br/>2,000 RU/s, demand 3,000"]:::warn
  P1 --> O1["All requests succeed"]:::output
  P2 --> O1
  P3 --> O2["Excess gets 429<br/>container looks under-used"]:::warn
  O2 --> F["Fix: better key or<br/>redistribute RU/s"]:::step
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each physical partition only spends its own share. One partition demanding more than its slice is throttled even though the other two have spare RU.

A recent feature, *dynamic per-partition throughput* ("throughput redistribution"), lets you manually move RU/s towards a hot partition.

## 429 errors and retry-after

When consumption in a second exceeds the budget, Cosmos DB rejects the request with **HTTP 429 (Request rate too large)** and tells you how long to wait:

```text
HTTP/1.1 429 Too Many Requests
x-ms-retry-after-ms: 1200
x-ms-substatus: 3200
x-ms-request-charge: 0
```

Substatus 3200 means the RU budget was exceeded. The SDKs retry automatically:

| SDK | Default |
|---|---|
| .NET v3 | 9 retries, up to 30 seconds total wait |
| Java v4 | 9 retries, 30 seconds |
| Python | 9 retries, 30 seconds |
| JavaScript | 9 retries, 30 seconds |

You can tune this, but be careful: a high retry count masks under-provisioning by increasing latency instead of raising an error.

```csharp
var options = new CosmosClientOptions
{
    MaxRetryAttemptsOnRateLimitedRequests = 9,
    MaxRetryWaitTimeOnRateLimitedRequests = TimeSpan.FromSeconds(30)
};
```

Manual handling for an operation that must not wait:

```csharp
try
{
    await container.UpsertItemAsync(item, new PartitionKey(item.Pk));
}
catch (CosmosException ex) when (ex.StatusCode == (System.Net.HttpStatusCode)429)
{
    await Task.Delay(ex.RetryAfter ?? TimeSpan.FromMilliseconds(500));
    // retry, or push to a queue and degrade gracefully
}
```

```python
from azure.cosmos.exceptions import CosmosHttpResponseError
import time

try:
    container.upsert_item(item)
except CosmosHttpResponseError as e:
    if e.status_code == 429:
        time.sleep(int(e.headers.get("x-ms-retry-after-ms", 500)) / 1000)
```

**How it flows — throttling and retry on 429**

```mermaid
flowchart LR
  A["Request<br/>upsert 1 KB item"]:::input --> B{"RU budget left<br/>in this second?"}:::logic
  B -->|yes| C["Execute<br/>charge about 10 RU"]:::step
  C --> D["200 OK<br/>x-ms-request-charge: 10"]:::output
  B -->|no| E["429 Too Many Requests<br/>x-ms-retry-after-ms: 1200"]:::warn
  E --> F{"SDK retries left?<br/>max 9 or 30 s"}:::logic
  F -->|yes| G["Wait retry-after<br/>then resend"]:::step
  G --> B
  F -->|no| H["CosmosException 429<br/>app queues or degrades"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
When the per-second RU budget is spent the service rejects the call and says how long to wait. The SDK sleeps and retries automatically; only after the retry limit does the error reach your code.

A healthy production container sees a small fraction of requests with 429 (SDK-retried successfully); **under 1-5% rate-limited requests** is usually fine. Sustained rates above that mean you should scale up, redistribute, or fix a hot partition. Alert on `TotalRequestUnits`, `NormalizedRUConsumption` (aim to keep the max partition below ~70-80%) and 429 counts in Azure Monitor.

### Burst capacity

Containers accumulate unused throughput in 5-minute idle windows, up to 3,000 RU/s of burst for a partition, letting short spikes pass without 429. Do not size for burst: it is best-effort.

## Estimating RUs: worked numbers

Capacity planning is a table of operations per second multiplied by the cost of each.

### Example 1: order service

Item size 2 KB. Workload at peak:

| Operation | Rate (ops/s) | RU each | RU/s |
|---|---|---|---|
| Point read order | 300 | 2 | 600 |
| Create order | 40 | 11 | 440 |
| Update order status (replace) | 60 | 20 | 1,200 |
| Query "last 10 orders of a customer" (single partition) | 80 | 6 | 480 |
| Total | | | **2,720** |

Add 20-30% headroom: choose about 3,500 RU/s manual, or autoscale max 4,000 (it scales 400 to 4,000). Compare cost: 3,500 RU/s manual runs 24/7; autoscale only charges the high-water mark per hour.

### Example 2: IoT ingestion

Message size 500 bytes, 5,000 inserts per second with default indexing (about 6 RU each, since size is below 1 KB and indexing 8 properties):

```text
5,000 writes/s x 6 RU = 30,000 RU/s
```

Optimization: index only `/deviceId` and `/ts` and exclude the rest:

```text
5,000 writes/s x 4 RU = 20,000 RU/s   (-33%)
```

Further, batch writes through bulk mode keep partitions fully utilized but do not reduce the RU per item.

### Example 3: using the capacity calculator results

Measure rather than guess. Run a representative item through the SDK and record `RequestCharge`:

```csharp
double sum = 0;
foreach (var sample in samples)
{
    var r = await container.CreateItemAsync(sample, new PartitionKey(sample.Pk));
    sum += r.RequestCharge;
}
Console.WriteLine($"avg insert RU: {sum / samples.Count:F2}");
```

For queries, loop over the feed iterator and sum `RequestCharge` per page:

```csharp
var it = container.GetItemQueryIterator<dynamic>(
    "SELECT * FROM c WHERE c.customerId = @id ORDER BY c.placedAt DESC OFFSET 0 LIMIT 10",
    requestOptions: new QueryRequestOptions { PartitionKey = new PartitionKey("cust-42") });
double ru = 0;
while (it.HasMoreResults)
{
    var page = await it.ReadNextAsync();
    ru += page.RequestCharge;
}
```

### Storage RUs and the 1 KB rule of thumb

For quick estimation use:

```text
read  RU  = max(1, size_KB / 1) for small items, then about size_KB / 10 + 0.9 for large ones
write RU  = about 5.5 + 0.5 x (number of indexed paths over ~10)  (very rough)
```

These are heuristics; the portal capacity planner and real measurement are authoritative.

## Monitoring throughput

| Metric | Meaning | Alert when |
|---|---|---|
| `NormalizedRUConsumption` | Max RU use percent across partitions, 0 to 100 | Sustained above 70-80% |
| `TotalRequests` split by status 429 | Rate-limited calls | More than a few percent |
| `ProvisionedThroughput` | Current RU/s | Unexpected changes |
| `AutoscaleMaxThroughput` | Configured autoscale max | Hitting max regularly |
| `ServerSideLatency` | Server latency (P99) | Above 10 ms for point operations |

Use Diagnostic logs (`CDBPartitionKeyRUConsumption`) to find the hot partition key: it shows RU consumption per partition key value per second.

```kusto
CDBPartitionKeyRUConsumption
| where TimeGenerated > ago(1h)
| summarize TotalRU = sum(todouble(RequestCharge)) by PartitionKey, bin(TimeGenerated, 1m)
| top 20 by TotalRU desc
```

## Reducing RU consumption

1. Use point reads instead of queries by `id`.
2. Always include the partition key in queries so they route to one partition.
3. Project only needed fields; return fewer items (`TOP`, paging).
4. Exclude paths you never filter or sort on.
5. Keep items small; split rarely used large properties into another item.
6. Use session consistency unless you need stronger.
7. Avoid `SELECT *` with `ORDER BY` without a matching index.
8. Use the dedicated gateway integrated cache for read-heavy, eventual/session workloads: cache hits cost 0 RU.
9. Bulk mode and transactional batch amortize overhead (round trips) but the RU per item stays similar.

## Key points
- 1 RU is the cost of a point read of a 1 KB item; every other operation is expressed relative to that.
- Point reads are the cheapest and fastest operation; a query for the same item costs about 3x more.
- Item size, indexed paths, consistency level (strong and bounded staleness double read cost) and query shape drive RU charge.
- Writes cost roughly 5 to 10 times a read; index only the paths you need.
- Provisioned suits steady load, autoscale suits spiky load (about 1.5x rate but pay for the hourly peak), serverless suits small intermittent single-region apps.
- Throughput is split evenly across physical partitions, so skew causes 429 even when the container is mostly idle.
- A 429 carries `x-ms-retry-after-ms`; SDKs retry up to 9 times or 30 seconds by default.
- Measure `RequestCharge` on real data and add 20 to 30 percent headroom when estimating.
- Monitor `NormalizedRUConsumption` and per-partition-key RU diagnostics to spot hot partitions.

## Quiz
Q: What does 1 RU correspond to?
- [ ] One write of a 1 KB item
- [x] A point read of a 1 KB item by id and partition key
- [ ] One query returning one item
- [ ] One megabyte of storage
Why: The RU is normalized so that a 1 KB point read costs 1 RU.

Q: Which read is more expensive, all else equal?
- [ ] Session consistency point read
- [ ] Eventual consistency point read
- [x] Strong consistency point read
- [ ] Consistent prefix point read
Why: Strong (and bounded staleness) reads use a quorum of replicas and cost about twice as much.

Q: Which capacity mode is NOT available for multi-region accounts?
- [ ] Provisioned
- [ ] Autoscale
- [x] Serverless
- [ ] Shared database throughput
Why: Serverless accounts are limited to a single region.

Q: A container has 6,000 RU/s across 3 physical partitions and one partition needs 3,000 RU/s. What happens?
- [ ] The container borrows from other partitions automatically
- [x] That partition returns 429 because it only gets about 2,000 RU/s
- [ ] The container splits immediately
- [ ] Requests are queued without errors
Why: Throughput is divided evenly across physical partitions, so a hot partition throttles even when the container is under-used.

Q: What header tells the client how long to wait after a 429?
- [ ] x-ms-request-charge
- [x] x-ms-retry-after-ms
- [ ] x-ms-session-token
- [ ] Retry-Window
Why: Cosmos DB returns `x-ms-retry-after-ms` and the SDK waits that long before retrying.

Q: Which change usually reduces write RU charge the most?
- [ ] Switching from manual to autoscale
- [ ] Switching to strong consistency
- [x] Excluding paths that are never filtered or sorted from the indexing policy
- [ ] Adding more regions
Why: Writes pay to index every included path, so excluding unused paths lowers cost.
