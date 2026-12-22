<!-- part: Transactions and Concurrency -->
# Isolation Levels, Locking, Row Versioning, Blocking and Deadlocks
> Concurrency control trades correctness against throughput, and knowing locks, isolation levels and row versioning lets you prevent blocking and deadlocks rather than react to them.

## Concurrency problems
Isolation levels are defined by which anomalies they allow.

| Anomaly | Description |
|---|---|
| Dirty read | Reading uncommitted data of another transaction |
| Non-repeatable read | Re-reading a row gives different values |
| Phantom | Re-running a range query returns new rows |
| Lost update | Two transactions overwrite each other's change |

## Isolation levels
| Level | Dirty | Non-repeatable | Phantom | Mechanism |
|---|---|---|---|---|
| READ UNCOMMITTED | Yes | Yes | Yes | No shared locks (NOLOCK) |
| READ COMMITTED (default, locking) | No | Yes | Yes | Short shared locks |
| READ COMMITTED SNAPSHOT (RCSI) | No | Yes | Yes | Row versions per statement |
| REPEATABLE READ | No | No | Yes | Shared locks held to transaction end |
| SNAPSHOT | No | No | No | Row versions per transaction |
| SERIALIZABLE | No | No | No | Range locks |

```sql
SET TRANSACTION ISOLATION LEVEL SNAPSHOT;
```

Azure SQL Database enables **RCSI by default**; on-premises, it is off. `ALLOW_SNAPSHOT_ISOLATION` must be enabled for SNAPSHOT.

```sql
ALTER DATABASE Shop SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE;
ALTER DATABASE Shop SET ALLOW_SNAPSHOT_ISOLATION ON;
```

## Locks
SQL Server locks resources to protect them. Granularity runs from **row (RID/KEY)** to **page** to **table**, plus others such as database and application locks. The engine begins with fine locks and may **escalate** to a table lock when a statement holds about 5,000 locks on one object, trading concurrency for memory.

Lock modes:

| Mode | Purpose |
|---|---|
| S (shared) | Reading |
| X (exclusive) | Writing |
| U (update) | Read-then-write; prevents conversion deadlocks |
| IS, IX, SIX | Intent locks on higher levels announcing lower-level locks |
| Sch-S, Sch-M | Schema stability and modification |
| Range locks (RangeS-S etc.) | Serializable key ranges |

**Compatibility** decides who waits. Shared locks are compatible with each other; X is incompatible with everything. Intent locks let the engine quickly check whether a table lock is possible without scanning row locks.

```sql
SELECT resource_type, request_mode, request_status, request_session_id,
       resource_description
FROM sys.dm_tran_locks
WHERE resource_database_id = DB_ID();
```

**How it flows — a lock request, intent locks and escalation**

```mermaid
flowchart LR
  A["UPDATE one row<br/>WHERE OrderId = 7"]:::input --> B["IX lock on table<br/>then IX on page"]:::step
  B --> C["X lock on the row KEY"]:::step
  C --> D{"Compatible with held locks?"}:::logic
  D -->|yes| E["Granted<br/>work proceeds"]:::data
  D -->|no| F["Waits in queue<br/>LCK_M_X wait, blocking"]:::warn
  E --> G{"About 5,000 locks on one object?"}:::logic
  G -->|yes| H["Escalate to table X lock<br/>fewer locks, less concurrency"]:::warn
  G -->|no| I["Locks released at COMMIT"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Fine-grained locks are taken top-down with intent locks above them; incompatible requests queue, and a statement that locks too many rows is promoted to a table lock.

## Row versioning
With RCSI and SNAPSHOT, writers store the previous committed version of the row in the **version store** (in tempdb, or in the user database when ADR is enabled). Readers see a consistent version without acquiring shared locks.

```mermaid
sequenceDiagram
    participant W as Writer (T1)
    participant V as Version store
    participant R as Reader (T2)
    W->>W: UPDATE row (X lock)
    W->>V: Copy old committed version
    R->>V: SELECT reads old version
    V-->>R: Value at statement or transaction start
    W->>W: COMMIT releases X lock
```

Benefits: readers do not block writers and writers do not block readers. Costs: extra tempdb (or PVS) space and I/O, 14 bytes of versioning overhead per modified row, and long-running transactions that keep old versions alive and inflate the store. Under SNAPSHOT, an update of a row changed since your snapshot began raises error 3960 (update conflict); handle it with retry. Writers still block writers.

Most OLTP systems should use **RCSI**: it fixes most reader/writer blocking with few code changes. Beware of logic that relied on blocking to serialize access (for example "check then insert"), which needs explicit hints such as `UPDLOCK, HOLDLOCK`.

## NOLOCK is not a tuning tool
`WITH (NOLOCK)` allows dirty reads, but also can skip rows, read rows twice or fail during page splits and allocation-order scans. Use RCSI instead of sprinkling NOLOCK.

## Blocking
**Blocking** occurs when one session holds a lock another requires; the second waits (`LCK_M_*` waits). It resolves when the holder finishes. It becomes an incident when the holder is slow, idle in an open transaction, or lock chains form.

Common causes: long transactions, scans that lock many rows (missing index), lock escalation, user interaction inside a transaction, and unindexed foreign keys on deletes.

```sql
SELECT r.session_id, r.blocking_session_id, r.wait_type, r.wait_time,
       t.text
FROM sys.dm_exec_requests AS r
CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) AS t
WHERE r.blocking_session_id <> 0;
```

Find the **head blocker** (a session that blocks others and is not blocked). If it is "sleeping" with an open transaction, the application forgot to commit or is waiting on something external. Remedies: fix the app's transaction scope, add indexes so statements touch fewer rows, enable RCSI, split large batch operations, and set `LOCK_TIMEOUT` where waiting forever is wrong. Use `ALTER TABLE ... SET (LOCK_ESCALATION = AUTO)` for partitioned tables, and consider **optimized locking** (SQL Server 2025 and Azure SQL), which uses Transaction ID locking and lock-after-qualification to cut lock memory and blocking.

**How it flows — finding and fixing a head blocker**

```mermaid
flowchart TD
  A["Users report hanging queries"]:::input --> B["sys.dm_exec_requests<br/>blocking_session_id <> 0"]:::step
  B --> C["Follow the chain<br/>to the head blocker"]:::step
  C --> D{"Head blocker state?"}:::logic
  D -->|sleeping with open transaction| E["App forgot COMMIT or waits on external call<br/>fix transaction scope"]:::warn
  D -->|running long statement| F["Scan locking many rows<br/>add index, batch the work"]:::warn
  D -->|escalated table lock| G["Reduce lock count<br/>batches, partition escalation"]:::warn
  E --> H["Enable RCSI so readers stop blocking"]:::data
  F --> H
  G --> H
  H --> I["Blocking chain clears"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Walk the chain to the session that is blocking but not blocked, learn why it holds its locks, and then shorten or narrow what it does.

## Deadlocks
A **deadlock** is a cycle of waits that can never resolve.

```mermaid
flowchart LR
    T1["Transaction 1"] -- "holds lock on A" --> A["Row A"]
    T2["Transaction 2"] -- "holds lock on B" --> B["Row B"]
    T1 -. "waits for B" .-> B
    T2 -. "waits for A" .-> A
```

The lock monitor checks for cycles (every few seconds, faster when found) and picks a **victim**: the transaction cheapest to roll back, or the one with the lowest `DEADLOCK_PRIORITY`. The victim gets error **1205** and its work is rolled back. The application must **retry**.

**How it flows — deadlock detection to retry**

```mermaid
flowchart LR
  A["T1 holds A, wants B<br/>T2 holds B, wants A"]:::input --> B["Lock monitor<br/>scans wait graph every few seconds"]:::logic
  B --> C{"Cycle found?"}:::logic
  C -->|no| B
  C -->|yes| D["Choose victim<br/>lowest DEADLOCK_PRIORITY, cheapest rollback"]:::logic
  D --> E["Victim rolled back<br/>error 1205, locks released"]:::warn
  E --> F["Survivor gets its lock<br/>and commits"]:::output
  E --> G["Application catches 1205<br/>waits briefly, retries"]:::step
  G --> H["xml_deadlock_report in system_health<br/>review graph, fix access order"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
SQL Server breaks the cycle by killing one transaction; the application must treat 1205 as retryable, and the recorded graph shows how to prevent the next one.

To investigate, use the built-in `system_health` Extended Events session, which records `xml_deadlock_report` events with the graph: processes, resources, statements, and the victim.

```sql
SELECT CAST(event_data AS xml) AS deadlock_graph
FROM sys.fn_xe_file_target_read_file('system_health*.xel', NULL, NULL, NULL)
WHERE object_name = 'xml_deadlock_report';
```

Typical causes and fixes:
- **Inconsistent access order**: always touch tables and rows in the same order.
- **Read-then-update conversion** (S then X): read with `UPDLOCK` or update directly.
- **Missing indexes** causing scans that lock extra rows.
- **Long transactions**: shorten them.
- **Reader/writer deadlocks**: RCSI removes most.
- **Parallel query deadlocks** (exchange): rare, often a bug fixed by updates or hints.

## Hints and patterns
```sql
BEGIN TRAN;
    SELECT @qty = Qty FROM dbo.Stock WITH (UPDLOCK, HOLDLOCK) WHERE Sku = @sku;
    IF @qty >= @n
        UPDATE dbo.Stock SET Qty = Qty - @n WHERE Sku = @sku;
COMMIT;
```
`UPDLOCK` prevents conversion deadlocks; `HOLDLOCK` (SERIALIZABLE) protects the range. For single-statement logic, prefer an atomic `UPDATE ... WHERE Qty >= @n` and check `@@ROWCOUNT`. For queues, use `READPAST` with `UPDLOCK` and `ROWLOCK`. Use `sp_getapplock` for application-level mutexes.

## Common mistakes
- Believing default READ COMMITTED prevents inconsistent reports.
- Adding NOLOCK everywhere.
- Enabling RCSI without watching tempdb or version store.
- Not coding retry for 1205 and 3960.
- Holding transactions open across network calls or user prompts.
- Treating blocking as a hardware problem.

## Going deeper

### Seeing locks and waits for real
Open two sessions and watch the lock manager. Session 1 leaves a transaction open:

```sql
-- Session 1
BEGIN TRAN;
UPDATE dbo.Stock SET Qty = Qty - 1 WHERE Sku = 'A100';   -- no COMMIT yet
```

```sql
-- Session 2 blocks
SELECT Qty FROM dbo.Stock WHERE Sku = 'A100';
```

```sql
-- Session 3 observes
SELECT tl.request_session_id AS spid, tl.resource_type, tl.request_mode, tl.request_status,
       tl.resource_description, OBJECT_NAME(p.object_id) AS obj
FROM sys.dm_tran_locks AS tl
LEFT JOIN sys.partitions AS p ON p.hobt_id = tl.resource_associated_entity_id
WHERE tl.resource_database_id = DB_ID() AND tl.resource_type <> 'DATABASE'
ORDER BY tl.request_session_id;
```

```text
spid  resource_type  request_mode  request_status  resource_description  obj
55    OBJECT         IX            GRANT           NULL                  Stock
55    PAGE           IX            GRANT           1:41233               Stock
55    KEY            X             GRANT           (a3f2b1c09d4e)        Stock
57    OBJECT         IS            GRANT           NULL                  Stock
57    PAGE           IS            GRANT           1:41233               Stock
57    KEY            S             WAIT            (a3f2b1c09d4e)        Stock
```

The pattern is the textbook hierarchy: the writer takes IX on table and page and X on the key; the reader takes IS on the way down and waits for S on the same key. The hash in `resource_description` can be resolved with `%%lockres%%`. The waiting session reports `LCK_M_S` in `sys.dm_os_waiting_tasks` with `blocking_session_id = 55`. If you instead turn on RCSI, session 2 returns the old committed value immediately and the locks list shows only session 55.

### Which wait type means what
| Wait | Meaning |
|---|---|
| LCK_M_S, LCK_M_IS | Reader waits (locking read committed) |
| LCK_M_U, LCK_M_X | Writer waits for a row, page or table |
| LCK_M_IX | Table or page has an incompatible lock (often a table S or X, or escalation) |
| LCK_M_SCH_S, LCK_M_SCH_M | Schema stability or modification; typically DDL, index rebuilds, or stats updates in a queue |
| LCK_M_RS_S, LCK_M_RIn_NL | Serializable range lock waits |
| LCK_M_*_ABORT_BLOCKERS, _LOW_PRIORITY | Online index operations using WAIT_AT_LOW_PRIORITY |

A notorious chain: a long query holds Sch-S, an online rebuild queues for Sch-M at the end, and *every new query* queues behind the rebuild. Use `WAIT_AT_LOW_PRIORITY (MAX_DURATION = 5 MINUTES, ABORT_AFTER_WAIT = SELF)` for production index maintenance.

### Lock escalation in numbers
Escalation triggers when one statement holds about 5,000 locks on a single object (or when lock memory exceeds 24 percent of the engine's memory, or 40 percent of non-AWE memory by the older rule). Escalation goes row or page to **table** (or partition if `LOCK_ESCALATION = AUTO`), and if it cannot get the table lock because someone holds an incompatible one, it retries after another 1,250 new locks.

```sql
-- Reproduce
BEGIN TRAN;
UPDATE TOP (6000) dbo.BigTable SET Flag = 1;
SELECT resource_type, request_mode, COUNT(*) AS n
FROM sys.dm_tran_locks WHERE request_session_id = @@SPID GROUP BY resource_type, request_mode;
ROLLBACK;
```

```text
resource_type  request_mode  n
OBJECT         X             1      -- escalated: one table X lock replaced ~6000 row locks
```

Each lock costs roughly 96 bytes, so 5,000 row locks is only 480 KB; escalation is about overhead and lock-manager scalability, not memory pressure on modern machines. Mitigation order: make the statement touch fewer rows (index), batch below 5,000 (a common choice is 4,000), then `ALTER TABLE ... SET (LOCK_ESCALATION = DISABLE)` only for specific tables, accepting more lock memory. Trace flags 1211 and 1224 disable it instance-wide and are rarely justified. Monitor with the `lock_escalation` Extended Event and `index_lock_promotion_count` in `sys.dm_db_index_operational_stats`.

### Row versioning internals and the version store
- Each modified row gets a 14-byte versioning tag: a transaction sequence number and a pointer to the previous version. Reading a row follows the chain until a version older than the reader's snapshot is found, so long chains slow readers (watch `Version Store` counters and `version_chain` lengths).
- In tempdb the cleanup runs about once a minute and removes versions older than the oldest active snapshot transaction. One forgotten snapshot transaction therefore blocks cleanup for *everything*.
- Diagnose with:

```sql
SELECT DB_NAME(database_id) AS db, reserved_page_count * 8 / 1024 AS version_store_mb
FROM sys.dm_tran_version_store_space_usage;

SELECT TOP (5) session_id, elapsed_time_seconds, is_snapshot, max_version_chain_traversed
FROM sys.dm_tran_active_snapshot_database_transactions
ORDER BY elapsed_time_seconds DESC;
```

- With RCSI, `SELECT`s never need `ALLOW_SNAPSHOT_ISOLATION`; with SNAPSHOT proper, the snapshot starts at the first data access, not at `BEGIN TRAN`, which surprises people.
- RCSI semantic changes: a statement sees one consistent point in time (good), but **writers using `SELECT` then `UPDATE`** can now act on stale values. Fix with `UPDLOCK` on the read, or `READCOMMITTEDLOCK` hint to force locking reads for that statement.
- Snapshot update conflict (3960) only occurs under SNAPSHOT, never under RCSI, because RCSI updates read the latest committed row (they block like locking read committed).

```mermaid
flowchart TD
    R["Reader needs row at snapshot time T"] --> V{"Current version newer than T?"}
    V -- "no" --> OK["Return current row"]
    V -- "yes" --> P["Follow pointer to previous version"]
    P --> V
```

### Serializable, range locks and the lost update
Serializable key-range locks protect against phantoms by locking the *gap* between existing keys. If no supporting index exists the whole table is locked. The classic lost update looks like this under any level other than REPEATABLE READ and up:

```sql
-- Both sessions run concurrently
DECLARE @bal money;
SELECT @bal = Balance FROM dbo.Account WHERE AccountId = 1;  -- both read 500
UPDATE dbo.Account SET Balance = @bal - 100 WHERE AccountId = 1; -- both write 400; one debit lost
```

Fixes, best first: a single atomic `UPDATE dbo.Account SET Balance = Balance - 100 WHERE AccountId = 1 AND Balance >= 100`; `UPDLOCK` on the read; `rowversion` optimistic concurrency (`WHERE AccountId = 1 AND RowVer = @old` and check `@@ROWCOUNT`); or SNAPSHOT isolation with retry on 3960.

### Deadlock reading guide
An `xml_deadlock_report` has three parts: `victim-list`, `process-list` (each process with `inputbuf`, `waitresource`, `lockMode`, `isolationlevel`) and `resource-list` (keylock, pagelock, objectlock with owner and waiter lists). Read it this way:
1. Note the two (or more) resources and which process owns each.
2. Compare the statements; the deadlock is almost always two statements touching the same keys in opposite order, or a reader scanning a nonclustered index while a writer updates the clustered index and vice versa (a **bookmark lookup deadlock**, fixed by covering the query with `INCLUDE` columns).
3. Check `waitresource` for `OBJECT`, `PAGE`, `KEY`; if it's a PAGE, a missing index is likely.

```sql
-- Retry wrapper pattern for 1205
DECLARE @try int = 0;
WHILE @try < 4
BEGIN
    BEGIN TRY
        EXEC dbo.usp_DoWork;
        BREAK;
    END TRY
    BEGIN CATCH
        IF ERROR_NUMBER() IN (1205, 3960) AND @try < 3
            BEGIN SET @try += 1; WAITFOR DELAY '00:00:00.100'; END
        ELSE THROW;
    END CATCH
END
```

Rule of thumb: a healthy OLTP system sees under a handful of deadlocks per hour; hundreds mean a design problem. `DEADLOCK_PRIORITY LOW` marks background jobs as preferred victims.

### Version notes
- **2019**: `sys.dm_exec_session_wait_stats` and lightweight lock diagnostics improve; ADR PVS can reduce tempdb pressure.
- **2022**: `sys.dm_tran_locks` unchanged, but Query Store and Extended Events gain more lock detail; contained availability groups and more.
- **2025 and Azure SQL**: **optimized locking** takes only a TID lock for modifications, releases row and page locks as soon as each row is updated, and uses **lock after qualification (LAQ)** so rows that do not match the predicate under a versioned read are never locked. It requires ADR and RCSI to get the full benefit; the result is dramatically fewer lock escalations and less blocking between writers touching different rows.

### Senior interview angles
1. "Under RCSI, can two sessions both read qty = 5 and both decrement?" Yes; use an atomic update or `UPDLOCK`.
2. "Does `READ COMMITTED` guarantee a report total equals the sum of its details?" No; a scan can see rows before and after another transaction moves them. Use SNAPSHOT or RCSI at statement level plus a single statement, or SNAPSHOT for multi-statement reports.
3. "Why would adding an index fix a deadlock?" It shortens lock durations and changes lock order, by letting the statement seek instead of scanning and locking unrelated rows.
4. "What is the difference between a latch and a lock?" Locks protect logical data for a transaction's duration; latches protect in-memory structures for microseconds.

## Key points
- Isolation levels define permitted anomalies; default is READ COMMITTED with shared locks.
- Locks span row, page and table; escalation happens around 5,000 locks per object.
- RCSI and SNAPSHOT use row versions so readers and writers do not block each other.
- Version store consumes tempdb or PVS space; long transactions inflate it.
- NOLOCK risks wrong results, so prefer RCSI.
- Blocking is solved by shorter transactions, better indexes and versioning; find the head blocker first.
- Deadlocks are wait cycles; the victim gets error 1205 and the app must retry.
- system_health Extended Events captures deadlock graphs by default.

## Quiz
Q: Which isolation level gives readers a consistent statement-level view without shared locks?
- [ ] REPEATABLE READ
- [x] READ COMMITTED SNAPSHOT
- [ ] SERIALIZABLE

Why: RCSI reads the last committed version of each row at statement start.

Q: What error number indicates that your session was chosen as a deadlock victim?
- [ ] 3960
- [x] 1205
- [ ] 8645

Why: Error 1205 means deadlock victim; 3960 is a snapshot update conflict.

Q: Why is NOLOCK dangerous beyond dirty reads?
- [ ] It forces table locks
- [x] Scans can miss rows or read them twice during page splits
- [ ] It disables indexes

Why: Without locks, allocation-order scans can see inconsistent page movements.

Q: What is the first step in handling a blocking incident?
- [ ] Restart SQL Server
- [x] Identify the head blocker and what it is doing or waiting for
- [ ] Add NOLOCK to all queries

Why: Everything else in the chain waits on the head blocker, so its transaction scope or statement is the root cause.

Q: Under READ COMMITTED SNAPSHOT, two sessions each SELECT a stock quantity, then UPDATE it using the value read. What can happen?
- [ ] Error 3960 on the second session
- [x] A lost update, because neither SELECT took a lock that blocks the other
- [ ] The second session always blocks on the SELECT

Why: RCSI reads do not lock, and 3960 occurs only under SNAPSHOT, so you need UPDLOCK or an atomic UPDATE to prevent the lost update.

Q: What does lock escalation replace, and at roughly what threshold does it start?
- [ ] A table lock with many row locks at 50 locks
- [x] Many row or page locks with one table (or partition) lock at about 5,000 locks held by one statement on one object
- [ ] Page locks with row locks at 1,000 locks

Why: Escalation converts fine-grained locks into a single coarser lock to save lock-manager overhead, at the cost of concurrency.
