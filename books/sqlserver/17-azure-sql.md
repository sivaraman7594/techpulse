<!-- part: Cloud and Apps -->
# Azure SQL Database and Managed Instance
> Azure SQL offers managed SQL Server in several shapes, and choosing the right service, purchasing model and tier determines cost, features, resilience and operational effort.

## The family
| Option | Model | Best for |
|---|---|---|
| **Azure SQL Database** | PaaS, single database or elastic pool | New cloud apps, SaaS, per-database isolation |
| **Azure SQL Managed Instance (MI)** | PaaS, near-100 percent instance compatibility | Lift and shift of apps using Agent, cross-database queries, linked servers, CLR |
| **SQL Server on Azure VM** | IaaS | Full OS and instance control, unsupported features, specific versions |
| **SQL Server enabled by Azure Arc** | Hybrid management | On-premises servers with Azure governance |

PaaS removes patching, backups, HA setup and hardware management. In exchange you give up OS access and some instance-level features (Database: no cross-database queries without elastic query, no SQL Agent; MI: no OS access but much broader compatibility). Azure SQL Database always runs the latest engine, so new features (such as JSON and vector enhancements) often appear there first.

```mermaid
flowchart TD
    A["Migrating or building?"] -- "new app" --> B["Azure SQL Database"]
    A -- "existing, needs instance features" --> C["Managed Instance"]
    A -- "needs OS access or unsupported features" --> D["SQL Server on Azure VM"]
    B --> E{"Many small databases?"}
    E -- "yes" --> F["Elastic pool"]
    E -- "no" --> G["Single database"]
```

## Purchasing models and tiers
Two models exist: **vCore** (recommended; choose cores, memory and storage, and use Azure Hybrid Benefit with existing licenses) and **DTU** (a blended bundle in Basic, Standard and Premium, simpler but less flexible).

vCore **service tiers**:

| Tier | Architecture | Typical use |
|---|---|---|
| General Purpose | Compute with remote Azure storage; fast failover to a spare node | Most business workloads; budget friendly |
| Business Critical | Local SSD, 4-node always-on cluster with a readable secondary | Low latency, high IO, in-memory OLTP, HA with built-in read replica |
| Hyperscale | Distributed: compute, page servers, log service; storage up to about 128 TB | Very large databases, fast scale and restore, many read replicas |

Hyperscale decouples storage from compute, offers near-instant backups through file snapshots, restores in minutes regardless of size, up to 4 HA replicas and many named replicas, and now in recent releases offers elastic pools and lower price points for it.

**How it flows — Hyperscale read and write path**

```mermaid
flowchart LR
  A["Application<br/>read or write"]:::input --> B["Primary compute<br/>buffer pool plus local SSD cache"]:::step
  B -->|page in cache| C["Return page<br/>1-2 ms"]:::output
  B -->|cache miss| D["Page server<br/>owns a slice of data files"]:::data
  D --> C
  B -->|every commit| E["Log service<br/>durable landing zone"]:::logic
  E --> F["Page servers apply log<br/>keep pages current"]:::data
  E --> G["HA and named replicas<br/>read scale-out"]:::step
  F --> H["Storage snapshots<br/>near-instant backup and restore"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Compute holds only a cache. Misses go to page servers, and the log service is the single commit point that feeds page servers and replicas, which is why backups are snapshots and restores take minutes.

Hardware choices: standard-series (Gen5), premium-series, memory-optimized and others. Storage is billed for provisioned size.

## Serverless compute
The **serverless** option (General Purpose and Hyperscale) autoscales compute between a configured minimum and maximum vCores based on load and bills per second for compute used. With **auto-pause**, an idle database pauses after a delay (minimum one hour in many configurations) and you pay only for storage; the first connection triggers a resume taking tens of seconds, during which clients see connection errors and must retry. Ideal for intermittent dev, test or spiky workloads; poor for steady load (provisioned is cheaper) and for latency-sensitive apps that cannot tolerate a cold start. Memory is reclaimed when idle, so caches go cold.

## Elastic pools
An **elastic pool** shares a compute budget (eDTUs or vCores) among many databases, each with min and max per-database limits. Since databases rarely peak simultaneously, a pool is cheaper than provisioning each for its own peak. Classic multi-tenant pattern: database per tenant in a pool, with a catalog database and sharding libraries or tooling for routing and schema management. Watch for one noisy database consuming the pool, and use per-database caps. Pools support all tiers except serverless; Hyperscale pools were added later.

## High availability in Azure SQL
```mermaid
flowchart LR
    subgraph GP["General Purpose"]
        C1["Compute node"] --> ST["Remote storage (replicated)"]
        C2["Spare node"] -.-> ST
    end
    subgraph BC["Business Critical"]
        P["Primary (local SSD)"] --> R1["Secondary 1"]
        P --> R2["Secondary 2"]
        P --> R3["Secondary 3 (readable)"]
    end
```

- **General Purpose** relies on storage replication; on failure a new node attaches (typically seconds to a minute).
- **Business Critical** uses AG-like synchronous replication across local replicas, with automatic failover in seconds and a free read-only replica via `ApplicationIntent=ReadOnly`.
- **Zone redundancy** spreads replicas across availability zones in a region for protection from datacenter-level failures; most tiers support it.
- **Geo-redundancy**: active geo-replication and failover groups for regional DR; backups are geo-redundant by default (configurable zone- or locally-redundant).
- Planned maintenance and failovers cause brief disconnections, so apps must implement retry logic (next chapter).
- The SLA reaches 99.99 percent, or 99.995 percent for zone-redundant Business Critical and Hyperscale.

## Managed Instance specifics
MI deploys into your virtual network (a dedicated subnet) and supports instance-scoped features: SQL Agent, Database Mail, cross-database queries and transactions, Service Broker, linked servers, CLR, and native restore from `.bak` in Azure storage. Tiers: General Purpose and Business Critical (with a next-gen General Purpose with better storage performance). Management features include the **Managed Instance link** (replicate from SQL Server to MI using distributed AG technology for migration or DR), **failover groups** across regions, start and stop to save costs for dev and test, and **instance pools** for small instances. Provisioning and scaling operations are slower than in Database, because they may take from minutes to hours.

## Features to use
- **Backups and PITR**: automatic; retention 1 to 35 days; LTR up to 10 years.
- **Automatic tuning**: plan forcing and index management.
- **Query Store** on by default and **Query Performance Insight**; **Intelligent Insights**.
- **Microsoft Entra authentication** and **managed identities**; server-level admin via Entra groups.
- **Networking**: firewall rules, virtual network service endpoints, **private endpoints** (Private Link) to keep traffic private; connection policy *Redirect* (faster, needs ports 11000 to 11999) versus *Proxy* (port 1433 only).
- **TDE on by default** with service- or customer-managed keys; Defender for SQL; ledger.
- **Monitoring**: Azure Monitor metrics (CPU percent, DTU/worker percent, storage), diagnostics to Log Analytics, alerts.
- **Scaling**: change tier or size online (brief disconnection at the end of the switch); Hyperscale scales fast.
- **Resource governance**: hard limits on workers, sessions, log rate and tempdb per tier. Hitting the log rate limit shows as `LOG_RATE_GOVERNOR` waits; hitting worker limits yields timeouts and error 10928/10929.
- **Free offer**: a free monthly allowance of vCore seconds for a Database, useful for learning.

## Cost management
Costs combine compute (provisioned or serverless usage), storage, backup storage beyond the free allowance, LTR and data egress. Controls: right-size from metrics, use Reserved Capacity for steady workloads, Hybrid Benefit, serverless for bursty ones, pools for many databases, and delete idle replicas. Keep dev and test on cheaper tiers.

## Differences from on-premises you will feel

**How it flows — point-in-time restore in Azure SQL Database**

```mermaid
flowchart LR
  A["Bad change at 09:12<br/>dropped table"]:::warn --> B["Request PITR<br/>target 09:11, within retention"]:::input
  B --> C["Service picks full + diff<br/>+ log backups automatically"]:::logic
  C --> D["New database created<br/>ShopDb_restored"]:::data
  D --> E{"Swap whole database<br/>or copy rows back?"}:::logic
  E -->|swap| F["Rename old and restored<br/>app uses same name"]:::step
  E -->|rows| G["Copy missing data<br/>into original"]:::step
  F --> H["Service restored"]:::output
  G --> H
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Restore never overwrites in place. The service builds a new database from its managed backups, and you either rename it into place or copy rows back.

- You cannot restore over an existing database; restore creates a new one.
- No access to the file system, `xp_cmdshell`, or trace flags; use Extended Events (database-scoped) and DMVs.
- RCSI is on by default; compatibility levels are managed per database.
- `tempdb` is shared at instance scale with enforced per-tier limits.
- Transient faults are normal operation, not exceptions.

## Common mistakes
- Using DTU or vCore sizes without checking monitoring data.
- Serverless databases under constant load, or without app retry for the resume delay.
- Choosing MI when a Database would do (higher cost, slower management) or Database when instance features are required.
- Public endpoint exposed with broad firewall rules.
- Ignoring log rate and worker limits.

## Going deeper

### Observing the limits you run under
Every tier has hard caps. Check the current resource usage in the last hour in 15-second slices:

```sql
SELECT TOP (4) end_time, avg_cpu_percent, avg_data_io_percent, avg_log_write_percent,
       avg_memory_usage_percent, max_worker_percent, max_session_percent, xtp_storage_percent
FROM sys.dm_db_resource_stats
ORDER BY end_time DESC;
```

```text
end_time                 avg_cpu  data_io  log_write  memory  workers  sessions  xtp
2026-12-15 09:41:13.200  74.2     12.1     98.7       61.0    8.3      4.0       0
2026-12-15 09:40:58.200  71.9     10.8     100.0      60.5    7.9      4.0       0
```

`avg_log_write_percent` near 100 is the signature of log rate governance: the database is capped (for example around 4.5 MB/s per vCore in General Purpose up to a tier maximum, and Business Critical about 4.5 MB/s per vCore up to 96 MB/s; Hyperscale allows about 100 MB/s regardless of size), and queries show `LOG_RATE_GOVERNOR` waits. The fix is batching less aggressively, using minimal logging patterns, or moving to a higher tier. For longer history use `sys.resource_stats` in the master database (5-minute granularity, 14 days), and for instance-level view of the pool `sys.elastic_pool_resource_stats`.

**How it flows — diagnosing a slow database with idle CPU**

```mermaid
flowchart TD
  A["Slow writes<br/>CPU only 20 percent"]:::warn --> B["Query sys.dm_db_resource_stats<br/>15-second slices"]:::step
  B --> C{"avg_log_write_percent<br/>near 100?"}:::logic
  C -->|yes| D["Log rate governor active<br/>LOG_RATE_GOVERNOR waits"]:::warn
  C -->|no| E{"Workers or data IO<br/>near limit?"}:::logic
  E -->|yes| F["Errors 10928 10929<br/>or IO throttling"]:::warn
  E -->|no| G["Look at query plans<br/>and Query Store"]:::step
  D --> H["Fix: smaller batches<br/>minimal logging or higher tier"]:::output
  F --> I["Fix: tune queries<br/>or scale vCores"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Resource limits are per tier, so a database can be throttled while CPU is idle. Check each governed resource in turn and either reduce demand or buy a higher limit.

```sql
SELECT TOP (5) wait_type, wait_time_ms, waiting_tasks_count
FROM sys.dm_db_wait_stats
ORDER BY wait_time_ms DESC;
```

Look for `LOG_RATE_GOVERNOR`, `RBIO_RG_*` (Hyperscale remote I/O governance), `INSTANCE_LOG_RATE_GOVERNOR` and `HADR_THROTTLE_LOG_RATE_*` (a replica lagging throttles the primary).

### Sizing, tiers and numbers to remember
| Item | General Purpose | Business Critical | Hyperscale |
|---|---|---|---|
| Storage latency | 5 to 10 ms (remote) | 1 to 2 ms (local SSD) | Local SSD cache plus page servers, 1 to 2 ms for cached pages |
| Max size | 4 TB (single DB) | 4 TB | 128 TB |
| Read scale-out | None (MI and DB) | 1 free readable replica | Up to 4 HA plus named replicas |
| Restore time | Size dependent (hours for TB) | Size dependent | Minutes, size independent |
| Failover time | 30 s to a minute typical | A few seconds | Seconds with HA replica |

Rule of thumb for workload fit: transaction-heavy with commit latency under 5 ms requirements lands in Business Critical; large analytic or archive style growth in Hyperscale; ordinary apps in General Purpose with enough vCores to get IOPS (General Purpose IOPS scale with vCores and with data file sizes in some configurations, around 320 IOPS per vCore). Use the Azure portal's tier recommendation or `sys.dm_user_db_resource_governance` to read the actual limits for your database:

```sql
SELECT slo_name, cpu_limit, max_db_max_size_in_mb, primary_group_max_log_rate / 1048576 AS log_mb_s,
       primary_max_log_rate / 1048576 AS max_log_mb_s, max_db_worker_threads
FROM sys.dm_user_db_resource_governance;
```

### Retry-safe connections and transient faults
Transient error numbers include 40197, 40501, 40613, 49918, 49919, 49920, 4060, 10928, 10929, 18456 (during login failover). Use exponential backoff starting around 100 ms with jitter, three to five attempts, and idempotent operations. Resumable test:

```sql
SELECT DATABASEPROPERTYEX(DB_NAME(), 'ServiceObjective') AS slo,
       DATABASEPROPERTYEX(DB_NAME(), 'Edition') AS edition;
-- During a scale operation, the connection drops at switchover, typically 5 to 30 seconds
```

Serverless detail: `auto_pause_delay` is minutes, the minimum being 15 for General Purpose serverless in current releases, and a paused database returns error 40613 ("not currently available") on first connection. Memory is reclaimed slowly; with `min_vcores` of 0.5 the buffer pool shrinks and a cold query can be several times slower after idle. Billing is per second of max(CPU used, memory-based minimum) vCores.

```mermaid
stateDiagram-v2
    [*] --> Online
    Online --> Paused: Idle for auto-pause delay
    Paused --> Resuming: First connection attempt
    Resuming --> Online: Compute allocated (tens of seconds)
    Online --> Online: Scales between min and max vCores
```

### Elastic pool investigation
Find the noisy neighbour inside a pool:

```sql
-- Run in master of the logical server.
-- 1) Pool-level pressure over the last day (15-second samples, ~14 days kept)
SELECT TOP (20) end_time, avg_cpu_percent, avg_data_io_percent, avg_log_write_percent, max_worker_percent
FROM sys.elastic_pool_resource_stats
WHERE elastic_pool_name = N'pool-tenants' AND end_time > DATEADD(DAY, -1, SYSUTCDATETIME())
ORDER BY avg_cpu_percent DESC;

-- 2) Which databases drive it (5-minute samples per database)
SELECT TOP (5) database_name, AVG(avg_cpu_percent) AS avg_cpu, MAX(avg_cpu_percent) AS peak_cpu,
       AVG(avg_log_write_percent) AS avg_log
FROM sys.resource_stats
WHERE start_time > DATEADD(DAY, -1, SYSUTCDATETIME())
GROUP BY database_name
ORDER BY avg_cpu DESC;
```

Percentages in `sys.resource_stats` are relative to each database's own limit, so compare them with the per-database max you set. Set `per-database max` to about 2 to 3 times the average so a single tenant cannot eat the entire pool, and `per-database min` to zero except for premium tenants. Pools get cheaper when peak-to-average ratio of tenants is high: as a rule, pooling is worthwhile when the sum of individual peak sizes is more than about 1.5 times the pool size needed for the aggregate load.

### Managed Instance gotchas
- Provisioning takes from about 30 minutes (GP) to hours; vCore scaling on a big instance can take 2 to 6 hours with a failover at the end. The next-gen General Purpose tier scales faster and has improved storage IOPS.
- Instance has limits on number of databases (100 on GP, 100 on BC, with 500 for next-gen), and file count tied to storage reserved.
- tempdb is sized by vCores (GP: 24 GB per vCore, up to 4 TB) and persists across failover only as structure.
- Native `RESTORE FROM URL` of a `.bak` from SQL Server is the usual migration, or use the MI link for near-zero downtime. Backups of TDE databases need the key path in Azure Key Vault.
- Time zone is instance-level and set at creation (cannot change); choose UTC for new designs.
- Collation of the instance is fixed at creation.

### Migrating and checking compatibility
Use Azure Data Studio's Azure SQL migration extension or Azure Database Migration Service, with Data Migration Assistant's assessment. Common blockers for Database (not MI): cross-database queries, Agent jobs, linked servers, CLR with external access, `OPENROWSET` of local files, Service Broker across databases. Verify feature support after migration with a query on `sys.dm_exec_sessions`/error log and Query Store; raise the compatibility level gradually and use Query Store hints or plan forcing for regressions.

### Version notes
- Azure SQL Database receives features first (for example vector type and `VECTOR_DISTANCE`, JSON type and `ai_generate_embeddings`) and these arrive in SQL Server 2025 later.
- Hyperscale elastic pools, serverless Hyperscale and the free offer are all recent additions; check regional availability.
- Entra-only authentication can be enabled so SQL logins are disabled for the logical server.
- Query Store on secondary replicas and `OPTIMIZED_LOCKING` (TID locking) first appeared in Azure SQL, lowering lock memory and escalation issues.
- `sp_invoke_external_rest_endpoint` lets T-SQL call REST APIs from Azure SQL Database.

### Interview angles
- "Your database in General Purpose is slow on writes but CPU is 20 percent." Check `avg_log_write_percent` and `LOG_RATE_GOVERNOR`; remote storage latency and log caps, not CPU, are the limit.
- "Why can't I restore over my database?" Platform design: PITR creates a new database, which you then swap by renaming.
- "DTU versus vCore?" vCore gives transparent hardware, Hybrid Benefit and reserved capacity; DTU is simple but opaque.

## Key points
- Azure SQL Database is best for new apps; Managed Instance for compatibility; VMs for full control.
- vCore model offers General Purpose, Business Critical and Hyperscale tiers; each has different HA and storage architectures.
- Serverless autoscaling and auto-pause lower cost for intermittent loads but need retry logic on resume.
- Elastic pools share resources across many databases with uneven peaks.
- Zone redundancy and failover groups cover datacenter and region failures.
- Backups, TDE, Query Store and automatic tuning are included by default.
- Use private endpoints, Entra authentication and managed identities for secure access.
- Per-tier resource governance limits explain throttling symptoms.

## Quiz
Q: Which scenario best fits Azure SQL Managed Instance?
- [ ] A brand-new simple web app
- [x] Migrating an app that relies on SQL Agent jobs and cross-database queries
- [ ] A tiny dev database

Why: MI provides near-complete instance-level compatibility with minimal code changes.

Q: What is a key requirement for apps using serverless with auto-pause?
- [ ] Disable TLS
- [x] Retry logic to handle the resume delay after pause
- [ ] Use DTU pricing

Why: The first connection after pause triggers a resume and may fail until compute is ready.

Q: When is an elastic pool most cost-effective?
- [ ] One huge constant workload
- [x] Many databases with different, non-overlapping peaks
- [ ] A single idle database

Why: Databases share pool resources, so you provision for aggregate rather than individual peaks.

Q: Which tier decouples compute from storage with page servers and supports very large databases?
- [ ] General Purpose
- [ ] Business Critical
- [x] Hyperscale

Why: Hyperscale uses a distributed storage architecture with fast scaling and restores.

Q: A General Purpose database shows 20 percent CPU but slow bulk loads and LOG_RATE_GOVERNOR waits. What is the cause?
- [ ] Missing statistics
- [x] The tier's log write rate cap is saturated, visible as avg_log_write_percent near 100
- [ ] The firewall is dropping packets

Why: Log throughput is governed per tier and vCore count, so CPU can be idle while writes are throttled.

Q: Which statement about restoring a database in Azure SQL Database is true?
- [ ] You can overwrite the existing database in place
- [x] Point-in-time restore always creates a new database, which you can swap in by renaming
- [ ] You can only restore from a native .bak file

Why: The platform restores from managed backups into a new database; in-place overwrite is not available.
