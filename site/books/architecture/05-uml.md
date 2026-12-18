<!-- part: Principles -->
# UML and How to Read and Draw Diagrams
> UML gives teams a shared visual vocabulary, and a handful of diagram types, used lightly, communicate structure and behaviour better than pages of prose.

## Purpose and philosophy
The Unified Modeling Language (UML) is a standardised notation for describing software, maintained by the Object Management Group. UML 2.5 defines fourteen diagram types, but day-to-day work uses about five. Few teams follow UML as a formal, tool-generated specification any more. Instead they use it as a sketching language: draw enough to explain an idea, then stop.

Martin Fowler describes three modes: sketch (informal, to communicate), blueprint (detailed, to be implemented by others) and programming language (executable models). Sketch mode is by far the most common and the one this chapter targets.

Good diagrams have a clear audience and a question they answer. A diagram that tries to show everything shows nothing. Pick the view that serves the discussion: structure, behaviour over time, lifecycle or deployment.

```mermaid
flowchart TD
    A["UML diagrams"] --> B["Structure"]
    A --> C["Behaviour"]
    B --> B1["Class"]
    B --> B2["Component"]
    B --> B3["Deployment"]
    C --> C1["Sequence"]
    C --> C2["State machine"]
    C --> C3["Activity"]
    C --> C4["Use case"]
```

## Class diagrams
A class diagram shows types, their members and relationships. It is the main tool for describing GoF patterns and domain models.

Each class is a box with name, attributes and operations. Visibility markers are `+` public, `-` private, `#` protected.

Key relationships:
- **Association:** a plain line; one class knows another.
- **Aggregation:** hollow diamond; "has-a" where parts can outlive the whole.
- **Composition:** filled diamond; the part cannot exist without the whole, so deleting the whole deletes the parts.
- **Inheritance (generalisation):** hollow triangle arrow to the parent.
- **Realisation:** dashed line with hollow triangle; a class implements an interface.
- **Dependency:** dashed arrow; one class uses another transiently, for example as a parameter.
- **Multiplicity:** labels such as 1, 0..1, 0..* at the ends of a line.

```mermaid
classDiagram
    class Order {
        +id
        +total()
    }
    class OrderLine {
        +quantity
        +subtotal()
    }
    class Customer {
        +name
    }
    class Payable {
        +pay()
    }
    Customer "1" --> "0..*" Order : places
    Order "1" *-- "1..*" OrderLine : contains
    Order ..|> Payable
```

Reading it: a customer places zero or more orders; an order is composed of one or more lines which die with it; an order implements the `Payable` interface. In Mermaid, `<|--` is inheritance, `*--` composition, `o--` aggregation, `-->` association, `..>` dependency and `..|>` realisation.

```csharp
// Code that the diagram describes
public class Order : IPayable
{
    private readonly List<OrderLine> _lines = new();   // composition
    public Customer Customer { get; }                  // association
    public decimal Total() => _lines.Sum(l => l.Subtotal());
}
```

## Sequence diagrams
Sequence diagrams show how participants interact over time. Participants run across the top with vertical lifelines; messages are horizontal arrows, with time flowing downwards. They are excellent for documenting API flows, authentication handshakes and distributed workflows, and they are the standard diagram for architecture discussions.

Elements: synchronous call (solid arrow), return (dashed arrow), asynchronous message (open arrowhead), activation bars, and combined fragments such as `alt` (if/else), `opt` (optional), `loop` and `par` (parallel).

```mermaid
sequenceDiagram
    participant U as User
    participant A as API
    participant D as Database
    U->>A: "POST /orders"
    A->>D: "INSERT order"
    D-->>A: "id"
    alt "stock available"
        A-->>U: "201 Created"
    else "out of stock"
        A-->>U: "409 Conflict"
    end
```

Tip: limit a sequence diagram to five or six participants. Beyond that, split into several diagrams or raise the abstraction level.

## State machine, activity and use case diagrams
**State machine diagrams** show the states an object can be in and the transitions between them triggered by events. They are ideal for entities with a lifecycle: orders, payments, tickets, connections. They expose illegal transitions early and map directly onto the State pattern (Chapter 8).

```mermaid
stateDiagram-v2
    [*] --> Created
    Created --> Paid : "pay"
    Paid --> Shipped : "ship"
    Shipped --> Delivered : "deliver"
    Created --> Cancelled : "cancel"
    Paid --> Cancelled : "refund"
    Delivered --> [*]
    Cancelled --> [*]
```

**Activity diagrams** are flowcharts with support for parallel branches (fork and join) and swimlanes by role. They suit business processes and workflows. In practice many teams draw them as ordinary flowcharts.

**Use case diagrams** show actors and the goals they achieve with the system. They are useful in requirements discussions but quickly become unwieldy; written user stories often work better.

## Component, deployment and ER diagrams
**Component diagrams** show the major building blocks and their provided and required interfaces. At the architecture level they have been largely superseded by the C4 model (Chapter 25), which is simpler and more consistent.

**Deployment diagrams** show nodes (servers, containers, cloud services) and the artefacts deployed on them. Use them to explain environments, networks and scaling topology.

**Entity-relationship diagrams** are not part of UML proper but are used alongside it to model data. Crow's foot notation shows cardinality.

```mermaid
erDiagram
    CUSTOMER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_LINE : contains
    PRODUCT ||--o{ ORDER_LINE : "appears in"
```

## Drawing good diagrams
1. **State the purpose.** Title each diagram with what it shows: "Checkout flow: happy path".
2. **Know your audience.** Executives need context; developers need interactions and types.
3. **Limit scope.** Around seven plus or minus two elements per diagram; split otherwise.
4. **Be consistent.** Same shapes mean the same things; include a legend if you deviate.
5. **Label relationships.** An unlabelled line forces the reader to guess.
6. **Show only what matters.** Omit getters, setters and obvious members.
7. **Keep diagrams close to the code.** Text-based formats (Mermaid, PlantUML, Structurizr DSL) live in the repository, diff cleanly in pull requests and render in documentation sites, so they stay current. Binary diagrams in a shared drive rot.
8. **Diagram what is hard to see in code,** such as cross-service flows, lifecycles and boundaries, not what a reader gets from the code in thirty seconds.

## When to use which
- Explaining a pattern or domain model: class diagram.
- Explaining a request or message flow across services: sequence diagram.
- Explaining lifecycle and rules: state diagram.
- Explaining process with branches: activity or flowchart.
- Explaining system context and containers: C4 diagrams.
- Explaining infrastructure: deployment diagram.

**Real-world example.** A team introduces payments and argues about when an order can be cancelled. A state diagram with six states settles the debate in ten minutes, becomes the basis for tests, and is stored as Mermaid in the repository next to the code.

## Key points
- UML is most valuable as a lightweight sketching language, not a heavyweight specification.
- Class diagrams show structure; learn association, aggregation, composition, inheritance, realisation and dependency.
- Composition (filled diamond) means the part's lifetime depends on the whole; aggregation (hollow diamond) does not.
- Sequence diagrams show interactions over time and suit architecture and API flows.
- State diagrams model lifecycles and expose illegal transitions.
- Keep each diagram focused on one question and one audience.
- Text-based diagram tools keep diagrams versioned and up to date.
- Diagram what is hard to see in the code, not what is obvious.

## Quiz
Q: In a class diagram, what does a filled diamond indicate?
- [ ] Inheritance
- [x] Composition, where the part cannot outlive the whole
- [ ] A static method

Why: A filled diamond marks composition, which implies lifetime ownership.

Q: Which diagram best shows how services exchange messages over time?
- [ ] Class diagram
- [x] Sequence diagram
- [ ] ER diagram

Why: Sequence diagrams put participants on lifelines and show ordered messages.

Q: What is the best use of a state machine diagram?
- [ ] Showing a server's network layout
- [x] Modelling an entity lifecycle such as an order's states and transitions
- [ ] Listing database indexes

Why: State diagrams capture states, events and legal transitions.

Q: Why prefer text-based diagram formats like Mermaid?
- [ ] They support more UML types than any tool
- [ ] They never need updating
- [x] They are versioned with code, diff well and are easier to keep current

Why: Diagrams stored beside the code are updated in the same pull requests and so rot less.
