<!-- part: Foundations -->
# Snowflake SQL

> A hands-on tour of Snowflake's SQL dialect, from DDL and DML through window functions, QUALIFY, MERGE, PIVOT and rollups, with runnable samples and results.

All samples use this small retail schema. Run the setup once.

```sql
CREATE OR REPLACE DATABASE shop;
CREATE OR REPLACE SCHEMA shop.core;
USE SCHEMA shop.core;

CREATE OR REPLACE TABLE customers (
    customer_id NUMBER AUTOINCREMENT PRIMARY KEY,
    name        STRING NOT NULL,
    country     STRING,
    signup_date DATE
);

CREATE OR REPLACE TABLE orders (
    order_id    NUMBER,
    customer_id NUMBER,
    order_date  DATE,
    status      STRING,
    amount      NUMBER(10,2)
);

INSERT INTO customers (name, country, signup_date) VALUES
  ('Ada',   'UK', '2025-01-10'),
  ('Bram',  'NL', '2025-02-03'),
  ('Chen',  'SG', '2025-02-20'),
  ('Dana',  'NL', '2025-03-15'),
  ('Eli',   'US', '2025-04-01');

INSERT INTO orders VALUES
  (1, 1, '2026-01-05', 'SHIPPED',   120.00),
  (2, 1, '2026-01-20', 'SHIPPED',    80.50),
  (3, 2, '2026-01-22', 'CANCELLED',  45.00),
  (4, 2, '2026-02-02', 'SHIPPED',   310.00),
  (5, 3, '2026-02-10', 'SHIPPED',    60.25),
  (6, 3, '2026-02-11', 'PENDING',    99.99),
  (7, 4, '2026-02-15', 'SHIPPED',   200.00),
  (8, 1, '2026-03-01', 'SHIPPED',    15.00),
  (9, 2, '2026-03-04', 'SHIPPED',    75.00);
```

## DDL

### 1. Create, alter, drop

```sql
ALTER TABLE customers ADD COLUMN email STRING;
ALTER TABLE customers RENAME COLUMN email TO contact_email;
ALTER TABLE customers ALTER COLUMN name SET DATA TYPE VARCHAR(200);   -- widening allowed
ALTER TABLE customers DROP COLUMN contact_email;
```

Narrowing a type or changing between unrelated types is not allowed in place; use CTAS plus swap.

### 2. CREATE OR REPLACE, IF NOT EXISTS, CLONE, SWAP

```sql
CREATE TABLE IF NOT EXISTS audit_log (ts TIMESTAMP_NTZ, msg STRING);
CREATE TABLE orders_backup CLONE orders;
ALTER TABLE orders SWAP WITH orders_backup;       -- atomic exchange of two tables
```

### 3. CTAS and CREATE TABLE LIKE

```sql
CREATE OR REPLACE TABLE shipped_orders AS
SELECT * FROM orders WHERE status = 'SHIPPED';

CREATE TABLE orders_empty LIKE orders;           -- structure only
SELECT COUNT(*) FROM shipped_orders;
```

| COUNT(*) |
|---|
| 6 |

### 4. Views and secure views

```sql
CREATE OR REPLACE VIEW v_customer_totals AS
SELECT c.name, COUNT(o.order_id) AS orders, COALESCE(SUM(o.amount),0) AS total
FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id
GROUP BY c.name;

CREATE OR REPLACE SECURE VIEW v_customer_totals_s AS SELECT * FROM v_customer_totals;
```

Secure views hide definition and prevent optimizer tricks that could leak data; use them for sharing.

## DML

### 5. INSERT variants

```sql
INSERT INTO orders VALUES (10, 5, '2026-03-10', 'SHIPPED', 42.00);

INSERT INTO orders (order_id, customer_id, order_date, status, amount)
SELECT order_id + 100, customer_id, order_date, status, amount FROM orders WHERE order_id <= 2;

INSERT OVERWRITE INTO orders_empty SELECT * FROM orders WHERE status = 'PENDING';
```

Multi-table insert:

```sql
INSERT ALL
  WHEN amount >= 100 THEN INTO big_orders
  ELSE INTO small_orders
SELECT * FROM orders;
```

(Create `big_orders` and `small_orders` with `LIKE orders` first.)

### 6. UPDATE with a join

```sql
UPDATE orders o
SET status = 'ARCHIVED'
FROM customers c
WHERE o.customer_id = c.customer_id
  AND c.country = 'US';
```

If one target row matches several source rows, behavior is controlled by `ERROR_ON_NONDETERMINISTIC_UPDATE`.

### 7. DELETE and TRUNCATE

```sql
DELETE FROM orders WHERE order_id >= 100;
TRUNCATE TABLE orders_empty;
```

`TRUNCATE` is metadata-only (fast) and keeps Time Travel history; `DELETE` rewrites partitions.

## SELECT essentials

### 8. Filtering and sorting

```sql
SELECT order_id, amount
FROM orders
WHERE status = 'SHIPPED' AND amount BETWEEN 50 AND 250
ORDER BY amount DESC
LIMIT 3;
```

| ORDER_ID | AMOUNT |
|---|---|
| 7 | 200.00 |
| 1 | 120.00 |
| 2 | 80.50 |

Snowflake allows column aliases in `WHERE`, `GROUP BY` and `HAVING` (a convenient extension).

```sql
SELECT status, amount * 1.21 AS gross FROM orders WHERE gross > 100;
```

### 9. SELECT * EXCLUDE / RENAME / REPLACE

```sql
SELECT * EXCLUDE (customer_id) FROM orders WHERE order_id = 1;
SELECT * RENAME (amount AS total) FROM orders WHERE order_id = 1;
SELECT * REPLACE (UPPER(status) AS status) FROM orders WHERE order_id = 1;
```

### 10. GROUP BY ALL and ORDER BY ALL

```sql
SELECT customer_id, status, SUM(amount) AS total
FROM orders
GROUP BY ALL
ORDER BY ALL;
```

`GROUP BY ALL` groups by every non-aggregate expression in the select list.

## Joins

### 11. Inner, left, anti and semi joins

```sql
-- customers with no orders
SELECT c.name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;
```

| NAME |
|---|
| Eli |

```sql
-- semi join
SELECT name FROM customers c
WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.status = 'CANCELLED');
```

| NAME |
|---|
| Bram |

### 12. ASOF join (time-series matching)

```sql
CREATE OR REPLACE TABLE prices (sym STRING, ts TIMESTAMP_NTZ, px NUMBER(8,2));
CREATE OR REPLACE TABLE trades (sym STRING, ts TIMESTAMP_NTZ, qty NUMBER);
INSERT INTO prices VALUES ('ACME','2026-03-01 09:00:00',10.00),('ACME','2026-03-01 09:05:00',10.50);
INSERT INTO trades VALUES ('ACME','2026-03-01 09:03:00',100),('ACME','2026-03-01 09:07:00',50);

SELECT t.ts, t.qty, p.px
FROM trades t ASOF JOIN prices p
  MATCH_CONDITION (t.ts >= p.ts)
  ON t.sym = p.sym;
```

| TS | QTY | PX |
|---|---|---|
| 2026-03-01 09:03:00 | 100 | 10.00 |
| 2026-03-01 09:07:00 | 50 | 10.50 |

Each trade picks the latest price at or before its timestamp.

### 13. LATERAL joins and generators

```sql
SELECT d.dt
FROM (SELECT DATEADD(day, SEQ4(), '2026-03-01'::DATE) AS dt
      FROM TABLE(GENERATOR(ROWCOUNT => 5))) d;
```

`GENERATOR` creates rows for calendar tables and test data.

## CTEs

### 14. Chained CTEs

```sql
WITH shipped AS (
    SELECT * FROM orders WHERE status = 'SHIPPED'
),
per_customer AS (
    SELECT customer_id, SUM(amount) AS total FROM shipped GROUP BY customer_id
)
SELECT c.name, p.total
FROM per_customer p JOIN customers c USING (customer_id)
ORDER BY p.total DESC;
```

| NAME | TOTAL |
|---|---|
| Bram | 385.00 |
| Ada | 215.50 |
| Dana | 200.00 |
| Chen | 60.25 |

The optimizer may inline a CTE or reuse it as a shared subtree; it is not a guaranteed materialization.

### 15. Recursive CTE

```sql
CREATE OR REPLACE TABLE staff (id NUMBER, name STRING, manager_id NUMBER);
INSERT INTO staff VALUES (1,'Ceo',NULL),(2,'VP',1),(3,'Dev',2),(4,'Dev2',2);

WITH RECURSIVE chain (id, name, lvl, path) AS (
    SELECT id, name, 1, name FROM staff WHERE manager_id IS NULL
    UNION ALL
    SELECT s.id, s.name, c.lvl + 1, c.path || ' > ' || s.name
    FROM staff s JOIN chain c ON s.manager_id = c.id
)
SELECT * FROM chain ORDER BY lvl, id;
```

| ID | NAME | LVL | PATH |
|---|---|---|---|
| 1 | Ceo | 1 | Ceo |
| 2 | VP | 2 | Ceo > VP |
| 3 | Dev | 3 | Ceo > VP > Dev |
| 4 | Dev2 | 3 | Ceo > VP > Dev2 |

## Window functions and QUALIFY

### 16. ROW_NUMBER, RANK, DENSE_RANK

```sql
SELECT order_id, customer_id, amount,
       ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY amount DESC) AS rn,
       RANK()       OVER (PARTITION BY customer_id ORDER BY amount DESC) AS rk
FROM orders
ORDER BY customer_id, rn;
```

| ORDER_ID | CUSTOMER_ID | AMOUNT | RN | RK |
|---|---|---|---|---|
| 1 | 1 | 120.00 | 1 | 1 |
| 2 | 1 | 80.50 | 2 | 2 |
| 8 | 1 | 15.00 | 3 | 3 |
| 4 | 2 | 310.00 | 1 | 1 |
| 9 | 2 | 75.00 | 2 | 2 |

(Result truncated to the first five rows.)

### 17. QUALIFY: filter on window results

```sql
-- latest order per customer, no subquery
SELECT customer_id, order_id, order_date, amount
FROM orders
QUALIFY ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date DESC) = 1;
```

| CUSTOMER_ID | ORDER_ID | ORDER_DATE | AMOUNT |
|---|---|---|---|
| 1 | 8 | 2026-03-01 | 15.00 |
| 2 | 9 | 2026-03-04 | 75.00 |
| 3 | 6 | 2026-02-11 | 99.99 |
| 4 | 7 | 2026-02-15 | 200.00 |

`QUALIFY` is evaluated after window functions, in the order: FROM, WHERE, GROUP BY, HAVING, WINDOW, QUALIFY, DISTINCT, ORDER BY, LIMIT. It is also the cleanest deduplication tool:

**How it flows — top-1 per group with QUALIFY**

```mermaid
flowchart LR
  A["orders table<br/>9 rows, 4 customers"]:::data --> B["PARTITION BY customer_id<br/>one group per customer"]:::step
  B --> C["ORDER BY order_date DESC<br/>newest first inside group"]:::step
  C --> D["ROW_NUMBER()<br/>1, 2, 3 ... per group"]:::logic
  D --> E{"QUALIFY<br/>row number = 1?"}:::logic
  E -->|yes| F["Keep row<br/>latest order per customer"]:::output
  E -->|no| G["Discard row<br/>older orders"]:::warn
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The window function numbers rows inside each customer group, and QUALIFY keeps only number 1. That replaces a subquery wrapper.

```sql
DELETE FROM orders
WHERE order_id IN (
  SELECT order_id FROM orders
  QUALIFY ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY order_date DESC) > 1
);
```

### 18. LAG, LEAD and running totals

```sql
SELECT order_id, order_date, amount,
       LAG(amount) OVER (ORDER BY order_date, order_id)  AS prev_amount,
       SUM(amount) OVER (ORDER BY order_date, order_id
                         ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_total
FROM orders
WHERE status = 'SHIPPED'
ORDER BY order_date, order_id;
```

| ORDER_ID | ORDER_DATE | AMOUNT | PREV_AMOUNT | RUNNING_TOTAL |
|---|---|---|---|---|
| 1 | 2026-01-05 | 120.00 | NULL | 120.00 |
| 2 | 2026-01-20 | 80.50 | 120.00 | 200.50 |
| 4 | 2026-02-02 | 310.00 | 80.50 | 510.50 |
| 5 | 2026-02-10 | 60.25 | 310.00 | 570.75 |

### 19. Moving average and NTILE

```sql
SELECT order_id, amount,
       AVG(amount) OVER (ORDER BY order_date, order_id ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS mov_avg3,
       NTILE(3) OVER (ORDER BY amount) AS bucket
FROM orders;
```

### 20. FIRST_VALUE, LAST_VALUE, RATIO_TO_REPORT

```sql
SELECT customer_id, order_id, amount,
       FIRST_VALUE(amount) OVER (PARTITION BY customer_id ORDER BY order_date) AS first_amt,
       ROUND(RATIO_TO_REPORT(amount) OVER (PARTITION BY customer_id), 3) AS share
FROM orders;
```

## MERGE

### 21. Upsert from a staging table

```sql
CREATE OR REPLACE TABLE orders_delta (order_id NUMBER, customer_id NUMBER, order_date DATE, status STRING, amount NUMBER(10,2));
INSERT INTO orders_delta VALUES
  (6, 3, '2026-02-11', 'SHIPPED', 99.99),     -- status change
  (11, 4, '2026-03-12', 'PENDING', 30.00);    -- new row

MERGE INTO orders t
USING orders_delta s ON t.order_id = s.order_id
WHEN MATCHED AND t.status <> s.status THEN UPDATE SET t.status = s.status
WHEN NOT MATCHED THEN INSERT (order_id, customer_id, order_date, status, amount)
                      VALUES (s.order_id, s.customer_id, s.order_date, s.status, s.amount);
```

| number of rows inserted | number of rows updated | number of rows deleted |
|---|---|---|
| 1 | 1 | 0 |

### 22. MERGE with delete and source dedup

```sql
MERGE INTO orders t
USING (SELECT * FROM orders_delta
       QUALIFY ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY order_date DESC) = 1) s
ON t.order_id = s.order_id
WHEN MATCHED AND s.status = 'CANCELLED' THEN DELETE
WHEN MATCHED THEN UPDATE SET t.amount = s.amount
WHEN NOT MATCHED THEN INSERT VALUES (s.order_id, s.customer_id, s.order_date, s.status, s.amount);
```

Always dedupe the source on the join key; duplicates trigger nondeterministic-merge errors (or silently pick one if `ERROR_ON_NONDETERMINISTIC_MERGE=FALSE`).

**How it flows — MERGE upsert**

```mermaid
flowchart TD
  S["Source rows<br/>orders_delta"]:::input --> DD["Dedupe source<br/>QUALIFY ROW_NUMBER() = 1"]:::step
  DD --> J["Join on key<br/>t.order_id = s.order_id"]:::logic
  J --> M{"Target row<br/>found?"}:::logic
  M -->|yes, status CANCELLED| DEL["WHEN MATCHED<br/>DELETE row"]:::step
  M -->|yes, other| UPD["WHEN MATCHED<br/>UPDATE amount"]:::step
  M -->|no| INS["WHEN NOT MATCHED<br/>INSERT new row"]:::step
  DEL --> T["Target orders<br/>new micro-partitions, one atomic commit"]:::data
  UPD --> T
  INS --> T
  J -.->|several source rows match one target| ERR["Nondeterministic merge error"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each deduplicated source row is joined to the target and routed to delete, update or insert. All actions commit together, and duplicate source matches abort the statement.

## PIVOT and UNPIVOT

### 23. PIVOT

```sql
SELECT * FROM (
    SELECT customer_id, status, amount FROM orders
)
PIVOT (SUM(amount) FOR status IN ('SHIPPED', 'PENDING', 'CANCELLED'))
  AS p (customer_id, shipped, pending, cancelled)
ORDER BY customer_id;
```

| CUSTOMER_ID | SHIPPED | PENDING | CANCELLED |
|---|---|---|---|
| 1 | 215.50 | NULL | NULL |
| 2 | 385.00 | NULL | 45.00 |
| 3 | 60.25 | 99.99 | NULL |
| 4 | 200.00 | NULL | NULL |

Use `FOR status IN (ANY)` to pivot on all values dynamically.

### 24. UNPIVOT

```sql
CREATE OR REPLACE TABLE quarterly (product STRING, q1 NUMBER, q2 NUMBER, q3 NUMBER);
INSERT INTO quarterly VALUES ('Widget', 10, 20, 15), ('Gadget', 5, NULL, 8);

SELECT * FROM quarterly
UNPIVOT (units FOR quarter IN (q1, q2, q3))
ORDER BY product, quarter;
```

| PRODUCT | QUARTER | UNITS |
|---|---|---|
| Gadget | Q1 | 5 |
| Gadget | Q3 | 8 |
| Widget | Q1 | 10 |
| Widget | Q2 | 20 |
| Widget | Q3 | 15 |

`UNPIVOT` drops NULLs by default; add `INCLUDE NULLS` to keep them.

## Rollups and grouping sets

### 25. ROLLUP

```sql
SELECT c.country, o.status, SUM(o.amount) AS total
FROM orders o JOIN customers c USING (customer_id)
GROUP BY ROLLUP (c.country, o.status)
ORDER BY c.country, o.status;
```

| COUNTRY | STATUS | TOTAL |
|---|---|---|
| NL | CANCELLED | 45.00 |
| NL | SHIPPED | 585.00 |
| NL | NULL | 630.00 |
| SG | PENDING | 99.99 |
| SG | SHIPPED | 60.25 |
| SG | NULL | 160.24 |
| UK | SHIPPED | 215.50 |
| UK | NULL | 215.50 |
| NULL | NULL | 1005.74 |

### 26. CUBE, GROUPING SETS and GROUPING()

```sql
SELECT c.country, o.status, SUM(o.amount) total,
       GROUPING(c.country) AS g_country, GROUPING(o.status) AS g_status
FROM orders o JOIN customers c USING (customer_id)
GROUP BY CUBE (c.country, o.status);

SELECT c.country, o.status, SUM(o.amount)
FROM orders o JOIN customers c USING (customer_id)
GROUP BY GROUPING SETS ((c.country), (o.status), ());
```

`GROUPING()` returns 1 when the column is rolled up, which distinguishes a subtotal NULL from a real NULL.

## Sequences, identity and constraints

### 27. Sequences and identity columns

```sql
CREATE OR REPLACE SEQUENCE order_seq START = 1000 INCREMENT = 1;
SELECT order_seq.NEXTVAL, order_seq.NEXTVAL;
```

| NEXTVAL | NEXTVAL |
|---|---|
| 1000 | 1001 |

(Within one statement, each reference to `NEXTVAL` returns a distinct value per row and per reference.)

```sql
CREATE OR REPLACE TABLE invoices (
    id       NUMBER IDENTITY(1,1),        -- same as AUTOINCREMENT
    order_id NUMBER DEFAULT order_seq.NEXTVAL,
    note     STRING
);
INSERT INTO invoices (note) VALUES ('a'), ('b');
SELECT * FROM invoices;
```

| ID | ORDER_ID | NOTE |
|---|---|---|
| 1 | 1002 | a |
| 2 | 1003 | b |

Sequence values are unique but **not gap-free or strictly ordered** across parallel loads. Use `ORDER` on identity for ordered values (slower) only if you must.

### 28. Constraints are informational

```sql
CREATE OR REPLACE TABLE dept (id NUMBER PRIMARY KEY, name STRING UNIQUE);
INSERT INTO dept VALUES (1, 'Eng'), (1, 'Ops');   -- succeeds, duplicate key
SELECT COUNT(*) FROM dept;
```

| COUNT(*) |
|---|
| 2 |

On standard tables, only `NOT NULL` is enforced. PRIMARY KEY, UNIQUE and FOREIGN KEY are metadata that BI tools and the optimizer can use (with `RELY`), but they are not checked. Enforce integrity in your pipeline, or use hybrid tables when you need it.

```sql
ALTER TABLE orders ADD CONSTRAINT fk_cust FOREIGN KEY (customer_id)
  REFERENCES customers (customer_id) RELY;
```

## Useful functions

| Function | Purpose | Example result |
|---|---|---|
| `IFF(cond, a, b)` | Inline if | `IFF(5>3,'y','n')` = y |
| `NVL(a,b)` / `COALESCE(...)` | Null replacement | `NVL(NULL,0)` = 0 |
| `NULLIF(a,b)` | NULL if equal | |
| `ZEROIFNULL(x)` | Null to 0 | |
| `DATEADD(part, n, d)` | Add interval | `DATEADD(month,1,'2026-01-31')` = 2026-02-28 |
| `DATEDIFF(part, a, b)` | Difference in boundaries | |
| `DATE_TRUNC(part, d)` | Round down | |
| `TRY_CAST(x AS type)` | Cast or NULL | |
| `LISTAGG(x, ', ')` | String aggregation | |
| `ARRAY_AGG(x)` | Collect to array | |
| `SPLIT_PART(s, d, n)` | Nth token | |
| `REGEXP_SUBSTR` | Regex extract | |
| `MEDIAN`, `MODE`, `APPROX_COUNT_DISTINCT` | Statistics | |

### 29. IFF, CASE, NVL, DECODE

```sql
SELECT order_id,
       IFF(amount >= 100, 'large', 'small')                          AS size,
       CASE WHEN status = 'SHIPPED' THEN 1 WHEN status = 'PENDING' THEN 0 ELSE -1 END AS state,
       NVL(NULLIF(status, 'CANCELLED'), 'n/a')                       AS clean_status
FROM orders
WHERE order_id IN (1, 3, 6);
```

| ORDER_ID | SIZE | STATE | CLEAN_STATUS |
|---|---|---|---|
| 1 | large | 1 | SHIPPED |
| 3 | small | -1 | n/a |
| 6 | small | 0 | PENDING |

### 30. Dates: DATEADD, DATEDIFF, DATE_TRUNC, LAST_DAY

```sql
SELECT DATE_TRUNC('month', order_date) AS month,
       COUNT(*) orders,
       DATEDIFF(day, MIN(order_date), MAX(order_date)) AS span_days,
       LAST_DAY(MIN(order_date)) AS month_end
FROM orders
GROUP BY 1
ORDER BY 1;
```

| MONTH | ORDERS | SPAN_DAYS | MONTH_END |
|---|---|---|---|
| 2026-01-01 | 3 | 17 | 2026-01-31 |
| 2026-02-01 | 4 | 13 | 2026-02-28 |
| 2026-03-01 | 2 | 3 | 2026-03-31 |

(Row counts include the order added in sample 5 and the merged row, so your numbers may differ slightly.)

### 31. TRY_CAST and TRY_TO_DATE for dirty data

```sql
SELECT v,
       TRY_CAST(v AS NUMBER(10,2))        AS num,
       TRY_TO_DATE(v, 'YYYY-MM-DD')       AS dt
FROM VALUES ('42.50'), ('abc'), ('2026-03-05') t(v);
```

| V | NUM | DT |
|---|---|---|
| 42.50 | 42.50 | NULL |
| abc | NULL | NULL |
| 2026-03-05 | NULL | 2026-03-05 |

(`'2026-03-05'` cannot cast to a number, so NUM is NULL.) `TRY_` variants return NULL instead of failing the whole query, which is ideal for staging dirty files.

### 32. LISTAGG and ARRAY_AGG

```sql
SELECT c.name,
       LISTAGG(o.order_id, ', ') WITHIN GROUP (ORDER BY o.order_date) AS order_ids,
       ARRAY_AGG(o.amount) WITHIN GROUP (ORDER BY o.order_date)       AS amounts
FROM customers c JOIN orders o USING (customer_id)
GROUP BY c.name
ORDER BY c.name;
```

| NAME | ORDER_IDS | AMOUNTS |
|---|---|---|
| Ada | 1, 2, 8 | [120.00, 80.50, 15.00] |
| Bram | 3, 4, 9 | [45.00, 310.00, 75.00] |

`LISTAGG` output over 16 MB errors; use `ARRAY_AGG` and `ARRAY_SIZE` to check.

### 33. Top-N per group and conditional aggregation

```sql
SELECT country,
       COUNT_IF(status = 'SHIPPED')       AS shipped,
       SUM(IFF(status = 'SHIPPED', amount, 0)) AS shipped_amt,
       MAX_BY(c.name, o.amount)           AS biggest_buyer
FROM orders o JOIN customers c USING (customer_id)
GROUP BY country;
```

`MAX_BY(x, y)` returns `x` from the row with the largest `y`; `MIN_BY` is the inverse.

### 34. Sampling and approximate counts

```sql
SELECT * FROM orders SAMPLE (50);                       -- ~50% of rows
SELECT * FROM orders TABLESAMPLE BLOCK (10) REPEATABLE (7);
SELECT APPROX_COUNT_DISTINCT(customer_id) FROM orders;
```

### 35. Time Travel query and result scan

```sql
SELECT * FROM orders AT (OFFSET => -60*5);
SELECT * FROM orders BEFORE (STATEMENT => '01b2c3d4-0000-1234-0000-000000000001');

SHOW TABLES;
SELECT "name", "rows" FROM TABLE(RESULT_SCAN(LAST_QUERY_ID())) ORDER BY "rows" DESC;
```

`RESULT_SCAN` lets you query the output of the previous statement; note the quoted lower-case column names that `SHOW` produces.

## Scripting briefly

Snowflake Scripting adds variables, loops and exceptions in SQL.

```sql
EXECUTE IMMEDIATE $$
DECLARE
  total NUMBER;
BEGIN
  SELECT SUM(amount) INTO :total FROM shop.core.orders;
  IF (total > 1000) THEN
    RETURN 'big: ' || total;
  END IF;
  RETURN 'small: ' || total;
END;
$$;
```

## Common mistakes

- Expecting primary key violations on standard tables.
- Merging with duplicate source keys.
- Relying on `ORDER BY` inside a view or subquery to order outer results.
- Using `SELECT *` in views and then adding columns (the view column list is fixed at creation in some cases).
- Using `FLOAT` aggregates for money; use `NUMBER(p,s)`.
- Comparing `TIMESTAMP_NTZ` to `TIMESTAMP_LTZ` without remembering the implicit time zone conversion.

## Logical order of a query (diagram)

```mermaid
flowchart LR
  A["FROM and JOIN"] --> B["WHERE"]
  B --> C["GROUP BY"]
  C --> D["HAVING"]
  D --> E["Window functions"]
  E --> F["QUALIFY"]
  F --> G["SELECT list and DISTINCT"]
  G --> H["ORDER BY"]
  H --> I["LIMIT / FETCH"]
```

This is why `QUALIFY` can filter on `ROW_NUMBER()` while `WHERE` cannot: window functions are computed after `WHERE` and `HAVING`, and `QUALIFY` runs right after them. Snowflake also lets you reference a SELECT alias in `WHERE`, `GROUP BY` and `QUALIFY`, which most databases do not.

## Key points
- CTAS, CLONE, SWAP and `CREATE OR REPLACE` cover most DDL workflows; TRUNCATE is metadata-only.
- `QUALIFY` filters window results directly and is the idiomatic way to deduplicate or take top-N per group.
- `SELECT * EXCLUDE/RENAME/REPLACE` and `GROUP BY ALL` shorten wide-table SQL.
- `MERGE` needs a deduplicated source; combine matched update/delete and not-matched insert in one atomic statement.
- `PIVOT` and `UNPIVOT` reshape data; `ROLLUP`, `CUBE` and `GROUPING SETS` produce subtotals, with `GROUPING()` to tell them apart.
- Only NOT NULL is enforced on standard tables; PK, UNIQUE and FK are informational.
- Sequences and identity columns guarantee uniqueness, not gaplessness.
- `TRY_CAST`, `TRY_TO_DATE`, `IFF`, `NVL`, `LISTAGG`, `DATEADD` and `MAX_BY` are the everyday functions worth memorizing.

## Quiz
Q: What does QUALIFY do?
- [ ] Filters rows before grouping
- [x] Filters rows based on the result of window functions
- [ ] Qualifies column names with schema
- [ ] Enforces a constraint
Why: QUALIFY runs after window functions are computed, like HAVING does for aggregates.

Q: You insert two rows with the same PRIMARY KEY into a standard table. What happens?
- [ ] The second insert fails
- [ ] Both are rolled back
- [x] Both rows are inserted because the constraint is not enforced
- [ ] The second row overwrites the first
Why: Snowflake enforces only NOT NULL on standard tables; other constraints are informational.

Q: A MERGE fails with a nondeterministic-merge error. Most likely cause?
- [ ] The target has too many rows
- [ ] The warehouse is too small
- [x] Several source rows match the same target row
- [ ] Missing clustering key
Why: Duplicate matches on the join key make the action ambiguous, so deduplicate the source first.

Q: Which clause returns subtotals and a grand total for hierarchical columns?
- [ ] PARTITION BY
- [ ] PIVOT
- [x] GROUP BY ROLLUP
- [ ] SAMPLE
Why: ROLLUP adds progressively higher-level subtotals; CUBE adds all combinations.

Q: What does TRY_CAST('abc' AS NUMBER) return?
- [ ] 0
- [ ] An error
- [x] NULL
- [ ] 'abc'
Why: TRY_ functions return NULL when conversion fails rather than raising an error.

Q: How is `TRUNCATE TABLE` different from `DELETE FROM t`?
- [ ] TRUNCATE cannot be undone with Time Travel
- [x] TRUNCATE is a fast metadata operation that removes all rows without rewriting partitions
- [ ] DELETE is metadata-only
- [ ] They are identical
Why: TRUNCATE drops partition references in metadata, whereas DELETE rewrites micro-partitions.
