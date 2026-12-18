# SQL Server scenario interview questions

### A query that ran in milliseconds becomes very slow right after a deployment. How do you respond?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/sql/relational-databases/performance/monitoring-performance-by-using-the-query-store -->
Observe: timeouts started after the release; CPU or reads rose for one procedure. Confirm what changed: code, schema, indexes, compatibility level, or a restart that cleared the plan cache.

Diagnose: open Query Store's regressed queries view and compare plans before and after. Look at the actual plan for estimate-versus-actual gaps, new scans, different join types, and compiled versus runtime parameter values (sniffing). Check whether statistics were updated or an index was dropped by the deploy.

Fix: for fast mitigation, force the earlier good plan in Query Store. Then address the cause: update statistics, restore or add the index, rewrite the parameter-sensitive part, or add `OPTION (RECOMPILE)`.

```sql
EXEC sp_query_store_force_plan @query_id = 120, @plan_id = 311;
```

Prevent: capture baseline performance in Query Store, include plan checks and statistics updates in the release process, and test with production-like data volumes.

- Pitfall: freeing the plan cache is a blunt tool that causes a compile storm.
- Interview tip: show that you mitigate first and root-cause second.

### Deadlocks (error 1205) appear in production several times a day. How do you tackle them?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/sql/relational-databases/sql-server-deadlocks-guide -->
Observe: application logs show error 1205 on certain operations; users see failed saves.

Diagnose: read the deadlock graphs from the `system_health` Extended Events session. Identify the two statements, the resources (keys, pages, objects), lock modes, and the victim. Typical patterns: two procedures updating tables in opposite order, a scan taking many locks because an index is missing, a select-then-update acquiring S then X, or lock escalation.

Fix: make access order consistent, shorten transactions, add the index that lets both statements seek, use `UPDLOCK` on the initial read for read-modify-write, and consider RCSI so readers stop taking shared locks. Add a retry with backoff for 1205 in the application.

```sql
SELECT CAST(event_data AS xml) FROM sys.fn_xe_file_target_read_file('system_health*.xel',NULL,NULL,NULL)
WHERE object_name = 'xml_deadlock_report';
```

Prevent: review new transactions for ordering, and monitor deadlock counts.

- Pitfall: relying only on retries leaves load and latency problems.
- Interview tip: describe the graph elements, not just the concept.

### Users report the app is hanging, and you suspect a blocking chain. What do you do?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/sql/relational-databases/sql-server-transaction-locking-and-row-versioning-guide -->
Observe: many sessions in `LCK_M_*` waits, throughput collapse, CPU low.

Diagnose: find the head blocker, the session that blocks others but is not itself blocked. Use `sys.dm_exec_requests` (`blocking_session_id`) and `sys.dm_tran_locks`, plus `sp_whoisactive` if available. Check what the head blocker is doing: an open transaction with no active request (application forgot to commit, a user prompt inside a transaction), a long update, or lock escalation to a table lock.

```sql
SELECT r.session_id, r.blocking_session_id, r.wait_type, r.wait_time, t.text
FROM sys.dm_exec_requests r CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) t
WHERE r.blocking_session_id <> 0;
```

Fix: resolve the cause (commit, or as a last resort kill the head blocker after assessing rollback time). Longer term, shorten transactions, add indexes so statements lock fewer rows, batch big updates, and enable RCSI.

Prevent: set lock timeouts in the application and alert on blocked-process reports.

- Pitfall: killing a large transaction triggers a long rollback that keeps locks held.
- Interview tip: ask whether the head blocker is active or sleeping.

### The transaction log file is full and writes fail with error 9002. How do you recover?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/sql/relational-databases/logs/troubleshoot-a-full-transaction-log-sql-server-error-9002 -->
Observe: error 9002, application writes failing, the log file at maximum size or the disk full.

Diagnose: check why the log cannot truncate.

```sql
SELECT name, recovery_model_desc, log_reuse_wait_desc FROM sys.databases;
```

Common values: `LOG_BACKUP` (FULL recovery with no log backups), `ACTIVE_TRANSACTION` (a long open transaction), `REPLICATION` or `AVAILABILITY_REPLICA` (a lagging subscriber or secondary), and `ACTIVE_BACKUP_OR_RESTORE`.

Fix: for `LOG_BACKUP`, take a log backup (to another drive if needed) to free space, then restore a sensible schedule. For a runaway transaction, find it with `DBCC OPENTRAN`, and end it if appropriate. If disk is the constraint, add a log file temporarily or free space. Avoid switching to SIMPLE unless the data loss risk is accepted, because it breaks the log chain.

Prevent: frequent log backups matching the RPO, alerts on log usage and `log_reuse_wait_desc`, and sensible autogrowth in fixed increments.

- Pitfall: shrinking will not help while truncation is blocked.
- Interview tip: always read the wait reason before acting.

### Workload is slow with many PAGELATCH waits on tempdb. What is your approach?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/sql/relational-databases/databases/tempdb-database -->
Observe: high `PAGELATCH_UP` or `PAGELATCH_EX` waits on resources such as 2:1:1 (PFS), 2:1:2 (GAM) or 2:1:3 (SGAM), and heavy concurrent temp table creation.

Diagnose: confirm with `sys.dm_exec_requests` and `sys.dm_os_waiting_tasks`, reading `resource_description` for the tempdb file and page. Count tempdb data files and sizes; unequal files skew proportional fill and keep contention on the largest one. Also check for metadata contention (`PAGELATCH` on system tables) in high-concurrency workloads.

Fix: use multiple equally sized data files (start at the lower of eight or core count), with identical autogrowth, on fast storage. On SQL Server 2019 or later, enable memory-optimised tempdb metadata (requires restart). Reduce churn by avoiding needless temp objects, reusing them within procedures and fixing spills.

```sql
ALTER SERVER CONFIGURATION SET MEMORY_OPTIMIZED TEMPDB_METADATA = ON;
```

Prevent: size tempdb up front and monitor file usage and latency.

- Pitfall: adding files beyond core count rarely helps and adds overhead.
- Interview tip: distinguish allocation contention from metadata contention.

### A query scans a large indexed table even though the predicate is selective. You suspect implicit conversion. How do you confirm and fix it?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/sql/t-sql/data-types/data-type-conversion-database-engine -->
Observe: an index scan instead of a seek, high reads, and a yellow warning on the plan's SELECT operator such as `CONVERT_IMPLICIT may affect cardinality estimate or seek plan`.

Diagnose: compare the column's type with the parameter or literal type. Frequent cases: a `varchar` column compared with an `nvarchar` parameter (because the driver sends Unicode strings by default), mismatched `int` and `varchar`, or `date` versus `datetime` functions. Data type precedence makes SQL Server convert the column side, which prevents a seek.

Fix: make types match: declare parameters with the column's type (`varchar(50)`, and set `SqlDbType.VarChar` or `sendStringParametersAsUnicode=false` in the driver), or change the column type if Unicode is truly needed. Avoid wrapping columns in functions in predicates.

```sql
-- bad: WHERE YEAR(OrderDate) = 2026
WHERE OrderDate >= '2026-01-01' AND OrderDate < '2027-01-01'
```

Prevent: review plan warnings in code review and query the plan cache for `CONVERT_IMPLICIT`.

- Pitfall: collation mismatches can cause the same symptom.
- Interview tip: remember that ORMs often default to nvarchar.

### A DBA proposes nightly index rebuilds because "fragmentation is above 30 percent". How do you assess this?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/sql/relational-databases/indexes/reorganize-and-rebuild-indexes -->
Observe: a maintenance job rebuilding most indexes, long log backups, and a nightly I/O spike, yet queries are not noticeably faster.

Diagnose: ask what problem fragmentation causes here. Logical fragmentation mostly hurts large range scans on spinning disks without read-ahead. On SSD, SAN caches or when data is in memory, the benefit is small. Many small indexes (under about 1,000 pages) are fragmented trivially and irrelevant. Page density and stale statistics have more influence on plan quality. Measure with `sys.dm_db_index_physical_stats`, and compare query performance before and after on a test.

Fix: replace the blanket job with a targeted approach: skip small indexes, reorganise moderately fragmented large indexes, rebuild only heavily fragmented ones, and update statistics separately and regularly. Consider a lower fill factor only for indexes proven to split.

Prevent: use a maintained solution such as Ola Hallengren's scripts with thresholds, and record outcomes.

- Pitfall: rebuilds in FULL recovery generate large logs that affect AG and log shipping.
- Interview tip: distinguish rebuild's side effect (fresh full-scan statistics) from its stated purpose.

### An availability group fails over unexpectedly and the application cannot reconnect. How do you handle it?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/sql/database-engine/availability-groups/windows/overview-of-always-on-availability-groups-sql-server -->
Observe: connection errors, the old primary now secondary or offline, cluster events at the time of failover.

Diagnose: check the cluster log and AG health (`sys.dm_hadr_availability_replica_states`, the AG dashboard, error log) to see why: lease timeout, health-check timeout from CPU starvation, network partition, loss of quorum or an OS patch. Confirm the new primary and whether databases are synchronised and online. On the client side, check whether the connection string uses the listener or a server name, and whether `MultiSubnetFailover=True` is set for multi-subnet listeners.

Fix: get the AG healthy: resume suspended data movement, resolve quorum, and fail back only after the root cause is addressed. Fix client strings to use the listener with `MultiSubnetFailover`, and add connection retry logic.

```sql
SELECT replica_server_name, role_desc, synchronization_health_desc
FROM sys.dm_hadr_availability_replica_states s
JOIN sys.availability_replicas r ON r.replica_id = s.replica_id;
```

Prevent: test failover regularly, tune timeouts, and sync logins and jobs.

- Pitfall: forced failover with data loss should be a deliberate decision with RPO sign-off.
- Interview tip: mention quorum and witness design.

### CPU is at 100 percent on the server. How do you find the cause?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/sql/relational-databases/performance/monitoring-performance-by-using-the-query-store -->
Observe: CPU saturation, slow responses. Confirm sqlservr.exe is the consumer and not something else, and whether the pattern is constant or bursty.

Diagnose: find the top CPU consumers from Query Store or `sys.dm_exec_query_stats` ordered by total worker time. Look for a single expensive query, a very frequent cheap one, recompilation storms, missing indexes causing scans, parallelism with `CXPACKET` or `CXCONSUMER` waits, scalar UDFs, or poor plans from stale statistics. Check wait statistics and `sys.dm_exec_requests` for current work.

Fix: tune the top queries: add or fix indexes, correct implicit conversions, update statistics, parameterise ad-hoc SQL (`optimize for ad hoc workloads`). Review `MAXDOP` and cost threshold for parallelism, lifting the default threshold of 5 to something like 25-50 for OLTP.

```sql
SELECT TOP 10 total_worker_time/execution_count AS avg_cpu, execution_count, st.text
FROM sys.dm_exec_query_stats qs CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) st
ORDER BY total_worker_time DESC;
```

Prevent: baseline CPU by query and alert on deviations.

- Pitfall: adding cores raises licence cost and may not address a bad plan.
- Interview tip: say you split "one bad query" from "death by a thousand cuts".

### A reporting query on the OLTP database blocks writers and slows the system. What are your options?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/sql/t-sql/statements/set-transaction-isolation-level-transact-sql -->
Observe: when the report runs, `LCK_M_S` and `LCK_M_X` waits spike and order entry stalls.

Diagnose: the report scans large tables under read committed, taking shared locks that conflict with writers, and may escalate to a table lock. Check the plan for scans and the isolation level used.

Fix: enable READ_COMMITTED_SNAPSHOT so readers see the last committed version without blocking writers, after testing and checking tempdb or PVS capacity. Add covering indexes so the report touches fewer pages, or a nonclustered columnstore index for analytic scans. Better still, move reporting to a readable secondary of an availability group or a replicated warehouse.

```sql
ALTER DATABASE Shop SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE;
```

Prevent: schedule heavy reports off-peak and set resource governor limits.

- Pitfall: `NOLOCK` on the report permits dirty and inconsistent reads, and can skip or duplicate rows.
- Interview tip: offer RCSI as the principled replacement for NOLOCK.

### A restore is needed after someone deleted rows by mistake at 14:05. How do you recover?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/sql/relational-databases/backup-restore/recovery-models-sql-server -->
Observe: data missing, the time of the mistake known, the production database still online and serving.

Diagnose: confirm the recovery model is FULL and that an unbroken chain exists: last full backup, differential and every log backup up to 14:05. Check backup history in `msdb`.

Fix: do not overwrite production. Restore a copy under a new name: full backup `WITH NORECOVERY`, the latest differential, then log backups, the last with `STOPAT = '2026-12-18 14:04:30'` and `RECOVERY`. Then copy the missing rows back into production with a controlled script and verify with the business.

```sql
RESTORE LOG ShopCopy FROM DISK = N'Shop_1405.trn'
WITH STOPAT = '2026-12-18 14:04:30', RECOVERY;
```

Prevent: test restores routinely, keep log backups frequent, use `CHECKSUM`, restrict direct data modification, and wrap manual changes in transactions with verification before commit.

- Pitfall: a backup that has never been restored is only a hope.
- Interview tip: stress time-zone and `STOPAT` precision and restoring to a side copy first.

### Queries sometimes get slow because of huge memory grants, and other queries wait on RESOURCE_SEMAPHORE. What do you do?
<!-- level: advanced; kind: scenario; ref: https://learn.microsoft.com/sql/relational-databases/performance/execution-plans -->
Observe: `RESOURCE_SEMAPHORE` waits, queries queued while the server has memory, and some plans show large granted memory with little used, or spills to tempdb.

Diagnose: query `sys.dm_exec_query_memory_grants` to see requested, granted and used memory. Inspect plans for oversized sorts and hashes, overestimated row counts, parameter-sensitive variation and wide columns (grants scale with column size, particularly large `varchar`). Underestimates instead cause spills.

Fix: improve cardinality with statistics updates, better indexes (so sorts are avoided), narrower selected columns, and fix parameter sniffing. Use Query Store hints with `MAX_GRANT_PERCENT` or Resource Governor workload limits for specific offenders. SQL Server 2022 memory grant feedback (including percentile and persisted feedback) can self-correct repeated queries.

```sql
SELECT session_id, requested_memory_kb, granted_memory_kb, used_memory_kb
FROM sys.dm_exec_query_memory_grants;
```

Prevent: monitor grant waits and avoid `SELECT *` into sorts.

- Pitfall: adding memory merely allows more waste.
- Interview tip: connect grants to estimates and row width.

### A nightly ETL load takes longer each month and now overlaps business hours. How do you improve it?
<!-- level: intermediate; kind: scenario; ref: https://learn.microsoft.com/sql/relational-databases/partitions/partitioned-tables-and-indexes -->
Observe: duration trending up with data volume, heavy log writes, blocking against morning users, and a full-table reload or large single-transaction updates.

Diagnose: profile each step to find the dominant one. Typical causes: row-by-row processing, full reloads when only deltas changed, updates and deletes of millions of rows in one transaction, many indexes maintained during load, and statistics not updated afterward. Look at waits during the load (`WRITELOG`, `PAGEIOLATCH`, `LCK_M_*`).

Fix: load incrementally using change tracking, CDC or a watermark column. Use set-based statements and bulk insert with minimal logging into staging tables (heap with `TABLOCK`, in BULK_LOGGED or SIMPLE where policy allows). Batch large deletes into chunks of about 5,000 rows to avoid escalation. Partition the target and use partition switching to publish data atomically. Disable or drop nonessential indexes before big loads and rebuild afterward, then update statistics.

```sql
INSERT INTO dbo.Fact WITH (TABLOCK) SELECT ... FROM stg.Fact;
```

Prevent: track duration per step and alert on drift.

- Pitfall: partition switching needs matching structures and constraints.
- Interview tip: always ask whether a full reload is truly required.
