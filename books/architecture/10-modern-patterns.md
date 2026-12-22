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
    H->>C: Resolve OrderService
    C->>C: Build IOrderRepository, IClock
    C-->>S: new OrderService(repo, clock)
    C-->>H: instance
```

**How it flows — DI container and lifetimes**

```mermaid
flowchart TD
  START["App startup<br/>composition root registers types"]:::input --> REG["Registrations<br/>IOrderRepository to Sql, IClock singleton"]:::data
  REQ["HTTP request arrives<br/>new scope created"]:::input --> RES["Container resolves OrderService<br/>reads constructor parameters"]:::logic
  REG --> RES
  RES --> LT{"Lifetime of each dependency?"}:::logic
  LT -->|transient| T["New instance every time"]:::step
  LT -->|scoped| S["One per request<br/>shared inside the scope"]:::step
  LT -->|singleton| G["One per application"]:::step
  T --> INJ["Inject via constructor<br/>OrderService ready"]:::output
  S --> INJ
  G --> INJ
  G -.->|singleton captures scoped| CAP["Captive dependency bug<br/>caught by scope validation in dev"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The container builds the object graph from registrations, honouring each lifetime; a long-lived object holding a short-lived one is the classic mistake.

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

**How it flows — Unit of Work commit or rollback**

```mermaid
flowchart LR
  A["with UnitOfWork()<br/>open session"]:::input --> B["uow.orders.get(id)<br/>load, track in identity map"]:::step
  B --> C["order.cancel()<br/>change tracked in memory"]:::logic
  C --> D{"Exception inside the block?"}:::logic
  D -->|no| E["__exit__ commits<br/>all changes in one transaction"]:::data
  D -->|yes| F["__exit__ rolls back<br/>nothing persisted"]:::warn
  E --> G["Database updated<br/>atomic for this use case"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Repositories only record changes; the unit of work decides at the end of the use case whether they all persist or none do.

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

**How it flows — Specification to SQL**

```mermaid
flowchart LR
  S1["OverdueInvoice<br/>due < now and not paid"]:::input --> AND["Combine with And<br/>PremiumCustomer spec"]:::logic
  S2["PremiumCustomer<br/>plan = premium"]:::input --> AND
  AND --> REPO["repo.FindAsync(spec)<br/>one generic query method"]:::step
  REPO --> EXP["Expression tree<br/>Criteria passed to the ORM"]:::data
  EXP --> SQL["ORM translates to SQL<br/>WHERE clause"]:::step
  SQL --> OUT["Matching invoices<br/>rule defined once"]:::output
  EXP -.->|same object| MEM["Evaluate in memory<br/>validate a domain rule"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Small named rules are combined into one criterion, handed to a single repository method and translated by the ORM, so no query-per-combination methods are needed.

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

## Going deeper

### DI before and after, with the testing payoff
```python
# BEFORE: hidden dependencies; a test must patch module globals
import requests, datetime

def is_trial_active(user_id):
    user = requests.get(f"https://crm/api/users/{user_id}").json()
    return datetime.datetime.utcnow() < datetime.datetime.fromisoformat(user["trial_end"])

# AFTER: dependencies are parameters
class TrialChecker:
    def __init__(self, users: UserDirectory, clock: Callable[[], datetime]):
        self._users, self._clock = users, clock
    def is_active(self, user_id) -> bool:
        return self._clock() < self._users.get(user_id).trial_end

def test_expired_trial():
    users = InMemoryUsers({1: User(trial_end=datetime(2026, 1, 1))})
    assert not TrialChecker(users, lambda: datetime(2026, 6, 1)).is_active(1)
```
```csharp
// FastAPI-style and ASP.NET-style: resolve per request. Lifetimes in action
builder.Services.AddSingleton<IClock, SystemClock>();            // stateless, one forever
builder.Services.AddScoped<AppDbContext>();                      // one per HTTP request
builder.Services.AddTransient<IEmailBuilder, EmailBuilder>();    // cheap, new each time
builder.Services.AddHttpClient<IGitHub, GitHubClient>();         // typed client, pooled handlers

// BEFORE: captive dependency
public class ReportCache(AppDbContext db) { }          // registered Singleton: db lives forever, not thread safe
// AFTER: singleton asks for a scope when it needs scoped work
public class ReportCache(IServiceScopeFactory scopes)
{
    public async Task Refresh()
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        ...
    }
}
```
FastAPI's equivalent is `Depends`, with `yield` dependencies for scoped cleanup:

```python
async def get_session():
    async with SessionLocal() as s:     # opened per request, closed after the response
        yield s

@app.get("/orders/{oid}")
async def read(oid: int, s: AsyncSession = Depends(get_session)): ...
```

### Repository and Unit of Work before and after
```python
# BEFORE: handler talks SQL, commits mid-way, partial failure leaves inconsistent data
def cancel_order(oid):
    cur.execute("UPDATE orders SET status='cancelled' WHERE id=%s", (oid,))
    conn.commit()
    cur.execute("UPDATE stock SET qty = qty + 1 WHERE sku=...")   # crashes: order cancelled, stock lost
    conn.commit()

# AFTER: aggregate behaviour, one transaction, persistence hidden
def cancel_order(oid: int, uow: UnitOfWork) -> None:
    with uow:
        order = uow.orders.get(oid)
        order.cancel()                   # domain rule: raises if already shipped
        uow.stock.release(order.lines)
        uow.commit()                     # both changes or neither
```
```csharp
// EF Core: the DbContext is the unit of work; the repository is a thin aggregate-focused port
public class EfOrderRepository(AppDbContext db) : IOrderRepository
{
    public Task<Order?> GetAsync(Guid id, CancellationToken ct) =>
        db.Orders.Include(o => o.Lines).FirstOrDefaultAsync(o => o.Id == id, ct);
    public Task AddAsync(Order o, CancellationToken ct) { db.Orders.Add(o); return Task.CompletedTask; }
}
// the application service calls SaveChangesAsync once, at the end of the use case
```
A fake in-memory repository for tests is a dictionary; it keeps unit tests of domain logic fast and DB-free, but supplement it with integration tests against a real database (Testcontainers) because an in-memory fake will not reproduce constraint or translation behaviour.

### Specification before and after
```csharp
// BEFORE: repository method explosion and duplicated predicates
Task<List<Customer>> FindActive();
Task<List<Customer>> FindActivePremium();
Task<List<Customer>> FindActivePremiumWithOverdueInvoices();

// AFTER: composable specifications, translated by EF Core to a single SQL WHERE
public static class CustomerSpecs
{
    public static Expression<Func<Customer, bool>> Active => c => c.IsActive;
    public static Expression<Func<Customer, bool>> Premium => c => c.Plan == Plan.Premium;
}
// combine with a small helper (PredicateBuilder or LinqKit): Active.And(Premium)
var list = await db.Customers.Where(CustomerSpecs.Active.And(CustomerSpecs.Premium)).ToListAsync();
```
Python equivalent with SQLAlchemy: build a list of `where` clauses (`conds = [User.active.is_(True), User.plan == "premium"]`) and apply `select(User).where(*conds)`. SQLAlchemy and Django (`Q(...) & Q(...)`) already expose composable criteria, so a hand-rolled specification is only for in-memory domain rules or to name business concepts.

### Options before and after
```python
# BEFORE: configuration read ad hoc, errors appear at first use in production
port = int(os.environ.get("MAIL_PORT", "587"))      # typo "MAIL_PROT" silently uses default

# AFTER: one validated, typed object created at startup
class MailSettings(BaseSettings):
    host: str                                       # missing -> fails at startup
    port: int = Field(587, ge=1, le=65535)
    model_config = SettingsConfigDict(env_prefix="MAIL_", extra="forbid")   # typos rejected
settings = MailSettings()
```
```csharp
// IOptionsMonitor for live reload; named options for several instances
builder.Services.Configure<MailOptions>("marketing", builder.Configuration.GetSection("Mail:Marketing"));
public class Sender(IOptionsMonitor<MailOptions> opts)
{
    public void Send() => Use(opts.Get("marketing"));        // sees the latest values after a file change
}
```

```mermaid
sequenceDiagram
    participant R as Request
    participant C as Container
    participant S as OrderService
    participant U as UnitOfWork
    participant D as Database
    R->>C: begin scope
    C->>S: construct with scoped UnitOfWork
    S->>U: orders.get(id)
    U->>D: SELECT
    S->>U: commit()
    U->>D: UPDATE inside one transaction
    R->>C: end scope: dispose
```

### Real-world usage
| Pattern | Where |
|---|---|
| DI | ASP.NET Core `IServiceCollection`, Spring IoC, FastAPI `Depends`, Django's settings-driven backends (explicit rather than injected), `dependency-injector` and `punq` for Python |
| Repository | Spring Data `JpaRepository`, Ardalis `IRepository<T>`, Django managers (collection-like access to a model), DDD aggregates |
| Unit of Work | `DbContext.SaveChanges`, SQLAlchemy `Session`, Django `transaction.atomic`, Hibernate `Session` |
| Specification | Spring Data `Specification<T>`, EF Core expression trees, Django `Q` objects, Ardalis.Specification |
| Options | `IOptions<T>` family, Spring `@ConfigurationProperties`, pydantic-settings, Django `settings` module |

### Variations
- **Generic versus specific repository:** a generic `IRepository<T>` gives CRUD cheaply but invites leaking `IQueryable`; specific ones express domain intent.
- **CQRS-flavoured split:** repositories for writes on aggregates, direct SQL or projections for reads (Chapter 17).
- **DI containers:** built-in (`Microsoft.Extensions.DependencyInjection`), Autofac, Scrutor for decoration, compile-time DI via source generators.
- **Options sources:** JSON, environment variables, Key Vault, feature-flag stores; later sources override earlier ones.

### Pitfalls and anti-patterns
- **Service locator:** `provider.GetService<T>()` deep in business code.
- **Constructor over-injection:** nine dependencies suggests the class has too many reasons to change.
- **Leaky repository:** returning `IQueryable` or EF entities with tracking enabled to the UI, which pushes query logic outward and creates lazy-load surprises.
- **Repository per table:** anemic CRUD wrappers that mirror the schema rather than the domain.
- **Unit of Work spanning requests:** a long-lived `DbContext` accumulates stale tracked entities and breaks concurrency.
- **Injecting `IOptions` everywhere:** pass the bound values (`options.Value`) to constructors of plain classes so they do not depend on the framework.
- **Config in code paths:** reading `os.environ` deep in functions hides configuration and defeats validation.

### Related patterns compared
| Pattern | Answers | Alternatives |
|---|---|---|
| DI | Who creates collaborators? | Factories, service locator, manual wiring |
| Repository | How does the domain load aggregates? | Active Record, Data Mapper only, query handlers |
| Unit of Work | What commits together? | Per-call commits, sagas for multi-store |
| Specification | How are rules named and combined? | Query methods, LINQ extension methods |
| Options | How is config typed and validated? | Raw `IConfiguration`, constants |
| Active Record | Persistence in the entity itself (Django, Rails) | Repository plus Data Mapper |

### Senior interview angles
- "Do you need a repository on top of EF Core?" Say when: aggregate boundaries, test seams, swapping stores; and when not: simple CRUD where it only forwards calls.
- "Explain transient, scoped and singleton and give a bug for each misuse." Transient disposable never disposed by the container; scoped captured by singleton; singleton with mutable state under concurrency.
- "How does `Depends` in FastAPI differ from a container?" Resolved per request through the function signature, cached within a request, overrideable for tests.
- "Active Record versus Data Mapper?" Django models are Active Record (simple, coupled to the DB); SQLAlchemy ORM and EF Core are Data Mappers (domain objects free of persistence).
- "How do you validate configuration in production?" Typed options with `ValidateOnStart`, health checks, and failing the readiness probe on missing settings.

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

Q: A singleton service needs a DbContext for background refreshes. What is the correct approach?
- [ ] Register the DbContext as a singleton too
- [x] Inject IServiceScopeFactory and create a scope for each unit of work
- [ ] Store a static DbContext in a field

Why: A scope gives the work its own scoped DbContext and disposes it, avoiding a captive dependency.

Q: Why should repository tests with an in-memory fake be supplemented with integration tests?
- [ ] Fakes cannot store data
- [x] A fake does not reproduce database constraints, query translation or transaction behaviour
- [ ] Integration tests are required by the Repository pattern

Why: Real-database tests catch mapping and SQL translation problems that a dictionary-based fake hides.
