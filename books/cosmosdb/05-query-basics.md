<!-- part: Querying & indexing -->
# Query Basics
> The NoSQL API query language is SQL over JSON: you select, filter, project and sort items, always rooted at the container alias.

## The shape of a query

A query runs against **one container**. The container is referenced with `FROM` and an alias (conventionally `c`). Results are always JSON arrays.

```sql
SELECT <projection>
FROM <container alias>
WHERE <filter>
ORDER BY <expression>
OFFSET <n> LIMIT <m>
```

Key differences from relational SQL:

- `FROM c` iterates items, not rows; the name of the container does not matter (`FROM orders o` also works).
- There is no schema: referencing a property that is absent yields *undefined*, not an error.
- Results are JSON; projections can create nested objects and arrays.
- There are no joins across items or containers (the `JOIN` keyword is an intra-item operation, chapter 6).
- Keywords are case-insensitive; property names and string comparisons are case-sensitive.

Sample data for this chapter (container `shop`, partition key `/customerId`):

```json
[
  { "id": "o1", "customerId": "cust-1", "type": "order", "status": "shipped",   "total": 129.90, "currency": "EUR", "placedAt": "2026-03-01T10:00:00Z", "tags": ["gift", "express"], "shipTo": { "city": "Lisbon", "country": "PT" }, "coupon": null },
  { "id": "o2", "customerId": "cust-1", "type": "order", "status": "delivered", "total": 54.00,  "currency": "EUR", "placedAt": "2026-03-05T12:30:00Z", "tags": ["gift"],            "shipTo": { "city": "Porto",  "country": "PT" } },
  { "id": "o3", "customerId": "cust-2", "type": "order", "status": "placed",    "total": 15.50,  "currency": "USD", "placedAt": "2026-03-09T08:15:00Z", "tags": [],                  "shipTo": { "city": "Austin", "country": "US" }, "coupon": "SPRING" },
  { "id": "o4", "customerId": "cust-2", "type": "order", "status": "shipped",   "total": 300.00, "currency": "USD", "placedAt": "2026-03-11T17:45:00Z", "tags": ["bulk"],            "shipTo": { "city": "Dallas", "country": "US" }, "coupon": "SPRING" },
  { "id": "c1", "customerId": "cust-1", "type": "customer", "name": "Ana Silva", "email": "ana@example.com", "age": 34 },
  { "id": "c2", "customerId": "cust-2", "type": "customer", "name": "Bob Stone", "email": "bob@example.com" }
]
```

## SELECT and FROM

### 1. Select everything

```sql
SELECT * FROM c WHERE c.id = "o1"
```

```json
[
  {
    "id": "o1", "customerId": "cust-1", "type": "order", "status": "shipped",
    "total": 129.9, "currency": "EUR", "placedAt": "2026-03-01T10:00:00Z",
    "tags": ["gift", "express"], "shipTo": { "city": "Lisbon", "country": "PT" }, "coupon": null,
    "_rid": "k8dPAJ1xz2k...", "_etag": "\"0b00...\"", "_ts": 1709287200
  }
]
```

`SELECT *` returns the stored item including system properties. It costs the same RU as reading the item plus query overhead (around 2.9 RU for a 1 KB item).

### 2. Project specific properties

```sql
SELECT c.id, c.status, c.total FROM c WHERE c.type = "order"
```

```json
[
  { "id": "o1", "status": "shipped",   "total": 129.9 },
  { "id": "o2", "status": "delivered", "total": 54 },
  { "id": "o3", "status": "placed",    "total": 15.5 },
  { "id": "o4", "status": "shipped",   "total": 300 }
]
```

Projection reduces network payload and sometimes RU; it never reduces index lookup cost.

### 3. Aliases

```sql
SELECT c.id AS orderId, c.total AS amount, c.shipTo.city AS city
FROM c WHERE c.id = "o2"
```

```json
[ { "orderId": "o2", "amount": 54, "city": "Porto" } ]
```

### 4. Reshape into nested objects

```sql
SELECT c.id, { "city": c.shipTo.city, "country": c.shipTo.country } AS destination
FROM c WHERE c.id = "o3"
```

```json
[ { "id": "o3", "destination": { "city": "Austin", "country": "US" } } ]
```

### 5. Build arrays

```sql
SELECT c.id, [c.status, c.currency] AS meta FROM c WHERE c.id = "o1"
```

```json
[ { "id": "o1", "meta": ["shipped", "EUR"] } ]
```

### 6. Computed expressions

```sql
SELECT c.id, c.total * 1.23 AS withTax, c.total > 100 AS isLarge
FROM c WHERE c.type = "order" AND c.id IN ("o1", "o2")
```

```json
[
  { "id": "o1", "withTax": 159.777, "isLarge": true },
  { "id": "o2", "withTax": 66.42, "isLarge": false }
]
```

### 7. Subdocument access and array index

```sql
SELECT c.id, c.tags[0] AS firstTag, c.shipTo["city"] AS city
FROM c WHERE c.id = "o1"
```

```json
[ { "id": "o1", "firstTag": "gift", "city": "Lisbon" } ]
```

Bracket notation lets you use property names with spaces or dashes: `c["order-notes"]`. Property names must be quoted with brackets if they contain characters other than letters, digits and underscore.

## SELECT VALUE

`VALUE` strips the wrapper object and returns raw values.

### 8. Scalar values

```sql
SELECT VALUE c.total FROM c WHERE c.type = "order"
```

```json
[ 129.9, 54, 15.5, 300 ]
```

### 9. VALUE with an aggregate

```sql
SELECT VALUE COUNT(1) FROM c WHERE c.type = "order"
```

```json
[ 4 ]
```

Without `VALUE` the result is `[ { "$1": 4 } ]`. Use `VALUE` for cleaner SDK code: `await it.ReadNextAsync()` into `List<int>`.

### 10. VALUE with an object expression

```sql
SELECT VALUE { "id": c.id, "t": c.total } FROM c WHERE c.id = "o4"
```

```json
[ { "id": "o4", "t": 300 } ]
```

## WHERE: comparison and logic

Operators: `=`, `!=` (or `<>`), `<`, `<=`, `>`, `>=`, `AND`, `OR`, `NOT`, and the ternary `? :`.

### 11. Equality and range

```sql
SELECT c.id, c.total FROM c
WHERE c.type = "order" AND c.total >= 50 AND c.total < 200
```

```json
[ { "id": "o1", "total": 129.9 }, { "id": "o2", "total": 54 } ]
```

### 12. OR and NOT

```sql
SELECT c.id, c.status FROM c
WHERE c.type = "order" AND (c.status = "placed" OR c.status = "delivered")
```

```json
[ { "id": "o2", "status": "delivered" }, { "id": "o3", "status": "placed" } ]
```

```sql
SELECT c.id FROM c WHERE c.type = "order" AND NOT (c.currency = "EUR")
```

```json
[ { "id": "o3" }, { "id": "o4" } ]
```

### 13. Nested property filter

```sql
SELECT c.id FROM c WHERE c.shipTo.country = "US"
```

```json
[ { "id": "o3" }, { "id": "o4" } ]
```

### 14. Ternary operator

```sql
SELECT c.id, (c.total >= 100 ? "large" : "small") AS size
FROM c WHERE c.type = "order"
```

```json
[
  { "id": "o1", "size": "large" },
  { "id": "o2", "size": "small" },
  { "id": "o3", "size": "small" },
  { "id": "o4", "size": "large" }
]
```

### 15. Coalesce operator

```sql
SELECT c.id, (c.coupon ?? "NONE") AS coupon
FROM c WHERE c.type = "order"
```

Careful: `??` replaces **undefined** only (o2, no property). For `o1`, `coupon` is `null`, which is a defined value, so `c.coupon ?? "NONE"` returns `null`:

```json
[
  { "id": "o1", "coupon": null },
  { "id": "o2", "coupon": "NONE" },
  { "id": "o3", "coupon": "SPRING" },
  { "id": "o4", "coupon": "SPRING" }
]
```

To treat both undefined and null as missing use `IS_NULL(c.coupon) OR NOT IS_DEFINED(c.coupon)` or `c.coupon ?? "NONE"` after normalizing writes.

## IS_DEFINED versus null

A JSON property can be: **present with a value**, **present with `null`**, or **absent (undefined)**. Comparisons behave differently.

| Item | `c.coupon = null` | `IS_NULL(c.coupon)` | `IS_DEFINED(c.coupon)` | `c.coupon = "SPRING"` |
|---|---|---|---|---|
| o1 (`"coupon": null`) | true | true | true | false |
| o2 (absent) | undefined (excluded) | false | false | undefined |
| o3 (`"SPRING"`) | false | false | true | true |

### 16. Find items where the property is explicitly null

```sql
SELECT c.id FROM c WHERE c.coupon = null
```

```json
[ { "id": "o1" } ]
```

### 17. Find items where the property is missing

```sql
SELECT c.id FROM c WHERE c.type = "order" AND NOT IS_DEFINED(c.coupon)
```

```json
[ { "id": "o2" } ]
```

### 18. Anything without a usable coupon

```sql
SELECT c.id FROM c
WHERE c.type = "order" AND (NOT IS_DEFINED(c.coupon) OR IS_NULL(c.coupon))
```

```json
[ { "id": "o1" }, { "id": "o2" } ]
```

**How it flows — how a filter treats null and missing properties**

```mermaid
flowchart TD
  A["Item property<br/>c.coupon"]:::input --> B{"Is the property<br/>present in the item?"}:::logic
  B -->|no, absent| C["Value is undefined<br/>item o2"]:::warn
  B -->|yes| D{"Is the value null?"}:::logic
  D -->|yes| E["Value is null<br/>item o1, IS_DEFINED true"]:::data
  D -->|no| F["Real value<br/>item o3 = SPRING"]:::data
  C --> G["c.coupon = x or != x<br/>undefined, item silently dropped"]:::warn
  E --> H["c.coupon = null<br/>true, item returned"]:::output
  F --> I["c.coupon = SPRING<br/>true, item returned"]:::output
  C --> J["NOT IS_DEFINED(c.coupon)<br/>true, item returned"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
An absent property is undefined, not null. Comparisons with undefined are neither true nor false, so the item vanishes from the result unless you test it explicitly with `IS_DEFINED`.

Comparing an undefined value with `=` yields *undefined*, which is treated like false in `WHERE`. A classic bug is `WHERE c.coupon != "SPRING"`: it returns o1 (null != "SPRING" is true) but **not** o2 (undefined), so absent properties silently disappear.

## IN, BETWEEN, LIKE and friends

### 19. IN

```sql
SELECT c.id, c.status FROM c WHERE c.status IN ("placed", "shipped")
```

```json
[ { "id": "o1", "status": "shipped" }, { "id": "o3", "status": "placed" }, { "id": "o4", "status": "shipped" } ]
```

### 20. BETWEEN (inclusive both ends)

```sql
SELECT c.id, c.placedAt FROM c
WHERE c.placedAt BETWEEN "2026-03-05T00:00:00Z" AND "2026-03-10T00:00:00Z"
```

```json
[ { "id": "o2", "placedAt": "2026-03-05T12:30:00Z" }, { "id": "o3", "placedAt": "2026-03-09T08:15:00Z" } ]
```

ISO 8601 strings sort chronologically, so range queries on dates stored as strings work and use the range index. Store dates as ISO strings in UTC or as epoch numbers.

### 21. LIKE

```sql
SELECT c.name FROM c WHERE c.type = "customer" AND c.name LIKE "A%"
```

```json
[ { "name": "Ana Silva" } ]
```

Wildcards: `%` any characters, `_` a single character, `[ab]` character class, `[^ab]` negated class, and `ESCAPE`. A leading wildcard (`LIKE "%son"`) forces an index scan and is expensive. Prefer `STARTSWITH` for prefix matching.

### 22. String functions in filters

```sql
SELECT c.email FROM c WHERE c.type = "customer" AND CONTAINS(c.email, "example", true)
```

```json
[ { "email": "ana@example.com" }, { "email": "bob@example.com" } ]
```

The third argument `true` makes the comparison case-insensitive. `STARTSWITH(c.email, "ana")` is index-friendly; `CONTAINS` is not (it scans the index entries).

### 23. ARRAY_CONTAINS

```sql
SELECT c.id, c.tags FROM c WHERE ARRAY_CONTAINS(c.tags, "gift")
```

```json
[ { "id": "o1", "tags": ["gift", "express"] }, { "id": "o2", "tags": ["gift"] } ]
```

Partial object match inside arrays: `ARRAY_CONTAINS(c.lines, { "sku": "KB-100" }, true)` (third argument `true` allows a partial match).

## Type checks

### 24. Filter by data type

```sql
SELECT c.id FROM c WHERE IS_NUMBER(c.age)
```

```json
[ { "id": "c1" } ]
```

Other checks: `IS_STRING`, `IS_BOOL`, `IS_ARRAY`, `IS_OBJECT`, `IS_NULL`, `IS_PRIMITIVE`, `IS_DEFINED`. Cosmos DB is schema-agnostic, so the same property can hold different types in different items; these functions make queries safe.

## ORDER BY

### 25. Sorting

```sql
SELECT c.id, c.total FROM c WHERE c.type = "order" ORDER BY c.total DESC
```

```json
[
  { "id": "o4", "total": 300 },
  { "id": "o1", "total": 129.9 },
  { "id": "o2", "total": 54 },
  { "id": "o3", "total": 15.5 }
]
```

Rules:

- `ORDER BY` requires the property to be **indexed** (default policy includes it). Items where the property is undefined are excluded from the result! This surprises many people.
- Sorting on multiple properties needs a **composite index** (chapter 7).
- Cross-partition `ORDER BY` merges streams from each partition; cost grows with partitions.

### 26. Sort on a nested property and a string

```sql
SELECT c.id, c.shipTo.city AS city FROM c WHERE c.type = "order" ORDER BY c.shipTo.city
```

```json
[ { "id": "o3", "city": "Austin" }, { "id": "o4", "city": "Dallas" }, { "id": "o1", "city": "Lisbon" }, { "id": "o2", "city": "Porto" } ]
```

Strings sort by binary (ordinal) comparison: uppercase before lowercase.

## TOP and OFFSET LIMIT

### 27. TOP

```sql
SELECT TOP 2 c.id, c.total FROM c WHERE c.type = "order" ORDER BY c.total DESC
```

```json
[ { "id": "o4", "total": 300 }, { "id": "o1", "total": 129.9 } ]
```

### 28. OFFSET LIMIT (paging)

```sql
SELECT c.id, c.total FROM c WHERE c.type = "order"
ORDER BY c.placedAt DESC OFFSET 1 LIMIT 2
```

```json
[ { "id": "o3", "total": 15.5 }, { "id": "o2", "total": 54 } ]
```

`OFFSET` skips items **but still charges RU for the skipped items**. For deep paging (page 500 of 20) use **continuation tokens** instead.

```csharp
var iterator = container.GetItemQueryIterator<Order>(
    "SELECT * FROM c WHERE c.customerId = @c ORDER BY c.placedAt DESC",
    continuationToken: tokenFromClientOrNull,
    requestOptions: new QueryRequestOptions { MaxItemCount = 20, PartitionKey = new PartitionKey("cust-1") });

FeedResponse<Order> page = await iterator.ReadNextAsync();
string next = page.ContinuationToken;   // hand to the caller for the next page
```

`TOP` and `OFFSET LIMIT` are mutually exclusive.

**How it flows — paging with a continuation token**

```mermaid
flowchart LR
  A["Client asks page 1<br/>MaxItemCount = 20"]:::input --> B["Query runs<br/>index lookup, load 20 items"]:::step
  B --> C["Response<br/>20 items + ContinuationToken"]:::output
  C --> D{"Token empty?"}:::logic
  D -->|no| E["Client sends token<br/>with the same query"]:::input
  E --> F["Engine resumes at saved position<br/>skipped items not re-read"]:::data
  F --> B
  D -->|yes| G["No more results<br/>HasMoreResults = false"]:::output
  A -.->|OFFSET 10000 LIMIT 20| H["Skipped items still charged<br/>RU grows with offset"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each page returns a token that records where the query stopped, so the next call continues from there. `OFFSET` has to walk past every skipped item and pays RU for each one.

## DISTINCT

### 29. Distinct values

```sql
SELECT DISTINCT VALUE c.currency FROM c WHERE c.type = "order"
```

```json
[ "EUR", "USD" ]
```

### 30. Distinct combinations

```sql
SELECT DISTINCT c.currency, c.shipTo.country AS country FROM c WHERE c.type = "order"
```

```json
[ { "currency": "EUR", "country": "PT" }, { "currency": "USD", "country": "US" } ]
```

`DISTINCT` on a cross-partition query is deduplicated by the SDK and can be memory heavy on large result sets.

## Parameterized queries

Never build queries by string concatenation: it is vulnerable to injection and prevents plan reuse.

### 31. Parameters

```sql
SELECT c.id, c.total FROM c
WHERE c.customerId = @customerId AND c.total > @min
```

Parameters: `{ "@customerId": "cust-2", "@min": 100 }`

```json
[ { "id": "o4", "total": 300 } ]
```

```csharp
var query = new QueryDefinition(
        "SELECT c.id, c.total FROM c WHERE c.customerId = @customerId AND c.total > @min")
    .WithParameter("@customerId", "cust-2")
    .WithParameter("@min", 100);

using var it = container.GetItemQueryIterator<dynamic>(query,
    requestOptions: new QueryRequestOptions { PartitionKey = new PartitionKey("cust-2") });
while (it.HasMoreResults)
    foreach (var row in await it.ReadNextAsync()) Console.WriteLine(row);
```

```python
items = list(container.query_items(
    query="SELECT c.id, c.total FROM c WHERE c.customerId = @cid AND c.total > @min",
    parameters=[{"name": "@cid", "value": "cust-2"}, {"name": "@min", "value": 100}],
    partition_key="cust-2"))
```

```javascript
const { resources } = await container.items.query({
  query: "SELECT c.id FROM c WHERE c.status = @s",
  parameters: [{ name: "@s", value: "shipped" }]
}).fetchAll();
```

Parameters can be used for values, and for arrays with `ARRAY_CONTAINS(@list, c.status)`, but **not** for property names or keywords.

### 32. Array parameter

```sql
SELECT c.id FROM c WHERE ARRAY_CONTAINS(@statuses, c.status)
```

Parameter `@statuses = ["placed", "delivered"]`:

```json
[ { "id": "o2" }, { "id": "o3" } ]
```

## Aggregates (preview)

### 33. Basic aggregates

```sql
SELECT COUNT(1) AS n, SUM(c.total) AS revenue, AVG(c.total) AS avgTotal,
       MIN(c.total) AS minTotal, MAX(c.total) AS maxTotal
FROM c WHERE c.type = "order"
```

```json
[ { "n": 4, "revenue": 499.4, "avgTotal": 124.85, "minTotal": 15.5, "maxTotal": 300 } ]
```

Aggregates and `GROUP BY` are covered fully in chapter 6.

## Scoping a query to one partition

```sql
SELECT c.id, c.status FROM c WHERE c.customerId = "cust-1"
```

Because `customerId` is the partition key, the SDK sends this to one physical partition. You can also pass the key as `QueryRequestOptions.PartitionKey`, in which case the filter is not even required in the text. Compare RU:

| Query | RU (approx., 4 tiny items) |
|---|---|
| With partition key | 2.8 |
| Cross-partition on a 10-partition container | 2.8 x 10 = ~28 |

## Common gotchas

| Gotcha | Explanation |
|---|---|
| `ORDER BY` drops items | Items lacking the sort property are not returned |
| `!=` drops undefined | Use `NOT IS_DEFINED()` combined conditions |
| Case sensitivity | `c.status = "Shipped"` does not match `"shipped"`; use `LOWER()` (not index friendly) or normalize on write |
| `SELECT *` with joins | `*` is not allowed with `JOIN`; project explicit aliases |
| Property names that are keywords | Use `c["value"]` style |
| Large `OFFSET` | RU grows with the offset; use continuation tokens |
| `TOP` without `ORDER BY` | Returns an arbitrary set |
| Mixed-type sorts | Items sort by type order: undefined, null, boolean, number, string, array, object |

## Query execution options in the SDK

| Option | Meaning |
|---|---|
| `MaxItemCount` | Page size (default 100; -1 lets the server decide) |
| `MaxConcurrency` | Parallelism across partitions (-1 = SDK decides) |
| `MaxBufferedItemCount` | Prefetch to reduce latency |
| `PartitionKey` | Scope to one logical partition |
| `ConsistencyLevel` | Relax (never strengthen) consistency for this query |
| `ResponseContinuationTokenLimitInKb` | Cap token size |

## How a query runs (diagram)

```mermaid
flowchart TD
  A["SDK sends query + parameters"] --> B{"Partition key in filter?"}
  B -->|"yes"| C["Single-partition query"]
  B -->|"no"| D["Fan-out to every physical partition"]
  C --> E["Index lookup for WHERE and ORDER BY"]
  D --> E
  E --> F["Load matching items"]
  F --> G["Project SELECT list"]
  G --> H["Page of results + continuation token"]
  H --> I["RU charge in x-ms-request-charge"]
```

Logical evaluation order matters when reading results: FROM, then WHERE, then ORDER BY, then OFFSET LIMIT / TOP, and SELECT (projection) last. Filtering on the partition key keeps the query on one partition and keeps the RU charge low and predictable.

## Key points
- Queries target one container, rooted at an alias such as `c`; results are always JSON arrays.
- `SELECT VALUE` returns raw values instead of wrapped objects, ideal for scalars and aggregates.
- Projections can rename, nest and compute values; `SELECT *` returns the full item including system properties.
- Properties can be present, null or undefined; `IS_DEFINED`, `IS_NULL` and `??` behave differently and comparisons with undefined drop items.
- `ORDER BY` excludes items where the property is missing, and multi-property sorts need composite indexes.
- `OFFSET LIMIT` still pays RU for skipped items; use continuation tokens for deep paging.
- Use parameterized queries for safety and plan reuse; parameters cannot replace property names.
- Prefer `STARTSWITH` over `CONTAINS` or leading-wildcard `LIKE` to stay index friendly.
- Including the partition key in the filter (or request options) keeps the query on one partition.

## Quiz
Q: What does `SELECT VALUE c.total FROM c` return?
- [ ] An array of objects like `{ "total": 10 }`
- [x] An array of raw numbers like `[10, 20]`
- [ ] A single number
- [ ] An error because VALUE needs an aggregate
Why: `VALUE` removes the wrapping object so each result is the bare value.

Q: Item A has `"coupon": null` and item B has no coupon property. Which filter returns only item A?
- [ ] `WHERE NOT IS_DEFINED(c.coupon)`
- [x] `WHERE c.coupon = null`
- [ ] `WHERE c.coupon != "X"`
- [ ] `WHERE c.coupon = undefined`
Why: Comparing to null matches only items where the property is present and null; absent properties evaluate to undefined.

Q: Why can `ORDER BY c.placedAt` return fewer items than the filter alone?
- [ ] ORDER BY applies a hidden TOP 100
- [ ] Sorting removes duplicates
- [x] Items where `placedAt` is undefined are excluded from sorted results
- [ ] It only returns indexed items from one partition
Why: Items missing the sort property cannot be ordered and are omitted.

Q: Which paging approach scales best for deep pages?
- [ ] Large OFFSET values
- [ ] TOP with a growing number
- [x] Continuation tokens
- [ ] DISTINCT
Why: OFFSET still charges RU for skipped items, while continuation tokens resume where the last page ended.

Q: Why prefer parameterized queries?
- [ ] They bypass the RU charge
- [x] They avoid injection and allow plan reuse
- [ ] They allow parameterizing property names
- [ ] They force a point read
Why: Parameters separate data from query text, protecting against injection and enabling caching.

Q: Which function is the most index-friendly for matching names that begin with "An"?
- [ ] `CONTAINS(c.name, "An")`
- [ ] `c.name LIKE "%An%"`
- [x] `STARTSWITH(c.name, "An")`
- [ ] `ENDSWITH(c.name, "An")`
Why: Prefix matches can use the range index, while contains and leading-wildcard searches scan.
