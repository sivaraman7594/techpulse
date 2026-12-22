<!-- part: Architecture -->
# Integrations: Connectors, dbt, ADF, Power BI and APIs
> Snowflake plugs into the surrounding stack through drivers, Spark and Kafka connectors, transformation tools like dbt, orchestrators such as Azure Data Factory, BI tools, and a REST SQL API.

## Python connector

```bash
pip install "snowflake-connector-python[pandas]" snowflake-sqlalchemy
```

```python
import os
import snowflake.connector

conn = snowflake.connector.connect(
    account=os.environ["SF_ACCOUNT"],
    user=os.environ["SF_USER"],
    authenticator="SNOWFLAKE_JWT",
    private_key_file=os.environ["SF_KEY_FILE"],
    role="ANALYST", warehouse="ANALYTICS_WH",
    database="SALES", schema="GOLD",
    session_parameters={"QUERY_TAG": "app:orders_api"},
)

with conn.cursor() as cur:
    cur.execute("SELECT status, COUNT(*) AS n FROM orders WHERE order_date >= %s GROUP BY status",
                ("2026-12-01",))
    for status, n in cur:
        print(status, n)
```

```text
SHIPPED 18240
NEW 3011
CANCELLED 402
```

Parameter binding uses `%s` (pyformat) or `?` with `paramstyle='qmark'`; always bind rather than concatenate to avoid SQL injection. Useful cursor features:

| Feature | Code |
|---|---|
| Dict rows | `conn.cursor(snowflake.connector.DictCursor)` |
| Pandas | `cur.fetch_pandas_all()` (Arrow-based, fast) |
| Batches | `cur.fetch_pandas_batches()` for results larger than memory |
| Async | `cur.execute_async(sql)` then `cur.get_results_from_sfqid(qid)` |
| Multiple statements | `conn.execute_string("USE ...; SELECT ...")` |
| Bulk load | `write_pandas(conn, df, "TABLE")` |

```python
from snowflake.connector.pandas_tools import write_pandas
import pandas as pd

df = pd.DataFrame({"SKU": ["A1", "B2"], "QTY": [5, 9]})
ok, nchunks, nrows, _ = write_pandas(conn, df, "STOCK", auto_create_table=True)
print(ok, nrows)       # True 2
```

Avoid `executemany` with thousands of `INSERT` statements for bulk loading; it is slow because each row is bound in a batch statement. Use `write_pandas` or stage plus `COPY INTO`.

### SQLAlchemy

```python
from sqlalchemy import create_engine, text
from snowflake.sqlalchemy import URL
import pandas as pd

engine = create_engine(URL(
    account="myorg-myaccount", user="ana", password=os.environ["SF_PWD"],
    database="SALES", schema="GOLD", warehouse="ANALYTICS_WH", role="ANALYST"))

with engine.connect() as c:
    print(c.execute(text("select current_version()")).scalar())     # 9.x.x
df = pd.read_sql(text("select * from orders limit 5"), engine)
df.to_sql("orders_copy", engine, if_exists="replace", index=False, method=None)
```

For `to_sql` bulk loads use `snowflake.connector.pandas_tools.pd_writer` as the `method=` argument, which stages Parquet and runs `COPY`.

## Spark connector

The Snowflake Connector for Spark reads and writes DataFrames. Reads push down projections and filters as SQL; writes stage data in cloud storage then `COPY`.

```python
sf_options = {
  "sfURL": "myorg-myaccount.snowflakecomputing.com",
  "sfUser": "svc_spark",
  "pem_private_key": open("/secure/key.p8.b64").read(),
  "sfDatabase": "SALES", "sfSchema": "GOLD", "sfWarehouse": "SPARK_WH", "sfRole": "ETL",
}

orders = (spark.read.format("snowflake")
          .options(**sf_options)
          .option("dbtable", "ORDERS")                 # or .option("query", "select ...")
          .load())

enriched = orders.where("ORDER_DATE >= '2026-12-01'").groupBy("STATUS").count()

(enriched.write.format("snowflake")
         .options(**sf_options)
         .option("dbtable", "ORDER_STATUS_COUNTS")
         .mode("overwrite").save())
```

Use query pushdown (enabled by default) so Snowflake does the heavy work. If Spark mostly reads whole tables to filter them locally, move the logic to Snowflake or Snowpark.

## Kafka connector and Snowpipe Streaming

The Snowflake Connector for Kafka (a Kafka Connect sink) loads topics into tables, using Snowpipe or the lower-latency **Snowpipe Streaming** ingestion. Each row lands with two VARIANT columns.

```json
{
  "name": "orders-sink",
  "config": {
    "connector.class": "com.snowflake.kafka.connector.SnowflakeSinkConnector",
    "topics": "orders",
    "snowflake.topic2table.map": "orders:RAW_ORDERS",
    "snowflake.url.name": "myorg-myaccount.snowflakecomputing.com:443",
    "snowflake.user.name": "svc_kafka",
    "snowflake.private.key": "${file:/secrets/kafka.properties:key}",
    "snowflake.database.name": "SALES",
    "snowflake.schema.name": "RAW",
    "snowflake.role.name": "KAFKA_LOADER",
    "snowflake.ingestion.method": "SNOWPIPE_STREAMING",
    "key.converter": "org.apache.kafka.connect.storage.StringConverter",
    "value.converter": "com.snowflake.kafka.connector.records.SnowflakeJsonConverter",
    "buffer.flush.time": "10",
    "buffer.count.records": "10000"
  }
}
```

```sql
SELECT record_metadata:topic::STRING AS topic,
       record_metadata:partition::INT AS part,
       record_metadata:offset::INT   AS off,
       record_content:order_id::INT  AS order_id,
       record_content:amount::NUMBER(12,2) AS amount
FROM raw.raw_orders ORDER BY off DESC LIMIT 2;
```

```text
TOPIC   PART  OFF    ORDER_ID  AMOUNT
orders  2     90211  50871     129.90
orders  0     90210  50870     12.00
```

Streaming ingestion reaches latencies of seconds, billed as serverless compute plus a per-client charge, which is cheaper than Snowpipe's per-file overhead for high volumes of small messages. Downstream, parse with a stream plus task or a dynamic table.

**How it flows — Kafka to Snowflake**

```mermaid
flowchart LR
  TP["Kafka topic<br/>orders"]:::input --> CN["Sink connector<br/>buffers 10 s or 10000 records"]:::step
  CN --> M{"ingestion.method"}:::logic
  M -->|SNOWPIPE_STREAMING| ST["Rows via channel<br/>seconds latency"]:::step
  M -->|SNOWPIPE| FL["Files staged then COPY<br/>about a minute"]:::step
  ST --> RW["RAW_ORDERS<br/>RECORD_METADATA, RECORD_CONTENT"]:::data
  FL --> RW
  RW --> TR["Stream plus task<br/>or dynamic table parses JSON"]:::logic
  TR --> TY["Typed table<br/>order_id, amount"]:::output
  CN -.->|restart| OF["Resume from committed offset<br/>no duplicates"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The connector buffers messages and writes them either as rows or as files. The raw VARIANT table is then shaped into typed columns downstream.

## dbt with Snowflake

dbt transforms data inside the warehouse using SQL SELECT models, with tests, docs, and lineage. `dbt-snowflake` is the adapter.

`profiles.yml`:

```yaml
snowflake_project:
  target: dev
  outputs:
    dev:
      type: snowflake
      account: myorg-myaccount
      user: svc_dbt
      private_key_path: /secure/dbt_key.p8
      role: TRANSFORMER
      database: ANALYTICS_DEV
      warehouse: TRANSFORM_WH
      schema: dbt_{{ env_var('USER') }}
      threads: 8
      query_tag: dbt_dev
    prod:
      type: snowflake
      account: myorg-myaccount
      user: svc_dbt
      private_key_path: /secure/dbt_key.p8
      role: TRANSFORMER
      database: ANALYTICS
      warehouse: TRANSFORM_WH
      schema: marts
      threads: 16
      query_tag: dbt_prod
```

A staging model `models/staging/stg_orders.sql`:

```sql
{{ config(materialized='view') }}

select
    order_id,
    customer_id,
    order_ts::timestamp_ntz as order_ts,
    upper(status)           as status,
    amount::number(12,2)    as amount
from {{ source('raw', 'orders') }}
where order_id is not null
```

An incremental model `models/marts/fct_orders.sql`:

```sql
{{ config(
    materialized='incremental',
    unique_key='order_id',
    incremental_strategy='merge',
    cluster_by=['order_date'],
    on_schema_change='append_new_columns'
) }}

select
    o.order_id,
    o.customer_id,
    o.order_ts::date as order_date,
    o.status,
    o.amount,
    c.country
from {{ ref('stg_orders') }} o
left join {{ ref('dim_customers') }} c using (customer_id)

{% if is_incremental() %}
  where o.order_ts > (select coalesce(max(order_ts), '1900-01-01') from {{ this }})
{% endif %}
```

**How it flows — dbt incremental model run**

```mermaid
flowchart TD
  R["dbt build<br/>--select +fct_orders"]:::input --> E{"Target table<br/>exists?"}:::logic
  E -->|no| FL["CREATE TABLE AS<br/>full select of all history"]:::step
  E -->|yes| IN["Filter new rows<br/>order_ts above max in target"]:::step
  IN --> MG["MERGE on unique_key<br/>order_id"]:::step
  FL --> TB["fct_orders<br/>in Snowflake"]:::data
  MG --> TB
  TB --> TS{"Tests pass?<br/>unique, not_null, relationships"}:::logic
  TS -->|yes| OK["Model published<br/>downstream models run"]:::output
  TS -->|no| FA["Build fails<br/>downstream skipped"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The first run builds the full table, and later runs only process rows newer than the current maximum and merge them by key. Tests gate whether downstream models run.

On the first run, dbt does `CREATE TABLE AS`; later runs `MERGE` on `unique_key`. Other strategies: `delete+insert`, `append`, `microbatch`, and Snowflake-specific `dynamic_table` materialization.

Tests and docs in `models/marts/schema.yml`:

```yaml
version: 2
models:
  - name: fct_orders
    description: "One row per order"
    columns:
      - name: order_id
        tests: [unique, not_null]
      - name: customer_id
        tests:
          - relationships:
              to: ref('dim_customers')
              field: customer_id
      - name: status
        tests:
          - accepted_values:
              values: ['NEW', 'SHIPPED', 'CANCELLED']
sources:
  - name: raw
    database: RAW_DB
    schema: ORDERS
    tables:
      - name: orders
        loaded_at_field: _loaded_at
        freshness:
          warn_after: {count: 6, period: hour}
```

```bash
dbt deps
dbt build --select +fct_orders --target prod     # run + test in DAG order
dbt source freshness
```

```text
1 of 4 OK created sql view model staging.stg_orders ............ [SUCCESS 1 in 1.2s]
2 of 4 OK created sql incremental model marts.fct_orders ....... [MERGE (1,204 rows) in 6.8s]
3 of 4 PASS unique_fct_orders_order_id ......................... [PASS in 0.9s]
4 of 4 PASS not_null_fct_orders_order_id ....................... [PASS in 0.8s]
```

Tips: use zero-copy clones for CI (`dbt clone` or `CREATE DATABASE ... CLONE` before slim CI with `--state` and `--defer`), set `query_tag` per run, and size the warehouse to the DAG's thread count.

## Azure Data Factory and storage integration

A **storage integration** is a Snowflake object that stores an Azure service principal reference, so stages need no embedded secrets.

```sql
USE ROLE ACCOUNTADMIN;
CREATE STORAGE INTEGRATION azure_int
  TYPE = EXTERNAL_STAGE
  STORAGE_PROVIDER = 'AZURE'
  ENABLED = TRUE
  AZURE_TENANT_ID = '<tenant-guid>'
  STORAGE_ALLOWED_LOCATIONS = ('azure://lakeacct.blob.core.windows.net/landing/');

DESC STORAGE INTEGRATION azure_int;
-- Copy AZURE_CONSENT_URL (admin consent) and AZURE_MULTI_TENANT_APP_NAME
-- In Azure: grant that app "Storage Blob Data Reader" on the container

CREATE STAGE raw.landing_stage
  URL = 'azure://lakeacct.blob.core.windows.net/landing/orders/'
  STORAGE_INTEGRATION = azure_int
  FILE_FORMAT = (TYPE = PARQUET);

LIST @raw.landing_stage;
GRANT USAGE ON STAGE raw.landing_stage TO ROLE loader;
```

ADF has a native Snowflake connector. Typical patterns:

| Pattern | How |
|---|---|
| Copy activity into Snowflake | Source (SQL Server, REST, files) to Snowflake sink; ADF uses a direct COPY via staging in Blob when "enable staging" is on |
| Script activity | Run `COPY INTO`, `CALL`, `MERGE` in Snowflake as pipeline steps |
| Orchestrate | ADF triggers (schedule, tumbling window, storage events) calling Snowflake procedures |
| Mapping data flows | Snowflake as source or sink for transformations on Spark |

An ADF linked service (JSON, key-pair auth stored in Key Vault):

```json
{
  "name": "ls_snowflake",
  "properties": {
    "type": "SnowflakeV2",
    "typeProperties": {
      "authenticationType": "KeyPair",
      "accountIdentifier": "myorg-myaccount",
      "user": "svc_adf",
      "database": "SALES",
      "warehouse": "ADF_WH",
      "role": "LOADER",
      "privateKey": {"type": "AzureKeyVaultSecret",
                     "store": {"referenceName": "ls_kv", "type": "LinkedServiceReference"},
                     "secretName": "snowflake-adf-key"},
      "privateKeyPassphrase": {"type": "AzureKeyVaultSecret",
                     "store": {"referenceName": "ls_kv", "type": "LinkedServiceReference"},
                     "secretName": "snowflake-adf-pass"}
    }
  }
}
```

A Script activity step: `COPY INTO raw.orders FROM @raw.landing_stage/@{formatDateTime(pipeline().TriggerTime,'yyyy/MM/dd')}/ ON_ERROR = 'ABORT_STATEMENT';`. For event-driven loads, Event Grid notifications from the storage account can feed Snowpipe through a notification integration (`TYPE = QUEUE`, `AZURE_STORAGE_QUEUE`).

## Power BI

| Aspect | Import | DirectQuery |
|---|---|---|
| Data location | Copied into Power BI's in-memory model | Queried live in Snowflake |
| Speed | Fastest interaction | Each visual issues SQL, depends on warehouse |
| Freshness | Scheduled refresh | Near real time |
| Model size | Limited by dataset size | Not limited |
| Snowflake cost | Refresh queries only | Every interaction uses warehouse credits |
| Features | Full DAX | Some DAX or modeling limits |

Recommendations:

- Use Import (or Dual storage mode for dimensions) for most dashboards; DirectQuery for large or fresh data, with aggregation tables imported for common visuals (composite model).
- Use a dedicated BI warehouse with short auto-suspend and a resource monitor; multi-cluster if many concurrent users.
- Model a star schema in gold views; avoid complex joins in DAX.
- Authenticate with Entra ID SSO (OAuth) so row access and masking policies apply per viewer.
- Set `Query_Tag` through the connector's advanced options to attribute cost.
- Enable query folding (check "View Native Query") so filters turn into SQL.

## Fivetran-style ELT

Managed ingestion tools (Fivetran, Airbyte, Matillion and so on) replicate SaaS and database sources to Snowflake raw schemas, then dbt transforms.

```mermaid
flowchart LR
    S1["SaaS apps"] --> F["ELT tool (connectors)"]
    S2["Operational DBs (CDC)"] --> F
    F --> R["Snowflake RAW"]
    R --> D["dbt models"]
    D --> M["Marts"]
    M --> B["BI / apps"]
```

Practices: give the tool a dedicated user, role, and warehouse (`FIVETRAN_WH`, XS, auto-suspend 60); grant only `CREATE SCHEMA` on its database; tag its queries for cost attribution; expect `_fivetran_deleted` and `_fivetran_synced` columns for soft deletes and freshness; and sync less often on connectors that do not need minute-level freshness, since frequent syncs keep a warehouse awake.

```sql
CREATE ROLE fivetran_role;
CREATE DATABASE fivetran_db;
CREATE WAREHOUSE fivetran_wh WAREHOUSE_SIZE = XSMALL AUTO_SUSPEND = 60 INITIALLY_SUSPENDED = TRUE;
GRANT ALL ON DATABASE fivetran_db TO ROLE fivetran_role;
GRANT USAGE, OPERATE ON WAREHOUSE fivetran_wh TO ROLE fivetran_role;
```

## SQL REST API

The SQL API lets applications run statements over HTTPS without a driver.

```bash
curl -X POST "https://myorg-myaccount.snowflakecomputing.com/api/v2/statements" \
  -H "Authorization: Bearer $JWT" \
  -H "X-Snowflake-Authorization-Token-Type: KEYPAIR_JWT" \
  -H "Content-Type: application/json" -H "Accept: application/json" \
  -d '{
    "statement": "SELECT status, COUNT(*) AS n FROM orders WHERE order_date >= ? GROUP BY status",
    "bindings": {"1": {"type": "TEXT", "value": "2026-12-01"}},
    "warehouse": "ANALYTICS_WH", "database": "SALES", "schema": "GOLD",
    "role": "ANALYST", "timeout": 60
  }'
```

```json
{
  "resultSetMetaData": {"numRows": 3, "format": "jsonv2",
     "rowType": [{"name": "STATUS"}, {"name": "N"}]},
  "data": [["SHIPPED", "18240"], ["NEW", "3011"], ["CANCELLED", "402"]],
  "code": "090001",
  "statementHandle": "01b9a7f2-0000-7f21-0000-1a2b003c9d11",
  "message": "Statement executed successfully."
}
```

**How it flows — SQL API call**

```mermaid
flowchart LR
  A["Client signs JWT<br/>key-pair"]:::input --> P["POST /api/v2/statements<br/>statement, bindings, warehouse"]:::step
  P --> X{"Finished within<br/>timeout?"}:::logic
  X -->|yes, HTTP 200| D["Result in response<br/>data plus metadata"]:::output
  X -->|no, HTTP 202| H["statementHandle returned"]:::data
  H --> G["GET /statements/handle<br/>poll every second"]:::step
  G --> X
  D --> PT{"More partitions?"}:::logic
  PT -->|yes| N["GET ?partition=1 ..."]:::step
  P -.->|bad JWT or role| E["401 or 4xx error"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Quick statements answer immediately. Slow ones return a handle that the client polls until the result is ready, then fetches any extra partitions.

Large results are returned in partitions (`?partition=1`), and long statements respond with HTTP 202 plus a `statementHandle` to poll at `GET /api/v2/statements/{handle}`. Cancel with `POST .../cancel`. Python wrapper:

```python
import requests, time

def run_sql(base, jwt, sql, **ctx):
    h = {"Authorization": f"Bearer {jwt}",
         "X-Snowflake-Authorization-Token-Type": "KEYPAIR_JWT",
         "Content-Type": "application/json", "Accept": "application/json"}
    r = requests.post(f"{base}/api/v2/statements", headers=h,
                      json={"statement": sql, **ctx})
    while r.status_code == 202:
        handle = r.json()["statementHandle"]
        time.sleep(1)
        r = requests.get(f"{base}/api/v2/statements/{handle}", headers=h)
    r.raise_for_status()
    return r.json()["data"]
```

Use it for lightweight services, serverless functions, and languages without a mature driver. Prefer the official drivers (JDBC, ODBC, .NET, Go, Node.js) for heavy data movement.

## Choosing an integration

| Need | Choice |
|---|---|
| App or script access | Python connector (or driver for your language) |
| Large Spark ETL | Spark connector, with pushdown |
| Event streaming | Kafka connector with Snowpipe Streaming |
| SQL transformation, tests, lineage | dbt |
| Enterprise orchestration on Azure | ADF plus storage integration |
| Dashboards | Power BI Import or DirectQuery on gold views |
| SaaS ingestion | Managed ELT tool |
| Language without a driver | SQL API |

## Key points
- The Python connector supports parameter binding, Arrow-based pandas fetches, async queries, and `write_pandas` for bulk loads.
- SQLAlchemy with `pd_writer` supports pandas workflows; avoid row-by-row inserts.
- The Spark connector pushes queries down to Snowflake; the Kafka connector offers Snowpipe Streaming for low latency.
- dbt incremental models with `merge` and `unique_key` handle upserts; tests and source freshness add quality checks.
- Storage integrations replace embedded credentials for Azure external stages.
- ADF orchestrates with Copy and Script activities; key-pair secrets belong in Key Vault.
- Power BI Import is fastest and cheapest; DirectQuery gives freshness but consumes credits per interaction.
- Managed ELT tools need dedicated warehouses and sensible sync frequencies.
- The SQL API handles asynchronous statements with polling and result partitions.

## Quiz
Q: What is the recommended way to bulk load a large pandas DataFrame via the Python connector?
- [ ] A loop of single-row `INSERT` statements
- [x] `write_pandas`, which stages Parquet and runs `COPY INTO`
- [ ] `executemany` with 1 million rows
- [ ] `SELECT` in a loop
Why: Staged file loading is orders of magnitude faster than row-based inserts.

Q: What does a storage integration avoid?
- [ ] Needing a warehouse
- [x] Embedding cloud storage credentials in stage definitions
- [ ] Using external stages
- [ ] File formats
Why: It delegates access to a Snowflake-managed service principal granted in Azure.

Q: In dbt, which setting makes an incremental model upsert by key on Snowflake?
- [ ] `materialized='view'`
- [x] `incremental_strategy='merge'` with `unique_key`
- [ ] `schema='merge'`
- [ ] `threads=1`
Why: The merge strategy matches on `unique_key` to update or insert.

Q: Which Power BI mode copies data into the model and avoids Snowflake queries on every click?
- [x] Import
- [ ] DirectQuery
- [ ] Live Connection to Snowflake only
- [ ] Streaming dataset
Why: Import caches data in the model and refreshes on a schedule.

Q: What does the Kafka connector's `SNOWPIPE_STREAMING` ingestion method provide?
- [ ] Larger file batches
- [x] Lower-latency row ingestion without staging files
- [ ] Exactly the same cost as COPY
- [ ] Support for unloading
Why: Snowpipe Streaming writes rows directly to tables, reducing latency.

Q: A SQL API call returns HTTP 202. What should the client do?
- [ ] Retry the POST
- [ ] Treat it as an error
- [x] Poll the statement handle until the result is ready
- [ ] Open a new session
Why: 202 means the statement is still running, and the handle is used to fetch the result later.
