<!-- part: Interview Q&A -->
# .net - Dotnet differences (Claude)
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
