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

## Practical workflow
1. Capture the actual plan and `STATISTICS IO`.
2. Compare estimated and actual rows at each operator; find the first big divergence.
3. Check statistics age and sampling for the involved columns; update if stale.
4. Check for functions, conversions or variables hiding values from the optimizer.
5. Consider indexes, rewrite, or Query Store hints only after estimates are sensible.

## Common mistakes
- Trusting cost percentages instead of actual rows and reads.
- Rebuilding indexes to "fix" plans (it updates stats with fullscan as a side effect, which is the real fix).
- Turning off auto-update statistics.
- Comparing estimated plans only and missing spills and row mismatches.
- Reading elapsed time from a single cold run.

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
