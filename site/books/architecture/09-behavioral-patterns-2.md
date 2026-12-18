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

The technique is **double dispatch**: `accept` selects the node type, then the visitor method selects the operation. **Trade-off:** adding a new *operation* is easy (a new visitor), but adding a new *element type* forces changes to every visitor. This is the expression problem. Modern languages offer alternatives: C# `switch` expressions with pattern matching over records, Python 3.10 `match` statements, and sealed class hierarchies with exhaustive checks, which achieve similar results with less ceremony.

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
