<!-- part: Interview Q&A -->
# set 2 - Advanced EF Core, Performance, Architecture Patterns, and Azure Integrations.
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
