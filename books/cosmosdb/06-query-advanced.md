<!-- part: Querying & indexing -->
# Advanced Queries
> Intra-document joins, subqueries, aggregates, the built-in function library, spatial, full-text and vector search, and how to read query metrics to tune RU cost.

## Sample data

Container `shop`, partition key `/customerId`. Orders embed lines; products have arrays and locations.

```json
{
  "id": "o1", "customerId": "cust-1", "type": "order", "status": "shipped",
  "placedAt": "2026-03-01T10:00:00Z", "currency": "EUR",
  "lines": [
    { "sku": "KB-100", "name": "Keyboard", "qty": 1, "price": 79.90 },
    { "sku": "MS-200", "name": "Mouse",    "qty": 2, "price": 25.00 }
  ]
}
```

```json
{
  "id": "o2", "customerId": "cust-1", "type": "order", "status": "delivered",
  "placedAt": "2026-03-05T12:30:00Z", "currency": "EUR",
  "lines": [ { "sku": "KB-100", "name": "Keyboard", "qty": 1, "price": 79.90 } ]
}
```

```json
{
  "id": "o3", "customerId": "cust-2", "type": "order", "status": "placed",
  "placedAt": "2026-03-09T08:15:00Z", "currency": "USD",
  "lines": [
    { "sku": "MS-200", "name": "Mouse",   "qty": 4, "price": 27.00 },
    { "sku": "HD-300", "name": "Headset", "qty": 1, "price": 59.00 }
  ]
}
```

## JOIN: iterating arrays inside an item

In Cosmos DB, `JOIN` is a **self-join inside one item**: it produces the cross product of an item with the elements of one of its arrays. It never combines different items or containers. It is the way to "unnest".

**How it flows — JOIN unnests an array inside one item**

```mermaid
flowchart LR
  A["Item o1<br/>lines: KB-100, MS-200"]:::data --> B["JOIN l IN o.lines<br/>one row per array element"]:::step
  A2["Item o2<br/>lines: KB-100"]:::data --> B
  A3["Item o4<br/>lines: empty array"]:::data --> B
  B --> C{"WHERE filter<br/>on o and l"}:::logic
  C --> D["Rows: o1/KB-100, o1/MS-200, o2/KB-100<br/>3 rows from 2 items"]:::output
  B --> E["o4 produces no rows<br/>inner join behaviour"]:::warn
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The join multiplies each item by its array elements and never mixes different items. Items with an empty or missing array disappear from the output.

### 1. Flatten order lines

```sql
SELECT o.id AS orderId, l.sku, l.qty, l.price
FROM o
JOIN l IN o.lines
WHERE o.type = "order"
```

```json
[
  { "orderId": "o1", "sku": "KB-100", "qty": 1, "price": 79.9 },
  { "orderId": "o1", "sku": "MS-200", "qty": 2, "price": 25 },
  { "orderId": "o2", "sku": "KB-100", "qty": 1, "price": 79.9 },
  { "orderId": "o3", "sku": "MS-200", "qty": 4, "price": 27 },
  { "orderId": "o3", "sku": "HD-300", "qty": 1, "price": 59 }
]
```

Equivalent long form: `FROM o JOIN (SELECT VALUE l FROM l IN o.lines) l`. The short `JOIN l IN o.lines` is idiomatic. Three items (two orders with two lines, one with one) produce five rows.

### 2. Filter on the joined element

```sql
SELECT o.id, l.name, l.qty
FROM o JOIN l IN o.lines
WHERE l.sku = "MS-200" AND l.qty >= 2
```

```json
[ { "id": "o1", "name": "Mouse", "qty": 2 }, { "id": "o3", "name": "Mouse", "qty": 4 } ]
```

### 3. Line totals with an expression

```sql
SELECT o.id, l.sku, l.qty * l.price AS lineTotal
FROM o JOIN l IN o.lines
ORDER BY o.id
```

(Ordering by several properties such as `o.id, l.sku` would need a composite index; a single property does not.)

```json
[
  { "id": "o1", "sku": "KB-100", "lineTotal": 79.9 },
  { "id": "o1", "sku": "MS-200", "lineTotal": 50 },
  { "id": "o2", "sku": "KB-100", "lineTotal": 79.9 },
  { "id": "o3", "sku": "HD-300", "lineTotal": 59 },
  { "id": "o3", "sku": "MS-200", "lineTotal": 108 }
]
```

### 4. Multiple joins (cross product)

```sql
SELECT o.id, l.sku, t AS tag
FROM o
JOIN l IN o.lines
JOIN t IN o.tags
```

(This assumes orders also carry a `tags` array.) If an item has 3 lines and 4 tags the join emits 12 rows. Nested joins multiply: **cost grows with the product** of array sizes, so keep them small.

### 5. Inner join drops empty arrays

An item whose `lines` array is empty (or missing) produces **no rows** in a `JOIN`. That is inner-join behavior. To keep items with empty arrays, use a subquery with `ARRAY()` or `COUNT`.

## Subqueries

Subqueries must be **correlated** to the outer item (they work on a value of the current item) or be uncorrelated scalar expressions. Cosmos DB does not join across items with subqueries.

### 6. Scalar subquery: count lines

```sql
SELECT o.id,
       (SELECT VALUE COUNT(1) FROM l IN o.lines) AS lineCount
FROM o WHERE o.type = "order"
```

```json
[ { "id": "o1", "lineCount": 2 }, { "id": "o2", "lineCount": 1 }, { "id": "o3", "lineCount": 2 } ]
```

### 7. Subquery in WHERE with aggregate

```sql
SELECT o.id FROM o
WHERE (SELECT VALUE SUM(l.qty * l.price) FROM l IN o.lines) > 100
```

```json
[ { "id": "o1" }, { "id": "o3" } ]
```

o1 totals 129.90 and o3 totals 167; o2 (79.90) does not pass.

### 8. Aggregates inside an item with projection

```sql
SELECT o.id,
       (SELECT VALUE SUM(l.qty) FROM l IN o.lines) AS units,
       (SELECT VALUE MAX(l.price) FROM l IN o.lines) AS priciest
FROM o WHERE o.id = "o1"
```

```json
[ { "id": "o1", "units": 3, "priciest": 79.9 } ]
```

### 9. Subquery as a JOIN source with a filter

```sql
SELECT o.id, cheap.sku
FROM o
JOIN (SELECT VALUE l FROM l IN o.lines WHERE l.price < 30) cheap
```

```json
[ { "id": "o1", "sku": "MS-200" }, { "id": "o3", "sku": "MS-200" } ]
```

Filtering inside the join lets the engine drop elements early and is easier to read than a filter in the outer `WHERE`.

## EXISTS and ARRAY()

### 10. EXISTS

```sql
SELECT o.id FROM o
WHERE EXISTS (SELECT VALUE l FROM l IN o.lines WHERE l.sku = "HD-300")
```

```json
[ { "id": "o3" } ]
```

`EXISTS` returns an item once, not once per matching element: that is the difference from using `JOIN` (which duplicates the item per element).

### 11. NOT EXISTS

```sql
SELECT o.id FROM o
WHERE o.type = "order" AND NOT EXISTS (SELECT VALUE l FROM l IN o.lines WHERE l.qty > 1)
```

```json
[ { "id": "o2" } ]
```

### 12. ARRAY(): build an array from a subquery

```sql
SELECT o.id,
       ARRAY(SELECT VALUE l.sku FROM l IN o.lines) AS skus
FROM o WHERE o.type = "order"
```

```json
[
  { "id": "o1", "skus": ["KB-100", "MS-200"] },
  { "id": "o2", "skus": ["KB-100"] },
  { "id": "o3", "skus": ["MS-200", "HD-300"] }
]
```

### 13. Reshape array elements

```sql
SELECT o.id,
       ARRAY(SELECT l.sku, l.qty * l.price AS amount FROM l IN o.lines) AS items
FROM o WHERE o.id = "o3"
```

```json
[ { "id": "o3", "items": [ { "sku": "MS-200", "amount": 108 }, { "sku": "HD-300", "amount": 59 } ] } ]
```

Note that `ARRAY()` keeps items whose array is empty, returning `[]`.

## Aggregates and GROUP BY

Aggregate functions: `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`, plus `COUNT(1)` for item counts. They ignore undefined values.

### 14. Aggregate over the whole result

```sql
SELECT VALUE COUNT(1) FROM c WHERE c.type = "order"
```

```json
[ 3 ]
```

### 15. GROUP BY

```sql
SELECT o.status, COUNT(1) AS n
FROM o WHERE o.type = "order"
GROUP BY o.status
```

```json
[ { "status": "shipped", "n": 1 }, { "status": "delivered", "n": 1 }, { "status": "placed", "n": 1 } ]
```

### 16. Group over joined elements: revenue per SKU

```sql
SELECT l.sku, SUM(l.qty) AS units, SUM(l.qty * l.price) AS revenue
FROM o JOIN l IN o.lines
GROUP BY l.sku
```

```json
[
  { "sku": "KB-100", "units": 2,  "revenue": 159.8 },
  { "sku": "MS-200", "units": 6,  "revenue": 158 },
  { "sku": "HD-300", "units": 1,  "revenue": 59 }
]
```

**How it flows — GROUP BY with a HAVING-style filter**

```mermaid
flowchart LR
  A["Items in partition<br/>orders with lines"]:::data --> B["JOIN l IN o.lines<br/>one row per line"]:::step
  B --> C["GROUP BY o.currency<br/>bucket rows by key"]:::logic
  C --> D["Aggregate per group<br/>COUNT, SUM(qty * price)"]:::logic
  D --> E["Inner subquery result<br/>EUR 209.8, USD 167"]:::data
  E --> F["Outer WHERE g.revenue > 200<br/>replaces HAVING"]:::step
  F --> G["Result<br/>EUR group only"]:::output
  C -.->|cross-partition| H["SDK merges partial groups<br/>from each partition"]:::warn
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Rows are grouped and aggregated first, then the outer query filters the finished groups. That outer `WHERE` is how you express `HAVING`.

### 17. Group by two keys with HAVING-like filtering

The language has **no `HAVING`**. Wrap in a subquery:

```sql
SELECT VALUE g FROM (
  SELECT o.currency, COUNT(1) AS n, SUM(l.qty * l.price) AS revenue
  FROM o JOIN l IN o.lines
  GROUP BY o.currency
) g
WHERE g.revenue > 200
```

```json
[ { "currency": "EUR", "n": 3, "revenue": 209.8 } ]
```

EUR sums 79.9 + 50 + 79.9 over three lines; USD revenue is 167, below the filter, so it is excluded.

### 18. GROUP BY on a computed value (date bucket)

```sql
SELECT SUBSTRING(o.placedAt, 0, 7) AS month, COUNT(1) AS n, SUM(l.qty * l.price) AS revenue
FROM o JOIN l IN o.lines
GROUP BY SUBSTRING(o.placedAt, 0, 7)
```

```json
[ { "month": "2026-03", "n": 5, "revenue": 376.8 } ]
```

Notes on aggregation cost: aggregates over the index are cheap when the filter is selective and the property is indexed (the engine computes from the index without loading items for `COUNT`). `GROUP BY` requires loading items. Cross-partition `GROUP BY` is completed in the SDK; `GROUP BY` with `ORDER BY` is not supported together unless you use a subquery.

## Built-in functions

### String functions

| Function | Example | Result |
|---|---|---|
| `CONCAT(a, b, ...)` | `CONCAT("a", "-", "b")` | `"a-b"` |
| `LENGTH(s)` | `LENGTH("cosmos")` | `6` |
| `LOWER(s)` / `UPPER(s)` | `UPPER("pt")` | `"PT"` |
| `TRIM`, `LTRIM`, `RTRIM` | `TRIM("  x ")` | `"x"` |
| `SUBSTRING(s, start, len)` | `SUBSTRING("2026-03-01", 0, 4)` | `"2026"` |
| `LEFT(s, n)` / `RIGHT(s, n)` | `LEFT("abcdef", 3)` | `"abc"` |
| `REPLACE(s, find, repl)` | `REPLACE("a-b", "-", "_")` | `"a_b"` |
| `REPLICATE(s, n)` | `REPLICATE("ab", 2)` | `"abab"` |
| `REVERSE(s)` | `REVERSE("abc")` | `"cba"` |
| `INDEX_OF(s, sub)` | `INDEX_OF("hello", "l")` | `2` |
| `CONTAINS(s, sub [, ci])` | `CONTAINS("Hello", "ell")` | `true` |
| `STARTSWITH(s, p [, ci])` / `ENDSWITH` | `STARTSWITH("abc", "ab")` | `true` |
| `StringToArray`, `StringToObject`, `StringToNumber`, `StringToBoolean`, `StringToNull` | `StringToNumber("12")` | `12` |
| `ToString(x)` | `ToString(12)` | `"12"` |
| `StringJoin`/`STRING_JOIN` style via `ARRAY_TO_STRING` | `ARRAY_TO_STRING(["a","b"], ",")` | `"a,b"` |
| `REGEXMATCH(s, pattern [, mods])` | `REGEXMATCH("abc123", "[a-z]+\\d+")` | `true` |

Practical example: normalize email domain stats.

```sql
SELECT SUBSTRING(c.email, INDEX_OF(c.email, "@") + 1, 100) AS domain, COUNT(1) AS n
FROM c WHERE c.type = "customer"
GROUP BY SUBSTRING(c.email, INDEX_OF(c.email, "@") + 1, 100)
```

```json
[ { "domain": "example.com", "n": 2 } ]
```

### Math functions

| Function | Meaning |
|---|---|
| `ABS`, `CEILING`, `FLOOR`, `ROUND`, `TRUNC` | Rounding and sign |
| `SQRT`, `SQUARE`, `POWER(x, y)`, `EXP`, `LOG(x [, base])`, `LOG10` | Powers and logs |
| `SIGN`, `PI()` | Misc. |
| `SIN`, `COS`, `TAN`, `ASIN`, `ACOS`, `ATAN`, `ATN2`, `COT`, `DEGREES`, `RADIANS` | Trigonometry |
| `RAND()` | Random 0 to 1 (non-deterministic; not index friendly) |
| `IntBitAnd`, `IntBitOr`, `IntBitXor`, `IntBitNot`, `IntBitLeftShift`, `IntBitRightShift` | Bitwise |

```sql
SELECT ROUND(l.price * 1.23 * 100) / 100 AS gross FROM o JOIN l IN o.lines WHERE l.sku = "KB-100"
```

```json
[ { "gross": 98.28 }, { "gross": 98.28 } ]
```

### Array functions

| Function | Example | Result |
|---|---|---|
| `ARRAY_LENGTH(a)` | `ARRAY_LENGTH(o.lines)` | `2` |
| `ARRAY_CONTAINS(a, v [, partial])` | `ARRAY_CONTAINS(o.lines, {"sku":"KB-100"}, true)` | `true` |
| `ARRAY_CONCAT(a, b)` | `ARRAY_CONCAT([1], [2])` | `[1,2]` |
| `ARRAY_SLICE(a, start [, len])` | `ARRAY_SLICE([1,2,3], 1, 1)` | `[2]` |
| `SetIntersect(a, b)`, `SetUnion(a, b)` | `SetIntersect([1,2],[2,3])` | `[2]` |
| `CHOOSE(i, a, b, ...)` | `CHOOSE(2, "x", "y")` | `"y"` |
| `ARRAY_CONTAINS_ANY`, `ARRAY_CONTAINS_ALL` | `ARRAY_CONTAINS_ANY(c.tags, "gift", "bulk")` | `true`/`false` |

```sql
SELECT o.id, ARRAY_LENGTH(o.lines) AS n FROM o WHERE ARRAY_CONTAINS(o.lines, { "sku": "MS-200" }, true)
```

```json
[ { "id": "o1", "n": 2 }, { "id": "o3", "n": 2 } ]
```

### Type checking functions

| Function | True when |
|---|---|
| `IS_DEFINED(x)` | Property exists (even if null) |
| `IS_NULL(x)` | Value is JSON null |
| `IS_BOOL`, `IS_NUMBER`, `IS_STRING`, `IS_ARRAY`, `IS_OBJECT` | Matching type |
| `IS_PRIMITIVE(x)` | null, boolean, number or string |
| `IS_FINITE_NUMBER(x)` | Number, not NaN or infinity |

### Date and time functions

Dates are strings (ISO 8601) or numbers (epoch); functions interpret UTC.

| Function | Example | Result |
|---|---|---|
| `GetCurrentDateTime()` | | `"2026-12-18T09:30:00.1234567Z"` |
| `GetCurrentTimestamp()` | | epoch ms, e.g. `1797586200000` |
| `GetCurrentTicks()` | | 100 ns ticks since epoch |
| `DateTimeAdd(part, n, dt)` | `DateTimeAdd("dd", -7, GetCurrentDateTime())` | seven days ago |
| `DateTimeDiff(part, a, b)` | `DateTimeDiff("dd", "2026-03-01T00:00:00Z", "2026-03-09T00:00:00Z")` | `8` |
| `DateTimePart(part, dt)` | `DateTimePart("mm", "2026-03-09T08:15:00Z")` | `3` |
| `DateTimeFromParts(y, m, d, ...)` | `DateTimeFromParts(2026, 3, 9)` | `"2026-03-09T00:00:00.0000000Z"` |
| `DateTimeBin(dt, part, n)` | `DateTimeBin("2026-03-09T08:15:00Z", "hh", 6)` | `"2026-03-09T06:00:00.0000000Z"` |
| `TicksToDateTime`, `TimestampToDateTime`, `DateTimeToTicks`, `DateTimeToTimestamp` | conversions | |

Orders in the last 30 days, grouped by week-ish bin:

```sql
SELECT DateTimeBin(o.placedAt, "dd", 7) AS bucket, COUNT(1) AS n
FROM o
WHERE o.placedAt >= DateTimeAdd("dd", -30, GetCurrentDateTime())
GROUP BY DateTimeBin(o.placedAt, "dd", 7)
```

```json
[ { "bucket": "2026-03-05T00:00:00.0000000Z", "n": 2 } ]
```

Tip: `GetCurrentDateTime()` is evaluated once per query, so ranges comparing `placedAt` to it can use the range index.

### Spatial functions

GeoJSON points are `{ "type": "Point", "coordinates": [longitude, latitude] }` (note: longitude first). Needs a spatial index to be fast (chapter 7).

| Function | Purpose |
|---|---|
| `ST_DISTANCE(a, b)` | Distance in meters |
| `ST_WITHIN(a, polygon)` | Point inside polygon |
| `ST_INTERSECTS(a, b)` | Shapes intersect |
| `ST_ISVALID`, `ST_ISVALIDDETAILED` | Validate GeoJSON |
| `ST_AREA(polygon)` | Area in square meters |

Store:

```json
{ "id": "store-1", "type": "store", "city": "Lisbon", "location": { "type": "Point", "coordinates": [-9.1393, 38.7223] } }
```

```json
{ "id": "store-2", "type": "store", "city": "Porto", "location": { "type": "Point", "coordinates": [-8.6291, 41.1579] } }
```

Stores within 50 km of a point (Lisbon centre) with the distance:

```sql
SELECT s.city,
       ROUND(ST_DISTANCE(s.location, { "type": "Point", "coordinates": [-9.15, 38.72] })) AS meters
FROM s
WHERE s.type = "store"
  AND ST_DISTANCE(s.location, { "type": "Point", "coordinates": [-9.15, 38.72] }) < 50000
```

```json
[ { "city": "Lisbon", "meters": 1295 } ]
```

Polygon test:

```sql
SELECT s.city FROM s
WHERE ST_WITHIN(s.location, {
  "type": "Polygon",
  "coordinates": [[[-9.5, 38.5], [-8.9, 38.5], [-8.9, 39.0], [-9.5, 39.0], [-9.5, 38.5]]]
})
```

```json
[ { "city": "Lisbon" } ]
```

Polygons must follow the right-hand rule (counter-clockwise exterior ring in the GeoJSON of Cosmos DB's convention) and close the ring.

## Full-text search

Full-text search (an index-backed capability introduced in 2025) tokenizes, stems and ranks text. You declare a **full-text policy** on the container and a **full-text index** on the path (chapter 7), then use:

| Function | Purpose |
|---|---|
| `FullTextContains(path, "term")` | Term present (filter) |
| `FullTextContainsAll(path, "t1", "t2")` | All terms present |
| `FullTextContainsAny(path, "t1", "t2")` | Any term present |
| `FullTextScore(path, "t1", "t2")` | BM25 relevance score, used in `ORDER BY RANK` |
| `RRF(score1, score2, ...)` | Reciprocal Rank Fusion to blend scores (hybrid search) |

Container policy fragment:

```json
{
  "defaultLanguage": "en-US",
  "fullTextPaths": [ { "path": "/description", "language": "en-US" } ]
}
```

Product:

```json
{ "id": "p1", "type": "product", "name": "Trail Shoe", "description": "Lightweight waterproof trail running shoe with grippy sole" }
```

```sql
SELECT TOP 5 p.id, p.name
FROM p
WHERE FullTextContainsAll(p.description, "waterproof", "running")
ORDER BY RANK FullTextScore(p.description, "grippy", "lightweight")
```

```json
[ { "id": "p1", "name": "Trail Shoe" } ]
```

`ORDER BY RANK` is only valid with `FullTextScore` or `RRF`, and requires `TOP` or `OFFSET LIMIT`.

## Vector search

Store embeddings as arrays of numbers next to the data, declare a **vector embedding policy** (dimensions, data type, distance function) and a **vector index** (flat, quantizedFlat or diskANN), then order by `VectorDistance`.

Item:

```json
{
  "id": "doc-1", "tenantId": "t1", "type": "chunk",
  "text": "Reset your password from the account page",
  "embedding": [0.0123, -0.0441, 0.0907, 0.0311]
}
```

(Real embeddings have hundreds or thousands of dimensions, for example 1,536.)

```sql
SELECT TOP 3 c.id, c.text,
       VectorDistance(c.embedding, @queryVector) AS score
FROM c
WHERE c.tenantId = "t1"
ORDER BY VectorDistance(c.embedding, @queryVector)
```

```json
[
  { "id": "doc-1", "text": "Reset your password from the account page", "score": 0.9132 },
  { "id": "doc-8", "text": "Change your email address", "score": 0.7120 },
  { "id": "doc-3", "text": "Delete your account", "score": 0.6034 }
]
```

For cosine and dot product, larger scores mean more similar and the engine sorts descending automatically; for Euclidean distance smaller is closer.

```csharp
var q = new QueryDefinition(
  "SELECT TOP 3 c.id, c.text, VectorDistance(c.embedding, @v) AS score FROM c ORDER BY VectorDistance(c.embedding, @v)")
  .WithParameter("@v", queryEmbedding);   // float[]
```

Hybrid search with RRF combines full-text and vector ranks:

```sql
SELECT TOP 10 c.id, c.text
FROM c
ORDER BY RANK RRF(
  FullTextScore(c.text, "password", "reset"),
  VectorDistance(c.embedding, @v))
```

Options of `VectorDistance(vec1, vec2, bruteForce, options)`: pass `true` to force an exact scan; the options object can set `distanceFunction`, `dataType`, `searchListSizeMultiplier` (DiskANN accuracy versus RU trade-off).

```mermaid
flowchart LR
    Q["User question"] --> E["Embedding model"]
    E --> V["Query vector"]
    V --> S["VectorDistance + ORDER BY in Cosmos DB"]
    S --> R["Top K chunks"]
    R --> L["LLM prompt with context"]
```

## Query metrics and RU tuning

Ask for metrics when developing queries:

```csharp
var opts = new QueryRequestOptions { PopulateIndexMetrics = true };
var it = container.GetItemQueryIterator<dynamic>(
    new QueryDefinition("SELECT * FROM c WHERE c.status = 'shipped' ORDER BY c.placedAt DESC"),
    requestOptions: opts);
var page = await it.ReadNextAsync();
Console.WriteLine(page.RequestCharge);
Console.WriteLine(page.IndexMetrics);   // recommends missing composite indexes
```

Typical server metrics (`x-ms-documentdb-query-metrics`):

| Metric | Meaning | Red flag |
|---|---|---|
| `retrievedDocumentCount` | Items loaded from storage | Much larger than `outputDocumentCount` means the filter was not index-served |
| `outputDocumentCount` | Items returned | |
| `indexHitDocumentCount` | Items matched by the index | Equals retrieved for a perfect index hit |
| `indexLookupTimeInMs` | Time in the index | High with big ranges |
| `documentLoadTimeInMs` | Time reading items | High: project fewer fields, shrink items |
| `queryPreparationTimes` | Compile time | High: use parameters |
| `RequestCharge` | RU | The number to optimize |

Index metrics example:

```json
{
  "UtilizedIndexes": { "SingleIndexes": [ { "IndexSpec": "/status/?" } ] },
  "PotentialIndexes": { "CompositeIndexes": [ { "IndexSpecs": ["/status ASC", "/placedAt DESC"] } ] }
}
```

The `PotentialIndexes` section directly tells you which composite index to add.

**How it flows — tuning a slow query**

```mermaid
flowchart LR
  A["Slow or costly query<br/>ORDER BY status, placedAt"]:::input --> B["Run with PopulateIndexMetrics<br/>read RequestCharge"]:::step
  B --> C{"retrievedDocumentCount<br/>much above output count?"}:::logic
  C -->|no| D["Index served the filter<br/>check payload and projection"]:::output
  C -->|yes, scan| E["Read PotentialIndexes<br/>status ASC, placedAt DESC"]:::logic
  E --> F["Add composite index<br/>online reindex runs"]:::data
  F --> G["Re-run query<br/>RU 400 down to 8"]:::step
  G --> H{"Write RU still<br/>acceptable?"}:::logic
  H -->|no| I["Remove unneeded indexes"]:::warn
  H -->|yes| D
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Measure first, let the index metrics name the missing index, add it, then measure again and also check that write cost did not climb too far.

### Tuning checklist with measured effect

| Change | Before | After |
|---|---|---|
| Add partition key filter to a 10-partition query | ~30 RU | ~3 RU |
| Replace `SELECT *` with 3 projected fields on 5 KB items (100 rows) | ~60 RU (same load) | ~60 RU, but 85% less payload |
| Add composite index for `ORDER BY status, placedAt` | ~400 RU (scan) | ~8 RU |
| Replace `CONTAINS(c.name, "x")` by `STARTSWITH` | ~120 RU | ~6 RU |
| Replace `LOWER(c.email) = @e` by normalizing on write | ~200 RU | ~3 RU |
| Replace point query by `ReadItemAsync` | ~3 RU | 1 RU |
| Avoid `OFFSET 5000 LIMIT 20` in favour of continuation | ~170 RU | ~4 RU |

Functions applied to the property side (`LOWER(c.email)`, `UPPER`, `SUBSTRING`) generally prevent index seeks; store a normalized copy instead. System functions that **can** use the index: `STARTSWITH`, `ENDSWITH` (partly), `ARRAY_CONTAINS`, `ST_DISTANCE` and `ST_WITHIN` with spatial index, range comparisons, `IS_DEFINED`, `IS_NULL` and others on indexed paths.

### Common pitfalls

- Using `JOIN` and expecting one row per item: it produces one row per array element.
- Assuming `GROUP BY` plus `ORDER BY` works in the same query level: sort in a subquery wrapper.
- Using `UDF` where a built-in works: UDFs run in a JavaScript sandbox and never use the index.
- Querying without a `type` filter in a mixed-entity container, then paying to load unrelated items.
- Not setting `MaxItemCount`/continuation in APIs, so one call tries to return a large result.

## Key points
- `JOIN` in Cosmos DB is an intra-item cross product with an array; it never joins items or containers.
- Use `EXISTS` to test array membership without duplicating items, and `ARRAY(subquery)` to reshape arrays while keeping empty ones.
- There is no `HAVING`; wrap a `GROUP BY` query in a subquery and filter the outer level.
- Aggregates are cheapest when served by the index; `GROUP BY` loads items and cross-partition results are merged in the SDK.
- Spatial functions use GeoJSON with longitude first and need a spatial index for performance.
- Full-text functions (`FullTextContains`, `FullTextScore`, `RRF`) and `VectorDistance` require policies and indexes declared on the container.
- Function calls on the property side such as `LOWER(c.email)` bypass indexes; normalize data at write time.
- Request `IndexMetrics` and query metrics while developing; compare `retrievedDocumentCount` to `outputDocumentCount` to spot scans.
- Always optimize the RU charge, not just latency: it drives your bill.

## Quiz
Q: What does `FROM o JOIN l IN o.lines` produce for an item whose `lines` array is empty?
- [ ] One row with `l` undefined
- [x] No rows for that item
- [ ] An error
- [ ] One row with `l` null
Why: The intra-item JOIN behaves as an inner join over array elements, so an empty array yields nothing.

Q: How do you filter groups after `GROUP BY` since `HAVING` does not exist?
- [ ] Use `WHERE` after `GROUP BY`
- [ ] Use `FILTER`
- [x] Wrap the grouped query in a subquery and apply `WHERE` to the outer query
- [ ] Use a UDF
Why: The language lacks `HAVING`, so you filter the subquery result.

Q: Which is the difference between `EXISTS` and a `JOIN` for checking that an order contains a SKU?
- [ ] EXISTS cannot use filters
- [x] EXISTS returns the order once, while JOIN returns one row per matching element
- [ ] JOIN is always cheaper
- [ ] EXISTS only works on strings
Why: JOIN multiplies rows by matching elements, while EXISTS is a boolean test per item.

Q: In a GeoJSON point for `ST_DISTANCE`, what is the coordinate order?
- [ ] [latitude, longitude]
- [x] [longitude, latitude]
- [ ] [x, y, z] in meters
- [ ] [city, country]
Why: GeoJSON puts longitude first.

Q: Why is `WHERE LOWER(c.email) = @e` expensive?
- [ ] LOWER is deprecated
- [ ] It forces strong consistency
- [x] A function on the property cannot use the index seek, so items are scanned
- [ ] It makes the query cross-partition
Why: The index stores the raw values; storing a normalized email on write lets the equality use the index.

Q: Which query clause is required to rank results by `VectorDistance`?
- [ ] GROUP BY
- [ ] HAVING
- [x] ORDER BY VectorDistance(...) together with TOP or LIMIT
- [ ] JOIN
Why: Vector search sorts by distance and bounds the result with TOP (or OFFSET LIMIT).
