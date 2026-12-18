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

## Row versioning
With RCSI and SNAPSHOT, writers store the previous committed version of the row in the **version store** (in tempdb, or in the user database when ADR is enabled). Readers see a consistent version without acquiring shared locks.

```mermaid
sequenceDiagram
    participant W as "Writer (T1)"
    participant V as "Version store"
    participant R as "Reader (T2)"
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
