<!-- part: Interview Q&A — Differences Series -->
# .NET A-to-Z Differences — C#, OOP, Collections, LINQ, Async, ASP.NET & EF (Claude)
> From your notes · Claude · updated 4 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A master A-to-Z reference of .NET differences in ten sections, from C# basics to testing. Use it as a topic map and drill the pairs that interviewers ask most.

```mermaid
flowchart LR
    A["All .NET differences"] --> S1["C# fundamentals"]
    A --> S2["OOP"]
    A --> S3["Collections and LINQ"]
    A --> S4["Async, threading, memory"]
    A --> S5["ASP.NET Core"]
    A --> S6["EF and data access"]
    A --> S7["Security"]
    A --> S8["Architecture"]
    A --> S9["Testing"]
```

### Key points
- **const** is compile-time; **readonly** is set at runtime in a constructor.
- **Overloading** is compile-time; **overriding** is runtime polymorphism.
- **String** is immutable; **StringBuilder** is mutable and better in loops.
- **Deferred execution** means a LINQ query runs when enumerated.
- **async/await** avoids blocking; **.Result and .Wait()** can deadlock.
- **Dispose** is deterministic cleanup; **Finalize** runs at GC.
- **Middleware** handles all requests; **filters** only MVC actions.
- **AsNoTracking** speeds up read-only EF queries.
- **JWT** is stateless; **session** is stateful.
- **Hashing** is one-way; **encryption** is reversible.

### Quick example
```csharp
var q = new[] { 1, 2, 3 }.Where(x => x > 1);   // not executed yet
var list = q.ToList();                          // executes now
Console.WriteLine(string.Join(",", list));
// 2,3
```

> [!TIP]
> Group your revision by section and practice explaining each pair out loud in under 30 seconds.
<!-- visual:end -->

## .NET Complete Interview Guide — All Major Differences (A to Z)

This is a master reference covering C# language, OOP, Collections, LINQ, Async/Threading, Memory Management, ASP.NET Core, Entity Framework, Architecture, Security, Design Patterns, and Testing — with tables and code examples.

---

# .NET A-to-Z Differences — C#, OOP, Collections, LINQ, Async, ASP.NET & EF (Claude)

## 1.1 var vs dynamic vs object

| Aspect | var | dynamic | object |
|---|---|---|---|
| Type resolved | Compile time | Runtime | Compile time (as object) |
| IntelliSense | Yes | No | Limited (needs casting) |
| Casting needed | No | No | Yes, to use actual members |

```csharp
var a = 10;           // compiler infers int
dynamic b = 10;        // resolved at runtime, can change type later
b = "hello";           // allowed
object c = 10;
int d = (int)c;        // must cast to use as int
```

## 1.2 const vs readonly vs static

| Aspect | const | readonly | static |
|---|---|---|---|
| Value set | At compile time | At runtime (in constructor or declaration) | Belongs to type, not instance |
| Can change | Never | Once, in constructor | Yes, unless also readonly/const |
| Memory | Embedded in IL | Instance/type field | Shared across all instances |

```csharp
const double Pi = 3.14;             // must be assigned at declaration
readonly int id;                     // can be set in constructor
static int counter = 0;              // shared across all instances
```

## 1.3 Overloading vs Overriding

| Aspect | Overloading | Overriding |
|---|---|---|
| Definition | Same method name, different parameters | Subclass redefines base class method |
| Binding | Compile-time (static) | Runtime (dynamic/polymorphism) |
| Keyword | None required | virtual (base), override (derived) |
| Class relation | Same class | Base/derived class |

```csharp
// Overloading
void Print(int x) { }
void Print(string x) { }

// Overriding
class Shape { public virtual void Draw() => Console.WriteLine("Shape"); }
class Circle : Shape { public override void Draw() => Console.WriteLine("Circle"); }
```

## 1.4 Shallow Copy vs Deep Copy

| Aspect | Shallow Copy | Deep Copy |
|---|---|---|
| Nested objects | Reference copied (shared) | New independent copy created |
| Method | MemberwiseClone() | Manual copy or serialization-based |

```csharp
class Address { public string City; }
class Person { public Address Addr; }

Person p1 = new Person { Addr = new Address { City = "Delhi" } };
Person p2 = (Person)p1.MemberwiseClone();  // Shallow: shares same Addr
p2.Addr.City = "Mumbai";
Console.WriteLine(p1.Addr.City); // "Mumbai" - both affected!
```

## 1.5 String vs StringBuilder

| Aspect | String | StringBuilder |
|---|---|---|
| Mutability | Immutable | Mutable |
| Performance (loops) | Poor (creates new object each time) | Efficient |
| Namespace | System | System.Text |

```csharp
string s = "Hello";
s += " World";              // creates a NEW string object

StringBuilder sb = new StringBuilder("Hello");
sb.Append(" World");        // modifies same object in memory
```

## 1.6 Method Parameters: ref vs out vs in vs params

| Keyword | Init before call | Modify inside | Purpose |
|---|---|---|---|
| ref | Required | Optional | Pass by reference, both read/write |
| out | Not required | Required | Return multiple values |
| in | Required | Not allowed (readonly) | Pass by reference, avoid copy, no modification |
| params | N/A | N/A | Variable number of arguments |

```csharp
void Method(params int[] numbers) { }
Method(1, 2, 3, 4); // any number of args
```

## 1.7 Delegate vs Event vs Func/Action

| Aspect | Delegate | Event | Func/Action |
|---|---|---|---|
| Definition | Type-safe function pointer | Wrapper around delegate for publish/subscribe | Built-in generic delegates |
| Invocation | Can be called directly from outside | Can only be raised from declaring class | Called directly |
| Use case | Callback mechanisms | Notifications (e.g., button click) | Quick inline delegates without declaring custom type |

```csharp
delegate void Notify(string msg);
event Notify OnComplete;              // only this class can invoke OnComplete
Func<int, int, int> add = (a, b) => a + b;   // returns a value
Action<string> log = msg => Console.WriteLine(msg); // no return
```

## 1.8 Abstract Class vs Interface (recap)
See prior document — Interfaces support multiple inheritance, abstract classes allow shared implementation.

## 1.9 Sealed vs Static vs Abstract Class

| Aspect | Sealed | Static | Abstract |
|---|---|---|---|
| Instantiate | Yes | No | No |
| Inherit | No | No | Yes (must be inherited) |
| Members | Instance + static | Static only | Can mix abstract + concrete |

## 1.10 Nullable Types: `int?` vs `int`

```csharp
int a = null;     // ERROR - value types can't be null
int? b = null;    // OK - Nullable<int>
if (b.HasValue) Console.WriteLine(b.Value);
int c = b ?? 0;   // null-coalescing operator - default if null
```

## 1.11 Extension Methods vs Regular Methods

| Aspect | Extension Method | Regular Method |
|---|---|---|
| Defined in | Static class, static method, `this` keyword on first param | Inside the class itself |
| Use case | Add methods to existing/sealed classes (e.g., string, List<T>) | Normal class behavior |

```csharp
public static class StringExtensions
{
    public static bool IsPalindrome(this string str)
        => str == new string(str.Reverse().ToArray());
}
// Usage: "madam".IsPalindrome();
```

## 1.12 Generics vs Non-Generics (ArrayList)

| Aspect | Generics (List<T>) | Non-Generic (ArrayList) |
|---|---|---|
| Type safety | Compile-time checked | Not checked (object based) |
| Boxing/Unboxing | Avoided | Happens for value types |
| Performance | Better | Slower |

```csharp
class Box<T>
{
    public T Value;
    public void Show() => Console.WriteLine(Value);
}
Box<int> b = new Box<int> { Value = 10 };
```

## 1.13 Partial Class vs Regular Class

Partial classes let you split a class definition across multiple files (commonly used in auto-generated code + designer code, e.g. WinForms, EF scaffolded entities).

```csharp
// File1.cs
public partial class Employee { public string Name; }
// File2.cs
public partial class Employee { public int Age; }
```

## 1.14 Property vs Field

| Aspect | Field | Property |
|---|---|---|
| Encapsulation | No validation logic | Can add get/set logic, validation |
| Access modifiers | Single | Separate for get/set possible |

```csharp
private int _age;
public int Age
{
    get => _age;
    set { if (value > 0) _age = value; }   // validation logic
}
```

## 1.15 Indexer vs Property

Indexers allow objects to be indexed like arrays (`obj[0]`), while properties are accessed by name (`obj.Name`).

```csharp
public class Team
{
    private string[] players = new string[5];
    public string this[int i]
    {
        get => players[i];
        set => players[i] = value;
    }
}
```

---

# .NET A-to-Z Differences — C#, OOP, Collections, LINQ, Async, ASP.NET & EF (Claude)

## 2.1 The Four Pillars of OOP

| Pillar | Meaning | Example |
|---|---|---|
| Encapsulation | Hiding internal state, exposing via methods/properties | private fields + public properties |
| Abstraction | Hiding implementation complexity, showing only essentials | Abstract class/interface |
| Inheritance | Reusing base class members in derived class | `class Dog : Animal` |
| Polymorphism | One interface, many implementations | Method overriding/overloading |

## 2.2 Compile-time Polymorphism vs Runtime Polymorphism

| Aspect | Compile-time (Static) | Runtime (Dynamic) |
|---|---|---|
| Achieved via | Method Overloading, Operator Overloading | Method Overriding (virtual/override) |
| Binding | Early binding | Late binding |

## 2.3 Aggregation vs Composition

| Aspect | Aggregation | Composition |
|---|---|---|
| Relationship | "has-a", weak — child can exist independently | "has-a", strong — child cannot exist without parent |
| Example | Department has Employees (employees exist even if department is deleted) | House has Rooms (rooms cease to exist if house is destroyed) |

## 2.4 Is-A vs Has-A Relationship

- **Is-A**: Achieved via inheritance (`Car : Vehicle`)
- **Has-A**: Achieved via composition/aggregation (`Car has Engine`)

---

# .NET A-to-Z Differences — C#, OOP, Collections, LINQ, Async, ASP.NET & EF (Claude)

## 3.1 Array vs List vs Dictionary vs HashSet

| Collection | Ordered | Duplicates | Key-based | Use Case |
|---|---|---|---|---|
| Array | Yes | Yes | No | Fixed-size sequential data |
| List<T> | Yes | Yes | No | Dynamic ordered collection |
| Dictionary<K,V> | No (insertion order not guaranteed) | No (keys unique) | Yes | Fast key-based lookup |
| HashSet<T> | No | No | No | Unique elements, fast lookup |

## 3.2 Dictionary vs Hashtable

| Aspect | Dictionary<K,V> | Hashtable |
|---|---|---|
| Type safety | Generic, type-safe | Non-generic (object-based) |
| Null keys | Not allowed | Allowed |
| Performance | Faster (no boxing) | Slower |
| Thread safety | Not thread-safe by default | Thread-safe for multiple readers |

## 3.3 IEnumerable vs IEnumerator

| Aspect | IEnumerable | IEnumerator |
|---|---|---|
| Purpose | Exposes GetEnumerator() | Actually iterates (MoveNext, Current) |
| Namespace | System.Collections | System.Collections |

## 3.4 List vs IList vs ICollection vs IEnumerable

| Interface | Add/Remove | Index access | Iterate only |
|---|---|---|---|
| IEnumerable | No | No | Yes |
| ICollection | Yes (Add/Remove/Count) | No | Yes |
| IList | Yes | Yes (by index) | Yes |
| List<T> | Concrete implementation of all above | Yes | Yes |

## 3.5 First() vs FirstOrDefault() vs Single() vs SingleOrDefault()

| Method | No match behavior | Multiple match behavior |
|---|---|---|
| First() | Throws exception | Returns first found |
| FirstOrDefault() | Returns default(null/0) | Returns first found |
| Single() | Throws exception | Throws exception |
| SingleOrDefault() | Returns default | Throws exception |

## 3.6 Where vs Select (LINQ)

- **Where**: Filters elements based on a condition (returns subset).
- **Select**: Projects/transforms each element into a new form.

```csharp
var adults = people.Where(p => p.Age >= 18);          // filter
var names = people.Select(p => p.Name);                // transform
```

## 3.7 Deferred Execution vs Immediate Execution (LINQ)

| Aspect | Deferred | Immediate |
|---|---|---|
| Example methods | Where, Select, OrderBy | ToList(), ToArray(), Count(), First() |
| When executed | When enumerated (foreach, ToList) | Immediately when called |

```csharp
var query = employees.Where(e => e.Salary > 50000);   // not executed yet
var list = query.ToList();                             // executed now
```

## 3.8 Join vs GroupJoin (LINQ)

- **Join**: Standard inner join, flattens results (like SQL INNER JOIN).
- **GroupJoin**: Groups matching elements from the second sequence under each element of the first (like SQL GROUP JOIN / LEFT JOIN prep).

---

# .NET A-to-Z Differences — C#, OOP, Collections, LINQ, Async, ASP.NET & EF (Claude)

## 4.1 Thread vs Task vs Task<T>

Covered earlier — Task is a higher-level abstraction using the ThreadPool; Task<T> returns a result.

## 4.2 Task.Run vs Task.Factory.StartNew

| Aspect | Task.Run | Task.Factory.StartNew |
|---|---|---|
| Simplicity | Simple, recommended default | More configurable (scheduler, options) |
| Default behavior | Uses ThreadPool safely | Can misuse options if not careful |

## 4.3 async/await vs Task.Wait()/Task.Result

| Aspect | async/await | .Wait() / .Result |
|---|---|---|
| Blocking | Non-blocking (frees thread) | Blocking (can cause deadlocks in UI/ASP.NET) |
| Recommended | Yes | Avoid, especially in ASP.NET |

## 4.4 lock vs Monitor vs Mutex vs Semaphore

| Aspect | lock | Monitor | Mutex | Semaphore/SemaphoreSlim |
|---|---|---|---|---|
| Scope | Single process | Single process | Cross-process | Single or cross-process (named) |
| Syntax | Simplified Monitor wrapper | Full control (TryEnter, Wait, Pulse) | OS-level | Limits concurrent access count (not just 1) |

```csharp
private static readonly object _lock = new object();
lock (_lock) { /* critical section */ }
```

## 4.5 Concurrent Collections vs Regular Collections

| Aspect | ConcurrentDictionary/ConcurrentQueue | Dictionary/Queue |
|---|---|---|
| Thread safety | Built-in, safe for multi-threaded access | Not thread-safe, needs manual locking |
| Performance | Slight overhead due to synchronization | Faster in single-threaded scenarios |

## 4.6 Garbage Collection: Gen 0 vs Gen 1 vs Gen 2

| Generation | Contains | Collection Frequency |
|---|---|---|
| Gen 0 | Newly created, short-lived objects | Most frequent |
| Gen 1 | Objects that survived Gen 0 collection | Less frequent |
| Gen 2 | Long-lived objects (e.g., static data) | Least frequent, most expensive |

## 4.7 Dispose() vs Finalize() vs using statement

| Aspect | Dispose() | Finalize() (destructor `~Class()`) | using statement |
|---|---|---|---|
| Called by | Developer manually (or via `using`) | Garbage Collector automatically | Compiler-generated try/finally calling Dispose() |
| Deterministic | Yes | No (uncertain timing) | Yes |
| Use case | Release unmanaged resources (files, connections) | Safety net if Dispose wasn't called | Recommended pattern for IDisposable objects |

```csharp
using (var conn = new SqlConnection(connStr))
{
    conn.Open();
}  // Dispose() automatically called here
```

## 4.8 Stack vs Heap Memory

| Aspect | Stack | Heap |
|---|---|---|
| Stores | Value types, method calls, local variables | Reference type objects |
| Speed | Faster | Slower |
| Managed by | Automatic (LIFO) | Garbage Collector |

---

# .NET A-to-Z Differences — C#, OOP, Collections, LINQ, Async, ASP.NET & EF (Claude)

## 5.1 ASP.NET Web Forms vs MVC vs Web API vs Core MVC

| Aspect | Web Forms | MVC | Web API | ASP.NET Core (unified) |
|---|---|---|---|---|
| Architecture | Event-driven, ViewState | Model-View-Controller | Controller returning data (JSON/XML) | MVC + Web API unified into one framework |
| Testability | Hard (tight coupling) | Good | Good | Excellent |
| Platform | Windows only | Windows only (Framework) | Windows only (Framework) | Cross-platform |

## 5.2 Middleware vs Filters (ASP.NET Core)

| Aspect | Middleware | Filters |
|---|---|---|
| Level | Pipeline-level (applies to every request) | Action/controller level |
| Examples | Authentication, logging, CORS, routing | Authorization filter, Action filter, Exception filter |
| Order | Runs in order registered in Program.cs | Runs within MVC pipeline, after routing |

```csharp
app.UseMiddleware<RequestLoggingMiddleware>();  // applies to all requests

[Authorize]                     // filter — applies at controller/action level
public class OrdersController : ControllerBase { }
```

## 5.3 appsettings.json Environments: Development vs Staging vs Production

Configuration overrides via `appsettings.{Environment}.json`, controlled by `ASPNETCORE_ENVIRONMENT` variable.

## 5.4 Session vs Cookies vs TempData vs ViewData vs ViewBag

| Storage | Location | Lifetime | Type Safety |
|---|---|---|---|
| Session | Server | Until session expires | No |
| Cookies | Client browser | Configurable expiry | No |
| TempData | Server (uses session internally) | One redirect only | No |
| ViewData | Server | Current request only | No (dictionary, needs casting) |
| ViewBag | Server | Current request only | No (dynamic wrapper over ViewData) |

## 5.5 Razor Pages vs MVC

| Aspect | Razor Pages | MVC |
|---|---|---|
| Structure | Page-focused (.cshtml + PageModel) | Separate Controller + View + Model |
| Best for | Simple CRUD pages | Complex apps with many controllers/actions |

## 5.6 REST vs SOAP

| Aspect | REST | SOAP |
|---|---|---|
| Format | JSON, XML | XML only |
| Protocol | Uses HTTP verbs (GET/POST/PUT/DELETE) | Protocol-independent but usually HTTP |
| Performance | Lightweight, faster | Heavier due to XML envelope |
| Standards | Flexible | Strict (WS-Security, WS-AtomicTransaction) |

## 5.7 PUT vs PATCH vs POST vs DELETE

| Verb | Purpose | Idempotent |
|---|---|---|
| POST | Create new resource | No |
| PUT | Replace entire resource | Yes |
| PATCH | Partial update | No (but often treated as such) |
| DELETE | Remove resource | Yes |

## 5.8 CORS: AllowAnyOrigin vs Specific Origin Policy

Allowing any origin is convenient for development but a security risk in production — always restrict to known domains.

```csharp
services.AddCors(options =>
{
    options.AddPolicy("AllowSpecific", builder =>
        builder.WithOrigins("https://myapp.com").AllowAnyMethod());
});
```

---

# .NET A-to-Z Differences — C#, OOP, Collections, LINQ, Async, ASP.NET & EF (Claude)

## 6.1 EF Core vs ADO.NET vs Dapper

| Aspect | EF Core | ADO.NET | Dapper |
|---|---|---|---|
| Abstraction | High (ORM, LINQ) | Low (raw SQL, manual mapping) | Micro-ORM (raw SQL + auto mapping) |
| Performance | Moderate (overhead from tracking) | Fastest | Very fast (close to ADO.NET) |
| Productivity | High | Low | Medium |

## 6.2 Lazy Loading vs Eager Loading vs Explicit Loading

| Type | When data loads | Method |
|---|---|---|
| Lazy Loading | Only when navigation property is accessed | Virtual navigation properties |
| Eager Loading | Immediately with main query | `.Include()` |
| Explicit Loading | Manually triggered later | `context.Entry(entity).Collection().Load()` |

```csharp
// Eager loading
var orders = context.Orders.Include(o => o.Customer).ToList();
```

## 6.3 AsNoTracking() vs Tracked Queries

| Aspect | Tracked (default) | AsNoTracking() |
|---|---|---|
| Change tracking | Yes (needed for updates) | No |
| Performance | Slower for read-only scenarios | Faster, less memory |
| Use case | When you plan to update entities | Read-only queries (reports, GET APIs) |

## 6.4 Migrations: Add-Migration vs Update-Database

- **Add-Migration**: Generates migration files reflecting model changes.
- **Update-Database**: Applies pending migrations to the actual database.

## 6.5 SaveChanges() vs SaveChangesAsync()

Functionally identical, but the async version doesn't block the calling thread — preferred in web apps for scalability.

---

# .NET A-to-Z Differences — C#, OOP, Collections, LINQ, Async, ASP.NET & EF (Claude)

## 7.1 Authentication vs Authorization (recap)
See earlier — "who you are" vs "what you can access."

## 7.2 JWT vs Session-based Authentication

| Aspect | JWT (Token-based) | Session-based |
|---|---|---|
| State | Stateless — token carries all info | Stateful — server stores session |
| Scalability | Highly scalable (no server storage needed) | Needs sticky sessions or shared session store |
| Storage | Client (localStorage/cookie) | Server memory/DB |
| Revocation | Harder (token valid till expiry) | Easy (just clear session) |

## 7.3 Encryption vs Hashing

| Aspect | Encryption | Hashing |
|---|---|---|
| Reversible | Yes (with key) | No (one-way) |
| Use case | Protecting data that needs to be read later (e.g., messages) | Passwords, integrity checks |
| Examples | AES, RSA | SHA-256, BCrypt |

## 7.4 HTTPS vs HTTP

HTTPS encrypts data in transit using TLS/SSL, protecting against man-in-the-middle attacks; HTTP sends data in plain text.

---

# .NET A-to-Z Differences — C#, OOP, Collections, LINQ, Async, ASP.NET & EF (Claude)

## 8.1 Monolithic vs Microservices Architecture

| Aspect | Monolithic | Microservices |
|---|---|---|
| Deployment | Single unit | Independent services |
| Scaling | Scale entire app | Scale individual services |
| Complexity | Simple to start | Complex (needs orchestration, service discovery) |
| Failure impact | One bug can crash whole app | Isolated — one service failing doesn't crash others |

## 8.2 SOLID Principles (quick reference)

| Letter | Principle | Meaning |
|---|---|---|
| S | Single Responsibility | A class should have one reason to change |
| O | Open/Closed | Open for extension, closed for modification |
| L | Liskov Substitution | Derived classes must be substitutable for base classes |
| I | Interface Segregation | Prefer many small interfaces over one large one |
| D | Dependency Inversion | Depend on abstractions, not concrete implementations |

## 8.3 Design Patterns: Singleton vs Factory vs Repository vs Unit of Work

| Pattern | Purpose |
|---|---|
| Singleton | Ensure only one instance of a class exists |
| Factory | Centralize object creation logic |
| Repository | Abstract data access logic from business logic |
| Unit of Work | Group multiple repository operations into a single transaction |

```csharp
// Singleton example
public class ConfigManager
{
    private static ConfigManager _instance;
    private ConfigManager() { }
    public static ConfigManager Instance => _instance ??= new ConfigManager();
}
```

## 8.4 Tight Coupling vs Loose Coupling

Loose coupling (achieved via interfaces + Dependency Injection) allows components to be swapped/tested independently; tight coupling makes classes directly dependent on concrete implementations, harder to maintain.

## 8.5 N-Tier Architecture: Presentation vs Business vs Data Layer

Standard layering: **Presentation (UI)** → **Business Logic Layer (services)** → **Data Access Layer (repositories/EF)** → **Database**. Keeps concerns separated and code maintainable.

---

# .NET A-to-Z Differences — C#, OOP, Collections, LINQ, Async, ASP.NET & EF (Claude)

## 9.1 Unit Testing vs Integration Testing

| Aspect | Unit Testing | Integration Testing |
|---|---|---|
| Scope | Single method/class in isolation | Multiple components working together (e.g., DB + API) |
| Dependencies | Mocked | Real or test instances |
| Speed | Fast | Slower |

## 9.2 Mock vs Stub vs Fake

| Term | Purpose |
|---|---|
| Mock | Verifies interactions (was method X called with Y?) |
| Stub | Returns predefined/canned responses, no verification |
| Fake | Working but simplified implementation (e.g., in-memory DB) |

```csharp
// Using Moq
var mockService = new Mock<IEmailService>();
mockService.Setup(s => s.Send(It.IsAny<string>())).Returns(true);
```

## 9.3 xUnit vs NUnit vs MSTest

| Aspect | xUnit | NUnit | MSTest |
|---|---|---|---|
| Attribute for test | [Fact] / [Theory] | [Test] | [TestMethod] |
| Popularity (modern .NET) | Most popular in .NET Core/5+ | Widely used, mature | Microsoft's own, integrates well with Visual Studio |

---

# .NET A-to-Z Differences — C#, OOP, Collections, LINQ, Async, ASP.NET & EF (Claude)

| Term A | Term B | Key Difference |
|---|---|---|
| Convert.ToInt32() | (int) cast | Convert handles null (returns 0), cast throws NullReferenceException on null |
| String.Format | Interpolation ($"") | Interpolation is compile-time checked and more readable |
| Array.Copy | Clone() | Clone creates shallow copy; Array.Copy copies elements into existing destination array |
| Nullable<T> | Default(T) | Nullable wraps value types to allow null; default(T) gives type's default value |
| HttpClient (singleton) | new HttpClient() per request | Reusing HttpClient avoids socket exhaustion; creating new instances repeatedly can exhaust sockets |
| appsettings.json | web.config | Modern JSON-based config (Core) vs legacy XML config (Framework) |
| Kestrel | IIS | Kestrel is cross-platform built-in web server; IIS is Windows-only, often used as reverse proxy in front of Kestrel |
| gRPC | REST | gRPC uses HTTP/2 + Protobuf (faster, binary); REST uses HTTP/1.1 + JSON (more universal, human-readable) |
| Docker | Virtual Machine | Docker containers share host OS kernel (lightweight); VMs virtualize entire OS (heavier) |
| CI vs CD | Continuous Integration | CI = frequently merging/testing code; CD = automatically deploying tested code to production |

---

## Final Interview Tips

1. **Structure every "difference" answer** as: Definition → Table of differences → Code example → When to use which.
2. Interviewers often follow up with **"why would you choose X over Y in a real project?"** — always be ready with a practical scenario.
3. Practice explaining **async/await, EF Core loading strategies, and DI lifetimes** out loud — these are asked in almost every mid-to-senior .NET interview.
4. Know at least one **real bug/scenario** you solved using each concept (e.g., "I used AsNoTracking to fix a slow reporting API").

<!-- examples:start -->
## More examples & practice

This master list gives many differences as tables or one-liners. These examples turn six of the most asked ones into working code with output: middleware vs filters, EF Core loading, First vs Single, lock vs SemaphoreSlim, hashing vs encryption, and HttpClient reuse.

### Example 1 — Middleware vs filters: who runs when
Middleware wraps every request. An MVC filter wraps only controller actions. Logging in both shows the order and the difference.
```csharp
// Program.cs
builder.Services.AddControllers(o => o.Filters.Add<TimingFilter>());
var app = builder.Build();

app.Use(async (ctx, next) =>
{
    Console.WriteLine($"[middleware] before {ctx.Request.Path}");
    await next();
    Console.WriteLine($"[middleware] after  {ctx.Response.StatusCode}");
});

app.MapGet("/ping", () => "pong");   // minimal endpoint: no MVC filters here
app.MapControllers();
app.Run();

public sealed class TimingFilter : IActionFilter
{
    public void OnActionExecuting(ActionExecutingContext context) =>
        Console.WriteLine($"[filter]     before action {context.ActionDescriptor.DisplayName}");

    public void OnActionExecuted(ActionExecutedContext context) =>
        Console.WriteLine("[filter]     after action");
}

[ApiController, Route("api/[controller]")]
public class OrdersController : ControllerBase
{
    [HttpGet] public IActionResult Get() { Console.WriteLine("[action]     running"); return Ok(); }
}
```
```text
GET /ping
[middleware] before /ping
[middleware] after  200

GET /api/orders
[middleware] before /api/orders
[filter]     before action MyApp.OrdersController.Get (MyApp)
[action]     running
[filter]     after action
[middleware] after  200
```
**Why it matters:** Use middleware for cross-cutting concerns that apply to everything (logging, CORS, exception handling). Use filters when you need MVC context such as the action arguments or `ModelState`.

### Example 2 — Eager, explicit and lazy loading, and the N+1 problem
Same question ("orders with their customer") answered three ways. Schema: `Orders(OrderId, CustomerId, OrderDate, Amount)`, `Customers(CustomerId, Name, City)`.
```csharp
// Eager: one query with a JOIN
var eager = await db.Orders.Include(o => o.Customer).AsNoTracking().ToListAsync();

// Explicit: you decide when to load, one extra query per call
var order = await db.Orders.FirstAsync();
await db.Entry(order).Reference(o => o.Customer).LoadAsync();

// Lazy (needs Microsoft.EntityFrameworkCore.Proxies, UseLazyLoadingProxies(), and virtual navigations)
var orders = await db.Orders.ToListAsync();
foreach (var o in orders)
    Console.WriteLine(o.Customer.Name);     // each access sends another query: N+1
```
```sql
-- Eager loading: 1 query
SELECT [o].[OrderId], [o].[Amount], [o].[CustomerId], [o].[OrderDate],
       [c].[CustomerId], [c].[City], [c].[Name]
FROM [Orders] AS [o]
INNER JOIN [Customers] AS [c] ON [o].[CustomerId] = [c].[CustomerId]

-- Lazy loading with 100 orders: 1 + 100 queries
SELECT ... FROM [Orders] AS [o]
SELECT ... FROM [Customers] AS [c] WHERE [c].[CustomerId] = @p0   -- repeated per order
```
> [!WARNING]
> Lazy loading hides database calls inside property getters. In web APIs, prefer `Include` or a `Select` projection and keep lazy loading off.

### Example 3 — First, FirstOrDefault, Single and SingleOrDefault in action
The table lists the behaviour. This code runs each case and prints the result or the exception message.
```csharp
int[] nums = [1, 2, 3, 4];

static string Try(Func<object?> f)
{
    try { return f()?.ToString() ?? "null"; }
    catch (Exception e) { return $"{e.GetType().Name}: {e.Message}"; }
}

Console.WriteLine(Try(() => nums.First(n => n > 1)));
Console.WriteLine(Try(() => nums.First(n => n > 10)));
Console.WriteLine(Try(() => nums.FirstOrDefault(n => n > 10)));
Console.WriteLine(Try(() => nums.FirstOrDefault(n => n > 10, -1)));   // .NET 6+: custom default
Console.WriteLine(Try(() => nums.Single(n => n > 1)));
Console.WriteLine(Try(() => nums.SingleOrDefault(n => n == 3)));
Console.WriteLine(Try(() => nums.SingleOrDefault(n => n > 1)));
```
```text
2
InvalidOperationException: Sequence contains no matching element
0
-1
InvalidOperationException: Sequence contains more than one matching element
3
InvalidOperationException: Sequence contains more than one matching element
```
**Why it matters:** Use `Single` when more than one match means a data bug (for example, a unique email). `FirstOrDefault` on a number type returns `0`, which can be confused with a real value, so use the `-1` overload or check for `Any()`.

### Example 4 — lock vs SemaphoreSlim in async code
`lock` is fine for short synchronous work, but you cannot `await` inside it. `SemaphoreSlim` can be awaited, and it can also limit concurrency to more than one.
```csharp
// Does not compile: error CS1996 "Cannot await in the body of a lock statement"
// lock (_gate) { await SaveAsync(); }

public sealed class Importer
{
    private readonly SemaphoreSlim _one = new(1, 1);        // mutual exclusion
    private readonly SemaphoreSlim _three = new(3, 3);      // at most 3 at a time

    public async Task SaveSafelyAsync(Func<Task> save)
    {
        await _one.WaitAsync();
        try { await save(); }
        finally { _one.Release(); }                          // always release
    }

    public async Task<string> DownloadAsync(HttpClient http, string url)
    {
        await _three.WaitAsync();
        try { return await http.GetStringAsync(url); }
        finally { _three.Release(); }
    }
}
```
**Why it matters:** `Monitor`/`lock` ties the lock to a thread, but after an `await` the code may continue on another thread. `SemaphoreSlim` is not tied to a thread, so it is the right tool in async code.

### Example 5 — Hashing a password vs encrypting data
Passwords are hashed (one-way, with a salt). Data you must read back is encrypted (two-way, with a key).
```csharp
using System.Security.Cryptography;
using System.Text;

static string HashPassword(string password)
{
    const int iterations = 600_000;
    var salt = RandomNumberGenerator.GetBytes(16);
    var key = Rfc2898DeriveBytes.Pbkdf2(password, salt, iterations, HashAlgorithmName.SHA256, 32);
    return $"{iterations}.{Convert.ToBase64String(salt)}.{Convert.ToBase64String(key)}";
}

static bool VerifyPassword(string password, string stored)
{
    var parts = stored.Split('.');
    var iterations = int.Parse(parts[0]);
    var salt = Convert.FromBase64String(parts[1]);
    var expected = Convert.FromBase64String(parts[2]);
    var actual = Rfc2898DeriveBytes.Pbkdf2(password, salt, iterations, HashAlgorithmName.SHA256, expected.Length);
    return CryptographicOperations.FixedTimeEquals(actual, expected);   // constant-time compare
}

var h1 = HashPassword("P@ssw0rd");
var h2 = HashPassword("P@ssw0rd");
Console.WriteLine(h1 == h2);                          // False: different random salt
Console.WriteLine(VerifyPassword("P@ssw0rd", h1));    // True
Console.WriteLine(VerifyPassword("wrong", h1));       // False

// Encryption: reversible with the key (AES-GCM)
var key = RandomNumberGenerator.GetBytes(32);
var nonce = RandomNumberGenerator.GetBytes(AesGcm.NonceByteSizes.MaxSize);   // 12 bytes
var plain = Encoding.UTF8.GetBytes("card 4111-1111");
var cipher = new byte[plain.Length];
var tag = new byte[AesGcm.TagByteSizes.MaxSize];                              // 16 bytes

using var aes = new AesGcm(key, tag.Length);
aes.Encrypt(nonce, plain, cipher, tag);

var decrypted = new byte[cipher.Length];
aes.Decrypt(nonce, cipher, tag, decrypted);
Console.WriteLine(Encoding.UTF8.GetString(decrypted));
```
```text
False
True
False
card 4111-1111
```
> [!TIP]
> In a real ASP.NET Core app use `PasswordHasher<TUser>` from Identity instead of writing your own. The code above only shows the idea.

### Example 6 — HttpClient: one per request vs IHttpClientFactory
The quick-fire table says to reuse `HttpClient`. The factory does this for you and also handles DNS changes.
```csharp
// Bad: each call opens new sockets that stay in TIME_WAIT, so under load you get SocketException
public async Task<string> GetBadAsync(string url)
{
    using var client = new HttpClient();
    return await client.GetStringAsync(url);
}

// Good: a typed client registered once
builder.Services.AddHttpClient<GitHubClient>(c =>
{
    c.BaseAddress = new Uri("https://api.github.com/");
    c.DefaultRequestHeaders.UserAgent.ParseAdd("my-app");
    c.Timeout = TimeSpan.FromSeconds(10);
});

public sealed class GitHubClient(HttpClient http)
{
    public Task<string> GetRepoAsync(string owner, string repo) =>
        http.GetStringAsync($"repos/{owner}/{repo}");
}

app.MapGet("/repo/{owner}/{name}", (string owner, string name, GitHubClient gh) => gh.GetRepoAsync(owner, name));
```
**Why it matters:** The factory pools and recycles the underlying handlers, which avoids socket exhaustion and stale DNS. It is also where you add retry policies later.

### Practice
1. Which of `Where`, `ToList`, `Select`, `Count` run immediately?
   **Answer:** `ToList` and `Count` run immediately. `Where` and `Select` are deferred until you enumerate the result.
2. You need to guarantee that only one request at a time refreshes a cache, and the refresh calls `await httpClient.GetAsync(...)`. Which primitive do you use?
   **Answer:** `SemaphoreSlim(1, 1)` with `await WaitAsync()` and `Release()` in a `finally` block. `lock` does not allow `await`.
3. Why do two hashes of the same password differ, and how can login still work?
   **Answer:** Each hash uses a new random salt. The salt is stored next to the hash, so at login you re-hash the typed password with the stored salt and compare the results.
<!-- examples:end -->
