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

**How it flows — GROUP BY with WHERE and HAVING**

```mermaid
flowchart LR
  A["Order rows<br/>1M rows"]:::input --> B["WHERE OrderDate >= 2026-01-01<br/>filter rows first"]:::logic
  B --> C{"Input sorted on CustomerId?"}:::logic
  C -->|yes, index order| D["Stream aggregate<br/>one group at a time, no memory"]:::step
  C -->|no| E["Hash aggregate<br/>hash table per CustomerId, memory grant"]:::step
  D --> F["Groups<br/>COUNT, SUM, AVG per customer"]:::data
  E --> F
  F --> G["HAVING SUM(Total) > 10000<br/>filter groups"]:::logic
  G --> H["One row per big customer"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
WHERE shrinks the rows before grouping, the engine aggregates by stream or hash, and HAVING then filters the finished groups.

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

**How it flows — top row per group with ROW_NUMBER**

```mermaid
flowchart LR
  A["dbo.Order<br/>all orders"]:::input --> B["PARTITION BY CustomerId<br/>one window per customer"]:::step
  B --> C["ORDER BY OrderDate DESC, OrderId DESC<br/>newest first, tiebreaker"]:::step
  C --> D["ROW_NUMBER<br/>rn = 1, 2, 3 ... per customer"]:::logic
  D --> E["CTE Ranked<br/>rows with rn column"]:::data
  E --> F["Outer WHERE rn = 1<br/>window result now usable"]:::logic
  F --> G["Latest order per customer"]:::output
  D -.->|WHERE rn = 1 in same SELECT| X["Error: window function not allowed in WHERE"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The window numbers rows inside each customer, and because WHERE runs before SELECT, the number can only be filtered one level up in the CTE.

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

**How it flows — default RANGE frame versus explicit ROWS**

```mermaid
flowchart TD
  A["SUM(Total) OVER (ORDER BY OrderDate)<br/>no frame written"]:::input --> B{"Frame clause given?"}:::logic
  B -->|no| C["Default RANGE UNBOUNDED PRECEDING to CURRENT ROW<br/>ties are peers"]:::warn
  C --> D["Rows with equal OrderDate share one total<br/>window spool, often to tempdb"]:::warn
  B -->|yes ROWS| E["ROWS UNBOUNDED PRECEDING to CURRENT ROW<br/>physical row positions"]:::step
  E --> F["Each row gets its own running total<br/>in-memory, fast"]:::data
  F --> G["Correct, deterministic running total"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Without a frame, ties on the ordering column are lumped together and the engine spools; spelling out ROWS gives one running value per row and avoids the spool.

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

## Going deeper

### Sample data and subtotal output
```sql
CREATE TABLE dbo.Sales (Region varchar(10), Product varchar(10), Amount decimal(10,2));
INSERT dbo.Sales VALUES ('East','Pen',100),('East','Pen',50),('East','Ink',70),('West','Pen',90),('West','Ink',NULL);

SELECT Region, Product, SUM(Amount) AS Sales, GROUPING(Region) AS g_region, GROUPING(Product) AS g_product,
       GROUPING_ID(Region, Product) AS gid
FROM dbo.Sales
GROUP BY ROLLUP (Region, Product)
ORDER BY GROUPING_ID(Region, Product), Region, Product;
```

```text
Region  Product  Sales   g_region  g_product  gid
East    Ink      70.00   0         0          0
East    Pen      150.00  0         0          0
West    Ink      NULL    0         0          0
West    Pen      90.00   0         0          0
East    NULL     220.00  0         1          1
West    NULL     90.00   0         1          1
NULL    NULL     310.00  1         1          3
```

Notice `West/Ink` is a genuine NULL sum (all inputs NULL) with `g_product = 0`, while `East/NULL` is a subtotal with `g_product = 1`. Only `GROUPING()` tells them apart; testing `Product IS NULL` conflates the two. `GROUPING_ID` packs the flags into a bit mask, handy for `CASE` labels such as `CASE gid WHEN 3 THEN 'Grand total' ...`.

`GROUPING SETS` is the most explicit form, and `CUBE (a,b,c)` expands into 2^n sets (8 for three columns), so it grows fast. Because a rollup is computed in one pass, it is usually much cheaper than a `UNION ALL` of separate group-by queries, which scans the table once per set.

```sql
SELECT Region, Product, SUM(Amount) AS Sales
FROM dbo.Sales
GROUP BY GROUPING SETS ((Region, Product), (Product), ());
```

### Aggregate edge cases
```sql
SELECT SUM(CAST(1000000000 AS int))  FROM (VALUES (1),(2),(3)) AS t(n);  -- arithmetic overflow converting expression to int
SELECT SUM(CAST(1000000000 AS bigint)) FROM (VALUES (1),(2),(3)) AS t(n); -- 3000000000
SELECT AVG(n) AS int_avg, AVG(CAST(n AS decimal(9,2))) AS dec_avg FROM (VALUES (1),(2)) AS t(n);
```

```text
int_avg  dec_avg
1        1.500000
```

An aggregate over an empty set returns NULL for `SUM`, `AVG`, `MIN`, `MAX` and 0 for `COUNT`, but only when there is no `GROUP BY`; with `GROUP BY` an empty input returns zero rows. Wrap `SUM` in `COALESCE(...,0)` for reports. `COUNT(DISTINCT x)` is far more expensive than `COUNT(x)` because it needs a sort or hash; `APPROX_COUNT_DISTINCT` (2019+) trades about 2 percent error for much lower memory use on huge tables, and only one `COUNT(DISTINCT)` is cheap, several in one query add repeated sorts.

Another useful trick is conditional aggregation as a poor man's pivot:

```sql
SELECT CustomerId,
       SUM(CASE WHEN Status = 'Shipped'   THEN Total END) AS shipped_total,
       SUM(CASE WHEN Status = 'Cancelled' THEN Total END) AS cancelled_total,
       COUNT(CASE WHEN Status IS NULL THEN 1 END)         AS open_orders
FROM dbo.[Order]
GROUP BY CustomerId;
```

`FILTER` does not exist in T-SQL, so `CASE` inside the aggregate is the idiom; the missing `ELSE` yields NULL, which aggregates skip.

### Inspecting the aggregation operators
Run with `SET STATISTICS IO, TIME ON` and read the plan. A **Stream Aggregate** after an index scan on `(CustomerId)` is cheap and needs no memory grant. A **Hash Match (Aggregate)** needs a grant and can spill when the group count is underestimated (the plan shows a warning and `SpillLevel`). In batch mode a **Hash Match (Aggregate)** is efficient and often beats a sort plus stream aggregate by several times on millions of rows. Check grants live:

```sql
SELECT session_id, requested_memory_kb, granted_memory_kb, used_memory_kb, ideal_memory_kb
FROM sys.dm_exec_query_memory_grants;
```

### Recursive CTE patterns
Path building and cycle detection:

```sql
WITH Tree AS (
    SELECT EmployeeId, ManagerId, FullName, 0 AS Depth,
           CAST('/' + CAST(EmployeeId AS varchar(10)) AS varchar(900)) AS Path
    FROM dbo.Employee WHERE ManagerId IS NULL
    UNION ALL
    SELECT e.EmployeeId, e.ManagerId, e.FullName, t.Depth + 1,
           CAST(t.Path + '/' + CAST(e.EmployeeId AS varchar(10)) AS varchar(900))
    FROM dbo.Employee AS e
    JOIN Tree AS t ON e.ManagerId = t.EmployeeId
    WHERE t.Path NOT LIKE '%/' + CAST(e.EmployeeId AS varchar(10)) + '/%'    -- cycle guard
)
SELECT * FROM Tree ORDER BY Path;
```

```text
EmployeeId  ManagerId  FullName  Depth  Path
1           NULL       Alice     0      /1
2           1          Bob       1      /1/2
4           2          Dan       2      /1/2/4
3           1          Cara      1      /1/3
```

Ordering by the path string gives a depth-first outline. Recursive CTEs execute as an iterative spool (an index spool plus a Table Spool plus a Concatenation), one level at a time, so a tree with 20 levels costs 20 passes; the data type of anchor and recursive columns must match exactly (the common error is anchor `0 AS Depth` as int versus a recursive `varchar` expression). `MAXRECURSION 0` means unlimited, which is dangerous with cyclic data. Another use is generating number or date series:

```sql
WITH d AS (SELECT CAST('2026-01-01' AS date) AS dt UNION ALL SELECT DATEADD(DAY, 1, dt) FROM d WHERE dt < '2026-12-31')
SELECT dt FROM d OPTION (MAXRECURSION 400);
```

On 2022+, prefer `GENERATE_SERIES(0, 364)` with `DATEADD`, which is a single operator and not recursive. For deep hierarchies queried often, consider `hierarchyid` or a closure table (see the modeling chapter) instead of recomputing.

### Materialization: CTE, temp table, table variable
A CTE referenced twice executes twice, so a non-deterministic function such as `NEWID()` or `RAND()` inside it can produce different values at each reference. Demonstration:

```sql
WITH g AS (SELECT NEWID() AS id)
SELECT (SELECT id FROM g) AS first_ref, (SELECT id FROM g) AS second_ref;   -- two different GUIDs
```

When you need one evaluation, use a `#temp` table, which also gets its own statistics and lets later steps use an index. For a cheap and small intermediate result a CTE is fine and gives the optimizer full freedom to push predicates through it, which a temp table prevents.

### Window function details and gotchas
Default frame difference, shown:

```sql
SELECT Id, Val,
       SUM(Val) OVER (ORDER BY Val)                                         AS default_range,
       SUM(Val) OVER (ORDER BY Val ROWS UNBOUNDED PRECEDING)                AS explicit_rows
FROM (VALUES (1,10),(2,10),(3,20)) AS t(Id, Val);
```

```text
Id  Val  default_range  explicit_rows
1   10   20             10
2   10   20             20
3   20   40             40
```

The two tied rows share the peer total 20 under RANGE. Performance: the `RANGE` frame with `ORDER BY` uses a disk-based "Window Spool" in row mode, while an explicit `ROWS` frame uses an in-memory spool, and in batch mode `ROWS UNBOUNDED PRECEDING` is a fast running aggregate. In real tests on a few million rows, switching from default to `ROWS` often cuts the time from tens of seconds to under a second and drops logical reads on the worktable to zero.

Other facts to know:
- `LAST_VALUE` with the default frame returns the current row's value, not the partition's last; use `ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING` or `FIRST_VALUE` with descending order.
- `LAG`/`LEAD` use the offset by rows, so gaps in dates need a calendar table or `DATEDIFF` check.
- `PERCENTILE_CONT` is a window function, not an aggregate, so use `SELECT DISTINCT` or `TOP 1` to collapse: `SELECT DISTINCT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY Total) OVER (PARTITION BY CustomerId) FROM dbo.[Order]`.
- `NTILE(4)` with 10 rows yields buckets of 3,3,2,2: earlier buckets get the extra rows.
- Window functions are not allowed in `WHERE`, `GROUP BY` or `HAVING`, only in `SELECT` and `ORDER BY`.

### Gaps and islands
A classic interview problem: find consecutive runs. The trick is subtracting `ROW_NUMBER` from the value so that every row in a run gets the same group key.

```sql
WITH x AS (
  SELECT LoginDate, DATEADD(DAY, -ROW_NUMBER() OVER (ORDER BY LoginDate), LoginDate) AS grp
  FROM (SELECT DISTINCT CAST(LoginTime AS date) AS LoginDate FROM dbo.Logins WHERE UserId = 7) AS d
)
SELECT MIN(LoginDate) AS streak_start, MAX(LoginDate) AS streak_end, COUNT(*) AS days
FROM x GROUP BY grp ORDER BY streak_start;
```

```text
streak_start  streak_end  days
2026-11-01    2026-11-04  4
2026-11-09    2026-11-09  1
```

An alternative is `LAG` to flag the start of each island, then a running `SUM` of the flags as the group key.

### A useful mermaid view of query shape
```mermaid
flowchart LR
    S["Scan or seek input"] --> SO["Sort on partition and order columns"]
    SO --> W["Segment and Window Aggregate"]
    W --> F["Filter rn = 1"]
    F --> OUT["Result"]
    IX["POC index"] -.->|"removes the sort"| SO
```

### Version notes
| Feature | Version |
|---|---|
| Window functions with `ROWS`/`RANGE` frames | 2012 |
| `STRING_AGG`, `APPROX_COUNT_DISTINCT` | 2017 and 2019 |
| Batch mode on rowstore (faster window and aggregate operators) | 2019, compatibility level 150 |
| `WINDOW` clause, `IGNORE NULLS`, `GENERATE_SERIES`, `DATE_BUCKET` | 2022 |
| `QUALIFY` | Not available as of 2025; use a CTE |

### Interview angles
- "Difference between RANK, DENSE_RANK and ROW_NUMBER with an example." Use values 10,10,20: ranks 1,1,3; dense 1,1,2; row number 1,2,3.
- "Delete duplicates keeping one row." Number rows with `ROW_NUMBER() OVER (PARTITION BY keys ORDER BY Id)` in a CTE and `DELETE FROM cte WHERE rn > 1`; the delete flows through to the base table.
- "Second highest salary per department" with `DENSE_RANK() = 2`, and why `TOP 1` with a subquery fails with ties.
- "Why is my running total slow?" Default RANGE frame, missing POC index, or a sort spill; show the plan and fix with ROWS and an index.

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

Q: In `GROUP BY ROLLUP (Region, Product)`, how do you tell a subtotal row from a real NULL product?
- [ ] Test `Product IS NULL`
- [x] Use `GROUPING(Product)`, which is 1 for subtotal rows
- [ ] Subtotals always appear first

Why: GROUPING() returns 1 only when the column is aggregated away, whereas IS NULL also matches genuine NULL data.

Q: With `LAST_VALUE(x) OVER (ORDER BY d)` and no frame, what do you get?
- [ ] The last value in the whole partition
- [x] The current row's value (or its last peer), because the default frame ends at the current row
- [ ] NULL

Why: The default RANGE frame stops at the current row, so you must extend the frame to UNBOUNDED FOLLOWING to reach the partition end.
