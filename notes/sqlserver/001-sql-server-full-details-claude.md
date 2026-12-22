<!-- part: Fundamentals, Keywords & Functions -->
# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)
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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

| Normal Form | Rule |
|---|---|
| 1NF | Atomic columns, no repeating groups |
| 2NF | 1NF + no partial dependency (non-key columns depend on ENTIRE composite key) |
| 3NF | 2NF + no transitive dependency (non-key columns depend only on the key, not on other non-key columns) |
| BCNF | Stronger version of 3NF, every determinant is a candidate key |

**Denormalization**: Intentionally introducing redundancy (e.g., storing a calculated total) to improve read performance, at the cost of extra storage and update complexity.

---

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

```sql
-- OFFSET-FETCH (SQL Server 2012+)
SELECT * FROM Employees
ORDER BY Id
OFFSET 10 ROWS FETCH NEXT 10 ROWS ONLY;   -- page 2, 10 per page
```

---

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

Referential Integrity ensures foreign key values always match an existing primary key value (or are NULL) — enforced automatically once a FOREIGN KEY constraint is defined.

---

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

# SQL Server Complete Guide — Keys, Indexes, Isolation Levels & Plans (Claude)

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

<!-- examples:start -->
## More examples & practice

This guide covers many topics in short form. These examples run the ones that are mostly described in words (ranking ties, recursive CTE, transactions, isolation levels, SARGable queries, triggers) on one small data set, with the result of each query. Everything is for SQL Server 2019/2022.

### Example 1 — RANK vs DENSE_RANK vs ROW_NUMBER with real ties (and "second highest salary")
The note explains the three functions in a table. Run them on data that has a tie. First, the sample schema used in all examples (the note uses `Id` columns; here the key columns are `EmpId` and `DeptId`).
```sql
CREATE TABLE Departments (DeptId INT PRIMARY KEY, DeptName VARCHAR(50) NOT NULL);
CREATE TABLE Employees (
    EmpId     INT PRIMARY KEY,
    Name      VARCHAR(50) NOT NULL,
    DeptId    INT NULL REFERENCES Departments(DeptId),
    ManagerId INT NULL REFERENCES Employees(EmpId),
    Salary    DECIMAL(10,2) NOT NULL,
    HireDate  DATE NOT NULL
);

INSERT INTO Departments VALUES (1,'Engineering'), (2,'Sales'), (3,'HR');
INSERT INTO Employees VALUES
 (1,'Asha', 1, NULL, 90000, '2019-03-15'),
 (2,'Ravi', 2, NULL, 85000, '2018-07-01'),
 (3,'Meena',1, 1,    70000, '2021-01-10'),
 (4,'Karan',1, 1,    70000, '2022-05-20'),
 (5,'Divya',2, 2,    60000, '2023-02-01'),
 (6,'Imran',2, 2,    55000, '2024-06-30'),
 (7,'Tom',  1, 3,    50000, '2024-09-01');
```
```sql
SELECT Name, Salary,
       ROW_NUMBER() OVER (ORDER BY Salary DESC, Name) AS RowNum,
       RANK()       OVER (ORDER BY Salary DESC)       AS Rnk,
       DENSE_RANK() OVER (ORDER BY Salary DESC)       AS DenseRnk
FROM Employees
ORDER BY Salary DESC, Name;
```
| Name | Salary | RowNum | Rnk | DenseRnk |
|---|---|---|---|---|
| Asha | 90000.00 | 1 | 1 | 1 |
| Ravi | 85000.00 | 2 | 2 | 2 |
| Karan | 70000.00 | 3 | 3 | 3 |
| Meena | 70000.00 | 4 | 3 | 3 |
| Divya | 60000.00 | 5 | 5 | 4 |
| Imran | 55000.00 | 6 | 6 | 5 |
| Tom | 50000.00 | 7 | 7 | 6 |

Now "the 3rd highest salary" as a person would mean it (distinct salary values):
```sql
WITH r AS (
    SELECT Name, Salary, DENSE_RANK() OVER (ORDER BY Salary DESC) AS rk
    FROM Employees
)
SELECT Name, Salary FROM r WHERE rk = 3;
```
| Name | Salary |
|---|---|
| Meena | 70000.00 |
| Karan | 70000.00 |

**Why it matters:** `RANK = 3` would also return these two rows, but `RANK = 4` returns nothing because the rank jumps from 3 to 5. For "Nth highest", use `DENSE_RANK`.

### Example 2 — Recursive CTE that builds the full reporting path
The note's recursive CTE returns each person and a level. Adding a path string shows who reports to whom, and sorting by the path keeps the tree order.
```sql
WITH OrgChart AS (
    SELECT EmpId, Name, ManagerId, 0 AS Level,
           CAST(Name AS VARCHAR(400)) AS Path
    FROM Employees
    WHERE ManagerId IS NULL                       -- anchor: the top people

    UNION ALL

    SELECT e.EmpId, e.Name, e.ManagerId, oc.Level + 1,
           CAST(oc.Path + ' > ' + e.Name AS VARCHAR(400))
    FROM Employees e
    JOIN OrgChart oc ON e.ManagerId = oc.EmpId    -- recursive: the next level down
)
SELECT REPLICATE('    ', Level) + Name AS OrgTree, Level, Path
FROM OrgChart
ORDER BY Path
OPTION (MAXRECURSION 100);                        -- safety limit against a loop in the data
```
| OrgTree | Level | Path |
|---|---|---|
| Asha | 0 | Asha |
| &nbsp;&nbsp;&nbsp;&nbsp;Karan | 1 | Asha > Karan |
| &nbsp;&nbsp;&nbsp;&nbsp;Meena | 1 | Asha > Meena |
| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Tom | 2 | Asha > Meena > Tom |
| Ravi | 0 | Ravi |
| &nbsp;&nbsp;&nbsp;&nbsp;Divya | 1 | Ravi > Divya |
| &nbsp;&nbsp;&nbsp;&nbsp;Imran | 1 | Ravi > Imran |

**Why it matters:** The default `MAXRECURSION` is 100. If bad data makes someone their own manager, the query stops with an error instead of running forever.

### Example 3 — A safe money transfer, and a savepoint that is real T-SQL
The note's `@@ERROR` check and `SAVEPOINT` keyword do not work well in SQL Server: T-SQL uses `SAVE TRANSACTION` and `TRY...CATCH`. First, a transfer that is all-or-nothing.
```sql
CREATE TABLE Accounts (
    Id INT PRIMARY KEY,
    Balance DECIMAL(10,2) NOT NULL CHECK (Balance >= 0)
);
INSERT INTO Accounts VALUES (1, 1000), (2, 200);
GO

CREATE OR ALTER PROCEDURE dbo.TransferMoney
    @FromId INT, @ToId INT, @Amount DECIMAL(10,2)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;               -- any run-time error rolls back the whole transaction
    BEGIN TRY
        BEGIN TRANSACTION;
            UPDATE Accounts SET Balance = Balance + @Amount WHERE Id = @ToId;   -- credit first, on purpose
            UPDATE Accounts SET Balance = Balance - @Amount WHERE Id = @FromId; -- may break the CHECK
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;                       -- re-raise the original error to the caller
    END CATCH
END;
GO

EXEC dbo.TransferMoney @FromId = 1, @ToId = 2, @Amount = 300;   -- works
EXEC dbo.TransferMoney @FromId = 2, @ToId = 1, @Amount = 900;   -- account 2 only has 500
SELECT Id, Balance FROM Accounts;
```
```text
Msg 547, Level 16, State 0, Procedure TransferMoney
The UPDATE statement conflicted with the CHECK constraint "CK__Accounts__Balanc__...".
```
| Id | Balance |
|---|---|
| 1 | 700.00 |
| 2 | 500.00 |

The credit to account 1 in the failed call was rolled back, so no money was created.

Now a savepoint, to undo only part of a transaction (run on the Example 1 data):
```sql
BEGIN TRANSACTION;
    UPDATE Employees SET Salary = Salary + 1000 WHERE DeptId = 2;
    SAVE TRANSACTION BeforeDelete;                        -- not SAVEPOINT
    DELETE FROM Employees WHERE Salary < 60000;
    SELECT COUNT(*) AS RowsAfterDelete FROM Employees;    -- 5
    ROLLBACK TRANSACTION BeforeDelete;                    -- undo only the DELETE
    SELECT COUNT(*) AS RowsAfterPartialRollback FROM Employees;  -- 7, the raise is still pending
ROLLBACK TRANSACTION;                                     -- undo everything for this demo
```
> [!IMPORTANT]
> `ROLLBACK TRANSACTION name` with a savepoint name does not end the transaction. You still need a final `COMMIT` or `ROLLBACK`.

### Example 4 — SARGable filter, covering index and what the plan shows
The note says a function on a column prevents an index seek. Create the index and compare the two forms.
```sql
CREATE NONCLUSTERED INDEX IX_Employees_HireDate
    ON Employees (HireDate)
    INCLUDE (Name, Salary);          -- covering: the query needs no extra lookup

SET STATISTICS IO ON;

-- Not SARGable: YEAR() is computed for every row, so the index is scanned
SELECT Name, HireDate, Salary FROM Employees WHERE YEAR(HireDate) = 2024;

-- SARGable: a range on the raw column, so the index can be sought
SELECT Name, HireDate, Salary
FROM Employees
WHERE HireDate >= '2024-01-01' AND HireDate < '2025-01-01';
```
| Name | HireDate | Salary |
|---|---|---|
| Imran | 2024-06-30 | 55000.00 |
| Tom | 2024-09-01 | 50000.00 |

Both return the same rows. In the execution plan the first shows an **Index Scan** and the second an **Index Seek**. On a table with millions of rows, the logical reads reported by `STATISTICS IO` drop from thousands of pages to a handful.

**Why it matters:** Use a half-open range (`>= start AND < next_start`) for date filters. It is SARGable and also correct for `datetime` columns that contain times.

### Example 5 — Isolation levels: see a non-repeatable read, then prevent it
The note lists the levels in a table. Run two sessions to see the difference. First, enable snapshot isolation once for the database:
```sql
ALTER DATABASE CURRENT SET ALLOW_SNAPSHOT_ISOLATION ON;
```
```sql
-- SESSION A                                         -- SESSION B
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
BEGIN TRANSACTION;
SELECT Salary FROM Employees WHERE EmpId = 7;        -- 50000
                                                     UPDATE Employees SET Salary = 55000 WHERE EmpId = 7;
                                                     -- (auto-commits)
SELECT Salary FROM Employees WHERE EmpId = 7;        -- 55000  non-repeatable read
COMMIT;
```
Same steps, but session A uses SNAPSHOT:
```sql
-- SESSION A
SET TRANSACTION ISOLATION LEVEL SNAPSHOT;
BEGIN TRANSACTION;
SELECT Salary FROM Employees WHERE EmpId = 7;        -- 50000
-- Session B updates Tom to 60000 and commits here
SELECT Salary FROM Employees WHERE EmpId = 7;        -- still 50000: A sees the data as of its start
COMMIT;
SELECT Salary FROM Employees WHERE EmpId = 7;        -- 60000: a new transaction sees the change
```
| Level used by session A | 1st read | 2nd read |
|---|---|---|
| READ COMMITTED | 50000 | 55000 (changed) |
| SNAPSHOT | 50000 | 50000 (stable) |

**Why it matters:** SNAPSHOT gives repeatable reads without blocking writers, but it uses row versions in `tempdb`. If two snapshot transactions update the same row, the second gets an update-conflict error and must retry.

### Example 6 — An audit trigger that handles many rows (INSERTED and DELETED)
The note's trigger inserts from `INSERTED` only. For updates you need both virtual tables to record old and new values. A trigger runs once per statement, not once per row, so write it set-based.
```sql
CREATE TABLE SalaryAudit (
    AuditId   INT IDENTITY(1,1) PRIMARY KEY,
    EmpId     INT NOT NULL,
    OldSalary DECIMAL(10,2) NOT NULL,
    NewSalary DECIMAL(10,2) NOT NULL,
    ChangedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);
GO

CREATE OR ALTER TRIGGER trg_Employees_SalaryAudit
ON Employees
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE(Salary) RETURN;                 -- ignore updates to other columns

    INSERT INTO SalaryAudit (EmpId, OldSalary, NewSalary)
    SELECT d.EmpId, d.Salary, i.Salary
    FROM deleted  d                               -- row before the update
    JOIN inserted i ON i.EmpId = d.EmpId          -- row after the update
    WHERE i.Salary <> d.Salary;                   -- only real changes
END;
GO

UPDATE Employees SET Salary = Salary * 1.10 WHERE DeptId = 2;   -- 3 rows in one statement
SELECT EmpId, OldSalary, NewSalary FROM SalaryAudit ORDER BY EmpId;
```
| EmpId | OldSalary | NewSalary |
|---|---|---|
| 2 | 85000.00 | 93500.00 |
| 5 | 60000.00 | 66000.00 |
| 6 | 55000.00 | 60500.00 |

> [!WARNING]
> Never write `SELECT @x = Salary FROM inserted` in a trigger. It reads only one row and silently ignores the rest.

### Practice
Use the sample data from Example 1.
1. Which departments have no employees?
   **Answer:**
   ```sql
   SELECT d.DeptName
   FROM Departments d
   LEFT JOIN Employees e ON e.DeptId = d.DeptId
   WHERE e.EmpId IS NULL;
   ```
   Result: `HR`.
2. Show the highest-paid employee in each department, one row per department.
   **Answer:**
   ```sql
   WITH r AS (
       SELECT e.Name, d.DeptName, e.Salary,
              ROW_NUMBER() OVER (PARTITION BY e.DeptId ORDER BY e.Salary DESC) AS rn
       FROM Employees e JOIN Departments d ON d.DeptId = e.DeptId
   )
   SELECT DeptName, Name, Salary FROM r WHERE rn = 1;
   ```
   Result: Engineering / Asha / 90000.00 and Sales / Ravi / 85000.00.
3. List departments with more than 3 employees and their average salary.
   **Answer:**
   ```sql
   SELECT d.DeptName, COUNT(*) AS EmpCount, AVG(e.Salary) AS AvgSalary
   FROM Employees e JOIN Departments d ON d.DeptId = e.DeptId
   GROUP BY d.DeptName
   HAVING COUNT(*) > 3;
   ```
   Result: Engineering, 4, 70000.000000 (the average of 90000, 70000, 70000 and 50000).
<!-- examples:end -->
