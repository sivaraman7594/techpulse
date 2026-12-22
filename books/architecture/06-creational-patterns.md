<!-- part: Design Patterns (GoF) -->
# Creational Patterns
> Creational patterns control how objects are created so that code does not depend on concrete classes or construction details.

## What creational patterns do
Object creation looks trivial (`new Foo()`) until it spreads. Hard-coded constructors couple callers to concrete classes, make testing difficult and scatter configuration logic. Creational patterns isolate and centralise creation. This chapter covers five from the Gang of Four catalogue: Singleton, Factory Method, Abstract Factory, Builder and Prototype.

```mermaid
flowchart TD
    A["Need an object"] --> B{"Only one instance?"}
    B -- "Yes" --> S["Singleton"]
    B -- "No" --> C{"Family of related objects?"}
    C -- "Yes" --> AF["Abstract Factory"]
    C -- "No" --> D{"Many construction options?"}
    D -- "Yes" --> BU["Builder"]
    D -- "No" --> E{"Copy existing?"}
    E -- "Yes" --> P["Prototype"]
    E -- "No" --> FM["Factory Method"]
```

## Singleton
**Intent:** guarantee a class has exactly one instance and provide a global access point.

**Problem:** some resources are naturally unique within a process: a configuration cache, a logger, a hardware handle.

**Structure:** a private constructor, a static field holding the instance and a static accessor. Thread safety is the main concern: lazy initialisation must be safe under concurrency.

```csharp
public sealed class AppClock
{
    private static readonly Lazy<AppClock> _instance =
        new(() => new AppClock());
    public static AppClock Instance => _instance.Value;
    private AppClock() { }
    public DateTime Now => DateTime.UtcNow;
}
```

```python
class Config:
    _instance = None
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
```

In Python, a module-level object is usually the simplest singleton.

**Trade-offs:** Singleton is often called an anti-pattern because it hides dependencies, introduces global mutable state and makes unit tests interfere with each other. The modern alternative is to register the object with a dependency injection container with singleton lifetime: `services.AddSingleton<IClock, SystemClock>()`. You get one instance without static access, and tests inject a fake. Use a classic Singleton only for truly stateless or process-wide infrastructure. Remember that in a scaled-out cloud deployment, "one instance" means one per process, not one per system.

**How it flows — thread-safe lazy Singleton**

```mermaid
flowchart LR
  A["Thread 1 and Thread 2<br/>read AppClock.Instance"]:::input --> B["Lazy.Value<br/>takes internal lock"]:::step
  B --> C{"Already created?"}:::logic
  C -->|no, first caller| D["Run factory<br/>new AppClock() once"]:::step
  C -->|yes| E["Return cached object"]:::data
  D --> F["Store instance<br/>publish safely to all threads"]:::data
  F --> G["Same instance returned<br/>to every caller"]:::output
  E --> G
  G -.->|scaled out| H["One per process<br/>not one per system"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
`Lazy<T>` guarantees the factory runs once even when threads race; every caller then receives the same object, but only within one process.

## Factory Method
**Intent:** define an interface for creating an object but let subclasses (or a delegate) decide which class to instantiate.

**Problem:** a class needs to create objects whose concrete type it should not know, such as a document editor creating different document types or a logistics app creating different transport objects.

```mermaid
classDiagram
    class Creator {
        +createProduct()
        +operation()
    }
    class ConcreteCreatorA {
        +createProduct()
    }
    class Product {
        +use()
    }
    class ProductA {
        +use()
    }
    Creator <|-- ConcreteCreatorA
    Product <|-- ProductA
    Creator ..> Product
    ConcreteCreatorA ..> ProductA
```

```python
class Exporter:
    def export(self, data):
        writer = self.create_writer()      # factory method
        writer.write(data)

class CsvExporter(Exporter):
    def create_writer(self): return CsvWriter()

class JsonExporter(Exporter):
    def create_writer(self): return JsonWriter()
```

A frequent simplification is a **simple factory**, a static method with a switch on a key, or a dictionary mapping keys to constructors. It is not a GoF pattern but is often all you need. **When to use:** the creating code should not know concrete types, or you want to let subclasses or configuration decide. **When not:** if there is only one product type, a constructor is enough.

**How it flows — Factory Method**

```mermaid
flowchart LR
  C["Client<br/>exporter.export(data)"]:::input --> T["Exporter.export()<br/>template: same steps for all"]:::step
  T --> FM["create_writer()<br/>the factory method"]:::logic
  FM -->|CsvExporter| W1["CsvWriter"]:::data
  FM -->|JsonExporter| W2["JsonWriter"]:::data
  W1 --> WR["writer.write(data)<br/>via Writer interface"]:::step
  W2 --> WR
  WR --> O["File produced<br/>Exporter never named a concrete writer"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
The base class owns the algorithm and defers only the choice of product to the subclass.

## Abstract Factory
**Intent:** provide an interface for creating families of related objects without specifying their concrete classes.

**Problem:** you must ensure that products used together are compatible, such as UI widgets for one operating system theme, or a cloud abstraction where queue, storage and secrets clients must all belong to the same provider.

```mermaid
classDiagram
    class CloudFactory {
        +createQueue()
        +createStorage()
    }
    class AzureFactory
    class AwsFactory
    class Queue
    class Storage
    CloudFactory <|-- AzureFactory
    CloudFactory <|-- AwsFactory
    CloudFactory ..> Queue
    CloudFactory ..> Storage
```

```csharp
public interface ICloudFactory
{
    IQueue CreateQueue();
    IStorage CreateStorage();
}
public class AzureFactory : ICloudFactory
{
    public IQueue CreateQueue() => new ServiceBusQueue();
    public IStorage CreateStorage() => new BlobStorage();
}
```

The client holds an `ICloudFactory` and never mentions Azure or AWS. Swapping the family means swapping one object. **Trade-off:** adding a new product type (say `ISecrets`) forces changes to every factory. It is heavier than Factory Method; apply it only when family consistency matters.

**How it flows — Abstract Factory**

```mermaid
flowchart LR
  CFG["Config or startup<br/>provider = azure"]:::input --> SEL["Select factory<br/>AzureFactory or AwsFactory"]:::logic
  SEL --> F["ICloudFactory<br/>held by the client"]:::data
  F --> Q["CreateQueue()<br/>ServiceBusQueue"]:::step
  F --> S["CreateStorage()<br/>BlobStorage"]:::step
  Q --> U["Client uses IQueue and IStorage<br/>no provider names in code"]:::output
  S --> U
  SEL -.->|mixing families| X["Incompatible products<br/>prevented by one factory"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
One factory object decides the whole family, so a queue from one cloud can never be paired with storage from another.

## Builder
**Intent:** separate the construction of a complex object from its representation, so the same process can produce different results and construction is readable step by step.

**Problem:** the "telescoping constructor", where an object has many optional parameters and constructors with seven or eight arguments are unreadable and error-prone.

```csharp
var request = new HttpRequestBuilder()
    .Get("https://api.example.com/items")
    .WithHeader("Accept", "application/json")
    .WithTimeout(TimeSpan.FromSeconds(5))
    .Build();
```

```python
query = (QueryBuilder("orders")
         .where("status", "=", "open")
         .order_by("created_at")
         .limit(50)
         .build())
```

A fluent builder collects settings and validates them in `Build()`, ensuring the product is never half-constructed. An optional **director** encapsulates common recipes. You see the pattern in `StringBuilder`, `WebApplication.CreateBuilder`, SQL query builders, `UriBuilder` and test-data builders.

**When to use:** many optional parameters, immutable products, multi-step construction. **When not:** modern languages offer lighter alternatives: named and optional arguments in Python and C#, and C# `record` types with `init` properties and `with` expressions. If the object has three fields, skip the builder.

**How it flows — fluent Builder**

```mermaid
flowchart LR
  A["new HttpRequestBuilder()<br/>empty settings"]:::input --> B[".Get(url)<br/>set method and URL"]:::step
  B --> C[".WithHeader(...)<br/>add Accept header"]:::step
  C --> D[".WithTimeout(5s)<br/>optional setting"]:::step
  D --> E["Build()<br/>validate all settings"]:::logic
  E -->|valid| F["Immutable HttpRequest<br/>never half-built"]:::output
  E -->|missing URL| G["Throws at Build()<br/>fail early"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each fluent call stores one setting and returns the builder; validation happens once in `Build()`, so a half-constructed product cannot escape.

## Prototype
**Intent:** create new objects by copying an existing instance, the prototype.

**Problem:** construction is expensive (loading from disk or network) or the class to instantiate is only known at runtime, but you can obtain a configured example and clone it.

```python
import copy

class Report:
    def __init__(self, title, sections):
        self.title, self.sections = title, sections
    def clone(self):
        return copy.deepcopy(self)

template = Report("Monthly", ["Summary", "Details"])
march = template.clone()
march.title = "March"
```

The key technical point is **shallow versus deep copy**. A shallow copy shares nested references, so changing a list in the clone changes the original. A deep copy duplicates the whole graph but costs more and struggles with cycles. In C#, `MemberwiseClone` is shallow; `record` types offer `with` for non-destructive copies of immutable data, which has largely replaced hand-written clone methods. Prototype persists in game engines (spawning enemies from templates), document templates and configuration defaults.

## Choosing and combining
- **Singleton** is about *how many*; the others are about *how* and *which*.
- Factory Method uses inheritance; Abstract Factory uses composition and is frequently implemented with several factory methods.
- Builders and factories combine: a factory may return a configured builder.
- In practice, a dependency injection container acts as a general-purpose factory and singleton manager, which is why you write these patterns by hand less often than the book suggests. Chapter 10 covers it.

**Real-world example.** `ILoggerFactory` in .NET is a factory; `HttpClientFactory` creates and pools configured clients; Python's `logging.getLogger(name)` returns one shared logger per name (a keyed singleton registry); `pathlib` and `datetime` classes offer named factory constructors such as `datetime.fromisoformat`.

## Going deeper

### Singleton: before and after
```python
# BEFORE: hidden global; tests leak state into each other
class Settings:
    _inst = None
    def __new__(cls):
        if cls._inst is None:
            cls._inst = super().__new__(cls)
            cls._inst.debug = False
        return cls._inst

def charge(amount):
    if Settings().debug:            # hidden dependency
        return "dry-run"
    ...
# A test that sets Settings().debug = True poisons every later test.

# AFTER: one instance per process, but passed in
class Settings:
    def __init__(self, debug: bool = False): self.debug = debug

def charge(amount, settings: Settings):
    return "dry-run" if settings.debug else ...

settings = Settings()      # created once at the composition root
```

```csharp
// BEFORE: static accessor, impossible to fake
var now = AppClock.Instance.Now;

// AFTER: container-managed lifetime; .NET 8 even ships the abstraction
builder.Services.AddSingleton(TimeProvider.System);
public class TrialService(TimeProvider clock)
{
    public bool Expired(DateTimeOffset start) => clock.GetUtcNow() - start > TimeSpan.FromDays(14);
}
// Test: new FakeTimeProvider(...) from Microsoft.Extensions.TimeProvider.Testing
```

A thread-safety note for classic Singleton in Python: a module is imported once under the import lock, so module-level objects are safe to create, but the object's own state still needs locking if mutated by threads. In C#, `Lazy<T>` with the default `ExecutionAndPublication` mode guarantees one construction; double-checked locking written by hand needs `volatile` to be correct.

### Factory Method and simple factories: before and after
```python
# BEFORE: callers choose concrete classes and repeat the branching
def handle(msg):
    if msg.kind == "email": sender = SmtpSender(HOST)
    elif msg.kind == "sms": sender = TwilioSender(KEY)
    else: raise ValueError(msg.kind)
    sender.send(msg)

# AFTER: registry-based factory; new kinds register themselves, callers do not change
SENDERS: dict[str, Callable[[], Sender]] = {
    "email": lambda: SmtpSender(HOST),
    "sms":   lambda: TwilioSender(KEY),
}
def make_sender(kind: str) -> Sender:
    try:
        return SENDERS[kind]()
    except KeyError:
        raise ValueError(f"unknown sender {kind!r}") from None
```

```csharp
// .NET: keyed services (since .NET 8) are a built-in factory registry
builder.Services.AddKeyedSingleton<ISender, SmtpSender>("email");
builder.Services.AddKeyedSingleton<ISender, TwilioSender>("sms");

public class Dispatcher([FromKeyedServices("email")] ISender email) { ... }
// or resolve at runtime: provider.GetRequiredKeyedService<ISender>(kind)
```

### Abstract Factory: before and after
```python
# BEFORE: mixing products from different families produces runtime bugs
queue = AzureServiceBusQueue(...)
storage = S3Storage(...)          # compiles and runs, but credentials and regions disagree

# AFTER: a single factory guarantees a consistent family
class CloudFactory(Protocol):
    def queue(self) -> Queue: ...
    def storage(self) -> Storage: ...

class AwsFactory:
    def queue(self): return SqsQueue(region=self.region)
    def storage(self): return S3Storage(region=self.region)

def build_app(cloud: CloudFactory) -> App:
    return App(queue=cloud.queue(), storage=cloud.storage())
```

### Builder: before and after, with validation
```csharp
// BEFORE: telescoping constructor; which bool is which?
var m = new Mail("a@x.io", "b@x.io", null, null, "Hi", body, true, false, 3);

// AFTER: fluent builder validating in Build(); the product is immutable
public sealed record Mail(string From, string To, IReadOnlyList<string> Cc, string Subject, string Body, int Retries);

public sealed class MailBuilder
{
    private string? _from, _to, _subject, _body; private int _retries = 3;
    private readonly List<string> _cc = new();
    public MailBuilder From(string v) { _from = v; return this; }
    public MailBuilder To(string v) { _to = v; return this; }
    public MailBuilder Cc(string v) { _cc.Add(v); return this; }
    public MailBuilder Subject(string v) { _subject = v; return this; }
    public MailBuilder Body(string v) { _body = v; return this; }
    public Mail Build() =>
        _from is null || _to is null || _subject is null
            ? throw new InvalidOperationException("From, To and Subject are required")
            : new Mail(_from, _to, _cc, _subject, _body ?? "", _retries);
}
```
In Python a frozen `dataclass` with keyword-only arguments (`@dataclass(frozen=True, kw_only=True)`) often replaces a builder entirely; use `dataclasses.replace` for variants.

### Prototype: shallow versus deep, demonstrated
```python
import copy
template = {"title": "Monthly", "sections": ["Summary"]}
shallow = copy.copy(template)
shallow["sections"].append("Details")
print(template["sections"])     # ['Summary', 'Details']  <- original changed!

deep = copy.deepcopy(template)
deep["sections"].append("Extra")
print(template["sections"])     # still ['Summary', 'Details']
```
```csharp
public record Report(string Title, List<string> Sections);
var a = new Report("Monthly", new() { "Summary" });
var b = a with { Title = "March" };      // shallow: b.Sections is the same list as a.Sections
b.Sections.Add("Oops");                   // also changes a. Use ImmutableList to make it safe.
```

### Real-world usage
| Pattern | Framework examples |
|---|---|
| Singleton | `IServiceCollection.AddSingleton`, Spring `@Scope("singleton")` default, Django `settings`, Python `logging` root logger |
| Factory Method | `IHttpClientFactory`, `ILoggerFactory`, `Calendar.getInstance()`, Django `get_user_model()`, `datetime.fromisoformat` |
| Abstract Factory | `DbProviderFactory` in ADO.NET (creates connection, command and parameter objects for one provider), JDBC `DriverManager`, Django database backends |
| Builder | `WebApplication.CreateBuilder`, `StringBuilder`, `UriBuilder`, Java `StringBuilder` and `Stream.Builder`, SQLAlchemy `select().where().order_by()` |
| Prototype | `ICloneable` (discouraged), `copy` module, JavaScript `Object.create`, Spring `@Scope("prototype")` |

```mermaid
sequenceDiagram
    participant H as Handler
    participant F as IHttpClientFactory
    participant P as HandlerPool
    participant C as HttpClient
    H->>F: CreateClient(github)
    F->>P: get pooled handler for github
    P-->>F: SocketsHttpHandler
    F-->>H: new HttpClient wrapping handler
    H->>C: GetAsync(url)
```
`IHttpClientFactory` is a good case study: it creates cheap `HttpClient` objects but reuses the expensive handler, fixing both socket exhaustion from `new HttpClient()` in a loop and stale DNS from a static one.

### Variations
- **Static factory methods** (`Money.Of(10, "EUR")`, `TimeSpan.FromSeconds`) name constructors and can cache or validate.
- **Factory with DI:** `Func<string, ISender>` registered in the container, or `Lazy<T>` for deferred creation.
- **Fluent builder versus step builder:** a step builder uses interfaces to force required steps in order at compile time.
- **Object pool** is a close relative: reuse expensive instances (`ArrayPool<T>`, DB connection pools).
- **Dependency injection container** as a generalised abstract factory plus lifetime manager.

### Pitfalls and anti-patterns
- **Singleton as a global bag:** anything mutable and reachable from everywhere becomes an integration point nobody can reason about.
- **Captive dependency:** a singleton holding a scoped service (such as a DbContext) keeps it alive beyond its request. ASP.NET Core validates this in development with `ValidateScopes`.
- **Factory that returns `null` or an error code** instead of throwing; callers forget to check.
- **Parallel class hierarchies:** each new product needs a new factory subclass; use a registry or delegate instead.
- **Builder that can build invalid objects:** validation belongs in `Build()` or in the product's constructor, not in the caller's discipline.
- **Clone without a contract:** `ICloneable.Clone()` does not say whether it is shallow or deep, which is why .NET guidance advises against it.

### Related patterns compared
| Pattern | Chooses | Creation mechanism | Pick when |
|---|---|---|---|
| Singleton | How many | Static or container lifetime | One shared infrastructure object |
| Factory Method | Which subclass | Inheritance or delegate | Creator should not know concrete product |
| Abstract Factory | Which family | Object with several create methods | Products must match each other |
| Builder | How it is assembled | Stepwise, then `Build()` | Many options, immutable result |
| Prototype | Copy of what | Clone | Cheap copy beats expensive construction |
| Object Pool | Reuse | Lease and return | Creation cost high, state resettable |

### Senior interview angles
- "Why is `new HttpClient()` per request a bug, and how does the factory fix it?" Socket exhaustion and DNS caching; the factory pools handlers.
- "Singleton lifetime in DI versus the Singleton pattern?" Same one-instance outcome, but no static coupling and replaceable in tests.
- "Factory Method versus Abstract Factory?" One product via inheritance versus a family of products via composition.
- "How do you make a Singleton thread safe?" Eager static initialiser, `Lazy<T>`, or a module in Python; discuss why double-checked locking needs `volatile`.
- "Builder or named arguments?" With optional arguments and records the builder is rarely needed; keep it for multi-step construction, validation across fields and test data.

## Key points
- Creational patterns decouple callers from concrete classes and construction details.
- Singleton ensures one instance but hides dependencies; prefer a container-managed singleton lifetime.
- Factory Method delegates which class to create to subclasses or a delegate.
- Abstract Factory creates families of compatible objects, at the cost of more rigid extension.
- Builder tames complex or many-option construction with readable, validated steps.
- Prototype clones an existing object; understand shallow versus deep copy.
- Modern language features (records, named arguments, DI) often replace hand-built versions of these patterns.

## Quiz
Q: Why is a classic Singleton often criticised?
- [ ] It cannot be thread safe
- [x] It hides dependencies and introduces global state that complicates testing
- [ ] It requires multiple inheritance

Why: Static access hides what a class depends on and tests share the single instance.

Q: Which pattern creates families of related objects that must be used together?
- [ ] Builder
- [ ] Prototype
- [x] Abstract Factory

Why: Abstract Factory guarantees that products from one family, such as one cloud provider, are consistent.

Q: What problem is Builder designed to solve?
- [x] Complex construction with many optional parameters
- [ ] Ensuring only one instance exists
- [ ] Converting one interface to another

Why: Builder replaces telescoping constructors with readable, stepwise construction.

Q: What is a risk of Prototype's clone operation?
- [ ] It cannot copy primitive values
- [x] A shallow copy shares nested references with the original
- [ ] It requires a database connection

Why: Modifying shared nested objects in the clone changes the original unless a deep copy is made.

Q: What is a captive dependency in a dependency injection container?
- [ ] A singleton that is created eagerly at startup
- [x] A longer-lived service, such as a singleton, holding a shorter-lived one, such as a scoped DbContext
- [ ] A service registered twice under different keys

Why: The shorter-lived service is kept alive past its intended scope, causing stale state and concurrency bugs.

Q: Why does IHttpClientFactory improve on creating a new HttpClient per request?
- [ ] It makes requests faster by skipping TLS
- [x] It pools and recycles the underlying handlers, avoiding socket exhaustion and stale DNS
- [ ] It turns HttpClient into a Singleton pattern class

Why: Creating clients is cheap, but handlers own the connections, so the factory manages their lifetime.
