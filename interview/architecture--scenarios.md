### Customers are charged twice after a payment API timeout. How do you fix and prevent it?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/azure/architecture/patterns/retry -->
Observe: support reports duplicate charges. Logs show the checkout service called the payment provider, hit a timeout, retried, and both calls succeeded at the provider.

Diagnose: a timeout does not mean the operation failed; the first call completed but the response was lost. The retry policy treated a non-idempotent POST as safe to repeat.

Fix: refund duplicates and reconcile with the provider's records. Send an idempotency key (for example the order id plus attempt scope) with every charge request so the provider returns the original result for repeats. Store the key and outcome on your side, and make the handler look it up before acting, with a unique constraint to avoid races.

Prevent: only retry idempotent operations or those protected by keys, limit attempts with backoff and jitter, check provider status before re-submitting after ambiguous failures, and add a reconciliation job comparing orders and charges daily.

### A slow downstream inventory service takes the whole API down. What pattern changes would you make?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/azure/architecture/patterns/bulkhead -->
Observe: latency of every endpoint climbs, request threads are exhausted, and eventually the API returns 503s, while CPU is low. Traces show most requests waiting on the inventory call.

Diagnose: no timeout or a long default timeout, plus a shared pool of threads and connections, lets one slow dependency absorb all capacity. Retries amplify the load.

Fix: set a short explicit timeout, add a circuit breaker so calls fail fast during the outage, and limit concurrency to the inventory service with a bulkhead so other endpoints keep their capacity. Provide a fallback such as cached stock levels or an "availability pending" response. Remove stacked retries or add jitter and caps.

Prevent: configure resilience handlers per dependency, load test by injecting latency, alert on dependency latency and breaker state, and treat non-critical calls as optional with graceful degradation.

### Messages appear in the Service Bus dead-letter queue after a deployment. How do you respond?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/azure/architecture/patterns/competing-consumers -->
Observe: dead-letter count rises sharply right after a release, and processing latency grows. The dead-letter reason is MaxDeliveryCountExceeded, with a handler exception in logs.

Diagnose: inspect several dead-lettered messages and the exception. Commonly the new handler cannot parse a changed message schema, relies on a missing dependency or config, or fails on a poison message. Check whether old and new versions of producers and consumers overlap.

Fix: roll back or hotfix the consumer. Then replay: read from the dead-letter subqueue and resubmit messages to the main queue (with a tool or script), after confirming handlers are idempotent so partial earlier processing does not duplicate effects. Do not purge before understanding the cause.

Prevent: make schema changes backward compatible, add contract tests, deploy consumers before producers, alert on dead-letter count above zero, and document a replay runbook.

### A user places an order and does not see it in their order list for several seconds. Is it a bug?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/azure/architecture/patterns/cqrs -->
Observe: after checkout the order history page is empty or missing the latest order, but appears after a refresh a few seconds later. The system uses CQRS with read models built from events.

Diagnose: this is expected eventual consistency, but the user experience is poor. Check projection lag: queue depth or the change feed lag between the write store and the read model. If lag is seconds, the design works; if minutes, the projector is slow or failing.

Fix: improve the experience rather than forcing strong consistency everywhere. Return the created order in the command response and show it optimistically in the UI, or merge pending items from the write side, or poll briefly. Speed up the projector with more consumers and batching, and fix failures.

Prevent: define acceptable staleness as a requirement, expose projection lag as a metric with alerts, and design UI states for pending updates.

### A business process spanning orders, stock and payment sometimes leaves stock reserved forever. How do you repair the design?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/azure/architecture/patterns/saga -->
Observe: stock levels drift below reality; reservations exist for orders that were cancelled or failed at payment.

Diagnose: the flow uses choreography without compensation for the payment-failed path, or the compensation event is lost or fails. There is also no timeout, so partially completed orders linger.

Fix: adopt a saga with explicit state, ideally orchestrated (for example Durable Functions or a state machine). Define steps and compensations: reserve stock, take payment, confirm; on payment failure or timeout, release the reservation. Make compensations idempotent and retryable, persist saga state, and add a timeout that triggers cancellation. Run a one-off reconciliation to release orphaned reservations by joining stock reservations to final order states.

Prevent: test failure paths with fault injection, monitor sagas stuck in a state beyond expected duration, and alert on reservation age.

### Orders are saved but the OrderPlaced event is sometimes never published. How do you fix it?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/azure/architecture/databases/guide/transactional-outbox-cosmos -->
Observe: downstream services miss a small percentage of orders. The database has the rows, the broker has no matching messages, and the gaps correlate with deployments and transient broker errors.

Diagnose: a dual write. The service commits to the database and then publishes; if the process crashes or the broker call fails between the two, the event is lost. Reversing the order would publish events for rolled-back data.

Fix: implement the transactional outbox. Insert the event into an outbox table in the same transaction as the order. A relay worker polls unsent rows (or consumes the change feed or CDC stream), publishes to Service Bus using the outbox id as `MessageId`, and marks rows sent. Backfill missing events by finding orders without a matching outbox or downstream record and publishing them.

Prevent: make consumers idempotent because duplicates now happen, monitor outbox backlog age, and ban direct publish calls inside business transactions.

### Traffic to a product page surged and the database CPU hit 100 percent. How do you stabilise and redesign?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/azure/architecture/patterns/cache-aside -->
Observe: a marketing campaign triples traffic. Database CPU saturates, API latency rises, and a handful of identical product queries dominate the query statistics.

Diagnose: read-heavy, rarely changing data is being fetched from the database on every request.

Fix: stabilise by scaling the database tier temporarily and adding short-lived response caching at the CDN or gateway. Then introduce cache-aside with Azure Cache for Redis: look up by product key, load on miss, set a TTL of a few minutes, and invalidate when the product changes. Protect against stampedes on hot keys using jittered TTLs and a single-flight lock. Ensure the application tolerates cache failure by falling back to the database with rate limiting.

Prevent: load test before campaigns, track cache hit ratio, and use autoscale with alerts on database CPU and DTU or vCore saturation.

### A big-bang rewrite is behind schedule. How would you rescue it with incremental delivery?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/azure/architecture/patterns/strangler-fig -->
Observe: after a year, the new platform lacks parity, the legacy system keeps getting changes, and release is repeatedly delayed.

Diagnose: the all-or-nothing approach delays feedback and value, and two moving targets cannot converge. Risk is concentrated at one cutover date.

Fix: switch to a strangler fig. Place a gateway in front of both systems. Choose a bounded slice that is valuable and loosely coupled, such as order tracking, finish it, and route a small share of traffic through the gateway with a flag. Add an anti-corruption layer to translate between legacy and new models, and decide data ownership per slice, synchronizing through events or change data capture. Ramp, verify and retire the legacy equivalent before starting the next slice.

Prevent: keep a migration backlog ordered by value and risk, freeze new legacy features where possible, and track decommissioning as a first-class deliverable.

### A microservices system requires coordinated deployments of five services for every feature. What is wrong?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/azure/architecture/guide/architecture-styles/microservices -->
Observe: features touch many services; releases are scheduled together; a failure in one service breaks flows in many; teams wait on each other.

Diagnose: a distributed monolith. Boundaries were drawn by technical layers or entities rather than business capabilities, services share databases or chatty synchronous calls, and contracts are not versioned.

Fix: map the domain into bounded contexts using event storming, then realign services to them. Merge services that always change together, which may mean consolidating into a modular monolith. Give each service its own data, replace chatty calls with events or coarser APIs, introduce versioned, backward-compatible contracts with consumer-driven contract tests, and enable independent pipelines.

Prevent: measure lead time and the number of services touched per change, review boundaries when that grows, and resist splitting before the domain is understood.

### Distributed traces show that requests fail intermittently only between the API and the worker. How do you diagnose it?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/azure/architecture/best-practices/monitoring -->
Observe: users see some operations stay "pending". The API logs success after enqueueing, but there is no matching worker telemetry for a fraction of requests.

Diagnose: first, can you follow a request across the queue? If trace context is not propagated in message properties, the trace breaks at the queue boundary. Add a correlation id to messages and log it everywhere. Then query: queue depth and age of oldest message, delivery counts, dead-letter contents, worker exceptions and throttling. Check that the worker is not receiving and abandoning messages because a downstream database call times out, and that the autoscaler reacts to queue length.

Fix: propagate W3C trace context via `Diagnostic-Id`, repair the failing dependency or timeout, scale workers, and replay stuck messages after confirming idempotency.

Prevent: include end-to-end trace tests in CI, alert on message age, and add synthetic transactions that exercise the full asynchronous path.

### One tenant's workload slows the system for all other tenants. What architectural changes help?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/azure/architecture/guide/multitenant/overview -->
Observe: when a large tenant runs an import, latency rises for everyone, queue depth grows and database throttling appears. This is the noisy neighbour effect.

Diagnose: tenants share queues, worker pools and database capacity without limits. Use telemetry tagged by tenant id to find which tenant drives RU, DTU or request volume.

Fix: apply bulkheads and quotas. Rate-limit per tenant at the gateway, route heavy tenants or bulk jobs to separate queues and worker pools, and give premium tenants dedicated capacity or databases. Use fair-share consumption, for example separate topics or sessions per tenant with limited concurrency. On the data tier, partition by tenant, and for very large tenants use hierarchical partition keys or a dedicated database.

Prevent: define tiers and limits in the product, monitor per-tenant usage, test with a simulated heavy tenant, and automate placement of tenants into pools.

### A team wants to adopt event sourcing for every service. How do you advise them?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/azure/architecture/patterns/event-sourcing -->
Observe: the proposal covers simple settings, profile and catalog services, justified by "we may need an audit log someday".

Diagnose: event sourcing brings schema versioning, projections, replay time, eventual consistency, tooling and deletion challenges. Most of those services need ordinary state storage and, at most, an audit trail.

Fix: apply it selectively. Identify domains where history is a core requirement, such as payments, ledgers or bookings, and where behaviour depends on the sequence of facts; pilot there with a clear plan for event versioning, snapshots, projection rebuilds and personal data handling. For other services, use conventional storage with auditing mechanisms such as temporal tables, change feed or CDC, which satisfy most audit needs cheaply. Document the decision criteria in an architecture decision record.

Prevent: review candidate domains against criteria regularly, and measure the actual benefits and operational cost of the pilot before extending it.
