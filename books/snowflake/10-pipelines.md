<!-- part: Data engineering -->
# Pipelines: Streams, Tasks, Dynamic Tables and Procedures
> Snowflake has native building blocks for change capture, scheduling, declarative transformation and procedural logic, so a complete CDC pipeline can run without an external orchestrator.

## The building blocks

| Component | Role |
|---|---|
| Stream | Records row-level changes (inserts, updates, deletes) on a table or view since a consumption offset |
| Task | Runs a SQL statement, a stored procedure call or a script on a schedule or when a predecessor finishes |
| Task graph (DAG) | Tasks linked with `AFTER`, giving dependencies and a root schedule |
| Dynamic table | A declarative table defined by a query; Snowflake keeps it fresh within a target lag |
| Stored procedure | Procedural code (Snowflake Scripting, Python, Java, JavaScript, Scala) |
| UDF / UDTF | Scalar or table-returning functions callable from SQL |

```mermaid
flowchart LR
    A["Landing table (Snowpipe / COPY)"] --> B["Stream on landing"]
    B --> C["Task: MERGE"]
    C --> D["Silver table"]
    D --> E["Dynamic table: gold aggregate"]
    E --> F["BI / Streamlit"]
```

## Streams

A stream does not store data. It stores an **offset** (a version of the source table) and computes the delta between that offset and the current table version when queried. The offset advances only when the stream is consumed inside a DML transaction (`INSERT`, `MERGE`, `CREATE TABLE AS` and so on). Plain `SELECT` does not advance it.

### Stream types

| Type | Syntax | Captures | Use case |
|---|---|---|---|
| Standard (default) | `CREATE STREAM s ON TABLE t` | Inserts, updates, deletes (updates as a delete+insert pair) | Full CDC into a target |
| Append-only | `... APPEND_ONLY = TRUE` | Inserts only; deletes and updates on the table are ignored | Event/log tables where you only process new rows |
| Insert-only | `... INSERT_ONLY = TRUE` | Inserts only, for external tables and Iceberg tables | Files arriving in a data lake |

Standard streams add three metadata columns:

| Column | Meaning |
|---|---|
| `METADATA$ACTION` | `INSERT` or `DELETE` |
| `METADATA$ISUPDATE` | `TRUE` if the row is part of an update (a DELETE + INSERT pair) |
| `METADATA$ROW_ID` | Unique immutable id of the row |

```sql
CREATE OR REPLACE TABLE raw.customers (
  customer_id NUMBER, email STRING, tier STRING, updated_at TIMESTAMP_NTZ
);
CREATE OR REPLACE STREAM raw.customers_stream ON TABLE raw.customers;

INSERT INTO raw.customers VALUES
  (1,'ana@example.com','GOLD',  CURRENT_TIMESTAMP()),
  (2,'bo@example.com', 'SILVER',CURRENT_TIMESTAMP());

SELECT * FROM raw.customers_stream;
```

```text
CUSTOMER_ID  EMAIL            TIER    METADATA$ACTION  METADATA$ISUPDATE  METADATA$ROW_ID
1            ana@example.com  GOLD    INSERT           FALSE              a1f3...
2            bo@example.com   SILVER  INSERT           FALSE              c2d9...
```

Now an update and a delete:

```sql
UPDATE raw.customers SET tier = 'PLATINUM' WHERE customer_id = 1;
DELETE FROM raw.customers WHERE customer_id = 2;
SELECT customer_id, tier, METADATA$ACTION, METADATA$ISUPDATE FROM raw.customers_stream;
```

```text
CUSTOMER_ID  TIER      METADATA$ACTION  METADATA$ISUPDATE
1            PLATINUM  INSERT           FALSE
```

The stream shows the net change since the offset. Customer 2 was inserted and deleted inside the same window, so it nets to nothing. Customer 1 is shown as a plain insert because it was a new row relative to the offset. If the offset had already been advanced, the update would appear as a `DELETE` (old tier) plus an `INSERT` (new tier), both with `METADATA$ISUPDATE = TRUE`.

### Stale streams and the offset

A stream becomes **stale** if its offset falls outside the source table's retention window (or the extended window Snowflake automatically allows, up to 14 days, via `MAX_DATA_EXTENSION_TIME_IN_DAYS`). A stale stream must be recreated, and unconsumed changes are lost. Check `SHOW STREAMS` columns `stale` and `stale_after`. Consume streams regularly, even if just to drain them.

`SYSTEM$STREAM_HAS_DATA('raw.customers_stream')` returns a boolean cheaply and is used in task `WHEN` clauses.

**How it flows — stream offset and consumption**

```mermaid
flowchart LR
  T["Source table<br/>INSERT, UPDATE, DELETE"]:::data --> V["New table versions<br/>recorded in metadata"]:::step
  V --> S["Stream<br/>offset + delta since offset"]:::logic
  S --> R["SELECT on stream<br/>reads delta, offset unchanged"]:::output
  S --> C["DML consumes stream<br/>MERGE or INSERT SELECT"]:::step
  C --> A["Commit advances offset<br/>delta is emptied"]:::data
  S -.->|offset older than retention window| ST["Stream stale<br/>recreate, changes lost"]:::warn
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The stream stores only a position in the table's history. Reading it is free of side effects, while a committed DML that consumes it moves the position forward.

## Tasks

A task executes on a schedule (interval or cron) or after another task.

```sql
CREATE OR REPLACE TASK etl.merge_customers
  WAREHOUSE = etl_wh
  SCHEDULE  = '5 MINUTE'
  WHEN SYSTEM$STREAM_HAS_DATA('raw.customers_stream')
AS
MERGE INTO silver.customers t
USING (SELECT * FROM raw.customers_stream) s
   ON t.customer_id = s.customer_id
WHEN MATCHED AND s.METADATA$ACTION = 'DELETE' AND s.METADATA$ISUPDATE = FALSE
  THEN DELETE
WHEN MATCHED AND s.METADATA$ACTION = 'INSERT'
  THEN UPDATE SET t.email = s.email, t.tier = s.tier, t.updated_at = s.updated_at
WHEN NOT MATCHED AND s.METADATA$ACTION = 'INSERT'
  THEN INSERT (customer_id, email, tier, updated_at)
       VALUES (s.customer_id, s.email, s.tier, s.updated_at);

ALTER TASK etl.merge_customers RESUME;   -- tasks are created suspended
```

**How it flows — a task run with a stream condition**

```mermaid
flowchart TD
  TM["Schedule fires<br/>every 5 MINUTE"]:::input --> W{"SYSTEM$STREAM_HAS_DATA<br/>checked in cloud services"}:::logic
  W -->|false| SK["Run skipped<br/>warehouse stays off, no cost"]:::output
  W -->|true| WH["Warehouse resumes<br/>etl_wh"]:::step
  WH --> M["MERGE from stream<br/>into silver.customers"]:::step
  M --> OK{"Statement<br/>succeeded?"}:::logic
  OK -->|yes| ADV["Offset advances<br/>stream drained"]:::data
  OK -->|no| F["Rollback, offset unchanged<br/>retry next run"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The condition is checked before any compute starts, so empty runs are free. A failed merge rolls back and leaves the stream untouched for the next attempt.

The `WHEN` condition is evaluated by the cloud services layer without starting the warehouse, so idle schedules cost nothing. Task management needs `EXECUTE TASK` and, for serverless, `EXECUTE MANAGED TASK`, granted to the owner role.

### Serverless tasks

Omit `WAREHOUSE` and set an initial size hint. Snowflake-managed compute is sized automatically from run history, billed per second at the serverless rate.

```sql
CREATE OR REPLACE TASK etl.refresh_stats
  USER_TASK_MANAGED_INITIAL_WAREHOUSE_SIZE = 'XSMALL'
  SCHEDULE = 'USING CRON 0 2 * * * Europe/London'
AS
CALL etl.sp_refresh_stats();
```

Choose serverless for short, irregular, or unpredictable workloads. Use a user-managed warehouse when many tasks can share one warm warehouse, or when you want a hard size and a resource monitor.

### Task graphs (DAGs)

One root task carries the schedule. Children use `AFTER`.

```sql
CREATE OR REPLACE TASK etl.root_load
  WAREHOUSE = etl_wh
  SCHEDULE = 'USING CRON 0 * * * * UTC'
  ALLOW_OVERLAPPING_EXECUTION = FALSE
AS SELECT 1;

CREATE OR REPLACE TASK etl.t_customers WAREHOUSE = etl_wh AFTER etl.root_load
AS CALL etl.sp_load_customers();

CREATE OR REPLACE TASK etl.t_orders WAREHOUSE = etl_wh AFTER etl.root_load
AS CALL etl.sp_load_orders();

CREATE OR REPLACE TASK etl.t_gold WAREHOUSE = etl_wh
  AFTER etl.t_customers, etl.t_orders
AS CALL etl.sp_build_gold();

-- Resume children first, root last
ALTER TASK etl.t_gold RESUME;
ALTER TASK etl.t_orders RESUME;
ALTER TASK etl.t_customers RESUME;
ALTER TASK etl.root_load RESUME;
```

```mermaid
flowchart TD
    R["root_load (cron hourly)"] --> C["t_customers"]
    R --> O["t_orders"]
    C --> G["t_gold"]
    O --> G
```

Or resume the whole graph with `SELECT SYSTEM$TASK_DEPENDENTS_ENABLE('etl.root_load');`. Useful features: `SUSPEND_TASK_AFTER_NUM_FAILURES`, task return values (`SYSTEM$SET_RETURN_VALUE` and `SYSTEM$GET_PREDECESSOR_RETURN_VALUE`), `FINALIZE` tasks for cleanup/notification, and `CONFIG` parameters for graph-wide settings. Monitor with:

```sql
SELECT name, state, scheduled_time, completed_time, error_message
FROM TABLE(information_schema.task_history(
       SCHEDULED_TIME_RANGE_START => DATEADD('hour',-6,CURRENT_TIMESTAMP())))
ORDER BY scheduled_time DESC;
```

## Dynamic tables

A dynamic table is defined by a query and a `TARGET_LAG`. Snowflake computes refreshes incrementally when the query allows it, and falls back to a full refresh otherwise.

```sql
CREATE OR REPLACE DYNAMIC TABLE gold.daily_revenue
  TARGET_LAG = '15 minutes'
  WAREHOUSE  = etl_wh
  REFRESH_MODE = AUTO
AS
SELECT o.order_date::DATE AS day,
       c.tier,
       SUM(o.amount)      AS revenue,
       COUNT(*)           AS orders
FROM silver.orders o
JOIN silver.customers c USING (customer_id)
GROUP BY 1, 2;

SHOW DYNAMIC TABLES LIKE 'DAILY_REVENUE' IN SCHEMA gold;
SELECT * FROM TABLE(information_schema.dynamic_table_refresh_history(NAME => 'GOLD.DAILY_REVENUE'))
ORDER BY refresh_start_time DESC LIMIT 3;
```

```text
STATE      REFRESH_ACTION   REFRESH_TRIGGER  ROWS_INSERTED  ROWS_DELETED
SUCCEEDED  INCREMENTAL      SCHEDULED        42             40
SUCCEEDED  NO_DATA          SCHEDULED        0              0
```

**How it flows — dynamic table refresh**

```mermaid
flowchart LR
  SRC["Base tables<br/>silver.orders, silver.customers"]:::data --> CH{"Source changed<br/>and lag nearly reached?"}:::logic
  CH -->|no| ND["NO_DATA refresh<br/>almost free"]:::output
  CH -->|yes| M{"Query supports<br/>incremental refresh?"}:::logic
  M -->|yes| INC["INCREMENTAL<br/>process only changed rows"]:::step
  M -->|no| FUL["FULL refresh<br/>recompute whole query"]:::warn
  INC --> DT["Dynamic table<br/>gold.daily_revenue within TARGET_LAG"]:::data
  FUL --> DT
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Snowflake schedules refreshes to meet the target lag. It does only the changed rows when the query shape allows, and falls back to a full recompute otherwise.

`TARGET_LAG = DOWNSTREAM` lets an upstream dynamic table refresh only when a consumer needs it, so chains of tables can be tuned from the leaf.

| Question | Dynamic table | Streams + tasks |
|---|---|---|
| Style | Declarative (what) | Imperative (how) |
| Orchestration | Automatic dependency graph | You build it |
| Side effects, external calls | No | Yes (procedures, notifications) |
| Custom merge logic, SCD2 | Awkward | Natural |
| Cost visibility | Refresh history per table | Task history |

Rule of thumb: start with dynamic tables for analytical transforms; reach for streams and tasks when you need procedural control.

## Stored procedures in Snowflake Scripting

Snowflake Scripting is a SQL-based block language: `DECLARE`, `BEGIN`, `EXCEPTION`, `END`.

```sql
CREATE OR REPLACE PROCEDURE etl.sp_cleanup(retention_days NUMBER)
RETURNS STRING
LANGUAGE SQL
EXECUTE AS CALLER
AS
$$
DECLARE
  total_deleted NUMBER DEFAULT 0;
  cutoff        DATE   DEFAULT DATEADD('day', -:retention_days, CURRENT_DATE());
  c1 CURSOR FOR SELECT table_name FROM etl.cleanup_targets WHERE active = TRUE;
  tbl STRING;
  custom_error EXCEPTION (-20001, 'Retention too small');
BEGIN
  IF (retention_days < 7) THEN
    RAISE custom_error;
  END IF;

  FOR rec IN c1 DO
    tbl := rec.table_name;
    EXECUTE IMMEDIATE 'DELETE FROM ' || tbl || ' WHERE load_date < ''' || cutoff || '''';
    total_deleted := total_deleted + SQLROWCOUNT;
  END FOR;

  RETURN 'Deleted ' || total_deleted || ' rows before ' || cutoff;
EXCEPTION
  WHEN custom_error THEN
    RETURN 'Rejected: ' || SQLERRM;
  WHEN STATEMENT_ERROR THEN
    RETURN 'Failed: ' || SQLCODE || ' ' || SQLERRM;
  WHEN OTHER THEN
    RAISE;
END;
$$;

CALL etl.sp_cleanup(30);
```

```text
SP_CLEANUP
---------------------------------------
Deleted 18452 rows before 2026-11-18
```

Features shown: variables with `DEFAULT`, bind variable references with a colon (`:retention_days`), a cursor loop, a user-defined exception, `SQLROWCOUNT`, `SQLCODE`, `SQLERRM`, and `RAISE`. Other loop forms are `WHILE`, `REPEAT`, `LOOP` with `BREAK`/`CONTINUE`, and `FOR i IN 1 TO 10`. Use `RESULTSET` and `TABLE(RESULT_SCAN(...))` to return tabular data:

```sql
CREATE OR REPLACE PROCEDURE etl.sp_top_customers(n NUMBER)
RETURNS TABLE (customer_id NUMBER, revenue NUMBER)
LANGUAGE SQL
AS
$$
DECLARE res RESULTSET;
BEGIN
  res := (SELECT customer_id, SUM(amount) FROM silver.orders
          GROUP BY 1 ORDER BY 2 DESC LIMIT :n);
  RETURN TABLE(res);
END;
$$;
CALL etl.sp_top_customers(3);
```

`EXECUTE AS OWNER` (default) runs with the owner's rights; `EXECUTE AS CALLER` runs with the caller's. Prefer caller's rights for generic utilities, owner's rights for controlled elevation.

## Stored procedures in Python

Python procedures run inside Snowflake on a warehouse and receive a Snowpark `Session`.

```sql
CREATE OR REPLACE PROCEDURE etl.sp_load_quality_report(min_rows NUMBER)
RETURNS VARIANT
LANGUAGE PYTHON
RUNTIME_VERSION = '3.11'
PACKAGES = ('snowflake-snowpark-python')
HANDLER = 'run'
EXECUTE AS CALLER
AS
$$
import snowflake.snowpark as snowpark
from snowflake.snowpark.functions import col, count, lit

def run(session: snowpark.Session, min_rows: int) -> dict:
    tables = session.table("INFORMATION_SCHEMA.TABLES") \
        .filter(col("TABLE_SCHEMA") == "SILVER") \
        .select("TABLE_NAME", "ROW_COUNT").collect()
    report = {}
    for t in tables:
        status = "OK" if (t["ROW_COUNT"] or 0) >= min_rows else "LOW"
        report[t["TABLE_NAME"]] = {"rows": t["ROW_COUNT"], "status": status}
    return report
$$;

CALL etl.sp_load_quality_report(100);
```

```json
{"CUSTOMERS": {"rows": 5230, "status": "OK"}, "ORDERS": {"rows": 88, "status": "LOW"}}
```

## UDFs and UDTFs

```sql
-- SQL scalar UDF
CREATE OR REPLACE FUNCTION util.net_price(price NUMBER, tax_rate NUMBER)
RETURNS NUMBER AS 'price * (1 + tax_rate)';

-- SQL UDTF
CREATE OR REPLACE FUNCTION util.orders_for(cid NUMBER)
RETURNS TABLE (order_id NUMBER, amount NUMBER)
AS 'SELECT order_id, amount FROM silver.orders WHERE customer_id = cid';

SELECT util.net_price(100, 0.2);                       -- 120
SELECT * FROM TABLE(util.orders_for(1));

-- Python scalar UDF
CREATE OR REPLACE FUNCTION util.email_domain(e STRING)
RETURNS STRING
LANGUAGE PYTHON RUNTIME_VERSION = '3.11' HANDLER = 'f'
AS $$
def f(e):
    return e.split('@')[-1].lower() if e and '@' in e else None
$$;

-- Python UDTF: split text into rows
CREATE OR REPLACE FUNCTION util.tokenize(txt STRING)
RETURNS TABLE (token STRING, pos NUMBER)
LANGUAGE PYTHON RUNTIME_VERSION = '3.11' HANDLER = 'Tok'
AS $$
class Tok:
    def process(self, txt):
        for i, w in enumerate((txt or "").split()):
            yield (w, i)
$$;

SELECT t.* FROM TABLE(util.tokenize('late delivery again')) t;
```

```text
TOKEN     POS
late      0
delivery  1
again     2
```

Python UDFs have per-row overhead; use vectorized UDFs (Chapter 11) for numeric workloads.

## End-to-end CDC pipeline

Scenario: orders arrive in `raw.orders` via Snowpipe. We maintain `silver.orders` (current state, soft-deleting removed rows) and a gold dynamic table.

```sql
-- 1. Source and stream (append-only: Snowpipe only inserts)
CREATE TABLE raw.orders (
  order_id NUMBER, customer_id NUMBER, status STRING,
  amount NUMBER(12,2), op STRING,              -- 'I','U','D' from source CDC feed
  event_ts TIMESTAMP_NTZ
);
CREATE STREAM raw.orders_stream ON TABLE raw.orders APPEND_ONLY = TRUE;

-- 2. Target
CREATE TABLE silver.orders (
  order_id NUMBER PRIMARY KEY, customer_id NUMBER, status STRING,
  amount NUMBER(12,2), is_deleted BOOLEAN DEFAULT FALSE, updated_ts TIMESTAMP_NTZ
);

-- 3. Procedure: dedupe the batch (keep latest per key), then merge
CREATE OR REPLACE PROCEDURE etl.sp_merge_orders()
RETURNS STRING LANGUAGE SQL AS
$$
BEGIN
  MERGE INTO silver.orders t
  USING (
    SELECT * FROM raw.orders_stream
    QUALIFY ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY event_ts DESC) = 1
  ) s ON t.order_id = s.order_id
  WHEN MATCHED AND s.event_ts >= t.updated_ts AND s.op = 'D'
    THEN UPDATE SET is_deleted = TRUE, updated_ts = s.event_ts
  WHEN MATCHED AND s.event_ts >= t.updated_ts
    THEN UPDATE SET customer_id = s.customer_id, status = s.status,
                    amount = s.amount, is_deleted = FALSE, updated_ts = s.event_ts
  WHEN NOT MATCHED AND s.op <> 'D'
    THEN INSERT (order_id, customer_id, status, amount, updated_ts)
         VALUES (s.order_id, s.customer_id, s.status, s.amount, s.event_ts);
  RETURN 'merged ' || SQLROWCOUNT || ' rows';
END;
$$;

-- 4. Task triggered only when data exists
CREATE TASK etl.t_merge_orders
  WAREHOUSE = etl_wh SCHEDULE = '1 MINUTE'
  WHEN SYSTEM$STREAM_HAS_DATA('raw.orders_stream')
AS CALL etl.sp_merge_orders();
ALTER TASK etl.t_merge_orders RESUME;

-- 5. Gold layer as dynamic table
CREATE DYNAMIC TABLE gold.revenue_by_status
  TARGET_LAG = '5 minutes' WAREHOUSE = etl_wh
AS SELECT status, COUNT(*) AS orders, SUM(amount) AS revenue
   FROM silver.orders WHERE NOT is_deleted GROUP BY status;
```

**How it flows — end-to-end CDC pipeline**

```mermaid
flowchart LR
  P["Snowpipe loads<br/>raw.orders with op I, U, D"]:::input --> S["Append-only stream<br/>raw.orders_stream"]:::logic
  S --> T{"Task WHEN<br/>stream has data?"}:::logic
  T -->|no| I["Idle<br/>no compute"]:::output
  T -->|yes| D["Dedupe batch<br/>latest event_ts per order_id"]:::step
  D --> MG{"MERGE branch"}:::logic
  MG -->|op D| SD["Soft delete<br/>is_deleted = TRUE"]:::step
  MG -->|I or U| UP["Upsert row<br/>if event_ts is newer"]:::step
  SD --> SIL["silver.orders<br/>current state"]:::data
  UP --> SIL
  SIL --> G["Dynamic table gold<br/>lag 5 minutes"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Changes land, the stream exposes them, and a conditional task dedupes and merges them into the silver table. The gold dynamic table then keeps aggregates fresh.

Test it:

```sql
INSERT INTO raw.orders VALUES
 (1, 10, 'NEW',     50.00, 'I', '2026-12-18 10:00:00'),
 (1, 10, 'SHIPPED', 50.00, 'U', '2026-12-18 10:05:00'),
 (2, 11, 'NEW',     75.00, 'I', '2026-12-18 10:01:00'),
 (2, 11, 'NEW',     75.00, 'D', '2026-12-18 10:09:00');

EXECUTE TASK etl.t_merge_orders;
SELECT * FROM silver.orders ORDER BY order_id;
```

```text
ORDER_ID  CUSTOMER_ID  STATUS   AMOUNT  IS_DELETED  UPDATED_TS
1         10           SHIPPED  50.00   FALSE       2026-12-18 10:05:00
```

Order 2 was inserted then deleted in the same batch; dedupe kept the delete, and the `NOT MATCHED AND op <> 'D'` branch skipped it. Design notes: always dedupe the stream batch before `MERGE` (duplicate source keys produce nondeterministic merges), compare event timestamps to tolerate out-of-order data, and keep the merge idempotent.

## Key points
- A stream stores an offset, not data; it advances only when consumed in a committed DML statement.
- Standard streams show updates as DELETE+INSERT pairs with `METADATA$ISUPDATE`; append-only and insert-only streams track inserts only.
- Stale streams (offset beyond retention) must be recreated, so consume regularly.
- Use `WHEN SYSTEM$STREAM_HAS_DATA(...)` so tasks cost nothing when idle.
- Task graphs have one scheduled root; resume children before the root.
- Serverless tasks suit irregular workloads; user-managed warehouses suit dense, shared schedules.
- Dynamic tables are declarative and refresh incrementally within `TARGET_LAG`; use `DOWNSTREAM` lag for intermediate tables.
- Scripting procedures offer variables, cursors, loops and exceptions; Python procedures get a Snowpark session.
- Dedupe the stream batch before `MERGE` and make merge logic idempotent.

## Quiz
Q: What advances a stream's offset?
- [ ] Running `SELECT` on the stream
- [ ] Running `SHOW STREAMS`
- [x] Consuming it in a DML statement that commits, such as `MERGE` or `INSERT ... SELECT`
- [ ] Resuming the task
Why: Only committed DML that reads the stream moves the offset forward.

Q: Which stream type captures inserts only on an external table?
- [ ] Standard
- [ ] Append-only
- [x] Insert-only
- [ ] Dynamic
Why: Insert-only streams exist for external and Iceberg tables where file arrival means inserts.

Q: Why use `WHEN SYSTEM$STREAM_HAS_DATA(...)` on a task?
- [ ] It makes the task serverless
- [x] The condition is checked without starting the warehouse, so empty runs cost no compute
- [ ] It resets the stream
- [ ] It is required syntax
Why: Cloud services evaluates the condition, skipping warehouse startup when there is nothing to do.

Q: In which order should a task graph be resumed?
- [ ] Root first, then children
- [ ] Any order
- [x] Children first, root last
- [ ] Only the leaf tasks
Why: Resuming the root last prevents it from running before all dependents are enabled.

Q: What controls how stale a dynamic table's data may become?
- [ ] `DATA_RETENTION_TIME_IN_DAYS`
- [x] `TARGET_LAG`
- [ ] `SCHEDULE`
- [ ] `AUTO_SUSPEND`
Why: `TARGET_LAG` is the freshness goal that Snowflake meets by scheduling refreshes.

Q: Why dedupe a stream batch with `QUALIFY ROW_NUMBER()` before a `MERGE`?
- [ ] To make the stream faster
- [ ] MERGE does not support streams
- [x] Multiple source rows matching one target row make the merge nondeterministic or error
- [ ] It changes the stream's offset
Why: Several changes to the same key in one batch must be reduced to the latest state first.
