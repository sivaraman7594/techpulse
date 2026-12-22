<!-- part: Execution -->
# DataLoader and the N+1 Problem

> Resolvers run per field and per item, so naive code issues one database query per row; DataLoader collects keys within one tick of the event loop and fetches them in a single batch.

## The N+1 problem

**How it flows — N+1 versus batched**

```mermaid
flowchart TD
  A["Query<br/>posts { author { name } }"]:::input --> B["1 query<br/>SELECT posts, returns N rows"]:::data
  B --> C["author resolver<br/>runs once per post"]:::step
  C --> D["N queries<br/>SELECT user WHERE id = ?"]:::warn
  C --> E["With DataLoader<br/>collect N author ids"]:::logic
  E --> F["1 query<br/>SELECT users WHERE id IN (...)"]:::data
  D --> G["Total N+1 round trips<br/>slow under load"]:::warn
  F --> H["Total 2 round trips<br/>flat as N grows"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Per-row resolvers multiply database calls; batching the keys of one tick collapses them into a single query.

GraphQL resolves each field independently. That is its strength and its trap. Consider this schema and query:

```graphql
type Query {
  orders(first: Int = 20): [Order!]!
}

type Order {
  id: ID!
  total: Int!
  customer: Customer!
  lines: [OrderLine!]!
}

type Customer {
  id: ID!
  name: String!
}
```

```graphql
query RecentOrders {
  orders(first: 5) {
    id
    total
    customer { name }
  }
}
```

### Naive implementation

```python
import strawberry
from strawberry.types import Info

@strawberry.type
class Customer:
    id: strawberry.ID
    name: str

@strawberry.type
class Order:
    id: strawberry.ID
    total: int
    customer_id: strawberry.Private[int]

    @strawberry.field
    async def customer(self, info: Info) -> Customer:
        row = await info.context["db"].fetchrow(
            "SELECT id, name FROM customers WHERE id = $1", self.customer_id
        )
        return Customer(id=str(row["id"]), name=row["name"])

@strawberry.type
class Query:
    @strawberry.field
    async def orders(self, info: Info, first: int = 20) -> list[Order]:
        rows = await info.context["db"].fetch(
            "SELECT id, total, customer_id FROM orders ORDER BY id DESC LIMIT $1", first
        )
        return [Order(id=str(r["id"]), total=r["total"], customer_id=r["customer_id"]) for r in rows]
```

### What the database sees (SQL log)

```sql
-- 1 query for the list
SELECT id, total, customer_id FROM orders ORDER BY id DESC LIMIT 5;

-- then N queries, one per order's customer
SELECT id, name FROM customers WHERE id = 41;
SELECT id, name FROM customers WHERE id = 17;
SELECT id, name FROM customers WHERE id = 41;
SELECT id, name FROM customers WHERE id = 9;
SELECT id, name FROM customers WHERE id = 17;
```

Six queries for five orders: that is 1 + N. Notice customers 41 and 17 are fetched twice. With `first: 100` it becomes 101 queries; if each order also shows `lines { product { ... } }` the count multiplies per level (1 + N + N*M).

```text
Latency model (1 ms per query, sequential network round trips):
  orders(first: 5)    ->  6 queries  ->  6 ms
  orders(first: 100)  -> 101 queries -> 101 ms
  plus lines+product  -> ~ 1 + 100 + 100 + 300 queries
```

Even though resolvers within a level are concurrent, each still burns a DB round trip and a pool connection. Under load the pool is exhausted first.

## The same problem in the REST world, but worse to hide

In REST the N+1 happens over HTTP and is visible in the client. In GraphQL it is hidden on the server, the client's query "looks" cheap, and a small change in the query (adding a nested field) multiplies backend load. That is why N+1 prevention is a core GraphQL skill, not an optimisation.

## DataLoader: batching and per-request caching

DataLoader (originally a Facebook utility for JavaScript) provides two features:

1. **Batching**: calls to `load(key)` made in the same tick are collected, then a single `batchLoadFn(keys)` runs.
2. **Caching**: results are memoised by key **for the lifetime of the loader instance**, which should be one request.

```mermaid
sequenceDiagram
    participant R1 as Resolver order 1
    participant R2 as Resolver order 2
    participant R3 as Resolver order 3
    participant L as DataLoader
    participant D as Database
    R1->>L: load(41)
    R2->>L: load(17)
    R3->>L: load(41)
    Note over L: wait until current event loop tick ends
    L->>D: SELECT ... WHERE id IN (41, 17)
    D-->>L: rows for 41 and 17
    L-->>R1: customer 41
    L-->>R2: customer 17
    L-->>R3: customer 41 (from cache)
```

Result: **2 queries total** instead of 6, and the duplicate key `41` is fetched only once.

```sql
SELECT id, name FROM customers WHERE id IN (41, 17, 9);
```

### How batching works internally

The loader schedules its dispatch using a microtask or the next event loop iteration (`process.nextTick` / `Promise.resolve().then` in Node, `loop.call_soon` in asyncio). Every `load()` called synchronously before that point joins the current batch. Because the executor starts sibling resolvers in the same tick, they naturally coalesce.

```text
tick N:   executor starts customer resolver for orders 1..5
          each calls loader.load(customerId) -> queue [41, 17, 41, 9, 17] (deduped to 41, 17, 9)
end tick: loader dispatches batch -> 1 SQL query
tick N+1: promises resolve, executor continues to next level
```

Nesting levels produce one batch **per level**: customers batch, then lines batch, then products batch.

## Keys-ordering rules

**How it flows — batch function contract**

```mermaid
flowchart LR
  A["load(3), load(1), load(2)<br/>same event-loop tick"]:::input --> B["Dispatch<br/>keys [3, 1, 2]"]:::step
  B --> C["Batch function<br/>SELECT ... WHERE id IN (3,1,2)"]:::logic
  C --> D["Rows come back<br/>in DB order 1, 2, 3"]:::data
  D --> E["Re-map by key<br/>dict id to row"]:::logic
  E --> F["Return list<br/>same order and length as keys"]:::step
  F --> G["Each load() future<br/>gets its own row or None"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
The database order is arbitrary, so the batch function must rebuild a result list aligned one-to-one with the input keys.

The batch function has a strict contract. Violating it is the most common DataLoader bug.

| Rule | Detail |
|------|--------|
| Returns a list of the **same length** as `keys` | One entry per key, including missing ones |
| **Same order** as `keys` | `results[i]` corresponds to `keys[i]`, regardless of DB row order |
| Missing values | Use `None` (or an `Error` instance for that key), never skip |
| Keys are deduplicated | The function receives unique keys when caching is on |
| Return only for these keys | No extras |

SQL `IN` does not preserve order, so you must reorder:

```python
async def load_customers(keys: list[int]) -> list[Customer | None]:
    rows = await db.fetch("SELECT id, name FROM customers WHERE id = ANY($1)", keys)
    by_id = {r["id"]: Customer(id=str(r["id"]), name=r["name"]) for r in rows}
    return [by_id.get(k) for k in keys]          # same order, None for missing
```

If you forget the reorder, customer 17 may receive customer 41's data: a silent correctness and security bug. A unit test should call the batch function with shuffled and missing keys.

## Implementing in Strawberry

Strawberry includes `strawberry.dataloader.DataLoader`, built on asyncio.

```python
# loaders.py
from strawberry.dataloader import DataLoader

async def load_customers(keys: list[int]) -> list["Customer | None"]:
    rows = await db.fetch("SELECT id, name FROM customers WHERE id = ANY($1)", keys)
    by_id = {r["id"]: Customer(id=str(r["id"]), name=r["name"]) for r in rows}
    return [by_id.get(k) for k in keys]

async def load_lines_by_order(keys: list[int]) -> list[list["OrderLine"]]:
    rows = await db.fetch(
        "SELECT id, order_id, product_id, quantity FROM order_lines WHERE order_id = ANY($1) ORDER BY id",
        keys,
    )
    grouped: dict[int, list[OrderLine]] = {k: [] for k in keys}
    for r in rows:
        grouped[r["order_id"]].append(OrderLine(id=str(r["id"]), quantity=r["quantity"], product_id=r["product_id"]))
    return [grouped[k] for k in keys]               # one-to-many: list per key

def make_loaders() -> dict[str, DataLoader]:
    return {
        "customer": DataLoader(load_fn=load_customers),
        "lines_by_order": DataLoader(load_fn=load_lines_by_order),
    }
```

Create the loaders **per request** and put them in context:

```python
# main.py
from fastapi import FastAPI
from strawberry.fastapi import GraphQLRouter

async def get_context():
    return {"db": db, "loaders": make_loaders()}

app = FastAPI()
app.include_router(GraphQLRouter(schema, context_getter=get_context), prefix="/graphql")
```

Resolvers use them:

```python
@strawberry.type
class Order:
    id: strawberry.ID
    total: int
    customer_id: strawberry.Private[int]

    @strawberry.field
    async def customer(self, info: Info) -> Customer:
        customer = await info.context["loaders"]["customer"].load(self.customer_id)
        if customer is None:
            raise ValueError("Customer missing for order")
        return customer

    @strawberry.field
    async def lines(self, info: Info) -> list["OrderLine"]:
        return await info.context["loaders"]["lines_by_order"].load(int(self.id))
```

Run the earlier query: SQL log is now

```sql
SELECT id, total, customer_id FROM orders ORDER BY id DESC LIMIT 5;
SELECT id, name FROM customers WHERE id = ANY(ARRAY[41, 17, 9]);
```

Two queries, independent of `first`.

### One-to-many: key is the foreign key

The loader key is the parent's identifier and the value is a **list**. `lines_by_order` above returns `[lines_for_key0, lines_for_key1, ...]`. Initialise empty lists so orders without lines return `[]`, not `None` or a missing entry.

### Loader options

```python
DataLoader(
    load_fn=load_customers,
    max_batch_size=500,            # split very large batches (SQL parameter limits)
    cache=True,                    # default; set False for per-call freshness
    cache_key_fn=lambda k: k,      # custom key normalisation for compound keys
)
```

| Option | Purpose |
|--------|---------|
| `max_batch_size` | Prevent giant `IN` lists, respect driver limits (SQL Server caps at ~2100 parameters) |
| `cache` | Disable memoisation if values mutate within the request |
| `cache_key_fn` | Make object or tuple keys hashable and canonical |
| `loader.clear(key)` / `clear_all()` | Invalidate after a mutation in the same request |
| `loader.prime(key, value)` | Seed the cache, for example after loading a list of customers |

Priming avoids a second query when a list resolver already has the entities:

```python
@strawberry.field
async def customers(self, info: Info) -> list[Customer]:
    rows = await info.context["db"].fetch("SELECT id, name FROM customers LIMIT 50")
    loader = info.context["loaders"]["customer"]
    result = []
    for r in rows:
        c = Customer(id=str(r["id"]), name=r["name"])
        loader.prime(r["id"], c)
        result.append(c)
    return result
```

### Compound keys

```python
from typing import NamedTuple

class StockKey(NamedTuple):
    product_id: int
    warehouse_id: int

async def load_stock(keys: list[StockKey]) -> list[int]:
    rows = await db.fetch(
        """
        SELECT product_id, warehouse_id, quantity
        FROM stock
        WHERE (product_id, warehouse_id) IN (SELECT * FROM unnest($1::int[], $2::int[]))
        """,
        [k.product_id for k in keys], [k.warehouse_id for k in keys],
    )
    by_key = {StockKey(r["product_id"], r["warehouse_id"]): r["quantity"] for r in rows}
    return [by_key.get(k, 0) for k in keys]
```

NamedTuple keys are hashable, so caching works.

## Implementing in JavaScript

```javascript
// loaders.js
import DataLoader from "dataloader";

export function createLoaders(db) {
  return {
    customer: new DataLoader(async (ids) => {
      const rows = await db.query("SELECT id, name FROM customers WHERE id = ANY($1)", [ids]);
      const byId = new Map(rows.map((r) => [r.id, r]));
      return ids.map((id) => byId.get(id) ?? new Error(`Customer ${id} not found`));
    }),

    linesByOrder: new DataLoader(async (orderIds) => {
      const rows = await db.query(
        "SELECT * FROM order_lines WHERE order_id = ANY($1) ORDER BY id",
        [orderIds]
      );
      const grouped = new Map(orderIds.map((id) => [id, []]));
      for (const r of rows) grouped.get(r.order_id).push(r);
      return orderIds.map((id) => grouped.get(id));
    }),
  };
}
```

```javascript
// server.js (Apollo Server 4)
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";

const server = new ApolloServer({ typeDefs, resolvers });
const { url } = await startStandaloneServer(server, {
  context: async ({ req }) => ({
    user: await authenticate(req.headers.authorization),
    loaders: createLoaders(db),            // new loaders for every request
  }),
});

const resolvers = {
  Order: {
    customer: (order, _args, { loaders }) => loaders.customer.load(order.customerId),
    lines: (order, _args, { loaders }) => loaders.linesByOrder.load(order.id),
  },
};
```

In JavaScript a batch function can place an `Error` instance at an index: only that `load()` rejects, the others succeed. Python's Strawberry loader also supports returning `Exception` instances in the list.

Constructor options in `dataloader`:

| Option | Default | Notes |
|--------|---------|-------|
| `batch` | true | Disable to turn batching off |
| `maxBatchSize` | Infinity | Cap batch size |
| `cache` | true | Memoise results per key |
| `cacheKeyFn` | identity | Required for object keys, e.g. `JSON.stringify` |
| `batchScheduleFn` | next tick | Custom scheduling window (e.g. `setTimeout` 5 ms to catch more calls) |

## Why one loader per request

A DataLoader cache has no expiry. If it lived across requests:

- **Staleness**: user A would see data cached from an earlier request.
- **Security leak**: if the batch function applies per-user authorization, user B could read data loaded for user A.
- **Unbounded memory growth**.

```javascript
// WRONG: module-level singleton
const customerLoader = new DataLoader(batchCustomers);

// RIGHT: created in the context factory for each request
const context = () => ({ loaders: createLoaders(db) });
```

For cross-request caching use a real cache (Redis, in-memory TTL) **inside** the batch function, keyed with the tenant or user where necessary.

## Loaders and authorization

Because a loader batches across resolvers, put authorisation filters inside the batch SQL or wrap the loader with the current user:

```python
def make_loaders(user) -> dict[str, DataLoader]:
    async def load_orders(keys: list[int]) -> list["Order | None"]:
        rows = await db.fetch(
            "SELECT * FROM orders WHERE id = ANY($1) AND customer_id = $2",
            keys, user.id,
        )
        by_id = {r["id"]: to_order(r) for r in rows}
        return [by_id.get(k) for k in keys]
    return {"order": DataLoader(load_fn=load_orders)}
```

Other users' orders resolve to `None`, indistinguishable from "not found", which is desirable.

## Other N+1 strategies

| Strategy | Idea | Trade-off |
|----------|------|-----------|
| DataLoader | Batch per level, per request | Works everywhere; one query per level |
| Look-ahead / join fetching | Inspect `info.selected_fields`, `JOIN` or `selectinload` up front | Fewer queries, tied to ORM, complex for deep trees |
| ORM eager loading | `selectinload`, `joinedload` in the root resolver | Simple, but loads data even if not selected unless guided by look-ahead |
| Materialised or denormalised fields | Store aggregates (e.g. `order_count`) | Write complexity |
| Query planners at gateway | Federation entity batching (`_entities`) | Needs federation |

SQLAlchemy look-ahead sketch:

```python
from sqlalchemy.orm import selectinload

def wants(info: Info, name: str) -> bool:
    return any(f.name == name for f in info.selected_fields[0].selections)

@strawberry.field
async def orders(self, info: Info, first: int = 20) -> list[Order]:
    stmt = select(OrderModel).order_by(OrderModel.id.desc()).limit(first)
    if wants(info, "lines"):
        stmt = stmt.options(selectinload(OrderModel.lines))
    rows = (await info.context["session"].scalars(stmt)).all()
    return [to_order(r) for r in rows]
```

Use DataLoader as the general default and look-ahead for hot paths.

## Detecting N+1 in practice

- Log SQL per request and count statements; fail tests above a threshold.
- Tracing (OpenTelemetry) shows many identical sibling DB spans.
- Test helper:

```python
import pytest

@pytest.mark.asyncio
async def test_orders_query_is_not_n_plus_one(sql_counter):
    result = await schema.execute(
        "{ orders(first: 50) { id customer { name } lines { quantity } } }",
        context_value=make_test_context(),
    )
    assert result.errors is None
    assert sql_counter.count <= 3        # orders, customers, lines
```

Expected counts: 3 statements regardless of 5 or 500 orders.

## Common mistakes

- Returning rows in database order rather than key order.
- Forgetting empty lists for keys with no children (`KeyError` or `None`).
- A global loader instance shared between requests.
- Calling `await loader.load()` in a loop (`for ... await`), which serialises calls so nothing batches. Use `asyncio.gather` or `load_many`.
- Fetching a batch with unbounded `IN` size.
- Caching mutable objects and then mutating them.

Correct way to batch inside a resolver:

```python
# wrong: sequential, no batching
products = []
for pid in self.product_ids:
    products.append(await loader.load(pid))

# right: concurrent, one batch
products = await loader.load_many(self.product_ids)
# equivalent: await asyncio.gather(*(loader.load(p) for p in self.product_ids))
```

## Key points

- N+1 arises because each list item triggers its own child resolver and query; the cost grows with the response size and nesting depth.
- DataLoader batches all `load(key)` calls from one event loop tick into one batch function call and caches results per key.
- The batch function must return a list of the same length and order as the keys, with `None` or an error for missing values.
- For one-to-many relations, key by the parent id and return a list per key, with empty lists for no children.
- Create loaders per request in context; never share them across requests.
- Use `max_batch_size` to respect SQL parameter limits; use `prime` and `clear` to manage cache coherence.
- Put authorization conditions inside batch queries.
- Look-ahead with `info.selected_fields` complements DataLoader on hot paths.
- Measure with SQL logs, tracing and statement-count tests.

## Quiz
Q: What does DataLoader do with `load(41)`, `load(17)`, `load(41)` in one tick?
- [ ] Calls the batch function three times
- [x] Calls the batch function once with unique keys `[41, 17]` and serves the duplicate from cache
- [ ] Fails with a duplicate key error
- [ ] Sorts keys numerically
Why: Calls in the same tick join one batch and identical keys are deduplicated.

Q: A batch function receives keys `[3, 1, 2]` and the DB returns rows ordered 1, 2, 3. What must it return?
- [ ] Rows in DB order
- [ ] Only the found rows
- [x] Values reordered to match `[3, 1, 2]`
- [ ] A dictionary
Why: The result list must align index by index with the keys.

Q: Why should DataLoader instances be created per request?
- [ ] They are not thread safe
- [ ] To reduce memory
- [x] The cache never expires, so sharing would serve stale data and could leak data across users
- [ ] The spec requires it
Why: Request-scoped lifetime gives safe caching and authorization isolation.

Q: Which code defeats batching?
- [ ] `await loader.load_many(ids)`
- [ ] `await asyncio.gather(*[loader.load(i) for i in ids])`
- [x] `for i in ids: x = await loader.load(i)`
- [ ] Calling `load` from sibling resolvers
Why: Awaiting inside a loop issues one key per tick, so each batch has size one.

Q: For a one-to-many loader keyed by order id, what should a key with no lines return?
- [ ] `None`
- [ ] Omit the entry
- [x] An empty list
- [ ] An error
Why: The result must have an entry per key, and a list-typed field expects an empty list.

Q: How many SQL statements should `orders(first: 100) { customer { name } }` ideally issue with DataLoader?
- [ ] 101
- [ ] 100
- [x] 2
- [ ] 1 per customer
Why: One statement for orders plus one batched statement for customers.
