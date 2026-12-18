# SQL Server interview questions

### How does SQL Server store data in pages and extents?
<!-- level: basic; kind: concept; ref: https://learn.microsoft.com/sql/relational-databases/pages-and-extents-architecture-guide -->
The fundamental unit of storage is the 8 KB page. A page has a 96-byte header and the rest holds rows, with a row-offset array at the end. Eight contiguous pages form a 64 KB extent, the unit of space allocation. Extents are either uniform (owned by one object) or mixed; since SQL Server 2016 user databases use uniform extents by default for new allocations.

Page types include data, index, text/image (LOB), and allocation maps (GAM, SGAM, PFS, IAM) that track free space and ownership. Rows must fit in one page for in-row data (about 8,060 bytes), with variable-length columns overflowing to row-overflow or LOB pages.

```sql
SELECT index_type_desc, page_count, avg_page_space_used_in_percent
FROM sys.dm_db_index_physical_stats(DB_ID(), OBJECT_ID('dbo.Orders'), NULL, NULL, 'SAMPLED');
```

I/O, buffer pool caching and locking all work at or near page granularity, which is why row width affects performance.

- Pitfall: very wide rows reduce rows per page, increasing reads.
- Interview tip: connect page density to fill factor and page splits.

### What is the difference between clustered and nonclustered indexes?
<!-- level: basic; kind: concept; ref: https://learn.microsoft.com/sql/relational-databases/indexes/clustered-and-nonclustered-indexes-described -->
A clustered index defines the physical order of the table: its leaf level is the data itself, so a table has at most one. A nonclustered index is a separate B-tree whose leaf rows hold the index key columns plus a row locator, which is the clustering key if the table is clustered or a RID if it is a heap.

A seek on a nonclustered index that lacks needed columns performs key lookups into the clustered index, which becomes costly for many rows. Because the clustering key is copied into every nonclustered index, it should be narrow, unique, static and ideally increasing, such as an `int` or `bigint` identity.

```sql
CREATE CLUSTERED INDEX CIX_Orders ON dbo.Orders (OrderId);
CREATE NONCLUSTERED INDEX IX_Orders_Customer ON dbo.Orders (CustomerId);
```

- Pitfall: a wide or random GUID clustering key bloats all indexes and causes page splits.
- Interview tip: explain heaps and when they are acceptable (staging tables).

### What are covering and filtered indexes, and when do you use them?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/sql/relational-databases/indexes/create-indexes-with-included-columns -->
A covering index contains every column a query needs, so the optimiser can answer it from the index alone without key lookups. Put the search and sort columns in the key and add other selected columns with `INCLUDE`; included columns live only at the leaf level, so they do not widen the tree or affect ordering.

A filtered index has a `WHERE` predicate and indexes only a subset of rows, making it smaller, cheaper to maintain and with more accurate statistics.

```sql
CREATE INDEX IX_Orders_Open
ON dbo.Orders (CustomerId, OrderDate) INCLUDE (Total)
WHERE Status = 'Open';
```

Use them for hot queries, soft-delete flags, and sparse columns. The query predicate must be compatible with the filter, and parameterised queries may fail to use a filtered index.

- Pitfall: every index slows writes and consumes storage; do not cover everything.
- Interview tip: mention checking missing-index suggestions critically rather than applying them blindly.

### How do you read an execution plan to find a performance problem?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/sql/relational-databases/performance/execution-plans -->
Start with the actual plan, not the estimated one, because it records real row counts. Read right to left, top to bottom. Compare estimated versus actual rows on each operator; large gaps signal stale statistics, skewed data or a poor cardinality estimate. Look at operator cost percentages only as hints, since they are estimates.

Warning signs: scans on large tables where a seek is expected, key lookups executed thousands of times, sorts or hash joins with spill warnings to tempdb, implicit conversion warnings, thick arrows between operators, and parallelism skew.

```sql
SET STATISTICS IO, TIME ON;
-- or capture the actual plan in SSMS: Ctrl+M
```

Check `Actual Executions`, memory grant and wait information in the root node properties. Then test a fix and compare logical reads and duration.

- Pitfall: judging by percent cost can mislead; a cheap-looking operator may run a million times.
- Interview tip: always mention estimate versus actual rows first.

### What are statistics and why do they matter to the optimiser?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/sql/relational-databases/statistics/statistics -->
Statistics describe the distribution of values in a column or index: a histogram with up to 200 steps, density information and row counts. The cardinality estimator uses them to estimate rows per operator, which drives the choice of join type, join order, seek versus scan and memory grants. Bad estimates produce bad plans.

Statistics are created automatically on indexes and, with `AUTO_CREATE_STATISTICS`, on predicate columns. They update automatically after a threshold of modifications, which on large tables (SQL Server 2016+, compatibility 130+) uses a dynamic, lower threshold. Updates can be synchronous or asynchronous.

```sql
UPDATE STATISTICS dbo.Orders IX_Orders_Customer WITH FULLSCAN;
DBCC SHOW_STATISTICS ('dbo.Orders', 'IX_Orders_Customer');
```

Sampling may miss skew, so use full scans or filtered statistics for problem columns.

- Pitfall: the ascending-key problem, where new values lie beyond the histogram, causes tiny estimates.
- Interview tip: updating statistics often fixes what people wrongly blame on fragmentation.

### What is parameter sniffing and how do you deal with it?
<!-- level: advanced; kind: concept; ref: https://learn.microsoft.com/sql/relational-databases/performance/parameter-sensitive-plan-optimization -->
When a parameterised query or procedure is first compiled, SQL Server uses the actual parameter values to estimate cardinality and caches the resulting plan. That is usually beneficial, but when data is skewed, a plan built for a rare value can perform terribly for a common one, or the reverse.

Diagnose by comparing compiled and runtime parameter values in the plan and finding multiple plans in Query Store. Mitigations, from least to most invasive: update statistics; `OPTION (RECOMPILE)` for infrequent or highly variable queries; `OPTIMIZE FOR` a typical value or `UNKNOWN`; split into separate procedures or branches for known skew; force a good plan in Query Store.

```sql
SELECT * FROM dbo.Orders WHERE CustomerId = @c OPTION (RECOMPILE);
```

SQL Server 2022 adds Parameter Sensitive Plan optimisation (compatibility 160), which can cache multiple plan variants for one query.

- Pitfall: clearing the plan cache "fixes" it temporarily but hides the cause.
- Interview tip: say that sniffing is a feature, not a bug.

### What are the transaction isolation levels, including RCSI and snapshot?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/sql/t-sql/statements/set-transaction-isolation-level-transact-sql -->
The ANSI levels are read uncommitted, read committed, repeatable read and serializable, with increasing protection from dirty reads, non-repeatable reads and phantoms but more locking. SQL Server's default, read committed, uses shared locks released after each read, so readers block writers and vice versa.

Two row-versioning options reduce blocking by keeping prior row versions in tempdb (or the persistent version store with Accelerated Database Recovery). READ_COMMITTED_SNAPSHOT (RCSI) is a database setting that makes the default level read the last committed version at statement start, with no code changes. SNAPSHOT isolation is opt-in per transaction and gives a consistent view as of transaction start, with update conflict detection (error 3960).

```sql
ALTER DATABASE Shop SET READ_COMMITTED_SNAPSHOT ON;
ALTER DATABASE Shop SET ALLOW_SNAPSHOT_ISOLATION ON;
```

- Pitfall: RCSI changes semantics; code relying on blocking for correctness can break.
- Interview tip: mention version store growth from long-running transactions.

### How does locking work, and how do deadlocks occur?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/sql/relational-databases/sql-server-deadlocks-guide -->
SQL Server locks resources at row, page or table level using modes such as shared (S), exclusive (X), update (U) and intent locks. Compatibility rules decide whether a request waits. The engine may escalate many fine-grained locks to a table lock, typically around 5,000 locks on a statement.

A deadlock happens when two sessions each hold a lock the other needs, forming a cycle. The lock monitor detects it, picks the cheaper-to-roll-back victim and raises error 1205. Common causes are inconsistent access order, long transactions, missing indexes causing scans that lock more, and read-then-update patterns taking S then X locks.

```sql
BEGIN TRAN;
SELECT * FROM dbo.Acct WITH (UPDLOCK, HOLDLOCK) WHERE Id = @id;
UPDATE dbo.Acct SET Bal = Bal - @amt WHERE Id = @id;
COMMIT;
```

Capture graphs from the `system_health` Extended Events session.

- Pitfall: retrying without fixing ordering only masks the issue.
- Interview tip: always mention a retry loop for 1205 as defence in depth.

### How do the transaction log and recovery models work?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/sql/relational-databases/backup-restore/recovery-models-sql-server -->
SQL Server uses write-ahead logging: changes are recorded in the transaction log and hardened to disk before the commit is acknowledged; data pages are written later by checkpoint or lazy writer. On restart, recovery runs analysis, redo and undo to restore consistency.

The recovery model controls log truncation. In SIMPLE, the log is truncated automatically at checkpoints, with no point-in-time recovery. In FULL, the log is retained until a log backup occurs, enabling point-in-time restore. BULK_LOGGED minimally logs certain bulk operations.

```sql
BACKUP LOG Shop TO DISK = N'\\backup\Shop_log.trn';
SELECT name, log_reuse_wait_desc FROM sys.databases;
```

A database in FULL without log backups will grow until the disk fills. The log is divided into virtual log files; excessive tiny growths create many VLFs and slow recovery.

- Pitfall: shrinking the log repeatedly causes fragmentation and regrowth stalls.
- Interview tip: quote `log_reuse_wait_desc` as the first diagnostic.

### What is tempdb used for, and what are common tempdb problems?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/sql/relational-databases/databases/tempdb-database -->
tempdb is a shared system database recreated at each restart. It holds temp tables and table variables, worktables for sorts, hashes and spills, version store data for snapshot isolation and RCSI, online index rebuild sort space, and internal objects for cursors and triggers.

Problems include allocation contention (PAGELATCH waits on PFS, GAM and SGAM pages), space exhaustion from runaway queries or long version-store retention, and I/O latency. Best practice is multiple equally sized data files, up to eight or the number of cores, with the same autogrowth; SQL Server 2016+ setup does this and enables uniform extent allocation by default. Memory-optimised tempdb metadata (2019+) removes metadata contention.

```sql
SELECT SUM(user_object_reserved_page_count)*8/1024 AS user_mb
FROM tempdb.sys.dm_db_file_space_usage;
```

- Pitfall: placing tempdb on slow storage affects the entire instance.
- Interview tip: spills in plans are a signal to fix estimates, not just add tempdb space.

### What is Query Store and how does it help with regressions?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/sql/relational-databases/performance/monitoring-performance-by-using-the-query-store -->
Query Store is a per-database flight recorder that persists query text, plans and runtime statistics (duration, reads, CPU, executions) in intervals, surviving restarts and failovers. It is on by default for new databases from SQL Server 2022. You can see regressed queries, compare plans for the same query and see which plan was used when.

If a newer plan is worse, you can force the previous plan with `sp_query_store_force_plan` without changing code. Automatic plan correction (a feature of automatic tuning) can detect regressions and revert them. SQL Server 2022 adds Query Store hints to apply options such as `RECOMPILE` or `MAXDOP` without editing the query, and Query Store on readable secondaries.

```sql
EXEC sp_query_store_force_plan @query_id = 42, @plan_id = 17;
```

- Pitfall: poor capture settings or small storage cause read-only mode.
- Interview tip: forced plans can fail after schema changes, so monitor force failures.

### When and how would you partition a table?
<!-- level: advanced; kind: concept; ref: https://learn.microsoft.com/sql/relational-databases/partitions/partitioned-tables-and-indexes -->
Partitioning splits a table or index horizontally by a column's value range using a partition function and scheme that maps ranges to filegroups. Its main benefits are manageability: switching partitions in and out is a metadata operation for loading and archiving, and maintenance can target single partitions. It can also enable partition elimination for queries filtering on the partition key.

```sql
CREATE PARTITION FUNCTION pf_month (date)
AS RANGE RIGHT FOR VALUES ('2026-01-01','2026-02-01');
CREATE PARTITION SCHEME ps_month AS PARTITION pf_month ALL TO ([PRIMARY]);
```

Choose a key that is used in predicates and aligns with the retention window, typically a date. Indexes should be aligned, and the partitioning column must be part of unique keys. Plan to add boundaries ahead of time with `SPLIT`, and use sliding-window patterns.

- Pitfall: partitioning is not a general query speed-up and can slow queries that do not filter on the key.
- Interview tip: lead with manageability, not performance.

### What is an Always On availability group and how does failover work?
<!-- level: advanced; kind: concept; ref: https://learn.microsoft.com/sql/database-engine/availability-groups/windows/overview-of-always-on-availability-groups-sql-server -->
An availability group (AG) replicates a set of databases from a primary replica to up to eight secondary replicas by shipping log records. Each replica uses synchronous commit (the primary waits for the secondary to harden log, enabling zero data loss and automatic failover) or asynchronous commit (lower latency, possible data loss, manual forced failover). Clients connect through an AG listener, which routes to the current primary and can send read-intent connections to readable secondaries.

Automatic failover needs synchronous replicas that are synchronised, a cluster manager (WSFC or Pacemaker on Linux) and quorum. Secondaries can offload reads and backups, but queries there use snapshot isolation and incur version store overhead.

```sql
SELECT database_name, synchronization_state_desc, log_send_queue_size
FROM sys.dm_hadr_database_replica_states s
JOIN sys.availability_databases_cluster d ON d.group_database_id = s.group_database_id;
```

- Pitfall: AGs replicate databases, not logins, jobs or linked servers; those need syncing.
- Interview tip: contrast with failover cluster instances, which share storage.

### What are columnstore indexes and when are they appropriate?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/sql/relational-databases/indexes/columnstore-indexes-overview -->
Columnstore indexes store data by column in compressed segments, grouped into rowgroups of up to about one million rows. They give high compression (often 5-10x) and enable batch-mode processing and segment elimination, making large scans and aggregations dramatically faster. They are ideal for data warehouses, fact tables and analytical reporting.

A clustered columnstore (CCI) is the table's primary storage; a nonclustered columnstore can sit on a rowstore table for real-time operational analytics. Inserts land in a delta rowstore and are compressed by the tuple mover once a rowgroup is full; bulk loads of 102,400 rows or more go straight to compressed rowgroups.

```sql
CREATE CLUSTERED COLUMNSTORE INDEX CCI_FactSales ON dbo.FactSales;
```

- Pitfall: singleton lookups and frequent small updates perform poorly and leave deleted rows to be cleaned up by reorganising.
- Interview tip: mention trimmed rowgroups from small batches as a common quality issue.

### How do you secure a SQL Server instance and its data?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/sql/relational-databases/security/securing-sql-server -->
Layer defences. At the network level, restrict access with firewalls, avoid public exposure and require encrypted connections (TLS with a trusted certificate, `Encrypt=strict` in modern drivers). For authentication prefer Windows or Microsoft Entra authentication over SQL logins, and disable or rename `sa`. For authorisation use least privilege: roles and schema-level grants, avoid `db_owner`, and use contained users where suitable.

Protect data with Transparent Data Encryption for files and backups, Always Encrypted for client-side column protection, Dynamic Data Masking for casual exposure, and Row-Level Security for tenant filters. Use parameterised queries to prevent injection. Enable auditing to log access and changes.

```sql
CREATE ROLE reporting_reader;
GRANT SELECT ON SCHEMA::reporting TO reporting_reader;
ALTER ROLE reporting_reader ADD MEMBER [CORP\analysts];
```

- Pitfall: Dynamic Data Masking is not a security boundary; users can infer values.
- Interview tip: separate encryption at rest, in transit and in use.

### What causes page splits and fragmentation, and what does fill factor do?
<!-- level: intermediate; kind: concept; ref: https://learn.microsoft.com/sql/relational-databases/indexes/reorganize-and-rebuild-indexes -->
A page split occurs when a row must be inserted or grown on a full index page. SQL Server allocates a new page, moves roughly half the rows and logs the operation. Random insert keys (such as `NEWID()`), updates that widen variable-length columns, and mid-index inserts cause splits. Logical fragmentation means pages are out of order; internal fragmentation means pages are partly empty.

Fill factor leaves free space on leaf pages during a rebuild (for example 90 percent) to absorb inserts, trading space and read cost for fewer splits. Reorganise (online, lightweight) or rebuild (recreates the index, can be online or resumable in editions that support it) can reduce fragmentation.

```sql
ALTER INDEX IX_Orders_Customer ON dbo.Orders REBUILD WITH (FILLFACTOR = 90, ONLINE = ON);
```

On SSD or cached storage, logical fragmentation affects performance far less than commonly believed.

- Pitfall: rebuilding nightly for every index wastes log and I/O.
- Interview tip: page density matters more than the fragmentation percentage.

### What is the difference between temp tables, table variables and CTEs?
<!-- level: basic; kind: concept; ref: https://learn.microsoft.com/sql/t-sql/queries/with-common-table-expression-transact-sql -->
A temp table (`#t`) is a real table in tempdb with statistics, indexes and transactional behaviour, scoped to the session. A table variable (`@t`) is also stored in tempdb but has no column statistics, only a fixed row-count estimate unless deferred compilation (compatibility 150+) applies, and it is not affected by transaction rollback. A CTE is just a named subquery; it is not materialised, and each reference is expanded into the query, so referencing it twice can execute it twice.

Use temp tables for large intermediate results you will reuse or index. Use table variables for small, simple row sets. Use CTEs for readability and recursion.

```sql
WITH recent AS (SELECT * FROM dbo.Orders WHERE OrderDate > DATEADD(day,-7,GETDATE()))
SELECT CustomerId, COUNT(*) FROM recent GROUP BY CustomerId;
```

- Pitfall: treating a CTE as a performance optimisation or a cache is a misunderstanding.
- Interview tip: poor estimates with table variables are a classic plan-quality explanation.
