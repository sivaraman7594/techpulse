<!-- part: Principles -->
# Composition over Inheritance
> Build behaviour by assembling small collaborating objects rather than by stacking class hierarchies, because composition is more flexible and less fragile.

## The principle
"Favor object composition over class inheritance" is one of the two central pieces of advice in the Gang of Four book (the other being "program to an interface, not an implementation"). It does not say inheritance is evil. It says that when you are choosing a way to reuse behaviour or vary it, composition should be your default and inheritance the deliberate exception.

- **Inheritance** (is-a): a subclass gets the parent's behaviour and state at compile time and can override it.
- **Composition** (has-a): an object holds references to other objects and delegates work to them. The parts can be swapped at runtime.

```mermaid
classDiagram
    class Animal {
        +move()
    }
    class Dog
    class Bird
    Animal <|-- Dog
    Animal <|-- Bird
```

```mermaid
classDiagram
    class Robot {
        +move()
    }
    class MovementStrategy {
        +move()
    }
    class Walk
    class Fly
    Robot o-- MovementStrategy
    MovementStrategy <|-- Walk
    MovementStrategy <|-- Fly
```

The first diagram bakes behaviour into the hierarchy. The second assigns it to a replaceable part.

**How it flows — class explosion versus composition**

```mermaid
flowchart LR
  REQ["New dimension<br/>urgent and scheduled variants"]:::input --> Q{"Model with<br/>inheritance or composition?"}:::logic
  Q -->|inheritance| INH["Subclass per combination<br/>UrgentEmail, ScheduledSms, UrgentScheduledEmail"]:::warn
  INH --> NM["N x M classes<br/>grows with every dimension"]:::warn
  Q -->|composition| CMP["Separate parts<br/>Channel and Policy objects"]:::step
  CMP --> NP["N + M classes<br/>mix at construction time"]:::data
  NP --> RUN["Notifier(channel, policy)<br/>swap parts at runtime, fake in tests"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each independent axis of variation becomes its own object, so the class count adds up instead of multiplying.

## Problems with inheritance
**Tight coupling to the parent.** A subclass depends on the parent's implementation, not just its interface. This is the fragile base class problem: a change inside the parent, even a correct one, can break subclasses. Joshua Bloch's classic example is an `InstrumentedHashSet` that counts additions by overriding `add` and `addAll`; because `HashSet.addAll` internally calls `add`, items are counted twice.

**How it flows — the fragile base class bug**

```mermaid
flowchart LR
  C["Client<br/>addAll([a, b, c])"]:::input --> IH["InstrumentedHashSet.addAll<br/>count += 3"]:::step
  IH --> SA["super.addAll<br/>HashSet implementation"]:::logic
  SA --> LP["Loop over items<br/>calls this.add(x)"]:::logic
  LP --> OV["Overridden add<br/>count += 1 per item"]:::warn
  OV --> BAD["count is 6, not 3<br/>double counting"]:::warn
  IH -.->|composition fix| FW["Wrap a Set and forward<br/>count only in own methods"]:::data
  FW --> OKK["count is 3<br/>independent of parent internals"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The subclass silently depends on how the parent implements `addAll`; a wrapper that forwards calls depends only on the public interface.

**Class explosion.** Suppose you model notifications with `EmailNotification`, `SmsNotification`, and now want urgent and scheduled variants of each: `UrgentEmail`, `ScheduledSms`, `UrgentScheduledEmail`. Each new dimension multiplies subclasses.

**Static binding.** You choose the behaviour when you write the class. An object cannot change its "type" at runtime.

**Liskov violations.** Subclasses often have to disable inherited behaviour, which breaks substitutability (Chapter 1).

**Single inheritance limits.** In C# and Java a class gets exactly one parent, so you can spend that slot only once. Python has multiple inheritance, but its method resolution order makes diamond hierarchies hard to reason about.

## Composition in action
Instead of inheriting, an object takes the behaviour it needs as a dependency.

```python
class Notifier:
    def __init__(self, channel, priority_policy):
        self._channel = channel
        self._policy = priority_policy

    def notify(self, user, message):
        if self._policy.should_send_now(user):
            self._channel.send(user, message)

notifier = Notifier(EmailChannel(), UrgentPolicy())
```

Two independent dimensions, channel and policy, are separate objects. N channels and M policies need N + M classes rather than N x M. The behaviour can change at runtime by assigning a different policy. In tests you pass a fake channel.

```csharp
public class Notifier
{
    private readonly IChannel _channel;
    private readonly IPolicy _policy;
    public Notifier(IChannel channel, IPolicy policy)
        => (_channel, _policy) = (channel, policy);

    public void Notify(User user, string message)
    {
        if (_policy.ShouldSendNow(user)) _channel.Send(user, message);
    }
}
```

This is the Strategy pattern, and it is the template for many other GoF patterns: decorator, bridge, state, visitor and observer all use composition plus polymorphism to vary behaviour.

## Delegation and mixing in
Composition needs delegation: the outer object forwards calls. Languages help in different ways:

- **C#:** default interface methods, extension methods, and records with `with` expressions; delegation is typically written by hand or generated.
- **Kotlin:** `by` delegation gives class delegation in one line.
- **Python:** duck typing, `Protocol`, `functools.partial`, and `__getattr__` forwarding. Mixins use inheritance but narrowly; keep them stateless.
- **Go and Rust:** no class inheritance at all; struct embedding, traits and interfaces are the reuse tools.

```mermaid
sequenceDiagram
    participant C as Client
    participant N as Notifier
    participant P as Policy
    participant Ch as Channel
    C->>N: notify(user, msg)
    N->>P: should_send_now(user)
    P-->>N: true
    N->>Ch: send(user, msg)
```

## When inheritance is still right
Inheritance remains the better tool when:

- There is a true, stable is-a relationship in the domain, and subclasses honour the parent's contract completely.
- The framework requires it: controllers, UI widgets, test base classes, exception hierarchies.
- The base class is designed for extension (documented hooks, template method) and is not changing often.

**How it flows — choosing between inheritance and composition**

```mermaid
flowchart TD
  S["Need to reuse or vary behaviour"]:::input --> Q1{"True, stable is-a?<br/>subclass honours full contract"}:::logic
  Q1 -->|no| COMP["Use composition<br/>hold a collaborator, delegate"]:::data
  Q1 -->|yes| Q2{"Parent designed for extension<br/>or framework requires it?"}:::logic
  Q2 -->|no| COMP
  Q2 -->|yes| Q3{"Behaviour must change<br/>at runtime or in many combinations?"}:::logic
  Q3 -->|yes| COMP
  Q3 -->|no| INH["Use inheritance<br/>template method, framework base class"]:::step
  COMP --> R["Strategy, decorator, state<br/>pick by intent"]:::output
  INH --> R2["Keep hierarchy shallow<br/>one or two levels"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Composition is the default; inheritance is chosen only when every test on the path says yes.
- Sharing implementation among a small, closed set of types, where a sealed or abstract base keeps it controlled.

Guidelines to keep inheritance safe: prefer abstract base classes or interfaces over concrete parents; keep hierarchies shallow, two levels at most; mark classes `sealed` (C#) or `final` (Java) unless extension is a designed feature; do not override concrete methods carelessly; and never inherit just to reuse code.

A quick test: "Can I say a subclass IS a kind of parent in every context where the parent is used?" If the answer is "mostly" or "it depends", compose.

## Trade-offs of composition
- **More objects and wiring.** You must assemble parts, which is why dependency injection containers and factories exist.
- **Forwarding boilerplate.** Delegating many methods by hand is tedious without language support.
- **Indirection.** Following a call through several collaborators can be harder than reading a parent class.
- **Interface design matters.** Poorly designed collaborator interfaces just recreate coupling.

For small, stable cases, a simple subclass is fine; YAGNI applies (Chapter 2).

## Real-world example
A game has enemies that walk, fly, shoot or heal. A deep hierarchy (`Enemy -> FlyingEnemy -> ShootingFlyingEnemy`) soon needs a flying healer, which fits nowhere. Game engines moved to entity-component systems: an entity is an identifier plus a set of components (Movement, Weapon, Health) that systems process. New enemy types are new combinations of components, configured in data. The same idea shows up in UI frameworks (React favours composition of components over component inheritance), middleware pipelines in ASP.NET Core, and Python decorators.

## Going deeper

### Before and after: Bloch's InstrumentedSet in Python
The chapter mentions the fragile base class problem; this is the runnable version.

```python
# BEFORE: inheritance, and the counter depends on parent internals
class CountingSet(set):
    def __init__(self, *a):
        super().__init__(*a)
        self.added = 0
    def add(self, x):
        self.added += 1
        super().add(x)
    def update(self, *others):
        for o in others:
            self.added += len(o)
        super().update(*others)

s = CountingSet()
s.update([1, 2, 3])
print(s.added)   # 3 in CPython today, because set.update does not call add
                 # but a different version or a Java HashSet would give 6.
                 # The subclass is correct only by accident of the parent's internals.
```

```python
# AFTER: composition and delegation; correct by construction
from collections.abc import MutableSet

class CountingSet(MutableSet):
    def __init__(self):
        self._inner: set = set()
        self.added = 0
    def add(self, x):
        self.added += 1
        self._inner.add(x)
    def discard(self, x): self._inner.discard(x)
    def __contains__(self, x): return x in self._inner
    def __iter__(self): return iter(self._inner)
    def __len__(self): return len(self._inner)

s = CountingSet()
s |= {1, 2, 3}      # MutableSet implements |= via add(), so added == 3 by contract
```

The abstract base class supplies `update`-like operators in terms of the small set of methods you implement. You depend on a documented contract, not on how a concrete parent calls itself.

### Before and after: class explosion in C#
```csharp
// BEFORE: a subclass per combination
public class Report { public virtual string Render() => "..."; }
public class PdfReport : Report { }
public class PdfSignedReport : PdfReport { }
public class PdfSignedWatermarkedReport : PdfSignedReport { }
public class HtmlWatermarkedReport : Report { }

// AFTER: decorators compose features at runtime
public interface IReportRenderer { byte[] Render(Report r); }
public sealed class PdfRenderer : IReportRenderer { public byte[] Render(Report r) => ...; }
public sealed class Signed(IReportRenderer inner, ISigner s) : IReportRenderer
{
    public byte[] Render(Report r) => s.Sign(inner.Render(r));
}
public sealed class Watermarked(IReportRenderer inner, string text) : IReportRenderer
{
    public byte[] Render(Report r) => Stamp(inner.Render(r), text);
}

IReportRenderer renderer = new Watermarked(new Signed(new PdfRenderer(), signer), "DRAFT");
```
The .NET BCL does this with streams: `new GZipStream(new CryptoStream(fileStream, ...), CompressionMode.Compress)`. Each wrapper adds one concern.

### Mixins, protocols and delegation in Python
```python
# Mixin that is safe: stateless, narrow, documented
class JsonMixin:
    def to_json(self) -> str:
        return json.dumps(self.__dict__)

# Delegation with __getattr__: forward what you do not override
class LoggedRepo:
    def __init__(self, inner): self._inner = inner
    def __getattr__(self, name):
        attr = getattr(self._inner, name)
        if callable(attr):
            def wrapper(*a, **k):
                log.info("call %s", name)
                return attr(*a, **k)
            return wrapper
        return attr
```
Keep `__getattr__` forwarding for adapters and proxies; for core domain types, explicit methods are easier to type-check and refactor.

### Real-world usage
| Place | Composition or inheritance |
|---|---|
| ASP.NET Core | Middleware and filters compose; controllers inherit `ControllerBase` (a framework hook) |
| `HttpClient` | `DelegatingHandler` chain: each handler wraps the next |
| Django | Class-based views use mixins (`LoginRequiredMixin`) with MRO ordering that matters; the middleware list is composition |
| FastAPI | `Depends` composes behaviour; no base class for routes |
| Spring | Beans are composed by injection; AOP proxies add transaction and caching behaviour by wrapping |
| Java collections | `Collections.synchronizedList(list)` wraps instead of subclassing |
| React / Unity ECS | Component composition replaces deep hierarchies |

```mermaid
classDiagram
    class IReportRenderer {
        <<interface>>
        +Render(report)
    }
    class PdfRenderer
    class Signed {
        -inner
    }
    class Watermarked {
        -inner
    }
    IReportRenderer <|.. PdfRenderer
    IReportRenderer <|.. Signed
    IReportRenderer <|.. Watermarked
    Signed o-- IReportRenderer
    Watermarked o-- IReportRenderer
```

### Variations
- **Delegation versus forwarding:** in true delegation the inner object can call back to the outer (`self` passes through); plain forwarding loses that. Most DI-based composition is forwarding.
- **Traits and default interface methods** give reuse without a state-carrying parent (Rust traits, C# default interface methods, Scala traits).
- **Template method** is inheritance used deliberately: the base class owns the algorithm and subclasses fill in documented hooks. Prefer it only when the skeleton is stable.
- **Functional composition:** pass functions, combine with `functools.reduce` or LINQ; no objects needed.

### Pitfalls and anti-patterns
- **Inheritance for reuse only:** `class OrderReport(DatabaseHelper)` because it needs `query()`. The right model is a field.
- **Deep hierarchies and "yo-yo" reading:** following `super()` calls through five levels. Limit to two.
- **Call-super requirement:** hooks that must remember to call `super().method()` are fragile; prefer template method with a non-overridable skeleton.
- **Composition without an interface:** holding a concrete collaborator and forwarding everything creates the same coupling as inheritance with more typing.
- **Wrapper stacks with order sensitivity:** `Cache(Retry(Http))` behaves differently from `Retry(Cache(Http))`. Document and test the order, and build it in one place.
- **God component:** an object holding fifteen collaborators is a design smell regardless of the mechanism; it probably needs splitting.

### Comparison of reuse mechanisms
| Mechanism | Binding | Best for | Risk |
|---|---|---|---|
| Inheritance | Compile time | Stable is-a, framework hooks | Fragile base class, coupling |
| Composition + interface | Run time | Swappable collaborators | Wiring, indirection |
| Decorator | Run time | Stackable cross-cutting concerns | Order sensitivity |
| Mixin / trait | Compile time | Small stateless capabilities | MRO surprises, name clashes |
| Plain function parameter | Run time | One-method behaviours | Weak documentation of intent |

### Senior interview angles
- "Show me the fragile base class problem." Use the counting set and explain self-use of overridable methods.
- "Why does Effective Java say design for inheritance or prohibit it?" Overridable methods become part of the public contract.
- "Would you ever choose inheritance?" Yes: exception types, framework base classes, template method with a sealed skeleton; explain the is-a test.
- "How does composition interact with DI?" The container assembles the object graph; decorators are registered with Scrutor in .NET or `@Primary` and wrappers in Spring.
- "What is the difference between Strategy and State?" Same structure; Strategy is chosen by the client, State changes itself.

## Key points
- Composition (has-a) delegates to replaceable parts; inheritance (is-a) fixes behaviour at compile time.
- Inheritance creates tight coupling to a parent's implementation, causing the fragile base class problem.
- Multiple independent variations in a hierarchy cause class explosion; composition adds N + M classes, not N x M.
- Composition allows runtime swapping and easy test doubles.
- Many GoF patterns (strategy, decorator, bridge, state) are composition techniques.
- Use inheritance for true is-a relationships, framework extension points and designed template hooks.
- Keep hierarchies shallow, prefer abstract bases and seal classes not designed for extension.
- Composition costs extra wiring and indirection, so do not apply it dogmatically to trivial cases.

## Quiz
Q: What is the fragile base class problem?
- [ ] Base classes cannot be abstract
- [x] A correct change in a parent class can break its subclasses
- [ ] Parent classes cannot have constructors

Why: Subclasses depend on the parent's implementation details, not just its contract.

Q: A system has 4 channels and 3 priority policies. How many classes does composition need for the variations?
- [ ] 12
- [x] 7
- [ ] 1

Why: Composition requires N + M classes (4 + 3), whereas subclass combinations need N x M.

Q: Which is a good reason to use inheritance?
- [ ] Reusing one helper method from an unrelated class
- [x] A framework requires subclassing and there is a true is-a relationship
- [ ] Avoiding writing an interface

Why: Inheritance suits stable is-a relationships and designed extension points, not code reuse alone.

Q: Which pattern is the most direct example of composition replacing subclassing?
- [ ] Singleton
- [x] Strategy
- [ ] Prototype

Why: Strategy delegates a varying algorithm to a swappable object instead of subclassing the context.

Q: Why is wrapping a collection in a decorator safer than subclassing it to add behaviour?
- [ ] Wrappers are always faster
- [x] The wrapper depends only on the public contract, not on how the parent calls its own methods
- [ ] Subclassing a collection is a compile error

Why: Self-use of overridable methods inside the parent is an implementation detail that subclasses can break.

Q: A Cache decorator wraps a Retry decorator in one build and the reverse in another. What is the risk?
- [ ] None, because decorators are commutative
- [x] Behaviour differs, since the order determines whether retries hit the cache or the network
- [ ] The compiler rejects the second form

Why: Decorator order is semantically meaningful and should be assembled in one tested place.
