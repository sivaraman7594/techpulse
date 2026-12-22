<!-- part: Interview Q&A — Differences Series -->
# .NET Key Differences for Interviews — Value vs Reference, DI Lifetimes & Async (Claude)
> From your notes · Claude · updated 4 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Twenty classic ".X vs .Y" .NET interview differences, from stateless vs stateful to DI lifetimes. The strongest answers state the difference and give a one-line use case.

```mermaid
flowchart LR
    M["Differences"] --> L["Language"]
    M --> R["Runtime and async"]
    M --> W["Web and data"]
    L --> L1["Value vs reference type"]
    L --> L2["Abstract class vs interface"]
    L --> L3["Struct vs class"]
    L --> L4["ref vs out vs in"]
    R --> R1["Task vs Thread"]
    R --> R2["Boxing vs unboxing"]
    W --> W1["IEnumerable vs IQueryable"]
    W --> W2["Transient vs Scoped vs Singleton"]
    W --> W3["AuthN vs AuthZ"]
```

### Key points
- **Stateless** servers keep no client data between requests, which scales easily.
- **Value types** live inline or on the stack; **reference types** live on the heap.
- **Abstract class** shares code and state; **interface** defines a contract.
- **IEnumerable** filters in memory; **IQueryable** translates to SQL.
- **Task and async/await** are preferred over raw threads.
- **throw** preserves the stack trace; **throw ex** resets it.
- **Transient** is new each time, **Scoped** per request, **Singleton** once.
- **Authentication** proves who you are; **authorization** decides what you may do.

### Quick example
```csharp
builder.Services.AddTransient<IA, A>();   // new instance every injection
builder.Services.AddScoped<IB, B>();      // one per HTTP request
builder.Services.AddSingleton<IC, C>();   // one for the app lifetime
// Never inject a Scoped service into a Singleton
```

> [!TIP]
> Always add "when would I use it" after the definition; that turns a memorized answer into an experienced one.
<!-- visual:end -->

## .NET Interview Preparation — Key Concepts & Differences

---

## 1. Stateful vs Stateless

**Stateless**: Server doesn't retain any client information between requests. Each request is independent and must carry all the data it needs.

**Stateful**: Server retains client information (session, data) across multiple requests.

| Aspect | Stateless | Stateful |
|---|---|---|
| Server memory usage | Low (no client data stored) | High (stores session per client) |
| Scalability | High — easy to load balance | Harder — session must be shared/sticky |
| Example | REST API (Web API) | ASP.NET Web Forms with ViewState/Session |
| Data location | Client sends data each time (e.g., JWT token) | Server keeps data in Session/Application state |

**Example:**
```csharp
// Stateless - Web API - no session, client sends token each call
[HttpGet]
public IActionResult GetOrders([FromHeader] string token)
{
    var userId = ValidateToken(token);
    return Ok(GetOrdersForUser(userId));
}

// Stateful - Session based
Session["UserId"] = 101; // stored on server, tied to that client's session
```

---

## 2. .NET Framework vs .NET Core vs .NET 5+ (Modern .NET)

| Aspect | .NET Framework | .NET Core | .NET 5/6/7/8+ |
|---|---|---|---|
| Platform | Windows only | Cross-platform | Cross-platform |
| Open Source | Partially | Yes | Yes |
| Performance | Slower | Faster | Fastest |
| Deployment | Machine-wide install | Self-contained possible | Self-contained possible |
| Future | Maintenance only | Merged into .NET 5+ | Actively developed |

**Note:** .NET Core and .NET Framework unified starting with .NET 5 (Microsoft dropped the "Core" branding).

---

## 3. Value Type vs Reference Type

| Aspect | Value Type | Reference Type |
|---|---|---|
| Storage | Stack | Heap (reference on stack) |
| Examples | int, float, struct, bool, enum | class, string, array, object |
| Assignment | Copies actual value | Copies reference (pointer) |
| Default value | 0 / false | null |

**Example:**
```csharp
// Value type
int a = 10;
int b = a;
b = 20;
Console.WriteLine(a); // 10 (unaffected)

// Reference type
class Person { public string Name; }
Person p1 = new Person { Name = "Raj" };
Person p2 = p1;
p2.Name = "Kumar";
Console.WriteLine(p1.Name); // "Kumar" (both point to same object)
```

---

## 4. Abstract Class vs Interface

| Aspect | Abstract Class | Interface |
|---|---|---|
| Methods | Can have implementation + abstract methods | (Pre-C#8) Only signatures; (C#8+) can have default implementations |
| Fields | Can have fields | Cannot have instance fields |
| Multiple inheritance | Not supported (single inheritance) | A class can implement multiple interfaces |
| Constructor | Can have constructor | Cannot have constructor |
| Access modifiers | Yes (public, protected etc.) | Members implicitly public |
| When to use | "IS-A" relationship, shared base logic | "CAN-DO" capability contract |

**Example:**
```csharp
abstract class Animal
{
    public abstract void MakeSound();
    public void Sleep() => Console.WriteLine("Sleeping...");
}

interface IFlyable
{
    void Fly();
}

class Bird : Animal, IFlyable
{
    public override void MakeSound() => Console.WriteLine("Tweet");
    public void Fly() => Console.WriteLine("Flying");
}
```

---

## 5. IEnumerable vs IQueryable

| Aspect | IEnumerable | IQueryable |
|---|---|---|
| Namespace | System.Collections | System.Linq |
| Execution | In-memory (client-side) | Translated to query (e.g., SQL), executed on server/DB |
| Best for | LINQ to Objects, in-memory collections | LINQ to SQL / Entity Framework, remote data sources |
| Performance | Loads all data, then filters in memory | Filters at the database level — more efficient |
| Lazy loading | Yes | Yes |

**Example:**
```csharp
// IEnumerable - filters happen in memory after data is loaded
IEnumerable<Employee> emp1 = dbContext.Employees.ToList()
                              .Where(e => e.Salary > 50000);

// IQueryable - filter is translated to SQL WHERE clause, runs on DB
IQueryable<Employee> emp2 = dbContext.Employees
                              .Where(e => e.Salary > 50000);
```

---

## 6. Array vs ArrayList vs List<T>

| Aspect | Array | ArrayList | List<T> |
|---|---|---|---|
| Type safety | Yes | No (stores as object) | Yes (generic) |
| Size | Fixed | Dynamic | Dynamic |
| Boxing/unboxing | No | Yes (for value types) | No |
| Performance | Fast | Slower (boxing overhead) | Fast |

**Example:**
```csharp
int[] arr = new int[3] { 1, 2, 3 };       // fixed size
ArrayList list1 = new ArrayList();         // no type safety
list1.Add(10); list1.Add("text");          // allowed, risky

List<int> list2 = new List<int>();         // type safe, dynamic
list2.Add(10);
```

---

## 7. == vs .Equals()

| Aspect | == | .Equals() |
|---|---|---|
| Value types | Compares values | Compares values |
| Reference types (default) | Compares references | Compares references (unless overridden) |
| Overridable | Only via operator overloading | Yes, commonly overridden |
| string special case | Compares content (special-cased) | Compares content |

---

## 8. ref vs out vs in (parameter passing)

| Keyword | Must initialize before call? | Must assign inside method? | Direction |
|---|---|---|---|
| ref | Yes | Optional | In & Out |
| out | No | Yes (mandatory) | Out only |
| in | Yes | Cannot modify | In only (readonly) |

**Example:**
```csharp
void UseOut(out int x) { x = 5; }         // must assign before return
void UseRef(ref int x) { x = x + 1; }     // can read & modify
void UseIn(in int x) { /* x = 10; // ERROR - readonly */ }
```

---

## 9. Task vs Thread vs async/await

| Aspect | Thread | Task | async/await |
|---|---|---|---|
| Level | Low-level OS thread | Higher-level abstraction over ThreadPool | Language feature to write async code readably |
| Resource cost | Expensive (1MB stack each) | Lightweight, reuses thread pool | Depends on underlying Task |
| Use case | Rare, direct control needed | Most concurrent/background work | I/O-bound & CPU-bound async operations |

**Example:**
```csharp
// Thread - heavy
Thread t = new Thread(() => DoWork());
t.Start();

// Task - lightweight
Task.Run(() => DoWork());

// async/await - non-blocking I/O
public async Task<string> GetDataAsync()
{
    HttpClient client = new HttpClient();
    string result = await client.GetStringAsync("https://api.example.com");
    return result;
}
```

---

## 10. Synchronous vs Asynchronous Programming

| Aspect | Synchronous | Asynchronous |
|---|---|---|
| Execution | Blocks calling thread until done | Frees thread while waiting (e.g., I/O) |
| Responsiveness | Can freeze UI/server thread | Better scalability & responsiveness |
| Keyword | Normal method calls | async / await, Task |

---

## 11. Exception Handling: throw vs throw ex

```csharp
try { DoSomething(); }
catch (Exception ex)
{
    throw;      // preserves original stack trace (preferred)
    throw ex;   // resets stack trace to this point (loses original info)
}
```

---

## 12. Struct vs Class

| Aspect | Struct | Class |
|---|---|---|
| Type | Value type | Reference type |
| Storage | Stack (usually) | Heap |
| Inheritance | Cannot inherit another struct/class | Supports inheritance |
| Default | Cannot have parameterless constructor (pre-C#10) | Can have any constructor |
| Use case | Small, immutable data (Point, Color) | Complex objects, business entities |

---

## 13. Boxing vs Unboxing

- **Boxing**: Converting a value type to `object` (reference type) — stored on heap.
- **Unboxing**: Extracting the value type back from the object.

```csharp
int i = 10;
object obj = i;        // Boxing
int j = (int)obj;      // Unboxing
```

Boxing/unboxing has a performance cost — avoid in hot loops.

---

## 14. Dependency Injection: Transient vs Scoped vs Singleton

| Lifetime | Instance created | Use case |
|---|---|---|
| Transient | New instance every time it's requested | Lightweight, stateless services |
| Scoped | One instance per HTTP request | DbContext, per-request services |
| Singleton | One instance for entire application lifetime | Configuration, caching, logging |

**Example:**
```csharp
services.AddTransient<IEmailService, EmailService>();
services.AddScoped<IOrderService, OrderService>();
services.AddSingleton<ILoggerService, LoggerService>();
```

---

## 15. SQL vs NoSQL (often asked alongside EF Core)

| Aspect | SQL (Relational) | NoSQL |
|---|---|---|
| Schema | Fixed schema | Flexible/schema-less |
| Examples | SQL Server, MySQL | MongoDB, CosmosDB |
| Scaling | Vertical (mostly) | Horizontal |
| Relationships | Strong (joins, FKs) | Weak/denormalized |

---

## 16. Entity Framework: Code First vs Database First

| Aspect | Code First | Database First |
|---|---|---|
| Starting point | C# classes define schema | Existing database generates classes |
| Migrations | Full migration support | Limited, mostly manual |
| Best for | New projects | Existing/legacy databases |

---

## 17. GET vs POST (Web API)

| Aspect | GET | POST |
|---|---|---|
| Purpose | Retrieve data | Create/submit data |
| Data in | URL/query string | Request body |
| Idempotent | Yes | No |
| Caching | Can be cached | Not cached by default |
| Data size limit | Limited (URL length) | Large payloads allowed |

---

## 18. Authentication vs Authorization

| Aspect | Authentication | Authorization |
|---|---|---|
| Meaning | Verifying WHO the user is | Verifying WHAT the user can access |
| Example | Login with username/password | Role-based access (Admin vs User) |
| Order | Happens first | Happens after authentication |

```csharp
[Authorize(Roles = "Admin")]   // Authorization check
public IActionResult AdminPanel() { ... }
```

---

## 19. Sealed Class vs Static Class

| Aspect | Sealed Class | Static Class |
|---|---|---|
| Instantiation | Can be instantiated | Cannot be instantiated |
| Inheritance | Cannot be inherited | Cannot be inherited |
| Members | Instance + static members allowed | Only static members allowed |
| Use case | Prevent further inheritance (e.g., security classes) | Utility/helper classes (e.g., Math) |

---

## 20. Common Quick-Fire Differences Table

| Term A | Term B | Key Difference |
|---|---|---|
| var | dynamic | var — type resolved at compile time; dynamic — resolved at runtime |
| const | readonly | const — compile-time constant; readonly — set at runtime (in constructor) |
| Finalize() | Dispose() | Finalize — GC calls automatically; Dispose — called manually (IDisposable) for deterministic cleanup |
| String | StringBuilder | String is immutable; StringBuilder is mutable, efficient for repeated modifications |
| Overloading | Overriding | Overloading — same method name, different signature (compile-time); Overriding — subclass redefines base method (runtime, needs virtual/override) |
| Shallow Copy | Deep Copy | Shallow — copies references; Deep — copies actual nested objects too |
| Web API | WCF | Web API — lightweight, HTTP-only, REST; WCF — supports multiple protocols (HTTP, TCP, MSMQ), heavier |
| MVC | Web Forms | MVC — separation of concerns, no ViewState, testable; Web Forms — event-driven, ViewState heavy, tightly coupled |

---

## Tips for the Interview

- Always give a **real code example**, not just theory — interviewers value it highly.
- For "difference" questions, structure your answer as: **Definition → Table/Points → Example → When to use**.
- Be ready to explain **why** a feature exists, not just what it does (e.g., why IQueryable is better for DB queries than IEnumerable).

<!-- examples:start -->
## More examples & practice

This note lists many "X vs Y" pairs, and several have a table but no runnable code. These examples prove the difference with output you can reproduce: equality, structs, rethrowing, captive DI, SQL translation and async.

### Example 1 — == vs .Equals() on strings, classes and records
The table says `==` compares references for classes, but string and records behave differently. A short program makes the rules visible.
```csharp
string a = "hello";
object b = new string("hello".ToCharArray());   // same text, different object

Console.WriteLine(a == b);          // False: static type of b is object, so reference comparison
Console.WriteLine(a.Equals(b));     // True:  string.Equals compares content
Console.WriteLine((object)a == b);  // False

var p1 = new Person { Name = "Raj" };
var p2 = new Person { Name = "Raj" };
Console.WriteLine(p1 == p2);        // False: two objects
Console.WriteLine(p1.Equals(p2));   // False: Equals not overridden

var c1 = new Customer("Raj");
var c2 = new Customer("Raj");
Console.WriteLine(c1 == c2);        // True: records generate value equality
Console.WriteLine(c1.Equals(c2));   // True

// Type declarations go after the top-level statements
class Person { public string Name = ""; }
record Customer(string Name);
```
```text
False
True
False
False
False
True
True
```
**Why it matters:** The first line surprises many candidates. `==` is chosen at compile time from the static types, while `Equals` is virtual and chosen at runtime.

### Example 2 — Struct vs class: copy on assignment and on method call
A struct is copied when assigned or passed, so changes inside a method do not reach the caller. A class instance is shared.
```csharp
static void BumpStruct(PointS p) => p.X = 99;      // changes a copy
static void BumpClass(PointC p) => p.X = 99;       // changes the shared object
static void BumpRef(ref PointS p) => p.X = 99;

var s = new PointS { X = 1 };
var c = new PointC { X = 1 };

BumpStruct(s);
BumpClass(c);
Console.WriteLine($"struct: {s.X}, class: {c.X}");

BumpRef(ref s);
Console.WriteLine($"struct after ref: {s.X}");

var s2 = s;          // independent copy
s2.X = -1;
Console.WriteLine($"s: {s.X}, s2: {s2.X}");

struct PointS { public int X; }
class PointC { public int X; }
```
```text
struct: 1, class: 99
struct after ref: 99
s: 99, s2: -1
```
> [!TIP]
> Prefer `readonly struct` or `record struct` for small value-like types (around 16 bytes or less). Mutable structs are a common source of bugs like the one above.

### Example 3 — throw vs throw ex: proving the stack trace is lost
The note says `throw ex` resets the stack trace. This program checks whether the original failing method still appears in the trace.
```csharp
using System.Runtime.CompilerServices;

static class Program
{
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Fail() => throw new InvalidOperationException("boom");

    [MethodImpl(MethodImplOptions.NoInlining)]
    static void WithThrow()   { try { Fail(); } catch { throw; } }

    [MethodImpl(MethodImplOptions.NoInlining)]
    static void WithThrowEx() { try { Fail(); } catch (Exception ex) { throw ex; } }

    static bool TraceMentionsFail(Action action)
    {
        try { action(); }
        catch (Exception e) { return e.StackTrace!.Contains(nameof(Fail)); }
        return false;
    }

    static void Main()
    {
        Console.WriteLine($"throw    keeps Fail() in trace: {TraceMentionsFail(WithThrow)}");
        Console.WriteLine($"throw ex keeps Fail() in trace: {TraceMentionsFail(WithThrowEx)}");
    }
}
```
```text
throw    keeps Fail() in trace: True
throw ex keeps Fail() in trace: False
```
**Why it matters:** With `throw ex` the log points at the catch block, not at the line that really failed. If you must wrap, use `throw new MyException("context", ex);` so the original is kept as `InnerException`.

### Example 4 — Scoped service inside a Singleton (captive dependency)
The note says never inject Scoped into Singleton. Here is what goes wrong and how the container tells you.
```csharp
var services = new ServiceCollection();
services.AddDbContext<AppDb>();                  // Scoped by default
services.AddSingleton<ReportCache>();            // wrong: holds a scoped DbContext forever

// Throws at build time because scope validation is on
using var provider = services.BuildServiceProvider(
    new ServiceProviderOptions { ValidateScopes = true, ValidateOnBuild = true });
```
```text
System.AggregateException: Some services are not able to be constructed
 ---> System.InvalidOperationException: Error while validating the service descriptor
 'ServiceType: ReportCache Lifetime: Singleton ImplementationType: ReportCache':
 Cannot consume scoped service 'AppDb' from singleton 'ReportCache'.
```
The fix is to ask for a short-lived scope each time the singleton needs the database.
```csharp
public sealed class ReportCache(IServiceScopeFactory scopeFactory)
{
    public async Task<int> CountOrdersAsync()
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDb>();
        return await db.Orders.CountAsync();
    }
}
```
**Why it matters:** In ASP.NET Core, scope validation is on by default only in the Development environment, so this bug can hide until production.

### Example 5 — IEnumerable vs IQueryable: see the SQL
`ToQueryString()` prints the SQL that EF Core will send, so you can see where the filter really runs.
```csharp
IQueryable<Employee> server = db.Employees.Where(e => e.Salary > 50000);
Console.WriteLine(server.ToQueryString());

// AsEnumerable() switches to LINQ to Objects: the filter below runs in memory
IEnumerable<Employee> client = db.Employees.AsEnumerable().Where(e => e.Salary > 50000);
// To see its SQL, print the part before AsEnumerable():
Console.WriteLine(db.Employees.ToQueryString());
```
```sql
-- first query
SELECT [e].[EmpId], [e].[Name], [e].[Salary]
FROM [Employees] AS [e]
WHERE [e].[Salary] > 50000.0

-- second query (no WHERE, every row is downloaded)
SELECT [e].[EmpId], [e].[Name], [e].[Salary]
FROM [Employees] AS [e]
```
> [!WARNING]
> Putting a method EF cannot translate (for example your own helper) inside `Where` on an `IQueryable` throws at runtime. The wrong fix is `AsEnumerable()` before it on a big table, because that downloads everything.

### Example 6 — Task vs Thread: waiting in parallel with Task.WhenAll
Three slow I/O calls awaited one after another take the sum of their times. Started together, they take the longest one.
```csharp
static async Task<string> CallApiAsync(string name)
{
    await Task.Delay(1000);                     // stands in for an HTTP call
    return $"{name} done";
}

var sw = System.Diagnostics.Stopwatch.StartNew();

// Sequential: about 3 seconds
var a = await CallApiAsync("orders");
var b = await CallApiAsync("customers");
var c = await CallApiAsync("products");
Console.WriteLine($"sequential: {sw.Elapsed.TotalSeconds:F0}s");

// Concurrent: about 1 second, and no extra threads are blocked
sw.Restart();
string[] all = await Task.WhenAll(CallApiAsync("orders"), CallApiAsync("customers"), CallApiAsync("products"));
Console.WriteLine($"concurrent: {sw.Elapsed.TotalSeconds:F0}s -> {string.Join(", ", all)}");
```
```text
sequential: 3s
concurrent: 1s -> orders done, customers done, products done
```
**Why it matters:** `await` frees the thread while waiting, so a server can handle other requests. Three `new Thread(...)` calls would work too but cost far more memory.

### Practice
1. Predict the output: `int i = 5; object o = i; Console.WriteLine(o.Equals(5)); Console.WriteLine(o.Equals(5L));`
   **Answer:** `True` then `False`. `Int32.Equals(object)` returns false when the boxed value is a different type (`long`), even if the number is the same.
2. A class `Order` is registered as Singleton and needs `AppDb`. Show two ways to make it safe.
   **Answer:** Make `Order` Scoped (best, if it does not need to live longer), or inject `IServiceScopeFactory` and create a scope for each operation. Alternatively inject `IDbContextFactory<AppDb>` and call `CreateDbContext()`.
3. Why does `list.Where(x => x > 1).Count()` not execute twice if you only call `Count()` once, but does if you enumerate the `Where` result twice?
   **Answer:** `Where` is deferred, so each enumeration (a `foreach`, `Count()`, `ToList()`) re-runs the query. Call `.ToList()` once to materialize it if you need to reuse the result.
<!-- examples:end -->
