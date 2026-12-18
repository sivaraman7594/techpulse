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
