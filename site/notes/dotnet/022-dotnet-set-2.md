<!-- part: Interview Q&A — Differences Series -->
# .NET Differences Interview Set 2 — Deep C#, Advanced ASP.NET Core & Design Patterns
> From your notes · differences · updated 10 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Eleven difference questions on C# memory and language mechanics, ASP.NET Core results, EF loading, and design patterns. Key idea: resource cleanup and value vs reference semantics cause the most interview traps.

```mermaid
flowchart LR
    A["Set 2"] --> B["C# and memory"]
    A --> C["ASP.NET Core"]
    A --> D["LINQ and EF"]
    A --> E["Patterns and APIs"]
    B --> B1["const vs readonly"]
    B --> B2["class vs struct"]
    B --> B3["Dispose vs Finalize"]
    C --> C1["IActionResult vs ActionResult"]
    C --> C2["throw vs throw ex"]
    C --> C3["302 vs 301"]
    D --> D1["Lazy vs Eager loading"]
    D --> D2["First vs FirstOrDefault"]
    E --> E1["Decorator vs Proxy"]
    E --> E2["Factory vs Abstract Factory"]
    E --> E3["REST vs GraphQL"]
```

### Key points
- **const vs readonly**: const is a compile-time literal; readonly is set at runtime in the constructor.
- **class vs struct**: class copies the reference, struct copies the value.
- **Dispose vs Finalize**: Dispose is deterministic (using); the finalizer is a GC safety net.
- **ActionResult of T**: lets you return either a result or a typed object and gives Swagger accurate types.
- **throw vs throw ex**: plain throw keeps the stack trace; throw ex resets it.
- **Redirect vs RedirectPermanent**: 302 temporary, 301 permanent with SEO transfer.
- **Lazy vs Eager loading**: lazy causes N+1 queries; Include does one JOIN query.
- **First vs FirstOrDefault**: First throws if empty; FirstOrDefault returns null or default.
- **Decorator vs Proxy**: Decorator adds behavior; Proxy controls access.
- **Factory vs Abstract Factory**: one product vs a family of matching products.

### Quick example
```csharp
try { /* code that fails */ }
catch (Exception ex)
{
    // throw;    // keeps the original stack trace (correct)
    throw ex;    // resets the stack trace (wrong)
}

Point p1 = new Point { X = 10 };
Point p2 = p1; p2.X = 20;
Console.WriteLine(p1.X); // 10 (struct copy)
```

> [!TIP]
> Always say "use throw; not throw ex" and mention the full Dispose pattern with GC.SuppressFinalize when asked about cleanup.
<!-- visual:end -->

Here is the next set of advanced-level "Difference" questions, focusing on deeper C# mechanics, architectural patterns, and web specifics.

---

### 1. Deep C# & Memory Management

#### Q1: Difference between `const` and `readonly`.
**Explanation:**
*   **const:** Value is fixed at **compile time**. It is static by default. It cannot be changed anywhere in the code. It is typically used for mathematical constants or fixed configuration strings.
*   **readonly:** Value is assigned at **runtime**, either at declaration or inside the **constructor**. It allows different values based on the constructor used. It is instance-specific (unless made static).

**Real-Time Example:**
*   **const:** Defining `public const double Pi = 3.14;`. This value never changes.
*   **readonly:** Reading a connection string from `appsettings.json` or environment variables. You cannot use `const` because the value isn't known until the app runs. You assign it in the constructor and ensure it isn't accidentally modified later.

**Code:**
```csharp
public class Configuration
{
    // Compile-time constant. Hardcoded.
    public const int MaxRetries = 3; 

    // Runtime constant. Can be set via constructor/DI.
    public readonly string _apiKey; 

    public Configuration(string apiKey)
    {
        _apiKey = apiKey; // Allowed once in constructor
    }

    public void UpdateKey(string newKey)
    {
        // _apiKey = newKey; // Compiler Error!
    }
}
```

#### Q2: Difference between `class` and `struct` (Reference vs Value Type).
**Explanation:**
*   **Class:** Reference Type. Stored on the Heap. Supports Inheritance and Polymorphism. Variables point to the memory address. Assignment copies the reference (pointing to the same object).
*   **Struct:** Value Type. Stored on the Stack (usually). No Inheritance (only interfaces). Assignment copies the actual value.

**Real-Time Example:**
*   **Class:** `Order`. You pass an `Order` object around methods. If Method A changes the order status, Method B sees the change because they point to the same memory.
*   **Struct:** `Coordinate` (x, y) or `Money`. You want value semantics. If you assign `Money m1 = m2`, `m2` becomes a distinct copy. Changing `m1` does NOT affect `m2`. This prevents side effects.

**Code:**
```csharp
public struct Point 
{ 
    public int X; public int Y; 
}

public class Order 
{ 
    public int Id; 
}

// Usage
Point p1 = new Point { X = 10 };
Point p2 = p1; // Copies the value
p2.X = 20; 
Console.WriteLine(p1.X); // Output: 10 (Unaffected)

Order o1 = new Order { Id = 1 };
Order o2 = o1; // Copies the reference
o2.Id = 99;
Console.WriteLine(o1.Id); // Output: 99 (Affected)
```

#### Q3: Difference between `Dispose` and `Finalize` (IDisposable vs Destructor).
**Explanation:**
*   **Dispose:** Called explicitly by the developer (usually via `using` block). Used to release unmanaged resources (file handles, DB connections) *deterministically* (immediately).
*   **Finalize (Destructor):** Called implicitly by the Garbage Collector (GC) before reclaiming memory. It is non-deterministic (you don't know when it runs). Used as a safety net if the developer forgot to call Dispose.

**Real-Time Example:**
You open a file stream.
*   **Dispose:** You wrap it in `using`. The file closes the second the block ends. Other processes can access the file immediately.
*   **Finalize:** You forget to close the file. The GC eventually runs (maybe minutes later) and calls the destructor. The file remains locked until then.

**Code:**
```csharp
public class ResourceManager : IDisposable
{
    private IntPtr _handle; // Unmanaged resource
    
    // Destructor (Finalizer) - Safety Net
    ~ResourceManager()
    {
        Dispose(false);
    }

    // Public Method - Explicit Cleanup
    public void Dispose()
    {
        Dispose(true);
        GC.SuppressFinalize(this); // Tells GC: Don't call the Destructor, I cleaned up.
    }

    protected virtual void Dispose(bool disposing)
    {
        if (disposing)
        {
            // Free managed resources
        }
        // Free unmanaged resources (_handle)
    }
}
```

---

### 2. Advanced ASP.NET Core & MVC

#### Q4: Difference between `IActionResult` and `ActionResult`.
**Explanation:**
*   **IActionResult:** An interface. It is the base contract for all action results (ViewResult, JsonResult, StatusCodeResult). It allows an action to return *any* type of result dynamically.
*   **ActionResult:** A concrete class that acts as a wrapper. It allows you to return either a specific result type (like `NotFound()`) *or* a raw data object (like a `User` object). It supports implicit casting.

**Real-Time Example:**
*   **IActionResult:** Used in MVC Views or legacy APIs where you might return a View or a Redirect based on logic.
*   **ActionResult:** Used in modern Web APIs. It enables Swagger/OpenAPI to generate accurate documentation because it knows exactly what data type (200 OK with User) or error (404) to expect.

**Code:**
```csharp
// Legacy / Flexible
[HttpGet]
public IActionResult GetUser(int id)
{
    if (id == 0) return BadRequest(); // Returns status code
    return Json(new { Name = "John" }); // Returns JSON
}

// Modern API (Preferred)
[HttpGet("{id}")]
public ActionResult<User> GetUser(int id)
{
    if (id == 0) return NotFound(); // Returns 404 result
    return new User { Name = "John" }; // Implicitly converts to 200 OK with User object
}
```

#### Q5: Difference between `throw` and `throw ex` in Exception Handling.
**Explanation:**
*   **throw:** Re-throws the original exception. It **preserves the original stack trace**. This is crucial for debugging to see where the error actually originated.
*   **throw ex:** Throws the exception object as a new instance from the current method. It **resets the stack trace**. You lose the information about where the error actually happened.

**Real-Time Example:**
You have a Data Access Layer catching a SQL error.
*   **throw:** The log shows the error started deep inside the SQL library.
*   **throw ex:** The log shows the error started in the Data Access Layer catch block. You can't find the real SQL line number.

**Code:**
```csharp
try 
{ 
    // Code that fails
} 
catch (Exception ex)
{
    // Log error here
    // throw;    // Correct: Keeps stack trace from original error line
    throw ex;     // Wrong: Stack trace starts here
}
```

#### Q6: Difference between `Redirect` and `RedirectPermanent`.
**Explanation:**
*   **Redirect:** Returns HTTP Status **302 (Found)**. Tells the browser: "Go to this new URL *just this time*." Search engines keep the old URL in their index.
*   **RedirectPermanent:** Returns HTTP Status **301 (Moved Permanently)**. Tells the browser/Search Engine: "The page has moved forever. Update your records." SEO value is transferred to the new URL.

**Real-Time Example:**
*   **Redirect:** User tries to access a page requiring login. You redirect them to the Login page. It's temporary logic flow.
*   **RedirectPermanent:** You changed your domain or renamed a product page from `/old-product` to `/new-product`. You want Google to forget the old link and rank the new one.

---

### 3. LINQ & Entity Framework Advanced

#### Q7: Difference between `Lazy Loading` and `Eager Loading`.
**Explanation:**
*   **Lazy Loading:** Related data is loaded automatically when you access the navigation property. Generates multiple SQL queries (the "N+1 problem").
*   **Eager Loading:** Related data is loaded in the initial query using `.Include()`. Generates a single (often complex) SQL query with JOINs.

**Real-Time Example:**
You have `Author` and `Books`.
*   **Lazy Loading:** You query for `Authors`. You loop through authors and print `author.Books.Count`. For 10 authors, EF runs 1 query for authors, then 10 queries for books (Total: 11 queries). Slow.
*   **Eager Loading:** You query `_context.Authors.Include(a => a.Books)`. EF runs 1 big query with a JOIN. Fast.

**Code:**
```csharp
// Eager Loading
var authors = _context.Authors.Include(a => a.Books).ToList(); 

// Lazy Loading (Requires virtual navigation properties or Proxies)
var author = _context.Authors.First();
var books = author.Books; // Triggers a new SQL query here
```

#### Q8: Difference between `First()` and `FirstOrDefault()` (and Single vs SingleOrDefault).
**Explanation:**
*   **First():** Throws an `InvalidOperationException` if no data is found. Use only when you are 100% sure data exists (or you want the app to crash if it doesn't).
*   **FirstOrDefault():** Returns `null` (for reference types) or default value (0 for int) if no data is found. Safer for user-driven searches.

**Real-Time Example:**
*   **First():** Getting the Admin user from config. If the admin user doesn't exist, the app *should* crash on startup.
*   **FirstOrDefault():** Searching for a product by ID. If the user enters a wrong ID, return a 404 error, don't crash the server.

---

### 4. Architecture & Design Patterns

#### Q9: Difference between `Decorator` and `Proxy` Pattern.
**Explanation:**
*   **Decorator:** Adds new behavior (responsibilities) to an object dynamically without altering its structure. It "wraps" the original object to add functionality.
*   **Proxy:** Acts as a substitute or placeholder. It controls access to the original object. It doesn't typically add new logic, it manages access (caching, security, lazy instantiation).

**Real-Time Example:**
*   **Decorator:** You have a `EmailSender`. You wrap it in a `LoggingEmailSender` (adds logging) and then a `RetryEmailSender` (adds retry logic). The core job is the same, but capabilities are added.
*   **Proxy:** You have a heavy image file. You load a `ImageProxy` (placeholder). The real image is only loaded from disk when you actually call `.Draw()`.

**Code (Decorator):**
```csharp
public interface IEmailSender { void Send(); }
public class EmailSender : IEmailSender { public void Send() => Console.WriteLine("Sending..."); }

// Decorator adds behavior
public class LoggingEmailSender : IEmailSender
{
    private readonly IEmailSender _inner;
    public LoggingEmailSender(IEmailSender inner) { _inner = inner; }
    public void Send() 
    { 
        Console.WriteLine("Log: Starting"); 
        _inner.Send(); 
        Console.WriteLine("Log: Done"); 
    }
}
```

#### Q10: Difference between `Factory` and `Abstract Factory` Pattern.
**Explanation:**
*   **Factory Method:** A single class/interface that creates objects based on input parameters or logic. It creates one type of product.
*   **Abstract Factory:** A factory of factories. It creates families of related objects without specifying their concrete classes.

**Real-Time Example:**
*   **Factory:** A `DialogFactory` that returns either a `WindowsDialog` or `MacDialog` based on the OS.
*   **Abstract Factory:** A `FurnitureFactory`. It creates matching sets. If I ask for "Modern", it creates `ModernChair` AND `ModernTable`. If I ask for "Victorian", it creates `VictorianChair` AND `VictorianTable`. It ensures the products match each other.

#### Q11: Difference between `REST` and `GraphQL`.
**Explanation:**
*   **REST:** Multiple endpoints (`/users`, `/users/1/posts`). You often over-fetch (get too much data) or under-fetch (need multiple requests to get related data).
*   **GraphQL:** Single endpoint (`/graphql`). The client specifies exactly what fields they want in a query. Solves over/under-fetching.

**Real-Time Example:**
*   **REST:** Mobile app needs User Name. API returns: Name, Address, OrderHistory, Logs. (Bandwidth waste).
*   **GraphQL:** Mobile app sends query `{ user { name } }`. API returns only `{ "name": "Bob" }`. Efficient for mobile networks.

<!-- examples:start -->
## More examples & practice

The note names patterns and mechanics in words, and some have only a small snippet. These examples run six of them: a decorator chain, an abstract factory, the Dispose/finalizer safety net, 301 vs 302 responses, `ActionResult<T>` outcomes, and the `const` versioning trap.

### Example 1 — Decorator chain: logging and retry around an email sender
The note shows one decorator. Real code stacks several, and the order matters. Here retry sits inside logging, so logging records the whole operation once.
```csharp
public interface IEmailSender { Task SendAsync(string to); }

public sealed class FlakySender : IEmailSender          // fails twice, then works
{
    private int _calls;
    public Task SendAsync(string to)
    {
        if (++_calls < 3) throw new InvalidOperationException("transient error");
        Console.WriteLine($"[sender] sent to {to}");
        return Task.CompletedTask;
    }
}

public sealed class RetryEmailSender(IEmailSender inner, int maxAttempts = 3) : IEmailSender
{
    public async Task SendAsync(string to)
    {
        for (var attempt = 1; ; attempt++)
        {
            try { await inner.SendAsync(to); return; }
            catch (InvalidOperationException e) when (attempt < maxAttempts)
            {
                Console.WriteLine($"[retry] attempt {attempt} failed: {e.Message}");
                await Task.Delay(100 * attempt);
            }
        }
    }
}

public sealed class LoggingEmailSender(IEmailSender inner) : IEmailSender
{
    public async Task SendAsync(string to)
    {
        Console.WriteLine($"[log] sending to {to}");
        await inner.SendAsync(to);
        Console.WriteLine("[log] done");
    }
}

public static class Program
{
    public static async Task Main()
    {
        // Compose: Logging( Retry( Flaky ) )
        IEmailSender sender = new LoggingEmailSender(new RetryEmailSender(new FlakySender()));
        await sender.SendAsync("bob@x.com");
    }
}
```
```text
[log] sending to bob@x.com
[retry] attempt 1 failed: transient error
[retry] attempt 2 failed: transient error
[sender] sent to bob@x.com
[log] done
```
In ASP.NET Core you register the same chain with a factory lambda:
```csharp
builder.Services.AddScoped<SmtpEmailSender>();
builder.Services.AddScoped<IEmailSender>(sp =>
    new LoggingEmailSender(new RetryEmailSender(sp.GetRequiredService<SmtpEmailSender>())));
```
**Why it matters:** The caller only knows `IEmailSender`. A decorator adds behaviour with the same interface. A proxy also has the same interface, but its job is to control access (lazy creation, caching, permissions) instead.

### Example 2 — Abstract Factory: products that always match
The note's furniture example in code. The client asks one factory for a chair and a table, so it can never mix styles.
```csharp
public interface IChair { string Describe(); }
public interface ITable { string Describe(); }

public interface IFurnitureFactory
{
    IChair CreateChair();
    ITable CreateTable();
}

public sealed class ModernChair : IChair { public string Describe() => "Modern chair: steel and glass"; }
public sealed class ModernTable : ITable { public string Describe() => "Modern table: steel and glass"; }
public sealed class VictorianChair : IChair { public string Describe() => "Victorian chair: carved oak"; }
public sealed class VictorianTable : ITable { public string Describe() => "Victorian table: carved oak"; }

public sealed class ModernFactory : IFurnitureFactory
{
    public IChair CreateChair() => new ModernChair();
    public ITable CreateTable() => new ModernTable();
}

public sealed class VictorianFactory : IFurnitureFactory
{
    public IChair CreateChair() => new VictorianChair();
    public ITable CreateTable() => new VictorianTable();
}

// Client code
public static class Program
{
    static void Furnish(IFurnitureFactory factory)
    {
        Console.WriteLine(factory.CreateChair().Describe());
        Console.WriteLine(factory.CreateTable().Describe());
    }

    public static void Main()
    {
        foreach (var style in new[] { "modern", "victorian" })
        {
            IFurnitureFactory factory = style switch
            {
                "modern" => new ModernFactory(),
                "victorian" => new VictorianFactory(),
                _ => throw new ArgumentException($"Unknown style {style}")
            };
            Furnish(factory);
        }
    }
}
```
```text
Modern chair: steel and glass
Modern table: steel and glass
Victorian chair: carved oak
Victorian table: carved oak
```
**Why it matters:** A plain Factory Method would be one method such as `Create(string kind)` returning a single product type. The Abstract Factory returns a whole family, and adding a new style means adding one factory class and no change to the client.

### Example 3 — Dispose and the finalizer safety net, observed
The note says the finalizer only runs if you forget Dispose. This program proves it by forcing a GC.
```csharp
using System.Runtime.CompilerServices;

public class Resource(string name) : IDisposable
{
    private bool _disposed;

    ~Resource()
    {
        Console.WriteLine($"Finalizer ran for {name}  (you forgot Dispose)");
        Dispose(false);
    }

    public void Dispose()
    {
        Dispose(true);
        GC.SuppressFinalize(this);          // cleanup done, so the GC can skip the finalizer
    }

    protected virtual void Dispose(bool disposing)
    {
        if (_disposed) return;
        if (disposing) Console.WriteLine($"Disposed {name}");   // managed cleanup only when called explicitly
        // release unmanaged handles here
        _disposed = true;
    }
}

static class Program
{
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void UseCorrectly() { using var r = new Resource("tidy"); }

    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Forget() { var r = new Resource("forgotten"); }

    static void Main()
    {
        UseCorrectly();
        Forget();
        GC.Collect();
        GC.WaitForPendingFinalizers();
        Console.WriteLine("done");
    }
}
```
```text
Disposed tidy
Finalizer ran for forgotten  (you forgot Dispose)
done
```
> [!WARNING]
> Do not rely on this. In real programs you cannot know when the GC runs, so a forgotten file handle stays locked until some later time. Also, never touch other managed objects inside the finalizer path (`disposing == false`), because they may already be finalized.

### Example 4 — Redirect (302) vs RedirectPermanent (301) on the wire
The note explains the SEO effect. This shows the exact responses and the 307/308 variants that keep the HTTP method.
```csharp
// Minimal API
app.MapGet("/account",     () => Results.Redirect("/login"));                          // 302
app.MapGet("/old-product", () => Results.Redirect("/new-product", permanent: true));   // 301
app.MapPost("/old-order",  () => Results.Redirect("/orders", permanent: true, preserveMethod: true)); // 308

// Controller equivalents
public class LegacyController : Controller
{
    public IActionResult Account()    => Redirect("/login");                         // 302
    public IActionResult OldProduct() => RedirectPermanent("/new-product");          // 301
    public IActionResult OldOrder()   => RedirectPermanentPreserveMethod("/orders"); // 308
    public IActionResult Home()       => RedirectToAction("Index", "Home");          // 302 to an action
}
```
```text
GET /old-product
HTTP/1.1 301 Moved Permanently
Location: /new-product

GET /account
HTTP/1.1 302 Found
Location: /login
```
| Code | Meaning | Method kept on follow-up |
|---|---|---|
| 301 | Moved permanently | Browsers may change POST to GET |
| 302 | Found (temporary) | Browsers may change POST to GET |
| 307 | Temporary | Yes |
| 308 | Permanent | Yes |

**Why it matters:** Browsers cache a 301 aggressively. If you send a 301 by mistake, users keep being redirected even after you fix the server, so use 302 while you are still testing.

### Example 5 — ActionResult<T>: one signature, several outcomes
The note says `ActionResult<T>` helps Swagger. Here is the full action and the three responses it can produce.
```csharp
[ApiController]
[Route("api/[controller]")]
public class UsersController(AppDb db) : ControllerBase
{
    [HttpGet("{id:int}")]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserDto>> GetUser(int id)
    {
        if (id <= 0) return BadRequest("Id must be positive");

        var user = await db.Users.AsNoTracking()
            .Where(u => u.Id == id)
            .Select(u => new UserDto(u.Id, u.Name))
            .FirstOrDefaultAsync();

        if (user is null) return NotFound();
        return user;                       // implicit conversion to 200 OK with a JSON body
    }
}

public record UserDto(int Id, string Name);
```
```text
GET /api/users/1   -> 200 OK           {"id":1,"name":"John"}
GET /api/users/99  -> 404 Not Found
GET /api/users/0   -> 400 Bad Request  "Id must be positive"
```
**Why it matters:** The compiler checks that `user` is a `UserDto`, and OpenAPI shows `UserDto` as the 200 response without any attribute. With `IActionResult` you must add `[ProducesResponseType<UserDto>(200)]` yourself.

### Example 6 — const vs readonly: the stale constant trap
The note says `const` is compile-time. The practical consequence shows up when a library and an app are built separately.
```csharp
// ---- Library v1 ----
public static class Limits
{
    public const int MaxRetries = 3;                 // value is copied into every caller at compile time
    public static readonly int TimeoutSeconds = 30;  // read from the library at runtime
}

// ---- App (compiled against v1) ----
Console.WriteLine($"MaxRetries: {Limits.MaxRetries}");
Console.WriteLine($"Timeout:    {Limits.TimeoutSeconds}");

// ---- Library v2 changes both values (MaxRetries = 5, TimeoutSeconds = 60) ----
// You deploy only the new library DLL and do NOT recompile the app.
```
```text
MaxRetries: 3
Timeout:    60
```
The app still uses the old `3`, because the compiler wrote the literal into the app's own IL.
```csharp
// readonly is also the right choice when the value is only known at runtime
public sealed class ApiClient(IConfiguration config)
{
    private readonly string _baseUrl = config["Api:BaseUrl"]
        ?? throw new InvalidOperationException("Api:BaseUrl is missing");
}
```
> [!TIP]
> Use `const` only for values that can never change, such as `Math.PI`, days in a week or a fixed format string. For anything that might change between releases, use `static readonly`.

### Practice
1. In the decorator chain, what changes in the log if you swap the order to `Retry(Logging(Flaky))`?
   **Answer:** "[log] sending" and "[log] done" appear for every attempt, not once, because logging is now inside the retry loop.
2. Add a third style "Art Deco" to the abstract factory. How many existing classes must you edit?
   **Answer:** None for the factories and products. Add `ArtDecoChair`, `ArtDecoTable` and `ArtDecoFactory`, then add one case to the `switch` that picks the factory.
3. Which status code should a moved page use if the old URL receives POST requests that must stay POST?
   **Answer:** 308 Permanent Redirect (`RedirectPermanentPreserveMethod`), or 307 if the move is temporary.
<!-- examples:end -->
