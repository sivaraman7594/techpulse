<!-- part: Operations -->
# High Availability and Disaster Recovery
> HA keeps the service running through local failures while DR restores it after a site loss, and SQL Server offers several technologies that differ in scope, RPO and RTO.

## Concepts
- **High availability (HA)**: automatic or fast recovery from server or instance failure, usually within one datacenter or region.
- **Disaster recovery (DR)**: recovery from the loss of a site or region; often manual, tolerates some data loss.
- **RPO** and **RTO** (see backups) select the technology. Also consider **RTO of the application**: connection strings, DNS, and caches must follow the failover.

| Technology | Protects | Scope | Failover | Typical RPO |
|---|---|---|---|---|
| Failover Cluster Instance (FCI) | Server/instance failure | Whole instance, shared storage | Automatic | Zero (shared disk) |
| Always On Availability Group (AG) | Server and database failure | Group of databases | Automatic (sync) or manual | Zero (sync), seconds (async) |
| Basic AG (Standard) | Same, one database, two replicas | Single database | Automatic | Zero |
| Log shipping | DR copy | Database | Manual | Minutes |
| Replication | Data distribution | Selected articles | Not a failover | Varies |
| Azure geo-replication / failover groups | Region loss | Database / groups | Manual or automatic policy | Seconds |

## Always On Availability Groups
An **availability group** is a set of user databases that fail over together between **replicas** (up to 9 in Enterprise: one primary, up to 8 secondaries). The primary sends log records to each secondary, which hardens and redoes them.

```mermaid
flowchart LR
    APP["Application via listener"] --> P["Primary replica"]
    P -- "log blocks (synchronous)" --> S1["Secondary 1 (same site)"]
    P -- "log blocks (asynchronous)" --> S2["Secondary 2 (DR site)"]
    S1 --> RO["Readable secondary for reporting"]
```

**Availability modes**:
- **Synchronous commit**: the primary waits until the secondary has hardened the log before acknowledging commit. RPO is zero, at the cost of extra commit latency (`HADR_SYNC_COMMIT`). Required for automatic failover.
- **Asynchronous commit**: the primary does not wait. Lower latency, possible data loss on forced failover, ideal for distant DR.

**Listener**: a virtual network name that directs clients to the current primary (use `MultiSubnetFailover=True` in connection strings for faster reconnects). **Read-intent routing** sends `ApplicationIntent=ReadOnly` connections to readable secondaries.

Secondary replicas can serve reporting queries and run backups (copy-only fulls and log backups; configure backup preferences). Readable secondaries use snapshot isolation on the secondary and generate versions in tempdb there, and long queries there can delay redo.

Requirements and notes:
- Needs a cluster manager: Windows Server Failover Clustering (WSFC), or Pacemaker on Linux, or **cluster-less (clusterType NONE)** for read scale-out and migration only, not HA.
- **Distributed AGs** link two AGs across clusters, regions or versions: used for migrations and cross-region DR.
- **Contained AGs** (2022) replicate logins, agent jobs and other instance-level objects inside the AG, easing failovers.
- **Automatic seeding** populates new replicas directly from the primary.
- 2022 introduced link features for Azure SQL Managed Instance: the **Managed Instance link** uses distributed AG technology to replicate to Azure for DR, read scale-out and migration, with failback in recent versions.
**How it flows — automatic versus forced failover**

```mermaid
flowchart TD
  A["Primary stops responding<br/>HEALTH_CHECK_TIMEOUT 30 s"]:::warn --> B{"Sync replica SYNCHRONIZED<br/>and FAILOVER_MODE AUTOMATIC?"}:::logic
  B -->|yes| C{"Cluster quorum<br/>healthy?"}:::logic
  B -->|no| F["Manual decision<br/>by the DBA"]:::input
  C -->|yes| D["Secondary becomes primary<br/>redo finishes then online"]:::step
  C -->|no| E["Start cluster<br/>with forcequorum"]:::warn
  E --> F
  F --> G["FORCE_FAILOVER_ALLOW_DATA_LOSS<br/>on async replica"]:::step
  D --> H["Listener points to new primary<br/>clients reconnect"]:::output
  G --> I["Other replicas SUSPENDED<br/>resume manually, unsent log lost"]:::data
  I --> H
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Automatic failover needs a synchronized sync replica and quorum. Otherwise a person forces failover, accepting that unsent log is lost and other replicas need a manual resume.

- Failover is either **planned manual** (no data loss when synchronized) or **forced** (`FORCE_FAILOVER_ALLOW_DATA_LOSS`) for disaster.
- Quorum design (witness, cloud witness) decides whether the cluster survives a node or site loss; mis-set quorum is a frequent cause of unexpected outages.

## Failover Cluster Instances
An **FCI** installs one SQL Server instance across multiple WSFC nodes that share storage (SAN, Storage Spaces Direct, Azure shared disks or SMB). Only one node owns the instance at a time; on failure another node starts it and runs crash recovery. Clients connect to a virtual network name. An FCI protects against server failure, not against storage failure, corruption or database-level issues, and all databases move together. Combine FCI with AGs for local HA plus remote DR (AG replicas with an FCI as a member are supported with restrictions: no automatic AG failover for FCI members).

## Log shipping
The simplest DR approach: jobs back up the log on the primary, copy files to the secondary, and restore them (`NORECOVERY` or `STANDBY`).

```mermaid
sequenceDiagram
    participant P as Primary
    participant Share as Backup share
    participant S as Secondary
    P->>Share: Log backup job (every N minutes)
    S->>Share: Copy job
    S->>S: Restore job (NORECOVERY)
    Note over S: Manual failover brings it online
```

Pros: easy, cheap, works across editions and versions (secondary can be a newer version, and then cannot go back), tolerates slow links. Cons: manual failover, RPO equals the interval plus transfer time, no automatic client redirect, per-database. A deliberate **restore delay** can protect against logical errors.

## Replication
Transactional, merge and snapshot **replication** copy selected data to other servers for distribution, not for HA. It is a data movement tool; reserve it for selective scaling or integration, and note that it also pins log truncation until the log reader processes records.

## Azure options
- **Azure SQL Database** HA is built in: General Purpose uses remote storage with a standby compute that attaches on failure; Premium and Business Critical use local SSD with an AG-like cluster of replicas (one readable). Zone-redundant configurations spread replicas across availability zones with typical RPO 0.
- **Active geo-replication**: up to four readable asynchronous secondaries in other regions, with manual failover.
- **Auto-failover groups**: a read-write listener endpoint and a read-only listener for a group of databases (or a Managed Instance pair), with automatic failover policy and a grace period (minimum 1 hour recommended), ensuring that the endpoints do not change in the application.
**How it flows — auto-failover group**

```mermaid
flowchart LR
  A["App<br/>fog.database.windows.net"]:::input --> B["Read-write listener<br/>stable DNS name"]:::step
  B --> C["Primary region<br/>read-write databases"]:::data
  C -->|async replication| D["Secondary region<br/>readable replicas"]:::data
  C -->|outage detected| E{"Grace period<br/>elapsed?"}:::logic
  E -->|no| F["Wait<br/>avoid needless failover"]:::warn
  F --> E
  E -->|yes| G["Failover<br/>DNS switches to secondary"]:::step
  D --> G
  G --> H["App reconnects with retry<br/>same connection string"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Applications always use the listener name. When the grace period expires, the group promotes the secondary and repoints DNS, and the app only needs retry logic.

- **Managed Instance** has failover groups across regions, and zone redundancy for Business Critical and General Purpose.
- **Hyperscale** keeps log service and page servers with named and HA replicas, and geo replicas.
- SLA: up to 99.995 percent with zone redundancy.

## Choosing and testing
```mermaid
flowchart TD
    A["Need automatic local failover?"] -- "no" --> B["Log shipping or backup restore"]
    A -- "yes" --> C{"Share storage acceptable and instance-level protection?"}
    C -- "yes" --> D["Failover Cluster Instance"]
    C -- "no, per-database protection and readable replicas" --> E["Availability Group"]
    E --> F["Add async replica or distributed AG for DR"]
```

Rules of thumb: use AGs when you need database-level HA with readable secondaries; FCIs when instance-level protection with shared storage is simpler; log shipping for cheap DR; in Azure SQL, rely on built-in HA plus failover groups for region DR.

Operational discipline:
- **Test failovers** on a schedule, including application reconnect behaviour and retries.
- Monitor replica health, send queue and redo queue sizes (`sys.dm_hadr_database_replica_states`), and failover readiness.
- Keep logins, jobs, linked servers and permissions synchronized (or use contained AGs).
- Keep identical patch levels across replicas, updating secondaries first.
- Remember that a growing send queue means the log on the primary cannot truncate (`AVAILABILITY_REPLICA`).
- Keep backups regardless; HA is not backup.

```sql
SELECT ag.name, r.replica_server_name, s.synchronization_health_desc,
       s.log_send_queue_size, s.redo_queue_size
FROM sys.availability_groups AS ag
JOIN sys.availability_replicas AS r ON r.group_id = ag.group_id
JOIN sys.dm_hadr_database_replica_states AS s ON s.replica_id = r.replica_id;
```

## Common mistakes
- Assuming synchronous AGs give free zero-loss at no latency cost.
- Forgetting to sync logins and jobs to secondaries.
- Failover groups with a grace period too short, causing unnecessary failovers.
- Using cluster-less AGs and expecting automatic failover.
- Never testing failover or the app's retry behaviour.
- Mis-sized quorum.

## Going deeper

### The AG log pipeline and where time goes
A commit on a synchronous AG waits for four steps; knowing them tells you what each queue means.

```mermaid
sequenceDiagram
    participant C as Client
    participant P as Primary
    participant S as Secondary
    C->>P: COMMIT
    P->>P: Harden log locally
    P->>S: Send log block
    S->>S: Harden log to disk
    S-->>P: Ack hardened
    P-->>C: Commit complete
    S->>S: Redo applies to data pages (async)
```

Redo is asynchronous even in synchronous mode: the secondary acknowledges when the log is hardened, not when it is replayed. So zero RPO does not mean the readable secondary is current. Three numbers matter:
- **Log send queue**: log on the primary not yet sent (network or secondary slowness). Drives RPO for async replicas.
- **Redo queue**: log hardened on the secondary but not yet applied. Drives RTO (failover must finish redo) and staleness of reads.
- **Commit latency overhead**: roughly the network round trip plus remote log flush. Same-datacenter adds about 1 to 3 ms per commit; cross-region 30 ms or more, which is why DR replicas are async.

**How it flows — reading the queues**

```mermaid
flowchart LR
  A["Commit on primary<br/>log generated"]:::input --> B["Log send queue<br/>not yet sent"]:::data
  B -->|network and send rate| C["Hardened on secondary<br/>acknowledged if sync"]:::step
  C --> D["Redo queue<br/>hardened, not applied"]:::data
  D -->|redo rate| E["Applied to data pages<br/>readable and current"]:::output
  B -.-> F["Drives RPO<br/>async data loss window"]:::logic
  D -.-> G["Drives RTO and read staleness<br/>failover must finish redo"]:::logic
  B -.-> H["Growing queue blocks<br/>primary log truncation"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each queue is a waiting room for log. Send queue size maps to potential data loss, redo queue size maps to failover time and stale reads.

### Detailed health query with estimated RPO/RTO
```sql
SELECT ag.name AS ag, r.replica_server_name AS replica, DB_NAME(s.database_id) AS db,
       s.synchronization_state_desc AS state, s.is_suspended,
       s.log_send_queue_size AS send_kb, s.log_send_rate AS send_kb_s,
       s.redo_queue_size AS redo_kb, s.redo_rate AS redo_kb_s,
       CASE WHEN s.redo_rate > 0 THEN s.redo_queue_size / s.redo_rate END AS est_redo_s,
       s.last_commit_time
FROM sys.dm_hadr_database_replica_states AS s
JOIN sys.availability_replicas AS r ON r.replica_id = s.replica_id
JOIN sys.availability_groups   AS ag ON ag.group_id  = s.group_id
ORDER BY ag.name, r.replica_server_name;
```

```text
ag      replica  db    state          is_suspended  send_kb  send_kb_s  redo_kb  redo_kb_s  est_redo_s  last_commit_time
ShopAG  SQLA     Shop  SYNCHRONIZED   0             0        NULL       0        NULL       NULL        2026-12-15 09:31:04
ShopAG  SQLB     Shop  SYNCHRONIZED   0             12       41000      340      28000      0           2026-12-15 09:31:04
ShopAG  SQLDR    Shop  SYNCHRONIZING  0             48200    9500       91000    22000      4           2026-12-15 09:30:12
```

Reading it: SQLDR is async and about 50 MB behind in sending: at 9.5 MB/s that is roughly 5 seconds of potential loss, plus 4 seconds to finish redo. Compare `last_commit_time` between primary and secondary for a direct staleness measure. `is_suspended = 1` means data movement was paused (manually, or after an error such as a full disk on the secondary); the primary log then cannot truncate.

### Failover walk-through
Planned manual failover with no data loss, executed on the target secondary (which must be SYNCHRONIZED and synchronous-commit):

```sql
ALTER AVAILABILITY GROUP ShopAG FAILOVER;
```

Disaster, with the primary gone and only an async replica reachable:

```sql
ALTER AVAILABILITY GROUP ShopAG FORCE_FAILOVER_ALLOW_DATA_LOSS;
-- after the old primary returns, its databases are SUSPENDED: decide which to keep
ALTER DATABASE Shop SET HADR RESUME;
```

After a forced failover the other secondaries are suspended and must be resumed manually, and the former primary can contain transactions never sent: those are discarded when it resumes as a secondary (take a backup of them first if business wants to reconcile). Gotchas: a forced failover with quorum lost requires starting the cluster with `/forcequorum` first; set `REQUIRED_SYNCHRONIZED_SECONDARIES_TO_COMMIT` (2017+) so the primary refuses commits when too few synchronous replicas are current, trading availability for guaranteed zero loss.

### Cluster and quorum behaviour that bites in interviews
- An AG health failure is detected by `HEALTH_CHECK_TIMEOUT` (default 30 s) and `FAILURE_CONDITION_LEVEL` (default 3); lowering them speeds failover but raises false-failover risk in busy or CPU-bound servers.
- Automatic failover needs: synchronous replicas, `FAILOVER_MODE = AUTOMATIC`, both SYNCHRONIZED, and a healthy quorum. Maximum automatic failover partners: 3 replicas in 2016+ (primary plus 2 sync secondaries).
- Use **node majority plus a cloud witness or file share witness** for an even number of nodes. Two nodes without a witness lose the cluster when one fails.
- Dynamic quorum and dynamic witness (Windows 2012 R2+) adjust votes automatically, but do not rely on them for site failures; set `NodeWeight = 0` for DR-site nodes so a WAN split does not take down the primary site.

```sql
SELECT member_name, member_type_desc, member_state_desc, number_of_quorum_votes
FROM sys.dm_hadr_cluster_members;
```

### Readable secondary performance notes
Read-only workloads on a secondary use snapshot isolation implicitly (no locking hints needed or honoured), with row versions stored in secondary tempdb, and a 14-byte version pointer is added to modified rows on the primary, causing page splits if fill factor was tight. A long report on the secondary can block redo thread from applying DDL or ghost cleanup (`HADR_REDO` style blocking, visible as growing redo queue). Statistics for secondaries are created as temporary stats in tempdb because the secondary is read-only, so indexes stats may differ; run reports sparingly with the right indexes created on primary. Rule of thumb: offload read workloads that tolerate seconds of staleness, and keep reports under a few minutes.

### Version notes
- Standard Edition Basic AG: one database per AG, two replicas, no readable secondary. 2025 extends contained AG and distributed topology rules but Basic remains limited.
- 2016: up to 3 synchronous replicas, direct seeding, SSL for DTC.
- 2017: read-scale AGs with cluster type NONE, and `REQUIRED_SYNCHRONIZED_SECONDARIES_TO_COMMIT`.
- 2019: up to 5 synchronous replicas, secondary-to-primary read-write connection redirection, faster database recovery with ADR.
- 2022: contained AGs, Managed Instance link, `TLS 1.3` support, parallel redo improvements.
- 2025: faster failover by improving redo, and more logging for the Managed Instance link with failback to SQL Server 2022 and 2025.
- Azure SQL Database: failover group grace period is the data loss window you accept with `GracePeriodWithDataLossHours`; planned failover is always full-sync with no loss.

### Interview angles
- "Synchronous AG, primary dies, did we lose data?" Not for commits acknowledged to the client, provided the replica was SYNCHRONIZED; but redo may still need time to catch up before the database is online.
- "FCI or AG?" FCI protects the whole instance including jobs and logins with shared storage and no data copy; AG gives separate storage and readable copies but needs object sync (or contained AG).
- "Why does the primary log keep growing?" Query `log_reuse_wait_desc`, then check for a suspended or lagging replica.

## Key points
- HA handles local failures; DR handles site loss; define RPO and RTO first.
- AGs replicate databases with sync or async commit, listeners and readable secondaries.
- FCIs protect the whole instance with shared storage but not the storage itself.
- Log shipping is simple, manual and cheap DR.
- Contained and distributed AGs ease instance-object sync and cross-site links.
- Azure SQL has built-in HA; use geo-replication or failover groups for regional DR.
- Monitor send and redo queues, and test failover regularly.
- HA never replaces backups.

## Quiz
Q: Which commit mode gives zero data loss on failover?
- [ ] Asynchronous commit
- [x] Synchronous commit
- [ ] Log shipping

Why: The primary waits for the secondary to harden the log before acknowledging commit.

Q: What does a Failover Cluster Instance not protect against?
- [ ] Host server failure
- [x] Loss or corruption of the shared storage
- [ ] OS crash on a node

Why: All nodes share the same storage, so it is a single point of failure unless replicated separately.

Q: What does an auto-failover group provide to applications?
- [ ] Automatic indexing
- [x] Stable read-write and read-only listener endpoints across failovers
- [ ] Faster queries

Why: Endpoints remain the same after failover, so connection strings need not change.

Q: Why can a large send queue on an AG primary cause log growth?
- [ ] It deletes backups
- [x] Log records cannot be truncated until sent and hardened on replicas
- [ ] It disables checkpoints

Why: log_reuse_wait_desc shows AVAILABILITY_REPLICA while a replica lags.

Q: In a synchronous-commit AG, when does the secondary acknowledge a commit to the primary?
- [ ] After redo has applied the change to the data pages
- [x] After the log block is hardened on the secondary's disk
- [ ] Before the log block is received

Why: Redo is asynchronous, so a readable secondary can lag even though no committed data is at risk.

Q: A two-node cluster has no witness and one node fails. What typically happens?
- [ ] The surviving node keeps running because it is a majority
- [x] Quorum is lost and the cluster stops, because one of two votes is not a majority
- [ ] The AG switches to asynchronous mode automatically

Why: A witness (cloud or file share) gives an odd vote count so a single node failure keeps quorum.
