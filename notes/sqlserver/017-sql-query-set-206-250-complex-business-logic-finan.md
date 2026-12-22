<!-- part: Large Query Banks -->
# SQL Query Set 206–250 — Business Logic, Finance, Inventory & Performance Quick Wins
> From your notes · Sql server · updated 18 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Queries 206-250: business logic for HR, finance, sales, inventory, data cleaning, reporting, security and quick performance wins.

```mermaid
flowchart LR
    A["Queries 206-250"] --> B["34 HR logic"]
    A --> C["35 Finance"]
    A --> D["36 Sales analytics"]
    A --> E["37 Inventory"]
    A --> F["38 Data cleaning"]
    A --> G["39 Reporting"]
    A --> H["40 Admin and security"]
    A --> I["41 Performance quick wins"]
    A --> J["42 Miscellaneous"]
```

### Key points
- **Accurate age** - subtract 1 when the birthday has not happened yet this year.
- **Finance** - running balances, interest, aging buckets using CASE on DATEDIFF.
- **Sales** - month-over-month growth with LAG, top N per region.
- **Inventory** - reorder levels and turnover.
- **Cleaning** - TRIM, REPLACE, TRY_CAST, remove duplicates with ROW_NUMBER.
- **Reporting** - FORMAT, PIVOT, ROLLUP for presentation.
- **Quick wins** - SARGable predicates, covering indexes, avoid SELECT star.

### Quick example
```sql
SELECT Month, Sales,
       Sales - LAG(Sales) OVER (ORDER BY Month) AS Growth
FROM MonthlySales;
-- Month  Sales  Growth
-- 1      1000   NULL
-- 2      1200   200
```

> [!TIP]
> For performance questions, name the cause (scan, key lookup, implicit conversion) before proposing the fix.
<!-- visual:end -->

Continuing from the previous sections, here is the final batch of queries focusing heavily on **Complex Business Logic**, **Financial Calculations**, **Inventory Management**, **HR Analytics**, and **Data Cleaning**.

### **Section 34: HR & Personnel Business Logic**

**206. Calculate Age Accurately**
```sql
SELECT 
    FirstName, 
    BirthDate,
    DATEDIFF(YEAR, BirthDate, GETDATE()) - 
    CASE 
        WHEN DATEADD(YEAR, DATEDIFF(YEAR, BirthDate, GETDATE()), BirthDate) > GETDATE() 
        THEN 1 ELSE 0 
    END AS Age
FROM Employees;
```
*Explanation:* `DATEDIFF(YEAR...)` simply subtracts year numbers. This logic adjusts for whether the birthday has happened yet this year.

**207. Detect Overlapping Date Ranges (Leave Conflicts)**
```sql
SELECT E1.EmpID, E1.StartDate, E1.EndDate
FROM EmpLeave E1
JOIN EmpLeave E2 ON E1.EmpID = E2.EmpID 
    AND E1.LeaveID <> E2.LeaveID
    AND E1.StartDate < E2.EndDate 
    AND E1.EndDate > E2.StartDate;
```
*Explanation:* Finds employees who have two leave requests that overlap in time.

**208. Find Consecutive Days Worked (Islands Problem)**
```sql
WITH WorkGroups AS (
    SELECT EmpID, WorkDate,
           DATEADD(DAY, -ROW_NUMBER() OVER (PARTITION BY EmpID ORDER BY WorkDate), WorkDate) AS Grp
    FROM WorkLog
)
SELECT EmpID, MIN(WorkDate) AS StartStreak, MAX(WorkDate) AS EndStreak, 
       DATEDIFF(DAY, MIN(WorkDate), MAX(WorkDate)) + 1 AS DaysWorked
FROM WorkGroups
GROUP BY EmpID, Grp
HAVING DATEDIFF(DAY, MIN(WorkDate), MAX(WorkDate)) + 1 >= 5;
```
*Explanation:* Identifies "islands" of consecutive dates. Useful for compliance (e.g., "Find who worked >5 consecutive days").

**209. Hierarchical Level Depth**
```sql
WITH OrgChart AS (
    SELECT EmpID, ManagerID, 1 AS Lvl FROM Employees WHERE ManagerID IS NULL
    UNION ALL
    SELECT e.EmpID, e.ManagerID, oc.Lvl + 1
    FROM Employees e
    JOIN OrgChart oc ON e.ManagerID = oc.EmpID
)
SELECT * FROM OrgChart WHERE Lvl = 3; -- Get all 3rd level managers
```
*Explanation:* Recursive CTE to determine how deep an employee is in the corporate ladder.

**210. Salary Band Distribution (Histogram)**
```sql
SELECT 
    CASE 
        WHEN Salary BETWEEN 0 AND 50000 THEN '0-50k'
        WHEN Salary BETWEEN 50001 AND 100000 THEN '50-100k'
        ELSE '100k+'
    END AS SalaryRange,
    COUNT(*) AS EmployeeCount
FROM Employees
GROUP BY 
    CASE 
        WHEN Salary BETWEEN 0 AND 50000 THEN '0-50k'
        WHEN Salary BETWEEN 50001 AND 100000 THEN '50-100k'
        ELSE '100k+'
    END;
```
*Explanation:* Groups continuous data (Salary) into discrete buckets for reporting.

---

### **Section 35: Finance & Accounting Scenarios**

**211. FIFO (First-In-First-Out) Inventory Costing**
```sql
WITH FIFO AS (
    SELECT 
        Sales.SaleID, Sales.QtySold,
        Purchases.PurchaseID, Purchases.UnitCost, Purchases.QtyAvail,
        SUM(Purchases.QtyAvail) OVER (ORDER BY Purchases.PurchaseID ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS RunningStock
    FROM Sales
    JOIN Purchases ON Sales.ItemID = Purchases.ItemID
)
SELECT SaleID, SUM(QtySold * UnitCost) AS COGS
FROM FIFO
WHERE RunningStock > 0 -- Simplified logic for illustration
GROUP BY SaleID;
```
*Explanation:* Matches sales against oldest purchase lots to calculate Cost of Goods Sold. (Full FIFO logic is complex; this illustrates the window function approach).

**212. Running Balance (Bank Statement)**
```sql
SELECT TransactionID, TransDate, Amount,
       SUM(Amount) OVER (ORDER BY TransDate, TransactionID) AS RunningBalance
FROM BankTransactions;
```
*Explanation:* Calculates the cumulative balance after every transaction.

**213. Month-over-Month Growth**
```sql
WITH MonthlySales AS (
    SELECT YEAR(OrderDate) AS Yr, MONTH(OrderDate) AS Mth, SUM(Amount) AS Total
    FROM Orders
    GROUP BY YEAR(OrderDate), MONTH(OrderDate)
)
SELECT Yr, Mth, Total,
       LAG(Total) OVER (ORDER BY Yr, Mth) AS PrevMonth,
       ((Total - LAG(Total) OVER (ORDER BY Yr, Mth)) * 1.0 / LAG(Total) OVER (ORDER BY Yr, Mth)) * 100 AS GrowthPct
FROM MonthlySales;
```
*Explanation:* Calculates the percentage growth compared to the previous month.

**214. Year-to-Date (YTD) Sales**
```sql
SELECT OrderDate, SUM(Amount) OVER (
    PARTITION BY YEAR(OrderDate) 
    ORDER BY OrderDate 
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
) AS YTD_Sales
FROM Orders;
```
*Explanation:* Resets the cumulative sum at the start of every year.

**215. Compound Interest Simulation**
```sql
DECLARE @Principal DECIMAL(10,2) = 1000.00;
DECLARE @Rate DECIMAL(5,2) = 5.0; -- 5%
DECLARE @Years INT = 10;

WITH Numbers AS (SELECT 1 AS N UNION ALL SELECT N+1 FROM Numbers WHERE N < @Years)
SELECT 
    N AS Year, 
    @Principal * POWER(1 + (@Rate/100), N) AS Amount
FROM Numbers
OPTION (MAXRECURSION 100);
```
*Explanation:* Uses a recursive CTE to simulate investment growth over time.

---

### **Section 36: Sales & Marketing Analytics**

**216. Market Basket Analysis (Products bought together)**
```sql
SELECT TOP 10 
    A.ProductID AS Product1, 
    B.ProductID AS Product2, 
    COUNT(*) AS Frequency
FROM OrderDetails A
JOIN OrderDetails B ON A.OrderID = B.OrderID AND A.ProductID < B.ProductID
GROUP BY A.ProductID, B.ProductID
ORDER BY Frequency DESC;
```
*Explanation:* Self-joins the order details table to find which pairs of products are most frequently sold in the same transaction.

**217. Customer Retention Cohort (New vs Returning)**
```sql
WITH FirstOrder AS (
    SELECT CustomerID, MIN(OrderDate) AS FirstDate
    FROM Orders GROUP BY CustomerID
)
SELECT 
    YEAR(f.FirstDate) AS CohortYear,
    COUNT(DISTINCT CASE WHEN YEAR(o.OrderDate) = YEAR(f.FirstDate) THEN o.CustomerID END) AS NewCustomers,
    COUNT(DISTINCT CASE WHEN YEAR(o.OrderDate) > YEAR(f.FirstDate) THEN o.CustomerID END) AS ReturningCustomers
FROM Orders o
JOIN FirstOrder f ON o.CustomerID = f.CustomerID
GROUP BY YEAR(f.FirstDate);
```
*Explanation:* Groups customers by the year they made their first purchase to analyze loyalty.

**218. Finding "Whale" Customers (Top 10% by Revenue)**
```sql
WITH CustSales AS (
    SELECT CustomerID, SUM(Amount) AS TotalSpent,
           NTILE(10) OVER (ORDER BY SUM(Amount) DESC) AS Tile
    FROM Orders
    GROUP BY CustomerID
)
SELECT * FROM CustSales WHERE Tile = 1;
```
*Explanation:* Uses `NTILE` to divide customers into deciles and isolates the top 10%.

**219. Rolling 3-Month Average**
```sql
SELECT OrderDate, SUM(Amount) AS DailySales,
       AVG(SUM(Amount)) OVER (
           ORDER BY OrderDate 
           ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
       ) AS Rolling3DayAvg
FROM Orders
GROUP BY OrderDate;
```
*Explanation:* Smooths out daily fluctuations to show trends.

**220. Identifying Churned Customers (No purchase in X days)**
```sql
SELECT CustomerID, MAX(OrderDate) AS LastPurchase
FROM Orders
GROUP BY CustomerID
HAVING MAX(OrderDate) < DATEADD(DAY, -90, GETDATE());
```
*Explanation:* Finds customers who haven't ordered in the last 90 days.

---

### **Section 37: Inventory & Logistics**

**221. Current Stock Calculation**
```sql
SELECT ItemID,
       ISNULL((SELECT SUM(Qty) FROM Purchases WHERE ItemID = i.ItemID), 0) -
       ISNULL((SELECT SUM(Qty) FROM Sales WHERE ItemID = i.ItemID), 0) AS StockOnHand
FROM Items i;
```
*Explanation:* Calculates current stock by subtracting total sales from total purchases.

**222. Reorder Alert (Dynamic Threshold)**
```sql
SELECT ItemID, StockQty, ReorderLevel,
    CASE 
        WHEN StockQty < ReorderLevel THEN 'Order Now'
        WHEN StockQty < ReorderLevel * 1.5 THEN 'Order Soon'
        ELSE 'OK'
    END AS Status
FROM Inventory;
```
*Explanation:* Simple logic to generate procurement alerts.

**223. Identify Slow Moving Inventory**
```sql
SELECT i.ItemID, i.ItemName
FROM Items i
LEFT JOIN Sales s ON i.ItemID = s.ItemID AND s.SaleDate > DATEADD(YEAR, -1, GETDATE())
WHERE s.ItemID IS NULL;
```
*Explanation:* Finds items that have had zero sales in the last year (dead stock).

---

### **Section 38: Data Cleaning & Transformation**

**224. Extract Domain from Email**
```sql
SELECT Email, 
       SUBSTRING(Email, CHARINDEX('@', Email) + 1, LEN(Email)) AS Domain
FROM Users;
```
*Explanation:* Uses string parsing to isolate the provider part of an email address.

**225. Remove Non-Numeric Characters**
```sql
-- Requires a specific function or PatIndex logic
-- Simple approach: Iterate replacing non-digits (concept)
SELECT Phone, 
    CASE WHEN Phone NOT LIKE '%[^0-9]%' THEN Phone ELSE 'Invalid' END 
FROM Contacts;
```
*Explanation:* Validates data formats.

**226. Name Standardization (Proper Case)**
```sql
SELECT 
    UPPER(LEFT(FirstName, 1)) + LOWER(SUBSTRING(FirstName, 2, LEN(FirstName))) AS ProperName
FROM Employees;
```
*Explanation:* Capitalizes the first letter and lowers the rest. Note: Complex edge cases (like "McDonald") require a custom function.

**227. Find Record with Dirty Data (Mixed Types)**
```sql
SELECT ZipCode FROM AddressTable
WHERE ZipCode LIKE '%[^0-9]%';
```
*Explanation:* Finds zip codes that contain non-numeric characters.

---

### **Section 39: Reporting & Formatting**

**228. Dynamic Pivot (Month Columns)**
```sql
DECLARE @cols NVARCHAR(MAX);
SELECT @cols = STRING_AGG(QUOTENAME(MonthName), ',') 
FROM (SELECT DISTINCT DATENAME(MONTH, OrderDate) AS MonthName FROM Orders) t;
-- Execute dynamic SQL with PIVOT using @cols
```
*Explanation:* Generates a column list dynamically based on data, essential for monthly reports where months change.

**229. Create a Date Dimension Table**
```sql
SELECT 
    DATEADD(DAY, Number, '2000-01-01') AS DateKey,
    DATENAME(WEEKDAY, DATEADD(DAY, Number, '2000-01-01')) AS DayName
FROM master..spt_values WHERE type = 'P' AND Number < 36500;
```
*Explanation:* Uses the system table `spt_values` to generate 100 years of dates for reporting joins.

**230. Export Query to CSV (via SQLCMD)**
```sql
-- This is a command line execution, not T-SQL, but useful to know:
-- sqlcmd -S ServerName -d DBName -Q "SELECT * FROM Users" -o "output.csv" -s","
```
*Explanation:* Shows how to export data directly from the command line utility.

---

### **Section 40: Advanced Administration & Security Scenarios**

**231. Check for SQL Injection Vulnerable Code**
```sql
SELECT Name, Definition
FROM sys.sql_modules m
JOIN sys.objects o ON m.object_id = o.object_id
WHERE Definition LIKE '%exec(%'
  OR Definition LIKE '%sp_executesql%'
  OR Definition LIKE '%+ @%';
```
*Explanation:* Scans stored procedures for dynamic SQL patterns that might be susceptible to injection.

**232. Implement Column-Level Encryption**
```sql
-- 1. Create Key
CREATE MASTER KEY ENCRYPTION BY PASSWORD = 'StrongPass!';
CREATE CERTIFICATE CreditCardCert;
CREATE SYMMETRIC KEY CC_Key WITH ALGORITHM = AES_256 ENCRYPTION BY CERTIFICATE CreditCardCert;

-- 2. Encrypt Data
OPEN SYMMETRIC KEY CC_Key DECRYPTION BY CERTIFICATE CreditCardCert;
UPDATE Customers SET CardNumber_Encrypted = ENCRYPTBYKEY(Key_GUID('CC_Key'), CardNumber);
CLOSE SYMMETRIC KEY;
```
*Explanation:* Uses built-in crypto functions to secure sensitive columns at rest.

**233. Read Unencrypted Data**
```sql
OPEN SYMMETRIC KEY CC_Key DECRYPTION BY CERTIFICATE CreditCardCert;
SELECT CONVERT(VARCHAR, DECRYPTBYKEY(CardNumber_Encrypted)) AS CardNumber 
FROM Customers;
CLOSE SYMMETRIC KEY;
```
*Explanation:* Decrypts the data for authorized applications.

**234. Audit Login Attempts (Server Trigger)**
```sql
CREATE TRIGGER tr_Logon_Audit
ON ALL SERVER WITH EXECUTE AS 'sa'
FOR LOGON
AS
BEGIN
    IF ORIGINAL_LOGIN() = 'AppUser' AND DATEPART(HOUR, GETDATE()) NOT BETWEEN 9 AND 17
    BEGIN
        ROLLBACK; -- Prevent login outside business hours
    END
END;
```
*Explanation:* A logon trigger to restrict user access based on time of day.

**235. Partition Switching (Data Archiving)**
```sql
-- Fastest way to move millions of rows to history
ALTER TABLE ActiveOrders SWITCH PARTITION 1 TO OrderHistory;
```
*Explanation:* Metadata operation that moves data files instantly without physical movement.

---

### **Section 41: Performance Tuning "Quick Wins"**

**236. Force Parameterization**
```sql
ALTER DATABASE CompanyDB SET PARAMETERIZATION FORCED;
```
*Explanation:* Improves cache reuse for applications that send ad-hoc queries without parameters.

**237. Optimize for Ad-Hoc Workloads**
```sql
sp_configure 'optimize for ad hoc workloads', 1;
RECONFIGURE;
```
*Explanation:* Saves plan cache memory for one-time queries by storing only a stub.

**238. Identify Missing Foreign Keys**
```sql
-- Logic check: Find Orders that have no matching Customer
SELECT * FROM Orders o
LEFT JOIN Customers c ON o.CustID = c.CustID
WHERE c.CustID IS NULL;
```
*Explanation:* Data integrity check to find orphaned records.

**239. Use Table Hints (Force Index)**
```sql
SELECT * FROM Orders WITH (INDEX(IX_OrderDate))
WHERE OrderDate > '2023-01-01';
```
*Explanation:* Overrides the optimizer to force the use of a specific index.

**240. Blocking vs Waiting Analysis**
```sql
SELECT wait_type, waiting_tasks_count, wait_time_ms
FROM sys.dm_os_wait_stats
WHERE wait_type NOT IN ('REQUEST_FOR_DEADLOCK_SEARCH', 'SQLTRACE_INCREMENTAL_FLUSH_SLEEP')
ORDER BY wait_time_ms DESC;
```
*Explanation:* Identifies system bottlenecks (I/O, Network, Locks).

---

### **Section 42: Final Miscellaneous Scenarios**

**241. Generate Random Sampling (10% of Data)**
```sql
SELECT * FROM Customers TABLESAMPLE (10 PERCENT);
```
*Explanation:* Returns an approximate percentage of rows for statistical analysis.

**242. String Aggregation with Sorting**
```sql
SELECT Department, 
       STRING_AGG(FirstName, ', ') WITHIN GROUP (ORDER BY FirstName) AS SortedNames
FROM Employees
GROUP BY Department;
```
*Explanation:* Concatenates names into a single string, sorted alphabetically.

**243. Find Unused Indexes**
```sql
SELECT OBJECT_NAME(i.object_id) AS TableName, i.name AS IndexName
FROM sys.indexes i
LEFT JOIN sys.dm_db_index_usage_stats s ON i.object_id = s.object_id AND i.index_id = s.index_id
WHERE s.user_seeks IS NULL AND s.user_scans IS NULL AND i.type_desc <> 'HEAP';
```
*Explanation:* Finds indexes that are never used (wasting write resources).

**244. High CPU Queries**
```sql
SELECT TOP 5 qs.total_worker_time, qs.execution_count, t.text
FROM sys.dm_exec_query_stats qs
CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) t
ORDER BY qs.total_worker_time DESC;
```
*Explanation:* Identifies the most CPU-intensive queries.

**245. Handle "Divide by Zero" in Reports**
```sql
SELECT SalesRep, Sales / NULLIF(Target, 0) AS AchievementRatio
FROM Targets;
```
*Explanation:* `NULLIF` converts 0 to NULL, resulting in a NULL output instead of an error crash.

**246. Find the "Median" Value**
```sql
SELECT DISTINCT Salary, 
       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY Salary) OVER () AS MedianSalary
FROM Employees;
```
*Explanation:* Statistical function to find the middle value.

**247. Check for Orphaned Users (Security)**
```sql
EXEC sp_change_users_login 'Report';
```
*Explanation:* Finds database users not mapped to a valid SQL Login (common after restores).

**248. Fix Orphaned User**
```sql
EXEC sp_change_users_login 'Auto_Fix', 'AppUser';
```
*Explanation:* Re-maps a user to a login.

**249. Kill All Sessions in a Database (Restore Prep)**
```sql
DECLARE @KillSQL NVARCHAR(MAX) = '';
SELECT @KillSQL = @KillSQL + 'KILL ' + CAST(session_id AS VARCHAR(10)) + ';'
FROM sys.dm_exec_sessions WHERE database_id = DB_ID('CompanyDB');
EXEC sp_executesql @KillSQL;
```
*Explanation:* Forcefully disconnects all users to allow a restore operation.

**250. Get Size of All Tables**
```sql
SELECT SCHEMA_NAME(schema_id) AS SchemaName, t.Name AS TableName,
       SUM(p.rows) AS RowCounts, 
       SUM(a.total_pages) * 8 AS TotalSpaceKB
FROM sys.tables t
INNER JOIN sys.partitions p ON t.object_id = p.OBJECT_ID
INNER JOIN sys.allocation_units a ON p.partition_id = a.container_id
GROUP BY t.Name, schema_id;
```
*Explanation:* System catalog query to report disk usage.

This concludes the 250+ query list covering a comprehensive range of SQL Server features, business logic, and administration tasks.

<!-- examples:start -->
## More examples & practice

The note gives business-logic queries without data or output. These examples run on tiny inline data sets (so you can paste and run them) and show the results for: accurate age, finance aging buckets, consecutive-day streaks, churn status, SARGable rewrites, and an inventory reorder report.

### Example 1 — Accurate age: why DATEDIFF(YEAR) alone is wrong
Query 206 corrects `DATEDIFF(YEAR, ...)`. This run uses a fixed "today" so you can check the numbers.
```sql
DECLARE @Today DATE = '2026-03-18';

SELECT Name, BirthDate,
       DATEDIFF(YEAR, BirthDate, @Today) AS NaiveAge,
       DATEDIFF(YEAR, BirthDate, @Today)
         - CASE WHEN DATEADD(YEAR, DATEDIFF(YEAR, BirthDate, @Today), BirthDate) > @Today
                THEN 1 ELSE 0 END AS Age
FROM (VALUES ('Asha',  CAST('1990-06-15' AS DATE)),
             ('Ravi',  CAST('1990-03-18' AS DATE)),
             ('Meena', CAST('1985-12-31' AS DATE))) AS p(Name, BirthDate);
```
| Name | BirthDate | NaiveAge | Age |
|---|---|---|---|
| Asha | 1990-06-15 | 36 | 35 |
| Ravi | 1990-03-18 | 36 | 36 |
| Meena | 1985-12-31 | 41 | 40 |

**Why it matters:** `DATEDIFF` counts calendar boundaries crossed, not full years. Ravi's birthday is today, so he is already 36; the other two have not had their birthday yet.

### Example 2 — Receivables aging buckets
The key points mention "aging buckets using CASE on DATEDIFF", but the note has no query for it. Conditional aggregation gives one row per customer with a column per bucket.
```sql
DECLARE @AsOf DATE = '2026-03-31';

SELECT i.CustomerId,
       SUM(CASE WHEN x.DaysLate <= 0               THEN i.Amount ELSE 0 END) AS NotDue,
       SUM(CASE WHEN x.DaysLate BETWEEN 1  AND 30  THEN i.Amount ELSE 0 END) AS D1_30,
       SUM(CASE WHEN x.DaysLate BETWEEN 31 AND 60  THEN i.Amount ELSE 0 END) AS D31_60,
       SUM(CASE WHEN x.DaysLate BETWEEN 61 AND 90  THEN i.Amount ELSE 0 END) AS D61_90,
       SUM(CASE WHEN x.DaysLate > 90               THEN i.Amount ELSE 0 END) AS D90Plus
FROM (VALUES (1, 1, CAST('2026-03-20' AS DATE), CAST(100 AS DECIMAL(10,2))),
             (2, 1, '2026-02-15', 200),
             (3, 2, '2026-01-10', 300),
             (4, 2, '2025-11-01', 400),
             (5, 3, '2026-04-15',  50)) AS i(InvoiceId, CustomerId, DueDate, Amount)
CROSS APPLY (SELECT DATEDIFF(DAY, i.DueDate, @AsOf) AS DaysLate) x
GROUP BY i.CustomerId
ORDER BY i.CustomerId;
```
| CustomerId | NotDue | D1_30 | D31_60 | D61_90 | D90Plus |
|---|---|---|---|---|---|
| 1 | 0.00 | 100.00 | 200.00 | 0.00 | 0.00 |
| 2 | 0.00 | 0.00 | 0.00 | 300.00 | 400.00 |
| 3 | 50.00 | 0.00 | 0.00 | 0.00 | 0.00 |

**Why it matters:** `CROSS APPLY (SELECT ...)` lets you compute `DaysLate` once and reuse it in every `CASE`, instead of repeating the `DATEDIFF`.

### Example 3 — Consecutive days worked (islands) with data
Query 208 finds streaks. Here is the same logic with sample rows and the output, using a threshold of 5 days.
```sql
WITH WorkLog AS (
    SELECT * FROM (VALUES
      ('Asha', CAST('2026-03-01' AS DATE)), ('Asha','2026-03-02'), ('Asha','2026-03-03'),
      ('Asha','2026-03-04'), ('Asha','2026-03-05'), ('Asha','2026-03-06'), ('Asha','2026-03-09'),
      ('Ravi','2026-03-01'), ('Ravi','2026-03-02'), ('Ravi','2026-03-03'),
      ('Ravi','2026-03-05'), ('Ravi','2026-03-06'), ('Ravi','2026-03-07'),
      ('Ravi','2026-03-08'), ('Ravi','2026-03-09')) v(Name, WorkDate)
), Grouped AS (
    SELECT Name, WorkDate,
           DATEADD(DAY, -ROW_NUMBER() OVER (PARTITION BY Name ORDER BY WorkDate), WorkDate) AS Grp
    FROM WorkLog
)
SELECT Name, MIN(WorkDate) AS StreakStart, MAX(WorkDate) AS StreakEnd, COUNT(*) AS Days
FROM Grouped
GROUP BY Name, Grp
HAVING COUNT(*) >= 5
ORDER BY Name;
```
| Name | StreakStart | StreakEnd | Days |
|---|---|---|---|
| Asha | 2026-03-01 | 2026-03-06 | 6 |
| Ravi | 2026-03-05 | 2026-03-09 | 5 |

**Why it matters:** `COUNT(*)` is enough when each date appears once per person. Ravi's first streak (3 days) is dropped by `HAVING`, and Asha's lone 9 March is a streak of 1.

### Example 4 — Churn status, including customers who never ordered
Query 220 only sees customers that have orders. A `LEFT JOIN` from `Customers` also catches the ones who never bought.
```sql
DECLARE @AsOf DATE = '2026-04-15';

SELECT c.CustomerId, c.Name,
       MAX(o.OrderDate) AS LastOrder,
       CASE WHEN MAX(o.OrderDate) IS NULL                      THEN 'Never ordered'
            WHEN MAX(o.OrderDate) < DATEADD(DAY, -60, @AsOf)   THEN 'Churned'
            ELSE 'Active' END AS Status
FROM (VALUES (1,'Acme'), (2,'Globex'), (3,'Initech')) c(CustomerId, Name)
LEFT JOIN (VALUES (1, CAST('2026-01-05' AS DATE)), (1,'2026-02-10'),
                  (2,'2026-01-20'), (2,'2026-03-02')) o(CustomerId, OrderDate)
       ON o.CustomerId = c.CustomerId
GROUP BY c.CustomerId, c.Name
ORDER BY c.CustomerId;
```
| CustomerId | Name | LastOrder | Status |
|---|---|---|---|
| 1 | Acme | 2026-02-10 | Churned |
| 2 | Globex | 2026-03-02 | Active |
| 3 | Initech | NULL | Never ordered |

**Why it matters:** The cutoff is `@AsOf - 60 days = 2026-02-14`. Always pass the "as of" date as a variable so the report is repeatable and testable.

### Example 5 — Make filters SARGable (the "quick wins" section)
The note lists SARGable predicates as a quick win but shows no before/after. Assume an index on `Orders(OrderDate) INCLUDE (Amount)`.
```sql
CREATE INDEX IX_Orders_OrderDate ON Orders(OrderDate) INCLUDE (Amount);

-- Slow: function on the column, the index cannot be searched
SELECT SUM(Amount) FROM Orders WHERE YEAR(OrderDate) = 2026;
-- Fast: range on the bare column
SELECT SUM(Amount) FROM Orders WHERE OrderDate >= '2026-01-01' AND OrderDate < '2027-01-01';

-- Slow: leading wildcard or function
SELECT * FROM Employees WHERE SUBSTRING(Name, 1, 3) = 'Rav';
-- Fast: prefix pattern
SELECT * FROM Employees WHERE Name LIKE 'Rav%';

-- Slow: ISNULL on the column
SELECT * FROM Employees WHERE ISNULL(ManagerId, 0) = 0;
-- Fast
SELECT * FROM Employees WHERE ManagerId IS NULL;
```
```text
YEAR(OrderDate) = 2026         ->  Index Scan  (reads every row)
OrderDate >= ... AND < ...     ->  Index Seek  (reads only the 2026 range)
```
**Why it matters:** Whenever the column is wrapped in a function, SQL Server must compute the function for every row. Move the work to the other side of the comparison.

### Example 6 — Reorder report from a stock ledger
Query 221 uses two correlated subqueries. A single pass over a movement ledger is simpler, and a `LEFT JOIN` keeps items that have never moved.
```sql
SELECT i.ItemName, i.ReorderLevel,
       ISNULL(SUM(CASE m.MoveType WHEN 'IN' THEN m.Qty ELSE -m.Qty END), 0) AS StockOnHand,
       CASE WHEN ISNULL(SUM(CASE m.MoveType WHEN 'IN' THEN m.Qty ELSE -m.Qty END), 0) < i.ReorderLevel       THEN 'Order Now'
            WHEN ISNULL(SUM(CASE m.MoveType WHEN 'IN' THEN m.Qty ELSE -m.Qty END), 0) < i.ReorderLevel * 1.5 THEN 'Order Soon'
            ELSE 'OK' END AS Status
FROM (VALUES (1,'Laptop',10), (2,'Mouse',50), (3,'Cable',100), (4,'Dock',5)) i(ItemId, ItemName, ReorderLevel)
LEFT JOIN (VALUES (1,'IN',20), (1,'OUT',12), (2,'IN',100), (2,'OUT',40),
                  (3,'IN',300), (3,'OUT',30)) m(ItemId, MoveType, Qty)
       ON m.ItemId = i.ItemId
GROUP BY i.ItemId, i.ItemName, i.ReorderLevel
ORDER BY i.ItemId;
```
| ItemName | ReorderLevel | StockOnHand | Status |
|---|---|---|---|
| Laptop | 10 | 8 | Order Now |
| Mouse | 50 | 60 | Order Soon |
| Cable | 100 | 270 | OK |
| Dock | 5 | 0 | Order Now |

**Why it matters:** Dock has no movements, so only the `LEFT JOIN` plus `ISNULL(SUM(...), 0)` reports it. In a real report, compute the stock in a CTE once instead of repeating the expression.

### Practice
1. A report divides `Sales` by `Target`, and some targets are 0. Avoid the error.
   **Answer:** `SELECT SalesRep, Sales / NULLIF(Target, 0) AS Ratio FROM Targets;` returns NULL where the target is 0.
2. Find the median salary of 50000, 55000, 60000, 70000, 70000, 90000.
   **Answer:** `SELECT DISTINCT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY Salary) OVER () AS Median FROM Employees;` returns 65000 (the average of 60000 and 70000).
3. Extract the domain from `asha@acme.com`.
   **Answer:** `SELECT SUBSTRING(Email, CHARINDEX('@', Email) + 1, LEN(Email)) FROM Users;` returns `acme.com`.
<!-- examples:end -->
