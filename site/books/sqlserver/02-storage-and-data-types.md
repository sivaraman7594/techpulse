<!-- part: Foundations -->
# Databases, Files, Pages and Table Design
> A database is a set of data and log files made of 8 KB pages grouped into extents, and good table design starts with choosing the right data types.

## Files and filegroups
Every database has at least one **data file** (`.mdf`, optionally more `.ndf`) and one **transaction log file** (`.ldf`). Data files belong to **filegroups**. The PRIMARY filegroup holds system objects. You can add filegroups to place tables or partitions on different storage, and to enable partial backups and piecemeal restore.

```sql
CREATE DATABASE Shop
ON PRIMARY
  (NAME = Shop_data, FILENAME = 'D:\Data\Shop.mdf', SIZE = 1GB, FILEGROWTH = 256MB)
LOG ON
  (NAME = Shop_log,  FILENAME = 'L:\Log\Shop.ldf',  SIZE = 512MB, FILEGROWTH = 256MB);
```

Best practices for files:
- Pre-size files and use fixed growth increments (hundreds of MB), not 1 MB or percentages. Frequent small autogrowths fragment the log and cause stalls.
- Enable **instant file initialization** for data files (not the log) so growth does not zero the file.
- Keep **auto-shrink off**. Shrinking fragments indexes and then the file regrows.
- Use multiple equally sized files in tempdb, not necessarily in user databases.

The log is written sequentially and is internally divided into **virtual log files (VLFs)**. Too many VLFs, caused by tiny growth steps, slows recovery and startup.

## Pages and extents
The **page** is the basic unit of I/O: 8 KB (8192 bytes). A page has a 96-byte header, a body, and a row offset array at the end. An **extent** is eight contiguous pages (64 KB). Uniform extents belong to one object; mixed extents (legacy behaviour for small objects) are no longer the default for user databases.

```mermaid
flowchart TD
    DB["Database"] --> FG["Filegroup"]
    FG --> F["Data file"]
    F --> E["Extent (8 pages, 64 KB)"]
    E --> PG["Page (8 KB)"]
    PG --> H["Header (96 bytes)"]
    PG --> R["Rows"]
    PG --> O["Row offset array"]
```

Page types include data, index, text/LOB, and allocation pages: **GAM, SGAM, PFS, IAM**, which track free space and which extents belong to which object. Allocation contention on these pages in tempdb is why tempdb uses several files.

A row cannot exceed about 8,060 bytes in-row. Larger variable-length values spill to **row-overflow** pages, and `varchar(max)`, `nvarchar(max)`, `varbinary(max)` values go to **LOB** pages when large. This is why wide rows reduce the rows per page and hurt scans.

A table with no clustered index is a **heap**: pages with no order, located via an IAM. A table with a clustered index stores its rows in the leaf level of a B-tree, in key order.

## Data types: choose deliberately
Data type choice affects storage, memory, I/O, index size and correctness.

| Category | Types | Guidance |
|---|---|---|
| Whole numbers | tinyint, smallint, int, bigint | Pick the smallest range that is safe; bigint for growth |
| Exact decimals | decimal(p,s), numeric, money | Use decimal(p,s) for currency; avoid float for money |
| Approximate | float, real | Scientific only; rounding surprises |
| Text | char, varchar, nchar, nvarchar | nvarchar for Unicode (UTF-16); varchar with a UTF-8 collation also supports Unicode |
| Date/time | date, time, datetime2, datetimeoffset | Prefer datetime2 over datetime; datetimeoffset when zones matter |
| Binary/other | varbinary, uniqueidentifier, bit, xml, json, vector | json type arrives in 2025; vector for embeddings in 2025 and Azure SQL |

Rules of thumb:
- Use **datetime2(n)**, not `datetime`. It has a wider range, higher precision and can use less space.
- Never store dates as strings.
- Use `varchar`/`nvarchar` with a length. `(max)` types cannot be index keys and behave differently with memory grants.
- `char(n)` pads; use it only for truly fixed-length codes.
- Match types in joins and comparisons. A mismatch between `varchar` and `nvarchar` triggers implicit conversion, which can prevent index seeks.
- GUIDs make random clustered keys (page splits). Use `NEWSEQUENTIALID()` or a sequence/identity if you need a clustered key.

## Collations and Unicode
A collation defines sorting and comparison rules (case, accent sensitivity). It is set at server, database and column level. Mixed collations cause errors when comparing columns from tempdb to user databases; contained databases or explicit `COLLATE` fix that. Collation `_UTF8` allows `varchar` to store Unicode with variable-width UTF-8 encoding.

## Designing a table
```sql
CREATE TABLE dbo.Customer
(
    CustomerId   int IDENTITY(1,1) NOT NULL,
    Email        nvarchar(256)     NOT NULL,
    FullName     nvarchar(120)     NOT NULL,
    CountryCode  char(2)           NOT NULL,
    CreditLimit  decimal(12,2)     NOT NULL
        CONSTRAINT DF_Customer_Credit DEFAULT (0),
    IsActive     bit               NOT NULL
        CONSTRAINT DF_Customer_Active DEFAULT (1),
    CreatedAt    datetime2(3)      NOT NULL
        CONSTRAINT DF_Customer_Created DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT PK_Customer PRIMARY KEY CLUSTERED (CustomerId),
    CONSTRAINT UQ_Customer_Email UNIQUE (Email),
    CONSTRAINT CK_Customer_Credit CHECK (CreditLimit >= 0)
);
```

Design principles:
- Declare **NOT NULL** unless missing data is meaningful. NULL handling adds complexity (three-valued logic).
- Use **constraints** (primary key, unique, foreign key, check, default). They protect data and also help the optimizer: a trusted foreign key lets it eliminate joins.
- Pick a **narrow, static, ever-increasing clustered key** (identity, sequence). The clustered key is copied into every nonclustered index, so a wide key multiplies cost.
- Name constraints explicitly; auto-generated names complicate deployment scripts.
- Use schemas (`sales`, `hr`) for organization and permission boundaries.

## Row storage, compression and fragmentation
Fixed-length columns are stored first, then variable-length ones; a null bitmap tracks nulls. **Row compression** stores fixed-length values in variable form, and **page compression** adds prefix and dictionary compression. Compression reduces I/O and buffer pool use at some CPU cost, and is a strong option for large tables. Columnstore compresses much more for analytics.

**Page splits** happen when a row must go on a full page; half the rows move to a new page, causing **fragmentation** and log growth. Random keys and updates that grow rows are typical causes. A lower **fill factor** leaves free space, but use it only where measurements show splits matter.

```mermaid
flowchart LR
    A["Insert into full page"] --> B["Allocate new page"]
    B --> C["Move about half the rows"]
    C --> D["Update page links"]
    D --> E["Fragmentation and extra log"]
```

## Inspecting storage
```sql
SELECT OBJECT_NAME(object_id) AS tbl, index_id, in_row_data_page_count, row_count
FROM sys.dm_db_partition_stats
WHERE object_id = OBJECT_ID('dbo.Customer');

EXEC sp_spaceused 'dbo.Customer';
```

## Common mistakes
- Default autogrowth settings left in place.
- Using `float` for money or `datetime` for new designs.
- Storing everything in `nvarchar(max)`.
- Clustering on a random GUID or a wide natural key.
- Skipping foreign keys "for speed" and then losing integrity and join elimination.
- Shrinking files on a schedule.

## Key points
- A database consists of data files in filegroups plus a transaction log divided into VLFs.
- The 8 KB page is the unit of I/O; eight pages form a 64 KB extent.
- Pre-size files, use sensible fixed growth, and never enable auto-shrink.
- Pick the smallest correct data type; prefer datetime2, decimal and properly sized varchar/nvarchar.
- Implicit conversions from mismatched types can destroy index seeks.
- A good clustered key is narrow, unique, static and ever-increasing.
- Constraints enforce integrity and give the optimizer useful information.
- Page splits cause fragmentation; compression reduces I/O at some CPU cost.

## Quiz
Q: How large is a SQL Server data page?
- [ ] 4 KB
- [x] 8 KB
- [ ] 64 KB

Why: Pages are 8 KB; a 64 KB extent holds eight of them.

Q: Which setting is a best practice for production databases?
- [ ] Auto-shrink on
- [ ] 1 MB autogrowth
- [x] Pre-sized files with fixed, sizeable growth increments

Why: Pre-sizing avoids frequent small growths, fragmentation and stalls; shrinking just causes regrowth.

Q: Why is a random GUID usually a poor clustered key?
- [ ] GUIDs cannot be unique
- [x] Inserts land on random pages, causing page splits and fragmentation
- [ ] GUIDs are not allowed in primary keys

Why: Random insert positions split full pages and bloat both table and nonclustered indexes.

Q: Which date type is preferred for new designs?
- [ ] datetime
- [x] datetime2
- [ ] varchar

Why: datetime2 has a larger range, better precision and can be smaller than datetime.
