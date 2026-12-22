<!-- part: Architecture Fundamentals & Patterns -->
# Microservices & SOA — DDD Boundaries, Distributed Transactions & Kubernetes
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

<!-- examples:start -->
## More examples & practice

The note names an Anti-Corruption Layer, bulkheads, the N+1 problem, dogpile protection and Kubernetes probes. These examples show each one as working code, using the newer .NET 8 resilience library where it applies.

### Example 1 — An Anti-Corruption Layer between Catalog and Inventory
Catalog publishes a rich product message. Inventory only cares whether a product is sold or retired. The ACL translates the message into Inventory's own model, so Catalog's vocabulary never leaks in.
```csharp
// Inventory's OWN copy of what it reads from Catalog (no shared Common.DTOs library).
// Unknown fields such as name, price, category are simply ignored.
public record CatalogProductMessage(Guid ProductId, string Sku, bool Discontinued);

// Inventory domain: its own language
public enum StockStatus { Active, Retired }

public class StockItem
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public Guid ProductId { get; private set; }
    public string Sku { get; private set; }
    public int Quantity { get; private set; }
    public StockStatus Status { get; private set; } = StockStatus.Active;

    public StockItem(Guid productId, string sku) { ProductId = productId; Sku = sku; }
    public void Retire() => Status = StockStatus.Retired;
    public void Reactivate() => Status = StockStatus.Active;
}

// The ACL: the only class that knows both models
public class CatalogAcl(InventoryDbContext db)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task ApplyAsync(string messageBody, CancellationToken ct)
    {
        var msg = JsonSerializer.Deserialize<CatalogProductMessage>(messageBody, Json)
                  ?? throw new InvalidOperationException("Empty catalog message");

        var item = await db.StockItems.FirstOrDefaultAsync(s => s.ProductId == msg.ProductId, ct);
        if (item is null)
        {
            item = new StockItem(msg.ProductId, msg.Sku);
            db.StockItems.Add(item);
        }

        if (msg.Discontinued) item.Retire(); else item.Reactivate();   // translate "Discontinued" to "Retired"
        await db.SaveChangesAsync(ct);
    }
}
```
```text
Catalog message : {"productId":"b1...","sku":"LAP-15","name":"Laptop","price":999,"discontinued":true,"weight":2.1}
Inventory row   : StockItem(ProductId=b1..., Sku=LAP-15, Quantity=0, Status=Retired)
```
**Why it matters:** Catalog can add `weight` or rename `name` without breaking Inventory. If its contract changes in a way that matters, only the ACL is edited.

### Example 2 — Timeout, bulkhead and circuit breaker with the .NET 8 resilience library
The note uses Polly v7 `AddPolicyHandler`. In .NET 8 the recommended package is `Microsoft.Extensions.Http.Resilience`. This version also fixes a subtle problem: the old policies were applied in an order that the code did not make obvious.
```csharp
using Microsoft.Extensions.Http.Resilience;
using Polly;
using Polly.RateLimiting;

builder.Services.AddHttpClient<IPaymentService, PaymentService>(c =>
        c.BaseAddress = new Uri("http://payment-service/"))
    .AddResilienceHandler("payment", pipeline =>
    {
        // Strategies run outside-in, in the order they are added
        pipeline.AddTimeout(TimeSpan.FromSeconds(10));              // never wait forever

        pipeline.AddConcurrencyLimiter(permitLimit: 20, queueLimit: 10);   // bulkhead: 20 running, 10 waiting, rest rejected

        pipeline.AddCircuitBreaker(new HttpCircuitBreakerStrategyOptions
        {
            SamplingDuration = TimeSpan.FromSeconds(30),
            MinimumThroughput = 10,        // need at least 10 calls in the window
            FailureRatio = 0.5,            // open when half of them fail
            BreakDuration = TimeSpan.FromSeconds(30)
        });
    });

// If you just want sensible defaults (rate limiter, retry, breaker, timeouts):
builder.Services.AddHttpClient<IInventoryClient, InventoryClient>()
    .AddStandardResilienceHandler(o => o.Retry.MaxRetryAttempts = 2);
```
```text
Payment service down for 30 s:
  calls 1-10   -> HttpRequestException / timeout
  call 11      -> BrokenCircuitException (fails in microseconds, no thread held)
  after 30 s   -> one probe call; success closes the circuit
```
**Why it matters:** When Payment is down, Order Service threads are not tied up waiting. The circuit breaker makes callers fail fast so the rest of the service stays healthy.

### Example 3 — Fixing the N+1 call with a batch endpoint and a dictionary
The note says to batch the user lookup. Here are both sides: the User service endpoint and the aggregator that joins in memory.
```csharp
// UserService: one call for many ids
app.MapPost("/users/batch", async ([FromBody] Guid[] ids, UserDbContext db, CancellationToken ct) =>
{
    if (ids.Length is 0 or > 200)
        return Results.BadRequest("Send between 1 and 200 ids");

    var users = await db.Users.AsNoTracking()
        .Where(u => ids.Contains(u.Id))
        .Select(u => new UserDto(u.Id, u.Name))
        .ToListAsync(ct);

    return Results.Ok(users);
});
public record UserDto(Guid Id, string Name);

// BFF: 1 call to Orders + 1 call to Users, then a dictionary join
public class OrderAggregator(IOrderServiceClient orderClient, IUserServiceClient userClient)
{
    public async Task<List<OrderSummaryDto>> GetOrdersAsync(Guid userId, CancellationToken ct)
    {
        var orders = await orderClient.GetOrdersForUserAsync(userId, ct);

        var userIds = orders.Select(o => o.UserId).Distinct().ToArray();
        var users = (await userClient.GetUsersBatchAsync(userIds, ct)).ToDictionary(u => u.Id);   // O(1) lookups

        return orders
            .Select(o => new OrderSummaryDto(o.Id, users.TryGetValue(o.UserId, out var u) ? u.Name : null))
            .ToList();
    }
}
public record OrderSummaryDto(Guid Id, string? UserName);
```
```sql
-- What EF Core 8 sends to SQL Server for the batch call
SELECT [u].[Id], [u].[Name]
FROM [Users] AS [u]
WHERE [u].[Id] IN (SELECT [i].[value] FROM OPENJSON(@__ids_0) WITH ([value] uniqueidentifier '$') AS [i])
```
| Approach | Network calls for 20 orders |
|---|---|
| Loop calling User service per order | 1 + 20 |
| Batch call + dictionary join | 1 + 1 |

**Why it matters:** The cost no longer grows with the number of orders, and the `ToDictionary` join avoids a nested loop in memory.

### Example 4 — Dogpile protection: only one caller refills an expired cache entry
At 10,000 requests per second, a popular key that expires lets hundreds of requests hit the database at once. A per-key lock with a second cache check lets only one through.
```csharp
public class ProductCache(IDatabase redis, IProductRepository db)
{
    private static readonly ConcurrentDictionary<string, SemaphoreSlim> Locks = new();

    public async Task<Product?> GetAsync(int id, CancellationToken ct)
    {
        var key = $"product:{id}";

        var cached = await redis.StringGetAsync(key);
        if (cached.HasValue) return JsonSerializer.Deserialize<Product>((string)cached!);

        var gate = Locks.GetOrAdd(key, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(ct);
        try
        {
            // Second check: the caller before us may have already refilled the cache
            cached = await redis.StringGetAsync(key);
            if (cached.HasValue) return JsonSerializer.Deserialize<Product>((string)cached!);

            var product = await db.GetProductAsync(id, ct);
            if (product is not null)
            {
                // TTL with random jitter so many keys do not expire at the same second
                var ttl = TimeSpan.FromMinutes(10) + TimeSpan.FromSeconds(Random.Shared.Next(0, 120));
                await redis.StringSetAsync(key, JsonSerializer.Serialize(product), ttl);
            }
            return product;
        }
        finally { gate.Release(); }
    }
}
```
```text
Key expires, 200 concurrent requests arrive:
  1 request   -> reads the database, refills Redis
  199 requests -> wait on the lock, then find the value in Redis
Database queries: 1 (without the lock: up to 200)
```
> [!NOTE]
> This lock is per process. With many pods you still get at most one query per pod, which is usually fine. For exactly one query across all pods, use a distributed lock.

**Why it matters:** The database load stays flat even when the hottest key expires.

### Example 5 — Separate liveness and readiness probes for zero-downtime deploys
The note uses the same `/healthz` for both probes. They answer different questions: "should this pod be restarted?" and "should this pod receive traffic?". A database outage should remove the pod from the load balancer, not restart it.
```csharp
builder.Services.AddHealthChecks()
    .AddCheck("self", () => HealthCheckResult.Healthy(), tags: ["live"])
    .AddDbContextCheck<OrderDbContext>("database", tags: ["ready"]);   // Microsoft.Extensions.Diagnostics.HealthChecks.EntityFrameworkCore

builder.Services.Configure<HostOptions>(o => o.ShutdownTimeout = TimeSpan.FromSeconds(30));  // finish in-flight requests

var app = builder.Build();
app.MapHealthChecks("/healthz/live",  new HealthCheckOptions { Predicate = r => r.Tags.Contains("live") });
app.MapHealthChecks("/healthz/ready", new HealthCheckOptions { Predicate = r => r.Tags.Contains("ready") });
app.Run();
```
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: order-service
spec:
  replicas: 3
  selector:
    matchLabels: { app: order-service }
  template:
    metadata:
      labels: { app: order-service }
    spec:
      terminationGracePeriodSeconds: 45          # longer than the app's 30 s ShutdownTimeout
      containers:
        - name: order-service
          image: myacr.azurecr.io/order-service:1.4.0
          ports: [{ containerPort: 8080 }]
          livenessProbe:
            httpGet: { path: /healthz/live, port: 8080 }
            initialDelaySeconds: 10
            periodSeconds: 10
          readinessProbe:
            httpGet: { path: /healthz/ready, port: 8080 }
            periodSeconds: 5
            failureThreshold: 3
          lifecycle:
            preStop:
              exec: { command: ["sleep", "5"] }    # let the load balancer stop sending traffic first
```
```text
Database down  -> /healthz/ready returns 503 -> pod removed from the Service, NOT restarted
Pod deadlocked -> /healthz/live fails        -> kubelet restarts the container
Rolling deploy -> SIGTERM, preStop 5 s, up to 30 s to drain, then exit (no 502s)
```
**Why it matters:** If the liveness probe checked the database, a short DB outage would restart every pod at once and make the outage worse.

### Practice
1. Catalog adds a new field `"weight": 2.1` to its message. What must change in Example 1?
   **Answer:** Nothing. `CatalogProductMessage` has no `Weight` property, so System.Text.Json ignores the extra field.
2. The batch endpoint in Example 3 rejects more than 200 ids, but a customer has 500 orders. How should the aggregator call it?
   **Answer:** Split the ids into chunks and call in parallel:
   ```csharp
   var batches = await Task.WhenAll(userIds.Chunk(200).Select(c => userClient.GetUsersBatchAsync(c, ct)));
   var users = batches.SelectMany(b => b).ToDictionary(u => u.Id);
   ```
3. Why does the circuit breaker in Example 2 set `MinimumThroughput = 10`?
   **Answer:** Without it, a single failed call out of one (a 100 percent failure ratio) could open the circuit on a quiet service. The breaker needs enough calls to judge.
<!-- examples:end -->
