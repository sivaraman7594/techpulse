<!-- part: Cloud and Operations -->
# Azure Reference Architecture
> A practical blueprint combining API Management, Functions or App Service, Service Bus, SQL and Cosmos DB, Key Vault and Application Insights into a secure, observable cloud application.

## Why a reference architecture
A reference architecture is a proven starting template: the components, how they connect and the reasoning behind each choice. It is not a mandate. This chapter assembles a typical Azure line-of-business or SaaS back end from services that map directly onto the patterns in earlier chapters: gateway and BFF (Chapter 20), messaging and outbox (Chapters 16 and 18), database per service (Chapter 21), resiliency (Chapter 19), and soon security and observability (Chapters 23 and 24). The Azure Well-Architected Framework organises review around five pillars: reliability, security, cost optimisation, operational excellence and performance efficiency. Use them as a checklist.

```mermaid
flowchart LR
    U["Users and clients"] --> FD["Front Door + WAF"]
    FD --> APIM["API Management"]
    APIM --> APP["App Service: Orders API"]
    APIM --> FN["Functions: lightweight APIs"]
    APP --> SB["Service Bus"]
    SB --> FW["Functions: workers"]
    APP --> SQL[("Azure SQL")]
    FW --> COS[("Cosmos DB")]
    APP -.secrets.-> KV["Key Vault"]
    APP -.telemetry.-> AI["Application Insights"]
    FW -.telemetry.-> AI
```

## The components and their roles
**Azure Front Door with WAF (edge):** global entry point, TLS termination, CDN caching, a web application firewall against OWASP threats, DDoS protection and routing across regions. Use Application Gateway instead for regional deployments inside a virtual network.

**Azure API Management (APIM):** the API gateway. It validates JWTs (Microsoft Entra ID), enforces rate limits and quotas, transforms requests, caches responses, versions APIs, applies IP filters, hosts a developer portal and emits analytics. Policies are XML snippets applied at global, product, API or operation scope. Backends are not exposed directly; they accept traffic only from APIM or Front Door.

```xml
<inbound>
  <validate-jwt header-name="Authorization" failed-validation-httpcode="401">
    <openid-config url="https://login.microsoftonline.com/{tenant}/v2.0/.well-known/openid-configuration" />
    <audiences><audience>api://orders</audience></audiences>
  </validate-jwt>
  <rate-limit-by-key calls="100" renewal-period="60"
                     counter-key="@(context.Subscription.Id)" />
  <set-header name="x-correlation-id" exists-action="skip">
    <value>@(Guid.NewGuid().ToString())</value>
  </set-header>
</inbound>
```

**Compute: App Service, Container Apps or Functions.** Choose by workload:
- **App Service:** managed web hosting for always-on APIs and web apps; deployment slots for zero-downtime releases; autoscale; simple.
- **Azure Functions:** event-driven code with triggers and bindings (HTTP, Service Bus, Timer, Blob, Cosmos change feed); scale to zero on consumption or flex plans; Durable Functions for orchestration and sagas.
- **Container Apps:** containers with KEDA scaling and Dapr, for microservices without managing Kubernetes. AKS is for teams needing full Kubernetes control.

Typical split: the synchronous API runs on App Service or Container Apps; asynchronous workers run on Functions triggered by Service Bus.

**Azure Service Bus (messaging):** queues and topics with dead-lettering, sessions, duplicate detection, scheduled delivery and transactions. It carries commands and domain or integration events between services and enables load levelling, competing consumers and sagas. Event Grid handles reactive events from Azure resources; Event Hubs handles high-volume telemetry and streaming.

**Data stores:**
- **Azure SQL Database:** relational, transactional core data (orders, billing). Choose serverless for variable load, Hyperscale for very large data, geo-replication for DR.
- **Cosmos DB:** globally distributed document store for catalogues, profiles, session and event data; tunable consistency; partition key design is critical; the change feed drives projections and integration.
- **Azure Cache for Redis:** cache-aside and session store.
- **Blob Storage:** files, exports, claim-check payloads.
- **Azure AI Search:** full-text and vector search.

**Key Vault:** secrets, keys and certificates, accessed via **managed identity** so no credentials appear in code or configuration (Chapter 23).

**Application Insights (with Log Analytics and Azure Monitor):** logs, metrics, distributed traces, availability tests and alerts; instrumented via OpenTelemetry (Chapter 24).

## A request flow
```mermaid
sequenceDiagram
    participant C as Client
    participant A as API Management
    participant O as Orders API (App Service)
    participant S as Azure SQL
    participant B as Service Bus
    participant W as Worker (Function)
    participant K as Cosmos DB
    C->>A: "POST /orders (JWT)"
    A->>A: "Validate token, rate limit"
    A->>O: "Forward with correlation id"
    O->>S: "Insert order + outbox row (one transaction)"
    O-->>A: "202 Accepted"
    A-->>C: "202 Accepted"
    O->>B: "Outbox relay publishes OrderPlaced"
    B->>W: "Deliver OrderPlaced"
    W->>K: "Write fulfilment document"
```

The API commits to SQL and an outbox row atomically, replies fast and lets asynchronous workers do the heavy lifting. Failures retry through Service Bus, with a dead-letter queue as the safety net.

## Wiring it securely: managed identity
Each compute resource has a **system-assigned or user-assigned managed identity** in Microsoft Entra ID. Grant that identity least-privilege roles on resources (Azure RBAC): `Azure Service Bus Data Sender`, `Key Vault Secrets User`, `Cosmos DB Built-in Data Contributor`. No connection strings or keys are required for Service Bus, Storage, Key Vault, Cosmos DB and Azure SQL (Entra authentication).

```csharp
var credential = new DefaultAzureCredential();       // managed identity in Azure, dev login locally
var sbClient = new ServiceBusClient("myns.servicebus.windows.net", credential);
var sender = sbClient.CreateSender("orders");

var kv = new SecretClient(new Uri("https://myvault.vault.azure.net/"), credential);
KeyVaultSecret secret = await kv.GetSecretAsync("partner-api-key");
```

```python
from azure.identity import DefaultAzureCredential
from azure.servicebus import ServiceBusClient

cred = DefaultAzureCredential()
client = ServiceBusClient("myns.servicebus.windows.net", credential=cred)
```

Use **Key Vault references** in App Service and Functions app settings (`@Microsoft.KeyVault(SecretUri=...)`) for the few secrets that remain, such as third-party keys.

## Network and environment design
- **Private endpoints** and **VNet integration** keep traffic to SQL, Cosmos DB, Key Vault and Service Bus on the Microsoft backbone; disable public network access on data services.
- **Subnets and NSGs** segment tiers; APIM runs in internal mode or behind Front Door with backend access restrictions.
- **Environments:** separate subscriptions (or at least resource groups) for dev, test and production. Use landing zones, management groups and Azure Policy for governance at scale.
- **Infrastructure as code:** Bicep or Terraform, deployed by GitHub Actions or Azure DevOps pipelines with OIDC federation (no stored credentials). Every environment is reproducible from code.
- **Deployment:** blue-green or slot swaps for App Service, revisions for Container Apps, feature flags (Azure App Configuration) for progressive delivery.

```bicep
resource sb 'Microsoft.ServiceBus/namespaces@2024-01-01' = {
  name: 'sb-orders-${env}'
  location: location
  sku: { name: 'Premium', tier: 'Premium' }
  properties: { publicNetworkAccess: 'Disabled' }
}
```

## Reliability and scale
- **Availability zones** for App Service, SQL, Service Bus Premium and Cosmos DB provide zone redundancy.
- **Multi-region:** active-passive with Front Door failover (cheaper) or active-active with Cosmos DB multi-region writes (complex, needs conflict handling). Define **RTO and RPO** first and design to them.
- **Backups and DR:** SQL point-in-time restore and geo-restore or failover groups; test restores regularly.
- **Autoscale** on CPU, request rate or queue length; Functions and Container Apps scale on messages.
- **Resilience policies** in code (retry, circuit breaker, timeouts) complement platform redundancy.
- **Throttling awareness:** Cosmos RU limits (429), Service Bus quotas and SQL DTU or vCore limits need backoff and capacity monitoring.

## Cost and operations
- Pick tiers deliberately: serverless and consumption for spiky load, reserved capacity or savings plans for steady load.
- Tag resources by owner and cost centre; use Cost Management budgets and alerts.
- Application Insights sampling and Log Analytics retention and table plans control telemetry cost, often a surprising line item.
- Right-size Cosmos RUs with autoscale; avoid cross-partition queries.
- Runbooks, alerts tied to SLOs, and on-call processes complete operational excellence.

## Variations
- **Simple:** Static Web App + Functions + Cosmos DB for small apps.
- **Enterprise integration:** APIM + Logic Apps + Service Bus + legacy connectors.
- **Microservices:** Container Apps or AKS + Dapr + Service Bus + per-service data.
- **Data and AI:** Event Hubs + Fabric or Synapse + Azure OpenAI and AI Search behind APIM for governed access.

**Real-world example.** A B2B SaaS vendor exposes a public API via APIM with subscription keys and Entra ID tokens. Orders run in App Service with Azure SQL; asynchronous provisioning runs in Functions off Service Bus; customer configuration lives in Cosmos DB partitioned by tenant ID; secrets come from Key Vault through managed identity; and Application Insights traces each request across APIM, the API and workers using a shared correlation ID. The whole environment is deployed from Bicep, and a second region is kept warm for disaster recovery.

## Key points
- Front Door plus WAF handles the edge; APIM is the policy-enforcing API gateway.
- Run synchronous APIs on App Service or Container Apps and asynchronous workers on Functions.
- Service Bus provides durable messaging for commands, events, load levelling and sagas.
- Use SQL for transactional core data, Cosmos DB for scale-out documents, Redis for caching.
- Managed identity with RBAC removes stored credentials; Key Vault holds the remaining secrets.
- Private endpoints and disabled public access protect data services.
- Application Insights with OpenTelemetry delivers logs, metrics and traces.
- Define RTO and RPO before choosing multi-region patterns; deploy everything with IaC.

## Quiz
Q: What is the primary role of Azure API Management in this architecture?
- [ ] Storing relational data
- [x] Acting as the API gateway that enforces authentication, rate limits and routing policies
- [ ] Running background jobs

Why: APIM applies cross-cutting policies in front of backend services.

Q: Why use a managed identity?
- [ ] To speed up SQL queries
- [x] To let Azure resources authenticate to others without stored credentials
- [ ] To replace Key Vault entirely

Why: Entra-issued identities and RBAC remove passwords and keys from code and config.

Q: Which service is best for durable, decoupled commands with dead-lettering and sessions?
- [ ] Azure Cache for Redis
- [x] Azure Service Bus
- [ ] Blob Storage

Why: Service Bus provides queues and topics with enterprise messaging features.

Q: What should be defined before designing multi-region disaster recovery?
- [ ] The logo colour
- [ ] The number of developers
- [x] The recovery time objective (RTO) and recovery point objective (RPO)

Why: These targets drive how much redundancy and cost the design needs.
