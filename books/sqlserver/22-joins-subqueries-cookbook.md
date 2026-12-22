<!-- part: Query reference & cookbook -->
# Joins, Subqueries and Classic Problems Cookbook

> Every join and set operator in one place, then the interview classics (top N per group, Nth highest, duplicates, gaps and islands, running totals, calendars, hierarchies) solved with tested patterns.

The samples use the Sales schema from chapter 20. Result tables show what the seed data returns, so you can verify your own run.

```mermaid
flowchart TD
    A["Need rows from two sources"] --> B{"Keep unmatched rows?"}
    B -->|"none"| C["INNER JOIN"]
    B -->|"from left"| D["LEFT JOIN"]
    B -->|"from right"| E["RIGHT JOIN"]
    B -->|"from both"| F["FULL JOIN"]
    A --> G{"Only test existence?"}
    G -->|"yes"| H["EXISTS / NOT EXISTS"]
    A --> I{"Per-row subquery or function?"}
    I -->|"yes"| J["CROSS / OUTER APPLY"]
    A --> K{"Every combination?"}
    K -->|"yes"| L["CROSS JOIN"]
```

## Join types

### INNER JOIN

```sql
SELECT o.OrderId, c.Name AS Customer, o.OrderDate, o.TotalAmount
FROM   Sales.Orders o
INNER JOIN Sales.Customers c ON c.CustomerId = o.CustomerId
WHERE  o.OrderId <= 3;
```

| OrderId | Customer | OrderDate | TotalAmount |
|---|---|---|---|
| 1 | Contoso Ltd | 2025-01-10 | 1245.00 |
| 2 | Contoso Ltd | 2025-02-14 | 95.00 |
| 3 | Fabrikam Inc | 2025-02-20 | 1860.00 |

Rows survive only when the `ON` condition matches in both inputs. A NULL join key never matches anything, not even another NULL.

### LEFT (OUTER) JOIN

```sql
SELECT c.CustomerId, c.Name, COUNT(o.OrderId) AS Orders
FROM   Sales.Customers c
LEFT JOIN Sales.Orders o ON o.CustomerId = c.CustomerId
GROUP BY c.CustomerId, c.Name
ORDER BY c.CustomerId;
```

| CustomerId | Name | Orders |
|---|---|---|
| 1 | Contoso Ltd | 4 |
| 2 | Fabrikam Inc | 2 |
| 3 | Northwind GmbH | 3 |
| 4 | Tailspin Toys | 1 |
| 5 | Adventure Works | 1 |
| 6 | Wingtip Shop | 1 |

Count a column from the optional side (`COUNT(o.OrderId)`), not `COUNT(*)`, so customers with no orders show 0.

**The classic mistake:** a filter on the optional table in `WHERE` turns the outer join back into an inner join.

```sql
-- Wrong: customers without 2026 orders disappear
SELECT c.Name, o.OrderId
FROM Sales.Customers c LEFT JOIN Sales.Orders o ON o.CustomerId = c.CustomerId
WHERE o.OrderDate >= '2026-01-01';

-- Right: put the filter in ON to keep the customer rows
SELECT c.Name, o.OrderId
FROM Sales.Customers c
LEFT JOIN Sales.Orders o ON o.CustomerId = c.CustomerId AND o.OrderDate >= '2026-01-01';
```

**How it flows — filter in WHERE versus ON**

```mermaid
flowchart LR
  A["Customers<br/>6 rows"]:::data --> B["LEFT JOIN Orders<br/>unmatched get NULL columns"]:::step
  B --> C{"Where is the<br/>OrderDate filter?"}:::logic
  C -->|in WHERE| D["NULL >= date is UNKNOWN<br/>NULL-extended rows removed"]:::warn
  D --> E["Behaves like INNER JOIN<br/>customers vanish"]:::warn
  C -->|in ON| F["Filter limits which orders match<br/>customers always kept"]:::step
  F --> G["All 6 customers returned<br/>NULL order if no match"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
ON is evaluated while joining, WHERE afterwards. A WHERE predicate on the optional table rejects the NULL rows the outer join just created.

### Find rows with no match (anti-join via LEFT JOIN)

```sql
SELECT p.ProductId, p.Name
FROM   Sales.Products p
LEFT JOIN Sales.OrderLines l ON l.ProductId = p.ProductId
WHERE  l.OrderId IS NULL;          -- products never sold
```

Test a column that can never be NULL in the optional table (its key). This form and `NOT EXISTS` produce the same plan.

### RIGHT and FULL JOIN

```sql
-- RIGHT JOIN is a LEFT JOIN with the tables swapped; most teams only write LEFT
SELECT e.Name AS Employee, o.OrderId
FROM Sales.Orders o RIGHT JOIN Sales.Employees e ON e.EmployeeId = o.EmployeeId;

-- FULL JOIN: reconcile two lists and see what is missing on either side
SELECT COALESCE(s.CustomerId, t.CustomerId) AS CustomerId,
       s.Email AS StageEmail, t.Email AS TargetEmail,
       CASE WHEN s.CustomerId IS NULL THEN 'Only in target'
            WHEN t.CustomerId IS NULL THEN 'Only in stage'
            WHEN s.Email IS DISTINCT FROM t.Email THEN 'Different'   -- [2022]
            ELSE 'Same' END AS Diff
FROM dbo.CustomerStage s
FULL JOIN Sales.Customers t ON t.CustomerId = s.CustomerId;
```

### CROSS JOIN

```sql
-- Every customer paired with every category: the skeleton of a matrix report
SELECT c.Name, cat.Category
FROM   Sales.Customers c
CROSS JOIN (SELECT DISTINCT Category FROM Sales.Products) cat;      -- 6 x 3 = 18 rows
```

A cross join of N and M rows yields N x M rows; use it deliberately to generate combinations or a calendar and never by forgetting an `ON` clause (an old-style comma join with no `WHERE` does the same).

### Self join

```sql
-- Employee and their manager
SELECT e.Name AS Employee, m.Name AS Manager
FROM   Sales.Employees e
LEFT JOIN Sales.Employees m ON m.EmployeeId = e.ManagerId
ORDER BY e.EmployeeId;
```

| Employee | Manager |
|---|---|
| Alice Reed | NULL |
| Bob Stone | Alice Reed |
| Carla Diaz | Alice Reed |
| Dan Okoye | Bob Stone |
| Eve Park | Dan Okoye |

```sql
-- Pairs of employees in the same department earning the same, each pair once
SELECT a.Name, b.Name, a.Department, a.Salary
FROM   Sales.Employees a
JOIN   Sales.Employees b ON a.Department = b.Department AND a.Salary = b.Salary
                        AND a.EmployeeId < b.EmployeeId;      -- avoids (A,B) and (B,A)
-- Eve Park / Frank Li / Sales / 80000
```

### Non-equi join (range join)

```sql
-- Bucket customers by order volume with a lookup table
WITH Tier (Name, MinOrders, MaxOrders) AS
 (SELECT * FROM (VALUES ('Bronze',0,1),('Silver',2,3),('Gold',4,999)) v(Name,MinOrders,MaxOrders)),
Cnt AS (SELECT CustomerId, COUNT(*) AS n FROM Sales.Orders GROUP BY CustomerId)
SELECT c.CustomerId, c.n, t.Name AS Tier
FROM Cnt c JOIN Tier t ON c.n BETWEEN t.MinOrders AND t.MaxOrders;
```

### Join algorithms and hints

| Algorithm | Best when | Notes |
|---|---|---|
| Nested loops | Small outer input, indexed inner | Cost grows with outer rows |
| Hash match | Large unsorted inputs | Needs memory grant, can spill |
| Merge join | Both inputs sorted on the key | Cheap if indexes provide the order |

You can force one with `INNER HASH JOIN`, `OPTION (LOOP JOIN)` and so on, but treat hints as a diagnostic tool; they remove the optimizer's freedom permanently.

## APPLY

`APPLY` runs a table expression once for each row of the left input, so the right side can reference left columns.

```sql
-- CROSS APPLY: like INNER JOIN; drops left rows where the right side is empty
-- Latest order per customer
SELECT c.Name, lo.OrderId, lo.OrderDate
FROM   Sales.Customers c
CROSS APPLY (SELECT TOP (1) o.OrderId, o.OrderDate
             FROM Sales.Orders o WHERE o.CustomerId = c.CustomerId
             ORDER BY o.OrderDate DESC, o.OrderId DESC) lo;

-- OUTER APPLY: like LEFT JOIN; keeps left rows with NULLs
SELECT p.Name, x.LastSold
FROM   Sales.Products p
OUTER APPLY (SELECT MAX(o.OrderDate) AS LastSold
             FROM Sales.OrderLines l JOIN Sales.Orders o ON o.OrderId = l.OrderId
             WHERE l.ProductId = p.ProductId) x;
```

Use `APPLY` for top-N-per-row, for calling an inline table-valued function per row, and for reusing a computed expression:

```sql
SELECT o.OrderId, v.NetAmount, v.Tax, v.NetAmount + v.Tax AS Gross
FROM   Sales.Orders o
CROSS APPLY (SELECT o.TotalAmount / 1.2 AS NetAmount, o.TotalAmount - o.TotalAmount / 1.2 AS Tax) v;

-- Unpivot columns with APPLY + VALUES
SELECT e.Name, u.Metric, u.Val
FROM   Sales.Employees e
CROSS APPLY (VALUES ('Salary', e.Salary), ('YearsEmployed', DATEDIFF(YEAR, e.HireDate, GETDATE()))) u(Metric, Val);
```

With an index on `Orders (CustomerId, OrderDate DESC)` the first query becomes one seek per customer, which beats a window function when there are few customers and many orders each.

## Semi-joins and anti-joins

```sql
-- Semi-join: customers who have at least one open order
SELECT c.CustomerId, c.Name
FROM   Sales.Customers c
WHERE  EXISTS (SELECT 1 FROM Sales.Orders o WHERE o.CustomerId = c.CustomerId AND o.Status = 'Open');

-- Anti-join: customers who never ordered a Bike
SELECT c.CustomerId, c.Name
FROM   Sales.Customers c
WHERE  NOT EXISTS (SELECT 1
                   FROM Sales.Orders o
                   JOIN Sales.OrderLines l ON l.OrderId = o.OrderId
                   JOIN Sales.Products p ON p.ProductId = l.ProductId
                   WHERE o.CustomerId = c.CustomerId AND p.Category = N'Bikes');
```

`EXISTS` stops at the first match and never duplicates outer rows, unlike a join. The `SELECT 1` is irrelevant; the select list is ignored.

### The NOT IN NULL trap

```sql
BEGIN TRAN;   -- demo only: rolled back so later examples keep the seed data
-- Suppose one order has a NULL EmployeeId
INSERT Sales.Orders (CustomerId, EmployeeId, OrderDate) VALUES (1, NULL, '2026-04-01');

SELECT Name FROM Sales.Employees
WHERE  EmployeeId NOT IN (SELECT EmployeeId FROM Sales.Orders);          -- returns NOTHING

SELECT Name FROM Sales.Employees e
WHERE  NOT EXISTS (SELECT 1 FROM Sales.Orders o WHERE o.EmployeeId = e.EmployeeId);   -- correct
ROLLBACK;
```

**How it flows — the NOT IN NULL trap**

```mermaid
flowchart LR
  A["EmployeeId = 5<br/>NOT IN (1, 2, NULL)"]:::input --> B["Expand<br/>5<>1 AND 5<>2 AND 5<>NULL"]:::step
  B --> C["Evaluate each term<br/>TRUE, TRUE, UNKNOWN"]:::logic
  C --> D["TRUE AND TRUE AND UNKNOWN<br/>= UNKNOWN"]:::data
  D --> E["WHERE keeps only TRUE<br/>row rejected"]:::warn
  E --> F["Zero rows returned<br/>wrong answer"]:::warn
  A -.->|use NOT EXISTS| G["Correlated equality test<br/>NULL never matches, row kept"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
One NULL in the list makes the last comparison UNKNOWN, so the whole AND chain can never be TRUE. NOT EXISTS avoids the problem.

`x NOT IN (1, 2, NULL)` expands to `x <> 1 AND x <> 2 AND x <> NULL`, and the last term is UNKNOWN, so the whole predicate can never be TRUE. Prefer `NOT EXISTS`, or filter the subquery with `WHERE EmployeeId IS NOT NULL`. `IN` has no such trap.

| Pattern | NULL in subquery | Notes |
|---|---|---|
| `IN` / `EXISTS` | Harmless | Equivalent plans |
| `NOT IN` | Returns zero rows | Dangerous |
| `NOT EXISTS` | Correct | Preferred anti-join |
| `LEFT JOIN ... IS NULL` | Correct | Same plan as NOT EXISTS |

## Subqueries and derived tables

```sql
-- Scalar subquery in SELECT (must return one row and one column)
SELECT p.Name, p.ListPrice,
       p.ListPrice - (SELECT AVG(ListPrice) FROM Sales.Products) AS VsAverage
FROM   Sales.Products p;

-- Correlated subquery: orders above the customer's own average
SELECT o.OrderId, o.CustomerId, o.TotalAmount
FROM   Sales.Orders o
WHERE  o.TotalAmount > (SELECT AVG(o2.TotalAmount) FROM Sales.Orders o2 WHERE o2.CustomerId = o.CustomerId);

-- Derived table: aggregate first, then join
SELECT c.Name, t.Orders, t.Spent
FROM   Sales.Customers c
JOIN  (SELECT CustomerId, COUNT(*) AS Orders, SUM(TotalAmount) AS Spent
       FROM Sales.Orders WHERE Status <> 'Cancelled' GROUP BY CustomerId) t
      ON t.CustomerId = c.CustomerId;

-- ANY / ALL
SELECT Name FROM Sales.Products WHERE ListPrice > ALL (SELECT ListPrice FROM Sales.Products WHERE Category = N'Clothing');
```

A correlated subquery is not always a row-by-row loop; the optimizer usually unnests it into a join. A scalar subquery that returns two rows raises error 512 at run time, so use `TOP (1)` with `ORDER BY` or an aggregate when uniqueness is not guaranteed.

## Set operators

```sql
SELECT Country FROM Sales.Customers
UNION                                  -- distinct union, sorts or hashes to remove duplicates
SELECT N'USA';

SELECT CustomerId FROM Sales.Orders WHERE Status = 'Open'
UNION ALL                              -- keeps duplicates, no dedupe cost
SELECT CustomerId FROM Sales.Orders WHERE Status = 'Shipped';

-- Customers who ordered both Bikes and Accessories
SELECT o.CustomerId FROM Sales.Orders o JOIN Sales.OrderLines l ON l.OrderId = o.OrderId
       JOIN Sales.Products p ON p.ProductId = l.ProductId WHERE p.Category = N'Bikes'
INTERSECT
SELECT o.CustomerId FROM Sales.Orders o JOIN Sales.OrderLines l ON l.OrderId = o.OrderId
       JOIN Sales.Products p ON p.ProductId = l.ProductId WHERE p.Category = N'Accessories';

-- Customers with orders but none cancelled
SELECT CustomerId FROM Sales.Orders
EXCEPT
SELECT CustomerId FROM Sales.Orders WHERE Status = 'Cancelled';
```

| Operator | Result | Duplicates | NULL handling |
|---|---|---|---|
| `UNION ALL` | All rows of both | Kept | n/a |
| `UNION` | Distinct union | Removed | NULLs are equal |
| `INTERSECT` | Rows in both | Removed | NULLs are equal |
| `EXCEPT` | Rows in first not in second | Removed | NULLs are equal |

Unlike `=`, set operators treat NULLs as equal, which is why `EXCEPT` is the easiest NULL-safe row comparer. Column counts and compatible types must match; the column names come from the first query; `ORDER BY` applies once at the very end. Precedence: `INTERSECT` binds tighter than `UNION` and `EXCEPT`, so parenthesize mixed queries.

## Classic problems

### 1. Top N per group

Top 2 orders by amount for each customer.

```sql
-- Window function version
WITH ranked AS
(
    SELECT CustomerId, OrderId, TotalAmount,
           ROW_NUMBER() OVER (PARTITION BY CustomerId ORDER BY TotalAmount DESC, OrderId) AS rn
    FROM   Sales.Orders
)
SELECT CustomerId, OrderId, TotalAmount FROM ranked WHERE rn <= 2 ORDER BY CustomerId, rn;
```

| CustomerId | OrderId | TotalAmount |
|---|---|---|
| 1 | 1 | 1245.00 |
| 1 | 8 | 310.00 |
| 2 | 3 | 1860.00 |
| 2 | 9 | 1200.00 |
| 3 | 4 | 2300.00 |
| 3 | 12 | 1857.00 |

```sql
-- APPLY version: faster when the customer list is small and (CustomerId, TotalAmount) is indexed
SELECT c.CustomerId, t.OrderId, t.TotalAmount
FROM   Sales.Customers c
CROSS APPLY (SELECT TOP (2) OrderId, TotalAmount FROM Sales.Orders o
             WHERE o.CustomerId = c.CustomerId ORDER BY TotalAmount DESC) t;
```

Use `RANK` or `DENSE_RANK` instead of `ROW_NUMBER` if ties should all be included, or `TOP (1) WITH TIES` for N = 1.

### 2. Second highest salary (Nth highest)

```sql
-- DENSE_RANK handles ties: two people on the top salary still leave a "second"
SELECT DISTINCT Salary
FROM  (SELECT Salary, DENSE_RANK() OVER (ORDER BY Salary DESC) AS r FROM Sales.Employees) x
WHERE r = 2;                                     -- 170000

-- Without window functions
SELECT MAX(Salary) FROM Sales.Employees WHERE Salary < (SELECT MAX(Salary) FROM Sales.Employees);

-- OFFSET/FETCH over distinct values; NULL if there is no Nth
SELECT (SELECT DISTINCT Salary FROM Sales.Employees ORDER BY Salary DESC OFFSET 1 ROW FETCH NEXT 1 ROW ONLY) AS SecondHighest;

-- Second highest per department
SELECT Department, Name, Salary
FROM  (SELECT *, DENSE_RANK() OVER (PARTITION BY Department ORDER BY Salary DESC) AS r FROM Sales.Employees) x
WHERE r = 2;
```

Wrapping the OFFSET query in a scalar subquery returns NULL when no row exists, which is the usual requirement.

### 3. Find and delete duplicates

```sql
-- Find: same Email used more than once
SELECT Email, COUNT(*) AS Copies
FROM   Sales.Customers WHERE Email IS NOT NULL
GROUP BY Email HAVING COUNT(*) > 1;

-- See every duplicate row with a rank
SELECT CustomerId, Email,
       ROW_NUMBER() OVER (PARTITION BY Email ORDER BY CreatedAt, CustomerId) AS rn
FROM   Sales.Customers WHERE Email IS NOT NULL;

-- Delete all but the first of each group: delete through a CTE
WITH d AS
(
    SELECT ROW_NUMBER() OVER (PARTITION BY Email ORDER BY CreatedAt, CustomerId) AS rn
    FROM   Sales.Customers WHERE Email IS NOT NULL
)
DELETE FROM d WHERE rn > 1;
```

Re-parent child rows before deleting if foreign keys point at the duplicates. To prevent recurrence add `CREATE UNIQUE INDEX ... WHERE Email IS NOT NULL`. For whole-row duplicates in a heap, `SELECT DISTINCT * INTO` a new table, then swap names.

### 4. Gaps and islands

Given order ids with missing numbers, find the contiguous runs (islands) and the holes (gaps).

```sql
-- Islands: id - ROW_NUMBER() is constant inside a consecutive run
WITH g AS
(
    SELECT OrderId, OrderId - ROW_NUMBER() OVER (ORDER BY OrderId) AS grp
    FROM   Sales.Orders WHERE OrderId NOT IN (4, 5, 9)        -- simulate deleted rows
)
SELECT MIN(OrderId) AS IslandStart, MAX(OrderId) AS IslandEnd, COUNT(*) AS Len
FROM   g GROUP BY grp ORDER BY IslandStart;
```

| IslandStart | IslandEnd | Len |
|---|---|---|
| 1 | 3 | 3 |
| 6 | 8 | 3 |
| 10 | 12 | 3 |

```sql
-- Gaps: compare each id to the next one
SELECT OrderId + 1 AS GapStart, NextId - 1 AS GapEnd
FROM  (SELECT OrderId, LEAD(OrderId) OVER (ORDER BY OrderId) AS NextId
       FROM Sales.Orders WHERE OrderId NOT IN (4, 5, 9)) x
WHERE NextId - OrderId > 1;                                  -- (4,5) and (9,9)
```

**How it flows — gaps and islands**

```mermaid
flowchart LR
  A["Sorted ids<br/>1 2 3 6 7 8 10 11 12"]:::input --> B["ROW_NUMBER<br/>1 2 3 4 5 6 7 8 9"]:::step
  B --> C["grp = id - row number<br/>0 0 0 2 2 2 3 3 3"]:::logic
  C --> D["GROUP BY grp<br/>MIN and MAX per group"]:::data
  D --> E["Islands<br/>1-3, 6-8, 10-12"]:::output
  A --> F["LEAD id<br/>next id in order"]:::step
  F --> G["next - id > 1<br/>marks a gap"]:::logic
  G --> H["Gaps<br/>4-5 and 9"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Inside a consecutive run both the id and the row number rise by one, so their difference is constant and works as a group key. LEAD finds the holes directly.

Date islands (consecutive days with orders) use the same trick with `DATEADD(DAY, -ROW_NUMBER() OVER (ORDER BY d), d)` as the group key. Group on distinct dates first.

### 5. Running totals

```sql
SELECT OrderId, OrderDate, TotalAmount,
       SUM(TotalAmount) OVER (ORDER BY OrderDate, OrderId
                              ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS RunningTotal
FROM   Sales.Orders;
```

| OrderId | OrderDate | TotalAmount | RunningTotal |
|---|---|---|---|
| 1 | 2025-01-10 | 1245.00 | 1245.00 |
| 2 | 2025-02-14 | 95.00 | 1340.00 |
| 3 | 2025-02-20 | 1860.00 | 3200.00 |

Always write `ROWS` explicitly. The default frame with `ORDER BY` is `RANGE ... CURRENT ROW`, which treats ties as peers and spills to disk much more slowly. Per customer, add `PARTITION BY CustomerId`. Before 2012 the alternative was a correlated subquery or a quirky update; avoid both.

### 6. Missing dates with a calendar table

```sql
-- Generate the series on the fly [2022]
SELECT CAST(DATEADD(DAY, value, '2026-03-01') AS date) AS d
FROM   GENERATE_SERIES(0, 30);

-- Orders per day including days with none
WITH cal AS (SELECT CAST(DATEADD(DAY, value, '2026-03-01') AS date) AS d FROM GENERATE_SERIES(0, 30))
SELECT cal.d, COUNT(o.OrderId) AS Orders, ISNULL(SUM(o.TotalAmount), 0) AS Revenue
FROM   cal
LEFT JOIN Sales.Orders o ON o.OrderDate = cal.d
GROUP BY cal.d ORDER BY cal.d;
```

Before 2022 use a recursive CTE with `OPTION (MAXRECURSION 0)` or a tally table. For production, keep a permanent `dbo.Calendar` (DateKey, Year, Month, DayName, IsWeekend, IsHoliday, FiscalPeriod) populated for 30 years; it makes holiday and fiscal logic a join instead of code.

```sql
-- Tally-table alternative for any version
WITH n AS (SELECT TOP (31) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) - 1 AS i FROM sys.all_objects)
SELECT DATEADD(DAY, i, '2026-03-01') AS d FROM n;
```

### 7. Employee hierarchy (recursive CTE)

```sql
WITH org AS
(
    SELECT EmployeeId, Name, ManagerId, 0 AS Level,
           CAST(Name AS nvarchar(400)) AS Path
    FROM   Sales.Employees WHERE ManagerId IS NULL                 -- anchor
    UNION ALL
    SELECT e.EmployeeId, e.Name, e.ManagerId, o.Level + 1,
           CAST(o.Path + N' > ' + e.Name AS nvarchar(400))
    FROM   Sales.Employees e
    JOIN   org o ON e.ManagerId = o.EmployeeId                     -- recursive member
)
SELECT REPLICATE('    ', Level) + Name AS Org, Level, Path
FROM   org ORDER BY Path;
```

| Org | Level | Path |
|---|---|---|
| Alice Reed | 0 | Alice Reed |
| &nbsp;&nbsp;Bob Stone | 1 | Alice Reed > Bob Stone |
| &nbsp;&nbsp;&nbsp;&nbsp;Dan Okoye | 2 | Alice Reed > Bob Stone > Dan Okoye |
| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Eve Park | 3 | Alice Reed > Bob Stone > Dan Okoye > Eve Park |

**How it flows — recursive CTE**

```mermaid
flowchart TD
  A["Anchor member<br/>ManagerId IS NULL: Alice, Level 0"]:::input --> B["Working set<br/>rows from last pass"]:::data
  B --> C["Recursive member<br/>JOIN employees ON ManagerId = EmployeeId"]:::step
  C --> D{"New rows found?"}:::logic
  D -->|yes| E["Append Level + 1<br/>and extend Path"]:::step
  E --> B
  D -->|no| F["Final SELECT<br/>whole org tree"]:::output
  C -.->|data cycle or depth over 100| G["Error 530 MAXRECURSION"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The anchor seeds the first level, then each pass joins the previous pass to find the next level. It stops when a pass returns nothing, or errors at the recursion limit.

Chapter 26 goes deeper (bill of materials, cycles, hierarchyid). The default recursion limit is 100; raise with `OPTION (MAXRECURSION 0)` only when you are sure the data has no cycles.

### 8. More one-liners worth memorizing

```sql
-- Customers with more orders than the average customer
SELECT CustomerId FROM Sales.Orders GROUP BY CustomerId
HAVING COUNT(*) > (SELECT AVG(n * 1.0) FROM (SELECT COUNT(*) n FROM Sales.Orders GROUP BY CustomerId) t);

-- Employees earning more than their manager
SELECT e.Name FROM Sales.Employees e JOIN Sales.Employees m ON m.EmployeeId = e.ManagerId WHERE e.Salary > m.Salary;

-- Customers whose every order is Closed (relational division, simple form)
SELECT CustomerId FROM Sales.Orders GROUP BY CustomerId HAVING MIN(CASE WHEN Status = 'Closed' THEN 1 ELSE 0 END) = 1;

-- Month with the highest revenue
SELECT TOP (1) WITH TIES FORMAT(OrderDate, 'yyyy-MM') AS Month, SUM(TotalAmount) AS Revenue
FROM Sales.Orders GROUP BY FORMAT(OrderDate, 'yyyy-MM') ORDER BY SUM(TotalAmount) DESC;

-- Delete rows in A that exist in B using EXCEPT-style logic
DELETE a FROM dbo.A a WHERE EXISTS (SELECT 1 FROM dbo.B b WHERE b.Id = a.Id);
```

## Choosing between join forms

| Question | Use |
|---|---|
| Do matching rows exist? | `EXISTS` |
| Which rows have no match? | `NOT EXISTS` (never `NOT IN` on nullable columns) |
| I need columns from the other table | `JOIN` |
| Top row(s) per outer row | `CROSS APPLY (SELECT TOP ...)` or `ROW_NUMBER` |
| Compare two result sets | `EXCEPT` / `INTERSECT` |
| Rank within group | window function |

## Key points
- Filters on the optional side of an outer join belong in `ON`, not `WHERE`, or the join degrades to an inner join.
- `NOT IN` returns no rows when the subquery yields any NULL; use `NOT EXISTS`.
- `CROSS APPLY` is an inner row-by-row join, `OUTER APPLY` is the left join equivalent; both enable top-N per row and inline function calls.
- `UNION ALL` is cheaper than `UNION`; set operators treat NULLs as equal, making `EXCEPT` ideal for NULL-safe diffs.
- Top N per group: `ROW_NUMBER` with `PARTITION BY`, or `CROSS APPLY TOP` backed by a matching index.
- Nth highest: `DENSE_RANK` handles ties, `OFFSET/FETCH` over `DISTINCT` is the compact form.
- Delete duplicates through a CTE using `ROW_NUMBER() > 1`, then add a unique index so they cannot return.
- Gaps and islands: subtract `ROW_NUMBER()` from the value to form a group key, or compare with `LEAD`.
- Always specify `ROWS BETWEEN` for running totals; use a calendar table or `GENERATE_SERIES` [2022] to include empty periods.

## Quiz
Q: Why does `WHERE o.OrderDate >= '2026-01-01'` after a LEFT JOIN drop customers without orders?
- [ ] LEFT JOIN requires an ON clause with a date
- [x] The predicate is false for the NULL-extended rows so they are filtered out
- [ ] The optimizer rewrites it as a RIGHT JOIN
Why: NULL >= date is UNKNOWN, which WHERE treats as not true, undoing the outer join.

Q: What does `SELECT ... WHERE x NOT IN (SELECT col FROM t)` return when `col` contains a NULL?
- [ ] All rows where x is not in the list
- [x] No rows
- [ ] An error
Why: The comparison with NULL is UNKNOWN, so the combined NOT IN predicate can never be true.

Q: Which operator treats two NULLs as equal?
- [ ] `=`
- [ ] `JOIN ... ON a = b`
- [x] `EXCEPT`
Why: Set operators use distinctness semantics where NULLs compare equal, unlike the equality operator.

Q: Which function ranks without gaps so the second highest distinct salary is simply rank 2?
- [ ] `ROW_NUMBER`
- [ ] `RANK`
- [x] `DENSE_RANK`
Why: DENSE_RANK assigns consecutive ranks to distinct values, even when ties occur.

Q: In the gaps-and-islands technique, what is constant inside a run of consecutive integers?
- [ ] The value itself
- [x] The value minus its ROW_NUMBER over the sorted values
- [ ] The value plus the count of rows
Why: Both advance by one per row inside a run, so the difference stays the same until a gap occurs.

Q: Which frame should you write explicitly for a fast running total?
- [ ] `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`
- [x] `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`
- [ ] No frame; the default is always fastest
Why: The default with ORDER BY is RANGE, which handles peers and uses a slower on-disk spool, while ROWS is computed in memory.
