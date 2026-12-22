<!-- part: Data Modeling -->
# Data Modeling: Normalization, Keys, Relationships and Star Schemas
> A sound model uses normalization to protect integrity in OLTP systems and dimensional design to make reporting fast and understandable.

## Why modeling matters
Schema mistakes are the most expensive to fix: they spread into queries, applications and reports. Modeling means identifying **entities** (things you track), **attributes** (facts about them) and **relationships**, then expressing them as tables, keys and constraints. Start from business rules, not screens.

## Keys
- **Primary key**: uniquely identifies a row; not null. Backed by a unique index (clustered by default).
- **Candidate key**: any column set that could be the primary key.
- **Alternate key**: a candidate key not chosen, enforced with a UNIQUE constraint.
- **Foreign key**: references a key in another table, enforcing referential integrity.
- **Surrogate key**: a system-generated meaningless value (identity, sequence, GUID).
- **Natural key**: a real-world attribute (email, ISBN, country code).

Surrogate versus natural: use a narrow surrogate for the primary key (stable, small, join-friendly), and enforce the natural key with a unique constraint. Natural keys change (emails, names) and are often wide or composite. Pure natural keys are fine for small stable lookup data such as `CountryCode char(2)`.

```sql
CREATE TABLE dbo.OrderLine
(
    OrderId   int NOT NULL,
    LineNo    smallint NOT NULL,
    ProductId int NOT NULL,
    Qty       int NOT NULL CHECK (Qty > 0),
    CONSTRAINT PK_OrderLine PRIMARY KEY (OrderId, LineNo),
    CONSTRAINT FK_OrderLine_Order   FOREIGN KEY (OrderId)   REFERENCES dbo.[Order](OrderId) ON DELETE CASCADE,
    CONSTRAINT FK_OrderLine_Product FOREIGN KEY (ProductId) REFERENCES dbo.Product(ProductId)
);
CREATE INDEX IX_OrderLine_Product ON dbo.OrderLine (ProductId);
```

SQL Server does **not** automatically index foreign key columns. Index them yourself; otherwise deletes and updates on the parent scan the child table and cause blocking. Keep foreign keys **trusted** (`WITH CHECK`); untrusted constraints (disabled and re-enabled `WITH NOCHECK`) cannot help the optimizer. Be cautious with `ON DELETE CASCADE` chains, which can multiply deletes and lock more than expected.

**How it flows — deleting a parent row with and without an FK index**

```mermaid
flowchart TD
  A["DELETE FROM dbo.Order<br/>WHERE OrderId = 500"]:::input --> B["Foreign key check<br/>children in OrderLine?"]:::logic
  B --> C{"Index on OrderLine.OrderId?"}:::logic
  C -->|yes| D["Index seek<br/>few reads, few locks"]:::data
  C -->|no| E["Scan the whole child table<br/>locks many rows, may escalate"]:::warn
  E --> F["Other sessions blocked<br/>deadlock risk"]:::warn
  D --> G{"ON DELETE CASCADE?"}:::logic
  G -->|yes| H["Delete child rows first<br/>then the parent"]:::step
  G -->|no, children exist| I["Error 547<br/>delete rejected"]:::warn
  G -->|no children| J["Parent row deleted"]:::output
  H --> J
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
SQL Server does not index foreign keys for you; without that index every parent delete scans the child table, while CASCADE or an error decides what happens to existing children.

## Relationships
```mermaid
erDiagram
    CUSTOMER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_LINE : contains
    PRODUCT ||--o{ ORDER_LINE : "appears in"
    CATEGORY ||--o{ PRODUCT : groups
    CUSTOMER {
        int CustomerId PK
        string Email UK
        string FullName
    }
    ORDER {
        int OrderId PK
        int CustomerId FK
        datetime2 OrderDate
    }
    ORDER_LINE {
        int OrderId PK
        int LineNo PK
        int ProductId FK
        int Qty
    }
    PRODUCT {
        int ProductId PK
        int CategoryId FK
        decimal Price
    }
    CATEGORY {
        int CategoryId PK
        string Name
    }
```

- **One-to-many** (customer to orders): foreign key on the many side.
- **Many-to-many** (students and courses): a **junction table** with a composite primary key and two foreign keys.
- **One-to-one**: rare; foreign key with a unique constraint, used for optional attribute groups or vertical splits.
- **Self-reference**: hierarchies (employee to manager); consider `hierarchyid` or closure tables for deep trees.

## Normalization
Normalization removes redundancy to prevent update, insert and delete anomalies.

| Form | Rule | Example fix |
|---|---|---|
| 1NF | Atomic values, no repeating groups | No comma-separated `Phones` column; use a Phone table |
| 2NF | Every non-key attribute depends on the whole key | Move product name out of an (OrderId, ProductId) line table |
| 3NF | Non-key attributes depend only on the key, not on each other | Move `CityName` determined by `PostalCode` to its own table |
| BCNF | Every determinant is a candidate key | Resolve overlapping candidate keys |

A memory aid: every attribute depends on "the key, the whole key and nothing but the key". Aim for 3NF in OLTP; it makes writes cheap and consistent. **Denormalize deliberately**, with measurement, for read performance: store computed totals, snapshot prices on an order line (a legitimate copy of the price at purchase time, not a redundancy), or use indexed views. Mark such copies in documentation and keep them correct with constraints, triggers or application code.

**How it flows — normalizing a flat table to 3NF**

```mermaid
flowchart LR
  A["Flat OrderRow<br/>OrderId, Product, ProductName, Phones, PostalCode, CityName"]:::input --> B["1NF: atomic values<br/>Phones list moves to Phone table"]:::step
  B --> C["2NF: whole key<br/>ProductName depends only on ProductId, move out"]:::step
  C --> D["3NF: nothing but the key<br/>CityName depends on PostalCode, move out"]:::step
  D --> E["Narrow tables with keys and FKs<br/>one fact in one place"]:::data
  E --> F["No update, insert or delete anomalies"]:::output
  E --> G{"Read path too slow, measured?"}:::logic
  G -->|yes| H["Denormalize on purpose<br/>stored total, indexed view, price snapshot"]:::warn
  H --> I["Keep copy correct<br/>constraint, trigger or app code"]:::step
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each normal form removes one kind of dependency until every attribute depends on the key, the whole key and nothing but the key; denormalize afterwards, only for measured read needs.

Common anti-patterns:
- **EAV** (entity-attribute-value) tables: flexible but impossible to constrain or query efficiently; prefer sparse columns, JSON columns for truly dynamic attributes, or subtype tables.
- **Multi-purpose columns** and "one true lookup table".
- Storing lists in a string column.
- Generic `Type` plus `Id` polymorphic foreign keys that cannot be enforced.
- Using `NULL` to mean several different things.

## From model to design process
```mermaid
flowchart LR
    A["Business requirements"] --> B["Conceptual model: entities"]
    B --> C["Logical model: keys and normalization"]
    C --> D["Physical model: types, indexes, partitions"]
    D --> E["Deploy and review with real workload"]
```

## OLTP versus reporting
| Aspect | OLTP | Analytical / reporting |
|---|---|---|
| Workload | Many short reads and writes | Fewer, large scans and aggregations |
| Design | Normalized (3NF) | Dimensional (star or snowflake) |
| Indexes | B-tree, narrow | Columnstore |
| Concurrency | High, row-level | Read mostly, batch loads |

**How it flows — from OLTP to a star schema for reporting**

```mermaid
flowchart LR
  A["OLTP database<br/>3NF, short transactions"]:::input --> B["Extract<br/>ETL, replication or Fabric mirroring"]:::step
  B --> C["Transform<br/>surrogate keys, join to flat dimensions"]:::logic
  C --> D["Dimension tables<br/>DimDate, DimCustomer, DimProduct"]:::data
  C --> E["Fact table at declared grain<br/>one row per order line"]:::data
  D --> F["Star join<br/>fact to dimensions on keys"]:::step
  E --> F
  F --> G["Columnstore scan and aggregate<br/>fast reports, no OLTP blocking"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Data is copied out of the normalized OLTP system, reshaped into facts and dimensions, and queried there so reports never compete with transactions.

Running heavy reports on the OLTP database causes blocking and cache churn. Options: readable secondary replicas, a separate reporting database fed by ETL or replication, or Azure Synapse and Microsoft Fabric for large analytics, with Fabric mirroring supporting near-real-time copies.

## Star schema
A **star schema** has a central **fact table** (measurable events at a declared **grain**, such as one row per order line) surrounded by **dimension tables** (descriptive context: date, customer, product).

```mermaid
erDiagram
    FACT_SALES }o--|| DIM_DATE : "sold on"
    FACT_SALES }o--|| DIM_CUSTOMER : "bought by"
    FACT_SALES }o--|| DIM_PRODUCT : "item"
    FACT_SALES }o--|| DIM_STORE : "sold at"
    FACT_SALES {
        int DateKey FK
        int CustomerKey FK
        int ProductKey FK
        int StoreKey FK
        int Quantity
        decimal Amount
    }
    DIM_DATE {
        int DateKey PK
        date FullDate
        int Year
        int Month
    }
    DIM_CUSTOMER {
        int CustomerKey PK
        string Name
        string Segment
    }
    DIM_PRODUCT {
        int ProductKey PK
        string Name
        string Category
    }
    DIM_STORE {
        int StoreKey PK
        string City
    }
```

Design guidelines:
- Declare the **grain** first; every fact row must match it.
- Use integer **surrogate keys** in dimensions, and a pre-built date dimension (key like 20260315).
- Facts are numeric and mostly additive (amounts, quantities); semi-additive measures (balances) and non-additive (ratios) need care.
- Denormalize dimensions (category name stored in the product dimension) for simpler queries; a snowflake normalizes them further at join cost.
- **Slowly changing dimensions**: Type 1 overwrites; Type 2 adds a new row with validity dates and a current flag, preserving history (a temporal table can help); Type 3 keeps a previous-value column.
- Use clustered columnstore on large facts, partition by date, and load via staging with bulk operations.
- Handle unknown members with a "-1 Unknown" dimension row instead of NULL keys.

```sql
SELECT d.[Year], p.Category, SUM(f.Amount) AS Sales
FROM dbo.FactSales AS f
JOIN dbo.DimDate    AS d ON d.DateKey = f.DateKey
JOIN dbo.DimProduct AS p ON p.ProductKey = f.ProductKey
GROUP BY d.[Year], p.Category;
```

## Common mistakes
- Skipping foreign keys and constraints, leaving orphan rows.
- No index on foreign key columns.
- Using a wide composite natural key as the clustered key.
- Over-normalizing lookup trivia or under-normalizing transactional data.
- Building reports straight off normalized tables with many joins at scale.
- Mixing grains in one fact table.

## Going deeper

### Audit your model from the catalog
Foreign keys without a supporting index, untrusted constraints and tables without a primary key are the three most common structural defects. Each is findable:

```sql
-- 1. Foreign keys whose child columns are not the leading columns of any index
SELECT OBJECT_SCHEMA_NAME(fk.parent_object_id) + '.' + OBJECT_NAME(fk.parent_object_id) AS child_table,
       fk.name AS fk_name, COL_NAME(fkc.parent_object_id, fkc.parent_column_id) AS child_col
FROM sys.foreign_keys AS fk
JOIN sys.foreign_key_columns AS fkc ON fkc.constraint_object_id = fk.object_id AND fkc.constraint_column_id = 1
WHERE NOT EXISTS (SELECT 1 FROM sys.index_columns AS ic
                  WHERE ic.object_id = fkc.parent_object_id AND ic.column_id = fkc.parent_column_id
                    AND ic.key_ordinal = 1);

-- 2. Untrusted foreign keys and check constraints
SELECT name, OBJECT_NAME(parent_object_id) AS tbl, is_disabled, is_not_trusted
FROM sys.foreign_keys WHERE is_not_trusted = 1
UNION ALL
SELECT name, OBJECT_NAME(parent_object_id), is_disabled, is_not_trusted
FROM sys.check_constraints WHERE is_not_trusted = 1;

-- 3. Tables with no primary key
SELECT s.name, t.name FROM sys.tables AS t JOIN sys.schemas AS s ON s.schema_id = t.schema_id
WHERE NOT EXISTS (SELECT 1 FROM sys.indexes AS i WHERE i.object_id = t.object_id AND i.is_primary_key = 1);
```

```text
child_table    fk_name               child_col
dbo.OrderLine  FK_OrderLine_Product  ProductId
```

Fix an untrusted constraint by re-validating it: `ALTER TABLE dbo.OrderLine WITH CHECK CHECK CONSTRAINT FK_OrderLine_Product;`. Trusted foreign keys let the optimizer **eliminate joins**: a query that joins `OrderLine` to `Product` but selects nothing from `Product` can skip the join entirely, because the key guarantees exactly one match. This is also why `ON DELETE` rules and `NOT NULL` on the FK column affect plan quality.

### Choosing the clustered key: numbers
| Key | Width | Rows per 8 KB page in a nonclustered leaf (key + clustering key) | Notes |
|---|---|---|---|
| `int IDENTITY` | 4 bytes | very high | Ever-increasing, narrow, safe default; 2.1 billion limit |
| `bigint IDENTITY` | 8 bytes | high | Use for events and logs |
| `uniqueidentifier` (NEWID) | 16 bytes | lower | Random inserts split pages; 30 to 50 percent fragmentation within days |
| `uniqueidentifier` (NEWSEQUENTIALID or UUIDv7 style) | 16 bytes | lower | Mostly sequential; safe for distributed generation |
| Wide natural composite | 40+ bytes | low | Copied into *every* nonclustered index |

The clustering key is replicated into each nonclustered index row, so a 16-byte GUID clustered key on a table with five indexes adds roughly `rows * 5 * 12` extra bytes compared with an int, and every key lookup compares wider values. A GUID is still acceptable when ids must be generated client-side; use sequential generation, or keep the clustered index on an `int` or `datetime2` and the GUID as a nonclustered primary key. Check page splits with `sys.dm_db_index_operational_stats` (`leaf_allocation_count`) and the `Page Splits/sec` counter.

### A junction table and a self-referencing hierarchy
```sql
CREATE TABLE dbo.StudentCourse
(
    StudentId int NOT NULL REFERENCES dbo.Student(StudentId),
    CourseId  int NOT NULL REFERENCES dbo.Course(CourseId),
    EnrolledOn date NOT NULL DEFAULT CAST(SYSUTCDATETIME() AS date),
    CONSTRAINT PK_StudentCourse PRIMARY KEY (StudentId, CourseId)
);
CREATE INDEX IX_StudentCourse_Course ON dbo.StudentCourse (CourseId, StudentId);  -- reverse access path
```
The composite primary key serves "courses of a student"; the reverse index serves "students of a course". Attributes of the relationship itself (the enrolment date, grade) live here, which is how you know a junction table is really a first-class entity.

Hierarchies with a self-reference read well with a recursive CTE:

```sql
WITH Tree AS (
    SELECT EmployeeId, ManagerId, Name, 0 AS Depth FROM dbo.Employee WHERE ManagerId IS NULL
    UNION ALL
    SELECT e.EmployeeId, e.ManagerId, e.Name, t.Depth + 1
    FROM dbo.Employee AS e JOIN Tree AS t ON e.ManagerId = t.EmployeeId
)
SELECT REPLICATE('  ', Depth) + Name AS org, Depth FROM Tree ORDER BY Depth, Name;
```

```text
org               Depth
Ada                0
  Grace            1
  Linus            1
    Margaret       2
```
Trade-offs: adjacency list (ManagerId) is simple and cheap to write, but subtree queries need recursion (default `MAXRECURSION` is 100). A **closure table** (ancestor, descendant, depth) makes subtree queries a plain join at the cost of O(depth) rows per insert. `hierarchyid` stores the path compactly and supports `IsDescendantOf`, but moves of a subtree need application care. SQL Server 2017 also offers **graph tables** (`AS NODE`, `AS EDGE`, `MATCH`) for many-to-many relationship traversal, and shortest-path in 2019.

### Design decisions with real consequences
**Nullable versus not null.** `NOT NULL` columns carry no null-bitmap cost and give the optimizer facts for join elimination. Add a default and a check instead of NULL when a sensible value exists. Use NULL only for "unknown" or "not applicable", and prefer a separate subtype table when whole groups of columns are optional.

**Data types as part of the model.** `money` and `float` are not for money: `decimal(19,4)` is exact. `datetime2(0)` uses 6 bytes versus 8 for `datetime`; store UTC and the offset when local time matters (`datetimeoffset`). `varchar` costs half of `nvarchar` for Latin data, and UTF-8 collations (2019+) make `varchar` universal at a modest size cost for non-Latin text. `char(2)` for ISO country is right; `varchar(max)` for names is not, since it blocks indexing and can spill off-row.

**Soft delete.** An `IsDeleted bit` plus a *filtered unique index* (`CREATE UNIQUE INDEX UX_Customer_Email ON dbo.Customer(Email) WHERE IsDeleted = 0`) keeps uniqueness for live rows only. The cost is that every query must filter; wrap it in a view or use row-level security predicate to enforce it. Temporal tables or an archive table are often cleaner.

**Row versioning for optimistic concurrency.** Add `RowVer rowversion` and have the application send `WHERE Id = @id AND RowVer = @ver`; zero rows affected signals a conflict. EF Core's `[Timestamp]` maps to exactly this.

**Computed columns for derived values.** `ALTER TABLE dbo.OrderLine ADD LineTotal AS (Qty * UnitPrice) PERSISTED;` stays correct automatically and can be indexed; it beats a manually maintained copy.

**Check constraints as documentation that executes.** `CHECK (EndDate >= StartDate)`, `CHECK (Status IN ('N','P','S'))`. Prefer lookup tables with a foreign key when the set changes at runtime.

### Star schema: loading and querying in detail
A Type 2 dimension row and the lookup of the right version when loading facts:

```sql
CREATE TABLE dbo.DimCustomer
(
    CustomerKey int IDENTITY PRIMARY KEY,     -- surrogate
    CustomerId  int NOT NULL,                 -- business key
    Name nvarchar(100) NOT NULL, Segment varchar(20) NOT NULL,
    ValidFrom date NOT NULL, ValidTo date NOT NULL DEFAULT '9999-12-31', IsCurrent bit NOT NULL DEFAULT 1
);

-- Close the old version and open a new one when the segment changes
UPDATE d SET d.ValidTo = @today, d.IsCurrent = 0
OUTPUT @today, inserted.CustomerId, inserted.Name, s.Segment
INTO #newVersions (ValidFrom, CustomerId, Name, Segment)
FROM dbo.DimCustomer AS d JOIN stg.Customer AS s ON s.CustomerId = d.CustomerId
WHERE d.IsCurrent = 1 AND d.Segment <> s.Segment;

INSERT dbo.DimCustomer (CustomerId, Name, Segment, ValidFrom)
SELECT CustomerId, Name, Segment, ValidFrom FROM #newVersions;

-- Fact load picks the dimension version valid at the sale date
INSERT dbo.FactSales (DateKey, CustomerKey, ProductKey, Quantity, Amount)
SELECT CONVERT(int, FORMAT(s.SaleDate, 'yyyyMMdd')), c.CustomerKey, p.ProductKey, s.Qty, s.Amount
FROM stg.Sales AS s
JOIN dbo.DimCustomer AS c ON c.CustomerId = s.CustomerId AND s.SaleDate >= c.ValidFrom AND s.SaleDate < c.ValidTo
JOIN dbo.DimProduct  AS p ON p.ProductId = s.ProductId AND p.IsCurrent = 1;
```
(`FORMAT` is slow, about 20 times slower than `CONVERT(char(8), date, 112)`; avoid it in loads.)

Typical warehouse performance numbers: a clustered columnstore fact table compresses 5 to 10 times versus rowstore, scans in batch mode at hundreds of millions of rows per second per core, and benefits from ordered ingestion (row groups of 1,048,576 rows with min/max metadata enable **segment elimination** on the date key). Load in batches of at least 102,400 rows to go straight to compressed row groups; smaller trickle inserts land in open delta stores. Add a nonclustered B-tree index to the columnstore only for point lookups.

```mermaid
flowchart LR
    SRC["Source systems"] --> STG["Staging tables"]
    STG --> DIM["Load dimensions: SCD 1 and 2"]
    DIM --> FACT["Load facts: key lookup"]
    FACT --> AGG["Aggregates and semantic model"]
```

Fact table kinds: **transaction** (one row per event), **periodic snapshot** (one row per entity per period, with semi-additive balances) and **accumulating snapshot** (one row per process instance, updated as milestones occur, with several date keys). Factless facts record events with no measure, such as attendance. A **degenerate dimension** is an identifier like an order number stored directly in the fact table. A **junk dimension** collapses low-cardinality flags into one small table. **Conformed dimensions** (the same DimDate and DimCustomer shared across facts) are what allow cross-process reporting.

### Version notes
- 2016 SP1: columnstore, partitioning and compression in all editions.
- 2017: graph tables; 2019: shortest path, UTF-8 collations, `OPTIMIZE_FOR_SEQUENTIAL_KEY`.
- 2022: ledger tables for tamper-evident rows; Azure Synapse Link and Fabric mirroring for analytics without ETL; `GENERATE_SERIES` is handy to build a date dimension.
- 2025: native vector type for embeddings alongside relational design; regular expressions for validation checks.

Building a date dimension in one statement:

```sql
SELECT CONVERT(int, CONVERT(char(8), d, 112)) AS DateKey, d AS FullDate,
       YEAR(d) AS [Year], MONTH(d) AS [Month], DATENAME(WEEKDAY, d) AS DayName
INTO dbo.DimDate
FROM (SELECT DATEADD(DAY, value, '2020-01-01') AS d FROM GENERATE_SERIES(0, 4017)) AS x;   -- 2022+
```

### Senior interview angles
1. "Surrogate key everywhere?" Not for tiny immutable lookups, but yes for entities, with the natural key kept unique.
2. "Why did the optimizer remove a join?" A trusted FK plus a non-null column guarantees the match, so unreferenced joined tables are redundant.
3. "How do you model a many-to-many with attributes?" A junction table promoted to an entity, with its own surrogate or composite key.
4. "Normalization versus performance?" Normalize first, then denormalize only measured hot paths and enforce the copies.
5. "What is the grain and why does it matter?" It fixes what a fact row means; mixing grains causes double counting when you sum.

## Key points
- Use narrow surrogate primary keys and enforce natural keys with unique constraints.
- Foreign keys protect integrity and help the optimizer; index them yourself.
- Normalize OLTP to 3NF; denormalize deliberately and measure.
- Many-to-many relationships need a junction table.
- Avoid EAV, multi-purpose columns and delimited lists.
- Separate analytics from OLTP via replicas, ETL, or a warehouse.
- Star schemas use fact tables at a declared grain plus denormalized dimensions.
- Slowly changing dimensions track history, with Type 2 as the common choice.

## Quiz
Q: Which statement about foreign keys in SQL Server is true?
- [ ] They automatically create an index on the child column
- [x] They do not create an index automatically, so you should index the child column yourself
- [ ] They cannot be used with surrogate keys

Why: Missing child-side indexes cause scans and blocking during parent deletes or updates.

Q: Which normal form removes dependencies between non-key attributes?
- [ ] 1NF
- [ ] 2NF
- [x] 3NF

Why: Third normal form requires attributes to depend on the key only, not on other non-key attributes.

Q: What defines the grain of a fact table?
- [ ] The number of dimensions
- [x] What a single row represents, such as one order line
- [ ] The clustered index

Why: Declaring the grain first keeps measures consistent and prevents double counting.

Q: What does a Type 2 slowly changing dimension do?
- [ ] Overwrites the old value
- [x] Adds a new row with validity dates, preserving history
- [ ] Deletes the old row

Why: Type 2 keeps every version, enabling historical reporting.

Q: Why does a foreign key that is not trusted (is_not_trusted = 1) matter?
- [ ] It stops enforcing new inserts
- [x] The optimizer cannot rely on it for join elimination and other simplifications, and existing rows were never validated
- [ ] It makes the child table read-only

Why: Re-enabling WITH NOCHECK leaves old rows unchecked, so the engine ignores the constraint for plan simplification until you re-validate it WITH CHECK.

Q: Why is a random GUID as the clustered key problematic compared with an int identity?
- [ ] GUIDs cannot be unique
- [x] Random inserts cause page splits and fragmentation, and the wide key is copied into every nonclustered index
- [ ] GUIDs cannot be primary keys

Why: Non-sequential keys scatter inserts across the B-tree, while the 16-byte clustering key inflates all secondary indexes.
