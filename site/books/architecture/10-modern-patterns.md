<!-- part: Design Patterns (GoF) -->
# Modern Application Patterns
> Dependency injection, repository and unit of work, specification and the options pattern are the everyday patterns of contemporary application code.

## Beyond the Gang of Four
The 1994 GoF catalogue predates dependency injection containers, ORMs and cloud configuration. Four patterns now shape most business applications: Dependency Injection, Repository with Unit of Work, Specification, and Options (configuration). They are mostly illustrated in C# and Python here, but the ideas are language independent.

```mermaid
flowchart TD
    C["Controller or handler"] --> S["Application service"]
    S --> R["Repository"]
    S --> O["Options"]
    R --> U["Unit of Work"]
    R --> SP["Specification"]
    DI["DI container"] -.wires.-> C
    DI -.wires.-> S
    DI -.wires.-> R
```

## Dependency Injection (DI)
**Intent:** supply an object's collaborators from the outside instead of having the object create or look them up itself. It is the main technique for achieving the Dependency Inversion Principle (Chapter 1).

**Problem:** classes that call `new` on their dependencies, or reach for static singletons, cannot be tested in isolation or reconfigured.

**Forms:**
- **Constructor injection:** dependencies are constructor parameters. Preferred: dependencies are explicit, required and immutable.
- **Method injection:** pass a dependency to one method when only that call needs it.
- **Property injection:** optional dependencies; use sparingly because objects can exist half-configured.
- **Service locator:** the class asks a global registry. Usually an anti-pattern because dependencies become hidden.

```csharp
public class OrderService
{
    private readonly IOrderRepository _repo;
    private readonly IClock _clock;
    public OrderService(IOrderRepository repo, IClock clock)
        => (_repo, _clock) = (repo, clock);
}

// composition root (Program.cs)
builder.Services.AddScoped<IOrderRepository, SqlOrderRepository>();
builder.Services.AddSingleton<IClock, SystemClock>();
builder.Services.AddScoped<OrderService>();
```

```python
class OrderService:
    def __init__(self, repo, clock):
        self._repo, self._clock = repo, clock

# composition root, manual wiring is often enough
service = OrderService(SqlRepo(conn), SystemClock())
```

**Composition root:** all wiring happens in one place near the application entry point; the rest of the code just declares what it needs. **Lifetimes** in .NET: *transient* (new each time), *scoped* (one per request) and *singleton* (one per application). The classic bug is a singleton that captures a scoped dependency (a "captive dependency"); .NET detects it in development with scope validation. Avoid injecting too many dependencies: more than four or five is a hint that the class violates the Single Responsibility Principle.

```mermaid
sequenceDiagram
    participant H as Host
    participant C as Container
    participant S as OrderService
    H->>C: "Resolve OrderService"
    C->>C: "Build IOrderRepository, IClock"
    C-->>S: "new OrderService(repo, clock)"
    C-->>H: "instance"
```

**Trade-offs:** containers add magic and runtime failures when registrations are missing; validate the container at startup and in tests. Python code often skips containers and uses plain constructors or function arguments, which is perfectly fine.

## Repository
**Intent:** mediate between the domain and data mapping layers using a collection-like interface for accessing domain objects.

**Problem:** business logic polluted with SQL or ORM calls cannot be tested without a database and is bound to one storage technology.

```csharp
public interface IOrderRepository
{
    Task<Order?> GetAsync(Guid id, CancellationToken ct);
    Task AddAsync(Order order, CancellationToken ct);
    Task<IReadOnlyList<Order>> FindAsync(ISpecification<Order> spec, CancellationToken ct);
}
```

The repository speaks in domain terms (`orders.Add(order)`) and hides persistence. In DDD, there is **one repository per aggregate root** (Chapter 15), not per table. **Controversy:** Entity Framework Core's `DbContext` already implements Repository and Unit of Work, so wrapping it adds a layer. Many teams skip the generic repository and call the DbContext from query handlers, using repositories only for aggregate persistence. Avoid the "generic repository" with `IQueryable` leaking out, as it defeats encapsulation. Name repositories after domain needs, not CRUD.

## Unit of Work
**Intent:** maintain a list of objects affected by a business transaction and coordinate writing out changes and resolving concurrency problems as one atomic operation.

```python
class UnitOfWork:
    def __enter__(self):
        self.session = Session()
        self.orders = OrderRepository(self.session)
        return self
    def __exit__(self, exc_type, *_):
        if exc_type: self.session.rollback()
        else:        self.session.commit()

with UnitOfWork() as uow:
    order = uow.orders.get(order_id)
    order.cancel()
```

The unit of work tracks changes (identity map, change tracking) and commits them together, so either all repository changes persist or none do. EF Core's `SaveChangesAsync`, SQLAlchemy's `Session` and Django's `transaction.atomic` fill this role. Keep the unit of work scoped to one use case, and be careful: it covers one database. Cross-service consistency needs sagas and outbox (Chapter 18).

```mermaid
classDiagram
    class UnitOfWork {
        +orders
        +commit()
        +rollback()
    }
    class OrderRepository {
        +get(id)
        +add(order)
    }
    class Order
    UnitOfWork --> OrderRepository
    OrderRepository --> Order
```

## Specification
**Intent:** encapsulate a business rule or query criterion as a reusable, combinable object.

**Problem:** the same filtering conditions ("active premium customers with overdue invoices") are repeated across queries, and repositories grow methods like `FindActiveOverdueByRegionAndPlan`.

```csharp
public interface ISpecification<T>
{
    Expression<Func<T, bool>> Criteria { get; }
}

public class OverdueInvoice : ISpecification<Invoice>
{
    public Expression<Func<Invoice, bool>> Criteria =>
        i => i.DueDate < DateTime.UtcNow && !i.Paid;
}
```

Because the criteria is an `Expression`, an ORM can translate it to SQL, while the same object can validate in-memory domain rules. Specifications compose with `And`, `Or` and `Not`:

```python
class Spec:
    def __init__(self, pred): self.pred = pred
    def __call__(self, x): return self.pred(x)
    def __and__(self, o): return Spec(lambda x: self(x) and o(x))
    def __invert__(self): return Spec(lambda x: not self(x))

overdue = Spec(lambda i: i.due < today and not i.paid)
large = Spec(lambda i: i.total > 1000)
risky = overdue & large
```

**When to use:** complex, reused business rules; dynamic query composition. **When not:** a handful of simple queries; LINQ or query methods are enough. Libraries such as Ardalis.Specification package the approach for EF Core.

## Options (configuration) pattern
**Intent:** bind groups of related configuration settings to strongly typed objects and inject them where needed, instead of reading strings from a global configuration.

```csharp
public class MailOptions
{
    public const string Section = "Mail";
    [Required] public string Host { get; set; } = "";
    [Range(1, 65535)] public int Port { get; set; } = 587;
}

builder.Services.AddOptions<MailOptions>()
    .Bind(builder.Configuration.GetSection(MailOptions.Section))
    .ValidateDataAnnotations()
    .ValidateOnStart();

public class Mailer(IOptions<MailOptions> options)
{
    private readonly MailOptions _o = options.Value;
}
```

.NET offers three flavours: `IOptions<T>` (read once at startup), `IOptionsSnapshot<T>` (re-read per request, scoped) and `IOptionsMonitor<T>` (singleton with change notifications for live reload). `ValidateOnStart` makes a misconfigured deployment fail fast rather than at the first request. In Python, `pydantic-settings` plays the same role: a typed settings class populated from environment variables, with validation.

```python
from pydantic_settings import BaseSettings

class MailSettings(BaseSettings):
    host: str
    port: int = 587
    model_config = {"env_prefix": "MAIL_"}
```

Benefits: typed access, validation, and separation of config from code in line with twelve-factor principles. Keep secrets out of config files; resolve them from a secret store (Chapter 23).

## Combining them
A request enters an application service built by DI; the service reads `MailOptions`, loads an `Order` through a repository using a specification, calls domain behaviour, and commits with the unit of work. Each piece is replaceable in tests: an in-memory repository, a fake clock, and an options instance created inline.

**Real-world example.** ASP.NET Core ships with DI and options as first-class citizens; Django's ORM exposes a unit-of-work-like `atomic` block; Spring's `@Autowired` and `@Repository` do the same in Java.

## Key points
- Prefer constructor injection and a single composition root; avoid service locators.
- Understand lifetimes, and avoid singletons capturing scoped services.
- A repository presents aggregates as a collection and hides persistence; use one per aggregate root.
- ORMs already provide repository and unit of work features, so add your own layer only when it earns its keep.
- A unit of work commits all changes atomically but only within one database.
- Specifications make business rules reusable, testable and composable.
- The options pattern gives typed, validated configuration; validate on start so failures are early.

## Quiz
Q: What is the preferred form of dependency injection?
- [ ] Service locator
- [ ] Property injection for all dependencies
- [x] Constructor injection

Why: It makes required dependencies explicit and the object immutable and always valid.

Q: What is a captive dependency?
- [ ] A singleton that holds a scoped service beyond its intended lifetime
- [x] A transient service created twice
- [ ] A repository with no methods

Why: A longer-lived service capturing a shorter-lived one keeps it alive and shares state incorrectly.

Q: How many repositories does DDD advise per aggregate?
- [ ] One per database table
- [x] One per aggregate root
- [ ] One per application

Why: Repositories load and save whole aggregates through their root, not individual tables.

Q: What does ValidateOnStart accomplish in the .NET options pattern?
- [x] It fails the application at startup if configuration is invalid
- [ ] It encrypts configuration values
- [ ] It reloads configuration every request

Why: Failing fast surfaces misconfiguration at deployment rather than at first use.
