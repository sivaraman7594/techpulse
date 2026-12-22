<!-- part: Query reference & cookbook -->
# Programmability Cookbook: Variables, Dynamic SQL, Procedures, Errors, Functions and Triggers

> Copy-ready T-SQL templates for control flow, temporary storage, safe dynamic SQL, stored procedures, error handling, deadlock retry, functions, triggers and sequences.

Everything here runs against the Sales schema from chapter 20. Version tags: **[2019]** scalar UDF inlining, **[2022]** newer syntax, **[Azure]** also in Azure SQL. For the theory behind transactions see chapter 8; this chapter is the template shelf.

```mermaid
flowchart TD
    A["Batch starts"] --> B["BEGIN TRY"]
    B --> C["BEGIN TRAN"]
    C --> D["Work statements"]
    D --> E{"Error?"}
    E -->|"no"| F["COMMIT"]
    E -->|"yes"| G["CATCH block"]
    G --> H{"XACT_STATE"}
    H -->|"-1 or 1"| I["ROLLBACK"]
    H -->|"0"| J["No transaction"]
    I --> K["Log error, THROW"]
    J --> K
    F --> L["Return success"]
```

## Variables and control flow

```sql
DECLARE @CustomerId int = 1,
        @Today      date = CAST(SYSDATETIME() AS date),
        @Total      decimal(12,2),
        @Names      nvarchar(max) = N'';

SELECT @Total = SUM(TotalAmount) FROM Sales.Orders WHERE CustomerId = @CustomerId;   -- assign from query
SET    @Total = ISNULL(@Total, 0);
SELECT @Total AS Total;                                                               -- 1785.00

-- Variable accumulation (works but order is not guaranteed; prefer STRING_AGG)
SELECT @Names += Name + N';' FROM Sales.Products;
SELECT @Names = STRING_AGG(Name, N';') FROM Sales.Products;                           -- reliable
```

A `SELECT @v = col` over several rows keeps the **last** row's value and leaves the variable unchanged when no row matches; `SET @v = (SELECT ...)` sets NULL on no rows and errors on more than one row. Pick deliberately.

### IF, WHILE, BREAK, CONTINUE

```sql
IF EXISTS (SELECT 1 FROM Sales.Orders WHERE Status = 'Open')
BEGIN
    PRINT 'There are open orders';
END
ELSE IF @Total > 1000
    PRINT 'Big customer';
ELSE
    PRINT 'Nothing to do';

DECLARE @i int = 0;
WHILE @i < 10
BEGIN
    SET @i += 1;
    IF @i = 3 CONTINUE;          -- skip to next iteration
    IF @i = 7 BREAK;             -- leave the loop
    PRINT CONCAT('i = ', @i);
END
-- prints 1, 2, 4, 5, 6

-- GOTO, RETURN and WAITFOR
WAITFOR DELAY '00:00:05';
WAITFOR TIME '23:30';
```

`PRINT` goes to the message stream and is buffered; use `RAISERROR('msg', 0, 1) WITH NOWAIT` to flush progress messages immediately during a long loop. A `WHILE` loop with row-by-row DML is almost always slower than a set-based statement. Use it for batching, not for per-row logic.

## Temp tables vs table variables vs CTEs

```sql
-- Temp table: real object in tempdb, statistics, indexes, usable in nested procs
CREATE TABLE #Big (OrderId int PRIMARY KEY, Total decimal(12,2));
INSERT #Big SELECT OrderId, TotalAmount FROM Sales.Orders;
CREATE INDEX IX_Big_Total ON #Big (Total);

-- Table variable: scoped to the batch, no statistics (but deferred compilation helps in 2019+)
DECLARE @Small TABLE (OrderId int PRIMARY KEY, Total decimal(12,2));
INSERT @Small SELECT OrderId, TotalAmount FROM Sales.Orders WHERE Status = 'Open';

-- CTE: a named query, not materialized, re-evaluated per reference
WITH OpenOrders AS (SELECT OrderId, TotalAmount FROM Sales.Orders WHERE Status = 'Open')
SELECT * FROM OpenOrders;
```

| Feature | `#temp` table | `@table variable` | CTE |
|---|---|---|---|
| Stored in | tempdb | tempdb (not memory only) | Nowhere; part of the query |
| Column statistics | Yes | No (row count only; deferred compilation [2019]) | Uses base table stats |
| Indexes after creation | Yes | Only inline constraints (and inline indexes since 2014) | n/a |
| Visible in nested procedures | Yes | No | No |
| Rolls back with transaction | Yes | No (keeps rows) | n/a |
| Can be referenced several times | Yes, materialized once | Yes | Re-executed each time |
| Parallel plans for DML | Yes | Only reads | n/a |
| Recompiles | Yes, possibly | Rarely | With the statement |
| Best for | Large or reused intermediate results | Tiny sets, TVP receivers, logging that must survive rollback | Readability, recursion |

Rules of thumb: use a CTE for readability, a `#temp` table when the intermediate result is large, reused or needs an index, and a table variable for a few rows or when you want data to survive `ROLLBACK` (for logging). A CTE referenced twice runs its query twice, so materialize it into a temp table if the cost matters.

```sql
-- Global temp (##) is visible to all sessions until the creator disconnects
CREATE TABLE ##Shared (Id int);
-- Temp tables are dropped automatically at the end of the scope; still tidy up in long sessions
DROP TABLE IF EXISTS #Big;
```

## Dynamic SQL safely

Dynamic SQL is needed for variable table or column names, optional filters and dynamic pivots. The rule is: **identifiers via `QUOTENAME`, values via parameters**.

```sql
CREATE OR ALTER PROCEDURE Sales.uspSearchOrders
    @CustomerId int        = NULL,
    @Status     varchar(12) = NULL,
    @From       date        = NULL,
    @SortColumn sysname     = N'OrderDate'
AS
BEGIN
    SET NOCOUNT ON;

    -- Validate the identifier against the catalog, then quote it
    IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'Sales.Orders') AND name = @SortColumn)
        THROW 50001, 'Invalid sort column.', 1;

    DECLARE @sql nvarchar(max) = N'
        SELECT OrderId, CustomerId, OrderDate, Status, TotalAmount
        FROM   Sales.Orders
        WHERE  1 = 1';

    IF @CustomerId IS NOT NULL SET @sql += N' AND CustomerId = @CustomerId';
    IF @Status     IS NOT NULL SET @sql += N' AND Status = @Status';
    IF @From       IS NOT NULL SET @sql += N' AND OrderDate >= @From';
    SET @sql += N' ORDER BY ' + QUOTENAME(@SortColumn) + N';';

    EXEC sys.sp_executesql @sql,
         N'@CustomerId int, @Status varchar(12), @From date',
         @CustomerId, @Status, @From;
END
```

Why this is safe and fast: user values travel as typed **parameters** (no injection, plan reuse per distinct SQL text), while the only concatenated parts are a validated column name wrapped in brackets by `QUOTENAME`. The `WHERE 1 = 1` trick simply lets every optional predicate start with `AND`.

**How it flows — building dynamic SQL safely**

```mermaid
flowchart LR
  A["Caller input<br/>@SortColumn, @Status, @From"]:::input --> B{"Column exists in<br/>sys.columns?"}:::logic
  B -->|no| C["THROW 50001<br/>Invalid sort column"]:::warn
  B -->|yes| D["Build SQL text<br/>optional AND predicates"]:::step
  D --> E["QUOTENAME on identifier<br/>values stay as @parameters"]:::step
  E --> F["sp_executesql<br/>text + parameter list"]:::logic
  F --> G["Plan cached per SQL text<br/>values bound as typed data"]:::data
  G --> H["Result rows<br/>no injection path"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Identifiers are validated against the catalog and quoted, while every value goes in as a parameter. Only the checked column name is ever concatenated into the text.

| Do | Do not |
|---|---|
| `sp_executesql` with a parameter list | `EXEC('... ' + @userInput)` |
| `QUOTENAME(@table)` for identifiers | Concatenate raw identifiers |
| `nvarchar(max)` and `N''` literals | `varchar` (breaks Unicode) |
| Validate identifiers against `sys.objects` / `sys.columns` | Trust the application |
| Print `@sql` while debugging | Debug in production blindly |

```sql
-- Dynamic table name, schema-qualified and quoted
DECLARE @schema sysname = N'Sales', @table sysname = N'Orders', @cnt int;
DECLARE @q nvarchar(max) = N'SELECT @n = COUNT(*) FROM ' + QUOTENAME(@schema) + N'.' + QUOTENAME(@table);
EXEC sys.sp_executesql @q, N'@n int OUTPUT', @n = @cnt OUTPUT;
SELECT @cnt AS RowCountResult;       -- 12

-- Loop over all user tables and report row counts
DECLARE @stmt nvarchar(max) = (
    SELECT STRING_AGG(CAST(N'SELECT ''' + s.name + N'.' + t.name + N''' AS T, COUNT(*) AS N FROM '
                           + QUOTENAME(s.name) + N'.' + QUOTENAME(t.name) AS nvarchar(max)), N' UNION ALL ')
    FROM sys.tables t JOIN sys.schemas s ON s.schema_id = t.schema_id WHERE s.name = N'Sales');
EXEC (@stmt);
```

An `IN (@list)` clause cannot take a comma-separated string; use `STRING_SPLIT` or a table-valued parameter instead of dynamic SQL.

## Cursors and set-based rewrites

```sql
-- Cursor version: print each customer's order count (slow pattern)
DECLARE @cid int, @cnt2 int;
DECLARE cur CURSOR LOCAL FAST_FORWARD READ_ONLY FOR SELECT CustomerId FROM Sales.Customers;
OPEN cur;
FETCH NEXT FROM cur INTO @cid;
WHILE @@FETCH_STATUS = 0
BEGIN
    SELECT @cnt2 = COUNT(*) FROM Sales.Orders WHERE CustomerId = @cid;
    PRINT CONCAT('Customer ', @cid, ': ', @cnt2);
    FETCH NEXT FROM cur INTO @cid;
END
CLOSE cur; DEALLOCATE cur;

-- Set-based rewrite: one statement
SELECT c.CustomerId, COUNT(o.OrderId) AS Orders
FROM Sales.Customers c LEFT JOIN Sales.Orders o ON o.CustomerId = c.CustomerId
GROUP BY c.CustomerId;
```

Rewrites for common cursor reasons:

| Cursor was used for | Set-based replacement |
|---|---|
| Running total / previous row | `SUM() OVER (... ROWS ...)`, `LAG` |
| Row-by-row update from another table | `UPDATE ... FROM ... JOIN` |
| Concatenate values | `STRING_AGG` |
| Call a procedure for every row | Convert it to an inline TVF and `CROSS APPLY` |
| Process in chunks | `WHILE` with `TOP (n)` batches |
| Hierarchy traversal | Recursive CTE |

When a cursor is unavoidable (for example running `ALTER INDEX` per table) always declare `LOCAL FAST_FORWARD`, which is the cheapest form, and close and deallocate it.

## Stored procedure templates

### Standard template

```sql
CREATE OR ALTER PROCEDURE Sales.uspCreateOrder
    @CustomerId  int,
    @EmployeeId  int            = NULL,           -- optional parameter with default
    @OrderDate   date           = NULL,
    @NewOrderId  int            OUTPUT            -- output parameter
AS
BEGIN
    SET NOCOUNT ON;                               -- suppress "rows affected" chatter
    SET XACT_ABORT ON;                            -- any run-time error rolls back the transaction

    IF NOT EXISTS (SELECT 1 FROM Sales.Customers WHERE CustomerId = @CustomerId)
        RETURN 1;                                 -- return code: unknown customer

    INSERT Sales.Orders (CustomerId, EmployeeId, OrderDate)
    VALUES (@CustomerId, @EmployeeId, ISNULL(@OrderDate, CAST(SYSDATETIME() AS date)));

    SET @NewOrderId = SCOPE_IDENTITY();
    RETURN 0;                                     -- success
END
GO

DECLARE @id int, @rc int;
EXEC @rc = Sales.uspCreateOrder @CustomerId = 1, @NewOrderId = @id OUTPUT;
SELECT @rc AS ReturnCode, @id AS NewOrderId;      -- 0, 13
```

| Mechanism | Carries | Use for |
|---|---|---|
| Return code | One `int` | Status only (0 = success) |
| `OUTPUT` parameter | Scalar values | Generated keys, counts |
| Result set | Rows | Data for the caller |
| `THROW` / `RAISERROR` | Errors | Failures; prefer over magic return codes |

Pass parameters by name (`@CustomerId = 1`) so reordering a signature never breaks callers.

### Table-valued parameters

```sql
CREATE TYPE Sales.OrderLineList AS TABLE
(
    ProductId int NOT NULL,
    Quantity  int NOT NULL CHECK (Quantity > 0),
    PRIMARY KEY (ProductId)
);
GO
CREATE OR ALTER PROCEDURE Sales.uspAddLines
    @OrderId int,
    @Lines   Sales.OrderLineList READONLY            -- TVPs must be READONLY
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @start int = ISNULL((SELECT MAX(LineNo) FROM Sales.OrderLines WHERE OrderId = @OrderId), 0);

    INSERT Sales.OrderLines (OrderId, LineNo, ProductId, Quantity, UnitPrice)
    SELECT @OrderId, @start + ROW_NUMBER() OVER (ORDER BY l.ProductId), l.ProductId, l.Quantity, p.ListPrice
    FROM   @Lines l JOIN Sales.Products p ON p.ProductId = l.ProductId;
END
GO

DECLARE @l Sales.OrderLineList;
INSERT @l VALUES (3, 2), (4, 12);
EXEC Sales.uspAddLines @OrderId = 13, @Lines = @l;
```

TVPs beat comma-separated strings and loops of single calls: one round trip, typed columns, and the optimizer sees a row count. ADO.NET passes them as a `DataTable` with `SqlDbType.Structured`.

### Optional-filter search procedure and parameter sniffing

```sql
CREATE OR ALTER PROCEDURE Sales.uspOrdersByCustomer @CustomerId int
AS
    SELECT OrderId, OrderDate, TotalAmount
    FROM   Sales.Orders
    WHERE  CustomerId = @CustomerId
    OPTION (OPTIMIZE FOR UNKNOWN);        -- or OPTION (RECOMPILE) for wildly skewed data
```

Query hints like `RECOMPILE` and `OPTIMIZE FOR` are the quickest way to defuse parameter sniffing; Query Store hints (chapter 27) do the same without a code change.

### Calling patterns

```sql
EXEC Sales.uspOrdersByCustomer 1;                         -- positional
EXEC Sales.uspOrdersByCustomer @CustomerId = 1;           -- named (preferred)
EXEC sys.sp_help 'Sales.uspCreateOrder';                  -- inspect parameters
INSERT #t EXEC Sales.uspOrdersByCustomer 1;               -- capture the result set
```

## Error handling

### The template

```sql
CREATE OR ALTER PROCEDURE Sales.uspCancelOrder @OrderId int
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;                                -- makes the transaction doomed on error

    BEGIN TRY
        BEGIN TRAN;

        UPDATE Sales.Orders SET Status = 'Cancelled' WHERE OrderId = @OrderId AND Status IN ('Open','Shipped');
        IF @@ROWCOUNT = 0
            THROW 50010, 'Order not found or not cancellable.', 1;

        DELETE FROM Sales.OrderLines WHERE OrderId = @OrderId AND 1 = 0;   -- example second statement

        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;                  -- or test XACT_STATE() <> 0

        -- Log (dbo.ErrorLog is a simple logging table you create), then re-raise the original error
        INSERT dbo.ErrorLog (ErrorNumber, Severity, State, Procedure_, Line, Message, LoggedAt)
        VALUES (ERROR_NUMBER(), ERROR_SEVERITY(), ERROR_STATE(), ERROR_PROCEDURE(),
                ERROR_LINE(), ERROR_MESSAGE(), SYSUTCDATETIME());
        THROW;                                         -- bare THROW re-raises, preserving number and line
    END CATCH
END
```

Facts to remember:

| Topic | Behavior |
|---|---|
| `SET XACT_ABORT ON` | Any run-time error aborts the batch and rolls back the transaction; without it, many errors leave the transaction open and continue |
| `XACT_STATE()` | 1 = committable, -1 = doomed (must roll back), 0 = none |
| `THROW;` | Re-raises inside CATCH with the original number, severity 16 minimum, and ends the batch |
| `THROW 50000, 'text', 1` | User error number must be 50000 or higher; the statement before must end with a semicolon |
| `RAISERROR` | Older; supports printf formatting and severity below 11 for messages; does not preserve original number |
| `ERROR_*()` functions | Only valid inside CATCH; return NULL outside |
| TRY/CATCH limits | Does not catch compile errors in the same scope, severity 20+ that kills the connection, or attentions (timeouts, client cancel) |

```sql
-- THROW with formatted message
DECLARE @msg nvarchar(2048) = FORMATMESSAGE('Order %d has status %s.', 7, 'Closed');
THROW 50020, @msg, 1;

-- Test an error condition
BEGIN TRY SELECT 1 / 0; END TRY
BEGIN CATCH SELECT ERROR_NUMBER() AS Num, ERROR_MESSAGE() AS Msg; END CATCH;
-- Num 8134, Msg: Divide by zero error encountered.
```

### Nested procedures and transactions

A procedure that may be called inside or outside a transaction should only own the transaction it starts:

```sql
DECLARE @own bit = IIF(@@TRANCOUNT = 0, 1, 0);
IF @own = 1 BEGIN TRAN; ELSE SAVE TRAN sp_inner;
-- ... work ...
-- on error:  IF @own = 1 ROLLBACK; ELSE IF XACT_STATE() = 1 ROLLBACK TRAN sp_inner;
-- on success: IF @own = 1 COMMIT;
```

`ROLLBACK` always rolls back the **outermost** transaction regardless of nesting level; only a savepoint gives partial rollback.

## Retry on deadlock

Deadlock victims get error 1205 and the work can simply be re-run. The retry loop must sit **outside** any transaction (typically in the caller or in a wrapper procedure).

```sql
CREATE OR ALTER PROCEDURE Sales.uspCloseOrderWithRetry @OrderId int
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @try int = 1, @max int = 4, @delay varchar(12);

    WHILE @try <= @max
    BEGIN
        BEGIN TRY
            EXEC Sales.uspCancelOrder @OrderId;           -- the transactional worker
            RETURN 0;                                      -- success
        END TRY
        BEGIN CATCH
            IF ERROR_NUMBER() IN (1205, 1222) AND @try < @max     -- deadlock victim, lock timeout
            BEGIN
                SET @try += 1;
                SET @delay = CONVERT(varchar(12), CAST(DATEADD(MILLISECOND, 100 * POWER(2, @try) + ABS(CHECKSUM(NEWID())) % 100, 0) AS time(3)));   -- hh:mm:ss.mmm
                WAITFOR DELAY @delay;                       -- exponential backoff with jitter
            END
            ELSE THROW;                                     -- other error or retries exhausted
        END CATCH
    END
END
```

**How it flows — deadlock retry wrapper**

```mermaid
flowchart TD
  A["Wrapper procedure<br/>@try = 1, @max = 4"]:::input --> B["EXEC worker procedure<br/>owns BEGIN TRAN and COMMIT"]:::step
  B --> C{"Error raised?"}:::logic
  C -->|no| D["RETURN 0<br/>success"]:::output
  C -->|yes| E{"Error 1205 or 1222<br/>and @try < @max?"}:::logic
  E -->|no| F["THROW<br/>surface the error"]:::warn
  E -->|yes| G["WAITFOR DELAY<br/>exponential backoff plus jitter"]:::step
  G --> H["@try += 1"]:::step
  H --> B
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The deadlock victim's transaction is already rolled back, so the wrapper simply starts a fresh attempt after a growing, randomized pause. Other errors and exhausted retries are rethrown.

Retrying while an outer transaction is open is wrong: a deadlock rolls that transaction back entirely, so the retry would run outside what the caller believes is atomic. Cloud applications should add the same logic in the client for transient error codes (chapter 18).

## Functions

### Scalar functions and inlining [2019]

```sql
CREATE OR ALTER FUNCTION Sales.fnOrderBand (@Amount decimal(12,2))
RETURNS varchar(10)
WITH SCHEMABINDING
AS
BEGIN
    RETURN CASE WHEN @Amount >= 1000 THEN 'Large' WHEN @Amount >= 200 THEN 'Medium' ELSE 'Small' END;
END
GO
SELECT OrderId, TotalAmount, Sales.fnOrderBand(TotalAmount) AS Band FROM Sales.Orders;
```

Before 2019 each call ran as a separate invocation per row and blocked parallelism, so scalar UDFs were a classic performance killer. With **scalar UDF inlining** (compatibility level 150+, **[2019]** **[Azure]**) simple functions are expanded into the calling query. Check with `SELECT is_inlineable FROM sys.sql_modules WHERE object_id = OBJECT_ID('Sales.fnOrderBand')`. Functions that use table variables, time-dependent intrinsics, loops, or `WITH ENCRYPTION` may not be inlinable.

### Inline TVF vs multi-statement TVF

```sql
-- Inline table-valued function: a parameterized view; the optimizer expands it
CREATE OR ALTER FUNCTION Sales.fnCustomerOrders (@CustomerId int)
RETURNS TABLE
AS
RETURN (SELECT OrderId, OrderDate, Status, TotalAmount FROM Sales.Orders WHERE CustomerId = @CustomerId);
GO
-- Multi-statement TVF: builds a table variable, a black box for the optimizer
CREATE OR ALTER FUNCTION Sales.fnCustomerOrdersMS (@CustomerId int)
RETURNS @r TABLE (OrderId int, OrderDate date, TotalAmount decimal(12,2))
AS
BEGIN
    INSERT @r SELECT OrderId, OrderDate, TotalAmount FROM Sales.Orders WHERE CustomerId = @CustomerId;
    RETURN;
END
GO
SELECT c.Name, f.OrderId, f.TotalAmount
FROM   Sales.Customers c CROSS APPLY Sales.fnCustomerOrders(c.CustomerId) f;
```

| | Inline TVF | Multi-statement TVF |
|---|---|---|
| Body | Single `RETURN (SELECT ...)` | `BEGIN ... END` with a table variable |
| Optimization | Merged into the outer plan | Separate; fixed row estimate (100, or actual with interleaved execution in 2017+) |
| Statistics | From base tables | None |
| Parallelism | Yes | Often limited |
| Use when | Almost always | Logic that truly needs multiple statements |

Functions cannot have side effects: no DML on permanent tables, no `TRY/CATCH`, no `EXEC` of dynamic SQL, and no `NEWID()` in scalar functions (use a view to expose it).

## Triggers

### Audit trigger (AFTER)

```sql
CREATE TABLE dbo.ProductAudit
(
    AuditId int IDENTITY PRIMARY KEY, ProductId int, OldPrice decimal(10,2), NewPrice decimal(10,2),
    ChangedBy sysname DEFAULT SUSER_SNAME(), ChangedAt datetime2 DEFAULT SYSUTCDATETIME()
);
GO
CREATE OR ALTER TRIGGER Sales.trgProducts_PriceAudit
ON Sales.Products
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE(ListPrice) RETURN;                       -- skip if the column was not in the SET list

    INSERT dbo.ProductAudit (ProductId, OldPrice, NewPrice)
    SELECT d.ProductId, d.ListPrice, i.ListPrice
    FROM   inserted i JOIN deleted d ON d.ProductId = i.ProductId
    WHERE  i.ListPrice <> d.ListPrice;
END
```

**How it flows — AFTER trigger execution**

```mermaid
flowchart LR
  A["UPDATE Sales.Products<br/>SET ListPrice, many rows"]:::input --> B["Rows modified<br/>inside the transaction"]:::step
  B --> C["Engine fills pseudo-tables<br/>inserted = new, deleted = old"]:::data
  C --> D["Trigger fires once<br/>per statement"]:::logic
  D --> E{"UPDATE ListPrice<br/>in SET list?"}:::logic
  E -->|no| F["RETURN<br/>skip work"]:::step
  E -->|yes| G["Set-based INSERT into ProductAudit<br/>JOIN inserted to deleted"]:::step
  G --> H["Statement commits<br/>data and audit rows together"]:::output
  D -.->|trigger error or ROLLBACK| I["Whole statement rolled back"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The trigger runs inside the same transaction as the statement and sees all affected rows at once. If it fails, the original change is undone too.

Triggers fire **once per statement**, not once per row, so `inserted` and `deleted` can contain many rows (or none). Never write `SELECT @x = ListPrice FROM inserted`. For a multi-row-safe design always use set-based joins to `inserted`/`deleted`. Keep trigger logic short because it extends the originating transaction and its locks.

### INSTEAD OF trigger

```sql
CREATE OR ALTER TRIGGER Sales.trgCustomers_SoftDelete
ON Sales.Customers
INSTEAD OF DELETE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE c SET Name = N'[deleted] ' + c.Name
    FROM Sales.Customers c JOIN deleted d ON d.CustomerId = c.CustomerId;
END
```

`INSTEAD OF` triggers replace the statement, so they enable updatable complex views and soft-delete patterns. They can't be defined on tables with a cascading FK for the same action.

### DDL and logon triggers

```sql
CREATE OR ALTER TRIGGER trgNoDropTable ON DATABASE FOR DROP_TABLE
AS
BEGIN
    DECLARE @e xml = EVENTDATA();
    PRINT 'Blocked: ' + @e.value('(/EVENT_INSTANCE/ObjectName)[1]', 'nvarchar(200)');
    ROLLBACK;
END
GO
DISABLE TRIGGER trgNoDropTable ON DATABASE;
DROP TRIGGER IF EXISTS trgNoDropTable ON DATABASE;
```

Logon triggers run server-wide (`ON ALL SERVER FOR LOGON`) and a faulty one can lock everyone out; keep the dedicated administrator connection (`sqlcmd -A`) in mind. `sp_configure 'disallow results from triggers'` is recommended to be 1 since returning result sets from triggers is deprecated.

Trigger order and recursion: `sp_settriggerorder` sets first and last AFTER triggers; recursive and nested triggers are governed by `RECURSIVE_TRIGGERS` (database) and `nested triggers` (server).

## SEQUENCE usage

```sql
CREATE SEQUENCE Sales.seqTicket AS bigint START WITH 1 INCREMENT BY 1 CACHE 100;

-- Default on a column
CREATE TABLE dbo.Tickets
(
    TicketNo bigint NOT NULL CONSTRAINT DF_Tickets_No DEFAULT (NEXT VALUE FOR Sales.seqTicket) PRIMARY KEY,
    Title    nvarchar(100) NOT NULL
);

-- Get the number first, then use it in several tables
DECLARE @n bigint = NEXT VALUE FOR Sales.seqTicket;
INSERT dbo.Tickets (TicketNo, Title) VALUES (@n, N'Install SQL Server');

-- Allocate numbers for a multi-row insert, ordered
INSERT dbo.Tickets (Title)
OUTPUT inserted.TicketNo, inserted.Title
SELECT Name FROM Sales.Products;                     -- each row gets a distinct number

-- Per-row numbering in a SELECT with explicit order
SELECT NEXT VALUE FOR Sales.seqTicket OVER (ORDER BY Name) AS n, Name FROM Sales.Products;
```

Prefer a sequence to `IDENTITY` when numbers are shared across tables, must be known before the insert, or need to be allocated in blocks. `CACHE` improves speed; accept that a restart can skip numbers. `NEXT VALUE FOR` is not allowed in views, UDFs, subqueries, CTEs, or `CHECK` constraints.

## Handy snippets

```sql
-- Idempotent deployment scaffolding
IF OBJECT_ID(N'dbo.Settings', N'U') IS NULL
    CREATE TABLE dbo.Settings (K varchar(50) PRIMARY KEY, V nvarchar(200) NOT NULL);

-- Application locks: serialize a critical section without a table
DECLARE @r int;
EXEC @r = sys.sp_getapplock @Resource = N'nightly-load', @LockMode = 'Exclusive', @LockOwner = 'Session', @LockTimeout = 0;
IF @r >= 0 BEGIN /* work */ EXEC sys.sp_releaseapplock @Resource = N'nightly-load', @LockOwner = 'Session'; END

-- Run a statement with a hint for all queries of a procedure
CREATE OR ALTER PROCEDURE Sales.uspReport AS SELECT COUNT(*) FROM Sales.Orders OPTION (MAXDOP 2, RECOMPILE);

-- Progress messages during long loops
RAISERROR(N'Processed %d rows', 0, 1, 50000) WITH NOWAIT;
```

## Key points
- Use `SET NOCOUNT ON` and `SET XACT_ABORT ON` at the top of every procedure that modifies data.
- Choose CTE for readability, `#temp` for large or reused sets, and table variables for tiny sets and TVPs; a CTE referenced twice is evaluated twice.
- Dynamic SQL: parameters for values via `sp_executesql`, `QUOTENAME` plus catalog validation for identifiers, `nvarchar(max)` throughout.
- Replace cursors with window functions, joins, `STRING_AGG`, `APPLY` or batched `TOP (n)` loops; when a cursor is needed use `LOCAL FAST_FORWARD`.
- Error template: `BEGIN TRY / BEGIN TRAN ... COMMIT / CATCH: ROLLBACK, log, THROW;`; bare `THROW` preserves the original error.
- Retry deadlocks (1205) outside the transaction with backoff and a retry limit.
- Prefer inline TVFs; scalar UDFs are inlinable only on compatibility 150+ and only when simple, and multi-statement TVFs hide statistics.
- Triggers are per statement: always handle multi-row `inserted` and `deleted`, and keep them tiny.
- Sequences are shareable and allocatable before insert; expect gaps.

## Quiz
Q: Which approach makes dynamic SQL safe against injection?
- [ ] Doubling single quotes in input
- [x] Passing values as parameters to `sp_executesql` and quoting identifiers with `QUOTENAME`
- [ ] Using `varchar` instead of `nvarchar`
Why: Parameters keep data separate from code and QUOTENAME neutralizes identifier injection.

Q: What does `SET XACT_ABORT ON` change?
- [ ] It disables TRY/CATCH
- [x] A run-time error aborts the batch and rolls back the open transaction
- [ ] It makes COMMIT asynchronous
Why: Without it many errors leave the transaction open and execution continues.

Q: Why is a retry loop for deadlock victims placed outside the transaction?
- [ ] Retry loops cannot contain TRY/CATCH
- [x] A deadlock rolls back the whole transaction, so re-running inside an outer transaction would break atomicity
- [ ] WAITFOR is disallowed inside transactions
Why: The victim transaction is gone; only a fresh transaction started by the retry is correct.

Q: How many rows can `inserted` contain in an AFTER UPDATE trigger?
- [ ] Always exactly one
- [ ] At most one per column
- [x] Zero, one or many, because the trigger fires once per statement
Why: Triggers are statement-level, so code must be set-based.

Q: Which function type lets the optimizer merge its body into the calling query?
- [ ] Multi-statement table-valued function
- [x] Inline table-valued function
- [ ] CLR scalar function
Why: An inline TVF is a single SELECT that is expanded like a view, giving accurate estimates and parallel plans.

Q: Which temporary structure keeps its rows after `ROLLBACK`?
- [ ] `#temp` table
- [ ] CTE
- [x] Table variable
Why: Table variables are not part of the user transaction's rollback, which makes them useful for logging errors.
