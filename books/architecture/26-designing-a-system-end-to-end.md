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

**How it flows — from waiting room to a sold seat**

```mermaid
flowchart LR
  F["Fan joins queue<br/>200,000 arrive"]:::input --> WR["Waiting room<br/>admit 150 per second"]:::logic
  WR --> TK["Admission token<br/>signed JWT, 15 min"]:::step
  TK --> HD{"Redis hold<br/>SET NX EX 600 ok?"}:::logic
  HD -->|no| E409["409 seats taken<br/>offer similar seats"]:::warn
  HD -->|yes| PAY["Checkout and payment<br/>idempotency key"]:::step
  PAY --> CM{"SQL update<br/>status Held by this buyer<br/>and not expired?"}:::logic
  CM -->|1 row| SOLD["Seat Sold<br/>ticket issued"]:::output
  CM -->|0 rows| RF["Refund and notify<br/>hold lost or expired"]:::warn
  CM -.-> DB[("Inventory SQL<br/>source of truth")]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The waiting room turns a spike into a steady flow, Redis makes the hold fast, and the SQL conditional update makes the sale correct. If Redis and SQL disagree, SQL wins.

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
    F->>O: Checkout (idempotency key)
    O->>I: Confirm hold
    I-->>O: Hold valid
    O->>P: Create payment
    P-->>O: PaymentCompleted (webhook)
    O->>I: Mark seats sold
    O->>T: Issue tickets
    T-->>O: TicketsIssued
    O-->>F: Order confirmed
```

**How it flows — checkout saga with compensation**

```mermaid
flowchart LR
  CK["Checkout<br/>Idempotency-Key"]:::input --> H1{"Hold still valid?"}:::logic
  H1 -->|no| X1["Reject<br/>choose seats again"]:::warn
  H1 -->|yes| PM["Create payment<br/>external provider"]:::step
  PM -->|PaymentFailed or timeout| RH["Compensate: release holds<br/>cancel order"]:::warn
  PM -->|PaymentCompleted webhook| SD{"Commit seats Sold<br/>in SQL ok?"}:::logic
  SD -->|no, hold expired| RFD["Compensate: refund<br/>notify, NeedsAttention if fails"]:::warn
  SD -->|yes| TI["Issue tickets<br/>QR codes"]:::step
  TI --> OC["OrderConfirmed<br/>published via outbox"]:::output
  OC --> NT["Notifications<br/>email with tickets"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each step either moves the order forward or triggers the matching compensation. The riskiest case is money taken but the seats lost, which ends in an automatic refund.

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

## Going deeper

### Capacity maths you can defend
Back-of-envelope numbers should lead to concrete sizing, not just reassurance.

| Quantity | Calculation | Result |
|---|---|---|
| Reservation attempts | 50,000 per minute / 60 | about 830 per second |
| Admitted buyers if all seats sell in 5 min | 60,000 seats / 300 s | 200 successful holds per second needed |
| Redis operations per reservation | 1 hold + 1 read + 1 extend | about 3 ops, so roughly 2,500 ops/s, trivial for one Redis node (100k+ ops/s) |
| SQL write rate | 200 commits per second at peak | fine for one Azure SQL (8 to 16 vCores) if each commit touches 1 to 3 rows |
| Waiting room admission rate | Choose 100 to 200 new buyers per second | Keeps the checkout tier below its tested capacity |
| Browse traffic | 200,000 concurrent x 1 request per 5 s | 40,000 rps, served by CDN and cache, not by the databases |
| Storage | 100 million tickets x 1 KB | about 100 GB per year, plus indexes about 2x |

The conclusion is the architecture: the CDN absorbs 99 percent of requests, the waiting room converts a 200,000-person spike into a steady 150 per second, and the single SQL authority is sufficient. If the numbers had said 20,000 commits per second, partitioning inventory by event id would be required.

### The hold, implemented atomically
`SET NX EX` handles one seat. Buyers usually take 2 to 6 seats at once, and they must get all or none. A Lua script runs atomically inside Redis:

```python
import redis.asyncio as redis

HOLD_SCRIPT = """
for i, key in ipairs(KEYS) do
  if redis.call('EXISTS', key) == 1 then return 0 end
end
for i, key in ipairs(KEYS) do
  redis.call('SET', key, ARGV[1], 'EX', ARGV[2])
end
return 1
"""

class HoldService:
    def __init__(self, r: redis.Redis):
        self._hold = r.register_script(HOLD_SCRIPT)

    async def try_hold(self, event_id: str, seats: list[str], buyer: str, ttl=600) -> bool:
        keys = [f"hold:{event_id}:{s}" for s in sorted(seats)]    # sorted: consistent order
        return bool(await self._hold(keys=keys, args=[buyer, ttl]))
```

In a Redis Cluster, all keys in one script must live in the same hash slot. Use a hash tag, `hold:{eventId}:seat`, so every seat of an event lands in one slot (and shard). For a very hot event that is one shard's limit, which is still around 100,000 operations per second.

The API and the authoritative commit in FastAPI:

```python
@router.post("/events/{event_id}/holds", status_code=201)
async def create_hold(event_id: str, body: HoldIn, user=Depends(current_user),
                      admission=Depends(require_admission_token)):
    if not await holds.try_hold(event_id, body.seats, user["sub"]):
        raise HTTPException(409, "One or more seats are no longer available")
    await db.execute(
        "INSERT INTO seat_holds (hold_id, event_id, buyer_id, seats, expires_at) "
        "VALUES ($1,$2,$3,$4, now() + interval '10 minutes')",
        hold_id := uuid4(), event_id, user["sub"], body.seats)
    return {"holdId": str(hold_id), "expiresInSeconds": 600}

async def commit_sale(conn, hold_id, order_id):
    async with conn.transaction():
        rows = await conn.fetchval(
            """UPDATE seats s SET status='Sold', order_id=$2
               FROM seat_holds h
               WHERE h.hold_id=$1 AND s.event_id=h.event_id AND s.seat = ANY(h.seats)
                 AND s.status='Held' AND s.held_by=h.buyer_id AND h.expires_at > now()
               RETURNING count(*) OVER ()""", hold_id, order_id)
        if rows != expected_seat_count(hold_id):
            raise SeatNoLongerAvailable()              # transaction rolls back: all or none
```

The `expires_at > now()` predicate matters: Redis may expire a key a moment before or after SQL does, so SQL decides.

### The waiting room: admission tokens
The waiting room only works if the backend refuses callers who skipped it. Admission is a short-lived signed token.

```csharp
public string IssueAdmission(string eventId, string visitorId)
{
    var claims = new[] { new Claim("evt", eventId), new Claim("sub", visitorId) };
    var token = new JwtSecurityToken("tickethub-queue", "tickethub-api", claims,
        expires: DateTime.UtcNow.AddMinutes(15),
        signingCredentials: new SigningCredentials(_key, SecurityAlgorithms.HmacSha256));
    return new JwtSecurityTokenHandler().WriteToken(token);
}

// Admission loop: each tick releases a controlled number of buyers
public async Task AdmitAsync(string eventId, CancellationToken ct)
{
    var perSecond = await _config.GetAdmissionRateAsync(eventId);     // adjustable live
    while (!ct.IsCancellationRequested)
    {
        var ids = await _redis.ListLeftPopAsync($"queue:{eventId}", perSecond);
        foreach (var id in ids) await _redis.StringSetAsync($"admit:{eventId}:{id}", "1", TimeSpan.FromMinutes(15));
        await Task.Delay(1000, ct);
    }
}
```

Operators tune the admission rate from observed checkout latency; if p95 climbs, the rate drops, a manual form of backpressure. Queue position is shown with an estimate, and the browser polls or uses Server-Sent Events with jittered intervals.

### Webhook inbox: signature, idempotency, ordering
```python
@app.post("/webhooks/payments")
async def payment_webhook(request: Request):
    raw = await request.body()
    sig = request.headers.get("X-Signature", "")
    expected = hmac.new(WEBHOOK_SECRET, raw, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):                      # constant-time compare
        raise HTTPException(400)
    event = json.loads(raw)
    async with db.transaction():
        inserted = await db.fetchval(
            "INSERT INTO webhook_inbox (event_id, type, payload) VALUES ($1,$2,$3) "
            "ON CONFLICT DO NOTHING RETURNING 1", event["id"], event["type"], raw.decode())
        if inserted:
            await outbox.add("PaymentEventReceived", event)          # saga reads from the bus
    return Response(status_code=200)                                 # ack fast, process async
```

**How it flows — payment webhook inbox**

```mermaid
flowchart LR
  WH["Provider webhook<br/>POST /webhooks/payments"]:::input --> SG{"HMAC signature<br/>valid? constant-time"}:::logic
  SG -->|no| E400["400 rejected"]:::warn
  SG -->|yes| IB["INSERT webhook_inbox<br/>ON CONFLICT DO NOTHING"]:::step
  IB -->|new event id| OB["Add to outbox<br/>same transaction"]:::data
  IB -->|duplicate| SK["Skip silently"]:::logic
  OB --> A200["200 OK<br/>ack fast"]:::output
  SK --> A200
  OB --> SAGA["Saga consumes event<br/>ignores if state mismatch"]:::step
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The webhook is verified, stored once and acknowledged immediately. Processing happens afterwards through the outbox and saga, so provider retries and duplicates are harmless.

Acknowledge quickly (providers retry on timeouts), store first, process after. Providers do not guarantee order, so the saga treats `PaymentCompleted` and `PaymentFailed` as facts keyed by payment id and compares the payment's `created` timestamp or status version.

### Scaling configuration for a spike
Autoscale lags by minutes, so pre-warm for announced on-sales and let KEDA handle surprises.

```bicep
resource reservation 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ca-reservation'
  location: location
  properties: {
    managedEnvironmentId: env.id
    template: {
      containers: [{ name: 'api', image: image, resources: { cpu: json('1.0'), memory: '2Gi' } }]
      scale: {
        minReplicas: 3                       // raise to 20 before a hot on-sale
        maxReplicas: 60
        rules: [
          { name: 'http', http: { metadata: { concurrentRequests: '80' } } }
        ]
      }
    }
  }
}
```

```bash
# before an announced on-sale: pre-warm, and scale the data tier up
az containerapp update -n ca-reservation -g rg-tickethub --min-replicas 20
az sql db update -g rg-tickethub -s sql-tickethub -n inventory --service-objective GP_Gen5_16
az redis update -g rg-tickethub -n redis-holds --sku Premium --vm-size P2   # check current SKU first
# after the event: reverse the changes, within a runbook
```

Scale-in is as important as scale-out; the cost goal in the quality attributes is only met if the runbook reverses the pre-warm.

### Failure scenarios, step by step
1. **Redis fails over mid on-sale.** Some holds vanish. Two buyers might both believe they hold seat 12C. The SQL conditional update lets only the first commit succeed; the second gets `SeatNoLongerAvailable`, sees a polite message and is offered similar seats. No double sale, some disappointment: the designed degradation.
2. **Payment succeeds after the hold expired.** The saga's seat commit fails. Compensation: refund, notify, release nothing (seats were reassigned). Keep a `NeedsAttention` state for refunds that themselves fail, with an operator queue.
3. **Payment provider outage.** The circuit opens after failures; checkout shows "payments are busy, your seats are held for 10 more minutes" and extends holds by a bounded amount, instead of losing buyers' seats during an outage that is not their fault.
4. **Duplicate webhooks and out-of-order events.** Inbox table deduplicates; saga ignores events inconsistent with its state but logs them.
5. **Waiting room outage.** Fail closed for hot events (backend would be overwhelmed), fail open for cold ones; the flag is per event.
6. **Bot floods the reservation API.** Per-account and per-IP limits at APIM, device or proof-of-work challenge at queue entry, and a cap on seats per account per event enforced in the Inventory service because edge controls can be bypassed.
7. **Orders database failover.** Outbox rows committed before failure are relayed after promotion; consumers dedupe replays; the saga's timers resume from persisted state.

### Alternative designs and when they win
| Alternative | Works when | Why not chosen here |
|---|---|---|
| Single SQL with row locks (`SELECT ... FOR UPDATE SKIP LOCKED`) for holds | Under about 200 holds per second | Spike is higher and lock waits dominate latency |
| Event-sourced inventory | Audit and replay of every seat transition has business value | Adds complexity; a status column plus audit table suffices |
| Cosmos DB for inventory | Global scale, many events, single-key access | Multi-seat atomic commits across items are awkward |
| Full microservices from day one | 50+ developers, independent release cadence | Twelve developers; boundaries not yet stable |
| Random lottery instead of first-come | Fairness is the product requirement | Different product; removes the load problem altogether |

### Estimating cost (order of magnitude, monthly)
| Component | Baseline | Spike month adds |
|---|---|---|
| Front Door and CDN | a few hundred EUR | egress for spike traffic |
| App Service or Container Apps | 500 to 1,500 EUR | pre-warmed replicas for hours only |
| Azure SQL (Inventory and Orders) | 1,000 to 2,500 EUR | temporary scale-up for hours |
| Redis Premium | 300 to 800 EUR | none, sized for peak |
| Service Bus, Cosmos DB, AI Search | 600 to 1,500 EUR | RU autoscale |
| Observability | 300 to 1,000 EUR | cap with sampling |

The point to make is shape, not decimals: baseline is small because the system is mostly idle, and spikes are bought by the hour.

### Load test as a fitness function
```javascript
import http from 'k6/http';
import { check } from 'k6';

export const options = {
  scenarios: { onsale: { executor: 'ramping-arrival-rate', startRate: 50, timeUnit: '1s',
    preAllocatedVUs: 2000, maxVUs: 6000,
    stages: [{ target: 200, duration: '1m' }, { target: 200, duration: '5m' }, { target: 0, duration: '1m' }] } },
  thresholds: { http_req_failed: ['rate<0.01'], 'http_req_duration{name:hold}': ['p(95)<400'] },
};

export default function () {
  const r = http.post(`${__ENV.BASE}/events/e1/holds`, JSON.stringify({ seats: [`A${__VU}`] }),
    { headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${__ENV.TOKEN}` }, tags: { name: 'hold' } });
  check(r, { 'created or conflict': (x) => x.status === 201 || x.status === 409 });
}
```
Run it before each release against a production-like stack; a failed threshold blocks the pipeline. Add an assertion in the test database afterwards that no seat has two buyers.

### How to present this in an interview
A reliable 45-minute structure: 5 minutes clarifying requirements and scale, 5 minutes ranking quality attributes, 10 minutes for the high-level diagram (contexts, data, flows), 15 minutes deep-diving the hardest component (here seat holds and the saga), 5 minutes on failure, security and observability, and 5 minutes on trade-offs and what you would do differently. Say your assumptions aloud, name the sacrifice you accepted, and ask which area the interviewer wants to go deeper on.

Common probing questions and strong answers:
- "What if Redis lies to you?" The database is the authority; Redis only reduces contention.
- "How do you know it will hold 60,000 seats?" The capacity table, plus a load test as a release gate.
- "Why not Kafka?" Per-message DLQ, sessions and operational simplicity matter more than replay for the transactional core; Event Hubs can feed analytics later.
- "What would change at 10 times the scale?" Partition inventory by event id across databases, move Redis to clustered mode with hash tags, consider multi-region with a regional home per event.
- "What is the first thing you would build?" The reservation core and its load test, because it carries the highest risk (H, H on the utility tree).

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

Q: A buyer wants four seats. Why is a Lua script (or transaction) used for the Redis hold instead of four separate SET NX calls?
- [ ] Lua scripts are required to set an expiry
- [x] It makes the all-or-nothing check atomic, so a buyer never ends up holding only some of the seats
- [ ] It removes the need for the SQL commit

Why: Separate calls can interleave with other buyers and leave partial holds, while a script runs atomically inside Redis.

Q: Payment succeeds but the seat hold has expired and the seats were reassigned. What should the saga do?
- [ ] Sell the seats anyway
- [x] Compensate by refunding the buyer and notifying them, with a needs-attention state if the refund fails
- [ ] Ignore the payment event

Why: The database is authoritative about seat ownership, so the late payment is compensated with a refund rather than breaking inventory correctness.
