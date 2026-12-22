<!-- part: Data in and out -->
# Loading Data

> Get files into Snowflake reliably with stages, file formats, COPY INTO, Snowpipe auto-ingest and Snowpipe Streaming, and learn how to validate, monitor and size loads.

## Loading options at a glance

```mermaid
flowchart LR
    SRC["Files in cloud storage"] --> ST["Stage"]
    LOCAL["Local files"] -->|"PUT"| ST
    ST -->|"COPY INTO (batch)"| TBL["Table"]
    ST -->|"Snowpipe (auto-ingest)"| TBL
    APP["Apps and Kafka"] -->|"Snowpipe Streaming"| TBL
```

| Method | Latency | Compute | Best for |
|---|---|---|---|
| `COPY INTO` | Minutes (scheduled/batch) | Your warehouse | Large periodic loads, backfills |
| Snowpipe | About a minute | Serverless, per-file overhead plus compute | Files that arrive continuously |
| Snowpipe Streaming | Seconds | Serverless | Row-level events from apps, Kafka |
| INSERT / bulk connector | Varies | Warehouse | Small volumes; avoid for large data |
| Dynamic tables / streams and tasks | Minutes | Warehouse | Post-load transformation |

## Stages

A **stage** is a named location holding files. The `@` prefix refers to it.

| Stage kind | Reference | Created by | Notes |
|---|---|---|---|
| User stage | `@~` | Automatic per user | Private to the user; cannot be altered or have file format set |
| Table stage | `@%orders` | Automatic per table | Only for that table; no separate grants |
| Named internal stage | `@db.schema.my_stage` | `CREATE STAGE` | Snowflake-managed storage; shareable by privilege |
| Named external stage | `@db.schema.lake` | `CREATE STAGE URL=...` | Your S3, Azure Blob/ADLS, GCS |

### Internal stages and PUT/GET

```sql
CREATE OR REPLACE STAGE shop.raw.landing
  FILE_FORMAT = (TYPE = CSV SKIP_HEADER = 1)
  DIRECTORY = (ENABLE = TRUE);
```

```bash
snowsql -c prod -q "PUT file://C:/data/orders_2026-03-*.csv @shop.raw.landing/orders/ AUTO_COMPRESS=TRUE PARALLEL=8"
```

| source | target | source_size | target_size | status |
|---|---|---|---|---|
| orders_2026-03-01.csv | orders_2026-03-01.csv.gz | 48211234 | 9120881 | UPLOADED |
| orders_2026-03-02.csv | orders_2026-03-02.csv.gz | 50100320 | 9411002 | UPLOADED |

```sql
LIST @shop.raw.landing/orders/;
```

| name | size | md5 | last_modified |
|---|---|---|---|
| landing/orders/orders_2026-03-01.csv.gz | 9120881 | 8f3a... | Sun, 01 Mar 2026 02:10:11 GMT |
| landing/orders/orders_2026-03-02.csv.gz | 9411002 | c01b... | Mon, 02 Mar 2026 02:10:15 GMT |

```sql
REMOVE @shop.raw.landing/orders/ PATTERN = '.*2026-02.*';
```

### External stage on Azure Blob / ADLS Gen2 with a storage integration

A **storage integration** is an account-level object that stores an Azure AD service principal reference, so no keys or SAS tokens appear in SQL.

```sql
USE ROLE ACCOUNTADMIN;

CREATE STORAGE INTEGRATION azure_int
  TYPE = EXTERNAL_STAGE
  STORAGE_PROVIDER = 'AZURE'
  ENABLED = TRUE
  AZURE_TENANT_ID = '11111111-2222-3333-4444-555555555555'
  STORAGE_ALLOWED_LOCATIONS = ('azure://acmelake.blob.core.windows.net/landing/')
  STORAGE_BLOCKED_LOCATIONS = ('azure://acmelake.blob.core.windows.net/landing/secret/');

DESC STORAGE INTEGRATION azure_int;
```

| property | property_type | property_value |
|---|---|---|
| ENABLED | Boolean | true |
| AZURE_CONSENT_URL | String | https://login.microsoftonline.com/1111.../oauth2/authorize?client_id=... |
| AZURE_MULTI_TENANT_APP_NAME | String | abcd1234_1700000000000 |

Steps outside SQL:

1. Open `AZURE_CONSENT_URL` as a tenant admin and accept.
2. In the storage account, assign the app named in `AZURE_MULTI_TENANT_APP_NAME` the role **Storage Blob Data Reader** (to load) or **Storage Blob Data Contributor** (to unload).
3. If the storage firewall is on, allow Snowflake's VNet subnets (listed by `SYSTEM$GET_SNOWFLAKE_PLATFORM_INFO()`).

```sql
GRANT USAGE ON INTEGRATION azure_int TO ROLE loader;

USE ROLE loader;
CREATE OR REPLACE STAGE shop.raw.az_landing
  URL = 'azure://acmelake.blob.core.windows.net/landing/orders/'
  STORAGE_INTEGRATION = azure_int
  FILE_FORMAT = (FORMAT_NAME = 'shop.raw.ff_csv');

LIST @shop.raw.az_landing;
```

The URL scheme for ADLS Gen2 is also `azure://account.blob.core.windows.net/container/path` (the blob endpoint is used with hierarchical namespace too).

**How it flows — storage integration access**

```mermaid
flowchart LR
  A["ACCOUNTADMIN<br/>CREATE STORAGE INTEGRATION"]:::input --> B["Snowflake creates<br/>multi-tenant app identity"]:::step
  B --> C["Tenant admin consents<br/>via AZURE_CONSENT_URL"]:::step
  C --> D["Azure RBAC role<br/>Blob Data Reader or Contributor"]:::logic
  D --> E["Stage uses integration<br/>no keys or SAS in SQL"]:::data
  E --> F["COPY INTO reads files<br/>from allowed locations only"]:::output
  E -.->|path in BLOCKED_LOCATIONS or missing role| G["Authorization error"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Snowflake gets an identity in your Azure tenant, an admin consents and grants it a storage role, and stages then borrow that identity instead of embedding secrets.

## File formats

```sql
CREATE OR REPLACE FILE FORMAT shop.raw.ff_csv
  TYPE = CSV
  FIELD_DELIMITER = ','
  SKIP_HEADER = 1
  FIELD_OPTIONALLY_ENCLOSED_BY = '"'
  NULL_IF = ('', 'NULL', '\\N')
  EMPTY_FIELD_AS_NULL = TRUE
  DATE_FORMAT = 'YYYY-MM-DD'
  TIMESTAMP_FORMAT = 'YYYY-MM-DD HH24:MI:SS'
  ENCODING = 'UTF8'
  ERROR_ON_COLUMN_COUNT_MISMATCH = TRUE;

CREATE OR REPLACE FILE FORMAT shop.raw.ff_json
  TYPE = JSON STRIP_OUTER_ARRAY = TRUE ALLOW_DUPLICATE = FALSE;

CREATE OR REPLACE FILE FORMAT shop.raw.ff_parquet TYPE = PARQUET USE_LOGICAL_TYPE = TRUE;
```

| Option | Applies to | Purpose |
|---|---|---|
| `SKIP_HEADER` | CSV | Skip N header lines |
| `FIELD_OPTIONALLY_ENCLOSED_BY` | CSV | Handle quoted fields |
| `NULL_IF` | CSV, JSON, Parquet | Strings treated as NULL |
| `ERROR_ON_COLUMN_COUNT_MISMATCH` | CSV | Fail rows whose field count differs |
| `PARSE_HEADER` | CSV | Use header for names (with `MATCH_BY_COLUMN_NAME`, `INFER_SCHEMA`) |
| `STRIP_OUTER_ARRAY` | JSON | Split a top-level array into rows |
| `COMPRESSION` | all | `AUTO`, `GZIP`, `ZSTD`, `BROTLI`, `NONE` ... |
| `BINARY_AS_TEXT` | Parquet | Interpret binary as string |

Create the target table:

```sql
CREATE OR REPLACE TABLE shop.raw.orders_raw (
    order_id NUMBER, customer_id NUMBER, order_date DATE, status STRING, amount NUMBER(10,2)
);
```

## COPY INTO a table

### Basic load

```sql
COPY INTO shop.raw.orders_raw
FROM @shop.raw.landing/orders/
FILE_FORMAT = (FORMAT_NAME = 'shop.raw.ff_csv')
PATTERN = '.*orders_2026-03-.*[.]csv[.]gz';
```

| file | status | rows_parsed | rows_loaded | error_limit | errors_seen | first_error |
|---|---|---|---|---|---|---|
| landing/orders/orders_2026-03-01.csv.gz | LOADED | 500000 | 500000 | 1 | 0 | NULL |
| landing/orders/orders_2026-03-02.csv.gz | LOADED | 510002 | 510002 | 1 | 0 | NULL |

Under the hood, each file is split among warehouse threads; an XS warehouse has 8 parallel load threads per node, so 8 files load concurrently.

**Load metadata**: Snowflake remembers which files it has loaded into each table for **64 days**. Re-running the same COPY skips files already loaded ("Copy executed with 0 files processed"). Use `FORCE = TRUE` to reload (risking duplicates). If a file's last-modified date is older than 64 days and no load history exists, it will not be loaded unless you set `LOAD_UNCERTAIN_FILES = TRUE` (or `FORCE`).

**How it flows — what COPY INTO does per file**

```mermaid
flowchart TD
  C["COPY INTO orders_raw<br/>FROM @landing/orders/"]:::input --> L["List files<br/>apply PATTERN filter"]:::step
  L --> H{"Already in load<br/>metadata, 64 days?"}:::logic
  H -->|yes, no FORCE| SK["Skip file<br/>0 files processed"]:::step
  H -->|no| P["Parse in parallel<br/>one file per thread"]:::step
  P --> E{"Row errors?"}:::logic
  E -->|no| OK["Commit rows<br/>status LOADED"]:::data
  E -->|yes| O{"ON_ERROR<br/>setting"}:::logic
  O -->|CONTINUE| PART["Skip bad rows<br/>load the rest"]:::data
  O -->|SKIP_FILE| SF["Whole file rejected<br/>LOAD_FAILED"]:::warn
  O -->|ABORT_STATEMENT| AB["Nothing committed<br/>statement fails"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
COPY first drops files it has already loaded, then parses the rest in parallel. Errors are handled according to `ON_ERROR`, from loading good rows to aborting everything.

### ON_ERROR options

| Value | Behavior |
|---|---|
| `ABORT_STATEMENT` (default for COPY) | Stop at first error; nothing from the statement is committed |
| `CONTINUE` | Skip bad rows, load the rest |
| `SKIP_FILE` | Skip an entire file with any error |
| `SKIP_FILE_<n>` / `SKIP_FILE_<n>%` | Skip file when errors reach a count or percentage |

```sql
COPY INTO shop.raw.orders_raw
FROM @shop.raw.landing/orders/
FILE_FORMAT = (FORMAT_NAME = 'shop.raw.ff_csv')
ON_ERROR = 'SKIP_FILE_3'
SIZE_LIMIT = 5000000000
PURGE = FALSE;
```

| file | status | rows_parsed | rows_loaded | error_limit | errors_seen | first_error |
|---|---|---|---|---|---|---|
| orders_2026-03-03.csv.gz | LOAD_FAILED | 500000 | 0 | 3 | 7 | Numeric value 'N/A' is not recognized |
| orders_2026-03-04.csv.gz | LOADED | 495120 | 495120 | 3 | 0 | NULL |

Other useful options: `PURGE = TRUE` (delete files after success), `TRUNCATECOLUMNS`, `ENFORCE_LENGTH`, `FORCE`, `MATCH_BY_COLUMN_NAME`, `RETURN_FAILED_ONLY`, `FILES = ('a.csv','b.csv')`.

### Transforming during load

```sql
COPY INTO shop.raw.orders_raw (order_id, customer_id, order_date, status, amount)
FROM (
  SELECT $1, $2, TRY_TO_DATE($3, 'DD/MM/YYYY'), UPPER($4), $5::NUMBER(10,2)
  FROM @shop.raw.landing/orders/
)
FILE_FORMAT = (TYPE = CSV SKIP_HEADER = 1)
ON_ERROR = CONTINUE;
```

COPY transformations allow column reordering, casting, simple functions and `METADATA$FILENAME`. They do not support joins, `FLATTEN` of arbitrary subqueries on the table side, `WHERE` (except via limited cases), or aggregates. Heavy logic belongs after landing.

```sql
COPY INTO shop.raw.orders_raw_audit (order_id, src_file, src_row, loaded_at)
FROM (SELECT $1, METADATA$FILENAME, METADATA$FILE_ROW_NUMBER, CURRENT_TIMESTAMP() FROM @shop.raw.landing/orders/)
FILE_FORMAT = (FORMAT_NAME = 'shop.raw.ff_csv');
```

## Validating before and after loading

### VALIDATION_MODE: dry run

```sql
COPY INTO shop.raw.orders_raw
FROM @shop.raw.landing/orders/
FILE_FORMAT = (FORMAT_NAME = 'shop.raw.ff_csv')
VALIDATION_MODE = RETURN_ERRORS;
```

| ERROR | FILE | LINE | CHARACTER | CATEGORY | CODE | SQL_STATE | COLUMN_NAME | ROW_NUMBER |
|---|---|---|---|---|---|---|---|---|
| Numeric value 'N/A' is not recognized | orders_2026-03-03.csv.gz | 4102 | 31 | conversion | 100038 | 22018 | "ORDERS_RAW"["AMOUNT":5] | 4101 |

Other values: `RETURN_<n>_ROWS` (preview parse of n rows), `RETURN_ALL_ERRORS` (including errors from files partially loaded earlier). `VALIDATION_MODE` loads nothing and cannot be combined with a transforming `SELECT`.

### VALIDATE: inspect errors of a past load

```sql
SELECT * FROM TABLE(VALIDATE(shop.raw.orders_raw, JOB_ID => '_last'));
```

Use this after `ON_ERROR = CONTINUE` to save rejected rows into a table:

```sql
CREATE TABLE shop.raw.orders_rejects AS
SELECT * FROM TABLE(VALIDATE(shop.raw.orders_raw, JOB_ID => '_last'));
```

### Load history

```sql
-- per table, last 14 days (INFORMATION_SCHEMA)
SELECT file_name, last_load_time, status, row_count, row_parsed, first_error_message
FROM TABLE(shop.INFORMATION_SCHEMA.COPY_HISTORY(
       TABLE_NAME => 'ORDERS_RAW',
       START_TIME => DATEADD(hour, -24, CURRENT_TIMESTAMP())))
ORDER BY last_load_time DESC;

-- account-wide, 365 days, ~2h latency
SELECT table_name, COUNT(*) files, SUM(row_count) rows, SUM(error_count) errors
FROM snowflake.account_usage.copy_history
WHERE last_load_time > DATEADD(day, -7, CURRENT_TIMESTAMP())
GROUP BY table_name;
```

| FILE_NAME | LAST_LOAD_TIME | STATUS | ROW_COUNT | ROW_PARSED | FIRST_ERROR_MESSAGE |
|---|---|---|---|---|---|
| orders_2026-03-04.csv.gz | 2026-03-05 02:14:50 | Loaded | 495120 | 495120 | NULL |
| orders_2026-03-03.csv.gz | 2026-03-05 02:14:49 | Load failed | 0 | 500000 | Numeric value 'N/A' is not recognized |

## File sizing best practices

- Target **100-250 MB compressed** per file (rule of thumb from Snowflake docs). Tiny files (KBs) waste per-file overhead; giant files (many GB) limit parallelism.
- Provide at least as many files as warehouse threads (a Large warehouse has 8 nodes x 8 threads = 64 file-load slots).
- Split big extracts at the source, and compress (gzip, zstd).
- Use partitioned paths (`/orders/2026/03/01/`) so `PATTERN` or path prefixes limit file listing; listing millions of files is slow.
- Do not scale the warehouse up to speed a single-file load; it will not help. Scale with more files.
- Parquet loads benefit from `MATCH_BY_COLUMN_NAME` and row groups of 128-256 MB.

## Snowpipe: continuous ingestion

A **pipe** wraps a `COPY INTO` statement and runs it on Snowflake-managed serverless compute when new files arrive. It maintains its own 14-day load metadata.

```mermaid
sequenceDiagram
    participant P as Producer
    participant B as Blob container
    participant E as Event Grid
    participant Q as Storage queue
    participant S as Snowpipe
    participant T as Table
    P->>B: Write file
    B->>E: BlobCreated event
    E->>Q: Route message
    S->>Q: Poll for notifications
    S->>B: Read new file
    S->>T: COPY INTO via serverless compute
```

### Auto-ingest on Azure with Event Grid

Setup:

1. Create a **storage queue** in the storage account (for example `snowpipe-queue`).
2. Create an **Event Grid subscription** on the storage account, event type `Microsoft.Storage.BlobCreated`, endpoint type *Storage Queue*, filtered by subject prefix `/blobServices/default/containers/landing/blobs/orders/`.
3. Create a **notification integration** pointing to the queue:

```sql
USE ROLE ACCOUNTADMIN;

CREATE NOTIFICATION INTEGRATION azure_pipe_int
  ENABLED = TRUE
  TYPE = QUEUE
  NOTIFICATION_PROVIDER = AZURE_STORAGE_QUEUE
  AZURE_STORAGE_QUEUE_PRIMARY_URI = 'https://acmelake.queue.core.windows.net/snowpipe-queue'
  AZURE_TENANT_ID = '11111111-2222-3333-4444-555555555555';

DESC NOTIFICATION INTEGRATION azure_pipe_int;   -- consent URL + app name
```

Grant the app the **Storage Queue Data Contributor** role on the queue after consenting. Then create the pipe:

```sql
USE ROLE loader;

CREATE OR REPLACE PIPE shop.raw.orders_pipe
  AUTO_INGEST = TRUE
  INTEGRATION = 'AZURE_PIPE_INT'
AS
COPY INTO shop.raw.orders_raw
FROM @shop.raw.az_landing
FILE_FORMAT = (FORMAT_NAME = 'shop.raw.ff_csv')
ON_ERROR = SKIP_FILE;

SHOW PIPES;
SELECT SYSTEM$PIPE_STATUS('shop.raw.orders_pipe');
```

```json
{
  "executionState": "RUNNING",
  "pendingFileCount": 0,
  "lastIngestedTimestamp": "2026-03-05T02:20:11.532Z",
  "lastForwardedFilePath": "landing/orders/orders_2026-03-05_0001.csv.gz",
  "notificationChannelName": "https://acmelake.queue.core.windows.net/snowpipe-queue"
}
```

Backfill files that arrived before the pipe existed:

```sql
ALTER PIPE shop.raw.orders_pipe REFRESH;     -- queues files from the last 7 days
```

Pipe operations:

```sql
ALTER PIPE shop.raw.orders_pipe SET PIPE_EXECUTION_PAUSED = TRUE;

SELECT * FROM TABLE(shop.INFORMATION_SCHEMA.PIPE_USAGE_HISTORY(
    DATE_RANGE_START => DATEADD(day,-1,CURRENT_DATE()), PIPE_NAME => 'SHOP.RAW.ORDERS_PIPE'));

SELECT * FROM TABLE(shop.INFORMATION_SCHEMA.COPY_HISTORY(
    TABLE_NAME=>'ORDERS_RAW', START_TIME=>DATEADD(hour,-2,CURRENT_TIMESTAMP())))
WHERE status <> 'Loaded';
```

Facts to remember:

- Snowpipe loads each file at most once (14-day metadata), but cannot dedupe across file names; make producers idempotent.
- Typical latency is around one minute; it is not guaranteed order-preserving.
- Cost is per-second serverless compute plus a small per-file overhead (`0.06` credits per 1,000 files at the time of writing); thousands of tiny files are expensive, so aim for roughly 100-250 MB files, or at least files arriving about once a minute.
- Snowpipe ignores the `PURGE` and `FORCE` semantic nuances of batch COPY, and `VALIDATION_MODE` is unsupported.
- Alternatively use **REST API** triggering with `insertFiles` (no cloud events needed).

## Snowpipe Streaming

Snowpipe Streaming writes **rows**, not files, directly into tables using a client SDK (Java, and a high-performance architecture with Rust-based core; Kafka connector support). There is no stage; data becomes queryable in seconds and compute is serverless.

```mermaid
flowchart LR
    APP["Application or Kafka connector"] -->|"insertRows via SDK"| CH["Channel"]
    CH --> BLD["Snowflake ingest service"]
    BLD --> TBL["Target table"]
```

Core concepts:

| Concept | Meaning |
|---|---|
| Channel | A logical, ordered connection to one table; offsets tracked per channel |
| Offset token | Your own watermark (for example Kafka offset) stored with the channel for exactly-once recovery |
| PIPE (in the newer architecture) | A pipe object defines how rows are mapped and transformed into the table |

```sql
-- newer architecture: define a pipe for streaming ingest
CREATE OR REPLACE PIPE shop.raw.events_stream_pipe
AS COPY INTO shop.raw.events_raw (payload, loaded)
   FROM (SELECT $1, CURRENT_TIMESTAMP() FROM TABLE(DATA_SOURCE(TYPE => 'STREAMING')));
```

```java
// Classic SDK sketch
StreamingIngestChannel channel = client.openChannel(request);
Map<String, Object> row = Map.of("ORDER_ID", 42, "STATUS", "SHIPPED");
InsertValidationResponse r = channel.insertRow(row, "offset-42");
String lastCommitted = channel.getLatestCommittedOffsetToken();
```

Use it when you need seconds-level freshness, high-volume IoT or clickstream, or Kafka with the Snowflake connector in streaming mode (`snowflake.ingestion.method = SNOWPIPE_STREAMING`). Do not use it for sporadic large files; Snowpipe or COPY is simpler.

## Loading from Kafka and connectors

The Snowflake Kafka connector can use either Snowpipe (files) or Snowpipe Streaming (rows). Messages land in a table with `RECORD_METADATA` and `RECORD_CONTENT` VARIANT columns; then a stream and task, or a dynamic table, shape them.

## A complete batch pattern

**How it flows — batch load pipeline**

```mermaid
flowchart LR
  F["Files in landing<br/>az_landing stage"]:::input --> S["COPY INTO orders_stg<br/>transient staging table"]:::step
  S --> V{"Validate<br/>NULL keys, amount below 0?"}:::logic
  V -->|bad rows found| R["Stop and alert<br/>inspect with VALIDATE()"]:::warn
  V -->|clean| D["Dedupe source<br/>QUALIFY ROW_NUMBER() = 1"]:::logic
  D --> M["MERGE into core.orders<br/>update or insert"]:::step
  M --> T["Target table<br/>idempotent upsert"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Data lands in a disposable staging table, is checked and deduplicated, and only then merged into the target. Bad data stops the flow before it reaches core tables.

```sql
-- 1. land to a transient staging table
CREATE OR REPLACE TRANSIENT TABLE shop.raw.orders_stg LIKE shop.raw.orders_raw;

COPY INTO shop.raw.orders_stg
FROM @shop.raw.az_landing
FILE_FORMAT = (FORMAT_NAME = 'shop.raw.ff_csv')
ON_ERROR = ABORT_STATEMENT
PURGE = FALSE;

-- 2. validate
SELECT COUNT(*) AS bad FROM shop.raw.orders_stg WHERE order_id IS NULL OR amount < 0;

-- 3. merge into target
MERGE INTO shop.core.orders t
USING (SELECT * FROM shop.raw.orders_stg
       QUALIFY ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY order_date DESC) = 1) s
  ON t.order_id = s.order_id
WHEN MATCHED THEN UPDATE SET t.status = s.status, t.amount = s.amount
WHEN NOT MATCHED THEN INSERT VALUES (s.order_id, s.customer_id, s.order_date, s.status, s.amount);
```

## Common mistakes

- Expecting a repeated COPY to reload files; it silently skips already loaded files within 64 days.
- Using `FORCE = TRUE` in a scheduled job and creating duplicates.
- Loading millions of 10 KB files.
- Granting Storage Blob Data Reader only, then trying to unload.
- Forgetting the Event Grid subscription's prefix filter, so the pipe processes unrelated files.
- Using `ON_ERROR = CONTINUE` with no follow-up to examine rejects.

## Key points
- Stages are user (`@~`), table (`@%t`), named internal, or named external; external stages use storage integrations to avoid embedded credentials.
- File formats are reusable objects; CSV options such as `NULL_IF`, `SKIP_HEADER` and quoting cause most load errors.
- COPY INTO tracks loaded files for 64 days per table; `FORCE` bypasses it.
- `ON_ERROR` controls abort, continue or skip-file behavior; `VALIDATION_MODE` and `VALIDATE()` support dry runs and reject review.
- Monitor with `COPY_HISTORY` (table function or ACCOUNT_USAGE view) and `SYSTEM$PIPE_STATUS`.
- Aim for 100-250 MB compressed files and enough files to fill warehouse threads.
- Snowpipe auto-ingest on Azure needs a storage queue, an Event Grid subscription and a notification integration.
- Snowpipe Streaming ingests rows with seconds of latency via channels and offset tokens.

## Quiz
Q: Which stage type is created automatically for every table?
- [ ] User stage
- [x] Table stage
- [ ] Named external stage
- [ ] Directory stage
Why: Each table has an implicit stage referenced as @%table_name.

Q: A COPY INTO that previously loaded a file is run again with default options. What happens?
- [ ] The file is loaded again, creating duplicates
- [ ] An error is raised
- [x] The file is skipped because load metadata shows it was already loaded
- [ ] The table is truncated first
Why: COPY keeps per-table load metadata for 64 days and skips files already loaded unless FORCE = TRUE.

Q: Which ON_ERROR setting skips an entire file when it hits any error?
- [ ] CONTINUE
- [ ] ABORT_STATEMENT
- [x] SKIP_FILE
- [ ] SKIP_ROW
Why: SKIP_FILE discards the whole file with errors, while CONTINUE skips just the bad rows.

Q: What does VALIDATION_MODE = RETURN_ERRORS do?
- [ ] Loads good rows and returns the bad ones
- [x] Parses the files and returns errors without loading any data
- [ ] Deletes erroneous files
- [ ] Enables ON_ERROR = CONTINUE
Why: Validation mode is a dry run that reports problems while leaving the table untouched.

Q: What triggers Snowpipe auto-ingest for files in Azure Blob storage?
- [ ] A warehouse cron
- [ ] Polling LIST every second
- [x] BlobCreated events routed by Event Grid to a storage queue
- [ ] A COPY command from the client
Why: Event Grid pushes BlobCreated messages to a storage queue that Snowpipe reads through a notification integration.

Q: Why is a single 50 GB CSV file a poor load pattern?
- [ ] COPY cannot load files over 1 GB
- [ ] It requires Enterprise edition
- [x] A single file limits parallelism, so a bigger warehouse will not speed it up
- [ ] Compression is disabled
Why: Load parallelism is per file; split into roughly 100-250 MB compressed files to use all threads.
