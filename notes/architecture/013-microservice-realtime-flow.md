<!-- part: Microservices & Event-Driven Systems -->
# Microservice Real-Time Flow — Scalability Patterns, Gateway & Deployment
> From your notes · System Design Interview · updated 5 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Start as a modular monolith and split into microservices only when a module needs independent scaling; then apply database-per-service, CQRS, async messaging and sagas to cope with distribution.

```mermaid
flowchart LR
    C["React / Angular"] --> GW["API Gateway: YARP or Ocelot"]
    GW --> ID["Identity service"]
    GW --> CA["Catalog service"]
    GW --> OR["Ordering service"]
    GW --> BA["Basket service"]
    CA --- PG[("PostgreSQL")]
    OR --- SQ[("SQL Server")]
    BA --- RE[("Redis")]
    OR -->|"events"| BUS["RabbitMQ or Service Bus"]
```

### Key points
- **Modular monolith first**: premature microservices add transactions and deployment overhead.
- **Split by need**: extract Search or Payments when they need separate scaling or tech.
- **Database per service**: pick the store that fits (PostgreSQL, Redis, SQL Server).
- **CQRS**: normalized write model, denormalized read model in Elasticsearch or Redis.
- **Event-synced reads**: a product update event refreshes the read model.
- **Message broker**: Order does not fail just because Email is down.
- **Saga**: replaces distributed transactions with compensating steps.
- **Gateway**: one entry point for clients.

### Quick example
```csharp
// Saga idea: orchestrate steps, compensate on failure
try
{
    await inventory.ReserveAsync(orderId);   // step 1
    await payment.ChargeAsync(orderId);      // step 2
}
catch
{
    await inventory.ReleaseAsync(orderId);   // compensation
    await orders.CancelAsync(orderId);       // final state: Cancelled
}
```

> [!TIP]
> Defend the modular monolith answer; saying "always microservices" signals inexperience.
<!-- visual:end -->

Designing and developing a scalable application using .NET Core with a Service-Oriented Architecture (SOA) or Microservices architecture is a significant undertaking. As a Senior Architect, I divide this into **Architecture Design**, **Scalability Patterns**, **Challenges & Solutions**, and **Implementation**.

We will use a **Large-Scale E-Commerce System** as our real-world scenario.

---

### Part 1: Architecture Design (The Blueprint)

#### 1. Monolith vs. Microservices Decision
*   **Scenario:** You are building a startup e-commerce app.
*   **Problem:** Premature decomposition into microservices leads to high complexity (distributed transactions, deployment overhead) for a small team.
*   **Architect's Solution: The Modular Monolith.**
    Start with a Monolith designed with Modular boundaries (Clean Architecture). Break out into Microservices only when a specific module (e.g., "Search" or "Payments") requires independent scaling or distinct technology.

#### 2. High-Level Architecture Diagram
For our scalable system, we assume we have split into core domains:
*   **Identity Service:** Auth (OAuth/OIDC).
*   **Catalog Service:** Product info (Read-heavy).
*   **Ordering Service:** Orders (Write-heavy, complex logic).
*   **Basket Service:** Redis-backed temporary storage.

**The Flow:**
`Client (React/Angular)` $\leftrightarrow$ `API Gateway (YARP/Ocelot)` $\leftrightarrow$ `Microservices` $\leftrightarrow$ `Databases`

---

### Part 2: Core Scalability Patterns in .NET Core

To achieve scalability, we must address State, Data, and Communication.

#### 1. Database Per Service Pattern
**Concept:** Never share a database between microservices.
*   **Catalog Service** uses PostgreSQL (optimised for JSONB/Full-text search).
*   **Basket Service** uses Redis (Key-Value, fast access).
*   **Order Service** uses SQL Server (Relational, ACID transactions).

**Why?** If services share a DB, a schema change in Service A breaks Service B. This creates tight coupling.

#### 2. CQRS (Command Query Responsibility Segregation)
**Scenario:** The "Product Search" page gets 1000 requests per second, but the "Update Product" page gets 5 requests per hour.
**Solution:** Separate Read and Write models.
*   **Write Model:** Normalized tables (SQL Server).
*   **Read Model:** Denormalized view in Elasticsearch or Redis for fast querying.
*   **Sync:** When a product is updated, an event updates the Read Model.

#### 3. Asynchronous Messaging (Event Bus)
**Problem:** The "Order Service" needs to notify the "Inventory Service" and "Email Service" that an order was placed. If we use HTTP calls, and Email Service is down, the order fails.
**Solution:** Use a Message Broker (RabbitMQ / Azure Service Bus).

<!-- visual:start -->
> [!NOTE]
> Visual: the Order service publishes one event; the broker delivers it to Inventory and Email independently, so an Email outage does not fail the order.

```mermaid
sequenceDiagram
    participant O as Order service
    participant B as Broker
    participant I as Inventory service
    participant E as Email service
    O->>B: Publish OrderPlaced
    O-->>O: Order saved, respond to user
    B->>I: Deliver event
    B-->>E: Held until Email recovers
    E->>B: Consumes later
```
<!-- visual:end -->

---

### Part 3: Challenges & Solutions (The "Hard" Parts)

Here are the specific distributed system problems and their .NET Core implementations.

#### Challenge A: Distributed Transactions (SAGA Pattern)
**Scenario:** A user buys an item.
1. Order Service creates an order.
2. Inventory Service deducts stock.
3. Payment Service charges the card.

If step 3 fails, steps 1 and 2 must be rolled back. You cannot use a standard SQL Transaction across three different databases.

**Solution: SAGA Pattern (Orchestration)**
Create an `OrderSagaOrchestrator` that manages the state flow.

**Code Concept (MassTransit Library):**
```csharp
// Define the State Machine
public class OrderStateMachine : MassTransitStateMachine<OrderState>
{
    public State Submitted { get; private set; }
    public State StockReserved { get; private set; }
    public State Completed { get; private set; }
    public State Faulted { get; private set; }

    public OrderStateMachine()
    {
        Initially(
            When(SubmitOrder)
                .TransitionTo(Submitted)
                .SendAsync(context => new ReserveStockCommand(context.Instance.OrderId))
        );

        During(Submitted,
            When(StockReserved)
                .TransitionTo(StockReserved)
                .SendAsync(context => new ProcessPaymentCommand(context.Instance.OrderId)),
            When(StockReservationFailed)
                .TransitionTo(Faulted)
                .SendAsync(context => new CancelOrderCommand(context.Instance.OrderId)) // Compensating Action
        );
    }
}
```
**Architect's Note:** This ensures "Eventual Consistency." The system might be inconsistent for a few seconds (money deducted but stock not yet updated), but eventually reaches a consistent state.

#### Challenge B: Resilience (Handling Failures)
**Scenario:** The "Basket Service" is down. The user tries to add an item. The whole app shouldn't crash.
**Solution:** Implement Retry and Circuit Breaker patterns using **Polly**.

**Code Implementation (.NET Core HttpClientFactory):**
```csharp
// Program.cs
builder.Services.AddHttpClient<ICatalogService, CatalogService>(client =>
{
    client.BaseAddress = new Uri("https://catalog.api");
})
// Add Resilience Pipeline
.AddTransientHttpErrorPolicy(p => p.WaitAndRetryAsync(3, _ => TimeSpan.FromSeconds(2))) // Retry 3 times
.AddTransientHttpErrorPolicy(p => p.CircuitBreakerAsync(5, TimeSpan.FromSeconds(30))); // Break circuit after 5 failures
```
*   **Result:** If the Catalog service is unresponsive, the client stops trying for 30 seconds, preventing resource exhaustion.

#### Challenge C: Distributed Tracing (Observability)
**Problem:** A request goes: `Gateway -> Order -> RabbitMQ -> Inventory`. Where is the bottleneck? How do we debug this?
**Solution:** Distributed Tracing with **OpenTelemetry** and tools like **Jaeger** or **Zipkin**.

**Implementation:**
```csharp
// Program.cs
builder.Services.AddOpenTelemetry()
    .WithTracing(b => b
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddMassTransitInstrumentation()
        .AddZipkinExporter() // Sends data to visualization tool
    );
```
Every request gets a `TraceId`. You can search this ID and see the timeline of every microservice interaction.

---

### Part 4: API Gateway & Security

#### 1. API Gateway Pattern
Instead of exposing 10 microservices to the internet, expose one Gateway.
*   **Routing:** Direct `/api/orders` to Order Service.
*   **Rate Limiting:** Limit requests per user.
*   **Aggregation:** Combine data from Basket + Catalog services into one response for the mobile app.

**.NET Core Solution:** Use **YARP (Yet Another Reverse Proxy)**.

```json
// appsettings.json
"ReverseProxy": {
  "Routes": {
    "order-route": {
      "ClusterId": "order-cluster",
      "Match": {
        "Path": "api/orders/{**catch-all}"
      }
    }
  },
  "Clusters": {
    "order-cluster": {
      "Destinations": {
        "destination1": { "Address": "https://order-service:5001" }
      }
    }
  }
}
```

#### 2. Security (Token Management)
**Scenario:** Microservices need to know who the user is, but we don't want to implement login logic in every service.
**Solution:** OAuth2 / OpenID Connect (IdentityServer or Auth0).
1.  Client logs in to Identity Service -> Receives JWT.
2.  Client calls Gateway with JWT.
3.  Gateway validates Token.
4.  Gateway passes `UserId` in a custom header (`X-User-Id`) downstream to microservices.

---

### Part 5: Deployment & Infrastructure (Containerization)

Scalability is not just code; it is infrastructure.

#### 1. Containerization (Docker)
Every microservice is a Docker Image.
**Optimizations:**
*   Use multi-stage builds to keep images small.
*   Run as non-root user for security.

```dockerfile
# Microservice Real-Time Flow — Scalability Patterns, Gateway & Deployment
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY ["OrderService.csproj", "./"]
RUN dotnet restore
COPY . .
RUN dotnet publish -c Release -o /app/publish

# Microservice Real-Time Flow — Scalability Patterns, Gateway & Deployment
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
EXPOSE 80
ENTRYPOINT ["dotnet", "OrderService.dll"]
```

#### 2. Orchestrator (Kubernetes)
For true scalability, you run these containers in Kubernetes (K8s).
*   **Horizontal Pod Autoscaler (HPA):** If CPU usage > 70%, spin up 2 more instances of the Order Service.
*   **Service Discovery:** Services find each other by name (`http://catalog-service`) inside the cluster, not by IP.

---

### Part 6: Complete Flow Scenario

**Scenario: User places an order.**

1.  **Client:** Sends `POST /api/orders` with JWT token.
2.  **Gateway (YARP):** Validates JWT. Routes request to `Order Service`.
3.  **Order Service:**
    *   Checks data integrity.
    *   Starts a **SAGA Transaction**.
    *   Publishes `OrderCreated` event to RabbitMQ.
    *   Returns `202 Accepted` to the client (Non-blocking).
4.  **RabbitMQ:** Distributes the event.
5.  **Inventory Service (Consumer):**
    *   Receives event.
    *   Checks stock.
    *   If success -> Publishes `StockReserved`.
    *   If fail -> Publishes `StockReservationFailed` (Triggers compensation).
6.  **Payment Service (Consumer):**
    *   Processes payment.
    *   Publishes `PaymentSuccess`.
7.  **Order Service (Consumer):**
    *   Updates Order Status to "Confirmed".
    *   Sends SignalR notification to Client UI: "Order Successful".

### Senior Architect Summary Checklist

If you are building this, here is your checklist:
1.  **Domain Driven Design:** Define Bounded Contexts clearly.
2.  **Communication:** HTTP for external/sync, RabbitMQ/Service Bus for internal/async.
3.  **Data:** Separate Databases. No distributed joins.
4.  **Resilience:** Polly is mandatory for all HTTP clients.
5.  **Observability:** OpenTelemetry + ELK Stack (Elasticsearch, Logstash, Kibana).
6.  **CI/CD:** Automated pipelines to build Docker images and deploy to K8s.

This architecture ensures that if your "Catalog Service" crashes or scales up, it has zero impact on the stability of your "Order Service." This is the essence of scalable SOA.

<!-- examples:start -->
## More examples & practice

The note gives the ideas (saga, Polly, tracing, gateway, containers) with short sketches. These examples are fuller, current versions: a complete MassTransit saga with compensation, the .NET 8 resilience pipeline, OpenTelemetry with OTLP, a YARP gateway that protects the user header, and the container and Kubernetes files.

### Example 1 — Scenario: payment fails after stock was reserved (full saga with compensation)
**Problem:** the order is created, stock is reserved, then the card is declined. Stock must go back and the order must end as cancelled. The sketch in the note names a state `StockReserved` and an event `StockReserved` too, which does not compile. Here the states and events have different names.
```csharp
using MassTransit;

// ---- State stored by the saga
public class OrderState : SagaStateMachineInstance
{
    public Guid CorrelationId { get; set; }      // = OrderId
    public string CurrentState { get; set; } = "";
}

// ---- Messages (every message carries the OrderId)
public record OrderSubmitted(Guid OrderId);
public record StockReserved(Guid OrderId);
public record StockReservationFailed(Guid OrderId);
public record PaymentSucceeded(Guid OrderId);
public record PaymentFailed(Guid OrderId);

public record ReserveStock(Guid OrderId);
public record ReleaseStock(Guid OrderId);
public record ChargePayment(Guid OrderId);
public record ConfirmOrder(Guid OrderId);
public record CancelOrder(Guid OrderId);

public class OrderStateMachine : MassTransitStateMachine<OrderState>
{
    public State AwaitingStock { get; private set; } = null!;
    public State AwaitingPayment { get; private set; } = null!;
    public State Cancelled { get; private set; } = null!;

    public Event<OrderSubmitted> Submitted { get; private set; } = null!;
    public Event<StockReserved> StockOk { get; private set; } = null!;
    public Event<StockReservationFailed> StockFailed { get; private set; } = null!;
    public Event<PaymentSucceeded> PaymentOk { get; private set; } = null!;
    public Event<PaymentFailed> PaymentDeclined { get; private set; } = null!;

    public OrderStateMachine()
    {
        InstanceState(x => x.CurrentState);

        Event(() => Submitted,       e => e.CorrelateById(c => c.Message.OrderId));
        Event(() => StockOk,         e => e.CorrelateById(c => c.Message.OrderId));
        Event(() => StockFailed,     e => e.CorrelateById(c => c.Message.OrderId));
        Event(() => PaymentOk,       e => e.CorrelateById(c => c.Message.OrderId));
        Event(() => PaymentDeclined, e => e.CorrelateById(c => c.Message.OrderId));

        Initially(
            When(Submitted)
                .Publish(c => new ReserveStock(c.Saga.CorrelationId))
                .TransitionTo(AwaitingStock));

        During(AwaitingStock,
            When(StockOk)
                .Publish(c => new ChargePayment(c.Saga.CorrelationId))
                .TransitionTo(AwaitingPayment),
            When(StockFailed)
                .Publish(c => new CancelOrder(c.Saga.CorrelationId))
                .TransitionTo(Cancelled));

        During(AwaitingPayment,
            When(PaymentOk)
                .Publish(c => new ConfirmOrder(c.Saga.CorrelationId))
                .Finalize(),
            When(PaymentDeclined)
                .Publish(c => new ReleaseStock(c.Saga.CorrelationId))   // compensation for step 1
                .Publish(c => new CancelOrder(c.Saga.CorrelationId))
                .TransitionTo(Cancelled));

        SetCompletedWhenFinished();
    }
}

// Program.cs (use EF Core or Redis repository in production; in-memory is for demos and tests)
builder.Services.AddMassTransit(x =>
{
    x.AddSagaStateMachine<OrderStateMachine, OrderState>().InMemoryRepository();
    x.UsingRabbitMq((ctx, cfg) =>
    {
        cfg.Host(builder.Configuration["RabbitMq:Host"]);
        cfg.ConfigureEndpoints(ctx);
    });
});
```
```text
OrderSubmitted      -> state AwaitingStock   | publishes ReserveStock
StockReserved       -> state AwaitingPayment | publishes ChargePayment
PaymentFailed       -> state Cancelled       | publishes ReleaseStock + CancelOrder
```
**Outcome:** no distributed transaction was used. Each service did a local change, and the saga undid the stock change with a compensating message.

> [!TIP]
> Consumers of `ReserveStock`, `ReleaseStock` and `ChargePayment` must be idempotent, because message brokers deliver "at least once".

### Example 2 — Scenario: Catalog is slow, and the Basket page must still respond
**Problem:** every call to Catalog hangs for 30 seconds during an outage, threads pile up and the whole gateway slows down. The note uses `AddTransientHttpErrorPolicy`, which is the older Polly v7 style. In .NET 8 use the resilience handler with Polly v8, which lets you order the steps explicitly.
```csharp
using Microsoft.Extensions.Http.Resilience;
using Polly;
using Polly.CircuitBreaker;

builder.Services
    .AddHttpClient<ICatalogClient, CatalogClient>(c =>
        c.BaseAddress = new Uri(builder.Configuration["Services:Catalog"]!))
    .AddResilienceHandler("catalog", pipeline =>
    {
        // outermost first
        pipeline.AddTimeout(TimeSpan.FromSeconds(8));                       // whole operation

        pipeline.AddRetry(new HttpRetryStrategyOptions
        {
            MaxRetryAttempts = 3,
            Delay = TimeSpan.FromMilliseconds(300),
            BackoffType = DelayBackoffType.Exponential,
            UseJitter = true                                                // avoids synchronized retries
        });

        pipeline.AddCircuitBreaker(new HttpCircuitBreakerStrategyOptions
        {
            SamplingDuration = TimeSpan.FromSeconds(30),
            FailureRatio = 0.5,
            MinimumThroughput = 5,
            BreakDuration = TimeSpan.FromSeconds(30)
        });

        pipeline.AddTimeout(TimeSpan.FromSeconds(2));                       // each single attempt
    });

// Basket endpoint: degrade gracefully instead of failing
app.MapGet("/basket/{userId}", async (string userId, IBasketStore baskets, ICatalogClient catalog, CancellationToken ct) =>
{
    var basket = await baskets.GetAsync(userId, ct);
    try
    {
        var products = await catalog.GetProductsAsync(basket.Select(i => i.Sku), ct);
        return Results.Ok(new { basket, products, degraded = false });
    }
    catch (BrokenCircuitException)                  // circuit is open: do not even try
    {
        return Results.Ok(new { basket, products = Array.Empty<object>(), degraded = true });
    }
});
```
```text
Catalog healthy      -> { "basket": [...], "products": [...], "degraded": false }
Catalog down 30 s+   -> after about 5 failures the circuit opens; the next calls return in milliseconds
                        { "basket": [...], "products": [], "degraded": true }
```
**Outcome:** the user can still see and edit the basket (stored in Redis), only the product names and images are missing. The failing service is also left alone to recover.

### Example 3 — Scenario: "Where did the time go?" Tracing Gateway to Order to broker to Inventory
**Problem:** a request takes 4 seconds and nobody knows which service is slow. The note's snippet uses `AddZipkinExporter` and `AddMassTransitInstrumentation`. Today the standard is OTLP, which Jaeger, Zipkin collectors, Azure Monitor and Grafana all accept, and MassTransit is traced by adding its activity source.
```csharp
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;

builder.Services.AddOpenTelemetry()
    .ConfigureResource(r => r.AddService("order-service"))
    .WithTracing(t => t
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddSource("MassTransit")                 // MassTransit publishes its own spans
        .AddOtlpExporter());                      // endpoint from OTEL_EXPORTER_OTLP_ENDPOINT
```
Run Jaeger locally to look at the traces:
```yaml
# docker-compose.yml
services:
  jaeger:
    image: jaegertracing/all-in-one:latest
    ports:
      - "16686:16686"     # web UI
      - "4317:4317"       # OTLP over gRPC
  order-service:
    build: ./OrderService
    environment:
      OTEL_EXPORTER_OTLP_ENDPOINT: http://jaeger:4317
```
Also put the trace id in your logs so a log line can be matched to a trace:
```csharp
app.Use(async (ctx, next) =>
{
    var traceId = System.Diagnostics.Activity.Current?.TraceId.ToString();
    using (app.Logger.BeginScope(new Dictionary<string, object?> { ["TraceId"] = traceId }))
        await next();
});
```
```text
POST /api/orders                       4010 ms
  |- order-service  POST /api/orders     120 ms
  |- order-service  publish OrderCreated   8 ms
  |- inventory-service process OrderCreated  3850 ms   <-- the slow one
       |- SQL UPDATE Stock               3790 ms
```
**Outcome:** one trace id shows the whole path, and the slow part is a stock update in Inventory, not the gateway.

### Example 4 — Scenario: protect the user header at the YARP gateway
**Problem:** the note says the gateway validates the JWT and passes `X-User-Id` downstream. If the gateway just forwards headers, a caller can send its own `X-User-Id: 1` and pretend to be someone else. The gateway must overwrite that header from the validated token.
```json
{
  "ReverseProxy": {
    "Routes": {
      "order-route": {
        "ClusterId": "order-cluster",
        "AuthorizationPolicy": "default",
        "RateLimiterPolicy": "perUser",
        "Match": { "Path": "/api/orders/{**catch-all}" }
      }
    },
    "Clusters": {
      "order-cluster": {
        "Destinations": { "d1": { "Address": "http://order-service:8080" } }
      }
    }
  }
}
```
```csharp
using System.Security.Claims;
using System.Threading.RateLimiting;
using Yarp.ReverseProxy.Transforms;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddAuthentication().AddJwtBearer();   // Authority and Audience come from configuration
builder.Services.AddAuthorization();

builder.Services.AddRateLimiter(o => o.AddPolicy("perUser", ctx =>
    RateLimitPartition.GetFixedWindowLimiter(
        ctx.User.FindFirstValue("sub") ?? "anonymous",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 100, Window = TimeSpan.FromMinutes(1) })));

builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"))
    .AddTransforms(ctx => ctx.AddRequestTransform(t =>
    {
        t.ProxyRequest.Headers.Remove("X-User-Id");                       // never trust the client's value
        var sub = t.HttpContext.User.FindFirstValue("sub");
        if (sub is not null) t.ProxyRequest.Headers.Add("X-User-Id", sub);
        return ValueTask.CompletedTask;
    }));

var app = builder.Build();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.MapReverseProxy();
app.Run();
```
```text
No token                         -> 401 from the gateway, Order service is never called
Valid token, X-User-Id: 1 sent   -> Order service receives X-User-Id = the "sub" claim of the token
101st request in a minute        -> 429 Too Many Requests
```
**Outcome:** downstream services can trust `X-User-Id` only because the network rules also block direct access to them from outside the cluster.

### Example 5 — Scenario: a container that is small and not running as root
**Problem:** the note says "run as non-root" and "multi-stage", but its Dockerfile has no `USER` line and exposes port 80, which a non-root user cannot bind. The .NET 8 images already contain a non-root user called `app` and listen on port 8080.
```dockerfile
# Build stage
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY OrderService.csproj ./
RUN dotnet restore                      # cached until the csproj changes
COPY . .
RUN dotnet publish -c Release -o /app/publish --no-restore /p:UseAppHost=false

# Runtime stage
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
USER app                                # built-in non-root user in .NET 8 images
EXPOSE 8080
ENTRYPOINT ["dotnet", "OrderService.dll"]
```
```bash
docker build -t order-service:1.0 .
docker run --rm -p 8080:8080 order-service:1.0
docker run --rm --entrypoint id order-service:1.0     # uid=1654(app) gid=1654(app)
```
**Outcome:** a smaller image with no SDK inside, a cached restore layer for fast builds, and a process that cannot write to system folders.

### Example 6 — Scenario: scale the Order service at 70% CPU
**Problem:** lunch-time traffic doubles the load. The note says HPA adds instances at 70% CPU. These are the files: the Deployment needs CPU requests (the HPA calculates the percentage from them) and health probes, so traffic only reaches pods that are ready.
```csharp
builder.Services.AddHealthChecks()
    .AddCheck("self", () => HealthCheckResult.Healthy(), tags: new[] { "live" })
    .AddSqlServer(builder.Configuration.GetConnectionString("Orders")!, tags: new[] { "ready" });  // AspNetCore.HealthChecks.SqlServer

app.MapHealthChecks("/health/live",  new HealthCheckOptions { Predicate = r => r.Tags.Contains("live") });
app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = r => r.Tags.Contains("ready") });
```
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: order-service
spec:
  replicas: 2
  selector:
    matchLabels: { app: order-service }
  template:
    metadata:
      labels: { app: order-service }
    spec:
      containers:
        - name: order-service
          image: myregistry.azurecr.io/order-service:1.0
          ports:
            - containerPort: 8080
          resources:
            requests: { cpu: 250m, memory: 256Mi }
            limits:   { memory: 512Mi }
          readinessProbe:
            httpGet: { path: /health/ready, port: 8080 }
          livenessProbe:
            httpGet: { path: /health/live, port: 8080 }
---
apiVersion: v1
kind: Service
metadata:
  name: order-service
spec:
  selector: { app: order-service }
  ports:
    - port: 80
      targetPort: 8080
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: order-service
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: order-service
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
```
```text
$ kubectl get hpa order-service
NAME            REFERENCE                  TARGETS   MINPODS   MAXPODS   REPLICAS
order-service   Deployment/order-service   85%/70%   2         10        2        <- load rises
order-service   Deployment/order-service   48%/70%   2         10        4        <- 2 new pods are ready
```
**Outcome:** other services call `http://order-service` by name (service discovery) and Kubernetes spreads the calls over all ready pods.

### Practice
1. In Example 1, what must the `PaymentFailed` message contain so the saga can find the right instance?
   **Answer:** the `OrderId`, because `CorrelateById(c => c.Message.OrderId)` matches it to the saga's `CorrelationId`.
2. A client sends `X-User-Id: 1` through the gateway of Example 4 with no token. What happens?
   **Answer:** the route requires authorization, so the gateway answers 401 and the header is never forwarded.
3. Why does the HPA in Example 6 need `resources.requests.cpu`?
   **Answer:** "70% utilization" means 70% of the requested CPU. Without a request there is nothing to compare, and the HPA shows `<unknown>`.
<!-- examples:end -->
