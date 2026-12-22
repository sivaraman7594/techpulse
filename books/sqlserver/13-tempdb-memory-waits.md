<!-- part: Operations -->
# tempdb, Memory, Wait Statistics, DMVs and Extended Events
> Operating SQL Server well means understanding tempdb usage, memory distribution and, above all, what sessions are waiting on.

## tempdb
**tempdb** is a shared system database recreated at every startup. It holds:
- `#temp` tables, table variables and `##global` temp tables.
- Worktables, sorts, hash spills and spools.
- The **version store** for RCSI, SNAPSHOT, online index operations and triggers (unless ADR's persistent version store is used).
- Internal objects for cursors, DBCC, and large objects.

Because every database and session shares it, tempdb is a common bottleneck.

```mermaid
flowchart TD
    A["Session temp tables"] --> T["tempdb"]
    B["Sorts and hash spills"] --> T
    C["Version store (RCSI, SNAPSHOT)"] --> T
    D["Online index rebuild"] --> T
    T --> F1["Data file 1"]
    T --> F2["Data file 2"]
    T --> F3["Data file N"]
    T --> L["Log file"]
```

Configuration best practices:
- Several **equally sized data files** (start with the lesser of 8 or the logical CPU count; add more if allocation contention shows `PAGELATCH_UP/EX` waits on pages 2:1:1, 2:1:2 or 2:1:3). Equal size and equal autogrowth matter because proportional fill spreads allocations.
- Place on fast, low-latency storage (local NVMe is common, even on VMs, since tempdb is disposable).
- Pre-size to the realistic peak; avoid autogrowth during the workload.
- Modern versions (2016+) default to uniform extents and use trace-flag-free allocation behaviour; SQL Server 2022 adds **tempdb metadata and system page latch improvements** (concurrent PFS updates).
- 2019 offers **memory-optimized tempdb metadata** to reduce metadata contention for heavy temp table creation.
- Cap runaway usage with **tempdb resource governance** (2025) or Resource Governor workload groups with `GROUP_MAX_TEMPDB_DATA_MB`.

Investigate usage:
```sql
SELECT session_id,
       user_objects_alloc_page_count * 8 / 1024 AS user_mb,
       internal_objects_alloc_page_count * 8 / 1024 AS internal_mb
FROM sys.dm_db_session_space_usage
ORDER BY internal_mb + user_mb DESC;

SELECT SUM(version_store_reserved_page_count) * 8 / 1024 AS version_store_mb
FROM sys.dm_db_file_space_usage;
```
A long open transaction under RCSI is the classic reason the version store balloons.

**How it flows — why the version store balloons in tempdb**

```mermaid
flowchart LR
  A["Writers update rows<br/>under RCSI or SNAPSHOT"]:::input --> B["Old row copied to version store<br/>in tempdb, 14-byte tag on row"]:::data
  B --> C["Readers see committed version<br/>no shared locks"]:::output
  B --> D{"Oldest active transaction<br/>still needs these versions?"}:::logic
  D -->|no| E["Cleanup removes old versions<br/>space reused"]:::step
  D -->|yes, long open transaction| F["Versions cannot be removed<br/>store keeps growing"]:::warn
  F --> G["tempdb fills<br/>error 1105, stalled workload"]:::warn
  G --> H["Find oldest transaction<br/>dm_tran_active_snapshot_database_transactions, commit or kill"]:::step
  H --> E
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Old row versions are kept until the oldest open snapshot transaction no longer needs them, so one forgotten transaction can fill tempdb.

## Memory
SQL Server aggressively uses memory, by design. The main consumers are tracked by **memory clerks**.

| Consumer | Role |
|---|---|
| Buffer pool | Cached data and index pages (largest) |
| Plan cache | Compiled plans |
| Memory grants | Per-query workspace for sorts and hashes |
| Columnstore object pool | Columnstore segments |
| Lock manager, connection memory, CLR | Smaller overheads |

Key settings:
- **max server memory**: leave room for the OS, other processes and thread stacks. A starting point is total RAM minus roughly 10 percent, minus more on small machines or with other software; revisit with monitoring.
- **min server memory**: prevents shrinking under pressure.
- **Lock pages in memory** (on-premises Windows) prevents OS paging of the buffer pool when set carefully.
- **Large pages** and **NUMA** configuration matter on big servers.

Healthy indicators: **Page life expectancy** is only meaningful relative to buffer pool size and workload, not the old "300 seconds" rule. Better indicators are physical read rates, `PAGEIOLATCH` waits, and memory grant queues (`RESOURCE_SEMAPHORE`). `sys.dm_exec_query_memory_grants` shows grants and pending requests, and `sys.dm_os_memory_clerks` shows who holds what.

Resource Governor can cap CPU, memory grant percent and IO per workload group in Enterprise edition.

**How it flows — a query memory grant and RESOURCE_SEMAPHORE**

```mermaid
flowchart LR
  A["Query with Sort or Hash Join<br/>compiled plan"]:::input --> B["Grant requested<br/>from estimated rows and row size"]:::logic
  B --> C{"Free workspace memory?"}:::logic
  C -->|yes| D["Grant given<br/>query starts executing"]:::data
  C -->|no| E["Queue wait RESOURCE_SEMAPHORE<br/>visible in dm_exec_query_memory_grants"]:::warn
  E --> D
  D --> F{"Actual rows above estimate?"}:::logic
  F -->|yes| G["Spill to tempdb<br/>sort or hash goes to disk"]:::warn
  F -->|no| H["Finish in memory<br/>grant released"]:::output
  G --> H
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A query reserves workspace memory before it runs; if memory is short it queues, and if its estimate was too low it spills to tempdb while running.

## Wait statistics
Whenever a worker cannot proceed, it records a **wait type** and duration. Aggregated instance-wide in `sys.dm_os_wait_stats` (since startup or last clear) and per request in `sys.dm_exec_requests`. Query Store also stores per-query wait categories.

```sql
SELECT TOP (10) wait_type,
       wait_time_ms / 1000.0 AS wait_s,
       signal_wait_time_ms / 1000.0 AS signal_s,
       waiting_tasks_count
FROM sys.dm_os_wait_stats
WHERE wait_type NOT IN ('SLEEP_TASK','LAZYWRITER_SLEEP','XE_TIMER_EVENT','BROKER_TASK_STOP',
      'CHECKPOINT_QUEUE','REQUEST_FOR_DEADLOCK_SEARCH','SQLTRACE_INCREMENTAL_FLUSH_SLEEP',
      'DIRTY_PAGE_POLL','HADR_FILESTREAM_IOMGR_IOCOMPLETION','WAITFOR','XE_DISPATCHER_WAIT')
ORDER BY wait_time_ms DESC;
```

Take two snapshots over an interval and diff them, since cumulative numbers include idle history. Interpret by category:

| Wait | Meaning | Typical direction |
|---|---|---|
| CXPACKET / CXCONSUMER | Parallelism coordination | Often benign; check MAXDOP, cost threshold, skewed plans |
| SOS_SCHEDULER_YIELD | Quantum expired; CPU pressure when high with runnable queue | Tune queries; more CPU |
| PAGEIOLATCH_SH/EX | Reading pages from disk | Missing indexes, memory too small, slow storage |
| WRITELOG | Log flush latency | Faster log storage, batch commits |
| LCK_M_* | Lock waits | Blocking: transactions, indexes, RCSI |
| ASYNC_NETWORK_IO | Client not consuming results | App slow, huge result sets |
| RESOURCE_SEMAPHORE | Waiting for a memory grant | Bad estimates, too many big queries |
| PAGELATCH_* | In-memory page contention | tempdb allocation, last-page inserts |
| HADR_SYNC_COMMIT | Waiting for synchronous replica | Network or secondary latency |
| THREADPOOL | Out of worker threads | Blocking chains, too many connections |

```mermaid
flowchart TD
    A["Top wait types"] --> B{"Category"}
    B -- "I/O (PAGEIOLATCH, WRITELOG)" --> C["Check storage latency, indexes, memory"]
    B -- "Locks (LCK_M)" --> D["Find head blocker, shorten transactions"]
    B -- "CPU (SOS_SCHEDULER_YIELD)" --> E["Find top CPU queries via Query Store"]
    B -- "Memory (RESOURCE_SEMAPHORE)" --> F["Fix estimates and grants"]
```

Always connect waits to queries: use `sys.dm_exec_requests`, Query Store wait stats, or Extended Events.

## Dynamic management views
DMVs are the instrumentation backbone.

| DMV | Use |
|---|---|
| sys.dm_exec_requests / sessions / connections | Current activity |
| sys.dm_exec_query_stats | Cached query aggregates (CPU, reads, executions) |
| sys.dm_exec_sql_text / query_plan | Text and plan from handles |
| sys.dm_db_index_usage_stats / operational_stats | Index reads, writes, waits |
| sys.dm_io_virtual_file_stats | Per-file I/O latency |
| sys.dm_os_wait_stats / schedulers | Waits, CPU queues |
| sys.dm_tran_locks / active_transactions | Locks and open transactions |

Many reset on restart or when plans leave the cache, so Query Store is better for history. Tools such as `sp_WhoIsActive` and the First Responder Kit (`sp_Blitz`, `sp_BlitzCache`) wrap these DMVs and are widely used.

## Extended Events
**Extended Events (XE)** is the lightweight event tracing framework that replaced SQL Trace and Profiler. A session defines **events**, optional **actions** (add context such as sql_text), **predicates** (filters) and **targets** (event_file, ring_buffer, histogram).

```sql
CREATE EVENT SESSION SlowQueries ON SERVER
ADD EVENT sqlserver.sql_batch_completed (
    ACTION (sqlserver.sql_text, sqlserver.client_app_name, sqlserver.database_name)
    WHERE duration > 2000000)          -- microseconds
ADD TARGET package0.event_file (SET filename = N'SlowQueries.xel', max_file_size = 100)
WITH (MAX_DISPATCH_LATENCY = 5 SECONDS, STARTUP_STATE = OFF);

ALTER EVENT SESSION SlowQueries ON SERVER STATE = START;
```

**How it flows — an Extended Events session**

```mermaid
flowchart LR
  A["Engine raises event<br/>sql_batch_completed"]:::input --> B{"Predicate<br/>duration above 2 s?"}:::logic
  B -->|no| X["Event discarded early<br/>almost no cost"]:::step
  B -->|yes| C["Actions add context<br/>sql_text, client_app_name"]:::step
  C --> D["Event buffer<br/>dispatched every 5 s"]:::data
  D --> E["Target event_file<br/>SlowQueries.xel on disk"]:::data
  D --> F["Target ring_buffer<br/>in memory, lost on stop"]:::data
  E --> G["Read with sys.fn_xe_file_target_read_file<br/>find slow statements"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Events are filtered by the predicate first, enriched with actions, buffered and written to targets; filtering early is what keeps the session cheap.

Built-in **system_health** captures deadlocks, severe errors, long waits and more by default. Good practice: filter with predicates early, use `event_file` for durable data, avoid collecting `sql_text` actions on very high-frequency events, and stop sessions when done.

## Common mistakes
- A single tempdb file or unequal files.
- Leaving max server memory at default on a shared box.
- Reading cumulative wait stats without baselining or excluding benign waits.
- Treating CXPACKET as the problem instead of a symptom.
- Using Profiler or Trace on production instead of Extended Events.

## Going deeper

### Seeing who fills tempdb right now
The session-level DMV only shows completed allocations. For live tasks, join the task view, and separate user objects from internal ones (sorts, spills, hash).

```sql
SELECT s.session_id, s.login_name, s.program_name,
       (t.user_objects_alloc_page_count     - t.user_objects_dealloc_page_count)     * 8 / 1024 AS user_mb,
       (t.internal_objects_alloc_page_count - t.internal_objects_dealloc_page_count) * 8 / 1024 AS internal_mb
FROM sys.dm_db_task_space_usage AS t
JOIN sys.dm_exec_sessions AS s ON s.session_id = t.session_id
WHERE t.session_id > 50
ORDER BY internal_mb + user_mb DESC;
```

```text
session_id  login_name  program_name        user_mb  internal_mb
61          etl_svc     SSIS                 0        18432
74          app_user    .Net SqlClient       212      0
```

A large `internal_mb` for one session is almost always a spill (sort or hash with an underestimated grant) or a huge worktable. A large `user_mb` means `#temp` tables or table variables that were never dropped, typically in a long-lived connection from a pool.

To find what is holding the version store open, look for the oldest active snapshot transaction:

```sql
SELECT TOP (5) s.session_id, s.login_name, t.elapsed_time_seconds, t.transaction_sequence_num
FROM sys.dm_tran_active_snapshot_database_transactions AS t
JOIN sys.dm_exec_sessions AS s ON s.session_id = t.session_id
ORDER BY t.elapsed_time_seconds DESC;
```

The version cleaner cannot remove any version newer than the oldest of these, so one forgotten transaction pins everything produced after it. With Accelerated Database Recovery (default in Azure SQL, opt-in in 2019+) versions live in the persistent version store inside the user database, so tempdb is spared but the user database data file grows instead.

### Allocation contention in practice
Allocation bitmaps live on fixed pages: PFS is page 1, GAM page 2, SGAM page 3, then every 8,088 pages for PFS. Check for contention live:

```sql
SELECT session_id, wait_type, wait_duration_ms, resource_description
FROM sys.dm_os_waiting_tasks
WHERE wait_type LIKE 'PAGELATCH%' AND resource_description LIKE '2:%';
```

```text
session_id  wait_type    wait_duration_ms  resource_description
88          PAGELATCH_UP 3                 2:3:1
91          PAGELATCH_EX 1                 2:1:3
```

The `database:file:page` triplet tells you the culprit. Page 1 of any file is PFS, page 2 is GAM, page 3 is SGAM. If many sessions wait on `2:x:1`, add files (PFS is per file, so more files spread it). If waits are on sys tables (pages in object ids like sysschobjs), you are in metadata contention, which is what memory-optimized tempdb metadata (2019, `ALTER SERVER CONFIGURATION SET MEMORY_OPTIMIZED TEMPDB_METADATA = ON`, restart required) addresses. Rule of thumb: if sustained PAGELATCH waits exceed a few percent of total wait time on a system creating thousands of temp tables per second, it is worth testing. Known limitation: with this option, a single transaction cannot touch memory-optimized tables in another database and tempdb metadata at once in some cross-database cases, and columnstore indexes on temp tables were unsupported initially.

### Temp table versus table variable, in numbers
Both live in tempdb. The important difference is statistics: a `#temp` table has real column statistics and triggers recompiles at thresholds; a table variable has no column statistics (cardinality guessed as 1 row before 2019, a fixed guess since). **Table variable deferred compilation** (compat level 150, 2019+) uses the actual row count at first compile, which fixes many underestimates but still gives no histogram.

```sql
DECLARE @ids TABLE (id int PRIMARY KEY);
INSERT @ids SELECT TOP (50000) object_id FROM sys.all_columns;

SELECT COUNT(*) FROM @ids i JOIN sys.all_columns c ON c.object_id = i.id;
-- Compat 140: estimated rows 1, nested loops, ~2 s
-- Compat 150: estimated rows 50000, hash join, ~80 ms
```

Rule of thumb: table variables below roughly 100 rows are fine; above that, prefer `#temp` with an index, especially if joined to large tables. Temp tables created inside a stored procedure can be cached and reused between executions (cheap), but adding a named constraint or running DDL after creation defeats the caching.

### Memory internals and a grant investigation
Check which clerks use the most memory, and whether the system is waiting for grants:

```sql
SELECT TOP (8) type, SUM(pages_kb) / 1024 AS mb
FROM sys.dm_os_memory_clerks
GROUP BY type ORDER BY mb DESC;
```

```text
type                          mb
MEMORYCLERK_SQLBUFFERPOOL     96214
CACHESTORE_SQLCP              3120
MEMORYCLERK_SQLQERESERVATIONS 1804
USERSTORE_TOKENPERM           412
```

A bloated `CACHESTORE_SQLCP` (several GB of single-use ad hoc plans) is the signature of unparameterised dynamic SQL; enable **optimize for ad hoc workloads** (stores a stub on first execution) or fix the app. A large `USERSTORE_TOKENPERM` is the security-cache bloat bug family, sometimes cleared by `DBCC FREESYSTEMCACHE('TokenAndPermUserStore')`.

For grants:

```sql
SELECT session_id, requested_memory_kb / 1024 AS req_mb, granted_memory_kb / 1024 AS granted_mb,
       used_memory_kb / 1024 AS used_mb, ideal_memory_kb / 1024 AS ideal_mb, wait_time_ms
FROM sys.dm_exec_query_memory_grants
ORDER BY requested_memory_kb DESC;
```

If `granted_mb` is NULL/0 and `wait_time_ms` grows, you are in a RESOURCE_SEMAPHORE queue. A big gap between `granted_mb` and `used_mb` means an over-grant (wasted memory); a spill means an under-grant. Since 2017 **adaptive memory grant feedback** (batch mode) and in 2019 row mode adjusts grants between executions; 2022 adds percentile and persistence through Query Store. By default a single query can take at most 25 percent of the workspace memory (Resource Governor `REQUEST_MAX_MEMORY_GRANT_PERCENT`), so four big queries can starve everything else.

### Reading waits like a senior
Cumulative numbers mislead, so snapshot deltas are the baseline technique:

```sql
SELECT wait_type, waiting_tasks_count, wait_time_ms, signal_wait_time_ms
INTO #w1 FROM sys.dm_os_wait_stats;
WAITFOR DELAY '00:01:00';

SELECT TOP (5) w2.wait_type,
       (w2.wait_time_ms - w1.wait_time_ms) / 1000.0 AS delta_s,
       (w2.signal_wait_time_ms - w1.signal_wait_time_ms) * 100.0
         / NULLIF(w2.wait_time_ms - w1.wait_time_ms, 0) AS signal_pct
FROM sys.dm_os_wait_stats w2 JOIN #w1 w1 ON w1.wait_type = w2.wait_type
ORDER BY delta_s DESC;
```

Signal wait is time spent in the runnable queue after the resource became available. Overall signal wait above about 20 to 25 percent of total waits suggests CPU pressure even if SOS_SCHEDULER_YIELD does not top the list. Other rules of thumb: average `WRITELOG` above 2 to 5 ms and data file read latency above 10 to 20 ms (OLTP) deserve attention; `sys.dm_io_virtual_file_stats` gives `io_stall_read_ms / num_of_reads` for this. On Azure SQL Database use `sys.dm_db_wait_stats` (database scope) since the instance view is not exposed.

```mermaid
sequenceDiagram
    participant W as Worker
    participant S as Scheduler
    participant R as Resource
    W->>S: RUNNING on CPU
    W->>R: Needs page or lock
    R-->>W: Not available
    W->>S: SUSPENDED (resource wait)
    R->>S: Resource ready
    S->>S: RUNNABLE queue (signal wait)
    S->>W: RUNNING again
```

### Extended Events: deadlock and spill examples
Read recent deadlocks from system_health without enabling anything:

```sql
SELECT CAST(event_data AS xml).query('(event/data/value/deadlock)[1]') AS deadlock_graph,
       CAST(event_data AS xml).value('(event/@timestamp)[1]', 'datetime2') AS utc_time
FROM sys.fn_xe_file_target_read_file(N'system_health*.xel', NULL, NULL, NULL)
WHERE object_name = 'xml_deadlock_report';
```

A targeted session for spills, a frequent hidden cause of tempdb growth:

```sql
CREATE EVENT SESSION Spills ON SERVER
ADD EVENT sqlserver.sort_warning (ACTION (sqlserver.sql_text, sqlserver.query_hash)),
ADD EVENT sqlserver.hash_warning (ACTION (sqlserver.sql_text, sqlserver.query_hash))
ADD TARGET package0.event_file (SET filename = N'Spills.xel');
```

Gotchas: `ring_buffer` targets truncate XML at about 4 MB when displayed in SSMS, so large captures silently look empty; `event_file` rollover keeps only `max_rollover_files`; `sql_text` actions on events firing thousands of times per second can cost several percent CPU. Event sessions start `ON SERVER` for the instance, whereas Azure SQL Database uses `ON DATABASE` with blob storage targets.

### Version notes
- 2019: memory-optimized tempdb metadata, table variable deferred compilation, `sys.dm_db_page_info` to decode a latch page.
- 2022: improved PFS/GAM concurrency and system page latch handling, persisted memory grant feedback.
- 2025: tempdb space resource governance (cap per workload group), with the limit raising an error 1138 style abort for the offender instead of filling the disk.
- Azure SQL: tempdb size scales with the service tier or vCore count and cannot be reconfigured; focus on query behaviour instead.

### Interview angles
- "The server is slow, what do you do first?" Answer: waits delta plus per-file latency plus current requests, then map to queries; do not start with perfmon counters or restarting.
- "Why not just set max server memory to 100 percent?" The OS, thread stacks, CLR and linked-server drivers live outside the buffer pool; paging of the OS causes a worse stall than a smaller cache.
- "Is PAGELATCH the same as PAGEIOLATCH?" No: PAGELATCH is contention on an in-memory page; PAGEIOLATCH waits for disk.

## Key points
- tempdb serves temp objects, spills and version store; use several equal-sized files on fast storage.
- Set max server memory deliberately; SQL Server will use what it is given.
- Waits show where time goes; diff snapshots and exclude idle waits.
- Match wait categories to causes: I/O, lock, CPU, memory grant, latch, log.
- A long transaction under row versioning can bloat the version store.
- DMVs expose live state; Query Store provides history.
- Extended Events is the supported lightweight tracing mechanism; system_health already records deadlocks.
- Use predicates and event_file targets to keep XE overhead low.

## Quiz
Q: What is the recommended tempdb data file layout?
- [ ] One large file
- [x] Several equally sized files, starting with up to 8, on fast storage
- [ ] Files of different sizes

Why: Equal files spread allocation via proportional fill and reduce allocation latch contention.

Q: A high PAGEIOLATCH_SH wait most likely indicates what?
- [ ] Lock blocking
- [x] Sessions waiting for data pages to be read from disk
- [ ] Network slowness

Why: These waits occur while a page is read into the buffer pool.

Q: Which feature replaced SQL Profiler for modern tracing?
- [ ] DBCC TRACEON
- [x] Extended Events
- [ ] sp_who

Why: Extended Events is lighter, more flexible and the supported approach.

Q: Why take two snapshots of sys.dm_os_wait_stats?
- [ ] To clear the cache
- [x] Values are cumulative since startup, so the difference shows the waits in your interval
- [ ] To compare plans

Why: The totals include idle history, so deltas reveal current behaviour.

Q: Waits on resource 2:1:3 with PAGELATCH_UP indicate what?
- [ ] Slow disk reads in a user database
- [x] Allocation bitmap (SGAM) contention in tempdb, often relieved by more equal data files
- [ ] Lock blocking on a user table

Why: The triplet is database 2 (tempdb), file 1, page 3, which is the SGAM page.

Q: A single memory-hungry query can by default consume at most what share of workspace memory?
- [ ] 100 percent
- [x] About 25 percent, per the default Resource Governor grant cap
- [ ] 1 percent

Why: REQUEST_MAX_MEMORY_GRANT_PERCENT defaults to 25, so a few large queries can queue others on RESOURCE_SEMAPHORE.
