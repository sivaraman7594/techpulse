<!-- part: Query reference & cookbook -->
# DBA Script Library: Ready-to-Run Diagnostic and Maintenance Scripts

> A shelf of tested diagnostic queries for performance, blocking, waits, indexes, storage, backups, Query Store, security and Agent jobs, with notes on how to read each result.

Run these on a development copy first. Unless noted they need `VIEW SERVER STATE` (SQL Server 2019 and earlier) or `VIEW SERVER PERFORMANCE STATE` **[2022]**, plus `VIEW DATABASE STATE` / `VIEW DATABASE PERFORMANCE STATE` **[2022]** for database-scoped DMVs. In Azure SQL Database the server-scoped DMVs are scoped to the current database, `msdb` and SQL Agent do not exist (use Elastic Jobs), and backups are automatic. Counters in most DMVs reset when the instance restarts, so look at `sqlserver_start_time` before drawing conclusions:

```sql
SELECT sqlserver_start_time, DATEDIFF(HOUR, sqlserver_start_time, SYSDATETIME()) AS UptimeHours FROM sys.dm_os_sys_info;
```

```mermaid
flowchart TD
    A["Complaint: it is slow"] --> B["Running requests now"]
    B --> C{"Blocked?"}
    C -->|"yes"| D["Blocking chain, find head blocker"]
    C -->|"no"| E["Top waits"]
    E --> F{"Dominant wait"}
    F -->|"PAGEIOLATCH, WRITELOG"| G["File stats, log, storage"]
    F -->|"CXPACKET, SOS_SCHEDULER_YIELD"| H["Top queries by CPU"]
    F -->|"RESOURCE_SEMAPHORE"| I["Memory grants, missing indexes"]
    H --> J["Query Store regressions, force plan"]
```

## 1. Top queries by CPU, reads and duration

```sql
SELECT TOP (20)
       DB_NAME(CAST(pa.value AS int))                         AS DatabaseName,
       qs.execution_count,
       qs.total_worker_time  / 1000                           AS TotalCpuMs,
       qs.total_worker_time  / qs.execution_count / 1000.0    AS AvgCpuMs,
       qs.total_logical_reads                                 AS TotalReads,
       qs.total_logical_reads / qs.execution_count            AS AvgReads,
       qs.total_elapsed_time / qs.execution_count / 1000.0    AS AvgDurationMs,
       qs.last_execution_time,
       SUBSTRING(st.text, qs.statement_start_offset / 2 + 1,
                 (CASE qs.statement_end_offset WHEN -1 THEN DATALENGTH(st.text)
                  ELSE qs.statement_end_offset END - qs.statement_start_offset) / 2 + 1) AS StatementText,
       qp.query_plan
FROM   sys.dm_exec_query_stats qs
CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle)  st
CROSS APPLY sys.dm_exec_query_plan(qs.plan_handle) qp
OUTER APPLY (SELECT value FROM sys.dm_exec_plan_attributes(qs.plan_handle) WHERE attribute = 'dbid') pa
ORDER BY qs.total_worker_time DESC;           -- swap for total_logical_reads, total_elapsed_time, execution_count
```

| DatabaseName | execution_count | TotalCpuMs | AvgCpuMs | AvgReads | StatementText |
|---|---|---|---|---|---|
| SalesDemo | 48,210 | 912,330 | 18.9 | 4,120 | SELECT ... FROM Sales.Orders WHERE CustomerId = @p |

How to read it: sort by **total** to find what costs the instance most, by **average** to find the single slow query, by `execution_count` to find chatty code. Plans leave the cache on memory pressure, recompiles and restarts, so this view is incomplete; Query Store (section 13) is durable. Group by `query_hash` to combine statements that differ only in literals:

```sql
SELECT TOP (10) qs.query_hash, SUM(qs.execution_count) AS Execs, SUM(qs.total_worker_time) / 1000 AS TotalCpuMs,
       MIN(SUBSTRING(st.text, 1, 200)) AS SampleText
FROM   sys.dm_exec_query_stats qs CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) st
GROUP BY qs.query_hash ORDER BY SUM(qs.total_worker_time) DESC;
```

## 2. Currently running requests

```sql
SELECT r.session_id, s.login_name, s.host_name, s.program_name, DB_NAME(r.database_id) AS DatabaseName,
       r.status, r.command, r.wait_type, r.wait_time AS WaitMs, r.blocking_session_id,
       r.cpu_time AS CpuMs, r.total_elapsed_time AS ElapsedMs, r.logical_reads, r.writes,
       r.granted_query_memory * 8 / 1024 AS GrantedMemMB, r.percent_complete,
       SUBSTRING(t.text, r.statement_start_offset / 2 + 1,
                 (CASE r.statement_end_offset WHEN -1 THEN DATALENGTH(t.text)
                  ELSE r.statement_end_offset END - r.statement_start_offset) / 2 + 1) AS CurrentStatement,
       OBJECT_NAME(t.objectid, t.dbid) AS ProcName
FROM   sys.dm_exec_requests r
JOIN   sys.dm_exec_sessions s ON s.session_id = r.session_id
CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) t
WHERE  s.is_user_process = 1 AND r.session_id <> @@SPID
ORDER BY r.total_elapsed_time DESC;
```

Look at `status`: `running` is on CPU, `runnable` waits for a CPU (many runnable means CPU pressure), `suspended` waits for a resource named in `wait_type`. `percent_complete` is populated only for backups, restores, rollbacks, index rebuilds and DBCC. To see sessions with open transactions that are idle (the usual cause of long blocking):

```sql
SELECT s.session_id, s.login_name, s.host_name, s.program_name, s.last_request_end_time, st.open_transaction_count,
       DATEDIFF(MINUTE, at.transaction_begin_time, GETDATE()) AS TranAgeMin
FROM   sys.dm_exec_sessions s
JOIN   sys.dm_tran_session_transactions st ON st.session_id = s.session_id
JOIN   sys.dm_tran_active_transactions at  ON at.transaction_id = st.transaction_id
WHERE  s.is_user_process = 1 AND NOT EXISTS (SELECT 1 FROM sys.dm_exec_requests r WHERE r.session_id = s.session_id)
ORDER BY at.transaction_begin_time;
```

## 3. Blocking chain

```sql
WITH chain AS
(
    -- head blockers: block someone, but are not blocked themselves
    SELECT s.session_id, CAST(0 AS int) AS BlockedBy, 0 AS Lvl, CAST(s.session_id AS varchar(200)) AS Path
    FROM   sys.dm_exec_sessions s
    WHERE  s.session_id IN (SELECT blocking_session_id FROM sys.dm_exec_requests WHERE blocking_session_id <> 0)
      AND  s.session_id NOT IN (SELECT session_id FROM sys.dm_exec_requests WHERE blocking_session_id <> 0)
    UNION ALL
    SELECT r.session_id, r.blocking_session_id, c.Lvl + 1, CAST(c.Path + ' > ' + CAST(r.session_id AS varchar(10)) AS varchar(200))
    FROM   sys.dm_exec_requests r JOIN chain c ON r.blocking_session_id = c.session_id
)
SELECT c.Path, c.Lvl, c.session_id, s.login_name, s.host_name, s.status AS SessionStatus,
       r.wait_type, r.wait_time AS WaitMs, r.wait_resource,
       t.text AS BatchText
FROM   chain c
JOIN   sys.dm_exec_sessions s ON s.session_id = c.session_id
LEFT JOIN sys.dm_exec_requests r ON r.session_id = c.session_id
OUTER APPLY sys.dm_exec_sql_text(COALESCE(r.sql_handle,
            (SELECT most_recent_sql_handle FROM sys.dm_exec_connections WHERE session_id = c.session_id))) t
ORDER BY c.Path;
```

| Path | Lvl | session_id | login_name | SessionStatus | wait_type | WaitMs |
|---|---|---|---|---|---|---|
| 54 | 0 | 54 | appuser | sleeping | NULL | NULL |
| 54 > 61 | 1 | 61 | appuser | running | LCK_M_U | 48,200 |
| 54 > 61 > 77 | 2 | 77 | report | running | LCK_M_S | 12,900 |

A `sleeping` head blocker with an open transaction means application code forgot to commit. Decide to wait, ask the owner, or `KILL 54` (rollback can take as long as the work done). Locks held by the head blocker:

```sql
SELECT resource_type, DB_NAME(resource_database_id) AS DatabaseName, resource_description, request_mode, request_status
FROM   sys.dm_tran_locks WHERE request_session_id = 54 AND resource_type <> 'DATABASE';
```

Deadlock history is in the built-in `system_health` Extended Events session:

```sql
SELECT CAST(xed.event_data AS xml) AS DeadlockGraph, xed.timestamp_utc
FROM  (SELECT CAST(target_data AS xml) AS td FROM sys.dm_xe_session_targets st
       JOIN sys.dm_xe_sessions s ON s.address = st.event_session_address
       WHERE s.name = 'system_health' AND st.target_name = 'ring_buffer') x
CROSS APPLY td.nodes('RingBufferTarget/event[@name="xml_deadlock_report"]') AS n(e)
CROSS APPLY (SELECT n.e.query('.') AS event_data, n.e.value('@timestamp', 'datetime2') AS timestamp_utc) xed;
```

## 4. Wait statistics summary

```sql
WITH w AS
(
    SELECT wait_type, wait_time_ms, signal_wait_time_ms, waiting_tasks_count,
           100.0 * wait_time_ms / SUM(wait_time_ms) OVER () AS Pct
    FROM   sys.dm_os_wait_stats
    WHERE  wait_time_ms > 0
      AND  wait_type NOT IN (
           'SLEEP_TASK','SLEEP_SYSTEMTASK','SQLTRACE_BUFFER_FLUSH','WAITFOR','LAZYWRITER_SLEEP','XE_TIMER_EVENT',
           'XE_DISPATCHER_WAIT','REQUEST_FOR_DEADLOCK_SEARCH','LOGMGR_QUEUE','CHECKPOINT_QUEUE','BROKER_TASK_STOP',
           'BROKER_TO_FLUSH','BROKER_EVENTHANDLER','DIRTY_PAGE_POLL','HADR_FILESTREAM_IOMGR_IOCOMPLETION',
           'SP_SERVER_DIAGNOSTICS_SLEEP','QDS_PERSIST_TASK_MAIN_LOOP_SLEEP','QDS_ASYNC_QUEUE',
           'QDS_CLEANUP_STALE_QUERIES_TASK_MAIN_LOOP_SLEEP','FT_IFTS_SCHEDULER_IDLE_WAIT','SQLTRACE_INCREMENTAL_FLUSH_SLEEP',
           'DISPATCHER_QUEUE_SEMAPHORE','BROKER_RECEIVE_WAITFOR','ONDEMAND_TASK_QUEUE','PWAIT_ALL_COMPONENTS_INITIALIZED',
           'HADR_CLUSAPI_CALL','HADR_TIMER_TASK','HADR_WORK_QUEUE','PARALLEL_REDO_WORKER_WAIT_WORK','PREEMPTIVE_OS_FLUSHFILEBUFFERS')
)
SELECT TOP (15) wait_type,
       CAST(wait_time_ms / 1000.0 AS decimal(18,1))                AS WaitSec,
       CAST((wait_time_ms - signal_wait_time_ms) / 1000.0 AS decimal(18,1)) AS ResourceSec,
       CAST(signal_wait_time_ms / 1000.0 AS decimal(18,1))         AS SignalSec,
       waiting_tasks_count,
       CAST(wait_time_ms * 1.0 / NULLIF(waiting_tasks_count, 0) AS decimal(18,2)) AS AvgWaitMs,
       CAST(Pct AS decimal(5,2)) AS Pct
FROM w ORDER BY wait_time_ms DESC;
```

| wait_type | WaitSec | SignalSec | AvgWaitMs | Pct |
|---|---|---|---|---|
| PAGEIOLATCH_SH | 84,210.0 | 120.0 | 6.40 | 38.10 |
| CXPACKET | 51,300.0 | 2,400.0 | 12.20 | 23.20 |
| WRITELOG | 22,010.0 | 310.0 | 1.90 | 10.00 |

| Wait | Usual meaning |
|---|---|
| `PAGEIOLATCH_*` | Reading data pages from disk: missing indexes, scans, memory too small, slow storage |
| `WRITELOG` | Waiting for log flush: slow log disk, too many small commits |
| `LCK_M_*` | Blocking |
| `CXPACKET` / `CXCONSUMER` | Parallelism; look at cost threshold and MAXDOP, skewed work |
| `SOS_SCHEDULER_YIELD` | CPU pressure |
| `RESOURCE_SEMAPHORE` | Queries waiting for a memory grant |
| `ASYNC_NETWORK_IO` | Client not consuming results fast enough |
| `PAGELATCH_*` on tempdb | Allocation contention: more tempdb files |
| `THREADPOOL` | Worker thread starvation, usually severe blocking |

**How it flows — measuring waits over a window**

```mermaid
flowchart LR
  A["sys.dm_os_wait_stats<br/>cumulative since restart"]:::data --> B["Copy to temp table<br/>snapshot 1"]:::step
  B --> C["WAITFOR DELAY 60 s<br/>workload runs"]:::step
  C --> D["Copy again<br/>snapshot 2"]:::step
  D --> E["Subtract snapshots<br/>delta per wait_type"]:::logic
  E --> F["Filter benign waits<br/>rank by delta"]:::logic
  F --> G["Dominant wait in the window<br/>PAGEIOLATCH, WRITELOG, LCK"]:::output
  A -.->|read directly| H["History since restart<br/>can hide today's problem"]:::warn
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Because the counters only grow, a one-minute difference shows what is slowing the server right now. Raw totals blend in weeks of old behavior.

Wait stats are cumulative; for a before/after view, copy the table into a temp table, wait 60 seconds, and diff. Reset with `DBCC SQLPERF('sys.dm_os_wait_stats', CLEAR);` (not in Azure SQL Database, where you use `sys.dm_db_wait_stats`).

## 5. Missing indexes

```sql
SELECT TOP (20)
       DB_NAME(d.database_id) AS DatabaseName,
       d.statement AS TableName,
       CAST(gs.avg_total_user_cost * gs.avg_user_impact * (gs.user_seeks + gs.user_scans) AS bigint) AS ImprovementScore,
       gs.user_seeks, gs.user_scans, gs.avg_user_impact,
       d.equality_columns, d.inequality_columns, d.included_columns,
       'CREATE NONCLUSTERED INDEX IX_' + REPLACE(REPLACE(PARSENAME(d.statement, 1), '[', ''), ']', '') + '_'
         + CAST(g.index_handle AS varchar(10)) + ' ON ' + d.statement + ' ('
         + ISNULL(d.equality_columns, '') + CASE WHEN d.equality_columns IS NOT NULL AND d.inequality_columns IS NOT NULL THEN ', ' ELSE '' END
         + ISNULL(d.inequality_columns, '') + ')' + ISNULL(' INCLUDE (' + d.included_columns + ')', '') AS Suggestion
FROM   sys.dm_db_missing_index_group_stats gs
JOIN   sys.dm_db_missing_index_groups g ON g.index_group_handle = gs.group_handle
JOIN   sys.dm_db_missing_index_details d ON d.index_handle = g.index_handle
WHERE  d.database_id = DB_ID()
ORDER BY ImprovementScore DESC;
```

Treat these as **hints, not orders**: the DMV ignores existing indexes it could extend, suggests wide `INCLUDE` lists, does not consider write cost, and resets on restart. Merge overlapping suggestions (same leading key) into one index, test, and keep an eye on `sys.dm_db_index_usage_stats` afterwards. Plans with `<MissingIndexes>` XML give the exact query driving the suggestion.

## 6. Index usage and unused indexes

```sql
SELECT OBJECT_SCHEMA_NAME(i.object_id) + '.' + OBJECT_NAME(i.object_id) AS TableName, i.name AS IndexName, i.type_desc,
       ISNULL(us.user_seeks, 0)   AS Seeks,  ISNULL(us.user_scans, 0)   AS Scans,
       ISNULL(us.user_lookups, 0) AS Lookups, ISNULL(us.user_updates, 0) AS Updates,
       us.last_user_seek, us.last_user_scan,
       CAST(ps.SizeMB AS decimal(12,1)) AS SizeMB
FROM   sys.indexes i
LEFT JOIN sys.dm_db_index_usage_stats us ON us.object_id = i.object_id AND us.index_id = i.index_id AND us.database_id = DB_ID()
CROSS APPLY (SELECT SUM(used_page_count) * 8 / 1024.0 AS SizeMB FROM sys.dm_db_partition_stats p
             WHERE p.object_id = i.object_id AND p.index_id = i.index_id) ps
WHERE  OBJECTPROPERTY(i.object_id, 'IsUserTable') = 1 AND i.index_id > 1            -- nonclustered only
ORDER BY ISNULL(us.user_seeks,0) + ISNULL(us.user_scans,0) + ISNULL(us.user_lookups,0), us.user_updates DESC;
```

Candidates for dropping: zero seeks, scans and lookups but many updates, not unique, not a primary key, and the counters cover at least a full business cycle (month-end!). Filter them directly:

```sql
SELECT OBJECT_NAME(i.object_id) AS TableName, i.name, us.user_updates
FROM   sys.indexes i JOIN sys.dm_db_index_usage_stats us
       ON us.object_id = i.object_id AND us.index_id = i.index_id AND us.database_id = DB_ID()
WHERE  i.index_id > 1 AND i.is_unique = 0 AND i.is_primary_key = 0 AND i.is_unique_constraint = 0
  AND  us.user_seeks + us.user_scans + us.user_lookups = 0 AND us.user_updates > 1000;
```

**How it flows — retiring an unused index**

```mermaid
flowchart TD
  A["Index usage stats<br/>seeks, scans, lookups vs updates"]:::data --> B{"Zero reads, many updates,<br/>over a full business cycle?"}:::logic
  B -->|no| C["Keep<br/>counters reset on restart"]:::output
  B -->|yes| D{"Unique, primary key<br/>or constraint?"}:::logic
  D -->|yes| C
  D -->|no| E["ALTER INDEX DISABLE<br/>definition kept, data dropped"]:::step
  E --> F{"Problems after<br/>a month-end cycle?"}:::logic
  F -->|yes| G["ALTER INDEX REBUILD<br/>restore quickly"]:::warn
  F -->|no| H["DROP INDEX<br/>writes get cheaper"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Disabling first makes the change reversible. Only an index that stays unused through a complete business cycle is dropped for good.

Disable before dropping (`ALTER INDEX ... DISABLE`) so you can rebuild it quickly if something breaks. Duplicate-index check: group `sys.index_columns` by table and compare ordered key column lists.

## 7. Fragmentation and maintenance

```sql
SELECT OBJECT_SCHEMA_NAME(ips.object_id) AS SchemaName, OBJECT_NAME(ips.object_id) AS TableName, i.name AS IndexName,
       ips.index_type_desc, ips.page_count, CAST(ips.avg_fragmentation_in_percent AS decimal(5,1)) AS FragPct,
       CASE WHEN ips.avg_fragmentation_in_percent >= 30 THEN 'REBUILD'
            WHEN ips.avg_fragmentation_in_percent >= 5  THEN 'REORGANIZE' ELSE 'NONE' END AS Action
FROM   sys.dm_db_index_physical_stats(DB_ID(), NULL, NULL, NULL, 'LIMITED') ips
JOIN   sys.indexes i ON i.object_id = ips.object_id AND i.index_id = ips.index_id
WHERE  ips.page_count >= 1000 AND ips.index_id > 0 AND ips.alloc_unit_type_desc = 'IN_ROW_DATA'
ORDER BY ips.avg_fragmentation_in_percent DESC;
```

**How it flows — index maintenance decision**

```mermaid
flowchart TD
  A["dm_db_index_physical_stats<br/>LIMITED mode"]:::data --> B{"page_count >= 1000?"}:::logic
  B -->|no| C["Skip<br/>too small to matter"]:::output
  B -->|yes| D{"avg_fragmentation_in_percent"}:::logic
  D -->|under 5| C
  D -->|5 to 30| E["REORGANIZE<br/>online, interruptible"]:::step
  D -->|30 or more| F{"Enterprise or Azure?"}:::logic
  F -->|yes| G["REBUILD ONLINE = ON<br/>RESUMABLE if needed"]:::step
  F -->|no| H["REBUILD offline<br/>table locked, off-peak only"]:::warn
  E --> I["Then update statistics<br/>REORGANIZE does not"]:::step
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Small or lightly fragmented indexes are ignored, mid-range ones are reorganized and heavy ones rebuilt. Edition decides whether a rebuild can stay online.

Generate the maintenance commands instead of hand-writing them:

```sql
DECLARE @sql nvarchar(max) = N'';
SELECT @sql += CASE WHEN ips.avg_fragmentation_in_percent >= 30
         THEN N'ALTER INDEX ' + QUOTENAME(i.name) + N' ON ' + QUOTENAME(OBJECT_SCHEMA_NAME(ips.object_id)) + N'.' + QUOTENAME(OBJECT_NAME(ips.object_id))
              + N' REBUILD WITH (ONLINE = ON, SORT_IN_TEMPDB = ON, MAXDOP = 4);'
         ELSE N'ALTER INDEX ' + QUOTENAME(i.name) + N' ON ' + QUOTENAME(OBJECT_SCHEMA_NAME(ips.object_id)) + N'.' + QUOTENAME(OBJECT_NAME(ips.object_id))
              + N' REORGANIZE;' END + CHAR(10)
FROM   sys.dm_db_index_physical_stats(DB_ID(), NULL, NULL, NULL, 'LIMITED') ips
JOIN   sys.indexes i ON i.object_id = ips.object_id AND i.index_id = ips.index_id
WHERE  ips.page_count >= 1000 AND ips.avg_fragmentation_in_percent >= 5 AND ips.index_id > 0;
PRINT @sql;               -- review, then: EXEC sys.sp_executesql @sql;
```

| Action | Online | Log | Statistics | Interruptible |
|---|---|---|---|---|
| `REORGANIZE` | Always | Minimal, can be fully logged under FULL | Not updated | Yes, progress kept |
| `REBUILD` | `ONLINE = ON` (Enterprise, Azure) | Fully logged (minimally under BULK_LOGGED) | Rebuilt with full scan | `RESUMABLE = ON` **[2017+]** (online only) |

Notes: `ONLINE = ON` needs Enterprise edition or Azure; on Standard a rebuild locks the table. Fragmentation matters little on modern flash storage and for in-memory workloads; **page density** (`avg_page_space_used_in_percent`, from `'SAMPLED'` mode) and stale statistics matter more. For columnstore indexes use `ALTER INDEX ... REORGANIZE WITH (COMPRESS_ALL_ROW_GROUPS = ON)` and check `deleted_rows`. Many teams run community maintenance solutions (Ola Hallengren's `IndexOptimize`) instead of home-grown loops.

## 8. Statistics update

```sql
SELECT OBJECT_SCHEMA_NAME(s.object_id) + '.' + OBJECT_NAME(s.object_id) AS TableName, s.name AS StatName,
       sp.last_updated, sp.rows, sp.rows_sampled, sp.modification_counter,
       CAST(100.0 * sp.modification_counter / NULLIF(sp.rows, 0) AS decimal(9,2)) AS PctChanged,
       s.auto_created, s.has_filter
FROM   sys.stats s
CROSS APPLY sys.dm_db_stats_properties(s.object_id, s.stats_id) sp
WHERE  OBJECTPROPERTY(s.object_id, 'IsUserTable') = 1 AND sp.modification_counter > 0
ORDER BY sp.modification_counter DESC;
```

```sql
UPDATE STATISTICS Sales.Orders;                                   -- all stats, default sampling
UPDATE STATISTICS Sales.Orders IX_Orders_Customer_Date WITH FULLSCAN;
UPDATE STATISTICS Sales.Orders WITH SAMPLE 25 PERCENT, PERSIST_SAMPLE_PERCENT = ON;   -- remember the rate [2016 SP1+]
EXEC sys.sp_updatestats;                                          -- whole database, only changed stats
ALTER DATABASE CURRENT SET AUTO_UPDATE_STATISTICS_ASYNC ON;       -- queries do not wait for the update
```

Auto-update triggers after roughly `sqrt(1000 * rows)` modifications on large tables (compatibility 130+), so very large tables benefit from a scheduled `FULLSCAN` or `SAMPLE` update on key indexes. Statistics update invalidates cached plans, so schedule it off-peak.

## 9. File sizes and free space

```sql
-- Current database: size, used, free per file
SELECT f.name AS LogicalName, f.type_desc, f.physical_name,
       CAST(f.size * 8 / 1024.0 AS decimal(12,1))                           AS SizeMB,
       CAST(FILEPROPERTY(f.name, 'SpaceUsed') * 8 / 1024.0 AS decimal(12,1)) AS UsedMB,
       CAST((f.size - FILEPROPERTY(f.name, 'SpaceUsed')) * 8 / 1024.0 AS decimal(12,1)) AS FreeMB,
       CASE f.is_percent_growth WHEN 1 THEN CAST(f.growth AS varchar(10)) + ' %'
            ELSE CAST(f.growth * 8 / 1024 AS varchar(10)) + ' MB' END AS Growth,
       CASE f.max_size WHEN -1 THEN 'unlimited' ELSE CAST(f.max_size * 8 / 1024 AS varchar(20)) + ' MB' END AS MaxSize
FROM   sys.database_files f;

-- All databases plus free space on the volume
SELECT DB_NAME(mf.database_id) AS DatabaseName, mf.name, mf.type_desc, vs.volume_mount_point,
       CAST(mf.size * 8 / 1024.0 AS decimal(12,1)) AS SizeMB,
       CAST(vs.available_bytes / 1048576.0 / 1024 AS decimal(12,1)) AS VolumeFreeGB,
       CAST(100.0 * vs.available_bytes / vs.total_bytes AS decimal(5,1)) AS VolumeFreePct
FROM   sys.master_files mf
CROSS APPLY sys.dm_os_volume_stats(mf.database_id, mf.file_id) vs
ORDER BY VolumeFreePct, DatabaseName;
```

| DatabaseName | name | SizeMB | VolumeFreeGB | VolumeFreePct |
|---|---|---|---|---|
| SalesDemo | SalesDemo_log | 4,096.0 | 38.4 | 7.7 |
| SalesDemo | SalesDemo_data | 51,200.0 | 38.4 | 7.7 |

Alert on volume free space under 15 percent and on files that autogrew recently (default trace or Extended Events). Avoid routine `DBCC SHRINKFILE`: it fragments indexes and the file simply grows again. Pre-size files and set fixed-MB growth, with instant file initialization enabled for data files.

Per-file latency (above 20 ms for data and 5 ms for log is a conversation starter):

```sql
SELECT DB_NAME(vfs.database_id) AS DatabaseName, mf.physical_name,
       vfs.num_of_reads, vfs.num_of_writes,
       vfs.io_stall_read_ms  / NULLIF(vfs.num_of_reads, 0)  AS AvgReadMs,
       vfs.io_stall_write_ms / NULLIF(vfs.num_of_writes, 0) AS AvgWriteMs
FROM   sys.dm_io_virtual_file_stats(NULL, NULL) vfs
JOIN   sys.master_files mf ON mf.database_id = vfs.database_id AND mf.file_id = vfs.file_id
ORDER BY vfs.io_stall DESC;
```

## 10. Transaction log usage

```sql
SELECT DB_NAME() AS DatabaseName,
       CAST(total_log_size_in_bytes / 1048576.0 AS decimal(12,1))  AS LogSizeMB,
       CAST(used_log_space_in_bytes / 1048576.0 AS decimal(12,1))  AS UsedMB,
       CAST(used_log_space_in_percent AS decimal(5,1))             AS UsedPct,
       CAST(log_space_in_bytes_since_last_backup / 1048576.0 AS decimal(12,1)) AS SinceLastBackupMB
FROM   sys.dm_db_log_space_usage;                     -- current database; available in 2016+ and Azure

-- Why can't the log truncate?
SELECT name, recovery_model_desc, log_reuse_wait_desc FROM sys.databases ORDER BY name;

-- All databases at once
DBCC SQLPERF(LOGSPACE);

-- Virtual log file count (hundreds or thousands hurt recovery and startup)
SELECT COUNT(*) AS VlfCount, SUM(CASE WHEN vlf_active = 1 THEN 1 ELSE 0 END) AS ActiveVlfs
FROM   sys.dm_db_log_info(DB_ID());                  -- [2016 SP2+]
```

| log_reuse_wait_desc | Meaning and fix |
|---|---|
| `NOTHING` | Log can truncate at the next checkpoint or log backup |
| `LOG_BACKUP` | Waiting for a log backup: schedule one (FULL recovery) |
| `ACTIVE_TRANSACTION` | A long transaction: find it with the idle-transaction query in section 2 |
| `REPLICATION` | Log reader agent behind |
| `AVAILABILITY_REPLICA` | A secondary is behind or disconnected |
| `CHECKPOINT` | Waiting for checkpoint (often after switching to SIMPLE) |
| `ACTIVE_BACKUP_OR_RESTORE` | Backup is running |
| `DATABASE_MIRRORING`, `OLDEST_PAGE`, `XTP_CHECKPOINT` | Mirroring lag, indirect checkpoint, In-Memory OLTP |

A log that never shrinks in FULL recovery with no log backups is the single most common "disk full" cause. Take log backups first; shrink only once, to a sensible fixed size.

## 11. tempdb usage

```sql
-- Space by consumer type (pages are 8 KB)
SELECT CAST(SUM(user_object_reserved_page_count)     * 8 / 1024.0 AS decimal(12,1)) AS UserObjectsMB,
       CAST(SUM(internal_object_reserved_page_count) * 8 / 1024.0 AS decimal(12,1)) AS InternalObjectsMB,    -- sorts, hashes, spools
       CAST(SUM(version_store_reserved_page_count)   * 8 / 1024.0 AS decimal(12,1)) AS VersionStoreMB,
       CAST(SUM(unallocated_extent_page_count)       * 8 / 1024.0 AS decimal(12,1)) AS FreeMB
FROM   tempdb.sys.dm_db_file_space_usage;

-- Top sessions by tempdb allocation
SELECT TOP (10) s.session_id, s.login_name, s.host_name,
       CAST((u.user_objects_alloc_page_count - u.user_objects_dealloc_page_count) * 8 / 1024.0 AS decimal(12,1)) AS UserMB,
       CAST((u.internal_objects_alloc_page_count - u.internal_objects_dealloc_page_count) * 8 / 1024.0 AS decimal(12,1)) AS InternalMB,
       t.text
FROM   sys.dm_db_session_space_usage u
JOIN   sys.dm_exec_sessions s ON s.session_id = u.session_id
LEFT JOIN sys.dm_exec_requests r ON r.session_id = s.session_id
OUTER APPLY sys.dm_exec_sql_text(r.sql_handle) t
ORDER BY (u.user_objects_alloc_page_count + u.internal_objects_alloc_page_count) DESC;

-- Who is holding the version store open? (the oldest active snapshot transaction)
SELECT TOP (5) session_id, transaction_id, elapsed_time_seconds
FROM   sys.dm_tran_active_snapshot_database_transactions ORDER BY elapsed_time_seconds DESC;

-- tempdb file layout: aim for equal-sized files, one per core up to 8
SELECT name, CAST(size * 8 / 1024.0 AS decimal(12,1)) AS SizeMB, growth FROM tempdb.sys.database_files;
```

Large `InternalObjectsMB` points at spilling sorts and hashes (bad estimates, missing grants); large `VersionStoreMB` points at long-running snapshot or RCSI transactions, or readable secondaries lagging. With accelerated database recovery the persistent version store lives in the user database, not tempdb.

## 12. Backup history, backup and restore scripts

### History

```sql
-- Latest backup of each type for every database
SELECT d.name AS DatabaseName, d.recovery_model_desc,
       MAX(CASE WHEN b.type = 'D' THEN b.backup_finish_date END) AS LastFull,
       MAX(CASE WHEN b.type = 'I' THEN b.backup_finish_date END) AS LastDiff,
       MAX(CASE WHEN b.type = 'L' THEN b.backup_finish_date END) AS LastLog
FROM   sys.databases d
LEFT JOIN msdb.dbo.backupset b ON b.database_name = d.name AND b.is_copy_only = 0
WHERE  d.name <> 'tempdb'
GROUP BY d.name, d.recovery_model_desc ORDER BY LastFull;
```

| DatabaseName | recovery_model_desc | LastFull | LastDiff | LastLog |
|---|---|---|---|---|
| SalesDemo | FULL | 2026-12-13 01:00 | 2026-12-17 01:00 | 2026-12-18 09:15 |
| Staging | SIMPLE | 2026-12-17 02:00 | NULL | NULL |

Alert when a FULL-recovery database has no log backup in 2x its schedule, or no full backup in 8 days. Details for the last week with sizes and compression:

```sql
SELECT TOP (50) b.database_name, b.type, b.backup_start_date, b.backup_finish_date,
       DATEDIFF(SECOND, b.backup_start_date, b.backup_finish_date) AS Seconds,
       CAST(b.backup_size / 1048576.0 AS decimal(12,1)) AS SizeMB,
       CAST(b.compressed_backup_size / 1048576.0 AS decimal(12,1)) AS CompressedMB,
       b.is_copy_only, m.physical_device_name
FROM   msdb.dbo.backupset b JOIN msdb.dbo.backupmediafamily m ON m.media_set_id = b.media_set_id
WHERE  b.backup_finish_date >= DATEADD(DAY, -7, GETDATE()) ORDER BY b.backup_finish_date DESC;
```

### Backup commands

```sql
BACKUP DATABASE SalesDemo TO DISK = N'E:\Backup\SalesDemo_FULL.bak'
   WITH COMPRESSION, CHECKSUM, INIT, STATS = 10, NAME = N'SalesDemo full';
BACKUP DATABASE SalesDemo TO DISK = N'E:\Backup\SalesDemo_DIFF.bak' WITH DIFFERENTIAL, COMPRESSION, CHECKSUM, STATS = 10;
BACKUP LOG      SalesDemo TO DISK = N'E:\Backup\SalesDemo_LOG_20261218_0915.trn' WITH COMPRESSION, CHECKSUM, STATS = 10;
BACKUP DATABASE SalesDemo TO DISK = N'E:\Backup\SalesDemo_COPY.bak' WITH COPY_ONLY, COMPRESSION, CHECKSUM;   -- does not reset the differential base
BACKUP DATABASE SalesDemo TO URL = N'https://acct.blob.core.windows.net/backups/SalesDemo.bak' WITH CREDENTIAL = 'BackupSas', COMPRESSION, CHECKSUM;
BACKUP LOG      SalesDemo TO DISK = N'E:\Backup\tail.trn' WITH NO_TRUNCATE, NORECOVERY;                    -- tail-log backup before a restore
```

Always use `CHECKSUM` and verify: `RESTORE VERIFYONLY FROM DISK = '...' WITH CHECKSUM;` only proves the media is readable, so periodically do a real restore test. Azure SQL Database has automatic backups and point-in-time restore; Managed Instance supports native `COPY_ONLY` full backups to URL.

### Restore sequence

```sql
RESTORE HEADERONLY   FROM DISK = N'E:\Backup\SalesDemo_FULL.bak';          -- what is in the file
RESTORE FILELISTONLY FROM DISK = N'E:\Backup\SalesDemo_FULL.bak';          -- logical file names

RESTORE DATABASE SalesDemo_Test FROM DISK = N'E:\Backup\SalesDemo_FULL.bak'
   WITH MOVE N'SalesDemo_data' TO N'D:\SQLData\SalesDemo_Test.mdf',
        MOVE N'SalesDemo_log'  TO N'L:\SQLLog\SalesDemo_Test_log.ldf',
        NORECOVERY, STATS = 10;
RESTORE DATABASE SalesDemo_Test FROM DISK = N'E:\Backup\SalesDemo_DIFF.bak' WITH NORECOVERY;
RESTORE LOG SalesDemo_Test FROM DISK = N'E:\Backup\SalesDemo_LOG_20261218_0900.trn'
   WITH NORECOVERY, STOPAT = '2026-12-18T09:07:00';                         -- point in time
RESTORE DATABASE SalesDemo_Test WITH RECOVERY;                               -- bring online
```

`NORECOVERY` keeps the database restoring so more files can be applied; `RECOVERY` ends the chain. Build the restore chain automatically from `msdb.dbo.backupset` (`first_lsn`, `last_lsn`, `database_backup_lsn`) or use a maintained tool.

## 13. Query Store: top regressed queries and plan forcing

Query Store is on by default for new databases in 2022 and later; enable elsewhere with `ALTER DATABASE CURRENT SET QUERY_STORE = ON (OPERATION_MODE = READ_WRITE, QUERY_CAPTURE_MODE = AUTO)`.

```sql
-- Compare the last hour to the previous 7 days, per query and plan
DECLARE @recentStart datetimeoffset = DATEADD(HOUR, -1, SYSDATETIMEOFFSET()),
        @histStart   datetimeoffset = DATEADD(DAY,  -7, SYSDATETIMEOFFSET());

WITH agg AS
(
    SELECT p.query_id, p.plan_id,
           SUM(CASE WHEN i.start_time >= @recentStart THEN rs.count_executions END) AS RecentExec,
           SUM(CASE WHEN i.start_time >= @recentStart THEN rs.avg_duration * rs.count_executions END)
             / NULLIF(SUM(CASE WHEN i.start_time >= @recentStart THEN rs.count_executions END), 0) AS RecentAvgUs,
           SUM(CASE WHEN i.start_time <  @recentStart THEN rs.avg_duration * rs.count_executions END)
             / NULLIF(SUM(CASE WHEN i.start_time <  @recentStart THEN rs.count_executions END), 0) AS HistAvgUs
    FROM   sys.query_store_runtime_stats rs
    JOIN   sys.query_store_runtime_stats_interval i ON i.runtime_stats_interval_id = rs.runtime_stats_interval_id
    JOIN   sys.query_store_plan p ON p.plan_id = rs.plan_id
    WHERE  i.start_time >= @histStart
    GROUP BY p.query_id, p.plan_id
)
SELECT TOP (20) a.query_id, a.plan_id, a.RecentExec,
       CAST(a.HistAvgUs / 1000.0 AS decimal(12,1))   AS HistAvgMs,
       CAST(a.RecentAvgUs / 1000.0 AS decimal(12,1)) AS RecentAvgMs,
       CAST(a.RecentAvgUs / a.HistAvgUs AS decimal(9,1)) AS Regression,
       qt.query_sql_text
FROM   agg a
JOIN   sys.query_store_query q ON q.query_id = a.query_id
JOIN   sys.query_store_query_text qt ON qt.query_text_id = q.query_text_id
WHERE  a.RecentAvgUs > 2 * a.HistAvgUs AND a.RecentExec >= 5
ORDER BY a.RecentAvgUs * a.RecentExec DESC;
```

| query_id | plan_id | RecentExec | HistAvgMs | RecentAvgMs | Regression |
|---|---|---|---|---|---|
| 1882 | 2417 | 640 | 12.4 | 905.3 | 73.0 |

Plans of the same query side by side, and the built-in alternative reports ("Regressed Queries", "Top Resource Consuming Queries") in SSMS:

```sql
SELECT p.plan_id, p.is_forced_plan, p.last_execution_time, p.is_parallel_plan, p.engine_version, CAST(p.query_plan AS xml) AS PlanXml
FROM   sys.query_store_plan p WHERE p.query_id = 1882 ORDER BY p.last_execution_time DESC;
```

### Force and unforce a plan

```sql
EXEC sys.sp_query_store_force_plan   @query_id = 1882, @plan_id = 1203;    -- the older, fast plan
EXEC sys.sp_query_store_unforce_plan @query_id = 1882, @plan_id = 1203;

-- Did forcing fail? (index dropped, hint invalid...)
SELECT plan_id, query_id, force_failure_count, last_force_failure_reason_desc
FROM   sys.query_store_plan WHERE is_forced_plan = 1 AND force_failure_count > 0;

-- Let the engine do it automatically
ALTER DATABASE CURRENT SET AUTOMATIC_TUNING (FORCE_LAST_GOOD_PLAN = ON);
SELECT reason, score, state_transition_reason, details FROM sys.dm_db_tuning_recommendations;
```

**How it flows — Query Store plan forcing lifecycle**

```mermaid
flowchart LR
  A["Regression query<br/>recent avg over 2x history"]:::warn --> B["Compare plans<br/>sys.query_store_plan"]:::step
  B --> C["sp_query_store_force_plan<br/>query 1882, fast plan 1203"]:::step
  C --> D["Optimizer uses forced plan<br/>duration returns to normal"]:::output
  D --> E{"force_failure_count > 0?"}:::logic
  E -->|yes| F["Plan invalid<br/>index dropped or hint broken"]:::warn
  E -->|no| G["Fix root cause<br/>stats, sniffing, missing index"]:::logic
  G --> H["sp_query_store_unforce_plan<br/>optimizer free again"]:::data
  F --> G
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Forcing buys time, it is not the cure. Monitor for force failures, fix the underlying cause, then unforce so the optimizer can adapt again.

A forced plan is a stopgap: fix the cause (statistics, sniffing, missing index) and unforce. **[2022]** adds Query Store hints for queries you cannot edit: `EXEC sys.sp_query_store_set_query_hints @query_id = 1882, @query_hints = N'OPTION (RECOMPILE)';` and clear it with `sp_query_store_clear_query_hints`. Query Store on readable secondaries is available from 2022.

## 14. Security: logins, users, roles and permissions

```sql
-- Server logins with flags
SELECT sp.name, sp.type_desc, sp.is_disabled, sp.create_date, sp.default_database_name,
       sl.is_policy_checked, sl.is_expiration_checked, LOGINPROPERTY(sp.name, 'DaysUntilExpiration') AS DaysUntilExpiration
FROM   sys.server_principals sp LEFT JOIN sys.sql_logins sl ON sl.principal_id = sp.principal_id
WHERE  sp.type IN ('S', 'U', 'G', 'E', 'X') AND sp.name NOT LIKE '##%' ORDER BY sp.type_desc, sp.name;

-- Server role membership (look hard at sysadmin)
SELECT r.name AS ServerRole, m.name AS Member, m.type_desc
FROM   sys.server_role_members rm
JOIN   sys.server_principals r ON r.principal_id = rm.role_principal_id
JOIN   sys.server_principals m ON m.principal_id = rm.member_principal_id
ORDER BY r.name, m.name;

-- Database users and their roles (current database)
SELECT u.name AS UserName, u.type_desc, u.authentication_type_desc, ISNULL(r.name, '(none)') AS DatabaseRole
FROM   sys.database_principals u
LEFT JOIN sys.database_role_members rm ON rm.member_principal_id = u.principal_id
LEFT JOIN sys.database_principals r ON r.principal_id = rm.role_principal_id
WHERE  u.type IN ('S', 'U', 'G', 'E', 'X') AND u.name NOT IN ('guest', 'INFORMATION_SCHEMA', 'sys')
ORDER BY u.name, r.name;
```

| UserName | type_desc | authentication_type_desc | DatabaseRole |
|---|---|---|---|
| app_sales | SQL_USER | INSTANCE | db_datareader |
| app_sales | SQL_USER | INSTANCE | db_datawriter |
| CONTOSO\ana | WINDOWS_USER | WINDOWS | db_owner |

```sql
-- Explicit permissions per principal
SELECT pr.name AS Principal, pe.state_desc, pe.permission_name, pe.class_desc,
       COALESCE(OBJECT_SCHEMA_NAME(pe.major_id) + '.' + OBJECT_NAME(pe.major_id), SCHEMA_NAME(pe.major_id), DB_NAME()) AS SecurableName
FROM   sys.database_permissions pe
JOIN   sys.database_principals pr ON pr.principal_id = pe.grantee_principal_id
WHERE  pr.name NOT IN ('public') ORDER BY pr.name, pe.class_desc, SecurableName;

-- What can I / another user do?  (EXECUTE AS is safe for a quick test, then REVERT)
SELECT * FROM fn_my_permissions('Sales.Orders', 'OBJECT');
EXECUTE AS USER = 'app_sales';
SELECT HAS_PERMS_BY_NAME('Sales.Orders', 'OBJECT', 'DELETE') AS CanDelete;
REVERT;

-- Orphaned users (database user with no matching login) on-premises
SELECT dp.name, dp.sid FROM sys.database_principals dp
LEFT JOIN sys.server_principals sp ON sp.sid = dp.sid
WHERE dp.type IN ('S','U','G') AND dp.authentication_type = 1 AND sp.sid IS NULL AND dp.name NOT IN ('guest','INFORMATION_SCHEMA','sys','dbo');
```

Fix an orphan with `ALTER USER app_sales WITH LOGIN = app_sales;`. Review periodically: every member of `sysadmin` and `db_owner`, logins with `CONTROL SERVER`, enabled `sa`, SQL logins without password policy, and users with direct `GRANT ... WITH GRANT OPTION`. In Azure SQL Database list logins from `master.sys.sql_logins` and prefer Microsoft Entra authentication.

## 15. SQL Agent job history

```sql
-- Failed job steps in the last 24 hours
SELECT j.name AS JobName, h.step_id, h.step_name,
       msdb.dbo.agent_datetime(h.run_date, h.run_time) AS RunAt,
       STUFF(STUFF(RIGHT('000000' + CAST(h.run_duration AS varchar(6)), 6), 5, 0, ':'), 3, 0, ':') AS Duration,   -- hhmmss
       h.run_status, h.message
FROM   msdb.dbo.sysjobhistory h
JOIN   msdb.dbo.sysjobs j ON j.job_id = h.job_id
WHERE  h.run_status = 0                                                         -- 0 failed, 1 succeeded, 2 retry, 3 canceled
  AND  msdb.dbo.agent_datetime(h.run_date, h.run_time) >= DATEADD(HOUR, -24, GETDATE())
ORDER BY RunAt DESC;
```

| JobName | step_id | RunAt | Duration | message |
|---|---|---|---|---|
| Nightly index maintenance | 2 | 2026-12-18 02:14:07 | 00:41:12 | Executed as user: ... Lock request time out period exceeded. |

```sql
-- Job overview: enabled, schedule, last run outcome, average duration
SELECT j.name, j.enabled,
       (SELECT TOP (1) msdb.dbo.agent_datetime(run_date, run_time) FROM msdb.dbo.sysjobhistory
         WHERE job_id = j.job_id AND step_id = 0 ORDER BY instance_id DESC) AS LastRun,
       (SELECT TOP (1) CASE run_status WHEN 1 THEN 'Succeeded' WHEN 0 THEN 'Failed' WHEN 3 THEN 'Canceled' ELSE 'Other' END
          FROM msdb.dbo.sysjobhistory WHERE job_id = j.job_id AND step_id = 0 ORDER BY instance_id DESC) AS LastOutcome,
       (SELECT AVG((run_duration / 10000) * 3600 + ((run_duration / 100) % 100) * 60 + run_duration % 100)
          FROM msdb.dbo.sysjobhistory WHERE job_id = j.job_id AND step_id = 0) AS AvgSeconds,
       sc.name AS ScheduleName, sc.freq_type, sc.active_start_time
FROM   msdb.dbo.sysjobs j
LEFT JOIN msdb.dbo.sysjobschedules js ON js.job_id = j.job_id
LEFT JOIN msdb.dbo.sysschedules sc ON sc.schedule_id = js.schedule_id
ORDER BY j.name;

-- Jobs running right now
EXEC msdb.dbo.sp_help_jobactivity;          -- or filter sysjobactivity where stop_execution_date IS NULL
```

`step_id = 0` rows are the job outcome; other rows are individual steps. The `run_duration` column is an integer `hhmmss`, not seconds. Jobs that exceed their historical average by a wide margin are a good early-warning signal. On Managed Instance SQL Agent works as on-premises; in Azure SQL Database use Elastic Jobs or Azure Automation/Functions.

## Key points
- Start with what is running now and what is waiting; only then reach into cumulative DMVs, remembering they reset on restart.
- `dm_exec_query_stats` ranks by total (what costs most) or average (what is slowest); Query Store is the durable source and supports regressions and forcing.
- Find blocking by locating the head blocker (blocks others, not blocked); a sleeping head blocker with an open transaction is an application bug.
- Wait statistics summarize bottlenecks: PAGEIOLATCH is storage or missing indexes, WRITELOG is log latency, LCK is blocking, RESOURCE_SEMAPHORE is memory grants.
- Missing-index DMV output is a hint list: merge, test and measure; drop only indexes with zero reads over a full business cycle, disabling first.
- Rebuild above about 30 percent and reorganize between 5 and 30 for sizeable indexes, but stale statistics and page density usually matter more than fragmentation.
- `log_reuse_wait_desc` explains why the log cannot truncate; `LOG_BACKUP` and `ACTIVE_TRANSACTION` are the usual culprits.
- Check backups from `msdb` for gaps, use `CHECKSUM`, and prove restorability with real restores; build point-in-time restore chains with `NORECOVERY`.
- Force a Query Store plan as a short-term fix and investigate the root cause; automatic tuning can do it for you.
- Audit access regularly: `sysadmin`, `db_owner`, orphaned users and permission grants; use Entra authentication in Azure.

## Quiz
Q: Which view tells you why the transaction log of a database cannot be truncated?
- [ ] `sys.dm_os_wait_stats`
- [x] `sys.databases.log_reuse_wait_desc`
- [ ] `sys.dm_exec_requests.status`
Why: log_reuse_wait_desc reports the specific reason such as LOG_BACKUP or ACTIVE_TRANSACTION.

Q: In a blocking chain, which session do you investigate first?
- [ ] The session waiting the longest
- [x] The head blocker that is not blocked itself
- [ ] The session with the highest session_id
Why: Killing or fixing the head blocker releases every session waiting behind it.

Q: What is the caveat of the `dm_db_missing_index_*` suggestions?
- [ ] They only work on Enterprise edition
- [x] They ignore write cost and overlap with existing indexes, so they must be reviewed and merged
- [ ] They are always correct and ready to create
Why: The DMV is a hint list based on single queries and resets on restart.

Q: Which option makes a REBUILD pauseable and restartable (2017 and later, online only)?
- [ ] `SORT_IN_TEMPDB = ON`
- [x] `RESUMABLE = ON`
- [ ] `MAXDOP = 1`
Why: Resumable online index operations can be paused with ALTER INDEX ... PAUSE and resumed later.

Q: What does `STOPAT` do in a restore?
- [ ] Stops the restore operation when the file is large
- [x] Recovers the database to a specific point in time within a log backup
- [ ] Skips differential backups
Why: STOPAT on RESTORE LOG applies log records up to the given time and then ends the restore.

Q: In `msdb.dbo.sysjobhistory`, what format is `run_duration`?
- [ ] Seconds as an integer
- [ ] A time value
- [x] An integer encoded as hhmmss
Why: For example 14512 means 1 hour 45 minutes 12 seconds, so it must be decoded before aggregating.
