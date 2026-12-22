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

**How it flows — what each clause sees**

```mermaid
flowchart LR
  A["FROM + JOIN<br/>build the row source"]:::input --> B["WHERE<br/>filter rows, no aliases yet"]:::logic
  B --> C["GROUP BY<br/>form groups"]:::step
  C --> D["HAVING<br/>filter groups by aggregates"]:::logic
  D --> E["SELECT<br/>compute expressions, define aliases"]:::step
  E --> F["DISTINCT<br/>remove duplicates"]:::step
  F --> G["ORDER BY<br/>first clause that can use aliases"]:::step
  G --> H["TOP or OFFSET-FETCH<br/>result set"]:::output
  B -.->|alias used here| X["Error: invalid column name"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each clause only sees what earlier clauses produced, so a SELECT alias fails in WHERE but works in ORDER BY.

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

**How it flows — ON versus WHERE in a LEFT JOIN**

```mermaid
flowchart LR
  A["Customer rows<br/>Ann, Bo, Cy, Di"]:::input --> B["LEFT JOIN Order<br/>match on CustomerId"]:::step
  B --> C["Unmatched left rows get NULL right columns<br/>Di: OrderDate = NULL"]:::data
  C --> D{"Date filter placed where?"}:::logic
  D -->|in ON clause| E["Filter applied before NULL-extension<br/>Di still returned"]:::output
  D -->|in WHERE clause| F["NULL >= '2026-01-01' is UNKNOWN<br/>row discarded"]:::warn
  F --> G["Behaves like INNER JOIN<br/>customers without orders vanish"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
ON decides which rows match; WHERE runs afterwards and removes the NULL-extended rows, which silently undoes the outer join.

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

**How it flows — NOT IN versus NOT EXISTS with a NULL**

```mermaid
flowchart TD
  A["Outer row<br/>CustomerId = 4"]:::input --> B{"Which form?"}:::logic
  B -->|NOT IN subquery| C["Compare 4 to each value<br/>list: 1, 2, 3, NULL"]:::step
  C --> D["4 <> NULL is UNKNOWN<br/>NOT IN becomes UNKNOWN"]:::warn
  D --> E["Row rejected<br/>query returns no rows"]:::warn
  B -->|NOT EXISTS correlated| F["Probe Order for CustomerId = 4<br/>stops at first match"]:::step
  F --> G["No match found<br/>NULLs never match the equality"]:::data
  G --> H["Row returned: Di"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A single NULL in the NOT IN list turns every comparison into UNKNOWN, so nothing qualifies. NOT EXISTS only asks whether a matching row exists, so NULLs are harmless.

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

## Going deeper

### A reproducible sample dataset
The examples below use a small dataset you can paste into a scratch database. Numbers are generated with `GENERATE_SERIES` (2022+); on older versions use a `sys.all_objects` cross join.

```sql
CREATE TABLE dbo.Customer (CustomerId int PRIMARY KEY, FullName nvarchar(80) NOT NULL, Phone varchar(20) NULL, Country char(2) NOT NULL);
CREATE TABLE dbo.[Order]  (OrderId int IDENTITY PRIMARY KEY, CustomerId int NOT NULL, OrderDate datetime2(0) NOT NULL, Total decimal(12,2) NOT NULL, Status varchar(10) NULL);

INSERT dbo.Customer VALUES (1,N'Ann','555-0101','US'),(2,N'Bo',NULL,'US'),(3,N'Cy','555-0103','DE'),(4,N'Di',NULL,'FR');
INSERT dbo.[Order] (CustomerId, OrderDate, Total, Status) VALUES
 (1,'2026-01-05',120.00,'Shipped'),(1,'2026-02-10',80.50,NULL),(2,'2026-01-20',2300.00,'Shipped'),
 (3,'2026-03-01',45.00,'Cancelled'),(3,'2026-03-15',999.99,'Shipped');
```

### NULL semantics with real output
```sql
SELECT FullName, Phone,
       CASE WHEN Phone = NULL THEN 'eq' WHEN Phone IS NULL THEN 'is null' ELSE 'has value' END AS test
FROM dbo.Customer;
```

```text
FullName  Phone     test
Ann       555-0101  has value
Bo        NULL      is null
Cy        555-0103  has value
Di        NULL      is null
```

The `= NULL` branch is never taken. Now the `<>` trap with the sample data:

```sql
SELECT COUNT(*) AS not_cancelled           FROM dbo.[Order] WHERE Status <> 'Cancelled';   -- 3, the NULL-status row is missing
SELECT COUNT(*) AS not_cancelled_correct   FROM dbo.[Order] WHERE Status IS DISTINCT FROM 'Cancelled'; -- 4 (2022+)
SELECT COUNT(*) AS portable_form           FROM dbo.[Order] WHERE Status <> 'Cancelled' OR Status IS NULL; -- 4
```

Aggregates ignore NULLs, `COUNT(*)` counts rows and `COUNT(col)` counts non-NULL values: `SELECT COUNT(*), COUNT(Phone) FROM dbo.Customer` returns `4, 2`. `AVG(col)` divides by the non-NULL count, so `AVG(ISNULL(col,0))` is a different number and a frequent reporting bug.

### The NOT IN trap, shown
```sql
-- Customers who never ordered
SELECT FullName FROM dbo.Customer
WHERE CustomerId NOT IN (SELECT CustomerId FROM dbo.[Order]);         -- Di (works because CustomerId is NOT NULL)

-- Make the subquery column nullable, add one NULL, and the same query returns no rows.
SELECT FullName FROM dbo.Customer AS c
WHERE NOT EXISTS (SELECT 1 FROM dbo.[Order] AS o WHERE o.CustomerId = c.CustomerId);   -- always Di
```

The execution plan for `NOT IN` on a nullable column adds an anti-semi join plus a row-count spool or a stream aggregate checking for NULLs, so it is both wrong and slower.

### Joins: duplicates, anti-joins and the full picture
Three patterns cover most join bugs.

```sql
-- 1. Row multiplication: join a header to two child tables and the children multiply.
SELECT c.CustomerId, COUNT(*) AS rows_returned
FROM dbo.Customer AS c
JOIN dbo.[Order]  AS o ON o.CustomerId = c.CustomerId
GROUP BY c.CustomerId;                -- 1:2, 2:1, 3:2 as expected; joining a second child (payments) would multiply orders by payments

-- 2. Anti-join: customers without orders, using LEFT JOIN
SELECT c.FullName
FROM dbo.Customer AS c
LEFT JOIN dbo.[Order] AS o ON o.CustomerId = c.CustomerId
WHERE o.OrderId IS NULL;              -- Di; same plan as NOT EXISTS

-- 3. Reconcile two tables with FULL OUTER JOIN
SELECT COALESCE(a.Id, b.Id) AS Id, a.Val AS old_val, b.Val AS new_val
FROM dbo.Old AS a
FULL OUTER JOIN dbo.New AS b ON a.Id = b.Id
WHERE a.Id IS NULL OR b.Id IS NULL OR a.Val <> b.Val;
```

When aggregating across two one-to-many relationships, aggregate each child in a derived table first, then join the one-row-per-key results; this is the standard cure for inflated totals.

### Join algorithm costs and rules of thumb
| Algorithm | Cost shape | Best when | Watch for |
|---|---|---|---|
| Nested loops | outer rows x cost of one inner seek | Outer under a few thousand rows, inner has an index | Missing inner index causes scans per outer row; look at "Number of executions" |
| Merge | linear in both inputs | Both sorted on the key already (index order) | Many-to-many merge uses a worktable; an injected Sort is expensive |
| Hash | build + probe, memory grant | Large, unsorted inputs, data warehouse | Underestimated build side spills to tempdb (warning icon on the operator) |

A useful mental threshold: if the estimated outer rows are in the low thousands, loops win; around tens of thousands and up the optimizer prefers hash. Forcing with `OPTION (HASH JOIN)` or hints such as `INNER LOOP JOIN` also forces the join order for the whole query, so hint only to diagnose.

### Top N per group, compared
The `APPLY` version from the chapter is one option. The window-function form reads the table once and scales better when most groups are needed:

```sql
SELECT CustomerId, OrderId, OrderDate
FROM (SELECT CustomerId, OrderId, OrderDate,
             ROW_NUMBER() OVER (PARTITION BY CustomerId ORDER BY OrderDate DESC, OrderId DESC) AS rn
      FROM dbo.[Order]) AS x
WHERE rn <= 3;
```

Rule of thumb: `APPLY` with an index on `(CustomerId, OrderDate DESC)` wins when you select few customers or the groups are large (you read only 3 rows per group); `ROW_NUMBER` wins when you want every group and groups are small. Always add a tiebreaker to the `ORDER BY` or results are nondeterministic.

### Keyset paging, complete
OFFSET paging at offset 100,000 reads and discards 100,000 rows. Keyset (seek) paging reads only the page:

```sql
DECLARE @lastDate datetime2(0) = '2026-02-10', @lastId int = 2;

SELECT TOP (20) OrderId, OrderDate
FROM dbo.[Order]
WHERE OrderDate < @lastDate
   OR (OrderDate = @lastDate AND OrderId < @lastId)
ORDER BY OrderDate DESC, OrderId DESC;
```

With an index on `(OrderDate DESC, OrderId DESC)`, reads stay at a handful of pages for any page number; OFFSET at page 5,000 can cost hundreds of thousands of reads. The trade-off: keyset paging cannot jump to an arbitrary page number. Since the optimizer must see the two-branch `OR`, SQL Server 2022 handles it well, but some teams use the `(a,b) < (x,y)` expansion in a seek predicate via an `AND (OrderDate <= @lastDate)` extra term to help the optimizer pick a seek.

### Set operators in detail
```sql
SELECT Country FROM dbo.Customer
INTERSECT
SELECT 'US';                              -- US

SELECT 1 AS n UNION ALL SELECT 1 UNION SELECT 2;   -- precedence: INTERSECT first, others left to right; rows: 1, 2
```

`INTERSECT` binds tighter than `UNION` and `EXCEPT`; use parentheses when mixing. Column names come from the first query; `ORDER BY` can appear only once, at the end. `UNION` on `varchar` and `nvarchar` columns converts to `nvarchar` through data type precedence, which can stop index use on the varchar side in an outer query.

### Data type precedence and implicit conversion
When two types meet in a comparison, the lower-precedence one converts to the higher. The order that bites most: `datetime` > `date` > ... > `decimal` > `int` > ... > `nvarchar` > `varchar`. So `varchar_col = N'abc'` converts the column to nvarchar on a SQL collation, which can turn a seek into a scan; `int_col = '5'` is harmless because the literal converts. Find offenders in the plan cache:

```sql
SELECT TOP (20) st.text, qp.query_plan
FROM sys.dm_exec_cached_plans AS cp
CROSS APPLY sys.dm_exec_query_plan(cp.plan_handle) AS qp
CROSS APPLY sys.dm_exec_sql_text(cp.plan_handle) AS st
WHERE CAST(qp.query_plan AS nvarchar(max)) LIKE N'%PlanAffectingConvert%';
```

### COALESCE versus ISNULL, and string pitfalls
```sql
DECLARE @s varchar(5) = NULL;
SELECT ISNULL(@s, 'toolongvalue') AS isnull_result,     -- 'toolo': truncated to the first argument's type
       COALESCE(@s, 'toolongvalue') AS coalesce_result; -- 'toolongvalue'
```

`COALESCE` expands to a `CASE`, so a subquery argument can be evaluated twice, and its result type follows data type precedence across all arguments. `ISNULL` is a function with the first argument's type and is nullability-friendly for computed columns (ISNULL makes the column NOT NULL for the engine; COALESCE does not). Other string gotchas: `+` with NULL yields NULL while `CONCAT` treats NULL as empty; `LEN` ignores trailing spaces (`DATALENGTH` does not); `STRING_AGG` needs `WITHIN GROUP (ORDER BY ...)` for stable order; `STRING_SPLIT` has an `enable_ordinal` argument in 2022 for position.

```sql
SELECT Country, STRING_AGG(FullName, ', ') WITHIN GROUP (ORDER BY FullName) AS people
FROM dbo.Customer GROUP BY Country;
```

```text
Country  people
DE       Cy
FR       Di
US       Ann, Bo
```

### Modification gotchas
- `UPDATE ... FROM` with a join that matches multiple source rows updates the target row once, with an arbitrary matching source value and no error. `MERGE` raises an error in that case, which is one argument for it; the other fix is to aggregate the source first.
- `OUTPUT ... INTO` is required when a table has enabled triggers; plain `OUTPUT` returning rows to the client fails there.
- `DELETE TOP (n)` has no order; to delete the oldest first, delete through a CTE with `ORDER BY` in a `TOP` subquery.
- A batching loop should commit per batch and `WAITFOR DELAY '00:00:01'` between batches if replicas lag. Batches under about 4,000 rows avoid lock escalation to a table lock (the threshold is roughly 5,000 locks).

```sql
WHILE 1 = 1
BEGIN
    DELETE TOP (4000) FROM dbo.Log WHERE CreatedAt < DATEADD(DAY, -90, SYSUTCDATETIME());
    IF @@ROWCOUNT = 0 BREAK;
END
```

### Version notes
| Feature | Version |
|---|---|
| `STRING_AGG`, `TRIM` improvements, `CONCAT_WS` | 2017 |
| `STRING_SPLIT` ordinal, `DATETRUNC`, `GENERATE_SERIES`, `GREATEST`/`LEAST`, `IS DISTINCT FROM`, `WINDOW` clause | 2022 |
| `LTRIM`/`RTRIM` with characters, `DATE_BUCKET` | 2022 |
| Regex functions (`REGEXP_LIKE` and friends), `||` concatenation, `JSON_OBJECTAGG` | 2025 and Azure SQL |
| `APPROX_COUNT_DISTINCT` | 2019 |

### Interview angles
- "What is the logical processing order and why does it matter?" It explains alias visibility, why `HAVING` can filter aggregates and `WHERE` cannot, and window functions being allowed only in SELECT and ORDER BY.
- "Write a query for customers with no orders in three ways." LEFT JOIN with IS NULL, NOT EXISTS, and EXCEPT; discuss NOT IN as the incorrect fourth.
- "Why did my total double?" Join fan-out; show aggregating before joining.
- "Is `SELECT TOP 1` without ORDER BY deterministic?" No, and even with ORDER BY it needs a unique tiebreaker; use `WITH TIES` when ties should all be returned.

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

Q: What does `SELECT COUNT(*), COUNT(Phone)` return on 4 customers where 2 phones are NULL?
- [ ] 4 and 4
- [x] 4 and 2
- [ ] 2 and 2

Why: COUNT(*) counts rows while COUNT(column) counts only non-NULL values.

Q: What is the main advantage of keyset paging over OFFSET/FETCH for deep pages?
- [ ] It allows jumping to any page number
- [x] It seeks to the last seen key instead of reading and discarding all earlier rows
- [ ] It removes the need for ORDER BY

Why: Keyset paging uses an index seek from the last key, so cost stays constant regardless of page depth.
