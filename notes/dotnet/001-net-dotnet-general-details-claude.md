<!-- part: .NET Fundamentals, OOP & SOLID -->
# .NET Full-Stack Interview Guide — OOP, SOLID, Patterns, Middleware, Docker & Git (Claude)
> From your notes · Claude · updated 4 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A companion interview guide covering OOP, design patterns, Web API internals, microservices, Docker, Git and Agile. The core idea: know the four OOP pillars well, then show how they appear in real API design.

```mermaid
flowchart LR
    A["Full-stack .NET interview"] --> B["OOP pillars"]
    A --> C["Design patterns"]
    A --> D["ASP.NET Core Web API"]
    A --> E["Microservices"]
    A --> F["Docker"]
    A --> G["Git"]
    A --> H["Agile and behavioral"]
    B --> B1["Encapsulation"]
    B --> B2["Abstraction"]
    B --> B3["Inheritance"]
    B --> B4["Polymorphism"]
```

### Key points
- **Encapsulation** hides state behind members so business rules cannot be bypassed.
- **Abstraction** exposes what something does, not how, usually through interfaces.
- **Inheritance** reuses and extends base class behavior with virtual and override.
- **Polymorphism** means one call, different behavior depending on the runtime type.
- **Design patterns** are proven solutions such as Factory, Singleton, Repository and Strategy.
- **Web API internals** cover the middleware pipeline, routing, filters and model binding.
- **Microservices** split a system into small independently deployable services.
- **Docker** packages an app and its dependencies into a portable container image.
- **Git and Agile** questions test teamwork, branching and how you describe your projects.

### Quick example
```csharp
public abstract class Shape { public abstract double Area(); }
public class Circle : Shape
{
    private readonly double _r;
    public Circle(double r) => _r = r;
    public override double Area() => Math.PI * _r * _r;
}
public class Square : Shape
{
    private readonly double _s;
    public Square(double s) => _s = s;
    public override double Area() => _s * _s;
}

Shape[] shapes = { new Circle(1), new Square(2) };
foreach (var s in shapes) Console.WriteLine(s.Area());
// 3.14159...
// 4
```

> [!TIP]
> Do not just recite definitions of the pillars. Give a small real example (such as a payment processor interface) for each one.
<!-- visual:end -->

## Complete Full-Stack .NET Developer Interview Guide — Everything Else Covered

This is the companion guide to your earlier files (.NET Differences, LINQ, SQL Server, Azure). It fills in every remaining area a .NET interview typically covers: deep OOP, Design Patterns, ASP.NET Core Web API internals, Microservices, Docker, Git, Agile, and how to handle behavioral/project questions.

---

# .NET Full-Stack Interview Guide — OOP, SOLID, Patterns, Middleware, Docker & Git (Claude)

## 1.1 The Four Pillars (with real explanation, not just definitions)

### Encapsulation
Bundling data and the methods that operate on it, while restricting direct outside access.

```csharp
public class BankAccount
{
    private decimal _balance;   // hidden from outside

    public decimal Balance => _balance;   // read-only exposure

    public void Deposit(decimal amount)
    {
        if (amount <= 0) throw new ArgumentException("Amount must be positive");
        _balance += amount;
    }
}
```
**Why it matters:** Without encapsulation, any code could set `_balance = -1000` directly, bypassing business rules.

### Abstraction
Hiding *how* something works, exposing only *what* it does.

```csharp
public interface IPaymentProcessor
{
    bool ProcessPayment(decimal amount);   // caller doesn't know/care HOW payment is processed
}
```

### Inheritance
Reusing and extending behavior from a base class.

```csharp
public class Vehicle
{
    public virtual void Start() => Console.WriteLine("Vehicle starting");
}
public class ElectricCar : Vehicle
{
    public override void Start() => Console.WriteLine("Silent electric start");
}
```

### Polymorphism
The same method call behaves differently depending on the actual object type.

```csharp
Vehicle v = new ElectricCar();
v.Start();   // calls ElectricCar's version, even though variable is typed as Vehicle
```

## 1.2 Composition Over Inheritance (commonly asked "why" question)

Interviewers often ask: *"Why should you prefer composition over inheritance?"*

- Inheritance creates tight coupling — changing the base class can break every derived class.
- Composition is more flexible — you can swap behavior at runtime by injecting different implementations.

```csharp
// Inheritance approach (rigid)
class Bird { public virtual void Fly() { } }
class Penguin : Bird { }   // Problem: penguins can't fly, but inherited Fly() anyway

// Composition approach (flexible)
interface IFlyBehavior { void Fly(); }
class CanFly : IFlyBehavior { public void Fly() => Console.WriteLine("Flying"); }
class CannotFly : IFlyBehavior { public void Fly() => Console.WriteLine("Can't fly"); }

class Bird2
{
    private readonly IFlyBehavior _flyBehavior;
    public Bird2(IFlyBehavior flyBehavior) => _flyBehavior = flyBehavior;
    public void PerformFly() => _flyBehavior.Fly();
}
```

---

# .NET Full-Stack Interview Guide — OOP, SOLID, Patterns, Middleware, Docker & Git (Claude)

## 2.1 Single Responsibility Principle (SRP)
A class should have only one reason to change.

```csharp
// BAD - class does both business logic AND email sending
class OrderService
{
    public void PlaceOrder(Order o) { /* save order */ }
    public void SendEmail(Order o) { /* send email */ }   // unrelated responsibility
}

// GOOD - separated
class OrderService { public void PlaceOrder(Order o) { /* save order */ } }
class EmailService { public void SendEmail(Order o) { /* send email */ } }
```

## 2.2 Open/Closed Principle (OCP)
Open for extension, closed for modification.

```csharp
// BAD - must modify this class every time a new discount type is added
class DiscountCalculator
{
    public decimal Calculate(string type, decimal amount)
    {
        if (type == "Regular") return amount * 0.9m;
        if (type == "VIP") return amount * 0.8m;
        return amount;
    }
}

// GOOD - extend via new classes, no modification needed
interface IDiscount { decimal Apply(decimal amount); }
class RegularDiscount : IDiscount { public decimal Apply(decimal amount) => amount * 0.9m; }
class VipDiscount : IDiscount { public decimal Apply(decimal amount) => amount * 0.8m; }
```

## 2.3 Liskov Substitution Principle (LSP)
Subclasses must be usable wherever the base class is expected, without breaking behavior.

```csharp
// Violates LSP - Square changes expected behavior of Rectangle
class Rectangle { public virtual int Width { get; set; } public virtual int Height { get; set; } }
class Square : Rectangle
{
    public override int Width { set { base.Width = base.Height = value; } }
}
// If code assumes setting Width doesn't affect Height, Square breaks that assumption.
```

## 2.4 Interface Segregation Principle (ISP)
Don't force classes to implement methods they don't use.

```csharp
// BAD - forces Robot to implement Eat() which makes no sense
interface IWorker { void Work(); void Eat(); }

// GOOD - split into smaller interfaces
interface IWorkable { void Work(); }
interface IFeedable { void Eat(); }
class Robot : IWorkable { public void Work() { } }   // no need to implement Eat()
```

## 2.5 Dependency Inversion Principle (DIP)
Depend on abstractions, not concrete classes.

```csharp
// BAD - tightly coupled to SqlLogger
class OrderService
{
    private SqlLogger _logger = new SqlLogger();
}

// GOOD - depends on abstraction, injected via constructor
class OrderService
{
    private readonly ILogger _logger;
    public OrderService(ILogger logger) => _logger = logger;
}
```

---

# .NET Full-Stack Interview Guide — OOP, SOLID, Patterns, Middleware, Docker & Git (Claude)

## 3.1 Creational Patterns

### Singleton
Ensures only one instance exists.
```csharp
public class ConfigManager
{
    private static readonly Lazy<ConfigManager> _instance = new(() => new ConfigManager());
    public static ConfigManager Instance => _instance.Value;
    private ConfigManager() { }
}
```

### Factory Method
Delegates object creation to subclasses/methods rather than using `new` directly.
```csharp
interface INotification { void Send(); }
class EmailNotification : INotification { public void Send() => Console.WriteLine("Email sent"); }
class SmsNotification : INotification { public void Send() => Console.WriteLine("SMS sent"); }

class NotificationFactory
{
    public static INotification Create(string type) =>
        type switch
        {
            "Email" => new EmailNotification(),
            "SMS" => new SmsNotification(),
            _ => throw new ArgumentException("Unknown type")
        };
}
```

### Builder
Constructs complex objects step-by-step.
```csharp
class ReportBuilder
{
    private readonly StringBuilder _report = new();
    public ReportBuilder AddHeader(string h) { _report.AppendLine(h); return this; }
    public ReportBuilder AddBody(string b) { _report.AppendLine(b); return this; }
    public string Build() => _report.ToString();
}
// Usage: new ReportBuilder().AddHeader("Title").AddBody("Content").Build();
```

## 3.2 Structural Patterns

### Adapter
Converts one interface into another that the client expects.
```csharp
class OldPrinter { public void PrintOld(string s) => Console.WriteLine("Old: " + s); }
interface INewPrinter { void Print(string s); }
class PrinterAdapter : INewPrinter
{
    private readonly OldPrinter _old = new();
    public void Print(string s) => _old.PrintOld(s);
}
```

### Decorator
Adds behavior to an object dynamically without altering its structure.
```csharp
interface ICoffee { decimal Cost(); }
class BasicCoffee : ICoffee { public decimal Cost() => 50; }
class MilkDecorator : ICoffee
{
    private readonly ICoffee _coffee;
    public MilkDecorator(ICoffee coffee) => _coffee = coffee;
    public decimal Cost() => _coffee.Cost() + 10;
}
// Usage: ICoffee order = new MilkDecorator(new BasicCoffee()); // 60
```

### Facade
Provides a simplified interface to a complex subsystem.
```csharp
class Facade
{
    private readonly InventoryService _inv = new();
    private readonly PaymentService _pay = new();
    public void PlaceOrder() { _inv.Check(); _pay.Process(); }  // hides complexity
}
```

## 3.3 Behavioral Patterns

### Strategy
Defines a family of interchangeable algorithms.
```csharp
interface ISortStrategy { void Sort(List<int> list); }
class QuickSort : ISortStrategy { public void Sort(List<int> list) { /* ... */ } }
class BubbleSort : ISortStrategy { public void Sort(List<int> list) { /* ... */ } }

class Sorter
{
    private ISortStrategy _strategy;
    public Sorter(ISortStrategy strategy) => _strategy = strategy;
    public void Execute(List<int> list) => _strategy.Sort(list);
}
```

### Observer
Notifies multiple subscribers when an event/state changes (basis for C# events).
```csharp
class StockPrice
{
    public event Action<decimal> PriceChanged;
    public void UpdatePrice(decimal price) => PriceChanged?.Invoke(price);
}
// Usage: stock.PriceChanged += price => Console.WriteLine($"New price: {price}");
```

### Repository & Unit of Work (very common in .NET interviews)
```csharp
interface IRepository<T> { T GetById(int id); void Add(T entity); }

class Repository<T> : IRepository<T> where T : class
{
    private readonly DbContext _context;
    public Repository(DbContext context) => _context = context;
    public T GetById(int id) => _context.Set<T>().Find(id);
    public void Add(T entity) => _context.Set<T>().Add(entity);
}

class UnitOfWork : IDisposable
{
    private readonly DbContext _context;
    public IRepository<Order> Orders { get; }
    public UnitOfWork(DbContext context) { _context = context; Orders = new Repository<Order>(context); }
    public void Complete() => _context.SaveChanges();
    public void Dispose() => _context.Dispose();
}
```

---

# .NET Full-Stack Interview Guide — OOP, SOLID, Patterns, Middleware, Docker & Git (Claude)

## 4.1 Middleware Pipeline (Order Matters!)

```csharp
var app = builder.Build();

app.UseExceptionHandler("/error");     // 1. catches exceptions first
app.UseHttpsRedirection();             // 2. redirect HTTP -> HTTPS
app.UseStaticFiles();                  // 3. serve static files
app.UseRouting();                      // 4. determine which endpoint matches
app.UseCors();                         // 5. apply CORS policy
app.UseAuthentication();               // 6. WHO is the user
app.UseAuthorization();                // 7. WHAT can they access
app.MapControllers();                  // 8. execute matched endpoint

app.Run();
```
Each middleware can pass the request to the next (`next()`) or short-circuit the pipeline — order determines behavior (e.g., Authorization must come after Authentication).

## 4.2 Custom Middleware Example

```csharp
public class RequestTimingMiddleware
{
    private readonly RequestDelegate _next;
    public RequestTimingMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext context)
    {
        var sw = Stopwatch.StartNew();
        await _next(context);   // pass control to next middleware
        Console.WriteLine($"Request took {sw.ElapsedMilliseconds}ms");
    }
}
// Register: app.UseMiddleware<RequestTimingMiddleware>();
```

## 4.3 Model Binding & Validation

```csharp
public class CreateOrderDto
{
    [Required]
    public string CustomerName { get; set; }

    [Range(1, 1000)]
    public int Quantity { get; set; }
}

[HttpPost]
public IActionResult CreateOrder([FromBody] CreateOrderDto dto)
{
    if (!ModelState.IsValid) return BadRequest(ModelState);
    // ...
    return Ok();
}
```

### [FromBody] vs [FromQuery] vs [FromRoute] vs [FromForm]

| Attribute | Source |
|---|---|
| [FromBody] | Request body (JSON payload) |
| [FromQuery] | Query string (?id=5) |
| [FromRoute] | URL route segment (/orders/{id}) |
| [FromForm] | Form data (e.g., file uploads) |
| [FromHeader] | HTTP request headers |

## 4.4 Filters (Action, Authorization, Exception, Result)

```csharp
public class LogActionFilter : IActionFilter
{
    public void OnActionExecuting(ActionExecutingContext context) => Console.WriteLine("Before action");
    public void OnActionExecuted(ActionExecutedContext context) => Console.WriteLine("After action");
}

[ServiceFilter(typeof(LogActionFilter))]
public class OrdersController : ControllerBase { }
```

| Filter Type | Runs |
|---|---|
| Authorization Filter | First — checks if user is allowed |
| Resource Filter | Before/after rest of pipeline, good for caching |
| Action Filter | Before/after the action method runs |
| Exception Filter | Only if an exception occurs |
| Result Filter | Before/after the result is executed (e.g., before JSON is written) |

## 4.5 API Versioning

```csharp
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/orders")]
public class OrdersV1Controller : ControllerBase { }

[ApiVersion("2.0")]
[Route("api/v{version:apiVersion}/orders")]
public class OrdersV2Controller : ControllerBase { }
```

## 4.6 Status Codes You Must Know

| Code | Meaning |
|---|---|
| 200 OK | Success |
| 201 Created | Resource created (POST) |
| 204 No Content | Success, nothing to return (DELETE) |
| 400 Bad Request | Invalid input |
| 401 Unauthorized | Not authenticated |
| 403 Forbidden | Authenticated but not allowed |
| 404 Not Found | Resource doesn't exist |
| 409 Conflict | Duplicate/conflicting resource |
| 500 Internal Server Error | Unhandled server exception |

---

# .NET Full-Stack Interview Guide — OOP, SOLID, Patterns, Middleware, Docker & Git (Claude)

## 5.1 Communication Patterns

| Pattern | Description | Example |
|---|---|---|
| Synchronous (REST/gRPC) | Direct request-response call | Service A calls Service B's API directly |
| Asynchronous (Message Queue) | Fire-and-forget via broker | Service A publishes event, Service B consumes later |

## 5.2 API Gateway
A single entry point that routes requests to the correct microservice, handles cross-cutting concerns (auth, rate limiting, logging).

```
Client -> API Gateway -> [Order Service, Payment Service, Inventory Service]
```

## 5.3 Service Discovery
Mechanism for services to find each other's network locations dynamically (since IPs change in containerized/scaled environments) — e.g., Consul, Kubernetes DNS, Azure Service Fabric.

## 5.4 Circuit Breaker Pattern (using Polly in .NET)

```csharp
var circuitBreakerPolicy = Policy
    .Handle<HttpRequestException>()
    .CircuitBreakerAsync(2, TimeSpan.FromSeconds(30));

await circuitBreakerPolicy.ExecuteAsync(() => httpClient.GetAsync("https://otherservice/api"));
```
Prevents cascading failures — if a downstream service keeps failing, the circuit "opens" and stops sending requests for a cooldown period.

## 5.5 Saga Pattern (distributed transactions)
Since microservices have separate databases, a single ACID transaction across services isn't possible. Saga coordinates a sequence of local transactions with compensating actions if something fails.

```
Order Service: Create Order --> Payment Service: Charge Card --> Inventory Service: Reserve Stock
   (if Inventory fails) --> Payment Service: Refund --> Order Service: Cancel Order
```

## 5.6 Monolith vs Microservices (recap with more nuance)

| Aspect | Monolith | Microservices |
|---|---|---|
| Deployment | Single deployable unit | Independent deployments |
| Data | Single shared database | Database-per-service (usually) |
| Communication | In-process method calls | Network calls (REST/gRPC/messaging) |
| Complexity | Simpler to start, harder to scale teams | Complex infra, but scales teams/services independently |

---

# .NET Full-Stack Interview Guide — OOP, SOLID, Patterns, Middleware, Docker & Git (Claude)

## 6.1 Dockerfile for a .NET App

```dockerfile
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY . .
RUN dotnet publish -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
COPY --from=build /app .
ENTRYPOINT ["dotnet", "MyApp.dll"]
```

```bash
docker build -t myapp:latest .
docker run -d -p 8080:80 myapp:latest
```

## 6.2 Image vs Container

| Aspect | Image | Container |
|---|---|---|
| Definition | Read-only template/blueprint | Running instance of an image |
| Analogy | Class | Object |

## 6.3 Docker Compose (multi-container apps)

```yaml
version: '3.8'
services:
  webapi:
    build: .
    ports:
      - "8080:80"
    depends_on:
      - db
  db:
    image: mcr.microsoft.com/mssql/server:2022-latest
    environment:
      SA_PASSWORD: "P@ssword123!"
      ACCEPT_EULA: "Y"
```

---

# .NET Full-Stack Interview Guide — OOP, SOLID, Patterns, Middleware, Docker & Git (Claude)

## 7.1 Common Commands

```bash
git clone <repo-url>
git checkout -b feature/new-feature
git add .
git commit -m "Add new feature"
git push origin feature/new-feature
git pull origin main
git merge feature/new-feature
git rebase main
```

## 7.2 Merge vs Rebase

| Aspect | Merge | Rebase |
|---|---|---|
| History | Preserves full branch history (with merge commit) | Rewrites history into a linear sequence |
| Use case | Safer for shared/public branches | Cleaner history, best for local/feature branches before merging |

## 7.3 Git Branching Strategies

| Strategy | Description |
|---|---|
| Git Flow | Separate develop, feature, release, hotfix branches |
| GitHub Flow | Simple — main branch + feature branches, deploy after merge |
| Trunk-Based Development | Everyone commits to main frequently, feature flags hide unfinished work |

## 7.4 Resolving Merge Conflicts
```bash
git merge feature-branch
# .NET Full-Stack Interview Guide — OOP, SOLID, Patterns, Middleware, Docker & Git (Claude)
# .NET Full-Stack Interview Guide — OOP, SOLID, Patterns, Middleware, Docker & Git (Claude)
git add File.cs
git commit
```

---

# .NET Full-Stack Interview Guide — OOP, SOLID, Patterns, Middleware, Docker & Git (Claude)

| Term | Meaning |
|---|---|
| Sprint | Fixed time-box (usually 2 weeks) to complete a set of work |
| Backlog | Prioritized list of features/tasks to be done |
| Standup | Daily 15-min sync — what I did, what I'll do, blockers |
| Sprint Planning | Meeting to decide what goes into the next sprint |
| Retrospective | End-of-sprint meeting to discuss what went well/poorly |
| Story Points | Relative estimate of effort/complexity for a task |
| Product Owner | Represents business/customer needs, prioritizes backlog |
| Scrum Master | Facilitates process, removes blockers |

### Scrum vs Kanban

| Aspect | Scrum | Kanban |
|---|---|---|
| Structure | Fixed sprints | Continuous flow |
| Roles | Defined (PO, SM, Dev Team) | Flexible |
| Change mid-cycle | Discouraged | Allowed anytime |

---

# .NET Full-Stack Interview Guide — OOP, SOLID, Patterns, Middleware, Docker & Git (Claude)

| Concept | Detail |
|---|---|
| Stateless | Each HTTP request is independent |
| Idempotent methods | GET, PUT, DELETE (repeating has same effect); POST is NOT idempotent |
| Headers | Content-Type, Authorization, Accept, Cache-Control |
| Status code ranges | 1xx Informational, 2xx Success, 3xx Redirection, 4xx Client Error, 5xx Server Error |

---

# .NET Full-Stack Interview Guide — OOP, SOLID, Patterns, Middleware, Docker & Git (Claude)

Structure every experience-based answer as:

- **S**ituation — brief context
- **T**ask — what needed to be done
- **A**ction — what YOU specifically did
- **R**esult — the outcome, ideally with a number/impact

**Example answer for "Tell me about a challenge you faced":**
> "Our reporting API was timing out under load (Situation). I needed to find and fix the bottleneck without downtime (Task). I profiled the query, found a missing index and an N+1 query issue from lazy loading, added `.Include()` and a composite index (Action). Response time dropped from 8s to under 1s, and the client stopped escalating tickets (Result)."

## 10.1 Common Behavioral Questions to Prepare
- Tell me about a time you disagreed with a team member.
- Describe a bug that was hard to find — how did you debug it?
- How do you handle tight deadlines?
- Tell me about a time you had to learn something new quickly.

## 10.2 Questions to Ask the Interviewer (shows engagement)
- What does the tech stack/architecture look like for this team?
- How does the team handle code reviews and deployments?
- What's the biggest technical challenge the team is facing right now?

---

# .NET Full-Stack Interview Guide — OOP, SOLID, Patterns, Middleware, Docker & Git (Claude)

1. One-line definition of each.
2. 3–5 point comparison table.
3. Small code example if applicable.
4. One sentence on "when to use which."

This format works for every topic across all your guides (.NET, LINQ, SQL Server, Azure) and will make your answers sound structured and confident in the interview.

---

## Final Checklist Before the Interview

- [ ] Can explain SOLID with a code smell + fix for each principle
- [ ] Can draw/explain the ASP.NET Core middleware pipeline order from memory
- [ ] Can explain deferred vs immediate execution in LINQ with an example
- [ ] Can explain Clustered vs Non-Clustered index with an analogy
- [ ] Can explain Managed Identity vs storing secrets in code (Azure)
- [ ] Have 2–3 STAR-format stories ready (a bug, a conflict, a deadline)
- [ ] Can explain microservices communication (sync vs async) and one resilience pattern (circuit breaker)

<!-- examples:start -->
## More examples & practice

The note explains the Saga pattern, circuit breaker, error status codes, Docker and Git in words or with very short snippets. These examples turn them into code you can run and explain in an interview.

### Example 1 — Saga with compensating actions (orchestration)
The note draws the Saga as an arrow diagram, but an interviewer often asks "how would you code it?". An orchestrator runs each step and, when one fails, undoes the finished steps in reverse order.
```csharp
public record OrderContext(Guid OrderId, string Sku, decimal Amount);

public interface ISagaStep
{
    string Name { get; }
    Task ExecuteAsync(OrderContext ctx, CancellationToken ct);
    Task CompensateAsync(OrderContext ctx, CancellationToken ct);
}

public class SagaOrchestrator(IEnumerable<ISagaStep> steps, ILogger<SagaOrchestrator> logger)
{
    public async Task<bool> RunAsync(OrderContext ctx, CancellationToken ct = default)
    {
        var completed = new Stack<ISagaStep>();   // LIFO = undo in reverse order

        foreach (var step in steps)
        {
            try
            {
                await step.ExecuteAsync(ctx, ct);
                completed.Push(step);
                logger.LogInformation("{Step} done", step.Name);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "{Step} failed, compensating", step.Name);
                while (completed.TryPop(out var done))
                {
                    await done.CompensateAsync(ctx, ct);
                    logger.LogInformation("{Step} compensated", done.Name);
                }
                return false;
            }
        }
        return true;
    }
}
```
Console output when the inventory step throws (steps registered in the order Order, Payment, Inventory):
```text
info: Create order done
info: Charge card done
warn: Reserve stock failed, compensating
info: Charge card compensated      // refund
info: Create order compensated     // cancel order
```
**Why it matters:** each service keeps its own database, so there is no shared ACID transaction. The Saga gives "eventual consistency" by undoing work with business-level actions (refund, cancel) instead of a rollback.

> [!WARNING]
> Compensating actions must be idempotent. The orchestrator may crash and retry them, and a customer must never be refunded twice.

### Example 2 — Retry plus circuit breaker with the built-in resilience handler
The note shows a manual Polly circuit breaker around one call. In .NET 8 you can attach retry, circuit breaker and timeouts to every call of an HttpClient in one line of setup (package `Microsoft.Extensions.Http.Resilience`).
```csharp
using Polly;

builder.Services.AddHttpClient("Inventory", c =>
        c.BaseAddress = new Uri("https://inventory.internal/"))
    .AddStandardResilienceHandler(o =>
    {
        o.Retry.MaxRetryAttempts = 3;
        o.Retry.BackoffType = DelayBackoffType.Exponential;   // 2s, 4s, 8s style growth
        o.Retry.Delay = TimeSpan.FromMilliseconds(200);
        o.Retry.UseJitter = true;                              // avoids retry storms

        o.AttemptTimeout.Timeout = TimeSpan.FromSeconds(2);    // one try
        o.TotalRequestTimeout.Timeout = TimeSpan.FromSeconds(10); // all tries together

        o.CircuitBreaker.FailureRatio = 0.5;                   // open at 50% failures
        o.CircuitBreaker.MinimumThroughput = 10;               // ...after 10 calls
        o.CircuitBreaker.SamplingDuration = TimeSpan.FromSeconds(30);
        o.CircuitBreaker.BreakDuration = TimeSpan.FromSeconds(15);
    });

app.MapGet("/stock/{sku}", async (string sku, IHttpClientFactory factory) =>
{
    var client = factory.CreateClient("Inventory");
    return Results.Ok(await client.GetFromJsonAsync<StockDto>($"stock/{sku}"));
});

public record StockDto(string Sku, int Quantity);
```
Behaviour:
```text
Call 1-10  : inventory returns 503 -> each call is retried up to 3 times
After 50% failures in 30s: circuit OPEN
Next calls : fail immediately with BrokenCircuitException (no network call)
After 15s  : circuit HALF-OPEN, one test call decides open or closed
```
**Why it matters:** retry handles short glitches, the circuit breaker protects a struggling service from being hammered, and timeouts stop threads waiting forever.

### Example 3 — Global exception handling with consistent error responses
The note lists status codes and an exception filter type. In .NET 8 the cleanest way is `IExceptionHandler`, which turns exceptions into RFC 7807 problem details in one place.
```csharp
public class GlobalExceptionHandler(
    ILogger<GlobalExceptionHandler> logger,
    IProblemDetailsService problemDetails) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext context, Exception ex, CancellationToken ct)
    {
        logger.LogError(ex, "Unhandled exception on {Path}", context.Request.Path);

        var (status, title) = ex switch
        {
            KeyNotFoundException => (StatusCodes.Status404NotFound, "Resource not found"),
            ArgumentException    => (StatusCodes.Status400BadRequest, "Invalid request"),
            _                    => (StatusCodes.Status500InternalServerError, "Server error")
        };

        context.Response.StatusCode = status;
        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context,
            Exception = ex,
            ProblemDetails = { Status = status, Title = title }
        });
    }
}

// Program.cs
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
// ...
app.UseExceptionHandler();

app.MapGet("/orders/{id:int}", (int id) =>
    id == 42 ? Results.Ok(new { id }) : throw new KeyNotFoundException());
```
`GET /orders/7` returns:
```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.5",
  "title": "Resource not found",
  "status": 404,
  "traceId": "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00"
}
```
**Why it matters:** controllers stay free of try/catch, clients always get the same error shape, and stack traces never leak to the caller.

### Example 4 — Picking a Strategy at runtime with keyed services
The note shows Strategy with a manually created sorter and a Factory with a `switch`. In .NET 8 the DI container can be the factory, using keyed services, so no `new` and no switch.
```csharp
public interface INotifier { string Send(string to, string message); }

public class EmailNotifier : INotifier
{
    public string Send(string to, string message) => $"Email to {to}: {message}";
}
public class SmsNotifier : INotifier
{
    public string Send(string to, string message) => $"SMS to {to}: {message}";
}

// Program.cs
builder.Services.AddKeyedSingleton<INotifier, EmailNotifier>("email");
builder.Services.AddKeyedSingleton<INotifier, SmsNotifier>("sms");

app.MapPost("/notify/{channel}", (string channel, string to, string message,
    IServiceProvider sp) =>
{
    var notifier = sp.GetKeyedService<INotifier>(channel);
    return notifier is null
        ? Results.BadRequest($"Unknown channel '{channel}'")
        : Results.Ok(notifier.Send(to, message));
});

// Fixed choice at compile time is also possible:
// public class AlertService([FromKeyedServices("sms")] INotifier notifier) { }
```
`POST /notify/sms?to=555-0100&message=Hi` returns:
```text
"SMS to 555-0100: Hi"
```
**Why it matters:** adding a push-notification channel means one new class and one registration line. Existing code is not modified, which is the Open/Closed Principle.

### Example 5 — Docker: faster builds, non-root user and a healthy database
The note's Dockerfile copies everything before restore, so NuGet packages are downloaded again on every code change. Copying the project file first lets Docker cache the restore layer.
```dockerfile
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY MyApp.csproj .
RUN dotnet restore            # cached until MyApp.csproj changes
COPY . .
RUN dotnet publish -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
COPY --from=build /app .
USER $APP_UID                 # do not run as root (user exists in .NET 8 images)
EXPOSE 8080                   # .NET 8 images listen on 8080, not 80
ENTRYPOINT ["dotnet", "MyApp.dll"]
```
```yaml
services:
  webapi:
    build: .
    ports:
      - "8080:8080"
    environment:
      ConnectionStrings__Default: "Server=db;Database=Shop;User Id=sa;Password=${SA_PASSWORD};TrustServerCertificate=True"
    depends_on:
      db:
        condition: service_healthy   # wait until SQL Server accepts logins
  db:
    image: mcr.microsoft.com/mssql/server:2022-latest
    environment:
      ACCEPT_EULA: "Y"
      MSSQL_SA_PASSWORD: ${SA_PASSWORD}
    healthcheck:
      test: /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$$MSSQL_SA_PASSWORD" -Q "SELECT 1"
      interval: 10s
      retries: 10
```
**Why it matters:** `depends_on` alone only waits for the container to start, not for SQL Server to be ready. Keep the password in a `.env` file or secret store, never in source control.

### Example 6 — Git: clean up local commits with interactive rebase
The note names rebase but does not show it. Before opening a pull request you can squash "fix typo" commits into one clean commit.
```bash
git log --oneline main..HEAD
# c3d4e5f fix typo
# b2c3d4e wip
# a1b2c3d Add order export endpoint

git rebase -i main
```
In the editor that opens, change `pick` to `squash` (or `s`) for the commits to fold into the first one:
```text
pick a1b2c3d Add order export endpoint
squash b2c3d4e wip
squash c3d4e5f fix typo
```
After saving and writing the final message:
```bash
git log --oneline main..HEAD
# 9f8e7d6 Add order export endpoint

git push --force-with-lease origin feature/order-export
```
**Why it matters:** the pull request shows one logical change. Rewriting history is safe only on your own feature branch, and `--force-with-lease` refuses to overwrite commits someone else pushed.

### Practice
1. Write a middleware that stops the request with `400` when the `X-Correlation-Id` header is missing.
   **Answer:**
   ```csharp
   app.Use(async (context, next) =>
   {
       if (!context.Request.Headers.ContainsKey("X-Correlation-Id"))
       {
           context.Response.StatusCode = StatusCodes.Status400BadRequest;
           await context.Response.WriteAsync("X-Correlation-Id header is required");
           return;                 // short-circuit: next() is not called
       }
       await next();
   });
   ```
2. You committed to the wrong branch but have not pushed. Undo the commit and keep the file changes staged.
   **Answer:** `git reset --soft HEAD~1`
3. Why does the improved Dockerfile copy `MyApp.csproj` and run `dotnet restore` before copying the rest of the source?
   **Answer:** Docker caches each layer. Source code changes often but package references rarely, so the restore layer is reused and builds are much faster.
<!-- examples:end -->
