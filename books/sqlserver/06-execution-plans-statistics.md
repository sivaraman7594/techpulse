<!-- part: Performance -->
# Execution Plans, Statistics and Cardinality Estimation
> The optimizer chooses plans from estimated row counts derived from statistics, so reading plans and keeping estimates accurate is the heart of performance tuning.

## What an execution plan is
A plan is a tree of physical **operators** that consume and produce rows. Data flows from the right (leaf operators such as seeks and scans) to the left (the root, usually SELECT or INSERT). Execution is demand driven: the parent asks children for rows.

You can get plans in several forms:

| Kind | How | Contains |
|---|---|---|
| Estimated | `SET SHOWPLAN_XML ON` or Ctrl+L in SSMS | Compile-time estimates, no execution |
| Actual | `SET STATISTICS XML ON` or Ctrl+M | Estimates plus actual rows, executions, memory, waits |
| Last known actual | `sys.dm_exec_query_plan_stats` (with LAST_QUERY_PLAN_STATS) | Actual-ish plan from cache |
| Query Store | Plans captured per query over time | History for comparison |

```sql
SET STATISTICS IO, TIME ON;
SELECT c.FullName, SUM(o.Total)
FROM dbo.Customer AS c JOIN dbo.[Order] AS o ON o.CustomerId = c.CustomerId
WHERE c.CountryCode = 'DE'
GROUP BY c.FullName;
```
`STATISTICS IO` reports logical reads per table, the most stable measure of work. CPU and elapsed times vary with cache and load.

## How the optimizer works
The optimizer is **cost-based**. It transforms the logical tree into many equivalent alternatives (rules, join reordering), estimates each one's cost from cardinality estimates and a cost model, and keeps the cheapest. It stops when "good enough" (it has a time budget), which appears as `Reason for early termination` in the plan.

```mermaid
flowchart TD
    A["Parsed and bound query"] --> B["Simplification"]
    B --> C{"Trivial plan?"}
    C -- "yes" --> F["Plan"]
    C -- "no" --> D["Cost-based exploration using statistics"]
    D --> E["Pick lowest estimated cost"]
    E --> F
    F --> G["Cache and execute"]
```

The cost is an abstract unit, not seconds, and is **always estimated**, even in actual plans. The percentages in SSMS reflect estimated cost, so they can mislead when estimates are wrong.

## Reading a plan
Start at the top-right and follow arrows, but concentrate on the largest discrepancies:
- **Estimated vs. actual rows**: a large gap signals bad cardinality estimation, which drives wrong join types, memory grants and parallelism.
- **Thick arrows**: row volume between operators.
- **Warnings**: spills to tempdb (sort or hash), implicit conversions, missing statistics, no join predicate.
- **Operators**: Index Seek vs. Scan, Key Lookup, Nested Loops / Hash Match / Merge Join, Sort, Stream/Hash Aggregate, Parallelism (exchange).
- **Actual Executions** and **Number of Rows Read**: a seek that reads many rows to return few suggests a residual predicate that is not part of the seek.

Per-operator properties show **Estimated Number of Executions**, which for nested loops inner side is the outer row count. A tiny underestimate of the outer side can mean a million inner seeks.

```mermaid
flowchart LR
    S1["Index Seek: Customer"] --> NL["Nested Loops"]
    S2["Index Seek: Order"] --> NL
    NL --> AG["Stream Aggregate"]
    AG --> SEL["SELECT"]
```

## Statistics
**Statistics** are small objects describing the distribution of values in one or more columns. They hold:
- A **header** (rows, last updated, rows sampled).
- A **density vector**: how selective column combinations are, for estimating distinct counts and joins.
- A **histogram**: up to 200 steps summarizing value distribution for the leading column (`RANGE_HI_KEY`, `EQ_ROWS`, `RANGE_ROWS`, `DISTINCT_RANGE_ROWS`, `AVG_RANGE_ROWS`).

```sql
DBCC SHOW_STATISTICS ('dbo.[Order]', 'IX_Order_Customer_Date');
```

Statistics are created automatically on index keys and, with `AUTO_CREATE_STATISTICS`, on columns used in predicates. `AUTO_UPDATE_STATISTICS` refreshes them when enough rows change. With compatibility level 130+ the threshold is dynamic, about `SQRT(1000 * rows)`, instead of the old 20 percent, so large tables refresh more often. Enabling `AUTO_UPDATE_STATISTICS_ASYNC` avoids waiting for the refresh during compilation.

The histogram has only 200 steps and stats are sampled for large tables, so highly skewed or ascending-key data can be estimated poorly. Remedies: `UPDATE STATISTICS ... WITH FULLSCAN` (or a higher sample rate, or `PERSIST_SAMPLE_PERCENT`), filtered statistics, or multi-column statistics.

```sql
UPDATE STATISTICS dbo.[Order] WITH FULLSCAN;
UPDATE STATISTICS dbo.[Order] IX_Order_Customer_Date WITH SAMPLE 25 PERCENT, PERSIST_SAMPLE_PERCENT = ON;
```

Because the **ascending key problem** (new values beyond the histogram's last step) is common with date or identity columns, newer cardinality estimators assume some rows exist beyond the histogram, and regular stats updates keep things sane.

**How it flows — from statistics to a row estimate**

```mermaid
flowchart LR
  A["Predicate<br/>CustomerId = 57"]:::input --> B{"Value known at compile time?"}:::logic
  B -->|literal or sniffed parameter| C{"Value in histogram?"}:::logic
  B -->|local variable| D["Density vector<br/>Rows x 1/distinct = 250 rows"]:::data
  C -->|equals a RANGE_HI_KEY| E["Use EQ_ROWS<br/>exact step count"]:::data
  C -->|inside a step| F["Use AVG_RANGE_ROWS<br/>assumes uniformity"]:::data
  C -->|beyond last step| G["Ascending key guess<br/>stale stats under-estimate"]:::warn
  D --> H["Estimated rows<br/>drives join type, grant, DOP"]:::output
  E --> H
  F --> H
  G --> H
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The estimator looks the value up in the histogram when it can and falls back to average density when it cannot; that estimate then shapes the whole plan.

## Cardinality estimation (CE)
The **cardinality estimator** predicts how many rows each operator returns. It combines selectivity from histograms with assumptions:

| Assumption | Meaning |
|---|---|
| Independence / correlation | Old CE (70) multiplied predicate selectivities as independent. New CE (120+) uses exponential backoff, dampening the product for correlated predicates |
| Uniformity | Values within a histogram step are evenly distributed |
| Containment | Join keys on both sides are assumed to overlap |
| Inclusion | Searched values exist in the data |

The CE version follows the database **compatibility level**: 70 for levels below 120, and the newer model from 120 upward. Later levels (140, 150, 160, 170) add Intelligent Query Processing features, such as batch mode on rowstore, adaptive joins, memory grant feedback, and cardinality estimation feedback (160+).

Estimates degrade where the model cannot know the data:
- **Local variables** and unknown parameters use density averages ("optimize for unknown").
- **Multi-statement table-valued functions** historically estimated 1 row (100 in 2014+; interleaved execution fixes this from 2017).
- **Table variables** historically estimated 1 row; deferred compilation (2019+) uses the actual row count at first compile.
- **Functions on columns**, complex expressions, and cross-column correlation reduce statistics quality.
- **Linked servers and remote data** often lack stats.

## Operator memory and spills
Sorts and hash joins request a **memory grant** computed from estimated rows and row sizes. Underestimated rows lead to **spills** to tempdb (slow); overestimated rows lead to oversized grants that starve other queries (`RESOURCE_SEMAPHORE` waits). Memory grant feedback adjusts grants on later executions.

**How it flows — a bad estimate turns into a spill or a starved server**

```mermaid
flowchart TD
  A["Stale or missing statistics<br/>or hidden value"]:::warn --> B["Wrong cardinality estimate<br/>est 100 rows, actual 2,000,000"]:::warn
  B --> C["Memory grant sized from estimate<br/>Sort and Hash Match request RAM"]:::logic
  C --> D{"Estimate too low?"}:::logic
  D -->|yes| E["Grant too small<br/>operator spills to tempdb"]:::warn
  D -->|no, too high| F["Oversized grant<br/>other queries wait RESOURCE_SEMAPHORE"]:::warn
  E --> G["Slow query<br/>warning icon on operator"]:::output
  F --> G
  G --> H["Update statistics, fix predicate<br/>memory grant feedback adjusts next run"]:::step
  H --> A
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Memory is granted before execution from the estimate, so a wrong estimate either spills to tempdb or wastes memory that other queries need.

## Practical workflow
1. Capture the actual plan and `STATISTICS IO`.
2. Compare estimated and actual rows at each operator; find the first big divergence.
3. Check statistics age and sampling for the involved columns; update if stale.
4. Check for functions, conversions or variables hiding values from the optimizer.
5. Consider indexes, rewrite, or Query Store hints only after estimates are sensible.

**How it flows — plan troubleshooting workflow**

```mermaid
flowchart LR
  A["Slow query<br/>reported"]:::input --> B["Capture actual plan<br/>plus STATISTICS IO"]:::step
  B --> C{"Estimated vs actual rows<br/>first big gap?"}:::logic
  C -->|no gap| D["Plan is sound<br/>look at reads, index, seek vs scan"]:::step
  C -->|gap found| E{"Stats old or sampled low?"}:::logic
  E -->|yes| F["UPDATE STATISTICS<br/>FULLSCAN or higher sample"]:::data
  E -->|no| G["Check functions, conversions,<br/>local variables hiding values"]:::step
  F --> H["Re-run and compare"]:::output
  G --> H
  D --> H
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Find the first operator where estimates and actuals diverge, then repair the information the optimizer had before touching hints or indexes.

## Common mistakes
- Trusting cost percentages instead of actual rows and reads.
- Rebuilding indexes to "fix" plans (it updates stats with fullscan as a side effect, which is the real fix).
- Turning off auto-update statistics.
- Comparing estimated plans only and missing spills and row mismatches.
- Reading elapsed time from a single cold run.

## Going deeper

### Reading DBCC SHOW_STATISTICS output
```sql
DBCC SHOW_STATISTICS ('dbo.[Order]', 'IX_Order_Customer_Date') WITH STAT_HEADER, DENSITY_VECTOR;
DBCC SHOW_STATISTICS ('dbo.[Order]', 'IX_Order_Customer_Date') WITH HISTOGRAM;
```

```text
Rows      Rows Sampled  Steps  Density  Average key length  Updated
20000000  1480000       200    0        8                   Dec 10 2026 02:03AM

All density   Average Length  Columns
0.0000125     4               CustomerId
0.00000004    12              CustomerId, OrderDate
5E-08         16              CustomerId, OrderDate, OrderId

RANGE_HI_KEY  RANGE_ROWS  EQ_ROWS  DISTINCT_RANGE_ROWS  AVG_RANGE_ROWS
1             0           310      0                    1
57            12400       290      55                   225.45
80000         0           1200000  0                    1
```

Interpretation: `All density = 1 / distinct values`, so `CustomerId` has 80,000 distinct customers (1 / 0.0000125). For an unknown value (local variable) the estimate is `Rows x density` = 20,000,000 x 0.0000125 = 250 rows. For a literal that is a `RANGE_HI_KEY`, the estimate is `EQ_ROWS` (1,200,000 for customer 80000, a whale). For a value inside a step, the estimate is `AVG_RANGE_ROWS` (225). Sampling 1.48 million of 20 million rows (about 7 percent) is typical default behaviour; a skewed column may need `FULLSCAN`. Check freshness with the supported DMF:

```sql
SELECT OBJECT_NAME(s.object_id) AS tbl, s.name, sp.last_updated, sp.rows, sp.rows_sampled,
       sp.modification_counter, sp.steps
FROM sys.stats AS s
CROSS APPLY sys.dm_db_stats_properties(s.object_id, s.stats_id) AS sp
WHERE s.object_id = OBJECT_ID('dbo.[Order]');
```

A `modification_counter` of several million on a table with a stats age of weeks is the typical root cause for "yesterday it was fast". Also `sys.dm_db_incremental_stats_properties` exists for partitioned tables with incremental statistics.

### The auto-update threshold, concretely
| Table rows | Legacy threshold (500 + 20 percent) | Dynamic threshold SQRT(1000 x n) |
|---|---|---|
| 10,000 | 2,500 | 3,162 |
| 1,000,000 | 200,500 | 31,623 |
| 100,000,000 | 20,000,500 | 316,228 |

At 100 million rows the legacy rule would wait for 20 million changed rows; the modern rule triggers after about 316,000. Statistics updates happen at the next compile that touches the stat, so a plan that stays cached will not see new stats until recompilation; `sp_recompile` or an `UPDATE STATISTICS` (which invalidates dependent plans) is needed. Auto-update never fires for a pure `INSERT` of rows beyond the histogram on a table that has not crossed the threshold, which is why ascending date columns suffer: estimates for "last hour" are made from a histogram that ends yesterday. Trace flag 2371 became the default behaviour at 130, and the legacy CE has a TF 2389/2390 ascending-key mitigation; the new CE handles it with a default assumption.

### Cardinality estimation worked example
Suppose `Customer` has 1,000,000 rows, `Country = 'DE'` selects 10 percent and `City = 'Berlin'` selects 2 percent, and all Berliners are in Germany.

| Estimator | Estimate for `Country='DE' AND City='Berlin'` |
|---|---|
| Legacy CE (independence) | 1,000,000 x 0.10 x 0.02 = 2,000 rows |
| New CE (exponential backoff) | 1,000,000 x 0.02 x sqrt(0.10) = about 6,300 rows |
| Reality (correlated) | 20,000 rows |

Both are under; the new model is closer. Backoff uses the most selective predicate fully, then sqrt for the second, then fourth root for the third, and so on (up to four predicates). Fix with multi-column statistics, which supply a combined density, or a filtered statistic:

```sql
CREATE STATISTICS ST_Customer_Country_City ON dbo.Customer (Country, City) WITH FULLSCAN;
```

You can force the model per query to test: `OPTION (USE HINT ('FORCE_LEGACY_CARDINALITY_ESTIMATION'))` or `'ASSUME_FULL_INDEPENDENCE_FOR_FILTER_ESTIMATES'` / `'ASSUME_MIN_SELECTIVITY_FOR_FILTER_ESTIMATES'`.

### Finding estimate errors across many plans
Per-plan inspection does not scale, so use the actual-plan data the engine already gathers. In 2019+ with `LAST_QUERY_PLAN_STATS`:

```sql
ALTER DATABASE SCOPED CONFIGURATION SET LAST_QUERY_PLAN_STATS = ON;

SELECT TOP (10) st.text, qs.execution_count, qs.total_logical_reads / qs.execution_count AS avg_reads,
       TRY_CAST(ps.query_plan AS xml) AS last_actual_plan
FROM sys.dm_exec_query_stats AS qs
CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) AS st
CROSS APPLY sys.dm_exec_query_plan_stats(qs.plan_handle) AS ps
ORDER BY avg_reads DESC;
```

Open the XML and compare `EstimateRows` with `ActualRows`. For a live view of a long query use `sys.dm_exec_query_profiles` (after `SET STATISTICS PROFILE ON` in that session, or with lightweight profiling in 2016 SP1+ and 2019 on by default):

```sql
SELECT node_id, physical_operator_name, row_count, estimate_row_count, elapsed_time_ms
FROM sys.dm_exec_query_profiles WHERE session_id = 57 ORDER BY node_id;
```

### Warnings and what they mean
| Warning | Cause | Typical remedy |
|---|---|---|
| Sort or Hash spill (level 1 to 3) | Grant too small, bad estimate | Fix estimates, update stats, ensure feedback is on, add index to avoid the Sort |
| Implicit conversion `CONVERT_IMPLICIT` | Type mismatch | Align parameter and column types |
| Columns with no statistics | Auto-create off or read-only DB | Enable auto-create, create manually |
| No join predicate | Missing ON clause, accidental cross join | Fix the query |
| Excessive grant (2019+) | Overestimate or leftovers | Memory grant feedback, `MAX_GRANT_PERCENT` |
| Parallel plan not generated reason (`NonParallelPlanReason`) | Scalar UDF, system table access, `MAXDOP 1` | Remove the blocker |

A spill of level 1 is cheap, but each level multiplies the tempdb traffic; a level 3 hash spill on a few GB can turn a 3-second query into 3 minutes.

### Plan operators worth knowing cold
- **Compute Scalar** shows expression evaluation; the cost is usually trivial, but it can hide a scalar UDF call, so check the defined values.
- **Table Spool (Eager)** protects against Halloween problem on updates and doubles writes; **Lazy** spools feed the inner side of loops.
- **Nested Loops with Prefetch/Optimized** reads inner pages ahead of time, which is why physical reads for lookups can look better than expected.
- **Adaptive Join** (2017 batch mode, 2019 row mode) chooses hash or loops at runtime based on a threshold shown in the properties.
- **Parallelism (Repartition, Gather, Distribute Streams)**: a Gather Streams with skewed per-thread rows (one thread did everything) means a parallel plan with no benefit.
- **Row Goal** (TOP, EXISTS, FAST n) makes the optimizer favour plans that find the first rows quickly; if the data is not where it assumed, the query scans far more than expected. `OPTION (USE HINT('DISABLE_OPTIMIZER_ROWGOAL'))` tests this.

### Extended Events for plans and spills
```sql
CREATE EVENT SESSION TrackSpills ON SERVER
ADD EVENT sqlserver.sort_warning (ACTION (sqlserver.sql_text, sqlserver.database_name)),
ADD EVENT sqlserver.hash_spill_details (ACTION (sqlserver.sql_text, sqlserver.database_name))
ADD TARGET package0.ring_buffer (SET max_memory = 4096)
WITH (MAX_DISPATCH_LATENCY = 5 SECONDS, STARTUP_STATE = OFF);
ALTER EVENT SESSION TrackSpills ON SERVER STATE = START;
```

Use a ring buffer or an `event_file` target, and stop the session when finished. Avoid the heavy events `query_post_execution_showplan` on a busy server: it can add 20 percent or more overhead; use `query_plan_profile` (lightweight) or Query Store instead.

### Intelligent Query Processing and feedback, by version
| Feature | Compat level | Notes |
|---|---|---|
| Batch mode on rowstore, interleaved MSTVF, table variable deferred compilation, scalar UDF inlining | 150 (2019) | Applies without code changes |
| Row mode memory grant feedback, adaptive joins (row mode) | 150 | Feedback adjusts after execution |
| Parameter Sensitive Plan, CE feedback, DOP feedback, memory grant percentile persistence | 160 (2022) | Needs Query Store for persistence |
| Optional parameter plan optimization, more feedback, vector features | 170 (2025) | Check release notes for each CU |

Feedback features persist their learning in Query Store, so a database with Query Store disabled loses it on restart or eviction. Memory grant feedback stops adjusting if a query's grant oscillates (it disables itself after several unstable runs); a symptom is a plan property reading `IsMemoryGrantFeedbackAdjusted = NoFeedbackDisabled`.

### Interview angles
- "Estimated 1 row, actual 1 million, what do you do?" Find the first divergence, check stats age and sampling, local variables or table variables, functions on columns, correlated predicates; fix the cause and not the join with a hint.
- "Why would a rebuild fix a slow query?" Updated statistics with a full scan and plan invalidation, not the defragmentation.
- "What does the histogram not capture?" Anything beyond 200 steps, cross-column correlation, and string distribution beyond the first 100 characters.
- "Actual plan versus estimated plan on a spill?" Only the actual plan shows the spill warning and memory used; the estimated plan cannot.
- "How do you compare two plans of the same query?" Logical reads and CPU from `STATISTICS IO, TIME`, actual rows per operator, memory grant, and Query Store runtime stats across plan ids.

## Key points
- A plan is a tree of operators; rows flow right to left and costs are always estimates.
- Actual plans show real row counts, executions, spills and memory grants; compare them with estimates.
- Statistics hold a header, density vector and a histogram of up to 200 steps.
- Dynamic auto-update thresholds in modern compatibility levels keep large-table stats fresher.
- The cardinality estimator relies on assumptions (containment, correlation backoff) that can fail.
- Poor estimates cause wrong join types, bad memory grants and spills.
- Local variables, table variables and column functions are common estimation blind spots.
- Use STATISTICS IO logical reads as a stable measure of work.

## Quiz
Q: Which comparison best shows that the optimizer misjudged a query?
- [ ] Operator cost percentages
- [x] Estimated versus actual row counts
- [ ] Plan file size

Why: Large gaps between estimated and actual rows reveal cardinality errors driving poor plan choices.

Q: How many steps can a statistics histogram hold at most?
- [ ] 20
- [x] 200
- [ ] 2,000

Why: Histograms are capped at 200 steps, so very skewed data can be summarized coarsely.

Q: What typically happens when a hash join's memory grant is underestimated?
- [ ] The query fails
- [x] It spills to tempdb and slows down
- [ ] The grant is permanently increased

Why: Insufficient memory forces partitions of the hash table to be written to tempdb.

Q: Which fact about the cost values in an actual plan is true?
- [ ] They are measured runtime
- [x] They are still estimates based on the cost model
- [ ] They represent milliseconds

Why: Operator costs are computed at compile time and are not replaced by measured values.

Q: A query uses a local variable `@c` in `WHERE CustomerId = @c`. How is the row estimate derived?
- [ ] From the exact histogram step for the runtime value
- [x] From the density vector, as total rows multiplied by the column's density (average rows per value)
- [ ] It is always one row

Why: A local variable's value is unknown at compile time, so the optimizer uses average selectivity from the density vector instead of the histogram.

Q: Why can the new cardinality estimator still underestimate `Country = 'DE' AND City = 'Berlin'`?
- [ ] It ignores the second predicate
- [x] Exponential backoff dampens correlation only partially, so heavily correlated columns need multi-column statistics
- [ ] Histograms cannot store strings

Why: Backoff is a heuristic, and real correlation can be much stronger, so a multi-column statistic provides actual combined density.
