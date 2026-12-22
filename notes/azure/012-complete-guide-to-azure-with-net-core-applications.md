<!-- part: Azure for .NET Core Applications -->
# Azure with .NET Core Applications — Complete Developer Guide (Deepseek)
> From your notes · Deepseek · updated 13 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A guide to hosting and running .NET Core apps on Azure, starting with the hosting options. Pick the host by how much control and container support you need; App Service is the default.

```mermaid
flowchart TD
    N["Need to host .NET"] --> Q1{"Containers needed?"}
    Q1 -->|"No"| Q2{"Event driven?"}
    Q2 -->|"Yes"| FN["Azure Functions"]
    Q2 -->|"No"| AS["App Service"]
    Q1 -->|"Yes"| Q3{"Need full Kubernetes?"}
    Q3 -->|"Yes"| AKS["AKS"]
    Q3 -->|"No"| CA["Container Apps"]
```

### Key points
- **App Service** - managed PaaS for web apps and APIs.
- **App settings** - override appsettings.json and appear as environment variables.
- **Hierarchical config** - use double underscore in env var names, for example My__Hierarchical__Key.
- **Connection strings** - read via GetConnectionString.
- **Functions** - serverless, event driven.
- **Container Apps** - serverless containers with scale to zero.
- **AKS** - full control and full operational cost.
- **Slots** - staging slots enable zero-downtime swaps.

### Quick example
```bash
az webapp config appsettings set -g MyRG -n my-app \
  --settings "My__Hierarchical__Key=value" "ASPNETCORE_ENVIRONMENT=Production"
# Azure with .NET Core Applications — Complete Developer Guide (Deepseek)
```

> [!TIP]
> Know that colons in config keys become double underscores in environment variables on Linux App Service.
<!-- visual:end -->

Complete Guide to Azure with .NET Core Applications

PART 1: AZURE FUNDAMENTALS FOR .NET DEVELOPERS

1. Azure Hosting Options for .NET Applications

1.1 Azure App Service

Azure App Service is a fully managed Platform-as-a-Service (PaaS) for hosting web applications, REST APIs, and mobile backends.

Configuration Example:

```csharp
// Program.cs - Configuring App Service settings
var builder = WebApplication.CreateBuilder(args);

// Access App Service environment variables
var connectionString = builder.Configuration.GetConnectionString("MyDbConnection");
var hierarchicalConfig = builder.Configuration["My:Hierarchical:Config:Data"];

// App Service settings override appsettings.json values in production
builder.Services.AddControllers();
```

Key Features:

· Automatic load balancing
· Auto-scaling capabilities
· Deployment slots for zero-downtime deployments
· Built-in authentication
· Custom domain support

1.2 Azure Container Apps

Azure Container Apps is a fully managed serverless container service for running containerized applications at scale.

Resource Types:

· Apps: Continuously running services (ASP.NET Core Web APIs)
· Jobs: Short-lived tasks designed to run to completion

Configuration Example:

```csharp
// Program.cs - Container App configuration
var builder = WebApplication.CreateBuilder(args);

// Configure Forwarded Headers for ingress
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = 
        ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownNetworks.Clear();
    options.KnownProxies.Clear();
});

// Use environment variables for configuration (cloud-native best practice)
var serviceBusConnection = Environment.GetEnvironmentVariable("ServiceBusConnection");
```

2. Microservices Architecture on Azure

2.1 Microservices Design Principles

Microservices provide benefits like scalability, agility, and independent deployments.

Key Concepts:

· Bounded Contexts: Isolate domains using Domain-Driven Design
· Stateless Services: Design services without storing state locally
· Independent Scaling: Each service scales based on its own load
· Containerization: Package services as containers for consistency

2.2 Deployment Options

Azure Container Apps vs Azure Kubernetes Service (AKS):

Aspect Container Apps AKS
Management Fully managed serverless Control plane managed, nodes managed by you
Complexity Low - abstracted platform High - full Kubernetes expertise needed
Scaling Built-in KEDA auto-scaling Manual or custom auto-scaling
Use Case Microservices, event-driven apps Complex orchestration needs

Azure Container Apps Architecture Example:

```csharp
// Service Registration with Dapr Components
// Order Service - Publishes messages to Service Bus
public class OrderService
{
    private readonly DaprClient _daprClient;
    
    public async Task PlaceOrder(Order order)
    {
        // Publish event using Dapr pub-sub
        await _daprClient.PublishEventAsync("order-events", "OrderPlaced", order);
    }
}

// Consumer Service - Subscribes to messages
public class BillingService
{
    [Topic("order-events", "OrderPlaced")]
    public async Task HandleOrderPlaced(Order order)
    {
        // Process billing independently
        await ProcessPayment(order);
    }
}
```

Azure Service Bus serves as the enterprise message broker with queues and publish-subscribe topics.

PART 2: EVENT-DRIVEN ARCHITECTURE

3. Event-Driven Architecture Fundamentals

Event-driven architecture is a fire-and-forget approach where producers publish events and consumers react asynchronously.

3.1 Synchronous vs Asynchronous Communication

Aspect Synchronous (REST/gRPC) Asynchronous (Events)
Response Caller blocks waiting Fire-and-forget
Use Case Queries, operations needing immediate answer Fan-out, buffering load, decoupling teams
Coupling Tight coupling Loose coupling
Resilience Cascading failures Isolated failures
Complexity Simpler to trace Eventual consistency, harder debugging

3.2 The Outbox Pattern

The most common reliability bug in event-driven systems is ensuring event publication when database write succeeds.

Problem: If you publish an event after saving to the database, the application can crash between the database write and the event publish, causing the event to be lost forever.

Solution - Outbox Pattern:

```csharp
// 1. Command Handler - Write business change and outbox row in same transaction
public sealed class PlaceOrderHandler : IRequestHandler<PlaceOrderCommand, Guid>
{
    private readonly IOrderRepository _orders;
    private readonly IOutbox _outbox;
    private readonly IUnitOfWork _uow;

    public async Task<Guid> Handle(PlaceOrderCommand cmd, CancellationToken ct)
    {
        var order = Order.Place(cmd.CustomerId, cmd.Lines);
        
        // Write to database + outbox in a single transaction
        await _orders.AddAsync(order, ct);
        _outbox.Enqueue(new OrderPlacedIntegrationEvent(
            order.Id, order.Total.Amount, DateTimeOffset.UtcNow));
        await _uow.SaveChangesAsync(ct);
        
        return order.Id;
    }
}

// 2. Background Publisher - Reads outbox and publishes to Service Bus
public sealed class OutboxPublisher : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            var events = await _outbox.GetUnpublishedEvents();
            foreach (var evt in events)
            {
                await _serviceBus.PublishAsync(evt);
                await _outbox.MarkAsPublished(evt.Id);
            }
            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
        }
    }
}

// 3. Consumer - Each service subscribes independently
public sealed class BillingOrderPlacedConsumer : IConsumer<OrderPlacedIntegrationEvent>
{
    private readonly IPaymentService _payment;
    private readonly IInbox _inbox;

    public async Task Consume(ConsumeContext<OrderPlacedIntegrationEvent> ctx)
    {
        // Idempotency check - prevent duplicate processing
        if (await _inbox.AlreadyProcessed(ctx.Message.EventId)) return;
        
        await _payment.CaptureAsync(ctx.Message.OrderId, ctx.Message.Total);
        
        await _inbox.MarkProcessed(ctx.Message.EventId);
    }
}
```

Benefits:

· Controller has only 3 dependencies (IMediator, repositories, unit of work)
· Checkout latency is just DB write + outbox row (~10ms)
· New consumers can be added without editing producer code
· Consumer failures are isolated; DLQs make failures visible
· Distributed tracing follows correlation ID across services

4. Azure Services for Event-Driven Architecture

4.1 Azure Service Bus

Service Bus is a fully managed enterprise message broker with queues and publish-subscribe topics.

Key Features:

· Topics and Subscriptions: Publish-subscribe pattern
· Dead-Letter Queues (DLQ): Capture undeliverable messages
· Duplicate Detection: Prevent duplicate processing
· Sessions: FIFO ordering guarantee
· Auto-Forwarding: Forward messages between entities

Configuration Example:

```csharp
// Install: Azure.Messaging.ServiceBus
using Azure.Messaging.ServiceBus;

// Create a Service Bus client
var client = new ServiceBusClient(connectionString);

// Send to topic
var sender = client.CreateSender("order-events");
var message = new ServiceBusMessage(JsonSerializer.Serialize(orderEvent));
message.CorrelationId = orderEvent.Id.ToString();
await sender.SendMessageAsync(message);

// Receive from subscription
var processor = client.CreateProcessor("order-events", "billing-subscription");
processor.ProcessMessageAsync += async args =>
{
    var orderEvent = JsonSerializer.Deserialize<OrderPlacedEvent>(args.Message.Body);
    await ProcessOrder(orderEvent);
    await args.CompleteMessageAsync(args.Message);
};
processor.ProcessErrorAsync += args => Task.CompletedTask;
await processor.StartProcessingAsync();
```

4.2 Azure Event Hubs

Event Hubs is designed for high-throughput event streaming (180-270 articles/minute).

Use Cases:

· Real-time data ingestion
· Telemetry processing
· High-velocity event streams

Authentication Options:

1. Connection String (Simpler for development)
2. Managed Identity + Microsoft Entra ID (Recommended for production)

Event Hubs with Managed Identity Example:

```csharp
// Install: Azure.Messaging.EventHubs
using Azure.Messaging.EventHubs;
using Azure.Identity;

// Use Managed Identity for passwordless authentication
var credential = new DefaultAzureCredential();
var fullyQualifiedNamespace = "your-eventhubs-namespace.servicebus.windows.net";
var producer = new EventHubProducerClient(fullyQualifiedNamespace, "orders", credential);

using EventDataBatch eventBatch = await producer.CreateBatchAsync();
eventBatch.TryAdd(new EventData(JsonSerializer.SerializeToUtf8Bytes(order)));
await producer.SendAsync(eventBatch);
```

4.3 Azure Event Grid

Event Grid is for event routing with push delivery and built-in retry logic.

Comparison:

Service Use Case Characteristics
Service Bus Enterprise messaging Pull-based, FIFO, DLQ, sessions
Event Hubs Big data streaming High throughput, partitioned
Event Grid Event routing Push-based, filtering, webhooks

5. Distributed Tracing and Observability

5.1 OpenTelemetry with Application Insights

Distributed tracing tracks a user request as it traverses multiple services.

Setup Example:

```csharp
// Install: Azure.Monitor.OpenTelemetry.AspNetCore
// Install: OpenTelemetry.Instrumentation.AspNetCore
// Install: OpenTelemetry.Instrumentation.SqlClient
// Install: OpenTelemetry.Instrumentation.StackExchangeRedis

var builder = WebApplication.CreateBuilder(args);

// 1. Configure logging through OpenTelemetry
builder.Logging.AddOpenTelemetry(o => 
{
    o.IncludeFormattedMessage = true;
    o.IncludeScopes = true;
});

// 2. Add OpenTelemetry with Azure Monitor
var appInsightsConnectionString = builder.Configuration["APPLICATIONINSIGHTS_CONNECTION_STRING"];

builder.Services.AddOpenTelemetry()
    .UseAzureMonitor(o => o.ConnectionString = appInsightsConnectionString)
    .WithMetrics(metrics => metrics
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddSqlClientInstrumentation()
        .AddRuntimeInstrumentation())
    .WithTracing(tracing => tracing
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddSqlClientInstrumentation()
        .AddSource(DiagnosticsConfig.ActivitySource.Name));

var app = builder.Build();
app.UseOpenTelemetryPrometheusScrapingEndpoint();
app.Run();
```

Benefits:

· End-to-end trace visibility across HTTP and Service Bus boundaries
· Correlation IDs automatically propagated
· Metrics, logs, traces, and exceptions captured

5.2 Application Insights

Application Insights is an extensible Application Performance Management service.

Monitoring Capabilities:

· Application logs
· Performance metrics
· Live Metrics Stream
· Custom Events
· Failed request tracking
· Dependency tracking

PART 3: SCALABLE .NET APPLICATIONS ON AZURE

6. Scaling Strategies

6.1 Auto-scaling with KEDA

Azure Container Apps uses KEDA (Kubernetes Event-Driven Autoscaling) to scale containers based on incoming events.

Scalers Supported:

· Azure Service Bus (queue length)
· Azure Event Hubs (partition count)
· Azure Redis Cache (connection count)
· Custom metrics

KEDA Scaler Configuration:

```yaml
# Azure with .NET Core Applications — Complete Developer Guide (Deepseek)
apiVersion: app.containers.azure.com/v1alpha1
kind: ContainerApp
metadata:
  name: order-processor
spec:
  template:
    containers:
    - name: processor
      image: myregistry.azurecr.io/processor:latest
  scale:
    minReplicas: 0
    maxReplicas: 10
    rules:
    - name: servicebus-scaler
      custom:
        type: azure-servicebus
        metadata:
          queueName: orders-queue
          namespace: mynamespace.servicebus.windows.net
```

6.2 Queue-Based Load Leveling

Queue-based load leveling decouples the frontend from backend services.

Benefits:

· Handles traffic spikes gracefully
· Prevents backend overload
· Allows backend scaling independently

Modern Web App Pattern Example:

```csharp
// Frontend sends requests to queue
public class TicketController
{
    private readonly ServiceBusSender _sender;
    
    public async Task<IActionResult> RenderTicketAsync(string ticketId)
    {
        // Send request to Service Bus queue
        await _sender.SendMessageAsync(new ServiceBusMessage(JsonSerializer.Serialize(new {
            TicketId = ticketId,
            RequestId = Guid.NewGuid()
        })));
        
        return Accepted(new { RequestId = Guid.NewGuid() });
    }
}

// Backend microservice processes queue messages
public class TicketRendererService
{
    [FunctionName("ProcessTicketRenderRequests")]
    public async Task Run(
        [ServiceBusTrigger("ticket-render-queue")] ServiceBusReceivedMessage message,
        ILogger log)
    {
        var request = JsonSerializer.Deserialize<TicketRenderRequest>(message.Body);
        var image = await RenderTicketImage(request.TicketId);
        
        // Save to blob storage
        await _blobService.UploadAsync($"tickets/{request.RequestId}.png", image);
    }
}
```

7. Resiliency Patterns

7.1 Circuit Breaker Pattern

```csharp
// Install: Polly
using Polly;
using Polly.CircuitBreaker;

// Define circuit breaker policy
var circuitBreakerPolicy = Policy<HttpResponseMessage>
    .Handle<HttpRequestException>()
    .Or<TaskCanceledException>()
    .AdvancedCircuitBreakerAsync(
        failureThreshold: 0.5,        // Break when 50% of requests fail
        samplingDuration: TimeSpan.FromSeconds(30),
        minimumThroughput: 8,
        durationOfBreak: TimeSpan.FromSeconds(60)
    );

// Use with HttpClient
var retryPolicy = Policy
    .Handle<HttpRequestException>()
    .Or<BrokenCircuitException>()
    .WaitAndRetryAsync(3, retryAttempt => 
        TimeSpan.FromSeconds(Math.Pow(2, retryAttempt)));

var resilientPolicy = Policy.WrapAsync(retryPolicy, circuitBreakerPolicy);

// Usage
var response = await resilientPolicy.ExecuteAsync(async () =>
    await httpClient.GetAsync("https://api.example.com/data"));
```

7.2 Retry with Exponential Backoff

```csharp
// For Service Bus operations
var retryOptions = new ServiceBusRetryOptions
{
    Mode = ServiceBusRetryMode.Exponential,
    MaxRetries = 3,
    Delay = TimeSpan.FromSeconds(2),
    MaxDelay = TimeSpan.FromSeconds(30)
};

var client = new ServiceBusClient(connectionString, new ServiceBusClientOptions
{
    RetryOptions = retryOptions
});

// For Azure SQL with Entity Framework
services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(connectionString, sqlOptions => 
    {
        sqlOptions.EnableRetryOnFailure(
            maxRetryCount: 5,
            maxRetryDelay: TimeSpan.FromSeconds(30),
            errorNumbersToAdd: null);
    }));
```

7.3 Dead Letter Queues (DLQ)

Service Bus includes built-in DLQ for undeliverable messages.

```csharp
// Consumer with DLQ handling
var processor = client.CreateProcessor(queueName, new ServiceBusProcessorOptions
{
    MaxDeliveryCount = 3,  // After 3 failed attempts, message goes to DLQ
    AutoCompleteMessages = false
});

processor.ProcessMessageAsync += async args =>
{
    try
    {
        await ProcessMessage(args.Message);
        await args.CompleteMessageAsync(args.Message);
    }
    catch (Exception ex)
    {
        // Message goes to DLQ after MaxDeliveryCount attempts
        await args.AbandonMessageAsync(args.Message);
        // Or manually dead-letter
        await args.DeadLetterMessageAsync(args.Message, 
            deadLetterReason: "Processing failed",
            deadLetterErrorDescription: ex.Message);
    }
};

// Monitor DLQ
var dlqProcessor = client.CreateProcessor($"{queueName}/$DeadLetterQueue");
dlqProcessor.ProcessMessageAsync += async args =>
{
    // Handle dead-lettered messages
    var reason = args.Message.DeadLetterReason;
    var description = args.Message.DeadLetterErrorDescription;
    // Investigate and fix processing issues
};
```

PART 4: AZURE CONFIGURATION AND DEPLOYMENT

8. Application Configuration

8.1 Environment Variables

Use environment variables instead of appsettings.json for cloud deployments.

```csharp
// Program.cs
var builder = WebApplication.CreateBuilder(args);

// Environment variables override appsettings.json
var connectionString = builder.Configuration["MyDbConnection"];

// Hierarchical configuration uses '__' as delimiter
// App Service setting: My__Hierarchical__Config__Data
var hierarchicalValue = builder.Configuration["My:Hierarchical:Config:Data"];
```

Setting in Azure:

```bash
# Azure with .NET Core Applications — Complete Developer Guide (Deepseek)
az webapp config appsettings set \
    --name <app-name> \
    --resource-group <resource-group> \
    --settings "MyDbConnection=Server=tcp:..." \
    --settings "My__Hierarchical__Config__Data=some value"
```

8.2 Managed Identities (Passwordless Authentication)

Managed identities eliminate the need to manage credentials in code.

Setup:

1. Enable System-assigned managed identity on App Service/Container App
2. Grant RBAC roles to the identity
3. Use DefaultAzureCredential in code

```csharp
// Install: Azure.Identity
using Azure.Identity;

// Connect to Service Bus without connection string
var credential = new DefaultAzureCredential();
var client = new ServiceBusClient(
    "mynamespace.servicebus.windows.net", 
    credential);

// Connect to Key Vault
var secretClient = new SecretClient(
    new Uri("https://mykeyvault.vault.azure.net"), 
    credential);

// Connect to SQL with managed identity
var connectionString = builder.Configuration.GetConnectionString("MyDbConnection");
// Connection string: "Server=tcp:myserver.database.windows.net;Authentication=Active Directory Managed Identity;Database=mydb;"
```

Role Assignment Example:

```bash
# Azure with .NET Core Applications — Complete Developer Guide (Deepseek)
az role assignment create \
    --assignee <managed-identity-client-id> \
    --role "Azure Event Hubs Data Sender" \
    --scope /subscriptions/<subscription-id>/resourceGroups/<rg>/providers/Microsoft.EventHub/namespaces/<namespace>
```

9. Continuous Integration and Deployment

9.1 CI/CD Pipeline

```yaml
# Azure with .NET Core Applications — Complete Developer Guide (Deepseek)
name: Deploy to Container Apps

on:
  push:
    branches: [ main ]
  pull_request:
    branches: [ main ]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Setup .NET
      uses: actions/setup-dotnet@v3
      with:
        dotnet-version: '8.0.x'
    
    - name: Restore dependencies
      run: dotnet restore
    
    - name: Build
      run: dotnet build --configuration Release --no-restore
    
    - name: Test
      run: dotnet test --configuration Release --no-build --verbosity normal
    
    - name: Publish
      run: dotnet publish --configuration Release --output ./publish
    
    - name: Build container image
      uses: docker/build-push-action@v4
      with:
        context: .
        push: true
        tags: ${{ secrets.REGISTRY_LOGIN_SERVER }}/myapp:${{ github.sha }}
    
    - name: Deploy to Container Apps
      uses: azure/container-apps-deploy-action@v1
      with:
        appSourcePath: ${{ github.workspace }}
        acrName: ${{ secrets.ACR_NAME }}
        imageToDeploy: ${{ secrets.REGISTRY_LOGIN_SERVER }}/myapp:${{ github.sha }}
        resourceGroup: ${{ secrets.AZURE_RESOURCE_GROUP }}
        containerAppName: myapp-containerapp
```

PART 5: DEPLOYMENT CHALLENGES AND SOLUTIONS

10. Common Azure Deployment Challenges

10.1 HTTP Error 500.31 - ANCM Failed to Find Native Dependencies

Problem: Application targets Microsoft.WindowsDesktop.App framework, but Azure App Service only supports Microsoft.AspNetCore.App for web applications.

Solutions:

Option 1: Change Target Framework (Recommended):

```xml
<!-- .csproj -->
<PropertyGroup>
    <TargetFramework>net8.0</TargetFramework>
    <UseAppHost>false</UseAppHost>
</PropertyGroup>
```

Option 2: Self-Contained Deployment:

```bash
dotnet publish -c Release -r win-x64 --self-contained true
```

10.2 Runtime Mismatch

Problem: Application targets preview runtime not installed on Azure.

Solutions:

1. Install appropriate site extension (x86 or x64) matching application bitness
2. Use self-contained deployment
3. Switch to non-preview runtime version

10.3 32-bit vs 64-bit Issues

Problem: 32-bit module missing after OS update.

Solution:

· Ensure App Service platform setting matches application bitness
· In App Service Configuration → General Settings, set Platform to 64-bit if using x64
· Reinstall ASP.NET Core Hosting Bundle

11. Dapr - Distributed Application Runtime

Dapr helps developers overcome inherent challenges in distributed applications like state management and service invocation.

11.1 Dapr Components

Dapr provides building blocks for microservices:

Component Purpose
Service-to-Service Invocation Resilient service discovery and invocation
State Management Distributed state with pluggable stores (Redis, Cosmos DB)
Publish-Subscribe Event messaging with Service Bus, Event Hubs
Output Bindings Trigger external services (Blob Storage, Event Hubs)
Observability Distributed tracing, metrics

11.2 Dapr in Azure Container Apps

```csharp
// Enable Dapr in Container App
// Azure Container Apps provides managed Dapr

// 1. State Store - Azure Cache for Redis
// Configure state store component
// In service code:
var state = await _daprClient.GetStateAsync<string>("statestore", "order-123");
await _daprClient.SaveStateAsync("statestore", "order-123", orderJson);

// 2. Pub-Sub - Service Bus
await _daprClient.PublishEventAsync("pubsub", "OrderPlaced", order);

// 3. Output Binding - Blob Storage
await _daprClient.InvokeBindingAsync("storage", "create", receiptData);
```

Benefits of Dapr:

· Swap components by changing configuration, not code
· Over 70 available components
· Managed version in Container Apps
· Enables polyglot microservices

PART 6: MODERN WEB APP PATTERN

12. The Modern Web App Pattern

The Modern Web App pattern extends the Reliable Web App pattern with strategies for transforming monolithic applications to modern web apps.

12.1 Strangler Fig Pattern

Incrementally migrate a monolithic application to microservices.

Implementation:

```csharp
// Feature Management to toggle between legacy and new implementation
// Install: Microsoft.FeatureManagement

public class TicketController
{
    private readonly IFeatureManager _featureManager;
    private readonly IServiceBusSender _serviceBusSender;
    
    public async Task<IActionResult> RenderTicketImage(string ticketId)
    {
        // Use feature flag to control routing
        if (await _featureManager.IsEnabledAsync("UseTicketRenderingMicroservice"))
        {
            // Send request to Service Bus queue
            await _serviceBusSender.SendMessageAsync(new
            {
                TicketId = ticketId,
                RequestId = Guid.NewGuid()
            });
            return Accepted();
        }
        else
        {
            // Legacy in-process rendering
            var image = await RenderInProcess(ticketId);
            return File(image, "image/png");
        }
    }
}
```

12.2 Queue-Based Load Leveling with Competing Consumers

Pattern Implementation:

```
┌─────────────┐    ┌─────────────────┐    ┌────────────────┐
│  API Layer  │───▶│ Service Bus    │───▶│ Multiple       │
│  (Producer) │    │ Queue          │    │ Consumer       │
└─────────────┘    └─────────────────┘    │ Instances      │
                                          └────────────────┘
```

```yaml
# Azure with .NET Core Applications — Complete Developer Guide (Deepseek)
scale:
  minReplicas: 0
  maxReplicas: 20
  rules:
  - name: queue-scaler
    custom:
      type: azure-servicebus
      metadata:
        queueName: ticket-render-queue
        namespace: mynamespace.servicebus.windows.net
        messageCount: "true"
```

12.3 Distributed Tracing Setup

```csharp
// Complete OpenTelemetry setup for the Modern Web App
var builder = WebApplication.CreateBuilder(args);

// 1. Logging
builder.Logging.AddOpenTelemetry(o => 
{
    o.IncludeFormattedMessage = true;
    o.IncludeScopes = true;
});

// 2. Metrics and Tracing
builder.Services.AddOpenTelemetry()
    .UseAzureMonitor(o => 
        o.ConnectionString = builder.Configuration["ApplicationInsights:ConnectionString"])
    .WithMetrics(metrics => metrics
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddRuntimeInstrumentation()
        .AddProcessInstrumentation())
    .WithTracing(tracing => tracing
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddSqlClientInstrumentation()
        .AddAzureClientInstrumentation()
        .AddSource("Microsoft.Azure.ServiceBus"));

// 3. Configure for distributed traces across Service Bus
services.AddSingleton<IMessageHandler, OrderPlacedHandler>();

// 4. Health checks for Container Apps
builder.Services.AddHealthChecks()
    .AddDbContextCheck<ApplicationDbContext>()
    .AddAzureServiceBusQueue(queueName: "orders", connectionString: "..." )
    .AddRedis(connectionString: "...");
```

13. Best Practices Summary

Area Best Practice Azure Service
Hosting Use managed container services Azure Container Apps
Message Broker Enterprise messaging for reliability Service Bus
Events High-throughput streaming Event Hubs
State Management Distributed state with Dapr Azure Cache for Redis, Cosmos DB
Observability Structured logging + distributed tracing Application Insights + OpenTelemetry
Authentication Managed identities (passwordless) Microsoft Entra ID
Scaling KEDA-based auto-scaling Container Apps with KEDA
Configuration Environment variables, Key Vault App Configuration, Key Vault
Resiliency Retry, Circuit Breaker, DLQ Polly, Service Bus
Deployment Infrastructure as Code Bicep, ARM, Terraform

CONCLUSION

Key Takeaways

1. Azure Container Apps provides the ideal platform for .NET microservices with managed Dapr and KEDA support
2. Event-Driven Architecture decouples services and enables independent scaling, but requires the Outbox Pattern for reliable event publishing
3. Service Bus provides enterprise messaging capabilities including DLQ, FIFO sessions, and publish-subscribe topics
4. Managed Identities enable passwordless authentication, eliminating credential management
5. OpenTelemetry with Application Insights provides distributed tracing across service boundaries
6. KEDA auto-scaling based on queue length ensures cost-effective resource usage
7. Strangler Fig pattern enables incremental migration from monolith to microservices

Architecture Stack Reference

```
┌─────────────────────────────────────────────────────────────┐
│                     Azure Container Apps                    │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  .NET 8 Microservices with Dapr                        │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  │ │
│  │  │ Order       │  │ Billing     │  │ Notifications│  │ │
│  │  │ Service     │  │ Service     │  │ Service      │  │ │
│  │  └─────────────┘  └─────────────┘  └─────────────┘  │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                             │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  Dapr Components                                      │ │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌──────────┐  │ │
│  │  │ Pub-Sub │ │ State   │ │ Binding │ │ Service  │  │ │
│  │  │ Service │ │ Store   │ │ Blob    │ │ Invoke   │  │ │
│  │  └─────────┘ └─────────┘ └─────────┘ └──────────┘  │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                            │
         ┌──────────────────┼──────────────────┐
         ▼                  ▼                  ▼
┌────────────────┐ ┌────────────────┐ ┌────────────────┐
│ Azure Service  │ │ Azure Redis   │ │ Azure Blob     │
│ Bus            │ │ Cache         │ │ Storage        │
│ (Messaging)    │ │ (State Store) │ │ (Bindings)     │
└────────────────┘ └────────────────┘ └────────────────┘
```

This architecture provides:

· Scalability: Auto-scaling based on events
· Resilience: Circuit breakers, retries, DLQ
· Observability: Distributed tracing, metrics, logs
· Security: Managed identities, RBAC, Key Vault
· Cost Optimization: Serverless consumption, scaling to zero

<!-- examples:start -->
## More examples & practice

The note describes the outbox pattern, KEDA scaling, resilience and Dapr with sketches and interfaces. These examples fill in the missing parts: a concrete EF Core outbox, a Container Apps scale rule in Bicep, a .NET 8 resilience pipeline, and the Dapr component and subscription wiring.

### Example 1 — A working outbox with EF Core
The note's handler uses `_outbox.Enqueue` and a publisher loop, but not the table or the transaction. With EF Core, one `SaveChangesAsync` writes the order and the outbox row together.
```csharp
public class OutboxMessage
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Type { get; set; } = default!;
    public string Payload { get; set; } = default!;
    public DateTime CreatedUtc { get; set; } = DateTime.UtcNow;
    public DateTime? PublishedUtc { get; set; }
}

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OutboxMessage> Outbox => Set<OutboxMessage>();
}

// Handler: business row + outbox row, ONE transaction
public async Task<Guid> PlaceOrder(AppDbContext db, PlaceOrderCommand cmd, CancellationToken ct)
{
    var order = Order.Place(cmd.CustomerId, cmd.Lines);
    db.Orders.Add(order);
    db.Outbox.Add(new OutboxMessage
    {
        Type = nameof(OrderPlacedIntegrationEvent),
        Payload = JsonSerializer.Serialize(
            new OrderPlacedIntegrationEvent(order.Id, order.Total.Amount, DateTimeOffset.UtcNow))
    });
    await db.SaveChangesAsync(ct);   // both rows commit, or neither does
    return order.Id;
}

// Publisher: a BackgroundService must create its own scope for the DbContext
public sealed class OutboxPublisher(IServiceScopeFactory scopes, ServiceBusSender sender)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            using var scope = scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            var batch = await db.Outbox
                .Where(m => m.PublishedUtc == null)
                .OrderBy(m => m.CreatedUtc)
                .Take(50)
                .ToListAsync(stoppingToken);

            foreach (var m in batch)
            {
                await sender.SendMessageAsync(new ServiceBusMessage(m.Payload)
                {
                    MessageId = m.Id.ToString(),   // lets Service Bus duplicate detection help
                    Subject = m.Type
                }, stoppingToken);
                m.PublishedUtc = DateTime.UtcNow;
            }
            await db.SaveChangesAsync(stoppingToken);
            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
        }
    }
}
```
If the app crashes after sending but before `SaveChangesAsync`, the row is sent again on restart. That is why consumers need the inbox check shown in the note, and why `MessageId` is set.

**Why it matters:** the event can never be lost, because it lives in the same database transaction as the order. Duplicates are possible, so the consumer must be idempotent.

### Example 2 — A queue-length scale rule for Container Apps in Bicep
The note's KEDA YAML uses an ARM-style layout, and `messageCount: "true"` is not a number. In Bicep, a Service Bus scale rule takes the queue name, a numeric `messageCount`, and an authentication reference.
```bicep
param location string = resourceGroup().location
param environmentId string
param image string
param serviceBusNamespace string = 'mynamespace'
@secure()
param serviceBusConnectionString string

resource processor 'Microsoft.App/containerApps@2023-05-01' = {
  name: 'order-processor'
  location: location
  properties: {
    managedEnvironmentId: environmentId
    configuration: {
      secrets: [
        { name: 'sb-connection', value: serviceBusConnectionString }
      ]
    }
    template: {
      containers: [
        {
          name: 'processor'
          image: image
          resources: { cpu: json('0.5'), memory: '1Gi' }
        }
      ]
      scale: {
        minReplicas: 0
        maxReplicas: 10
        rules: [
          {
            name: 'queue-length'
            custom: {
              type: 'azure-servicebus'
              metadata: {
                queueName: 'orders-queue'
                namespace: serviceBusNamespace
                messageCount: '20'          // one replica per 20 waiting messages
              }
              auth: [
                { secretRef: 'sb-connection', triggerParameter: 'connection' }
              ]
            }
          }
        ]
      }
    }
  }
}
```
Rough scaling result:
```text
Queue length   Replicas
0              0   (scaled to zero)
45             3   (ceil(45 / 20))
400            10  (capped by maxReplicas)
```
**Why it matters:** scaling on queue length reacts before CPU rises, and `minReplicas: 0` means you pay nothing while the queue is empty. Expect a cold start on the first message.

### Example 3 — Retry and circuit breaker with the .NET 8 resilience handler
The note uses the older `Policy.WrapAsync` style around a raw `HttpClient`. In .NET 8, `Microsoft.Extensions.Http.Resilience` attaches the same ideas to a typed client in a few lines.
```csharp
// dotnet add package Microsoft.Extensions.Http.Resilience
using Microsoft.Extensions.Http.Resilience;
using Polly;

builder.Services.AddHttpClient<IPaymentApi, PaymentApi>(c =>
        c.BaseAddress = new Uri("https://payments.example.com"))
    .AddResilienceHandler("payments", pipeline =>
    {
        pipeline.AddTimeout(TimeSpan.FromSeconds(10));              // total budget

        pipeline.AddRetry(new HttpRetryStrategyOptions
        {
            MaxRetryAttempts = 3,
            Delay = TimeSpan.FromSeconds(1),
            BackoffType = DelayBackoffType.Exponential,
            UseJitter = true                                         // avoids retry storms
        });

        pipeline.AddCircuitBreaker(new HttpCircuitBreakerStrategyOptions
        {
            FailureRatio = 0.5,                                      // open at 50% failures
            SamplingDuration = TimeSpan.FromSeconds(30),
            MinimumThroughput = 8,
            BreakDuration = TimeSpan.FromSeconds(60)
        });
    });

public interface IPaymentApi { Task<bool> CaptureAsync(Guid orderId, decimal amount); }

public class PaymentApi(HttpClient http) : IPaymentApi
{
    public async Task<bool> CaptureAsync(Guid orderId, decimal amount)
    {
        var response = await http.PostAsJsonAsync("/capture", new { orderId, amount });
        return response.IsSuccessStatusCode;
    }
}
```
When the circuit is open, calls fail immediately with `BrokenCircuitException` instead of waiting 10 seconds each. If you just want sensible defaults, `.AddStandardResilienceHandler()` adds a similar pipeline in one call.

**Why it matters:** the policies live in DI configuration, not scattered through business code, and every call through this client gets them.

### Example 4 — Dapr publish and subscribe in Container Apps, end to end
The note shows `[Topic]` on a class method and the `DaprClient` calls, but not the component file or the endpoint mapping. Dapr calls your app over HTTP, so the subscriber must be an endpoint.
```yaml
# pubsub.yaml - Dapr component for Container Apps (az containerapp env dapr-component set)
componentType: pubsub.azure.servicebus.topics
version: v1
metadata:
  - name: namespaceName
    value: "mynamespace.servicebus.windows.net"
  - name: azureClientId          # managed identity of the app
    value: "<user-assigned-identity-client-id>"
scopes:
  - order-service
  - billing-service
```
```csharp
// dotnet add package Dapr.AspNetCore
var builder = WebApplication.CreateBuilder(args);
builder.Services.AddDaprClient();
var app = builder.Build();

app.UseCloudEvents();      // Dapr wraps messages in CloudEvents
app.MapSubscribeHandler(); // exposes /dapr/subscribe so Dapr discovers the topics

// billing-service: subscriber
app.MapPost("/order-placed", [Topic("pubsub", "order-events")] (OrderPlaced evt, ILogger<Program> log) =>
{
    log.LogInformation("Billing order {OrderId} for {Total}", evt.OrderId, evt.Total);
    return Results.Ok();
});

// order-service: publisher
app.MapPost("/orders", async (OrderPlaced evt, DaprClient dapr) =>
{
    await dapr.PublishEventAsync("pubsub", "order-events", evt);
    return Results.Accepted();
});

app.Run();

public record OrderPlaced(Guid OrderId, decimal Total);
```
```text
order-service   -> POST /orders                 202 Accepted
billing-service -> Billing order 5b1c... for 129.90
```
**Why it matters:** the code only knows the component name `pubsub`. Moving from Service Bus to another broker changes the YAML file, not the C#.

> [!TIP]
> The note's `[Topic]` attribute on a service class method does nothing by itself. Dapr needs an HTTP endpoint (or a controller action) to call.

### Practice
1. Set the app setting `My__Hierarchical__Config__Data` on a Linux App Service from the CLI and read it in C#.
   **Answer:**
   ```bash
   az webapp config appsettings set -g MyRG -n my-app --settings "My__Hierarchical__Config__Data=hello"
   ```
   ```csharp
   var value = builder.Configuration["My:Hierarchical:Config:Data"]; // "hello"
   ```
2. In Example 2, the queue holds 100 messages and `messageCount` is `20`. How many replicas will KEDA ask for, with `maxReplicas: 10`?
   **Answer:** 5 (100 / 20). Below `maxReplicas`, so 5.
3. In Example 1, why is it safe that the publisher can send the same message twice?
   **Answer:** the outbox guarantees at-least-once delivery. The consumer records the `MessageId` in an inbox and skips messages it has already handled, so a duplicate has no effect.
<!-- examples:end -->
