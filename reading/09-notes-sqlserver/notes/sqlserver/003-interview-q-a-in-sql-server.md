<!-- part: Interview Q&A -->
# Interview Q&A in sql server
> From your notes · Sql server · updated 22 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A twelve-section SQL Server interview Q&A, from basics and DDL/DML to indexes, transactions, security and tricky questions.

```mermaid
flowchart LR
    A["SQL Server Q and A"] --> B["Basics"]
    A --> C["DDL and DML"]
    A --> D["Queries and joins"]
    A --> E["Aggregates"]
    A --> F["Indexes and performance"]
    A --> G["Views, procs, functions"]
    A --> H["Triggers"]
    A --> I["Transactions and errors"]
    A --> J["Advanced topics"]
    A --> K["Security and admin"]
    A --> L["Tricky questions"]
```

### Key points
- **SQL vs SQL Server** - SQL is the language; SQL Server is Microsoft's RDBMS with T-SQL extensions.
- **Normalization** - removes redundancy; denormalize deliberately for read performance.
- **Primary vs foreign key** - row identity vs link to another table.
- **Joins** - INNER matches both sides; LEFT/RIGHT/FULL keep unmatched rows.
- **Indexes** - speed reads, cost writes and storage.
- **Views / procs / functions** - view is a saved query; procedure runs logic; function returns a value.
- **Triggers** - run automatically on DML, using inserted and deleted tables.
- **Transactions** - BEGIN TRAN with TRY...CATCH and ROLLBACK keeps data consistent.
- **Security** - least privilege, parameterized queries, encryption.

### Quick example
```sql
BEGIN TRY
    BEGIN TRAN;
    UPDATE Accounts SET Balance = Balance - 100 WHERE Id = 1;
    UPDATE Accounts SET Balance = Balance + 100 WHERE Id = 2;
    COMMIT;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    THROW;
END CATCH;
-- (1 row affected) (1 row affected)  -> committed; on error both are rolled back
```

> [!TIP]
> For every concept give a one-line definition, a real use case, and one trade-off. That structure fits almost any question here.
<!-- visual:end -->

## SQL Server Interview Questions and Answers

This comprehensive guide covers key SQL Server interview questions and answers, organized by topic for easy navigation. I've drawn from common industry practices and reliable sources to ensure accuracy and relevance for 2026 interviews. Questions range from beginner to advanced, with explanations and T-SQL query examples (assuming a sample database like AdventureWorks or simple schemas for illustration). Practice executing these in SQL Server Management Studio (SSMS) to verify.

### 1. Basics and Fundamentals
These cover core concepts, SQL vs. SQL Server, and basic syntax.

**Q1: What is SQL Server, and how does it differ from SQL?**  
A: SQL (Structured Query Language) is a standard language for managing relational databases. SQL Server is Microsoft's RDBMS that implements SQL with extensions like T-SQL (Transact-SQL) for procedural programming, error handling, and more. SQL is declarative; SQL Server adds features like stored procedures and triggers.  
Example: Basic SELECT query in T-SQL:  
```sql
SELECT * FROM Employees WHERE Salary > 50000;
```

**Q2: What are the different editions of SQL Server?**  
A: Editions include Express (free, limited), Standard (basic enterprise features), Enterprise (advanced like Always On, data compression), and Developer (full-featured for dev/testing). Differences: Enterprise supports unlimited cores, advanced security; Express limits to 10GB DB size.

**Q3: Explain normalization and denormalization.**  
A: Normalization reduces data redundancy by organizing into tables (1NF-5NF). Denormalization adds redundancy for performance (e.g., in data warehouses).  
Example: Normalize by splitting:  
```sql
-- Before: One table with repeated data
CREATE TABLE Orders (OrderID int, CustomerName varchar(50), Address varchar(100));
-- After: Normalized
CREATE TABLE Customers (CustomerID int PRIMARY KEY, Name varchar(50), Address varchar(100));
CREATE TABLE Orders (OrderID int PRIMARY KEY, CustomerID int FOREIGN KEY REFERENCES Customers(CustomerID));
```

**Q4: What is a primary key vs. foreign key?**  
A: Primary key uniquely identifies rows in a table (e.g., ID). Foreign key links to a primary key in another table for referential integrity.  
Example:  
```sql
CREATE TABLE Departments (DeptID int PRIMARY KEY, DeptName varchar(50));
CREATE TABLE Employees (EmpID int PRIMARY KEY, DeptID int FOREIGN KEY REFERENCES Departments(DeptID));
```

**Q5: What are ACID properties?**  
A: Atomicity (all or nothing), Consistency (valid state), Isolation (concurrent transactions independent), Durability (committed changes persist).

### 2. Data Definition Language (DDL)
Focus on creating/modifying database objects.

**Q6: How do you create a table with constraints?**  
A: Use CREATE TABLE with constraints like NOT NULL, UNIQUE.  
Example:  
```sql
CREATE TABLE Products (
    ProductID int PRIMARY KEY IDENTITY(1,1),
    Name varchar(100) NOT NULL UNIQUE,
    Price decimal(10,2) CHECK (Price > 0)
);
```

**Q7: What is ALTER TABLE used for?**  
A: Modifies table structure (add/drop columns, change types).  
Example:  
```sql
ALTER TABLE Products ADD Category varchar(50) DEFAULT 'General';
ALTER TABLE Products ALTER COLUMN Price money;
```

**Q8: Explain DROP vs. TRUNCATE vs. DELETE.**  
A: DROP removes table structure; TRUNCATE removes all data (fast, no logging); DELETE removes rows (logged, can filter).  
Example:  
```sql
TRUNCATE TABLE TempLogs;  -- Fast empty
DELETE FROM Logs WHERE LogDate < '2026-01-01';  -- Filtered
DROP TABLE ObsoleteTable;
```

### 3. Data Manipulation Language (DML)
Inserting, updating, deleting data.

**Q9: How do you insert multiple rows?**  
A: Use INSERT INTO with VALUES or SELECT.  
Example:  
```sql
INSERT INTO Employees (Name, Salary) VALUES ('Alice', 60000), ('Bob', 70000);
INSERT INTO Archive SELECT * FROM OldEmployees WHERE HireDate < '2020-01-01';
```

**Q10: What is MERGE statement?**  
A: Upserts data (insert/update/delete based on match).  
Example:  
```sql
MERGE INTO TargetTable AS T
USING SourceTable AS S ON T.ID = S.ID
WHEN MATCHED THEN UPDATE SET T.Name = S.Name
WHEN NOT MATCHED THEN INSERT (ID, Name) VALUES (S.ID, S.Name);
```

**Q11: How to update with JOIN?**  
A: Use UPDATE with FROM and JOIN.  
Example:  
```sql
UPDATE e
SET e.Salary = e.Salary * 1.1
FROM Employees e
INNER JOIN Departments d ON e.DeptID = d.DeptID
WHERE d.DeptName = 'IT';
```

### 4. Queries and Joins
Core retrieval operations.

**Q12: Explain different JOIN types.**  
A: INNER (matching rows), LEFT (all left + matching right), RIGHT (all right + matching left), FULL (all from both), CROSS (Cartesian product).  
Example:  
```sql
SELECT c.Name, o.OrderDate
FROM Customers c
LEFT JOIN Orders o ON c.ID = o.CustomerID;
```

**Q13: What is a subquery?**  
A: Query nested inside another.  
Example: Scalar subquery:  
```sql
SELECT Name, Salary FROM Employees
WHERE Salary > (SELECT AVG(Salary) FROM Employees);
```

**Q14: Correlated vs. non-correlated subquery?**  
A: Correlated references outer query (executes per row); non-correlated runs once.  
Example: Correlated:  
```sql
SELECT Name FROM Employees e
WHERE Salary > (SELECT AVG(Salary) FROM Employees WHERE DeptID = e.DeptID);
```

**Q15: How to use EXISTS?**  
A: Checks for existence in subquery.  
Example:  
```sql
SELECT Name FROM Customers c
WHERE EXISTS (SELECT 1 FROM Orders o WHERE o.CustomerID = c.ID);
```

### 5. Aggregate and Grouping
Summarizing data.

**Q16: What is GROUP BY and HAVING?**  
A: GROUP BY aggregates rows; HAVING filters groups.  
Example:  
```sql
SELECT Department, COUNT(*) AS EmpCount, AVG(Salary) AS AvgSalary
FROM Employees
GROUP BY Department
HAVING COUNT(*) > 5;
```

**Q17: Explain window functions.**  
A: Compute over a partition without grouping.  
Example:  
```sql
SELECT Name, Salary, ROW_NUMBER() OVER (PARTITION BY Department ORDER BY Salary DESC) AS Rank
FROM Employees;
```

**Q18: RANK vs. DENSE_RANK vs. ROW_NUMBER?**  
A: ROW_NUMBER assigns unique numbers; RANK skips ties; DENSE_RANK doesn't skip.  
Example:  
```sql
SELECT Name, Salary,
ROW_NUMBER() OVER (ORDER BY Salary DESC) AS RowNum,
RANK() OVER (ORDER BY Salary DESC) AS Rank,
DENSE_RANK() OVER (ORDER BY Salary DESC) AS DenseRank
FROM Employees;
-- For salaries 100k, 100k, 90k: RowNum 1,2,3; Rank 1,1,3; DenseRank 1,1,2
```

### 6. Indexes and Performance
Optimizing queries.

**Q19: What are clustered vs. non-clustered indexes?**  
A: Clustered sorts/stores data rows (one per table); non-clustered is separate structure with pointers.  
Example:  
```sql
CREATE CLUSTERED INDEX IX_Employees_ID ON Employees(EmpID);
CREATE NONCLUSTERED INDEX IX_Employees_Name ON Employees(Name);
```

**Q20: How to view execution plan?**  
A: In SSMS, enable "Include Actual Execution Plan" (Ctrl+M). It shows query cost, index usage.

**Q21: What is covering index?**  
A: Non-clustered index including all query columns (avoids table lookup).  
Example:  
```sql
CREATE NONCLUSTERED INDEX IX_Covering ON Orders(OrderDate, CustomerID) INCLUDE (TotalAmount);
```

**Q22: Explain query optimization techniques.**  
A: Use indexes, avoid SELECT *, use sargable conditions, update statistics, avoid functions on columns.  
Example: Sargable:  
```sql
WHERE OrderDate >= '2026-01-01';  -- Good
WHERE YEAR(OrderDate) = 2026;  -- Bad (non-sargable)
```

### 7. Views, Stored Procedures, Functions
Database objects.

**Q23: What is a view?**  
A: Virtual table from a query; simplifies access, hides complexity.  
Example:  
```sql
CREATE VIEW ActiveEmployees AS
SELECT * FROM Employees WHERE Status = 'Active';
SELECT * FROM ActiveEmployees;
```

**Q24: Create a stored procedure with parameters.**  
A: Encapsulates logic; reusable.  
Example:  
```sql
CREATE PROCEDURE GetEmployeesByDept @DeptID int
AS
SELECT * FROM Employees WHERE DeptID = @DeptID;
EXEC GetEmployeesByDept @DeptID = 1;
```

**Q25: Scalar vs. table-valued function?**  
A: Scalar returns single value; table-valued returns table.  
Example: Scalar:  
```sql
CREATE FUNCTION GetTax(@Amount money) RETURNS money
AS BEGIN RETURN @Amount * 0.1; END;
SELECT dbo.GetTax(1000);  -- 100
```
Table-valued:  
```sql
CREATE FUNCTION GetDeptEmployees(@DeptID int) RETURNS TABLE
AS RETURN (SELECT * FROM Employees WHERE DeptID = @DeptID);
SELECT * FROM dbo.GetDeptEmployees(1);
```

### 8. Triggers
Event-based actions.

**Q26: What is a trigger? Types?**  
A: Code executing on events (INSERT/UPDATE/DELETE). AFTER (post-event), INSTEAD OF (replaces event).  
Example: AFTER trigger:  
```sql
CREATE TRIGGER trg_AuditInsert ON Employees
AFTER INSERT
AS
INSERT INTO AuditLog (Action, Date) VALUES ('Insert', GETDATE());
```

**Q27: How to access inserted/deleted rows in triggers?**  
A: Use virtual tables 'inserted' and 'deleted'.  
Example:  
```sql
CREATE TRIGGER trg_UpdateAudit ON Products
AFTER UPDATE
AS
INSERT INTO Audit (OldPrice, NewPrice)
SELECT d.Price, i.Price FROM deleted d INNER JOIN inserted i ON d.ID = i.ID;
```

### 9. Transactions and Error Handling
Managing consistency.

**Q28: Explain transaction isolation levels.**  
A: READ UNCOMMITTED (dirty reads), READ COMMITTED (default), REPEATABLE READ, SERIALIZABLE (strictest, locks ranges), SNAPSHOT (versioning).  
Example:  
```sql
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
BEGIN TRANSACTION;
-- Queries here
COMMIT;
```

**Q29: What is TRY-CATCH?**  
A: Handles errors gracefully.  
Example:  
```sql
BEGIN TRY
    BEGIN TRANSACTION;
    INSERT INTO Employees (Name) VALUES ('Test');
    -- Error: Divide by zero
    SELECT 1/0;
    COMMIT;
END TRY
BEGIN CATCH
    ROLLBACK;
    SELECT ERROR_MESSAGE();
END CATCH;
```

**Q30: What is @@TRANCOUNT?**  
A: Returns nested transaction count. Useful for error handling.

### 10. Advanced Topics
CTEs, PIVOT, JSON, etc.

**Q31: What is a CTE?**  
A: Common Table Expression; temporary result for complex queries.  
Example: Recursive CTE for hierarchy:  
```sql
WITH EmpHierarchy AS (
    SELECT EmpID, Name, ManagerID, 1 AS Level FROM Employees WHERE ManagerID IS NULL
    UNION ALL
    SELECT e.EmpID, e.Name, e.ManagerID, h.Level + 1 FROM Employees e INNER JOIN EmpHierarchy h ON e.ManagerID = h.EmpID
)
SELECT * FROM EmpHierarchy;
```

**Q32: Explain PIVOT and UNPIVOT.**  
A: PIVOT rotates rows to columns; UNPIVOT does opposite.  
Example: PIVOT:  
```sql
SELECT * FROM (
    SELECT Year, Month, Sales FROM MonthlySales
) AS src
PIVOT (SUM(Sales) FOR Month IN ([Jan], [Feb])) AS pvt;
```

**Q33: How to work with JSON in SQL Server?**  
A: Use JSON functions (2016+).  
Example:  
```sql
SELECT JSON_VALUE('{"name":"Grok","builtBy":"xAI"}', '$.builtBy');  -- xAI
SELECT * FROM OPENJSON('[{"id":1,"name":"Alice"}]') WITH (id int, name varchar(50));
```

**Q34: What is temporal table?**  
A: System-versioned tables track history.  
Example:  
```sql
CREATE TABLE EmployeesTemporal (
    EmpID int PRIMARY KEY,
    Name varchar(50),
    SysStartTime datetime2 GENERATED ALWAYS AS ROW START,
    SysEndTime datetime2 GENERATED ALWAYS AS ROW END,
    PERIOD FOR SYSTEM_TIME (SysStartTime, SysEndTime)
) WITH (SYSTEM_VERSIONING = ON (HISTORY_TABLE = dbo.EmployeesHistory));
```

### 11. Security and Administration
Logins, permissions, backups.

**Q35: Difference between login and user?**  
A: Login is server-level (authentication); user is database-level (authorization).  
Example:  
```sql
CREATE LOGIN AppLogin WITH PASSWORD = 'StrongPass';
USE MyDB;
CREATE USER AppUser FOR LOGIN AppLogin;
GRANT SELECT ON Employees TO AppUser;
```

**Q36: What are roles?**  
A: Groups of permissions (e.g., db_owner, db_datareader).  
Example:  
```sql
CREATE ROLE AnalystRole;
GRANT SELECT ON SCHEMA::dbo TO AnalystRole;
ALTER ROLE AnalystRole ADD MEMBER AppUser;
```

**Q37: How to backup and restore a database?**  
A: Use BACKUP/RESTORE commands.  
Example: Full backup:  
```sql
BACKUP DATABASE AdventureWorks TO DISK = 'C:\Backup\AW.bak';
RESTORE DATABASE TestDB FROM DISK = 'C:\Backup\AW.bak' WITH REPLACE;
```

**Q38: Explain database recovery models.**  
A: Simple (no log backups), Full (full recovery), Bulk-logged (minimal logging for bulk ops).

**Q39: What is Always On Availability Groups?**  
A: High-availability feature for failover clustering without shared storage.

### 12. Miscellaneous and Tricky Questions
Edge cases and best practices.

**Q40: How to find duplicate rows?**  
A: Use GROUP BY or ROW_NUMBER.  
Example:  
```sql
SELECT Name, COUNT(*) FROM Employees GROUP BY Name HAVING COUNT(*) > 1;
-- Or delete duplicates:
WITH DupCTE AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY Name ORDER BY EmpID) AS rn FROM Employees
)
DELETE FROM DupCTE WHERE rn > 1;
```

**Q41: Second highest salary?**  
A: Use DENSE_RANK or subquery.  
Example:  
```sql
SELECT MAX(Salary) FROM Employees WHERE Salary < (SELECT MAX(Salary) FROM Employees);
-- Or:
SELECT Salary FROM (
    SELECT Salary, DENSE_RANK() OVER (ORDER BY Salary DESC) AS rnk FROM Employees
) AS sub WHERE rnk = 2;
```

**Q42: What is deadlock? How to prevent?**  
A: When transactions wait cyclically. Prevent: Access objects in same order, minimize lock time, use NOLOCK hint cautiously. Monitor with sys.dm_os_waiting_tasks.

**Q43: Explain NOLOCK hint.**  
A: Allows dirty reads (uncommitted data). Use for reporting to avoid blocking.  
Example:  
```sql
SELECT * FROM Orders WITH (NOLOCK);
```

**Q44: How to pivot dynamic columns?**  
A: Use dynamic SQL for unknown pivots.  
Example: (Simplified)  
```sql
DECLARE @cols nvarchar(max) = STUFF((SELECT ',' + QUOTENAME(Month) FROM Months FOR XML PATH('')),1,1,'');
EXEC ('SELECT * FROM Sales PIVOT (SUM(Amount) FOR Month IN (' + @cols + ')) AS pvt');
```

**Q45: What is the difference between UNION and UNION ALL?**  
A: UNION removes duplicates; UNION ALL keeps them.  
Example:  
```sql
SELECT Name FROM Managers UNION ALL SELECT Name FROM Employees;  -- May have duplicates
```

This covers major SQL Server topics with 45+ questions. For more depth on a specific area (e.g., SSIS/SSRS, Azure SQL), review the sources or practice on LeetCode/HackerRank. Good luck with your interview!
