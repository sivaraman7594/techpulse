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
- Failover is either **planned manual** (no data loss when synchronized) or **forced** (`FORCE_FAILOVER_ALLOW_DATA_LOSS`) for disaster.
- Quorum design (witness, cloud witness) decides whether the cluster survives a node or site loss; mis-set quorum is a frequent cause of unexpected outages.

## Failover Cluster Instances
An **FCI** installs one SQL Server instance across multiple WSFC nodes that share storage (SAN, Storage Spaces Direct, Azure shared disks or SMB). Only one node owns the instance at a time; on failure another node starts it and runs crash recovery. Clients connect to a virtual network name. An FCI protects against server failure, not against storage failure, corruption or database-level issues, and all databases move together. Combine FCI with AGs for local HA plus remote DR (AG replicas with an FCI as a member are supported with restrictions: no automatic AG failover for FCI members).

## Log shipping
The simplest DR approach: jobs back up the log on the primary, copy files to the secondary, and restore them (`NORECOVERY` or `STANDBY`).

```mermaid
sequenceDiagram
    participant P as "Primary"
    participant Share as "Backup share"
    participant S as "Secondary"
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
