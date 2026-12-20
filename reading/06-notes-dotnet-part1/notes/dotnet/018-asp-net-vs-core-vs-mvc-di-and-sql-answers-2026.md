<!-- part: Interview Q&A -->
# ASP.NET vs Core vs MVC, DI and SQL answers (2026)
> From your notes · Welcome! · updated 3 Feb 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Answers to a mixed interview set: ASP.NET vs Core vs MVC, dependency injection, SQL salary queries, SQL Server indexing, React fetch and memo, and ASP.NET Core middleware.

```mermaid
flowchart LR
    N["Mixed set"] --> A["ASP.NET vs Core vs MVC"]
    N --> B["Dependency injection"]
    N --> C["SQL queries and indexing"]
    N --> D["React fetch and memo"]
    N --> E["Middleware pipeline"]
```

### Key points
- **ASP.NET Core** is the modern, cross-platform, open-source rewrite and the default for new work.
- **Classic ASP.NET and MVC 5** get security fixes only.
- **Built-in DI** registers services with Transient, Scoped or Singleton lifetimes.
- **Second highest salary** can use OFFSET FETCH, DENSE_RANK or a subquery.
- **Index** speeds reads but slows writes and uses space.
- **React.memo** skips re-rendering when props are unchanged; pair with useCallback.
- **Middleware** forms a request pipeline where order matters.

### Quick example
```sql
SELECT DISTINCT Salary
FROM emp
ORDER BY Salary DESC
OFFSET 1 ROW FETCH NEXT 1 ROW ONLY;
-- Returns the second highest distinct salary
```

> [!TIP]
> For nth-highest salary, mention DENSE_RANK so ties are handled correctly.
<!-- visual:end -->

Here’s a clear, structured answer to all your questions (updated for 2026 context).

### 1. Difference between ASP.NET, ASP.NET Core, and ASP.NET MVC

These terms are often confused, but they refer to different things / generations:

| Aspect                  | ASP.NET (classic / full framework)                  | ASP.NET MVC (classic)                          | ASP.NET Core (including ASP.NET Core MVC)                  |
|-------------------------|-----------------------------------------------------|------------------------------------------------|------------------------------------------------------------|
| **Release era**         | 2002 – 2019 (.NET Framework 4.x)                   | 2009 – 2018 (MVC 1 to 5)                       | 2016 – present (.NET Core → .NET 5/6/7/8/9...)             |
| **Runtime / Platform**  | Only Windows + .NET Framework                       | Only Windows + .NET Framework                  | Cross-platform (Windows, Linux, macOS, ARM)                |
| **Open source**         | No (mostly closed)                                  | No                                             | Yes (fully open-source on GitHub)                          |
| **Performance**         | Good for its time, but heavier                      | Similar to classic ASP.NET                     | Much faster (Kestrel server, minimal overhead)             |
| **Modularity**          | Monolithic (big assemblies)                         | Monolithic                                     | Highly modular (pick only what you need)                   |
| **Dependency Injection**| Not built-in (third-party like Unity, Autofac)     | Not built-in                                   | Built-in from day one (very clean & powerful)              |
| **Configuration**       | web.config (XML)                                    | web.config                                     | appsettings.json + environment vars (JSON + flexible)     |
| **Hosting**             | Mainly IIS                                          | Mainly IIS                                     | Kestrel (built-in), IIS, Nginx, Apache, Docker, etc.       |
| **MVC Pattern**         | Supports Web Forms + MVC                            | Pure MVC pattern                               | MVC is one option (also Razor Pages, Minimal APIs, Blazor, gRPC) |
| **API Support**         | Web API 2 (separate)                                | Web API 2                                      | Unified (controller-based API + Minimal APIs)              |
| **Current status (2026)** | Still supported (security updates), but **no new features** | **No new features**, legacy only               | Actively developed (.NET 9 released Nov 2025, .NET 10 coming) |
| **New projects in 2026** | Almost never                                        | Almost never (except maintaining very old apps)| **Recommended / default choice** for web + APIs            |
| **Learning for jobs**   | Low demand (maintenance only)                       | Low demand                                     | **High demand** (most .NET web jobs are Core now)          |

**Simple summary (2026 reality)**  
- ASP.NET → old full framework (includes Web Forms + old MVC + old Web API)  
- ASP.NET MVC → the MVC part of the old framework (version 5 was last)  
- ASP.NET Core → modern rewrite → everything new → includes **ASP.NET Core MVC** as one style  

**Bottom line**: For any new work or learning in 2026 → learn **ASP.NET Core** (and inside it you can choose MVC, Razor Pages, Minimal APIs, etc.).

### 2. How Dependency Injection (DI) works in ASP.NET Core

ASP.NET Core has **built-in DI** (no third-party needed like in classic ASP.NET MVC).

**Core concepts**

- **Service lifetimes** (very important):
  - **Transient** → new instance every time requested
  - **Scoped** → new instance per HTTP request (most common for DB contexts)
  - **Singleton** → same instance for whole application lifetime

**Step-by-step how it works**

1. You register services in `Program.cs` (or `Startup.cs` in older style):

```csharp
var builder = WebApplication.CreateBuilder(args);

// Register services
builder.Services.AddControllersWithViews();

// Examples:
builder.Services.AddScoped<IMyRepository, SqlRepository>();          // per request
builder.Services.AddTransient<IEmailService, SmtpEmailService>();   // every resolve = new
builder.Services.AddSingleton<ICacheService, MemoryCacheService>(); // one forever

// Built-in ones (common)
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("Default")));
```

2. ASP.NET Core creates a **root IServiceProvider** at startup.

3. For each HTTP request:
   - A new **scope** (IServiceScope) is created
   - All Scoped services are resolved once per scope (per request)
   - Request ends → scope disposed → Scoped services disposed (e.g. DbContext closes)

4. You consume via **constructor injection** (best & most common):

```csharp
public class HomeController : Controller
{
    private readonly IMyRepository _repo;
    private readonly IEmailService _email;

    // DI automatically injects them
    public HomeController(IMyRepository repo, IEmailService email)
    {
        _repo = repo;
        _email = email;
    }

    public IActionResult Index()
    {
        var data = _repo.GetAll();
        return View(data);
    }
}
```

5. Other injection ways (less common):
   - From services: `HttpContext.RequestServices.GetService<IMyService>()`
   - Action method injection: `public IActionResult About([FromServices] ICacheService cache)`

**Best practices (2026 style)**
- Use **Scoped** for DbContext / UnitOfWork / per-request things
- Use **Singleton** for thread-safe caches, configuration, background services
- Avoid **Transient** DbContext (causes many connections)
- Prefer constructor injection
- Use options pattern for config: `builder.Services.Configure<MySettings>(...)`

### 3. SQL Query – Second Highest Salary from emp table

Assume table: `emp (emp_id, emp_name, salary)`

Here are the most common & reliable methods (works in most databases):

**Method 1: Using DENSE_RANK()** (best – handles duplicates correctly, works in SQL Server, PostgreSQL, Oracle, MySQL 8+)

```sql
SELECT salary AS SecondHighestSalary
FROM (
    SELECT salary,
           DENSE_RANK() OVER (ORDER BY salary DESC) AS rnk
    FROM emp
) t
WHERE rnk = 2;
```

**Method 2: Subquery (classic, works almost everywhere)**

```sql
SELECT MAX(salary) AS SecondHighestSalary
FROM emp
WHERE salary < (SELECT MAX(salary) FROM emp);
```

**Method 3: LIMIT / OFFSET (MySQL, PostgreSQL, SQLite)**

```sql
SELECT salary
FROM emp
ORDER BY salary DESC
LIMIT 1 OFFSET 1;
```

### 4. SQL Query – Top 3 Highest Salaries from emp table

**Method 1: DENSE_RANK()** (recommended – handles ties properly)

```sql
SELECT emp_name, salary
FROM (
    SELECT emp_name, salary,
           DENSE_RANK() OVER (ORDER BY salary DESC) AS rnk
    FROM emp
) t
WHERE rnk <= 3
ORDER BY salary DESC;
```

**Method 2: TOP / FETCH (SQL Server)**

```sql
SELECT TOP 3 emp_name, salary
FROM emp
ORDER BY salary DESC;
```

**Method 3: LIMIT (MySQL, PostgreSQL)**

```sql
SELECT emp_name, salary
FROM emp
ORDER BY salary DESC
LIMIT 3;
```

**Method 4: If you want distinct salaries (top 3 unique)**

```sql
SELECT DISTINCT salary
FROM emp
ORDER BY salary DESC
LIMIT 3;
```

Let me know if you want variations (e.g. with employee names, handling NULLs, per department, etc.) or which database you're using (SQL Server, MySQL, Oracle, PostgreSQL?) — I can give more exact syntax! 😊

-------


Here’s a clear, structured explanation + code examples for each of your questions (updated 2026 context).

### 1. Indexing in SQL Server – Core Concepts Explained

Indexes are database objects that improve **SELECT** query performance (and sometimes UPDATE/DELETE/INSERT under certain conditions).

| Concept                  | What it is                                                                 | Main Purpose                          | When it helps most                          | Trade-offs / Cost                          |
|--------------------------|----------------------------------------------------------------------------|----------------------------------------|---------------------------------------------|--------------------------------------------|
| **Clustered Index**      | Determines physical order of rows on disk (only **1 per table**)           | Fast range scans + lookups             | Primary key, frequently range-queried cols  | Insert/Update slower (page splits)         |
| **Non-Clustered Index**  | Separate structure (B-tree) pointing to data rows (multiple allowed)       | Fast lookups, WHERE, JOIN, ORDER BY    | Columns in WHERE, JOIN, GROUP BY, ORDER BY  | Extra storage + slower INSERT/UPDATE/DELETE|
| **Unique Index**         | Enforces uniqueness (can be clustered or non-clustered)                    | Data integrity + fast equality lookups | Natural/business keys                       | Rejects duplicate inserts                  |
| **Composite Index**      | Index on 2+ columns (left-to-right order matters!)                         | Multi-column filters/sorts             | WHERE a= AND b= AND c= …                    | Only useful if left columns are used       |
| **Covering Index**       | Non-clustered index that includes all columns needed by query (via INCLUDE)| Avoid key/bookmark lookups             | SELECT only few columns + WHERE filter      | Larger index size                          |
| **Filtered Index**       | Non-clustered index with WHERE clause                                      | Sparse data / status flags             | WHERE IsActive = 1, Status = 'Pending'      | Smaller index, but only used when filter matches |
| **Columnstore Index**    | Column-based storage (great for analytics)                                 | Aggregation, large scans               | Data warehouse, reporting, big tables       | Bad for OLTP (point lookups, frequent updates) |
| **Heap**                 | Table with **no clustered index**                                          | —                                      | Very rare – usually bad                     | No ordering → RID lookups slow             |

**Quick rules of thumb (2025–2026)**  
- Every table should have a **clustered index** (usually the primary key)  
- Add non-clustered indexes on columns frequently used in  
  - WHERE clause (equality or range)  
  - JOIN conditions  
  - ORDER BY / GROUP BY  
- Use **INCLUDE** columns instead of adding them to the key when possible  
- Avoid over-indexing: too many indexes → slow writes + high storage  
- Monitor with **sys.dm_db_index_usage_stats** + **Database Engine Tuning Advisor** or **sp_BlitzIndex**

### 2. React Component – Fetch API Data & Show in Table

Modern 2026 style (using hooks + TypeScript-ish style, but plain JS is fine too)

```jsx
import { useState, useEffect } from 'react';

const ProductTable = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch('https://your-api-url/api/products', {
          headers: {
            'Accept': 'application/json',
            // 'Authorization': `Bearer ${token}` // if needed
          }
        });

        if (!response.ok) {
          throw new Error(`HTTP error! Status: ${response.status}`);
        }

        const data = await response.json();
        setProducts(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []); // empty dependency → runs once on mount

  if (loading) return <div>Loading products...</div>;
  if (error) return <div>Error: {error}</div>;

  return (
    <div>
      <h2>Products</h2>
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead>
          <tr style={{ background: '#f4f4f4' }}>
            <th style={{ border: '1px solid #ddd', padding: '8px' }}>ID</th>
            <th style={{ border: '1px solid #ddd', padding: '8px' }}>Name</th>
            <th style={{ border: '1px solid #ddd', padding: '8px' }}>Price (₹)</th>
          </tr>
        </thead>
        <tbody>
          {products.map(product => (
            <tr key={product.id}>
              <td style={{ border: '1px solid #ddd', padding: '8px' }}>{product.id}</td>
              <td style={{ border: '1px solid #ddd', padding: '8px' }}>{product.name}</td>
              <td style={{ border: '1px solid #ddd', padding: '8px' }}>{product.price}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default ProductTable;
```

### 3. How `React.memo` Works + Example with `useCallback`

`React.memo` is a **higher-order component** that memoizes a component → prevents re-renders if **props are shallow-equal**.

It **only shallowly compares props** (=== on each prop).

Best used on:
- Pure components (same props → same output)
- Child components in large lists / deep trees
- Components receiving functions/objects as props (combine with `useCallback` / `useMemo`)

```jsx
import { memo, useState, useCallback } from 'react';

// Child - will only re-render when its props actually change
const ExpensiveListItem = memo(({ item, onDelete }) => {
  console.log(`Rendering item ${item.id}`);
  return (
    <div style={{ padding: '8px', borderBottom: '1px solid #eee' }}>
      {item.name} - ₹{item.price}
      <button 
        onClick={() => onDelete(item.id)}
        style={{ marginLeft: '12px', color: 'red' }}
      >
        Delete
      </button>
    </div>
  );
});

// Parent
const ProductList = () => {
  const [products, setProducts] = useState([
    { id: 1, name: 'Laptop', price: 1200 },
    { id: 2, name: 'Mouse', price: 25 },
  ]);

  // Without useCallback → new function reference every render → memo breaks
  const handleDelete = useCallback((id) => {
    setProducts(prev => prev.filter(p => p.id !== id));
  }, []); // empty deps → stable function

  return (
    <div>
      <h3>Products ({products.length})</h3>
      {products.map(item => (
        <ExpensiveListItem 
          key={item.id} 
          item={item} 
          onDelete={handleDelete} 
        />
      ))}
    </div>
  );
};

export default ProductList;
```

**Key point**:  
Without `useCallback`, every parent render creates a **new `onDelete` function reference** → `React.memo` sees different props → re-renders child unnecessarily.

### 4. How Middleware Works in ASP.NET Core

Middleware is software assembled into an **application pipeline** to:
- Handle requests / responses
- Short-circuit (return early)
- Modify request/response
- Perform cross-cutting concerns (logging, auth, exception handling, etc.)

**Execution flow** (very important)

1. Request comes in → hits first middleware  
2. Each middleware can:  
   - Process request → call next middleware (`await next()`)  
   - Short-circuit (return response without calling next)  
   - Modify request/response before/after calling next  
3. After response starts going back → middleware run **in reverse order**

**Typical pipeline** (Program.cs – 2026 style)

```csharp
var builder = WebApplication.CreateBuilder(args);
builder.Services.AddControllersWithViews();

var app = builder.Build();

// Order is VERY important!

// 1. Exception handling first
if (app.Environment.IsDevelopment())
{
    app.UseDeveloperExceptionPage();
}
else
{
    app.UseExceptionHandler("/Home/Error");
    app.UseHsts();
}

// 2. HTTPS redirection
app.UseHttpsRedirection();

// 3. Static files (wwwroot)
app.UseStaticFiles();

// 4. Routing
app.UseRouting();

// 5. Authentication & Authorization (must be after UseRouting)
app.UseAuthentication();
app.UseAuthorization();

// 6. Custom middleware example
app.Use(async (context, next) =>
{
    // Before next middleware
    Console.WriteLine("Custom middleware - before");
    
    await next(); // call next
    
    // After response (on way back)
    Console.WriteLine("Custom middleware - after");
});

// 7. Endpoints / MVC / Minimal APIs
app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

// or Minimal API
// app.MapGet("/api/hello", () => "Hello World");

app.Run();
```

**Common built-in middleware order** (remember this sequence!)

1. Exception handling  
2. HSTS / HTTPS redirection  
3. Static files  
4. Routing  
5. Authentication  
6. Authorization  
7. Endpoint routing / MVC / Minimal APIs

**Creating custom middleware** (two styles)

```csharp
// Style 1: Class (most reusable)
public class RequestLoggingMiddleware
{
    private readonly RequestDelegate _next;

    public RequestLoggingMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        Console.WriteLine($"Request: {context.Request.Method} {context.Request.Path}");
        await _next(context);
        Console.WriteLine($"Response: {context.Response.StatusCode}");
    }
}

// Extension method (clean usage)
public static class RequestLoggingMiddlewareExtensions
{
    public static IApplicationBuilder UseRequestLogging(this IApplicationBuilder builder)
    {
        return builder.UseMiddleware<RequestLoggingMiddleware>();
    }
}

// Usage: app.UseRequestLogging();
```

Let me know if you want deeper dive into any part (index seek vs scan, covering index demo, React Suspense + data fetching, middleware ordering pitfalls, etc.)!
