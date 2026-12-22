<!-- part: Foundations -->
# What Is GraphQL

> GraphQL is a typed query language and runtime that lets a client ask one endpoint for exactly the data shape it needs, which the server resolves field by field against a schema.

## The problem GraphQL was built to solve

In 2012 Facebook's mobile apps were thin wrappers around HTML. The native rewrite needed a feed that pulled stories, authors, comments, likes and photos. With a REST design that meant either many round trips (one per resource) or custom "feed" endpoints that over-fetched and had to be re-versioned for every client release. Mobile networks made both options expensive. Engineers built an internal system, first called SuperGraph, where the **client describes the shape of the data** and the server returns exactly that shape. It was open-sourced as GraphQL in 2015, and the spec moved to the GraphQL Foundation (Linux Foundation) in 2018.

Two classic REST pain points motivate it:

- **Over-fetching** - `GET /users/42` returns 40 fields when the screen needs 2.
- **Under-fetching** - the screen needs a user, their last 3 orders and each order's items, which means `GET /users/42`, `GET /users/42/orders?limit=3`, then `GET /orders/{id}/items` three times. That is a waterfall of 5 requests.

GraphQL answers both with a single request:

```graphql
query ProfileScreen {
  user(id: "42") {
    name
    orders(first: 3) {
      id
      total
      items { sku quantity }
    }
  }
}
```

## Timeline and spec

| Year | Event |
|------|-------|
| 2012 | Built inside Facebook for the native News Feed |
| 2015 | Public spec and graphql-js reference implementation |
| 2016 | GitHub announces its public GraphQL API v4 |
| 2018 | GraphQL Foundation created; spec versioned by working draft |
| 2021 | The "October 2021" spec edition (interfaces implementing interfaces, `@specifiedBy`) |
| 2023-2026 | Incremental delivery (`@defer`/`@stream`), GraphQL over HTTP spec stabilised, federation widely adopted |

GraphQL is a **specification**, not a library. There are implementations in every major language: graphql-js and Apollo Server (JavaScript), Strawberry and Ariadne (Python), gqlgen (Go), Hot Chocolate (C#), graphql-java, async-graphql (Rust). This book uses the JavaScript reference semantics for explanation and **Strawberry + FastAPI** for server samples.

## The core idea

**How it flows — the client picks the shape**

```mermaid
flowchart LR
  A["Client<br/>asks for exactly the fields it needs"]:::input --> B["POST /graphql<br/>query + variables"]:::step
  B --> C["GraphQL engine<br/>checks query against schema"]:::logic
  C --> D["Resolvers<br/>fetch only the requested fields"]:::step
  D --> E["Data sources<br/>DB, REST, services"]:::data
  E --> D
  D --> F["JSON response<br/>mirrors the query shape"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
The client sends one query naming its fields, the engine validates it against the schema, resolvers pull data from the sources, and the response has exactly the requested shape.

A GraphQL service has three ingredients:

1. A **schema** written in SDL (Schema Definition Language) that declares every type and the entry points (`Query`, `Mutation`, `Subscription`).
2. **Resolvers**: functions attached to fields that know how to produce a value.
3. A single **endpoint** (usually `POST /graphql`) that accepts an operation document, optional variables, and optional operation name.

### A minimal complete example

Schema (SDL):

```graphql
type Query {
  hello(name: String = "world"): String!
  product(id: ID!): Product
}

type Product {
  id: ID!
  title: String!
  priceCents: Int!
}
```

The same schema with Strawberry and FastAPI:

```python
# app.py
import strawberry
from fastapi import FastAPI
from strawberry.fastapi import GraphQLRouter

PRODUCTS = {
    "1": {"id": "1", "title": "Mechanical Keyboard", "price_cents": 12900},
    "2": {"id": "2", "title": "USB-C Dock", "price_cents": 8900},
}

@strawberry.type
class Product:
    id: strawberry.ID
    title: str
    price_cents: int          # exposed as priceCents (auto camelCase)

@strawberry.type
class Query:
    @strawberry.field
    def hello(self, name: str = "world") -> str:
        return f"Hello, {name}!"

    @strawberry.field
    def product(self, id: strawberry.ID) -> Product | None:
        row = PRODUCTS.get(str(id))
        return Product(**row) if row else None

schema = strawberry.Schema(query=Query)
app = FastAPI()
app.include_router(GraphQLRouter(schema), prefix="/graphql")
```

Run it with `uvicorn app:app --reload`. A request:

```graphql
query GetProduct($id: ID!) {
  hello(name: "TechPulse")
  product(id: $id) {
    title
    priceCents
  }
}
```

Variables:

```json
{ "id": "1" }
```

Response:

```json
{
  "data": {
    "hello": "Hello, TechPulse!",
    "product": {
      "title": "Mechanical Keyboard",
      "priceCents": 12900
    }
  }
}
```

Notice the response **mirrors the query**. Fields not requested (`id`) are not returned and, importantly, not even computed.

## GraphQL vs REST vs gRPC

| Aspect | REST | GraphQL | gRPC |
|--------|------|---------|------|
| Transport | HTTP/1.1 or 2, many URLs | HTTP, usually one URL | HTTP/2 only |
| Payload | JSON (usually) | JSON | Protobuf binary |
| Contract | OpenAPI (optional) | Mandatory typed schema, introspectable | `.proto` files, mandatory |
| Shape of response | Fixed by server | Chosen by client | Fixed by message type |
| Caching | Native HTTP caching (URL + ETag) | Hard at HTTP level; needs persisted queries or client cache | Not HTTP-cacheable |
| Versioning | `/v1`, `/v2` | Evolve schema, deprecate fields | Field numbers, backward-compatible additions |
| Streaming | SSE / WebSocket add-ons | Subscriptions, `@defer`, `@stream` | Native bidirectional streaming |
| Browser support | Native | Native | Needs gRPC-Web proxy |
| Best for | Public resource APIs, simple CRUD | Many client types, nested data, product UIs | Service-to-service, low latency |
| Typical pitfall | N+1 HTTP calls, endpoint explosion | N+1 DB queries, expensive queries | Poor debuggability, browser friction |

These are not exclusive. A common architecture exposes **GraphQL to front ends** (a "backend for frontend") while internal services talk gRPC or REST behind it.

```mermaid
flowchart LR
    W["Web app"] --> G["GraphQL gateway"]
    M["Mobile app"] --> G
    G -->|"gRPC"| U["Users service"]
    G -->|"gRPC"| O["Orders service"]
    G -->|"REST"| P["Payments service"]
    U --> D1[("Users DB")]
    O --> D2[("Orders DB")]
```

## Single endpoint, many operations

REST encodes intent in the URL and verb. GraphQL moves intent into the **document**. Every request goes to `/graphql`; the operation type (`query`, `mutation`, `subscription`) and selected fields decide what happens. Consequences:

- Routing, rate limiting and logging by URL path are no longer informative. You log the **operation name** instead (which is why naming operations matters, see chapter 3).
- HTTP status codes carry less meaning: a GraphQL response with errors is often still `200 OK` (see below).
- One endpoint is easy to put behind a CDN or API gateway but you must teach those layers about GraphQL (persisted queries, depth limits).

## Request lifecycle: parse, validate, execute

Every GraphQL request passes through three phases, each of which can fail independently.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as HTTP server
    participant P as Parser
    participant V as Validator
    participant E as Executor
    participant R as Resolvers
    C->>S: POST /graphql (query, variables)
    S->>P: document string
    P-->>S: AST or syntax error
    S->>V: AST + schema
    V-->>S: rules passed or list of errors
    S->>E: AST, variables, context
    E->>R: call resolvers per field
    R-->>E: values or exceptions
    E-->>S: data and errors
    S-->>C: JSON response
```

### 1. Parsing

The text is turned into an **AST** (abstract syntax tree) by a lexer/parser following the spec grammar. A missing brace fails here:

```graphql
query { user(id: "1") { name }
```

Response (note: no `data` key at all):

```json
{
  "errors": [
    {
      "message": "Syntax Error: Expected Name, found <EOF>.",
      "locations": [{ "line": 1, "column": 32 }]
    }
  ]
}
```

### 2. Validation

The AST is checked against the schema using the spec's validation rules, **before any resolver runs**. Examples: fields must exist, required arguments must be provided, fragments must be used, variable types must match argument types, no fragment cycles, leaf fields cannot have sub-selections.

```graphql
query {
  product(id: "1") {
    title
    color
  }
}
```

```json
{
  "errors": [
    {
      "message": "Cannot query field 'color' on type 'Product'.",
      "locations": [{ "line": 4, "column": 5 }],
      "extensions": { "code": "GRAPHQL_VALIDATION_FAILED" }
    }
  ]
}
```

Because validation is static, a client library or IDE can reject bad queries at build time using the schema. That is a major benefit over loosely typed JSON APIs.

### 3. Execution

The executor walks the selection set, calling a resolver for each field, and builds the result shape. Errors raised in resolvers do not abort the whole request; the failing field becomes `null` (subject to nullability rules, chapter 6) and an entry is added to `errors`:

```json
{
  "data": { "product": null },
  "errors": [
    {
      "message": "Product service timed out",
      "path": ["product"],
      "locations": [{ "line": 2, "column": 3 }]
    }
  ]
}
```

This is called **partial success**: `data` and `errors` may both be present.

## HTTP transport

The community **GraphQL over HTTP** specification describes how to carry operations over HTTP.

### POST with a JSON body (the default)

```bash
curl -X POST http://localhost:8000/graphql \
  -H "Content-Type: application/json" \
  -H "Accept: application/graphql-response+json, application/json" \
  -d '{
    "query": "query GetProduct($id: ID!) { product(id: $id) { title priceCents } }",
    "variables": { "id": "2" },
    "operationName": "GetProduct"
  }'
```

Body fields:

| Key | Type | Required | Meaning |
|-----|------|----------|---------|
| `query` | string | yes (unless persisted query) | The GraphQL document |
| `variables` | object | no | Values for `$variables` |
| `operationName` | string | when document has several operations | Which one to run |
| `extensions` | object | no | Protocol extras, such as persisted query hash |

Response:

```json
{
  "data": { "product": { "title": "USB-C Dock", "priceCents": 8900 } }
}
```

### GET for queries

Queries (never mutations) can be sent as URL parameters, which allows CDN caching and browser address-bar testing:

```bash
curl -G http://localhost:8000/graphql \
  --data-urlencode 'query={ product(id: "1") { title } }'
```

Mutations over GET must be rejected (they would be unsafe and cacheable). Strawberry returns `405 Method Not Allowed` for them.

### Status codes

| Situation | Legacy `application/json` | `application/graphql-response+json` |
|-----------|---------------------------|-------------------------------------|
| Success | 200 | 200 |
| Partial success (data + errors) | 200 | 200 |
| Syntax or validation error | 200 (many servers return 400) | 400 |
| Malformed JSON body | 400 | 400 |
| Auth failure | 401/403 (middleware) | 401/403 |
| Execution error with `data: null` | 200 | 200 |

Do not treat "HTTP 200" as "success" in monitoring. Inspect the `errors` array.

### Persisted queries

**How it flows — persisted queries**

```mermaid
flowchart LR
  A["Client<br/>sends only sha256 hash"]:::input --> B{"Server knows<br/>the hash?"}:::logic
  B -->|yes| C["Look up stored query<br/>text from the registry"]:::data
  B -->|no| D["PersistedQueryNotFound<br/>error returned"]:::warn
  D --> E["Client retries<br/>hash plus full query text"]:::step
  E --> F["Server stores<br/>hash to query mapping"]:::data
  C --> G["Execute query<br/>parse, validate, run"]:::step
  F --> G
  G --> H["Response<br/>small request, cacheable via GET"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The client first tries the hash alone. On a miss it resends the full text once, the server remembers it, and later requests are just a hash.

To cut bandwidth and block arbitrary queries in production, clients send a hash instead of the text:

```json
{
  "extensions": {
    "persistedQuery": { "version": 1, "sha256Hash": "ecf4edb46db40b5132295c0291d62fb65d6759a9eedfa4d5d612dd5ec54a6b38" }
  },
  "variables": { "id": "1" }
}
```

An allow-list of persisted queries is one of the strongest security controls for first-party clients.

## Three operation types

| Operation | Purpose | Execution |
|-----------|---------|-----------|
| `query` | Read data | Root fields may run in parallel |
| `mutation` | Change data | Root fields run serially, in order |
| `subscription` | Stream events | Long-lived; each event re-runs the selection |

```graphql
mutation {
  addToCart(productId: "1", quantity: 2) { id itemCount }
}
```

## Introspection and tooling

Because the schema is queryable, tools generate documentation (GraphiQL, Apollo Sandbox), typed clients (GraphQL Code Generator), mock servers and linters. Strawberry serves GraphiQL at `/graphql` when you open it in a browser. Chapter 3 covers introspection in depth.

## When not to use GraphQL

GraphQL is not free. Choose something else when:

- **Simple CRUD for one client**: REST with OpenAPI is less machinery.
- **HTTP caching is central**: public, highly cacheable resources (CDN-served catalog JSON) fit REST better.
- **File-heavy transfer**: downloads/uploads of large binaries belong on plain HTTP or signed object-storage URLs.
- **Service-to-service, latency-critical**: gRPC's binary format and codegen win.
- **Team lacks capacity for the operational concerns**: query cost limiting, N+1 prevention (chapter 7), schema governance.
- **Public API for unknown clients**: you must defend against arbitrarily expensive queries; REST's fixed endpoints are easier to cost.

And remember the common mistakes when you do adopt it:

- Mirroring database tables 1:1 in the schema instead of designing for client use cases.
- Ignoring N+1 problems because "the resolver is simple".
- Returning HTTP 200 and never alerting on `errors`.
- Leaving introspection and unlimited depth open on a public endpoint.

## Key points

- GraphQL is a spec for a typed query language plus an execution model; implementations exist in every language.
- Clients choose the response shape, fixing REST's over-fetching and under-fetching waterfalls.
- A strongly typed schema is the contract; it is introspectable and powers tooling.
- A request is parsed to an AST, validated statically against the schema, then executed resolver by resolver.
- Syntax and validation errors return no `data`; execution errors give partial success with `data` and `errors`.
- Over HTTP, use POST with `query`, `variables`, `operationName`; GET is only for queries.
- HTTP 200 does not mean no errors; monitor the `errors` array and log operation names.
- GraphQL complements rather than replaces REST and gRPC; it fits BFF and multi-client product UIs best.
- Skip it for simple CRUD, heavy HTTP caching needs, or binary transfer.

## Quiz
Q: What does a GraphQL server do before running any resolver?
- [ ] It opens a database transaction
- [x] It parses the document and validates it against the schema
- [ ] It converts the query to SQL
- [ ] It checks the HTTP cache
Why: Parsing and static validation happen first, so invalid operations never reach resolvers.

Q: Which problem does under-fetching describe?
- [ ] A response containing unused fields
- [ ] A query that is rejected by validation
- [x] A client needing several requests to assemble one screen's data
- [ ] A server returning fewer rows than requested
Why: Under-fetching means one endpoint does not provide enough, forcing extra round trips.

Q: A request returns HTTP 200 with `"data": {"product": null}` and one entry in `errors`. What happened?
- [ ] A syntax error
- [ ] A validation failure
- [x] A resolver failed during execution, giving partial success
- [ ] The endpoint does not exist
Why: Execution errors null the failed field and are reported in `errors` while the status stays 200.

Q: Which HTTP method may a compliant server accept for a mutation?
- [ ] GET only
- [x] POST
- [ ] GET or HEAD
- [ ] DELETE
Why: Mutations change state and must not be sent over GET.

Q: Which is the best reason to prefer gRPC over GraphQL?
- [ ] Clients need to choose response fields
- [ ] Browser-native support
- [x] Low-latency service-to-service calls with binary contracts
- [ ] Easier HTTP CDN caching
Why: gRPC's Protobuf over HTTP/2 suits internal, latency-sensitive calls.

Q: Why should you give every operation a name in production?
- [ ] The parser requires it
- [ ] It makes the query faster
- [x] Because all traffic uses one URL, the name is the best handle for logging and metrics
- [ ] It enables HTTP caching
Why: With a single endpoint, operation names replace URL paths in observability.
