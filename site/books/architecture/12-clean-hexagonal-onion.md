<!-- part: Architecture Styles -->
# Clean, Hexagonal and Onion Architecture
> These related styles put the domain at the centre and make infrastructure depend on it, so business rules stay independent of frameworks, databases and delivery mechanisms.

## One idea, three names
Hexagonal architecture (Alistair Cockburn, 2005, also called Ports and Adapters), Onion architecture (Jeffrey Palermo, 2008) and Clean Architecture (Robert C. Martin, 2012) share one core idea: **the dependency rule**. Source-code dependencies point only inward, toward the domain. The business core knows nothing of web frameworks, databases, message brokers or UI. Outer pieces depend on inner ones, never the reverse.

This is Dependency Inversion (Chapter 1) applied to the whole system. It solves the problem noted in Chapter 11: in classic layering the domain depends on data access. Here, the domain defines the interfaces it needs, and infrastructure implements them.

```mermaid
flowchart TD
    subgraph Outer["Frameworks and drivers"]
        W["Web / API"]
        DB["Database"]
        MQ["Message broker"]
    end
    subgraph Adapters["Interface adapters"]
        C["Controllers"]
        R["Repository implementations"]
    end
    subgraph App["Application (use cases)"]
        UC["Use case handlers"]
    end
    subgraph Core["Domain"]
        E["Entities and rules"]
    end
    W --> C --> UC --> E
    R --> UC
    DB --> R
    MQ --> R
```

## Hexagonal architecture: ports and adapters
The application is a hexagon (the shape only signifies that there are many sides). The inside holds the application and domain logic. It talks to the outside through **ports**, interfaces owned by the core.

- **Driving (primary) ports:** how the outside uses the application, such as `IPlaceOrder`. Driven by HTTP controllers, CLI, tests, message consumers.
- **Driven (secondary) ports:** what the application needs from the outside, such as `IOrderRepository`, `IPaymentGateway`, `IClock`.
- **Adapters** implement or call ports: a REST controller adapts HTTP to a driving port; a SQL repository implements a driven port.

```mermaid
flowchart LR
    HTTP["REST adapter"] --> PP["Driving port"]
    CLI["CLI adapter"] --> PP
    TEST["Test harness"] --> PP
    PP --> CORE["Application core"]
    CORE --> SP["Driven port"]
    SP --> SQLA["SQL adapter"]
    SP --> FAKE["In-memory adapter"]
```

The payoff: the same core can be driven by a web request, a queue message or a unit test, and can run against a real database or an in-memory fake, without changing the core.

```python
# Domain-owned port
class PaymentGateway(Protocol):
    def charge(self, customer_id: str, amount: int) -> str: ...

# Application use case depends only on the port
class PlaceOrder:
    def __init__(self, orders: OrderRepository, payments: PaymentGateway):
        self._orders, self._payments = orders, payments
    def execute(self, cmd):
        order = Order.create(cmd.customer_id, cmd.items)
        order.payment_ref = self._payments.charge(cmd.customer_id, order.total)
        self._orders.add(order)
        return order.id

# Adapter on the outside
class StripePaymentGateway:
    def charge(self, customer_id, amount): ...
```

## Onion architecture
Onion uses concentric rings: **Domain Model** at the centre, then **Domain Services**, then **Application Services**, and finally **Infrastructure, UI and tests** on the outside. All coupling is toward the centre. The structure is almost the same as hexagonal; the emphasis differs, with Onion focusing on the layered rings around a rich domain model, and Hexagonal focusing on the symmetry of inbound and outbound ports.

## Clean Architecture
Clean Architecture gives four named rings:

1. **Entities:** enterprise-wide business rules.
2. **Use cases:** application-specific rules; each use case orchestrates entities and ports.
3. **Interface adapters:** controllers, presenters, gateways that convert data formats between use cases and the outside.
4. **Frameworks and drivers:** web framework, database, UI, devices.

Data crossing boundaries should be simple structures (DTOs or request/response models), not ORM entities or framework types. When control flow must go outward (a use case calling a presenter), the use case calls an interface it owns, which the outer ring implements.

A typical .NET solution layout:
```
src/
  Domain/          (entities, value objects, domain events; no references)
  Application/     (use cases, ports; references Domain)
  Infrastructure/  (EF Core, HTTP clients; references Application)
  Api/             (controllers, composition root; references all)
tests/
```

```csharp
// Application layer: the port
public interface IOrderRepository
{
    Task AddAsync(Order order, CancellationToken ct);
}

// Application layer: the use case
public class PlaceOrderHandler(IOrderRepository orders, IPaymentGateway pay)
{
    public async Task<Guid> Handle(PlaceOrder cmd, CancellationToken ct)
    {
        var order = Order.Create(cmd.CustomerId, cmd.Items);
        order.PaymentRef = await pay.ChargeAsync(cmd.CustomerId, order.Total, ct);
        await orders.AddAsync(order, ct);
        return order.Id;
    }
}

// Infrastructure layer: the adapter, wired in the composition root
services.AddScoped<IOrderRepository, EfOrderRepository>();
```

## How a request flows
```mermaid
sequenceDiagram
    participant Ctl as Controller (adapter)
    participant UC as PlaceOrderHandler (use case)
    participant Dom as Order (entity)
    participant Port as IOrderRepository (port)
    participant Sql as EfOrderRepository (adapter)
    Ctl->>UC: "Handle(PlaceOrder)"
    UC->>Dom: "Create(...)"
    UC->>Port: "AddAsync(order)"
    Port->>Sql: "implemented by"
    Sql-->>UC: "saved"
    UC-->>Ctl: "order id"
```

## Benefits
- **Testability:** domain and use-case tests run in memory in milliseconds, with no database.
- **Replaceable infrastructure:** change database, broker or web framework with adapters only. In practice this is rarer than advertised, but deferring such decisions is valuable.
- **Framework independence:** the framework is a detail, not the architecture.
- **Clear boundaries:** the structure tells you where each kind of code belongs.
- **Longevity:** business rules outlive technology fashions.

## Costs and criticism
- **More code and ceremony.** Interfaces, mappers and DTOs for each boundary.
- **Indirection** can make simple features hard to trace.
- **Overkill for CRUD.** If an endpoint just reads a row and returns JSON, ports and mappers add noise.
- **Mapping overhead.** Convert between domain objects, persistence models and API models; some teams let the ORM map directly to rich domain entities to cut one mapping.
- **Misapplied purity.** Teams that forbid the domain from using a standard library, or build a repository interface for everything, over-invest.

Pragmatic advice: apply it to the core domain where business rules are complex and long-lived, and use simple layered or vertical-slice code for supporting subdomains. Use architecture tests to enforce that `Domain` has no reference to `Infrastructure`.

## Relationship to other styles
- It is a refinement of layered architecture with inverted dependencies.
- It pairs naturally with **domain-driven design**: the inner rings hold the domain model (Chapter 15).
- It pairs with **CQRS**: use-case handlers are commands and queries (Chapter 17).
- Each **microservice** or **module** in a modular monolith can use this style internally (Chapter 13).

**Real-world example.** A subscription billing service has complex proration and tax rules. Its core is free of framework references and is tested with thousands of fast unit tests. Stripe is behind an `IPaymentGateway` port; when the company adds a second provider, only a new adapter is written. Meanwhile, the admin reporting module of the same company is plain CRUD with direct EF Core queries.

## Key points
- Hexagonal, Onion and Clean share the dependency rule: dependencies point inward to the domain.
- Ports are interfaces owned by the core; adapters implement or drive them.
- Driving ports represent use cases; driven ports represent what the core needs from outside.
- The same core can be driven by HTTP, messages or tests and run on real or fake infrastructure.
- Cross boundaries with simple data structures, not framework or ORM types.
- Costs are more indirection and mapping; apply fully only where the domain is complex.
- Architecture tests can enforce the dependency rule in CI.

## Quiz
Q: What is the central rule of Clean Architecture?
- [ ] The UI must be the innermost layer
- [x] Source-code dependencies point only inward toward the domain
- [ ] Every class needs an interface

Why: The dependency rule keeps business rules independent of frameworks and infrastructure.

Q: In hexagonal architecture, what is a driven (secondary) port?
- [ ] An interface the outside uses to call the application
- [x] An interface the core owns for something it needs, such as a repository
- [ ] A network port number

Why: Driven ports describe outbound needs and are implemented by infrastructure adapters.

Q: What is a main benefit of this style?
- [ ] It eliminates the need for tests
- [ ] It always reduces code volume
- [x] Business logic can be tested without databases or frameworks

Why: Because the core depends only on abstractions, in-memory fakes can stand in for infrastructure.

Q: When is full clean architecture likely overkill?
- [x] A simple CRUD supporting module with little business logic
- [ ] A billing engine with complex rules
- [ ] A domain core expected to live for a decade

Why: The ceremony of ports and mappers adds little value when there are no real rules to protect.
