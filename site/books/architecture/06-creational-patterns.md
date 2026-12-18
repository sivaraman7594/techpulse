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
