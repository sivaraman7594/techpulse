<!-- part: Query & coding banks -->
# SQL Server keywords and query info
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
