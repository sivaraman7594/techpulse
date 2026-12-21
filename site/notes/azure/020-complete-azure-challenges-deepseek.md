<!-- part: Failure Scenarios, Challenges & Resolutions -->
# Azure Challenges & Solutions Overview for .NET Developers (Deepseek)
> From your notes · Deepseek · updated 13 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A broad guide to Azure services and their typical challenges for .NET: authentication, compute, data, messaging, storage, monitoring, networking, DevOps and scaling. For each area, know the main failure and its standard fix.

```mermaid
flowchart LR
    T["Azure challenges"] --> A["Auth: 401 / 403"]
    T --> B["Compute: cold start, memory"]
    T --> C["Data: throttling, timeouts"]
    T --> D["Messaging: poison messages"]
    T --> E["Network: private DNS"]
    T --> F["Scale: wrong tier"]
    A --> A1["Fix RBAC scope and identity"]
    D --> D1["Dead-letter queue"]
```

### Key points
- **403 from Key Vault** - Managed Identity off or RBAC role missing.
- **Cold start** - Always On, premium plans or pre-warmed instances.
- **SQL transient errors** - enable EF Core retry on failure.
- **Cosmos 429** - add RU or back off using the retry-after header.
- **Poison messages** - dead-letter after max delivery count.
- **Private endpoints** - require private DNS zones to resolve.
- **Monitoring** - Application Insights with alerts.
- **Autoscale** - metric rules and sensible min and max.

### Quick example
```csharp
builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseSqlServer(connectionString, sql => sql.EnableRetryOnFailure(
        maxRetryCount: 5,
        maxRetryDelay: TimeSpan.FromSeconds(10),
        errorNumbersToAdd: null)));
// Transient SQL errors are retried automatically
```

> [!TIP]
> When troubleshooting, state the order: identity, then permissions and scope, then network, then code.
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

### 2.2 App Service Configuration

| Setting | Description | Recommendation | Impact |
| --- | --- | --- | --- |
| **Always On** | Keep app loaded | Enabled | Reduces cold starts |
| **HTTP/2** | HTTP/2 protocol support | Enabled | Improved performance |
| **Min TLS** | Minimum TLS version | 1.2 | Security compliance |
| **WebSockets** | WebSocket support | As needed | Real-time features |
| **Remote Debugging** | Debug in production | Disabled | Security risk |
| **App Settings** | Configuration overrides | Use environment variables | Configuration management |

### 2.3 Container Apps Configuration

| Component | Description | Scaling Trigger | Example |
| --- | --- | --- | --- |
| **HTTP Scaler** | Scale based on concurrent requests | `concurrentRequests: "100"` | HTTP traffic |
| **CPU Scaler** | Scale based on CPU utilization | `threshold: "70"` | CPU-intensive workloads |
| **Memory Scaler** | Scale based on memory usage | `threshold: "85"` | Memory-intensive workloads |
| **Service Bus Scaler** | Scale based on queue length | `messageCount: "10"` | Queue processing |
| **Event Hubs Scaler** | Scale based on events | `unprocessedEventThreshold: "100"` | Stream processing |
| **Redis Scaler** | Scale based on Redis list length | `listLength: "50"` | Caching workload |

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

### 3.2 Azure SQL Optimization

| Optimization | Description | Implementation | Impact |
| --- | --- | --- | --- |
| **Connection Pooling** | Reuse database connections | `MinPoolSize=10, MaxPoolSize=100` | Reduces connection overhead |
| **Query Optimization** | Efficient queries | Use indexes, projections | Reduces DTU usage |
| **Retry Logic** | Handle transient failures | `EnableRetryOnFailure()` | Improves reliability |
| **Command Timeout** | Query execution timeout | `CommandTimeout=60` | Prevents hanging queries |
| **Batch Processing** | Process in batches | `MaxBatchSize=100` | Improves throughput |
| **Read-Only Replicas** | Offload read queries | Configure read-only replicas | Reduces primary load |

### 3.3 Cosmos DB Partitioning Strategy

| Partition Strategy | Description | Pros | Cons |
| --- | --- | --- | --- |
| **Single Partition** | All data in one partition | Simple, fast queries | Limited to 10GB |
| **Synthetic Key** | Combine fields for distribution | Even distribution | Complex queries |
| **Hash Distribution** | Hash-based partitioning | Predictable distribution | Cross-partition queries |
| **Hierarchical** | Parent-child relationships | Efficient child queries | Complex management |
| **Time-based** | Partition by time | Easy data retention | Hot partitions |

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

### 4.3 Event Hubs Configuration

| Parameter | Description | Recommended Value | Impact |
| --- | --- | --- | --- |
| **Partition Count** | Number of partitions | 8-32 | Parallel processing |
| **Consumer Groups** | Independent consumers | 2-10 | Consumer isolation |
| **Retention Days** | Data retention period | 7-30 days | Data availability |
| **Prefetch Count** | Prefetch messages | 300 | Throughput |
| **Cache Event Count** | Cache events locally | 100 | Processing efficiency |
| **Batch Size** | Messages per batch | 100-1000 | Throughput |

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

---

## 6. Azure Monitoring & Observability

### 6.1 Monitoring Services Comparison

| Service | Purpose | Data Types | Retention | .NET Integration |
| --- | --- | --- | --- | --- |
| **Application Insights** | APM, Performance | Logs, Metrics, Traces | 90-730 days | SDK, OpenTelemetry |
| **Log Analytics** | Centralized Logging | Logs | 30-730 days | Workspace ingestion |
| **Azure Monitor** | Infrastructure Metrics | Metrics, Logs | 30-90 days | Diagnostic settings |
| **Prometheus** | Metrics Scraping | Metrics | Configurable | OpenTelemetry exporter |

### 6.2 Application Insights Configuration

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
| **Slow Queries** | Missing indexes | Create indexes, optimize queries | Create index on frequently queried columns |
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
      "detailedErrorLoggingEnabled": true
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
  scale:
    minReplicas: 1
    maxReplicas: 20
    rules:
    - name: http-scaler
      custom:
        type: http
        metadata:
          concurrentRequests: "100"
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
    }
  },
  "Logging": {
    "LogLevel": {
      "Default": "Information",
      "Microsoft": "Warning",
      "Microsoft.Hosting.Lifetime": "Information",
      "MyApp": "Debug"
    }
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

### Appendix C: Best Practices Checklist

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

### Appendix D: Code Templates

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

        // 2. Services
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

        // 5. Messaging
        builder.Services.AddSingleton<ServiceBusClient>(sp =>
            new ServiceBusClient(builder.Configuration["ServiceBus:ConnectionString"]));

        // 6. Observability
        builder.Services.AddApplicationInsightsTelemetry();
        builder.Services.AddOpenTelemetry()
            .WithTracing(tracing => tracing
                .AddAspNetCoreInstrumentation()
                .AddHttpClientInstrumentation()
                .AddSqlClientInstrumentation());

        // 7. Health Checks
        builder.Services.AddHealthChecks()
            .AddDbContextCheck<AppDbContext>()
            .AddAzureServiceBusQueue("orders-queue");

        // 8. Controllers
        builder.Services.AddControllers();

        var app = builder.Build();

        // 9. Middleware
        app.UseAuthentication();
        app.UseAuthorization();
        app.UseHealthChecks("/health/ready");
        app.MapControllers();

        await app.RunAsync();
    }
}
```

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

### Architecture Decision Matrix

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

*This guide provides everything you need to build, deploy, and operate production-ready .NET applications on Azure.*

<!-- examples:start -->
## More examples & practice

The note lists challenges and fixes in tables. These examples turn the most common rows into working code and commands: Key Vault 403, Container Apps scaling, Cosmos 429 handling and health check types.

### Example 1 — Fix a Key Vault 403 with Managed Identity and RBAC
The app runs on App Service and fails with `403 Forbidden` when reading a secret. The identity is off, or it has no role on the vault.
```bash
# 1. Turn on the system-assigned identity and capture its principal id
principalId=$(az webapp identity assign -g rg-app -n app-orders --query principalId -o tsv)

# 2. Give it the data-plane role on the vault (RBAC mode vault)
vaultId=$(az keyvault show -n kv-orders --query id -o tsv)
az role assignment create --assignee-object-id $principalId \
  --assignee-principal-type ServicePrincipal \
  --role "Key Vault Secrets User" --scope $vaultId
```
```csharp
using Azure.Identity;
using Azure.Security.KeyVault.Secrets;

var client = new SecretClient(new Uri("https://kv-orders.vault.azure.net/"),
                              new DefaultAzureCredential());
KeyVaultSecret secret = await client.GetSecretAsync("SqlPassword");
```
> [!TIP]
> Role assignments can take a few minutes to apply. Check order: identity enabled, role present, scope correct, then network (vault firewall / private endpoint).

**Why it matters:** The 403 is almost always one of two missing steps, and both are fixed in the platform, not in code.

### Example 2 — Cosmos DB 429 and request charge
The note says to add RU or back off. This shows how to read the cost of a query and let the SDK retry throttled calls for longer.
```csharp
using Microsoft.Azure.Cosmos;

var client = new CosmosClient(endpoint, new DefaultAzureCredential(), new CosmosClientOptions
{
    MaxRetryAttemptsOnRateLimitedRequests = 9,
    MaxRetryWaitTimeOnRateLimitedRequests = TimeSpan.FromSeconds(30)
});
var container = client.GetContainer("shop", "orders");

var query = new QueryDefinition("SELECT * FROM o WHERE o.customerId = @c")
    .WithParameter("@c", "C-100");

var options = new QueryRequestOptions { PartitionKey = new PartitionKey("C-100") };
using var it = container.GetItemQueryIterator<Order>(query, requestOptions: options);
double totalRu = 0;
while (it.HasMoreResults)
{
    var page = await it.ReadNextAsync();
    totalRu += page.RequestCharge;
}
Console.WriteLine($"Query cost: {totalRu:F1} RU");
```
```text
Query cost: 5.8 RU
```
**Why it matters:** Supplying the partition key keeps the query in one partition (cheap). Measure the RU cost first, then size throughput from real numbers.

### Example 3 — Container Apps with a Service Bus scale rule
The note's table lists scalers. This Bicep fragment scales a worker from 0 to 10 replicas by queue length, using managed identity for the scaler.
```bicep
resource worker 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'orders-worker'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    managedEnvironmentId: env.id
    template: {
      containers: [
        {
          name: 'worker'
          image: 'myregistry.azurecr.io/orders-worker:1.0.0'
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
                namespace: 'sb-orders'
                messageCount: '10'
              }
              identity: 'system'
            }
          }
        ]
      }
    }
  }
}
```
**Why it matters:** One replica is added for about every 10 waiting messages. Set `minReplicas: 1` instead of 0 if cold start latency is not acceptable.

### Example 4 — Liveness vs readiness health checks
The note lists check types. In ASP.NET Core you separate them with tags so the platform restarts only a dead app, not one with a slow database.
```csharp
using Microsoft.AspNetCore.Diagnostics.HealthChecks;

builder.Services.AddHealthChecks()
    .AddCheck("self", () => HealthCheckResult.Healthy(), tags: new[] { "live" })
    .AddDbContextCheck<AppDbContext>("sql", tags: new[] { "ready" });

var app = builder.Build();

app.MapHealthChecks("/health/live", new HealthCheckOptions
{
    Predicate = r => r.Tags.Contains("live")
});
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = r => r.Tags.Contains("ready")
});
```
```text
GET /health/live  -> 200 Healthy
GET /health/ready -> 503 Unhealthy   (database unreachable)
```
**Why it matters:** If the database is down, restarting the app does not help. Readiness removes it from traffic, while liveness stays green.

### Practice
1. Which Azure CLI command grants a managed identity read access to Key Vault secrets?
   **Answer:** `az role assignment create --assignee-object-id <principalId> --role "Key Vault Secrets User" --scope <vaultId>`
2. Which Cosmos DB property tells you how expensive a query was?
   **Answer:** `RequestCharge` on the response (in RU).
3. How do you stop a Container App from scaling to zero?
   **Answer:** Set `minReplicas` to 1 or more in the `scale` section.
<!-- examples:end -->
