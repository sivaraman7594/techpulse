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
    O->>I: "Reserve stock (sync, temporal coupling)"
    I-->>O: "OK"
    O->>B: "Publish OrderPlaced (async)"
    B-->>I: "Deliver when ready"
```

The top call needs Inventory available at that moment. The bottom publish lets Inventory process later, but the event contract is still a coupling point.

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
