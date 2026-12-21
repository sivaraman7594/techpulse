<!-- part: Failure Scenarios, Challenges & Resolutions -->
# Azure Challenges & Resolutions Part 3 — SignalR & API Management (Claude)
> From your notes · Claude · updated 8 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> SignalR scale-out problems and API Management failure modes, plus local development and third-party integration issues. The key idea is that SignalR connections are stateful, so with several instances you need Azure SignalR Service or a Redis backplane.

```mermaid
flowchart TD
    subgraph BAD["Without backplane"]
        X1["Client A on Instance 1"]
        X2["Instance 2 calls Clients.All"]
        X2 -.->|"cannot reach"| X1
    end
    subgraph GOOD["With Azure SignalR Service"]
        B1["Instance 1"] --> SR["Azure SignalR Service"]
        B2["Instance 2"] --> SR
        SR --> CA["Client A"]
        SR --> CB["Client B"]
    end
```

### Key points
- **Stateful connections** - each client is tied to one server instance.
- **Scale-out bug** - sends from another instance silently miss some clients.
- **Azure SignalR Service** - hosts connections so your app stays stateless.
- **Redis backplane** - publishes messages between instances but you still hold the sockets.
- **Service preferred** - removes connection limits and Redis operations.
- **API Management** - gateway issues include throttling, policy errors and backend timeouts.
- **Local dev** - keep emulators and user secrets for local runs.

### Quick example
```csharp
builder.Services.AddSignalR().AddAzureSignalR();   // reads Azure:SignalR:ConnectionString
// or self-hosted with Redis backplane
// builder.Services.AddSignalR().AddStackExchangeRedis(redisConnectionString);

app.MapHub<ChatHub>("/chat");
```

> [!TIP]
> With multiple instances on App Service, also mention that ARR affinity or WebSockets settings matter when not using Azure SignalR Service.
<!-- visual:end -->

## Azure Challenges & Resolutions — Part 3 (SignalR, API Management & Remaining Issues)

Completes the series: Part 1 covered runtime resilience, Part 2 covered security/cost/scaling/data/compliance. This part goes deep on **SignalR** and **API Management** specifically (both introduce their own distinct failure classes), plus the remaining local-development and third-party integration issues not yet covered.

---

# Azure Challenges & Resolutions Part 3 — SignalR & API Management (Claude)

## A.1 The Scale-Out Problem — Why SignalR Breaks the Moment You Add a Second Server Instance

**The challenge:** SignalR maintains a persistent, STATEFUL connection between a specific client and a specific server instance. The moment you scale OUT to multiple instances (which any production App Service/AKS deployment eventually needs), a fundamental problem appears: if Client A is connected to Instance 1, and your code calls `Clients.All.SendAsync(...)` from Instance 2 (because that's the instance that happened to handle the triggering HTTP request), Instance 2 has NO WAY to reach Client A's connection, which lives only on Instance 1. Messages silently fail to reach some clients depending on which instance happens to process the send.

**Resolution 1 — Azure SignalR Service (the recommended default):** Instead of hosting SignalR connections within your own App Service/Container App instances at all, Azure SignalR Service becomes the ACTUAL connection host — every one of your backend instances just talks to Azure SignalR Service (via a lightweight protocol), and Azure SignalR Service handles routing messages to the correct client regardless of which backend instance triggered the send. This entirely eliminates the scale-out problem, because there's no longer a "which instance holds this connection" question your own infrastructure needs to answer.

```csharp
builder.Services.AddSignalR().AddAzureSignalR(builder.Configuration["Azure:SignalR:ConnectionString"]);
```

**Resolution 2 — Self-hosted with a Redis backplane (if NOT using Azure SignalR Service):** A "backplane" is a shared message bus that ALL your SignalR-hosting instances subscribe to — when Instance 2 sends a message, it publishes to Redis, and Instance 1 (subscribed to the same Redis channel) receives it and forwards it to its own locally-connected Client A.

```csharp
builder.Services.AddSignalR().AddStackExchangeRedis(redisConnectionString);
```

**Why Azure SignalR Service is still usually preferred over self-hosted + Redis backplane:** The Redis backplane approach still requires YOUR instances to hold and manage the actual WebSocket connections (with all the memory/connection-limit overhead that implies), PLUS you now operate and pay for a Redis instance as additional infrastructure. Azure SignalR Service removes BOTH burdens — your instances become stateless with respect to SignalR entirely, which also makes them trivially easier to scale, restart, and redeploy without connection-management concerns.

## A.2 Load Balancer / Sticky Session Requirements (Self-Hosted Scenario)

**The challenge:** If you're NOT using Azure SignalR Service, and a client's initial negotiation request lands on Instance 1, but the ACTUAL WebSocket connection subsequently gets routed to Instance 2 by your load balancer (because load balancers don't inherently know "this specific client must stick to the same backend"), the connection breaks entirely.

**Resolution:** Enable **session affinity / ARR Affinity** on your load balancer (Application Gateway, App Service's built-in load balancer) so a given client consistently reaches the SAME backend instance for the lifetime of its connection. **This entire class of problem disappears when using Azure SignalR Service**, since your instances aren't holding the connections at all — another strong argument for it beyond the backplane concern above.

## A.3 Authentication Challenges — Why the Token Can't Just Go in a Header

**The challenge:** Normal REST API auth attaches a JWT via an `Authorization: Bearer <token>` HTTP header — but browsers' native WebSocket API does NOT support setting custom headers on the initial connection handshake, so this standard approach doesn't directly work for SignalR's WebSocket transport.

**Resolution — Access token via query string, specifically supported by SignalR for this exact reason:**
```typescript
const connection = new signalR.HubConnectionBuilder()
  .withUrl('/notificationHub', { accessTokenFactory: () => authService.getToken() })
  .build();
```
SignalR's client library automatically appends the token as a query string parameter for transports that don't support custom headers (WebSockets), while the server-side JWT Bearer authentication is configured to also check that query string location specifically for SignalR hub paths:
```csharp
options.Events = new JwtBearerEvents
{
    OnMessageReceived = context =>
    {
        var accessToken = context.Request.Query["access_token"];
        if (!string.IsNullOrEmpty(accessToken) && context.HttpContext.Request.Path.StartsWithSegments("/notificationHub"))
            context.Token = accessToken;
        return Task.CompletedTask;
    }
};
```
**Why this is a genuinely common point of confusion:** Developers familiar with REST auth often try to attach the token as a normal header and can't understand why authentication silently fails specifically for the WebSocket connection while working fine for regular API calls — recognizing this as a browser API limitation (not a bug) is the key insight.

## A.4 Transport Fallback — Corporate Proxies/Firewalls Blocking WebSockets

**The challenge:** Some corporate networks, proxies, or older infrastructure block WebSocket connections entirely (only allowing standard HTTP). SignalR automatically falls back to **Server-Sent Events** or, worst case, **Long Polling** — but Long Polling has materially higher latency and resource overhead (repeated HTTP requests instead of one persistent connection) than a true WebSocket, and teams are often surprised when "real-time" updates feel sluggish for SOME users specifically.

**Resolution:** Ensure your load balancer/firewall/App Gateway explicitly ALLOWS WebSocket traffic (this sometimes requires an explicit configuration flag, since it's not always allowed by default on every Azure networking layer), and if you know a portion of your user base is behind restrictive corporate networks, budget for the reality that Long Polling fallback will occur for THAT segment and it will feel less instantaneous — this is a client-network limitation you can mitigate but not fully eliminate.

## A.5 Group Membership Management at Scale

**The challenge:** SignalR Groups (used to target messages to a subset of connections, like "everyone watching Order #5") are, by default, an IN-MEMORY concept per hub instance — with Azure SignalR Service this is handled for you, but understanding WHERE group membership lives matters for reasoning about behavior across reconnections: if a client disconnects and reconnects (even briefly, e.g., during a network blip), it is typically REMOVED from any groups it had joined and must explicitly re-join them — a common source of "why did this client stop receiving updates after a brief network hiccup" bugs.

**Resolution:** Always re-join relevant groups in your CLIENT's reconnection handler, not just on initial connection:
```typescript
connection.onreconnected(async () => {
  await connection.invoke('JoinOrderGroup', currentOrderId);   // re-establish group membership after ANY reconnect
});
```

## A.6 Message Delivery Guarantees — SignalR Does NOT Guarantee Delivery

**The challenge:** Unlike Service Bus (which has explicit at-least-once delivery with retry/dead-lettering), SignalR's `SendAsync` is fundamentally **fire-and-forget** — if a client is briefly disconnected when a message is sent, that message is simply LOST, with no automatic retry or replay when the client reconnects.

**Resolution — don't use SignalR as your source of truth; use it as a NOTIFICATION to trigger a re-fetch:** The robust pattern is: SignalR tells the client "something changed," and the client then makes a normal REST call to fetch the actual current state — rather than relying on the SignalR message itself carrying the complete, guaranteed-delivered data. This way, even if a specific real-time notification is missed, the client's NEXT normal data refresh (or a reconnection-triggered refresh) still gets it caught up to the correct current state.
```typescript
connection.on('OrderStatusChanged', () => this.refreshOrderFromApi(orderId));   // re-fetch, don't trust the push payload alone
```

## A.7 Local Development Challenges With SignalR

**The challenge:** During local development, HTTPS certificate trust issues (self-signed dev certs) can silently break the WebSocket upgrade handshake specifically, even though normal HTTP calls to the same dev server work fine — a confusing "everything else works, only real-time is broken locally" symptom.

**Resolution:** Ensure `dotnet dev-certs https --trust` has been run so the local HTTPS certificate is trusted by the OS/browser, and verify your Angular/React dev-proxy configuration (Section 6 of your integration guide) explicitly supports WebSocket proxying, which not all proxy configurations enable by default (`ws: true` is required in many proxy configs specifically for WebSocket upgrade support).

---

# Azure Challenges & Resolutions Part 3 — SignalR & API Management (Claude)

## B.1 Policy Misconfiguration Causing Silent Failures

**The challenge:** APIM policies (XML-based, applied at various scopes — global, API, operation) are POWERFUL but can silently break things in ways that are hard to trace — a rewrite-URL policy with a subtle regex error, or a policy applied at the wrong SCOPE (global vs specific API) affecting unrelated APIs unexpectedly.

**Resolution:** Use APIM's **policy trace** feature (available via the "Test" tab in the Portal, or the `Ocp-Apim-Trace: true` header on a request with a trace-enabled subscription key) to see the EXACT step-by-step policy execution and where a request's behavior diverged from expectation — debugging by reading raw policy XML without tracing is significantly harder than using this built-in diagnostic tool.

```xml
<policies>
  <inbound>
    <base />
    <rate-limit calls="100" renewal-period="60" />
    <set-header name="X-Forwarded-For" exists-action="override">
      <value>@(context.Request.IpAddress)</value>
    </set-header>
  </inbound>
</policies>
```

## B.2 Rate Limiting Policy Tuning — Too Strict vs Too Loose

**The challenge:** A rate-limit policy set too conservatively blocks LEGITIMATE burst traffic (a client doing a reasonable batch operation gets throttled), while one set too loosely fails to actually protect backend services from being overwhelmed — genuinely hard to tune correctly without real traffic data.

**Resolution:** Start with data — analyze ACTUAL legitimate traffic patterns (via Application Insights integration, covered below) before setting a limit, distinguish between `rate-limit` (short window, protects against bursts) and `quota` (longer window, like daily/monthly caps, protects against sustained overuse), and apply limits PER SUBSCRIPTION KEY (per client) rather than one shared global limit, so one heavy client doesn't throttle everyone else.

```xml
<rate-limit-by-key calls="50" renewal-period="60" counter-key="@(context.Subscription.Id)" />
```

## B.3 Backend Timeout Mismatches

**The challenge:** APIM has its OWN default timeout for backend calls (60 seconds), separate from any timeout configured on your actual backend service — if your backend legitimately needs longer for a specific slow operation, APIM will terminate the connection from the CLIENT's perspective even though the backend might have eventually responded.

**Resolution:** Explicitly configure a `forward-request` policy with an appropriate `timeout` value matching your backend's actual expected worst-case latency for that specific operation, rather than relying on APIM's default — and more fundamentally, treat a genuinely slow backend operation as a design smell (consider making it asynchronous — return a "processing" response immediately and let the client poll or receive a webhook/SignalR notification when done, rather than holding a synchronous connection open for a long-running operation).

## B.4 CORS — Should It Live in APIM or the Backend?

**The challenge:** Teams sometimes configure CORS in BOTH the backend (`.NET Core`'s `UseCors`) AND in APIM's `cors` policy, leading to conflicting or duplicated headers, or configure it in neither, assuming "the other layer handles it."

**Resolution — the general guidance:** If APIM is the ONLY entry point clients ever reach (backend never accessed directly), configure CORS AT the APIM layer and remove it from the backend — this centralizes the policy in one place matching the earlier "cross-cutting concerns belong at the gateway" principle from your integration guide. If the backend is EVER reachable directly (some internal services, some direct testing scenarios), you may need it configured consistently in both, but avoid the trap of assuming symmetry between them without verifying.

```xml
<cors allow-credentials="true">
  <allowed-origins><origin>https://myapp.com</origin></allowed-origins>
  <allowed-methods><method>GET</method><method>POST</method></allowed-methods>
</cors>
```

## B.5 API Versioning Strategy Through the Gateway

**The challenge:** As your backend API evolves, deciding HOW versioning is exposed through APIM (URL path `/v1/orders` vs `/v2/orders`, header-based, or query-string-based) is a decision that's painful to change retroactively once client applications have integrated against a specific style.

**Resolution:** APIM natively supports **API Versioning Sets** with your choice of versioning scheme configured ONCE at the API level; the recommendation for most public/partner-facing APIs is URL PATH versioning (`/v1/`, `/v2/`) specifically because it's the most discoverable and unambiguous for API CONSUMERS (visible directly in the URL, easy to document, easy to route differently at the infrastructure level if versions eventually go to genuinely different backend deployments).

## B.6 Response Caching Serving Stale Data

**The challenge:** An APIM `cache-lookup`/`cache-store` policy configured to cache GET responses can serve STALE data if the underlying data changes before the cache TTL expires — particularly dangerous for data that changes more often than the team initially assumed when setting the cache duration.

**Resolution:** Set cache duration based on genuine BUSINESS tolerance for staleness (not just "seems reasonable"), and for data that can change unpredictably, implement explicit CACHE INVALIDATION triggered by the write operation itself (calling an APIM management API to purge a specific cache entry when the underlying data changes) rather than relying purely on time-based expiry.

## B.7 OAuth/JWT Validation Policy Configuration Errors

**The challenge:** APIM can validate JWT tokens directly at the gateway (`validate-jwt` policy) BEFORE a request even reaches your backend — but a misconfigured issuer/audience/signing-key check can either incorrectly REJECT valid tokens (locking out legitimate users) or, more dangerously, fail OPEN and let invalid tokens through if the policy isn't strict enough.

```xml
<validate-jwt header-name="Authorization" failed-validation-httpcode="401">
  <openid-config url="https://login.microsoftonline.com/{tenant}/v2.0/.well-known/openid-configuration" />
  <audiences><audience>api://myapi</audience></audiences>
  <issuers><issuer>https://login.microsoftonline.com/{tenant}/v2.0</issuer></issuers>
</validate-jwt>
```

**Resolution:** ALWAYS explicitly specify BOTH `audiences` and `issuers` (never rely on defaults or omit them "to keep it simple") and test with a token issued for a DIFFERENT audience/tenant to confirm the policy correctly REJECTS it — a validate-jwt policy that only checks the signature but not audience/issuer will accept ANY validly-signed token from the identity provider, even ones never intended for your specific API.

## B.8 APIM as a Single Point of Failure

**The challenge:** If ALL client traffic routes through one APIM instance, and that instance (or its region) has an outage, EVERY API behind it becomes unreachable, even if the actual backend services are perfectly healthy — the gateway itself becomes the biggest risk in the architecture.

**Resolution:** For high-availability requirements, deploy APIM's **Premium tier**, which supports **multi-region deployment** (a single logical APIM instance with gateway components replicated across multiple Azure regions), combined with **Azure Front Door or Traffic Manager** in front of it for automatic regional failover — the same multi-region resilience principle from Part 1 of this series, applied specifically to the gateway layer itself, which is easy to overlook since it feels like "just routing" rather than a critical, potentially fragile dependency.

## B.9 Developer Portal Security Exposure

**The challenge:** APIM's built-in Developer Portal (which lets API consumers self-register, view docs, and try out calls) is, by default, PUBLICLY accessible — for internal-only or partner-restricted APIs, this can unintentionally expose API documentation/structure (though not data) to anyone who finds the URL.

**Resolution:** For non-public APIs, either disable the Developer Portal entirely, restrict it via Azure AD authentication (requiring sign-in before viewing docs), or place it behind the same VNet restrictions as the APIM instance itself if it should only be reachable from a private network.

## B.10 Monitoring & Diagnosing APIM-Specific Issues

**The challenge:** When something goes wrong "in APIM" specifically (as opposed to the backend), teams often lack visibility into exactly WHERE in the request pipeline (policy execution, backend call, response transformation) the actual problem occurred.

**Resolution:** Enable APIM's integration with **Application Insights** (distinct from your backend's own App Insights instance, though they can be correlated) to get gateway-level telemetry — request/response times specifically at the APIM layer, policy execution duration, and backend response times, letting you distinguish "APIM itself is slow" from "the backend it's calling is slow" from "a specific policy is adding overhead," rather than guessing.

---

# Azure Challenges & Resolutions Part 3 — SignalR & API Management (Claude)

## C.1 Local Development Without Real Azure Resources

**The challenge:** Developers need to build/test against Azure services (Storage, Service Bus, Cosmos DB) without provisioning real cloud resources for every developer's local machine — both slow and costly at team scale.

**Resolution:** **Azurite** (a local emulator for Azure Storage — Blob/Queue/Table) and the **Cosmos DB Emulator** let developers run against a LOCAL, API-compatible substitute during development, switching to real Azure resources only in deployed environments via configuration. For Service Bus specifically (which has no official local emulator), teams often use a local RabbitMQ instance behind an abstraction interface during dev, or simply point at a real, low-cost Dev-tier Service Bus namespace shared across the team's local development.

## C.2 Dev/Prod Parity for Managed Identity

**The challenge:** Managed Identity (the recommended, secretless auth approach covered throughout your Azure guides) doesn't exist LOCALLY — your laptop isn't an Azure resource with an identity — so local development needs a DIFFERENT auth path than production, risking code that only works in one environment.

**Resolution:** `DefaultAzureCredential` (used throughout your examples) is specifically designed to handle this transparently — it tries Managed Identity first (works in Azure), and FALLS BACK to other credential sources locally (Visual Studio's signed-in account, Azure CLI's `az login` session, or environment variables), so the SAME code works in both environments without an if/else branch for "am I local or in Azure."

## C.3 Third-Party API Dependency Failures

**The challenge:** Your application depends on an external, non-Azure third-party API (a payment gateway, a shipping provider) that you have NO control over — it can be slow, rate-limit you, or go down entirely, and none of Azure's own resilience tooling directly manages a dependency you don't host.

**Resolution:** The SAME resilience patterns from Part 1 (Polly retry/circuit breaker/timeout) apply EQUALLY to third-party dependencies, but with an added architectural consideration: design your business process to TOLERATE that dependency's unavailability where possible (e.g., accept the order and queue the payment-gateway call for asynchronous retry, rather than making checkout entirely synchronous and dependent on that third party's uptime at the exact moment of the user's request) — this is the Saga/asynchronous-processing pattern from your Microservices guide, applied specifically to an EXTERNAL dependency you don't control, where you have even less ability to "fix" the root cause and must design around its unreliability instead.

---

## Master Summary — All Three Parts Combined

| Part | Focus |
|---|---|
| Part 1 | Runtime resilience: network, cascading failures, DB, messaging, auth, DR, frontend, deployment, monitoring |
| Part 2 | Security, cost, scalability, networking, CI/CD, data migration, compliance, observability, AKS |
| Part 3 (this guide) | SignalR scale-out/auth/delivery guarantees, API Management policies/versioning/HA, local dev parity, third-party dependencies |

---

## Final Interview Framing

For SignalR specifically, the single most impressive thing you can say unprompted is: **"SignalR doesn't guarantee delivery, so I treat push messages as a signal to re-fetch authoritative state via REST, not as the source of truth itself"** — this single sentence demonstrates you understand SignalR's actual guarantees rather than assuming it behaves like a reliable message queue. For API Management, the equivalent signal is understanding that **APIM itself can become a single point of failure and a source of subtle bugs (policy misconfiguration, caching staleness) independent of your backend's own correctness** — treating the gateway as "just routing, nothing to worry about" is exactly the assumption that causes real production incidents.

<!-- examples:start -->
## More examples & practice

The note explains SignalR scale-out, delivery and APIM policy problems mostly in words, with short snippets. These examples build the complete pieces: sending from outside a hub with a backplane, a client that survives reconnects, transport and proxy settings, an APIM policy pipeline, cache invalidation, and local emulators.

### Example 1 — Send from an HTTP endpoint on any instance (the scale-out case)
The note's bug is "Instance 2 handled the HTTP request, but Client A is connected to Instance 1". Here is that exact code path, with the backplane that fixes it.
```csharp
public class OrderHub : Hub
{
    public Task JoinOrderGroup(int orderId) =>
        Groups.AddToGroupAsync(Context.ConnectionId, $"order-{orderId}");
}

var builder = WebApplication.CreateBuilder(args);

// Option A: Azure SignalR Service hosts the connections (app stays stateless)
// builder.Services.AddSignalR().AddAzureSignalR();   // Azure:SignalR:ConnectionString

// Option B: self-hosted with a Redis backplane
builder.Services.AddSignalR().AddStackExchangeRedis(
    builder.Configuration.GetConnectionString("Redis")!,
    o => o.Configuration.ChannelPrefix = RedisChannel.Literal("orders-app"));

var app = builder.Build();
app.MapHub<OrderHub>("/hubs/orders");

// Any instance can handle this request. IHubContext publishes through the backplane.
app.MapPost("/orders/{id:int}/ship", async (int id, IHubContext<OrderHub> hub) =>
{
    await hub.Clients.Group($"order-{id}").SendAsync("OrderStatusChanged", id);
    return Results.Accepted();
});

app.Run();
```
```text
Instance 1: Client A connected, joined order-42
Instance 2: POST /orders/42/ship  ->  Redis publish  ->  Instance 1 delivers to Client A
```
Without the backplane, the same POST on Instance 2 reaches nobody, and no error is raised.

**Why it matters:** the bug is silent, so test with two instances locally (for example two `dotnet run` ports) before production.

### Example 2 — An Angular client that survives reconnects and never trusts the push
The note says to re-join groups after a reconnect and to re-fetch state on a notification. This service does both, using Angular 17 signals and `@microsoft/signalr`.
```ts
import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import * as signalR from '@microsoft/signalr';

export interface Order { id: number; status: string; }

@Injectable({ providedIn: 'root' })
export class OrderLiveService {
  private http = inject(HttpClient);
  private connection = new signalR.HubConnectionBuilder()
    .withUrl('/hubs/orders', { accessTokenFactory: () => localStorage.getItem('token') ?? '' })
    .withAutomaticReconnect([0, 2000, 5000, 10000])   // retry delays in ms
    .build();

  order = signal<Order | null>(null);
  private watchedId: number | null = null;

  async watch(orderId: number) {
    this.watchedId = orderId;

    // The push is only a signal. The truth comes from the REST API.
    this.connection.on('OrderStatusChanged', () => this.refresh());

    // After any reconnect, groups are gone: join again, then catch up
    this.connection.onreconnected(async () => {
      await this.connection.invoke('JoinOrderGroup', this.watchedId);
      this.refresh();
    });

    if (this.connection.state === signalR.HubConnectionState.Disconnected) {
      await this.connection.start();
    }
    await this.connection.invoke('JoinOrderGroup', orderId);
    this.refresh();
  }

  private refresh() {
    if (this.watchedId === null) return;
    this.http.get<Order>(`/api/orders/${this.watchedId}`).subscribe(o => this.order.set(o));
  }
}
```
```text
t=0s    connected, joined order-42, fetched status "Packed"
t=30s   network drops, push "Shipped" is missed
t=34s   reconnected -> re-join order-42 -> GET /api/orders/42 -> status "Shipped"
```
**Why it matters:** the missed message does not matter, because the reconnect handler fetches the current state itself.

### Example 3 — Transports, WebSocket settings and the dev proxy
**Problem:** real-time works on the developer machine, but some users on a corporate network get slow updates, and locally the Angular dev server breaks the hub.
```ts
// Client: allow fallback in the normal order (WebSockets, SSE, long polling)
const connection = new signalR.HubConnectionBuilder()
  .withUrl('/hubs/orders')    // negotiates the best transport available
  .configureLogging(signalR.LogLevel.Information)
  .build();
```
```csharp
// Server: restrict transports only if you must (for example to rule out long polling)
app.MapHub<OrderHub>("/hubs/orders", options =>
{
    options.Transports =
        HttpTransportType.WebSockets | HttpTransportType.ServerSentEvents;
});
```
```bash
# App Service has WebSockets off by default on some plans: turn it on
az webapp config set -g rg-demo -n my-app --web-sockets-enabled true
```
```json
{
  "/hubs": {
    "target": "https://localhost:5001",
    "secure": false,
    "ws": true
  }
}
```
That last file is Angular's `proxy.conf.json`; `ws: true` is what lets the dev server forward the WebSocket upgrade. Run `dotnet dev-certs https --trust` once so the local certificate is accepted.
```text
[Information] WebSocket connected to wss://localhost:4200/hubs/orders?id=...
-- or, behind a restrictive proxy --
[Information] Failed to start with WebSockets. Falling back to ServerSentEvents.
```
**Why it matters:** the log line tells you at once which transport a user really got, so a "sluggish for some users" report becomes a networking question.

### Example 4 — An APIM policy pipeline: JWT, per-client limits, timeout and retry
The note shows policies one by one. Order matters in APIM, and the inbound, backend and outbound sections each have a job.
```xml
<policies>
  <inbound>
    <base />
    <cors allow-credentials="true">
      <allowed-origins><origin>https://myapp.com</origin></allowed-origins>
      <allowed-methods><method>GET</method><method>POST</method></allowed-methods>
      <allowed-headers><header>*</header></allowed-headers>
    </cors>
    <validate-jwt header-name="Authorization" failed-validation-httpcode="401"
                  failed-validation-error-message="Unauthorized">
      <openid-config url="https://login.microsoftonline.com/{tenant}/v2.0/.well-known/openid-configuration" />
      <audiences><audience>api://myapi</audience></audiences>
      <issuers><issuer>https://login.microsoftonline.com/{tenant}/v2.0</issuer></issuers>
    </validate-jwt>
    <!-- limit per client, not one shared global bucket -->
    <rate-limit-by-key calls="50" renewal-period="60"
        counter-key="@(context.Subscription?.Id ?? context.Request.IpAddress)" />
  </inbound>
  <backend>
    <!-- retry only on server errors, and give this slow operation 90 seconds -->
    <retry condition="@(context.Response.StatusCode >= 500)" count="2" interval="2" first-fast-retry="true">
      <forward-request timeout="90" buffer-request-body="true" />
    </retry>
  </backend>
  <outbound>
    <base />
  </outbound>
  <on-error>
    <base />
  </on-error>
</policies>
```
When a client passes 50 calls in a minute:
```text
HTTP/1.1 429 Too Many Requests
Retry-After: 23

{ "statusCode": 429, "message": "Rate limit is exceeded. Try again in 23 seconds." }
```
To debug, send the request with `Ocp-Apim-Trace: true` and a subscription key that has tracing allowed. The trace lists every policy step and where the request diverged.

**Why it matters:** the JWT check has both `audiences` and `issuers`, so a valid token issued for a different API is rejected. Each client gets its own rate-limit bucket.

### Example 5 — Cache a GET in APIM and purge it when the data changes
**Problem:** the order details endpoint is cached for 60 seconds, but after an update users still see the old data. Time-based expiry alone is not enough, so the write operation removes the entry.
```xml
<!-- GET /orders/{id}  (operation policy) -->
<inbound>
  <base />
  <cache-lookup-value key="@("order-" + context.Request.MatchedParameters["id"])"
                      variable-name="cachedOrder" />
  <choose>
    <when condition="@(context.Variables.ContainsKey("cachedOrder"))">
      <return-response>
        <set-status code="200" reason="OK" />
        <set-header name="Content-Type" exists-action="override"><value>application/json</value></set-header>
        <set-header name="X-Cache" exists-action="override"><value>HIT</value></set-header>
        <set-body>@((string)context.Variables["cachedOrder"])</set-body>
      </return-response>
    </when>
  </choose>
</inbound>
<outbound>
  <base />
  <cache-store-value key="@("order-" + context.Request.MatchedParameters["id"])"
                     value="@(context.Response.Body.As<string>(preserveContent: true))"
                     duration="60" />
</outbound>
```
```xml
<!-- PUT /orders/{id}  (operation policy) -->
<outbound>
  <base />
  <cache-remove-value key="@("order-" + context.Request.MatchedParameters["id"])" />
</outbound>
```
```text
GET /orders/42   -> 200 (from backend)         X-Cache absent
GET /orders/42   -> 200 (from cache)           X-Cache: HIT
PUT /orders/42   -> 200  (entry removed)
GET /orders/42   -> 200 (from backend, fresh)
```
**Why it matters:** the cache key is built from the order id, so the write can remove exactly the entry that became stale. Remember that cached responses ignore the caller's identity unless you add it to the key, so do not cache per-user data this way.

### Example 6 — Local development with Azurite and the same credential code
Developers should not need a real storage account, and the code should not branch on "am I in Azure".
```yaml
# docker-compose.yml
services:
  azurite:
    image: mcr.microsoft.com/azure-storage/azurite
    ports:
      - "10000:10000"   # Blob
      - "10001:10001"   # Queue
      - "10002:10002"   # Table
```
```csharp
// dotnet add package Microsoft.Extensions.Azure
builder.Services.AddAzureClients(clients =>
{
    if (builder.Environment.IsDevelopment())
    {
        // Local emulator, no cloud account needed
        clients.AddBlobServiceClient("UseDevelopmentStorage=true");
    }
    else
    {
        clients.AddBlobServiceClient(new Uri(builder.Configuration["Storage:BlobUrl"]!));
        // Managed Identity in Azure; falls back to az login or Visual Studio on a laptop
        clients.UseCredential(new DefaultAzureCredential());
    }
});

app.MapPost("/files/{name}", async (string name, HttpRequest req, BlobServiceClient blobs) =>
{
    var container = blobs.GetBlobContainerClient("uploads");
    await container.CreateIfNotExistsAsync();
    await container.GetBlobClient(name).UploadAsync(req.Body, overwrite: true);
    return Results.Created($"/files/{name}", null);
});
```
```bash
docker compose up -d azurite
az login          # only needed for the non-emulator path against real resources
```
**Why it matters:** the only difference between environments is configuration. In Azure there are no secrets, because `DefaultAzureCredential` picks up the Managed Identity.

### Practice
1. A client connects through a proxy that blocks WebSockets. Which transport does SignalR use next, and why might updates feel slow?
   **Answer:** Server-Sent Events, then Long Polling if that also fails. Long Polling makes repeated HTTP requests, so each update has higher latency and cost.
2. In Example 2, why call `refresh()` right after `onreconnected`?
   **Answer:** messages sent while the client was disconnected are lost (SignalR does not replay them). Re-fetching from the API brings the client to the current state.
3. Which APIM policy would you add to reject a token that was issued for another API, and which two elements make it strict?
   **Answer:** `validate-jwt` with both `<audiences>` and `<issuers>` set. Without them, any validly signed token from the identity provider is accepted.
<!-- examples:end -->
