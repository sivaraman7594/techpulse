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

**How it flows — plan cache lookup and compilation**

```mermaid
flowchart LR
  A["T-SQL batch<br/>SELECT ... WHERE Id = 5"]:::input --> B["Parse + bind<br/>syntax, names, types, permissions"]:::step
  B --> C{"Plan in cache?<br/>hash of text + SET options"}:::logic
  C -->|hit| F["Reuse cached plan<br/>no compile CPU"]:::data
  C -->|miss| D["Optimize<br/>cost-based, uses statistics"]:::logic
  D --> E["Store plan in plan cache"]:::data
  E --> G["Execute operator tree<br/>rows flow leaf to root"]:::step
  F --> G
  G --> H["Result set to client"]:::output
  E -.->|evicted by memory pressure or schema change| C
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
A batch is parsed and bound, then the engine looks for a cached plan. A hit skips optimization entirely; a miss pays the compile cost once and stores the plan for later runs.

## The buffer pool and memory
Data lives on disk in 8 KB pages, but the engine only works on pages in memory. The **buffer pool** is the main memory cache for data pages. A **logical read** is a page request satisfied from memory; a **physical read** means the page had to be fetched from disk first. Modified ("dirty") pages are written back later by **checkpoint** and the **lazy writer**, not at commit time. Durability comes instead from the transaction log (covered in the transactions chapter).

**How it flows — a write and why commit is durable**

```mermaid
flowchart LR
  A["UPDATE statement<br/>change a row"]:::input --> B["Buffer pool<br/>page modified in RAM (dirty)"]:::data
  A --> C["Log buffer<br/>log record written first (WAL)"]:::step
  C --> D["COMMIT<br/>flush log buffer to .ldf"]:::logic
  D --> E["Client gets OK<br/>durable even if page not on disk"]:::output
  B --> F["Checkpoint or lazy writer<br/>writes dirty pages later"]:::step
  F --> G["Data file .mdf<br/>page hardened"]:::data
  D -.->|crash before page write| H["Recovery redo<br/>replays log to rebuild the page"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The page change happens in memory, but the log record must reach disk before the commit is acknowledged. Data pages are flushed later, and crash recovery replays the log if needed.

Other memory consumers include the plan cache, query execution memory grants (for sorts and hash joins), and columnstore object pool. Set **max server memory** so that the OS and other processes keep enough RAM; leaving it at the default, which means unlimited, is a classic mistake.

## SQLOS, schedulers and waits
SQLOS uses **cooperative scheduling**. Each logical CPU gets a scheduler. Work is carried out by **workers** (threads) that run on a scheduler. A worker is in one of three states.

```mermaid
stateDiagram-v2
    [*] --> RUNNABLE
    RUNNABLE --> RUNNING: CPU available
    RUNNING --> SUSPENDED: Waits for a resource
    SUSPENDED --> RUNNABLE: Resource ready
    RUNNING --> RUNNABLE: Quantum expired
    RUNNING --> [*]: Finished
```

- **RUNNING**: executing on the CPU.
- **SUSPENDED**: waiting on a resource (disk I/O, a lock, a latch, memory grant). The reason is recorded as a **wait type**.
- **RUNNABLE**: ready to run, queued for the CPU. Time here is *signal wait time*, a sign of CPU pressure.

This model is the foundation of wait-statistics tuning: if you know what sessions are waiting on, you know where time goes.

**How it flows — turning a worker state into a diagnosis**

```mermaid
flowchart TD
  A["Session slow<br/>user complaint"]:::input --> B["sys.dm_exec_requests<br/>status + wait_type"]:::step
  B --> C{"Worker state?"}:::logic
  C -->|RUNNABLE long queue| D["CPU pressure<br/>signal wait high, runnable_tasks_count above 1-2"]:::warn
  C -->|SUSPENDED| E["Read wait_type<br/>what resource?"]:::logic
  C -->|RUNNING| F["Query is busy on CPU<br/>tune the query itself"]:::step
  E --> G["PAGEIOLATCH: disk I/O<br/>LCK_M: blocking<br/>RESOURCE_SEMAPHORE: memory grant"]:::data
  D --> H["Find top CPU queries<br/>fix plan or add capacity"]:::output
  G --> I["Fix the layer the wait points to"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Look at the worker state first: a long RUNNABLE queue means CPU pressure, while SUSPENDED sessions are classified by the wait type they report.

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

## Going deeper

### Observing the instance: version, uptime and configuration
Before tuning anything, learn what you are talking to. `SERVERPROPERTY` returns build, edition and engine type in one pass, and `sys.dm_os_sys_info` tells you how long the process has been up, which tells you how much to trust cumulative DMV numbers.

```sql
SELECT  SERVERPROPERTY('ProductVersion')      AS product_version,
        SERVERPROPERTY('ProductLevel')        AS product_level,
        SERVERPROPERTY('ProductUpdateLevel')  AS cu_level,
        SERVERPROPERTY('Edition')             AS edition,
        SERVERPROPERTY('EngineEdition')       AS engine_edition,   -- 2 Standard, 3 Enterprise, 5 Azure SQL DB, 8 Managed Instance
        SERVERPROPERTY('IsClustered')         AS is_clustered,
        (SELECT sqlserver_start_time FROM sys.dm_os_sys_info) AS started_at,
        (SELECT cpu_count FROM sys.dm_os_sys_info)            AS logical_cpus,
        (SELECT physical_memory_kb/1024 FROM sys.dm_os_sys_info) AS physical_mb;
```

```text
product_version  product_level  cu_level  edition                       engine_edition  is_clustered  started_at           logical_cpus  physical_mb
16.0.4165.4      RTM            CU16      Developer Edition (64-bit)    3               0             2026-11-02 03:12:44  8             32768
```

The major version number maps to the product: 15 is 2019, 16 is 2022, 17 is 2025. `EngineEdition` is the reliable way to branch scripts between boxed SQL Server and Azure, because the edition string differs per service.

Configuration lives in `sys.configurations`. The columns `value` and `value_in_use` differ when a setting was changed but not yet activated with `RECONFIGURE`.

```sql
SELECT name, value, value_in_use, is_dynamic
FROM sys.configurations
WHERE name IN ('max server memory (MB)', 'max degree of parallelism',
               'cost threshold for parallelism', 'optimize for ad hoc workloads');
```

```text
name                              value  value_in_use  is_dynamic
cost threshold for parallelism    5      5             1
max degree of parallelism         0      0             1
max server memory (MB)            2147483647  2147483647  1
optimize for ad hoc workloads     0      0             1
```

That output is a fresh install and a to-do list: raise cost threshold (25 to 50 is a common starting point), set MAXDOP to the cores per NUMA node up to 8, set max server memory, and consider ad hoc optimization if the plan cache fills with single-use plans.

### Sizing max server memory
A workable rule of thumb for a dedicated server: leave 1 GB for the OS, plus 1 GB per 4 GB between 4 and 16 GB, plus 1 GB per 8 GB above 16 GB. On a 64 GB box that is about 1 + 3 + 6 = 10 GB left for the OS and everything outside the buffer pool, so max server memory near 52,000 MB. Remember that max server memory does not cap everything: thread stacks, linked-server providers, CLR, and some direct allocations live outside it. Check actual consumption:

```sql
EXEC sys.sp_configure 'show advanced options', 1; RECONFIGURE;
EXEC sys.sp_configure 'max server memory (MB)', 52000; RECONFIGURE;

SELECT physical_memory_in_use_kb/1024 AS sql_mb,
       page_fault_count,
       memory_utilization_percentage
FROM sys.dm_os_process_memory;
```

On Linux the same advice applies, with `mssql-conf` offering `memory.memorylimitmb`; containers need the limit set below the cgroup limit.

### Seeing the buffer pool and the scheduler layout
Which databases occupy the cache? Each 8 KB page in the buffer pool has a descriptor, and counting them shows where memory goes.

```sql
SELECT  DB_NAME(database_id)                    AS db,
        COUNT(*) * 8 / 1024                     AS cached_mb,
        SUM(CASE WHEN is_modified = 1 THEN 1 ELSE 0 END) * 8 / 1024 AS dirty_mb
FROM sys.dm_os_buffer_descriptors
GROUP BY database_id
ORDER BY cached_mb DESC;
```

```text
db            cached_mb  dirty_mb
Sales         21480      312
tempdb        1204       96
msdb          88         0
```

Be careful running this on a server with hundreds of GB of RAM: scanning every descriptor is expensive and takes a while. For a quick health indicator, use the performance counter `Page life expectancy`. The old "300 seconds" rule is obsolete; on a large server, compare to your own baseline and watch for sudden drops rather than an absolute number.

Schedulers show how SQLOS maps CPUs to work:

```sql
SELECT scheduler_id, cpu_id, status, is_online,
       current_tasks_count, runnable_tasks_count, work_queue_count, current_workers_count
FROM sys.dm_os_schedulers
WHERE status = 'VISIBLE ONLINE';
```

A `runnable_tasks_count` that is persistently above 1 or 2 on many schedulers is the clearest single indicator of CPU pressure. Schedulers with `scheduler_id >= 1048576` are hidden system schedulers (the DAC is 1048575); ignore them for capacity analysis.

### Plan cache and compilation in practice
The plan cache is where you can see the pipeline from the chapter running. Each cached plan has a use count and size:

```sql
SELECT TOP (10)
       cp.usecounts, cp.objtype, cp.size_in_bytes/1024 AS size_kb,
       SUBSTRING(st.text, 1, 100) AS sql_text
FROM sys.dm_exec_cached_plans AS cp
CROSS APPLY sys.dm_exec_sql_text(cp.plan_handle) AS st
ORDER BY cp.usecounts DESC;
```

An `objtype` of `Adhoc` with `usecounts = 1` repeated thousands of times is the signature of an application concatenating literals into SQL. The cure is parameterization in the application; the stopgap is `optimize for ad hoc workloads` (stores a small stub on first run) or database-level `PARAMETERIZATION FORCED`. Compilation is not free: a moderately complex query costs 10 to 200 ms of CPU to compile, and a thousand distinct ad hoc statements per second can saturate a CPU on compilation alone. Observe it with the counters `SQL Compilations/sec` and `Batch Requests/sec`; a healthy OLTP system compiles well below 10 percent of its batch rate.

### Internals worth knowing
- **Parse tree versus plan.** The text is first normalized into a logical tree; the optimizer works on a memo structure, applying transformation rules and costing alternatives in stages (transaction processing, quick plan, full optimization). It stops early when the plan cost is "good enough", which is reported as the optimization level in the plan (`TRIVIAL`, `FULL`) and `StatementOptmEarlyAbortReason` (`TimeOut`, `GoodEnoughPlanFound`, `MemoryLimitExceeded`).
- **Cost is a model, not a measurement.** Estimated costs are unitless numbers calibrated on old hardware. The percentages in a plan are estimates even in an actual plan, so a 90 percent operator can be innocent.
- **Pages and extents.** Pages are 8 KB; eight contiguous pages form a 64 KB extent, the unit of allocation (mixed extents are off by default for user databases since 2016).
- **Write-ahead logging.** A dirty page may not be written until its log records have been hardened. The page header stores the last LSN that modified it, and the buffer manager enforces that order.
- **Checkpoint versus lazy writer versus eager writer.** Checkpoint bounds recovery time (default target recovery time of 60 seconds in new databases, using indirect checkpoint); lazy writer frees buffers under memory pressure; eager writer handles minimally logged bulk operations.
- **Single process.** All databases in an instance share one process, one buffer pool, one tempdb, and one set of schedulers, so a noisy database can hurt neighbors. Resource Governor and, in Azure, separate databases and pools are the isolation tools.

### The Dedicated Admin Connection and other safety hatches
When the instance is so overloaded that normal logins queue, the DAC gives you a reserved scheduler and a reserved connection.

```bash
sqlcmd -S admin:MYSERVER -E -Q "SELECT session_id, status, wait_type FROM sys.dm_exec_requests"
```

Enable remote DAC (`sp_configure 'remote admin connections', 1`) on clustered or remote-managed servers before you need it. Only one DAC session is allowed at a time, and SSMS cannot open it from Object Explorer because that opens two connections; use a query window connection prefixed with `ADMIN:`.

### Version notes
| Version | Architecture-relevant change |
|---|---|
| 2019 | Intelligent Query Processing wave one (batch mode on rowstore, memory grant feedback row mode), Linux maturity, UTF-8 collations |
| 2022 | Parameter Sensitive Plan, Query Store on by default for new databases, contained AGs, ledger, S3 and Azure Synapse Link integration |
| 2025 | Vector type and DiskANN indexes, native regex functions, optimized locking by default in more scenarios, new `max_dop` and Query Store improvements |
| Azure SQL | Always the newest engine; features like Hyperscale and serverless exist only here; no access to the OS or to `sp_configure` for most settings |

### Interview angles
- "Walk me through what happens when I run a SELECT." Hit parse, bind, plan-cache lookup, optimize, execute, buffer manager, and say where each can be observed (`sys.dm_exec_cached_plans`, `STATISTICS IO`, waits).
- "Why does a commit not write data pages?" Write-ahead logging: the log is sequential and cheap to flush, and the data pages are written lazily and recovered by redo.
- "Server is slow, first three things you check?" Waits and runnable queue (CPU), memory grants and page life (memory), I/O latency per file; then the top queries by the relevant resource.
- "What is the difference between a latch and a lock?" Locks protect logical data for transactions and are held to transaction end; latches protect in-memory structures for microseconds and are not transactional.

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

Q: Persistently high `runnable_tasks_count` across many schedulers most directly indicates what?
- [ ] Slow disks
- [x] CPU pressure
- [ ] Too little max server memory

Why: Runnable tasks are ready to run but queued for a CPU, so a long runnable queue means demand exceeds available CPU.

Q: Which statement about the optimizer's cost estimates is correct?
- [ ] They are measured milliseconds from the last run
- [ ] They are exact in actual execution plans
- [x] They are unitless model estimates, so operator percentages can mislead

Why: Costs come from a model and are estimates even in actual plans; compare actual rows, reads and time instead.
