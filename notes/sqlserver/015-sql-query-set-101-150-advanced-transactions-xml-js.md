<!-- part: Large Query Banks -->
# SQL Query Set 101–150 — Transactions, XML/JSON, Security, Triggers & Cursors
> From your notes · Sql server · updated 18 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Queries 101-150: transactions and locking, XML/JSON, security, triggers, cursors, DMVs, partitioning and advanced functions.

```mermaid
flowchart LR
    A["Queries 101-150"] --> B["13 Transactions and locking"]
    A --> C["14 XML and JSON"]
    A --> D["15 Security"]
    A --> E["16 Triggers"]
    A --> F["17 Cursors"]
    A --> G["18 Admin and DMVs"]
    A --> H["19 Partitioning"]
    A --> I["20 Data types and functions"]
    A --> J["21 Metadata"]
    A --> K["22 String and math"]
```

### Key points
- **Explicit transaction** - BEGIN TRAN ... COMMIT groups statements atomically.
- **TRY...CATCH** - rollback in CATCH when XACT_STATE or @@TRANCOUNT is above zero.
- **JSON/XML** - OPENJSON, JSON_VALUE, FOR JSON, FOR XML, nodes().
- **Security** - logins, users, roles, GRANT/DENY, least privilege.
- **Triggers** - AFTER vs INSTEAD OF with inserted/deleted tables.
- **Cursors** - row-by-row; use only when set-based is impossible.
- **DMVs** - sys.dm_exec_requests, sys.dm_os_wait_stats for live diagnostics.
- **Partitioning** - partition function plus scheme splits big tables (Enterprise).

### Quick example
```sql
DECLARE @j NVARCHAR(MAX) = N'[{"id":1,"name":"Asha"},{"id":2,"name":"Ravi"}]';
SELECT * FROM OPENJSON(@j) WITH (id INT '$.id', name NVARCHAR(50) '$.name');
-- id  name
-- 1   Asha
-- 2   Ravi
```

> [!TIP]
> If a cursor appears in an answer, be ready to explain the set-based rewrite; that is what interviewers check.
<!-- visual:end -->

Continuing from the previous section, here is the next batch of queries covering **Advanced Transactions, XML/JSON, Security, Triggers, Cursors, and Administration**.

### **Section 13: Transaction Control & Locking**

**101. Explicit Transaction**
```sql
BEGIN TRANSACTION;
    UPDATE Accounts SET Balance = Balance - 100 WHERE UserID = 1;
    UPDATE Accounts SET Balance = Balance + 100 WHERE UserID = 2;
COMMIT TRANSACTION;
```
*Explanation:* Groups multiple statements into a single atomic unit of work. Either all succeed or all fail.

**102. ROLLBACK on Error**
```sql
BEGIN TRY
    BEGIN TRANSACTION;
        INSERT INTO Orders (OrderID) VALUES (1);
        -- Simulate error
        SELECT 1/0;
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    ROLLBACK TRANSACTION;
    PRINT 'Rolled back due to error: ' + ERROR_MESSAGE();
END CATCH
```
*Explanation:* Ensures that if an error occurs mid-process, changes are undone.

**103. Transaction Savepoint**
```sql
BEGIN TRANSACTION TranA;
    INSERT INTO LogTable (Msg) VALUES ('Start');
    SAVE TRANSACTION SavePoint1;
    INSERT INTO LogTable (Msg) VALUES ('Step 2');
    -- Rollback to specific point
    ROLLBACK TRANSACTION SavePoint1;
COMMIT TRANSACTION TranA;
```
*Explanation:* Allows partial rollback within a transaction.

**104. Set Isolation Level (Read Uncommitted)**
```sql
SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;
SELECT * FROM Orders;
```
*Explanation:* Allows reading "dirty" data (uncommitted changes). Improves performance but risks inaccurate data.

**105. Set Isolation Level (Snapshot)**
```sql
ALTER DATABASE CompanyDB SET ALLOW_SNAPSHOT_ISOLATION ON;
SET TRANSACTION ISOLATION LEVEL SNAPSHOT;
SELECT * FROM Orders;
```
*Explanation:* Readers do not block writers. Uses row versioning in TempDB to show data as it existed at the start of the transaction.

**106. Using NOLOCK Hint**
```sql
SELECT * FROM Orders WITH (NOLOCK);
```
*Explanation:* Equivalent to `READ UNCOMMITTED` for a specific table. Commonly used in reporting queries to avoid blocking.

**107. Detecting Deadlocks (Trace Flag 1222)**
```sql
-- Run this to capture deadlock graphs in the error log
DBCC TRACEON (1222, -1);
```
*Explanation:* Enables detailed deadlock reporting in the SQL Server error log for troubleshooting.

**108. XACT_ABORT**
```sql
SET XACT_ABORT ON;
BEGIN TRANSACTION;
    INSERT INTO TableA VALUES (1);
    INSERT INTO TableB VALUES ('A'); -- Will fail if TableB expects INT
COMMIT TRANSACTION;
```
*Explanation:* When ON, if a T-SQL statement raises a run-time error, the entire transaction is terminated and rolled back automatically.

---

### **Section 14: XML and JSON Handling**

**109. Return Results as XML (RAW)**
```sql
SELECT FirstName, LastName FROM Employees FOR XML RAW;
```
*Explanation:* Returns rows as generic `<row>` elements.

**110. Return Results as XML (AUTO)**
```sql
SELECT FirstName, LastName FROM Employees FOR XML AUTO, ELEMENTS;
```
*Explanation:* Generates an XML tree with element names matching table/column names.

**111. Return Results as XML (PATH - Custom Structure)**
```sql
SELECT FirstName AS 'Name/First', LastName AS 'Name/Last'
FROM Employees
FOR XML PATH('Employee'), ROOT('Staff');
```
*Explanation:* Allows explicit nesting and root element definition.

**112. Parse XML Variable**
```sql
DECLARE @XMLData XML = '<Root><Employee Name="John"/></Root>';
SELECT T.C.value('@Name', 'VARCHAR(50)') AS Name
FROM @XMLData.nodes('/Root/Employee') AS T(C);
```
*Explanation:* Shreds XML data into relational rows using XQuery.

**113. Return Results as JSON (AUTO)**
```sql
SELECT FirstName, LastName FROM Employees FOR JSON AUTO;
```
*Explanation:* Formats query output as JSON text (SQL Server 2016+).

**114. Return Results as JSON (PATH)**
```sql
SELECT FirstName, LastName FROM Employees FOR JSON PATH, ROOT('Employees');
```
*Explanation:* Allows more control over JSON structure and includes a root element.

**115. OpenJSON (Parse JSON to Table)**
```sql
DECLARE @JSON NVARCHAR(MAX) = '[{"ID":1, "Name":"John"}, {"ID":2, "Name":"Jane"}]';
SELECT * FROM OPENJSON(@JSON) WITH (ID INT, Name VARCHAR(50));
```
*Explanation:* Parses JSON text into relational columns.

---

### **Section 15: Security & Permissions**

**116. Create a Role**
```sql
CREATE ROLE SalesRole;
```
*Explanation:* Creates a database role to group permissions.

**117. Add User to Role**
```sql
ALTER ROLE SalesRole ADD MEMBER AppUser;
```
*Explanation:* Grants the user all permissions assigned to the role.

**118. Grant Execute on Schema**
```sql
GRANT EXECUTE ON SCHEMA::dbo TO SalesRole;
```
*Explanation:* Allows execution of all stored procedures within the 'dbo' schema.

**119. Dynamic Data Masking (DDM)**
```sql
ALTER TABLE Employees
ALTER COLUMN PhoneNumber ADD MASKED WITH (FUNCTION = 'default()');
```
*Explanation:* Automatically masks sensitive data for users who do not have `UNMASK` permission.

**120. Row-Level Security (RLS) - Predicate**
```sql
CREATE SECURITY POLICY SalesFilter
ADD FILTER PREDICATE dbo.fn_SecurityPredicate(Region)
ON Sales
WITH (STATE = ON);
```
*Explanation:* Automatically filters rows returned to the user based on a predicate function.

**121. Transparent Data Encryption (TDE)**
```sql
CREATE MASTER KEY ENCRYPTION BY PASSWORD = 'StrongPassword';
CREATE CERTIFICATE TDECert WITH SUBJECT = 'TDE Certificate';
CREATE DATABASE ENCRYPTION KEY
WITH ALGORITHM = AES_256
ENCRYPTION BY SERVER CERTIFICATE TDECert;
ALTER DATABASE CompanyDB SET ENCRYPTION ON;
```
*Explanation:* Encrypts the database files (MDF/LDF) at rest.

---

### **Section 16: Triggers**

**122. AFTER Trigger (Audit Log)**
```sql
CREATE TRIGGER tr_AuditEmployees
ON Employees
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    INSERT INTO AuditLog (Action, LogTime)
    SELECT
        CASE WHEN DELETED.EmpID IS NULL THEN 'INSERT'
             WHEN INSERTED.EmpID IS NULL THEN 'DELETE'
             ELSE 'UPDATE' END,
        GETDATE()
    FROM INSERTED
    FULL OUTER JOIN DELETED ON INSERTED.EmpID = DELETED.EmpID;
END;
```
*Explanation:* Fires after the DML operation. Uses `INSERTED` and `DELETED` pseudo-tables.

**123. INSTEAD OF Trigger (Update View)**
```sql
CREATE TRIGGER tr_UpdateView
ON vw_ComplexView
INSTEAD OF UPDATE
AS
BEGIN
    UPDATE TableA SET ColA = i.ColA FROM TableA JOIN inserted i ON TableA.ID = i.ID;
END;
```
*Explanation:* Fires instead of the actual operation. Used to make non-updatable views updatable.

**124. DDL Trigger (Prevent Drop)**
```sql
CREATE TRIGGER tr_PreventDrop
ON DATABASE
FOR DROP_TABLE
AS
BEGIN
    PRINT 'Dropping tables is not allowed.';
    ROLLBACK;
END;
```
*Explanation:* Prevents structural changes to the database schema.

---

### **Section 17: Cursors (Row-by-Row Processing)**

**125. Simple Cursor**
```sql
DECLARE @Name VARCHAR(50);
DECLARE cur_Emp CURSOR FOR
SELECT FirstName FROM Employees;

OPEN cur_Emp;
FETCH NEXT FROM cur_Emp INTO @Name;

WHILE @@FETCH_STATUS = 0
BEGIN
    PRINT 'Processing: ' + @Name;
    FETCH NEXT FROM cur_Emp INTO @Name;
END

CLOSE cur_Emp;
DEALLOCATE cur_Emp;
```
*Explanation:* Iterates through a result set row by row. *Note: Cursors are generally bad for performance; set-based operations are preferred.*

**126. Fast Forward Cursor (Optimized)**
```sql
DECLARE cur_Fast CURSOR FAST_FORWARD FOR
SELECT EmpID FROM Employees;
```
*Explanation:* `FAST_FORWARD` is a read-only, forward-only cursor which offers the best performance for cursor operations.

---

### **Section 18: System Administration & DMVs**

**127. Check Active Connections**
```sql
SELECT session_id, status, login_time, host_name, program_name
FROM sys.dm_exec_sessions
WHERE is_user_process = 1;
```
*Explanation:* Shows who is connected to the server.

**128. Find Currently Running Queries**
```sql
SELECT session_id, text, wait_type, blocking_session_id
FROM sys.dm_exec_requests r
CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) t;
```
*Explanation:* Real-time view of what is executing right now.

**129. Check Index Fragmentation**
```sql
SELECT OBJECT_NAME(i.object_id) AS TableName, i.name AS IndexName,
       ps.avg_fragmentation_in_percent
FROM sys.dm_db_index_physical_stats(DB_ID(), NULL, NULL, NULL, 'LIMITED') ps
JOIN sys.indexes i ON ps.object_id = i.object_id AND ps.index_id = i.index_id
WHERE ps.avg_fragmentation_in_percent > 10;
```
*Explanation:* Determines if indexes need to be rebuilt or reorganized.

**130. Rebuild Index**
```sql
ALTER INDEX IX_Employees_LastName ON Employees REBUILD;
```
*Explanation:* Drops and recreates the index to eliminate fragmentation.

**131. Reorganize Index**
```sql
ALTER INDEX IX_Employees_LastName ON Employees REORGANIZE;
```
*Explanation:* Physically reorders leaf nodes. Less resource-intensive than rebuild; use for fragmentation < 30%.

**132. Check Disk Space Usage**
```sql
SELECT name, size/128.0 AS SizeMB, size/128.0 - CAST(FILEPROPERTY(name, 'SpaceUsed') AS INT)/128.0 AS FreeMB
FROM sys.database_files;
```
*Explanation:* Calculates free space inside database files.

**133. View Job History (SQL Agent)**
```sql
-- This queries the system tables in MSDB
SELECT top 10 j.name, h.run_date, h.run_time, h.run_status, h.message
FROM msdb.dbo.sysjobhistory h
JOIN msdb.dbo.sysjobs j ON h.job_id = j.job_id
ORDER BY h.run_date DESC, h.run_time DESC;
```
*Explanation:* Checks the history of automated maintenance jobs.

---

### **Section 19: Table Partitioning (Enterprise Feature)**

**134. Create Partition Function**
```sql
CREATE PARTITION FUNCTION pf_OrderDateRange (DATE)
AS RANGE RIGHT FOR VALUES ('2023-01-01', '2024-01-01');
```
*Explanation:* Defines the boundary values for how data is split.

**135. Create Partition Scheme**
```sql
CREATE PARTITION SCHEME ps_OrderDateRange
AS PARTITION pf_OrderDateRange
TO (FG_History, FG_Current, FG_Future);
```
*Explanation:* Maps the partitions defined in the function to physical filegroups.

**136. Create Partitioned Table**
```sql
CREATE TABLE PartitionedOrders (
    OrderID INT,
    OrderDate DATE
) ON ps_OrderDateRange(OrderDate);
```
*Explanation:* Places the table on the partition scheme.

**137. Switch Partition (Archiving)**
```sql
ALTER TABLE PartitionedOrders SWITCH PARTITION 1 TO OrdersArchive;
```
*Explanation:* Moves an entire partition of data to another table instantly (metadata operation). Extremely fast for archiving.

---

### **Section 20: Advanced Data Types & Functions**

**138. HierarchyID Example**
```sql
CREATE TABLE OrgStructure (
    Node HIERARCHYID PRIMARY KEY,
    EmployeeName VARCHAR(50)
);
INSERT INTO OrgStructure VALUES ('/', 'CEO'), ('/1/', 'VP'), ('/1/1/', 'Director');
```
*Explanation:* Built-in data type to store hierarchical relationships without recursion.

**139. Spatial Data (Geography Point)**
```sql
DECLARE @Loc GEOGRAPHY = GEOGRAPHY::Point(47.6062, -122.3321, 4326);
SELECT @Loc.STAsText();
```
*Explanation:* Stores latitude/longitude data.

**140. Spatial Data (Distance)**
```sql
DECLARE @PointA GEOGRAPHY = GEOGRAPHY::Point(0, 0, 4326);
DECLARE @PointB GEOGRAPHY = GEOGRAPHY::Point(0, 1, 4326);
SELECT @PointA.STDistance(@PointB);
```
*Explanation:* Calculates distance between two geographic points in meters.

**141. Sequence Object**
```sql
CREATE SEQUENCE Seq_InvoiceID
    START WITH 1000
    INCREMENT BY 1;

SELECT NEXT VALUE FOR Seq_InvoiceID;
```
*Explanation:* An alternative to IDENTITY that is not tied to a specific table (e.g., generating IDs across multiple tables).

**142. GUID Primary Key (NEWSEQUENTIALID)**
```sql
CREATE TABLE GlobalUsers (
    UserID UNIQUEIDENTIFIER DEFAULT NEWSEQUENTIALID() PRIMARY KEY,
    Name VARCHAR(50)
);
```
*Explanation:* Generates GUIDs that are sequential, which reduces index fragmentation compared to `NEWID()`.

---

### **Section 21: Metadata & Dynamic Management**

**143. Search All Columns for a Name**
```sql
SELECT Table_Name, Column_Name
FROM INFORMATION_SCHEMA.COLUMNS
WHERE COLUMN_NAME LIKE '%Email%';
```
*Explanation:* Finds all tables containing a specific column name.

**144. View Table Dependencies**
```sql
SELECT referencing_id, referencing_entity_name
FROM sys.dm_sql_referencing_entities('dbo.Employees', 'OBJECT');
```
*Explanation:* Finds all procedures/views that rely on the Employees table.

**145. Get Definition of an Object**
```sql
SELECT OBJECT_DEFINITION(OBJECT_ID('sp_GetEmployee')) AS SourceCode;
```
*Explanation:* Retrieves the SQL text for a stored procedure or view.

**146. Using sp_WhoIsActive**
```sql
EXEC sp_WhoIsActive @get_plans = 1;
```
*Explanation:* (Requires installation) The gold standard community script for monitoring active queries and blocking.

---

### **Section 22: Advanced String & Math**

**147. STUFF Function (Remove/Insert)**
```sql
-- Remove first character
SELECT STUFF('ABCDE', 1, 1, ''); -- Result: BCDE
```
*Explanation:* Deletes a specified length of characters and inserts another set.

**148. PIVOT with Dynamic Columns (Concept)**
*Note: Dynamic SQL is required for unknown column headers.*
```sql
DECLARE @cols NVARCHAR(MAX);
SELECT @cols = STRING_AGG(QUOTENAME(Year), ',') FROM (SELECT DISTINCT Year FROM Sales) t;
-- Then use @cols inside a dynamic PIVOT query.
```
*Explanation:* Handling PIVOT when the column headers are not known in advance.

**149. Mathematical Functions**
```sql
SELECT ABS(-10), CEILING(10.1), FLOOR(10.9), ROUND(10.567, 2);
```
*Explanation:* Absolute value, round up, round down, and round to precision.

**150. Format Currency**
```sql
SELECT FORMAT(1234567.89, 'C', 'en-US');
```
*Explanation:* Formats numbers as currency string based on locale.

---

To reach the full **250+ query** target, I can continue with **Cubes, Replication, Clustering concepts, SQL Agent Jobs, and specific Analytical scenarios**. 

Would you like me to continue with the next section?

<!-- examples:start -->
## More examples & practice

The note lists short snippets for transactions, JSON, security, triggers and cursors. These examples make the half-finished ones complete and runnable (row-level security, the transaction pattern with `XACT_STATE`), show what the output looks like, and compare a cursor with its set-based rewrite.

Sample tables used here (`Departments`, `Employees`) follow this shape:
`Departments(DeptId, DeptName)` with IT, HR, Sales, and `Employees(EmpId, Name, DeptId, ManagerId, Salary, HireDate)` with Asha, Ravi, Meena in IT (1), Kiran in HR (2), Sunil and Tara in Sales (3).

### Example 1 — A transaction that cleans up after itself
Query 102 rolls back unconditionally. In real code the transaction may already be gone when `CATCH` runs, so check `XACT_STATE()`. This example uses a `CHECK` constraint to force a failure halfway through.
```sql
CREATE TABLE dbo.Accounts (
    AccountId INT PRIMARY KEY,
    Owner     VARCHAR(50) NOT NULL,
    Balance   DECIMAL(10,2) NOT NULL
        CONSTRAINT CK_Accounts_Balance CHECK (Balance >= 0)
);
INSERT INTO dbo.Accounts VALUES (1, 'Asha', 500), (2, 'Ravi', 200);

SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;
        UPDATE dbo.Accounts SET Balance = Balance + 600 WHERE AccountId = 2;  -- succeeds
        UPDATE dbo.Accounts SET Balance = Balance - 600 WHERE AccountId = 1;  -- breaks the CHECK
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;   -- 1 = can commit, -1 = doomed, 0 = no transaction
    SELECT ERROR_NUMBER() AS ErrNo, ERROR_MESSAGE() AS ErrMsg;
END CATCH;

SELECT * FROM dbo.Accounts;
```
| ErrNo | ErrMsg |
|---|---|
| 547 | The UPDATE statement conflicted with the CHECK constraint "CK_Accounts_Balance". The conflict occurred in database "...", table "dbo.Accounts", column 'Balance'. |

| AccountId | Owner | Balance |
|---|---|---|
| 1 | Asha | 500.00 |
| 2 | Ravi | 200.00 |

**Why it matters:** The first `UPDATE` really ran, yet Ravi still has 200. That is the "all or nothing" rule in action. In a `CATCH` block use `THROW;` (instead of the `SELECT`) when you want the caller to see the error.

### Example 2 — Readers that do not block writers
Queries 104 to 106 mention dirty reads and snapshot isolation. This two-session script shows the real difference between the default behavior and `READ_COMMITTED_SNAPSHOT`.
```sql
-- One-time setup (needs exclusive access, so ROLLBACK IMMEDIATE disconnects other sessions)
ALTER DATABASE CompanyDB SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE;

-- Session A: change a row but do not commit yet
BEGIN TRANSACTION;
UPDATE dbo.Employees SET Salary = 95000 WHERE EmpId = 1;

-- Session B: an ordinary SELECT
SELECT Salary FROM dbo.Employees WHERE EmpId = 1;
```
```text
Session B (READ_COMMITTED_SNAPSHOT ON):   returns 90000.00 immediately (the last committed value)
Session B (default READ COMMITTED):       waits until session A commits or rolls back
```
```sql
-- Session A
COMMIT TRANSACTION;
-- Session B again now returns 95000.00
```
> [!WARNING]
> `NOLOCK` also avoids the wait, but it can return uncommitted rows, rows twice, or skip rows. Row versioning gives you a consistent committed value instead, at the cost of extra TempDB usage.

**Why it matters:** Turning on `READ_COMMITTED_SNAPSHOT` is often the cheapest fix for "reports block the app" without touching any query.

### Example 3 — JSON in and out: nested arrays
Queries 113 to 115 are flat. Real payloads are nested. First, shred an order with a `lines` array:
```sql
DECLARE @j NVARCHAR(MAX) = N'{"orderId":101,"customer":"Acme",
  "lines":[{"sku":"A1","qty":2},{"sku":"B7","qty":1}]}';

SELECT JSON_VALUE(@j, '$.orderId') AS OrderId, l.sku, l.qty
FROM OPENJSON(@j, '$.lines')
     WITH (sku VARCHAR(10) '$.sku', qty INT '$.qty') AS l
WHERE ISJSON(@j) = 1;
```
| OrderId | sku | qty |
|---|---|---|
| 101 | A1 | 2 |
| 101 | B7 | 1 |

Now go the other way: one JSON document with each department holding an array of its employees.
```sql
SELECT d.DeptName AS name,
       (SELECT e.Name AS name, e.Salary AS salary
        FROM dbo.Employees e
        WHERE e.DeptId = d.DeptId
        ORDER BY e.Name
        FOR JSON PATH) AS employees
FROM dbo.Departments d
ORDER BY d.DeptName
FOR JSON PATH;
```
```json
[
  { "name": "HR",    "employees": [ { "name": "Kiran", "salary": 55000.00 } ] },
  { "name": "IT",    "employees": [ { "name": "Asha",  "salary": 90000.00 },
                                    { "name": "Meena", "salary": 70000.00 },
                                    { "name": "Ravi",  "salary": 70000.00 } ] },
  { "name": "Sales", "employees": [ { "name": "Sunil", "salary": 60000.00 },
                                    { "name": "Tara",  "salary": 50000.00 } ] }
]
```
(SQL Server returns this on one line; it is formatted here for reading.)

**Why it matters:** A `FOR JSON PATH` subquery inside another `FOR JSON` query is embedded as real JSON, not as an escaped string. A department with no employees would simply omit the `employees` property.

### Example 4 — Row-level security, start to finish
Query 120 shows `CREATE SECURITY POLICY` but not the predicate function it refers to. Here is the full working setup: users only see employees of the department stored in their session context.
```sql
CREATE SCHEMA Security;
GO
CREATE FUNCTION Security.fn_DeptFilter(@DeptId INT)
RETURNS TABLE
WITH SCHEMABINDING
AS
RETURN SELECT 1 AS IsAllowed
       WHERE @DeptId = CAST(SESSION_CONTEXT(N'DeptId') AS INT);
GO
CREATE SECURITY POLICY Security.EmployeeDeptPolicy
    ADD FILTER PREDICATE Security.fn_DeptFilter(DeptId) ON dbo.Employees
    WITH (STATE = ON);
GO

-- The application sets this once per connection (read-only so queries cannot change it)
EXEC sp_set_session_context @key = N'DeptId', @value = 1, @read_only = 1;
SELECT Name FROM dbo.Employees ORDER BY EmpId;
```
| Name |
|---|
| Asha |
| Ravi |
| Meena |

A connection that set `DeptId = 2` sees only Kiran, and one that never set it sees no rows at all (the predicate is not true). When you finish, clean up so the other examples see all rows again:
```sql
DROP SECURITY POLICY Security.EmployeeDeptPolicy;
DROP FUNCTION Security.fn_DeptFilter;
```
(While testing you can also use `ALTER SECURITY POLICY Security.EmployeeDeptPolicy WITH (STATE = OFF);`.)

> [!IMPORTANT]
> Row-level security is only as strong as the way the context value is set. If end users can run their own SQL on the same login, they can set the value themselves. Set it in the app's connection code with `@read_only = 1`, or derive it from `USER_NAME()` and a mapping table.

**Why it matters:** The filter is applied by the engine to every `SELECT`, `UPDATE` and `DELETE`, so no query can forget the `WHERE DeptId = ...`.

### Example 5 — An audit trigger that handles many rows
Query 122 logs the action but not what changed. This trigger records old and new salary, ignores updates to other columns, and works when one statement updates several rows.
```sql
CREATE TABLE dbo.SalaryAudit (
    AuditId   INT IDENTITY PRIMARY KEY,
    EmpId     INT NOT NULL,
    OldSalary DECIMAL(10,2) NOT NULL,
    NewSalary DECIMAL(10,2) NOT NULL,
    ChangedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    ChangedBy SYSNAME   NOT NULL DEFAULT SUSER_SNAME()
);
GO
CREATE OR ALTER TRIGGER dbo.trg_Employees_SalaryAudit
ON dbo.Employees
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE(Salary) RETURN;           -- skip if Salary was not in the SET list

    INSERT dbo.SalaryAudit (EmpId, OldSalary, NewSalary)
    SELECT i.EmpId, d.Salary, i.Salary
    FROM inserted i
    JOIN deleted  d ON d.EmpId = i.EmpId    -- pair old and new version of each row
    WHERE i.Salary <> d.Salary;
END
GO

UPDATE dbo.Employees SET Salary = Salary + 5000 WHERE DeptId = 1;   -- 3 rows, 1 statement
UPDATE dbo.Employees SET Name = 'Kiran K' WHERE EmpId = 4;          -- no audit row

SELECT EmpId, OldSalary, NewSalary FROM dbo.SalaryAudit ORDER BY EmpId;
```
| EmpId | OldSalary | NewSalary |
|---|---|---|
| 1 | 90000.00 | 95000.00 |
| 2 | 70000.00 | 75000.00 |
| 3 | 70000.00 | 75000.00 |

**Why it matters:** A trigger fires once per statement, not once per row. Always treat `inserted` and `deleted` as sets. Code like `SELECT @x = Salary FROM inserted` silently breaks on multi-row updates.

### Example 6 — Cursor versus set-based rewrite
The note says cursors are slow and that interviewers want the rewrite. Here both versions give Sales a 5% raise.
```sql
-- Version A: cursor, one UPDATE per row
DECLARE @EmpId INT, @Salary DECIMAL(10,2);
DECLARE cur CURSOR LOCAL FAST_FORWARD FOR
    SELECT EmpId, Salary FROM dbo.Employees WHERE DeptId = 3;
OPEN cur;
FETCH NEXT FROM cur INTO @EmpId, @Salary;
WHILE @@FETCH_STATUS = 0
BEGIN
    UPDATE dbo.Employees SET Salary = @Salary * 1.05 WHERE EmpId = @EmpId;
    FETCH NEXT FROM cur INTO @EmpId, @Salary;
END
CLOSE cur;
DEALLOCATE cur;

-- Version B: one set-based statement (run only ONE of A or B)
UPDATE dbo.Employees SET Salary = Salary * 1.05 WHERE DeptId = 3;
```
Both leave the same data:

| Name | Salary |
|---|---|
| Sunil | 63000.00 |
| Tara | 52500.00 |

**Why it matters:** Version B is one statement and one plan; version A is a loop of separate statements. With 100,000 rows the cursor is often tens or hundreds of times slower. A cursor is only reasonable when each row needs something that cannot be set-based, such as calling a procedure per row.

### Practice
1. Read the city from `{"name":"Asha","address":{"city":"Chennai"}}` using T-SQL.
   **Answer:** `SELECT JSON_VALUE(N'{"name":"Asha","address":{"city":"Chennai"}}', '$.address.city');` returns `Chennai`.
2. You run `BEGIN TRAN; BEGIN TRAN; ROLLBACK;`. What is `@@TRANCOUNT` afterwards?
   **Answer:** 0. A `ROLLBACK` without a name rolls back all nesting levels. Only `COMMIT` decrements one level at a time.
3. Create a sequence that starts at 1000 and use it as the default for an `Invoice` key.
   **Answer:**
   ```sql
   CREATE SEQUENCE dbo.seq_Invoice START WITH 1000 INCREMENT BY 1;
   CREATE TABLE dbo.Invoice (
       InvoiceId INT NOT NULL CONSTRAINT DF_Invoice_Id DEFAULT (NEXT VALUE FOR dbo.seq_Invoice) PRIMARY KEY,
       Total DECIMAL(10,2) NOT NULL);
   INSERT dbo.Invoice (Total) VALUES (99.50);   -- InvoiceId = 1000
   ```
<!-- examples:end -->
