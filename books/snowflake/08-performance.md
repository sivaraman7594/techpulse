<!-- part: Compute & performance -->
# Performance Tuning

> Snowflake has no indexes to tune, so performance comes from pruning, data layout, the right acceleration features, caching and reading the Query Profile.

## The performance model

Query time is roughly: *partitions scanned* x *columns read* x *work per row*, divided by parallelism. Snowflake's levers:

```mermaid
flowchart TD
    P["Performance"] --> A["Read less: pruning, projection"]
    P --> B["Reuse: caches, materialized views"]
    P --> C["Layout: clustering, search optimization"]
    P --> D["Compute: warehouse size, QAS"]
    P --> E["SQL shape: joins, spills"]
```

Always start by measuring. Find slow queries:

```sql
SELECT query_id, user_name, warehouse_name, warehouse_size,
       total_elapsed_time/1000 AS secs,
       partitions_scanned, partitions_total,
       ROUND(bytes_scanned/1e9, 1) AS gb_scanned,
       ROUND(bytes_spilled_to_local_storage/1e9, 1)  AS gb_spill_local,
       ROUND(bytes_spilled_to_remote_storage/1e9, 1) AS gb_spill_remote,
       LEFT(query_text, 80) AS q
FROM snowflake.account_usage.query_history
WHERE start_time > DATEADD(day, -1, CURRENT_TIMESTAMP())
  AND execution_status = 'SUCCESS'
ORDER BY total_elapsed_time DESC
LIMIT 5;
```

| QUERY_ID | WAREHOUSE_SIZE | SECS | PARTITIONS_SCANNED | PARTITIONS_TOTAL | GB_SCANNED | GB_SPILL_LOCAL | GB_SPILL_REMOTE |
|---|---|---|---|---|---|---|---|
| 01b3...e1 | Medium | 842 | 61200 | 61250 | 912.4 | 188.0 | 41.5 |
| 01b3...f2 | Small | 311 | 1480 | 1480 | 120.7 | 0.0 | 0.0 |
| 01b3...09 | Large | 97 | 220 | 61250 | 14.9 | 0.0 | 0.0 |

Row 1 scans nearly every partition and spills heavily; row 3 prunes 99.6%.

## Partition pruning

The optimizer compares predicates with each micro-partition's min/max per column and skips partitions that cannot match. Pruning works best when:

- data is **naturally ordered** (or clustered) on the filter column, so min/max ranges are narrow and non-overlapping;
- filters are on **raw columns** with simple comparisons: `=`, `<`, `BETWEEN`, `IN`, `LIKE 'abc%'`;
- types match (no implicit casts).

```sql
-- prunes well: range on a date column the table is ordered by
SELECT SUM(amount) FROM shop.core.orders WHERE order_date BETWEEN '2026-03-01' AND '2026-03-07';

-- prunes poorly: function wraps the column
SELECT SUM(amount) FROM shop.core.orders WHERE TO_CHAR(order_date, 'YYYY-MM') = '2026-03';

-- better rewrite
SELECT SUM(amount) FROM shop.core.orders
WHERE order_date >= '2026-03-01' AND order_date < '2026-04-01';
```

Check pruning for any query:

```sql
SELECT query_id, partitions_scanned, partitions_total,
       ROUND(100 * (1 - partitions_scanned / NULLIF(partitions_total, 0)), 1) AS pruned_pct
FROM TABLE(INFORMATION_SCHEMA.QUERY_HISTORY_BY_SESSION(RESULT_LIMIT => 5))
ORDER BY start_time DESC;
```

| QUERY_ID | PARTITIONS_SCANNED | PARTITIONS_TOTAL | PRUNED_PCT |
|---|---|---|---|
| 01b3...a1 | 14 | 1840 | 99.2 |
| 01b3...a0 | 1840 | 1840 | 0.0 |

**How it flows — diagnosing a slow query**

```mermaid
flowchart TD
  S["Slow query<br/>found in QUERY_HISTORY"]:::input --> Q{"Queued before<br/>it started?"}:::logic
  Q -->|yes| W["Fix compute<br/>add clusters or separate warehouse"]:::step
  Q -->|no| PR{"partitions_scanned<br/>above 50 percent of total?"}:::logic
  PR -->|yes| FX["Fix pruning<br/>raw column filters, clustering or SOS"]:::step
  PR -->|no| SP{"Spilling to<br/>local or remote storage?"}:::logic
  SP -->|yes| SZ["Reduce data early<br/>or size up warehouse"]:::step
  SP -->|no| J{"Join output rows<br/>exceed inputs?"}:::logic
  J -->|yes| JF["Fix join keys<br/>dedupe or add condition"]:::warn
  J -->|no| OK["Re-measure<br/>consider MV or dynamic table"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Work through the checks in order: queueing, pruning, spilling, then join shape. The first one that fires points to the cheapest fix.

## Clustering keys and clustering depth

When data is loaded in an order unrelated to your filters (for example events arrive by ingest time but you filter by `customer_id`), min/max ranges overlap and pruning collapses. A **clustering key** tells Snowflake to organize micro-partitions so that rows with similar key values sit together.

```sql
ALTER TABLE shop.core.events CLUSTER BY (event_date, customer_id);
-- or at creation: CREATE TABLE ... CLUSTER BY (...)
```

### Measuring with SYSTEM$CLUSTERING_INFORMATION

```sql
SELECT SYSTEM$CLUSTERING_INFORMATION('shop.core.events', '(customer_id)');
```

```json
{
  "cluster_by_keys" : "LINEAR(customer_id)",
  "total_partition_count" : 61250,
  "total_constant_partition_count" : 120,
  "average_overlaps" : 48.2,
  "average_depth" : 31.7,
  "partition_depth_histogram" : {
    "00000" : 0, "00001" : 120, "00002" : 410, "00004" : 1500,
    "00008" : 3900, "00016" : 9000, "00032" : 21000, "00064" : 25320
  }
}
```

| Metric | Meaning | Good |
|---|---|---|
| `average_depth` | Average number of partitions overlapping at any point of the key range | Close to 1 |
| `average_overlaps` | Average number of other partitions each partition overlaps | Close to 0 |
| `total_constant_partition_count` | Partitions where min = max for the key (perfectly clustered) | High |
| `partition_depth_histogram` | Distribution of depth | Mass at low depth buckets |

An average depth of 31.7 means a lookup of one `customer_id` may touch dozens of partitions. After clustering:

```sql
SELECT SYSTEM$CLUSTERING_INFORMATION('shop.core.events', '(customer_id)');
-- average_depth drops to about 2.1, average_overlaps to 1.4
```

`SYSTEM$CLUSTERING_DEPTH('table', '(col)')` returns just the average depth.

### Choosing a clustering key

1. Pick columns most often used in **filters and joins** of the heaviest queries.
2. Put a **low-cardinality or truncated** column first: `DATE_TRUNC('day', ts)` or the date, then a higher-cardinality one such as `customer_id`.
3. Avoid extremely high cardinality alone (a UUID clusters nothing) and extremely low (a boolean gives no benefit). Use expressions to reduce cardinality: `CLUSTER BY (TO_DATE(event_ts), SUBSTR(session_id, 1, 4))`.
4. Use at most 3-4 columns.
5. Clustering pays off on **big tables** (multi-terabyte or hundreds of thousands of micro-partitions) with selective filters, queried far more often than they change.

### Automatic clustering and its cost

Once a key is defined, the **Automatic Clustering** serverless service re-sorts partitions in the background as data changes. You pay serverless credits for the reclustering plus extra storage (old partitions are kept during Time Travel and Fail-safe).

```sql
ALTER TABLE shop.core.events SUSPEND RECLUSTER;
ALTER TABLE shop.core.events RESUME RECLUSTER;

SELECT table_name, SUM(credits_used) credits, SUM(num_rows_reclustered) rows_reclustered
FROM snowflake.account_usage.automatic_clustering_history
WHERE start_time > DATEADD(day, -30, CURRENT_TIMESTAMP())
GROUP BY table_name
ORDER BY credits DESC;
```

| TABLE_NAME | CREDITS | ROWS_RECLUSTERED |
|---|---|---|
| EVENTS | 214.6 | 98123400000 |
| ORDERS | 12.3 | 4200000000 |

**How it flows — automatic clustering**

```mermaid
flowchart LR
  D["DML or loads<br/>new rows arrive unsorted"]:::input --> O["Partitions overlap<br/>average_depth rises"]:::warn
  O --> A["Automatic Clustering<br/>serverless background service"]:::logic
  A --> R["Rewrite partitions<br/>sorted by cluster key"]:::step
  R --> N["New narrow partitions<br/>depth near 1"]:::data
  R --> OLD["Old partitions kept<br/>Time Travel and Fail-safe storage"]:::data
  N --> Q["Queries prune better<br/>fewer partitions scanned"]:::output
  A -.->|credits plus storage| C["Cost to weigh<br/>against query savings"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Changes make partitions overlap, and the background service re-sorts them by the key. Pruning improves, at the price of serverless credits and retained old partitions.

Cost control:

- Cluster tables with mostly append-in-order data cautiously; they cluster naturally by load date already.
- Heavy DML (frequent updates scattered across the key) means continuous reclustering and credits.
- Initial clustering of a huge table can be costly; suspend and resume around bulk loads, or load pre-sorted data with `INSERT ... ORDER BY`.
- Compare credits spent against warehouse credits saved by faster queries; drop the key if the net benefit is small: `ALTER TABLE t DROP CLUSTERING KEY`.

## Search optimization service (Enterprise+)

Clustering helps range scans on a few columns. The **search optimization service (SOS)** builds a persistent search access path (like a secondary lookup structure) for **highly selective point lookups** that clustering cannot serve on many different columns.

```sql
ALTER TABLE shop.core.events ADD SEARCH OPTIMIZATION;                                   -- whole table, default modes
ALTER TABLE shop.core.events ADD SEARCH OPTIMIZATION ON EQUALITY(session_id, user_email);
ALTER TABLE shop.core.events ADD SEARCH OPTIMIZATION ON SUBSTRING(url), GEO(location);
ALTER TABLE shop.core.events ADD SEARCH OPTIMIZATION ON EQUALITY(payload:order.id);     -- VARIANT path

SHOW TABLES LIKE 'EVENTS' IN SCHEMA shop.core;           -- search_optimization, search_optimization_progress
SELECT SYSTEM$ESTIMATE_SEARCH_OPTIMIZATION_COSTS('shop.core.events');
```

Typical beneficiary queries:

```sql
SELECT * FROM shop.core.events WHERE session_id = 'a8f1-3c...';          -- point lookup on billions of rows
SELECT * FROM shop.core.logs   WHERE message ILIKE '%timeout%';           -- substring search
SELECT * FROM shop.core.events WHERE user_email IN ('a@x.com','b@y.com');
```

| Aspect | Clustering key | Search optimization |
|---|---|---|
| Best for | Range and equality on 1-3 columns | Point lookups, `IN`, substring/regex, geo, VARIANT paths on many columns |
| Mechanism | Re-sorts data | Separate access path; prunes partitions by lookup |
| Cost | Reclustering credits and storage | Build and maintenance credits plus storage for the structure |
| Effect on DML | Reclustering after changes | Maintenance after changes |
| Works with | Any selectivity | Needs very selective predicates (returning a small fraction of rows) |

Verify it is used by the Query Profile (a "Search Optimization Access" node) and through `SEARCH_OPTIMIZATION_HISTORY`. Use SOS on tables that are large, queried by selective filters on non-clustered columns, and relatively stable in write volume.

## Materialized views

A **materialized view (MV)** stores the result of a single-table query and Snowflake keeps it up to date in the background (serverless maintenance cost). The optimizer can transparently rewrite queries on the base table to use the MV.

```sql
CREATE OR REPLACE MATERIALIZED VIEW shop.core.mv_daily_sales AS
SELECT order_date, status, COUNT(*) AS orders, SUM(amount) AS revenue
FROM shop.core.orders
GROUP BY order_date, status;

SELECT order_date, SUM(revenue)
FROM shop.core.mv_daily_sales
WHERE order_date >= '2026-03-01'
GROUP BY order_date;
```

| ORDER_DATE | SUM(REVENUE) |
|---|---|
| 2026-03-01 | 15.00 |
| 2026-03-04 | 75.00 |

Restrictions: one table only (no joins), limited functions (no window functions, no `HAVING`, no non-deterministic functions), no UDFs in the definition. Good for expensive aggregates over a huge, slowly changing table, and for external tables.

```sql
SELECT * FROM TABLE(INFORMATION_SCHEMA.MATERIALIZED_VIEW_REFRESH_HISTORY(
    DATE_RANGE_START => DATEADD(day,-1,CURRENT_TIMESTAMP()), MATERIALIZED_VIEW_NAME => 'MV_DAILY_SALES'));
```

For multi-table pipelines prefer **dynamic tables**, which support joins and incremental refresh with a target lag.

```sql
CREATE OR REPLACE DYNAMIC TABLE shop.core.dt_customer_sales
  TARGET_LAG = '15 minutes' WAREHOUSE = transform_wh
AS
SELECT c.country, SUM(o.amount) revenue
FROM shop.core.orders o JOIN shop.core.customers c USING (customer_id)
GROUP BY c.country;
```

## Caching: result, local disk, metadata

```mermaid
flowchart TD
    Q["Query arrives"] --> R{"Result cache hit?"}
    R -->|"Yes"| RR["Return stored result: no warehouse use"]
    R -->|"No"| M{"Metadata only?"}
    M -->|"Yes"| MM["Answer from metadata"]
    M -->|"No"| L{"Data in warehouse SSD cache?"}
    L -->|"Yes"| LL["Read local cache"]
    L -->|"No"| RS["Read remote storage"]
```

| Cache | Reuse condition | Duration | Notes |
|---|---|---|---|
| Result cache | Identical SQL text (case and whitespace sensitive after normalization), underlying data unchanged, same role privileges, no non-deterministic or external functions | 24 hours, renewed each reuse up to 31 days | Free; works without a running warehouse (cloud services) |
| Local disk cache | Warehouse already read those micro-partitions | While the warehouse runs and until eviction (LRU) | Lost on suspend; scoped to one warehouse |
| Metadata cache | Aggregates computed from partition statistics | Persistent | `COUNT(*)`, `MIN`, `MAX`, `SHOW`/`DESC` info |

Demonstrating the result cache:

```sql
ALTER SESSION SET USE_CACHED_RESULT = TRUE;
SELECT status, SUM(amount) FROM shop.core.orders GROUP BY status;   -- 1.4 s, scans data
SELECT status, SUM(amount) FROM shop.core.orders GROUP BY status;   -- 40 ms, "QUERY RESULT REUSE"
```

Disable it for benchmarking (`USE_CACHED_RESULT = FALSE`) and note that for fair comparisons you must also account for warm vs cold local caches (suspend and resume the warehouse for a cold test). Queries using `CURRENT_TIMESTAMP()`, `RANDOM()`, `UUID_STRING()`, UDFs flagged volatile, or `RESULT_SCAN`-dependent patterns defeat the result cache.

BI tool tip: tools that add a timestamp comment or unique query tag to every statement break result reuse; configure them to avoid this.

## Reading the Query Profile

Open **Query History** in Snowsight, choose a query, and select **Query Profile**. It shows an operator DAG with percent of time per operator and statistics.

```mermaid
flowchart BT
    S1["TableScan ORDERS: 72 percent"] --> J["Join: 18 percent"]
    S2["TableScan CUSTOMERS: 3 percent"] --> J
    J --> A["Aggregate: 5 percent"]
    A --> R["Result: 1 percent"]
```

Key operators and what to look for:

| Operator | Meaning | Red flags |
|---|---|---|
| TableScan | Reads micro-partitions | "Partitions scanned" close to "partitions total" (no pruning); high "bytes scanned"; remote disk I/O dominating |
| Filter | Applies predicates after scan | A selective filter above the scan means predicates were not pushed into pruning |
| Join | Hash join, with build and probe sides | Output rows far larger than inputs (explosion); join on mismatched types |
| Aggregate | GROUP BY | Spilling with very high-cardinality grouping |
| Sort / SortWithLimit | ORDER BY | Spilling; full sort when only top-N is needed |
| WindowFunction | Analytics | Skewed partition keys |
| Flatten | Lateral explode | Row multiplication |
| Result / WithClause | Output, CTE reuse | |

Statistics panel for the selected node and the **Query Details** include:

- **Processing**: percent of time spent on CPU.
- **Local Disk I/O**: reading or writing local SSD (spilling).
- **Remote Disk I/O**: reading from or spilling to remote storage (worst).
- **Network communication**, **Synchronization**, **Initialization**.
- **Bytes spilled to local / remote storage**, **partitions scanned / total**, **percentage scanned from cache**.

Programmatic access to the profile:

```sql
SELECT * FROM TABLE(GET_QUERY_OPERATOR_STATS('01b3c2a1-0000-5a31-0000-000100aa1234'))
ORDER BY step_id, operator_id;
```

| STEP_ID | OPERATOR_ID | OPERATOR_TYPE | OPERATOR_STATISTICS |
|---|---|---|---|
| 1 | 4 | TableScan | {"input_rows":612480331,"output_rows":14221004,"io":{"bytes_scanned":9120044032}, "pruning":{"partitions_scanned":210,"partitions_total":1840}} |
| 1 | 3 | Join | {"input_rows":14500000,"output_rows":14221004} |

## Spilling

When an operator (sort, join build, aggregate) exceeds warehouse memory, it **spills** to local SSD, then to remote cloud storage; each step is an order of magnitude slower.

| Level | Meaning | Action |
|---|---|---|
| Spill to local storage | Memory exceeded; SSD used | Acceptable in small amounts; reduce data or size up |
| Spill to remote storage | SSD exceeded as well | Serious; scale up, reduce rows early, rewrite |

**How it flows — spilling escalation**

```mermaid
flowchart LR
  OP["Operator<br/>sort, join build, aggregate"]:::input --> M{"Fits in<br/>warehouse memory?"}:::logic
  M -->|yes| F["Runs in memory<br/>fastest"]:::output
  M -->|no| L["Spill to local SSD<br/>slower, often acceptable"]:::step
  L --> S{"Fits on<br/>local SSD?"}:::logic
  S -->|yes| D["Continue with disk I/O<br/>watch bytes spilled"]:::data
  S -->|no| RM["Spill to remote storage<br/>order of magnitude slower"]:::warn
  RM --> FIX["Reduce rows early<br/>or scale warehouse up"]:::step
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Memory is tried first, then local SSD, then remote storage. Each fallback is far slower, so shrink the data or add memory by sizing up.

Fixes, in order:

1. **Project and filter earlier**: select only needed columns; push `WHERE` filters into CTEs/subqueries (optimizers often do this, but verify).
2. **Reduce the data before joins/sorts**: pre-aggregate, deduplicate, drop wide VARIANT columns.
3. **Process in batches**: for example loop by date range in a task.
4. **Scale up the warehouse** (memory scales with size), or use a Snowpark-optimized warehouse.
5. Replace full `ORDER BY` with `ORDER BY ... LIMIT`; avoid `SELECT DISTINCT` on wide rows.

## Exploding joins

A join is "exploding" when output rows greatly exceed input rows, usually from duplicate keys or missing join conditions (accidental cross join).

```sql
-- bug: joins on a non-unique column; every order matches every payment for the customer
SELECT o.order_id, p.payment_id
FROM orders o JOIN payments p ON o.customer_id = p.customer_id;

-- 5 million orders x 40 payments per customer = 200 million rows
```

In the Query Profile the Join node shows `output_rows` much larger than either input. Diagnose and fix:

```sql
SELECT customer_id, COUNT(*) FROM payments GROUP BY 1 ORDER BY 2 DESC LIMIT 5;   -- key uniqueness check

-- correct join key (order_id is unique per payment line)
SELECT o.order_id, p.payment_id
FROM orders o JOIN payments p ON o.order_id = p.order_id;

-- or dedupe before the join
SELECT o.order_id, p.payment_id
FROM orders o
JOIN (SELECT * FROM payments QUALIFY ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY paid_at DESC) = 1) p
  ON o.order_id = p.order_id;
```

Other join advice:

- Join on columns of **identical types** (no implicit casts like `NUMBER` to `VARCHAR`).
- Filter both sides before joining.
- `UNION` (deduplicates) is slower than `UNION ALL`; use `ALL` when duplicates cannot occur.
- A `OR` across join conditions often turns into a nested-loop style join: rewrite as `UNION ALL`.
- `LATERAL FLATTEN` multiplies rows by design; check your intended multiplicity.

## Other practical patterns

```sql
-- 1. Avoid SELECT *; columnar storage rewards narrow projections
SELECT order_id, amount FROM shop.core.orders WHERE order_date = '2026-03-01';

-- 2. Approximate where acceptable
SELECT APPROX_COUNT_DISTINCT(customer_id) FROM shop.core.events;      -- HyperLogLog, fast

-- 3. Pre-sort when loading to a clustered key
INSERT OVERWRITE INTO shop.core.events SELECT * FROM shop.raw.events_stg ORDER BY event_date, customer_id;

-- 4. Use TOP/LIMIT with ORDER BY for previews
SELECT * FROM shop.core.events ORDER BY event_ts DESC LIMIT 100;

-- 5. Tag queries to find owners later
ALTER SESSION SET QUERY_TAG = 'dashboard=sales_overview';
```

## Tuning checklist

1. Identify the slow query from `QUERY_HISTORY` or the Query Profile; check queue time before blaming compute.
2. Compare `partitions_scanned` to `partitions_total`. If more than ~50%: fix filter shape (no functions on columns), match types, add or improve clustering, or consider search optimization for point lookups.
3. Check bytes scanned and columns selected; remove `SELECT *`.
4. Look at spill metrics; reduce data early or size up.
5. Look for exploding joins (rows out vs in), wrong join keys, `OR` joins, type mismatches.
6. Check that the result cache can apply (identical text, deterministic).
7. For repeat aggregates on big tables, use a materialized view or dynamic table.
8. Decide size vs clusters: size for single-query speed, clusters for concurrency.
9. Verify the warehouse suspend setting preserves cache where useful.
10. Re-measure after each change; keep a before/after record (elapsed time, bytes, credits).

## Common mistakes

- Clustering small tables (under about 1 TB) or choosing high-cardinality keys like UUIDs.
- Adding search optimization to every table without estimating cost.
- Assuming a bigger warehouse fixes bad pruning or exploding joins; it only makes the waste faster and costlier.
- Benchmarking with a warm cache or result reuse and concluding the change helped.
- Wrapping filter columns in functions or casting types in predicates.
- Ignoring automatic clustering credits on tables with constant updates.

## Key points
- Pruning, driven by micro-partition min/max metadata, is the biggest lever; compare partitions scanned to total.
- Write sargable predicates: raw columns, matching types, ranges instead of functions.
- Clustering keys improve pruning on large tables; measure with `SYSTEM$CLUSTERING_INFORMATION` (average depth near 1 is good).
- Automatic Clustering costs serverless credits and storage; weigh it against query savings and update volume.
- Search optimization serves selective point lookups, substring and VARIANT-path searches; clustering serves range scans.
- Materialized views precompute single-table aggregates; dynamic tables handle joins and pipelines.
- Result cache (24 hours), warehouse local cache (until suspend) and metadata cache each have different scopes and break conditions.
- In the Query Profile, look for unpruned scans, spilling, and join output exceeding input; fix those before upsizing.

## Quiz
Q: Which predicate prunes micro-partitions best?
- [ ] `WHERE TO_CHAR(order_date,'YYYY-MM') = '2026-03'`
- [ ] `WHERE order_date::STRING LIKE '2026-03%'`
- [x] `WHERE order_date >= '2026-03-01' AND order_date < '2026-04-01'`
- [ ] `WHERE YEAR(order_date) = 2026 AND MONTH(order_date) = 3`
Why: Direct range comparisons on the raw column can use min/max metadata, whereas wrapping the column in functions blocks pruning.

Q: What does an average_depth of about 30 from SYSTEM$CLUSTERING_INFORMATION indicate?
- [ ] Excellent clustering
- [x] Heavy partition overlap on the key, so range or equality filters prune poorly
- [ ] The table is empty
- [ ] The key is too low-cardinality
Why: Depth counts overlapping partitions at a point of the key range; values near 1 mean well clustered.

Q: Which feature is best for finding a single session_id among billions of rows on a non-clustered column?
- [ ] Larger warehouse
- [ ] Materialized view
- [x] Search optimization service
- [ ] Result cache
Why: Search optimization builds a lookup access path for highly selective equality predicates.

Q: A query's Join node outputs 200 million rows from inputs of 5 million and 1 million rows. What is likely wrong?
- [ ] Clustering depth is too high
- [ ] The result cache is disabled
- [x] Duplicate or missing join keys cause an exploding join
- [ ] The warehouse is multi-cluster
Why: Output far larger than inputs indicates many-to-many matches or an accidental cross join.

Q: Which cache survives warehouse suspension?
- [ ] Local disk (SSD) cache
- [x] Result cache and metadata cache
- [ ] Neither
- [ ] Only the local disk cache
Why: Result and metadata caches live in the cloud services layer, while the SSD cache is discarded when the warehouse suspends.

Q: Heavy spilling to remote storage appears in the profile. What is the best first response?
- [ ] Add more clusters
- [ ] Disable the result cache
- [x] Reduce data earlier in the query or use a larger warehouse with more memory
- [ ] Add a clustering key on every column
Why: Spilling means operators exceed memory, so shrink intermediate data or provide more memory per query by sizing up.
