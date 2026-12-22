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

**How it flows — where a row physically lands**

```mermaid
flowchart LR
  A["INSERT row<br/>Name, Qty, Notes"]:::input --> B{"Row fits in 8060 bytes?"}:::logic
  B -->|yes| C["IN_ROW_DATA page<br/>96-byte header + row + slot array"]:::data
  B -->|no, wide varchar| D["ROW_OVERFLOW page<br/>24-byte pointer left in row"]:::warn
  A --> E{"max type over 8000 bytes?"}:::logic
  E -->|yes| F["LOB_DATA pages<br/>text/image tree"]:::warn
  C --> G["Extent of 8 pages<br/>64 KB allocation unit"]:::step
  G --> H["Tracked by IAM, GAM, SGAM, PFS<br/>allocation pages"]:::step
  H --> I["Data file in filegroup<br/>.mdf / .ndf"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Normal rows live on in-row data pages inside extents. Oversized variable columns spill to overflow or LOB pages, which cost extra reads.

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

**How it flows — clustered key choice and nonclustered index cost**

```mermaid
flowchart TD
  A["New row inserted<br/>key value arrives"]:::input --> B{"Key pattern?"}:::logic
  B -->|identity / sequence, ever-increasing| C["Append to last leaf page<br/>full pages stay full"]:::data
  B -->|random GUID NEWID| D["Lands on a random leaf page<br/>often already full"]:::warn
  D --> E["Page split<br/>half the rows move to a new page"]:::warn
  E --> F["Fragmentation, 60-75 percent page fill<br/>extra log"]:::warn
  C --> G["Dense pages, minimal log"]:::output
  C --> H["Clustered key copied into every nonclustered index<br/>narrow key = small indexes"]:::step
  D --> H
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
An ever-increasing key keeps inserts at the end of the index. A random key forces page splits, which bloat the table, its indexes and the log.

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

## Going deeper

### Looking at a real page
You can read a page with the undocumented but long-stable `DBCC IND` and `DBCC PAGE`. Use them only on test systems; they are a learning tool.

```sql
CREATE TABLE dbo.PageDemo (Id int IDENTITY PRIMARY KEY, Name varchar(100) NOT NULL, Qty int NOT NULL);
INSERT dbo.PageDemo (Name, Qty) VALUES ('alpha', 1), ('beta', 2), ('gamma', 3);

-- supported alternative to DBCC IND (2012+)
SELECT allocated_page_file_id AS file_id, allocated_page_page_id AS page_id,
       page_type_desc, is_allocated, previous_page_page_id, next_page_page_id
FROM sys.dm_db_database_page_allocations(DB_ID(), OBJECT_ID('dbo.PageDemo'), 1, NULL, 'DETAILED');
```

```text
file_id  page_id  page_type_desc  is_allocated  previous_page_page_id  next_page_page_id
1        312      IAM_PAGE        1             NULL                   NULL
1        313      DATA_PAGE       1             NULL                   NULL
```

```sql
DBCC TRACEON (3604);
DBCC PAGE ('Shop', 1, 313, 3);   -- style 3: header plus per-row detail
```

The output shows `m_type = 1` (data page), `m_slotCnt = 3`, `m_freeCnt`, and for each slot the record type, `Record Attributes = NULL_BITMAP VARIABLE_COLUMNS` and the fixed-length bytes. This is how you prove to yourself that fixed columns come first, then the null bitmap, then the variable-length offset array and data.

### Row size arithmetic
A fixed-width row uses: 4 bytes of header (status bits plus offset to the null bitmap), the fixed data, a 2-byte column count, a null bitmap of `ceil(columns/8)` bytes, and for variable columns a 2-byte count plus 2 bytes per column plus the data. Each row also costs 2 bytes in the slot array. A table with `int, int, char(100)` is 4 + 108 + 2 + 1 + 2 = about 117 bytes, so roughly 8,096 - 96 header = 8,000 usable bytes / 119 = about 67 rows per page. Compute density yourself rather than guessing:

```sql
SELECT index_id, index_level, page_count, record_count,
       avg_record_size_in_bytes, avg_page_space_used_in_percent, avg_fragmentation_in_percent
FROM sys.dm_db_index_physical_stats(DB_ID(), OBJECT_ID('dbo.Customer'), NULL, NULL, 'DETAILED');
```

`avg_page_space_used_in_percent` well below 100 on an ever-increasing key means rows were deleted or updated to grow; on a GUID key, 60 to 75 percent is typical because of splits. Use `SAMPLED` or `LIMITED` mode on big tables: `DETAILED` reads every page.

### Page splits, observed
Count splits by type: a normal end-of-index append is not a bad split.

```sql
SELECT [Current LSN], Operation, Context, AllocUnitName
FROM sys.fn_dblog(NULL, NULL)
WHERE Operation = N'LOP_DELETE_SPLIT';
```

`LOP_DELETE_SPLIT` entries are genuine mid-index splits (rows moved to a new page). In a test, inserting 100,000 rows with `NEWID()` as the clustered key typically produces tens of thousands of these and about 1.5 to 2 times the log of the same load with an identity key. The perfmon counter `Page Splits/sec` includes harmless appends, so it overstates the problem; check `Access Methods` counters together with the log method above.

Fill factor guidance: 100 for static or append-only tables, 90 to 95 for indexes with random inserts or growing rows, and never apply a server-wide default of 80. Also `PAD_INDEX = ON` applies the fill factor to intermediate levels, which is rarely needed.

### Data type numbers to remember
| Type | Storage | Gotcha |
|---|---|---|
| int | 4 bytes | Max 2,147,483,647; an identity on a busy log table can exhaust it in months |
| bigint | 8 bytes | Doubles key size in every nonclustered index |
| decimal(p,s) | 5, 9, 13 or 17 bytes | 1-9 digits 5 B, 10-19 9 B, 20-28 13 B, 29-38 17 B |
| datetime | 8 bytes | Rounds to .000/.003/.007 ms; `'2026-12-18 23:59:59.999'` rounds to the next day |
| datetime2(7) | 8 bytes | 6 bytes at precision 0-2, 7 at 3-4, 8 at 5-7 |
| date | 3 bytes | Use when time of day is irrelevant |
| uniqueidentifier | 16 bytes | Random unless NEWSEQUENTIALID |
| nvarchar(n) | 2 bytes per char + 2 | Characters outside the BMP use 4 bytes (surrogate pairs), so length counts bytes pairs not characters |

The datetime rounding trap is worth a demonstration:

```sql
DECLARE @a datetime = '2026-12-18T23:59:59.999', @b datetime2(3) = '2026-12-18T23:59:59.999';
SELECT @a AS as_datetime, @b AS as_datetime2;
```

```text
as_datetime              as_datetime2
2026-12-19 00:00:00.000  2026-12-18 23:59:59.999
```

This is why `BETWEEN '2026-12-01' AND '2026-12-31 23:59:59.997'` hacks exist, and why half-open ranges (`>= start AND < next_start`) are the correct pattern.

### Decimal and float precision
```sql
SELECT CAST(0.1 AS float) + CAST(0.2 AS float) AS f,
       CAST(0.1 AS decimal(5,2)) + CAST(0.2 AS decimal(5,2)) AS d,
       CAST(10 AS decimal(10,2)) / CAST(3 AS decimal(10,2)) AS division;
```

```text
f                     d      division
0.30000000000000004   0.30   3.333333
```

The division result shows decimal scale rules: for `p1,s1 / p2,s2` the result scale is `max(6, s1 + p2 + 1)` capped at 38 precision, and when precision overflows the scale is trimmed down to a minimum of 6. Financial code that chains multiplications and divisions can silently lose scale, so add explicit casts to the target scale at each step.

### Row-overflow, LOB and in-row options
A table with `varchar(5000)` and `varchar(5000)` can be created, but a row exceeding 8,060 bytes in-row pushes the widest variable column to a row-overflow page, leaving a 24-byte pointer. Reading that column costs an extra page read. For `(max)` types, the default stores values up to 8,000 bytes in-row if they fit; `sp_tableoption 'dbo.T', 'large value types out of row', 1` forces them out. `text`, `ntext` and `image` are deprecated: replace them.

Check allocation unit types to see what a table really uses:

```sql
SELECT au.type_desc, au.total_pages*8/1024.0 AS total_mb, au.used_pages*8/1024.0 AS used_mb
FROM sys.allocation_units AS au
JOIN sys.partitions AS p ON au.container_id = p.partition_id
WHERE p.object_id = OBJECT_ID('dbo.Customer');
```

`IN_ROW_DATA`, `ROW_OVERFLOW_DATA` and `LOB_DATA` appear as separate rows; a large `ROW_OVERFLOW_DATA` entry is a sign of oversized variable columns.

### Compression: estimate before you commit
```sql
EXEC sp_estimate_data_compression_savings 'dbo', 'OrderLine', NULL, NULL, 'PAGE';

ALTER INDEX ALL ON dbo.OrderLine
REBUILD WITH (DATA_COMPRESSION = PAGE, ONLINE = ON, MAXDOP = 4);
```

Typical ratios: 2x to 4x for page compression on OLTP tables with repeating values, near 1x for already-random or already-compressed data, and 8x to 10x for columnstore on analytic facts. Compression is available in all editions from 2016 SP1. Backup compression is separate, and a compressed table backs up with limited further gain. Compression has CPU cost on write and on read of cold pages, but pages stay compressed in memory, which effectively enlarges the buffer pool. For LOB data, `COMPRESS()`/`DECOMPRESS()` use gzip into `varbinary(max)`, and 2025 adds more options for JSON storage.

### Instant file initialization and log growth
Data file growth is instant with IFI (the "Perform volume maintenance tasks" right; SQL Server 2016+ setup offers a checkbox). Log files are always zeroed, with one exception: since 2022, log autogrowth up to 64 MB can skip zeroing. Check IFI:

```sql
SELECT servicename, instant_file_initialization_enabled FROM sys.dm_server_services;
```

VLF creation rules for growth: under 64 MB adds 4 VLFs, 64 MB to 1 GB adds 8, over 1 GB adds 16 (since 2014 the algorithm only applies if growth is below 1/8 of the current log size, otherwise a single VLF is added). Count them:

```sql
SELECT COUNT(*) AS vlf_count FROM sys.dm_db_log_info(DB_ID());
```

Aim for under a few hundred; thousands slow database startup, restore and log backup. Fix by shrinking the log once (after a log backup) and regrowing in 4 to 8 GB steps (8 GB growth makes 512 MB VLFs, which are fine).

### Version notes
| Feature | Version |
|---|---|
| Accelerated Database Recovery | 2019 onward, persistent version store in the user database |
| UTF-8 collations (`_UTF8`) | 2019 onward |
| Tempdb metadata optimized, `ALTER INDEX ... RESUMABLE` | 2019, resumable rebuild improvements 2022 |
| `GENERATE_SERIES`, `DATETRUNC`, `GREATEST`, `LEAST`, `IS [NOT] DISTINCT FROM` | 2022 |
| Native `json` type, `vector` type | 2025 and Azure SQL |
| Azure SQL Database | Files are managed for you; sizes limited by tier, Hyperscale up to 128 TB |

### Interview angles
- "Heap versus clustered table, when is a heap acceptable?" Staging tables and bulk load targets; otherwise forwarding pointers on updates and unordered scans hurt, and `ALTER TABLE ... REBUILD` is needed to clean forwarded records.
- "Why is my row bigger than I calculated?" Header, null bitmap, offset arrays, versioning tag (14 bytes added under row versioning), and page overhead.
- "int or bigint for an identity?" Compute the burn rate; 2.1 billion at 5,000 inserts per second lasts about 5 days short of 5 years, and migrating a billion-row key later is painful, so choose bigint when in doubt.
- "What does a trusted constraint give you?" The optimizer can use CHECK constraints for contradiction detection and foreign keys for join elimination; `WITH NOCHECK` leaves them untrusted (`is_not_trusted = 1` in `sys.foreign_keys`).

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

Q: What does `'2026-12-18T23:59:59.999'` become when stored in a `datetime` column?
- [ ] It is stored exactly
- [ ] It raises an out-of-range error
- [x] It is rounded to 2026-12-19 00:00:00.000

Why: datetime rounds to increments of .000, .003 or .007 seconds, so .999 rounds up to the next day; half-open ranges avoid this trap.

Q: Why does `Page Splits/sec` overstate fragmentation problems?
- [ ] It only counts index rebuilds
- [x] It also counts harmless allocations of a new page at the end of an ever-increasing index
- [ ] It ignores splits in tempdb

Why: Appending to the end allocates a page and is counted as a split, so only mid-index splits (LOP_DELETE_SPLIT in the log) indicate real fragmentation.
