<!-- part: Querying & indexing -->
# Indexing
> Cosmos DB indexes every property automatically, and tuning the indexing policy (included and excluded paths, composite, spatial, vector and full-text indexes) is the main lever for balancing query RU against write RU and storage.

## How automatic indexing works

By default every property of every item is indexed, with no schema and no `CREATE INDEX`. Under the hood each item is converted into a **tree**: the root is the item, the nodes are property names and array positions, and the leaves are values. Every distinct path-to-value is inserted into an **inverted index** keyed by the path and value, pointing to the item ids.

For the item:

```json
{
  "id": "o1",
  "status": "shipped",
  "shipTo": { "city": "Lisbon" },
  "lines": [ { "sku": "KB-100" }, { "sku": "MS-200" } ]
}
```

the index holds terms such as:

```text
/id/"o1"                  -> o1
/status/"shipped"         -> o1
/shipTo/city/"Lisbon"     -> o1
/lines/0/sku/"KB-100"     -> o1
/lines/1/sku/"MS-200"     -> o1
/lines/[]/sku/"KB-100"    -> o1    (array wildcard form, supports JOIN and ARRAY_CONTAINS)
```

The index is stored in a Bw-tree per physical partition (so it is **local**: each partition indexes its own data). Indexes are maintained synchronously with writes in the default `consistent` mode: when your write is acknowledged, the index is already updated and queries see the change according to the consistency level.

**How it flows — from a write to an indexed item**

```mermaid
flowchart LR
  A["Write request<br/>create order o1"]:::input --> B["Convert item to a tree<br/>paths and leaf values"]:::step
  B --> C{"Path matches policy?<br/>included and not excluded"}:::logic
  C -->|yes| D["Insert term<br/>/status/shipped -> o1"]:::data
  C -->|excluded| E["Skip path<br/>no write RU, no storage"]:::warn
  D --> F["Bw-tree of the physical partition<br/>updated synchronously"]:::data
  F --> G["Write acknowledged<br/>index already current"]:::output
  F -.-> H["Later query<br/>seeks term, returns item ids"]:::step
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each included path becomes an index term written in the same operation as the item. Excluding a path removes its term, which lowers write RU and storage.

Index entries come in three flavours matching the query operators:

| Index kind | Supports | Notes |
|---|---|---|
| **Range** (default) | Equality, range (`<`, `>`, `BETWEEN`), `ORDER BY`, `STARTSWITH`, `IS_DEFINED`, joins over arrays | Works for strings and numbers |
| **Spatial** | `ST_WITHIN`, `ST_INTERSECTS`, `ST_DISTANCE` | Points, polygons, linestrings; must be declared |
| **Composite** | `ORDER BY` on several properties, filters with several equality/range terms | Declared as ordered path lists |
| **Vector** | `VectorDistance` approximate nearest neighbour | flat, quantizedFlat, diskANN |
| **Full-text** | `FullTextContains*`, `FullTextScore` | BM25 ranking |

## Indexing policy anatomy

Each container has an indexing policy (JSON). Default policy:

```json
{
  "indexingMode": "consistent",
  "automatic": true,
  "includedPaths": [ { "path": "/*" } ],
  "excludedPaths": [ { "path": "/\"_etag\"/?" } ]
}
```

| Property | Meaning |
|---|---|
| `indexingMode` | `consistent` (index updated synchronously) or `none` (no index) |
| `automatic` | `true`: new items indexed automatically. `false`: only items explicitly written with indexing directive `include` |
| `includedPaths` | Paths to index |
| `excludedPaths` | Paths to skip (wins over included for the same or deeper path) |
| `compositeIndexes` | Array of composite index definitions |
| `spatialIndexes` | Spatial path and geometry types |
| `vectorIndexes` | Vector paths and index types |
| `fullTextIndexes` | Full-text paths |

### Path syntax

| Path | Matches |
|---|---|
| `/*` | Every path below the root |
| `/status/?` | The scalar value at `/status` (leaf) |
| `/tags/[]/?` | Scalar elements of the array `/tags` (written also as `/tags/*`) |
| `/shipTo/*` | Everything below `/shipTo` |
| `/lines/[]/sku/?` | The `sku` of every array element |
| `/"_etag"/?` | System property (quote names starting with underscore) |

A policy is evaluated by **precision**: the most specific path wins. Typical pattern "opt-in":

```json
{
  "indexingMode": "consistent",
  "automatic": true,
  "includedPaths": [
    { "path": "/customerId/?" },
    { "path": "/status/?" },
    { "path": "/placedAt/?" }
  ],
  "excludedPaths": [ { "path": "/*" } ]
}
```

and "opt-out" (the default style):

```json
{
  "indexingMode": "consistent",
  "includedPaths": [ { "path": "/*" } ],
  "excludedPaths": [
    { "path": "/payload/*" },
    { "path": "/lines/[]/description/?" },
    { "path": "/\"_etag\"/?" }
  ]
}
```

Opt-out is safer (new properties are queryable automatically); opt-in is leaner for wide items and write-heavy loads.

The partition key path and `id` do not have to be indexed for point reads (point reads bypass the index) but the partition key should be indexed if you use it in queries; when you exclude everything with `/*`, re-add `/customerId/?`.

Change a policy with the SDK:

```csharp
ContainerResponse resp = await container.ReadContainerAsync();
ContainerProperties props = resp.Resource;

props.IndexingPolicy.IncludedPaths.Clear();
props.IndexingPolicy.IncludedPaths.Add(new IncludedPath { Path = "/customerId/?" });
props.IndexingPolicy.IncludedPaths.Add(new IncludedPath { Path = "/status/?" });
props.IndexingPolicy.ExcludedPaths.Clear();
props.IndexingPolicy.ExcludedPaths.Add(new ExcludedPath { Path = "/*" });

await container.ReplaceContainerAsync(props);
```

```python
container_props = container.read()
container_props["indexingPolicy"] = {
    "indexingMode": "consistent",
    "includedPaths": [{"path": "/customerId/?"}, {"path": "/status/?"}],
    "excludedPaths": [{"path": "/*"}],
}
database.replace_container(container, partition_key=container_props["partitionKey"],
                           indexing_policy=container_props["indexingPolicy"])
```

### Reindexing is online

**How it flows — changing an indexing policy**

```mermaid
flowchart LR
  A["ReplaceContainer<br/>new indexing policy"]:::input --> B{"Paths added<br/>or removed?"}:::logic
  B -->|removed| C["Takes effect immediately<br/>terms dropped"]:::data
  B -->|added| D["Background reindex<br/>uses spare RU"]:::step
  D --> E["Progress header<br/>transformation-progress 0 to 100"]:::data
  E --> F{"Reached 100?"}:::logic
  F -->|no| G["Queries on new paths<br/>may be incomplete"]:::warn
  G --> E
  F -->|yes| H["New index fully usable"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The container stays online during a policy change. Added paths are built in the background and are only reliable once progress reaches 100.

Changing the policy triggers an **online reindex** in the background. It consumes spare RU (up to a share of your throughput), so queries may return incomplete results for newly added paths until it completes. You can track progress with the `x-ms-documentdb-collection-index-transformation-progress` response header (0 to 100). Removing paths takes effect immediately. Plan large changes outside peak time and consider temporarily raising throughput.

## Consistent versus none

| Mode | Behaviour | Use |
|---|---|---|
| `consistent` | Index updated synchronously on write. Queries honour the container consistency level | Default; nearly always |
| `none` | No index. Only point reads (`id` + partition key), change feed and full scans (cannot filter) work. Queries return an error unless they use only `SELECT * FROM c` style with scans enabled via `EnableScanInQuery` | Pure key-value store or bulk loading |

The older `lazy` mode is no longer supported.

Bulk-load trick: set `indexingMode: none`, load, then switch back to `consistent` so the index is built once in the background, at lower cost than indexing on every insert. Rebuilding consumes RU too, so do the arithmetic.

Indexing mode `none` with only point reads:

```json
{ "indexingMode": "none", "automatic": false }
```

Write RU for a 1 KB item drops from ~6 to ~5 in this mode, and storage shrinks by the index share (often 20 to 50 percent of the data size).

## Effects on write RU and storage

Every indexed path increases both write RU and storage. Measured on a ~1 KB item with 20 scalar properties:

| Policy | Insert RU | Replace RU | Index size vs data |
|---|---|---|---|
| Index everything (default) | 10.3 | 20.5 | ~45% |
| Include 4 paths only | 6.1 | 11.8 | ~12% |
| `none` | 5.3 | 10.2 | 0% |

Deleting and updating cost is proportional too, because both old and new index terms are written (replace rewrites terms for changed values only, but an update to a large array re-indexes every element).

Guidelines:

- Update-heavy items with big arrays, long strings or opaque payloads: exclude them (`/payload/*`).
- Long strings (over 2 KB) are indexed only up to a prefix length; they bloat the index with little value, so exclude descriptions and notes unless searched.
- Avoid indexing high-cardinality arrays you never filter on.
- Property names are case sensitive and also indexed; wildly dynamic property names (maps with ids as keys) create a huge number of paths: model them as an array of `{ key, value }` instead.

```json
{ "id": "p1", "attrs": { "color": "red", "size": "M" } }
```

versus the index-friendly form:

```json
{ "id": "p1", "attrs": [ { "k": "color", "v": "red" }, { "k": "size", "v": "M" } ] }
```

The second shape has a bounded number of paths (`/attrs/[]/k`, `/attrs/[]/v`) regardless of how many attribute names exist.

## Composite indexes

A composite index orders items by several properties at once. Two reasons to need one:

1. `ORDER BY` on **two or more properties**.
2. Filters mixing equality with a range on different properties (performance), or on several properties together.

### ORDER BY multiple properties

Query:

```sql
SELECT c.name, c.age FROM c ORDER BY c.name ASC, c.age DESC
```

Without a composite index you get an error: *The order by query does not have a corresponding composite index that it can be served from*. Define one:

```json
{
  "indexingMode": "consistent",
  "includedPaths": [ { "path": "/*" } ],
  "excludedPaths": [],
  "compositeIndexes": [
    [
      { "path": "/name", "order": "ascending" },
      { "path": "/age",  "order": "descending" }
    ]
  ]
}
```

Matching rules:

| Query `ORDER BY` | Composite index needed (for `/a`, `/b`) |
|---|---|
| `a ASC, b ASC` | `(a asc, b asc)` or the exact inverse `(a desc, b desc)` |
| `a ASC, b DESC` | `(a asc, b desc)` or `(a desc, b asc)` |
| `b ASC, a ASC` | A different index: order of paths matters |
| `a ASC` only | Single-property range index suffices |

**How it flows — does a composite index serve this ORDER BY**

```mermaid
flowchart TD
  A["Query<br/>ORDER BY a ASC, b DESC"]:::input --> B{"Two or more<br/>sort properties?"}:::logic
  B -->|no| C["Single-property range index<br/>already enough"]:::output
  B -->|yes| D{"Composite index with<br/>same path order?"}:::logic
  D -->|no| E["Error: no corresponding<br/>composite index"]:::warn
  D -->|yes| F{"Directions equal<br/>or all inverted?"}:::logic
  F -->|no| E
  F -->|yes| G["Index serves the sort<br/>a asc b desc, or a desc b asc"]:::data
  E --> H["Define composite<br/>paths a, b in query order"]:::step
  H --> D
  G --> I["Results read in index order<br/>low RU"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The composite must list the same paths in the same order as the `ORDER BY`, with identical or fully inverted directions. Any mismatch fails until you add the right composite.

Paths in the composite index must be **in the same order** as the `ORDER BY`, and the sort directions must be exactly the same or exactly inverted. A path can appear in many composite indexes. The maximum is 8 paths per composite index; many composites multiply write cost.

### Filter plus ORDER BY

```sql
SELECT * FROM c WHERE c.status = "shipped" ORDER BY c.placedAt DESC
```

This works with the default single-property indexes, but a composite improves RU on large containers:

```json
"compositeIndexes": [
  [ { "path": "/status", "order": "ascending" }, { "path": "/placedAt", "order": "descending" } ]
]
```

Rule: equality filter properties first, then the sort or range properties, in the same order as the `WHERE` and `ORDER BY`.

Query with several filters:

```sql
SELECT * FROM c
WHERE c.type = "order" AND c.status = "shipped" AND c.placedAt > "2026-03-01T00:00:00Z"
```

Best composite: `(/type asc, /status asc, /placedAt asc)` (equalities first, one range last, only one range filter per composite).

Measured example on a container with 2 million items, query returning 20 items:

| Setup | RU | retrievedDocumentCount |
|---|---|---|
| No composite | 190 | 41,000 |
| Composite `(status asc, placedAt desc)` | 7 | 20 |

### Composite for ORDER BY with filter on the same property

```sql
SELECT c.id FROM c WHERE c.customerId = "cust-1" ORDER BY c.placedAt DESC, c.total DESC
```

```json
"compositeIndexes": [
  [ { "path": "/customerId", "order": "ascending" },
    { "path": "/placedAt", "order": "descending" },
    { "path": "/total", "order": "descending" } ]
]
```

Equality filters can lead the composite; the query then seeks straight to the `customerId` slice already sorted.

### Aggregates and composite indexes

A composite index with the filter properties also speeds up `COUNT(1)` and `SUM` with multiple predicates (the index can be scanned without loading items).

## Spatial indexes

Add a spatial index to speed up `ST_DISTANCE`, `ST_WITHIN` and `ST_INTERSECTS`:

```json
{
  "indexingMode": "consistent",
  "includedPaths": [ { "path": "/*" } ],
  "excludedPaths": [],
  "spatialIndexes": [
    { "path": "/location/*", "types": ["Point", "Polygon", "MultiPolygon", "LineString"] }
  ]
}
```

Without it, spatial queries scan every item. Typical gains: from thousands of RU to tens for a radius query on 1 million stores. Index only the types you actually store; geometry coordinates are tessellated into grid cells (the internal "quadtree" approximation) so large polygons create many index terms and cost more.

## Vector indexes

Vector search needs two pieces: a **vector embedding policy** at container creation (it cannot be changed afterwards) and a **vector index** in the indexing policy that references the same path. Also **exclude** the vector path from the regular range index, because indexing every float is expensive and useless.

```json
{
  "vectorEmbeddings": [
    {
      "path": "/embedding",
      "dataType": "float32",
      "distanceFunction": "cosine",
      "dimensions": 1536
    }
  ]
}
```

```json
{
  "indexingMode": "consistent",
  "includedPaths": [ { "path": "/*" } ],
  "excludedPaths": [ { "path": "/embedding/*" } ],
  "vectorIndexes": [
    { "path": "/embedding", "type": "diskANN", "quantizationByteSize": 96, "indexingSearchListSize": 100 }
  ]
}
```

| Index type | Max dimensions | Accuracy | RU / latency | Use |
|---|---|---|---|---|
| `flat` | 505 | 100% (exact, brute force over the index) | Grows linearly with items | Small, up to about 10,000 vectors, or partition-filtered queries |
| `quantizedFlat` | 4,096 | High, with slight loss (compressed vectors) | Lower than flat | Up to about 50,000 vectors per partition |
| `diskANN` | 4,096 | High recall, approximate | Lowest RU and latency at scale | Millions of vectors |

Tips:

- Embedding dimension drives RU and storage: 1,536 float32 numbers are about 6 KB per item.
- Using a `WHERE` on the partition key restricts the vector search to a subset (multi-tenant RAG).
- Choose the distance function to match your embedding model (cosine for most text models, dot product for normalized, Euclidean for some image models).

## Full-text indexes

Declare the language policy on the container and index the path:

```json
{
  "indexingMode": "consistent",
  "includedPaths": [ { "path": "/*" } ],
  "excludedPaths": [ { "path": "/embedding/*" } ],
  "fullTextIndexes": [ { "path": "/description" } ]
}
```

Full-text indexing is the only way to use `FullTextContains` efficiently and the only way to use `FullTextScore`.

## Index metrics and troubleshooting

Use the query option `PopulateIndexMetrics = true` (chapter 6) to see utilized and potential indexes. Typical workflow:

1. Run the query with the default policy and record RU and `retrievedDocumentCount`.
2. Read `PotentialIndexes` and add the suggested composite.
3. Wait for reindexing to finish (progress header).
4. Re-run and compare. Expect `retrievedDocumentCount` close to `outputDocumentCount`.
5. Check write RU for regressions.

Index transformation progress:

```bash
az cosmosdb sql container show -g rg -a myacct -d shop -n orders --query resource.indexingPolicy
```

## Sample policies for common workloads

### 1. Write-heavy IoT ingestion (key `/deviceId`)

Only filter by device and time. Index two paths, exclude the rest:

```json
{
  "indexingMode": "consistent",
  "automatic": true,
  "includedPaths": [
    { "path": "/deviceId/?" },
    { "path": "/ts/?" }
  ],
  "excludedPaths": [ { "path": "/*" } ]
}
```

Item (about 500 bytes):

```json
{ "id": "m-1", "deviceId": "dev-1", "ts": 1710408000, "temp": 21.4, "hum": 41, "raw": "..." }
```

Insert RU drops from about 7 to about 4.5 (35 percent less), which at 20,000 inserts per second saves about 50,000 RU/s.

### 2. E-commerce orders (key `/customerId`)

```json
{
  "indexingMode": "consistent",
  "includedPaths": [ { "path": "/*" } ],
  "excludedPaths": [
    { "path": "/lines/[]/description/?" },
    { "path": "/history/*" },
    { "path": "/\"_etag\"/?" }
  ],
  "compositeIndexes": [
    [ { "path": "/customerId", "order": "ascending" }, { "path": "/placedAt", "order": "descending" } ],
    [ { "path": "/status", "order": "ascending" }, { "path": "/placedAt", "order": "descending" } ]
  ]
}
```

Serves "latest orders of a customer" and "orders by status, newest first".

### 3. Catalogue with search and filters

```json
{
  "indexingMode": "consistent",
  "includedPaths": [ { "path": "/*" } ],
  "excludedPaths": [ { "path": "/images/*" }, { "path": "/embedding/*" } ],
  "compositeIndexes": [
    [ { "path": "/categoryId", "order": "ascending" }, { "path": "/price", "order": "ascending" } ],
    [ { "path": "/categoryId", "order": "ascending" }, { "path": "/rating", "order": "descending" } ]
  ],
  "vectorIndexes": [ { "path": "/embedding", "type": "diskANN" } ],
  "fullTextIndexes": [ { "path": "/description" } ]
}
```

### 4. Store locator with maps

```json
{
  "indexingMode": "consistent",
  "includedPaths": [ { "path": "/*" } ],
  "excludedPaths": [],
  "spatialIndexes": [ { "path": "/location/*", "types": ["Point"] } ]
}
```

### 5. Key-value cache or session store (point reads only)

```json
{ "indexingMode": "none", "automatic": false }
```

With TTL enabled on the container, items expire without any index. Each read and write is a point operation at minimal RU.

### 6. Multi-tenant SaaS with large blobs of JSON

```json
{
  "indexingMode": "consistent",
  "includedPaths": [
    { "path": "/tenantId/?" },
    { "path": "/type/?" },
    { "path": "/createdAt/?" },
    { "path": "/status/?" }
  ],
  "excludedPaths": [ { "path": "/*" } ],
  "compositeIndexes": [
    [ { "path": "/tenantId", "order": "ascending" }, { "path": "/createdAt", "order": "descending" } ]
  ]
}
```

## Index behaviour decision flow

```mermaid
flowchart TD
    A["Which queries must be fast?"] --> B["Point reads only?"]
    B -->|"yes"| N["indexingMode none"]
    B -->|"no"| C["Few filter and sort properties?"]
    C -->|"yes"| D["Opt-in: exclude /* then include needed paths"]
    C -->|"no"| E["Opt-out: include /* and exclude big or unused paths"]
    D --> F["ORDER BY on several properties?"]
    E --> F
    F -->|"yes"| G["Add composite indexes"]
    F -->|"no"| H["Done"]
    G --> I["Spatial, vector or full-text needed?"]
    H --> I
    I -->|"yes"| J["Add matching index type"]
    I -->|"no"| K["Validate RU with index metrics"]
    J --> K
```

## Common mistakes

| Mistake | Consequence | Fix |
|---|---|---|
| Leaving default indexing on an ingestion container | 30 to 50 percent wasted write RU and storage | Opt-in policy |
| Excluding `/*` and forgetting the partition key or a filtered path | Queries scan or error | Include filtered and sorted paths |
| Multi-property `ORDER BY` without composite | Query error | Add composite with matching order and direction |
| Composite with paths in wrong order | Index not used | Match `WHERE` equalities, then `ORDER BY` order |
| Many composites "just in case" | Higher write RU | Add only those reported as potential indexes |
| Indexing vector path with range index | Huge index, high RU | Exclude `/embedding/*` and add a vector index |
| Dynamic keys as property names | Index explosion | Arrays of key-value pairs |
| Changing policy at peak time | Reindex competes with traffic | Schedule, raise throughput temporarily |

## Key points
- Every path is indexed by default in a schema-agnostic inverted index; the index is local to each physical partition.
- The policy has `indexingMode` (`consistent` or `none`), `includedPaths`, `excludedPaths`, and optional composite, spatial, vector and full-text sections.
- Excluding unused paths reduces write RU and storage substantially, often 30 to 50 percent for wide items.
- Policy changes reindex online in the background using spare RU; use the progress header to track it.
- `ORDER BY` on two or more properties requires a composite index with the same path order and matching (or fully inverted) directions.
- Put equality filters first and a single range or sort property last in a composite index.
- Spatial queries need a spatial index; vector search needs an embedding policy plus a vector index and an excluded range path.
- Avoid dynamic property names; model maps as arrays of key-value pairs.
- Use `PopulateIndexMetrics` to discover missing indexes and verify the benefit by measuring RU.

## Quiz
Q: What is the default indexing behaviour of a new container?
- [ ] Only the partition key and `id` are indexed
- [ ] No properties are indexed until you create indexes
- [x] All paths are indexed with range indexes
- [ ] Only string properties are indexed
Why: The default policy includes `/*`, so every property is automatically indexed.

Q: Which query needs a composite index?
- [ ] `ORDER BY c.placedAt DESC`
- [x] `ORDER BY c.name ASC, c.age DESC`
- [ ] `WHERE c.status = "x"`
- [ ] `SELECT VALUE COUNT(1) FROM c`
Why: Sorting on multiple properties requires a composite index matching the order and directions.

Q: For `ORDER BY a ASC, b DESC`, which composite index can serve it?
- [ ] `(a asc, b asc)`
- [ ] `(b desc, a asc)`
- [x] `(a asc, b desc)`
- [ ] `(a desc, b desc)`
Why: Directions must match exactly or be the exact inverse for the same path order, so `(a asc, b desc)` or `(a desc, b asc)` work.

Q: What does `indexingMode: "none"` allow?
- [ ] Efficient filtered queries
- [ ] ORDER BY on any property
- [x] Point reads by id and partition key with the lowest write cost
- [ ] Vector search
Why: With no index only key-based reads (and change feed) are efficient, which suits pure key-value use.

Q: What happens when you change the indexing policy of a large container?
- [ ] The container becomes read-only
- [ ] All data is rewritten in place with downtime
- [x] An online background reindex runs using spare throughput
- [ ] Nothing, new policies only apply to new items
Why: Cosmos DB transforms the index online and you can monitor the progress header.

Q: Why should the vector path be excluded from the regular index?
- [ ] Vectors cannot be stored in JSON
- [ ] It is required by the SDK
- [x] Range-indexing every float is expensive and useless because the vector index serves the search
- [ ] It enables bounded staleness
Why: Excluding `/embedding/*` avoids a huge range index while the vector index handles `VectorDistance`.
