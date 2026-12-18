# Architecture patterns interview questions

### How do layered and hexagonal architectures differ?
<!-- level: basic; kind: concept; ref: https://learn.microsoft.com/azure/architecture/guide/architecture-styles/n-tier -->
Layered architecture stacks presentation, business logic and data access, each depending on the layer below. It is simple and familiar, but the business layer ends up depending on the data layer, so domain rules are coupled to persistence and are harder to test in isolation.

Hexagonal architecture (ports and adapters), like clean architecture, puts the domain and use cases at the center and makes everything else depend on them. The core defines ports (interfaces) for what it needs, such as repositories or payment gateways, and adapters implement them with SQL, Cosmos DB, HTTP or messaging. Dependencies point inward only.

The result is easier unit testing with fakes, freedom to swap infrastructure, and framework independence. The price is more abstraction and mapping code, which is overkill for simple CRUD. A balanced answer says: use layers for simple apps, ports and adapters where the domain is rich or infrastructure is likely to change.

- Mention the dependency rule.
- Mention avoiding an interface for every class.

### When would you choose a modular monolith over microservices?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/architecture/guide/architecture-styles/microservices -->
Choose a modular monolith when the team is small to medium, domain boundaries are still being discovered, and the operational cost of many services is not justified. It deploys as one unit but enforces strict module boundaries: each module owns its data, exposes a public API or contracts, and does not reach into other modules' tables.

You keep in-process calls, simple transactions, one pipeline and easier debugging. Because boundaries are explicit, a module that needs independent scaling or release cadence can later be extracted into a service.

Microservices pay off when many teams need autonomous delivery, workloads scale differently, or fault isolation is critical, and the organization has the platform maturity for observability, deployment automation and contract management. The danger to name is the distributed monolith, with the downsides of both styles. Boundaries are the real decision, and deployment is secondary.

- Mention bounded contexts as module boundaries.
- Mention enforcing boundaries with architecture tests.

### What is a bounded context and why does it matter?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/architecture/microservices/model/domain-analysis -->
A bounded context is a boundary within which a domain model and its ubiquitous language are consistent and unambiguous. The same word can mean different things in different contexts: a "product" in Catalog has descriptions and images, while in Inventory it is a SKU and quantity. Each context owns its own model rather than sharing one global model.

It matters because a single enterprise-wide model becomes bloated and contradictory. Bounded contexts reduce coupling, allow teams to evolve models independently, and give natural seams for modules and microservices. Context maps document relationships, such as customer-supplier, shared kernel, conformist, or anti-corruption layer, and decide how integration happens.

Within a context, aggregates define consistency boundaries; across contexts, use events or APIs and accept eventual consistency. Finding contexts is done through event storming and talking to domain experts, not by database tables.

- Mention ubiquitous language.
- Mention that contexts are the best candidates for service boundaries.

### Explain CQRS and when it is justified.
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/architecture/patterns/cqrs -->
CQRS separates operations that change state (commands) from operations that read state (queries), using different models for each. At its simplest, it is separate handlers and objects over one database. At its fuller form, writes use a normalized or event-sourced store, and reads come from denormalized projections in another store, updated asynchronously by events.

It is justified when read and write loads or shapes differ greatly, when queries need views that the write model handles poorly, or when the domain model is complex and you want to keep it free of reporting concerns. It also enables scaling and securing each side independently.

Costs: more components, eventual consistency between sides (the UI may need to show pending state or read from the write model right after a command), and projection maintenance. It does not require event sourcing. For basic CRUD, it adds needless complexity.

- Mention read models in Cosmos DB or search indexes.
- Mention rebuilding projections.

### What are the pros and cons of event sourcing?
<!-- level: advanced; kind: concept; ref: https://learn.microsoft.com/azure/architecture/patterns/event-sourcing -->
Event sourcing persists the full sequence of domain events as the source of truth, deriving current state by replaying them for an aggregate, usually with snapshots for speed.

Pros: a built-in, tamper-evident audit log; ability to answer historical questions and reconstruct past state; new read models can be built from history; and a natural fit for event-driven integration and debugging by replay. Append-only writes scale well.

Cons: considerable complexity. Event schemas live forever, so versioning and upcasting must be planned. Querying requires projections, bringing eventual consistency and CQRS. Fixing data means compensating events, not edits. Personal data deletion conflicts with immutability and needs crypto-shredding or separation of personal data. Team skills and tooling are also demanding.

Use it where history and audit are core business value, such as finance, bookings or inventory ledgers, not as a default persistence approach.

- Mention optimistic concurrency on stream version.
- Mention snapshots.

### Compare saga orchestration and choreography.
<!-- level: advanced; kind: concept; ref: https://learn.microsoft.com/azure/architecture/patterns/saga -->
A saga coordinates a multi-service business transaction as local transactions plus compensations for failure. There are two ways to coordinate it.

In choreography, each service reacts to events from others and emits its own, with no central coordinator. It is loosely coupled and simple for short flows with few participants, but the overall process is implicit, spread across services, and difficult to monitor, change or reason about as it grows. Cyclic dependencies can appear.

In orchestration, a central orchestrator (a state machine, MassTransit saga or Durable Functions) sends commands to participants and decides the next step from their replies. The flow is explicit, easy to visualize, timeout and retry, at the cost of a central component that must be kept free of business logic belonging to participants.

Whichever style, make steps and compensations idempotent, persist saga state, handle timeouts, and accept that intermediate states are visible to users.

- Mention compensations that cannot be undone.
- Mention choosing orchestration for long or branching flows.

### What problem does the transactional outbox solve?
<!-- level: advanced; kind: concept; ref: https://learn.microsoft.com/azure/architecture/databases/guide/transactional-outbox-cosmos -->
It solves the dual-write problem: a service must update its database and publish a message, but the database and broker cannot share one atomic transaction. If it writes then crashes before publishing, downstream systems never learn of the change. If it publishes first and the commit fails, they learn of something that did not happen.

With the outbox, the service writes the outgoing message to an outbox table in the same local transaction as the state change, so both succeed or neither does. A relay (background worker, polling publisher or change data capture, or the Cosmos DB change feed) reads unpublished messages and sends them to the broker, then marks them done.

Because the relay can fail between sending and marking, messages may be sent more than once, giving at-least-once delivery. Consumers therefore need idempotency, usually by recording message ids. Add cleanup of old rows and monitoring of outbox lag.

- Mention ordering by sequence per aggregate.
- Mention the inbox as the consumer-side counterpart.

### What does an API gateway do and how does it differ from a BFF?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/architecture/patterns/backends-for-frontends -->
An API gateway is a single entry point for clients that routes to backend services and handles cross-cutting concerns: authentication and token validation, rate limiting and quotas, caching, TLS, request and response transformation, versioning and analytics. On Azure, API Management is the typical gateway, and Front Door or Application Gateway handle edge routing and WAF.

A Backend for Frontend is a dedicated backend for one client experience, such as a mobile app or a web SPA. It aggregates calls, shapes payloads and tailors behavior for that client, owned by the team building the client. This avoids a lowest-common-denominator API and chatty clients.

They can be combined: the gateway handles generic concerns in front of BFFs. Keep business rules out of both. Beware gateways becoming bottlenecks or single points of failure; run them redundantly, and keep their configuration in source control.

- Mention gateway offloading and routing patterns.
- Mention aggregation latency in BFFs.

### How do the circuit breaker and retry patterns work together?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/architecture/patterns/circuit-breaker -->
Retry handles transient faults by repeating a failed call after a delay, ideally with exponential backoff and jitter, a cap on attempts and only for retryable errors and idempotent operations. Circuit breaker handles persistent faults by tracking failures and, after a threshold, opening so calls fail immediately for a cooling period, then half-opening to probe recovery.

Used together, retries sit inside the breaker's accounting: short blips are absorbed by retry, while a real outage trips the breaker, which stops retries from hammering a struggling service and wasting caller resources. Callers get fast failures they can answer with fallbacks, cached data or a queued request.

Order matters; typically the retry wraps the breaker so that an open circuit short-circuits subsequent attempts. Add timeouts beneath both. Tune thresholds and durations with real traffic, and expose breaker state in telemetry.

- Mention not stacking retries across layers.
- Mention Polly or Microsoft.Extensions.Http.Resilience.

### What is the bulkhead pattern?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/architecture/patterns/bulkhead -->
The bulkhead pattern partitions resources so a failure or overload in one part does not exhaust shared capacity and sink everything. Resources include threads, connection pools, concurrency permits, queues, instances and even entire deployments.

Examples: a concurrency limit per downstream dependency so a slow inventory API cannot absorb all request threads; separate queues and worker pools for high-priority and bulk work; isolating tenants by tier; running batch jobs on a different compute plan from interactive traffic; separate database pools for reporting and transactions.

The benefit is graceful degradation: the affected feature slows or fails, while others keep working. The cost is possible underutilization, since reserved capacity may be idle, and more configuration to tune. Choose partition lines by criticality and failure domain, and test by injecting latency in one dependency.

- Mention rejection with 503 or queueing when a bulkhead is full.
- Mention combining with circuit breakers.

### How does the cache-aside pattern work and what are its risks?
<!-- level: basic; kind: concept; ref: https://learn.microsoft.com/azure/architecture/patterns/cache-aside -->
The application reads from the cache first. On a miss, it loads from the data store, stores the value in the cache with an expiration, and returns it. On updates, it writes to the data store and invalidates the cache entry (or updates it), so the next read refreshes.

It improves latency and offloads the database for read-heavy data. Azure Cache for Redis is the usual store.

Risks: stale reads between the write and invalidation, or during TTL; cache stampede when a hot key expires and many requests hit the database simultaneously, mitigated by locking, jittered TTLs or background refresh; inconsistent keys and per-user data leaking through shared keys; and dependence on the cache, so the app must degrade gracefully if it is unavailable. Avoid caching data requiring strict freshness, and measure hit ratio.

- Mention write-through as an alternative.
- Mention TTL selection per data type.

### How would you migrate a legacy system with the strangler fig pattern?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/architecture/patterns/strangler-fig -->
Place a facade, such as an API gateway or reverse proxy, in front of the legacy application so clients see one interface. Then replace functionality slice by slice. For each slice, build the new implementation, route a small percentage of traffic to it, compare behavior, ramp up, and finally remove the legacy code.

Pick slices with clear boundaries and business value, often starting with edge capabilities such as reporting or notifications, before core transaction paths. Handle data deliberately: synchronize through change data capture or events, use an anti-corruption layer to translate legacy models, and decide who owns data for each slice at any time. Avoid long periods of dual writes.

Benefits include low risk, incremental delivery, and easy rollback by changing routes. Success needs commitment to finish and decommission, plus tests around legacy behavior and good monitoring of both paths.

- Mention feature flags and percentage routing.
- Mention data ownership per slice.

### What is idempotency and how do you implement it?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/architecture/patterns/ -->
An operation is idempotent when repeating it produces the same result as running it once. It is essential because retries, timeouts and at-least-once messaging mean the same request or message can arrive multiple times.

Implementation options: use naturally idempotent operations (PUT, upsert, set-to-value); require a client-provided idempotency key on creating operations, storing the key and outcome so a duplicate returns the original response; record processed message ids in the same transaction as the business change, enforced by a unique constraint; use conditional writes with ETags or version numbers; and use Service Bus duplicate detection for producer retries as a supplement.

Details matter: the check and the action must be atomic to avoid races, keys should be scoped by client and operation, and stored keys need retention that exceeds the maximum retry window. Return the same status for duplicates so clients behave consistently.

- Mention payment creation as the standard example.
- Mention inbox tables for consumers.

### How do you choose a partitioning strategy for data?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/architecture/best-practices/data-partitioning -->
Begin with access patterns, volume growth and consistency needs. Horizontal partitioning (sharding) splits rows across partitions by key; vertical partitioning splits columns by usage; functional partitioning splits by domain or service.

For sharding, the main options are range, hash and directory. Range keeps related values together and supports range queries but can create hot spots with sequential keys. Hash spreads load evenly but makes range queries scatter. A directory or lookup service allows flexible placement and rebalancing at the cost of an extra hop and component.

Prefer a key present in most queries, with high cardinality and even distribution, that keeps data needing transactions together. Avoid cross-partition transactions and joins in hot paths, and plan resharding. Managed services help: Cosmos DB handles physical partitions behind your logical key, and Azure SQL offers elastic pools and sharding tools.

- Mention hot partitions as the main failure mode.
- Mention multitenancy as a common key.

### How would you design an Azure system with an API, Functions, Service Bus and a database?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/azure/architecture/ -->
Put an edge layer (Front Door with WAF, API Management) in front of the API, which authenticates callers with Microsoft Entra ID tokens and validates requests. The API does only quick synchronous work: writes the core record, publishes work to Service Bus (using an outbox for reliability), and returns 202 or the created resource.

Azure Functions with Service Bus triggers process messages as competing consumers, scaling with queue depth. Make handlers idempotent, rely on peek-lock, set maximum delivery counts and monitor dead-letter queues. Use topics and subscriptions for events with multiple consumers, and Durable Functions for sagas.

Choose Azure SQL for relational, transactional data and Cosmos DB for high-scale key-based or document data, each service owning its store. Secure with managed identities, Key Vault and private endpoints. Observe with Application Insights and OpenTelemetry, alerting on queue age and dead-letter counts. Define infrastructure in Bicep and deploy through pipelines with slots or canary releases.

- Mention zone redundancy and RTO and RPO.
- Mention that requests should not depend on long synchronous chains.
