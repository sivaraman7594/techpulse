<!-- part: Frontend and Backend Integration -->
# Frontend Integration with Clean Architecture — API Gateway, BFF & GraphQL (Claude)
> From your notes · Claude · updated 6 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A browser can only speak HTTP and WebSocket-style connections, so a React or Angular frontend must talk to a single gateway or backend-for-frontend, and real-time events reach it through a bridge such as SignalR, never directly from Service Bus.

```mermaid
flowchart LR
    FE["React / Angular"] -->|"HTTPS"| GW["API Gateway or BFF"]
    GW --> O["Order service"]
    GW --> I["Inventory service"]
    GW --> B["Billing service"]
    O --> SB["Service Bus"]
    SB --> N["Notification service"]
    N -->|"SignalR push"| FE
```

### Key points
- **Clean Architecture is invisible to the frontend**: it only sees HTTP endpoints and DTOs.
- **Stable DTOs**: Application-layer DTOs keep the JSON contract steady across backend refactors.
- **Do not call every microservice directly**: it couples the UI to topology, multiplies CORS and duplicates auth.
- **API Gateway**: one origin, central auth, rate limiting and logging, but it mostly routes rather than aggregates.
- **BFF**: a per-frontend backend that aggregates several service calls into one response.
- **Browser cannot subscribe to Service Bus**: a server component must bridge events to it.
- **Real-time options**: SignalR, WebSockets or server-sent events, fed by event consumers.

### Quick example
```typescript
// Angular: one call to the gateway, unaware of the microservices behind it
this.http.get<OrderSummary>('/api/orders/5/summary').subscribe(s => {
  console.log(s.status); // "Confirmed"
});
```

> [!TIP]
> If asked how the browser gets events, answer: a bridge service consumes the broker and pushes via SignalR.
<!-- visual:end -->

## Frontend Integration (React & Angular) With Clean Architecture, Microservices & Event-Driven .NET Core Backends

This is the direct companion to your **Clean Architecture / Microservices / EDA** guide and your **React/Angular + .NET Core Integration** guide — this document specifically bridges the two: how a React or Angular frontend actually talks to a backend built with these architectures, the different implementation approaches available, and the small details (like how a browser can "receive" an event from Service Bus, which it fundamentally cannot do directly) that get glossed over elsewhere.

---

# Frontend Integration with Clean Architecture — API Gateway, BFF & GraphQL (Claude)

Your architecture guide covers how .NET Core services are structured internally (Clean Architecture) and how they talk to EACH OTHER (Microservices + EDA). None of that changes what a BROWSER can do — a browser can only make HTTP calls and open WebSocket-like connections; it CANNOT subscribe to an Azure Service Bus topic or call a gRPC service directly. So the real question this guide answers is: **given a sophisticated, possibly-distributed .NET Core backend, what does the frontend actually connect to, and who bridges the gap?**

---

# Frontend Integration with Clean Architecture — API Gateway, BFF & GraphQL (Claude)

**The key insight:** Clean Architecture is an INTERNAL structuring decision for the backend — it does NOT change what the frontend sees. Whether the API is built with Clean Architecture or a simple 3-tier structure, the frontend still just calls REST (or GraphQL/gRPC-Web) endpoints and gets JSON back. **The frontend should never know or care that the backend uses Clean Architecture.**

```typescript
// Angular - completely unaware of the backend's internal Clean Architecture layers
this.http.post('/api/orders/5/confirm', {}).subscribe();
```

**Where Clean Architecture DOES indirectly benefit the frontend team:** Because business logic is isolated and well-tested in the backend's Domain/Application layers, the API's behavior is more likely to be consistent and correctly validated — fewer "the API let through invalid data and now my frontend has to defensively re-validate everything" situations. Also, because Application-layer DTOs are deliberately designed as the public contract (not raw entities), the JSON shape the frontend receives tends to be more STABLE across backend refactors, since internal Domain changes don't necessarily change the DTO shape.

**Interview Q&A:**

**Q: Does switching your .NET Core backend to Clean Architecture require any changes on the Angular/React side?**
A: No — Clean Architecture is purely about how the backend organizes its internal dependencies (Domain, Application, Infrastructure, Presentation). The frontend only ever sees the Presentation layer's HTTP endpoints and DTO shapes, which can remain identical regardless of how the backend is internally structured. The benefit to the frontend is indirect: more consistent validation and more stable contracts, not a different way of calling the API.

---

# Frontend Integration with Clean Architecture — API Gateway, BFF & GraphQL (Claude)

**The naive (and problematic) approach — calling every microservice directly from the frontend:**

```jsx
// PROBLEMATIC - React calling 3 different microservices directly
const order = await fetch('https://order-service.myapp.com/api/orders/5');
const inventory = await fetch('https://inventory-service.myapp.com/api/stock/5');
const billing = await fetch('https://billing-service.myapp.com/api/invoices/5');
```

**Why this is genuinely a bad practice, not just inelegant:**
1. **The frontend now needs to know about every microservice's URL and auth requirements** — if services are added, renamed, or re-organized, the frontend breaks or needs updates, recreating tight coupling between frontend and backend internal topology (exactly what microservices' independent-deployability goal tries to avoid).
2. **CORS must be configured on EVERY microservice** individually for the frontend's origin, multiplying configuration surface.
3. **The browser makes 3 separate round trips** instead of one, each with its own latency, when the UI screen actually needs all three pieces of data together.
4. **Cross-cutting concerns (auth, rate limiting, logging) must be duplicated** across every microservice, since there's no central point they all pass through.

## 3.1 Solution A — API Gateway (Azure API Management)

The frontend calls ONE gateway URL; the gateway routes to the correct backend microservice.

```
React/Angular → https://api.myapp.com/orders/5 → API Management → routes to → Order Service
```

**What this solves:** Single URL/origin for the frontend, centralized auth/rate-limiting/logging, and microservices can be renamed/moved/rescaled behind the gateway without the frontend ever noticing. **What it does NOT solve:** if the UI screen needs data from 3 different services, the frontend STILL makes 3 separate calls (just all through the gateway) — the gateway routes, it doesn't typically aggregate/combine responses (API Management CAN do some response transformation/aggregation via policies, but this isn't its primary strength).

## 3.2 Solution B — Backend for Frontend (BFF) — The Recommended Pattern for Non-Trivial UIs

**The problem BFF specifically solves, beyond what a plain gateway does:** A single screen in your app often needs data assembled from MULTIPLE microservices (an order detail page needing order info + inventory status + billing status). Rather than making the FRONTEND orchestrate multiple calls and stitch the results together (which puts backend-topology-aware logic into your UI code), a **BFF is a dedicated, thin backend service — written specifically for and owned by the frontend team — that aggregates calls to multiple microservices and returns ONE tailored response shaped exactly for that specific UI's needs.**

```csharp
// BFF - a small .NET Core API whose ONLY job is serving this specific frontend
[HttpGet("order-detail/{id}")]
public async Task<OrderDetailViewModel> GetOrderDetail(int id)
{
    var orderTask = _orderServiceClient.GetOrderAsync(id);
    var inventoryTask = _inventoryServiceClient.GetStockStatusAsync(id);
    var billingTask = _billingServiceClient.GetInvoiceAsync(id);

    await Task.WhenAll(orderTask, inventoryTask, billingTask);   // parallel, not sequential

    return new OrderDetailViewModel
    {
        Order = orderTask.Result,
        StockStatus = inventoryTask.Result,
        Invoice = billingTask.Result
    };
}
```

```typescript
// Angular - ONE call, gets exactly the shape this screen needs
this.http.get<OrderDetailViewModel>('/bff/order-detail/5').subscribe(data => this.orderDetail = data);
```

**Why "owned by the frontend team" is the key design detail, not just "a service that aggregates":** A BFF's endpoints are shaped around SPECIFIC UI screens' needs, not generic resource CRUD — this means as the UI evolves, the frontend team can change the BFF's response shape without needing to coordinate with every backend microservice team, since the BFF is where that UI-specific shaping logic lives. If you have genuinely different frontends (a web app AND a mobile app) with different data needs, it's common to have **one BFF per frontend type**, each tailored to that client's specific needs, rather than one generic aggregation layer trying to serve everyone.

**Interview Q&A:**

**Q: What's the difference between an API Gateway and a Backend for Frontend (BFF), and why might you need both?**
A: An API Gateway (like Azure API Management) is primarily about ROUTING and cross-cutting concerns (auth, rate limiting, logging) for calls INTO your system — it typically maps one incoming request to one backend service. A BFF is about AGGREGATION and shaping — combining calls to MULTIPLE backend microservices into one response tailored to a specific frontend's needs. In a mature setup, you often have BOTH: the frontend calls the BFF, and the BFF's own outbound calls to microservices might themselves go through (or behind) an API Gateway for consistent auth/logging on that internal traffic too.

**Q: When would you build a separate BFF per client (web vs mobile) instead of one shared aggregation layer?**
A: When the clients have meaningfully different data needs — a mobile app might need a smaller, more compact payload (bandwidth/battery concerns) while a web dashboard might want richer, more detailed data for the same underlying order. Forcing one shared aggregation endpoint to serve both well often means it either over-fetches for mobile or under-fetches for web, requiring compromise. Separate BFFs let each be optimized specifically for its client, at the cost of maintaining more than one aggregation service.

## 3.3 Solution C — GraphQL as a Federation/Aggregation Layer

As covered in your integration guide, GraphQL can ALSO serve this aggregating role — a single GraphQL endpoint (potentially using **Apollo Federation** or **HotChocolate's schema stitching** in .NET) can resolve a single query by internally calling multiple microservices, letting the FRONTEND specify exactly which fields it needs across what would otherwise be multiple REST calls to different services.

```graphql
query {
  order(id: 5) {
    total
    status
    inventoryStatus { available }
    invoice { amount, paid }
  }
}
```

**Why teams choose BFF (REST) vs GraphQL federation for this aggregating role:** BFF-per-screen is simpler to reason about and debug (it's just a normal .NET Core API), while GraphQL federation offers more FLEXIBILITY (any client can ask for any combination of fields without a backend developer writing a new endpoint for each new screen), at the cost of GraphQL's inherent complexity (schema design, federation tooling, different caching model). Teams with MANY frontends/screens with unpredictable, evolving data needs lean toward GraphQL; teams with a smaller, more stable set of well-known screens often find a BFF simpler and sufficient.

---

# Frontend Integration with Clean Architecture — API Gateway, BFF & GraphQL (Claude)

**The fundamental constraint to understand first:** Azure Service Bus, Event Grid, and Event Hub are backend-to-backend messaging technologies — a browser CANNOT connect to them directly (no browser SDK reasonably does this, and exposing message broker credentials to a browser would be a serious security problem anyway). So when your architecture guide's Order Service publishes an "OrderPlaced" event that Inventory Service reacts to, and you ALSO want the user's browser to see a live update ("Your order has shipped!") the instant something changes deep in your event-driven backend, you need something that BRIDGES server-side events to a browser-compatible real-time channel.

**The bridge: SignalR (as introduced in your integration guide), specifically consuming backend events and re-broadcasting them to connected browser clients.**

```csharp
// A dedicated Notification microservice - subscribes to Service Bus AND hosts a SignalR Hub
public class OrderStatusHub : Hub { }

public class OrderShippedEventHandler : IEventHandler<OrderShippedEvent>
{
    private readonly IHubContext<OrderStatusHub> _hubContext;
    public async Task HandleAsync(OrderShippedEvent evt)
    {
        // re-broadcast the backend event to any browser clients watching this specific order
        await _hubContext.Clients.Group($"order-{evt.OrderId}").SendAsync("OrderStatusChanged", evt.NewStatus);
    }
}
```

```typescript
// Angular - subscribes to the SignalR hub, has NO knowledge that this originated from Service Bus
const connection = new signalR.HubConnectionBuilder().withUrl('/orderStatusHub').build();
connection.on('OrderStatusChanged', (newStatus) => this.orderStatus.set(newStatus));
await connection.start();
await connection.invoke('JoinOrderGroup', orderId);   // subscribe to updates for THIS specific order
```

**Why a DEDICATED "Notification" or "Real-Time Gateway" service is the common pattern, rather than every microservice hosting its own SignalR hub:** If Order Service, Inventory Service, AND Billing Service each hosted their own SignalR hub, the frontend would need to open and manage MULTIPLE WebSocket connections, and browsers/proxies have practical limits on concurrent connections per origin. A single dedicated real-time gateway service subscribes to whatever backend events are relevant across the whole system, and exposes ONE SignalR hub (one WebSocket connection) to the frontend, internally fanning out to the right group/user based on the event content — this mirrors the BFF pattern's "one thing the frontend talks to" principle, applied to real-time communication specifically.

**Azure Mapping:** **Azure SignalR Service** is worth using here specifically because it OFFLOADS the WebSocket connection management itself (scaling to potentially thousands of concurrent browser connections) away from your App Service/Container App instance — your notification service's code just calls `HubContext.Clients...Send...` as shown above, and Azure SignalR Service handles the actual persistent connection scaling, which your own compute instance would otherwise have to manage directly (and WebSocket connections are comparatively expensive to hold at scale on a normal web server).

**Interview Q&A:**

**Q: A user's browser needs to see a live update when an event happens deep inside your event-driven microservices backend (e.g., published via Service Bus). Walk through how that actually reaches the browser.**
A: The browser can't subscribe to Service Bus directly — you need a dedicated service (often called a Notification or Real-Time Gateway service) that SUBSCRIBES to the relevant Service Bus topic/queue like any other microservice consumer, and that same service hosts a SignalR Hub. When it receives the backend event, it translates that into a SignalR message and pushes it to the specific browser client(s) subscribed to that hub (often grouped by something like an order ID or user ID). The browser's Angular/React app maintains one SignalR connection to this hub and reacts to messages — it has no awareness that the underlying event originated from Service Bus.

**Q: Why use Azure SignalR Service instead of just hosting SignalR directly in your API's App Service?**
A: Persistent WebSocket connections are comparatively expensive to hold at scale — hosting SignalR directly means your App Service instance itself is responsible for managing potentially thousands of open connections, competing with its normal request-handling workload, and scaling out App Service instances doesn't automatically solve SignalR's need for clients to be routable back to whichever instance holds their specific connection (this requires a backplane). Azure SignalR Service offloads the connection management entirely to a purpose-built, independently scalable Azure service — your app code just sends messages through it, without managing the underlying connection scaling problem yourself.

---

# Frontend Integration with Clean Architecture — API Gateway, BFF & GraphQL (Claude)

| Approach | Pros | Cons | Best For |
|---|---|---|---|
| Direct multi-service calls from frontend | No extra backend component to build | Tight coupling to backend topology, CORS everywhere, multiple round trips, duplicated cross-cutting logic | Never recommended beyond a trivial prototype |
| API Gateway only (APIM) | Single origin, centralized auth/rate-limiting | Doesn't solve data aggregation for multi-service screens | Simple routing/security needs, few multi-service screens |
| BFF (dedicated aggregation service) | Tailored responses per UI, hides backend topology, one call per screen | Another service to build/deploy/maintain | Most real-world microservices + non-trivial UI |
| GraphQL Federation | Maximum flexibility, client controls exact shape | Higher complexity, different caching model, steeper learning curve | Many evolving screens/clients, mature teams |
| SignalR bridge for real-time | True live updates from backend events to browser | Needs a dedicated real-time gateway service, connection scaling considerations | Any live-update requirement from an event-driven backend |

---

# Frontend Integration with Clean Architecture — API Gateway, BFF & GraphQL (Claude)

```
┌──────────────┐       ┌─────────────────┐       ┌───────────────────┐
│   Browser     │──────▶│  Azure API Mgmt  │──────▶│   BFF Service      │
│ (Angular/React)│      │  (auth, routing)  │       │ (aggregates calls) │
└──────┬───────┘       └─────────────────┘       └─────────┬──────────┘
       │                                                     │ calls
       │ SignalR (WebSocket)                                 ▼
       │                                          ┌─────────────────────────┐
       ▼                                          │ Order / Inventory /      │
┌──────────────────┐    subscribes to Service Bus  │ Billing Microservices    │
│ Notification/     │◀──────────────────────────── └─────────────────────────┘
│ Real-Time Gateway │        (via Azure SignalR Service for connection scaling)
└──────────────────┘
```

```typescript
// Angular - environment.ts, pointing at the gateway, not individual microservices
export const environment = {
  apiUrl: 'https://api.myapp.com',        // routed via API Management to the BFF
  realtimeHubUrl: 'https://realtime.myapp.com/orderStatusHub'   // the dedicated notification service
};
```

```jsx
// React - a single API client config, same principle
const API_BASE = import.meta.env.VITE_API_URL;   // points at the gateway/BFF, never individual microservices directly
```

**Why this is the "promising," recommended overall design, tying everything together:** The frontend has exactly TWO things to know about — the BFF/gateway URL for normal data, and the real-time gateway's hub URL for live updates — regardless of how many microservices exist behind them, or how they internally communicate via events. Adding a new microservice, splitting an existing one, or changing internal event flows never requires a frontend change, as long as the BFF's response shape and the SignalR hub's message contract stay stable — which is precisely the loose coupling both Clean Architecture and Microservices Architecture are trying to achieve, now extended all the way out to the actual browser.

---

## Final Interview Framing

The single most important idea to communicate in this area: **the frontend should be insulated from backend architectural complexity by a well-designed boundary (BFF/Gateway for data, a real-time gateway for events) — not by the frontend directly navigating that complexity itself.** When asked "how would you connect a React/Angular app to a microservices backend," resist the instinct to just say "call the APIs" — walk through WHY direct multi-service calls are a problem, and name the BFF pattern specifically, since that's the detail that signals real architectural understanding rather than surface-level API-calling knowledge.

<!-- examples:start -->
## More examples & practice

The note explains the gateway, the BFF and the SignalR bridge mostly in words and short snippets. These examples add the working pieces: a resilient BFF, a gateway config, a secured hub, and complete Angular and React clients.

### Example 1 — A BFF that calls services in parallel and survives one failing
The note's BFF waits for three calls. In production one downstream service will sometimes be down. The screen should still load with the data it can get.
```csharp
// Program.cs of the BFF
builder.Services.AddHttpClient<IOrderClient, OrderClient>(c => c.BaseAddress = new Uri("http://order-service/"));
builder.Services.AddHttpClient<IInventoryClient, InventoryClient>(c => c.BaseAddress = new Uri("http://inventory-service/"));
builder.Services.AddHttpClient<IBillingClient, BillingClient>(c => c.BaseAddress = new Uri("http://billing-service/"));

app.MapGet("/bff/order-detail/{id:int}", async (
    int id, IOrderClient orders, IInventoryClient inventory, IBillingClient billing,
    ILogger<Program> log, CancellationToken ct) =>
{
    // start all three calls at once
    var orderTask   = orders.GetOrderAsync(id, ct);
    var stockTask   = Optional(() => inventory.GetStockStatusAsync(id, ct), log, "inventory", ct);
    var invoiceTask = Optional(() => billing.GetInvoiceAsync(id, ct), log, "billing", ct);

    var order = await orderTask;                     // the order itself is required
    if (order is null) return Results.NotFound();

    return Results.Ok(new OrderDetailViewModel(order, await stockTask, await invoiceTask));
});

// Optional data: log the failure and return null instead of failing the whole screen
static async Task<T?> Optional<T>(Func<Task<T?>> call, ILogger log, string name, CancellationToken ct) where T : class
{
    try { return await call(); }
    catch (Exception ex) when (!ct.IsCancellationRequested)
    {
        log.LogWarning(ex, "{Service} unavailable, returning partial data", name);
        return null;
    }
}

public record OrderDto(int Id, string Status, decimal Total);
public record StockStatusDto(bool Available, int Quantity);
public record InvoiceDto(decimal Amount, bool Paid);
public record OrderDetailViewModel(OrderDto Order, StockStatusDto? Stock, InvoiceDto? Invoice);
```
```json
{
  "order":   { "id": 5, "status": "Confirmed", "total": 250.0 },
  "stock":   { "available": true, "quantity": 14 },
  "invoice": null
}
```
**Why it matters:** The first call takes as long as the slowest service, not the sum of all three. A billing outage shows "billing unavailable" instead of a blank page.

### Example 2 — A gateway with YARP: one origin, central auth, central CORS
The note says a gateway gives one URL, central auth and fewer CORS settings. With YARP, the open-source .NET reverse proxy, that is a few lines of config.
```json
{
  "ReverseProxy": {
    "Routes": {
      "orders": {
        "ClusterId": "orders",
        "AuthorizationPolicy": "default",
        "Match": { "Path": "/api/orders/{**catch-all}" }
      },
      "bff": {
        "ClusterId": "bff",
        "AuthorizationPolicy": "default",
        "Match": { "Path": "/bff/{**catch-all}" }
      }
    },
    "Clusters": {
      "orders": { "Destinations": { "d1": { "Address": "http://order-service/" } } },
      "bff":    { "Destinations": { "d1": { "Address": "http://bff-service/" } } }
    }
  }
}
```
```csharp
// Program.cs of the gateway
builder.Services.AddAuthentication().AddJwtBearer(o =>
    o.Authority = builder.Configuration["Auth:Authority"]);   // validate the token once, here
builder.Services.AddAuthorization();
builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
    p.WithOrigins("https://app.myapp.com").AllowAnyHeader().AllowAnyMethod()));   // CORS in ONE place
builder.Services.AddReverseProxy().LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

var app = builder.Build();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.MapReverseProxy();
app.Run();
```
```text
GET /api/orders/5            (no token)   -> 401 Unauthorized, never reaches order-service
GET /api/orders/5  Bearer ok              -> 200, proxied to http://order-service/api/orders/5
```
**Why it matters:** Moving the order service to a new address means changing one config line. The frontend and its CORS setup are not touched.

### Example 3 — A secured SignalR hub on Azure SignalR Service
The note's frontend calls `JoinOrderGroup`, but the hub is shown empty. Here is the hub with the missing method, an ownership check, and the Azure SignalR Service setup.
```csharp
[Authorize]
public class OrderStatusHub(IOrderAccess access) : Hub
{
    public async Task JoinOrderGroup(int orderId)
    {
        // never let a user listen to someone else's order
        if (!await access.UserOwnsOrderAsync(Context.UserIdentifier!, orderId))
            throw new HubException("Not your order");

        await Groups.AddToGroupAsync(Context.ConnectionId, $"order-{orderId}");
    }

    public Task LeaveOrderGroup(int orderId) =>
        Groups.RemoveFromGroupAsync(Context.ConnectionId, $"order-{orderId}");
}

public interface IOrderAccess { Task<bool> UserOwnsOrderAsync(string userId, int orderId); }

// Program.cs of the notification service
builder.Services.AddSignalR().AddAzureSignalR();   // reads Azure:SignalR:ConnectionString
builder.Services.AddAuthentication().AddJwtBearer(o =>
{
    o.Authority = builder.Configuration["Auth:Authority"];
    // browsers cannot set headers on a WebSocket, so SignalR sends the token as ?access_token=
    o.Events = new JwtBearerEvents
    {
        OnMessageReceived = ctx =>
        {
            var token = ctx.Request.Query["access_token"];
            if (!string.IsNullOrEmpty(token) && ctx.HttpContext.Request.Path.StartsWithSegments("/orderStatusHub"))
                ctx.Token = token;
            return Task.CompletedTask;
        }
    };
});
builder.Services.AddAuthorization();

var app = builder.Build();
app.UseAuthentication();
app.UseAuthorization();
app.MapHub<OrderStatusHub>("/orderStatusHub");
app.Run();
```
```bash
az signalr create --name myapp-signalr --resource-group rg-myapp --sku Standard_S1 --service-mode Default
az signalr key list --name myapp-signalr --resource-group rg-myapp --query primaryConnectionString -o tsv
dotnet user-secrets set "Azure:SignalR:ConnectionString" "<value from the previous command>"
```
> [!WARNING]
> Without the ownership check, any logged-in user could join `order-5` and watch another customer's order status.

**Why it matters:** The service code did not change when we moved connection handling to Azure SignalR Service. Only `.AddAzureSignalR()` and a connection string were added.

### Example 4 — Angular: gateway interceptor, BFF call and live status with signals
The note's Angular snippets are single lines. This is a standalone component that loads the BFF data, shows live updates, and has an interceptor that adds the token and a correlation id to gateway calls.
```ts
// gateway.interceptor.ts
export const gatewayInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl)) return next(req);   // only talk "gateway" to the gateway
  const token = inject(AuthService).accessToken();                  // your own auth service (MSAL, OIDC, ...)
  return next(req.clone({
    setHeaders: { Authorization: `Bearer ${token}`, 'X-Correlation-Id': crypto.randomUUID() },
  }));
};
// app.config.ts: provideHttpClient(withInterceptors([gatewayInterceptor]))

// order-realtime.service.ts
@Injectable({ providedIn: 'root' })
export class OrderRealtimeService {
  private auth = inject(AuthService);

  watch(orderId: number): Observable<string> {
    return new Observable<string>(subscriber => {
      const connection = new HubConnectionBuilder()
        .withUrl(environment.realtimeHubUrl, { accessTokenFactory: () => this.auth.accessToken() })
        .withAutomaticReconnect()
        .build();

      connection.on('OrderStatusChanged', (status: string) => subscriber.next(status));
      connection.onreconnected(() => connection.invoke('JoinOrderGroup', orderId)); // groups are lost on reconnect
      connection.start()
        .then(() => connection.invoke('JoinOrderGroup', orderId))
        .catch(err => subscriber.error(err));

      return () => { void connection.stop(); };   // runs on unsubscribe
    });
  }
}

// order-detail.component.ts
@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [CurrencyPipe],
  template: `
    @if (detail(); as d) {
      <h2>Order {{ d.order.id }}: {{ liveStatus() ?? d.order.status }}</h2>
      @if (d.invoice) {
        <p>Invoice: {{ d.invoice.amount | currency }} ({{ d.invoice.paid ? 'paid' : 'unpaid' }})</p>
      } @else {
        <p>Billing information is temporarily unavailable.</p>
      }
    } @else {
      <p>Loading...</p>
    }
  `,
})
export class OrderDetailComponent {
  private http = inject(HttpClient);
  private realtime = inject(OrderRealtimeService);

  id = input.required<number>();   // bound from the route with withComponentInputBinding()

  detail = toSignal(toObservable(this.id).pipe(
    switchMap(id => this.http.get<OrderDetailViewModel>(`${environment.apiUrl}/bff/order-detail/${id}`))));

  liveStatus = toSignal(toObservable(this.id).pipe(
    switchMap(id => this.realtime.watch(id))));
}
```
```text
Screen at first load:   Order 5: Confirmed      Invoice: $250.00 (unpaid)
After a Service Bus event reaches the hub:   Order 5: Shipped
```
**Why it matters:** The component knows two URLs and two message shapes. It does not know about Service Bus, Order service or Billing service.

### Example 5 — React: the same screen with two small hooks
For React, one hook loads data from the BFF and cancels stale requests. A second hook handles the SignalR connection for one order.
```tsx
import { useEffect, useState } from 'react';
import { HubConnectionBuilder } from '@microsoft/signalr';

const API_BASE = import.meta.env.VITE_API_URL;
const HUB_URL = import.meta.env.VITE_REALTIME_URL;

interface OrderDetail {
  order: { id: number; status: string; total: number };
  stock: { available: boolean; quantity: number } | null;
  invoice: { amount: number; paid: boolean } | null;
}

function useOrderDetail(id: number) {
  const [data, setData] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError(null);

    fetch(`${API_BASE}/bff/order-detail/${id}`, { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<OrderDetail>;
      })
      .then(setData)
      .catch((e: Error) => { if (e.name !== 'AbortError') setError(e.message); });

    return () => controller.abort();   // user navigated to another order
  }, [id]);

  return { data, error };
}

function useOrderStatus(orderId: number) {
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    const connection = new HubConnectionBuilder().withUrl(HUB_URL).withAutomaticReconnect().build();
    connection.on('OrderStatusChanged', (s: string) => setStatus(s));
    connection.onreconnected(() => connection.invoke('JoinOrderGroup', orderId));
    connection.start()
      .then(() => connection.invoke('JoinOrderGroup', orderId))
      .catch(err => console.warn('SignalR start failed', err));

    return () => { void connection.stop(); };
  }, [orderId]);

  return status;
}

export function OrderDetailPage({ id }: { id: number }) {
  const { data, error } = useOrderDetail(id);
  const liveStatus = useOrderStatus(id);

  if (error) return <p role="alert">Could not load the order ({error}).</p>;
  if (!data) return <p>Loading...</p>;

  return (
    <section>
      <h2>Order {data.order.id}: {liveStatus ?? data.order.status}</h2>
      {data.invoice
        ? <p>Invoice: {data.invoice.amount.toFixed(2)} ({data.invoice.paid ? 'paid' : 'unpaid'})</p>
        : <p>Billing information is temporarily unavailable.</p>}
    </section>
  );
}
```
**Why it matters:** The cleanup functions matter. They stop stale requests and close the WebSocket, so switching orders does not leak connections or show old data.

### Practice
1. In Example 1, what does the client receive if the inventory service is down?
   **Answer:** `200 OK` with `"stock": null`. The `Optional` helper logs a warning and returns `null`, and the order and invoice data are still returned.
2. Implement `IOrderAccess` for an EF Core `Orders` table that has a `CustomerId` column.
   **Answer:**
   ```csharp
   public class OrderAccess(AppDbContext db) : IOrderAccess
   {
       public Task<bool> UserOwnsOrderAsync(string userId, int orderId) =>
           db.Orders.AnyAsync(o => o.Id == orderId && o.CustomerId == userId);
   }
   ```
3. Why does the hub setup use `accessTokenFactory` and `?access_token=` instead of an `Authorization` header?
   **Answer:** The browser WebSocket API cannot set custom headers. SignalR sends the token in the query string, and the server must read it in `OnMessageReceived`.
<!-- examples:end -->
