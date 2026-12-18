## 1. Architecture and compute

### Three-layer architecture
<!-- level: basic; ref: https://docs.snowflake.com/en/user-guide/intro-key-concepts -->
Snowflake separates storage, compute and services. The storage layer keeps all data in compressed, columnar micro-partitions inside cloud object storage managed by Snowflake. The compute layer consists of virtual warehouses, independent clusters that execute queries and loads. The cloud services layer coordinates everything else: authentication, metadata, query parsing and optimization, transaction management and access control.

Because compute and storage scale independently, several warehouses can read the same data at once without contention, and you can pause compute without losing data. Metadata stored in services also enables features such as zero-copy cloning, time travel and many queries answered without scanning (for example `COUNT(*)` or `MIN/MAX`).

Snowflake runs on AWS, Azure and Google Cloud, with the same SQL and features across them.

```sql
SELECT CURRENT_REGION(), CURRENT_WAREHOUSE(), CURRENT_ROLE();
```

- Pitfall: thinking you must size storage; it grows automatically and is billed separately.
- Interview tip: explain independent scaling of compute and storage as the core benefit.

### Virtual warehouses
<!-- level: basic; ref: https://docs.snowflake.com/en/user-guide/warehouses -->
A virtual warehouse is a named cluster of compute that runs queries, DML and data loading. Sizes run from X-Small up through 6X-Large, with each step doubling the nodes and credits per hour. Billing is per second with a 60-second minimum each time the warehouse resumes.

Auto-suspend stops a warehouse after an idle period and auto-resume restarts it on the next query, so you pay only for activity. Typical practice is to separate workloads, for instance one warehouse for ETL, one for BI and one for data science, so they do not compete and costs can be attributed.

Larger warehouses speed up complex queries that are compute-bound but do not help many concurrent small queries, which instead need more clusters.

```sql
CREATE WAREHOUSE bi_wh WITH WAREHOUSE_SIZE = 'SMALL'
  AUTO_SUSPEND = 60 AUTO_RESUME = TRUE INITIALLY_SUSPENDED = TRUE;
```

- Pitfall: leaving auto-suspend at a long value, burning credits while idle.
- Interview tip: say scale up for complexity, scale out for concurrency.

### Multi-cluster warehouses
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/warehouses-multicluster -->
A multi-cluster warehouse (Enterprise edition and above) can run between a minimum and maximum number of identically sized clusters, adding clusters when queries queue and removing them when load drops. It solves concurrency problems, such as many dashboard users at once, not slow individual queries.

In Maximized mode, all clusters run whenever the warehouse is running. In Auto-scale mode, Snowflake starts clusters according to the scaling policy: Standard favors starting clusters quickly to avoid queuing, while Economy waits until there is enough sustained load to keep a new cluster busy, saving credits at the cost of some queuing.

Credits are charged per running cluster, so a three-cluster warehouse consumes three times the hourly rate while all clusters run.

```sql
ALTER WAREHOUSE bi_wh SET MIN_CLUSTER_COUNT = 1 MAX_CLUSTER_COUNT = 4
  SCALING_POLICY = 'STANDARD';
```

- Pitfall: using a bigger size to fix queuing instead of adding clusters.
- Interview tip: distinguish concurrency from per-query performance.

### Micro-partitions and pruning
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/tables-clustering-micropartitions -->
Snowflake automatically divides table data into micro-partitions, contiguous units of roughly 50 to 500 MB of uncompressed data stored in columnar form. Each partition records metadata such as the minimum and maximum value of every column, distinct counts and null counts.

When a query has a filter, the optimizer compares predicates against this metadata and skips partitions that cannot contain matching rows. This is pruning, and it is the main way Snowflake reduces data scanned without indexes. Partitions are immutable; updates write new partitions and keep old ones for time travel.

Pruning works best when data for a filtered column is physically grouped, which usually follows load order. A table loaded in date order prunes well on date filters but poorly on a customer id filter.

```sql
SELECT SUM(amount) FROM sales WHERE sale_date = '2026-11-30';
```

- Pitfall: wrapping a filtered column in a function, which can defeat pruning.
- Interview tip: check Partitions scanned versus Partitions total in the query profile.

### Clustering keys
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/tables-clustering-keys -->
A clustering key tells Snowflake how to co-locate rows in micro-partitions so that filters on those columns prune effectively. It matters mainly for large tables, usually multi-terabyte, where natural load order does not match common filters.

You can inspect quality using `SYSTEM$CLUSTERING_INFORMATION` or `SYSTEM$CLUSTERING_DEPTH`; lower average depth means better clustering. When a clustering key is defined, Automatic Clustering runs as a serverless background service, reorganizing partitions as data changes and consuming credits for that maintenance.

Choose columns used in frequent range or equality filters, with moderate cardinality; for example a date truncated to day plus a region. Very high cardinality columns such as unique ids are expensive to maintain, and too many columns dilute the benefit.

```sql
ALTER TABLE sales CLUSTER BY (sale_date, region);
SELECT SYSTEM$CLUSTERING_INFORMATION('sales');
```

- Pitfall: clustering small tables or tables with heavy churn, paying more for reclustering than you save.
- Interview tip: mention that the cost is ongoing, not one-off.

### Caching layers
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/querying-persisted-results -->
Snowflake has three caches. The result cache, in the services layer, stores the output of a query for 24 hours (extended up to 31 days if reused) and returns it instantly, with no warehouse needed, if the same query text runs again, underlying data has not changed and the role has access. The local disk (warehouse) cache holds recently read micro-partitions on the SSDs of the running warehouse, speeding up repeated scans. The metadata cache answers some queries, such as counts and min or max, purely from metadata.

The warehouse cache is lost when a warehouse suspends, so aggressive auto-suspend trades some speed for savings. Result caching can be disabled with `USE_CACHED_RESULT = FALSE`, which you do when benchmarking.

```sql
ALTER SESSION SET USE_CACHED_RESULT = FALSE;
```

- Pitfall: benchmarking a query twice and attributing the speedup to a tuning change when the result cache served it.
- Interview tip: name all three caches and where each lives.

## 2. Loading and semi-structured data

### Stages and file formats
<!-- level: basic; ref: https://docs.snowflake.com/en/user-guide/data-load-overview -->
A stage is a location where data files are held for loading or unloading. Internal stages are managed by Snowflake: user stages (`@~`), table stages (`@%table`) and named internal stages. External stages point to cloud storage such as Amazon S3, Azure Blob Storage or Google Cloud Storage, usually via a storage integration that avoids embedding credentials.

A file format object describes how to parse files: CSV delimiter and header handling, JSON, Parquet, Avro or ORC. Defining named file formats makes loads consistent and reusable.

```sql
CREATE STORAGE INTEGRATION s3_int TYPE = EXTERNAL_STAGE
  STORAGE_PROVIDER = 'S3' ENABLED = TRUE
  STORAGE_AWS_ROLE_ARN = 'arn:aws:iam::123456789012:role/sf'
  STORAGE_ALLOWED_LOCATIONS = ('s3://my-bucket/landing/');
CREATE STAGE landing URL = 's3://my-bucket/landing/'
  STORAGE_INTEGRATION = s3_int FILE_FORMAT = (TYPE = PARQUET);
```

- Pitfall: putting access keys directly in stage definitions.
- Interview tip: prefer storage integrations and explain why.

### Bulk loading with COPY INTO
<!-- level: basic; ref: https://docs.snowflake.com/en/user-guide/data-load-bulk -->
`COPY INTO <table>` loads staged files in bulk using a warehouse. Snowflake tracks load metadata per table for 64 days, so files already loaded are skipped, giving idempotent reruns unless you set `FORCE = TRUE`.

Useful options: `ON_ERROR` controls behavior on bad records (`ABORT_STATEMENT`, `CONTINUE`, `SKIP_FILE`), `VALIDATION_MODE` checks files without loading, `MATCH_BY_COLUMN_NAME` maps Parquet or JSON fields to columns, and `PURGE` deletes files after success. The `COPY_HISTORY` view and the `VALIDATE` function help diagnose rejects.

For good throughput, split data into files of roughly 100 to 250 MB compressed so multiple threads load in parallel; a single huge file loads serially.

```sql
COPY INTO raw.orders FROM @landing/orders/
  FILE_FORMAT = (TYPE = CSV SKIP_HEADER = 1)
  ON_ERROR = 'SKIP_FILE';
```

- Pitfall: reloading files after 64 days, when load history has expired, causing duplicates.
- Interview tip: describe how the load metadata prevents duplicate loads.

### Snowpipe and continuous ingestion
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/data-load-snowpipe-intro -->
Snowpipe loads files continuously soon after they arrive in a stage, using serverless compute billed per use rather than a warehouse you manage. A pipe wraps a `COPY INTO` statement. With auto-ingest, cloud event notifications (S3 events through SQS, Azure Event Grid, or Google Pub/Sub) tell Snowflake about new files; alternatively your application calls the Snowpipe REST API.

Latency is typically about a minute, depending on file size and arrival rate. Files of roughly 100 to 250 MB compressed are ideal, since many tiny files add overhead.

For row-level, lower-latency streaming, Snowpipe Streaming ingests records directly through an SDK or the Kafka connector without staging files first.

```sql
CREATE PIPE raw.orders_pipe AUTO_INGEST = TRUE AS
  COPY INTO raw.orders FROM @landing/orders/ FILE_FORMAT = (TYPE = JSON);
SELECT SYSTEM$PIPE_STATUS('raw.orders_pipe');
```

- Pitfall: a pipe not receiving notifications because the queue ARN was not configured on the bucket.
- Interview tip: contrast Snowpipe (file-based, serverless) with COPY (batch, warehouse).

### Semi-structured data with VARIANT
<!-- level: basic; ref: https://docs.snowflake.com/en/user-guide/semistructured-intro -->
VARIANT is a column type that stores JSON, Avro, Parquet, ORC and XML values of up to 16 MB (compressed) per value. Snowflake parses data on load and stores it in an optimized columnar-like representation, so frequently accessed paths can be pruned and queried efficiently without upfront schema design.

You navigate with colon and dot notation, bracket notation for arrays, and cast with `::`. Missing paths return NULL rather than failing, which tolerates schema drift but can silently hide typos.

A common pattern is to land raw JSON in a VARIANT column in a raw layer, then project typed columns in curated views or tables for downstream users. Consistently present, hot paths are worth extracting into real columns for better compression and pruning.

```sql
CREATE TABLE raw.events (payload VARIANT);
SELECT payload:user.id::NUMBER AS user_id,
       payload:items[0].sku::STRING AS first_sku
FROM raw.events;
```

- Pitfall: forgetting the cast, leaving values as quoted VARIANT strings.
- Interview tip: mention schema-on-read.

### Flattening nested data
<!-- level: intermediate; ref: https://docs.snowflake.com/en/sql-reference/functions/flatten -->
`FLATTEN` is a table function that explodes an array or object into rows, typically used with `LATERAL` so each input row joins to its elements. It returns columns such as `VALUE`, `KEY`, `INDEX` and `PATH`. `OUTER => TRUE` retains rows whose array is empty or missing, which an inner flatten would drop.

You can flatten recursively with `RECURSIVE => TRUE`, though it is better to target a specific path to avoid enormous row counts.

This is how nested JSON becomes relational facts, for example one row per order line item. Combine it with casting to build typed tables. Because flatten multiplies rows, aggregate carefully to avoid double counting parent-level measures.

```sql
SELECT e.payload:orderId::STRING AS order_id,
       i.value:sku::STRING AS sku,
       i.value:qty::NUMBER AS qty
FROM raw.events e,
     LATERAL FLATTEN(input => e.payload:items) i;
```

- Pitfall: summing a parent total after flattening, counting it once per child row.
- Interview tip: mention OUTER for empty arrays.

### Time Travel
<!-- level: intermediate; ref: https://docs.snowflake.com/en/user-guide/data-time-travel -->
Time Travel lets you query, clone or restore data as it existed at an earlier point within the retention period. Standard edition allows up to 1 day; Enterprise and above allow up to 90 days for permanent objects. Transient and temporary tables support at most 1 day.

You use the `AT` or `BEFORE` clauses with a timestamp, offset in seconds or statement id, and `UNDROP` restores dropped tables, schemas and databases. Retention is set with `DATA_RETENTION_TIME_IN_DAYS` at account, database, schema or table level.

Time Travel works because micro-partitions are immutable; changed data keeps old partitions until retention expires. Longer retention therefore increases storage cost, especially for tables with heavy updates.

```sql
SELECT * FROM orders AT (OFFSET => -60*30);
CREATE TABLE orders_restore CLONE orders BEFORE (STATEMENT => '01b2c3d4-...');
UNDROP TABLE orders;
```

- Pitfall: setting 90 days on high-churn staging tables and paying for the storage.
- Interview tip: pair it with cloning for safe recovery.
