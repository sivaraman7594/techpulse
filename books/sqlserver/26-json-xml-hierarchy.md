<!-- part: Query reference & cookbook -->
# JSON, XML and Hierarchical Data Cookbook

> Produce and shred JSON and XML, index JSON through computed columns, and model trees and graphs with recursive CTEs, hierarchyid and graph tables.

Samples use the Sales schema from chapter 20. Tags: **[2016]** JSON basics, **[2022]** `JSON_OBJECT`, `JSON_ARRAY`, `JSON_PATH_EXISTS`, `ISJSON` with type, **[2025]** native `json` type, `JSON_OBJECTAGG`, `JSON_ARRAYAGG`, **[2017]** graph tables, **[2019]** `SHORTEST_PATH`. **[Azure]** means available in Azure SQL.

```mermaid
flowchart LR
    T["Relational tables"] -->|"FOR JSON / FOR XML"| D["JSON or XML text"]
    D -->|"OPENJSON / nodes()"| T
    D -->|"JSON_VALUE / value()"| S["Scalar values"]
    D -->|"JSON_MODIFY / modify()"| D
    S -->|"computed column + index"| I["Fast lookups"]
```

## Producing JSON

### FOR JSON PATH

`PATH` gives full control: column aliases with dots create nested objects.

```sql
SELECT c.CustomerId AS [id],
       c.Name       AS [name],
       c.Country    AS [address.country],
       c.Email      AS [contact.email]
FROM   Sales.Customers c
WHERE  c.CustomerId IN (1, 4)
FOR JSON PATH, ROOT('customers');
```

```json
{"customers":[
  {"id":1,"name":"Contoso Ltd","address":{"country":"USA"},"contact":{"email":"buy@contoso.com"}},
  {"id":4,"name":"Tailspin Toys","address":{"country":"UK"}}
]}
```

NULL properties are omitted by default (Tailspin has no email). Add `INCLUDE_NULL_VALUES` to emit `"email":null`, and `WITHOUT_ARRAY_WRAPPER` to emit a single object instead of an array.

### Nested arrays with a correlated subquery

```sql
SELECT o.OrderId AS [orderId], o.OrderDate AS [date], o.Status AS [status],
       (SELECT l.LineNo AS [line], p.Name AS [product], l.Quantity AS [qty], l.UnitPrice AS [price]
        FROM   Sales.OrderLines l JOIN Sales.Products p ON p.ProductId = l.ProductId
        WHERE  l.OrderId = o.OrderId
        FOR JSON PATH) AS [lines]
FROM   Sales.Orders o
WHERE  o.OrderId = 1
FOR JSON PATH, WITHOUT_ARRAY_WRAPPER;
```

```json
{"orderId":1,"date":"2025-01-10","status":"Closed","lines":[
  {"line":1,"product":"Road Bike","qty":1,"price":1200.00},
  {"line":2,"product":"Helmet","qty":1,"price":45.00}]}
```

A subquery with `FOR JSON` embedded in another `FOR JSON` is treated as JSON, not escaped text. If you embed a plain string column that already holds JSON, wrap it in `JSON_QUERY(col)` to avoid double escaping.

### FOR JSON AUTO

```sql
SELECT o.OrderId, o.OrderDate, l.LineNo, l.Quantity
FROM   Sales.Orders o JOIN Sales.OrderLines l ON l.OrderId = o.OrderId
WHERE  o.OrderId <= 2
FOR JSON AUTO;
```

`AUTO` nests automatically according to the join order and table aliases (`"l":[...]` under each order). It is quick for prototypes but you cannot rename keys easily, so production code uses `PATH`.

### JSON_OBJECT, JSON_ARRAY [2022] [Azure]

```sql
SELECT JSON_OBJECT('id': CustomerId, 'name': Name, 'email': Email ABSENT ON NULL) AS doc
FROM   Sales.Customers WHERE CustomerId = 4;
-- {"id":4,"name":"Tailspin Toys"}        (ABSENT ON NULL drops the key; NULL ON NULL is the default)

SELECT JSON_ARRAY(1, 'two', NULL, JSON_OBJECT('k': 3) NULL ON NULL);
-- [1,"two",null,{"k":3}]
```

These constructors build documents without string concatenation and handle quoting and escaping correctly.

### JSON_OBJECTAGG and JSON_ARRAYAGG [2025] [Azure]

```sql
-- One object per category: { productName: price, ... }
SELECT Category,
       JSON_OBJECTAGG(Name : ListPrice) AS PriceList,
       JSON_ARRAYAGG(Name ORDER BY Name) AS Names
FROM   Sales.Products
GROUP BY Category;
```

| Category | PriceList | Names |
|---|---|---|
| Accessories | {"Helmet":45.00,"Water Bottle":9.50,"Bike Lock":30.00} | ["Bike Lock","Helmet","Water Bottle"] |
| Bikes | {"Road Bike":1200.00,"Mountain Bike":1800.00} | ["Mountain Bike","Road Bike"] |

Before 2025 build the same thing with `FOR JSON PATH` on a derived table, or `'[' + STRING_AGG(...) + ']'` with careful `STRING_ESCAPE(x, 'json')`.

## Reading JSON

### ISJSON, JSON_VALUE, JSON_QUERY

```sql
DECLARE @j nvarchar(max) = N'{
  "orderId": 42,
  "customer": {"id": 1, "name": "Contoso Ltd", "tags": ["vip","eu"]},
  "lines": [ {"sku":"RB-1","qty":1}, {"sku":"HL-9","qty":3} ],
  "paid": true, "note": null
}';

SELECT ISJSON(@j)                                   AS IsValid,        -- 1
       JSON_VALUE(@j, '$.orderId')                  AS OrderId,        -- '42' (always nvarchar(4000))
       JSON_VALUE(@j, '$.customer.name')            AS CustName,       -- Contoso Ltd
       JSON_VALUE(@j, '$.customer.tags[1]')         AS SecondTag,      -- eu
       JSON_VALUE(@j, '$.lines[1].qty')             AS Qty,            -- 3
       JSON_QUERY(@j, '$.customer')                 AS CustObject,     -- {"id":1,...}
       JSON_QUERY(@j, '$.lines')                    AS LinesArray,
       JSON_VALUE(@j, '$.note')                     AS NoteIsNull,     -- NULL
       JSON_PATH_EXISTS(@j, '$.customer.tags')      AS HasTags;        -- 1 [2022]
```

| Function | Returns | When the path is an object or array |
|---|---|---|
| `JSON_VALUE` | One scalar as `nvarchar(4000)` | NULL in lax mode (error in `strict`) |
| `JSON_QUERY` | Object or array text | NULL if the path is a scalar |
| `ISJSON(x [, type])` | 1 / 0 (type filter `VALUE`, `ARRAY`, `OBJECT`, `SCALAR` **[2022]**) | |
| `JSON_PATH_EXISTS` **[2022]** | 1 / 0 | |

Path modes: `lax` (default) returns NULL on a missing path; `strict` raises an error: `JSON_VALUE(@j, 'strict $.missing')`. Convert explicitly: `CAST(JSON_VALUE(@j,'$.orderId') AS int)`. `JSON_VALUE` returns NULL for values longer than 4000 characters in lax mode; use `OPENJSON` for large strings.

### OPENJSON with an explicit schema

```sql
SELECT l.sku, l.qty
FROM   OPENJSON(@j, '$.lines')
       WITH (sku varchar(20) '$.sku', qty int '$.qty') AS l;
```

| sku | qty |
|---|---|
| RB-1 | 1 |
| HL-9 | 3 |

```sql
-- Shred a document with nested structure in one pass
SELECT d.orderId, d.paid, c.name AS customer, c.tags, ln.sku, ln.qty
FROM   OPENJSON(@j)
       WITH (orderId int '$.orderId',
             paid    bit '$.paid',
             customer nvarchar(max) '$.customer' AS JSON,         -- keep as JSON fragment
             lines    nvarchar(max) '$.lines'    AS JSON) AS d
CROSS APPLY OPENJSON(d.customer) WITH (name nvarchar(100) '$.name', tags nvarchar(max) '$.tags' AS JSON) AS c
CROSS APPLY OPENJSON(d.lines)    WITH (sku varchar(20) '$.sku', qty int '$.qty') AS ln;

-- Without a schema: key/value/type triple, useful for exploring unknown documents
SELECT [key], value, type FROM OPENJSON(@j);     -- type: 0 null, 1 string, 2 number, 3 bool, 4 array, 5 object
```

**How it flows — shredding nested JSON**

```mermaid
flowchart LR
  A["JSON document<br/>orderId, customer, lines"]:::input --> B["OPENJSON with schema<br/>orderId, paid, customer AS JSON, lines AS JSON"]:::logic
  B --> C["One row<br/>scalars plus two JSON fragments"]:::data
  C --> D["CROSS APPLY OPENJSON customer<br/>name, tags"]:::step
  C --> E["CROSS APPLY OPENJSON lines<br/>one row per line"]:::step
  D --> F["Joined result<br/>order x customer x lines"]:::output
  E --> F
  B -.->|AS JSON missing| G["Fragment column is NULL"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The first pass pulls out scalars and keeps nested parts as JSON fragments. Each fragment is then opened by its own CROSS APPLY, giving one output row per array element.

`AS JSON` is required to return an object or array fragment; without it the column is NULL. Bulk-load pattern: `INSERT ... SELECT ... FROM OPENROWSET(BULK 'orders.json', SINGLE_CLOB) AS f CROSS APPLY OPENJSON(f.BulkColumn) WITH (...)`.

### Passing a list of rows to a procedure

```sql
CREATE OR ALTER PROCEDURE Sales.uspBulkPrice @Json nvarchar(max)
AS
    UPDATE p SET ListPrice = j.price
    FROM   Sales.Products p
    JOIN   OPENJSON(@Json) WITH (id int '$.id', price decimal(10,2) '$.price') j ON j.id = p.ProductId;
GO
EXEC Sales.uspBulkPrice N'[{"id":1,"price":1250},{"id":2,"price":1850}]';
```

## Modifying JSON

```sql
DECLARE @d nvarchar(max) = N'{"name":"Contoso","tags":["vip"],"limit":100}';

SET @d = JSON_MODIFY(@d, '$.limit', 250);                          -- update
SET @d = JSON_MODIFY(@d, '$.region', 'EU');                        -- add (lax mode)
SET @d = JSON_MODIFY(@d, '$.tags', JSON_QUERY('["vip","eu"]'));    -- replace array (wrap with JSON_QUERY!)
SET @d = JSON_MODIFY(@d, 'append $.tags', 'gold');                 -- append to array
SET @d = JSON_MODIFY(@d, '$.name', NULL);                          -- delete a key
SELECT @d;
-- {"tags":["vip","eu","gold"],"limit":250,"region":"EU"}

-- Rename a key (modify twice)
SET @d = JSON_MODIFY(JSON_MODIFY(@d, '$.credit', JSON_VALUE(@d, '$.limit')), '$.limit', NULL);
```

`JSON_MODIFY` returns a new string; it never edits in place. If you pass a JSON string as a value it is inserted as an escaped string, so wrap objects and arrays in `JSON_QUERY(...)`. Update a column: `UPDATE t SET doc = JSON_MODIFY(doc, '$.status', 'done') WHERE ...`.

## The json data type [2025] [Azure]

```sql
CREATE TABLE dbo.OrderDocs
(
    DocId int IDENTITY PRIMARY KEY,
    OrderId int NOT NULL,
    Doc json NOT NULL                                   -- native binary JSON
);

INSERT dbo.OrderDocs (OrderId, Doc) VALUES (1, '{"channel":"web","items":[{"sku":"RB-1","qty":1}]}');

SELECT JSON_VALUE(Doc, '$.channel') AS Channel FROM dbo.OrderDocs;

-- The modify method updates one property in place (UPDATE only)
UPDATE dbo.OrderDocs SET Doc.modify('$.channel', 'partner') WHERE DocId = 1;
```

| | `nvarchar(max)` holding JSON | `json` type [2025] |
|---|---|---|
| Storage | UTF-16 text | Optimized binary (UTF-8) |
| Validation | `CHECK (ISJSON(col) = 1)` needed | Built in, invalid input rejected |
| Read a path | Parse on every call | Direct navigation, faster |
| Update one property | Rewrites whole value | `modify()` updates efficiently |
| Duplicate keys | Preserved | Last wins (normalized) |
| Compatibility | Everywhere | 2025 / Azure, client drivers must support it |

Key order and whitespace are not preserved in the binary form. SQL Server 2025 also previews a **JSON index** (`CREATE JSON INDEX ... FOR ('$.items[*].sku')`) for path-based predicates on `json` columns; treat it as preview syntax.

## Indexing JSON with computed columns

Before native JSON indexes, you make a path searchable by exposing it as a computed column and indexing that.

```sql
ALTER TABLE dbo.OrderDocs
    ADD Channel AS CAST(JSON_VALUE(Doc, '$.channel') AS varchar(20));   -- virtual, deterministic

CREATE NONCLUSTERED INDEX IX_OrderDocs_Channel ON dbo.OrderDocs (Channel);

SELECT DocId FROM dbo.OrderDocs WHERE Channel = 'web';                  -- index seek
-- Also seeks:  WHERE JSON_VALUE(Doc, '$.channel') = 'web'   (the optimizer matches the expression)
```

**How it flows — making a JSON path searchable**

```mermaid
flowchart TD
  A["Doc nvarchar max<br/>JSON text per row"]:::data --> B["Computed column Channel<br/>CAST JSON_VALUE as varchar 20"]:::step
  B --> C["Nonclustered index<br/>IX_OrderDocs_Channel"]:::data
  D["Query WHERE Channel = 'web'<br/>or same JSON_VALUE expression"]:::input --> E{"Optimizer matches<br/>expression to column?"}:::logic
  E -->|yes| F["Index seek<br/>no JSON parsing per row"]:::output
  E -->|different path or cast| G["Full scan<br/>parse every document"]:::warn
  C --> E
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The index is built on a typed value extracted from the text once, at write time. Queries must use the identical path and cast to be matched to it.

Tips: use the same path text and cast in queries as in the column definition; cast to the narrowest type (`int`, `date`, `varchar(20)`) to keep the index small; for arrays, shred into a child table with `OPENJSON` in a trigger or ETL step and index that table; a full-text index handles arbitrary text search inside documents.

```sql
-- Validate on the way in when using nvarchar(max)
ALTER TABLE dbo.Docs ADD CONSTRAINT CK_Docs_IsJson CHECK (ISJSON(Body) = 1);
```

## XML

### FOR XML PATH

```sql
SELECT o.OrderId   AS '@id',            -- attribute
       o.OrderDate AS 'Date',           -- element
       (SELECT l.ProductId AS '@product', l.Quantity AS '@qty'
        FROM Sales.OrderLines l WHERE l.OrderId = o.OrderId
        FOR XML PATH('Line'), TYPE) AS 'Lines'
FROM   Sales.Orders o WHERE o.OrderId = 1
FOR XML PATH('Order'), ROOT('Orders');
```

```xml
<Orders><Order id="1"><Date>2025-01-10</Date><Lines><Line product="1" qty="1"/><Line product="3" qty="1"/></Lines></Order></Orders>
```

`TYPE` makes a nested subquery return real `xml`, not escaped text. `FOR XML PATH('')` was the classic string concatenation trick before `STRING_AGG`; it needs `.value('.', 'nvarchar(max)')` to unescape `&amp;`. Modes: `RAW`, `AUTO`, `EXPLICIT`, `PATH`; use `PATH`.

### nodes(), value(), query(), exist(), modify()

```sql
DECLARE @x xml = N'
<Orders>
  <Order id="1" status="Closed"><Total>1245.00</Total><Line sku="RB-1" qty="1"/><Line sku="HL-9" qty="1"/></Order>
  <Order id="2" status="Open"><Total>95.00</Total><Line sku="WB-4" qty="10"/></Order>
</Orders>';

-- Shred to rows: nodes() returns one row per matching element, value() extracts a typed scalar
SELECT o.n.value('@id', 'int')                  AS OrderId,
       o.n.value('@status', 'varchar(12)')       AS Status,
       o.n.value('(Total/text())[1]', 'decimal(12,2)') AS Total,
       l.n.value('@sku', 'varchar(20)')          AS Sku,
       l.n.value('@qty', 'int')                  AS Qty
FROM   @x.nodes('/Orders/Order') AS o(n)
CROSS APPLY o.n.nodes('Line') AS l(n);
```

| OrderId | Status | Total | Sku | Qty |
|---|---|---|---|---|
| 1 | Closed | 1245.00 | RB-1 | 1 |
| 1 | Closed | 1245.00 | HL-9 | 1 |
| 2 | Open | 95.00 | WB-4 | 10 |

```sql
SELECT @x.exist('/Orders/Order[@status="Open"]')              AS HasOpen,          -- 1
       @x.query('/Orders/Order[@id=2]')                       AS Order2Fragment,
       @x.value('count(/Orders/Order)', 'int')                AS OrderCount;       -- 2

SET @x.modify('replace value of (/Orders/Order[@id=2]/@status)[1] with "Closed"');
SET @x.modify('insert <Note>rush</Note> as last into (/Orders/Order[@id=1])[1]');
SET @x.modify('delete /Orders/Order[@id=2]/Line');
```

**How it flows — shredding XML**

```mermaid
flowchart LR
  A["xml variable<br/>Orders with Order and Line"]:::input --> B["nodes '/Orders/Order'<br/>one row per Order element"]:::logic
  B --> C["value '@id', '@status'<br/>typed scalars"]:::step
  B --> D["CROSS APPLY o.n.nodes 'Line'<br/>one row per Line"]:::logic
  D --> E["value '@sku', '@qty'<br/>typed scalars"]:::step
  C --> F["Relational rows<br/>Order columns repeated per Line"]:::output
  E --> F
  C -.->|path not a singleton| G["Error: needs [1]"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
nodes() turns each matching element into a row handle, and value() extracts a typed scalar from it. Nested elements need a second nodes() through CROSS APPLY.

Always put `[1]` in the path given to `value()`; the engine needs a guaranteed singleton. Use `text()` to avoid an extra string conversion. Shredding large XML is slower than `OPENJSON`; for repeated queries add a primary XML index (`CREATE PRIMARY XML INDEX`) and then selective XML or path indexes. `OPENXML` with `sp_xml_preparedocument` is legacy and leaks memory if you forget `sp_xml_removedocument`.

### Typed XML

`CREATE XML SCHEMA COLLECTION` plus `xml(OrdersSchema)` columns validate structure on write and enable better storage. Most modern designs choose JSON for documents and keep XML for integration with systems that require it.

## Recursive CTE hierarchies

```mermaid
flowchart TD
    A["Alice Reed CEO"] --> B["Bob Stone VP Sales"]
    A --> C["Carla Diaz VP Engineering"]
    B --> D["Dan Okoye Sales Manager"]
    D --> E["Eve Park"]
    D --> F["Frank Li"]
    D --> G["Ivy Chen"]
    C --> H["Grace Wu"]
    C --> I["Hugo Brandt"]
```

### Org chart: descendants, path and level

```sql
WITH org AS
(
    SELECT EmployeeId, Name, ManagerId, 1 AS Lvl, CAST(RIGHT('00000' + CAST(EmployeeId AS varchar(5)), 5) AS varchar(900)) AS SortPath
    FROM   Sales.Employees WHERE ManagerId IS NULL
    UNION ALL
    SELECT e.EmployeeId, e.Name, e.ManagerId, o.Lvl + 1,
           CAST(o.SortPath + '/' + RIGHT('00000' + CAST(e.EmployeeId AS varchar(5)), 5) AS varchar(900))
    FROM   Sales.Employees e JOIN org o ON e.ManagerId = o.EmployeeId
)
SELECT REPLICATE('--', Lvl - 1) + Name AS Tree, Lvl
FROM   org ORDER BY SortPath
OPTION (MAXRECURSION 50);
```

| Tree | Lvl |
|---|---|
| Alice Reed | 1 |
| --Bob Stone | 2 |
| ----Dan Okoye | 3 |
| ------Eve Park | 4 |
| ------Frank Li | 4 |
| ------Ivy Chen | 4 |
| --Carla Diaz | 2 |
| ----Grace Wu | 3 |
| ----Hugo Brandt | 3 |

A zero-padded `SortPath` gives a depth-first order. A recursive CTE iterates level by level: the anchor runs once, then the recursive member runs repeatedly on the previous iteration's rows until it returns nothing. The default limit is **100** iterations (error 530); `MAXRECURSION 0` removes it, which is dangerous when a cycle exists.

```sql
-- Subtree headcount and payroll for one manager (Bob, id 2)
WITH sub AS
(
    SELECT EmployeeId, Salary FROM Sales.Employees WHERE EmployeeId = 2
    UNION ALL
    SELECT e.EmployeeId, e.Salary FROM Sales.Employees e JOIN sub s ON e.ManagerId = s.EmployeeId
)
SELECT COUNT(*) - 1 AS Reports, SUM(Salary) AS TotalPayroll FROM sub;      -- 4 reports, 525000 (Bob included)

-- Ancestors (chain of command) for Eve
WITH up AS
(
    SELECT EmployeeId, Name, ManagerId, 0 AS Hops FROM Sales.Employees WHERE EmployeeId = 5
    UNION ALL
    SELECT m.EmployeeId, m.Name, m.ManagerId, u.Hops + 1 FROM Sales.Employees m JOIN up u ON m.EmployeeId = u.ManagerId
)
SELECT Name, Hops FROM up ORDER BY Hops;       -- Eve 0, Dan 1, Bob 2, Alice 3
```

### Cycle protection

```sql
WITH walk AS
(
    SELECT EmployeeId, ManagerId, CAST('/' + CAST(EmployeeId AS varchar(10)) + '/' AS varchar(4000)) AS Visited
    FROM   Sales.Employees WHERE EmployeeId = 5
    UNION ALL
    SELECT e.EmployeeId, e.ManagerId, CAST(w.Visited + CAST(e.EmployeeId AS varchar(10)) + '/' AS varchar(4000))
    FROM   Sales.Employees e JOIN walk w ON e.EmployeeId = w.ManagerId
    WHERE  w.Visited NOT LIKE '%/' + CAST(e.EmployeeId AS varchar(10)) + '/%'      -- stop revisits
)
SELECT * FROM walk;
```

### Bill of materials

```sql
CREATE TABLE dbo.Bom (ParentPart varchar(20) NOT NULL, ChildPart varchar(20) NOT NULL, Qty int NOT NULL,
                      PRIMARY KEY (ParentPart, ChildPart));
INSERT dbo.Bom VALUES ('BIKE','FRAME',1), ('BIKE','WHEEL',2), ('WHEEL','RIM',1), ('WHEEL','SPOKE',32), ('WHEEL','TIRE',1), ('FRAME','TUBE',4);

WITH explode AS
(
    SELECT ParentPart, ChildPart, CAST(Qty AS bigint) AS TotalQty, 1 AS Lvl FROM dbo.Bom WHERE ParentPart = 'BIKE'
    UNION ALL
    SELECT b.ParentPart, b.ChildPart, e.TotalQty * b.Qty, e.Lvl + 1
    FROM   dbo.Bom b JOIN explode e ON b.ParentPart = e.ChildPart
)
SELECT ChildPart, SUM(TotalQty) AS QtyPerBike
FROM   explode
WHERE  ChildPart NOT IN (SELECT ParentPart FROM dbo.Bom)          -- leaf parts only
GROUP BY ChildPart;
```

| ChildPart | QtyPerBike |
|---|---|
| RIM | 2 |
| SPOKE | 64 |
| TIRE | 2 |
| TUBE | 4 |

**How it flows — bill of materials explosion**

```mermaid
flowchart TD
  A["BIKE<br/>qty 1"]:::input --> B["FRAME<br/>1 x 1 = 1"]:::step
  A --> C["WHEEL<br/>1 x 2 = 2"]:::step
  B --> D["TUBE leaf<br/>1 x 4 = 4"]:::data
  C --> E["RIM leaf<br/>2 x 1 = 2"]:::data
  C --> F["SPOKE leaf<br/>2 x 32 = 64"]:::data
  C --> G["TIRE leaf<br/>2 x 1 = 2"]:::data
  D --> H["Filter leaves, SUM by part<br/>QtyPerBike"]:::logic
  E --> H
  F --> H
  G --> H
  H --> I["Purchase list<br/>RIM 2, SPOKE 64, TIRE 2, TUBE 4"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Each level multiplies its quantity by the parent's running total. Only leaf parts are kept, and a part used on several paths is summed.

Quantities multiply down the tree, and the same part can appear on several paths, hence the final `SUM`. Recursive CTE rules: `UNION ALL` only, no `TOP`/`DISTINCT`/aggregates in the recursive member, one reference to itself, matching column types between anchor and recursive member (cast the anchor to the widest type).

## hierarchyid

`hierarchyid` is a compact binary path (`/1/2/3/`) with built-in tree methods.

```sql
CREATE TABLE dbo.OrgNode
(
    Node hierarchyid PRIMARY KEY CLUSTERED,
    Lvl  AS Node.GetLevel() PERSISTED,
    EmployeeId int NOT NULL, Name nvarchar(100) NOT NULL
);
CREATE UNIQUE INDEX UX_OrgNode_Breadth ON dbo.OrgNode (Lvl, Node);      -- breadth-first index

DECLARE @root hierarchyid = hierarchyid::GetRoot();
INSERT dbo.OrgNode (Node, EmployeeId, Name) VALUES (@root, 1, N'Alice Reed');

DECLARE @bob hierarchyid = @root.GetDescendant(NULL, NULL);            -- /1/
INSERT dbo.OrgNode (Node, EmployeeId, Name) VALUES (@bob, 2, N'Bob Stone');
DECLARE @carla hierarchyid = @root.GetDescendant(@bob, NULL);          -- /2/ (after Bob)
INSERT dbo.OrgNode (Node, EmployeeId, Name) VALUES (@carla, 3, N'Carla Diaz');
INSERT dbo.OrgNode (Node, EmployeeId, Name) VALUES (@bob.GetDescendant(NULL, NULL), 4, N'Dan Okoye');   -- /1/1/

SELECT Node.ToString() AS Path, Lvl, Name FROM dbo.OrgNode ORDER BY Node;       -- depth-first order
```

| Path | Lvl | Name |
|---|---|---|
| / | 0 | Alice Reed |
| /1/ | 1 | Bob Stone |
| /1/1/ | 2 | Dan Okoye |
| /2/ | 1 | Carla Diaz |

```sql
SELECT Name FROM dbo.OrgNode WHERE Node.IsDescendantOf(@bob) = 1;        -- Bob and everything below him
SELECT Name FROM dbo.OrgNode WHERE Node.GetAncestor(1) = @bob;            -- direct children
UPDATE dbo.OrgNode SET Node = Node.GetReparentedValue(@bob, @carla) WHERE Node.IsDescendantOf(@bob) = 1 AND Node <> @bob;  -- move subtree
```

| Approach | Subtree query | Move subtree | Integrity | Best for |
|---|---|---|---|---|
| Adjacency list (`ManagerId`) | Recursive CTE | One-row update | FK enforces parent | Most OLTP trees |
| `hierarchyid` | Index range scan | Rewrite descendants | None automatic | Read-heavy, deep trees |
| Materialized path string | `LIKE 'path%'` | Rewrite descendants | None | Simple categories |
| Closure table | Join on ancestor | Many rows | FK | Frequent arbitrary queries |

`hierarchyid` does not guarantee uniqueness or that a parent exists; you enforce those yourself.

## Graph tables [2017] [Azure]

Graph tables model many-to-many relationships; `MATCH` expresses traversals.

```sql
CREATE TABLE dbo.CustomerNode (CustomerId int PRIMARY KEY, Name nvarchar(100)) AS NODE;
CREATE TABLE dbo.ReferredBy   (ReferredOn date) AS EDGE;             -- edge: from referrer to referred

INSERT dbo.CustomerNode (CustomerId, Name) SELECT CustomerId, Name FROM Sales.Customers;

INSERT dbo.ReferredBy ($from_id, $to_id, ReferredOn)
SELECT a.$node_id, b.$node_id, '2025-02-01'
FROM   (VALUES (1,2), (2,3), (3,4), (1,5)) AS v (FromId, ToId)
JOIN   dbo.CustomerNode a ON a.CustomerId = v.FromId
JOIN   dbo.CustomerNode b ON b.CustomerId = v.ToId;
```

```sql
-- Who did Contoso refer directly?
SELECT referred.Name
FROM   dbo.CustomerNode referrer, dbo.ReferredBy r, dbo.CustomerNode referred
WHERE  MATCH(referrer-(r)->referred) AND referrer.Name = N'Contoso Ltd';      -- Fabrikam Inc, Adventure Works

-- Friends of friends (two hops)
SELECT DISTINCT c3.Name
FROM   dbo.CustomerNode c1, dbo.ReferredBy r1, dbo.CustomerNode c2, dbo.ReferredBy r2, dbo.CustomerNode c3
WHERE  MATCH(c1-(r1)->c2-(r2)->c3) AND c1.CustomerId = 1;                        -- Northwind GmbH

-- Transitive closure with SHORTEST_PATH [2019]
SELECT c1.Name AS Start,
       STRING_AGG(c2.Name, ' -> ') WITHIN GROUP (GRAPH PATH) AS Chain,
       LAST_VALUE(c2.Name) WITHIN GROUP (GRAPH PATH) AS Final,
       COUNT(c2.CustomerId) WITHIN GROUP (GRAPH PATH) AS Hops
FROM   dbo.CustomerNode c1, dbo.ReferredBy FOR PATH r, dbo.CustomerNode FOR PATH c2
WHERE  MATCH(SHORTEST_PATH(c1(-(r)->c2)+)) AND c1.CustomerId = 1;
```

| Start | Chain | Final | Hops |
|---|---|---|---|
| Contoso Ltd | Fabrikam Inc | Fabrikam Inc | 1 |
| Contoso Ltd | Fabrikam Inc -> Northwind GmbH | Northwind GmbH | 2 |
| Contoso Ltd | Fabrikam Inc -> Northwind GmbH -> Tailspin Toys | Tailspin Toys | 3 |
| Contoso Ltd | Adventure Works | Adventure Works | 1 |

Graph tables are ordinary tables with hidden `$node_id`, `$edge_id`, `$from_id`, `$to_id` columns. Add `CONSTRAINT ... CONNECTION (dbo.CustomerNode TO dbo.CustomerNode)` to an edge table to restrict which node types it joins, and an index on `($from_id, $to_id)` for traversal speed. Edge-constraint cascade (`ON DELETE CASCADE`) is supported. The `+` and `{1,3}` quantifiers (1 or more, bounded) work only inside `SHORTEST_PATH`.

## Key points
- `FOR JSON PATH` builds nested documents via dotted aliases and correlated subqueries; omit NULLs by default and wrap nested JSON text in `JSON_QUERY` to avoid double escaping.
- `JSON_VALUE` returns a scalar (`nvarchar(4000)`), `JSON_QUERY` returns objects and arrays; lax mode gives NULL where strict mode errors.
- `OPENJSON ... WITH (...)` shreds documents to rows; use `AS JSON` for nested fragments and `CROSS APPLY` to go deeper.
- `JSON_OBJECT`/`JSON_ARRAY` [2022] construct documents safely; `JSON_OBJECTAGG`, `JSON_ARRAYAGG` and the native `json` type are 2025 features.
- Index a JSON property by a computed column on `JSON_VALUE` plus a nonclustered index, and validate text columns with `ISJSON`.
- XML: `FOR XML PATH ... TYPE` to produce, `nodes()` plus `value()` with a `[1]` singleton path to shred, `modify()` for DML.
- Recursive CTEs need an anchor and recursive member joined with `UNION ALL`; guard against cycles and know the default limit of 100.
- A bill of materials multiplies quantities down the tree and aggregates leaf parts at the end.
- `hierarchyid` gives fast subtree queries but no automatic integrity; the adjacency list plus CTE remains the default.
- Graph tables with `MATCH` and `SHORTEST_PATH` fit many-to-many networks such as referrals and recommendations.

## Quiz
Q: Which function returns a JSON object or array fragment from a path?
- [ ] `JSON_VALUE`
- [x] `JSON_QUERY`
- [ ] `ISJSON`
Why: JSON_VALUE returns only scalars, whereas JSON_QUERY returns objects and arrays.

Q: Why must a nested JSON string be wrapped in `JSON_QUERY()` inside `JSON_MODIFY` or FOR JSON?
- [ ] To speed up parsing
- [x] Otherwise it is treated as plain text and inserted as an escaped string
- [ ] To convert it to XML
Why: Without JSON_QUERY the engine cannot know the text is JSON, so it escapes it as a string value.

Q: How do you make `WHERE JSON_VALUE(Doc,'$.channel') = 'web'` fast on `nvarchar(max)` storage?
- [ ] Create a clustered columnstore index
- [x] Add a computed column on that expression and index it
- [ ] Use `OPENJSON` in the WHERE clause
Why: The computed column materializes the path as a typed, indexable value that the optimizer can match.

Q: What happens when a recursive CTE exceeds 100 levels with default settings?
- [ ] It silently truncates the result
- [x] It fails with error 530 unless `OPTION (MAXRECURSION n)` allows more
- [ ] It switches to a cursor
Why: The default MAXRECURSION is 100 and exceeding it aborts the statement, which also protects against cycles.

Q: In `value()` against XML, why is the path written like `(Total/text())[1]`?
- [ ] To select the last node
- [x] value() requires an expression that is statically a singleton
- [ ] To make the query case-insensitive
Why: The `[1]` predicate guarantees a single node so the engine can return one scalar value.

Q: Which feature finds the shortest chain of relationships in a graph table?
- [ ] `hierarchyid::GetAncestor`
- [ ] A recursive CTE with MAXRECURSION 0
- [x] `MATCH(SHORTEST_PATH(...))`
Why: SHORTEST_PATH [2019] is the graph-native way to compute transitive closure and shortest routes.
