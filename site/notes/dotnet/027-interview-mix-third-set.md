<!-- part: Interview Q&A — Mixed Full-Stack Sets -->
# Full-Stack Interview Mix 3 — 50 Questions on ASP.NET Core, React, EF Core & SQL
> From your notes · Welcome! · updated 3 Feb 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Fifty rapid-fire questions in four groups: ASP.NET Core, React, EF Core and SQL Server. Key idea: short, precise one-line answers with a code hint for each.

```mermaid
flowchart LR
    A["Interview mix 3"] --> B["ASP.NET Core 1-15"]
    A --> C["React 16-30"]
    A --> D["EF Core 31-40"]
    A --> E["SQL Server 41-50"]
    B --> B1["Pipeline and Minimal APIs"]
    B --> B2["Options and health checks"]
    B --> B3["gRPC SignalR Blazor"]
    C --> C1["Hooks and effects"]
    C --> C2["Suspense and portals"]
    C --> C3["Routing and forms"]
    D --> D1["Tracking and DbContext"]
    D --> D2["Soft delete"]
```

### Key points
- **Request pipeline**: middleware order matters, for example exception handler, static files, routing, auth, endpoints.
- **Minimal APIs**: MapGet and MapPost endpoints without controllers.
- **IOptions family**: IOptions is fixed at startup, Snapshot is per request, Monitor reloads live.
- **Rate limiting and output caching**: built-in middleware since .NET 7.
- **Health checks**: AddHealthChecks plus MapHealthChecks for probes.
- **useEffect cleanup**: return a function to clear timers or subscriptions.
- **useState vs useReducer**: simple state vs complex transitions.
- **Suspense with lazy**: code-split components with a fallback.
- **DbContext**: Scoped per request; use AsNoTracking for read-only queries.
- **Soft delete**: IsDeleted column plus a global query filter.

### Quick example
```csharp
var app = WebApplication.CreateBuilder(args).Build();
app.MapGet("/weather", () => new[] { "sunny", "rainy" });
app.MapPost("/users", (User user) => Results.Created($"/users/{user.Id}", user));
app.MapHealthChecks("/health");
app.Run();
// GET /weather -> ["sunny","rainy"]
```

> [!TIP]
> For quick-fire rounds, answer in one sentence, then offer a detail such as the lifetime or pitfall; do not ramble.
<!-- visual:end -->

Here’s **another fresh set of 50 important interview-style questions and answers** focused on **ASP.NET Core**, **React**, **Entity Framework Core**, **SQL Server**, and related full-stack .NET topics. These are commonly asked in 2025–2026 interviews for mid-to-senior roles (backend, full-stack, .NET + React positions).

I've kept them concise, practical, and with code snippets where useful. Topics are mixed to simulate real interview flow.

### ASP.NET Core & .NET Fundamentals (1–15)

1. **What is the difference between .NET Core and .NET 5/6/7/8/9?**  
   .NET Core (1.x–3.1) was renamed to just .NET starting with .NET 5 (unified platform). .NET 5+ is the modern successor — cross-platform, faster, modular, with improved performance and features like Minimal APIs.

2. **Explain the ASP.NET Core request pipeline.**  
   Middleware pipeline: Request → Middleware chain (Use/Run/Map) → Response. Order matters (e.g., ExceptionHandler → HSTS → StaticFiles → Routing → Auth → Endpoints).

3. **What is Minimal APIs in ASP.NET Core? Give example.**  
   Lightweight way to build HTTP APIs without controllers.  
   ```csharp
   app.MapGet("/weather", () => new[] { "sunny", "rainy" });
   app.MapPost("/users", (User user) => Results.Created($"/users/{user.Id}", user));
   ```

4. **Difference between MapControllers() and MapControllerRoute()?**  
   `MapControllers()` → attribute routing only (API style).  
   `MapControllerRoute()` → conventional routing (MVC style with {controller}/{action}).

5. **What are Hosted Services in ASP.NET Core?**  
   Background tasks that run at app startup/shutdown (implement `IHostedService` or use `BackgroundService`). Example: Quartz.NET jobs, message consumers.

6. **How to handle global exception handling?**  
   Use `UseExceptionHandler()` middleware or custom `IExceptionFilter`. In .NET 8+: `app.UseExceptionHandler("/error")`.

7. **Explain Output Caching in ASP.NET Core.**  
   Caches responses (introduced .NET 7+).  
   ```csharp
   [OutputCache(Duration = 60)]
   public IActionResult Get() { ... }
   ```

8. **What is Rate Limiting in ASP.NET Core?**  
   Built-in middleware (.NET 7+) to prevent abuse.  
   ```csharp
   builder.Services.AddRateLimiter(...);
   app.UseRateLimiter();
   ```

9. **Difference between IOptions, IOptionsSnapshot, IOptionsMonitor.**  
   - `IOptions<T>`: snapshot at startup (singleton).  
   - `IOptionsSnapshot<T>`: per-request (scoped).  
   - `IOptionsMonitor<T>`: live reload + change notifications.

10. **How to implement health checks?**  
    ```csharp
    builder.Services.AddHealthChecks()
        .AddSqlServer(connectionString);
    app.MapHealthChecks("/health");
    ```

11. **What is gRPC in .NET? When to use it?**  
    High-performance RPC framework (contract-first, binary). Use for microservices, low-latency internal calls (vs REST/JSON).

12. **Explain SignalR in ASP.NET Core.**  
    Real-time web (WebSockets fallback). Hubs for pub/sub. Example: chat apps, live dashboards.

13. **What are Razor Components in Blazor?**  
    UI building blocks (.razor files) — Server (WebSocket) or WebAssembly (client-side .NET in browser).

14. **How to secure ASP.NET Core APIs?**  
    JWT Bearer + `[Authorize]`, IdentityServer/Duende, Azure AD, API keys, CORS, HTTPS, Rate Limiting.

15. **Difference between AddAuthentication() vs AddAuthorization()?**  
    Authentication: who you are (schemes like JwtBearer).  
    Authorization: what you can do (policies, roles).

### React & Frontend (16–30)

16. **What are React Hooks? Why were they introduced?**  
    Functions to use state/lifecycle in functional components (2019). Replaces class lifecycle methods.

17. **Explain useEffect cleanup.**  
    Return function from useEffect runs before next effect or unmount.  
    ```jsx
    useEffect(() => {
      const timer = setInterval(() => {}, 1000);
      return () => clearInterval(timer);
    }, []);
    ```

18. **What is the difference between useState and useReducer?**  
    `useState`: simple state.  
    `useReducer`: complex state logic (like Redux mini-version).

19. **Explain React Suspense and lazy loading.**  
    ```jsx
    const LazyComp = lazy(() => import('./Heavy'));
    <Suspense fallback={<div>Loading...</div>}>
      <LazyComp />
    </Suspense>
    ```

20. **What are Error Boundaries?**  
    Class components with `componentDidCatch` or static `getDerivedStateFromError`.

21. **Difference between React Router v5 and v6.**  
    v6: simpler API, `<Routes>` instead of `<Switch>`, relative links, data APIs (loaders/actions in v6.4+).

22. **What is Context API? When to use Redux instead?**  
    Prop drilling avoidance. Use Redux/Zustand for large apps, cross-cutting concerns, devtools.

23. **Explain React Fiber.**  
    New reconciliation engine (2017) — interruptible rendering, better priority, concurrent mode support.

24. **What is useDeferredValue (React 18)?**  
    Defers non-urgent updates (e.g., search filtering) to improve responsiveness.

25. **How to optimize React list rendering?**  
    `React.memo` + `useCallback`/`useMemo`, stable `key`, avoid anonymous functions in render.

26. **What are portals in React?**  
    Render children outside parent DOM hierarchy (modals, tooltips).  
    ```jsx
    createPortal(<Modal />, document.getElementById('modal-root'))
    ```

27. **Difference between controlled vs uncontrolled inputs.**  
    Controlled: value from state + onChange. Uncontrolled: ref + defaultValue.

28. **What is hydration in Next.js / SSR?**  
    Server renders HTML → client "hydrates" (attaches event listeners).

29. **Explain custom hooks.**  
    Reusable logic extraction. Example: `useFetch`, `useLocalStorage`.

30. **How to handle forms in React (2025 style)?**  
    React Hook Form / TanStack Form (lightweight, performant) vs native + controlled.

### Entity Framework Core (31–40)

31. **Difference between EF6 and EF Core.**  
    EF Core: lightweight, cross-platform, no EDMX, better performance, LINQ improvements, no lazy loading by default.

32. **What are DbContext lifetime best practices?**  
    Scoped (per request) in web apps. Transient causes issues.

33. **Explain change tracking in EF Core.**  
    Tracks Added/Modified/Deleted entities. Use `AsNoTracking()` for read-only queries.

34. **How to implement soft delete?**  
    Add `IsDeleted` column + global query filter.  
    ```csharp
    modelBuilder.Entity<T>().HasQueryFilter(e => !e.IsDeleted);
    ```

35. **What is owned entity type?**  
    Value objects embedded in owner (no separate table).  
    ```csharp
    .OwnsOne(p => p.Address);
    ```

36. **Difference between Include() and ThenInclude().**  
    `Include()`: first-level navigation. `ThenInclude()`: deeper levels.

37. **How to handle concurrency?**  
    RowVersion (`[Timestamp]`) or concurrency token + `DbUpdateConcurrencyException`.

38. **What are compiled queries?**  
    Pre-compiled LINQ for performance.  
    ```csharp
    private static readonly Func<MyContext, int, User> GetUser =
        EF.CompileQuery((MyContext ctx, int id) => ctx.Users.FirstOrDefault(u => u.Id == id));
    ```

39. **Explain shadow properties.**  
    Properties not in entity class but in model (e.g., CreatedDate).  
    ```csharp
    modelBuilder.Entity<User>().Property<DateTime>("Created");
    ```

40. **How to seed data in EF Core?**  
    `OnModelCreating` → `HasData()` or `context.Database.Migrate()` + custom seeder.

### SQL Server & Database (41–50)

41. **Difference between clustered and non-clustered index.**  
    Clustered: sorts/reorders table data (1 per table). Non-clustered: separate structure with pointers.

42. **When would you use covering index?**  
    Include all SELECT + WHERE columns via `INCLUDE` → avoids key lookup.

43. **Explain ACID properties.**  
    Atomicity, Consistency, Isolation, Durability.

44. **Difference between @@IDENTITY, SCOPE_IDENTITY(), IDENT_CURRENT().**  
    `SCOPE_IDENTITY()`: last identity in current scope (safest).  
    `@@IDENTITY`: includes triggers.  
    `IDENT_CURRENT()`: table-level (any session).

45. **What is NOLOCK hint? Risks?**  
    Dirty reads (uncommitted data). Use cautiously in reporting.

46. **Difference between UNION and UNION ALL.**  
    `UNION ALL`: faster, includes duplicates. `UNION`: removes duplicates.

47. **How to find duplicate rows?**  
    ```sql
    SELECT Email, COUNT(*) FROM Users GROUP BY Email HAVING COUNT(*) > 1;
    ```

48. **Explain window functions (ROW_NUMBER, RANK, DENSE_RANK).**  
    `ROW_NUMBER()`: unique per partition. `RANK()`: gaps on ties. `DENSE_RANK()`: no gaps.

49. **What is CROSS APPLY vs OUTER APPLY?**  
    Like JOIN but with table-valued function. OUTER keeps left rows (even if no match).

50. **How to pivot data in SQL Server?**  
    ```sql
    SELECT * FROM (SELECT Year, Sales FROM Sales) AS Src
    PIVOT (SUM(Sales) FOR Year IN ([2024], [2025])) AS Pvt;
    ```

Feel free to ask for explanations on any specific question, code expansions, or another set (e.g., more advanced microservices, Azure, testing, etc.). Best of luck with your preparation, Sivaraman — you've got this! 🚀

<!-- examples:start -->
## More examples & practice

The fifty answers in this set are short. These examples give six of them a full, code-backed answer: window functions, CROSS APPLY, global exception handling, the Options family, rate limiting and `useDeferredValue`.

### Example 1 — ROW_NUMBER vs RANK vs DENSE_RANK (question 48)
Ties are where the three functions differ. Sample data:

`Departments`: (1, Engineering), (2, Sales), (3, HR). `Employees` (only the columns used):

| EmpId | Name | DeptId | Salary |
|---|---|---|---|
| 1 | Asha | 1 | 9000 |
| 2 | Ben | 1 | 9000 |
| 3 | Chitra | 1 | 7000 |
| 4 | Dev | 2 | 6000 |
| 5 | Esha | 2 | 8000 |

```sql
SELECT DeptId, Name, Salary,
       ROW_NUMBER() OVER (PARTITION BY DeptId ORDER BY Salary DESC, EmpId) AS RowNum,
       RANK()       OVER (PARTITION BY DeptId ORDER BY Salary DESC)        AS Rnk,
       DENSE_RANK() OVER (PARTITION BY DeptId ORDER BY Salary DESC)        AS DenseRnk
FROM Employees
ORDER BY DeptId, Salary DESC, EmpId;
```
| DeptId | Name | Salary | RowNum | Rnk | DenseRnk |
|---|---|---|---|---|---|
| 1 | Asha | 9000 | 1 | 1 | 1 |
| 1 | Ben | 9000 | 2 | 1 | 1 |
| 1 | Chitra | 7000 | 3 | 3 | 2 |
| 2 | Esha | 8000 | 1 | 1 | 1 |
| 2 | Dev | 6000 | 2 | 2 | 2 |

**Why it matters:** Asha and Ben tie, so RANK jumps from 1 to 3 while DENSE_RANK goes to 2. For "second highest salary per department" use `DENSE_RANK() = 2`. ROW_NUMBER needs an extra tie-breaker (here `EmpId`) to be repeatable.

### Example 2 — CROSS APPLY vs OUTER APPLY: top 2 earners per department (question 49)
APPLY runs a correlated table expression once per row on the left. It is the classic way to get "top N per group".
```sql
-- CROSS APPLY: departments without employees disappear
SELECT d.DeptName, t.Name, t.Salary
FROM Departments d
CROSS APPLY (
    SELECT TOP (2) e.Name, e.Salary
    FROM Employees e
    WHERE e.DeptId = d.DeptId
    ORDER BY e.Salary DESC, e.EmpId
) AS t
ORDER BY d.DeptId, t.Salary DESC, t.Name;

-- OUTER APPLY: same, but keeps HR with NULLs
SELECT d.DeptName, t.Name, t.Salary
FROM Departments d
OUTER APPLY (
    SELECT TOP (2) e.Name, e.Salary
    FROM Employees e
    WHERE e.DeptId = d.DeptId
    ORDER BY e.Salary DESC, e.EmpId
) AS t
ORDER BY d.DeptId, t.Salary DESC, t.Name;
```
CROSS APPLY result:

| DeptName | Name | Salary |
|---|---|---|
| Engineering | Asha | 9000 |
| Engineering | Ben | 9000 |
| Sales | Esha | 8000 |
| Sales | Dev | 6000 |

OUTER APPLY returns the same four rows plus `HR | NULL | NULL`.

**Why it matters:** CROSS APPLY behaves like INNER JOIN and OUTER APPLY like LEFT JOIN, but the right side can reference columns of the left side.

### Example 3 — Global exception handling in .NET 8 (question 6)
The note names `UseExceptionHandler`. In .NET 8 the modern way is an `IExceptionHandler` that returns a ProblemDetails-style body.
```csharp
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

public sealed class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        logger.LogError(exception, "Unhandled exception on {Path}", httpContext.Request.Path);

        var problem = new ProblemDetails
        {
            Status = StatusCodes.Status500InternalServerError,
            Title = "An unexpected error occurred"
        };
        httpContext.Response.StatusCode = problem.Status.Value;
        await httpContext.Response.WriteAsJsonAsync(problem, cancellationToken);
        return true; // handled, do not try other handlers
    }
}

// Program.cs
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

var app = builder.Build();
app.UseExceptionHandler();                  // must be early in the pipeline
app.MapGet("/boom", () => { throw new InvalidOperationException("db down"); });
```
```json
HTTP/1.1 500 Internal Server Error
{
  "title": "An unexpected error occurred",
  "status": 500
}
```
**Why it matters:** callers get a clean JSON body and the stack trace stays in your logs, not in the response. Returning `false` from a handler passes the exception to the next registered handler.

### Example 4 — IOptions vs IOptionsSnapshot vs IOptionsMonitor in action (question 9)
Same setting read three ways. Change the value in `appsettings.json` while the app is running and call the endpoint again.
```json
{ "Feature": { "MaxItems": 10 } }
```
```csharp
public sealed class FeatureOptions
{
    public int MaxItems { get; set; } = 5;
}

builder.Services.Configure<FeatureOptions>(builder.Configuration.GetSection("Feature"));

app.MapGet("/options", (
    IOptions<FeatureOptions> fixedAtStartup,
    IOptionsSnapshot<FeatureOptions> perRequest,
    IOptionsMonitor<FeatureOptions> live) => new
{
    startup = fixedAtStartup.Value.MaxItems,
    request = perRequest.Value.MaxItems,
    monitor = live.CurrentValue.MaxItems
});
```
Edit the file so `MaxItems` is 50, then call `/options` again:
```json
{ "startup": 10, "request": 50, "monitor": 50 }
```
> [!WARNING]
> `IOptionsSnapshot` is Scoped, so you cannot inject it into a Singleton. Use `IOptionsMonitor<T>` there.

**Why it matters:** pick `IOptions` for values that never change, `IOptionsSnapshot` for per-request consistency, and `IOptionsMonitor` for Singletons or when you need `OnChange`.

### Example 5 — Rate limiting a search endpoint (question 8)
The note shows only `AddRateLimiter(...)`. Here is a complete fixed-window policy that returns 429 with a `Retry-After` header.
```csharp
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.AddFixedWindowLimiter("search", o =>
    {
        o.PermitLimit = 5;                      // 5 requests ...
        o.Window = TimeSpan.FromSeconds(10);    // ... per 10 seconds
        o.QueueLimit = 0;                       // reject, do not queue
    });

    options.OnRejected = async (context, ct) =>
    {
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
        {
            context.HttpContext.Response.Headers.RetryAfter =
                ((int)retryAfter.TotalSeconds).ToString();
        }
        await context.HttpContext.Response.WriteAsync("Too many requests. Try again later.", ct);
    };
});

var app = builder.Build();
app.UseRateLimiter();
app.MapGet("/search", (string q) => Results.Ok(new { q })).RequireRateLimiting("search");
```
```text
GET /search?q=a  (calls 1-5)  -> 200 OK
GET /search?q=a  (call 6)     -> 429 Too Many Requests
                                 Retry-After: 7
                                 Too many requests. Try again later.
```
**Why it matters:** a single fixed window is global. For a per-user or per-IP limit use `PartitionedRateLimiter` with `RateLimitPartition.GetFixedWindowLimiter(...)` keyed on the client.

### Example 6 — useDeferredValue keeps typing smooth (question 24)
Filtering 20,000 rows on every keystroke makes the input lag. `useDeferredValue` lets React update the input first and the heavy list later.
```tsx
import { memo, useDeferredValue, useState } from "react";

const names = Array.from({ length: 20000 }, (_, i) => `Customer ${i}`);

// memo is required: the list must skip re-rendering while the deferred value is unchanged
const ResultList = memo(function ResultList({ query }: { query: string }) {
  const q = query.toLowerCase();
  const matches = names.filter(n => n.toLowerCase().includes(q)).slice(0, 200);
  return (
    <ul>
      {matches.map(n => <li key={n}>{n}</li>)}
    </ul>
  );
});

export function CustomerSearch() {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const isStale = query !== deferredQuery;

  return (
    <>
      <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search customers" />
      <div style={{ opacity: isStale ? 0.5 : 1 }}>
        <ResultList query={deferredQuery} />
      </div>
    </>
  );
}
```
**Why it matters:** the input always updates immediately (urgent render), and the slow list renders in the background and can be interrupted by the next keystroke. No manual debounce is needed.

### Practice
1. Insert a customer and get the new identity value safely, even if a trigger inserts into another table (question 44).
   **Answer:**
   ```sql
   INSERT INTO Customers (Name, City) VALUES (N'Ravi', N'Pune');
   SELECT SCOPE_IDENTITY() AS NewCustomerId;
   ```
   `@@IDENTITY` could return the identity created by the trigger instead.
2. Write an index that covers `SELECT OrderDate, Amount FROM Orders WHERE CustomerId = @id` (question 42).
   **Answer:** `CREATE NONCLUSTERED INDEX IX_Orders_CustomerId ON Orders (CustomerId) INCLUDE (OrderDate, Amount);` The seek on CustomerId finds the rows and the included columns avoid a key lookup.
3. A Singleton `PriceService` needs a setting that can change at runtime. Which options interface do you inject?
   **Answer:** `IOptionsMonitor<PriceOptions>`. Read `CurrentValue` each time you need it.
<!-- examples:end -->
