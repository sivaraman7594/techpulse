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

## Write-ahead logging
SQL Server uses **write-ahead logging (WAL)**: a log record describing a change must reach durable storage before the changed data page is written to the data file. The commit itself is complete when the commit log record is hardened.

```mermaid
sequenceDiagram
    participant Client
    participant Buffer as "Buffer pool"
    participant LogBuf as "Log buffer"
    participant LogFile as "Log file"
    participant DataFile as "Data file"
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

## Recovery models
| Model | Log behaviour | Point-in-time restore |
|---|---|---|
| FULL | Log retained until backed up | Yes |
| BULK_LOGGED | Like full, but bulk operations minimally logged | Limited |
| SIMPLE | Log truncated automatically at checkpoint | No (only to the last full or differential) |

FULL is the production default and requires regular log backups; a database in FULL with no log backups grows its log forever, a top cause of "log full" outages. SIMPLE is fine for dev, test and data that can be reloaded. Switching to SIMPLE as a log-full "fix" breaks the backup chain and forfeits point-in-time recovery.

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
