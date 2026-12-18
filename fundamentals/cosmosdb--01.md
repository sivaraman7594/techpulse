## 1. Foundations

### Resource model
<!-- level: basic; ref: https://learn.microsoft.com/azure/cosmos-db/resource-model -->
Azure Cosmos DB is a fully managed, globally distributed database service. Its resource hierarchy starts with an account, which holds databases, which hold containers, which hold items. The container is the unit of scalability: throughput, partitioning, indexing policy and TTL are all configured at container level (or shared at database level).

Items are schema-agnostic JSON documents in the NoSQL API. Every item needs an `id` that is unique within its logical partition, plus the partition key value you chose for the container. Stored procedures, triggers and user-defined functions also live inside a container.

Understanding this hierarchy matters because cost and performance decisions attach to specific levels. Setting throughput on a database shares it among containers, while setting it on a container dedicates it.

```json
{ "id": "order-1001", "customerId": "c-42", "total": 59.90, "status": "paid" }
```

- Pitfall: treating a container like a relational table. Store related entities that are read together in the same container.
- Interview tip: state that the container, not the database, is the scale and partitioning boundary.

### APIs and choosing one
<!-- level: basic; ref: https://learn.microsoft.com/azure/cosmos-db/choose-api -->
Cosmos DB exposes several APIs over the same distributed engine: NoSQL (the native API with SQL-like queries), MongoDB, Cassandra, Gremlin (graph) and Table. The API is chosen when the account is created and cannot be changed afterwards, so the decision deserves care.

For new applications, the NoSQL API is normally the right choice because it receives new features first, including vector search, the latest SDK capabilities and the richest query surface. The compatibility APIs exist mainly to migrate existing workloads with minimal code change, letting teams keep their drivers and tooling.

A good decision rule: greenfield equals NoSQL; existing MongoDB or Cassandra application you do not want to rewrite equals the matching API; graph traversals equals Gremlin, with the caveat that graph workloads are sometimes better modeled in NoSQL.

```sql
SELECT c.id, c.total FROM c WHERE c.customerId = "c-42"
```

- Pitfall: picking a compatibility API for a new build and later discovering a feature gap.
- Interview tip: mention that one account supports one API.

### Partitioning and the partition key
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/partitioning-overview -->
Cosmos DB scales horizontally by splitting a container into physical partitions. Items are grouped into logical partitions by the value of the partition key, and each logical partition is capped at 20 GB. Physical partitions are managed for you and hold many logical partitions; the service splits them as data or throughput grows.

A good partition key has high cardinality, spreads both storage and request volume evenly, and appears in your most frequent queries as an equality filter. Queries that include the key are routed to one partition; queries that omit it fan out across all partitions, costing more RUs and latency.

Hierarchical partition keys allow up to three levels (for example tenantId, then userId), which helps multitenant workloads exceed the 20 GB logical limit per tenant.

```csharp
var container = db.GetContainer("orders");
await container.CreateItemAsync(order, new PartitionKey(order.CustomerId));
```

- Pitfall: the key cannot be changed in place; changing it means migrating data to a new container.
- Interview tip: explain the trade-off between query locality and even distribution.

### Hot partitions
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/nosql/how-to-model-partition-example -->
A hot partition occurs when a disproportionate share of requests or storage lands on one logical or physical partition. Because throughput is divided evenly across physical partitions, a hot one hits its share of RU/s and returns HTTP 429 while the container overall looks underused.

Typical causes are low-cardinality keys (such as status or country), time-based keys where all writes target "today", and a single large tenant. Azure Monitor and the Insights views show normalized RU consumption per partition key range, which is the first place to confirm skew.

Remedies include choosing a more granular key, using a synthetic key that combines fields (for example customerId plus a bucket number), adopting hierarchical partition keys, and spreading writes with a suffix. Reads then need to account for the bucket.

```text
partitionKey = tenantId + "-" + (hash(orderId) % 10)
```

- Pitfall: raising RU/s to fix 429s caused by skew; you pay for capacity that the hot partition still cannot use.
- Interview tip: always ask whether the 429s are uniform or concentrated.

### Throughput: RU/s and capacity modes
<!-- level: basic; ref: https://learn.microsoft.com/azure/cosmos-db/request-units -->
A Request Unit (RU) is the normalized currency for the CPU, memory and IO cost of an operation. A point read of a 1 KB item costs 1 RU; writes, larger items, more indexed properties and complex queries cost more. Every response returns the charge in the `x-ms-request-charge` header.

You choose a capacity mode per account or container. Provisioned throughput (standard) reserves a fixed RU/s and bills hourly. Autoscale scales between 10 percent and 100 percent of a maximum you set, ideal for variable but predictable workloads. Serverless bills per RU consumed with no reservation, suiting dev, test and spiky low-volume apps with storage and throughput limits.

When demand exceeds provisioned RU/s, requests receive 429 with a retry-after hint, and the SDK retries automatically a limited number of times.

```csharp
ItemResponse<Order> r = await container.ReadItemAsync<Order>(id, pk);
Console.WriteLine(r.RequestCharge);
```

- Pitfall: provisioning for peak with standard mode when autoscale would cost less.
- Interview tip: quote point reads as the cheapest operation.

### Indexing policy
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/index-policy -->
By default Cosmos DB indexes every property of every item automatically, using an inverted index over paths. This makes ad hoc queries fast but increases write RU cost and storage. The indexing policy lets you tune that trade-off with included paths, excluded paths, composite indexes, spatial indexes and vector indexes.

For write-heavy containers, switch to an opt-in model: exclude `/*` and include only the paths you filter or sort on. Composite indexes are required for ORDER BY on multiple properties and speed up filters combining equality and range predicates.

Policy changes are applied online as a background re-index, consuming spare throughput, and queries may return partial results while indexing is in progress, depending on index mode.

```json
{
  "indexingMode": "consistent",
  "includedPaths": [{ "path": "/customerId/?" }],
  "excludedPaths": [{ "path": "/*" }],
  "compositeIndexes": [[{ "path": "/customerId" }, { "path": "/orderDate", "order": "descending" }]]
}
```

- Pitfall: forgetting a composite index and seeing ORDER BY queries fail or cost many RUs.
- Interview tip: lower write RU charge by excluding unused paths.

### Consistency levels
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/consistency-levels -->
Cosmos DB offers five tunable consistency levels, ordered from strongest to weakest: strong, bounded staleness, session, consistent prefix and eventual. They trade read consistency against latency, availability and throughput.

Session is the default and the most widely used. Within a single client session it guarantees read-your-writes, monotonic reads and monotonic writes, while being cheap. Strong gives linearizability but adds write latency in multi-region accounts and is unavailable with multi-region writes. Bounded staleness limits lag by versions or time. Consistent prefix guarantees ordered reads without gaps; eventual offers the lowest cost but no ordering guarantees.

You set a default at the account level and can relax it per request, but never strengthen above it. Reads at strong or bounded staleness consume roughly twice the RUs of the weaker levels.

```csharp
var client = new CosmosClient(conn, new CosmosClientOptions {
    ConsistencyLevel = ConsistencyLevel.Eventual });
```

- Pitfall: using session consistency across multiple client instances without passing the session token.
- Interview tip: name the default and justify why.

### Change feed
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/change-feed -->
The change feed is a persistent, ordered log of inserts and updates to a container, ordered within each logical partition. It lets you react to data changes without polling: materialized views, search index sync, event publishing and cache invalidation are typical uses.

In latest version mode, deletes are not captured, so soft-delete with a TTL when you need to propagate removals. All versions and deletes mode (preview or limited availability depending on account) captures intermediate changes and deletes. Consumers can use Azure Functions with the Cosmos DB trigger or the change feed processor in the SDK, which stores progress in a lease container and distributes partitions among workers.

```csharp
var processor = container.GetChangeFeedProcessorBuilder<Order>("sync", HandleAsync)
    .WithInstanceName("worker1").WithLeaseContainer(leases).Build();
await processor.StartAsync();
```

- Pitfall: handlers must be idempotent because delivery is at least once.
- Interview tip: contrast with polling queries and mention lease containers.

## 2. Distribution and data lifecycle

### Global distribution and multi-region writes
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/distribute-data-globally -->
You can add or remove Azure regions on a Cosmos DB account at any time without downtime. Data is replicated automatically, giving low-latency reads close to users and high availability through regional failover. With a single write region, all writes go to the primary and other regions are read replicas; automatic failover promotes another region by priority.

Multi-region writes let every region accept writes, reducing write latency and improving write availability. Since the same item may change in two regions concurrently, conflicts must be resolved: last-writer-wins on a timestamp or numeric path is the default, and custom resolution is available for the NoSQL API through a merge procedure or the conflicts feed.

Availability zones add resilience within a region. Billing scales with the number of regions since RU/s are charged per region.

```csharp
new CosmosClientOptions { ApplicationRegion = Regions.WestEurope };
```

- Pitfall: enabling multi-region writes without designing for conflicts or strong consistency incompatibility.
- Interview tip: relate regions to SLA percentages.

### Time to live
<!-- level: basic; ref: https://learn.microsoft.com/azure/cosmos-db/time-to-live -->
Time to live (TTL) automatically deletes items after a number of seconds since their last modification (the `_ts` system property). You enable it by setting a default TTL on the container: `-1` means enabled but items never expire unless they carry their own `ttl`, while a positive value is the default lifetime. An item-level `ttl` overrides the container default.

Expiry runs in the background using leftover RUs, so it never competes with your application requests, and expired items stop appearing in queries even if the physical delete lags slightly. TTL deletions do not cost you RUs.

TTL suits session data, telemetry, cache-like data and retention-limited records, and pairs well with the change feed in the all-versions mode when downstream systems need to know about deletions.

```json
{ "id": "s-1", "userId": "u1", "ttl": 3600 }
```

- Pitfall: setting an item `ttl` while the container TTL is off, which does nothing.
- Interview tip: mention that deletes are free in RU terms.

### Transactions and server-side programming
<!-- level: advanced; ref: https://learn.microsoft.com/azure/cosmos-db/database-transactions-optimistic-concurrency -->
Cosmos DB provides ACID transactions scoped to a single logical partition. You get them via transactional batch in the SDK (up to 100 operations that succeed or fail together) or through JavaScript stored procedures, which execute server-side within the partition and are atomic. Triggers (pre and post) and user-defined functions complete the server-side model.

Use transactional batch for most multi-item atomic writes because it is simpler to version and test than a stored procedure. Stored procedures remain useful for bulk logic with branching close to the data, though they have a bounded execution time.

Transactions across partitions or containers are not supported, so design the partition key so that items needing atomic updates share a key. When that is impossible, use patterns such as sagas or the outbox with the change feed.

```csharp
var batch = container.CreateTransactionalBatch(new PartitionKey("c-42"))
    .CreateItem(order).ReplaceItem(cust.id, cust);
using var res = await batch.ExecuteAsync();
```

- Pitfall: assuming a cross-partition query inside a transaction is possible.
- Interview tip: say "transactions are per logical partition".

### SDK best practices
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/nosql/best-practice-dotnet -->
Most production issues come from SDK usage rather than the service. Use the latest SDK, and create one `CosmosClient` per account for the lifetime of the application as a singleton; it manages connections, caches routing information and retries. Creating a client per request exhausts sockets and adds latency.

Prefer direct connection mode in .NET and Java for lower latency. Set the preferred or application region so the client reads from the nearest replica. Use point reads (`ReadItemAsync` with id and key) instead of queries when you know both, since they cost far less. Always pass the partition key in queries, use continuation tokens with `FeedIterator` for paging, and log diagnostics when latency exceeds a threshold.

Enable bulk mode for large ingestion and handle 429 using the built-in retry options rather than custom loops.

```csharp
builder.Services.AddSingleton(new CosmosClient(conn,
    new CosmosClientOptions { ConnectionMode = ConnectionMode.Direct }));
```

- Pitfall: reading data with `SELECT * WHERE c.id = @id` instead of a point read.
- Interview tip: always mention singleton client.
