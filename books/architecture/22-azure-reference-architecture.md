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
    C->>A: POST /orders (JWT)
    A->>A: Validate token, rate limit
    A->>O: Forward with correlation id
    O->>S: Insert order + outbox row (one transaction)
    O-->>A: 202 Accepted
    A-->>C: 202 Accepted
    O->>B: Outbox relay publishes OrderPlaced
    B->>W: Deliver OrderPlaced
    W->>K: Write fulfilment document
```

The API commits to SQL and an outbox row atomically, replies fast and lets asynchronous workers do the heavy lifting. Failures retry through Service Bus, with a dead-letter queue as the safety net.

**How it flows — edge to worker with failure paths**

```mermaid
flowchart LR
  subgraph EDGE["Edge and gateway"]
    FD["Front Door + WAF<br/>TLS, OWASP rules"]:::step --> APIM{"APIM policies<br/>JWT, rate limit ok?"}:::logic
  end
  C["Client<br/>POST /orders"]:::input --> FD
  APIM -->|no| R4["401 or 429<br/>rejected at edge"]:::warn
  APIM -->|yes| API["Orders API<br/>App Service, correlation id"]:::step
  subgraph CORE["Backend"]
    API --> TX[("Azure SQL<br/>order and outbox, one tx")]:::data
    TX --> RL["Outbox relay<br/>publish OrderPlaced"]:::step
    RL --> SB["Service Bus<br/>topic, dedup, DLQ"]:::data
    SB --> WK["Function worker<br/>idempotent"]:::step
    WK -->|5 failures| DLQ["Dead-letter queue<br/>alert"]:::warn
    WK --> CO[("Cosmos DB<br/>fulfilment document")]:::data
  end
  API --> ACC["202 Accepted<br/>returned to client"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Bad or excessive requests stop at the edge. Accepted ones are stored with an outbox row, acknowledged immediately, and finished by workers, with the dead-letter queue catching repeated failures.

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

**How it flows — passwordless access with managed identity**

```mermaid
flowchart LR
  APP["Orders API<br/>no secrets in config"]:::input --> DAC["DefaultAzureCredential<br/>managed identity in Azure"]:::step
  DAC --> IMDS["Identity endpoint<br/>request token for resource"]:::step
  IMDS --> ENTRA["Microsoft Entra ID<br/>issues short-lived JWT"]:::logic
  ENTRA --> CALL["Call Service Bus or Key Vault<br/>Authorization: Bearer token"]:::step
  CALL --> RBAC{"RBAC role assigned?<br/>Data Sender, Secrets User"}:::logic
  RBAC -->|yes| OK["Operation allowed<br/>least privilege"]:::output
  RBAC -->|no| DENY["403 Forbidden<br/>add role assignment"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The application never holds a password. It asks Azure for a short-lived token for its identity, and the target service checks that identity's role assignment before allowing the call.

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

## Going deeper

### Identity, RBAC and private endpoint in Bicep
The chapter names the roles; this module wires an API's managed identity to Service Bus and Key Vault with no keys, and places the namespace behind a private endpoint.

```bicep
param location string = resourceGroup().location
param env string
param subnetId string
param privateDnsZoneId string

resource id 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-orders-${env}'
  location: location
}

resource sb 'Microsoft.ServiceBus/namespaces@2024-01-01' existing = { name: 'sb-orders-${env}' }
resource kv 'Microsoft.KeyVault/vaults@2023-07-01' existing = { name: 'kv-orders-${env}' }

var sbSender = '69a216fc-b8fb-44d8-bc22-1f3c2cd27a39'    // Azure Service Bus Data Sender
var kvSecretsUser = '4633458b-17de-408a-b874-0445c86b69e6' // Key Vault Secrets User

resource sbRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: sb
  name: guid(sb.id, id.id, sbSender)
  properties: {
    principalId: id.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', sbSender)
  }
}

resource kvRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: kv
  name: guid(kv.id, id.id, kvSecretsUser)
  properties: {
    principalId: id.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', kvSecretsUser)
  }
}

resource pe 'Microsoft.Network/privateEndpoints@2023-11-01' = {
  name: 'pe-sb-${env}'
  location: location
  properties: {
    subnet: { id: subnetId }
    privateLinkServiceConnections: [{
      name: 'sb'
      properties: { privateLinkServiceId: sb.id, groupIds: ['namespace'] }
    }]
  }
}

resource dns 'Microsoft.Network/privateEndpoints/privateDnsZoneGroups@2023-11-01' = {
  parent: pe
  name: 'default'
  properties: { privateDnsZoneConfigs: [{ name: 'sb', properties: { privateDnsZoneId: privateDnsZoneId } }] }
}
```

Role assignments need a deterministic `guid()` name so redeployments are idempotent. Remember the private DNS zone (`privatelink.servicebus.windows.net`) linked to the VNet; a private endpoint without correct DNS is the most common cause of "connection timed out" after locking down a namespace.

### Passwordless application settings
```bash
# Function app: identity-based connection to Service Bus (no connection string)
az functionapp config appsettings set -g rg-orders -n func-orders-prod --settings \
  ServiceBusConnection__fullyQualifiedNamespace=sb-orders-prod.servicebus.windows.net \
  ServiceBusConnection__credential=managedidentity \
  ServiceBusConnection__clientId=<user-assigned-identity-client-id> \
  PartnerApiKey="@Microsoft.KeyVault(SecretUri=https://kv-orders-prod.vault.azure.net/secrets/partner-api-key/)"
```

```python
# FastAPI on App Service: Azure SQL via Entra token, no password
import struct, pyodbc
from azure.identity import ManagedIdentityCredential

def connect():
    token = ManagedIdentityCredential(client_id=CLIENT_ID).get_token("https://database.windows.net/.default").token
    raw = token.encode("utf-16-le")
    packed = struct.pack(f"<I{len(raw)}s", len(raw), raw)
    return pyodbc.connect(CONN_STR_NO_PWD, attrs_before={1256: packed})   # SQL_COPT_SS_ACCESS_TOKEN
```

```sql
-- once, by an Entra admin: map the identity to a least-privilege database user
CREATE USER [id-orders-prod] FROM EXTERNAL PROVIDER;
ALTER ROLE db_datareader ADD MEMBER [id-orders-prod];
ALTER ROLE db_datawriter ADD MEMBER [id-orders-prod];
```

### CI/CD with OIDC federation
```yaml
permissions: { id-token: write, contents: read }
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production                 # approval gate and scoped federated credential
    steps:
      - uses: actions/checkout@v4
      - uses: azure/login@v2
        with:
          client-id: ${{ vars.AZURE_CLIENT_ID }}
          tenant-id: ${{ vars.AZURE_TENANT_ID }}
          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
      - run: az deployment group what-if -g rg-orders-prod -f infra/main.bicep -p env=prod
      - run: az deployment group create  -g rg-orders-prod -f infra/main.bicep -p env=prod
```
Run `what-if` in the pull request and `create` only after approval. The federated credential trusts one repository, one environment and one branch, so a forked workflow cannot deploy.

### Choosing compute, step by step
| Question | Answer | Choose |
|---|---|---|
| Is it event-triggered glue with spiky load? | Yes | Functions (Flex Consumption) |
| Always-on web API, team wants simplicity, slots | Yes | App Service (P1v3 or higher for zones) |
| Many small services, scale to zero, KEDA, Dapr | Yes | Container Apps |
| Need custom operators, service mesh, GPU pools, strict control | Yes | AKS |
| Legacy VM-bound software | Yes | VM Scale Sets, plan a path off |

### Multi-region options
```mermaid
flowchart TD
    FD["Front Door"] --> R1["Region A: active"]
    FD -.->|"failover"| R2["Region B: warm standby"]
    R1 --> SQL1[("SQL primary")]
    R2 --> SQL2[("SQL geo-replica")]
    SQL1 -. "async replication" .-> SQL2
    R1 --> SB1["Service Bus Premium: geo-DR pair"]
    R2 --> SB2["Secondary namespace"]
```

| Pattern | RTO | RPO | Relative cost | Notes |
|---|---|---|---|---|
| Backup and restore only | Hours | Up to 24 h or last backup | 1x | Cheapest, restore tested quarterly |
| Active-passive, cold or pilot light | 30 to 60 min | Seconds to minutes | 1.3x | Data replicated, compute scaled up on failover |
| Active-passive, warm standby | Minutes | Seconds | 1.7x | Front Door health-probe failover |
| Active-active | Near zero | Near zero (with conflict rules) | 2x or more | Cosmos multi-region writes, idempotent operations required |

Azure SQL auto-failover groups give a read-write listener endpoint that follows the primary, so connection strings do not change. Service Bus geo-disaster recovery replicates *metadata* only, not messages; plan for in-flight messages to be redelivered or lost, which is another reason for outbox and idempotency.

### Failure scenarios, step by step
**How it flows — regional failover**

```mermaid
flowchart LR
  PR["Front Door health probes<br/>Region A /health/ready"]:::input --> F{"3 failures<br/>in 30 s?"}:::logic
  F -->|no| A["Keep routing to Region A"]:::output
  F -->|yes| SH["Shift traffic<br/>to Region B warm standby"]:::step
  SH --> FG["SQL failover group<br/>promote geo-replica"]:::step
  FG --> OB["Relay unsent outbox rows<br/>from promoted replica"]:::step
  OB --> DD["Consumers dedupe replays<br/>idempotent"]:::logic
  DD --> RT["Service restored<br/>measure RTO and RPO"]:::output
  FG -->|replication lag| LOSS["Recent writes may be lost<br/>RPO seconds"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Health probes detect the outage, traffic and the database move to the standby region, and unsent outbox rows are relayed again. Idempotent consumers make the replays harmless, while asynchronous replication sets the data-loss window.

1. **Primary region outage.** Front Door probes fail three times in 30 seconds and shift traffic; the SQL failover group fails over (grace period typically 1 hour for automatic, or trigger manually for lower RTO); the outbox rows committed before failure but unsent are relayed from the replica after promotion; consumers dedupe replays.
2. **Cosmos DB 429s during a launch.** Autoscale lifts RUs up to max; beyond that the SDK retries with the server-provided backoff. Alert on normalized RU above 80 percent and raise max throughput or fix the hot partition.
3. **Key Vault throttled or unavailable.** Resolve secrets at startup and cache them; Key Vault references re-resolve periodically, and an outage should not take running instances down.
4. **Bad deployment.** Slot swap back (seconds) or Container Apps revision traffic split to the previous revision; database changes follow expand and contract so rollback is safe.
5. **APIM misconfiguration blocks all traffic.** Policies are in source control with what-if and staged rollout; keep a break-glass route that bypasses APIM only for operators.

### Numbers and rules of thumb
- Composite SLA: a request that needs Front Door (99.99), APIM Standard v2 (99.95), App Service (99.95), SQL (99.99) and Service Bus Premium (99.9) is roughly 99.78 percent as a serial chain, about 1 hour 35 minutes of downtime per year; asynchronous paths and caches improve the effective figure.
- Zone redundancy typically adds 20 to 30 percent to compute cost and is the cheapest large reliability gain.
- APIM Consumption suits spiky, low-volume APIs; Standard v2 or Premium when you need VNet, multi-region or high throughput.
- Service Bus Premium messaging unit: dedicated capacity, roughly 1 to 4 MU covers most mid-size systems; Standard is fine until you need private endpoints, geo-DR or large messages.
- Telemetry often reaches 15 to 30 percent of an Azure bill; sample traces (5 to 20 percent for healthy traffic) and keep 100 percent of errors.

### Well-Architected review in practice
| Pillar | One question to ask | Example finding |
|---|---|---|
| Reliability | What is the RTO of each tier, and have we tested it? | Restore never rehearsed |
| Security | Is any data service reachable from the internet? | Public network access on Storage |
| Cost | Which resources are idle outside business hours? | Premium plan used by dev environments |
| Operations | Can I deploy and roll back without portal clicks? | Hand-edited APIM policy |
| Performance | What is our p95 and which dependency dominates it? | Cross-partition Cosmos query on the hot path |

### Senior-interview angles
- "Walk me through a request end to end and where each failure is handled." Use the sequence in this chapter and name timeout, retry, outbox, DLQ and probe at each hop.
- "Why APIM and Front Door both?" Front Door is global edge, WAF and failover; APIM is the per-API policy and product layer. Some teams skip one for small systems.
- "How do you keep dev and prod identical?" Same Bicep modules with parameter files, separate subscriptions, policy-enforced tags and SKUs.
- "How do you prove your DR works?" Scheduled game days using Chaos Studio and a documented failover runbook with measured RTO and RPO.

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

Q: After disabling public network access on a Service Bus namespace and adding a private endpoint, connections time out. What is the most likely cause?
- [ ] Managed identity does not work with private endpoints
- [x] The private DNS zone is missing or not linked to the VNet, so the name still resolves to the public address
- [ ] Service Bus does not support TLS

Why: A private endpoint only works when the namespace hostname resolves to its private IP through a linked private DNS zone.

Q: What does Azure Service Bus geo-disaster recovery replicate?
- [ ] All messages in queues
- [x] Namespace metadata such as entities and configuration, not the messages themselves
- [ ] Only the dead-letter queues

Why: In-flight messages are not copied, so designs need outbox and idempotent consumers to recover after failover.
