<!-- part: Scenarios & challenges -->
# Microservice Realtime flow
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
# Build stage
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY ["OrderService.csproj", "./"]
RUN dotnet restore
COPY . .
RUN dotnet publish -c Release -o /app/publish

# Runtime stage (Smaller image)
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
