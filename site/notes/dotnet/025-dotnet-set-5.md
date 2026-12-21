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
