<!-- part: Query reference & cookbook -->
# Aggregation and Analytics Cookbook

> Grouping, subtotals, pivoting, every window function and frame, plus report-style recipes for year-over-year growth, moving averages and cohorts.

Samples run on the Sales schema from chapter 20. Where a result table is shown it is computed from the seed data (all 12 orders, 17 lines). Window functions and the `WINDOW` clause need compatibility level 110 or higher; the `WINDOW` clause and `IGNORE NULLS` need 160 **[2022]**.

```mermaid
flowchart TD
    A["FROM and JOIN"] --> B["WHERE"]
    B --> C["GROUP BY"]
    C --> D["HAVING"]
    D --> E["Window functions"]
    E --> F["SELECT list and DISTINCT"]
    F --> G["ORDER BY"]
    G --> H["OFFSET / FETCH / TOP"]
```

The diagram is the *logical* processing order. It explains why a `WHERE` clause cannot see window results or select aliases, why `HAVING` filters groups, and why window functions can only appear in `SELECT` and `ORDER BY`.

## GROUP BY and HAVING

```sql
SELECT c.Country,
       COUNT(*)              AS Orders,
       SUM(o.TotalAmount)    AS Revenue,
       AVG(o.TotalAmount)    AS AvgOrder,
       MIN(o.OrderDate)      AS FirstOrder
FROM   Sales.Orders o
JOIN   Sales.Customers c ON c.CustomerId = o.CustomerId
GROUP BY c.Country
HAVING SUM(o.TotalAmount) > 1000
ORDER BY Revenue DESC;
```

| Country | Orders | Revenue | AvgOrder | FirstOrder |
|---|---|---|---|---|
| USA | 7 | 4985.00 | 712.142857 | 2025-01-10 |
| Germany | 3 | 4507.00 | 1502.333333 | 2025-03-05 |
| Canada | 1 | 1795.00 | 1795.000000 | 2025-07-21 |

| Clause | Filters | Can use aggregates? |
|---|---|---|
| `WHERE` | Rows, before grouping | No |
| `HAVING` | Groups, after aggregation | Yes |

Put every row-level condition in `WHERE` so fewer rows are grouped: `WHERE Status <> 'Cancelled'` is cheaper than `HAVING MIN(...)`. Every non-aggregated column in the SELECT list must appear in `GROUP BY`.

### Conditional aggregation and DISTINCT

SQL Server has no `FILTER (WHERE ...)` clause, so use `CASE` inside the aggregate.

```sql
SELECT YEAR(OrderDate) AS Yr,
       COUNT(*) AS Orders,
       COUNT(DISTINCT CustomerId) AS Customers,
       COUNT(CASE WHEN Status = 'Cancelled' THEN 1 END) AS Cancelled,
       SUM(TotalAmount) AS Revenue
FROM   Sales.Orders GROUP BY YEAR(OrderDate);
```

| Yr | Orders | Customers | Cancelled | Revenue |
|---|---|---|---|---|
| 2025 | 8 | 5 | 1 | 8045.00 |
| 2026 | 4 | 4 | 0 | 3332.00 |

`COUNT(expr)` counts non-NULL values, and `CASE` without `ELSE` yields NULL, so it counts only the matching rows.

## ROLLUP, CUBE and GROUPING SETS

All three produce several grouping levels in one pass.

```sql
-- ROLLUP: hierarchical subtotals (Year, Year+Country, grand total)
SELECT YEAR(o.OrderDate) AS Yr, c.Country, SUM(o.TotalAmount) AS Revenue
FROM   Sales.Orders o JOIN Sales.Customers c ON c.CustomerId = o.CustomerId
GROUP BY ROLLUP (YEAR(o.OrderDate), c.Country);
```

| Yr | Country | Revenue |
|---|---|---|
| 2025 | Canada | 1795.00 |
| 2025 | Germany | 2650.00 |
| 2025 | UK | 90.00 |
| 2025 | USA | 3510.00 |
| 2025 | NULL | 8045.00 |
| 2026 | Germany | 1857.00 |
| 2026 | USA | 1475.00 |
| 2026 | NULL | 3332.00 |
| NULL | NULL | 11377.00 |

The `NULL` in the Country column of the subtotal rows is a placeholder, and it is ambiguous when the data itself contains NULLs. `GROUPING()` returns 1 when the column was rolled up:

```sql
SELECT CASE WHEN GROUPING(YEAR(o.OrderDate)) = 1 THEN 'ALL YEARS' ELSE CAST(YEAR(o.OrderDate) AS varchar(4)) END AS Yr,
       CASE WHEN GROUPING(c.Country) = 1 THEN 'ALL COUNTRIES' ELSE c.Country END AS Country,
       SUM(o.TotalAmount) AS Revenue,
       GROUPING_ID(YEAR(o.OrderDate), c.Country) AS Level      -- bitmask: 0, 1, 3
FROM   Sales.Orders o JOIN Sales.Customers c ON c.CustomerId = o.CustomerId
GROUP BY ROLLUP (YEAR(o.OrderDate), c.Country)
ORDER BY GROUPING_ID(YEAR(o.OrderDate), c.Country), Yr, Country;
```

```sql
-- CUBE: every combination (Year, Country), (Year), (Country), ()
SELECT YEAR(o.OrderDate) AS Yr, c.Country, SUM(o.TotalAmount) AS Revenue
FROM   Sales.Orders o JOIN Sales.Customers c ON c.CustomerId = o.CustomerId
GROUP BY CUBE (YEAR(o.OrderDate), c.Country);              -- 2 x 2 -> 4 grouping sets

-- GROUPING SETS: choose the exact combinations
SELECT YEAR(o.OrderDate) AS Yr, c.Country, p.Category, SUM(l.LineTotal) AS Revenue
FROM   Sales.Orders o
JOIN   Sales.Customers c  ON c.CustomerId = o.CustomerId
JOIN   Sales.OrderLines l ON l.OrderId = o.OrderId
JOIN   Sales.Products p   ON p.ProductId = l.ProductId
GROUP BY GROUPING SETS ((YEAR(o.OrderDate), p.Category), (c.Country), ());
```

**How it flows — ROLLUP in one pass**

```mermaid
flowchart LR
  A["Orders joined to Customers<br/>12 rows"]:::input --> B["GROUP BY ROLLUP Year, Country"]:::logic
  B --> C["Level 0<br/>Year + Country detail"]:::data
  B --> D["Level 1<br/>Year subtotal, Country NULL"]:::data
  B --> E["Level 3<br/>grand total, both NULL"]:::data
  C --> F["GROUPING and GROUPING_ID<br/>flag the placeholder NULLs"]:::step
  D --> F
  E --> F
  F --> G["Report rows<br/>labels ALL YEARS, ALL COUNTRIES"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Data is read once and aggregated at several levels. GROUPING tells a subtotal placeholder NULL from a genuine NULL in the data.

| Form | Grouping sets produced |
|---|---|
| `ROLLUP (a, b)` | (a,b), (a), () |
| `CUBE (a, b)` | (a,b), (a), (b), () |
| `GROUPING SETS ((a),(b))` | exactly those sets |
| `GROUP BY a, ROLLUP (b)` | combinations: (a,b), (a) |

A `CUBE` over n columns creates 2^n sets; keep n small. Use `GROUPING SETS` for report footers that mix unrelated dimensions.

## PIVOT and UNPIVOT

### Static PIVOT

```sql
SELECT Category, [2025], [2026]
FROM  (SELECT p.Category, YEAR(o.OrderDate) AS Yr, l.LineTotal
       FROM Sales.OrderLines l
       JOIN Sales.Orders o   ON o.OrderId = l.OrderId
       JOIN Sales.Products p ON p.ProductId = l.ProductId) src
PIVOT (SUM(LineTotal) FOR Yr IN ([2025], [2026])) pvt
ORDER BY Category;
```

| Category | 2025 | 2026 |
|---|---|---|
| Accessories | 645.00 | 192.00 |
| Bikes | 7050.00 | 3000.00 |
| Clothing | 350.00 | 140.00 |

**How it flows — PIVOT**

```mermaid
flowchart LR
  A["Derived table<br/>Category, Yr, LineTotal"]:::input --> B["PIVOT SUM LineTotal FOR Yr<br/>IN 2025, 2026"]:::logic
  B --> C["Group by remaining columns<br/>one row per Category"]:::step
  C --> D["Spread Yr values into columns<br/>aggregate each cell"]:::step
  D --> E["Wide result<br/>Category, 2025, 2026"]:::output
  A -.->|extra column selected| F["Hidden grouping key<br/>more rows than expected"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Every source column that is neither aggregated nor pivoted becomes a grouping key. That is why the derived table must contain only the columns you need.

`PIVOT` groups by every column of the source that is not the aggregated or pivot column, so select **only** the columns you need in the derived table; an extra column silently adds a grouping key. The portable alternative is conditional aggregation, which also allows several aggregates and no pivot-list restriction:

```sql
SELECT p.Category,
       SUM(CASE WHEN YEAR(o.OrderDate) = 2025 THEN l.LineTotal ELSE 0 END) AS [2025],
       SUM(CASE WHEN YEAR(o.OrderDate) = 2026 THEN l.LineTotal ELSE 0 END) AS [2026]
FROM Sales.OrderLines l JOIN Sales.Orders o ON o.OrderId = l.OrderId JOIN Sales.Products p ON p.ProductId = l.ProductId
GROUP BY p.Category;
```

### Dynamic PIVOT

When the column list is data driven, build it with `STRING_AGG` and `QUOTENAME`, and execute with `sp_executesql`.

```sql
DECLARE @cols nvarchar(max), @sql nvarchar(max);

SELECT @cols = STRING_AGG(QUOTENAME(Yr), N',') WITHIN GROUP (ORDER BY Yr)
FROM (SELECT DISTINCT YEAR(OrderDate) AS Yr FROM Sales.Orders) y;      -- N'[2025],[2026]'

SET @sql = N'
SELECT Category, ' + @cols + N'
FROM (SELECT p.Category, YEAR(o.OrderDate) AS Yr, l.LineTotal
      FROM Sales.OrderLines l
      JOIN Sales.Orders o ON o.OrderId = l.OrderId
      JOIN Sales.Products p ON p.ProductId = l.ProductId) s
PIVOT (SUM(LineTotal) FOR Yr IN (' + @cols + N')) p
ORDER BY Category;';

EXEC sys.sp_executesql @sql;
```

`QUOTENAME` neutralizes injection through the data values. Never concatenate raw user input into the pivot list.

### UNPIVOT and the APPLY alternative

```sql
-- Wide to long
SELECT Category, Yr, Revenue
FROM   (SELECT Category, [2025], [2026] FROM dbo.CategoryByYear) w
UNPIVOT (Revenue FOR Yr IN ([2025], [2026])) u;

-- CROSS APPLY VALUES: more flexible, keeps NULLs if you want
SELECT w.Category, v.Yr, v.Revenue
FROM   dbo.CategoryByYear w
CROSS APPLY (VALUES (2025, w.[2025]), (2026, w.[2026])) v(Yr, Revenue);
```

`UNPIVOT` removes rows whose value is NULL; the `APPLY (VALUES ...)` form keeps them unless you filter.

## Window functions

A window function computes a value per row over a set of related rows without collapsing them. The syntax is `function() OVER (PARTITION BY ... ORDER BY ... frame)`.

**How it flows — how a window function is evaluated**

```mermaid
flowchart LR
  A["Rows after FROM, WHERE,<br/>GROUP BY, HAVING"]:::input --> B["PARTITION BY<br/>split into independent groups"]:::step
  B --> C["ORDER BY inside partition<br/>sort, ideally via index"]:::logic
  C --> D["Frame per row<br/>ROWS BETWEEN 2 PRECEDING AND CURRENT ROW"]:::logic
  D --> E["Compute function<br/>SUM, LAG, RANK over the frame"]:::data
  E --> F["Value attached to each row<br/>no rows collapsed"]:::output
  F --> G["Outer query or CTE<br/>filter on window result"]:::step
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Window functions run late, after grouping, and add a column without removing rows. Because WHERE runs earlier, filter on a window result in an outer query.

### Ranking

```sql
SELECT Name, Department, Salary,
       ROW_NUMBER() OVER (ORDER BY Salary DESC, EmployeeId) AS RowNum,
       RANK()       OVER (ORDER BY Salary DESC)             AS Rnk,
       DENSE_RANK() OVER (ORDER BY Salary DESC)             AS DenseRnk,
       NTILE(3)     OVER (ORDER BY Salary DESC)             AS Tercile
FROM   Sales.Employees
ORDER BY Salary DESC, EmployeeId;
```

| Name | Department | Salary | RowNum | Rnk | DenseRnk | Tercile |
|---|---|---|---|---|---|---|
| Alice Reed | Executive | 250000 | 1 | 1 | 1 | 1 |
| Carla Diaz | IT | 170000 | 2 | 2 | 2 | 1 |
| Bob Stone | Sales | 160000 | 3 | 3 | 3 | 1 |
| Grace Wu | IT | 120000 | 4 | 4 | 4 | 2 |
| Hugo Brandt | IT | 115000 | 5 | 5 | 5 | 2 |
| Dan Okoye | Sales | 110000 | 6 | 6 | 6 | 2 |
| Ivy Chen | Sales | 95000 | 7 | 7 | 7 | 3 |
| Eve Park | Sales | 80000 | 8 | 8 | 8 | 3 |
| Frank Li | Sales | 80000 | 9 | 8 | 8 | 3 |

| Function | Ties | Gaps after ties |
|---|---|---|
| `ROW_NUMBER` | Broken arbitrarily unless ORDER BY is unique | n/a |
| `RANK` | Same rank | Yes (1,2,2,4) |
| `DENSE_RANK` | Same rank | No (1,2,2,3) |
| `NTILE(n)` | Splits into n buckets, earlier buckets get the extra rows | n/a |

Add `PARTITION BY Department` to restart the numbering in each department. Always make `ROW_NUMBER` deterministic by appending a unique tiebreaker.

### Offset functions: LAG, LEAD, FIRST_VALUE, LAST_VALUE

```sql
SELECT CustomerId, OrderId, OrderDate, TotalAmount,
       LAG(TotalAmount)  OVER w AS PrevAmount,
       LEAD(OrderDate)   OVER w AS NextOrderDate,
       TotalAmount - LAG(TotalAmount, 1, 0) OVER w AS DeltaVsPrev,
       DATEDIFF(DAY, LAG(OrderDate) OVER w, OrderDate) AS DaysSincePrev
FROM   Sales.Orders
WHERE  CustomerId = 1
WINDOW w AS (PARTITION BY CustomerId ORDER BY OrderDate, OrderId);     -- WINDOW clause [2022]
```

| CustomerId | OrderId | OrderDate | TotalAmount | PrevAmount | NextOrderDate | DeltaVsPrev | DaysSincePrev |
|---|---|---|---|---|---|---|---|
| 1 | 1 | 2025-01-10 | 1245.00 | NULL | 2025-02-14 | 1245.00 | NULL |
| 1 | 2 | 2025-02-14 | 95.00 | 1245.00 | 2025-11-30 | -1150.00 | 35 |
| 1 | 8 | 2025-11-30 | 310.00 | 95.00 | 2026-03-03 | 215.00 | 289 |
| 1 | 11 | 2026-03-03 | 135.00 | 310.00 | NULL | -175.00 | 93 |

`LAG(expr, offset, default)` supplies a default for the first row. The named `WINDOW w AS (...)` clause **[2022]** removes repeated `OVER (...)` specifications; on older versions write the full clause each time.

```sql
-- Skip NULLs when looking back [2022]
SELECT OrderId, Phone, LAST_VALUE(Phone) IGNORE NULLS OVER (ORDER BY OrderId ROWS UNBOUNDED PRECEDING) AS LastKnownPhone
FROM   dbo.Contacts;

-- FIRST_VALUE / LAST_VALUE
SELECT Name, Department, Salary,
       FIRST_VALUE(Name) OVER (PARTITION BY Department ORDER BY Salary DESC) AS TopEarner,
       LAST_VALUE(Name)  OVER (PARTITION BY Department ORDER BY Salary DESC
                               ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS LowestPaid
FROM   Sales.Employees;
```

**LAST_VALUE trap:** with an `ORDER BY` and no explicit frame, the frame stops at the current row, so `LAST_VALUE` just returns the current row's value. Specify `UNBOUNDED FOLLOWING`.

### Aggregates as window functions and frames

```sql
SELECT OrderId, OrderDate, TotalAmount,
       SUM(TotalAmount) OVER ()                                                     AS GrandTotal,
       100.0 * TotalAmount / SUM(TotalAmount) OVER ()                               AS PctOfTotal,
       SUM(TotalAmount) OVER (ORDER BY OrderDate, OrderId
                              ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)     AS Running,
       AVG(TotalAmount) OVER (ORDER BY OrderDate, OrderId
                              ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)             AS MovAvg3
FROM   Sales.Orders ORDER BY OrderDate, OrderId;
```

| OrderId | OrderDate | TotalAmount | Running | MovAvg3 |
|---|---|---|---|---|
| 1 | 2025-01-10 | 1245.00 | 1245.00 | 1245.000000 |
| 2 | 2025-02-14 | 95.00 | 1340.00 | 670.000000 |
| 3 | 2025-02-20 | 1860.00 | 3200.00 | 1066.666666 |
| 4 | 2025-03-05 | 2300.00 | 5500.00 | 1418.333333 |
| 5 | 2025-04-18 | 350.00 | 5850.00 | 1503.333333 |

```mermaid
flowchart LR
    subgraph F["Frame for the current row"]
        direction LR
        P2["2 PRECEDING"] --> P1["1 PRECEDING"] --> CR["CURRENT ROW"]
    end
    CR --> N1["1 FOLLOWING"]
    N1 --> N2["UNBOUNDED FOLLOWING"]
```

| Frame | Meaning |
|---|---|
| `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` | Running total |
| `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` | Trailing 3-row window |
| `ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING` | Centered smoothing |
| `ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING` | Remaining total |
| `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` | Default with ORDER BY; ties (peers) share one value |

`ROWS` counts physical rows. `RANGE` compares values: with two rows tied on the ORDER BY key, both see the same running total, and the engine spools to a disk worktable. Use `ROWS` unless you want peer semantics. In SQL Server `RANGE` supports only `UNBOUNDED` and `CURRENT ROW` bounds; there is no `RANGE BETWEEN INTERVAL ...`.

### Distribution functions

```sql
SELECT Name, Salary,
       PERCENT_RANK() OVER (ORDER BY Salary) AS PctRank,
       CUME_DIST()    OVER (ORDER BY Salary) AS CumeDist
FROM   Sales.Employees ORDER BY Salary;
```

| Name | Salary | PctRank | CumeDist |
|---|---|---|---|
| Eve Park | 80000 | 0 | 0.2222 |
| Frank Li | 80000 | 0 | 0.2222 |
| Ivy Chen | 95000 | 0.25 | 0.3333 |
| Dan Okoye | 110000 | 0.375 | 0.4444 |
| Alice Reed | 250000 | 1 | 1 |

`PERCENT_RANK = (rank - 1) / (rows - 1)`; `CUME_DIST = rows with value <= current / total rows`. Percentiles use `WITHIN GROUP`:

```sql
SELECT DISTINCT Department,
       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY Salary) OVER (PARTITION BY Department) AS MedianCont,
       PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY Salary) OVER (PARTITION BY Department) AS MedianDisc
FROM   Sales.Employees;
```

| Department | MedianCont | MedianDisc |
|---|---|---|
| Executive | 250000 | 250000 |
| IT | 120000 | 120000 |
| Sales | 95000 | 95000 |

`PERCENTILE_CONT` interpolates between values and may return a number that is not in the data (with an even number of rows, the average of the middle two); `PERCENTILE_DISC` returns an actual value. There is no aggregate (non-window) form, hence the `OVER` plus `DISTINCT`. On huge tables prefer the approximate versions `APPROX_PERCENTILE_CONT` / `APPROX_PERCENTILE_DISC` **[2022 preview, GA later]** **[Azure]**, which use a quantile sketch and a normal `GROUP BY`.

### Window function rules to remember

- They cannot appear in `WHERE`, `GROUP BY` or `HAVING`. Wrap the query in a CTE and filter the outer query.
- They run after `GROUP BY`, so you can window over aggregates: `RANK() OVER (ORDER BY SUM(TotalAmount) DESC)` in a grouped query.
- Without `PARTITION BY` the whole result set is one partition.
- An index on `(PartitionCols, OrderCols) INCLUDE (...)` lets the plan skip the Sort operator.

```sql
-- Rank customers by revenue inside a grouped query
SELECT CustomerId, SUM(TotalAmount) AS Revenue,
       RANK() OVER (ORDER BY SUM(TotalAmount) DESC) AS RevenueRank
FROM Sales.Orders GROUP BY CustomerId;
```

## STRING_AGG

```sql
SELECT Category,
       STRING_AGG(Name, N', ') WITHIN GROUP (ORDER BY Name) AS Products,
       COUNT(*) AS N
FROM   Sales.Products
GROUP BY Category;
```

| Category | Products | N |
|---|---|---|
| Accessories | Bike Lock, Helmet, Water Bottle | 3 |
| Bikes | Mountain Bike, Road Bike | 2 |
| Clothing | Jersey | 1 |

`STRING_AGG` **[2017]** skips NULLs and `WITHIN GROUP` makes the order deterministic. The result type is `nvarchar(max)` for `nvarchar` input, but for `varchar` input it is capped at 8000 characters unless you cast the argument: `STRING_AGG(CAST(col AS varchar(max)), ',')`. A variant for distinct values: aggregate over a `SELECT DISTINCT` derived table.

## APPROX_COUNT_DISTINCT [2019]

```sql
SELECT APPROX_COUNT_DISTINCT(CustomerId) AS ApproxCustomers,
       COUNT(DISTINCT CustomerId)        AS ExactCustomers
FROM   Sales.Orders;
```

It uses HyperLogLog and is within about 2% error 97% of the time, with a tiny memory footprint. Use it for dashboards over billion-row tables; use `COUNT(DISTINCT)` for anything that must reconcile.

## Report-style recipes

### Year-over-year growth

```sql
WITH y AS
(
    SELECT YEAR(OrderDate) AS Yr, SUM(TotalAmount) AS Revenue
    FROM   Sales.Orders WHERE Status <> 'Cancelled' GROUP BY YEAR(OrderDate)
)
SELECT Yr, Revenue,
       LAG(Revenue) OVER (ORDER BY Yr) AS PriorYear,
       CAST(100.0 * (Revenue - LAG(Revenue) OVER (ORDER BY Yr))
            / NULLIF(LAG(Revenue) OVER (ORDER BY Yr), 0) AS decimal(7,2)) AS YoYPct
FROM   y;
```

| Yr | Revenue | PriorYear | YoYPct |
|---|---|---|---|
| 2025 | 7955.00 | NULL | NULL |
| 2026 | 3332.00 | 7955.00 | -58.11 |

(2026 is a partial year in the seed data.) For month-over-same-month-last-year use `LAG(Revenue, 12)` on a **gap-free** monthly series, which is why you should join to a calendar first (chapter 22); if months can be missing, self-join on `EOMONTH(Month, -12)` instead.

### Moving average over calendar days

```sql
-- 7-day average that counts days with no orders as zero
WITH cal AS (SELECT CAST(DATEADD(DAY, value, '2026-01-01') AS date) AS d FROM GENERATE_SERIES(0, 89)),
daily AS
(
    SELECT cal.d, ISNULL(SUM(o.TotalAmount), 0) AS Revenue
    FROM cal LEFT JOIN Sales.Orders o ON o.OrderDate = cal.d GROUP BY cal.d
)
SELECT d, Revenue,
       AVG(Revenue) OVER (ORDER BY d ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS MA7
FROM daily ORDER BY d;
```

`ROWS` is only correct here because the series has exactly one row per day. On a sparse table the frame would span more than seven calendar days.

### Cumulative percent and Pareto

```sql
WITH c AS (SELECT CustomerId, SUM(TotalAmount) AS Revenue FROM Sales.Orders GROUP BY CustomerId)
SELECT CustomerId, Revenue,
       CAST(100.0 * SUM(Revenue) OVER (ORDER BY Revenue DESC ROWS UNBOUNDED PRECEDING)
                  / SUM(Revenue) OVER () AS decimal(5,1)) AS CumPct
FROM c ORDER BY Revenue DESC;
```

### Cohort retention

Cohort = year the customer was created; measure how many distinct customers of each cohort ordered in each year.

```sql
SELECT YEAR(c.CreatedAt)   AS CohortYear,
       YEAR(o.OrderDate)   AS OrderYear,
       COUNT(DISTINCT c.CustomerId) AS ActiveCustomers,
       COUNT(*)                     AS Orders
FROM   Sales.Customers c
JOIN   Sales.Orders o ON o.CustomerId = c.CustomerId
GROUP BY YEAR(c.CreatedAt), YEAR(o.OrderDate)
ORDER BY CohortYear, OrderYear;
```

| CohortYear | OrderYear | ActiveCustomers | Orders |
|---|---|---|---|
| 2024 | 2025 | 3 | 6 |
| 2024 | 2026 | 3 | 3 |
| 2025 | 2025 | 2 | 2 |
| 2026 | 2026 | 1 | 1 |

Divide `ActiveCustomers` by the cohort size (`COUNT(*)` of customers per cohort) to get retention percent. A monthly cohort uses `DATETRUNC(MONTH, ...)` **[2022]** or `EOMONTH` and the offset `DATEDIFF(MONTH, cohortMonth, orderMonth)` as a column; pivot that offset for the classic triangle.

### Top products per category with share

```sql
WITH s AS
(
    SELECT p.Category, p.Name, SUM(l.LineTotal) AS Revenue
    FROM Sales.OrderLines l JOIN Sales.Products p ON p.ProductId = l.ProductId GROUP BY p.Category, p.Name
)
SELECT Category, Name, Revenue,
       DENSE_RANK() OVER (PARTITION BY Category ORDER BY Revenue DESC)           AS RankInCat,
       CAST(100.0 * Revenue / SUM(Revenue) OVER (PARTITION BY Category) AS decimal(5,1)) AS PctOfCat
FROM s ORDER BY Category, RankInCat;
```

### Sessionization (islands in time)

```sql
-- New session when the gap from the previous event exceeds 30 minutes
WITH e AS
(
    SELECT UserId, EventTime,
           CASE WHEN DATEDIFF(MINUTE, LAG(EventTime) OVER (PARTITION BY UserId ORDER BY EventTime), EventTime) > 30
                  OR LAG(EventTime) OVER (PARTITION BY UserId ORDER BY EventTime) IS NULL THEN 1 ELSE 0 END AS IsNew
    FROM dbo.Events
)
SELECT UserId, EventTime,
       SUM(IsNew) OVER (PARTITION BY UserId ORDER BY EventTime ROWS UNBOUNDED PRECEDING) AS SessionNo
FROM e;
```

**How it flows — sessionization**

```mermaid
flowchart LR
  A["Events per user<br/>ordered by EventTime"]:::input --> B["LAG EventTime<br/>previous event time"]:::step
  B --> C{"Gap over 30 min<br/>or no previous?"}:::logic
  C -->|yes| D["IsNew = 1<br/>session starts"]:::data
  C -->|no| E["IsNew = 0<br/>same session"]:::data
  D --> F["Running SUM of IsNew<br/>ROWS UNBOUNDED PRECEDING"]:::logic
  E --> F
  F --> G["SessionNo per event<br/>1, 1, 1, 2, 2, 3"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Flag the first event of each session, then a running sum of the flags numbers the sessions. It is the gaps-and-islands idea applied to time gaps.

## Performance notes
- A window function needs rows sorted by `PARTITION BY` then `ORDER BY`; match that with an index to remove the Sort and memory grant.
- Batch mode on rowstore (compatibility 150+, Enterprise and Azure) makes window aggregates much faster, as does a columnstore index.
- Multiple window functions with the same `OVER` spec share one sort; different specs add one sort each.
- `COUNT(DISTINCT x) OVER (...)` is not supported; emulate with `DENSE_RANK` ascending plus descending minus 1, or aggregate first.
- `ROLLUP`/`CUBE` are far cheaper than several `UNION ALL` queries because the data is read once.

## Key points
- `WHERE` filters rows, `HAVING` filters groups; push every row condition into `WHERE`.
- `ROLLUP` gives hierarchical subtotals, `CUBE` all combinations and `GROUPING SETS` exact ones; `GROUPING()`/`GROUPING_ID()` distinguish subtotal NULLs from data NULLs.
- Use `PIVOT` with a minimal derived table, or conditional aggregation; build dynamic pivots with `STRING_AGG` and `QUOTENAME` plus `sp_executesql`.
- `RANK` leaves gaps after ties, `DENSE_RANK` does not, `ROW_NUMBER` needs a unique tiebreaker to be deterministic.
- Write `ROWS` frames explicitly; the default `RANGE` frame is slower and gives ties the same value, and makes `LAST_VALUE` return the current row.
- `LAG`/`LEAD` with a default argument avoid NULL handling; the `WINDOW` clause and `IGNORE NULLS` need 2022.
- `PERCENTILE_CONT` interpolates, `PERCENTILE_DISC` picks a real value; both are window-only in T-SQL.
- `STRING_AGG ... WITHIN GROUP` gives ordered concatenation; `APPROX_COUNT_DISTINCT` trades about 2% accuracy for speed and memory.
- Window functions cannot be filtered in the same query level; use a CTE or derived table.

## Quiz
Q: Which function returns the same rank for ties and leaves no gaps after them?
- [ ] `RANK`
- [x] `DENSE_RANK`
- [ ] `ROW_NUMBER`
Why: DENSE_RANK assigns consecutive rank numbers to distinct values, so 1, 2, 2, 3.

Q: Why does `LAST_VALUE(x) OVER (ORDER BY d)` often return the current row's value?
- [ ] It is not supported with ORDER BY
- [x] The default frame ends at the current row
- [ ] ORDER BY removes NULLs
Why: Without an explicit frame the window is RANGE UNBOUNDED PRECEDING to CURRENT ROW, so the "last" row is the current one.

Q: What does `GROUPING(col) = 1` tell you?
- [ ] The column contains a NULL in the data
- [x] The row is a subtotal where that column was aggregated away
- [ ] The column is part of the primary key
Why: GROUPING distinguishes the placeholder NULL created by ROLLUP/CUBE from a real NULL value.

Q: How do you build a PIVOT whose column list depends on the data?
- [ ] Use `PIVOT ... IN (SELECT DISTINCT ...)`
- [x] Generate the list with STRING_AGG and QUOTENAME and run it through sp_executesql
- [ ] Use `UNPIVOT` first
Why: The IN list of PIVOT must be literal, so it must be assembled as dynamic SQL, with QUOTENAME for safety.

Q: Which frame is the fastest and most predictable for a running total?
- [ ] `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`
- [ ] No frame at all
- [x] `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`
Why: ROWS is computed in memory per physical row, whereas RANGE treats ties as peers and uses a disk-based spool.

Q: When is `APPROX_COUNT_DISTINCT` the right tool?
- [ ] Financial reconciliation
- [x] Dashboards over very large tables where a small error is acceptable
- [ ] Counting rows with NULLs
Why: It uses HyperLogLog to trade roughly 2% error for much lower memory and time than COUNT(DISTINCT).
