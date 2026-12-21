<!-- part: Real-Time Scenarios & Challenges -->
# Scenario Set 2 — Validation, Advanced EF Core, Performance, Key Vault & Architecture
> From your notes · .net core scenarios · updated 18 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Scenarios 31 to 60: validation, advanced EF Core, performance tuning, Azure App Configuration and Key Vault, and architecture patterns. Key idea: validate early, query efficiently, and keep configuration and secrets outside code.

```mermaid
flowchart LR
    A["Set 2"] --> B["Validation"]
    A --> C["Advanced EF Core"]
    A --> D["Performance"]
    A --> E["App Config and Key Vault"]
    A --> F["Architecture patterns"]
    B --> B1["FluentValidation"]
    B --> B2["ApiController 400"]
    B --> B3["Custom binder"]
    B --> B4["ProblemDetails"]
```

```mermaid
flowchart TD
    R["Request"] --> V["Model binding"]
    V --> VA["Validation"]
    VA -->|"invalid"| E["400 ProblemDetails"]
    VA -->|"valid"| S["Service and EF Core"]
    S --> O["200 OK"]
```

### Key points
- **FluentValidation**: rules in a separate AbstractValidator class, registered with AddValidatorsFromAssembly.
- **ApiController**: returns 400 automatically when the model state is invalid.
- **Custom model binder**: clean or transform input (for example trimming) before binding.
- **ProblemDetails**: consistent RFC 7807 error responses.
- **EF Core advanced**: tracking control, query shaping and efficient loading.
- **Performance**: AsNoTracking, pagination, caching and avoiding N+1 queries.
- **Key Vault and App Configuration**: central settings and secrets with managed identity.
- **Architecture patterns**: separation of concerns through patterns such as repository and CQRS.

### Quick example
```csharp
public class ProductValidator : AbstractValidator<Product>
{
    public ProductValidator()
    {
        RuleFor(p => p.Name).NotEmpty().WithMessage("Name is required");
        RuleFor(p => p.Price).GreaterThan(0).WithMessage("Price must be positive");
    }
}
// Invalid product -> 400 with errors "Name is required", "Price must be positive"
```

> [!TIP]
> Do not run async database checks inside heavy validators without thinking about cost; mention validating at the edge and enforcing constraints in the database too.
<!-- visual:end -->

Continuing from the previous section, here are detailed scenarios **31 through 60** covering Advanced EF Core, Performance, Architecture Patterns, and Azure Integrations.

---

### **Section 7: Validation & Data Integrity**

#### **Scenario 31: Implementing FluentValidation**
**Problem:** Data Annotations (`[Required]`) clutter your model. You need complex validation logic in a separate class.
**Explanation:** FluentValidation separates validation logic from the entity. It allows chaining rules and dependency injection.

**Code:**
```csharp
// 1. The Validator Class
public class ProductValidator : AbstractValidator<Product>
{
    public ProductValidator()
    {
        RuleFor(p => p.Name).NotEmpty().WithMessage("Name is required");
        RuleFor(p => p.Price).GreaterThan(0).WithMessage("Price must be positive");
        RuleFor(p => p.CategoryId).MustAsync(async (id, token) => 
            await _context.Categories.AnyAsync(c => c.Id == id)).WithMessage("Category does not exist");
    }
}

// 2. Register in Program.cs
builder.Services.AddValidatorsFromAssembly(Assembly.GetExecutingAssembly());

// 3. Controller Usage
[HttpPost]
public async Task<IActionResult> Create(Product product)
{
    var validator = new ProductValidator();
    var result = await validator.ValidateAsync(product);
    if (!result.IsValid) return BadRequest(result.Errors);
    // Save...
    return Ok();
}
```

#### **Scenario 32: Automatic 400 BadRequest Response**
**Problem:** Manually checking `ModelState.IsValid` in every action is repetitive.
**Explanation:** Use the `[ApiController]` attribute to automatically return a 400 response if validation fails.

**Code:**
```csharp
[ApiController]
[Route("api/[controller]")]
public class OrdersController : ControllerBase
{
    [HttpPost]
    public IActionResult Create(Order order)
    {
        // If Order has DataAnnotations and is invalid,
        // this line is never reached. API returns 400 automatically.
        return Ok(order);
    }
}
```

#### **Scenario 33: Custom Model Binder**
**Problem:** You need to modify incoming data before it binds to the model (e.g., trimming strings).
**Explanation:** Create a custom binder to intercept and clean the data.

**Code:**
```csharp
public class TrimModelBinder : IModelBinder
{
    public Task BindModelAsync(ModelBindingContext bindingContext)
    {
        var valueProviderResult = bindingContext.ValueProvider.GetValue(bindingContext.ModelName);
        if (valueProviderResult != ValueProviderResult.None)
        {
            bindingContext.Model = valueProviderResult.FirstValue?.Trim();
        }
        return Task.CompletedTask;
    }
}

// Usage in Model
public class User
{
    [ModelBinder(BinderType = typeof(TrimModelBinder))]
    public string Username { get; set; }
}
```

#### **Scenario 34: Handling ProblemDetails (RFC 7807)**
**Problem:** Standardize error responses across your API.
**Explanation:** Use `ProblemDetails` to return a standardized error format.

**Code:**
```csharp
[HttpGet("{id}")]
public IActionResult GetItem(int id)
{
    var item = _service.GetById(id);
    if (item == null)
    {
        return NotFound(new ProblemDetails
        {
            Status = 404,
            Title = "Item Not Found",
            Detail = $"Item with ID {id} does not exist.",
            Type = "https://example.com/errors/not-found"
        });
    }
    return Ok(item);
}
```

#### **Scenario 35: Model State Validation Filter**
**Problem:** You want to log validation errors before the automatic 400 response is returned.
**Explanation:** Create a custom Action Filter.

**Code:**
```csharp
public class ValidationFilter : IActionFilter
{
    public void OnActionExecuting(ActionExecutingContext context)
    {
        if (!context.ModelState.IsValid)
        {
            // Log errors here
            context.Result = new BadRequestObjectResult(context.ModelState);
        }
    }
    public void OnActionExecuted(ActionExecutedContext context) { }
}
```

---

### **Section 8: Advanced Entity Framework Core**

#### **Scenario 36: Soft Delete (Global Query Filter)**
**Problem:** Never permanently delete data; just mark it as `IsDeleted = true` and hide it from queries.
**Explanation:** Use `HasQueryFilter` in `OnModelCreating`.

**Code:**
```csharp
// DbContext
protected override void OnModelCreating(ModelBuilder modelBuilder)
{
    modelBuilder.Entity<Product>().HasQueryFilter(p => !p.IsDeleted);
}

// Save Changes Override to intercept deletes
public override int SaveChanges()
{
    foreach (var entry in ChangeTracker.Entries().Where(e => e.State == EntityState.Deleted))
    {
        entry.State = EntityState.Modified;
        entry.CurrentValues["IsDeleted"] = true;
    }
    return base.SaveChanges();
}
```

#### **Scenario 37: Connection Resiliency (Retry Logic)**
**Problem:** The SQL database might be temporarily unavailable (e.g., Azure maintenance).
**Explanation:** Configure `EnableRetryOnFailure` in the DB Context options.

**Code:**
```csharp
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection"),
        sqlOptions => sqlOptions.EnableRetryOnFailure(
            maxRetryCount: 5,
            maxRetryDelay: TimeSpan.FromSeconds(30),
            errorNumbersToAdd: null)
    ));
```

#### **Scenario 38: Audit Trail (SaveChanges Interceptor)**
**Problem:** Automatically track who changed what data and when.
**Explanation:** Override `SaveChangesAsync` to check `ChangeTracker`.

**Code:**
```csharp
public override async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
{
    var entries = ChangeTracker.Entries().Where(e => e.State == EntityState.Added || e.State == EntityState.Modified);

    foreach (var entry in entries)
    {
        var audit = new AuditLog
        {
            TableName = entry.Entity.GetType().Name,
            Action = entry.State.ToString(),
            Timestamp = DateTime.UtcNow,
            UserId = _currentUserService.UserId // Injected service
        };
        await AuditLogs.AddAsync(audit);
    }
    return await base.SaveChangesAsync(cancellationToken);
}
```

#### **Scenario 39: Owned Entity Types (Value Objects)**
**Problem:** Map a value object (like `Address`) that doesn't have its own identity/table.
**Explanation:** Use `OwnsOne` in configuration.

**Code:**
```csharp
// Model
public class Order { public Address ShippingAddress { get; set; } }
public class Address { public string Street { get; set; } public string City { get; set; } }

// Config
modelBuilder.Entity<Order>().OwnsOne(o => o.ShippingAddress);
```

#### **Scenario 40: Explicit Loading vs Eager Loading**
**Problem:** Eager loading (`Include`) is fetching too much data.
**Explanation:** Load related data only when needed using `Collection/Reference`.

**Code:**
```csharp
// Eager (Loads everything at once)
var order = _context.Orders.Include(o => o.Items).FirstOrDefault();

// Explicit (Load main entity, then related data later)
var order = _context.Orders.First();
// ... later ...
_context.Entry(order).Collection(o => o.Items).Load();
```

---

### **Section 9: Performance & Optimization**

#### **Scenario 41: Response Caching**
**Problem:** Cache API responses in the browser/proxy to reduce server load.
**Explanation:** Use `ResponseCache` attribute.

**Code:**
```csharp
[HttpGet("products")]
[ResponseCache(Duration = 60, Location = ResponseCacheLocation.Client)] // Cache for 60 seconds
public IActionResult GetProducts()
{
    return Ok(_productService.GetAll());
}
```

#### **Scenario 42: Response Compression (Gzip/Brotli)**
**Problem:** Reduce the size of JSON payload sent over the wire.
**Explanation:** Add Compression middleware.

**Code:**
```csharp
// Program.cs
builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
    options.Providers.Add<BrotliCompressionProvider>();
    options.Providers.Add<GzipCompressionProvider>();
});

app.UseResponseCompression();
```

#### **Scenario 43: Asynchronous Controllers**
**Problem:** Don't block threads waiting for DB calls.
**Explanation:** Use `async`/`await` and `Task<IActionResult>`.

**Code:**
```csharp
// Bad (Synchronous blocking)
public IActionResult Get() => Ok(_context.Users.ToList()); 

// Good (Non-blocking)
public async Task<IActionResult> Get()
{
    var users = await _context.Users.ToListAsync();
    return Ok(users);
}
```

#### **Scenario 44: IAsyncEnumerable (Streaming)**
**Problem:** Loading millions of rows into memory crashes the server.
**Explanation:** Stream data from DB to Client using `IAsyncEnumerable`.

**Code:**
```csharp
[HttpGet("stream")]
public async IAsyncEnumerable<Product> StreamProducts()
{
    // Requires EF Core to stream results
    await foreach (var product in _context.Products.AsAsyncEnumerable())
    {
        yield return product;
    }
}
```

#### **Scenario 45: Output Caching (.NET 7+)**
**Problem:** Response caching relies on headers. You want server-side caching.
**Explanation:** Use the new Output Cache Middleware.

**Code:**
```csharp
builder.Services.AddOutputCache(options =>
{
    options.AddBasePolicy(builder => builder.Expire(TimeSpan.FromSeconds(10)));
});

app.UseOutputCache();

[HttpGet("expensive")]
[OutputCache(Duration = 60)]
public IActionResult Calculate() => Ok("Heavy calculation");
```

---

### **Section 10: Azure App Configuration & Key Vault**

#### **Scenario 46: Azure Key Vault Secrets Injection**
**Problem:** Don't store connection strings in `appsettings.json`.
**Explanation:** Use `Azure.Identity` and `Azure.Extensions.AspNetCore.Configuration.Secrets`.

**Code:**
```csharp
using Azure.Identity;

var builder = WebApplication.CreateBuilder(args);

// Get Key Vault URL from configuration
var keyVaultUrl = builder.Configuration["KeyVaultUrl"];

builder.Configuration.AddAzureKeyVault(
    new Uri(keyVaultUrl),
    new DefaultAzureCredential()); // Uses Managed Identity or AZ CLI login

// Access secret
var dbConn = builder.Configuration["DatabaseConnectionString"];
```

#### **Scenario 47: Azure App Configuration (Feature Flags)**
**Problem:** Enable/disable features dynamically without redeploying code.
**Explanation:** Use `Microsoft.FeatureManagement`.

**Code:**
```csharp
builder.Services.AddFeatureManagement();

// Controller
[HttpGet]
public IActionResult Get()
{
    if (_featureManager.IsEnabledAsync("NewFeature").Result)
    {
        return Ok("New Feature");
    }
    return Ok("Old Feature");
}
```

#### **Scenario 48: Managed Identity for Azure SQL**
**Problem:** Eliminate passwords in connection strings.
**Explanation:** Set connection string to use `Authentication=Active Directory Default`.

**Code:**
```csharp
// Connection String format
string connString = "Server=tcp:myserver.database.windows.net;Database=mydb;Authentication=Active Directory Default;";

// No password needed in code or config
```

#### **Scenario 49: Azure Service Bus Queue Trigger**
**Problem:** Decouple a heavy task (e.g., sending email) from the API.
**Explanation:** Use a function triggered by a message queue.

**Code:**
```csharp
[FunctionName("ProcessOrder")]
public void Run(
    [ServiceBusTrigger("orderqueue", Connection = "ServiceBusConn")] string myQueueItem,
    ILogger log)
{
    log.LogInformation($"C# ServiceBus queue trigger function processed message: {myQueueItem}");
    // Process order logic
}
```

#### **Scenario 50: Azure Event Grid Binding**
**Problem:** React to system events (e.g., Blob uploaded) via Function.
**Explanation:** Bind to Event Grid.

**Code:**
```csharp
[FunctionName("OnBlobUploaded")]
public void Run([EventGridTrigger] EventGridEvent eventGridEvent, ILogger log)
{
    log.LogInformation($"Event: {eventGridEvent.EventType} Data: {eventGridEvent.Data}");
}
```

---

### **Section 11: Architecture Patterns**

#### **Scenario 51: CQRS (Command Query Responsibility Segregation)**
**Problem:** Reading data requires complex joins, but writing is simple. Separation of concerns is needed.
**Explanation:** Use the MediatR library to decouple request handling from controllers.

**Code:**
```csharp
// Query
public record GetProductQuery(int Id) : IRequest<Product>;

// Handler
public class GetProductHandler : IRequestHandler<GetProductQuery, Product>
{
    private readonly AppDbContext _db;
    public GetProductHandler(AppDbContext db) => _db = db;

    public async Task<Product> Handle(GetProductQuery request, CancellationToken cancellationToken)
    {
        return await _db.Products.FindAsync(request.Id);
    }
}

// Controller
[HttpGet("{id}")]
public async Task<IActionResult> Get(int id)
{
    var query = new GetProductQuery(id);
    var result = await _mediator.Send(query);
    return Ok(result);
}
```

#### **Scenario 52: MediatR Pipeline Behavior (Validation)**
**Problem:** Duplicate validation logic in every handler.
**Explanation:** Create a behavior that runs before every request.

**Code:**
```csharp
public class ValidationBehavior<TRequest, TResponse> : IPipelineBehavior<TRequest, TResponse>
    where TRequest : IRequest<TResponse>
{
    private readonly IEnumerable<IValidator<TRequest>> _validators;

    public ValidationBehavior(IEnumerable<IValidator<TRequest>> validators)
    {
        _validators = validators;
    }

    public async Task<TResponse> Handle(TRequest request, RequestHandlerDelegate<TResponse> next, CancellationToken cancellationToken)
    {
        if (_validators.Any())
        {
            var context = new ValidationContext<TRequest>(request);
            var failures = _validators.Select(v => v.Validate(context)).SelectMany(r => r.Errors).Where(f => f != null).ToList();
            if (failures.Count != 0) throw new ValidationException(failures);
        }
        return await next();
    }
}
```

#### **Scenario 53: Background Service (Queue Processing)**
**Problem:** API needs to process tasks in the background (fire-and-forget).
**Explanation:** Use `Channel` or `BackgroundService`.

**Code:**
```csharp
public class BackgroundQueue : BackgroundService
{
    private readonly Channel<Func<CancellationToken, Task>> _queue;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!_queue.Reader.Completion.IsCompleted)
        {
            var workItem = await _queue.Reader.ReadAsync(stoppingToken);
            await workItem(stoppingToken);
        }
    }
}
```

#### **Scenario 54: Circuit Breaker Pattern (Polly)**
**Problem:** If an external API is down, don't keep trying (fail fast).
**Explanation:** Add Circuit Breaker to HttpClient.

**Code:**
```csharp
builder.Services.AddHttpClient<IShippingService, ShippingService>()
    .AddTransientHttpErrorPolicy(p => p.CircuitBreakerAsync(
        handledEventsAllowedBeforeBreaking: 3,
        durationOfBreak: TimeSpan.FromSeconds(30)
    ));
```

#### **Scenario 55: Decorator Pattern with DI**
**Problem:** Add caching to a service without modifying the service logic.
**Explanation:** Register the cached version as a decorator.

**Code:**
```csharp
builder.Services.AddScoped<IProductService, ProductService>();
builder.Services.Decorate<IProductService, CachedProductService>();

// CachedProductService wraps ProductService
public class CachedProductService : IProductService
{
    private readonly IProductService _inner;
    private readonly IDistributedCache _cache;
    // Implement logic: Check cache -> return OR call _inner -> cache result -> return
}
```

<!-- examples:start -->
## More examples & practice

These examples fix or complete the scenarios in this set: FluentValidation with real dependency injection, soft delete through an interceptor, the N+1 query problem, a working Channel queue, a caching decorator, and Key Vault access without secrets in code.

### Example 1 — FluentValidation with a database rule, wired through DI (Scenario 31)
**Problem:** in the note the validator uses `_context`, which does not exist in the class, and the controller calls `new ProductValidator()`, so DI never runs. Inject the DbContext in the constructor and ask the container for the validator.
```csharp
using FluentValidation;
using Microsoft.EntityFrameworkCore;

public record CreateProductDto(string Name, decimal Price, int CategoryId);

public class CreateProductValidator : AbstractValidator<CreateProductDto>
{
    public CreateProductValidator(AppDbContext db)
    {
        RuleFor(p => p.Name).NotEmpty().WithMessage("Name is required")
                            .MaximumLength(100);
        RuleFor(p => p.Price).GreaterThan(0).WithMessage("Price must be positive");
        RuleFor(p => p.CategoryId)
            .MustAsync((id, ct) => db.Categories.AnyAsync(c => c.Id == id, ct))
            .WithMessage("Category does not exist");
    }
}

// Program.cs (package: FluentValidation.DependencyInjectionExtensions)
builder.Services.AddValidatorsFromAssemblyContaining<CreateProductValidator>();

app.MapPost("/products", async (CreateProductDto dto, IValidator<CreateProductDto> validator, AppDbContext db) =>
{
    var result = await validator.ValidateAsync(dto);
    if (!result.IsValid)
        return Results.ValidationProblem(result.ToDictionary());

    var product = new Product { Name = dto.Name, Price = dto.Price, CategoryId = dto.CategoryId };
    db.Products.Add(product);
    await db.SaveChangesAsync();
    return Results.Created($"/products/{product.Id}", product);
});
```
Request `{"name":"","price":0,"categoryId":99}`:
```json
{
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": {
    "Name": ["Name is required"],
    "Price": ["Price must be positive"],
    "CategoryId": ["Category does not exist"]
  }
}
```
**Why it matters:** validators are Scoped by default, so a Scoped DbContext can be injected safely. Keep the database foreign key as well, because the check above is not safe against two requests racing each other.

### Example 2 — Soft delete that survives `Remove()` (Scenario 36)
**Problem:** the note overrides only the sync `SaveChanges()`, so `SaveChangesAsync()` would still hard-delete. A `SaveChangesInterceptor` covers both, and the query filter hides deleted rows.
```csharp
public interface ISoftDeletable
{
    bool IsDeleted { get; set; }
    DateTime? DeletedAt { get; set; }
}

public class Product : ISoftDeletable
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public bool IsDeleted { get; set; }
    public DateTime? DeletedAt { get; set; }
}

public class SoftDeleteInterceptor : SaveChangesInterceptor
{
    public override InterceptionResult<int> SavingChanges(DbContextEventData e, InterceptionResult<int> result)
    {
        Convert(e.Context);
        return base.SavingChanges(e, result);
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData e, InterceptionResult<int> result, CancellationToken ct = default)
    {
        Convert(e.Context);
        return base.SavingChangesAsync(e, result, ct);
    }

    private static void Convert(DbContext? context)
    {
        if (context is null) return;
        foreach (var entry in context.ChangeTracker.Entries<ISoftDeletable>()
                                     .Where(x => x.State == EntityState.Deleted))
        {
            entry.State = EntityState.Modified;     // becomes an UPDATE
            entry.Entity.IsDeleted = true;
            entry.Entity.DeletedAt = DateTime.UtcNow;
        }
    }
}

// Registration and filter
builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseSqlServer(cs).AddInterceptors(new SoftDeleteInterceptor()));
// OnModelCreating: modelBuilder.Entity<Product>().HasQueryFilter(p => !p.IsDeleted);

// Usage
var p = await db.Products.FirstAsync(x => x.Id == 2);
db.Products.Remove(p);
await db.SaveChangesAsync();                                   // UPDATE Products SET IsDeleted = 1 ...

var visible = await db.Products.ToListAsync();                 // filter applied
var all = await db.Products.IgnoreQueryFilters().ToListAsync();// admin view
```
Table contents after the delete:

| Id | Name | IsDeleted | DeletedAt |
|---|---|---|---|
| 1 | Keyboard | 0 | NULL |
| 2 | Mouse | 1 | 2026-12-20 10:15 |

`visible` returns only Keyboard. `all` returns both rows.

**Why it matters:** callers keep using `Remove()` as usual, and the "never lose data" rule is enforced in one place.

### Example 3 — The N+1 query problem and its fix (Section 9)
**Problem:** a report loops over customers and runs one query per customer. With 1,000 customers that is 1,001 database round trips.
```csharp
public class Customer
{
    public int CustomerId { get; set; }
    public string Name { get; set; } = "";
    public string City { get; set; } = "";
    public List<Order> Orders { get; set; } = [];
}
public class Order
{
    public int OrderId { get; set; }
    public int CustomerId { get; set; }
    public DateTime OrderDate { get; set; }
    public decimal Amount { get; set; }
}
public record CustomerSummary(string Name, int OrderCount, decimal Total);

// BAD: 1 query for customers + 1 query per customer
var customers = await db.Customers.ToListAsync();
var slow = new List<CustomerSummary>();
foreach (var c in customers)
{
    var orders = await db.Orders.Where(o => o.CustomerId == c.CustomerId).ToListAsync();
    slow.Add(new CustomerSummary(c.Name, orders.Count, orders.Sum(o => o.Amount)));
}

// GOOD: one query, only the needed columns, no change tracking
var fast = await db.Customers
    .AsNoTracking()
    .Select(c => new CustomerSummary(c.Name, c.Orders.Count, c.Orders.Sum(o => o.Amount)))
    .ToListAsync();
```
SQL sent by the good version (roughly):
```sql
SELECT [c].[Name],
       (SELECT COUNT(*) FROM [Orders] AS [o] WHERE [c].[CustomerId] = [o].[CustomerId]) AS [OrderCount],
       COALESCE((SELECT SUM([o0].[Amount]) FROM [Orders] AS [o0] WHERE [c].[CustomerId] = [o0].[CustomerId]), 0.0) AS [Total]
FROM [Customers] AS [c]
```
| Name | OrderCount | Total |
|---|---|---|
| Ravi | 2 | 250.00 |
| Meena | 1 | 80.00 |
| Kiran | 0 | 0.00 |

> [!TIP]
> Turn on `optionsBuilder.LogTo(Console.WriteLine, LogLevel.Information)` in development to count the SQL statements per request. Use `Include` when you need the full entities, and a `Select` projection when you only need a few columns.

**Why it matters:** the number of round trips, not the SQL itself, is usually the real cost.

### Example 4 — A working background queue with `Channel<T>` (Scenario 53)
**Problem:** the note's snippet never creates the channel and has no way to add work. Here is a complete queue: the endpoint returns 202 at once, and a worker runs the job.
```csharp
using System.Threading.Channels;

public interface IBackgroundTaskQueue
{
    ValueTask QueueAsync(Func<CancellationToken, ValueTask> workItem);
    ValueTask<Func<CancellationToken, ValueTask>> DequeueAsync(CancellationToken ct);
}

public class BackgroundTaskQueue : IBackgroundTaskQueue
{
    private readonly Channel<Func<CancellationToken, ValueTask>> _channel =
        Channel.CreateBounded<Func<CancellationToken, ValueTask>>(
            new BoundedChannelOptions(100) { FullMode = BoundedChannelFullMode.Wait });

    public ValueTask QueueAsync(Func<CancellationToken, ValueTask> workItem)
    {
        ArgumentNullException.ThrowIfNull(workItem);
        return _channel.Writer.WriteAsync(workItem);   // waits if 100 items are already queued
    }

    public ValueTask<Func<CancellationToken, ValueTask>> DequeueAsync(CancellationToken ct) =>
        _channel.Reader.ReadAsync(ct);
}

public class QueuedWorker(IBackgroundTaskQueue queue, ILogger<QueuedWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var work = await queue.DequeueAsync(stoppingToken);
                await work(stoppingToken);
            }
            catch (OperationCanceledException) { break; }          // app is shutting down
            catch (Exception ex) { logger.LogError(ex, "Work item failed"); }  // keep the worker alive
        }
    }
}

// Program.cs
builder.Services.AddSingleton<IBackgroundTaskQueue, BackgroundTaskQueue>();
builder.Services.AddHostedService<QueuedWorker>();

app.MapPost("/reports", async (IBackgroundTaskQueue queue, ILogger<Program> logger) =>
{
    var id = Guid.NewGuid();
    await queue.QueueAsync(async ct =>
    {
        logger.LogInformation("Report {Id} started", id);
        await Task.Delay(TimeSpan.FromSeconds(2), ct);    // pretend to build a report
        logger.LogInformation("Report {Id} finished", id);
    });
    return Results.Accepted($"/reports/{id}", new { id });
});
```
```text
POST /reports -> 202 Accepted {"id":"5b0d..."}   (returned immediately)
[Information] Report 5b0d... started
[Information] Report 5b0d... finished            (2 seconds later)
```
> [!WARNING]
> Do not capture a Scoped service such as DbContext inside the work item. Inject `IServiceScopeFactory` and create a scope inside the delegate instead. Queued work is lost if the process restarts; use Service Bus for jobs that must not be lost.

**Why it matters:** the bounded channel gives back-pressure, so a flood of requests cannot fill memory without limit.

### Example 5 — Caching decorator, with and without Scrutor (Scenario 55)
**Problem:** add caching to `IProductService` without touching `ProductService`. `Decorate` is not part of ASP.NET Core; it comes from the Scrutor package.
```csharp
using System.Text.Json;
using Microsoft.Extensions.Caching.Distributed;

public interface IProductService
{
    Task<Product?> GetAsync(int id, CancellationToken ct = default);
}

public class ProductService(AppDbContext db) : IProductService
{
    public Task<Product?> GetAsync(int id, CancellationToken ct = default) =>
        db.Products.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, ct);
}

public class CachedProductService(
    IProductService inner, IDistributedCache cache, ILogger<CachedProductService> logger) : IProductService
{
    public async Task<Product?> GetAsync(int id, CancellationToken ct = default)
    {
        var key = $"product:{id}";
        var json = await cache.GetStringAsync(key, ct);
        if (json is not null)
        {
            logger.LogInformation("Cache hit {Key}", key);
            return JsonSerializer.Deserialize<Product>(json);
        }

        var product = await inner.GetAsync(id, ct);
        if (product is not null)
        {
            await cache.SetStringAsync(key, JsonSerializer.Serialize(product),
                new DistributedCacheEntryOptions { AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10) }, ct);
        }
        return product;
    }
}

// Program.cs, option A: Scrutor
builder.Services.AddDistributedMemoryCache();
builder.Services.AddScoped<IProductService, ProductService>();
builder.Services.Decorate<IProductService, CachedProductService>();

// Option B: no extra package
// builder.Services.AddScoped<ProductService>();
// builder.Services.AddScoped<IProductService>(sp =>
//     ActivatorUtilities.CreateInstance<CachedProductService>(sp, sp.GetRequiredService<ProductService>()));
```
```text
GET /products/7  -> loads from SQL, stores in cache
GET /products/7  -> [Information] Cache hit product:7
```
**Why it matters:** controllers still depend only on `IProductService`. You can remove the cache by deleting one registration line, and each class has one job.

### Example 6 — Key Vault secrets without any secret in code (Scenario 46)
**Problem:** the app needs a connection string, but it must not live in `appsettings.json` or in the pipeline. Use a managed identity, an RBAC role on the vault, and a Key Vault reference in the App Service setting. The app code does not change.
```bash
RG=rg-demo; KV=kv-demo-1234; APP=my-webapp

az keyvault create -g $RG -n $KV --enable-rbac-authorization true
az keyvault secret set --vault-name $KV --name DatabaseConnectionString --value "<connection-string>"

# Give the web app an identity and let it read secrets
PRINCIPAL_ID=$(az webapp identity assign -g $RG -n $APP --query principalId -o tsv)
KV_ID=$(az keyvault show -n $KV --query id -o tsv)
az role assignment create --assignee-object-id $PRINCIPAL_ID --assignee-principal-type ServicePrincipal \
  --role "Key Vault Secrets User" --scope $KV_ID

# App setting that points at the secret; "__" maps to ":" in configuration
az webapp config appsettings set -g $RG -n $APP --settings \
  "ConnectionStrings__Default=@Microsoft.KeyVault(SecretUri=https://$KV.vault.azure.net/secrets/DatabaseConnectionString/)"
```
```csharp
// In the app: reads the resolved secret like any normal setting
var cs = builder.Configuration.GetConnectionString("Default");
builder.Services.AddDbContext<AppDbContext>(o => o.UseSqlServer(cs));
```
**Why it matters:** secrets can be rotated in the vault without a redeploy, and nobody (including the pipeline) ever sees the value. If the reference cannot be resolved, check the role assignment first: the identity needs "Key Vault Secrets User".

### Practice
1. Return the second page of 20 orders using keyset pagination (not `Skip`), where the client sends the last `OrderId` it saw.
   **Answer:**
   ```csharp
   var page = await db.Orders.AsNoTracking()
       .Where(o => o.OrderId > lastSeenId)
       .OrderBy(o => o.OrderId)
       .Take(20)
       .ToListAsync();
   ```
   This uses the index directly and does not slow down on deep pages like `Skip(n)` does.
2. An admin screen must show soft-deleted products too. What do you add to the query?
   **Answer:** `db.Products.IgnoreQueryFilters()`.
3. You enabled `EnableRetryOnFailure` and now `BeginTransactionAsync` throws "The configured execution strategy does not support user-initiated transactions". How do you fix it?
   **Answer:** Run the whole transaction inside the execution strategy so it can be retried as a unit:
   ```csharp
   var strategy = db.Database.CreateExecutionStrategy();
   await strategy.ExecuteAsync(async () =>
   {
       await using var tx = await db.Database.BeginTransactionAsync();
       // ... changes ...
       await db.SaveChangesAsync();
       await tx.CommitAsync();
   });
   ```
<!-- examples:end -->
