<!-- part: Compute & performance -->
# Virtual Warehouses

> Warehouses are Snowflake's elastic compute; learn how sizes map to credits, when to scale up or out, how auto-suspend and multi-cluster work, and how to design workload isolation.

## What a warehouse is

A **virtual warehouse** is a named cluster of compute resources that executes queries, DML and data loading. It holds no data permanently; it holds a local SSD cache. You pay credits per second (60-second minimum each time it starts or resumes) while it is running.

```mermaid
flowchart TD
    Q["Queries"] --> WH["Warehouse (1 to N clusters)"]
    WH --> N1["Node 1: CPU, RAM, SSD cache"]
    WH --> N2["Node 2: CPU, RAM, SSD cache"]
    WH --> N3["Node n"]
    N1 --> ST["Shared storage"]
    N2 --> ST
    N3 --> ST
```

## Sizes and credits

Each size step doubles the nodes and doubles the hourly credit rate. (Standard warehouses; credit price depends on edition, region and contract, commonly about 2 to 4 USD per credit.)

| Size | Nodes (servers) | Credits per hour | Credits per second |
|---|---|---|---|
| X-Small | 1 | 1 | 0.0003 |
| Small | 2 | 2 | 0.0006 |
| Medium | 4 | 4 | 0.0011 |
| Large | 8 | 8 | 0.0022 |
| X-Large | 16 | 16 | 0.0044 |
| 2X-Large | 32 | 32 | 0.0089 |
| 3X-Large | 64 | 64 | 0.0178 |
| 4X-Large | 128 | 128 | 0.0356 |
| 5X-Large | 256 | 256 | 0.0711 |
| 6X-Large | 512 | 512 | 0.1422 |

Snowpark-optimized warehouses cost 1.5x per size at the time of writing (see below). Gen2 warehouses and other new compute generations may use different rates; check your region's service consumption table.

**Cost arithmetic.** A Large warehouse (8 credits/hour) running 20 minutes uses 8 x 20/60 = 2.67 credits. If a query that takes 40 minutes on Medium (4 credits/h = 2.67 credits) takes 20 minutes on Large (2.67 credits), larger is free *and* faster. That linear scaling holds for well-parallelizable queries, which is why "bigger and shorter" often costs the same.

## Creating and altering warehouses

```sql
CREATE OR REPLACE WAREHOUSE etl_wh
  WAREHOUSE_SIZE      = 'MEDIUM'
  AUTO_SUSPEND        = 60            -- seconds idle before suspending
  AUTO_RESUME         = TRUE
  INITIALLY_SUSPENDED = TRUE
  MIN_CLUSTER_COUNT   = 1
  MAX_CLUSTER_COUNT   = 1
  STATEMENT_TIMEOUT_IN_SECONDS        = 7200
  STATEMENT_QUEUED_TIMEOUT_IN_SECONDS = 600
  COMMENT = 'Nightly ETL and loads';

CREATE OR REPLACE WAREHOUSE bi_wh
  WAREHOUSE_SIZE    = 'SMALL'
  AUTO_SUSPEND      = 300
  AUTO_RESUME       = TRUE
  MIN_CLUSTER_COUNT = 1
  MAX_CLUSTER_COUNT = 4
  SCALING_POLICY    = 'STANDARD'
  INITIALLY_SUSPENDED = TRUE;

ALTER WAREHOUSE etl_wh SET WAREHOUSE_SIZE = 'LARGE';     -- applies to NEW queries; running ones finish on old size
ALTER WAREHOUSE etl_wh SUSPEND;
ALTER WAREHOUSE etl_wh RESUME IF SUSPENDED;
ALTER WAREHOUSE bi_wh SET MAX_CLUSTER_COUNT = 6;
```

```sql
SHOW WAREHOUSES;
```

| name | state | type | size | min_cluster_count | max_cluster_count | started_clusters | running | queued | auto_suspend |
|---|---|---|---|---|---|---|---|---|---|
| ETL_WH | SUSPENDED | STANDARD | Large | 1 | 1 | 0 | 0 | 0 | 60 |
| BI_WH | STARTED | STANDARD | Small | 1 | 4 | 2 | 6 | 0 | 300 |

Resizing is instantaneous for new queries. Extra nodes start provisioning and may take seconds; the SSD cache of new nodes is cold.

## Auto-suspend and auto-resume

- `AUTO_SUSPEND` is idle seconds before shutdown. `NULL` or `0` disables it (dangerous).
- `AUTO_RESUME = TRUE` starts a suspended warehouse on the first query, normally in 1-2 seconds for sizes up to Large.
- Each resume bills at least 60 seconds. Suspending too aggressively (for example 5 seconds) with frequent queries pays the minimum repeatedly and loses the local cache.

Guidance:

| Workload | Suggested AUTO_SUSPEND |
|---|---|
| Scheduled ETL (jobs back to back) | 60 s |
| Ad hoc analysts | 60-300 s |
| BI dashboards with repeated queries | 300-600 s (cache benefits) |
| Warehouse used by one query per hour | 60 s |

The local data cache lives only while the warehouse is running. If a dashboard benefits from warm cache, a modest suspend time may cost less than the slower, cold queries.

**How it flows — warehouse lifecycle and billing**

```mermaid
flowchart LR
  Q["Query arrives<br/>warehouse suspended"]:::input --> R["AUTO_RESUME<br/>starts in 1-2 s"]:::step
  R --> B["Billing starts<br/>60-second minimum"]:::data
  B --> RUN["Queries run<br/>SSD cache warms up"]:::logic
  RUN --> I{"Idle longer than<br/>AUTO_SUSPEND?"}:::logic
  I -->|no| RUN
  I -->|yes| S["Suspend<br/>billing stops, cache lost"]:::warn
  S --> Q
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A warehouse wakes on the first query, bills per second with a one-minute floor, and shuts down after the idle timeout. Each suspend throws away the warm cache.

## Scaling up vs scaling out

```mermaid
flowchart LR
    A["Slow single query"] -->|"Scale UP: bigger size"| B["Large or XL warehouse"]
    C["Many concurrent queries queueing"] -->|"Scale OUT: more clusters"| D["Multi-cluster warehouse"]
    E["Heavy spill to disk"] -->|"Scale UP: more memory"| B
```

| Symptom | Fix | Why |
|---|---|---|
| One complex query is slow, scan-heavy | Scale **up** | More nodes scan and process in parallel |
| Query spills to local or remote storage | Scale **up** | Each size adds memory per query |
| Many users, queries queue (`QUEUED_OVERLOAD_TIME` high) | Scale **out** (multi-cluster) | Concurrency, not per-query speed |
| Small queries already fast | Neither; maybe smaller | Larger sizes will not help |
| Single huge file load | Neither; split files | Parallelism is per file |

**How it flows — scale up or scale out**

```mermaid
flowchart TD
  S["Symptom<br/>users report slow queries"]:::input --> Q{"Are queries<br/>queued?"}:::logic
  Q -->|yes, AVG_QUEUED above 0| OUT["Scale OUT<br/>raise MAX_CLUSTER_COUNT"]:::step
  Q -->|no| SP{"Spill to disk or<br/>one big scan slow?"}:::logic
  SP -->|yes| UP["Scale UP<br/>next warehouse size, more memory"]:::step
  SP -->|no| F["Fix the query<br/>pruning, joins, file count"]:::warn
  OUT --> M["Concurrency handled<br/>each cluster runs its own queries"]:::output
  UP --> M2["Single query faster<br/>cost per run often flat"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Queueing is a concurrency problem solved by more clusters, while spilling and slow scans need a bigger size. If neither applies, the query itself needs fixing.

A single query runs on one cluster only; multi-cluster never speeds up one query. Concurrency per cluster is governed by `MAX_CONCURRENCY_LEVEL` (default 8): the warehouse limits parallel statements based on resource use and queues the rest.

## Multi-cluster warehouses (Enterprise and above)

Set `MIN_CLUSTER_COUNT` < `MAX_CLUSTER_COUNT` to auto-scale clusters with load, up to 10 clusters.

| Mode | Settings | Behavior |
|---|---|---|
| Maximized | MIN = MAX > 1 | All clusters start with the warehouse; fixed capacity |
| Auto-scale | MIN < MAX | Clusters are added when queries queue and removed when load falls |

### Scaling policies

| Policy | Starts an extra cluster when | Shuts a cluster down when | Optimizes for |
|---|---|---|---|
| `STANDARD` (default) | A query is queued, or the system estimates enough work for the new cluster; the first start-up is immediate, then at most one new cluster per ~20 seconds | After 2 to 3 consecutive checks (about 1 minute each) show the load could be handled by fewer clusters | Performance, less queueing |
| `ECONOMY` | The system estimates the backlog would keep a new cluster busy for at least 6 minutes | After 5 to 6 consecutive checks | Credit saving; some queueing tolerated |

```sql
ALTER WAREHOUSE bi_wh SET SCALING_POLICY = 'ECONOMY';
```

**How it flows — multi-cluster auto-scale**

```mermaid
flowchart LR
  U["Dashboard rush<br/>many users at 9:00"]:::input --> C1["Cluster 1 busy<br/>queries start to queue"]:::step
  C1 --> P{"Scaling policy"}:::logic
  P -->|STANDARD| A["Add cluster at once<br/>then one per ~20 s"]:::step
  P -->|ECONOMY| B["Add only if backlog keeps<br/>a cluster busy 6 min"]:::step
  A --> N["Clusters 2..N share load<br/>up to MAX_CLUSTER_COUNT"]:::data
  B --> N
  N --> L{"Load drops for<br/>2-3 or 5-6 checks?"}:::logic
  L -->|yes| R["Retire a cluster<br/>back toward MIN_CLUSTER_COUNT"]:::output
  L -->|no| N
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Queueing triggers new clusters, quickly under STANDARD and cautiously under ECONOMY. When load falls for several consecutive checks, clusters are retired one by one.

Example: dashboard rush at 9:00. Policy STANDARD, MAX 4: cluster 2 starts when the first queries queue, cluster 3 after ~20 seconds if queueing continues, and so on. By 10:30 load drops and clusters retire one by one.

### Verifying scale-out in history

```sql
SELECT warehouse_name,
       DATE_TRUNC('hour', start_time) AS hr,
       MAX(cluster_number) AS clusters_used,
       SUM(credits_used)   AS credits
FROM snowflake.account_usage.warehouse_metering_history
WHERE start_time > DATEADD(day, -1, CURRENT_TIMESTAMP())
GROUP BY ALL
ORDER BY hr;
```

(Use `WAREHOUSE_EVENTS_HISTORY` for per-cluster start/stop events with cluster numbers.)

## Seeing load and queueing

```sql
SELECT warehouse_name,
       AVG(avg_running)         AS avg_running,
       AVG(avg_queued_load)     AS avg_queued,
       AVG(avg_blocked)         AS avg_blocked
FROM snowflake.account_usage.warehouse_load_history
WHERE start_time > DATEADD(day, -7, CURRENT_TIMESTAMP())
GROUP BY warehouse_name;
```

| WAREHOUSE_NAME | AVG_RUNNING | AVG_QUEUED | AVG_BLOCKED |
|---|---|---|---|
| BI_WH | 3.2 | 1.9 | 0.0 |
| ETL_WH | 1.1 | 0.0 | 0.0 |

Persistent `AVG_QUEUED > 0` on BI_WH: add clusters, not size. Check a query's queue time:

```sql
SELECT query_id, warehouse_size, queued_overload_time/1000 AS q_overload_s,
       queued_provisioning_time/1000 AS q_prov_s, total_elapsed_time/1000 AS total_s
FROM snowflake.account_usage.query_history
WHERE warehouse_name = 'BI_WH' AND start_time > DATEADD(hour, -2, CURRENT_TIMESTAMP())
ORDER BY queued_overload_time DESC LIMIT 5;
```

## Query Acceleration Service (QAS)

QAS offloads parts of eligible, scan-heavy queries (large scans with selective filters or aggregation) to serverless compute that scales independently of the warehouse. It protects a medium warehouse from outliers without permanently upsizing.

```sql
-- which recent queries would benefit?
SELECT query_id, eligible_query_acceleration_time, upper_limit_scale_factor
FROM snowflake.account_usage.query_acceleration_eligible
WHERE warehouse_name = 'BI_WH'
ORDER BY eligible_query_acceleration_time DESC LIMIT 5;

ALTER WAREHOUSE bi_wh SET ENABLE_QUERY_ACCELERATION = TRUE QUERY_ACCELERATION_MAX_SCALE_FACTOR = 8;
```

| QUERY_ID | ELIGIBLE_QUERY_ACCELERATION_TIME | UPPER_LIMIT_SCALE_FACTOR |
|---|---|---|
| 01b2c3...a1 | 412 | 8 |
| 01b2c3...b7 | 188 | 4 |

`QUERY_ACCELERATION_MAX_SCALE_FACTOR` caps the extra serverless compute as a multiple of the warehouse size (0 means unlimited). QAS is billed as serverless credits, so it is best when you have a few unpredictable large scans among many small queries. Queries with `LIMIT` and no `ORDER BY`, or highly non-selective ones, are usually not eligible.

## Snowpark-optimized warehouses

For memory-hungry workloads (ML training, large Python UDF state, big in-memory data frames), use `WAREHOUSE_TYPE = 'SNOWPARK-OPTIMIZED'`. Nodes have around 16x memory per node compared with standard.

```sql
CREATE WAREHOUSE ml_wh
  WAREHOUSE_SIZE = 'MEDIUM'
  WAREHOUSE_TYPE = 'SNOWPARK-OPTIMIZED'
  RESOURCE_CONSTRAINT = 'MEMORY_16X'
  AUTO_SUSPEND = 60;
```

| Property | Standard | Snowpark-optimized |
|---|---|---|
| Memory per node | Baseline | Much higher (up to 16x) |
| Minimum size | X-Small | Medium (for the default constraint) |
| Credit rate | 1x | About 1.5x per size |
| Best for | SQL, ELT, BI | ML training, heavy UDFs, large stored procedure state |

Use standard warehouses for SQL; switch only when jobs fail with out-of-memory errors in Python or Java code.

## Workload isolation design

The warehouse is the unit of isolation and cost attribution. Common layout:

```mermaid
flowchart TD
    A["Source systems"] --> L["LOAD_WH: Snowpipe and COPY"]
    L --> T["TRANSFORM_WH: dbt and tasks"]
    T --> M["Marts"]
    M --> B["BI_WH: multi-cluster dashboards"]
    M --> D["ANALYST_WH: ad hoc"]
    M --> S["DS_WH: Snowpark-optimized"]
```

| Warehouse | Size | Clusters | Suspend | Notes |
|---|---|---|---|---|
| LOAD_WH | M | 1 | 60 | Sized by file count, not data volume |
| TRANSFORM_WH | L | 1 | 60 | Scaled up for night windows, then back |
| BI_WH | S | 1-6 | 300 | STANDARD policy; protect SLAs |
| ANALYST_WH | M | 1-3 | 120 | ECONOMY policy; statement timeouts |
| DS_WH | M (Snowpark-opt.) | 1 | 60 | Memory-heavy jobs only |

Principles:

- **One workload per warehouse**: ETL spikes should never queue dashboards.
- **Group similar queries**: same size needs, same suspend profile, so cache stays warm and sizing is clean.
- **Do not create a warehouse per user**; idle warehouses waste cache and billing minimums.
- **Tag and attribute cost** with a role-to-warehouse mapping and `QUERY_TAG`.
- **Guardrails**: statement timeouts, resource monitors, and `STATEMENT_QUEUED_TIMEOUT_IN_SECONDS`.

### Resource monitors and budgets

```sql
USE ROLE ACCOUNTADMIN;
CREATE OR REPLACE RESOURCE MONITOR bi_monitor
  WITH CREDIT_QUOTA = 300
       FREQUENCY = MONTHLY
       START_TIMESTAMP = IMMEDIATELY
  TRIGGERS ON 75  PERCENT DO NOTIFY
           ON 95  PERCENT DO SUSPEND
           ON 100 PERCENT DO SUSPEND_IMMEDIATE;

ALTER WAREHOUSE bi_wh SET RESOURCE_MONITOR = bi_monitor;
```

`SUSPEND` lets running queries finish; `SUSPEND_IMMEDIATE` cancels them. Resource monitors count only warehouse credits; serverless features (Snowpipe, QAS, automatic clustering) are covered by **budgets** instead.

### Routing and assignment

Assign users a default warehouse and restrict via grants:

```sql
GRANT USAGE ON WAREHOUSE bi_wh TO ROLE analyst;
GRANT OPERATE ON WAREHOUSE bi_wh TO ROLE bi_admin;     -- suspend/resume
GRANT MODIFY  ON WAREHOUSE bi_wh TO ROLE platform;     -- resize
ALTER USER maria SET DEFAULT_WAREHOUSE = bi_wh;
```

## Right-sizing method

1. Start one size smaller than you think.
2. Run representative queries; record elapsed time and bytes spilled.
3. Double the size. If elapsed halves, keep doubling until gains drop below ~50%.
4. Pick the smallest size where the cost per run stops improving.
5. Re-check monthly: data growth changes the answer.

```sql
SELECT warehouse_size, COUNT(*) n,
       AVG(total_elapsed_time)/1000 avg_s,
       AVG(bytes_spilled_to_local_storage)/1e9 gb_local_spill,
       AVG(bytes_spilled_to_remote_storage)/1e9 gb_remote_spill
FROM snowflake.account_usage.query_history
WHERE warehouse_name = 'TRANSFORM_WH' AND start_time > DATEADD(day,-7,CURRENT_TIMESTAMP())
  AND execution_status = 'SUCCESS'
GROUP BY warehouse_size ORDER BY 1;
```

| WAREHOUSE_SIZE | N | AVG_S | GB_LOCAL_SPILL | GB_REMOTE_SPILL |
|---|---|---|---|---|
| Medium | 410 | 212.4 | 38.2 | 4.1 |
| Large | 95 | 96.8 | 1.3 | 0.0 |

Here Large halves runtime and removes spill, so cost per run is flat or lower.

## Warehouse cost reporting

```sql
SELECT warehouse_name,
       SUM(credits_used_compute)        AS compute_credits,
       SUM(credits_used_cloud_services) AS cloud_credits
FROM snowflake.account_usage.warehouse_metering_history
WHERE start_time >= DATEADD(day, -30, CURRENT_TIMESTAMP())
GROUP BY warehouse_name
ORDER BY compute_credits DESC;
```

| WAREHOUSE_NAME | COMPUTE_CREDITS | CLOUD_CREDITS |
|---|---|---|
| TRANSFORM_WH | 1440.2 | 31.5 |
| BI_WH | 980.7 | 12.9 |
| ANALYST_WH | 310.0 | 8.2 |

Idle burn check: compare `credits_used` with queries executed per hour; high credits with few queries signals oversized or non-suspending warehouses.

## Common mistakes

- `AUTO_SUSPEND = 0` or very large values on big warehouses.
- Using multi-cluster to speed up a single slow query.
- One shared warehouse for everything.
- Scaling to 4XL "just in case" instead of measuring.
- Setting `AUTO_SUSPEND` to 1-5 seconds with chatty workloads (repeated 60-second minimums and cold cache).
- Forgetting statement timeouts, so a bad cross join runs for the 2-day default limit.

## Key points
- Warehouses are independent compute clusters billed per second (60-second minimum per start); each size doubles nodes and credits.
- Scale up for slow or spilling individual queries; scale out (multi-cluster) for concurrency and queueing.
- Multi-cluster needs Enterprise; STANDARD policy favors performance, ECONOMY favors cost.
- Set `AUTO_SUSPEND` to roughly 60 seconds for batch and a few minutes for cache-friendly BI; always keep `AUTO_RESUME` on.
- Query Acceleration Service adds serverless compute for outlier scans; Snowpark-optimized warehouses supply extra memory.
- Isolate workloads by warehouse (load, transform, BI, ad hoc, data science) and attribute costs by warehouse and tags.
- Guard with resource monitors, statement timeouts and queue timeouts.
- Right-size empirically using elapsed time and spill metrics from QUERY_HISTORY.

## Quiz
Q: A Medium warehouse (4 credits/hour) runs for 30 minutes. How many credits are used?
- [ ] 4
- [x] 2
- [ ] 8
- [ ] 0.5
Why: 4 credits per hour times 0.5 hour equals 2 credits (billed per second after the first minute).

Q: Many dashboard users cause queries to queue on a small warehouse. Best fix?
- [ ] Resize to 6X-Large
- [ ] Disable auto-suspend
- [x] Make it a multi-cluster warehouse with a higher MAX_CLUSTER_COUNT
- [ ] Turn off the result cache
Why: Queueing is a concurrency problem, which scale-out clusters address, whereas bigger sizes speed individual queries.

Q: Which scaling policy waits longer before adding clusters to save credits?
- [ ] STANDARD
- [x] ECONOMY
- [ ] LAZY
- [ ] BALANCED
Why: ECONOMY starts a new cluster only if the backlog would keep it busy for several minutes.

Q: A query spills heavily to remote storage. What is the most direct remedy?
- [ ] Add more clusters
- [x] Use a larger warehouse size for more memory
- [ ] Shorten AUTO_SUSPEND
- [ ] Add a resource monitor
Why: Spilling means the working set exceeds memory, and each size step provides more memory per query.

Q: What is the minimum billed time when a warehouse resumes?
- [ ] 1 second
- [ ] 10 seconds
- [x] 60 seconds
- [ ] 10 minutes
Why: Compute is billed per second but with a 60-second minimum each time a warehouse starts.

Q: When should you choose a Snowpark-optimized warehouse?
- [ ] For all BI dashboards
- [ ] To use Time Travel
- [x] For memory-intensive jobs such as ML training or large in-memory Python processing
- [ ] To reduce storage cost
Why: These warehouses give much more memory per node at a higher credit rate, which suits large Snowpark workloads.
