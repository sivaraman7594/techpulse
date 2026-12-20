<!-- part: Complete guides -->
# Frontend Integration (React & Angular) With Clean Architecture, Microservices & (Claude)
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

# 1. The Core Problem This Guide Solves

Your architecture guide covers how .NET Core services are structured internally (Clean Architecture) and how they talk to EACH OTHER (Microservices + EDA). None of that changes what a BROWSER can do — a browser can only make HTTP calls and open WebSocket-like connections; it CANNOT subscribe to an Azure Service Bus topic or call a gRPC service directly. So the real question this guide answers is: **given a sophisticated, possibly-distributed .NET Core backend, what does the frontend actually connect to, and who bridges the gap?**

---

# 2. Frontend + Clean Architecture Backend — The Simplest Case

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

# 3. Frontend + Microservices — Why You Need a Middle Layer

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

# 4. Frontend + Event-Driven Backend — Bridging Server Events to the Browser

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

# 5. Comparing the Implementation Approaches — Full Pros/Cons

| Approach | Pros | Cons | Best For |
|---|---|---|---|
| Direct multi-service calls from frontend | No extra backend component to build | Tight coupling to backend topology, CORS everywhere, multiple round trips, duplicated cross-cutting logic | Never recommended beyond a trivial prototype |
| API Gateway only (APIM) | Single origin, centralized auth/rate-limiting | Doesn't solve data aggregation for multi-service screens | Simple routing/security needs, few multi-service screens |
| BFF (dedicated aggregation service) | Tailored responses per UI, hides backend topology, one call per screen | Another service to build/deploy/maintain | Most real-world microservices + non-trivial UI |
| GraphQL Federation | Maximum flexibility, client controls exact shape | Higher complexity, different caching model, steeper learning curve | Many evolving screens/clients, mature teams |
| SignalR bridge for real-time | True live updates from backend events to browser | Needs a dedicated real-time gateway service, connection scaling considerations | Any live-update requirement from an event-driven backend |

---

# 6. Full Configuration Example — Angular/React Talking to a BFF Behind API Management, With Real-Time Updates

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
