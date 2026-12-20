<!-- part: Query & coding banks -->
# SQL Query set 151-205 --- SQL Agent Jobs, Temporal Tables, Change Data Capture, Full-Text Search, Query Sto…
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
