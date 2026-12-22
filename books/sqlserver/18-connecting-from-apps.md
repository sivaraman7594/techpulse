<!-- part: Cloud and Apps -->
# Connecting from Applications: Pooling, ORMs, Retry Logic, Python and .NET
> Reliable SQL Server applications reuse pooled connections, send correctly typed parameters, keep transactions short and retry transient failures.

## How a connection works
A client driver opens a TCP connection, negotiates TLS, authenticates and creates a **session** on the server. Opening a connection is expensive (several round trips), so drivers cache them in a **connection pool**.

```mermaid
sequenceDiagram
    participant App
    participant Pool
    participant Server as SQL Server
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

**How it flows — the implicit conversion trap**

```mermaid
flowchart LR
  A["App sends str or string<br/>as nvarchar"]:::input --> B["Predicate<br/>varchar Email = nvarchar @e"]:::step
  B --> C{"Type precedence<br/>which side converts?"}:::logic
  C -->|column side| D["CONVERT_IMPLICIT on every row<br/>index cannot seek"]:::warn
  D --> E["Index scan<br/>5M rows, about 600 ms"]:::warn
  A -.->|fix: typed varchar 100| F["Parameter matches column<br/>no conversion"]:::data
  F --> G["Index seek<br/>1 row, under 1 ms"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
nvarchar outranks varchar, so on SQL collations the whole column is converted before comparing. Declaring the parameter as varchar with the column length keeps the seek.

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

## Going deeper

### Observing connections from the server side
The server can tell you exactly who holds the sessions and whether the app is leaking:

```sql
SELECT s.program_name, s.host_name, s.login_name,
       COUNT(*) AS sessions,
       SUM(CASE WHEN r.session_id IS NULL THEN 1 ELSE 0 END) AS idle_sessions,
       SUM(CASE WHEN s.open_transaction_count > 0 THEN 1 ELSE 0 END) AS in_tran
FROM sys.dm_exec_sessions AS s
LEFT JOIN sys.dm_exec_requests AS r ON r.session_id = s.session_id
WHERE s.is_user_process = 1
GROUP BY s.program_name, s.host_name, s.login_name
ORDER BY sessions DESC;
```

```text
program_name  host_name  login_name  sessions  idle_sessions  in_tran
ShopApi       web-01     shop_app    100       97             41
ShopApi       web-02     shop_app    100       98             39
ReportSvc     rpt-01     rpt_ro      6         6              0
```

**How it flows — a connection leak exhausts the pool**

```mermaid
flowchart LR
  A["Request handler<br/>opens connection"]:::input --> B["Pool hands out<br/>physical connection"]:::step
  B --> C{"Code closes or disposes<br/>on every path?"}:::logic
  C -->|yes| D["Returned to pool<br/>sp_reset_connection on reuse"]:::data
  C -->|no, exception or missing using| E["Connection stays checked out<br/>often with open transaction"]:::warn
  E --> F["Pool reaches Max Pool Size 100<br/>sessions idle, in_tran > 0"]:::warn
  F --> G["New callers wait<br/>then timeout expired error"]:::warn
  D --> H["Healthy throughput"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Every code path must return the connection. A single missing dispose turns into a full pool, which the server sees as many sleeping sessions with open transactions.

Exactly 100 sessions per host with most idle and many `in_tran` is the textbook leak: a pool at `Max Pool Size`, connections returned dirty or never returned, transactions never committed. To see what an idle-in-transaction session last ran:

```sql
SELECT s.session_id, s.last_request_end_time, c.most_recent_sql_handle, t.text
FROM sys.dm_exec_sessions AS s
JOIN sys.dm_exec_connections AS c ON c.session_id = s.session_id
CROSS APPLY sys.dm_exec_sql_text(c.most_recent_sql_handle) AS t
WHERE s.open_transaction_count > 0 AND s.status = 'sleeping';
```

Also check what the client sent at login: `sys.dm_exec_sessions` columns `client_version`, `client_interface_name`, `is_resilient` (idle connection resiliency), and `sys.dm_exec_connections.encrypt_option`, `protocol_version` to confirm TLS and TDS 8.

### Pool internals and numbers
- Separate pools are created per connection string and per Windows identity; with integrated security impersonation each user gets a pool, which can quietly reach thousands of connections.
- `Min Pool Size` keeps connections warm. Pool pruning removes idle connections after about 4 to 8 minutes, down to Min.
- On creating a new pooled connection, cost is typically 5 to 30 ms on a LAN with TLS, 50 to 150 ms across regions, plus token acquisition for Entra. A reused pooled connection costs microseconds plus one `sp_reset_connection` flag piggybacked on the next request.
- Pool cleared after errors: SqlClient clears the pool for a given string when it detects a broken connection, which is why one failover may cause a flurry of reconnections.
- Size rule: `instances x Max Pool Size` must stay under server worker and session limits. Ten pods with default 100 means up to 1,000 sessions, but most apps need 10 to 30 concurrent connections each. Little's law: concurrent connections needed = requests per second x seconds each request holds a connection. At 500 rps with 20 ms hold time, you need about 10 connections.

Detect a leak in .NET with counters or event source `Microsoft.Data.SqlClient.EventSource` (NumberOfActiveConnections, NumberOfPooledConnections). In SqlClient you can also set `Pool Blocking Period`, and in code call `SqlConnection.ClearAllPools()` only in tests.

### Typed parameters and the implicit conversion trap, measured
```sql
CREATE TABLE dbo.Customer (CustomerId int IDENTITY PRIMARY KEY,
                           Email varchar(100) NOT NULL, CONSTRAINT UQ_Email UNIQUE (Email));
-- 5 million rows loaded

DECLARE @e nvarchar(100) = N'anna@example.com';
SELECT CustomerId FROM dbo.Customer WHERE Email = @e;
-- SQL collation (Latin1_General_CI_AS is Windows, so it can seek with a dynamic seek);
-- SQL_Latin1_General_CP1_CI_AS: Index Scan, 5M rows read, ~600 ms, warning CONVERT_IMPLICIT

DECLARE @v varchar(100) = 'anna@example.com';
SELECT CustomerId FROM dbo.Customer WHERE Email = @v;
-- Index Seek, 1 row read, <1 ms
```

On Windows collations the engine can still seek through a dynamic seek (higher cost), but on SQL collations it must convert the whole column. Find it from the plan cache:

```sql
SELECT TOP (10) qs.execution_count, qs.total_logical_reads / qs.execution_count AS avg_reads, st.text
FROM sys.dm_exec_query_stats AS qs
CROSS APPLY sys.dm_exec_query_plan(qs.plan_handle) AS p
CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) AS st
WHERE CAST(p.query_plan AS nvarchar(max)) LIKE N'%CONVERT_IMPLICIT%'
ORDER BY avg_reads DESC;
```

In .NET, `AddWithValue("@e", str)` infers nvarchar(length-of-value), so one SQL text produces a different parameter size per call and thus many plans (`nvarchar(16)`, `nvarchar(17)`, ...). Always specify the size: `cmd.Parameters.Add("@e", SqlDbType.VarChar, 100)`. In Dapper use `new DbString { Value = s, IsAnsi = true, Length = 100 }`. For Python, pyodbc `setinputsizes([(pyodbc.SQL_VARCHAR, 100, 0)])`.

### Table-valued parameters and bulk loading
Rather than sending 5,000 statements or building an `IN (...)` string with thousands of literals:

```csharp
var dt = new DataTable();
dt.Columns.Add("OrderId", typeof(int));
foreach (var id in ids) dt.Rows.Add(id);

await using var cmd = new SqlCommand(
    "SELECT o.OrderId, o.Total FROM dbo.[Order] o JOIN @ids i ON i.OrderId = o.OrderId", conn);
var p = cmd.Parameters.AddWithValue("@ids", dt);
p.SqlDbType = SqlDbType.Structured;
p.TypeName = "dbo.IntList";           // CREATE TYPE dbo.IntList AS TABLE (OrderId int PRIMARY KEY)
```

Typical numbers for inserting 1 million rows over a LAN: row-by-row `INSERT` with round trips about 8 to 15 minutes; batched `fast_executemany` or TVP about 20 to 60 seconds; `SqlBulkCopy` with `BatchSize` of 10,000 to 50,000 and a `TABLOCK` into a heap or minimally logged target about 5 to 15 seconds. `STRING_SPLIT` or a JSON parameter with `OPENJSON` are alternatives for simple lists. Note TVP cardinality is guessed as 1 row unless you add `OPTION (RECOMPILE)`, and the table type has no statistics beyond the primary key.

### Retry, EF Core and transactions in detail
EF Core's `EnableRetryOnFailure` forbids user-initiated transactions outside the strategy. Correct pattern:

```csharp
var strategy = db.Database.CreateExecutionStrategy();
await strategy.ExecuteAsync(async () =>
{
    await using var tx = await db.Database.BeginTransactionAsync();
    db.Orders.Add(order);
    await db.SaveChangesAsync();
    await tx.CommitAsync();
});
```

**How it flows — idempotent retry of a write**

```mermaid
flowchart TD
  A["Generate idempotency key<br/>client GUID"]:::input --> B["Execution strategy<br/>BEGIN, INSERT with key, COMMIT"]:::step
  B --> C{"Commit acknowledged?"}:::logic
  C -->|yes| D["Done<br/>row stored once"]:::output
  C -->|connection dropped| E["Wait with backoff and jitter<br/>retry whole transaction"]:::warn
  E --> F{"Unique index on key"}:::logic
  F -->|first attempt had committed| G["Error 2627 duplicate key<br/>treat as success"]:::data
  F -->|nothing stored yet| B
  G --> D
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The client cannot know whether a lost acknowledgement meant commit or rollback. The unique key makes the retry safe, because a duplicate proves the first attempt succeeded.

If the commit acknowledgement is lost (network drop after the server committed), a retry can duplicate the insert. Therefore add a unique idempotency key (a client-generated GUID in a unique index) and treat a duplicate key error 2627 as success for that key. To add custom transient errors: `errorNumbersToAdd: new[] { 1205 }` for deadlocks if you want automatic retry.

Command timeout versus connection timeout: `Connect Timeout` covers acquiring a connection (including waiting for the pool), `CommandTimeout` (30 s) only the command. Timeout error -2 on a command means the client cancelled via attention; the server then rolls back the open transaction, so do not assume a partial commit.

Idle connection resiliency: `ConnectRetryCount` default 1 and `ConnectRetryInterval` 10 seconds make SqlClient silently reconnect a broken idle connection (not mid-transaction or with session state like temp tables). Set both for Azure to reduce errors surfacing in the app.

### Python specifics
```python
import pyodbc, random, time

TRANSIENT = {40613, 40501, 49918, 49919, 49920, 10928, 10929, 1205}

def run_with_retry(fn, attempts=5):
    for i in range(attempts):
        try:
            return fn()
        except pyodbc.Error as e:
            code = int(e.args[1].split("(")[-1].split(")")[0]) if "(" in str(e.args[1]) else 0
            if i == attempts - 1 or code not in TRANSIENT:
                raise
            time.sleep(min(30, 0.2 * 2 ** i) * (0.5 + random.random()))
```

Decorating the function that contains the whole transaction (connect, execute, commit) keeps retries safe. For bulk insertion remember `fast_executemany` loads parameters into memory and has issues with `varchar(max)`, `None` in typed columns and Unicode lengths; test with `setinputsizes`. ODBC Driver 18 requires explicit trust of certificates, so `Encrypt=yes;TrustServerCertificate=yes` only for local dev; in containers mount the CA instead.

### Version notes
- SqlClient 5 and 6 add Entra `Active Directory Default`, token caching, `Encrypt=Strict` (TDS 8), and in 6 support for the SQL `vector` and `json` types; `SqlBulkCopy` also supports new types in recent versions.
- EF Core 8 and later: complex types, JSON column mapping, `ExecuteUpdate` improvements; EF Core 10 adds `vector` and `json` type mapping aligned with SQL Server 2025.
- SQL Server 2019 and later: Accelerated Database Recovery makes aborted client transactions rollback instantly, which softens the cost of timeouts.
- Azure SQL: connection policy Redirect requires outbound ports 11000 to 11999, otherwise use Proxy; gateways may reset idle connections after about 30 minutes, so `pool_recycle` below that.

### Interview angles
- "Pool exhausted but the DB is idle." A leak or `async` code that never disposes; verify via sessions grouped by program with open transactions.
- "Why one SQL text has many plans?" Parameter sizes (`AddWithValue`) or `SET` option differences; look at `sys.dm_exec_plan_attributes`.
- "How do you make a write retry safe?" Idempotency key plus unique constraint, retry the whole transaction.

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

Q: Why is AddWithValue with a string considered risky for plan cache and performance?
- [ ] It disables parameterization
- [x] It infers nvarchar with the length of each value, producing many plan variants and possible implicit conversions
- [ ] It forces a table scan on every call

Why: Parameter type and size are part of the plan cache key, so specify them explicitly to match the column.

Q: A retried INSERT may be duplicated after a network drop during commit. How do you make it safe?
- [ ] Increase the command timeout
- [x] Use a client-generated idempotency key under a unique constraint and treat duplicate-key as success
- [ ] Disable connection pooling

Why: The first attempt may have committed before the acknowledgement was lost, so retries must be detectable as duplicates.
