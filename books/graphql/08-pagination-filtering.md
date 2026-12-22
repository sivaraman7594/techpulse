<!-- part: Execution -->
# Pagination, Filtering and Sorting

> Return large lists in pages: offset pagination is simple but unstable, cursor pagination is stable and fast, and the Relay connection spec standardises it with edges, nodes and pageInfo.

## Why pagination is mandatory

An unbounded list field such as `products: [Product!]!` is a denial-of-service waiting to happen: one client can request a million rows. Every list that can grow must be paginated and capped by a maximum page size. The design decisions are:

1. How the client says "where am I" (offset or cursor).
2. How the response says "is there more" (`hasNextPage`, `pageInfo`).
3. How filters and sorting are expressed.
4. Whether to provide total counts, and at what cost.

## Offset pagination

```graphql
type Query {
  products(limit: Int = 20, offset: Int = 0, sort: ProductSort = NEWEST): ProductPage!
}

type ProductPage {
  items: [Product!]!
  total: Int!
  limit: Int!
  offset: Int!
}
```

```graphql
query Page2 {
  products(limit: 2, offset: 2) {
    total
    items { id title }
  }
}
```

```json
{
  "data": {
    "products": {
      "total": 7,
      "items": [
        { "id": "P-300", "title": "Webcam 4K" },
        { "id": "P-200", "title": "USB-C Dock" }
      ]
    }
  }
}
```

SQL generated:

```sql
SELECT id, title FROM products ORDER BY created_at DESC, id DESC LIMIT 2 OFFSET 2;
SELECT COUNT(*) FROM products;
```

Pros: trivial, supports jumping to page 7, easy numbered UI.

Cons:

| Problem | Explanation |
|---------|-------------|
| Unstable pages | If a row is inserted or deleted between requests, items shift: the user sees duplicates or misses rows |
| Deep pages are slow | `OFFSET 100000` makes the database read and discard 100000 rows; cost grows linearly |
| No tamper resistance | Clients can request any offset |

Use offset only for small, mostly static datasets and admin screens.

## Cursor pagination

**How it flows — cursor pages**

```mermaid
flowchart LR
  A["Request<br/>first: 10, after: null"]:::input --> B["Query DB<br/>ORDER BY id LIMIT 11"]:::step
  B --> C{"11 rows<br/>returned?"}:::logic
  C -->|yes| D["hasNextPage true<br/>drop the extra row"]:::logic
  C -->|no| E["hasNextPage false<br/>last page"]:::output
  D --> F["endCursor<br/>base64 of last id"]:::data
  F --> G["Response<br/>edges + pageInfo"]:::output
  G --> H["Next request<br/>after: endCursor"]:::input
  H --> B
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
The server fetches one extra row to know if more pages exist, hands back an opaque cursor, and the next request resumes after it using an indexed WHERE rather than OFFSET.

A cursor is an **opaque token** pointing to a position in an ordered list. The next page is "items after this cursor". Under the hood it is a **keyset** (seek) query:

```sql
-- page 1
SELECT id, title, created_at FROM products
ORDER BY created_at DESC, id DESC
LIMIT 3;

-- page 2, after last row (created_at = '2026-12-01 10:00', id = 300)
SELECT id, title, created_at FROM products
WHERE (created_at, id) < ('2026-12-01 10:00', 300)
ORDER BY created_at DESC, id DESC
LIMIT 3;
```

With an index on `(created_at DESC, id DESC)`, each page is an index range scan: cost is constant regardless of depth. The `id` tiebreaker makes the order **total and deterministic**; without it, rows with the same timestamp can be skipped or repeated.

| Aspect | Offset | Cursor (keyset) |
|--------|--------|-----------------|
| Stability under inserts | Poor | Good |
| Deep page cost | O(offset) | O(1) with index |
| Jump to page N | Yes | No (only next/previous) |
| Implementation | Easy | More work |
| Fits infinite scroll | Meh | Yes |

## The Relay connection specification

The Relay Cursor Connections spec standardises cursor pagination. Even if you do not use Relay the client, the shape is a de facto standard supported by Apollo, urql and many code generators.

| Type | Fields | Purpose |
|------|--------|---------|
| Connection | `edges`, `pageInfo` (and optional `totalCount`, `nodes`) | A page of results |
| Edge | `node`, `cursor` | One item plus its position |
| PageInfo | `hasNextPage`, `hasPreviousPage`, `startCursor`, `endCursor` | Navigation state |

Arguments: `first: Int`, `after: String` for forward paging; `last: Int`, `before: String` for backward paging.

```mermaid
classDiagram
    class ProductConnection {
        +ProductEdge[] edges
        +PageInfo pageInfo
        +Int totalCount
    }
    class ProductEdge {
        +String cursor
        +Product node
    }
    class PageInfo {
        +Boolean hasNextPage
        +Boolean hasPreviousPage
        +String startCursor
        +String endCursor
    }
    class Product {
        +ID id
        +String title
    }
    ProductConnection --> ProductEdge
    ProductConnection --> PageInfo
    ProductEdge --> Product
```

### Full schema

```graphql
interface Node {
  id: ID!
}

type PageInfo {
  hasNextPage: Boolean!
  hasPreviousPage: Boolean!
  startCursor: String
  endCursor: String
}

type Product implements Node {
  id: ID!
  title: String!
  priceCents: Int!
  createdAt: DateTime!
}

type ProductEdge {
  cursor: String!
  node: Product!
}

type ProductConnection {
  edges: [ProductEdge!]!
  pageInfo: PageInfo!
  totalCount: Int
}

enum ProductSortField { CREATED_AT PRICE TITLE }
enum SortDirection { ASC DESC }

input ProductOrder {
  field: ProductSortField! = CREATED_AT
  direction: SortDirection! = DESC
}

input ProductFilter {
  search: String
  categoryId: ID
  minPriceCents: Int
  maxPriceCents: Int
  inStock: Boolean
}

type Query {
  products(
    first: Int
    after: String
    last: Int
    before: String
    filter: ProductFilter
    orderBy: ProductOrder = { field: CREATED_AT, direction: DESC }
  ): ProductConnection!
}
```

### Query, variables, response

```graphql
query ProductList($first: Int!, $after: String, $filter: ProductFilter) {
  products(first: $first, after: $after, filter: $filter) {
    totalCount
    edges {
      cursor
      node { id title priceCents }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
```

First page:

```json
{ "first": 2, "filter": { "inStock": true } }
```

```json
{
  "data": {
    "products": {
      "totalCount": 5,
      "edges": [
        { "cursor": "WyIyMDI2LTEyLTAxVDEwOjAwOjAwWiIsMzEwXQ==", "node": { "id": "P-310", "title": "Studio Mic", "priceCents": 14900 } },
        { "cursor": "WyIyMDI2LTExLTI4VDA5OjMwOjAwWiIsMzAwXQ==", "node": { "id": "P-300", "title": "Webcam 4K", "priceCents": 9900 } }
      ],
      "pageInfo": {
        "hasNextPage": true,
        "endCursor": "WyIyMDI2LTExLTI4VDA5OjMwOjAwWiIsMzAwXQ=="
      }
    }
  }
}
```

Next page uses the previous `endCursor`:

```json
{ "first": 2, "after": "WyIyMDI2LTExLTI4VDA5OjMwOjAwWiIsMzAwXQ==", "filter": { "inStock": true } }
```

```json
{
  "data": {
    "products": {
      "totalCount": 5,
      "edges": [
        { "cursor": "WyIyMDI2LTExLTIwVDEyOjAwOjAwWiIsMjAwXQ==", "node": { "id": "P-200", "title": "USB-C Dock", "priceCents": 8900 } },
        { "cursor": "WyIyMDI2LTExLTEwVDA4OjAwOjAwWiIsMTAwXQ==", "node": { "id": "P-100", "title": "Mechanical Keyboard", "priceCents": 12900 } }
      ],
      "pageInfo": { "hasNextPage": true, "endCursor": "WyIyMDI2LTExLTEwVDA4OjAwOjAwWiIsMTAwXQ==" }
    }
  }
}
```

The cursors above are base64 of `["2026-12-01T10:00:00Z",310]`, a keyset. Clients treat them as opaque; encoding internals leaves the server free to change them.

### Resolver implementation (Strawberry + FastAPI + SQL)

```python
# pagination.py
import base64, json, datetime
from typing import Generic, TypeVar
import strawberry

T = TypeVar("T")

def encode_cursor(values: list) -> str:
    return base64.urlsafe_b64encode(json.dumps(values, default=str).encode()).decode()

def decode_cursor(cursor: str) -> list:
    try:
        return json.loads(base64.urlsafe_b64decode(cursor.encode()))
    except Exception:
        raise ValueError("Invalid cursor")

MAX_PAGE = 100

@strawberry.type
class PageInfo:
    has_next_page: bool
    has_previous_page: bool
    start_cursor: str | None
    end_cursor: str | None

@strawberry.type
class Edge(Generic[T]):
    cursor: str
    node: T

@strawberry.type
class Connection(Generic[T]):
    edges: list[Edge[T]]
    page_info: PageInfo
    total_count: int | None = None
```

Strawberry also offers `strawberry.relay` with `relay.Node`, `relay.ListConnection` and `@relay.connection`, which implements this spec including global IDs. Hand-rolling shows the mechanics:

```python
# schema.py
@strawberry.input
class ProductFilter:
    search: str | None = None
    category_id: strawberry.ID | None = None
    min_price_cents: int | None = None
    max_price_cents: int | None = None
    in_stock: bool | None = None

@strawberry.type
class Query:
    @strawberry.field
    async def products(
        self,
        info: strawberry.Info,
        first: int | None = None,
        after: str | None = None,
        filter: ProductFilter | None = None,
    ) -> Connection[Product]:
        limit = min(first if first is not None else 20, MAX_PAGE)
        if limit < 0:
            raise ValueError("first must be non-negative")

        where, params = ["TRUE"], []
        if filter:
            if filter.search:
                params.append(f"%{filter.search}%"); where.append(f"title ILIKE ${len(params)}")
            if filter.category_id:
                params.append(int(filter.category_id)); where.append(f"category_id = ${len(params)}")
            if filter.min_price_cents is not None:
                params.append(filter.min_price_cents); where.append(f"price_cents >= ${len(params)}")
            if filter.max_price_cents is not None:
                params.append(filter.max_price_cents); where.append(f"price_cents <= ${len(params)}")
            if filter.in_stock is not None:
                where.append("stock > 0" if filter.in_stock else "stock = 0")

        if after:
            created_at, last_id = decode_cursor(after)
            params += [datetime.datetime.fromisoformat(created_at), int(last_id)]
            where.append(f"(created_at, id) < (${len(params)-1}, ${len(params)})")

        params.append(limit + 1)                       # fetch one extra row to detect next page
        sql = f"""
            SELECT id, title, price_cents, created_at FROM products
            WHERE {' AND '.join(where)}
            ORDER BY created_at DESC, id DESC
            LIMIT ${len(params)}
        """
        rows = await info.context["db"].fetch(sql, *params)

        has_next = len(rows) > limit
        rows = rows[:limit]
        edges = [
            Edge(
                cursor=encode_cursor([r["created_at"].isoformat(), r["id"]]),
                node=Product(id=strawberry.ID(f"P-{r['id']}"), title=r["title"], price_cents=r["price_cents"]),
            )
            for r in rows
        ]
        page_info = PageInfo(
            has_next_page=has_next,
            has_previous_page=after is not None,
            start_cursor=edges[0].cursor if edges else None,
            end_cursor=edges[-1].cursor if edges else None,
        )
        return Connection(edges=edges, page_info=page_info)
```

Key techniques:

- **Fetch `limit + 1` rows**: the extra row tells you `hasNextPage` without a count query.
- Clamp page size (`MAX_PAGE`) so clients cannot ask for 10 million rows.
- Parameterise everything; never concatenate user input into SQL.
- Reject invalid cursors with a clear error rather than crashing.

### Backward pagination

`last`/`before` invert the comparison and order, then reverse the rows:

```sql
SELECT * FROM (
  SELECT id, title, created_at FROM products
  WHERE (created_at, id) > ($1, $2)
  ORDER BY created_at ASC, id ASC
  LIMIT 3
) page
ORDER BY created_at DESC, id DESC;
```

Many APIs support only forward paging for simplicity; the spec allows this, and the server may document that `last` and `before` are unsupported.

### Edges versus nodes

Edges carry per-relationship data (cursor, and things like `role` on a membership or `addedAt`). Many schemas add a shortcut:

```graphql
type ProductConnection {
  edges: [ProductEdge!]!
  nodes: [Product!]!          # convenience: skip edges when cursors are not needed
  pageInfo: PageInfo!
}
```

## Filtering design

Prefer a **typed filter input** over many top-level arguments.

```graphql
input ProductFilter {
  search: String
  categoryIds: [ID!]
  price: IntRange
  inStock: Boolean
  createdAt: DateRange
  status: [ProductStatus!]
}

input IntRange { gte: Int, lte: Int }
input DateRange { from: DateTime, to: DateTime }
```

Design guidelines:

| Guideline | Why |
|-----------|-----|
| Filter fields are all optional; omitted means no constraint | Easy to add new filters later |
| Use plural list fields for "any of" (`categoryIds`) | Avoids `status1`, `status2` |
| Use range inputs for numeric and date bounds | Consistent semantics, one place to validate |
| Document AND vs OR (default AND between fields, OR within a list) | Predictable behaviour |
| Allow only filters you have indexes for | Every filter is an invitation to a slow query |
| Name by domain meaning, not by column | Stable if the table changes |

### Advanced: boolean composition

```graphql
input ProductWhere {
  AND: [ProductWhere!]
  OR: [ProductWhere!]
  NOT: ProductWhere
  titleContains: String
  priceCents: IntRange
}
```

It is powerful but turns your API into a query language that is hard to index for and to secure. Offer it for internal APIs only; public APIs should expose a curated filter.

```json
{
  "filter": {
    "search": "keyboard",
    "categoryIds": ["C-5", "C-6"],
    "price": { "lte": 15000 },
    "inStock": true
  }
}
```

## Sorting design

Use an enum for the field and a direction enum, or a single enum with directions baked in.

```graphql
enum ProductSort {
  NEWEST
  OLDEST
  PRICE_ASC
  PRICE_DESC
  TITLE_ASC
}
```

```graphql
# multi-key sorting
input ProductOrder {
  field: ProductSortField!
  direction: SortDirection! = ASC
}
type Query {
  products(orderBy: [ProductOrder!] = [{ field: CREATED_AT, direction: DESC }]): ProductConnection!
}
```

Rules:

- Sorting must be **deterministic**: always append a unique tiebreaker (the primary key).
- The cursor must contain every sort key, otherwise the keyset condition cannot be built. For `PRICE_ASC` the cursor holds `[price_cents, id]` and the condition is `(price_cents, id) > ($1, $2)`.
- Do not allow sorting by unindexed columns on large tables.
- A cursor from one sort order must not be reused with another: embed the sort in the cursor and validate it.

```python
SORTS = {
    "NEWEST":     ("created_at DESC, id DESC", "(created_at, id) < ($a, $b)"),
    "PRICE_ASC":  ("price_cents ASC, id ASC",  "(price_cents, id) > ($a, $b)"),
    "PRICE_DESC": ("price_cents DESC, id DESC", "(price_cents, id) < ($a, $b)"),
}
```

Whitelisting through a map like this also prevents SQL injection via sort parameters.

## Total counts and their cost

**How it flows — totalCount on demand**

```mermaid
flowchart LR
  A["Client selects<br/>edges and totalCount"]:::input --> B["Connection resolver<br/>inspects info selection"]:::logic
  B --> C["Page query<br/>LIMIT n+1"]:::step
  B --> D{"totalCount<br/>requested?"}:::logic
  D -->|no| E["Skip COUNT<br/>cheap path"]:::output
  D -->|yes| F["SELECT COUNT(*)<br/>full scan of filter"]:::warn
  C --> G["Merged connection<br/>response"]:::output
  F --> G
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The count is expensive on big tables, so run it only when the client actually selected the field.

`totalCount` is popular and expensive.

```sql
SELECT COUNT(*) FROM products WHERE category_id = 5 AND stock > 0;
```

In PostgreSQL, `COUNT(*)` scans an index or the table (MVCC, no cached row count). On tens of millions of rows with filters, it can take seconds and must run **per request**. Options:

| Option | Trade-off |
|--------|-----------|
| Compute only when the client selects `totalCount` | Resolver runs only if requested; client pays knowingly |
| Cap the count: `SELECT COUNT(*) FROM (SELECT 1 FROM ... LIMIT 1001) t` and return "1000+" | Bounded cost |
| Approximate counts (`pg_class.reltuples`, `EXPLAIN` estimate) | Fast, inexact, no filters |
| Cache counts per filter for a short TTL | Stale but cheap |
| Drop it; use `hasNextPage` and infinite scroll | Cheapest |

Make the field lazy by implementing it as a separate resolver on the connection:

```python
@strawberry.type
class ProductConnection:
    edges: list[ProductEdge]
    page_info: PageInfo
    _filter: strawberry.Private[ProductFilter | None] = None

    @strawberry.field(description="Expensive on large result sets. Request only when needed.")
    async def total_count(self, info: strawberry.Info) -> int:
        return await info.context["db"].count_products(self._filter)
```

Because Strawberry only calls resolvers for selected fields, the count query runs only when requested. Pair it with query-cost limits that weigh `totalCount` higher.

## Edge cases and gotchas

- **Empty results**: `edges: []`, `pageInfo.hasNextPage: false`, cursors `null`.
- **Deleted cursor row**: keyset cursors still work because they encode values, not row identity; offset-by-id cursors would not.
- **`first: 0`**: valid, returns just `pageInfo`/`totalCount`.
- **Negative or huge `first`**: validate and clamp.
- **Cursors and security**: they are not secrets. Sign or encrypt them if they embed sensitive values or if you must prevent tampering.
- **Nested connections**: `customer.orders(first: 5)` inside a list of customers needs per-parent paging; batch carefully with window functions:

```sql
SELECT * FROM (
  SELECT o.*, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC, id DESC) AS rn
  FROM orders o
  WHERE customer_id = ANY($1)
) t
WHERE rn <= $2;
```

## Common mistakes

- Offset pagination for feeds that change often.
- Cursor without tiebreaker, causing skipped or duplicated rows.
- No maximum `first`.
- Returning `totalCount` by default on every query.
- Allowing arbitrary filter/sort combinations without indexes.
- Treating cursors as meaningful to clients (parsing them), which locks the format.

## Key points

- Paginate every list that can grow; clamp page size server-side.
- Offset pagination is simple but unstable and slow at depth; use it for small or static data.
- Cursor (keyset) pagination uses `WHERE (sort_key, id) < cursor` with an index, giving stable, constant-cost pages.
- The Relay connection spec defines `edges { cursor node }` and `pageInfo`, with `first/after` and `last/before`.
- Fetch `limit + 1` rows to compute `hasNextPage` without counting.
- Cursors must be opaque, include all sort keys, and be validated.
- Design filters as typed input objects with optional fields and documented AND/OR semantics; support only indexed filters.
- Sorting must be deterministic with a unique tiebreaker and a whitelisted set of fields.
- `totalCount` can be very costly; compute it lazily, cap it, approximate it, or omit it.

## Quiz
Q: Why does deep offset pagination get slower?
- [ ] The cursor grows
- [x] The database must read and discard all skipped rows before returning the page
- [ ] GraphQL re-validates each page
- [ ] Offsets disable indexes entirely
Why: `OFFSET n` scans n rows each time, so cost grows linearly with the offset.

Q: What is the purpose of fetching `limit + 1` rows?
- [ ] To warm the cache
- [ ] To compute totalCount
- [x] To determine `hasNextPage` without an extra count query
- [ ] To validate the cursor
Why: If the extra row exists, there is a next page.

Q: Which is a required part of a Relay connection?
- [ ] `totalCount`
- [ ] `nodes`
- [x] `edges` with `cursor` and `node`, plus `pageInfo`
- [ ] `offset`
Why: Edges and pageInfo are mandatory; totalCount and nodes are optional extras.

Q: Why must keyset sorting include a unique tiebreaker such as `id`?
- [ ] To make cursors shorter
- [x] Without it rows with equal sort values can be skipped or duplicated between pages
- [ ] SQL requires an id column
- [ ] It enables offset pagination
Why: A total, deterministic order is needed so the seek condition partitions rows exactly.

Q: A client sorts by `PRICE_ASC` but sends a cursor generated for `NEWEST`. What should the server do?
- [ ] Use it anyway
- [ ] Ignore the cursor
- [x] Reject it, since a cursor is only valid for the sort order that produced it
- [ ] Switch sorts silently
Why: The cursor's keys do not match the new order, which would produce wrong pages.

Q: Which technique reduces the cost of `totalCount`?
- [ ] Always computing it eagerly
- [x] Computing it only when selected, with caps, caching or approximations
- [ ] Using OFFSET
- [ ] Sorting by it
Why: Counting large filtered sets is expensive, so make it lazy or bounded.
