<!-- part: Practice -->
# Designing a System End to End
> A worked walkthrough that designs an online ticketing platform from requirements through boundaries, data, messaging, resilience, security and operations, applying the patterns of this book.

## The brief
You are asked to design **TicketHub**, a platform where organisers publish events and fans buy tickets. Demand is extremely spiky: popular releases generate tens of thousands of simultaneous buyers within seconds, while a typical day is quiet. The team has twelve developers, strong .NET and Python skills, and the company already uses Azure.

The method follows Chapter 25: clarify requirements, rank quality attributes, find boundaries, choose styles and data stores, handle consistency, add resilience, security and observability, then record decisions. Treat this as a sketch of the thinking, not the only valid answer.

```mermaid
flowchart TD
    A["1. Requirements and scale"] --> B["2. Quality attributes"]
    B --> C["3. Domain and boundaries"]
    C --> D["4. Architecture style"]
    D --> E["5. Data and consistency"]
    E --> F["6. Messaging and workflows"]
    F --> G["7. Resilience, security, observability"]
    G --> H["8. Deployment and decisions"]
```

## Step 1: requirements and numbers
**Functional:** browse and search events; view seat maps; reserve seats; pay; receive tickets with QR codes; organisers manage events and see sales; refunds.

**Capacity estimates** (back-of-envelope, vital for scoping):
- 5 million registered users; 200,000 concurrent during a hot on-sale.
- Peak: 50,000 reservation attempts per minute, about 800 per second, for a single event with 60,000 seats.
- Reads far outnumber writes (roughly 100 to 1) when browsing.
- Ticket records: 100 million per year at around 1 KB, so about 100 GB annually.

Numbers like these tell you whether a single SQL database suffices (it does for the transactional core with care) and where caching and queues are essential.

## Step 2: quality attributes
Ranked and made measurable:
1. **Correctness of inventory:** a seat is never sold twice. (Zero double sales.)
2. **Availability under spikes:** browsing stays responsive during on-sales (p95 under 400 ms; 99.95 percent monthly).
3. **Elasticity and cost:** scale out for spikes and in afterwards.
4. **Security and payment compliance:** card data never touches our systems (use a PCI-compliant provider).
5. **Operability:** a small team must run it.

Explicit sacrifices: no multi-region active-active in version one (higher complexity); the organiser analytics may be eventually consistent.

## Step 3: domain and bounded contexts
Event storming reveals subdomains (Chapter 15):
- **Core:** Seat Reservation and Inventory, and Pricing and Allocation: here the competitive advantage lies (fairness, anti-bot, high demand handling).
- **Supporting:** Event Catalogue, Order Management, Organiser Portal.
- **Generic:** Identity, Payments (buy a provider), Notifications, Search.

```mermaid
flowchart LR
    CAT["Catalogue"] -- "EventPublished" --> INV["Inventory and Reservation"]
    INV -- "SeatsReserved" --> ORD["Orders"]
    ORD -- "PaymentRequested" --> PAY["Payments adapter"]
    PAY -- "PaymentCompleted" --> ORD
    ORD -- "OrderConfirmed" --> TIX["Ticketing"]
    TIX -- "TicketsIssued" --> NOT["Notifications"]
    CAT -- "EventChanged" --> SRCH["Search"]
```

Each context owns its data. "Event" means a scheduled show to Catalogue but an inventory pool of seats to Inventory; each model stays small.

## Step 4: architecture style
With twelve developers and still-evolving boundaries, start as a **modular monolith** for the supporting contexts (Catalogue, Orders, Ticketing, Organiser) and extract the one context with a distinct scaling profile: **Inventory and Reservation** runs as a separate service, along with serverless workers for notifications and image processing. This follows "monolith first, extract on evidence" (Chapter 13). Inside the core modules use hexagonal structure: domain and use cases in the middle, adapters for SQL, Service Bus and the payment provider (Chapter 12). Supporting CRUD modules stay simple layered code.

```mermaid
flowchart TD
    U["Fans and organisers"] --> FD["Front Door + WAF + CDN"]
    FD --> APIM["API Management"]
    APIM --> BFFW["Web BFF"]
    APIM --> RES["Reservation service"]
    BFFW --> MON["Modular monolith: Catalogue, Orders, Ticketing"]
    RES --> REDIS[("Redis: seat holds")]
    RES --> RSQL[("SQL: inventory")]
    MON --> OSQL[("SQL: orders")]
    MON --> SB["Service Bus"]
    SB --> FN["Functions: notifications, tickets"]
```

## Step 5: the hard problem, seat reservation
Thousands of buyers compete for the same seats. The design must prevent double selling while staying fast.

**Approach:**
1. **Virtual waiting room** at the edge for hot events: users are admitted at a controlled rate (queue-based load levelling), protecting the backend and giving fairness. A token proves admission.
2. **Temporary holds:** reserving a seat creates a hold with a time-to-live (for example, 10 minutes). Holds live in Redis for speed using an atomic operation (`SET key value NX EX 600`), with the authoritative record in the Inventory database.
3. **Strong consistency in one place:** Inventory is the single owner of seat state; the sale is committed with optimistic concurrency or a conditional update in SQL: update the seat only where status is `Held` by this hold.
4. **Idempotency keys** on reserve and pay requests so retries cannot double-reserve or double-charge (Chapter 16).

```csharp
// Atomic hold: succeeds for exactly one caller
public async Task<bool> TryHoldAsync(string eventId, string seat, string buyerId)
{
    var key = $"hold:{eventId}:{seat}";
    return await _redis.StringSetAsync(key, buyerId, TimeSpan.FromMinutes(10), When.NotExists);
}
```

```python
# Authoritative commit: conditional update guarantees no double sale
cursor.execute(
    "UPDATE seats SET status='Sold', order_id=%s "
    "WHERE event_id=%s AND seat=%s AND status='Held' AND held_by=%s",
    (order_id, event_id, seat, buyer_id))
if cursor.rowcount != 1:
    raise SeatNoLongerAvailable()
```

Redis can lose data on failover, so the SQL conditional update is the source of truth; Redis is an optimisation for contention. Expired holds are released by TTL and a sweeper job.

## Step 6: the purchase workflow as a saga
Payment involves an external provider, so a distributed transaction is impossible; use an **orchestrated saga** (Chapter 18) implemented with Durable Functions or a MassTransit state machine in the Orders context.

```mermaid
sequenceDiagram
    participant F as Fan
    participant O as Order saga
    participant I as Inventory
    participant P as Payment provider
    participant T as Ticketing
    F->>O: "Checkout (idempotency key)"
    O->>I: "Confirm hold"
    I-->>O: "Hold valid"
    O->>P: "Create payment"
    P-->>O: "PaymentCompleted (webhook)"
    O->>I: "Mark seats sold"
    O->>T: "Issue tickets"
    T-->>O: "TicketsIssued"
    O-->>F: "Order confirmed"
```

**Failures:** if payment fails or times out, release the holds (compensation); if payment succeeded but seat commit fails (hold expired), issue an automatic refund and notify the fan. Webhooks from the provider are verified by signature and processed idempotently using an inbox table. Orders publish `OrderConfirmed` through the **outbox** so the event is never lost (Chapter 18).

## Step 7: data choices
Applying database per service and polyglot persistence (Chapter 21):
- **Azure SQL:** Inventory (strong consistency) and Orders (transactions, reporting).
- **Cosmos DB:** event catalogue documents partitioned by event ID; the change feed updates the search index.
- **Redis:** seat holds, cached event pages (cache-aside with short TTL plus event-driven invalidation), waiting room state.
- **Azure AI Search:** event discovery with filters and relevance.
- **Blob Storage and CDN:** images, seat maps, PDF tickets.
- **Warehouse (Fabric or Synapse):** analytics fed by change data capture; organiser dashboards are eventually consistent.

Read-heavy browsing is served by CDN and cache, protecting databases. The organiser sales dashboard uses a **CQRS read model**, projected from order events.

## Step 8: resilience, security, observability
**Resilience (Chapter 19):** timeouts and retries with jitter to the payment provider; a circuit breaker around it with a "try again shortly" fallback; bulkheads isolating reservation from search; rate limiting per IP and per account at APIM and bot protection at the edge; health checks for liveness and readiness; queue-based workers autoscaling on depth; load shedding on non-critical features (recommendations) when stressed. Dead-letter alerts catch stuck messages.

**Security (Chapter 23):** Entra External ID with MFA and passkeys for fans; JWT validation at APIM; object-level checks so organisers see only their events; managed identities for all Azure access; secrets in Key Vault; private endpoints for data stores; card data handled entirely by the payment provider's hosted fields; anti-bot and abuse controls (rate limits, proof-of-work or CAPTCHA at the waiting room); audit logs for refunds and admin actions.

**Observability (Chapter 24):** OpenTelemetry with Application Insights; a correlation ID flows from browser through APIM, services and messages; SLOs on checkout success rate and reservation latency, with burn-rate alerts; business metrics (holds per second, hold expiry rate, payment success, queue age); a "war room" dashboard for on-sale events; synthetic tests walking the purchase flow.

## Step 9: deployment and the decision log
Infrastructure as code with Bicep, pipelines with OIDC to Azure, slot swaps or revisions for zero-downtime deploys, feature flags for risky changes, and load tests as fitness functions simulating a 60,000-seat on-sale before each major release. Scale rules are pre-warmed before announced on-sales, since autoscale lags a sudden spike.

**ADRs recorded:**
1. Modular monolith plus a separate Reservation service.
2. Redis holds with SQL as the authority.
3. Orchestrated saga for checkout.
4. Buy, do not build, payments and identity.
5. Single-region with zone redundancy; multi-region deferred (revisit when revenue justifies).

## Review: what we applied
- **Principles:** separation of concerns, low coupling per bounded context, YAGNI in deferring multi-region.
- **Patterns:** adapter around the payment provider, repository and unit of work, state machine for order lifecycle, strategy for pricing rules, decorator for caching.
- **Architecture:** modular monolith, hexagonal core, event-driven integration, serverless workers.
- **Distributed patterns:** outbox and inbox, saga, idempotency, competing consumers, circuit breaker and bulkhead.
- **Practice:** quality attribute scenarios, ADRs and C4 diagrams.

## Key points
- Start with requirements, estimates and ranked, measurable quality attributes.
- Use domain analysis to place boundaries, then pick the simplest deployment shape that meets them.
- Isolate the hardest problem (here, seat inventory) and give it strong consistency and its own scaling.
- Use queues, waiting rooms and caches to level load and protect the core.
- Model multi-step purchases as sagas with compensations, idempotency, outbox and inbox.
- Choose data stores per need, but name one authoritative source for each fact.
- Build resilience, security and observability into the design from the start.
- Record trade-offs as ADRs and revisit them as evidence arrives.

## Quiz
Q: Why is the SQL conditional update the authoritative check for seat sales rather than Redis?
- [ ] SQL is always faster than Redis
- [x] Redis holds can be lost on failover, so the durable database must guarantee no double sale
- [ ] Redis cannot expire keys

Why: Redis reduces contention, but correctness requires a durable, consistent source of truth.

Q: Why model checkout as an orchestrated saga?
- [ ] Because a single ACID transaction can span the payment provider
- [x] Because the workflow spans services and an external provider and needs compensations on failure
- [ ] Because sagas remove the need for idempotency

Why: Steps like releasing holds or refunding act as compensating actions when later steps fail.

Q: What is the purpose of a virtual waiting room?
- [x] Admit buyers at a controlled rate to level load and protect the backend
- [ ] Store tickets after purchase
- [ ] Encrypt payment data

Why: It applies queue-based load levelling at the edge during extreme spikes.

Q: Why start with a modular monolith and extract only the reservation service?
- [ ] Monoliths always outperform services
- [x] Boundaries are still evolving, and only reservation has a distinct scaling and consistency profile
- [ ] Microservices cannot use SQL

Why: Extracting on evidence keeps complexity low while addressing the part that needs independence.
