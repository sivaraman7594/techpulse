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

## Observer
**Intent:** define a one-to-many dependency so that when one object changes state, its dependents are notified automatically.

**Problem:** the object that changes should not know who needs to react, and the set of reactors varies at runtime.

```mermaid
sequenceDiagram
    participant S as Subject
    participant A as ObserverA
    participant B as ObserverB
    A->>S: "subscribe"
    B->>S: "subscribe"
    S->>S: "state changes"
    S-->>A: "notify(event)"
    S-->>B: "notify(event)"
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

## State
**Intent:** allow an object to alter its behaviour when its internal state changes, appearing to change its class.

**Problem:** methods are full of `if state == X` branches repeated in every operation, a sign of a hidden state machine (orders, documents, connections, workflows).

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> InReview : "submit"
    InReview --> Published : "approve"
    InReview --> Draft : "reject"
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
