<!-- part: Architecture Styles -->
# Monolith, Modular Monolith and Microservices
> The deployment-unit decision, one process or many, shapes team autonomy, operational cost and failure modes more than almost any other choice.

## The spectrum
Architectural style is distinct from deployment shape. You can write a well-structured system that deploys as a single unit, or a tangle of services that must be deployed together. The three common options sit on a spectrum:

- **Monolith:** one deployable unit, typically one codebase and one database.
- **Modular monolith:** one deployable unit with strict internal module boundaries.
- **Microservices:** many independently deployable services, each owning its data and organised around a business capability.

```mermaid
flowchart LR
    A["Big ball of mud monolith"] --> B["Layered monolith"]
    B --> C["Modular monolith"]
    C --> D["Services (SOA-style)"]
    D --> E["Microservices"]
```

Increasing distribution buys independence at the price of complexity. The wise question is not "which is modern?" but "what problem are we solving, and is distribution the cheapest way to solve it?"

## Monolith
**Structure:** all functionality compiled and deployed together.

**Strengths:** simple to develop, test and debug (one IDE, one debugger); in-process calls are fast and reliable; transactions are ACID across the whole database; one deployment pipeline; low operational overhead; refactoring across modules is a compiler-checked operation.

**Weaknesses:** the whole app scales as one unit; a defect or memory leak anywhere can take everything down; builds and test suites grow slowly; large teams collide in one codebase; technology choices are uniform; deployment of a small fix means deploying everything. Without discipline, boundaries erode into a **big ball of mud**.

Note that a monolith is not an insult. Many highly successful products run as monoliths for years.

## Modular monolith
**Intent:** keep the operational simplicity of one deployable unit while enforcing the boundaries that microservices enforce physically.

**Structure:** the application is divided into modules aligned to business capabilities (Ordering, Catalog, Billing, Shipping). Each module:
- exposes a small public API (interface, facade or events) and hides its internals;
- owns its data: its own tables or schema, with no cross-module joins or foreign keys;
- talks to others only through the public API or in-process events;
- may use a different internal architecture (clean in the core, CRUD at the edges).

```mermaid
flowchart TD
    subgraph Host["One deployable process"]
        O["Ordering module"]
        C["Catalog module"]
        B["Billing module"]
        O -- "public API" --> C
        O -- "domain events" --> B
    end
    O --> OD[("orders schema")]
    C --> CD[("catalog schema")]
    B --> BD[("billing schema")]
```

```csharp
// Billing module's public surface; everything else is internal
public interface IBillingModule
{
    Task<InvoiceId> CreateInvoiceAsync(OrderId order, decimal total);
}
internal class BillingModule : IBillingModule { /* ... */ }
```

Enforce boundaries with separate projects and `internal` visibility, architecture tests, and separate database schemas with distinct credentials. Because modules already communicate via explicit contracts, a module can later be extracted into a service with limited pain. Many teams now treat the modular monolith as the sensible default, and several well-known companies have publicly moved some microservices back into consolidated deployments after finding the distribution costs outweighed the benefits.

**Weaknesses:** it still scales and deploys as one unit; discipline is needed because the compiler cannot stop someone reaching across modules unless you configure it to.

## Microservices
**Intent:** build an application as a suite of small services, each running in its own process, communicating over lightweight protocols, independently deployable and organised around business capabilities (Lewis and Fowler).

**Characteristics:** independent deployment; each service owns its data; decentralised governance and technology choice; automation (CI/CD, infrastructure as code); design for failure; small teams owning services end to end ("you build it, you run it").

**Strengths:**
- Independent scaling of hot services.
- Independent deployment and release cadence per team.
- Fault isolation if designed with resilience (Chapter 19).
- Technology heterogeneity where it helps.
- Scales an organisation: autonomous teams (Conway's Law works in your favour).

**Costs (often underestimated):**
- **Distributed system complexity:** network failures, latency, partial failure, retries and idempotency.
- **Data consistency:** no cross-service ACID transactions; sagas and eventual consistency (Chapter 18).
- **Operational burden:** service discovery, API gateways, container orchestration, observability (Chapter 24), many pipelines.
- **Testing:** integration and contract testing across services.
- **Versioning:** API and schema evolution across consumers.
- **Cognitive load:** understanding end-to-end flows spanning many repositories.

```mermaid
sequenceDiagram
    participant G as API Gateway
    participant O as Orders Service
    participant I as Inventory Service
    participant P as Payments Service
    G->>O: POST /orders
    O->>I: Reserve items
    I-->>O: Reserved
    O->>P: Charge
    P-->>O: Charged
    O-->>G: 201 Created
```

Every arrow above can fail independently, and a monolith would have done this with in-process calls inside one transaction.

**How it flows — what a distributed call can do wrong**

```mermaid
flowchart LR
  G["API Gateway<br/>POST /orders"]:::input --> O["Orders Service<br/>starts the flow"]:::step
  O -->|sync call, timeout 2s| I["Inventory Service<br/>reserve items"]:::step
  I -->|ok| P["Payments Service<br/>charge card"]:::step
  I -->|timeout or 503| RT{"Retry budget left?"}:::logic
  RT -->|yes, backoff| I
  RT -->|no| F["Fail the order<br/>return 503 to client"]:::warn
  P -->|charged| OK["201 Created<br/>order persisted"]:::output
  P -->|failed after stock reserved| CMP["Compensate<br/>release stock, no ACID rollback"]:::warn
  O --> DB[("Orders database<br/>each service owns its data")]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Network calls bring timeouts, retries and partial failure, and without a shared transaction a late failure must be undone by compensating actions.

## Service boundaries: the hard part
Getting boundaries wrong produces a **distributed monolith**: services that must be deployed together, share a database or call each other synchronously in long chains. It has the costs of both styles and the benefits of neither. Warning signs: a change requires coordinated releases; services share a database; circular dependencies; chatty fine-grained calls; one team owning dozens of tiny services.

Use bounded contexts from domain-driven design to find boundaries (Chapter 15). Prefer boundaries around business capabilities, not technical layers (no "database service"). Start coarse; splitting later is easier than merging badly separated services.

**How it flows — deciding on a deployment shape**

```mermaid
flowchart TD
  S["New system or growth pain"]:::input --> Q1{"Domain boundaries<br/>well understood?"}:::logic
  Q1 -->|no| MM["Modular monolith<br/>learn the domain first"]:::data
  Q1 -->|yes| Q2{"Many autonomous teams<br/>or very different scaling needs?"}:::logic
  Q2 -->|no| MM
  Q2 -->|yes| Q3{"CI/CD, observability<br/>and platform team in place?"}:::logic
  Q3 -->|no| MM
  Q3 -->|yes| MS["Extract microservices<br/>one bounded context at a time"]:::step
  MM --> EV["Evidence appears<br/>module needs own scaling or releases"]:::input
  EV --> MS
  MS --> DM{"Services deploy together<br/>or share a database?"}:::logic
  DM -->|yes| BAD["Distributed monolith<br/>redraw boundaries or merge"]:::warn
  DM -->|no| GOOD["Independent services<br/>owning their data"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Distribution is justified only when clear boundaries, organisational need and operational maturity are all present; even then, check that the result is truly independent.

## Decision guide
| Factor | Favours monolith or modular monolith | Favours microservices |
|---|---|---|
| Team size | Under about 20-30 developers | Many autonomous teams |
| Domain clarity | Still being discovered | Stable, well-understood boundaries |
| Scaling needs | Uniform | Very different per capability |
| Operational maturity | Limited | Strong DevOps, platform team |
| Release cadence | Shared is fine | Teams need independent releases |
| Consistency needs | Strong transactions | Eventual consistency acceptable |

A widely used approach is **monolith first**: build a modular monolith, learn the domain, then extract services where there is clear evidence, such as one module needing independent scaling or a separate team needing release independence. The **strangler fig** pattern supports migration: route traffic through a façade, replace one capability at a time by a new service, and retire the old code gradually. Extraction candidates are modules with few outgoing dependencies, distinct scaling profiles or high change rates.

**How it flows — strangler fig migration**

```mermaid
flowchart LR
  C["Clients<br/>unchanged URLs"]:::input --> F["Facade or gateway<br/>routes by path"]:::logic
  F -->|/billing/*| NS["New Billing service<br/>extracted capability"]:::step
  F -->|everything else| MON["Existing monolith<br/>shrinking over time"]:::step
  NS --> ND[("Billing database<br/>data migrated")]:::data
  MON --> MD[("Monolith database")]:::data
  NS --> V{"Metrics and errors<br/>as good as before?"}:::logic
  V -->|yes| RET["Delete old billing code<br/>repeat for next module"]:::output
  V -->|no| RB["Route traffic back<br/>to the monolith"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
One capability at a time moves behind the facade, with an easy rollback route, until the monolith can be retired or left as a small core.

## Related variations
- **SOA:** earlier, larger services often sharing an enterprise service bus.
- **Macroservices or "right-sized services":** fewer, coarser services, a pragmatic middle.
- **Self-contained systems:** vertical slices with their own UI, logic and data.
- **Serverless functions** as the deployment unit (Chapter 14).

**Real-world example.** A retailer starts with a modular monolith containing Catalog, Ordering and Billing modules. Black Friday load shows that Catalog search needs ten times the capacity. Because Catalog owns its schema and exposes an interface, the team extracts it into its own service backed by a search index, while Ordering and Billing stay together, avoiding a rewrite.

## Going deeper

### Before and after: a leaky "module" becomes a real one
Modules usually fail at the data boundary. This is the typical starting point.

```csharp
// BEFORE: Ordering reaches into Catalog's tables and types; extraction would be a rewrite
public class OrderService(ShopDbContext db)
{
    public async Task<decimal> Total(Guid orderId)
    {
        var lines = await db.OrderLines.Where(l => l.OrderId == orderId).ToListAsync();
        return lines.Sum(l => l.Qty * db.Products.First(p => p.Id == l.ProductId).Price);  // joins Catalog data
    }
}
```
```csharp
// AFTER: Ordering asks Catalog through its published interface and stores a price snapshot
// Catalog.Contracts project (the only thing other modules may reference)
public interface ICatalogModule
{
    Task<IReadOnlyDictionary<Sku, Money>> GetPricesAsync(IEnumerable<Sku> skus, CancellationToken ct);
}

// Ordering module
internal class OrderService(ICatalogModule catalog, OrderingDbContext db)
{
    public async Task<Order> Place(PlaceOrder cmd, CancellationToken ct)
    {
        var prices = await catalog.GetPricesAsync(cmd.Lines.Select(l => l.Sku), ct);
        var order = Order.Create(cmd.CustomerId, cmd.Lines, prices);      // price copied into the order line
        db.Orders.Add(order);
        await db.SaveChangesAsync(ct);
        return order;
    }
}
```
Because Ordering owns `OrderLine.UnitPrice`, a later extraction of Catalog into a service only changes the implementation behind `ICatalogModule` from an in-process class to an HTTP or gRPC client.

```python
# Python version: one package per module, a public __init__ API, tests that forbid deep imports
# shop/catalog/__init__.py
from .api import get_prices          # the module's only public name
# shop/catalog/_internal/...          # leading underscore = private

# import-linter contract (pyproject.toml)
# [tool.importlinter.contracts.independence]
# type = "forbidden"
# source_modules = ["shop.ordering"]
# forbidden_modules = ["shop.catalog._internal", "shop.catalog.models"]
```

### Replacing a call with an event: monolith to loosely coupled modules
```python
# BEFORE: synchronous call chain inside one transaction; billing failure blocks ordering
def place_order(cmd):
    with transaction.atomic():
        order = Order.objects.create(...)
        billing.create_invoice(order)       # direct call into another module
        notifications.send_confirmation(order)

# AFTER: ordering raises an event; modules react (in-process today, a broker tomorrow)
def place_order(cmd, bus):
    with transaction.atomic():
        order = Order.objects.create(...)
        bus.publish(OrderPlaced(order.id, order.total))      # outbox row written in same transaction
# billing subscribes to OrderPlaced; notifications subscribes to OrderPlaced
```
Writing the event to an outbox table in the same transaction (Chapter 18) lets the delivery later move from in-process to a message broker without losing events.

### Strangler fig in practice: a routing facade
```csharp
// YARP reverse proxy: send /catalog/* to the new service, everything else to the monolith
builder.Services.AddReverseProxy().LoadFromMemory(
    routes: new[]
    {
        new RouteConfig { RouteId = "catalog", ClusterId = "catalogSvc", Match = new() { Path = "/catalog/{**rest}" } },
        new RouteConfig { RouteId = "legacy",  ClusterId = "monolith",   Match = new() { Path = "/{**rest}" }, Order = 100 },
    },
    clusters: new[]
    {
        new ClusterConfig { ClusterId = "catalogSvc", Destinations = new Dictionary<string, DestinationConfig> { ["d1"] = new() { Address = "http://catalog:8080" } } },
        new ClusterConfig { ClusterId = "monolith",   Destinations = new Dictionary<string, DestinationConfig> { ["d1"] = new() { Address = "http://legacy:8080" } } },
    });
```
Migration steps for each extracted capability: build behind the facade; shadow traffic and compare results; shift a percentage of calls; move data ownership (dual-write or change-data-capture, then cut over); delete the old code. The last step is the one teams skip, leaving two implementations forever.

```mermaid
sequenceDiagram
    participant U as User
    participant F as Routing facade
    participant M as Monolith
    participant C as Catalog service
    U->>F: GET /catalog/items
    F->>C: route to new service
    C-->>F: items
    F-->>U: items
    U->>F: POST /orders
    F->>M: route to monolith
    M-->>F: 201
    F-->>U: 201
```

### Real-world usage
| Pattern | Examples |
|---|---|
| Modular monolith | Shopify's large Rails monolith organised in components; Spring Modulith; .NET solutions with module projects (Ardalis and Milan Jovanovic modular monolith templates); Django "apps" with strict import rules |
| Microservices | Netflix, Amazon and Uber popularised them; .NET Aspire, Dapr, Kubernetes and service meshes provide the plumbing |
| Strangler fig | Azure and AWS migration guides; YARP, Envoy, NGINX or API gateways as the routing facade |
| Consolidation | Public engineering write-ups of teams merging microservices back (for instance Amazon Prime Video's monitoring service, and Segment's move back from per-destination services) |
| Service templates | Backstage, `dotnet new` templates and cookiecutter, which reduce the cost of each new service |

### Variations
- **Shared database per module (schemas) versus per service:** schemas in one database with separate credentials are an excellent halfway house.
- **Mono-repo with multiple deployables:** a single repository shipping several services keeps atomic refactors while still deploying independently.
- **Cell-based architecture:** replicate a full stack per region or tenant group to limit blast radius.
- **Backend for frontend and API gateway:** composition and edge concerns in a layer, not in every service.
- **Orchestration versus choreography:** one service coordinating (workflow) versus services reacting to events (Chapter 18).

### Pitfalls and anti-patterns
- **Nano-services:** a service per entity or per function; network hops exceed useful work.
- **Shared database:** two services writing the same tables. Schema changes now need a joint release.
- **Synchronous call chains:** A calls B calls C calls D. Availability multiplies: four services at 99.9 percent give about 99.6 percent end to end, and latency adds up.
- **Shared domain library:** a `Company.Models` NuGet or PyPI package forces lock-step upgrades.
- **Premature microservices:** splitting before the domain is understood produces boundaries that are wrong and expensive to move.
- **Resume-driven design:** choosing Kubernetes and a service mesh for a team of five.
- **No ownership:** services without a named team become orphaned and rot.
- **Leaky module boundaries:** cross-module foreign keys and joins, which block both clean evolution and extraction.

### Comparison of deployment shapes
| Aspect | Monolith | Modular monolith | Microservices |
|---|---|---|---|
| Deploy units | 1 | 1 | Many |
| Boundary enforcement | Convention | Compiler and tests | Network |
| Data | Shared | Module-owned schemas | Service-owned stores |
| Transactions | ACID | ACID (within a module, or across if allowed) | Sagas, eventual |
| Failure isolation | Low | Low | High if designed |
| Latency between parts | Nanoseconds | Nanoseconds | Milliseconds |
| Team scaling | Poor beyond ~30 | Good to ~100 | Excellent |
| Ops cost | Lowest | Low | Highest |
| Refactoring across parts | Easy | Easy | Hard (contract versioning) |

### Senior interview angles
- "Your team of eight wants microservices. What do you ask?" Which concrete problem (scaling, release independence, team autonomy) and whether a modular monolith solves it more cheaply.
- "How do you split the data?" Identify aggregates, give each module sole write access, replace joins with API calls or replicated read models, and snapshot values (such as prices) that must not change retroactively.
- "What breaks first when you move from monolith to services?" Transactions, debugging (needs distributed tracing), and local development; mention contract testing and observability.
- "Explain Conway's Law and the inverse Conway manoeuvre." System structure mirrors communication structure; shape teams to the desired architecture.
- "How do you calculate availability for a chain of synchronous calls?" Multiply the availabilities; use async messaging, caching and fallbacks to break the chain.
- "How would you migrate a legacy monolith?" Strangler fig behind a gateway, extract the module with clearest boundaries and distinct scaling, keep a rollback path, and delete the old code.

## Key points
- Deployment unit and internal structure are separate decisions.
- A modular monolith gives enforced boundaries without distributed-system costs and is a strong default.
- Microservices buy team autonomy and independent scaling but cost operational and consistency complexity.
- A distributed monolith combines the downsides of both styles and results from poor boundaries or shared databases.
- Use bounded contexts and business capabilities to place boundaries; start coarse.
- Each service or module should own its data; no cross-boundary table access.
- Evolve by monolith first and strangler fig extraction when evidence appears.

## Quiz
Q: What defines a modular monolith?
- [ ] Many services each with their own deployment
- [x] One deployable unit with enforced module boundaries and module-owned data
- [ ] A monolith with a shared utilities folder

Why: It brings the discipline of service boundaries without the cost of distribution.

Q: What is a distributed monolith?
- [ ] A monolith deployed on several servers behind a load balancer
- [x] Services that are tightly coupled and must change or deploy together
- [ ] A microservice with many instances

Why: Poorly drawn boundaries produce services with all the costs of distribution and none of the independence.

Q: Which migration approach incrementally replaces a legacy system?
- [ ] Big bang rewrite
- [ ] Lift and shift
- [x] Strangler fig

Why: Traffic is gradually rerouted to new components until the old system can be retired.

Q: Which is a clear cost of microservices compared to a monolith?
- [x] Giving up simple cross-service ACID transactions
- [ ] Inability to scale parts independently
- [ ] Forced use of a single programming language

Why: Each service owns its data, so cross-service consistency needs sagas or eventual consistency.

Q: Four services in a synchronous call chain each have 99.9 percent availability. What is the approximate end-to-end availability?
- [ ] 99.9 percent
- [x] About 99.6 percent
- [ ] 100 percent, because failures are independent

Why: Availabilities multiply along a synchronous chain, so 0.999 to the power of four is roughly 0.996.

Q: In a modular monolith, why should the Ordering module store a price snapshot instead of joining to Catalog's tables?
- [ ] Joins are not supported in a single database
- [x] It preserves module data ownership and keeps later extraction cheap, while also fixing the historical price
- [ ] Snapshots are required by the compiler

Why: Cross-module joins couple schemas and block extraction, and an order must keep the price agreed at purchase time.
