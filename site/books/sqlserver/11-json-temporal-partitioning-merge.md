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
