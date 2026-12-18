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

## Query Store
**Query Store** records queries, plans, runtime statistics and wait stats per time interval inside the user database, persisted across restarts. It is on by default for new databases in SQL Server 2022 and Azure SQL, with capture mode Auto and read-only replica support in 2022.

```sql
ALTER DATABASE Shop SET QUERY_STORE = ON
  (OPERATION_MODE = READ_WRITE, QUERY_CAPTURE_MODE = AUTO,
   MAX_STORAGE_SIZE_MB = 2048, INTERVAL_LENGTH_MINUTES = 30,
   WAIT_STATS_CAPTURE_MODE = ON);
```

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
    Normal --> Regressed: "New plan is slower"
    Regressed --> Forced: "Force last good plan"
    Forced --> Reviewed: "Fix root cause"
    Reviewed --> Normal: "Unforce"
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
