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
