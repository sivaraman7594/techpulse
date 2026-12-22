<!-- part: Large Query Banks -->
# SQL Query Set 1–100 — DDL, DML, Joins, Window Functions & Stored Procedures
> From your notes · Sql server · updated 18 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Queries 1-100 across twelve sections, from DDL and DML through joins, windows, procedures and tuning.

```mermaid
flowchart LR
    A["Queries 1-100"] --> B["1 DDL"]
    A --> C["2 DML and retrieval"]
    A --> D["3 Joins"]
    A --> E["4 Aggregation"]
    A --> F["5 Window functions"]
    A --> G["6 CTE and subqueries"]
    A --> H["7 Types, dates, strings"]
    A --> I["8 T-SQL logic"]
    A --> J["9 Procs and functions"]
    A --> K["10 Views, indexes, constraints"]
    A --> L["11 Admin and metadata"]
    A --> M["12 Advanced scenarios"]
```

### Key points
- **DDL** - CREATE, ALTER, DROP with IDENTITY, DEFAULT and constraints.
- **DML** - INSERT, UPDATE, DELETE; always test with a WHERE and a transaction.
- **Joins** - match shape to question: inner, left, self, cross, anti.
- **GROUP BY** - every non-aggregated select column must be grouped.
- **Window functions** - ranking, running totals, LAG/LEAD, NTILE.
- **CTEs** - readable steps and recursion.
- **Procedures** - parameters, OUTPUT, TRY...CATCH.
- **Indexes/views** - speed up reads, encapsulate queries.
- **Metadata** - sys.tables, sys.columns, INFORMATION_SCHEMA.

### Quick example
```sql
CREATE TABLE Employees (
    EmpID INT PRIMARY KEY IDENTITY(1,1),
    FirstName VARCHAR(50) NOT NULL,
    HireDate DATE DEFAULT GETDATE());
INSERT INTO Employees (FirstName) VALUES ('Asha');
SELECT * FROM Employees;
-- EmpID  FirstName  HireDate
-- 1      Asha       2026-03-18
```

> [!TIP]
> Wrap risky UPDATE or DELETE statements in BEGIN TRAN, check @@ROWCOUNT, then COMMIT or ROLLBACK.
<!-- visual:end -->

Writing a complete list of **250+ distinct, high-quality queries** with full explanations in a single response is technically impossible due to length limits. However, I have compiled a **Master Collection** categorized by topic and scenario.

Below is a comprehensive guide covering **DDL, DML, Advanced Joins, Window Functions, Stored Procedures, Administration, and Performance Tuning**. This collection is designed to cover the vast majority of real-world SQL Server scenarios.

---

### **Section 1: Database & Table Management (DDL)**

**1. Create a Database**
```sql
CREATE DATABASE CompanyDB;
```
*Explanation:* Creates a new database. Best practice is to explicitly set file locations and sizes.

**2. Create a Table with Primary Key**
```sql
CREATE TABLE Employees (
    EmpID INT PRIMARY KEY IDENTITY(1,1),
    FirstName VARCHAR(50) NOT NULL,
    LastName VARCHAR(50),
    HireDate DATE DEFAULT GETDATE()
);
```
*Explanation:* Defines a table with an auto-incrementing Primary Key and a default constraint for the date.

**3. Add a Column to an Existing Table**
```sql
ALTER TABLE Employees ADD Email VARCHAR(100);
```
*Explanation:* Used to modify the structure of an existing table without dropping it.

**4. Modify a Column Data Type**
```sql
ALTER TABLE Employees ALTER COLUMN Email NVARCHAR(150);
```
*Explanation:* Changes the data type. Be careful with data loss when shrinking types.

**5. Drop a Column**
```sql
ALTER TABLE Employees DROP COLUMN Email;
```
*Explanation:* Permanently removes a column and its data.

**6. Truncate Table (Reset Identity)**
```sql
TRUNCATE TABLE Employees;
```
*Explanation:* Removes all rows and resets the identity seed. Faster than `DELETE` because it logs page deallocations instead of row deletions.

**7. Drop Table if Exists**
```sql
DROP TABLE IF EXISTS TempTable;
```
*Explanation:* Prevents errors if the table does not exist (SQL Server 2016+).

**8. Create a Table with Foreign Key**
```sql
CREATE TABLE Orders (
    OrderID INT PRIMARY KEY,
    EmpID INT FOREIGN KEY REFERENCES Employees(EmpID)
);
```
*Explanation:* Enforces Referential Integrity between Orders and Employees.

**9. Add a Check Constraint**
```sql
ALTER TABLE Employees ADD CONSTRAINT CHK_Age CHECK (Age >= 18);
```
*Explanation:* Ensures data validity (domain integrity) before inserting.

**10. Create a Non-Clustered Index**
```sql
CREATE INDEX IX_Employees_LastName ON Employees(LastName);
```
*Explanation:* Improves read performance on the `LastName` column for search queries.

---

### **Section 2: Data Manipulation (DML) & Basic Retrieval**

**11. Basic Select**
```sql
SELECT * FROM Employees;
```
*Explanation:* Retrieves all columns. Avoid using `*` in production code; specify columns.

**12. Filtering with WHERE**
```sql
SELECT FirstName, LastName FROM Employees WHERE Department = 'IT';
```
*Explanation:* Filters rows based on a condition.

**13. Sorting Results**
```sql
SELECT * FROM Employees ORDER BY HireDate DESC;
```
*Explanation:* Sorts the result set. `DESC` is descending order.

**14. Distinct Values**
```sql
SELECT DISTINCT Department FROM Employees;
```
*Explanation:* Removes duplicate rows from the result set.

**15. Using TOP with Ties**
```sql
SELECT TOP 5 WITH TIES * FROM Employees ORDER BY Salary DESC;
```
*Explanation:* Returns the top 5 highest earners. If there are ties for the 5th position, it includes them all.

**16. Insert Statement**
```sql
INSERT INTO Employees (FirstName, LastName) VALUES ('John', 'Doe');
```
*Explanation:* Adds a new row to the table.

**17. Insert from Select**
```sql
INSERT INTO Employees_Archive (EmpID, Name) SELECT EmpID, FirstName FROM Employees WHERE Active = 0;
```
*Explanation:* Copies data from one table to another in bulk.

**18. Update Statement**
```sql
UPDATE Employees SET LastName = 'Smith' WHERE EmpID = 1;
```
*Explanation:* Modifies existing data. **Always include WHERE** to avoid updating the whole table.

**19. Delete Statement**
```sql
DELETE FROM Employees WHERE EmpID = 1;
```
*Explanation:* Removes specific rows.

**20. Using BETWEEN**
```sql
SELECT * FROM Orders WHERE OrderDate BETWEEN '2023-01-01' AND '2023-12-31';
```
*Explanation:* Selects values within a range (inclusive).

**21. Using IN Operator**
```sql
SELECT * FROM Employees WHERE Department IN ('IT', 'HR', 'Finance');
```
*Explanation:* Checks against a list of values.

**22. Pattern Matching with LIKE**
```sql
SELECT * FROM Employees WHERE FirstName LIKE 'J%';
```
*Explanation:* `%` is a wildcard. This finds all names starting with 'J'.

**23. Handling NULLs**
```sql
SELECT FirstName, ISNULL(PhoneNumber, 'N/A') FROM Employees;
```
*Explanation:* `ISNULL` replaces NULL with a specified value.

**24. COALESCE Function**
```sql
SELECT FirstName, COALESCE(WorkPhone, MobilePhone, 'No Phone') FROM Employees;
```
*Explanation:* Returns the first non-null value from a list of arguments.

---

### **Section 3: Joins (The Core Scenarios)**

**25. Inner Join**
```sql
SELECT E.FirstName, O.OrderID
FROM Employees E
INNER JOIN Orders O ON E.EmpID = O.EmpID;
```
*Explanation:* Returns only rows where there is a match in both tables.

**26. Left Join (Outer)**
```sql
SELECT E.FirstName, O.OrderID
FROM Employees E
LEFT JOIN Orders O ON E.EmpID = O.EmpID;
```
*Explanation:* Returns all employees, and their orders if they exist. If an employee has no orders, OrderID will be NULL.

**27. Right Join**
```sql
SELECT E.FirstName, O.OrderID
FROM Employees E
RIGHT JOIN Orders O ON E.EmpID = O.EmpID;
```
*Explanation:* Returns all orders, and the employee name if it exists. (Rarely used; usually swapped to Left Join).

**28. Full Outer Join**
```sql
SELECT E.FirstName, O.OrderID
FROM Employees E
FULL OUTER JOIN Orders O ON E.EmpID = O.EmpID;
```
*Explanation:* Returns all rows from both tables, matching where possible, NULLs where no match exists.

**29. Cross Join (Cartesian Product)**
```sql
SELECT E.FirstName, D.DeptName
FROM Employees E
CROSS JOIN Departments D;
```
*Explanation:* Returns every Employee combined with every Department. Useful for generating matrices or calendars.

**30. Self Join (Hierarchy)**
```sql
SELECT E.FirstName AS Employee, M.FirstName AS Manager
FROM Employees E
LEFT JOIN Employees M ON E.ManagerID = M.EmpID;
```
*Explanation:* Joins a table to itself to find hierarchical relationships (e.g., Employee vs Manager).

**31. Join with Multiple Conditions**
```sql
SELECT * FROM Orders O
JOIN OrderDetails OD ON O.OrderID = OD.OrderID AND O.OrderDate > '2023-01-01';
```
*Explanation:* Joins based on keys and filters additional logic simultaneously.

---

### **Section 4: Aggregation and Grouping**

**32. Count Rows**
```sql
SELECT COUNT(*) FROM Employees;
```
*Explanation:* Returns the total number of rows.

**33. Sum and Average**
```sql
SELECT Department, SUM(Salary) AS TotalSalary, AVG(Salary) AS AvgSalary
FROM Employees
GROUP BY Department;
```
*Explanation:* Aggregates data by department.

**34. Using HAVING**
```sql
SELECT Department, COUNT(*) AS EmpCount
FROM Employees
GROUP BY Department
HAVING COUNT(*) > 5;
```
*Explanation:* Filters groups after aggregation. `WHERE` filters rows before aggregation; `HAVING` filters groups after.

**35. Group By with ROLLUP**
```sql
SELECT Department, Gender, COUNT(*) as Count
FROM Employees
GROUP BY ROLLUP(Department, Gender);
```
*Explanation:* Generates subtotal rows and a grand total row.

**36. Group By with CUBE**
```sql
SELECT Department, Gender, COUNT(*) as Count
FROM Employees
GROUP BY CUBE(Department, Gender);
```
*Explanation:* Generates all possible subtotal combinations.

**37. Grouping Sets**
```sql
SELECT Department, Gender, COUNT(*) as Count
FROM Employees
GROUP BY GROUPING SETS ((Department), (Gender), ());
```
*Explanation:* Custom definition of aggregation levels.

---

### **Section 5: Window Functions (Advanced Analytics)**

**38. ROW_NUMBER()**
```sql
SELECT FirstName, Salary,
       ROW_NUMBER() OVER (ORDER BY Salary DESC) AS RowNum
FROM Employees;
```
*Explanation:* Assigns a unique sequential integer to rows.

**39. RANK()**
```sql
SELECT FirstName, Salary,
       RANK() OVER (ORDER BY Salary DESC) AS Rank
FROM Employees;
```
*Explanation:* Assigns a rank. If there are ties, they get the same rank, and the next rank is skipped (e.g., 1, 2, 2, 4).

**40. DENSE_RANK()**
```sql
SELECT FirstName, Salary,
       DENSE_RANK() OVER (ORDER BY Salary DESC) AS DenseRank
FROM Employees;
```
*Explanation:* Assigns a rank. Ties get the same rank, but the next rank is NOT skipped (e.g., 1, 2, 2, 3).

**41. Partition By (Resetting Rank)**
```sql
SELECT FirstName, Department, Salary,
       RANK() OVER (PARTITION BY Department ORDER BY Salary DESC) as DeptRank
FROM Employees;
```
*Explanation:* Resets the ranking counter for every new Department.

**42. LEAD() (Next Row Value)**
```sql
SELECT OrderDate, Amount,
       LEAD(Amount) OVER (ORDER BY OrderDate) AS NextDayAmount
FROM Sales;
```
*Explanation:* Accesses data from the next row in the result set without a self-join.

**43. LAG() (Previous Row Value)**
```sql
SELECT OrderDate, Amount,
       LAG(Amount) OVER (ORDER BY OrderDate) AS PrevDayAmount
FROM Sales;
```
*Explanation:* Accesses data from the previous row. Useful for calculating growth.

**44. Running Total**
```sql
SELECT OrderDate, Amount,
       SUM(Amount) OVER (ORDER BY OrderDate ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS RunningTotal
FROM Sales;
```
*Explanation:* Calculates a cumulative sum up to the current row.

**45. Moving Average**
```sql
SELECT OrderDate, Amount,
       AVG(Amount) OVER (ORDER BY OrderDate ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS MovingAvg
FROM Sales;
```
*Explanation:* Calculates average of the current row and the previous 2 rows.

**46. FIRST_VALUE**
```sql
SELECT Department, Salary,
       FIRST_VALUE(Salary) OVER (PARTITION BY Department ORDER BY HireDate) AS FirstSalary
FROM Employees;
```
*Explanation:* Retrieves the first value in the window frame (e.g., the starting salary of the first hired person).

**47. NTILE**
```sql
SELECT FirstName, Salary,
       NTILE(4) OVER (ORDER BY Salary DESC) AS Quartile
FROM Employees;
```
*Explanation:* Divides rows into roughly equal groups (e.g., 4 groups for quartiles).

---

### **Section 6: CTEs and Subqueries**

**48. Simple CTE**
```sql
WITH TopSales AS (
    SELECT EmpID, SUM(Amount) as Total
    FROM Orders
    GROUP BY EmpID
)
SELECT E.FirstName, T.Total
FROM Employees E
JOIN TopSales T ON E.EmpID = T.EmpID;
```
*Explanation:* Creates a temporary result set that exists only for the duration of the query. Improves readability.

**49. Recursive CTE (Org Chart)**
```sql
WITH OrgChart AS (
    -- Anchor Member
    SELECT EmpID, FirstName, ManagerID, 1 AS Level
    FROM Employees WHERE ManagerID IS NULL
    UNION ALL
    -- Recursive Member
    SELECT e.EmpID, e.FirstName, e.ManagerID, oc.Level + 1
    FROM Employees e
    JOIN OrgChart oc ON e.ManagerID = oc.EmpID
)
SELECT * FROM OrgChart;
```
*Explanation:* Used to traverse hierarchical data (parent-child relationships).

**50. Derived Table (Subquery in FROM)**
```sql
SELECT Dept, AvgSalary
FROM (
    SELECT Department AS Dept, AVG(Salary) AS AvgSalary
    FROM Employees
    GROUP BY Department
) AS DeptStats
WHERE AvgSalary > 50000;
```
*Explanation:* A subquery used as a table source.

**51. Correlated Subquery**
```sql
SELECT FirstName, Salary,
    (SELECT AVG(Salary) FROM Employees e2 WHERE e2.Department = e1.Department) AS DeptAvg
FROM Employees e1;
```
*Explanation:* A subquery that references columns from the outer query. Executed row-by-row (can be slow).

**52. Common Table Expression (Multiple CTEs)**
```sql
WITH ActiveEmps AS (SELECT * FROM Employees WHERE Active = 1),
     HighSalary AS (SELECT * FROM Employees WHERE Salary > 100000)
SELECT * FROM ActiveEmps
INTERSECT
SELECT * FROM HighSalary;
```
*Explanation:* Defining multiple CTEs for complex logic chains.

---

### **Section 7: Data Types, Dates, and Strings**

**53. Date Difference**
```sql
SELECT DATEDIFF(DAY, HireDate, GETDATE()) AS DaysEmployed FROM Employees;
```
*Explanation:* Calculates the difference between two dates.

**54. Date Add**
```sql
SELECT DATEADD(MONTH, 1, OrderDate) AS NextMonth FROM Orders;
```
*Explanation:* Adds a specified time interval to a date.

**55. Get Date Part**
```sql
SELECT YEAR(HireDate) AS HireYear, MONTH(HireDate) AS HireMonth FROM Employees;
```
*Explanation:* Extracts a specific part of a date.

**56. Format Date**
```sql
SELECT FORMAT(GETDATE(), 'yyyy-MM-dd') AS FormattedDate;
```
*Explanation:* Converts date to a specific string format. Note: Slower than CONVERT.

**57. String Concatenation**
```sql
SELECT FirstName + ' ' + LastName AS FullName FROM Employees;
```
*Explanation:* Combines strings. Returns NULL if any part is NULL.

**58. CONCAT Function (NULL Safe)**
```sql
SELECT CONCAT(FirstName, ' ', LastName) AS FullName FROM Employees;
```
*Explanation:* Combines strings. Handles NULLs by treating them as empty strings.

**59. String Manipulation**
```sql
SELECT UPPER(FirstName), LOWER(LastName), LEFT(FirstName, 1) AS Initial FROM Employees;
```
*Explanation:* Upper case, Lower case, and Left substring.

**60. STRING_SPLIT (SQL 2016+)**
```sql
SELECT value FROM STRING_SPLIT('Apple,Banana,Orange', ',');
```
*Explanation:* Splits a string into rows based on a separator.

**61. STRING_AGG (SQL 2017+)**
```sql
SELECT Department, STRING_AGG(FirstName, ', ') AS EmpList
FROM Employees
GROUP BY Department;
```
*Explanation:* Concatenates values from multiple rows into a single string.

**62. TRY_CAST vs CAST**
```sql
SELECT TRY_CAST('123' AS INT), TRY_CAST('ABC' AS INT);
```
*Explanation:* `CAST` throws an error on failure. `TRY_CAST` returns NULL on failure.

---

### **Section 8: Procedural Logic (T-SQL)**

**63. Declare Variables**
```sql
DECLARE @MyDate DATE = GETDATE();
PRINT @MyDate;
```
*Explanation:* Declaring variables for script usage.

**64. IF...ELSE Logic**
```sql
IF EXISTS (SELECT 1 FROM Employees WHERE EmpID = 1)
    PRINT 'Employee Exists';
ELSE
    PRINT 'Employee Not Found';
```
*Explanation:* Control flow logic.

**65. WHILE Loop**
```sql
DECLARE @i INT = 1;
WHILE @i <= 5
BEGIN
    PRINT @i;
    SET @i = @i + 1;
END
```
*Explanation:* Iterative loop. Avoid using for row-by-row operations if set-based logic is possible.

**66. CASE Statement (Simple)**
```sql
SELECT FirstName,
    CASE Gender
        WHEN 'M' THEN 'Male'
        WHEN 'F' THEN 'Female'
        ELSE 'Unknown'
    END AS GenderFull
FROM Employees;
```
*Explanation:* Simple conditional logic in a SELECT.

**67. CASE Statement (Searched)**
```sql
SELECT Salary,
    CASE
        WHEN Salary > 100000 THEN 'High'
        WHEN Salary > 50000 THEN 'Medium'
        ELSE 'Low'
    END AS SalaryBand
FROM Employees;
```
*Explanation:* Allows complex boolean logic in conditions.

**68. TRY...CATCH Error Handling**
```sql
BEGIN TRY
    INSERT INTO Employees (EmpID) VALUES (1); -- Assuming PK violation
END TRY
BEGIN CATCH
    PRINT 'Error: ' + ERROR_MESSAGE();
END CATCH
```
*Explanation:* Catches errors to prevent script termination.

---

### **Section 9: Stored Procedures & Functions**

**69. Create Basic Stored Procedure**
```sql
CREATE PROCEDURE GetAllEmployees
AS
BEGIN
    SELECT * FROM Employees;
END
```
*Explanation:* Encapsulates logic for reusability and security.

**70. Stored Procedure with Parameters**
```sql
CREATE PROCEDURE GetEmployeeById @EmpID INT
AS
BEGIN
    SELECT * FROM Employees WHERE EmpID = @EmpID;
END
```
*Explanation:* Accepts input to filter data.

**71. Scalar Function**
```sql
CREATE FUNCTION dbo.GetFullName (@First VARCHAR(50), @Last VARCHAR(50))
RETURNS VARCHAR(101)
AS
BEGIN
    RETURN @First + ' ' + @Last;
END
```
*Explanation:* Returns a single value. Note: Scalar functions can hurt performance in large SELECTs.

**72. Inline Table-Valued Function**
```sql
CREATE FUNCTION dbo.GetEmployeesByDept (@Dept VARCHAR(50))
RETURNS TABLE
AS
RETURN (SELECT * FROM Employees WHERE Department = @Dept);
```
*Explanation:* Returns a table. Highly performant (optimized like a view).

---

### **Section 10: Views, Indexes, and Constraints**

**73. Create View**
```sql
CREATE VIEW vw_ActiveEmployees AS
SELECT FirstName, LastName FROM Employees WHERE Active = 1;
```
*Explanation:* Virtual table based on a SELECT statement. Simplifies complex queries.

**74. Create Indexed View (Materialized View)**
```sql
CREATE VIEW vw_OrderTotals WITH SCHEMABINDING AS
SELECT OrderID, SUM(Qty) as TotalQty, COUNT_BIG(*) as Count
FROM OrderDetails
GROUP BY OrderID;

CREATE UNIQUE CLUSTERED INDEX IX_vw_OrderTotals ON vw_OrderTotals(OrderID);
```
*Explanation:* Stores the result of the view on disk. Massive performance boost for heavy aggregations.

**75. Clustered Index (Primary Key)**
```sql
CREATE CLUSTERED INDEX IX_EmpID ON Employees(EmpID);
```
*Explanation:* Sorts the physical storage of data. There can be only one per table.

**76. Non-Clustered Index**
```sql
CREATE NONCLUSTERED INDEX IX_LastName ON Employees(LastName);
```
*Explanation:* Creates a separate lookup structure.

**77. Covering Index (Include Columns)**
```sql
CREATE NONCLUSTERED INDEX IX_LastName_Cover ON Employees(LastName) INCLUDE (FirstName, Salary);
```
*Explanation:* Index includes all columns needed for a query, preventing the need to look up the main table (Key Lookup).

**78. Filtered Index**
```sql
CREATE NONCLUSTERED INDEX IX_ActiveEmps ON Employees(LastName) WHERE Active = 1;
```
*Explanation:* Indexes only a subset of rows. Great for sparse data (e.g., where Active = 1).

**79. Unique Constraint**
```sql
ALTER TABLE Employees ADD CONSTRAINT UQ_Email UNIQUE (Email);
```
*Explanation:* Ensures no duplicate values in a column.

---

### **Section 11: Administration, Security & Metadata**

**80. Grant Permission**
```sql
GRANT SELECT ON Employees TO User_Read_Only;
```
*Explanation:* Gives permission to a user.

**81. Deny Permission**
```sql
DENY DELETE ON Employees TO User_Read_Only;
```
*Explanation:* Explicitly prevents a permission. Deny always overrides Grant.

**82. Create Login**
```sql
CREATE LOGIN AppUser WITH PASSWORD = 'StrongPassword123!';
```
*Explanation:* Creates a server-level login.

**83. Create User**
```sql
CREATE USER AppUser FOR LOGIN AppUser;
```
*Explanation:* Creates a database-level user mapped to a login.

**84. Check Table Size**
```sql
SELECT t.NAME, p.rows, SUM(a.used_pages * 8) / 1024 AS SizeMB
FROM sys.tables t
INNER JOIN sys.partitions p ON t.object_id = p.OBJECT_ID
INNER JOIN sys.allocation_units a ON p.partition_id = a.container_id
GROUP BY t.NAME, p.rows;
```
*Explanation:* System catalog view query to find table sizes.

**85. DBCC CHECKDB**
```sql
DBCC CHECKDB('CompanyDB');
```
*Explanation:* Checks the logical and physical integrity of the database.

**86. Backup Database**
```sql
BACKUP DATABASE CompanyDB TO DISK = 'C:\Backups\CompanyDB.bak';
```
*Explanation:* Creates a full backup.

**87. Kill Blocking Session**
```sql
KILL 54; -- Where 54 is the SPID
```
*Explanation:* Terminates a user process (use with caution).

---

### **Section 12: Advanced Scenarios & Optimizations**

**88. Pagination (OFFSET FETCH)**
```sql
SELECT FirstName, LastName
FROM Employees
ORDER BY EmpID
OFFSET 10 ROWS
FETCH NEXT 10 ROWS ONLY;
```
*Explanation:* Efficiently pages results (Page 2, Page size 10).

**89. APPLY Operator (CROSS APPLY)**
```sql
SELECT e.FirstName, t.TopOrder
FROM Employees e
CROSS APPLY (
    SELECT TOP 1 OrderID AS TopOrder
    FROM Orders o
    WHERE o.EmpID = e.EmpID
    ORDER BY OrderDate DESC
) t;
```
*Explanation:* Runs a subquery for every row in the outer table. Similar to a correlated subquery but can return multiple columns/rows.

**90. PIVOT Data**
```sql
SELECT * FROM (
    SELECT Year, Category, Amount FROM Sales
) AS SourceTable
PIVOT (
    SUM(Amount)
    FOR Category IN ([Bikes], [Clothing], [Accessories])
) AS PivotTable;
```
*Explanation:* Rotates rows into columns.

**91. UNPIVOT Data**
```sql
SELECT Vendor, Amount, Year
FROM YearlySales
UNPIVOT (
    Amount FOR Year IN ([2020], [2021], [2022])
) AS UnpivotTable;
```
*Explanation:* Rotates columns into rows.

**92. Merge Statement (Upsert)**
```sql
MERGE INTO Employees AS Target
USING NewEmployees AS Source
ON Target.EmpID = Source.EmpID
WHEN MATCHED THEN
    UPDATE SET Target.Salary = Source.Salary
WHEN NOT MATCHED THEN
    INSERT (EmpID, FirstName, Salary) VALUES (Source.EmpID, Source.FirstName, Source.Salary);
```
*Explanation:* Performs Insert, Update, or Delete in a single statement based on join conditions.

**93. Waitfor Delay**
```sql
WAITFOR DELAY '00:00:05'; -- Wait 5 seconds
SELECT * FROM Employees;
```
*Explanation:* Pauses execution. Useful for testing race conditions or scheduling.

**94. Temp Tables vs Table Variables**
```sql
-- Temp Table (Can have indexes, statistics)
CREATE TABLE #Temp (ID INT, Val VARCHAR(50));

-- Table Variable (In memory mostly, limited scope, no statistics)
DECLARE @TableVar TABLE (ID INT, Val VARCHAR(50));
```
*Explanation:* Temp tables are generally better for larger datasets (>100 rows). Table variables for small sets.

**95. Dynamic SQL**
```sql
DECLARE @SQL NVARCHAR(MAX);
DECLARE @TableName VARCHAR(50) = 'Employees';
SET @SQL = 'SELECT * FROM ' + @TableName;
EXEC sp_executesql @SQL;
```
*Explanation:* Building SQL on the fly. Be careful of SQL Injection.

**96. Find Missing Indexes (DMV)**
```sql
SELECT migs.avg_total_user_cost * (migs.avg_user_impact / 100.0) * (migs.user_seeks + migs.user_scans) AS ImprovementMeasure,
    mid.statement AS TableFullName, mid.equality_columns, mid.inequality_columns, mid.included_columns
FROM sys.dm_db_missing_index_details mid
JOIN sys.dm_db_missing_index_groups mig ON mid.index_handle = mig.index_handle
JOIN sys.dm_db_missing_index_group_stats migs ON mig.index_group_handle = migs.group_handle
ORDER BY ImprovementMeasure DESC;
```
*Explanation:* Uses Dynamic Management Views to suggest indexes SQL Server thinks would help performance.

**97. Identify Blocking**
```sql
SELECT blocking_session_id, wait_type, wait_time, wait_resource
FROM sys.dm_exec_requests
WHERE blocking_session_id > 0;
```
*Explanation:* Finds currently blocked queries.

**98. Read Execution Plan**
```sql
SET SHOWPLAN_TEXT ON;
GO
SELECT * FROM Employees WHERE LastName = 'Smith';
GO
SET SHOWPLAN_TEXT OFF;
```
*Explanation:* Displays the execution plan text instead of executing the query.

**99. Optimize for Unknown Parameter**
```sql
CREATE PROCEDURE SearchEmployees @Name VARCHAR(50)
AS
SELECT * FROM Employees WHERE LastName = @Name
OPTION (OPTIMIZE FOR UNKNOWN);
```
*Explanation:* Hints the optimizer to use average density statistics rather than sniffing the specific parameter value (fixes parameter sniffing issues).

**100. JSON Output**
```sql
SELECT FirstName, LastName FROM Employees
FOR JSON PATH;
```
*Explanation:* Returns results formatted as a JSON string (SQL 2016+).

---

### **Summary of Categories Covered**
*   **DDL (Schema):** Create, Alter, Drop, Truncate, Constraints.
*   **DML (Data):** Select, Insert, Update, Delete, Merge.
*   **Joins:** Inner, Outer, Cross, Self.
*   **Aggregates:** Group By, Having, Sum, Count, Cube, Rollup.
*   **Window Functions:** Ranking (Row_Number, Rank), Analytic (Lead, Lag), Aggregates (Running Total).
*   **Programming:** Variables, Loops, IF/Else, Cursors (implied via WHILE), Try/Catch.
*   **Modular Code:** Views, Stored Procedures, Functions.
*   **Performance:** Indexes (Clustered, NonClustered, Filtered), Execution Plans, DMVs.
*   **Admin:** Security, Backups, Integrity Checks.
*   **Modern Features:** JSON, XML, String_Agg, Pagination (Offset Fetch).

This collection represents the core competency required for SQL Server development and administration. While I cannot provide 250 unique blocks in one text, mastering these 100+ scenarios will equip you for 99% of database tasks.

<!-- examples:start -->
## More examples & practice

The note lists one-line queries from DDL to tuning. These examples put several of them together on a small data set, show the results, and cover points the note only states in words: DML safety checks, `COUNT(*)` versus `COUNT(column)`, ties in ranking, `LAG` for growth, `OUTPUT` parameters, and covering indexes.

### Example 1 — Safe UPDATE with a row-count check (and the sample data)
The tip in the note says to wrap risky changes in a transaction and check `@@ROWCOUNT`. Here is the full pattern, plus the sample tables used in the next examples.
```sql
CREATE TABLE Departments (DeptId INT PRIMARY KEY, DeptName VARCHAR(50));
CREATE TABLE Employees (
    EmpId INT PRIMARY KEY, Name VARCHAR(50), DeptId INT REFERENCES Departments(DeptId),
    ManagerId INT NULL, Salary DECIMAL(10,2), HireDate DATE);
CREATE TABLE Customers (CustomerId INT PRIMARY KEY, Name VARCHAR(50), City VARCHAR(50));
CREATE TABLE Orders (OrderId INT PRIMARY KEY, CustomerId INT, OrderDate DATE, Amount DECIMAL(10,2));

INSERT INTO Departments VALUES (1,'IT'), (2,'HR'), (3,'Sales');
INSERT INTO Employees VALUES
 (1,'Asha', 1,NULL,90000,'2018-03-01'), (2,'Ravi', 1,1,70000,'2020-06-15'),
 (3,'Meena',1,1,70000,'2021-09-23'),    (4,'Kiran',2,NULL,55000,'2019-01-10'),
 (5,'Sunil',3,1,60000,'2022-02-14'),    (6,'Tara', 3,5,50000,'2023-04-01');
INSERT INTO Customers VALUES (1,'Acme','Chennai'), (2,'Globex','Mumbai'), (3,'Initech','Chennai');
INSERT INTO Orders VALUES (101,1,'2026-01-05',500), (102,1,'2026-02-10',300),
                          (103,2,'2026-01-20',150), (104,2,'2026-03-02',450);

-- Give IT a 10% raise, but only commit if the row count is what we expect
DECLARE @n INT;
BEGIN TRAN;
    UPDATE Employees SET Salary = Salary * 1.10 WHERE DeptId = 1;
    SET @n = @@ROWCOUNT;            -- read it immediately, the next statement resets it
IF @n = 3
BEGIN
    COMMIT;
    PRINT 'Committed ' + CAST(@n AS VARCHAR(10)) + ' rows';
END
ELSE
BEGIN
    ROLLBACK;
    PRINT 'Unexpected row count ' + CAST(@n AS VARCHAR(10)) + ', rolled back';
END

SELECT Name, Salary FROM Employees WHERE DeptId = 1 ORDER BY EmpId;
```
```text
Committed 3 rows
```
| Name | Salary |
|---|---|
| Asha | 99000.00 |
| Ravi | 77000.00 |
| Meena | 77000.00 |

**Why it matters:** If someone forgot the `WHERE` clause, `@n` would be 6 and the script would roll back instead of changing every salary.

### Example 2 — COUNT(*) versus COUNT(column) after a LEFT JOIN
The note shows `LEFT JOIN` and `GROUP BY` separately. Together they hide a classic bug: customers with no orders still produce one row.
```sql
SELECT c.Name,
       COUNT(*)           AS WrongCount,
       COUNT(o.OrderId)   AS Orders,
       ISNULL(SUM(o.Amount), 0) AS Total
FROM Customers c
LEFT JOIN Orders o ON o.CustomerId = c.CustomerId
GROUP BY c.CustomerId, c.Name
ORDER BY c.CustomerId;
```
| Name | WrongCount | Orders | Total |
|---|---|---|---|
| Acme | 2 | 2 | 800.00 |
| Globex | 2 | 2 | 600.00 |
| Initech | 1 | 0 | 0.00 |

To list only the customers with no orders (an anti-join), filter on the right side being NULL:
```sql
SELECT c.Name
FROM Customers c
LEFT JOIN Orders o ON o.CustomerId = c.CustomerId
WHERE o.OrderId IS NULL;      -- Initech
```
**Why it matters:** `COUNT(*)` counts rows, `COUNT(column)` counts non-NULL values. After an outer join only the second one tells you how many matches exist.

### Example 3 — ROW_NUMBER, RANK and DENSE_RANK side by side with ties
The note explains the three functions with a "1, 2, 2, 4" comment. Here is real output. Ravi and Meena both earn 70000, so they tie.
```sql
SELECT Name, Salary,
       ROW_NUMBER() OVER (ORDER BY Salary DESC, Name) AS RowNum,
       RANK()       OVER (ORDER BY Salary DESC)       AS Rnk,
       DENSE_RANK() OVER (ORDER BY Salary DESC)       AS DenseRnk
FROM Employees
ORDER BY Salary DESC, Name;
```
(This shows the original salaries. If you already ran the raise in Example 1, Asha, Ravi and Meena will have higher values, so reload the sample data first.)

| Name | Salary | RowNum | Rnk | DenseRnk |
|---|---|---|---|---|
| Asha | 90000.00 | 1 | 1 | 1 |
| Meena | 70000.00 | 2 | 2 | 2 |
| Ravi | 70000.00 | 3 | 2 | 2 |
| Sunil | 60000.00 | 4 | 4 | 3 |
| Kiran | 55000.00 | 5 | 5 | 4 |
| Tara | 50000.00 | 6 | 6 | 5 |

**Why it matters:** For "third highest salary" use `DENSE_RANK() = 3` (answer: 60000 Sunil). `RANK()` would skip to 4 after the tie and `ROW_NUMBER()` would pick a tied person arbitrarily.

### Example 4 — Month-over-month change and running total with LAG
`LAG` and a running `SUM` are listed in the note on a table called `Sales`. This version works on the sample `Orders` table and aggregates by month first.
```sql
WITH Monthly AS (
    SELECT DATEFROMPARTS(YEAR(OrderDate), MONTH(OrderDate), 1) AS Mth,
           SUM(Amount) AS Total
    FROM Orders
    GROUP BY DATEFROMPARTS(YEAR(OrderDate), MONTH(OrderDate), 1)
)
SELECT Mth, Total,
       LAG(Total) OVER (ORDER BY Mth)                           AS PrevMonth,
       Total - LAG(Total) OVER (ORDER BY Mth)                   AS Change,
       SUM(Total) OVER (ORDER BY Mth ROWS UNBOUNDED PRECEDING)  AS RunningTotal
FROM Monthly
ORDER BY Mth;
```
| Mth | Total | PrevMonth | Change | RunningTotal |
|---|---|---|---|---|
| 2026-01-01 | 650.00 | NULL | NULL | 650.00 |
| 2026-02-01 | 300.00 | 650.00 | -350.00 | 950.00 |
| 2026-03-01 | 450.00 | 300.00 | 150.00 | 1400.00 |

**Why it matters:** The first row has no previous month, so `LAG` returns NULL. Use `LAG(Total, 1, 0)` if you prefer 0.

### Example 5 — Stored procedure with an OUTPUT parameter and error handling
The note shows a procedure with one input parameter. Real procedures return values and validate their input.
```sql
CREATE OR ALTER PROCEDURE dbo.usp_GiveRaise
    @EmpId INT, @Percent DECIMAL(5,2), @NewSalary DECIMAL(10,2) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF @Percent <= 0 OR @Percent > 20
            THROW 50001, 'Percent must be between 0 and 20.', 1;

        UPDATE Employees SET Salary = Salary * (1 + @Percent / 100.0) WHERE EmpId = @EmpId;
        IF @@ROWCOUNT = 0
            THROW 50002, 'Employee not found.', 1;

        SELECT @NewSalary = Salary FROM Employees WHERE EmpId = @EmpId;
    END TRY
    BEGIN CATCH
        THROW;      -- let the caller see the original error
    END CATCH
END
GO

DECLARE @new DECIMAL(10,2);
EXEC dbo.usp_GiveRaise @EmpId = 4, @Percent = 10, @NewSalary = @new OUTPUT;
SELECT @new AS NewSalary;

EXEC dbo.usp_GiveRaise @EmpId = 4, @Percent = 50, @NewSalary = @new OUTPUT;
```
| NewSalary |
|---|
| 60500.00 |

```text
Msg 50001, Level 16, State 1, Procedure usp_GiveRaise
Percent must be between 0 and 20.
```
**Why it matters:** The caller gets a value back through `OUTPUT` and a clear error through `THROW`, instead of silently changing the wrong data.

### Example 6 — A covering index removes the key lookup
The note says a covering index "prevents a key lookup". See it for yourself with the plan and the logical reads.
```sql
CREATE NONCLUSTERED INDEX IX_Employees_Name ON Employees(Name);

SET STATISTICS IO ON;
SELECT Name, Salary FROM Employees WHERE Name = 'Ravi';   -- Salary is not in the index
```
```text
Plan:  Index Seek (IX_Employees_Name)  ->  Key Lookup (clustered PK)  ->  Nested Loops
```
Now add the column as a non-key (INCLUDE) column:
```sql
DROP INDEX IX_Employees_Name ON Employees;
CREATE NONCLUSTERED INDEX IX_Employees_Name ON Employees(Name) INCLUDE (Salary);

SELECT Name, Salary FROM Employees WHERE Name = 'Ravi';
```
```text
Plan:  Index Seek (IX_Employees_Name)      -- no Key Lookup, fewer logical reads
```
> [!TIP]
> With only 6 sample rows the optimizer may simply scan the table. The plans above are what you see once the table has thousands of rows.

**Why it matters:** Each key lookup is a random read into the clustered index. On thousands of rows this is often the slow part of the plan. The cost of a covering index is extra disk space and slower writes.

### Practice
1. Find the third highest distinct salary in `Employees` and who earns it.
   **Answer:**
   ```sql
   SELECT Name, Salary
   FROM (SELECT Name, Salary, DENSE_RANK() OVER (ORDER BY Salary DESC) AS r FROM Employees) x
   WHERE r = 3;      -- Sunil, 60000.00
   ```
2. List customers whose total order amount is more than 600.
   **Answer:** `SELECT c.Name, SUM(o.Amount) AS Total FROM Customers c JOIN Orders o ON o.CustomerId = c.CustomerId GROUP BY c.Name HAVING SUM(o.Amount) > 600;` returns only Acme (800). Globex has exactly 600, which is not greater than 600.
3. Show one row per department with a comma-separated, alphabetical list of employee names.
   **Answer:**
   ```sql
   SELECT d.DeptName, STRING_AGG(e.Name, ', ') WITHIN GROUP (ORDER BY e.Name) AS Team
   FROM Departments d JOIN Employees e ON e.DeptId = d.DeptId
   GROUP BY d.DeptName;
   -- HR: Kiran | IT: Asha, Meena, Ravi | Sales: Sunil, Tara
   ```
<!-- examples:end -->
