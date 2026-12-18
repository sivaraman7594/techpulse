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

```mermaid
sequenceDiagram
    participant U as User
    participant O as Order aggregate
    participant R as Repository
    participant B as Event dispatcher
    participant H as Handlers
    U->>O: "submit()"
    O->>O: "Raise OrderSubmitted"
    O->>R: "Save"
    R->>B: "Publish after commit"
    B->>H: "OrderSubmitted"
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
