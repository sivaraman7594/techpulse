<!-- part: Architecture & ecosystem -->
# GraphQL on Azure

> Front a GraphQL backend with Azure API Management, generate an API from SQL or Cosmos DB with Data API builder, host on App Service or Container Apps, observe with OpenTelemetry, and finish with an interview cheat sheet.

## Azure options at a glance

| Need | Azure service | Notes |
|---|---|---|
| Publish, secure, and throttle an existing GraphQL server | API Management (APIM) pass-through GraphQL API | Validates queries, applies policies |
| Expose REST/SOAP/other backends as a GraphQL API | APIM synthetic GraphQL API | You supply SDL and resolver policies |
| Zero-code GraphQL over a database | Data API builder (DAB) | SQL Server, Azure SQL, PostgreSQL, MySQL, Cosmos DB NoSQL |
| Run your own server (Strawberry, Apollo, Hot Chocolate) | App Service or Container Apps | Containers, autoscale, managed identity |
| Identity | Microsoft Entra ID | JWT validation at APIM and server |
| Telemetry | Application Insights / Azure Monitor with OpenTelemetry | Traces, metrics, logs |
| Secrets and keys | Key Vault with managed identity | No secrets in config |

## Reference architecture

```mermaid
flowchart LR
    SPA["SPA (MSAL)"] -->|"Bearer JWT"| FD["Front Door + WAF"]
    FD --> APIM["API Management"]
    APIM -->|"pass-through"| CA["Container Apps: Strawberry server"]
    APIM -->|"synthetic resolvers"| LEG["Legacy REST service"]
    APIM --> DAB["Container Apps: Data API builder"]
    CA --> SQL["Azure SQL"]
    CA --> REDIS["Azure Cache for Redis"]
    DAB --> COS["Cosmos DB"]
    CA -.->|"OTLP"| AI["Application Insights"]
    APIM -.-> AI
    CA --> KV["Key Vault (managed identity)"]
```

Flow: the SPA signs users in with Entra ID (MSAL), calls Front Door (WAF, TLS, global edge), which forwards to APIM. APIM validates the JWT, applies rate limits and GraphQL validation, and routes to the backend. Backends authenticate to data stores with managed identity.

## APIM pass-through GraphQL API

**How it flows — request through API Management**

```mermaid
flowchart LR
  A["Client<br/>POST with subscription key or JWT"]:::input --> B["APIM gateway<br/>GraphQL API"]:::step
  B --> C["Inbound policies<br/>validate-jwt, rate-limit, validate-graphql-request"]:::logic
  C --> D{"Policies pass?"}:::logic
  D -->|no| E["401 / 429 / 400<br/>rejected at the edge"]:::warn
  D -->|yes| F["Forward to backend<br/>Container Apps or App Service"]:::step
  F --> G["GraphQL server<br/>executes query"]:::data
  G --> H["Outbound policies<br/>mask headers, log"]:::logic
  H --> I["Response to client"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
APIM enforces identity, limits and query validation before any traffic reaches your server.

A pass-through API proxies an existing GraphQL endpoint. APIM imports the schema, enables the GraphQL test console, and supports **GraphQL-specific policies**.

### Create it with Bicep

```bicep
param apimName string
param backendUrl string = 'https://gql-app.contoso-env.westeurope.azurecontainerapps.io/graphql'

resource apim 'Microsoft.ApiManagement/service@2023-09-01-preview' existing = {
  name: apimName
}

resource gqlApi 'Microsoft.ApiManagement/service/apis@2023-09-01-preview' = {
  parent: apim
  name: 'bookstore-graphql'
  properties: {
    displayName: 'Bookstore GraphQL'
    path: 'graphql'
    type: 'graphql'
    protocols: [ 'https', 'wss' ]
    serviceUrl: backendUrl
    subscriptionRequired: true
    apiType: 'graphql'
  }
}

resource schema 'Microsoft.ApiManagement/service/apis/schemas@2023-09-01-preview' = {
  parent: gqlApi
  name: 'graphql'
  properties: {
    contentType: 'application/vnd.ms-azure-apim.graphql.schema'
    document: {
      value: loadTextContent('schema.graphql')
    }
  }
}
```

### Inbound policy: auth, validation, rate limit

```xml
<policies>
  <inbound>
    <base />
    <validate-jwt header-name="Authorization" failed-validation-httpcode="401"
                  failed-validation-error-message="Unauthorized">
      <openid-config url="https://login.microsoftonline.com/{tenant}/v2.0/.well-known/openid-configuration" />
      <audiences>
        <audience>api://bookstore-api</audience>
      </audiences>
      <required-claims>
        <claim name="scp" match="any" separator=" ">
          <value>books.read</value>
        </claim>
      </required-claims>
    </validate-jwt>

    <validate-graphql-request error-variable-name="gqlErrors"
                              max-size="102400" max-depth="8">
      <authorize>
        <rule path="/" action="allow" />
        <rule path="/Mutation/deleteBook" action="reject" />
      </authorize>
    </validate-graphql-request>

    <rate-limit-by-key calls="100" renewal-period="60"
        counter-key="@(context.Request.Headers.GetValueOrDefault('Authorization','anon'))" />

    <set-header name="x-request-id" exists-action="skip">
      <value>@(context.RequestId.ToString())</value>
    </set-header>
  </inbound>
  <backend><base /></backend>
  <outbound><base /></outbound>
  <on-error><base /></on-error>
</policies>
```

`validate-graphql-request` is the key policy:

| Attribute | Purpose |
|---|---|
| `max-size` | Reject documents over N bytes |
| `max-depth` | Reject deep operations |
| `authorize/rule` | Allow/reject by path such as `/Query/users` or `/Mutation/deleteBook`, optionally with a `context-variable` for conditional logic |
| `error-variable-name` | Collect validation errors for custom responses |

Example operation blocked by depth:

```graphql
{ user { friends { friends { friends { friends { friends { friends { friends { friends { id } } } } } } } } } }
```

APIM returns a GraphQL-formatted error without ever reaching the backend, protecting it from abusive operations. APIM also supports **subscriptions over WebSocket** for pass-through APIs.

Note the rate limit counts requests. For cost-based limiting use backend logic (Chapter 12), or combine APIM with `max-depth` and `authorize`.

### Calling it

```bash
curl -s https://contoso.azure-api.net/graphql \
  -H "Ocp-Apim-Subscription-Key: $APIM_KEY" \
  -H "Authorization: Bearer $TOKEN" \
  -H "content-type: application/json" \
  -d '{"query":"{ books(first:2) { title } }"}'
```

## APIM synthetic GraphQL API

A **synthetic** API has no GraphQL backend. You define the SDL in APIM and write **resolver policies** that fetch data from REST, SOAP, or other sources. Resolvers are configured per field.

Schema in APIM:

```graphql
type Query {
  order(id: ID!): Order
  customer(id: ID!): Customer
}

type Customer {
  id: ID!
  name: String!
}

type Order {
  id: ID!
  total: Float!
  status: String!
  customer: Customer!
}
```

Resolver for `Query.order` (HTTP data source):

```xml
<http-data-source>
  <http-request>
    <set-method>GET</set-method>
    <set-url>@($"https://legacy-orders.contoso.internal/api/orders/{context.GraphQL.Arguments["id"]}")</set-url>
    <authentication-managed-identity resource="api://legacy-orders" />
  </http-request>
  <http-response>
    <set-body>@{
        var o = context.Response.Body.As<JObject>();
        return new JObject(
            new JProperty("id", o["orderId"]),
            new JProperty("total", o["amount"]),
            new JProperty("status", o["state"]),
            new JProperty("customerId", o["custId"])
        ).ToString();
    }</set-body>
  </http-response>
</http-data-source>
```

Resolver for `Order.customer` using the parent object:

```xml
<http-data-source>
  <http-request>
    <set-method>GET</set-method>
    <set-url>@($"https://crm.contoso.internal/api/customers/{context.ParentResult.AsJObject()["customerId"]}")</set-url>
  </http-request>
</http-data-source>
```

Other data sources: `cosmosdb-data-source` and `sql-data-source`-style integrations via backend services, and `publish-event` for subscriptions.

| Aspect | Pass-through | Synthetic |
|---|---|---|
| Backend | Real GraphQL server | REST/SOAP/etc. |
| Schema owner | Backend team | APIM publisher |
| Logic location | In your code | In XML policies |
| N+1 risk | Solved by DataLoader in the server | Each field resolver is an HTTP call, with no batching |
| Best for | Production graphs | Quick facade over legacy systems, prototypes |

Synthetic resolvers have no DataLoader equivalent, so lists of entities can produce many backend calls. For anything non-trivial, put a real GraphQL server behind APIM.

## Data API builder (DAB)

**How it flows — DAB from config to GraphQL**

```mermaid
flowchart LR
  A["dab-config.json<br/>entities, permissions, relationships"]:::input --> B["DAB engine starts<br/>reads database metadata"]:::logic
  B --> C["Generated schema<br/>queries and mutations per entity"]:::step
  D["Client query<br/>books(filter, first)"]:::input --> E["DAB translates<br/>GraphQL to one SQL statement"]:::logic
  C --> E
  E --> F["SQL or Cosmos DB<br/>runs with role permissions"]:::data
  F --> G["JSON result<br/>shaped by selection"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
You describe entities in config; DAB generates the schema and turns each query into SQL with no resolver code.

DAB is Microsoft's open-source engine that generates REST **and GraphQL** endpoints from your database from a JSON config. No resolvers to write.

### Install and initialize

```bash
dotnet tool install --global Microsoft.DataApiBuilder
dab init --database-type mssql --connection-string "@env('SQL_CONN')" --host-mode Development
dab add Book --source dbo.Books --permissions "anonymous:read"
dab add Author --source dbo.Authors --permissions "anonymous:read"
dab update Book --relationship author --target.entity Author --cardinality one --relationship.fields "AuthorId:Id"
dab start
```

Resulting `dab-config.json`:

```json
{
  "$schema": "https://github.com/Azure/data-api-builder/releases/latest/download/dab.draft.schema.json",
  "data-source": {
    "database-type": "mssql",
    "connection-string": "@env('SQL_CONN')"
  },
  "runtime": {
    "graphql": { "enabled": true, "path": "/graphql", "allow-introspection": true },
    "rest": { "enabled": true, "path": "/api" },
    "host": {
      "mode": "production",
      "cors": { "origins": ["https://app.contoso.com"], "allow-credentials": false },
      "authentication": {
        "provider": "AzureAD",
        "jwt": { "audience": "api://bookstore-api", "issuer": "https://login.microsoftonline.com/TENANT/v2.0" }
      }
    }
  },
  "entities": {
    "Book": {
      "source": { "object": "dbo.Books", "type": "table" },
      "graphql": { "type": { "singular": "Book", "plural": "Books" } },
      "permissions": [
        { "role": "anonymous", "actions": [ "read" ] },
        {
          "role": "editor",
          "actions": [
            "read", "create",
            { "action": "update", "fields": { "exclude": ["Id"] } }
          ]
        },
        {
          "role": "tenantUser",
          "actions": [
            { "action": "read", "policy": { "database": "@item.TenantId eq @claims.tid" } }
          ]
        }
      ],
      "relationships": {
        "author": {
          "cardinality": "one",
          "target.entity": "Author",
          "source.fields": [ "AuthorId" ],
          "target.fields": [ "Id" ]
        }
      }
    },
    "Author": {
      "source": { "object": "dbo.Authors", "type": "table" },
      "permissions": [ { "role": "anonymous", "actions": [ "read" ] } ],
      "relationships": {
        "books": {
          "cardinality": "many",
          "target.entity": "Book",
          "source.fields": [ "Id" ],
          "target.fields": [ "AuthorId" ]
        }
      }
    }
  }
}
```

DAB generates queries with pagination, filtering, and ordering:

```graphql
query {
  books(first: 5, filter: { price: { lt: 20 } }, orderBy: { title: ASC }) {
    items {
      id
      title
      price
      author { name }
    }
    hasNextPage
    endCursor
  }
}
```

```graphql
mutation {
  createBook(item: { title: "Dawn", price: 10.5, AuthorId: 2 }) {
    id
    title
  }
}
```

Features worth knowing:

| Feature | Description |
|---|---|
| Item-level policies | `@item.col eq @claims.x` translates into SQL `WHERE`, giving row-level multi-tenancy |
| Role selection | Client sends `X-MS-API-ROLE` header for roles found in the token |
| Stored procedures | Exposed as mutations/queries via `source.type: "stored-procedure"` |
| Views | `source.type: "view"` with key fields |
| Caching | Optional response cache (`cache.enabled`, `ttl-seconds`) |
| Hosting | Container image `mcr.microsoft.com/azure-databases/data-api-builder`; Azure Static Web Apps database connections preview |

### Cosmos DB for NoSQL with DAB

Cosmos requires a GraphQL schema file because the database is schemaless.

```bash
dab init --database-type cosmosdb_nosql --cosmosdb_nosql-database bookstore \
    --cosmosdb_nosql-container products --graphql-schema schema.graphql \
    --connection-string "@env('COSMOS_CONN')"
dab add Product --source products --permissions "anonymous:read" --graphql "Product:Products"
```

```graphql
# schema.graphql used by DAB
type Product @model(name: "Product") {
  id: ID!
  name: String!
  category: String!
  price: Float
  tags: [String!]
}
```

DAB is superb for CRUD-heavy internal apps and prototypes. It is not for rich domain logic: there are no custom resolvers, so add a custom GraphQL service for business workflows.

## Hosting your own server

### Container Apps (recommended for containers)

Dockerfile for the Strawberry app from Chapter 13:

```text
FROM python:3.12-slim
WORKDIR /srv
COPY pyproject.toml .
RUN pip install --no-cache-dir .
COPY app ./app
ENV PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
```

```bash
az group create -n rg-gql -l westeurope
az acr create -g rg-gql -n gqlacr$RANDOM --sku Basic
az acr build -g rg-gql -r <acrName> -t bookstore:1 .

az containerapp env create -g rg-gql -n gql-env -l westeurope
az containerapp create -g rg-gql -n bookstore --environment gql-env \
  --image <acrName>.azurecr.io/bookstore:1 \
  --registry-server <acrName>.azurecr.io --registry-identity system \
  --target-port 8000 --ingress external \
  --min-replicas 1 --max-replicas 10 \
  --scale-rule-name http --scale-rule-type http --scale-rule-http-concurrency 50 \
  --env-vars "DATABASE_URL=secretref:db-url" "OTEL_SERVICE_NAME=bookstore-gql"
```

| Platform | Choose when |
|---|---|
| Container Apps | Containers, scale to zero or burst, revisions with traffic splitting, Dapr optional |
| App Service | Simple web app hosting, deployment slots, built-in auth, familiar PaaS |
| AKS | You need Kubernetes features or a large service mesh footprint |
| Functions | Light, event-driven GraphQL with cold start tolerance |

### App Service

```bash
az appservice plan create -g rg-gql -n plan-gql --is-linux --sku P1v3
az webapp create -g rg-gql -p plan-gql -n bookstore-gql --runtime "PYTHON:3.12"
az webapp config set -g rg-gql -n bookstore-gql \
  --startup-file "gunicorn -k uvicorn.workers.UvicornWorker -w 2 app.main:app"
az webapp identity assign -g rg-gql -n bookstore-gql
```

Practical notes:

- **Subscriptions over WebSocket** require WebSockets enabled (App Service) and an ingress that supports upgrades; set idle timeouts above your ping interval.
- Use **managed identity** to reach Azure SQL (`Authentication=Active Directory Default`), Key Vault, and Redis.
- Restrict the backend to APIM/Front Door only (access restrictions by service tag or Private Link) so clients cannot bypass policies.
- Run **health probes** on `/health` (not `/graphql`).
- Use **deployment slots / revisions** and run schema checks before swap.

### Managed identity to Azure SQL in Python

```python
from azure.identity.aio import DefaultAzureCredential
from sqlalchemy.ext.asyncio import create_async_engine
import struct

credential = DefaultAzureCredential()


async def token_bytes() -> bytes:
    tok = await credential.get_token("https://database.windows.net/.default")
    raw = tok.token.encode("utf-16-le")
    return struct.pack(f"<I{len(raw)}s", len(raw), raw)

# With aioodbc: pass attrs_before={1256: token} (SQL_COPT_SS_ACCESS_TOKEN) on connect.
```

## Observability

You need three views: **request-level** (APIM and server), **operation-level** (which GraphQL operation is slow), and **field-level** (which resolver is slow).

### Why HTTP metrics are insufficient

All calls are `POST /graphql` with status 200. Use the **operation name** and **operation type** as span attributes, plus error codes, so dashboards group by operation.

```mermaid
flowchart TD
    REQ["POST /graphql"] --> OP["Span: graphql.operation Books"]
    OP --> P["Span: parse"]
    OP --> V["Span: validate"]
    OP --> EX["Span: execute"]
    EX --> R1["Span: resolve Query.books"]
    EX --> R2["Span: resolve Book.author"]
    R1 --> DB1["Span: SQL SELECT books"]
    R2 --> DB2["Span: SQL SELECT authors"]
```

### OpenTelemetry for Strawberry on Azure

```bash
pip install azure-monitor-opentelemetry opentelemetry-instrumentation-fastapi opentelemetry-instrumentation-sqlalchemy
```

```python
# app/telemetry.py
import os

from azure.monitor.opentelemetry import configure_azure_monitor
from opentelemetry import trace
from strawberry.extensions import SchemaExtension

tracer = trace.get_tracer("graphql")


def setup_telemetry(app) -> None:
    configure_azure_monitor(
        connection_string=os.environ["APPLICATIONINSIGHTS_CONNECTION_STRING"],
    )
    from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
    FastAPIInstrumentor.instrument_app(app, excluded_urls="health")


class OpenTelemetryTracing(SchemaExtension):
    """One span per operation, one child span per non-trivial resolver."""

    def __init__(self, *, execution_context=None, trace_trivial: bool = False):
        super().__init__(execution_context=execution_context)
        self.trace_trivial = trace_trivial

    def on_operation(self):
        ctx = self.execution_context
        name = ctx.operation_name or "anonymous"
        with tracer.start_as_current_span(f"graphql.operation {name}") as span:
            span.set_attribute("graphql.operation.name", name)
            span.set_attribute("graphql.document.length", len(ctx.query or ""))
            yield
            result = ctx.result
            if ctx.operation_type:
                span.set_attribute("graphql.operation.type", ctx.operation_type.value)
            if result and result.errors:
                span.set_attribute("graphql.errors.count", len(result.errors))
                codes = {(e.extensions or {}).get("code", "UNKNOWN") for e in result.errors}
                span.set_attribute("graphql.errors.codes", ",".join(sorted(codes)))

    async def resolve(self, _next, root, info, *args, **kwargs):
        is_trivial = root is not None and info.parent_type.name not in ("Query", "Mutation") \
            and not callable(getattr(type(root), info.field_name, None))
        if is_trivial and not self.trace_trivial:
            res = _next(root, info, *args, **kwargs)
            return await res if hasattr(res, "__await__") else res

        with tracer.start_as_current_span(
            f"resolve {info.parent_type.name}.{info.field_name}"
        ) as span:
            span.set_attribute("graphql.field.path", ".".join(str(p) for p in info.path.as_list()))
            res = _next(root, info, *args, **kwargs)
            return await res if hasattr(res, "__await__") else res
```

```python
# app/main.py (add)
from app.telemetry import OpenTelemetryTracing, setup_telemetry

schema = strawberry.Schema(query=Query, mutation=Mutation,
                           extensions=[OpenTelemetryTracing])
setup_telemetry(app)
```

Per-resolver tracing on every scalar field of a 1,000-row list produces enormous span volume. Trace only resolvers that do work (async, I/O-bound), sample traces (e.g. 10 percent), and use metrics for the rest.

Strawberry also ships `strawberry.extensions.tracing.OpenTelemetryExtension` (`from strawberry.extensions.tracing import OpenTelemetryExtension`) that adds operation, parse, validate, and resolver spans without custom code. Apollo Server has `@apollo/server` plugin hooks and OpenTelemetry instrumentation for `graphql` (`@opentelemetry/instrumentation-graphql`); Hot Chocolate offers `AddInstrumentation()` with `AddOpenTelemetry().WithTracing(...)`.

### Kusto queries in Application Insights

Slowest operations by name (p95):

```kusto
dependencies
| where name startswith "graphql.operation"
| extend op = tostring(customDimensions["graphql.operation.name"])
| summarize p50 = percentile(duration, 50), p95 = percentile(duration, 95), calls = count() by op
| order by p95 desc
```

Resolvers contributing most time:

```kusto
dependencies
| where name startswith "resolve "
| summarize total_ms = sum(duration), calls = count(), avg_ms = avg(duration) by name
| order by total_ms desc
| take 20
```

Error rate by code (HTTP stays 200):

```kusto
dependencies
| where name startswith "graphql.operation"
| extend codes = tostring(customDimensions["graphql.errors.codes"])
| summarize total = count(), failed = countif(isnotempty(codes)) by bin(timestamp, 5m)
| extend error_rate = todouble(failed) / total
| render timechart
```

Alert on the error rate and on p95 latency per operation, and add the `operationName` to APIM diagnostic logs so APIM and server traces correlate by `traceparent`.

### APIM diagnostics

Enable Application Insights logging on the API, and propagate W3C trace context so traces link end-to-end (`Request -> APIM -> Container App -> SQL`). In the policy, avoid logging request bodies in full; log operation name and cost only, and redact variables that may hold personal data.

## End-to-end sequence

```mermaid
sequenceDiagram
    participant U as User browser
    participant E as Entra ID
    participant FD as Front Door
    participant A as APIM
    participant S as GraphQL server
    participant D as Azure SQL
    U->>E: Sign in, request token with scope
    E-->>U: Access token
    U->>FD: POST graphql with Bearer token
    FD->>A: forward, WAF checked
    A->>A: validate-jwt, validate-graphql-request, rate-limit
    A->>S: forward with traceparent
    S->>D: batched queries via managed identity
    D-->>S: rows
    S-->>A: data and errors
    A-->>U: response
```

## Putting it together: deployment checklist

1. Entra app registrations for SPA and API; scopes and roles defined.
2. Container Apps (or App Service) running the server with managed identity; secrets in Key Vault.
3. APIM GraphQL API with `validate-jwt`, `validate-graphql-request` (depth, size), and rate limits.
4. Backend restricted to APIM/Front Door traffic.
5. Introspection and GraphiQL disabled outside dev; trusted documents for first-party clients.
6. OpenTelemetry to Application Insights with operation names; dashboards and alerts.
7. CI: schema export, lint, breaking-change check, tests, then deploy with traffic splitting or slots.
8. Caching: CDN for public persisted GET queries; Redis for entity cache.

## GraphQL interview cheat sheet

| Question | Short, strong answer |
|---|---|
| GraphQL vs REST? | One endpoint, client-specified shape, strongly typed schema; avoids over/under-fetching; costs: caching, complexity limits, N+1 care |
| What are the root types? | `Query`, `Mutation`, `Subscription` |
| Query vs mutation execution? | Query fields may run in parallel; top-level mutation fields run serially |
| What is a resolver? | Function that produces a field's value: `(parent, args, context, info)` |
| N+1 and the fix? | Per-item child fetches; solve with DataLoader batching and per-request caching |
| How do errors work? | HTTP 200 with `data` and `errors` (message, path, locations, extensions); nullable fields limit propagation |
| Domain errors? | Model as union/result types or payload errors; `errors` for exceptional failures |
| Null propagation? | Non-null violation bubbles to nearest nullable parent, possibly `data: null` |
| Pagination? | Cursor-based connections (`edges`, `pageInfo`) preferred over offset for large changing data |
| Authentication vs authorization? | Auth in context from JWT; authorize per resolver/field/directive and filter by tenant in data layer |
| Securing a public API? | Depth, cost, alias, batch, size limits, rate limiting, timeouts, introspection off, persisted/trusted documents, CSRF/CORS |
| Persisted queries? | Send hash, not text; APIM/CDN-friendly; trusted documents also allow-list |
| Caching strategy? | Normalized client cache, GET + persisted queries + CDN, `@cacheControl`, entity cache, DataLoader per request |
| Federation? | Subgraphs with `@key` entities composed into a supergraph; router plans fetches; use when many teams |
| Stitching vs federation? | Stitching merges imperatively in gateway; federation is declarative with composition checks |
| Schema evolution? | Additive changes, `@deprecated`, usage-based removal, registry checks; no versioned endpoints |
| Subscriptions? | Long-lived streams over WebSocket (`graphql-transport-ws`) or SSE; scale with pub/sub backplane |
| Fragments? | Reusable field sets; inline fragments for unions/interfaces; colocated in Relay |
| Input vs type? | `input` types for arguments; cannot have resolvers or interfaces |
| Interface vs union? | Interface shares fields; union groups unrelated types without shared fields |
| Idempotency of mutations? | Not guaranteed; use idempotency keys for payments/orders |
| File upload? | Multipart request spec, or signed URLs (preferred: upload to blob storage, pass the URL) |
| Observability? | Operation-name tracing, resolver spans (sampled), error codes, cost metrics, correlation IDs |
| When not to use GraphQL? | Simple CRUD with one client, heavy file streaming, strict HTTP caching needs, tiny teams without need for flexibility |
| Azure story? | Entra ID auth, APIM in front (validation, limits), Container Apps/App Service, DAB for CRUD, App Insights with OpenTelemetry |

## Common mistakes

- Exposing the backend directly so clients skip APIM validation and limits.
- Using a synthetic API for complex graphs and creating hundreds of backend calls per request.
- Using DAB for domain-heavy workflows that need custom logic.
- Allowing introspection and the Sandbox/GraphiQL IDE in production.
- Tracing every scalar field and overwhelming Application Insights.
- Monitoring HTTP status only, missing GraphQL errors.
- Keeping connection strings or tokens in app settings instead of managed identity and Key Vault.
- Ignoring WebSocket timeouts and scale-out limits for subscriptions.

## Key points
- APIM pass-through GraphQL APIs front an existing server with JWT validation, `validate-graphql-request` (depth, size, field authorization), and rate limits.
- Synthetic GraphQL APIs use XML resolver policies over REST or other sources; convenient for facades, but there is no batching, so avoid them for large graphs.
- Data API builder produces GraphQL and REST from SQL or Cosmos DB with JSON config, relationships, and policy-based row filtering, ideal for CRUD without code.
- Container Apps is a strong default for hosting a GraphQL container; App Service suits simple PaaS; use managed identity for data stores and Key Vault.
- Restrict the backend to APIM or Front Door so protections cannot be bypassed.
- Trace by operation name with OpenTelemetry to Application Insights; sample resolver spans and alert on GraphQL error rate, not only HTTP failures.
- Keep a defense-in-depth stack: Entra ID, WAF, APIM, server limits, resolver authorization, data-layer tenant scoping.
- A concise interview mental model is: schema contract, resolvers and DataLoader, typed errors, auth and limits, caching layers, federation when teams scale, and observability.

## Quiz
Q: What is the difference between a pass-through and a synthetic APIM GraphQL API?
- [ ] Pass-through requires WebSockets, synthetic does not
- [x] Pass-through proxies an existing GraphQL server; synthetic defines SDL in APIM and resolves fields through policies against other backends
- [ ] Synthetic APIs cannot have schemas
- [ ] Pass-through APIs cannot use policies
Why: Synthetic APIs have no GraphQL backend, so field resolvers are written as APIM policies.

Q: Which policy lets APIM reject overly deep or oversized GraphQL operations before they reach the backend?
- [ ] `cache-lookup`
- [x] `validate-graphql-request`
- [ ] `rewrite-uri`
- [ ] `mock-response`
Why: It validates documents and supports max-depth, max-size, and field-level authorize rules.

Q: What does Data API builder require to expose a GraphQL API over Cosmos DB for NoSQL?
- [ ] Stored procedures
- [ ] An ORM
- [x] A GraphQL schema file describing the types
- [ ] A SQL view
Why: Cosmos is schemaless, so DAB needs SDL to know the types and fields.

Q: Why is tracing every scalar resolver risky?
- [ ] It breaks DataLoader
- [x] It creates huge span volume and cost; trace only meaningful resolvers and sample
- [ ] It disables error reporting
- [ ] Application Insights rejects span names
Why: Lists multiply trivial field resolutions into very large numbers of spans.

Q: Why must HTTP status alone not drive GraphQL alerting?
- [ ] APIM hides status codes
- [ ] Status codes are random in GraphQL
- [x] Failed operations commonly return HTTP 200 with an `errors` array
- [ ] Application Insights cannot read status
Why: Alert on GraphQL error rate and codes captured as span attributes.

Q: How should the Container App authenticate to Azure SQL in this architecture?
- [ ] A SQL password in the Dockerfile
- [ ] A shared admin account in app settings
- [x] Managed identity with Entra token authentication, secrets (if any) in Key Vault
- [ ] Anonymous access from the VNet
Why: Managed identity removes stored credentials and integrates with Azure RBAC.
