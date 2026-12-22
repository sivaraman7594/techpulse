<!-- part: Data engineering -->
# Time Travel, Fail-safe and Zero-Copy Cloning
> Snowflake keeps historical versions of your data so you can query the past, undo mistakes, and create instant writable copies without duplicating storage.

## Why this works: immutable micro-partitions

Snowflake stores table data in immutable micro-partitions. An `UPDATE`, `DELETE` or `MERGE` never edits a file in place. It writes new micro-partitions and records in metadata that the old ones are no longer part of the current table version. The old files are not deleted immediately. They are retained for the **Time Travel retention period**, then for a further seven days of **Fail-safe**, and only then purged.

Two features fall out of this design for free:

- **Time Travel** reads a table as of an earlier set of metadata pointers.
- **Zero-copy cloning** creates a new table whose metadata points at the same micro-partitions as the source.

```mermaid
flowchart LR
    A["Current data"] -->|"retention period"| B["Time Travel (queryable, restorable by you)"]
    B -->|"expires"| C["Fail-safe (7 days, Snowflake support only)"]
    C -->|"expires"| D["Purged from storage"]
```

## Time Travel basics

Time Travel lets you query, clone, and restore data that was changed or deleted within the retention period. Three clauses select the point in time.

| Clause form | Meaning | Example |
|---|---|---|
| `AT(TIMESTAMP => ts)` | State as of ts, including changes at exactly ts | `AT(TIMESTAMP => '2026-12-01 09:00:00'::TIMESTAMP_LTZ)` |
| `AT(OFFSET => -secs)` | Relative seconds in the past | `AT(OFFSET => -300)` |
| `AT(STATEMENT => qid)` | State as of the moment the statement ran, so it includes that statement's own changes | `AT(STATEMENT => '01b2...')` |
| `BEFORE(STATEMENT => qid)` | State immediately before the statement ran | the usual "undo a bad DML" tool |
| `BEFORE(TIMESTAMP => ts)` | State just before ts | |

The important distinction is `AT` versus `BEFORE` for statements. `BEFORE(STATEMENT => id)` excludes the changes of that statement, which is exactly what you want when recovering from an accidental delete.

### A worked example

```sql
CREATE OR REPLACE TABLE sales.public.orders (
  order_id    NUMBER,
  customer_id NUMBER,
  status      STRING,
  amount      NUMBER(12,2),
  updated_at  TIMESTAMP_LTZ DEFAULT CURRENT_TIMESTAMP()
);

INSERT INTO sales.public.orders (order_id, customer_id, status, amount)
SELECT seq4()+1, uniform(1,500,random()), 'OPEN', uniform(10,900,random())
FROM TABLE(GENERATOR(ROWCOUNT => 10000));

SELECT COUNT(*) FROM sales.public.orders;
```

```text
COUNT(*)
--------
   10000
```

Now someone runs a bad statement.

```sql
DELETE FROM sales.public.orders WHERE amount > 100;   -- oops, no customer filter

SELECT COUNT(*) FROM sales.public.orders;
SELECT LAST_QUERY_ID();   -- capture the id of the previous statement
```

```text
COUNT(*)
--------
    1124

LAST_QUERY_ID()
------------------------------------
01b8a3c4-0000-7f21-0000-1a2b003c4d5e
```

Query the table as it was before the delete.

```sql
-- By statement: state just before the DELETE ran
SELECT COUNT(*) FROM sales.public.orders
  BEFORE(STATEMENT => '01b8a3c4-0000-7f21-0000-1a2b003c4d5e');

-- By offset: five minutes ago
SELECT COUNT(*) FROM sales.public.orders AT(OFFSET => -60*5);

-- By timestamp
SELECT COUNT(*) FROM sales.public.orders
  AT(TIMESTAMP => '2026-12-18 08:30:00'::TIMESTAMP_LTZ);
```

```text
COUNT(*)
--------
   10000
```

Always cast the timestamp to `TIMESTAMP_LTZ` (or specify the zone) to avoid a silent session-timezone surprise.

### Restoring data

Do not restore by running `INSERT ... SELECT` into the live table without thought. The safest patterns:

```sql
-- 1) Clone the past, inspect, then swap
CREATE TABLE sales.public.orders_restore CLONE sales.public.orders
  BEFORE(STATEMENT => '01b8a3c4-0000-7f21-0000-1a2b003c4d5e');

SELECT COUNT(*) FROM sales.public.orders_restore;   -- 10000

ALTER TABLE sales.public.orders SWAP WITH sales.public.orders_restore;

-- 2) Or re-insert only the missing rows
INSERT INTO sales.public.orders
SELECT * FROM sales.public.orders
  BEFORE(STATEMENT => '01b8a3c4-0000-7f21-0000-1a2b003c4d5e') b
WHERE NOT EXISTS (
  SELECT 1 FROM sales.public.orders o WHERE o.order_id = b.order_id
);
```

Cloning with `AT/BEFORE` is a metadata-only operation, so even a multi-terabyte table restores in seconds.

**How it flows — recovering from a bad DELETE**

```mermaid
flowchart LR
  B["Bad DELETE runs<br/>10000 rows down to 1124"]:::warn --> Q["Find query ID<br/>QUERY_HISTORY or LAST_QUERY_ID()"]:::step
  Q --> C["CLONE BEFORE(STATEMENT)<br/>metadata-only side table"]:::logic
  C --> V{"Row count and<br/>spot check correct?"}:::logic
  V -->|no| R["Pick another point<br/>AT OFFSET or TIMESTAMP"]:::step
  R --> C
  V -->|yes| S["SWAP WITH live table<br/>or re-insert missing rows"]:::data
  S --> OK["Table restored<br/>drop the side table"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The clone points at the partitions as they were before the bad statement, so it is ready in seconds. After validation, it replaces the damaged table.

## Retention settings

`DATA_RETENTION_TIME_IN_DAYS` is a parameter you can set at account, database, schema or table level. The lowest level wins.

| Edition | Max retention (permanent objects) | Transient/temporary |
|---|---|---|
| Standard | 1 day (0 to 1) | 0 or 1 |
| Enterprise and above | 0 to 90 days | 0 or 1 |

```sql
-- Account default (requires ACCOUNTADMIN)
ALTER ACCOUNT SET DATA_RETENTION_TIME_IN_DAYS = 7;

-- Per database and schema
ALTER DATABASE sales SET DATA_RETENTION_TIME_IN_DAYS = 14;
ALTER SCHEMA sales.staging SET DATA_RETENTION_TIME_IN_DAYS = 1;

-- Per table
ALTER TABLE sales.public.orders SET DATA_RETENTION_TIME_IN_DAYS = 30;

-- Verify
SHOW PARAMETERS LIKE 'DATA_RETENTION_TIME_IN_DAYS' IN TABLE sales.public.orders;
```

```text
key                           value  default  level   description
DATA_RETENTION_TIME_IN_DAYS   30     1        TABLE   number of days to retain the old version...
```

Also relevant is `MIN_DATA_RETENTION_TIME_IN_DAYS` at account level, which prevents anyone from setting a lower retention than the minimum. Use it as a governance guard rail.

### Transient and temporary tables

Transient tables have no Fail-safe and at most one day of Time Travel. Use them for staging data you can rebuild.

```sql
CREATE TRANSIENT TABLE sales.staging.orders_raw (payload VARIANT)
  DATA_RETENTION_TIME_IN_DAYS = 0;
```

Setting retention to zero disables Time Travel on the object, so `UNDROP` will not work either. Be careful with this on anything that is not trivially rebuildable.

### Storage cost of retention

Every changed micro-partition you retain is billed as storage. A table that rewrites 10 percent of its data daily with 30 days of retention can hold several times its logical size in Time Travel bytes. Check it:

```sql
SELECT table_catalog, table_schema, table_name,
       active_bytes/POWER(1024,3)       AS active_gb,
       time_travel_bytes/POWER(1024,3)  AS time_travel_gb,
       failsafe_bytes/POWER(1024,3)     AS failsafe_gb
FROM snowflake.account_usage.table_storage_metrics
WHERE table_catalog = 'SALES'
ORDER BY time_travel_bytes DESC
LIMIT 5;
```

```text
TABLE_NAME     ACTIVE_GB  TIME_TRAVEL_GB  FAILSAFE_GB
EVENTS_FACT       820.4        2310.8         1544.2
ORDERS             41.2          98.7           64.0
```

High-churn tables (for example, ones you `TRUNCATE` and reload daily) are best made transient or given short retention.

## UNDROP

Dropped objects are held for the retention period and can be restored with `UNDROP`.

```sql
DROP TABLE sales.public.orders;
SELECT * FROM sales.public.orders;
-- SQL compilation error: Object 'SALES.PUBLIC.ORDERS' does not exist or not authorized.

UNDROP TABLE sales.public.orders;
SELECT COUNT(*) FROM sales.public.orders;   -- 10000

-- Also available for schemas and databases
DROP SCHEMA sales.staging;
UNDROP SCHEMA sales.staging;
DROP DATABASE sales;
UNDROP DATABASE sales;

-- See dropped objects still recoverable
SHOW TABLES HISTORY IN SCHEMA sales.public;
```

`SHOW ... HISTORY` returns a `dropped_on` column. Things to know:

- If you create a new object with the same name after the drop, `UNDROP` fails with "object already exists". Rename the new one first.
- `CREATE OR REPLACE TABLE` is effectively a drop plus create, so the previous version is kept in history. Dropped versions stack, and `UNDROP` restores the most recent one (rename the replacement first).
- Dropping a database retains child objects at the database retention period, regardless of their own lower values.

## Fail-safe

After Time Travel ends, permanent tables enter a 7-day Fail-safe. Key facts:

- You cannot query it, clone it, or restore from it. Only Snowflake Support can recover data, as a last resort for catastrophic failures, and recovery is not guaranteed on a timeline.
- It is not configurable. Transient and temporary tables have none.
- It adds storage cost (visible as `FAILSAFE_BYTES`).

So the total retention footprint for a permanent table with 14 days of Time Travel is up to 21 days of historic data held and billed.

## Zero-copy cloning

`CLONE` creates a new object that shares the source's micro-partitions at that moment. No data is copied, so it completes in seconds and costs no storage initially.

```sql
-- Table, schema and database clones
CREATE TABLE sales.public.orders_dev CLONE sales.public.orders;
CREATE SCHEMA sales.dev_ana CLONE sales.public;
CREATE DATABASE sales_qa CLONE sales;

-- Clone as of the past
CREATE DATABASE sales_yesterday CLONE sales
  AT(OFFSET => -86400);
```

```mermaid
flowchart TD
    subgraph SRC["Source table ORDERS"]
        P1["Partition 1"]
        P2["Partition 2"]
        P3["Partition 3"]
    end
    subgraph CL["Clone ORDERS_DEV (metadata only)"]
        M["Pointers to 1, 2, 3"]
    end
    M --> P1
    M --> P2
    M --> P3
```

**How it flows — clone divergence and storage**

```mermaid
flowchart LR
  CL["CREATE TABLE orders_dev<br/>CLONE orders"]:::input --> SH["Shared partitions<br/>1, 2, 3 - zero extra storage"]:::data
  SH --> U["UPDATE on clone<br/>rows in partition 2"]:::step
  U --> NP["New partition 2b<br/>billed to the clone"]:::data
  SH --> D["Source deletes partition 3<br/>rows removed"]:::step
  D --> RT["Partition 3 retained<br/>RETAINED_FOR_CLONE_BYTES"]:::warn
  RT --> DR["Drop the clone<br/>storage finally released"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A clone starts as pure pointers. Changes on either side create new partitions, and old ones stay alive while the other side still references them.

### Divergence and storage

After cloning, the two objects evolve independently. When you modify a clone, new micro-partitions are written and billed to the clone; unchanged partitions remain shared. When the source later deletes data, the original partitions stay retained as long as the clone references them, so they are billed to the clone's retained bytes.

```sql
UPDATE sales.public.orders_dev SET status = 'TEST' WHERE order_id <= 100;

SELECT table_name, active_bytes, retained_for_clone_bytes
FROM snowflake.account_usage.table_storage_metrics
WHERE table_schema = 'PUBLIC' AND table_name IN ('ORDERS','ORDERS_DEV');
```

```text
TABLE_NAME   ACTIVE_BYTES  RETAINED_FOR_CLONE_BYTES
ORDERS         1,204,224                          0
ORDERS_DEV       262,144                  1,204,224   -- see note
```

`RETAINED_FOR_CLONE_BYTES` shows data that is no longer active in a table but is kept because a clone still refers to it. A forgotten clone can therefore pin old data and make a "dropped" table keep costing money.

### What gets cloned

| Object | Behavior |
|---|---|
| Table | Data and structure; privileges not copied by default |
| Schema / database | Recursively clones contained objects |
| Stage (internal) | Named internal stages are not cloned; external stages are |
| Streams | Cloned, with the offset as of clone time |
| Tasks | Cloned in suspended state |
| Pipes | Pipes referencing external stages are cloned (paused behavior depends on parameters) |
| Sequences, file formats, UDFs | Cloned |

Use `COPY GRANTS` to carry privileges across:

```sql
CREATE OR REPLACE TABLE sales.public.orders_dev CLONE sales.public.orders COPY GRANTS;
```

For schema or database clones, child objects keep their grants, but the clone container itself gets none from the source, so grant them to your dev role explicitly.

### Using clones for dev and test

A typical workflow when testing a risky migration:

```sql
CREATE DATABASE sales_test CLONE sales;
USE DATABASE sales_test;

-- Test the migration
ALTER TABLE public.orders ADD COLUMN channel STRING;
UPDATE public.orders SET channel = 'WEB';

-- Verify
SELECT channel, COUNT(*) FROM public.orders GROUP BY channel;

-- Done: discard
DROP DATABASE sales_test;
```

Python automation for per-pull-request environments:

```python
import snowflake.connector, os

def create_pr_env(pr_number: int, source_db: str = "SALES"):
    conn = snowflake.connector.connect(
        account=os.environ["SF_ACCOUNT"],
        user=os.environ["SF_USER"],
        authenticator="SNOWFLAKE_JWT",
        private_key_file=os.environ["SF_KEY_FILE"],
        role="CI_ROLE",
        warehouse="CI_WH",
    )
    db = f"{source_db}_PR_{pr_number}"
    cur = conn.cursor()
    cur.execute(f"CREATE OR REPLACE DATABASE {db} CLONE {source_db} "
                f"DATA_RETENTION_TIME_IN_DAYS = 1")
    cur.execute(f"GRANT USAGE ON DATABASE {db} TO ROLE DEV_ROLE")
    print("created", db)
    return db

def drop_pr_env(pr_number: int, source_db: str = "SALES"):
    ...
```

Clone limitations and gotchas:

- You need `SELECT` on a table, `USAGE` on schema objects such as sequences, and `OWNERSHIP`-like rights on the container being cloned for child objects.
- Cloning a table with history beyond the retention window fails (`AT` older than retention errors out).
- A clone cannot be created from a table that has been truncated in a way that removed needed history for the requested time.
- Data in external tables and Iceberg tables referencing external storage is not duplicated, since it is not Snowflake-managed storage.
- Cloned data inherits masking and row access policy attachments; check them for dev environments, since the dev role may now see real data.

## Combining the two: recovery runbook

1. Identify the damaging query ID from `QUERY_HISTORY` or `INFORMATION_SCHEMA.QUERY_HISTORY()`.
2. Clone the affected table with `BEFORE(STATEMENT => id)` into a side table.
3. Validate row counts and spot check.
4. `SWAP WITH` the live table or merge only the missing rows.
5. Drop the side table once the incident is closed.

```sql
SELECT query_id, user_name, query_text, start_time
FROM TABLE(sales.information_schema.query_history(
       END_TIME_RANGE_START => DATEADD('hour', -2, CURRENT_TIMESTAMP()),
       RESULT_LIMIT => 200))
WHERE query_type = 'DELETE'
ORDER BY start_time DESC;
```

## Key points
- Time Travel works because micro-partitions are immutable and old versions are retained for `DATA_RETENTION_TIME_IN_DAYS`.
- Use `BEFORE(STATEMENT => id)` to undo a bad DML; `AT(OFFSET)` and `AT(TIMESTAMP)` for relative or absolute points in time.
- Standard edition allows 1 day; Enterprise allows up to 90 days for permanent objects; transient and temporary objects max out at 1 day.
- `UNDROP` restores tables, schemas and databases within retention, but fails if a same-named object now exists.
- Fail-safe is a non-configurable 7 days after Time Travel, accessible only to Snowflake Support, and not available for transient or temporary tables.
- Clones are metadata-only at creation; storage grows as the clone or the source diverges.
- `RETAINED_FOR_CLONE_BYTES` reveals data kept alive only by a clone; drop stale clones to release it.
- Set short retention on high-churn staging data and monitor `TABLE_STORAGE_METRICS` to control Time Travel cost.
- Review masking policies and grants on clones used for dev and test.

## Quiz
Q: Which clause returns a table as it was immediately before a specific DELETE statement executed?
- [ ] `AT(STATEMENT => id)`
- [x] `BEFORE(STATEMENT => id)`
- [ ] `AT(OFFSET => 0)`
- [ ] `UNDROP TABLE`
Why: `BEFORE(STATEMENT)` excludes the effects of the named statement, which is what recovery needs.

Q: What is the maximum Time Travel retention for a permanent table on Enterprise edition?
- [ ] 1 day
- [ ] 7 days
- [x] 90 days
- [ ] 365 days
Why: Enterprise and higher editions allow 0 to 90 days for permanent objects.

Q: Who can recover data held in Fail-safe?
- [ ] Any user with the ACCOUNTADMIN role using `UNDROP`
- [ ] Any role using `AT(OFFSET)`
- [x] Only Snowflake Support, as a best-effort last resort
- [ ] Nobody; Fail-safe data is deleted immediately
Why: Fail-safe is not user accessible and cannot be queried or cloned.

Q: What does a zero-copy clone cost at the moment it is created?
- [ ] The same storage as the source
- [ ] Half the source storage
- [x] No additional storage, because it only references existing micro-partitions
- [ ] Compute credits proportional to table size
Why: Cloning copies metadata pointers, and new storage is only consumed as data diverges.

Q: A source table drops old rows but its clone still references them. Where does that storage show up?
- [ ] It is freed immediately
- [ ] In `FAILSAFE_BYTES` of the clone only
- [x] As `RETAINED_FOR_CLONE_BYTES`
- [ ] As internal stage storage
Why: Partitions that are inactive but referenced by a clone are counted as retained for clone.

Q: Why might you set `DATA_RETENTION_TIME_IN_DAYS = 0` on a staging table that is truncated and reloaded daily?
- [ ] To allow `UNDROP` to work
- [x] To avoid paying for Time Travel and Fail-safe storage of data you can rebuild
- [ ] To make queries faster
- [ ] To enable clustering
Why: High-churn data multiplies retained bytes, and rebuildable data does not need recovery.
