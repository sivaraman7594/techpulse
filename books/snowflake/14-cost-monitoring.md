<!-- part: Governance & operations -->
# Cost Management and Monitoring
> Snowflake bills for compute credits, storage and data transfer, and the ACCOUNT_USAGE views give you everything needed to attribute, alert on, and reduce that spend.

## The credits model

| Cost type | Billed for | Unit |
|---|---|---|
| Virtual warehouse compute | Time warehouses run (per second, 60-second minimum on each resume) | Credits per hour by size |
| Cloud services | Metadata, authentication, query compilation, optimization | Credits, subject to the 10 percent rule |
| Serverless features | Snowpipe, auto-clustering, search optimization, materialized views, serverless tasks, replication, dynamic table refresh on managed compute | Credits by feature rate |
| Storage | Average compressed bytes per month (active, Time Travel, Fail-safe) | Per TB per month |
| Data transfer | Egress across regions or clouds | Per TB |
| AI services | Cortex functions, Document AI and similar | Credits or tokens |

Warehouse credits per hour double with each size:

| Size | XS | S | M | L | XL | 2XL | 3XL | 4XL |
|---|---|---|---|---|---|---|---|---|
| Credits/hour | 1 | 2 | 4 | 8 | 16 | 32 | 64 | 128 |

The price per credit depends on edition and cloud region, for example around 2 to 4 USD for Standard through Business Critical on-demand. Capacity (pre-purchased) contracts reduce the rate.

### Cloud services and the 10 percent rule

Cloud services usage is billed only to the extent it exceeds **10 percent of the daily warehouse compute credits**. If you use 100 warehouse credits in a day and 8 cloud services credits, the 8 are free. If you use 15, you pay for 5. Heavy metadata operations (huge numbers of tiny queries, `SHOW` commands in loops, many `INFORMATION_SCHEMA` calls) are the usual culprits.

```sql
SELECT usage_date,
       SUM(credits_used_compute)                  AS compute,
       SUM(credits_used_cloud_services)           AS cloud_services,
       SUM(credits_adjustment_cloud_services)     AS adjustment,
       SUM(credits_billed)                        AS billed
FROM snowflake.account_usage.metering_daily_history
WHERE usage_date >= DATEADD('day', -14, CURRENT_DATE())
GROUP BY 1 ORDER BY 1 DESC;
```

```text
USAGE_DATE  COMPUTE  CLOUD_SERVICES  ADJUSTMENT  BILLED
2026-12-17  412.30   31.20           -31.20      412.30
2026-12-16  398.10   52.80           -39.81      411.09
```

Row 2 shows cloud services of 52.8 credits against a 39.81 allowance (10 percent of 398.1), so 12.99 credits are billed.

**How it flows — the 10 percent cloud services rule**

```mermaid
flowchart LR
  W["Daily warehouse compute<br/>398.1 credits"]:::data --> AL["Allowance<br/>10 percent = 39.81"]:::logic
  CS["Cloud services used<br/>52.8 credits"]:::input --> CMP{"Used above<br/>allowance?"}:::logic
  AL --> CMP
  CMP -->|no| FR["Adjustment cancels usage<br/>cloud services free"]:::output
  CMP -->|yes| EX["Bill the excess<br/>52.8 - 39.81 = 12.99"]:::warn
  EX --> BL["Credits billed<br/>compute + excess"]:::data
  FR --> BL
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each day Snowflake grants a free allowance of 10 percent of compute credits. Only cloud services usage beyond that line is added to the bill.

### Storage

Storage is billed on compressed size, averaged daily. It includes active data, Time Travel, Fail-safe, and data retained for clones. Staged files in internal stages count too.

```sql
SELECT table_catalog || '.' || table_schema || '.' || table_name AS full_name,
       ROUND(active_bytes / POWER(1024,4), 3)       AS active_tb,
       ROUND(time_travel_bytes / POWER(1024,4), 3)  AS time_travel_tb,
       ROUND(failsafe_bytes / POWER(1024,4), 3)     AS failsafe_tb,
       ROUND(retained_for_clone_bytes / POWER(1024,4), 3) AS clone_tb
FROM snowflake.account_usage.table_storage_metrics
WHERE deleted = FALSE
ORDER BY active_bytes + time_travel_bytes + failsafe_bytes DESC
LIMIT 10;
```

```text
FULL_NAME                  ACTIVE_TB  TIME_TRAVEL_TB  FAILSAFE_TB  CLONE_TB
PROD.RAW.EVENTS            12.400     8.900           6.100        0.000
PROD.SILVER.EVENTS_CLEAN    3.100     0.400           0.350        0.000
```

Typical storage savers: shorten retention on staging, make rebuildable tables transient, drop forgotten clones and old databases, purge unused stage files with `REMOVE`, and review tables with very large `TIME_TRAVEL_BYTES`.

## Resource monitors

A resource monitor tracks credits over a period and triggers actions on thresholds. It covers warehouse compute (not serverless features; use budgets for those).

```sql
USE ROLE ACCOUNTADMIN;

-- Account-level safety net
CREATE RESOURCE MONITOR account_cap
  WITH CREDIT_QUOTA = 5000
       FREQUENCY = MONTHLY START_TIMESTAMP = IMMEDIATELY
  TRIGGERS ON 75  PERCENT DO NOTIFY
           ON 90  PERCENT DO NOTIFY
           ON 100 PERCENT DO SUSPEND
           ON 110 PERCENT DO SUSPEND_IMMEDIATE;
ALTER ACCOUNT SET RESOURCE_MONITOR = account_cap;

-- Per-warehouse monitor
CREATE RESOURCE MONITOR bi_monitor
  WITH CREDIT_QUOTA = 600 FREQUENCY = MONTHLY START_TIMESTAMP = IMMEDIATELY
  NOTIFY_USERS = (ana, ops_lead)
  TRIGGERS ON 80 PERCENT DO NOTIFY
           ON 100 PERCENT DO SUSPEND;
ALTER WAREHOUSE bi_wh SET RESOURCE_MONITOR = bi_monitor;

SHOW RESOURCE MONITORS;
```

| Action | Effect |
|---|---|
| NOTIFY | Sends alert to account admins and notify users |
| SUSPEND | Waits for running queries to finish, then suspends assigned warehouses |
| SUSPEND_IMMEDIATE | Cancels running queries and suspends |

Monitors check usage roughly every 15 minutes, so a warehouse can overshoot slightly. Set the SUSPEND threshold below the budget you can tolerate.

**How it flows — monitor thresholds on spend**

```mermaid
flowchart TD
  U["Warehouses consume credits<br/>checked about every 15 min"]:::input --> T{"Percent of quota<br/>used"}:::logic
  T -->|75 or 90| N["NOTIFY<br/>admins and notify users"]:::step
  T -->|100| S["SUSPEND<br/>running queries finish"]:::warn
  T -->|110| SI["SUSPEND_IMMEDIATE<br/>running queries cancelled"]:::warn
  S --> R["Warehouses stopped<br/>until quota raised or period resets"]:::data
  SI --> R
  N --> C["Spend continues<br/>team can react early"]:::output
  SV["Serverless features<br/>Snowpipe, clustering"]:::input -.->|not covered| BD["Budget tracks them<br/>email or webhook alert"]:::step
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Thresholds escalate from alerts to a soft stop to a hard stop. Resource monitors only see warehouse credits, so budgets watch serverless spend.

## Budgets

Budgets track credit spend for a custom group of objects (warehouses, serverless features, tagged resources) against a monthly limit, with notification by email, queue, or webhook. They cover serverless compute, unlike resource monitors.

```sql
USE ROLE ACCOUNTADMIN;
-- Custom budget (notification setup also available in Snowsight)
CREATE SNOWFLAKE.CORE.BUDGET finance_budget();
CALL finance_budget!SET_SPENDING_LIMIT(2000);
CALL finance_budget!ADD_RESOURCE(
  SELECT SYSTEM$REFERENCE('WAREHOUSE', 'BI_WH', 'SESSION', 'APPLYBUDGET'));
CALL finance_budget!SET_EMAIL_NOTIFICATIONS('finops@example.com');
```

Use tags (`cost_center`) and budgets together so finance sees spend by team.

## Usage queries

### Warehouse credits per day

```sql
SELECT DATE_TRUNC('day', start_time)::DATE AS day,
       warehouse_name,
       ROUND(SUM(credits_used_compute), 2) AS compute_credits,
       ROUND(SUM(credits_used_cloud_services), 2) AS cs_credits
FROM snowflake.account_usage.warehouse_metering_history
WHERE start_time >= DATEADD('day', -14, CURRENT_TIMESTAMP())
GROUP BY 1, 2
ORDER BY 1 DESC, 3 DESC;
```

```text
DAY         WAREHOUSE_NAME  COMPUTE_CREDITS  CS_CREDITS
2026-12-17  ETL_WH          196.50           4.20
2026-12-17  BI_WH           88.75            9.10
```

### Top queries by cost

Per-query credit attribution is available from `QUERY_ATTRIBUTION_HISTORY`, which splits warehouse cost among concurrent queries.

```sql
SELECT qa.query_id, qa.user_name, qa.warehouse_name,
       ROUND(qa.credits_attributed_compute, 4) AS credits,
       LEFT(qh.query_text, 80) AS query_start
FROM snowflake.account_usage.query_attribution_history qa
JOIN snowflake.account_usage.query_history qh USING (query_id)
WHERE qa.start_time >= DATEADD('day', -7, CURRENT_TIMESTAMP())
ORDER BY credits DESC
LIMIT 10;
```

```text
QUERY_ID   USER_NAME  WAREHOUSE_NAME  CREDITS  QUERY_START
01b9...    SVC_ETL    ETL_WH          12.4102  MERGE INTO gold.fact_events USING ...
```

If that view is not available, approximate with execution time times warehouse size:

```sql
SELECT query_id, user_name, warehouse_name, warehouse_size,
       total_elapsed_time/1000 AS secs,
       bytes_scanned/POWER(1024,3) AS gb_scanned,
       partitions_scanned, partitions_total
FROM snowflake.account_usage.query_history
WHERE start_time >= DATEADD('day', -7, CURRENT_TIMESTAMP())
  AND warehouse_name IS NOT NULL
ORDER BY total_elapsed_time DESC
LIMIT 10;
```

### Long-running and inefficient queries

```sql
-- Long-running
SELECT query_id, user_name, execution_status, total_elapsed_time/60000 AS minutes
FROM snowflake.account_usage.query_history
WHERE start_time >= DATEADD('day', -1, CURRENT_TIMESTAMP())
  AND total_elapsed_time > 10*60*1000
ORDER BY total_elapsed_time DESC;

-- Spilling to remote storage (undersized warehouse or bad query)
SELECT query_id, warehouse_size, bytes_spilled_to_remote_storage/POWER(1024,3) AS remote_spill_gb
FROM snowflake.account_usage.query_history
WHERE bytes_spilled_to_remote_storage > 0
  AND start_time >= DATEADD('day', -7, CURRENT_TIMESTAMP())
ORDER BY 3 DESC LIMIT 10;

-- Poor pruning: scanned nearly all partitions of large tables
SELECT query_id, partitions_scanned, partitions_total,
       ROUND(partitions_scanned / NULLIF(partitions_total,0), 2) AS scan_ratio
FROM snowflake.account_usage.query_history
WHERE partitions_total > 10000 AND start_time >= DATEADD('day', -7, CURRENT_TIMESTAMP())
ORDER BY scan_ratio DESC LIMIT 10;
```

### INFORMATION_SCHEMA for real-time inspection

`ACCOUNT_USAGE` has latency (45 minutes to 3 hours, depending on the view) but a year of history. `INFORMATION_SCHEMA` table functions are immediate but limited to 7 or 14 days and one database's scope.

```sql
SELECT query_id, query_text, total_elapsed_time, execution_status
FROM TABLE(information_schema.query_history_by_warehouse(
       WAREHOUSE_NAME => 'BI_WH', RESULT_LIMIT => 50))
WHERE execution_status = 'RUNNING';

SELECT * FROM TABLE(information_schema.warehouse_load_history(
       DATE_RANGE_START => DATEADD('hour', -2, CURRENT_TIMESTAMP()),
       WAREHOUSE_NAME => 'BI_WH'));
```

`WAREHOUSE_LOAD_HISTORY` shows `AVG_QUEUED_LOAD`; sustained queueing suggests a larger warehouse or multi-cluster settings.

### Serverless feature costs

```sql
SELECT 'AUTO_CLUSTERING' AS feature, SUM(credits_used) AS credits
FROM snowflake.account_usage.automatic_clustering_history
WHERE start_time >= DATEADD('day', -30, CURRENT_TIMESTAMP())
UNION ALL
SELECT 'SNOWPIPE', SUM(credits_used)
FROM snowflake.account_usage.pipe_usage_history
WHERE start_time >= DATEADD('day', -30, CURRENT_TIMESTAMP())
UNION ALL
SELECT 'SERVERLESS_TASKS', SUM(credits_used)
FROM snowflake.account_usage.serverless_task_history
WHERE start_time >= DATEADD('day', -30, CURRENT_TIMESTAMP())
UNION ALL
SELECT 'SEARCH_OPT', SUM(credits_used)
FROM snowflake.account_usage.search_optimization_history
WHERE start_time >= DATEADD('day', -30, CURRENT_TIMESTAMP());
```

## Query tagging

Tags on queries enable chargeback by team, job, or dashboard.

```sql
ALTER SESSION SET QUERY_TAG = '{"team":"finance","job":"daily_close","env":"prod"}';

SELECT PARSE_JSON(query_tag):team::STRING AS team,
       COUNT(*) AS queries,
       ROUND(SUM(total_elapsed_time)/3600000, 2) AS exec_hours
FROM snowflake.account_usage.query_history
WHERE query_tag <> '' AND start_time >= DATEADD('day', -30, CURRENT_TIMESTAMP())
GROUP BY 1 ORDER BY 3 DESC;
```

```text
TEAM       QUERIES  EXEC_HOURS
finance    18240    212.40
marketing  9031     85.10
```

Set the tag in tools: Python connector `session_parameters={"QUERY_TAG": "..."}`, dbt `query_tag` config, Power BI custom connection options, or a `ALTER USER svc SET QUERY_TAG='...'` default. In addition, assign **object tags** to warehouses (`ALTER WAREHOUSE bi_wh SET TAG cost_center = 'BI'`) and join `TAG_REFERENCES` to `WAREHOUSE_METERING_HISTORY` for chargeback by cost center.

**How it flows — chargeback by tag**

```mermaid
flowchart LR
  T1["Object tag on warehouse<br/>cost_center = BI"]:::input --> J["Join TAG_REFERENCES<br/>to WAREHOUSE_METERING_HISTORY"]:::logic
  T2["QUERY_TAG on session<br/>team, job, env as JSON"]:::input --> QH["QUERY_HISTORY<br/>and attribution history"]:::data
  J --> AG["Aggregate credits<br/>per cost center"]:::step
  QH --> AG2["Aggregate hours or credits<br/>per team"]:::step
  AG --> REP["Monthly report<br/>chargeback to finance"]:::output
  AG2 --> REP
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Tags on warehouses split cost by owner, and query tags split shared-warehouse cost by team. Both roll up into one chargeback report.

```sql
SELECT tr.tag_value AS cost_center, SUM(w.credits_used) AS credits
FROM snowflake.account_usage.warehouse_metering_history w
JOIN snowflake.account_usage.tag_references tr
  ON tr.object_name = w.warehouse_name AND tr.domain = 'WAREHOUSE'
 AND tr.tag_name = 'COST_CENTER'
WHERE w.start_time >= DATE_TRUNC('month', CURRENT_DATE())
GROUP BY 1 ORDER BY 2 DESC;
```

## Python: daily cost report

```python
import snowflake.connector, os, pandas as pd

conn = snowflake.connector.connect(
    account=os.environ["SF_ACCOUNT"], user=os.environ["SF_USER"],
    authenticator="SNOWFLAKE_JWT", private_key_file=os.environ["SF_KEY"],
    role="FINOPS_ROLE", warehouse="ADMIN_XS_WH")

sql = """
SELECT warehouse_name, SUM(credits_used) AS credits
FROM snowflake.account_usage.warehouse_metering_history
WHERE start_time >= DATEADD('day', -1, CURRENT_TIMESTAMP())
GROUP BY 1 ORDER BY 2 DESC
"""
df = pd.read_sql(sql, conn)
price = 3.0
df["usd"] = (df["CREDITS"] * price).round(2)
print(df.head())
if df["usd"].sum() > 1500:
    print("ALERT: daily spend above threshold")
```

```text
  WAREHOUSE_NAME  CREDITS     usd
0         ETL_WH   196.50  589.50
1          BI_WH    88.75  266.25
```

Grant a finance role access with `GRANT IMPORTED PRIVILEGES ON DATABASE snowflake TO ROLE finops_role;` or fine-grained `SNOWFLAKE.USAGE_VIEWER` and `SNOWFLAKE.GOVERNANCE_VIEWER` database roles.

## Alerts

```sql
CREATE OR REPLACE ALERT ops.credit_spike
  WAREHOUSE = admin_xs_wh
  SCHEDULE = '60 MINUTE'
  IF (EXISTS (
    SELECT 1 FROM snowflake.account_usage.warehouse_metering_history
    WHERE start_time >= DATEADD('hour', -1, CURRENT_TIMESTAMP())
    GROUP BY warehouse_name HAVING SUM(credits_used) > 50))
  THEN CALL SYSTEM$SEND_EMAIL('ops_email_int', 'finops@example.com',
                              'Credit spike', 'A warehouse used more than 50 credits in an hour');
ALTER ALERT ops.credit_spike RESUME;
```

## Cost optimization checklist

```mermaid
flowchart TD
    A["Find top spenders (warehouse, query, user)"] --> B["Right-size warehouse"]
    B --> C["Tune AUTO_SUSPEND and AUTO_RESUME"]
    C --> D["Improve pruning and avoid spills"]
    D --> E["Reduce storage retention and clones"]
    E --> F["Set monitors, budgets and alerts"]
    F --> A
```

1. Set `AUTO_SUSPEND` to 60 seconds for interactive warehouses and as low as possible for ETL; avoid 0 (never suspend).
2. Remember the 60-second billing minimum on each resume; do not suspend and resume repeatedly in tight loops.
3. Right-size: if a query takes 40 minutes on M and scales near-linearly, L finishes in about 20 minutes for the same credits. Measure, do not guess.
4. Consolidate warehouses by workload; many half-idle warehouses waste credits, since each bills while running.
5. Use multi-cluster in `ECONOMY` or `STANDARD` mode only for high concurrency, with a low `MAX_CLUSTER_COUNT`.
6. Cluster or search-optimize only tables where pruning evidence justifies the serverless cost.
7. Prefer incremental loads and `MERGE` over full reloads; avoid `SELECT *` into wide tables.
8. Use transient tables and short retention for staging; review clones and old databases.
9. Reuse result cache (identical queries within 24 hours, unchanged data cost nothing).
10. Put a resource monitor on every warehouse and an account-level monitor; add budgets for serverless.
11. Tag warehouses and queries for chargeback; review monthly.
12. Compress and size files properly for loading (100 to 250 MB compressed) to minimize COPY and Snowpipe overhead.

## Key points
- Warehouse credits scale by size (doubling per step) and bill per second with a 60-second minimum per resume.
- Cloud services are free up to 10 percent of daily compute credits; beyond that they are billed.
- Storage cost includes Time Travel, Fail-safe, and clone-retained bytes; watch `TABLE_STORAGE_METRICS`.
- Resource monitors cap warehouse compute only; budgets track serverless and grouped objects.
- `ACCOUNT_USAGE` offers one year of history with latency; `INFORMATION_SCHEMA` is immediate but short.
- Use `QUERY_ATTRIBUTION_HISTORY`, `WAREHOUSE_METERING_HISTORY` and `METERING_DAILY_HISTORY` to find spend drivers.
- Query tags and object tags enable chargeback by team and cost center.
- Alerts turn cost queries into proactive notifications.
- Optimize by right-sizing, tight auto-suspend, better pruning, lower retention, and consolidated warehouses.

## Quiz
Q: A warehouse used 200 compute credits in a day and cloud services used 25 credits. How many cloud services credits are billed?
- [ ] 0
- [ ] 25
- [x] 5
- [ ] 20
Why: Only usage above 10 percent of compute (20 credits) is billed, which is 5.

Q: Which feature caps spend on serverless features such as Snowpipe and auto-clustering?
- [ ] A resource monitor attached to a warehouse
- [x] A budget
- [ ] A network policy
- [ ] Auto-suspend
Why: Resource monitors cover warehouses only; budgets cover serverless and grouped objects.

Q: What is the billing minimum each time a warehouse resumes?
- [ ] 1 second
- [x] 60 seconds
- [ ] 5 minutes
- [ ] 1 hour
Why: Compute bills per second after a 60-second minimum on each start.

Q: Why use `ACCOUNT_USAGE` rather than `INFORMATION_SCHEMA` for monthly cost analysis?
- [ ] It has no latency
- [x] It holds up to a year of account-wide history
- [ ] It is free of permissions
- [ ] It covers only one database
Why: ACCOUNT_USAGE keeps 365 days of history across the account, despite some latency.

Q: How can you attribute query spend to teams that share one warehouse?
- [ ] Create a resource monitor per user
- [x] Set `QUERY_TAG` and aggregate `QUERY_HISTORY` or attribution history by tag
- [ ] Use Time Travel
- [ ] Disable the result cache
Why: Query tags label statements so cost can be grouped even on shared compute.

Q: Which resource monitor action cancels running queries?
- [ ] NOTIFY
- [ ] SUSPEND
- [x] SUSPEND_IMMEDIATE
- [ ] RESUME
Why: SUSPEND lets running queries finish; SUSPEND_IMMEDIATE cancels them.
