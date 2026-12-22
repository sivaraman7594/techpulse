<!-- part: Transactions and Concurrency -->
# Transactions and the Transaction Log
> Every change is protected by a transaction and recorded in a write-ahead log, which delivers atomicity, durability and crash recovery.

## ACID
A **transaction** is a unit of work that either completes entirely or not at all.

| Property | Meaning | How SQL Server provides it |
|---|---|---|
| Atomicity | All or nothing | Log records allow undo of incomplete work |
| Consistency | Data moves between valid states | Constraints, triggers, your logic |
| Isolation | Concurrent transactions do not see partial work | Locking or row versioning |
| Durability | Committed work survives a crash | Log hardened to disk at commit |

Transaction modes:
- **Autocommit** (default): each statement is its own transaction.
- **Explicit**: `BEGIN TRAN` ... `COMMIT` / `ROLLBACK`.
- **Implicit**: `SET IMPLICIT_TRANSACTIONS ON` starts a transaction automatically; rarely a good idea.

```sql
SET XACT_ABORT ON;
BEGIN TRAN;
    UPDATE dbo.Account SET Balance = Balance - 100 WHERE AccountId = 1;
    UPDATE dbo.Account SET Balance = Balance + 100 WHERE AccountId = 2;
COMMIT;
```

`@@TRANCOUNT` tracks nesting. Nested `BEGIN TRAN` only increments the counter; only the outermost `COMMIT` really commits, and any `ROLLBACK` rolls back everything. Savepoints (`SAVE TRAN name`) allow partial rollback.

**How it flows — a transfer transaction, success and failure**

```mermaid
flowchart LR
  A["BEGIN TRAN<br/>@@TRANCOUNT = 1"]:::input --> B["UPDATE debit<br/>AccountId 1: -100"]:::step
  B --> C["UPDATE credit<br/>AccountId 2: +100"]:::step
  C --> D{"Any error?<br/>XACT_ABORT ON"}:::logic
  D -->|no| E["COMMIT<br/>commit record hardened to log"]:::data
  E --> F["Both changes visible, locks released"]:::output
  D -->|yes| G["Automatic ROLLBACK<br/>log records undo the debit"]:::warn
  G --> H["Neither change persists<br/>no open transaction left"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Both updates succeed together or fail together; XACT_ABORT makes a runtime error roll the whole transaction back instead of leaving it open.

## Write-ahead logging
SQL Server uses **write-ahead logging (WAL)**: a log record describing a change must reach durable storage before the changed data page is written to the data file. The commit itself is complete when the commit log record is hardened.

```mermaid
sequenceDiagram
    participant Client
    participant Buffer as Buffer pool
    participant LogBuf as Log buffer
    participant LogFile as Log file
    participant DataFile as Data file
    Client->>Buffer: UPDATE modifies page (dirty)
    Buffer->>LogBuf: Write log record
    Client->>LogBuf: COMMIT
    LogBuf->>LogFile: Flush (harden)
    LogFile-->>Client: Commit acknowledged
    Buffer->>DataFile: Checkpoint or lazy writer later
```

Consequences:
- Commit speed is bounded by **log write latency** (`WRITELOG` waits). Put the log on fast, low-latency storage.
- Data pages can be written to disk before or after commit; recovery sorts it out.
- Many small transactions each force a flush; batching work in a transaction reduces log flushes, while very long transactions hold locks and block log truncation.
- **Delayed durability** (`DELAYED_DURABILITY = ALLOWED/FORCED`) lets commits return before the flush, trading possible loss of the last moments for throughput.
- Accelerated database recovery (ADR) uses a persistent version store to make rollback and recovery near-instant and lets the log truncate despite long transactions. It is on by default in Azure SQL and available on-premises from 2019.

## Log structure and LSNs
The log is a sequence of records identified by **log sequence numbers (LSNs)**, stored in virtual log files (VLFs) that are reused in a circular way. A VLF can be reused only once it is no longer needed, which is called **truncation**. Truncation marks VLFs reusable; it does not shrink the file.

Reasons the log cannot truncate show in `sys.databases.log_reuse_wait_desc`:

| Value | Meaning |
|---|---|
| LOG_BACKUP | Waiting for a log backup (full/bulk-logged recovery) |
| ACTIVE_TRANSACTION | An open transaction pins the log |
| REPLICATION | Replication reader has not caught up |
| AVAILABILITY_REPLICA | Secondary has not yet received or hardened the log |
| CHECKPOINT | Waiting on a checkpoint |
| ACTIVE_BACKUP_OR_RESTORE | A backup is running |

```sql
SELECT name, recovery_model_desc, log_reuse_wait_desc FROM sys.databases;
DBCC SQLPERF(LOGSPACE);
```

**How it flows — why the log will not truncate**

```mermaid
flowchart TD
  A["Log file growing or full<br/>error 9002"]:::warn --> B["Query log_reuse_wait_desc<br/>sys.databases"]:::step
  B --> C{"Wait reason?"}:::logic
  C -->|LOG_BACKUP| D["FULL recovery, no log backups<br/>run BACKUP LOG on a schedule"]:::data
  C -->|ACTIVE_TRANSACTION| E["Open transaction pins old VLFs<br/>find it with DBCC OPENTRAN, commit or kill"]:::data
  C -->|AVAILABILITY_REPLICA or REPLICATION| F["Secondary or reader behind<br/>fix lag or connectivity"]:::data
  D --> G["VLFs marked reusable<br/>truncation, file does not shrink"]:::output
  E --> G
  F --> G
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The wait reason names what still needs the old log records; remove that cause and the VLFs become reusable on their own.

## Recovery models
| Model | Log behaviour | Point-in-time restore |
|---|---|---|
| FULL | Log retained until backed up | Yes |
| BULK_LOGGED | Like full, but bulk operations minimally logged | Limited |
| SIMPLE | Log truncated automatically at checkpoint | No (only to the last full or differential) |

FULL is the production default and requires regular log backups; a database in FULL with no log backups grows its log forever, a top cause of "log full" outages. SIMPLE is fine for dev, test and data that can be reloaded. Switching to SIMPLE as a log-full "fix" breaks the backup chain and forfeits point-in-time recovery.

**How it flows — recovery model and the log lifecycle**

```mermaid
flowchart LR
  A["Transactions<br/>write log records"]:::input --> B["Active log<br/>VLFs in use"]:::data
  B --> C{"Recovery model?"}:::logic
  C -->|SIMPLE| D["Checkpoint truncates<br/>no log backups, no point-in-time"]:::step
  C -->|FULL or BULK_LOGGED| E["BACKUP LOG<br/>copies records to backup file"]:::step
  E --> F["VLFs truncated and reusable<br/>chain allows point-in-time restore"]:::output
  D --> G["Reusable VLFs"]:::output
  C -.->|FULL and no log backup| W["Log grows until disk is full"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The recovery model decides what frees log space: a checkpoint in SIMPLE, a log backup in FULL; skip it in FULL and the log never empties.

## Checkpoints and crash recovery
A **checkpoint** writes dirty pages to disk, reducing recovery time. Automatic checkpoints are driven by the **recovery interval**; modern versions use **indirect checkpoints** (target recovery time, default 60 seconds for new databases) which track dirty pages continuously and give predictable recovery.

On startup, each database goes through **crash recovery** in three phases:

```mermaid
flowchart TD
    A["Start: find last checkpoint"] --> B["Analysis: determine dirty pages and active transactions"]
    B --> C["Redo: reapply logged changes to pages"]
    C --> D["Undo: roll back uncommitted transactions"]
    D --> E["Database online"]
```

- **Analysis** scans the log from the last checkpoint to build the dirty page table and active transaction list.
- **Redo** (roll forward) reapplies changes, including those from uncommitted transactions, to restore the exact crash-time state.
- **Undo** (roll back) reverses the transactions that never committed.

The database shows as "In recovery" until finished; with ADR, undo happens in the background and the database opens quickly.

## Minimal logging and bulk operations
Some operations log less (only page allocations) under SIMPLE or BULK_LOGGED recovery: `INSERT ... SELECT` with `TABLOCK` into a heap or empty table, `BULK INSERT`, index builds, and trace flag-independent changes in modern versions. Minimal logging speeds loads, but still protects consistency. Always test the exact conditions.

## Log management best practices
- Take **log backups** frequently (every 5 to 15 minutes in busy systems) in FULL recovery.
- Size the log for the longest transaction, index rebuilds and loads; avoid repeated autogrowth.
- Keep VLF count modest (hundreds, not tens of thousands).
- Never shrink the log routinely; investigate why it grew.
- Batch large modifications (for example 5,000 to 50,000 rows per transaction) so locks and log are bounded.
- Monitor `WRITELOG` waits and log file write latency.
- Keep transactions short; never wait for user input inside one.

```sql
-- Batched delete keeps the log and locks small
WHILE 1 = 1
BEGIN
    DELETE TOP (10000) FROM dbo.AuditLog WHERE CreatedAt < DATEADD(DAY, -90, SYSUTCDATETIME());
    IF @@ROWCOUNT = 0 BREAK;
END;
```

## Common mistakes
- FULL recovery without log backups, so the log fills the disk.
- Switching recovery models as a quick fix.
- Leaving a transaction open (for example in a forgotten SSMS window) so the log cannot truncate.
- Assuming nested transactions can be partly committed.
- Not using `SET XACT_ABORT ON` so errors leave open transactions.
- Putting data and log on the same slow volume.

## Going deeper

### Watching the log on a real server
Start with where the log stands and what is holding it:

```sql
SELECT d.name, d.recovery_model_desc, d.log_reuse_wait_desc,
       ls.total_log_size_in_bytes / 1048576 AS log_mb,
       ls.used_log_space_in_percent
FROM sys.databases AS d
CROSS APPLY sys.dm_db_log_space_usage() AS ls   -- current database only
WHERE d.database_id = DB_ID();
```

```text
name  recovery_model_desc  log_reuse_wait_desc  log_mb  used_log_space_in_percent
Shop  FULL                 LOG_BACKUP           61440   97.3
```

`sys.dm_db_log_space_usage` is per database; for all databases use `DBCC SQLPERF(LOGSPACE)` or loop. Find the oldest active transaction, the usual culprit behind `ACTIVE_TRANSACTION`:

```sql
SELECT s.session_id, s.login_name, s.status, s.last_request_end_time,
       at.transaction_begin_time, DATEDIFF(MINUTE, at.transaction_begin_time, SYSDATETIME()) AS open_min,
       dt.database_transaction_log_bytes_used / 1024 AS log_kb
FROM sys.dm_tran_active_transactions AS at
JOIN sys.dm_tran_session_transactions AS st ON st.transaction_id = at.transaction_id
JOIN sys.dm_exec_sessions AS s ON s.session_id = st.session_id
JOIN sys.dm_tran_database_transactions AS dt ON dt.transaction_id = at.transaction_id
WHERE dt.database_id = DB_ID()
ORDER BY at.transaction_begin_time;
```

`DBCC OPENTRAN` gives the oldest one in a single line. A sleeping session with `open_min` of 400 and tiny `log_kb` still pins the log, because truncation is limited by the *oldest* active LSN, not by the size of the transaction.

### Reading the log itself
`sys.fn_dblog` is undocumented but invaluable for experiments on a test box:

```sql
CHECKPOINT;   -- in SIMPLE recovery, clears older records
BEGIN TRAN;
    UPDATE dbo.Account SET Balance = Balance + 1 WHERE AccountId = 1;
SELECT [Current LSN], Operation, Context, AllocUnitName, [Log Record Length]
FROM sys.fn_dblog(NULL, NULL);
ROLLBACK;
```

```text
Current LSN             Operation          Context          AllocUnitName            Length
00000030:000001c8:0001  LOP_BEGIN_XACT     LCX_NULL         NULL                     96
00000030:000001c8:0002  LOP_MODIFY_ROW     LCX_CLUSTERED    dbo.Account.PK_Account   100
```

One logical update produced a 100-byte `LOP_MODIFY_ROW` record plus begin and commit records; a row insert logs the entire row, an update logs only changed bytes if the row is not moved. Each record carries the previous LSN of its transaction, which is how rollback walks backward. An in-place update of a fixed-width column logs far less than a delete plus insert, one reason `UPDATE ... SET col = col` patterns can matter. Keep in mind that rollback writes **compensation log records** (CLRs), so a rollback of a 10 GB change can itself generate close to 10 GB of log and take about as long as the original work (with ADR it is near-instant).

### VLFs and autogrowth
The log is carved into VLFs on each growth. Modern rule (2014+): growth under 64 MB creates 4 VLFs, 64 MB to 1 GB creates 8, over 1 GB creates 16. A log grown in many 1 MB steps can end with tens of thousands of VLFs, slowing startup recovery, restore and log backups.

```sql
SELECT COUNT(*) AS vlf_count, SUM(vlf_size_mb) AS total_mb,
       SUM(CASE WHEN vlf_active = 1 THEN 1 ELSE 0 END) AS active_vlfs
FROM sys.dm_db_log_info(DB_ID());
```

Rules of thumb: pre-size the log (for example 8 GB, then grow in 4 to 8 GB chunks), set autogrowth in fixed MB not percent, and keep VLFs under roughly 500 to 1,000. To repair a bloated count: take a log backup, `DBCC SHRINKFILE` the log to a small size, then regrow it once to the target. Instant file initialization does **not** apply to log files (except in the 2022 case of growth increments up to 64 MB), so a big autogrowth stalls every writer while zeroing; this is why many threads show `LOGBUFFER` or `WRITELOG` spikes during growth.

### Commit latency numbers
- A healthy log disk commits in under 1 ms (NVMe, Azure Premium SSD v2 and Ultra) to 2 to 5 ms (older SAN). Anything above 10 ms average write latency in `sys.dm_io_virtual_file_stats` (`io_stall_write_ms / num_of_writes` for the log file) is a red flag.
- One session doing single-row autocommit inserts is limited to roughly 1 / latency commits per second: at 2 ms, about 500 per second. Wrapping 1,000 inserts in one transaction can turn 2 seconds of runtime into 50 ms.
- The log buffer is 60 KB; the log flushes when it fills or when a commit asks. Many concurrent commits are *group committed* into one flush.
- Always On synchronous replicas add the round trip to the secondary's hardening to the commit (`HADR_SYNC_COMMIT` wait).

```sql
SELECT DB_NAME(vfs.database_id) AS db, mf.type_desc,
       vfs.io_stall_write_ms * 1.0 / NULLIF(vfs.num_of_writes, 0) AS avg_write_ms
FROM sys.dm_io_virtual_file_stats(NULL, NULL) AS vfs
JOIN sys.master_files AS mf ON mf.database_id = vfs.database_id AND mf.file_id = vfs.file_id
WHERE mf.type_desc = 'LOG';
```

### Delayed durability and ADR in practice
```sql
ALTER DATABASE Shop SET DELAYED_DURABILITY = ALLOWED;
BEGIN TRAN; INSERT dbo.Click(Url) VALUES (N'/home');
COMMIT WITH (DELAYED_DURABILITY = ON);   -- returns before the flush
EXEC sys.sp_flush_log;                   -- force hardening when needed
```
Loss window: up to the unflushed 60 KB buffer, typically milliseconds to a second, on a crash or failover. Never use it for financial or order data; it suits click streams and staging. Delayed durability does not weaken consistency; the database recovers cleanly, only the last transactions vanish.

Accelerated database recovery changes three things: the **persistent version store** (PVS) holds row versions in the user database; **sLog** tracks only non-versioned operations; and recovery redoes from the last checkpoint without a long undo. Enable it with `ALTER DATABASE Shop SET ACCELERATED_DATABASE_RECOVERY = ON`. Watch `sys.dm_tran_persistent_version_store_stats` for `persistent_version_store_size_kb`; if a long-running snapshot transaction prevents cleanup, `log_reuse_wait_desc` can show `ACTIVE_TRANSACTION` or the PVS grows, so monitor it as you would tempdb's version store. Since SQL Server 2022 the PVS cleaner is parallel and it can be stored in a dedicated filegroup (`PERSISTENT_VERSION_STORE_FILEGROUP`).

```mermaid
flowchart LR
    A["Long transaction runs"] --> B{"ADR enabled?"}
    B -- "no" --> C["Log pinned until commit"]
    B -- "yes" --> D["Log truncates, PVS keeps versions"]
    C --> E["Rollback replays CLRs, minutes or hours"]
    D --> F["Rollback is a version flip, near instant"]
```

### Minimal logging conditions
For `INSERT ... SELECT` into a table, minimal logging needs: recovery SIMPLE or BULK_LOGGED, `TABLOCK`, and a target that is a heap, or an empty clustered index (or a nonempty one on 2016+ with trace flag 610 behavior now default for the first rows inserted into new pages). Rows inserted into a nonempty B-tree are fully logged unless they go to newly allocated pages. A quick test: compare `SUM([Log Record Length])` in `fn_dblog` before and after, or watch `dm_tran_database_transactions.database_transaction_log_bytes_used`. Remember that FULL recovery logs everything fully (it just does not reuse the log), and that minimally logged operations block point-in-time restore *into* the interval of the log backup that contains them under BULK_LOGGED.

### Gotchas
- `ROLLBACK` inside a trigger dooms the batch; the statement that fired it ends with error 3609.
- `TRUNCATE TABLE` is logged (page deallocations) and transactional; it can be rolled back.
- A log backup does not shrink the file; a shrink after a backup is a one-off repair, never a schedule.
- `DBCC SHRINKFILE` on the log can only release free space at the end of the file, so if the active VLF sits at the end, you must back up and retry.
- Changing from FULL to SIMPLE and back needs a **full or differential backup** afterwards to restart the log chain.
- Savepoint names are not unique per nesting level; `ROLLBACK TRAN name` unwinds to the latest matching one and does not decrement `@@TRANCOUNT`.

### Senior interview angles
1. "Commit returned, then the server lost power. Is the data there?" Yes if the commit record was hardened; the write cache must be power-protected (`FUA` or write-through), otherwise the guarantee is only as good as the disk.
2. "Why can a database in `In recovery` for an hour be rolling back, not redoing?" Undo of a huge transaction; recovery progress is logged in the error log, and ADR would avoid it.
3. "Log is 200 GB and `log_reuse_wait_desc` is `AVAILABILITY_REPLICA`. What now?" Check the secondary's redo queue and network; the primary must keep the log until all replicas harden it, and dropping a stuck replica from the group releases it.
4. "How is a log backup different from a checkpoint?" The checkpoint flushes dirty pages to data files; the log backup copies the log to a file, and only then can FULL recovery reuse the space.

## Key points
- ACID: atomic via undo, durable via hardened log, isolated via locking or row versioning.
- WAL guarantees a log record reaches disk before the corresponding data page does.
- Commit latency equals log flush latency; fast log storage matters.
- Truncation frees VLFs for reuse; it does not shrink the file, and log_reuse_wait_desc tells you what blocks it.
- FULL recovery needs log backups and enables point-in-time restore; SIMPLE does not.
- Checkpoints, especially indirect ones, bound crash recovery time.
- Recovery runs analysis, redo and undo; ADR speeds undo and truncation.
- Use short, batched transactions and XACT_ABORT ON.

## Quiz
Q: When is a transaction considered durable?
- [ ] After the next checkpoint
- [x] When its commit log record is hardened to disk
- [ ] When data pages are written to the data file

Why: WAL ensures the log flush at commit, and recovery can redo the data changes if pages were not yet written.

Q: A database in FULL recovery has a rapidly growing log with log_reuse_wait_desc = LOG_BACKUP. What is the fix?
- [ ] Shrink the data file
- [x] Take regular transaction log backups
- [ ] Restart the instance

Why: In FULL recovery the log is truncated only after it is backed up.

Q: What does the redo phase of crash recovery do?
- [ ] Rolls back uncommitted transactions
- [x] Reapplies logged changes that may not have reached the data files
- [ ] Deletes the log

Why: Redo restores the crash-time state; undo then reverses uncommitted transactions.

Q: What does @@TRANCOUNT = 2 followed by ROLLBACK do?
- [ ] Rolls back one level
- [x] Rolls back the entire transaction
- [ ] Commits the inner transaction

Why: A plain ROLLBACK undoes all nested levels; only savepoints give partial rollback.

Q: Why can a single sleeping session with a tiny open transaction make the log grow without bound?
- [ ] Sleeping sessions write extra log records
- [x] Truncation cannot pass the oldest active transaction's LSN, whatever its size
- [ ] Open transactions disable log backups

Why: The log can only be reused up to the minimum LSN still needed by an active transaction, so one old transaction pins everything after it.

Q: What does DELAYED_DURABILITY = ON for a commit risk?
- [ ] Database corruption after a crash
- [x] Losing the most recent committed transactions whose log buffer was not yet flushed
- [ ] Deadlocks in the log writer

Why: Commit returns before the flush, so a crash can lose the last unflushed commits, but the database stays transactionally consistent.
