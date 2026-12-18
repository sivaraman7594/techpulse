<!-- part: Foundations -->
# T-SQL Querying: SELECT, Joins, Set Operators and Subqueries
> Writing correct T-SQL starts with understanding logical query processing order, NULL semantics and how each join and set operator behaves.

## Logical processing order
You write `SELECT` first, but the engine conceptually evaluates clauses in a different order. This explains why you cannot use a column alias in `WHERE`.

```mermaid
flowchart TD
    A["FROM and JOIN"] --> B["WHERE"]
    B --> C["GROUP BY"]
    C --> D["HAVING"]
    D --> E["SELECT"]
    E --> F["DISTINCT"]
    F --> G["ORDER BY"]
    G --> H["TOP / OFFSET-FETCH"]
```

The physical plan may reorder work, but the result must match this logical order. Aliases defined in SELECT are visible only in ORDER BY (and in later items through `CROSS APPLY`).

## SELECT basics
```sql
SELECT TOP (10) c.CustomerId, c.FullName, c.CreatedAt
FROM dbo.Customer AS c
WHERE c.IsActive = 1
ORDER BY c.CreatedAt DESC;
```

Tips:
- Name columns explicitly; avoid `SELECT *` in application code. It wastes I/O, breaks with schema change, and blocks covering indexes.
- `TOP` without `ORDER BY` returns an arbitrary set. Use `ORDER BY`, and `WITH TIES` if needed.
- For paging use `OFFSET ... FETCH`:

```sql
SELECT OrderId, OrderDate
FROM dbo.[Order]
ORDER BY OrderDate DESC, OrderId DESC
OFFSET 40 ROWS FETCH NEXT 20 ROWS ONLY;
```
Deep offset paging reads and discards rows; for large pages use keyset paging (`WHERE (OrderDate, OrderId) < last seen`, expressed with explicit OR logic).

## Filtering and NULL
SQL uses **three-valued logic**: a comparison with NULL yields UNKNOWN, and `WHERE` keeps only TRUE rows.

```sql
WHERE Phone = NULL      -- never true
WHERE Phone IS NULL     -- correct
WHERE Status <> 'X'     -- excludes rows where Status is NULL
```

Useful predicates: `BETWEEN` (inclusive, risky with datetimes), `IN`, `LIKE`, `EXISTS`. For date ranges use a half-open interval:

```sql
WHERE OrderDate >= '2026-01-01' AND OrderDate < '2026-02-01'
```

`LIKE 'abc%'` can use an index; `LIKE '%abc'` generally cannot. `NOT IN (subquery)` returns nothing if the subquery yields any NULL; prefer `NOT EXISTS`.

## Joins
A join combines rows from two sources based on a predicate.

| Join | Returns |
|---|---|
| INNER JOIN | Only matching rows |
| LEFT OUTER JOIN | All left rows; right columns NULL if no match |
| RIGHT OUTER JOIN | Mirror of left; rarely needed |
| FULL OUTER JOIN | All rows from both sides |
| CROSS JOIN | Cartesian product |
| CROSS / OUTER APPLY | Row-by-row join to a table-valued expression |

```sql
SELECT c.FullName, o.OrderId, o.Total
FROM dbo.Customer AS c
LEFT JOIN dbo.[Order] AS o
       ON o.CustomerId = c.CustomerId
      AND o.OrderDate >= '2026-01-01';
```

Critical detail: in an outer join, a filter on the optional table belongs in the `ON` clause. If you put `o.OrderDate >= ...` in `WHERE`, unmatched rows (with NULL dates) are removed and the join silently becomes an inner join.

`APPLY` is ideal for "top N per group":

```sql
SELECT c.CustomerId, x.OrderId, x.OrderDate
FROM dbo.Customer AS c
CROSS APPLY (
    SELECT TOP (3) o.OrderId, o.OrderDate
    FROM dbo.[Order] AS o
    WHERE o.CustomerId = c.CustomerId
    ORDER BY o.OrderDate DESC
) AS x;
```

Physically the optimizer picks among three join algorithms.

```mermaid
flowchart LR
    J["Logical join"] --> N["Nested loops: small input, indexed seek"]
    J --> M["Merge join: both inputs sorted"]
    J --> H["Hash join: large unsorted inputs"]
```

Nested loops suit a small outer input with a seekable inner; merge needs sorted inputs; hash builds an in-memory table from one input and probes with the other (and can spill to tempdb if the memory grant is too small).

Joining on a many-to-many condition multiplies rows. If totals look inflated, check join cardinality first.

## Set operators
Set operators combine result sets with the same column count and compatible types.

| Operator | Result | Duplicates |
|---|---|---|
| UNION | Rows in either | Removed (needs sort/hash) |
| UNION ALL | Rows in either | Kept (cheaper) |
| INTERSECT | Rows in both | Removed |
| EXCEPT | Rows in first but not second | Removed |

Use `UNION ALL` unless you truly need de-duplication. Set operators treat two NULLs as equal, unlike `=`, which makes `EXCEPT` convenient for comparing tables.

```sql
SELECT Email FROM dbo.Customer
EXCEPT
SELECT Email FROM dbo.Unsubscribed;
```

## Subqueries
- **Scalar subquery** returns one value and must not return more than one row.
- **Table subquery** (derived table) appears in `FROM`.
- **Correlated subquery** references the outer query; the optimizer usually converts it to a join.
- **EXISTS** tests for existence and stops at the first match; the select list is irrelevant.

```sql
SELECT c.CustomerId, c.FullName
FROM dbo.Customer AS c
WHERE EXISTS (SELECT 1 FROM dbo.[Order] AS o
              WHERE o.CustomerId = c.CustomerId
                AND o.Total > 1000);
```

`EXISTS` and `IN` often produce identical plans; `NOT EXISTS` is safer than `NOT IN` due to NULLs.

## Expressions you will use daily
- `CASE WHEN ... THEN ... ELSE ... END` for conditional logic.
- `COALESCE(a, b)` (ANSI, any number of args) and `ISNULL(a, b)` (T-SQL, type of first arg).
- `TRY_CAST` / `TRY_CONVERT` return NULL instead of erroring.
- `CONCAT`, `STRING_AGG`, `STRING_SPLIT` for string work.
- `DATEADD`, `DATEDIFF`, `EOMONTH`, `DATETRUNC` (2022+), `GENERATE_SERIES` (2022+).
- `IS [NOT] DISTINCT FROM` (2022+) for NULL-safe comparison.

## Data modification quick reference
```sql
INSERT INTO dbo.Customer (Email, FullName, CountryCode) VALUES (N'a@x.com', N'Ann', 'US');

UPDATE o SET o.Status = 'Shipped'
FROM dbo.[Order] AS o
JOIN dbo.Shipment AS s ON s.OrderId = o.OrderId;

DELETE TOP (5000) FROM dbo.Log WHERE CreatedAt < DATEADD(DAY, -90, SYSUTCDATETIME());

UPDATE dbo.Customer SET IsActive = 0
OUTPUT inserted.CustomerId, deleted.IsActive
WHERE CountryCode = 'XX';
```
Batch large deletes and updates to keep transactions and log growth under control. `OUTPUT` returns affected rows without a second query.

## Common mistakes
- Forgetting that `WHERE` on the outer table of a LEFT JOIN negates the outer behaviour.
- Using `BETWEEN` for datetime ranges.
- `NOT IN` against a nullable column.
- `UNION` where `UNION ALL` suffices.
- Joining on non-unique columns and duplicating rows.
- Relying on implicit ordering without `ORDER BY`.
- Applying functions to indexed columns in predicates (covered under sargability).

## Key points
- Logical order is FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY; aliases are not visible in WHERE.
- NULL comparisons yield UNKNOWN; use IS NULL and be careful with NOT IN.
- Place filters on the optional side of an outer join in ON, not WHERE.
- Nested loops, merge and hash are the physical join algorithms.
- UNION ALL avoids the cost of de-duplication; EXCEPT and INTERSECT compare whole rows.
- EXISTS and NOT EXISTS are safe, efficient semi-join patterns.
- CROSS APPLY solves top-N-per-group problems.
- Use half-open date ranges and name columns explicitly.

## Quiz
Q: A LEFT JOIN returns only matching rows after you add `WHERE o.OrderDate >= '2026-01-01'` on the right table. Why?
- [ ] LEFT JOIN is deprecated
- [x] Unmatched rows have NULL dates, which fail the WHERE predicate
- [ ] The optimizer rewrites it as a FULL JOIN

Why: The WHERE filter runs after the join and discards the NULL-extended rows; put the condition in ON.

Q: Which is safest when the subquery column may contain NULLs?
- [ ] NOT IN
- [x] NOT EXISTS
- [ ] <> ALL with no check

Why: NOT IN yields UNKNOWN if any NULL appears, returning no rows, whereas NOT EXISTS behaves predictably.

Q: What is the difference between UNION and UNION ALL?
- [ ] UNION ALL removes duplicates
- [x] UNION removes duplicates, costing extra work; UNION ALL keeps them
- [ ] They are identical

Why: De-duplication requires a sort or hash, so UNION ALL is cheaper when duplicates are impossible or acceptable.

Q: Which operator is a natural fit for "latest 3 orders per customer"?
- [ ] FULL OUTER JOIN
- [ ] UNION
- [x] CROSS APPLY with TOP and ORDER BY

Why: APPLY runs the correlated TOP query once per outer row.
