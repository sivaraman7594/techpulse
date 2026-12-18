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
