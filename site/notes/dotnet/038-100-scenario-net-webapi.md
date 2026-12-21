<!-- part: Real-Time Scenarios & Challenges -->
# ASP.NET Core Web API Scenarios — 100 Questions on Middleware, DI, Caching & Security
> From your notes · WebApi · updated 17 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> One hundred Web API scenarios in seven sections: middleware, DI lifetimes, performance and caching, filters and validation, security and versioning, advanced architecture, and testing. Key idea: pick the right pipeline stage for each cross-cutting concern.

```mermaid
flowchart LR
    A["Web API scenarios"] --> S1["Middleware and pipeline"]
    A --> S2["DI and lifecycles"]
    A --> S3["Performance and caching"]
    A --> S4["Filters and validation"]
    A --> S5["Security and versioning"]
    A --> S6["Architecture and patterns"]
    A --> S7["Testing and docs"]
```

```mermaid
flowchart TD
    R["Request"] --> M["Middleware"]
    M --> RT["Routing"]
    RT --> AU["Auth"]
    AU --> FI["Filters"]
    FI --> MB["Model binding and validation"]
    MB --> AC["Action or endpoint"]
    AC --> RS["Response"]
```

### Key points
- **Audit logging**: enable request buffering, then copy the response stream back.
- **Global errors**: UseExceptionHandler and ProblemDetails instead of try-catch everywhere.
- **Pipeline branching**: MapWhen and UseWhen apply logic to selected paths.
- **DI lifetimes**: avoid captive dependencies such as Scoped inside Singleton.
- **Caching**: in-memory, distributed, response and output caching by scenario.
- **Filters**: action, exception and result filters for MVC-level concerns.
- **Validation**: data annotations or FluentValidation with consistent 400 responses.
- **Security**: authentication, CORS, rate limiting and versioning.
- **Testing**: unit tests with mocks, integration tests with WebApplicationFactory.

### Quick example
```csharp
app.UseExceptionHandler("/error");
app.Map("/error", (HttpContext context) =>
{
    var ex = context.Features.Get<IExceptionHandlerFeature>()?.Error;
    return Results.Problem(detail: ex?.Message, statusCode: 500);
});
// Any unhandled exception returns a ProblemDetails 500 JSON body
```

> [!TIP]
> Order matters: place the exception handler first so it wraps everything, and do not leak raw exception messages in production responses.
<!-- visual:end -->

Here is a comprehensive collection of 100+ scenario-based questions and answers for **ASP.NET Core Web API**, covering architecture, performance, security, advanced data handling, and real-time implementation details.

---

### Section 1: Middleware & Request Pipeline (Q1-Q15)

**1. Scenario: You need to log the Request Body and Response Body for auditing.**
**Answer:** Middleware is the place. You must replace the original stream with a memory stream to read it, as streams are read-once.
**Code:**
```csharp
public class AuditMiddleware
{
    private readonly RequestDelegate _next;

    public async Task Invoke(HttpContext context)
    {
        // 1. Log Request
        context.Request.EnableBuffering();
        var requestBody = await new StreamReader(context.Request.Body).ReadToEndAsync();
        context.Request.Body.Position = 0; // Reset for controller

        // 2. Log Response
        var originalBodyStream = context.Response.Body;
        using var memoryStream = new MemoryStream();
        context.Response.Body = memoryStream;

        await _next(context); // Continue pipeline

        memoryStream.Seek(0, SeekOrigin.Begin);
        var responseBody = await new StreamReader(memoryStream).ReadToEndAsync();
        // Log responseBody here...

        memoryStream.Seek(0, SeekOrigin.Begin);
        await memoryStream.CopyToAsync(originalBodyStream); // Copy back to original stream
    }
}
```

**2. Scenario: Handling exceptions globally without `try-catch` in every controller.**
**Answer:** Use the built-in Exception Handler Middleware or a custom middleware.
**Code:**
```csharp
app.UseExceptionHandler("/error"); // Minimal API approach
app.Map("/error", (HttpContext context) => 
{
    var exception = context.Features.Get<IExceptionHandlerFeature>()?.Error;
    return Results.Problem(detail: exception?.Message, statusCode: 500);
});
```

**3. Scenario: Running specific logic only for certain paths (e.g., `/api/admin`).**
**Answer:** Use `MapWhen` or `UseWhen` for branching the pipeline.
**Code:**
```csharp
app.MapWhen(context => context.Request.Path.StartsWithSegments("/admin"), adminApp =>
{
    adminApp.Run(async context => 
    {
        await context.Response.WriteAsync("Admin Area logic");
    });
});
```

**4. Scenario: Adding a custom header to every response.**
**Code:**
```csharp
app.Use(async (context, next) =>
{
    context.Response.OnStarting(() => 
    {
        context.Response.Headers.Add("X-Server", "MyApi-v1");
        return Task.CompletedTask;
    });
    await next();
});
```

**5. Scenario: Middleware order: Why does `UseCors` fail if placed after `UseAuthorization`?**
**Answer:** Middleware runs in order. `UseCors` adds headers to the response. If `UseAuthorization` short-circuits the pipeline (returns 401), the response is sent before `UseCors` runs, resulting in missing CORS headers and browser errors.

**6. Scenario: Implementing Rate Limiting (Throttling).**
**Answer:** Use the built-in Rate Limiting middleware in .NET 7+.
**Code:**
```csharp
builder.Services.AddRateLimiter(options => 
{
    options.AddFixedWindowLimiter("fixed", limiterOptions =>
    {
        limiterOptions.PermitLimit = 4;
        limiterOptions.Window = TimeSpan.FromSeconds(12);
    });
});
app.UseRateLimiter();
// In Controller:
[EnableRateLimiting("fixed")]
public IActionResult Get() => Ok();
```

**7. Scenario: How to dependency inject services into Middleware?**
**Answer:** Via the constructor (Singleton services) or `InvokeAsync` method (Scoped/Transient services).
**Code:**
```csharp
public class MyMiddleware
{
    // Constructor injection for Singleton
    public MyMiddleware(RequestDelegate next, ILogger<MyMiddleware> logger) { }

    // Method injection for Scoped
    public async Task InvokeAsync(HttpContext context, IScopedService service)
    {
        await service.DoWork();
        await _next(context);
    }
}
```

**8. Scenario: Handling culture/language based on HTTP Headers.**
**Answer:** Use `UseRequestLocalization`.
**Code:**
```csharp
var supportedCultures = new[] { "en-US", "fr-FR" };
app.UseRequestLocalization(options =>
{
    options.DefaultRequestCulture = new RequestCulture("en-US");
    options.SupportedCultures = supportedCultures.Select(c => new CultureInfo(c)).ToList();
    options.RequestCultureProviders.Insert(0, new CustomCultureProvider());
});
```

**9. Scenario: Short-circuiting the pipeline (Stopping execution).**
**Answer:** Simply do not call `await next(context)`.
**Code:**
```csharp
app.Map("/maintenance", (app) => 
{
    app.Run(async context => 
    {
        context.Response.StatusCode = 503;
        await context.Response.WriteAsync("Server is under maintenance");
    });
});
```

**10. Scenario: Real-time IP restriction (Whitelisting).**
**Answer:** Custom middleware checking `context.Connection.RemoteIpAddress`.
**Code:**
```csharp
var allowedIPs = new List<string> { "127.0.0.1" };
app.Use(async (context, next) =>
{
    var remoteIp = context.Connection.RemoteIpAddress?.ToString();
    if (!allowedIPs.Contains(remoteIp))
    {
        context.Response.StatusCode = 403;
        return;
    }
    await next();
});
```

**11. Scenario: Accessing Route Data in Middleware.**
**Answer:** It is available in `context.GetRouteData()`. Note: Must run *after* `UseRouting`.

**12. Scenario: Conditional Middleware based on environment.**
**Code:**
```csharp
if (app.Environment.IsDevelopment())
{
    app.UseDeveloperExceptionPage();
}
else
{
    app.UseExceptionHandler("/Error");
}
```

**13. Scenario: Injecting dependencies into `Program.cs` (Minimal API).**
**Answer:** Services are resolved automatically by the delegate parameters.
**Code:**
```csharp
app.MapGet("/users", (IUserService service) => service.GetAll());
```

**14. Scenario: Middleware Factory pattern for complex dependencies.**
**Answer:** Implement `IMiddleware` interface. Register it as Scoped/Transient in DI.
**Code:**
```csharp
public class FactoryMiddleware : IMiddleware
{
    private readonly IScopedService _service;
    public FactoryMiddleware(IScopedService service) => _service = service;
    public async Task InvokeAsync(HttpContext context, RequestDelegate next) { ... }
}
// Register: services.AddScoped<FactoryMiddleware>();
// Use: app.UseMiddleware<FactoryMiddleware>();
```

**15. Scenario: Understanding `IApplicationBuilder` vs `IEndpointRouteBuilder`.**
**Answer:** `IApplicationBuilder` builds the middleware chain. `IEndpointRouteBuilder` is used specifically to define endpoints (MapGet, MapControllerRoute) and runs inside the routing middleware.

---

### Section 2: Dependency Injection (DI) & Lifecycles (Q16-Q30)

**16. Scenario: Captive Dependency Problem (Singleton depending on Scoped).**
**Answer:** This causes bugs. A Singleton lives forever, capturing a Scoped service, preventing it from being disposed/recreated. **Solution:** Pass the Scoped service as a parameter to the method, or use `IServiceScopeFactory`.

**17. Scenario: Resolving a Scoped service inside a Singleton (e.g., BackgroundService).**
**Code:**
```csharp
public class Worker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using (var scope = _scopeFactory.CreateScope())
        {
            var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            // Use dbContext
        }
    }
}
```

**18. Scenario: Accessing `HttpContext` outside of Controllers (e.g., in a Service).**
**Answer:** Inject `IHttpContextAccessor`.
**Code:**
```csharp
builder.Services.AddHttpContextAccessor();

public class UserService
{
    private readonly IHttpContextAccessor _httpContextAccessor;
    public string GetCurrentUser() => _httpContextAccessor.HttpContext?.User?.Identity?.Name;
}
```

**19. Scenario: Implementing the Strategy Pattern (Service Locator anti-pattern replacement).**
**Answer:** Use a factory delegate or resolving `IEnumerable<IService>`.
**Code:**
```csharp
public class PaymentService
{
    private readonly IEnumerable<IPaymentProvider> _providers;
    public void Process(string type) => _providers.First(p => p.Type == type).Pay();
}
```

**20. Scenario: Named options/configuration injection.**
**Code:**
```csharp
// Config
services.Configure<SmtpSettings>("Gmail", config.GetSection("Gmail"));
services.Configure<SmtpSettings>("Outlook", config.GetSection("Outlook"));

// Usage
public EmailSender(IOptionsSnapshot<SmtpSettings> optionsSnapshot)
{
    var gmail = optionsSnapshot.Get("Gmail");
}
```

**21. Scenario: Replacing the default DI container with Autofac.**
**Answer:** Implement `ConfigureContainer` method in `Program.cs` and use `UseServiceProviderFactory`.

**22. Scenario: Open Generic Registration.**
**Code:**
```csharp
services.AddSingleton(typeof(ILogger<>), typeof(Logger<>));
```

**23. Scenario: Keyed Services (.NET 8+).**
**Answer:** Register services with a key, useful for distinguishing implementations.
**Code:**
```csharp
builder.Services.AddKeyedSingleton<ICache, LocalCache>("local");
builder.Services.AddKeyedSingleton<ICache, DistributedCache>("dist");

// Usage in Controller
public Controller([FromKeyedServices("local")] ICache cache) { ... }
```

**24. Scenario: Checking if a service is registered.**
**Code:**
```csharp
var service = serviceProvider.GetService<IMyService>();
if (service != null) { ... }
```

**25. Scenario: `IDisposable` handling in DI.**
**Answer:** The Container handles disposal for services it creates (Scoped/Transient/Singleton) when the scope ends or app shuts down. Do not manually dispose them.

**26. Scenario: Service Locator pattern (Why to avoid?).**
**Answer:** It hides dependencies, making testing harder. Use constructor injection instead.

**27. Scenario: Injecting configuration directly without `IOptions`.**
**Code:**
```csharp
var settings = builder.Configuration.GetSection("ApiSettings").Get<ApiSettings>();
builder.Services.AddSingleton(settings);
```

**28. Scenario: Circular Dependency detection.**
**Answer:** Runtime error. A needs B, B needs A. Solution: Refactor to a third service C, or use Property Injection (rare/lazy).

**29. Scenario: Scrutor for assembly scanning.**
**Code:**
```csharp
using Scrutor;
services.Scan(scan => scan
    .FromAssemblyOf<IUserService>()
    .AddClasses()
    .AsImplementedInterfaces()
    .WithScopedLifetime());
```

**30. Scenario: Multiple implementations of the same interface.**
**Code:**
```csharp
services.AddTransient<INotification, EmailNotification>();
services.AddTransient<INotification, SmsNotification>();

// Inject IEnumerable<INotification> to get both.
```

---

### Section 3: Performance & Caching (Q31-Q45)

**31. Scenario: Optimizing JSON serialization performance.**
**Answer:** Use `System.Text.Json` Source Generators in .NET 6+ to avoid reflection overhead.
**Code:**
```csharp
[JsonSerializable(typeof(List<User>))]
public partial class UserContext : JsonSerializerContext { }

// Program.cs
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.AddContext<UserContext>());
```

**32. Scenario: Output Caching (Caching the whole response).**
**Code:**
```csharp
builder.Services.AddOutputCache();
app.UseOutputCache();

[OutputCache(Duration = 60)]
public IActionResult Get() => Ok();
```

**33. Scenario: Cache Stampede (Thundering Herd).**
**Answer:** Use `Lock` or `SemaphoreSlim` so only one thread reloads the cache while others wait.
**Code:**
```csharp
private static readonly SemaphoreSlim _lock = new(1, 1);

public async Task<Data> GetData()
{
    if(_cache.TryGetValue("key", out Data data)) return data;
    
    await _lock.WaitAsync();
    try {
        if(!_cache.TryGetValue("key", out data)) {
             data = await _db.GetData();
             _cache.Set("key", data);
        }
        return data;
    } finally { _lock.Release(); }
}
```

**34. Scenario: Response Compression (Gzip/Brotli).**
**Code:**
```csharp
builder.Services.AddResponseCompression(options => 
{
    options.EnableForHttps = true;
    options.Providers.Add<BrotliCompressionProvider>();
});
app.UseResponseCompression();
```

**35. Scenario: Streaming large files instead of buffering in memory.**
**Code:**
```csharp
[HttpGet("video")]
public IActionResult GetVideo()
{
    var stream = new FileStream("video.mp4", FileMode.Open);
    return File(stream, "video/mp4", enableRangeProcessing: true);
}
```

**36. Scenario: `async` deadlock prevention.**
**Answer:** Never use `.Result` or `.Wait()` on async methods in ASP.NET Core (it creates deadlocks). Use `await` all the way down. .NET Core sync context is safe, but blocking is still bad practice.

**37. Scenario: `ConfigureAwait(false)` in Web API?**
**Answer:** In ASP.NET Core, `ConfigureAwait(false)` is unnecessary as there is no specific `SynchronizationContext`. It does not improve performance significantly but adds noise. Use it only in libraries.

**38. Scenario: Cancellation Token propagation.**
**Answer:** Pass `CancellationToken` from controller to repo/DB to cancel queries if the client disconnects.
**Code:**
```csharp
public async Task<IActionResult> Get(CancellationToken ct)
{
    var data = await _repo.GetAllAsync(ct);
    return Ok(data);
}
```

**39. Scenario: Efficient Database Paging (Keyset vs Offset).**
**Answer:** Offset (`Skip().Take()`) is slow on deep pages. Keyset (`Where(x => x.Id > lastId)`) is faster.

**40. Scenario: Connection Pooling tuning.**
**Answer:** Adjust `Max Pool Size` in connection string for high concurrency.
**Code:**
`Server=...;Max Pool Size=200;Min Pool Size=5;`

**41. Scenario: High Memory usage due to Large Object Heap (LOH).**
**Answer:** Array allocations > 85,000 bytes go to LOH. Stream responses or use `ArrayPool<T>` for buffers to reduce GC pressure.

**42. Scenario: MemoryCache expiration token.**
**Answer:** Evict cache when data changes.
**Code:**
```csharp
var cts = new CancellationTokenSource();
_cache.Set("key", data, new MemoryCacheEntryOptions()
    .AddExpirationToken(new CancellationChangeToken(cts.Token)));
    
// When data updates:
cts.Cancel();
```

**43. Scenario: Minimal APIs vs Controllers performance.**
**Answer:** Minimal APIs are slightly faster (no controller activation overhead) and use less memory. Good for microservices.

**44. Scenario: Kestrel Thread Pool starvation.**
**Answer:** Use `RunAsync` to unblock threads. If doing synchronous IO, switch to async. Configure `MinThreads` in `Program.cs` if load testing shows delays.
**Code:**
`ThreadPool.SetMinThreads(100, 100);`

**45. Scenario: Distributed Cache (Redis).**
**Code:**
```csharp
builder.Services.AddStackExchangeRedisCache(options => 
{
    options.Configuration = "localhost:6379";
});
// Inject IDistributedCache
```

---

### Section 4: Filters, Validation & Model Binding (Q46-Q60)

**46. Scenario: Global validation error handling (Automatic 400).**
**Code:**
```csharp
builder.Services.AddControllers()
    .ConfigureApiBehaviorOptions(options => 
    {
        options.InvalidModelStateResponseFactory = context => 
        {
            var errors = new { Errors = context.ModelState.Values.SelectMany(v => v.Errors) };
            return new BadRequestObjectResult(errors);
        };
    });
```

**47. Scenario: Custom Action Filter for logging execution time.**
**Code:**
```csharp
public class LogTimeFilter : IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var sw = Stopwatch.StartNew();
        await next();
        sw.Stop();
        // Log sw.ElapsedMilliseconds
    }
}
```

**48. Scenario: Model Binding complex objects from query string.**
**Answer:** Use `[FromQuery]` attribute. ASP.NET Core binds flat query params to object properties automatically.

**49. Scenario: Binding JSON Body AND Query String.**
**Code:**
```csharp
public IActionResult Update([FromBody] UpdateDto body, [FromQuery] string version) { ... }
```

**50. Scenario: Custom Model Binder (e.g., parsing a delimited string into List).**
**Code:**
```csharp
public class DelimitedArrayBinder : IModelBinder
{
    public Task BindModelAsync(ModelBindingContext bindingContext)
    {
        var value = bindingContext.ValueProvider.GetValue(bindingContext.ModelName).FirstValue;
        var result = value?.Split('|').Select(int.Parse).ToArray();
        bindingContext.Result = ModelBindingResult.Success(result);
        return Task.CompletedTask;
    }
}
// Usage: [ModelBinder(BinderType = typeof(DelimitedArrayBinder))] int[] ids
```

**51. Scenario: Exception Filter vs Exception Middleware.**
**Answer:** Exception Filter only handles exceptions inside the MVC pipeline (controllers). Exception Middleware handles everything (static files, routing errors). Middleware is preferred for global handling.

**52. Scenario: Validation using FluentValidation.**
**Code:**
```csharp
builder.Services.AddFluentValidationAutoValidation();
builder.Services.AddValidatorsFromAssemblyContaining<UserValidator>();

public class UserValidator : AbstractValidator<User> 
{
    public UserValidator() { RuleFor(x => x.Name).NotEmpty(); }
}
```

**53. Scenario: Preventing Over-posting (Mass Assignment).**
**Answer:** Use DTOs (Data Transfer Objects) with only the fields you allow to be updated. Never bind directly to Entity Models.

**54. Scenario: `ModelState` validation in Minimal APIs.**
**Answer:** Minimal APIs do not use `ModelState` by default. Use endpoint filters or manual validation.
**Code:**
```csharp
app.MapPost("/users", (User user) => Results.Ok())
   .AddEndpointFilter<ValidationFilter<User>>();
```

**55. Scenario: Result Filter to wrap all responses in a generic wrapper.**
**Code:**
```csharp
public class ResponseWrapperFilter : IAsyncResultFilter
{
    public async Task OnResultExecutionAsync(ResultExecutingContext context, ResultExecutionDelegate next)
    {
        if (context.Result is ObjectResult result)
        {
            context.Result = new ObjectResult(new { Success = true, Data = result.Value });
        }
        await next();
    }
}
```

**56. Scenario: `[ApiController]` attribute behavior.**
**Answer:** It automatically returns 400 for validation errors, infers parameter sources, and requires attribute routing.

**57. Scenario: Binding route and query params to a single object.**
**Answer:** Use `[FromRoute]` and `[FromQuery]` properties inside the DTO or complex binding logic.

**58. Scenario: Polymorphic Model Binding (Deserializing derived types).**
**Answer:** Use `JsonDerivedType` attribute (System.Text.Json) on the base class.
**Code:**
```csharp
[JsonDerivedType(typeof(Dog), "dog")]
[JsonDerivedType(typeof(Cat), "cat")]
public class Animal { }
```

**59. Scenario: Service Filter (Injecting service into Filter).**
**Answer:** Use `ServiceFilter` attribute.
**Code:**
```csharp
[ServiceFilter(typeof(MyActionFilter))]
public IActionResult Get() ...
// Register: services.AddScoped<MyActionFilter>();
```

**60. Scenario: Output Formatter (Returning CSV instead of JSON).**
**Answer:** Create a class implementing `IOutputFormatter` and register it in `MvcOptions`.

---

### Section 5: Security & API Versioning (Q61-Q75)

**61. Scenario: Implementing API Versioning (URL segment).**
**Code:**
```csharp
builder.Services.AddApiVersioning(opt => 
{
    opt.DefaultApiVersion = new ApiVersion(1, 0);
    opt.AssumeDefaultVersionWhenUnspecified = true;
});
// Controller: [ApiVersion("1.0")] [Route("api/v{version:apiVersion}/[controller]")]
```

**62. Scenario: Header-based Versioning.**
**Code:**
```csharp
opt.ApiVersionReader = new HeaderApiVersionReader("X-Api-Version");
```

**63. Scenario: Deprecating an API version.**
**Answer:** Set the `Deprecated` flag in the versioning options or Swagger definition.
**Code:**
`opt.Policies.ApiVersion("1.0").Deprecated();`

**64. Scenario: Enforcing HTTPS.**
**Code:**
```csharp
app.UseHttpsRedirection();
app.UseHsts(); // Strict Transport Security
```

**65. Scenario: CORS Configuration for specific domains.**
**Code:**
```csharp
builder.Services.AddCors(o => o.AddPolicy("MyPolicy", builder =>
{
    builder.WithOrigins("https://client.com")
           .AllowAnyHeader()
           .AllowAnyMethod();
}));
```

**66. Scenario: Exposing CORS Headers (e.g., `X-Custom-Header`).**
**Code:**
`builder.WithExposedHeaders("X-Pagination");`

**67. Scenario: Antiforgery Token in Web API?**
**Answer:** Generally not needed for Stateless APIs (using Tokens). Needed if using Cookie Authentication without Tokens.

**68. Scenario: SQL Injection prevention in Raw SQL queries.**
**Answer:** Always use parameterized queries with `FromSqlRaw`.
**Code:**
`context.Users.FromSqlRaw("SELECT * FROM Users WHERE Name = {0}", name);`

**69. Scenario: Security Headers Middleware.**
**Answer:** Add headers like `X-Frame-Options`, `X-Content-Type-Options`.
**Code:**
```csharp
app.Use(async (context, next) =>
{
    context.Response.Headers.Add("X-Frame-Options", "DENY");
    context.Response.Headers.Add("X-Content-Type-Options", "nosniff");
    await next();
});
```

**70. Scenario: Rate Limiting by User (Client ID).**
**Code:**
```csharp
options.AddPolicy("UserPolicy", httpContext => 
{
    var userId = httpContext.User.FindFirst("sub")?.Value ?? "anon";
    return RateLimitPartition.GetSlidingWindowLimiter(userId, _ => new SlidingWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) });
});
```

**71. Scenario: Swagger Authentication UI setup.**
**Code:**
```csharp
c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme {
    In = ParameterLocation.Header,
    Description = "Enter token",
    Name = "Authorization",
    Type = SecuritySchemeType.Http,
    BearerFormat = "JWT",
    Scheme = "bearer"
});
```

**72. Scenario: Swagger versioning integration.**
**Answer:** Use `SwaggerGenerator` options to read API versions and generate separate documents.

**73. Scenario: Hiding endpoints from Swagger.**
**Answer:** Use `[ApiExplorerSettings(IgnoreApi = true)]`.

**74. Scenario: Implementing Basic Authentication.**
**Answer:** Custom Middleware or `AuthenticationHandler`.
**Code:**
```csharp
builder.Services.AddAuthentication("Basic")
    .AddScheme<AuthenticationSchemeOptions, BasicAuthHandler>("Basic", null);
```

**75. Scenario: IP Safe List (IP Filtering).**
**Answer:** Custom Action Filter or Middleware checking `RemoteIpAddress`.

---

### Section 6: Advanced Architecture & Patterns (Q76-Q90)

**76. Scenario: Problem Details (RFC 7807) standard error format.**
**Code:**
```csharp
builder.Services.AddProblemDetails();
// Exception handler automatically returns `ProblemDetails` JSON.
```

**77. Scenario: Implementing CQRS pattern.**
**Answer:** Use MediatR library. Decouple read and write logic.
**Code:**
```csharp
public record GetOrderQuery(int Id) : IRequest<Order>;
public class GetOrderHandler : IRequestHandler<GetOrderQuery, Order> { ... }
// Controller: await _mediator.Send(new GetOrderQuery(1));
```

**78. Scenario: Pipeline Behavior (Validation in CQRS).**
**Code:**
```csharp
public class ValidationBehavior<TRequest, TResponse> : IPipelineBehavior<TRequest, TResponse>
{
    public async Task<TResponse> Handle(TRequest request, RequestHandlerDelegate<TResponse> next, CancellationToken ct)
    {
        // Validate request
        return await next();
    }
}
```

**79. Scenario: Health Checks for Database.**
**Code:**
```csharp
builder.Services.AddHealthChecks()
    .AddSqlServer(connectionString);
app.MapHealthChecks("/health");
```

**80. Scenario: Background Tasks (Fire and Forget).**
**Code:**
```csharp
public class EmailService
{
    public void SendEmail() => Task.Run(async () => { /* logic */ });
}
// Better approach: Use IHostedService or BackgroundService.
```

**81. Scenario: Background Queue (Producer/Consumer).**
**Answer:** Use `System.Threading.Channels`.
**Code:**
```csharp
public class BackgroundQueue
{
    private readonly Channel<Func<CancellationToken, ValueTask>> _jobs;
    public BackgroundQueue() => _jobs = Channel.CreateBounded<Func<CancellationToken, ValueTask>>(100);
    public async ValueTask QueueJob(Func<CancellationToken, ValueTask> job) => await _jobs.Writer.WriteAsync(job);
}
```

**82. Scenario: Domain Events.**
**Answer:** Raise events inside Entity, dispatch them in `SaveChanges` override using MediatR.

**83. Scenario: Unit of Work Pattern.**
**Answer:** Wrap `DbContext` in a `UnitOfWork` class to commit all changes at once. EF Core `DbContext` is already a Unit of Work, but explicit wrapper adds abstraction.

**84. Scenario: Result Pattern (Returning Success/Failure objects instead of Exceptions).**
**Code:**
```csharp
public class Result<T>
{
    public T Data { get; }
    public bool IsSuccess { get; }
    public string Error { get; }
}
// Controller: return Ok(result.Data) vs BadRequest(result.Error)
```

**85. Scenario: Decommissioning legacy code (Strangler Fig Pattern).**
**Answer:** Route specific paths to the new API via YARP (Yet Another Reverse Proxy) or Nginx, slowly migrating endpoints.

**86. Scenario: Distributed Tracing (OpenTelemetry).**
**Code:**
```csharp
builder.Services.AddOpenTelemetry()
    .WithTracing(b => b.AddAspNetCoreInstrumentation().AddConsoleExporter());
```

**87. Scenario: Outbox Pattern for reliable messaging.**
**Answer:** Save message to "Outbox" table in the same DB transaction as the entity. A background worker reads and sends messages to RabbitMQ/ServiceBus.

**88. Scenario: Ingesting large files.**
**Answer:** Use Multipart form data and stream directly to Blob Storage to avoid memory usage.
**Code:**
```csharp
[HttpPost]
public async Task<IActionResult> Upload(IFormFile file)
{
    await using var stream = file.OpenReadStream();
    await _blobClient.UploadAsync(stream);
}
```

**89. Scenario: Server-Sent Events (SSE) in API.**
**Code:**
```csharp
app.MapGet("/stream", async (CancellationToken ct) => 
{
    async IAsyncEnumerable<string> StreamData()
    {
        while (!ct.IsCancellationRequested)
        {
            yield return $"data: {DateTime.Now}\n\n";
            await Task.Delay(1000, ct);
        }
    }
    return Results.Text(StreamData(), "text/event-stream");
});
```

**90. Scenario: GraphQL integration.**
**Answer:** Use `HotChocolate` library.
**Code:**
`builder.Services.AddGraphQLServer().AddQueryType<Query>();`

---

### Section 7: Testing & Documentation (Q91-Q100)

**91. Scenario: Integration Testing with WebApplicationFactory.**
**Code:**
```csharp
public class ApiTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;
    public ApiTests(WebApplicationFactory<Program> factory) => _client = factory.CreateClient();

    [Fact]
    public async Task Get_ReturnsOk() => 
        (await _client.GetAsync("/api/users")).EnsureSuccessStatusCode();
}
```

**92. Scenario: Mocking `HttpContext` in Unit Tests.**
**Code:**
```csharp
var context = new DefaultHttpContext();
context.User = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim("sub", "123") }));
var controller = new UserController { ControllerContext = new ControllerContext { HttpContext = context } };
```

**93. Scenario: Using `TestServer` for middleware testing.**
**Answer:** `WebApplicationFactory` wraps `TestServer`. Use it to invoke middleware pipelines.

**94. Scenario: Swagger XML Documentation.**
**Code:**
```csharp
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c => 
{
    var xmlFile = $"{Assembly.GetExecutingAssembly().GetName().Name}.xml";
    var xmlPath = Path.Combine(AppContext.BaseDirectory, xmlFile);
    c.IncludeXmlComments(xmlPath);
});
```

**95. Scenario: Handling DateOnly struct in Swagger (.NET 7+).**
**Answer:** Use `Swashbuckle.AspNetCore.Filters` or custom schema filter to show date format correctly.

**96. Scenario: Testing protected endpoints in Integration Tests.**
**Answer:** Add the Bearer token to the HttpClient default headers before sending request.

**97. Scenario: Global Handling of `BadHttpRequestException` (Body parsing errors).**
**Answer:** Configure `BadHttpRequestException` handling in `ConfigureKestrel` options or Middleware.

**98. Scenario: Time Travel Testing (Testing time-dependent logic).**
**Answer:** Inject `TimeProvider` or `IDateTime` interface instead of `DateTime.UtcNow`.

**99. Scenario: Testcontainers for Database Tests.**
**Answer:** Use `Testcontainers.MsSql` (or Postgres) module to spin up a real DB in Docker for integration tests instead of InMemory DB.

**100. Scenario: API Contract Testing (Pact).**
**Answer:** Use `PactNet` to verify that the API adheres to the contract expected by the consumer, preventing breaking changes.

<!-- examples:start -->
## More examples & practice

The scenarios above are mostly short snippets. These examples show complete, working versions of a few of them: global error handling with `IExceptionHandler`, endpoint-filter validation, keyset paging, testable time, and integration tests with a fake login.

### Example 1 — Global exception handling with IExceptionHandler (Q2, Q76)
Q2 uses a plain error endpoint. In .NET 8 you can write a typed handler that maps exception types to status codes and returns a proper `ProblemDetails` body, without leaking internals.
```csharp
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

public sealed class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken ct)
    {
        logger.LogError(exception, "Unhandled exception for {Path}", httpContext.Request.Path);

        var (status, title) = exception switch
        {
            KeyNotFoundException => (StatusCodes.Status404NotFound, "Resource not found"),
            ArgumentException    => (StatusCodes.Status400BadRequest, "Invalid request"),
            _                    => (StatusCodes.Status500InternalServerError, "Server error")
        };

        httpContext.Response.StatusCode = status;
        await httpContext.Response.WriteAsJsonAsync(new ProblemDetails
        {
            Status = status,
            Title = title,                       // safe, generic text
            Instance = httpContext.Request.Path
        }, ct);

        return true; // handled, stop other handlers
    }
}

// Program.cs
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();
var app = builder.Build();
app.UseExceptionHandler();   // no path needed when handlers are registered
app.MapGet("/orders/{id:int}", (int id) =>
    id == 0 ? throw new KeyNotFoundException() : Results.Ok(new { id }));
```
Calling `GET /orders/0` returns:
```json
{
  "title": "Resource not found",
  "status": 404,
  "instance": "/orders/0"
}
```
**Why it matters:** the exception message and stack trace stay in the logs. The client only sees a stable, generic body.

### Example 2 — Validating a minimal API body with an endpoint filter (Q54)
Minimal APIs do not validate data annotations by themselves. Q54 mentions `ValidationFilter<T>` but does not show it. Here is a full version.
```csharp
using System.ComponentModel.DataAnnotations;

public record CreateUser(
    [property: Required, StringLength(50)] string Name,
    [property: Required, EmailAddress] string Email);

public class ValidationFilter<T> : IEndpointFilter where T : class
{
    public async ValueTask<object?> InvokeAsync(
        EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var model = context.Arguments.OfType<T>().FirstOrDefault();
        if (model is null)
            return Results.BadRequest("Request body is missing.");

        var results = new List<ValidationResult>();
        if (!Validator.TryValidateObject(model, new ValidationContext(model), results, validateAllProperties: true))
        {
            var errors = results
                .GroupBy(r => r.MemberNames.FirstOrDefault() ?? string.Empty)
                .ToDictionary(g => g.Key, g => g.Select(r => r.ErrorMessage ?? "Invalid value").ToArray());
            return Results.ValidationProblem(errors);   // 400 with ProblemDetails
        }

        return await next(context);
    }
}

// Program.cs
app.MapPost("/users", (CreateUser user) => Results.Created($"/users/1", user))
   .AddEndpointFilter<ValidationFilter<CreateUser>>();
```
Sending `{ "name": "", "email": "not-an-email" }` returns `400`:
```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": {
    "Name": ["The Name field is required."],
    "Email": ["The Email field is not a valid e-mail address."]
  }
}
```
**Why it matters:** the filter is generic, so one class protects every POST/PUT endpoint, and the error shape matches what `[ApiController]` returns.

### Example 3 — Keyset paging with EF Core (Q39)
Offset paging (`Skip(10000).Take(20)`) makes SQL Server read and discard 10,000 rows. Keyset paging seeks straight to the next row using the primary key index.
```csharp
public record OrderDto(int OrderId, int CustomerId, DateTime OrderDate, decimal Amount);
public record Page<T>(IReadOnlyList<T> Items, int? NextCursor);

app.MapGet("/orders", async (AppDbContext db, CancellationToken ct, int? after = null, int size = 20) =>
{
    size = Math.Clamp(size, 1, 100);

    IQueryable<Order> query = db.Orders.AsNoTracking();
    if (after is int lastId)
        query = query.Where(o => o.OrderId > lastId);      // seek, no skipping

    var rows = await query
        .OrderBy(o => o.OrderId)
        .Take(size + 1)                                    // one extra row tells us if there is a next page
        .Select(o => new OrderDto(o.OrderId, o.CustomerId, o.OrderDate, o.Amount))
        .ToListAsync(ct);

    var hasMore = rows.Count > size;
    var items = hasMore ? rows.Take(size).ToList() : rows;
    return new Page<OrderDto>(items, hasMore ? items[^1].OrderId : null);
});
```
`GET /orders?after=40&size=2` returns:
```json
{
  "items": [
    { "orderId": 41, "customerId": 7, "orderDate": "2026-03-01T00:00:00", "amount": 120.50 },
    { "orderId": 42, "customerId": 3, "orderDate": "2026-03-01T00:00:00", "amount": 75.00 }
  ],
  "nextCursor": 42
}
```
> [!TIP]
> If you sort by a non-unique column such as `OrderDate`, add the id as a tie-breaker and use a two-column cursor, or rows will be skipped or repeated.

**Why it matters:** the cost of page 5,000 is the same as page 1.

### Example 4 — Testing time-dependent logic with TimeProvider (Q98)
Q98 says to inject `TimeProvider` but shows no code. `TimeProvider` is built into .NET 8, and `FakeTimeProvider` comes from the `Microsoft.Extensions.TimeProvider.Testing` package.
```csharp
// Production code
public class TokenService(TimeProvider clock)
{
    public bool IsExpired(DateTimeOffset issuedAt, TimeSpan lifetime)
        => clock.GetUtcNow() >= issuedAt + lifetime;
}

// Program.cs
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<TokenService>();

// Test (xUnit)
using Microsoft.Extensions.Time.Testing;

public class TokenServiceTests
{
    [Fact]
    public void Token_expires_after_lifetime()
    {
        var start = new DateTimeOffset(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);
        var clock = new FakeTimeProvider(start);
        var sut = new TokenService(clock);

        Assert.False(sut.IsExpired(start, TimeSpan.FromMinutes(30)));

        clock.Advance(TimeSpan.FromMinutes(31));   // "time travel", no Thread.Sleep

        Assert.True(sut.IsExpired(start, TimeSpan.FromMinutes(30)));
    }
}
```
**Why it matters:** the test runs in milliseconds and never depends on the real clock, so it is never flaky.

### Example 5 — Integration test for a protected endpoint with a fake login (Q91, Q96)
Instead of generating real JWTs in tests, replace the authentication scheme in the test host with a handler that always signs in a test user.
```csharp
using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Options;

public class TestAuthHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger,
    UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var claims = new[] { new Claim(ClaimTypes.Name, "test-user"), new Claim(ClaimTypes.Role, "Admin") };
        var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, "Test"));
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(principal, "Test")));
    }
}

public class SecureEndpointTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    [Fact]
    public async Task Anonymous_gets_401()
    {
        var client = factory.CreateClient();
        var response = await client.GetAsync("/api/admin/report");
        Assert.Equal(System.Net.HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Logged_in_user_gets_200()
    {
        var client = factory.WithWebHostBuilder(b => b.ConfigureTestServices(services =>
            services.AddAuthentication("Test")
                    .AddScheme<AuthenticationSchemeOptions, TestAuthHandler>("Test", _ => { })))
            .CreateClient();

        var response = await client.GetAsync("/api/admin/report");
        response.EnsureSuccessStatusCode();
    }
}
// Needed at the end of Program.cs so the test project can see the entry point:
// public partial class Program { }
```
**Why it matters:** you test the real pipeline, routing and authorization policies, without a token server.

### Practice
1. Your Singleton `ReportCache` takes a scoped `AppDbContext` in its constructor. How can you make ASP.NET Core fail fast instead of silently capturing it?
   **Answer:** turn on scope validation (it is on by default only in Development):
   ```csharp
   builder.Host.UseDefaultServiceProvider(o =>
   {
       o.ValidateScopes = true;    // throws on scoped-in-singleton
       o.ValidateOnBuild = true;   // checks registrations at startup
   });
   ```
2. The fixed-window limiter from Q6 rejects extra requests with 503 by default. How do you return 429 Too Many Requests?
   **Answer:** set `options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;` inside `AddRateLimiter(options => ...)`.
3. Change Example 3 so the page size is limited to 50 at most.
   **Answer:** `size = Math.Clamp(size, 1, 50);`
<!-- examples:end -->
