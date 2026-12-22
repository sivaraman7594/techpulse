<!-- part: Large Query Banks -->
# SQL Query Set 151–205 — Agent Jobs, Temporal Tables, CDC, Full-Text & Query Store
> From your notes · Sql server · updated 18 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Queries 151-205: automation and platform features - SQL Agent, temporal tables, CDC, full-text, Query Store, Service Broker, ETL loading, graph tables and maintenance.

```mermaid
flowchart LR
    A["Queries 151-205"] --> B["23 SQL Agent"]
    A --> C["24 Temporal tables"]
    A --> D["25 CDC"]
    A --> E["26 Full-text search"]
    A --> F["27 Query Store"]
    A --> G["28 Service Broker"]
    A --> H["29 Data loading and ETL"]
    A --> I["30 Graph tables"]
    A --> J["31 Maintenance"]
    A --> K["32-33 Business and metadata"]
```

### Key points
- **SQL Agent job** - sp_add_job, sp_add_jobstep, sp_add_jobschedule in msdb.
- **Temporal table** - SYSTEM_VERSIONING keeps row history; query with FOR SYSTEM_TIME AS OF.
- **CDC** - reads the log to capture row changes for ETL.
- **Full-text** - CONTAINS and FREETEXT beat LIKE for word search.
- **Query Store** - records plans and runtime stats; find regressions and force a plan.
- **Service Broker** - queued asynchronous messaging inside the database.
- **Graph** - NODE and EDGE tables with MATCH.
- **Maintenance** - DBCC CHECKDB, index rebuild/reorganize, statistics update.

### Quick example
```sql
SELECT * FROM Employees
FOR SYSTEM_TIME AS OF '2026-01-01T00:00:00';
-- EmpID  Name  Salary
-- 1      Asha  70000   (value as of 1 Jan 2026)
```

> [!TIP]
> Know the difference: temporal tables keep history inside the table; CDC publishes changes to change tables for downstream consumers.
<!-- visual:end -->

Continuing from the previous sections, here is the next batch of queries covering **SQL Agent Jobs, Temporal Tables, Change Data Capture, Full-Text Search, Query Store, and advanced Business Logic scenarios**.

### **Section 23: SQL Server Agent & Automation**

**151. Create a Job Category**
```sql
USE msdb;
EXEC sp_add_category @class=N'JOB', @type=N'LOCAL', @name=N'Maintenance Jobs';
```
*Explanation:* Organizes jobs in the SQL Server Agent list for better management.

**152. Create a SQL Agent Job**
```sql
USE msdb;
EXEC sp_add_job @job_name=N'Nightly Backup', @enabled=1, @description=N'Performs full backup daily';
```
*Explanation:* The first step in automation is creating the container for the job.

**153. Add a Job Step (T-SQL)**
```sql
EXEC sp_add_jobstep @job_name=N'Nightly Backup', 
    @step_name=N'Backup Database', 
    @subsystem=N'TSQL', 
    @command=N'BACKUP DATABASE CompanyDB TO DISK = ''C:\Backups\CompanyDB.bak''';
```
*Explanation:* Defines the actual logic executed inside the job.

**154. Add a Job Schedule**
```sql
EXEC sp_add_schedule @schedule_name=N'Daily at 2AM', 
    @freq_type=4, -- Daily
    @freq_interval=1, 
    @active_start_time=20000; -- 02:00:00 AM
```
*Explanation:* Defines when the job runs. Time is formatted as HHMMSS (integer).

**155. Attach Schedule to Job**
```sql
EXEC sp_attach_schedule @job_name=N'Nightly Backup', @schedule_name=N'Daily at 2AM';
```
*Explanation:* Links the schedule definition to the specific job.

**156. Add Notification Operator**
```sql
EXEC sp_add_operator @name=N'DBA Team', @email_address=N'dba@company.com';
EXEC sp_update_job @job_name=N'Nightly Backup', @notify_level_email=2, @notify_email_operator_name=N'DBA Team';
```
*Explanation:* Sends an email if the job fails (level 2). Requires Database Mail to be configured.

---

### **Section 24: Temporal Tables (History Tracking)**

**157. Create System-Versioned Temporal Table**
```sql
CREATE TABLE ProductHistory (
    ProductID INT PRIMARY KEY,
    Price DECIMAL(10,2),
    ValidFrom DATETIME2 GENERATED ALWAYS AS ROW START HIDDEN DEFAULT SYSUTCDATETIME(),
    ValidTo DATETIME2 GENERATED ALWAYS AS ROW END HIDDEN DEFAULT CONVERT(DATETIME2, '9999-12-31 23:59:59'),
    PERIOD FOR SYSTEM_TIME (ValidFrom, ValidTo)
)
WITH (SYSTEM_VERSIONING = ON);
```
*Explanation:* Automatically manages history. SQL Server creates a separate history table in the background.

**158. Query Point-in-Time History**
```sql
SELECT * FROM ProductHistory
FOR SYSTEM_TIME AS OF '2023-01-01 10:00:00';
```
*Explanation:* Allows you to see exactly what the data looked like at a specific past moment without manual audit logs.

**159. Query All History**
```sql
SELECT * FROM ProductHistory
FOR SYSTEM_TIME FROM '2023-01-01' TO '2023-12-31';
```
*Explanation:* Retrieves all versions of rows that were active during a specific time range.

---

### **Section 25: Change Data Capture (CDC)**

**160. Enable CDC at Database Level**
```sql
USE CompanyDB;
EXEC sys.sp_cdc_enable_db;
```
*Explanation:* Enables the CDC feature which reads the transaction log to track changes.

**161. Enable CDC for a Table**
```sql
EXEC sys.sp_cdc_enable_table 
    @source_schema = 'dbo', 
    @source_name = 'Employees', 
    @role_name = NULL; -- NULL allows all users to access change data
```
*Explanation:* Starts capturing INSERT, UPDATE, and DELETE operations for the Employees table.

**162. Query CDC Changes**
```sql
DECLARE @from_lsn BINARY(10), @to_lsn BINARY(10);
SET @from_lsn = sys.fn_cdc_get_min_lsn('dbo_Employees');
SET @to_lsn = sys.fn_cdc_get_max_lsn();

SELECT * FROM cdc.fn_cdc_get_all_changes_dbo_Employees(@from_lsn, @to_lsn, 'all');
```
*Explanation:* Retrieves the actual change records captured by CDC.

---

### **Section 26: Full-Text Search**

**163. Create Full-Text Catalog**
```sql
CREATE FULLTEXT CATALOG ft_catalog AS DEFAULT;
```
*Explanation:* A container for full-text indexes.

**164. Create Full-Text Index**
```sql
CREATE FULLTEXT INDEX ON Products(Description)
KEY INDEX PK_Products
ON ft_catalog
WITH CHANGE_TRACKING AUTO;
```
*Explanation:* Creates an index specifically for text searching on the 'Description' column.

**165. Search using CONTAINS**
```sql
SELECT * FROM Products 
WHERE CONTAINS(Description, '"red" AND "bike"');
```
*Explanation:* Performs a precise text match using the full-text index, supporting boolean operators.

**166. Search using FREETEXT**
```sql
SELECT * FROM Products 
WHERE FREETEXT(Description, 'cycling accessories');
```
*Explanation:* Matches based on meaning, not just exact words (fuzzy matching).

---

### **Section 27: Query Store (Performance Tuning)**

**167. Enable Query Store**
```sql
ALTER DATABASE CompanyDB SET QUERY_STORE = ON;
ALTER DATABASE CompanyDB SET QUERY_STORE (OPERATION_MODE = READ_WRITE);
```
*Explanation:* Enables the "black box" recording of query execution plans and runtime stats.

**168. Identify Regressed Queries**
```sql
SELECT q.query_id, qt.query_sql_text, p.plan_id, rs.avg_duration
FROM sys.query_store_query q
JOIN sys.query_store_query_text qt ON q.query_text_id = qt.query_text_id
JOIN sys.query_store_plan p ON q.query_id = p.query_id
JOIN sys.query_store_runtime_stats rs ON p.plan_id = rs.plan_id
WHERE rs.last_execution_time > DATEADD(HOUR, -1, GETUTCDATE())
ORDER BY rs.avg_duration DESC;
```
*Explanation:* Finds queries that have slowed down or changed plans recently.

**169. Force a Specific Execution Plan**
```sql
EXEC sp_query_store_force_plan @query_id = 55, @plan_id = 102;
```
*Explanation:* Manually forces the optimizer to use a specific saved plan ID. Critical for fixing parameter sniffing issues without changing code.

---

### **Section 28: Service Broker (Asynchronous Processing)**

**170. Create Message Type**
```sql
CREATE MESSAGE TYPE [//CompanyDB/RequestMessage] VALIDATION = WELL_FORMED_XML;
```
*Explanation:* Defines the format of messages sent between services.

**171. Create Contract**
```sql
CREATE CONTRACT [//CompanyDB/SampleContract]
    ([//CompanyDB/RequestMessage] SENT BY INITIATOR);
```
*Explanation:* Defines which message types can be sent by which party (Initiator or Target).

**172. Create Queue**
```sql
CREATE QUEUE RequestQueue WITH STATUS = ON;
```
*Explanation:* Storage for messages.

**173. Create Service**
```sql
CREATE SERVICE [//CompanyDB/InitiatorService] ON QUEUE RequestQueue ([//CompanyDB/SampleContract]);
```
*Explanation:* The endpoint that sends or receives messages.

---

### **Section 29: Advanced Data Loading & ETL**

**174. BULK INSERT from File**
```sql
BULK INSERT Employees FROM 'C:\Data\Employees.csv'
WITH (
    FIELDTERMINATOR = ',',
    ROWTERMINATOR = '\n',
    FIRSTROW = 2
);
```
*Explanation:* High-speed loading of data from a text file.

**175. OPENROWSET (Ad Hoc Query)**
```sql
SELECT * FROM OPENROWSET(
    'Microsoft.ACE.OLEDB.12.0',
    'Excel 12.0;Database=C:\Data\Sales.xlsx',
    'SELECT * FROM [Sheet1$]'
);
```
*Explanation:* Queries data from external sources (Excel, other DBs) without creating a linked server.

**176. SELECT INTO (Create Table on Fly)**
```sql
SELECT * INTO Employees_Backup FROM Employees WHERE 1=0;
```
*Explanation:* Creates a new table based on the schema of the SELECT statement. Does not copy constraints/keys.

**177. INSERT with OUTPUT Clause**
```sql
INSERT INTO Employees (FirstName, LastName)
OUTPUT inserted.EmpID, inserted.FirstName
VALUES ('Sarah', 'Connor');
```
*Explanation:* Returns the data that was just inserted (useful for retrieving Identity values).

**178. DELETE with OUTPUT**
```sql
DELETE FROM Employees
OUTPUT deleted.* INTO Employees_Archive
WHERE Active = 0;
```
*Explanation:* Archives deleted rows to another table in a single atomic statement.

---

### **Section 30: Graph Database (SQL 2017+)**

**179. Create Node Table**
```sql
CREATE TABLE Person (
    ID INT PRIMARY KEY,
    Name VARCHAR(50)
) AS NODE;
```
*Explanation:* Represents an entity in a graph database structure.

**180. Create Edge Table**
```sql
CREATE TABLE FriendOf AS EDGE;
```
*Explanation:* Represents a relationship between two nodes.

**181. Insert into Edge Table**
```sql
-- Assuming $node_id is implicitly generated for Person table
INSERT INTO FriendOf VALUES ((SELECT $node_id FROM Person WHERE ID=1), (SELECT $node_id FROM Person WHERE ID=2));
```
*Explanation:* Links Person 1 to Person 2.

**182. Graph Match Query**
```sql
SELECT P1.Name, P2.Name
FROM Person P1, FriendOf F, Person P2
WHERE MATCH(P1-(F)->P2);
```
*Explanation:* Uses the specialized `MATCH` syntax to traverse relationships.

---

### **Section 31: Maintenance & Integrity**

**183. Update Statistics (Full Scan)**
```sql
UPDATE STATISTICS Employees WITH FULLSCAN;
```
*Explanation:* Forces recalculation of data distribution statistics to ensure the query optimizer has accurate info.

**184. DBCC CHECKCONSTRAINTS**
```sql
DBCC CHECKCONSTRAINTS ('Employees');
```
*Explanation:* Checks integrity of constraints. Useful after disabling a constraint and re-enabling it.

**185. Shrink Database File**
```sql
DBCC SHRINKFILE (CompanyDB_Data, 100); -- Shrink to 100MB
```
*Explanation:* Releases free space back to the OS. **Warning:** This causes massive index fragmentation; avoid unless necessary.

**186. Set Database Offline/Online**
```sql
ALTER DATABASE CompanyDB SET OFFLINE;
ALTER DATABASE CompanyDB SET ONLINE;
```
*Explanation:* Takes the database offline for maintenance or moves files.

---

### **Section 32: Common Business Logic Scenarios**

**187. Generate Date Series (Recursive CTE)**
```sql
DECLARE @StartDate DATE = '2023-01-01';
DECLARE @EndDate DATE = '2023-12-31';

WITH DateSeries AS (
    SELECT @StartDate AS DateVal
    UNION ALL
    SELECT DATEADD(DAY, 1, DateVal)
    FROM DateSeries
    WHERE DateVal < @EndDate
)
SELECT * FROM DateSeries OPTION (MAXRECURSION 0);
```
*Explanation:* Generates a calendar table on the fly without needing a physical calendar table.

**188. Running Total (Correlated Subquery - Slow)**
```sql
SELECT OrderID, OrderDate, Amount,
    (SELECT SUM(Amount) FROM Orders O2 WHERE O2.OrderID <= O1.OrderID) AS RunningTotal
FROM Orders O1;
```
*Explanation:* Older method for running totals. Very slow on large datasets. Window functions are preferred.

**189. Gaps and Islands Problem (Find missing IDs)**
```sql
WITH Islands AS (
    SELECT ID, ID - ROW_NUMBER() OVER (ORDER BY ID) AS grp
    FROM SequenceTable
)
SELECT MIN(ID) AS RangeStart, MAX(ID) AS RangeEnd
FROM Islands
GROUP BY grp;
```
*Explanation:* Advanced technique to group consecutive numbers and find gaps in sequences.

**190. Delete Duplicates (Keep one)**
```sql
WITH CTE_Dups AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY Email ORDER BY EmpID) AS rn
    FROM Employees
)
DELETE FROM CTE_Dups WHERE rn > 1;
```
*Explanation:* Efficiently removes duplicate rows based on a column (Email), keeping the one with the lowest ID.

**191. Find Duplicate Emails**
```sql
SELECT Email, COUNT(*)
FROM Employees
GROUP BY Email
HAVING COUNT(*) > 1;
```
*Explanation:* Standard query to identify duplicates.

**192. Compare Two Tables (Except)**
```sql
(SELECT * FROM TableA)
EXCEPT
(SELECT * FROM TableB);
```
*Explanation:* Returns rows in TableA that do not exist in TableB.

**193. Compare Two Tables (Intersect)**
```sql
(SELECT * FROM TableA)
INTERSECT
(SELECT * FROM TableB);
```
*Explanation:* Returns rows that exist in both tables.

**194. Pivot Dynamic Columns (Complete Example)**
```sql
DECLARE @cols NVARCHAR(MAX), @sql NVARCHAR(MAX);
SELECT @cols = STRING_AGG(QUOTENAME(Year), ',') FROM (SELECT DISTINCT YEAR(OrderDate) AS Year FROM Orders) t;

SET @sql = 'SELECT * FROM 
            (SELECT CustomerID, YEAR(OrderDate) AS Yr, Amount FROM Orders) src 
            PIVOT (SUM(Amount) FOR Yr IN (' + @cols + ')) p';

EXEC sp_executesql @sql;
```
*Explanation:* Automatically pivots data even when column headers are unknown.

**195. Calculate Median**
```sql
SELECT DISTINCT Salary, PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY Salary) OVER () AS Median
FROM Employees;
```
*Explanation:* Uses a window function to calculate the statistical median.

---

### **Section 33: Miscellaneous & Metadata**

**196. Get Server Name**
```sql
SELECT @@SERVERNAME;
```
*Explanation:* Returns the name of the server instance.

**197. Get Identity Seed Value**
```sql
SELECT IDENT_SEED('Employees'), IDENT_INCR('Employees');
```
*Explanation:* Checks the starting value and increment setting for an identity column.

**198. Reset Identity Seed**
```sql
DBCC CHECKIDENT ('Employees', RESEED, 0);
```
*Explanation:* Resets the identity counter. Next insert will be 1 (assuming increment is 1).

**199. Check Database Compatibility Level**
```sql
SELECT name, compatibility_level FROM sys.databases;
```
*Explanation:* Determines which SQL features are supported. Critical after upgrades.

**200. Set Compatibility Level**
```sql
ALTER DATABASE CompanyDB SET COMPATIBILITY_LEVEL = 150; -- SQL Server 2019
```
*Explanation:* Upgrades the database engine logic to use newer optimizations.

**201. Read Error Log**
```sql
EXEC xp_readerrorlog 0, 1, N'Error'; -- Reads current error log for 'Error' keyword
```
*Explanation:* Queries the SQL Server error log from T-SQL.

**202. Global Temporary Table**
```sql
CREATE TABLE ##TempGlobal (ID INT);
```
*Explanation:* Visible to all users and connections. Dropped when the creating session ends and all other sessions stop referencing it.

**203. Ignore Duplicates Index**
```sql
CREATE UNIQUE INDEX IX_Email_IgnoreDup ON Employees(Email) WITH (IGNORE_DUP_KEY = ON);
```
*Explanation:* Allows an INSERT statement to succeed even if duplicate keys exist; simply ignores the duplicates with a warning.

**204. COALESCE vs ISNULL**
```sql
-- COALESCE determines type based on precedence (VARCHAR here)
SELECT COALESCE(CAST(123 AS VARCHAR(10)), 'String') 

-- ISNULL determines type based on first argument (INT here, fails if string passed)
SELECT ISNULL(NULL, 'String');
```
*Explanation:* Demonstrates the subtle type handling difference.

**205. Search Objects by Definition**
```sql
SELECT OBJECT_NAME(object_id), definition
FROM sys.sql_modules
WHERE definition LIKE '%SELECT%';
```
*Explanation:* Searches inside stored procedures/functions for specific text.

To reach the full **250+ query** target, I will continue with **Clustering, Replication, SQLCMD, and final real-world scenarios**.

Would you like me to continue with the final section?

<!-- examples:start -->
## More examples & practice

The note lists the platform features one command at a time. These examples connect the steps into complete, working flows: a temporal table with real history, a SQL Agent job that actually runs, Change Data Capture reading, finding a plan regression in Query Store, a full-text search setup, and the gaps-and-islands technique with results.

### Example 1 — Temporal table: watch the history build up
Query 157 creates a temporal table but never changes data. Here a salary is updated twice and you read the history back.
```sql
CREATE TABLE dbo.EmployeeSalary (
    EmpId     INT           NOT NULL PRIMARY KEY CLUSTERED,
    Name      VARCHAR(50)   NOT NULL,
    Salary    DECIMAL(10,2) NOT NULL,
    ValidFrom DATETIME2 GENERATED ALWAYS AS ROW START NOT NULL,
    ValidTo   DATETIME2 GENERATED ALWAYS AS ROW END   NOT NULL,
    PERIOD FOR SYSTEM_TIME (ValidFrom, ValidTo)
)
WITH (SYSTEM_VERSIONING = ON (HISTORY_TABLE = dbo.EmployeeSalaryHistory));

INSERT dbo.EmployeeSalary (EmpId, Name, Salary) VALUES (1, 'Asha', 80000);
-- ...later...
UPDATE dbo.EmployeeSalary SET Salary = 90000 WHERE EmpId = 1;
-- ...later...
UPDATE dbo.EmployeeSalary SET Salary = 95000 WHERE EmpId = 1;

-- Every version of the row, current and past
SELECT EmpId, Salary, ValidFrom, ValidTo
FROM dbo.EmployeeSalary FOR SYSTEM_TIME ALL
WHERE EmpId = 1
ORDER BY ValidFrom;

-- What was the salary on 1 April?
SELECT Salary FROM dbo.EmployeeSalary FOR SYSTEM_TIME AS OF '2026-04-01T00:00:00' WHERE EmpId = 1;
```
Illustrative output (times are UTC, yours will differ):

| EmpId | Salary | ValidFrom | ValidTo |
|---|---|---|---|
| 1 | 80000.00 | 2026-03-01 09:00:00 | 2026-03-10 14:30:00 |
| 1 | 90000.00 | 2026-03-10 14:30:00 | 2026-06-01 08:15:00 |
| 1 | 95000.00 | 2026-06-01 08:15:00 | 9999-12-31 23:59:59.9999999 |

The `AS OF` query returns `90000.00`.

**Why it matters:** The end time of one version equals the start time of the next, so there are no gaps. History is kept for you without writing a single trigger. All times are UTC.

### Example 2 — A SQL Agent job that actually runs
The note creates a job, a step and a schedule, but a job created with T-SQL is not assigned to a server until you call `sp_add_jobserver`. Without it the schedule never fires. Here is the complete script.
```sql
USE msdb;
GO
EXEC dbo.sp_add_job
     @job_name = N'Nightly Backup', @enabled = 1,
     @description = N'Full backup of CompanyDB';

EXEC dbo.sp_add_jobstep
     @job_name = N'Nightly Backup', @step_name = N'Backup CompanyDB',
     @subsystem = N'TSQL', @database_name = N'master',
     @command = N'BACKUP DATABASE CompanyDB TO DISK = N''C:\Backups\CompanyDB.bak'' WITH INIT, CHECKSUM, COMPRESSION;',
     @on_success_action = 1,   -- quit reporting success
     @on_fail_action    = 2;   -- quit reporting failure

EXEC dbo.sp_add_jobschedule
     @job_name = N'Nightly Backup', @name = N'Daily 02:00',
     @freq_type = 4, @freq_interval = 1,      -- daily, every 1 day
     @active_start_time = 020000;             -- HHMMSS

EXEC dbo.sp_add_jobserver @job_name = N'Nightly Backup', @server_name = N'(LOCAL)';

EXEC dbo.sp_start_job @job_name = N'Nightly Backup';     -- run it once now to test
```
```text
Job 'Nightly Backup' started successfully.
```
Check the outcome afterwards:
```sql
SELECT TOP (4) j.name, h.step_id,
       msdb.dbo.agent_datetime(h.run_date, h.run_time) AS RunAt,
       CASE h.run_status WHEN 0 THEN 'Failed' WHEN 1 THEN 'Succeeded'
                         WHEN 2 THEN 'Retry'  WHEN 3 THEN 'Canceled' END AS Status,
       h.message
FROM dbo.sysjobhistory h
JOIN dbo.sysjobs j ON j.job_id = h.job_id
WHERE j.name = N'Nightly Backup'
ORDER BY h.instance_id DESC;
```
| name | step_id | RunAt | Status | message |
|---|---|---|---|---|
| Nightly Backup | 0 | 2026-03-18 02:00:00 | Succeeded | The job succeeded. The Job was invoked by Schedule 7 (Daily 02:00). The last step to run was step 1 (Backup CompanyDB). |
| Nightly Backup | 1 | 2026-03-18 02:00:00 | Succeeded | Executed as user: ... Processed ... pages ... |

**Why it matters:** `step_id = 0` is the overall job outcome; the numbered rows are the individual steps. SQL Server Agent is not available in Express edition, and the Agent service must be running.

### Example 3 — Change Data Capture: see inserts, updates and deletes
Query 162 reads changes but shows no data. This example makes changes first and decodes the operation codes.
```sql
USE CompanyDB;
EXEC sys.sp_cdc_enable_db;

CREATE TABLE dbo.Employees (EmpId INT PRIMARY KEY, Name VARCHAR(50), Salary DECIMAL(10,2));

EXEC sys.sp_cdc_enable_table
     @source_schema = N'dbo', @source_name = N'Employees',
     @role_name = NULL, @supports_net_changes = 1;     -- needs a primary key

INSERT dbo.Employees VALUES (1, 'Asha', 80000);
UPDATE dbo.Employees SET Salary = 90000 WHERE EmpId = 1;

-- CDC is asynchronous: the capture job reads the log every few seconds
WAITFOR DELAY '00:00:10';

DECLARE @from BINARY(10) = sys.fn_cdc_get_min_lsn('dbo_Employees');
DECLARE @to   BINARY(10) = sys.fn_cdc_get_max_lsn();

SELECT CASE __$operation WHEN 1 THEN 'DELETE'
                         WHEN 2 THEN 'INSERT'
                         WHEN 3 THEN 'UPDATE (before)'
                         WHEN 4 THEN 'UPDATE (after)' END AS Op,
       EmpId, Name, Salary
FROM cdc.fn_cdc_get_all_changes_dbo_Employees(@from, @to, N'all update old')
ORDER BY __$start_lsn, __$seqval, __$operation;
```
| Op | EmpId | Name | Salary |
|---|---|---|---|
| INSERT | 1 | Asha | 80000.00 |
| UPDATE (before) | 1 | Asha | 80000.00 |
| UPDATE (after) | 1 | Asha | 90000.00 |

> [!WARNING]
> If the capture job has not run yet, `fn_cdc_get_max_lsn()` returns NULL and the function call fails. CDC also needs SQL Server Agent running, and old rows are removed by a cleanup job (3 days by default).

**Why it matters:** CDC reads the transaction log, so your application code and the table itself do not change. The filter `'all'` returns only the "after" row for updates; `'all update old'` adds the "before" row.

### Example 4 — Find a plan regression in Query Store and force the good plan
Query 168 lists slow queries, but the real clue is one query with two plans where one is much slower. This query compares plans using a proper weighted average.
```sql
SELECT q.query_id, p.plan_id,
       LEFT(qt.query_sql_text, 50) AS SqlText,
       SUM(rs.count_executions) AS Executions,
       SUM(rs.avg_duration * rs.count_executions) / SUM(rs.count_executions) / 1000.0 AS AvgDurationMs
FROM sys.query_store_query q
JOIN sys.query_store_query_text qt   ON qt.query_text_id = q.query_text_id
JOIN sys.query_store_plan p          ON p.query_id = q.query_id
JOIN sys.query_store_runtime_stats rs ON rs.plan_id = p.plan_id
WHERE q.query_id IN (SELECT query_id FROM sys.query_store_plan GROUP BY query_id HAVING COUNT(*) > 1)
GROUP BY q.query_id, p.plan_id, qt.query_sql_text
ORDER BY q.query_id, AvgDurationMs;
```
Illustrative output (durations in `avg_duration` are microseconds, converted to milliseconds above):

| query_id | plan_id | SqlText | Executions | AvgDurationMs |
|---|---|---|---|---|
| 55 | 102 | SELECT * FROM Orders WHERE CustomerId = @p | 9500 | 2.1 |
| 55 | 118 | SELECT * FROM Orders WHERE CustomerId = @p | 40 | 480.3 |

Plan 118 is about 200 times slower. Force the fast plan and verify:
```sql
EXEC sp_query_store_force_plan @query_id = 55, @plan_id = 102;

SELECT query_id, plan_id, is_forced_plan, force_failure_count, last_force_failure_reason_desc
FROM sys.query_store_plan
WHERE query_id = 55;

-- Undo it later if the data changes
EXEC sp_query_store_unforce_plan @query_id = 55, @plan_id = 102;
```
**Why it matters:** This is the usual fix for parameter sniffing in production: no code change, no redeploy. Check `force_failure_count` now and then, because a forced plan can fail (for example if the index it uses is dropped).

### Example 5 — Full-text search from setup to results
The note creates the catalog and index, but a full-text index needs a unique, single-column key index and it fills in the background. This example creates the table, waits for population and runs three kinds of search.
```sql
CREATE TABLE dbo.Products (
    ProductId   INT IDENTITY NOT NULL CONSTRAINT PK_Products PRIMARY KEY,
    Name        VARCHAR(50),
    Description VARCHAR(200)
);
INSERT dbo.Products (Name, Description) VALUES
 ('Trail Bike', 'Red mountain bike with 21 gears'),
 ('Road Bike',  'Light blue road bike for cycling'),
 ('Helmet',     'Red cycling helmet with visor'),
 ('Bell',       'Bike bell, loud and clear');

CREATE FULLTEXT CATALOG ft_catalog AS DEFAULT;
CREATE FULLTEXT INDEX ON dbo.Products (Description LANGUAGE 1033)
    KEY INDEX PK_Products ON ft_catalog WITH CHANGE_TRACKING AUTO;

-- 0 = population finished
SELECT FULLTEXTCATALOGPROPERTY('ft_catalog', 'PopulateStatus') AS PopulateStatus;

SELECT Name FROM dbo.Products WHERE CONTAINS(Description, '"red" AND "bike"');   -- both words
SELECT Name FROM dbo.Products WHERE CONTAINS(Description, '"cycl*"');             -- prefix search
SELECT Name FROM dbo.Products WHERE CONTAINS(Description, 'bike NEAR gears');     -- words close together
```
| Query | Result |
|---|---|
| `"red" AND "bike"` | Trail Bike |
| `"cycl*"` | Road Bike, Helmet |
| `bike NEAR gears` | Trail Bike |

**Why it matters:** `LIKE '%bike%'` has to scan every row; full-text uses its own word index and understands prefixes, proximity and word forms. If a query returns nothing right after creating the index, it is usually still populating.

### Example 6 — Gaps and islands with real output
Query 189 groups consecutive numbers but does not show data or how to find the gaps. This is the same idea on a small set, in both directions.
```sql
DECLARE @Ids TABLE (Id INT PRIMARY KEY);
INSERT @Ids VALUES (1), (2), (3), (7), (8), (10);

-- Islands: runs of consecutive ids
SELECT MIN(Id) AS RangeStart, MAX(Id) AS RangeEnd
FROM (SELECT Id, Id - ROW_NUMBER() OVER (ORDER BY Id) AS grp FROM @Ids) x
GROUP BY grp
ORDER BY RangeStart;

-- Gaps: ids that are missing
SELECT Id + 1 AS GapStart, NextId - 1 AS GapEnd
FROM (SELECT Id, LEAD(Id) OVER (ORDER BY Id) AS NextId FROM @Ids) x
WHERE NextId - Id > 1;
```
| RangeStart | RangeEnd |
|---|---|
| 1 | 3 |
| 7 | 8 |
| 10 | 10 |

| GapStart | GapEnd |
|---|---|
| 4 | 6 |
| 9 | 9 |

**Why it matters:** `Id - ROW_NUMBER()` stays constant inside a run of consecutive numbers, so it works as a group key. For dates use `DATEADD(DAY, -ROW_NUMBER() OVER (...), TheDate)` the same way.

### Practice
1. How do you drop a system-versioned table such as `dbo.EmployeeSalary`?
   **Answer:** Turn versioning off first, then drop both tables.
   ```sql
   ALTER TABLE dbo.EmployeeSalary SET (SYSTEM_VERSIONING = OFF);
   DROP TABLE dbo.EmployeeSalary;
   DROP TABLE dbo.EmployeeSalaryHistory;
   ```
2. What `@active_start_time` value schedules a job for 11:30 PM?
   **Answer:** `233000` (the integer is HHMMSS in 24-hour time).
3. In CDC output, which `__$operation` value is the new row image after an update, and when does the old image appear?
   **Answer:** 4 is the new image. 3 (the old image) only appears when you read with the `'all update old'` row filter.
<!-- examples:end -->
