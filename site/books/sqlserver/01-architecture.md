<!-- part: Foundations -->
# What SQL Server Is and How the Engine Works
> SQL Server is a relational database platform whose engine splits into a relational engine, a storage engine and an operating layer (SQLOS) that together turn a T-SQL string into pages read from memory or disk.

## What SQL Server is
SQL Server is Microsoft's relational database management system (RDBMS). It stores data in tables, exposes it through the T-SQL dialect of SQL, and guarantees transactional behaviour (ACID). It runs on Windows and Linux, in containers, and as managed services in Azure (Azure SQL Database, Azure SQL Managed Instance, and SQL Server on Azure VMs). The same core engine code sits behind all of them, which is why skills transfer between on-premises and cloud.

An installation is called an **instance**. One machine can host several instances (a default instance plus named instances), each with its own services, ports, system databases and configuration. An instance contains many **databases**, and each database contains schemas, tables, views, procedures and so on.

Editions matter for features and limits: Enterprise (all features), Standard (capped memory and cores, fewer HA options), Developer (Enterprise features, non-production), Express (free, small limits). SQL Server 2022 added features such as Parameter Sensitive Plan optimization, ledger tables and contained availability groups; SQL Server 2025 builds on this with native vector data type and search, JSON improvements, and further Intelligent Query Processing work.

## The major components
The engine is easiest to understand as layers.

```mermaid
flowchart TD
    C["Client (TDS protocol)"] --> P["Protocol layer"]
    P --> R["Relational engine"]
    R --> S["Storage engine"]
    S --> B["Buffer pool (RAM)"]
    B --> D["Data and log files (disk)"]
    O["SQLOS"] -.-> R
    O -.-> S
    O -.-> B
```

- **Protocol layer**: clients talk to SQL Server using TDS (Tabular Data Stream) over TCP (default port 1433), shared memory or named pipes.
- **Relational engine** (query processor): parses, binds, optimizes and executes queries. It decides *how* to get the data.
- **Storage engine**: access methods (heaps, B-trees, columnstore), the transaction manager, locking and the buffer manager. It actually reads and writes data.
- **SQLOS**: an abstraction layer that provides scheduling, memory management, I/O, synchronization and exception handling. It is why SQL Server behaves like a mini operating system inside the process.

## How a query flows
When you submit `SELECT` text, the relational engine processes it in stages.

```mermaid
sequenceDiagram
    participant App
    participant Parser
    participant Optimizer
    participant Executor
    participant Storage
    App->>Parser: T-SQL batch
    Parser->>Optimizer: Algebrized tree
    Optimizer->>Optimizer: Check plan cache
    Optimizer->>Executor: Execution plan
    Executor->>Storage: Request rows (access methods)
    Storage-->>Executor: Pages from buffer pool
    Executor-->>App: Result set
```

1. **Parsing** checks syntax and produces a logical tree.
2. **Binding (algebrizer)** resolves object names, data types and permissions against metadata.
3. **Optimization** is cost-based. The optimizer explores alternative plans (join order, join type, index choice) using statistics and picks the cheapest estimated one. Trivial queries skip full optimization. Plans are cached, keyed by the query text and settings, so repeat executions skip compilation.
4. **Execution** runs the plan as a tree of operators. Rows flow from leaf operators (scans, seeks) up to the root. Operators may run in row mode or batch mode and may be parallel.
5. The storage engine satisfies each request by asking the buffer manager for pages.

A key insight: SQL is declarative. You state *what* you want; the optimizer chooses *how*. Most performance work is about giving the optimizer good information (indexes, statistics) and writing queries it can reason about.

## The buffer pool and memory
Data lives on disk in 8 KB pages, but the engine only works on pages in memory. The **buffer pool** is the main memory cache for data pages. A **logical read** is a page request satisfied from memory; a **physical read** means the page had to be fetched from disk first. Modified ("dirty") pages are written back later by **checkpoint** and the **lazy writer**, not at commit time. Durability comes instead from the transaction log (covered in the transactions chapter).

Other memory consumers include the plan cache, query execution memory grants (for sorts and hash joins), and columnstore object pool. Set **max server memory** so that the OS and other processes keep enough RAM; leaving it at the default, which means unlimited, is a classic mistake.

## SQLOS, schedulers and waits
SQLOS uses **cooperative scheduling**. Each logical CPU gets a scheduler. Work is carried out by **workers** (threads) that run on a scheduler. A worker is in one of three states.

```mermaid
stateDiagram-v2
    [*] --> RUNNABLE
    RUNNABLE --> RUNNING: "CPU available"
    RUNNING --> SUSPENDED: "Waits for a resource"
    SUSPENDED --> RUNNABLE: "Resource ready"
    RUNNING --> RUNNABLE: "Quantum expired"
    RUNNING --> [*]: "Finished"
```

- **RUNNING**: executing on the CPU.
- **SUSPENDED**: waiting on a resource (disk I/O, a lock, a latch, memory grant). The reason is recorded as a **wait type**.
- **RUNNABLE**: ready to run, queued for the CPU. Time here is *signal wait time*, a sign of CPU pressure.

This model is the foundation of wait-statistics tuning: if you know what sessions are waiting on, you know where time goes.

## System databases and metadata
Every instance has system databases.

| Database | Purpose |
|---|---|
| master | Instance-level metadata: logins, configuration, database list |
| model | Template for new databases |
| msdb | SQL Server Agent jobs, backup history, alerts |
| tempdb | Temporary objects, sorts, row versions; recreated at each restart |
| Resource | Hidden, read-only system objects |

You inspect the engine through **catalog views** (`sys.tables`, `sys.indexes`) and **dynamic management views** (DMVs, such as `sys.dm_exec_requests`). DMVs expose live state, and many reset on restart.

```sql
SELECT @@VERSION;

SELECT session_id, status, command, wait_type, blocking_session_id
FROM sys.dm_exec_requests
WHERE session_id > 50;
```

## Tools you will use
- **SQL Server Management Studio (SSMS)**: full-featured Windows administration and query tool.
- **Azure Data Studio** is retired; use the **MSSQL extension for Visual Studio Code** for cross-platform work.
- **sqlcmd** and **go-sqlcmd** for scripting; **SqlPackage** and SQL projects for deployment.

## Common mistakes
- Running with default max server memory and starving the OS.
- Treating the plan cache as permanent: plans are evicted by memory pressure, restarts and schema changes.
- Using `SELECT *` and assuming the engine will "figure it out"; it must still read and return every column.
- Ignoring waits and guessing at CPU or disk problems.
- Putting application data in master or system databases.

## Best practices
Install the latest cumulative update, keep data, log and tempdb on separate volumes where practical, set max server memory and MAXDOP deliberately, and enable Query Store on user databases. Learn the layered picture early: each performance symptom maps to a layer (optimizer choice, storage access, memory, scheduling), and that map guides diagnosis.

## Key points
- An instance hosts many databases; the engine is split into relational engine, storage engine and SQLOS.
- The relational engine parses, binds, optimizes (cost-based) and executes; the storage engine reads and writes data.
- Data is cached in 8 KB pages in the buffer pool; logical reads hit memory, physical reads hit disk.
- Commit durability comes from the log, not from flushing data pages.
- SQLOS schedules workers cooperatively; running, runnable and suspended states underpin wait statistics.
- Compiled plans are cached and reused, which saves CPU but enables parameter sniffing effects.
- Always set max server memory instead of leaving the default.
- DMVs and catalog views are how you observe the engine.

## Quiz
Q: Which component decides how a query will be executed (join order, index choice)?
- [ ] Storage engine
- [x] Query optimizer in the relational engine
- [ ] Buffer manager

Why: The optimizer, part of the relational engine, picks the cheapest plan from alternatives using statistics.

Q: What does a RUNNABLE worker indicate?
- [ ] It is waiting for a disk read
- [ ] It is blocked by a lock
- [x] It is ready to run and waiting for CPU time on its scheduler

Why: Runnable workers queue for the CPU; long queues reveal CPU pressure (signal waits).

Q: Why is a transaction durable at commit even though data pages are still only in memory?
- [ ] Checkpoint runs on every commit
- [x] The log records are hardened to disk before commit completes
- [ ] The buffer pool is battery backed

Why: Write-ahead logging flushes log records at commit; data pages are written later.

Q: Which system database is recreated every time the instance starts?
- [ ] msdb
- [ ] model
- [x] tempdb

Why: tempdb holds only temporary data and is rebuilt from model at startup.
