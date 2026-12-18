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
    participant SQL as "SQL Server"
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
