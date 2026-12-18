# Cosmos DB interview questions

### What is the Cosmos DB resource hierarchy and which level is the scale unit?
<!-- level: basic; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/resource-model -->
An account contains databases, databases contain containers, and containers contain items. The container is the scalability unit: partitioning, throughput (when dedicated), indexing policy, TTL and unique key constraints are all defined there. Databases are mainly a namespace and an optional place to share throughput across containers.

In the NoSQL API an item is a JSON document, while other APIs expose the same concept as rows, documents, vertices or entities. Server-side code (stored procedures, triggers, UDFs) is scoped to a container too.

A strong answer explains why this matters: because throughput and partitioning attach to the container, modeling decisions such as which entities share a container directly affect cost, transactions and query locality. Entities that need atomic updates must share a container and a partition key value.

- Mention that an account is bound to one API chosen at creation.
- Mention that item size is limited to 2 MB.

### How do you choose a partition key?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/partitioning-overview -->
Choose a key with high cardinality, an even spread of storage and request volume, and presence as an equality filter in your most frequent queries. That combination keeps hot-path queries single-partition and prevents skew.

Practical steps: list the top read and write operations and their frequencies, find the property that appears in most filters, then check its distribution and growth. Good examples are userId or tenantId for multi-user systems, or a deviceId for telemetry. Poor examples are status, country, or the current date, which concentrate traffic.

When no single property fits, build a synthetic key by concatenating fields, or use hierarchical partition keys of up to three levels to retain locality while avoiding the 20 GB logical partition limit. Remember the key cannot be changed afterwards without migrating to a new container.

- Mention that point reads need both id and key.
- Mention the 20 GB logical partition cap.

### What is a request unit and how is its cost determined?
<!-- level: basic; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/request-units -->
A request unit (RU) is a normalized measure of the resources an operation consumes: CPU, memory and IOPS. It abstracts hardware so you provision and reason about throughput in RU/s regardless of operation type.

A point read of a 1 KB item costs about 1 RU. Writes cost more, around five RUs for a small item, rising with item size and with the number of indexed properties. Queries vary with the number of index lookups, documents loaded, result size, predicates and cross-partition fan-out. Consistency level matters too: strong and bounded staleness reads cost roughly double.

Every response reports its charge in the `x-ms-request-charge` header, exposed as `RequestCharge` in SDKs, so measuring is simple. Use that to tune queries and indexing before sizing capacity.

- Mention that exceeding provisioned RU/s returns HTTP 429.
- Mention point reads as the cheapest operation.

### Compare provisioned throughput, autoscale and serverless.
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/throughput-serverless -->
Provisioned (manual) throughput reserves a fixed RU/s billed hourly. It is cheapest per RU for steady, high-utilization workloads, especially with reserved capacity, but you must adjust it yourself.

Autoscale sets a maximum RU/s and scales between 10 percent and that maximum automatically, billing the peak used each hour at a higher rate. It suits variable or unpredictable load where manual scaling would either over-provision or throttle.

Serverless has no reserved capacity; you pay for RUs consumed and storage. It fits development, test, prototypes and small spiky applications, but has limits: a single region, a cap on per-container storage and throughput burst, and no shared database throughput.

Selecting between them comes from the utilization profile. If average usage is above roughly two thirds of peak, manual is cheaper; below that, autoscale tends to win; for rare traffic, serverless.

- Mention that you can migrate between manual and autoscale.
- Mention that capacity mode serverless is chosen at account creation.

### Explain the five consistency levels and the default.
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/consistency-levels -->
From strongest to weakest: strong (linearizable reads), bounded staleness (reads lag writes by at most K versions or T time), session (read-your-writes within a session), consistent prefix (reads never see out-of-order writes) and eventual (no ordering guarantee). The default is session.

Session is the pragmatic choice because it gives users the experience they expect, seeing their own writes, at low latency and RU cost. Strong provides global linearizability but increases write latency across regions and is not available with multi-region writes. Bounded staleness suits scenarios requiring a predictable lag bound, for instance leaderboards or dashboards across regions.

The account default can be relaxed per request, but not strengthened. When several instances serve one user, propagate the session token, otherwise reads may not reflect that user's writes.

- Mention RU cost differences for strong and bounded staleness reads.
- Mention that multi-region writes exclude strong.

### How does the indexing policy affect cost and performance?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/index-policy -->
By default every property is indexed, which makes arbitrary queries efficient but raises the RU cost of writes and increases storage. The indexing policy lets you include or exclude paths, define composite indexes for multi-property ORDER BY and filter combinations, and add spatial and vector indexes.

For write-heavy workloads, exclude everything with `/*` and opt in the specific paths used in filters and sorts. This can reduce write charges significantly. For read-heavy workloads with varied queries, the default may be fine.

Composite indexes are required for ORDER BY over more than one property, and help queries with equality plus range filters. Policy updates are applied online as a background transformation using spare RUs, so large containers take time to finish, and queries meanwhile may use the old index.

Measure with index metrics returned by queries to find missing indexes.

- Mention that unindexed paths force scans.
- Mention that id and partition key are always efficiently addressable.

### What is the change feed and what are its limits?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/change-feed -->
The change feed is an ordered log of changes to a container, per logical partition, that applications read to react to new and updated items. It drives event publishing, materialized views, search indexing and cache refresh without polling queries.

You consume it with Azure Functions triggers or the change feed processor, which coordinates multiple workers via a lease container and checkpoints progress. Delivery is at least once, so handlers must be idempotent.

Limits to know: the default latest-version mode does not emit deletes and only shows the final state of an item between reads, not each intermediate update. Use soft deletes with a flag and TTL, or the all-versions-and-deletes mode where available, if you need that history. Ordering is guaranteed only within a logical partition, not across partitions.

- Mention that processing is parallelized by physical partition.
- Mention the lease container.

### How do multi-region writes work and how are conflicts handled?
<!-- level: advanced; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/conflict-resolution-policies -->
With multi-region writes enabled, every region accepts writes and replicates to the others asynchronously. This gives low write latency near users and higher write availability, but concurrent updates to the same item in different regions can conflict.

Cosmos DB provides conflict resolution policies. Last-writer-wins (default) uses the system `_ts` timestamp or a custom numeric path, with the highest value winning. A custom policy, for the NoSQL API, registers a merge stored procedure to combine versions, or leaves conflicts in the conflicts feed for the application to resolve.

Design to avoid conflicts where possible: partition writes by region affinity, use append-only data and idempotent updates. Note that strong consistency cannot be used with multi-region writes, and the cost rises because RU/s are billed in every region.

- Mention that the conflict policy is set at container creation.
- Mention session consistency still gives read-your-writes within a region.

### What is a hot partition and how do you fix it?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/request-units -->
A hot partition receives a disproportionate share of requests or data. Since provisioned throughput divides evenly across physical partitions, the hot one exhausts its portion and throttles with 429 while others sit idle, so overall utilization looks low.

Detect it by examining Normalized RU Consumption split by partition key range in Azure Monitor, and partition key statistics in diagnostic logs. Compare per-partition values: one near 100 percent while the average is low confirms skew.

Fixes revolve around the key. Choose a higher-cardinality property, build a synthetic key that adds a bucket suffix, or use hierarchical partition keys to spread large tenants. If the key cannot change, cache hot reads, queue writes, or migrate to a new container with the revised key using the change feed or data migration tools.

- Mention that adding RU/s alone is wasteful.
- Mention time-based keys as a classic cause.

### When would you use transactional batch or a stored procedure?
<!-- level: advanced; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/database-transactions-optimistic-concurrency -->
Use either when several operations must succeed or fail together. Both are scoped to a single logical partition, so all items must share the partition key value.

Transactional batch, available in the SDKs, groups up to 100 operations (create, replace, upsert, delete, read) into one atomic request. It is simpler, strongly typed, and easy to test, so it is the default choice.

Stored procedures run JavaScript on the server, with bounded execution time, and make sense when you need conditional logic between operations without round trips, or bulk server-side processing within a partition. They are more difficult to version, debug and test.

Neither supports cross-partition atomicity. For that, use the saga or outbox approach combined with the change feed, or model data so the items that must change together share a partition key.

- Mention that failures roll back the whole batch.
- Mention the 100-operation limit.

### What are the key SDK best practices for production?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/nosql/best-practice-dotnet -->
Use one singleton `CosmosClient` per account for the application lifetime, since it holds connection pools and routing caches. Keep the SDK current, prefer direct connection mode where supported, and set the application region so reads go to the nearest replica.

Use point reads instead of queries when you have id and partition key. Provide the partition key on queries, request only needed properties, and page with continuation tokens. Enable bulk execution for large loads, and use the built-in retry policy for 429s rather than writing custom loops.

Observability matters as well: capture the diagnostics string for slow requests and log request charge. Use the TCP connection settings recommended for your environment, and avoid blocking on async calls to prevent thread starvation.

- Mention gateway mode only for firewalled networks or the dedicated gateway.
- Mention that a client per request causes socket exhaustion.

### How do you control and reduce Cosmos DB cost?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/optimize-cost-throughput -->
Start with measurement: use Azure Monitor for RU consumption, normalized utilization and storage, then attribute costs by container.

Next, right-size throughput and capacity mode: autoscale for variable load, serverless for sporadic use, reserved capacity for steady usage. Reduce RUs per operation by trimming the indexing policy, using point reads, selecting fewer properties, keeping items small, and avoiding cross-partition queries. Cache repeated reads with the integrated cache or in the application.

Control storage with TTL and archiving, and avoid regions you do not need. Remember that multi-region multiplies throughput charges, and continuous backup and analytical store are billed separately. Set budgets and alerts in Cost Management, and review after every load test, because leftover high throughput settings are a classic source of waste.

- Mention reserved capacity discounts.
- Mention that deletes via TTL do not consume RUs.

### How should access to Cosmos DB be secured?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/database-security -->
Apply layers. For identity, use Microsoft Entra ID with managed identities and data-plane RBAC roles, then disable key authentication with `disableLocalAuth` so no shared secret exists. Keep management-plane permissions separate through Azure RBAC.

For the network, use private endpoints with private DNS, turn off public network access, and use firewall rules or service endpoints only where private endpoints are impractical. Data is encrypted at rest by default; add customer-managed keys when policy requires control over key rotation, and Always Encrypted for sensitive properties that even administrators should not read.

Add monitoring: diagnostic logs to Log Analytics, alerts on unusual access, and Microsoft Defender for Cosmos DB. Enable continuous backup to recover from accidental or malicious deletion, and apply resource locks to prevent account deletion.

- Mention resource tokens for narrow delegated access.
- Mention rotating keys if they must be used.

### What is vector search in Cosmos DB and where does it fit?
<!-- level: advanced; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/nosql/vector-search -->
Cosmos DB for NoSQL can store embeddings in items and query nearest neighbours using the `VectorDistance` function. It supports retrieval for RAG, recommendations and semantic search without a separate vector database.

Setup involves a vector embedding policy (path, data type, dimensions, distance function such as cosine) and a vector index of type flat, quantizedFlat or DiskANN in the indexing policy. DiskANN provides scalable approximate search with low latency; flat is exact but suits small collections. These policies are defined when the container is created.

A major advantage is hybrid queries: combine similarity with scalar filters (tenant, category, date) and keep vectors consistent with the operational data under the same security and replication model. Watch cost: high-dimension vectors increase item size and indexing RUs, so size embeddings sensibly and exclude vector paths from standard indexes.

- Mention that embeddings are generated outside, for example with Azure OpenAI.
- Mention that you choose the distance function to match your embedding model.

### How do you monitor Cosmos DB health?
<!-- level: basic; kind: concept; ref: https://learn.microsoft.com/azure/cosmos-db/monitor -->
Use Azure Monitor metrics and logs. Key metrics are Normalized RU Consumption (aim to keep sustained values well below 100 percent), total request units, request count by status code with attention to 429 and 5xx, server-side latency, data and index storage, and replication latency for multi-region accounts.

Enable diagnostic settings to send resource logs to Log Analytics so you can query for expensive operations, partition key statistics and slow queries using Kusto. Cosmos DB Insights in the portal provides curated dashboards.

On the client, log request charge and diagnostics for slow operations. Set alerts for sustained throttling, high normalized RU, availability dips and latency over your SLO, and tie them to runbooks.

- Mention that averages hide hot partitions.
- Mention the SLA-backed latency for point operations.
