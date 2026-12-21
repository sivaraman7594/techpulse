<!-- part: Interview Q&A — Differences Series -->
# .NET Differences Interview Set 1 — C#, DI Lifetimes, LINQ, MVC & Memory
> From your notes · differences · updated 10 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Twelve "difference between X and Y" questions across C#, .NET Core, DI, LINQ, ASP.NET Core and MVC. The most important idea: know the intent behind each pair, not just the syntax.

```mermaid
flowchart LR
    A["Differences"] --> B["C# and OOP"]
    A --> C["Runtime and Tasks"]
    A --> D["DI lifetimes"]
    A --> E["LINQ"]
    A --> F["ASP.NET Core"]
    A --> G["Memory"]
    A --> H["MVC data passing"]
    B --> B1["abstract vs interface"]
    B --> B2["override vs new"]
    D --> D1["Transient Scoped Singleton"]
    E --> E1["IEnumerable vs IQueryable"]
    F --> F1["Middleware vs Filters"]
```

### Key points
- **Abstract class vs interface**: abstract class is an "is-a" base with state; an interface is a "can-do" contract with multiple inheritance.
- **override vs new**: override keeps runtime polymorphism; new only hides the member, so the static type decides.
- **.NET Framework vs .NET Core**: Framework is Windows-only and system-wide; Core is cross-platform, modular and side-by-side.
- **Task vs Thread**: Task is a pooled, awaitable abstraction; Thread is a costly OS construct.
- **Transient/Scoped/Singleton**: new every time / once per request / once per app; never inject Scoped into Singleton.
- **IEnumerable vs IQueryable**: IEnumerable filters in memory; IQueryable translates the filter to SQL.
- **Select vs SelectMany**: Select keeps nesting; SelectMany flattens.
- **Middleware vs Filters**: middleware wraps every HTTP request; filters run inside the MVC pipeline.
- **String vs StringBuilder**: immutable vs mutable buffer; use StringBuilder in loops.
- **TempData vs ViewData/ViewBag**: TempData survives one redirect; the others live for one request.

### Quick example
```csharp
Base b = new Derived();
b.MethodA(); // Derived A (override: runtime type decides)
b.MethodB(); // Base B (new: static type decides)

public class Base {
    public virtual void MethodA() => Console.WriteLine("Base A");
    public void MethodB() => Console.WriteLine("Base B");
}
public class Derived : Base {
    public override void MethodA() => Console.WriteLine("Derived A");
    public new void MethodB() => Console.WriteLine("Derived B");
}
```

> [!TIP]
> When asked for a difference, state the intent first, then one real scenario, then the pitfall (for example the captive dependency with Scoped in Singleton).
<!-- visual:end -->

Here is a comprehensive list of advanced-level "Difference" questions covering .NET, .NET Core, OOP, ASP.NET, MVC, and LINQ. Each includes a detailed explanation, a real-time scenario, and sample code.

---

### 1. C# & OOPS Concepts

#### Q1: Difference between `abstract class` and `interface` (Modern C# context).
**Explanation:**
Historically, abstract classes could have implementation, while interfaces could only declare contracts. Since C# 8.0, interfaces can have default implementations. The core difference now lies in **intent** and **inheritance**:
*   **Abstract Class:** Represents an "Is-A" relationship. It is a base class that cannot be instantiated. It allows fields, constructors, and access modifiers. A class can inherit only *one* abstract class.
*   **Interface:** Represents a "Can-Do" relationship (capability). It supports multiple inheritance. Until C# 8, it had no implementation. It is used to define a contract for unrelated classes.

**Real-Time Example:**
*   **Abstract Class:** `Employee` (Base class). `Manager` and `Developer` inherit from it. They share common properties like `Name`, `Id`, and methods like `CalculateBonus()`.
*   **Interface:** `IEmailSender`. Both `User` and `SystemAlert` can send emails, but they are completely different entities. They implement `IEmailSender`.

**Code:**
```csharp
// Abstract Class
public abstract class Employee
{
    public string Name { get; set; }
    public abstract void Work(); // Must be implemented
    public void LogIn() => Console.WriteLine("Logged in"); // Shared logic
}

// Interface (C# 8+ Default Implementation)
public interface IEmailSender
{
    void SendEmail(string to)
    {
        Console.WriteLine($"Default email sent to {to}");
    }
}

public class Manager : Employee, IEmailSender
{
    public override void Work() => Console.WriteLine("Managing team");
    // Manager can use default SendEmail or override it
}
```

#### Q2: Difference between `override` and `new` (Method Hiding vs Overriding).
**Explanation:**
*   **Override:** Used with `virtual` or `abstract` methods in the base class. It provides a new implementation for the derived method. Runtime polymorphism applies (the derived method is called even if pointing to the base class).
*   **New:** Used to hide a method of the base class. It breaks the polymorphic chain. If you reference the object as the base type, the base method runs; if referenced as derived, the derived method runs.

**Real-Time Example:**
You have a legacy system.
*   **Override:** You want to update a `CalculateTax` logic for a specific state. You want the new logic to run everywhere, even if the code calls `BaseClass.CalculateTax`.
*   **New:** You have a `User.Save()` method. You want to add `PremiumUser.Save()` with different logic, but you want to ensure legacy code explicitly calling `User.Save` still works as originally intended without surprising side effects.

**Code:**
```csharp
public class Base 
{
    public virtual void MethodA() => Console.WriteLine("Base A");
    public void MethodB() => Console.WriteLine("Base B");
}

public class Derived : Base 
{
    public override void MethodA() => Console.WriteLine("Derived A (Override)");
    public new void MethodB() => Console.WriteLine("Derived B (New)");
}

// Usage
Base b = new Derived();
b.MethodA(); // Output: Derived A (Override) - Polymorphism works
b.MethodB(); // Output: Base B - New keyword hides derived method
```

---

### 2. .NET Core & Framework

#### Q3: Difference between `.NET Framework` and `.NET Core`.
**Explanation:**
*   **.NET Framework:** Windows-only, mature, relies on the Global Assembly Cache (GAC), primarily used for legacy enterprise apps (WCF, WebForms). It is heavy and installed system-wide.
*   **.NET Core:** Cross-platform (Windows, Linux, Mac), modular, lightweight, open-source. It uses NuGet packages instead of GAC. It supports side-by-side installation and high-performance features like Kestrel.

**Real-Time Example:**
*   **Framework:** A banking application built 10 years ago using WebForms and WCF Services that runs strictly on Windows Server IIS.
*   **Core:** A modern Microservices architecture running in Docker containers on Linux servers to save licensing costs.

#### Q4: Difference between `Task` and `Thread`.
**Explanation:**
*   **Thread:** A low-level OS construct. Creating a thread is expensive. You are responsible for managing its lifecycle. It does not return a value directly.
*   **Task:** A high-level abstraction over the ThreadPool. It uses `async/await`. It is lightweight, efficient, and supports returning values (`Task`).

**Real-Time Example:**
*   **Thread:** You need a dedicated long-running background process that needs specific priority settings (e.g., a heavy calculation engine).
*   **Task:** A web API controller calling a database. You use `Task` so the thread is freed up while waiting for the DB, allowing the server to handle other requests.

**Code:**
```csharp
// Thread (Blocking, returns void effectively)
Thread t = new Thread(() => {
    Thread.Sleep(1000);
    Console.WriteLine("Thread finished");
});
t.Start();
t.Join(); // Blocks main thread

// Task (Non-blocking, returns value)
Task<int> task = Task.Run(async () => {
    await Task.Delay(1000);
    return 42;
});
int result = await task; // Await does not block the thread
```

---

### 3. Dependency Injection (DI) Lifecycles

#### Q5: Difference between `Transient`, `Scoped`, and `Singleton`.
**Explanation:**
*   **Transient:** Created every time they are requested.
*   **Scoped:** Created once per client request (HTTP Request).
*   **Singleton:** Created the first time they are requested and live until the app shuts down.

**Real-Time Example:**
*   **Transient:** A helper class like `EmailValidator`. It has no state, just logic. We can create it a million times.
*   **Scoped:** A `DbContext` in Entity Framework. You want one instance per HTTP request to track changes and commit them at the end of the request.
*   **Singleton:** A `MemoryCache` service or a `ConfigurationManager`. You want one single instance shared across all users to save memory and maintain state.

**Code (ASP.NET Core):**
```csharp
public void ConfigureServices(IServiceCollection services)
{
    services.AddTransient<IValidator, Validator>();
    services.AddScoped<ICartService, CartService>();
    services.AddSingleton<ICacheService, CacheService>();
}
```
*Warning:* Never inject a Scoped service into a Singleton service. This causes a "Capturing Dependency" bug where the Scoped service lives as long as the Singleton (effectively becoming a Singleton), leading to memory leaks or concurrency errors.

---

### 4. LINQ & Data Structures

#### Q6: Difference between `IEnumerable` and `IQueryable`.
**Explanation:**
*   **IEnumerable:** Suitable for in-memory data (Lists, Arrays). It executes queries locally (Client-side). It fetches *all* data from the source into memory first, then applies filters.
*   **IQueryable:** Suitable for out-of-memory data (Databases). It builds an Expression Tree. It executes queries on the server (SQL Server). It applies filters at the source (SQL WHERE clause).

**Real-Time Example:**
You have a table with 1 million records. You need the top 10 where `Age > 50`.
*   **IEnumerable:** Fetches all 1 million records into RAM, then filters in C#. (Crashes memory).
*   **IQueryable:** Generates SQL `SELECT * FROM Users WHERE Age > 50`. SQL Server processes it and sends only 10 rows. (Fast).

**Code:**
```csharp
// IEnumerable (Client evaluation)
IEnumerable<User> users = context.Users; 
var result = users.Where(u => u.Age > 50).ToList(); 
// SQL Executed: SELECT * FROM Users
// Filtering done in C# memory

// IQueryable (Server evaluation)
IQueryable<User> users = context.Users;
var result = users.Where(u => u.Age > 50).ToList();
// SQL Executed: SELECT * FROM Users WHERE Age > 50
```

#### Q7: Difference between `Select` and `SelectMany`.
**Explanation:**
*   **Select:** Projects each element into a new form. If the source is a list of lists, the result remains a list of lists.
*   **SelectMany:** Flattens a sequence of sequences into one single sequence.

**Real-Time Example:**
A School has many Classes. Each Class has many Students.
*   **Select:** Returns a list of "Lists of Students".
*   **SelectMany:** Returns a single list of all Students in the school.

**Code:**
```csharp
List<Class> classes = new List<Class> {
    new Class { Students = new List<string> { "A", "B" } },
    new Class { Students = new List<string> { "C" } }
};

var selectResult = classes.Select(c => c.Students); 
// Returns: IEnumerable<List<string>> (2 lists)

var selectManyResult = classes.SelectMany(c => c.Students); 
// Returns: IEnumerable<string> ("A", "B", "C")
```

---

### 5. ASP.NET Core Architecture

#### Q8: Difference between `Middleware` and `Filters`.
**Explanation:**
*   **Middleware:** Components that sit in the HTTP pipeline *before* the MVC framework logic. They handle concerns like Logging, Exception Handling, Authentication, CORS. They operate on `HttpContext`.
*   **Filters:** Components that run *inside* the MVC pipeline. They have access to MVC specific context (Controller context, Model Binding results). Types: Authorization, Action, Result, Exception Filters.

**Real-Time Example:**
*   **Middleware:** You want to log the raw request body or enforce HTTPS for *every single request* (even images, css, or API calls). Use Middleware.
*   **Filter:** You want to validate a specific Model State before an Action executes, or use `[Authorize]` on specific Controllers.

**Code:**
```csharp
// Middleware (Pipeline level)
app.Use(async (context, next) =>
{
    Console.WriteLine("Logic before MVC");
    await next();
    Console.WriteLine("Logic after MVC");
});

// Filter (MVC level)
public class MyActionFilter : IActionFilter
{
    public void OnActionExecuting(ActionExecutingContext context)
    {
        // Runs before the Action Method
        if (!context.ModelState.IsValid) 
            context.Result = new BadRequestResult();
    }
}
```

#### Q9: Difference between `AddMvc()` and `AddControllers()` / `AddRazorPages()`.
**Explanation:**
In modern .NET Core (3.1+), the framework is modular.
*   **AddMvc:** The "Kitchen Sink" approach. Registers everything: Controllers, Views (Razor), Tag Helpers, Razor Pages, and Razor Compilation. Heavy.
*   **AddControllers:** Registers only API Controllers. Used for building Web APIs where you don't need Views.
*   **AddRazorPages:** Registers Razor Pages (Page-based programming model).
*   **AddControllersWithViews:** Registers Controllers and Views but not Razor Pages.

**Real-Time Example:**
*   **AddControllers:** Building a React/Angular frontend with a .NET Core Backend API.
*   **AddMvc:** A traditional server-side rendered web application (Razor views + Controllers).
*   **AddRazorPages:** A simple CRUD app where separating Controller/View is overkill.

---

### 6. Memory & Performance

#### Q10: Difference between `StringBuilder` and `String`.
**Explanation:**
*   **String:** Immutable. Every modification (concatenation, replace) destroys the old object and creates a new one in memory.
*   **StringBuilder:** Mutable. It maintains a buffer. Modifications happen in the same memory location.

**Real-Time Example:**
*   **String:** Defining a connection string or a constant message.
*   **StringBuilder:** Generating a CSV file export row-by-row inside a loop with 10,000 iterations. Using String here would crash the memory due to fragmentation.

**Code:**
```csharp
// Bad Performance
string s = "";
for (int i = 0; i < 1000; i++) s += i; // 1000 string objects created

// Good Performance
StringBuilder sb = new StringBuilder();
for (int i = 0; i < 1000; i++) sb.Append(i); // Single buffer modified
string result = sb.ToString();
```

#### Q11: Difference between `Boxing` and `Unboxing`.
**Explanation:**
*   **Boxing:** Converting a Value Type (`int`, `struct`) to a Reference Type (`object`). It moves the value from Stack to Heap. Performance heavy.
*   **Unboxing:** Converting Reference Type back to Value Type. Requires explicit cast.

**Real-Time Example:**
Using old collections like `ArrayList` (which stores `object`) causes boxing.
*   **Scenario:** Adding `int 5` to an `ArrayList`. It is boxed. When retrieving, you must unbox `int i = (int)arr[0]`.
*   **Solution:** Use `List` (Generics) to avoid boxing completely.

**Code:**
```csharp
int i = 123;
object o = i;    // Boxing (Value -> Reference)
int j = (int)o;  // Unboxing (Reference -> Value)
```

---

### 7. MVC Specifics

#### Q12: Difference between `ViewData`, `ViewBag`, and `TempData`.
**Explanation:**
*   **ViewData:** `ViewDataDictionary`. Requires typecasting. Data persists only during the current request.
*   **ViewBag:** `Dynamic` wrapper around ViewData. No typecasting needed. Data persists only during the current request.
*   **TempData:** Uses Session (`TempDataProvider`). Data persists from one request to the next (Redirect). Automatically deleted after read.

**Real-Time Example:**
*   **ViewBag/ViewData:** Passing a list of Categories to a Dropdownlist for rendering a Create View.
*   **TempData:** Displaying a success message after a Redirect (`Post-Redirect-Get` pattern). User submits form -> Controller Redirects to Index -> TempData shows "Record Saved".

**Code:**
```csharp
public ActionResult Create()
{
    ViewBag.Message = "Hello"; // Dynamic
    ViewData["Year"] = 2023;   // Dictionary
    return View();
}

[HttpPost]
public ActionResult Save()
{
    TempData["Msg"] = "Success!";
    return RedirectToAction("Index");
}
```

<!-- examples:start -->
## More examples & practice

The note explains each pair with a short snippet. These examples let you run and observe six of them: abstract class vs interface (with default members), DI lifetimes, Task vs Thread, the AddControllers family, TempData, and boxing cost.

### Example 1 — Abstract class state vs interface default members
The note says an abstract class holds state and an interface is a capability. This shows both together, including the catch that default interface members are only visible through the interface type.
```csharp
var mia = new Manager("Mia");
var dev = new Developer("Dan");

mia.Work();
// mia.SendEmail("boss@x.com");            // compile error CS1061: not visible on the class type
((IEmailSender)mia).SendEmail("boss@x.com");   // uses the default implementation

IEmailSender sender = dev;
sender.SendEmail("boss@x.com");                // uses Developer's own implementation
Console.WriteLine(mia.Bonus());

public interface IEmailSender
{
    void SendEmail(string to) => Console.WriteLine($"Default email sent to {to}");
}

public abstract class Employee(string name)       // state and constructor: not possible in an interface
{
    public string Name { get; } = name;
    protected decimal BaseSalary { get; init; } = 50_000m;
    public abstract void Work();
    public virtual decimal Bonus() => BaseSalary * 0.05m;
}

public class Manager(string name) : Employee(name), IEmailSender
{
    public override void Work() => Console.WriteLine($"{Name} is managing the team");
    public override decimal Bonus() => base.Bonus() + 5_000m;
}

public class Developer(string name) : Employee(name), IEmailSender
{
    public override void Work() => Console.WriteLine($"{Name} is coding");
    public void SendEmail(string to) => Console.WriteLine($"Dev email to {to}");   // replaces the default
}
```
```text
Mia is managing the team
Default email sent to boss@x.com
Dev email to boss@x.com
7500.00
```
**Why it matters:** Pick an abstract class when subclasses share data and constructor logic, and an interface for a capability that unrelated classes can add. Default interface members are meant for evolving a published interface without breaking implementers.

### Example 2 — See the three DI lifetimes in a running API
One `Operation` class is registered three times with different lifetimes. The endpoint and a service both receive them, and the ids show who shares what.
```csharp
public interface ITransientOp { string Id { get; } }
public interface IScopedOp    { string Id { get; } }
public interface ISingletonOp { string Id { get; } }

public class Operation : ITransientOp, IScopedOp, ISingletonOp
{
    public string Id { get; } = Guid.NewGuid().ToString("N")[..4];   // short id for readability
}

public class Consumer(ITransientOp t, IScopedOp s, ISingletonOp g)
{
    public object Ids() => new { transient = t.Id, scoped = s.Id, singleton = g.Id };
}

// Program.cs
builder.Services.AddTransient<ITransientOp, Operation>();
builder.Services.AddScoped<IScopedOp, Operation>();
builder.Services.AddSingleton<ISingletonOp, Operation>();
builder.Services.AddTransient<Consumer>();

app.MapGet("/ids", (ITransientOp t, IScopedOp s, ISingletonOp g, Consumer c) => new
{
    endpoint = new { transient = t.Id, scoped = s.Id, singleton = g.Id },
    service = c.Ids()
});
```
```json
// first request
{ "endpoint": { "transient": "a1f3", "scoped": "09bc", "singleton": "77de" },
  "service":  { "transient": "c4d2", "scoped": "09bc", "singleton": "77de" } }

// second request
{ "endpoint": { "transient": "5e10", "scoped": "b3a8", "singleton": "77de" },
  "service":  { "transient": "d9f7", "scoped": "b3a8", "singleton": "77de" } }
```
Read it column by column. Transient changes everywhere, scoped is the same inside one request but changes between requests, singleton never changes.

> [!TIP]
> In an interview, offer this experiment. It proves you have seen the lifetimes behave, not just memorised them.

### Example 3 — Task vs Thread: cancellation and exceptions
Tasks bring two things raw threads do not: cooperative cancellation and exceptions that flow back to the caller.
```csharp
static async Task CountAsync(CancellationToken ct)
{
    var n = 0;
    while (true)
    {
        await Task.Delay(100, ct);          // throws when ct is cancelled
        Console.WriteLine($"tick {++n}");
    }
}

using var cts = new CancellationTokenSource(TimeSpan.FromMilliseconds(350));
try { await CountAsync(cts.Token); }
catch (OperationCanceledException) { Console.WriteLine("cancelled"); }

// Exceptions travel through the Task to whoever awaits it
Task failing = Task.Run(() => throw new InvalidOperationException("in task"));
try { await failing; }
catch (InvalidOperationException e) { Console.WriteLine($"caught: {e.Message}"); }

// A dedicated thread, only when you really need one (long running loop)
var worker = Task.Factory.StartNew(
    () => Console.WriteLine($"long-running work on thread {Environment.CurrentManagedThreadId}"),
    TaskCreationOptions.LongRunning);
await worker;
```
```text
tick 1
tick 2
tick 3
cancelled
caught: in task
long-running work on thread 7
```
With a raw `new Thread(() => throw ...)`, nobody can catch that exception and the process terminates.

**Why it matters:** Use `TaskCreationOptions.LongRunning` when a task would block a pool thread for a very long time, so the ThreadPool is not starved.

### Example 4 — AddControllers vs AddControllersWithViews vs AddRazorPages
The note lists what each method registers. This shows the matching `Program.cs` for each kind of app.
```csharp
// 1. API only (React or Angular front end)
builder.Services.AddControllers();
// ...
app.MapControllers();

// 2. Server-rendered MVC (controllers + Razor views)
builder.Services.AddControllersWithViews();
// ...
app.UseStaticFiles();
app.MapControllerRoute(name: "default", pattern: "{controller=Home}/{action=Index}/{id?}");

// 3. Razor Pages (page-focused)
builder.Services.AddRazorPages();
// ...
app.MapRazorPages();

// 4. A mix: MVC pages plus a few API controllers
builder.Services.AddControllersWithViews();
builder.Services.AddRazorPages();
// ...
app.MapControllerRoute("default", "{controller=Home}/{action=Index}/{id?}");
app.MapRazorPages();
```
| Method | Controllers | Views | Razor Pages |
|---|---|---|---|
| `AddControllers` | Yes | No | No |
| `AddControllersWithViews` | Yes | Yes | No |
| `AddRazorPages` | No | Only for pages | Yes |
| `AddMvc` | Yes | Yes | Yes |

**Why it matters:** Registering only what you use keeps startup lighter, and a missing `Map...` call is a common cause of 404 errors on a new project.

### Example 5 — TempData with Post-Redirect-Get
The note says TempData survives one redirect. This is the complete flow: save, redirect, show the message once.
```csharp
public class ProductsController : Controller
{
    [HttpGet] public IActionResult Create() => View();

    [HttpPost, ValidateAntiForgeryToken]
    public IActionResult Create(ProductInput input)
    {
        if (!ModelState.IsValid) return View(input);

        // ... save to the database ...
        TempData["Msg"] = $"Product '{input.Name}' saved";   // survives the next request only
        return RedirectToAction(nameof(Index));               // Post-Redirect-Get
    }

    public IActionResult Index() => View();
}
```
```html
@* Views/Products/Index.cshtml *@
@if (TempData["Msg"] is string message)
{
    <div class="alert alert-success">@message</div>
}
```
```text
POST /Products/Create  -> 302 Location: /Products
GET  /Products         -> page shows "Product 'Pen' saved"
F5 (refresh)           -> page shows no message (TempData was read and removed)
```
> [!TIP]
> Use `TempData.Peek("Msg")` to read without removing, or `TempData.Keep("Msg")` to keep it for one more request. In ASP.NET Core the default provider stores TempData in an encrypted cookie; session storage is an optional alternative.

### Example 6 — Boxing: measure the cost
The note says boxing is "performance heavy". `GC.GetAllocatedBytesForCurrentThread` puts a number on it.
```csharp
using System.Collections;

const int N = 1_000_000;

long start = GC.GetAllocatedBytesForCurrentThread();
var arrayList = new ArrayList(N);
for (int i = 0; i < N; i++) arrayList.Add(i);          // each int is boxed into a new object
long boxedBytes = GC.GetAllocatedBytesForCurrentThread() - start;

start = GC.GetAllocatedBytesForCurrentThread();
var list = new List<int>(N);
for (int i = 0; i < N; i++) list.Add(i);               // stored inline in an int[]
long genericBytes = GC.GetAllocatedBytesForCurrentThread() - start;

Console.WriteLine($"ArrayList: {boxedBytes / 1_000_000} MB");
Console.WriteLine($"List<int>: {genericBytes / 1_000_000} MB");

int sum = 0;
foreach (object o in arrayList) sum += (int)o;           // unboxing on every read
```
```text
ArrayList: 32 MB
List<int>: 4 MB
```
(Numbers are approximate: a boxed `int` takes about 24 bytes plus an 8-byte reference, while a `List<int>` item takes 4 bytes.)

**Why it matters:** Boxing also creates millions of short-lived objects for the garbage collector. Boxing happens silently with `string.Format("{0}", 5)`, with non-generic collections, and when a struct is cast to an interface.

### Practice
1. Why does `Manager m = new Manager("Mia"); m.SendEmail("x");` not compile when `SendEmail` is only a default interface method?
   **Answer:** Default interface members are not inherited by the class. Call it through the interface (`((IEmailSender)m).SendEmail("x")`) or implement the method in the class.
2. A Singleton service needs the current user's `DbContext`. Which two approaches keep the lifetimes correct?
   **Answer:** Inject `IServiceScopeFactory` and create a scope for each operation, or inject `IDbContextFactory<AppDb>` and create a short-lived context each time.
3. What is the output? `string s = ""; object o = 5; s += o;` Does it box?
   **Answer:** `s` becomes `"5"`. The int was already boxed when assigned to `object o`. Concatenating calls `o.ToString()` and does not box again.
<!-- examples:end -->
