<!-- part: Data in and out -->
# Unloading, External Tables and the Data Lake

> Export data with COPY INTO a stage, query files in place with external tables and directory tables, and use Apache Iceberg tables to share an open lakehouse with other engines.

## Unloading with COPY INTO @stage

`COPY INTO <location>` writes query results (or a whole table) as files to an internal or external stage. It is the reverse of loading.

```mermaid
flowchart LR
    T["Table or query"] -->|"COPY INTO @stage"| F["Files in stage"]
    F -->|"GET"| L["Local disk"]
    F --> X["Cloud storage consumers"]
```

### Basic unload to CSV

```sql
COPY INTO @shop.raw.az_export/orders/2026-03/
FROM (
    SELECT order_id, customer_id, order_date, status, amount
    FROM shop.core.orders
    WHERE order_date >= '2026-03-01' AND order_date < '2026-04-01'
)
FILE_FORMAT = (TYPE = CSV FIELD_OPTIONALLY_ENCLOSED_BY = '"' COMPRESSION = GZIP)
HEADER = TRUE
OVERWRITE = TRUE
MAX_FILE_SIZE = 268435456;
```

| rows_unloaded | input_bytes | output_bytes |
|---|---|---|
| 1842310 | 98234112 | 21110345 |

Resulting files: `orders/2026-03/data_0_0_0.csv.gz`, `data_0_1_0.csv.gz`, and so on. Each warehouse thread writes its own file, so output is **multiple files**, not one, unless you ask otherwise.

### Key options

| Option | Effect |
|---|---|
| `SINGLE = TRUE` | Write exactly one file (limited by `MAX_FILE_SIZE`, up to 5 GB on S3); slower, no parallelism |
| `MAX_FILE_SIZE` | Target file size in bytes (default 16 MB; raise to 128-256 MB for lake files) |
| `OVERWRITE = TRUE` | Replace existing files with the same name |
| `HEADER = TRUE` | Add column names (CSV; for Parquet header means column names are retained) |
| `PARTITION BY (expr)` | Write into a folder hierarchy derived from the expression |
| `INCLUDE_QUERY_ID = TRUE` | Embed query ID in file names, which makes re-runs unique |
| `DETAILED_OUTPUT = TRUE` | Return one row per file written |
| `FILE_EXTENSION` | Custom suffix |

### Unload to Parquet with partitioning

```sql
COPY INTO @shop.raw.az_lake/orders_parquet/
FROM (
    SELECT order_id, customer_id, amount, status,
           YEAR(order_date)  AS yr,
           MONTH(order_date) AS mo
    FROM shop.core.orders
)
PARTITION BY ('year=' || yr::STRING || '/month=' || LPAD(mo::STRING, 2, '0'))
FILE_FORMAT = (TYPE = PARQUET COMPRESSION = SNAPPY)
HEADER = TRUE
MAX_FILE_SIZE = 134217728;
```

```text
orders_parquet/year=2026/month=01/data_01b2_0_0_0.snappy.parquet
orders_parquet/year=2026/month=02/data_01b2_0_1_0.snappy.parquet
orders_parquet/year=2026/month=03/data_01b2_0_2_0.snappy.parquet
```

This Hive-style layout is directly usable by Spark, Trino, Synapse serverless, Athena and Databricks.

**How it flows — partitioned Parquet unload**

```mermaid
flowchart LR
  Q["Query<br/>orders with yr, mo columns"]:::input --> W["Warehouse threads<br/>run in parallel"]:::logic
  W --> P["PARTITION BY expr<br/>year=2026/month=03"]:::step
  P --> F["Write Parquet files<br/>up to MAX_FILE_SIZE each"]:::step
  F --> ST["External stage<br/>ADLS container"]:::data
  ST --> C["Spark, Trino, Athena<br/>read only needed folders"]:::output
  ST -.->|reader-only role| E["Authorization error<br/>needs Blob Data Contributor"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each thread writes its own files into a folder derived from the partition expression. Downstream engines then prune folders by path, provided the storage role allows writing.

### Unload JSON and preserve types

```sql
COPY INTO @shop.raw.az_export/orders_json/
FROM (SELECT OBJECT_CONSTRUCT(*) FROM shop.core.orders)
FILE_FORMAT = (TYPE = JSON COMPRESSION = GZIP)
DETAILED_OUTPUT = TRUE;
```

JSON unload requires a single VARIANT/OBJECT column, hence `OBJECT_CONSTRUCT(*)`. `OBJECT_CONSTRUCT` drops NULL keys.

### Getting files to the client

```bash
snowsql -c prod -q "GET @shop.raw.exports/orders/ file://C:/exports/ PATTERN='.*[.]csv[.]gz'"
```

### Unload permissions on Azure

The storage integration's Azure service principal must hold **Storage Blob Data Contributor** (write) on the container. A stage with a reader-only role loads fine but fails with an authorization error when unloading.

### Scheduling exports

```sql
CREATE OR REPLACE TASK shop.core.export_daily
  WAREHOUSE = etl_wh
  SCHEDULE = 'USING CRON 0 3 * * * UTC'
AS
COPY INTO @shop.raw.az_export/daily/
FROM (SELECT * FROM shop.core.v_daily_sales WHERE sale_date = CURRENT_DATE() - 1)
FILE_FORMAT = (TYPE = PARQUET)
INCLUDE_QUERY_ID = TRUE
HEADER = TRUE;

ALTER TASK shop.core.export_daily RESUME;
```

### Unload caveats

- Unloaded files are **not** deduplicated on re-run (use `OVERWRITE` or `INCLUDE_QUERY_ID` consistently).
- Large unloads use the warehouse; consider a larger size for many threads, but only if the query itself parallelizes.
- Parquet unload of `NUMBER(38,s)` creates `DECIMAL` columns; floats map to DOUBLE; `VARIANT` becomes string unless you structure columns.
- Timestamps: NTZ unloads as TIMESTAMP_NTZ micros for Parquet (check consumers' time-zone assumptions).
- Check cross-region and cross-cloud egress charges when unloading to storage in another region.

## External tables

An **external table** is a read-only table whose data stays in files in an external stage. Snowflake stores only metadata about file paths, and queries read the files (Parquet, ORC, Avro, JSON, CSV).

```mermaid
flowchart TD
    S["Stage on ADLS"] --> M["External table metadata"]
    EV["Event Grid notifications"] -->|"refresh"| M
    M --> Q["SELECT queries"]
    Q -->|"read files"| S
```

### Create an external table with partition columns

Files laid out like `.../events/year=2026/month=03/part-0001.parquet`:

```sql
CREATE OR REPLACE EXTERNAL TABLE shop.raw.ext_events (
    event_id   NUMBER        AS (VALUE:event_id::NUMBER),
    event_type STRING        AS (VALUE:event_type::STRING),
    event_ts   TIMESTAMP_NTZ AS (VALUE:event_ts::TIMESTAMP_NTZ),
    yr         NUMBER        AS (SPLIT_PART(SPLIT_PART(METADATA$FILENAME, 'year=', 2), '/', 1)::NUMBER),
    mo         NUMBER        AS (SPLIT_PART(SPLIT_PART(METADATA$FILENAME, 'month=', 2), '/', 1)::NUMBER)
)
PARTITION BY (yr, mo)
LOCATION = @shop.raw.az_lake/events/
AUTO_REFRESH = TRUE
INTEGRATION = 'AZURE_PIPE_INT'
FILE_FORMAT = (TYPE = PARQUET);
```

Every external table also has a `VALUE` VARIANT column with the raw row, and pseudocolumns `METADATA$FILENAME` and `METADATA$FILE_ROW_NUMBER`.

```sql
SELECT yr, mo, event_type, COUNT(*) AS n
FROM shop.raw.ext_events
WHERE yr = 2026 AND mo = 3
GROUP BY ALL
ORDER BY n DESC;
```

| YR | MO | EVENT_TYPE | N |
|---|---|---|---|
| 2026 | 3 | page_view | 9120344 |
| 2026 | 3 | add_to_cart | 1233401 |
| 2026 | 3 | purchase | 402118 |

Filtering on the partition columns prunes files by path so only March folders are listed and read.

**How it flows — querying an external table**

```mermaid
flowchart LR
  N["New file lands<br/>year=2026/month=03/part-0001.parquet"]:::input --> EV["Event Grid message<br/>BlobCreated"]:::step
  EV --> MD["External table metadata<br/>file path registered"]:::data
  Q["SELECT ... WHERE yr=2026 AND mo=3"]:::input --> PR{"Partition columns<br/>match file path?"}:::logic
  MD --> PR
  PR -->|no| SKIP["Folder skipped<br/>never read"]:::step
  PR -->|yes| RD["Read Parquet files<br/>from ADLS, no micro-partition stats"]:::step
  RD --> RES["Rows returned<br/>VALUE variant and typed columns"]:::output
  EV -.->|notification fails| STALE["Stale metadata<br/>run ALTER EXTERNAL TABLE REFRESH"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Cloud events keep the file list current, and queries use partition columns derived from paths to skip folders. The surviving files are read directly from storage.

Manual metadata refresh:

```sql
ALTER EXTERNAL TABLE shop.raw.ext_events REFRESH;
SELECT * FROM TABLE(INFORMATION_SCHEMA.EXTERNAL_TABLE_FILES(TABLE_NAME => 'SHOP.RAW.EXT_EVENTS')) LIMIT 3;
```

| FILE_NAME | REGISTERED_ON | FILE_SIZE | LAST_MODIFIED |
|---|---|---|---|
| events/year=2026/month=03/part-0001.parquet | 2026-03-02 02:10:00 | 134217728 | 2026-03-02 02:09:12 |

### External table caveats

- Slower than native tables: no micro-partition statistics, no Time Travel, no clustering, and every query reads storage.
- Auto refresh depends on cloud events; failures leave stale metadata, so monitor with `SYSTEM$EXTERNAL_TABLE_PIPE_STATUS`.
- Not updatable (no DML); a **materialized view** over an external table can speed repeated queries.
- Delta Lake files: use `TABLE_FORMAT = DELTA` (preview/limited) or prefer Iceberg tables for new designs.
- For new lakehouse designs, Snowflake recommends **Iceberg tables** over external tables for most scenarios.

```sql
CREATE MATERIALIZED VIEW shop.raw.mv_events_daily AS
SELECT DATE_TRUNC('day', event_ts) AS d, event_type, COUNT(*) AS n
FROM shop.raw.ext_events GROUP BY 1, 2;
```

## Directory tables

A **directory table** is an implicit table on a stage that records file-level metadata: path, size, last modified, ETag, and a URL. It is ideal for unstructured data (images, PDFs, audio) and for incrementally discovering files.

```sql
CREATE OR REPLACE STAGE shop.raw.docs
  URL = 'azure://acmelake.blob.core.windows.net/docs/'
  STORAGE_INTEGRATION = azure_int
  DIRECTORY = (ENABLE = TRUE AUTO_REFRESH = TRUE NOTIFICATION_INTEGRATION = 'AZURE_PIPE_INT');

ALTER STAGE shop.raw.docs REFRESH;

SELECT relative_path, size, last_modified, file_url
FROM DIRECTORY(@shop.raw.docs)
WHERE relative_path ILIKE '%.pdf'
ORDER BY last_modified DESC
LIMIT 3;
```

| RELATIVE_PATH | SIZE | LAST_MODIFIED | FILE_URL |
|---|---|---|---|
| contracts/2026/acme-001.pdf | 482110 | 2026-03-04 09:00:00 | https://acct.snowflakecomputing.com/api/files/... |
| contracts/2026/globex-007.pdf | 120045 | 2026-03-03 14:22:10 | https://acct.snowflakecomputing.com/api/files/... |

Combine with streams to process only new files:

```sql
CREATE OR REPLACE STREAM shop.raw.docs_stream ON STAGE shop.raw.docs;

SELECT relative_path FROM shop.raw.docs_stream WHERE METADATA$ACTION = 'INSERT';
```

Generate access URLs for apps:

```sql
SELECT GET_PRESIGNED_URL(@shop.raw.docs, 'contracts/2026/acme-001.pdf', 3600) AS url;   -- valid one hour
SELECT BUILD_SCOPED_FILE_URL(@shop.raw.docs, 'contracts/2026/acme-001.pdf');            -- role-scoped
```

Pair directory tables with Cortex document functions or Python UDFs reading staged files (`SnowflakeFile`) to extract text or classify documents.

## Apache Iceberg tables

Iceberg is an open table format layered over Parquet files: it stores snapshots, schema, partition specs and manifest metadata so many engines (Spark, Trino, Flink, Snowflake) can read and write one table consistently. Snowflake **Iceberg tables** keep data in **your** cloud storage, referenced by an *external volume*, while Snowflake provides the query engine.

```mermaid
flowchart TD
    SF["Snowflake engine"] --> CAT["Catalog"]
    SPARK["Spark or Trino"] --> CAT
    CAT --> META["Iceberg metadata JSON and manifests"]
    META --> PQ["Parquet data files in ADLS"]
```

### External volume (Azure)

```sql
CREATE EXTERNAL VOLUME adls_vol
  STORAGE_LOCATIONS = (
    (
      NAME = 'adls-west-eu'
      STORAGE_PROVIDER = 'AZURE'
      STORAGE_BASE_URL = 'azure://acmelake.blob.core.windows.net/iceberg/'
      AZURE_TENANT_ID = '11111111-2222-3333-4444-555555555555'
    )
  );

DESC EXTERNAL VOLUME adls_vol;     -- consent URL and service principal; grant Blob Data Contributor
```

### Catalog options

| Catalog | Who manages metadata | Snowflake can | Typical use |
|---|---|---|---|
| **Snowflake-managed** (`CATALOG = 'SNOWFLAKE'`) | Snowflake | Read and write; other engines read via Snowflake's Iceberg REST endpoint or exported metadata | Best performance and features; share data with Spark and others |
| **External: AWS Glue** (catalog integration) | Glue | Read; write support depends on feature level | AWS-centered lakes |
| **External: Iceberg REST / Polaris / Snowflake Open Catalog** | REST catalog | Read, and write for supported REST catalogs | Multi-engine lakehouse with one catalog |
| **Object store (metadata files)** | Files in storage | Read from a specific metadata.json; manual refresh | Simple read-only integration |
| **Catalog-linked database** | Syncs namespaces and tables from a REST catalog automatically | Auto-discovers tables | Large lake with many tables |

### Snowflake-managed Iceberg table

```sql
CREATE OR REPLACE ICEBERG TABLE shop.core.orders_ice (
    order_id    NUMBER,
    customer_id NUMBER,
    order_date  DATE,
    amount      NUMBER(12,2)
)
CATALOG         = 'SNOWFLAKE'
EXTERNAL_VOLUME = 'adls_vol'
BASE_LOCATION   = 'orders_ice/'
CLUSTER BY (order_date);

INSERT INTO shop.core.orders_ice
SELECT order_id, customer_id, order_date, amount FROM shop.core.orders;

SELECT SYSTEM$GET_ICEBERG_TABLE_INFORMATION('shop.core.orders_ice');
```

```json
{"metadataLocation":"azure://acmelake.blob.core.windows.net/iceberg/orders_ice/metadata/00002-a1b2c3.metadata.json","status":"success"}
```

Spark can now point at that metadata (or the REST endpoint) and read the same snapshot. Snowflake supports DML, Time Travel (via Iceberg snapshots), and many table features on managed Iceberg tables, with retention governed by Iceberg snapshot settings.

### Externally managed Iceberg table (read from Glue)

```sql
CREATE CATALOG INTEGRATION glue_cat
  CATALOG_SOURCE = GLUE
  CATALOG_NAMESPACE = 'lake_db'
  TABLE_FORMAT = ICEBERG
  GLUE_AWS_ROLE_ARN = 'arn:aws:iam::123456789012:role/snowflake-glue'
  GLUE_CATALOG_ID = '123456789012'
  GLUE_REGION = 'eu-west-1'
  ENABLED = TRUE;

CREATE ICEBERG TABLE shop.raw.events_glue
  EXTERNAL_VOLUME = 's3_vol'
  CATALOG = 'glue_cat'
  CATALOG_TABLE_NAME = 'events'
  AUTO_REFRESH = TRUE;
```

Snowflake reads the latest snapshot the external catalog points to; `ALTER ICEBERG TABLE ... REFRESH` pulls new metadata, or enable auto refresh.

### Convert an existing table

```sql
ALTER ICEBERG TABLE shop.raw.events_objstore CONVERT TO MANAGED
  BASE_LOCATION = 'events_managed/';
```

### Iceberg considerations

- Data files are Parquet you own; Fail-safe does not apply, and storage is billed by your cloud provider.
- Performance is close to native tables for Snowflake-managed Iceberg, and somewhat lower than native for externally managed ones.
- Features like search optimization and clustering are available on managed Iceberg; check current support matrices for dynamic tables, streams and replication.
- Apply compaction and snapshot expiration (Snowflake handles it for managed tables).

## Data lake patterns

### Pattern 1: Landing, raw, curated (medallion)

```mermaid
flowchart LR
    SRC["Sources"] --> LAND["Landing files in ADLS"]
    LAND -->|"Snowpipe"| BRZ["Bronze raw tables"]
    BRZ -->|"Dynamic tables"| SLV["Silver cleaned tables"]
    SLV -->|"Dynamic tables"| GLD["Gold marts"]
    GLD --> BI["BI and sharing"]
```

- Keep immutable source files in the landing zone for replay.
- Bronze tables are transient or permanent copies, mostly VARIANT or all-STRING columns.
- Silver applies typing, dedupe and conformance.
- Gold is business-facing, secured with masking and row access policies.

### Pattern 2: Query in place, then ingest

Start with an external table or an Iceberg table for exploration. When a dataset becomes hot (frequent joins, strict SLAs), copy into native tables, which provide full micro-partition pruning and clustering.

```sql
CREATE OR REPLACE TABLE shop.core.events AS
SELECT VALUE:event_id::NUMBER AS event_id, VALUE:event_type::STRING AS event_type,
       VALUE:event_ts::TIMESTAMP_NTZ AS event_ts
FROM shop.raw.ext_events WHERE yr = 2026;
```

### Pattern 3: Open lakehouse with Iceberg

Write core tables as Snowflake-managed Iceberg and let Spark or Trino read them directly from your storage; avoids copies and vendor lock-in while retaining Snowflake's governance for consumers within Snowflake.

### Pattern 4: Export for downstream consumers

Use `COPY INTO @stage` with `PARTITION BY` and Parquet to give partner systems a daily drop, or use **secure data sharing** (no copy at all) when the consumer also has Snowflake.

### Choosing among the options

**How it flows — picking a table type**

```mermaid
flowchart TD
  N["Need to query data<br/>in Snowflake"]:::input --> H{"Hot data, strict SLAs,<br/>frequent joins?"}:::logic
  H -->|yes| NAT["Native table<br/>full pruning, clustering, Time Travel"]:::data
  H -->|no| O{"Must other engines<br/>read and write it?"}:::logic
  O -->|yes| IC["Iceberg table<br/>Parquet plus metadata in your storage"]:::step
  O -->|no| E{"Light, ad hoc<br/>exploration of files?"}:::logic
  E -->|yes| EXT["External table<br/>or SELECT from @stage"]:::step
  E -->|no| DIR["Directory table<br/>for file catalog and unstructured data"]:::step
  IC -.->|promote when it gets hot| NAT
  EXT -.->|promote when it gets hot| NAT
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
```
Start from how hot the data is and who else needs it. Hot data belongs in native tables, open sharing points to Iceberg, and light exploration suits external tables.

| Need | Choose |
|---|---|
| Fastest queries, full features | Native table |
| Open format shared with other engines, Snowflake writes | Managed Iceberg table |
| Read an existing Glue/REST-catalog lake | Externally managed Iceberg or catalog-linked database |
| Ad hoc queries on raw files | External table or `SELECT $1 FROM @stage` |
| Catalog of files, unstructured data | Directory table |
| Send data to non-Snowflake systems | `COPY INTO @stage` or a share/reader account |

## Common mistakes

- Unloading to a single huge file with `SINGLE = TRUE` and waiting hours.
- Not partitioning exported Parquet, forcing downstream engines to scan everything.
- Using external tables for dashboards that run hundreds of queries a day.
- Forgetting Blob Data Contributor rights on the Iceberg external volume.
- Treating Iceberg tables as free of cost: storage and egress are billed by the cloud provider, plus Snowflake compute.
- Dropping an externally managed Iceberg table and expecting data files to disappear (they do not).

## Key points
- `COPY INTO @stage FROM (query)` unloads CSV, JSON or Parquet and writes parallel multiple files unless `SINGLE = TRUE`.
- `PARTITION BY` with Parquet creates Hive-style folders readable by other engines.
- Unloading to Azure needs write permission (Blob Data Contributor) on the storage integration principal.
- External tables expose files via a VARIANT `VALUE` column, with partition columns derived from file paths; they are read-only and slower than native tables.
- Directory tables list stage files with metadata and pair with streams to detect new files.
- Iceberg tables store Parquet plus Iceberg metadata in your storage via an external volume, with Snowflake-managed or external catalogs.
- Choose native tables for hot data, Iceberg for open interoperability, external tables for light exploration.
- Landing, bronze, silver and gold layers with replayable raw files are the common lake design.

## Quiz
Q: What does COPY INTO @stage FROM (SELECT ...) produce by default?
- [ ] A single file
- [x] Multiple files written in parallel
- [ ] A table
- [ ] A materialized view
Why: Each thread writes its own file; use SINGLE = TRUE to force one file at the cost of parallelism.

Q: Which clause creates Hive-style folders when unloading Parquet?
- [ ] CLUSTER BY
- [ ] SPLIT BY
- [x] PARTITION BY
- [ ] GROUP BY
Why: PARTITION BY (expression) in COPY INTO <location> sets the folder path per row.

Q: How are rows exposed in an external table over Parquet files?
- [ ] As typed columns automatically
- [ ] Only through GET
- [x] In a VARIANT column named VALUE, plus any virtual columns you define from it
- [ ] As a directory listing
Why: External tables always include VALUE, and you declare typed columns as expressions over it.

Q: Which feature lists staged files with size and last-modified metadata?
- [ ] External table
- [x] Directory table
- [ ] Materialized view
- [ ] Resource monitor
Why: Enabling DIRECTORY on a stage lets you query file metadata with DIRECTORY(@stage).

Q: What is the role of an external volume for Iceberg tables?
- [ ] It stores query results
- [x] It identifies and grants access to the cloud storage location holding the table's data and metadata
- [ ] It replaces the catalog
- [ ] It schedules compaction
Why: The external volume defines storage locations and credentials via the cloud identity for Iceberg files.

Q: When is a native table preferable to an external table?
- [ ] When data must stay as files only
- [ ] When the data is queried once a year
- [x] When you need fast, frequently run queries with partition pruning, clustering and Time Travel
- [ ] When writing from Spark
Why: Native tables have micro-partition statistics and richer features, while external tables read files without them.
