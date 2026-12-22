<!-- part: Fundamentals, Keywords & Functions -->
# T-SQL Reserved Keywords — Full List for SQL Server 2022 and 2025
> From your notes · Sql server · updated 22 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A reference of T-SQL keywords. Reserved keywords cannot be used as identifiers unless wrapped in [brackets] or double quotes.

```mermaid
flowchart LR
    A["T-SQL keywords"] --> B["Currently reserved"]
    A --> C["ODBC reserved"]
    A --> D["Future reserved"]
    B --> B1["Parsed by T-SQL grammar"]
    B --> B2["Need brackets as names"]
    C --> C1["Compatibility only"]
    D --> D1["Avoid as names"]
```

### Key points
- **Reserved keyword** - part of the T-SQL grammar; naming a column `Order` needs `[Order]`.
- **ODBC reserved** - kept for driver compatibility; safest to avoid.
- **Future reserved** - may become keywords later; avoid to future-proof code.
- **DDL keywords** - ADD, ALTER, DROP, CREATE change structure.
- **Subquery comparison** - ALL and ANY compare a value against a subquery set.
- **Flow control** - BEGIN, BREAK, WHILE, IF structure procedural code.
- **BULK / BACKUP** - bulk loading and backup commands.
- **Best practice** - pick descriptive names that are not keywords instead of bracketing.

### Quick example
```sql
-- ALL: salary higher than every contractor
SELECT Name FROM Employees
WHERE Salary > ALL (SELECT Salary FROM Contractors);

-- Reserved word as a column name needs brackets
SELECT [Order], [Group] FROM Reports;
-- Name
-- Asha
```

> [!TIP]
> Interviewers may ask how to use a keyword as a name: answer with square brackets or QUOTED_IDENTIFIER double quotes, then say you would rename it.
<!-- visual:end -->

Here is a more complete overview of **T-SQL keywords** in SQL Server, building on the previous practical/common ones.

The official source is Microsoft's documentation (Reserved Keywords for Transact-SQL), which lists **currently reserved keywords** (cannot be used as identifiers without `[brackets]`), **ODBC reserved** (for compatibility), and **future reserved** (avoid using them to future-proof code).

### Currently Reserved Keywords (SQL Server 2022/2025 era — full list)

These are actively parsed as part of the T-SQL grammar.

| Keyword                  | Category / Typical Usage                          | Simple Example                                                                 |
|--------------------------|---------------------------------------------------|--------------------------------------------------------------------------------|
| **ABSENT**               | (Rare — JSON path related in newer versions)      | —                                                                              |
| **ADD**                  | DDL — add column/constraint                       | `ALTER TABLE Employees ADD Bonus decimal(10,2);`                               |
| **ALL**                  | Comparison with subquery                          | `WHERE Salary > ALL (SELECT Salary FROM Contractors)`                          |
| **ALTER**                | Modify object                                     | `ALTER TABLE Products ALTER COLUMN Price money;`                               |
| **AND**                  | Logical operator                                  | `WHERE Active = 1 AND Salary > 50000`                                          |
| **ANY**                  | Comparison with subquery                          | `WHERE Department = ANY (SELECT Dept FROM Allowed)`                            |
| **AS**                   | Alias / casting / subquery naming                 | `SELECT Name AS EmployeeName`                                                  |
| **ASC**                  | Sort ascending (default)                          | `ORDER BY HireDate ASC`                                                        |
| **AUTHORIZATION**        | Ownership / security                              | `CREATE SCHEMA Reporting AUTHORIZATION dbo;`                                   |
| **BACKUP**               | Backup database/log                               | `BACKUP DATABASE AdventureWorks TO DISK = 'C:\backup.bak';`                    |
| **BEGIN**                | Start block / transaction                         | `BEGIN TRANSACTION;`                                                           |
| **BETWEEN**              | Range inclusive                                   | `WHERE Price BETWEEN 10 AND 50`                                                |
| **BREAK**                | Exit WHILE loop                                   | `WHILE @i < 100 BEGIN IF @i=50 BREAK; … END`                                   |
| **BROWSE**               | (Legacy — FOR BROWSE clause)                      | `SELECT * FROM Jobs FOR BROWSE`                                                |
| **BULK**                 | Bulk insert option                                | `BULK INSERT Staging FROM 'data.csv' WITH (FIELDTERMINATOR = ',');`            |
| **BY**                   | GROUP BY, ORDER BY, etc.                          | (used with GROUP/ORDER/PARTITION)                                              |
| **CASCADE**              | Delete/update rule for FK                         | `FOREIGN KEY … ON DELETE CASCADE`                                              |
| **CASE**                 | Conditional expression                            | `CASE WHEN Score >= 90 THEN 'A' ELSE 'B' END`                                  |
| **CHECK**                | Constraint                                        | `CHECK (Salary > 0)`                                                           |
| **CHECKPOINT**           | Force log write                                   | `CHECKPOINT;`                                                                  |
| **CLOSE**                | Close cursor                                      | `CLOSE EmployeeCursor;`                                                        |
| **CLUSTERED**            | Index type                                        | `CREATE CLUSTERED INDEX IX_Orders_OrderID ON Orders(OrderID);`                 |
| **COALESCE**             | Return first non-NULL                             | `COALESCE(Phone, Mobile, 'N/A')`                                               |
| **COLLATE**              | Collation override                                | `WHERE Name COLLATE Latin1_General_CI_AS = 'mohan'`                            |
| **COLUMN**               | DDL — column                                      | `ALTER TABLE ADD COLUMN Notes varchar(500);`                                   |
| **COMMIT**               | Commit transaction                                | `COMMIT TRANSACTION;`                                                          |
| **COMPUTE**              | (Deprecated — totals)                             | `SELECT Price FROM Products COMPUTE SUM(Price);`                               |
| **CONSTRAINT**           | Named constraint                                  | `CONSTRAINT PK_Employee PRIMARY KEY (ID)`                                      |
| **CONTAINS**             | Full-text search                                  | `WHERE CONTAINS(Description, 'wireless near phone')`                           |
| **CONTAINSTABLE**        | Full-text ranked results                          | `SELECT * FROM CONTAINSTABLE(Products, *, 'blue')`                             |
| **CONTINUE**             | Next iteration in WHILE                           | `IF @error = 1 CONTINUE;`                                                      |
| **CONVERT**              | Type conversion                                   | `CONVERT(date, '20250115', 112)`                                               |
| **CREATE**               | Create object                                     | `CREATE VIEW ActiveCustomers AS …`                                             |
| **CROSS**                | Cross join                                        | `FROM A CROSS JOIN B`                                                          |
| **CURRENT**              | Current date/time/user                            | `CURRENT_TIMESTAMP`                                                            |
| **CURRENT_DATE**         | Current date                                      | `SELECT CURRENT_DATE;`                                                         |
| **CURRENT_TIME**         | Current time                                      | `SELECT CURRENT_TIME;`                                                         |
| **CURRENT_TIMESTAMP**    | Current datetime                                  | `DEFAULT CURRENT_TIMESTAMP`                                                    |
| **CURRENT_USER**         | Current login user                                | `SELECT CURRENT_USER;`                                                         |
| **CURSOR**               | Declare cursor                                    | `DECLARE c CURSOR FOR SELECT …`                                                |
| **DATABASE**             | Use/create/alter db                               | `CREATE DATABASE TestDB;`                                                      |
| **DBCC**                 | Database console commands                         | `DBCC CHECKDB;`                                                                |
| **DEALLOCATE**           | Free cursor                                       | `DEALLOCATE EmployeeCursor;`                                                   |
| **DECLARE**              | Variable / table variable / cursor                | `DECLARE @cnt int = 0;`                                                        |
| **DEFAULT**              | Default constraint / value                        | `DEFAULT GETDATE()`                                                            |
| **DELETE**               | Remove rows                                       | `DELETE FROM Audit WHERE Date < '20250101';`                                   |
| **DENY**                 | Revoke permission                                 | `DENY SELECT ON Customers TO Guest;`                                           |
| **DESC**                 | Sort descending                                   | `ORDER BY Salary DESC`                                                         |
| **DISK**                 | Backup/restore disk                               | `BACKUP TO DISK = …`                                                           |
| **DISTINCT**             | Unique rows                                       | `SELECT DISTINCT City`                                                         |
| **DISTRIBUTED**          | Distributed transaction                           | `BEGIN DISTRIBUTED TRANSACTION`                                                |
| **DOUBLE**               | Double precision (rare)                           | `DOUBLE PRECISION`                                                             |
| **DROP**                 | Delete object                                     | `DROP INDEX IX_Orders;`                                                        |
| **DUMP**                 | (Deprecated — backup)                             | —                                                                              |
| **ELSE**                 | If … else                                         | `IF … ELSE PRINT 'No';`                                                        |
| **END**                  | End block / case                                  | `END TRY` / `CASE … END`                                                       |
| **ERRLVL**               | (RAISERROR severity — legacy)                     | —                                                                              |
| **ESCAPE**               | Escape char in LIKE                               | `LIKE '5\%' ESCAPE '\'`                                                        |
| **EXCEPT**               | Set difference                                    | `SELECT * FROM A EXCEPT SELECT * FROM B`                                       |
| **EXEC / EXECUTE**       | Run proc / string                                 | `EXEC sp_help 'Employees';`                                                    |
| **EXISTS**               | Subquery existence                                | `WHERE EXISTS (SELECT 1 FROM Orders o WHERE o.CustID = c.ID)`                  |
| **EXIT**                 | Exit proc (legacy)                                | —                                                                              |
| **EXTERNAL**             | External table / proc                             | `CREATE EXTERNAL TABLE …` (PolyBase)                                           |
| **FETCH**                | Fetch cursor row                                  | `FETCH NEXT FROM c INTO @var;`                                                 |
| **FILE**                 | Filegroup / backup                                | `BACKUP TO FILE = …`                                                           |
| **FILLFACTOR**           | Index fillfactor                                  | `CREATE INDEX … WITH (FILLFACTOR = 80)`                                        |
| **FOR**                  | FOR XML, FOR BROWSE, trigger timing               | `FOR XML AUTO`                                                                 |
| **FOREIGN**              | Foreign key                                       | `FOREIGN KEY (DeptID) REFERENCES Departments(ID)`                              |
| **FREETEXT**             | Full-text natural search                          | `WHERE FREETEXT(Description, 'mountain bike')`                                 |
| **FREETEXTTABLE**        | Full-text ranked natural                          | `SELECT * FROM FREETEXTTABLE(Products, *, 'red bike')`                         |
| **FROM**                 | Source table(s)                                   | `FROM Sales JOIN …`                                                            |
| **FULL**                 | Full outer join / full-text                       | `FULL OUTER JOIN`                                                              |
| **FUNCTION**             | Create function                                   | `CREATE FUNCTION dbo.AddTax(@p money) …`                                       |
| **GOTO**                 | Jump to label (discouraged)                       | `GOTO ErrorHandler;`                                                           |
| **GRANT**                | Assign permission                                 | `GRANT SELECT ON Customers TO AppUser;`                                        |
| **GROUP**                | GROUP BY                                          | `GROUP BY Region`                                                              |
| **HAVING**               | Filter after GROUP BY                             | `HAVING COUNT(*) > 10`                                                         |
| **HOLDLOCK**             | Lock hint                                         | `WITH (HOLDLOCK)`                                                              |
| **IDENTITY**             | Auto-increment                                    | `ID int IDENTITY(1,1)`                                                         |
| **IDENTITY_INSERT**      | Allow explicit identity insert                    | `SET IDENTITY_INSERT Orders ON;`                                               |
| **IDENTITYCOL**          | (Legacy identity reference)                       | —                                                                              |
| **IF**                   | Conditional                                       | `IF @sales > 100000 PRINT 'Bonus';`                                            |
| **IN**                   | Membership test                                   | `WHERE Status IN ('Active','Pending')`                                         |
| **INDEX**                | Create/alter index                                | `CREATE NONCLUSTERED INDEX …`                                                  |
| **INNER**                | Inner join                                        | `INNER JOIN`                                                                   |
| **INSERT**               | Insert rows                                       | `INSERT INTO Logs VALUES (GETDATE(), 'Error');`                                |
| **INSTEAD**              | INSTEAD OF trigger                                | `INSTEAD OF INSERT`                                                            |
| **INTERSECT**            | Set intersection                                  | `SELECT * FROM A INTERSECT SELECT * FROM B`                                    |
| **INTO**                 | INSERT INTO / SELECT INTO                         | `SELECT * INTO Archive FROM OldData;`                                          |
| **IS**                   | IS NULL / IS NOT NULL                             | `WHERE ManagerID IS NULL`                                                      |
| **JOIN**                 | Join clause                                       | `LEFT JOIN` / `INNER JOIN`                                                     |
| **KEY**                  | Primary/foreign key                               | `PRIMARY KEY`                                                                  |
| **KILL**                 | Kill session                                      | `KILL 123;`                                                                    |
| **LEFT**                 | Left outer join                                   | `LEFT OUTER JOIN`                                                              |
| **LIKE**                 | Pattern match                                     | `Name LIKE '[A-C]%[^0-9]'`                                                     |
| **LOAD**                 | (Deprecated — restore)                            | —                                                                              |
| **MERGE**                | Upsert                                            | `MERGE INTO Target USING Source ON … WHEN MATCHED THEN UPDATE …`               |
| **NATIONAL**             | Unicode types                                     | `nvarchar` (national character varying)                                        |
| **NOCHECK**              | Disable constraint check                          | `ALTER TABLE NOCHECK CONSTRAINT ALL`                                           |
| **NONCLUSTERED**         | Non-clustered index                               | `CREATE NONCLUSTERED INDEX …`                                                  |
| **NOT**                  | Negate                                            | `NOT EXISTS` / `NOT IN`                                                        |
| **NULL**                 | Null value                                        | `NULLIF(value1, value2)`                                                       |
| **NULLIF**               | Return NULL if equal                              | `NULLIF(EndDate, StartDate)`                                                   |
| **OF**                   | Part of syntax (e.g. FOR XML)                     | —                                                                              |
| **OFF**                  | Option off                                        | `SET QUOTED_IDENTIFIER OFF`                                                    |
| **OFFSETS**              | (Legacy fetch offsets)                            | —                                                                              |
| **ON**                   | Join condition / trigger timing                   | `ON a.ID = b.ID`                                                               |
| **OPEN**                 | Open cursor / open data source                    | `OPEN EmployeeCursor;`                                                         |
| **OPENDATASOURCE**       | Ad-hoc linked server                              | `SELECT * FROM OPENDATASOURCE('SQLNCLI', …)(Server=Remote).dbo.Table`          |
| **OPENQUERY**            | Pass-through query to linked server               | `SELECT * FROM OPENQUERY(LinkedSrv, 'SELECT …')`                               |
| **OPENROWSET**           | Ad-hoc data access                                | `SELECT * FROM OPENROWSET('MSDASQL', …)`                                       |
| **OPENXML**              | XML parsing to rowset                             | `OPENXML(@doc, '/root/row', 1) WITH (ID int)`                                  |
| **OPTION**               | Query hints                                       | `OPTION (RECOMPILE, MAXDOP 4)`                                                 |
| **OR**                   | Logical OR                                        | `WHERE Type = 'A' OR Type = 'B'`                                               |
| **ORDER**                | ORDER BY                                          | `ORDER BY Date DESC`                                                           |
| **OUTER**                | Outer join                                        | `RIGHT OUTER JOIN`                                                             |
| **OVER**                 | Window function                                   | `ROW_NUMBER() OVER (PARTITION BY Dept ORDER BY Salary DESC)`                   |
| **PERCENT**              | TOP … PERCENT                                     | `SELECT TOP 10 PERCENT …`                                                      |
| **PIVOT**                | Pivot rows to columns                             | `SELECT * FROM Sales PIVOT (SUM(Amount) FOR Month IN ([Jan],[Feb])) AS p`      |
| **PLAN**                 | Showplan options (rare)                           | —                                                                              |
| **PRECISION**            | Numeric precision                                 | `numeric(18,4)`                                                                |
| **PRIMARY**              | Primary key                                       | `PRIMARY KEY CLUSTERED`                                                        |
| **PRINT**                | Output message                                    | `PRINT 'Debug: ' + @var;`                                                      |
| **PROC / PROCEDURE**     | Create procedure                                  | `CREATE PROCEDURE dbo.GetReport …`                                             |
| **PUBLIC**               | Grant to public role                              | `GRANT EXECUTE TO PUBLIC;`                                                     |
| **RAISERROR**            | Raise custom error                                | `RAISERROR('Invalid value', 16, 1);`                                           |
| **READ**                 | Readtext / isolation                              | `SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED`                             |
| **READTEXT**             | Read text/image (deprecated)                      | —                                                                              |
| **RECONFIGURE**          | Apply sp_configure change                         | `RECONFIGURE;`                                                                 |
| **REFERENCES**           | Foreign key reference                             | `REFERENCES Departments(ID)`                                                   |
| **REPLICATION**          | Replication options                               | `WITH (NOT FOR REPLICATION)`                                                   |
| **RESTORE**              | Restore database/log                              | `RESTORE DATABASE Test FROM DISK = …`                                          |
| **RESTRICT**             | (Rare — constraint)                               | —                                                                              |
| **RETURN**               | Exit proc/function                                | `RETURN 0;`                                                                    |
| **REVERT**               | Revert execution context                          | `REVERT;`                                                                      |
| **REVOKE**               | Remove permission                                 | `REVOKE SELECT ON Customers FROM UserX;`                                       |
| **RIGHT**                | Right outer join                                  | `RIGHT JOIN`                                                                   |
| **ROLLBACK**             | Rollback transaction                              | `ROLLBACK TRANSACTION;`                                                        |
| **ROWCOUNT**             | @@ROWCOUNT / SET ROWCOUNT                         | `SET ROWCOUNT 100;`                                                            |
| **ROWGUIDCOL**           | Rowguid column property                           | `ROWGUIDCOL`                                                                   |
| **RULE**                 | (Deprecated bound rule)                           | —                                                                              |
| **SAVE**                 | Savepoint                                         | `SAVE TRANSACTION BeforeUpdate;`                                               |
| **SCHEMA**               | Schema                                            | `CREATE SCHEMA Sales;`                                                         |
| **SECURITYAUDIT**        | Security audit                                    | `CREATE DATABASE AUDIT SPECIFICATION …`                                        |
| **SELECT**               | Retrieve data                                     | `SELECT TOP 5 *`                                                               |
| **SEMANTICKEYPHRASETABLE**| Semantic search                                 | (Semantic search feature)                                                      |
| **SEMANTICSIMILARITYDETAILSTABLE** | Semantic similarity                        | (Semantic search feature)                                                      |
| **SEMANTICSIMILARITYTABLE** | Semantic similarity                            | (Semantic search feature)                                                      |
| **SESSION_USER**         | Current session user                              | `SELECT SESSION_USER;`                                                         |
| **SET**                  | Set variable / option                             | `SET NOCOUNT ON;`                                                              |
| **SETUSER**              | Impersonate (deprecated)                          | —                                                                              |
| **SHUTDOWN**             | Shutdown server                                   | `SHUTDOWN WITH NOWAIT;`                                                        |
| **SOME**                 | Synonym for ANY                                   | `WHERE Salary > SOME (SELECT …)`                                               |
| **STATISTICS**           | Create/update stats                               | `UPDATE STATISTICS Employees;`                                                 |
| **SYSTEM_USER**          | System login                                      | `SELECT SYSTEM_USER;`                                                          |
| **TABLE**                | Table DDL                                         | `CREATE TABLE …`                                                               |
| **TABLESAMPLE**          | Sample rows                                       | `FROM Orders TABLESAMPLE (10 PERCENT)`                                         |
| **TEXTSIZE**             | Set max text return size                          | `SET TEXTSIZE 2147483647;`                                                     |
| **THEN**                 | Part of CASE / trigger                            | `CASE WHEN … THEN …`                                                           |
| **TO**                   | Backup/restore to, grant to                       | `GRANT … TO User`                                                              |
| **TOP**                  | Limit rows                                        | `SELECT TOP 100 …`                                                             |
| **TRAN / TRANSACTION**   | Transaction                                       | `BEGIN TRANSACTION`                                                            |
| **TRIGGER**              | Create trigger                                    | `CREATE TRIGGER trg_AfterInsert …`                                             |
| **TRUNCATE**             | Fast table truncate                               | `TRUNCATE TABLE Staging;`                                                      |
| **TRY_CONVERT**          | Safe conversion                                   | `TRY_CONVERT(int, '123abc') → NULL`                                            |
| **TSEQUAL**              | (Timestamp compare — legacy)                      | —                                                                              |
| **UNION**                | Combine result sets                               | `UNION` / `UNION ALL`                                                          |
| **UNIQUE**               | Unique constraint/index                           | `UNIQUE NONCLUSTERED`                                                          |
| **UNPIVOT**              | Columns to rows                                   | `UNPIVOT (Amount FOR Month IN (Jan,Feb))`                                      |
| **UPDATE**               | Modify rows                                       | `UPDATE Products SET Price *= 1.1 WHERE …`                                     |
| **UPDATETEXT**           | Update text/image (deprecated)                    | —                                                                              |
| **USE**                  | Switch database                                   | `USE AdventureWorks;`                                                          |
| **USER**                 | Current user                                      | `USER`                                                                         |
| **VALUES**               | Insert values / table value constructor           | `VALUES (1,'A'), (2,'B')`                                                      |
| **VARYING**              | (Legacy varchar varying)                          | —                                                                              |
| **VIEW**                 | Create view                                       | `CREATE VIEW vw_ActiveOrders …`                                                |
| **WAITFOR**              | Delay / wait for time                             | `WAITFOR DELAY '00:00:05'`                                                     |
| **WHEN**                 | CASE / MERGE                                      | `WHEN MATCHED THEN …`                                                          |
| **WHERE**                | Filter rows                                       | `WHERE Date >= '20260101'`                                                     |
| **WHILE**                | Loop                                              | `WHILE @i <= 100 BEGIN … END`                                                  |
| **WITH**                 | CTE / table hint / option                         | `WITH cte AS (…) SELECT … FROM cte`                                            |
| **WITHIN GROUP**         | Ordered set functions (e.g. percentile)           | `PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY Salary)`                          |
| **WRITETEXT**            | Write text/image (deprecated)                     | —                                                                              |

### Quick Notes on Other Categories

- **ODBC Reserved Keywords** — mostly ANSI/ISO overlap (e.g. `ABSOLUTE`, `ACTION`, `ASSERTION`, `BIT`, `CHAR`, `DEC`, `DOMAIN`, `FLOAT`, `GLOBAL`, `INPUT`, `INT`, `MODULE`, `PAD`, `PARTIAL`, `REAL`, `SMALLINT`, etc.). Avoid for max compatibility with ODBC clients.
- **Future Reserved** — many SQL:standard words like `ARRAY`, `ATOMIC`, `CUBE`, `CUME_DIST`, `LATERAL`, `PERCENT_RANK`, `RECURSIVE`, `ROLLUP`, `WINDOW`, etc. — safe today but avoid as identifiers.

If you want deep examples for any specific group (e.g. window functions OVER/PARTITION/RANK, MERGE, PIVOT/UNPIVOT, APPLY, JSON functions, temporal table keywords like `PERIOD`, `SYSTEM_VERSIONING`, sequence, graph, etc.), just name the area — I can give focused examples with syntax. Happy coding!

<!-- examples:start -->
## More examples & practice

The note is a keyword reference. These examples show the keywords doing real work: ALL and ANY with their NULL traps, what happens when a reserved word is used as a name, WHILE and BREAK, WITHIN GROUP, and the DDL keywords in a safe script.

### Example 1 — ANY vs ALL, and the NULL trap
`ALL` means "true for every value in the subquery". `ANY` means "true for at least one". Sample data: Employees (Raj 90000, Kumar 65000, Anita 55000, Priya 70000, Vikram 60000) and Contractors paid 62000 and 68000.
```sql
CREATE TABLE Contractors (Name varchar(50), Salary decimal(10,2) NULL);
INSERT INTO Contractors VALUES ('Zed', 62000), ('Yan', 68000);

-- ANY: higher than at least one contractor (same as > MIN)
SELECT Name, Salary FROM Employees
WHERE Salary > ANY (SELECT Salary FROM Contractors)
ORDER BY Salary DESC;

-- ALL: higher than every contractor (same as > MAX)
SELECT Name, Salary FROM Employees
WHERE Salary > ALL (SELECT Salary FROM Contractors)
ORDER BY Salary DESC;
```
`> ANY` returns:

| Name | Salary |
|---|---|
| Raj | 90000.00 |
| Priya | 70000.00 |
| Kumar | 65000.00 |

`> ALL` returns:

| Name | Salary |
|---|---|
| Raj | 90000.00 |
| Priya | 70000.00 |

Now add a contractor whose salary is unknown:
```sql
INSERT INTO Contractors VALUES ('Xia', NULL);

SELECT Name FROM Employees WHERE Salary > ALL (SELECT Salary FROM Contractors);   -- 0 rows!

-- Fix: remove the NULLs from the subquery
SELECT Name FROM Employees
WHERE Salary > ALL (SELECT Salary FROM Contractors WHERE Salary IS NOT NULL);     -- Raj, Priya
```
**Why it matters:** with a NULL in the set, `Salary > ALL(...)` can never be TRUE, because the comparison with NULL is UNKNOWN. Also, ALL over an empty subquery is TRUE for every row.

### Example 2 — What happens when a keyword is used as a name
The note says reserved keywords need brackets. See the error, the three ways to fix it, and how to stay safe in dynamic SQL.
```sql
CREATE TABLE dbo.Reports (Id int, Order int);       -- ORDER is reserved
```
```text
Msg 156, Level 15, State 1, Line 1
Incorrect syntax near the keyword 'Order'.
```
```sql
-- 1. Brackets (works everywhere)
CREATE TABLE dbo.Reports (Id int, [Order] int, [Group] varchar(20));
INSERT INTO dbo.Reports VALUES (1, 7, 'North');
SELECT [Order], [Group] FROM dbo.Reports;

-- 2. Double quotes (only when QUOTED_IDENTIFIER is ON, the default)
SELECT "Order", "Group" FROM dbo.Reports;

-- 3. Best: choose names that are not keywords
EXEC sp_rename 'dbo.Reports.[Order]', 'OrderNo', 'COLUMN';
EXEC sp_rename 'dbo.Reports.[Group]', 'RegionName', 'COLUMN';

-- In dynamic SQL, let QUOTENAME add the brackets for you
DECLARE @col sysname = N'OrderNo';
DECLARE @sql nvarchar(max) = N'SELECT ' + QUOTENAME(@col) + N' FROM dbo.Reports;';
EXEC sys.sp_executesql @sql;
```
| Order | Group |
|---|---|
| 7 | North |

**Why it matters:** brackets fix the error, but every future query then has to remember them. Renaming is the long-term answer.

### Example 3 — WHILE, BREAK and a batched DELETE
`WHILE` and `BREAK` are flow-control keywords. A very common real use is deleting a huge table in small batches so the log and locks stay small.
```sql
DECLARE @deleted int = 1, @total int = 0;

WHILE 1 = 1
BEGIN
    DELETE TOP (5000) FROM dbo.AuditLog
    WHERE LogDate < DATEADD(YEAR, -2, GETDATE());

    SET @deleted = @@ROWCOUNT;          -- read it immediately, the next statement resets it
    IF @deleted = 0 BREAK;              -- nothing left to purge

    SET @total += @deleted;
    RAISERROR('Deleted %d rows so far', 0, 1, @total) WITH NOWAIT;   -- live progress message
END;

PRINT 'Done. Total deleted: ' + CAST(@total AS varchar(20));
```
```text
Deleted 5000 rows so far
Deleted 10000 rows so far
Deleted 12340 rows so far
Done. Total deleted: 12340
```
**Why it matters:** one `DELETE` of 12 million rows holds locks for a long time and can grow the transaction log enormously. Batches keep each transaction short.

### Example 4 — WITHIN GROUP for median and ordered lists
`WITHIN GROUP` appears in the keyword list. It supplies the ordering to percentile functions and `STRING_AGG`. Data: the five employees from Example 1 (IT has three, HR one, Finance one), with `DeptId` 1, 2, 3.
```sql
-- Median salary per department
SELECT DISTINCT DeptId,
       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY Salary) OVER (PARTITION BY DeptId) AS MedianSalary
FROM Employees
ORDER BY DeptId;

-- Names in salary order, as one string per department
SELECT DeptId,
       STRING_AGG(Name, ', ') WITHIN GROUP (ORDER BY Salary DESC) AS ByPayDesc
FROM Employees
GROUP BY DeptId
ORDER BY DeptId;
```
| DeptId | MedianSalary |
|---|---|
| 1 | 65000 |
| 2 | 55000 |
| 3 | 70000 |

| DeptId | ByPayDesc |
|---|---|
| 1 | Raj, Kumar, Vikram |
| 2 | Anita |
| 3 | Priya |

**Why it matters:** `WITHIN GROUP` is how you ask for "the middle value" or an ordered concatenation. There is no plain `ORDER BY` inside these aggregates.

### Example 5 — ADD, ALTER, DROP in a re-runnable migration script
The DDL keywords are easy to list and easy to misuse. A good migration can be run twice without failing.
```sql
-- ADD a column only if it is missing
IF COL_LENGTH('dbo.Employees', 'Bonus') IS NULL
    ALTER TABLE dbo.Employees ADD Bonus decimal(10,2) NOT NULL
        CONSTRAINT DF_Employees_Bonus DEFAULT (0);

-- ALTER an existing column
ALTER TABLE dbo.Employees ALTER COLUMN Name nvarchar(150) NOT NULL;

-- Put new objects in their own schema, owned by dbo
IF SCHEMA_ID('Reporting') IS NULL
    EXEC('CREATE SCHEMA Reporting AUTHORIZATION dbo');

-- DROP safely (SQL Server 2016+ syntax)
DROP VIEW IF EXISTS Reporting.vw_OldPayroll;
```
> [!TIP]
> A column with a DEFAULT constraint must have the constraint dropped before the column can be dropped. Name your constraints (as `DF_Employees_Bonus` above) so that is easy.

**Why it matters:** `CREATE SCHEMA` must be the first statement in a batch, so it is wrapped in `EXEC`. Small details like this are what make a script run cleanly in CI.

### Practice
1. Why does `SELECT * FROM Employees WHERE Salary > ALL (SELECT Salary FROM Contractors WHERE 1 = 0)` return every employee?
   **Answer:** ALL over an empty set is TRUE (there is no value that fails the comparison).
2. Rewrite `Salary > ALL (SELECT Salary FROM Contractors)` without ALL, and name one difference.
   **Answer:** `Salary > (SELECT MAX(Salary) FROM Contractors)`. MAX ignores NULLs, so it does not hit the NULL trap. An empty Contractors table gives NULL and returns no rows, while ALL would return every row.
3. Create a table with a column called `Select` and read it back.
   **Answer:** `CREATE TABLE dbo.T (Id int, [Select] varchar(10)); SELECT [Select] FROM dbo.T;`
<!-- examples:end -->
