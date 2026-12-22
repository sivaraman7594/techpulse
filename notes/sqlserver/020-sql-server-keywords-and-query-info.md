<!-- part: Fundamentals, Keywords & Functions -->
# T-SQL Keywords with Examples — Commonly Used & Reserved Keywords
> From your notes · Sql server · updated 22 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> The everyday T-SQL keywords with one-line examples, plus a partial list of reserved words that need [brackets] when used as names.

```mermaid
flowchart LR
    A["T-SQL keywords"] --> B["Querying"]
    A --> C["Joins and sets"]
    A --> D["DDL"]
    A --> E["Control flow"]
    A --> F["Conversion"]
    B --> B1["SELECT FROM WHERE GROUP HAVING ORDER"]
    C --> C1["JOIN UNION EXISTS"]
    D --> D1["CREATE ALTER DROP TRUNCATE"]
    E --> E1["IF WHILE TRY CATCH RETURN"]
    F --> F1["CAST CONVERT TRY_CAST"]
```

### Key points
- **Logical order** - FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY.
- **WHERE vs HAVING** - rows before grouping vs groups after.
- **UNION vs UNION ALL** - dedupe vs keep all.
- **TRY_CAST** - returns NULL instead of failing.
- **TRUNCATE** - fast empty, minimal logging.
- **DECLARE / SET** - variables, prefixed with @.
- **EXEC** - runs a stored procedure.
- **Reserved words** - bracket them or rename.

### Quick example
```sql
SELECT TRY_CAST('2025-abc' AS date) AS Bad, TRY_CAST('2025-01-31' AS date) AS Good;
-- Bad   Good
-- NULL  2025-01-31
```

> [!TIP]
> Explain the logical processing order of a SELECT; it answers why a column alias cannot be used in WHERE.
<!-- visual:end -->

Here is a practical overview of the most important **T-SQL keywords** in SQL Server (up to recent versions like 2022/2025 — the core list remains very stable).  

Microsoft officially lists **reserved keywords** here:  
https://learn.microsoft.com/en-us/sql/t-sql/language-elements/reserved-keywords-transact-sql

### Most Commonly Used Keywords with Examples

These are the ones you use daily in queries, DDL, and control-of-flow.

| Keyword          | Main Purpose                              | Simple Example Query                                                                 |
|------------------|-------------------------------------------|--------------------------------------------------------------------------------------|
| **SELECT**       | Retrieve data                             | `SELECT name, age FROM Employees WHERE salary > 50000;`                             |
| **FROM**         | Specify table(s)                          | (used in almost every SELECT)                                                        |
| **WHERE**        | Filter rows                               | `SELECT * FROM Orders WHERE OrderDate >= '20240101';`                               |
| **ORDER BY**     | Sort result                               | `SELECT ProductName FROM Products ORDER BY Price DESC;`                             |
| **GROUP BY**     | Group rows for aggregation                | `SELECT Department, COUNT(*) FROM Employees GROUP BY Department;`                   |
| **HAVING**       | Filter groups (after GROUP BY)            | `SELECT Department, COUNT(*) FROM Employees GROUP BY Department HAVING COUNT(*) > 5;` |
| **INSERT** / **INTO** | Add new row(s)                        | `INSERT INTO Employees (Name, Salary) VALUES ('Priya', 75000);`                     |
| **UPDATE**       | Modify existing data                      | `UPDATE Products SET Price = Price * 1.1 WHERE Category = 'Electronics';`           |
| **DELETE**       | Remove rows                               | `DELETE FROM Logs WHERE LogDate < '2024-01-01';`                                    |
| **JOIN** (INNER) | Combine tables — matching rows            | `SELECT c.Name, o.OrderID FROM Customers c INNER JOIN Orders o ON c.ID = o.CustomerID;` |
| **LEFT JOIN**    | Keep all from left table                  | `SELECT c.Name, o.OrderID FROM Customers c LEFT JOIN Orders o ON c.ID = o.CustomerID;` |
| **RIGHT JOIN**   | Keep all from right table                 | (symmetric to LEFT JOIN — less common)                                              |
| **FULL JOIN**    | Keep all rows from both tables            | `SELECT * FROM A FULL JOIN B ON A.ID = B.ID;`                                       |
| **UNION**        | Combine result sets (remove duplicates)   | `SELECT Name FROM Managers UNION SELECT Name FROM Employees;`                       |
| **UNION ALL**    | Combine — keep duplicates                 | `SELECT * FROM Sales2024 UNION ALL SELECT * FROM Sales2025;`                        |
| **AND** / **OR** / **NOT** | Logical operators                  | `WHERE status = 'Active' AND (salary > 60000 OR department = 'IT');`                |
| **IN**           | Check value in list                       | `WHERE Country IN ('India', 'USA', 'UK');`                                          |
| **BETWEEN**      | Range check (inclusive)                   | `WHERE HireDate BETWEEN '2023-01-01' AND '2023-12-31';`                             |
| **LIKE**         | Pattern matching                          | `WHERE Name LIKE 'A%' OR Name LIKE '%esh';`                                         |
| **TOP**          | Limit number of rows                      | `SELECT TOP 10 ProductName, Price FROM Products ORDER BY Price DESC;`               |
| **DISTINCT**     | Remove duplicate rows                     | `SELECT DISTINCT City FROM Customers;`                                              |
| **AS**           | Alias (column or table)                   | `SELECT FirstName AS fname, LastName AS lname FROM Employees;`                      |
| **CASE**         | Conditional logic                         | `SELECT Name, CASE WHEN Salary > 80000 THEN 'Senior' ELSE 'Junior' END AS Level FROM Employees;` |
| **NULL** / **IS NULL** / **IS NOT NULL** | Handle NULL values          | `WHERE ManagerID IS NULL;`                                                          |
| **EXISTS**       | Check for existence (subquery)            | `SELECT Name FROM Customers c WHERE EXISTS (SELECT 1 FROM Orders o WHERE o.CustomerID = c.ID);` |
| **CREATE**       | Create object (TABLE, INDEX, VIEW, PROC…) | `CREATE TABLE Students (ID int PRIMARY KEY, Name varchar(100));`                    |
| **ALTER**        | Modify object                             | `ALTER TABLE Employees ADD Email varchar(150);`                                     |
| **DROP**         | Delete object                             | `DROP TABLE TempData;`                                                              |
| **TRUNCATE**     | Fast table empty (no logging per row)     | `TRUNCATE TABLE Staging;`                                                           |
| **PRIMARY KEY**  | Constraint — unique + not null            | `ID int PRIMARY KEY`                                                                |
| **FOREIGN KEY**  | Referential integrity                     | `FOREIGN KEY (DeptID) REFERENCES Departments(ID)`                                   |
| **DECLARE**      | Declare variable                          | `DECLARE @total int = 0;`                                                           |
| **SET**          | Assign value to variable                  | `SET @start = GETDATE();`                                                           |
| **BEGIN** / **END** | Group statements                       | `BEGIN TRY … END TRY BEGIN CATCH … END CATCH`                                       |
| **IF** / **ELSE** | Conditional execution                   | `IF @sales > 100000 PRINT 'Bonus!'; ELSE PRINT 'Target not met';`                   |
| **WHILE**        | Loop                                      | `WHILE @i <= 10 BEGIN … SET @i += 1; END`                                           |
| **BREAK** / **CONTINUE** | Control loop                        | (used inside WHILE)                                                                 |
| **RETURN**       | Exit from stored procedure/function       | `IF @error = 1 RETURN -1;`                                                          |
| **EXEC** / **EXECUTE** | Run stored procedure                | `EXEC dbo.usp_CalculateBonus @EmpID = 105;`                                         |
| **CAST** / **CONVERT** | Type conversion                     | `SELECT CAST(OrderDate AS date) FROM Orders;`                                       |
| **TRY_CAST** / **TRY_CONVERT** | Safe conversion (returns NULL on failure) | `TRY_CAST('2025-abc' AS date)` → NULL                                             |

### Partial List of Reserved Keywords (you cannot use as identifiers without [brackets])

ADD, ALL, ALTER, AND, ANY, AS, ASC, AUTHORIZATION, BACKUP, BEGIN, BETWEEN, BREAK, BROWSE, BULK, BY, CASCADE, CASE, CHECK, CHECKPOINT, CLOSE, CLUSTERED, COALESCE, COLLATE, COLUMN, COMMIT, COMPUTE, CONSTRAINT, CONTAINS, CONTAINSTABLE, CONTINUE, CONVERT, CREATE, CROSS, CURRENT, CURRENT_DATE, CURRENT_TIME, CURRENT_TIMESTAMP, CURRENT_USER, CURSOR, DATABASE, DBCC, DEALLOCATE, DECLARE, DEFAULT, DELETE, DENY, DESC, DISK, DISTINCT, DISTRIBUTED, DOUBLE, DROP, DUMP, ELSE, END, ERRLVL, ESCAPE, EXCEPT, EXEC(UTE), EXISTS, EXIT, EXTERNAL, FETCH, FILE, FILLFACTOR, FOR, FOREIGN, FREETEXT, FREETEXTTABLE, FROM, FULL, FUNCTION, GOTO, GRANT, GROUP, HAVING, IDENTITY, IDENTITY_INSERT, IDENTITYCOL, IF, IN, INDEX, INNER, INSERT, INSTEAD, INTERSECT, INTO, IS, JOIN, KEY, KILL, LEFT, LIKE, LINENO, LOAD, NATIONAL, NOCHECK, NONCLUSTERED, NONE, NOT, NULL, NULLIF, OF, OFF, OFFSETS, ON, OPEN, OPENDATASOURCE, OPENQUERY, OPENROWSET, OPENXML, OPTION, OR, ORDER, OUTER, OVER, PARTITION, PERCENT, PIVOT, PLAN, PRECISION, PRIMARY, PRINT, PROC(EDURE), PUBLIC, RAISERROR, READ, READTEXT, RECONFIGURE, REFERENCES, REPLICATION, RESTORE, RESTRICT, RETURN, REVERT, REVOKE, RIGHT, ROLLBACK, ROWCOUNT, ROWGUIDCOL, RULE, SAVE, SCHEMA, SCROLL, SECURITYAUDIT, SELECT, SEMANTICKEYPHRASETABLE, SEMANTICSIMILARITYDETAILSTABLE, SEMANTICSIMILARITYTABLE, SESSION_USER, SET, SETUSER, SHUTDOWN, SOME, STATISTICS, SYSTEM_USER, TABLE, TABLESAMPLE, TEXTSIZE, THEN, TO, TOP, TRAN(SACTION), TRIGGER, TRUNCATE, TRY_CONVERT, TSEQUAL, UNION, UNIQUE, UNPIVOT, UPDATE, UPDATETEXT, USE, USER, VALUES, VARYING, VIEW, WAITFOR, WHEN, WHERE, WHILE, WITH, WITHIN, WRITETEXT

**Tip**: If you really want to use a reserved word as a column/table name → enclose it in square brackets:  
`SELECT [Order], [From], [To] FROM [Transaction]`

If you're looking for keywords in a specific category (e.g. window functions, CTEs, MERGE, PIVOT, APPLY, JSON, temporal tables, sequence, etc.), let me know — I can provide a focused list + examples. Happy querying! 🚀

<!-- examples:start -->
## More examples & practice

The note is a keyword reference with one-line examples. These examples show four things the table only hints at: why an alias fails in `WHERE`, how to use reserved words as names, what `UNION` versus `UNION ALL` really returns, and safe type conversion with `TRY_CAST` and `TRY_CONVERT`.

Sample data used here: `Employees(EmpId, Name, DeptId, Salary)` with Asha 90000 (IT), Ravi 70000 (IT), Meena 70000 (IT), Kiran 55000 (HR), Sunil 60000 (Sales), Tara 50000 (Sales).

### Example 1 — Why a column alias does not work in WHERE
The tip says to explain the logical processing order. The order is `FROM`, `WHERE`, `GROUP BY`, `HAVING`, `SELECT`, `ORDER BY`. `SELECT` runs after `WHERE`, so the alias does not exist yet.
```sql
-- Fails
SELECT Name, Salary * 12 AS Annual
FROM Employees
WHERE Annual > 700000;
```
```text
Msg 207, Level 16, State 1
Invalid column name 'Annual'.
```
Three ways to fix it:
```sql
-- 1. Repeat the expression
SELECT Name, Salary * 12 AS Annual FROM Employees WHERE Salary * 12 > 700000;

-- 2. Define the alias first with CROSS APPLY
SELECT e.Name, a.Annual
FROM Employees e
CROSS APPLY (SELECT e.Salary * 12 AS Annual) a
WHERE a.Annual > 700000;

-- 3. Use a CTE
WITH x AS (SELECT Name, Salary * 12 AS Annual FROM Employees)
SELECT Name, Annual FROM x WHERE Annual > 700000;
```
| Name | Annual |
|---|---|
| Asha | 1080000.00 |
| Ravi | 840000.00 |
| Meena | 840000.00 |
| Sunil | 720000.00 |

**Why it matters:** `ORDER BY` runs after `SELECT`, so `ORDER BY Annual` works. That contrast is a classic interview question.

### Example 2 — Using reserved words as names
The note says reserved words need brackets. Here is the error and the fix.
```sql
CREATE TABLE Order (Key INT PRIMARY KEY, From VARCHAR(20), To VARCHAR(20));   -- fails
```
```text
Msg 156, Level 15, State 1
Incorrect syntax near the keyword 'Order'.
```
```sql
CREATE TABLE dbo.[Order] ([Key] INT PRIMARY KEY, [From] VARCHAR(20), [To] VARCHAR(20));
INSERT dbo.[Order] ([Key], [From], [To]) VALUES (1, 'Chennai', 'Mumbai');
SELECT [Key], [From], [To] FROM dbo.[Order];

-- In dynamic SQL, let QUOTENAME add the brackets
SELECT QUOTENAME('Order') AS Quoted;
```
| Key | From | To |
|---|---|---|
| 1 | Chennai | Mumbai |

| Quoted |
|---|
| [Order] |

**Why it matters:** The simplest fix is to avoid reserved words as names (`Shipment`, `FromCity`). If you inherit such a schema, always bracket them, and use `QUOTENAME` when building dynamic SQL.

### Example 3 — UNION versus UNION ALL
The table says "remove duplicates" versus "keep duplicates". Compare the row counts with a second list, `Contractors`: Ravi and Zoya.
```sql
SELECT Name FROM Employees
UNION ALL
SELECT Name FROM (VALUES ('Ravi'), ('Zoya')) c(Name);        -- 8 rows, Ravi twice

SELECT Name FROM Employees
UNION
SELECT Name FROM (VALUES ('Ravi'), ('Zoya')) c(Name)
ORDER BY Name;                                                -- 7 rows
```
`UNION ALL` returns 8 rows. `UNION` returns:

| Name |
|---|
| Asha |
| Kiran |
| Meena |
| Ravi |
| Sunil |
| Tara |
| Zoya |

**Why it matters:** `UNION` has to compare rows to remove duplicates, which costs a sort or hash. Use `UNION ALL` when you know the lists do not overlap, such as `Sales2024` and `Sales2025`. The column count and compatible types must match in both queries.

### Example 4 — Safe conversion for messy data
`TRY_CAST` is in the quick example. In practice you also need `TRY_CONVERT` with a style code for text dates.
```sql
SELECT v.Raw,
       TRY_CAST(v.Raw AS DATE)          AS IsoDate,
       TRY_CONVERT(DATE, v.Raw, 103)    AS DayFirst,     -- style 103 = dd/mm/yyyy
       TRY_CAST(v.Raw AS INT)           AS AsInt
FROM (VALUES ('2025-01-31'), ('31/01/2025'), ('abc'), ('42')) v(Raw);
```
| Raw | IsoDate | DayFirst | AsInt |
|---|---|---|---|
| 2025-01-31 | 2025-01-31 | 2025-01-31 | NULL |
| 31/01/2025 | NULL | 2025-01-31 | NULL |
| abc | NULL | NULL | NULL |
| 42 | NULL | NULL | 42 |

**Why it matters:** `CAST('abc' AS INT)` would stop the whole query with an error. `TRY_*` returns NULL, so you can filter the bad rows with `WHERE TRY_CAST(...) IS NULL`. Only `CONVERT` and `TRY_CONVERT` accept a style code. The `IsoDate` column for `31/01/2025` is NULL under the default English (US) language settings.

### Practice
1. Predict the output of this loop.
   ```sql
   DECLARE @i INT = 0;
   WHILE @i < 10
   BEGIN
       SET @i += 1;
       IF @i % 2 = 0 CONTINUE;
       IF @i > 7 BREAK;
       PRINT @i;
   END
   ```
   **Answer:** It prints 1, 3, 5, 7. Even numbers are skipped by `CONTINUE`, and at 9 the loop leaves with `BREAK`.
2. Write a query that selects the columns `Order` and `Group` from the table `Index`.
   **Answer:** `SELECT [Order], [Group] FROM dbo.[Index];`
3. Show departments with more than one employee.
   **Answer:** `SELECT DeptId, COUNT(*) AS Cnt FROM Employees GROUP BY DeptId HAVING COUNT(*) > 1;` returns DeptId 1 (3) and DeptId 3 (2).
<!-- examples:end -->
