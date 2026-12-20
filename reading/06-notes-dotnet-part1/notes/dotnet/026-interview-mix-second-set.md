<!-- part: Interview Q&A -->
# Interview mix: second set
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
