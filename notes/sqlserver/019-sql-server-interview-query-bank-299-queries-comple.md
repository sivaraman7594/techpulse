<!-- part: Large Query Banks -->
# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)
> From your notes · Claude · updated 3 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A 299+ query bank in fifteen categories on the HR, e-commerce, banking, library and hospital schemas, ending in analytics scenarios and gotchas.

```mermaid
flowchart LR
    A["299 queries"] --> B["Core querying"]
    A --> C["Functions"]
    A --> D["Programmability"]
    A --> E["Operations"]
    A --> F["Applied"]
    B --> B1["Select, joins, aggregation, subqueries, windows"]
    C --> C1["String, date, data modification"]
    D --> D1["Procs, functions, triggers"]
    E --> E1["Transactions, security, JSON XML, indexes"]
    F --> F1["Analytics scenarios and gotchas"]
```

### Key points
- **Joins (25)** - extended join shapes, anti and semi joins.
- **Windows (25)** - ranking, frames, LAG/LEAD, running and moving averages.
- **Strings/dates (40)** - STRING_AGG, STRING_SPLIT, DATEFROMPARTS, EOMONTH.
- **Transactions** - isolation levels, deadlocks, locking hints.
- **Security** - roles, row-level security, dynamic data masking.
- **Indexes** - covering, filtered, include columns, reading plans.
- **Analytics (30)** - retention, funnels, cohorts, gaps and islands.
- **Gotchas (29)** - NULL logic, implicit conversion, integer division.
- **Master index** - use it to revise by category.

### Quick example
```sql
SELECT 5 / 2 AS IntDiv, 5 / 2.0 AS DecDiv;
-- IntDiv  DecDiv
-- 2       2.500000
```

> [!TIP]
> The gotcha category is the best last-day revision: integer division, NULL in NOT IN, and BETWEEN with datetimes.
<!-- visual:end -->

## SQL Server Interview Query Bank — 299+ Queries (Complete Coverage)

Builds on your earlier SQL banks with 195+ NEW queries across topics not yet fully covered — string/date functions in depth, transactions/concurrency, security, JSON/XML, data types, and a large "tricky interview questions" section — using the same HR/E-Commerce/Banking/Library/Hospital schemas for consistency.

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 1. Employees with salary in a specific list of values
SELECT * FROM Employees WHERE Salary IN (50000, 60000, 70000);

-- 2. Employees NOT in a specific department list
SELECT * FROM Employees WHERE DeptId NOT IN (1, 2);

-- 3. Case-insensitive name search
SELECT * FROM Employees WHERE LOWER(Name) = LOWER('raj');

-- 4. Employees with a NULL email OR empty string email
SELECT * FROM Employees WHERE Email IS NULL OR Email = '';

-- 5. Select every column except one (must list explicitly in SQL Server)
SELECT EmpId, Name, DeptId, Salary FROM Employees;   -- no SELECT * EXCEPT in T-SQL

-- 6. Top 10 percent highest earners
SELECT TOP 10 PERCENT * FROM Employees ORDER BY Salary DESC;

-- 7. Random sample of 5 rows
SELECT TOP 5 * FROM Employees ORDER BY NEWID();

-- 8. Employees with names matching a pattern using wildcards
SELECT * FROM Employees WHERE Name LIKE '_a%';   -- 2nd letter is 'a'

-- 9. Filter using a NOT LIKE pattern
SELECT * FROM Employees WHERE Name NOT LIKE 'A%';

-- 10. Employees within a specific ID range using BETWEEN
SELECT * FROM Employees WHERE EmpId BETWEEN 10 AND 20;

-- 11. Combine AND/OR with proper parentheses precedence
SELECT * FROM Employees WHERE (DeptId = 1 OR DeptId = 2) AND Salary > 50000;

-- 12. Select with a computed/derived column
SELECT Name, Salary, Salary * 12 AS AnnualSalary FROM Employees;

-- 13. Filter rows where a column value equals another column
SELECT * FROM OrderItems WHERE Quantity > UnitPrice;   -- illustrative comparison across columns

-- 14. Use ISNULL to substitute a default in the SELECT list
SELECT Name, ISNULL(ManagerId, 0) AS ManagerIdOrZero FROM Employees;

-- 15. SELECT DISTINCT on multiple columns
SELECT DISTINCT DeptId, Gender FROM Employees;
```

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 16. Three-way join (Employees, Departments, Orders)
SELECT e.Name, d.DeptName, o.Amount
FROM Employees e
JOIN Departments d ON e.DeptId = d.DeptId
JOIN Orders o ON o.EmpId = e.EmpId;

-- 17. Join with a non-equality condition (range join)
SELECT e.Name, e.Salary, s.SalaryBand
FROM Employees e
JOIN SalaryBands s ON e.Salary BETWEEN s.MinSalary AND s.MaxSalary;

-- 18. Join using multiple conditions in ON clause
SELECT * FROM Orders o
JOIN OrderDetails od ON o.OrderId = od.OrderId AND od.Quantity > 1;

-- 19. LEFT JOIN with a filter that must go in the ON clause (not WHERE) to preserve outer rows
SELECT d.DeptName, e.Name
FROM Departments d
LEFT JOIN Employees e ON d.DeptId = e.DeptId AND e.Salary > 60000;
-- (Putting "e.Salary > 60000" in WHERE instead would silently convert this into an INNER JOIN)

-- 20. Anti-join pattern using LEFT JOIN + IS NULL vs NOT EXISTS (two ways, same result)
SELECT c.Name FROM Customers c LEFT JOIN Orders o ON c.CustomerId = o.CustomerId WHERE o.OrderId IS NULL;
SELECT c.Name FROM Customers c WHERE NOT EXISTS (SELECT 1 FROM Orders o WHERE o.CustomerId = c.CustomerId);

-- 21. Join three tables with one being optional (double LEFT JOIN)
SELECT p.Name, a.ApptDate, d.Name AS DoctorName
FROM Patients p
LEFT JOIN Appointments a ON p.PatientId = a.PatientId
LEFT JOIN Doctors d ON a.DoctorId = d.DoctorId;

-- 22. Join on a computed expression
SELECT e.Name, d.DeptName
FROM Employees e
JOIN Departments d ON UPPER(e.Email) LIKE '%' + UPPER(d.DeptName) + '%';

-- 23. Self-join to find employees who share the same manager
SELECT e1.Name AS Emp1, e2.Name AS Emp2
FROM Employees e1
JOIN Employees e2 ON e1.ManagerId = e2.ManagerId AND e1.EmpId < e2.EmpId;

-- 24. Join with UNION to combine results from two related but structurally different queries
SELECT Name, 'Employee' AS Type FROM Employees
UNION
SELECT CustomerName, 'Customer' AS Type FROM Accounts;

-- 25. Find records with NO matching row in THREE related tables (chained anti-join)
SELECT p.Name FROM Patients p
WHERE NOT EXISTS (SELECT 1 FROM Appointments a WHERE a.PatientId = p.PatientId)
AND NOT EXISTS (SELECT 1 FROM Billing b WHERE b.PatientId = p.PatientId);

-- 26. Join two tables and pick the "latest" related row per parent (APPLY operator)
SELECT e.Name, latest.OrderDate
FROM Employees e
CROSS APPLY (
    SELECT TOP 1 OrderDate FROM Orders o WHERE o.EmpId = e.EmpId ORDER BY OrderDate DESC
) AS latest;

-- 27. OUTER APPLY - like LEFT JOIN but for correlated subqueries returning multiple/zero rows
SELECT e.Name, recent.OrderDate
FROM Employees e
OUTER APPLY (
    SELECT TOP 3 OrderDate FROM Orders o WHERE o.EmpId = e.EmpId ORDER BY OrderDate DESC
) AS recent;

-- 28. Join with a derived table (subquery as a table source)
SELECT e.Name, deptStats.AvgSalary
FROM Employees e
JOIN (SELECT DeptId, AVG(Salary) AS AvgSalary FROM Employees GROUP BY DeptId) AS deptStats
    ON e.DeptId = deptStats.DeptId;

-- 29. Multiple LEFT JOINs to build a full denormalized report row
SELECT o.OrderId, c.Name, p.ProductName, oi.Quantity
FROM Orders o
LEFT JOIN Customers c ON o.CustomerId = c.CustomerId
LEFT JOIN OrderItems oi ON o.OrderId = oi.OrderId
LEFT JOIN Products p ON oi.ProductId = p.ProductId;

-- 30. Find records that exist in table A but with a DIFFERENT value in table B (change detection join)
SELECT s.ProductId, s.Price AS StagingPrice, p.Price AS CurrentPrice
FROM StagingProducts s
JOIN Products p ON s.ProductId = p.ProductId
WHERE s.Price <> p.Price;

-- 31. Join to find "sibling" rows within a hierarchy (same parent, different child)
SELECT c1.Name AS Category1, c2.Name AS Category2
FROM Categories c1
JOIN Categories c2 ON c1.ParentId = c2.ParentId AND c1.CategoryId < c2.CategoryId;

-- 32. Semi-join pattern (IN with a subquery vs JOIN with DISTINCT, comparing approaches)
SELECT * FROM Products WHERE ProductId IN (SELECT ProductId FROM OrderItems);
SELECT DISTINCT p.* FROM Products p JOIN OrderItems oi ON p.ProductId = oi.ProductId;

-- 33. Join and pivot-like aggregation to compare two time periods side by side
SELECT p.ProductName,
       SUM(CASE WHEN o.OrderDate < '2026-01-01' THEN oi.Quantity ELSE 0 END) AS LastYearQty,
       SUM(CASE WHEN o.OrderDate >= '2026-01-01' THEN oi.Quantity ELSE 0 END) AS ThisYearQty
FROM Products p
JOIN OrderItems oi ON p.ProductId = oi.ProductId
JOIN Orders o ON oi.OrderId = o.OrderId
GROUP BY p.ProductName;

-- 34. Join with COALESCE to handle NULL from an outer join gracefully
SELECT e.Name, COALESCE(m.Name, 'No Manager Assigned') AS Manager
FROM Employees e
LEFT JOIN Employees m ON e.ManagerId = m.EmpId;

-- 35. Find the closest matching row by date (nearest-neighbor join pattern using APPLY)
SELECT o.OrderId, o.OrderDate, nearestPromo.PromoName
FROM Orders o
CROSS APPLY (
    SELECT TOP 1 PromoName FROM Promotions p
    WHERE p.PromoDate <= o.OrderDate
    ORDER BY p.PromoDate DESC
) AS nearestPromo;

-- 36. Join filtering on aggregated child data (HAVING-style filter via subquery join)
SELECT c.Name FROM Customers c
JOIN (SELECT CustomerId FROM Orders GROUP BY CustomerId HAVING COUNT(*) >= 5) AS frequent
    ON c.CustomerId = frequent.CustomerId;

-- 37. Full Outer Join to reconcile two data sources (find mismatches both ways)
SELECT ISNULL(a.AccountId, b.AccountId) AS AccountId, a.Balance AS SystemA, b.Balance AS SystemB
FROM Accounts a
FULL OUTER JOIN AccountsBackup b ON a.AccountId = b.AccountId
WHERE a.Balance <> b.Balance OR a.AccountId IS NULL OR b.AccountId IS NULL;

-- 38. Join using STRING_SPLIT to match against a comma-separated filter list
SELECT * FROM Employees
WHERE DeptId IN (SELECT CAST(value AS INT) FROM STRING_SPLIT('1,2,3', ','));

-- 39. Join two fact-like tables sharing a common dimension key (star-schema style)
SELECT d.DeptName, SUM(o.Amount) AS TotalSales
FROM Orders o
JOIN Employees e ON o.EmpId = e.EmpId
JOIN Departments d ON e.DeptId = d.DeptId
GROUP BY d.DeptName;

-- 40. Recursive-like traversal using a self-join for one level of hierarchy plus a UNION for the next
SELECT e.Name AS Employee, m.Name AS Manager, gm.Name AS GrandManager
FROM Employees e
LEFT JOIN Employees m ON e.ManagerId = m.EmpId
LEFT JOIN Employees gm ON m.ManagerId = gm.EmpId;
```

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 41. COUNT(*) vs COUNT(column) - difference with NULLs
SELECT COUNT(*) AS TotalRows, COUNT(ManagerId) AS NonNullManagers FROM Employees;

-- 42. GROUP BY with ROLLUP for subtotals and grand total
SELECT DeptId, Gender, SUM(Salary) AS TotalSalary
FROM Employees
GROUP BY ROLLUP(DeptId, Gender);

-- 43. GROUP BY with CUBE for all combination subtotals
SELECT DeptId, Gender, COUNT(*) AS Cnt
FROM Employees
GROUP BY CUBE(DeptId, Gender);

-- 44. GROUPING SETS for custom combinations of subtotals
SELECT DeptId, Gender, SUM(Salary) AS TotalSalary
FROM Employees
GROUP BY GROUPING SETS ((DeptId), (Gender), ());

-- 45. Use GROUPING() function to distinguish a real NULL from a ROLLUP-generated subtotal row
SELECT DeptId, SUM(Salary), GROUPING(DeptId) AS IsSubtotal
FROM Employees GROUP BY ROLLUP(DeptId);

-- 46. Conditional aggregation with multiple CASE branches
SELECT
    SUM(CASE WHEN Salary < 40000 THEN 1 ELSE 0 END) AS LowEarners,
    SUM(CASE WHEN Salary BETWEEN 40000 AND 70000 THEN 1 ELSE 0 END) AS MidEarners,
    SUM(CASE WHEN Salary > 70000 THEN 1 ELSE 0 END) AS HighEarners
FROM Employees;

-- 47. STDEV and VAR for statistical analysis
SELECT STDEV(Salary) AS SalaryStdDev, VAR(Salary) AS SalaryVariance FROM Employees;

-- 48. COUNT DISTINCT within an aggregate
SELECT DeptId, COUNT(DISTINCT Gender) AS GenderVariety FROM Employees GROUP BY DeptId;

-- 49. MIN/MAX on dates
SELECT MIN(HireDate) AS Earliest, MAX(HireDate) AS Latest FROM Employees;

-- 50. Aggregate with a FILTER-like pattern using CASE inside SUM (SQL Server has no native FILTER clause)
SELECT DeptId, SUM(CASE WHEN Gender = 'F' THEN Salary ELSE 0 END) AS FemaleSalaryTotal
FROM Employees GROUP BY DeptId;

-- 51. Nested aggregation - average of departmental totals
SELECT AVG(DeptTotal) AS AvgOfDeptTotals FROM (
    SELECT SUM(Salary) AS DeptTotal FROM Employees GROUP BY DeptId
) AS x;

-- 52. HAVING with multiple conditions
SELECT DeptId, COUNT(*) AS Cnt, AVG(Salary) AS Avg
FROM Employees
GROUP BY DeptId
HAVING COUNT(*) > 2 AND AVG(Salary) > 50000;

-- 53. Aggregate over a joined result with a filtered base
SELECT d.DeptName, COUNT(o.OrderId) AS OrderCount
FROM Departments d
JOIN Employees e ON d.DeptId = e.DeptId
JOIN Orders o ON e.EmpId = o.EmpId
WHERE o.OrderDate >= '2026-01-01'
GROUP BY d.DeptName;

-- 54. STRING_AGG with ORDER BY inside the aggregate
SELECT DeptId, STRING_AGG(Name, ', ') WITHIN GROUP (ORDER BY Name) AS Employees
FROM Employees GROUP BY DeptId;

-- 55. Percentile calculation using PERCENTILE_CONT
SELECT DISTINCT DeptId,
    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY Salary) OVER (PARTITION BY DeptId) AS MedianSalary
FROM Employees;

-- 56. APPROX_COUNT_DISTINCT for large-scale approximate counting (SQL Server 2019+)
SELECT APPROX_COUNT_DISTINCT(CustomerId) AS ApproxUniqueCustomers FROM Orders;

-- 57. Aggregate with a self-referencing HAVING comparing to overall average (two-step)
SELECT DeptId, AVG(Salary) AS DeptAvg
FROM Employees
GROUP BY DeptId
HAVING AVG(Salary) > (SELECT AVG(Salary) FROM Employees);

-- 58. Count of NULL vs non-NULL values per column
SELECT
    SUM(CASE WHEN ManagerId IS NULL THEN 1 ELSE 0 END) AS NullManagers,
    SUM(CASE WHEN ManagerId IS NOT NULL THEN 1 ELSE 0 END) AS HasManager
FROM Employees;

-- 59. Weighted average using SUM of products divided by SUM of weights
SELECT SUM(Salary * 1.0) / COUNT(*) AS SimpleAvg,   -- for comparison
       SUM(CASE WHEN Gender = 'F' THEN Salary ELSE 0 END) * 1.0 / NULLIF(SUM(CASE WHEN Gender = 'F' THEN 1 ELSE 0 END), 0) AS FemaleAvg
FROM Employees;

-- 60. Aggregate distinct combinations for a "unique visitor" style report
SELECT COUNT(*) AS UniqueDeptGenderCombos FROM (SELECT DISTINCT DeptId, Gender FROM Employees) AS x;
```

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 61. Scalar subquery in the SELECT list (per-row correlated value)
SELECT Name, Salary, (SELECT AVG(Salary) FROM Employees e2 WHERE e2.DeptId = e1.DeptId) AS DeptAvg
FROM Employees e1;

-- 62. Subquery in the FROM clause (derived table) with aliasing
SELECT deptSummary.DeptId, deptSummary.Total FROM
(SELECT DeptId, SUM(Salary) AS Total FROM Employees GROUP BY DeptId) AS deptSummary
WHERE deptSummary.Total > 100000;

-- 63. Correlated subquery using EXISTS with multiple conditions
SELECT e.Name FROM Employees e
WHERE EXISTS (SELECT 1 FROM Orders o WHERE o.EmpId = e.EmpId AND o.Amount > 1000);

-- 64. Subquery to find records with the MINIMUM value per group (not using window functions)
SELECT e.Name, e.DeptId, e.Salary
FROM Employees e
WHERE e.Salary = (SELECT MIN(Salary) FROM Employees e2 WHERE e2.DeptId = e.DeptId);

-- 65. Nested subqueries (subquery within a subquery, 3 levels)
SELECT Name FROM Employees
WHERE DeptId IN (
    SELECT DeptId FROM Departments WHERE Location IN (
        SELECT Location FROM Departments WHERE Budget > (SELECT AVG(Budget) FROM Departments)
    )
);

-- 66. Subquery in UPDATE statement
UPDATE Employees
SET Salary = Salary * 1.05
WHERE DeptId IN (SELECT DeptId FROM Departments WHERE Location = 'Chennai');

-- 67. Subquery in DELETE statement
DELETE FROM Orders
WHERE CustomerId IN (SELECT CustomerId FROM Customers WHERE JoinDate < '2020-01-01');

-- 68. Subquery returning multiple columns using EXISTS (not IN)
SELECT d.DeptName FROM Departments d
WHERE EXISTS (SELECT 1 FROM Employees e WHERE e.DeptId = d.DeptId AND e.Salary > 60000 AND e.Gender = 'F');

-- 69. Subquery with TOP 1 for "latest record per entity" pattern
SELECT e.Name,
    (SELECT TOP 1 OrderDate FROM Orders o WHERE o.EmpId = e.EmpId ORDER BY OrderDate DESC) AS LastOrderDate
FROM Employees e;

-- 70. Subquery comparing against an aggregate from a DIFFERENT table entirely
SELECT * FROM Products WHERE Price > (SELECT AVG(Amount) FROM Orders);

-- 71. Subquery to find records where a related count is ZERO
SELECT d.DeptName FROM Departments d
WHERE (SELECT COUNT(*) FROM Employees e WHERE e.DeptId = d.DeptId) = 0;

-- 72. Subquery to calculate a percentage of total (correlated with an outer aggregate)
SELECT p.ProductName,
    (SELECT SUM(oi.Quantity * oi.UnitPrice) FROM OrderItems oi WHERE oi.ProductId = p.ProductId) * 100.0 /
    (SELECT SUM(Quantity * UnitPrice) FROM OrderItems) AS PercentOfTotalRevenue
FROM Products p;

-- 73. Subquery in a CHECK constraint (conceptual - constraints can't directly reference other tables in SQL Server; shown as illustrative alternative via trigger)
-- SQL Server CHECK constraints cannot contain subqueries; cross-table validation requires a trigger instead.

-- 74. Using a subquery to simulate a "greatest-n-per-group" without window functions (2nd highest per dept)
SELECT e1.Name, e1.DeptId, e1.Salary
FROM Employees e1
WHERE 1 = (SELECT COUNT(*) FROM Employees e2 WHERE e2.DeptId = e1.DeptId AND e2.Salary > e1.Salary);

-- 75. Subquery used to dynamically build a WHERE IN filter from another business rule
SELECT * FROM Employees
WHERE EmpId IN (SELECT EmpId FROM Orders WHERE Amount > (SELECT AVG(Amount) FROM Orders));

-- 76. Correlated subquery counting related rows inline (avoids a separate JOIN + GROUP BY)
SELECT c.Name, (SELECT COUNT(*) FROM Orders o WHERE o.CustomerId = c.CustomerId) AS OrderCount
FROM Customers c;

-- 77. Subquery with NOT IN and a NULL-safety consideration (classic gotcha)
-- DANGEROUS if the subquery can return NULL - NOT IN with any NULL in the list returns NO rows at all!
SELECT * FROM Employees WHERE ManagerId NOT IN (SELECT EmpId FROM Employees WHERE EmpId IS NOT NULL);
-- SAFER equivalent using NOT EXISTS (unaffected by NULLs):
SELECT * FROM Employees e WHERE NOT EXISTS (SELECT 1 FROM Employees m WHERE m.EmpId = e.ManagerId);

-- 78. Subquery to find the "runner-up" (2nd distinct value) generically
SELECT MAX(Salary) FROM Employees WHERE Salary < (SELECT MAX(Salary) FROM Employees);

-- 79. Subquery filtering based on a date range calculated from another subquery
SELECT * FROM Orders
WHERE OrderDate > (SELECT DATEADD(MONTH, -1, MAX(OrderDate)) FROM Orders);

-- 80. Multi-column subquery comparison using row constructor syntax
SELECT * FROM Employees e
WHERE (e.DeptId, e.Salary) IN (SELECT DeptId, MAX(Salary) FROM Employees GROUP BY DeptId);
```

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 81. SUM() OVER with no PARTITION BY (grand total alongside detail rows)
SELECT Name, Salary, SUM(Salary) OVER () AS CompanyTotalSalary FROM Employees;

-- 82. AVG() OVER with PARTITION BY only (no ordering, so it's a full-partition average per row)
SELECT Name, DeptId, Salary, AVG(Salary) OVER (PARTITION BY DeptId) AS DeptAvg FROM Employees;

-- 83. Frame clause: ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING (moving average of 3)
SELECT OrderDate, Amount,
    AVG(Amount) OVER (ORDER BY OrderDate ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING) AS MovingAvg3
FROM Orders;

-- 84. Frame clause: RANGE vs ROWS distinction (RANGE includes peer rows with equal ORDER BY value)
SELECT OrderDate, Amount,
    SUM(Amount) OVER (ORDER BY OrderDate RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS RunningTotalByDateGroup
FROM Orders;

-- 85. CUME_DIST - cumulative distribution (percentage of rows with value <= current)
SELECT Name, Salary, CUME_DIST() OVER (ORDER BY Salary) AS CumulativeDistribution FROM Employees;

-- 86. PERCENT_RANK - relative rank as a percentage
SELECT Name, Salary, PERCENT_RANK() OVER (ORDER BY Salary) AS PercentRank FROM Employees;

-- 87. LAST_VALUE with proper frame specification (common gotcha - needs explicit frame to work as expected)
SELECT Name, Salary,
    LAST_VALUE(Salary) OVER (ORDER BY Salary ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS HighestOverall
FROM Employees;

-- 88. Multiple window functions in a single query for a full analytics row
SELECT Name, DeptId, Salary,
    RANK() OVER (PARTITION BY DeptId ORDER BY Salary DESC) AS DeptRank,
    SUM(Salary) OVER (PARTITION BY DeptId) AS DeptTotal,
    Salary * 1.0 / SUM(Salary) OVER (PARTITION BY DeptId) AS PctOfDept
FROM Employees;

-- 89. NTILE combined with a filter to get just the top quartile
WITH Quartiles AS (
    SELECT Name, Salary, NTILE(4) OVER (ORDER BY Salary DESC) AS Quartile FROM Employees
)
SELECT * FROM Quartiles WHERE Quartile = 1;

-- 90. LAG with a default value for the first row (no NULL)
SELECT Name, Salary, LAG(Salary, 1, 0) OVER (ORDER BY Salary) AS PrevSalaryOrZero FROM Employees;

-- 91. LEAD to compute days until the NEXT order per customer
SELECT CustomerId, OrderDate,
    DATEDIFF(DAY, OrderDate, LEAD(OrderDate) OVER (PARTITION BY CustomerId ORDER BY OrderDate)) AS DaysToNextOrder
FROM Orders;

-- 92. Window function combined with a CTE to filter on the window result (can't filter directly in WHERE)
WITH RankedEmployees AS (
    SELECT Name, DeptId, Salary, ROW_NUMBER() OVER (PARTITION BY DeptId ORDER BY Salary DESC) AS rn
    FROM Employees
)
SELECT * FROM RankedEmployees WHERE rn <= 3;   -- top 3 earners per department

-- 93. Detecting gaps in a numeric sequence using LAG
SELECT OrderId, OrderId - LAG(OrderId) OVER (ORDER BY OrderId) AS GapFromPrevious FROM Orders;

-- 94. Identify the start of a new "streak" using LAG comparison (gaps and islands setup)
SELECT EmpId, OrderDate,
    CASE WHEN DATEDIFF(DAY, LAG(OrderDate) OVER (PARTITION BY EmpId ORDER BY OrderDate), OrderDate) = 1
         THEN 0 ELSE 1 END AS IsNewStreak
FROM Orders;

-- 95. Rank products within category AND overall simultaneously
SELECT ProductName, CategoryId, Price,
    RANK() OVER (PARTITION BY CategoryId ORDER BY Price DESC) AS RankInCategory,
    RANK() OVER (ORDER BY Price DESC) AS OverallRank
FROM Products;

-- 96. Window function to compute a "percent change from first value in partition"
SELECT EmpId, OrderDate, Amount,
    (Amount - FIRST_VALUE(Amount) OVER (PARTITION BY EmpId ORDER BY OrderDate)) * 100.0 /
    FIRST_VALUE(Amount) OVER (PARTITION BY EmpId ORDER BY OrderDate) AS PctChangeFromFirst
FROM Orders;

-- 97. COUNT() OVER as a running count (distinct from a simple aggregate COUNT)
SELECT OrderId, OrderDate, COUNT(*) OVER (ORDER BY OrderDate ROWS UNBOUNDED PRECEDING) AS RunningOrderCount
FROM Orders;

-- 98. MIN/MAX OVER for a running minimum and maximum
SELECT OrderDate, Amount,
    MIN(Amount) OVER (ORDER BY OrderDate ROWS UNBOUNDED PRECEDING) AS RunningMin,
    MAX(Amount) OVER (ORDER BY OrderDate ROWS UNBOUNDED PRECEDING) AS RunningMax
FROM Orders;

-- 99. Deduplicate rows keeping the most recently updated using ROW_NUMBER + DELETE
WITH Ranked AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY Email ORDER BY EmpId DESC) AS rn FROM Employees
)
DELETE FROM Ranked WHERE rn > 1;

-- 100. Window function for year-to-date (YTD) running total, resetting each year
SELECT OrderDate, Amount,
    SUM(Amount) OVER (PARTITION BY YEAR(OrderDate) ORDER BY OrderDate ROWS UNBOUNDED PRECEDING) AS YTDTotal
FROM Orders;

-- 101. Compare each row to the department's median using PERCENTILE_CONT as a window function
SELECT Name, DeptId, Salary,
    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY Salary) OVER (PARTITION BY DeptId) AS DeptMedian
FROM Employees;

-- 102. Find the Nth highest value per group generically using DENSE_RANK
WITH Ranked AS (
    SELECT Name, DeptId, Salary, DENSE_RANK() OVER (PARTITION BY DeptId ORDER BY Salary DESC) AS drnk
    FROM Employees
)
SELECT * FROM Ranked WHERE drnk = 2;   -- 2nd highest per department, handling ties correctly

-- 103. Window aggregate combined with DISTINCT to avoid duplicate summary rows per group
SELECT DISTINCT DeptId, SUM(Salary) OVER (PARTITION BY DeptId) AS DeptTotal FROM Employees;

-- 104. Sessionization pattern - group consecutive orders within 30 minutes into a "session"
SELECT *,
    SUM(CASE WHEN DATEDIFF(MINUTE, LAG(OrderDate) OVER (PARTITION BY CustomerId ORDER BY OrderDate), OrderDate) > 30
             OR LAG(OrderDate) OVER (PARTITION BY CustomerId ORDER BY OrderDate) IS NULL THEN 1 ELSE 0 END)
        OVER (PARTITION BY CustomerId ORDER BY OrderDate ROWS UNBOUNDED PRECEDING) AS SessionId
FROM Orders;

-- 105. Ranking with ties handled explicitly for a leaderboard (RANK vs DENSE_RANK side by side)
SELECT Name, Salary,
    RANK() OVER (ORDER BY Salary DESC) AS Rnk,
    DENSE_RANK() OVER (ORDER BY Salary DESC) AS DenseRnk,
    ROW_NUMBER() OVER (ORDER BY Salary DESC) AS RowNum
FROM Employees;
```

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 106. LEFT and RIGHT to extract fixed-length substrings
SELECT Name, LEFT(Name, 3) AS FirstThree, RIGHT(Name, 3) AS LastThree FROM Employees;

-- 107. PATINDEX to find position of a pattern (supports wildcards, unlike CHARINDEX)
SELECT Name, PATINDEX('%[0-9]%', Name) AS FirstDigitPosition FROM Employees;

-- 108. STUFF to insert/replace part of a string
SELECT STUFF('Hello World', 7, 5, 'SQL Server') AS Result;   -- "Hello SQL Server"

-- 109. REPLICATE to repeat a string N times (useful for padding)
SELECT REPLICATE('0', 5 - LEN(CAST(EmpId AS VARCHAR))) + CAST(EmpId AS VARCHAR) AS PaddedId FROM Employees;

-- 110. RIGHT-pad using FORMAT or concatenation with REPLICATE
SELECT Name + REPLICATE(' ', 20 - LEN(Name)) AS PaddedName FROM Employees;

-- 111. TRANSLATE to replace multiple characters at once (SQL Server 2017+)
SELECT TRANSLATE('2026-08-03', '-', '/') AS SlashFormat;

-- 112. STRING_ESCAPE to prepare a string for embedding in JSON
SELECT STRING_ESCAPE('Line1' + CHAR(10) + 'Line2', 'json') AS Escaped;

-- 113. Reverse a string using the built-in REVERSE function
SELECT REVERSE(Name) FROM Employees;

-- 114. Count occurrences of a substring using LEN and REPLACE trick
SELECT Name, (LEN(Name) - LEN(REPLACE(Name, 'a', ''))) AS CountOfA FROM Employees;

-- 115. CONCAT_WS to join strings with a separator, skipping NULLs automatically
SELECT CONCAT_WS(', ', City, State, Country) AS FullLocation FROM Customers;

-- 116. Extract the domain from a URL/email using SUBSTRING + CHARINDEX combo
SELECT Email, SUBSTRING(Email, CHARINDEX('@', Email) + 1, LEN(Email)) AS Domain FROM Employees;

-- 117. Check if a string is numeric using TRY_CAST (safer than ISNUMERIC, which has quirks)
SELECT Name FROM Employees WHERE TRY_CAST(Name AS INT) IS NOT NULL;

-- 118. QUOTENAME to safely wrap an identifier (prevents SQL injection in dynamic SQL for object names)
SELECT QUOTENAME('Employee Table') AS SafeIdentifier;   -- [Employee Table]

-- 119. FORMAT for locale-aware number/date formatting
SELECT FORMAT(1234567.891, 'N2', 'en-IN') AS FormattedNumber;

-- 120. Split a delimited string into rows using STRING_SPLIT (SQL Server 2016+)
SELECT value FROM STRING_SPLIT('apple,banana,cherry', ',');

-- 121. STRING_SPLIT with the ordinal position (SQL Server 2022+ enable_ordinal parameter)
SELECT value, ordinal FROM STRING_SPLIT('apple,banana,cherry', ',', 1);

-- 122. Trim specific characters (not just whitespace) using TRIM with characters argument (2017+)
SELECT TRIM('*' FROM '***Hello***') AS Trimmed;

-- 123. Case conversion combined with pattern check for validation
SELECT * FROM Employees WHERE Email = LOWER(Email);   -- flags emails NOT already lowercase

-- 124. Extract initials from a full name using string functions (no LINQ/app code)
SELECT Name, LEFT(Name, 1) + LEFT(SUBSTRING(Name, CHARINDEX(' ', Name) + 1, LEN(Name)), 1) AS Initials
FROM Employees WHERE CHARINDEX(' ', Name) > 0;

-- 125. Generate a slug from a product name (lowercase, replace spaces with hyphens)
SELECT ProductName, LOWER(REPLACE(REPLACE(ProductName, ' ', '-'), '''', '')) AS Slug FROM Products;
```

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 126. Extract individual date parts
SELECT OrderDate, YEAR(OrderDate) AS Yr, MONTH(OrderDate) AS Mo, DAY(OrderDate) AS Dy, DATEPART(QUARTER, OrderDate) AS Qtr
FROM Orders;

-- 127. DATENAME for readable month/weekday names
SELECT OrderDate, DATENAME(MONTH, OrderDate) AS MonthName, DATENAME(WEEKDAY, OrderDate) AS DayName FROM Orders;

-- 128. Calculate age precisely (accounting for whether birthday has occurred this year)
SELECT Name, DOB,
    DATEDIFF(YEAR, DOB, GETDATE()) -
    CASE WHEN (MONTH(GETDATE()) < MONTH(DOB)) OR (MONTH(GETDATE()) = MONTH(DOB) AND DAY(GETDATE()) < DAY(DOB))
         THEN 1 ELSE 0 END AS Age
FROM Patients;

-- 129. Find the first and last day of the current month
SELECT DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1) AS FirstDayOfMonth, EOMONTH(GETDATE()) AS LastDayOfMonth;

-- 130. Find the first day of the current quarter
SELECT DATEADD(QUARTER, DATEDIFF(QUARTER, 0, GETDATE()), 0) AS FirstDayOfQuarter;

-- 131. Calculate business days between two dates (excluding weekends, simplified)
SELECT DATEDIFF(DAY, '2026-08-01', '2026-08-31')
     - (DATEDIFF(WEEK, '2026-08-01', '2026-08-31') * 2) AS ApproxBusinessDays;

-- 132. Find records from "last month" dynamically
SELECT * FROM Orders
WHERE OrderDate >= DATEADD(MONTH, DATEDIFF(MONTH, 0, GETDATE()) - 1, 0)
AND OrderDate < DATEADD(MONTH, DATEDIFF(MONTH, 0, GETDATE()), 0);

-- 133. Find records from "this fiscal year" (assuming fiscal year starts April 1)
SELECT * FROM Orders
WHERE OrderDate >= CASE WHEN MONTH(GETDATE()) >= 4
    THEN DATEFROMPARTS(YEAR(GETDATE()), 4, 1) ELSE DATEFROMPARTS(YEAR(GETDATE()) - 1, 4, 1) END;

-- 134. Convert between time zones using AT TIME ZONE (SQL Server 2016+)
SELECT GETUTCDATE() AT TIME ZONE 'UTC' AT TIME ZONE 'India Standard Time' AS ISTTime;

-- 135. Calculate the difference in exact hours/minutes between two datetimes
SELECT DATEDIFF(MINUTE, LoanDate, ReturnDate) / 60.0 AS HoursOut FROM Loans WHERE ReturnDate IS NOT NULL;

-- 136. Find overlapping date ranges (interval overlap detection)
SELECT a.ApptId, b.ApptId FROM Appointments a
JOIN Appointments b ON a.DoctorId = b.DoctorId AND a.ApptId < b.ApptId
WHERE a.ApptDate < DATEADD(MINUTE, 30, b.ApptDate) AND b.ApptDate < DATEADD(MINUTE, 30, a.ApptDate);

-- 137. Generate a series of dates between a range (recursive CTE calendar table)
WITH Calendar AS (
    SELECT CAST('2026-01-01' AS DATE) AS DateValue
    UNION ALL
    SELECT DATEADD(DAY, 1, DateValue) FROM Calendar WHERE DateValue < '2026-01-31'
)
SELECT * FROM Calendar OPTION (MAXRECURSION 366);

-- 138. Find the day of the week distribution of orders
SELECT DATENAME(WEEKDAY, OrderDate) AS DayOfWeek, COUNT(*) AS OrderCount
FROM Orders GROUP BY DATENAME(WEEKDAY, OrderDate), DATEPART(WEEKDAY, OrderDate)
ORDER BY DATEPART(WEEKDAY, OrderDate);

-- 139. ISDATE to validate a string is a proper date before conversion
SELECT * FROM StagingData WHERE ISDATE(DateColumn) = 1;

-- 140. TRY_CONVERT with a specific style code for parsing ambiguous date formats
SELECT TRY_CONVERT(DATE, '31/12/2026', 103) AS ParsedDate;   -- style 103 = dd/mm/yyyy

-- 141. Find the number of days in a given month dynamically
SELECT DAY(EOMONTH(GETDATE())) AS DaysInCurrentMonth;

-- 142. Calculate someone's next birthday date
SELECT Name, DOB,
    CASE WHEN DATEFROMPARTS(YEAR(GETDATE()), MONTH(DOB), DAY(DOB)) < CAST(GETDATE() AS DATE)
         THEN DATEFROMPARTS(YEAR(GETDATE()) + 1, MONTH(DOB), DAY(DOB))
         ELSE DATEFROMPARTS(YEAR(GETDATE()), MONTH(DOB), DAY(DOB)) END AS NextBirthday
FROM Patients;

-- 143. Group records into custom "time of day" buckets (Morning/Afternoon/Evening)
SELECT ApptDate,
    CASE WHEN DATEPART(HOUR, ApptDate) < 12 THEN 'Morning'
         WHEN DATEPART(HOUR, ApptDate) < 17 THEN 'Afternoon'
         ELSE 'Evening' END AS TimeOfDay
FROM Appointments;

-- 144. SWITCHOFFSET to adjust a datetimeoffset value to a different offset
SELECT SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30') AS ISTOffsetTime;

-- 145. Find records exactly N days old using DATEADD comparison instead of DATEDIFF (SARGable version)
SELECT * FROM Orders WHERE OrderDate = CAST(DATEADD(DAY, -7, GETDATE()) AS DATE);
```

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 146. INSERT multiple rows in a single statement
INSERT INTO Departments (DeptName, Location) VALUES ('Legal', 'Delhi'), ('Marketing', 'Pune');

-- 147. INSERT ... SELECT to copy filtered data between tables
INSERT INTO ArchivedOrders (OrderId, OrderDate, Amount)
SELECT OrderId, OrderDate, Amount FROM Orders WHERE OrderDate < '2024-01-01';

-- 148. UPDATE with a JOIN to another table for the new values
UPDATE e SET e.Salary = e.Salary * 1.1
FROM Employees e JOIN Departments d ON e.DeptId = d.DeptId
WHERE d.DeptName = 'IT';

-- 149. UPDATE using OUTPUT clause to capture changed rows
UPDATE Employees SET Salary = Salary * 1.05
OUTPUT deleted.Salary AS OldSalary, inserted.Salary AS NewSalary, inserted.EmpId
WHERE DeptId = 1;

-- 150. DELETE using OUTPUT to log what was removed
DELETE FROM Orders
OUTPUT deleted.OrderId, deleted.Amount INTO DeletedOrdersLog
WHERE Status = 'Cancelled' AND OrderDate < '2024-01-01';

-- 151. INSERT with OUTPUT to retrieve the generated identity value
INSERT INTO Departments (DeptName) OUTPUT inserted.DeptId VALUES ('R&D');

-- 152. Conditional UPDATE using CASE inline
UPDATE Employees
SET Salary = CASE WHEN Salary < 40000 THEN Salary * 1.15 WHEN Salary < 70000 THEN Salary * 1.10 ELSE Salary * 1.05 END;

-- 153. UPSERT via IF EXISTS check (alternative to MERGE for simple cases)
IF EXISTS (SELECT 1 FROM Products WHERE ProductName = 'Widget')
    UPDATE Products SET Price = 150 WHERE ProductName = 'Widget';
ELSE
    INSERT INTO Products (ProductName, Price) VALUES ('Widget', 150);

-- 154. TRUNCATE vs DELETE with identity reset comparison
DELETE FROM Employees; DBCC CHECKIDENT ('Employees', RESEED, 0);   -- manual reset after DELETE
TRUNCATE TABLE Employees;   -- automatically resets identity

-- 155. Bulk update using a table-valued parameter pattern (conceptual, requires a TYPE first)
-- CREATE TYPE EmployeeUpdateType AS TABLE (EmpId INT, NewSalary DECIMAL(10,2));
UPDATE e SET e.Salary = t.NewSalary FROM Employees e JOIN @EmployeeUpdates t ON e.EmpId = t.EmpId;

-- 156. INSERT with a computed column reference to another inserted value in the same row
INSERT INTO OrderItems (OrderId, ProductId, Quantity, UnitPrice)
VALUES (101, 5, 3, (SELECT Price FROM Products WHERE ProductId = 5));

-- 157. UPDATE limited to TOP N rows (batch-friendly update to avoid huge locks)
UPDATE TOP (1000) Orders SET Status = 'Archived' WHERE OrderDate < '2020-01-01';

-- 158. DELETE with a JOIN condition spanning two tables
DELETE oi FROM OrderItems oi
JOIN Products p ON oi.ProductId = p.ProductId
WHERE p.Stock = 0 AND p.Discontinued = 1;

-- 159. Safely handle a potential duplicate key insert using TRY/CATCH
BEGIN TRY
    INSERT INTO Employees (Email, Name) VALUES ('raj@co.com', 'Raj');
END TRY
BEGIN CATCH
    PRINT 'Duplicate email - insert skipped: ' + ERROR_MESSAGE();
END CATCH;

-- 160. INSERT INTO ... SELECT with column mapping and constant/default values mixed in
INSERT INTO AuditLog (EmpId, Action, ActionDate)
SELECT EmpId, 'BULK_IMPORT', GETDATE() FROM Employees WHERE DeptId = 1;

-- 161. UPDATE STATISTICS after a large bulk data change (performance maintenance)
UPDATE STATISTICS Employees;

-- 162. Conditional bulk delete using EXISTS to only remove truly orphaned rows
DELETE FROM OrderItems
WHERE NOT EXISTS (SELECT 1 FROM Orders o WHERE o.OrderId = OrderItems.OrderId);

-- 163. INSERT default values explicitly
INSERT INTO Employees DEFAULT VALUES;   -- only works if all columns have defaults or allow NULL

-- 164. Batch UPDATE in a loop to avoid one giant transaction locking the whole table
WHILE EXISTS (SELECT 1 FROM Orders WHERE Status = 'Pending' AND OrderDate < '2024-01-01')
BEGIN
    UPDATE TOP (500) Orders SET Status = 'Expired' WHERE Status = 'Pending' AND OrderDate < '2024-01-01';
END;

-- 165. Set-based UPDATE using a CTE for readability (equivalent to a subquery UPDATE)
WITH LowStock AS (SELECT * FROM Products WHERE Stock < 10)
UPDATE LowStock SET Stock = Stock + 50;
```

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 166. Stored procedure with OUTPUT parameter
CREATE PROCEDURE GetEmployeeCount @DeptId INT, @Count INT OUTPUT
AS BEGIN SELECT @Count = COUNT(*) FROM Employees WHERE DeptId = @DeptId; END;

-- 167. Stored procedure with default parameter values
CREATE PROCEDURE GetEmployees @DeptId INT = NULL
AS BEGIN SELECT * FROM Employees WHERE (@DeptId IS NULL OR DeptId = @DeptId); END;

-- 168. Stored procedure returning multiple result sets
CREATE PROCEDURE GetEmployeeDashboard @DeptId INT
AS BEGIN
    SELECT * FROM Employees WHERE DeptId = @DeptId;
    SELECT COUNT(*) AS TeamSize FROM Employees WHERE DeptId = @DeptId;
END;

-- 169. Stored procedure using a table-valued parameter for bulk insert
CREATE TYPE EmployeeTableType AS TABLE (Name VARCHAR(100), DeptId INT, Salary DECIMAL(10,2));
CREATE PROCEDURE BulkInsertEmployees @Employees EmployeeTableType READONLY
AS BEGIN INSERT INTO Employees (Name, DeptId, Salary) SELECT Name, DeptId, Salary FROM @Employees; END;

-- 170. Stored procedure with full error handling and error re-throw
CREATE PROCEDURE SafeUpdateSalary @EmpId INT, @NewSalary DECIMAL(10,2)
AS BEGIN
    BEGIN TRY
        UPDATE Employees SET Salary = @NewSalary WHERE EmpId = @EmpId;
    END TRY
    BEGIN CATCH
        INSERT INTO ErrorLog (ErrorMessage, ErrorDate) VALUES (ERROR_MESSAGE(), GETDATE());
        THROW;
    END CATCH
END;

-- 171. Scalar function with a default parameter
CREATE FUNCTION CalculateBonus(@Salary DECIMAL(10,2), @Percent DECIMAL(5,2) = 10)
RETURNS DECIMAL(10,2)
AS BEGIN RETURN @Salary * @Percent / 100; END;

-- 172. Inline table-valued function (more performant than multi-statement TVFs)
CREATE FUNCTION GetHighEarners(@MinSalary DECIMAL(10,2))
RETURNS TABLE
AS RETURN (SELECT * FROM Employees WHERE Salary >= @MinSalary);

-- 173. Multi-statement table-valued function with internal logic
CREATE FUNCTION GetEmployeeHierarchy(@ManagerId INT)
RETURNS @Result TABLE (EmpId INT, Name VARCHAR(100), Level INT)
AS BEGIN
    INSERT INTO @Result SELECT EmpId, Name, 0 FROM Employees WHERE ManagerId = @ManagerId;
    RETURN;
END;

-- 174. Trigger that logs both INSERT and UPDATE operations (combined trigger)
CREATE TRIGGER trg_EmployeeAudit ON Employees
AFTER INSERT, UPDATE
AS BEGIN
    INSERT INTO AuditLog (Action, EmpId, ActionDate)
    SELECT CASE WHEN EXISTS (SELECT 1 FROM deleted) THEN 'UPDATE' ELSE 'INSERT' END, EmpId, GETDATE()
    FROM inserted;
END;

-- 175. INSTEAD OF INSERT trigger on a view (allows inserting through a joined view)
CREATE TRIGGER trg_InsteadOfInsertView ON EmployeeDepartmentView
INSTEAD OF INSERT
AS BEGIN
    INSERT INTO Employees (Name, DeptId) SELECT Name, DeptId FROM inserted;
END;

-- 176. Trigger enforcing a business rule across two tables (prevent overselling stock)
CREATE TRIGGER trg_PreventOversell ON OrderItems
AFTER INSERT
AS BEGIN
    IF EXISTS (
        SELECT 1 FROM inserted i JOIN Products p ON i.ProductId = p.ProductId
        WHERE i.Quantity > p.Stock
    )
    BEGIN
        RAISERROR('Insufficient stock for one or more items', 16, 1);
        ROLLBACK TRANSACTION;
    END
END;

-- 177. DDL trigger to audit schema changes (rare but sometimes asked at senior level)
CREATE TRIGGER trg_AuditSchemaChanges ON DATABASE
FOR CREATE_TABLE, ALTER_TABLE, DROP_TABLE
AS BEGIN
    INSERT INTO SchemaChangeLog (EventType, EventDate, LoginName)
    SELECT EVENTDATA().value('(/EVENT_INSTANCE/EventType)[1]', 'NVARCHAR(100)'), GETDATE(), SUSER_NAME();
END;

-- 178. Recursive scalar function (careful - limited recursion depth in SQL Server, max 32 levels)
CREATE FUNCTION FactorialRecursive(@n INT)
RETURNS BIGINT
AS BEGIN
    IF @n <= 1 RETURN 1;
    RETURN @n * dbo.FactorialRecursive(@n - 1);
END;

-- 179. Stored procedure implementing soft-delete with audit trail in one transaction
CREATE PROCEDURE SoftDeleteEmployee @EmpId INT
AS BEGIN
    BEGIN TRANSACTION;
    UPDATE Employees SET IsDeleted = 1, DeletedAt = GETDATE() WHERE EmpId = @EmpId;
    INSERT INTO AuditLog (Action, EmpId, ActionDate) VALUES ('SOFT_DELETE', @EmpId, GETDATE());
    COMMIT TRANSACTION;
END;

-- 180. Function using APPLY internally for row-by-row lookup logic
CREATE FUNCTION GetLatestOrderAmount(@EmpId INT)
RETURNS DECIMAL(10,2)
AS BEGIN
    DECLARE @Amount DECIMAL(10,2);
    SELECT TOP 1 @Amount = Amount FROM Orders WHERE EmpId = @EmpId ORDER BY OrderDate DESC;
    RETURN @Amount;
END;

-- 181. Stored procedure with TRY_CATCH capturing full error details for logging
CREATE PROCEDURE LoggedOperation
AS BEGIN
    BEGIN TRY
        -- risky operation here
    END TRY
    BEGIN CATCH
        SELECT ERROR_NUMBER() AS ErrNum, ERROR_SEVERITY() AS Severity, ERROR_STATE() AS State,
               ERROR_PROCEDURE() AS Proc, ERROR_LINE() AS Line, ERROR_MESSAGE() AS Msg;
    END CATCH
END;

-- 182. Trigger to maintain a denormalized summary column automatically (running total maintenance)
CREATE TRIGGER trg_UpdateCustomerTotalSpend ON Orders
AFTER INSERT
AS BEGIN
    UPDATE c SET c.TotalSpend = c.TotalSpend + i.Amount
    FROM Customers c JOIN inserted i ON c.CustomerId = i.CustomerId;
END;

-- 183. Stored procedure using dynamic SQL safely with sp_executesql and parameters (prevents injection)
CREATE PROCEDURE SearchEmployeesDynamic @SearchTerm NVARCHAR(100)
AS BEGIN
    DECLARE @sql NVARCHAR(MAX) = N'SELECT * FROM Employees WHERE Name LIKE @Term';
    EXEC sp_executesql @sql, N'@Term NVARCHAR(100)', @Term = '%' + @SearchTerm + '%';
END;

-- 184. Function to check business hours validity (used in constraints/validation logic)
CREATE FUNCTION IsWithinBusinessHours(@dt DATETIME)
RETURNS BIT
AS BEGIN
    RETURN CASE WHEN DATEPART(HOUR, @dt) BETWEEN 9 AND 17 AND DATENAME(WEEKDAY, @dt) NOT IN ('Saturday', 'Sunday')
                THEN 1 ELSE 0 END;
END;

-- 185. Stored procedure that returns a status code + message pattern (common API-backing pattern)
CREATE PROCEDURE TryPlaceOrder @CustomerId INT, @Amount DECIMAL(10,2), @StatusCode INT OUTPUT, @Message NVARCHAR(200) OUTPUT
AS BEGIN
    IF NOT EXISTS (SELECT 1 FROM Customers WHERE CustomerId = @CustomerId)
    BEGIN SET @StatusCode = 404; SET @Message = 'Customer not found'; RETURN; END
    INSERT INTO Orders (CustomerId, Amount, OrderDate) VALUES (@CustomerId, @Amount, GETDATE());
    SET @StatusCode = 200; SET @Message = 'Order placed successfully';
END;

-- 186. View combining data from multiple tables, used for simplified reporting access
CREATE VIEW vw_EmployeeFullDetails AS
SELECT e.EmpId, e.Name, d.DeptName, e.Salary, m.Name AS ManagerName
FROM Employees e
JOIN Departments d ON e.DeptId = d.DeptId
LEFT JOIN Employees m ON e.ManagerId = m.EmpId;

-- 187. Updatable view with WITH CHECK OPTION to enforce the view's WHERE clause on writes
CREATE VIEW vw_ITEmployees AS
SELECT * FROM Employees WHERE DeptId = 1
WITH CHECK OPTION;   -- prevents UPDATE/INSERT through this view from putting a row OUTSIDE DeptId = 1

-- 188. Schema-bound view required for creating an indexed view
CREATE VIEW vw_DeptSalaryTotals WITH SCHEMABINDING AS
SELECT DeptId, SUM(Salary) AS TotalSalary, COUNT_BIG(*) AS EmpCount
FROM dbo.Employees GROUP BY DeptId;

-- 189. Create the actual index on the schema-bound view (materializes it)
CREATE UNIQUE CLUSTERED INDEX IX_vw_DeptSalaryTotals ON vw_DeptSalaryTotals(DeptId);

-- 190. Function to generate the next available employee code (business ID generation)
CREATE FUNCTION GetNextEmployeeCode()
RETURNS VARCHAR(20)
AS BEGIN
    DECLARE @MaxNum INT;
    SELECT @MaxNum = ISNULL(MAX(CAST(SUBSTRING(EmpCode, 4, 10) AS INT)), 0) FROM Employees;
    RETURN 'EMP' + RIGHT('0000' + CAST(@MaxNum + 1 AS VARCHAR), 4);
END;
```

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 191. Explicit transaction with savepoints for partial rollback
BEGIN TRANSACTION;
UPDATE Accounts SET Balance = Balance - 100 WHERE AccountId = 1;
SAVE TRANSACTION AfterDebit;
UPDATE Accounts SET Balance = Balance + 100 WHERE AccountId = 2;
IF @@ERROR <> 0 ROLLBACK TRANSACTION AfterDebit;
COMMIT TRANSACTION;

-- 192. TRY/CATCH wrapped transaction (the standard safe pattern)
BEGIN TRY
    BEGIN TRANSACTION;
    UPDATE Accounts SET Balance = Balance - 500 WHERE AccountId = 1;
    UPDATE Accounts SET Balance = Balance + 500 WHERE AccountId = 2;
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;

-- 193. Check current transaction isolation level
DBCC USEROPTIONS;

-- 194. Use WITH (NOLOCK) hint to avoid blocking on a read (and understand the dirty-read trade-off)
SELECT * FROM Orders WITH (NOLOCK) WHERE Status = 'Pending';

-- 195. Use sp_lock / sys.dm_tran_locks to inspect current locks (diagnostic query)
SELECT resource_type, resource_database_id, request_mode, request_status
FROM sys.dm_tran_locks WHERE request_session_id = @@SPID;

-- 196. Detect and handle a deadlock victim error in application-facing procedure
BEGIN TRY
    -- transactional work here
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 1205   -- deadlock victim error code
        PRINT 'Deadlock detected, consider retry logic';
    THROW;
END CATCH;

-- 197. SET TRANSACTION ISOLATION LEVEL SNAPSHOT for optimistic concurrency
SET TRANSACTION ISOLATION LEVEL SNAPSHOT;
BEGIN TRANSACTION;
SELECT * FROM Accounts WHERE AccountId = 1;
COMMIT TRANSACTION;

-- 198. Enable READ_COMMITTED_SNAPSHOT at the database level (reduces blocking for readers)
ALTER DATABASE MyDb SET READ_COMMITTED_SNAPSHOT ON;

-- 199. Use sp_getapplock for application-level locking (custom mutex-like behavior)
BEGIN TRANSACTION;
EXEC sp_getapplock @Resource = 'ProcessPayroll', @LockMode = 'Exclusive';
-- critical section work here
EXEC sp_releaseapplock @Resource = 'ProcessPayroll';
COMMIT TRANSACTION;

-- 200. Optimistic concurrency check using a ROWVERSION column before UPDATE
UPDATE Products SET Price = 200
WHERE ProductId = 5 AND RowVersion = @OriginalRowVersion;
-- if 0 rows affected, another process modified the row first (concurrency conflict detected)

-- 201. XACT_ABORT to ensure the ENTIRE batch rolls back on any error automatically
SET XACT_ABORT ON;
BEGIN TRANSACTION;
UPDATE Accounts SET Balance = Balance - 100 WHERE AccountId = 1;
UPDATE Accounts SET Balance = Balance + 100 WHERE AccountId = 999;   -- fails if AccountId doesn't exist... (FK violation, etc.)
COMMIT TRANSACTION;

-- 202. Check @@TRANCOUNT to understand nested transaction depth
BEGIN TRANSACTION;
BEGIN TRANSACTION;   -- nested - @@TRANCOUNT is now 2, but only the OUTERMOST commit truly commits
SELECT @@TRANCOUNT AS CurrentDepth;
COMMIT TRANSACTION;
COMMIT TRANSACTION;

-- 203. Query blocking sessions (who is blocking whom)
SELECT blocking_session_id, session_id, wait_type, wait_time
FROM sys.dm_exec_requests WHERE blocking_session_id <> 0;

-- 204. Set a lock timeout to avoid indefinite waiting
SET LOCK_TIMEOUT 5000;   -- milliseconds
UPDATE Employees SET Salary = Salary * 1.1 WHERE DeptId = 1;

-- 205. Use READPAST hint to skip locked rows instead of waiting (queue-processing pattern)
SELECT TOP 10 * FROM JobQueue WITH (READPAST) WHERE Status = 'Pending';
```

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 206. Create a login and a database user, then map them
CREATE LOGIN AppUser WITH PASSWORD = 'StrongP@ssword123!';
CREATE USER AppUser FOR LOGIN AppUser;

-- 207. Grant specific permissions on a table
GRANT SELECT, INSERT, UPDATE ON Employees TO AppUser;

-- 208. Revoke a previously granted permission
REVOKE INSERT ON Employees FROM AppUser;

-- 209. Deny a permission explicitly (DENY overrides GRANT even from another role)
DENY DELETE ON Employees TO AppUser;

-- 210. Create a role and assign users to it for group-based permission management
CREATE ROLE HRStaff;
GRANT SELECT, UPDATE ON Employees TO HRStaff;
ALTER ROLE HRStaff ADD MEMBER AppUser;

-- 211. Row-Level Security policy to restrict which rows a user can see
CREATE FUNCTION dbo.fn_SecurityPredicate(@DeptId INT) RETURNS TABLE
WITH SCHEMABINDING AS RETURN SELECT 1 AS Result WHERE @DeptId = CAST(SESSION_CONTEXT(N'UserDeptId') AS INT);

CREATE SECURITY POLICY DeptFilter
ADD FILTER PREDICATE dbo.fn_SecurityPredicate(DeptId) ON dbo.Employees;

-- 212. Dynamic Data Masking to hide sensitive columns from unprivileged users
ALTER TABLE Employees ALTER COLUMN Email ADD MASKED WITH (FUNCTION = 'email()');

-- 213. Always Encrypted column setup (conceptual - requires column master/encryption keys first)
-- ALTER TABLE Employees ALTER COLUMN Salary DECIMAL(10,2) ENCRYPTED WITH (COLUMN_ENCRYPTION_KEY = CEK1, ...);

-- 214. Audit login attempts using SQL Server Audit (high-level setup)
CREATE SERVER AUDIT AppAudit TO FILE (FILEPATH = 'C:\Audits\');
CREATE SERVER AUDIT SPECIFICATION LoginAuditSpec FOR SERVER AUDIT AppAudit ADD (FAILED_LOGIN_GROUP);

-- 215. Check effective permissions for the current user on a table
SELECT * FROM fn_my_permissions('Employees', 'OBJECT');
```

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 216. Convert query results directly to a JSON array
SELECT EmpId, Name, Salary FROM Employees FOR JSON PATH;

-- 217. Nested JSON output with a root element name
SELECT EmpId, Name FROM Employees FOR JSON PATH, ROOT('employees');

-- 218. Parse a JSON array parameter and join against it
DECLARE @json NVARCHAR(MAX) = '[1, 2, 3]';
SELECT * FROM Employees WHERE EmpId IN (SELECT value FROM OPENJSON(@json));

-- 219. Extract a nested JSON property using JSON_VALUE
DECLARE @data NVARCHAR(MAX) = '{"name":"Raj","address":{"city":"Chennai"}}';
SELECT JSON_VALUE(@data, '$.address.city') AS City;

-- 220. Check if a string is valid JSON before parsing
SELECT * FROM StagingData WHERE ISJSON(JsonColumn) = 1;

-- 221. Modify a value inside a JSON column using JSON_MODIFY
UPDATE Employees SET MetaData = JSON_MODIFY(MetaData, '$.lastLogin', GETDATE()) WHERE EmpId = 1;

-- 222. Shred a JSON array of objects into relational rows with OPENJSON + WITH clause
DECLARE @employeesJson NVARCHAR(MAX) = '[{"Name":"Raj","Age":28},{"Name":"Priya","Age":26}]';
SELECT * FROM OPENJSON(@employeesJson) WITH (Name VARCHAR(100), Age INT);

-- 223. Convert a table to XML with element formatting
SELECT EmpId, Name FROM Employees FOR XML PATH('Employee'), ROOT('Employees');

-- 224. Query an XML column using XQuery-like value() method
SELECT EmpId, XmlData.value('(/Employee/City)[1]', 'VARCHAR(50)') AS City
FROM EmployeesWithXml;

-- 225. Shred XML into relational rows using nodes()
SELECT T.c.value('(Name)[1]', 'VARCHAR(100)') AS Name
FROM @xmlData.nodes('/Employees/Employee') AS T(c);
```

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 226. Create a filtered index (indexes only a subset of rows, smaller and faster for that subset)
CREATE NONCLUSTERED INDEX IX_ActiveEmployees ON Employees(DeptId) WHERE IsDeleted = 0;

-- 227. Create a covering index (includes extra columns so the query never touches the base table)
CREATE NONCLUSTERED INDEX IX_Employees_Dept_Covering ON Employees(DeptId) INCLUDE (Name, Salary);

-- 228. Check for missing index suggestions using DMVs
SELECT * FROM sys.dm_db_missing_index_details;

-- 229. View current index fragmentation
SELECT index_id, avg_fragmentation_in_percent
FROM sys.dm_db_index_physical_stats(DB_ID(), OBJECT_ID('Employees'), NULL, NULL, 'LIMITED');

-- 230. Rebuild a fragmented index
ALTER INDEX IX_Employees_Dept_Salary ON Employees REBUILD;

-- 231. Reorganize an index (lighter-weight than rebuild, for moderate fragmentation)
ALTER INDEX IX_Employees_Dept_Salary ON Employees REORGANIZE;

-- 232. Check the actual execution plan cost of a query (requires SSMS "Include Actual Execution Plan")
SET STATISTICS IO ON;
SELECT * FROM Employees WHERE DeptId = 1;
SET STATISTICS IO OFF;

-- 233. Force a specific index via hint (generally a last resort, not a first choice)
SELECT * FROM Employees WITH (INDEX(IX_Employees_Dept_Salary)) WHERE DeptId = 1;

-- 234. Find unused indexes that might be safe to drop (reduces write overhead)
SELECT i.name FROM sys.indexes i
LEFT JOIN sys.dm_db_index_usage_stats s ON i.object_id = s.object_id AND i.index_id = s.index_id
WHERE s.index_id IS NULL AND i.type_desc = 'NONCLUSTERED';

-- 235. Identify the most expensive queries currently cached (top resource consumers)
SELECT TOP 10 qs.total_worker_time, qs.execution_count, st.text
FROM sys.dm_exec_query_stats qs
CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) st
ORDER BY qs.total_worker_time DESC;

-- 236. Use a computed, persisted column with an index to speed up a commonly-filtered expression
ALTER TABLE Employees ADD EmailDomain AS SUBSTRING(Email, CHARINDEX('@', Email) + 1, 100) PERSISTED;
CREATE INDEX IX_Employees_EmailDomain ON Employees(EmailDomain);

-- 237. Check table/index size for capacity planning
EXEC sp_spaceused 'Employees';

-- 238. Update statistics with full scan for accurate query plans after major data changes
UPDATE STATISTICS Employees WITH FULLSCAN;

-- 239. Identify implicit conversion issues that block index usage (common performance killer)
-- If Email is VARCHAR but compared to an NVARCHAR literal, SQL Server may not use the index:
SELECT * FROM Employees WHERE Email = N'raj@co.com';   -- N'' forces NVARCHAR comparison - check column type matches!

-- 240. Use Query Store to track query performance over time (SQL Server 2016+)
ALTER DATABASE MyDb SET QUERY_STORE = ON;
SELECT * FROM sys.query_store_query;
```

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 241. Customer lifetime value (CLV) approximation
SELECT c.CustomerId, c.Name, SUM(oi.Quantity * oi.UnitPrice) AS LifetimeValue
FROM Customers c JOIN Orders o ON c.CustomerId = o.CustomerId
JOIN OrderItems oi ON o.OrderId = oi.OrderId
GROUP BY c.CustomerId, c.Name ORDER BY LifetimeValue DESC;

-- 242. Repeat purchase rate (percentage of customers with more than 1 order)
SELECT
    CAST(SUM(CASE WHEN OrderCount > 1 THEN 1 ELSE 0 END) AS FLOAT) / COUNT(*) * 100 AS RepeatRate
FROM (SELECT CustomerId, COUNT(*) AS OrderCount FROM Orders GROUP BY CustomerId) AS x;

-- 243. Average time between a customer's orders
WITH OrderGaps AS (
    SELECT CustomerId, DATEDIFF(DAY, LAG(OrderDate) OVER (PARTITION BY CustomerId ORDER BY OrderDate), OrderDate) AS GapDays
    FROM Orders
)
SELECT CustomerId, AVG(GapDays) AS AvgDaysBetweenOrders FROM OrderGaps WHERE GapDays IS NOT NULL GROUP BY CustomerId;

-- 244. Product affinity - which two products are most often bought together
SELECT oi1.ProductId AS Product1, oi2.ProductId AS Product2, COUNT(*) AS TimesTogether
FROM OrderItems oi1
JOIN OrderItems oi2 ON oi1.OrderId = oi2.OrderId AND oi1.ProductId < oi2.ProductId
GROUP BY oi1.ProductId, oi2.ProductId
ORDER BY TimesTogether DESC;

-- 245. Revenue concentration - what % of revenue comes from top 20% of customers (Pareto analysis)
WITH CustomerRevenue AS (
    SELECT CustomerId, SUM(oi.Quantity * oi.UnitPrice) AS Revenue
    FROM Orders o JOIN OrderItems oi ON o.OrderId = oi.OrderId GROUP BY CustomerId
),
Ranked AS (
    SELECT *, NTILE(5) OVER (ORDER BY Revenue DESC) AS Quintile FROM CustomerRevenue
)
SELECT Quintile, SUM(Revenue) AS QuintileRevenue FROM Ranked GROUP BY Quintile;

-- 246. Employee attrition rate by department (assuming a TerminationDate column)
SELECT DeptId,
    SUM(CASE WHEN TerminationDate IS NOT NULL THEN 1 ELSE 0 END) * 100.0 / COUNT(*) AS AttritionRate
FROM Employees GROUP BY DeptId;

-- 247. Average order value trend by month
SELECT FORMAT(OrderDate, 'yyyy-MM') AS Month, AVG(oi.Quantity * oi.UnitPrice) AS AvgOrderValue
FROM Orders o JOIN OrderItems oi ON o.OrderId = oi.OrderId
GROUP BY FORMAT(OrderDate, 'yyyy-MM') ORDER BY Month;

-- 248. Identify "at risk" customers (high past spend, no recent activity)
SELECT c.CustomerId, c.Name, SUM(oi.Quantity * oi.UnitPrice) AS PastSpend, MAX(o.OrderDate) AS LastOrder
FROM Customers c JOIN Orders o ON c.CustomerId = o.CustomerId JOIN OrderItems oi ON o.OrderId = oi.OrderId
GROUP BY c.CustomerId, c.Name
HAVING SUM(oi.Quantity * oi.UnitPrice) > 50000 AND MAX(o.OrderDate) < DATEADD(DAY, -180, GETDATE());

-- 249. Doctor appointment no-show rate (assuming a Status column on Appointments)
SELECT d.Name, SUM(CASE WHEN a.Status = 'NoShow' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) AS NoShowRate
FROM Doctors d JOIN Appointments a ON d.DoctorId = a.DoctorId GROUP BY d.Name;

-- 250. Inventory turnover ratio (sales / average inventory)
SELECT p.ProductId, p.ProductName,
    SUM(oi.Quantity) * 1.0 / NULLIF(p.Stock, 0) AS TurnoverRatio
FROM Products p JOIN OrderItems oi ON p.ProductId = oi.ProductId
GROUP BY p.ProductId, p.ProductName, p.Stock;

-- 251. New customer acquisition trend by month
SELECT FORMAT(JoinDate, 'yyyy-MM') AS Month, COUNT(*) AS NewCustomers
FROM Customers GROUP BY FORMAT(JoinDate, 'yyyy-MM') ORDER BY Month;

-- 252. Basket size distribution (how many items per order, grouped)
SELECT ItemsInOrder, COUNT(*) AS NumOrders FROM (
    SELECT OrderId, COUNT(*) AS ItemsInOrder FROM OrderItems GROUP BY OrderId
) AS x GROUP BY ItemsInOrder ORDER BY ItemsInOrder;

-- 253. Weekday vs weekend sales comparison
SELECT CASE WHEN DATENAME(WEEKDAY, OrderDate) IN ('Saturday', 'Sunday') THEN 'Weekend' ELSE 'Weekday' END AS DayType,
    SUM(oi.Quantity * oi.UnitPrice) AS TotalRevenue
FROM Orders o JOIN OrderItems oi ON o.OrderId = oi.OrderId
GROUP BY CASE WHEN DATENAME(WEEKDAY, OrderDate) IN ('Saturday', 'Sunday') THEN 'Weekend' ELSE 'Weekday' END;

-- 254. Employee salary compression check (juniors earning close to seniors in same dept)
SELECT e1.Name AS Junior, e1.Salary AS JuniorSalary, e2.Name AS Senior, e2.Salary AS SeniorSalary
FROM Employees e1 JOIN Employees e2 ON e1.DeptId = e2.DeptId
WHERE e1.HireDate > e2.HireDate AND e1.Salary >= e2.Salary * 0.9;

-- 255. Library book popularity ranking (most borrowed books)
SELECT b.Title, COUNT(l.LoanId) AS TimesBorrowed
FROM Books b JOIN Loans l ON b.BookId = l.BookId
GROUP BY b.Title ORDER BY TimesBorrowed DESC;

-- 256. Average book loan duration by genre
SELECT b.Genre, AVG(DATEDIFF(DAY, l.LoanDate, l.ReturnDate)) AS AvgLoanDays
FROM Books b JOIN Loans l ON b.BookId = l.BookId
WHERE l.ReturnDate IS NOT NULL GROUP BY b.Genre;

-- 257. Bank account balance distribution (histogram buckets)
SELECT (Balance / 10000) * 10000 AS BalanceBucket, COUNT(*) AS AccountCount
FROM Accounts GROUP BY (Balance / 10000) * 10000 ORDER BY BalanceBucket;

-- 258. Detect potential duplicate customer records (fuzzy match on name + city)
SELECT a.CustomerId, b.CustomerId, a.Name, b.Name
FROM Customers a JOIN Customers b ON a.City = b.City AND a.CustomerId < b.CustomerId
WHERE SOUNDEX(a.Name) = SOUNDEX(b.Name);

-- 259. Monthly active customers (distinct customers who ordered that month)
SELECT FORMAT(OrderDate, 'yyyy-MM') AS Month, COUNT(DISTINCT CustomerId) AS ActiveCustomers
FROM Orders GROUP BY FORMAT(OrderDate, 'yyyy-MM') ORDER BY Month;

-- 260. Employees due for a performance review (annually, based on hire date anniversary)
SELECT Name, HireDate FROM Employees
WHERE MONTH(HireDate) = MONTH(GETDATE()) AND DAY(HireDate) <= DAY(GETDATE());

-- 261. Top 3 departments by revenue generated (via employee sales attribution)
SELECT TOP 3 d.DeptName, SUM(o.Amount) AS TotalRevenue
FROM Departments d JOIN Employees e ON d.DeptId = e.DeptId JOIN Orders o ON e.EmpId = o.EmpId
GROUP BY d.DeptName ORDER BY TotalRevenue DESC;

-- 262. Customers who bought a specific product but NOT a related complementary product
SELECT DISTINCT c.CustomerId, c.Name FROM Customers c
JOIN Orders o ON c.CustomerId = o.CustomerId JOIN OrderItems oi ON o.OrderId = oi.OrderId
WHERE oi.ProductId = 5
AND c.CustomerId NOT IN (
    SELECT o2.CustomerId FROM Orders o2 JOIN OrderItems oi2 ON o2.OrderId = oi2.OrderId WHERE oi2.ProductId = 10
);

-- 263. First-purchase-to-second-purchase conversion funnel
WITH OrderRanks AS (
    SELECT CustomerId, OrderDate, ROW_NUMBER() OVER (PARTITION BY CustomerId ORDER BY OrderDate) AS rn
    FROM Orders
)
SELECT COUNT(DISTINCT CASE WHEN rn = 1 THEN CustomerId END) AS FirstPurchasers,
       COUNT(DISTINCT CASE WHEN rn = 2 THEN CustomerId END) AS SecondPurchasers
FROM OrderRanks;

-- 264. Hospital department utilization - appointments per doctor per week
SELECT d.Name, DATEPART(WEEK, a.ApptDate) AS WeekNum, COUNT(*) AS ApptCount
FROM Doctors d JOIN Appointments a ON d.DoctorId = a.DoctorId
GROUP BY d.Name, DATEPART(WEEK, a.ApptDate);

-- 265. Average revenue per employee (productivity metric)
SELECT e.Name, SUM(o.Amount) / NULLIF(COUNT(DISTINCT o.OrderId), 0) AS AvgRevenuePerOrder
FROM Employees e JOIN Orders o ON e.EmpId = o.EmpId GROUP BY e.Name;

-- 266. Detect seasonal sales patterns (revenue by month across all years combined)
SELECT MONTH(OrderDate) AS MonthNum, DATENAME(MONTH, OrderDate) AS MonthName, SUM(o.Amount) AS TotalRevenue
FROM Orders o GROUP BY MONTH(OrderDate), DATENAME(MONTH, OrderDate) ORDER BY MonthNum;

-- 267. Customer segmentation via RFM (Recency, Frequency, Monetary) scoring basics
WITH RFM AS (
    SELECT CustomerId,
        DATEDIFF(DAY, MAX(OrderDate), GETDATE()) AS Recency,
        COUNT(*) AS Frequency,
        SUM(Amount) AS Monetary
    FROM Orders GROUP BY CustomerId
)
SELECT *, NTILE(4) OVER (ORDER BY Recency) AS RecencyScore,
    NTILE(4) OVER (ORDER BY Frequency DESC) AS FrequencyScore,
    NTILE(4) OVER (ORDER BY Monetary DESC) AS MonetaryScore
FROM RFM;

-- 268. Detect orders significantly larger than a customer's usual order size (anomaly flag)
WITH CustomerAvg AS (
    SELECT CustomerId, AVG(Amount) AS AvgOrder, STDEV(Amount) AS StdDevOrder FROM Orders GROUP BY CustomerId
)
SELECT o.* FROM Orders o JOIN CustomerAvg ca ON o.CustomerId = ca.CustomerId
WHERE o.Amount > ca.AvgOrder + (2 * ca.StdDevOrder);

-- 269. Employee tenure distribution report
SELECT
    CASE WHEN DATEDIFF(YEAR, HireDate, GETDATE()) < 1 THEN '<1 year'
         WHEN DATEDIFF(YEAR, HireDate, GETDATE()) < 3 THEN '1-3 years'
         WHEN DATEDIFF(YEAR, HireDate, GETDATE()) < 5 THEN '3-5 years'
         ELSE '5+ years' END AS TenureBucket,
    COUNT(*) AS EmployeeCount
FROM Employees GROUP BY
    CASE WHEN DATEDIFF(YEAR, HireDate, GETDATE()) < 1 THEN '<1 year'
         WHEN DATEDIFF(YEAR, HireDate, GETDATE()) < 3 THEN '1-3 years'
         WHEN DATEDIFF(YEAR, HireDate, GETDATE()) < 5 THEN '3-5 years'
         ELSE '5+ years' END;

-- 270. Cross-department salary equity check (same role/level, different pay across departments)
SELECT DeptId, AVG(Salary) AS AvgSalary, MIN(Salary) AS MinSalary, MAX(Salary) AS MaxSalary,
    MAX(Salary) - MIN(Salary) AS SalarySpread
FROM Employees GROUP BY DeptId ORDER BY SalarySpread DESC;
```

---

# SQL Server Query Bank — 299+ Queries with Complete Coverage (Claude)

```sql
-- 271. Why does this return NO rows? (NULL comparison trap)
SELECT * FROM Employees WHERE ManagerId = NULL;   -- WRONG - always returns 0 rows
SELECT * FROM Employees WHERE ManagerId IS NULL;  -- CORRECT

-- 272. Why can this GROUP BY query fail or behave unexpectedly?
-- SELECT DeptId, Name, SUM(Salary) FROM Employees GROUP BY DeptId;  -- ERROR: Name not in GROUP BY or aggregate
SELECT DeptId, SUM(Salary) FROM Employees GROUP BY DeptId;   -- CORRECT

-- 273. Why might COUNT(column) differ from COUNT(*)?
SELECT COUNT(*) AS AllRows, COUNT(ManagerId) AS ExcludesNulls FROM Employees;
-- COUNT(*) counts all rows; COUNT(column) skips rows where that column is NULL

-- 274. Why does ORDER BY on a column not in SELECT sometimes fail with DISTINCT?
-- SELECT DISTINCT Name FROM Employees ORDER BY Salary;  -- ERROR if Salary not selected with DISTINCT
SELECT DISTINCT Name, Salary FROM Employees ORDER BY Salary;   -- one fix: include the column

-- 275. Why does string concatenation with NULL produce NULL, and how to fix it?
SELECT 'Hello ' + NULL AS Result;         -- returns NULL, not 'Hello '
SELECT 'Hello ' + ISNULL(NULL, '') AS Fixed;   -- returns 'Hello '

-- 276. Why is TOP without ORDER BY unreliable?
SELECT TOP 1 * FROM Employees;   -- no guaranteed row without ORDER BY - result can vary between runs
SELECT TOP 1 * FROM Employees ORDER BY EmpId;   -- deterministic

-- 277. What's wrong with using BETWEEN for a datetime "whole day" range?
-- If HireDate has a time component, BETWEEN '2026-01-01' AND '2026-01-31' MISSES rows on Jan 31 after midnight
SELECT * FROM Employees WHERE HireDate >= '2026-01-01' AND HireDate < '2026-02-01';   -- correct, half-open range

-- 278. Why can NOT IN with a subquery silently return zero rows unexpectedly?
-- (Covered fully in Category 4, #77) - if the subquery list contains even ONE NULL, NOT IN returns nothing.

-- 279. What's the difference between DELETE and TRUNCATE regarding triggers?
-- DELETE fires AFTER DELETE triggers row-by-row (logically); TRUNCATE does NOT fire DML triggers at all.

-- 280. Why does UNION remove duplicates but UNION ALL doesn't, and which is usually faster?
SELECT Name FROM Employees UNION SELECT Name FROM Customers;       -- dedups, requires a sort/hash operation
SELECT Name FROM Employees UNION ALL SELECT Name FROM Customers;   -- keeps dupes, no extra work, faster

-- 281. Why does this correlated subquery run once per outer row (performance trap)?
SELECT Name, (SELECT COUNT(*) FROM Orders o WHERE o.EmpId = e.EmpId) FROM Employees e;
-- for large tables, consider rewriting as a JOIN + GROUP BY instead for better performance

-- 282. What happens if you JOIN on a nullable column without accounting for NULLs?
-- Rows where the join column is NULL on either side NEVER match in a standard equality JOIN (NULL <> NULL)

-- 283. Why is SELECT * considered bad practice in production code?
-- Breaks if columns are added/reordered/removed later; pulls unnecessary data over the network; can break views

-- 284. What's the difference between a HAVING clause and a WHERE clause with an aggregate function attempt?
-- SELECT DeptId FROM Employees WHERE AVG(Salary) > 50000;  -- ERROR: aggregates not allowed in WHERE
SELECT DeptId FROM Employees GROUP BY DeptId HAVING AVG(Salary) > 50000;   -- correct

-- 285. Why can two seemingly identical queries return different row orders without an explicit ORDER BY?
-- SQL Server does NOT guarantee row order without ORDER BY, even if it "looks" consistent in testing

-- 286. What's the risk of using a non-SARGable WHERE clause like this?
SELECT * FROM Employees WHERE SUBSTRING(Email, 1, 3) = 'raj';   -- can't use an index on Email efficiently
SELECT * FROM Employees WHERE Email LIKE 'raj%';   -- SARGable, CAN use an index

-- 287. Why might two decimal columns fail an exact equality check unexpectedly?
-- Floating point (FLOAT/REAL) types can have precision issues; use DECIMAL/NUMERIC for exact comparisons like money

-- 288. What's wrong with this attempt to use an alias within the same SELECT list?
-- SELECT Salary * 12 AS AnnualSalary, AnnualSalary * 0.1 AS Bonus FROM Employees;  -- ERROR: alias not visible yet
SELECT Salary * 12 AS AnnualSalary, Salary * 12 * 0.1 AS Bonus FROM Employees;   -- must repeat the expression

-- 289. Why does an index NOT get used even though it exists on the filtered column?
-- Common causes: implicit data type conversion, wrapping the column in a function, low selectivity, outdated statistics

-- 290. What's the danger of using EXEC() instead of sp_executesql for dynamic SQL?
EXEC ('SELECT * FROM Employees WHERE Name = ''' + @UserInput + '''');   -- VULNERABLE to SQL injection
EXEC sp_executesql N'SELECT * FROM Employees WHERE Name = @Name', N'@Name VARCHAR(100)', @Name = @UserInput;   -- SAFE

-- 291. Why does GETDATE() inside a single query sometimes seem to "not update" across many rows?
-- GETDATE() is evaluated ONCE per statement execution (not per row), which is expected/documented behavior

-- 292. What's the subtle bug in this UPDATE using a correlated subquery without proper scoping?
UPDATE e1 SET Salary = (SELECT AVG(Salary) FROM Employees e2 WHERE e2.DeptId = e1.DeptId) FROM Employees e1;
-- Works, but re-evaluates the subquery per row - can be slow at scale; a JOIN-based UPDATE often performs better

-- 293. Why is CAST vs CONVERT sometimes NOT interchangeable?
SELECT CONVERT(VARCHAR, GETDATE(), 103);   -- CONVERT supports style codes for formatting
-- SELECT CAST(GETDATE(), 103);   -- ERROR - CAST does not support a style parameter

-- 294. What's wrong with comparing a computed column directly in a WHERE clause repeatedly used elsewhere?
SELECT * FROM Orders WHERE YEAR(OrderDate) = 2026;   -- non-SARGable, recalculated per row, can't use a plain index

-- 295. Why does inserting into an IDENTITY column require SET IDENTITY_INSERT ON first?
SET IDENTITY_INSERT Employees ON;
INSERT INTO Employees (EmpId, Name) VALUES (500, 'Manual Insert');
SET IDENTITY_INSERT Employees OFF;
-- Without this, SQL Server blocks explicit values into an IDENTITY column to protect auto-numbering integrity

-- 296. Why can a CTE not be referenced by a query that comes BEFORE it, and what's the visibility scope?
-- A CTE is only valid for the SINGLE statement immediately following its WITH clause - it's not persisted like a view

-- 297. What's the pitfall of using ROUND() when you actually need TRUNCATION?
SELECT ROUND(4.567, 2) AS Rounded;   -- 4.570 (rounds)
SELECT ROUND(4.567, 2, 1) AS Truncated;   -- 4.560 (the 3rd parameter = 1 truncates instead of rounding)

-- 298. Why does a LEFT JOIN sometimes unexpectedly behave like an INNER JOIN?
SELECT * FROM Departments d LEFT JOIN Employees e ON d.DeptId = e.DeptId WHERE e.Salary > 50000;
-- The WHERE clause filters OUT the NULL-extended rows from unmatched departments, silently negating the LEFT JOIN's effect
-- Fix: move the condition into the ON clause if you want to preserve unmatched department rows

-- 299. Why might identical-looking queries have very different execution plans and performance?
-- Parameter sniffing: a cached plan optimized for one parameter's data distribution can be a poor fit for a different
-- parameter value later, causing inconsistent performance for the "same" stored procedure call

-- 300 (bonus). Why should you avoid cursors for set-based operations whenever possible?
-- Cursors process row-by-row (RBAR), losing SQL Server's ability to optimize the operation as a single set-based
-- plan - a well-written JOIN/UPDATE is almost always dramatically faster than the row-by-row cursor equivalent.
```

---

## Master Index — 300 Queries Across 15 Categories

| Category | Count | Focus |
|---|---|---|
| 1. SELECT/Filtering | 15 | Fundamentals |
| 2. Joins | 25 | INNER/LEFT/APPLY/anti-joins |
| 3. Aggregation | 20 | ROLLUP/CUBE/GROUPING SETS/percentiles |
| 4. Subqueries | 20 | Correlated, EXISTS vs IN, NULL gotchas |
| 5. Window Functions | 25 | Frames, sessionization, gaps-and-islands |
| 6. String Functions | 20 | PATINDEX, STUFF, TRANSLATE, STRING_SPLIT |
| 7. Date/Time Functions | 20 | Business days, fiscal year, time zones |
| 8. Data Modification | 20 | OUTPUT clause, batch updates, UPSERT |
| 9. Procs/Functions/Triggers | 25 | TVPs, INSTEAD OF, indexed views |
| 10. Transactions & Concurrency | 15 | Isolation levels, locks, deadlocks |
| 11. Security | 10 | RLS, Dynamic Data Masking, roles |
| 12. JSON & XML | 10 | FOR JSON, OPENJSON, XQuery |
| 13. Indexes & Performance | 15 | Filtered/covering indexes, DMVs |
| 14. Real-World Analytics | 30 | RFM, cohort, CLV, Pareto analysis |
| 15. Tricky/Gotcha Questions | 29 | The "why does this break" questions |

---

## Final Prep Strategy

1. **Category 15 (tricky/gotcha) is what senior interviewers actually probe for** — anyone can write a basic JOIN; knowing WHY `NOT IN` with NULLs silently fails, or why a LEFT JOIN turns into an INNER JOIN, signals real production experience.
2. **Category 5 (window functions) and Category 9 (procs/triggers/indexed views)** are where mid-to-senior interviews spend the most time — practice writing these without looking them up.
3. For **Category 14 (real-world analytics)**, always be ready to explain the BUSINESS meaning of the query, not just the syntax — "this identifies at-risk customers by combining high past spend with no recent activity" is the kind of framing interviewers want to hear.
4. If asked to optimize a slow query, walk through: **check for SARGability → check for missing indexes → check execution plan for scans vs seeks → check for implicit conversions** — that diagnostic sequence itself is often what's being evaluated, not just the final fix.

<!-- examples:start -->
## More examples & practice

Many answers in Category 10 and Category 15 of the bank are only a comment ("it returns nothing because..."). These examples turn six of them into code you can run, with the output, so you can explain them in an interview. They use the bank's `Employees` table (`EmpId, Name, DeptId, Salary`, with a few sample rows) and small tables created in each example.

### Example 1 — Why BETWEEN misses rows on a date-time column (query 277)
The note says `BETWEEN` "misses rows on Jan 31 after midnight". See it with data.
```sql
CREATE TABLE #Events (EventId INT, CreatedAt DATETIME2(0));
INSERT #Events VALUES (1, '2026-01-31 09:00:00'), (2, '2026-01-31 23:59:59'),
                      (3, '2026-02-01 00:00:00'), (4, '2026-01-15 12:00:00');

-- Wrong: '2026-01-31' means 2026-01-31 00:00:00
SELECT EventId FROM #Events WHERE CreatedAt BETWEEN '2026-01-01' AND '2026-01-31' ORDER BY EventId;

-- Right: half-open range, start inclusive, next day exclusive
SELECT EventId FROM #Events WHERE CreatedAt >= '2026-01-01' AND CreatedAt < '2026-02-01' ORDER BY EventId;
```
| Query | EventId |
|---|---|
| BETWEEN | 4 |
| Half-open range | 1, 2, 4 |

**Why it matters:** Event 3 (exactly midnight on 1 February) is correctly excluded by the half-open range, and events 1 and 2 are correctly included. This pattern also works for every time precision.

### Example 2 — SQL injection with EXEC versus sp_executesql (query 290)
The bank shows both calls without any result. Here is what an attacker's input does.
```sql
DECLARE @UserInput VARCHAR(100) = 'x'' OR 1=1 --';

-- Vulnerable: input is glued into the SQL text
DECLARE @sql NVARCHAR(MAX) =
    N'SELECT Name, Salary FROM Employees WHERE Name = ''' + @UserInput + N'''';
PRINT @sql;
EXEC (@sql);

-- Safe: input stays a parameter value
EXEC sp_executesql
     N'SELECT Name, Salary FROM Employees WHERE Name = @Name',
     N'@Name VARCHAR(100)',
     @Name = @UserInput;
```
```text
SELECT Name, Salary FROM Employees WHERE Name = 'x' OR 1=1 --'
```
The vulnerable call returns every employee, because `OR 1=1` is always true and `--` comments out the closing quote. The `sp_executesql` call returns zero rows, because it looks for a person whose name is literally `x' OR 1=1 --`.

> [!WARNING]
> Parameters protect values only. If a table or column name comes from the user, validate it against `sys.tables` or wrap it with `QUOTENAME()`.

**Why it matters:** Parameterization also lets SQL Server reuse the plan. In .NET code, the same protection comes from `SqlParameter` or EF Core's interpolated `FromSql`.

### Example 3 — DELETE versus TRUNCATE: triggers and identity (query 279)
The bank gives the trigger difference as a comment. This script shows three differences at once.
```sql
CREATE TABLE dbo.Staging (Id INT IDENTITY(1,1) PRIMARY KEY, Val VARCHAR(20));
CREATE TABLE dbo.DeleteLog (LogId INT IDENTITY, Msg VARCHAR(50));
GO
CREATE TRIGGER trg_Staging_Delete ON dbo.Staging AFTER DELETE AS
    INSERT dbo.DeleteLog (Msg) SELECT CONCAT('Deleted ', COUNT(*), ' row(s)') FROM deleted;
GO
INSERT dbo.Staging (Val) VALUES ('a'), ('b'), ('c');       -- Ids 1, 2, 3

DELETE FROM dbo.Staging;                                    -- trigger fires
INSERT dbo.Staging (Val) VALUES ('d');                      -- identity continues
SELECT Id FROM dbo.Staging;                                 -- 4

TRUNCATE TABLE dbo.Staging;                                 -- no trigger
INSERT dbo.Staging (Val) VALUES ('e');                      -- identity restarts
SELECT Id FROM dbo.Staging;                                 -- 1

SELECT Msg FROM dbo.DeleteLog;
```
| Step | Result |
|---|---|
| Id after DELETE and insert | 4 |
| Id after TRUNCATE and insert | 1 |
| DeleteLog | `Deleted 3 row(s)` (one row only, TRUNCATE did not fire the trigger) |

> [!TIP]
> `TRUNCATE` also fails when another table has a foreign key to this one, and it needs `ALTER` permission on the table.

**Why it matters:** `TRUNCATE` is fast because it deallocates pages instead of logging each row, but it bypasses row-level logic like triggers.

### Example 4 — Parameter sniffing and three fixes (query 299)
The bank explains it in two sentences. Build a skewed table, so one value matches a handful of rows and another matches almost everything.
```sql
CREATE TABLE dbo.Tickets (
    TicketId INT IDENTITY PRIMARY KEY,
    Status   VARCHAR(10) NOT NULL,
    Title    VARCHAR(100) NOT NULL DEFAULT 'x');
CREATE INDEX IX_Tickets_Status ON dbo.Tickets(Status);

INSERT dbo.Tickets (Status) SELECT TOP (1000000) 'Closed' FROM sys.all_objects a CROSS JOIN sys.all_objects b;
INSERT dbo.Tickets (Status) SELECT TOP (20) 'Open'        FROM sys.all_objects;
GO
CREATE OR ALTER PROCEDURE dbo.usp_GetTickets @Status VARCHAR(10) AS
    SELECT TicketId, Title FROM dbo.Tickets WHERE Status = @Status;
GO
EXEC dbo.usp_GetTickets @Status = 'Open';     -- compiled first: Index Seek + Key Lookup (20 rows)
EXEC dbo.usp_GetTickets @Status = 'Closed';   -- reuses that plan: 1,000,000 key lookups, very slow
```
```text
Plan compiled for 'Open':    Index Seek (IX_Tickets_Status) -> Key Lookup -> Nested Loops
Same plan reused for 'Closed': one million lookups instead of a single Clustered Index Scan
```
Fixes, from least to most invasive:
```sql
-- 1. New plan each time (best for rarely-run, skewed queries)
SELECT TicketId, Title FROM dbo.Tickets WHERE Status = @Status OPTION (RECOMPILE);

-- 2. Plan for an average value instead of the sniffed one
SELECT TicketId, Title FROM dbo.Tickets WHERE Status = @Status OPTION (OPTIMIZE FOR UNKNOWN);

-- 3. Plan for a chosen value
SELECT TicketId, Title FROM dbo.Tickets WHERE Status = @Status OPTION (OPTIMIZE FOR (@Status = 'Closed'));
```
**Why it matters:** The same stored procedure is fast for one caller and slow for another because the cached plan was built for the first value it saw. Query Store plan forcing is the fix when you cannot change the code.

### Example 5 — Optimistic concurrency with ROWVERSION (query 200)
The bank has a comment "if 0 rows affected, another process modified the row". Here is a complete working version.
```sql
CREATE TABLE dbo.Products (
    ProductId INT PRIMARY KEY, Name VARCHAR(50), Price DECIMAL(10,2),
    RowVer ROWVERSION);                      -- changes on every update
INSERT dbo.Products (ProductId, Name, Price) VALUES (5, 'Keyboard', 100);
GO
CREATE OR ALTER PROCEDURE dbo.usp_UpdatePrice
    @ProductId INT, @NewPrice DECIMAL(10,2), @OrigRowVer BINARY(8)
AS
BEGIN
    UPDATE dbo.Products SET Price = @NewPrice
    WHERE ProductId = @ProductId AND RowVer = @OrigRowVer;
    IF @@ROWCOUNT = 0
        THROW 50010, 'The row was changed by another user. Reload and try again.', 1;
END
GO

-- User 1 loads the product
DECLARE @v BINARY(8) = (SELECT RowVer FROM dbo.Products WHERE ProductId = 5);

-- User 2 saves a change first
UPDATE dbo.Products SET Price = 120 WHERE ProductId = 5;

-- User 1 saves using the version they loaded
EXEC dbo.usp_UpdatePrice @ProductId = 5, @NewPrice = 110, @OrigRowVer = @v;
```
```text
Msg 50010, Level 16, State 1
The row was changed by another user. Reload and try again.
```
The price stays at 120, so user 2's change is not silently overwritten.

**Why it matters:** No locks are held while the user is editing. In EF Core the same idea is a `[Timestamp]` property, and a conflict surfaces as `DbUpdateConcurrencyException`.

### Example 6 — A work queue with READPAST (query 205)
Query 205 selects rows with `READPAST` but does not claim them. A real worker must mark the row it takes, in the same statement, so that two workers never get the same job.
```sql
CREATE TABLE dbo.JobQueue (
    JobId    INT IDENTITY PRIMARY KEY,
    Payload  VARCHAR(100) NOT NULL,
    Status   VARCHAR(10)  NOT NULL DEFAULT 'Pending',
    LockedBy VARCHAR(50)  NULL);
INSERT dbo.JobQueue (Payload) VALUES ('job-1'), ('job-2'), ('job-3'), ('job-4'), ('job-5');
GO
DECLARE @Worker VARCHAR(50) = 'worker-A';

WITH next AS (
    SELECT TOP (1) *
    FROM dbo.JobQueue WITH (ROWLOCK, UPDLOCK, READPAST)
    WHERE Status = 'Pending'
    ORDER BY JobId
)
UPDATE next SET Status = 'Running', LockedBy = @Worker
OUTPUT inserted.JobId, inserted.Payload;
```
| Worker | Runs the statement | Gets |
|---|---|---|
| worker-A | first | JobId 1, job-1 |
| worker-B | at the same moment | JobId 2, job-2 (row 1 is locked, so `READPAST` skips it) |

**Why it matters:** `UPDLOCK` stops others from claiming the same row, and `READPAST` makes them skip it instead of waiting. The queue scales to many workers without blocking.

### Practice
1. Is `0.1 + 0.2 = 0.3` true in T-SQL when the values are `FLOAT`? And when they are `DECIMAL`?
   **Answer:**
   ```sql
   DECLARE @a FLOAT = 0.1, @b FLOAT = 0.2;
   SELECT CASE WHEN @a + @b = 0.3 THEN 'equal' ELSE 'not equal' END;          -- not equal
   DECLARE @c DECIMAL(5,2) = 0.1, @d DECIMAL(5,2) = 0.2;
   SELECT CASE WHEN @c + @d = 0.3 THEN 'equal' ELSE 'not equal' END;          -- equal
   ```
   Use `DECIMAL` for money.
2. What do `SELECT 'Hello ' + NULL` and `SELECT CONCAT('Hello ', NULL)` return?
   **Answer:** The first returns NULL; `CONCAT` treats NULL as an empty string and returns `Hello ` (with the trailing space).
3. Why does `SELECT DISTINCT Name FROM Employees ORDER BY Salary` fail, and how do you fix it?
   **Answer:** With `DISTINCT`, every `ORDER BY` column must be in the select list, because one name could map to several salaries. Fix it with `SELECT DISTINCT Name, Salary ... ORDER BY Salary`, or aggregate: `SELECT Name FROM Employees GROUP BY Name ORDER BY MAX(Salary)`.
<!-- examples:end -->
