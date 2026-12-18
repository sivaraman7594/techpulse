## 3. Data protection and sharing

### Fail-safe
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/data-failsafe -->
Fail-safe is a non-configurable 7-day period that follows the end of Time Travel for permanent tables. During it, historical data is retained only so Snowflake can recover it in the event of a catastrophic failure; you cannot query or restore it yourself, and recovery requires contacting Snowflake Support and is best effort, not instant.

Transient and temporary tables have no fail-safe, which is why they suit staging and intermediate data where recoverability is unnecessary. This reduces storage cost since no extra seven days of partitions are kept.

Storage billed for a table therefore includes active data, Time Travel data and fail-safe data. You can see the breakdown in `TABLE_STORAGE_METRICS`.

```sql
CREATE TRANSIENT TABLE stg.orders_tmp (id NUMBER, payload VARIANT)
  DATA_RETENTION_TIME_IN_DAYS = 0;
SELECT table_name, active_bytes, time_travel_bytes, failsafe_bytes
FROM snowflake.account_usage.table_storage_metrics;
```

- Pitfall: treating fail-safe as a self-service backup.
- Interview tip: distinguish Time Travel (user-controlled) from fail-safe (Snowflake-controlled).

### Zero-copy cloning
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/object-clone -->
`CLONE` creates a copy of a database, schema, table, stream, task and other objects almost instantly by copying metadata, not data. The clone initially shares micro-partitions with the source; storage grows only as either side changes, because changed data is written to new partitions.

Cloning is excellent for creating dev and test environments from production, testing migrations, or taking a snapshot before a risky change. It can be combined with Time Travel to clone as of a past time. Clones are independent afterwards; changes do not propagate.

Privileges are not copied for cloned tables themselves, although child objects of a cloned database or schema retain their grants. Be aware that a clone keeps old partitions alive, which may defer storage release when the source data is deleted.

```sql
CREATE DATABASE dev_db CLONE prod_db;
CREATE TABLE orders_backup CLONE orders AT (TIMESTAMP => '2026-11-30 08:00:00'::TIMESTAMP_LTZ);
```

- Pitfall: cloning and assuming sensitive production data is acceptable in non-production.
- Interview tip: explain metadata-only mechanics and copy-on-write.

### Secure data sharing
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/data-sharing-intro -->
Secure Data Sharing lets a provider grant read access to selected objects to other Snowflake accounts without copying or moving data. Consumers create a read-only database from the share, query it with their own warehouses, and see changes as soon as the provider commits them.

A share is created by granting privileges on a database, schema and objects (tables, secure views, secure UDFs) to the share. Only secure views should expose filtered or aggregated data; they hide the definition and prevent optimizer leaks. For consumers without an account, a provider can create a reader account, which the provider pays for.

Cross-region or cross-cloud sharing uses replication or listings, and Snowflake Marketplace publishes shares to many consumers. Data providers bear storage cost; consumers pay for compute.

```sql
CREATE SHARE sales_share;
GRANT USAGE ON DATABASE prod TO SHARE sales_share;
GRANT USAGE ON SCHEMA prod.pub TO SHARE sales_share;
GRANT SELECT ON VIEW prod.pub.v_sales_secure TO SHARE sales_share;
ALTER SHARE sales_share ADD ACCOUNTS = org1.consumer_acct;
```

- Pitfall: sharing a standard view, which is not permitted.
- Interview tip: note that no data is copied.

## 4. Pipelines and transformation

### Streams
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/streams-intro -->
A stream records change data capture (CDC) information for a table: which rows were inserted, updated or deleted since the stream's offset was last consumed. It does not store the data itself; it holds an offset and reads change information from table versions, adding metadata columns `METADATA$ACTION`, `METADATA$ISUPDATE` and `METADATA$ROW_ID`.

Standard streams capture inserts, updates and deletes; append-only streams track only inserts and are cheaper for ingest tables. Consuming the stream inside a DML transaction (such as `INSERT ... SELECT` or `MERGE`) advances the offset atomically, so you do not lose or double-process changes.

A stream becomes stale if its offset falls outside the table's retention period (extended automatically to a point), so consume regularly.

```sql
CREATE STREAM raw.orders_stream ON TABLE raw.orders;
MERGE INTO curated.orders t USING raw.orders_stream s ON t.id = s.id
WHEN MATCHED AND s.METADATA$ACTION = 'INSERT' THEN UPDATE SET t.total = s.total
WHEN NOT MATCHED THEN INSERT (id, total) VALUES (s.id, s.total);
```

- Pitfall: a stale stream that was not consumed in time.
- Interview tip: reading a stream with SELECT does not advance its offset.

### Tasks
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/tasks-intro -->
A task runs a SQL statement, stored procedure call or Snowflake Scripting block on a schedule (interval or cron) or when triggered, and can be linked into a tree or DAG with `AFTER` dependencies. Tasks use either a user-managed warehouse or serverless compute that Snowflake sizes automatically.

Combining streams and tasks creates incremental pipelines: a task with `WHEN SYSTEM$STREAM_HAS_DATA('stream')` runs only when changes exist, which avoids burning credits on empty runs. Tasks are created suspended and must be resumed, and child tasks need to be resumed before the root.

Use `TASK_HISTORY` to monitor run state, errors and timing, and set `SUSPEND_TASK_AFTER_NUM_FAILURES` to avoid repeated failing runs.

```sql
CREATE TASK curate_orders WAREHOUSE = etl_wh SCHEDULE = '5 MINUTE'
  WHEN SYSTEM$STREAM_HAS_DATA('raw.orders_stream')
AS INSERT INTO curated.orders SELECT id, total FROM raw.orders_stream;
ALTER TASK curate_orders RESUME;
```

- Pitfall: forgetting to resume the task so nothing runs.
- Interview tip: describe the stream plus task pattern.

### Dynamic tables
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/dynamic-tables-about -->
A dynamic table is a declarative transformation: you define a query and a target lag, and Snowflake keeps the result refreshed automatically. Instead of hand-wiring streams, tasks and merge logic, you describe the end state and Snowflake handles scheduling and dependency order across chained dynamic tables.

Refresh can be incremental, where Snowflake processes only changes if the query is supported, or full when it is not; the `REFRESH_MODE` can be requested explicitly, and `AUTO` chooses for you. `TARGET_LAG` can be a time such as `'5 minutes'` or `DOWNSTREAM`, which refreshes as needed by dependent tables.

They are a good fit for medium-latency transformation layers, but not for sub-second needs or logic with side effects. Each refresh consumes warehouse credits, so tune lag to actual business need.

```sql
CREATE DYNAMIC TABLE curated.daily_sales
  TARGET_LAG = '15 minutes' WAREHOUSE = etl_wh
AS SELECT sale_date, SUM(amount) AS total FROM raw.sales GROUP BY sale_date;
```

- Pitfall: setting a very short lag on a query that falls back to full refresh.
- Interview tip: compare with streams plus tasks and materialized views.

## 5. Security, cost and performance

### Role-based access control
<!-- level: basic; ref: https://docs.snowflake.com/en/user-guide/security-access-control-overview -->
Snowflake uses role-based access control: privileges are granted to roles, and roles are granted to users or to other roles, forming a hierarchy. Every session has a primary role, and objects are owned by the role that created them.

System roles include ACCOUNTADMIN (top-level, use sparingly with MFA), SECURITYADMIN (manages grants and users), USERADMIN, SYSADMIN (creates warehouses and databases) and PUBLIC. A recommended design builds functional roles (for example analyst) from lower-level access roles that hold object privileges, then grants access roles to functional roles.

Future grants and managed access schemas keep privileges consistent as objects appear, and centralize grant control with the schema owner role holder rather than each object owner.

```sql
CREATE ROLE sales_read;
GRANT USAGE ON DATABASE prod TO ROLE sales_read;
GRANT USAGE ON SCHEMA prod.sales TO ROLE sales_read;
GRANT SELECT ON FUTURE TABLES IN SCHEMA prod.sales TO ROLE sales_read;
GRANT ROLE sales_read TO ROLE analyst;
```

- Pitfall: running daily work as ACCOUNTADMIN.
- Interview tip: describe access roles versus functional roles.

### Data governance: masking and row access
<!-- level: advanced; ref: https://docs.snowflake.com/en/user-guide/security-column-intro -->
Dynamic data masking applies a policy to a column so the returned value depends on the querying role, for instance showing full email to a compliance role and a masked string to others. Row access policies filter which rows each role can see, enabling multi-tenant or regional restrictions in one table. Both are schema-level objects attached to columns or tables and evaluated at query time.

Tags classify objects, such as `pii`, and tag-based masking attaches a policy to every column carrying a tag, which scales governance. Access History records which users read which columns, useful for audits.

Policies are enforced regardless of the tool used, including through secure views and shared data. Keep policy logic simple and based on `CURRENT_ROLE()` or a mapping table, as complex subqueries can hurt performance.

```sql
CREATE MASKING POLICY email_mask AS (v STRING) RETURNS STRING ->
  CASE WHEN CURRENT_ROLE() IN ('COMPLIANCE') THEN v ELSE '***MASKED***' END;
ALTER TABLE crm.customers MODIFY COLUMN email SET MASKING POLICY email_mask;
```

- Pitfall: testing with ACCOUNTADMIN and missing that other roles see masked data.
- Interview tip: mention tag-based policies.

### Cost control
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/cost-understanding-overall -->
Snowflake costs have three parts: compute (credits for warehouses, serverless features and cloud services above 10 percent of daily compute), storage (per terabyte per month) and data transfer. Compute is usually the largest.

Control levers: right-size warehouses, set short auto-suspend (often 60 seconds), separate workloads, use multi-cluster only when concurrency requires it, and apply statement timeouts and queue timeouts to stop runaway queries. Resource monitors define credit quotas with notifications and suspend actions at thresholds, and budgets track spend by tag or object group.

Reduce storage by using transient tables for staging, lowering time travel retention where appropriate, and dropping unused clones. Attribute cost with object tags and the `ACCOUNT_USAGE` views `WAREHOUSE_METERING_HISTORY` and `QUERY_HISTORY`.

```sql
CREATE RESOURCE MONITOR rm_bi WITH CREDIT_QUOTA = 500
  TRIGGERS ON 80 PERCENT DO NOTIFY ON 100 PERCENT DO SUSPEND;
ALTER WAREHOUSE bi_wh SET RESOURCE_MONITOR = rm_bi STATEMENT_TIMEOUT_IN_SECONDS = 1800;
```

- Pitfall: a resource monitor on the account but none on the warehouse that runs away.
- Interview tip: mention per-second billing with 60-second minimum.

### Query profile and performance tuning
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/ui-query-profile -->
Tuning starts with the Query Profile, which shows the operator tree, time per operator and statistics. Look at Partitions scanned versus total (pruning), bytes spilled to local or remote storage (the warehouse is too small for the operation), and exploding joins where output rows far exceed input rows, often from a missing or incorrect join condition.

Typical fixes: filter early and on clustered columns, select only required columns, avoid `SELECT *`, fix join keys and data types so they match, increase warehouse size when spilling, and cluster large tables for the dominant filter. Use `QUERY_HISTORY` to find the slowest and most expensive queries over time, and `QUERY_ACCELERATION_ESTIMATE` if scan-heavy queries have outliers.

Test changes with the result cache disabled, and compare elapsed time and bytes scanned, not just duration.

```sql
SELECT query_id, total_elapsed_time, bytes_spilled_to_remote_storage
FROM snowflake.account_usage.query_history
WHERE bytes_spilled_to_remote_storage > 0
ORDER BY start_time DESC LIMIT 20;
```

- Pitfall: scaling up the warehouse when the real issue is an exploding join.
- Interview tip: cite spilling and pruning ratios as first checks.

### Search optimization, query acceleration and materialized views
<!-- level: advanced; ref: https://docs.snowflake.com/en/user-guide/search-optimization-service -->
Several services speed particular workloads, at the cost of extra credits and storage. Search Optimization Service builds persistent search access paths, accelerating selective point lookups, substring and regex searches, and VARIANT filters on large tables. Query Acceleration Service offloads parts of eligible scan-heavy queries to serverless compute, helping when a few queries have very large scans.

Materialized views precompute and store results of a single-table query, kept current automatically by background maintenance. They suit repeated aggregations over data that changes slowly. Dynamic tables are more flexible, supporting joins, while materialized views have more limits.

Each feature has an ongoing maintenance cost, so apply them selectively. Estimate benefits with the system functions (for example `SYSTEM$ESTIMATE_SEARCH_OPTIMIZATION_COSTS`) and verify the effect in the query profile.

```sql
ALTER TABLE events ADD SEARCH OPTIMIZATION ON EQUALITY(user_id), SUBSTRING(url);
ALTER WAREHOUSE bi_wh SET ENABLE_QUERY_ACCELERATION = TRUE;
```

- Pitfall: enabling search optimization on a table with high churn, driving maintenance credits.
- Interview tip: match each feature to its access pattern.

## 6. Developer platform

### Snowpark
<!-- level: intermediate; ref: https://docs.snowflake.com/en/developer-guide/snowpark/index -->
Snowpark is a library and runtime that lets developers write data processing code in Python, Java or Scala that executes inside Snowflake. The DataFrame API builds a lazy query plan that is translated to SQL and pushed down to the warehouse, so data does not leave Snowflake.

Beyond DataFrames, you can register user-defined functions, user-defined table functions and stored procedures, and run Python code using packages from the Anaconda channel integrated into Snowflake. Vectorized UDFs process batches through pandas for speed. For machine learning, Snowpark ML and the Snowflake Model Registry support training and deployment, and Snowpark Container Services runs containerized workloads for more custom needs.

Execution is lazy: nothing runs until an action such as `collect()`, `show()` or a write. Prefer DataFrame operations over pulling rows to the client.

```python
from snowflake.snowpark import Session
from snowflake.snowpark.functions import col, sum as sum_
session = Session.builder.configs(params).create()
(session.table("sales").filter(col("sale_date") >= "2026-01-01")
    .group_by("region").agg(sum_("amount").alias("total"))
    .write.save_as_table("sales_by_region"))
```

- Pitfall: calling `to_pandas()` on a huge table and exhausting client memory.
- Interview tip: explain pushdown and lazy evaluation.

### Authentication and network security
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/admin-security-fed-auth-overview -->
Snowflake supports password plus multi-factor authentication, key-pair authentication for service users, OAuth, and federated single sign-on through SAML 2.0 identity providers, with SCIM for user provisioning. Snowflake has been moving toward mandatory MFA for human users and discouraging password-only service access, so use key-pair or OAuth for programmatic clients, and designate service users with the appropriate user type.

Network policies restrict logins by IP allow and block lists at account, user or integration level. Private connectivity through AWS PrivateLink, Azure Private Link or Google Private Service Connect keeps traffic off the public internet. Data is encrypted at rest and in transit, with hierarchical keys and optional customer-managed keys through Tri-Secret Secure on Business Critical edition.

Combine these with least-privilege roles, session policies and Access History monitoring for a complete posture.

```sql
CREATE NETWORK POLICY corp_only ALLOWED_IP_LIST = ('203.0.113.0/24');
ALTER USER etl_svc SET NETWORK_POLICY = corp_only;
```

- Pitfall: applying an account-level network policy that locks out administrators.
- Interview tip: mention key-pair authentication for pipelines.
