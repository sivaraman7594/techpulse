<!-- part: Foundations -->
# Semi-Structured Data

> Snowflake stores JSON, Avro, Parquet and similar data natively in VARIANT columns, lets you query it with path notation and FLATTEN, and can infer table schemas from staged files.

## The three types

| Type | Holds | Example literal |
|---|---|---|
| `VARIANT` | Any value: scalar, object, array, null. Up to 16 MB (larger on newer accounts) per value | `PARSE_JSON('{"a":1}')` |
| `OBJECT` | Key-value pairs (keys are strings, values are VARIANT) | `{'city':'Oslo'}::OBJECT` |
| `ARRAY` | Ordered list of VARIANT values | `[1,2,3]::ARRAY` |

A `VARIANT` column is the usual landing zone. On load, Snowflake parses the document and stores frequently occurring paths in a **columnar sub-structure** (when types are consistent), so filters on `v:customer.country` can prune and read only that column's data. This is why semi-structured access can approach relational speed, with caveats listed at the end.

```mermaid
flowchart LR
    F["JSON or Parquet file"] --> L["COPY INTO or Snowpipe"]
    L --> V["VARIANT column"]
    V --> Q1["Path notation: v:a.b"]
    V --> Q2["FLATTEN arrays"]
    Q1 --> R["Relational view"]
    Q2 --> R
```

## Setup: a landing table

```sql
CREATE OR REPLACE TABLE shop.core.events_raw (
    id      NUMBER AUTOINCREMENT,
    loaded  TIMESTAMP_NTZ DEFAULT CURRENT_TIMESTAMP(),
    payload VARIANT
);

INSERT INTO shop.core.events_raw (payload)
SELECT PARSE_JSON(column1) FROM VALUES
('{
  "event": "order_placed",
  "ts": "2026-03-01T10:15:00Z",
  "customer": {"id": 101, "name": "Ada", "address": {"city": "London", "zip": "N1 9GU"}, "tags": ["vip", "newsletter"]},
  "items": [
     {"sku": "A-100", "qty": 2, "price": 19.99},
     {"sku": "B-200", "qty": 1, "price": 5.50}
  ],
  "coupon": null
}'),
('{
  "event": "order_placed",
  "ts": "2026-03-01T11:40:00Z",
  "customer": {"id": 102, "name": "Bram", "address": {"city": "Utrecht"}, "tags": []},
  "items": [ {"sku": "A-100", "qty": 5, "price": 19.99} ],
  "coupon": "SPRING10"
}');
```

`PARSE_JSON` converts a string into VARIANT. Inserting a string literal directly would store a JSON *string*, not an object, a classic mistake. Verify with `TYPEOF`:

```sql
SELECT TYPEOF(payload), TYPEOF(payload:customer), TYPEOF(payload:items), TYPEOF(payload:coupon)
FROM shop.core.events_raw ORDER BY id LIMIT 1;
```

| TYPEOF(PAYLOAD) | TYPEOF(PAYLOAD:CUSTOMER) | TYPEOF(PAYLOAD:ITEMS) | TYPEOF(PAYLOAD:COUPON) |
|---|---|---|---|
| OBJECT | OBJECT | ARRAY | NULL_VALUE |

## Path notation and casting

Two equivalent syntaxes:

```sql
SELECT
  payload:event,                          -- colon then dot notation
  payload:customer.name,
  payload['customer']['address']['city'], -- bracket notation (needed for odd keys)
  payload:items[0].sku,                   -- array index (zero-based)
  GET_PATH(payload, 'customer.address.zip')
FROM shop.core.events_raw ORDER BY id;
```

| PAYLOAD:EVENT | PAYLOAD:CUSTOMER.NAME | city | PAYLOAD:ITEMS[0].SKU | GET_PATH |
|---|---|---|---|---|
| "order_placed" | "Ada" | "London" | "A-100" | "N1 9GU" |
| "order_placed" | "Bram" | "Utrecht" | "A-100" | NULL |

Note the **double quotes**: the result is still VARIANT. Always cast:

```sql
SELECT
  payload:customer.id::NUMBER                        AS customer_id,
  payload:customer.name::STRING                      AS name,
  payload:ts::TIMESTAMP_NTZ                          AS event_ts,
  payload:customer.address.city::STRING              AS city,
  payload:coupon::STRING                             AS coupon,
  TRY_TO_NUMBER(payload:customer.address.zip::STRING) AS zip_num
FROM shop.core.events_raw ORDER BY id;
```

| CUSTOMER_ID | NAME | EVENT_TS | CITY | COUPON | ZIP_NUM |
|---|---|---|---|---|---|
| 101 | Ada | 2026-03-01 10:15:00.000 | London | NULL | NULL |
| 102 | Bram | 2026-03-01 11:40:00.000 | Utrecht | SPRING10 | NULL |

Rules to remember:

- **Keys are case-sensitive** in paths: `payload:Customer` is NULL if the key is `customer`.
- A path that does not exist returns SQL `NULL`; a JSON `null` is the VARIANT null. Casting a JSON null to STRING yields SQL NULL. Use `IS_NULL_VALUE()` to distinguish them.
- Use `payload:"weird key"` or brackets for keys with spaces or dots.
- `::` casts; `AS_VARCHAR`, `AS_INTEGER` are strict variants that return NULL if the stored type differs.

```sql
SELECT payload:coupon IS NULL               AS sql_null,
       IS_NULL_VALUE(payload:coupon)        AS json_null,
       AS_VARCHAR(payload:customer.id)      AS strict_cast   -- id is a number, so NULL
FROM shop.core.events_raw ORDER BY id LIMIT 1;
```

| SQL_NULL | JSON_NULL | STRICT_CAST |
|---|---|---|
| FALSE | TRUE | NULL |

## FLATTEN and LATERAL

`FLATTEN` is a table function that explodes an array (or object) into one row per element. Output columns:

| Column | Meaning |
|---|---|
| `SEQ` | Sequence number of the input row |
| `KEY` | Key for objects, NULL for arrays |
| `PATH` | Path to the element |
| `INDEX` | Array index |
| `VALUE` | The element (VARIANT) |
| `THIS` | The element being flattened |

### One row per item

```sql
SELECT
  e.id,
  e.payload:customer.name::STRING AS customer,
  i.index                         AS line_no,
  i.value:sku::STRING             AS sku,
  i.value:qty::NUMBER             AS qty,
  i.value:price::NUMBER(8,2)      AS price,
  i.value:qty::NUMBER * i.value:price::NUMBER(8,2) AS line_total
FROM shop.core.events_raw e,
     LATERAL FLATTEN(INPUT => e.payload:items) i
ORDER BY e.id, i.index;
```

| ID | CUSTOMER | LINE_NO | SKU | QTY | PRICE | LINE_TOTAL |
|---|---|---|---|---|---|---|
| 1 | Ada | 0 | A-100 | 2 | 19.99 | 39.98 |
| 1 | Ada | 1 | B-200 | 1 | 5.50 | 5.50 |
| 2 | Bram | 0 | A-100 | 5 | 19.99 | 99.95 |

`LATERAL` lets the function reference columns from the preceding table in the `FROM` clause (the comma is an implicit lateral join; `TABLE(FLATTEN(...))` is the older form).

### Keeping rows with empty arrays: OUTER

By default, rows whose array is empty or missing disappear. Use `OUTER => TRUE` to keep them with NULLs.

```sql
SELECT e.id, t.value::STRING AS tag
FROM shop.core.events_raw e,
     LATERAL FLATTEN(INPUT => e.payload:customer.tags, OUTER => TRUE) t
ORDER BY e.id;
```

| ID | TAG |
|---|---|
| 1 | vip |
| 1 | newsletter |
| 2 | NULL |

Without `OUTER`, customer 2 would be absent from the result.

### Flatten an object (key/value pairs)

```sql
SELECT f.key, f.value::STRING AS value
FROM shop.core.events_raw e,
     LATERAL FLATTEN(INPUT => e.payload:customer.address) f
WHERE e.id = 1;
```

| KEY | VALUE |
|---|---|
| city | London |
| zip | N1 9GU |

### Recursive flatten

`RECURSIVE => TRUE` walks the whole document, handy for discovering the structure.

```sql
SELECT f.path, TYPEOF(f.value) AS t
FROM shop.core.events_raw e,
     LATERAL FLATTEN(INPUT => e.payload, RECURSIVE => TRUE) f
WHERE e.id = 1 AND TYPEOF(f.value) NOT IN ('OBJECT', 'ARRAY');
```

| PATH | T |
|---|---|
| event | VARCHAR |
| ts | VARCHAR |
| customer.id | INTEGER |
| customer.name | VARCHAR |
| customer.address.city | VARCHAR |
| items[0].sku | VARCHAR |
| coupon | NULL_VALUE |

(Abbreviated.) `FLATTEN(... PATH => 'customer')` restricts the starting point.

## Nested arrays

Suppose documents contain arrays inside arrays:

```sql
CREATE OR REPLACE TABLE shop.core.shipments AS
SELECT PARSE_JSON('{
  "order": 7,
  "parcels": [
    {"id": "P1", "lines": [{"sku":"A","qty":1},{"sku":"B","qty":2}]},
    {"id": "P2", "lines": [{"sku":"C","qty":4}]}
  ]
}') AS doc;

SELECT s.doc:order::NUMBER AS order_id,
       p.value:id::STRING  AS parcel,
       l.value:sku::STRING AS sku,
       l.value:qty::NUMBER AS qty
FROM shop.core.shipments s,
     LATERAL FLATTEN(INPUT => s.doc:parcels) p,
     LATERAL FLATTEN(INPUT => p.value:lines) l;
```

| ORDER_ID | PARCEL | SKU | QTY |
|---|---|---|---|
| 7 | P1 | A | 1 |
| 7 | P1 | B | 2 |
| 7 | P2 | C | 4 |

Chain one `LATERAL FLATTEN` per nesting level, each referencing the previous alias. Each level multiplies row counts, so filter early (see performance tips).

**How it flows — nested FLATTEN**

```mermaid
flowchart LR
  D["One document<br/>order 7"]:::data --> P["LATERAL FLATTEN parcels<br/>2 rows: P1, P2"]:::step
  P --> L["LATERAL FLATTEN lines<br/>P1 gives 2, P2 gives 1"]:::step
  L --> C["Cast with ::TYPE<br/>sku STRING, qty NUMBER"]:::logic
  C --> R["Relational rows<br/>3 rows: A, B, C"]:::output
  P -.->|empty array without OUTER| X["Parent row dropped"]:::warn
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each FLATTEN turns one nesting level into rows, so the row count multiplies per level. Parents with empty arrays vanish unless `OUTER => TRUE` is used.

## Constructing semi-structured values

### OBJECT_CONSTRUCT, ARRAY_CONSTRUCT, ARRAY_AGG

```sql
SELECT OBJECT_CONSTRUCT('id', customer_id, 'name', name, 'country', country) AS cust_json
FROM shop.core.customers
WHERE customer_id <= 2;
```

| CUST_JSON |
|---|
| {"country": "UK", "id": 1, "name": "Ada"} |
| {"country": "NL", "id": 2, "name": "Bram"} |

`OBJECT_CONSTRUCT` drops keys whose value is SQL NULL; use `OBJECT_CONSTRUCT_KEEP_NULL` to keep them. `OBJECT_CONSTRUCT(*)` builds an object from all columns of a row.

Rebuild a nested document from relational rows:

```sql
SELECT OBJECT_CONSTRUCT(
         'customer', c.name,
         'orders', ARRAY_AGG(OBJECT_CONSTRUCT('id', o.order_id, 'amount', o.amount))
                   WITHIN GROUP (ORDER BY o.order_id)
       ) AS doc
FROM shop.core.customers c JOIN shop.core.orders o USING (customer_id)
WHERE c.name = 'Ada'
GROUP BY c.name;
```

```json
{
  "customer": "Ada",
  "orders": [
    {"amount": 120, "id": 1},
    {"amount": 80.5, "id": 2},
    {"amount": 15, "id": 8}
  ]
}
```

### Modifying VARIANTs

```sql
SELECT OBJECT_INSERT(payload:customer, 'tier', 'gold')       AS with_tier,
       OBJECT_DELETE(payload:customer, 'tags')               AS without_tags,
       ARRAY_APPEND(payload:customer.tags, 'beta')           AS tags2,
       ARRAY_SIZE(payload:items)                             AS n_items,
       ARRAY_CONTAINS('vip'::VARIANT, payload:customer.tags) AS is_vip
FROM shop.core.events_raw WHERE id = 1;
```

| WITH_TIER | ... | TAGS2 | N_ITEMS | IS_VIP |
|---|---|---|---|---|
| {"address": {...}, "id": 101, "name": "Ada", "tags": [...], "tier": "gold"} | ... | ["vip","newsletter","beta"] | 2 | TRUE |

Other handy functions: `OBJECT_KEYS`, `ARRAY_SLICE`, `ARRAY_DISTINCT`, `ARRAY_INTERSECTION`, `ARRAYS_OVERLAP`, `STRIP_NULL_VALUE`, `TO_JSON`, `PARSE_XML`, `CHECK_JSON`.

```sql
SELECT CHECK_JSON('{"a":1,'), CHECK_JSON('{"a":1}');
```

| CHECK_JSON('{"A":1,') | CHECK_JSON('{"A":1}') |
|---|---|
| misplaced , (or similar message) | NULL |

`CHECK_JSON` returns NULL for valid JSON and an error message otherwise, which is good for quarantining bad rows with `TRY_PARSE_JSON`.

## Turning VARIANT into a relational view

A common pattern is a raw landing table plus a typed view or dynamic table:

```sql
CREATE OR REPLACE VIEW shop.core.v_order_lines AS
SELECT
  e.payload:customer.id::NUMBER       AS customer_id,
  e.payload:ts::TIMESTAMP_NTZ         AS event_ts,
  i.value:sku::STRING                 AS sku,
  i.value:qty::NUMBER                 AS qty,
  i.value:price::NUMBER(8,2)          AS price
FROM shop.core.events_raw e,
     LATERAL FLATTEN(INPUT => e.payload:items) i
WHERE e.payload:event::STRING = 'order_placed';

SELECT sku, SUM(qty) units, SUM(qty*price) revenue FROM shop.core.v_order_lines GROUP BY sku ORDER BY sku;
```

| SKU | UNITS | REVENUE |
|---|---|---|
| A-100 | 7 | 139.93 |
| B-200 | 1 | 5.50 |

For heavy use, materialize the typed result (a dynamic table or scheduled task) rather than re-flattening on every query.

## Schema detection with INFER_SCHEMA

For staged files with a self-describing schema (Parquet, Avro, ORC, and CSV/JSON with headers), Snowflake can infer column names and types.

```sql
CREATE OR REPLACE FILE FORMAT shop.core.ff_parquet TYPE = PARQUET;

CREATE OR REPLACE STAGE shop.core.lake
  URL = 'azure://acmelake.blob.core.windows.net/curated/'
  STORAGE_INTEGRATION = azure_int;

SELECT *
FROM TABLE(INFER_SCHEMA(
       LOCATION    => '@shop.core.lake/orders/',
       FILE_FORMAT => 'shop.core.ff_parquet'));
```

| COLUMN_NAME | TYPE | NULLABLE | EXPRESSION | FILENAMES | ORDER_ID |
|---|---|---|---|---|---|
| order_id | NUMBER(38, 0) | TRUE | $1:order_id::NUMBER(38, 0) | orders/part-0001.parquet | 0 |
| order_date | DATE | TRUE | $1:order_date::DATE | orders/part-0001.parquet | 1 |
| amount | NUMBER(12, 2) | TRUE | $1:amount::NUMBER(12, 2) | orders/part-0001.parquet | 2 |
| attrs | VARIANT | TRUE | $1:attrs::VARIANT | orders/part-0001.parquet | 3 |

Create a table directly from the inferred schema:

```sql
CREATE OR REPLACE TABLE shop.core.orders_pq
USING TEMPLATE (
  SELECT ARRAY_AGG(OBJECT_CONSTRUCT(*))
  FROM TABLE(INFER_SCHEMA(LOCATION => '@shop.core.lake/orders/', FILE_FORMAT => 'shop.core.ff_parquet'))
);
```

**How it flows — schema inference to typed table**

```mermaid
flowchart LR
  F["Staged Parquet files<br/>@lake/orders/"]:::input --> I["INFER_SCHEMA<br/>samples files for names and types"]:::logic
  I --> T["CREATE TABLE<br/>USING TEMPLATE"]:::step
  T --> TB["Typed table<br/>order_id, order_date, amount"]:::data
  F --> C["COPY INTO<br/>MATCH_BY_COLUMN_NAME"]:::step
  TB --> C
  C --> OK["Rows loaded<br/>column order irrelevant"]:::output
  I -.->|type differs outside sample| W["Load error or wrong type<br/>review generated DDL"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Inference reads a sample of the files and returns column definitions, which build the table. The load then matches file columns to table columns by name.

Then load with column-name matching, so column order in files stops mattering:

```sql
COPY INTO shop.core.orders_pq
FROM @shop.core.lake/orders/
FILE_FORMAT = (FORMAT_NAME = 'shop.core.ff_parquet')
MATCH_BY_COLUMN_NAME = CASE_INSENSITIVE;
```

Caveats: inference samples only a number of files (`MAX_FILE_COUNT`, `MAX_RECORDS_PER_FILE`); a column that is integer in the sample may be decimal elsewhere. Review generated DDL before production use. For CSV, add `PARSE_HEADER = TRUE` in the file format. **Schema evolution** can add columns automatically on load: `ALTER TABLE ... SET ENABLE_SCHEMA_EVOLUTION = TRUE` together with `MATCH_BY_COLUMN_NAME`.

## Querying Parquet and Avro in place

Staged files can be queried before loading. The file content appears as `$1` (a VARIANT object per row), with metadata columns available.

```sql
SELECT $1:order_id::NUMBER AS order_id,
       $1:amount::NUMBER(12,2) AS amount,
       METADATA$FILENAME AS file,
       METADATA$FILE_ROW_NUMBER AS row_no
FROM @shop.core.lake/orders/ (FILE_FORMAT => 'shop.core.ff_parquet', PATTERN => '.*2026-03.*[.]parquet')
LIMIT 3;
```

| ORDER_ID | AMOUNT | FILE | ROW_NO |
|---|---|---|---|
| 5001 | 59.90 | orders/2026-03-01/part-0001.parquet | 1 |
| 5002 | 12.00 | orders/2026-03-01/part-0001.parquet | 2 |
| 5003 | 240.00 | orders/2026-03-01/part-0001.parquet | 3 |

Avro behaves the same way (`TYPE = AVRO`); nested records become OBJECTs and arrays become ARRAYs. Notes:

- Parquet `DECIMAL` maps to NUMBER; timestamps may need `USE_LOGICAL_TYPE = TRUE` in the file format to be read as timestamps instead of integers.
- Avro unions become the non-null branch value.
- You may transform during `COPY INTO` (`SELECT $1:a, $1:b FROM @stage`) to avoid a second pass.

## Performance tips

1. **Cast and project early.** Extracting a few paths is cheap; selecting the whole `payload` forces reading the entire document.
2. **Keep types consistent.** The columnar sub-structure for a path is only used when it holds one type (mixed number/string values for the same key fall back to slower storage).
3. **Promote hot paths to real columns.** Filter columns, join keys and clustering keys should be typed columns, extracted at load (`COPY` transformation) or in a downstream table. Pruning on a VARIANT path is far weaker than on a typed column.
4. **Avoid huge documents.** Each VARIANT value is capped (16 MB by default); very wide, deep documents slow every query and defeat the sub-columnarization after about 200 elements per key in an array.
5. **Filter before FLATTEN** when possible; flattening multiplies rows, and each nested level multiplies again.
6. **Use `OUTER` deliberately**; it changes join semantics.
7. **Large NULL-filled sparse keys**: `OBJECT_CONSTRUCT` drops NULLs, saving space.
8. Consider the **search optimization service** on VARIANT paths for highly selective lookups (chapter 8).

```sql
-- good: filter on a typed column, flatten only the survivors
SELECT i.value:sku::STRING
FROM shop.core.events_typed e, LATERAL FLATTEN(INPUT => e.items) i
WHERE e.event_date = '2026-03-01' AND e.event = 'order_placed';
```

## Common mistakes

- Forgetting `::TYPE`, then comparing `payload:id = 101` against quoted strings.
- Inserting JSON text into a VARIANT without `PARSE_JSON` (results in a string value).
- Case mismatch in keys.
- Flattening in a view used by BI tools that issue many distinct queries.
- Treating `FLATTEN` as an inner join when you need all parents (missing `OUTER => TRUE`).

## Key points
- VARIANT holds any JSON-like value; OBJECT and ARRAY are typed containers of VARIANT.
- Use `col:path.sub[0]::TYPE` for access; paths are case-sensitive, and results need casting.
- `PARSE_JSON` and `TRY_PARSE_JSON` create VARIANTs from text; `OBJECT_CONSTRUCT` and `ARRAY_AGG` go the other way.
- `LATERAL FLATTEN` turns arrays and objects into rows; chain it for nested arrays and use `OUTER => TRUE` to keep empty parents.
- SQL NULL (missing path) differs from JSON null (`IS_NULL_VALUE`).
- `INFER_SCHEMA` plus `CREATE TABLE ... USING TEMPLATE` and `MATCH_BY_COLUMN_NAME` automate typed loading from Parquet, Avro and ORC.
- Staged files can be queried directly as `$1` with METADATA$ columns.
- For performance, extract hot fields into typed columns, keep types consistent and filter before flattening.

## Quiz
Q: What does `payload:customer.name` return without a cast?
- [ ] A VARCHAR
- [x] A VARIANT, displayed with double quotes for strings
- [ ] An OBJECT
- [ ] A SQL NULL
Why: Path expressions always yield VARIANT, so add `::STRING` for a native string.

Q: Which option keeps parent rows whose array is empty when flattening?
- [ ] RECURSIVE => TRUE
- [x] OUTER => TRUE
- [ ] MODE => 'ARRAY'
- [ ] LEFT FLATTEN
Why: OUTER => TRUE emits one row with NULLs for empty or missing arrays instead of dropping the parent.

Q: You run `INSERT INTO t(v) SELECT '{"a":1}'` into a VARIANT column. What is stored?
- [ ] An object with key a
- [ ] An error is raised
- [x] A JSON string value, not an object
- [ ] NULL
Why: Without PARSE_JSON the text is stored as a VARIANT string, so `v:a` returns NULL.

Q: How do you create a table whose columns come from staged Parquet files?
- [ ] CREATE TABLE ... AS FLATTEN
- [x] CREATE TABLE ... USING TEMPLATE with INFER_SCHEMA
- [ ] ALTER STAGE ... INFER
- [ ] COPY INTO ... CREATE
Why: INFER_SCHEMA returns column definitions that USING TEMPLATE turns into a table.

Q: Why promote frequently filtered JSON fields to typed columns?
- [ ] VARIANT columns cannot be filtered
- [ ] Typed columns use less compute for DDL
- [x] Typed columns give accurate micro-partition statistics for pruning and avoid parsing overhead
- [ ] VARIANT is deprecated
Why: Pruning and statistics work best on native typed columns, while VARIANT paths have weaker metadata.

Q: What distinguishes JSON null from a missing key in Snowflake?
- [ ] Nothing; both are SQL NULL in every context
- [x] A JSON null is a VARIANT null_value (IS_NULL_VALUE is TRUE), while a missing path yields SQL NULL
- [ ] JSON null is an empty string
- [ ] Missing keys raise errors
Why: The two states differ before casting, and IS_NULL_VALUE lets you detect an explicit JSON null.
