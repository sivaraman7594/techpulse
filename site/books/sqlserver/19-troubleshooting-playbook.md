<!-- part: Troubleshooting -->
# Troubleshooting Playbook
> Step-by-step flowcharts and queries for the five incidents you will meet most: slow queries, blocking, deadlocks, a full transaction log and high CPU.

## General approach
1. **Define the symptom** precisely: which query, since when, who is affected, what changed (deployment, data growth, failover, patch, config).
2. **Check the basics**: is the instance up, is the disk full, are there errors in the error log and Azure metrics?
3. **Find where time goes**: current activity, then waits, then the specific statements.
4. **Change one thing at a time**, record before and after, and keep a rollback path.
5. **Find the root cause** after mitigation: a forced plan or restart that fixes the symptom is not a fix.

First-look query for live activity:

```sql
SELECT r.session_id, r.status, r.command, r.wait_type, r.wait_time,
       r.blocking_session_id, r.cpu_time, r.logical_reads,
       DB_NAME(r.database_id) AS db, s.program_name, s.login_name,
       SUBSTRING(t.text, r.statement_start_offset / 2 + 1,
         (CASE WHEN r.statement_end_offset = -1 THEN LEN(t.text) * 2
               ELSE r.statement_end_offset END - r.statement_start_offset) / 2 + 1) AS stmt
FROM sys.dm_exec_requests AS r
JOIN sys.dm_exec_sessions AS s ON s.session_id = r.session_id
CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) AS t
WHERE r.session_id <> @@SPID AND s.is_user_process = 1
ORDER BY r.cpu_time DESC;
```

## Playbook 1: A query is slow
```mermaid
flowchart TD
    A["Query is slow"] --> B{"Slow only sometimes or for some parameters?"}
    B -- "yes" --> C["Compare good and bad plans in Query Store: parameter sniffing?"]
    B -- "no, always slow" --> D{"Waiting or running?"}
    D -- "waiting (LCK_M)" --> E["Go to blocking playbook"]
    D -- "waiting (PAGEIOLATCH, RESOURCE_SEMAPHORE)" --> F["Check I/O, missing index, memory grant"]
    D -- "running (CPU)" --> G["Capture actual plan"]
    G --> H{"Estimated rows close to actual?"}
    H -- "no" --> I["Update statistics, fix estimation blind spots"]
    H -- "yes" --> J["Look for scans, lookups, sorts, non-sargable predicates"]
    C --> K["Fix: PSP, recompile, rewrite, or force plan"]
    I --> L["Re-test with logical reads"]
    J --> L
```

Steps:
1. Get the **actual plan** and `SET STATISTICS IO, TIME ON`.
2. Compare **estimated and actual rows**; the first large divergence is the lead.
3. Check for **implicit conversion** warnings, scans on large tables, key lookups on many rows, spills, and big sorts.
4. Check **statistics** freshness (`sys.dm_db_stats_properties`) and update with a bigger sample if skewed.
5. Review **indexes**: add a covering or properly ordered index, but consult usage stats first.
6. If the query changed after a deployment or upgrade, look at **Query Store regressions** and force the previous plan temporarily.
7. Check whether the **client** is the bottleneck: `ASYNC_NETWORK_IO` means the app consumes rows slowly.
8. Confirm with logical reads and duration under a realistic cache state.

## Playbook 2: Blocking
```mermaid
flowchart TD
    A["Sessions waiting on LCK_M"] --> B["Find head blocker: blocking_session_id with no block of its own"]
    B --> C{"Head blocker status"}
    C -- "running a long statement" --> D["Tune the statement: index, batch, rewrite"]
    C -- "sleeping with open transaction" --> E["Application did not commit: fix app, kill session if urgent"]
    C -- "waiting on something else (I/O, network)" --> F["Resolve that wait first"]
    D --> G["Longer term: RCSI, shorter transactions, lock escalation review"]
    E --> G
    F --> G
```

```sql
-- Blocking chains and head blockers
SELECT r.session_id, r.blocking_session_id, r.wait_type, r.wait_resource, r.wait_time
FROM sys.dm_exec_requests AS r WHERE r.blocking_session_id <> 0;

-- Open transactions that may be holding locks while idle
SELECT s.session_id, s.login_name, s.program_name, s.status,
       t.transaction_begin_time, DATEDIFF(SECOND, t.transaction_begin_time, SYSDATETIME()) AS age_s
FROM sys.dm_tran_session_transactions AS st
JOIN sys.dm_tran_active_transactions AS t ON t.transaction_id = st.transaction_id
JOIN sys.dm_exec_sessions AS s ON s.session_id = st.session_id
ORDER BY t.transaction_begin_time;
```

Mitigation: ask the owner or application team to commit or roll back; as a last resort `KILL <session_id>` (rollback may take as long as the work done; check with `KILL n WITH STATUSONLY`). Prevention: enable RCSI, add indexes to cut rows locked, keep transactions short, batch big updates, avoid calling external services inside transactions, and review lock escalation.

## Playbook 3: Deadlocks
```mermaid
flowchart TD
    A["Error 1205 reported"] --> B["Pull deadlock graph from system_health"]
    B --> C["Identify the two statements and the resources (keys, pages)"]
    C --> D{"Same objects in opposite order?"}
    D -- "yes" --> E["Standardize access order"]
    D -- "no" --> F{"Scan locking extra rows or S then X conversion?"}
    F -- "scan" --> G["Add or fix index"]
    F -- "conversion" --> H["Use UPDLOCK or single UPDATE"]
    E --> I["Add retry for 1205 in the app"]
    G --> I
    H --> I
```

Read the graph: **process nodes** (spids, statements, isolation level, input buffer), **resource nodes** (keylock, pagelock with index names), **owner** and **waiter** edges, and the **victim**. Fixes ranked by effect: shorter transactions, consistent object order, supporting indexes, RCSI to remove reader-writer deadlocks, then hints. Always add **retry on 1205** since deadlocks cannot be fully eliminated under load. Turning on trace flag 1222 is no longer needed because system_health captures the graph.

## Playbook 4: Transaction log is full (error 9002)
```mermaid
flowchart TD
    A["Error 9002 log full or log growing"] --> B["Query log_reuse_wait_desc"]
    B --> C{"Value"}
    C -- "LOG_BACKUP" --> D["Take log backup, fix schedule, check job failures"]
    C -- "ACTIVE_TRANSACTION" --> E["Find oldest open transaction; commit, roll back, or kill"]
    C -- "AVAILABILITY_REPLICA" --> F["Fix lagging or disconnected replica"]
    C -- "REPLICATION" --> G["Fix log reader agent or remove stale publication"]
    C -- "ACTIVE_BACKUP_OR_RESTORE" --> H["Wait or check the backup job"]
    D --> I["If disk is full: add space or move a log file first"]
    E --> I
    F --> I
    G --> I
```

```sql
SELECT name, recovery_model_desc, log_reuse_wait_desc FROM sys.databases WHERE name = N'Shop';
DBCC OPENTRAN (Shop);   -- oldest active transaction
SELECT * FROM sys.dm_db_log_space_usage;
```

Immediate steps: free or add disk space so the log can grow (the database may be read-only for writes until it can log). Then address the wait reason. After the cause is fixed and the log has truncated, only shrink if it grew abnormally, then size it properly once; repeated shrink and growth causes VLF fragmentation. Do **not** flip to SIMPLE recovery and back as a routine; it breaks the chain and loses point-in-time recovery. Prevention: regular log backups, alerts on log use above 70 percent, size for index maintenance and loads, batching, and ADR for long transactions.

## Playbook 5: High CPU
```mermaid
flowchart TD
    A["High CPU on server"] --> B{"Is it SQL Server process?"}
    B -- "no" --> C["Find and fix other process (antivirus, backups, agents)"]
    B -- "yes" --> D["Top queries by CPU: Query Store or dm_exec_query_stats"]
    D --> E{"One query or many?"}
    E -- "one regression" --> F["Compare plans, force good plan, fix root cause"]
    E -- "many small" --> G["Check compile rate, plan cache bloat, missing indexes"]
    D --> H{"Parallelism waits and MAXDOP / cost threshold set?"}
    H --> I["Adjust MAXDOP and cost threshold for parallelism"]
```

```sql
SELECT TOP (10)
       qs.total_worker_time / qs.execution_count AS avg_cpu_us,
       qs.total_worker_time, qs.execution_count,
       DB_NAME(st.dbid) AS db,
       SUBSTRING(st.text, qs.statement_start_offset / 2 + 1,
         (CASE WHEN qs.statement_end_offset = -1 THEN LEN(st.text) * 2
               ELSE qs.statement_end_offset END - qs.statement_start_offset) / 2 + 1) AS stmt
FROM sys.dm_exec_query_stats AS qs
CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) AS st
ORDER BY qs.total_worker_time DESC;
```

Checklist:
- Confirm via OS counters or Azure `cpu_percent` that SQL Server is the consumer and whether it is sustained.
- Look at `SOS_SCHEDULER_YIELD` and runnable task counts (`sys.dm_os_schedulers.runnable_tasks_count`) to confirm CPU pressure.
- Typical culprits: **missing or unusable indexes** (scans, non-sargable predicates), **bad plans** after parameter sniffing or stale statistics, **excessive compilations** (ad hoc SQL without parameters; consider forced parameterization carefully), **scalar functions** or row-by-row logic, **implicit conversions**, runaway reports, and **too much parallelism**.
- Mitigate fast with Query Store plan forcing, a targeted index, or rate limiting through Resource Governor (or scaling up in Azure) while you work on the root cause.
- Prevent with Query Store baselines, alerting on CPU, load testing and regular index and statistics review.

## Other quick diagnostics
| Symptom | First check |
|---|---|
| Timeouts after a failover | Retry logic, connection pool pre-ping, AG listener settings |
| Tempdb full | Version store (open transactions), spills, large sorts, `sys.dm_db_session_space_usage` |
| Disk latency | `sys.dm_io_virtual_file_stats`, `PAGEIOLATCH` and `WRITELOG` waits |
| Cannot connect | Service status, port and firewall, login failures in error log, Azure firewall or private endpoint |
| Database "suspect" or corruption errors | Do not detach; restore from backup, run CHECKDB, never repair with data loss unless unavoidable |
| Sudden regression after upgrade | Query Store regression report, compatibility level, force old plan |

## After the incident
Write a short post-mortem: timeline, root cause, detection gap, fix and prevention. Add alerts (log space, blocked process threshold, deadlock counts, long transactions, backup age), baseline waits and top queries so the next investigation starts with comparison data instead of guesses.

## Key points
- Work in order: symptom, basic health, where time goes (waits and activity), statement, root cause.
- Slow queries: compare estimated and actual rows first, then indexes, statistics and sniffing.
- Blocking: find the head blocker and why it is slow or idle in a transaction.
- Deadlocks: read the system_health graph, fix ordering and indexes, and always retry on 1205.
- Log full: read log_reuse_wait_desc and fix that cause; do not shrink or switch to SIMPLE as a reflex.
- High CPU: identify top CPU queries via Query Store or DMVs, then fix plans, indexes or parallelism.
- Mitigate fast with safe, reversible actions, then find the root cause.
- Keep baselines and alerts so incidents are comparisons, not mysteries.

## Quiz
Q: What is the first thing to check when the transaction log is full and growing?
- [ ] Shrink the data file
- [x] log_reuse_wait_desc in sys.databases
- [ ] The number of indexes

Why: It tells you exactly what prevents log truncation, such as a missing log backup or an open transaction.

Q: In a blocking incident, who do you investigate first?
- [ ] The last session blocked
- [x] The head blocker that is not itself blocked
- [ ] The session with highest ID

Why: Everything downstream waits on the head blocker, so resolving it clears the chain.

Q: Which is the best first comparison in a slow-query investigation?
- [ ] Plan file size
- [x] Estimated rows versus actual rows in the actual plan
- [ ] Number of columns

Why: Large estimation errors point to stale statistics, sniffing or blind spots that cause poor plan choices.

Q: Where can you find a deadlock graph without having enabled any trace?
- [ ] The Windows event log only
- [x] The system_health Extended Events session
- [ ] msdb backup history

Why: system_health captures xml_deadlock_report events by default.
