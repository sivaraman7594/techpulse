<!-- part: Operations -->
# Backup and Restore Strategy
> A backup strategy is defined by recovery objectives, and it is only real once you have tested restoring from it.

## Start with RPO and RTO
- **RPO (recovery point objective)**: the maximum acceptable data loss, measured in time. An RPO of 5 minutes requires log backups at least every 5 minutes (or synchronous replication).
- **RTO (recovery time objective)**: the maximum acceptable downtime. It decides whether restoring from backup is fast enough or whether you need high availability.

Backups protect against corruption, human error (dropped table, bad deployment), ransomware and disaster. High availability does *not* replace backups: a replica faithfully replicates a `DELETE` or corruption.

## Backup types
| Type | Contains | Notes |
|---|---|---|
| Full | All data plus enough log to recover | Baseline of every chain |
| Differential | Extents changed since the last full | Smaller, faster restore than many logs |
| Transaction log | Log records since the last log backup | Requires FULL or BULK_LOGGED; enables point-in-time |
| Copy-only | Full or log without affecting the chain | For ad hoc copies |
| File/filegroup | Specific files | Large databases, piecemeal restore |
| Snapshot (VSS, storage, T-SQL snapshot backup in 2022) | Storage-level copy | Quick; coordinate via `SUSPEND_FOR_SNAPSHOT_BACKUP` |

```sql
BACKUP DATABASE Shop TO DISK = N'\\nas\backup\Shop_full.bak'
WITH COMPRESSION, CHECKSUM, STATS = 10, INIT;

BACKUP DATABASE Shop TO DISK = N'\\nas\backup\Shop_diff.bak'
WITH DIFFERENTIAL, COMPRESSION, CHECKSUM;

BACKUP LOG Shop TO DISK = N'\\nas\backup\Shop_log_0915.trn'
WITH COMPRESSION, CHECKSUM;
```

Always use `CHECKSUM` (it validates pages as they are read) and usually `COMPRESSION` (default is configurable and compression is supported in Standard). Encrypt backups with `ENCRYPTION` using a certificate, and back up that certificate and key separately, as without them the backups cannot be restored. Back up to a different failure domain than the data, or directly to **Azure Blob Storage** with `BACKUP ... TO URL` (and `S3-compatible` object storage in 2022).

## The backup chain
```mermaid
flowchart LR
    F1["Full (Sun)"] --> D1["Diff (Mon)"]
    D1 --> D2["Diff (Tue)"]
    D2 --> L1["Log 09:00"]
    L1 --> L2["Log 09:15"]
    L2 --> L3["Log 09:30"]
```

A typical schedule for a busy OLTP database: weekly full, daily differential (or full for smaller data), log every 5 to 15 minutes. Log backups form an unbroken **LSN chain**: lose one and later logs cannot be applied. Switching to SIMPLE recovery breaks the chain; take a new full backup afterwards.

Backup runs online, with minimal blocking, reading data pages and the log written during the backup. Throughput depends on storage, network and compression; tune with multiple backup files (striping), `BUFFERCOUNT` and `MAXTRANSFERSIZE`.

## Restore
A restore recreates files then applies backups in order. Recovery options:
- `WITH NORECOVERY`: leave the database restoring so further backups can be applied.
- `WITH RECOVERY`: run crash recovery (undo) and bring online. No more backups can then be applied.
- `WITH STANDBY`: read-only access between restores.

```sql
RESTORE DATABASE Shop FROM DISK = N'\\nas\backup\Shop_full.bak'
  WITH NORECOVERY, REPLACE,
  MOVE 'Shop_data' TO 'D:\Data\Shop.mdf', MOVE 'Shop_log' TO 'L:\Log\Shop.ldf';

RESTORE DATABASE Shop FROM DISK = N'\\nas\backup\Shop_diff.bak' WITH NORECOVERY;

RESTORE LOG Shop FROM DISK = N'\\nas\backup\Shop_log_0915.trn'
  WITH NORECOVERY, STOPAT = '2026-12-15T09:12:00';

RESTORE DATABASE Shop WITH RECOVERY;
```

```mermaid
sequenceDiagram
    participant DBA
    participant SQL as SQL Server
    DBA->>SQL: RESTORE full WITH NORECOVERY
    DBA->>SQL: RESTORE latest differential WITH NORECOVERY
    DBA->>SQL: RESTORE logs in order, STOPAT time
    DBA->>SQL: RESTORE WITH RECOVERY
    SQL-->>DBA: Database online at chosen point in time
```

Useful details:
- **Point-in-time restore**: `STOPAT` a time, `STOPATMARK` a marked transaction, or `STOPBEFOREMARK`. Requires FULL recovery and unbroken logs.
- Restore only the **latest differential** that follows your full, then logs after it.
- `RESTORE HEADERONLY`, `FILELISTONLY` and `VERIFYONLY` inspect backups. `VERIFYONLY` checks readability and checksums, but does not prove restorability.
- **Page restore** repairs a few corrupt pages from backup plus logs (Enterprise to do online).
- **Piecemeal restore** brings the primary filegroup online first, with others later.
- Restoring to a different server needs matching logins (orphaned users: fix with `ALTER USER ... WITH LOGIN`), jobs and credentials, which live outside the database.
- Tail-log backup: before restoring over a damaged but readable database, `BACKUP LOG ... WITH NO_TRUNCATE` to capture the last transactions.

## System databases
Back up **master**, **msdb** and **model** regularly (tempdb is never backed up). Script logins, jobs, linked servers and server-level configuration so a new server can be rebuilt. Without master, restore is harder: rebuild, then restore master in single-user mode.

## Azure SQL
- **Azure SQL Database** and **Managed Instance** take automated full (weekly), differential (every 12 to 24 hours) and log (every 5 to 10 minutes) backups, stored in geo-redundant storage by default. Point-in-time restore is supported for a retention of 1 to 35 days (7 by default).
- **Long-term retention (LTR)** keeps weekly, monthly and yearly fulls for up to 10 years.
- Restores create a new database; you cannot overwrite in place.
- Managed Instance additionally supports native `COPY_ONLY` backups to URL.

## Verification and integrity
Backups can contain corruption if the source was corrupt. Run `DBCC CHECKDB` regularly (weekly or against a restored copy), keep `PAGE_VERIFY = CHECKSUM` on, and alert on error 823, 824 and 825 and on severity 24 errors. Test restores automatically: restore to a scratch server, run `CHECKDB`, validate row counts. A backup never restored is a hope, not a backup.

**How it flows — proving a backup is restorable**

```mermaid
flowchart LR
  A["BACKUP WITH CHECKSUM<br/>pages validated on read"]:::step --> B["Copy off-site or immutable<br/>different failure domain"]:::data
  B --> C["Scheduled restore<br/>to scratch server"]:::step
  C --> D["DBCC CHECKDB<br/>on restored copy"]:::logic
  D --> E{"Clean and row counts match?"}:::logic
  E -->|yes| F["Backup proven<br/>record RTO achieved"]:::output
  E -->|no| G["Alert 823 824 825<br/>investigate source and chain"]:::warn
  G --> A
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A backup counts only after an actual restore plus CHECKDB succeeds. Failures loop back to fixing the source and taking a fresh backup.

```sql
DBCC CHECKDB (Shop) WITH NO_INFOMSGS, ALL_ERRORMSGS;
```

## Operational practices
- Automate with Agent jobs or Ola Hallengren's maintenance solution.
- Monitor backup age using `msdb.dbo.backupset`, and alert when a log backup is late.
- Keep copies off-site or immutable (ransomware protection, Azure immutable blob storage).
- Document and rehearse the runbook, including the order of restore steps and passwords for backup encryption keys.
- Mind the time zones: log names with UTC timestamps.

```sql
SELECT d.name, MAX(b.backup_finish_date) AS last_backup, b.type
FROM sys.databases AS d
LEFT JOIN msdb.dbo.backupset AS b ON b.database_name = d.name
GROUP BY d.name, b.type;
```

## Common mistakes
- FULL recovery with no log backups (log growth, no point-in-time).
- Backups stored only on the same server or disk.
- No CHECKSUM, no CHECKDB, no restore tests.
- Losing the backup encryption certificate.
- Forgetting to restore with NORECOVERY and being unable to apply the next backup.
- Relying on HA replicas as backups.

## Going deeper

### What a backup really contains
A full backup copies allocated extents, then also copies the log generated from the backup start to its end, and records the **checkpoint LSN** and **first/last LSN**. That is why restoring a full alone produces a transactionally consistent database even though pages were read at different times: crash recovery rolls forward and back using the embedded log. Inspect it:

```sql
RESTORE HEADERONLY FROM DISK = N'\\nas\backup\Shop_full.bak';
```

```text
BackupName  BackupType  RecoveryModel  FirstLSN           CheckpointLSN      DatabaseBackupLSN  LastLSN
NULL        1           FULL           42000000012300001  42000000012700001  0                  42000000013100001
```

`BackupType` 1 is full, 5 differential, 2 log. `DatabaseBackupLSN` of a differential or log equals the `CheckpointLSN` of the full it belongs to; that is how SQL Server validates the chain. Differentials use the **differential bitmap** (DCM page) of each GAM interval, so a differential costs time proportional to the changed extents, but still scans the bitmap for the whole file. A differential larger than roughly 50 percent of the full means the next full is cheaper to restore than diff plus logs.

### Reading backup history to prove the chain
The question "what do I need to restore to 09:12?" is answerable from msdb.

```sql
SELECT TOP (20) bs.backup_start_date, bs.type, bs.first_lsn, bs.last_lsn,
       bs.database_backup_lsn, bs.is_copy_only, bs.compressed_backup_size / 1048576 AS mb,
       bmf.physical_device_name
FROM msdb.dbo.backupset AS bs
JOIN msdb.dbo.backupmediafamily AS bmf ON bmf.media_set_id = bs.media_set_id
WHERE bs.database_name = N'Shop'
ORDER BY bs.backup_start_date DESC;
```

```text
backup_start_date    type  first_lsn          last_lsn           mb    physical_device_name
2026-12-15 09:30:01  L     4200...13900001    4200...14100001    41    \\nas\backup\Shop_log_0930.trn
2026-12-15 09:15:01  L     4200...13700001    4200...13900001    38    \\nas\backup\Shop_log_0915.trn
2026-12-15 00:00:02  D     4200...12800001    4200...13650001    1840  \\nas\backup\Shop_diff.bak
```

Each log's `first_lsn` must equal the previous log's `last_lsn` (or fall inside it). A gap means a lost or foreign (for example, taken by another tool) backup. Third-party snapshot or copy tools that run `BACKUP LOG` without `COPY_ONLY` silently split your chain: always check `is_copy_only` and who else has access.

Find the restore plan automatically by joining `restorehistory`, or use the rule: latest full before the target, latest differential after that full and before the target, then all logs from it up to the first one that contains the target time.

**How it flows — choosing the restore plan**

```mermaid
flowchart LR
  A["Target time<br/>09:12 today"]:::input --> B["Pick full<br/>latest before target"]:::step
  B --> C{"Diff exists after<br/>full and before target?"}:::logic
  C -->|yes| D["Restore full + latest diff<br/>WITH NORECOVERY"]:::step
  C -->|no| E["Restore full only<br/>WITH NORECOVERY"]:::step
  D --> F["Apply logs in LSN order<br/>first_lsn = prior last_lsn"]:::data
  E --> F
  F --> G{"Gap or missing log?"}:::logic
  G -->|yes| H["Stop at last good log<br/>accept the data loss"]:::warn
  G -->|no| I["Last log with STOPAT<br/>then WITH RECOVERY"]:::step
  I --> J["Database online<br/>at 09:12"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Start from the target time, take the newest full before it, add the newest differential if one fits, then replay unbroken logs. A gap in the LSN chain forces you to stop early and accept the loss.

### Log truncation and why the log will not shrink
Under FULL, the log only truncates after a log backup. Ask the server why:

```sql
SELECT name, recovery_model_desc, log_reuse_wait_desc FROM sys.databases;
```

```text
name  recovery_model_desc  log_reuse_wait_desc
Shop  FULL                 LOG_BACKUP
Sales FULL                 AVAILABILITY_REPLICA
Hr    SIMPLE               NOTHING
```

`LOG_BACKUP` means take one; `ACTIVE_TRANSACTION` means a long transaction; `AVAILABILITY_REPLICA` a lagging secondary; `REPLICATION` an unread log reader.

**How it flows — why the log will not truncate**

```mermaid
flowchart TD
  A["Log keeps growing"]:::warn --> B["Query sys.databases<br/>log_reuse_wait_desc"]:::step
  B --> C{"Wait reason?"}:::logic
  C -->|LOG_BACKUP| D["Run BACKUP LOG<br/>schedule every 5-15 min"]:::step
  C -->|ACTIVE_TRANSACTION| E["Find long transaction<br/>commit or kill it"]:::step
  C -->|AVAILABILITY_REPLICA| F["Fix lagging or suspended<br/>secondary"]:::step
  C -->|REPLICATION| G["Restart log reader<br/>agent"]:::step
  D --> H["Log space marked reusable<br/>VLFs inactive"]:::data
  E --> H
  F --> H
  G --> H
  H --> I["Shrink once to sane size<br/>grow in 4-8 GB chunks"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Read the wait reason first, fix that specific cause, and only then shrink the file once. Shrinking before the cause is fixed just causes regrowth and many VLFs.

After the cause is fixed, shrink once to a sane size rather than repeatedly, because a regrowth causes many VLFs (virtual log files). Check with `sys.dm_db_log_info(DB_ID())`; above a few hundred VLFs recovery and backups slow noticeably. Grow in fixed chunks of 4 to 8 GB (each growth over 64 MB creates 16 VLFs; 2022 improved this for small growths).

### BULK_LOGGED, tail-log and the STOPAT edge cases
`BULK_LOGGED` minimally logs bulk operations (index rebuilds, `SELECT INTO`, bulk insert). A log backup containing a minimally logged operation cannot be restored to a point in time within that backup, only to its end. Practice: switch to BULK_LOGGED only for the maintenance window, back up the log before and after, and never leave it that way.

A complete disaster recovery with a tail:

```sql
BACKUP LOG Shop TO DISK = N'\\nas\backup\Shop_tail.trn' WITH NO_TRUNCATE, NORECOVERY, CHECKSUM;
-- NORECOVERY puts the damaged DB into RESTORING so no further changes slip in

RESTORE DATABASE Shop FROM DISK = N'\\nas\backup\Shop_full.bak' WITH NORECOVERY, REPLACE;
RESTORE DATABASE Shop FROM DISK = N'\\nas\backup\Shop_diff.bak' WITH NORECOVERY;
RESTORE LOG Shop FROM DISK = N'\\nas\backup\Shop_log_0915.trn' WITH NORECOVERY;
RESTORE LOG Shop FROM DISK = N'\\nas\backup\Shop_tail.trn' WITH RECOVERY;
```

For human error (a bad `DELETE` at 09:12:30) you rarely want to roll the whole production database back. Restore to a side name with `STOPAT`, then copy the rows back:

```sql
RESTORE DATABASE Shop_Recovered FROM DISK = N'\\nas\backup\Shop_full.bak'
  WITH NORECOVERY, MOVE 'Shop_data' TO 'D:\Data\Shop_rec.mdf', MOVE 'Shop_log' TO 'L:\Log\Shop_rec.ldf';
RESTORE LOG Shop_Recovered FROM DISK = N'\\nas\backup\Shop_log_0915.trn'
  WITH STOPBEFOREMARK = 'BadDelete', RECOVERY;
```

Use `BEGIN TRAN BadDelete WITH MARK 'BadDelete'` in risky deployments, so `STOPBEFOREMARK` is exact. Note that `STOPAT` times are local server time, a trap across time zones and DST.

### Speed numbers and tuning
Rules of thumb: uncompressed backup throughput is bound by the slowest of read storage, network and write target. Compression usually shrinks OLTP data by 3x to 5x and trades CPU for less I/O, so it is often faster in wall time. Test with striping:

```sql
BACKUP DATABASE Shop
TO DISK = N'X:\bk\Shop_1.bak', DISK = N'Y:\bk\Shop_2.bak', DISK = N'Z:\bk\Shop_3.bak', DISK = N'W:\bk\Shop_4.bak'
WITH COMPRESSION, CHECKSUM, BUFFERCOUNT = 100, MAXTRANSFERSIZE = 4194304, STATS = 10;
```

Typical results on a 2 TB database: single file to a NAS at 400 MB/s is about 85 minutes; four stripes on separate volumes can be 20 to 30 minutes. `MAXTRANSFERSIZE` over 64 KB is not supported with TDE and compression together on old builds, so verify on your version (2016 CU and later handle compressed TDE backups with larger sizes). Watch `sys.dm_exec_requests.percent_complete` and the `BACKUPIO`/`BACKUPBUFFER` waits to see whether the target is the bottleneck. Restore speed mirrors this, plus instant file initialization: without IFI, data files are zeroed before restore (log files are always zeroed), adding minutes on large files.

### Version notes
- 2019: backup to URL improvements and `sys.dm_db_log_stats`.
- 2022: T-SQL snapshot backup (`ALTER DATABASE ... SET SUSPEND_FOR_SNAPSHOT_BACKUP = ON`, then `BACKUP ... WITH METADATA_ONLY`), S3-compatible `TO URL`, and ZSTD compression through the `ALGORITHM` option in 2025 preview and later (`COMPRESSION (ALGORITHM = ZSTD, LEVEL = MEDIUM)`) giving smaller files at similar speed.
- 2025: backups with ZSTD are GA, and backups cannot be restored to older versions; restore only goes forward (a 2025 backup cannot be restored on 2022).
- Azure SQL Database: no `BACKUP` command at all, only PITR, LTR and `COPY` (database copy) or BACPAC export; Managed Instance allows native copy-only to URL and restores from native backups taken on-premises via the Managed Instance Link or `RESTORE FROM URL`.

### Interview angles
- "You are told to restore the database and the latest log backup is corrupt." Restore to the last good point, accept the loss, document; this is why log backups to two locations and `CHECKSUM` matter.
- "Differential versus log backups for RTO?" Logs are for RPO; differentials cut the number of files to apply, so improve RTO.
- "Does copy-only full break the differential base?" No; `COPY_ONLY` leaves the differential base unchanged.
- "Why did my diff restore fail with 'too recent'?" The differential's base LSN does not match the restored full, often because someone took a non-copy-only full in between.

## Key points
- Derive the backup plan from RPO and RTO.
- Combine full, differential and log backups; log backups enable point-in-time recovery.
- Use CHECKSUM, compression and encryption, and store copies in a separate failure domain.
- Restore with NORECOVERY until the last step, then RECOVERY.
- The LSN chain must be unbroken; do not change recovery models carelessly.
- Back up system databases and script server-level objects.
- Azure SQL automates backups and offers PITR and long-term retention.
- Test restores and run CHECKDB; untested backups are unverified.

## Quiz
Q: Which backup type is required for point-in-time restore?
- [ ] Differential
- [x] Transaction log
- [ ] Copy-only full

Why: Log backups contain the transactions needed to stop at an exact time.

Q: What does RESTORE ... WITH NORECOVERY do?
- [ ] Deletes the database
- [x] Leaves the database restoring so more backups can be applied
- [ ] Skips log replay

Why: It postpones undo and online recovery until the final restore step.

Q: Why is an Always On replica not a substitute for backups?
- [ ] Replicas are slower
- [x] It replicates accidental deletes and corruption as well
- [ ] Replicas cannot hold data

Why: HA copies the current state, including mistakes; backups give history.

Q: What does RESTORE VERIFYONLY prove?
- [ ] The backup can be restored completely and the data is correct
- [x] The backup is readable and checksums pass, but not full restorability
- [ ] The database is free of corruption

Why: Only an actual restore plus CHECKDB validates the whole recovery process.

Q: A differential restore fails because it does not belong to the restored full. What is a likely cause?
- [ ] COMPRESSION was used on one of the backups
- [x] Someone took another non-copy-only full backup, changing the differential base
- [ ] The database was in SIMPLE recovery during the restore

Why: A differential is tied to the most recent non-copy-only full; its DatabaseBackupLSN must match the restored full.

Q: A log shows log_reuse_wait_desc = LOG_BACKUP in FULL recovery. What fixes it?
- [ ] Shrinking the log file repeatedly
- [x] Taking a transaction log backup, and scheduling them regularly
- [ ] Restarting the instance

Why: In FULL recovery the log only truncates after a log backup, so the wait clears once one runs.
