<!-- part: Foundations -->
# Grouping, CTEs and Window Functions
> Aggregation collapses rows, CTEs structure complex queries, and window functions calculate across related rows without collapsing them.

## GROUP BY and aggregates
`GROUP BY` partitions rows into groups and produces one output row per group. Every column in SELECT must be either grouped or inside an aggregate.

```sql
SELECT CustomerId,
       COUNT(*)            AS OrderCount,
       SUM(Total)          AS Revenue,
       AVG(Total)          AS AvgOrder,
       MAX(OrderDate)      AS LastOrder
FROM dbo.[Order]
WHERE OrderDate >= '2026-01-01'
GROUP BY CustomerId
HAVING SUM(Total) > 10000;
```

- `WHERE` filters rows **before** grouping; `HAVING` filters groups **after**.
- Aggregates ignore NULLs, except `COUNT(*)`. `COUNT(col)` counts non-null values; `COUNT(DISTINCT col)` counts distinct non-null values.
- `SUM` of an `int` column can overflow int; cast to bigint or decimal first.
- `AVG` of integers performs integer division on the result type; cast to decimal for fractional averages.
- Useful extras: `STRING_AGG(Name, ', ') WITHIN GROUP (ORDER BY Name)`, `APPROX_COUNT_DISTINCT` for fast estimates on huge sets.

The engine implements grouping with a **stream aggregate** (input sorted on group keys, for example from an index) or a **hash aggregate** (builds a hash table). Having an index ordered on the grouping columns can eliminate sorting.

## ROLLUP, CUBE and GROUPING SETS
These produce subtotals in one pass.

```sql
SELECT Region, Product, SUM(Amount) AS Sales,
       GROUPING(Region) AS IsRegionTotal
FROM dbo.Sales
GROUP BY ROLLUP (Region, Product);
```

- `ROLLUP (a, b)` gives (a,b), (a), and the grand total.
- `CUBE (a, b)` gives all combinations.
- `GROUPING SETS` lets you list exact combinations.
- `GROUPING()` distinguishes a subtotal NULL from a real NULL.

## Common table expressions
A **CTE** is a named, temporary result set defined with `WITH` and visible only to the next statement.

```sql
WITH RecentOrders AS (
    SELECT CustomerId, SUM(Total) AS Spend
    FROM dbo.[Order]
    WHERE OrderDate >= DATEADD(MONTH, -3, SYSUTCDATETIME())
    GROUP BY CustomerId
)
SELECT c.FullName, r.Spend
FROM RecentOrders AS r
JOIN dbo.Customer AS c ON c.CustomerId = r.CustomerId
WHERE r.Spend > 500;
```

Important facts:
- A non-recursive CTE is **not materialized**. It is expanded inline like a view, so referencing it twice runs its logic twice. If the result is expensive and reused, put it into a `#temp` table.
- A CTE improves readability and lets you build queries stepwise, but it is not an optimization fence.
- The statement before `WITH` must end with a semicolon; make a habit of terminating all statements.

### Recursive CTEs
Recursive CTEs walk hierarchies such as org charts and bills of materials.

```sql
WITH Org AS (
    SELECT EmployeeId, ManagerId, FullName, 0 AS Depth
    FROM dbo.Employee WHERE ManagerId IS NULL          -- anchor
    UNION ALL
    SELECT e.EmployeeId, e.ManagerId, e.FullName, o.Depth + 1
    FROM dbo.Employee AS e
    JOIN Org AS o ON e.ManagerId = o.EmployeeId        -- recursive member
)
SELECT * FROM Org
OPTION (MAXRECURSION 100);
```

```mermaid
flowchart TD
    A["Anchor member runs once"] --> B["Recursive member joins to previous output"]
    B --> C{"New rows produced?"}
    C -- "yes" --> B
    C -- "no" --> D["Return union of all iterations"]
```

The default recursion limit is 100 levels; a cycle in the data causes an error at the limit. Track a path or depth column to detect cycles.

## Window functions
A window function computes a value for each row using a set of related rows (the **window**) defined by `OVER`. Unlike `GROUP BY`, rows are not collapsed.

```sql
function(...) OVER (
    PARTITION BY ...      -- groups (optional)
    ORDER BY ...          -- ordering inside the partition
    ROWS BETWEEN ... AND ...   -- frame (optional)
)
```

```mermaid
flowchart LR
    R["Input rows"] --> P["PARTITION BY splits into groups"]
    P --> O["ORDER BY sorts each partition"]
    O --> F["Frame selects rows for each row"]
    F --> V["Function value added as new column"]
```

### Ranking
| Function | Behaviour on ties |
|---|---|
| ROW_NUMBER() | Unique sequence, arbitrary among ties |
| RANK() | Same rank, gaps follow |
| DENSE_RANK() | Same rank, no gaps |
| NTILE(n) | Splits into n buckets |

Classic "top row per group":

```sql
WITH Ranked AS (
    SELECT CustomerId, OrderId, OrderDate,
           ROW_NUMBER() OVER (PARTITION BY CustomerId
                              ORDER BY OrderDate DESC, OrderId DESC) AS rn
    FROM dbo.[Order]
)
SELECT CustomerId, OrderId, OrderDate FROM Ranked WHERE rn = 1;
```
You cannot filter on a window function in the same SELECT's WHERE, hence the CTE. (SQL Server has no QUALIFY clause.) An index on `(CustomerId, OrderDate DESC)` lets the engine avoid a sort.

### Aggregates over windows, running totals and moving averages
```sql
SELECT OrderDate, Total,
       SUM(Total) OVER (ORDER BY OrderDate, OrderId
                        ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS RunningTotal,
       AVG(Total) OVER (ORDER BY OrderDate, OrderId
                        ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS Avg7
FROM dbo.[Order];
```

Always specify `ROWS` explicitly. When you give `ORDER BY` without a frame, the default is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, which treats ties as peers and is far slower because it spools to disk, and it also gives surprising results with duplicate order values.

### Offset and value functions
- `LAG(col, n, default)` and `LEAD(col, n, default)` read previous or next rows, ideal for change detection and gaps.
- `FIRST_VALUE`, `LAST_VALUE` (watch the default frame; use `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`).
- `PERCENT_RANK`, `CUME_DIST`, `PERCENTILE_CONT` for distributions.
- SQL Server 2022 added the `WINDOW` clause for naming a window used by several functions, plus `IGNORE NULLS` / `RESPECT NULLS` for `FIRST_VALUE`/`LAST_VALUE`, and `DATE_BUCKET` / `GENERATE_SERIES` helpers.

```sql
SELECT OrderDate, Total,
       LAG(Total) OVER w AS Prev,
       Total - LAG(Total) OVER w AS Delta
FROM dbo.[Order]
WINDOW w AS (ORDER BY OrderDate, OrderId);
```

## Performance notes
- Windows with `PARTITION BY` and `ORDER BY` need sorted input. A **POC index** (Partition, Order, Cover) avoids the Sort operator.
- Batch mode on rowstore (2019+) speeds window aggregates considerably, even without columnstore indexes.
- Many window functions with different `OVER` clauses add multiple sorts; align partitions where possible.

## Common mistakes
- Putting non-aggregated columns in SELECT without grouping them.
- Using `HAVING` for conditions that belong in `WHERE`.
- Assuming a CTE is cached; it is not.
- Forgetting a tiebreaker in `ROW_NUMBER` ordering, giving non-deterministic results.
- Using default frames and getting RANGE semantics.
- Recursive CTE with cycles and no `MAXRECURSION` strategy.

## Key points
- WHERE filters rows before grouping; HAVING filters groups after.
- Aggregates skip NULLs except COUNT(*); watch integer overflow and integer division.
- ROLLUP, CUBE and GROUPING SETS compute subtotals in a single pass.
- A non-recursive CTE is inlined, not materialized; use temp tables to reuse expensive results.
- Recursive CTEs have an anchor and recursive member and a MAXRECURSION limit.
- Window functions keep row detail and compute across a PARTITION BY / ORDER BY / frame.
- Specify ROWS frames explicitly for running totals.
- A supporting index on partition and order columns removes sorts.

## Quiz
Q: What is the main difference between GROUP BY and a window function?
- [ ] Window functions only work on numbers
- [x] Window functions keep every input row while computing across a window
- [ ] GROUP BY keeps all rows

Why: GROUP BY collapses rows per group, while OVER adds computed values to each original row.

Q: If a CTE is referenced twice in a query, what typically happens?
- [ ] It is executed once and cached automatically
- [x] Its definition is expanded each time and can run twice
- [ ] The query fails

Why: CTEs are inline definitions, not materialized results; use a temp table to compute once.

Q: Which frame should you state explicitly for a running total?
- [ ] RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
- [x] ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
- [ ] No frame is ever needed

Why: ROWS avoids the slower, tie-sensitive default RANGE frame used when only ORDER BY is given.

Q: How do you keep only the newest order per customer using window functions?
- [ ] Filter ROW_NUMBER in the WHERE of the same SELECT
- [x] Compute ROW_NUMBER in a CTE or subquery, then filter rn = 1 outside
- [ ] Use GROUP BY with ROW_NUMBER

Why: Window functions are evaluated after WHERE, so the filter must be applied in an outer query.
