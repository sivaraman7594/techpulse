<!-- part: Domain-Driven Design -->
# Domain-Driven Design
> DDD aligns software structure with the business domain through a shared language, explicit boundaries and models of entities, value objects, aggregates and events.

## Why DDD
Eric Evans's 2003 book introduced Domain-Driven Design to tackle complexity at the heart of business software. The central claim: most software projects fail not from technology but from misunderstanding the domain. DDD gives both strategic tools (how to carve up a large problem) and tactical tools (how to model within a boundary).

It pays off when the business domain is complex and a competitive differentiator: insurance pricing, logistics, trading, healthcare workflows. It is poor value for simple CRUD, where a data-centric approach is faster.

**Ubiquitous language:** developers and domain experts agree on one precise vocabulary, used in conversation, documentation and code. If the business says "policy lapses" the code has `policy.Lapse()`, not `status = 3`. Different contexts may legitimately use the same word differently, which leads to bounded contexts.

```mermaid
flowchart TD
    D["DDD"] --> S["Strategic design"]
    D --> T["Tactical design"]
    S --> S1["Subdomains"]
    S --> S2["Bounded contexts"]
    S --> S3["Context mapping"]
    T --> T1["Entities, value objects"]
    T --> T2["Aggregates"]
    T --> T3["Domain events, repositories"]
```

## Strategic design: subdomains
Split the business into **subdomains**:
- **Core domain:** what gives competitive advantage; invest your best people and rich models.
- **Supporting subdomains:** necessary, specific to the business but not differentiating; build simpler.
- **Generic subdomains:** solved problems such as identity, payments, email; buy or use off the shelf.

This classification directs effort and the build-versus-buy decision.

**How it flows — classifying a subdomain**

```mermaid
flowchart TD
  A["Business capability<br/>e.g. pricing, email, invoicing"]:::input --> Q1{"Gives competitive<br/>advantage?"}:::logic
  Q1 -->|yes| CORE["Core domain<br/>rich DDD model, best people"]:::data
  Q1 -->|no| Q2{"Solved problem<br/>with off-the-shelf options?"}:::logic
  Q2 -->|yes| GEN["Generic subdomain<br/>buy or use a package"]:::step
  Q2 -->|no| SUP["Supporting subdomain<br/>simple in-house CRUD"]:::step
  CORE --> OUT["Investment decision<br/>build, buy or simplify"]:::output
  GEN --> OUT
  SUP --> OUT
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Two questions sort every capability: does it differentiate the business, and is it already a solved problem. The answer decides how much modelling effort and which team it deserves.

## Bounded contexts
A **bounded context** is an explicit boundary within which a particular model and ubiquitous language apply consistently. "Customer" means something different to Sales (lead, contacts, pipeline), Billing (payer, tax number, payment terms) and Support (tickets, entitlements). Forcing one universal `Customer` class creates an unmanageable, politically contested model. Instead, each context owns its own model, and they relate through explicit translations.

Problem space (subdomains) describes the business; solution space (bounded contexts) describes the software. Ideally they align, but they need not match one-to-one. Bounded contexts are the natural candidates for modules in a modular monolith or services in microservices (Chapter 13). Each context typically has its own team, codebase and database.

```mermaid
flowchart LR
    subgraph Sales
        SC["Customer: lead, pipeline"]
    end
    subgraph Billing
        BC["Customer: payer, tax id"]
    end
    subgraph Support
        TC["Customer: tickets, plan"]
    end
    SC -- "CustomerRegistered" --> BC
    SC -- "CustomerRegistered" --> TC
```

## Tactical building blocks
### Entities
An **entity** has an identity that persists through change. Two orders with the same data are still different orders. Equality is by ID. Entities carry behaviour that protects their invariants, not just getters and setters (avoid the anemic domain model).

### Value objects
A **value object** has no identity; it is defined by its attributes, is immutable, and is equal when all attributes are equal. Examples: `Money`, `EmailAddress`, `DateRange`, `Address`. They remove primitive obsession and put validation in one place.

```csharp
public readonly record struct Money(decimal Amount, string Currency)
{
    public static Money operator +(Money a, Money b) =>
        a.Currency == b.Currency
            ? new Money(a.Amount + b.Amount, a.Currency)
            : throw new InvalidOperationException("Currency mismatch");
}
```

```python
from dataclasses import dataclass

@dataclass(frozen=True)
class EmailAddress:
    value: str
    def __post_init__(self):
        if "@" not in self.value:
            raise ValueError("invalid email")
```

### Aggregates
An **aggregate** is a cluster of entities and value objects treated as one consistency unit, with a single **aggregate root** as the only entry point. External code holds references only to the root and cannot modify inner objects directly. The root enforces invariants across the cluster.

Rules of thumb (Vaughn Vernon):
1. Protect true invariants within the aggregate boundary; a transaction should modify one aggregate.
2. Design small aggregates; large ones cause contention and slow loads.
3. Reference other aggregates by ID, not by object reference.
4. Use eventual consistency (events) between aggregates.

```mermaid
classDiagram
    class Order {
        +id
        +addLine(product, qty)
        +submit()
    }
    class OrderLine {
        +productId
        +quantity
    }
    class Money
    class Address
    Order "1" *-- "many" OrderLine
    Order --> Money
    Order --> Address
```

```csharp
public class Order            // aggregate root
{
    private readonly List<OrderLine> _lines = new();
    public IReadOnlyList<OrderLine> Lines => _lines;
    public OrderStatus Status { get; private set; }

    public void AddLine(ProductId product, int qty, Money price)
    {
        if (Status != OrderStatus.Draft) throw new DomainException("Order is locked");
        if (qty <= 0) throw new DomainException("Quantity must be positive");
        _lines.Add(new OrderLine(product, qty, price));
    }
}
```

The invariant "cannot change a submitted order" lives inside the aggregate and cannot be bypassed.

**How it flows — a command through an aggregate**

```mermaid
flowchart LR
  CMD["Command<br/>AddLine(product, qty)"]:::input --> APP["Application service<br/>load Order by id, version 7"]:::step
  APP --> ROOT["Aggregate root Order<br/>only entry point"]:::logic
  ROOT --> INV{"Invariants hold?<br/>draft, qty > 0, lines < 100"}:::logic
  INV -->|no| ERR["DomainException<br/>nothing saved"]:::warn
  INV -->|yes| CH["Change state<br/>add OrderLine, raise event"]:::step
  CH --> SAVE["Save<br/>UPDATE where version = 7"]:::data
  SAVE -->|0 rows| CON["Concurrency conflict<br/>reload and retry or 409"]:::warn
  SAVE -->|1 row| OK["Committed<br/>version 8"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Every change enters through the root, which checks invariants before touching inner objects. The version check at save time turns a concurrent edit into a detectable conflict instead of a lost update.

### Domain services and factories
A **domain service** holds domain logic that does not naturally belong to one entity (for example, transferring money between two accounts). A **factory** encapsulates complex creation. A **repository** loads and saves aggregates (Chapter 10).

## Domain events
A **domain event** records something significant that happened in the domain, in the past tense: `OrderSubmitted`, `PaymentReceived`. Events let aggregates stay small and decoupled: when an `Order` is submitted, it raises `OrderSubmitted`, and handlers in the same or another context react (reserve stock, send confirmation, update reporting).

```python
@dataclass(frozen=True)
class OrderSubmitted:
    order_id: str
    total: int

class Order:
    def __init__(self): self._events = []
    def submit(self):
        self.status = "submitted"
        self._events.append(OrderSubmitted(self.id, self.total))
```

The aggregate collects events; after the transaction commits (or in the same transaction using an outbox, Chapter 18), they are dispatched. **In-process** domain events handle same-context reactions; **integration events** carry facts to other contexts and are versioned public contracts. Domain events are the bridge to event-driven architecture (Chapter 14) and event sourcing (Chapter 17).

**How it flows — domain event to integration event**

```mermaid
flowchart LR
  AGG["Aggregate<br/>submit() raises OrderSubmitted"]:::logic --> TX["One transaction<br/>save order and outbox row"]:::data
  TX --> RELAY["Outbox relay<br/>reads unsent rows"]:::step
  RELAY --> DISP["Event dispatcher<br/>after commit"]:::step
  DISP --> H1["In-process handler<br/>reserve stock, same context"]:::output
  DISP --> MAP["Map to integration event<br/>versioned OrderSubmitted v1"]:::step
  MAP --> BUS["Service Bus topic<br/>other contexts subscribe"]:::data
  BUS --> OTH["Billing context<br/>creates invoice"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
The aggregate only records the event. After the commit, in-process handlers react inside the context, while a versioned integration event crosses to other contexts through the broker.

```mermaid
sequenceDiagram
    participant U as User
    participant O as Order aggregate
    participant R as Repository
    participant B as Event dispatcher
    participant H as Handlers
    U->>O: submit()
    O->>O: Raise OrderSubmitted
    O->>R: Save
    R->>B: Publish after commit
    B->>H: OrderSubmitted
```

## Context mapping
Contexts must integrate. A **context map** documents the relationships and the power dynamics between teams:

- **Partnership:** two teams succeed or fail together and coordinate changes.
- **Shared kernel:** a small shared model both teams own; high coordination cost, keep tiny.
- **Customer-supplier:** upstream supplies, downstream is a customer whose needs are planned.
- **Conformist:** downstream adopts upstream's model as is, because it has no influence.
- **Anticorruption layer (ACL):** downstream translates the upstream model into its own, protecting its design. Often an adapter or facade (Chapter 7).
- **Open host service and published language:** upstream provides a well-documented, stable API in a shared format for many consumers.
- **Separate ways:** no integration; duplicate where cheap.
- **Big ball of mud:** a legacy area with no clear model; fence it off with an ACL.

```mermaid
flowchart LR
    L["Legacy ERP"] -- "upstream" --> ACL["Anticorruption layer"]
    ACL --> B["Billing context"]
    C["Catalog context"] -- "open host service" --> O["Ordering context"]
    C -- "open host service" --> S["Search context"]
```

## Finding the model
Collaborative techniques help discover boundaries and language: **Event Storming** (workshops placing domain events on a timeline, then commands, aggregates and contexts), domain storytelling, and example mapping. Models evolve; refactor them as understanding deepens.

## Trade-offs and pitfalls
- **Over-application:** rich aggregates and events for a CRUD admin screen waste effort. Apply tactical patterns only in the core domain.
- **Anemic model:** entities with only getters and setters and logic scattered in services defeats the point.
- **Giant aggregates:** modelling a whole object graph as one aggregate causes locking and performance problems.
- **Ignoring the language:** classes named `Manager`, `Helper`, `Data` instead of business terms.
- **Cost of collaboration:** DDD needs sustained access to domain experts.

**Real-world example.** An insurer separates Underwriting, Policy Administration, Claims and Billing into bounded contexts. "Policy" differs between them: underwriting sees risk assessment, administration sees coverage terms, and claims sees entitlements. A `PolicyIssued` integration event flows between contexts, and an anticorruption layer shields the new Claims context from a 20-year-old mainframe.

## Going deeper

### A complete aggregate with invariants, value objects and events
The chapter's `Order` sketch omits the parts that make aggregates hard: money arithmetic, a collection-wide invariant, event collection and optimistic concurrency. A fuller C# version:

```csharp
public abstract class AggregateRoot
{
    private readonly List<IDomainEvent> _events = new();
    public IReadOnlyList<IDomainEvent> DomainEvents => _events;
    public int Version { get; protected set; }          // optimistic concurrency token
    protected void Raise(IDomainEvent e) => _events.Add(e);
    public void ClearEvents() => _events.Clear();
}

public sealed class Order : AggregateRoot
{
    private const int MaxLines = 100;
    private readonly List<OrderLine> _lines = new();
    public OrderId Id { get; }
    public CustomerId CustomerId { get; }
    public OrderStatus Status { get; private set; } = OrderStatus.Draft;
    public IReadOnlyList<OrderLine> Lines => _lines;
    public Money Total => _lines.Aggregate(Money.Zero("EUR"), (s, l) => s + l.LineTotal);

    public Order(OrderId id, CustomerId customer) { Id = id; CustomerId = customer; }

    public void AddLine(ProductId product, int qty, Money unitPrice)
    {
        Guard(Status == OrderStatus.Draft, "Order is locked");
        Guard(qty > 0, "Quantity must be positive");
        Guard(_lines.Count < MaxLines, "Too many lines");
        var existing = _lines.FirstOrDefault(l => l.ProductId == product);
        if (existing is null) _lines.Add(new OrderLine(product, qty, unitPrice));
        else existing.Increase(qty);
    }

    public void Submit()
    {
        Guard(Status == OrderStatus.Draft, "Already submitted");
        Guard(_lines.Count > 0, "Cannot submit an empty order");
        Status = OrderStatus.Submitted;
        Raise(new OrderSubmitted(Id, CustomerId, Total, DateTime.UtcNow));
    }

    private static void Guard(bool ok, string msg) { if (!ok) throw new DomainException(msg); }
}
```

EF Core mapping keeps the persistence concern outside the domain: private backing field for lines, a `rowversion` column, and value converters for IDs.

```csharp
modelBuilder.Entity<Order>(b =>
{
    b.HasKey(o => o.Id);
    b.Property(o => o.Id).HasConversion(id => id.Value, v => new OrderId(v));
    b.Property(o => o.Version).IsRowVersion();
    b.HasMany(o => o.Lines).WithOne().OnDelete(DeleteBehavior.Cascade);
    b.Navigation(o => o.Lines).UsePropertyAccessMode(PropertyAccessMode.Field);
    b.Ignore(o => o.DomainEvents);
});
```

Dispatching events inside the same transaction by overriding `SaveChangesAsync` is the common approach: collect events from tracked aggregates, write them to an outbox table (Chapter 18) in the same commit, and let a relay publish them.

```python
from dataclasses import dataclass, field

@dataclass
class Order:
    id: str
    status: str = "draft"
    lines: list = field(default_factory=list)
    events: list = field(default_factory=list)

    def submit(self):
        if self.status != "draft":
            raise DomainError("already submitted")
        if not self.lines:
            raise DomainError("empty order")
        self.status = "submitted"
        self.events.append(OrderSubmitted(self.id, self.total()))

# FastAPI application service: one aggregate, one transaction
@router.post("/orders/{order_id}/submit", status_code=204)
async def submit(order_id: str, uow: UnitOfWork = Depends(get_uow)):
    async with uow:
        order = await uow.orders.get(order_id)      # raises 404
        order.submit()
        await uow.orders.save(order, expected_version=order.version)
        await uow.commit()                          # also writes events to outbox
```

### Failure scenario: two users edit the same aggregate
1. User A and user B both load `Order` at version 7.
2. A adds a line; the save runs `UPDATE ... WHERE id = @id AND version = 7` and bumps it to 8.
3. B tries to submit with version 7; zero rows are updated and a `DbUpdateConcurrencyException` is thrown.
4. The application service reloads, re-applies the command to version 8 (commands are usually safe to retry), or returns HTTP 409 so the client refreshes.

If this happens constantly, the aggregate is too big or too hot; split it. A frequent mistake is making `Customer` own all `Orders`; every new order contends on one row.

### Where a rule spans aggregates
"A customer cannot exceed their credit limit" involves `Customer` and `Order`. Options:

| Option | Consistency | Cost |
|---|---|---|
| One huge aggregate | Strong | Contention, big loads |
| Domain service reads both, one transaction on two aggregates | Strong, but breaks the one-aggregate rule | Coupled stores, hard to split later |
| Event-driven reservation: `OrderSubmitted` then `Customer.ReserveCredit()`, compensate on failure | Eventual | Needs a saga (Chapter 18) |
| Accept the rule is approximate, reconcile nightly | Weak | Fine when the business tolerates it |

Ask the domain expert what the cost of a brief violation actually is; the answer usually decides.

### Mapping DDD concepts onto Azure and code structure
| DDD concept | Typical implementation |
|---|---|
| Bounded context | Module in a modular monolith, or a Container App with its own database |
| Context relationships | Service Bus topics for integration events, APIM for open host services |
| Anticorruption layer | Adapter project or Azure Function translating a legacy API or mainframe feed |
| Aggregate storage | Azure SQL (rowversion), or Cosmos DB with the aggregate as one document and `_etag` concurrency |
| Read models | Separate projections (Chapter 17), Azure AI Search for lookups |

Cosmos DB suits aggregates well: one document is one atomic unit, and the partition key is the aggregate id. Keep the document under a few hundred KB; an aggregate that grows unbounded (a log of entries) is a modelling smell.

### Numbers and rules of thumb
- Most aggregates in healthy models have 1 to 3 entity types and tens of child objects, not thousands. If loading one takes more than a few milliseconds, review it.
- A bounded context is usually owned by one team of up to about 8 people (two-pizza size); if two teams edit it, the boundary is probably wrong.
- Event Storming workshops: 3 to 4 hours for a big-picture session with developers and domain experts in the same room; color-coded sticky notes (orange events, blue commands, yellow aggregates).
- Rough split of effort: core domain gets rich models and tests, generic subdomains get packages, supporting gets simple CRUD.

### Senior-interview angles
- "Entity versus value object for Address?" Value object unless the business tracks it over time (for example a registered office with history); explain immutability and equality.
- "Why reference aggregates by ID?" Loading boundaries, transactional boundaries and independent deployment; mention lazy-loading surprises.
- "Is the repository a generic CRUD interface?" No; one repository per aggregate root, with intention-revealing methods, returning fully-formed aggregates.
- "How do you introduce DDD in a legacy system?" Strangle with an anticorruption layer, model one core subdomain first, and do not rewrite everything.
- "Are domain events and integration events the same?" No: domain events are internal and can change freely, integration events are versioned contracts with a published schema.

## Key points
- Ubiquitous language ties business terms to code within a bounded context.
- Classify subdomains as core, supporting or generic to direct investment.
- A bounded context is a consistent model boundary, often becoming a module or service.
- Entities have identity; value objects are immutable and compared by value.
- Aggregates are consistency boundaries accessed through a root; keep them small and reference others by ID.
- Domain events record facts and decouple aggregates and contexts.
- Context maps describe integration relationships; anticorruption layers protect your model.
- Use full tactical DDD only where the domain's complexity justifies it.

## Quiz
Q: What is a bounded context?
- [ ] A database schema
- [x] A boundary within which a model and its ubiquitous language apply consistently
- [ ] A group of microservices

Why: It lets different parts of the business use differing models without conflict.

Q: How do value objects differ from entities?
- [ ] Value objects have an ID and can change
- [x] Value objects have no identity, are immutable and equal when attributes match
- [ ] Value objects are always stored in their own table

Why: Value objects are defined by their values, such as Money or an email address.

Q: How should one aggregate refer to another?
- [ ] By holding a direct object reference
- [x] By the other aggregate's identifier
- [ ] By sharing the same database transaction

Why: ID references keep aggregates small and independent and avoid locking large graphs.

Q: What is the purpose of an anticorruption layer?
- [ ] To encrypt traffic between contexts
- [x] To translate an external or legacy model so it does not pollute your own
- [ ] To merge two contexts into one

Why: The layer protects the downstream context's model from upstream concepts.

Q: Two users modify the same aggregate concurrently. How is the lost update prevented?
- [ ] By locking every table in the database
- [x] By an optimistic concurrency version checked in the UPDATE, so the second save fails and is retried or rejected
- [ ] By making the aggregate larger

Why: A version column turns a silent overwrite into a detectable conflict at save time.

Q: A business rule must hold across two aggregates. What is the usual DDD-friendly approach?
- [ ] Merge all aggregates into one
- [x] Coordinate them with domain events and eventual consistency, compensating if needed
- [ ] Hold object references and modify both in one transaction

Why: Keeping one aggregate per transaction preserves small boundaries; events and compensation handle cross-aggregate rules.
