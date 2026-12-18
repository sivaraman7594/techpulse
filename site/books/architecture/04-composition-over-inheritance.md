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

## Problems with inheritance
**Tight coupling to the parent.** A subclass depends on the parent's implementation, not just its interface. This is the fragile base class problem: a change inside the parent, even a correct one, can break subclasses. Joshua Bloch's classic example is an `InstrumentedHashSet` that counts additions by overriding `add` and `addAll`; because `HashSet.addAll` internally calls `add`, items are counted twice.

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
    C->>N: "notify(user, msg)"
    N->>P: "should_send_now(user)"
    P-->>N: "true"
    N->>Ch: "send(user, msg)"
```

## When inheritance is still right
Inheritance remains the better tool when:

- There is a true, stable is-a relationship in the domain, and subclasses honour the parent's contract completely.
- The framework requires it: controllers, UI widgets, test base classes, exception hierarchies.
- The base class is designed for extension (documented hooks, template method) and is not changing often.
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
