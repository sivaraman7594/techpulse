<!-- part: Programming -->
# JSON, Temporal Tables, Partitioning, Sequences and MERGE Pitfalls
> These advanced features solve real problems, such as semi-structured data, history tracking, large-table management and upserts, but each has traps worth knowing.

## JSON
SQL Server stores JSON as text (`nvarchar(max)`), and from SQL Server 2025 and Azure SQL also as a native **json** data type with binary storage and JSON indexes. The functions work on both.

```sql
DECLARE @j nvarchar(max) = N'{"id":7,"name":"Ann","tags":["a","b"],"addr":{"city":"Oslo"}}';

SELECT JSON_VALUE(@j, '$.name')          AS name,     -- scalar
       JSON_QUERY(@j, '$.tags')          AS tags,     -- object or array
       JSON_VALUE(@j, '$.addr.city')     AS city,
       ISJSON(@j)                        AS valid;

SELECT * FROM OPENJSON(@j) WITH (id int '$.id', name nvarchar(50) '$.name');

SELECT CustomerId, FullName FROM dbo.Customer FOR JSON PATH;
```

- `JSON_VALUE` returns a scalar (up to 4,000 characters); `JSON_QUERY` returns fragments; `OPENJSON` shreds into rows.
- `JSON_MODIFY` edits a value; `JSON_OBJECT` and `JSON_ARRAY` construct JSON; newer builds add `JSON_CONTAINS` and `JSON_OBJECTAGG` style helpers.
- Index JSON by adding a **computed column** over `JSON_VALUE` and indexing it, or use JSON indexes on the native type where available.
- Use JSON for genuinely variable attributes or API payloads. Do not replace relational columns with a blob; you lose constraints, statistics and clarity.

**How it flows — from a JSON document to indexed relational rows**

```mermaid
flowchart LR
  A["JSON text<br/>nvarchar(max) from API"]:::input --> B{"ISJSON valid?"}:::logic
  B -->|no| X["Reject or log<br/>malformed payload"]:::warn
  B -->|yes| C["OPENJSON with schema<br/>shred into rows and columns"]:::step
  C --> D["Nested array as JSON<br/>CROSS APPLY OPENJSON per line"]:::step
  D --> E["Relational rows<br/>sku, qty, price"]:::data
  A --> F["Computed column over JSON_VALUE<br/>PERSISTED, CAST to int"]:::step
  F --> G["Index on computed column<br/>seek instead of scanning text"]:::data
  E --> H["Joins, constraints, statistics<br/>work as usual"]:::output
  G --> H
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Validate the document, shred it into rows with OPENJSON, and expose hot properties through an indexed computed column so queries can seek instead of parsing text.

## Temporal tables
A **system-versioned temporal table** automatically keeps full history. The engine maintains two `datetime2` period columns and moves old row versions into a paired history table on UPDATE and DELETE.

```sql
CREATE TABLE dbo.Product
(
    ProductId int IDENTITY PRIMARY KEY,
    Name      nvarchar(100) NOT NULL,
    Price     decimal(10,2) NOT NULL,
    ValidFrom datetime2 GENERATED ALWAYS AS ROW START HIDDEN NOT NULL,
    ValidTo   datetime2 GENERATED ALWAYS AS ROW END   HIDDEN NOT NULL,
    PERIOD FOR SYSTEM_TIME (ValidFrom, ValidTo)
)
WITH (SYSTEM_VERSIONING = ON (HISTORY_TABLE = dbo.ProductHistory,
                              HISTORY_RETENTION_PERIOD = 6 MONTHS));
```

```mermaid
flowchart LR
    U["UPDATE or DELETE"] --> C["Current table (new row, ValidFrom = now)"]
    U --> H["History table (old row, ValidTo = now)"]
    Q["FOR SYSTEM_TIME AS OF"] --> C
    Q --> H
```

Query the past with `FOR SYSTEM_TIME AS OF '2026-06-01'`, `BETWEEN`, `FROM...TO`, `CONTAINED IN` or `ALL`. Times are UTC and are the transaction's start time. Uses: audit, point-in-time analysis, accidental-change recovery, slowly changing dimensions. Notes: history grows, so set retention and index it (the default is a clustered row-compressed index on the period columns); you cannot directly modify history while versioning is on; schema changes flow to the history table; `TRUNCATE` is blocked. Temporal tables record *who* only if you add that column yourself.

## Partitioning
**Table partitioning** splits a table or index horizontally by a column's value range, for manageability more than speed.

```sql
CREATE PARTITION FUNCTION pf_Month (date)
AS RANGE RIGHT FOR VALUES ('2026-01-01', '2026-02-01', '2026-03-01');

CREATE PARTITION SCHEME ps_Month AS PARTITION pf_Month ALL TO ([PRIMARY]);

CREATE TABLE dbo.Event
(
    EventDate date NOT NULL,
    EventId   bigint NOT NULL,
    Payload   nvarchar(400),
    CONSTRAINT PK_Event PRIMARY KEY CLUSTERED (EventDate, EventId)
) ON ps_Month (EventDate);
```

```mermaid
flowchart TD
    T["Table dbo.Event"] --> P1["Partition 1: before Jan"]
    T --> P2["Partition 2: Jan"]
    T --> P3["Partition 3: Feb"]
    T --> P4["Partition 4: Mar onward"]
    P1 --> FG["Filegroups"]
    P2 --> FG
```

**How it flows — sliding window with partition SWITCH, SPLIT and MERGE**

```mermaid
flowchart LR
  A["New month arrives<br/>events for April"]:::input --> B["SPLIT RANGE<br/>add boundary 2026-04-01 on empty partition"]:::step
  B --> C["Load staging table<br/>same structure, check constraint on April"]:::data
  C --> D["SWITCH IN<br/>metadata-only, milliseconds"]:::logic
  D --> E["Live table dbo.Event<br/>April partition online"]:::output
  E --> F["Oldest partition expires<br/>retention reached"]:::input
  F --> G["SWITCH OUT to archive table<br/>no row copying, no big log"]:::logic
  G --> H["MERGE RANGE<br/>drop the empty boundary"]:::step
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
SWITCH moves whole partitions by changing metadata only, so loading and purging months takes milliseconds instead of huge inserts and deletes.

Real benefits:
- **Sliding window** maintenance: `SWITCH` a partition out to an archive table, or in from a staging table, as a metadata-only operation in milliseconds. Switching requires identical structure, same filegroup and a matching check constraint.
- **Partition elimination** when queries filter on the partitioning column.
- Partition-level index rebuilds, statistics (incremental) and compression, and per-partition lock escalation.

Non-benefits: partitioning does not automatically speed queries that do not filter on the key, and the partition column must be part of unique indexes (including the primary key). Use RANGE RIGHT with date boundaries, keep an empty partition at each end, and automate `SPLIT` and `MERGE` of boundaries. Standard edition supports partitioning since 2016 SP1. Columnstore with partitions is the classic data warehouse design.

## Sequences and identity
An **identity** column is bound to a table; a **sequence** is an independent object.

```sql
CREATE SEQUENCE dbo.OrderNumber AS bigint START WITH 1000 INCREMENT BY 1 CACHE 50;
INSERT INTO dbo.[Order] (OrderNo) VALUES (NEXT VALUE FOR dbo.OrderNumber);
```

| Feature | IDENTITY | SEQUENCE |
|---|---|---|
| Scope | One column | Shared across tables, ad hoc |
| Get value before insert | No | Yes (`NEXT VALUE FOR`) |
| Cycle, min/max | Limited | Yes |
| Gaps | Possible | Possible |

Neither guarantees gap-free numbers: rollbacks, failures and restarts (with caching) burn values. If gap-free numbering is a legal requirement, use a counter table with transactional updates and accept the serialization. `CACHE` improves speed but can skip numbers on crash. `IDENTITY_CACHE` is a database scoped setting with similar skipping on failover. Use `SET IDENTITY_INSERT ON` sparingly.

## MERGE pitfalls
`MERGE` combines INSERT, UPDATE and DELETE into one statement keyed on a join.

```sql
MERGE dbo.Stock WITH (HOLDLOCK) AS t
USING (VALUES (@sku, @qty)) AS s (Sku, Qty) ON t.Sku = s.Sku
WHEN MATCHED THEN UPDATE SET t.Qty = t.Qty + s.Qty
WHEN NOT MATCHED BY TARGET THEN INSERT (Sku, Qty) VALUES (s.Sku, s.Qty);
```

It is convenient but has a long list of historical bugs and traps:
- **Race conditions**: without `HOLDLOCK` (SERIALIZABLE) two sessions can both decide "not matched" and the second fails with a unique violation or inserts duplicates.
- **Duplicate source rows** matching one target row raise error 8672; de-duplicate the source.
- Triggers fire with combined `inserted`/`deleted`; the `$action` column helps in `OUTPUT`.
- Known bugs have involved indexed views, filtered indexes, temporal tables, and foreign key interactions, and the documentation recommends caution.
- Can be harder to read, and error-prone with `WHEN NOT MATCHED BY SOURCE THEN DELETE`, which deletes any target row missing from the source, so filter the target.

**How it flows — MERGE race without HOLDLOCK versus with it**

```mermaid
flowchart TD
  A["Two sessions MERGE same Sku<br/>row does not exist yet"]:::input --> B{"WITH HOLDLOCK?"}:::logic
  B -->|no| C["Both read: NOT MATCHED<br/>no lock protects the key range"]:::warn
  C --> D["Both try INSERT<br/>unique violation or duplicates"]:::warn
  B -->|yes SERIALIZABLE| E["First session takes range lock<br/>on the missing key"]:::step
  E --> F["Second session waits"]:::data
  F --> G["First inserts and commits<br/>second now sees MATCHED"]:::step
  G --> H["Second runs UPDATE branch<br/>correct upsert"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
HOLDLOCK keeps the check and the write under one range lock, so concurrent sessions queue instead of both deciding to insert.

A safer **upsert** pattern is separate statements in a transaction with locks:

```sql
BEGIN TRAN;
UPDATE dbo.Stock WITH (UPDLOCK, SERIALIZABLE) SET Qty += @qty WHERE Sku = @sku;
IF @@ROWCOUNT = 0
    INSERT dbo.Stock (Sku, Qty) VALUES (@sku, @qty);
COMMIT;
```
Many teams ban MERGE in OLTP code for this reason, but it is fine for set-based loads with proper locking and testing.

## Common mistakes
- Storing relational data as JSON and then filtering on `JSON_VALUE` without a computed index.
- Forgetting retention on temporal history tables.
- Partitioning small tables, expecting automatic speedups.
- Relying on identity or sequence being gap-free.
- Running MERGE without HOLDLOCK and de-duplicated sources.

## Going deeper

### JSON: strict paths, NULLs and shredding nested arrays
```sql
DECLARE @j nvarchar(max) = N'{"orderId":501,"customer":{"id":7,"vip":true},
  "lines":[{"sku":"A1","qty":2,"price":9.50},{"sku":"B2","qty":1,"price":20}]}';

SELECT o.orderId, l.sku, l.qty, l.price, l.qty * l.price AS lineTotal
FROM OPENJSON(@j) WITH (orderId int '$.orderId', lines nvarchar(max) '$.lines' AS JSON) AS o
CROSS APPLY OPENJSON(o.lines) WITH (sku varchar(10) '$.sku', qty int '$.qty', price decimal(10,2) '$.price') AS l;
```

```text
orderId  sku  qty  price  lineTotal
501      A1   2    9.50   19.00
501      B2   1    20.00  20.00
```

Behaviors that trip people up:
- Paths are **lax** by default: a missing property returns NULL. Prefix `strict` (`JSON_VALUE(@j, 'strict $.name')`) to raise an error instead; this is how you catch typos in paths.
- `JSON_VALUE` on an object or array returns NULL in lax mode (use `JSON_QUERY`), and on a value longer than 4,000 characters also returns NULL (or an error in strict mode).
- `AS JSON` in an `OPENJSON ... WITH` clause is needed to keep a nested fragment as JSON; without it the column is NULL.
- `FOR JSON PATH` omits NULL properties unless you add `INCLUDE_NULL_VALUES`; it escapes text properly, but nested JSON built from a string column gets double-escaped unless the subquery itself uses `FOR JSON` or you wrap it with `JSON_QUERY`.
- `OPENJSON` without a schema returns `key`, `value`, `type`, which lets you walk unknown documents; the type codes are 0 null, 1 string, 2 number, 3 boolean, 4 array, 5 object.

### Indexing JSON for real
```sql
ALTER TABLE dbo.Event ADD CustomerId AS CAST(JSON_VALUE(Payload, '$.customer.id') AS int) PERSISTED;
CREATE INDEX IX_Event_Customer ON dbo.Event (CustomerId);

SET STATISTICS IO ON;
SELECT EventId FROM dbo.Event WHERE JSON_VALUE(Payload, '$.customer.id') = '7';   -- matches the expression
```
The optimizer matches the *exact expression* of the computed column, but cast mismatches (comparing to a string while the column is cast to int) defeat it, so test the plan. Typical measurement on 5 million rows with 2 KB payloads: unindexed JSON filter scans about 1.4 million pages (~12 seconds); the computed-column index does a seek on 3 pages (<1 ms). On the 2025 native `json` type you can create a `JSON INDEX` on paths, and the binary format avoids reparsing text on every function call, typically a 2 to 5 times speedup for repeated extractions. A text column is parsed on **every** call, so extracting five properties in one row costs five parses; shred once with `OPENJSON WITH` or `CROSS APPLY`.

### Temporal tables: what the engine does and how to watch it
```sql
UPDATE dbo.Product SET Price = 12.00 WHERE ProductId = 1;
SELECT ProductId, Price, ValidFrom, ValidTo FROM dbo.Product FOR SYSTEM_TIME ALL WHERE ProductId = 1 ORDER BY ValidFrom;
```

```text
ProductId  Price  ValidFrom                    ValidTo
1          10.00  2026-01-05 09:12:44.1203311  2026-12-18 08:01:12.5560000
1          12.00  2026-12-18 08:01:12.5560000  9999-12-31 23:59:59.9999999
```

Facts to remember:
- Current rows always have `ValidTo = 9999-12-31 23:59:59.9999999`. Period columns are UTC.
- If a transaction updates the same row several times, all changes share the same `ValidFrom` (the **transaction begin time**), so intermediate states inside one transaction are *not* kept; an update with an identical begin and end time is discarded in the history.
- Every UPDATE writes the old row to the history table, **even if no value changed**, so a no-op `UPDATE ... SET Price = Price` creates history rows. Guard with `WHERE Price <> @new`.
- The history table is clustered on `(ValidTo, ValidFrom)` by default, page-compressed. Add `ProductId` as the leading key for per-entity lookups of long histories.
- Retention: the background cleanup removes whole old pages/partitions (`HISTORY_RETENTION_PERIOD`); it works only if the history clustered index is on the end-of-period column. For giant histories, partition the history by `ValidTo` and switch out old partitions.
- To change schema: `ALTER TABLE ... ADD` flows automatically; to do bulk fixes of history, wrap in `SET (SYSTEM_VERSIONING = OFF)`, correct, then turn it back on with `DATA_CONSISTENCY_CHECK = ON`.
- Memory-optimized tables support temporal too; ledger tables (2022) offer cryptographically verifiable history if tamper evidence matters.

Queries compared:

| Clause | Returns |
|---|---|
| `AS OF t` | Rows valid at instant t |
| `FROM a TO b` | Rows active in (a, b), excluding those that start exactly at b |
| `BETWEEN a AND b` | Same as FROM TO but includes rows starting at b |
| `CONTAINED IN (a, b)` | Rows opened and closed entirely inside the interval |
| `ALL` | Union of current and history |

A temporal query unions both tables, so `AS OF` needs good history indexing: expect the plan to show a Concatenation of a Clustered Index Seek on current and a seek on history.

### Partitioning: metadata, SWITCH and sliding window
Inspect how rows are spread:

```sql
SELECT p.partition_number, prv.value AS upper_boundary, p.rows, au.total_pages * 8 / 1024 AS mb
FROM sys.partitions AS p
JOIN sys.indexes AS i ON i.object_id = p.object_id AND i.index_id = p.index_id
JOIN sys.partition_schemes AS ps ON ps.data_space_id = i.data_space_id
JOIN sys.partition_functions AS pf ON pf.function_id = ps.function_id
LEFT JOIN sys.partition_range_values AS prv ON prv.function_id = pf.function_id AND prv.boundary_id = p.partition_number
JOIN sys.allocation_units AS au ON au.container_id = p.partition_id
WHERE p.object_id = OBJECT_ID('dbo.Event') AND i.index_id = 1
ORDER BY p.partition_number;
```

Use `$PARTITION.pf_Month('2026-02-15')` to find which partition a value lands in, and in the actual plan look for `Actual Partition Count` to prove elimination. Elimination fails when the predicate applies a function to the partition column or when a parameter's type mismatches (a `datetime` parameter against a `date` column is fine, but an implicit conversion of the column is not).

A monthly sliding window, in order:

```sql
-- 1. Archive the oldest month (metadata only)
ALTER TABLE dbo.Event SWITCH PARTITION 2 TO dbo.Event_Archive PARTITION 1;   -- same structure, same filegroup
-- 2. Remove the now-empty boundary
ALTER PARTITION FUNCTION pf_Month() MERGE RANGE ('2026-01-01');
-- 3. Prepare the new month at the right edge
ALTER PARTITION SCHEME ps_Month NEXT USED [PRIMARY];
ALTER PARTITION FUNCTION pf_Month() SPLIT RANGE ('2026-04-01');
```

`SPLIT` of an *empty* partition is metadata-only; splitting a populated one moves rows and logs heavily, which is why you keep a spare empty partition on the right. SWITCH needs a **check constraint** on the staging table that proves its rows fit the partition range, and requires that the target partition be empty (SWITCH OUT to an empty table; or SWITCH IN to an empty partition). `TRUNCATE TABLE ... WITH (PARTITIONS (2))` (2016+) deletes a partition quickly. SQL Server 2022 added **partitioned-table improvements** such as resumable operations, and Azure SQL Database supports the same T-SQL with the PRIMARY filegroup only.

```mermaid
flowchart LR
    S["Staging table with check constraint"] -->|"SWITCH IN"| P["Newest partition"]
    P --> T["dbo.Event"]
    T -->|"SWITCH OUT"| A["Archive table"]
    A --> D["Drop or move to cheap storage"]
```

Gotchas: statistics on a partitioned table are by default whole-table, so a huge table's histogram of 200 steps is thin; use `INCREMENTAL = ON` statistics. Unique nonclustered indexes that are not aligned with the partition function block SWITCH. Foreign keys *referencing* a partitioned table block switching out in some cases. Lock escalation is table by default, so use `LOCK_ESCALATION = AUTO` to escalate per partition.

### Sequence and identity behaviors in the wild
```sql
CREATE TABLE dbo.T (Id int IDENTITY(1,1) PRIMARY KEY, V int UNIQUE);
INSERT dbo.T (V) VALUES (1);
BEGIN TRY INSERT dbo.T (V) VALUES (1); END TRY BEGIN CATCH END CATCH;   -- fails but burns Id 2
INSERT dbo.T (V) VALUES (2);
SELECT * FROM dbo.T;   -- Ids 1 and 3
```
Other facts: identity caching (default 1,000 values for int, 10,000 for bigint in memory) loses the cached range on an unclean shutdown, producing jumps of 1,000; `DBCC CHECKIDENT` reseeds; in an in-flight failure the value never returns. `TRUNCATE` resets identity, `DELETE` does not. Sequences with `CACHE 50` jump after a restart in the same way; `NO CACHE` guarantees fewer gaps but costs a metadata write per call. Watch for identity exhaustion: an `int` identity ends at 2,147,483,647; at 5,000 inserts per second that is about 5 days short of 5 years, so use `bigint` for event tables. Check headroom with `SELECT name, last_value FROM sys.identity_columns`. `OPTIMIZE_FOR_SEQUENTIAL_KEY = ON` (2019) relieves last-page insert contention (`PAGELATCH_EX` on the right edge).

### MERGE: reproducing the race and the safe forms
Without `HOLDLOCK`, two sessions running this at the same time can both see "not matched" and one dies:

```text
Msg 2627, Level 14: Violation of PRIMARY KEY constraint 'PK_Stock'. Cannot insert duplicate key in object 'dbo.Stock'.
```

With duplicates in the source:

```text
Msg 8672, Level 16: The MERGE statement attempted to UPDATE or DELETE the same row more than once.
```

Always put `;` after the MERGE statement (it is mandatory), and capture what happened:

```sql
MERGE dbo.Stock WITH (HOLDLOCK) AS t
USING dbo.StockStaging AS s ON t.Sku = s.Sku
WHEN MATCHED AND t.Qty <> s.Qty THEN UPDATE SET t.Qty = s.Qty
WHEN NOT MATCHED BY TARGET THEN INSERT (Sku, Qty) VALUES (s.Sku, s.Qty)
OUTPUT $action, inserted.Sku, deleted.Qty AS OldQty, inserted.Qty AS NewQty;
```

```text
$action  Sku   OldQty  NewQty
UPDATE   A100  5       8
INSERT   Z900  NULL    3
```
The extra `AND t.Qty <> s.Qty` avoids touching unchanged rows (less log, fewer temporal history rows, fewer trigger runs). On version differences: the "merge into a table with a trigger plus OUTPUT" combination is still restricted; `MERGE` into a temporal table works but fires the same writes you would see for separate statements.

### Version notes
| Feature | Introduced |
|---|---|
| JSON functions (text) | 2016 |
| `JSON_OBJECT`, `JSON_ARRAY`, `ISJSON` flags | 2022 |
| Native `json` type, JSON index, `JSON_OBJECTAGG` | 2025 and Azure SQL |
| Temporal tables | 2016 |
| Temporal retention policy | 2017 (Azure SQL 2016) |
| Standard-edition partitioning | 2016 SP1 |
| `TRUNCATE ... WITH (PARTITIONS)` | 2016 |
| Sequences | 2012 |

### Senior interview angles
1. "Would you store an order as JSON?" Only variable parts. Money, keys and foreign-keyed fields stay relational; query patterns decide.
2. "How do you roll back a bad bulk update using temporal tables?" Join current to `FOR SYSTEM_TIME AS OF <time before>` and update back, or insert deleted rows from history.
3. "Does partitioning speed up a query?" Only with elimination, or by allowing parallel per-partition work; otherwise it can slow things down by splitting scans.
4. "Why not simply use MERGE for every upsert?" Race conditions without HOLDLOCK, duplicate-source errors, historical bugs; explicit UPDATE-then-INSERT is predictable and easier to review.
5. "A SWITCH fails with 'check constraint required'. Why?" The engine must prove the incoming rows belong to the target partition's range.

## Key points
- JSON functions parse text or native json; index through computed columns or JSON indexes.
- Use JSON for flexible attributes, not as a replacement for relational design.
- System-versioned temporal tables auto-track history and support time-travel queries.
- Set history retention and index history tables appropriately.
- Partitioning is chiefly a maintenance feature (SWITCH, sliding window) with optional elimination benefits.
- Partitioning columns must be part of unique keys.
- Identity and sequences can leave gaps; sequences work across tables and before inserts.
- MERGE needs HOLDLOCK, unique sources and careful testing; explicit upserts are often safer.

## Quiz
Q: Which function returns a JSON object or array fragment rather than a scalar?
- [ ] JSON_VALUE
- [x] JSON_QUERY
- [ ] ISJSON

Why: JSON_VALUE extracts scalars; JSON_QUERY returns objects or arrays.

Q: What makes partition SWITCH fast?
- [ ] It copies rows in parallel
- [x] It changes metadata only, moving the partition without copying data
- [ ] It disables logging

Why: Switching reassigns the data pages ownership, so it takes milliseconds regardless of size.

Q: What is the main concurrency risk in a MERGE upsert without HOLDLOCK?
- [ ] MERGE cannot update
- [x] Two sessions can both conclude the row is missing and insert duplicates or fail
- [ ] Indexes are dropped

Why: Without a serializable range lock, the existence check and insert are not atomic.

Q: How do you query a temporal table as it was on a past date?
- [ ] Use the history table's clustered index only
- [x] FOR SYSTEM_TIME AS OF on the current table
- [ ] Restore a backup

Why: The clause transparently combines current and history rows for that point in time.

Q: Why must a staging table have a check constraint before ALTER TABLE ... SWITCH PARTITION IN?
- [ ] To improve compression
- [x] So the engine can prove every incoming row fits the target partition's boundaries without scanning
- [ ] To enable partition elimination

Why: SWITCH is metadata-only, so validity must be guaranteed by a trusted constraint that matches the partition range.

Q: Two updates to the same temporal-table row in one transaction produce which history behaviour?
- [ ] One history row per statement with different timestamps
- [x] Both share the transaction's begin time, so intermediate states inside the transaction are not kept as separate history
- [ ] History is skipped entirely

Why: Period columns use the transaction start time (UTC), so changes within one transaction cannot be told apart in time.
