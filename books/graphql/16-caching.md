<!-- part: Architecture & ecosystem -->
# Caching

> HTTP caching works poorly with default GraphQL POSTs, so you build caching in layers: persisted queries over GET and CDN, cache-control hints, response caches, DataLoader, and a normalized client cache, with careful invalidation.

## Why HTTP caching is hard

REST maps URLs to resources, so browsers, proxies, and CDNs cache naturally by URL with `Cache-Control` and `ETag`. GraphQL breaks several assumptions:

| REST assumption | GraphQL reality |
|---|---|
| Many URLs, one resource each | One URL (`/graphql`) for everything |
| GET for reads | POST by default, and POST responses are not cached by CDNs |
| One cache policy per resource | A single response mixes fields with different freshness (user name vs stock level) |
| Resource identity in the URL | Identity buried in the body (`id` inside the query) |
| Errors are status codes | 200 with `errors`, so a CDN could cache a failure |
| Same query text per client | Clients send arbitrary selections, so cache hit rate fragments |

Therefore caching is layered:

```mermaid
flowchart TD
    B["Browser / client cache (normalized)"] --> CDN["CDN / edge cache (GET + persisted)"]
    CDN --> GW["Router / gateway response cache"]
    GW --> SV["Server: full-response or per-field cache"]
    SV --> DL["DataLoader per-request cache"]
    DL --> RC["Redis / in-memory entity cache"]
    RC --> DB["Database"]
```

Each layer trades freshness for speed; the nearer to the user, the greater the win and the harder the invalidation.

## Layer 1: GET + persisted queries + CDN

### Queries over GET

The spec allows queries (not mutations) over GET with URL parameters:

```text
GET /graphql?query=query%20Books%20%7B%20books%7Bid%20title%7D%20%7D&variables=%7B%7D&operationName=Books
```

Long queries exceed URL limits (about 2 to 8 KB) and leak into logs. Solve that with persisted queries, which turn the URL into a short stable identifier.

### Automatic Persisted Queries (APQ)

```mermaid
sequenceDiagram
    participant C as Client
    participant E as CDN
    participant S as Server
    C->>E: GET with sha256Hash only
    E->>S: cache miss, forward
    S-->>E: PersistedQueryNotFound
    E-->>C: not found, not cached
    C->>E: POST with query and hash
    E->>S: forward
    S-->>C: result, hash registered
    C->>E: GET with sha256Hash only
    E-->>C: served from CDN once cacheable
```

The GET URL after registration:

```text
GET /graphql?operationName=Books&variables=%7B%22first%22%3A10%7D&extensions=%7B%22persistedQuery%22%3A%7B%22version%22%3A1%2C%22sha256Hash%22%3A%22ecf4edb4...%22%7D%7D
```

Apollo Client configuration:

```javascript
import { ApolloClient, InMemoryCache, HttpLink } from "@apollo/client";
import { createPersistedQueryLink } from "@apollo/client/link/persisted-queries";
import { sha256 } from "crypto-hash";

const link = createPersistedQueryLink({ sha256, useGETForHashedQueries: true })
  .concat(new HttpLink({ uri: "https://api.example.com/graphql" }));

export const client = new ApolloClient({ link, cache: new InMemoryCache() });
```

Apollo Server 4 supports APQ by default with an in-memory cache; for multiple instances use a shared Redis store:

```javascript
import { KeyvAdapter } from "@apollo/utils.keyvadapter";
import Keyv from "keyv";
import KeyvRedis from "@keyv/redis";

const server = new ApolloServer({
  typeDefs,
  resolvers,
  cache: new KeyvAdapter(new Keyv(new KeyvRedis("redis://redis:6379"))),
  persistedQueries: { ttl: 900 },
});
```

For first-party apps prefer **trusted documents** built at compile time (Chapter 12): there is no registration round trip and unknown queries are rejected.

### CDN behavior

CDNs (Azure Front Door, Cloudflare, Fastly, CloudFront) cache GET responses when:

- the response carries `Cache-Control: public, max-age=N` (or `s-maxage`),
- the cache key includes the full query string (hash + variables + operation name),
- the response is not user-specific, or the CDN varies on `Authorization`.

Never cache responses containing `errors`. Return `Cache-Control: no-store` for them (Apollo does this automatically when hints are present).

```javascript
// Express: add cache headers only to successful anonymous GETs
app.use("/graphql", (req, res, next) => {
  res.on("finish", () => {});
  next();
});
```

Personalized data (`me`, carts, balances) must be `private` or not cached at the edge. Common pattern: split public catalog queries (CDN-cacheable) from private queries (POST or `private` scope).

## Layer 2: cache-control hints

**How it flows — computing the response max-age**

```mermaid
flowchart LR
  A["Schema hints<br/>@cacheControl(maxAge: 300)"]:::data --> B["Executor collects<br/>hint of every resolved field"]:::step
  C["Field with no hint<br/>defaults to maxAge 0"]:::warn --> B
  B --> D["Take the minimum<br/>across all fields"]:::logic
  D --> E{"Any PRIVATE<br/>scope field?"}:::logic
  E -->|yes| F["Cache-Control: private<br/>max-age=min"]:::output
  E -->|no| G["Cache-Control: public<br/>max-age=min"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The whole response is only as cacheable as its least cacheable field, and any private field makes the response private.

A GraphQL response is cacheable only for as long as its **least cacheable field** allows. Apollo's cache control computes this automatically from hints on the schema.

```graphql
enum CacheControlScope { PUBLIC PRIVATE }

directive @cacheControl(
  maxAge: Int
  scope: CacheControlScope
  inheritMaxAge: Boolean
) on FIELD_DEFINITION | OBJECT | INTERFACE | UNION

type Product @cacheControl(maxAge: 300) {
  id: ID!
  name: String!
  price: Int!
  stock: Int! @cacheControl(maxAge: 10)          # volatile
  myWishlistFlag: Boolean! @cacheControl(maxAge: 0, scope: PRIVATE)
}

type Query {
  products: [Product!]! @cacheControl(maxAge: 60)
  me: User @cacheControl(maxAge: 0, scope: PRIVATE)
}
```

Rules:

- Root fields and fields returning objects/lists default to `maxAge: 0` (uncacheable) unless hinted.
- Scalar fields inherit from their parent type.
- The operation's overall policy is the **minimum** `maxAge` across all fields in the response, and `PRIVATE` if any field is private.

Query:

```graphql
{ products { name price stock } }
```

Response headers:

```text
Cache-Control: max-age=10, public
```

because `stock` (10s) is the least cacheable selected field. Remove `stock` from the query and the response becomes `max-age=60, public`.

### Dynamic hints in resolvers

```javascript
const resolvers = {
  Query: {
    product: async (_, { id }, __, info) => {
      const p = await db.product(id);
      info.cacheControl.setCacheHint({
        maxAge: p.onSale ? 30 : 600,
        scope: "PUBLIC",
      });
      return p;
    },
  },
};
```

### Strawberry: set headers yourself

Strawberry has no built-in cache hint algorithm, but you can compute a policy in a schema extension and set the `Cache-Control` header on the response.

```python
import strawberry
from strawberry.extensions import SchemaExtension

MAX_AGE_BY_FIELD = {
    ("Query", "products"): 60,
    ("Product", "stock"): 10,
}


class CacheHints(SchemaExtension):
    def on_operation(self):
        self.min_age = 3600
        self.private = False
        yield
        ctx = self.execution_context
        result = ctx.result
        response = ctx.context.response  # FastAPI Response (strawberry.fastapi context)
        if result and result.errors:
            response.headers["Cache-Control"] = "no-store"
        elif ctx.operation_type and ctx.operation_type.value == "mutation":
            response.headers["Cache-Control"] = "no-store"
        else:
            visibility = "private" if self.private else "public"
            response.headers["Cache-Control"] = f"{visibility}, max-age={self.min_age}"

    async def resolve(self, _next, root, info, *args, **kwargs):
        key = (info.parent_type.name, info.field_name)
        age = MAX_AGE_BY_FIELD.get(key)
        if age is not None:
            self.min_age = min(self.min_age, age)
        elif info.field_name in {"me"}:
            self.private = True
            self.min_age = 0
        result = _next(root, info, *args, **kwargs)
        return await result if hasattr(result, "__await__") else result
```

This is intentionally minimal. Production code should also default unknown object fields to 0 and read the hints from schema metadata rather than a dictionary.

## Layer 3: server-side response cache

Cache complete operation results keyed by `hash(query + variables + user scope)`.

| Variant | Key includes | Use |
|---|---|---|
| Public response cache | operation + variables | Anonymous catalog queries |
| Per-user response cache | + user id (or session scope) | Dashboards |
| Per-tenant | + tenant id | Multi-tenant SaaS |

### Apollo response cache plugin

```javascript
import responseCachePlugin from "@apollo/server-plugin-response-cache";

const server = new ApolloServer({
  typeDefs,
  resolvers,
  plugins: [
    responseCachePlugin({
      sessionId: (ctx) => ctx.request.http?.headers.get("authorization") ?? null,
      shouldReadFromCache: (ctx) => !ctx.request.http?.headers.get("x-no-cache"),
    }),
  ],
});
```

It honors the `@cacheControl` hints: public responses are shared; private ones are keyed by `sessionId`.

### Manual Redis cache in Python

```python
import hashlib
import json

import redis.asyncio as redis
from fastapi import FastAPI, Request

r = redis.Redis(decode_responses=True)
app = FastAPI()


def cache_key(body: dict, tenant: str) -> str:
    raw = json.dumps(
        {"q": body["query"], "v": body.get("variables") or {}, "o": body.get("operationName")},
        sort_keys=True,
    )
    return f"gqlcache:{tenant}:{hashlib.sha256(raw.encode()).hexdigest()}"


@app.post("/graphql-cached")
async def endpoint(request: Request):
    body = await request.json()
    tenant = request.headers.get("x-tenant", "public")
    is_query = body["query"].lstrip().startswith(("query", "{"))
    key = cache_key(body, tenant)

    if is_query and (hit := await r.get(key)):
        return json.loads(hit)

    result = await execute_graphql(body)         # your executor, returns dict
    if is_query and not result.get("errors"):
        await r.set(key, json.dumps(result), ex=30)
    return result
```

Response caches shine for expensive, read-mostly queries but suffer low hit rates when clients customize selections. They should respect auth: never serve a cached response to a user with a different permission set.

## Layer 4: server-side DataLoader cache

DataLoader memoizes by key **within a single request**. It does two things: batching, and deduplicating repeated loads of the same key.

```python
from strawberry.dataloader import DataLoader

async def load_users(ids: list[int]) -> list[User | None]:
    print("DB hit for", ids)
    rows = await db.fetch_users(ids)
    by_id = {u.id: u for u in rows}
    return [by_id.get(i) for i in ids]

loader = DataLoader(load_fn=load_users)     # created per request

# In one request:
a = await loader.load(1)
b = await loader.load(1)   # served from the request-scoped cache, no second DB hit
```

Properties:

- The cache lives and dies with the request (the loader instance). That makes it safe from staleness and cross-user leaks.
- Mutations that change a key should `loader.clear(key)` or `loader.clear_all()` so later reads in the same request are fresh.
- Cross-request caching is a separate layer, below the loader.

### Entity cache beneath the loader

```python
import json
import redis.asyncio as redis

rc = redis.Redis(decode_responses=True)
TTL = 60


async def load_products(ids: list[int]) -> list[dict | None]:
    keys = [f"product:{i}" for i in ids]
    cached = await rc.mget(keys)
    found: dict[int, dict] = {}
    missing: list[int] = []
    for i, c in zip(ids, cached):
        if c is None:
            missing.append(i)
        else:
            found[i] = json.loads(c)
    if missing:
        rows = await db.fetch_products(missing)
        pipe = rc.pipeline()
        for row in rows:
            found[row["id"]] = row
            pipe.set(f"product:{row['id']}", json.dumps(row), ex=TTL)
        await pipe.execute()
    return [found.get(i) for i in ids]
```

Cache **entities** (by ID), not whole responses: one entry serves every query that touches that entity, so hit rates are far higher.

## Layer 5: client normalized cache

Covered in Chapter 14: Apollo/Relay/Graphcache normalize entities by `__typename:id`. Here are the caching-relevant knobs:

```javascript
const client = new ApolloClient({
  cache: new InMemoryCache({
    typePolicies: {
      Query: {
        fields: {
          // redirect: serve product(id) from already cached list entries
          product: {
            read(existing, { args, toReference }) {
              return existing ?? toReference({ __typename: "Product", id: args.id });
            },
          },
        },
      },
    },
  }),
});
```

The `read` policy means opening a product detail page after viewing the list renders instantly from `Product:42` with no network request (if all required fields are cached).

Choose the policy by freshness need:

| Data | Policy |
|---|---|
| Reference data (countries, categories) | `cache-first` with long TTL or persisted storage |
| Feeds and dashboards | `cache-and-network` |
| Payment status, balances | `network-only` |
| Offline | `apollo3-cache-persist` to IndexedDB/localStorage |

Apollo has no TTL by default. Implement staleness with `fetchPolicy` plus periodic `pollInterval`, `refetch`, or a cache-time field you manage.

## Invalidation

**How it flows — invalidating after a write**

```mermaid
flowchart LR
  A["Mutation<br/>updateProduct(id: 9)"]:::input --> B["DB write commits"]:::data
  B --> C["Emit event<br/>product.updated:9"]:::step
  C --> D["Server response cache<br/>delete keys tagged product:9"]:::data
  C --> E["CDN purge<br/>surrogate key product-9"]:::step
  C --> F["Client normalized cache<br/>updated by mutation result"]:::data
  D --> G["Next read<br/>miss, recompute, fresh"]:::output
  E --> G
  F --> G
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
A write fans out to every cache layer by tag or key so the next read rebuilds fresh data.

"There are only two hard things in computer science." In GraphQL, invalidation happens at each layer:

| Layer | Strategy |
|---|---|
| Client normalized | Mutation returns changed entity (auto); `cache.evict`, `refetchQueries`, `cache.modify` for lists |
| CDN | Short TTL + `stale-while-revalidate`; purge by surrogate key/tag |
| Response cache | TTL; delete keys by tag on mutation |
| Entity cache | Delete or update key on write (`DEL product:42`) |
| DataLoader | `clear(key)` after mutation within request |

### Surrogate keys (tag-based CDN purge)

Return the entities included in the response as a header, then purge by tag after a mutation:

```python
from fastapi import Response

def tag_response(response: Response, result: dict) -> None:
    tags = set()
    for p in result.get("data", {}).get("products", []) or []:
        tags.add(f"product-{p['id']}")
    response.headers["Surrogate-Key"] = " ".join(sorted(tags))
    response.headers["Cache-Control"] = "public, max-age=3600, stale-while-revalidate=60"
```

```python
async def update_product(info, id, price):
    await db.update_price(id, price)
    await info.context.entity_cache.delete(f"product:{id}")
    await cdn.purge_tag(f"product-{id}")          # Fastly/Front Door API call
    info.context.product_loader.clear(id)
```

### Event-driven invalidation

For multi-service systems publish domain events (`ProductPriceChanged`), and let a subscriber purge caches (entity cache, CDN tags, subscription pushes). This decouples writers from the caches they affect.

## Federation and caching

The router can cache **entity** responses from subgraphs (entity caching) using `Cache-Control` returned by subgraphs, keyed by representation. Subgraphs set hints; the router honors them and combines policies. Also cache query plans (on by default in the router) to avoid re-planning identical operations.

## Observability of caching

Track:

- CDN hit ratio per operation name.
- Entity cache hit/miss counts.
- DataLoader batch size distribution.
- Stale reads (time since entity change vs cache read) in critical paths.

Expose a header like `X-Cache: HIT|MISS` and `Age` to debug.

```bash
curl -sI "https://api.example.com/graphql?operationName=Books&extensions=%7B%22persistedQuery%22%3A%7B%22version%22%3A1%2C%22sha256Hash%22%3A%22ecf4edb4%22%7D%7D" | grep -iE "cache-control|age|x-cache"
# cache-control: public, max-age=60
# age: 12
# x-cache: HIT
```

## Common mistakes

- Caching responses at the CDN that include `errors` or personalized data.
- A global (module-level) DataLoader acting as an accidental shared cache that never expires.
- No `Vary: Authorization` (or private scope) on responses that depend on identity.
- Caching whole responses when entity caching would give higher hit rates.
- Relying on client TTLs for correctness-critical data.
- Forgetting to clear loader or entity caches after a mutation within the same request.
- Using POST everywhere and then wondering why the CDN never hits.

## Key points
- GraphQL defeats URL-based caching because of a single endpoint, POST by default, mixed freshness per response, and 200-with-errors.
- GET plus persisted queries creates short, stable, cacheable URLs for CDNs; trusted documents add safety.
- `@cacheControl` hints set per-type and per-field `maxAge` and scope; the response policy is the minimum across selected fields.
- Never CDN-cache responses with errors or personalized data without scoping.
- Response caches key on operation, variables, and user scope; entity caches key on object IDs and usually give better hit rates.
- DataLoader caches per request for dedup and batching; it is not a cross-request cache and must not be global.
- The client normalized cache updates entities automatically, but lists need explicit updates.
- Invalidate by TTL, tags/surrogate keys, explicit deletes on write, and events; short TTL with stale-while-revalidate is a robust default.
- Measure hit ratios and staleness, and design nullable, separately cached boundaries for volatile fields.

## Quiz
Q: Why do CDNs rarely cache default GraphQL traffic?
- [ ] CDNs cannot handle JSON
- [x] Requests are POSTs to one URL, so there is no per-resource URL and POST is not cached
- [ ] GraphQL responses are too small
- [ ] Browsers forbid caching
Why: CDN caching depends on cacheable GET URLs and cache keys derived from them.

Q: A response includes `products` (maxAge 60) and `stock` (maxAge 10). What is the response max-age?
- [ ] 60
- [ ] 70
- [x] 10
- [ ] 0
Why: The overall policy is the minimum maxAge among selected fields.

Q: What is the main benefit of Automatic Persisted Queries?
- [ ] They encrypt queries
- [ ] They remove the need for variables
- [x] Short hash-based requests enable small GET URLs that CDNs can cache
- [ ] They disable validation
Why: The hash replaces long query text, making the URL short and stable.

Q: Which statement about DataLoader caching is correct?
- [ ] It is a global cache shared by all users
- [x] It memoizes per request and should be created per request
- [ ] It persists to Redis automatically
- [ ] It must never be cleared
Why: A request-scoped cache avoids staleness and cross-user leakage; clear keys after mutations if needed.

Q: Why does an entity cache often beat a response cache?
- [ ] It is simpler to purge a CDN
- [ ] It stores less data on disk
- [x] One cached entity serves many different queries that select it, raising hit rate
- [ ] It avoids authentication
Why: Response caches fragment per query shape; entities are reused across shapes.

Q: What should happen to responses that contain `errors`?
- [ ] Cache them for 24 hours
- [ ] Cache with `immutable`
- [x] Mark `no-store` so failures are not cached
- [ ] Always change status to 304
Why: Caching a transient failure would serve it to subsequent users.
