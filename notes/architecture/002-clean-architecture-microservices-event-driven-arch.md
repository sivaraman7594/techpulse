<!-- part: Architecture Fundamentals & Patterns -->
# Clean Architecture, Microservices & Event-Driven Architecture — Deep Dive (Claude)
> From your notes · Claude · updated 6 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Three complementary architectures for .NET on Azure: Clean Architecture organizes code inside a service by the inward Dependency Rule, microservices split the system by business capability, and events decouple the services.

```mermaid
flowchart TD
    API["Presentation / API"] --> APP["Application: use cases"]
    INF["Infrastructure: EF Core, HTTP"] --> APP
    APP --> DOM["Domain: entities, rules"]
    INF -.->|"implements interfaces"| APP
```

```mermaid
flowchart LR
    O["Order service"] -->|"OrderPlaced event"| B["Service Bus topic"]
    B --> P["Payment service"]
    B --> I["Inventory service"]
    B --> N["Notification service"]
    O --- ODB[("Order DB")]
    P --- PDB[("Payment DB")]
```

### Key points
- **Dependency Rule**: source dependencies point inward; Domain depends on nothing.
- **Dependency Inversion**: Application defines interfaces, Infrastructure implements them.
- **Database per service**: no shared tables; services share data via APIs or events.
- **Sync vs async**: HTTP/gRPC for queries needing an answer now, messaging for workflows and notifications.
- **Resilience**: retries, timeouts, circuit breakers and bulkheads are mandatory in distributed calls.
- **Eventual consistency**: accept it between services; use outbox and sagas to keep data correct.
- **Azure mapping**: Service Bus for commands and events, Event Hubs for streams, Event Grid for reactive notifications.

### Quick example
```csharp
// Application layer owns the abstraction
public interface IOrderRepository { Task AddAsync(Order o, CancellationToken ct); }

// Infrastructure implements it
public class OrderRepository(AppDbContext db) : IOrderRepository
{
    public async Task AddAsync(Order o, CancellationToken ct)
    { db.Orders.Add(o); await db.SaveChangesAsync(ct); }
}
// Domain never references EF Core; unit tests use a fake IOrderRepository
```

> [!TIP]
> Interviewers love hearing why shared databases between microservices defeat the purpose: it recreates a distributed monolith.
<!-- visual:end -->

## Clean Architecture, Microservices & Event-Driven Architecture — Complete Deep-Dive (.NET Core + Azure)

Full end-to-end coverage: what each architecture actually is, why it exists, how components communicate, how to move data efficiently, exact Azure service mappings, and the small details that separate a textbook answer from real production experience.

---

# Clean Architecture, Microservices & Event-Driven Architecture — Deep Dive (Claude)

## 1.1 What It Is and Why It Exists

**The problem it solves:** In a typical layered app, business logic often ends up directly dependent on infrastructure — a service class calls `DbContext` directly, or references `HttpClient` directly. This seems harmless until you need to: (a) unit test business logic without a real database, (b) swap SQL Server for Cosmos DB, or (c) reuse the same business rules across a Web API and a background worker. When business logic is entangled with infrastructure, all three become painful — tests need a real database, swapping infrastructure means rewriting business logic, and reuse means duplicating code.

**The core idea — the Dependency Rule:** Dependencies point **INWARD**, toward the business logic (the "Domain"), and NEVER outward toward infrastructure. The Domain layer knows NOTHING about EF Core, HTTP, or Azure — it's pure C# business rules. Infrastructure (database access, external APIs) depends on interfaces DEFINED by the inner layers, and IMPLEMENTS them — this is the Dependency Inversion Principle applied at an architectural scale, not just a class scale.

```
┌─────────────────────────────────────────┐
│         Presentation / API               │  (Controllers, depends on Application)
│  ┌─────────────────────────────────────┐ │
│  │         Infrastructure               │ │  (EF Core, HTTP clients — implements Application's interfaces)
│  │  ┌─────────────────────────────────┐ │ │
│  │  │         Application              │ │ │  (Use cases / CQRS handlers — depends on Domain)
│  │  │  ┌─────────────────────────────┐  │ │ │
│  │  │  │         Domain                │  │ │ │  (Entities, business rules — depends on NOTHING)
│  │  │  └─────────────────────────────┘  │ │ │
│  │  └─────────────────────────────────┘ │ │
│  └─────────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

## 1.2 The Four Layers in Detail

### Domain Layer — the innermost, zero-dependency core

```csharp
// Domain/Entities/Order.cs
public class Order
{
    public int Id { get; private set; }
    public decimal Total { get; private set; }
    public OrderStatus Status { get; private set; }
    private readonly List<OrderLine> _lines = new();
    public IReadOnlyList<OrderLine> Lines => _lines.AsReadOnly();

    public void AddLine(string product, int quantity, decimal unitPrice)
    {
        if (Status != OrderStatus.Draft) throw new InvalidOperationException("Cannot modify a confirmed order");
        _lines.Add(new OrderLine(product, quantity, unitPrice));
        RecalculateTotal();
    }

    public void Confirm()
    {
        if (!_lines.Any()) throw new InvalidOperationException("Cannot confirm an empty order");
        Status = OrderStatus.Confirmed;
    }

    private void RecalculateTotal() => Total = _lines.Sum(l => l.Quantity * l.UnitPrice);
}
```
**Why business rules live INSIDE the entity, not in a separate "service":** If `AddLine` and the "can't modify a confirmed order" rule lived in an external `OrderService` instead, ANY code with a reference to the `Order` object could bypass the rule by mutating it directly. Putting the rule inside the entity itself (with private setters) makes it IMPOSSIBLE to create an invalid state — this is called "protecting invariants," and it's the actual payoff of rich domain models over "anemic" ones (entities that are just property bags with all logic elsewhere).

### Application Layer — orchestrates use cases, depends only on Domain

```csharp
// Application/Interfaces/IOrderRepository.cs (interface DEFINED here, implemented in Infrastructure)
public interface IOrderRepository
{
    Task<Order?> GetByIdAsync(int id);
    Task AddAsync(Order order);
    Task SaveChangesAsync();
}

// Application/Orders/Commands/ConfirmOrderCommand.cs (CQRS command, paired with MediatR)
public record ConfirmOrderCommand(int OrderId) : IRequest<Result>;

public class ConfirmOrderHandler : IRequestHandler<ConfirmOrderCommand, Result>
{
    private readonly IOrderRepository _repository;
    public ConfirmOrderHandler(IOrderRepository repository) => _repository = repository;

    public async Task<Result> Handle(ConfirmOrderCommand request, CancellationToken ct)
    {
        var order = await _repository.GetByIdAsync(request.OrderId);
        if (order == null) return Result.Failure("Order not found");

        order.Confirm();   // business rule enforced INSIDE the domain entity, not here
        await _repository.SaveChangesAsync();
        return Result.Success();
    }
}
```
**Why the interface lives in Application, not Infrastructure:** This is the crux of the Dependency Inversion — Application defines WHAT it needs (`IOrderRepository`), without caring HOW it's implemented. Infrastructure later provides the EF Core-based implementation. If the interface lived in Infrastructure instead, Application would depend on Infrastructure directly, breaking the whole point of the architecture.

### Infrastructure Layer — implements Application's interfaces using real technology

```csharp
// Infrastructure/Persistence/OrderRepository.cs
public class OrderRepository : IOrderRepository
{
    private readonly AppDbContext _context;
    public OrderRepository(AppDbContext context) => _context = context;
    public Task<Order?> GetByIdAsync(int id) => _context.Orders.Include(o => o.Lines).FirstOrDefaultAsync(o => o.Id == id);
    public Task AddAsync(Order order) { _context.Orders.Add(order); return Task.CompletedTask; }
    public Task SaveChangesAsync() => _context.SaveChangesAsync();
}
```
**The direct, tangible payoff:** If you later need to switch persistence to Cosmos DB, or add a caching layer, you write a NEW class implementing `IOrderRepository` — the Domain and Application layers, including every business rule and use case, are untouched. Same for testing: a unit test for `ConfirmOrderHandler` uses an in-memory fake `IOrderRepository`, never touching a real database, running in milliseconds.

### Presentation Layer — the thinnest layer, just translates HTTP to Application calls

```csharp
[ApiController]
[Route("api/orders")]
public class OrdersController : ControllerBase
{
    private readonly IMediator _mediator;
    public OrdersController(IMediator mediator) => _mediator = mediator;

    [HttpPost("{id}/confirm")]
    public async Task<IActionResult> Confirm(int id)
    {
        var result = await _mediator.Send(new ConfirmOrderCommand(id));
        return result.IsSuccess ? Ok() : BadRequest(result.Error);
    }
}
```
**Why the controller is deliberately "dumb":** It has NO business logic — just translates an HTTP request into a Mediator command and translates the result back into an HTTP response. This means the SAME use case (`ConfirmOrderCommand`) could be triggered from a message queue handler, a scheduled background job, or a gRPC endpoint, with zero duplication of the actual business logic.

## 1.3 .NET Solution Structure

```
MyApp.sln
├── src/
│   ├── MyApp.Domain/            (no project references — zero dependencies)
│   ├── MyApp.Application/       (references Domain only)
│   ├── MyApp.Infrastructure/     (references Application + Domain; implements Application's interfaces)
│   └── MyApp.WebApi/             (references Application + Infrastructure; wires up DI at startup)
└── tests/
    ├── MyApp.Domain.Tests/
    ├── MyApp.Application.Tests/   (fast, no real DB — mocked repositories)
    └── MyApp.IntegrationTests/    (real DB or WebApplicationFactory)
```

```csharp
// WebApi/Program.cs — this is the ONLY place that knows about BOTH Application AND Infrastructure
builder.Services.AddApplication();       // extension method registering MediatR handlers, validators
builder.Services.AddInfrastructure(builder.Configuration);   // extension method registering DbContext, repositories
```

**Interview Q&A:**

**Q: What's the actual, measurable benefit of Clean Architecture over a simpler 3-tier (Controller → Service → Repository) approach?**
A: In a typical 3-tier app, the "Service" layer often ends up depending directly on EF Core types (or other infrastructure), so unit testing business logic requires either a real database or heavy mocking of EF Core internals. Clean Architecture's Dependency Rule means Application and Domain have ZERO infrastructure dependencies — tests are trivially fast and don't touch a database at all, and swapping infrastructure (a new ORM, a different cloud provider) never requires touching business logic, only writing a new Infrastructure implementation of the same interfaces.

**Q: Where do DTOs belong, and why not just return Domain entities directly from the API?**
A: DTOs typically live in the Application layer (or a shared Contracts project), and you should NOT return Domain entities directly from the API for a few reasons: entities may have navigation properties/circular references that don't serialize well, exposing entities directly leaks internal domain structure that might change independently of your public API contract, and returning entities directly risks over-posting vulnerabilities (a client sending fields your API didn't intend to accept). Mapping to/from DTOs at the Application boundary keeps your public contract stable and intentional.

---

# Clean Architecture, Microservices & Event-Driven Architecture — Deep Dive (Claude)

## 2.1 What It Is and Why It Exists

**The problem it solves:** A single, large "monolith" application — even a well-organized, Clean-Architecture one — still deploys, scales, and fails as ONE unit. If your Orders module needs way more compute than your Reporting module, you can't scale them independently; if a bug in Reporting crashes the process, Orders goes down too; and as the team grows, everyone committing to the same codebase creates merge conflicts and slows releases. Microservices split the application into independently deployable services, each owning its OWN piece of business capability and its OWN data.

**The organizing principle — Bounded Contexts (from Domain-Driven Design):** The hardest part of microservices isn't the technology, it's deciding WHERE to draw service boundaries. A Bounded Context is a boundary within which a specific model is consistent and well-defined — "Order" might mean something subtly different to the Fulfillment service (focused on shipping) versus the Billing service (focused on payment) — each service should own ITS version of that concept, rather than sharing one giant "Order" table/model across all services, which recreates monolith-style coupling in a distributed form.

## 2.2 Database-Per-Service — The Rule Almost Everyone Gets Wrong Early

**Why sharing one database across microservices defeats the entire purpose:** If Service A and Service B both directly query the same shared `Orders` table, they're STILL coupled — a schema change for Service A's needs can silently break Service B, and you can't deploy or scale their data layers independently, which was supposedly the whole point. The rule: **each microservice owns its own database schema (or entirely separate database), and NO other service is allowed to query it directly.** Other services access that data ONLY through the owning service's API or through events it publishes.

```
[Order Service] → owns → [OrdersDB]
[Inventory Service] → owns → [InventoryDB]
[Billing Service] → owns → [BillingDB]
```

**The hard consequence this creates — and why it's the correct trade-off, not a flaw:** You can no longer write a simple SQL JOIN across Orders and Inventory, because they're different databases, possibly different database TECHNOLOGIES entirely. This is intentional — it forces genuine service independence. The cost is that some queries that were trivial in a monolith (a single JOIN) now require either an API call to another service, or (more scalably) maintaining a local, eventually-consistent COPY of the data you need, kept in sync via events (see Part 3).

## 2.3 Communication Between Microservices — Synchronous vs Asynchronous

### Synchronous — REST or gRPC (direct request-response)

```csharp
// Order Service calling Inventory Service directly via HTTP
public class InventoryClient
{
    private readonly HttpClient _httpClient;
    public async Task<bool> CheckStockAsync(int productId, int quantity)
    {
        var response = await _httpClient.GetAsync($"api/inventory/{productId}/available?qty={quantity}");
        return await response.Content.ReadFromJsonAsync<bool>();
    }
}
```

**Why gRPC is often preferred over REST for SERVICE-TO-SERVICE calls specifically (not browser-facing):** gRPC uses Protocol Buffers (a compact binary format) over HTTP/2, which is significantly faster to serialize/deserialize and smaller over the wire than JSON — for high-volume internal service-to-service traffic, this adds up to real latency and bandwidth savings. It also generates strongly-typed client/server code from a `.proto` contract, catching contract mismatches at compile time rather than at runtime like loosely-typed JSON REST calls can.

**The fundamental problem with synchronous calls between services — why you can't use them everywhere:** If Order Service calls Inventory Service synchronously, and Inventory Service is slow or down, Order Service's request HANGS or FAILS too — you've recreated tight coupling, just over the network instead of in-process, and a chain of synchronous calls (A calls B calls C) means A's response time is the SUM of all three, and A's availability is the PRODUCT of all three services' availability (if any one is down, the whole chain fails). This is why synchronous calls should be used sparingly, reserved for cases needing an IMMEDIATE answer (e.g., "is this item in stock RIGHT NOW, before I let the user checkout").

### Asynchronous — Messaging (the default preference for most inter-service communication)

Covered in full depth in Part 3 (Event-Driven Architecture) — but the short version: instead of Order Service directly CALLING Inventory Service, Order Service PUBLISHES an "OrderPlaced" event, and Inventory Service (and anyone else interested) reacts to it independently, whenever it's ready. This decouples the services in time — Order Service doesn't wait for Inventory Service at all, and Inventory Service being temporarily down doesn't block Order Service from completing its own work.

## 2.4 Resilience Patterns — Why They're Not Optional in Distributed Systems

**The problem:** In a monolith, if one function is slow, it's slow — annoying, but contained. In microservices, a slow or failing downstream service can cause CASCADING failures — Service A's threads pile up waiting on a slow Service B, eventually exhausting A's own resources and taking IT down too, even though A's own code was fine.

### Circuit Breaker (using Polly)

```csharp
builder.Services.AddHttpClient<IInventoryClient, InventoryClient>()
    .AddResilienceHandler("inventory-resilience", builder =>
    {
        builder.AddRetry(new RetryStrategyOptions { MaxRetryAttempts = 3, BackoffType = DelayBackoffType.Exponential });
        builder.AddCircuitBreaker(new CircuitBreakerStrategyOptions { FailureRatio = 0.5, SamplingDuration = TimeSpan.FromSeconds(30) });
        builder.AddTimeout(TimeSpan.FromSeconds(5));
    });
```
**Why the circuit breaker specifically (beyond just retrying):** Retrying a genuinely DOWN service just wastes time and resources on calls that will keep failing, and can even make things WORSE (retry storms adding more load to an already-struggling service). A circuit breaker tracks failure rate, and after too many failures, "opens" — immediately failing fast WITHOUT even attempting the call for a cooldown period, giving the downstream service room to recover, and giving the calling service a fast, predictable failure instead of hanging.

### Timeout — why every inter-service call needs one explicitly

Without an explicit timeout, a hung downstream call can tie up your service's resources INDEFINITELY. An explicit timeout guarantees a bounded worst-case response time, even in failure scenarios.

## 2.5 The API Gateway — Why Clients Don't Call Microservices Directly

**The problem:** If your frontend needs to call five different microservices directly, it needs to know all five URLs, handle five different auth flows, and any cross-cutting concern (rate limiting, logging, auth) must be duplicated across every service, or duplicated in every client.

**How an API Gateway solves it:** A single entry point that routes incoming requests to the appropriate backend microservice, while centrally handling authentication, rate limiting, request logging, and sometimes response aggregation (combining data from multiple services into one response for the client).

```
Client → API Management (Gateway) → [Order Service, Inventory Service, Billing Service]
```

**Azure mapping:** **Azure API Management (APIM)** is the direct Azure service for this role — it fronts your microservices, handles auth token validation, rate limiting per client, and exposes API documentation, all centrally configured rather than duplicated per service.

## 2.6 Distributed Transactions — Why You Can't Just Use a Database Transaction Anymore

**The problem:** In a monolith, "place an order, deduct inventory, and charge the customer" could be ONE database transaction — either all three succeed, or all three roll back. Across microservices with separate databases, there's no single transaction that spans all three — you cannot get the same atomic guarantee.

**The Saga Pattern — how microservices solve this instead:** A Saga coordinates a SEQUENCE of local transactions (one per service), with explicit COMPENSATING actions if a later step fails, undoing the effects of earlier steps.

```
1. Order Service: create order (status: Pending)
2. → Inventory Service: reserve stock
3. → Billing Service: charge payment
   IF payment fails:
4. → Inventory Service: release reserved stock (compensating action)
5. → Order Service: mark order as Failed (compensating action)
```

**Choreography vs Orchestration — two ways to implement a Saga:**
- **Choreography:** each service listens for events and reacts, publishing its OWN event when done, with no central coordinator — Order Service publishes `OrderCreated`, Inventory Service reacts by reserving stock and publishing `StockReserved`, Billing Service reacts to THAT, and so on. Simple for a few steps, but hard to see/reason about the overall flow as the number of steps grows (the "flow" is implicitly scattered across every service's event handlers).
- **Orchestration:** a central coordinator (an "Orchestrator" or Saga state machine, often built with something like **Azure Durable Functions** or **MassTransit's Saga State Machine**) explicitly directs each step and handles compensation logic in ONE visible place — easier to understand and debug the overall flow, at the cost of that orchestrator becoming a more central, important piece of infrastructure.

**Interview Q&A:**

**Q: Why can't you just use a distributed transaction (like a two-phase commit) across microservices instead of a Saga?**
A: Two-phase commit requires all participating databases/systems to support the protocol and requires holding LOCKS across all participants until every one confirms — across independently-deployed microservices (potentially different database technologies, different teams, different deploy schedules), this creates tight coupling and availability problems (if any participant is slow or down, everyone's locks are held, hurting overall system throughput and availability). Sagas trade strict atomicity for eventual consistency with explicit compensation, which fits the independent, loosely-coupled nature of microservices much better, at the cost of the system briefly being in an inconsistent state during the saga's execution.

**Q: How would you decide service boundaries for a new microservices system?**
A: Start from Domain-Driven Design's Bounded Contexts — identify distinct business capabilities that have their own language/model and change for different reasons (Order Management, Inventory, Billing, Shipping are natural candidates in an e-commerce system). A good signal you've drawn the boundary well: each service can be worked on, deployed, and scaled by a small team largely independently, without constantly needing to coordinate schema/API changes with other teams. A bad signal: two "services" that always need to be deployed together or constantly call each other synchronously for basic operations — that's often a sign they should actually be one service.

## 2.7 Azure Service Mapping for Microservices

| Concern | Azure Service |
|---|---|
| Hosting each microservice | Azure Container Apps (simpler) or AKS (full control) |
| API Gateway | Azure API Management |
| Service-to-service async messaging | Azure Service Bus (reliable) or Event Grid (lightweight events) |
| Per-service database | Azure SQL Database, Cosmos DB (pick per service's needs) |
| Distributed tracing across services | Application Insights (with correlation IDs automatically propagated) |
| Secrets per service | Azure Key Vault + Managed Identity (each service has its OWN identity) |
| Container images | Azure Container Registry (ACR) |
| CI/CD per service | Separate Azure DevOps/GitHub Actions pipeline per service repo |

---

# Clean Architecture, Microservices & Event-Driven Architecture — Deep Dive (Claude)

## 3.1 What It Is and Why It Exists

**The problem it solves, building directly on Part 2's synchronous-coupling problem:** If every interaction between services is a direct call, you get tight temporal coupling (both services must be up AT THE SAME TIME) and often tight knowledge coupling (the caller needs to know exactly which services need to react to something). Event-Driven Architecture flips this: instead of a service telling OTHER services what to do, it just announces **"this happened"** (an event) and doesn't know or care who's listening — any number of other services can subscribe and react, independently, and services can be added later WITHOUT modifying the original publisher at all.

```csharp
// Order Service - just publishes what happened, no knowledge of who's listening
await _eventPublisher.PublishAsync(new OrderPlacedEvent { OrderId = order.Id, Total = order.Total });

// Inventory Service - reacts independently, Order Service has no idea this exists
public class OrderPlacedHandler : IEventHandler<OrderPlacedEvent>
{
    public async Task HandleAsync(OrderPlacedEvent evt) => await _inventoryService.ReserveStockAsync(evt.OrderId);
}
```

## 3.2 Choosing the Right Azure Messaging Service — The Decision That Matters Most

This is genuinely one of the most-asked practical EDA questions, because picking wrong causes real production pain.

**Azure Service Bus** — for RELIABLE, ORDERED, business-critical messages between known producers/consumers (queues for point-to-point, topics/subscriptions for pub/sub with multiple independent consumers). Supports message sessions (ordered processing per key), dead-lettering (failed messages moved aside for investigation instead of lost), and transactions.

```csharp
var client = new ServiceBusClient(connectionString);
var sender = client.CreateSender("order-placed-topic");
await sender.SendMessageAsync(new ServiceBusMessage(JsonSerializer.Serialize(orderPlacedEvent))
{
    MessageId = orderPlacedEvent.OrderId.ToString(),   // for deduplication
    Subject = "OrderPlaced"
});
```

**Azure Event Grid** — for LIGHTWEIGHT, REACTIVE notifications (often about Azure resource changes, like "a blob was uploaded"), typically small events (metadata, not full payloads), at lower volume per event but with very low latency and native integration with many Azure services as event sources.

**Azure Event Hub** — for HIGH-THROUGHPUT event STREAMING (IoT telemetry, clickstreams, logs) where you need to ingest MASSIVE volumes of events and allow MULTIPLE independent consumers to read the same stream at their own pace, with the ability to REPLAY a recent window of events.

**The decision framework:**
```
Need guaranteed, ordered, business-critical delivery with retry/dead-lettering? → Service Bus
Need to react to a discrete Azure resource event, lightweight, low volume?      → Event Grid
Need to ingest a massive, continuous stream of telemetry/events?                → Event Hub
```

## 3.3 The Outbox Pattern — Solving the "Dual Write" Problem (a Genuinely Subtle, Important Detail)

**The subtle problem most people miss at first:** If your code does `SaveChanges()` to the database AND THEN publishes an event to Service Bus as two SEPARATE operations, there's a window where one succeeds and the other fails — the database commit succeeds but the process crashes BEFORE the event publish, and now your database says the order was placed, but no event was ever published, so Inventory Service never finds out. This is called the "dual write problem," and it silently causes data inconsistency in production systems that don't account for it.

**How the Outbox Pattern solves it:** Instead of writing to the database AND publishing to the message broker as two separate operations, you write the EVENT itself into an "Outbox" table IN THE SAME DATABASE TRANSACTION as your business data change — since it's the same transaction, both succeed or both fail together, atomically. A SEPARATE background process then reads unpublished events from the Outbox table and actually sends them to Service Bus, marking them as sent once confirmed.

```csharp
// Both the Order AND the outbox event are saved in ONE transaction — atomic together
public async Task PlaceOrderAsync(Order order)
{
    _context.Orders.Add(order);
    _context.OutboxMessages.Add(new OutboxMessage
    {
        EventType = "OrderPlaced",
        Payload = JsonSerializer.Serialize(new OrderPlacedEvent { OrderId = order.Id }),
        CreatedAt = DateTime.UtcNow
    });
    await _context.SaveChangesAsync();   // ONE atomic commit for both
}

// Separate background worker polls the Outbox and publishes, then marks as sent
public class OutboxPublisher : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            var unpublished = await _context.OutboxMessages.Where(m => !m.Published).ToListAsync();
            foreach (var msg in unpublished)
            {
                await _serviceBusSender.SendMessageAsync(new ServiceBusMessage(msg.Payload));
                msg.Published = true;
            }
            await _context.SaveChangesAsync();
            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
        }
    }
}
```
**Why this small detail is a genuine senior-level differentiator:** Most mid-level candidates will describe publishing an event after saving to the database, without recognizing the dual-write gap — mentioning the Outbox Pattern unprompted signals real production experience with distributed systems.

## 3.4 Idempotency — Why "Exactly Once" Delivery Doesn't Really Exist

**The problem:** Most message brokers (including Service Bus in common configurations) guarantee **at-least-once** delivery, not exactly-once — meaning a consumer MIGHT receive the same message more than once (due to network retries, consumer crashes after processing but before acknowledging, etc.). If your event handler isn't written to handle this safely, "OrderPlaced" processed twice might reserve stock TWICE for the same order.

**How to handle it — idempotent consumers:** Design event handlers so that processing the SAME event multiple times produces the SAME end result as processing it once.

```csharp
public async Task HandleAsync(OrderPlacedEvent evt)
{
    if (await _context.ProcessedEvents.AnyAsync(e => e.EventId == evt.EventId))
        return;   // already processed this exact event, safely skip

    await _inventoryService.ReserveStockAsync(evt.OrderId);
    _context.ProcessedEvents.Add(new ProcessedEvent { EventId = evt.EventId, ProcessedAt = DateTime.UtcNow });
    await _context.SaveChangesAsync();
}
```

**Interview Q&A:**

**Q: Why can't you just rely on your message broker guaranteeing "exactly once" delivery and skip idempotency handling?**
A: Most real-world message brokers, including Azure Service Bus in typical configurations, guarantee at-least-once delivery, not exactly-once — a message can be redelivered if the consumer crashes after processing but before acknowledging receipt, or due to network retries. If your handler isn't idempotent, that redelivery causes duplicate side effects (double-charging a customer, double-reserving stock). Designing consumers to safely handle duplicate delivery (via a processed-events check, or making the operation naturally idempotent) is a required practice, not an edge case to ignore.

## 3.5 Event Sourcing & CQRS — Often Paired With EDA, But a Distinct Choice

**What Event Sourcing adds on top of basic EDA:** Instead of just USING events for inter-service communication, Event Sourcing stores events as the PRIMARY source of truth for an entity's state — instead of a `Balance` column being directly updated, you store `Deposited`, `Withdrawn` events, and the current balance is DERIVED by replaying them. This gives a complete audit trail and the ability to reconstruct state as of any point in time, at the cost of significantly more complexity (querying "current state" requires either replaying events or maintaining a separate read-optimized projection).

**Why CQRS often accompanies Event Sourcing (though each can be used independently):** If your write model is a stream of events, querying it directly for typical read needs ("show me all orders over $500 this month") is awkward. CQRS separates the WRITE model (the event stream) from a READ model (a denormalized, query-optimized projection kept in sync by consuming the same events) — the read side can use a completely different, simpler data store optimized purely for the queries your UI actually needs.

## 3.6 Message Ordering & the "Poison Message" Problem

**Why ordering matters and is genuinely hard in distributed messaging:** If "OrderCreated" and "OrderCancelled" for the same order arrive out of order (Cancelled processed before Created), you get a nonsensical state. Azure Service Bus supports **Sessions** — messages with the same Session ID are guaranteed to be processed in order, by a single consumer at a time, specifically to solve this for related messages (e.g., all events for the same Order ID share a session).

**Poison messages — what happens when a message can NEVER be processed successfully:** If a message repeatedly causes an exception in your handler (a bug, or genuinely malformed data), naive retry logic would retry it FOREVER, blocking the queue behind it. Service Bus's **dead-letter queue** automatically moves a message aside after a configured max delivery count, so it stops blocking the main queue, and lets you inspect/fix/reprocess it separately.

## 3.7 Efficient Data Transfer — The "Small Details" That Matter at Scale

**Serialization format choice:** JSON is human-readable and universal but verbose; **Protobuf** (used natively by gRPC) is compact binary and faster to (de)serialize — for high-volume internal service-to-service or event traffic, this is a real, measurable cost difference, though JSON remains the pragmatic default for anything browser-facing or where debuggability matters more than raw throughput.

**Payload size in events — "thin" events vs "fat" events:** A THIN event carries just IDs and minimal metadata ("OrderPlaced: OrderId=123"), requiring the consumer to call back to the source service for full details if needed. A FAT event carries the FULL relevant data inline, so consumers don't need an extra round-trip. The trade-off: thin events keep message size small and avoid staleness (the consumer always fetches CURRENT data), but reintroduce a synchronous dependency at consumption time; fat events avoid that extra call but risk carrying stale data if the event sits in a queue a while before being processed, and bloat message size. Most systems lean toward "fat enough" events — enough data for the COMMON case, avoiding a callback for typical processing, while still being reasonably compact.

**Compression:** For larger payloads, enabling Gzip/Brotli compression on API responses (and considering compression for large message payloads) meaningfully reduces bandwidth and improves latency over the wire, at a small CPU cost for compress/decompress — usually a good trade-off for anything beyond small payloads.

**Pagination and streaming for large datasets:** Never return an entire large table's worth of data in one API response or one event — paginate REST responses (`?page=2&pageSize=50`), and for very large event payloads, consider having the event carry a REFERENCE (like a Blob Storage URL) to the full data rather than embedding megabytes directly in a message (Service Bus messages have size limits, typically 256KB standard tier / 100MB premium — this "claim check" pattern is the standard solution when payloads exceed those limits).

```csharp
// Claim-check pattern - store the large payload in Blob, put only the reference in the event
var blobUrl = await _blobClient.UploadAsync(largePayloadStream);
await _sender.SendMessageAsync(new ServiceBusMessage(JsonSerializer.Serialize(new { PayloadUrl = blobUrl })));
```

---

# Clean Architecture, Microservices & Event-Driven Architecture — Deep Dive (Claude)

**The key insight for interviews — these aren't competing choices, they're COMPOSABLE at different levels:**

```
                    ┌─────────────────────────────────────────┐
                    │         Overall System                   │
                    │      (Microservices Architecture)         │
                    │                                            │
   ┌────────────────┼───────────────┐         ┌─────────────────┼──────────────┐
   │  Order Service │               │         │ Inventory Service│              │
   │  (Clean Arch   │               │         │  (Clean Arch      │              │
   │   INTERNALLY)  │               │         │   INTERNALLY)     │              │
   └────────────────┴───────────────┘         └─────────────────┴──────────────┘
              │                                          ▲
              │  publishes "OrderPlaced" event            │  subscribes & reacts
              └──────────────► Azure Service Bus ─────────┘
                    (Event-Driven Architecture BETWEEN services)
```

- **Clean Architecture** governs the internal structure of ONE service (or even a well-organized monolith) — it's about dependency direction WITHIN a codebase.
- **Microservices Architecture** governs how you split a system into independently deployable pieces, each with its own data — it's a decision about service BOUNDARIES.
- **Event-Driven Architecture** governs HOW those independently deployed pieces communicate with each other — it's a decision about inter-service COMMUNICATION STYLE.

You can absolutely have a single monolith built with Clean Architecture (no microservices at all), or microservices that communicate purely synchronously via REST (no EDA), though the combination of all three — Clean Architecture internally, Microservices for independent deployability, Event-Driven for loose coupling between them — represents a common, coherent "modern .NET + Azure" architecture for a non-trivial system.

**Interview Q&A:**

**Q: Are Clean Architecture and Microservices the same thing, or do they conflict?**
A: They're addressing completely different concerns and are fully complementary. Clean Architecture is about organizing dependencies WITHIN a single codebase/service (business logic independent of infrastructure). Microservices is about splitting a SYSTEM into independently deployable services with separate data ownership. In practice, each individual microservice is commonly built USING Clean Architecture internally — the two combine naturally rather than conflicting.

---

# Clean Architecture, Microservices & Event-Driven Architecture — Deep Dive (Claude)

```bicep
// Simplified Bicep - one microservice + its messaging + its database
resource containerApp 'Microsoft.App/containerApps@2023-05-01' = {
  name: 'order-service'
  properties: {
    configuration: {
      ingress: { external: true, targetPort: 80 }
      secrets: [{ name: 'sql-connection', value: sqlConnectionString }]
    }
    template: {
      containers: [{
        name: 'order-service'
        image: 'myacr.azurecr.io/order-service:latest'
        env: [{ name: 'ConnectionStrings__Default', secretRef: 'sql-connection' }]
      }]
    }
  }
}

resource serviceBusNamespace 'Microsoft.ServiceBus/namespaces@2022-10-01-preview' = {
  name: 'orders-messaging'
  sku: { name: 'Standard' }
}

resource orderPlacedTopic 'Microsoft.ServiceBus/namespaces/topics@2022-10-01-preview' = {
  parent: serviceBusNamespace
  name: 'order-placed-topic'
}
```

**Why Managed Identity ties all of this together securely:** Each Container App/service gets its OWN Managed Identity, granted access ONLY to the specific Service Bus topic, Key Vault secrets, and database it actually needs — no shared credentials between services, and no secrets in any config file, consistent with the security principles covered in your Azure explanations guide.

---

## Final Interview Framing

For any question in this space, the strongest answers explicitly name **the specific problem being solved** before describing the solution — "Clean Architecture solves the problem of business logic becoming tangled with infrastructure, which breaks testability and makes swapping technology painful" is a far stronger opening than jumping straight into layer names. Similarly, always be ready to explain the SMALL details that reveal real experience: the dual-write problem and Outbox Pattern, idempotent consumers, the claim-check pattern for large payloads, and the choreography-vs-orchestration trade-off in Sagas — these are exactly the details that separate a candidate who's read about these architectures from one who's actually built and debugged them in production.

<!-- examples:start -->
## More examples & practice

The note explains the payoff of Clean Architecture, sagas, idempotency, ordering and event sourcing in words. These examples show the actual tests and code behind those claims.

### Example 1 — Unit testing a use case with a fake repository (no database)
The note says `ConfirmOrderHandler` can be tested with an in-memory fake `IOrderRepository`. Here is what that test looks like, including a domain rule failing inside the entity.
```csharp
using Xunit;

// A hand-written fake: lives in the test project, no EF Core, no SQL Server.
public class FakeOrderRepository : IOrderRepository
{
    public Order? Stored { get; set; }
    public int SaveCalls { get; private set; }

    public Task<Order?> GetByIdAsync(int id) => Task.FromResult(Stored);
    public Task AddAsync(Order order) { Stored = order; return Task.CompletedTask; }
    public Task SaveChangesAsync() { SaveCalls++; return Task.CompletedTask; }
}

public class ConfirmOrderHandlerTests
{
    [Fact]
    public async Task Confirm_order_with_lines_succeeds_and_saves()
    {
        var order = new Order();
        order.AddLine("Keyboard", 1, 49.90m);
        var repo = new FakeOrderRepository { Stored = order };
        var handler = new ConfirmOrderHandler(repo);

        var result = await handler.Handle(new ConfirmOrderCommand(1), CancellationToken.None);

        Assert.True(result.IsSuccess);
        Assert.Equal(OrderStatus.Confirmed, order.Status);
        Assert.Equal(1, repo.SaveCalls);
    }

    [Fact]
    public async Task Confirm_empty_order_is_rejected_by_the_domain()
    {
        var repo = new FakeOrderRepository { Stored = new Order() };
        var handler = new ConfirmOrderHandler(repo);

        // The rule lives in Order.Confirm(), so the exception comes from the entity.
        await Assert.ThrowsAsync<InvalidOperationException>(
            () => handler.Handle(new ConfirmOrderCommand(1), CancellationToken.None));
        Assert.Equal(0, repo.SaveCalls);
    }
}
```
```text
Passed!  - Failed: 0, Passed: 2, Skipped: 0, Total: 2, Duration: 41 ms
```
**Why it matters:** Two use-case tests run in milliseconds with no connection string. That speed comes directly from the Dependency Rule.

### Example 2 — An orchestrated saga with compensation
Placing an order touches Order, Inventory and Billing, each with its own database. A central orchestrator runs the local steps and undoes the earlier ones if a later step fails.
```csharp
public interface IInventoryClient
{
    Task ReserveAsync(Guid orderId, CancellationToken ct);
    Task ReleaseAsync(Guid orderId, CancellationToken ct);
}
public interface IBillingClient { Task ChargeAsync(Guid orderId, decimal amount, CancellationToken ct); }
public interface IOrderStatusStore { Task SetStatusAsync(Guid orderId, string status, CancellationToken ct); }

public class PlaceOrderSaga(
    IOrderStatusStore orders,
    IInventoryClient inventory,
    IBillingClient billing,
    ILogger<PlaceOrderSaga> log)
{
    public async Task<bool> RunAsync(Guid orderId, decimal amount, CancellationToken ct)
    {
        await orders.SetStatusAsync(orderId, "Pending", ct);               // step 1
        await inventory.ReserveAsync(orderId, ct);                          // step 2

        try
        {
            await billing.ChargeAsync(orderId, amount, ct);                 // step 3
            await orders.SetStatusAsync(orderId, "Confirmed", ct);
            return true;
        }
        catch (Exception ex)
        {
            log.LogWarning(ex, "Payment failed for {OrderId}, compensating", orderId);
            await inventory.ReleaseAsync(orderId, ct);                      // undo step 2
            await orders.SetStatusAsync(orderId, "Failed", ct);             // undo step 1
            return false;
        }
    }
}
```
```text
warn: PlaceOrderSaga[0] Payment failed for 7c1e..., compensating
Order 7c1e...: Pending -> Failed   (stock released)
```
**Why it matters:** The failure path is written in one visible place. In production, persist the saga state (or use Durable Functions or MassTransit) so a crash between steps can resume.

### Example 3 — An idempotent consumer that is safe under parallel redelivery
The note's `AnyAsync` check followed by an insert has a gap. Two copies of the same message processed at once can both pass the check. A primary key on the event id closes that gap.
```csharp
public class ProcessedEvent
{
    public Guid EventId { get; set; }          // configured as the primary key
    public DateTime ProcessedAt { get; set; }
}

public class OrderPlacedHandler(InventoryDbContext db)
{
    public async Task HandleAsync(OrderPlacedEvent evt, CancellationToken ct)
    {
        // Business change and "processed" marker go into ONE SaveChanges (one transaction).
        db.Reservations.Add(new Reservation { OrderId = evt.OrderId, Quantity = evt.Quantity });
        db.ProcessedEvents.Add(new ProcessedEvent { EventId = evt.EventId, ProcessedAt = DateTime.UtcNow });

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is Microsoft.Data.SqlClient.SqlException { Number: 2627 or 2601 })
        {
            // Duplicate key: this event was already handled. Swallow it and let the broker complete the message.
        }
    }
}
```
**Why it matters:** The database enforces "once" even when two consumers race. Both writes succeed or neither does, so a duplicate can never leave a half-applied state.

> [!TIP]
> Numbers 2627 and 2601 are SQL Server's unique constraint and unique index violations.

### Example 4 — Ordered processing with sessions and reading the dead-letter queue
`OrderCreated` and `OrderCancelled` for the same order must be handled in order. Use the order id as the session id, and watch the dead-letter queue for poison messages.
```bash
# Queue with sessions on, and a message moved to the dead-letter queue after 5 failed deliveries
az servicebus queue create --resource-group rg-orders --namespace-name orders-messaging \
  --name order-events --enable-session true --max-delivery-count 5
```
```csharp
await using var client = new ServiceBusClient("orders-messaging.servicebus.windows.net", new DefaultAzureCredential());

// Producer: same SessionId means same order, processed in order by one consumer at a time
var sender = client.CreateSender("order-events");
await sender.SendMessageAsync(new ServiceBusMessage("created")   { SessionId = "order-42", Subject = "OrderCreated" });
await sender.SendMessageAsync(new ServiceBusMessage("cancelled") { SessionId = "order-42", Subject = "OrderCancelled" });

// Consumer: one session at a time per worker slot
var processor = client.CreateSessionProcessor("order-events",
    new ServiceBusSessionProcessorOptions { MaxConcurrentSessions = 4 });
processor.ProcessMessageAsync += async args =>
{
    if (args.Message.Subject == "Bad") // a message we know can never succeed
        await args.DeadLetterMessageAsync(args.Message, "BadPayload", "Cannot parse body");
    else
        await args.CompleteMessageAsync(args.Message);
};
processor.ProcessErrorAsync += args => { Console.WriteLine(args.Exception.Message); return Task.CompletedTask; };
await processor.StartProcessingAsync();

// Operations: look inside the dead-letter queue
var dlq = client.CreateReceiver("order-events", new ServiceBusReceiverOptions { SubQueue = SubQueue.DeadLetter });
foreach (var m in await dlq.PeekMessagesAsync(10))
    Console.WriteLine($"{m.MessageId} {m.DeadLetterReason}: {m.DeadLetterErrorDescription}");
```
```text
a1f3... BadPayload: Cannot parse body
```
**Why it matters:** Sessions fix out-of-order events per key. The dead-letter queue stops one poison message from blocking everything behind it.

### Example 5 — Event sourcing: balance derived by replaying events
The note says a `Balance` column is replaced by stored `Deposited` and `Withdrawn` events. This shows the replay and the point-in-time view.
```csharp
// Top-level statements first, type declarations after them
var stream = new AccountEvent[]
{
    new Deposited(100m, new DateTime(2026, 1, 1)),
    new Withdrawn(30m,  new DateTime(2026, 1, 5)),
    new Deposited(50m,  new DateTime(2026, 1, 9)),
};
Console.WriteLine(Account.Replay(stream).Balance);
Console.WriteLine(Account.Replay(stream, new DateTime(2026, 1, 6)).Balance);

public abstract record AccountEvent(DateTime At);
public record Deposited(decimal Amount, DateTime At) : AccountEvent(At);
public record Withdrawn(decimal Amount, DateTime At) : AccountEvent(At);

public class Account
{
    public decimal Balance { get; private set; }

    public static Account Replay(IEnumerable<AccountEvent> events, DateTime? asOf = null)
    {
        var account = new Account();
        foreach (var e in events.Where(e => asOf is null || e.At <= asOf).OrderBy(e => e.At))
            account.Apply(e);
        return account;
    }

    private void Apply(AccountEvent e) => Balance += e switch
    {
        Deposited d => d.Amount,
        Withdrawn w => -w.Amount,
        _ => 0m
    };
}
```
```text
120
70
```
**Why it matters:** You get a full audit trail and "balance on 6 January" for free. The cost is replaying events, which is why a read-model projection is usually added.

### Practice
1. Write a test showing that `AddLine` on a confirmed order throws.
   **Answer:**
   ```csharp
   [Fact]
   public void AddLine_after_confirm_throws()
   {
       var order = new Order();
       order.AddLine("Pen", 1, 2m);
       order.Confirm();
       Assert.Throws<InvalidOperationException>(() => order.AddLine("Pad", 1, 3m));
   }
   ```
2. In the note's `OutboxPublisher`, the process crashes after `SendMessageAsync` but before `SaveChangesAsync`. What happens on restart?
   **Answer:** The row is still `Published = false`, so the message is sent again. Delivery is at-least-once, so consumers must be idempotent (Example 3).
3. Which project references would let `MyApp.Domain` call EF Core? What should you do instead?
   **Answer:** None should. Keep the Domain project free of references. Define an interface in Application and implement it in Infrastructure.
<!-- examples:end -->
