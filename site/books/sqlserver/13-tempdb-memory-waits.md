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

Built-in **system_health** captures deadlocks, severe errors, long waits and more by default. Good practice: filter with predicates early, use `event_file` for durable data, avoid collecting `sql_text` actions on very high-frequency events, and stop sessions when done.

## Common mistakes
- A single tempdb file or unequal files.
- Leaving max server memory at default on a shared box.
- Reading cumulative wait stats without baselining or excluding benign waits.
- Treating CXPACKET as the problem instead of a symptom.
- Using Profiler or Trace on production instead of Extended Events.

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
