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
    C->>S: "Load events for Account 7"
    S-->>A: "Opened, Deposited, Withdrawn"
    A->>A: "Rebuild state by applying events"
    C->>A: "Withdraw 30"
    A->>A: "Check invariants"
    A->>S: "Append Withdrawn(30), expected version 3"
    S-->>C: "ok"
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

## Using them together or separately
CQRS does not require event sourcing; most CQRS systems use a plain database. Event sourcing nearly always uses CQRS because reads need projections. Use event sourcing only when history itself is a business value (ledgers, audit trails, collaborative editing, complex workflows with rules that evolve), and use plain state storage for the rest. Many successful systems mix: event sourcing for one core aggregate type, state storage elsewhere. A related cheaper alternative is an **audit log or temporal table**, which captures history without making events the source of truth.

**Real-world example.** A payments ledger uses event sourcing: each transaction is an immutable event, so auditors can verify any balance at any date. Customer-facing balance screens read from a SQL projection, and a separate projection feeds a fraud model. When regulators demand a new report, the team builds a projection over historical events with no migration.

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
