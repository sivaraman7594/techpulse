## 3. Modeling and querying

### Data modeling: embed or reference
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/nosql/modeling-data -->
Modeling for Cosmos DB starts from access patterns, not entities. Embedding related data inside one item lets a single point read return everything and enables atomic updates, so it fits one-to-few relationships and data read together, such as an order with its line items.

Referencing, where items store the id of another item, fits one-to-many relationships with unbounded growth (a user with millions of events), or data that changes independently and is shared widely. Item size is limited to 2 MB, and large arrays make updates expensive.

Denormalization is normal here: copy a customer name into each order if you display it constantly, and keep copies in sync with the change feed. Placing different entity types in one container with a shared partition key (a `type` property distinguishes them) enables transactions and single-query reads.

```json
{ "id": "o1", "customerId": "c-42", "type": "order",
  "lines": [{ "sku": "A1", "qty": 2 }] }
```

- Pitfall: embedding an unbounded array that grows past the item size limit.
- Interview tip: begin by listing the top queries.

### Query optimization
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/nosql/query/getting-started -->
Query cost is driven by how many index entries and documents the engine must touch. Filters on the partition key route to one partition; filters on indexed properties use the index; functions applied to a property, such as `LOWER(c.name)`, may prevent index use unless a computed property is defined.

Use the query metrics and index metrics from the SDK diagnostics to see retrieved versus output document counts. A large gap means a poor filter. Project only the properties you need, avoid `SELECT *` on large items, and avoid `OFFSET LIMIT` for deep paging in favor of continuation tokens.

Cross-partition queries are acceptable occasionally but should not be your hot path. Computed properties and composite indexes can turn expensive scans into indexed lookups.

```sql
SELECT c.id, c.total FROM c
WHERE c.customerId = @cid AND c.orderDate >= @from
ORDER BY c.orderDate DESC
```

- Pitfall: using `CONTAINS` on a large unindexed text property for search.
- Interview tip: cite request charge per query as your tuning metric.

### Throttling and retry handling
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/request-units -->
When a container exhausts its RU/s budget, Cosmos DB responds with HTTP 429 (request rate too large) and a `x-ms-retry-after-ms` header. The SDKs retry automatically, by default up to nine times or 30 seconds in the .NET SDK, before surfacing the exception.

A small number of retried 429s is healthy and means you are using the capacity you pay for. Sustained 429s mean you must diagnose: check whether the throttling is on all partition key ranges (add RU/s or use autoscale) or concentrated on one (a hot partition, fix the key), and whether a few expensive queries dominate.

Smoothing the load helps too: queue ingestion, use bulk mode with its built-in rate adaptation, and avoid bursts from batch jobs.

```csharp
new CosmosClientOptions {
    MaxRetryAttemptsOnRateLimitedRequests = 5,
    MaxRetryWaitTimeOnRateLimitedRequests = TimeSpan.FromSeconds(15) };
```

- Pitfall: swallowing 429 exceptions and losing writes.
- Interview tip: distinguish uniform from partition-level throttling.

## 4. Cost, operations and security

### Cost optimization
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/optimize-cost-throughput -->
Cosmos DB cost has three drivers: provisioned or consumed throughput, stored data, and regions and extras such as backups, analytical storage and the dedicated gateway. Throughput is normally the largest.

Start by choosing the right capacity mode: autoscale for variable load, serverless for sporadic, standard for steady high utilization. Reserved capacity (one or three year commitments) gives a meaningful discount on steady provisioned RU/s. Reduce RU consumption through lean indexing policies, point reads, projections, smaller items, and avoiding cross-partition queries.

Storage costs fall by using TTL, archiving cold data to cheaper storage through the change feed or analytical export, and avoiding duplicated large payloads. Do not replicate to more regions than your availability and latency goals require, since each region multiplies throughput cost. Use Azure Cost Management budgets and alerts.

- Pitfall: leaving provisioned RU/s at peak levels after a load test.
- Interview tip: show a cost review checklist starting with indexing and throughput mode.

### Monitoring and diagnostics
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/monitor -->
Cosmos DB integrates with Azure Monitor. Platform metrics include Total Request Units, Normalized RU Consumption, request counts by status code, server-side latency, data and index usage, and replication latency. Normalized RU Consumption, shown per partition key range, is the key signal for saturation and hot partitions.

Diagnostic settings route resource logs (data plane requests, partition key statistics, query runtime statistics) to a Log Analytics workspace, storage or Event Hubs, where Kusto queries find the most expensive operations, top partition keys and slow requests.

On the client side, capture the SDK diagnostics string for operations that exceed a latency threshold; it reveals retries, regions contacted and connection details. Alert on 429 rate, normalized RU near 100 percent sustained, availability drops and unusual latency.

```kusto
AzureDiagnostics
| where ResourceProvider == "MICROSOFT.DOCUMENTDB" and statusCode_s == "429"
| summarize count() by bin(TimeGenerated, 5m)
```

- Pitfall: relying on average utilization, which hides one saturated partition.
- Interview tip: name Normalized RU Consumption.

### Authentication and authorization
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/nosql/how-to-grant-data-plane-access -->
Cosmos DB supports account keys, resource tokens and Microsoft Entra ID with role-based access control for the data plane. For applications on Azure, the recommended approach is managed identities with built-in data roles such as Cosmos DB Built-in Data Reader and Data Contributor (or custom roles), assigned at account, database or container scope.

This removes secrets from configuration and gives per-identity auditing. Once Entra-only access is in place you can disable key-based authentication entirely with the `disableLocalAuth` account property. Management-plane operations (creating accounts, changing throughput) use standard Azure RBAC and are separate from data-plane roles.

Resource tokens remain useful for delegating narrowly scoped, time-limited access to untrusted clients, though a backend API is usually better.

```csharp
var client = new CosmosClient(endpoint, new DefaultAzureCredential());
```

- Pitfall: committing the primary key in app settings and never rotating it.
- Interview tip: management plane and data plane roles are different.

### Network security and encryption
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/database-security -->
Data is always encrypted at rest with service-managed keys and in transit with TLS. Customer-managed keys in Azure Key Vault add control over the key lifecycle, and Always Encrypted client-side encryption protects selected properties so the service never sees plaintext.

For network isolation, start with the IP firewall and virtual network service endpoints, then move to private endpoints, which place the account on a private IP in your VNet and let you turn off public network access. Pair this with private DNS zones so the account name resolves correctly, one zone entry per sub-resource.

Defense in depth also includes Microsoft Defender for Cosmos DB for threat detection, audit through diagnostic logs, and continuous backup with point-in-time restore as protection against accidental deletion.

- Pitfall: private endpoint created without DNS configuration, causing connections to fail or use the public address.
- Interview tip: list encryption at rest, in transit and client-side separately.

### Backup and restore
<!-- level: basic; ref: https://learn.microsoft.com/azure/cosmos-db/online-backup-and-restore -->
Cosmos DB offers two backup modes. Periodic backup is the default: snapshots are taken at an interval you configure (default every four hours) and retained for a set period (default two copies), and restores require a support request. Continuous backup enables point-in-time restore within a 7-day or 30-day window, performed self-service to a new account at any second, including after accidental deletion of databases or containers.

Restoring always creates a new account, so applications must be repointed or data copied back. Continuous backup is billed per region and cannot be combined with some features on older accounts, so review limitations before switching. Migration from periodic to continuous is supported as a one-way operation.

Backups are not a substitute for multi-region replication: replication protects against regional failure, whereas backups protect against logical corruption and deletes.

- Pitfall: assuming replicas protect you from a bad deployment that deletes data.
- Interview tip: say restore goes to a new account.

## 5. Advanced capabilities

### Integrated cache and dedicated gateway
<!-- level: advanced; ref: https://learn.microsoft.com/azure/cosmos-db/integrated-cache -->
The integrated cache is an in-memory cache built into the dedicated gateway, a paid compute tier that sits between your application and the Cosmos DB backend for the NoSQL API. Point reads and queries served from the cache cost zero RUs, which can sharply cut costs for read-heavy workloads with repeated identical requests.

The application connects using the dedicated gateway endpoint in gateway connection mode, and requests must use session or eventual consistency to be cacheable. You can tune staleness with `MaxIntegratedCacheStaleness` per request. Cached queries must be identical, including parameters.

Use it when you are spending a high amount of RUs on repeated reads of data that tolerates staleness, such as product catalogs. It is not a fit for write-heavy, strongly consistent, or highly varied queries, and the extra node cost must be less than the RU savings.

```csharp
var opts = new ItemRequestOptions {
    ConsistencyLevel = ConsistencyLevel.Eventual };
```

- Pitfall: connecting with direct mode, which bypasses the cache.
- Interview tip: compare with application-level cache-aside.

### Vector search
<!-- level: advanced; ref: https://learn.microsoft.com/azure/cosmos-db/nosql/vector-search -->
Cosmos DB for NoSQL supports vector search natively, allowing you to store embeddings beside the operational data and query by similarity, which is the retrieval step of retrieval-augmented generation (RAG). You define a vector embedding policy on the container (path, data type, dimensions, distance function) and a vector index in the indexing policy.

Index types include flat, quantizedFlat and DiskANN. DiskANN offers low-latency approximate search at large scale, while flat gives exact results for small sets. Queries use the `VectorDistance` function with `ORDER BY` and `TOP`, and can combine vector similarity with ordinary filters for hybrid retrieval.

Because the embedding policy and vector index are set at container creation, plan dimensions and distance metric up front. Keeping vectors beside the source data avoids a separate vector database and keeps one consistency and security model.

```sql
SELECT TOP 5 c.id, VectorDistance(c.embedding, @q) AS score
FROM c ORDER BY VectorDistance(c.embedding, @q)
```

- Pitfall: excluding the vector path from the indexing policy or not excluding it from regular indexing, inflating RU cost.
- Interview tip: relate it to RAG.

### Analytical and operational integration
<!-- level: advanced; ref: https://learn.microsoft.com/azure/cosmos-db/analytical-store-introduction -->
Running analytics on a transactional store competes with production traffic. Cosmos DB's analytical store is a fully isolated column-oriented copy of operational data, kept in sync automatically, with no RU consumption and no impact on transactional performance. It can be queried from Azure Synapse Link or through Microsoft Fabric mirroring, which replicates data into OneLake for use in Fabric workloads.

You enable analytical store on the container, optionally with an analytical TTL that controls retention independently of the transactional TTL. Schema is inferred automatically, with a well-defined or full-fidelity representation of changing types.

Alternatives include using the change feed to push data to a lake or warehouse, which gives more transformation control. Choose analytical store or mirroring when you want near-real-time analytics with minimal engineering.

- Pitfall: running broad aggregate queries on the transactional store and starving the application of RUs.
- Interview tip: describe analytical store as isolation of workloads.

### Multitenancy patterns
<!-- level: advanced; ref: https://learn.microsoft.com/azure/architecture/guide/multitenant/service/cosmos-db -->
Multitenant SaaS on Cosmos DB can follow several isolation models. Partition key per tenant in a shared container is cheapest and scales best, but offers soft isolation and noisy-neighbour risk. Container per tenant improves isolation and allows per-tenant indexing and TTL, though each container has throughput minimums and limits. Database or account per tenant gives the strongest isolation and billing separation at higher operational cost.

Hierarchical partition keys (tenantId, then userId or another level) enable a large tenant to exceed 20 GB and keep queries targeted. Shared database throughput with autoscale handles many small containers economically.

Mixed models are common: pool small tenants in a shared container and give premium tenants dedicated containers or accounts. Combine with per-tenant resource governance and monitor RU per tenant key to expose noisy neighbours.

- Pitfall: thousands of containers each with dedicated throughput, producing high fixed cost.
- Interview tip: tie the model to isolation, cost and tenant size.

### Autoscale and throughput sharing
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/cosmos-db/provision-throughput-autoscale -->
Autoscale lets Cosmos DB adjust RU/s between 10 percent of a configured maximum (Tmax) and Tmax itself, based on usage, and bills each hour for the highest throughput reached. The per-RU rate is higher than standard provisioned throughput, so autoscale pays off when average utilization is below roughly two thirds of the peak.

Throughput can be assigned to a single container (dedicated) or to a database (shared), where all containers draw from the same pool. Shared throughput suits many small containers with uneven activity, but one busy container can starve the others, and there is a limit on how many containers can share without a dedicated allocation.

Each physical partition receives an equal share of the total, so scaling past the throughput one partition can serve requires splits. Autoscale can be enabled on or migrated from manual throughput in the portal or via the SDK.

```csharp
await db.CreateContainerIfNotExistsAsync(props,
    ThroughputProperties.CreateAutoscaleThroughput(4000));
```

- Pitfall: choosing autoscale for a flat constant workload and paying the premium.
- Interview tip: quote the 10 percent floor.
