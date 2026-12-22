<!-- part: Performance -->
# Query Tuning: Sargability, Parameter Sniffing, Query Store and Intelligent QP
> Fast queries come from predicates the engine can seek on, plans that fit the parameters, and tools like Query Store and Intelligent Query Processing that detect and repair regressions.

## Tuning mindset
Tune what matters: find the queries that consume the most total resources (CPU, reads, duration times executions), measure before and after with logical reads and actual plans, and change one thing at a time. The cheapest fixes, in order, are usually: correct the query logic, make predicates sargable, add or adjust an index, fix statistics, then consider hints or plan forcing.

## Sargability
A predicate is **SARGable** (Search ARGument able) when the engine can use an index seek on it. Wrapping an indexed column in a function or expression forces a scan, because the index is sorted by the raw column value, not by the function's result.

| Non-sargable | Sargable rewrite |
|---|---|
| `WHERE YEAR(OrderDate) = 2026` | `WHERE OrderDate >= '2026-01-01' AND OrderDate < '2027-01-01'` |
| `WHERE LEFT(Name, 3) = 'Smi'` | `WHERE Name LIKE 'Smi%'` |
| `WHERE Total * 1.2 > 100` | `WHERE Total > 100 / 1.2` |
| `WHERE ISNULL(Status, 'N') = 'N'` | `WHERE Status = 'N' OR Status IS NULL` |
| `WHERE Name LIKE '%son'` | Full-text search, or a reversed computed column |
| `WHERE CAST(Id AS varchar(10)) = @s` | Convert the parameter, not the column |

**Implicit conversion** is a hidden sargability killer. When two types differ, the one with lower precedence is converted. If the column is `varchar` and the parameter `nvarchar` (the default for many ORMs, such as .NET strings), the *column* is converted for every row, and the index cannot seek (with a SQL collation). Match parameter types to column types exactly.

**How it flows — why a function on a column kills the seek**

```mermaid
flowchart TD
  A["Predicate<br/>WHERE YEAR(OrderDate) = 2026"]:::input --> B{"Is the indexed column bare?"}:::logic
  B -->|no, wrapped in function or converted| C["Index sorted by raw OrderDate<br/>not by YEAR of it"]:::warn
  C --> D["Evaluate function on every row<br/>Index Scan, millions of reads"]:::warn
  B -->|yes| E["Rewrite as range<br/>OrderDate >= 2026-01-01 AND < 2027-01-01"]:::step
  E --> F["Seek to first key, walk leaf pages<br/>until range ends"]:::data
  F --> G["Few reads, same rows"]:::output
  D -.->|rewrite the predicate| E
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Because the index is ordered by the stored value, only a predicate on that raw value can be seeked; move the math to the other side of the comparison.

Other patterns:
- `OR` across different columns often yields scans; consider `UNION ALL` of two seekable queries.
- Leading wildcards in `LIKE` cannot seek.
- `SELECT *` prevents covering indexes.
- Scalar functions in predicates or select lists can force row-by-row execution, though scalar UDF inlining (2019+) fixes many.

## Parameter sniffing
When a parameterized query or stored procedure compiles, the optimizer **sniffs** the parameter values and builds a plan optimal for them. That plan is cached and reused for later values.

```mermaid
sequenceDiagram
    participant App
    participant Optimizer
    participant Cache
    App->>Optimizer: EXEC GetOrders @Cust = 1 (few rows)
    Optimizer->>Cache: Store seek and lookup plan
    App->>Cache: EXEC GetOrders @Cust = 99 (millions of rows)
    Cache-->>App: Reuse seek and lookup plan (slow)
```

Sniffing is normally good: it gives accurate plans. The problem arises with **skewed data**, when one plan is excellent for typical values and terrible for others. Symptoms: the same procedure is sometimes instant, sometimes slow; a recompile or restart "fixes" it temporarily; the slow case disappears with different parameters.

Options, from least to most invasive:
1. **Parameter Sensitive Plan (PSP) optimization** (compat level 160+, SQL Server 2022 and Azure SQL): the engine creates multiple plan variants for a query with skewed parameter distribution and dispatches by value bucket. Works on equality predicates; no code change required.
2. `OPTION (RECOMPILE)`: a fresh plan every run, using the real values. Good for rarely executed, high-variance queries; costly for hot ones, since compile CPU adds up.
3. `OPTION (OPTIMIZE FOR (@p = value))` or `OPTIMIZE FOR UNKNOWN`: aims at a typical plan or average density.
4. Split the logic: route to different procedures or branches for known skew (large vs small customers), or use dynamic SQL where appropriate.
5. **Query Store plan forcing** or hints to pin a good plan.
6. Avoid copying a parameter to a local variable as a "fix": it hides the value and gives a density-based generic estimate.

Don't confuse sniffing with stale statistics or with plan cache eviction; confirm by comparing plans for good and bad parameter values.

**How it flows — handling a parameter sniffing problem**

```mermaid
flowchart TD
  A["Procedure sometimes fast,<br/>sometimes slow"]:::input --> B["Compare plans for good<br/>and bad parameter values"]:::step
  B --> C{"Different plans, skewed data?"}:::logic
  C -->|no| D["Look at stale stats or<br/>cache eviction instead"]:::step
  C -->|yes, sniffing| E{"Compat level 160+?"}:::logic
  E -->|yes| F["Parameter Sensitive Plan<br/>variants per value bucket"]:::data
  E -->|no| G["OPTION RECOMPILE or OPTIMIZE FOR<br/>or split into branches"]:::data
  F --> H{"Still regressing?"}:::logic
  G --> H
  H -->|yes| I["Query Store force good plan<br/>or Query Store hint"]:::warn
  H -->|no| J["Stable performance"]:::output
  I --> J
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
First prove the problem is sniffing, then pick the least invasive fix; forcing a plan is the safety net, not the design.

## Query Store
**Query Store** records queries, plans, runtime statistics and wait stats per time interval inside the user database, persisted across restarts. It is on by default for new databases in SQL Server 2022 and Azure SQL, with capture mode Auto and read-only replica support in 2022.

```sql
ALTER DATABASE Shop SET QUERY_STORE = ON
  (OPERATION_MODE = READ_WRITE, QUERY_CAPTURE_MODE = AUTO,
   MAX_STORAGE_SIZE_MB = 2048, INTERVAL_LENGTH_MINUTES = 30,
   WAIT_STATS_CAPTURE_MODE = ON);
```

**How it flows — Query Store capture to action**

```mermaid
flowchart LR
  A["Query executes<br/>plan compiled and run"]:::input --> B["Query Store capture<br/>query, plan, runtime stats, waits"]:::step
  B --> C["In-memory buffer<br/>flushed every interval"]:::data
  C --> D["Persisted in user database<br/>survives restart"]:::data
  D --> E["Reports and catalog views<br/>Regressed, Top Resource Consumers"]:::logic
  E --> F{"Plan regression?"}:::logic
  F -->|yes| G["sp_query_store_force_plan<br/>or automatic FORCE_LAST_GOOD_PLAN"]:::warn
  F -->|no| H["Keep monitoring"]:::output
  G --> I["Next compile reuses good plan"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Every execution is recorded per time interval, so a slower new plan can be spotted against its history and the earlier plan pinned.

Use the SSMS reports: **Top Resource Consuming Queries**, **Regressed Queries**, **Queries With Forced Plans**, **Tracked Queries** and **Query Wait Statistics**. Or query the catalog views `sys.query_store_query`, `sys.query_store_plan`, `sys.query_store_runtime_stats`.

### Plan forcing and hints
When a query had a good plan and then regressed, force the good plan:

```sql
EXEC sp_query_store_force_plan @query_id = 42, @plan_id = 107;
```

Forcing is a safety net, not a design. It can fail if the index disappears (check `last_force_failure_reason`), it pins a plan that may become wrong as data changes, and it hides the root cause. **Automatic tuning** (`FORCE_LAST_GOOD_PLAN`) can force the last good plan when it detects a regression and unforce if it stops helping, and Azure SQL can additionally manage indexes automatically.

**Query Store hints** (2022 and Azure SQL) attach query hints such as `RECOMPILE`, `MAXDOP 1` or `USE HINT` to a query by id without changing application code:

```sql
EXEC sys.sp_query_store_set_hints @query_id = 42, @query_hints = N'OPTION (MAXDOP 1)';
```

```mermaid
stateDiagram-v2
    [*] --> Normal
    Normal --> Regressed: New plan is slower
    Regressed --> Forced: Force last good plan
    Forced --> Reviewed: Fix root cause
    Reviewed --> Normal: Unforce
```

## Intelligent Query Processing (IQP)
IQP is a family of features that improve plans automatically, mostly gated on compatibility level (no code change). Highlights:

| Feature | What it does | Level |
|---|---|---|
| Batch mode on rowstore | Batch execution without columnstore | 150 |
| Adaptive joins | Chooses hash or nested loops at runtime from actual input rows | 140 / 150 |
| Memory grant feedback | Tunes grants across executions; percentile and persisted variants | 140 to 160 |
| Table variable deferred compilation | Uses actual row count | 150 |
| Scalar UDF inlining | Rewrites scalar functions as relational expressions | 150 |
| Interleaved execution | Real row counts for MSTVFs | 140 |
| Approximate query processing | APPROX_COUNT_DISTINCT, percentile approx | 120+ |
| Parameter Sensitive Plan optimization | Multiple plans per query | 160 |
| DOP feedback | Adjusts parallelism per query | 160 |
| CE feedback | Adjusts model assumptions per query | 160 |
| Optional parameter plan optimization | Handles `@p IS NULL OR col = @p` patterns | 170 (SQL Server 2025) |

Upgrade strategy: move to a new compatibility level with Query Store on, so regressions can be spotted and fixed by forcing the old plan.

## Other practical tips
- Use `SET NOCOUNT ON` in procedures to cut chatter.
- Avoid correlated scalar subqueries in SELECT lists over big sets; prefer joins or APPLY.
- Beware of "catch-all" queries `(@a IS NULL OR col = @a)`; use dynamic SQL with `sp_executesql` or `OPTION (RECOMPILE)`.
- Prefer set-based operations over cursors and row-by-row loops.
- Keep transactions short; tune the plan and the locking behaviour together.
- Use `MAXDOP` and cost threshold for parallelism sensibly: the default cost threshold of 5 is low for modern servers, often raised to 30 to 50.

## Common mistakes
- Fixing a slow query with `NOLOCK`, which hides a design issue and risks wrong results.
- Adding hints permanently without revisiting after data growth.
- Using local variables to "prevent sniffing".
- Forcing plans without monitoring for failure.
- Ignoring ORM parameter types.

## Going deeper

### Proving an implicit conversion on a real server
The plan XML warns about conversions, but you can also hunt for them across the whole plan cache. The warning lives in the `PlanAffectingConvert` element, so a plan-cache search finds the offenders:

```sql
WITH XMLNAMESPACES (DEFAULT 'http://schemas.microsoft.com/sqlserver/2004/07/showplan')
SELECT TOP (20)
       DB_NAME(t.dbid)                      AS db,
       qs.execution_count,
       qs.total_worker_time / 1000          AS total_cpu_ms,
       cp.query_plan.value('(//PlanAffectingConvert/@ConvertIssue)[1]', 'varchar(40)') AS issue,
       cp.query_plan.value('(//PlanAffectingConvert/@Expression)[1]',  'nvarchar(400)') AS expr,
       t.text
FROM sys.dm_exec_query_stats AS qs
CROSS APPLY sys.dm_exec_query_plan(qs.plan_handle) AS cp
CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle)    AS t
WHERE cp.query_plan.exist('//PlanAffectingConvert') = 1
ORDER BY qs.total_worker_time DESC;
```

```text
db    exec_count  total_cpu_ms  issue             expr
Shop  482113      9128345       Seek Plan         CONVERT_IMPLICIT(nvarchar(50),[c].[Email],0)=[@1]
```

`Seek Plan` means the conversion defeated a seek; `Cardinality Estimate` means only estimates were affected. Typical numbers: a seek on a 50 million row table reads 3 to 4 pages, the scan caused by an nvarchar parameter against a varchar column reads about 400,000 pages, a 100,000x difference. Note the exception: with a Windows (non-SQL) collation, or when the column is `nvarchar` and the parameter `varchar`, the *parameter* is converted and the seek survives. Always check the direction, since precedence (nvarchar above varchar, int above smallint) decides who gets converted. Parsing the plan cache is expensive, so run it off-peak.

### A parameter-sniffing reproduction you can run
```sql
CREATE TABLE dbo.Orders (OrderId int IDENTITY PRIMARY KEY, CustomerId int NOT NULL, Total money NOT NULL, Pad char(200) NOT NULL DEFAULT 'x');
CREATE INDEX IX_Orders_Customer ON dbo.Orders (CustomerId);
-- 1,000,000 rows: customer 1 owns 900,000 of them, customers 2..100001 own one row each
GO
CREATE OR ALTER PROCEDURE dbo.usp_GetOrders @c int AS
    SELECT OrderId, Total, Pad FROM dbo.Orders WHERE CustomerId = @c;
GO
SET STATISTICS IO ON;
DBCC FREEPROCCACHE;                 -- test server only
EXEC dbo.usp_GetOrders @c = 2;      -- compiles seek + key lookup
EXEC dbo.usp_GetOrders @c = 1;      -- reuses it
```

```text
-- @c = 2 : logical reads 4
-- @c = 1 : logical reads 2,712,408   (900,000 key lookups, ~3 reads each)
-- Reverse order of first call: scan, logical reads 28,950 for BOTH values
```

The pivot is the **tipping point**: a lookup plan costs roughly one random read per row, a scan reads every page once, so the optimizer switches when rows exceed about 25 to 33 percent of the table's *pages* (not rows). Wide tables tip earlier in row terms. Memorize that rule; interviewers love it.

Inspect what the plan was compiled for versus what ran:

```sql
SELECT qs.execution_count, qs.last_logical_reads, qs.min_logical_reads, qs.max_logical_reads
FROM sys.dm_exec_procedure_stats AS qs
WHERE qs.object_id = OBJECT_ID('dbo.usp_GetOrders');
-- A max_logical_reads of 1000x the min is the sniffing fingerprint.
```

In the actual plan's Properties pane, `Parameter Compiled Value` versus `Parameter Runtime Value` shows the mismatch directly.

### How PSP optimization actually works
For eligible queries (equality predicate on a column with a skewed histogram, compat 160), the first compile produces a **dispatcher plan**. It reads the histogram, defines up to three boundaries (low, medium, high) and compiles a **query variant** per bucket on demand. In Query Store these appear as child queries linked through `sys.query_store_query_variant`, with `query_variant_query_id` and `dispatcher_plan_id`. Gotchas:
- Only one predicate per query is used for dispatch, and it must be a simple equality against a parameter on a column with a statistics histogram.
- Inequality predicates, temporary tables and some `OPTION` hints disable it; the plan XML then shows `NonParallelPlanReason` or `PspUnsupportedReason`-style attributes.
- Variants multiply plan cache entries and Query Store rows by up to 3.
- The trigger is detected skew: uniform columns are left alone. In SQL Server 2025 compat 170, optional-parameter plan optimization (OPPO) extends the idea to the `@p IS NULL OR col = @p` pattern, which PSP never covered.

```mermaid
flowchart TD
    Q["EXEC usp_GetOrders @c"] --> D["Dispatcher plan reads histogram"]
    D -->|"low bucket"| V1["Variant 1: seek and lookup"]
    D -->|"medium bucket"| V2["Variant 2: seek or hash"]
    D -->|"high bucket"| V3["Variant 3: scan"]
    V1 --> R["Result"]
    V2 --> R
    V3 --> R
```

### Query Store in practice
Query Store captures the wanted data without extra plumbing; the queries below answer the two questions asked most: "what is expensive" and "what regressed".

```sql
-- Top 5 by total CPU over the last 24 hours
SELECT TOP (5) q.query_id, qt.query_sql_text,
       SUM(rs.count_executions)                          AS execs,
       SUM(rs.avg_cpu_time * rs.count_executions) / 1000 AS total_cpu_ms,
       COUNT(DISTINCT p.plan_id)                         AS plans
FROM sys.query_store_query AS q
JOIN sys.query_store_query_text AS qt ON qt.query_text_id = q.query_text_id
JOIN sys.query_store_plan AS p ON p.query_id = q.query_id
JOIN sys.query_store_runtime_stats AS rs ON rs.plan_id = p.plan_id
JOIN sys.query_store_runtime_stats_interval AS i ON i.runtime_stats_interval_id = rs.runtime_stats_interval_id
WHERE i.start_time > DATEADD(HOUR, -24, SYSUTCDATETIME())
GROUP BY q.query_id, qt.query_sql_text
ORDER BY total_cpu_ms DESC;

-- Queries with more than one plan whose slowest plan is 5x the fastest
SELECT q.query_id, MIN(rs.avg_duration) AS best_us, MAX(rs.avg_duration) AS worst_us
FROM sys.query_store_query AS q
JOIN sys.query_store_plan AS p ON p.query_id = q.query_id
JOIN sys.query_store_runtime_stats AS rs ON rs.plan_id = p.plan_id
GROUP BY q.query_id
HAVING COUNT(DISTINCT p.plan_id) > 1 AND MAX(rs.avg_duration) > 5 * MIN(rs.avg_duration);
```

Durations are in microseconds. Operational rules of thumb:
- Capture mode `AUTO` ignores trivial and one-off queries; `ALL` on an ad-hoc-heavy workload fills the store fast. Use `CUSTOM` to set execution-count and CPU thresholds.
- Budget roughly 1 to 3 percent CPU overhead; a store that hits `MAX_STORAGE_SIZE_MB` flips to READ_ONLY and silently stops collecting. Check `actual_state_desc` versus `desired_state_desc` in `sys.database_query_store_options`.
- On readable secondaries (2022) Query Store data is collected on the secondary independently.
- The `Regressed Queries` report compares a recent window to history; plan forcing there calls the same `sp_query_store_force_plan`.
- Forced plan failures show in `sys.query_store_plan.last_force_failure_reason` (for example `NO_INDEX`, `NO_PLAN`) and `force_failure_count`.

### Version notes
| Version | Tuning-relevant change |
|---|---|
| 2016 | Query Store introduced; `USE HINT` query hint |
| 2017 | Automatic tuning (last good plan), adaptive joins, interleaved execution |
| 2019 | Batch mode on rowstore, scalar UDF inlining, deferred table variable compilation, `OPTIMIZE_FOR_SEQUENTIAL_KEY` |
| 2022 | PSP, Query Store hints, DOP and CE feedback, persisted memory grant feedback, QS on by default and on replicas |
| 2025 | Optional parameter plan optimization, Query Store on by default stays, further feedback features |
| Azure SQL | Gets features first; automatic tuning is on by default for many tiers |

### Edge cases and gotchas
- `OPTION (RECOMPILE)` embeds literal values, so the optimizer can simplify `@p IS NULL OR col = @p` into a clean seek; it also lets the *parameter embedding optimization* remove dead branches. That is why it is the standard fix for catch-all queries.
- `OPTIMIZE FOR UNKNOWN` uses the density vector (average rows per value), which is wrong for both the tiny and the huge customer.
- A scalar UDF is inlined only if it avoids `WHILE`, time-dependent functions such as `GETDATE()` in some cases, and `EXECUTE`; check `sys.sql_modules.is_inlineable`.
- Plan forcing by `plan_id` is skipped if the query hash differs after a schema change; re-check after deployments.
- Trace flag 4136 disables sniffing instance-wide, a blunt tool; the database scoped `PARAMETER_SNIFFING = OFF` is equivalent per database and should be a last resort.
- Cost threshold for parallelism is compared with the *estimated serial cost*, so a query with an underestimated plan stays serial even when its real work is large.

### Senior interview angles
1. "A procedure is fast in SSMS and slow from the app." Different `SET ARITHABORT` options produce different plan cache keys, so SSMS compiles its own plan with another parameter. Compare `sys.dm_exec_plan_attributes` `set_options`, then look for sniffing.
2. "Why is a missing index not always the answer?" Because the predicate may be non-sargable, the conversion may be implicit, or the stats stale; an index that cannot be seeked just adds write cost.
3. "How do you roll out a compat-level upgrade safely?" Enable Query Store on the old level, capture a baseline for at least a business cycle, change the level, use the Regressed Queries report, force old plans where needed, then fix and unforce.
4. "What would you check before forcing a plan?" That it is reproducible, the index exists, the forced plan is not dependent on a one-off parameter value, and that someone owns removal of the force.

## Key points
- Make predicates sargable: leave indexed columns bare and match data types to avoid implicit conversions.
- Parameter sniffing is a feature; it hurts only with skewed data and reused plans.
- PSP optimization, RECOMPILE, OPTIMIZE FOR and query splitting are the main fixes.
- Query Store keeps plan and runtime history, enabling regression detection.
- Plan forcing and Query Store hints are stopgaps with failure modes; fix the root cause.
- Automatic tuning can force the last good plan on regression.
- Intelligent QP features arrive through compatibility levels, so upgrade with Query Store enabled.
- Measure logical reads and actual plans for every change.

## Quiz
Q: Why is `WHERE YEAR(OrderDate) = 2026` a performance problem?
- [ ] YEAR is deprecated
- [x] The function on the column prevents an index seek on OrderDate
- [ ] It returns wrong results

Why: Indexes are ordered by the raw column; wrapping it in a function forces evaluation per row.

Q: What is parameter sniffing?
- [ ] Logging parameter values
- [x] Compiling a plan using the parameter values of the first execution and reusing it
- [ ] Encrypting parameters

Why: The cached plan reflects the sniffed values, which is a problem only when later values have very different row counts.

Q: Which feature gives multiple plans for one parameterized query based on skewed values?
- [ ] Optimize for unknown
- [x] Parameter Sensitive Plan optimization
- [ ] Adaptive joins

Why: PSP (compat level 160+) creates variant plans dispatched by value ranges.

Q: What is the best use of Query Store plan forcing?
- [ ] Permanent replacement for indexing
- [x] A safety net to restore a known good plan after a regression while you find the cause
- [ ] Disabling statistics

Why: Forced plans can fail or become outdated, so they are a stopgap.

Q: A stored procedure runs in 20 ms in SSMS but 30 seconds from the application. What is a classic first check?
- [ ] The network cable
- [x] Different SET options (such as ARITHABORT) give separate plan cache entries, so compare plans and sniffed values
- [ ] SSMS uses a faster storage engine

Why: The app and SSMS can compile different plans for different sniffed parameters because their SET options differ.

Q: Roughly when does the optimizer abandon seek plus key lookup for a scan on a non-covering index?
- [ ] When more than 90 percent of rows match
- [x] When the matching rows approach about a quarter to a third of the table's page count
- [ ] Always after 1,000 rows

Why: Each lookup costs about a random page read, so the tipping point is a fraction of the pages, not of the rows.
