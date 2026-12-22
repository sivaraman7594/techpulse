<!-- part: Foundations -->
# Snowflake Architecture

> Snowflake separates durable columnar storage, elastic compute (virtual warehouses) and a metadata-driven services layer, so you can scale each independently and pay only for what runs.

## Why Snowflake exists

Traditional on-premises warehouses (Teradata, Netezza, Oracle Exadata) were built as **shared-nothing** clusters: every node owns a slice of the data and a slice of the CPU. Adding capacity means adding nodes *and* redistributing data. Compute and storage grow together even when only one is the bottleneck, and a heavy ETL job competes with dashboards for the same cores.

Snowflake, launched on public cloud object storage, took a hybrid approach often called **multi-cluster, shared data**:

- Data lives once, in cloud object storage (S3, Azure Blob/ADLS, GCS).
- Compute clusters (virtual warehouses) are stateless-ish workers that read that shared data and cache hot pieces on local SSD.
- A global services layer holds metadata, security, optimization and transaction coordination.

```mermaid
flowchart TD
    subgraph CS["Cloud services layer"]
        AUTH["Authentication and RBAC"]
        OPT["Optimizer and compiler"]
        META["Metadata store"]
        TXN["Transaction manager"]
    end
    subgraph COMP["Compute layer"]
        W1["Warehouse ETL_WH"]
        W2["Warehouse BI_WH"]
        W3["Warehouse DS_WH"]
    end
    subgraph STORE["Storage layer"]
        MP["Micro-partitions in object storage"]
    end
    CS --> COMP
    W1 --> MP
    W2 --> MP
    W3 --> MP
    META -.->|"partition statistics"| OPT
```

## The three layers

### 1. Storage layer

When you load data, Snowflake reorganizes it into its own **compressed, columnar, immutable** file format and stores it in the cloud provider's object store. You never see the files; you only pay for compressed bytes (including Time Travel and Fail-safe retention). Key properties:

- **Columnar**: each column within a file is stored and compressed separately, so a query touching 3 of 80 columns reads roughly 3/80 of the bytes.
- **Immutable**: files are never updated in place. An `UPDATE` writes new micro-partitions and marks old ones as superseded. This is what makes Time Travel, zero-copy cloning and snapshot isolation cheap.
- **Encrypted** always (AES-256, hierarchical key model with rotation).
- **Single copy**: all warehouses read the same data, so there is no replication to a "reporting cluster".

### 2. Compute layer: virtual warehouses

A **virtual warehouse** is a named cluster of compute nodes (EC2/VM instances) you size with T-shirt sizes (XS to 6XL). Each warehouse:

- is independent: one warehouse cannot slow down another,
- runs queries in parallel across its nodes,
- keeps a **local SSD cache** of recently read micro-partition data,
- can be suspended (no credits burned) and resumed in seconds.

Chapter 7 covers sizing and cost in depth.

### 3. Cloud services layer

A multi-tenant, always-on brain that is not billed to your warehouse (up to a daily allowance of 10% of compute credits). It performs:

| Function | Examples |
|---|---|
| Authentication | SSO, MFA, key-pair auth, OAuth |
| Access control | RBAC, row access and masking policies |
| Query parsing and optimization | Plan generation, partition pruning decisions |
| Metadata management | Table/partition stats, min/max values, object definitions |
| Transaction management | ACID, snapshot isolation, locking on DML |
| Infrastructure management | Warehouse provisioning, security patches, upgrades |

## Micro-partitions and columnar storage

Snowflake automatically divides every table into **micro-partitions**: contiguous units of storage holding roughly **50-500 MB of uncompressed data** (typically 16 MB compressed). Rows are assigned in the order they arrive, then each partition is column-organized internally.

```mermaid
flowchart LR
    T["Table ORDERS"] --> P1["Micro-partition 1"]
    T --> P2["Micro-partition 2"]
    T --> P3["Micro-partition 3"]
    P1 --> C1["Column chunks: order_id, order_date, amount ..."]
    P1 --> H1["Header: min/max, distinct count, null count"]
```

For each micro-partition and each column Snowflake records metadata:

- minimum and maximum value,
- number of distinct values (approximate),
- null count,
- extra info used for optimization.

The optimizer uses these ranges to **prune**: if a query asks for `order_date = '2026-03-14'` and a partition has `min = 2026-01-01, max = 2026-01-31`, that partition is never read. Pruning is the single most important performance lever and gets its own treatment in chapter 8.

**How it flows — partition pruning**

```mermaid
flowchart LR
  Q["Query<br/>WHERE order_date = '2026-03-14'"]:::input --> O["Optimizer<br/>reads partition metadata only"]:::logic
  O --> M["Metadata store<br/>min/max per column per partition"]:::data
  M --> D{"Does 03-14 fall<br/>inside min..max?"}:::logic
  D -->|no| S["Skip partition<br/>never read from storage"]:::step
  D -->|yes| R["Scan partition<br/>only needed columns"]:::step
  R --> OUT["Filtered rows<br/>212 of 1840 partitions read"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
The optimizer compares the filter value with each partition's min/max range. Partitions that cannot contain the value are skipped, and only the surviving ones are scanned.

### Seeing it in practice

```sql
CREATE OR REPLACE TABLE sales.public.orders (
    order_id     NUMBER,
    customer_id  NUMBER,
    order_date   DATE,
    status       STRING,
    amount       NUMBER(12,2)
);

-- load ~600 million rows in date order, then inspect:
SELECT SYSTEM$CLUSTERING_INFORMATION('sales.public.orders', '(order_date)');
```

```json
{
  "cluster_by_keys" : "LINEAR(order_date)",
  "total_partition_count" : 1840,
  "total_constant_partition_count" : 1620,
  "average_overlaps" : 0.4,
  "average_depth" : 1.3,
  "partition_depth_histogram" : { "00001" : 1450, "00002" : 300, "00003" : 90 }
}
```

A low average depth means partitions barely overlap on `order_date`, so date-range queries prune extremely well.

### Metadata-only operations

Because statistics are precomputed, some queries never touch storage or even a warehouse:

```sql
SELECT COUNT(*) FROM sales.public.orders;
SELECT MIN(order_date), MAX(order_date) FROM sales.public.orders;
```

| COUNT(*) |
|---|
| 612480331 |

Both are answered from the metadata store in milliseconds. (They still need a running warehouse in most sessions, but scan zero bytes; the profile shows a "Metadata-based result" node.)

## What happens when a query runs

```mermaid
sequenceDiagram
    participant U as User or BI tool
    participant CS as Cloud services
    participant WH as Virtual warehouse
    participant ST as Object storage
    U->>CS: Submit SQL
    CS->>CS: Authenticate, parse, check privileges
    CS->>CS: Check result cache
    CS->>CS: Optimize and prune using metadata
    CS->>WH: Send execution plan
    WH->>ST: Fetch only needed micro-partitions and columns
    WH->>WH: Execute in parallel, cache on local SSD
    WH->>CS: Return result
    CS->>U: Result set and query ID
```

Step by step:

1. **Connect and authenticate** through the services layer (HTTPS/REST; drivers wrap this).
2. **Compile**: parse, resolve names, verify the role holds privileges on every object.
3. **Result cache check**: if the identical query text ran in the last 24 hours, the underlying data has not changed and the role is allowed, return the stored result at zero compute cost.
4. **Optimize**: cost-based optimization with partition statistics decides join order, pruning set, and parallelism. There are no user-visible indexes and no hints to tune.
5. **Execute** on the warehouse: each node scans its share of the pruned micro-partitions (from SSD cache if warm, otherwise from object storage), applying filters and projections early.
6. **Return** results; large sets are fetched in chunks from a result stage.

You can see the plan and compile outcome without running:

```sql
EXPLAIN USING TEXT
SELECT c.region, SUM(o.amount)
FROM sales.public.orders o
JOIN sales.public.customers c ON c.customer_id = o.customer_id
WHERE o.order_date >= '2026-01-01'
GROUP BY c.region;
```

```text
GlobalStats:
    partitionsTotal=1840
    partitionsAssigned=212
    bytesAssigned=3412304896
Operations:
1:0     ->Result  C.REGION, SUM(SUM(O.AMOUNT))
1:1          ->Aggregate  aggExprs: [SUM(SUM(O.AMOUNT))], groupKeys: [C.REGION]
1:2               ->Join  joinType: INNER (O.CUSTOMER_ID = C.CUSTOMER_ID)
1:3                    ->TableScan  SALES.PUBLIC.ORDERS  {order_id, ...}
1:4                    ->TableScan  SALES.PUBLIC.CUSTOMERS
```

`partitionsAssigned=212` out of `partitionsTotal=1840` is pruning in action.

## Caches in one glance

| Cache | Lives in | Scope | Lifetime |
|---|---|---|---|
| Metadata cache | Cloud services | Account | Persistent (statistics) |
| Result cache | Cloud services | Account, per-role access check | 24 h, extended to 31 days on reuse |
| Local disk (warehouse) cache | Warehouse SSD/RAM | One warehouse | Until suspended or evicted |

Details and tuning appear in chapter 8.

**How it flows — which cache answers a query**

```mermaid
flowchart TD
  Q["Query arrives<br/>same text, same role access"]:::input --> RC{"Result cache hit?<br/>data unchanged, under 24 h"}:::logic
  RC -->|yes| R1["Return stored result<br/>zero compute credits"]:::output
  RC -->|no| W{"Warehouse SSD cache<br/>holds the partitions?"}:::logic
  W -->|yes| R2["Read from local SSD<br/>fast, no storage fetch"]:::step
  W -->|no| R3["Fetch from object storage<br/>cold read"]:::warn
  R2 --> RES["Result computed<br/>stored in result cache"]:::data
  R3 --> RES
  RES --> OUT["Result returned<br/>to client"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The result cache is tried first and costs nothing. On a miss, the warehouse prefers its SSD cache and only falls back to slower object storage when the data is cold.

## Time Travel, Fail-safe and cloning (architecture payoffs)

Immutability gives you features that are architectural, not bolt-ons:

```sql
-- Query a table as it was an hour ago
SELECT COUNT(*) FROM sales.public.orders AT (OFFSET => -3600);

-- Undo an accidental drop
DROP TABLE sales.public.orders;
UNDROP TABLE sales.public.orders;

-- Instant, zero-copy clone for testing
CREATE TABLE sales.public.orders_dev CLONE sales.public.orders;
```

| COUNT(*) |
|---|
| 612201874 |

A clone copies only metadata pointers. Storage grows only when either side changes data, because changed rows create new micro-partitions. Time Travel retention is 1 day by default (up to 90 days on Enterprise and above); after it expires, a 7-day **Fail-safe** (Snowflake-recoverable only) applies to permanent tables.

## Editions

| Capability | Standard | Enterprise | Business Critical | Virtual Private Snowflake (VPS) |
|---|---|---|---|---|
| Time Travel | 1 day | Up to 90 days | Up to 90 days | Up to 90 days |
| Multi-cluster warehouses | No | Yes | Yes | Yes |
| Materialized views | No | Yes | Yes | Yes |
| Search optimization service | No | Yes | Yes | Yes |
| Column masking, row access policies | No | Yes | Yes | Yes |
| Periodic rekeying | No | Yes | Yes | Yes |
| Tri-Secret Secure / customer-managed keys | No | No | Yes | Yes |
| Private connectivity (PrivateLink, Private Link on Azure) | No | No | Yes | Yes |
| HIPAA / PCI / FedRAMP support | No | No | Yes | Yes |
| Dedicated metadata store and pool of compute | No | No | No | Yes |

Choose Enterprise for most production analytics (multi-cluster and long retention are the usual reasons). Business Critical is driven by compliance and private networking. Check current feature availability in the docs, because editions evolve.

## Snowflake versus alternatives

| Aspect | Traditional on-prem warehouse | Snowflake | Databricks (lakehouse) | Azure Synapse dedicated pool |
|---|---|---|---|---|
| Storage and compute coupling | Tightly coupled | Fully separated | Separated (Delta on object store) | Separated-ish, but tied to DWU scale |
| Scaling | Hardware purchase, redistribution | Resize or add clusters in seconds | Cluster autoscaling, Photon | Pause and scale DWUs (minutes) |
| Tuning burden | Indexes, distribution keys, vacuum | Minimal; clustering optional | Partitioning, Z-order, file compaction | Distribution keys, statistics, indexes |
| Workload isolation | Workload manager queues | Separate warehouses | Separate clusters/SQL warehouses | Workload classification |
| Data formats | Proprietary | Proprietary + Iceberg, external tables | Open (Delta, Parquet, Iceberg) | Proprietary + external |
| Best at | Fixed predictable workloads | SQL analytics, sharing, low ops | Data engineering, ML, streaming | Microsoft-centric DW |
| Cost model | CapEx | Per-second credits + storage | DBUs + cloud VMs | DWU-hours |

Snowflake leans toward "SQL warehouse as a managed service": you do not manage files, vacuuming or partition layouts. Databricks leans toward open file formats and code-first engineering (Spark, notebooks, ML). In practice many companies run both, sharing data via Iceberg or Delta-compatible tables. Snowflake's own support for Iceberg and Snowpark narrows the gap from its side.

## Under the hood: DML and concurrency

Because micro-partitions are immutable, DML works like this:

1. `UPDATE orders SET status = 'SHIPPED' WHERE order_id = 42` locates the micro-partition(s) containing the row using pruning.
2. It writes a new micro-partition with the changed row (and all other rows of that partition).
3. It atomically swaps the table's partition list in metadata.

Readers continue with the previous snapshot and never block. Writers to the same table queue behind a table lock for the commit (statements wait up to `LOCK_TIMEOUT`, default 43200 s). This is why many tiny single-row updates are an anti-pattern: each rewrites a whole partition.

**How it flows — an UPDATE on immutable partitions**

```mermaid
flowchart LR
  U["UPDATE orders<br/>SET status='SHIPPED' WHERE order_id=42"]:::input --> P["Prune<br/>find partition holding row 42"]:::logic
  P --> N["Write new partition<br/>changed row + untouched rows"]:::step
  N --> L{"Table lock free<br/>for commit?"}:::logic
  L -->|no| WT["Wait<br/>up to LOCK_TIMEOUT"]:::warn
  WT --> L
  L -->|yes| SW["Swap partition list<br/>atomic metadata change"]:::data
  SW --> OLD["Old partition kept<br/>for Time Travel"]:::data
  SW --> RD["Readers<br/>keep old snapshot, never block"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The changed row lands in a brand-new partition, and the commit is just an atomic swap of the table's partition list. Readers stay on the earlier snapshot, and the old partition remains for Time Travel.

```sql
SHOW PARAMETERS LIKE 'LOCK_TIMEOUT' IN ACCOUNT;
```

| key | value | default | level |
|---|---|---|---|
| LOCK_TIMEOUT | 43200 | 43200 | |

## Common mistakes

- Treating Snowflake like an OLTP database: row-by-row `INSERT`s and updates are slow and costly.
- Leaving a large warehouse running with `AUTO_SUSPEND` disabled.
- Sharing one warehouse between ETL and BI, then blaming "slow Snowflake".
- Assuming the result cache means "free forever": non-deterministic functions (`CURRENT_TIMESTAMP`, `RANDOM`) disable it.
- Believing cloned or time-traveled data is free: retained micro-partitions cost storage.

## Key points
- Three layers: storage (object store, columnar, immutable), compute (virtual warehouses), cloud services (metadata, optimizer, security, transactions).
- Storage and compute scale independently; every warehouse sees the same single copy of data.
- Tables are split automatically into micro-partitions (~16 MB compressed) with per-column min/max metadata used for pruning.
- Immutability enables Time Travel, zero-copy cloning and non-blocking reads.
- A query first checks the result cache, then optimizes with metadata, then scans only needed partitions and columns.
- Some aggregates (`COUNT(*)`, `MIN`, `MAX`) are answered from metadata without scanning data.
- Editions gate features: multi-cluster, 90-day Time Travel, and masking need Enterprise; private networking and customer keys need Business Critical.
- Snowflake minimizes tuning (no indexes), but data layout and warehouse design still decide cost and speed.

## Quiz
Q: Which layer is responsible for query optimization and metadata?
- [ ] Storage layer
- [ ] Virtual warehouse
- [x] Cloud services layer
- [ ] Client driver
Why: The cloud services layer parses, optimizes and holds partition statistics, while warehouses execute plans.

Q: What is a micro-partition?
- [ ] A user-defined partition key range
- [x] An automatically created, immutable, columnar storage unit of roughly 16 MB compressed
- [ ] A shard owned by exactly one warehouse node
- [ ] A secondary index
Why: Snowflake creates micro-partitions automatically as data loads and records column min/max metadata for each.

Q: Why can two warehouses query the same table without interfering?
- [ ] Data is replicated to each warehouse
- [ ] Queries are serialized globally
- [x] All warehouses read one shared copy of data in object storage and have independent compute
- [ ] Each warehouse locks the table exclusively
Why: Compute is separated from shared storage, and immutable partitions allow snapshot reads.

Q: Which feature requires at least Enterprise edition?
- [ ] Zero-copy cloning
- [ ] Result cache
- [x] Multi-cluster warehouses
- [ ] COPY INTO
Why: Multi-cluster warehouses, 90-day Time Travel, materialized views and masking policies start at Enterprise.

Q: What does an UPDATE do physically?
- [ ] Modifies bytes inside the existing micro-partition
- [x] Writes new micro-partitions containing the changed rows and swaps metadata
- [ ] Appends to a transaction log only
- [ ] Rebuilds the entire table
Why: Partitions are immutable, so changes produce new partitions and the old ones remain for Time Travel.

Q: A query `SELECT COUNT(*) FROM big_table` scans almost no data because of?
- [ ] Local disk cache
- [ ] Clustering keys
- [x] Table statistics stored in the metadata layer
- [ ] Search optimization service
Why: Row counts are maintained per micro-partition in metadata, so the count can be computed without reading data files.
