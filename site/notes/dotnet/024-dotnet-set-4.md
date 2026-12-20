<!-- part: Interview Q&A -->
# dotnet set 4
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
