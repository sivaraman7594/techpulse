<!-- part: Operations -->
# Performance Tuning
> Fast Cosmos DB apps come from point reads, one reused client, partition-aware queries, a lean index and RU-aware diagnostics rather than from bigger throughput numbers.

## Where the time goes

A request has four cost centers: network distance to the region, SDK and connection overhead, service-side RU execution, and throttling retries. Tuning attacks them in this order of payoff:

1. Co-locate the app with the account region (and set preferred regions).
2. Reuse a single client in direct mode where available.
3. Replace queries with point reads.
4. Make every query single-partition and index-supported.
5. Trim the index policy and the document size.
6. Provision RUs for the real peak, and spread load evenly across partitions.

```mermaid
flowchart TD
    S["Slow or throttled request"] --> A{"Latency high or 429?"}
    A -->|"High latency"| B["Check region, client reuse, mode"]
    A -->|"429"| C["Check normalized RU, hot partition"]
    B --> D["Point read instead of query"]
    C --> E["Partition key distribution"]
    D --> F["Check query RU charge"]
    E --> F
    F --> G["Tune index and query shape"]
```

## Point reads versus queries

A point read (`read_item(id, partition_key)`) skips parsing, planning and the index. For a 1 KB item it costs 1 RU and often returns in 1-3 ms in the same region. The equivalent query `SELECT * FROM c WHERE c.id = 'x'` with the partition key costs about 2.5-3 RU and is slower.

```python
import time

def timed(fn, n=200):
    t = time.perf_counter()
    for _ in range(n):
        fn()
    return (time.perf_counter() - t) / n * 1000

def charge():
    return float(container.client_connection.last_response_headers["x-ms-request-charge"])

ms_point = timed(lambda: container.read_item("o-1001", "c-42"))
ru_point = charge()

ms_q = timed(lambda: list(container.query_items(
    "SELECT * FROM c WHERE c.id = @id", parameters=[{"name": "@id", "value": "o-1001"}],
    partition_key="c-42")))
ru_q = charge()

print(f"point: {ms_point:.1f} ms {ru_point} RU | query: {ms_q:.1f} ms {ru_q} RU")
# point: 2.3 ms 1.0 RU | query: 4.8 ms 2.9 RU      (example numbers)
```

Design tip: make `id` something the caller already knows (or derive it), so lookups are point reads. For example, `id = orderNumber` and partition key `customerId` for an endpoint that receives both. For a lookup by a different attribute (email), keep a small lookup container with `id = email` and the key, then do two point reads.

Other approaches: batching many point reads with `read_many_items` (the SDK groups per physical partition) instead of an `IN` query:

```python
items = container.read_many_items([("o-1", "c-1"), ("o-2", "c-1"), ("o-9", "c-7")])
```

```csharp
var ids = new List<(string, PartitionKey)> { ("o-1", new PartitionKey("c-1")), ("o-9", new PartitionKey("c-7")) };
FeedResponse<Order> res = await container.ReadManyItemsAsync<Order>(ids);
```

## Direct mode versus gateway mode

**How it flows — request path in direct and gateway mode**

```mermaid
flowchart LR
  A["App<br/>CosmosClient singleton"]:::input --> B{"ConnectionMode"}:::logic
  B -->|Direct, TCP| C["Resolve replica addresses<br/>from cached partition map"]:::step
  C --> D["Replica in region<br/>lowest latency"]:::data
  B -->|Gateway, HTTPS 443| E["Gateway node<br/>routes the request"]:::step
  E --> F["Replica in region<br/>one extra hop"]:::data
  D --> G["Response<br/>item + RU charge"]:::output
  F --> G
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Direct mode talks to replicas over TCP and skips the gateway hop. Gateway mode needs only port 443 but adds one network hop.

| | Direct (TCP) | Gateway (HTTPS) |
|--|--------------|-----------------|
| Available in | .NET, Java (and some others) | All SDKs (Python, JS, Go use gateway) |
| Hops | Client to replica directly | Client to gateway to replica |
| Latency | Lowest | Extra hop, slightly higher |
| Ports | 10000-20000 outbound range | 443 only |
| Best for | Latency-sensitive services | Locked-down networks, serverless functions with short lifetimes |

In .NET, direct is the default; use gateway for restricted firewalls or when cold-start connection cost matters (short-lived functions):

```csharp
new CosmosClientOptions { ConnectionMode = ConnectionMode.Gateway };   // or Direct (default)
```

The Python SDK uses gateway mode, so the wins come from client reuse, async concurrency and tight queries.

## Connection reuse and client hygiene

- One client per process (chapter 9). A new client costs account metadata calls, TLS handshakes and, in direct mode, many TCP connections. In Azure Functions put the client in a module-level variable.
- Do not call `create_*_if_not_exists` on hot paths.
- In .NET, use `CosmosClientOptions.PortReuseMode` and avoid port exhaustion on App Service with `PrivatelinkOrGateway` guidance.
- Use the **async** API under concurrency. Calls are I/O-bound, so a single event loop can have hundreds of requests in flight.
- Avoid very large result sets in one request: use `max_item_count` of 100-1000 and iterate.
- Keep documents small. Item size (up to 2 MB) directly drives RU for reads, writes and index updates; a 100 KB item costs ~10x a 10 KB one. Store big blobs in Blob Storage and keep a pointer.

## Avoiding cross-partition fan-out

A query without a partition key filter is sent to every physical partition. With 50 physical partitions, even a query returning one item can cost 50 times the minimum RU, because each partition does at least an index lookup, and latency is bound by the slowest partition.

```sql
-- Fan-out: partition key is /customerId
SELECT * FROM c WHERE c.status = "new"

-- Single partition: routed to one place
SELECT * FROM c WHERE c.customerId = "c-42" AND c.status = "new"
```

Fixes, in order of preference:

1. Add the partition key to the filter (the app usually knows it).
2. Re-key the container, or add a second container maintained through the change feed as a materialized view (chapter 10).
3. Use hierarchical partition keys (for example `/tenantId`, `/userId`) so a prefix such as `tenantId` alone still targets a subset.
4. Accept fan-out only for rare back-office queries, and cap the cost with `max_item_count` and filters.

**How it flows — removing a cross-partition query**

```mermaid
flowchart TD
  A["Query without partition key<br/>WHERE c.status = new"]:::warn --> B{"Does the app know<br/>the partition key value?"}:::logic
  B -->|yes| C["Add key to the filter<br/>single partition, about 3 RU"]:::output
  B -->|no| D{"Is the query hot<br/>and latency sensitive?"}:::logic
  D -->|no, back office| E["Accept fan-out<br/>cap with max_item_count"]:::step
  D -->|yes| F{"Parent prefix known?<br/>for example tenantId"}:::logic
  F -->|yes| G["Hierarchical key<br/>prefix targets a subset"]:::data
  F -->|no| H["Materialized view container<br/>fed by change feed, keyed by status"]:::data
  G --> I["Fewer partitions contacted"]:::output
  H --> I
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Try the cheapest fix first: supply the key. Only when the key truly is unknown do you restructure the data so the query becomes single-partition.

You can see the fan-out from the query metrics (`partitionedQueryExecutionInfo`) or the diagnostic string: the number of partitions contacted.

## Indexing and RU tuning

Reads are cheap when an index serves them, writes are cheap when few paths are indexed. Default policy indexes every path, which is generous for writes. Exclude what you never filter on.

```json
{
  "indexingMode": "consistent",
  "includedPaths": [ { "path": "/customerId/?" }, { "path": "/status/?" }, { "path": "/createdAt/?" } ],
  "excludedPaths": [ { "path": "/*" } ],
  "compositeIndexes": [
    [ { "path": "/status", "order": "ascending" }, { "path": "/createdAt", "order": "descending" } ]
  ]
}
```

Guidelines:

- **ORDER BY on several properties** needs a composite index, or the query fails.
- **Equality and range** filters on several properties are helped by a composite index too.
- Put equality predicates first, then at most one range predicate, in the composite path order.
- Remove indexes on large arrays and blobs: `/payload/*` excluded can cut write RU by half or more.
- Avoid `SELECT *` when you need two fields (`SELECT c.id, c.status`), because projection saves bandwidth, though RU charge depends mostly on the index and documents loaded.
- Prefer `VALUE COUNT(1)` and aggregates with a partition filter; unfiltered `COUNT` scans the index across all partitions.
- Avoid functions on the property side of filters (`LOWER(c.name) = 'x'`) which cannot use the index; store a normalized copy instead.
- Avoid `CONTAINS`, `ENDSWITH` and `LIKE '%x'` on big data; `STARTSWITH` and `ARRAY_CONTAINS` use the index.

Inspect the index use in .NET or via the portal's "Index Advisor" suggestions.

```python
result = container.query_items(
    "SELECT * FROM c WHERE c.status = 'new' ORDER BY c.createdAt DESC",
    enable_cross_partition_query=True,
    populate_index_metrics=True,
)
list(result)
print(container.client_connection.last_response_headers.get("x-ms-cosmos-index-utilization"))
```

The index metrics header reports utilized single and composite indexes and potential indexes that would lower the charge.

## Diagnostics strings and query metrics

### Query metrics

```python
items = list(container.query_items(
    "SELECT * FROM c WHERE c.customerId = @c",
    parameters=[{"name": "@c", "value": "c-42"}],
    partition_key="c-42",
    populate_query_metrics=True,
))
h = container.client_connection.last_response_headers
print(h["x-ms-request-charge"])
print(h["x-ms-documentdb-query-metrics"])
```

Example metrics string and how to read it:

```text
totalExecutionTimeInMs=6.40;queryCompileTimeInMs=0.30;queryLogicalPlanBuildTimeInMs=0.05;
queryPhysicalPlanBuildTimeInMs=0.07;queryOptimizationTimeInMs=0.01;
indexLookupTimeInMs=0.84;documentLoadTimeInMs=3.20;vmExecutionTimeInMs=1.30;
retrievedDocumentCount=120;retrievedDocumentSize=118000;outputDocumentCount=120;outputDocumentSize=117000;
indexHitRatio=1.0
```

| Metric | Meaning | Red flag |
|--------|---------|----------|
| `indexHitRatio` | Share of scanned docs that match the index lookup | Well below 1.0: the index narrowed little, add an index |
| `retrievedDocumentCount` vs `outputDocumentCount` | Docs loaded vs returned | Large gap: filter not served by index |
| `documentLoadTimeInMs` | Time to read documents from storage | Dominates when scanning |
| `queryCompileTimeInMs` | Planning | High for huge IN lists |

### SDK diagnostics (.NET)

```csharp
ItemResponse<Order> r = await container.ReadItemAsync<Order>("o-1", new PartitionKey("c-1"));
if (r.Diagnostics.GetClientElapsedTime() > TimeSpan.FromMilliseconds(100) || r.RequestCharge > 10)
{
    logger.LogWarning("Slow cosmos call: {Diag}", r.Diagnostics.ToString());
}
```

The diagnostics JSON lists, per request, the region, replica endpoint, status, latency per phase (transit time, channel acquisition, received), retries and any 429. Log it only for slow or failed requests, because the string is large. In Python the failed calls expose `e.headers` and `e.status_code`; you can also enable the `azure.cosmos` logger at INFO to print request and response headers:

```python
import logging, sys
logging.getLogger("azure.cosmos").setLevel(logging.INFO)
logging.getLogger("azure.cosmos").addHandler(logging.StreamHandler(sys.stdout))
client = CosmosClient(ENDPOINT, KEY, logging_enable=True)
```

## Integrated cache

The dedicated gateway adds an in-memory item and query cache in front of the account, reachable via a different endpoint (`<account>.sqlx.cosmos.azure.com`). Cache hits cost **0 RU**.

- Works with **gateway mode** only, with Session or Eventual consistency requests.
- Cache hits require the request to set `MaxIntegratedCacheStaleness` (the staleness you accept, default 5 minutes).
- Item cache is for point reads, query cache for exact repeated queries.
- You pay for the dedicated gateway nodes (hourly), so it is worth it only for read-heavy, repeated-read workloads.

```csharp
var client = new CosmosClient(connStringWithSqlxEndpoint, new CosmosClientOptions
{ ConnectionMode = ConnectionMode.Gateway });
var opts = new ItemRequestOptions
{
    ConsistencyLevel = ConsistencyLevel.Eventual,
    DedicatedGatewayRequestOptions = new DedicatedGatewayRequestOptions
    { MaxIntegratedCacheStaleness = TimeSpan.FromMinutes(10) }
};
var cached = await container.ReadItemAsync<Order>("o-1", new PartitionKey("c-1"), opts);
```

```python
container.read_item("o-1", "c-1", max_integrated_cache_staleness_in_ms=600000)
```

**How it flows — integrated cache lookup**

```mermaid
flowchart LR
  A["App read<br/>Session or Eventual, MaxStaleness 10 min"]:::input --> B["Dedicated gateway<br/>sqlx endpoint, gateway mode"]:::step
  B --> C{"Item or query result<br/>cached and fresh enough?"}:::logic
  C -->|hit| D["Served from memory<br/>0 RU, x-ms-cosmos-cachehit"]:::output
  C -->|miss or too stale| E["Forward to backend<br/>partition replica"]:::step
  E --> F["Read charged normally<br/>1 RU for 1 KB"]:::data
  F --> G["Store in gateway cache"]:::data
  G --> H["Response to app"]:::output
  A -.->|Strong or bounded staleness| I["Bypasses cache<br/>always hits backend"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A hit inside the allowed staleness never reaches the database, so it costs nothing. A miss pays the normal RU and fills the cache for the next caller.

For a response header check, `x-ms-cosmos-cachehit` indicates a hit in diagnostics.

## Throughput design and redistribution

- **Partition throughput is shared evenly**: with 10,000 RU/s and 5 physical partitions, each gets 2,000 RU/s. A hot partition throttles at 2,000 even though the total is not used. The signal is normalized RU consumption at 100 percent for one partition range while the average is low (chapter 15).
- **Throughput redistribution across partitions** lets you assign custom RU/s to individual physical partitions, for when you cannot fix the skew right away. It is configured on the container.

```bash
az cosmosdb sql container redistribute-partition-throughput \
  --account-name myacct --resource-group rg-data --database-name shop --name orders \
  --target-partition-info 0=3000 1=1000 2=1000 3=1000 4=1000
```

Treat it as a stopgap: a better partition key (or hierarchical keys) is the lasting fix.

- **Autoscale** scales between 10 percent and 100 percent of the configured max, billed per hour at the highest RU/s reached; good for spiky load (chapter 16).
- **Burst capacity** lets partitions use accumulated idle capacity (up to 5 minutes of unused RUs) for short spikes, once enabled on the account.
- **Retry on 429**: the SDK handles it, but sustained 429 means under-provisioned or skewed.

## Writing for performance

- Use **patch** instead of read-modify-write to cut one round trip and the payload.
- Use **bulk mode** or bounded concurrency for loads; bulk groups operations per partition.
- In **`upsert` with big items**, the cost is the item size plus index updates; keep the item lean.
- Set `content_response_on_write_enabled=False` (.NET `EnableContentResponseOnWrite = false`) to skip echoing the stored item back.

```csharp
var opts = new ItemRequestOptions { EnableContentResponseOnWrite = false };
await container.UpsertItemAsync(order, new PartitionKey(order.customerId), opts);
```

## Performance checklist

| Check | Target |
|-------|--------|
| App and account in the same region | Round trip under 5 ms |
| Single client instance | One per process |
| Preferred regions set | Yes |
| Hot paths use point reads | 1 RU per KB |
| Queries include partition key | Single-partition |
| `indexHitRatio` | Near 1.0, retrieved close to output |
| Index policy | Only needed paths, composites for ORDER BY |
| Item size | Under 10-20 KB typical |
| 429 rate | Under 1-5 percent of requests, none sustained |
| Normalized RU max | Under 70-80 percent at peak |
| Diagnostics logged on slow calls | Threshold set (for example 100 ms) |
| Content response on write off | Where payload unused |
| Cache | Integrated cache for repeated reads if useful |

## Key points
- Point reads (id plus partition key) are the fastest, cheapest operation at about 1 RU per KB; design ids so callers can use them.
- Direct mode (TCP) reduces hops in .NET and Java; Python uses gateway, so rely on client reuse and async.
- Never create clients per request; reuse connections and set preferred regions near the app.
- Cross-partition queries multiply RU and latency by the number of physical partitions; include the key, re-key, or add a materialized view.
- Exclude unused paths from the index, and add composite indexes for ORDER BY and multi-property filters.
- Use query metrics and index metrics (`indexHitRatio`, retrieved vs output) to find unindexed filters.
- Log SDK diagnostics only for slow or failed calls, including the activity id.
- Integrated cache gives 0 RU hits for gateway-mode reads that tolerate staleness; throughput redistribution is a stopgap for hot partitions.

## Quiz
Q: Why is a point read cheaper than `SELECT * FROM c WHERE c.id = @id`?
- [ ] It uses a different consistency level
- [x] It bypasses query parsing and index lookup and addresses the item directly
- [ ] It is cached by default
- [ ] It only works in direct mode

Why: A point read is a direct key lookup costing about 1 RU per KB.

Q: Why can a query without a partition key filter cost far more?
- [ ] It disables the index
- [x] It is sent to every physical partition and each does work
- [ ] It forces Strong consistency
- [ ] It bypasses the SDK retry policy

Why: Fan-out multiplies minimum RU cost and tail latency by the partition count.

Q: Which Python SDK connection mode applies?
- [ ] Direct TCP
- [x] Gateway over HTTPS
- [ ] RDMA
- [ ] Memcached protocol

Why: Python uses gateway mode, so client reuse and async concurrency matter most.

Q: Which condition makes the integrated cache return a hit at 0 RU?
- [ ] Strong consistency and direct mode
- [x] Gateway mode through the dedicated gateway, with Session or Eventual consistency and an acceptable max staleness
- [ ] Any query on the default endpoint
- [ ] Only writes

Why: Cache lives in the dedicated gateway and serves reads within the staleness the request permits.

Q: A query returns 5 documents but `retrievedDocumentCount` is 90,000. What does that suggest?
- [ ] The partition key is wrong
- [ ] The cache is cold
- [x] The filter is not served efficiently by the index and the engine scanned many documents
- [ ] The container is serverless

Why: A large gap between retrieved and output counts means the index did not narrow the result.

Q: What is the main caveat of throughput redistribution across partitions?
- [ ] It lowers availability
- [ ] It needs multi-region writes
- [x] It is a stopgap for skew, and a better partition key is the lasting fix
- [ ] It changes the consistency level

Why: Redistribution moves RU/s between physical partitions but does not fix an uneven key distribution.
