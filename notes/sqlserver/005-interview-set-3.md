<!-- part: Interview Q&A -->
# SQL Server Interview Set 3 — MERGE, Locking, Window Functions, JSON & Partitioning
> From your notes · Sql server · updated 11 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Advanced SQL Server topics 12-22: MERGE, execution plans, locking and deadlocks, isolation levels, LAG/LEAD, constraints, JSON, partitioning, temporal tables, cursors and SQL injection.

```mermaid
flowchart LR
    A["Interview set 3"] --> B["MERGE upsert"]
    A --> C["Execution plans"]
    A --> D["Locking and deadlocks"]
    A --> E["Isolation levels"]
    A --> F["LAG and LEAD"]
    A --> G["Constraints"]
    A --> H["JSON"]
    A --> I["Partitioning"]
    A --> J["Temporal tables"]
    A --> K["Cursors vs set-based"]
    A --> L["SQL injection"]
```

### Key points
- **MERGE** - insert, update and delete in one statement based on a join with a source.
- **Execution plan** - look for scans, key lookups and missing-index hints.
- **Deadlock** - two sessions wait on each other; SQL Server kills one victim. Keep access order consistent.
- **Isolation levels** - READ COMMITTED is default; SNAPSHOT avoids reader/writer blocking.
- **LAG / LEAD** - read the previous or next row without a self join.
- **Constraints** - PK, FK, UNIQUE, CHECK, DEFAULT enforce integrity in the database.
- **JSON** - OPENJSON, JSON_VALUE, FOR JSON PATH.
- **Partitioning** - splits large tables by a key for maintenance and pruning.
- **Temporal tables** - automatic history with FOR SYSTEM_TIME queries.
- **Set-based over cursors** - cursors are row-by-row and slow.
- **SQL injection** - prevent with parameterized queries.

### Quick example
```sql
SELECT OrderDate, Amount,
       LAG(Amount) OVER (ORDER BY OrderDate) AS PrevAmount,
       Amount - LAG(Amount) OVER (ORDER BY OrderDate) AS Diff
FROM Sales;
-- OrderDate   Amount  PrevAmount  Diff
-- 2026-01-01  100     NULL        NULL
-- 2026-01-02  150     100         50
```

> [!TIP]
> When asked about deadlocks, give three fixes: consistent object order, short transactions, and appropriate indexes or snapshot isolation.
<!-- visual:end -->

Here is **Part 2** of the complete SQL Server guide, covering Advanced T-SQL, Performance Tuning, Locking, and modern features like JSON/Table Partitioning.

---

### Topic 12: Advanced T-SQL (MERGE Statement)

#### 14. What is the MERGE statement and when would you use it?

**Explanation:**
The `MERGE` statement allows you to insert, update, or delete rows in a target table based on the results of a join with a source table. It is often called an "Upsert" (Update + Insert) operation. It simplifies code that would otherwise require multiple separate statements.

**Real-Time Scenario:**
**ETL (Extract, Transform, Load) Process.** You receive a daily feed of customer data in a staging table. You need to update the main `Customers` table:
*   If the customer exists, update their address.
*   If the customer is new, insert them.
*   If the customer is in the main table but missing from the feed (and the feed is a full snapshot), mark them as inactive.

**Sample Query:**
```sql
MERGE INTO Customers AS Target
USING StagingCustomers AS Source
ON Target.CustomerID = Source.CustomerID

-- When Matched: Update existing records
WHEN MATCHED THEN
    UPDATE SET Target.Address = Source.Address

-- When Not Matched (in Target): Insert new records
WHEN NOT MATCHED BY TARGET THEN
    INSERT (CustomerID, Name, Address)
    VALUES (Source.CustomerID, Source.Name, Source.Address)

-- When Not Matched (in Source): Delete or Update status
WHEN NOT MATCHED BY SOURCE THEN
    UPDATE SET Target.IsActive = 0;
```

---

### Topic 13: Performance Tuning (Execution Plans)

#### 15. What is the difference between a Table Scan, Clustered Index Scan, and Index Seek?

**Explanation:**
*   **Table Scan:** SQL Server reads every single row in the table (Heap) from start to finish. This is the slowest operation for large tables.
*   **Clustered Index Scan:** SQL Server reads the entire B-Tree structure of the clustered index. Effectively the same as a Table Scan (reading all data), but the data is sorted.
*   **Index Seek:** SQL Server navigates the B-Tree structure directly to the specific rows needed. This is the **fastest** operation for retrieving specific data.

**Real-Time Scenario:**
You query `SELECT * FROM Orders WHERE OrderID = 1050`.
*   If there is no index, SQL performs a **Scan** (checks every order). Slow.
*   If there is a Primary Key (Clustered Index) on `OrderID`, SQL performs a **Seek**. It jumps directly to row 1050. Fast.

**How to fix:**
If you see a "Scan" in your Execution Plan where you expect a "Seek," you likely need to create an index on the column used in your `WHERE` clause.

---

### Topic 14: Locking, Blocking, and Deadlocks

#### 16. Explain the difference between Blocking and Deadlocking.

**Explanation:**
*   **Blocking:** This is normal behavior. Process A holds a lock on a resource (e.g., a row). Process B tries to access it and must wait for A to finish. B is "blocked." It eventually completes once A releases the lock.
*   **Deadlock:** A special case of blocking where two processes are waiting for each other. Process A locks Table 1 and wants Table 2. Process B locks Table 2 and wants Table 1. Neither can proceed. SQL Server's "Deadlock Monitor" chooses a "Victim" and kills their process (error 1205) to let the other survive.

**Real-Time Scenario:**
*   **Blocking:** A user updates a large invoice header. Another user tries to update the same invoice and spins for 5 seconds until the first user commits.
*   **Deadlock:** User A updates `Orders` then tries to update `Inventory`. User B updates `Inventory` then tries to update `Orders`. They collide in the middle.

**Sample Query (Detecting Blocking):**
```sql
-- See currently running queries that are blocked
SELECT 
    wait_type, 
    wait_time, 
    blocking_session_id 
FROM sys.dm_exec_requests 
WHERE blocking_session_id > 0;
```

---

### Topic 15: Isolation Levels

#### 17. What are Isolation Levels and how does `READ COMMITTED SNAPSHOT` differ from `READ COMMITTED`?

**Explanation:**
Isolation levels define how transactions interact with each other regarding locking and data visibility.
*   **Read Committed (Default):** You cannot read data that is currently being modified (blocked by locks). You only see committed data.
*   **Read Committed Snapshot (RCSI):** An optimized version. If data is being modified, SQL Server uses `tempdb` to show you the **last committed version** of the row. You do not get blocked by writers. This is the default for Azure SQL Database.

**Real-Time Scenario:**
A reporting application needs to run a heavy summary report on the `Orders` table. At the same time, the operations team is updating orders.
*   **Read Committed:** The report might freeze or time out because it's waiting for the update locks to release.
*   **Read Committed Snapshot:** The report runs instantly using the "snapshot" of the data before the current updates started.

---

### Topic 16: Window Functions (LAG & LEAD)

#### 18. How do you access data from previous or next rows without a self-join?

**Explanation:**
`LAG` accesses a previous row's value. `LEAD` accesses a subsequent row's value. These are powerful for trend analysis without complex self-joins.

**Real-Time Scenario:**
**Stock Market Analysis.** You have a list of daily closing prices. You want to calculate if the price went up or down compared to **yesterday**.

**Sample Query:**
```sql
SELECT 
    TradeDate, 
    StockPrice,
    -- Get price from the previous row
    LAG(StockPrice, 1, 0) OVER (ORDER BY TradeDate) AS PreviousPrice,
    -- Calculate difference
    StockPrice - LAG(StockPrice, 1, 0) OVER (ORDER BY TradeDate) AS PriceChange
FROM StockHistory;
```

---

### Topic 17: Constraints (Data Integrity)

#### 19. What is the difference between a Primary Key and a Unique Constraint?

**Explanation:**
*   **Primary Key:**
    *   Uniquely identifies every row.
    *   Cannot contain NULL values.
    *   Only one Primary Key allowed per table.
    *   Creates a Clustered Index by default.
*   **Unique Constraint:**
    *   Ensures values in a column are unique.
    *   **Allows one NULL value** (in SQL Server).
    *   Multiple Unique Constraints allowed per table.
    *   Creates a Non-Clustered Index by default.

**Real-Time Scenario:**
*   **Primary Key:** `EmployeeID` (Every employee must have one, and it must be unique).
*   **Unique Constraint:** `Email` (Every employee must have a unique email, but theoretically, an employee might not have an email listed yet, hence allowing NULL).

**Sample Query:**
```sql
CREATE TABLE Employees (
    EmployeeID INT PRIMARY KEY,
    Email VARCHAR(100) UNIQUE, -- Unique Constraint
    SSN VARCHAR(11) -- Another candidate for Unique Constraint
);
```

---

### Topic 18: Handling JSON Data

#### 20. How does SQL Server handle JSON data?

**Explanation:**
Modern SQL Server (2016+) has native JSON support. You can parse, query, and format JSON data similarly to XML. Key functions include `OPENJSON` (parse JSON to table) and `FOR JSON` (format table to JSON).

**Real-Time Scenario:**
You are logging API requests. The API sends a JSON payload to a stored procedure. You need to shred that JSON and insert rows into a table.

**Sample Query:**
```sql
-- Parsing JSON to Select data
DECLARE @JsonData NVARCHAR(MAX) = 
'{"CustomerName": "John", "Orders": [{"ID": 1, "Amount": 50}, {"ID": 2, "Amount": 100}]}';

-- Extracting values
SELECT JSON_VALUE(@JsonData, '$.CustomerName') AS Name;

-- Shredding JSON Array into rows
SELECT *
FROM OPENJSON(@JsonData, '$.Orders')
WITH (
    OrderID INT '$.ID',
    Amount DECIMAL(10,2) '$.Amount'
);
```

---

### Topic 19: Table Partitioning

#### 21. What is Table Partitioning and why use it?

**Explanation:**
Table Partitioning allows you to split a large table into multiple smaller physical pieces (partitions) based on a column value (e.g., Date), while still treating it as one logical table to the user.

**Real-Time Scenario:**
**Data Archiving.** You have a `Sales` table with 500 million rows. Queries on the current year are slow because they have to scan the whole history.
*   **Solution:** Partition the table by `Year`.
*   **Benefit:** You can "Switch Out" the oldest partition (e.g., Year 2010) to an archive table instantly (metadata operation) without deleting rows one by one.

**Sample Query (Concept):**
```sql
-- 1. Create Partition Function (How to split data)
CREATE PARTITION FUNCTION pf_SalesByYear (DATE)
AS RANGE RIGHT FOR VALUES ('2022-01-01', '2023-01-01');

-- 2. Create Partition Scheme (Where to put data)
CREATE PARTITION SCHEME ps_SalesByYear
AS PARTITION pf_SalesByYear
TO (FG_2022, FG_2023, FG_Future);
```

---

### Topic 20: System-Versioned Temporal Tables

#### 22. What is a Temporal Table?

**Explanation:**
A Temporal Table is a user table designed to keep a full history of data changes. SQL Server manages the history automatically. Whenever a row is updated or deleted, the old version is moved to a history table.

**Real-Time Scenario:**
**Audit Compliance.** A bank needs to know exactly what a customer's balance was on a specific date in the past (e.g., "What was John's balance on June 5th at 2 PM?").

**Sample Query:**
```sql
-- Creating a Temporal Table
CREATE TABLE dbo.EmployeeHistory (
    EmployeeID INT PRIMARY KEY,
    Position VARCHAR(50),
    ValidFrom DATETIME2 GENERATED ALWAYS AS ROW START HIDDEN,
    ValidTo DATETIME2 GENERATED ALWAYS AS ROW END HIDDEN,
    PERIOD FOR SYSTEM_TIME (ValidFrom, ValidTo)
)
WITH (SYSTEM_VERSIONING = ON); -- Auto-creates history table

-- Querying history (Find employee position on a specific date)
SELECT * FROM EmployeeHistory
FOR SYSTEM_TIME AS OF '2023-01-01';
```

---

### Topic 21: Cursors vs. Set-Based Operations

#### 23. Why should you avoid Cursors? What is the alternative?

**Explanation:**
*   **Cursor:** Processes data row-by-row (RBAR - Row By Agonizing Row). It is slow, uses high memory, and locks resources for longer periods.
*   **Set-Based:** Processes data in batches/sets. SQL Server is optimized for set-based operations.

**Real-Time Scenario:**
You need to update 100,000 customer records to give them a 10% discount.
*   **Bad Approach (Cursor):** Loop through every customer, run an UPDATE statement 100,000 times.
*   **Good Approach (Set-Based):** Run one single UPDATE statement with a WHERE clause.

**Sample Query:**
```sql
-- Set-Based Approach (Fast & Efficient)
UPDATE Customers
SET Discount = 0.10
WHERE SignupDate < '2023-01-01';

-- Cursor Approach (Inefficient - generally avoided unless complex logic per row is strictly required)
DECLARE @CustID INT;
DECLARE cur CURSOR FOR SELECT CustomerID FROM Customers WHERE SignupDate < '2023-01-01';
OPEN cur;
FETCH NEXT FROM cur INTO @CustID;
WHILE @@FETCH_STATUS = 0
BEGIN
    UPDATE Customers SET Discount = 0.10 WHERE CustomerID = @CustID;
    FETCH NEXT FROM cur INTO @CustID;
END
CLOSE cur;
DEALLOCATE cur;
```

---

### Topic 22: SQL Injection Prevention

#### 24. What is SQL Injection and how do you prevent it?

**Explanation:**
SQL Injection is a security vulnerability where an attacker inserts malicious SQL code into a query via user input.

**Real-Time Scenario:**
A user logs in with a username.
*   **Input:** `' OR '1'='1`
*   **Vulnerable Query:** `SELECT * FROM Users WHERE User = '' OR '1'='1'` (This returns all users, bypassing authentication).

**Prevention:**
**Use Parameterized Queries (Sp_ExecuteSQL).** Never concatenate strings.

**Sample Query:**
```sql
-- BAD (Vulnerable to Injection)
DECLARE @SQL NVARCHAR(MAX) = 'SELECT * FROM Users WHERE User = ''' + @UserInput + '''';
EXEC(@SQL);

-- GOOD (Parameterized - Safe)
EXEC sp_executesql 
    N'SELECT * FROM Users WHERE User = @User', 
    N'@User VARCHAR(50)', 
    @User = @UserInput;
```

<!-- examples:start -->
## More examples & practice

The note gives the idea and a short snippet for MERGE, partitioning, temporal tables, JSON and constraints. These examples run each topic end to end with data, the result you should see, and the practical catch.

### Example 1 — MERGE with OUTPUT to see what really happened (Q14)
A nightly feed arrives in `StagingCustomers`. We update changed rows, insert new ones and delete customers missing from the feed. `OUTPUT $action` shows what each row did.
```sql
CREATE TABLE dbo.Customers (CustomerId int PRIMARY KEY, Name varchar(50), City varchar(50));
CREATE TABLE dbo.StagingCustomers (CustomerId int PRIMARY KEY, Name varchar(50), City varchar(50));

INSERT INTO dbo.Customers VALUES (1,'Asha','Pune'), (2,'Ben','Delhi'), (3,'Chitra','Pune');
INSERT INTO dbo.StagingCustomers VALUES (1,'Asha','Mumbai'), (2,'Ben','Delhi'), (4,'Dev','Chennai');

MERGE dbo.Customers WITH (HOLDLOCK) AS T
USING dbo.StagingCustomers AS S
   ON T.CustomerId = S.CustomerId
WHEN MATCHED AND T.City <> S.City THEN              -- skip rows that did not change
    UPDATE SET T.City = S.City
WHEN NOT MATCHED BY TARGET THEN
    INSERT (CustomerId, Name, City) VALUES (S.CustomerId, S.Name, S.City)
WHEN NOT MATCHED BY SOURCE THEN
    DELETE
OUTPUT $action AS Action, inserted.CustomerId AS NewId, deleted.CustomerId AS OldId;   -- MERGE must end with ;
```
| Action | NewId | OldId |
|---|---|---|
| UPDATE | 1 | 1 |
| INSERT | 4 | NULL |
| DELETE | NULL | 3 |

(Row order in OUTPUT is not guaranteed.) Ben was identical, so he is untouched and does not appear.

> [!WARNING]
> `WHEN NOT MATCHED BY SOURCE THEN DELETE` is only safe when the feed is a full snapshot. Use `HOLDLOCK` under concurrency, otherwise two sessions can both decide to INSERT the same key.

**Why it matters:** the extra `AND T.City <> S.City` avoids pointless writes and trigger firing, and OUTPUT gives you an audit trail for free.

### Example 2 — Partitioning end to end, including switching out old data (Q21)
The note stops after the partition function and scheme. This script finishes the job: a partitioned table, a check of where rows landed, and an instant archive.
```sql
CREATE PARTITION FUNCTION pf_SalesByYear (date)
AS RANGE RIGHT FOR VALUES ('2025-01-01', '2026-01-01');   -- 3 partitions: <2025, 2025, >=2026

CREATE PARTITION SCHEME ps_SalesByYear
AS PARTITION pf_SalesByYear ALL TO ([PRIMARY]);

CREATE TABLE dbo.SalesPart (
    SaleId   int           NOT NULL,
    SaleDate date          NOT NULL,
    Amount   decimal(10,2) NOT NULL,
    CONSTRAINT PK_SalesPart PRIMARY KEY CLUSTERED (SaleDate, SaleId)   -- must include the partition column
) ON ps_SalesByYear (SaleDate);

INSERT INTO dbo.SalesPart VALUES
(1,'2024-06-01',100), (2,'2025-03-01',200), (3,'2025-07-01',50), (4,'2026-02-01',300);

-- Where did the rows go?
SELECT $PARTITION.pf_SalesByYear(SaleDate) AS PartitionNo, COUNT(*) AS RowTotal
FROM dbo.SalesPart
GROUP BY $PARTITION.pf_SalesByYear(SaleDate)
ORDER BY PartitionNo;
```
| PartitionNo | RowTotal |
|---|---|
| 1 | 1 |
| 2 | 2 |
| 3 | 1 |

Now archive the oldest year without deleting row by row. The target must have the same columns, same clustered index and the same filegroup.
```sql
CREATE TABLE dbo.SalesArchive (
    SaleId   int           NOT NULL,
    SaleDate date          NOT NULL,
    Amount   decimal(10,2) NOT NULL,
    CONSTRAINT PK_SalesArchive PRIMARY KEY CLUSTERED (SaleDate, SaleId)
) ON [PRIMARY];

ALTER TABLE dbo.SalesPart SWITCH PARTITION 1 TO dbo.SalesArchive;   -- metadata only, near instant

SELECT (SELECT COUNT(*) FROM dbo.SalesPart)    AS InSales,
       (SELECT COUNT(*) FROM dbo.SalesArchive) AS InArchive;
```
| InSales | InArchive |
|---|---|
| 3 | 1 |

**Why it matters:** deleting 100 million old rows takes hours and bloats the log. A partition switch moves them in milliseconds.

### Example 3 — Temporal table: change a row, then travel back in time (Q22)
The note creates a temporal table and shows one AS OF query. Here you see what the history table receives after an update and a delete.
```sql
CREATE TABLE dbo.EmployeePay (
    EmpId     int           NOT NULL PRIMARY KEY,
    Name      varchar(50)   NOT NULL,
    Salary    decimal(10,2) NOT NULL,
    ValidFrom datetime2 GENERATED ALWAYS AS ROW START HIDDEN,
    ValidTo   datetime2 GENERATED ALWAYS AS ROW END   HIDDEN,
    PERIOD FOR SYSTEM_TIME (ValidFrom, ValidTo)
) WITH (SYSTEM_VERSIONING = ON (HISTORY_TABLE = dbo.EmployeePayHistory));

INSERT INTO dbo.EmployeePay (EmpId, Name, Salary) VALUES (1,'Raj',90000), (2,'Kumar',65000);
UPDATE dbo.EmployeePay SET Salary = 99000 WHERE EmpId = 1;    -- a later raise
DELETE FROM dbo.EmployeePay WHERE EmpId = 2;                   -- Kumar leaves

-- Hidden period columns must be named explicitly to see them
SELECT EmpId, Name, Salary, ValidFrom, ValidTo
FROM dbo.EmployeePay FOR SYSTEM_TIME ALL
ORDER BY EmpId, ValidFrom;
```
Illustrative output (your timestamps will differ):

| EmpId | Name | Salary | ValidFrom | ValidTo |
|---|---|---|---|---|
| 1 | Raj | 90000.00 | 2026-03-01 09:00:00 | 2026-03-01 09:05:00 |
| 1 | Raj | 99000.00 | 2026-03-01 09:05:00 | 9999-12-31 23:59:59 |
| 2 | Kumar | 65000.00 | 2026-03-01 09:00:00 | 2026-03-01 09:06:00 |

```sql
-- What did we pay Raj before the raise?
SELECT Salary FROM dbo.EmployeePay
FOR SYSTEM_TIME AS OF '2026-03-01 09:02:00'
WHERE EmpId = 1;                     -- 90000.00
```
**Why it matters:** you get audit history, "undo a bad update" and point-in-time reports without writing any trigger. Deleted rows (Kumar) stay in history too.

### Example 4 — Build nested JSON with FOR JSON PATH (Q20)
The note shreds JSON into rows. The other direction, shaping query results as JSON for an API, comes up just as often.
```sql
SELECT c.CustomerId AS [id],
       c.Name       AS [name],
       (SELECT o.OrderId AS [orderId], o.Amount AS [amount]
        FROM dbo.Orders o
        WHERE o.CustomerId = c.CustomerId
        ORDER BY o.OrderId
        FOR JSON PATH) AS [orders]              -- a nested FOR JSON subquery becomes a JSON array
FROM dbo.Customers c
WHERE c.CustomerId IN (1, 2)
ORDER BY c.CustomerId
FOR JSON PATH;
```
```json
[
  {"id":1,"name":"Asha","orders":[{"orderId":1,"amount":200.00},{"orderId":2,"amount":150.00},{"orderId":5,"amount":100.00}]},
  {"id":2,"name":"Ben","orders":[{"orderId":3,"amount":80.00}]}
]
```
(The real output is one line without spaces. It is formatted here for reading.) Assumes Customers 1 and 2 with orders 1, 2, 5 and 3.

**Why it matters:** one query returns the whole parent-child document, so the API does not need a loop of child queries.

### Example 5 — UNIQUE allows only one NULL: the filtered unique index fix (Q19)
The note says a UNIQUE constraint allows one NULL. That is often a surprise in real tables like "optional email".
```sql
CREATE TABLE dbo.Staff (
    StaffId int IDENTITY PRIMARY KEY,
    Name    varchar(50) NOT NULL,
    Email   varchar(100) NULL,
    CONSTRAINT UQ_Staff_Email UNIQUE (Email)
);

INSERT INTO dbo.Staff (Name, Email) VALUES ('Asha', NULL);   -- ok
INSERT INTO dbo.Staff (Name, Email) VALUES ('Ben',  NULL);   -- fails
```
```text
Msg 2627, Level 14, State 1, Line 9
Violation of UNIQUE KEY constraint 'UQ_Staff_Email'. Cannot insert duplicate key
in object 'dbo.Staff'. The duplicate key value is (<NULL>).
```
Replace the constraint with a filtered unique index so only real emails must be unique:
```sql
ALTER TABLE dbo.Staff DROP CONSTRAINT UQ_Staff_Email;
CREATE UNIQUE INDEX UX_Staff_Email ON dbo.Staff (Email) WHERE Email IS NOT NULL;

INSERT INTO dbo.Staff (Name, Email) VALUES ('Ben', NULL);            -- now ok, many NULLs allowed
INSERT INTO dbo.Staff (Name, Email) VALUES ('Chitra', 'c@co.com');   -- ok
INSERT INTO dbo.Staff (Name, Email) VALUES ('Dev',    'c@co.com');   -- still rejected
```
**Why it matters:** this is the standard answer to "how do I make an optional column unique?" in SQL Server.

### Practice
1. Show each day's stock price and the price of the next trading day (the opposite of the note's LAG query).
   **Answer:**
   ```sql
   SELECT TradeDate, StockPrice,
          LEAD(StockPrice) OVER (ORDER BY TradeDate) AS NextPrice
   FROM StockHistory;   -- the last row has NULL as NextPrice
   ```
2. A report lets users type a table name. Make the dynamic SQL safe against injection.
   **Answer:**
   ```sql
   DECLARE @t sysname = N'Orders';                       -- value from the user
   DECLARE @sql nvarchar(max) = N'SELECT TOP (10) * FROM dbo.' + QUOTENAME(@t) + N';';
   EXEC sys.sp_executesql @sql;
   ```
   QUOTENAME wraps the name in brackets and doubles any `]`. Values (not names) should still go in through sp_executesql parameters.
3. How do you check if the current database uses read committed snapshot?
   **Answer:** `SELECT name, is_read_committed_snapshot_on FROM sys.databases WHERE name = DB_NAME();`
<!-- examples:end -->
