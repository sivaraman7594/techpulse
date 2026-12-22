<!-- part: Foundations -->
# Getting Started: Accounts, Objects and Tools

> Learn how Snowflake organizes accounts, databases and objects, how to connect with Snowsight, SnowSQL and the Snowflake CLI, and how to pick the right data types and table types.

## Accounts and organizations

An **account** is the unit of billing region, security boundary and data isolation. It lives on one cloud (AWS, Azure or GCP) in one region and has an identifier such as `xy12345.west-europe.azure` (legacy locator) or `myorg-prod_account` (organization-based name).

An **organization** groups accounts so one company can manage many of them: central billing, `ORGADMIN` role, cross-account replication and data sharing.

```mermaid
flowchart TD
    ORG["Organization ACME"] --> A1["Account acme-prod (Azure West Europe)"]
    ORG --> A2["Account acme-dev (Azure West Europe)"]
    ORG --> A3["Account acme-dr (Azure North Europe)"]
    A1 --> DB1["Database SALES"]
    A1 --> DB2["Database FINANCE"]
    DB1 --> S1["Schema RAW"]
    DB1 --> S2["Schema CURATED"]
    S2 --> T1["Table ORDERS"]
    S2 --> V1["View V_DAILY_SALES"]
```

```sql
USE ROLE ORGADMIN;
SHOW ORGANIZATION ACCOUNTS;
```

| organization_name | account_name | edition | region | is_org_admin |
|---|---|---|---|---|
| ACME | PROD | ENTERPRISE | AZURE_WESTEUROPE | true |
| ACME | DEV | STANDARD | AZURE_WESTEUROPE | false |

Typical practice: separate accounts for prod and non-prod when you need strong isolation or different editions; separate databases (cloned from prod) when you do not.

## Object hierarchy

```text
Organization
  Account
    Users, Roles, Warehouses, Resource Monitors, Integrations, Shares   (account-level objects)
    Database
      Schema
        Tables, Views, Stages, File Formats, Sequences, Streams, Tasks, Pipes, Functions, Procedures
```

Fully qualified names are `database.schema.object`. Identifiers are **case-insensitive and stored upper-case** unless double-quoted:

```sql
CREATE TABLE sales.raw.Orders (id NUMBER);      -- becomes SALES.RAW.ORDERS
CREATE TABLE sales.raw."Orders" (id NUMBER);    -- distinct, case-sensitive "Orders"
SELECT * FROM sales.raw.orders;                 -- resolves to ORDERS, not "Orders"
```

Avoid quoted identifiers; they force quotes forever.

### Creating a typical structure

```sql
USE ROLE SYSADMIN;

CREATE DATABASE IF NOT EXISTS sales
  DATA_RETENTION_TIME_IN_DAYS = 7
  COMMENT = 'Sales analytics';

CREATE SCHEMA IF NOT EXISTS sales.raw;
CREATE SCHEMA IF NOT EXISTS sales.curated;

SHOW SCHEMAS IN DATABASE sales;
```

| created_on | name | database_name | owner | retention_time |
|---|---|---|---|---|
| 2026-12-01 09:12:00 | CURATED | SALES | SYSADMIN | 7 |
| 2026-12-01 09:12:00 | INFORMATION_SCHEMA | SALES | | 7 |
| 2026-12-01 09:12:00 | PUBLIC | SALES | SYSADMIN | 7 |
| 2026-12-01 09:12:00 | RAW | SALES | SYSADMIN | 7 |

Every database gets `PUBLIC` and `INFORMATION_SCHEMA` automatically. `INFORMATION_SCHEMA` has views describing metadata for that database; account-wide history lives in `SNOWFLAKE.ACCOUNT_USAGE` (up to ~2 hours latency, 365 days retention).

## Object types you will meet

| Object | Level | Purpose |
|---|---|---|
| Warehouse | Account | Compute cluster |
| Database / Schema | Account / Database | Containers |
| Table, View, Materialized view | Schema | Data and logical definitions |
| Stage | Schema | Pointer to file location (internal or external) |
| File format | Schema | Reusable parsing definition |
| Pipe | Schema | Continuous ingestion definition (Snowpipe) |
| Stream | Schema | Change data capture on a table |
| Task | Schema | Scheduled or triggered SQL |
| Sequence | Schema | Number generator |
| UDF / Stored procedure | Schema | Custom code (SQL, JavaScript, Python, Java, Scala) |
| Storage / Notification integration | Account | Secure credentials-free links to cloud services |
| Resource monitor | Account | Credit guardrails |
| Network policy | Account | IP allow/deny lists |

### System roles

| Role | Typical use |
|---|---|
| ORGADMIN | Manage accounts in an organization |
| ACCOUNTADMIN | Top-level; billing, integrations; avoid daily use |
| SECURITYADMIN | Manage grants and users (inherits USERADMIN) |
| USERADMIN | Create users and roles |
| SYSADMIN | Create warehouses, databases and objects |
| PUBLIC | Granted to everyone |

Best practice: build custom roles (for example `ANALYST`, `LOADER`) granted up to `SYSADMIN`, and never run production work as `ACCOUNTADMIN`.

**How it flows — role hierarchy and privilege inheritance**

```mermaid
flowchart TD
  AA["ACCOUNTADMIN<br/>billing, integrations, rare use"]:::warn --> SA["SYSADMIN<br/>owns warehouses and databases"]:::logic
  AA --> SEC["SECURITYADMIN<br/>manages grants"]:::logic
  SEC --> UA["USERADMIN<br/>creates users and roles"]:::step
  SA --> CR["Custom roles<br/>ANALYST, LOADER"]:::step
  CR --> OBJ["Objects<br/>SELECT / INSERT grants on schemas"]:::data
  UA --> USR["Users<br/>maria, etl_user"]:::input
  USR -->|granted role| CR
  CR --> WORK["Daily work<br/>queries and loads"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Privileges flow upward: custom roles are granted to SYSADMIN, which sits under ACCOUNTADMIN. Users receive custom roles and do daily work there, never as ACCOUNTADMIN.

## Connecting: Snowsight, SnowSQL, Snowflake CLI

### Snowsight (web UI)

Snowsight is the browser interface: worksheets (SQL and Python), dashboards, a data catalog browser, query history, Streamlit apps, Marketplace, and Admin pages (warehouses, usage, users). The query profile for any query opens from **Query History**. Good for exploration and administration; for automation use code.

### SnowSQL (classic CLI)

```bash
snowsql -a myorg-prod_account -u etl_user --authenticator snowflake -r LOADER -w LOAD_WH -d SALES -s RAW
```

```sql
-- inside snowsql
!set variable_substitution=true
!define dt=2026-12-01
SELECT COUNT(*) FROM orders WHERE order_date = '&dt';
!spool results.csv
!quit
```

Config lives in `~/.snowsql/config`:

```text
[connections.prod]
accountname = myorg-prod_account
username = etl_user
rolename = LOADER
warehousename = LOAD_WH
authenticator = SNOWFLAKE_JWT
private_key_path = ~/.ssh/snowflake_rsa_key.p8
```

SnowSQL supports `PUT` and `GET` for moving local files to and from internal stages, which Snowsight worksheets cannot do.

### Snowflake CLI (`snow`)

The newer, actively developed CLI replaces SnowSQL for most workflows and manages Snowpark apps, Streamlit, Native Apps and notebooks.

```bash
pip install snowflake-cli
snow connection add --connection-name prod --account myorg-prod_account --user etl_user --authenticator SNOWFLAKE_JWT --private-key-file ~/.ssh/snowflake_rsa_key.p8
snow connection test -c prod
snow sql -c prod -q "SELECT CURRENT_VERSION(), CURRENT_ACCOUNT_NAME()"
snow stage copy ./data/orders_2026-12-01.csv @sales.raw.landing -c prod
```

```text
+----------------------------------------------------+
| CURRENT_VERSION() | CURRENT_ACCOUNT_NAME()         |
|-------------------+--------------------------------|
| 9.38.2            | PROD_ACCOUNT                   |
+----------------------------------------------------+
```

Prefer **key-pair** or OAuth authentication for service users; password-only single-factor sign-in is being phased out by Snowflake for human users as MFA becomes mandatory.

### Programmatic drivers

Python, JDBC, ODBC, .NET, Go, Node.js and a SQL REST API share the same authentication options.

```python
import snowflake.connector

conn = snowflake.connector.connect(
    account="myorg-prod_account",
    user="etl_user",
    private_key_file="/secrets/rsa_key.p8",
    role="LOADER",
    warehouse="LOAD_WH",
    database="SALES",
    schema="RAW",
)
cur = conn.cursor()
cur.execute("SELECT COUNT(*) FROM orders")
print(cur.fetchone())   # (612480331,)
```

## Session context: role, warehouse, database, schema

Every statement runs inside a **session context** with exactly one *primary role*, a current warehouse, database and schema.

```sql
USE ROLE ANALYST;
USE WAREHOUSE BI_WH;
USE DATABASE sales;
USE SCHEMA curated;

SELECT CURRENT_ROLE(), CURRENT_WAREHOUSE(), CURRENT_DATABASE(), CURRENT_SCHEMA();
```

| CURRENT_ROLE() | CURRENT_WAREHOUSE() | CURRENT_DATABASE() | CURRENT_SCHEMA() |
|---|---|---|---|
| ANALYST | BI_WH | SALES | CURATED |

Shorthand: `USE sales.curated;`. Settings can also be defaulted per user:

```sql
ALTER USER maria SET DEFAULT_ROLE = ANALYST DEFAULT_WAREHOUSE = BI_WH DEFAULT_NAMESPACE = sales.curated;
```

Notes:

- `USE SECONDARY ROLES ALL` lets you combine privileges of all your granted roles for reads while the primary role controls object creation.
- Without a current warehouse, queries that need compute fail with "No active warehouse selected".
- Session parameters such as `TIMEZONE`, `DATE_OUTPUT_FORMAT`, `QUERY_TAG`, `STATEMENT_TIMEOUT_IN_SECONDS` can be set with `ALTER SESSION`.

**How it flows — session context for a statement**

```mermaid
flowchart LR
  C["Connect<br/>user maria, key-pair auth"]:::input --> D["Apply user defaults<br/>DEFAULT_ROLE, DEFAULT_WAREHOUSE"]:::step
  D --> U["USE statements<br/>override role, warehouse, schema"]:::step
  U --> S["Statement runs<br/>SELECT * FROM orders"]:::logic
  S --> W{"Warehouse<br/>selected?"}:::logic
  W -->|no| E["Error<br/>No active warehouse selected"]:::warn
  W -->|yes| P{"Role holds<br/>privileges?"}:::logic
  P -->|no| E2["Error<br/>insufficient privileges"]:::warn
  P -->|yes| R["Result returned<br/>compute billed to warehouse"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A session starts from the user's defaults, then `USE` statements refine it. Each statement then needs both a current warehouse and a role with the right privileges.

```sql
ALTER SESSION SET TIMEZONE = 'Europe/Amsterdam', QUERY_TAG = 'nightly_etl';
SHOW PARAMETERS LIKE 'TIMEZONE' IN SESSION;
```

| key | value | default | level |
|---|---|---|---|
| TIMEZONE | Europe/Amsterdam | America/Los_Angeles | SESSION |

## Data types

| Category | Types | Notes |
|---|---|---|
| Exact numeric | `NUMBER(p,s)`, `DECIMAL`, `NUMERIC`, `INT`, `BIGINT`, `SMALLINT` | All integers are `NUMBER(38,0)` underneath. Max precision 38. |
| Floating point | `FLOAT`, `DOUBLE`, `REAL` | 64-bit IEEE; avoid for money. |
| Decimal float | `DECFLOAT` | Newer type for decimal floating-point with exact decimal semantics. |
| String | `VARCHAR(n)`, `STRING`, `TEXT`, `CHAR` | Max 16 MB (128 MB on newer accounts); length does not affect storage. |
| Binary | `BINARY(n)`, `VARBINARY` | Max 8 MB (64 MB newer). |
| Boolean | `BOOLEAN` | `TRUE/FALSE/NULL`; accepts 'yes','1', etc. in casts. |
| Date/time | `DATE`, `TIME`, `TIMESTAMP_NTZ`, `TIMESTAMP_LTZ`, `TIMESTAMP_TZ` | `TIMESTAMP` maps to NTZ by default (`TIMESTAMP_TYPE_MAPPING`). |
| Semi-structured | `VARIANT`, `OBJECT`, `ARRAY` | Chapter 4. |
| Geospatial | `GEOGRAPHY`, `GEOMETRY` | Points, lines, polygons; WKT/GeoJSON. |
| Vector | `VECTOR(FLOAT, n)` | For embeddings and similarity search. |
| Unstructured | `FILE` | References to staged files for AI functions. |

The three timestamp flavors regularly trip people up:

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';

SELECT
  '2026-12-18 10:00:00'::TIMESTAMP_NTZ AS ntz,
  '2026-12-18 10:00:00'::TIMESTAMP_LTZ AS ltz,
  '2026-12-18 10:00:00 +01:00'::TIMESTAMP_TZ AS tz;
```

| NTZ | LTZ | TZ |
|---|---|---|
| 2026-12-18 10:00:00.000 | 2026-12-18 10:00:00.000 -0500 | 2026-12-18 10:00:00.000 +0100 |

- **NTZ** stores wall-clock time with no zone (good for event logs from one source).
- **LTZ** stores UTC and displays in the session zone.
- **TZ** stores UTC plus the original offset.

Use `NUMBER(18,2)` for currency, `TIMESTAMP_NTZ` or `TIMESTAMP_LTZ` consistently across a pipeline, and `VARCHAR` without a length unless you need validation.

## Table types

| Type | Time Travel | Fail-safe | Persistence | Use for |
|---|---|---|---|---|
| Permanent | 0-1 day (Standard) or up to 90 (Enterprise+) | 7 days | Until dropped | Core business data |
| Transient | 0-1 day | None | Until dropped | Staging, reproducible intermediates; cheaper storage |
| Temporary | 0-1 day | None | Session only | Scratch work in a session or procedure |
| Dynamic | Per type | Per type | Defined by query | Declarative pipelines (refreshing automatically) |
| External | None | None | Files stay in your storage | Query files in place |
| Hybrid | Limited | Yes | Until dropped | Low-latency single-row reads/writes with enforced keys |
| Iceberg | Via Iceberg snapshots | None | Parquet in your storage | Open lakehouse interoperability |

```sql
CREATE TABLE sales.curated.orders (order_id NUMBER, amount NUMBER(12,2));                 -- permanent
CREATE TRANSIENT TABLE sales.raw.orders_stg (order_id NUMBER, payload VARIANT)
  DATA_RETENTION_TIME_IN_DAYS = 0;                                                         -- transient
CREATE TEMPORARY TABLE tmp_top_customers AS
  SELECT customer_id, SUM(amount) total FROM sales.curated.orders GROUP BY 1;             -- session only
```

### Hybrid tables

Hybrid tables use a row store for operational workloads (primary key lookups, single-row DML with row-level locks, enforced primary and foreign keys and unique constraints) while remaining queryable with analytics.

```sql
CREATE HYBRID TABLE sales.curated.inventory (
    sku        VARCHAR(20) PRIMARY KEY,
    warehouse  VARCHAR(10) NOT NULL,
    qty        NUMBER NOT NULL,
    updated_at TIMESTAMP_NTZ DEFAULT CURRENT_TIMESTAMP(),
    INDEX idx_wh (warehouse)
);

INSERT INTO sales.curated.inventory (sku, warehouse, qty) VALUES ('A-100','AMS',25);
INSERT INTO sales.curated.inventory (sku, warehouse, qty) VALUES ('A-100','AMS',30);
```

```text
Duplicate key value violates unique constraint "SYS_INDEX_INVENTORY_PRIMARY"
```

Unlike standard tables, a hybrid table primary key *is enforced*. Hybrid tables suit application state and reference data; they are not the best choice for bulk analytic scans of billions of rows.

### Iceberg tables

Iceberg tables store data as Parquet plus Iceberg metadata on your own cloud storage via an external volume. Snowflake can be the catalog (Snowflake-managed, full read/write) or you can attach to an external catalog (Glue, Polaris/Open Catalog, REST) in read mode or with write support where available. Full coverage in chapter 6.

```sql
CREATE ICEBERG TABLE sales.curated.orders_iceberg (
    order_id NUMBER, order_date DATE, amount NUMBER(12,2)
)
CATALOG = 'SNOWFLAKE'
EXTERNAL_VOLUME = 'adls_vol'
BASE_LOCATION = 'orders_iceberg/';
```

### Inspecting objects

```sql
SHOW TABLES LIKE 'ORDERS%' IN SCHEMA sales.curated;
DESCRIBE TABLE sales.curated.orders;
SELECT GET_DDL('TABLE', 'sales.curated.orders');
```

| name | type | kind | null? | default |
|---|---|---|---|---|
| ORDER_ID | NUMBER(38,0) | COLUMN | Y | |
| AMOUNT | NUMBER(12,2) | COLUMN | Y | |

`GET_DDL` returns re-creatable DDL for source control. Treat DDL as code (schemachange, Terraform provider, Snowflake CLI projects, dbt).

## First-day safety setup

```sql
USE ROLE ACCOUNTADMIN;

CREATE WAREHOUSE IF NOT EXISTS bi_wh
  WAREHOUSE_SIZE = XSMALL AUTO_SUSPEND = 60 AUTO_RESUME = TRUE INITIALLY_SUSPENDED = TRUE;

CREATE RESOURCE MONITOR monthly_cap WITH CREDIT_QUOTA = 100
  TRIGGERS ON 80 PERCENT DO NOTIFY
           ON 100 PERCENT DO SUSPEND;

ALTER ACCOUNT SET RESOURCE_MONITOR = monthly_cap;
```

Do this before anyone loads data, and set `STATEMENT_TIMEOUT_IN_SECONDS` on warehouses to stop runaway queries.

**How it flows — resource monitor guardrail**

```mermaid
flowchart LR
  Q["Queries run<br/>on BI_WH"]:::input --> CR["Credits consumed<br/>tracked against quota of 100"]:::data
  CR --> T{"Usage level?"}:::logic
  T -->|below 80 percent| OK["Keep running<br/>no action"]:::output
  T -->|80 percent| N["NOTIFY<br/>email account admins"]:::step
  T -->|100 percent| SU["SUSPEND<br/>running queries finish, new ones blocked"]:::warn
  SU --> RS["Admin raises quota<br/>or waits for monthly reset"]:::step
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Credit usage is compared with the quota. At 80 percent an alert is sent, and at 100 percent the warehouses are suspended until someone intervenes or the period resets.

## Common mistakes

- Working as `ACCOUNTADMIN` all day.
- Using quoted mixed-case identifiers.
- Choosing `FLOAT` for money.
- Using permanent tables with 90-day retention for staging data you can reload; use transient with retention 0 or 1.
- Forgetting a warehouse in the session and thinking the table is "empty" or permissions are missing.

## Key points
- An account is a regional, single-cloud unit; an organization links accounts for billing, replication and sharing.
- Objects nest as account > database > schema > object, with unquoted identifiers stored in upper case.
- Use SYSADMIN-owned structures and custom roles; keep ACCOUNTADMIN for rare administration.
- Snowsight is for exploration; SnowSQL and the Snowflake CLI script work and handle PUT/GET; key-pair or OAuth suits automation.
- Context is role, warehouse, database and schema, set with USE or user defaults.
- All integer types are NUMBER(38,0); choose NUMBER(p,s) for money and be deliberate about NTZ, LTZ and TZ timestamps.
- Transient and temporary tables drop Fail-safe and save cost for rebuildable data.
- Hybrid tables enforce keys with row-level locking for operational patterns; Iceberg tables keep data in open format on your storage.

## Quiz
Q: What does an unquoted identifier like `Orders` become in Snowflake?
- [ ] Orders, case preserved
- [ ] orders
- [x] ORDERS
- [ ] An error
Why: Unquoted identifiers are resolved case-insensitively and stored in upper case.

Q: Which tool can run PUT to upload a local file to an internal stage?
- [ ] A Snowsight worksheet
- [x] SnowSQL or the Snowflake CLI or a driver
- [ ] The Snowflake Marketplace
- [ ] A materialized view
Why: PUT and GET require a client with local filesystem access; Snowsight worksheets do not support them.

Q: Which table type has no Fail-safe period and lasts only for the session?
- [ ] Transient
- [ ] Permanent
- [x] Temporary
- [ ] External
Why: Temporary tables are session-scoped, have no Fail-safe, and are dropped when the session ends.

Q: Which timestamp type stores UTC and displays in the session time zone?
- [ ] TIMESTAMP_NTZ
- [x] TIMESTAMP_LTZ
- [ ] TIMESTAMP_TZ
- [ ] DATETIME_UTC
Why: LTZ normalizes to UTC and converts to the session TIMEZONE on display, while TZ keeps the original offset.

Q: Which table type enforces primary key uniqueness?
- [ ] Permanent
- [ ] Transient
- [x] Hybrid
- [ ] Temporary
Why: Constraints are informational on standard tables; hybrid tables enforce primary, unique and foreign keys.

Q: What happens if you run a query that needs compute with no warehouse set in the session?
- [ ] Snowflake picks the smallest warehouse
- [ ] Cloud services runs it for free
- [x] It fails with an error that no active warehouse is selected
- [ ] It queues until one is created
Why: A current warehouse (via USE WAREHOUSE or user default) is required for statements that scan data or run DML.
