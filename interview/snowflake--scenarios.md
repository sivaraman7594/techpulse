### A dashboard warehouse shows long queues at 9 a.m. every day. What do you do?
<!-- level: intermediate; kind: scenario; ref: https://docs.snowflake.com/en/user-guide/warehouses-multicluster -->
Observe: the Query History shows high queued-overload time at the start of the workday, while individual queries run quickly once they start. Warehouse load monitoring shows a queue and a single running cluster.

Diagnose: this is a concurrency problem, not a per-query performance problem. Many users issue small queries simultaneously and one cluster cannot run them all at once.

Fix: convert the warehouse to multi-cluster (Enterprise edition) with min 1 and a max of perhaps 3 to 4 clusters and the Standard scaling policy, so clusters start quickly when queries queue. Keep the size unchanged unless profiles show spilling. If the edition lacks multi-cluster, split dashboards across several warehouses by team. Also check that expensive ad hoc queries are not sharing the BI warehouse, and move them elsewhere.

Prevent: monitor queue time, set a maximum cluster cap with a resource monitor, enable result caching friendly dashboard patterns (identical queries), and review usage when headcount grows.

### Credit consumption doubled last month. How do you find out why?
<!-- level: intermediate; kind: scenario; ref: https://docs.snowflake.com/en/user-guide/cost-understanding-overall -->
Observe: the usage dashboard shows credits up sharply. Break it down by service type: warehouse compute, serverless features, cloud services.

Diagnose: query `WAREHOUSE_METERING_HISTORY` grouped by warehouse and day to find the spike, then `QUERY_HISTORY` for that warehouse to list the longest or most data-scanning queries and who ran them. Typical findings: a warehouse with auto-suspend set to hours, a new scheduled job running every minute and keeping a warehouse awake, a full-table scan query from a new report, or serverless features such as Automatic Clustering on a high-churn table.

Fix: set auto-suspend to about 60 seconds, reduce schedule frequency or batch work, optimize or limit the offending queries, remove unneeded clustering keys, and apply resource monitors with suspend triggers and statement timeouts.

Prevent: tag warehouses by team, create budgets with alerts, and review the cost views weekly.

### A report query scans nearly all micro-partitions of a 5 TB table despite a date filter. How do you improve it?
<!-- level: advanced; kind: scenario; ref: https://docs.snowflake.com/en/user-guide/tables-clustering-keys -->
Observe: the Query Profile shows partitions scanned almost equal to partitions total, and the table scan dominates runtime.

Diagnose: check the predicate first. A filter such as `WHERE TO_CHAR(event_ts, 'YYYY-MM') = '2026-11'` wraps the column in a function and can prevent pruning. If the predicate is clean, inspect clustering with `SYSTEM$CLUSTERING_INFORMATION('events', '(event_ts)')`; high average depth or overlap means the table was loaded out of date order, perhaps after backfills.

Fix: rewrite the filter as a range on the raw column (`event_ts >= '2026-11-01' AND event_ts < '2026-12-01'`). If clustering is poor, add a clustering key on the date (for example `TO_DATE(event_ts)`), accept automatic clustering credits, and verify improvement. As an alternative for one-off repair, recreate the table with `ORDER BY` on the column.

Prevent: load in order where possible, monitor clustering depth on key tables, and check pruning during query review.

### A query spills hundreds of gigabytes to remote storage and runs for an hour. What now?
<!-- level: intermediate; kind: scenario; ref: https://docs.snowflake.com/en/user-guide/ui-query-profile -->
Observe: the profile shows large bytes spilled to remote storage on a join and sort. The warehouse is Small.

Diagnose: the working set exceeds the memory and local disk of the warehouse, so operators spill. Before scaling, check why the working set is large: an unintended row multiplication from a join on non-unique keys, selecting every column, or sorting a huge set needlessly.

Fix: first correct the query. Add distinct join keys or pre-aggregate before joining, drop unused columns, filter earlier, and remove unnecessary ORDER BY in intermediate steps. Then, if legitimately large, run it on a bigger warehouse (spilling usually vanishes, and run time can drop more than proportionally, reducing cost per query), or on a Snowpark-optimized warehouse for memory-heavy workloads.

Prevent: alert on queries with remote spilling using `QUERY_HISTORY`, and include the profile check in code review for heavy transformations.

### Snowpipe is configured but new files in the bucket are not loading. How do you troubleshoot?
<!-- level: intermediate; kind: scenario; ref: https://docs.snowflake.com/en/user-guide/data-load-snowpipe-ts -->
Observe: files exist in the stage location, but the target table has no new rows and `COPY_HISTORY` shows nothing for them.

Diagnose: run `SYSTEM$PIPE_STATUS` on the pipe to see execution state and pending file count. Then work through the chain. Is the pipe running or paused? Does the stage path and pattern match the file locations? Are cloud event notifications configured: for S3, the bucket event notification must target the SQS queue shown in the pipe's `notification_channel`; for Azure, Event Grid subscriptions and the storage queue; for GCS, Pub/Sub. Does the storage integration role have access? Files that arrived before the pipe existed are not picked up automatically.

Fix: correct the notification configuration, resume the pipe, and run `ALTER PIPE ... REFRESH` to enqueue existing files from the last seven days. For errors, check `COPY_HISTORY` and `VALIDATE_PIPE_LOAD`.

Prevent: infrastructure as code for notifications, and alerts on pipe latency and load errors.

### A nightly load duplicated rows in a table. What happened?
<!-- level: intermediate; kind: scenario; ref: https://docs.snowflake.com/en/user-guide/data-load-considerations-load -->
Observe: counts are exactly doubled for one day's data, and primary-key style columns repeat. Snowflake does not enforce unique constraints on standard tables, so duplicates are accepted silently.

Diagnose: look at `COPY_HISTORY` for the table. Possible causes: the job used `FORCE = TRUE`; files were renamed or re-exported with new names, so load metadata did not recognize them; files were reloaded after the 64-day metadata window; or the job was retried and also loaded through a different path such as a second pipe or an INSERT from a stream consumed twice.

Fix: identify duplicates with `QUALIFY ROW_NUMBER() OVER (PARTITION BY id ORDER BY loaded_at DESC) = 1`, and either delete the extras or restore using Time Travel to the point before the load, then reload correctly.

Prevent: avoid FORCE, keep stable file naming, make downstream loads idempotent with `MERGE`, and add data quality checks on key uniqueness.

### Someone dropped a production schema by mistake. How do you recover it?
<!-- level: basic; kind: scenario; ref: https://docs.snowflake.com/en/user-guide/data-time-travel -->
Observe: users report missing objects. Query history or Access History shows a `DROP SCHEMA` statement and who ran it.

Diagnose: confirm the schema's retention. If `DATA_RETENTION_TIME_IN_DAYS` on the schema or database was one or more days and the drop is within that window, Time Travel can restore it. Transient objects have at most one day.

Fix: run `UNDROP SCHEMA prod.sales;` If a schema with the same name has since been recreated, rename it first. Validate object counts and grants; privileges are restored with the schema, but check dependent objects and tasks, which come back suspended and need resuming. If the window has passed, only Snowflake Support can attempt a fail-safe recovery, which is slow and not guaranteed.

Prevent: set a retention of at least several days on critical databases, restrict drop privileges to a small number of roles, and add a cloned backup pattern before major releases.

### A new analyst reports seeing masked data while a colleague sees real values. How do you investigate?
<!-- level: intermediate; kind: scenario; ref: https://docs.snowflake.com/en/user-guide/security-column-intro -->
Observe: the same query returns real emails for one user and masked values for another. No error is raised, which is expected behavior with dynamic data masking.

Diagnose: find the policy with `POLICY_REFERENCES` and read its definition. Masking policies commonly depend on `CURRENT_ROLE()` or `IS_ROLE_IN_SESSION()`. Compare the active roles in each user's session; the colleague may be using a role the policy allows, or the analyst's role is not included. Also confirm that the user did not use a role that is a child instead of a parent in the hierarchy, since `CURRENT_ROLE()` checks only the primary role.

Fix: if the analyst has a business need, update the policy through the governance process, or grant the permitted role, then confirm with `USE ROLE`. Do not weaken the policy casually.

Prevent: document which roles see unmasked values, use `IS_ROLE_IN_SESSION` for hierarchy-aware checks, and test policies with several roles before release.

### A consumer of your data share says the data is missing recent rows. What do you check?
<!-- level: intermediate; kind: scenario; ref: https://docs.snowflake.com/en/user-guide/data-sharing-intro -->
Observe: the consumer's queries on the shared database lack today's data, though your own tables are current.

Diagnose: shared data is live within a region, so no refresh is needed, which narrows causes. Check whether the shared object is a view whose definition filters data, or a table that the provider loaded in a transaction that has not yet committed. If the consumer is in another region or cloud, the share goes through replication, so the lag follows the replication schedule; check the refresh history of the replicated database. Confirm the share still includes the right object after any table recreation, because replacing a table with `CREATE OR REPLACE` breaks its grant to the share.

Fix: re-grant the object to the share, complete or trigger the replication refresh, and verify with a count on both sides.

Prevent: use `ALTER TABLE` or `CREATE OR ALTER` patterns that preserve grants, monitor replication lag, and add a freshness check query consumers can run.

### The stream feeding your merge pipeline became stale. How do you recover and avoid recurrence?
<!-- level: advanced; kind: scenario; ref: https://docs.snowflake.com/en/user-guide/streams-intro -->
Observe: the task fails with an error stating the stream is stale and cannot be read.

Diagnose: a stream goes stale when its offset falls behind the table's change tracking retention (Time Travel retention extended up to a maximum). Causes: the task was suspended or failing for days, nothing consumed the stream, or retention is short. Check `SHOW STREAMS` for the `stale_after` column and `TASK_HISTORY` for when runs stopped.

Fix: recreate the stream, which starts from the current table version, so changes in the gap are lost to the stream. Backfill the missed window by comparing the source table to the target through a one-off reconciliation (for example, a full `MERGE` from the source, or clone the table as of the stale time and compute the difference). Then resume the pipeline.

Prevent: alert on task failures, set `SUSPEND_TASK_AFTER_NUM_FAILURES` with notifications, monitor `stale_after`, and increase retention on tracked tables.

### A development team wants a production copy without paying for double storage. What do you propose?
<!-- level: basic; kind: scenario; ref: https://docs.snowflake.com/en/user-guide/object-clone -->
Observe: a 40 TB production database must be mirrored for testing before each release, and a full copy would take hours and double storage cost.

Diagnose: this is a good fit for zero-copy cloning, since cloning copies only metadata and shares existing micro-partitions.

Fix: run `CREATE DATABASE test_db CLONE prod_db;` with a role that has sufficient privileges, optionally `AT` a certain time to freeze a consistent state. The clone appears in seconds, and storage grows only as test changes diverge. Then handle the caveats: apply masking or load sanitized data because production values are present, re-create grants for the test roles, resume any tasks (cloned tasks are suspended), and reconfigure pipes and integrations, since pipes referencing external stages can be cloned but should be reviewed to avoid ingesting production files twice.

Prevent: automate clone, mask and cleanup as a pipeline, and drop clones after testing so old partitions are released.

### A Python transformation pulls a large table to a laptop and runs out of memory. How do you redesign it?
<!-- level: intermediate; kind: scenario; ref: https://docs.snowflake.com/en/developer-guide/snowpark/index -->
Observe: a script calls `to_pandas()` on a table with billions of rows, then fails with memory errors and takes long to transfer data.

Diagnose: the design moves data to compute instead of moving compute to the data, and uses client memory as the bottleneck.

Fix: rewrite using Snowpark DataFrames so filters, joins and aggregations are pushed into Snowflake and executed lazily on a warehouse. Reduce rows early, select only required columns, and write results with `save_as_table`. If custom Python logic per row or batch is unavoidable, register a vectorized UDF or a stored procedure, which runs on the warehouse close to the data; use a Snowpark-optimized warehouse if memory demands are high. Only retrieve small final results to the client.

Prevent: add a code review rule against collecting large datasets, test with realistic volumes, and monitor query history for large result set downloads.
