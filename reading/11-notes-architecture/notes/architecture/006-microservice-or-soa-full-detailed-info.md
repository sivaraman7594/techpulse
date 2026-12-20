<!-- part: Complete guides -->
# Microservice or SOA full detailed info
> From your notes · System Design Interview · updated 5 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Enterprise microservices in .NET for a 10,000+ requests-per-second e-commerce platform: draw service boundaries with DDD bounded contexts, give each service its own data, and use aggregates and domain events to keep consistency inside a boundary.

```mermaid
flowchart LR
    GW["API Gateway"] --> CAT["Catalog service"]
    GW --> ORD["Order service"]
    GW --> INV["Inventory service"]
    CAT --- CDB[("Catalog DB")]
    ORD --- ODB[("Order DB")]
    INV --- IDB[("Inventory DB")]
    ORD -->|"OrderCreated event"| BUS["Message broker"]
    BUS --> INV
```

### Key points
- **Distributed monolith**: chatty services with shared data are the worst outcome.
- **Bounded context**: the same real-world thing (Product) is modeled differently per service.
- **No shared tables or DTO libraries**: a shared schema couples every deployment.
- **Anti-Corruption Layer**: translates another context's model so it does not leak in.
- **Aggregate root**: enforces invariants and is the unit of transaction.
- **Rich domain model**: behavior methods like MarkAsPaid, not just setters.
- **Domain events**: the aggregate raises events that other services react to.

### Quick example
```csharp
var order = new Order(userId, items);   // throws DomainException if items is empty
order.MarkAsPaid();                     // allowed only when Status == Pending
// order.MarkAsPaid() again -> DomainException "Only pending orders can be paid."
// order now holds OrderCreatedEvent and OrderPaidEvent to dispatch
```

> [!TIP]
> Justify boundaries by data ownership and change frequency, not by technical layers.
<!-- visual:end -->

As a Senior Architect, I will skip the basic definitions and dive straight into the **implementation patterns, infrastructure specifics, and distributed system complexities** required to build an enterprise-grade scalable system in .NET Core.

We will design a **Distributed E-Commerce Platform** handling 10,000+ requests per second.

---

### Section 1: Domain-Driven Design (DDD) & Service Boundaries

The biggest failure in microservices is drawing the wrong boundaries. If your services are "chatty," you have built a "Distributed Monolith," which is the worst architecture possible.

#### The Problem: Bounded Contexts & Data Ownership
**Scenario:** The `Product` entity exists in both the **Catalog Service** (name, description, price) and the **Inventory Service** (stock count, warehouse location).
**Mistake:** Creating a shared `Product` table or a shared library `Common.DTOs.Product` used by everyone.
**Consequence:** A change to the Product schema breaks every service.

#### Architectural Solution: Bounded Contexts & ACL (Anti-Corruption Layer)
Each service owns its own data model.
1.  **Catalog Context:** `Product` (Id, Name, Price).
2.  **Inventory Context:** `StockItem` (Id, ProductId, Quantity). *Note: It only references the ID, not the name.*

#### Deep Implementation: Domain Modeling with Aggregates
We use **Aggregates** to ensure transactional consistency within a boundary.

```csharp
// OrderService - Domain Layer
// The Order Aggregate Root ensures invariants are met.
public class Order : IAggregateRoot
{
    public Guid Id { get; private set; }
    public OrderStatus Status { get; private set; }
    private readonly List<OrderItem> _items = new();
    public IReadOnlyCollection<OrderItem> Items => _items.AsReadOnly();

    // Constructor ensures the Order is never created in an invalid state
    public Order(Guid userId, List<OrderItemDto> items)
    {
        if (!items.Any()) throw new DomainException("Order must have items.");
        
        Id = Guid.NewGuid();
        Status = OrderStatus.Pending;
        // Domain Logic inside Entity, not in "Manager" classes
        _items = items.Select(i => new OrderItem(i.ProductId, i.Quantity, i.Price)).ToList();
        
        // Raise Event for other services
        AddDomainEvent(new OrderCreatedEvent(Id, userId));
    }

    // Behavior method - not just setters
    public void MarkAsPaid()
    {
        if (Status != OrderStatus.Pending) 
            throw new DomainException("Only pending orders can be paid.");
        
        Status = OrderStatus.Paid;
        AddDomainEvent(new OrderPaidEvent(Id));
    }
}
```

---

### Section 2: Distributed Transactions & Data Consistency

In a monolith, you use `TransactionScope`. In microservices, this is an anti-pattern (locking resources across networks).

#### The Problem: The 2-Phase Commit (2PC) Failure
**Scenario:** User places an order. We need to:
1. Save Order in DB.
2. Deduct Stock in Inventory DB.
3. Charge Payment.

If Payment fails, the Order is saved, but Stock is deducted. Data is corrupted.

#### Architectural Solution: The SAGA Pattern (Choreography vs. Orchestration)
For complex flows, we use **SAGA Orchestration**. A central orchestrator tells services what to do and handles compensation.

**Implementation: MassTransit State Machine (Automatonymous)**

```csharp
// OrderStateMachine.cs
public class OrderStateMachine : MassTransitStateMachine<OrderStateInstance>
{
    public State Submitted { get; private set; }
    public State StockReserved { get; private set; }
    public State Completed { get; private set; }
    public State Faulted { get; private set; }

    public OrderStateMachine()
    {
        InstanceState(x => x.CurrentState);

        // Initially: When OrderSubmitted event happens -> Transition to Submitted
        Initially(
            When(OrderSubmitted)
                .SendAsync(context => new ReserveStockCommand(context.Instance.OrderId, context.Instance.Items))
                .TransitionTo(Submitted)
        );

        // During Submitted: If StockReserved -> Call Payment
        During(Submitted,
            When(StockReserved)
                .SendAsync(context => new ProcessPaymentCommand(context.Instance.OrderId, context.Instance.Total))
                .TransitionTo(StockReserved),
            
            // If StockFailed -> Compensate (Cancel Order)
            When(StockReservationFailed)
                .SendAsync(context => new CancelOrderCommand(context.Instance.OrderId))
                .TransitionTo(Faulted)
        );

        // During StockReserved: If Payment Success -> Complete
        During(StockReserved,
            When(PaymentProcessed)
                .TransitionTo(Completed)
                .Finalize(),
            
            // If Payment Failed -> Compensate (Release Stock)
            When(PaymentFailed)
                .SendAsync(context => new ReleaseStockCommand(context.Instance.OrderId))
                .TransitionTo(Faulted)
        );
    }
}
```

#### Critical Deep Dive: The Outbox Pattern
**Problem:** You save the Order to the DB, but RabbitMQ is down. The message `OrderCreated` is lost. Other services never know the order exists.
**Solution:**
1. Save the Order and the Message (Outbox record) in the **same database transaction**.
2. A background worker polls the Outbox table and pushes messages to the queue.
3. This guarantees "At Least Once" delivery.

---

### Section 3: Advanced Communication & Performance

#### Problem: The N+1 Query Problem in Microservices
**Scenario:** The UI needs to display a list of 20 Orders. For each order, it needs User details.
1. Frontend calls `OrderService`.
2. OrderService calls `UserService` 20 times (loop).
This kills performance.

#### Solution A: API Composition (Aggregator Pattern)
Create a specialized `MobileBFF` (Backend for Frontend) service that fetches data and merges it.

```csharp
// BFF/Aggregator Service
public class OrderAggregator
{
    private readonly IOrderServiceClient _orderClient;
    private readonly IUserServiceClient _userClient;

    public async Task<List<OrderSummaryDto>> GetOrders(Guid userId)
    {
        // 1. Fetch Orders
        var orders = await _orderClient.GetOrdersForUser(userId);

        // 2. Batch User Data (Don't call one by one)
        var userIds = orders.Select(o => o.UserId).Distinct();
        var users = await _userClient.GetUsersBatch(userIds);

        // 3. Join in memory
        return orders.Select(o => new OrderSummaryDto 
        { 
            Id = o.Id, 
            UserName = users.FirstOrDefault(u => u.Id == o.UserId)?.Name 
        }).ToList();
    }
}
```

#### Solution B: gRPC for Inter-Service Communication
REST/JSON is text-based and slow for internal traffic.
**Why gRPC?**
*   Uses Protobuf (Binary) - 60-80% smaller payload.
*   Uses HTTP/2 - Multiplexing (multiple requests over one TCP connection).
*   Strongly typed contracts (`.proto` files).

**.NET Implementation:**
```csharp
// Protos/greet.proto
service OrderService {
  rpc GetOrder (OrderRequest) returns (OrderReply);
}

// OrderServiceImpl.cs
public class OrderServiceImpl : OrderService.OrderServiceBase
{
    public override async Task<OrderReply> GetOrder(OrderRequest request, ServerCallContext context)
    {
        // Direct call, no JSON serialization overhead
        return new OrderReply { Id = request.Id, Name = "Laptop" };
    }
}
```

---

### Section 4: Scalability & Resilience Engineering

#### Problem: Thundering Herd & Cascading Failures
**Scenario:** `PaymentService` crashes. `OrderService` keeps trying to connect, holding open threads. `OrderService` runs out of threads and crashes. The whole system collapses.

#### Solution: The Bulkhead Isolation Pattern
Limit the resources dedicated to calling external services.

**Implementation: Polly Advanced**
```csharp
services.AddHttpClient<IPaymentService, PaymentService>()
    // 1. Timeout: Don't wait forever
    .AddPolicyHandler(Policy.TimeoutAsync<HttpResponseMessage>(10)) 

    // 2. Bulkhead: Limit concurrent calls
    .AddPolicyHandler(Policy.BulkheadAsync<HttpResponseMessage>(
        maxParallelization: 20,  // Only 20 calls at once
        maxQueuingActions: 10    // 10 wait in queue, rest fail fast
    ))

    // 3. Circuit Breaker: Stop calling if it's broken
    .AddPolicyHandler(Policy.Handle<HttpRequestException>()
        .CircuitBreakerAsync(
            exceptionsAllowedBeforeBreaking: 5, 
            durationOfBreak: TimeSpan.FromSeconds(30)
        )
    );
```

#### Solution: Caching Strategy (Redis)
**Scenario:** Product details are read 1000x more than written.
**Architecture:** Cache-Aside Pattern with **Dogpile Protection** (preventing multiple threads from hitting the DB when the cache expires simultaneously).

```csharp
public class CachedProductRepository
{
    private readonly IDatabase _redis;
    private readonly IProductRepository _db;

    public async Task<Product> GetProduct(int id)
    {
        string key = $"product:{id}";
        
        // Try get from Redis
        var cached = await _redis.StringGetAsync(key);
        if (!cached.IsNullOrEmpty) return JsonSerializer.Deserialize<Product>(cached);

        // Lock mechanism to prevent Dogpile
        using (await _lockProvider.AcquireLockAsync(key))
        {
            // Double check cache inside lock
            cached = await _redis.StringGetAsync(key);
            if (!cached.IsNullOrEmpty) return Deserialize(cached);

            var product = await _db.GetProductAsync(id);
            
            // Set with sliding expiration
            await _redis.StringSetAsync(key, JsonSerializer.Serialize(product), 
                TimeSpan.FromMinutes(10));
            
            return product;
        }
    }
}
```

---

### Section 5: Deployment & Infrastructure (Kubernetes)

#### Problem: Service Discovery & Config Management
When OrderService scales to 5 pods, how does InventoryService know their IPs? Hardcoding is impossible.

#### Solution: Kubernetes Service Discovery & Helm
In .NET Core, we use `Microsoft.Extensions.Http.Polly` and K8s DNS.
When calling Inventory Service:
`http://inventory-service` -> K8s DNS resolves this to the ClusterIP which load balances across the pods.

#### Deep Dive: Zero-Downtime Deployments
**Problem:** You deploy a new version of OrderService. Existing requests in flight fail with 502 Bad Gateway.

**Solution: Graceful Shutdown in .NET Core**
.NET Core handles `SIGTERM` from K8s.

```csharp
// Program.cs
var builder = WebApplication.CreateBuilder(args);

// This ensures K8s waits for existing requests to finish
builder.WebHost.ConfigureKestrel(options =>
{
    // K8s sends SIGTERM, app stops accepting new requests
    // but waits for active requests to complete based on shutdown timeout.
});

var app = builder.Build();

// Health Checks are CRITICAL for K8s
app.MapHealthChecks("/healthz");

app.Run();
```

**K8s Probe Configuration:**
```yaml
livenessProbe:
  httpGet:
    path: /healthz
    port: 80
  initialDelaySeconds: 10
readinessProbe: # Only send traffic when this is true
  httpGet:
    path: /healthz
    port: 80
  initialDelaySeconds: 5
```

### Section 6: Observability (The "Black Box" Problem)

In microservices, you cannot debug by attaching a breakpoint. You need **Distributed Tracing**.

**Architecture:** OpenTelemetry (Standard) + Jaager/Zipkin.
**Implementation:**
1. Propagate `TraceId` in HTTP Headers (`W3C-TraceContext`).
2. Middleware in .NET Core extracts this ID and sets it in the `Activity` context.

```csharp
// Program.cs
builder.Services.AddOpenTelemetry()
    .WithTracing(b => b
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddSource("MassTransit") // Crucial for messaging tracing
        .AddJaegerExporter() // Sends to Jaeger backend
    );
```

This allows you to see a visual graph:
`Client -> Gateway(20ms) -> OrderService(50ms) -> [DB: 10ms] -> RabbitMQ(5ms) -> InventoryService(30ms)`.

If a request takes 5 seconds, the trace instantly shows that `InventoryService` is the bottleneck.
