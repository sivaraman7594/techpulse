<!-- part: Complete guides -->
# scalable microservices system
> From your notes · System Design Interview · updated 5 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Use synchronous calls only for immediate reads and asynchronous messaging for writes across service boundaries; RabbitMQ routes through exchanges, and MassTransit supplies retries, idempotency and dead-letter handling.

```mermaid
flowchart LR
    P["Producer service"] --> EX["Exchange"]
    EX -->|"binding"| Q1["Inventory queue"]
    EX -->|"binding"| Q2["Email queue"]
    EX -->|"binding"| Q3["Analytics queue"]
    Q1 --> C1["Inventory consumer"]
    Q2 --> C2["Email consumer"]
    Q1 -.->|"after retries fail"| DLQ["Dead letter queue"]
```

### Key points
- **Sync (HTTP/gRPC)**: for queries needed now; risk is temporal coupling.
- **Async (broker)**: for commands and state changes; the broker stores messages until consumers recover.
- **Exchange**: producers publish to an exchange, never directly to a queue.
- **Direct, Topic, Fanout**: exact key, pattern match, or broadcast routing.
- **Add consumers freely**: bind a new queue without touching the producer.
- **Dead letter queue**: parks messages that keep failing.
- **MassTransit**: gives retries, idempotency helpers and consumer plumbing on top of RabbitMQ.

### Quick example
```csharp
public record OrderPlaced(Guid OrderId);

public class OrderPlacedConsumer : IConsumer<OrderPlaced>
{
    public Task Consume(ConsumeContext<OrderPlaced> ctx)
    {
        Console.WriteLine($"Reserving stock for {ctx.Message.OrderId}");
        return Task.CompletedTask;
    }
}
// await bus.Publish(new OrderPlaced(id)); -> "Reserving stock for <id>"
```

> [!TIP]
> Because delivery is at-least-once, always make consumers idempotent.
<!-- visual:end -->

As a Senior Architect, I will explain how to build a **Resilient, Event-Driven Architecture** using .NET Core and RabbitMQ. This is the backbone of any scalable microservices system.

We will cover:
1.  **Communication Patterns:** Synchronous vs. Asynchronous.
2.  **RabbitMQ Deep Dive:** Exchanges, Queues, and Dead Letter Queues.
3.  **Robust Implementation:** Using MassTransit to handle retries, idempotency, and failures.

---

### Part 1: Service Communication Patterns

In a distributed system, services must communicate. There are two distinct ways, and choosing the wrong one breaks your system.

#### 1. Synchronous Communication (HTTP/gRPC)
*   **Mechanism:** Service A calls Service B and waits for a response.
*   **Use Case:** User requests data that is required immediately (e.g., "Get Product Details").
*   **Risk:** **Temporal Coupling**. If Service B is down, Service A fails.
*   **Architectural Rule:** Only use Sync for UI reads or Query operations. Never use it for write operations that trigger side effects (e.g., "Place Order").

#### 2. Asynchronous Communication (Message Broker - RabbitMQ)
*   **Mechanism:** Service A fires a message (Event) and continues immediately. Service B picks it up later.
*   **Use Case:** State changes, notifications, heavy background jobs (e.g., "Order Placed" -> Send Email, Update Inventory).
*   **Benefit:** **Decoupling**. Service A doesn't care if Service B is down. The message is safely stored in RabbitMQ until Service B recovers.
*   **Architectural Rule:** Use Async for all Write/Command operations across boundaries.

---

### Part 2: RabbitMQ Internals (The "Plumbing")

To build a robust solution, you must understand how RabbitMQ routes messages. It does not send messages directly to Queues. It uses **Exchanges**.

#### The Routing Topology
1.  **Producer:** Sends a message to an **Exchange**.
2.  **Exchange:** Acts like a router. It decides where the message goes based on rules (Bindings).
    *   *Direct Exchange:* Routes by exact routing key (e.g., `order.created`).
    *   *Topic Exchange:* Routes by pattern (e.g., `order.*`).
    *   *Fanout Exchange:* Broadcasts to ALL attached queues.
3.  **Queue:** The physical storage buffer.
4.  **Consumer:** Subscribes to the Queue.

#### Why this matters?
If you hardcode a Producer to send directly to a Queue, you cannot add a new service (e.g., an Analytics Service) to listen to that same event without changing the Producer's code.
By using an Exchange, the Producer just says "Order Created". Any number of services can bind a queue to that Exchange without touching the Producer.

---

### Part 3: Building a Robust Solution (The Code)

We will use **MassTransit**, an abstraction layer over RabbitMQ. It handles connections, retries, serialization, and error queues automatically.

**Scenario:** `OrderService` publishes an `OrderCreated` event. `InventoryService` consumes it.

#### Step 1: Define the Contract (Shared Library)
Define the message interface in a shared NuGet package or project.

```csharp
// Shared.Contracts project
namespace Shared.Contracts
{
    public interface OrderCreated
    {
        Guid OrderId { get; }
        string ProductCode { get; }
        int Quantity { get; }
    }
}
```

#### Step 2: Publisher Configuration (OrderService)
The Producer needs to configure the Bus and publish the event.

**Program.cs (OrderService)**
```csharp
using MassTransit;

builder.Services.AddMassTransit(x =>
{
    x.UsingRabbitMq((context, cfg) =>
    {
        // Configure Host
        cfg.Host("rabbitmq://localhost", h => 
        {
            h.Username("guest");
            h.Password("guest");
        });

        // This configures the default endpoint (Exchange setup)
        cfg.ConfigureEndpoints(context);
    });
});

// --- Inside a Service or Controller ---
public class OrderController : ControllerBase
{
    private readonly IPublishEndpoint _publishEndpoint;

    public OrderController(IPublishEndpoint publishEndpoint)
    {
        _publishEndpoint = publishEndpoint;
    }

    [HttpPost]
    public async Task<IActionResult> CreateOrder(OrderDto dto)
    {
        // 1. Save Order to Database (Local Transaction)
        // ... logic to save ...

        // 2. Publish Event (Fire and Forget)
        await _publishEndpoint.Publish<OrderCreated>(new
        {
            OrderId = Guid.NewGuid(),
            dto.ProductCode,
            dto.Quantity
        });

        return Accepted(); // Return immediately, don't wait for Inventory
    }
}
```

#### Step 3: Consumer Configuration (InventoryService)
This is where robustness patterns (Retries, Error Queues) are critical.

**Program.cs (InventoryService)**
```csharp
builder.Services.AddMassTransit(x =>
{
    // Register the Consumer
    x.AddConsumer<InventoryConsumer>();

    x.UsingRabbitMq((context, cfg) =>
    {
        cfg.Host("rabbitmq://localhost", h => 
        {
            h.Username("guest");
            h.Password("guest");
        });

        // ROBUSTNESS: Configure Retry Policy at the endpoint level
        cfg.ReceiveEndpoint("inventory-service-queue", e =>
        {
            // 1. Try 3 times with exponential backoff if consumer fails
            e.UseMessageRetry(r => r.Intervals(TimeSpan.FromSeconds(1), TimeSpan.FromSeconds(5), TimeSpan.FromSeconds(15)));
            
            // 2. Bind the consumer
            e.ConfigureConsumer<InventoryConsumer>(context);
        });
    });
});
```

**The Consumer Logic**
```csharp
public class InventoryConsumer : IConsumer<OrderCreated>
{
    public async Task Consume(ConsumeContext<OrderCreated> context)
    {
        var message = context.Message;

        // BUSINESS LOGIC
        // Simulate a potential failure
        if (message.Quantity > 100) 
        {
            throw new Exception("Quantity exceeds warehouse limit!"); 
        }

        // Deduct stock from DB
        Console.WriteLine($"Deducting {message.Quantity} of {message.ProductCode} for Order {message.OrderId}");
    }
}
```

---

### Part 4: Robustness Patterns (The "Senior" Details)

A basic implementation works when everything is fine. A robust implementation handles when things go wrong.

#### 1. Automatic Retries (Retry Policy)
In the code above, `UseMessageRetry` is critical.
*   **Scenario:** The Database is temporarily down for 2 seconds.
*   **Flow:** The Consumer throws an exception. MassTransit catches it. It waits 1 second, then delivers the message again. If it fails again, it waits 5 seconds.
*   **Why:** Solves transient network glitches without manual intervention.

#### 2. Dead Letter Queue (DLQ) - The "Poison Pill" Handling
What happens if the message is permanently broken (e.g., Quantity = -5, causing a logic exception every time)?
It cannot be retried forever, or it will block the queue.

**MassTransit Automatic DLQ:**
If the retry policy is exhausted (fails 3 times), MassTransit automatically moves the message to an **Error Queue**.
*   **Naming:** `_error` (e.g., `inventory-service-queue_error`).
*   **Architect Action:** You set up a monitor on the Error Queue. An architect/dev inspects the message, fixes the bug or data, and re-queues it manually.

#### 3. The Outbox Pattern (At-Least-Once Delivery)
**Problem:** In the `OrderController` above, we save to the DB, and *then* publish.
*   If the DB save succeeds, but RabbitMQ is down, the publish fails.
*   Result: Order is in DB, but Inventory never gets the message. Data Inconsistency.

**Solution: Transactional Outbox.**
MassTransit supports Entity Framework Core Outbox natively.

**Configuring Outbox (Robust Solution):**
```csharp
// Program.cs
x.AddEntityFrameworkOutbox<YourDbContext>(o =>
{
    o.QueryDelay = TimeSpan.FromSeconds(1);
    o.UseBusOutbox();
});
```
**How it works:**
1.  The `Publish` call actually writes the message into a table inside your SQL Database (Outbox Table).
2.  This happens inside the *same* transaction as your Order insert.
3.  A background service reads the Outbox table and pushes messages to RabbitMQ.
4.  **Result:** If RabbitMQ is down, the message sits safely in your DB until RabbitMQ recovers.

#### 4. Idempotency (Handling Duplicates)
RabbitMQ guarantees "At Least Once" delivery. This means a message might be delivered twice.
*   **Scenario:** Consumer processes a message, updates DB, but crashes before sending "Ack" to RabbitMQ. RabbitMQ resends the message.
*   **Problem:** You deduct stock twice.

**Solution:**
You must design your consumer to be idempotent.

```csharp
public class InventoryConsumer : IConsumer<OrderCreated>
{
    public async Task Consume(ConsumeContext<OrderCreated> context)
    {
        // Check if this OrderId has already been processed
        if (await _dbContext.ProcessedOrders.AnyAsync(x => x.Id == context.Message.OrderId))
        {
            // Already processed! Ignore it.
            return; 
        }

        // Deduct Stock
        // ...

        // Mark as Processed
        _dbContext.ProcessedOrders.Add(new ProcessedOrder { Id = context.Message.OrderId });
        await _dbContext.SaveChangesAsync();
    }
}
```

### Summary Checklist for Production

1.  **Topology:** Use `Topic Exchanges` for flexibility, not direct queues.
2.  **Durability:** Ensure Queues and Exchanges are declared as `Durable: true` (MassTransit does this by default).
3.  **Retries:** Implement `Intervals` retry for transient errors.
4.  **DLQ:** Monitor Error Queues actively.
5.  **Outbox:** Implement the Outbox pattern to synchronize DB and Message Bus.
6.  **Idempotency:** Design consumers to handle duplicate messages safely.

This architecture ensures that even if your database crashes, RabbitMQ goes down, or your code throws bugs, your system will eventually reach a consistent state without losing data.
