<!-- part: Complete guides -->
# SQL server full details (Claude)
> From your notes · Claude · updated 27 Jul 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A one-stop SQL Server reference: command categories, keys, constraints, joins, indexes, programmability, transactions and window functions. Know which tool fits which problem.

```mermaid
flowchart LR
    A["SQL Server guide"] --> B["Command types"]
    A --> C["Design"]
    A --> D["Querying"]
    A --> E["Programmability"]
    A --> F["Reliability"]
    B --> B1["DDL DML DCL TCL"]
    C --> C1["Keys and constraints"]
    C --> C2["Normalization"]
    D --> D1["Joins and subqueries"]
    D --> D2["CTE and window functions"]
    D --> D3["Indexes"]
    E --> E1["Views"]
    E --> E2["Procedures and functions"]
    E --> E3["Triggers"]
    F --> F1["Transactions and ACID"]
    F --> F2["Isolation levels"]
```

### Key points
- **DDL / DML / DCL / TCL** - define structure, change data, grant access, control transactions.
- **TRUNCATE vs DELETE** - TRUNCATE deallocates pages, resets identity, fires no triggers; DELETE logs each row.
- **Primary key** - unique and not null, one per table; a unique key allows one NULL.
- **Foreign key** - enforces referential integrity; actions are CASCADE, SET NULL, NO ACTION.
- **Clustered index** - the table is the index, one per table; non-clustered adds a separate lookup structure.
- **WHERE vs HAVING** - WHERE filters rows before grouping, HAVING filters groups after.
- **Procedure vs function** - procedures can change data and return many results; functions return a value or table and compose in queries.
- **ACID** - atomic, consistent, isolated, durable; isolation levels trade consistency for concurrency.
- **ROW_NUMBER / RANK / DENSE_RANK** - unique numbers, gaps after ties, no gaps after ties.
- **CTE vs temp table** - a CTE is a named query for one statement; a temp table is materialized and indexable.

### Quick example
```sql
-- Top earner per department with a window function
WITH r AS (
  SELECT Name, DeptId, Salary,
         DENSE_RANK() OVER (PARTITION BY DeptId ORDER BY Salary DESC) AS rk
  FROM Employees
)
SELECT Name, DeptId, Salary FROM r WHERE rk = 1;
-- Name  DeptId  Salary
-- Asha  1       90000
-- Ravi  2       85000
```

> [!TIP]
> Interviewers love "DELETE vs TRUNCATE vs DROP" and "clustered vs non-clustered". Answer with rollback, triggers, identity and locking behavior, not just definitions.
<!-- visual:end -->

## Complete SQL Server Guide — All Topics, Keys & Sample Queries

---

# 1. SQL Command Categories

| Category | Full Form | Purpose | Commands |
|---|---|---|---|
| DDL | Data Definition Language | Defines structure | CREATE, ALTER, DROP, TRUNCATE |
| DML | Data Manipulation Language | Manipulates data | SELECT, INSERT, UPDATE, DELETE |
| DCL | Data Control Language | Controls access/permissions | GRANT, REVOKE |
| TCL | Transaction Control Language | Manages transactions | COMMIT, ROLLBACK, SAVEPOINT |

```sql
-- DDL
CREATE TABLE Employees (Id INT PRIMARY KEY, Name VARCHAR(100));
ALTER TABLE Employees ADD Salary DECIMAL(10,2);
DROP TABLE Employees;
TRUNCATE TABLE Employees;  -- removes all rows, resets identity, can't be rolled back easily (unless in transaction)

-- DML
INSERT INTO Employees (Id, Name, Salary) VALUES (1, 'Raj', 50000);
UPDATE Employees SET Salary = 60000 WHERE Id = 1;
DELETE FROM Employees WHERE Id = 1;
SELECT * FROM Employees;

-- DCL
GRANT SELECT, INSERT ON Employees TO SomeUser;
REVOKE INSERT ON Employees FROM SomeUser;

-- TCL
BEGIN TRANSACTION;
UPDATE Employees SET Salary = Salary + 1000;
SAVEPOINT BeforeDelete;
DELETE FROM Employees WHERE Salary < 30000;
ROLLBACK TO BeforeDelete;
COMMIT;
```

### DELETE vs TRUNCATE vs DROP

| Aspect | DELETE | TRUNCATE | DROP |
|---|---|---|---|
| Type | DML | DDL | DDL |
| Removes | Rows (with WHERE optional) | All rows | Entire table structure |
| Rollback | Yes (if in transaction) | Limited/Yes in SQL Server (within transaction) | Yes (within transaction) |
| Triggers fired | Yes | No | No |
| Identity reset | No | Yes | N/A (table gone) |
| Speed | Slower (logs each row) | Faster (deallocates pages) | Instant |

---

# 2. Keys in SQL Server (Complete Coverage)

## 2.1 Primary Key
Uniquely identifies each row; cannot be NULL, only one per table (but can be composite).

```sql
CREATE TABLE Employees (
    Id INT PRIMARY KEY,
    Name VARCHAR(100)
);
```

## 2.2 Composite Key
A primary key made of multiple columns together.

```sql
CREATE TABLE OrderDetails (
    OrderId INT,
    ProductId INT,
    Quantity INT,
    PRIMARY KEY (OrderId, ProductId)
);
```

## 2.3 Foreign Key
Enforces referential integrity — links a column to a primary key in another table.

```sql
CREATE TABLE Orders (
    OrderId INT PRIMARY KEY,
    CustomerId INT,
    FOREIGN KEY (CustomerId) REFERENCES Customers(Id)
);
```

## 2.4 Unique Key
Ensures all values in a column are distinct — unlike Primary Key, allows ONE NULL value, and a table can have multiple unique keys.

```sql
CREATE TABLE Employees (
    Id INT PRIMARY KEY,
    Email VARCHAR(100) UNIQUE
);
```

### Primary Key vs Unique Key

| Aspect | Primary Key | Unique Key |
|---|---|---|
| NULL allowed | No | Yes (one NULL) |
| Count per table | Only one | Multiple allowed |
| Clustered index by default | Yes (usually) | No (Non-clustered by default) |

## 2.5 Candidate Key
Any column (or combination) that COULD qualify as a primary key (unique + not null). A table can have multiple candidate keys; one is chosen as the Primary Key.

## 2.6 Alternate Key
Candidate keys that were NOT chosen as the Primary Key.

## 2.7 Super Key
Any set of columns that can uniquely identify a row — includes candidate keys plus extra unnecessary columns.

**Relationship:** Super Key ⊇ Candidate Key ⊇ Primary Key (Primary Key is one candidate key chosen from all candidates).

## 2.8 Surrogate Key
An artificial key (usually auto-incremented) with no business meaning, used only for internal identification.

```sql
Id INT IDENTITY(1,1) PRIMARY KEY  -- surrogate key
```

## 2.9 Natural Key
A key derived from actual business/domain data (e.g., Email, SSN, Aadhaar number) that has real-world meaning.

### Surrogate vs Natural Key

| Aspect | Surrogate Key | Natural Key |
|---|---|---|
| Meaning | No business meaning | Has real-world meaning |
| Stability | Never changes | Can change (e.g., email updates) |
| Performance | Usually smaller/faster (int) | Can be large (varchar) |

## 2.10 Foreign Key Actions: CASCADE, SET NULL, NO ACTION

```sql
CREATE TABLE Orders (
    OrderId INT PRIMARY KEY,
    CustomerId INT,
    FOREIGN KEY (CustomerId) REFERENCES Customers(Id)
        ON DELETE CASCADE       -- deletes child rows when parent deleted
        ON UPDATE CASCADE       -- updates child rows when parent key updated
);
```

| Action | Behavior on parent delete/update |
|---|---|
| CASCADE | Automatically deletes/updates matching child rows |
| SET NULL | Sets foreign key column to NULL in child rows |
| NO ACTION / RESTRICT | Prevents the delete/update if child rows exist (default) |

---

# 3. Constraints

| Constraint | Purpose |
|---|---|
| PRIMARY KEY | Unique + Not Null identifier |
| FOREIGN KEY | Enforces relationship between tables |
| UNIQUE | Ensures distinct values |
| NOT NULL | Column cannot be empty |
| CHECK | Validates value against a condition |
| DEFAULT | Provides a default value if none specified |

```sql
CREATE TABLE Employees (
    Id INT PRIMARY KEY,
    Age INT CHECK (Age >= 18),
    Status VARCHAR(20) DEFAULT 'Active',
    Email VARCHAR(100) NOT NULL UNIQUE
);
```

---

# 4. Joins (Complete Coverage)

```sql
-- INNER JOIN - only matching rows in both tables
SELECT e.Name, d.DeptName
FROM Employees e
INNER JOIN Departments d ON e.DeptId = d.Id;

-- LEFT JOIN - all from left table + matches from right (NULL if no match)
SELECT e.Name, d.DeptName
FROM Employees e
LEFT JOIN Departments d ON e.DeptId = d.Id;

-- RIGHT JOIN - all from right table + matches from left
SELECT e.Name, d.DeptName
FROM Employees e
RIGHT JOIN Departments d ON e.DeptId = d.Id;

-- FULL OUTER JOIN - all rows from both, NULL where no match
SELECT e.Name, d.DeptName
FROM Employees e
FULL OUTER JOIN Departments d ON e.DeptId = d.Id;

-- CROSS JOIN - Cartesian product (every row combined with every row)
SELECT e.Name, d.DeptName
FROM Employees e
CROSS JOIN Departments d;

-- SELF JOIN - table joined with itself (e.g., employee-manager hierarchy)
SELECT emp.Name AS Employee, mgr.Name AS Manager
FROM Employees emp
LEFT JOIN Employees mgr ON emp.ManagerId = mgr.Id;
```

| Join Type | Result |
|---|---|
| INNER JOIN | Only matching records |
| LEFT JOIN | All left + matched right (else NULL) |
| RIGHT JOIN | All right + matched left (else NULL) |
| FULL OUTER JOIN | All records from both sides |
| CROSS JOIN | Every combination (Cartesian product) |
| SELF JOIN | Table joined to itself |

---

# 5. Subqueries

```sql
-- Simple subquery
SELECT Name FROM Employees
WHERE Salary > (SELECT AVG(Salary) FROM Employees);

-- Correlated subquery - depends on outer query's row
SELECT Name, Salary FROM Employees e1
WHERE Salary > (SELECT AVG(Salary) FROM Employees e2 WHERE e2.DeptId = e1.DeptId);

-- Subquery with IN
SELECT Name FROM Employees
WHERE DeptId IN (SELECT Id FROM Departments WHERE Location = 'Chennai');

-- EXISTS - checks if subquery returns any rows (often more efficient than IN for large sets)
SELECT Name FROM Employees e
WHERE EXISTS (SELECT 1 FROM Orders o WHERE o.EmployeeId = e.Id);
```

### Subquery vs Join vs EXISTS

| Aspect | Subquery | Join | EXISTS |
|---|---|---|---|
| Performance | Can be slower (especially correlated) | Usually faster for large datasets | Efficient — stops at first match |
| Readability | Good for simple filters | Better for combining columns from multiple tables | Best for "does X exist" checks |

---

# 6. Aggregate Functions & GROUP BY / HAVING

```sql
SELECT DeptId, COUNT(*) AS EmpCount, AVG(Salary) AS AvgSalary
FROM Employees
GROUP BY DeptId
HAVING COUNT(*) > 5
ORDER BY AvgSalary DESC;
```

### WHERE vs HAVING

| Aspect | WHERE | HAVING |
|---|---|---|
| Filters | Individual rows (before grouping) | Groups (after GROUP BY aggregation) |
| Can use aggregate functions | No | Yes |
| Execution order | Before GROUP BY | After GROUP BY |

---

# 7. Views

```sql
CREATE VIEW HighEarners AS
SELECT Name, Salary, DeptId
FROM Employees
WHERE Salary > 50000;

SELECT * FROM HighEarners;  -- query it like a table
```

- Views don't store data (except Indexed/Materialized Views).
- Useful for simplifying complex queries, security (restrict column access), and reusability.

```sql
-- Indexed (materialized) view - physically stores data, improves performance for heavy read queries
CREATE VIEW SalesSummary WITH SCHEMABINDING AS
SELECT ProductId, SUM(Amount) AS TotalSales
FROM Sales
GROUP BY ProductId;

CREATE UNIQUE CLUSTERED INDEX IX_SalesSummary ON SalesSummary(ProductId);
```

---

# 8. Indexes

| Type | Description |
|---|---|
| Clustered Index | Sorts and stores actual data rows in table order; only ONE per table (usually on Primary Key) |
| Non-Clustered Index | Separate structure with pointers back to actual data; multiple allowed per table |
| Unique Index | Ensures indexed column(s) have no duplicates |
| Composite Index | Index on multiple columns together |
| Full-Text Index | Enables fast text searching within large text columns |

```sql
CREATE CLUSTERED INDEX IX_Employees_Id ON Employees(Id);
CREATE NONCLUSTERED INDEX IX_Employees_Name ON Employees(Name);
CREATE UNIQUE INDEX IX_Employees_Email ON Employees(Email);
CREATE INDEX IX_Employees_Dept_Salary ON Employees(DeptId, Salary);  -- composite
```

### Clustered vs Non-Clustered Index

| Aspect | Clustered | Non-Clustered |
|---|---|---|
| Data storage | Physically reorders table data | Separate structure, points to data via row locator |
| Count per table | Only 1 | Multiple (up to 999 in SQL Server) |
| Speed | Faster for range queries | Faster for specific lookups matching index columns |

**When to use indexes:** Columns frequently used in WHERE, JOIN, ORDER BY. Avoid over-indexing — it slows down INSERT/UPDATE/DELETE since indexes must also be updated.

---

# 9. Stored Procedures vs Functions

```sql
-- Stored Procedure
CREATE PROCEDURE GetEmployeesByDept
    @DeptId INT
AS
BEGIN
    SELECT * FROM Employees WHERE DeptId = @DeptId;
END;

EXEC GetEmployeesByDept @DeptId = 2;

-- Scalar Function
CREATE FUNCTION GetEmployeeCount(@DeptId INT)
RETURNS INT
AS
BEGIN
    DECLARE @Count INT;
    SELECT @Count = COUNT(*) FROM Employees WHERE DeptId = @DeptId;
    RETURN @Count;
END;

SELECT dbo.GetEmployeeCount(2);

-- Table-Valued Function
CREATE FUNCTION GetEmployeesByDeptTVF(@DeptId INT)
RETURNS TABLE
AS
RETURN (SELECT * FROM Employees WHERE DeptId = @DeptId);

SELECT * FROM dbo.GetEmployeesByDeptTVF(2);
```

### Stored Procedure vs Function

| Aspect | Stored Procedure | Function |
|---|---|---|
| Return value | Optional, can return multiple result sets | Must return a single value or table |
| Can use in SELECT | No | Yes (scalar/table-valued) |
| DML allowed (INSERT/UPDATE/DELETE) | Yes | No (mostly restricted) |
| Transaction control | Can use TRY/CATCH, transactions | Cannot |
| Call syntax | EXEC ProcName | SELECT dbo.FunctionName() |

---

# 10. Triggers

```sql
CREATE TRIGGER trg_AfterInsert_Employees
ON Employees
AFTER INSERT
AS
BEGIN
    INSERT INTO AuditLog (Message, CreatedDate)
    SELECT 'New employee added: ' + Name, GETDATE()
    FROM INSERTED;
END;
```

| Trigger Type | Fires |
|---|---|
| AFTER (or FOR) | After the DML operation completes |
| INSTEAD OF | Replaces the DML operation entirely (often used on views) |

- **INSERTED** and **DELETED** are special virtual tables available inside triggers to access affected rows.

---

# 11. Transactions & ACID Properties

| Property | Meaning |
|---|---|
| Atomicity | All operations in a transaction succeed, or none do |
| Consistency | Database moves from one valid state to another |
| Isolation | Concurrent transactions don't interfere with each other |
| Durability | Once committed, changes persist even after a crash |

```sql
BEGIN TRANSACTION;

UPDATE Accounts SET Balance = Balance - 500 WHERE Id = 1;
UPDATE Accounts SET Balance = Balance + 500 WHERE Id = 2;

IF @@ERROR <> 0
    ROLLBACK;
ELSE
    COMMIT;
```

## 11.1 Isolation Levels

| Level | Dirty Read | Non-Repeatable Read | Phantom Read |
|---|---|---|---|
| Read Uncommitted | Possible | Possible | Possible |
| Read Committed (default) | Prevented | Possible | Possible |
| Repeatable Read | Prevented | Prevented | Possible |
| Serializable | Prevented | Prevented | Prevented |
| Snapshot | Prevented | Prevented | Prevented |

```sql
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
```

- **Dirty Read**: Reading uncommitted data from another transaction.
- **Non-Repeatable Read**: Same row gives different values within the same transaction (because another transaction updated it).
- **Phantom Read**: A query re-run within the same transaction returns new rows added by another transaction.

---

# 12. Normalization & Denormalization

| Normal Form | Rule |
|---|---|
| 1NF | Atomic columns, no repeating groups |
| 2NF | 1NF + no partial dependency (non-key columns depend on ENTIRE composite key) |
| 3NF | 2NF + no transitive dependency (non-key columns depend only on the key, not on other non-key columns) |
| BCNF | Stronger version of 3NF, every determinant is a candidate key |

**Denormalization**: Intentionally introducing redundancy (e.g., storing a calculated total) to improve read performance, at the cost of extra storage and update complexity.

---

# 13. Common Table Expressions (CTE)

```sql
WITH DeptSalary AS (
    SELECT DeptId, SUM(Salary) AS TotalSalary
    FROM Employees
    GROUP BY DeptId
)
SELECT d.DeptName, ds.TotalSalary
FROM Departments d
JOIN DeptSalary ds ON d.Id = ds.DeptId;

-- Recursive CTE - e.g., organizational hierarchy
WITH OrgChart AS (
    SELECT Id, Name, ManagerId, 0 AS Level
    FROM Employees
    WHERE ManagerId IS NULL          -- anchor member (top of hierarchy)

    UNION ALL

    SELECT e.Id, e.Name, e.ManagerId, oc.Level + 1
    FROM Employees e
    INNER JOIN OrgChart oc ON e.ManagerId = oc.Id   -- recursive member
)
SELECT * FROM OrgChart ORDER BY Level;
```

### CTE vs Subquery vs Temp Table

| Aspect | CTE | Subquery | Temp Table |
|---|---|---|---|
| Reusable in same query | Yes (can reference multiple times) | No (repeated inline) | Yes, across multiple statements/batches |
| Persisted | No (exists only during query execution) | No | Yes, until session ends or dropped |
| Recursive support | Yes | No | No (needs loop/CTE) |
| Readability | High (named, at top of query) | Lower for complex nested logic | Good for staged, multi-step processing |

---

# 14. Temp Tables vs Table Variables

```sql
-- Local Temp Table (visible only in current session)
CREATE TABLE #TempEmployees (Id INT, Name VARCHAR(100));
INSERT INTO #TempEmployees VALUES (1, 'Raj');

-- Global Temp Table (visible to all sessions until last session using it closes)
CREATE TABLE ##GlobalTemp (Id INT);

-- Table Variable
DECLARE @TempTable TABLE (Id INT, Name VARCHAR(100));
INSERT INTO @TempTable VALUES (1, 'Raj');
```

| Aspect | #TempTable | ##GlobalTempTable | Table Variable (@) |
|---|---|---|---|
| Scope | Current session | All sessions | Current batch/procedure |
| Stored in | tempdb | tempdb | tempdb (mostly, memory for small sets) |
| Indexes | Can add explicit indexes | Can add explicit indexes | Limited (only via PK/UNIQUE constraints) |
| Transaction logging | More heavily logged | More heavily logged | Less logging, generally faster for small data |
| Statistics | Yes (better query plans for large data) | Yes | No (can cause bad plans for large data) |

---

# 15. Window Functions

```sql
-- ROW_NUMBER - unique sequential number per partition
SELECT Name, DeptId, Salary,
       ROW_NUMBER() OVER (PARTITION BY DeptId ORDER BY Salary DESC) AS RowNum
FROM Employees;

-- RANK and DENSE_RANK
SELECT Name, Salary,
       RANK() OVER (ORDER BY Salary DESC) AS Rnk,
       DENSE_RANK() OVER (ORDER BY Salary DESC) AS DenseRnk
FROM Employees;

-- NTILE - divides rows into N groups
SELECT Name, Salary, NTILE(4) OVER (ORDER BY Salary DESC) AS Quartile
FROM Employees;

-- LAG and LEAD - access previous/next row's value
SELECT Name, Salary,
       LAG(Salary, 1) OVER (ORDER BY Salary) AS PreviousSalary,
       LEAD(Salary, 1) OVER (ORDER BY Salary) AS NextSalary
FROM Employees;

-- Running total
SELECT Name, Salary,
       SUM(Salary) OVER (ORDER BY Id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS RunningTotal
FROM Employees;
```

### RANK vs DENSE_RANK vs ROW_NUMBER

| Function | Behavior on ties | Gaps after tie |
|---|---|---|
| ROW_NUMBER() | Always unique, no ties considered | N/A |
| RANK() | Same rank for ties | Yes, skips numbers (1,1,3) |
| DENSE_RANK() | Same rank for ties | No gap (1,1,2) |

---

# 16. Pagination

```sql
-- OFFSET-FETCH (SQL Server 2012+)
SELECT * FROM Employees
ORDER BY Id
OFFSET 10 ROWS FETCH NEXT 10 ROWS ONLY;   -- page 2, 10 per page
```

---

# 17. String, Date & Conversion Functions

```sql
SELECT UPPER(Name), LOWER(Name), LEN(Name), LTRIM(RTRIM(Name)) FROM Employees;
SELECT SUBSTRING(Name, 1, 3) FROM Employees;
SELECT CONCAT(FirstName, ' ', LastName) AS FullName FROM Employees;
SELECT REPLACE(Name, 'Raj', 'Rajesh') FROM Employees;

SELECT GETDATE() AS CurrentDateTime;
SELECT DATEADD(DAY, 7, GETDATE()) AS NextWeek;
SELECT DATEDIFF(DAY, '2026-01-01', GETDATE()) AS DaysPassed;
SELECT FORMAT(GETDATE(), 'dd-MM-yyyy') AS FormattedDate;

SELECT CAST(Salary AS VARCHAR(20)) FROM Employees;
SELECT CONVERT(VARCHAR, GETDATE(), 103) AS DateStr;   -- dd/mm/yyyy format
```

### CAST vs CONVERT

| Aspect | CAST | CONVERT |
|---|---|---|
| Standard | ANSI SQL standard | SQL Server specific |
| Style formatting (dates) | Not supported | Supports style codes (e.g., 103, 101) |

---

# 18. NULL Handling

```sql
SELECT ISNULL(MiddleName, 'N/A') FROM Employees;    -- SQL Server specific
SELECT COALESCE(MiddleName, NickName, 'N/A') FROM Employees;  -- ANSI standard, checks multiple values
```

### ISNULL vs COALESCE

| Aspect | ISNULL | COALESCE |
|---|---|---|
| Arguments | Exactly 2 | 2 or more |
| Standard | SQL Server specific | ANSI SQL standard |
| Return type | Based on first argument's type | Based on highest precedence type among args |

---

# 19. UNION vs UNION ALL vs INTERSECT vs EXCEPT

```sql
SELECT Name FROM Employees
UNION
SELECT Name FROM Contractors;        -- removes duplicates

SELECT Name FROM Employees
UNION ALL
SELECT Name FROM Contractors;        -- keeps duplicates, faster

SELECT Name FROM Employees
INTERSECT
SELECT Name FROM Contractors;        -- common names only

SELECT Name FROM Employees
EXCEPT
SELECT Name FROM Contractors;        -- in Employees but not in Contractors
```

| Operator | Duplicates | Performance |
|---|---|---|
| UNION | Removed | Slower (needs sorting/dedup) |
| UNION ALL | Kept | Faster |
| INTERSECT | Common rows only | — |
| EXCEPT | Rows in first not in second | — |

---

# 20. PIVOT and UNPIVOT

```sql
-- PIVOT - rows to columns
SELECT * FROM
(SELECT DeptId, Salary FROM Employees) AS SourceTable
PIVOT (SUM(Salary) FOR DeptId IN ([1], [2], [3])) AS PivotTable;

-- UNPIVOT - columns to rows
SELECT DeptId, SalaryType, Amount
FROM PivotedTable
UNPIVOT (Amount FOR SalaryType IN ([Q1], [Q2], [Q3], [Q4])) AS UnpivotTable;
```

---

# 21. Query Execution Order (Important Concept)

Logical order SQL Server processes clauses (NOT the order you write them):

```
1. FROM
2. JOIN
3. WHERE
4. GROUP BY
5. HAVING
6. SELECT
7. DISTINCT
8. ORDER BY
9. OFFSET/FETCH (pagination)
```

This is why you can't use a column alias from SELECT inside a WHERE clause, but you CAN use it in ORDER BY.

---

# 22. Performance & Optimization Concepts

## 22.1 Execution Plan
Use `SET SHOWPLAN_ALL ON` or the graphical "Display Estimated Execution Plan" in SSMS to identify slow operations (table scans, missing indexes).

## 22.2 SARGable Queries
Queries written so indexes CAN be used ("Search ARGument-able").

```sql
-- NOT SARGable - function on column prevents index use
SELECT * FROM Employees WHERE YEAR(HireDate) = 2024;

-- SARGable - index can be used
SELECT * FROM Employees WHERE HireDate >= '2024-01-01' AND HireDate < '2025-01-01';
```

## 22.3 Table Scan vs Index Seek

| Aspect | Table Scan | Index Seek |
|---|---|---|
| Reads | Entire table | Only relevant rows via index |
| Performance | Slow for large tables | Fast |
| Cause | Missing/unused index | Proper index exists and is used |

## 22.4 Statistics
SQL Server maintains statistics about data distribution to build efficient execution plans; outdated stats can cause poor query plans (`UPDATE STATISTICS TableName`).

---

# 23. Constraints on Data Integrity: Referential Integrity

Referential Integrity ensures foreign key values always match an existing primary key value (or are NULL) — enforced automatically once a FOREIGN KEY constraint is defined.

---

# 24. Cursors (and why to avoid them)

```sql
DECLARE emp_cursor CURSOR FOR SELECT Name FROM Employees;
OPEN emp_cursor;
FETCH NEXT FROM emp_cursor INTO @Name;
WHILE @@FETCH_STATUS = 0
BEGIN
    PRINT @Name;
    FETCH NEXT FROM emp_cursor INTO @Name;
END;
CLOSE emp_cursor;
DEALLOCATE emp_cursor;
```

Cursors process row-by-row (RBAR — "Row By Agonizing Row") and are generally much slower than set-based operations. Prefer set-based SQL (JOIN, UPDATE with subqueries) wherever possible.

---

# 25. Quick-Fire Difference Table (SQL Server Specific)

| Term A | Term B | Key Difference |
|---|---|---|
| VARCHAR | NVARCHAR | VARCHAR stores non-Unicode (1 byte/char); NVARCHAR stores Unicode (2 bytes/char), supports multiple languages |
| CHAR | VARCHAR | CHAR is fixed-length (padded with spaces); VARCHAR is variable-length |
| DELETE | TRUNCATE | See Section 1 |
| Clustered Index | Non-Clustered Index | See Section 8 |
| Stored Procedure | Function | See Section 9 |
| CTE | Temp Table | See Section 13/14 |
| Primary Key | Unique Key | See Section 2 |
| CAST | CONVERT | See Section 17 |
| ISNULL | COALESCE | See Section 18 |
| UNION | UNION ALL | See Section 19 |
| IN | EXISTS | EXISTS stops at first match (faster for large subqueries); IN evaluates full list |
| HAVING | WHERE | See Section 6 |
| Local Temp Table (#) | Global Temp Table (##) | See Section 14 |

---

## Final Interview Tips for SQL Server

1. Be ready to **write a live query** combining JOIN + GROUP BY + HAVING — this is the most common practical test.
2. Know **all types of keys** (primary, foreign, unique, candidate, composite, surrogate) — asked in almost every interview.
3. Practice explaining **Clustered vs Non-Clustered Index** with a real analogy (e.g., clustered = phone book sorted by name; non-clustered = index at back of a textbook).
4. Understand **isolation levels and ACID** — common in senior-level interviews.
5. Be able to explain **why a query is slow** (missing index, non-SARGable predicate, implicit conversion) — a frequently asked scenario-based question.
