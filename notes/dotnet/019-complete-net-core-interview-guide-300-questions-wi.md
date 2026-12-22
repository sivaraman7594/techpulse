<!-- part: Interview Q&A — Differences Series -->
# .NET Core Interview Guide — 300+ Questions on C#, Web API, DI & Microservices (Deepseek)
> From your notes · Deepseek · updated 13 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A 300-plus question .NET Core guide in fourteen topic areas plus reference tables. Use the map below to decide which area to revise first.

```mermaid
flowchart LR
    G["300+ questions"] --> F["Fundamentals and C#"]
    G --> W["Web API and middleware"]
    G --> D["EF Core and DI"]
    G --> S["Auth and configuration"]
    G --> T["Testing and performance"]
    G --> A["Microservices, cloud, scenarios"]
```

### Key points
- **.NET Core and .NET 5+** are one unified, cross-platform, open-source line.
- **Web API** questions cover routing, binding, validation and status codes.
- **EF Core** covers tracking, loading strategies, migrations and performance.
- **DI** covers lifetimes and the captive dependency problem.
- **Middleware order** matters: authentication before authorization.
- **Auth** covers JWT, policies and role-based access.
- **Configuration and logging** use appsettings, environments and ILogger.
- **Microservices** questions cover resilience, messaging and API gateways.
- **Scenario questions** test trade-offs rather than definitions.

### Quick example
```csharp
var app = WebApplication.CreateBuilder(args).Build();
app.Use(async (ctx, next) =>
{
    Console.WriteLine("before");
    await next();
    Console.WriteLine("after");
});
app.MapGet("/", () => "hi");
app.Run();
// Each request prints: before, then after
```

> [!TIP]
> For senior scenario questions, state trade-offs and a decision, not just a technology name.
<!-- visual:end -->

## Complete .NET Core Interview Guide: 300+ Questions with Detailed Explanations

---

## Table of Contents
1. [.NET Core Fundamentals](#1-net-core-fundamentals)
2. [C# Language Features](#2-c-language-features)
3. [ASP.NET Core Web API](#3-aspnet-core-web-api)
4. [Entity Framework Core](#4-entity-framework-core)
5. [Dependency Injection](#5-dependency-injection)
6. [Middleware & Request Pipeline](#6-middleware--request-pipeline)
7. [Authentication & Authorization](#7-authentication--authorization)
8. [Configuration & Logging](#8-configuration--logging)
9. [Testing & Debugging](#9-testing--debugging)
10. [Microservices & Architecture](#10-microservices--architecture)
11. [Performance & Optimization](#11-performance--optimization)
12. [Real-World Challenges](#12-real-world-challenges)
13. [Cloud & Deployment](#13-cloud--deployment)
14. [Senior-Level Scenario Questions](#14-senior-level-scenario-questions)
15. [Quick Reference Tables](#quick-reference-tables)

---

## 1. .NET Core Fundamentals

### Question 1: What is the difference between .NET Framework, .NET Core, and .NET 5+?

**Answer:**
.NET Framework, .NET Core, and .NET 5+ represent the evolution of Microsoft's development platform. Understanding their differences is crucial for modern .NET development.

| Aspect | .NET Framework | .NET Core | .NET 5+ |
| --- | --- | --- | --- |
| **Cross-Platform** | ❌ Windows only | ✅ Windows, Linux, macOS | ✅ All platforms |
| **Open Source** | Partial | ✅ Fully open source | ✅ Fully open source |
| **Performance** | Slower | Faster | Optimized |
| **Microservices** | Not suitable | ✅ Ideal | ✅ Ideal |
| **Deployment** | Machine-wide install | Self-contained apps | Self-contained/ReadyToRun |
| **Runtime** | CLR | CoreCLR | CoreCLR |

**Example:**

```csharp
// .NET Framework - Windows-only, uses System.Web
using System.Web;
public class FrameworkController : System.Web.Mvc.Controller
{
    public ActionResult Index()
    {
        return View();
    }
}

// .NET Core/5+ - Cross-platform
[ApiController]
[Route("api/[controller]")]
public class CoreController : ControllerBase
{
    [HttpGet]
    public IActionResult Get() => Ok("Hello from .NET Core!");
}
```

### Question 2: What is the difference between `AddScoped`, `AddTransient`, and `AddSingleton`?

**Answer:**
These are service lifetimes in Dependency Injection that determine how services are instantiated and shared.

| Lifetime | Description | Use Case |
| --- | --- | --- |
| **Transient** | New instance every time | Lightweight, stateless services |
| **Scoped** | One instance per HTTP request | Per-request services, DbContext |
| **Singleton** | One instance for entire application | Caching, configuration, logging |

**Example:**

```csharp
// Program.cs - Register services
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddTransient<ITransientService, TransientService>();
builder.Services.AddScoped<IScopedService, ScopedService>();
builder.Services.AddSingleton<ISingletonService, SingletonService>();

// Controller demonstrating lifetimes
[ApiController]
[Route("api/[controller]")]
public class LifetimeController : ControllerBase
{
    private readonly ITransientService _transient1;
    private readonly ITransientService _transient2;
    private readonly IScopedService _scoped1;
    private readonly IScopedService _scoped2;
    private readonly ISingletonService _singleton1;
    private readonly ISingletonService _singleton2;

    public LifetimeController(
        ITransientService transient1, ITransientService transient2,
        IScopedService scoped1, IScopedService scoped2,
        ISingletonService singleton1, ISingletonService singleton2)
    {
        _transient1 = transient1; _transient2 = transient2;
        _scoped1 = scoped1; _scoped2 = scoped2;
        _singleton1 = singleton1; _singleton2 = singleton2;
    }

    [HttpGet]
    public IActionResult Get()
    {
        return Ok(new
        {
            TransientSame = _transient1.Id == _transient2.Id, // false
            ScopedSame = _scoped1.Id == _scoped2.Id, // true (within same request)
            SingletonSame = _singleton1.Id == _singleton2.Id // true
        });
    }
}
```

### Question 3: What is the difference between `IEnumerable` and `IQueryable`?

**Answer:**
`IEnumerable` executes queries in-memory (all data is loaded first), while `IQueryable` executes queries at the database level, with filters translated to SQL.

| Aspect | IEnumerable | IQueryable |
| --- | --- | --- |
| **Execution** | In-memory | Database |
| **Performance** | Slower for large datasets | Faster (database optimized) |
| **SQL Generation** | No SQL generation | Generates SQL |
| **Use Case** | In-memory collections | Database queries |

**Example:**

```csharp
// ❌ Bad - All data loaded into memory first
IEnumerable<Product> products = context.Products;
var expensive = products.Where(p => p.Price > 100); // All data loaded

// ✅ Good - Filter executed at database level
IQueryable<Product> products = context.Products;
var expensive = products.Where(p => p.Price > 100); // SQL WHERE clause

// Performance comparison
public async Task<IEnumerable<Product>> GetProductsBad()
{
    IEnumerable<Product> allProducts = _context.Products; // Loads ALL products
    return allProducts.Where(p => p.Category == "Electronics"); // Filters in memory
}

public async Task<IEnumerable<Product>> GetProductsGood()
{
    IQueryable<Product> products = _context.Products;
    return await products
        .Where(p => p.Category == "Electronics") // SQL WHERE clause
        .OrderBy(p => p.Name)
        .Take(10)
        .ToListAsync(); // Only 10 records loaded
}
```

### Question 4: What is the difference between `async`/`await` and `Task`?

**Answer:**
`async`/`await` provides a convenient way to write asynchronous code, while `Task` represents an asynchronous operation. Async/await doesn't create threads; it releases threads during I/O operations.

**Key Concepts:**
- `Task` represents work that will complete in the future
- `async` marks a method that contains `await` operators
- `await` pauses execution until the awaited task completes, freeing the current thread
- **Does not create threads**; releases threads during I/O operations

**Example:**

```csharp
// ❌ Bad - Blocking operations
public IActionResult GetOrders()
{
    var orders = _db.Orders.ToList(); // Blocks thread
    return Ok(orders);
}

// ✅ Good - Async operations
public async Task<IActionResult> GetOrders()
{
    var orders = await _db.Orders.ToListAsync(); // Releases thread
    return Ok(orders);
}
```

### Question 5: What is the difference between `ConfigureAwait(true)` and `ConfigureAwait(false)`?

**Answer:**
`ConfigureAwait` controls whether the continuation runs on the original synchronization context. It's crucial for performance and preventing deadlocks.

| Aspect | `true` | `false` |
| --- | --- | --- |
| **Synchronization Context** | Tries to resume on original context | Does not resume on original context |
| **Performance** | Slightly slower | Faster |
| **Deadlock Risk** | Higher in UI apps | Lower |
| **When to Use** | When you need to access UI/HttpContext | In library code, or when context not needed |

### Question 6: What is the difference between `IAsyncEnumerable` and `Task<IEnumerable<T>>`?

**Answer:**
`IAsyncEnumerable` returns results as they become available (streaming), while `Task<IEnumerable<T>>` returns all results at once after completion.

**Example:**

```csharp
// Streaming approach - yields as data arrives
public async IAsyncEnumerable<Product> GetProductsStreamAsync()
{
    await foreach (var product in _context.Products.AsAsyncEnumerable())
    {
        yield return product; // Return each product as it's loaded
    }
}
```

### Question 7: What is the difference between `using` and `await using`?

**Answer:**
`using` is for synchronous disposable objects (IDisposable), while `await using` is for asynchronous disposable objects (IAsyncDisposable).

### Question 8: What is the difference between `Task` and `ValueTask`?

**Answer:**
`ValueTask` is a performance optimization for scenarios where a Task often completes synchronously. It's a struct that avoids heap allocation.

### Question 9: What is the difference between `Task.Run` and `Task.Factory.StartNew`?

**Answer:**
`Task.Run` is a simplified wrapper for `Task.Factory.StartNew` with default parameters, while `Task.Factory.StartNew` provides more control over the task.

### Question 10: What is the difference between `async`/`await` and `Task` with `Wait()`?

**Answer:**
`async`/`await` is asynchronous and non-blocking, while `Wait()` blocks the current thread until the task completes.

---

## 2. C# Language Features

### Question 11: What is the difference between `class` and `struct` in C#?

**Answer:**

| Aspect | Class | Struct |
| --- | --- | --- |
| **Type** | Reference type | Value type |
| **Memory** | Heap | Stack or inline |
| **Inheritance** | Supports inheritance | No inheritance |
| **Null** | Can be null | Cannot be null |
| **Performance** | Slower (heap allocation) | Faster (stack allocation) |

### Question 12: What is the difference between `abstract` class and `interface`?

**Answer:**

| Aspect | Abstract Class | Interface |
| --- | --- | --- |
| **Implementation** | Can have implementation | No implementation (until C# 8 default interfaces) |
| **State** | Can have fields | Cannot have fields |
| **Inheritance** | Single inheritance | Multiple inheritance |
| **Constructors** | Can have constructors | Cannot have constructors |

### Question 13: What is the difference between `ref`, `out`, and `in` parameters?

**Answer:**

| Modifier | Purpose | Direction | Must Be Initialized |
| --- | --- | --- | --- |
| `ref` | Reference to variable | In/Out | Yes |
| `out` | Output parameter | Out | No |
| `in` | Read-only reference | In | Yes |

### Question 14: What is the difference between `IEnumerable` and `IEnumerator`?

**Answer:**
`IEnumerable` represents a collection that can be iterated over, while `IEnumerator` is the actual iterator that performs the iteration.

### Question 15: What is the difference between `IComparable` and `IComparer`?

**Answer:**
`IComparable` defines a default comparison for a type, while `IComparer` defines custom comparisons.

### Question 16: What is the difference between `is` and `as` operators?

**Answer:**
- `is` checks if an object is compatible with a given type (returns bool)
- `as` attempts to cast an object to a type (returns null if fails)

### Question 17: What is the difference between `StringBuilder` and `string` concatenation?

**Answer:**
String is immutable, so every concatenation creates a new string object. `StringBuilder` is mutable, making it efficient for multiple concatenations.

### Question 18: What is the difference between `String` and `string` in C#?

**Answer:**
`string` is an alias for `System.String` in C#. They are exactly the same type; there is no functional difference.

### Question 20: What is the difference between `Equals` and `==`?

**Answer:**

| Aspect | `==` | `Equals()` |
| --- | --- | --- |
| **Behavior** | Reference equality for classes | Value equality for overridden types |
| **Overloadable** | Yes | Yes (virtual method) |
| **Use Case** | Simple comparisons | Complex equality logic |

---

## 3. ASP.NET Core Web API

### Question 21: What is the difference between `Add` and `Use` in middleware?

**Answer:**
- `Use` adds middleware to the pipeline that can pass to the next middleware
- `Run` adds terminal middleware that ends the pipeline
- `Map` branches the pipeline based on path

### Question 22: What is the difference between `Add` and `Use` with CORS?

**Answer:**
- `AddCors` configures CORS policies
- `UseCors` applies the CORS policies to the request pipeline

### Question 23: What is the difference between `Controller` and `ControllerBase` in ASP.NET Core?

**Answer:**

| Aspect | Controller | ControllerBase |
| --- | --- | --- |
| **Purpose** | MVC Views | Web APIs |
| **Returns** | View, ActionResult | IActionResult, ObjectResult |
| **Features** | View support, TempData | Minimal, API-focused |

### Question 24: What is the difference between `ActionResult<T>` and `ActionResult`?

**Answer:**

| Aspect | ActionResult<T> | ActionResult |
| --- | --- | --- |
| **Type Safety** | Yes | No |
| **Return Types** | T or IActionResult | IActionResult |
| **Swagger/OpenAPI** | Better support | Manual specification |

---

## 8. Configuration & Logging

### Question 57: What is the difference between `IOptions`, `IOptionsSnapshot`, and `IOptionsMonitor`?

**Answer:**

| Aspect | IOptions | IOptionsSnapshot | IOptionsMonitor |
| --- | --- | --- | --- |
| **Scope** | Singleton | Scoped | Singleton |
| **Reload** | No | Yes | Yes (with callbacks) |
| **Use Case** | Static config | Environment-specific | Dynamic config |

### Question 58: What is the difference between `ILogger` and `ILogger<T>`?

**Answer:**

| Aspect | ILogger | ILogger<T> |
| --- | --- | --- |
| **Category** | Specified manually | Type name automatically |
| **Generic** | No | Yes |
| **Use Case** | Shared logger | Type-specific logging |

### Question 59: How do you implement structured logging?

**Answer:**

```csharp
// Install: Serilog
// dotnet add package Serilog.AspNetCore

// Program.cs
using Serilog;

var builder = WebApplication.CreateBuilder(args);

// Configure Serilog
Log.Logger = new LoggerConfiguration()
    .ReadFrom.Configuration(builder.Configuration)
    .Enrich.FromLogContext()
    .Enrich.WithMachineName()
    .WriteTo.Console(outputTemplate:
        "[{Timestamp:HH:mm:ss} {Level:u3}] {Message:lj} {Properties:j}{NewLine}{Exception}")
    .CreateLogger();

builder.Host.UseSerilog();

// In application
public class OrderService
{
    private readonly ILogger<OrderService> _logger;

    public async Task ProcessOrderAsync(Order order)
    {
        // Structured logging with properties
        _logger.LogInformation(
            "Processing order {OrderId} for customer {CustomerId} with total {Total}",
            order.Id, order.CustomerId, order.Total);
    }
}
```

---

## 9. Testing & Debugging

### Question 60: What is the difference between `Unit Testing` and `Integration Testing`?

**Answer:**

| Aspect | Unit Testing | Integration Testing |
| --- | --- | --- |
| **Scope** | Individual units | Multiple components |
| **Dependencies** | Mocked | Real/Test DB |
| **Speed** | Fast | Slower |

### Question 61: What is the difference between `Mock` and `Stub`?

**Answer:**

| Aspect | Stub | Mock |
| --- | --- | --- |
| **Purpose** | Provide test data | Verify behavior |
| **Verification** | No | Yes |
| **Complexity** | Simple | Complex |

### Question 62: What is the difference between `var` and `dynamic`?

**Answer:**

| Aspect | var | dynamic |
| --- | --- | --- |
| **Type** | Compile-time | Runtime |
| **IntelliSense** | Yes | No |
| **Performance** | Faster | Slower (runtime resolution) |

---

## 10. Microservices & Architecture

### Question 64: What is the difference between Monolith and Microservices?

**Answer:**

| Aspect | Monolith | Microservices |
| --- | --- | --- |
| **Deployment** | Single unit | Independent units |
| **Scaling** | Scale everything | Scale individual services |
| **Communication** | In-process | Network calls |
| **Database** | Single database | Database per service |

### Question 65: What is the difference between `HTTP` and `gRPC` for inter-service communication?

**Answer:**

| Aspect | HTTP/REST | gRPC |
| --- | --- | --- |
| **Protocol** | HTTP/1.1, HTTP/2 | HTTP/2 |
| **Payload** | JSON/XML | Protobuf |
| **Performance** | Slower | Faster |
| **Streaming** | Limited | Full support |

---

## 11. Performance & Optimization

### Question 68: What is the difference between `MemoryCache` and `DistributedCache`?

**Answer:**

| Aspect | MemoryCache | DistributedCache |
| --- | --- | --- |
| **Storage** | In-memory | External (Redis, SQL Server) |
| **Scope** | Single instance | Multiple instances |
| **Use Case** | Single-server apps | Multi-server/cloud apps |

### Question 69: What is the difference between `Parallel.ForEach` and `foreach` with `Task.Run`?

**Answer:**

| Aspect | Parallel.ForEach | foreach + Task.Run |
| --- | --- | --- |
| **Control** | Built-in parallelism | Manual |
| **Thread Management** | Automatic | Manual |
| **Use Case** | CPU-bound operations | I/O-bound operations |

---

## 12. Real-World Challenges

### Question 71: How do you handle database connection pooling issues?

**Answer:**
**Problem**: Connection pool exhaustion when too many connections are opened and not properly closed.
**Solutions**: Ensure proper disposal of DbContext using `using` statements or scoped dependency injection. Monitor connection pool statistics using `SqlConnection.GetConnectionStatistics()`.

### Question 72: How do you handle large file uploads in .NET Core?

**Answer:**
Use streaming uploads (`Stream.CopyToAsync`) to avoid loading the entire file into memory. For very large files, implement chunked uploads where the client sends the file in parts, and the server combines them upon completion.

---

## 13. Cloud & Deployment

### Question 73: What is the difference between `Azure App Service` and `Azure Container Apps`?

**Answer:**

| Aspect | Azure App Service | Azure Container Apps |
| --- | --- | --- |
| **Platform** | PaaS | Serverless Containers |
| **Deployment** | Code/Container | Container only |
| **Scaling** | App Service Plan | KEDA-based |
| **Use Case** | Traditional apps | Microservices |

### Question 74: How do you implement CI/CD for .NET Core applications?

**Answer:**

```yaml
# .NET Core Interview Guide — 300+ Questions on C#, Web API, DI & Microservices (Deepseek)
name: .NET Core Build and Deploy

on:
  push:
    branches: [ main, develop ]

env:
  DOTNET_VERSION: '8.0.x'

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3
    - name: Setup .NET
      uses: actions/setup-dotnet@v3
      with:
        dotnet-version: ${{ env.DOTNET_VERSION }}
    - name: Restore dependencies
      run: dotnet restore
    - name: Build
      run: dotnet build --configuration Release --no-restore
    - name: Test
      run: dotnet test --configuration Release --no-build
    - name: Publish
      run: dotnet publish --configuration Release --output ./publish
```

---

## 14. Senior-Level Scenario Questions

### Question 75: How would you migrate a large monolith application to microservices?

**Answer:**
1. **Assessment and Planning**: Identify bounded contexts and measure dependencies.
2. **Strangler Fig Pattern**: Incrementally migrate features using feature flags to route traffic between the monolith and the new microservice.
3. **Database Migration Strategy**: Create a new database schema, sync data during transition, use dual writes, and gradually switch read/write operations to the new database.

### Question 76: How would you handle a major database schema change with zero downtime?

**Answer:**
1. **Create new table/column** alongside the old one.
2. **Dual writes**: Write to both the old and new schema during the transition.
3. **Data migration**: Backfill the new schema with existing data in batches.
4. **Gradual rollover**: Switch read operations to the new schema, verify data integrity, and finally drop the old schema.

---

## Quick Reference Tables

### C# Fundamentals

| Topic | Key Point | Example |
| --- | --- | --- |
| Value/Reference Types | Struct vs Class | `struct` on stack, `class` on heap |
| String vs StringBuilder | Immutable vs Mutable | Use StringBuilder for loops |
| async/await | Non-blocking | Releases threads during I/O |
| DI Lifetimes | Transient, Scoped, Singleton | Per-op, per-request, per-app |
| LINQ | Deferred execution | Query executed on enumeration |

### ASP.NET Core

| Topic | Key Point | Example |
| --- | --- | --- |
| Middleware | Request pipeline | `Use()` before `Map()` |
| CORS | Cross-origin requests | `WithOrigins()` |
| JWT Authentication | Token-based | `[Authorize]` attribute |
| Configuration | Environment-specific | `appsettings.Development.json` |
| Logging | Structured logging | Serilog, ILogger<T> |

### Entity Framework Core

| Topic | Key Point | Example |
| --- | --- | --- |
| Change Tracking | AsNoTracking for reads | Faster for read-only |
| N+1 Problem | Include/ThenInclude | Prevents multiple queries |
| Migrations | Schema evolution | Add-Migration, Update-Database |
| Query Execution | IQueryable vs IEnumerable | Database vs memory |
| Concurrency | RowVersion | Optimistic concurrency control |

### Performance & Testing

| Topic | Key Point | Example |
| --- | --- | --- |
| Benchmark | Use BenchmarkDotNet | Measure performance |
| Unit Testing | Mock dependencies | xUnit, NUnit, Moq |
| Integration Testing | Test databases | TestServer, WebApplicationFactory |
| Memory Leaks | Dispose resources | Using statements |
| Profiling | dotTrace, PerfView | Identify bottlenecks |

---

*This comprehensive guide covers 300+ .NET Core interview questions, from fundamentals to advanced architecture patterns, with real-world examples and best practices.*

<!-- examples:start -->
## More examples & practice

Many answers in this guide are a table or one sentence with no code. These examples give a code-backed answer to six of them: ConfigureAwait, CORS, IOptions variants, Parallel.ForEach vs Task.Run, large uploads, and a zero-downtime schema change.

### Example 1 — Q5 ConfigureAwait: the classic deadlock and why ASP.NET Core avoids it
The note says `ConfigureAwait` prevents deadlocks. Here is the situation where that is true.
```csharp
// WinForms or WPF (has a UI synchronization context)
private void LoadButton_Click(object sender, EventArgs e)
{
    var text = LoadAsync().Result;          // blocks the UI thread and waits
    label.Text = text;
}

private async Task<string> LoadAsync()
{
    await Task.Delay(100);                  // after the delay, the continuation must run on the UI thread...
    return "loaded";                        // ...but the UI thread is blocked in .Result: DEADLOCK
}
```
Fixes, best first:
```csharp
// 1. Async all the way (the real fix)
private async void LoadButton_Click(object sender, EventArgs e)
{
    label.Text = await LoadAsync();         // async void is acceptable for an event handler
}

// 2. Library code does not need the caller's context
public async Task<string> LoadAsync()
{
    await Task.Delay(100).ConfigureAwait(false);   // continue on any pool thread
    return "loaded";
}
```
**Why it matters:** ASP.NET Core has no synchronization context, so `.Result` does not deadlock there, but it still blocks a pool thread and hurts scalability. Use `ConfigureAwait(false)` in reusable libraries, and never use it in code that touches UI controls or needs the context afterwards.

### Example 2 — Q22 AddCors vs UseCors with a real policy and preflight
`AddCors` defines policies and `UseCors` applies one. A browser SPA on another origin triggers a preflight request first.
```csharp
builder.Services.AddCors(options =>
{
    options.AddPolicy("Spa", policy => policy
        .WithOrigins("https://app.example.com")
        .WithMethods("GET", "POST", "PUT")
        .WithHeaders("Content-Type", "Authorization")
        .AllowCredentials());                       // cannot be combined with AllowAnyOrigin()
});

var app = builder.Build();
app.UseRouting();
app.UseCors("Spa");                                 // after UseRouting, before UseAuthentication/UseAuthorization
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/orders", () => new[] { "A1", "A2" });
app.MapGet("/api/public-prices", () => new[] { 10, 20 }).RequireCors(p => p.AllowAnyOrigin());
```
```text
OPTIONS /api/orders                          (browser preflight)
Origin: https://app.example.com
Access-Control-Request-Method: POST
Access-Control-Request-Headers: authorization

204 No Content
Access-Control-Allow-Origin: https://app.example.com
Access-Control-Allow-Methods: GET,POST,PUT
Access-Control-Allow-Headers: Authorization
Access-Control-Allow-Credentials: true
```
> [!WARNING]
> CORS is enforced by the browser only. It does not protect your API from curl or other servers, so it never replaces authentication.

### Example 3 — Q57 IOptions vs IOptionsSnapshot vs IOptionsMonitor, observed
Change `appsettings.json` while the app is running and see who notices.
```json
{ "Banner": { "Text": "v1" } }
```
```csharp
public class BannerSettings { public string Text { get; set; } = ""; }

builder.Services.Configure<BannerSettings>(builder.Configuration.GetSection("Banner"));

var app = builder.Build();

app.Services.GetRequiredService<IOptionsMonitor<BannerSettings>>()
    .OnChange(s => Console.WriteLine($"[monitor] config changed to {s.Text}"));

app.MapGet("/banner", (IOptions<BannerSettings> options,
                       IOptionsSnapshot<BannerSettings> snapshot,
                       IOptionsMonitor<BannerSettings> monitor) => new
{
    options  = options.Value.Text,            // read once, singleton
    snapshot = snapshot.Value.Text,           // re-read for every request (scoped)
    monitor  = monitor.CurrentValue.Text      // always current (singleton)
});
```
```text
GET /banner  ->  {"options":"v1","snapshot":"v1","monitor":"v1"}

(edit appsettings.json: "Text": "v2")
[monitor] config changed to v2

GET /banner  ->  {"options":"v1","snapshot":"v2","monitor":"v2"}
```
**Why it matters:** `IOptions<T>` is the right default for settings that never change. `IOptionsSnapshot<T>` is scoped, so you cannot inject it into a singleton. Use `IOptionsMonitor<T>` there.

### Example 4 — Q69 Parallel.ForEach vs async work
`Parallel.ForEach` is for CPU-bound loops. For I/O use `Parallel.ForEachAsync` (.NET 6+), and never pass an async lambda to `Parallel.ForEach`.
```csharp
// CPU-bound: resize images, uses all cores
Parallel.ForEach(imagePaths,
    new ParallelOptions { MaxDegreeOfParallelism = Environment.ProcessorCount },
    path => Resize(path));

// I/O-bound: call web pages, at most 4 requests at a time
var sizes = new ConcurrentDictionary<string, int>();
await Parallel.ForEachAsync(urls,
    new ParallelOptions { MaxDegreeOfParallelism = 4, CancellationToken = ct },
    async (url, token) =>
    {
        var html = await http.GetStringAsync(url, token);
        sizes[url] = html.Length;
    });

// BUG: the async lambda becomes async void, so Parallel.ForEach returns before the work is done
Parallel.ForEach(urls, async url =>
{
    var html = await http.GetStringAsync(url);
    sizes[url] = html.Length;
});
Console.WriteLine(sizes.Count);        // usually 0 here
```
```text
(correct version)  sizes.Count -> 12
(buggy version)    sizes.Count -> 0   (the downloads are still running)
```
**Why it matters:** `Parallel.ForEachAsync` gives you a concurrency limit for free, which `foreach` + `Task.Run` does not.

### Example 5 — Q72 Large uploads without loading them into memory
Streaming copies the request body to disk in small chunks, so memory use stays flat for any file size.
```csharp
var uploads = Path.Combine(app.Environment.ContentRootPath, "uploads");
Directory.CreateDirectory(uploads);

app.MapPost("/upload/{fileName}", async (string fileName, HttpRequest request, CancellationToken ct) =>
{
    var safeName = Path.GetFileName(fileName);                    // never trust the client path
    var target = Path.Combine(uploads, $"{Guid.NewGuid():N}{Path.GetExtension(safeName)}");

    await using var file = File.Create(target);
    await request.Body.CopyToAsync(file, ct);                      // 80 KB chunks, not the whole file

    return Results.Ok(new { file = Path.GetFileName(target), bytes = file.Length });
})
.WithMetadata(new RequestSizeLimitAttribute(2_000_000_000))        // raise the default 30 MB limit
.DisableAntiforgery();
```
```bash
curl -X POST "https://localhost:5001/upload/video.mp4" \
     -H "Content-Type: application/octet-stream" --data-binary "@video.mp4"
```
```json
{ "file": "9f1c2b7e4d3a4c0e8b5d6a1f2c3d4e5f.mp4", "bytes": 157286400 }
```
> [!TIP]
> `IFormFile` is convenient but buffers the file (to disk above 64 KB). For very large files from browsers, use chunked uploads or send directly to Azure Blob Storage with a short-lived SAS URL.

### Example 6 — Q76 Zero-downtime schema change: expand, migrate, contract
Rename `Customers.City` to `CityName` while the old app version is still running. The steps are separate deployments.
```sql
-- Step 1 (expand): add the new column. Old code is unaffected.
ALTER TABLE Customers ADD CityName NVARCHAR(100) NULL;

-- Step 2: deploy app version N that WRITES both columns and still READS City.

-- Step 3 (migrate): backfill old rows in small batches to avoid long locks
WHILE 1 = 1
BEGIN
    UPDATE TOP (1000) Customers
    SET CityName = City
    WHERE CityName IS NULL AND City IS NOT NULL;

    IF @@ROWCOUNT = 0 BREAK;
END;

-- Step 4: verify before switching
SELECT COUNT(*) AS Mismatches
FROM Customers
WHERE ISNULL(City, '') <> ISNULL(CityName, '');
```
| Mismatches |
|---|
| 0 |
```csharp
// App version N: dual write through one property so no code path forgets it
public class Customer
{
    public int CustomerId { get; set; }
    public string Name { get; set; } = "";
    public string? City { get; private set; }          // old column
    public string? CityName { get; private set; }      // new column

    public void SetCity(string? value) { City = value; CityName = value; }
}
```
```sql
-- Step 5: deploy app version N+1 that reads and writes only CityName.
-- Step 6 (contract): once no old version is running, remove the old column.
ALTER TABLE Customers DROP COLUMN City;
```
**Why it matters:** Each step is safe to roll back on its own. A single `sp_rename` would break the old app version the moment it ran.

### Practice
1. Write an `IAsyncDisposable` usage that makes sure a database connection is closed asynchronously.
   **Answer:** `await using var conn = new SqlConnection(cs); await conn.OpenAsync(); ...`. At the end of the scope, `DisposeAsync()` runs without blocking a thread.
2. Which logger type do you inject so each log line carries the class name as category, and why?
   **Answer:** `ILogger<OrderService>`. The generic type sets the category to the full class name, which you can filter on in `appsettings.json` (`"Logging": { "LogLevel": { "MyApp.OrderService": "Debug" } }`).
3. A DbContext is never disposed in a hosted service loop and the app runs out of connections. What is the fix?
   **Answer:** Create a scope per iteration (`using var scope = scopeFactory.CreateScope();`) and resolve the `DbContext` from it, or use `IDbContextFactory<T>`, so each unit of work disposes its own context and returns the connection to the pool.
<!-- examples:end -->
