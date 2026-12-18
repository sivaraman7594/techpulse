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

## Dependency rule and variants
**Strict layering:** each layer calls only the one below. It is easy to reason about but can force "pass-through" methods that do nothing but delegate.

**Relaxed layering:** a layer may call any layer below. It is more efficient but couples upper layers to lower-level details.

**Closed vs open layers:** a closed layer must be traversed; an open layer can be bypassed. A shared "utilities" layer is commonly open.

**Cross-cutting concerns** such as logging, security, caching and exception handling do not belong to one layer. Handle them with middleware, decorators or aspect-oriented techniques rather than repeating code in each layer.

A well-known weakness of the classic form is that dependencies flow *downwards to the database*. The business layer ends up depending on data access, so the domain model is shaped by persistence, and tests need infrastructure. Chapter 12 shows how clean and hexagonal architecture invert this direction. A cheap improvement within layered designs is to define repository interfaces in the domain layer and implement them in the data layer.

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
    C->>S: "PlaceAsync(customer, items)"
    S->>S: "Order.Create (domain rules)"
    S->>R: "AddAsync(order)"
    R->>DB: "INSERT"
    DB-->>R: "ok"
    S-->>C: "OrderDto"
```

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
