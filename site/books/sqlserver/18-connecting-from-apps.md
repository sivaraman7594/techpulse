<!-- part: Cloud and Apps -->
# Connecting from Applications: Pooling, ORMs, Retry Logic, Python and .NET
> Reliable SQL Server applications reuse pooled connections, send correctly typed parameters, keep transactions short and retry transient failures.

## How a connection works
A client driver opens a TCP connection, negotiates TLS, authenticates and creates a **session** on the server. Opening a connection is expensive (several round trips), so drivers cache them in a **connection pool**.

```mermaid
sequenceDiagram
    participant App
    participant Pool
    participant Server as "SQL Server"
    App->>Pool: Open (connection string)
    alt Idle connection available
        Pool-->>App: Reuse physical connection
    else None idle and below Max Pool Size
        Pool->>Server: Create connection
        Server-->>Pool: Session ready
        Pool-->>App: New connection
    end
    App->>Server: Execute commands
    App->>Pool: Close or Dispose (returns to pool)
```

Common drivers: **Microsoft.Data.SqlClient** (.NET), **ODBC Driver 18 for SQL Server** (used by pyodbc, PHP, others), **mssql-python** (Microsoft's Python driver), **JDBC** (`mssql-jdbc`), and Node `tedious`/`mssql`. Use current drivers; Driver 18 and modern SqlClient default to **Encrypt=True** (mandatory), so servers need a trusted certificate or you must set `TrustServerCertificate=True` for development only.

## Connection strings
```text
Server=tcp:myserver.database.windows.net,1433;Database=Shop;
Authentication=Active Directory Default;Encrypt=True;
Connection Timeout=30;Application Name=ShopApi;
```

Important keywords: `Encrypt`, `TrustServerCertificate`, `Application Name` (shows in DMVs and Query Store attribution), `ApplicationIntent=ReadOnly` (read-scale routing), `MultiSubnetFailover=True` (AGs and FCIs), `Min/Max Pool Size`, `Connect Timeout`, `ConnectRetryCount` / `ConnectRetryInterval` (idle connection resiliency), and `MultipleActiveResultSets`. Store secrets in a vault; prefer **Entra authentication with managed identity** over passwords.

## Connection pooling rules
- Pools are keyed by the **exact connection string** (and identity). Different strings, including different `Application Name` or per-user credentials, create separate pools.
- Default Max Pool Size is 100. When all are in use, callers wait up to the connect timeout, then fail with a timeout error: "timeout expired. The timeout period elapsed prior to obtaining a connection from the pool".
- **Always** release connections promptly: `using`/`await using` in C#, `with` or `try/finally` in Python. A leak (missing close) exhausts the pool.
- Open late, close early; do not hold a connection while doing slow non-database work.
- Pooled reuse resets session state via `sp_reset_connection`; temp tables and `SET` options from earlier use do not persist, but isolation level handling can surprise.
- Size the sum across all app instances, so the total stays well below server limits (worker threads, and Azure per-tier session limits).
- With many app instances against Azure SQL, consider **Hyperscale** and connection policy awareness.

## Parameters and typing
Send **parameterized** commands: prevents injection and enables plan reuse. Match parameter types to column types exactly, particularly strings. ORMs and drivers often send .NET `string` or Python `str` as `nvarchar`, which against `varchar` columns causes implicit conversion and index scans (see the tuning chapter). Specify type and length explicitly, or map columns as `varchar`/non-unicode in the ORM (`IsUnicode(false)` in EF Core, `String(..)` with `mssql.VARCHAR` in SQLAlchemy). Avoid sending hundreds of literal-distinct SQL strings, which bloat the plan cache; set `Optimize for ad hoc workloads` only as a mitigation.

## Retry logic for transient faults
In the cloud, and in AG failovers, brief errors are normal. Apps must **retry** idempotent operations with **exponential backoff and jitter**, and cap attempts.

Typical transient errors for Azure SQL: 40613 (database unavailable), 40501 (service busy), 49918/49919/49920 (resource limits), 4060, 10928/10929 (resource limit), 10053/10054/10060 (network), 40197 and 40540 (processing errors), and during serverless resume. For deadlock victims use 1205 and for snapshot conflicts 3960; retry the *entire transaction*.

```mermaid
flowchart TD
    A["Execute operation"] --> B{"Success?"}
    B -- "yes" --> Z["Done"]
    B -- "no" --> C{"Transient error?"}
    C -- "no" --> F["Fail and log"]
    C -- "yes" --> D{"Attempts left?"}
    D -- "no" --> F
    D -- "yes" --> E["Wait with exponential backoff and jitter"]
    E --> A
```

Rules: retry the whole unit of work (not a single statement in the middle of a transaction); only retry safe or idempotent operations (use idempotency keys for inserts); set sensible command timeouts (default 30 seconds) and do not mask real query problems with retries; combine with circuit breakers under sustained failure.

## .NET and Entity Framework Core
Raw ADO.NET with `Microsoft.Data.SqlClient`:

```csharp
await using var conn = new SqlConnection(cs);
await conn.OpenAsync();
await using var cmd = new SqlCommand(
    "SELECT OrderId, Total FROM dbo.[Order] WHERE CustomerId = @c", conn);
cmd.Parameters.Add("@c", SqlDbType.Int).Value = customerId;
await using var rdr = await cmd.ExecuteReaderAsync();
while (await rdr.ReadAsync()) { /* map */ }
```

EF Core is an ORM that maps classes to tables, translates LINQ into SQL, and tracks changes.

```csharp
services.AddDbContext<ShopContext>(o =>
    o.UseSqlServer(cs, sql => sql.EnableRetryOnFailure(
        maxRetryCount: 5, maxRetryDelay: TimeSpan.FromSeconds(30), errorNumbersToAdd: null)));
```

- `EnableRetryOnFailure` installs an **execution strategy** that retries transient faults; user-started transactions must be wrapped with `strategy.ExecuteAsync(...)` so the whole unit retries.
- Use `AsNoTracking()` for read-only queries, project with `Select` to fetch only needed columns, and avoid N+1 queries with `Include` or projection (watch for cartesian explosion; use `AsSplitQuery()` when appropriate).
- Prefer set-based `ExecuteUpdateAsync` and `ExecuteDeleteAsync` (EF 7+) over loading entities to modify them.
- Use compiled queries and pooling (`AddDbContextPool`) for hot paths; keep contexts short-lived (one per unit of work).
- Inspect generated SQL (`ToQueryString()`, logging) and check plans; use migrations for schema changes, and review generated scripts before production.
- Concurrency: use a `rowversion` property as a concurrency token (`IsRowVersion()`) for optimistic locking, and handle `DbUpdateConcurrencyException`.

## Python: pyodbc and SQLAlchemy
```python
import pyodbc

cs = ("Driver={ODBC Driver 18 for SQL Server};Server=tcp:myserver,1433;"
      "Database=Shop;Authentication=ActiveDirectoryMsi;Encrypt=yes;")

with pyodbc.connect(cs, timeout=30) as conn:          # commits or rolls back on exit
    cur = conn.cursor()
    cur.execute("SELECT OrderId, Total FROM dbo.[Order] WHERE CustomerId = ?", customer_id)
    for row in cur.fetchall():
        print(row.OrderId, row.Total)
```

Tips: pyodbc defaults to `autocommit=False`, so uncommitted work holds locks until `commit()`; `with` on the connection commits on success but does **not** close it. Use `cursor.fast_executemany = True` for bulk inserts, which sends batches rather than row by row. pyodbc's built-in pooling is controlled by ODBC settings (`pyodbc.pooling`, on by default).

SQLAlchemy adds an engine with its own pool and an ORM:

```python
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL

url = URL.create("mssql+pyodbc", query={
    "odbc_connect": cs})
engine = create_engine(url, pool_size=10, max_overflow=5,
                       pool_pre_ping=True, pool_recycle=1800, fast_executemany=True)

with engine.begin() as conn:                      # transaction scope
    rows = conn.execute(text("SELECT TOP 5 * FROM dbo.Customer WHERE CountryCode = :c"),
                        {"c": "DE"}).all()
```

- `pool_pre_ping=True` tests a connection before use, discarding dead ones after failovers or idle timeouts; `pool_recycle` retires old connections (Azure closes idle ones after a while).
- Use bound parameters (`:name`) always; map `String` columns to `VARCHAR` where appropriate to avoid nvarchar conversion.
- Add retry using `tenacity` or similar around the whole transaction function.
- For async apps, use `aioodbc` or SQLAlchemy async with `mssql+aioodbc`.
- Microsoft's `mssql-python` driver offers a native, DDBC-based alternative without a separate ODBC install, following the same DB-API style.

## Application design tips
- Keep transactions short, avoid user interaction within them, and use `SET XACT_ABORT ON` in procedures.
- Use **bulk APIs** (`SqlBulkCopy`, BCP, `fast_executemany`, table-valued parameters) for volume loads.
- Page results; do not fetch millions of rows into memory (streaming readers).
- Set `Application Name` and use query tags so DBAs can attribute workload.
- Route read-only work with `ApplicationIntent=ReadOnly` when replicas exist, accepting replica lag.
- Log correlation IDs and the SQL error number, and surface timeouts distinctly from deadlocks.

## Common mistakes
- Forgetting to dispose connections (pool exhaustion).
- Implementing a connection singleton shared across threads instead of using the pool.
- Unbounded retries or retrying non-idempotent writes.
- Unicode parameters against varchar columns.
- Long-lived EF `DbContext` with growing tracked entities.
- Treating `TrustServerCertificate=True` as a production setting.

## Key points
- Pooling reuses physical connections keyed by connection string; always close or dispose promptly.
- Pool exhaustion usually means leaks or long-held connections, not too small a pool.
- Use parameters, with types matching columns, to prevent injection and implicit conversions.
- Retry transient faults with backoff and jitter, and retry the whole transaction, only for idempotent work.
- EF Core: EnableRetryOnFailure, AsNoTracking, projections, avoid N+1, rowversion for concurrency.
- pyodbc: parameters with ?, explicit commit, fast_executemany for bulk work.
- SQLAlchemy: pool_pre_ping, pool_recycle and engine.begin for transactions.
- Prefer Entra and managed identities over embedded passwords, and keep encryption on.

## Quiz
Q: What typically causes "timeout expired ... obtaining a connection from the pool"?
- [ ] Wrong password
- [x] All pooled connections are in use, often from leaks or long-held connections
- [ ] A missing index

Why: The pool reached its maximum and the caller waited until the timeout.

Q: Why can sending a Python str parameter against a varchar column hurt performance?
- [ ] str is too long
- [x] It is sent as nvarchar, causing implicit conversion that can prevent index seeks
- [ ] It disables pooling

Why: Type mismatch makes the column side convert, turning a seek into a scan under SQL collations.

Q: What should be retried after a deadlock (1205)?
- [ ] Only the last statement
- [x] The entire transaction
- [ ] Nothing

Why: The victim's whole transaction was rolled back, so the complete unit of work must be repeated.

Q: What does SQLAlchemy's pool_pre_ping do?
- [ ] Prepares statements
- [x] Tests a pooled connection before use and replaces dead ones
- [ ] Increases pool size

Why: It protects against stale connections after failovers or idle timeouts.
