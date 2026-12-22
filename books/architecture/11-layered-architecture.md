<!-- part: Architecture Styles -->
# Layered and N-Tier Architecture
> Layered architecture separates a system into horizontal responsibilities with one-way dependencies, and remains the default style for most business applications.

## Intent and structure
Layered architecture organises code into horizontal layers, each with a distinct responsibility, where a layer may use only the layer directly beneath it (strict layering) or any lower layer (relaxed layering). It is the oldest and most familiar architectural style and the one most developers meet first.

A typical four-layer web application:

1. **Presentation:** UI, controllers, API endpoints, view models. Handles HTTP, serialisation and input validation.
2. **Application (service):** use-case orchestration, transactions, authorisation checks, mapping.
3. **Domain (business):** entities, business rules and domain services.
4. **Data access (infrastructure):** repositories, ORM, external API clients, messaging.

```mermaid
flowchart TD
    P["Presentation"] --> A["Application services"]
    A --> D["Domain / business logic"]
    D --> I["Data access / infrastructure"]
    I --> DB[("Database")]
```

Each layer hides the details of those below it. Changing the UI toolkit should not touch business rules, and swapping the ORM should not touch controllers. This is separation of concerns applied at architecture scale, and it gives high cohesion within layers.

## Layers versus tiers
These words are often confused:

- A **layer** is a *logical* division of code, organised in projects, namespaces or packages.
- A **tier** is a *physical* division: separate machines, processes or containers.

A three-layer application can run in one tier (a single process on one server) or in three tiers (a browser, an API server, a database server). N-tier architecture places layers on separate deployable tiers for scaling, security (the database sits in a private subnet) and independent operation. A typical cloud deployment is a client tier, a web/API tier and a data tier.

```mermaid
flowchart LR
    B["Browser or mobile client"] --> W["Web / API tier"]
    W --> DT[("Data tier: SQL database")]
    W --> C["Cache tier"]
```

More tiers add network hops, latency and operational complexity, so add them for a reason: security isolation, independent scaling, or different technology.

**How it flows — layers deployed as tiers**

```mermaid
flowchart LR
  U["Browser or mobile<br/>client tier"]:::input -->|HTTPS| LB["Load balancer<br/>public subnet"]:::step
  subgraph APP["Web / API tier (private subnet)"]
    W1["API instance 1<br/>presentation + application + domain"]:::logic
    W2["API instance 2<br/>scales independently"]:::logic
  end
  LB --> W1
  LB --> W2
  W1 --> CA["Cache tier<br/>hot reads"]:::data
  W2 --> CA
  CA -->|miss| DB[("Data tier<br/>SQL in private subnet")]:::data
  DB --> R["Response back to client"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
The same layers can be spread over tiers: only the load balancer is public, the API scales horizontally, and the database is reachable only from the API tier.

## Dependency rule and variants
**Strict layering:** each layer calls only the one below. It is easy to reason about but can force "pass-through" methods that do nothing but delegate.

**Relaxed layering:** a layer may call any layer below. It is more efficient but couples upper layers to lower-level details.

**Closed vs open layers:** a closed layer must be traversed; an open layer can be bypassed. A shared "utilities" layer is commonly open.

**Cross-cutting concerns** such as logging, security, caching and exception handling do not belong to one layer. Handle them with middleware, decorators or aspect-oriented techniques rather than repeating code in each layer.

A well-known weakness of the classic form is that dependencies flow *downwards to the database*. The business layer ends up depending on data access, so the domain model is shaped by persistence, and tests need infrastructure. Chapter 12 shows how clean and hexagonal architecture invert this direction. A cheap improvement within layered designs is to define repository interfaces in the domain layer and implement them in the data layer.

**How it flows — inverting the data-access dependency**

```mermaid
flowchart LR
  subgraph CLASSIC["Classic layering"]
    C1["Domain"]:::logic -->|depends on| C2["Data access<br/>ORM entities shape the model"]:::warn
  end
  subgraph IMPROVED["With repository interface in domain"]
    D1["Domain<br/>declares IOrderRepository"]:::logic --> D2["IOrderRepository<br/>domain-owned abstraction"]:::data
    D3["Data layer<br/>SqlOrderRepository"]:::step -.->|implements| D2
    D4["Unit tests<br/>in-memory fake"]:::input -.->|implements| D2
  end
  D3 --> DB[("Database")]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The arrow between domain and data layer flips: the domain no longer compiles against persistence, and tests can swap in a fake.

## Code example
```csharp
// Presentation
[ApiController, Route("orders")]
public class OrdersController(IOrderService service) : ControllerBase
{
    [HttpPost]
    public async Task<IActionResult> Place(PlaceOrderRequest req) =>
        Ok(await service.PlaceAsync(req.CustomerId, req.Items));
}

// Application
public class OrderService(IOrderRepository repo) : IOrderService
{
    public async Task<OrderDto> PlaceAsync(Guid customerId, List<Item> items)
    {
        var order = Order.Create(customerId, items);   // domain rules inside
        await repo.AddAsync(order);
        return OrderDto.From(order);
    }
}
```

```python
# Python: the same shape with packages  api/  services/  domain/  infra/
class OrderService:
    def __init__(self, repo):
        self._repo = repo
    def place(self, customer_id, items):
        order = Order.create(customer_id, items)
        self._repo.add(order)
        return order.id
```

```mermaid
sequenceDiagram
    participant C as Controller
    participant S as OrderService
    participant R as Repository
    participant DB as Database
    C->>S: PlaceAsync(customer, items)
    S->>S: Order.Create (domain rules)
    S->>R: AddAsync(order)
    R->>DB: INSERT
    DB-->>R: ok
    S-->>C: OrderDto
```

**How it flows — a request through the layers**

```mermaid
flowchart TD
  REQ["POST /orders<br/>JSON body"]:::input --> P["Presentation<br/>bind, validate input, map to command"]:::step
  P -->|invalid| E400["400 Bad Request"]:::warn
  P --> A["Application service<br/>authorise, open transaction"]:::step
  A --> D["Domain<br/>Order.Create enforces business rules"]:::logic
  D -->|rule broken| E422["Domain exception<br/>mapped to 422"]:::warn
  D --> I["Data access<br/>repo.AddAsync, ORM INSERT"]:::step
  I --> DB[("Database<br/>order row saved")]:::data
  DB --> MAP["Map to OrderDto<br/>return up the layers"]:::step
  MAP --> RESP["200 OK<br/>response body"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each layer does only its own job and either passes the request down or turns a failure into the right error for its level.

## Organising code: by layer or by feature
Projects are often split by technical layer: `Controllers/`, `Services/`, `Repositories/`. This is easy to understand initially but scatters one feature across many folders and encourages large "service" classes. **Vertical slice architecture** groups all code for a feature (endpoint, handler, validation, data access) together, and is increasingly popular in .NET and other ecosystems. Slices can still apply layering internally. A common compromise is a layered solution for the domain core and vertical slices for application features. Choose by how your team changes code: if most changes cut through all layers for one feature, organise by feature.

## When to use it
Layered architecture is a good fit when:
- The application is a conventional CRUD or workflow system.
- The team is small or inexperienced with more advanced styles.
- Time to market matters more than long-term flexibility.
- The domain is simple enough that data shape and behaviour do not diverge.

It is simple, widely understood, easy to staff, and every framework supports it.

## When not to, and common pitfalls
- **Architecture sinkhole anti-pattern.** Requests pass through layers with no logic added: the controller calls the service, which calls the repository, and the service just forwards. If most requests behave this way (a rule of thumb is more than about 80 percent), layers are adding ceremony without value; consider allowing relaxed layering or vertical slices for simple reads.
- **Anemic domain model.** All logic lives in service classes while entities are bags of getters and setters. This is procedural code in object clothing; push behaviour into the domain (Chapter 15).
- **Leaky abstractions.** ORM entities exposed to the UI tie the database schema to the API contract; use DTOs.
- **Database-centric design.** Everything revolves around tables and every change touches every layer.
- **Layer bloat.** Separate DTO, view model, domain model and entity for each concept plus mappers can double the code. Map only where boundaries justify it.
- **Scaling limits.** A layered monolith scales as one unit; hot spots cannot scale independently without extracting services.

## Trade-offs summary
| Quality | Typical result |
|---|---|
| Simplicity | High |
| Testability | Moderate; layers can be mocked but dependencies point at data |
| Deployability | Simple; one unit |
| Scalability | Limited to whole-app scaling |
| Changeability | Good within layers; cross-layer changes for features |
| Evolvability | Moderate; can drift into a big ball of mud without discipline |

Enforce the rules with tooling: architecture tests (NetArchTest, ArchUnitNET, import-linter in Python) can fail a build if the presentation layer references data access directly.

**Real-world example.** A line-of-business invoicing application with an Angular front end, an ASP.NET Core API in three projects (Api, Application, Domain+Data), and SQL Server. It runs as two tiers in the cloud: an App Service for the API and a managed SQL database in a private network. As the business logic grows richer, the team moves repository interfaces into the domain project, which is the first step toward clean architecture.

## Going deeper

### Before and after: a leaky layered design
The chapter lists the pitfalls; here is one endpoint exhibiting three of them, then repaired.

```python
# BEFORE: controller reaches into the ORM, returns entities, business rule lives in the route
@app.post("/orders")
def place(req: dict, db: Session = Depends(get_db)):
    cust = db.query(CustomerEntity).get(req["customer_id"])      # presentation touches data layer
    if cust.balance < req["total"]:                              # business rule in the controller
        raise HTTPException(400, "insufficient funds")
    o = OrderEntity(customer=cust, total=req["total"])
    db.add(o); db.commit()
    return o                                                     # ORM entity serialised to the client
```

```python
# AFTER: each layer does its own job; dependencies go downward and interfaces live with the consumer
# api/orders.py (presentation)
@router.post("/orders", response_model=OrderOut, status_code=201)
def place(req: PlaceOrderIn, svc: OrderService = Depends(get_order_service)):
    return OrderOut.from_domain(svc.place(req.customer_id, req.total))

# services/order_service.py (application)
class OrderService:
    def __init__(self, customers: CustomerRepository, orders: OrderRepository, uow: UnitOfWork):
        self._customers, self._orders, self._uow = customers, orders, uow
    def place(self, customer_id: int, total: Decimal) -> Order:
        with self._uow:
            customer = self._customers.get(customer_id)
            order = customer.place_order(total)          # rule lives in the domain
            self._orders.add(order)
            self._uow.commit()
            return order

# domain/customer.py
class Customer:
    def place_order(self, total: Decimal) -> "Order":
        if self.balance < total:
            raise InsufficientFunds(self.id, total)
        self.balance -= total
        return Order(customer_id=self.id, total=total)
```
The controller now translates HTTP to a service call and domain exceptions to status codes. A single exception handler maps `InsufficientFunds` to 409 or 422, so no layer below knows about HTTP.

### Cross-cutting concerns without breaking layers
```csharp
// BEFORE: transaction and logging code repeated in every service method
public async Task PlaceAsync(...)
{
    _log.LogInformation("Placing");
    using var tx = await _db.Database.BeginTransactionAsync();
    try { /* work */ await tx.CommitAsync(); }
    catch { await tx.RollbackAsync(); throw; }
}

// AFTER: a decorator or pipeline behaviour applied once at the composition root
builder.Services.AddScoped<IOrderService, OrderService>();
builder.Services.Decorate<IOrderService, TransactionalOrderService>();   // Scrutor
builder.Services.Decorate<IOrderService, LoggingOrderService>();
// Global concerns: UseExceptionHandler, authorisation policies, FluentValidation filters, response caching
```
Python equivalents: FastAPI dependencies for auth and sessions, Django middleware for request-scoped concerns, and decorators such as `@transactional` for application services.

### Strict versus relaxed layering in code
```csharp
// Strict: the pass-through method adds nothing but obeys the rule
public class OrderService { public Task<Order?> Get(Guid id) => _repo.GetAsync(id); }

// Relaxed for reads: a query endpoint reads projections directly, skipping the service layer
app.MapGet("/orders/{id}", async (Guid id, AppDbContext db) =>
    await db.Orders.Where(o => o.Id == id)
        .Select(o => new OrderSummary(o.Id, o.Total, o.Lines.Count))
        .FirstOrDefaultAsync());
```
This hybrid (writes through the domain, reads straight to a projection) is the pragmatic fix for the sinkhole anti-pattern and a first step toward CQRS (Chapter 17).

### Mapping between layers
| Boundary | Type crossing it | Typical mapper |
|---|---|---|
| Client to API | Request DTO | Pydantic model, ASP.NET model binding |
| API to application | Command or primitive arguments | Manual or Mapster |
| Application to domain | Domain entities and value objects | Constructed in the application service |
| Domain to persistence | Entity (shared with ORM) or persistence model | EF Core configuration, SQLAlchemy mapping |
| Application to API | Response DTO | `from_domain` factory, AutoMapper or Mapperly |

Hand-written mappers or compile-time generators (Mapperly, source generators) are easier to debug than reflection-based ones, and make mapping failures visible at build time.

```mermaid
classDiagram
    class OrdersController {
        +Place(request)
    }
    class IOrderService {
        <<interface>>
        +Place(customerId, total)
    }
    class OrderService
    class IOrderRepository {
        <<interface>>
        +Add(order)
    }
    class EfOrderRepository
    class Order
    OrdersController --> IOrderService
    IOrderService <|.. OrderService
    OrderService --> IOrderRepository
    OrderService --> Order
    IOrderRepository <|.. EfOrderRepository
```
The interface `IOrderRepository` sits with the application or domain code, and `EfOrderRepository` points up at it: that one arrow direction is what separates a defensible layered design from a database-centric one.

### Real-world usage
| Framework | How layering shows up |
|---|---|
| ASP.NET Core | Templates and the Microsoft eShopOnWeb reference apply layers; Razor Pages and minimal APIs encourage vertical slices |
| Django | MTV (model, template, view) maps to data, presentation and request handling; business logic is often added in a `services.py` module because fat models and fat views both age badly |
| FastAPI | Routers (presentation), `Depends` (wiring), service classes, SQLAlchemy models; the "full-stack-fastapi-template" uses this shape |
| Spring Boot | `@RestController`, `@Service`, `@Repository` stereotypes are layers encoded in annotations |
| Android / iOS | MVVM and MVP are layered presentation patterns |

### Variations
- **Three-layer (UI, business, data)** versus **four-layer** with a separate application layer for use cases.
- **MVC, MVP, MVVM** are layering within the presentation layer, not alternatives to layered architecture.
- **Layered with a shared kernel:** a small `Common` project for value types and abstractions, kept deliberately tiny.
- **Vertical slice with layered core:** feature folders at the top, a domain assembly underneath.
- **Backend for Frontend:** a presentation layer split per client type that composes underlying services.

### Pitfalls and anti-patterns
- **Sinkhole** (see above): measure how many endpoints add real logic before inventing layers for them.
- **Fat controller and fat service:** logic piles up in whichever class is nearest. Move rules onto entities and value objects.
- **Circular layer references:** the data layer calling an application service to "reuse a rule". Extract the rule to the domain.
- **Shared DTOs everywhere:** one class serving as API contract, domain model and table, so any change ripples through every layer.
- **Chatty cross-tier calls:** an N-tier split where the web tier calls the data tier 40 times per page. Batch calls or move logic closer to data.
- **Reuse by inheritance across layers:** a base class mixing persistence and validation. Prefer composition (Chapter 4).
- **Stored procedures as a hidden business layer:** logic splits across two places and two deployment mechanisms.

### Layered architecture compared
| Style | Dependency direction | Typical sweet spot | Main cost |
|---|---|---|---|
| Layered | Downward to data | CRUD and simple workflows | Domain coupled to persistence |
| Vertical slice | Within each feature | Feature-oriented teams | Duplication of small bits |
| Hexagonal / clean | Inward to domain | Complex long-lived rules | Ceremony, mapping |
| MVC / MVVM | UI internal | Presentation structure | Not a whole-system style |
| Microkernel | Plugins to core | Extensible products | Contract design |

### Senior interview angles
- "Your layered app has a 2-second page; where do you look?" Chatty calls between layers or tiers, N+1 queries, mapping overhead, missing caching at the right layer.
- "Where does validation belong?" Input shape in presentation, business invariants in the domain, uniqueness and referential rules in the database as well; each layer validates what it owns.
- "Should controllers call repositories directly?" Not when logic is involved; acceptable for pure reads, as a deliberate relaxation.
- "What is the difference between layering and tiering when moving to the cloud?" Layers are code; moving the data layer to a managed database is a tier change with new latency and security properties.
- "How do you stop layer violations?" Architecture tests in CI, project references and `internal` types, code review checklists.

## Key points
- Layers are logical divisions; tiers are physical deployments.
- Typical layers: presentation, application, domain and data access, with dependencies flowing downward.
- Strict layering is simpler to reason about; relaxed layering is more efficient but couples more.
- Cross-cutting concerns need middleware or decorators rather than per-layer duplication.
- Classic layering makes the domain depend on data access; defining interfaces in the domain mitigates this.
- Watch for the sinkhole, anemic domain model and entity leakage anti-patterns.
- Vertical slices organise by feature when changes cut across layers.
- Use architecture tests to keep layer rules from eroding.

## Quiz
Q: What is the difference between a layer and a tier?
- [ ] They are synonyms
- [x] A layer is a logical code division; a tier is a physical deployment unit
- [ ] A tier is a code folder; a layer is a server

Why: Layers separate responsibilities in code, while tiers separate where components run.

Q: What is the architecture sinkhole anti-pattern?
- [ ] A database that runs out of space
- [x] Requests flowing through layers that add no logic
- [ ] A circular reference between two projects

Why: When layers only delegate, they add ceremony and indirection without value.

Q: What weakness of classic layered architecture does clean architecture address?
- [ ] It cannot use databases
- [x] Dependencies point toward data access, so the domain depends on infrastructure
- [ ] It forbids controllers

Why: Clean architecture inverts the dependency so infrastructure depends on the domain.

Q: When is layered architecture a particularly good fit?
- [x] A conventional CRUD or workflow application with a small team
- [ ] A system needing independent scaling of dozens of capabilities
- [ ] A real-time streaming platform with event sourcing

Why: Layered designs are simple and familiar, ideal for modest domains.

Q: Where should the rule "an order cannot exceed the customer's credit" live in a well-layered application?
- [ ] In the controller, so it can return a clear HTTP status
- [x] In the domain, on the entity or a domain service, with the controller translating the resulting exception
- [ ] In a stored procedure only

Why: Business invariants belong in the domain so that every entry point enforces them and presentation stays thin.

Q: What is a pragmatic way to cure the sinkhole anti-pattern for simple queries?
- [ ] Add another layer between the service and repository
- [x] Let read endpoints query projections directly while writes still pass through the domain
- [ ] Return ORM entities from the controller

Why: Selectively relaxing layering for reads removes empty pass-through code without weakening the write-side rules.
