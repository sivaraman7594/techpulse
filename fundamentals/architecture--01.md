## 1. Structuring applications

### Layered architecture
<!-- level: basic; ref: https://learn.microsoft.com/azure/architecture/guide/architecture-styles/n-tier -->
Layered (n-tier) architecture divides an application into horizontal layers with a strict dependency direction, commonly presentation, application or business logic, and data access. Each layer talks only to the one below, which keeps responsibilities separated and makes the code easy for new developers to navigate.

It is the default for CRUD-style systems because it is simple, well understood and quick to build. Layers can be deployed together or as separate tiers, for instance a web tier, an API tier and a database.

Weaknesses appear as systems grow: business logic leaks into controllers or stored procedures, the data layer dictates the domain model, and changes ripple through every layer for a single feature. Testing business rules often requires a database.

```text
Controller -> Service (business rules) -> Repository -> Database
```

- Pitfall: an anemic domain where services just shuffle data between DTOs and tables.
- Interview tip: acknowledge layering is a good start, then explain what hexagonal or clean architecture changes.

### Hexagonal and clean architecture
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/guide/architecture-styles/ -->
Hexagonal (ports and adapters) and clean architecture invert the usual dependency direction. The domain and application logic sit at the center and depend on nothing external. They define ports, interfaces such as `IOrderRepository` or `IPaymentGateway`, and adapters on the outside implement them for a database, message broker, HTTP client or UI.

The benefits are testability and replaceability: you can unit test business rules with in-memory fakes, swap SQL for Cosmos DB, and delay infrastructure choices. Frameworks become details rather than foundations.

Typical project layout in .NET: Domain, Application (use cases, ports), Infrastructure (adapters), and an API host that wires dependency injection. The rule is that source dependencies point inward only.

```csharp
public interface IOrderRepository { Task<Order?> GetAsync(Guid id); Task SaveAsync(Order o); }
// Infrastructure: public class SqlOrderRepository : IOrderRepository { ... }
```

- Pitfall: creating interface per class with no real boundary, adding ceremony without benefit.
- Interview tip: describe the dependency rule in one sentence.

### Microservices versus modular monolith
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/guide/architecture-styles/microservices -->
Microservices split a system into independently deployable services around business capabilities, each owning its data. They enable independent scaling, team autonomy and technology diversity, but add distributed-systems costs: network failures, eventual consistency, versioned contracts, distributed tracing and more operational overhead.

A modular monolith is one deployable unit with strict internal module boundaries, each with its own data schema and a public interface. It keeps simple deployment, in-process calls and transactions while preserving the option to extract modules later.

Choose microservices when teams are large and need independent release cycles, when parts have very different scaling needs, or when fault isolation matters. Choose a modular monolith for smaller teams or unclear domain boundaries. Many teams start modular and extract services when the pain is real.

- Pitfall: a distributed monolith, where services are deployed separately but must change together.
- Interview tip: say boundaries matter more than the deployment unit.

### Domain-driven design essentials
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/microservices/model/domain-analysis -->
Domain-driven design (DDD) aligns software structure with the business domain. Strategic design identifies bounded contexts, areas where a model and its language, the ubiquitous language, are consistent. "Customer" in Sales is not the same model as "Customer" in Billing, and each context owns its own version. Context maps describe how contexts relate and integrate.

Tactical design provides building blocks: entities (identity), value objects (immutable, compared by value), aggregates (consistency boundaries with a root), domain events, repositories and domain services. An aggregate is loaded and saved as a unit, and invariants are enforced inside it, so transactions should not span aggregates.

Bounded contexts are the natural candidates for microservices or modules.

```csharp
public class Order {   // aggregate root
    private readonly List<OrderLine> _lines = new();
    public void AddLine(Sku sku, int qty) { if (qty <= 0) throw new DomainException("qty"); _lines.Add(new(sku, qty)); }
}
```

- Pitfall: applying full tactical DDD to simple CRUD.
- Interview tip: lead with bounded context and ubiquitous language.

### Anti-corruption layer
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/patterns/anti-corruption-layer -->
An anti-corruption layer (ACL) is a translation boundary between your domain model and an external or legacy system with a different model. It maps the foreign concepts, protocols and data shapes into your own, so the foreign design does not leak into your core code.

Implement it as an adapter or a dedicated service that exposes your language on one side and calls the legacy API, database or message format on the other. It centralizes quirks such as odd status codes, field naming, and data cleansing.

ACLs are essential during migrations such as strangler fig, and when integrating with third-party APIs that may change. The cost is an extra component to maintain and some latency, so use it where the models genuinely differ or the dependency is unstable.

- Pitfall: a thin pass-through that copies the external model and provides no protection.
- Interview tip: connect it to bounded contexts and context mapping.

## 2. Asynchronous and event-based designs

### Messaging fundamentals
<!-- level: basic; ref: https://learn.microsoft.com/azure/architecture/guide/technology-choices/messaging -->
Asynchronous messaging decouples producers from consumers in time and availability. A queue delivers each message to one consumer (point-to-point), suited to commands and work distribution. A topic with subscriptions delivers copies to many subscribers, suited to events. Azure Service Bus offers both, plus sessions, dead-letter queues, scheduled delivery and duplicate detection; Event Grid routes discrete events; Event Hubs ingests high-volume streams.

Distinguish a command (a request to do something, one handler, may be rejected) from an event (a fact that happened, many subscribers). Delivery is usually at-least-once, so consumers must handle duplicates.

Messaging absorbs spikes through queue-based load leveling and lets the system keep accepting work when downstream services are slow or down.

```csharp
await sender.SendMessageAsync(new ServiceBusMessage(json) { MessageId = order.Id.ToString() });
```

- Pitfall: treating a queue as a database or ignoring the dead-letter queue.
- Interview tip: define at-least-once and why idempotency follows.

### Event-driven architecture
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/guide/architecture-styles/event-driven -->
In an event-driven architecture, components communicate by publishing and reacting to events rather than calling each other directly. Producers do not know who consumes events, which makes it easy to add new reactions, such as sending email or updating a search index, without changing the producer.

Two common topologies exist: pub/sub, where a broker routes events to subscribers, and event streaming, where a durable log such as Event Hubs lets consumers replay and read at their own pace. Events can carry full state (event-carried state transfer) or just identifiers that consumers use to fetch details.

Trade-offs include eventual consistency, harder end-to-end tracing, event schema versioning, and ordering concerns. Use correlation ids, a schema registry or contract tests, and dead-letter handling.

```json
{ "type": "OrderPlaced", "id": "evt-81", "occurredAt": "2026-12-01T09:30:00Z",
  "data": { "orderId": "o-1001", "total": 59.9 } }
```

- Pitfall: hidden coupling, where consumers depend on undocumented event details.
- Interview tip: distinguish events from commands.

### CQRS
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/patterns/cqrs -->
Command Query Responsibility Segregation separates the model that changes state (commands) from the model that reads it (queries). In its simplest form, both use the same database but different code paths and objects. In a fuller form, writes go to a normalized store, and read models are denormalized projections in another store, such as Cosmos DB or a search index, updated through events.

It helps when read and write workloads scale differently, when reads need many shapes of data, or when the domain model is complex but queries are simple. It pairs naturally with event-driven and event sourcing designs.

The cost is complexity and eventual consistency between write and read sides, so users may not see their change immediately. Many systems need only simple CQRS, such as separate query handlers using Dapper while commands use the domain model.

- Pitfall: adopting CQRS everywhere, including trivial CRUD screens.
- Interview tip: say CQRS does not require event sourcing or two databases.

### Event sourcing
<!-- level: advanced; ref: https://learn.microsoft.com/azure/architecture/patterns/event-sourcing -->
Event sourcing stores state as an append-only sequence of domain events rather than overwriting the current row. The current state is rebuilt by replaying events for an aggregate, with snapshots to avoid replaying long histories.

Benefits: a complete audit trail, the ability to reconstruct past states, to build new projections from history, and natural integration with event-driven systems. Concurrency is handled with optimistic checks on the expected stream version.

Drawbacks are significant: event schema evolution needs upcasting, queries need projections (so usually CQRS), replays can be slow, and correcting mistakes means appending compensating events. Personal data and deletion requirements require careful design, for example crypto-shredding.

```text
Stream order-1001: OrderPlaced -> ItemAdded -> PaymentTaken -> Shipped
State = fold(events)
```

- Pitfall: using it as a general persistence choice instead of for domains where history matters.
- Interview tip: mention schema versioning and snapshots.

### Saga pattern
<!-- level: advanced; ref: https://learn.microsoft.com/azure/architecture/patterns/saga -->
A saga manages a business process that spans multiple services or databases without distributed transactions. It is a sequence of local transactions, each publishing a result; if a step fails, compensating transactions undo the earlier steps, for example releasing reserved stock or refunding a payment.

Two coordination styles exist. In choreography, services react to each other's events, with no central controller, which is simple for short flows but hard to follow as it grows. In orchestration, a coordinator (for example a Durable Functions orchestrator) tells each participant what to do and tracks state, making the flow explicit and easier to monitor.

Sagas are eventually consistent, so intermediate states are visible. Design compensations to be idempotent, store saga state durably, and include timeouts.

```text
ReserveStock -> TakePayment -> CreateShipment
failure at payment => ReleaseStock (compensation)
```

- Pitfall: compensations that are not possible, such as sending an email.
- Interview tip: contrast orchestration with choreography.

### Transactional outbox
<!-- level: advanced; ref: https://learn.microsoft.com/azure/architecture/databases/guide/transactional-outbox-cosmos -->
When a service updates its database and publishes a message, doing both is a dual write: if the database commit succeeds but the publish fails (or vice versa), the system becomes inconsistent. The outbox pattern solves it by writing the message into an outbox table or container in the same local transaction as the business change.

A separate relay process reads unsent outbox rows and publishes them to the broker, marking them as sent, or in Cosmos DB the change feed can trigger publishing. Because the relay may crash after publishing but before marking, delivery is at-least-once, so consumers must be idempotent, often by tracking message ids.

The pattern yields reliable event publication without distributed transactions. Alternatives include change data capture from the transaction log.

```sql
BEGIN TRAN;
UPDATE Orders SET Status = 'Paid' WHERE Id = @id;
INSERT Outbox (Id, Type, Payload) VALUES (NEWID(), 'OrderPaid', @json);
COMMIT;
```

- Pitfall: deleting outbox rows before confirming publish.
- Interview tip: state the problem as the dual-write problem.

### API gateway and Backend for Frontend
<!-- level: intermediate; ref: https://learn.microsoft.com/azure/architecture/patterns/backends-for-frontends -->
An API gateway is a single entry point for clients that routes requests to backend services and handles cross-cutting concerns: authentication, rate limiting, caching, request transformation, TLS and monitoring. On Azure this is typically API Management or Application Gateway, with Front Door for global routing and WAF.

The Backend for Frontend (BFF) pattern goes further, providing a dedicated backend per client type, such as web, mobile or partner API, each shaping data and calls to its needs. This avoids one-size-fits-all APIs and reduces chattiness, with each BFF owned by the client team.

Gateways can become bottlenecks and single points of failure, so deploy them redundantly and keep business logic out of them. Aggregation belongs in a BFF or a dedicated service.

```xml
<rate-limit-by-key calls="100" renewal-period="60" counter-key="@(context.Subscription.Id)" />
```

- Pitfall: putting orchestration and business rules in gateway policies.
- Interview tip: separate gateway concerns (cross-cutting) from BFF concerns (client-specific).
