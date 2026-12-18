<!-- part: Design Patterns (GoF) -->
# Structural Patterns
> Structural patterns describe how classes and objects are assembled into larger structures while keeping those structures flexible and efficient.

## Overview
Structural patterns deal with relationships between objects. Seven are covered here: Adapter, Decorator, Facade, Proxy, Composite, Bridge and Flyweight. Several look alike on a class diagram, since all involve one object wrapping or referencing another, so the key to telling them apart is **intent**.

| Pattern | Intent in one line |
|---|---|
| Adapter | Make an incompatible interface fit the one you need |
| Decorator | Add behaviour to an object dynamically |
| Facade | Offer a simple interface to a complex subsystem |
| Proxy | Control access to an object |
| Composite | Treat individual objects and trees uniformly |
| Bridge | Decouple an abstraction from its implementation |
| Flyweight | Share fine-grained objects to save memory |

```mermaid
flowchart LR
    W["Wrapping patterns"] --> A["Adapter: changes interface"]
    W --> D["Decorator: adds behaviour, same interface"]
    W --> P["Proxy: controls access, same interface"]
    W --> F["Facade: simplifies a subsystem"]
```

## Adapter
**Intent:** convert the interface of a class into another that clients expect.

**Problem:** you need to use a third-party library or legacy component whose interface does not match your code, and you cannot or should not change it.

```mermaid
classDiagram
    class PaymentGateway {
        +charge(amount)
    }
    class StripeAdapter {
        +charge(amount)
    }
    class StripeSdk {
        +createCharge(cents, currency)
    }
    PaymentGateway <|.. StripeAdapter
    StripeAdapter --> StripeSdk
```

```python
class StripeAdapter:                       # implements PaymentGateway
    def __init__(self, sdk): self._sdk = sdk
    def charge(self, amount):
        return self._sdk.create_charge(int(amount * 100), "usd")
```

The adapter translates calls and data formats. It is the workhorse behind anti-corruption layers (Chapter 15) and ports-and-adapters architecture (Chapter 12). **Trade-off:** an extra class per integration, but your domain stays independent of vendor APIs. Do not use it when you could simply change the interface you own.

## Decorator
**Intent:** attach additional responsibilities to an object dynamically, offering a flexible alternative to subclassing.

**Problem:** you want to layer optional behaviours (logging, caching, retry, encryption) without a subclass for each combination.

A decorator implements the same interface as the component and holds a reference to another component, forwarding calls and adding behaviour before or after.

```mermaid
classDiagram
    class DataSource {
        +read()
    }
    class FileSource {
        +read()
    }
    class SourceDecorator {
        +read()
    }
    class EncryptedSource {
        +read()
    }
    class CachedSource {
        +read()
    }
    DataSource <|.. FileSource
    DataSource <|.. SourceDecorator
    SourceDecorator <|-- EncryptedSource
    SourceDecorator <|-- CachedSource
    SourceDecorator o-- DataSource
```

```csharp
public class LoggingRepository : IOrderRepository
{
    private readonly IOrderRepository _inner;
    private readonly ILogger _log;
    public LoggingRepository(IOrderRepository inner, ILogger log)
        => (_inner, _log) = (inner, log);

    public Order? Get(Guid id)
    {
        _log.LogInformation("Loading {Id}", id);
        return _inner.Get(id);
    }
}
```

Decorators stack: `new Cached(new Logging(new SqlRepo()))`. Python's function decorators (`@lru_cache`, `@retry`) are the same idea at function level. ASP.NET Core middleware and Java's `BufferedReader` over `FileReader` are classic examples. **Trade-off:** many small wrapper objects and order-sensitive stacking; debugging shows deep call stacks.

## Facade
**Intent:** provide a unified, simpler interface to a set of interfaces in a subsystem.

**Problem:** clients must coordinate many classes to achieve one common task, learning internals they should not care about.

```python
class VideoConverter:                      # facade
    def convert(self, path, fmt):
        codec = CodecFactory.for_format(fmt)
        data = AudioMixer().fix(VideoFile(path).read())
        return Encoder(codec).encode(data)
```

A facade does not hide the subsystem; advanced users may still reach in. Application services in layered architectures and SDK "client" classes are facades. **Risk:** a facade can grow into a "god object" that does everything. Keep it focused on use cases.

## Proxy
**Intent:** provide a surrogate or placeholder for another object to control access to it.

Proxy shares the interface with the real subject. Variants:
- **Virtual proxy:** lazy creation of an expensive object (lazy-loaded images, ORM lazy loading).
- **Protection proxy:** checks permissions before delegating.
- **Remote proxy:** local representative of a remote object, such as a generated gRPC or REST client stub.
- **Caching and logging proxy:** intercept calls transparently.
- **Smart reference:** counting or locking.

```csharp
public class AuthorizedDocument : IDocument
{
    private readonly IDocument _real;
    private readonly IUser _user;
    public AuthorizedDocument(IDocument real, IUser user)
        => (_real, _user) = (real, user);

    public string Read() =>
        _user.CanRead ? _real.Read() : throw new UnauthorizedAccessException();
}
```

Decorator and Proxy are structurally almost identical. The difference is purpose: a decorator adds functionality the client opts into; a proxy controls access or lifecycle and is usually invisible to the client. Dynamic proxies (Castle DynamicProxy, Python `__getattr__`) power ORMs, AOP and mocking frameworks. Reverse proxies and API gateways apply the same idea at network scale.

## Composite
**Intent:** compose objects into tree structures and let clients treat single objects and compositions uniformly.

```mermaid
classDiagram
    class Component {
        +size()
    }
    class File {
        +size()
    }
    class Folder {
        +size()
        +add(c)
    }
    Component <|-- File
    Component <|-- Folder
    Folder o-- Component
```

```python
class File:
    def __init__(self, n): self._n = n
    def size(self): return self._n

class Folder:
    def __init__(self): self._items = []
    def add(self, c): self._items.append(c)
    def size(self): return sum(i.size() for i in self._items)
```

The client calls `size()` without caring whether it holds a file or a folder tree. Examples: file systems, UI component trees, organisation charts, expression trees, menu structures, nested pricing bundles. **Trade-off:** it can make the type system too permissive (a file with `add`), so decide whether child-management methods belong on the common interface or only on the composite.

## Bridge
**Intent:** decouple an abstraction from its implementation so the two can vary independently.

**Problem:** you have two dimensions of variation, for example report types (sales, inventory) and output technologies (PDF, HTML). Subclassing every combination causes class explosion.

Split into two hierarchies: the abstraction holds a reference to an implementor interface.

```csharp
public interface IRenderer { string Render(string text); }
public class HtmlRenderer : IRenderer { public string Render(string t) => $"<p>{t}</p>"; }

public abstract class Report
{
    protected readonly IRenderer Renderer;
    protected Report(IRenderer r) => Renderer = r;
    public abstract string Produce();
}
public class SalesReport : Report
{
    public SalesReport(IRenderer r) : base(r) { }
    public override string Produce() => Renderer.Render("Sales ...");
}
```

Bridge looks like Strategy; the difference is scale and intent. Bridge is structural and set up at design time, separating two whole hierarchies; Strategy is behavioural and selects an algorithm. Use it when both dimensions are expected to grow. Examples: JDBC and ADO.NET drivers, cross-platform UI toolkits, logging abstractions with provider back ends.

## Flyweight
**Intent:** use sharing to support large numbers of fine-grained objects efficiently.

**Problem:** millions of similar objects exhaust memory. The pattern splits state into **intrinsic** (shared, immutable, stored in the flyweight) and **extrinsic** (context-specific, passed in by the caller).

```python
class GlyphFactory:
    _cache = {}
    @classmethod
    def get(cls, char, font):
        return cls._cache.setdefault((char, font), Glyph(char, font))
```

A text editor stores one `Glyph` object per character and font, and each position holds a reference plus its coordinates. Other examples: .NET string interning, Python small-integer caching, tile maps and particle systems in games, and shared style objects. **Trade-off:** complexity and the need for immutable shared state; apply only after profiling shows memory pressure.

## Choosing between look-alikes
- Need to change the interface? **Adapter.**
- Need to add behaviour, same interface, stackable? **Decorator.**
- Need to control access or defer creation, same interface? **Proxy.**
- Need to simplify a subsystem for common tasks? **Facade.**
- Need trees treated uniformly? **Composite.**
- Two independent hierarchies? **Bridge.**
- Too many similar objects? **Flyweight.**

## Key points
- Structural patterns organise objects into larger flexible structures; intent separates look-alikes.
- Adapter translates an incompatible interface and protects your domain from vendor APIs.
- Decorator stacks behaviours on the same interface; Proxy controls access to the real subject.
- Facade simplifies a subsystem but should not become a god object.
- Composite lets clients treat leaves and trees uniformly.
- Bridge separates two dimensions of variation, avoiding class explosion.
- Flyweight shares immutable intrinsic state to save memory, applied after measurement.

## Quiz
Q: What distinguishes Adapter from Decorator?
- [x] Adapter changes the interface; Decorator keeps the interface and adds behaviour
- [ ] Adapter adds caching; Decorator adds security
- [ ] They are identical in intent

Why: Adapter exists to make interfaces compatible, while Decorator layers responsibilities on the same interface.

Q: Which pattern lets you treat a folder and a file through the same interface?
- [ ] Facade
- [x] Composite
- [ ] Flyweight

Why: Composite builds part-whole trees where leaves and containers share a component interface.

Q: A lazy-loading ORM entity that fetches related data only when accessed is an example of which pattern?
- [ ] Bridge
- [ ] Adapter
- [x] Proxy (virtual proxy)

Why: A virtual proxy defers creating or loading an expensive object until it is needed.

Q: What does Flyweight split object state into?
- [ ] Public and private state
- [x] Intrinsic (shared) and extrinsic (supplied by context) state
- [ ] Persistent and transient state

Why: Sharing the intrinsic part across many objects is how the pattern saves memory.
