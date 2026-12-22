<!-- part: Interview Q&A — Mixed Full-Stack Sets -->
# Quick Interview Question List — ASP.NET vs Core vs MVC Differences
> From your notes · Welcome! · updated 22 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A short checklist of nine interview topics: ASP.NET flavors, DI, SQL salary queries, indexing, React data fetching and memo, and middleware. Practice each by explaining it aloud and writing the code.

```mermaid
flowchart LR
    A["Quick list"] --> B["ASP.NET"]
    A --> C["SQL"]
    A --> D["React"]
    B --> B1["ASP.NET vs Core vs MVC"]
    B --> B2["DI in Core"]
    B --> B3["Middleware"]
    C --> C1["Second highest salary"]
    C --> C2["Top 3 salaries"]
    C --> C3["Indexing"]
    D --> D1["Fetch and table"]
    D --> D2["React.memo and useCallback"]
```

### Key points
- **ASP.NET vs Core vs MVC**: classic System.Web on Windows vs cross-platform modular framework vs the MVC pattern on top of either.
- **DI**: register services with a lifetime, then receive them through constructors.
- **Middleware**: ordered request pipeline where each component calls next.
- **Second highest salary**: DISTINCT with OFFSET, or a subquery on MAX.
- **Top 3 salaries**: TOP 3 with ORDER BY DESC, or DENSE_RANK for ties.
- **Indexing**: clustered defines row order; nonclustered is a separate lookup structure.
- **React fetch**: useEffect plus state, render rows with map.
- **React.memo**: skips re-render when props are shallow-equal; add useCallback for function props.

### Quick example
```sql
-- Second highest salary
SELECT DISTINCT Salary
FROM Emp
ORDER BY Salary DESC
OFFSET 1 ROW FETCH NEXT 1 ROW ONLY;
-- Returns the second highest distinct salary

-- Top 3 distinct salaries
SELECT DISTINCT TOP 3 Salary FROM Emp ORDER BY Salary DESC;
```

> [!TIP]
> Ask whether ties count; DENSE_RANK handles duplicates correctly and shows you thought about it.
<!-- visual:end -->

diff between  asp.net asp.net core asp.net mvc
how DI works in asp.net core
write a sql query to find the second highest salary from emp table 
write sql query to retrieve the top 3 highest salary from emp table
explain the concepts of indexing in sql server
write react component that fetches data from api display it in a table
explain how react.memo works and provide a basic example
use call back and react.memo
describe how middlewate works in asp.nt core

<!-- examples:start -->
## More examples & practice

This list has only titles, so these examples give working code for each: DI, middleware, salary queries with ties, indexing, a React fetch table and `React.memo` with `useCallback`.

### Example 1 — How DI works: register, inject, and see the lifetimes
Register a service with a lifetime, then ask for it in a constructor. The framework builds and disposes it for you.
```csharp
public interface IClock { DateTime Now { get; } }
public class SystemClock : IClock { public DateTime Now => DateTime.UtcNow; }

public interface IGreeter { string Greet(string name); }
public class Greeter(IClock clock) : IGreeter          // IClock injected by the container
{
    public string Greet(string name) => $"Hello {name}, it is {clock.Now:HH:mm:ss} UTC";
}

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddSingleton<IClock, SystemClock>();
builder.Services.AddScoped<IGreeter, Greeter>();

var app = builder.Build();
app.MapGet("/hello/{name}", (string name, IGreeter greeter) => greeter.Greet(name));
app.Run();
```
```text
GET /hello/Ravi  ->  Hello Ravi, it is 10:42:07 UTC
```
Same idea in a controller:
```csharp
[ApiController, Route("api/[controller]")]
public class HelloController(IGreeter greeter) : ControllerBase
{
    [HttpGet("{name}")]
    public string Get(string name) => greeter.Greet(name);
}
```
**Why it matters:** `Greeter` never calls `new SystemClock()`. In a unit test you pass a fake `IClock`, which is the real benefit of DI. A Singleton (`IClock`) may be injected into a Scoped service, but not the other way round.

### Example 2 — Middleware: order, next and short-circuit
Each middleware does work, calls `next`, then does more work on the way back. Not calling `next` stops the pipeline.
```csharp
var app = WebApplication.CreateBuilder(args).Build();

app.Use(async (context, next) =>                 // 1: timing
{
    var sw = System.Diagnostics.Stopwatch.StartNew();
    await next(context);
    Console.WriteLine($"{context.Request.Path} took {sw.ElapsedMilliseconds} ms");
});

app.Use(async (context, next) =>                 // 2: API key check
{
    if (!context.Request.Headers.TryGetValue("X-Api-Key", out var key) || key != "secret")
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        await context.Response.WriteAsync("Missing or bad API key");
        return;                                  // short-circuit: next is not called
    }
    await next(context);
});

app.MapGet("/data", () => "secret data");        // end of the pipeline
app.Run();
```
```text
GET /data  (no header)            -> 401 Missing or bad API key
GET /data  (X-Api-Key: secret)    -> 200 secret data
Console: /data took 3 ms   (printed for both, because middleware 1 wraps middleware 2)
```
**Why it matters:** order is the behavior. Put the key check before the timing middleware and rejected calls would no longer be timed.

### Example 3 — Second highest and top N salaries, with ties
The note's quick example uses OFFSET and TOP. This one handles ties and "no second salary" using `Employees(EmpId, Name, DeptId, Salary)`:

| EmpId | Name | DeptId | Salary |
|---|---|---|---|
| 1 | Asha | 1 | 9000 |
| 2 | Ben | 1 | 9000 |
| 3 | Chitra | 1 | 7000 |
| 4 | Dev | 2 | 6000 |
| 5 | Esha | 2 | 8000 |

```sql
-- Second highest salary, NULL-safe when there is no second value
SELECT MAX(Salary) AS SecondHighest
FROM Employees
WHERE Salary < (SELECT MAX(Salary) FROM Employees);

-- Everyone in the top 3 salary levels (ties included)
SELECT Name, Salary
FROM (
    SELECT Name, Salary, DENSE_RANK() OVER (ORDER BY Salary DESC) AS Rnk
    FROM Employees
) x
WHERE Rnk <= 3
ORDER BY Salary DESC, Name;

-- Second highest salary in each department
SELECT DeptId, Name, Salary
FROM (
    SELECT DeptId, Name, Salary,
           DENSE_RANK() OVER (PARTITION BY DeptId ORDER BY Salary DESC) AS Rnk
    FROM Employees
) x
WHERE Rnk = 2;
```
First query:

| SecondHighest |
|---|
| 8000 |

Second query:

| Name | Salary |
|---|---|
| Asha | 9000 |
| Ben | 9000 |
| Esha | 8000 |
| Chitra | 7000 |

Third query:

| DeptId | Name | Salary |
|---|---|---|
| 1 | Chitra | 7000 |
| 2 | Dev | 6000 |

**Why it matters:** `TOP 3` would return only Asha, Ben and Esha and silently drop Chitra's level; DENSE_RANK returns all employees in the top three salary levels. The MAX subquery returns NULL, not an error, when only one salary exists.

### Example 4 — Indexing: clustered vs nonclustered, and a covering index
A table has one clustered index (the table itself, ordered by key) and can have many nonclustered ones.
```sql
CREATE TABLE dbo.Orders
(
    OrderId    INT IDENTITY(1,1) CONSTRAINT PK_Orders PRIMARY KEY CLUSTERED,  -- row order
    CustomerId INT           NOT NULL,
    OrderDate  DATE          NOT NULL,
    Amount     DECIMAL(10,2) NOT NULL
);

SET STATISTICS IO ON;
SELECT OrderDate, Amount FROM dbo.Orders WHERE CustomerId = 42;   -- no index on CustomerId: scan

CREATE NONCLUSTERED INDEX IX_Orders_CustomerId
    ON dbo.Orders (CustomerId)
    INCLUDE (OrderDate, Amount);                                  -- covering: no key lookup needed

SELECT OrderDate, Amount FROM dbo.Orders WHERE CustomerId = 42;   -- now an index seek
```
Illustrative output for about one million rows (exact numbers vary):
```text
Before: Table 'Orders'. Scan count 1, logical reads 5412   (Clustered Index Scan)
After:  Table 'Orders'. Scan count 1, logical reads 3      (Index Seek on IX_Orders_CustomerId)
```
> [!TIP]
> Without the `INCLUDE` list the plan would be an index seek plus a key lookup per row. Many matching rows make that slower than the scan.

**Why it matters:** indexes speed up reads but cost space and slow down INSERT, UPDATE and DELETE, so add them for real, frequent queries.

### Example 5 — React component that fetches from an API and shows a table
Handles loading, error and cancellation, which interviewers often look for.
```tsx
import { useEffect, useState } from "react";

type User = { id: number; name: string; email: string };

export function UserTable() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/users", { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<User[]>;
      })
      .then(setUsers)
      .catch(err => {
        if (err.name !== "AbortError") setError(err.message);
      })
      .finally(() => setLoading(false));

    return () => controller.abort();   // cancel if the component unmounts
  }, []);

  if (loading) return <p>Loading...</p>;
  if (error) return <p role="alert">Failed: {error}</p>;

  return (
    <table>
      <thead>
        <tr><th>Id</th><th>Name</th><th>Email</th></tr>
      </thead>
      <tbody>
        {users.map(u => (
          <tr key={u.id}><td>{u.id}</td><td>{u.name}</td><td>{u.email}</td></tr>
        ))}
      </tbody>
    </table>
  );
}
```
```text
Server returns 200 [{"id":1,"name":"Asha","email":"asha@example.com"}] -> table with one row
Server returns 500                                                    -> "Failed: HTTP 500"
```
**Why it matters:** `key={u.id}` gives React a stable identity per row, and the abort in the cleanup avoids setting state on an unmounted component.

### Example 6 — React.memo with useCallback, and how it silently breaks
`Child` should not re-render when only the parent's counter changes. The inline handler version defeats `memo`.
```tsx
import { memo, useCallback, useState } from "react";

const Child = memo(function Child({ label, onClick }: { label: string; onClick: () => void }) {
  console.log(`render ${label}`);
  return <button onClick={onClick}>{label}</button>;
});

export function Parent() {
  const [count, setCount] = useState(0);

  const stable = useCallback(() => console.log("stable clicked"), []);

  return (
    <>
      <button onClick={() => setCount(c => c + 1)}>Count: {count}</button>
      <Child label="Stable" onClick={stable} />
      <Child label="Inline" onClick={() => console.log("inline clicked")} />
    </>
  );
}
```
```text
First render:        render Stable, render Inline
Click Count button:  render Inline        <- Stable is skipped
```
**Why it matters:** `memo` compares props with `Object.is`. The inline arrow function is a new object each render, so `Inline` re-renders every time; `useCallback` keeps the reference the same.

### Practice
1. What is the difference between `app.Use`, `app.Run` and `app.Map` in the pipeline?
   **Answer:** `Use` adds middleware that can call `next`. `Run` adds terminal middleware (no `next`). `Map` branches the pipeline for a path prefix, e.g. `app.Map("/admin", adminApp => { ... });`.
2. Write a query for the third highest distinct salary using OFFSET.
   **Answer:**
   ```sql
   SELECT DISTINCT Salary FROM Employees
   ORDER BY Salary DESC
   OFFSET 2 ROWS FETCH NEXT 1 ROW ONLY;
   ```
3. Which keeps a `Child` memoized: `onClick={handle}` where `handle` is a plain function declared in the parent body, or the same function wrapped in `useCallback`?
   **Answer:** Only the `useCallback` version. The plain function is recreated on each parent render.
<!-- examples:end -->
