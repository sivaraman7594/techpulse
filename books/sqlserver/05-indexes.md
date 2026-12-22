<!-- part: Performance -->
# Indexes: B-Trees, Clustered, Nonclustered, Covering, Filtered and Columnstore
> Indexes are the single biggest lever for query speed, and understanding how B-trees, key lookups and columnstore work lets you design them instead of guessing.

## The B-tree
Rowstore indexes in SQL Server are **B+trees**. A root page points to intermediate pages, which point to **leaf pages**. Every seek starts at the root and descends a few levels (typically 3 to 4 even for hundreds of millions of rows) to find the starting leaf, then can scan leaf pages in order via their linked list.

```mermaid
flowchart TD
    R["Root page"] --> I1["Intermediate page A"]
    R --> I2["Intermediate page B"]
    I1 --> L1["Leaf page 1"]
    I1 --> L2["Leaf page 2"]
    I2 --> L3["Leaf page 3"]
    I2 --> L4["Leaf page 4"]
    L1 -.-> L2
    L2 -.-> L3
    L3 -.-> L4
```

**How it flows — an index seek descending the tree**

```mermaid
flowchart LR
  A["WHERE OrderId = 8123456<br/>20M row table"]:::input --> B["Root page<br/>read 1: pick child by key range"]:::step
  B --> C["Intermediate page<br/>read 2: narrow to one leaf"]:::step
  C --> D["Leaf page<br/>read 3: find the key"]:::data
  D --> E{"Range query?"}:::logic
  E -->|no, point lookup| F["Return the row<br/>logical reads = 3"]:::output
  E -->|yes| G["Follow leaf links to next page<br/>read in key order until range ends"]:::step
  G --> F
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
A seek costs one page read per tree level, so even huge tables need only a few reads; ranges then walk the linked leaf pages.

Operations you will see in plans:
- **Seek**: navigate the tree to a specific key or range. Efficient, proportional to the rows returned.
- **Scan**: read all leaf pages. Fine for large result sets, expensive for small ones.
- **Lookup**: fetch missing columns from the clustered index or heap.

## Clustered indexes
A **clustered index** is the table: leaf pages contain the full data rows, ordered by the clustered key. A table can have only one. Choose a key that is narrow, unique (or SQL Server adds a hidden 4-byte uniquifier), static and ever-increasing. An identity `int` or `bigint` is the usual answer for OLTP.

A table without a clustered index is a **heap**. Heaps have uses (staging, bulk loading) but suffer forwarded records and no ordered access.

## Nonclustered indexes
A **nonclustered index** is a separate B-tree whose leaf rows contain the index key columns plus a **row locator**: the clustered key (for a clustered table) or a RID (for a heap). It may also hold **included columns**.

```sql
CREATE NONCLUSTERED INDEX IX_Order_Customer_Date
ON dbo.[Order] (CustomerId, OrderDate DESC)
INCLUDE (Total, Status);
```

- **Key columns** determine sort order and are used for seek predicates. Their order matters: the index is useful for predicates on a leftmost prefix.
- **INCLUDE columns** are stored only at the leaf level, are not sorted, and exist to cover queries without enlarging upper levels.

### Key lookups and covering
If a nonclustered index finds the rows but the query needs other columns, SQL Server performs a **key lookup** into the clustered index for each row. Lookups are random I/O; at some row count a scan is cheaper, which is the "tipping point" (roughly when lookups exceed about a quarter to a third of the table's pages).

```mermaid
flowchart LR
    Q["Query"] --> S["Seek nonclustered index"]
    S --> C{"All columns in the index?"}
    C -- "yes (covering)" --> OUT["Return rows"]
    C -- "no" --> K["Key lookup in clustered index"]
    K --> OUT
```

A **covering index** includes every column the query touches (in key or INCLUDE), so no lookup occurs. Cover your hottest queries, not all of them: each index costs space and slows writes.

**How it flows — the tipping point between lookups and a scan**

```mermaid
flowchart TD
  A["Query filters on CustomerId<br/>index IX(CustomerId) without Total"]:::input --> B["Optimizer estimates rows<br/>from statistics histogram"]:::logic
  B --> C{"Estimated rows small?<br/>lookups below about 1/4 to 1/3 of table pages"}:::logic
  C -->|yes| D["Seek nonclustered index<br/>then key lookup per row"]:::step
  D --> E["Cost about 3 reads per lookup<br/>random I/O"]:::data
  C -->|no| F["Clustered index scan<br/>sequential read of all pages"]:::step
  F --> G["Cost = table page count<br/>read-ahead friendly"]:::data
  E --> H["Result rows"]:::output
  G --> H
  C -.->|stale stats misestimate rows| W["Wrong choice: thousands of lookups<br/>slower than a scan"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The optimizer compares the cost of many random lookups with one sequential scan; past the tipping point it scans, and a bad row estimate can push it the wrong way.

## Designing keys: equality, then range
For a query `WHERE CustomerId = @c AND OrderDate >= @d ORDER BY OrderDate`, an index on `(CustomerId, OrderDate)` is ideal: equality columns first, then the range or sort column. Putting a range column first prevents later columns from being used for seeking. Selectivity matters, but column order is primarily driven by how queries filter and sort.

## Filtered indexes
A filtered index indexes only a subset of rows.

```sql
CREATE NONCLUSTERED INDEX IX_Order_Open
ON dbo.[Order] (CustomerId)
INCLUDE (Total)
WHERE Status = 'Open';
```

It is small and cheap to maintain, great for skewed data (open orders, non-null values). Caveats: the query predicate must match the filter, and parameterized queries may not use it unless you add `OPTION (RECOMPILE)` or use a literal.

## Unique indexes, constraints and others
- **UNIQUE** indexes enforce uniqueness and give the optimizer cardinality guarantees. Primary key and unique constraints create such indexes.
- **Computed column indexes** let you index an expression such as `LOWER(Email)` after persisting or marking it deterministic.
- **Spatial, XML and full-text** indexes serve specialized data.
- **Resumable and online operations** (Enterprise, and Azure) let you create or rebuild indexes while the table remains available.

## Columnstore indexes
A **columnstore** index stores data by column, compressed in **rowgroups** of up to about one million rows, each column segment stored separately. Benefits: 5x to 10x or more compression, reading only needed columns, **segment elimination** using min/max metadata, and **batch mode** execution that processes about 900 rows at a time.

| Type | Use |
|---|---|
| Clustered columnstore (CCI) | Data warehouse fact tables; the table itself is columnar |
| Nonclustered columnstore (NCCI) | Real-time analytics on an OLTP table |

New rows go first into a **delta store** (a rowstore B-tree) and are compressed into columnstore when it reaches the rowgroup size, via the tuple mover. Deleted rows are marked in a delete bitmap, so heavy deletes and updates leave fragmentation that a `REORGANIZE` or rebuild cleans. Bulk loads of 102,400 rows or more per batch go straight to compressed rowgroups. Columnstore is poor for singleton seeks, though combining it with nonclustered B-tree indexes is supported.

```sql
CREATE CLUSTERED COLUMNSTORE INDEX CCI_FactSales ON dbo.FactSales;
```

**How it flows — rows entering and leaving a columnstore index**

```mermaid
flowchart LR
  A["Trickle INSERT<br/>few rows at a time"]:::input --> B["Delta store<br/>open rowstore B-tree rowgroup"]:::data
  L["Bulk load<br/>102,400+ rows per batch"]:::input --> C["Compressed rowgroup<br/>up to ~1M rows, column segments"]:::data
  B -->|reaches ~1M rows, closed| T["Tuple mover<br/>background compression"]:::step
  T --> C
  D["DELETE or UPDATE"]:::input --> E["Delete bitmap<br/>row only marked deleted"]:::warn
  E --> F["REORGANIZE or REBUILD<br/>purges deleted rows"]:::step
  F --> C
  C --> Q["Query reads needed columns<br/>segment elimination + batch mode"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Small inserts collect in a delta store until the tuple mover compresses them, big loads skip it, and deletes only flag rows until maintenance removes them.

## Index maintenance
Fragmentation matters less on SSDs and in cached workloads than folklore suggests. A sensible approach:
- Update statistics regularly (often more valuable than rebuilding).
- Reorganize or rebuild only large indexes with significant fragmentation and measurable impact (commonly above 30 percent and at least a few thousand pages).
- Use online, resumable operations in 24/7 systems.
- Review fill factor only where page splits are demonstrated.

```sql
SELECT i.name, s.avg_fragmentation_in_percent, s.page_count
FROM sys.dm_db_index_physical_stats(DB_ID(), OBJECT_ID('dbo.[Order]'), NULL, NULL, 'LIMITED') AS s
JOIN sys.indexes AS i ON i.object_id = s.object_id AND i.index_id = s.index_id;
```

## Finding the right indexes
- **Missing index DMVs** and plan hints suggest indexes, but treat them as clues: they ignore existing indexes, suggest wide covers and do not consolidate.
- **sys.dm_db_index_usage_stats** shows reads versus writes; indexes with many updates and no reads are drop candidates.
- **Query Store** reveals which queries consume resources, so you index for workload, not for one query.

Every index adds write cost: each insert, update and delete must maintain all indexes whose columns are affected. A typical OLTP table benefits from a handful of well-chosen indexes, not twenty.

## Common mistakes
- Indexing every column separately, hoping the optimizer will combine them.
- Wide clustered keys copied into all nonclustered indexes.
- Duplicate or overlapping indexes, such as `(A)` alongside `(A, B)`.
- Blindly accepting every missing-index suggestion.
- Rebuilding all indexes nightly instead of updating statistics and targeting real problems.
- Using columnstore for a high-frequency singleton-lookup workload.

## Going deeper

### How deep is the tree, really?
Index depth follows from row width. With a 4-byte `int` key plus 6 bytes of pointer overhead, an intermediate page holds roughly 8,000 / 11 = about 700 entries. Two levels of fan-out give 700 x 700 = 490,000 leaf pages, about 4 GB of leaf data; a third level reaches 343 million leaf pages, far beyond any table. Observe the real depth and size:

```sql
SELECT i.name, i.type_desc, s.index_depth, s.index_level, s.page_count, s.record_count,
       s.avg_record_size_in_bytes, s.avg_page_space_used_in_percent
FROM sys.dm_db_index_physical_stats(DB_ID(), OBJECT_ID('dbo.[Order]'), NULL, NULL, 'DETAILED') AS s
JOIN sys.indexes AS i ON i.object_id = s.object_id AND i.index_id = s.index_id
WHERE s.alloc_unit_type_desc = 'IN_ROW_DATA'
ORDER BY i.index_id, s.index_level DESC;
```

```text
name                    type_desc     index_depth  index_level  page_count  record_count  avg_record_size
PK_Order                CLUSTERED     3            2            1           41            11
PK_Order                CLUSTERED     3            1            41          28500         11
PK_Order                CLUSTERED     3            0            28500       20000000      104
IX_Order_Customer_Date  NONCLUSTERED  3            0            69000       20000000      31
```

A seek on a 20 million row table costs three page reads (root, one intermediate, leaf). That is why `STATISTICS IO` for a point lookup shows `logical reads 3` and for a key lookup per row adds about 3 more per row (fewer when upper levels are cached, but they are counted as logical reads regardless). A 500-row seek with lookups therefore reads around 500 x 3 + 4 = 1,500 pages, whereas a clustered scan of 28,500 pages is about 19 times more. The tipping point arrives where lookups approach roughly a third of the table's page count in reads, here around 7,000 to 10,000 rows, or about 0.05 percent of the table.

### Reading an index in action
```sql
SET STATISTICS IO ON;
SELECT OrderId, Total FROM dbo.[Order] WHERE CustomerId = 42 AND OrderDate >= '2026-06-01';
```

```text
Table 'Order'. Scan count 1, logical reads 4, physical reads 0, read-ahead reads 0.
```

Four reads with a covering index (3 levels plus one leaf). Remove `Total` from the INCLUDE list and the same query reports `logical reads 31` for 9 matching rows (4 plus 9 x 3). That arithmetic lets you predict the cost of any plan before running it.

### Seek predicate versus residual predicate
Open the properties of an Index Seek operator and you see **Seek Predicates** (used to navigate the B-tree) and **Predicate** (applied row by row after navigating). With an index on `(CustomerId, OrderDate, Status)` and a query `WHERE CustomerId = 5 AND Status = 'Open'`, only `CustomerId` is a seek predicate because `OrderDate` is skipped; `Status` becomes a residual predicate evaluated on every row for that customer. It still works, but a customer with 2 million rows is read entirely. Rowstore indexes have no skip-scan, so do not count on the engine jumping over the missing column. Fix it by reordering the keys or adding a second index.

### Index design rules, with numbers
- Keep the number of nonclustered indexes on a write-heavy OLTP table to about 5 to 10; each extra one adds roughly 5 to 15 percent to insert cost, more if updates touch the key columns.
- `INCLUDE` is not free: a wide include doubles index size and log. Include columns only when it eliminates a high-frequency lookup.
- Index key size limit: 900 bytes for a clustered key, 1,700 bytes for nonclustered (since 2016). Larger keys fail or warn at creation.
- For `ORDER BY a ASC, b DESC`, create the index with the same mix; the optimizer can read an index backward, but only for fully reversed order. A mixed order that does not match requires a Sort.
- A unique nonclustered index does not store the clustered key in the key part, only as a locator; a non-unique one stores it in the key so it can be navigated, making the key wider at all levels.

### Included versus key: a test
```sql
CREATE INDEX IX_A ON dbo.[Order] (CustomerId) INCLUDE (OrderDate, Total);          -- seek on CustomerId, filter in leaf
CREATE INDEX IX_B ON dbo.[Order] (CustomerId, OrderDate) INCLUDE (Total);          -- seek on both, ordered by date
-- Query: WHERE CustomerId = 42 AND OrderDate >= '2026-06-01' ORDER BY OrderDate
```

`IX_A` reads every order of customer 42 and sorts them; `IX_B` seeks to the first matching date and returns rows already ordered, with no Sort operator and a read count proportional to the result only.

### Usage and cost DMVs
```sql
SELECT OBJECT_NAME(s.object_id) AS tbl, i.name AS idx,
       s.user_seeks, s.user_scans, s.user_lookups, s.user_updates,
       s.last_user_seek, s.last_user_update
FROM sys.dm_db_index_usage_stats AS s
JOIN sys.indexes AS i ON i.object_id = s.object_id AND i.index_id = s.index_id
WHERE s.database_id = DB_ID() AND OBJECTPROPERTY(s.object_id, 'IsUserTable') = 1
ORDER BY s.user_updates DESC;
```

An index with `user_updates = 2,400,000` and zero reads over a month is a drop candidate. Caveats: counters reset at restart (and in some versions on rebuild), they miss monthly or quarterly jobs, and an index that supports a unique constraint or foreign key must stay. Disable first (`ALTER INDEX ... DISABLE`), watch for a cycle, then drop.

For the physical cost of an index on writes, use operational stats:

```sql
SELECT OBJECT_NAME(object_id) AS tbl, index_id, leaf_insert_count, leaf_update_count, leaf_delete_count,
       nonleaf_insert_count, leaf_allocation_count, row_lock_wait_in_ms, page_lock_wait_in_ms, page_latch_wait_in_ms
FROM sys.dm_db_index_operational_stats(DB_ID(), OBJECT_ID('dbo.[Order]'), NULL, NULL);
```

`leaf_allocation_count` is page splits and allocations; high `page_latch_wait_in_ms` on the last page of an identity clustered index signals **last-page insert contention** under very high concurrency (thousands of inserts per second). In 2019+, `OPTIMIZE_FOR_SEQUENTIAL_KEY = ON` reduces it by throttling access to the hot page.

```sql
CREATE CLUSTERED INDEX CIX_Event ON dbo.Event (EventId) WITH (OPTIMIZE_FOR_SEQUENTIAL_KEY = ON);
```

### Missing-index suggestions, read properly
```sql
SELECT TOP (10) mid.statement, mid.equality_columns, mid.inequality_columns, mid.included_columns,
       migs.user_seeks, migs.avg_total_user_cost, migs.avg_user_impact,
       migs.user_seeks * migs.avg_total_user_cost * migs.avg_user_impact AS score
FROM sys.dm_db_missing_index_group_stats AS migs
JOIN sys.dm_db_missing_index_groups AS mig ON mig.index_group_handle = migs.group_handle
JOIN sys.dm_db_missing_index_details AS mid ON mid.index_handle = mig.index_handle
ORDER BY score DESC;
```

The suggestion lists equality columns, inequality columns and includes; build the key as equality columns first (ordered by selectivity), then at most one inequality column, then includes. Merge overlapping suggestions into one index. The DMV is cleared on restart, ignores filtered or columnstore options, and counts one suggestion per distinct predicate shape. Treat a score from a single ad hoc query with user_seeks = 1 as noise.

### Filtered index details
The optimizer can use a filtered index only if the query predicate implies the filter. With a parameter `@s` the optimizer cannot prove `Status = @s` matches `Status = 'Open'` at compile time, so it falls back; `OPTION (RECOMPILE)` embeds the value and enables the match, or you can code the literal. Also, filtered indexes need `QUOTED_IDENTIFIER ON` and `ANSI_NULLS ON` in the session, and data modification fails with error 1934 if SET options differ, a classic problem for old clients and SQL Agent jobs using `sqlcmd` defaults. The usual use cases are soft-deleted rows (`WHERE IsDeleted = 0`), sparse optional columns (`WHERE Email IS NOT NULL` for unique-when-present), and queue tables (`WHERE Status = 'Pending'`).

```sql
CREATE UNIQUE INDEX UX_Customer_TaxId ON dbo.Customer (TaxId) WHERE TaxId IS NOT NULL;
```

That is the standard way to get "unique but nullable" semantics, because a plain unique index allows only one NULL.

### Columnstore internals and maintenance
```sql
SELECT OBJECT_NAME(object_id) AS tbl, state_desc, COUNT(*) AS rowgroups,
       SUM(total_rows) AS total_rows, SUM(deleted_rows) AS deleted_rows,
       AVG(total_rows) AS avg_rows
FROM sys.dm_db_column_store_row_group_physical_stats
GROUP BY object_id, state_desc;
```

```text
tbl        state_desc   rowgroups  total_rows  deleted_rows  avg_rows
FactSales  COMPRESSED   180        178900000   2100000       993888
FactSales  OPEN         1          51000       0             51000
FactSales  COMPRESSED   14         3200000     0             228571
```

Health signals: many compressed rowgroups far below 1,048,576 rows (caused by trim reasons such as memory pressure, dictionary pressure, or small bulk loads with parallel inserts creating several small groups), and a deleted-rows ratio above about 10 percent. `ALTER INDEX ... REORGANIZE` removes deleted rows and merges small groups online; `REBUILD` recompresses everything. Check the `trim_reason_desc` column to learn why groups are small. Rules of thumb: load in batches of at least 102,400 rows (ideally one million) per thread, avoid updating columnstore rows (an update is a delete plus an insert to the delta store), and partition the fact table by date so old partitions can be rebuilt or switched out cheaply. Segment elimination only works if the data are loaded in roughly sorted order on the filtered column; an `ORDER` hint in 2022+ lets a clustered columnstore be built ordered (`CREATE CLUSTERED COLUMNSTORE INDEX ... ORDER (OrderDate)`).

```mermaid
flowchart LR
    I["Insert or bulk load"] --> D{"102,400 rows or more per batch?"}
    D -- "yes" --> C["Compressed rowgroup directly"]
    D -- "no" --> DS["Delta store (rowstore)"]
    DS --> TM["Tuple mover closes at 1,048,576 rows"]
    TM --> C
    C --> DB["Deletes go to the delete bitmap"]
```

### Online, resumable and new index options
| Option | Meaning | Version |
|---|---|---|
| `ONLINE = ON` | Table stays readable and writable during build (Enterprise, Azure) | 2005 onward, Standard in Azure |
| `RESUMABLE = ON` | Pause and resume a build, survive failover or log-full | 2017 rebuild, 2019 create |
| `MAX_DURATION` | Pause automatically after N minutes | 2017 |
| `WAIT_AT_LOW_PRIORITY` | Online rebuild waits behind blockers instead of blocking the world at the final switch | 2014 |
| `SORT_IN_TEMPDB` | Sorts in tempdb to reduce log and file fragmentation | long standing |
| `DATA_COMPRESSION` | ROW or PAGE | 2016 SP1 all editions |

```sql
ALTER INDEX IX_Order_Customer_Date ON dbo.[Order]
REBUILD WITH (ONLINE = ON (WAIT_AT_LOW_PRIORITY (MAX_DURATION = 5 MINUTES, ABORT_AFTER_WAIT = SELF)),
              RESUMABLE = ON, MAX_DURATION = 120);
SELECT name, percent_complete, state_desc FROM sys.index_resumable_operations;
```

### Interview angles
- "Why not index every column?" Write amplification, memory, maintenance, and the optimizer can only use one seek per index per table access (index intersection exists but is rare and costly).
- "Clustered versus nonclustered, what does a nonclustered leaf contain?" Key columns, includes, and the clustered key or RID.
- "Query uses a seek but is slow, why?" Residual predicates, thousands of key lookups, parameter sniffing returning huge results, or blocking; read actual rows versus estimated.
- "Fragmentation at 90 percent, rebuild?" Check page count (under 1,000 pages ignore), storage type, read-ahead behaviour, and whether stats are fresh; rebuild updates stats with a full scan, reorganize does not.
- "Which index on a column with only 3 distinct values?" Alone it is poor, but a filtered index on the rare value, or a composite with the high-selectivity column, is useful.

## Key points
- Rowstore indexes are B+trees; seeks cost a handful of page reads regardless of table size.
- The clustered index is the table's data; keep its key narrow, unique and increasing.
- Nonclustered indexes carry the clustered key as a row locator and can INCLUDE extra columns.
- Covering indexes eliminate key lookups; too many lookups tip the optimizer to scans.
- Order key columns by equality predicates first, then range or sort columns.
- Filtered indexes are small and powerful for skewed subsets but need matching predicates.
- Columnstore indexes compress heavily and use batch mode, ideal for analytics.
- Indexes speed reads but slow writes; measure usage and remove dead weight.

## Quiz
Q: What does a key lookup indicate?
- [ ] The index is corrupt
- [x] The nonclustered index lacks some columns the query needs, so rows are fetched from the clustered index
- [ ] A hash join was chosen

Why: Lookups retrieve missing columns row by row; a covering index avoids them.

Q: For `WHERE CustomerId = @c AND OrderDate >= @d`, which key order is best?
- [ ] (OrderDate, CustomerId)
- [x] (CustomerId, OrderDate)
- [ ] Two separate single-column indexes always

Why: Equality columns come first, so the range on the second column can be seeked within each customer.

Q: Where do INCLUDE columns live in a nonclustered index?
- [ ] In every level of the tree
- [x] Only in the leaf level, unsorted
- [ ] In the clustered index

Why: Included columns widen only leaf rows, covering queries without bloating upper levels.

Q: Which workload suits a clustered columnstore index best?
- [ ] Frequent single-row primary key lookups
- [x] Large scans and aggregations over fact tables
- [ ] Tiny lookup tables

Why: Columnstore compresses data and uses segment elimination and batch mode for analytic scans.

Q: You need a column that is unique when present but can be NULL for many rows. What is the standard solution?
- [ ] A plain unique index
- [x] A unique filtered index with `WHERE col IS NOT NULL`
- [ ] A check constraint

Why: A plain unique index allows only one NULL, while a filtered unique index excludes NULL rows from the uniqueness check.

Q: An index on `(CustomerId, OrderDate, Status)` serves `WHERE CustomerId = 5 AND Status = 'Open'`. How is `Status` evaluated?
- [ ] As a seek predicate
- [x] As a residual predicate applied to every row found for that customer
- [ ] It cannot use the index at all

Why: A seek can only use contiguous leading key columns, so the skipped OrderDate column makes Status a residual filter.
