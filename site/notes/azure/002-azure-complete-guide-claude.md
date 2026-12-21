<!-- part: Azure Fundamentals & Service Overviews -->
# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)
> From your notes · Claude · updated 27 Jul 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A second, deeper Azure reference covering how ARM works plus governance, hybrid, disaster recovery, integration, API Management, CDN, networking and the Well-Architected Framework. The key idea is that every Azure action, whether Portal, CLI or SDK, goes through the single ARM control plane.

```mermaid
sequenceDiagram
    participant U as Portal / CLI / SDK
    participant A as ARM API
    participant E as Entra ID
    participant R as RBAC
    participant P as Resource Provider
    U->>A: Request (JSON desired state)
    A->>E: Authenticate caller
    A->>R: Authorize action
    A->>P: Validate and pass request
    P-->>A: Create / update / delete result
    A-->>U: Response
```

### Key points
- **ARM** - single control plane; Portal, CLI, PowerShell and SDKs are just different front doors.
- **Bicep and ARM templates** - can recreate anything done manually because they call the same API.
- **Management Groups** - apply policy and RBAC across many subscriptions at once.
- **Azure Policy** - enforces rules (allowed regions, required tags) on resources.
- **RBAC** - role assignments at a scope that inherit downward.
- **Disaster recovery** - plan with RPO and RTO targets and region pairs.
- **Integration services** - Service Bus, Event Grid, Logic Apps for decoupling.
- **API Management** - gateway for auth, throttling and versioning of APIs.
- **Well-Architected Framework** - reliability, security, cost, operational excellence, performance.

### Quick example
```bash
# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)
az group show --name MyRG --debug 2>&1 | grep -i "request url"
# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)
```

> [!TIP]
> Say "everything goes through ARM" when explaining why IaC works and why RBAC and Policy apply uniformly to Portal and CLI actions.
<!-- visual:end -->

## Azure Advanced & Complete Reference — Part 2 (Deeper & Additional Topics)

This is a companion to your first Azure guide. It goes deeper into HOW things work, and covers services/topics not included there: governance, hybrid cloud, disaster recovery, integration services, API Management, CDN, additional networking, and the Well-Architected Framework.

---

# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)

Every action in Azure — Portal click, CLI command, PowerShell, SDK call — goes through the **ARM API** underneath. ARM is the single control plane that:

1. Receives the request (JSON payload describing desired resource state).
2. Authenticates via Entra ID (checks who you are).
3. Authorizes via RBAC (checks what you're allowed to do).
4. Validates the request against the resource provider (e.g., Microsoft.Web for App Service).
5. Passes the request to the resource provider to actually create/update/delete.

**Why this matters in interviews:** Every Azure CLI/PowerShell/Portal action is just a different "front door" to the same ARM API — this is why ARM templates/Bicep can recreate anything you do manually.

```bash
# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)
az webapp create --name MyApp --resource-group MyRG --plan MyPlan --debug
```

---

# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)

## 2.1 Management Hierarchy (top to bottom)

```
Management Group
    └── Subscription
            └── Resource Group
                    └── Resource
```

| Level | Purpose |
|---|---|
| Management Group | Groups multiple subscriptions for org-wide policy/RBAC (e.g., all subscriptions in "Finance division") |
| Subscription | Billing boundary + default limit boundary (quotas) |
| Resource Group | Logical grouping of related resources (lifecycle-managed together) |
| Resource | The actual service instance (VM, DB, storage account) |

## 2.2 Azure Policy
Enforces organizational rules automatically — e.g., "only allow VM creation in Central India region," or "all storage accounts must have encryption enabled."

```bash
az policy definition create --name 'allowed-locations' --rules allowed-locations-rule.json
az policy assignment create --policy 'allowed-locations' --scope /subscriptions/xxxx
```

### Azure Policy vs RBAC

| Aspect | Azure Policy | RBAC |
|---|---|---|
| Controls | WHAT can be created/configured (compliance rules) | WHO can do WHAT (permissions) |
| Example | "VMs must use approved SKUs only" | "User X can only read resources, not create them" |

## 2.3 Tags
Key-value metadata attached to resources for cost tracking, ownership, and automation.

```bash
az resource tag --tags Environment=Production Owner=TeamA --ids /subscriptions/xxxx/resourceGroups/MyRG
```

## 2.4 Azure Blueprints / Landing Zones
Pre-packaged sets of resources, policies, and role assignments that let organizations deploy standardized, compliant environments repeatedly — commonly used in large enterprises for onboarding new subscriptions with security/compliance baked in from day one.

## 2.5 Cost Management

```bash
az consumption usage list --start-date 2026-07-01 --end-date 2026-07-27
```

- **Budgets**: Set spending alerts (e.g., alert at 80% of ₹50,000/month budget).
- **Cost Analysis**: Breaks down spend by resource, tag, or resource group.
- **Azure Advisor**: Recommends cost-saving actions (e.g., "this VM is underutilized, consider downsizing" or "buy a Reserved Instance to save 40%").

---

# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)

## 3.1 Full Networking Stack for a Typical .NET App

```
Internet
   ↓
Azure Front Door / Application Gateway (WAF, SSL termination, global routing)
   ↓
Virtual Network (VNet)
   ↓
Subnet (App Service via VNet Integration / AKS nodes)
   ↓
Network Security Group (NSG) - firewall rules per subnet/NIC
   ↓
Private Endpoint → Azure SQL / Storage / Key Vault (no public internet exposure)
```

## 3.2 NSG (Network Security Group) Rules

```bash
az network nsg rule create --resource-group MyRG --nsg-name MyNSG \
  --name AllowHTTPS --priority 100 --access Allow --protocol Tcp \
  --direction Inbound --destination-port-ranges 443
```
Rules are evaluated by **priority (lowest number first)**; the first matching rule wins.

## 3.3 VPN Gateway vs ExpressRoute

| Aspect | VPN Gateway | ExpressRoute |
|---|---|---|
| Connection | Over public internet (encrypted tunnel) | Private, dedicated physical connection via a connectivity provider |
| Latency/Reliability | Variable (internet-dependent) | Consistent, low-latency, SLA-backed |
| Cost | Cheaper | More expensive, but enterprise-grade |
| Use case | Small-medium businesses, dev/test hybrid connectivity | Large enterprises with heavy on-premises-to-cloud traffic |

## 3.4 Azure Bastion
Provides secure RDP/SSH access to VMs directly through the Azure Portal, without exposing the VM's public IP to the internet — eliminates the need for jump boxes with public IPs.

## 3.5 CDN (Content Delivery Network)
Caches static content (images, JS, CSS, videos) at edge locations worldwide, closer to users, reducing latency.

```bash
az cdn profile create --name MyCdnProfile --resource-group MyRG --sku Standard_Microsoft
az cdn endpoint create --name MyCdnEndpoint --profile-name MyCdnProfile \
  --resource-group MyRG --origin mystorageaccount.blob.core.windows.net
```

## 3.6 Traffic Manager vs Front Door

| Aspect | Traffic Manager | Front Door |
|---|---|---|
| Layer | DNS-level (Layer 4-ish, routes via DNS resolution) | Application layer (Layer 7, actual HTTP routing) |
| Failover speed | Slower (depends on DNS TTL/caching) | Faster (instant re-routing at HTTP layer) |
| Features | Simple global DNS routing | WAF, SSL offload, caching, path-based routing |

---

# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)

Sits in front of your APIs (including .NET Web APIs) to provide a managed gateway with:
- Rate limiting / throttling
- API key / subscription management
- Request/response transformation
- Developer portal for API consumers
- Versioning and caching

```bash
az apim create --name MyApim --resource-group MyRG --publisher-email admin@company.com --publisher-name "MyCompany" --sku-name Developer

az apim api import --resource-group MyRG --service-name MyApim \
  --path orders --api-id orders-api --specification-format OpenApi --specification-url https://myapp.azurewebsites.net/swagger/v1/swagger.json
```

**Policy example (rate limiting) in APIM:**
```xml
<inbound>
    <rate-limit calls="10" renewal-period="60" />
    <base />
</inbound>
```

### APIM vs Application Gateway vs Front Door

| Aspect | APIM | App Gateway | Front Door |
|---|---|---|---|
| Focus | API lifecycle management (versioning, keys, docs) | Regional web traffic load balancing + WAF | Global web traffic routing + WAF + CDN |
| Best for | Exposing/managing APIs for external developers | Load balancing within a region | Global apps needing fastest regional routing |

---

# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)

## 5.1 Logic Apps
Low-code/no-code workflow automation connecting different services (SaaS, Azure services, on-prem systems) via visual designer or JSON definitions.

```json
{
  "triggers": {
    "When_a_blob_is_added": { "type": "ApiConnection" }
  },
  "actions": {
    "Send_email": { "type": "ApiConnection" }
  }
}
```

### Logic Apps vs Azure Functions

| Aspect | Logic Apps | Azure Functions |
|---|---|---|
| Approach | Low-code, visual workflow designer | Code-first (C#, Python, etc.) |
| Best for | Connecting SaaS/business workflows (e.g., "when email arrives, save attachment to Blob") | Custom logic, computation, APIs |

## 5.2 Azure Data Factory (ETL/data pipelines)
Orchestrates moving and transforming data between sources (e.g., on-prem SQL → Azure SQL → Data Lake), often used alongside .NET-based reporting apps.

---

# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)

## 6.1 Availability Sets vs Availability Zones vs Regions

| Concept | Protects against | Scope |
|---|---|---|
| Availability Set | Hardware failure within one data center | Same data center, different fault/update domains |
| Availability Zone | Entire data center failure | Different physically separate data centers within a region |
| Region Pair | Regional disaster (natural disaster, major outage) | Two paired regions (e.g., data replicated across them) |

## 6.2 Azure Backup

```bash
az backup vault create --name MyVault --resource-group MyRG --location centralindia
az backup protection enable-for-vm --resource-group MyRG --vault-name MyVault \
  --vm MyVM --policy-name DefaultPolicy
```

## 6.3 Azure Site Recovery (ASR)
Replicates entire VMs/apps to a secondary region for disaster recovery, allowing failover with minimal downtime during a regional outage.

### Backup vs Site Recovery

| Aspect | Azure Backup | Azure Site Recovery |
|---|---|---|
| Purpose | Restore data/files from a point in time | Failover entire workloads to a different region during a disaster |
| RTO (Recovery Time) | Minutes to hours (restore process) | Minutes (near-continuous replication, quick failover) |

## 6.4 SLA & Uptime Targets
Azure publishes SLAs per service (e.g., 99.95% for App Service with multiple instances) — an important consideration when designing for high availability; combining Availability Zones + multiple regions increases achievable uptime.

---

# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)

Microsoft's 5 pillars for designing good cloud solutions:

| Pillar | Focus |
|---|---|
| Reliability | Can the system recover from failures and keep running? (redundancy, backups, failover) |
| Security | Is data/infrastructure protected? (Key Vault, RBAC, encryption, Managed Identity) |
| Cost Optimization | Are you paying only for what you need? (right-sizing, reserved instances, autoscaling) |
| Operational Excellence | Can you deploy/monitor/update efficiently? (CI/CD, Application Insights, IaC) |
| Performance Efficiency | Does the system scale and perform under load? (caching, autoscale, CDN, async patterns) |

**Common interview question:** *"How would you design a highly available .NET application on Azure?"*
> Suggested answer structure: App Service with multiple instances across Availability Zones → Azure SQL with geo-replication → Front Door for global routing/failover → Application Insights for monitoring → Key Vault + Managed Identity for secrets → Autoscale rules based on CPU/queue length.

---

# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)

| Service | Purpose |
|---|---|
| Azure SignalR Service | Managed real-time communication (WebSockets) for .NET SignalR apps, offloads connection scaling from your App Service |
| Azure Notification Hubs | Push notifications to mobile devices (iOS/Android) at scale |
| Azure Static Web Apps | Hosting for static frontends (React/Angular/Blazor WASM) + integrated API (Azure Functions) backend |
| Azure Spring Apps | Managed hosting for Java Spring Boot apps (less relevant for .NET but sometimes asked in mixed-stack teams) |
| Azure Cognitive Services / AI Services | Pre-built AI APIs (vision, language, speech) callable from .NET via SDK/REST |
| Azure Bot Service | Framework for building conversational bots, integrates with Bot Framework SDK (.NET) |
| Azure IoT Hub | Manages communication with IoT devices at scale |
| Azure Batch | Runs large-scale parallel/batch compute jobs |
| Azure Arc | Extends Azure management (policy, monitoring) to on-premises or other-cloud resources — "hybrid cloud" management |
| Azure Lighthouse | Lets service providers/MSPs manage multiple customer tenants from one place |

```csharp
// Azure SignalR Service integration example
builder.Services.AddSignalR().AddAzureSignalR(builder.Configuration["Azure:SignalR:ConnectionString"]);
```

---

# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)

## 9.1 Entra ID (Azure AD) vs Entra ID B2C

| Aspect | Entra ID | Entra ID B2C |
|---|---|---|
| Purpose | Internal employees/organizational identity | Customer-facing apps — external users sign up/sign in (social logins, custom policies) |
| Use case | Internal line-of-business .NET apps | Public-facing e-commerce/consumer apps |

## 9.2 OAuth 2.0 & OpenID Connect Flow (how Azure AD login actually works)

```
1. User clicks "Login" in .NET app
2. App redirects to https://login.microsoftonline.com/{tenant}/oauth2/authorize
3. User authenticates with Microsoft (username/password/MFA)
4. Microsoft redirects back to app with an authorization code
5. App exchanges code for an access token + ID token (server-to-server call)
6. App uses the access token to call protected APIs (e.g., Microsoft Graph, your own API)
```

```csharp
// Calling a protected downstream API with the acquired token
[Authorize]
[RequiredScope("Orders.Read")]
public class OrdersController : ControllerBase
{
    [HttpGet]
    public IActionResult Get() => Ok("Protected data");
}
```

## 9.3 Conditional Access
Policies that require extra conditions before granting access — e.g., "require MFA if logging in from outside India" or "block access from non-compliant devices."

---

# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)

| Model | Description |
|---|---|
| Pay-As-You-Go | Standard, pay only for what's used, no upfront commitment |
| Reserved Instances | Commit 1 or 3 years upfront for VM/DB usage, saves up to ~40-60% |
| Spot VMs | Use unused Azure capacity at steep discount, but can be evicted anytime — good for batch/non-critical workloads |
| Azure Hybrid Benefit | Use existing on-prem Windows Server/SQL Server licenses to reduce Azure VM/SQL costs |

---

# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)

## 11.1 Azure Monitor Components

| Component | Purpose |
|---|---|
| Metrics | Numerical time-series data (CPU %, request count) |
| Logs (Log Analytics) | Detailed structured/unstructured event data, queried via KQL |
| Alerts | Trigger actions (email, SMS, webhook, auto-scale) when a condition is met |
| Action Groups | Defines WHO/WHAT gets notified when an alert fires |
| Dashboards / Workbooks | Visualize metrics and logs together |

```bash
az monitor metrics alert create --name HighCpuAlert --resource-group MyRG \
  --scopes /subscriptions/xxxx/resourceGroups/MyRG/providers/Microsoft.Web/sites/MyDotNetApp \
  --condition "avg Percentage CPU > 80" --action myActionGroup
```

## 11.2 Health Checks in .NET + Azure

```csharp
builder.Services.AddHealthChecks()
    .AddSqlServer(builder.Configuration.GetConnectionString("AzureSqlConnection"))
    .AddAzureBlobStorage(builder.Configuration["AzureStorage:ConnectionString"]);

app.MapHealthChecks("/health");
```
App Service / AKS / Front Door can use this `/health` endpoint to automatically detect and route around unhealthy instances.

---

# Azure Advanced Reference Part 2 — Governance, Networking & DR (Claude)

**Scenario: Design a scalable e-commerce .NET backend on Azure**

```
1. Front Door - global entry point, SSL, WAF, routes to nearest healthy region
2. App Service (multiple instances, Availability Zone enabled) - hosts ASP.NET Core Web API
3. Azure SQL Database (with read replicas / geo-replication) - transactional order data
4. Azure Cosmos DB - product catalog (high-read, globally distributed)
5. Azure Cache for Redis - session/cache layer to reduce DB load
6. Azure Service Bus - decouples order placement from inventory/payment processing
7. Azure Functions - triggered by Service Bus messages for async processing (e.g., send confirmation email)
8. Azure Key Vault + Managed Identity - all secrets/connection strings, no hardcoded credentials
9. Application Insights + Log Analytics - full observability
10. Azure DevOps / GitHub Actions - CI/CD with staging slots and blue-green deployment
11. Azure Policy + RBAC - governance and access control across the subscription
```

**Why this structure impresses interviewers:** It demonstrates understanding of scalability (multiple instances + caching), resilience (geo-replication, Service Bus decoupling), security (Key Vault + Managed Identity), and observability (App Insights) — all tied together, not just a list of services.

---

## Final Notes

- Azure is vast — no one memorizes every service. Interviewers care more about **why you'd pick one service over another for a scenario** than raw memorization.
- Always tie an Azure service back to a **.NET code example** when possible — it shows practical, not just theoretical, knowledge.
- If asked "have you used Azure in production," be ready to describe **one real architecture decision** you made and why (even from a personal/learning project if you lack direct production experience).

<!-- examples:start -->
## More examples & practice

The note names Azure Policy, NSGs, APIM, alerts and health checks, but shows only one-line commands for them. These examples show complete, working versions you can adapt.

### Example 1 — A custom Azure Policy that blocks resources outside approved regions
You want nobody in the subscription to create resources outside India. A policy definition holds the rule, and an assignment applies it to a scope with parameter values.
`rules.json` holds the rule:
```json
{
  "if": {
    "not": { "field": "location", "in": "[parameters('allowedLocations')]" }
  },
  "then": { "effect": "deny" }
}
```
`params.json` declares the parameter:
```json
{
  "allowedLocations": {
    "type": "Array",
    "metadata": { "displayName": "Allowed locations", "strongType": "location" }
  }
}
```
```bash
az policy definition create --name allowed-locations --display-name "Allowed locations" \
  --mode Indexed --rules rules.json --params params.json

az policy assignment create --name india-only --policy allowed-locations \
  --scope /subscriptions/<subscription-id> \
  --params '{ "allowedLocations": { "value": ["centralindia", "southindia"] } }'

# Try to break the rule
az storage account create -n stdemo12345 -g MyRG -l eastus --sku Standard_LRS
```
```text
(RequestDisallowedByPolicy) Resource 'stdemo12345' was disallowed by policy.
Policy: allowed-locations, Assignment: india-only
```
**Why it matters:** Policy checks every create request at ARM, so the rule holds for the Portal, CLI, Bicep and SDKs alike. RBAC would only have said who may create.

### Example 2 — NSG rules and priority order in Bicep
The note says the lowest priority number wins. Here an NSG allows HTTPS from the internet and then denies all other inbound traffic with a higher number.
```bicep
param location string = resourceGroup().location

resource nsg 'Microsoft.Network/networkSecurityGroups@2023-09-01' = {
  name: 'nsg-web'
  location: location
  properties: {
    securityRules: [
      {
        name: 'AllowHTTPS'
        properties: {
          priority: 100
          direction: 'Inbound'
          access: 'Allow'
          protocol: 'Tcp'
          sourceAddressPrefix: 'Internet'
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRange: '443'
        }
      }
      {
        name: 'DenyAllInbound'
        properties: {
          priority: 4000
          direction: 'Inbound'
          access: 'Deny'
          protocol: '*'
          sourceAddressPrefix: '*'
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRange: '*'
        }
      }
    ]
  }
}
```
| Packet | Rules checked in order | Result |
|---|---|---|
| TCP 443 from internet | 100 AllowHTTPS matches | Allowed |
| TCP 3389 from internet | 100 no match, 4000 DenyAllInbound matches | Denied |

**Why it matters:** Evaluation stops at the first match, so put specific allows at low numbers and the catch-all deny at a high number.

### Example 3 — An APIM policy with per-client rate limiting
`rate-limit` in the note counts calls for the whole subscription. Usually you want a limit per client IP, plus a cleaned-up response header.
```xml
<policies>
    <inbound>
        <base />
        <!-- 10 calls per 60 seconds for each caller IP -->
        <rate-limit-by-key calls="10"
                           renewal-period="60"
                           counter-key="@(context.Request.IpAddress)" />
        <set-header name="X-Request-Source" exists-action="override">
            <value>apim-gateway</value>
        </set-header>
    </inbound>
    <backend>
        <base />
    </backend>
    <outbound>
        <base />
        <set-header name="X-Powered-By" exists-action="delete" />
    </outbound>
    <on-error>
        <base />
    </on-error>
</policies>
```
When the 11th call arrives in the same minute, APIM answers without touching your backend:
```text
HTTP/1.1 429 Too Many Requests
Retry-After: 42
```
**Why it matters:** The gateway absorbs abusive traffic, so your .NET API never sees it.

### Example 4 — Alerting on high CPU with an action group
The note's alert command needs an action group that already exists. This sets up both parts and uses the App Service plan metric `CpuPercentage`.
```bash
# 1. WHO gets notified
az monitor action-group create --name ag-oncall --resource-group MyRG \
  --short-name oncall --action email admin admin@company.com

# 2. WHEN to notify (scope is the App Service plan)
PLAN_ID=$(az appservice plan show -n MyPlan -g MyRG --query id -o tsv)

az monitor metrics alert create --name HighCpuAlert --resource-group MyRG \
  --scopes $PLAN_ID \
  --condition "avg CpuPercentage > 80" \
  --window-size 5m --evaluation-frequency 1m \
  --action ag-oncall
```
Then look at the matching request failures in Log Analytics with KQL:
```text
requests
| where success == false and timestamp > ago(1h)
| summarize failures = count() by resultCode
| order by failures desc
```
> [!TIP]
> `Percentage CPU` is a virtual machine metric. App Service and its plan use `CpuPercentage`, so check the metric name for each resource type.

**Why it matters:** An alert rule only says when. The action group says who and how, and one group can serve many alerts.

### Example 5 — Separate liveness and readiness health checks
The note maps one `/health` endpoint. In practice App Service and Front Door should not remove an instance just because SQL is slow, so split cheap and deep checks.
```csharp
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.Extensions.Diagnostics.HealthChecks;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddHealthChecks()
    // "live" = is the process up at all? No dependencies.
    .AddCheck("self", () => HealthCheckResult.Healthy(), tags: new[] { "live" })
    // "ready" = can we serve real traffic? Needs SQL (AspNetCore.HealthChecks.SqlServer).
    .AddSqlServer(builder.Configuration.GetConnectionString("AzureSqlConnection")!,
                  name: "sql", tags: new[] { "ready" });

var app = builder.Build();

app.MapHealthChecks("/health/live", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("live")
});
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready")
});

app.Run();
```
```text
GET /health/live   -> 200 Healthy
GET /health/ready  -> 503 Unhealthy   (SQL unreachable)
```
**Why it matters:** Point the load balancer probe at `/health/ready` and the restart probe at `/health/live`, so a database outage does not cause restart loops.

### Practice
1. Write the Azure CLI command that assigns the Reader role to `user@company.com` on a single resource group named `MyRG`.
   **Answer:** `az role assignment create --assignee user@company.com --role Reader --scope /subscriptions/<sub-id>/resourceGroups/MyRG`
2. In Example 2, you add a rule `AllowAdmin` with priority 4500 that allows port 22. Will SSH work? Why?
   **Answer:** No. The deny rule at priority 4000 matches first and stops evaluation. Give the allow rule a number below 4000.
3. Change the APIM policy so each signed-in user is limited, not each IP.
   **Answer:** Use `counter-key="@(context.Subscription.Id)"` (per APIM subscription key) or the user identity claim from the validated JWT.
<!-- examples:end -->
