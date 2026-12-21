<!-- part: Setup Guides & Code Deep-Dives -->
# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
> From your notes · Claude · updated 9 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A setup order for .NET apps on Azure, starting from a baseline (resource group, Key Vault, App Service, identity, monitoring) and layering scenario services for microservices, events, real-time, serverless and hybrid. Always build the baseline first.

```mermaid
flowchart TD
    B["Baseline"] --> RG["Resource Group"]
    RG --> KV["Key Vault"]
    KV --> AS["App Service"]
    AS --> MI["Managed Identity"]
    MI --> AI["Application Insights"]
    AI --> SC["Add scenario services"]
    SC --> M["Microservices"]
    SC --> EV["Event-driven"]
    SC --> RT["Real-time"]
    SC --> SL["Serverless"]
```

### Key points
- **Resource Group** - created first with a naming convention such as rg-app-env.
- **Key Vault early** - secrets go in from day one.
- **App Service** - Linux plan with a supported .NET runtime.
- **Managed Identity** - grants the app access without credentials.
- **Monitoring** - add Application Insights at the baseline.
- **Microservices** - Container Apps or AKS plus API gateway.
- **Event-driven** - Service Bus or Event Grid plus Functions.
- **Real-time** - Azure SignalR Service.

### Quick example
```bicep
param location string = resourceGroup().location

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: 'asp-myapp-prod'
  location: location
  kind: 'linux'
  sku: { name: 'P1v3' }
  properties: { reserved: true }
}
resource app 'Microsoft.Web/sites@2023-12-01' = {
  name: 'app-myapp-prod'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: plan.id
    siteConfig: { linuxFxVersion: 'DOTNETCORE|8.0' }
  }
}
```

> [!TIP]
> Mention that you would codify the baseline in Bicep so every environment is identical.
<!-- visual:end -->

## Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario

A practical, step-by-step setup guide: which Azure services you need, in what order, and how to configure them — for a simple API, microservices, event-driven systems, real-time/WebSocket apps, serverless, and hybrid scenarios. Each scenario builds on the previous one's baseline.

---

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)

Regardless of architecture, almost every real .NET application needs this foundational set. Set this up FIRST, then layer scenario-specific services on top.

## Step 1: Resource Group & Naming Convention
```bash
az group create --name rg-myapp-prod --location centralindia
```
**Why first:** Every other resource needs a Resource Group to live in — it's the cleanup/management boundary (Section 1 of your Azure explanations guide).

## Step 2: Key Vault (secrets home, before anything else needs secrets)
```bash
az keyvault create --name kv-myapp-prod --resource-group rg-myapp-prod --location centralindia
```
**Why set this up early, not last:** Every subsequent service you configure (database connection strings, API keys) should go INTO Key Vault from the moment they're created, not be temporarily hardcoded "for now" and migrated later — that migration step is exactly where secrets tend to leak into source control or logs.

## Step 3: App Service (or your chosen compute — see Section 3+ for alternatives)
```bash
az appservice plan create --name asp-myapp-prod --resource-group rg-myapp-prod --sku P1V3 --is-linux
az webapp create --name app-myapp-prod --resource-group rg-myapp-prod --plan asp-myapp-prod --runtime "DOTNETCORE:8.0"
```

## Step 4: System-Assigned Managed Identity (enable immediately, before wiring up any data access)
```bash
az webapp identity assign --name app-myapp-prod --resource-group rg-myapp-prod
```
Grab the returned `principalId`, then grant it access to Key Vault:
```bash
az keyvault set-policy --name kv-myapp-prod --object-id <principalId> --secret-permissions get list
```
**Why this exact order matters:** Setting up Managed Identity BEFORE you configure any database/secret access means you never write code that reads a connection string from App Settings directly — you build the secretless pattern in from the start, rather than retrofitting it later (a common, painful migration).

## Step 5: Azure SQL Database
```bash
az sql server create --name sql-myapp-prod --resource-group rg-myapp-prod --admin-user sqladmin --admin-password "<generate-strong-password>"
az sql db create --resource-group rg-myapp-prod --server sql-myapp-prod --name AppDb --service-objective S1
```
Store the connection string in Key Vault (never in App Settings directly):
```bash
az keyvault secret set --vault-name kv-myapp-prod --name "SqlConnectionString" --value "Server=tcp:sql-myapp-prod.database.windows.net;Database=AppDb;..."
```

## Step 6: Application Insights (wire up BEFORE going live, not after the first incident)
```bash
az monitor app-insights component create --app appi-myapp-prod --location centralindia --resource-group rg-myapp-prod
```
```csharp
// Program.cs
builder.Configuration.AddAzureKeyVault(new Uri("https://kv-myapp-prod.vault.azure.net/"), new DefaultAzureCredential());
builder.Services.AddApplicationInsightsTelemetry();
builder.Services.AddDbContext<AppDbContext>(options => options.UseSqlServer(builder.Configuration["SqlConnectionString"]));
```

**Baseline checklist before moving to any scenario-specific setup:**
- [ ] Resource Group created with a consistent naming convention
- [ ] Key Vault created and Managed Identity granted access
- [ ] Compute (App Service) created with Managed Identity enabled
- [ ] Database created, connection string in Key Vault only
- [ ] Application Insights wired up
- [ ] CI/CD pipeline building and deploying to at least one environment

---

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)

**When this applies:** A single .NET Core Web API, one database, no need yet for independent scaling of different parts.

**Additional services beyond baseline:** None strictly required — this is the MINIMAL viable production setup.

**Configuration specifics:**
```bash
# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
az webapp cors add --name app-myapp-prod --resource-group rg-myapp-prod --allowed-origins "https://myapp.com"

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
az webapp deployment slot create --name app-myapp-prod --resource-group rg-myapp-prod --slot staging

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
az monitor autoscale create --resource-group rg-myapp-prod --resource asp-myapp-prod --resource-type Microsoft.Web/serverfarms \
  --name autoscale-myapp --min-count 1 --max-count 3 --count 1
az monitor autoscale rule create --resource-group rg-myapp-prod --autoscale-name autoscale-myapp \
  --condition "Percentage CPU > 70 avg 10m" --scale out 1
```

**When to graduate beyond this scenario:** When different parts of your application have genuinely different scaling needs, are owned by different teams, or need independent deployment cadences — that's your signal to move toward Microservices (Section 4).

---

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)

**Additional services beyond baseline:** Azure Static Web Apps (or Storage + CDN) for the frontend.

```bash
az staticwebapp create --name swa-myapp-frontend --resource-group rg-myapp-prod \
  --location centralus --sku Standard
```

**Configuration specifics — connecting the two:**
```bash
# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
az webapp cors add --name app-myapp-prod --resource-group rg-myapp-prod --allowed-origins "https://swa-myapp-frontend.azurestaticapps.net"
```

```json
// staticwebapp.config.json - route API calls through the SWA itself (avoids CORS entirely for same-origin feel)
{
  "routes": [
    { "route": "/api/*", "rewrite": "https://app-myapp-prod.azurewebsites.net/api/*" }
  ]
}
```
**Why this rewrite approach is often preferred over relying purely on CORS:** Routing API calls THROUGH the Static Web App's own domain (rather than the browser calling the API's domain directly) means the browser sees everything as SAME-ORIGIN, sidestepping CORS configuration complexity entirely — the trade-off is a small amount of extra latency (one additional hop) versus a direct call.

**CI/CD specifics:** Static Web Apps ships with a GitHub Actions workflow AUTO-GENERATED when you create it via the Portal/CLI with a connected repo — it builds the Angular/React app and deploys on every push, separate from your API's own pipeline (Section 2 of your integration guide — independent deployability).

---

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)

**When this applies:** Multiple independently-deployable services, each owning its own data (Part 2 of your Clean Architecture/Microservices/EDA guide).

## Step 1: Azure Container Registry (before any service images exist)
```bash
az acr create --name acrmyapp --resource-group rg-myapp-prod --sku Standard
```

## Step 2: Compute — Choose Container Apps (simpler) or AKS (full control)
```bash
# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
az containerapp env create --name cae-myapp-prod --resource-group rg-myapp-prod --location centralindia

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
az containerapp create --name order-service --resource-group rg-myapp-prod --environment cae-myapp-prod \
  --image acrmyapp.azurecr.io/order-service:1.0.0 --target-port 80 --ingress external \
  --min-replicas 1 --max-replicas 5
```

## Step 3: Managed Identity PER Service (not shared — a key detail)
```bash
az containerapp identity assign --name order-service --resource-group rg-myapp-prod --system-assigned
az containerapp identity assign --name inventory-service --resource-group rg-myapp-prod --system-assigned
```
**Why per-service, not one shared identity:** Each service should only have access to ITS OWN database and secrets — a shared identity across all services means a compromise of ONE service's credentials grants access to EVERY service's data, defeating the isolation microservices are meant to provide.

## Step 4: Database PER Service
```bash
az sql db create --resource-group rg-myapp-prod --server sql-myapp-prod --name OrdersDb --service-objective S1
az sql db create --resource-group rg-myapp-prod --server sql-myapp-prod --name InventoryDb --service-objective S1
```
Grant EACH service's Managed Identity access only to ITS OWN database (via Azure AD-based SQL authentication mapped to that specific identity).

## Step 5: API Management (the single entry point, Section B of your challenges guide)
```bash
az apim create --name apim-myapp-prod --resource-group rg-myapp-prod \
  --publisher-email admin@myapp.com --publisher-name "MyApp" --sku-name Developer

az apim api create --resource-group rg-myapp-prod --service-name apim-myapp-prod \
  --api-id orders-api --path orders --display-name "Orders API" --service-url "https://order-service.internal"
```

## Step 6: Service Bus for Inter-Service Async Communication (Section 4 of your architecture guide)
```bash
az servicebus namespace create --name sb-myapp-prod --resource-group rg-myapp-prod --sku Standard
az servicebus topic create --resource-group rg-myapp-prod --namespace-name sb-myapp-prod --name order-events
az servicebus topic subscription create --resource-group rg-myapp-prod --namespace-name sb-myapp-prod \
  --topic-name order-events --name inventory-service-subscription
```

**Full microservices resource map:**
```
rg-myapp-prod
├── acrmyapp (Container Registry - all service images)
├── cae-myapp-prod (Container Apps Environment)
│   ├── order-service (own Managed Identity)
│   ├── inventory-service (own Managed Identity)
│   └── billing-service (own Managed Identity)
├── sql-myapp-prod (Server)
│   ├── OrdersDb
│   ├── InventoryDb
│   └── BillingDb
├── apim-myapp-prod (single entry point for all services)
├── sb-myapp-prod (Service Bus - inter-service events)
└── kv-myapp-prod (secrets, per-service access policies)
```

---

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)

**Builds on Section 4** (microservices communicating via events) — this section covers configuring the messaging layer itself in depth, plus the Outbox pattern's infrastructure needs.

## Choosing and Configuring the Right Messaging Service (decision framework from your EDA guide)

**For reliable business events (most common — Service Bus):**
```bash
az servicebus namespace create --name sb-myapp-events --resource-group rg-myapp-prod --sku Standard
az servicebus topic create --resource-group rg-myapp-prod --namespace-name sb-myapp-events --name order-placed
az servicebus topic subscription create --resource-group rg-myapp-prod --namespace-name sb-myapp-events \
  --topic-name order-placed --name inventory-sub
az servicebus topic subscription create --resource-group rg-myapp-prod --namespace-name sb-myapp-events \
  --topic-name order-placed --name billing-sub
```
**Why Topics + Subscriptions here, not a plain Queue:** Multiple services (Inventory AND Billing) need to independently react to the SAME "OrderPlaced" event — a Queue delivers each message to only ONE consumer; a Topic with multiple Subscriptions delivers a COPY of each message to every subscription independently, which is the pub/sub semantics EDA requires.

**Dead-letter configuration (essential, not optional):**
```bash
az servicebus topic subscription update --resource-group rg-myapp-prod --namespace-name sb-myapp-events \
  --topic-name order-placed --name inventory-sub --max-delivery-count 5
```

**For lightweight reactive events (Event Grid) — e.g., reacting to a Blob upload:**
```bash
az eventgrid event-subscription create --name blob-upload-sub \
  --source-resource-id "/subscriptions/xxxx/resourceGroups/rg-myapp-prod/providers/Microsoft.Storage/storageAccounts/stmyapp" \
  --endpoint "https://order-service.azurewebsites.net/api/blob-events" --endpoint-type webhook
```

**For high-volume streaming (Event Hub) — e.g., telemetry ingestion:**
```bash
az eventhubs namespace create --name eh-myapp-telemetry --resource-group rg-myapp-prod --sku Standard
az eventhubs eventhub create --resource-group rg-myapp-prod --namespace-name eh-myapp-telemetry --name device-telemetry --partition-count 4
```

## Setting Up the Outbox Pattern's Infrastructure (Section 3.3 of your architecture guide)

No NEW Azure service is needed — the Outbox table lives in each service's OWN database — but you need a background process to publish from it:
```bash
# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
az functionapp create --name func-outbox-publisher --resource-group rg-myapp-prod \
  --storage-account stmyappfunctions --consumption-plan-location centralindia --runtime dotnet-isolated
```

## Connecting .NET Code to This Infrastructure

```csharp
// Publisher (Order Service)
builder.Services.AddSingleton(new ServiceBusClient(builder.Configuration["ServiceBus:ConnectionString"]));
```
```csharp
// Consumer (Inventory Service) - a hosted background service consuming the subscription
public class OrderPlacedConsumer : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var processor = _client.CreateProcessor("order-placed", "inventory-sub");
        processor.ProcessMessageAsync += HandleMessageAsync;
        processor.ProcessErrorAsync += HandleErrorAsync;
        await processor.StartProcessingAsync(stoppingToken);
    }
}
```

---

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)

**Builds on any of the above** — adds a real-time layer on top of a monolith, microservices, or event-driven backend.

## Step 1: Azure SignalR Service (not self-hosted — Section A.1 of your challenges guide explains why)
```bash
az signalr create --name signalr-myapp-prod --resource-group rg-myapp-prod --sku Standard_S1 --unit-count 1 --service-mode Default
```

## Step 2: Connect Your API (or a dedicated Notification microservice) to It
```bash
az keyvault secret set --vault-name kv-myapp-prod --name "SignalRConnectionString" \
  --value "$(az signalr key list --name signalr-myapp-prod --resource-group rg-myapp-prod --query primaryConnectionString -o tsv)"
```
```csharp
builder.Services.AddSignalR().AddAzureSignalR(builder.Configuration["SignalRConnectionString"]);
```

## Step 3 (Event-Driven + Real-Time combined): The Notification Service Pattern
If your backend is event-driven (Section 5), the recommended architecture is a DEDICATED service that both subscribes to Service Bus AND hosts the SignalR hub (Section 4 of your frontend-integration guide):
```bash
az containerapp create --name notification-service --resource-group rg-myapp-prod --environment cae-myapp-prod \
  --image acrmyapp.azurecr.io/notification-service:1.0.0 --target-port 80 --ingress external
az containerapp identity assign --name notification-service --resource-group rg-myapp-prod --system-assigned
```
```csharp
// Notification Service - subscribes to Service Bus, re-broadcasts via SignalR
public class OrderShippedHandler : IEventHandler<OrderShippedEvent>
{
    private readonly IHubContext<OrderHub> _hub;
    public async Task HandleAsync(OrderShippedEvent evt) =>
        await _hub.Clients.Group($"order-{evt.OrderId}").SendAsync("StatusChanged", evt.NewStatus);
}
```

## Step 4: Frontend Configuration (Angular/React)
```typescript
const connection = new signalR.HubConnectionBuilder()
  .withUrl('https://notification-service.azurewebsites.net/orderHub', { accessTokenFactory: () => authService.getToken() })
  .withAutomaticReconnect()
  .build();
```

## Networking Consideration — WebSocket Support Must Be Explicitly Enabled
```bash
az webapp config set --name app-myapp-prod --resource-group rg-myapp-prod --web-sockets-enabled true
```
**Why this step is easy to miss:** If you're hosting a hub directly in App Service (rather than exclusively through Azure SignalR Service), WebSockets support is OFF by default on App Service and must be explicitly enabled, or connections silently fall back to slower long-polling without an obvious error message telling you why.

---

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)

**When this applies:** Bursty, event-driven workloads (Section 4 of your Azure explanations guide) — not a continuously-running API.

```bash
az storage account create --name stmyappfunctions --resource-group rg-myapp-prod --sku Standard_LRS
az functionapp create --name func-myapp-processor --resource-group rg-myapp-prod \
  --storage-account stmyappfunctions --consumption-plan-location centralindia --runtime dotnet-isolated --functions-version 4
```

**Choosing the hosting plan based on your latency tolerance:**
```bash
# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
az functionapp plan create --name plan-consumption --resource-group rg-myapp-prod --sku Y1 --is-linux

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
az functionapp plan create --name plan-premium --resource-group rg-myapp-prod --sku EP1 --is-linux
```

```csharp
[Function("ProcessOrderEvent")]
public async Task Run([ServiceBusTrigger("order-placed", "processor-sub")] string message)
{
    var evt = JsonSerializer.Deserialize<OrderPlacedEvent>(message);
    // process
}
```

---

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)

**When this applies:** Part of your system remains on-premises (legacy database, internal system) while new components run in Azure.

```bash
# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
az network vnet-gateway create --name vpngw-myapp --resource-group rg-myapp-prod \
  --vnet MyVNet --gateway-type Vpn --sku VpnGw1

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
```

**Configuration consideration:** Your .NET Core app deployed in Azure needs its App Service/Container App INTEGRATED into the same VNet as the gateway to actually reach on-premises resources:
```bash
az webapp vnet-integration add --name app-myapp-prod --resource-group rg-myapp-prod --vnet MyVNet --subnet AppSubnet
```

---

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)

**When this applies:** Business requirements demand surviving a full regional Azure outage (Section 9 of your first challenges guide).

```bash
# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
az group create --name rg-myapp-prod-secondary --location westindia
# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
az afd profile create --profile-name afd-myapp --resource-group rg-myapp-prod --sku Premium_AzureFrontDoor
az afd endpoint create --profile-name afd-myapp --resource-group rg-myapp-prod --endpoint-name myapp-global

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)
az sql failover-group create --name fg-myapp --resource-group rg-myapp-prod --server sql-myapp-prod \
  --partner-server sql-myapp-secondary --partner-resource-group rg-myapp-prod-secondary --add-db AppDb
```

---

# Complete Azure Setup Guide for .NET Applications — Every Architectural Scenario (Claude)

| Scenario | Compute | Data | Messaging | Gateway | Real-Time |
|---|---|---|---|---|---|
| Simple monolith API | App Service | Azure SQL | — | — | — |
| Frontend + API (separate) | App Service + Static Web Apps | Azure SQL | — | — | — |
| Microservices | Container Apps / AKS | SQL per service / Cosmos | Service Bus | API Management | — |
| Event-Driven | Container Apps + Functions | Per-service DB + Outbox table | Service Bus / Event Grid / Event Hub | API Management | — |
| Real-Time/WebSocket | App Service / Container Apps | (whatever backend needs) | (if event-driven, Service Bus) | — | Azure SignalR Service |
| Serverless | Azure Functions | Cosmos DB (common pairing) or SQL | Often Service Bus/Event Grid triggered | — | — |
| Hybrid | App Service (VNet-integrated) | On-prem DB or Azure SQL | VPN Gateway / ExpressRoute | — | — |
| Multi-Region HA | Any of the above, duplicated per region | Geo-replicated (failover groups / Cosmos multi-region) | Regionally redundant namespaces | Front Door + regional APIM (Premium) | Azure SignalR Service (multi-region capable) |

## Universal, Every-Scenario Baseline (Always Include)

| Service | Purpose |
|---|---|
| Key Vault | Secrets — never in App Settings/code directly |
| Managed Identity | Secretless auth to every other Azure resource |
| Application Insights | Observability — wire up BEFORE go-live |
| Azure Policy (Section 7 of Part 2 challenges) | Governance guardrails, especially once beyond one team |
| CI/CD pipeline (Azure DevOps / GitHub Actions) | Every scenario needs repeatable, automated deployment |

---

## Final Setup Checklist Before Going Live (Any Scenario)

- [ ] All secrets in Key Vault, zero secrets in App Settings/source control
- [ ] Managed Identity used for every Azure-to-Azure connection
- [ ] CORS explicitly scoped to real frontend origin(s), never a wildcard
- [ ] Application Insights capturing telemetry, with at least one alert configured
- [ ] Autoscale rules configured (not just a fixed instance count)
- [ ] Deployment slots (or equivalent blue-green mechanism) for zero-downtime releases
- [ ] Dead-letter handling configured on every Service Bus subscription (if using messaging)
- [ ] WebSockets explicitly enabled if self-hosting SignalR anywhere outside Azure SignalR Service
- [ ] A documented, TESTED disaster recovery plan matching your actual RTO/RPO requirements

<!-- examples:start -->
## More examples & practice

The guide gives CLI steps for each scenario but leaves out the code that connects them. These examples add per-service SQL access, passwordless Service Bus, topic setup in Bicep, an Outbox publisher and a Functions trigger that uses identity.

### Example 1 — Give each microservice access to only its own database
The note says each service should reach only its own database through Entra authentication. Each Container App has a system-assigned identity whose name equals the app name. Run this in each database as the Entra admin.
```sql
-- Run while connected to OrdersDb
CREATE USER [order-service] FROM EXTERNAL PROVIDER;
ALTER ROLE db_datareader ADD MEMBER [order-service];
ALTER ROLE db_datawriter ADD MEMBER [order-service];

-- Run while connected to InventoryDb
CREATE USER [inventory-service] FROM EXTERNAL PROVIDER;
ALTER ROLE db_datareader ADD MEMBER [inventory-service];
ALTER ROLE db_datawriter ADD MEMBER [inventory-service];

-- Verify in OrdersDb
SELECT dp.name AS UserName, dp.type_desc, r.name AS RoleName
FROM sys.database_principals AS dp
LEFT JOIN sys.database_role_members AS m ON m.member_principal_id = dp.principal_id
LEFT JOIN sys.database_principals AS r ON r.principal_id = m.role_principal_id
WHERE dp.type = 'E';
```
| UserName | type_desc | RoleName |
|---|---|---|
| order-service | EXTERNAL_USER | db_datareader |
| order-service | EXTERNAL_USER | db_datawriter |

The service then connects with no password in the string:
```csharp
// appsettings / Key Vault value:
// Server=tcp:sql-myapp-prod.database.windows.net,1433;Database=OrdersDb;Authentication=Active Directory Default;Encrypt=True;
builder.Services.AddDbContext<OrdersDbContext>(o =>
    o.UseSqlServer(builder.Configuration.GetConnectionString("OrdersDb"),
                   sql => sql.EnableRetryOnFailure()));
```
**Why it matters:** `order-service` has no user in InventoryDb, so a compromise of that service cannot read inventory data.

### Example 2 — Passwordless Service Bus with least-privilege roles
The note creates `ServiceBusClient` from a connection string. With roles on the topic, the publisher can only send and the consumer can only receive.
```bash
topicId=$(az servicebus topic show -g rg-myapp-prod --namespace-name sb-myapp-events \
  -n order-placed --query id -o tsv)

# Order service: send only
az role assignment create --assignee-object-id <orderServicePrincipalId> \
  --assignee-principal-type ServicePrincipal \
  --role "Azure Service Bus Data Sender" --scope $topicId

# Inventory service: receive only
az role assignment create --assignee-object-id <inventoryServicePrincipalId> \
  --assignee-principal-type ServicePrincipal \
  --role "Azure Service Bus Data Receiver" --scope $topicId
```
```csharp
using Azure.Identity;
using Azure.Messaging.ServiceBus;

builder.Services.AddSingleton(_ => new ServiceBusClient(
    "sb-myapp-events.servicebus.windows.net",   // namespace host, no key
    new DefaultAzureCredential()));

// Publisher
await using var sender = client.CreateSender("order-placed");
await sender.SendMessageAsync(new ServiceBusMessage(BinaryData.FromObjectAsJson(evt))
{
    MessageId = evt.EventId.ToString(),   // enables duplicate detection
    Subject = "OrderPlaced"
});
```
**Why it matters:** No connection string means nothing to leak or rotate, and each service can do only its own job.

### Example 3 — Topic, subscriptions and dead-letter settings in Bicep
The CLI steps in section 5 can be repeated exactly in every environment if they are written as a template.
```bicep
param namespaceName string = 'sb-myapp-events'

resource ns 'Microsoft.ServiceBus/namespaces@2021-11-01' existing = {
  name: namespaceName
}

resource topic 'Microsoft.ServiceBus/namespaces/topics@2021-11-01' = {
  parent: ns
  name: 'order-placed'
  properties: {
    requiresDuplicateDetection: true
    duplicateDetectionHistoryTimeWindow: 'PT10M'
  }
}

var subs = [ 'inventory-sub', 'billing-sub' ]

resource subscriptions 'Microsoft.ServiceBus/namespaces/topics/subscriptions@2021-11-01' = [for s in subs: {
  parent: topic
  name: s
  properties: {
    maxDeliveryCount: 5
    lockDuration: 'PT1M'
    deadLetteringOnMessageExpiration: true
  }
}]
```
**Why it matters:** Each subscription gets a copy of every event (pub/sub) and a dead-letter queue after 5 failed deliveries. Both are the same in dev and prod.

### Example 4 — Publish from the Outbox table
The note says the Outbox table needs a background process but shows none. This `BackgroundService` reads unsent rows, publishes them, then marks them as sent.
```csharp
using Azure.Messaging.ServiceBus;
using Microsoft.EntityFrameworkCore;

public class OutboxMessage
{
    public Guid Id { get; set; }
    public string Type { get; set; } = "";
    public string Payload { get; set; } = "";
    public DateTime OccurredAtUtc { get; set; }
    public DateTime? ProcessedAtUtc { get; set; }
}

public sealed class OutboxPublisher(IServiceScopeFactory scopes, ServiceBusClient bus,
                                    ILogger<OutboxPublisher> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        await using var sender = bus.CreateSender("order-placed");
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(2));

        while (await timer.WaitForNextTickAsync(ct))
        {
            using var scope = scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<OrdersDbContext>();

            var batch = await db.OutboxMessages
                .Where(m => m.ProcessedAtUtc == null)
                .OrderBy(m => m.OccurredAtUtc)
                .Take(50)
                .ToListAsync(ct);

            foreach (var m in batch)
            {
                await sender.SendMessageAsync(new ServiceBusMessage(m.Payload)
                {
                    MessageId = m.Id.ToString(),   // duplicate detection covers a crash before save
                    Subject = m.Type
                }, ct);
                m.ProcessedAtUtc = DateTime.UtcNow;
            }
            if (batch.Count > 0)
            {
                await db.SaveChangesAsync(ct);
                log.LogInformation("Published {Count} outbox messages", batch.Count);
            }
        }
    }
}
```
```text
info: OutboxPublisher[0] Published 3 outbox messages
```
**Why it matters:** The event is saved in the same transaction as the order, so it is never lost. If the app crashes between send and save, the message is sent again with the same `MessageId`, and Service Bus drops the duplicate.

### Example 5 — Azure Function with a Service Bus trigger that uses identity
The note shows the trigger with a plain string. This version uses the isolated worker model, settles messages explicitly, and connects without a key.
```csharp
using Azure.Messaging.ServiceBus;
using Microsoft.Azure.Functions.Worker;

public class ProcessOrderEvent(ILogger<ProcessOrderEvent> log)
{
    [Function("ProcessOrderEvent")]
    public async Task Run(
        [ServiceBusTrigger("order-placed", "processor-sub", Connection = "ServiceBusConnection")]
        ServiceBusReceivedMessage message,
        ServiceBusMessageActions actions)
    {
        var evt = message.Body.ToObjectFromJson<OrderPlacedEvent>();
        log.LogInformation("Processing order {OrderId}", evt.OrderId);
        // ... do the work
        await actions.CompleteMessageAsync(message);
    }
}
```
```json
{
  "Values": {
    "ServiceBusConnection__fullyQualifiedNamespace": "sb-myapp-events.servicebus.windows.net",
    "FUNCTIONS_WORKER_RUNTIME": "dotnet-isolated"
  }
}
```
**Why it matters:** The `__fullyQualifiedNamespace` suffix tells the trigger to use the function app's managed identity. Give that identity the Azure Service Bus Data Receiver role on the topic.

### Practice
1. What is the SQL user name for a system-assigned identity of a Container App named `billing-service`?
   **Answer:** `[billing-service]`. Create it with `CREATE USER [billing-service] FROM EXTERNAL PROVIDER;`.
2. Which Service Bus role should a publish-only service get?
   **Answer:** Azure Service Bus Data Sender, scoped to the topic or queue it publishes to.
3. Why set `MessageId` to the outbox row id?
   **Answer:** Service Bus duplicate detection uses `MessageId`, so a retry after a crash does not create a second message.
<!-- examples:end -->
