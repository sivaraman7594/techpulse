<!-- part: Distributed Systems Patterns -->
# CQRS and Event Sourcing
> CQRS separates the model that changes state from the model that reads it, and event sourcing stores state as an append-only history of events.

## CQRS: Command Query Responsibility Segregation
**Origin:** Bertrand Meyer's Command-Query Separation (CQS) says a method should either change state (command) or return data (query), not both. Greg Young extended this to CQRS: use separate models, and possibly separate stores, for writes and reads.

**Problem:** a single model serving both writes and reads is stretched in two directions. Write operations need rich validation, invariants and transactional consistency. Reads need denormalised, query-friendly shapes (joins, aggregations, search). Forcing both onto one normalised model yields complex queries, bloated DTO mapping and performance compromises. Read/write load is also usually asymmetric, with reads far outnumbering writes.

```mermaid
flowchart LR
    U["Client"] -- "Commands" --> CH["Command handlers"]
    CH --> W["Domain model"]
    W --> WDB[("Write store")]
    WDB -. "events or change feed" .-> P["Projector"]
    P --> RDB[("Read store")]
    U -- "Queries" --> QH["Query handlers"]
    QH --> RDB
```

**How it flows — a write and a read with eventual consistency**

```mermaid
flowchart LR
  subgraph W["Write side"]
    CMD["Command<br/>PlaceOrder"]:::input --> VAL{"Validate<br/>invariants?"}:::logic
    VAL -->|fail| REJ["Rejected<br/>400 or 409"]:::warn
    VAL -->|ok| WS[("Write store<br/>order saved")]:::data
  end
  WS -->|OrderPlaced event| PR["Projector<br/>updates read model"]:::step
  PR --> RS[("Read store<br/>order_summary row")]:::data
  subgraph R["Read side"]
    Q["Query<br/>list my orders"]:::input --> RS
    RS --> DTO["DTO for the screen<br/>no domain model"]:::output
  end
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Commands are validated and stored on the write side, then a projector copies the result into a read store shaped for queries. Until the projector catches up, a query can return the older state.

## Levels of CQRS
CQRS is not one thing; adopt the lightest level that helps:

1. **Same database, separate models in code:** commands go through domain objects and repositories; queries use direct SQL or projections straight to DTOs. Very low cost and high value. Most teams should start here.
2. **Separate read models in the same database:** materialised views, denormalised tables updated synchronously or by triggers.
3. **Separate read store, updated asynchronously:** the write side publishes events; projections build read models in a different store (a search index, document database or cache). Reads are **eventually consistent**.

```csharp
// Command side: behaviour and invariants
public record PlaceOrder(Guid CustomerId, List<LineDto> Lines);

public class PlaceOrderHandler(IOrderRepository repo, IUnitOfWork uow)
{
    public async Task<Guid> Handle(PlaceOrder cmd, CancellationToken ct)
    {
        var order = Order.Create(cmd.CustomerId, cmd.Lines);
        await repo.AddAsync(order, ct);
        await uow.CommitAsync(ct);
        return order.Id;
    }
}

// Query side: thin, shaped for the screen, no domain model
public record OrderSummary(Guid Id, string Customer, decimal Total, string Status);

public class GetOrderSummariesHandler(IDbConnection db)
{
    public Task<IEnumerable<OrderSummary>> Handle(Guid customerId) =>
        db.QueryAsync<OrderSummary>(
            "SELECT o.Id, c.Name AS Customer, o.Total, o.Status " +
            "FROM Orders o JOIN Customers c ON c.Id = o.CustomerId " +
            "WHERE o.CustomerId = @customerId", new { customerId });
}
```

**Benefits:** independent optimisation and scaling of reads and writes; simpler, focused models; read models tailored per screen or consumer; security can differ between sides; it works well with domain-driven design.

**Costs:** more moving parts; with asynchronous projections, **eventual consistency** (a user submits an order and the list does not show it yet; handle with UI techniques such as optimistic updates, returning the created resource, or polling); duplicated data; projection code to maintain; operational monitoring of lag.

**When not to use:** simple CRUD applications; teams without capacity for the added complexity. Martin Fowler warns that CQRS is a significant mental leap that adds risk for most systems; apply it to specific parts where the read and write sides truly diverge.

## Event sourcing
**Intent:** instead of storing the current state of an entity, store the full sequence of events that led to it. Current state is derived by replaying events.

Traditional storage records "balance = 70". Event sourcing records `AccountOpened(100)`, `Withdrawn(50)`, `Deposited(20)`, and balance 70 is computed from them. The event store is **append-only**; events are immutable facts.

```mermaid
sequenceDiagram
    participant C as Command
    participant A as Aggregate
    participant S as Event store
    C->>S: Load events for Account 7
    S-->>A: Opened, Deposited, Withdrawn
    A->>A: Rebuild state by applying events
    C->>A: Withdraw 30
    A->>A: Check invariants
    A->>S: Append Withdrawn(30), expected version 3
    S-->>C: ok
```

```python
class Account:
    def __init__(self, events=()):
        self.balance, self.version, self.new_events = 0, 0, []
        for e in events:
            self._apply(e)

    def withdraw(self, amount):
        if amount > self.balance:
            raise ValueError("Insufficient funds")
        self._record({"type": "Withdrawn", "amount": amount})

    def _record(self, event):
        self._apply(event)
        self.new_events.append(event)

    def _apply(self, e):
        if e["type"] == "Deposited": self.balance += e["amount"]
        elif e["type"] == "Withdrawn": self.balance -= e["amount"]
        self.version += 1
```

Appending uses **optimistic concurrency**: the write states the expected stream version; if another writer has appended, it fails and the command is retried.

**How it flows — rebuilding state with snapshots**

```mermaid
flowchart LR
  CMD["Command<br/>Withdraw 30 on Account 7"]:::input --> SN{"Snapshot<br/>exists?"}:::logic
  SN -->|yes| LS["Load snapshot<br/>balance 500 at v900"]:::data
  SN -->|no| ALL["Load all events<br/>from version 1"]:::data
  LS --> TAIL["Load events after v900"]:::data
  TAIL --> FOLD["Apply events in order<br/>state = fold(events)"]:::step
  ALL --> FOLD
  FOLD --> DEC{"Business rule<br/>amount <= balance?"}:::logic
  DEC -->|no| ERR["Reject<br/>Insufficient funds"]:::warn
  DEC -->|yes| APP["Append Withdrawn(30)<br/>expected version = current"]:::step
  APP --> OUT["New event stored<br/>snapshot every N events"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
State is never stored directly: it is folded from events, starting from a snapshot when the stream is long. The decision is checked against that rebuilt state, and the result is a new appended event.

**Benefits:**
- **Complete audit log** for free; indispensable in finance and compliance.
- **Temporal queries:** reconstruct state at any past moment; debug by replaying production history.
- **New read models later:** build new projections from the full history without data migration.
- **Natural fit with domain events and event-driven integration.**
- Avoids object-relational mismatch for write models.

**Costs and challenges:**
- **Event schema evolution:** events live forever. Use upcasters (transform old versions on read), versioned types, and additive changes. Mistakes cannot be corrected by editing; you append compensating events.
- **Replay time:** long streams are slow to load. Use **snapshots** (periodic state checkpoints) to start replay from a recent point.
- **Querying:** the store is optimised for streams, not ad hoc queries, so you almost always need CQRS projections.
- **Eventual consistency** between write and read sides.
- **Learning curve and tooling:** fewer mature tools than relational databases; Marten (on PostgreSQL), EventStoreDB (KurrentDB), Axon, and Cosmos DB change feed or Azure SQL with append-only tables are used.
- **Privacy and GDPR:** deleting personal data from an immutable log is hard. Techniques include crypto-shredding (encrypt personal data per subject with a key that can be destroyed) and keeping personal data out of events.
- **Event design is hard:** capture intent and business meaning (`AddressCorrected` versus `AddressChanged`), not CRUD (`CustomerUpdated`).

## Projections
A **projection** (read model builder) subscribes to events and updates a read store. It must be idempotent and rebuildable: to change the shape, drop the read model and replay from the beginning.

```mermaid
flowchart TD
    ES[("Event store")] --> P1["Projection: account balances"]
    ES --> P2["Projection: monthly statement"]
    ES --> P3["Projection: fraud signals"]
    P1 --> R1[("SQL table")]
    P2 --> R2[("Document store")]
    P3 --> R3["Search index"]
```

Track each projection's checkpoint (last processed position) so it resumes after restart. Monitor projection lag as a health metric.

**How it flows — a resumable projection and a rebuild**

```mermaid
flowchart LR
  CK[("Checkpoint<br/>last_pos = 1200")]:::data --> RD["Read events<br/>global_pos > 1200, batch 500"]:::step
  RD --> AP["Apply with UPSERT<br/>safe to replay"]:::logic
  AP --> RM[("Read model<br/>order_summary")]:::data
  AP --> SV["Save checkpoint<br/>same transaction, 1700"]:::step
  SV --> CK
  BUG["Bug found<br/>read model wrong"]:::warn --> FIX["Fix code, truncate table<br/>reset checkpoint to 0"]:::input
  FIX --> CK
  RM --> UI["Queries<br/>served from read model"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The projector loops: read new events, apply them idempotently, and advance the checkpoint in the same transaction. Fixing a bug just means resetting the checkpoint to zero and replaying history.

## Using them together or separately
CQRS does not require event sourcing; most CQRS systems use a plain database. Event sourcing nearly always uses CQRS because reads need projections. Use event sourcing only when history itself is a business value (ledgers, audit trails, collaborative editing, complex workflows with rules that evolve), and use plain state storage for the rest. Many successful systems mix: event sourcing for one core aggregate type, state storage elsewhere. A related cheaper alternative is an **audit log or temporal table**, which captures history without making events the source of truth.

**Real-world example.** A payments ledger uses event sourcing: each transaction is an immutable event, so auditors can verify any balance at any date. Customer-facing balance screens read from a SQL projection, and a separate projection feeds a fraud model. When regulators demand a new report, the team builds a projection over historical events with no migration.

## Going deeper

### A minimal event store on PostgreSQL
You do not need a dedicated product to understand the mechanics. The whole contract is an append-only table and an optimistic concurrency rule.

```sql
CREATE TABLE events (
    global_pos   bigserial PRIMARY KEY,           -- total order for projections
    stream_id    uuid        NOT NULL,
    version      int         NOT NULL,            -- position inside the stream
    type         text        NOT NULL,
    schema_ver   int         NOT NULL DEFAULT 1,
    data         jsonb       NOT NULL,
    metadata     jsonb       NOT NULL DEFAULT '{}',   -- correlation, causation, user
    created_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (stream_id, version)                    -- the concurrency guard
);
CREATE TABLE projection_checkpoints (name text PRIMARY KEY, last_pos bigint NOT NULL);
```

```python
async def append(conn, stream_id, expected_version: int, events: list[dict]):
    try:
        async with conn.transaction():
            for i, e in enumerate(events, start=1):
                await conn.execute(
                    "INSERT INTO events (stream_id, version, type, data, metadata) "
                    "VALUES ($1,$2,$3,$4,$5)",
                    stream_id, expected_version + i, e["type"],
                    json.dumps(e["data"]), json.dumps(e.get("meta", {})))
    except asyncpg.UniqueViolationError:
        raise ConcurrencyError(stream_id, expected_version)

async def load(conn, stream_id):
    rows = await conn.fetch(
        "SELECT type, data FROM events WHERE stream_id=$1 ORDER BY version", stream_id)
    return [{"type": r["type"], **json.loads(r["data"])} for r in rows]
```

The unique `(stream_id, version)` constraint is the entire consistency mechanism: two writers who both loaded version 3 both try to insert version 4, and exactly one wins.

### The same on Marten in C#
```csharp
builder.Services.AddMarten(o =>
{
    o.Connection(builder.Configuration.GetConnectionString("Pg")!);
    o.Events.StreamIdentity = StreamIdentity.AsGuid;
    o.Projections.Snapshot<AccountView>(SnapshotLifecycle.Inline);   // same-transaction read model
    o.Projections.Add<MonthlyStatementProjection>(ProjectionLifecycle.Async);
}).AddAsyncDaemon(DaemonMode.HotCold);                                // one active projector

app.MapPost("/accounts/{id:guid}/withdraw", async (Guid id, WithdrawDto dto, IDocumentSession s) =>
{
    var account = await s.Events.AggregateStreamAsync<Account>(id)
                  ?? throw new NotFoundException();
    var evt = account.Withdraw(dto.Amount);              // throws on insufficient funds
    s.Events.Append(id, evt);
    await s.SaveChangesAsync();
    return Results.Accepted();
});
```

Inline projections update in the same transaction (strongly consistent, slower writes); async projections run in a background daemon (eventually consistent, no write penalty). Pick per read model, not globally.

### CQRS handlers in FastAPI
A hand-rolled mediator is a few lines; the point is that the command and query paths touch different code and different data access.

```python
from fastapi import FastAPI, Depends, HTTPException, Header

app = FastAPI()

@app.post("/orders", status_code=202)
async def place_order(cmd: PlaceOrder, idem_key: str = Header(alias="Idempotency-Key"),
                      uow: UnitOfWork = Depends(get_uow)):
    async with uow:
        if await uow.idempotency.seen(idem_key):
            return await uow.idempotency.result(idem_key)
        order = Order.create(cmd.customer_id, cmd.lines)
        await uow.orders.add(order)
        await uow.idempotency.store(idem_key, {"orderId": str(order.id)})
        await uow.commit()
    return {"orderId": str(order.id)}          # client can poll /orders/{id}

@app.get("/customers/{cid}/orders", response_model=list[OrderSummary])
async def list_orders(cid: str, db=Depends(get_read_db)):     # read replica or read store
    rows = await db.fetch("SELECT id, total, status FROM order_summary "
                          "WHERE customer_id=$1 ORDER BY placed_at DESC LIMIT 50", cid)
    return [OrderSummary(**r) for r in rows]
```

Returning `202 Accepted` with the new id and letting the client poll or subscribe is the honest way to handle asynchronous projections. A cheaper alternative is "read your writes": return the created resource from the command and let the UI show it locally until the read model catches up.

### An idempotent, resumable projection
```python
async def run_projection(conn, name="order_summary", batch=500):
    while True:
        async with conn.transaction():
            pos = await conn.fetchval(
                "SELECT last_pos FROM projection_checkpoints WHERE name=$1 FOR UPDATE", name) or 0
            rows = await conn.fetch(
                "SELECT global_pos, stream_id, type, data FROM events "
                "WHERE global_pos > $1 ORDER BY global_pos LIMIT $2", pos, batch)
            for r in rows:
                await apply(conn, r)           # UPSERTs, so replay is safe
            if rows:
                await conn.execute(
                    "INSERT INTO projection_checkpoints VALUES ($1,$2) "
                    "ON CONFLICT (name) DO UPDATE SET last_pos = EXCLUDED.last_pos",
                    name, rows[-1]["global_pos"])
        if not rows:
            await asyncio.sleep(0.5)
```

Updating the read model and the checkpoint in one transaction makes the projection exactly-once in effect. `FOR UPDATE` ensures only one runner advances it, which matches the hot/cold daemon above. One caveat: `bigserial` values can commit out of order, so a reader may skip an event whose position was allocated earlier but committed later. Marten and EventStoreDB handle this with a high-water mark; in a hand-rolled store, read only up to positions older than a few seconds.

### Event evolution: upcasting
```csharp
public class AddressEventUpcaster : IEventUpcaster
{
    // v1: { "address": "10 Main St, Oslo" }  ->  v2: { "street": ..., "city": ... }
    public object Upcast(string type, int version, JsonElement data) =>
        (type, version) switch
        {
            ("AddressChanged", 1) => ParseLegacy(data.GetProperty("address").GetString()!),
            _ => data.Deserialize(EventTypes.Resolve(type, version))!
        };
}
```

Rules: add optional fields freely; never rename or retype in place; for breaking change introduce `AddressChanged.v2` and upcast on read, or run a one-off stream copy into a new store. Test every historic version with stored fixtures.

### Failure scenarios
| Scenario | Result | Handling |
|---|---|---|
| Concurrent commands on one stream | Unique violation on `(stream_id, version)` | Reload, re-run the command, or return 409 |
| Projection crashes mid-batch | Transaction rolls back, checkpoint unchanged | Restart resumes from the last checkpoint, UPSERTs make replay safe |
| Bug found in a projection | Read model wrong, events still correct | Fix code, truncate read table, reset checkpoint to 0, replay (blue-green: build the new table, then swap) |
| Event contains wrong data | Cannot edit | Append a corrective event (`AmountCorrected`) |
| User asks to be forgotten | Immutable log holds personal data | Crypto-shredding: delete the subject's key so payload fields become unreadable |
| Stream has 50,000 events | Slow load | Snapshot every N events (typically 100 to 1,000) |

### Azure options and rules of thumb
| Need | Option |
|---|---|
| Event store | PostgreSQL with Marten, Azure SQL append-only table, Cosmos DB (stream as partition key, transactional batch) |
| Async projections | Cosmos DB change feed with Functions, or a Container Apps worker with checkpoints |
| Read stores | Azure SQL read replica, Cosmos DB, Azure AI Search, Redis |
| Publishing to others | Outbox from the event table to Service Bus (Chapter 18) |

- Keep streams short by design: one aggregate instance per stream, ideally under 1,000 events; model long-lived things (an account over 20 years) with periodic "closing the books" streams.
- Projection lag target: seconds. Alert when lag exceeds your UI tolerance, for example 30 seconds.
- Storage grows indefinitely; 1 million small events is typically under 1 GB with JSONB, but plan archival.

### Senior-interview angles
- "Do I need Kafka for event sourcing?" No. A transactional database with a unique constraint is a better event store; Kafka is a transport and cannot enforce per-stream expected versions.
- "How do you query by an attribute across streams?" You do not query the event store; build a projection.
- "Event sourcing versus audit table?" An audit table records changes beside the truth; event sourcing makes the events the truth and state derivable. Use the audit table if you only need history, not replay.
- "How do you handle a user acting on stale read data?" Include the aggregate version in the read model and send it back with the command so the write side can reject conflicting work.

## Key points
- CQRS separates command and query models; it can be as light as separate code paths over one database.
- Asynchronous read models introduce eventual consistency that the UI must handle.
- Event sourcing stores immutable events as the source of truth and derives state by replay.
- Benefits include audit, time travel and flexible new read models; costs include schema evolution, snapshots and privacy handling.
- Use optimistic concurrency with expected versions when appending events.
- Projections must be idempotent, rebuildable and monitored for lag.
- Do not apply either pattern to simple CRUD; adopt per bounded context where the benefits are real.

## Quiz
Q: What is the core idea of CQRS?
- [ ] Using two databases for every application
- [x] Using separate models for changing state and reading state
- [ ] Making all operations asynchronous

Why: Writes and reads have different needs, so each gets a model suited to it.

Q: What does event sourcing store as the source of truth?
- [ ] The latest row state only
- [x] An append-only sequence of immutable events
- [ ] Cached query results

Why: Current state is computed by replaying the event history.

Q: Why are snapshots used in event sourcing?
- [x] To avoid replaying a very long event stream from the start
- [ ] To delete old events
- [ ] To enforce authorisation

Why: A snapshot lets replay begin at a recent checkpoint.

Q: How can personal data be handled in an immutable event log under privacy laws?
- [ ] Edit the old events directly
- [ ] Ignore deletion requests
- [x] Encrypt personal data per subject and destroy the key (crypto-shredding) or keep it out of events

Why: Because events cannot be altered, making data unreadable or avoiding storing it are the workable options.

Q: A projection has a bug and produced wrong read data. What is the correct fix in an event-sourced system?
- [ ] Edit the historic events to match the read model
- [x] Fix the projection code, reset its checkpoint and replay the events into a rebuilt read model
- [ ] Delete the event store

Why: Events are the source of truth and the read model is disposable, so rebuilding from history is safe.

Q: In a database-backed event store, what enforces optimistic concurrency per stream?
- [ ] A global table lock on every append
- [x] A unique constraint on (stream id, version) so only one writer can insert the next version
- [ ] Reading the stream twice

Why: Two writers inserting the same version collide on the constraint, and the loser must reload and retry.
