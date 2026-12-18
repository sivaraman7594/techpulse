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
    G->>O: "POST /orders"
    O->>I: "Reserve items"
    I-->>O: "Reserved"
    O->>P: "Charge"
    P-->>O: "Charged"
    O-->>G: "201 Created"
```

Every arrow above can fail independently, and a monolith would have done this with in-process calls inside one transaction.

## Service boundaries: the hard part
Getting boundaries wrong produces a **distributed monolith**: services that must be deployed together, share a database or call each other synchronously in long chains. It has the costs of both styles and the benefits of neither. Warning signs: a change requires coordinated releases; services share a database; circular dependencies; chatty fine-grained calls; one team owning dozens of tiny services.

Use bounded contexts from domain-driven design to find boundaries (Chapter 15). Prefer boundaries around business capabilities, not technical layers (no "database service"). Start coarse; splitting later is easier than merging badly separated services.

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

## Related variations
- **SOA:** earlier, larger services often sharing an enterprise service bus.
- **Macroservices or "right-sized services":** fewer, coarser services, a pragmatic middle.
- **Self-contained systems:** vertical slices with their own UI, logic and data.
- **Serverless functions** as the deployment unit (Chapter 14).

**Real-world example.** A retailer starts with a modular monolith containing Catalog, Ordering and Billing modules. Black Friday load shows that Catalog search needs ten times the capacity. Because Catalog owns its schema and exposes an interface, the team extracts it into its own service backed by a search index, while Ordering and Billing stay together, avoiding a rewrite.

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
