<!-- part: Interview Q&A — Differences Series -->
# .NET Differences Interview Set 4 — Concurrency, Collections, Security & Web API
> From your notes · differences · updated 10 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Twelve difference questions on equality and casting, concurrency, collections, EF Core, security and architecture. Key idea: compile-time vs runtime behavior, and shared state needing thread safety.

```mermaid
flowchart LR
    A["Set 4"] --> B["C# mechanics"]
    A --> C["Concurrency"]
    A --> D["Collections"]
    A --> E["EF Core"]
    A --> F["Security"]
    A --> G["Architecture"]
    B --> B1["== vs Equals"]
    B --> B2["is vs as"]
    C --> C1["lock vs Mutex"]
    C --> C2["Sleep vs Task.Delay"]
    D --> D1["Dictionary vs ConcurrentDictionary"]
    D --> D2["List vs HashSet"]
    E --> E1["Add vs Attach"]
    F --> F1["AuthN vs AuthZ"]
    F --> F2["JWT vs Cookie"]
    G --> G1["Tight vs Loose coupling"]
```

### Key points
- **== vs Equals**: == is chosen at compile time by static type; Equals is virtual and resolved at runtime.
- **is vs as**: is returns bool; as returns the cast object or null; prefer pattern matching with is.
- **lock vs Mutex**: lock is in-process and fast; a named Mutex works across processes.
- **Thread.Sleep vs Task.Delay**: Sleep blocks the thread; Delay frees it while waiting.
- **ConcurrentDictionary**: thread-safe with atomic AddOrUpdate; a plain Dictionary is not.
- **List vs HashSet**: list is ordered with duplicates; HashSet has unique items and O(1) lookup.
- **Add vs Attach**: Add marks Added (INSERT); Attach marks Unchanged (existing row).
- **StoreWins vs ClientWins**: StoreWins raises a concurrency exception so users refresh; ClientWins overwrites.
- **AuthN vs AuthZ**: who you are (401) vs what you may do (403).
- **JWT vs Cookie**: JWT is stateless and sent in a header; cookies are automatic and need CSRF protection.
- **Layered vs Vertical Slice**: group by technical role vs group by feature.

### Quick example
```csharp
string s1 = "test";
string s2 = new string("test".ToCharArray());
object o1 = s1, o2 = s2;

Console.WriteLine(s1 == s2);      // True (string overloads ==)
Console.WriteLine(o1 == o2);      // False (reference comparison)
Console.WriteLine(o1.Equals(o2)); // True (runtime override)

if (o1 is string text) Console.WriteLine(text.Length); // 4
```

> [!TIP]
> For concurrency answers, name the scope: lock is per process, Mutex is per machine; also mention a lock needs a private readonly object.
<!-- visual:end -->

Here is the next set of advanced-level "Difference" questions, expanding into Concurrency, Collections, Security, and deeper C# mechanics.

---

### 1. Advanced C# Mechanics

#### Q1: Difference between `==` Operator and `.Equals()` Method.
**Explanation:**
*   **`==` Operator:** A static operator. It is resolved at **compile time** (Static Polymorphism). For value types, it compares values. For reference types, it compares **memory references** (unless overloaded).
*   **`.Equals()` Method:** A virtual method. It is resolved at **runtime** (Dynamic Polymorphism). For reference types, the default implementation checks references, but it can be overridden to compare content (Value semantics).

**Real-Time Example:**
*   **Value Types:** `int a = 5; int b = 5;` -> `a == b` is true.
*   **Reference Types (String):** Strings behave like value types because the `==` operator is overloaded.
    *   `string s1 = "hello"; string s2 = "hello";`
    *   `s1 == s2` is **True** (Operator overloaded to compare content).
    *   `object obj1 = s1; object obj2 = s2;`
    *   `obj1 == obj2` is **False** (Reference check, compile-time type is object).
    *   `obj1.Equals(obj2)` is **True** (Runtime polymorphism calls String's override).

**Code:**
```csharp
string s1 = "test";
string s2 = new string("test".ToCharArray());

Console.WriteLine(s1 == s2);        // True (String overloads ==)
Console.WriteLine(s1.Equals(s2));   // True (Value comparison)

object o1 = s1;
object o2 = s2;

Console.WriteLine(o1 == o2);        // False (Reference comparison)
Console.WriteLine(o1.Equals(o2));   // True (Runtime polymorphism kicks in)
```

#### Q2: Difference between `is` and `as` Operators.
**Explanation:**
*   **`is` Operator:** Used to check compatibility. Returns a **boolean** (true/false). It checks if an object can be cast to a specific type. It does not throw exceptions.
*   **`as` Operator:** Used to perform a **safe cast**. Returns the object as the specified type if successful; otherwise, returns **null**. It does not throw exceptions (unlike explicit casting).

**Real-Time Example:**
You are handling a polymorphic list of `PaymentMethod` (CreditCard, PayPal).
*   **`is`:** You just want to check: "Is this a CreditCard?" to log it.
*   **`as`:** You want to retrieve the CreditCard object to access its `CardNumber` property.

**Code:**
```csharp
object obj = "Hello";

// Using 'is' (Check)
if (obj is string)
{
    Console.WriteLine("It is a string");
}

// Using 'as' (Cast)
string str = obj as string; 
if (str != null)
{
    Console.WriteLine(str.Length);
}

// Combined Pattern (C# 7+)
if (obj is string str2) 
{
    Console.WriteLine(str2.Length);
}
```

---

### 2. Concurrency & Threading

#### Q3: Difference between `lock` (Monitor) and `Mutex`.
**Explanation:**
*   **`lock` (Monitor):** Works **within a single process** (AppDomain). It is lightweight and fast. It monitors a specific object reference.
*   **`Mutex`:** Can work **across processes** (System-wide). It is slower. It has a name in the OS, allowing two different programs to coordinate synchronization.

**Real-Time Example:**
*   **lock:** A multi-threaded web server processing requests. You want to ensure only one thread writes to a shared log file in memory. `lock` is sufficient.
*   **Mutex:** You have a desktop application, and the user tries to open a second instance. You use a `Mutex` to detect if another instance is already running and kill the new one.

**Code:**
```csharp
// Lock (In-process)
private static readonly object _padLock = new object();
public void SafeMethod()
{
    lock (_padLock)
    {
        // Critical section
    }
}

// Mutex (Cross-process)
bool createdNew;
using (Mutex mutex = new Mutex(true, "MyUniqueAppName", out createdNew))
{
    if (!createdNew)
    {
        // Another instance is already running
        return;
    }
    // Run app
}
```

#### Q4: Difference between `Thread.Sleep()` and `Task.Delay()`.
**Explanation:**
*   **Thread.Sleep():** Synchronous. It blocks the **current thread** completely for the duration. The thread cannot do any other work. Wastes resources (thread pool starvation).
*   **Task.Delay():** Asynchronous. It returns a `Task` that completes after the time span. The **thread is freed** to do other work while waiting.

**Real-Time Example:**
*   **Thread.Sleep:** A console app test simulation where you don't care about efficiency.
*   **Task.Delay:** A web API that polls a database every 5 seconds. You must use `await Task.Delay(5000)` so the server thread can serve other user requests while waiting.

---

### 3. Collections & Data Structures

#### Q5: Difference between `Dictionary` and `ConcurrentDictionary`.
**Explanation:**
*   **Dictionary:** Not thread-safe. If multiple threads try to read/write simultaneously, it throws exceptions (or corrupts data). Fast in single-threaded apps.
*   **ConcurrentDictionary:** Thread-safe. Uses fine-grained locking (or lock-free techniques). Multiple threads can read/write safely without explicit locks.

**Real-Time Example:**
*   **Dictionary:** Caching static data in a controller that is loaded once at startup and only read afterwards.
*   **ConcurrentDictionary:** A real-time stock ticker cache. Multiple threads (SignalR connections) are updating prices, while other threads are reading them simultaneously.

**Code:**
```csharp
// Dictionary (Unsafe for concurrent writes)
var dict = new Dictionary<int, string>();
// dict[1] = "A"; // Crash if race condition occurs

// ConcurrentDictionary (Safe)
var concurrent = new ConcurrentDictionary<int, string>();
concurrent.TryAdd(1, "A"); // Returns true/false, thread-safe
concurrent.AddOrUpdate(1, "New", (k, v) => v + "Updated"); // Atomic update logic
```

#### Q6: Difference between `List` and `HashSet`.
**Explanation:**
*   **List:** An ordered collection. Allows **duplicates**. Fast access by index (`O(1)`). Slow search (`O(n)` - linear scan).
*   **HashSet:** An unordered collection. **Does not allow duplicates**. Very fast search (`O(1)` - hash lookup). No index access (`list[0]`).

**Real-Time Example:**
*   **List:** A shopping cart. You can have 3 of the same item. Order matters.
*   **HashSet:** A list of tags for a blog post. You don't want "C#" to appear twice. Checking if a tag exists must be instant.

---

### 4. Entity Framework Core & Database

#### Q7: Difference between `Attach` and `Add` in EF Core.
**Explanation:**
*   **Add:** Sets the entity state to `Added`. EF will generate an `INSERT` statement. Used for new records.
*   **Attach:** Sets the entity state to `Unchanged`. EF knows the entity exists but assumes it hasn't changed. Used when you have an existing entity (e.g., from a web API DTO) and you want to link it or manually mark specific properties as modified.

**Real-Time Example:**
*   **Add:** Creating a new `Order`.
*   **Attach:** Assigning an existing `Customer` to a new `Order`. You don't want to insert the Customer again; you just want EF to know the `Customer` ID exists so it can set the Foreign Key correctly.

**Code:**
```csharp
var newOrder = new Order { Item = "Laptop" };
context.Orders.Add(newOrder); // State: Added -> INSERT

var existingCustomer = new Customer { Id = 5 }; // Disconnected entity
context.Customers.Attach(existingCustomer); // State: Unchanged
newOrder.Customer = existingCustomer; // Links them

context.SaveChanges();
```

#### Q8: Difference between `ClientWins` and `StoreWins` (Concurrency).
**Explanation:**
When two users fetch the same record and try to update it simultaneously:
*   **StoreWins:** The database is the source of truth. If User B tries to save, EF throws a `DbUpdateConcurrencyException`. The system forces User B to refresh with the latest data.
*   **ClientWins:** The client's local data overwrites whatever is in the database.

**Real-Time Example:**
*   **StoreWins:** Inventory Management. User A and User B see 10 items. User A sells 5 (DB=5). User B tries to sell 5. If ClientWins, DB becomes 0, but User A already sold 5! Actually User B sold 5, but DB said 5 left. Data integrity fails. We want **StoreWins** (Force User B to refresh and see 5 items left).
*   **ClientWins:** Updating a "LastViewed" timestamp. It doesn't matter who is right, just save the latest time.

---

### 5. Security & Web API

#### Q9: Difference between `Authentication` and `Authorization`.
**Explanation:**
*   **Authentication (AuthN):** "Who are you?" Verifying identity (Username/Password, Token, Biometrics). It happens first.
*   **Authorization (AuthZ):** "What can you do?" Verifying permissions (Roles, Policies). It happens after AuthN.

**Real-Time Example:**
*   **Authentication:** You enter your credentials at the office lobby. The guard checks your ID badge.
*   **Authorization:** You try to enter the Server Room. The guard checks if your badge has "IT Admin" access. If you are just "Sales", you are denied (403 Forbidden).

#### Q10: Difference between `JWT` (JSON Web Token) and `Cookie` Authentication.
**Explanation:**
*   **Cookie:** Stored in the browser. Sent automatically with every request. Vulnerable to CSRF (Cross-Site Request Forgery). Works well with traditional MVC (Razor) apps.
*   **JWT:** Stored in LocalStorage or Memory. Sent manually in the `Authorization` header. Stateless (Server doesn't store session). Scalable for Microservices. Immune to CSRF.

**Real-Time Example:**
*   **Cookie:** An internal HR Portal (MVC). Employees use a browser. You want the session to stay alive for hours.
*   **JWT:** A Single Page Application (React/Angular) calling a Mobile App API. You don't want the server to manage session state for millions of mobile users. Send a token, verify signature, allow access.

---

### 6. Architecture & Design Principles

#### Q11: Difference between `Tight Coupling` and `Loose Coupling`.
**Explanation:**
*   **Tight Coupling:** Components are highly dependent on each other. Changing one requires changing the other. Hard to test and maintain.
*   **Loose Coupling:** Components have little or no knowledge of each other. Interaction happens through abstractions (Interfaces). Easy to test and swap implementations.

**Real-Time Example:**
*   **Tight Coupling:** A `NotificationService` class creates a `new SmtpClient()` inside its constructor. If you want to switch to SendGrid, you must rewrite the NotificationService class.
*   **Loose Coupling:** `NotificationService` takes `IEmailClient` in the constructor. You can inject `SmtpClient`, `SendGridClient`, or a `MockClient` for unit testing without changing the service code.

#### Q12: Difference between `Vertical Slice` and `Layered` Architecture.
**Explanation:**
*   **Layered:** Organized by technical role (UI Layer -> Business Layer -> Data Layer). Code is grouped by "what it is" (Controllers folder, Services folder). Change a feature, touch multiple layers.
*   **Vertical Slice:** Organized by Feature (Feature A folder, Feature B folder). Each folder contains its own Controller, Service, DTO, and DB logic. Code is grouped by "what it does".

**Real-Time Example:**
*   **Layered:** A traditional enterprise ERP. You have a strict rule that the UI must not know about the Database. You hire UI devs for the top layer and SQL devs for the bottom.
*   **Vertical Slice:** A microservice or modern API. You are building a "CreateOrder" feature. You put everything related to that one endpoint in one file/folder. It is easier to understand and delete the feature later.

<!-- examples:start -->
## More examples & practice

The note explains these pairs in words, often with only a tiny snippet or none. These examples cover pattern matching vs `as`, thread-safe counters, Sleep vs Delay under load, optimistic concurrency in EF Core, Add vs Attach, and loose coupling with a vertical slice.

### Example 1 — `is` vs `as` vs a cast, and why pattern matching wins
The note shows `is string str2`. Real code uses patterns to branch on type and properties in one place.
```csharp
Console.WriteLine(Describe(new Card("4111111111111111", 5000m)));
Console.WriteLine(Describe(new Card("5500000000002222", 500m)));
Console.WriteLine(Describe(new PayPal("a@x.com")));
Console.WriteLine(Describe(null));
Console.WriteLine(Describe(5));

static string Describe(object? payment) => payment switch
{
    Card { Limit: > 1000 } c => $"Premium card ending {c.Number[^4..]}",
    Card c                   => $"Card ending {c.Number[^4..]}",
    PayPal(var email)        => $"PayPal {email}",
    null                     => "nothing",
    _                        => "unknown"
};

// The three ways to convert
object o = 42;
string? viaAs = o as string;                           // null, no exception
Console.WriteLine(viaAs is null);
try { var viaCast = (string)o; }                       // throws
catch (InvalidCastException e) { Console.WriteLine(e.Message); }
int? n = o as int?;                                    // 'as' with a value type needs a nullable type
Console.WriteLine(n);

abstract record Payment;
record Card(string Number, decimal Limit) : Payment;
record PayPal(string Email) : Payment;
```
```text
Premium card ending 1111
Card ending 2222
PayPal a@x.com
nothing
unknown
True
Unable to cast object of type 'System.Int32' to type 'System.String'.
42
```
**Why it matters:** Use `is` with a pattern when you need the converted variable. Use a plain cast when a wrong type is a programming bug and you want the exception. `as` followed by a null check is the older way of writing the same thing.

### Example 2 — Concurrent counting: AddOrUpdate vs a read-modify-write race
Using `ConcurrentDictionary` does not make your own read-then-write steps atomic. This program shows the correct and the wrong way.
```csharp
using System.Collections.Concurrent;

var safe = new ConcurrentDictionary<string, int>();
Parallel.For(0, 100_000, _ => safe.AddOrUpdate("hits", 1, (_, old) => old + 1));
Console.WriteLine($"AddOrUpdate:      {safe["hits"]}");

var racy = new ConcurrentDictionary<string, int>();
racy["hits"] = 0;
Parallel.For(0, 100_000, _ => racy["hits"] = racy["hits"] + 1);    // two separate operations
Console.WriteLine($"read then write:  {racy["hits"]}");
```
```text
AddOrUpdate:      100000
read then write:  61874
```
The second number differs on each run because two threads can read the same old value and both write old + 1, so one update is lost. A plain `Dictionary<,>` under the same load can throw `InvalidOperationException` or even corrupt itself and loop forever.

> [!WARNING]
> The update delegate passed to `AddOrUpdate` or `GetOrAdd` can run more than once under contention. Keep it free of side effects (no database writes, no logging that must happen once).

### Example 3 — Thread.Sleep vs Task.Delay under load, and a polling service
The note says Sleep wastes a thread. This experiment shows how much, and then the right way to poll.
```csharp
using System.Diagnostics;

static async Task Run(string label, Func<Task> work)
{
    var sw = Stopwatch.StartNew();
    await Task.WhenAll(Enumerable.Range(0, 100).Select(_ => Task.Run(work)));
    Console.WriteLine($"{label}: {sw.Elapsed.TotalSeconds:F1} s");
}

await Run("Task.Delay  ", async () => await Task.Delay(1000));
await Run("Thread.Sleep", () => { Thread.Sleep(1000); return Task.CompletedTask; });
```
```text
Task.Delay  : 1.0 s
Thread.Sleep: 9.4 s
```
The second time depends on your CPU count. Each sleeping task holds a pool thread, and the pool adds new threads slowly, so the work queues up (thread pool starvation). In a web app this shows up as requests that suddenly become slow.

For a repeating job, use `PeriodicTimer` in a hosted service:
```csharp
public sealed class OrderPoller(IServiceScopeFactory scopes, ILogger<OrderPoller> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(5));
        while (await timer.WaitForNextTickAsync(stoppingToken))       // no thread is held while waiting
        {
            using var scope = scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDb>();
            var pending = await db.Orders.CountAsync(stoppingToken);
            log.LogInformation("Pending orders: {Count}", pending);
        }
    }
}

// Program.cs
builder.Services.AddHostedService<OrderPoller>();
```
**Why it matters:** `PeriodicTimer` also keeps a steady 5-second rhythm, while `await Task.Delay(5000)` in a loop drifts by the time the work takes.

### Example 4 — Optimistic concurrency with a row version: StoreWins vs ClientWins
The note describes the two policies. This is the code. `Product.RowVersion` is a SQL Server `rowversion` column that changes on every update.
```csharp
public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public int Stock { get; set; }
    [Timestamp] public byte[] RowVersion { get; set; } = [];
}

app.MapPost("/products/{id:int}/sell/{qty:int}", async (int id, int qty, AppDb db) =>
{
    var product = await db.Products.FindAsync(id);
    if (product is null) return Results.NotFound();

    product.Stock -= qty;
    try
    {
        await db.SaveChangesAsync();
        return Results.Ok(new { product.Stock });
    }
    catch (DbUpdateConcurrencyException ex)
    {
        // StoreWins: someone else changed the row first. Discard our change and tell the client.
        var entry = ex.Entries.Single();
        await entry.ReloadAsync();
        return Results.Conflict(new { message = "Stock changed, please retry", currentStock = ((Product)entry.Entity).Stock });
    }
});

// ClientWins variant (use rarely): accept the database values as the baseline, then save again
//   var dbValues = await entry.GetDatabaseValuesAsync();
//   entry.OriginalValues.SetValues(dbValues!);
//   await db.SaveChangesAsync();
```
```sql
-- What EF sends: the WHERE clause includes the version we originally read
UPDATE [Products] SET [Stock] = @p0
OUTPUT INSERTED.[RowVersion]
WHERE [Id] = @p1 AND [RowVersion] = @p2;
-- 0 rows affected => DbUpdateConcurrencyException
```
| Step | User A | User B | DB stock |
|---|---|---|---|
| 1 | reads 10 | reads 10 | 10 |
| 2 | sells 5, saves | | 5 |
| 3 | | sells 5, saves | 409 Conflict, stock stays 5 |

**Why it matters:** Without the version check, step 3 would write 5 over 5 and the stock would look correct while a sale was silently lost in the logic of user B's screen.

### Example 5 — Add vs Attach vs Update: the SQL each one produces
Tables `Customers(CustomerId, Name, City)` and `Orders(OrderId, CustomerId, OrderDate, Amount)`.
```csharp
// 1. Simplest and best: use the foreign key value, no Attach needed
var order = new Order { CustomerId = 5, OrderDate = DateTime.UtcNow, Amount = 900m };
db.Orders.Add(order);
await db.SaveChangesAsync();

// 2. Attach a stub that you know exists
var customer = new Customer { CustomerId = 5 };
db.Customers.Attach(customer);
Console.WriteLine(db.Entry(customer).State);                       // Unchanged

customer.City = "Pune";                                             // tracked from now on
Console.WriteLine(db.Entry(customer).Property(c => c.City).IsModified);
await db.SaveChangesAsync();

// 3. Update on a detached object marks ALL columns as modified
var fromClient = new Customer { CustomerId = 5, Name = "Ana", City = "Pune" };
db.Customers.Update(fromClient);
await db.SaveChangesAsync();
```
```text
Unchanged
True
```
```sql
INSERT INTO [Orders] ([Amount], [CustomerId], [OrderDate]) VALUES (@p0, @p1, @p2);

UPDATE [Customers] SET [City] = @p0 WHERE [CustomerId] = @p1;            -- only the changed column

UPDATE [Customers] SET [City] = @p0, [Name] = @p1 WHERE [CustomerId] = @p2;   -- Update(): every column
```
> [!WARNING]
> `db.Customers.Add(new Customer { CustomerId = 5, ... })` for an existing customer tries to INSERT again and fails with a primary key or identity error. `Add` means "new row".

### Example 6 — Loose coupling you can test, and a vertical slice
Tight coupling first, then the same service with an interface, and a fake that makes testing trivial.
```csharp
// Tight: cannot be tested without a real SMTP server, cannot switch provider
public class TightNotificationService
{
    private readonly SmtpClient _smtp = new("smtp.example.com");
    public void Notify(string to) => _smtp.Send("noreply@x.com", to, "Hi", "Welcome");
}

// Loose: depends on an abstraction supplied from outside
public interface IEmailClient { Task SendAsync(string to, string subject, string body); }

public class NotificationService(IEmailClient email)
{
    public Task NotifyAsync(string to) => email.SendAsync(to, "Hi", "Welcome");
}

public class FakeEmailClient : IEmailClient
{
    public List<string> Sent { get; } = new();
    public Task SendAsync(string to, string subject, string body) { Sent.Add(to); return Task.CompletedTask; }
}

[Fact]
public async Task Notify_sends_to_the_given_address()
{
    var fake = new FakeEmailClient();
    await new NotificationService(fake).NotifyAsync("bob@x.com");
    Assert.Equal(["bob@x.com"], fake.Sent);
}
```
A vertical slice keeps everything for one feature in one place:
```text
Features/
  Orders/
    CreateOrder.cs      <- request, response, validation, endpoint and handler
    GetOrder.cs
  Customers/
    RegisterCustomer.cs
```
```csharp
// Features/Orders/CreateOrder.cs
public static class CreateOrder
{
    public record Request(int CustomerId, decimal Amount);
    public record Response(int OrderId);

    public static void Map(IEndpointRouteBuilder app) => app.MapPost("/orders", Handle);

    private static async Task<IResult> Handle(Request req, AppDb db)
    {
        if (req.Amount <= 0) return Results.BadRequest("Amount must be positive");
        var order = new Order { CustomerId = req.CustomerId, Amount = req.Amount, OrderDate = DateTime.UtcNow };
        db.Orders.Add(order);
        await db.SaveChangesAsync();
        return Results.Created($"/orders/{order.OrderId}", new Response(order.OrderId));
    }
}

// Program.cs
CreateOrder.Map(app);
```
**Why it matters:** To add or delete the feature you touch one file, instead of one file in each of Controllers, Services, Repositories and Models.

### Practice
1. Rewrite `if (o is Card) { var c = (Card)o; ... }` in one line using a pattern.
   **Answer:** `if (o is Card c) { ... }`. The type test and cast happen together, and `c` is only usable where the test is true.
2. A single instance of your app must run per machine. Which primitive, and what is the key detail?
   **Answer:** A named `Mutex`, for example `new Mutex(true, "Global\\MyApp", out bool createdNew)`. If `createdNew` is false another instance owns it. `lock` cannot work here because it only covers one process.
3. Which status code should the API return on a `DbUpdateConcurrencyException`, and what should the client do?
   **Answer:** 409 Conflict (or 412 Precondition Failed when using ETags). The client should reload the latest data and ask the user to retry.
<!-- examples:end -->
