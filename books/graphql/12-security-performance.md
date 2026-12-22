<!-- part: Production -->
# Security and Performance Hardening

> Because clients write their own queries, a GraphQL API must bound depth, cost, size, rate, and time, or one request can take down your database.

## The threat model

REST endpoints have fixed cost per route. A GraphQL endpoint accepts a *program* from an untrusted caller. Typical abuses:

| Attack | Example | Defence |
|---|---|---|
| Deep nesting | `user { friends { friends { friends ... } } }` | Depth limit |
| Wide/expensive queries | `users(first: 100000) { orders { items } }` | Complexity or cost analysis, pagination caps |
| Alias abuse | 500 aliased `login` calls in one request | Alias limit, rate limit by operation cost |
| Array batching | POST `[op, op, op, ...]` | Cap batch size or disable batching |
| Fragment cycles / huge documents | Giant query text | Max document size, validation rules |
| Introspection reconnaissance | `__schema` dump | Disable in production |
| CSRF | Cross-site form POST or GET mutation | Require JSON content type, no GET mutations |
| Long-running resolvers | Slow downstream | Timeouts, cancellation |
| Field suggestion leak | "Did you mean `passwordHash`?" | Disable suggestions |

```mermaid
flowchart TD
    R["Incoming request"] --> A["Size limit and rate limit"]
    A --> B["Trusted document lookup"]
    B --> C["Parse"]
    C --> D["Validate: depth, aliases, complexity"]
    D --> E["Execute with timeout"]
    E --> F["Mask errors, record metrics"]
```

Defence in depth: each stage rejects cheaply before the next, more expensive stage runs.

## Query depth limiting

Depth is the nesting level of the selection set. A self-referencing schema is the classic hazard:

```graphql
type User {
  id: ID!
  friends: [User!]!
}
```

A malicious query:

```graphql
{ user(id: 1) { friends { friends { friends { friends { friends { id } } } } } } }
```

If each user has 100 friends, depth 5 means 100^5 = 10 billion objects.

### Strawberry: `QueryDepthLimiter`

```python
import strawberry
from strawberry.extensions import QueryDepthLimiter


@strawberry.type
class User:
    id: strawberry.ID

    @strawberry.field
    def friends(self) -> list["User"]:
        return [User(id=strawberry.ID(str(int(self.id) + 1)))]


@strawberry.type
class Query:
    @strawberry.field
    def user(self, id: strawberry.ID) -> User:
        return User(id=id)


schema = strawberry.Schema(
    query=Query,
    extensions=[QueryDepthLimiter(max_depth=5)],
)

deep = "{ user(id: 1) { friends { friends { friends { friends { friends { id } } } } } } }"
r = schema.execute_sync(deep)
print(r.errors[0].message)  # 'deep' query exceeds maximum operation depth of 5
```

### Apollo Server: `graphql-depth-limit`

```javascript
import depthLimit from "graphql-depth-limit";
import { ApolloServer } from "@apollo/server";

const server = new ApolloServer({
  typeDefs,
  resolvers,
  validationRules: [depthLimit(7)],
});
```

Depth alone is insufficient: a flat query can still be huge. Combine with complexity.

## Complexity and cost analysis

**How it flows — cost check before execution**

```mermaid
flowchart LR
  A["Incoming query<br/>parsed to AST"]:::input --> B["Depth check<br/>max depth 10"]:::logic
  B --> C["Cost walk<br/>field cost x list size multiplier"]:::logic
  C --> D{"Total cost under<br/>budget?"}:::logic
  D -->|yes| E["Execute resolvers"]:::step
  D -->|no| F["Reject early<br/>no resolver runs"]:::warn
  E --> G["Response"]:::output
  F --> H["Error<br/>COMPLEXITY_EXCEEDED"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Depth and cost are computed statically from the AST, so abusive queries are refused before touching the database.

Assign each field a cost and reject operations above a budget. A list multiplies its children's cost by the expected size (`first` argument).

```graphql
type Query {
  products(first: Int = 20): [Product!]!   # cost = first * child cost
}
type Product {
  id: ID!                # cost 1
  reviews(first: Int = 10): [Review!]!     # cost = first * child
}
```

Query cost example: `products(first: 50) { reviews(first: 20) { id } }` costs about 50 + 50*20 = 1,050.

### Custom Strawberry cost extension

Strawberry has no built-in cost analyzer, but a validation rule is short:

```python
from graphql import GraphQLError, ValidationRule, FieldNode, VariableNode
from strawberry.extensions import AddValidationRules

MAX_COST = 1000
DEFAULT_PAGE = 20


class CostLimitRule(ValidationRule):
    """Rough static cost: sum over fields, lists multiply by the 'first' argument."""

    def __init__(self, context):
        super().__init__(context)

    def enter_operation_definition(self, node, *_):
        variables = {}  # variable defaults are not resolved here; treat as default page
        cost = self._cost(node.selection_set, multiplier=1)
        if cost > MAX_COST:
            self.report_error(
                GraphQLError(
                    f"Operation cost {cost} exceeds limit {MAX_COST}",
                    nodes=[node],
                    extensions={"code": "QUERY_TOO_COMPLEX", "cost": cost},
                )
            )

    def _first(self, field: FieldNode) -> int:
        for arg in field.arguments or []:
            if arg.name.value in ("first", "limit"):
                if isinstance(arg.value, VariableNode):
                    return DEFAULT_PAGE
                return int(getattr(arg.value, "value", DEFAULT_PAGE))
        return 1

    def _cost(self, selection_set, multiplier: int) -> int:
        total = 0
        for sel in selection_set.selections if selection_set else []:
            if isinstance(sel, FieldNode):
                m = multiplier * self._first(sel)
                total += multiplier  # the field itself
                if sel.selection_set:
                    total += self._cost(sel.selection_set, m)
        return total


schema = strawberry.Schema(
    query=Query,
    extensions=[AddValidationRules([CostLimitRule])],
)
```

This ignores fragments for brevity; production code should resolve fragment spreads (and treat variable values from the request). Also available: `graphql-query-complexity` for Node, Hot Chocolate's built-in cost analysis, and Apollo's Router `demand_control` feature.

### Hot Chocolate cost analysis

```csharp
builder.Services
    .AddGraphQLServer()
    .AddQueryType<Query>()
    .ModifyCostOptions(o =>
    {
        o.MaxFieldCost = 2000;
        o.MaxTypeCost = 2000;
        o.EnforceCostLimits = true;
    })
    .AddMaxExecutionDepthRule(8);
```

### Always cap pagination

```graphql
type Query {
  products(first: Int = 20): ProductConnection!
}
```

```python
MAX_PAGE = 100

@strawberry.field
def products(self, first: int = 20) -> list[Product]:
    if first < 1 or first > MAX_PAGE:
        raise GraphQLError(f"first must be between 1 and {MAX_PAGE}",
                           extensions={"code": "BAD_USER_INPUT"})
    return load(first)
```

An unbounded `first` argument defeats every other defence.

## Alias and batching abuse

Aliases let one request call the same field many times, bypassing per-request rate limits:

```graphql
mutation Brute {
  a1: login(email: "ceo@corp.com", password: "pw1") { ... }
  a2: login(email: "ceo@corp.com", password: "pw2") { ... }
  a3: login(email: "ceo@corp.com", password: "pw3") { ... }
  # ... 1000 more
}
```

One HTTP request, 1000 password guesses. Likewise, array batching sends many operations in one POST.

Defences:

1. **Limit aliases** per operation (e.g. 15).
2. **Rate limit by cost**, not by HTTP request.
3. **Limit batch size** or disable batching entirely.
4. Throttle sensitive mutations (`login`, `resetPassword`) inside the resolver with a per-account counter.

### Strawberry: `MaxAliasesLimiter` and `MaxTokensLimiter`

```python
from strawberry.extensions import MaxAliasesLimiter, MaxTokensLimiter, QueryDepthLimiter

schema = strawberry.Schema(
    query=Query,
    mutation=Mutation,
    extensions=[
        QueryDepthLimiter(max_depth=8),
        MaxAliasesLimiter(max_alias_count=15),
        MaxTokensLimiter(max_token_count=1000),
    ],
)
```

### Disable array batching

Strawberry's FastAPI router: batching is off by default (`allow_batching` must be enabled explicitly). In Apollo Server 4:

```javascript
const server = new ApolloServer({
  typeDefs,
  resolvers,
  allowBatchedHttpRequests: false,   // default false; enable only if needed
});
```

If you enable batching, cap it:

```javascript
// express middleware before Apollo
app.use("/graphql", express.json({ limit: "100kb" }), (req, res, next) => {
  if (Array.isArray(req.body) && req.body.length > 10) {
    return res.status(400).json({ errors: [{ message: "Batch too large" }] });
  }
  next();
});
```

## Rate limiting

**How it flows — cost-based rate limit**

```mermaid
flowchart LR
  A["Request<br/>client key or user id"]:::input --> B["Estimate cost<br/>points from query"]:::logic
  B --> C["Token bucket<br/>in Redis"]:::data
  C --> D{"Enough points<br/>left?"}:::logic
  D -->|yes| E["Deduct points<br/>run query"]:::step
  D -->|no| F["429 Too Many Requests<br/>Retry-After header"]:::warn
  E --> G["Response<br/>with remaining budget header"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
One GraphQL request can be cheap or huge, so limits count query cost points, not just request numbers.

Rate limit at two levels:

| Level | What | Tool |
|---|---|---|
| Edge (per IP/token) | Requests per minute | API Management policy, nginx, Cloudflare |
| Graph (per operation cost) | Cost points per window | Redis token bucket in the server |

### Cost-based token bucket with Redis (FastAPI middleware)

```python
import time

import redis.asyncio as redis
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

r = redis.Redis()
CAPACITY = 5000          # cost points
REFILL_PER_SEC = 50

LUA = """
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refill = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])
local data = redis.call('HMGET', key, 'tokens', 'ts')
local tokens = tonumber(data[1]) or capacity
local ts = tonumber(data[2]) or now
tokens = math.min(capacity, tokens + (now - ts) * refill)
local allowed = 0
if tokens >= cost then tokens = tokens - cost; allowed = 1 end
redis.call('HMSET', key, 'tokens', tokens, 'ts', now)
redis.call('EXPIRE', key, 120)
return {allowed, math.floor(tokens)}
"""

app = FastAPI()


async def charge(client_id: str, cost: int) -> tuple[bool, int]:
    allowed, left = await r.eval(LUA, 1, f"rl:{client_id}", CAPACITY, REFILL_PER_SEC,
                                 time.time(), cost)
    return bool(allowed), int(left)


@app.middleware("http")
async def rate_limit(request: Request, call_next):
    if request.url.path == "/graphql" and request.method == "POST":
        client = request.headers.get("authorization", request.client.host)[-32:]
        allowed, left = await charge(client, cost=10)  # flat cost; refine via extension
        if not allowed:
            return JSONResponse(
                {"errors": [{"message": "Rate limited",
                             "extensions": {"code": "RATE_LIMITED", "retryAfter": 5}}]},
                status_code=429,
                headers={"Retry-After": "5"},
            )
    return await call_next(request)
```

Refine by charging the real operation cost after the validation rule computes it (store it in the context), and return `X-RateLimit-Remaining` headers.

### API Management policy at the edge

```yaml
# Azure APIM inbound policy (XML shown as yaml-style summary)
rate-limit-by-key: calls=100 renewal-period=60 counter-key=@(context.Request.Headers.GetValueOrDefault("Authorization","anon"))
quota-by-key: calls=100000 renewal-period=86400
```

## Persisted and trusted documents

Instead of accepting arbitrary query text, the client sends a hash and the server runs only documents it already knows.

| Mode | Behavior | Security | Use |
|---|---|---|---|
| Automatic Persisted Queries (APQ) | Client sends hash; if unknown, retries with full text and server stores it | None (anyone can register) | Saves bandwidth, enables GET and CDN |
| Persisted / trusted documents | Hashes registered at build time; unknown hashes rejected | Strong: attackers cannot craft new queries | First-party clients |

```mermaid
sequenceDiagram
    participant B as Build pipeline
    participant R as Registry
    participant C as Client
    participant S as Server
    B->>R: Extract operations, publish id to text map
    C->>S: POST id sha256 abc123, variables
    S->>R: Lookup abc123 (cached)
    R-->>S: Query text
    S-->>C: Result
    C->>S: POST arbitrary query text
    S-->>C: 400 PersistedQueryNotFound / not allowed
```

### Generate the manifest with GraphQL Code Generator

```typescript
// codegen.ts
import type { CodegenConfig } from "@graphql-codegen/cli";

const config: CodegenConfig = {
  schema: "http://localhost:4000/graphql",
  documents: ["src/**/*.graphql", "src/**/*.tsx"],
  generates: {
    "./src/gql/": {
      preset: "client",
      presetConfig: { persistedDocuments: true },
    },
  },
};
export default config;
```

This writes `persisted-documents.json`:

```json
{
  "f3a1c9...": "query Products($first: Int!) { products(first: $first) { id name } }",
  "9be00d...": "mutation AddToCart($sku: ID!) { addToCart(sku: $sku) { id } }"
}
```

### Enforce on the server (FastAPI, minimal)

```python
import json
from fastapi import FastAPI, HTTPException, Request

MANIFEST: dict[str, str] = json.load(open("persisted-documents.json"))
app = FastAPI()


@app.post("/graphql")
async def graphql_endpoint(request: Request):
    body = await request.json()
    doc_id = body.get("documentId") or (
        body.get("extensions", {}).get("persistedQuery", {}).get("sha256Hash")
    )
    if doc_id not in MANIFEST:
        raise HTTPException(400, detail="Unknown document")
    body["query"] = MANIFEST[doc_id]
    body.pop("documentId", None)
    return await execute(body)   # hand off to your GraphQL executor
```

Benefits beyond security: smaller payloads, query allow-listing, and per-operation metrics by stable ID. Public APIs (third-party clients) cannot use trusted documents and must rely on cost limits.

## Disabling introspection and suggestions

Introspection is essential in development but reveals your entire schema in production.

```python
from strawberry.extensions import DisableIntrospection

schema = strawberry.Schema(
    query=Query,
    extensions=[DisableIntrospection()] if PRODUCTION else [],
)
```

```javascript
import { ApolloServerPluginLandingPageDisabled } from "@apollo/server/plugin/disabled";

const server = new ApolloServer({
  typeDefs,
  resolvers,
  introspection: process.env.NODE_ENV !== "production",
  plugins: [ApolloServerPluginLandingPageDisabled()],
  hideSchemaDetailsFromClientErrors: true, // suppress "Did you mean ..." hints
});
```

Disabling introspection is **obscurity, not security**: authorization must still hold if the schema leaks. But it blocks lazy scanners and ends accidental discovery of internal fields. Also remove unused fields rather than hiding them.

## Timeouts and cancellation

Bound total time, per-resolver time, and downstream calls.

```python
import asyncio
import strawberry
from graphql import GraphQLError


@strawberry.type
class Query:
    @strawberry.field
    async def report(self) -> str:
        try:
            async with asyncio.timeout(2.0):
                return await slow_report_service()
        except TimeoutError:
            raise GraphQLError("Report timed out",
                               extensions={"code": "TIMEOUT"})
```

At the server level set Uvicorn/Gunicorn worker timeouts and a gateway timeout (APIM `forward-request timeout`). Propagate client disconnects so abandoned queries stop consuming resources (`request.is_disconnected()` in Starlette; `AbortSignal` in Node `fetch`).

| Timeout | Typical value | Purpose |
|---|---|---|
| Per-resolver downstream call | 1-3 s | Fail fast, return partial data |
| Whole operation | 10-30 s | Cap worst case |
| Gateway | slightly above operation timeout | Release connections |
| Subscription idle | minutes, with ping/pong | Free sockets |

## CSRF and CORS

**CORS** is a browser mechanism that controls which origins may *read* responses. **CSRF** abuses ambient credentials (cookies) so a malicious page can make the browser *send* a request.

GraphQL is exposed to CSRF if it:

- accepts `GET` for mutations,
- accepts `application/x-www-form-urlencoded` or `text/plain` POSTs (a "simple request" with no CORS preflight), and
- authenticates by cookie.

Defences:

1. Only accept `application/json` (or `application/graphql-response+json`) for POST. A cross-site form cannot set that, which forces a preflight.
2. Never execute mutations over GET.
3. Use bearer tokens in the `Authorization` header rather than cookies, or add `SameSite=Lax/Strict` plus a custom header.
4. Apollo Server 4 has CSRF prevention on by default: requires a non-simple content type or the `Apollo-Require-Preflight` header.
5. Configure CORS with an explicit allow-list, never `*` with credentials.

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://app.example.com"],
    allow_credentials=False,
    allow_methods=["POST", "OPTIONS"],
    allow_headers=["authorization", "content-type", "apollo-require-preflight"],
    max_age=600,
)
```

```javascript
const server = new ApolloServer({
  typeDefs,
  resolvers,
  csrfPrevention: true,   // default in v4; keep it on
});
```

## Payload and field-level hardening

| Control | Why |
|---|---|
| Max request body (e.g. 100 KB) | Stop giant documents |
| Max tokens | Parser DoS |
| Reject duplicate/unused fragments | Spec validation already helps |
| Input list size caps | `ids: [ID!]!` with 1M items |
| Custom scalars with validation | Reject malformed input early |
| Never expose raw SQL-ish filter inputs | Injection and unbounded scans |
| Parameterized queries only | SQL injection via arguments |
| Hide internal fields | Remove, don't just rename |

```python
@strawberry.field
async def products_by_ids(self, ids: list[strawberry.ID]) -> list[Product]:
    if len(ids) > 100:
        raise GraphQLError("Too many ids", extensions={"code": "BAD_USER_INPUT"})
    return await loader.load_many([int(i) for i in ids])
```

## Performance beyond limits

- **N+1**: DataLoader, covered earlier; this is the biggest win.
- **Select only requested columns**: inspect `info.selected_fields` to project columns.
- **Avoid sequential awaits**: use `asyncio.gather` for independent downstream calls.
- **Connection pooling**: size SQLAlchemy pool relative to concurrency.
- **Response compression**: gzip/brotli at the proxy.
- **Defer expensive fields**: `@defer` or separate query, with nullable fields.
- **Monitor**: per-operation latency, p95, error rate, cost distribution. Alert when cost rejections spike (attack or buggy client).

```python
import asyncio

@strawberry.field
async def dashboard(self) -> Dashboard:
    sales, stock, alerts = await asyncio.gather(
        fetch_sales(), fetch_stock(), fetch_alerts()
    )
    return Dashboard(sales=sales, stock=stock, alerts=alerts)
```

## Common mistakes

- Relying on depth limit only, while a wide query still melts the database.
- Counting HTTP requests for rate limiting while aliases and batching multiply work.
- Enabling CORS `*` with cookie auth.
- Treating introspection off as a replacement for authorization.
- Allowing unbounded `first`, `limit`, or `ids` arguments.
- Returning verbose validation errors that reveal field names.
- No timeouts, so a slow dependency exhausts the worker pool.

## Key points
- A GraphQL endpoint executes client-supplied programs; bound depth, complexity, aliases, document size, pagination, time, and rate.
- Depth limits stop recursion abuse; cost analysis stops wide queries; use both.
- Always cap list arguments (`first`, `ids`) at the resolver or schema level.
- Alias abuse and array batching bypass per-request rate limits; limit aliases, cap batches, and rate limit by cost.
- Persisted queries save bandwidth; trusted (allow-listed) documents also block arbitrary queries for first-party clients.
- Disable introspection and field suggestions in production, but never rely on that for access control.
- Set timeouts at resolver, operation, and gateway levels, and stop work when clients disconnect.
- Prevent CSRF by requiring JSON content types, avoiding GET mutations, and using explicit CORS allow-lists.
- Alert on cost rejections, error codes, and latency percentiles per operation.

## Quiz
Q: Which attack lets a single HTTP request attempt many passwords?
- [ ] Introspection
- [x] Alias abuse (or array batching) of a login mutation
- [ ] Depth limiting
- [ ] Fragment cycles
Why: Aliases repeat the same field many times in one operation, bypassing per-request limits.

Q: What does a depth limit alone fail to stop?
- [ ] Recursive friend-of-friend queries
- [x] A shallow but very wide query that fetches enormous lists
- [ ] Self-referencing types
- [ ] Nesting beyond the limit
Why: Cost depends on breadth as well as depth, so you also need complexity or cost analysis.

Q: How do trusted (persisted) documents improve security over APQ?
- [ ] They compress responses
- [ ] They encrypt variables
- [x] The server only executes pre-registered operations, so attackers cannot send arbitrary queries
- [ ] They remove the need for authentication
Why: APQ lets anyone register a hash; trusted documents come only from your build pipeline.

Q: Which setting protects a cookie-authenticated GraphQL endpoint from CSRF?
- [ ] Allowing `text/plain` bodies
- [ ] Executing mutations over GET
- [x] Requiring `application/json` (forcing a CORS preflight) and enabling CSRF prevention
- [ ] Setting `Access-Control-Allow-Origin: *`
Why: Non-simple content types trigger preflight so cross-site forms cannot submit operations.

Q: Why is rate limiting by HTTP request count weak for GraphQL?
- [ ] HTTP is stateless
- [ ] GraphQL uses UDP
- [ ] Rate limits only work at the database
- [x] One request can contain very expensive or many aliased operations, so cost-based limiting is needed
Why: Request count does not reflect the work an operation performs.

Q: Is disabling introspection sufficient to secure a schema?
- [ ] Yes, attackers cannot guess field names
- [ ] Yes, if depth limits are set
- [x] No, it only reduces discovery; authorization and validation must still protect every field
- [ ] No, because introspection cannot be disabled
Why: It is obscurity; field suggestions, leaked schemas, and client bundles can still reveal names.
