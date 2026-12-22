<!-- part: Query reference & cookbook -->
# DML Reference: INSERT, UPDATE, DELETE, OUTPUT, MERGE and Bulk Loading

> Every data-modification statement in T-SQL with a runnable sample, the result you should see, and the pitfalls that bite in production.

All samples use the Sales schema from chapter 20. Where a sample would damage the seed data, it works on scratch tables (`dbo.CustomerStage`, `dbo.OrderArchive`). Wrap experiments in `BEGIN TRAN ... ROLLBACK` while you learn.

```mermaid
flowchart LR
    A["Client statement"] --> B["Parse and bind"]
    B --> C["Plan: locate rows"]
    C --> D["Modify pages in buffer pool"]
    D --> E["Log record to transaction log"]
    D --> F["Triggers fire"]
    D --> G["OUTPUT rows returned"]
    E --> H["Commit: log flush"]
```

## INSERT

### Single row and multi-row VALUES

```sql
INSERT INTO Sales.Customers (Name, Email, Country)
VALUES (N'Litware', N'sales@litware.com', N'USA');            -- one row

INSERT INTO Sales.Products (Name, Category, ListPrice)
VALUES (N'Bell',        N'Accessories', 8.00),
       (N'Frame Pump',  N'Accessories', 22.00),
       (N'Cycling Cap', N'Clothing',    18.00);               -- table value constructor, max 1000 rows
```

Always list the columns. `INSERT t VALUES (...)` without a column list breaks the day someone adds a column. The row constructor is limited to 1,000 rows per statement; beyond that, use `INSERT ... SELECT` or bulk load.

The same constructor works as a derived table, which is a handy way to inline small lookup data:

```sql
SELECT v.Code, v.Label
FROM (VALUES ('O','Open'), ('S','Shipped'), ('C','Closed')) AS v(Code, Label);
```

| Code | Label |
|---|---|
| O | Open |
| S | Shipped |
| C | Closed |

### INSERT ... SELECT

```sql
CREATE TABLE dbo.OrderArchive
(
    OrderId int NOT NULL PRIMARY KEY, CustomerId int NOT NULL,
    OrderDate date NOT NULL, TotalAmount decimal(12,2) NOT NULL
);

INSERT INTO dbo.OrderArchive (OrderId, CustomerId, OrderDate, TotalAmount)
SELECT OrderId, CustomerId, OrderDate, TotalAmount
FROM   Sales.Orders
WHERE  Status = 'Closed' AND OrderDate < '2025-06-01';
-- (4 rows affected)
```

Under the default database settings this can be minimally logged only for heap or empty-clustered targets with `WITH (TABLOCK)` and bulk-logged or simple recovery. Otherwise every row is fully logged.

```sql
INSERT INTO dbo.OrderArchive WITH (TABLOCK) (OrderId, CustomerId, OrderDate, TotalAmount)
SELECT OrderId, CustomerId, OrderDate, TotalAmount FROM Sales.Orders WHERE OrderId > 100;
```

### INSERT ... EXEC

```sql
CREATE TABLE #Result (OrderId int, CustomerId int, TotalAmount decimal(12,2));

INSERT INTO #Result (OrderId, CustomerId, TotalAmount)
EXEC Sales.uspGetOrdersByStatus @Status = 'Open';       -- procedure must return exactly these columns

INSERT INTO #Result EXEC (N'SELECT OrderId, CustomerId, TotalAmount FROM Sales.Orders');   -- dynamic SQL
```

The target can't be the source of a nested `INSERT ... EXEC`: you can't nest two of them in the same call chain. Use a TVF, a table-valued parameter or a session temp table when that is a problem.

### DEFAULT VALUES and DEFAULT keyword

```sql
CREATE TABLE dbo.Ticket
(
    TicketId int IDENTITY PRIMARY KEY,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    Status varchar(10) NOT NULL DEFAULT 'New'
);

INSERT INTO dbo.Ticket DEFAULT VALUES;                         -- every column takes its default
INSERT INTO dbo.Ticket (Status) VALUES (DEFAULT);              -- explicit default for one column
```

### SELECT INTO

```sql
SELECT o.OrderId, o.CustomerId, o.OrderDate, o.TotalAmount
INTO   dbo.OrdersCopy                              -- creates the table
FROM   Sales.Orders o
WHERE  o.OrderDate >= '2026-01-01';

SELECT * INTO #t FROM Sales.Orders WHERE 1 = 0;   -- clone structure only, no rows
```

`SELECT INTO` copies column names, types and nullability and the IDENTITY property, but **not** keys, indexes, constraints or defaults. Add them afterwards. It can be minimally logged and is the quickest way to build a staging table. Since SQL Server 2017 you can also choose the filegroup: `INTO dbo.t ON FG_Archive`.

### Reading the generated key

```sql
INSERT INTO Sales.Customers (Name, Country) VALUES (N'Proseware', N'USA');
SELECT SCOPE_IDENTITY() AS NewCustomerId;                       -- 8

-- Preferred for multi-row inserts: OUTPUT
INSERT INTO Sales.Products (Name, Category, ListPrice)
OUTPUT inserted.ProductId, inserted.Name
VALUES (N'Saddle', N'Accessories', 55.00), (N'Tire', N'Accessories', 35.00);
```

| ProductId | Name |
|---|---|
| 10 | Saddle |
| 11 | Tire |

## UPDATE

### Basic and expression updates

```sql
UPDATE Sales.Products SET ListPrice = ListPrice * 1.05 WHERE Category = N'Bikes';

UPDATE Sales.Customers
SET    Email = LOWER(Email), Country = N'United States'
WHERE  Country = N'USA';                                          -- multiple columns

-- Compound assignment and variable capture
DECLARE @newPrice decimal(10,2);
UPDATE Sales.Products SET @newPrice = ListPrice = ListPrice + 1 WHERE ProductId = 3;
SELECT @newPrice AS NewPrice;                                     -- 46.00
```

All right-hand expressions see the **pre-update** column values: `SET a = b, b = a` swaps two columns without a temp variable.

### UPDATE with JOIN

```sql
-- Recalculate order totals from the lines
UPDATE o
SET    o.TotalAmount = x.Total
FROM   Sales.Orders AS o
JOIN  (SELECT OrderId, SUM(Quantity * UnitPrice) AS Total
       FROM Sales.OrderLines GROUP BY OrderId) AS x
       ON x.OrderId = o.OrderId
WHERE  o.TotalAmount <> x.Total;
```

Alias the target after `UPDATE`, not the table name, so the intent is unambiguous. When the join is one-to-many, SQL Server picks an arbitrary matching row without warning. Guard against that by aggregating first, as above.

```sql
-- Update from another table, using LEFT JOIN to also blank missing matches
UPDATE c
SET    c.Phone = ISNULL(s.Phone, c.Phone)
FROM   Sales.Customers c
LEFT JOIN dbo.CustomerStage s ON s.CustomerId = c.CustomerId;
```

### UPDATE through a CTE

```sql
WITH Cheap AS
(
    SELECT ProductId, ListPrice, ROW_NUMBER() OVER (ORDER BY ListPrice) AS rn
    FROM   Sales.Products
)
UPDATE Cheap SET ListPrice = ListPrice + 0.50 WHERE rn <= 2;      -- the two cheapest products
```

A CTE, derived table or updatable view can be the target as long as each row maps to exactly one base-table row. This is the clean way to update "the top N by some ordering", since `UPDATE TOP` has no `ORDER BY`.

### UPDATE TOP

```sql
UPDATE TOP (100) Sales.Orders
SET    Status = 'Closed'
WHERE  Status = 'Shipped' AND OrderDate < DATEADD(DAY, -30, CAST(GETDATE() AS date));
```

`TOP` here picks rows in an **undefined** order. It is perfect for batching (see below) but not for "the 100 oldest" unless you go through a CTE with `ORDER BY`.

### Common UPDATE patterns

```sql
-- Swap values
UPDATE dbo.Pair SET a = b, b = a;

-- Conditional update with CASE
UPDATE Sales.Employees
SET    Salary = CASE WHEN Department = N'Sales' THEN Salary * 1.04
                     WHEN Department = N'IT'    THEN Salary * 1.06
                     ELSE Salary END;

-- Update with a correlated subquery
UPDATE c SET c.Name = c.Name + N' (VIP)'
FROM Sales.Customers c
WHERE (SELECT SUM(TotalAmount) FROM Sales.Orders o WHERE o.CustomerId = c.CustomerId) > 3000;

-- Append to a large-value column in place (.WRITE, only for varchar(max))
UPDATE dbo.Docs SET Body.WRITE(N' appended', NULL, NULL) WHERE DocId = 1;
```

## DELETE

### Basic, with JOIN and with subquery

```sql
DELETE FROM Sales.OrderLines WHERE OrderId = 6;                    -- delete child rows

-- Delete using a join: remove orders whose customer is flagged
DELETE o
FROM   Sales.Orders o
JOIN   dbo.BlockedCustomers b ON b.CustomerId = o.CustomerId;

-- Same idea with EXISTS (often clearer and never multiplies rows)
DELETE FROM Sales.Orders
WHERE  Status = 'Cancelled'
  AND  EXISTS (SELECT 1 FROM Sales.Customers c WHERE c.CustomerId = Orders.CustomerId AND c.Country = N'UK');
```

### DELETE TOP in batches

Deleting millions of rows in one statement escalates locks to the table, bloats the log and can block everyone. Delete in small batches instead.

```sql
DECLARE @batch int = 5000, @deleted int = 1;

WHILE @deleted > 0
BEGIN
    DELETE TOP (@batch) FROM dbo.EventLog
    WHERE  CreatedAt < DATEADD(MONTH, -12, SYSUTCDATETIME());

    SET @deleted = @@ROWCOUNT;

    -- let log backups or replication catch up if needed
    WAITFOR DELAY '00:00:00.200';
END
```

**How it flows — batched delete loop**

```mermaid
flowchart LR
  A["Start<br/>@deleted = 1"]:::input --> B{"@deleted > 0?"}:::logic
  B -->|yes| C["DELETE TOP 5000<br/>indexed WHERE on CreatedAt"]:::step
  C --> D["Commit batch<br/>locks released, small log"]:::data
  D --> E["WAITFOR DELAY 200 ms<br/>log backup catches up"]:::step
  E --> F["@deleted = @@ROWCOUNT"]:::step
  F --> B
  B -->|no| G["All old rows gone<br/>no table-level lock held"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Each loop deletes a small slice and commits, so locks never escalate and the log can truncate between batches. The loop ends when a batch deletes zero rows.

Keep the batch under about 5,000 rows to stay below the lock escalation threshold. Make sure the `WHERE` column is indexed (here a clustered index on `CreatedAt`), otherwise every batch rescans the table. Under FULL recovery take frequent log backups while it runs. Under SIMPLE recovery a checkpoint between batches keeps the log small.

When you need an ordered delete, go through a CTE:

```sql
WITH oldest AS (SELECT TOP (1000) * FROM dbo.EventLog ORDER BY CreatedAt)
DELETE FROM oldest;
```

### TRUNCATE

```sql
TRUNCATE TABLE dbo.OrderArchive;
TRUNCATE TABLE dbo.Fact WITH (PARTITIONS (1, 3 TO 5));      -- [2016+] selected partitions
```

| | DELETE (no WHERE) | TRUNCATE TABLE |
|---|---|---|
| Logging | Every row logged | Page deallocations logged only |
| Triggers | Fire | Do not fire |
| Identity | Not reset | Reset to seed |
| Foreign keys | Allowed | Blocked if any FK references the table |
| Permission | DELETE | ALTER on the table |
| Rollback | Yes | Yes (inside a transaction) |
| Speed | Proportional to rows | Almost instant |

Truncate is fully transactional in SQL Server, unlike in some other databases.

## OUTPUT clause

`OUTPUT` returns the affected rows from INSERT, UPDATE, DELETE and MERGE using the pseudo-tables `inserted` and `deleted`. For UPDATE you get both the before and after image.

### To the client

```sql
UPDATE Sales.Products
SET    ListPrice = ListPrice * 0.90
OUTPUT deleted.ProductId, deleted.ListPrice AS OldPrice, inserted.ListPrice AS NewPrice
WHERE  Category = N'Accessories' AND ListPrice > 40;
```

| ProductId | OldPrice | NewPrice |
|---|---|---|
| 3 | 45.00 | 40.50 |
| 10 | 55.00 | 49.50 |

### INTO a table (audit, queue, archive)

```sql
CREATE TABLE dbo.PriceAudit
(
    ProductId int, OldPrice decimal(10,2), NewPrice decimal(10,2),
    ChangedAt datetime2 DEFAULT SYSUTCDATETIME(), ChangedBy sysname DEFAULT SUSER_SNAME()
);

UPDATE Sales.Products
SET    ListPrice = 1300
OUTPUT deleted.ProductId, deleted.ListPrice, inserted.ListPrice
INTO   dbo.PriceAudit (ProductId, OldPrice, NewPrice)
WHERE  ProductId = 1;
```

The `INTO` target cannot be a table that participates in a foreign key or has enabled triggers or rules. Use a temp table or table variable in those cases.

### Archive in a single atomic statement

```sql
DELETE FROM Sales.Orders
OUTPUT deleted.OrderId, deleted.CustomerId, deleted.OrderDate, deleted.TotalAmount
INTO   dbo.OrderArchive (OrderId, CustomerId, OrderDate, TotalAmount)
WHERE  Status = 'Cancelled';
```

### Capture identity values for a multi-row insert and map them

```sql
DECLARE @map TABLE (OldId int, NewId int);

MERGE Sales.Products AS t
USING (SELECT ProductId, Name + N' v2' AS Name, Category, ListPrice FROM Sales.Products WHERE Category = N'Clothing') AS s
   ON 1 = 0                                           -- never matches, so always INSERT
WHEN NOT MATCHED THEN
    INSERT (Name, Category, ListPrice) VALUES (s.Name, s.Category, s.ListPrice)
OUTPUT s.ProductId, inserted.ProductId INTO @map (OldId, NewId);
```

This is the only way to get the **source** key together with the new identity from a multi-row insert; a plain `INSERT ... OUTPUT` can only reference `inserted`. It is the standard trick for cloning parent and child rows.

### Queue-style "claim a row" pattern

```sql
WITH nxt AS
(
    SELECT TOP (1) * FROM dbo.WorkQueue WITH (ROWLOCK, READPAST, UPDLOCK)
    WHERE Status = 'New' ORDER BY QueueId
)
UPDATE nxt SET Status = 'Processing', StartedAt = SYSUTCDATETIME()
OUTPUT inserted.QueueId, inserted.Payload;
```

`READPAST` skips rows locked by other workers so many consumers run in parallel without blocking each other.

## MERGE

`MERGE` compares a target to a source and performs INSERT, UPDATE or DELETE in one statement.

```sql
CREATE TABLE dbo.CustomerStage (CustomerId int, Name nvarchar(100), Email nvarchar(200), Country nvarchar(50));
INSERT dbo.CustomerStage VALUES (1, N'Contoso Ltd', N'orders@contoso.com', N'USA'),   -- changed email
                                (4, N'Tailspin Toys', NULL, N'UK'),                    -- unchanged
                                (99, N'Lucerne Pub', N'hi@lucerne.ch', N'Switzerland');-- new

MERGE Sales.Customers AS tgt
USING dbo.CustomerStage AS src
   ON tgt.CustomerId = src.CustomerId
WHEN MATCHED AND (tgt.Email <> src.Email OR (tgt.Email IS NULL AND src.Email IS NOT NULL)
                                          OR (tgt.Email IS NOT NULL AND src.Email IS NULL)) THEN
    UPDATE SET tgt.Email = src.Email
WHEN NOT MATCHED BY TARGET THEN
    INSERT (Name, Email, Country) VALUES (src.Name, src.Email, src.Country)
WHEN NOT MATCHED BY SOURCE AND tgt.Country = N'Germany' THEN
    DELETE
OUTPUT $action AS Action, inserted.CustomerId AS NewId, deleted.CustomerId AS OldId;
```

| Action | NewId | OldId |
|---|---|---|
| UPDATE | 1 | 1 |
| INSERT | 9 | NULL |
| DELETE | NULL | 3 |

**How it flows — MERGE row matching**

```mermaid
flowchart TD
  A["Source row<br/>dbo.CustomerStage"]:::input --> B{"ON tgt.CustomerId = src.CustomerId"}:::logic
  T["Target row<br/>Sales.Customers"]:::data --> B
  B -->|matched, Email differs| C["WHEN MATCHED<br/>UPDATE SET Email"]:::step
  B -->|source only| D["WHEN NOT MATCHED BY TARGET<br/>INSERT new customer"]:::step
  B -->|target only| E["WHEN NOT MATCHED BY SOURCE<br/>DELETE, guarded by Country"]:::warn
  C --> F["OUTPUT $action<br/>inserted and deleted images"]:::output
  D --> F
  E --> F
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The join on the key splits rows into three groups, and each group triggers its own action. The by-source delete is dangerous with a partial source, so guard it.

The three branches:

| Branch | Rows | Allowed actions |
|---|---|---|
| `WHEN MATCHED` | Key exists in both | UPDATE or DELETE (up to two clauses, the first needs an extra AND condition) |
| `WHEN NOT MATCHED [BY TARGET]` | In source only | INSERT |
| `WHEN NOT MATCHED BY SOURCE` | In target only | UPDATE or DELETE |

The statement must end with a semicolon. `$action` returns `INSERT`, `UPDATE` or `DELETE` for each row.

(The DELETE above only applies because Northwind GmbH is in Germany and missing from the stage. In real feeds guard the BY SOURCE branch carefully; a partial source will wipe the target.)

### MERGE pitfalls

1. **Duplicate source keys.** If two source rows match one target row, the statement fails with "The MERGE statement attempted to UPDATE or DELETE the same row more than once". Deduplicate the source first with `ROW_NUMBER()`.
2. **Concurrency.** MERGE is not atomic against other sessions. Two sessions can both see "not matched" and both insert, causing a primary key violation. Add `WITH (HOLDLOCK)` to the target (serializable range locks) or retry:

```sql
MERGE Sales.Customers WITH (HOLDLOCK) AS tgt
USING (VALUES (7, N'Fourth Coffee')) AS src (CustomerId, Name) ON tgt.CustomerId = src.CustomerId
WHEN MATCHED THEN UPDATE SET Name = src.Name
WHEN NOT MATCHED THEN INSERT (Name, Country) VALUES (src.Name, N'USA');
```

3. **NULL comparisons.** `tgt.Col <> src.Col` is UNKNOWN when either side is NULL, so changes to or from NULL are skipped. Use `EXCEPT` for a NULL-safe test: `WHEN MATCHED AND EXISTS (SELECT src.Email EXCEPT SELECT tgt.Email)`. SQL Server 2022 also adds `IS DISTINCT FROM` **[2022]**: `AND tgt.Email IS DISTINCT FROM src.Email`.
4. **Triggers.** Triggers fire once per action type, and `@@ROWCOUNT` inside them reflects the whole MERGE. Test carefully.
5. **Unsupported combinations.** The target can't have a remote source, and an indexed view on the target restricts what you can do. Historically there were a handful of bugs with filtered indexes, temporal tables and columnstore targets. Many teams ban MERGE in favour of explicit statements.
6. **Cascade and identity.** MERGE into a table that is the target of `ON DELETE CASCADE` follows the same cascade rules as DELETE, so a `NOT MATCHED BY SOURCE` delete may remove child rows.

## Upsert patterns

### 1. UPDATE then INSERT inside a transaction (safest, no MERGE)

```sql
CREATE OR ALTER PROCEDURE Sales.uspUpsertCustomer
    @CustomerId int, @Name nvarchar(100), @Country nvarchar(50)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRAN;

    UPDATE Sales.Customers WITH (UPDLOCK, SERIALIZABLE)
    SET    Name = @Name, Country = @Country
    WHERE  CustomerId = @CustomerId;

    IF @@ROWCOUNT = 0
    BEGIN
        SET IDENTITY_INSERT Sales.Customers ON;
        INSERT Sales.Customers (CustomerId, Name, Country) VALUES (@CustomerId, @Name, @Country);
        SET IDENTITY_INSERT Sales.Customers OFF;
    END
    COMMIT;
END
```

**How it flows — safe upsert without MERGE**

```mermaid
flowchart TD
  A["Call uspUpsertCustomer<br/>@CustomerId, @Name"]:::input --> B["BEGIN TRAN<br/>XACT_ABORT ON"]:::step
  B --> C["UPDATE WITH UPDLOCK, SERIALIZABLE<br/>locks key range even if absent"]:::logic
  C --> D{"@@ROWCOUNT = 0?"}:::logic
  D -->|no, row existed| E["Row updated"]:::data
  D -->|yes, no row| F["INSERT new customer<br/>range lock blocks racers"]:::step
  E --> G["COMMIT<br/>locks released"]:::output
  F --> G
  H["Concurrent session<br/>same key"]:::warn -.->|waits on range lock| C
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The serializable range lock covers the gap where the row would be, so no other session can insert the same key between the update check and the insert.

The `UPDLOCK, SERIALIZABLE` hints lock the key range even when the row does not exist, so a concurrent session can't slip in between the UPDATE and the INSERT.

### 2. Insert if not exists

```sql
INSERT INTO Sales.Products (Name, Category, ListPrice)
SELECT N'Bell', N'Accessories', 8.00
WHERE NOT EXISTS (SELECT 1 FROM Sales.Products WITH (UPDLOCK, HOLDLOCK) WHERE Name = N'Bell');
```

### 3. Try-insert, catch duplicate, update

```sql
BEGIN TRY
    INSERT dbo.Counter (Id, N) VALUES (1, 1);
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() IN (2601, 2627)       -- unique index / PK violation
        UPDATE dbo.Counter SET N += 1 WHERE Id = 1;
    ELSE THROW;
END CATCH
```

This is optimal when inserts dominate; exceptions are costly when updates dominate.

### 4. `IGNORE_DUP_KEY`

```sql
CREATE UNIQUE INDEX UX_Tag ON dbo.Tags (Tag) WITH (IGNORE_DUP_KEY = ON);
INSERT dbo.Tags (Tag) VALUES ('sql'), ('sql'), ('tsql');
-- "Duplicate key was ignored." Two rows inserted, no error.
```

## Batched modifications: a reusable pattern

```sql
DECLARE @rows int = 1;
WHILE @rows > 0
BEGIN
    BEGIN TRAN;
        UPDATE TOP (2000) dbo.BigTable SET Flag = 1 WHERE Flag = 0;
        SET @rows = @@ROWCOUNT;
    COMMIT;
END
```

Each loop is its own transaction so locks are released, the log can truncate between batches, and a failure only loses the current batch. The `WHERE Flag = 0` makes the loop restartable because finished rows drop out of the predicate.

## BULK INSERT and OPENROWSET

### BULK INSERT from CSV

```sql
BULK INSERT dbo.CustomerStage
FROM 'D:\import\customers.csv'
WITH (
    FORMAT = 'CSV',            -- RFC 4180 parsing, quoted fields [2017+]
    FIRSTROW = 2,              -- skip header
    FIELDTERMINATOR = ',',
    ROWTERMINATOR = '0x0a',
    CODEPAGE = '65001',        -- UTF-8
    BATCHSIZE = 100000,
    TABLOCK,                   -- enables minimal logging
    MAXERRORS = 10,
    ERRORFILE = 'D:\import\customers.err'
);
```

### OPENROWSET(BULK)

```sql
-- Read a whole file as a single value
SELECT BulkColumn AS json_text
FROM OPENROWSET(BULK 'D:\import\orders.json', SINGLE_CLOB) AS j;

-- Read a CSV as rows with a format file or inline schema
SELECT *
FROM OPENROWSET(BULK 'D:\import\customers.csv', FORMAT = 'CSV', FIRSTROW = 2,
                FORMATFILE = 'D:\import\customers.fmt') AS r;

-- Azure Blob Storage / ADLS [2022] [Azure]
CREATE EXTERNAL DATA SOURCE Lake WITH (LOCATION = 'https://acct.blob.core.windows.net/data');
BULK INSERT dbo.CustomerStage FROM 'customers.csv' WITH (DATA_SOURCE = 'Lake', FORMAT = 'CSV', FIRSTROW = 2);
```

Server-side file paths are resolved by the **SQL Server service account**, not the caller. Requires `ADMINISTER BULK OPERATIONS` (or `ADMINISTER DATABASE BULK OPERATIONS` in Azure SQL).

### Minimal logging checklist

| Requirement | Why |
|---|---|
| Recovery model SIMPLE or BULK_LOGGED | Under FULL, bulk loads are fully logged |
| `TABLOCK` on the target | Bulk update lock allows minimal logging |
| Target is a heap, or an empty clustered index | A populated B-tree is mostly fully logged (trace flag 610 behavior is default in 2016+) |
| No nonclustered index on a non-empty table | Index maintenance is fully logged |

**How it flows — will the bulk load be minimally logged?**

```mermaid
flowchart TD
  A["Bulk load or INSERT SELECT"]:::input --> B{"Recovery model<br/>SIMPLE or BULK_LOGGED?"}:::logic
  B -->|FULL| X["Fully logged<br/>every row in the log"]:::warn
  B -->|yes| C{"TABLOCK on target?"}:::logic
  C -->|no| X
  C -->|yes| D{"Heap or empty<br/>clustered index?"}:::logic
  D -->|no| X
  D -->|yes| E{"Nonclustered indexes<br/>on non-empty table?"}:::logic
  E -->|yes| X
  E -->|no| F["Minimally logged<br/>only page allocations logged"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
All four conditions must hold. Failing any one falls back to full logging, which is slower and fills the log.

Load into a heap staging table first, then `INSERT ... SELECT` with `ORDER BY` into the final table for a controlled, sorted insert.

## Key points
- Always name columns in INSERT; multi-row VALUES is limited to 1,000 rows and is the quickest way to seed data.
- `SELECT INTO` creates a table but copies no indexes or constraints; use `WHERE 1 = 0` to clone a structure.
- `UPDATE ... FROM` with a one-to-many join silently picks one row; aggregate or deduplicate the source first.
- Update or delete "top N by order" through a CTE with `ORDER BY`; plain `TOP` has no ordering.
- Delete and update large sets in batches of a few thousand rows with a restartable predicate, keeping locks and log small.
- `OUTPUT` gives before/after images and can write to an audit table or queue in the same atomic statement.
- `TRUNCATE` is transactional, resets identity, and needs no FK references.
- MERGE needs deduplicated sources, `HOLDLOCK` under concurrency, and NULL-safe change detection; an UPDATE-then-INSERT pattern is the conservative alternative.
- Bulk loads are minimally logged only with the right recovery model, `TABLOCK` and a heap or empty target.

## Quiz
Q: A multi-row `INSERT ... VALUES` can contain at most how many rows?
- [ ] 100
- [x] 1,000
- [ ] 65,535
Why: The table value constructor in an INSERT is limited to 1,000 row expressions per statement.

Q: What is the correct way to get both the old source key and the new identity from a multi-row insert?
- [ ] `INSERT ... OUTPUT s.OldId, inserted.Id`
- [x] `MERGE ... ON 1 = 0 ... OUTPUT s.OldId, inserted.Id`
- [ ] `SELECT SCOPE_IDENTITY()` after the insert
Why: A plain INSERT can only reference the inserted pseudo-table, while MERGE's OUTPUT can also reference source columns.

Q: Why can MERGE produce duplicate-key errors in a busy system even though it is one statement?
- [ ] MERGE always runs at READ UNCOMMITTED
- [x] The existence check and the insert are not protected by range locks unless you add HOLDLOCK
- [ ] OUTPUT disables locking
Why: Two sessions can both find "not matched" and both insert; `WITH (HOLDLOCK)` serializes the key range.

Q: Which statement is TRUE about TRUNCATE TABLE?
- [ ] It cannot be rolled back
- [ ] It fires DELETE triggers
- [x] It resets IDENTITY and requires that no foreign key references the table
Why: Truncate logs only page deallocations, bypasses triggers, and is blocked by referencing FKs, but it is transactional.

Q: What makes a batched delete loop safe to restart after a failure?
- [ ] Wrapping the whole loop in one transaction
- [x] A predicate that excludes already processed rows and a commit per batch
- [ ] Using `TOP` without a `WHERE`
Why: Each batch commits independently and the WHERE clause naturally skips finished work.

Q: Under which condition does INSERT ... SELECT qualify for minimal logging?
- [ ] FULL recovery with a clustered index on a populated table
- [x] SIMPLE or BULK_LOGGED recovery, `TABLOCK`, and a heap or empty target
- [ ] Any recovery model when OUTPUT is used
Why: Minimal logging needs a bulk-update lock and a recovery model that permits it, plus a target whose pages are newly allocated.
