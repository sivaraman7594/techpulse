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
