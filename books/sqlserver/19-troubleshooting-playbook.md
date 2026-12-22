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

## Going deeper

### A head-blocker query that reads like a report
The basic blocking query lists victims. This one walks the chain, shows the root, what it is doing and how many sessions wait behind it.

```sql
WITH chain AS (
    SELECT s.session_id, CAST(0 AS int) AS blocker
    FROM sys.dm_exec_sessions s
    WHERE s.session_id IN (SELECT blocking_session_id FROM sys.dm_exec_requests WHERE blocking_session_id <> 0)
      AND s.session_id NOT IN (SELECT session_id FROM sys.dm_exec_requests WHERE blocking_session_id <> 0)
)
SELECT c.session_id AS head_blocker, s.login_name, s.program_name, s.status,
       s.open_transaction_count AS open_tran, s.last_request_end_time,
       (SELECT COUNT(*) FROM sys.dm_exec_requests r WHERE r.blocking_session_id = c.session_id) AS direct_victims,
       t.text AS last_sql
FROM chain c
JOIN sys.dm_exec_sessions s ON s.session_id = c.session_id
LEFT JOIN sys.dm_exec_connections cn ON cn.session_id = c.session_id
OUTER APPLY sys.dm_exec_sql_text(cn.most_recent_sql_handle) t;
```

```text
head_blocker  login_name  program_name  status    open_tran  last_request_end_time  direct_victims  last_sql
57            shop_app    ShopApi       sleeping  1          2026-12-15 09:02:11    14              UPDATE dbo.Stock SET Qty = Qty - 1 WHERE ...
```

A sleeping head blocker with `open_tran = 1` and a last request ended many minutes ago is the classic app bug (no commit, an exception path that skipped it, or a user prompt inside a transaction). Confirm the locks it owns, and what the victims wait on:

```sql
SELECT request_session_id, resource_type, resource_description, request_mode, request_status
FROM sys.dm_tran_locks
WHERE request_session_id IN (57) OR request_status = 'WAIT'
ORDER BY request_session_id;
```

```text
session  resource_type  resource_description  mode  status
57       KEY            (a1b2c3d4e5f6)        X     GRANT
81       KEY            (a1b2c3d4e5f6)        S     WAIT
```

Decode the `%%lockres%%` hash with `SELECT %%lockres%%, * FROM dbo.Stock WITH (NOLOCK) WHERE %%lockres%% = '(a1b2c3d4e5f6)'` if you need the exact row. Set `blocked process threshold (s)` to 20 and capture the `blocked_process_report` event so past incidents leave evidence.

### Slow query: capture without reproducing
When a user says "it was slow at 14:00", the live DMVs are gone. Query Store holds the answer:

```sql
SELECT TOP (10) q.query_id, p.plan_id, rs.count_executions,
       rs.avg_duration / 1000.0 AS avg_ms, rs.avg_cpu_time / 1000.0 AS avg_cpu_ms,
       rs.avg_logical_io_reads AS avg_reads, rsi.start_time, p.is_forced_plan
FROM sys.query_store_runtime_stats rs
JOIN sys.query_store_runtime_stats_interval rsi ON rsi.runtime_stats_interval_id = rs.runtime_stats_interval_id
JOIN sys.query_store_plan p ON p.plan_id = rs.plan_id
JOIN sys.query_store_query q ON q.query_id = p.query_id
WHERE rsi.start_time BETWEEN '2026-12-15 13:45' AND '2026-12-15 14:15'
ORDER BY rs.avg_duration DESC;
```

```text
query_id  plan_id  count_exec  avg_ms  avg_cpu_ms  avg_reads  start_time        is_forced
412       903      1288        5230.4  5101.2      2840112    2026-12-15 14:00  0
412       877      9411        3.1     2.9         118        2026-12-15 12:00  0
```

**How it flows — Query Store plan regression**

```mermaid
flowchart LR
  A["User report<br/>slow at 14:00"]:::input --> B["Query Store runtime stats<br/>filter 13:45 to 14:15"]:::data
  B --> C["Sort by avg_duration<br/>query_id 412"]:::step
  C --> D{"More than one plan_id<br/>for the query?"}:::logic
  D -->|yes| E["Compare plans<br/>877 fast, 903 slow"]:::logic
  D -->|no| F["Check waits and data growth<br/>not a plan problem"]:::step
  E --> G["Mitigate now<br/>sp_query_store_force_plan 412, 877"]:::step
  G --> H["Root cause<br/>sniffing, stats update, dropped index"]:::warn
  H --> I["Permanent fix<br/>PSP, RECOMPILE or OPTIMIZE FOR"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Query Store keeps history, so you can investigate after the fact. Two plans for one query is the signature of a plan flip, which you mitigate by forcing and then fix at the cause.

Same query_id, two plans, 1,700 times slower: parameter sensitivity or a statistics update flipped the plan. Short-term: `EXEC sp_query_store_force_plan 412, 877;` Long-term: PSP optimisation (2022, compat 160), `OPTION (RECOMPILE)` for rarely run variants, or `OPTIMIZE FOR`. Check `sys.query_store_plan_feedback` and `sys.query_store_wait_stats` for corroboration, and note forced plans can fail (`last_force_failure_reason_desc`) after index drops.

### Log full: the 9002 decision table
| `log_reuse_wait_desc` | Cause | Action |
|---|---|---|
| LOG_BACKUP | No log backup since last | Run log backup, check job and chain health |
| ACTIVE_TRANSACTION | Open or long-running transaction (incl. rollback in progress) | `DBCC OPENTRAN`, commit, or kill; remember a rollback in progress also holds the log |
| AVAILABILITY_REPLICA | A replica lags or is suspended | Resume data movement, fix disk or network on the secondary |
| REPLICATION | Log reader behind | Restart agent, drop stale subscription |
| DATABASE_MIRRORING | Legacy mirroring | Remove if unused |
| CHECKPOINT | No checkpoint since last truncation (rare under load) | `CHECKPOINT` |
| OLDEST_PAGE | Indirect checkpoint backlog | Check target recovery time |
| XTP_CHECKPOINT | In-memory OLTP checkpoint | Wait or investigate |

Quantify with the 2017+ DMV:

```sql
SELECT total_log_size_in_bytes / 1048576 AS log_mb, used_log_space_in_percent,
       log_space_in_bytes_since_last_backup / 1048576 AS mb_since_backup
FROM sys.dm_db_log_space_usage;

SELECT COUNT(*) AS vlf_count FROM sys.dm_db_log_info(DB_ID());
```

```text
log_mb  used_pct  mb_since_backup
81920   97.4      79880
vlf_count
2210
```

2,210 VLFs is a fragmentation red flag (aim for under a few hundred): fix by one shrink to small size and regrowth in 4 to 8 GB steps. A big rollback after `KILL` can take as long as the original work, so check `KILL 57 WITH STATUSONLY`; with ADR (on by default in Azure SQL, 2019+ optional) rollback is near instant and the log truncates aggressively even with long transactions, at the cost of the persistent version store.

### High CPU: separating compile cost from execution cost
Many cheap queries can burn CPU through compilation alone.

```sql
SELECT cntr_value FROM sys.dm_os_performance_counters
WHERE counter_name IN ('Batch Requests/sec', 'SQL Compilations/sec', 'SQL Re-Compilations/sec');
-- Sample twice, 10 s apart, and subtract
```

```text
Batch Requests/sec   4210
SQL Compilations/sec 1980
SQL Re-Compilations/sec 45
```

**How it flows — compile cost versus execution cost**

```mermaid
flowchart TD
  A["High CPU"]:::warn --> B["Sample perf counters twice<br/>Batch Requests and Compilations per sec"]:::step
  B --> C{"Compilations above<br/>10 percent of batches?"}:::logic
  C -->|yes| D["Ad hoc literal SQL<br/>query_hash with many variants"]:::warn
  D --> E["Parameterize in the app<br/>forced parameterization last"]:::output
  C -->|no| F{"CPU time much larger<br/>than elapsed time?"}:::logic
  F -->|yes| G["Too much parallelism<br/>cost threshold 40-50, MAXDOP"]:::step
  F -->|no| H["Top queries by worker time<br/>fix plans and indexes"]:::step
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Many cheap queries can burn CPU in the compiler alone. Separate compile load, parallel overhead and genuinely expensive execution before choosing a fix.

Rule of thumb: compilations above 10 percent of batch requests are suspicious; here it is 47 percent, typically unparameterised ad hoc SQL. Check the plan cache composition and duplicates:

```sql
SELECT objtype, cacheobjtype, COUNT(*) AS plans, SUM(size_in_bytes) / 1048576 AS mb,
       SUM(CASE WHEN usecounts = 1 THEN 1 ELSE 0 END) AS single_use
FROM sys.dm_exec_cached_plans GROUP BY objtype, cacheobjtype ORDER BY mb DESC;

SELECT TOP (5) query_hash, COUNT(*) AS variants
FROM sys.dm_exec_query_stats GROUP BY query_hash HAVING COUNT(*) > 20 ORDER BY variants DESC;
```

Many variants per `query_hash` confirm literal-distinct statements; fix in the app (parameters) before reaching for forced parameterization. Also verify CPU is not an artifact of parallelism: a query with CPU time several times its elapsed time is parallel, and with a low cost threshold (default 5) trivial queries go parallel; set `cost threshold for parallelism` to about 40 to 50 and `MAXDOP` to at most the cores of one NUMA node (up to 8) as a starting point. Runnable queue check:

```sql
SELECT scheduler_id, current_tasks_count, runnable_tasks_count, work_queue_count
FROM sys.dm_os_schedulers WHERE status = 'VISIBLE ONLINE';
```

Consistent `runnable_tasks_count` above 1 to 2 per scheduler means real CPU saturation.

### Cannot connect and "suspect" databases
Triage connection issues from outside in:

```mermaid
flowchart LR
    A["Client"] --> B["DNS resolves?"]
    B --> C["Port reachable (1433)?"]
    C --> D["TLS and certificate trusted?"]
    D --> E["Login accepted?"]
    E --> F["Database online and user mapped?"]
```

Tools: `Test-NetConnection server -Port 1433`, read the SQL error log (`EXEC sys.sp_readerrorlog 0, 1, N'Login failed'`) where state codes explain failures (state 5 unknown login, 8 wrong password, 38 database cannot be opened, 58 SQL auth not enabled). Error 18456 to the client hides the state on purpose; the log is where you read it. For `SUSPECT` or `RECOVERY_PENDING`, first check disk space and file access (permissions after an account change), as that is the most common cause, not corruption. Only after backups and a tail-log attempt consider `DBCC CHECKDB ... REPAIR_ALLOW_DATA_LOSS`, which can silently delete rows and bypasses constraints.

**How it flows — database suspect or corruption errors**

```mermaid
flowchart TD
  A["Database SUSPECT<br/>or error 823 824 825"]:::warn --> B{"Disk space and file<br/>permissions OK?"}:::logic
  B -->|no| C["Fix disk or account access<br/>set ONLINE again"]:::step
  B -->|yes| D["Take tail-log backup<br/>if log is readable"]:::data
  D --> E["Restore from last good backup<br/>plus logs"]:::step
  E --> F["DBCC CHECKDB on result<br/>and on source storage"]:::logic
  F --> G["Service restored"]:::output
  D -.->|no usable backup| H["REPAIR_ALLOW_DATA_LOSS<br/>last resort, may delete rows"]:::warn
  H --> F
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Rule out simple causes such as full disks or permissions first, then prefer restore over repair. Repair with data loss is only for when no backup exists.

### Corruption quick facts
```sql
SELECT DB_NAME(database_id) AS db, file_id, page_id, event_type, error_count, last_update_date
FROM msdb.dbo.suspect_pages;
```

Error 823 is a hard I/O failure, 824 a logical consistency failure (checksum mismatch), 825 a read retry that eventually succeeded (an early warning of failing storage: act on it). For AG databases, automatic page repair may heal a page from a replica; see `sys.dm_hadr_auto_page_repair`.

### Time-boxed triage template
- Minute 0 to 5: scope and basics (errors, disk, last change), live activity query.
- Minute 5 to 15: waits delta, blocking, log space, top CPU. Decide category.
- Minute 15 to 30: mitigate with reversible action (force plan, kill head blocker, add space, scale up in Azure) and communicate.
- After: root cause, post-mortem, alert.

### Version notes
- 2016+: Query Store; 2017 automatic plan correction; 2019 `sys.dm_exec_query_plan_stats` (last actual plan, `LAST_QUERY_PLAN_STATS`) and lightweight profiling, which helps capture the actual plan of a running query via `sys.dm_exec_query_statistics_xml`.
- 2022: Query Store on by default for new databases, and on readable secondaries; Query Store hints.
- 2025: improved optimized locking reduces lock memory and blocking; check `sys.databases.is_optimized_locking_on`.
- Azure SQL: Intelligent Insights and automatic tuning can detect regressions; `sys.dm_exec_requests` still works, but there is no error log file access, use portal diagnostics and `sys.event_log` in master.

### Interview angles
- "Production is down, what do you do in the first five minutes?" Communicate, check what changed, look at activity and waits, choose a reversible mitigation; avoid restarting because it destroys evidence (plan cache, DMVs).
- "How do you prove it is not SQL Server?" Waits show `ASYNC_NETWORK_IO`, low CPU, short server-side duration versus long client time.
- "Why is a killed session still there?" It is rolling back; watch with `STATUSONLY`, and do not restart the service as that only repeats the rollback in recovery.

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

Q: SQL Compilations/sec is about half of Batch Requests/sec and CPU is high. What is the most likely cause?
- [ ] Too few tempdb files
- [x] Unparameterized ad hoc SQL causing constant compilation and plan cache bloat
- [ ] A missing log backup

Why: A healthy system compiles a small fraction of batches; a high ratio points to literal-distinct statements.

Q: You KILL a session and it stays in KILLED/ROLLBACK state. What should you do?
- [ ] Restart the SQL Server service immediately
- [x] Monitor with KILL n WITH STATUSONLY and wait, since the rollback must complete
- [ ] Switch the database to SIMPLE recovery

Why: Rollback takes roughly as long as the work done, and restarting only repeats it during recovery (ADR makes it near instant).
