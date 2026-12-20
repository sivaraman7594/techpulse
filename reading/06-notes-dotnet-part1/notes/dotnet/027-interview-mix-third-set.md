<!-- part: Interview Q&A -->
# Interview mix: third set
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
