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

**How it flows — Adapter translating a call**

```mermaid
flowchart LR
  C["Domain code<br/>gateway.charge(19.99)"]:::input --> I["PaymentGateway<br/>interface you own"]:::data
  I --> A["StripeAdapter<br/>translates call and units"]:::logic
  A --> T["Convert<br/>19.99 to 1999 cents, 'usd'"]:::step
  T --> S["StripeSdk<br/>create_charge(cents, currency)"]:::step
  S -->|ok| R["Result mapped back<br/>to your ChargeResult"]:::output
  S -->|SDK exception| E["Translate error<br/>to PaymentFailed"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The domain only knows its own interface; the adapter converts arguments, results and errors in both directions.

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

**How it flows — stacked decorators**

```mermaid
flowchart LR
  C["Caller<br/>repo.Get(id)"]:::input --> CA["CachedRepository<br/>check cache first"]:::logic
  CA -->|hit| H["Return cached Order"]:::output
  CA -->|miss| LG["LoggingRepository<br/>log 'Loading id'"]:::step
  LG --> SQ["SqlRepository<br/>SELECT from database"]:::data
  SQ --> BK["Order returns up the chain"]:::step
  BK --> ST["Cache stores result<br/>then returns to caller"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Each wrapper implements the same interface and forwards to the next, adding behaviour before or after; order matters, since a cache hit skips the inner layers entirely.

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

**How it flows — protection proxy**

```mermaid
flowchart LR
  C["Client<br/>doc.Read()"]:::input --> P["AuthorizedDocument<br/>same IDocument interface"]:::logic
  P --> Q{"user.CanRead?"}:::logic
  Q -->|yes| R["Real document<br/>Read() executes"]:::data
  R --> OUT["Content returned<br/>client unaware of proxy"]:::output
  Q -->|no| X["UnauthorizedAccessException<br/>real object never touched"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The proxy decides whether the call reaches the real subject at all, which is the key difference from a decorator that always forwards.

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

## Going deeper

### Adapter: before and after
```python
# BEFORE: domain code speaks the vendor's dialect and units
class CheckoutService:
    def pay(self, order):
        resp = stripe.Charge.create(amount=int(order.total * 100), currency="usd",
                                    source=order.token)        # vendor type leaks
        if resp["status"] != "succeeded":                     # vendor strings leak
            raise RuntimeError(resp["failure_message"])

# AFTER: the domain owns the port; the adapter owns the translation
class PaymentGateway(Protocol):
    def charge(self, amount: Decimal, token: str) -> PaymentResult: ...

class StripeAdapter:
    def charge(self, amount, token):
        try:
            c = stripe.Charge.create(amount=int(amount * 100), currency="usd", source=token)
            return PaymentResult(ok=True, reference=c["id"])
        except stripe.error.CardError as e:
            return PaymentResult(ok=False, reason=e.user_message)
```
```csharp
// Object adapter versus class adapter: prefer holding the adaptee (composition)
public sealed class LegacyTaxAdapter(LegacyTaxEngine engine) : ITaxCalculator
{
    public Money Calculate(Money net, Region r) =>
        Money.FromCents(engine.CalcTaxCents((int)net.Cents, r.LegacyCode));
}
```

### Decorator: before and after
```python
# BEFORE: logging, caching and retry tangled into the repository
class UserRepo:
    def get(self, uid):
        log.info("get %s", uid)
        if uid in self._cache: return self._cache[uid]
        for attempt in range(3):
            try:
                u = self._db.fetch(uid); self._cache[uid] = u; return u
            except TimeoutError:
                time.sleep(2 ** attempt)

# AFTER: each concern is a wrapper with the same interface, composed at startup
class CachedRepo:
    def __init__(self, inner): self._inner, self._cache = inner, {}
    def get(self, uid):
        if uid not in self._cache:
            self._cache[uid] = self._inner.get(uid)
        return self._cache[uid]

class RetryingRepo:
    def __init__(self, inner, attempts=3): self._inner, self._n = inner, attempts
    def get(self, uid):
        for i in range(self._n):
            try: return self._inner.get(uid)
            except TimeoutError:
                if i == self._n - 1: raise
                time.sleep(2 ** i)

repo = CachedRepo(RetryingRepo(SqlUserRepo(db)))   # cache outermost: hits skip retries entirely
```
In ASP.NET Core, decorators are registered with Scrutor (`services.Decorate<IOrderRepository, LoggingRepository>()`); in Spring use `@Primary` wrappers or AOP; Python function decorators wrap callables with `functools.wraps` to preserve metadata.

### Facade, Proxy and Composite: before and after
```csharp
// BEFORE: every controller repeats the multi-step dance
var cust = _customers.Find(id);
var stock = _inventory.Check(sku);
var price = _pricing.Quote(sku, cust.Tier);
var order = _orders.Create(cust, sku, price);
_events.Publish(new OrderCreated(order.Id));

// AFTER: a facade exposes the use case, the subsystem classes remain public for special cases
public class OrderingFacade(ICustomers c, IInventory i, IPricing p, IOrders o, IEvents e)
{
    public OrderId Place(CustomerId id, Sku sku) { /* the same five steps, in one tested place */ }
}
```
```python
# Virtual proxy: expensive object created on first use
class LazyReport:
    def __init__(self, loader): self._loader, self._real = loader, None
    def render(self):
        if self._real is None:
            self._real = self._loader()          # hit the database only now
        return self._real.render()
```
```csharp
// Composite with a safe interface: leaves cannot be given children
public interface IMenuItem { decimal Price { get; } }
public record Dish(string Name, decimal Price) : IMenuItem;
public class Combo(string name, IEnumerable<IMenuItem> items) : IMenuItem
{
    public decimal Price => items.Sum(i => i.Price) * 0.9m;   // composites can nest combos
}
```

### Bridge and Flyweight: before and after
```python
# BEFORE: N x M classes
class PdfSalesReport: ...
class HtmlSalesReport: ...
class PdfInventoryReport: ...
class HtmlInventoryReport: ...

# AFTER: N + M classes; adding Markdown touches one class
class Report:
    def __init__(self, renderer): self.renderer = renderer
class SalesReport(Report):
    def produce(self): return self.renderer.render("Sales", self.rows())
class InventoryReport(Report):
    def produce(self): return self.renderer.render("Inventory", self.rows())
```
```python
# Flyweight: measuring the benefit
import sys
class Tree:                       # before: every tree stores its own heavy model
    def __init__(self, x, y, model): self.x, self.y, self.model = x, y, model.copy()
class TreeType:                   # after: shared, immutable intrinsic state
    def __init__(self, name, mesh): self.name, self.mesh = name, mesh
class PlacedTree:
    __slots__ = ("x", "y", "kind") # extrinsic state only, 3 slots instead of a dict
    def __init__(self, x, y, kind): self.x, self.y, self.kind = x, y, kind
```
With 1,000,000 trees and a 2 MB mesh, copying costs about 2 TB; sharing costs 2 MB plus a few dozen bytes per tree.

### How these appear in frameworks
| Pattern | Examples |
|---|---|
| Adapter | `StreamReader` over a `Stream`; Django database backends; Spring `HandlerAdapter`; `IAsyncEnumerable` to `IObservable` bridges |
| Decorator | `GZipStream`, `BufferedStream`; ASP.NET `DelegatingHandler`; Python `@property`, `@lru_cache`; Spring `Cacheable` via proxy |
| Facade | `HttpClient`, `File.ReadAllText`, Django `QuerySet`, Spring `JdbcTemplate`, `requests` over `urllib3` |
| Proxy | EF Core lazy-loading proxies, Castle DynamicProxy, Spring AOP and `@Transactional`, Django `SimpleLazyObject`, gRPC stubs |
| Composite | WPF visual tree, Django form fields and formsets, `Path` tree in `System.IO` APIs, ASP.NET `HealthCheck` aggregation |
| Bridge | ADO.NET `DbConnection` abstractions, `ILogger` providers, SQLAlchemy dialects |
| Flyweight | `string.Intern`, Java `Integer.valueOf` cache, Python interned strings and small ints, `Enum` members |

```mermaid
sequenceDiagram
    participant C as Client
    participant Ca as CachedRepo
    participant R as RetryingRepo
    participant S as SqlUserRepo
    C->>Ca: get(42)
    Ca->>R: get(42) on miss
    R->>S: get(42)
    S-->>R: timeout
    R->>S: get(42) retry
    S-->>R: User
    R-->>Ca: User
    Ca-->>C: User (now cached)
```

### Variations
- **Two-way adapter** implements both interfaces so old and new code can share an object during migration.
- **Static versus dynamic proxy:** hand-written wrappers are explicit and debuggable; runtime-generated proxies (AOP) remove boilerplate but require virtual members or interfaces and obscure stack traces.
- **Composite with visitor:** traverse the tree with operations kept outside the node classes (Chapter 9).
- **Facade layers:** an SDK might have a high-level facade for 90 percent of use and a low-level client for the rest.

### Pitfalls and anti-patterns
- **Leaky adapter:** returning vendor exceptions or types from the port. If the domain imports the SDK namespace, the adapter has failed.
- **Decorator soup:** eight wrappers with order dependencies and an inheritance of `if` checks inside each. Collapse related ones.
- **Facade as god class:** hundreds of methods; split by use case or bounded context.
- **Transparent proxies that lie:** lazy-loading proxies throw `LazyInitializationException` or run queries during serialisation (the N+1 problem). Make loading explicit where it matters.
- **Composite everywhere:** forcing a tree abstraction on data that is flat.
- **Premature Flyweight:** shared state that later needs mutation introduces subtle aliasing bugs. Make it immutable or skip it.

### Related patterns compared
| Pattern | Interface relation | Purpose | Visible to client? |
|---|---|---|---|
| Adapter | Different from target | Compatibility | Yes, client sees the target interface |
| Decorator | Same as wrapped | Add responsibility | Yes, client chooses it |
| Proxy | Same as subject | Control access or creation | Usually no |
| Facade | New, simpler | Reduce complexity | Yes |
| Bridge | Two hierarchies | Independent variation | Designed up front |
| Composite | Uniform leaf and node | Tree treatment | Yes |
| Flyweight | Same | Memory | Hidden via factory |

### Senior interview angles
- "Adapter or Facade?" Adapter changes one interface to match another; Facade creates a new, simpler one over many classes.
- "Decorator versus middleware versus AOP?" All wrap calls; middleware is a decorator pipeline for requests, AOP weaves it declaratively via proxies.
- "Why does `@Transactional` not work on self-invocation in Spring?" The proxy intercepts external calls only; a call within `this` bypasses it.
- "What causes the N+1 problem with lazy proxies?" Each uninitialised association triggers its own query; fix with eager joins or projection.
- "How would you migrate from one payment vendor to another with no downtime?" Adapter behind a port, a routing decorator for percentage-based rollout, and shadow calls for comparison.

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

Q: In a stack of repository decorators, why might the cache wrapper be placed outermost?
- [ ] Caches must always be the first class constructed
- [x] Cache hits then return immediately without triggering the inner retry or database logic
- [ ] The compiler requires caches to wrap retries

Why: Decorator order determines which work is skipped; an outer cache avoids needless inner calls.

Q: Why does a Spring method calling another @Transactional method on this bypass the transaction?
- [ ] Transactions are disabled for private fields
- [x] The proxy only intercepts calls arriving from outside, and a self-call skips it
- [ ] Spring forbids nested transactions

Why: Proxy-based AOP wraps the bean, so internal calls never pass through the wrapper.
