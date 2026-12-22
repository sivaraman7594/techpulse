<!-- part: Execution -->
# Resolvers and the Execution Model

> A resolver is the function behind one field; the executor calls resolvers breadth-first, in parallel where allowed, and applies strict null-propagation rules when something fails.

## The resolver signature

Every field in a GraphQL schema is backed by a function. The reference implementation (graphql-js) defines it with four arguments:

```javascript
function resolver(parent, args, context, info) { /* return value or Promise */ }
```

| Argument | Meaning | Example |
|----------|---------|---------|
| `parent` (also `source`, `root`, `obj`) | Result of the parent field's resolver | the `Product` row when resolving `Product.category` |
| `args` | Arguments passed to this field, already coerced | `{ first: 10, sort: "NEWEST" }` |
| `context` | Shared object for the whole request: user, DB session, loaders | `{ user, db, loaders }` |
| `info` | Execution metadata: field name, path, return type, selection set, schema | `info.fieldName`, `info.path`, `info.fieldNodes` |

### JavaScript example

```javascript
const resolvers = {
  Query: {
    product: (_parent, { id }, { db }) => db.products.findById(id),
  },
  Product: {
    category: (product, _args, { db }) => db.categories.findById(product.categoryId),
    price: (product, { currency }) => convert(product.priceCents, currency),
  },
};
```

### Strawberry signature

Strawberry has no positional tuple. The parent is `self`, arguments are regular parameters, and context and info arrive via an `info` parameter that Strawberry recognises by its type annotation.

```python
import strawberry
from strawberry.types import Info

@strawberry.type
class Product:
    id: strawberry.ID
    title: str
    category_id: strawberry.Private[int]     # internal, not in schema

    @strawberry.field
    async def category(self, info: Info) -> "Category":          # self == parent
        return await info.context["db"].category(self.category_id)  # context

    @strawberry.field
    def price(self, currency: str = "USD") -> "Money":           # args
        return convert(self.price_cents, currency)

@strawberry.type
class Query:
    @strawberry.field
    async def product(self, info: Info, id: strawberry.ID) -> Product | None:
        return await info.context["db"].product(int(id))
```

### Context in FastAPI

Context is created once per request and is the correct place for per-request state (DB session, authenticated user, DataLoaders; see chapter 7).

```python
from fastapi import Depends, FastAPI, Request
from strawberry.fastapi import GraphQLRouter

async def get_context(request: Request, db=Depends(get_db_session)):
    token = request.headers.get("authorization", "")
    user = await authenticate(token)
    return {"request": request, "db": db, "user": user}

app = FastAPI()
app.include_router(GraphQLRouter(schema, context_getter=get_context), prefix="/graphql")
```

### The info object

```python
@strawberry.field
def debug(self, info: Info) -> str:
    return (
        f"field={info.field_name} "
        f"path={info.path.as_list()} "
        f"type={info.return_type} "
        f"selected={[f.name for f in info.selected_fields[0].selections]}"
    )
```

`info.path` gives the location in the response (`["product", "reviews", 0, "author"]`), indispensable for error reporting. The selection set lets a resolver fetch only needed columns (look-ahead optimisation).

## Default resolvers

**How it flows — resolving one field**

```mermaid
flowchart LR
  A["Executor<br/>reaches field user.name"]:::logic --> B{"Custom resolver<br/>defined?"}:::logic
  B -->|yes| C["Call resolver<br/>(parent, args, context, info)"]:::step
  B -->|no| D["Default resolver<br/>parent['name'] or parent.name"]:::step
  C --> E["Value or promise"]:::data
  D --> E
  E --> F{"Object type?"}:::logic
  F -->|yes| G["Recurse into<br/>sub-selection"]:::step
  F -->|no| H["Serialize leaf<br/>to JSON value"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Every field gets a resolver: yours if defined, otherwise a property lookup on the parent; objects recurse, scalars are serialized.

If you do not supply a resolver, the executor uses a **default resolver**: take `parent[fieldName]` (or `parent.fieldName`), and if the value is a function, call it with `(args, context, info)`.

```javascript
// default resolver, simplified
function defaultResolver(parent, args, context, info) {
  const value = parent?.[info.fieldName];
  return typeof value === "function" ? value.call(parent, args, context, info) : value;
}
```

In Strawberry, plain annotated attributes are resolved by `getattr(parent, python_name)`. So this type needs no resolvers at all:

```python
@strawberry.type
class Customer:
    id: strawberry.ID
    email: str
    name: str
```

Rule of thumb: write a resolver only when a field is **computed**, takes **arguments**, or needs **another data source**. A type that mirrors a row needs none.

## Execution order

The executor processes an operation like this:

1. Coerce variables and select the operation.
2. Collect the root selection set (merging duplicates, applying `@skip/@include`, expanding fragments).
3. Execute root fields: **in parallel** for queries and **serially** for mutations.
4. For each resolved value, complete it: for objects, collect the sub-selection and recurse; for lists, complete each item; for leaves, serialize.

```mermaid
flowchart TD
    R["Resolve Query.user"] --> U["User object"]
    U --> N["Resolve User.name"]
    U --> O["Resolve User.orders"]
    O --> L["List of Order"]
    L --> I1["Order 1: id, total"]
    L --> I2["Order 2: id, total"]
    L --> I3["Order 3: id, total"]
```

Sibling fields at the same level can run concurrently (all promises started, then awaited). The next level begins for each branch as soon as its parent resolves; the spec does not guarantee global level-by-level barriers for queries, only the dependency order parent-before-child.

### Queries: parallel siblings

```graphql
query Dashboard {
  me { name }
  topProducts { title }
  stats { orderCount }
}
```

With async resolvers, `me`, `topProducts` and `stats` start together. Total latency is roughly `max(me, topProducts, stats)` plus the deepest child chain, not the sum.

Simulation:

```python
import asyncio, time
import strawberry

@strawberry.type
class Query:
    @strawberry.field
    async def slow_a(self) -> str:
        await asyncio.sleep(1); return "A"

    @strawberry.field
    async def slow_b(self) -> str:
        await asyncio.sleep(1); return "B"

# query { slowA slowB } -> ~1.0 s total, not 2.0 s
```

A **synchronous** resolver (plain `def`) blocks the event loop only if it does blocking I/O. Strawberry runs sync resolvers directly in the loop thread, so a blocking `requests.get` or sync DB call serialises everything. Use `async def` with async drivers, or `await asyncio.to_thread(...)` for blocking calls.

### Mutations: serial root fields

```graphql
mutation {
  first: incrementCounter { value }
  second: incrementCounter { value }
}
```

```json
{ "data": { "first": { "value": 1 }, "second": { "value": 2 } } }
```

Serial execution applies **only at the root**. Inside `first`, the nested sub-selection fields still run like a query (in parallel).

### Field ordering in the response

Response keys follow the **query order**, after fragment expansion, regardless of resolver completion times. The executor builds an ordered map.

## Null propagation

The type system's non-null promise (`!`) is enforced during execution. When a resolver of a non-null field returns `null` or throws, the executor cannot honour the type, so it nulls the **nearest nullable ancestor** instead.

Use this schema:

```graphql
type Query {
  user(id: ID!): User          # nullable
  users: [User!]!              # non-null list of non-null users
}

type User {
  id: ID!
  name: String!                # non-null
  nickname: String             # nullable
  manager: User                # nullable
  address: Address!            # non-null object
}

type Address {
  city: String!
  zip: String
}
```

### Case 1: nullable field fails

`nickname` throws. The field becomes null and an error is appended.

```graphql
{ user(id: "1") { name nickname } }
```

```json
{
  "data": { "user": { "name": "Ada", "nickname": null } },
  "errors": [
    { "message": "nickname service unavailable", "path": ["user", "nickname"] }
  ]
}
```

### Case 2: non-null scalar fails under nullable parent

`name` throws. `String!` cannot be null, so `user` (nullable) becomes null.

```json
{
  "data": { "user": null },
  "errors": [
    { "message": "name lookup failed", "path": ["user", "name"] }
  ]
}
```

Note: `nickname` and everything else under `user` is lost, even if it succeeded.

### Case 3: non-null all the way up

If `Query.users` is `[User!]!` and one user's `name` fails, `User` is non-null in the list, so the item cannot be null, so the list cannot hold it, so the whole `users` field (also non-null) fails, and since `Query` is the root, **`data` becomes null**:

```graphql
{ users { id name } }
```

```json
{
  "data": null,
  "errors": [
    { "message": "name lookup failed", "path": ["users", 2, "name"] }
  ]
}
```

One broken row in a list can wipe out the entire response. This is the cost of aggressive non-null typing.

### Case 4: nullable list items localise failure

With `users: [User]`, the same failure gives:

```json
{
  "data": { "users": [ { "id": "1", "name": "Ada" }, { "id": "2", "name": "Linus" }, null ] },
  "errors": [ { "message": "name lookup failed", "path": ["users", 2, "name"] } ]
}
```

| Declaration | Failing child | Becomes null |
|-------------|---------------|--------------|
| `field: T` | resolver throws | `field` |
| `field: T!` under nullable parent | resolver throws | parent field |
| `field: T!` under non-null parent | resolver throws | grandparent, and so on up |
| `[T]` item throws | item | that item only |
| `[T!]` item throws | list | the whole list (nullable) |
| `[T!]!` item throws | list is non-null | the list's nearest nullable ancestor |

```mermaid
flowchart TD
    A["data (root)"] --> B["user: User (nullable)"]
    B --> C["address: Address! (non-null)"]
    C --> D["city: String! throws"]
    D -.->|"city is non-null, so address fails"| C
    C -.->|"address is non-null, so user is nulled"| B
    B --> E["result: user is null"]
```

Strawberry example showing propagation:

```python
@strawberry.type
class User:
    id: strawberry.ID
    name: str                      # String!
    nickname: str | None           # String

    @strawberry.field
    def address(self) -> "Address":      # Address!
        raise RuntimeError("address service down")

@strawberry.type
class Query:
    @strawberry.field
    def user(self, id: strawberry.ID) -> User | None:   # nullable
        return User(id=id, name="Ada", nickname=None)
```

```graphql
{ user(id: "1") { name address { city } } }
```

```json
{
  "data": { "user": null },
  "errors": [ { "message": "address service down", "path": ["user", "address"], "locations": [{ "line": 1, "column": 25 }] } ]
}
```

Design takeaway (revisited in chapter 9): make fields non-null only when you can truly guarantee them, and make fields backed by **other services** nullable so their failure stays local.

## Error handling details

An error object has `message`, `locations`, `path`, and optional `extensions`.

```python
from graphql import GraphQLError

@strawberry.field
async def order(self, info: Info, id: strawberry.ID) -> "Order | None":
    order = await info.context["db"].order(int(id))
    if order is None:
        return None                                     # not found is not an error
    if order.customer_id != info.context["user"].id:
        raise GraphQLError(
            "Not allowed",
            extensions={"code": "FORBIDDEN", "requestId": info.context["request_id"]},
        )
    return order
```

```json
{
  "data": { "order": null },
  "errors": [
    {
      "message": "Not allowed",
      "path": ["order"],
      "extensions": { "code": "FORBIDDEN", "requestId": "req-8f21" }
    }
  ]
}
```

Hide internals: mask unexpected exceptions (`Internal server error`) and log the stack trace. Strawberry's `MaskErrors` extension does this:

```python
from strawberry.extensions import MaskErrors

schema = strawberry.Schema(query=Query, extensions=[MaskErrors()])
```

## Async resolvers

**How it flows — async resolvers and timeouts**

```mermaid
flowchart LR
  A["Sibling fields<br/>user, posts, stats"]:::input --> B["Start all resolvers<br/>asyncio.gather"]:::step
  B --> C["Await I/O<br/>DB and HTTP calls overlap"]:::data
  C --> D{"Finished within<br/>timeout?"}:::logic
  D -->|yes| E["Field value<br/>filled in"]:::output
  D -->|no| F["Cancel task<br/>field error + null"]:::warn
  F --> G["Other siblings<br/>still return data"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Sibling query fields run concurrently, so total latency is the slowest field; a timeout fails only that field.

Async resolvers return awaitables; the executor awaits them concurrently when they are siblings. In Python `async def`, in JavaScript return a `Promise`.

```python
@strawberry.type
class Dashboard:
    @strawberry.field
    async def revenue(self, info: Info) -> float:
        return await info.context["analytics"].revenue_today()

    @strawberry.field
    async def open_tickets(self, info: Info) -> int:
        return await info.context["support"].open_count()
```

Both fields run concurrently. Within a **single** resolver, parallelise independent calls yourself:

```python
@strawberry.field
async def summary(self, info: Info) -> "Summary":
    db = info.context["db"]
    orders, customers, refunds = await asyncio.gather(
        db.count_orders(), db.count_customers(), db.count_refunds()
    )
    return Summary(orders=orders, customers=customers, refunds=refunds)
```

JavaScript equivalent:

```javascript
Dashboard: {
  summary: async (_p, _a, { db }) => {
    const [orders, customers, refunds] = await Promise.all([
      db.countOrders(), db.countCustomers(), db.countRefunds(),
    ]);
    return { orders, customers, refunds };
  },
},
```

### Per-field timeouts

```python
async def with_timeout(coro, seconds: float, default=None):
    try:
        return await asyncio.wait_for(coro, seconds)
    except asyncio.TimeoutError:
        return default

@strawberry.field
async def recommendations(self, info: Info) -> list["Product"] | None:
    return await with_timeout(info.context["recs"].for_user(self.id), 0.3)
```

A nullable field plus a short timeout stops a slow dependency from consuming the whole request budget.

## Resolver best practices

| Practice | Reason |
|----------|--------|
| Keep resolvers thin; call a service/repository layer | Testable, reusable by REST or jobs |
| Never do N+1 loads inside a list item resolver | Use DataLoader (chapter 7) |
| Put auth in the domain layer or permission classes | Avoid gaps when a field is reachable by multiple paths |
| Return `None` for "not found" on nullable fields | Reserve errors for failures |
| Avoid sync I/O in async servers | Blocks the event loop |
| Derive context once per request | Cheap resolvers, consistent snapshots |

Unit-testing a resolver in isolation:

```python
import pytest

@pytest.mark.asyncio
async def test_product_category_resolver():
    class FakeDb:
        async def category(self, cid): return Category(id=str(cid), name="Keyboards")

    result = await schema.execute(
        "{ product(id: \"1\") { category { name } } }",
        context_value={"db": FakeDb()},
    )
    assert result.errors is None
    assert result.data == {"product": {"category": {"name": "Keyboards"}}}
```

## Common mistakes

- Reading from a global DB session instead of `context`, which breaks isolation between requests.
- Doing blocking I/O in `async def` resolvers.
- Making everything non-null and then losing whole responses to one failure.
- Expecting mutations at nested levels to be serial (only root fields are).
- Throwing for "not found" instead of returning `null`.
- Leaking internal exception messages in `errors`.

## Key points

- A resolver receives parent, args, context and info; Strawberry maps these to `self`, parameters and an `Info` argument.
- Default resolvers read the field name from the parent, so row-shaped types need no code.
- Root query fields execute in parallel; root mutation fields execute serially; nested fields always run like queries.
- Null propagation: a failed non-null field nulls its nearest nullable ancestor, possibly all of `data`.
- Use nullable fields for unreliable sources so failures stay local; nullable list items localise single-item failures.
- Errors carry `path`, `locations` and `extensions`; mask unexpected exceptions.
- Async resolvers let siblings overlap; use `asyncio.gather` for independent calls inside one resolver.
- Context is per request: put user, DB session and loaders there.

## Quiz
Q: Which of these is NOT an argument to a graphql-js resolver?
- [ ] parent
- [ ] context
- [x] schema
- [ ] info
Why: The schema is reachable from `info.schema` but is not a direct resolver argument.

Q: When is a default resolver sufficient?
- [ ] When the field has arguments
- [x] When the field simply reads a property of the parent object
- [ ] When the field returns a list
- [ ] Never
Why: The default resolver returns `parent[fieldName]`, so mirrored attributes need no code.

Q: In `{ users { name } }` with `users: [User!]!`, one user's `name: String!` throws. What is `data`?
- [ ] `{ "users": [..., null] }`
- [ ] `{ "users": [] }`
- [x] `null`, because non-null propagates up through the list to the root
- [ ] The query is rejected before execution
Why: Every level is non-null, so the null bubbles to `data`.

Q: What order do two root mutation fields run in?
- [ ] Parallel
- [x] Serially in document order
- [ ] Random
- [ ] Alphabetical
Why: The spec requires serial execution of root mutation fields.

Q: Why is a sync `requests.get` inside a Strawberry `async def` resolver harmful?
- [ ] It raises a syntax error
- [ ] It returns a coroutine
- [x] It blocks the event loop and stalls concurrent fields and requests
- [ ] It breaks null propagation
Why: Blocking calls prevent other tasks from running on the single event loop.

Q: Why make a field backed by an unreliable external service nullable?
- [ ] It improves speed
- [x] A failure then nulls only that field instead of propagating to a parent
- [ ] Non-null fields cannot be async
- [ ] The spec requires it
Why: Nullable fields contain the blast radius of failures.
