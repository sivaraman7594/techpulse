<!-- part: Interview Q&A — Differences Series -->
# .NET Differences Interview Set 3 — Modern C#, Async Performance & EF Core
> From your notes · differences · updated 10 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Nine difference questions on modern C#, async, Span/Memory, generic variance, EF tracking, testing and architecture. Key idea: choose the construct that avoids hidden cost (copies, allocations, tracking, crashes).

```mermaid
flowchart LR
    A["Set 3"] --> B["Modern C#"]
    A --> C["Async and perf"]
    A --> D["Generics"]
    A --> E["EF Core"]
    A --> F["Architecture"]
    B --> B1["record vs class"]
    B --> B2["ref out in"]
    C --> C1["async void vs async Task"]
    C --> C2["Span vs Memory"]
    D --> D1["Covariance vs Contravariance"]
    E --> E1["Tracking vs NoTracking"]
    F --> F1["Mock vs Stub"]
    F --> F2["Repository vs CQRS"]
    F --> F3["System.Text.Json vs Newtonsoft"]
```

### Key points
- **record vs class**: record gives value equality, with-expressions and generated ToString; class uses reference equality.
- **ref / out / in**: ref reads and writes, out must be assigned, in is read-only by reference.
- **async void**: only for event handlers; exceptions escape and can crash the process.
- **Span vs Memory**: Span is stack-only; Memory can live on the heap and cross await.
- **Covariance (out)**: output-only, lets IEnumerable of string act as IEnumerable of object.
- **Contravariance (in)**: input-only, lets IComparer of object compare strings.
- **AsNoTracking**: skips snapshots; use it for read-only queries.
- **Mock vs Stub**: stub supplies canned data; mock verifies calls happened.
- **Repository vs CQRS**: per-entity data abstraction vs separate read and write models.
- **System.Text.Json**: faster and built in; Newtonsoft is more flexible for messy legacy JSON.

### Quick example
```csharp
public record UserRecord(string Name);
var r1 = new UserRecord("John");
var r2 = new UserRecord("John");
Console.WriteLine(r1 == r2);        // True (value equality)
var r3 = r1 with { Name = "Doe" };  // non-destructive copy

var dtos = _context.Users.AsNoTracking().Where(u => u.IsActive).ToList();
```

> [!TIP]
> Never return async void from a normal method; say it is reserved for event handlers because the caller cannot await or catch its exception.
<!-- visual:end -->

Here is the next set of advanced-level "Difference" questions, focusing on modern C# features, high-performance memory management, asynchronous patterns, and architectural decisions.

---

### 1. Modern C# Features (C# 9, 10, 11+)

#### Q1: Difference between `record` and `class`.
**Explanation:**
*   **class:** Reference type. Supports inheritance. By default, it uses **reference equality** (two variables are equal only if they point to the same memory address). It is mutable by default.
*   **record:** Reference type (usually). Designed for immutability. It uses **value equality** (two variables are equal if they have the same data). It synthesizes `Equals`, `GetHashCode`, and `ToString` automatically. It supports **non-destructive mutation** (`with` keyword).

**Real-Time Example:**
*   **class:** A `User` entity in a database. You load it, change properties (e.g., `LastName`), and save it. It has a unique ID (Identity). You care about the specific instance.
*   **record:** A Data Transfer Object (DTO) or a "Event" in a CQRS system (e.g., `UserCreated`). Once the event happens, the data shouldn't change. You want to compare two events to see if they contain the same payload easily.

**Code:**
```csharp
// Class -> Reference Equality
public class UserClass { public string Name { get; set; } }
var u1 = new UserClass { Name = "John" };
var u2 = new UserClass { Name = "John" };
Console.WriteLine(u1 == u2); // False (Different references)

// Record -> Value Equality
public record UserRecord(string Name);
var r1 = new UserRecord("John");
var r2 = new UserRecord("John");
Console.WriteLine(r1 == r2); // True (Same data)

// Non-destructive mutation
var r3 = r1 with { Name = "Doe" }; // Creates a copy with changed Name
```

#### Q2: Difference between `ref` and `out` (and `in`).
**Explanation:**
*   **ref:** The variable **must be initialized** before passing. The method can read and write. Data flows both ways.
*   **out:** The variable **does not need to be initialized**. The method **must assign a value** before returning. Data flows out only.
*   **in:** The variable **must be initialized**. The method **cannot modify** it (Read-only reference). Used to pass large structs without copying overhead.

**Real-Time Example:**
*   **ref:** Swapping two numbers. You have existing values and want to swap them inside the method.
*   **out:** `int.TryParse`. You don't have a valid integer initially. The method tries to parse; if successful, it outputs the integer.
*   **in:** Passing a large `Matrix` struct (100MB) to a rendering function. You don't want to copy the 100MB struct to the stack; you pass it by reference read-only to prevent memory overhead and accidental modification.

**Code:**
```csharp
public void Process(ref int a, out int b, in int c)
{
    // a can be read/written
    a = a + 1; 
    
    // b must be assigned before return
    b = 100; 
    
    // c is read-only
    // c = 0; // Compiler Error
    
    // 'in' allows passing large structs efficiently without copying
}
```

---

### 2. Advanced Async & Performance

#### Q3: Difference between `async void` and `async Task`.
**Explanation:**
*   **async Task:** The standard for asynchronous methods. It returns a task that the caller can `await`. Exceptions are captured by the Task and can be handled by the caller.
*   **async void:** Used **only** for event handlers (e.g., Button_Click). It returns nothing, so the caller cannot `await` it. Crucially, **exceptions thrown inside an async void method crash the application** (or are swallowed by the synchronization context) because there is no Task wrapper to catch them.

**Real-Time Example:**
*   **async Task:** An API Controller Action `public async Task<IActionResult> GetUser()`. The framework awaits this.
*   **async void:** A WPF/WinForms button click event `private async void Button_Click(...)`. You cannot await a button click event handler.

**Code:**
```csharp
// Correct: API Endpoint
public async Task<IActionResult> Save()
{
    await _service.SaveAsync();
    return Ok();
}

// Danger: Fire-and-Forget
public async void LogError()
{
    throw new Exception("Error"); // This CRASHES the process! Unobserved exception.
}
```

#### Q4: Difference between `Span` and `Memory`.
**Explanation:**
*   **Span:** A stack-only struct. It provides a "view" over existing memory (array, stackalloc, unmanaged). It is extremely fast and allocation-free. Cannot be stored in classes or used in async methods (it must stay on the stack).
*   **Memory:** A heap-safe wrapper. It can be stored in classes, passed to async methods, and stored in fields. It slices arrays without allocating new ones.

**Real-Time Example:**
*   **Span:** Parsing a large HTTP request string. You use `Span` to slice segments (headers, body) to check values. It creates zero garbage (allocations).
*   **Memory:** You need to pass a buffer to a background thread for async processing. You cannot use `Span` (async limitations), so you use `Memory`.

**Code:**
```csharp
// Span - Stack only, super fast
var buffer = new byte[1000];
var span = buffer.AsSpan();
var slice = span.Slice(0, 10); // No allocation

// Memory - Heap safe, async friendly
Memory<byte> memory = buffer.AsMemory();
await ProcessAsync(memory); // Allowed
```

---

### 3. Generics & Collections Advanced

#### Q5: Difference between `Covariance` and `Contravariance` in Generics.
**Explanation:**
This applies to interfaces with generic type parameters (`out` and `in` keywords).
*   **Covariance (`out`):** Allows you to use a more derived type than originally specified. Enables output flexibility. Example: `IEnumerable<out T>`. You can assign `List<string>` to `IEnumerable<object>`.
*   **Contravariance (`in`):** Allows you to use a more generic (less derived) type. Enables input flexibility. Example: `IComparer<in T>`. You can pass an `IComparer<object>` to compare `string` objects.

**Real-Time Example:**
*   **Covariance:** You have a method returning `IEnumerable<Dog>`. The caller expects `IEnumerable<Animal>`. This works because a Dog IS an Animal.
*   **Contravariance:** You have a method that compares two objects (`IComparer<Animal>`). You can use this logic to compare two `Dogs` because a Dog is an Animal, and the comparer works on the base type.

**Code:**
```csharp
// Covariance (out)
IEnumerable<string> strings = new List<string> { "a", "b" };
IEnumerable<object> objects = strings; // Allowed! Implicit conversion.

// Contravariance (in)
public interface IProcessor<in T> { void Process(T item); }
public class AnimalProcessor : IProcessor<Animal> { ... }

IProcessor<Dog> dogProcessor = new AnimalProcessor(); // Allowed!
// We can process a Dog using Animal logic because Dog inherits Animal.
```

---

### 4. Entity Framework Core Deep Dive

#### Q6: Difference between `Tracking` vs `No-Tracking`.
**Explanation:**
*   **Tracking (Default):** EF Core loads the entity and keeps a snapshot of its original values in the `ChangeTracker`. When `SaveChanges()` is called, it compares the current vs. original values to generate SQL UPDATE statements.
*   **No-Tracking (`AsNoTracking`):** EF Core loads the entity as a "detached" object. It creates no snapshot. It is **significantly faster** and uses less memory. Read-Only.

**Real-Time Example:**
*   **Tracking:** A "Edit Profile" page. You load the user, modify properties in the form, and post back. EF detects changes automatically.
*   **No-Tracking:** A "Reporting" page or API GET endpoint that displays a list of 10,000 records. You will never edit these. Using `AsNoTracking()` improves performance by ~30-40%.

**Code:**
```csharp
// Tracking (Default) - For Updates
var user = _context.Users.First(u => u.Id == 1);
user.Name = "New Name"; // ChangeTracker marks this as Modified
_context.SaveChanges(); // Updates DB

// No Tracking - For Reads
var dtos = _context.Users
    .AsNoTracking() // Snapshot not created
    .Where(u => u.IsActive)
    .ToList();
```

---

### 5. Architecture & Testing

#### Q7: Difference between `Mock` and `Stub`.
**Explanation:**
*   **Stub:** A "dummy" object that provides canned answers to calls made during the test. It is used to make the system run. It doesn't verify interactions.
*   **Mock:** A smarter object that verifies that specific interactions happened (e.g., "Was this method called?", "Was it called with these parameters?"). It is used for Behavior Verification.

**Real-Time Example:**
*   **Stub:** Testing an `InvoiceService`. It needs to send an email. You create a `FakeEmailSender` that does nothing or just writes to Console. You don't care *if* it sent; you just want the code to run without crashing.
*   **Mock:** Testing that when an Order fails, a "LogError" method is called exactly once. You use a Mocking framework (Moq) to Assert: `mockLogger.Verify(x => x.LogError(It.IsAny<string>()), Times.Once())`.

**Code (using Moq):**
```csharp
// Stub setup (Just returns a value)
var stubRepo = new Mock<IUserRepo>();
stubRepo.Setup(x => x.Get(1)).Returns(new User()); 

// Mock setup (Verifies behavior)
var mockEmail = new Mock<IEmailService>();
// ... run code ...
mockEmail.Verify(x => x.Send(It.IsAny<string>()), Times.Once);
```

#### Q8: Difference between `Repository Pattern` and `CQRS`.
**Explanation:**
*   **Repository Pattern:** An abstraction layer between the Business Logic and Data Mapping layer. It hides the complexity of EF/SQL. It typically focuses on CRUD (Create, Read, Update, Delete) for a single entity. Great for Domain-Driven Design (DDD).
*   **CQRS (Command Query Responsibility Segregation):** Separates the "Read" model from the "Write" model.
    *   **Command:** Changes state (Create, Update). Should not return data.
    *   **Query:** Reads data. Should not change state.
    *   Often uses separate databases (Write DB optimized for transactions, Read DB optimized for queries/views).

**Real-Time Example:**
*   **Repository:** A standard admin dashboard. You need to Add/Edit/Delete Products. You use `ProductRepository.Insert()`.
*   **CQRS:** A high-traffic e-commerce site.
    *   *Query Side:* Searching products uses a denormalized table or ElasticSearch for speed.
    *   *Command Side:* Placing an order writes to a normalized SQL DB and triggers events.
    *   The code to read is completely different from the code to write.

#### Q9: Difference between `System.Text.Json` and `Newtonsoft.Json`.
**Explanation:**
*   **Newtonsoft (Json.NET):** The legacy standard. Very feature-rich, flexible, handles complex edge cases, but slower. It is a separate NuGet dependency.
*   **System.Text.Json:** Microsoft's built-in library for .NET Core 3.1+. It is **significantly faster** (uses `Span` internally) and uses less memory. It is stricter (escapes HTML characters by default) and lacks some advanced features of Newtonsoft (like reference loop handling by default).

**Real-Time Example:**
*   **Newtonsoft:** You are migrating a legacy .NET 4.8 app to Core. The JSON structures are messy and have circular references. Newtonsoft handles this easily with configuration settings.
*   **System.Text.Json:** Building a new high-performance Microservice. You want maximum throughput. You use `System.Text.Json` and strict POCO classes.

**Code:**
```csharp
// Newtonsoft
string json = JsonConvert.SerializeObject(obj); // Flexible, slower

// System.Text.Json (Built-in)
string json = JsonSerializer.Serialize(obj); // Fast, strict
```

<!-- examples:start -->
## More examples & practice

The note defines each pair with a short snippet, and several have none (Span vs Memory, variance, tracking, mock vs stub, JSON libraries). These examples run them: records beyond the basics, Span and Memory, variance, EF change tracking, a Moq test, and System.Text.Json settings.

### Example 1 — Records: ToString, deconstruction, with, and inheritance equality
The note shows `==` and `with`. Records also generate `ToString`, `Deconstruct`, and treat the runtime type as part of equality.
```csharp
var p = new Person("Ana", "Lopez", 30);
Console.WriteLine(p);                         // generated ToString
var (first, _, age) = p;                      // generated Deconstruct
Console.WriteLine($"{first} is {age}");

var older = p with { Age = 31 };              // copy with one change
Console.WriteLine(p == older);
// p.Age = 5;                                 // compile error: init-only property

Person a = new Employee("Ana", "Lopez", 30, "IT");
Person b = new Person("Ana", "Lopez", 30);
Console.WriteLine(a == b);                    // same fields, but different runtime type

var m1 = new Money(10m, "EUR");
var m2 = new Money(10m, "EUR");
Console.WriteLine(m1 == m2);

record Person(string First, string Last, int Age);
record Employee(string First, string Last, int Age, string Dept) : Person(First, Last, Age);
readonly record struct Money(decimal Amount, string Currency);   // value type with value equality
```
```text
Person { First = Ana, Last = Lopez, Age = 30 }
Ana is 30
False
False
True
```
**Why it matters:** The `a == b` result is a classic trap. Records compare their runtime type as well as their data. Use `record struct` for small value-like types so you avoid heap allocations.

### Example 2 — Span parses without allocating, Memory crosses an await
The note says Span is stack-only. Here is the benefit and the limit, side by side.
```csharp
using System.Globalization;

static (int Id, decimal Price) ParseLine(ReadOnlySpan<char> line)
{
    int comma = line.IndexOf(',');
    int id = int.Parse(line[..comma]);                        // slice: no new string
    decimal price = decimal.Parse(line[(comma + 1)..], NumberStyles.Number, CultureInfo.InvariantCulture);
    return (id, price);
}

var (id, price) = ParseLine("42,19.99");                      // string converts implicitly
Console.WriteLine($"{id} costs {price}");

// A Span cannot be used in an async method. Memory<T> can.
static async Task<int> CountBytesAsync(Stream stream, Memory<byte> buffer)
{
    int total = 0, read;
    while ((read = await stream.ReadAsync(buffer)) > 0)       // ReadAsync accepts Memory<byte>
        total += read;
    return total;
}

using var data = new MemoryStream(new byte[5000]);
Console.WriteLine($"bytes: {await CountBytesAsync(data, new byte[1024])}");
```
```text
42 costs 19.99
bytes: 5000
```
With `Span<byte>` as the parameter of `CountBytesAsync` the compiler stops you: `CS4012: Parameters or locals of type 'Span<byte>' cannot be declared in async methods`.

**Why it matters:** `line.Split(',')` would allocate an array and two strings for every line. For a file with millions of lines the Span version creates no garbage at all.

### Example 3 — Covariance and contravariance, and why arrays are different
The note gives the rules. This shows what compiles, what does not, and the one place where the language lets you down.
```csharp
// Covariance: out T, read-only use
IEnumerable<string> names = new List<string> { "Ann", "Bob" };
IEnumerable<object> objs = names;                     // OK

// List<T> is invariant because it can also write
// List<object> bad = new List<string>();             // compile error CS0029
// IList<object> bad2 = new List<string>();           // compile error

// Contravariance: in T, write-only use
Action<object> printAny = o => Console.WriteLine($"got {o}");
Action<string> printString = printAny;                // OK: anything that handles object can handle string
printString("hello");

// Your own interfaces
public interface IReader<out T> { T Read(); }
public interface IWriter<in T> { void Write(T value); }

// Arrays are covariant too, but unsafely checked at runtime
object[] arr = new string[2];
try { arr[0] = 42; }
catch (ArrayTypeMismatchException e) { Console.WriteLine(e.Message); }
```
```text
got hello
Attempted to access an element as a type incompatible with the array.
```
> [!WARNING]
> Array covariance is a historical mistake that moves the error from compile time to run time. Prefer `IEnumerable<T>` or `IReadOnlyList<T>`, which are covariant and safe.

### Example 4 — EF Core tracking: states, identity and what gets saved
The note says tracking keeps a snapshot. These checks make that visible. Table `Users(Id, Name, IsActive)`.
```csharp
// Tracking query
var tracked1 = await db.Users.FirstAsync(u => u.Id == 1);
var tracked2 = await db.Users.FirstAsync(u => u.Id == 1);
Console.WriteLine(ReferenceEquals(tracked1, tracked2));          // same instance (identity resolution)

tracked1.Name = "New name";
Console.WriteLine(db.Entry(tracked1).State);                      // change detected by snapshot
await db.SaveChangesAsync();

// No-tracking query
var copy1 = await db.Users.AsNoTracking().FirstAsync(u => u.Id == 1);
var copy2 = await db.Users.AsNoTracking().FirstAsync(u => u.Id == 1);
Console.WriteLine(ReferenceEquals(copy1, copy2));                // two separate objects
Console.WriteLine(db.Entry(copy1).State);

copy1.Name = "Lost change";
await db.SaveChangesAsync();                                      // nothing happens: not tracked

// Bulk update with no entities loaded at all (EF Core 7+)
await db.Users.Where(u => !u.IsActive)
              .ExecuteUpdateAsync(s => s.SetProperty(u => u.Name, "Archived"));
```
```text
True
Modified
False
Detached
```
```sql
-- SaveChanges after tracked1.Name changed: only the changed column
UPDATE [Users] SET [Name] = @p0 WHERE [Id] = @p1;

-- ExecuteUpdateAsync: one statement, no SELECT first
UPDATE [u] SET [u].[Name] = N'Archived'
FROM [Users] AS [u]
WHERE [u].[IsActive] = CAST(0 AS bit)
```
**Why it matters:** Use `AsNoTracking()` for reads you will not save. If you do need to update a detached object, call `db.Users.Update(copy1)`, but know that it writes every column.

### Example 5 — Stub and mock in one xUnit test class
The note describes the difference. In this test the repository is a stub (it only supplies data), and the email service is a mock (the test checks it was called).
```csharp
public record User(int Id, string Name, string Email);
public interface IUserRepo { User? Get(int id); }
public interface IEmailService { void Send(string to, string body); }

public class WelcomeService(IUserRepo repo, IEmailService email)
{
    public bool Welcome(int userId)
    {
        var user = repo.Get(userId);
        if (user is null) return false;
        email.Send(user.Email, $"Welcome {user.Name}!");
        return true;
    }
}

public class WelcomeServiceTests
{
    [Fact]
    public void Existing_user_gets_exactly_one_email()
    {
        var repo = new Mock<IUserRepo>();                                   // stub: canned data
        repo.Setup(r => r.Get(1)).Returns(new User(1, "Ana", "ana@x.com"));
        var email = new Mock<IEmailService>();                              // mock: verify behaviour

        var ok = new WelcomeService(repo.Object, email.Object).Welcome(1);

        Assert.True(ok);
        email.Verify(e => e.Send("ana@x.com", "Welcome Ana!"), Times.Once);
    }

    [Fact]
    public void Unknown_user_sends_nothing()
    {
        var repo = new Mock<IUserRepo>();
        repo.Setup(r => r.Get(It.IsAny<int>())).Returns((User?)null);
        var email = new Mock<IEmailService>();

        var ok = new WelcomeService(repo.Object, email.Object).Welcome(99);

        Assert.False(ok);
        email.Verify(e => e.Send(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
    }
}
```
```text
Passed!  - Failed: 0, Passed: 2, Skipped: 0, Total: 2
```
**Why it matters:** The test fails if the service forgets the email or sends two. Do not verify every call on every mock, because tests that check internal details break whenever you refactor.

### Example 6 — System.Text.Json: cycles, naming and case-insensitive reading
These are the three differences from Newtonsoft that people hit first, with their settings.
```csharp
using System.Text.Json;
using System.Text.Json.Serialization;

var root = new Node { Name = "root" };
var child = new Node { Name = "child", Parent = root };
root.Children.Add(child);

try { JsonSerializer.Serialize(root); }
catch (JsonException e) { Console.WriteLine(e.Message.Split('.')[0]); }

var options = new JsonSerializerOptions
{
    ReferenceHandler = ReferenceHandler.IgnoreCycles,
    PropertyNamingPolicy = JsonNamingPolicy.CamelCase
};
Console.WriteLine(JsonSerializer.Serialize(root, options));

// Web defaults: camelCase and case-insensitive property names when reading
var dto = JsonSerializer.Deserialize<Dto>("""{"NAME":"Zoe"}""", new JsonSerializerOptions(JsonSerializerDefaults.Web));
Console.WriteLine(dto!.Name);

public class Node
{
    public string Name { get; set; } = "";
    public Node? Parent { get; set; }
    public List<Node> Children { get; set; } = new();
}
public record Dto(string Name);
```
```text
A possible object cycle was detected
{"name":"root","parent":null,"children":[{"name":"child","parent":null,"children":[]}]}
Zoe
```
In an ASP.NET Core app, set the same options once:
```csharp
builder.Services.ConfigureHttpJsonOptions(o =>               // minimal APIs
    o.SerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles);

builder.Services.AddControllers().AddJsonOptions(o =>         // controllers
    o.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles);
```
> [!TIP]
> The Newtonsoft equivalent of cycle handling is `ReferenceLoopHandling.Ignore` in `JsonSerializerSettings`. Better still, return DTOs without back-references so the cycle never exists.

### Practice
1. Why does `new Person("A","B",1) == new Employee("A","B",1,"IT")` return `false`?
   **Answer:** Record equality also compares the runtime type (`EqualityContract`), and `Person` and `Employee` are different types, even though the shared fields match.
2. Which of these compile: `IEnumerable<object> a = new List<string>();`, `IList<object> b = new List<string>();`, `Action<string> c = (Action<object>)(o => { });`?
   **Answer:** The first and third compile (covariance on `IEnumerable<out T>` and contravariance on `Action<in T>`). The second does not, because `IList<T>` is invariant.
3. You update a user loaded with `AsNoTracking()` and `SaveChanges` does nothing. Give two fixes.
   **Answer:** Load the entity with tracking for the update, or call `db.Users.Update(entity)` (or `db.Entry(entity).State = EntityState.Modified`) before `SaveChangesAsync`. For one-column changes, `ExecuteUpdateAsync` is simpler.
<!-- examples:end -->
