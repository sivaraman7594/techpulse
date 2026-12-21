<!-- part: Interview Q&A — Mixed Full-Stack Sets -->
# Full-Stack Interview Mix 2 — DI, Filters, React Hooks, SQL & EF Concurrency
> From your notes · Welcome! · updated 3 Feb 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Eight full-stack interview questions: DI lifetimes, MVC filters, React memoization, SQL self-join, Kestrel vs IIS, EF Core concurrency and controlled components. Key idea: match each tool to its lifetime or scope.

```mermaid
flowchart LR
    A["Interview mix 2"] --> B["ASP.NET Core"]
    A --> C["React"]
    A --> D["Data"]
    B --> B1["DI lifetimes"]
    B --> B2["Filters order"]
    B --> B3["Kestrel vs IIS"]
    C --> C1["useMemo vs useCallback"]
    C --> C2["React.memo"]
    C --> C3["Controlled inputs"]
    D --> D1["SQL self-join"]
    D --> D2["EF concurrency"]
```

```mermaid
flowchart LR
    R["Request"] --> F1["Authorization"]
    F1 --> F2["Resource"]
    F2 --> F3["Action"]
    F3 --> F4["Result"]
    F3 -.-> F5["Exception"]
```

### Key points
- **Transient/Scoped/Singleton**: new each time / per request / per app; DbContext is Scoped.
- **Filter order**: Authorization, Resource, Action, Result, with Exception filters handling failures.
- **useMemo**: caches a computed value; **useCallback** caches a function reference.
- **React.memo**: shallow-compares props and skips re-render; pair it with useCallback for handlers.
- **Self-join**: join Employee to itself on ManagerId and compare salaries.
- **Kestrel**: the cross-platform default server; IIS is a Windows reverse proxy option.
- **Optimistic concurrency**: a concurrency token (such as rowversion) makes a conflicting save throw DbUpdateConcurrencyException.
- **Controlled vs uncontrolled**: state-driven value and onChange vs DOM-owned value read through a ref.

### Quick example
```sql
-- Employees earning more than their manager
SELECT e.Name AS Employee
FROM Employee e
INNER JOIN Employee m ON e.ManagerId = m.Id
WHERE e.Salary > m.Salary;
-- Result: one row per employee above their manager's salary
```

> [!TIP]
> Mention the captive dependency rule: a Singleton must never hold a Scoped service such as DbContext.
<!-- visual:end -->

Here’s another set of **important interview-style questions and answers** covering **ASP.NET Core**, **MVC**, **React**, **SQL Server**, and related concepts (similar to what we’ve discussed before). These are commonly asked in .NET full-stack developer interviews in 2025–2026, especially for roles involving backend APIs + React frontend.

I’ve formatted them as concise Q&A pairs with explanations, code snippets where helpful, and best-practice notes.

### 1. What is the difference between `AddTransient`, `AddScoped`, and `AddSingleton` in ASP.NET Core DI?

These are the **three service lifetimes** in built-in Dependency Injection.

- **Transient** → New instance created **every time** the service is requested.  
  Use for lightweight, stateless services (e.g., calculations).  
  ```csharp
  builder.Services.AddTransient<IMailService, SmtpMailService>();
  ```

- **Scoped** → New instance created **once per HTTP request** (scope).  
  Most common for **DbContext** (EF Core) to avoid issues with concurrent requests.  
  ```csharp
  builder.Services.AddScoped<AppDbContext>();
  ```

- **Singleton** → Single instance created **once** for the entire app lifetime.  
  Use for shared state like caches, configuration, background services (must be thread-safe).  
  ```csharp
  builder.Services.AddSingleton<ICacheService, MemoryCacheService>();
  ```

**Common pitfall**: Never use Transient for DbContext → leads to many open connections.  
**Interview tip**: Explain when scoped is disposed (end of HTTP request).

### 2. What are Action Filters in ASP.NET Core MVC? Name the main types and execution order.

Action filters run **before/after** action methods (or globally).

Main types (execution order):

1. **Authorization filters** → `IAuthorizationFilter` (e.g., `[Authorize]`) — run first  
2. **Resource filters** → `IResourceFilter` (short-circuit possible)  
3. **Action filters** → `IActionFilter` (most common, before/after action execution)  
4. **Exception filters** → `IExceptionFilter` (handle uncaught exceptions)  
5. **Result filters** → `IResultFilter` (before/after action result execution)

Execution order: **Authorization → Resource → Action → Exception → Result**  
Reverse on response.

Example custom action filter:
```csharp
public class LogActionFilter : IActionFilter
{
    public void OnActionExecuting(ActionExecutingContext context)
    {
        // Before action
        Console.WriteLine("Action executing...");
    }

    public void OnActionExecuted(ActionExecutedContext context)
    {
        // After action
        Console.WriteLine("Action executed.");
    }
}
```

**Usage**: `[ServiceFilter(typeof(LogActionFilter))]` or globally in `Program.cs`.

### 3. Explain the difference between `useMemo` and `useCallback` in React. When to use each?

Both memoize to avoid unnecessary computations/re-renders, but:

- **`useMemo`** → Memoizes a **computed value** (result of expensive calculation).  
  Returns the cached value if dependencies unchanged.  
  ```jsx
  const expensiveValue = useMemo(() => {
    return heavyComputation(a, b); // runs only if a or b changes
  }, [a, b]);
  ```

- **`useCallback`** → Memoizes a **function** (returns stable function reference).  
  Prevents child components from re-rendering when function prop changes unnecessarily.  
  ```jsx
  const handleClick = useCallback(() => {
    doSomething(id);
  }, [id]); // stable unless id changes
  ```

**Key rule**:  
- Use `useMemo` for expensive derived data (e.g., filtered/sorted list).  
- Use `useCallback` mainly when passing callbacks to memoized children (`React.memo`).  
Overusing either can hurt performance (memoization has overhead).

**Common interview follow-up**: "When would `useCallback` + `React.memo` prevent a re-render?"

### 4. What is the purpose of `React.memo`? Show a scenario where it helps.

`React.memo` is a HOC that **shallowly compares props** → skips re-render if props are the same (===).

Helps in lists or deep component trees where parent re-renders often.

Example:
```jsx
const TodoItem = React.memo(({ todo, onToggle }) => {
  console.log(`Rendering ${todo.id}`);
  return (
    <li>
      {todo.text}
      <button onClick={() => onToggle(todo.id)}>Toggle</button>
    </li>
  );
});
```

Without `React.memo` → every parent render → child re-renders even if its `todo` unchanged.  
With it + `useCallback` on `onToggle` → only re-renders when `todo` actually changes.

**Note**: Only shallow compare — deep objects/arrays need `useMemo` or stable refs.

### 5. Write a SQL query to find employees who earn more than their managers (self-join).

Table: `Employee (Id, Name, Salary, ManagerId)`

```sql
SELECT e.Name AS Employee
FROM Employee e
INNER JOIN Employee m ON e.ManagerId = m.Id
WHERE e.Salary > m.Salary;
```

**Explanation**: Self-join on ManagerId. Compare employee's salary with manager's.  
**Variation**: Handle NULL managers (top boss) → add `WHERE m.Id IS NOT NULL` if needed.

### 6. What is Kestrel in ASP.NET Core? How does it differ from IIS?

**Kestrel** is the **cross-platform web server** built into ASP.NET Core (default).

- Runs on Windows/Linux/macOS  
- Lightweight, high-performance (async I/O)  
- Can be used standalone (e.g., in Docker, Linux+Nginx reverse proxy)

**IIS** (Internet Information Services) is Windows-only:

- Acts as **reverse proxy** in production (Kestrel behind IIS for process management, security)  
- Handles Windows auth, request filtering, etc.  
- Not required — many deploy Kestrel + Nginx/Apache

**2026 reality**: Most cloud/microservices use Kestrel directly or behind load balancer (Azure App Service, AWS, Kubernetes).

### 7. How does Entity Framework Core handle concurrency conflicts? Explain optimistic concurrency.

EF Core uses **optimistic concurrency** (assume no conflict, check at save).

Common ways:

1. **Concurrency Token** (rowversion / timestamp)  
   ```csharp
   modelBuilder.Entity<Product>()
       .Property(p => p.RowVersion)
       .IsRowVersion();  // byte[] auto-updated by DB
   ```

2. **Property-level token** (e.g., `Version int`)  
   ```csharp
   modelBuilder.Entity<Product>()
       .Property(p => p.Version)
       .IsConcurrencyToken();
   ```

When saving → EF adds `WHERE Version = oldValue` → if 0 rows affected → `DbUpdateConcurrencyException`.

**Handling**:
```csharp
try
{
    await _context.SaveChangesAsync();
}
catch (DbUpdateConcurrencyException ex)
{
    // Reload entity, show conflict to user, or auto-resolve
}
```

### 8. In React, what is the difference between controlled and uncontrolled components?

- **Controlled** → Form data is **handled by React state** (recommended).  
  ```jsx
  const [value, setValue] = useState('');
  <input value={value} onChange={e => setValue(e.target.value)} />
  ```

- **Uncontrolled** → DOM handles data (use `ref` to read).  
  ```jsx
  const inputRef = useRef();
  <input ref={inputRef} defaultValue="initial" />
  // Later: inputRef.current.value
  ```

**Use controlled** for most cases (validation, formatting, reset, etc.).  
Uncontrolled → simpler for file inputs, legacy integration.

Let me know if you want more questions (e.g., authentication, EF Core advanced, React performance, SQL optimization, microservices patterns) or deeper explanations on any of these! Good luck with your prep, Sivaraman! 🚀

<!-- examples:start -->
## More examples & practice

These examples turn the explanations in this set into runnable code: SQL self-joins with data, a DI captive-dependency failure, a filter-order trace, memoization that really skips renders, and a concurrency conflict returned as HTTP 409.

### Example 1 — Self-join variations with sample data
The note shows one self-join. Here is the same idea with real rows, plus a LEFT JOIN to keep the top boss and a GROUP BY on the manager. Sample `Employees` rows (only the columns used):

| EmpId | Name | ManagerId | Salary |
|---|---|---|---|
| 1 | Asha | NULL | 9000 |
| 2 | Ben | 1 | 7000 |
| 3 | Chitra | 2 | 9500 |
| 4 | Dev | 2 | 6000 |
| 5 | Esha | 1 | 8000 |

```sql
-- Employees who earn more than their manager
SELECT e.Name AS Employee, e.Salary, m.Name AS Manager, m.Salary AS ManagerSalary
FROM Employees e
INNER JOIN Employees m ON e.ManagerId = m.EmpId
WHERE e.Salary > m.Salary;

-- Everyone with their manager's name (LEFT JOIN keeps the top boss)
SELECT e.Name AS Employee, ISNULL(m.Name, N'(no manager)') AS Manager
FROM Employees e
LEFT JOIN Employees m ON e.ManagerId = m.EmpId
ORDER BY e.EmpId;

-- Managers with their number of reports and average report salary
SELECT m.Name AS Manager, COUNT(*) AS Reports, AVG(e.Salary) AS AvgReportSalary
FROM Employees e
INNER JOIN Employees m ON e.ManagerId = m.EmpId
GROUP BY m.EmpId, m.Name
ORDER BY m.EmpId;
```
First query:

| Employee | Salary | Manager | ManagerSalary |
|---|---|---|---|
| Chitra | 9500 | Ben | 7000 |

Second query:

| Employee | Manager |
|---|---|
| Asha | (no manager) |
| Ben | Asha |
| Chitra | Ben |
| Dev | Ben |
| Esha | Asha |

Third query:

| Manager | Reports | AvgReportSalary |
|---|---|---|
| Asha | 2 | 7500 |
| Ben | 2 | 7750 |

**Why it matters:** an INNER JOIN already drops the top boss (NULL manager), so the extra `IS NOT NULL` check in the note is not needed. Use LEFT JOIN when you want that row back.

### Example 2 — Captive dependency: a Singleton that needs a Scoped service
A cache registered as Singleton asks for `AppDbContext` (Scoped). With scope validation on, the app refuses to start instead of silently sharing one DbContext across all requests.
```csharp
public class ReportCache(AppDbContext db)           // BAD: Singleton holding a Scoped service
{
    public Task<int> CountAsync() => db.Reports.CountAsync();
}

builder.Services.AddDbContext<AppDbContext>(o => o.UseSqlServer(cs)); // Scoped
builder.Services.AddSingleton<ReportCache>();

// Validation is on by default in Development; turn it on explicitly for all environments
builder.Host.UseDefaultServiceProvider(o =>
{
    o.ValidateScopes = true;
    o.ValidateOnBuild = true;
});
```
```text
System.AggregateException: Some services are not able to be constructed
 ---> System.InvalidOperationException: Error while validating the service descriptor
 'ServiceType: ReportCache Lifetime: Singleton ImplementationType: ReportCache':
 Cannot consume scoped service 'AppDbContext' from singleton 'ReportCache'.
```
The fix: keep the Singleton, but create a short scope for each piece of work.
```csharp
public class ReportCache(IServiceScopeFactory scopeFactory)
{
    public async Task<int> CountAsync()
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.Reports.CountAsync();
    }
}
```
**Why it matters:** DbContext is not thread-safe. A captive DbContext inside a Singleton would be used by many requests at once and would also keep stale tracked entities forever.

### Example 3 — Filter order shown by a trace
The note lists the filter types. This one filter implements three of them and logs, so you can see the real order around one action.
```csharp
public class TraceFilter : IResourceFilter, IActionFilter, IResultFilter
{
    public void OnResourceExecuting(ResourceExecutingContext c) => Console.WriteLine("1 Resource  executing");
    public void OnActionExecuting(ActionExecutingContext c)     => Console.WriteLine("2 Action    executing");
    public void OnActionExecuted(ActionExecutedContext c)       => Console.WriteLine("4 Action    executed");
    public void OnResultExecuting(ResultExecutingContext c)     => Console.WriteLine("5 Result    executing");
    public void OnResultExecuted(ResultExecutedContext c)       => Console.WriteLine("6 Result    executed");
    public void OnResourceExecuted(ResourceExecutedContext c)   => Console.WriteLine("7 Resource  executed");
}

builder.Services.AddControllers(o => o.Filters.Add<TraceFilter>());

[ApiController, Route("api/[controller]")]
public class PingController : ControllerBase
{
    [HttpGet]
    public IActionResult Get()
    {
        Console.WriteLine("3 --- action body ---");
        return Ok("pong");
    }
}
```
```text
1 Resource  executing
2 Action    executing
3 --- action body ---
4 Action    executed
5 Result    executing
6 Result    executed
7 Resource  executed
```
A resource filter can also short-circuit: set `context.Result` in `OnResourceExecuting` and the action, action filters and result filters in between never run (a cache filter does exactly this).

> [!TIP]
> Exception filters do not run as a separate step after the action. They wrap the action and its action filters, and they only run when something throws.

**Why it matters:** the pipeline is nested like onion layers, so "before" runs outside-in and "after" runs inside-out.

### Example 4 — React.memo only helps when props stay stable
Typing in the filter box re-renders the parent on every key. With `memo` plus a stable `onToggle`, rows do not re-render, and toggling one todo re-renders only that row.
```tsx
import { memo, useCallback, useState } from "react";

type Todo = { id: number; text: string; done: boolean };

const TodoItem = memo(function TodoItem(
  { todo, onToggle }: { todo: Todo; onToggle: (id: number) => void }
) {
  console.log(`render TodoItem ${todo.id}`);
  return (
    <li style={{ textDecoration: todo.done ? "line-through" : "none" }}>
      {todo.text}
      <button onClick={() => onToggle(todo.id)}>Toggle</button>
    </li>
  );
});

export function TodoList() {
  const [todos, setTodos] = useState<Todo[]>([
    { id: 1, text: "Learn DI", done: false },
    { id: 2, text: "Learn filters", done: false },
    { id: 3, text: "Learn EF Core", done: false },
  ]);
  const [filter, setFilter] = useState("");

  // Functional update => no dependency on todos => the function never changes
  const onToggle = useCallback((id: number) => {
    setTodos(prev => prev.map(t => (t.id === id ? { ...t, done: !t.done } : t)));
  }, []);

  return (
    <>
      <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Filter" />
      <ul>
        {todos
          .filter(t => t.text.toLowerCase().includes(filter.toLowerCase()))
          .map(t => <TodoItem key={t.id} todo={t} onToggle={onToggle} />)}
      </ul>
    </>
  );
}
```
```text
render TodoItem 1      <- first mount
render TodoItem 2
render TodoItem 3
(typing "le" in the filter box: no TodoItem logs, props did not change)
render TodoItem 2      <- after clicking Toggle on item 2 (only its todo object is new)
```
**Why it matters:** if you pass `onToggle={id => ...}` inline instead of `useCallback`, the function is new on every render and `memo` re-renders every row anyway. (In development with StrictMode you will see each log twice.)

### Example 5 — An optimistic concurrency conflict returned as HTTP 409
Two users edit the same product. The client sends back the `RowVersion` it loaded, and EF Core checks it in the UPDATE.
```csharp
public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public decimal Price { get; set; }
    public byte[] RowVersion { get; set; } = [];
}
// OnModelCreating: modelBuilder.Entity<Product>().Property(p => p.RowVersion).IsRowVersion();

public record UpdateProductDto(string Name, decimal Price, byte[] RowVersion);

app.MapPut("/products/{id:int}", async (int id, UpdateProductDto dto, AppDbContext db) =>
{
    var product = await db.Products.FindAsync(id);
    if (product is null) return Results.NotFound();

    product.Name = dto.Name;
    product.Price = dto.Price;
    // Tell EF which version the client saw, not the one just loaded
    db.Entry(product).Property(p => p.RowVersion).OriginalValue = dto.RowVersion;

    try
    {
        await db.SaveChangesAsync();
        return Results.Ok(product);
    }
    catch (DbUpdateConcurrencyException ex)
    {
        var current = await ex.Entries.Single().GetDatabaseValuesAsync();
        return current is null
            ? Results.NotFound()   // somebody deleted it
            : Results.Conflict(new
            {
                message = "The product was changed by someone else.",
                currentName = current.GetValue<string>(nameof(Product.Name)),
                currentPrice = current.GetValue<decimal>(nameof(Product.Price))
            });
    }
});
```
Second user saves with an old RowVersion:
```json
HTTP/1.1 409 Conflict
{
  "message": "The product was changed by someone else.",
  "currentName": "Keyboard",
  "currentPrice": 49.99
}
```
**Why it matters:** the UPDATE contains `WHERE Id = @id AND RowVersion = @old`. Zero rows updated means a conflict, so the second user never silently overwrites the first.

### Practice
1. A service keeps the current user's id for the length of one HTTP request. Which lifetime should it have, and how do you register it?
   **Answer:** Scoped: `builder.Services.AddScoped<ICurrentUser, CurrentUser>();`. Singleton would share one user across all requests, and Transient would give each consumer a different copy.
2. Write a SQL query to list employees who have no manager, using the `Employees` table.
   **Answer:** `SELECT Name FROM Employees WHERE ManagerId IS NULL;` (use `IS NULL`, not `= NULL`).
3. In Example 4, what happens to `memo` if you replace `onToggle={onToggle}` with `onToggle={id => onToggle(id)}`?
   **Answer:** The arrow function is a new reference on every parent render, so the shallow comparison fails and every `TodoItem` re-renders again.
<!-- examples:end -->
