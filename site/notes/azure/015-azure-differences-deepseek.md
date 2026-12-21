<!-- part: Interview Q&A & Cloud Comparisons -->
# Azure Service Differences for .NET Developers — Compute, Data & Messaging (Deepseek)
> From your notes · Deepseek · updated 13 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A topic map for .NET on Azure: identity, compute, data, messaging, storage, monitoring, networking, DevOps, scaling and common challenges, each with options compared. The recurring answer is to choose the service by workload shape, and authenticate with Managed Identity.

```mermaid
flowchart LR
    G["Azure for .NET"] --> I["Identity"]
    G --> C["Compute"]
    G --> D["Data"]
    G --> M["Messaging"]
    G --> S["Storage"]
    G --> O["Monitoring"]
    G --> N["Networking"]
    G --> V["DevOps"]
    G --> P["Scaling"]
```

### Key points
- **Identity** - Entra ID, Managed Identity, Microsoft.Identity.Web.
- **Compute** - App Service, Functions, Container Apps, AKS.
- **Data** - Azure SQL, Cosmos DB, Redis cache.
- **Messaging** - Service Bus for commands, Event Grid for events, Event Hubs for streams.
- **Storage** - Blob for files, Queues for simple work items.
- **Observability** - Application Insights and Log Analytics.
- **Network security** - VNet, Private Endpoints, NSGs.
- **Scaling** - autoscale rules and the right plan tier.
- **Challenges** - throttling, transient faults, cold starts, secret handling.

### Quick example
```csharp
builder.Services.AddAzureClients(c =>
{
    c.AddBlobServiceClient(new Uri("https://mystore.blob.core.windows.net"));
    c.UseCredential(new DefaultAzureCredential());
});
// Blob client authenticates through Managed Identity in Azure, developer login locally
```

> [!TIP]
> Compare options with a reason (for example Service Bus versus Storage Queues: ordering, dead-lettering and transactions) rather than reciting features.
<!-- visual:end -->

## Complete Azure Guide for .NET Core Developers

**A Comprehensive Guide to Azure Services, Challenges, and Solutions for .NET Applications**

---

## Table of Contents
1. [Azure Authentication & Identity](#1-azure-authentication--identity)
2. [Azure Compute Services](#2-azure-compute-services)
3. [Azure Data Services](#3-azure-data-services)
4. [Azure Messaging & Integration](#4-azure-messaging--integration)
5. [Azure Storage](#5-azure-storage)
6. [Azure Monitoring & Observability](#6-azure-monitoring--observability)
7. [Azure Networking & Security](#7-azure-networking--security)
8. [Azure DevOps & CI/CD](#8-azure-devops--cicd)
9. [Azure Scaling & Performance](#9-azure-scaling--performance)
10. [Common Challenges & Solutions](#10-common-challenges--solutions)
11. [Appendices](#appendices)

---

## 1. Azure Authentication & Identity

### 1.1 Authentication Methods Overview

| Authentication Method | Description | Use Case | .NET Implementation |
| --- | --- | --- | --- |
| **Managed Identity** | Azure-managed service principal | Azure-hosted applications | `DefaultAzureCredential` |
| **Client Secret** | Application ID + Secret | Service-to-service communication | `ConfidentialClientApplication` |
| **Client Certificate** | X.509 Certificate | High-security scenarios | `WithCertificate()` |
| **Interactive Browser** | User login via browser | Interactive applications | `AcquireTokenInteractive` |
| **Device Code Flow** | Device code for CLI/headless | CLI applications | `AcquireTokenWithDeviceCode` |
| **Username/Password** | Direct credentials | Legacy/Testing | `AcquireTokenByUsernamePassword` |

### 1.2 Managed Identity Configuration

| Component | Description | Azure Configuration | .NET Code |
| --- | --- | --- | --- |
| **System-Assigned** | Identity tied to resource | Enable in App Service | `new DefaultAzureCredential()` |
| **User-Assigned** | Standalone identity resource | Create identity and assign | `new DefaultAzureCredential(new DefaultAzureCredentialOptions { ManagedIdentityClientId = clientId })` |
| **RBAC Roles** | Permission assignments | Azure Portal / CLI | `role assignment create` |
| **Scope** | Resource level access | Subscription/Resource Group/Resource | `--scope /subscriptions/...` |

### 1.3 Token Management Best Practices

| Best Practice | Description | Implementation |
| --- | --- | --- |
| **Token Caching** | Cache tokens to reduce authentication calls | `IMemoryCache`, `IDistributedCache` |
| **Token Refresh** | Refresh tokens before expiration | `AcquireTokenSilent()` |
| **Retry Logic** | Handle transient authentication failures | `Polly` retry policies |
| **Token Validation** | Validate tokens before use | `TokenValidationParameters` |
| **Scope Management** | Request minimal required scopes | `new[] { "api://scope" }` |

### 1.4 Code Example: DefaultAzureCredential Configuration

```csharp
// Program.cs - Configure authentication with retry logic
var builder = WebApplication.CreateBuilder(args);

// Configure credential with retry policy
var credentialOptions = new DefaultAzureCredentialOptions
{
    Retry = {
        MaxRetries = 3,
        Delay = TimeSpan.FromSeconds(2),
        MaxDelay = TimeSpan.FromSeconds(30)
    }
};

var credential = new DefaultAzureCredential(credentialOptions);

// Register services with credential
builder.Services.AddSingleton<BlobServiceClient>(sp =>
    new BlobServiceClient(
        new Uri("https://mystorage.blob.core.windows.net"),
        credential));

// Register Secret Client
builder.Services.AddSingleton<SecretClient>(sp =>
    new SecretClient(
        new Uri("https://mykeyvault.vault.azure.net"),
        credential));

// Register Service Bus Client
builder.Services.AddSingleton<ServiceBusClient>(sp =>
    new ServiceBusClient(
        "mynamespace.servicebus.windows.net",
        credential));
```

---

## 2. Azure Compute Services

### 2.1 Compute Services Comparison

| Service | Type | Management | Scaling | Best For | .NET Support |
| --- | --- | --- | --- | --- | --- |
| **App Service** | PaaS | Fully managed | Auto-scaling | Web Apps, APIs | Full .NET Core/5+ |
| **Container Apps** | Serverless Container | Managed Dapr/KEDA | Event-driven | Microservices | .NET Core in containers |
| **AKS** | Kubernetes | Managed control plane | Custom | Complex orchestration | .NET Core containers |
| **VM Scale Sets** | IaaS | Self-managed | Manual/Auto | Legacy apps | .NET Framework/Core |
| **Functions** | FaaS | Fully managed | Event-driven | Event processing | .NET Core/Isolated |

### 2.2 App Service Configuration Settings

| Setting | Description | Recommendation | Impact |
| --- | --- | --- | --- |
| **Always On** | Keep app loaded | Enabled | Reduces cold starts |
| **HTTP/2** | HTTP/2 protocol support | Enabled | Improved performance |
| **Min TLS** | Minimum TLS version | 1.2 | Security compliance |
| **WebSockets** | WebSocket support | As needed | Real-time features |
| **Remote Debugging** | Debug in production | Disabled | Security risk |
| **App Settings** | Configuration overrides | Use environment variables | Configuration management |

### 2.3 Container Apps Scaling Configuration

| Component | Description | Scaling Trigger | Example |
| --- | --- | --- | --- |
| **HTTP Scaler** | Scale based on concurrent requests | `concurrentRequests: "100"` | HTTP traffic |
| **CPU Scaler** | Scale based on CPU utilization | `threshold: "70"` | CPU-intensive workloads |
| **Memory Scaler** | Scale based on memory usage | `threshold: "85"` | Memory-intensive workloads |
| **Service Bus Scaler** | Scale based on queue length | `messageCount: "10"` | Queue processing |
| **Event Hubs Scaler** | Scale based on events | `unprocessedEventThreshold: "100"` | Stream processing |
| **Redis Scaler** | Scale based on Redis list length | `listLength: "50"` | Caching workload |

### 2.4 Code Example: Container App Configuration

```yaml
# Azure Service Differences for .NET Developers — Compute, Data & Messaging (Deepseek)
apiVersion: app.containers.azure.com/v1alpha1
kind: ContainerApp
metadata:
  name: order-processor
spec:
  template:
    containers:
    - name: processor
      image: myregistry.azurecr.io/order-processor:latest
      resources:
        cpu: "1.0"
        memory: "2Gi"
      env:
      - name: DOTNET_GCHeapHardLimit
        value: "1073741824"
      - name: ASPNETCORE_ENVIRONMENT
        value: "Production"
      probes:
        livenessProbe:
          httpGet:
            path: /health/live
            port: 8080
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health/ready
            port: 8080
          initialDelaySeconds: 5
          periodSeconds: 5
  scale:
    minReplicas: 1
    maxReplicas: 20
    rules:
    - name: queue-scaler
      custom:
        type: azure-servicebus
        metadata:
          queueName: orders-queue
          namespace: mynamespace.servicebus.windows.net
          messageCount: "true"
```

---

## 3. Azure Data Services

### 3.1 Database Services Comparison

| Service | Type | Scale | Consistency | Use Case | .NET ORM |
| --- | --- | --- | --- | --- | --- |
| **Azure SQL** | Relational | Vertical/Horizontal | ACID | Transactional workloads | EF Core, Dapper |
| **Cosmos DB** | NoSQL/Multi-model | Global distribution | Multiple levels | Global applications | Cosmos SDK, EF Core |
| **PostgreSQL** | Open-source Relational | Horizontal | ACID | PostgreSQL workloads | Npgsql, EF Core |
| **MySQL** | Open-source Relational | Horizontal | ACID | MySQL workloads | MySqlConnector |
| **Redis Cache** | In-memory | Horizontal | Eventual | Caching, Session | StackExchange.Redis |
| **Table Storage** | NoSQL Key-Value | Horizontal | Strong | Simple data | Azure Storage SDK |

### 3.2 Azure SQL Optimization Best Practices

| Optimization | Description | Implementation | Impact |
| --- | --- | --- | --- |
| **Connection Pooling** | Reuse database connections | `MinPoolSize=10, MaxPoolSize=100` | Reduces connection overhead |
| **Query Optimization** | Efficient queries | Use indexes, projections | Reduces DTU usage |
| **Retry Logic** | Handle transient failures | `EnableRetryOnFailure()` | Improves reliability |
| **Command Timeout** | Query execution timeout | `CommandTimeout=60` | Prevents hanging queries |
| **Batch Processing** | Process in batches | `MaxBatchSize=100` | Improves throughput |
| **Read-Only Replicas** | Offload read queries | Configure read-only replicas | Reduces primary load |

### 3.3 Cosmos DB Partitioning Strategies

| Partition Strategy | Description | Pros | Cons |
| --- | --- | --- | --- |
| **Single Partition** | All data in one partition | Simple, fast queries | Limited to 10GB |
| **Synthetic Key** | Combine fields for distribution | Even distribution | Complex queries |
| **Hash Distribution** | Hash-based partitioning | Predictable distribution | Cross-partition queries |
| **Hierarchical** | Parent-child relationships | Efficient child queries | Complex management |
| **Time-based** | Partition by time | Easy data retention | Hot partitions |

### 3.4 Code Example: Azure SQL Configuration

```csharp
// Program.cs - Configure Azure SQL with retry logic and pooling
var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");

builder.Services.AddDbContextPool<AppDbContext>(options =>
{
    options.UseSqlServer(connectionString, sqlOptions =>
    {
        // Connection pooling
        sqlOptions.MinPoolSize = 10;
        sqlOptions.MaxPoolSize = 100;
        sqlOptions.PoolIdleTimeout = 30;

        // Retry logic
        sqlOptions.EnableRetryOnFailure(
            maxRetryCount: 5,
            maxRetryDelay: TimeSpan.FromSeconds(30),
            errorNumbersToAdd: new[] { 4060, 40197, 40501, 40613, 49918, 49919, 49920, 11001 }
        );

        // Command timeout
        sqlOptions.CommandTimeout(60);
        sqlOptions.MaxBatchSize(100);
    });
});

// Health check for database
builder.Services.AddHealthChecks()
    .AddDbContextCheck<AppDbContext>("Database",
        customTestQuery: async (db, cancellationToken) =>
        {
            var result = await db.Database.ExecuteSqlRawAsync("SELECT 1", cancellationToken);
            return result == 1;
        });
```

### 3.5 Code Example: Cosmos DB Configuration

```csharp
// Program.cs - Configure Cosmos DB
var builder = WebApplication.CreateBuilder(args);

var cosmosEndpoint = builder.Configuration["CosmosDb:Endpoint"];
var cosmosKey = builder.Configuration["CosmosDb:Key"];
var databaseName = builder.Configuration["CosmosDb:DatabaseName"];

builder.Services.AddSingleton<CosmosClient>(sp =>
{
    var options = new CosmosClientOptions
    {
        ConnectionMode = ConnectionMode.Direct,
        MaxRetryAttemptsOnRateLimitedRequests = 5,
        MaxRetryWaitTimeOnRateLimitedRequests = TimeSpan.FromSeconds(30),
        ApplicationName = "MyApp",
        ApplicationRegion = Regions.WestUS,
        ConsistencyLevel = ConsistencyLevel.Session
    };
    return new CosmosClient(cosmosEndpoint, cosmosKey, options);
});

builder.Services.AddSingleton(sp =>
{
    var client = sp.GetRequiredService<CosmosClient>();
    var database = client.GetDatabase(databaseName);
    database.CreateContainerIfNotExistsAsync(
        "Orders",
        "/customerId",
        400);
    return database;
});
```

---

## 4. Azure Messaging & Integration

### 4.1 Messaging Services Comparison

| Service | Pattern | Throughput | Ordering | Use Case | .NET SDK |
| --- | --- | --- | --- | --- | --- |
| **Service Bus** | Enterprise Messaging | High | FIFO Sessions | Business integration | `Azure.Messaging.ServiceBus` |
| **Event Hubs** | Event Streaming | Very High | Partitioned | Telemetry, Analytics | `Azure.Messaging.EventHubs` |
| **Event Grid** | Event Routing | High | Simple | Event-driven architectures | `Azure.Messaging.EventGrid` |
| **Queue Storage** | Simple Queue | Medium | Simple | Background tasks | `Azure.Storage.Queues` |

### 4.2 Service Bus Features

| Feature | Description | Configuration | Best Practice |
| --- | --- | --- | --- |
| **Queues** | Point-to-point messaging | `CreateQueue()` | Use for single consumer |
| **Topics** | Publish-subscribe | `CreateTopic()`, `CreateSubscription()` | Use for multiple consumers |
| **Sessions** | Ordered processing | `EnableSessions = true` | Sequential processing |
| **Dead-Letter Queue** | Failed messages | `EnableDeadLettering = true` | Monitor DLQ regularly |
| **Duplicate Detection** | Prevent duplicates | `DuplicateDetectionHistoryTimeWindow` | Set appropriate window |
| **Auto-Forwarding** | Chain queues | `AutoForwardTo` | Create pipelines |
| **Scheduled Messages** | Delayed delivery | `ScheduledEnqueueTime` | Schedule future processing |

### 4.3 Event Hubs Configuration Parameters

| Parameter | Description | Recommended Value | Impact |
| --- | --- | --- | --- |
| **Partition Count** | Number of partitions | 8-32 | Parallel processing |
| **Consumer Groups** | Independent consumers | 2-10 | Consumer isolation |
| **Retention Days** | Data retention period | 7-30 days | Data availability |
| **Prefetch Count** | Prefetch messages | 300 | Throughput |
| **Cache Event Count** | Cache events locally | 100 | Processing efficiency |
| **Batch Size** | Messages per batch | 100-1000 | Throughput |

### 4.4 Code Example: Service Bus Implementation

```csharp
// Program.cs - Configure Service Bus
var builder = WebApplication.CreateBuilder(args);

// Register Service Bus Client
builder.Services.AddSingleton<ServiceBusClient>(sp =>
{
    var connectionString = builder.Configuration["ServiceBus:ConnectionString"];
    var options = new ServiceBusClientOptions
    {
        TransportType = ServiceBusTransportType.AmqpTcp,
        RetryOptions = new ServiceBusRetryOptions
        {
            Mode = ServiceBusRetryMode.Exponential,
            MaxRetries = 3,
            Delay = TimeSpan.FromSeconds(2),
            MaxDelay = TimeSpan.FromSeconds(30)
        }
    };
    return new ServiceBusClient(connectionString, options);
});

// Register Queue Sender
builder.Services.AddSingleton(sp =>
{
    var client = sp.GetRequiredService<ServiceBusClient>();
    return client.CreateSender("orders-queue");
});

// Send message endpoint
app.MapPost("/orders", async (Order order, ServiceBusSender sender) =>
{
    var message = new ServiceBusMessage(JsonSerializer.Serialize(order));
    message.CorrelationId = order.Id.ToString();
    message.Subject = "OrderPlaced";
    message.ApplicationProperties.Add("OrderId", order.Id);

    await sender.SendMessageAsync(message);
    return Results.Accepted();
});

// Message processor
var processor = client.CreateProcessor("orders-queue");
processor.ProcessMessageAsync += async args =>
{
    var order = JsonSerializer.Deserialize<Order>(args.Message.Body);
    await ProcessOrder(order);
    await args.CompleteMessageAsync(args.Message);
};
await processor.StartProcessingAsync();
```

---

## 5. Azure Storage

### 5.1 Storage Services Comparison

| Service | Type | Scale | Access | Use Case | .NET Implementation |
| --- | --- | --- | --- | --- | --- |
| **Blob Storage** | Object Storage | Very High | REST API | Files, Images | `BlobServiceClient` |
| **File Storage** | SMB/NFS | High | Network Share | Shared files | `FileShareClient` |
| **Queue Storage** | Message Queue | High | HTTP/REST | Background tasks | `QueueClient` |
| **Table Storage** | NoSQL Key-Value | Very High | HTTP/REST | Simple data | `TableClient` |

### 5.2 Blob Storage Optimization

| Optimization | Description | Implementation | Benefit |
| --- | --- | --- | --- |
| **Parallel Uploads** | Upload blocks in parallel | `MaximumConcurrency=8` | Faster uploads |
| **Block Size** | Size of each block | `MaximumTransferLength=4MB` | Network optimization |
| **Retry Logic** | Handle transient failures | Exponential backoff | Reliability |
| **SAS Tokens** | Secure sharing | `GenerateSasUri()` | Fine-grained access |
| **CDN Integration** | Content delivery network | Enable CDN | Global performance |
| **Lifecycle Management** | Tiering and deletion | Azure Policy | Cost optimization |

### 5.3 Code Example: Blob Storage Implementation

```csharp
// Program.cs - Configure Blob Storage
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton<BlobServiceClient>(sp =>
{
    var credential = new DefaultAzureCredential();
    var blobUri = new Uri(builder.Configuration["Storage:BlobEndpoint"]);
    return new BlobServiceClient(blobUri, credential);
});

// Upload file endpoint
app.MapPost("/upload", async (IFormFile file, BlobContainerClient container) =>
{
    var blobName = $"{Guid.NewGuid()}_{file.FileName}";
    var blobClient = container.GetBlobClient(blobName);

    var uploadOptions = new BlobUploadOptions
    {
        TransferOptions = new StorageTransferOptions
        {
            MaximumTransferLength = 4 * 1024 * 1024, // 4 MB
            MaximumConcurrency = 8, // Parallel uploads
        },
        HttpHeaders = new BlobHttpHeaders
        {
            ContentType = file.ContentType,
            CacheControl = "public, max-age=31536000"
        }
    };

    using var stream = file.OpenReadStream();
    await blobClient.UploadAsync(stream, uploadOptions);

    return Results.Ok(new { BlobUri = blobClient.Uri.ToString() });
});
```

---

## 6. Azure Monitoring & Observability

### 6.1 Monitoring Services Comparison

| Service | Purpose | Data Types | Retention | .NET Integration |
| --- | --- | --- | --- | --- |
| **Application Insights** | APM, Performance | Logs, Metrics, Traces | 90-730 days | SDK, OpenTelemetry |
| **Log Analytics** | Centralized Logging | Logs | 30-730 days | Workspace ingestion |
| **Azure Monitor** | Infrastructure Metrics | Metrics, Logs | 30-90 days | Diagnostic settings |
| **Prometheus** | Metrics Scraping | Metrics | Configurable | OpenTelemetry exporter |

### 6.2 Application Insights Configuration Settings

| Setting | Description | Recommended Value | Use Case |
| --- | --- | --- | --- |
| **Adaptive Sampling** | Dynamic sampling | Enabled | Reduce telemetry volume |
| **Fixed Sampling** | Static sampling rate | 20-50% | Predictable costs |
| **Live Metrics** | Real-time monitoring | Enabled | Production monitoring |
| **Availability Tests** | Endpoint monitoring | Enabled | Uptime monitoring |
| **Profiler** | Performance profiling | Enabled | Performance analysis |
| **Snapshot Debugger** | Exception snapshots | Enabled | Debugging production issues |

### 6.3 Health Check Types

| Check Type | Purpose | When to Use | Example |
| --- | --- | --- | --- |
| **Liveness** | Application is running | Always | API responds |
| **Readiness** | Application can serve traffic | Scaling decisions | Database connected |
| **Startup** | Application initialized | After deployment | Warmup complete |
| **Dependency** | External services | Integration testing | API responds |
| **Custom** | Business health | Business logic | Order processing available |

### 6.4 Code Example: Complete Monitoring Configuration

```csharp
// Program.cs - Configure monitoring
var builder = WebApplication.CreateBuilder(args);

// 1. Application Insights
builder.Services.AddApplicationInsightsTelemetry(new ApplicationInsightsServiceOptions
{
    ConnectionString = builder.Configuration["ApplicationInsights:ConnectionString"],
    EnableAdaptiveSampling = true,
    EnableAppServicesHeartbeatTelemetry = true,
    EnableDependencyTrackingTelemetryModule = true,
    EnablePerformanceCounterCollectionModule = true,
    EnableRequestTrackingTelemetryModule = true
});

// 2. OpenTelemetry for distributed tracing
builder.Services.AddOpenTelemetry()
    .WithTracing(tracing => tracing
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddSqlClientInstrumentation()
        .AddAzureClientInstrumentation())
    .WithMetrics(metrics => metrics
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddRuntimeInstrumentation());

// 3. Health Checks
builder.Services.AddHealthChecks()
    .AddDbContextCheck<AppDbContext>("Database")
    .AddAzureServiceBusQueue("orders-queue")
    .AddCheck<CustomHealthCheck>("Custom");

// 4. Performance monitoring middleware
app.Use(async (context, next) =>
{
    var stopwatch = Stopwatch.StartNew();
    await next();
    stopwatch.Stop();

    var logger = context.RequestServices.GetRequiredService<ILogger<Program>>();
    logger.LogInformation("Performance: {Method} {Path} took {ElapsedMs}ms",
        context.Request.Method,
        context.Request.Path,
        stopwatch.ElapsedMilliseconds);
});
```

---

## 7. Azure Networking & Security

### 7.1 Networking Services Comparison

| Service | Purpose | Scope | .NET Impact |
| --- | --- | --- | --- |
| **VNet** | Private network | Entire subscription | Internal communication |
| **NSG** | Network security | Subnet/NIC | Firewall rules |
| **Private Endpoint** | Private access | Specific service | Secure Azure service access |
| **Application Gateway** | Load balancer | Application | Request routing |
| **Azure Front Door** | Global load balancer | Global | CDN, SSL termination |
| **VPN Gateway** | Site-to-site VPN | VNet | Hybrid connectivity |

### 7.2 Security Best Practices

| Practice | Description | Implementation | Priority |
| --- | --- | --- | --- |
| **Managed Identity** | Passwordless auth | `DefaultAzureCredential` | High |
| **Key Vault** | Secret management | `SecretClient` | High |
| **RBAC** | Role-based access | `RoleAssignment` | High |
| **Private Endpoints** | Private access | VNet integration | Medium |
| **TLS/SSL** | Encryption in transit | `EnableHttpsRedirection()` | High |
| **Encryption at Rest** | Data encryption | Azure Managed Keys | High |

### 7.3 Code Example: Key Vault Integration

```csharp
// Program.cs - Configure Key Vault
var builder = WebApplication.CreateBuilder(args);

var keyVaultUrl = builder.Configuration["KeyVault:VaultUri"];
var credential = new DefaultAzureCredential();

// Add Key Vault to configuration
builder.Configuration.AddAzureKeyVault(
    new Uri(keyVaultUrl),
    credential,
    new DefaultKeyVaultSecretManager());

// Register Secret Client
builder.Services.AddSingleton<SecretClient>(sp =>
    new SecretClient(new Uri(keyVaultUrl), credential));

// Use secrets from configuration
var connectionString = builder.Configuration["DbConnectionString"];
var apiKey = builder.Configuration["ApiKey"];

// Secret retrieval endpoint
app.MapGet("/secrets/{name}", async (string name, SecretClient secretClient) =>
{
    try
    {
        var response = await secretClient.GetSecretAsync(name);
        return Results.Ok(new { Name = name, Value = response.Value.Value });
    }
    catch (RequestFailedException ex) when (ex.Status == 404)
    {
        return Results.NotFound($"Secret {name} not found");
    }
});
```

---

## 8. Azure DevOps & CI/CD

### 8.1 CI/CD Tools Comparison

| Tool | Type | Integration | Best For | .NET Support |
| --- | --- | --- | --- | --- |
| **GitHub Actions** | CI/CD | GitHub | Open source projects | Native .NET support |
| **Azure DevOps** | CI/CD | Complete toolset | Enterprise | Full .NET pipeline |
| **Jenkins** | CI/CD | Custom plugins | Legacy | .NET Core/ Framework |
| **GitLab CI** | CI/CD | GitLab | GitLab users | .NET Core support |

### 8.2 CI/CD Pipeline Stages

| Stage | Purpose | Tasks | Success Criteria |
| --- | --- | --- | --- |
| **Build** | Compile application | Restore, Build, Test | All tests pass |
| **Containerize** | Create container | Build image, Push to registry | Image built successfully |
| **Deploy** | Deploy to environment | Update service, Swap slots | Health checks pass |
| **Test** | Integration testing | E2E tests, Load tests | All tests pass |
| **Monitor** | Observability | Application Insights, Alerts | Metrics within bounds |

### 8.3 Code Example: GitHub Actions Pipeline

```yaml
# Azure Service Differences for .NET Developers — Compute, Data & Messaging (Deepseek)
name: Build and Deploy to Azure

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

env:
  DOTNET_VERSION: '8.0.x'
  AZURE_RG: 'myapp-rg-prod'
  AZURE_WEBAPP_NAME: 'myapp-app-prod'

jobs:
  build:
    runs-on: ubuntu-latest

    steps:
    - name: Checkout code
      uses: actions/checkout@v3

    - name: Setup .NET
      uses: actions/setup-dotnet@v3
      with:
        dotnet-version: ${{ env.DOTNET_VERSION }}

    - name: Restore dependencies
      run: dotnet restore

    - name: Build
      run: dotnet build --configuration Release --no-restore

    - name: Run tests
      run: dotnet test --configuration Release --no-build --verbosity normal

    - name: Publish
      run: dotnet publish --configuration Release --output ./publish

    - name: Upload artifact
      uses: actions/upload-artifact@v3
      with:
        name: webapp
        path: ./publish

  deploy-dev:
    runs-on: ubuntu-latest
    needs: build
    environment: development
    if: github.ref == 'refs/heads/develop'

    steps:
    - name: Download artifact
      uses: actions/download-artifact@v3
      with:
        name: webapp
        path: ./publish

    - name: Login to Azure
      uses: azure/login@v1
      with:
        creds: ${{ secrets.AZURE_CREDENTIALS }}

    - name: Deploy to Azure Web App
      uses: azure/webapps-deploy@v2
      with:
        app-name: 'myapp-app-dev'
        package: ./publish

  deploy-prod:
    runs-on: ubuntu-latest
    needs: [build, deploy-dev]
    environment: production
    if: github.ref == 'refs/heads/main'

    steps:
    - name: Download artifact
      uses: actions/download-artifact@v3
      with:
        name: webapp
        path: ./publish

    - name: Login to Azure
      uses: azure/login@v1
      with:
        creds: ${{ secrets.AZURE_CREDENTIALS }}

    - name: Deploy to Azure Web App
      uses: azure/webapps-deploy@v2
      with:
        app-name: 'myapp-app-prod'
        package: ./publish

    - name: Run health check
      run: |
        curl -f https://myapp-app-prod.azurewebsites.net/health/ready || exit 1
```

---

## 9. Azure Scaling & Performance

### 9.1 Scaling Strategies

| Strategy | Description | When to Use | Implementation |
| --- | --- | --- | --- |
| **Horizontal Scaling** | Add/remove instances | Variable load | Auto-scaling rules |
| **Vertical Scaling** | Increase/decrease resources | Predictable load | Change service tier |
| **Function Scaling** | Event-driven scaling | Event-based load | KEDA, Function triggers |
| **Queue-based** | Scale based on queue | Queue processing | Service Bus scaler |
| **Proactive Scaling** | Predict and scale | Known patterns | Scheduled scaling |

### 9.2 Performance Optimization Best Practices

| Practice | Description | Impact | Implementation |
| --- | --- | --- | --- |
| **Caching** | Reduce database load | 10-100x performance | Redis, MemoryCache |
| **Connection Pooling** | Reuse connections | 50% reduction | Configure pools |
| **Async/Await** | Improve throughput | 2-5x increase | Use async operations |
| **Response Compression** | Reduce payload size | 50-90% reduction | `UseResponseCompression()` |
| **HTTP/2** | Multiplexing | 10-30% improvement | Enable HTTP/2 |
| **Static Content CDN** | Edge caching | Global performance | Azure CDN integration |

### 9.3 Code Example: Scaling Configuration

```csharp
// Program.cs - Configure for optimal scaling
var builder = WebApplication.CreateBuilder(args);

// 1. Connection pooling for database
builder.Services.AddDbContextPool<AppDbContext>(options =>
{
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection"),
        sqlOptions =>
        {
            sqlOptions.MinPoolSize = 10;
            sqlOptions.MaxPoolSize = 100;
            sqlOptions.PoolIdleTimeout = 30;
            sqlOptions.EnableRetryOnFailure(5);
        });
});

// 2. HTTP client pooling
builder.Services.AddHttpClient("ExternalApi")
    .ConfigurePrimaryHttpMessageHandler(() =>
    {
        var handler = new SocketsHttpHandler
        {
            PooledConnectionLifetime = TimeSpan.FromMinutes(5),
            PooledConnectionIdleTimeout = TimeSpan.FromMinutes(2),
            MaxConnectionsPerServer = 50,
            EnableMultipleHttp2Connections = true
        };
        return handler;
    });

// 3. Redis connection pooling
builder.Services.AddSingleton<IConnectionMultiplexer>(sp =>
{
    var options = ConfigurationOptions.Parse(
        builder.Configuration["Redis:ConnectionString"]);
    options.AbortOnConnectFail = false;
    options.DefaultDatabase = 0;
    options.ConnectTimeout = 10000;
    options.SyncTimeout = 5000;
    options.KeepAlive = 180;
    options.MaxConnectAttempts = 3;
    return ConnectionMultiplexer.Connect(options);
});

// 4. Caching configuration
builder.Services.AddMemoryCache();
builder.Services.AddStackExchangeRedisCache(options =>
{
    options.Configuration = builder.Configuration["Redis:ConnectionString"];
    options.InstanceName = "MyAppCache";
});

// 5. Response compression
builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
    options.Providers.Add<GzipCompressionProvider>();
    options.Providers.Add<BrotliCompressionProvider>();
});

// 6. Output caching
builder.Services.AddOutputCache(options =>
{
    options.AddBasePolicy(builder =>
        builder.Expire(TimeSpan.FromMinutes(5)));
});
```

---

## 10. Common Challenges & Solutions

### 10.1 Authentication Challenges

| Challenge | Root Cause | Solution | Code Example |
| --- | --- | --- | --- |
| **Identity Permission Issues** | Missing RBAC role | Assign Key Vault Secrets User role | `az role assignment create --assignee <principalId> --role "Key Vault Secrets User" --scope /subscriptions/...` |
| **Token Expiration** | Token not refreshed | Implement token caching and refresh | `AcquireTokenSilent()` |
| **Connection String Security** | Secrets in code | Use Managed Identity | `new DefaultAzureCredential()` |

### 10.2 Compute Challenges

| Challenge | Root Cause | Solution | Code Example |
| --- | --- | --- | --- |
| **Cold Start** | JIT compilation, dependency loading | Always On, Warmup endpoints | `AlwaysOn: true` |
| **Slow Scaling** | Unoptimized startup | Implement readiness checks, warmup | `StartupHealthCheck` |
| **Resource Exhaustion** | Memory leaks | Optimize memory, implement limits | `GC.Collect()`, memory limits |

### 10.3 Data Challenges

| Challenge | Root Cause | Solution | Code Example |
| --- | --- | --- | --- |
| **Connection Pool Exhaustion** | Too many connections | Increase MaxPoolSize, optimize usage | `MaxPoolSize=100` |
| **Slow Queries** | Missing indexes | Create indexes, optimize queries | `CREATE INDEX IX_Orders_CustomerId ON Orders(CustomerId)` |
| **Cosmos DB Throttling** | RU consumption high | Optimize partition key, index policy | Correct partition key selection |

### 10.4 Messaging Challenges

| Challenge | Root Cause | Solution | Code Example |
| --- | --- | --- | --- |
| **Duplicate Messages** | At-least-once delivery | Implement idempotency | Inbox pattern, deduplication |
| **Message Ordering** | Parallel processing | Use sessions | `EnableSessions = true` |
| **Poison Messages** | Failing messages | Implement DLQ | Dead-letter queue handling |

### 10.5 Storage Challenges

| Challenge | Root Cause | Solution | Code Example |
| --- | --- | --- | --- |
| **Slow Uploads** | Block size too small | Increase block size, parallel uploads | `MaximumConcurrency=8` |
| **Download Failures** | Network timeouts | Implement retry, range downloads | Exponential backoff |
| **Cost Management** | Infrequent access | Implement lifecycle management | Blob tiering, deletion policies |

### 10.6 Monitoring Challenges

| Challenge | Root Cause | Solution | Code Example |
| --- | --- | --- | --- |
| **Missing Telemetry** | No instrumentation | Add Application Insights | `AddApplicationInsightsTelemetry()` |
| **Distributed Tracing** | No correlation IDs | Implement OpenTelemetry | `ActivitySource`, `TelemetryInitializer` |
| **Slow Performance** | Bottlenecks | Implement performance monitoring | `PerformanceMonitoringMiddleware` |

### 10.7 Scaling Challenges

| Challenge | Root Cause | Solution | Code Example |
| --- | --- | --- | --- |
| **Inadequate Scaling** | Wrong triggers | Configure multiple scaling rules | KEDA scalers |
| **Cold Start** | Scale to zero | Set minimum replicas | `minReplicas: 1` |
| **Resource Limits** | Unbounded resources | Set CPU/Memory limits | `cpu: "1.0", memory: "2Gi"` |

### 10.8 Code Example: Common Challenge Solutions

```csharp
// 1. Token Management Service
public class TokenManagementService
{
    private readonly IMemoryCache _cache;
    private readonly SemaphoreSlim _semaphore = new(1, 1);

    public async Task<string> GetAccessTokenAsync(string resource, string scope)
    {
        var cacheKey = $"{resource}_{scope}";

        if (_cache.TryGetValue(cacheKey, out TokenInfo cachedToken))
        {
            if (cachedToken.ExpiresAt > DateTime.UtcNow.AddMinutes(5))
                return cachedToken.AccessToken;
        }

        await _semaphore.WaitAsync();
        try
        {
            return await AcquireTokenAsync(resource, scope);
        }
        finally
        {
            _semaphore.Release();
        }
    }
}

// 2. Retry with Exponential Backoff
var retryPolicy = Policy
    .Handle<SqlException>(ex => ex.Number == 4060 || ex.Number == 40197)
    .Or<HttpRequestException>()
    .WaitAndRetryAsync(
        retryCount: 3,
        sleepDurationProvider: attempt => TimeSpan.FromSeconds(Math.Pow(2, attempt)),
        onRetry: (exception, timeSpan, retryCount, context) =>
        {
            _logger.LogWarning($"Retry {retryCount} after {timeSpan}");
        });

// 3. Idempotent Processing
public class InboxService
{
    private readonly IDistributedCache _cache;

    public async Task<bool> IsMessageProcessedAsync(string messageId)
    {
        var cacheKey = $"processed_{messageId}";
        var existing = await _cache.GetStringAsync(cacheKey);
        return existing != null;
    }

    public async Task MarkProcessedAsync(string messageId)
    {
        var cacheKey = $"processed_{messageId}";
        await _cache.SetStringAsync(
            cacheKey,
            "processed",
            new DistributedCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(1)
            });
    }
}

// 4. Dead-Letter Queue Handler
public class PoisonMessageHandler
{
    private readonly QueueClient _queueClient;
    private readonly QueueClient _poisonQueueClient;

    public async Task ProcessPoisonMessagesAsync()
    {
        var messages = await _poisonQueueClient.ReceiveMessagesAsync(10);

        foreach (var message in messages.Value)
        {
            _logger.LogError("Poison message: {Body}", message.Body);
            await _poisonQueueClient.DeleteMessageAsync(
                message.MessageId,
                message.PopReceipt);
        }
    }
}
```

---

## Appendices

### Appendix A: Service Configuration Reference

#### A.1 App Service Configuration

```json
{
  "properties": {
    "siteConfig": {
      "alwaysOn": true,
      "http20Enabled": true,
      "minTlsVersion": "1.2",
      "webSocketsEnabled": true,
      "use32BitWorkerProcess": false,
      "ftpsState": "Disabled",
      "httpLoggingEnabled": true,
      "detailedErrorLoggingEnabled": true,
      "logsDirectorySizeLimit": 50
    }
  }
}
```

#### A.2 Container App Configuration

```yaml
apiVersion: app.containers.azure.com/v1alpha1
kind: ContainerApp
metadata:
  name: myapp
spec:
  template:
    containers:
    - name: app
      image: myregistry.azurecr.io/myapp:latest
      resources:
        cpu: "1.0"
        memory: "2Gi"
      env:
      - name: ASPNETCORE_ENVIRONMENT
        value: "Production"
      probes:
        livenessProbe:
          httpGet:
            path: /health/live
            port: 8080
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health/ready
            port: 8080
          initialDelaySeconds: 5
          periodSeconds: 5
  scale:
    minReplicas: 1
    maxReplicas: 20
    rules:
    - name: http-scaler
      custom:
        type: http
        metadata:
          concurrentRequests: "100"
    - name: cpu-scaler
      custom:
        type: cpu
        metadata:
          threshold: "70"
          type: Utilization
```

#### A.3 Cosmos DB Configuration

```json
{
  "IndexingPolicy": {
    "Automatic": true,
    "IndexingMode": "Consistent",
    "IncludedPaths": [
      { "Path": "/*" }
    ],
    "ExcludedPaths": [
      { "Path": "/_etag/?" },
      { "Path": "/_ts/?" }
    ]
  },
  "PartitionKeyPath": "/customerId",
  "Throughput": 1000,
  "ConsistencyLevel": "Session"
}
```

#### A.4 Service Bus Configuration

```json
{
  "Queues": [
    {
      "Name": "orders-queue",
      "MaxDeliveryCount": 5,
      "LockDuration": "00:05:00",
      "DefaultMessageTimeToLive": "P14D",
      "DuplicateDetectionHistoryTimeWindow": "00:10:00",
      "EnableDeadLetteringOnMessageExpiration": true,
      "RequiresSession": false
    }
  ],
  "Topics": [
    {
      "Name": "order-events",
      "Subscriptions": [
        {
          "Name": "processor-subscription",
          "MaxDeliveryCount": 5,
          "EnableDeadLettering": true
        }
      ]
    }
  ]
}
```

#### A.5 Application Insights Configuration

```json
{
  "ApplicationInsights": {
    "ConnectionString": "InstrumentationKey=...;IngestionEndpoint=...",
    "EnableAdaptiveSampling": true,
    "Sampling": {
      "Percentage": 20,
      "MaxRequestsPerSecond": 5
    },
    "TelemetryChannel": {
      "StorageFolder": "C:\\Temp\\ApplicationInsights",
      "MaxTelemetryBufferCapacity": 1000
    }
  },
  "Logging": {
    "LogLevel": {
      "Default": "Information",
      "Microsoft": "Warning",
      "Microsoft.Hosting.Lifetime": "Information",
      "MyApp": "Debug"
    }
  },
  "HealthChecks": {
    "Timeout": "00:00:10",
    "Enabled": true
  }
}
```

---

### Appendix B: Azure Pricing Considerations

#### B.1 Cost Optimization Checklist

| Area | Optimization | Potential Savings |
| --- | --- | --- |
| **Compute** | Use reserved instances | Up to 70% |
| **Compute** | Scale to zero during off-hours | 50-90% |
| **Compute** | Use appropriate SKU | 30-50% |
| **Storage** | Implement lifecycle management | 30-60% |
| **Storage** | Use appropriate access tier | 20-50% |
| **Database** | Use serverless | 30-70% |
| **Database** | Right-size throughput | 40-60% |
| **Messaging** | Use standard tier when possible | 50-70% |
| **Monitoring** | Implement sampling | 30-50% |
| **Monitoring** | Reduce data retention | 20-40% |

#### B.2 Cost Estimation Formulas

| Resource | Calculation | Example |
| --- | --- | --- |
| **App Service** | Instance count × Hours × Price | 2 × 744 × $0.075 = $111.60/month |
| **SQL Database** | DTU/VCore × Hours × Price | 100 DTU × 744 × $0.15 = $111.60/month |
| **Cosmos DB** | RU/s × Hours × Price | 1000 RU/s × 744 × $0.008 = $5.95/month |
| **Blob Storage** | GB stored × Price + Operations | 100 GB × $0.01 = $1.00/month |
| **Service Bus** | Operations × Price | 100K × $0.01 = $1.00/month |
| **Application Insights** | GB ingested × Price | 1 GB × $2.30 = $2.30/month |

---

### Appendix C: Best Practices Checklists

#### C.1 Development Best Practices

- [ ] Use `DefaultAzureCredential` for authentication
- [ ] Implement retry logic with exponential backoff
- [ ] Use structured logging with Serilog/ILogger
- [ ] Implement health checks
- [ ] Use environment variables for configuration
- [ ] Implement distributed tracing
- [ ] Use async/await throughout
- [ ] Implement caching where appropriate
- [ ] Use connection pooling
- [ ] Implement idempotent operations

#### C.2 Deployment Best Practices

- [ ] Use infrastructure as code (Bicep/Terraform)
- [ ] Implement CI/CD pipeline
- [ ] Use deployment slots for zero-downtime
- [ ] Implement feature flags
- [ ] Configure autoscaling
- [ ] Set up monitoring and alerts
- [ ] Implement disaster recovery
- [ ] Use managed identities for secrets
- [ ] Configure proper health checks
- [ ] Implement canary deployments

#### C.3 Security Best Practices

- [ ] Use Managed Identities over connection strings
- [ ] Implement RBAC
- [ ] Use Key Vault for secrets
- [ ] Enable encryption at rest and in transit
- [ ] Use Private Endpoints
- [ ] Implement network security groups
- [ ] Enable firewall rules
- [ ] Regularly rotate secrets
- [ ] Implement audit logging
- [ ] Use TLS 1.2+

#### C.4 Performance Best Practices

- [ ] Use caching (Redis, MemoryCache)
- [ ] Implement connection pooling
- [ ] Optimize database queries
- [ ] Use asynchronous operations
- [ ] Implement response compression
- [ ] Use CDN for static content
- [ ] Implement pagination
- [ ] Use batch operations
- [ ] Optimize API design
- [ ] Implement load testing

---

### Appendix D: Complete Code Templates

#### D.1 Complete Startup Configuration

```csharp
public class Program
{
    public static async Task Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);

        // 1. Configuration
        builder.Configuration.AddEnvironmentVariables();
        builder.Configuration.AddAzureKeyVault(
            new Uri(builder.Configuration["KeyVault:VaultUri"]),
            new DefaultAzureCredential());

        // 2. Authentication
        builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddMicrosoftIdentityWebApi(builder.Configuration.GetSection("AzureAd"));
        builder.Services.AddAuthorization();

        // 3. Database
        builder.Services.AddDbContextPool<AppDbContext>(options =>
            options.UseSqlServer(
                builder.Configuration.GetConnectionString("DefaultConnection"),
                sqlOptions => sqlOptions.EnableRetryOnFailure()));

        // 4. Cache
        builder.Services.AddStackExchangeRedisCache(options =>
            options.Configuration = builder.Configuration["Redis:ConnectionString"]);
        builder.Services.AddMemoryCache();

        // 5. Messaging
        builder.Services.AddSingleton<ServiceBusClient>(sp =>
            new ServiceBusClient(builder.Configuration["ServiceBus:ConnectionString"]));

        // 6. Storage
        builder.Services.AddSingleton<BlobServiceClient>(sp =>
            new BlobServiceClient(
                new Uri(builder.Configuration["Storage:BlobEndpoint"]),
                new DefaultAzureCredential()));

        // 7. Key Vault
        builder.Services.AddSingleton<SecretClient>(sp =>
            new SecretClient(
                new Uri(builder.Configuration["KeyVault:VaultUri"]),
                new DefaultAzureCredential()));

        // 8. Observability
        builder.Services.AddApplicationInsightsTelemetry();
        builder.Services.AddOpenTelemetry()
            .WithTracing(tracing => tracing
                .AddAspNetCoreInstrumentation()
                .AddHttpClientInstrumentation()
                .AddSqlClientInstrumentation())
            .WithMetrics(metrics => metrics
                .AddAspNetCoreInstrumentation()
                .AddHttpClientInstrumentation()
                .AddRuntimeInstrumentation());

        // 9. Health Checks
        builder.Services.AddHealthChecks()
            .AddDbContextCheck<AppDbContext>()
            .AddAzureServiceBusQueue("orders-queue")
            .AddAzureBlobStorage(
                builder.Configuration["Storage:BlobEndpoint"],
                name: "BlobStorage");

        // 10. Response Compression
        builder.Services.AddResponseCompression(options =>
        {
            options.EnableForHttps = true;
            options.Providers.Add<GzipCompressionProvider>();
            options.Providers.Add<BrotliCompressionProvider>();
        });

        // 11. Controllers
        builder.Services.AddControllers();
        builder.Services.AddEndpointsApiExplorer();
        builder.Services.AddSwaggerGen();

        var app = builder.Build();

        // 12. Middleware
        if (app.Environment.IsDevelopment())
        {
            app.UseSwagger();
            app.UseSwaggerUI();
        }

        app.UseHttpsRedirection();
        app.UseResponseCompression();
        app.UseAuthentication();
        app.UseAuthorization();

        app.MapHealthChecks("/health/ready");
        app.MapHealthChecks("/health/live", new HealthCheckOptions
        {
            Predicate = _ => false
        });

        app.MapControllers();

        // 13. Startup Warmup
        await WarmupApplication(app);

        await app.RunAsync();
    }

    private static async Task WarmupApplication(WebApplication app)
    {
        try
        {
            using var scope = app.Services.CreateScope();
            var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await dbContext.Database.ExecuteSqlRawAsync("SELECT 1");

            app.Logger.LogInformation("Application warmup completed");
        }
        catch (Exception ex)
        {
            app.Logger.LogWarning(ex, "Application warmup failed");
        }
    }
}
```

---

### Appendix E: Architecture Decision Matrix

| Concern | Best Practice | Azure Service | .NET Implementation |
| --- | --- | --- | --- |
| **Identity** | Managed Identity | Microsoft Entra ID | `DefaultAzureCredential` |
| **Secrets** | Key Vault | Azure Key Vault | `SecretClient` |
| **Compute** | Container Apps | Azure Container Apps | Containerized .NET Core |
| **Relational Data** | Azure SQL | Azure SQL Database | EF Core, Dapper |
| **NoSQL Data** | Cosmos DB | Azure Cosmos DB | Cosmos SDK, EF Core |
| **Messaging** | Service Bus | Azure Service Bus | `ServiceBusClient` |
| **Streaming** | Event Hubs | Azure Event Hubs | `EventHubProducerClient` |
| **Caching** | Redis Cache | Azure Cache for Redis | `StackExchange.Redis` |
| **Monitoring** | Application Insights | Azure Application Insights | OpenTelemetry, SDK |
| **Logging** | Log Analytics | Azure Log Analytics | Serilog, ILogger |
| **Storage** | Blob Storage | Azure Blob Storage | `BlobServiceClient` |
| **CI/CD** | GitHub Actions/Azure DevOps | Azure DevOps | YAML pipelines |
| **Infrastructure** | Infrastructure as Code | Bicep/Terraform | ARM templates |
| **Security** | Private Endpoints | Azure Private Link | VNet integration |
| **Scaling** | KEDA | Azure Container Apps | KEDA scalers |

---

## Conclusion

This comprehensive guide covers all aspects of Azure development with .NET Core:

### Key Takeaways

| Category | Key Learning | Impact |
| --- | --- | --- |
| **Authentication** | Use Managed Identities | Security, Simplicity |
| **Compute** | Choose right service | Cost, Performance |
| **Data** | Optimize queries, Use caching | Performance, Cost |
| **Messaging** | Implement idempotency, Use DLQ | Reliability |
| **Monitoring** | Implement telemetry, Health checks | Observability |
| **Scaling** | Configure autoscaling, Set limits | Performance, Cost |
| **Security** | Use Key Vault, RBAC | Security |
| **DevOps** | Implement CI/CD, Infra as Code | Automation, Reliability |

### Final Architecture Decision Matrix

| Concern | Best Practice | Azure Service |
| --- | --- | --- |
| Identity | Managed Identity | Microsoft Entra ID |
| Secrets | Key Vault | Azure Key Vault |
| Compute | Container Apps | Azure Container Apps |
| Relational Data | Azure SQL | Azure SQL Database |
| NoSQL Data | Cosmos DB | Azure Cosmos DB |
| Messaging | Service Bus | Azure Service Bus |
| Streaming | Event Hubs | Azure Event Hubs |
| Caching | Redis Cache | Azure Cache for Redis |
| Monitoring | Application Insights | Azure Application Insights |
| Logging | Log Analytics | Azure Log Analytics |
| CI/CD | GitHub Actions/Azure DevOps | Azure DevOps |

---

*This document provides everything you need to build, deploy, and operate production-ready .NET applications on Azure.*

<!-- examples:start -->
## More examples & practice

The note compares Azure services in tables and answers "which one and why". These examples back six of those comparisons and challenges with code: Cosmos DB partition keys, Service Bus features that Storage Queues lack, liveness versus readiness probes, connection pool exhaustion, idempotent consumers, and telemetry cost.

### Example 1 — Cosmos DB: a synthetic partition key and the cost of a wrong query
**Question:** "How do you pick a partition key, and why does it affect cost?" A device sends readings all day. Partitioning by `deviceId` alone makes one huge, hot partition per device. A synthetic key `deviceId-date` spreads the load and keeps one day's data together.
```csharp
public record Reading(string id, string pk, string deviceId, double temperature, DateTime ts);

var container = (await database.CreateContainerIfNotExistsAsync(
    new ContainerProperties("Readings", "/pk"), throughput: 400)).Container;

var ts = DateTime.UtcNow;
var reading = new Reading(Guid.NewGuid().ToString(), $"dev-17-{ts:yyyyMMdd}", "dev-17", 21.5, ts);
await container.CreateItemAsync(reading, new PartitionKey(reading.pk));

// 1. Point read: id + partition key. The cheapest operation (about 1 RU for a 1 KB item)
var read = await container.ReadItemAsync<Reading>(reading.id, new PartitionKey(reading.pk));
Console.WriteLine($"Point read: {read.RequestCharge} RU");

// 2. Query inside ONE partition
var inOne = new QueryDefinition("SELECT * FROM c WHERE c.temperature > @t").WithParameter("@t", 30);
var it = container.GetItemQueryIterator<Reading>(inOne,
    requestOptions: new QueryRequestOptions { PartitionKey = new PartitionKey(reading.pk) });

// 3. Query without the partition key: fans out to every partition
var fanOut = container.GetItemQueryIterator<Reading>("SELECT * FROM c WHERE c.deviceId = 'dev-17'");
```
Typical charges (they vary with item size and index policy):
```text
Point read (id + pk)         ~1 RU
Single-partition query       a few RU
Cross-partition fan-out      grows with partition count, and every page costs more
```
**Why it matters:** a good key has many distinct values, spreads writes evenly, and appears in your most common filter. A bad key shows up as throttling (HTTP 429) even when total RU look sufficient.

### Example 2 — Service Bus features that Storage Queues do not have
**Question:** "Service Bus versus Storage Queues?" Show it: duplicate detection and scheduled delivery are built into Service Bus.
```csharp
var admin = new ServiceBusAdministrationClient(
    "mynamespace.servicebus.windows.net", new DefaultAzureCredential());

if (!await admin.QueueExistsAsync("orders-queue"))
{
    await admin.CreateQueueAsync(new CreateQueueOptions("orders-queue")
    {
        RequiresDuplicateDetection = true,
        DuplicateDetectionHistoryTimeWindow = TimeSpan.FromMinutes(10),
        MaxDeliveryCount = 5,
        DeadLetteringOnMessageExpiration = true
    });
}

await using var client = new ServiceBusClient("mynamespace.servicebus.windows.net", new DefaultAzureCredential());
var sender = client.CreateSender("orders-queue");

// Same MessageId twice, for example a client retry
var msg1 = new ServiceBusMessage("order 1001") { MessageId = "order-1001" };
var msg2 = new ServiceBusMessage("order 1001") { MessageId = "order-1001" };
await sender.SendMessageAsync(msg1);
await sender.SendMessageAsync(msg2);                 // silently dropped by the broker

// Deliver a reminder in 30 minutes
await sender.ScheduleMessageAsync(
    new ServiceBusMessage("payment reminder 1001"),
    DateTimeOffset.UtcNow.AddMinutes(30));
```
```text
Messages visible to the consumer now:  1  ("order 1001")
Scheduled for later:                   1  (appears in 30 minutes)
```
A Storage Queue can delay a message with a visibility timeout on send, but it has no duplicate detection, no sessions and no built-in dead-letter queue. You write that yourself.

**Why it matters:** if the answer to "do I need ordering, transactions, dead-lettering or de-duplication?" is yes, the extra cost of Service Bus is justified. For a simple background work list, a Storage Queue is cheaper.

### Example 3 — Liveness, readiness and startup probes in code
**Question:** "What is the difference between the health check types?" Each probe answers a different question and maps to a different endpoint.
```csharp
builder.Services.AddSingleton<StartupState>();
builder.Services.AddHostedService<WarmupService>();

builder.Services.AddHealthChecks()
    .AddCheck("self", () => HealthCheckResult.Healthy(), tags: ["live"])
    .AddDbContextCheck<AppDbContext>("database", tags: ["ready"])
    .AddCheck<StartupHealthCheck>("startup", tags: ["startup"]);

var app = builder.Build();
app.MapHealthChecks("/health/live",    new HealthCheckOptions { Predicate = r => r.Tags.Contains("live") });
app.MapHealthChecks("/health/ready",   new HealthCheckOptions { Predicate = r => r.Tags.Contains("ready") });
app.MapHealthChecks("/health/startup", new HealthCheckOptions { Predicate = r => r.Tags.Contains("startup") });
app.Run();

public class StartupState { public volatile bool Ready; }

public class StartupHealthCheck(StartupState state) : IHealthCheck
{
    public Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken ct = default) =>
        Task.FromResult(state.Ready ? HealthCheckResult.Healthy("warm")
                                    : HealthCheckResult.Unhealthy("still warming up"));
}

public class WarmupService(StartupState state) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        await Task.Delay(TimeSpan.FromSeconds(5), ct);   // stand-in for cache loading, JIT warm-up
        state.Ready = true;
    }
}
```
```yaml
# Container Apps probes pointing at the three endpoints
probes:
  - type: Startup
    httpGet: { path: /health/startup, port: 8080 }
    failureThreshold: 30
    periodSeconds: 2
  - type: Liveness
    httpGet: { path: /health/live, port: 8080 }
  - type: Readiness
    httpGet: { path: /health/ready, port: 8080 }
```
**Why it matters:** liveness must NOT check the database. If it did, a database outage would restart every healthy instance, which makes the outage worse. Readiness only removes the instance from traffic.

### Example 4 — Connection pool exhaustion: the bug, the proof and the fix
**Question:** "The app gets timeouts under load but the database CPU is low." Often the app leaks connections.
```csharp
// BUG: the connection is never disposed if an exception is thrown or the code forgets Close
public async Task<int> CountOrders()
{
    var conn = new SqlConnection(_connectionString);
    await conn.OpenAsync();
    var cmd = new SqlCommand("SELECT COUNT(*) FROM dbo.Orders", conn);
    return (int)(await cmd.ExecuteScalarAsync())!;
}

// FIX: dispose returns the connection to the pool
public async Task<int> CountOrdersFixed()
{
    await using var conn = new SqlConnection(_connectionString);
    await conn.OpenAsync();
    await using var cmd = new SqlCommand("SELECT COUNT(*) FROM dbo.Orders", conn);
    return (int)(await cmd.ExecuteScalarAsync())!;
}
```
The error the app throws when all pooled connections are in use:
```text
System.InvalidOperationException: Timeout expired. The timeout period elapsed prior to
obtaining a connection from the pool. This may have occurred because all pooled
connections were in use and max pool size was reached.
```
Prove it from the database side:
```sql
SELECT program_name, status, COUNT(*) AS sessions
FROM sys.dm_exec_sessions
WHERE is_user_process = 1
GROUP BY program_name, status
ORDER BY sessions DESC;
```
| program_name | status | sessions |
| --- | --- | --- |
| MyApp | sleeping | 100 |
| MyApp | running | 2 |

100 sleeping sessions from one app means the pool is full of idle, undisposed connections. With EF Core, register the context normally (scoped) and let the framework dispose it. Raising `Max Pool Size` only delays the problem.

**Why it matters:** the fix is disposal, not a bigger pool.

### Example 5 — Idempotent consumers with a database inbox
**Question:** "How do you handle duplicate messages?" The note's in-memory inbox loses its memory on restart and has a gap between "check" and "mark". A unique key in the same transaction as the business change has neither problem.
```sql
CREATE TABLE dbo.ProcessedMessages
(
    MessageId    NVARCHAR(100) NOT NULL PRIMARY KEY,
    ProcessedUtc DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME()
);
```
```csharp
processor.ProcessMessageAsync += async args =>
{
    using var scope = scopeFactory.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

    var order = JsonSerializer.Deserialize<Order>(args.Message.Body)!;

    // Inbox row + business change are saved together in ONE transaction
    db.ProcessedMessages.Add(new ProcessedMessage { MessageId = args.Message.MessageId });
    db.Payments.Add(new Payment { OrderId = order.Id, Amount = order.Total });

    try
    {
        await db.SaveChangesAsync();
    }
    catch (DbUpdateException ex) when (ex.InnerException is SqlException { Number: 2627 or 2601 })
    {
        // Duplicate MessageId: already processed, so do nothing and just acknowledge
    }

    await args.CompleteMessageAsync(args.Message);
};
```
```text
Delivery 1: MessageId order-1001 -> payment saved, inbox row saved, completed
Delivery 2: MessageId order-1001 -> unique key violation -> nothing saved, completed
```
**Why it matters:** the database enforces "once", so retries, crashes and parallel consumers cannot double-charge. Clean old inbox rows with a scheduled job.

### Example 6 — Control telemetry volume and cost
**Question:** "Application Insights costs too much. What do you change?" Sample the high-volume normal traffic, keep the logs informative, and measure what is being ingested.
```csharp
// dotnet add package Azure.Monitor.OpenTelemetry.AspNetCore
builder.Services.AddOpenTelemetry().UseAzureMonitor(o =>
{
    o.ConnectionString = builder.Configuration["ApplicationInsights:ConnectionString"];
    o.SamplingRatio = 0.2f;     // keep roughly 20% of traces
});
```
```json
{
  "Logging": {
    "LogLevel": {
      "Default": "Warning",
      "MyApp": "Information",
      "Microsoft.EntityFrameworkCore.Database.Command": "Warning"
    }
  }
}
```
Measure what you ingest with a Log Analytics query (KQL):
```text
union requests, dependencies, traces, exceptions
| where timestamp > ago(1d)
| summarize items = count() by itemType
| order by items desc
```
| itemType | items |
| --- | --- |
| trace | 4,820,000 |
| dependency | 1,310,000 |
| request | 410,000 |
| exception | 1,200 |

Traces dominate, so lowering log levels removes the most volume.

**Why it matters:** sampling is applied per trace, so a sampled-out request is dropped together with its dependencies and keeps traces consistent. Verbose framework logging, not requests, is usually the main cost.

### Practice
1. Write the Azure CLI command that gives a web app's managed identity permission to read secrets in one Key Vault.
   **Answer:**
   ```bash
   az role assignment create --assignee <principalId> --role "Key Vault Secrets User" \
     --scope /subscriptions/<sub>/resourceGroups/<rg>/providers/Microsoft.KeyVault/vaults/<vault>
   ```
2. A readiness check calls an external payment API. The API goes down. What happens to your instances, and is this good?
   **Answer:** every instance becomes not ready and receives no traffic, so the whole app is unavailable even for features that do not need payments. Better to keep external dependencies out of readiness and handle the failure with retries and a circuit breaker.
3. Why does Example 5 save the inbox row and the payment in one `SaveChangesAsync`?
   **Answer:** EF Core wraps one `SaveChanges` in a single transaction. Either both rows exist (processed) or neither does (can safely be retried).
<!-- examples:end -->
