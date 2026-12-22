<!-- part: Interview Q&A — Differences Series -->
# .NET Differences Interview Set 5 — Networking, Delegates, Caching & .NET Internals
> From your notes · differences · updated 10 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Ten difference questions on networking, delegates and expression trees, caching, DI vs service locator, testing and .NET memory internals. Key idea: HttpClientFactory and distributed caching solve real production problems.

```mermaid
flowchart LR
    A["Set 5"] --> B["Networking"]
    A --> C["C# types"]
    A --> D["Caching"]
    A --> E["Architecture and testing"]
    A --> F["Internals"]
    B --> B1["HttpClient vs HttpClientFactory"]
    B --> B2["REST vs gRPC"]
    C --> C1["Func vs Expression"]
    C --> C2["Delegate vs Event"]
    C --> C3["Tuple vs ValueTuple"]
    D --> D1["IMemoryCache vs IDistributedCache"]
    E --> E1["DI vs Service Locator"]
    E --> E2["Unit vs Integration tests"]
    F --> F1["Stack vs Heap"]
    F --> F2["Managed vs Unmanaged"]
```

### Key points
- **HttpClientFactory**: pools and recycles handlers, avoiding socket exhaustion and stale DNS.
- **REST vs gRPC**: JSON over HTTP for public APIs; Protobuf over HTTP/2 for fast internal calls.
- **Func vs Expression**: Func is runnable code; Expression is code as data that EF translates to SQL.
- **Delegate vs Event**: events only allow += and -=, and only the owner can raise them.
- **ValueTuple**: struct with named elements and no heap allocation; old Tuple is a class.
- **IMemoryCache**: per server and fast; **IDistributedCache** (Redis) is shared across a web farm.
- **DI vs Service Locator**: DI pushes dependencies in the constructor; locator pulls from a global container and hides them.
- **Unit vs Integration**: isolated with mocks and fast vs real components and slower.
- **Stack vs Heap**: stack holds frames and value types; heap holds objects managed by the GC.
- **Managed vs Unmanaged**: CLR manages memory for managed code; unmanaged code (P/Invoke) must be freed manually.

### Quick example
```csharp
// Program.cs
builder.Services.AddHttpClient<IMyService, MyService>();

public class MyService(HttpClient client) : IMyService
{
    public async Task<string> GetAsync() =>
        await client.GetStringAsync("https://api.example.com"); // pooled handler, no socket exhaustion
}

Expression<Func<User, bool>> expr = u => u.Age > 18; // EF translates to WHERE Age > 18
```

> [!TIP]
> Never wrap new HttpClient() in a using block per request; mention IHttpClientFactory or typed clients and Polly or resilience handlers for retries.
<!-- visual:end -->

Here is the final comprehensive set of advanced "Difference" questions, covering Networking, Low-level C#, Architecture, and Modern Design Patterns.

---

### 1. Networking & Web Communication

#### Q1: Difference between `HttpClient` and `HttpClientFactory`.
**Explanation:**
*   **HttpClient:** Implements `IDisposable`. However, disposing of it frequently leads to **Socket Exhaustion** (sockets remain in TIME_WAIT state for 4 minutes). Creating a single static instance solves this but ignores DNS updates.
*   **HttpClientFactory:** Introduced in .NET Core to solve both issues. It manages the lifecycle of `HttpMessageHandler` pools. It recycles handlers to prevent socket exhaustion and refreshes them to handle DNS changes.

**Real-Time Example:**
*   **HttpClient (Wrong):** Creating `new HttpClient()` inside a `using` block in a high-traffic API. The server crashes due to running out of ports.
*   **HttpClientFactory (Right):** Dependency injecting `IHttpClientFactory`. It creates clients efficiently, handles retries (Polly), and manages connections centrally.

**Code:**
```csharp
// Register in Program.cs
builder.Services.AddHttpClient<IMyService, MyService>();

// Usage in Service
public class MyService
{
    private readonly IHttpClientFactory _factory;
    public MyService(IHttpClientFactory factory) => _factory = factory;

    public async Task GetData()
    {
        var client = _factory.CreateClient(); // Managed connection
        await client.GetAsync("https://api.example.com");
    }
}
```

#### Q2: Difference between `REST` and `gRPC`.
**Explanation:**
*   **REST:** Uses JSON/XML (Text-based). Human-readable but large payload. Uses HTTP/1.1. No strict contract definition (OpenAPI/Swagger is optional).
*   **gRPC:** Uses Protocol Buffers (Binary). Smaller payload, much faster. Uses HTTP/2 (multiplexing, server push). Requires a strict `.proto` contract definition.

**Real-Time Example:**
*   **REST:** A public-facing API for third-party developers. JSON is easy to debug in browsers, and anyone can call it via curl.
*   **gRPC:** Internal microservices communication (e.g., Banking Backend to Fraud Detection Service). You need ultra-low latency and high throughput. The contract ensures type safety between services.

---

### 2. Advanced C# Types & Delegates

#### Q3: Difference between `Func` and `Expression`.
**Explanation:**
*   **Func:** A delegate. It represents **executable code**. It compiles down to IL (Intermediate Language). It is opaque; you cannot inspect the logic inside it (like an API call).
*   **Expression:** A data structure (Expression Tree). It represents code as **data**. You can parse it, analyze it, and translate it (e.g., convert C# code into SQL).

**Real-Time Example:**
*   **Func:** A list filter in memory. `List.Where(x => x.Age > 5)`. The code runs immediately.
*   **Expression:** Entity Framework `DbSet.Where(x => x.Age > 5)`. EF cannot "run" this C# code on SQL Server. It receives an **Expression**, parses the tree (`Age > 5`), translates it to SQL (`WHERE Age > 5`), and sends it to the DB.

**Code:**
```csharp
// Func - Executable code
Func<User, bool> func = u => u.Age > 18;
var result = users.Where(func); // Runs in memory

// Expression - Data structure
Expression<Func<User, bool>> expr = u => u.Age > 18;
// EF Core translates 'expr' to SQL
var dbResult = _context.Users.Where(expr); 
```

#### Q4: Difference between `Delegate` and `Event`.
**Explanation:**
*   **Delegate:** A type-safe function pointer. It can be assigned to directly (`=`), wiping out previous subscribers. It can be invoked publicly from outside the class.
*   **Event:** A modified delegate. It adds encapsulation. It prevents outsiders from overwriting subscribers (`=`) or invoking the event directly (`Invoke()`). They can only `+=` (subscribe) or `-=` (unsubscribe).

**Real-Time Example:**
*   **Delegate:** A callback method passed to a generic processor.
*   **Event:** A `Button.Click`. You cannot replace all click handlers from outside the Button class, nor can you force the button to "Click" programmatically from the UI logic. The Button controls when it fires.

**Code:**
```csharp
public class VideoEncoder
{
    // Delegate (Dangerous - can be overwritten)
    public Action<string> OnEncoded; 

    // Event (Safe - can only subscribe)
    public event EventHandler<string> VideoEncoded; 

    public void Encode()
    {
        // Logic...
        OnEncoded?.Invoke("Done"); // Public delegate invocation
        VideoEncoded?.Invoke(this, "Done"); // Protected invocation
    }
}

// Usage
var encoder = new VideoEncoder();
encoder.OnEncoded = msg => Console.WriteLine("A"); // Overwrites!
encoder.OnEncoded = msg => Console.WriteLine("B"); // Only B runs.

encoder.VideoEncoded += (s, msg) => Console.WriteLine("A"); // Subscribe
encoder.VideoEncoded += (s, msg) => Console.WriteLine("B"); // Both run
```

#### Q5: Difference between `Tuple` and `ValueTuple`.
**Explanation:**
*   **Tuple (C# 4):** Reference Type (`class`). Stored on Heap. Allocations involved. Elements are named `Item1`, `Item2`. Clunky syntax.
*   **ValueTuple (C# 7):** Value Type (`struct`). Stored on Stack. No allocation overhead. Supports named elements. Syntax `(int id, string name)`.

**Real-Time Example:**
*   **Tuple:** Legacy code returning multiple values where performance isn't critical.
*   **ValueTuple:** Modern APIs returning composite data without creating a specific DTO class. Example: Returning `(bool Success, string Error)` from a validation method.

**Code:**
```csharp
// Tuple (Old)
public Tuple<int, string> GetOld() => Tuple.Create(1, "A");
var old = GetOld();
Console.WriteLine(old.Item1); // No names

// ValueTuple (New)
public (int Id, string Name) GetNew() => (1, "A");
var newT = GetNew();
Console.WriteLine(newT.Id); // Named property!
```

---

### 3. Caching & State Management

#### Q6: Difference between `IMemoryCache` and `IDistributedCache`.
**Explanation:**
*   **IMemoryCache:** In-process cache. Stored in the web server's RAM. Fast access. **Not shared** between multiple servers (Web Farm).
*   **IDistributedCache:** Out-of-process cache. Stored externally (Redis, SQL Server, NCache). Slower access (network latency). **Shared** across all servers.

**Real-Time Example:**
*   **IMemoryCache:** Caching static configuration data (like a list of Countries) that is small and rarely changes.
*   **IDistributedCache:** Caching a User's Session or Shopping Cart. If the user hits Server A on one request and Server B on the next (Load Balancer), they must see their cart data. Redis shares this state.

---

### 4. Architecture & Testing

#### Q7: Difference between `Dependency Injection` (DI) and `Service Locator` (Anti-Pattern).
**Explanation:**
*   **Dependency Injection:** Dependencies are pushed *into* the class (Constructor Injection). The class is passive. It makes dependencies explicit.
*   **Service Locator:** The class actively *pulls* dependencies from a global container (`_serviceProvider.GetService()`). The class knows about the container. It hides dependencies and makes testing hard.

**Real-Time Example:**
*   **DI:** Good practice. A `Controller` asks for `IUserService` in the constructor. You can easily mock it for tests.
*   **Service Locator:** Bad practice. A `Controller` calls `GlobalServiceProvider.GetService<IUserService>()` inside a method. If you try to test this class without setting up the global container, it crashes.

#### Q8: Difference between `Unit Testing` and `Integration Testing`.
**Explanation:**
*   **Unit Testing:** Tests a single component (class/method) in isolation. All external dependencies (DB, API) are mocked. Fast execution.
*   **Integration Testing:** Tests multiple components working together. Uses real databases, file systems, or test containers. Slower execution.

**Real-Time Example:**
*   **Unit Test:** Testing the `CalculateTax` method. You mock the `IProductRepository`. You just check if `10%` logic is correct.
*   **Integration Test:** Testing the entire "Create Order" flow. You send an HTTP Post to the API, the API writes to a real Test DB, and you verify the row exists. This checks configuration, DB connection strings, and logic.

---

### 5. .NET Internals

#### Q9: Difference between `Stack` and `Heap`.
**Explanation:**
*   **Stack:** Value types (int, bool, structs) and method call frames. Fast allocation/deallocation (LIFO). Memory is automatically cleared when the method exits. Size is limited.
*   **Heap:** Reference types (classes, strings, objects). Slower allocation. Managed by the Garbage Collector. Memory is cleared when no references exist.

**Real-Time Example:**
*   **Stack:** Calculating `int x = 5;`. Created inside a method, destroyed immediately after method ends.
*   **Heap:** `Customer c = new Customer();`. The reference `c` is on the Stack, but the actual `Customer` object is on the Heap. The object lives on until GC collects it.

#### Q10: Difference between `Managed` and `Unmanaged` Code.
**Explanation:**
*   **Managed Code:** Code that runs under the CLR (Common Language Runtime). The CLR handles memory management (GC), type safety, and exception handling. (C#, VB.NET).
*   **Unmanaged Code:** Code that runs directly on the OS. The developer is responsible for memory allocation and freeing. (C++, Win32 APIs, COM components).

**Real-Time Example:**
*   **Managed:** Your standard C# ASP.NET Controller. You don't worry about freeing pointers.
*   **Unmanaged:** You use a legacy C++ DLL to process video frames via `DllImport` (P/Invoke). If the C++ code has a memory leak, your .NET app crashes or suffers memory leaks, and the .NET GC cannot fix it.

<!-- examples:start -->
## More examples & practice

The note names these pairs and shows short snippets. These examples add the parts that are usually asked as follow-ups: resilience on HttpClient, a gRPC contract, expression trees, event pitfalls, the two cache types, and an integration test.

### Example 1 — IHttpClientFactory with a typed client and resilience
The note says the factory avoids socket exhaustion and mentions Polly. This is the current way to add retries, a circuit breaker and timeouts.
```bash
dotnet add package Microsoft.Extensions.Http.Resilience
```
```csharp
builder.Services.AddHttpClient<RatesClient>(c =>
{
    c.BaseAddress = new Uri("https://api.example.com/");
    c.DefaultRequestHeaders.Add("Accept", "application/json");
})
.SetHandlerLifetime(TimeSpan.FromMinutes(5))     // recycle handlers so DNS changes are picked up
.AddStandardResilienceHandler();                 // retry, circuit breaker, per-attempt and total timeouts

public sealed class RatesClient(HttpClient http)
{
    public async Task<decimal> GetRateAsync(string currency, CancellationToken ct) =>
        await http.GetFromJsonAsync<decimal>($"rates/{currency}", ct);
}

// Named client alternative
builder.Services.AddHttpClient("github", c => c.BaseAddress = new Uri("https://api.github.com/"));
// var client = factory.CreateClient("github");   // factory is an injected IHttpClientFactory
```
The standard handler's defaults: up to 3 retries with exponential backoff for 5xx, 408 and 429 responses and network errors, a circuit breaker that opens after repeated failures, a 10-second timeout per attempt and a 30-second total timeout.

**Why it matters:** A typed client is easy to unit test and the retry policy lives in one place instead of in every call site.

### Example 2 — REST vs gRPC: the same call, two contracts
The note says gRPC needs a `.proto` file. Here is a complete minimal service and client.
```text
// Protos/greeter.proto
syntax = "proto3";
option csharp_namespace = "Demo";

service Greeter {
  rpc SayHello (HelloRequest) returns (HelloReply);
}
message HelloRequest { string name = 1; }
message HelloReply   { string message = 1; }
```
```text
<!-- in the .csproj of the server (use GrpcServices="Client" in the client project) -->
<ItemGroup>
  <Protobuf Include="Protos\greeter.proto" GrpcServices="Server" />
</ItemGroup>
```
```csharp
// Server (Grpc.AspNetCore)
public class GreeterService : Greeter.GreeterBase
{
    public override Task<HelloReply> SayHello(HelloRequest request, ServerCallContext context) =>
        Task.FromResult(new HelloReply { Message = $"Hello {request.Name}" });
}
builder.Services.AddGrpc();
app.MapGrpcService<GreeterService>();

// Client (Grpc.Net.Client)
using var channel = GrpcChannel.ForAddress("https://localhost:5001");
var client = new Greeter.GreeterClient(channel);
var reply = await client.SayHelloAsync(new HelloRequest { Name = "Ana" });
Console.WriteLine(reply.Message);
```
```text
Hello Ana
```
| | REST + JSON | gRPC + Protobuf |
|---|---|---|
| Request body for name "Ana" | `{"name":"Ana"}` (14 bytes) | `0A 03 41 6E 61` (5 bytes) |
| Contract | OpenAPI (optional) | `.proto` (required, generates code) |
| Browser support | Native | Needs gRPC-Web |

**Why it matters:** Both sides get generated, type-checked classes, so a renamed field fails at compile time instead of at runtime.

### Example 3 — Func vs Expression: inspect the tree, then build one
The note says an expression is "code as data". This code reads that data and builds a filter at run time.
```csharp
using System.Linq.Expressions;

Expression<Func<User, bool>> expr = u => u.Age > 18;

var body = (BinaryExpression)expr.Body;
Console.WriteLine(expr);
Console.WriteLine(body.NodeType);
Console.WriteLine($"left={body.Left}, right={body.Right}");

Func<User, bool> compiled = expr.Compile();          // turn data back into runnable code
Console.WriteLine(compiled(new User(1, "Pune", 30)));

// Build a filter from user input, for example a search box with a column name
static Expression<Func<T, bool>> PropertyEquals<T>(string property, object value)
{
    var x = Expression.Parameter(typeof(T), "x");
    var body = Expression.Equal(Expression.Property(x, property), Expression.Constant(value));
    return Expression.Lambda<Func<T, bool>>(body, x);
}

var filter = PropertyEquals<User>("City", "Pune");
// db.Users.Where(filter)  ->  SELECT ... WHERE [u].[City] = N'Pune'

record User(int Id, string City, int Age);
```
```text
u => (u.Age > 18)
GreaterThan
left=u.Age, right=18
True
```
> [!WARNING]
> `db.Users.Where(someFunc)` where `someFunc` is a `Func<User,bool>` compiles, but it binds to `Enumerable.Where`, so EF loads the entire table and filters in memory. Declare filter variables as `Expression<Func<...>>` when they are meant for a database.

### Example 4 — Delegate vs event: overwriting, and the unsubscribe trap
The note shows overwriting. Here is the runnable proof, plus a common event bug with lambdas.
```csharp
var encoder = new VideoEncoder();

encoder.OnEncoded = m => Console.WriteLine("delegate A");
encoder.OnEncoded = m => Console.WriteLine("delegate B");          // replaces A

encoder.VideoEncoded += (s, m) => Console.WriteLine("event A");
encoder.VideoEncoded += (s, m) => Console.WriteLine("event B");
encoder.VideoEncoded -= (s, m) => Console.WriteLine("event B");    // does NOT remove: a different lambda object

// encoder.VideoEncoded = null;           // compile error CS0070: can only be used with += or -=
// encoder.VideoEncoded(encoder, "x");    // compile error CS0070: only the owner can raise it

encoder.Encode();

// Correct unsubscribe: keep the handler in a variable
EventHandler<string> handler = (s, m) => Console.WriteLine("temporary");
encoder.VideoEncoded += handler;
encoder.VideoEncoded -= handler;

public class VideoEncoder
{
    public Action<string>? OnEncoded;
    public event EventHandler<string>? VideoEncoded;

    public void Encode()
    {
        OnEncoded?.Invoke("Done");
        VideoEncoded?.Invoke(this, "Done");
    }
}
```
```text
delegate B
event A
event B
```
**Why it matters:** A long-lived publisher holds a reference to every subscriber, so an event handler you never remove keeps its object alive (a memory leak). Unsubscribe in `Dispose`.

### Example 5 — IMemoryCache vs IDistributedCache in code
Both caches are shown with expiry. The difference to remember: memory cache stores the object itself, the distributed cache stores bytes.
```bash
dotnet add package Microsoft.Extensions.Caching.StackExchangeRedis
```
```csharp
// Program.cs
builder.Services.AddMemoryCache();
builder.Services.AddStackExchangeRedisCache(o =>
{
    o.Configuration = builder.Configuration.GetConnectionString("Redis");   // "localhost:6379"
    o.InstanceName = "shop:";
});

// IMemoryCache: small, rarely changing reference data on this server
public class CountryService(IMemoryCache cache, AppDb db)
{
    public Task<List<Country>> GetAllAsync() =>
        cache.GetOrCreateAsync("countries", async entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(1);
            return await db.Countries.AsNoTracking().ToListAsync();
        })!;
}

// IDistributedCache: shared between servers, so values are serialized
public class CartService(IDistributedCache cache)
{
    public async Task<Cart> GetAsync(string userId)
    {
        var json = await cache.GetStringAsync($"cart:{userId}");
        return json is null ? new Cart(userId, []) : JsonSerializer.Deserialize<Cart>(json)!;
    }

    public Task SaveAsync(Cart cart) =>
        cache.SetStringAsync($"cart:{cart.UserId}", JsonSerializer.Serialize(cart),
            new DistributedCacheEntryOptions { SlidingExpiration = TimeSpan.FromMinutes(20) });
}

public record Cart(string UserId, List<string> Items);
```
> [!TIP]
> With `IMemoryCache`, if you change the object you got back, you change the cached object for every user. Treat cached objects as read-only. `IDistributedCache` always returns a fresh copy, so changes only count after you call `SaveAsync`.

### Example 6 — An integration test through the real HTTP pipeline
The note says integration tests use a real pipeline and a test database. `WebApplicationFactory` starts the app in memory.
```csharp
// Program.cs must expose the entry point to the test project
public partial class Program { }

public class ApiFactory : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder) =>
        builder.ConfigureServices(services =>
        {
            var real = services.Single(d => d.ServiceType == typeof(DbContextOptions<AppDb>));
            services.Remove(real);
            services.AddDbContext<AppDb>(o => o.UseInMemoryDatabase("tests"));   // swap the database only
        });
}

public class OrdersApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Created_order_can_be_read_back()
    {
        var client = factory.CreateClient();

        var post = await client.PostAsJsonAsync("/orders", new { customerId = 1, amount = 50m });
        Assert.Equal(HttpStatusCode.Created, post.StatusCode);

        var order = await client.GetFromJsonAsync<OrderDto>(post.Headers.Location);
        Assert.Equal(50m, order!.Amount);
    }
}

public record OrderDto(int OrderId, decimal Amount);
```
```text
Passed!  - Failed: 0, Passed: 1, Skipped: 0, Total: 1
```
**Why it matters:** This test covers routing, model binding, validation, DI and serialization together, which a unit test with mocks cannot. For stronger confidence use SQLite in memory or a Testcontainers SQL Server, because the EF in-memory provider ignores constraints.

### Practice
1. Why is `new Tuple<int,string>(1,"a")` worse than `(1, "a")` in a hot path?
   **Answer:** `Tuple` is a class and allocates on the heap. `ValueTuple` is a struct with no allocation, and it supports names such as `(int Id, string Name)`.
2. A service needs the same config value on every server and instantly after it changes. Memory cache or distributed cache?
   **Answer:** Distributed cache (Redis), or `IOptionsMonitor` for file-based config. Each server's memory cache would hold its own copy until it expires.
3. How do you replace one service with a fake in a `WebApplicationFactory` test?
   **Answer:** In `ConfigureWebHost`, call `builder.ConfigureServices(s => { s.RemoveAll<IEmailClient>(); s.AddSingleton<IEmailClient, FakeEmailClient>(); });` (`RemoveAll` is in `Microsoft.Extensions.DependencyInjection.Extensions`).
<!-- examples:end -->
