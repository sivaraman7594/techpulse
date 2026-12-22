<!-- part: Design Patterns (GoF) -->
# Behavioral Patterns, Part 1
> Strategy, Observer, Command, Template Method and State organise how objects vary behaviour, react to change and encapsulate actions.

## Behavioral patterns in context
Behavioral patterns describe how objects communicate and share responsibility. This chapter covers the five that appear most often in everyday code: Strategy, Observer, Command, Template Method and State. Chapter 9 covers the remaining five.

```mermaid
flowchart TD
    A["Behaviour needs to vary"] --> B{"What varies?"}
    B -- "Algorithm, chosen by caller" --> S["Strategy"]
    B -- "Steps of a fixed algorithm" --> T["Template Method"]
    B -- "Behaviour by internal state" --> ST["State"]
    A --> C{"Communication need?"}
    C -- "Notify many dependents" --> O["Observer"]
    C -- "Turn a request into an object" --> CM["Command"]
```

## Strategy
**Intent:** define a family of algorithms, encapsulate each one and make them interchangeable.

**Problem:** a class contains conditional logic selecting among algorithms: shipping cost calculators, sorting, compression, pricing rules, authentication schemes.

```mermaid
classDiagram
    class ShippingCalculator {
        +cost(order)
    }
    class ShippingStrategy {
        +calculate(order)
    }
    class FlatRate
    class WeightBased
    ShippingCalculator o-- ShippingStrategy
    ShippingStrategy <|.. FlatRate
    ShippingStrategy <|.. WeightBased
```

```python
class Checkout:
    def __init__(self, shipping):          # any callable works in Python
        self._shipping = shipping
    def total(self, order):
        return order.subtotal + self._shipping(order)

flat = lambda o: 5.0
by_weight = lambda o: o.weight_kg * 1.2
checkout = Checkout(by_weight)
```

In languages with first-class functions, a strategy can be a delegate or lambda (`Func<Order, decimal>`) rather than a class hierarchy. Strategy is Open/Closed and composition-over-inheritance made concrete. **Trade-off:** clients must know the strategies to choose one, and trivial variations may not justify extra types. **Real world:** `IComparer` for sorting, ASP.NET authentication handlers, payment providers.

**How it flows — Strategy selected at runtime**

```mermaid
flowchart LR
  O["Order<br/>weight 3 kg, subtotal 40"]:::input --> SEL{"Choose strategy<br/>by config or customer plan"}:::logic
  SEL -->|standard| W["WeightBased<br/>3 x 1.2 = 3.6"]:::step
  SEL -->|promo| FL["FlatRate<br/>5.0"]:::step
  W --> CH["Checkout.total()<br/>subtotal + shipping(order)"]:::data
  FL --> CH
  CH --> T["Total returned<br/>Checkout has no if/else on type"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
The context receives one interchangeable algorithm and just calls it; swapping the algorithm never touches the context.

## Observer
**Intent:** define a one-to-many dependency so that when one object changes state, its dependents are notified automatically.

**Problem:** the object that changes should not know who needs to react, and the set of reactors varies at runtime.

```mermaid
sequenceDiagram
    participant S as Subject
    participant A as ObserverA
    participant B as ObserverB
    A->>S: subscribe
    B->>S: subscribe
    S->>S: state changes
    S-->>A: notify(event)
    S-->>B: notify(event)
```

```csharp
public class PriceFeed
{
    public event Action<string, decimal>? PriceChanged;
    public void Update(string symbol, decimal price)
        => PriceChanged?.Invoke(symbol, price);
}

var feed = new PriceFeed();
feed.PriceChanged += (s, p) => Console.WriteLine($"{s}: {p}");
```

C# has the pattern built in as events and `IObservable<T>`; Python uses callback lists, signals or libraries such as RxPY; JavaScript has event emitters. **Pitfalls:** memory leaks when observers are never unsubscribed (a classic source of .NET leaks), unpredictable notification order, cascading updates and exceptions in one handler affecting others. At system scale the same idea becomes publish/subscribe messaging (Chapter 16) and domain events (Chapter 15).

**How it flows — Observer lifecycle and leak risk**

```mermaid
flowchart LR
  SUB["Observer<br/>feed.PriceChanged += handler"]:::input --> REG["Subject keeps handler list<br/>subscription stored"]:::data
  UPD["feed.Update('ACME', 10.5)<br/>state changes"]:::step --> INV["Invoke every handler<br/>one by one"]:::logic
  REG --> INV
  INV --> H1["Handler A<br/>prints price"]:::output
  INV --> H2["Handler B<br/>updates chart"]:::output
  INV -.->|handler throws| ERR["Later handlers skipped<br/>unless guarded"]:::warn
  REG -.->|never unsubscribed| LEAK["Subject holds observer alive<br/>memory leak"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The subject only knows a list of callbacks; the two classic failure modes are an exception in one handler and forgetting to unsubscribe.

## Command
**Intent:** encapsulate a request as an object, letting you parameterise clients, queue or log requests and support undo.

**Structure:** a command object has an `execute()` method and holds the receiver and parameters. An invoker triggers it without knowing the details.

```mermaid
classDiagram
    class Command {
        +execute()
        +undo()
    }
    class AddTextCommand
    class Editor {
        +insert(text)
        +remove(text)
    }
    class Invoker {
        +run(cmd)
    }
    Command <|.. AddTextCommand
    AddTextCommand --> Editor
    Invoker --> Command
```

```python
class AddText:
    def __init__(self, editor, text): self.e, self.t = editor, text
    def execute(self): self.e.insert(self.t)
    def undo(self):    self.e.remove(self.t)

history = []
cmd = AddText(editor, "hello")
cmd.execute(); history.append(cmd)
history.pop().undo()
```

Because a command is data, it can be stored, serialised, retried, scheduled or sent over the network. Uses: undo/redo stacks, job queues, macro recording, transactional operations and CQRS commands (Chapter 17), where "PlaceOrder" is a command object handled by a handler. **Trade-off:** more small classes; undo requires careful state capture.

**How it flows — Command with undo history**

```mermaid
flowchart LR
  U["User types 'hello'"]:::input --> NEW["Create AddText command<br/>holds editor and text"]:::step
  NEW --> INV["Invoker.run(cmd)<br/>no knowledge of editor"]:::logic
  INV --> EX["cmd.execute()<br/>editor.insert('hello')"]:::step
  EX --> HIST["History stack<br/>push the command"]:::data
  UND["User presses undo"]:::input --> POP["Pop last command"]:::logic
  HIST --> POP
  POP --> UN["cmd.undo()<br/>editor.remove('hello')"]:::step
  UN --> OUT["Editor restored"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Because the request is an object, the invoker can run it, store it and later reverse it without knowing what it does.

## Template Method
**Intent:** define the skeleton of an algorithm in a base class and let subclasses override specific steps without changing its structure.

```csharp
public abstract class DataImporter
{
    public void Import(string path)         // the template
    {
        var raw = Read(path);
        var rows = Parse(raw);
        Validate(rows);
        Save(rows);
    }
    protected abstract string Read(string path);
    protected abstract IEnumerable<Row> Parse(string raw);
    protected virtual void Validate(IEnumerable<Row> rows) { }  // hook
    protected abstract void Save(IEnumerable<Row> rows);
}
```

Abstract steps must be implemented; hooks are optional. The "Hollywood principle" applies: do not call us, we will call you. Frameworks use it heavily: test fixtures (`setUp`/`tearDown`), ASP.NET `BackgroundService.ExecuteAsync`, Django class-based views. **Trade-off:** it uses inheritance, so it inherits inheritance's rigidity (Chapter 4). When variations are numerous or need runtime swapping, prefer Strategy; the two are cousins, with Template Method varying steps by subclassing and Strategy varying the whole algorithm by composition.

**How it flows — Template Method (Hollywood principle)**

```mermaid
flowchart LR
  C["Client<br/>importer.Import(path)"]:::input --> T["Base class template<br/>fixed order of steps"]:::logic
  T --> R["Read(path)<br/>abstract, subclass supplies"]:::step
  R --> P["Parse(raw)<br/>abstract, subclass supplies"]:::step
  P --> V["Validate(rows)<br/>optional hook, default empty"]:::step
  V -->|ok| S["Save(rows)<br/>abstract, subclass supplies"]:::step
  V -->|throws| E["Import aborted<br/>nothing saved"]:::warn
  S --> O["Rows stored<br/>base class controlled the flow"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The base class calls the subclass at each step, never the other way round, so the skeleton cannot be reordered by implementers.

## State
**Intent:** allow an object to alter its behaviour when its internal state changes, appearing to change its class.

**Problem:** methods are full of `if state == X` branches repeated in every operation, a sign of a hidden state machine (orders, documents, connections, workflows).

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> InReview : submit
    InReview --> Published : approve
    InReview --> Draft : reject
    Published --> [*]
```

```python
class Draft:
    def submit(self, doc): doc.state = InReview()
    def approve(self, doc): raise ValueError("Not in review")

class InReview:
    def submit(self, doc): raise ValueError("Already submitted")
    def approve(self, doc): doc.state = Published()

class Document:
    def __init__(self): self.state = Draft()
    def submit(self):  self.state.submit(self)
    def approve(self): self.state.approve(self)
```

Each state is a class encapsulating its own behaviour and transitions; the context delegates. Illegal transitions become impossible or explicit. State and Strategy look alike (both delegate to a replaceable object), but in State the objects know about each other and change themselves as transitions occur, whereas in Strategy the client picks the strategy and strategies are unaware of one another. For simple cases an enum with a transition table is enough. For long-lived workflows, a state machine library or durable orchestration is better (Chapter 18).

## Combining patterns
- **Command + Observer:** UI buttons invoke commands; models notify views.
- **Strategy + Template Method:** a template with pluggable steps provided as strategies.
- **State + Observer:** transitions publish events to interested parties.
- **Command + Strategy:** a retry policy strategy decides how a failed command is re-executed.

**Real-world example.** An e-commerce order carries a State pattern for its lifecycle; each transition emits an event (Observer) consumed by shipping and email; pricing rules are interchangeable (Strategy); and admin actions such as "refund order" are commands with audit logs.

## Going deeper

### Strategy: before and after
```python
# BEFORE: a type switch that grows with every promotion
def price(order, promo):
    if promo == "percent":   return order.subtotal * 0.9
    elif promo == "bogo":    return order.subtotal - min(i.price for i in order.items)
    elif promo == "none":    return order.subtotal
    raise ValueError(promo)

# AFTER: strategies are plain callables, looked up from a registry
Promotion = Callable[[Order], Decimal]
PROMOS: dict[str, Promotion] = {
    "percent": lambda o: o.subtotal * Decimal("0.9"),
    "bogo":    lambda o: o.subtotal - min(i.price for i in o.items),
    "none":    lambda o: o.subtotal,
}
def price(order, promo: str) -> Decimal:
    return PROMOS[promo](order)
```
```csharp
// C#: a strategy that is a delegate, registered by key
public sealed class PricingService(IReadOnlyDictionary<string, Func<Order, decimal>> promos)
{
    public decimal Price(Order o, string promo) => promos[promo](o);
}
```

### Observer: before and after, including the leak
```csharp
// BEFORE: publisher knows everyone and one failure stops the rest
public void Place(Order o)
{
    _repo.Save(o);
    _email.SendConfirmation(o);       // throws: nothing below runs
    _stock.Reserve(o);
    _analytics.Track(o);
}

// AFTER: publisher raises an event; handlers are isolated and replaceable
public event Func<Order, Task>? OrderPlaced;
public async Task Place(Order o)
{
    _repo.Save(o);
    foreach (var h in OrderPlaced?.GetInvocationList().Cast<Func<Order, Task>>() ?? [])
    {
        try { await h(o); } catch (Exception ex) { _log.LogError(ex, "handler failed"); }
    }
}
```
```csharp
// The classic leak: a short-lived subscriber on a long-lived publisher
class ChartView
{
    public ChartView(PriceFeed feed) => feed.PriceChanged += OnPrice;   // feed now references this view
    void OnPrice(string s, decimal p) { ... }
    // Fix: implement IDisposable and unsubscribe, or use weak events / IObservable with disposal
}
```
```python
# Python weak references prevent the same leak
import weakref
class Subject:
    def __init__(self): self._subs = weakref.WeakSet()   # needs hashable objects with a method
```
For bound methods, use `weakref.WeakMethod`, because a plain `WeakSet` of bound methods is collected immediately.

### Command: before and after
```python
# BEFORE: UI code calls the receiver directly; no history, no retry, no audit
def on_click_delete(doc_id):
    repo.delete(doc_id)

# AFTER: the request is data; history, retry and audit come for free
@dataclass
class DeleteDocument:
    doc_id: int
    snapshot: Document | None = None
    def execute(self, repo):
        self.snapshot = repo.get(self.doc_id)
        repo.delete(self.doc_id)
    def undo(self, repo):
        repo.add(self.snapshot)

class CommandBus:
    def __init__(self, repo): self.repo, self.done = repo, []
    def run(self, cmd):
        cmd.execute(self.repo); self.done.append(cmd); audit.info("ran %r", cmd)
    def undo_last(self):
        self.done.pop().undo(self.repo)
```
Note that `undo` relies on capturing state during `execute`, the part most often forgotten. Commands that call external systems (email sent) cannot truly be undone; model a compensating command instead (Chapter 18).

### Template Method: before and after
```python
# BEFORE: three importers duplicate the pipeline, and one forgets validation
class CsvImporter:
    def run(self, p): rows = parse_csv(read(p)); save(rows)
class XmlImporter:
    def run(self, p): rows = parse_xml(read(p)); validate(rows); save(rows)

# AFTER: skeleton defined once; hooks are explicit
class Importer(ABC):
    def run(self, path):                      # the template: not meant to be overridden
        rows = self.parse(self.read(path))
        self.validate(rows)
        self.save(rows)
    def read(self, path): return Path(path).read_text()
    @abstractmethod
    def parse(self, raw): ...
    def validate(self, rows): pass            # hook, optional
    @abstractmethod
    def save(self, rows): ...
```
In C#, `BackgroundService.ExecuteAsync`, `Controller.OnActionExecuting` and `ComponentBase.OnInitialized` are hooks in framework-owned templates.

### State: before and after with a table
```csharp
// BEFORE: the same state switch in every method
public void Pay() { if (Status == "New") Status = "Paid"; else if (Status == "Paid") throw ...; else if (...) }
public void Ship() { if (Status == "Paid") Status = "Shipped"; else throw ...; }

// AFTER (small machine): immutable transition table, one place to audit
public enum S { New, Paid, Shipped, Cancelled }
static readonly Dictionary<(S, string), S> T = new()
{
    [(S.New, "pay")] = S.Paid, [(S.Paid, "ship")] = S.Shipped,
    [(S.New, "cancel")] = S.Cancelled, [(S.Paid, "cancel")] = S.Cancelled,
};
public void Fire(string ev) =>
    Status = T.TryGetValue((Status, ev), out var n) ? n : throw new InvalidOperationException($"{ev} in {Status}");
```
Use state classes when states carry different data and behaviour; use a table when only transitions differ.

### Where they appear in real frameworks
| Pattern | Examples |
|---|---|
| Strategy | `IComparer<T>`, `IAuthorizationHandler`, Django authentication and storage backends, Spring `PasswordEncoder`, `sorted(key=...)` |
| Observer | C# events, `INotifyPropertyChanged`, Django signals, Spring `ApplicationEventPublisher`, `IObservable<T>`, Node `EventEmitter` |
| Command | `ICommand` in WPF/MAUI, MediatR `IRequest`, Celery tasks, Java `Runnable` and `Callable`, `git` operations as undoable steps |
| Template Method | `unittest.TestCase`, xUnit constructor and `Dispose`, ASP.NET `ControllerBase` filters, Django `View.dispatch`, Spring `JdbcTemplate` callbacks |
| State | TCP connection states, Stateless library for .NET, `transitions` for Python, Spring Statemachine, `asyncio.Task` lifecycle |

```mermaid
classDiagram
    class OrderContext {
        -state
        +pay()
        +ship()
        +setState(s)
    }
    class OrderState {
        <<interface>>
        +pay(ctx)
        +ship(ctx)
    }
    class NewState
    class PaidState
    OrderContext o-- OrderState
    OrderState <|.. NewState
    OrderState <|.. PaidState
    NewState ..> PaidState : "transitions to"
```
The dashed arrow between concrete states is what distinguishes State from Strategy: states know their successors.

### Variations
- **Strategy through DI:** all implementations injected as `IEnumerable<IStrategy>` and selected by a `Supports(x)` predicate (chain of selection).
- **Observer, push versus pull:** pushing the new value is convenient; passing just the subject lets the observer pull only what it needs.
- **Async observers:** `event` handlers cannot be awaited cleanly (`async void` loses exceptions); use channels, `IAsyncEnumerable`, or a mediator.
- **Command with result:** MediatR requests return a value; pure CQRS commands may return nothing, with queries separate.
- **Hierarchical state machines:** nested states share behaviour, avoiding duplicate transitions.

### Pitfalls and anti-patterns
- **Strategy with one implementation:** indirection with no variation. Wait for the second.
- **Event spaghetti:** handlers raising events that trigger handlers, with an order only visible at runtime. Document flows with a sequence diagram or move to explicit orchestration.
- **Lapsed listener:** the subscription leak described above, plus handlers running on disposed objects.
- **Fat commands:** a command containing business logic and persistence instead of just intent and data; keep the handler separate.
- **Template Method with many hooks:** subclasses must know call order; prefer composition when more than two or three steps vary.
- **State explosion:** a class per state for a three-state flag; a boolean or enum is fine.

### Comparing the behavioural family
| Pattern | Varies | Who picks | Typical lifetime |
|---|---|---|---|
| Strategy | Whole algorithm | Client or configuration | Long, set at construction |
| Template Method | Steps within a fixed flow | Subclass author | Fixed at compile time |
| State | Behaviour by internal condition | The object itself | Changes during life |
| Observer | Who reacts | Subscribers | Dynamic subscription |
| Command | When and how a request runs | Invoker | Request, can be stored |
| Chain of Responsibility | Which handler acts | Runtime chain | Per request (Chapter 9) |

### Senior interview angles
- "How do you avoid memory leaks with events in .NET?" Unsubscribe in `Dispose`, use weak events, or scope publisher and subscriber lifetimes together.
- "Strategy versus State?" Who changes the delegate and whether the delegates know each other.
- "Is a delegate a Strategy?" Yes: the same intent with less ceremony, but a named interface documents contract and allows multiple methods.
- "Design an undo system for a drawing app." Command stack with snapshots or inverse operations, merge small commands (typing), cap history size, and clear redo on new action.
- "Why is `async void` event handling dangerous?" Exceptions cannot be caught by the caller and crash the process or vanish; return `Task` or use a dispatcher.

## Key points
- Strategy swaps whole algorithms via composition; lambdas often suffice.
- Observer decouples a publisher from subscribers; guard against leaks and cascades.
- Command turns requests into objects, enabling undo, queues, logging and retries.
- Template Method fixes an algorithm's skeleton and varies steps via inheritance.
- State moves per-state behaviour into state objects and makes transitions explicit.
- State and Strategy have similar structure but differ in who changes the delegate and why.
- At scale, Observer becomes pub/sub messaging and Command becomes CQRS commands.

## Quiz
Q: Which pattern best removes a large if/else choosing between interchangeable algorithms?
- [x] Strategy
- [ ] Observer
- [ ] Template Method

Why: Strategy encapsulates each algorithm behind a common interface and lets the context select one.

Q: What is a common problem with the Observer pattern?
- [ ] It requires inheritance from a framework class
- [x] Observers that are never unsubscribed can cause memory leaks
- [ ] It cannot notify more than one subscriber

Why: The subject holds references to observers, keeping them alive until they unsubscribe.

Q: Which pattern most naturally supports undo and redo?
- [ ] Flyweight
- [ ] Template Method
- [x] Command

Why: Commands are objects that can be stored in a history and given an undo operation.

Q: How does Template Method differ from Strategy?
- [ ] Template Method uses composition and Strategy uses inheritance
- [x] Template Method varies steps through subclassing; Strategy swaps the whole algorithm through composition
- [ ] They differ only in naming

Why: Template Method fixes the algorithm skeleton in a base class, while Strategy delegates the algorithm to an injected object.

Q: Why is a command that sends an email hard to undo?
- [ ] Commands cannot have an undo method
- [x] The external side effect cannot be reversed, so a compensating action is needed instead
- [ ] Email commands must be Singletons

Why: Undo works for state you can restore; irreversible effects require a compensating command.

Q: In which situation is an enum plus transition table preferable to State pattern classes?
- [ ] When each state has very different data and behaviour
- [x] When states differ mainly in which transitions are allowed
- [ ] When states must be loaded by reflection

Why: A table is simpler and easier to audit when behaviour per state is minimal.
