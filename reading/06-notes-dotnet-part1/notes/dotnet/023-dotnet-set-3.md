<!-- part: Interview Q&A -->
# DOTNET set 3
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
