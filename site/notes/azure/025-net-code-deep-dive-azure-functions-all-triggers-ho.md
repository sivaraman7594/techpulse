<!-- part: Setup Guides & Code Deep-Dives -->
# .NET Code Deep-Dive — Azure Functions Triggers & Azure SDK Usage (Claude)
> From your notes · Claude · updated 9 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> The code-level companion to the setup guide: how .NET implements Azure Functions with every trigger type and wires up each architecture. Use the isolated worker model, which is the current standard and the only option for .NET 8 and later.

```mermaid
flowchart LR
    H["Functions host"] -->|"gRPC"| W["Isolated worker: your .NET code"]
    HT["HTTP"] --> H
    TM["Timer"] --> H
    QU["Queue / Service Bus"] --> H
    BL["Blob"] --> H
    EH["Event Hubs / Event Grid"] --> H
    CS["Cosmos DB"] --> H
    W --> DI["DI, middleware, App Insights"]
```

### Key points
- **Isolated worker** - separate process from the host, full control of dependencies and middleware.
- **In-process** - legacy model reaching end of support in 2026; migrate.
- **ConfigureFunctionsWebApplication** - enables ASP.NET Core integration.
- **Triggers** - HTTP, Timer, Queue, Service Bus, Blob, Event Hubs, Event Grid, Cosmos DB.
- **Bindings** - declarative input and output instead of manual SDK code.
- **DI** - register services in Program.cs as in ASP.NET Core.
- **Telemetry** - AddApplicationInsightsTelemetryWorkerService.
- **Durable Functions** - orchestration for long workflows.

### Quick example
```csharp
public class OrderFunctions(ILogger<OrderFunctions> log)
{
    [Function("ProcessOrder")]
    public void Run([ServiceBusTrigger("orders", Connection = "ServiceBus")] string message)
    {
        log.LogInformation("Received {Message}", message);
    }

    [Function("Nightly")]
    public void Timer([TimerTrigger("0 0 2 * * *")] TimerInfo timer)
        => log.LogInformation("Nightly job at 02:00");
}
// Logs "Received ..." for each queue message and runs nightly
```

> [!TIP]
> Use identity-based connections (ServiceBus__fullyQualifiedNamespace) instead of connection strings, and keep functions idempotent.
<!-- visual:end -->

## .NET Code Deep-Dive — Azure Functions (All Triggers) & How .NET Handles Every Architecture Scenario

This is the CODE-level companion to your Azure setup guide — while that guide covered WHICH Azure services to provision and HOW to configure them, this covers exactly how your **.NET application code** implements, manages, and wires up each scenario, with full working examples for every Azure Functions trigger type.

---

# .NET Code Deep-Dive — Azure Functions Triggers & Azure SDK Usage (Claude)

## 1.1 Isolated Worker Model vs In-Process — Which to Use

**What changed and why it matters:** Older Functions ran "in-process," sharing the SAME .NET runtime process as the Functions host itself — this coupled your app's .NET version tightly to whatever version the Functions host used internally, and limited middleware/DI flexibility. The **Isolated Worker Model** (the current recommended default, and REQUIRED for .NET 8+ apps) runs your function code in its OWN separate process, communicating with the Functions host over gRPC — giving you full control over your app's dependency versions, standard ASP.NET Core-style middleware and DI, and independence from the host's internal runtime.

```csharp
// Program.cs - Isolated Worker Model setup
var host = new HostBuilder()
    .ConfigureFunctionsWebApplication()
    .ConfigureServices(services =>
    {
        services.AddApplicationInsightsTelemetryWorkerService();
        services.AddScoped<IOrderService, OrderService>();
        services.AddDbContext<AppDbContext>(options => options.UseSqlServer(Environment.GetEnvironmentVariable("SqlConnectionString")));
    })
    .Build();
host.Run();
```

**Interview Q&A:**

**Q: Why does the Isolated Worker Model matter for dependency injection and testing?**
A: Because your function code runs in its own process with standard `HostBuilder`/`IServiceCollection` configuration, you get the SAME DI patterns used in any ASP.NET Core app — constructor injection, scoped/singleton lifetimes, and the ability to unit test your function's LOGIC by directly instantiating classes with mocked dependencies, rather than being constrained by the older in-process model's more limited hosting integration.

---

# .NET Code Deep-Dive — Azure Functions Triggers & Azure SDK Usage (Claude)

```csharp
public class OrderFunctions
{
    private readonly IOrderService _orderService;
    public OrderFunctions(IOrderService orderService) => _orderService = orderService;

    [Function("CreateOrder")]
    public async Task<HttpResponseData> CreateOrder(
        [HttpTrigger(AuthorizationLevel.Function, "post", Route = "orders")] HttpRequestData req)
    {
        var dto = await req.ReadFromJsonAsync<CreateOrderDto>();
        var order = await _orderService.CreateAsync(dto);

        var response = req.CreateResponse(HttpStatusCode.Created);
        await response.WriteAsJsonAsync(order);
        return response;
    }

    [Function("GetOrder")]
    public async Task<HttpResponseData> GetOrder(
        [HttpTrigger(AuthorizationLevel.Function, "get", Route = "orders/{id}")] HttpRequestData req, int id)
    {
        var order = await _orderService.GetByIdAsync(id);
        var response = req.CreateResponse(order == null ? HttpStatusCode.NotFound : HttpStatusCode.OK);
        if (order != null) await response.WriteAsJsonAsync(order);
        return response;
    }
}
```

**AuthorizationLevel options and why they matter:**

| Level | Meaning |
|---|---|
| `Anonymous` | No key required — public endpoint |
| `Function` | Requires a function-specific or host key in the request |
| `Admin` | Requires the master key — highest privilege |

**When to genuinely use HTTP-triggered Functions over App Service Web API:** Low-traffic or bursty admin/webhook-style endpoints where scale-to-zero cost savings matter more than avoiding cold starts — NOT as a wholesale replacement for a continuously-traffic-receiving primary API, where App Service's always-on nature avoids cold-start latency entirely.

---

# .NET Code Deep-Dive — Azure Functions Triggers & Azure SDK Usage (Claude)

```csharp
[Function("NightlyCleanup")]
public async Task Run([TimerTrigger("0 0 2 * * *")] TimerInfo timer)   // CRON: 2:00 AM daily
{
    _logger.LogInformation("Nightly cleanup starting at {Time}", DateTime.UtcNow);
    await _cleanupService.PurgeOldRecordsAsync();
}
```

**CRON expression breakdown (`{second} {minute} {hour} {day} {month} {day-of-week}`):**
- `0 0 2 * * *` → every day at 2:00:00 AM
- `0 */15 * * * *` → every 15 minutes
- `0 0 0 1 * *` → midnight on the 1st of every month

**Why Timer Triggers, not just a `while(true)` loop in a hosted service:** A Timer Trigger on a Consumption plan means Azure only spins up compute for the BRIEF window the job actually runs, rather than paying for a continuously-running process that's idle 99% of the time — genuinely cost-efficient for infrequent scheduled work.

---

# .NET Code Deep-Dive — Azure Functions Triggers & Azure SDK Usage (Claude)

```csharp
// Queue trigger
[Function("ProcessPaymentQueue")]
public async Task Run([ServiceBusTrigger("payment-queue", Connection = "ServiceBusConnection")] string message,
    FunctionContext context)
{
    var payment = JsonSerializer.Deserialize<PaymentRequest>(message);
    await _paymentService.ProcessAsync(payment);
}

// Topic + Subscription trigger (pub/sub, per Section 5 of your setup guide)
[Function("HandleOrderPlaced")]
public async Task Run(
    [ServiceBusTrigger("order-placed", "inventory-sub", Connection = "ServiceBusConnection")] string message)
{
    var evt = JsonSerializer.Deserialize<OrderPlacedEvent>(message);
    await _inventoryService.ReserveStockAsync(evt.OrderId);
}
```

**Manual message settlement — completing, abandoning, dead-lettering (the idempotency/reliability details from your challenges guide):**
```csharp
[Function("HandleOrderPlacedWithManualControl")]
public async Task Run(
    [ServiceBusTrigger("order-placed", "inventory-sub", Connection = "ServiceBusConnection", IsSessionsEnabled = false)]
    ServiceBusReceivedMessage message,
    ServiceBusMessageActions messageActions)
{
    try
    {
        var evt = JsonSerializer.Deserialize<OrderPlacedEvent>(message.Body);
        if (await _context.ProcessedEvents.AnyAsync(e => e.EventId == evt.EventId))
        {
            await messageActions.CompleteMessageAsync(message);   // already processed, idempotent skip
            return;
        }
        await _inventoryService.ReserveStockAsync(evt.OrderId);
        await messageActions.CompleteMessageAsync(message);
    }
    catch (Exception ex) when (message.DeliveryCount >= 5)
    {
        await messageActions.DeadLetterMessageAsync(message, "MaxRetriesExceeded", ex.Message);
    }
}
```
**Why manual settlement matters here, versus the default auto-complete behavior:** By default, the Functions runtime auto-completes the message if your function returns without throwing — fine for simple cases, but for the idempotency and custom dead-lettering logic covered in your resilience guide, you need EXPLICIT control over exactly when a message is considered done, abandoned, or dead-lettered, which requires switching to the `ServiceBusReceivedMessage` + `ServiceBusMessageActions` parameter pattern shown above instead of the simpler string-body version.

---

# .NET Code Deep-Dive — Azure Functions Triggers & Azure SDK Usage (Claude)

```csharp
[Function("HandleBlobUploaded")]
public async Task Run([EventGridTrigger] CloudEvent cloudEvent)
{
    if (cloudEvent.Type == "Microsoft.Storage.BlobCreated")
    {
        var data = cloudEvent.Data.ToObjectFromJson<StorageBlobCreatedEventData>();
        await _fileProcessor.ProcessNewFileAsync(data.Url);
    }
}
```
**Why Event Grid Functions specifically suit reacting to Azure PLATFORM events (not custom business events):** Event Grid natively integrates as an event SOURCE for dozens of Azure services (Blob Storage, Resource Groups, IoT Hub) — this trigger type is the direct, built-in way to react to "a blob was uploaded" or "a resource was created" without writing custom polling logic.

---

# .NET Code Deep-Dive — Azure Functions Triggers & Azure SDK Usage (Claude)

```csharp
[Function("ProcessTelemetryBatch")]
public async Task Run([EventHubTrigger("device-telemetry", Connection = "EventHubConnection")] EventData[] events)
{
    // Note: receives a BATCH of events, not one at a time - reflects Event Hub's high-throughput design
    foreach (var evt in events)
    {
        var telemetry = JsonSerializer.Deserialize<DeviceTelemetry>(evt.EventBody.ToString());
        await _telemetryService.RecordAsync(telemetry);
    }
}
```
**Why this trigger receives an ARRAY, unlike Service Bus's single-message trigger:** Event Hub is built for high-VOLUME streaming — processing events one at a time would be far less efficient at scale. Batching lets your function process many events per invocation, amortizing the per-invocation overhead across the whole batch — a direct reflection of WHY you chose Event Hub over Service Bus for this workload in the first place (per the decision framework in your EDA guide).

---

# .NET Code Deep-Dive — Azure Functions Triggers & Azure SDK Usage (Claude)

```csharp
[Function("ProcessUploadedDocument")]
public async Task Run([BlobTrigger("uploads/{name}", Connection = "StorageConnection")] Stream blobStream, string name)
{
    using var reader = new StreamReader(blobStream);
    var content = await reader.ReadToEndAsync();
    await _documentProcessor.ExtractAndSaveAsync(name, content);
}
```
**Blob Trigger vs Event Grid Trigger for the SAME "blob uploaded" scenario — why two options exist:** The native Blob Trigger polls the storage container on a schedule internally (simpler to set up, but can have detection LATENCY — not instant), while an Event Grid-based trigger for the same event is PUSH-based and near-instant, at the cost of slightly more setup (an Event Grid subscription pointing at the storage account). For latency-sensitive processing, prefer the Event Grid route; for simplicity where a short delay is acceptable, the native Blob Trigger is fine.

---

# .NET Code Deep-Dive — Azure Functions Triggers & Azure SDK Usage (Claude)

```csharp
[Function("ProcessSimpleQueueMessage")]
public async Task Run([QueueTrigger("simple-tasks", Connection = "StorageConnection")] string message)
{
    await _taskProcessor.HandleAsync(message);
}
```
**Storage Queue vs Service Bus Queue — why both exist, quick recap for Functions context:** Storage Queues are simpler and cheaper, suited for basic FIFO-ish task queuing without needing sessions, transactions, or dead-lettering sophistication. Service Bus Queues (Section 4 above) are the right choice when you need those enterprise messaging features — this is the SAME decision framework from your EDA guide, just showing up again at the trigger-code level.

---

# .NET Code Deep-Dive — Azure Functions Triggers & Azure SDK Usage (Claude)

```csharp
[Function("ProcessOrderChanges")]
public async Task Run([CosmosDBTrigger(
    databaseName: "OrdersDb", containerName: "Orders",
    Connection = "CosmosDBConnection", LeaseContainerName = "leases", CreateLeaseContainerIfNotExists = true)]
    IReadOnlyList<Order> changedOrders)
{
    foreach (var order in changedOrders)
        await _searchIndexService.UpdateIndexAsync(order);   // e.g., keep a search index in sync with Cosmos changes
}
```
**Why the `LeaseContainerName` matters — a genuinely important config detail:** Cosmos DB's Change Feed needs a separate "lease" container to track WHICH changes have already been processed (especially important with multiple function instances processing the SAME change feed in parallel, dividing up the work) — omitting or misconfiguring this can cause either missed changes or duplicate processing.

---

# .NET Code Deep-Dive — Azure Functions Triggers & Azure SDK Usage (Claude)

**The problem Durable Functions solve:** A plain Function is stateless and short-lived — coordinating a MULTI-STEP process (the Saga pattern from your Microservices guide: reserve stock → charge payment → ship order, with compensation if any step fails) across potentially LONG durations (waiting hours/days for a human approval, for example) isn't something a normal Function can do on its own.

```csharp
// Orchestrator function - defines the WORKFLOW, doesn't do the actual work itself
[Function("OrderSagaOrchestrator")]
public async Task<string> RunOrchestrator([OrchestrationTrigger] TaskOrchestrationContext context)
{
    var orderId = context.GetInput<int>();
    try
    {
        await context.CallActivityAsync("ReserveStock", orderId);
        await context.CallActivityAsync("ChargePayment", orderId);
        await context.CallActivityAsync("ShipOrder", orderId);
        return "Completed";
    }
    catch (Exception)
    {
        // compensating actions, per the Saga pattern from your architecture guide
        await context.CallActivityAsync("ReleaseStock", orderId);
        await context.CallActivityAsync("RefundPayment", orderId);
        return "Failed - Compensated";
    }
}

// Activity functions - do the actual individual work, called BY the orchestrator
[Function("ReserveStock")]
public async Task ReserveStock([ActivityTrigger] int orderId) => await _inventoryService.ReserveAsync(orderId);

// Client function - starts the orchestration (often triggered by an HTTP call or a Service Bus message)
[Function("StartOrderSaga")]
public async Task<HttpResponseData> Start(
    [HttpTrigger(AuthorizationLevel.Function, "post")] HttpRequestData req,
    [DurableClient] DurableTaskClient client)
{
    var orderId = await req.ReadFromJsonAsync<int>();
    string instanceId = await client.ScheduleNewOrchestrationInstanceAsync("OrderSagaOrchestrator", orderId);
    return client.CreateCheckStatusResponse(req, instanceId);
}
```

**Why this is genuinely the .NET-native implementation of the Saga Orchestration pattern from your architecture guide:** Durable Functions automatically handles CHECKPOINTING orchestration state (so a long-running workflow survives a process restart/redeploy without losing its place), replays the orchestrator function deterministically to resume exactly where it left off, and gives you this coordination logic in ORDINARY C# control flow (try/catch, loops) rather than manually wiring up a state machine — this is precisely why Durable Functions was named as the Orchestration-style Saga implementation option in your architecture guide.

**Other Durable Functions patterns worth knowing:**
- **Fan-out/Fan-in** — start many activities in parallel, wait for all to complete (`Task.WhenAll(context.CallActivityAsync(...) for each item)`), useful for batch processing.
- **Human interaction / external events** — `await context.WaitForExternalEvent("ApprovalReceived")` pauses the orchestration (potentially for days) until an external system calls back to signal approval, without consuming compute while waiting.

---

# .NET Code Deep-Dive — Azure Functions Triggers & Azure SDK Usage (Claude)

```csharp
[Function("NotifyOrderShipped")]
[SignalROutput(HubName = "orderHub")]
public SignalRMessageAction Run([ServiceBusTrigger("order-shipped", Connection = "ServiceBusConnection")] string message)
{
    var evt = JsonSerializer.Deserialize<OrderShippedEvent>(message);
    return new SignalRMessageAction("StatusChanged")
    {
        GroupName = $"order-{evt.OrderId}",
        Arguments = new object[] { evt.NewStatus }
    };
}
```
**Why this is a clean implementation of the "Notification Service" pattern from your frontend-integration guide:** This single Function IS effectively the bridge service described there — triggered by a Service Bus event, and using the SignalR OUTPUT BINDING to push to connected browser clients, without you manually managing an `IHubContext` or connection lifecycle — the binding handles routing the message to Azure SignalR Service on your behalf.

---

# .NET Code Deep-Dive — Azure Functions Triggers & Azure SDK Usage (Claude)

**Synchronous (from your Architecture guide, Section 2.3), implemented via Typed HttpClients:**
```csharp
builder.Services.AddHttpClient<IInventoryClient, InventoryClient>(client =>
    client.BaseAddress = new Uri(builder.Configuration["Services:Inventory:BaseUrl"]))
    .AddResilienceHandler("inventory-resilience", b => { b.AddRetry(...); b.AddCircuitBreaker(...); b.AddTimeout(...); });
```

**Asynchronous, implemented via a hosted BackgroundService consuming Service Bus (the NON-Functions alternative to Section 4's trigger, when your service is ALREADY a long-running App Service/Container App rather than a Function):**
```csharp
public class OrderEventConsumer : BackgroundService
{
    private readonly ServiceBusClient _client;
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var processor = _client.CreateProcessor("order-placed", "inventory-sub");
        processor.ProcessMessageAsync += async args =>
        {
            await _inventoryService.ReserveStockAsync(args.Message.Body.ToString());
            await args.CompleteMessageAsync(args.Message);
        };
        await processor.StartProcessingAsync(stoppingToken);
    }
}
// Program.cs
builder.Services.AddHostedService<OrderEventConsumer>();
```

**Why choose a `BackgroundService` in a normal App Service/Container App over an Azure Function for the SAME Service Bus consumption task:** If your service ALREADY runs continuously (hosting a Web API, for example), adding a `BackgroundService` consumer to that SAME process avoids the overhead/complexity of a SEPARATE Function App, and keeps related logic co-located. Reach for a dedicated Function specifically when the consumption logic is naturally independent, needs its OWN independent scaling, or when you want the Consumption plan's scale-to-zero economics for genuinely infrequent event volume.

---

## Master Trigger Reference Table

| Trigger | Use Case | Key .NET Attribute |
|---|---|---|
| HTTP | REST endpoints, webhooks | `[HttpTrigger]` |
| Timer | Scheduled/recurring jobs | `[TimerTrigger("CRON")]` |
| Service Bus | Reliable business event consumption | `[ServiceBusTrigger]` |
| Event Grid | Reacting to Azure resource events | `[EventGridTrigger]` |
| Event Hub | High-throughput stream processing | `[EventHubTrigger]` (batched) |
| Blob | File upload processing | `[BlobTrigger]` |
| Queue (Storage) | Simple task queuing | `[QueueTrigger]` |
| Cosmos DB | Change feed / data sync | `[CosmosDBTrigger]` |
| Durable (Orchestration) | Multi-step workflows, Sagas | `[OrchestrationTrigger]` + `[ActivityTrigger]` |
| SignalR (output) | Pushing real-time messages | `[SignalROutput]` |

---

## Final Interview Framing

The strongest signal in this area is being able to say, for ANY trigger type, **not just what it does but WHY you'd choose it over the alternatives** — Blob Trigger vs Event-Grid-driven blob processing (polling vs push), Service Bus Trigger vs a `BackgroundService` consumer in the same process (dedicated scaling vs co-location), Durable Functions Orchestration vs Choreography for a Saga (central visibility vs simplicity). Naming the trigger attribute alone is table-stakes; explaining the TRADE-OFF against its alternative is what demonstrates you've actually built and reasoned about these systems.

<!-- examples:start -->
## More examples & practice

The note shows one trigger at a time. These examples add what is described only in words: unit testing a function, returning to several outputs, Durable fan-out and approval, host.json tuning and worker middleware.

### Example 1 — Unit test a function with plain mocks
The Q&A says the isolated model lets you test function logic by creating the class directly. A trigger that takes a `string` makes this easy, with no host needed.
```csharp
using System.Text.Json;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;

public class PaymentFunctions(IPaymentService payments, ILogger<PaymentFunctions> log)
{
    [Function("ProcessPaymentQueue")]
    public Task Run([ServiceBusTrigger("payment-queue", Connection = "ServiceBusConnection")] string message)
    {
        var payment = JsonSerializer.Deserialize<PaymentRequest>(message)
                      ?? throw new InvalidOperationException("Empty payment message");
        log.LogInformation("Processing payment {Id}", payment.PaymentId);
        return payments.ProcessAsync(payment);
    }
}

public class PaymentFunctionsTests
{
    [Fact]
    public async Task Run_passes_deserialized_payment_to_service()
    {
        var service = new Mock<IPaymentService>();
        var sut = new PaymentFunctions(service.Object, NullLogger<PaymentFunctions>.Instance);

        await sut.Run("""{"PaymentId":"p-1","Amount":25.50}""");

        service.Verify(s => s.ProcessAsync(
            It.Is<PaymentRequest>(p => p.PaymentId == "p-1" && p.Amount == 25.50m)), Times.Once);
    }

    [Fact]
    public async Task Run_throws_on_invalid_json()
    {
        var sut = new PaymentFunctions(Mock.Of<IPaymentService>(), NullLogger<PaymentFunctions>.Instance);
        await Assert.ThrowsAsync<JsonException>(() => sut.Run("not json"));
    }
}
```
**Why it matters:** Keep the function method thin: parse, then call a service. All logic lives in classes you can test without Azure.

### Example 2 — One HTTP call, a queue message and an HTTP response
An HTTP-triggered function accepts an order and must also publish an `order-placed` message. With ASP.NET Core integration, return a class that holds both outputs.
```csharp
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using System.Text.Json;

public class CreateOrderOutputs
{
    [ServiceBusOutput("order-placed", Connection = "ServiceBusConnection")]
    public string? Message { get; set; }

    [HttpResult]
    public IActionResult Response { get; set; } = default!;
}

public class OrderApi(IOrderService orders)
{
    [Function("CreateOrder")]
    public async Task<CreateOrderOutputs> Run(
        [HttpTrigger(AuthorizationLevel.Function, "post", Route = "orders")] HttpRequest req)
    {
        var dto = await req.ReadFromJsonAsync<CreateOrderDto>();
        if (dto is null) return new CreateOrderOutputs { Response = new BadRequestResult() };

        var order = await orders.CreateAsync(dto);
        return new CreateOrderOutputs
        {
            Message = JsonSerializer.Serialize(new { order.Id, order.Total }),
            Response = new CreatedResult($"/api/orders/{order.Id}", order)
        };
    }
}
```
```text
POST /api/orders  ->  201 Created
Location: /api/orders/42
(and a message {"Id":42,"Total":59.9} appears on topic order-placed)
```
**Why it matters:** No `ServiceBusSender` code is needed. A message is sent only when the method returns an output with `Message` set.

### Example 3 — Durable fan-out/fan-in and an approval with a timeout
The note mentions both patterns in one line each. Here they are as code. An orchestrator must be deterministic, so use `context.CurrentUtcDateTime`, never `DateTime.UtcNow`.
```csharp
using Microsoft.Azure.Functions.Worker;
using Microsoft.DurableTask;
using Microsoft.DurableTask.Client;

public static class BatchWorkflows
{
    // Fan-out / fan-in: process all pending orders in parallel
    [Function("ProcessPendingOrders")]
    public static async Task<int> Fan([OrchestrationTrigger] TaskOrchestrationContext ctx)
    {
        int[] ids = await ctx.CallActivityAsync<int[]>("GetPendingOrderIds");
        var tasks = ids.Select(id => ctx.CallActivityAsync<bool>("ProcessOrder", id));
        bool[] results = await Task.WhenAll(tasks);
        return results.Count(ok => ok);
    }

    // Human approval, with a 3-day timeout
    [Function("RefundApproval")]
    public static async Task<string> Approve([OrchestrationTrigger] TaskOrchestrationContext ctx)
    {
        using var cts = new CancellationTokenSource();
        Task<bool> approval = ctx.WaitForExternalEvent<bool>("ApprovalReceived");
        Task timeout = ctx.CreateTimer(ctx.CurrentUtcDateTime.AddDays(3), cts.Token);

        Task winner = await Task.WhenAny(approval, timeout);
        if (winner == approval)
        {
            cts.Cancel();   // cancel the timer
            return approval.Result ? "Approved" : "Rejected";
        }
        return "TimedOut";
    }

    // Called by a manager's web page: sends the approval into the waiting orchestration
    [Function("SubmitApproval")]
    public static async Task Submit(
        [HttpTrigger(AuthorizationLevel.Function, "post", Route = "approve/{instanceId}")] HttpRequestData req,
        [DurableClient] DurableTaskClient client, string instanceId)
    {
        await client.RaiseEventAsync(instanceId, "ApprovalReceived", true);
    }
}
```
**Why it matters:** While waiting for approval the orchestration uses no compute. If neither the event nor the timer arrives, the workflow still ends cleanly after 3 days.

### Example 4 — host.json tuning for Service Bus and Event Hubs
Defaults work for demos. For real load you set concurrency, lock renewal and checkpoint frequency in `host.json`.
```json
{
  "version": "2.0",
  "extensions": {
    "serviceBus": {
      "maxConcurrentCalls": 16,
      "maxAutoLockRenewalDuration": "00:05:00"
    },
    "eventHubs": {
      "maxEventBatchSize": 100,
      "batchCheckpointFrequency": 5,
      "prefetchCount": 300
    }
  },
  "retry": {
    "strategy": "exponentialBackoff",
    "maxRetryCount": 5,
    "minimumInterval": "00:00:02",
    "maximumInterval": "00:05:00"
  },
  "logging": {
    "applicationInsights": {
      "samplingSettings": { "isEnabled": true, "excludedTypes": "Request" }
    }
  }
}
```
**Why it matters:** `batchCheckpointFrequency: 5` checkpoints after every 5 batches, not every one, so there are fewer storage writes. The `retry` block is a function-level retry that applies to triggers that do not have their own redelivery. Service Bus triggers rely on the queue's `MaxDeliveryCount` instead.

### Example 5 — Worker middleware for logging every failure
The note says the isolated model supports middleware. This one logs every unhandled exception with the function name, then rethrows so retries and dead-lettering still work.
```csharp
using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Middleware;

public sealed class ExceptionLoggingMiddleware : IFunctionsWorkerMiddleware
{
    public async Task Invoke(FunctionContext context, FunctionExecutionDelegate next)
    {
        try
        {
            await next(context);
        }
        catch (Exception ex)
        {
            var log = context.GetLogger<ExceptionLoggingMiddleware>();
            log.LogError(ex, "Function {Function} failed (invocation {Id})",
                context.FunctionDefinition.Name, context.InvocationId);
            throw;   // do not swallow: the runtime must still see the failure
        }
    }
}

// Program.cs
var host = new HostBuilder()
    .ConfigureFunctionsWebApplication(worker =>
        worker.UseMiddleware<ExceptionLoggingMiddleware>())
    .ConfigureServices(s => s.AddApplicationInsightsTelemetryWorkerService())
    .Build();
host.Run();
```
```text
fail: ExceptionLoggingMiddleware[0] Function ProcessPaymentQueue failed (invocation 6f1c...)
      System.InvalidOperationException: Empty payment message
```
**Why it matters:** It is one place for cross-cutting behaviour. Swallowing the exception would make the runtime think the message succeeded.

### Practice
1. Which `CancellationTokenSource` call stops the durable timer after an approval arrives?
   **Answer:** `cts.Cancel()`. An uncancelled timer keeps the orchestration running until it fires.
2. Why can't an orchestrator use `DateTime.UtcNow`?
   **Answer:** The orchestrator is replayed from history and must give the same result each time. Use `context.CurrentUtcDateTime`.
3. How do you let one function return both an HTTP response and a Service Bus message?
   **Answer:** Return a class with `[HttpResult]` on the response property and `[ServiceBusOutput]` on the message property.
<!-- examples:end -->
