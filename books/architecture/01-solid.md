<!-- part: Principles -->
# SOLID Principles
> Five object-oriented design guidelines that keep code easy to change, test and extend without breaking what already works.

## Why SOLID still matters
SOLID is a set of five guidelines popularised by Robert C. Martin. They are not laws, and they are not tied to one language. They describe what happens to a codebase when responsibilities are mixed, abstractions are leaky and dependencies point the wrong way. Decades later they remain the vocabulary teams use in code review, and they underpin many of the patterns you will meet later in this book: strategy, decorator, dependency injection and hexagonal architecture all apply SOLID ideas.

The guidelines work best as diagnostic tools. When a change request ripples through ten files, or a unit test needs a database, one of the five is usually being violated. Treat them as questions to ask, not rules to apply mechanically, because over-applying them produces needless indirection.

```mermaid
flowchart TD
    S["Single Responsibility"] --> O["Open/Closed"]
    O --> L["Liskov Substitution"]
    L --> I["Interface Segregation"]
    I --> D["Dependency Inversion"]
```

## Single Responsibility Principle (SRP)
**Intent:** a module should have one reason to change. "Reason" really means one actor or stakeholder whose needs drive changes, not "does one tiny thing".

**Problem:** a class that calculates invoices, formats them as PDF and emails them changes when finance, design or operations change their minds. Every change risks breaking the other two concerns.

**Fix:** split by axis of change.

```python
class InvoiceCalculator:
    def total(self, invoice): ...

class InvoicePdfRenderer:
    def render(self, invoice) -> bytes: ...

class InvoiceMailer:
    def send(self, invoice, pdf: bytes): ...
```

**When not to:** do not split a cohesive class into dozens of one-method classes. If two pieces always change together, they belong together.

**How it flows — splitting by axis of change (SRP)**

```mermaid
flowchart LR
  F["Finance<br/>changes tax rules"]:::input --> C["InvoiceCalculator<br/>total(invoice)"]:::logic
  D["Design<br/>changes layout"]:::input --> R["InvoicePdfRenderer<br/>render() returns bytes"]:::step
  O["Operations<br/>changes SMTP host"]:::input --> M["InvoiceMailer<br/>send(invoice, pdf)"]:::step
  C --> S["Invoice service<br/>orchestrates the three"]:::data
  R --> S
  M --> S
  S --> OUT["Invoice emailed<br/>one edit per stakeholder"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Each stakeholder's change request lands in exactly one class, so the other two concerns cannot be broken by accident.

## Open/Closed Principle (OCP)
**Intent:** software entities should be open for extension but closed for modification. You add behaviour by adding code, not by editing tested code.

**Problem:** a long `if/else` or `switch` on a type code that grows every time the business adds a discount type, payment method or export format.

**Fix:** introduce an abstraction and let each variant implement it.

```csharp
public interface IDiscount { decimal Apply(decimal price); }

public class SeasonalDiscount : IDiscount
{
    public decimal Apply(decimal price) => price * 0.9m;
}

public class Checkout
{
    private readonly IEnumerable<IDiscount> _discounts;
    public Checkout(IEnumerable<IDiscount> discounts) => _discounts = discounts;
    public decimal Total(decimal price) =>
        _discounts.Aggregate(price, (p, d) => d.Apply(p));
}
```

A new discount is a new class registered in the container; `Checkout` is untouched. The Strategy pattern is the most common vehicle for OCP.

**How it flows — extending without modifying (OCP)**

```mermaid
flowchart LR
  N["New requirement<br/>add a loyalty discount"]:::input --> W["Write new class<br/>LoyaltyDiscount : IDiscount"]:::step
  W --> REG["Register in container<br/>one line"]:::step
  REG --> LST["IEnumerable of IDiscount<br/>injected into Checkout"]:::data
  LST --> CO["Checkout.Total()<br/>Aggregate applies each Apply()"]:::logic
  CO --> P["Final price<br/>Checkout code unchanged"]:::output
  CO -.->|old way| SW["Edit if/else chain<br/>retest everything"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
New behaviour arrives as new code and a registration; the tested `Checkout` class is never edited, whereas the switch-based approach forces edits and retesting.

**Trade-off:** abstractions are a bet on where change will come from. Wait until the second or third variant appears before generalising.

## Liskov Substitution Principle (LSP)
**Intent:** code that works with a base type must keep working when given any subtype. A subtype must honour the contract of its parent: it may not demand stronger preconditions, weaken postconditions or break invariants.

**Classic violation:** a `Square` that inherits from `Rectangle` and couples width and height. Code that sets width to 5 and height to 4 and expects an area of 20 breaks. Another common one is a subclass that throws `NotSupportedException` for an inherited method.

```mermaid
classDiagram
    class Bird {
        +eat()
    }
    class FlyingBird {
        +fly()
    }
    class Sparrow
    class Penguin
    Bird <|-- FlyingBird
    Bird <|-- Penguin
    FlyingBird <|-- Sparrow
```

The diagram shows a repair: instead of putting `fly()` on every bird and having `Penguin` fail, only birds that can fly expose it. LSP violations are usually a sign that inheritance models "is-a" in the dictionary sense but not in the behavioural sense. Chapter 4 covers preferring composition for that reason.

## Interface Segregation Principle (ISP)
**Intent:** clients should not be forced to depend on methods they do not use. Prefer several small, role-specific interfaces over one fat one.

**Problem:** an `IRepository` with `Add`, `Update`, `Delete`, `BulkImport`, `Export` and `Archive` forces a read-only reporting component to depend on, and mock, operations it never calls. Implementations end up with empty or throwing methods.

**Fix:** split by role.

```csharp
public interface IReadRepository<T>  { T? Get(Guid id); IEnumerable<T> All(); }
public interface IWriteRepository<T> { void Add(T item); void Remove(T item); }
```

A consumer asks only for what it needs, which also documents intent. In Python, `typing.Protocol` gives the same benefit with structural typing: define a tiny protocol per consumer.

**Trade-off:** too many micro-interfaces add noise. Segregate along real client needs, not speculative ones.

## Dependency Inversion Principle (DIP)
**Intent:** high-level policy should not depend on low-level detail; both should depend on abstractions. Abstractions should not depend on details; details depend on abstractions.

**Problem:** an `OrderService` that does `new SqlConnection(...)` and calls a payment SDK directly cannot be tested without those systems, and swapping a vendor means rewriting business logic.

**Fix:** the business layer declares the interface it needs; the infrastructure layer implements it. The source-code dependency is inverted relative to the runtime call direction.

```mermaid
flowchart LR
    A["OrderService (high level)"] --> B["IPaymentGateway (abstraction)"]
    C["StripeGateway (low level)"] -.implements.-> B
    D["FakeGateway (tests)"] -.implements.-> B
```

DIP is the principle; dependency injection is a technique that supplies the concrete object at runtime; an IoC container is a tool that automates that technique. They are related but distinct, and interviewers like to test the difference.

**How it flows — inverting the dependency (DIP, DI, container)**

```mermaid
flowchart TD
  subgraph HL["High-level policy"]
    OS["OrderService<br/>checkout(order)"]:::logic
    IP["IPaymentGateway<br/>declared here, owned by the core"]:::data
  end
  subgraph LL["Low-level detail"]
    ST["StripeGateway<br/>calls vendor SDK"]:::step
    FK["FakeGateway<br/>records calls for tests"]:::step
  end
  CT["IoC container<br/>maps interface to class at startup"]:::input
  OS -->|compile-time dependency| IP
  ST -.->|implements| IP
  FK -.->|implements| IP
  CT -->|injects via constructor| OS
  OS -->|runtime call| ST
  ST --> RES["PaymentResult<br/>returned to OrderService"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Source code points from detail to abstraction (principle), the container supplies the concrete object (injection), and at runtime the call still reaches Stripe.

```python
class OrderService:
    def __init__(self, gateway):          # any object with charge()
        self._gateway = gateway

    def checkout(self, order):
        self._gateway.charge(order.total)
```

## Using SOLID in practice
- **Refactor towards it, do not design for it up front.** Start simple, then apply a principle when a change hurts.
- **Look for smells.** Shotgun surgery suggests SRP problems; type-switch statements suggest OCP; `NotImplemented` overrides suggest LSP; mocks with many unused members suggest ISP; `new` inside business logic suggests DIP.
- **Balance with simplicity.** Chapter 2 discusses KISS and YAGNI, which push back against speculative abstraction.
- **Scale it up.** The same ideas apply to services and modules: a microservice with one reason to change, a plugin model that is open for extension, and a domain core that does not depend on infrastructure.

A real-world example is a notification system. Initially it sends email only. When SMS arrives, a team following OCP and DIP introduces an `INotifier` abstraction and registers implementations. When push notifications arrive, they add a class and a registration line. Testing uses a fake notifier. The ordering code never learns which channels exist.

## Going deeper

### Before and after: SRP and DIP together in Python
The chapter showed the split; here is the whole journey on one class, because in real code SRP and DIP violations travel together.

```python
# BEFORE: one class, three reasons to change, untestable without SMTP and a database
import smtplib, sqlite3

class InvoiceService:
    def process(self, invoice_id: int) -> None:
        db = sqlite3.connect("shop.db")
        rows = db.execute("SELECT qty, unit_price FROM lines WHERE invoice_id=?", (invoice_id,)).fetchall()
        total = sum(q * p for q, p in rows)           # finance rule
        pdf = f"INVOICE {invoice_id}: {total:.2f}".encode()   # design rule
        with smtplib.SMTP("mail.internal") as s:       # operations rule
            s.sendmail("billing@x.io", "cust@x.io", pdf)
```

```python
# AFTER: each class has one axis of change; the service depends on abstractions
from typing import Protocol

class LineSource(Protocol):
    def lines(self, invoice_id: int) -> list[tuple[int, float]]: ...
class Renderer(Protocol):
    def render(self, invoice_id: int, total: float) -> bytes: ...
class Mailer(Protocol):
    def send(self, to: str, body: bytes) -> None: ...

class InvoiceService:
    def __init__(self, source: LineSource, renderer: Renderer, mailer: Mailer):
        self._source, self._renderer, self._mailer = source, renderer, mailer

    def process(self, invoice_id: int, to: str) -> None:
        total = sum(q * p for q, p in self._source.lines(invoice_id))
        self._mailer.send(to, self._renderer.render(invoice_id, total))

# Test: no network, no disk
class FakeMailer:
    def __init__(self): self.sent = []
    def send(self, to, body): self.sent.append((to, body))
```

The `Protocol` classes are owned by the high-level module, which is exactly what DIP asks for. Note that `process` is still a few lines; SRP did not turn it into an orchestra.

### Before and after: OCP in C# with a switch
```csharp
// BEFORE: every new shipping option edits tested code
public decimal ShippingCost(Order o) => o.Method switch
{
    "standard" => 4.99m,
    "express"  => 12.99m,
    "pickup"   => 0m,
    _ => throw new ArgumentException(o.Method)
};

// AFTER: one class per variant, discovered by the container
public interface IShippingRule { string Method { get; } decimal Cost(Order o); }
public sealed class ExpressShipping : IShippingRule
{
    public string Method => "express";
    public decimal Cost(Order o) => o.Weight > 5 ? 19.99m : 12.99m;
}

public sealed class ShippingCalculator(IEnumerable<IShippingRule> rules)
{
    private readonly Dictionary<string, IShippingRule> _byMethod =
        rules.ToDictionary(r => r.Method);
    public decimal Cost(Order o) => _byMethod.TryGetValue(o.Method, out var r)
        ? r.Cost(o) : throw new ArgumentException(o.Method);
}
// Program.cs: builder.Services.AddSingleton<IShippingRule, ExpressShipping>();
```

### Before and after: LSP and ISP
```python
# BEFORE (LSP): ReadOnlyStore breaks callers that trust Store.save
class Store:
    def save(self, key, value): self._data[key] = value
class ReadOnlyStore(Store):
    def save(self, key, value): raise PermissionError("read only")  # surprise!

# AFTER: model the capability, not the taxonomy
class Reader(Protocol):
    def get(self, key): ...
class Writer(Protocol):
    def save(self, key, value): ...
class ReportJob:
    def __init__(self, store: Reader): ...        # cannot even attempt a write
```

```csharp
// BEFORE (ISP): a logger sink forced to implement what it cannot do
public interface IFileOps { void Read(); void Write(); void Seek(long p); }
public class NetworkStream : IFileOps { public void Seek(long p) => throw new NotSupportedException(); /*...*/ }

// AFTER: compose capabilities, as System.IO does with CanSeek and separate abstractions
public interface IReadable { void Read(); }
public interface IWritable { void Write(); }
public interface ISeekable { void Seek(long p); }
```
Interestingly, the .NET `Stream` class itself is a famous ISP/LSP compromise: it is one fat base class with `CanRead`, `CanWrite` and `CanSeek` flags, and `NotSupportedException` for the rest. It is a pragmatic trade-off made in 2002, not a model to copy.

### Where SOLID lives in real frameworks
| Principle | Where you see it |
|---|---|
| SRP | ASP.NET Core separates routing, model binding, filters and result execution; Django splits models, views, forms and templates |
| OCP | Middleware pipeline in ASP.NET Core; Django middleware and signals; Spring `HandlerInterceptor` and `@Bean` overrides; FastAPI `Depends` |
| LSP | `IEnumerable<T>` consumers accept any sequence; Java `List` implementations (with `Collections.unmodifiableList` as a known contract bend) |
| ISP | `IReadOnlyList<T>` versus `IList<T>`; Python `collections.abc` (`Iterable`, `Sized`, `Container`) |
| DIP | The built-in ASP.NET Core container, Spring IoC, FastAPI `Depends`, Django settings-driven backends such as `EMAIL_BACKEND` and `DEFAULT_FILE_STORAGE` |

FastAPI makes DIP concrete: a route declares `repo: OrderRepo = Depends(get_repo)`, and tests replace it with `app.dependency_overrides[get_repo] = fake_repo`, with no patching of imports.

```mermaid
sequenceDiagram
    participant C as Controller
    participant S as OrderService
    participant G as IPaymentGateway
    participant X as StripeGateway
    C->>S: Checkout(order)
    S->>G: Charge(total)
    G-->>X: dispatch to implementation
    X-->>S: PaymentResult
    S-->>C: Confirmation
```

### Variations
- **OCP by composition:** decorators (retry, logging, caching) wrap an interface without touching it; ASP.NET Core `DelegatingHandler` for `HttpClient` is the same idea.
- **OCP by data:** a rules table or configuration can be "open" without code at all. Sometimes a dictionary lookup beats a class hierarchy.
- **Functional DIP:** pass a function (`Callable[[Order], None]`, `Func<Order, Task>`) instead of an interface when the abstraction has one method.
- **SRP at module level:** the "actor" definition scales up to a package or service that answers to one team.

### Pitfalls and anti-patterns
- **Interface-per-class:** an `IFooService` with exactly one implementation and no test seam is noise. Add an interface at a real boundary (I/O, vendor, variation point), not everywhere.
- **Class explosion:** SRP read as "one method per class" produces a call graph nobody can follow. If two classes always change together, merge them.
- **Leaky inversion:** declaring `IRepository` in the infrastructure project defeats DIP, because the domain still references infrastructure. The interface must live with its consumer.
- **LSP by documentation:** "do not call `Save` on the read-only variant" in a comment is a violation, not a fix.
- **Service locator:** resolving dependencies from a global container inside methods looks like DIP but hides dependencies and breaks tests.
- **Speculative OCP:** a strategy interface with a single strategy pays the indirection cost with no benefit.

### Related principles and patterns
| Idea | Relation to SOLID | Difference |
|---|---|---|
| Strategy | Main vehicle for OCP | A pattern with one structure; OCP is the goal |
| Decorator | OCP plus SRP | Adds behaviour around, instead of choosing between |
| Dependency injection | Implements DIP | Technique for wiring, not a design rule |
| Service locator | Superficially DIP | Hides dependencies; usually an anti-pattern |
| Hexagonal architecture | DIP at system scale | Ports owned by the core, adapters outside |

### Senior interview angles
- "Give me an example where following SRP made the code worse." Expect to discuss over-splitting and shotgun surgery across tiny classes.
- "Is `Stream` in .NET a violation of ISP or LSP?" A strong answer names the capability flags and explains the historical trade-off.
- "How do you spot an LSP violation in a code review?" Look for overrides that throw, that return null where the base promises a value, or that tighten argument checks. Contract tests that run the same suite against every implementation catch them automatically.
- "DIP versus DI versus IoC container?" Principle, technique, tool. Add that you can practise DIP with plain constructor parameters and no container at all.
- "How do you decide when to introduce an abstraction?" The second concrete case, or a hard boundary such as a network call, is the trigger; link it to YAGNI.

## Key points
- SRP means one reason to change, tied to one stakeholder, not "one method".
- OCP lets you add behaviour by adding code; polymorphism and strategies are the usual tools.
- LSP requires subtypes to honour the parent contract; throwing for inherited methods is a red flag.
- ISP favours small role-based interfaces so clients depend only on what they use.
- DIP makes both high-level and low-level code depend on abstractions owned by the high-level side.
- Dependency injection is a technique to achieve DIP, not the principle itself.
- Apply SOLID in response to real pain; premature abstraction is its own cost.

## Quiz
Q: What does the Single Responsibility Principle actually say?
- [ ] A class must have exactly one method
- [x] A module should have only one reason to change
- [ ] A class must never call another class

Why: SRP is about cohesion around a single axis of change, usually one stakeholder.

Q: A subclass overrides an inherited method to throw NotSupportedException. Which principle is most likely violated?
- [ ] Open/Closed
- [x] Liskov Substitution
- [ ] Dependency Inversion

Why: Callers of the base type cannot safely substitute this subtype, which breaks LSP.

Q: What is the relationship between DIP and dependency injection?
- [ ] They are two names for the same thing
- [ ] Dependency injection is a principle and DIP is a container
- [x] DIP is a principle; dependency injection is a technique that helps achieve it

Why: DIP describes the direction of dependencies, while injection supplies concrete objects at runtime.

Q: A growing switch statement on payment type is edited for every new method. Which principle suggests a remedy?
- [x] Open/Closed, using an abstraction with one implementation per type
- [ ] Interface Segregation, by merging all interfaces
- [ ] Single Responsibility, by moving the switch into a longer method

Why: OCP replaces the modification-prone switch with polymorphic extension points.

Q: Where should the IOrderRepository interface be declared to satisfy DIP?
- [ ] In the infrastructure project next to its SQL implementation
- [x] In the domain or application project that consumes it
- [ ] In a shared Common project referenced by everyone

Why: The high-level module must own the abstraction, otherwise it still compiles against low-level code.

Q: Which practice reliably detects LSP violations across several implementations of one interface?
- [ ] Making every method virtual
- [x] Running one shared contract test suite against every implementation
- [ ] Adding XML comments to the interface

Why: A contract suite proves each subtype honours the same preconditions, postconditions and invariants.
