## 3. Resilience patterns

### Circuit breaker
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/patterns/circuit-breaker -->
A circuit breaker wraps calls to a remote dependency and stops calling it when failures reach a threshold, failing fast instead of waiting for timeouts. It has three states: closed (calls pass, failures are counted), open (calls fail immediately for a cooldown period) and half-open (a few trial calls test recovery; success closes the circuit, failure reopens it).

This protects the caller's threads and connections from piling up on a slow dependency, gives the failing service room to recover, and avoids cascading failures. Pair it with a fallback such as cached data, a default response or a queued request.

In .NET, Polly (and Microsoft.Extensions.Http.Resilience) provides circuit breakers configured by failure ratio, sampling duration and break duration.

```csharp
builder.Services.AddHttpClient("pay").AddResilienceHandler("pay", b =>
    b.AddCircuitBreaker(new() { FailureRatio = 0.5, MinimumThroughput = 20,
        BreakDuration = TimeSpan.FromSeconds(30) }));
```

- Pitfall: one breaker shared by unrelated endpoints, so one bad route blocks healthy ones.
- Interview tip: describe all three states and the fallback.

### Retry with exponential backoff
<!-- level: basic; ref: https://learn.microsoft.com/azure/architecture/patterns/retry -->
The retry pattern handles transient faults, such as brief network errors, throttling (429) or failover, by repeating the operation. Wait between attempts with exponential backoff, doubling the delay each time, and add random jitter so many clients do not retry in lockstep and create a retry storm.

Retry only errors that are transient, never validation failures or authorization errors, and cap attempts and total time. Respect `Retry-After` headers. Many Azure SDKs (Cosmos DB, Service Bus, Storage) already include retry policies, so avoid stacking another layer on top, which multiplies attempts.

Only retry operations that are idempotent or protected by an idempotency key; otherwise a retry after a timeout may duplicate a payment. Combine retries with a circuit breaker so persistent failure stops quickly.

```csharp
.AddRetry(new() { MaxRetryAttempts = 4, BackoffType = DelayBackoffType.Exponential,
    UseJitter = true, Delay = TimeSpan.FromMilliseconds(200) })
```

- Pitfall: nested retries across layers producing dozens of calls per failure.
- Interview tip: mention jitter and idempotency together.

### Bulkhead isolation
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/patterns/bulkhead -->
Named after ship compartments, the bulkhead pattern isolates resources so that failure or overload in one area cannot sink the whole system. Each dependency or workload gets its own pool of threads, connections, instances or queue capacity.

Examples: separate HttpClient connection limits or concurrency limiters per downstream service; separate worker pools or queues for premium and free tenants; distinct app service plans for critical and batch workloads; separate Service Bus queues for different message priorities.

Without bulkheads, a slow reporting query can consume all database connections and take down checkout. With them, the damaged compartment degrades while the rest continues.

Bulkheads reduce utilization efficiency because reserved capacity may sit idle, so size them against real criticality and load.

```csharp
.AddConcurrencyLimiter(permitLimit: 20, queueLimit: 50)
```

- Pitfall: one shared thread pool for everything, hiding the cause of cascading slowness.
- Interview tip: give an example per level, from process to infrastructure.

### Health endpoint monitoring and timeouts
<!-- level: basic; ref: https://learn.microsoft.com/azure/architecture/patterns/health-endpoint-monitoring -->
Resilience depends on knowing health and bounding waits. A health endpoint, such as `/health/live` and `/health/ready`, reports whether the process is running and whether its dependencies (database, broker) are usable. Load balancers, Front Door, Kubernetes and App Service health checks use them to route traffic away from unhealthy instances.

Separate liveness (restart me) from readiness (do not send traffic yet); a failing dependency should usually make an instance unready, not trigger restarts that worsen an outage.

Timeouts are equally critical: every outbound call needs an explicit timeout shorter than the caller's own, because the default can be minutes. Propagate cancellation tokens so abandoned work stops.

```csharp
builder.Services.AddHealthChecks().AddSqlServer(cs, tags: new[] { "ready" });
app.MapHealthChecks("/health/ready", new() { Predicate = c => c.Tags.Contains("ready") });
```

- Pitfall: health checks that run expensive queries on every probe.
- Interview tip: separate liveness and readiness.

## 4. Performance, data and evolution

### Cache-aside
<!-- level: basic; ref: https://learn.microsoft.com/azure/architecture/patterns/cache-aside -->
In cache-aside, the application manages the cache. On a read, it checks the cache; on a miss it loads from the data store, writes the value into the cache with an expiration and returns it. On a write, it updates the store and then invalidates (or updates) the cached entry.

It suits read-heavy data that tolerates brief staleness, such as product catalogs or reference data. Azure Cache for Redis is the typical store. Choose time-to-live values per data type, and design keys carefully, including tenant and version.

Concerns: stale data between update and invalidation, cache stampede when a popular key expires and many requests hit the database (mitigate with locks, jitter or early refresh), and cold start after restarts. The system must still work, more slowly, when the cache is down.

```csharp
var json = await cache.StringGetAsync(key);
if (json.IsNullOrEmpty) { var p = await repo.GetAsync(id);
    await cache.StringSetAsync(key, Serialize(p), TimeSpan.FromMinutes(10)); return p; }
```

- Pitfall: caching per-user data under shared keys.
- Interview tip: explain invalidation on write and the stampede problem.

### Strangler fig
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/patterns/strangler-fig -->
The strangler fig pattern migrates a legacy system incrementally by placing a facade (a gateway or reverse proxy) in front of it and routing individual features to new implementations as they are ready. Over time, the old system handles less until it can be retired.

Steps: introduce the facade, pick a thin vertical slice with clear boundaries, build it in the new system, route traffic to it (possibly with a percentage rollout), verify, and repeat. Data is the hardest part; options include synchronizing through change data capture, dual writes during transition, or an anti-corruption layer to translate between models.

Compared with a big-bang rewrite, it reduces risk, delivers value early and allows rollback by flipping a route. It needs discipline to finish: the legacy system must actually be decommissioned.

```text
Client -> Gateway --/orders--> New Orders service
                  \--/*------> Legacy monolith
```

- Pitfall: never retiring the legacy parts, creating permanent dual maintenance.
- Interview tip: mention data migration strategy.

### Sidecar
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/patterns/sidecar -->
A sidecar is a helper process deployed alongside the main application, sharing its lifecycle, network namespace and often storage, but isolated in its own container or process. It adds capabilities without changing application code: logging and metrics agents, TLS termination, service mesh proxies, configuration refresh, or secret retrieval.

In Kubernetes, a sidecar container in the same pod. In Azure Container Apps, additional containers in a revision, and Dapr offers a sidecar providing service invocation, pub/sub and state APIs behind a uniform interface.

Benefits: language independence, reuse across services, and a clear separation of concerns. Costs: extra resource usage per instance, added latency for proxied calls, and more to deploy and upgrade. Do not use sidecars for functionality that is tightly coupled to application logic.

- Pitfall: a sidecar in the critical path without resource limits starving the main container.
- Interview tip: name service mesh proxies and Dapr as examples.

### Competing consumers
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/patterns/competing-consumers -->
With competing consumers, several instances read from the same queue and each message is processed by exactly one of them. This scales processing horizontally, smooths load by absorbing spikes in the queue, and improves availability because remaining consumers continue if one fails.

With Service Bus, consumers use peek-lock: a message is locked while processed and completed on success; if the consumer crashes, the lock expires and another consumer receives it. After a maximum delivery count, the message moves to the dead-letter queue. Azure Functions with a Service Bus trigger scales out consumers automatically.

Design implications: processing order is not guaranteed across consumers (use sessions for per-key ordering), handlers must be idempotent since redelivery occurs, and poison messages need dead-letter handling and alerting.

```csharp
[Function("ProcessOrder")]
public async Task Run([ServiceBusTrigger("orders", Connection = "SB")] ServiceBusReceivedMessage m) { /* handle */ }
```

- Pitfall: no dead-letter monitoring, so failed messages silently accumulate.
- Interview tip: mention sessions for ordering.

### Idempotency
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/patterns/ -->
An operation is idempotent if performing it several times has the same effect as performing it once. Distributed systems retry and redeliver constantly, so at-least-once delivery plus idempotent handlers gives effectively-once outcomes.

Naturally idempotent operations include PUT, setting a value or deleting by id. For others, such as creating a payment, use an idempotency key: the client sends a unique key, and the server stores the key with the result; repeated requests with the same key return the stored result instead of executing again. For message handlers, record processed message ids in the same transaction as the business change, or use upserts and conditional writes (ETags).

Keys need an expiry policy and should be scoped per client and operation. Service Bus duplicate detection helps for producer retries but is not a substitute for idempotent consumers.

```sql
INSERT INTO ProcessedMessages (MessageId) VALUES (@id); -- unique key; duplicate fails
```

- Pitfall: checking for duplicates and acting in separate steps, allowing a race.
- Interview tip: relate it to retries, outbox and at-least-once delivery.

### Data partitioning and sharding
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/best-practices/data-partitioning -->
Partitioning splits data across stores or partitions to improve scalability, performance, availability and sometimes security. Horizontal partitioning (sharding) places different rows in different shards, vertical partitioning separates columns or entities by access pattern, and functional partitioning separates data by bounded context or service.

Strategies include range, hash and lookup-based sharding. Range partitions support range queries but risk hot spots (for example the newest date); hash partitions spread load evenly but make range scans costly; a lookup table maps keys to shards, allowing flexible rebalancing.

Cosmos DB partitions automatically by partition key; Azure SQL supports elastic pools and elastic database tools for sharding, and table partitioning within a database. Choose the key around access patterns, avoid cross-shard transactions and joins, and plan for rebalancing.

```text
shard = hash(tenantId) % shardCount   // even spread, range scans cost more
```

- Pitfall: a monotonically increasing key that concentrates writes.
- Interview tip: describe the trade-off between even distribution and query locality.

## 5. Putting it together on Azure

### Reference architecture: API, Functions and Service Bus
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/ -->
A common Azure design for a transactional system: clients call an API behind Front Door or Application Gateway (with WAF) and API Management. The API (App Service, Container Apps or Functions) validates the request, writes to the database and returns quickly. Long-running or non-urgent work goes to Service Bus queues or topics, and Azure Functions consume messages to process orders, send notifications and integrate with other systems.

This yields load leveling, retry isolation and independent scaling: the API tier scales on HTTP load, workers scale on queue depth. Dead-letter queues capture failures for investigation or replay. Durable Functions orchestrate multi-step sagas.

Cross-cutting: managed identities for authentication between services, Key Vault for secrets, private endpoints, and infrastructure as code with Bicep or Terraform. Use zone-redundant tiers for critical components and define RTO and RPO.

```text
Front Door -> APIM -> API -> SQL/Cosmos
                       \-> Service Bus -> Functions -> SQL/Cosmos / external APIs
```

- Pitfall: synchronous chains of services behind the API, so slowness propagates.
- Interview tip: explain what you put on the queue and why.

### Choosing SQL or Cosmos DB in the data tier
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/data-guide/ -->
Azure SQL Database suits relational data with strong constraints, multi-entity ACID transactions, complex joins and reporting, and teams with SQL expertise. Scaling is mainly vertical or via read replicas, Hyperscale for large databases, and elastic pools for many databases.

Cosmos DB suits high-scale, low-latency access by key, flexible schema, global distribution and multi-region writes, and event-style or document-shaped data. Transactions are limited to a logical partition, and modeling requires denormalization driven by access patterns.

Polyglot persistence is normal: a system might keep orders and payments in SQL for consistency, while using Cosmos DB for a product catalog, session state or read models produced by CQRS projections. Each service should own its data store, avoiding shared databases that couple services.

Decide using access patterns, consistency needs, scale, query flexibility, operational skills and cost, not fashion.

- Pitfall: using Cosmos DB as a relational store with cross-partition joins everywhere.
- Interview tip: justify each choice with a workload characteristic.

### Observability and operations
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/best-practices/monitoring -->
Distributed systems need observability built in: structured logs, metrics and distributed traces tied together with correlation ids. On Azure, Application Insights and Azure Monitor with OpenTelemetry collect telemetry; W3C trace context propagates through HTTP calls and can be carried in Service Bus message properties so a trace follows a request across the API, queue and worker.

Monitor the signals that reflect user experience, latency, errors, traffic and saturation, and for messaging, queue depth, age of the oldest message and dead-letter count. Define SLOs and alert on burn rate instead of every blip, and keep runbooks beside the alerts.

Operational practices include safe deployments (slots, canary or blue-green), feature flags, load and chaos testing of the resilience patterns, and regular restore drills. Resilience patterns are not complete until you can observe them: log circuit state changes and retry counts.

```csharp
builder.Services.AddOpenTelemetry().UseAzureMonitor();
```

- Pitfall: logging without correlation ids, making cross-service diagnosis guesswork.
- Interview tip: mention queue age as an autoscaling and alerting signal.
