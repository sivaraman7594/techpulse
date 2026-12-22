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

**How it flows — control flow versus dependency direction**

```mermaid
flowchart LR
  subgraph RT["Runtime control flow (outward and back)"]
    direction LR
    RQ["HTTP request"]:::input --> CT["Controller<br/>adapter"]:::step
    CT --> UCASE["Use case<br/>PlaceOrderHandler"]:::logic
    UCASE --> PORT["IOrderRepository.AddAsync<br/>call through the port"]:::data
    PORT --> IMPL["EfOrderRepository<br/>runs the INSERT"]:::step
  end
  subgraph SRC["Source-code dependencies (all inward)"]
    direction LR
    CT2["Controller"]:::step -->|references| UC2["Use case"]:::logic
    IMPL2["EfOrderRepository"]:::step -->|implements| P2["Port, owned by use case"]:::data
    UC2 -->|declares| P2
    UC2 --> EN["Entities"]:::data
  end
  IMPL --> OUT["Order saved<br/>core never imported EF Core"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
At runtime the call goes out to the database, but in source code the database adapter points inward at an interface the core owns.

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

**How it flows — one core, many adapters**

```mermaid
flowchart LR
  HT["HTTP request"]:::input --> RA["REST adapter<br/>JSON to PlaceOrder command"]:::step
  QM["Queue message"]:::input --> QA["Consumer adapter<br/>message to PlaceOrder command"]:::step
  UT["Unit test"]:::input --> TH["Test harness<br/>builds command directly"]:::step
  RA --> DP["Driving port<br/>IPlaceOrder"]:::data
  QA --> DP
  TH --> DP
  DP --> CORE["Application core<br/>Order.create, business rules"]:::logic
  CORE --> DRP["Driven ports<br/>IOrderRepository, IPaymentGateway"]:::data
  DRP -->|production| SQL["SQL and Stripe adapters"]:::step
  DRP -->|tests| MEM["In-memory fakes"]:::step
  SQL --> RES["Result returned<br/>identical core logic"]:::output
  MEM --> RES
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Any driver enters through the same port and any storage plugs in behind the driven ports, so the core is exercised identically in every setting.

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

**How it flows — data crossing a boundary**

```mermaid
flowchart LR
  J["Request JSON<br/>customerId, items"]:::input --> CT["Controller<br/>deserialise to PlaceOrderRequest DTO"]:::step
  CT --> CMD["PlaceOrder command<br/>plain structure, no framework types"]:::data
  CMD --> UC["Use case<br/>builds Order entity"]:::logic
  UC --> ENT["Order entity<br/>rules enforced inside"]:::logic
  ENT --> MAP["Repository adapter<br/>maps entity to EF persistence model"]:::step
  MAP --> DB[("Database row")]:::data
  UC --> RES["OrderResponse DTO<br/>only the fields the client needs"]:::output
  ENT -.->|ORM entity leaks inward| BAD["Core coupled to EF Core<br/>boundary broken"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each boundary converts to a simple shape of its own, so neither the framework nor the ORM leaks into the inner rings.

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
    Ctl->>UC: Handle(PlaceOrder)
    UC->>Dom: Create(...)
    UC->>Port: AddAsync(order)
    Port->>Sql: implemented by
    Sql-->>UC: saved
    UC-->>Ctl: order id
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

## Going deeper

### Before and after: extracting the core from a framework
```python
# BEFORE: Django view and model are the application; testing needs a database and the test client
class Subscription(models.Model):
    plan = models.CharField(max_length=20)
    renews_on = models.DateField()

def upgrade(request, sub_id):
    sub = Subscription.objects.get(pk=sub_id)
    days_left = (sub.renews_on - date.today()).days
    credit = days_left * PRICES[sub.plan] / 30            # proration rule in the view
    stripe.Charge.create(amount=int((PRICES[request.POST["plan"]] - credit) * 100), ...)
    sub.plan = request.POST["plan"]; sub.save()
    return JsonResponse({"ok": True})
```
```python
# AFTER: pure domain, a port, a use case, then thin adapters

# domain/subscription.py (no imports from Django or Stripe)
@dataclass
class Subscription:
    id: int; plan: str; renews_on: date
    def upgrade_cost(self, new_plan: str, today: date, prices: Mapping[str, Decimal]) -> Decimal:
        credit = Decimal((self.renews_on - today).days) * prices[self.plan] / 30
        return max(prices[new_plan] - credit, Decimal(0))

# application/upgrade.py
class SubscriptionRepository(Protocol):
    def get(self, id: int) -> Subscription: ...
    def save(self, s: Subscription) -> None: ...
class Payments(Protocol):
    def charge(self, subscription_id: int, amount: Decimal) -> str: ...

class UpgradePlan:
    def __init__(self, subs: SubscriptionRepository, pay: Payments, clock: Callable[[], date], prices):
        ...
    def execute(self, sub_id: int, new_plan: str) -> Decimal:
        sub = self._subs.get(sub_id)
        cost = sub.upgrade_cost(new_plan, self._clock(), self._prices)
        self._pay.charge(sub_id, cost)
        sub.plan = new_plan
        self._subs.save(sub)
        return cost

# adapters: Django ORM repository, Stripe payments, and the Django view as a driving adapter
def upgrade_view(request, sub_id):
    cost = container.upgrade_plan().execute(sub_id, request.POST["plan"])
    return JsonResponse({"charged": str(cost)})

# test: no Django, no network, runs in microseconds
def test_upgrade_gives_credit():
    sub = Subscription(1, "basic", date(2026, 7, 16))
    assert sub.upgrade_cost("pro", date(2026, 7, 1), PRICES) == ...
```
The model class that remains in the Django app (`SubscriptionRecord`) is only a persistence mapping, translated to and from the domain object inside the repository adapter.

### C# project references as enforcement
```csharp
// Domain.csproj: no ProjectReference, no framework packages beyond the BCL
// Application.csproj: <ProjectReference Include="..\Domain\Domain.csproj" />
// Infrastructure.csproj: references Application (to implement its ports)
// Api.csproj: references Application and Infrastructure (composition root only)

// BEFORE (domain polluted by persistence attributes and EF types)
public class Order
{
    [Key] public int Id { get; set; }
    public virtual ICollection<OrderLine> Lines { get; set; }      // virtual for lazy loading proxies
}

// AFTER: a real aggregate; EF mapping lives in Infrastructure via IEntityTypeConfiguration
public sealed class Order
{
    private readonly List<OrderLine> _lines = new();
    public OrderId Id { get; }
    public IReadOnlyList<OrderLine> Lines => _lines;
    public void AddLine(Sku sku, int qty)
    {
        if (qty <= 0) throw new DomainException("Quantity must be positive");
        _lines.Add(new OrderLine(sku, qty));
    }
}
// Infrastructure: builder.OwnsMany(o => o.Lines) / builder.HasField("_lines")
```
EF Core can map private fields, constructors and value objects through fluent configuration, so "persistence ignorance" does not require a second set of persistence classes in most cases.

### Driving and driven adapters in one test suite
```csharp
public class PlaceOrderHandlerTests
{
    [Fact]
    public async Task Charges_before_saving()
    {
        var repo = new InMemoryOrderRepository();
        var pay = new FakePaymentGateway(result: "ch_1");
        var sut = new PlaceOrderHandler(repo, pay);

        var id = await sut.Handle(new PlaceOrder(CustomerId.New(), [new(Sku.From("A1"), 2)]), default);

        Assert.Equal("ch_1", repo.Single(id).PaymentRef);
        Assert.Equal(1, pay.Charges);
    }
}
// A second suite runs the same contract against the real EfOrderRepository using Testcontainers
```
Run one contract test class against both the in-memory and the SQL adapter, so the fake never drifts from the real behaviour.

```mermaid
sequenceDiagram
    participant Q as Queue consumer
    participant H as HTTP controller
    participant U as PlaceOrderHandler
    participant R as IOrderRepository
    participant P as IPaymentGateway
    H->>U: Handle(PlaceOrder)
    Q->>U: Handle(PlaceOrder)
    U->>P: ChargeAsync
    U->>R: AddAsync
```
Two different driving adapters call the same use case with the same command type. The core cannot tell which one called it, and that is the whole point.

### Real-world usage
| Place | What corresponds |
|---|---|
| ASP.NET Core | `Microsoft.Extensions.*` abstractions are ports; Jason Taylor's CleanArchitecture and Ardalis' template are widely copied layouts; Ardalis' guidance also recommends feature folders inside Application |
| Spring | Spring Data repository interfaces are driven ports, controllers are driving adapters; `jMolecules` and ArchUnit encode hexagonal rules |
| Python | `cosmicpython` (Architecture Patterns with Python) uses ports, adapters, unit of work and a message bus; FastAPI plus SQLAlchemy fits this layout well |
| Django | Typically adapted: keep the ORM as the adapter, put rules in plain modules (`domain/`, `services/`) and keep views thin |
| Frameworks as drivers | Test harnesses are first-class adapters: same use case, no web server |

### Variations
- **Vertical slices over clean:** each use case folder has its handler, request, validator and its own data access, sharing only the domain; keeps clean's inward dependencies without global repositories.
- **Ports granularity:** one port per use case (`ISendInvoice`) or per capability (`IInvoiceGateway`); per-capability is the common compromise.
- **Presenter pattern:** the use case writes to an output port (`IPlaceOrderPresenter`), so formatting for web, CLI or PDF stays outside.
- **Functional core, imperative shell** (Gary Bernhardt): the same dependency rule achieved with pure functions in the core and I/O at the edge, with no interfaces needed.
- **Modular monolith modules:** each module has its own hexagon exposing a small public port to others.

### Pitfalls and anti-patterns
- **Interface for everything:** `IClock`, `IGuidGenerator` and `IStringFormatter` where nothing varies. Keep ports for I/O and genuine variation.
- **Anemic core:** ports and handlers surround entities that are still property bags, so the architecture protects nothing. Business rules should live in entities.
- **Passing ORM entities across the boundary:** tracked entities or lazy proxies leak into the use case, silently coupling it to the ORM.
- **Application layer referencing infrastructure:** a stray `using Microsoft.EntityFrameworkCore;` in a handler. Catch it with an architecture test.
- **Mapper explosion:** four copies of each type and a mapper between each. Merge models that do not diverge, such as ORM-mapped domain entities.
- **Framework attributes in the domain:** validation or serialisation attributes make the domain depend on libraries. A few pragmatic exceptions (nullable annotations, immutable collections) are fine.
- **Over-trusting swap-ability:** replacing SQL with a document store rarely works without redesign, since query capabilities leak into the port. The real gain is testability and deferred decisions.

### Related styles compared
| Aspect | Hexagonal | Onion | Clean |
|---|---|---|---|
| Origin | Cockburn, 2005 | Palermo, 2008 | Martin, 2012 |
| Central metaphor | Ports and adapters, symmetry | Concentric rings | Four named rings, use cases |
| Emphasis | Inbound and outbound boundaries | Rich domain model, layers around it | Use cases as first-class objects |
| Dependency rule | Inward | Inward | Inward |
| Typical naming | Ports, adapters | Domain, services, infrastructure | Entities, use cases, adapters, frameworks |

Compared with classic layered architecture (Chapter 11): same horizontal separation, opposite dependency direction for infrastructure. Compared with microservices (Chapter 13): clean architecture structures code inside a deployable unit; microservices decide how many deployable units exist.

### Senior interview angles
- "Show where the dependency inversion happens." The repository interface lives in the application or domain project; the EF implementation is in infrastructure; the composition root wires them.
- "Isn't it over-engineering for CRUD?" Agree: use it where rules are rich, and mix with plain slices elsewhere.
- "Where do transactions belong?" In the application layer (unit of work or pipeline behaviour), never in the domain and not in controllers.
- "How do you handle queries that return lots of data without loading aggregates?" Separate read-side query ports returning DTOs straight from SQL; that is CQRS-lite.
- "How would you prove the dependency rule holds?" Architecture tests failing the build on forbidden references, plus project reference structure.
- "How do domain events cross the boundary?" The domain raises them, the application layer dispatches them after commit, and infrastructure handlers (outbox, message bus) react.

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

Q: Why run the same contract tests against both an in-memory repository and the real database adapter?
- [ ] To avoid writing unit tests for the domain
- [x] To ensure the fast fake behaves like the real adapter and does not drift
- [ ] Because the dependency rule requires two implementations

Why: A shared contract suite keeps the fake trustworthy while the real adapter proves actual database behaviour.

Q: In a Clean Architecture solution, which project should reference the EF Core package?
- [ ] Domain
- [ ] Application
- [x] Infrastructure

Why: Persistence technology is an outer-ring detail, so only the infrastructure adapter project depends on it.
