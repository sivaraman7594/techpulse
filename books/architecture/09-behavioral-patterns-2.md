<!-- part: Design Patterns (GoF) -->
# Behavioral Patterns, Part 2
> Chain of Responsibility, Mediator, Iterator, Visitor and Memento handle request routing, object coordination, traversal, operations over structures and state snapshots.

## Overview
These five patterns solve narrower problems than those in Chapter 8, but you meet them constantly, often built into frameworks: middleware pipelines, message buses, `foreach` loops, compilers and undo features.

```mermaid
flowchart LR
    A["Chain of Responsibility"] --> A1["Pass a request along handlers"]
    B["Mediator"] --> B1["Centralise object interaction"]
    C["Iterator"] --> C1["Traverse without exposing structure"]
    D["Visitor"] --> D1["Add operations without changing classes"]
    E["Memento"] --> E1["Capture and restore state"]
```

## Chain of Responsibility
**Intent:** avoid coupling the sender of a request to its receiver by giving more than one object a chance to handle it. Handlers are linked; each either handles the request or passes it on.

**Problem:** a request must go through several checks or processing stages (authentication, validation, rate limiting, logging), and the set and order change by configuration.

```mermaid
classDiagram
    class Handler {
        +handle(request)
        +setNext(h)
    }
    class AuthHandler
    class ValidationHandler
    class LoggingHandler
    Handler <|-- AuthHandler
    Handler <|-- ValidationHandler
    Handler <|-- LoggingHandler
    Handler o-- Handler
```

```csharp
public delegate Task RequestDelegate(HttpContext ctx);

app.Use(async (ctx, next) =>
{
    if (!ctx.User.Identity!.IsAuthenticated)
    {
        ctx.Response.StatusCode = 401;     // handled; chain stops
        return;
    }
    await next();                          // pass along
});
```

ASP.NET Core middleware, Express.js, Java servlet filters and Python WSGI/ASGI middleware are all chains. In a classic chain exactly one handler handles; in a pipeline variant every stage does some work and calls next. **Pitfalls:** the request may fall off the end unhandled, and order matters (authentication before authorisation), so document it. Debugging long chains benefits from logging at each step.

**How it flows — middleware chain**

```mermaid
flowchart LR
  RQ["HTTP request<br/>GET /orders"]:::input --> L["Logging<br/>start timer, call next"]:::step
  L --> A{"Auth handler<br/>user authenticated?"}:::logic
  A -->|no| R401["401 Unauthorized<br/>chain stops"]:::warn
  A -->|yes| V{"Validation<br/>request well formed?"}:::logic
  V -->|no| R400["400 Bad Request<br/>chain stops"]:::warn
  V -->|yes| EP["Endpoint handler<br/>builds the response"]:::data
  EP --> RS["Response flows back<br/>through Logging"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each handler either short-circuits with a response or calls `next`, so order decides which checks run first.

## Mediator
**Intent:** define an object that encapsulates how a set of objects interact, promoting loose coupling by preventing them from referring to each other explicitly.

**Problem:** many objects talk to many others, producing an N-to-N web of dependencies, as in dialog boxes where fields enable and disable each other, or modules in a workflow.

```mermaid
flowchart TD
    UI1["Text box"] --> M["Mediator (dialog)"]
    UI2["Checkbox"] --> M
    UI3["Submit button"] --> M
    M --> UI1
    M --> UI2
    M --> UI3
```

```python
class Dialog:                                   # mediator
    def __init__(self):
        self.agree = Checkbox(self)
        self.submit = Button(self, enabled=False)
    def notify(self, sender, event):
        if sender is self.agree and event == "toggled":
            self.submit.enabled = self.agree.checked
```

Components know only the mediator; the mediator knows all components. In application code this appears as an in-process request dispatcher: .NET's MediatR (now a commercial licence for new major versions, so many teams use alternatives such as Mediator source generators or hand-rolled dispatchers) routes a command or query object to its handler. Air traffic control is the usual analogy: planes talk to the tower, not each other.

**How it flows — Mediator coordinating a dialog**

```mermaid
flowchart LR
  U["User ticks 'I agree'"]:::input --> CB["Checkbox<br/>fires toggled event"]:::step
  CB --> M["Dialog (mediator)<br/>notify(sender, event)"]:::logic
  M --> D{"Sender is agree<br/>and event is toggled?"}:::logic
  D -->|yes| B["submit.enabled = agree.checked<br/>mediator updates the button"]:::data
  D -->|other event| N["Ignore or route elsewhere"]:::step
  B --> UI["Submit button enabled<br/>checkbox never knew the button"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Components report events to the mediator, which holds all the coordination rules and pushes changes to the other components.

**Trade-off:** the mediator can turn into an overgrown god object. Mediator centralises two-way coordination, while Observer distributes one-way notification. Be wary of using an in-process mediator purely as indirection: it can hide the call graph and make navigation in the IDE harder.

## Iterator
**Intent:** provide a way to access the elements of an aggregate sequentially without exposing its underlying representation.

Most modern languages build this in. In C# it is `IEnumerable<T>`/`IEnumerator<T>` with `yield return`; in Python the iterator protocol uses `__iter__` and `__next__`, plus generators.

```python
class Countdown:
    def __init__(self, start): self.start = start
    def __iter__(self):
        n = self.start
        while n > 0:
            yield n
            n -= 1

for i in Countdown(3):
    print(i)       # 3 2 1
```

```csharp
public IEnumerable<int> Evens(IEnumerable<int> source)
{
    foreach (var n in source)
        if (n % 2 == 0) yield return n;
}
```

Benefits: uniform traversal of lists, trees, database cursors and files; **lazy evaluation**, so the sequence is produced on demand and can be infinite or larger than memory; multiple independent traversals. Async variants (`IAsyncEnumerable<T>`, `async for`) fit streaming APIs and paged results. **Pitfalls:** modifying a collection during iteration; multiple enumeration of an expensive lazy sequence (materialise it with `ToList()` if needed).

## Visitor
**Intent:** represent an operation to be performed on the elements of an object structure, letting you define new operations without changing the element classes.

**Problem:** you have a stable set of node types (an abstract syntax tree, a document model) and keep adding operations (print, evaluate, type-check, export), which would otherwise bloat each node class.

```mermaid
classDiagram
    class Node {
        +accept(v)
    }
    class Number {
        +accept(v)
    }
    class Add {
        +accept(v)
    }
    class Visitor {
        +visitNumber(n)
        +visitAdd(a)
    }
    class EvalVisitor
    class PrintVisitor
    Node <|-- Number
    Node <|-- Add
    Visitor <|-- EvalVisitor
    Visitor <|-- PrintVisitor
    Node ..> Visitor
```

```csharp
public interface IExpr { T Accept<T>(IVisitor<T> v); }
public record Num(int Value) : IExpr { public T Accept<T>(IVisitor<T> v) => v.VisitNum(this); }
public record Add(IExpr L, IExpr R) : IExpr { public T Accept<T>(IVisitor<T> v) => v.VisitAdd(this); }
```

The technique is **double dispatch**: `accept` selects the node type, then the visitor method selects the operation. **Trade-off:** adding a new *operation* is easy (a new visitor), but adding a new *element type* forces changes to every visitor. This is the expression problem.

**How it flows — Visitor double dispatch**

```mermaid
flowchart LR
  C["Client<br/>expr.Accept(evalVisitor)"]:::input --> D1["Dispatch 1: node type<br/>runtime picks Add.Accept"]:::logic
  D1 --> CB["Add.Accept calls<br/>v.VisitAdd(this)"]:::step
  CB --> D2["Dispatch 2: visitor type<br/>runtime picks EvalVisitor.VisitAdd"]:::logic
  D2 --> REC["Accept on L and R children<br/>recursion down the tree"]:::step
  REC --> RES["Combine child results<br/>L + R"]:::data
  RES --> OUT["Number returned<br/>Add class has no eval code"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Two virtual calls in a row pick the code by both node type and operation type, which is how new operations are added without editing the nodes.

Modern languages offer alternatives: C# `switch` expressions with pattern matching over records, Python 3.10 `match` statements, and sealed class hierarchies with exhaustive checks, which achieve similar results with less ceremony.

```python
def evaluate(e):
    match e:
        case Num(v):    return v
        case Add(l, r): return evaluate(l) + evaluate(r)
```

Visitors remain common in compilers, linters, Roslyn's syntax walkers and Python's `ast.NodeVisitor`.

## Memento
**Intent:** without violating encapsulation, capture and externalise an object's internal state so it can be restored later.

**Structure:** the *originator* creates a memento containing a snapshot of its state; the *caretaker* stores mementos but cannot read or modify their contents; the originator restores from a memento.

```python
class Editor:
    def __init__(self): self._text = ""
    def type(self, s): self._text += s
    def save(self): return _Snapshot(self._text)
    def restore(self, snap): self._text = snap.text

class _Snapshot:
    def __init__(self, text): self.text = text

history = []
ed = Editor(); ed.type("Hello"); history.append(ed.save())
ed.type(" world"); ed.restore(history.pop())      # back to "Hello"
```

Uses: undo, checkpoints in games, form drafts, transaction rollback, and snapshots in event-sourced systems (Chapter 17). **Trade-offs:** large states are memory-hungry; you may store diffs (combine with Command, which stores the inverse operation instead) or cap history depth. Immutable data structures make mementos cheap, since the old version simply stays referenced. Make mementos immutable to avoid corrupting a stored snapshot.

## Selecting among them
- Pipeline of handlers, each may stop? **Chain of Responsibility.**
- Many peers interacting chaotically? **Mediator.**
- Walk a collection or stream? **Iterator** (use the language's built-in).
- Stable class hierarchy, many operations? **Visitor** (or pattern matching).
- Need undo or snapshot? **Memento**, perhaps with Command.

**Real-world example.** A web API: middleware chain handles auth and logging; an in-process dispatcher (mediator) routes `CreateInvoice` to its handler; the handler streams results with an iterator; an invoice AST rendering uses a visitor for PDF and HTML; and an invoice editor keeps mementos for draft undo.

## Going deeper

### Chain of Responsibility: before and after
```python
# BEFORE: one function with every cross-cutting check, impossible to reorder or reuse
def handle(req):
    if not req.headers.get("Authorization"): return Response(401)
    if rate_counter[req.ip] > 100:           return Response(429)
    if not valid(req.body):                  return Response(400)
    log.info("ok %s", req.path)
    return route(req)

# AFTER: each stage is a middleware; the chain is assembled from configuration
Handler = Callable[[Request], Response]
Middleware = Callable[[Handler], Handler]

def auth(next_: Handler) -> Handler:
    def h(req):
        return Response(401) if "Authorization" not in req.headers else next_(req)
    return h

def rate_limit(next_: Handler) -> Handler:
    def h(req):
        rate_counter[req.ip] += 1
        return Response(429) if rate_counter[req.ip] > 100 else next_(req)
    return h

def build(final: Handler, *mws: Middleware) -> Handler:
    for mw in reversed(mws):        # first listed runs first
        final = mw(final)
    return final

app = build(route, auth, rate_limit, validate)
```
```csharp
// ASP.NET Core: order is the contract
app.UseExceptionHandler("/error");   // outermost: catches everything below
app.UseHttpsRedirection();
app.UseAuthentication();             // before authorisation
app.UseAuthorization();
app.MapControllers();                // terminal
```

### Mediator: before and after
```csharp
// BEFORE: controller knows five collaborators and the order of calls
public class OrdersController(IPricing p, IStock s, IOrders o, IEmail e, IAudit a) { ... }

// AFTER: it knows a dispatcher and a request type
public record PlaceOrder(Guid CustomerId, Sku Sku) : IRequest<OrderId>;

public class PlaceOrderHandler(IPricing p, IStock s, IOrders o) : IRequestHandler<PlaceOrder, OrderId>
{
    public async Task<OrderId> Handle(PlaceOrder r, CancellationToken ct) { /* orchestration here */ }
}
// controller: return await _mediator.Send(new PlaceOrder(id, sku), ct);
```
```python
# A hand-rolled dispatcher is only a dictionary
class Mediator:
    def __init__(self): self._handlers: dict[type, Callable] = {}
    def register(self, cmd_type, handler): self._handlers[cmd_type] = handler
    def send(self, cmd):  return self._handlers[type(cmd)](cmd)
```
Cross-cutting behaviour attaches naturally here: wrap `send` with a validation behaviour, a transaction behaviour and logging, which is Chain of Responsibility again.

### Iterator: before and after, with laziness measured
```python
# BEFORE: loads a 10 GB file into a list, then filters
def error_lines(path):
    lines = open(path).readlines()            # memory spike
    return [l for l in lines if "ERROR" in l]

# AFTER: generator pipeline, constant memory
def read_lines(path):
    with open(path) as f:
        yield from f
def errors(lines):
    return (l for l in lines if "ERROR" in l)

first_ten = list(itertools.islice(errors(read_lines("app.log")), 10))   # stops reading after ten hits
```
```csharp
// BEFORE: materialises pages, then returns
public List<Order> AllOrders() { var all = new List<Order>(); /* fetch every page */ return all; }

// AFTER: streams page by page; the consumer controls how far to go
public async IAsyncEnumerable<Order> AllOrdersAsync([EnumeratorCancellation] CancellationToken ct = default)
{
    for (var page = 0; ; page++)
    {
        var batch = await _api.GetPageAsync(page, ct);
        if (batch.Count == 0) yield break;
        foreach (var o in batch) yield return o;
    }
}
// await foreach (var o in svc.AllOrdersAsync()) { ... break when satisfied }
```
Gotcha: a generator's code runs only when iterated, so exceptions (such as a missing file) appear at the first `next()`, not at the call.

### Visitor: before and after
```python
# BEFORE: each new operation edits every node class
class Num:
    def eval(self): ...
    def to_string(self): ...
    def to_json(self): ...          # the class grows with every operation

# AFTER (classic double dispatch): operations live outside nodes
class Num:
    def __init__(self, v): self.v = v
    def accept(self, vis): return vis.visit_num(self)
class Add:
    def __init__(self, l, r): self.l, self.r = l, r
    def accept(self, vis): return vis.visit_add(self)

class Eval:
    def visit_num(self, n): return n.v
    def visit_add(self, a): return a.l.accept(self) + a.r.accept(self)
class Show:
    def visit_num(self, n): return str(n.v)
    def visit_add(self, a): return f"({a.l.accept(self)} + {a.r.accept(self)})"

tree = Add(Num(1), Add(Num(2), Num(3)))
print(tree.accept(Eval()), tree.accept(Show()))     # 6 (1 + (2 + 3))
```
```csharp
// Modern C#: a sealed hierarchy and a switch expression; the compiler warns when a case is missing
public abstract record Expr;
public sealed record Num(int V) : Expr;
public sealed record Add(Expr L, Expr R) : Expr;

static int Eval(Expr e) => e switch
{
    Num n => n.V,
    Add a => Eval(a.L) + Eval(a.R),
    _ => throw new NotSupportedException()   // abstract records are not exhaustive-checked; prefer a closed hierarchy in F# or Java sealed interfaces
};
```

### Memento: before and after
```csharp
// BEFORE: the caretaker copies public fields, breaking encapsulation, and the form can be mutated afterwards
var backup = new Form { Name = form.Name, Items = form.Items };   // Items list shared!

// AFTER: opaque, immutable snapshot taken by the originator
public sealed class Form
{
    private string _name = ""; private List<string> _items = new();
    public Snapshot Save() => new(_name, _items.ToImmutableList());
    public void Restore(Snapshot s) { _name = s.Name; _items = s.Items.ToList(); }
    public sealed record Snapshot(string Name, ImmutableList<string> Items);
}
```
Pair this with Command for large documents: store inverse commands for cheap operations and mementos at checkpoints (for instance every 50 commands).

### Where they live in frameworks
| Pattern | Examples |
|---|---|
| Chain of Responsibility | ASP.NET Core middleware, Django middleware, Spring `FilterChain`, Express, logging handler chains in Python `logging`, .NET `DelegatingHandler` |
| Mediator | MediatR and Mediator source generator, Spring `ApplicationEventPublisher` for in-process commands, Redux store, Django signals (loosely) |
| Iterator | `IEnumerable<T>`, `IAsyncEnumerable<T>`, Python generators, Java `Iterator` and `Stream`, EF Core and Django `QuerySet` lazy evaluation |
| Visitor | Roslyn `CSharpSyntaxWalker`, `System.Linq.Expressions.ExpressionVisitor`, Python `ast.NodeVisitor`, Java `FileVisitor` |
| Memento | Browser history state, VM snapshots, game save files, EF Core `OriginalValues`, Event Sourcing snapshots |

```mermaid
sequenceDiagram
    participant C as Client
    participant A as AuthMw
    participant R as RateLimitMw
    participant H as Endpoint
    C->>A: request
    A->>R: next()
    R->>H: next()
    H-->>R: response
    R-->>A: response
    A-->>C: response
```
A pipeline is symmetrical: each stage sees the request on the way in and the response on the way out, which is what makes timing, error handling and compression possible as middleware.

### Variations
- **Chain forms:** first-handler-wins (classic), all-handle (pipeline), and a short-circuit pipeline where a stage may stop.
- **Mediator versus message bus:** an in-process mediator is synchronous and typed; a bus crosses process boundaries and is asynchronous.
- **External versus internal iterators:** `for` loops pull; `forEach` callbacks and reactive streams push.
- **Acyclic and reflective visitors:** C# `dynamic` dispatch or `Accept` via reflection reduce boilerplate but give up compile-time checks.
- **Snapshot strategies:** full copy, copy-on-write, diff, persistent immutable structures.

### Pitfalls and anti-patterns
- **Order bugs in chains:** CORS after authentication rejects preflight requests; exception handler placed inside the chain misses upstream errors.
- **Silent fall-through:** no handler matched and the request is dropped or returns an unhelpful default. Add a terminal handler.
- **Mediator as hidden spaghetti:** every call routed through `Send`, with handlers calling `Send` for other handlers. Treat deep handler-to-handler chains as a design smell.
- **Multiple enumeration:** iterating a lazy LINQ query twice runs the database query twice.
- **Mutating during iteration:** `RuntimeError: dictionary changed size during iteration` in Python, `InvalidOperationException` in .NET.
- **Visitor on a changing hierarchy:** each new node breaks every visitor; use it only when the node set is stable.
- **Unbounded mementos:** infinite undo grows without limit; cap depth or compress.

### Related patterns compared
| Pattern | Coordination style | Knows about |
|---|---|---|
| Chain of Responsibility | Linear, one way, ordered | Only the next handler |
| Mediator | Hub and spoke, two way | All colleagues |
| Observer | Broadcast, one way | Subscriber list (via interface) |
| Command | Request object | Receiver |
| Visitor | Operation across a structure | Every element type |
| Interpreter | Evaluate a grammar tree | Node classes (often with Visitor) |

### Senior interview angles
- "Why does middleware order matter? Give a bug." Authorization before authentication always fails; exception handling must be first to see downstream throws.
- "MediatR is a service locator in disguise: agree or disagree?" Argue both: handlers are discoverable and cross-cutting behaviours are neat, but the call graph hides and runtime failures replace compile-time ones.
- "How does `yield` work internally?" The compiler generates a state machine class implementing `IEnumerator`; locals become fields and `MoveNext` resumes at the saved state. Python's generators suspend their frame.
- "Visitor versus pattern matching: pick one for a compiler." Matching on sealed hierarchies for compact code; visitors when you need extensible third-party operations or a pre-existing OO tree.
- "How would you implement undo for a text editor with a million edits?" Command history with periodic mementos, coalesce consecutive keystrokes, and persistent data structures.

## Key points
- Chain of Responsibility passes a request along ordered handlers; middleware pipelines are the everyday form.
- Mediator centralises interactions among peers but risks becoming a god object.
- Iterator is built into modern languages; generators give lazy, memory-efficient traversal.
- Visitor adds operations without editing element classes, at the cost of adding new element types.
- Pattern matching over records or sealed hierarchies is a lighter alternative to Visitor.
- Memento snapshots state without breaking encapsulation; keep snapshots immutable and bounded.
- Memento stores state; Command stores operations; they often cooperate for undo.

## Quiz
Q: Which framework feature is a direct example of Chain of Responsibility?
- [ ] A dependency injection container
- [x] ASP.NET Core or Express middleware pipelines
- [ ] A database index

Why: Each middleware may handle the request or pass it to the next component.

Q: What is the main trade-off of the Visitor pattern?
- [ ] New operations are hard to add
- [x] New element types require changing every visitor
- [ ] It cannot be used with trees

Why: Visitor makes operations easy to add and element types hard to add.

Q: What is a key benefit of generator-based iterators?
- [ ] They load the entire collection into memory first
- [ ] They prevent concurrent access
- [x] They produce elements lazily, on demand

Why: Lazy production supports huge or infinite sequences without materialising them.

Q: In Memento, what is the caretaker's role?
- [ ] It modifies the snapshot contents
- [x] It stores mementos without inspecting or changing them
- [ ] It generates the state snapshot

Why: The originator creates and reads snapshots; the caretaker merely holds them, preserving encapsulation.

Q: Why does enumerating a lazy LINQ query twice often hurt performance?
- [ ] LINQ caches the first result permanently
- [x] The deferred query is executed again on each enumeration, such as hitting the database twice
- [ ] The second enumeration always throws an exception

Why: Deferred execution means the pipeline reruns unless you materialise it with ToList or similar.

Q: Which middleware ordering is correct in an ASP.NET Core pipeline?
- [ ] UseAuthorization before UseAuthentication
- [x] UseAuthentication before UseAuthorization
- [ ] Endpoints before the exception handler

Why: Authorization needs an authenticated identity, and the exception handler must wrap later stages to catch their errors.
