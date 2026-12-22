<!-- part: APIs and Data -->
# API Design
> Choosing between REST, GraphQL and gRPC, and shaping gateways, backends for frontends and versioning, determines how safely a system can evolve.

## APIs as long-lived contracts
An API is a contract with consumers you may not control. Once published, changing it is expensive, so API design is one of the hardest-to-reverse architectural decisions. Good APIs are consistent, discoverable, hard to misuse, and evolvable. Design the contract first (OpenAPI, protobuf or GraphQL schema), review it, mock it and generate clients, before writing the implementation.

```mermaid
flowchart TD
    A["Who is the consumer?"] --> B{"Public or third party?"}
    B -- "Yes" --> R["REST + OpenAPI"]
    B -- "No" --> C{"Internal service to service, low latency?"}
    C -- "Yes" --> G["gRPC"]
    C -- "No" --> D{"Many client types with varied data needs?"}
    D -- "Yes" --> Q["GraphQL or BFF"]
    D -- "No" --> R
```

## REST
**REST** (Roy Fielding's architectural style) models the system as **resources** identified by URLs and manipulated through a uniform interface (HTTP methods), with stateless requests.

Core conventions:
- **Nouns for resources, plural:** `/orders`, `/orders/42/lines`. Verbs come from HTTP methods.
- **Methods:** GET reads (safe, idempotent), POST creates or triggers actions, PUT replaces (idempotent), PATCH partially updates, DELETE removes (idempotent).
- **Status codes:** 200 OK, 201 Created (with `Location`), 202 Accepted (async work), 204 No Content, 400 invalid input, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict, 422 validation, 429 too many requests, 5xx server faults.
- **Errors:** a consistent format, ideally RFC 9457 Problem Details (`application/problem+json`).
- **Pagination:** cursor-based for large or changing sets (stable and efficient), offset-based for simplicity. Include links or a next cursor.
- **Filtering, sorting and field selection** via query parameters.
- **Idempotency keys** on POST for safe retries (Chapter 16).
- **Concurrency control:** `ETag` with `If-Match` for optimistic concurrency.
- **Long-running operations:** return 202 with a status resource URL to poll, or a webhook callback.
- **HATEOAS** (hypermedia links) is part of the REST ideal but rarely implemented fully; most "REST" APIs are better described as HTTP/JSON APIs.

```csharp
app.MapPost("/orders", async (CreateOrder cmd, IOrderService svc) =>
{
    var id = await svc.CreateAsync(cmd);
    return Results.Created($"/orders/{id}", new { id });
});
app.MapGet("/orders/{id:guid}", async (Guid id, IOrderQueries q) =>
    await q.FindAsync(id) is { } o ? Results.Ok(o) : Results.NotFound());
```

**How it flows — an idempotent POST with Problem Details errors**

```mermaid
flowchart LR
  CL["Client<br/>POST /v1/payments<br/>Idempotency-Key: k1"]:::input --> GW["Gateway<br/>auth, rate limit"]:::step
  GW --> CK{"Key k1 seen?"}:::logic
  CK -->|no| CH["Charge card<br/>store key, fingerprint, result"]:::step
  CH --> C201["201 Created<br/>Location header"]:::output
  CK -->|yes, same body| RP["Replay stored result<br/>Idempotent-Replayed: true"]:::output
  CK -->|yes, different body| E422["422 problem+json<br/>key reuse"]:::warn
  CH -->|rule violated| E2["422 problem+json<br/>type, title, detail, traceId"]:::warn
  CL -.->|timeout, retries same key| CK
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The server remembers each key with a fingerprint of the body. A retry after a timeout gets the first result back instead of a second charge, and errors use one consistent problem format.

**Strengths:** simple, ubiquitous, cacheable, tool-rich, human-friendly. **Weaknesses:** over-fetching and under-fetching (several round trips for a screen), versioning discipline, no built-in streaming or strong typing without OpenAPI.

## GraphQL
**GraphQL** exposes a typed schema with one endpoint. Clients send queries that state exactly which fields they want, and receive just that shape.

```graphql
query {
  order(id: "42") {
    status
    customer { name }
    lines { product { name } quantity }
  }
}
```

**Strengths:** no over- or under-fetching; one round trip for complex views; strongly typed, self-documenting schema; good for diverse clients (web, mobile). **Challenges:** caching is harder (mostly POST, so HTTP caches do not apply; use persisted queries and client caches); the **N+1 query problem** in resolvers (fix with DataLoader batching); query cost and depth must be limited to prevent abusive queries; authorisation per field; error semantics (200 with an errors array); operational monitoring is less straightforward. **Federation** (Apollo Federation, or schema stitching) composes a unified graph from several services. Use it when frontends have varied, evolving data needs; skip it for simple CRUD or machine-to-machine APIs.

**How it flows — a GraphQL query with and without batching**

```mermaid
flowchart LR
  Q["Client query<br/>50 orders with customer name"]:::input --> EX["GraphQL server<br/>validate, depth and cost limits"]:::logic
  EX --> RO["Resolve orders<br/>1 query returns 50 rows"]:::step
  RO --> RC["Resolve customer<br/>once per order"]:::step
  RC -->|no DataLoader| N1["N+1 problem<br/>1 + 50 queries"]:::warn
  RC -->|DataLoader| B["Batch ids in one tick<br/>WHERE id = ANY(ids)"]:::logic
  B --> D[("Database<br/>2 queries total")]:::data
  N1 --> D
  D --> SH["Exact shape returned<br/>only requested fields"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each order's customer field is resolved separately. Without batching that means one query per order, while a DataLoader collects the ids and fetches all customers at once.

## gRPC
**gRPC** uses HTTP/2 and Protocol Buffers, a compact binary format with schemas defined in `.proto` files and generated clients and servers in many languages.

```proto
service Inventory {
  rpc GetStock (StockRequest) returns (StockReply);
  rpc WatchStock (StockRequest) returns (stream StockReply);
}
message StockRequest { string sku = 1; }
message StockReply   { string sku = 1; int32 quantity = 2; }
```

**Strengths:** high performance, small payloads, strict contracts, streaming (server, client and bidirectional), deadlines and cancellation built in, code generation. **Weaknesses:** not human-readable, limited browser support (gRPC-Web with a proxy needed), harder to debug with plain tools, needs HTTP/2 support in infrastructure. Best for internal service-to-service calls, low-latency or streaming scenarios. Evolve contracts by adding fields with new numbers and never reusing numbers.

| Aspect | REST | GraphQL | gRPC |
|---|---|---|---|
| Format | JSON over HTTP | JSON over HTTP, query language | Protobuf over HTTP/2 |
| Contract | OpenAPI (optional) | Schema (required) | Proto (required) |
| Caching | Excellent (HTTP) | Harder | Custom |
| Streaming | Limited (SSE, WebSockets) | Subscriptions | Native |
| Best for | Public APIs | Varied client needs | Internal, high performance |

Other choices: **webhooks** for server-to-client notification, **WebSockets or Server-Sent Events** for push, **AsyncAPI** to describe message-based interfaces.

## API gateway
An **API gateway** is a single entry point in front of services, handling cross-cutting concerns: routing, authentication and token validation, rate limiting and quotas, TLS termination, caching, request and response transformation, protocol translation, monitoring and a developer portal. Examples: Azure API Management, AWS API Gateway, Kong, YARP (a .NET reverse proxy), Envoy-based gateways.

```mermaid
flowchart LR
    C["Clients"] --> G["API gateway"]
    G --> A["Orders service"]
    G --> B["Catalog service"]
    G --> D["Billing service"]
    G -. "auth, rate limit, logging" .-> G
```

**How it flows — a request through the gateway**

```mermaid
flowchart LR
  C["Client<br/>Bearer token, /v1/orders"]:::input --> TLS["TLS termination<br/>and routing"]:::step
  TLS --> AU{"JWT valid and<br/>scope orders.read?"}:::logic
  AU -->|no| E401["401 or 403<br/>problem body"]:::warn
  AU -->|yes| RL{"Under quota?<br/>600 calls per minute"}:::logic
  RL -->|no| E429["429 Too Many Requests<br/>Retry-After header"]:::warn
  RL -->|yes| CA{"Cached response?"}:::logic
  CA -->|yes| RESP["Response to client<br/>logged with correlation id"]:::output
  CA -->|no| SV["Orders service<br/>timeout shorter than client's"]:::data
  SV --> RESP
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The gateway applies cross-cutting policies in order, rejecting bad or excessive requests before they reach a service. Only valid, uncached requests are forwarded to the backend.

**Benefits:** clients know one address; cross-cutting policies live in one place; services stay simpler; versions and routes can change behind it. **Risks:** a single point of failure and bottleneck (run it highly available); gravity toward business logic in the gateway (keep it thin); another component to operate; coupling teams to a shared gateway pipeline. Distinguish a gateway (north-south traffic, external clients) from a **service mesh** (east-west service-to-service traffic: mTLS, retries, telemetry).

## Backend for Frontend (BFF)
**Intent:** create a dedicated backend per client experience (web, mobile, partner) that aggregates and shapes data for that client.

A mobile app wants small, battery-friendly payloads; a web dashboard wants rich aggregated data. One general API serves both poorly. Each BFF is owned by the frontend team, calls downstream services and composes results.

```mermaid
flowchart LR
    W["Web app"] --> BW["Web BFF"]
    M["Mobile app"] --> BM["Mobile BFF"]
    BW --> S1["Orders"]
    BW --> S2["Catalog"]
    BM --> S1
    BM --> S3["Notifications"]
```

**Trade-offs:** duplication across BFFs; more services; the risk of leaking business logic into them. GraphQL is sometimes used as a single flexible BFF alternative.

## Versioning and evolution
Prefer **backward-compatible evolution** to version bumps: add optional fields and new endpoints, never remove or change meaning, and have consumers be tolerant readers (ignore unknown fields). Postel's law applies.

When breaking changes are unavoidable:
- **URL versioning:** `/v2/orders`. Simple, visible, cache-friendly; the most common.
- **Header or media-type versioning:** `Accept: application/vnd.shop.v2+json`. Cleaner URLs but less discoverable.
- **Query parameter:** `?api-version=2026-01-01`. Azure services use date-based versions.
- **GraphQL:** evolve the schema and deprecate fields (`@deprecated`) rather than versioning.
- **gRPC:** use package versions (`inventory.v2`) and additive proto changes.

Practices: publish a **deprecation policy** with `Deprecation` and `Sunset` headers, support at least two versions concurrently, measure usage per version before retirement, and use **consumer-driven contract tests** (Pact) to detect breaks. Keep OpenAPI in source control and run breaking-change detection in CI.

**Real-world example.** A retailer exposes a public REST API through API Management (keys, quotas, versioned at `/v1`). Its mobile and web apps use separate BFFs. Internal services communicate with gRPC for low latency, and the analytics team consumes a GraphQL endpoint to compose data without new backend work.

## Going deeper

### Problem Details, idempotency and ETags in one FastAPI service
The chapter lists these conventions; here they are implemented together so you can see how they interact.

```python
import hashlib, json
from fastapi import FastAPI, Header, Request, Response, HTTPException
from fastapi.responses import JSONResponse

app = FastAPI()

def problem(status: int, title: str, detail: str, type_: str = "about:blank", **ext):
    return JSONResponse(status_code=status, media_type="application/problem+json",
        content={"type": type_, "title": title, "status": status, "detail": detail, **ext})

@app.exception_handler(DomainError)
async def domain_error(request: Request, exc: DomainError):
    return problem(422, "Business rule violated", str(exc),
                   type_="https://api.shop.example/errors/rule", traceId=current_trace_id())

@app.post("/v1/payments", status_code=201)
async def create_payment(body: PaymentIn, response: Response,
                         idempotency_key: str = Header(..., alias="Idempotency-Key")):
    fingerprint = hashlib.sha256(body.model_dump_json().encode()).hexdigest()
    stored = await store.get(idempotency_key)
    if stored:
        if stored["fingerprint"] != fingerprint:
            return problem(422, "Idempotency key reuse", "Key was used with a different body")
        response.headers["Idempotent-Replayed"] = "true"
        return stored["body"]                               # same result, no second charge
    payment = await payments.charge(body)
    await store.put(idempotency_key, {"fingerprint": fingerprint, "body": payment}, ttl=86400)
    response.headers["Location"] = f"/v1/payments/{payment['id']}"
    return payment

@app.put("/v1/orders/{oid}")
async def replace_order(oid: str, body: OrderIn, if_match: str = Header(...)):
    current = await orders.get(oid)
    if etag(current) != if_match:
        return problem(412, "Precondition failed", "Order changed since you read it")
    updated = await orders.replace(oid, body)
    return JSONResponse(updated, headers={"ETag": etag(updated)})
```

A real implementation must make "check then store" atomic (a unique insert of the key in the same transaction, or Redis `SET key value NX`), otherwise two concurrent retries both charge. Store in-flight keys as `processing` and return 409 to the second caller.

The C# equivalent uses built-in `ProblemDetails` and `Asp.Versioning`:

```csharp
builder.Services.AddProblemDetails();
builder.Services.AddApiVersioning(o =>
{
    o.DefaultApiVersion = new ApiVersion(1, 0);
    o.AssumeDefaultVersionWhenUnspecified = true;
    o.ReportApiVersions = true;                       // api-supported-versions header
    o.ApiVersionReader = new UrlSegmentApiVersionReader();
}).AddApiExplorer(o => o.GroupNameFormat = "'v'VVV");

var v1 = app.NewVersionedApi().MapGroup("/v{version:apiVersion}/orders").HasApiVersion(1.0);
v1.MapGet("/", async ([FromQuery] string? cursor, [FromQuery] int limit, IOrderQueries q) =>
{
    var page = await q.PageAsync(cursor, Math.Clamp(limit, 1, 100));
    return Results.Ok(new { items = page.Items, next = page.NextCursor });
});
```

### Keyset (cursor) pagination
Offset pagination (`OFFSET 100000`) scans and discards rows, and skips or repeats items when data changes. Keyset pagination is stable and constant-cost.

```sql
-- index: (created_at DESC, id DESC)
SELECT id, created_at, total
FROM orders
WHERE (created_at, id) < (:last_created_at, :last_id)
ORDER BY created_at DESC, id DESC
LIMIT 50;
```

The cursor is the opaque base64 of `(created_at, id)`; the `id` tiebreaker prevents skipped rows when timestamps collide. The trade-off is no random page jumps.

### GraphQL N+1, fixed with batching
```python
import strawberry
from strawberry.dataloader import DataLoader

async def load_customers(ids: list[int]) -> list["Customer"]:
    rows = await db.fetch("SELECT * FROM customers WHERE id = ANY($1)", ids)   # one query
    by_id = {r["id"]: Customer(**r) for r in rows}
    return [by_id.get(i) for i in ids]                                          # same order as ids

@strawberry.type
class Order:
    customer_id: strawberry.Private[int]
    @strawberry.field
    async def customer(self, info) -> "Customer":
        return await info.context["customer_loader"].load(self.customer_id)
```

Without the loader, a query for 50 orders runs 1 + 50 customer queries; with it, 2. Also limit depth (for example 8), cost (assign points per field) and use persisted queries in production so only known operations run.

### Gateway policies on Azure API Management
```xml
<policies>
  <inbound>
    <base />
    <validate-jwt header-name="Authorization" failed-validation-httpcode="401">
      <openid-config url="https://login.microsoftonline.com/{tenant}/v2.0/.well-known/openid-configuration" />
      <required-claims><claim name="scp" match="any"><value>orders.read</value></claim></required-claims>
    </validate-jwt>
    <rate-limit-by-key calls="600" renewal-period="60" counter-key="@(context.Request.Headers.GetValueOrDefault("Authorization","").AsJwt()?.Subject)" />
    <set-header name="x-correlation-id" exists-action="skip"><value>@(Guid.NewGuid().ToString())</value></set-header>
  </inbound>
  <outbound>
    <set-header name="Sunset" exists-action="override"><value>Wed, 30 Jun 2027 00:00:00 GMT</value></set-header>
  </outbound>
</policies>
```

```bash
az apim api import --resource-group rg-api --service-name apim-techpulse \
  --path orders --api-id orders-v1 --api-version v1 --api-version-set-id orders-vs \
  --specification-format OpenApiJson --specification-path ./openapi.v1.json
```

Keep policies in source control and deploy with Bicep or the APIM DevOps resource kit; hand-editing in the portal causes drift.

### Detecting breaking changes in CI
```yaml
- name: OpenAPI breaking changes
  run: |
    docker run --rm -v ${{ github.workspace }}:/w tufin/oasdiff breaking \
      /w/main/openapi.json /w/pr/openapi.json --fail-on ERR
```
Typical breaking changes the tool catches: removing a field or endpoint, making an optional request field required, narrowing an enum in a response, changing a type. Adding an optional request field or a new endpoint is safe. Combine this with consumer-driven Pact tests for consumers you cannot enumerate from the spec.

### gRPC specifics worth knowing
```csharp
var channel = GrpcChannel.ForAddress("https://inventory", new GrpcChannelOptions
{
    ServiceConfig = new ServiceConfig { MethodConfigs = { new MethodConfig
    {
        Names = { MethodName.Default },
        RetryPolicy = new RetryPolicy { MaxAttempts = 3, InitialBackoff = TimeSpan.FromMilliseconds(100),
            MaxBackoff = TimeSpan.FromSeconds(1), BackoffMultiplier = 2,
            RetryableStatusCodes = { StatusCode.Unavailable } } } } }
});
var reply = await client.GetStockAsync(req, deadline: DateTime.UtcNow.AddMilliseconds(300));
```
Always pass a deadline; it propagates to downstream calls. Long-lived HTTP/2 connections defeat L4 load balancers (all calls pile on one backend), so use client-side balancing, a mesh, or an L7 proxy.

### Choosing and failure modes
| Situation | Pick | Reason |
|---|---|---|
| Public developer API | REST + OpenAPI, URL or date versioning | Tooling, HTTP caching, simplicity |
| Mobile app with 5 screens, flaky network | BFF or GraphQL | Fewer round trips, smaller payloads |
| Internal hot path, polyglot | gRPC | Contract, speed, deadlines |
| Event notification to customers | Webhooks with HMAC signature and retries | Push without polling |
| Long job (video render) | 202 + status resource, or webhook | Avoid held connections |

Failure scenarios:
1. **Client times out and retries POST /payments.** Idempotency key returns the first result; without it, double charge.
2. **Two editors save the same resource.** ETag mismatch returns 412; the second client refetches and merges.
3. **A gateway deploy introduces a 30 s hang.** Gateway timeouts must be shorter than the client's; fail with 504 and a problem body rather than hanging.
4. **Field removed "because nobody uses it".** Usage telemetry per version and field, then deprecate with `Sunset` for at least 6 to 12 months.

### Numbers and rules of thumb
- Protobuf payloads are typically 3 to 10 times smaller than JSON, and gRPC calls 2 to 5 times faster for small messages, which matters only at high volume.
- Page size default 25 to 50, max 100; cap everything.
- Idempotency keys retained 24 hours typically; Stripe-style APIs keep them for a day.
- Support at least two major versions, announce retirement 6 to 12 months ahead for public APIs.
- A gateway adds roughly 1 to 10 ms; a BFF hop similar. Count hops in the latency budget.

### Senior-interview angles
- "PUT or PATCH?" PUT replaces and is idempotent; PATCH is partial, and JSON Merge Patch is idempotent while JSON Patch operations (like append) may not be.
- "Is POST idempotent?" Not by definition; make it so with idempotency keys.
- "REST versus RPC for commands?" Model actions as sub-resources (`POST /orders/42/cancellations`) or accept action endpoints; consistency matters more than purity.
- "Why not expose the database tables as the API?" Couples consumers to storage and makes every refactor a breaking change.

## Key points
- Treat APIs as long-lived contracts; design them contract first.
- REST fits public APIs: resources, correct methods and status codes, consistent errors and pagination.
- GraphQL solves over- and under-fetching for varied clients but needs cost limits, batching and different caching.
- gRPC offers fast, typed, streaming service-to-service communication.
- An API gateway centralises cross-cutting policies; keep it thin and highly available.
- A BFF tailors an API to each client experience and is owned by that client's team.
- Prefer additive, backward-compatible evolution; when breaking, version and deprecate deliberately.

## Quiz
Q: Which HTTP method is idempotent and replaces a resource entirely?
- [ ] POST
- [x] PUT
- [ ] PATCH

Why: Repeating a PUT with the same body leaves the resource in the same state.

Q: What is the N+1 problem in GraphQL?
- [ ] Too many schema types
- [x] Resolvers issuing one extra data query per item, fixed by batching such as DataLoader
- [ ] Too many versions of an API

Why: Nested fields can trigger a query per parent item unless requests are batched.

Q: Which technology is best suited to low-latency internal service-to-service calls with streaming?
- [ ] REST with XML
- [ ] GraphQL
- [x] gRPC

Why: gRPC uses HTTP/2 and compact Protocol Buffers with native streaming.

Q: What is the purpose of a Backend for Frontend?
- [ ] To replace the database
- [x] To provide a backend shaped to the needs of one client experience
- [ ] To encrypt all client traffic

Why: Each client gets an API tailored to it instead of one generic compromise.

Q: Why is keyset (cursor) pagination preferred over offset pagination for large, changing lists?
- [ ] It allows jumping to any page number
- [x] It has constant cost and does not skip or repeat items when rows are inserted
- [ ] It removes the need for an index

Why: Offset scans and discards rows and shifts as data changes, while a cursor seeks directly to the last seen key.

Q: A client retries POST /payments after a timeout. What prevents a double charge?
- [ ] Using PUT instead of POST in the client library
- [x] An Idempotency-Key that makes the server return the stored result of the first request
- [ ] Increasing the gateway timeout

Why: The key lets the server recognise the repeat and replay the original response instead of charging again.
