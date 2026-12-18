# Snowflake interview questions

### Describe Snowflake's architecture and why separating storage and compute matters.
<!-- level: basic; kind: concept; ref: https://docs.snowflake.com/en/user-guide/intro-key-concepts -->
Snowflake has three layers. Database storage keeps data compressed and columnar in micro-partitions on cloud object storage. The compute layer is made of virtual warehouses that run queries and loads. The cloud services layer handles authentication, metadata, optimization, transaction management and security.

Separation means workloads scale independently. Several warehouses can query the same tables concurrently without locking each other, so ETL, BI and data science do not compete. Compute can be resized or suspended in seconds without moving data, and you pay for storage and compute separately.

Metadata in the services layer also powers features such as zero-copy cloning, time travel and metadata-only answers to some queries. A good answer ties the design to its practical benefits: elasticity, workload isolation, and cost control.

- Mention that the same architecture runs on AWS, Azure and Google Cloud.
- Mention that storage cost is independent of warehouse size.

### How do you size and configure a virtual warehouse?
<!-- level: basic; kind: concept; ref: https://docs.snowflake.com/en/user-guide/warehouses-considerations -->
Start with the workload type. Warehouse size controls the compute available to one query: larger sizes help complex, scan-heavy or spilling queries, doubling resources and credits per step. More clusters in a multi-cluster warehouse help concurrency, not single-query speed.

Practical approach: begin small, run representative queries, and watch the Query Profile. If queries spill to disk or run long, step up a size; if execution time halves while credits per hour double, cost per query stays roughly flat and users get results faster. If queries queue, add clusters.

Set auto-suspend to a short value such as 60 seconds for interactive or ad hoc warehouses, keep auto-resume on, separate workloads into different warehouses, and use statement timeouts. Remember the 60-second minimum billing at each resume, and that suspending drops the local cache.

- Mention scale up for complexity, scale out for concurrency.
- Mention resource monitors for guardrails.

### What are micro-partitions and how does pruning work?
<!-- level: intermediate; kind: concept; ref: https://docs.snowflake.com/en/user-guide/tables-clustering-micropartitions -->
Micro-partitions are immutable, contiguous storage units, roughly 50 to 500 MB uncompressed, in which Snowflake stores table data in columnar form. Snowflake creates them automatically on load according to ingestion order and records metadata for each: min and max per column, distinct counts and null counts.

At query time the optimizer checks filter predicates against that metadata and skips micro-partitions that cannot match. Fewer partitions scanned means less IO and faster queries. The profile reports Partitions scanned versus Partitions total.

Effectiveness depends on how well values are grouped. Data loaded by date prunes well on date filters. For other filter columns, the data may be scattered and pruning poor, which is when clustering keys help. Applying functions or implicit casts to filtered columns can prevent pruning.

- Mention that there are no user-managed indexes.
- Mention immutability enabling time travel.

### When should you define a clustering key, and what does it cost?
<!-- level: intermediate; kind: concept; ref: https://docs.snowflake.com/en/user-guide/tables-clustering-keys -->
Define a clustering key on very large tables, generally multiple terabytes, when queries filter or join on specific columns and the Query Profile shows poor pruning because the data is not naturally ordered by those columns.

Check quality with `SYSTEM$CLUSTERING_INFORMATION`, looking at average depth and overlap. Choose columns that appear in frequent filters, with a middle level of cardinality; derive coarser values, such as truncating timestamps to dates, when the raw column has too many distinct values. Order columns from lower to higher cardinality.

The cost is Automatic Clustering, a serverless service that reorganizes micro-partitions in the background and consumes credits, plus additional storage because reclustering creates new partitions that are retained by time travel and fail-safe. Tables with heavy update churn cost more to maintain. Always evaluate benefit against that ongoing expense.

- Mention that small tables rarely benefit.
- Mention that you can suspend and resume reclustering.

### Explain Snowflake's caching layers.
<!-- level: intermediate; kind: concept; ref: https://docs.snowflake.com/en/user-guide/querying-persisted-results -->
There are three. The result cache in the cloud services layer stores query results for 24 hours, renewable on reuse up to 31 days. An identical query returns instantly without a running warehouse if underlying data has not changed, the query is deterministic and the user has the required privileges.

The warehouse (local disk) cache stores micro-partitions that a running warehouse has recently read, on local SSD and memory, which speeds repeated scans on related queries. It disappears when the warehouse suspends.

The metadata cache holds table statistics, so operations like `COUNT(*)`, `MIN` and `MAX` can be answered without scanning.

Implications: when benchmarking, disable result caching with `USE_CACHED_RESULT = FALSE` and note whether the warehouse is warm. Also, very aggressive auto-suspend improves cost but reduces cache benefit, so consider the trade-off for repetitive workloads.

- Mention non-deterministic functions bypass the result cache.
- Mention that result reuse is free of compute credits.

### What is the difference between COPY INTO, Snowpipe and Snowpipe Streaming?
<!-- level: intermediate; kind: concept; ref: https://docs.snowflake.com/en/user-guide/data-load-snowpipe-intro -->
`COPY INTO` is batch loading that you trigger, using a warehouse you manage. It suits scheduled or large loads and gives control over error handling and validation. Load metadata prevents reloading the same files for 64 days.

Snowpipe loads files automatically soon after they land in a stage, using serverless compute billed per use, with latency of around a minute. Event notifications from cloud storage trigger auto-ingest, or an application calls a REST API. It fits trickling files such as event exports.

Snowpipe Streaming writes rows directly via SDK or the Kafka connector with lower latency and without files, which fits high-volume event streams.

Choose by latency and operational preference: batch windows for COPY, near-real-time files for Snowpipe, row-level streaming for Snowpipe Streaming. In all cases, sensible file sizes of around 100 to 250 MB compressed improve efficiency.

- Mention monitoring with COPY_HISTORY and PIPE_STATUS.
- Mention that Snowpipe has no warehouse.

### Compare Time Travel and Fail-safe.
<!-- level: basic; kind: concept; ref: https://docs.snowflake.com/en/user-guide/data-time-travel -->
Time Travel is user-accessible. For a retention period (1 day in Standard, up to 90 days in Enterprise and above for permanent tables) you can query historical data with `AT` and `BEFORE`, clone as of a point in time, and `UNDROP` objects. You control retention with `DATA_RETENTION_TIME_IN_DAYS`.

Fail-safe is a fixed seven-day period after Time Travel ends for permanent tables. Only Snowflake can recover data from it, via Support, as a last resort for disasters. You cannot query it.

Transient and temporary tables have no fail-safe and at most one day of Time Travel, reducing storage cost for data that can be regenerated.

Both depend on immutable micro-partitions, and both add to storage bills, so tune retention per table: long for critical facts, short or zero for staging.

- Mention TABLE_STORAGE_METRICS for the breakdown.
- Mention that fail-safe is not a backup you control.

### How does zero-copy cloning work and where is it useful?
<!-- level: intermediate; kind: concept; ref: https://docs.snowflake.com/en/user-guide/object-clone -->
Cloning creates a new object by copying metadata that points to the same micro-partitions as the source. No data is duplicated at creation time, so even huge databases clone in seconds. After the clone, changes diverge: modified data is written to new micro-partitions, and storage is consumed only for the differences.

Uses include creating dev, test or QA environments from production, running experiments, taking snapshots before migrations, and recovery when combined with Time Travel to clone data as of an earlier time.

Caveats: a clone of a table does not inherit its grants, although a cloned schema or database keeps child grants; some objects, like external tables, are handled differently; and cloned data may still be sensitive, so mask or restrict it in lower environments. Clones can also keep old micro-partitions alive and delay storage release.

- Mention that clones are independent after creation.
- Mention that cloning counts toward storage only as data changes.

### What are streams and tasks, and how do they build a pipeline?
<!-- level: intermediate; kind: concept; ref: https://docs.snowflake.com/en/user-guide/streams-intro -->
A stream is a change tracking object on a table. It exposes rows that changed since its offset, with metadata columns describing the action, and the offset advances when the stream is consumed in a committed DML statement.

A task runs SQL or a procedure on a schedule or in a dependency graph. Together they build incremental ELT: a task checks `SYSTEM$STREAM_HAS_DATA` and, only if there are changes, merges them into a target table. This avoids reprocessing full tables and avoids charges when nothing happened.

Points to remember: streams can go stale if not consumed within the retention window; tasks start suspended and must be resumed; and a plain `SELECT` from a stream does not advance it. For simpler cases, dynamic tables can replace this plumbing with a declarative definition.

- Mention append-only versus standard streams.
- Mention task graphs and serverless tasks.

### What are dynamic tables and when do you prefer them?
<!-- level: intermediate; kind: concept; ref: https://docs.snowflake.com/en/user-guide/dynamic-tables-about -->
A dynamic table materializes a query result and keeps it fresh within a target lag you specify. Snowflake manages the refresh schedule and dependency order between chained dynamic tables, and uses incremental refresh when the query allows, otherwise full refresh.

Prefer them when the transformation is expressible as a query, a lag of about a minute or more is acceptable, and you want less pipeline code than streams, tasks and merge statements. They suit layered pipelines such as raw to cleaned to aggregated.

Prefer streams and tasks when you need procedural logic, side effects, custom error handling, or exact control of timing. Materialized views are narrower, single-table and with more restrictions, but are transparently used by the optimizer.

Watch cost: each refresh uses warehouse compute, and a very tight lag or a query forcing full refresh can be expensive. Check refresh history and the refresh mode.

- Mention DOWNSTREAM lag.
- Mention checking whether refresh is incremental.

### How does secure data sharing work?
<!-- level: intermediate; kind: concept; ref: https://docs.snowflake.com/en/user-guide/data-sharing-intro -->
A provider creates a share and grants it privileges on databases, schemas and objects such as tables and secure views. Consumer accounts create a database from the share and query it directly. No data is copied or transferred: consumers read the provider's micro-partitions, see updates immediately, and use their own warehouses for compute.

Use secure views to expose filtered or aggregated data, since they hide definitions and protect against optimizer-based leakage. For consumers without Snowflake accounts, providers create reader accounts and pay for their compute. Cross-region and cross-cloud sharing involves replication, and listings and the Marketplace distribute data products at scale.

Governance still applies: use masking, row access policies and tags, and monitor consumption. Shares are read-only; consumers cannot modify shared data, though they can build on it in their own databases.

- Mention provider pays for storage, consumer for compute.
- Mention that a standard view cannot be shared.

### How should RBAC be organized in Snowflake?
<!-- level: basic; kind: concept; ref: https://docs.snowflake.com/en/user-guide/security-access-control-overview -->
Privileges go to roles, roles go to users and other roles. Build a hierarchy: access roles hold object privileges (read or write on a schema), functional roles represent job functions and inherit access roles, and users receive functional roles. Higher system roles, SYSADMIN and SECURITYADMIN, sit above to manage objects and grants, with ACCOUNTADMIN reserved for rare administration and protected by MFA.

Use future grants so new objects receive privileges automatically, and managed access schemas so only the schema owner or users with the MANAGE GRANTS privilege handle grants. Create objects as the owning role intended for the environment, not as ACCOUNTADMIN.

Add governance on top: masking and row access policies, tags and Access History. Review grants regularly using `GRANTS_TO_ROLES` and `GRANTS_TO_USERS` views, and avoid granting to PUBLIC.

- Mention secondary roles and the primary role in a session.
- Mention separating duties between SECURITYADMIN and SYSADMIN.

### How do you control Snowflake spend?
<!-- level: intermediate; kind: concept; ref: https://docs.snowflake.com/en/user-guide/cost-understanding-overall -->
First understand where credits go using `WAREHOUSE_METERING_HISTORY`, `QUERY_HISTORY`, serverless feature histories and the cost management views. Tag warehouses and objects to attribute spend to teams.

Then apply levers: auto-suspend at about 60 seconds for most warehouses, right-size each warehouse, split workloads, and use multi-cluster scaling only for real concurrency. Set statement and queue timeouts to prevent runaway queries. Resource monitors enforce credit quotas with notify and suspend triggers, and budgets add alerting at the account or tag level.

Check serverless features, which bill separately: Automatic Clustering, Snowpipe, search optimization, materialized views, query acceleration and serverless tasks. Reduce storage through transient tables, shorter retention for staging, and dropping stale clones. Review monthly because usage patterns drift.

- Mention the 60-second minimum on resume.
- Mention that cloud services above 10 percent of compute are billable.

### A query is slow. How do you troubleshoot it using the Query Profile?
<!-- level: intermediate; kind: concept; ref: https://docs.snowflake.com/en/user-guide/ui-query-profile -->
Open the profile and find the most expensive operators by percentage of time. Then check specific indicators. Poor pruning shows as Partitions scanned close to total on a filtered table, pointing to clustering or filter problems. Spilling to local or remote storage means the warehouse lacks memory for a sort, join or aggregation, suggesting a larger warehouse or a query rewrite. A join producing far more rows than its inputs indicates a missing or non-selective join condition, a Cartesian product or duplicate keys on a side.

Also see queuing time (add clusters), compilation time and remote disk IO. Apply targeted fixes: select fewer columns, filter early, align data types in joins, break up complex CTE chains, and consider clustering, search optimization or query acceleration where the pattern fits.

Retest with the result cache off, and compare bytes scanned as well as elapsed time.

- Mention explain plans for a pre-run check.
- Mention that a bigger warehouse does not fix an exploding join.

### What is Snowpark and when would you use it?
<!-- level: intermediate; kind: concept; ref: https://docs.snowflake.com/en/developer-guide/snowpark/index -->
Snowpark provides DataFrame APIs and runtimes for Python, Java and Scala that execute inside Snowflake's engine. DataFrame operations are lazily translated to SQL and pushed to a warehouse, so data stays within Snowflake's security boundary and avoids network transfer.

You can also register UDFs, UDTFs and stored procedures written in these languages, using packages from the integrated Anaconda channel, and run ML workloads with Snowpark ML. Snowpark Container Services covers cases needing arbitrary containers or GPUs.

Use Snowpark when logic is hard to express in SQL, when teams prefer Python, for feature engineering and model scoring near the data, or to replace external Spark jobs that move data out. Prefer plain SQL for straightforward transformations since it is simpler and often just as fast.

Avoid collecting large results to the client, and choose the right warehouse type for memory-intensive Python work.

- Mention lazy evaluation.
- Mention vectorized UDFs for batch processing.
