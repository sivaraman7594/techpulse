<!-- part: Azure for .NET Core Applications -->
# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
> From your notes · Deepseek · updated 13 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A .NET developer guide to Azure that starts with identity: Microsoft Entra ID app registrations, authentication flows and how apps get tokens. Choose the flow by who is calling whom (user, daemon, API chain, headless device).

```mermaid
flowchart TD
    Q["Who is calling?"] --> W["User on web app"]
    Q --> D["Service or daemon"]
    Q --> API["API calling API"]
    Q --> CLI["CLI / headless"]
    W --> W1["Authorization Code"]
    D --> D1["Client Credentials"]
    API --> A1["On-behalf-of"]
    CLI --> C1["Device Code"]
```

### Key points
- **App registration** - creates the security principal for your app in Entra ID.
- **Client ID and Tenant ID** - identify the app and directory.
- **Client secret or certificate** - credential for confidential clients; prefer certificates or Managed Identity.
- **Authorization Code** - web app sign-in via Microsoft.Identity.Web.
- **Client Credentials** - app-to-app with no user.
- **On-behalf-of** - API exchanges the user token to call a downstream API.
- **Device Code** - for tools without a browser.
- **Managed Identity** - best choice when running in Azure.

### Quick example
```csharp
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddMicrosoftIdentityWebApi(builder.Configuration.GetSection("AzureAd"));

app.UseAuthentication();
app.UseAuthorization();
// Requests without a valid Entra ID bearer token get 401
```

> [!TIP]
> Interviewers like the distinction: delegated permissions (user present) versus application permissions (client credentials, no user).
<!-- visual:end -->

Complete Azure Guide for .NET Core Developers

PART 1: AZURE FUNDAMENTALS & IDENTITY

1. Azure Authentication & Security Fundamentals

1.1 Microsoft Entra ID (Formerly Azure Active Directory)

Microsoft Entra ID is the cloud-based identity and access management service that provides authentication and authorization for Azure services and applications.

Key Concepts for .NET Developers:

Application Registration:

· App Registration: Registering your .NET application in Entra ID creates a security principal that allows your app to authenticate and access Azure resources.
· Client ID (Application ID): Unique identifier for your registered application.
· Tenant ID (Directory ID): Unique identifier for your Azure AD tenant.
· Client Secret/Certificate: Credentials used for confidential client authentication.

Authentication Flows for .NET Applications:

Flow Use Case .NET Implementation
Authorization Code Flow Web apps with backend Microsoft.Identity.Web with AddMicrosoftIdentityWebApp
Client Credentials Flow Service-to-service (daemon) ConfidentialClientApplication with client secret/certificate
On-behalf-of Flow API calling another API ITokenAcquisition in Microsoft.Identity.Web
Device Code Flow CLI/headless applications PublicClientApplication.AcquireTokenWithDeviceCode

Implementation Example - ASP.NET Core Web App with Entra ID:

```csharp
// Program.cs - Configure Entra ID authentication
using Microsoft.Identity.Web;

var builder = WebApplication.CreateBuilder(args);

// 1. Add authentication with Microsoft Entra ID
builder.Services.AddAuthentication(OpenIdConnectDefaults.AuthenticationScheme)
    .AddMicrosoftIdentityWebApp(builder.Configuration.GetSection("AzureAd"));

// Configuration in appsettings.json
/*
{
  "AzureAd": {
    "Instance": "https://login.microsoftonline.com/",
    "Domain": "yourdomain.onmicrosoft.com",
    "TenantId": "your-tenant-id",
    "ClientId": "your-client-id",
    "CallbackPath": "/signin-oidc"
  }
}
*/

// 2. Add authorization
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("RequireAdmin", policy => 
        policy.RequireRole("Admin"));
});

// 3. Protect API endpoints
builder.Services.AddMicrosoftIdentityWebApiAuthentication(builder.Configuration, "AzureAd");

// 4. Add token acquisition for downstream APIs
builder.Services.AddTokenAcquisition()
    .AddDownstreamWebApi("DownstreamApi", builder.Configuration.GetSection("DownstreamApi"))
    .AddInMemoryTokenCaches();

var app = builder.Build();

// Use authentication and authorization
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/", () => "Hello World!");

// Protected endpoint with role requirement
app.MapGet("/admin", () => "Admin Only").RequireAuthorization("RequireAdmin");

// Token acquisition example
app.MapGet("/call-api", async (ITokenAcquisition tokenAcquisition) =>
{
    // Acquire token for downstream API
    var token = await tokenAcquisition.GetAccessTokenForUserAsync(new[] { "api://downstream-api-scope" });
    
    // Use token to call downstream API
    var client = new HttpClient();
    client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
    var response = await client.GetAsync("https://api.downstream.com/data");
    
    return await response.Content.ReadAsStringAsync();
});

app.Run();
```

Security Best Practices:

· Use Managed Identities instead of client secrets when possible for Azure-hosted applications
· Use certificates instead of client secrets for higher security
· Implement token caching to reduce authentication calls
· Use scopes for fine-grained permission control
· Enable conditional access for high-risk operations

1.2 Managed Identities

Managed identities are Azure's solution for providing secure, passwordless authentication for Azure resources to other Azure services.

Types of Managed Identities:

Type Description Use Case
System-Assigned Tied to a specific resource (like App Service) When you need identity unique to that resource
User-Assigned Standalone identity resource When multiple resources need the same identity

Implementation for .NET Applications:

```csharp
// Using Managed Identity with DefaultAzureCredential
using Azure.Identity;
using Azure.Storage.Blobs;
using Azure.Messaging.ServiceBus;
using Azure.Security.KeyVault.Secrets;

// Program.cs - Configure managed identity credentials
var builder = WebApplication.CreateBuilder(args);

// DefaultAzureCredential attempts multiple credential sources automatically
// It will use Managed Identity when running in Azure
var credential = new DefaultAzureCredential();

// 1. Connect to Blob Storage
builder.Services.AddSingleton(sp => 
    new BlobServiceClient(
        new Uri("https://mystorageaccount.blob.core.windows.net"), 
        credential));

// 2. Connect to Service Bus
builder.Services.AddSingleton(sp => 
    new ServiceBusClient("mynamespace.servicebus.windows.net", credential));

// 3. Connect to Key Vault
builder.Services.AddSingleton(sp => 
    new SecretClient(
        new Uri("https://mykeyvault.vault.azure.net"), 
        credential));

// 4. Connect to SQL Database (using connection string with managed identity)
// Connection string: "Server=tcp:myserver.database.windows.net;Authentication=Active Directory Managed Identity;Database=mydb;"
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

var app = builder.Build();

app.MapGet("/storage", async (BlobServiceClient blobClient) =>
{
    // List blobs using managed identity
    var containers = blobClient.GetBlobContainersAsync();
    var names = new List<string>();
    await foreach (var container in containers)
    {
        names.Add(container.Name);
    }
    return names;
});

app.MapGet("/secret", async (SecretClient secretClient) =>
{
    // Get secret from Key Vault
    var response = await secretClient.GetSecretAsync("MySecret");
    return response.Value.Value;
});

app.Run();
```

Role Assignments for Managed Identity:

```bash
# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)

# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
az role assignment create \
    --assignee <managed-identity-client-id> \
    --role "Storage Blob Data Contributor" \
    --scope /subscriptions/<subscription-id>/resourceGroups/<rg>/providers/Microsoft.Storage/storageAccounts/<storage-account>

# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
az role assignment create \
    --assignee <managed-identity-client-id> \
    --role "Azure Service Bus Data Sender" \
    --scope /subscriptions/<subscription-id>/resourceGroups/<rg>/providers/Microsoft.ServiceBus/namespaces/<namespace>

# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
az role assignment create \
    --assignee <managed-identity-client-id> \
    --role "Key Vault Secrets User" \
    --scope /subscriptions/<subscription-id>/resourceGroups/<rg>/providers/Microsoft.KeyVault/vaults/<vault>
```

2. Azure Identity & Access Management (IAM)

2.1 Azure RBAC (Role-Based Access Control)

RBAC controls who has access to Azure resources and what they can do with them.

Key Components:

· Security Principal: User, group, service principal, or managed identity
· Role Definition: Collection of permissions (e.g., Contributor, Reader)
· Scope: The resource hierarchy (Management Group → Subscription → Resource Group → Resource)

Built-in Roles for .NET Applications:

Role Description When to Use
Contributor Full access to manage resources Admin tasks
Reader View-only access Monitoring and reporting
Storage Blob Data Contributor Read/write blob data App using blob storage
Service Bus Data Sender Send messages to Service Bus Producer microservices
Service Bus Data Receiver Receive messages from Service Bus Consumer microservices
Key Vault Secrets User Read secrets from Key Vault Configuration retrieval

Programmatic RBAC with .NET:

```csharp
using Azure.Identity;
using Azure.ResourceManager;
using Azure.ResourceManager.Authorization;
using Azure.ResourceManager.Authorization.Models;

public class RbacService
{
    private readonly ArmClient _armClient;
    
    public RbacService()
    {
        // Connect to Azure Resource Manager
        var credential = new DefaultAzureCredential();
        _armClient = new ArmClient(credential);
    }
    
    public async Task AssignRoleAsync(string subscriptionId, string principalId, string roleDefinitionId, string resourceId)
    {
        // Get subscription
        var subscription = await _armClient.GetDefaultSubscriptionAsync();
        var resourceGroup = await subscription.GetResourceGroupAsync("my-rg");
        
        // Create role assignment
        var assignmentData = new RoleAssignmentCreateOrUpdateContent(
            principalId,           // The principal (user/group/service principal)
            roleDefinitionId,      // The role to assign
            resourceGroup.Id
        );
        
        var assignment = await resourceGroup.Value.GetRoleAssignments()
            .CreateOrUpdateAsync(WaitUntil.Completed, Guid.NewGuid().ToString(), assignmentData);
        
        Console.WriteLine($"Role assignment created: {assignment.Value.Id}");
    }
}
```

2.2 Azure Policy

Azure Policy helps enforce organizational standards and assess compliance at scale.

Common Policies for .NET Applications:

Policy Description .NET Impact
Allowed Locations Restrict resource creation to specific regions Ensure compliance with data residency
Allowed Resource Types Control which Azure services can be deployed Prevent use of unapproved services
Enforce TLS Version Require minimum TLS version for web apps Ensure secure communication
Enforce Managed Identity Require managed identity on resources Enforce passwordless authentication
Audit Vulnerability Assessments Require vulnerability scanning on SQL servers Security compliance

Creating Custom Policies:

```json
// Custom policy to require 'Azure.Identity' package usage
{
  "properties": {
    "displayName": "Require Managed Identity for .NET Apps",
    "description": "Enforce using Managed Identity for authentication in .NET applications",
    "mode": "All",
    "parameters": {},
    "policyRule": {
      "if": {
        "allOf": [
          {
            "field": "type",
            "equals": "Microsoft.Web/sites"
          },
          {
            "field": "Microsoft.Web/sites/identity",
            "exists": "false"
          }
        ]
      },
      "then": {
        "effect": "deny"
      }
    }
  }
}
```

PART 2: AZURE COMPUTE SERVICES

3. Azure App Service (PaaS)

Azure App Service is a fully managed platform for building, deploying, and scaling web applications and APIs.

3.1 App Service Architecture

Key Components:

Component Description .NET Relevance
App Service Plan Defines the compute resources (VM size, scaling) Determines performance and cost
Web App The actual application instance running your code Hosts your ASP.NET Core application
Deployment Slots Separate staging environments for zero-downtime deployments Enable blue-green deployment
Application Settings Configuration key-value pairs Override appsettings.json values
Connection Strings Encrypted connection strings Store database and service connections
Custom Domains Your own domain name SSL/TLS binding

3.2 .NET Core Configuration in App Service

```csharp
// Program.cs - Configuring App Service specific settings
var builder = WebApplication.CreateBuilder(args);

// 1. App Service environment variables override appsettings.json
var connectionString = builder.Configuration.GetConnectionString("MyDbConnection");
var appServiceSetting = builder.Configuration["MyAppSetting"];

// 2. Hierarchical configuration using '__' as delimiter
// Azure App Setting: My__Hierarchical__Config__Value
var hierarchicalValue = builder.Configuration["My:Hierarchical:Config:Value"];

// 3. Access App Service specific information
var appServiceId = builder.Configuration["WEBSITE_INSTANCE_ID"];  // Unique instance ID
var appServiceSlot = builder.Configuration["WEBSITE_SLOT_NAME"];  // Deployment slot name
var appServiceSiteName = builder.Configuration["WEBSITE_SITE_NAME"]; // App name

// 4. Configure logging for App Service
builder.Logging.AddAzureWebAppDiagnostics();
builder.Services.Configure<AzureFileLoggerOptions>(options =>
{
    options.FileName = "azure-diagnostics-";
    options.FileSizeLimit = 50 * 1024;
    options.RetainedFileCountLimit = 5;
});
builder.Services.Configure<AzureBlobLoggerOptions>(options =>
{
    options.BlobName = "log.txt";
});

builder.Services.AddControllers();

var app = builder.Build();

// 5. Use Forwarded Headers for App Service (needed when behind reverse proxies)
app.UseForwardedHeaders(new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
});

// 6. Health check for App Service
app.MapHealthChecks("/health/ready");

app.Run();
```

3.3 Deployment Slots and Staging

Deployment Slot Strategy:

```bash
# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
az webapp deployment slot create \
    --name myapp \
    --resource-group my-rg \
    --slot staging

# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
az webapp deployment source config-zip \
    --name myapp \
    --resource-group my-rg \
    --slot staging \
    --src myapp.zip

# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
az webapp deployment slot swap \
    --name myapp \
    --resource-group my-rg \
    --slot staging \
    --target-slot production

# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
az webapp deployment slot swap \
    --name myapp \
    --resource-group my-rg \
    --slot staging \
    --target-slot production \
    --action preview
```

Slot-Specific Configuration:

```csharp
// Program.cs - Reading slot-specific settings
var builder = WebApplication.CreateBuilder(args);

// App Service has a special setting for slot-specific configurations
// Settings with "slot" in the name are automatically slot-sticky
var dbConnectionString = builder.Configuration["DbConnectionString"];

// Manual slot detection
var slotName = Environment.GetEnvironmentVariable("WEBSITE_SLOT_NAME");
if (!string.IsNullOrEmpty(slotName) && slotName != "production")
{
    // Use staging configuration
    builder.Configuration.AddJsonFile("appsettings.staging.json", optional: true);
}
else
{
    // Use production configuration
    builder.Configuration.AddJsonFile("appsettings.production.json", optional: true);
}
```

4. Azure Container Apps (Serverless Containers)

Azure Container Apps is a fully managed serverless container service for building and deploying modern microservices.

4.1 Container Apps Architecture

Key Components:

Component Description .NET Relevance
Container App The application running in a container Hosts your containerized .NET application
Container App Environment Secure boundary for container apps Shared networking and Dapr configuration
Revisions Version of the container app Enables rollbacks and A/B testing
Scaling Rules KEDA-based auto-scaling Scale based on queue length, HTTP requests, etc.
Ingress External access configuration Set up HTTP endpoints, traffic splitting
Dapr Components Distributed Application Runtime State management, pub/sub, service invocation

4.2 .NET Core Container App Deployment

Dockerfile for .NET 8:

```dockerfile
# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
COPY ["MyApp/MyApp.csproj", "MyApp/"]
RUN dotnet restore "MyApp/MyApp.csproj"

# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
COPY . .
WORKDIR "/src/MyApp"
RUN dotnet build "MyApp.csproj" -c Release -o /app/build

# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
FROM build AS publish
RUN dotnet publish "MyApp.csproj" -c Release -o /app/publish

# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
EXPOSE 8080
EXPOSE 8081

# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "MyApp.dll"]
```

Container App Configuration (Bicep/ARM):

```bicep
// main.bicep - Container App deployment
param containerAppName string
param containerImage string
param environmentId string
param storageAccountName string
param serviceBusNamespaceName string

// Container App Environment
resource containerAppEnv 'Microsoft.App/managedEnvironments@2022-10-01' = {
  name: '${containerAppName}-env'
  location: resourceGroup().location
  properties: {}
}

// Container App
resource containerApp 'Microsoft.App/containerApps@2022-10-01' = {
  name: containerAppName
  location: resourceGroup().location
  properties: {
    environmentId: containerAppEnv.id
    configuration: {
      activeRevisionsMode: 'Single'
      secrets: [
        {
          name: 'service-bus-connection'
          value: '${listKeys(serviceBusNamespace.id, '2021-11-01').primaryConnectionString}'
        }
        {
          name: 'storage-connection'
          value: 'DefaultEndpointsProtocol=https;AccountName=${storageAccountName};AccountKey=${listKeys(storageAccount.id, '2021-09-01').keys[0].value};EndpointSuffix=core.windows.net'
        }
      ]
    }
    template: {
      containers: [
        {
          name: 'app'
          image: containerImage
          env: [
            {
              name: 'ASPNETCORE_ENVIRONMENT'
              value: 'Production'
            }
            {
              name: 'ServiceBus__ConnectionString'
              secretRef: 'service-bus-connection'
            }
            {
              name: 'Storage__ConnectionString'
              secretRef: 'storage-connection'
            }
          ]
          resources: {
            cpu: '0.5'
            memory: '1Gi'
          }
        }
      ]
      scale: {
        minReplicas: 0
        maxReplicas: 10
        rules: [
          {
            name: 'queue-scaler'
            custom: {
              type: 'azure-servicebus'
              metadata: {
                queueName: 'orders-queue'
                namespace: serviceBusNamespaceName
                messageCount: 'true'
              }
              authentication: [
                {
                  secretRef: 'service-bus-connection'
                }
              ]
            }
          }
          {
            name: 'http-scaler'
            custom: {
              type: 'http'
              metadata: {
                concurrentRequests: '50'
              }
            }
          }
        ]
      }
    }
  }
}
```

4.3 Dapr Integration with .NET

Dapr (Distributed Application Runtime) provides building blocks for microservices.

Dapr Components Configuration:

```yaml
# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
apiVersion: dapr.io/v1alpha1
kind: Component
metadata:
  name: statestore
  namespace: default
spec:
  type: state.azure.blobstorage
  version: v1
  metadata:
  - name: accountName
    value: mystorageaccount
  - name: accountKey
    secretKeyRef:
      name: storage-key
      key: storage-key
  - name: containerName
    value: my-state-container
---
# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
apiVersion: dapr.io/v1alpha1
kind: Component
metadata:
  name: pubsub
  namespace: default
spec:
  type: pubsub.azure.servicebus
  version: v1
  metadata:
  - name: connectionString
    secretKeyRef:
      name: servicebus-connection
      key: servicebus-connection
  - name: namespaceName
    value: mynamespace.servicebus.windows.net
```

.NET Core with Dapr:

```csharp
// Program.cs - Configure Dapr
var builder = WebApplication.CreateBuilder(args);

// Add Dapr client
builder.Services.AddDaprClient();

// Configure Dapr sidecar
builder.Services.AddControllers()
    .AddDapr();

var app = builder.Build();

// Use Dapr
app.UseCloudEvents();
app.MapSubscribeHandler();

// Endpoint that uses Dapr state
app.MapPost("/orders", async (Order order, DaprClient daprClient) =>
{
    // 1. Save state
    await daprClient.SaveStateAsync("statestore", $"order-{order.Id}", order);
    
    // 2. Publish event
    await daprClient.PublishEventAsync("pubsub", "OrderPlaced", new
    {
        OrderId = order.Id,
        CustomerId = order.CustomerId,
        Total = order.Total,
        Timestamp = DateTime.UtcNow
    });
    
    return Results.Accepted();
});

// Endpoint that consumes events
[Topic("pubsub", "OrderPlaced")]
[HttpPost("orderplaced")]
public async Task<IActionResult> HandleOrderPlaced(OrderEvent orderEvent, DaprClient daprClient)
{
    // Process the order
    await ProcessOrder(orderEvent);
    
    // Get state
    var order = await daprClient.GetStateAsync<Order>("statestore", $"order-{orderEvent.OrderId}");
    
    // Update state
    order.Status = "Processed";
    await daprClient.SaveStateAsync("statestore", $"order-{order.Id}", order);
    
    return Ok();
}

app.Run();
```

PART 3: AZURE DATA SERVICES

5. Azure SQL Database

Azure SQL Database is a fully managed relational database service built on SQL Server.

5.1 Connection Configuration

```csharp
// Program.cs - Configure Azure SQL with .NET
var builder = WebApplication.CreateBuilder(args);

// 1. Standard connection string with password
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");

// 2. Connection string with managed identity (recommended)
var managedIdentityConnection = "Server=tcp:myserver.database.windows.net;Authentication=Active Directory Managed Identity;Database=mydb;";

// 3. Configure Entity Framework Core
builder.Services.AddDbContext<AppDbContext>(options =>
{
    options.UseSqlServer(connectionString, sqlOptions =>
    {
        // Enable retry for transient failures
        sqlOptions.EnableRetryOnFailure(
            maxRetryCount: 5,
            maxRetryDelay: TimeSpan.FromSeconds(30),
            errorNumbersToAdd: null);
        
        // Command timeout
        sqlOptions.CommandTimeout(60);
    });
});

// 4. Repository pattern with Dapper (alternative to EF Core)
builder.Services.AddTransient<IDbConnection>(sp => 
    new SqlConnection(connectionString));

var app = builder.Build();

// 5. Health check for database
app.MapHealthChecks("/health/database", new HealthCheckOptions
{
    Predicate = _ => true
});

app.Run();
```

5.2 Entity Framework Core with Azure SQL

```csharp
// AppDbContext.cs - Entity Framework Core configuration
public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }
    
    public DbSet<Order> Orders { get; set; }
    public DbSet<Customer> Customers { get; set; }
    public DbSet<Product> Products { get; set; }
    
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Configure table mappings
        modelBuilder.Entity<Order>()
            .ToTable("Orders")
            .HasKey(o => o.Id);
        
        modelBuilder.Entity<Order>()
            .Property(o => o.Total)
            .HasPrecision(18, 2);
        
        // Add indexes for performance
        modelBuilder.Entity<Order>()
            .HasIndex(o => o.CustomerId)
            .HasDatabaseName("IX_Orders_CustomerId");
        
        modelBuilder.Entity<Order>()
            .HasIndex(o => o.OrderDate)
            .HasDatabaseName("IX_Orders_OrderDate");
    }
}

// Repository implementation
public class OrderRepository : IOrderRepository
{
    private readonly AppDbContext _context;
    
    public OrderRepository(AppDbContext context)
    {
        _context = context;
    }
    
    public async Task<Order> GetByIdAsync(int id)
    {
        return await _context.Orders
            .Include(o => o.Customer)
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == id);
    }
    
    public async Task<IEnumerable<Order>> GetOrdersByDateAsync(DateTime startDate, DateTime endDate)
    {
        return await _context.Orders
            .Where(o => o.OrderDate >= startDate && o.OrderDate <= endDate)
            .OrderByDescending(o => o.OrderDate)
            .ToListAsync();
    }
    
    public async Task<Order> CreateAsync(Order order)
    {
        _context.Orders.Add(order);
        await _context.SaveChangesAsync();
        return order;
    }
}
```

5.3 Database Resiliency Patterns

Transient Fault Handling:

```csharp
// 1. Built-in retry in EF Core
builder.Services.AddDbContext<AppDbContext>(options =>
{
    options.UseSqlServer(connectionString, sqlOptions =>
    {
        sqlOptions.EnableRetryOnFailure(
            maxRetryCount: 5,
            maxRetryDelay: TimeSpan.FromSeconds(30),
            errorNumbersToAdd: new[] { 4060, 40197, 40501, 40613, 49918, 49919, 49920, 11001 });
    });
});

// 2. Custom retry with Polly
using Polly;
using Polly.Retry;

var retryPolicy = Policy
    .Handle<SqlException>(ex => ex.Number == 4060 || ex.Number == 40197) // Transient errors
    .Or<DbUpdateException>()
    .WaitAndRetryAsync(
        retryCount: 3,
        sleepDurationProvider: retryAttempt => TimeSpan.FromSeconds(Math.Pow(2, retryAttempt)),
        onRetry: (exception, timeSpan, retryCount, context) =>
        {
            Log.Warning($"Retry {retryCount} after {timeSpan} due to {exception.Message}");
        });

// Use with repository methods
public class ResilientOrderRepository
{
    private readonly AppDbContext _context;
    private readonly IAsyncPolicy _retryPolicy;
    
    public async Task<Order> GetOrderAsync(int id)
    {
        return await _retryPolicy.ExecuteAsync(async () =>
        {
            return await _context.Orders.FindAsync(id);
        });
    }
}
```

6. Azure Cosmos DB

Cosmos DB is a globally distributed, multi-model database service.

6.1 .NET SDK Configuration

```csharp
// Install: Microsoft.Azure.Cosmos
using Microsoft.Azure.Cosmos;

// Program.cs - Configure Cosmos DB
var builder = WebApplication.CreateBuilder(args);

var cosmosEndpoint = builder.Configuration["CosmosDb:Endpoint"];
var cosmosKey = builder.Configuration["CosmosDb:Key"];
var databaseName = builder.Configuration["CosmosDb:DatabaseName"];

// 1. Register Cosmos Client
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

// 2. Register database and container
builder.Services.AddSingleton(sp =>
{
    var client = sp.GetRequiredService<CosmosClient>();
    return client.GetDatabase(databaseName);
});

// 3. Register container
builder.Services.AddSingleton(sp =>
{
    var database = sp.GetRequiredService<Database>();
    return database.GetContainer("Orders");
});

var app = builder.Build();

// 4. Initialize database and container on startup
app.Lifetime.ApplicationStarted.Register(async () =>
{
    var client = app.Services.GetRequiredService<CosmosClient>();
    var database = await client.CreateDatabaseIfNotExistsAsync(databaseName);
    await database.Database.CreateContainerIfNotExistsAsync(
        "Orders",
        "/partitionKey",
        400);
});

app.Run();
```

6.2 Repository Pattern with Cosmos DB

```csharp
public class CosmosOrderRepository : IOrderRepository
{
    private readonly Container _container;
    private readonly ILogger<CosmosOrderRepository> _logger;
    
    public CosmosOrderRepository(Container container, ILogger<CosmosOrderRepository> logger)
    {
        _container = container;
        _logger = logger;
    }
    
    public async Task<Order> GetByIdAsync(string id, string partitionKey)
    {
        try
        {
            var response = await _container.ReadItemAsync<Order>(
                id: id,
                partitionKey: new PartitionKey(partitionKey));
            
            return response.Resource;
        }
        catch (CosmosException ex) when (ex.StatusCode == System.Net.HttpStatusCode.NotFound)
        {
            _logger.LogWarning($"Order {id} not found");
            return null;
        }
    }
    
    public async Task<IEnumerable<Order>> GetOrdersByCustomerAsync(string customerId)
    {
        var query = new QueryDefinition(
            "SELECT * FROM c WHERE c.CustomerId = @customerId")
            .WithParameter("@customerId", customerId);
        
        var iterator = _container.GetItemQueryIterator<Order>(query);
        var results = new List<Order>();
        
        while (iterator.HasMoreResults)
        {
            var response = await iterator.ReadNextAsync();
            results.AddRange(response);
        }
        
        return results;
    }
    
    public async Task<Order> CreateAsync(Order order)
    {
        order.Id = Guid.NewGuid().ToString();
        order.PartitionKey = order.CustomerId; // Partition by customer
        
        var response = await _container.CreateItemAsync(order);
        return response.Resource;
    }
    
    public async Task<Order> UpdateAsync(Order order)
    {
        var response = await _container.UpsertItemAsync(
            order,
            new PartitionKey(order.PartitionKey));
        return response.Resource;
    }
    
    public async Task DeleteAsync(string id, string partitionKey)
    {
        await _container.DeleteItemAsync<Order>(
            id,
            new PartitionKey(partitionKey));
    }
}
```

6.3 Query Performance Optimization

```csharp
// 1. Indexing policy optimization
public class CosmosIndexingPolicy
{
    public static IndexingPolicy GetDefaultPolicy()
    {
        return new IndexingPolicy
        {
            Automatic = true,
            IndexingMode = IndexingMode.Consistent,
            IncludedPaths = new HashSet<IncludedPath>
            {
                new IncludedPath { Path = "/*" }
            },
            ExcludedPaths = new HashSet<ExcludedPath>
            {
                new ExcludedPath { Path = "/_etag/?" },
                new ExcludedPath { Path = "/_ts/?" }
            }
        };
    }
}

// 2. Using composite indexes
var indexingPolicy = new IndexingPolicy
{
    CompositeIndexes = new CompositeIndexes
    {
        new CompositePathList
        {
            new CompositePath { Path = "/CustomerId", Order = CompositePathSortOrder.Ascending },
            new CompositePath { Path = "/OrderDate", Order = CompositePathSortOrder.Descending }
        }
    }
};

// 3. Query performance best practices
public class PerformanceOptimizedRepository
{
    private readonly Container _container;
    private readonly IMemoryCache _cache;
    
    public async Task<Order> GetCachedOrderAsync(string id, string partitionKey)
    {
        // 1. Use cache for frequent reads
        var cacheKey = $"order_{id}_{partitionKey}";
        if (_cache.TryGetValue(cacheKey, out Order cachedOrder))
        {
            return cachedOrder;
        }
        
        // 2. Use point read instead of query when possible
        var response = await _container.ReadItemAsync<Order>(
            id,
            new PartitionKey(partitionKey));
        
        var order = response.Resource;
        
        // 3. Cache with appropriate expiration
        _cache.Set(cacheKey, order, TimeSpan.FromMinutes(5));
        
        return order;
    }
    
    public async Task<Order> UpdateOrderAsync(Order order)
    {
        // 1. Use optimistic concurrency
        var response = await _container.ReplaceItemAsync(
            order,
            order.Id,
            new PartitionKey(order.PartitionKey),
            new ItemRequestOptions
            {
                IfMatchEtag = order.ETag
            });
        
        // 2. Invalidate cache
        var cacheKey = $"order_{order.Id}_{order.PartitionKey}";
        _cache.Remove(cacheKey);
        
        return response.Resource;
    }
}
```

7. Azure Storage (Blob, Queue, Table)

Azure Storage provides scalable cloud storage for various data types.

7.1 Blob Storage Configuration

```csharp
// Program.cs - Configure Blob Storage
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;

var builder = WebApplication.CreateBuilder(args);

// 1. Register Blob Service Client
builder.Services.AddSingleton<BlobServiceClient>(sp =>
{
    var credential = new DefaultAzureCredential();
    var blobUri = new Uri(builder.Configuration["Storage:BlobEndpoint"]);
    return new BlobServiceClient(blobUri, credential);
});

// 2. Register container client factory
builder.Services.AddTransient<BlobContainerClient>(sp =>
{
    var blobServiceClient = sp.GetRequiredService<BlobServiceClient>();
    var containerName = builder.Configuration["Storage:ContainerName"];
    var containerClient = blobServiceClient.GetBlobContainerClient(containerName);
    containerClient.CreateIfNotExists(PublicAccessType.Private);
    return containerClient;
});

var app = builder.Build();

// 3. Upload file endpoint
app.MapPost("/upload", async (IFormFile file, BlobContainerClient container) =>
{
    if (file == null || file.Length == 0)
        return Results.BadRequest("No file uploaded");
    
    var blobName = $"{Guid.NewGuid()}_{file.FileName}";
    var blobClient = container.GetBlobClient(blobName);
    
    // Upload with metadata
    var metadata = new Dictionary<string, string>
    {
        ["OriginalFileName"] = file.FileName,
        ["UploadedAt"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ssZ"),
        ["ContentType"] = file.ContentType
    };
    
    using var stream = file.OpenReadStream();
    await blobClient.UploadAsync(stream, new BlobUploadOptions
    {
        HttpHeaders = new BlobHttpHeaders
        {
            ContentType = file.ContentType
        },
        Metadata = metadata
    });
    
    return Results.Ok(new 
    { 
        BlobUri = blobClient.Uri.ToString(),
        BlobName = blobName 
    });
});

// 4. Download file endpoint
app.MapGet("/download/{blobName}", async (string blobName, BlobContainerClient container) =>
{
    var blobClient = container.GetBlobClient(blobName);
    
    if (!await blobClient.ExistsAsync())
        return Results.NotFound();
    
    var response = await blobClient.DownloadStreamingAsync();
    return Results.File(response.Value.Content, response.Value.Details.ContentType, blobName);
});

app.Run();
```

7.2 Queue Storage Implementation

```csharp
// Install: Azure.Storage.Queues
using Azure.Storage.Queues;

// Program.cs - Configure Queue Storage
builder.Services.AddSingleton<QueueServiceClient>(sp =>
{
    var credential = new DefaultAzureCredential();
    var queueUri = new Uri(builder.Configuration["Storage:QueueEndpoint"]);
    return new QueueServiceClient(queueUri, credential);
});

// Queue service implementation
public class QueueService
{
    private readonly QueueClient _queueClient;
    private readonly ILogger<QueueService> _logger;
    
    public QueueService(QueueServiceClient queueServiceClient, ILogger<QueueService> logger)
    {
        _logger = logger;
        var queueName = "orders-queue";
        _queueClient = queueServiceClient.GetQueueClient(queueName);
        _queueClient.CreateIfNotExists();
    }
    
    public async Task SendMessageAsync(string message, int delaySeconds = 0)
    {
        var base64Message = Convert.ToBase64String(Encoding.UTF8.GetBytes(message));
        await _queueClient.SendMessageAsync(base64Message, TimeSpan.FromSeconds(delaySeconds));
        _logger.LogInformation($"Message sent: {message}");
    }
    
    public async Task<List<string>> ReceiveMessagesAsync(int maxCount = 10, int visibilityTimeout = 30)
    {
        var messages = await _queueClient.ReceiveMessagesAsync(
            maxCount, 
            TimeSpan.FromSeconds(visibilityTimeout));
        
        var result = new List<string>();
        foreach (var message in messages.Value)
        {
            var decodedMessage = Encoding.UTF8.GetString(Convert.FromBase64String(message.Body.ToString()));
            result.Add(decodedMessage);
            
            // Delete after processing
            await _queueClient.DeleteMessageAsync(message.MessageId, message.PopReceipt);
        }
        
        return result;
    }
}

// Background service for queue processing
public class QueueProcessorBackgroundService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<QueueProcessorBackgroundService> _logger;
    
    public QueueProcessorBackgroundService(IServiceScopeFactory scopeFactory, ILogger<QueueProcessorBackgroundService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }
    
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var queueService = scope.ServiceProvider.GetRequiredService<QueueService>();
                
                var messages = await queueService.ReceiveMessagesAsync(10);
                foreach (var message in messages)
                {
                    await ProcessMessageAsync(message);
                }
                
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing queue messages");
                await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);
            }
        }
    }
    
    private async Task ProcessMessageAsync(string message)
    {
        try
        {
            var order = JsonSerializer.Deserialize<Order>(message);
            // Process order
            _logger.LogInformation($"Processing order {order.Id}");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, $"Failed to process message: {message}");
            throw;
        }
    }
}
```

PART 4: AZURE MESSAGING & INTEGRATION

8. Azure Service Bus

Azure Service Bus is a fully managed enterprise message broker that enables reliable communication between applications and services.

8.1 Queues

Queue Implementation:

```csharp
// Install: Azure.Messaging.ServiceBus
using Azure.Messaging.ServiceBus;

// Program.cs - Configure Service Bus
var builder = WebApplication.CreateBuilder(args);

// 1. Register Service Bus Client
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

// 2. Register Queue Sender
builder.Services.AddSingleton(sp =>
{
    var client = sp.GetRequiredService<ServiceBusClient>();
    var queueName = builder.Configuration["ServiceBus:QueueName"];
    return client.CreateSender(queueName);
});

// 3. Register Queue Processor
builder.Services.AddSingleton(sp =>
{
    var client = sp.GetRequiredService<ServiceBusClient>();
    var queueName = builder.Configuration["ServiceBus:QueueName"];
    var processor = client.CreateProcessor(queueName, new ServiceBusProcessorOptions
    {
        AutoCompleteMessages = false,
        MaxConcurrentCalls = 10,
        PrefetchCount = 20,
        MaxAutoLockRenewalDuration = TimeSpan.FromMinutes(5)
    });
    return processor;
});

var app = builder.Build();

// 4. Sending messages to queue
app.MapPost("/orders", async (Order order, ServiceBusSender sender) =>
{
    // Create message
    var message = new ServiceBusMessage(JsonSerializer.Serialize(order));
    
    // Set message properties
    message.CorrelationId = order.Id.ToString();
    message.Subject = "OrderPlaced";
    message.ApplicationProperties.Add("OrderId", order.Id);
    message.ApplicationProperties.Add("CustomerId", order.CustomerId);
    message.ApplicationProperties.Add("Total", order.Total);
    
    // Set scheduled delivery (delay)
    // message.ScheduledEnqueueTime = DateTime.UtcNow.AddMinutes(5);
    
    // Send message
    await sender.SendMessageAsync(message);
    
    return Results.Accepted();
});

// 5. Processing messages from queue
var processor = app.Services.GetRequiredService<ServiceBusProcessor>();
processor.ProcessMessageAsync += async args =>
{
    try
    {
        // Process message
        var order = JsonSerializer.Deserialize<Order>(args.Message.Body);
        await ProcessOrder(order);
        
        // Complete message (remove from queue)
        await args.CompleteMessageAsync(args.Message);
        
        app.Logger.LogInformation($"Processed order {order.Id}");
    }
    catch (Exception ex)
    {
        app.Logger.LogError(ex, "Error processing message");
        
        // Abandon message (make it visible again for retry)
        await args.AbandonMessageAsync(args.Message);
        
        // Or dead-letter the message
        // await args.DeadLetterMessageAsync(args.Message, "ProcessingError", ex.Message);
    }
};

processor.ProcessErrorAsync += async args =>
{
    app.Logger.LogError(args.Exception, "Message processing error");
    // Handle error
};

// Start processing
await processor.StartProcessingAsync();

app.Run();
```

8.2 Topics and Subscriptions

```csharp
// Topics enable publish-subscribe pattern

// 1. Sending to topic
app.MapPost("/events", async (Event evt, ServiceBusClient client) =>
{
    var topicName = "events-topic";
    var sender = client.CreateSender(topicName);
    
    var message = new ServiceBusMessage(JsonSerializer.Serialize(evt));
    message.Subject = evt.EventType;
    message.ApplicationProperties.Add("EventType", evt.EventType);
    message.ApplicationProperties.Add("Timestamp", evt.Timestamp);
    
    await sender.SendMessageAsync(message);
    return Results.Accepted();
});

// 2. Creating subscription
app.MapPost("/subscriptions", async (string subscriptionName, ServiceBusClient client) =>
{
    var topicName = "events-topic";
    var adminClient = new ServiceBusAdministrationClient(connectionString);
    
    // Create subscription with filters
    var options = new CreateSubscriptionOptions(topicName, subscriptionName)
    {
        DefaultMessageTimeToLive = TimeSpan.FromDays(7),
        LockDuration = TimeSpan.FromMinutes(5),
        MaxDeliveryCount = 3,
        EnableDeadLetteringOnMessageExpiration = true
    };
    
    // Create rule with filter
    var rule = new CreateRuleOptions
    {
        Name = "OrderEventsFilter",
        Filter = new SqlRuleFilter("EventType = 'OrderPlaced' OR EventType = 'OrderCancelled'")
    };
    
    await adminClient.CreateSubscriptionAsync(options, rule);
    return Results.Ok($"Subscription {subscriptionName} created");
});

// 3. Subscribing to topic
app.MapGet("/subscribe", async (ServiceBusClient client) =>
{
    var topicName = "events-topic";
    var subscriptionName = "processor-subscription";
    var processor = client.CreateProcessor(topicName, subscriptionName);
    
    processor.ProcessMessageAsync += async args =>
    {
        var evt = JsonSerializer.Deserialize<Event>(args.Message.Body);
        var eventType = args.Message.ApplicationProperties["EventType"].ToString();
        
        // Handle different event types
        switch (eventType)
        {
            case "OrderPlaced":
                await HandleOrderPlaced(evt);
                break;
            case "OrderCancelled":
                await HandleOrderCancelled(evt);
                break;
            default:
                await args.DeadLetterMessageAsync(args.Message, "UnknownEventType");
                break;
        }
        
        await args.CompleteMessageAsync(args.Message);
    };
    
    await processor.StartProcessingAsync();
    return Results.Ok("Started processing events");
});
```

8.3 Dead-Letter Queue (DLQ) Handling

```csharp
// Processing Dead-Letter Queue
public class DeadLetterQueueService
{
    private readonly ServiceBusClient _client;
    private readonly ILogger _logger;
    
    public async Task ProcessDeadLettersAsync()
    {
        var queueName = "orders-queue";
        var dlqPath = $"{queueName}/$DeadLetterQueue";
        var processor = _client.CreateProcessor(dlqPath, new ServiceBusProcessorOptions
        {
            AutoCompleteMessages = false
        });
        
        processor.ProcessMessageAsync += async args =>
        {
            var order = JsonSerializer.Deserialize<Order>(args.Message.Body);
            var reason = args.Message.DeadLetterReason;
            var description = args.Message.DeadLetterErrorDescription;
            
            _logger.LogWarning($"Dead-letter message: OrderId={order?.Id}, Reason={reason}, Description={description}");
            
            // Analyze dead letter reason
            if (reason == "ProcessingError")
            {
                // Retry with exponential backoff
                await RetryProcessing(order);
            }
            else if (reason == "MaxDeliveryCountExceeded")
            {
                // Move to poison message queue for manual handling
                await MoveToPoisonQueue(order);
            }
            else
            {
                // Log for investigation
                await LogForInvestigation(order, reason, description);
            }
            
            await args.CompleteMessageAsync(args.Message);
        };
        
        await processor.StartProcessingAsync();
    }
}
```

9. Azure Event Hubs

Event Hubs is designed for high-volume, real-time event streaming.

9.1 Event Hubs Producer

```csharp
// Install: Azure.Messaging.EventHubs
using Azure.Messaging.EventHubs;
using Azure.Messaging.EventHubs.Producer;

// Producer configuration
public class EventHubProducerService
{
    private readonly EventHubProducerClient _producerClient;
    private readonly ILogger<EventHubProducerService> _logger;
    
    public EventHubProducerService(ILogger<EventHubProducerService> logger)
    {
        _logger = logger;
        var connectionString = "EventHubsConnectionString";
        var eventHubName = "telemetry-hub";
        _producerClient = new EventHubProducerClient(connectionString, eventHubName);
    }
    
    public async Task SendEventsAsync(IEnumerable<TelemetryEvent> events)
    {
        try
        {
            using var eventBatch = await _producerClient.CreateBatchAsync();
            
            foreach (var evt in events)
            {
                var eventData = new EventData(JsonSerializer.SerializeToUtf8Bytes(evt));
                eventData.Properties.Add("Source", "TelemetryService");
                eventData.Properties.Add("Timestamp", DateTime.UtcNow);
                eventData.Properties.Add("CorrelationId", Guid.NewGuid().ToString());
                
                if (!eventBatch.TryAdd(eventData))
                {
                    _logger.LogWarning("Batch is full, sending current batch");
                    await _producerClient.SendAsync(eventBatch);
                    eventBatch.Dispose();
                    // Continue with new batch
                }
            }
            
            await _producerClient.SendAsync(eventBatch);
            _logger.LogInformation($"Sent {events.Count()} events");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send events");
            throw;
        }
    }
}
```

9.2 Event Hubs Consumer

```csharp
// Install: Azure.Messaging.EventHubs.Processor
using Azure.Messaging.EventHubs.Consumer;
using Azure.Messaging.EventHubs.Processor;
using Azure.Storage.Blobs;

// Event processor with checkpointing
public class EventHubConsumerService
{
    private readonly EventProcessorClient _processorClient;
    private readonly ILogger _logger;
    
    public EventHubConsumerService(ILogger<EventHubConsumerService> logger)
    {
        _logger = logger;
        
        var connectionString = "EventHubsConnectionString";
        var eventHubName = "telemetry-hub";
        var consumerGroup = EventHubConsumerClient.DefaultConsumerGroupName;
        var storageConnectionString = "StorageConnectionString";
        var checkpointContainer = "checkpoints";
        
        var blobContainerClient = new BlobContainerClient(storageConnectionString, checkpointContainer);
        blobContainerClient.CreateIfNotExists();
        
        _processorClient = new EventProcessorClient(
            blobContainerClient,
            consumerGroup,
            connectionString,
            eventHubName);
    }
    
    public async Task StartProcessingAsync()
    {
        _processorClient.ProcessEventAsync += ProcessEventHandler;
        _processorClient.ProcessErrorAsync += ProcessErrorHandler;
        
        await _processorClient.StartProcessingAsync();
        _logger.LogInformation("Event Hub processor started");
    }
    
    public async Task StopProcessingAsync()
    {
        await _processorClient.StopProcessingAsync();
        _logger.LogInformation("Event Hub processor stopped");
    }
    
    private async Task ProcessEventHandler(ProcessEventArgs args)
    {
        try
        {
            var telemetryData = JsonSerializer.Deserialize<TelemetryEvent>(args.Data.Body);
            
            _logger.LogInformation($"Processing telemetry: {telemetryData.DeviceId}, Value: {telemetryData.Value}");
            
            // Process telemetry data
            await ProcessTelemetry(telemetryData);
            
            // Update checkpoint
            await args.UpdateCheckpointAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error processing event");
        }
    }
    
    private Task ProcessErrorHandler(ProcessErrorEventArgs args)
    {
        _logger.LogError(args.Exception, $"Event Hub error: {args.Operation}");
        return Task.CompletedTask;
    }
}
```

10. Azure Event Grid

Event Grid provides reliable event delivery with push-based subscription model.

10.1 Publishing Events to Event Grid

```csharp
// Install: Azure.Messaging.EventGrid
using Azure.Messaging.EventGrid;

// Event Grid Publisher
public class EventGridPublisher
{
    private readonly EventGridPublisherClient _client;
    
    public EventGridPublisher()
    {
        var endpoint = new Uri("https://myeventgridtopic.westus2-1.eventgrid.azure.net/api/events");
        var credential = new AzureKeyCredential("TopicKey");
        _client = new EventGridPublisherClient(endpoint, credential);
    }
    
    public async Task PublishOrderEventAsync(OrderEvent orderEvent)
    {
        var events = new List<EventGridEvent>
        {
            new EventGridEvent(
                subject: $"orders/{orderEvent.OrderId}",
                eventType: "OrderPlaced",
                dataVersion: "1.0",
                data: orderEvent)
            {
                Id = Guid.NewGuid().ToString(),
                EventTime = DateTimeOffset.UtcNow
            }
        };
        
        await _client.SendEventsAsync(events);
    }
}

// Subscriber (Azure Function)
[FunctionName("OrderPlacedEventHandler")]
public async Task Run(
    [EventGridTrigger] EventGridEvent eventGridEvent,
    ILogger log)
{
    log.LogInformation($"Event Type: {eventGridEvent.EventType}");
    log.LogInformation($"Event Subject: {eventGridEvent.Subject}");
    log.LogInformation($"Event Data: {eventGridEvent.Data}");
    
    var orderData = JsonSerializer.Deserialize<OrderEvent>(eventGridEvent.Data.ToString());
    
    // Process order event
    await ProcessOrder(orderData);
}
```

11. Azure Redis Cache

Azure Cache for Redis provides high-performance, distributed caching.

11.1 Configuration

```csharp
// Install: StackExchange.Redis
using StackExchange.Redis;

// Program.cs - Configure Redis
var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration["Redis:ConnectionString"];
var redisOptions = ConfigurationOptions.Parse(connectionString);
redisOptions.AbortOnConnectFail = false;
redisOptions.Ssl = true;
redisOptions.ConnectTimeout = 10000;
redisOptions.SyncTimeout = 5000;
redisOptions.DefaultDatabase = 0;

builder.Services.AddSingleton<IConnectionMultiplexer>(sp =>
    ConnectionMultiplexer.Connect(redisOptions));

// With Microsoft.Extensions.Caching.StackExchangeRedis
builder.Services.AddStackExchangeRedisCache(options =>
{
    options.Configuration = connectionString;
    options.InstanceName = "MyAppCache";
});

var app = builder.Build();

// Cache middleware
app.Use(async (context, next) =>
{
    var cache = context.RequestServices.GetRequiredService<IDistributedCache>();
    var cacheKey = $"page_{context.Request.Path}";
    
    var cachedResponse = await cache.GetStringAsync(cacheKey);
    if (cachedResponse != null)
    {
        await context.Response.WriteAsync(cachedResponse);
        return;
    }
    
    // Store original response body stream
    var originalBodyStream = context.Response.Body;
    using var memoryStream = new MemoryStream();
    context.Response.Body = memoryStream;
    
    await next();
    
    // Cache response
    memoryStream.Position = 0;
    var responseBody = await new StreamReader(memoryStream).ReadToEndAsync();
    await cache.SetStringAsync(cacheKey, responseBody, new DistributedCacheEntryOptions
    {
        AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(5)
    });
    
    memoryStream.Position = 0;
    await memoryStream.CopyToAsync(originalBodyStream);
});

app.Run();
```

11.2 Caching Patterns

```csharp
public class CachedRepository<T> where T : class
{
    private readonly IConnectionMultiplexer _redis;
    private readonly IDatabase _db;
    private readonly ILogger _logger;
    private readonly IRepository<T> _repository;
    
    public CachedRepository(IConnectionMultiplexer redis, IRepository<T> repository, ILogger logger)
    {
        _redis = redis;
        _db = redis.GetDatabase();
        _repository = repository;
        _logger = logger;
    }
    
    // Cache-Aside pattern
    public async Task<T> GetByIdAsync(string id)
    {
        var cacheKey = $"entity:{typeof(T).Name}:{id}";
        var cachedData = await _db.StringGetAsync(cacheKey);
        
        if (cachedData.HasValue)
        {
            _logger.LogInformation($"Cache hit for {cacheKey}");
            return JsonSerializer.Deserialize<T>(cachedData);
        }
        
        _logger.LogInformation($"Cache miss for {cacheKey}");
        var entity = await _repository.GetByIdAsync(id);
        
        if (entity != null)
        {
            await _db.StringSetAsync(
                cacheKey,
                JsonSerializer.Serialize(entity),
                TimeSpan.FromMinutes(15));
        }
        
        return entity;
    }
    
    // Write-Through pattern
    public async Task<T> CreateAsync(T entity)
    {
        var created = await _repository.CreateAsync(entity);
        
        // Invalidate cache
        var id = GetEntityId(created);
        var cacheKey = $"entity:{typeof(T).Name}:{id}";
        await _db.KeyDeleteAsync(cacheKey);
        
        return created;
    }
    
    // Distributed locking for cache stampede prevention
    public async Task<T> GetOrCreateAsync(string key, Func<Task<T>> factory, TimeSpan? expiry = null)
    {
        var cacheKey = $"entity:{typeof(T).Name}:{key}";
        var cachedData = await _db.StringGetAsync(cacheKey);
        
        if (cachedData.HasValue)
        {
            return JsonSerializer.Deserialize<T>(cachedData);
        }
        
        // Use distributed lock to prevent cache stampede
        var lockKey = $"lock:{cacheKey}";
        var lockValue = Guid.NewGuid().ToString();
        var acquired = await _db.LockTakeAsync(lockKey, lockValue, TimeSpan.FromSeconds(5));
        
        if (acquired)
        {
            try
            {
                // Double-check cache
                cachedData = await _db.StringGetAsync(cacheKey);
                if (cachedData.HasValue)
                {
                    return JsonSerializer.Deserialize<T>(cachedData);
                }
                
                var entity = await factory();
                await _db.StringSetAsync(
                    cacheKey,
                    JsonSerializer.Serialize(entity),
                    expiry ?? TimeSpan.FromMinutes(15));
                
                return entity;
            }
            finally
            {
                await _db.LockReleaseAsync(lockKey, lockValue);
            }
        }
        
        // Wait and retry
        await Task.Delay(100);
        return await GetOrCreateAsync(key, factory, expiry);
    }
}
```

12. Azure Key Vault

Key Vault securely stores and manages secrets, keys, and certificates.

12.1 Configuration

```csharp
// Install: Azure.Security.KeyVault.Secrets
using Azure.Security.KeyVault.Secrets;

// Program.cs - Configure Key Vault
var builder = WebApplication.CreateBuilder(args);

// 1. Add Key Vault configuration
var keyVaultUrl = builder.Configuration["KeyVault:VaultUri"];
var credential = new DefaultAzureCredential();

// Add Key Vault to configuration
builder.Configuration.AddAzureKeyVault(
    new Uri(keyVaultUrl),
    credential,
    new DefaultKeyVaultSecretManager());

// 2. Register Secret Client
builder.Services.AddSingleton<SecretClient>(sp =>
    new SecretClient(new Uri(keyVaultUrl), credential));

var app = builder.Build();

// 3. Using secrets from configuration
var connectionString = builder.Configuration["DbConnectionString"];
var apiKey = builder.Configuration["ApiKey"];

// 4. Using Secret Client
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

app.MapPost("/secrets", async (SecretRequest request, SecretClient secretClient) =>
{
    var secret = new KeyVaultSecret(request.Name, request.Value);
    secret.Properties.ExpiresOn = DateTimeOffset.UtcNow.AddMonths(3);
    secret.Properties.ContentType = "application/json";
    secret.Properties.Tags.Add("Environment", "Production");
    secret.Properties.Tags.Add("Owner", "TeamA");
    
    var response = await secretClient.SetSecretAsync(secret);
    return Results.Created($"/secrets/{response.Value.Name}", response.Value);
});

app.Run();
```

12.2 Secret Rotation Pattern

```csharp
public class SecretRotationService
{
    private readonly SecretClient _secretClient;
    private readonly ILogger _logger;
    
    public async Task RotateSecretAsync(string secretName, Func<Task<string>> newSecretGenerator)
    {
        // 1. Get current secret
        var currentSecret = await _secretClient.GetSecretAsync(secretName);
        var currentValue = currentSecret.Value.Value;
        
        // 2. Generate new secret
        var newValue = await newSecretGenerator();
        
        // 3. Create new version with new secret
        var newSecret = new KeyVaultSecret(secretName, newValue);
        newSecret.Properties.Enabled = false; // Don't enable until tested
        var response = await _secretClient.SetSecretAsync(newSecret);
        var newVersion = response.Value.Properties.Version;
        
        try
        {
            // 4. Test new secret
            await TestSecretAsync(secretName, newVersion);
            
            // 5. Enable new version
            await _secretClient.UpdateSecretPropertiesAsync(
                secretName,
                newVersion,
                new KeyVaultSecretProperties { Enabled = true });
            
            // 6. Disable old version
            await _secretClient.UpdateSecretPropertiesAsync(
                secretName,
                currentSecret.Value.Properties.Version,
                new KeyVaultSecretProperties { Enabled = false });
            
            _logger.LogInformation($"Secret {secretName} rotated successfully");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, $"Failed to rotate secret {secretName}");
            // Rollback: Delete new version
            await _secretClient.DeleteSecretAsync(secretName, newVersion);
            throw;
        }
    }
}
```

PART 5: AZURE MONITORING & OBSERVABILITY

13. Application Insights

Application Insights provides comprehensive application performance monitoring.

13.1 Configuration

```csharp
// Install: Microsoft.ApplicationInsights.AspNetCore
// Install: Microsoft.ApplicationInsights.WorkerService

var builder = WebApplication.CreateBuilder(args);

// 1. Add Application Insights
builder.Services.AddApplicationInsightsTelemetry(options =>
{
    options.ConnectionString = builder.Configuration["ApplicationInsights:ConnectionString"];
    options.EnablePerformanceCounterCollectionModule = true;
    options.EnableRequestTrackingTelemetryModule = true;
    options.EnableEventCounterCollectionModule = true;
    options.EnableDependencyTrackingTelemetryModule = true;
    options.EnableAppServicesHeartbeatTelemetryModule = true;
    options.EnableAzureInstanceMetadataTelemetryModule = true;
});

// 2. Custom telemetry initialization
builder.Services.AddSingleton<ITelemetryInitializer, CustomTelemetryInitializer>();

// 3. Add custom metrics
builder.Services.AddSingleton<MetricService>();

var app = builder.Build();

// 4. Custom telemetry
app.MapGet("/api/process", async (MetricService metrics) =>
{
    var stopwatch = Stopwatch.StartNew();
    
    try
    {
        // Process logic
        await Task.Delay(100);
        
        stopwatch.Stop();
        metrics.TrackExecutionTime("ProcessExecution", stopwatch.ElapsedMilliseconds);
        metrics.IncrementCounter("ProcessSuccess");
        
        return Results.Ok();
    }
    catch (Exception ex)
    {
        metrics.IncrementCounter("ProcessFailure");
        throw;
    }
});

app.Run();

// Custom telemetry initializer
public class CustomTelemetryInitializer : ITelemetryInitializer
{
    public void Initialize(ITelemetry telemetry)
    {
        if (telemetry is RequestTelemetry requestTelemetry)
        {
            // Add custom properties to all requests
            requestTelemetry.Properties.Add("Environment", Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT"));
            requestTelemetry.Properties.Add("ServiceVersion", typeof(Program).Assembly.GetName().Version.ToString());
        }
        
        // Add correlation ID
        if (Activity.Current != null)
        {
            telemetry.Context.Operation.Id = Activity.Current.RootId;
            telemetry.Context.Operation.ParentId = Activity.Current.ParentId;
        }
    }
}
```

13.2 Custom Metrics and Events

```csharp
public class MetricService
{
    private readonly TelemetryClient _telemetryClient;
    private readonly ILogger _logger;
    
    public MetricService(TelemetryClient telemetryClient, ILogger<MetricService> logger)
    {
        _telemetryClient = telemetryClient;
        _logger = logger;
    }
    
    public void TrackExecutionTime(string metricName, long milliseconds, Dictionary<string, string> properties = null)
    {
        _telemetryClient.TrackMetric(metricName, milliseconds, properties);
    }
    
    public void IncrementCounter(string counterName, int increment = 1)
    {
        _telemetryClient.TrackMetric($"{counterName}Count", increment);
    }
    
    public void TrackEvent(string eventName, Dictionary<string, string> properties = null, Dictionary<string, double> metrics = null)
    {
        _telemetryClient.TrackEvent(eventName, properties, metrics);
    }
    
    public void TrackException(Exception ex, Dictionary<string, string> properties = null)
    {
        _telemetryClient.TrackException(ex, properties);
        _logger.LogError(ex, ex.Message);
    }
    
    public async Task<T> TrackDependencyAsync<T>(string dependencyName, string operationName, Func<Task<T>> action)
    {
        var startTime = DateTime.UtcNow;
        var success = true;
        
        try
        {
            return await action();
        }
        catch (Exception)
        {
            success = false;
            throw;
        }
        finally
        {
            var duration = DateTime.UtcNow - startTime;
            _telemetryClient.TrackDependency(
                dependencyTypeName: "Custom",
                target: dependencyName,
                dependencyName: operationName,
                data: operationName,
                startTime: startTime,
                duration: duration,
                success: success);
        }
    }
}

// Usage in controller
[ApiController]
[Route("api/[controller]")]
public class OrdersController : ControllerBase
{
    private readonly MetricService _metrics;
    private readonly IOrderService _orderService;
    
    [HttpGet("{id}")]
    public async Task<ActionResult<Order>> GetOrder(int id)
    {
        _metrics.TrackEvent("GetOrderRequested", new Dictionary<string, string>
        {
            ["OrderId"] = id.ToString(),
            ["User"] = User.Identity?.Name ?? "Anonymous"
        });
        
        try
        {
            var order = await _metrics.TrackDependencyAsync("Database", "GetOrder", async () =>
                await _orderService.GetOrderAsync(id));
            
            _metrics.TrackEvent("OrderRetrieved", new Dictionary<string, string>
            {
                ["OrderId"] = id.ToString(),
                ["Status"] = order?.Status ?? "NotFound"
            });
            
            return Ok(order);
        }
        catch (Exception ex)
        {
            _metrics.TrackException(ex, new Dictionary<string, string>
            {
                ["OrderId"] = id.ToString(),
                ["Operation"] = "GetOrder"
            });
            return StatusCode(500);
        }
    }
}
```

14. Azure Monitor & Log Analytics

14.1 Diagnostic Settings

```csharp
// Program.cs - Configure logging
var builder = WebApplication.CreateBuilder(args);

// 1. Logging to Application Insights
builder.Logging.AddApplicationInsights(
    configureTelemetryConfiguration: (config) => 
        config.ConnectionString = builder.Configuration["ApplicationInsights:ConnectionString"],
    configureApplicationInsightsLoggerOptions: (options) =>
    {
        options.IncludeScopes = true;
        options.TrackExceptionsAsExceptionTelemetry = true;
    });

// 2. Add structured logging
builder.Services.AddLogging(logging =>
{
    logging.AddConsole();
    logging.AddDebug();
    logging.AddEventSourceLogger();
});

// 3. Custom logger for Azure Monitor
builder.Logging.AddAzureMonitorLogs(options =>
{
    options.ConnectionString = builder.Configuration["AzureMonitor:ConnectionString"];
});

var app = builder.Build();

// 4. Request logging middleware
app.Use(async (context, next) =>
{
    var logger = context.RequestServices.GetRequiredService<ILogger<Program>>();
    var startTime = DateTime.UtcNow;
    
    // Log request start
    logger.LogInformation(
        "Request starting: {Method} {Path} {ContentType}",
        context.Request.Method,
        context.Request.Path,
        context.Request.ContentType);
    
    await next();
    
    var duration = DateTime.UtcNow - startTime;
    
    // Log request completion
    logger.LogInformation(
        "Request completed: {Method} {Path} {StatusCode} {Duration}ms",
        context.Request.Method,
        context.Request.Path,
        context.Response.StatusCode,
        duration.TotalMilliseconds);
});

app.Run();
```

14.2 Custom Metrics Collection

```csharp
public class CustomMetricCollector
{
    private readonly IMetricCollector _collector;
    private readonly ILogger _logger;
    private readonly Dictionary<string, Counter> _counters = new();
    private readonly Dictionary<string, Histogram> _histograms = new();
    
    public CustomMetricCollector(IMetricCollector collector, ILogger<CustomMetricCollector> logger)
    {
        _collector = collector;
        _logger = logger;
    }
    
    public async Task CollectMetricsAsync()
    {
        // Collect system metrics
        var cpuUsage = GetCpuUsage();
        var memoryUsage = GetMemoryUsage();
        var activeConnections = GetActiveConnections();
        
        // Send to Azure Monitor
        await _collector.SendMetricAsync("cpu_usage", cpuUsage, new Dictionary<string, string>
        {
            ["instance"] = Environment.MachineName,
            ["environment"] = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT")
        });
        
        await _collector.SendMetricAsync("memory_usage", memoryUsage);
        await _collector.SendMetricAsync("active_connections", activeConnections);
        
        // Business metrics
        await _collector.SendMetricAsync("orders_placed_today", GetOrdersPlacedToday());
        await _collector.SendMetricAsync("revenue_today", GetRevenueToday());
        
        _logger.LogInformation("Metrics collected successfully");
    }
    
    private double GetCpuUsage()
    {
        // Implementation would use PerformanceCounter or other means
        return 45.5;
    }
    
    private double GetMemoryUsage()
    {
        return GC.GetTotalMemory(false) / (1024.0 * 1024.0);
    }
    
    private int GetActiveConnections()
    {
        return 150;
    }
    
    private int GetOrdersPlacedToday()
    {
        return 42;
    }
    
    private decimal GetRevenueToday()
    {
        return 12450.75m;
    }
}
```

PART 6: AZURE DEVOPS & CI/CD

15. Infrastructure as Code (IaC)

15.1 Bicep Template

```bicep
// main.bicep - Complete infrastructure deployment
param projectName string = 'myapp'
param environment string = 'dev'
param location string = 'eastus'

// Resource naming
var appServicePlanName = '${projectName}-plan-${environment}'
var webAppName = '${projectName}-app-${environment}'
var storageAccountName = '${projectName}st${environment}'
var sqlServerName = '${projectName}-sql-${environment}'
var sqlDatabaseName = '${projectName}-db-${environment}'
var keyVaultName = '${projectName}-kv-${environment}'

// Resource Group
resource resourceGroup 'Microsoft.Resources/resourceGroups@2021-04-01' = {
  name: '${projectName}-rg-${environment}'
  location: location
}

// App Service Plan
resource appServicePlan 'Microsoft.Web/serverfarms@2022-03-01' = {
  name: appServicePlanName
  location: location
  sku: {
    name: 'S1'
    tier: 'Standard'
    size: 'S1'
    family: 'S'
    capacity: 1
  }
  kind: 'linux'
  properties: {
    reserved: true
  }
}

// Web App
resource webApp 'Microsoft.Web/sites@2022-03-01' = {
  name: webAppName
  location: location
  kind: 'app,linux,container'
  properties: {
    serverFarmId: appServicePlan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'DOTNET|8.0'
      appSettings: [
        {
          name: 'ASPNETCORE_ENVIRONMENT'
          value: environment
        }
        {
          name: 'APPLICATIONINSIGHTS_CONNECTION_STRING'
          value: applicationInsights.properties.ConnectionString
        }
        {
          name: 'KeyVault:VaultUri'
          value: keyVault.properties.vaultUri
        }
        {
          name: 'Storage:BlobEndpoint'
          value: storageAccount.properties.primaryEndpoints.blob
        }
        {
          name: 'ServiceBus:ConnectionString'
          value: serviceBusNamespace.properties.serviceBusEndpoint
        }
      ]
      connectionStrings: [
        {
          name: 'DefaultConnection'
          connectionString: 'Server=tcp:${sqlServerName}.database.windows.net,1433;Database=${sqlDatabaseName};Authentication=Active Directory Managed Identity;'
          type: 'SQLAzure'
        }
      ]
    }
    identity: {
      type: 'SystemAssigned'
    }
  }
}

// Storage Account
resource storageAccount 'Microsoft.Storage/storageAccounts@2022-09-01' = {
  name: storageAccountName
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
  properties: {
    allowBlobPublicAccess: false
    minimumTlsVersion: 'TLS1_2'
    networkAcls: {
      defaultAction: 'Deny'
      virtualNetworkRules: []
      ipRules: [
        {
          value: 'your-ip-address'
          action: 'Allow'
        }
      ]
    }
  }
}

// SQL Server
resource sqlServer 'Microsoft.Sql/servers@2022-05-01-preview' = {
  name: sqlServerName
  location: location
  properties: {
    administratorLogin: '${projectName}admin'
    administratorLoginPassword: '${uniqueString(resourceGroup.id)}' // Should use Key Vault in production
    version: '12.0'
    minimalTlsVersion: '1.2'
  }
}

// SQL Database
resource sqlDatabase 'Microsoft.Sql/servers/databases@2022-05-01-preview' = {
  parent: sqlServer
  name: sqlDatabaseName
  location: location
  sku: {
    name: 'S0'
    tier: 'Standard'
  }
  properties: {
    collation: 'SQL_Latin1_General_CP1_CI_AS'
    maxSizeBytes: 268435456000 // 250GB
  }
}

// Key Vault
resource keyVault 'Microsoft.KeyVault/vaults@2022-07-01' = {
  name: keyVaultName
  location: location
  properties: {
    tenantId: tenant().tenantId
    sku: {
      family: 'A'
      name: 'standard'
    }
    enableRbacAuthorization: true
    networkAcls: {
      defaultAction: 'Deny'
      bypass: 'AzureServices'
      virtualNetworkRules: []
      ipRules: [
        {
          value: 'your-ip-address'
        }
      ]
    }
  }
}

// Service Bus Namespace
resource serviceBusNamespace 'Microsoft.ServiceBus/namespaces@2022-10-01-preview' = {
  name: '${projectName}-sb-${environment}'
  location: location
  sku: {
    name: 'Standard'
    tier: 'Standard'
    capacity: 1
  }
  properties: {
    minimumTlsVersion: '1.2'
  }
}

// Service Bus Queue
resource serviceBusQueue 'Microsoft.ServiceBus/namespaces/queues@2022-10-01-preview' = {
  parent: serviceBusNamespace
  name: 'orders-queue'
  properties: {
    deadLetteringOnMessageExpiration: true
    defaultMessageTimeToLive: 'P14D'
    maxDeliveryCount: 5
    maxSizeInMegabytes: 1024
    requiresDuplicateDetection: false
    requiresSession: false
  }
}

// Application Insights
resource applicationInsights 'Microsoft.Insights/components@2020-02-02' = {
  name: '${projectName}-ai-${environment}'
  location: location
  kind: 'web'
  properties: {
    Application_Type: 'web'
    RetentionInDays: 90
    WorkspaceResourceId: logAnalyticsWorkspace.id
  }
}

// Log Analytics Workspace
resource logAnalyticsWorkspace 'Microsoft.OperationalInsights/workspaces@2022-10-01' = {
  name: '${projectName}-law-${environment}'
  location: location
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: 30
  }
}

// Output values for deployment
output webAppUrl string = 'https://${webApp.properties.defaultHostName}'
output webAppName string = webAppName
output webAppEndpoint string = 'https://${webApp.properties.defaultHostName}'
output sqlConnectionString string = 'Server=tcp:${sqlServerName}.database.windows.net,1433;Database=${sqlDatabaseName};Authentication=Active Directory Managed Identity;'
output storageAccountConnectionString string = storageAccount.properties.primaryEndpoints.blob
output serviceBusConnectionString string = serviceBusNamespace.properties.serviceBusEndpoint
```

16. CI/CD with GitHub Actions

16.1 Build and Deployment Pipeline

```yaml
# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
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
    
    - name: Run unit tests
      run: dotnet test --configuration Release --no-build --verbosity normal --collect:"XPlat Code Coverage"
    
    - name: Run integration tests
      run: dotnet test tests/IntegrationTests/IntegrationTests.csproj --configuration Release
    
    - name: Publish
      run: dotnet publish --configuration Release --output ./publish
    
    - name: Upload build artifact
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
        slot-name: 'staging'
        package: ./publish
    
    - name: Swap slots
      run: |
        az webapp deployment slot swap \
          --name 'myapp-app-dev' \
          --resource-group 'myapp-rg-dev' \
          --slot staging \
          --target-slot production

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
        slot-name: 'production'
        package: ./publish
    
    - name: Run health check
      run: |
        curl -f https://myapp-app-prod.azurewebsites.net/health/ready || exit 1
        curl -f https://myapp-app-prod.azurewebsites.net/health/live || exit 1

  security-scan:
    runs-on: ubuntu-latest
    needs: build
    
    steps:
    - name: Run OWASP Dependency Check
      uses: dependency-check/Dependency-Check_Action@main
      with:
        project: 'MyApp'
        path: '.'
        format: 'HTML'
    
    - name: Upload security scan results
      uses: actions/upload-artifact@v3
      with:
        name: security-scan
        path: reports/dependency-check-report.html
    
    - name: Run SonarCloud Scan
      uses: sonarsource/sonarcloud-github-action@master
      env:
        GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        SONAR_TOKEN: ${{ secrets.SONAR_TOKEN }}
```

16.2 Azure DevOps Pipeline

```yaml
# Complete Azure Guide for .NET Core Developers — Full Reference (Deepseek)
trigger:
  branches:
    include:
    - main
    - develop

pool:
  vmImage: 'ubuntu-latest'

variables:
  - group: 'AzureVariables'
  - name: buildConfiguration
    value: 'Release'
  - name: projectName
    value: 'MyApp'

stages:
- stage: Build
  displayName: 'Build Stage'
  jobs:
  - job: BuildAndTest
    displayName: 'Build and Test'
    steps:
    - task: UseDotNet@2
      inputs:
        packageType: 'sdk'
        version: '8.0.x'
    
    - task: DotNetCoreCLI@2
      displayName: 'Restore packages'
      inputs:
        command: 'restore'
        projects: '**/*.csproj'
    
    - task: DotNetCoreCLI@2
      displayName: 'Build solution'
      inputs:
        command: 'build'
        projects: '**/*.csproj'
        arguments: '--configuration $(buildConfiguration)'
    
    - task: DotNetCoreCLI@2
      displayName: 'Run unit tests'
      inputs:
        command: 'test'
        projects: '**/*Tests.csproj'
        arguments: '--configuration $(buildConfiguration) --collect:"XPlat Code Coverage"'
    
    - task: DotNetCoreCLI@2
      displayName: 'Publish application'
      inputs:
        command: 'publish'
        projects: '**/$(projectName).csproj'
        arguments: '--configuration $(buildConfiguration) --output $(Build.ArtifactStagingDirectory)'
    
    - task: PublishBuildArtifacts@1
      inputs:
        PathtoPublish: '$(Build.ArtifactStagingDirectory)'
        ArtifactName: 'drop'

- stage: DeployDev
  displayName: 'Deploy to Development'
  dependsOn: Build
  condition: succeeded()
  jobs:
  - deployment: DeployDev
    environment: 'development'
    strategy:
      runOnce:
        deploy:
          steps:
          - task: AzureWebApp@1
            displayName: 'Deploy to Dev Web App'
            inputs:
              azureSubscription: 'AzureServiceConnection'
              appType: 'webAppLinux'
              appName: 'myapp-app-dev'
              package: '$(Pipeline.Workspace)/drop/*.zip'
              deploymentMethod: 'zipDeploy'

- stage: DeployProd
  displayName: 'Deploy to Production'
  dependsOn: DeployDev
  condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
  jobs:
  - deployment: DeployProd
    environment: 'production'
    strategy:
      canary:
        increments: [10, 50, 100]
        preDeploy:
          steps:
          - task: AzureCLI@2
            displayName: 'Create staging slot'
            inputs:
              azureSubscription: 'AzureServiceConnection'
              scriptType: 'bash'
              scriptLocation: 'inlineScript'
              inlineScript: |
                az webapp deployment slot create \
                  --name myapp-app-prod \
                  --resource-group myapp-rg-prod \
                  --slot staging \
                  --configuration-source production
        deploy:
          steps:
          - task: AzureWebApp@1
            displayName: 'Deploy to staging slot'
            inputs:
              azureSubscription: 'AzureServiceConnection'
              appType: 'webAppLinux'
              appName: 'myapp-app-prod'
              deployToSlotOrASE: true
              resourceGroupName: 'myapp-rg-prod'
              slotName: 'staging'
              package: '$(Pipeline.Workspace)/drop/*.zip'
              deploymentMethod: 'zipDeploy'
        routeTraffic:
          steps:
          - task: AzureCLI@2
            displayName: 'Route traffic to staging'
            inputs:
              azureSubscription: 'AzureServiceConnection'
              scriptType: 'bash'
              scriptLocation: 'inlineScript'
              inlineScript: |
                az webapp traffic-routing set \
                  --name myapp-app-prod \
                  --resource-group myapp-rg-prod \
                  --distribution staging=$(increment)
        postRouteTraffic:
          steps:
          - task: AzureCLI@2
            displayName: 'Swap slots'
            inputs:
              azureSubscription: 'AzureServiceConnection'
              scriptType: 'bash'
              scriptLocation: 'inlineScript'
              inlineScript: |
                az webapp deployment slot swap \
                  --name myapp-app-prod \
                  --resource-group myapp-rg-prod \
                  --slot staging \
                  --target-slot production
```

PART 7: AZURE NETWORKING & SECURITY

17. Virtual Network (VNet) Integration

17.1 VNet Configuration for App Service

```csharp
// Program.cs - Configure VNet integration
var builder = WebApplication.CreateBuilder(args);

// Access VNet settings from environment
var vnetName = Environment.GetEnvironmentVariable("WEBSITE_VNET_NAME");
var vnetResourceGroup = Environment.GetEnvironmentVariable("WEBSITE_VNET_RESOURCE_GROUP");
var subnetName = Environment.GetEnvironmentVariable("WEBSITE_VNET_SUBNET");

// Configure service endpoints
builder.Services.AddHttpClient("InternalApi", client =>
{
    client.BaseAddress = new Uri("http://internal-api.vnet.local");
    client.DefaultRequestHeaders.Add("X-VNet-Integration", "true");
});

var app = builder.Build();

// Health endpoint for VNet
app.MapGet("/health/vnet", async (HttpClient client) =>
{
    try
    {
        var response = await client.GetAsync("/health");
        return Results.Ok(new { VNetStatus = "Connected", InternalApiStatus = response.IsSuccessStatusCode ? "Healthy" : "Unhealthy" });
    }
    catch (Exception ex)
    {
        return Results.Problem($"VNet integration failed: {ex.Message}");
    }
});

app.Run();
```

17.2 Private Endpoints

```csharp
// Configuring private endpoint for Key Vault
public class PrivateEndpointConfiguration
{
    public async Task ConfigurePrivateEndpointsAsync()
    {
        var credential = new DefaultAzureCredential();
        var armClient = new ArmClient(credential);
        
        var subscription = await armClient.GetDefaultSubscriptionAsync();
        var resourceGroup = await subscription.GetResourceGroupAsync("my-rg");
        
        // Get VNet and subnet
        var vnet = await resourceGroup.Value.GetVirtualNetworkAsync("my-vnet");
        var subnet = await vnet.Value.GetSubnetAsync("private-endpoints-subnet");
        
        // Create private endpoint for Key Vault
        var privateEndpointData = new PrivateEndpointData
        {
            Location = "EastUS",
            Properties = new PrivateEndpointProperties
            {
                PrivateLinkServiceConnections =
                {
                    new PrivateLinkServiceConnection
                    {
                        Name = "keyvault-connection",
                        PrivateLinkServiceId = keyVault.Id,
                        GroupIds = { "vault" }
                    }
                },
                SubnetId = subnet.Id
            }
        };
        
        var privateEndpoint = await resourceGroup.Value.GetPrivateEndpoints()
            .CreateOrUpdateAsync(WaitUntil.Completed, "my-keyvault-pe", privateEndpointData);
    }
}
```

18. Azure Firewall & Security

18.1 Network Security Groups

```csharp
// Programmatic NSG configuration
public class NetworkSecurityGroupService
{
    private readonly ArmClient _armClient;
    
    public async Task ConfigureNsgAsync()
    {
        var credential = new DefaultAzureCredential();
        _armClient = new ArmClient(credential);
        
        var subscription = await _armClient.GetDefaultSubscriptionAsync();
        var resourceGroup = await subscription.GetResourceGroupAsync("my-rg");
        
        // Create Network Security Group
        var nsgData = new NetworkSecurityGroupData
        {
            Location = "EastUS"
        };
        
        var nsg = await resourceGroup.Value.GetNetworkSecurityGroups()
            .CreateOrUpdateAsync(WaitUntil.Completed, "my-nsg", nsgData);
        
        // Add security rules
        var rules = new[]
        {
            new SecurityRuleData
            {
                Name = "AllowHTTPS",
                Priority = 100,
                Direction = SecurityRuleDirection.Inbound,
                Access = SecurityRuleAccess.Allow,
                Protocol = SecurityRuleProtocol.Tcp,
                SourcePortRange = "*",
                DestinationPortRange = "443",
                SourceAddressPrefix = "Internet",
                DestinationAddressPrefix = "*"
            },
            new SecurityRuleData
            {
                Name = "AllowSQL",
                Priority = 200,
                Direction = SecurityRuleDirection.Inbound,
                Access = SecurityRuleAccess.Allow,
                Protocol = SecurityRuleProtocol.Tcp,
                SourcePortRange = "*",
                DestinationPortRange = "1433",
                SourceAddressPrefix = "VirtualNetwork",
                DestinationAddressPrefix = "*"
            },
            new SecurityRuleData
            {
                Name = "DenyAll",
                Priority = 1000,
                Direction = SecurityRuleDirection.Inbound,
                Access = SecurityRuleAccess.Deny,
                Protocol = SecurityRuleProtocol.Asterisk,
                SourcePortRange = "*",
                DestinationPortRange = "*",
                SourceAddressPrefix = "*",
                DestinationAddressPrefix = "*"
            }
        };
        
        foreach (var rule in rules)
        {
            await nsg.Value.GetSecurityRules()
                .CreateOrUpdateAsync(WaitUntil.Completed, rule.Name, rule);
        }
    }
}
```

PART 8: .NET SPECIFIC PATTERNS

19. Resiliency Patterns

19.1 Circuit Breaker with Polly

```csharp
// Install: Polly
using Polly;
using Polly.CircuitBreaker;

public class ResilientHttpClientFactory
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IAsyncPolicy<HttpResponseMessage> _circuitBreakerPolicy;
    private readonly IAsyncPolicy<HttpResponseMessage> _retryPolicy;
    private readonly ILogger _logger;
    
    public ResilientHttpClientFactory(IHttpClientFactory httpClientFactory, ILogger logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
        
        // Circuit breaker policy
        _circuitBreakerPolicy = Policy<HttpResponseMessage>
            .Handle<HttpRequestException>()
            .Or<TaskCanceledException>()
            .OrResult(msg => msg.StatusCode >= 500 || msg.StatusCode == 429)
            .AdvancedCircuitBreakerAsync(
                failureThreshold: 0.5,              // Break when 50% of requests fail
                samplingDuration: TimeSpan.FromSeconds(30),
                minimumThroughput: 8,               // Minimum requests in sampling duration
                durationOfBreak: TimeSpan.FromSeconds(60),
                onBreak: (result, timespan, context) =>
                {
                    _logger.LogWarning($"Circuit broken for {timespan} seconds");
                },
                onReset: (context) =>
                {
                    _logger.LogInformation("Circuit reset");
                },
                onHalfOpen: () =>
                {
                    _logger.LogInformation("Circuit half-open, allowing test requests");
                });
        
        // Retry policy with exponential backoff
        _retryPolicy = Policy<HttpResponseMessage>
            .Handle<HttpRequestException>()
            .OrResult(msg => msg.StatusCode >= 500 || msg.StatusCode == 429)
            .WaitAndRetryAsync(
                retryCount: 3,
                sleepDurationProvider: attempt => TimeSpan.FromSeconds(Math.Pow(2, attempt)),
                onRetry: (response, timespan, retryCount, context) =>
                {
                    _logger.LogWarning($"Retry {retryCount} after {timespan} due to {response?.Result?.StatusCode}");
                });
    }
    
    public async Task<HttpResponseMessage> SendRequestAsync(string clientName, HttpRequestMessage request)
    {
        var client = _httpClientFactory.CreateClient(clientName);
        
        // Wrap retry inside circuit breaker
        var combinedPolicy = Policy.WrapAsync(_retryPolicy, _circuitBreakerPolicy);
        
        try
        {
            return await combinedPolicy.ExecuteAsync(async () => await client.SendAsync(request));
        }
        catch (BrokenCircuitException ex)
        {
            _logger.LogError(ex, "Circuit breaker is open");
            throw new ServiceUnavailableException("Service temporarily unavailable", ex);
        }
    }
}

// Usage in service
public class ExternalApiService
{
    private readonly ResilientHttpClientFactory _clientFactory;
    
    public async Task<UserData> GetUserDataAsync(int userId)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, $"api/users/{userId}");
        var response = await _clientFactory.SendRequestAsync("ExternalApi", request);
        
        if (response.IsSuccessStatusCode)
        {
            var content = await response.Content.ReadAsStringAsync();
            return JsonSerializer.Deserialize<UserData>(content);
        }
        
        throw new Exception($"API returned {response.StatusCode}");
    }
}
```

19.2 Bulkhead Isolation

```csharp
public class BulkheadIsolatedService
{
    private readonly IAsyncPolicy _bulkheadPolicy;
    private readonly ILogger _logger;
    
    public BulkheadIsolatedService(ILogger<BulkheadIsolatedService> logger)
    {
        _logger = logger;
        
        // Limit concurrent executions
        _bulkheadPolicy = Policy
            .BulkheadAsync(
                maxParallelization: 5,          // Max concurrent executions
                maxQueuingActions: 10,          // Max queued requests
                onBulkheadRejected: context =>
                {
                    _logger.LogWarning("Bulkhead rejected, too many concurrent requests");
                    return Task.CompletedTask;
                });
    }
    
    public async Task<string> ProcessResourceIntensiveOperationAsync(string data)
    {
        return await _bulkheadPolicy.ExecuteAsync(async () =>
        {
            // Simulate resource-intensive operation
            await Task.Delay(1000);
            return $"Processed: {data}";
        });
    }
}
```

20. Distributed Caching

20.1 Multi-level Caching Strategy

```csharp
public class MultiLevelCacheService<T> where T : class
{
    private readonly IMemoryCache _memoryCache;
    private readonly IDistributedCache _distributedCache;
    private readonly ILogger _logger;
    private readonly TimeSpan _memoryCacheDuration = TimeSpan.FromMinutes(1);
    private readonly TimeSpan _distributedCacheDuration = TimeSpan.FromMinutes(5);
    
    public MultiLevelCacheService(IMemoryCache memoryCache, IDistributedCache distributedCache, ILogger logger)
    {
        _memoryCache = memoryCache;
        _distributedCache = distributedCache;
        _logger = logger;
    }
    
    public async Task<T> GetOrCreateAsync(string key, Func<Task<T>> factory)
    {
        // 1. Try memory cache
        if (_memoryCache.TryGetValue(key, out T memoryCacheValue))
        {
            _logger.LogInformation($"Memory cache hit for {key}");
            return memoryCacheValue;
        }
        
        // 2. Try distributed cache
        var distributedData = await _distributedCache.GetStringAsync(key);
        if (distributedData != null)
        {
            _logger.LogInformation($"Distributed cache hit for {key}");
            var value = JsonSerializer.Deserialize<T>(distributedData);
            
            // Populate memory cache
            _memoryCache.Set(key, value, _memoryCacheDuration);
            return value;
        }
        
        // 3. Execute factory and cache
        _logger.LogInformation($"Cache miss for {key}, executing factory");
        var result = await factory();
        
        // Cache in both levels
        await _distributedCache.SetStringAsync(
            key,
            JsonSerializer.Serialize(result),
            new DistributedCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = _distributedCacheDuration
            });
        
        _memoryCache.Set(key, result, _memoryCacheDuration);
        
        return result;
    }
    
    public async Task InvalidateAsync(string key)
    {
        _memoryCache.Remove(key);
        await _distributedCache.RemoveAsync(key);
        _logger.LogInformation($"Cache invalidated for {key}");
    }
}
```

CONCLUSION

This comprehensive guide covers all major Azure services and how they integrate with .NET Core applications:

Key Takeaways

1. Authentication: Use DefaultAzureCredential and Managed Identities for passwordless authentication across all Azure services
2. Compute: Choose between App Service (PaaS) for simplicity or Container Apps (serverless) for microservices architecture
3. Data: Use Azure SQL for relational data, Cosmos DB for global distribution, and Blob Storage for unstructured data
4. Messaging: Service Bus for enterprise messaging, Event Hubs for high-throughput streaming, Event Grid for event routing
5. Caching: Redis Cache for distributed caching with patterns like cache-aside and write-through
6. Security: Key Vault for secrets management, RBAC for access control, VNet for network isolation
7. Observability: Application Insights for APM, Log Analytics for centralized logging, OpenTelemetry for distributed tracing
8. Resiliency: Implement retry policies, circuit breakers, and bulkhead isolation using Polly
9. CI/CD: Use Bicep for IaC, GitHub Actions or Azure DevOps for automated pipelines
10. Best Practices:
    · Always use Managed Identities over connection strings
    · Implement distributed tracing with OpenTelemetry
    · Use the Outbox Pattern for reliable event publishing
    · Configure health checks for container orchestrators
    · Use feature flags for gradual rollouts
    · Implement structured logging
    · Use environment variables for configuration
    · Enable auto-scaling based on metrics
    · Implement retry logic with exponential backoff
    · Use dead-letter queues for failed messages

This architecture provides a scalable, resilient, and observable .NET application on Azure with proper security, monitoring, and deployment practices.

<!-- examples:start -->
## More examples & practice

This guide lists Entra ID flows and managed identity in tables, then shows many service samples. These examples add what the tables only name: the daemon and device-code flows, checking scopes versus app roles in an API, FIFO ordering with Service Bus sessions, identity and Key Vault access in Bicep, and slot-sticky settings.

### Example 1 — Client credentials (daemon) and device code with MSAL
The flow table mentions `ConfidentialClientApplication` and `AcquireTokenWithDeviceCode` but shows no code. A nightly job has no user, so it uses client credentials. A CLI tool on a server without a browser uses device code.
```csharp
// dotnet add package Microsoft.Identity.Client
using Microsoft.Identity.Client;
using System.Security.Cryptography.X509Certificates;

// 1. Daemon / background job: no user, app permissions (roles)
var cert = new X509Certificate2("daemon.pfx", Environment.GetEnvironmentVariable("PFX_PASSWORD"));

IConfidentialClientApplication daemon = ConfidentialClientApplicationBuilder
    .Create("11111111-aaaa-bbbb-cccc-222222222222")           // client id
    .WithAuthority(AzureCloudInstance.AzurePublic, "<tenant-id>")
    .WithCertificate(cert)                                     // better than a client secret
    .Build();

// ".default" means: all application permissions granted to this app for that API
var result = await daemon
    .AcquireTokenForClient(new[] { "api://orders-api/.default" })
    .ExecuteAsync();

using var http = new HttpClient();
http.DefaultRequestHeaders.Authorization = new("Bearer", result.AccessToken);
Console.WriteLine(await http.GetStringAsync("https://orders.contoso.com/api/orders"));

// 2. CLI on a headless machine: the user signs in on another device
IPublicClientApplication cli = PublicClientApplicationBuilder
    .Create("33333333-aaaa-bbbb-cccc-444444444444")
    .WithAuthority(AzureCloudInstance.AzurePublic, "<tenant-id>")
    .Build();

var userResult = await cli
    .AcquireTokenWithDeviceCode(new[] { "api://orders-api/Orders.Read" }, code =>
    {
        Console.WriteLine(code.Message);   // tells the user where to go and what code to type
        return Task.CompletedTask;
    })
    .ExecuteAsync();
```
```text
To sign in, use a web browser to open the page https://microsoft.com/devicelogin
and enter the code H7KQ2XJ9F to authenticate.
```
`AcquireTokenForClient` caches tokens inside the MSAL application object, so keep **one** instance for the life of the process and call it each time. It returns the cached token until it is close to expiry.

**Why it matters:** the daemon token has a `roles` claim (application permission) and no user. The device-code token has an `scp` claim (delegated permission) and a user. Example 2 shows how an API tells them apart.

### Example 2 — Delegated scopes versus application roles in the API
**Problem:** the Orders API is called both by users (through a web app) and by a nightly job. Users should get the `Orders.Read` scope; the job gets the `Orders.Read.All` app role. One policy should accept either.
```csharp
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddMicrosoftIdentityWebApi(builder.Configuration.GetSection("AzureAd"));

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("OrdersRead", policy => policy.RequireAssertion(ctx =>
    {
        // Delegated: a user is present and the "scp" claim holds space-separated scopes
        var scopes = ctx.User.FindFirst("scp")?.Value?.Split(' ') ?? [];
        var delegated = scopes.Contains("Orders.Read");

        // Application: no user; permissions arrive as app roles in the "roles" claim
        var application = ctx.User.IsInRole("Orders.Read.All");

        return delegated || application;
    }));
});

var app = builder.Build();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/orders", () => new[] { new { Id = 1, Total = 59.90m } })
   .RequireAuthorization("OrdersRead");

app.Run();
```
| Caller | Token claims | Result |
| --- | --- | --- |
| User via web app | `scp: Orders.Read` | 200 OK |
| Nightly job | `roles: Orders.Read.All` | 200 OK |
| User with another scope | `scp: Profile.Read` | 403 Forbidden |
| No token | none | 401 Unauthorized |

**Why it matters:** 401 means "who are you?" and 403 means "I know you, but you may not". Checking only that a token is valid, without scope or role, lets any app in your tenant call the API.

> [!IMPORTANT]
> App roles are defined in the API's app registration manifest, and an admin must grant consent for the daemon's application permission. Without consent the daemon's token simply has no `roles` claim.

### Example 3 — Ordered processing with Service Bus sessions
**Problem:** a customer's "OrderPlaced", "OrderPaid", "OrderShipped" messages are processed in parallel by several consumers, so "Shipped" is sometimes handled before "Paid". Sessions give FIFO order per session id, while different customers still run in parallel.
```bash
# The queue must be created with sessions enabled; this cannot be turned on later
az servicebus queue create -g rg-demo --namespace-name mynamespace \
  --name orders-queue --enable-session true
```
```csharp
await using var client = new ServiceBusClient("mynamespace.servicebus.windows.net", new DefaultAzureCredential());

// Producer: SessionId is the ordering key (here, the customer)
var sender = client.CreateSender("orders-queue");
foreach (var step in new[] { "OrderPlaced", "OrderPaid", "OrderShipped" })
{
    await sender.SendMessageAsync(new ServiceBusMessage(step) { SessionId = "customer-42" });
}

// Consumer: each session is handled by one consumer at a time, in order
var processor = client.CreateSessionProcessor("orders-queue", new ServiceBusSessionProcessorOptions
{
    MaxConcurrentSessions = 8,          // 8 different customers in parallel
    MaxConcurrentCallsPerSession = 1    // one message at a time inside a customer
});

processor.ProcessMessageAsync += async args =>
{
    Console.WriteLine($"{args.SessionId}: {args.Message.Body}");
    await args.CompleteMessageAsync(args.Message);
};
processor.ProcessErrorAsync += args =>
{
    Console.WriteLine(args.Exception.Message);
    return Task.CompletedTask;
};

await processor.StartProcessingAsync();
```
```text
customer-42: OrderPlaced
customer-42: OrderPaid
customer-42: OrderShipped
```
**Why it matters:** ordering is guaranteed only within a session. Every message sent to a session-enabled queue must have a `SessionId`, or the send is rejected.

### Example 4 — Managed identity, Key Vault access and Key Vault references in Bicep
The note shows `az role assignment create` and C# code, but a repeatable setup belongs in Infrastructure as Code. This Bicep gives the web app an identity, lets it read secrets, and makes a setting read a Key Vault secret without any code.
```bicep
param location string = resourceGroup().location
param appName string
param planId string
param keyVaultName string

// The vault must have enableRbacAuthorization: true
resource kv 'Microsoft.KeyVault/vaults@2023-07-01' existing = {
  name: keyVaultName
}

resource web 'Microsoft.Web/sites@2023-01-01' = {
  name: appName
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: planId
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'DOTNETCORE|8.0'
      minTlsVersion: '1.2'
      appSettings: [
        {
          // App Service resolves this at runtime using the app's identity
          name: 'ConnectionStrings__Default'
          value: '@Microsoft.KeyVault(VaultName=${keyVaultName};SecretName=SqlConn)'
        }
      ]
    }
  }
}

// Built-in role "Key Vault Secrets User"
var kvSecretsUser = '4633458b-17de-408a-b874-0445c86b69e6'

resource kvAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(kv.id, web.id, kvSecretsUser)
  scope: kv
  properties: {
    principalId: web.identity.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', kvSecretsUser)
  }
}
```
```bash
az deployment group create -g rg-demo --template-file web.bicep \
  --parameters appName=my-dotnet-app-123 planId=<plan-resource-id> keyVaultName=kv-demo
```
In the app, nothing changes:
```csharp
var conn = builder.Configuration.GetConnectionString("Default");   // the real secret value
```
**Why it matters:** the secret is in Key Vault only, access is a named role on one vault, and the whole setup can be recreated for another environment by changing the parameters.

### Example 5 — Slot-sticky settings and a swap with preview
The note says settings with "slot" in the name are sticky. That is not how it works: stickiness is a flag you set on the setting. Without it, a setting travels with the code during a swap and staging can end up pointing at the production payment gateway.
```bash
# Production values, marked sticky so they stay on the production slot
az webapp config appsettings set -g rg-demo -n myapp \
  --slot-settings "Payment__Mode=Live" "ASPNETCORE_ENVIRONMENT=Production"

# Staging values, sticky to the staging slot
az webapp config appsettings set -g rg-demo -n myapp --slot staging \
  --slot-settings "Payment__Mode=Sandbox" "ASPNETCORE_ENVIRONMENT=Staging"

# Phase 1: apply production's sticky settings to staging and let it warm up
az webapp deployment slot swap -g rg-demo -n myapp \
  --slot staging --target-slot production --action preview

# ... run smoke tests against the staging URL, which now uses production settings ...

# Phase 2: complete the swap (or use --action reset to cancel)
az webapp deployment slot swap -g rg-demo -n myapp \
  --slot staging --target-slot production --action swap
```
```csharp
// The same code reads the right value in each slot, with no WEBSITE_SLOT_NAME branching
var mode = builder.Configuration["Payment:Mode"];
app.MapGet("/payment-mode", () => mode);
```
| After the swap | Code version | Payment__Mode |
| --- | --- | --- |
| production slot | new build | Live |
| staging slot | previous build | Sandbox |

**Why it matters:** the code moves between slots, but sticky settings do not, so the new build immediately runs with production values. The preview phase lets you test it with those real settings before any user sees it.

### Practice
1. Which flow does an Azure Function with a timer trigger use to call a protected API as itself, and what does the token contain instead of `scp`?
   **Answer:** client credentials (or, better, managed identity with `DefaultAzureCredential`). The token carries a `roles` claim (application permissions) and no user.
2. Why is `MaxConcurrentCallsPerSession = 1` needed for strict ordering in Example 3?
   **Answer:** with more than one concurrent call per session, two messages of the same customer could be handled at the same time, so order is no longer guaranteed.
3. Give the CLI command that marks `Payment__Mode=Live` as sticky to the production slot.
   **Answer:** `az webapp config appsettings set -g rg-demo -n myapp --slot-settings "Payment__Mode=Live"`
<!-- examples:end -->
