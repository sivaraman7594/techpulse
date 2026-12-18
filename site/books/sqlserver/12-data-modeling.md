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
