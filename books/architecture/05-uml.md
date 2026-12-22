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

**How it flows — picking the right class relationship**

```mermaid
flowchart TD
  P["Two classes are related"]:::input --> Q1{"Is one a kind of the other?"}:::logic
  Q1 -->|yes, class| INH["Inheritance<br/>hollow triangle, Dog to Animal"]:::step
  Q1 -->|yes, implements contract| REAL["Realisation<br/>dashed with triangle, Order to Payable"]:::step
  Q1 -->|no| Q2{"Does one hold the other<br/>as a field?"}:::logic
  Q2 -->|no, only as parameter| DEP["Dependency<br/>dashed arrow"]:::data
  Q2 -->|yes| Q3{"Does the part die<br/>with the whole?"}:::logic
  Q3 -->|yes| COMPO["Composition<br/>filled diamond, Order and OrderLine"]:::data
  Q3 -->|part outlives whole| AGG["Aggregation<br/>hollow diamond, Team and Player"]:::data
  Q3 -->|just knows about| ASC["Association<br/>plain line, Customer and Order"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
```
Ask the questions top to bottom: kind-of first, then field versus parameter, then lifetime.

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
    U->>A: POST /orders
    A->>D: INSERT order
    D-->>A: id
    alt "stock available"
        A-->>U: 201 Created
    else "out of stock"
        A-->>U: 409 Conflict
    end
```

Tip: limit a sequence diagram to five or six participants. Beyond that, split into several diagrams or raise the abstraction level.

**How it flows — choosing a diagram for your question**

```mermaid
flowchart TD
  Q["What does the audience<br/>need to understand?"]:::input --> T{"Static structure<br/>or behaviour?"}:::logic
  T -->|structure| S{"Types and relations,<br/>or runtime topology?"}:::logic
  T -->|behaviour| B{"Over time between parties,<br/>or one entity's lifecycle?"}:::logic
  S -->|types| CD["Class diagram<br/>members, inheritance, multiplicity"]:::step
  S -->|topology| DD["Component or deployment<br/>services, nodes, ports"]:::step
  B -->|between parties| SD["Sequence diagram<br/>messages in time order, alt and loop"]:::step
  B -->|lifecycle| SM["State machine<br/>states, events, guards"]:::step
  CD --> OUT["Sketch, discuss, stop<br/>one question per diagram"]:::output
  DD --> OUT
  SD --> OUT
  SM --> OUT
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Start from the question being asked, pick the one diagram type that answers it, and stop drawing once it does.

## State machine, activity and use case diagrams
**State machine diagrams** show the states an object can be in and the transitions between them triggered by events. They are ideal for entities with a lifecycle: orders, payments, tickets, connections. They expose illegal transitions early and map directly onto the State pattern (Chapter 8).

```mermaid
stateDiagram-v2
    [*] --> Created
    Created --> Paid : pay
    Paid --> Shipped : ship
    Shipped --> Delivered : deliver
    Created --> Cancelled : cancel
    Paid --> Cancelled : refund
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

## Going deeper

### From diagram to code and back: relationship before and after
The most common UML mistake is drawing a relationship that the code does not implement. Here is the same domain, first with a muddled model, then with the lifetimes made explicit.

```python
# BEFORE: the diagram says "composition" but the code lets lines leak and be shared
class OrderLine:
    def __init__(self, sku, qty): self.sku, self.qty = sku, qty

class Order:
    def __init__(self, lines):          # caller keeps a reference to the same list
        self.lines = lines

shared = [OrderLine("A1", 2)]
o1, o2 = Order(shared), Order(shared)   # one line "owned" by two orders
shared[0].qty = 99                      # both orders silently changed
```

```python
# AFTER: composition enforced: the Order creates and owns its lines
class Order:
    def __init__(self):
        self._lines: list[OrderLine] = []
    def add_line(self, sku: str, qty: int) -> None:
        if qty <= 0:
            raise ValueError("qty must be positive")
        self._lines.append(OrderLine(sku, qty))
    @property
    def lines(self) -> tuple[OrderLine, ...]:
        return tuple(self._lines)       # read-only view; no outside mutation of the list
```

```csharp
// Aggregation, by contrast: Team references Players that exist independently
public class Team
{
    private readonly List<Player> _players = new();
    public void Sign(Player p) => _players.Add(p);     // Player created elsewhere
    public void Release(Player p) => _players.Remove(p); // Player survives
}
```
A reliable code test for the diamond: if the owner constructs the parts and nobody else holds them, draw composition; if parts are passed in and outlive the owner, draw aggregation or a plain association. Many experienced designers skip aggregation altogether because the distinction is vague, and use an association with multiplicity.

### Reading a diagram into code: a checklist
| Diagram feature | What to look for in code |
|---|---|
| Solid line, arrow | A field or property of the target type |
| Dashed arrow (dependency) | A parameter, local variable or return type only |
| Hollow triangle, solid | `class B : A`, `class B(A)` |
| Hollow triangle, dashed | `class B : IA`, `class B(Protocol)` implementation |
| `1..*` | Collection that must never be empty (enforce in constructor) |
| `0..1` | Nullable reference, `Optional[T]`, `T?` |
| Italic name or `<<abstract>>` | `abstract class`, `ABC` |
| `<<interface>>` | `interface`, `Protocol` |

### Sequence diagram with fragments: before and after
A sequence diagram without error paths describes a system that never fails. Compare.

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Gateway
    participant P as PaymentSvc
    participant O as OrderSvc
    C->>G: POST /checkout
    G->>P: authorize(card, total)
    alt "approved"
        P-->>G: authId
        G->>O: create(order, authId)
        O-->>G: orderId
        G-->>C: 201 Created
    else "declined"
        P-->>G: declined
        G-->>C: 402 Payment Required
    end
    opt "client retries with same key"
        C->>G: POST /checkout (Idempotency-Key)
        G-->>C: 200 original result
    end
```

The `alt` makes the failure response visible; the `opt` records idempotency, which is a design decision that would otherwise live only in someone's head. In Mermaid you can also use `loop`, `par` and `Note over G,P: text`; remember that message text must not contain `;` or `#`.

### State diagram before and after: guards and effects
```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Submitted : submit [has lines]
    Submitted --> Approved : approve [manager]
    Submitted --> Rejected : reject
    Rejected --> Draft : revise
    Approved --> [*]
```

```csharp
// The diagram becomes a transition table, so illegal moves cannot compile into existence silently
public enum State { Draft, Submitted, Approved, Rejected }
public enum Trigger { Submit, Approve, Reject, Revise }

static readonly Dictionary<(State, Trigger), State> Transitions = new()
{
    [(State.Draft, Trigger.Submit)] = State.Submitted,
    [(State.Submitted, Trigger.Approve)] = State.Approved,
    [(State.Submitted, Trigger.Reject)] = State.Rejected,
    [(State.Rejected, Trigger.Revise)] = State.Draft,
};

public State Fire(State s, Trigger t) =>
    Transitions.TryGetValue((s, t), out var next)
        ? next
        : throw new InvalidOperationException($"{t} not allowed in {s}");
```
The diagram, the table and the test cases (one per row plus a few illegal pairs) stay in sync because each is a view of the same facts.

### Real-world usage
- **Documentation sites** (Docusaurus, MkDocs, GitHub, Azure DevOps wikis) render Mermaid natively, so diagrams live next to the code.
- **Microsoft Learn and AWS Well-Architected** papers rely on sequence and deployment diagrams; many .NET design docs use C4 and Mermaid.
- **Django** `graph_models` (django-extensions) generates an ER diagram from models; **EF Core** tooling and **IntelliJ/Rider/Visual Studio** class diagrams generate class views from code. Generated diagrams are good for orientation and bad for explanation, because nobody curated them.
- **PlantUML** and **Structurizr** give richer layout and "diagrams as code" for C4 with a single model rendering many views.
- **OpenAPI** and **AsyncAPI** documents are the machine-readable equivalent of interface diagrams; generate the picture from the contract, not the other way round.

### Variations: notation families
| Notation | Strength | Weakness |
|---|---|---|
| UML (classic) | Formal, widely taught | Heavy, many unused types |
| C4 model | Four zoom levels, simple, consistent | Does not model behaviour |
| ArchiMate | Enterprise views and business layers | Steep learning curve |
| BPMN | Business process with swimlanes | Overkill for software structure |
| Event Storming stickies | Discovery with domain experts | Informal, not a long-term artefact |
| Boxes and arrows on a whiteboard | Fast | Meaning varies unless you add a legend |

### Pitfalls and when diagrams become an anti-pattern
- **Big Design Up Front:** a hundred-class diagram approved before any code. The code will diverge and the diagram will rot.
- **Diagram as decoration:** a box-and-arrow figure in a slide deck with unlabelled arrows. If an arrow does not say "calls over HTTP" or "publishes event", it communicates nothing.
- **Mixed abstraction levels:** a diagram showing a load balancer and a private method side by side.
- **Generated spaghetti:** reverse-engineering the whole code base into one class diagram gives hundreds of crossing lines. Filter to one package or one use case.
- **Stale truth:** a diagram that contradicts the code is worse than none because people trust it. Date it, or generate it, or review it in the same pull request as the change.
- **Aggregation obsession:** arguing about hollow versus filled diamonds is usually less productive than agreeing on lifetimes and ownership in code.

### Comparing the diagrams you will actually draw
| Question | Diagram | Mermaid keyword |
|---|---|---|
| What are the types and how do they relate? | Class | `classDiagram` |
| In what order do things talk? | Sequence | `sequenceDiagram` |
| What can happen to this entity? | State | `stateDiagram-v2` |
| What does the data look like? | ER | `erDiagram` |
| What is the flow with decisions? | Flowchart | `flowchart TD` |
| What systems and containers exist? | C4 (PlantUML or Structurizr) | not native in Mermaid subset used here |

### Senior interview angles
- "When do you draw a diagram, and when do you write code or prose instead?" Diagram what is hard to see in code: flows across services, lifecycles and boundaries.
- "Aggregation versus composition: how does it show up in code?" Lifetime ownership, who creates the part, who may hold references to it, and cascade delete semantics in the ORM.
- "How do you keep diagrams from rotting?" Text formats in the repository, review them in pull requests, generate from contracts when possible, and keep each diagram to one question.
- "Sequence diagram of a login with OAuth: what participants?" User agent, client app, authorization server, resource server; note the redirect and the token exchange as separate messages.
- "How would you model an order's lifecycle so the team agrees on cancellation rules?" A state diagram with guards, converted into a transition table and tests.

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

Q: In code, which pattern most clearly signals composition rather than aggregation?
- [ ] The part is passed into the owner's constructor and also used elsewhere
- [x] The owner creates the parts itself and no one else holds references to them
- [ ] The part appears only as a method parameter

Why: Composition means the whole controls the part's lifetime, typically by creating and exclusively owning it.

Q: Why should a sequence diagram of a payment flow include an alt fragment?
- [ ] Mermaid requires one
- [x] It makes failure and alternative paths visible instead of showing only the happy path
- [ ] It speeds up the rendering

Why: Alt and opt fragments record decisions such as declines and retries that would otherwise stay implicit.
