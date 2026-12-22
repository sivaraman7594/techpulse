<!-- part: Query reference & cookbook -->
# DDL Reference: Databases, Tables, Constraints, Indexes and the Sample Schema

> A copy-and-paste reference for every CREATE, ALTER and DROP statement you will need, ending with the full Sales sample schema used by every chapter in this part.

Chapters 20 to 27 are a cookbook. Each section shows a statement, a one-line explanation and the result or effect. Features that need a newer engine are tagged **[2022]**, **[2025]** or **[Azure]**. Anything untagged works on SQL Server 2016 SP1 or later. All samples target the `Sales` schema defined at the end of this chapter, so you can build it once and run every later chapter against it.

```mermaid
erDiagram
    Customers ||--o{ Orders : places
    Employees ||--o{ Orders : handles
    Employees ||--o{ Employees : manages
    Orders ||--|{ OrderLines : contains
    Products ||--o{ OrderLines : sold_as
    Customers {
        int CustomerId PK
        nvarchar Name
        nvarchar Country
    }
    Employees {
        int EmployeeId PK
        int ManagerId FK
        decimal Salary
    }
    Orders {
        int OrderId PK
        int CustomerId FK
        int EmployeeId FK
        date OrderDate
    }
    OrderLines {
        int OrderId PK
        int LineNo PK
        int ProductId FK
    }
    Products {
        int ProductId PK
        nvarchar Name
        decimal ListPrice
    }
```

## Databases

### CREATE DATABASE

```sql
-- Minimal: files go to the instance default data/log paths
CREATE DATABASE SalesDemo;

-- Explicit files, sizes and growth (recommended on a real server)
CREATE DATABASE SalesDemo
ON PRIMARY
(
    NAME = SalesDemo_data,
    FILENAME = 'D:\SQLData\SalesDemo.mdf',
    SIZE = 512MB, MAXSIZE = UNLIMITED, FILEGROWTH = 256MB
)
LOG ON
(
    NAME = SalesDemo_log,
    FILENAME = 'L:\SQLLog\SalesDemo_log.ldf',
    SIZE = 256MB, MAXSIZE = 64GB, FILEGROWTH = 128MB
)
COLLATE Latin1_General_100_CI_AS_SC_UTF8;   -- UTF-8 collation [2019+]
```

Use fixed-size growth (MB), never percent, so autogrow events stay predictable. Azure SQL Database ignores `FILENAME`; you only pick edition and size:

```sql
-- [Azure] run in master
CREATE DATABASE SalesDemo
( EDITION = 'GeneralPurpose', SERVICE_OBJECTIVE = 'GP_S_Gen5_2', MAXSIZE = 32 GB );
```

### ALTER DATABASE

```sql
ALTER DATABASE SalesDemo SET RECOVERY FULL;                 -- FULL, BULK_LOGGED, SIMPLE
ALTER DATABASE SalesDemo SET COMPATIBILITY_LEVEL = 160;     -- 160 = 2022, 170 = 2025
ALTER DATABASE SalesDemo SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE;
ALTER DATABASE SalesDemo SET ALLOW_SNAPSHOT_ISOLATION ON;
ALTER DATABASE SalesDemo SET QUERY_STORE = ON (OPERATION_MODE = READ_WRITE);
ALTER DATABASE SalesDemo SET ACCELERATED_DATABASE_RECOVERY = ON;   -- [2019+]
ALTER DATABASE SalesDemo MODIFY FILE (NAME = SalesDemo_data, SIZE = 2GB);
ALTER DATABASE SalesDemo ADD FILEGROUP FG_Archive;
ALTER DATABASE SalesDemo ADD FILE
  (NAME = SalesDemo_arch1, FILENAME = 'D:\SQLData\SalesDemo_arch1.ndf', SIZE = 1GB)
  TO FILEGROUP FG_Archive;
ALTER DATABASE SalesDemo MODIFY NAME = SalesDemo2;
```

`WITH ROLLBACK IMMEDIATE` kills other sessions so the option change can take the exclusive lock it needs. Without it the statement waits forever behind open connections.

### DROP DATABASE

```sql
USE master;
ALTER DATABASE SalesDemo SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
DROP DATABASE IF EXISTS SalesDemo;          -- IF EXISTS since 2016
```

Dropping a database deletes its files from disk but does **not** remove its backups or the entries in `msdb`.

## Schemas

A schema is a namespace and a security boundary. Granting on a schema covers every object in it.

```sql
CREATE SCHEMA Sales AUTHORIZATION dbo;
GO
CREATE SCHEMA Staging;
GO
ALTER SCHEMA Staging TRANSFER Sales.Products;   -- move an object between schemas
DROP SCHEMA IF EXISTS Staging;                  -- fails if the schema still holds objects
```

`CREATE SCHEMA` must be the first statement in its batch, hence the `GO` separators. You can also create objects inside the same statement: `CREATE SCHEMA Hr CREATE TABLE Hr.T (Id int);`.

## Tables

### Column options at a glance

| Option | Syntax | Notes |
|---|---|---|
| Identity | `IDENTITY(1,1)` | One per table; gaps after rollbacks and restarts (cache of 1000 on int in 2012+) |
| Default | `CONSTRAINT DF_x DEFAULT (SYSUTCDATETIME())` | Name your defaults so you can drop them later |
| Computed | `AS (expr)` or `AS (expr) PERSISTED` | Non-persisted is evaluated on read |
| Sparse | `SPARSE` | For columns that are mostly NULL, saves space, costs more for non-NULL |
| Nullability | `NULL` / `NOT NULL` | Always state it explicitly |
| Collation | `COLLATE Latin1_General_100_CS_AS` | Per column override |
| Rowguid | `ROWGUIDCOL` | Marks the GUID column for replication or FILESTREAM |
| Masking | `MASKED WITH (FUNCTION='email()')` | Dynamic data masking |
| Hidden | `GENERATED ALWAYS AS ROW START HIDDEN` | Temporal period columns |

### A table that uses most of them

```sql
CREATE TABLE dbo.ColumnDemo
(
    DemoId      int            IDENTITY(1,1) NOT NULL,
    Code        varchar(20)    NOT NULL,
    Qty         int            NOT NULL CONSTRAINT DF_ColumnDemo_Qty DEFAULT (1),
    UnitPrice   decimal(10,2)  NOT NULL,
    LineTotal   AS (Qty * UnitPrice) PERSISTED,          -- persisted computed
    CodeUpper   AS (UPPER(Code)),                         -- virtual computed
    Notes       nvarchar(500)  SPARSE NULL,
    CreatedAt   datetime2(3)   NOT NULL CONSTRAINT DF_ColumnDemo_Created DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT PK_ColumnDemo PRIMARY KEY CLUSTERED (DemoId)
);

INSERT dbo.ColumnDemo (Code, Qty, UnitPrice) VALUES ('ab-1', 3, 9.99);
SELECT DemoId, Code, CodeUpper, LineTotal FROM dbo.ColumnDemo;
```

| DemoId | Code | CodeUpper | LineTotal |
|---|---|---|---|
| 1 | ab-1 | AB-1 | 29.97 |

A computed column can be indexed if it is deterministic and precise. `PERSISTED` is required when the expression is deterministic but imprecise (floating point) and you want an index on it.

### Identity helpers

```sql
SELECT SCOPE_IDENTITY();                       -- last identity in this scope (use this one)
SELECT IDENT_CURRENT('dbo.ColumnDemo');        -- last identity for the table, any session
SELECT @@IDENTITY;                             -- last identity in session, includes triggers (avoid)
DBCC CHECKIDENT ('dbo.ColumnDemo', RESEED, 1000);   -- next value will be 1001

SET IDENTITY_INSERT dbo.ColumnDemo ON;
INSERT dbo.ColumnDemo (DemoId, Code, UnitPrice) VALUES (500, 'manual', 1.00);
SET IDENTITY_INSERT dbo.ColumnDemo OFF;        -- column list is mandatory while ON
```

### ALTER TABLE

```sql
ALTER TABLE dbo.ColumnDemo ADD Active bit NOT NULL CONSTRAINT DF_ColumnDemo_Active DEFAULT (1);
ALTER TABLE dbo.ColumnDemo ALTER COLUMN Code varchar(40) NOT NULL;     -- widen: metadata only
ALTER TABLE dbo.ColumnDemo DROP CONSTRAINT DF_ColumnDemo_Active;
ALTER TABLE dbo.ColumnDemo DROP COLUMN Active;
EXEC sp_rename 'dbo.ColumnDemo.Notes', 'Remarks', 'COLUMN';
EXEC sp_rename 'dbo.ColumnDemo', 'ColumnDemoOld';                        -- rename table
```

Adding a NOT NULL column with a default is a metadata-only operation on Enterprise and on all current editions since 2012, so it is safe on big tables. Widening a `varchar` is metadata only; narrowing or changing type rewrites every row. `ALTER TABLE ... ALTER COLUMN` options that run **online** and are **resumable** exist on newer versions: `WITH (ONLINE = ON)` **[2016+]** for many type changes.

### DROP TABLE

```sql
DROP TABLE IF EXISTS dbo.ColumnDemo;       -- fails if a foreign key references it
DROP TABLE IF EXISTS dbo.A, dbo.B, dbo.C;  -- multiple tables in one statement [2016+]
```

## Constraints

### Primary key, unique, check

```sql
CREATE TABLE dbo.Promo
(
    PromoId    int IDENTITY(1,1) NOT NULL,
    PromoCode  varchar(20)  NOT NULL,
    Discount   decimal(5,2) NOT NULL,
    StartsOn   date         NOT NULL,
    EndsOn     date         NULL,
    CONSTRAINT PK_Promo         PRIMARY KEY CLUSTERED (PromoId),
    CONSTRAINT UQ_Promo_Code    UNIQUE NONCLUSTERED (PromoCode),
    CONSTRAINT CK_Promo_Disc    CHECK (Discount BETWEEN 0 AND 100),
    CONSTRAINT CK_Promo_Dates   CHECK (EndsOn IS NULL OR EndsOn >= StartsOn)
);
```

A `UNIQUE` constraint allows exactly one NULL. If you need "unique when present", use a filtered unique index instead (see Indexes below). A `CHECK` constraint is satisfied when the expression is TRUE **or UNKNOWN**, which is why `Discount BETWEEN 0 AND 100` still lets NULLs through on a nullable column.

### Adding constraints to existing tables

```sql
ALTER TABLE dbo.Promo ADD CONSTRAINT DF_Promo_Starts DEFAULT (CAST(SYSUTCDATETIME() AS date)) FOR StartsOn;

-- Add without validating old rows (fast), then validate later
ALTER TABLE dbo.Promo WITH NOCHECK ADD CONSTRAINT CK_Promo_Code CHECK (LEN(PromoCode) >= 3);
ALTER TABLE dbo.Promo WITH CHECK CHECK CONSTRAINT CK_Promo_Code;   -- now trusted again

-- Find untrusted constraints (the optimizer ignores them)
SELECT name, is_not_trusted FROM sys.check_constraints WHERE is_not_trusted = 1;
```

**How it flows — constraint trust**

```mermaid
flowchart LR
  A["ADD CONSTRAINT<br/>WITH NOCHECK"]:::input --> B["Old rows not verified<br/>is_not_trusted = 1"]:::warn
  B --> C["New writes still checked<br/>optimizer ignores constraint"]:::step
  C --> D["WITH CHECK CHECK CONSTRAINT<br/>scans all rows"]:::step
  D --> E{"Any violating rows?"}:::logic
  E -->|no| F["is_not_trusted = 0<br/>join elimination possible"]:::output
  E -->|yes| G["Statement fails<br/>fix data then retry"]:::warn
  G --> D
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
NOCHECK is a fast add that skips validation, at the price of lost optimizer trust. Re-validation scans the table once and restores trust if the data is clean.

`WITH NOCHECK` leaves the constraint **not trusted**, which stops the optimizer from using it for join elimination and contradiction detection. Re-enable with `WITH CHECK CHECK`, the doubled keyword is not a typo.

### Foreign keys with cascade

```sql
ALTER TABLE Sales.OrderLines
ADD CONSTRAINT FK_OrderLines_Orders
    FOREIGN KEY (OrderId) REFERENCES Sales.Orders (OrderId)
    ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE Sales.Orders
ADD CONSTRAINT FK_Orders_Customers
    FOREIGN KEY (CustomerId) REFERENCES Sales.Customers (CustomerId)
    ON DELETE NO ACTION;
```

| Action | Effect on child rows when the parent is deleted/updated |
|---|---|
| `NO ACTION` (default) | The statement fails if children exist |
| `CASCADE` | Children are deleted or updated with the parent |
| `SET NULL` | Child FK column is set to NULL (column must be nullable) |
| `SET DEFAULT` | Child FK column is set to its default |

**How it flows — deleting a parent row**

```mermaid
flowchart TD
  A["DELETE FROM Sales.Orders<br/>OrderId = 7"]:::input --> B{"Child rows reference it?"}:::logic
  B -->|no| C["Parent row deleted"]:::output
  B -->|yes| D{"FK action?"}:::logic
  D -->|NO ACTION| E["Error 547<br/>statement rolled back"]:::warn
  D -->|CASCADE| F["Delete matching OrderLines<br/>seek on indexed FK column"]:::step
  D -->|SET NULL or SET DEFAULT| G["Child FK column updated<br/>to NULL or default"]:::step
  F --> C
  G --> C
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The foreign key action decides what happens to children. Each child lookup needs an index on the FK column, or the delete scans the child table.

SQL Server rejects cascade paths that could reach the same table through two routes ("may cause cycles or multiple cascade paths"). Self-referencing foreign keys such as `Employees.ManagerId` cannot cascade at all; use `NO ACTION` and a trigger or procedure. **Always index foreign key columns**: SQL Server does not do it for you, and an unindexed FK turns every parent delete into a scan of the child table.

```sql
-- Disable and re-enable an FK around a bulk load
ALTER TABLE Sales.Orders NOCHECK CONSTRAINT FK_Orders_Customers;
-- ... load ...
ALTER TABLE Sales.Orders WITH CHECK CHECK CONSTRAINT FK_Orders_Customers;
```

## Indexes

```mermaid
flowchart TD
    A["Index types"] --> B["Rowstore B-tree"]
    A --> C["Columnstore"]
    A --> D["Special"]
    B --> B1["Clustered"]
    B --> B2["Nonclustered"]
    B2 --> B3["INCLUDE columns"]
    B2 --> B4["Filtered"]
    B2 --> B5["Unique"]
    C --> C1["Clustered columnstore"]
    C --> C2["Nonclustered columnstore"]
    D --> D1["XML / spatial"]
    D --> D2["Full-text"]
    D --> D3["JSON / vector 2025"]
```

### Rowstore indexes

```sql
-- Clustered: defines the physical order. One per table.
CREATE CLUSTERED INDEX CX_Log_CreatedAt ON dbo.EventLog (CreatedAt);

-- Nonclustered with key columns and descending order
CREATE NONCLUSTERED INDEX IX_Orders_Customer_Date
    ON Sales.Orders (CustomerId, OrderDate DESC);

-- Covering index: INCLUDE adds leaf-only columns that avoid key lookups
CREATE NONCLUSTERED INDEX IX_Orders_Customer_Cover
    ON Sales.Orders (CustomerId, OrderDate)
    INCLUDE (Status, TotalAmount);

-- Unique index (enforces uniqueness, same as a UNIQUE constraint)
CREATE UNIQUE NONCLUSTERED INDEX UX_Customers_Email ON Sales.Customers (Email);

-- Filtered index: only index the rows you query
CREATE NONCLUSTERED INDEX IX_Orders_Open
    ON Sales.Orders (OrderDate)
    INCLUDE (CustomerId)
    WHERE Status = 'Open';

-- "Unique when present": allows many NULLs, forbids duplicate values
CREATE UNIQUE NONCLUSTERED INDEX UX_Customers_Phone
    ON Sales.Customers (Phone) WHERE Phone IS NOT NULL;
```

Key columns have a 16-column / 1,700-byte limit for nonclustered (900 bytes for clustered). `INCLUDE` columns do not count toward the limit. Filtered indexes are only used when the query predicate is provably inside the filter, and parameterized queries (`WHERE Status = @s`) usually cannot use them unless you add `OPTION (RECOMPILE)`.

### Index options

```sql
CREATE NONCLUSTERED INDEX IX_OrderLines_Product
ON Sales.OrderLines (ProductId)
INCLUDE (Quantity, UnitPrice)
WITH (
    FILLFACTOR = 90,                -- leave 10% free on leaf pages
    PAD_INDEX = ON,                 -- apply fill factor to intermediate pages too
    SORT_IN_TEMPDB = ON,
    ONLINE = ON,                    -- Enterprise / Azure; readers and writers keep working
    RESUMABLE = ON,                 -- [2019+] pause and resume a long build
    MAX_DURATION = 60,              -- minutes, for resumable operations
    DATA_COMPRESSION = PAGE,        -- NONE, ROW, PAGE
    MAXDOP = 4,
    DROP_EXISTING = OFF
);

ALTER INDEX IX_OrderLines_Product ON Sales.OrderLines PAUSE;
ALTER INDEX IX_OrderLines_Product ON Sales.OrderLines RESUME;
ALTER INDEX IX_OrderLines_Product ON Sales.OrderLines DISABLE;      -- keeps definition, drops data
ALTER INDEX IX_OrderLines_Product ON Sales.OrderLines REBUILD;      -- re-enables
DROP INDEX IF EXISTS IX_OrderLines_Product ON Sales.OrderLines;
```

### Columnstore

```sql
-- Clustered columnstore: whole table stored column-wise, ideal for fact tables
CREATE TABLE dbo.FactSales
(
    SaleDate date NOT NULL, ProductId int NOT NULL,
    Quantity int NOT NULL, Amount decimal(12,2) NOT NULL,
    INDEX CCI_FactSales CLUSTERED COLUMNSTORE
);

-- Nonclustered columnstore on a rowstore OLTP table for real-time analytics
CREATE NONCLUSTERED COLUMNSTORE INDEX NCCI_OrderLines
    ON Sales.OrderLines (ProductId, Quantity, UnitPrice);

-- Filtered NCCI: only the cold rows
CREATE NONCLUSTERED COLUMNSTORE INDEX NCCI_Orders_Closed
    ON Sales.Orders (OrderDate, CustomerId, TotalAmount) WHERE Status = 'Closed';

-- Archive compression for rarely read partitions
ALTER INDEX CCI_FactSales ON dbo.FactSales REBUILD WITH (DATA_COMPRESSION = COLUMNSTORE_ARCHIVE);

-- Check row group health
SELECT state_desc, COUNT(*) AS groups, SUM(total_rows) AS total_rows, SUM(deleted_rows) AS deleted
FROM sys.dm_db_column_store_row_group_physical_stats
WHERE object_id = OBJECT_ID('dbo.FactSales') GROUP BY state_desc;
```

| state_desc | groups | total_rows | deleted |
|---|---|---|---|
| COMPRESSED | 12 | 11,980,214 | 4,102 |
| OPEN | 1 | 20,340 | 0 |

Aim for row groups near 1,048,576 rows. Many small `COMPRESSED` groups mean loads were too small or memory-starved; bulk loads of 102,400 rows or more go directly to compressed groups.

### Other index kinds

```sql
CREATE XML INDEX PXML_Doc ON dbo.Docs (Body);                        -- needs clustered PK
CREATE SPATIAL INDEX SIX_Stores ON dbo.Stores (Location);
CREATE FULLTEXT CATALOG ftCat AS DEFAULT;
CREATE FULLTEXT INDEX ON Sales.Products (Name, Description)
    KEY INDEX PK_Products ON ftCat;
CREATE JSON INDEX JIX_Orders_Doc ON dbo.OrderDocs (Doc) FOR ('$');   -- [2025 preview] needs json type
CREATE VECTOR INDEX VIX_Docs ON dbo.Docs (Embedding) WITH (METRIC = 'cosine'); -- [2025 preview]
```

The last two are preview features in SQL Server 2025 and Azure SQL; check the current docs before relying on their syntax.

## Views

```sql
CREATE OR ALTER VIEW Sales.vOrderTotals          -- CREATE OR ALTER since 2016 SP1
AS
SELECT o.OrderId, o.CustomerId, o.OrderDate,
       SUM(l.Quantity * l.UnitPrice) AS Total
FROM Sales.Orders o
JOIN Sales.OrderLines l ON l.OrderId = o.OrderId
GROUP BY o.OrderId, o.CustomerId, o.OrderDate;
GO
-- Updatable view with enforcement of its own WHERE clause
CREATE OR ALTER VIEW Sales.vOpenOrders
AS SELECT OrderId, CustomerId, OrderDate, Status FROM Sales.Orders WHERE Status = 'Open'
WITH CHECK OPTION;
```

`WITH CHECK OPTION` rejects an INSERT or UPDATE through the view that would make the row invisible to the view. Do not use `SELECT *` in a view; its column list is frozen at creation until you run `sp_refreshview`.

### SCHEMABINDING and indexed views

```sql
CREATE OR ALTER VIEW Sales.vDailyRevenue
WITH SCHEMABINDING
AS
SELECT o.OrderDate,
       COUNT_BIG(*)                         AS LineCount,   -- mandatory with GROUP BY
       SUM(ISNULL(l.Quantity * l.UnitPrice, 0)) AS Revenue
FROM Sales.Orders o
JOIN Sales.OrderLines l ON l.OrderId = o.OrderId
GROUP BY o.OrderDate;
GO
CREATE UNIQUE CLUSTERED INDEX UCX_vDailyRevenue ON Sales.vDailyRevenue (OrderDate);
```

**How it flows — indexed view maintenance**

```mermaid
flowchart LR
  A["INSERT or UPDATE<br/>on Sales.OrderLines"]:::input --> B["Base table change<br/>in same transaction"]:::step
  B --> C["Engine updates view index<br/>COUNT_BIG and SUM deltas"]:::logic
  C --> D["vDailyRevenue stored<br/>unique clustered index"]:::data
  E["SELECT daily revenue"]:::input --> F{"Edition?"}:::logic
  F -->|Enterprise or Azure| G["Optimizer matches view<br/>automatically"]:::output
  F -->|Standard| H["Needs WITH NOEXPAND<br/>otherwise base tables used"]:::warn
  D --> G
  D --> H
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Aggregates are maintained on every write, trading write cost for read speed. Reads use the stored result when the optimizer or a NOEXPAND hint points at it.

Requirements: `WITH SCHEMABINDING`, two-part names, no outer joins, no `DISTINCT`, no `MIN/MAX`, `COUNT_BIG(*)` with GROUP BY, and `SUM` over a non-nullable expression. Once indexed, the view is materialized and maintained on every write to the base tables. On Enterprise and Azure the optimizer matches queries to the view automatically; on Standard you must query it with `WITH (NOEXPAND)`.

```sql
SELECT OrderDate, Revenue FROM Sales.vDailyRevenue WITH (NOEXPAND) WHERE OrderDate >= '2026-01-01';
```

## Synonyms

```sql
CREATE SYNONYM dbo.Cust FOR Sales.Customers;
CREATE SYNONYM dbo.RemoteOrders FOR [LinkedSrv].[Archive].[dbo].[Orders];
SELECT TOP (3) CustomerId, Name FROM dbo.Cust;
DROP SYNONYM IF EXISTS dbo.Cust;
```

A synonym is a pure alias resolved at bind time. It helps when you migrate objects between databases or schemas without touching callers. You cannot alter the target, only drop and recreate.

## Sequences

```sql
CREATE SEQUENCE Sales.seqInvoiceNo AS int START WITH 100000 INCREMENT BY 1 CACHE 50;

SELECT NEXT VALUE FOR Sales.seqInvoiceNo;            -- 100000
DECLARE @first sql_variant;
EXEC sys.sp_sequence_get_range @sequence_name = N'Sales.seqInvoiceNo',
     @range_size = 100, @range_first_value = @first OUTPUT;     -- reserve 100 values

ALTER TABLE Sales.Orders ADD InvoiceNo int NULL
    CONSTRAINT DF_Orders_Invoice DEFAULT (NEXT VALUE FOR Sales.seqInvoiceNo);
ALTER SEQUENCE Sales.seqInvoiceNo RESTART WITH 200000;
DROP SEQUENCE IF EXISTS Sales.seqInvoiceNo;
```

Sequences are not transactional (rolled-back values are lost) and `CACHE` means a crash can skip up to the cache size. They can be shared by several tables and used in defaults, unlike `IDENTITY`.

## Temporal tables

```sql
CREATE TABLE Sales.ProductPrices
(
    ProductId  int           NOT NULL PRIMARY KEY CLUSTERED,
    Price      decimal(10,2) NOT NULL,
    ValidFrom  datetime2(2)  GENERATED ALWAYS AS ROW START HIDDEN NOT NULL,
    ValidTo    datetime2(2)  GENERATED ALWAYS AS ROW END   HIDDEN NOT NULL,
    PERIOD FOR SYSTEM_TIME (ValidFrom, ValidTo)
)
WITH (SYSTEM_VERSIONING = ON (HISTORY_TABLE = Sales.ProductPricesHistory,
                              HISTORY_RETENTION_PERIOD = 18 MONTHS));

-- Time travel
SELECT * FROM Sales.ProductPrices FOR SYSTEM_TIME AS OF '2026-03-01T00:00:00';
SELECT * FROM Sales.ProductPrices FOR SYSTEM_TIME BETWEEN '2026-01-01' AND '2026-06-30';
SELECT * FROM Sales.ProductPrices FOR SYSTEM_TIME ALL WHERE ProductId = 7;
```

**How it flows — temporal table versioning**

```mermaid
flowchart LR
  A["UPDATE or DELETE<br/>on ProductPrices"]:::input --> B["Old row version copied<br/>ValidTo = now"]:::step
  B --> C["History table<br/>ProductPricesHistory"]:::data
  A --> D["Current table<br/>new row, ValidFrom = now"]:::data
  E["FOR SYSTEM_TIME AS OF t"]:::input --> F["Engine reads current<br/>and history"]:::logic
  C --> F
  D --> F
  F --> G["Row as it was at t"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Every change moves the previous version into the history table automatically. Time-travel queries combine both tables to reconstruct any past moment.

To change the schema or drop a temporal table you must first switch versioning off:

```sql
ALTER TABLE Sales.ProductPrices SET (SYSTEM_VERSIONING = OFF);
DROP TABLE Sales.ProductPrices, Sales.ProductPricesHistory;
```

## Ledger tables [2022] [Azure]

Ledger tables add cryptographic tamper evidence. An **updatable ledger table** is a temporal table plus a hash chain; an **append-only** table forbids UPDATE and DELETE.

```sql
-- Updatable ledger table
CREATE TABLE Sales.Payments
(
    PaymentId int IDENTITY PRIMARY KEY,
    OrderId   int NOT NULL,
    Amount    decimal(12,2) NOT NULL
)
WITH (SYSTEM_VERSIONING = ON, LEDGER = ON);

-- Append-only ledger table
CREATE TABLE Sales.AuditTrail
(
    AuditId int IDENTITY PRIMARY KEY,
    Action  nvarchar(100) NOT NULL,
    At      datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
)
WITH (LEDGER = ON (APPEND_ONLY = ON));

SELECT * FROM Sales.Payments_Ledger ORDER BY ledger_transaction_id;   -- ledger view
EXEC sys.sp_verify_database_ledger_from_digest_storage N'[{"path":"https://acct.blob.core.windows.net/ledger"}]';
```

Ledger is a database-level decision to a degree: a database created `WITH LEDGER = ON` makes every table a ledger table.

## DROP IF EXISTS and CREATE OR ALTER

```sql
DROP TABLE      IF EXISTS Sales.Tmp;
DROP VIEW       IF EXISTS Sales.vTmp;
DROP PROCEDURE  IF EXISTS Sales.uspTmp;
DROP FUNCTION   IF EXISTS Sales.fnTmp;
DROP TRIGGER    IF EXISTS Sales.trgTmp;
DROP INDEX      IF EXISTS IX_Tmp ON Sales.Orders;
ALTER TABLE Sales.Orders DROP CONSTRAINT IF EXISTS CK_Tmp;
ALTER TABLE Sales.Orders DROP COLUMN IF EXISTS Tmp;

CREATE OR ALTER PROCEDURE Sales.uspHello AS SELECT 'hello' AS Msg;   -- keeps permissions
```

`CREATE OR ALTER` works for procedures, functions, triggers and views. Unlike drop-and-create it preserves permissions and dependencies, so it is the right idiom for deployment scripts. It does not exist for tables; use `IF OBJECT_ID(...) IS NULL CREATE TABLE ...` or migrations.

## The full Sales sample schema

Run the script once in an empty database. It creates five tables, constraints, supporting indexes and enough seed data (a few dozen rows) for every example in chapters 21 to 27.

```sql
CREATE SCHEMA Sales;
GO

CREATE TABLE Sales.Customers
(
    CustomerId int IDENTITY(1,1) NOT NULL,
    Name       nvarchar(100) NOT NULL,
    Email      nvarchar(200) NULL,
    Phone      varchar(30)   NULL,
    Country    nvarchar(50)  NOT NULL,
    CreatedAt  datetime2(0)  NOT NULL CONSTRAINT DF_Customers_Created DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT PK_Customers PRIMARY KEY CLUSTERED (CustomerId)
);

CREATE TABLE Sales.Employees
(
    EmployeeId int IDENTITY(1,1) NOT NULL,
    Name       nvarchar(100) NOT NULL,
    Title      nvarchar(60)  NULL,
    Department nvarchar(50)  NOT NULL,
    Salary     decimal(10,2) NOT NULL,
    HireDate   date          NOT NULL,
    ManagerId  int           NULL,
    CONSTRAINT PK_Employees PRIMARY KEY CLUSTERED (EmployeeId),
    CONSTRAINT FK_Employees_Manager FOREIGN KEY (ManagerId) REFERENCES Sales.Employees (EmployeeId),
    CONSTRAINT CK_Employees_Salary CHECK (Salary >= 0)
);

CREATE TABLE Sales.Products
(
    ProductId int IDENTITY(1,1) NOT NULL,
    Name      nvarchar(100) NOT NULL,
    Category  nvarchar(50)  NOT NULL,
    ListPrice decimal(10,2) NOT NULL,
    Active    bit           NOT NULL CONSTRAINT DF_Products_Active DEFAULT (1),
    CONSTRAINT PK_Products PRIMARY KEY CLUSTERED (ProductId),
    CONSTRAINT CK_Products_Price CHECK (ListPrice > 0)
);

CREATE TABLE Sales.Orders
(
    OrderId     int IDENTITY(1,1) NOT NULL,
    CustomerId  int           NOT NULL,
    EmployeeId  int           NULL,
    OrderDate   date          NOT NULL,
    Status      varchar(12)   NOT NULL CONSTRAINT DF_Orders_Status DEFAULT ('Open'),
    TotalAmount decimal(12,2) NOT NULL CONSTRAINT DF_Orders_Total DEFAULT (0),
    CONSTRAINT PK_Orders PRIMARY KEY CLUSTERED (OrderId),
    CONSTRAINT FK_Orders_Customers FOREIGN KEY (CustomerId) REFERENCES Sales.Customers (CustomerId),
    CONSTRAINT FK_Orders_Employees FOREIGN KEY (EmployeeId) REFERENCES Sales.Employees (EmployeeId),
    CONSTRAINT CK_Orders_Status CHECK (Status IN ('Open','Shipped','Closed','Cancelled'))
);

CREATE TABLE Sales.OrderLines
(
    OrderId   int NOT NULL,
    LineNo    int NOT NULL,
    ProductId int NOT NULL,
    Quantity  int NOT NULL,
    UnitPrice decimal(10,2) NOT NULL,
    LineTotal AS (Quantity * UnitPrice) PERSISTED,
    CONSTRAINT PK_OrderLines PRIMARY KEY CLUSTERED (OrderId, LineNo),
    CONSTRAINT FK_OrderLines_Orders FOREIGN KEY (OrderId) REFERENCES Sales.Orders (OrderId) ON DELETE CASCADE,
    CONSTRAINT FK_OrderLines_Products FOREIGN KEY (ProductId) REFERENCES Sales.Products (ProductId),
    CONSTRAINT CK_OrderLines_Qty CHECK (Quantity > 0)
);

CREATE NONCLUSTERED INDEX IX_Orders_Customer_Date ON Sales.Orders (CustomerId, OrderDate) INCLUDE (Status, TotalAmount);
CREATE NONCLUSTERED INDEX IX_Orders_Employee      ON Sales.Orders (EmployeeId);
CREATE NONCLUSTERED INDEX IX_OrderLines_Product   ON Sales.OrderLines (ProductId) INCLUDE (Quantity, UnitPrice);
CREATE NONCLUSTERED INDEX IX_Employees_Manager    ON Sales.Employees (ManagerId);
GO

-- Seed data ------------------------------------------------------------
SET IDENTITY_INSERT Sales.Employees ON;
INSERT Sales.Employees (EmployeeId, Name, Title, Department, Salary, HireDate, ManagerId) VALUES
 (1, N'Alice Reed',   N'CEO',            N'Executive', 250000, '2015-01-05', NULL),
 (2, N'Bob Stone',    N'VP Sales',       N'Sales',     160000, '2016-03-12', 1),
 (3, N'Carla Diaz',   N'VP Engineering', N'IT',        170000, '2016-06-01', 1),
 (4, N'Dan Okoye',    N'Sales Manager',  N'Sales',     110000, '2018-02-20', 2),
 (5, N'Eve Park',     N'Sales Rep',      N'Sales',      80000, '2020-09-14', 4),
 (6, N'Frank Li',     N'Sales Rep',      N'Sales',      80000, '2021-01-11', 4),
 (7, N'Grace Wu',     N'Developer',      N'IT',        120000, '2019-05-06', 3),
 (8, N'Hugo Brandt',  N'Developer',      N'IT',        115000, '2022-07-18', 3),
 (9, N'Ivy Chen',     N'Sales Rep',      N'Sales',      95000, '2023-04-03', 4);
SET IDENTITY_INSERT Sales.Employees OFF;

INSERT Sales.Customers (Name, Email, Phone, Country, CreatedAt) VALUES
 (N'Contoso Ltd',     N'buy@contoso.com',  '555-0101', N'USA',     '2024-01-15'),
 (N'Fabrikam Inc',    N'po@fabrikam.com',  NULL,       N'USA',     '2024-02-03'),
 (N'Northwind GmbH',  N'info@northwind.de','555-0103', N'Germany', '2024-03-22'),
 (N'Tailspin Toys',   NULL,                NULL,       N'UK',      '2025-01-09'),
 (N'Adventure Works', N'hi@adventure.com', '555-0105', N'Canada',  '2025-06-30'),
 (N'Wingtip Shop',    N'ops@wingtip.com',  '555-0106', N'USA',     '2026-02-14');

INSERT Sales.Products (Name, Category, ListPrice) VALUES
 (N'Road Bike',      N'Bikes',       1200.00),
 (N'Mountain Bike',  N'Bikes',       1800.00),
 (N'Helmet',         N'Accessories',   45.00),
 (N'Water Bottle',   N'Accessories',    9.50),
 (N'Bike Lock',      N'Accessories',   30.00),
 (N'Jersey',         N'Clothing',      70.00);

INSERT Sales.Orders (CustomerId, EmployeeId, OrderDate, Status) VALUES
 (1, 5, '2025-01-10', 'Closed'),  (1, 5, '2025-02-14', 'Closed'),
 (2, 6, '2025-02-20', 'Closed'),  (3, 9, '2025-03-05', 'Closed'),
 (3, 9, '2025-04-18', 'Shipped'), (4, 5, '2025-05-02', 'Cancelled'),
 (5, 6, '2025-07-21', 'Closed'),  (1, 9, '2025-11-30', 'Closed'),
 (2, 5, '2026-01-12', 'Shipped'), (6, 6, '2026-02-25', 'Open'),
 (1, 5, '2026-03-03', 'Open'),    (3, 9, '2026-03-09', 'Open');

INSERT Sales.OrderLines (OrderId, LineNo, ProductId, Quantity, UnitPrice) VALUES
 (1,1,1,1,1200),(1,2,3,1,45),   (2,1,4,10,9.5),  (3,1,2,1,1800),(3,2,5,2,30),
 (4,1,1,2,1150),(5,1,6,5,70),   (6,1,3,2,45),    (7,1,2,1,1750),(7,2,3,1,45),
 (8,1,4,20,9.5),(8,2,5,4,30),   (9,1,1,1,1200),  (10,1,6,2,70), (11,1,3,3,45),
 (12,1,2,1,1800),(12,2,4,6,9.5);

UPDATE o SET TotalAmount = t.Total
FROM Sales.Orders o
JOIN (SELECT OrderId, SUM(LineTotal) AS Total FROM Sales.OrderLines GROUP BY OrderId) t
  ON t.OrderId = o.OrderId;
```

```sql
SELECT TOP (3) OrderId, CustomerId, OrderDate, Status, TotalAmount FROM Sales.Orders ORDER BY OrderId;
```

| OrderId | CustomerId | OrderDate | Status | TotalAmount |
|---|---|---|---|---|
| 1 | 1 | 2025-01-10 | Closed | 1245.00 |
| 2 | 1 | 2025-02-14 | Closed | 95.00 |
| 3 | 2 | 2025-02-20 | Closed | 1860.00 |

Notes on the design choices: the composite primary key on `OrderLines (OrderId, LineNo)` models a line as a weak entity; `LineTotal` is a persisted computed column so it can be indexed and never drifts; `Orders.TotalAmount` is intentionally denormalized to make later update and OUTPUT examples interesting; `Employees.ManagerId` is a self-reference that powers the hierarchy recipes in chapters 22 and 26.

## Key points
- Name every constraint and default (`PK_`, `FK_`, `UQ_`, `CK_`, `DF_`); unnamed ones get random names that break deployment scripts.
- `IDENTITY` gaps are normal; use `SCOPE_IDENTITY()` or `OUTPUT` to read generated keys, never `@@IDENTITY`.
- `WITH NOCHECK` constraints are not trusted; re-validate with `WITH CHECK CHECK CONSTRAINT` so the optimizer can use them.
- SQL Server does not index foreign key columns automatically; create those indexes yourself.
- Use `INCLUDE` for covering columns, filtered indexes for skewed or sparse predicates, and clustered columnstore for large fact tables.
- Indexed views need `SCHEMABINDING`, `COUNT_BIG(*)` and a unique clustered index; on Standard edition query them with `NOEXPAND`.
- `CREATE OR ALTER` and `DROP ... IF EXISTS` make scripts idempotent and preserve permissions.
- Temporal tables track history automatically; ledger tables [2022] add tamper evidence on top of the same mechanism.
- Sequences are shareable and cacheable but not transactional, so expect gaps.

## Quiz
Q: Which statement makes a `UNIQUE` rule that allows many NULLs but forbids duplicate non-NULL phone numbers?
- [ ] `ALTER TABLE ... ADD CONSTRAINT UQ UNIQUE (Phone)`
- [x] `CREATE UNIQUE INDEX ... ON (Phone) WHERE Phone IS NOT NULL`
- [ ] `CREATE CLUSTERED INDEX ... ON (Phone)`
Why: A plain UNIQUE constraint permits only one NULL, whereas a filtered unique index excludes NULL rows from the check.

Q: What does `ALTER TABLE t WITH NOCHECK ADD CONSTRAINT ... CHECK (...)` leave behind?
- [ ] A disabled constraint that is never evaluated again
- [x] A constraint that applies to new rows but is not trusted by the optimizer
- [ ] A constraint that is validated lazily in the background
Why: Existing rows are not verified so `is_not_trusted = 1` until you re-run `WITH CHECK CHECK CONSTRAINT`.

Q: Which requirement is mandatory for a view with `GROUP BY` to get a clustered index?
- [ ] `WITH ENCRYPTION`
- [ ] A `DISTINCT` clause
- [x] `COUNT_BIG(*)` in the select list together with `SCHEMABINDING`
Why: The engine needs the row count to maintain aggregates incrementally and the view must be schema-bound.

Q: Why should foreign key columns normally be indexed?
- [ ] SQL Server refuses to create a foreign key without one
- [x] Parent deletes and updates must otherwise scan the child table, and joins lose a seek path
- [ ] It makes the constraint trusted
Why: SQL Server does not create an index for a foreign key, so you must add one to avoid scans and blocking.

Q: What is the safest way to read the identity value generated by your own INSERT?
- [ ] `@@IDENTITY`
- [ ] `IDENT_CURRENT('table')`
- [x] `SCOPE_IDENTITY()` or the OUTPUT clause
Why: The other two can return values created by triggers or by other sessions.

Q: What do you gain by using `CREATE OR ALTER PROCEDURE` rather than DROP then CREATE?
- [ ] The procedure compiles faster
- [x] Existing permissions and dependency information are preserved
- [ ] It also works for tables
Why: The object is modified in place so GRANTs survive, but the statement is not available for tables.
