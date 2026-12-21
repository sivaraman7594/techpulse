<!-- part: Azure Fundamentals & Service Overviews -->
# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)
> From your notes · Claude · updated 27 Jul 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A reference of all core Azure topics with configuration and .NET integration. Start from the basics (region, subscription, resource group, tenant, ARM) and the IaaS, PaaS, SaaS split, which decides how much you operate yourself.

```mermaid
flowchart LR
    A["Azure Guide"] --> B["Fundamentals"]
    A --> C["Compute"]
    A --> D["Storage and Data"]
    A --> E["Identity and Security"]
    A --> F["Networking"]
    A --> G["DevOps and Monitoring"]
    C --> C1["VMs / App Service / Functions / AKS"]
    D --> D1["Blob / SQL / Cosmos DB"]
```

### Key points
- **Region** - physical location of data centers; choose near users and data.
- **Subscription** - billing boundary that contains resource groups.
- **Tenant (Entra ID)** - identity boundary for users and apps.
- **ARM** - management layer behind every create, update and delete.
- **IaaS** - you manage OS, runtime and app; highest control.
- **PaaS** - you manage only the app; Azure runs OS and scaling.
- **SaaS** - you just use the product, such as Microsoft 365.
- **Default for .NET** - PaaS (App Service) unless you need OS-level control.

### Quick example
```bash
az group create --name MyResourceGroup --location centralindia
az appservice plan create -g MyResourceGroup -n MyPlan --sku B1
az webapp create -g MyResourceGroup -p MyPlan -n my-unique-app-123 --runtime "dotnet:8"
# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)
```

> [!TIP]
> Web app names are globally unique (they become a DNS name), so a "name already in use" error is expected, not a bug.
<!-- visual:end -->

## Complete Azure Guide — All Topics, Configuration & .NET Integration

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

## 1.1 What is Azure?
Microsoft's cloud platform offering Compute, Storage, Networking, Databases, AI, DevOps, and Security services on a pay-as-you-go model.

## 1.2 Core Concepts

| Concept | Meaning |
|---|---|
| Region | A physical location where Azure data centers exist (e.g., Central India, East US) |
| Resource | A single manageable item (VM, database, storage account) |
| Resource Group | A logical container that holds related resources, managed/deleted together |
| Subscription | Billing boundary, contains resource groups |
| Azure Tenant / Entra ID (Azure AD) | Identity boundary — controls user/app authentication |
| ARM (Azure Resource Manager) | The management layer for creating/updating/deleting all Azure resources |

```bash
# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)
az group create --name MyResourceGroup --location centralindia
```

## 1.3 IaaS vs PaaS vs SaaS

| Aspect | IaaS | PaaS | SaaS |
|---|---|---|---|
| You manage | OS, runtime, app | Just the app/code | Nothing (use directly) |
| Azure manages | Hardware, virtualization | OS, runtime, scaling | Everything |
| Example | Virtual Machines | App Service, Azure Functions | Microsoft 365, Dynamics 365 |
| Control | Highest | Medium | Lowest |

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

## 2.1 Azure App Service (most common for .NET web apps/APIs)

Fully managed PaaS for hosting web apps, APIs, and mobile backends — no server management needed.

```bash
# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)
az appservice plan create --name MyPlan --resource-group MyResourceGroup --sku B1 --is-linux
az webapp create --name MyDotNetApp --resource-group MyResourceGroup --plan MyPlan --runtime "DOTNETCORE:8.0"

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)
az webapp deploy --resource-group MyResourceGroup --name MyDotNetApp --src-path ./publish.zip --type zip
```

**Deploying from Visual Studio / CLI (dotnet publish + zip deploy):**
```bash
dotnet publish -c Release -o ./publish
cd publish
zip -r ../publish.zip .
az webapp deploy --resource-group MyResourceGroup --name MyDotNetApp --src-path ../publish.zip --type zip
```

### App Service Plan Tiers

| Tier | Use Case |
|---|---|
| Free/Shared | Testing only, no custom domain/SSL |
| Basic (B1-B3) | Dev/test, manual scaling |
| Standard (S1-S3) | Production, auto-scaling, staging slots |
| Premium (P1V2/V3) | High performance, more scaling, VNet integration |
| Isolated | Dedicated environment (App Service Environment), max security |

## 2.2 Azure Functions (Serverless / Event-driven)

```csharp
// HTTP Trigger Function (.NET Isolated worker model)
public class OrderFunction
{
    [Function("CreateOrder")]
    public HttpResponseData Run(
        [HttpTrigger(AuthorizationLevel.Function, "post", Route = "orders")] HttpRequestData req)
    {
        var response = req.CreateResponse(HttpStatusCode.OK);
        response.WriteString("Order created");
        return response;
    }
}
```

```bash
az functionapp create --name MyFunctionApp --resource-group MyResourceGroup \
  --consumption-plan-location centralindia --runtime dotnet-isolated --storage-account mystorageacct
```

### Hosting Plans for Functions

| Plan | Scaling | Cost model |
|---|---|---|
| Consumption | Auto, scales to zero | Pay per execution |
| Premium | Auto, pre-warmed instances (no cold start) | Pay for allocated + extra |
| Dedicated (App Service Plan) | Manual/auto | Pay for fixed VM |

## 2.3 Azure Virtual Machines (IaaS)

```bash
az vm create --resource-group MyResourceGroup --name MyVM \
  --image Ubuntu2204 --size Standard_B2s --admin-username azureuser --generate-ssh-keys
```

## 2.4 Azure Kubernetes Service (AKS)

Managed Kubernetes for containerized .NET microservices.

```bash
az aks create --resource-group MyResourceGroup --name MyAKSCluster --node-count 2 --generate-ssh-keys
az aks get-credentials --resource-group MyResourceGroup --name MyAKSCluster
kubectl apply -f deployment.yaml
```

## 2.5 Azure Container Apps

Serverless containers — simpler than AKS, good middle ground for microservices without full Kubernetes complexity.

```bash
az containerapp create --name my-container-app --resource-group MyResourceGroup \
  --image myregistry.azurecr.io/myapp:latest --target-port 80 --ingress external
```

### Compute Options Comparison

| Service | Management overhead | Best for |
|---|---|---|
| App Service | Very low | Standard web apps/APIs |
| Azure Functions | Very low | Event-driven, short-lived tasks |
| Container Apps | Low | Microservices, containers, without full K8s complexity |
| AKS | High | Complex microservices needing full Kubernetes control |
| Virtual Machines | Highest | Legacy apps, full OS control needed |

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

## 3.1 Azure Blob Storage (unstructured data — files, images, backups)

```csharp
// Using Azure.Storage.Blobs NuGet package
using Azure.Storage.Blobs;

var connectionString = builder.Configuration["AzureStorage:ConnectionString"];
var blobServiceClient = new BlobServiceClient(connectionString);
var containerClient = blobServiceClient.GetBlobContainerClient("uploads");
await containerClient.CreateIfNotExistsAsync();

var blobClient = containerClient.GetBlobClient("myfile.pdf");
await blobClient.UploadAsync(fileStream, overwrite: true);

string url = blobClient.Uri.ToString();
```

```json
// appsettings.json
{
  "AzureStorage": {
    "ConnectionString": "DefaultEndpointsProtocol=https;AccountName=mystorage;AccountKey=xxxx;EndpointSuffix=core.windows.net"
  }
}
```

### Blob Storage Access Tiers

| Tier | Use Case | Cost |
|---|---|---|
| Hot | Frequently accessed data | Higher storage cost, lower access cost |
| Cool | Infrequently accessed (30+ days) | Lower storage cost, higher access cost |
| Archive | Rarely accessed, long retention | Lowest storage cost, retrieval takes hours |

## 3.2 Azure Table Storage vs Queue Storage vs File Storage

| Service | Purpose |
|---|---|
| Blob Storage | Unstructured files (images, videos, documents) |
| Table Storage | NoSQL key-value store for structured, non-relational data |
| Queue Storage | Simple messaging queue for async communication between components |
| File Storage | Fully managed file shares accessible via SMB protocol |

```csharp
// Queue Storage example
using Azure.Storage.Queues;

var queueClient = new QueueClient(connectionString, "order-queue");
await queueClient.CreateIfNotExistsAsync();
await queueClient.SendMessageAsync("New order created: #1234");
```

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

## 4.1 Azure SQL Database

```bash
az sql server create --name myserverxyz --resource-group MyResourceGroup \
  --location centralindia --admin-user sqladmin --admin-password "P@ssword123!"

az sql db create --resource-group MyResourceGroup --server myserverxyz \
  --name MyAppDb --service-objective S0
```

**.NET Connection (EF Core):**
```csharp
// Program.cs
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("AzureSqlConnection")));
```

```json
// appsettings.json
{
  "ConnectionStrings": {
    "AzureSqlConnection": "Server=tcp:myserverxyz.database.windows.net,1433;Database=MyAppDb;User ID=sqladmin;Password=P@ssword123!;Encrypt=True;TrustServerCertificate=False;"
  }
}
```

### DTU vs vCore Purchasing Model

| Model | Description |
|---|---|
| DTU-based | Bundled measure of compute+storage+IO, simpler tiers (Basic/Standard/Premium) |
| vCore-based | Independently choose compute and storage, better for predictable workloads, supports Reserved Capacity discounts |

## 4.2 Azure Cosmos DB (NoSQL, globally distributed)

```csharp
using Microsoft.Azure.Cosmos;

var cosmosClient = new CosmosClient(builder.Configuration["CosmosDb:ConnectionString"]);
var container = cosmosClient.GetContainer("MyDatabase", "Orders");

var order = new Order { Id = "1", CustomerName = "Raj", Total = 500 };
await container.CreateItemAsync(order, new PartitionKey(order.Id));

var query = container.GetItemQueryIterator<Order>("SELECT * FROM c WHERE c.Total > 100");
while (query.HasMoreResults)
{
    var response = await query.ReadNextAsync();
    foreach (var item in response) Console.WriteLine(item.CustomerName);
}
```

### Cosmos DB Consistency Levels

| Level | Guarantee |
|---|---|
| Strong | Reads always return latest committed write |
| Bounded Staleness | Reads lag by a defined time/version window |
| Session (default) | Consistent within a single client session |
| Consistent Prefix | Reads never see out-of-order writes |
| Eventual | No ordering guarantee, fastest, cheapest |

## 4.3 Azure SQL vs Cosmos DB vs Azure Database for PostgreSQL/MySQL

| Aspect | Azure SQL | Cosmos DB | PostgreSQL/MySQL (managed) |
|---|---|---|---|
| Data model | Relational | NoSQL (document, key-value, graph) | Relational |
| Scaling | Vertical (mostly) | Horizontal (global distribution) | Vertical mostly |
| Best for | Structured transactional apps | High-scale, globally distributed apps | Open-source app compatibility |

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

## 5.1 Microsoft Entra ID (formerly Azure AD)

Identity provider for authentication/authorization across Azure and apps.

```csharp
// Program.cs - Azure AD authentication in ASP.NET Core
builder.Services.AddAuthentication(OpenIdConnectDefaults.AuthenticationScheme)
    .AddMicrosoftIdentityWebApp(builder.Configuration.GetSection("AzureAd"));
```

```json
// appsettings.json
{
  "AzureAd": {
    "Instance": "https://login.microsoftonline.com/",
    "Domain": "mycompany.onmicrosoft.com",
    "TenantId": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
    "ClientId": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
    "ClientSecret": "your-client-secret"
  }
}
```

## 5.2 Managed Identity (avoid storing credentials/secrets in code)

```csharp
// System-assigned Managed Identity - no secrets needed at all
var credential = new DefaultAzureCredential();
var secretClient = new SecretClient(new Uri("https://mykeyvault.vault.azure.net/"), credential);
KeyVaultSecret secret = await secretClient.GetSecretAsync("DbPassword");
```

| Type | Description |
|---|---|
| System-assigned | Tied to a single resource's lifecycle, deleted when resource is deleted |
| User-assigned | Standalone identity, can be shared across multiple resources |

## 5.3 Azure Key Vault (secrets, keys, certificates)

```bash
az keyvault create --name MyKeyVault --resource-group MyResourceGroup --location centralindia
az keyvault secret set --vault-name MyKeyVault --name "DbPassword" --value "P@ssword123!"
```

```csharp
// Program.cs - load Key Vault secrets into configuration directly
builder.Configuration.AddAzureKeyVault(
    new Uri("https://mykeyvault.vault.azure.net/"),
    new DefaultAzureCredential());
```

## 5.4 Role-Based Access Control (RBAC)

```bash
az role assignment create --assignee "user@company.com" \
  --role "Contributor" --scope /subscriptions/xxxx/resourceGroups/MyResourceGroup
```

| Role | Access Level |
|---|---|
| Owner | Full access + can grant access to others |
| Contributor | Full access, but cannot grant access to others |
| Reader | View-only access |
| Custom Roles | Defined granular permissions |

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

## 6.1 Virtual Network (VNet)
Isolated private network within Azure, controls inbound/outbound traffic via subnets and Network Security Groups (NSGs).

```bash
az network vnet create --resource-group MyResourceGroup --name MyVNet \
  --address-prefix 10.0.0.0/16 --subnet-name MySubnet --subnet-prefix 10.0.0.0/24
```

## 6.2 Application Gateway vs Load Balancer vs Front Door

| Service | Layer | Purpose |
|---|---|---|
| Load Balancer | Layer 4 (TCP/UDP) | Distributes traffic across VMs within a region |
| Application Gateway | Layer 7 (HTTP/HTTPS) | Web traffic load balancing, SSL termination, WAF (firewall) |
| Front Door | Layer 7, Global | Global load balancing, CDN-like routing, closest-region routing |

## 6.3 Private Endpoint vs Service Endpoint

| Aspect | Private Endpoint | Service Endpoint |
|---|---|---|
| IP | Gets a private IP inside your VNet | Uses service's public IP, but routes via Azure backbone |
| Security | Most secure — fully isolates traffic | Restricts access but still uses public endpoint infrastructure |

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

## 7.1 Azure Service Bus (enterprise messaging, queues + topics)

```csharp
using Azure.Messaging.ServiceBus;

var client = new ServiceBusClient(connectionString);
var sender = client.CreateSender("orders-queue");
await sender.SendMessageAsync(new ServiceBusMessage("New Order #123"));

// Receiving
var processor = client.CreateProcessor("orders-queue");
processor.ProcessMessageAsync += async args =>
{
    Console.WriteLine(args.Message.Body.ToString());
    await args.CompleteMessageAsync(args.Message);
};
await processor.StartProcessingAsync();
```

## 7.2 Azure Event Grid vs Event Hub vs Service Bus

| Aspect | Event Grid | Event Hub | Service Bus |
|---|---|---|---|
| Model | Event-driven (reactive), pub/sub | Big-data event streaming | Enterprise messaging (queues/topics) |
| Use case | React to resource changes (e.g., blob created) | Telemetry, IoT, high-throughput logs | Ordered, reliable business messages (orders, transactions) |
| Throughput | Low latency, low volume per event | Extremely high volume | Moderate, but guarantees ordering/transactions |
| Message retention | Not retained (fire-and-forget) | Retained for a configurable window (replayable) | Retained until processed (queue semantics) |

```csharp
// Event Grid - handling a Blob Created event
[Function("BlobCreatedHandler")]
public void Run([EventGridTrigger] EventGridEvent eventGridEvent)
{
    Console.WriteLine($"Event: {eventGridEvent.EventType}, Subject: {eventGridEvent.Subject}");
}
```

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

## 8.1 App Service Configuration (Application Settings & Connection Strings)

```bash
az webapp config appsettings set --resource-group MyResourceGroup --name MyDotNetApp \
  --settings ApiKey="abc123" Environment="Production"

az webapp config connection-string set --resource-group MyResourceGroup --name MyDotNetApp \
  --connection-string-type SQLAzure --settings DefaultConnection="Server=tcp:...;"
```

These override values in `appsettings.json` automatically at runtime — no code change needed, and they map to `IConfiguration` in .NET (using `:` or `__` as the hierarchy separator, e.g. `Logging__LogLevel__Default`).

## 8.2 Azure App Configuration (centralized config + feature flags)

```csharp
builder.Configuration.AddAzureAppConfiguration(options =>
{
    options.Connect(builder.Configuration["AppConfig:ConnectionString"])
           .UseFeatureFlags();
});

builder.Services.AddFeatureManagement();
```

```csharp
// Using a feature flag in code
if (await featureManager.IsEnabledAsync("NewCheckoutFlow"))
{
    // show new checkout UI
}
```

## 8.3 Deployment Slots (Staging vs Production)

```bash
az webapp deployment slot create --name MyDotNetApp --resource-group MyResourceGroup --slot staging

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)
az webapp deployment slot swap --name MyDotNetApp --resource-group MyResourceGroup --slot staging --target-slot production
```

Deployment slots let you test in a production-like environment, then swap with zero downtime — great for blue-green deployments.

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

## 9.1 Application Insights

```csharp
// Program.cs
builder.Services.AddApplicationInsightsTelemetry(builder.Configuration["ApplicationInsights:ConnectionString"]);
```

```json
{
  "ApplicationInsights": {
    "ConnectionString": "InstrumentationKey=xxxx-xxxx;IngestionEndpoint=https://centralindia-1.in.applicationinsights.azure.com/"
  }
}
```

```csharp
// Custom tracking
private readonly TelemetryClient _telemetryClient;

_telemetryClient.TrackEvent("OrderPlaced", new Dictionary<string, string> { { "OrderId", "1234" } });
_telemetryClient.TrackException(ex);
```

## 9.2 Azure Monitor + Log Analytics

Central platform collecting metrics/logs from all Azure resources; queried using **KQL (Kusto Query Language)**.

```kql
requests
| where success == false
| summarize FailureCount = count() by bin(timestamp, 1h)
| order by timestamp desc
```

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

## 10.1 Azure DevOps Pipeline (YAML) for a .NET App

```yaml
trigger:
  - main

pool:
  vmImage: 'ubuntu-latest'

steps:
  - task: UseDotNet@2
    inputs:
      version: '8.0.x'

  - script: dotnet restore
  - script: dotnet build --configuration Release
  - script: dotnet publish -c Release -o $(Build.ArtifactStagingDirectory)

  - task: AzureWebApp@1
    inputs:
      azureSubscription: 'MyServiceConnection'
      appName: 'MyDotNetApp'
      package: '$(Build.ArtifactStagingDirectory)/**/*.zip'
```

## 10.2 GitHub Actions Workflow

```yaml
name: Deploy to Azure

on:
  push:
    branches: [main]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Setup .NET
        uses: actions/setup-dotnet@v4
        with:
          dotnet-version: '8.0.x'
      - run: dotnet publish -c Release -o ./publish
      - name: Deploy to Azure Web App
        uses: azure/webapps-deploy@v3
        with:
          app-name: 'MyDotNetApp'
          publish-profile: ${{ secrets.AZURE_WEBAPP_PUBLISH_PROFILE }}
          package: './publish'
```

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

## 11.1 ARM Templates (JSON)

```json
{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#",
  "resources": [
    {
      "type": "Microsoft.Web/sites",
      "apiVersion": "2022-03-01",
      "name": "MyDotNetApp",
      "location": "centralindia",
      "properties": {
        "serverFarmId": "[resourceId('Microsoft.Web/serverfarms', 'MyPlan')]"
      }
    }
  ]
}
```

## 11.2 Bicep (simplified, modern alternative to ARM)

```bicep
resource appPlan 'Microsoft.Web/serverfarms@2022-03-01' = {
  name: 'MyPlan'
  location: 'centralindia'
  sku: { name: 'B1' }
}

resource webApp 'Microsoft.Web/sites@2022-03-01' = {
  name: 'MyDotNetApp'
  location: 'centralindia'
  properties: {
    serverFarmId: appPlan.id
  }
}
```

```bash
az deployment group create --resource-group MyResourceGroup --template-file main.bicep
```

### ARM vs Bicep vs Terraform

| Aspect | ARM (JSON) | Bicep | Terraform |
|---|---|---|---|
| Syntax | Verbose JSON | Clean, concise DSL | HCL, cloud-agnostic |
| Azure-only | Yes | Yes | No (multi-cloud) |
| Readability | Low | High | High |

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

```csharp
builder.Services.AddStackExchangeRedisCache(options =>
{
    options.Configuration = builder.Configuration["Redis:ConnectionString"];
});

// Usage
await _cache.SetStringAsync("key1", "value1", new DistributedCacheEntryOptions
{
    AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10)
});
var value = await _cache.GetStringAsync("key1");
```

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

## 13.1 Vertical vs Horizontal Scaling

| Aspect | Vertical (Scale Up) | Horizontal (Scale Out) |
|---|---|---|
| Method | Increase VM/instance size (more CPU/RAM) | Add more instances |
| Limit | Hardware ceiling | Virtually unlimited |
| Downtime | Sometimes required | None (rolling addition) |

```bash
# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)
az appservice plan update --name MyPlan --resource-group MyResourceGroup --number-of-workers 3

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)
az monitor autoscale create --resource-group MyResourceGroup --resource MyPlan \
  --resource-type Microsoft.Web/serverfarms --name autoscale-setting --min-count 1 --max-count 5 --count 1
```

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

| Type | Description |
|---|---|
| LRS (Locally Redundant Storage) | 3 copies within a single data center |
| ZRS (Zone-Redundant Storage) | Copies across availability zones in same region |
| GRS (Geo-Redundant Storage) | Copies in a secondary, distant region |
| RA-GRS | GRS + read access to the secondary region |

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

**Program.cs — putting several pieces together:**
```csharp
var builder = WebApplication.CreateBuilder(args);

// Azure Key Vault for secrets
builder.Configuration.AddAzureKeyVault(
    new Uri(builder.Configuration["KeyVaultUrl"]!),
    new DefaultAzureCredential());

// Azure SQL via EF Core
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("AzureSqlConnection")));

// Application Insights
builder.Services.AddApplicationInsightsTelemetry();

// Azure AD Authentication
builder.Services.AddAuthentication(OpenIdConnectDefaults.AuthenticationScheme)
    .AddMicrosoftIdentityWebApp(builder.Configuration.GetSection("AzureAd"));

// Redis Cache
builder.Services.AddStackExchangeRedisCache(options =>
    options.Configuration = builder.Configuration["Redis:ConnectionString"]);

var app = builder.Build();
app.MapControllers();
app.Run();
```

---

# Azure Full Details — Compute, Storage, Databases, Identity, Networking & IaC (Claude)

| Term A | Term B | Key Difference |
|---|---|---|
| App Service | Azure Functions | App Service = always-on web app; Functions = event-driven, can scale to zero |
| Blob Storage | File Storage | Blob = REST-based unstructured storage; File = SMB-mounted file shares |
| Azure SQL | Cosmos DB | Relational vs NoSQL/globally distributed |
| Service Bus | Event Grid | Reliable ordered messaging vs lightweight reactive events |
| ARM Template | Bicep | JSON verbose vs concise DSL (compiles to ARM) |
| Managed Identity | Service Principal | Managed Identity = no credentials to manage, auto-rotated; Service Principal = app identity needing secret/cert management |
| Resource Group | Subscription | RG = logical container of resources; Subscription = billing + access boundary containing RGs |
| Vertical Scaling | Horizontal Scaling | Bigger machine vs more machines |

---

## Final Interview / Practical Tips

1. Be ready to explain **why you'd choose App Service vs Azure Functions vs AKS** for a given scenario.
2. Know how **Managed Identity removes the need for secrets** in code — a big selling point interviewers look for.
3. Practice describing a **CI/CD pipeline** end-to-end: code push → build → test → deploy to staging slot → swap to production.
4. Understand how **appsettings.json + App Service Application Settings** work together (App Service settings override JSON at runtime).
5. Be comfortable explaining **Key Vault + DefaultAzureCredential** — this is the modern, secretless way of connecting .NET apps to Azure resources.

<!-- examples:start -->
## More examples & practice

This note lists most Azure services with short snippets. These examples complete the pieces that are only sketched: a full Bicep deployment with a slot, a secure deploy-and-swap pipeline, Cosmos DB costs, storage lifecycle rules, autoscale rules and a file upload endpoint.

### Example 1 — A complete Bicep file: Linux plan, web app, identity and staging slot
The note's Bicep creates a plan and an app, but a real .NET 8 app needs a Linux runtime, HTTPS-only, a managed identity and a Standard plan (slots are not available on Basic).
```bicep
param location string = resourceGroup().location
param appName string = 'my-unique-app-123'

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: 'plan-${appName}'
  location: location
  kind: 'linux'
  sku: { name: 'S1', tier: 'Standard' }
  properties: { reserved: true }          // reserved = Linux
}

resource app 'Microsoft.Web/sites@2023-12-01' = {
  name: appName
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'DOTNETCORE|8.0'
      healthCheckPath: '/health'
      appSettings: [
        { name: 'ASPNETCORE_ENVIRONMENT', value: 'Production' }
      ]
    }
  }
}

resource staging 'Microsoft.Web/sites/slots@2023-12-01' = {
  parent: app
  name: 'staging'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: { serverFarmId: plan.id, httpsOnly: true }
}

output appUrl string = 'https://${app.properties.defaultHostName}'
```
```bash
az deployment group what-if -g MyResourceGroup --template-file main.bicep
az deployment group create  -g MyResourceGroup --template-file main.bicep
```
```text
"appUrl": { "type": "String", "value": "https://my-unique-app-123.azurewebsites.net" }
```
**Why it matters:** The same file recreates the whole environment. `what-if` shows what would change before you deploy.

### Example 2 — GitHub Actions deploying to a staging slot with OIDC, then swapping
The note's workflow uses a publish profile secret. This version logs in with OIDC (no stored secret), deploys to staging, smoke-tests it and swaps.
```yaml
name: Deploy to Azure
on:
  push:
    branches: [main]

permissions:
  id-token: write      # needed for OIDC login
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with:
          dotnet-version: '8.0.x'
      - run: dotnet publish -c Release -o ./publish

      - uses: azure/login@v2
        with:
          client-id: ${{ secrets.AZURE_CLIENT_ID }}
          tenant-id: ${{ secrets.AZURE_TENANT_ID }}
          subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}

      - uses: azure/webapps-deploy@v3
        with:
          app-name: my-unique-app-123
          slot-name: staging
          package: ./publish

      - name: Smoke test staging
        run: curl --fail --retry 5 --retry-delay 5 https://my-unique-app-123-staging.azurewebsites.net/health

      - name: Swap staging into production
        run: |
          az webapp deployment slot swap -g MyResourceGroup -n my-unique-app-123 \
            --slot staging --target-slot production
```
```text
Run curl ... -> HTTP 200 Healthy
Swap completed: staging -> production
```
> [!TIP]
> The AZURE_* values are not secrets in the password sense (they are IDs), but keep them in repository secrets or variables. The login works because a federated credential on the app registration trusts this repository and branch.

**Why it matters:** If the smoke test fails, the job stops before the swap and production is untouched.

### Example 3 — Cosmos DB: point read versus query, and the request charge
The note's Cosmos sample uses a query. Reading by id and partition key is far cheaper, and the response tells you the cost in Request Units (RU).
```csharp
using Azure.Identity;
using Microsoft.Azure.Cosmos;

var endpoint = "https://my-cosmos.documents.azure.com:443/";
var client = new CosmosClient(endpoint, new DefaultAzureCredential());
var container = client.GetContainer("shop", "Orders");   // partition key path: /customerId

// Point read: id + partition key
ItemResponse<Order> read = await container.ReadItemAsync<Order>(
    "order-1", new PartitionKey("cust-42"));
Console.WriteLine($"Point read: {read.RequestCharge} RU");

// Query without a partition key: fans out to every partition
var query = container.GetItemQueryIterator<Order>(
    new QueryDefinition("SELECT * FROM c WHERE c.total > @min").WithParameter("@min", 100));
double ru = 0;
while (query.HasMoreResults)
{
    FeedResponse<Order> page = await query.ReadNextAsync();
    ru += page.RequestCharge;
}
Console.WriteLine($"Cross-partition query: {ru} RU");

public record Order(string id, string customerId, decimal total);
```
```text
Point read: 1 RU
Cross-partition query: 7.62 RU
```
**Why it matters:** The charge grows as data and partitions grow. Choose a partition key you can supply on most requests and prefer point reads.

### Example 4 — A storage lifecycle policy for Hot, Cool and Archive tiers
The note describes the tiers but not how to move data automatically. A lifecycle rule does it by blob age.
```json
{
  "rules": [
    {
      "enabled": true,
      "name": "age-out-uploads",
      "type": "Lifecycle",
      "definition": {
        "filters": { "blobTypes": ["blockBlob"], "prefixMatch": ["uploads/"] },
        "actions": {
          "baseBlob": {
            "tierToCool":    { "daysAfterModificationGreaterThan": 30 },
            "tierToArchive": { "daysAfterModificationGreaterThan": 180 },
            "delete":        { "daysAfterModificationGreaterThan": 365 }
          }
        }
      }
    }
  ]
}
```
```bash
az storage account management-policy create \
  --account-name mystorage --resource-group MyResourceGroup --policy @policy.json
```
| Blob age | Tier | Cost profile |
|---|---|---|
| 0-30 days | Hot | Higher storage, cheap access |
| 31-180 days | Cool | Cheaper storage, dearer access |
| 181-365 days | Archive | Cheapest storage, rehydration takes hours |
| over 365 days | Deleted | none |

**Why it matters:** You pay Hot prices only while the data is actually being used.

### Example 5 — Autoscale rules that add and remove instances
The note creates an autoscale setting but gives it no rules, so it never scales. Add one rule to scale out and one to scale in.
```bash
az monitor autoscale create -g MyResourceGroup --resource MyPlan \
  --resource-type Microsoft.Web/serverfarms --name autoscale-setting \
  --min-count 1 --max-count 5 --count 1

az monitor autoscale rule create -g MyResourceGroup --autoscale-name autoscale-setting \
  --condition "CpuPercentage > 70 avg 10m" --scale out 1

az monitor autoscale rule create -g MyResourceGroup --autoscale-name autoscale-setting \
  --condition "CpuPercentage < 30 avg 10m" --scale in 1
```
| Average CPU over 10 min | Action | Instances |
|---|---|---|
| 82% | scale out 1 | 1 to 2 |
| 75% (still high) | scale out 1 | 2 to 3 |
| 25% | scale in 1 | 3 to 2 |

**Why it matters:** Use a gap between the two thresholds (70 and 30). If they were close, the plan would flip back and forth.

### Example 6 — A minimal API file upload to Blob Storage with managed identity
The note's blob sample uses a connection string and a stream variable it never defines. This is a full endpoint for .NET 8 that uploads a form file.
```csharp
using Azure.Identity;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton(_ => new BlobServiceClient(
    new Uri(builder.Configuration["AzureStorage:BlobEndpoint"]!),
    new DefaultAzureCredential()));

var app = builder.Build();

app.MapPost("/upload", async (IFormFile file, BlobServiceClient blobs) =>
{
    var container = blobs.GetBlobContainerClient("uploads");
    await container.CreateIfNotExistsAsync();

    var blob = container.GetBlobClient($"{Guid.NewGuid()}-{Path.GetFileName(file.FileName)}");
    await using var stream = file.OpenReadStream();
    await blob.UploadAsync(stream, new BlobHttpHeaders { ContentType = file.ContentType });

    return Results.Created(blob.Uri, new { name = blob.Name });
})
.DisableAntiforgery();   // required in .NET 8 for form endpoints without antiforgery tokens

app.Run();
```
```bash
curl -F "file=@report.pdf" https://my-unique-app-123.azurewebsites.net/upload
```
```json
{ "name": "0b6c1e0e-4c0f-4f3b-9a58-2f2c7a6d1b11-report.pdf" }
```
> [!WARNING]
> Turning antiforgery off is fine for an API called with bearer tokens. For a browser form that uses cookies, keep antiforgery on.

**Why it matters:** The app needs the `Storage Blob Data Contributor` role on the storage account, and no key is stored in `appsettings.json`.

### Practice
1. Create a slot swap command that sends staging traffic to production, then undo it.
   **Answer:** `az webapp deployment slot swap -g MyResourceGroup -n MyDotNetApp --slot staging --target-slot production`. Run the same command again to swap back.
2. Which `az` command lists your web app's settings so you can check an override of `Logging__LogLevel__Default`?
   **Answer:** `az webapp config appsettings list -g MyResourceGroup -n MyDotNetApp -o table`
3. A Cosmos container uses `/customerId` as the partition key. Which call is cheapest for loading one known order?
   **Answer:** `ReadItemAsync` with the order id and `new PartitionKey(customerId)`, not a query.
<!-- examples:end -->
