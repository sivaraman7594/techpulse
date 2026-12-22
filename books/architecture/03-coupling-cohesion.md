<!-- part: Principles -->
# Coupling and Cohesion
> Cohesion measures how well the parts of a module belong together; coupling measures how much modules depend on each other, and good design maximises the first while minimising the second.

## Two ideas that explain most design advice
Almost every design principle, from SOLID to bounded contexts, can be restated as "increase cohesion, decrease coupling". The terms come from structured design in the 1970s (Constantine and Yourdon) and remain the most reliable way to judge a design.

- **Cohesion** is internal: do the things inside this module belong together?
- **Coupling** is external: how much does this module need to know about, or change with, other modules?

High cohesion and low coupling make a system easy to understand (you can reason about a piece in isolation), easy to change (a change touches few places) and easy to test (you can substitute neighbours).

```mermaid
flowchart LR
    subgraph Good["High cohesion, low coupling"]
        A1["Billing"] --> A2["Payments API"]
        B1["Catalog"] --> B2["Search API"]
    end
    subgraph Bad["Low cohesion, high coupling"]
        X["Utils"] --> Y["Everything"]
        Y --> X
    end
```

## Cohesion levels
From worst to best:

1. **Coincidental:** unrelated things grouped arbitrarily, such as `Utils` or `Helpers` classes.
2. **Logical:** grouped because they are the same category of action, such as a `Validators` class holding validation for ten unrelated entities.
3. **Temporal:** grouped because they run at the same time, such as an `Initialize()` method doing config, logging and caches.
4. **Procedural:** grouped because they follow a sequence.
5. **Communicational:** operate on the same data.
6. **Functional:** every part contributes to one well-defined task. This is the goal.

A practical test: can you name the module with a specific noun or verb phrase without using "and" or "manager"? `InvoiceNumberGenerator` passes. `DataManagerAndHelper` does not.

```python
# Low cohesion
class Utils:
    def format_date(self, d): ...
    def send_email(self, to, body): ...
    def hash_password(self, p): ...

# High cohesion: each class has a clear purpose
class DateFormatter: ...
class EmailSender: ...
class PasswordHasher: ...
```

## Coupling levels
From tightest to loosest:

1. **Content coupling:** one module reaches into another's internals (modifying private data, reflection hacks).
2. **Common coupling:** modules share global state.
3. **Control coupling:** one passes a flag telling another what to do.
4. **Stamp coupling:** modules share a composite structure but use only part of it.
5. **Data coupling:** modules exchange only the data needed via parameters.
6. **Message coupling:** modules communicate by messages without knowing each other, as with events.

Looser is generally better, but nothing is free. Messaging reduces compile-time coupling and adds operational and debugging complexity.

## Kinds of coupling in distributed systems
Modern architecture adds more dimensions than the classical list:

- **Temporal coupling:** the caller needs the callee to be up now. A synchronous HTTP call has it; a queue does not.
- **Deployment coupling:** services must be released together. Shared databases and shared libraries cause it.
- **Schema or contract coupling:** consumers break when a message or API shape changes.
- **Platform coupling:** dependence on a language, a cloud vendor or a specific library.
- **Afferent and efferent coupling:** the number of modules depending on you (Ca) versus the number you depend on (Ce). Instability is Ce / (Ca + Ce); a stable module with many dependents should be abstract and rarely changed.

```mermaid
sequenceDiagram
    participant O as Order Service
    participant I as Inventory Service
    participant B as Message Bus
    O->>I: Reserve stock (sync, temporal coupling)
    I-->>O: OK
    O->>B: Publish OrderPlaced (async)
    B-->>I: Deliver when ready
```

The top call needs Inventory available at that moment. The bottom publish lets Inventory process later, but the event contract is still a coupling point.

**How it flows — sync call versus event (temporal coupling)**

```mermaid
flowchart LR
  O["Order Service<br/>places order"]:::input --> Q{"Inventory<br/>up right now?"}:::logic
  Q -->|yes, sync call| OK["Stock reserved<br/>reply in same request"]:::data
  Q -->|no| F["Order fails<br/>temporal coupling"]:::warn
  O --> E["Publish OrderPlaced<br/>async event"]:::step
  E --> B["Message bus<br/>stores until consumer is ready"]:::data
  B --> I["Inventory consumer<br/>reserves stock later"]:::step
  I --> D["Reserved<br/>contract coupling remains"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The synchronous path fails whenever Inventory is down; the event path survives the outage but still depends on the shape of the `OrderPlaced` message.

## Techniques to reduce coupling
- **Program to interfaces.** Depend on an abstraction owned by the consumer (dependency inversion).
- **Encapsulate.** Hide fields; expose behaviour, not data. "Tell, don't ask."
- **Law of Demeter.** Talk to immediate collaborators, not to the objects they return: `order.Customer.Address.City` chains reveal structure you now depend on.
- **Use events.** Let the publisher not know its subscribers.
- **Anti-corruption layers.** Translate between your model and an external model so changes do not leak in.
- **Avoid shared mutable state.** Pass data explicitly.

```csharp
// Tight coupling: reaches through the object graph
var city = order.Customer.Address.City;

// Looser: ask the order for what you need
var city = order.ShippingCity();
```

## Techniques to increase cohesion
- **Extract class or method** when a unit does more than one job.
- **Move behaviour to the data it uses.** Feature envy (a method using another class's fields more than its own) means it is in the wrong place.
- **Organise by feature rather than by technical type.** A folder `Orders/` containing controller, service and model is more cohesive than separate `Controllers/`, `Services/` and `Models/` folders spanning all features.
- **Define boundaries around business capabilities,** which is where domain-driven design leads (Chapter 15).

## Trade-offs
Low coupling is not an end in itself. Introducing an interface, event bus or service for every dependency yields a system that is theoretically decoupled but practically impossible to follow. Some coupling is necessary and healthy: modules in the same bounded context may share types freely. The question is whether the coupling crosses a boundary where change rates, teams or deployment differ.

Also, cohesion and coupling pull on each other. Splitting a cohesive class into tiny ones to cut size can increase coupling, as the fragments call each other constantly. If two pieces cannot be understood or changed independently, they probably belong together.

**Real-world example.** An e-commerce monolith had a `ProductService` that handled pricing, stock, search indexing and recommendation emails. A change to promotions broke search. The team separated pricing, inventory and search into modules with explicit interfaces, and made search indexing react to `ProductChanged` events. Cohesion improved because each module had one purpose; coupling dropped because search no longer called into pricing code, only consumed an event.

## Measuring it
Tools can help: static analysis computes afferent/efferent coupling, cyclomatic complexity and cyclic dependencies; architecture tests (ArchUnit for Java, NetArchTest for .NET, import-linter for Python) enforce that, for example, the domain module never references infrastructure. Version-control analysis reveals change coupling: files that repeatedly change together are coupled whether or not the code says so.

## Going deeper

### Before and after: control coupling and stamp coupling
The chapter lists coupling levels; here is how two of the tighter ones look in code and how to loosen them.

```python
# BEFORE: control coupling (flag) plus stamp coupling (whole Customer passed, one field used)
def send(customer, kind):
    if kind == "welcome":
        mail(customer.email, "Welcome!")
    elif kind == "reminder":
        mail(customer.email, "Don't forget your cart")

send(customer, "welcome")      # caller must know the internal switch values
```

```python
# AFTER: data coupling; callers name the intent, functions take only what they need
def send_welcome(email: str) -> None:
    mail(email, "Welcome!")

def send_cart_reminder(email: str) -> None:
    mail(email, "Don't forget your cart")

send_welcome(customer.email)
```

```csharp
// BEFORE: Law of Demeter breach and anemic data access
public decimal ShippingFee(Order order)
{
    var country = order.Customer.Address.Country.Code;    // knows three levels of structure
    return country == "US" ? 5m : 15m;
}

// AFTER: Tell, don't ask. Order exposes behaviour, hides structure
public class Order
{
    public decimal ShippingFee(IShippingPolicy policy) => policy.Fee(Customer.ShippingCountry);
}
public class Customer
{
    public CountryCode ShippingCountry => _address.Country;   // single delegating member
}
```

### Before and after: common coupling and temporal coupling
```python
# BEFORE: common coupling via a module-level global; order of calls matters
settings = {}
def load(): settings["tax"] = 0.2
def price(net): return net * (1 + settings["tax"])   # KeyError if load() was not called first

# AFTER: dependencies explicit, no hidden call order
class PriceCalculator:
    def __init__(self, tax_rate: float):
        self._tax_rate = tax_rate
    def price(self, net: float) -> float:
        return net * (1 + self._tax_rate)
```

This is also **temporal coupling inside a class**: `Init()` must be called before `Run()`. The fix is the same, move required state into the constructor so an object is never half-built. C# `required` members and Python `dataclass` constructors enforce it.

### Coupling across the module boundary: an anti-corruption layer
When you depend on someone else's model, translate at the edge so their naming and quirks do not spread.

```csharp
// Vendor DTO: awkward and unstable
public record VendorRate(string cur_cd, string amt_str, string ts);

// Your model
public record ExchangeRate(Currency Currency, decimal Value, DateTimeOffset At);

// ACL: the only class that knows the vendor shape
public sealed class VendorRateTranslator
{
    public ExchangeRate ToDomain(VendorRate v) =>
        new(Currency.Parse(v.cur_cd), decimal.Parse(v.amt_str, CultureInfo.InvariantCulture),
            DateTimeOffset.Parse(v.ts));
}
```

```mermaid
classDiagram
    class OrderModule {
        +placeOrder()
    }
    class PricingApi {
        <<interface>>
        +quote(sku)
    }
    class PricingModule
    class VendorTranslator {
        +toDomain(dto)
    }
    OrderModule --> PricingApi
    PricingModule ..|> PricingApi
    PricingModule --> VendorTranslator
```
`OrderModule` depends on a small published interface, and the vendor's shape stops at the translator. Package-private or `internal` visibility keeps everything except `PricingApi` unreachable from the outside.

**How it flows — anti-corruption layer**

```mermaid
flowchart LR
  V["Vendor API<br/>cur_cd, amt_str, ts"]:::input --> DTO["VendorRate DTO<br/>awkward, unstable shape"]:::data
  subgraph ACL["Anti-corruption layer"]
    T["VendorRateTranslator<br/>ToDomain(v)"]:::logic
    P["Parse and validate<br/>currency, decimal, timestamp"]:::step
  end
  DTO --> T
  T --> P
  P -->|valid| ER["ExchangeRate<br/>your own clean model"]:::data
  P -->|bad format| ERR["Reject at the edge<br/>log and alert"]:::warn
  ER --> CORE["Domain code<br/>never sees vendor names"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The vendor's shape is converted once at the boundary, so a vendor change touches only the translator.

### Real-world usage
| Concern | Where it appears |
|---|---|
| Feature folders for cohesion | ASP.NET Core Razor Pages and vertical slices (MediatR handlers beside their request); Django apps (one app per bounded concern); Spring Modulith |
| Interface boundary to limit coupling | `ILogger<T>` in `Microsoft.Extensions.Logging`, SLF4J in Java, Python `logging` handlers |
| Law of Demeter | Fluent builders are a deliberate exception: `builder.Services.AddX()` chains return the same object, so Demeter is not violated in spirit |
| Event-based loosening | Django signals, .NET `INotificationHandler<T>`, Spring `ApplicationEventPublisher` |
| Measurement | NDepend and `dotnet-depends`, JDepend and ArchUnit, `import-linter` and `pydeps`, CodeScene change coupling |

A Django warning: signals reduce compile-time coupling but make flow invisible. A model `post_save` receiver that sends email is message coupling with the debugging cost of a hidden side effect.

### Enforcing the boundary with an architecture test
```python
# import-linter contract (pyproject.toml, shown as the equivalent unit test idea)
import ast, pathlib

def test_domain_does_not_import_infrastructure():
    for path in pathlib.Path("app/domain").rglob("*.py"):
        tree = ast.parse(path.read_text())
        for node in ast.walk(tree):
            if isinstance(node, (ast.Import, ast.ImportFrom)):
                module = getattr(node, "module", None) or node.names[0].name
                assert not module.startswith("app.infrastructure"), f"{path}: {module}"
```
```csharp
// NetArchTest
var result = Types.InAssembly(typeof(Order).Assembly)
    .That().ResideInNamespace("Shop.Domain")
    .ShouldNot().HaveDependencyOn("Shop.Infrastructure")
    .GetResult();
Assert.True(result.IsSuccessful);
```

### Variations and metrics
- **Robert Martin's package metrics:** instability I = Ce/(Ca+Ce) and abstractness A. The "main sequence" says stable packages should be abstract, and unstable ones may be concrete. A stable and concrete package (many dependents, no interfaces) is in the "zone of pain".
- **LCOM (lack of cohesion of methods):** counts method groups using disjoint field sets; a high value suggests a class should be split.
- **Connascence** (Meilir Page-Jones) is a finer vocabulary: connascence of name, type, meaning, position, algorithm, execution, timing, identity. Strength, locality and degree tell you what to refactor first: convert strong forms to weaker ones, and keep strong forms close together.

### Pitfalls and anti-patterns
- **Distributed monolith:** services that are separately deployed but chatty, sharing a database or release train. Maximum coupling with minimum benefit.
- **Shared kernel creep:** a "Common" project that every module references becomes the highest-afferent, least-cohesive package.
- **Leaky abstraction as decoupling theatre:** an interface that mirrors one implementation's method names still couples callers to that implementation.
- **Hidden coupling:** reflection, string-keyed lookups, global event buses and shared caches create dependencies the compiler cannot see.
- **God object:** high afferent and efferent coupling in one class, usually named `Manager` or `Service`.

### Related concepts compared
| Concept | Relationship to coupling and cohesion |
|---|---|
| SRP | Cohesion stated at class level |
| DIP | Reduces coupling direction toward concretes |
| Facade | Narrows the surface other modules depend on |
| Mediator | Replaces many-to-many coupling with many-to-one |
| Observer / events | Trades compile-time coupling for contract coupling |
| Bounded context | Cohesion at the domain level |

### Senior interview angles
- "What is the difference between coupling and dependency?" Dependency is the fact; coupling is how strongly and how widely a change propagates.
- "Is low coupling always desirable?" No: show a case where intra-boundary coupling is cheaper than indirection.
- "How would you measure coupling in a legacy system?" Static metrics plus version-control change coupling; the second reveals hidden links.
- "Two services always deploy together. What do you do?" Treat that as evidence of one deployable unit; merge them or re-draw the boundary.
- "Cohesion versus coupling when a class is too big?" Split by reason to change, and then check that the new pieces do not chatter.

## Key points
- Cohesion is how well a module's contents belong together; coupling is how much modules depend on each other.
- Aim for functional cohesion and data or message coupling.
- Names like Utils or Manager usually signal coincidental or logical cohesion.
- Distributed systems add temporal, deployment and contract coupling.
- Reduce coupling with interfaces, encapsulation, the Law of Demeter, events and anti-corruption layers.
- Organising by feature usually increases cohesion more than organising by technical layer.
- Excessive decoupling creates indirection; some coupling inside a boundary is fine.
- Architecture tests and change-coupling analysis make the properties measurable.

## Quiz
Q: Which module name most likely indicates low cohesion?
- [ ] InvoiceNumberGenerator
- [x] CommonHelpers
- [ ] PasswordHasher

Why: Catch-all names usually group unrelated functions, which is coincidental cohesion.

Q: Which is an example of temporal coupling?
- [x] A service that fails if the service it calls synchronously is down
- [ ] Two classes in the same file
- [ ] A function that uses a constant

Why: Temporal coupling means the caller depends on the callee being available at the same moment.

Q: What does the Law of Demeter advise?
- [ ] Use as many global variables as possible
- [x] Talk only to immediate collaborators, not to their internals
- [ ] Always use inheritance for reuse

Why: Chained calls such as a.b.c.d expose structure and create unnecessary coupling.

Q: Why might extracting every method into its own class be harmful?
- [ ] It eliminates all coupling
- [ ] It improves cohesion in every case
- [x] It can increase coupling between the fragments and hurt readability

Why: Pieces that cannot be understood independently belong together.

Q: What problem does an anti-corruption layer solve?
- [ ] It speeds up network calls between services
- [x] It translates an external model so its shape and naming do not spread through your code
- [ ] It encrypts data at rest

Why: Confining the external schema to one translator limits the blast radius of upstream changes.

Q: Two separately deployed services always have to be released together. What does this indicate?
- [ ] Excellent cohesion
- [x] Strong deployment coupling, so they behave as one unit
- [ ] Message coupling

Why: Lock-step releases show the boundary is wrong, producing a distributed monolith.
