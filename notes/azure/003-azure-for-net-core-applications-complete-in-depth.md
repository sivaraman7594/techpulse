<!-- part: Azure for .NET Core Applications -->
# Azure for .NET Core Applications — Hosting, Identity, Data, Messaging & CI/CD (Grok)
> From your notes · Azure · Grok · updated 7 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> An end-to-end reference for running ASP.NET Core on Azure: hosting, data, identity, security, networking, messaging, monitoring, CI/CD and failure handling. The central idea is that the app runs on a managed host and reaches every other service through Managed Identity and the Azure SDK's TokenCredential.

```mermaid
flowchart TD
    U["Users"] -->|"HTTPS"| FD["Front Door / App Gateway"]
    FD --> H["App Service / Container Apps / AKS"]
    H -->|"Managed Identity"| SQL["Azure SQL"]
    H --> RED["Redis cache"]
    H --> KV["Key Vault"]
    H --> SB["Service Bus"]
    H --> AI["Application Insights"]
```

### Key points
- **Hosting choice** - App Service for web apps, Functions for events, Container Apps or AKS for containers.
- **TokenCredential** - nearly every Azure SDK client accepts it, so one auth pattern covers all services.
- **DefaultAzureCredential** - uses developer login locally and Managed Identity in Azure.
- **Managed Identity** - removes connection-string secrets for SQL, Storage, Key Vault and Service Bus.
- **Key Vault** - holds what cannot be avoided; load it into configuration at startup.
- **Networking** - Private Endpoints and VNet integration keep traffic off the public internet.
- **Messaging** - Service Bus for reliable commands, Event Grid for events.
- **Monitoring** - Application Insights with OpenTelemetry for traces, metrics and logs.
- **CI/CD** - GitHub Actions or Azure DevOps deploying with OIDC, not stored secrets.

### Quick example
```csharp
using Azure.Identity;
using Azure.Security.KeyVault.Secrets;

var credential = new DefaultAzureCredential();
var client = new SecretClient(new Uri("https://my-vault.vault.azure.net/"), credential);
KeyVaultSecret secret = await client.GetSecretAsync("DbPassword");
Console.WriteLine(secret.Name);
// DbPassword
```

> [!TIP]
> Reuse a single credential instance (register it as a singleton) because creating DefaultAzureCredential per request is slow and can cause token throttling.
<!-- visual:end -->

## Azure for .NET Core Applications — Complete In-Depth Guide

**End-to-End Reference covering Hosting, Connections, Data, Identity, Security, Networking, Messaging, Monitoring, CI/CD, Challenges, Resolutions, Scenarios and Alternatives**

*Practical production-focused material for ASP.NET Core / .NET 6 / .NET 8 / .NET 9 / .NET 10 (2026)*

---

## 1. Introduction & Cloud Architecture for .NET

### 1.1 Why Azure for .NET Core?

ASP.NET Core was designed from the ground up for cloud hosting. Microsoft maintains first-class support for every current and LTS .NET version on Azure App Service, Azure Functions, Container Apps and AKS. The Azure SDK for .NET is official, actively maintained and follows consistent patterns across almost every service.

Key advantages:

- **Runtime alignment** — Azure App Service and Functions receive .NET runtime updates coordinated with the .NET team.
- **Identity integration** — Microsoft Entra ID (formerly Azure AD) and Managed Identity eliminate most secrets.
- **SDK consistency** — Almost every service client accepts a `TokenCredential`. Once you learn one pattern, you know the rest.
- **Tooling** — Visual Studio, VS Code, Azure CLI, Bicep, Terraform, GitHub Actions and Azure DevOps all have deep Azure + .NET support.
- **Compliance & regions** — Global footprint with strong compliance certifications (ISO, SOC, HIPAA, GDPR, etc.).

### 1.2 Modern Application Architecture on Azure

A typical production ASP.NET Core application is a composition of managed services:

```
Users / Clients
       │ HTTPS
Front Door / Application Gateway / CDN (optional global edge)
       │
Hosting Layer
App Service | Container Apps | Functions | AKS
(with Managed Identity)
       │
       ├── Azure SQL / Redis
       ├── Cosmos DB
       ├── Blob / Files / Queues
       ├── Service Bus / Event Grid
       │
Key Vault + App Configuration (secrets & dynamic config)
       │
Application Insights / Log Analytics / Alerts
```

### 1.3 Core Principles That Drive Every Decision

1. **Passwordless first** — Prefer Managed Identity + Entra ID authentication over connection strings containing secrets.
2. **Least privilege** — Grant only the data-plane roles the application actually needs.
3. **Private by default for production data** — Use Private Endpoints and VNet Integration.
4. **Observable from day one** — Application Insights / OpenTelemetry is not optional.
5. **Infrastructure as Code** — Every environment should be reproducible.
6. **Design for transient faults** — Networks fail; Azure services throttle; implement retries with exponential backoff and jitter.

---

## 2. Hosting Options in Depth

Choosing the hosting model is the first major architectural decision. It affects cost, scaling behaviour, networking capabilities, cold-start characteristics and operational complexity.

### 2.1 Azure App Service (Web Apps)

**What it is**  
Fully managed Platform-as-a-Service. You deploy a published folder or ZIP. Azure owns the OS, the web server integration (IIS on Windows, Kestrel behind a reverse proxy on Linux), TLS certificates, load balancing and patching.

**When to choose it**

- Classic ASP.NET Core MVC, Razor Pages, Web API, Blazor Server applications.
- Teams that want minimal infrastructure management.
- Need for deployment slots (staging → production swap).
- Built-in authentication (Easy Auth) is attractive.
- Windows-specific dependencies still exist (rare, but possible).

**Key capabilities**

| Feature | Notes |
|---------|-------|
| Runtime stacks | .NET 6, 8, 9, 10 (LTS and current) on both Windows and Linux |
| Deployment slots | Standard tier and higher — zero-downtime swap |
| Managed Identity | System-assigned and user-assigned |
| VNet Integration | Regional VNet Integration (outbound) |
| Private Endpoints | Inbound private connectivity |
| Auto-scale | Rules based on CPU, memory, HTTP queue length, custom metrics |
| Always On | Prevents idle unload (needed for background services) |
| Custom domains + free managed certificates | Easy TLS |

**Plans (simplified)**

- Free / Shared — development only, limited.
- Basic — low traffic, no auto-scale, no slots.
- Standard — slots, auto-scale, custom domains.
- Premium v3 — better compute, VNet Integration, Private Endpoints, higher scale.
- Isolated — App Service Environment (ASE) for full network isolation.

**Deployment models**

1. Framework-dependent — smaller package, relies on the runtime installed on App Service.
2. Self-contained — includes the runtime; larger package; useful when a region lags in runtime updates.
3. Container — full control of the image.

**Important operational notes**

- On Windows, the ASP.NET Core Module (ANCM) loads the app. On Linux, a reverse proxy forwards to Kestrel.
- Data Protection keys are stored by default in `%HOME%\ASP.NET\DataProtection-Keys` (network share). Separate slots do **not** share the key ring → users get logged out after swap unless you externalise the keys.
- `SCM_DO_BUILD_DURING_DEPLOYMENT=false` should be set when you build in CI/CD; otherwise Kudu tries to build again.
- Platform bitness (32-bit vs 64-bit) must match the published application.
- `web.config` (Windows) or the generated configuration must correctly point to the ASP.NET Core Module / startup assembly.

### 2.2 Azure Functions

**What it is**  
Serverless compute. Code runs in reaction to events (HTTP, Queue, Service Bus, Timer, Event Grid, Cosmos DB change feed, etc.).

**Hosting plans**

| Plan | Behaviour | Cold start | Timeout | Use when |
|------|-----------|------------|---------|----------|
| Consumption | Scales to zero | Yes | 5–10 min | Spiky, low duty-cycle work |
| Flex Consumption | Improved Consumption | Reduced | Configurable | Modern default for many workloads |
| Premium | Pre-warmed instances | Minimal | 30+ min | Predictable latency required |
| Dedicated (App Service plan) | Always on | None | Unlimited | Need VNet or long execution |
| Container Apps environment | Runs as containers | Configurable | — | Prefer containers |

**Isolated worker model (recommended for .NET)**  
The function host runs in a separate process from your code. You get full control of DI, middleware and the generic host. In-process model is legacy for new projects.

**Challenges specific to Functions**

- Cold starts on Consumption can add 1–10+ seconds.
- Execution time limits.
- Shared outbound IP addresses (can hit SNAT port limits under high concurrency).
- Local development with Azurite vs real Azure differences.
- Durable Functions entity/state management complexity.
- Scaling behaviour differences between plans.

### 2.3 Azure Container Apps

**What it is**  
Serverless container platform built on Kubernetes (abstracted). Supports HTTP scale-to-zero, KEDA-based scaling on queues/metrics, Dapr, revisions and traffic splitting.

**When to choose it**

- You already containerise your ASP.NET Core apps.
- Multiple related services that need independent scaling.
- Want Kubernetes benefits without managing a cluster.
- Background jobs (Container Apps Jobs).

**Key advantages over App Service**

- True multi-container apps and sidecars.
- Scale rules based on Azure Service Bus, Storage Queues, custom metrics, HTTP concurrency.
- Revisions and blue/green or canary traffic splitting built-in.
- Easy integration with Dapr for pub/sub, state, secrets.

**Key advantages over AKS**

- No control-plane management.
- Faster to get started.
- Built-in scale-to-zero.

### 2.4 Azure Kubernetes Service (AKS)

**When to choose it**

- Complex multi-service topologies with advanced networking, service mesh or custom controllers.
- Existing Kubernetes expertise and tooling.
- Need for Windows + Linux node pools, GPU or specialised hardware.
- Regulatory requirements that demand full control of the cluster.

**Trade-offs**

- Highest operational overhead.
- You manage upgrades, node pools, networking (CNI), ingress, monitoring agents, etc.
- Cost of the control plane + nodes even when idle (unless using virtual nodes / scale-to-zero patterns).

### 2.5 Other Options

- **Azure Static Web Apps** — Excellent for Blazor WebAssembly + Azure Functions API. Free tier is generous.
- **Azure Virtual Machines / Scale Sets** — Full control, lift-and-shift, or when you need software that cannot run in PaaS.
- **Azure Spring Apps / other language-specific** — Not relevant for pure .NET.

### 2.6 Decision Matrix (Summary)

| Requirement | Prefer |
|-------------|--------|
| Simple web app / API, minimal ops | App Service |
| Event-driven, spiky, pay-per-execution | Functions (Flex / Premium) |
| Containerised microservices, independent scale | Container Apps |
| Complex K8s, service mesh, multi-tenant cluster | AKS |
| Global static front-end + API | Static Web Apps |
| Full OS control / legacy dependencies | VM / Scale Sets |

---

## 3. How Connections Are Established (Complete Deep Dive)

This is the most critical section. Almost every production incident related to “cannot connect to Azure resource” traces back to identity, networking or configuration mistakes described here.

### 3.1 The Three Eras of Connecting to Azure Resources

**Era 1 — Connection strings with secrets (legacy)**

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=tcp:myserver.database.windows.net,1433;Database=mydb;User ID=admin;Password=SuperSecret123!;Encrypt=True;"
  }
}
```

Problems:

- Secret lives in configuration, source control history, logs, memory dumps.
- Rotation requires redeploy or configuration change + restart.
- Anyone with the string has full access (often far more privilege than needed).
- Auditing who used the secret is difficult.

**Era 2 — Secrets in Key Vault, still a secret to access Key Vault**

App retrieves the connection string from Key Vault at startup using a client secret or certificate. Better, but you still have a secret (the Key Vault credential) that must be managed and rotated.

**Era 3 — Passwordless with Managed Identity (current recommended)**

The Azure resource that runs your code (App Service, Function, Container App, VM, etc.) is given an identity in Microsoft Entra ID. You grant that identity RBAC roles on the target resource. Your code requests a token using the Azure Identity library; no secret is ever stored in the application.

This is the pattern you should use for every new project and every refactor.

### 3.2 Managed Identity Fundamentals

**System-assigned Managed Identity**

- Created automatically when you enable it on a resource.
- Lifecycle is tied to the resource — delete the App Service and the identity disappears.
- Simple for one-app scenarios.

**User-assigned Managed Identity**

- Independent Azure resource.
- Can be assigned to multiple App Services, Functions, VMs, etc.
- Useful when you want a stable identity across a fleet or when you need to rotate identities independently of the compute resource.
- You must specify the client ID (or resource ID) in code when multiple identities are present.

**How token acquisition works**

1. Your code calls `GetToken` on a `TokenCredential`.
2. The Azure Identity library contacts the Instance Metadata Service (IMDS) endpoint (`http://169.254.169.254`) on Azure compute, or uses other sources locally.
3. A short-lived access token is returned for the requested audience (e.g., `https://storage.azure.com/.default`).
4. The token is attached to outgoing requests as a Bearer token.
5. The target service validates the token and checks RBAC.

Tokens are cached by the library; you do not manage them manually.

### 3.3 The Azure Identity Library — Credential Types

| Credential | When it works | Typical use |
|------------|---------------|-------------|
| `DefaultAzureCredential` | Tries many sources in order | Local development + simple production |
| `ManagedIdentityCredential` | Only Managed Identity | Production (deterministic) |
| `EnvironmentCredential` | Client ID + Secret / Certificate in env vars | Service principals |
| `WorkloadIdentityCredential` | Kubernetes workload identity | AKS |
| `VisualStudioCredential` | Visual Studio signed-in user | Local |
| `AzureCliCredential` | `az login` session | Local |
| `AzurePowerShellCredential` | PowerShell session | Local |
| `ChainedTokenCredential` | Custom order of the above | Advanced |

**Recommended production pattern**

```csharp
TokenCredential credential;

if (builder.Environment.IsProduction() || builder.Environment.IsStaging())
{
    // Deterministic — only Managed Identity
    // For user-assigned, pass the client ID:
    // new ManagedIdentityCredential(ManagedIdentityId.FromUserAssignedClientId(clientId));
    credential = new ManagedIdentityCredential();
}
else
{
    // Local development convenience
    credential = new DefaultAzureCredential();
}

builder.Services.AddAzureClients(clientBuilder =>
{
    clientBuilder.AddBlobServiceClient(new Uri("https://<account>.blob.core.windows.net"));
    clientBuilder.AddSecretClient(new Uri("https://<vault>.vault.azure.net"));
    clientBuilder.UseCredential(credential);
});
```

Why avoid pure `DefaultAzureCredential` in production?

- It may pick up unexpected credentials (environment variables left by a previous deployment, Visual Studio credentials if the host is misconfigured, etc.).
- Failures become harder to diagnose.
- Security teams increasingly mandate explicit Managed Identity only.

### 3.4 Connecting to Specific Services

#### Azure SQL Database / Azure SQL Managed Instance

**Passwordless connection string**

```
Server=tcp:<server>.database.windows.net,1433;
Initial Catalog=<database>;
Authentication=Active Directory Default;
Encrypt=True;
TrustServerCertificate=False;
```

`Active Directory Default` tries multiple methods (Managed Identity when running in Azure, Visual Studio / CLI when local, etc.).

Alternative explicit values:

- `Authentication=Active Directory Managed Identity`
- `Authentication=Active Directory Service Principal` (with client ID + secret — avoid when possible)

**Granting access**

1. Enable Microsoft Entra authentication on the SQL server (set an Entra admin).
2. Connect as that admin and run:

```sql
CREATE USER [<identity-name-or-app-name>] FROM EXTERNAL PROVIDER;
ALTER ROLE db_datareader ADD MEMBER [<identity-name-or-app-name>];
ALTER ROLE db_datawriter ADD MEMBER [<identity-name-or-app-name>];
-- or more granular custom roles
```

For user-assigned identity use the name of the managed identity resource.

**Entity Framework Core**

```csharp
builder.Services.AddDbContext<MyContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));
```

The connection string itself contains no secret; the driver obtains a token automatically.

#### Azure Blob Storage / Data Lake / Queues / Tables / Files

```csharp
var blobClient = new BlobServiceClient(
    new Uri("https://<account>.blob.core.windows.net"),
    new DefaultAzureCredential());
```

**Required RBAC roles (data plane)**

- `Storage Blob Data Reader`
- `Storage Blob Data Contributor`
- `Storage Blob Data Owner`
- `Storage Queue Data Contributor`
- etc.

**Important**: The classic `Contributor` or `Owner` roles on the storage account are **control-plane** roles. They do **not** grant data-plane access when using Entra ID authentication. You must assign the data-plane roles.

#### Azure Cosmos DB (NoSQL API)

```csharp
var cosmosClient = new CosmosClient(
    accountEndpoint: "https://<account>.documents.azure.com:443/",
    tokenCredential: new DefaultAzureCredential());
```

**Critical role assignment detail**

The roles `Cosmos DB Built-in Data Reader` and `Cosmos DB Built-in Data Contributor` are **not** always visible in the Azure Portal RBAC blade for assignment in the same way as other roles. They are frequently assigned via Azure CLI or PowerShell:

```bash
az cosmosdb sql role assignment create \
  --account-name <account> \
  --resource-group <rg> \
  --scope "/" \
  --principal-id <managed-identity-principal-id> \
  --role-definition-id 00000000-0000-0000-0000-000000000002   # Data Contributor
```

(Role definition IDs: `00000000-0000-0000-0000-000000000001` = Reader, `00000000-0000-0000-0000-000000000002` = Contributor.)

#### Azure Key Vault

```csharp
var secretClient = new SecretClient(
    new Uri("https://<vault>.vault.azure.net/"),
    new DefaultAzureCredential());
```

Roles:

- `Key Vault Secrets User` (get/list secrets)
- `Key Vault Secrets Officer` (manage secrets)
- Older access-policy model still exists; prefer RBAC permission model on new vaults.

#### Azure Service Bus

```csharp
var client = new ServiceBusClient(
    "<namespace>.servicebus.windows.net",
    new DefaultAzureCredential());
```

Roles: `Azure Service Bus Data Owner`, `Data Sender`, `Data Receiver`.

#### Azure App Configuration

```csharp
builder.Configuration.AddAzureAppConfiguration(options =>
{
    options.Connect(new Uri("https://<appconfig>.azconfig.io"), new DefaultAzureCredential())
           .ConfigureKeyVault(kv => kv.SetCredential(new DefaultAzureCredential()));
});
```

### 3.5 Service Connector

Azure Service Connector is a Portal / CLI feature that automates:

- Enabling Managed Identity
- Assigning the correct RBAC roles
- Writing the connection configuration (environment variables or connection strings) into the app

It is excellent for rapid setup and demos. For production, still review the generated configuration and prefer explicit code that uses `TokenCredential` directly so the intent is clear in source control.

### 3.6 Local Development Experience

When running on a developer machine:

1. `DefaultAzureCredential` falls through to Visual Studio, Azure CLI (`az login`), Azure PowerShell, etc.
2. The developer’s identity is used.
3. That identity must be granted the same (or equivalent) RBAC roles on the target resources (or you use a dedicated “developer” Key Vault / Storage account).

Best practice: create a dedicated resource group or set of resources for development and grant developers the necessary roles. Avoid using production resources from developer machines whenever possible.

---

## 4. Data Storage Services — Full Coverage

### 4.1 Azure SQL Database

**Strengths**: Familiar T-SQL, strong consistency, mature EF Core provider, elastic pools, hyperscale, serverless tier.

**Connection & identity** — covered in section 3.

**Additional challenges & resolutions**

| Challenge | Cause | Resolution |
|-----------|-------|------------|
| Firewall blocks App Service | Default SQL firewall denies most IPs | Add App Service outbound IPs (fragile) **or** use VNet Integration + Private Endpoint **or** “Allow Azure services” (less secure) |
| Entra user cannot connect | Server-level Entra admin not set, or user not created in database | Set Entra admin on server; `CREATE USER ... FROM EXTERNAL PROVIDER` |
| Token obtained but permission denied | Role not granted, or token cached before role assignment | Grant role; restart app (or wait for token expiry) |
| Transient errors (timeouts, 40613, etc.) | Service maintenance, failover, throttling | Enable retry in `Microsoft.Data.SqlClient` or EF Core (`EnableRetryOnFailure`) |
| Connection pooling exhaustion | Too many open connections under load | Tune `Max Pool Size`; ensure connections are disposed; consider serverless or hyperscale |
| Geo-replication / failover | Application still points at old primary | Use failover groups with a stable listener endpoint |
| Collation / encoding differences | Local SQL vs Azure SQL defaults | Explicitly set collation; test with production-like data |
| Long-running transactions | Blocking, lock escalation | Keep transactions short; use appropriate isolation levels; monitor with Query Store |

**EF Core retry example**

```csharp
options.UseSqlServer(connectionString, sqlOptions =>
{
    sqlOptions.EnableRetryOnFailure(
        maxRetryCount: 5,
        maxRetryDelay: TimeSpan.FromSeconds(30),
        errorNumbersToAdd: null);
});
```

### 4.2 Azure Cosmos DB

**Strengths**: Global distribution, single-digit millisecond latency, multiple APIs (NoSQL, MongoDB, Cassandra, Gremlin, Table), automatic indexing, change feed.

**Partitioning** — The most common source of performance and cost problems. Choose a partition key with high cardinality that matches your query patterns. Avoid hot partitions.

**RU/s (Request Units)** — Every operation costs RUs. Provisioned throughput vs serverless vs autoscale. 429 responses mean you are being throttled; the SDK retries by default, but sustained 429s indicate under-provisioning or poor partitioning.

**Challenges & resolutions**

| Challenge | Resolution |
|-----------|------------|
| 403 Forbidden with Managed Identity | Assign Cosmos DB data-plane roles via CLI (see section 3) |
| Hot partition / high RU cost | Redesign partition key; use hierarchical partition keys if needed |
| Large document / query cost | Project only needed fields; use point reads when possible; avoid cross-partition queries |
| Change feed processor checkpointing | Store leases in a dedicated container; handle failures idempotently |
| Multi-region writes | Understand conflict resolution policies; most apps use single-region writes + multi-region reads |
| Indexing policy too broad | Exclude paths that are never queried to reduce RU cost |
| Document size limits | 2 MB per document; design accordingly or use attachments / separate blobs |

### 4.3 Azure Storage (Blobs, Files, Queues, Tables)

**Blob Storage tiers**: Hot, Cool, Cold, Archive. Lifecycle management policies move data automatically.

**Challenges**

- Using account keys instead of Managed Identity (security risk).
- Public containers left open.
- Missing `Storage Blob Data *` roles.
- Soft-delete / versioning not enabled → accidental deletion is permanent.
- High transaction costs from chatty patterns (many small operations).
- Concurrent writes without leases or ETags causing lost updates.
- CORS misconfiguration for browser uploads.

**Resolution pattern**: Always use `DefaultAzureCredential` / Managed Identity, assign least-privilege data roles, enable soft delete and versioning for critical containers, design for fewer larger operations where possible, and use conditional headers (If-Match / ETag) for concurrency control.

### 4.4 Azure Cache for Redis

Still commonly requires an access key (password). Store the key in Key Vault and retrieve it with Managed Identity, or use the emerging Entra ID authentication support where available.

**Challenges**: Connection limits, blocking calls on the same multiplexer, key eviction under memory pressure, SSL/TLS configuration, cluster mode complexity, geo-replication lag.

**Best practice**: Use a singleton `IConnectionMultiplexer`, prefer async APIs, set timeouts explicitly, monitor `connected_clients` and memory metrics, and design for eventual consistency when using geo-replication.

### 4.5 Other Data Services

- **Azure Database for PostgreSQL / MySQL** — Flexible Server supports Entra authentication in recent versions.
- **Azure Data Explorer (Kusto)** — Analytics; has its own SDK and identity model.
- **Azure Synapse / Fabric** — Analytics platforms; usually not the primary store for an OLTP ASP.NET Core app.

---

## 5. Authentication, Identity & Managed Identity

### 5.1 System-Assigned vs User-Assigned (Deep Comparison)

| Aspect | System-Assigned | User-Assigned |
|--------|-----------------|---------------|
| Lifecycle | Tied to the resource | Independent |
| Sharing | One identity per resource | One identity → many resources |
| Client ID in code | Not required (default) | Required when multiple identities exist |
| Deletion | Automatic with resource | Manual |
| Use case | Single app | Fleet of apps, shared identity, independent rotation |

### 5.2 Enabling and Assigning Roles

**Enable system-assigned (CLI)**

```bash
az webapp identity assign --name <app> --resource-group <rg>
# Azure for .NET Core Applications — Hosting, Identity, Data, Messaging & CI/CD (Grok)
```

**Assign a role (example — Storage Blob Data Contributor)**

```bash
az role assignment create \
  --assignee <principalId> \
  --role "Storage Blob Data Contributor" \
  --scope /subscriptions/<sub>/resourceGroups/<rg>/providers/Microsoft.Storage/storageAccounts/<account>
```

**Portal path**: Resource → Access control (IAM) → Add role assignment → choose the managed identity as the member.

### 5.3 User-Facing Authentication (Microsoft Entra ID / External ID / B2C)

For interactive sign-in of users:

```csharp
builder.Services.AddAuthentication(OpenIdConnectDefaults.AuthenticationScheme)
    .AddMicrosoftIdentityWebApp(builder.Configuration.GetSection("AzureAd"));

// For APIs
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddMicrosoftIdentityWebApi(builder.Configuration.GetSection("AzureAd"));
```

Configuration section typically contains `Instance`, `TenantId`, `ClientId`, `ClientSecret` (or better: certificate / federated credentials), `CallbackPath`, etc.

**Challenges**

- Redirect URI mismatches (must match exactly, including trailing slash rules).
- Token lifetime and refresh token handling in SPA + BFF patterns.
- App registration permissions (delegated vs application permissions).
- Multi-tenant vs single-tenant configuration mistakes.
- Correct audience / scope validation in APIs.
- Conditional Access policies blocking the app.
- Certificate expiry for app registrations using cert-based auth.

### 5.4 Service Principals vs Managed Identities

Service principals (app registrations with client secret or certificate) are still needed for:

- Applications running outside Azure (on-premises, other clouds).
- Automation that is not tied to a specific Azure compute resource.
- Some CI/CD scenarios (though OIDC federation is preferred).

Prefer Managed Identity whenever the code runs on Azure compute that supports it.

---

## 6. Configuration, Secrets & Key Vault

### 6.1 Configuration Hierarchy in ASP.NET Core

1. `appsettings.json`
2. `appsettings.{Environment}.json`
3. User secrets (local development only)
4. Environment variables
5. Command-line arguments
6. Azure App Configuration (optional, dynamic)
7. Azure Key Vault (secrets)

App Service Application Settings and Connection Strings appear as environment variables and override the JSON files. Nested configuration uses `__` (double underscore) in environment variable names.

### 6.2 Azure App Configuration

Centralised, dynamic configuration with labels, feature flags and point-in-time snapshots. Can reference Key Vault secrets so that the App Configuration store itself never holds the raw secret.

```csharp
builder.Configuration.AddAzureAppConfiguration(options =>
{
    options.Connect(new Uri(endpoint), credential)
           .Select(KeyFilter.Any, LabelFilter.Null)
           .Select(KeyFilter.Any, builder.Environment.EnvironmentName)
           .ConfigureKeyVault(kv => kv.SetCredential(credential))
           .ConfigureRefresh(refresh => refresh.Register("Sentinel", refreshAll: true));
});
```

Use a sentinel key pattern so that you can force a refresh of all values by changing one key.

### 6.3 Key Vault Deep Dive

**Permission models**

- **Access policies** (older) — per-principal permissions on secrets/keys/certificates.
- **Azure RBAC** (recommended for new vaults) — uses standard role assignments.

**Key Vault References in App Service**

Instead of putting the secret value in an Application Setting, put:

```
@Microsoft.KeyVault(SecretUri=https://myvault.vault.azure.net/secrets/MySecret/)
```

or

```
@Microsoft.KeyVault(VaultName=myvault;SecretName=MySecret)
```

App Service resolves the reference at runtime using the app’s Managed Identity. The resolved value is available as a normal environment variable to the application.

**Challenges & resolutions (Key Vault)**

| Symptom | Likely cause | Resolution |
|---------|--------------|------------|
| 401 Unauthorized | Identity lacks role / access policy | Grant `Key Vault Secrets User` (or equivalent) |
| 403 Forbidden | Firewall or Private Endpoint + wrong network | Add the calling network or enable “Allow trusted Microsoft services”; fix Private DNS |
| DNS lookup failure | Private Endpoint without Private DNS zone linked | Create `privatelink.vaultcore.azure.net` zone and link to the VNet |
| 429 Too Many Requests | Chatty secret retrieval | Cache secrets in memory; use a singleton client; avoid retrieving on every request |
| Secret rotation breaks app | App cached the old value forever | Implement refresh (App Configuration refresh, or reactive Polly policy that re-fetches on auth failure) |
| References show as unresolved in Portal | Identity problem or network | Restart app; toggle identity; check activity logs |
| Soft-deleted secret cannot be recreated | Name still in soft-delete reserve | Recover or purge the secret (if purge protection allows) |

**Soft-delete and purge protection**  
Always enable both on production vaults so deleted secrets can be recovered and cannot be permanently purged by an attacker quickly.

---

## 7. Messaging, Events & Background Work

### 7.1 Azure Service Bus

Enterprise message broker with queues, topics/subscriptions, sessions, transactions and dead-lettering.

**Connection**

```csharp
var client = new ServiceBusClient(fullyQualifiedNamespace, credential);
```

**Common patterns**

- Competing consumers on a queue.
- Pub/sub with topics and filtered subscriptions.
- Scheduled / deferred messages.
- Sessions for ordered processing per session ID.

**Challenges**

- Lock duration expired → message becomes available again → duplicate processing (make handlers idempotent).
- Prefetch + long processing → lock loss.
- Dead-letter queue filling up → need monitoring and a reprocessing strategy.
- Throughput limits on a single queue/topic → partition or use multiple entities.
- Message size limits (256 KB standard, 100 MB premium with claim check pattern).

### 7.2 Azure Storage Queues

Simpler, cheaper, at-least-once delivery. Good for basic background work. Visibility timeout is the main control for concurrency.

### 7.3 Azure Event Grid

Reactive event routing. Native integration with many Azure services (Blob created, Resource notifications, etc.). Push delivery to webhooks, Functions, Service Bus, etc.

### 7.4 Azure Event Hubs

High-throughput event streaming (telemetry, click streams). Different from Service Bus; think “Kafka-like”.

### 7.5 Background Work Inside ASP.NET Core

- `IHostedService` / `BackgroundService` for in-process work.
- Careful with App Service: if the app is idle and Always On is off, the process can be unloaded.
- Prefer moving long-running or critical background work to Azure Functions, Container Apps Jobs or a dedicated worker App Service.

---

## 8. Networking, Private Connectivity & Security

### 8.1 Public Endpoint + Access Restrictions

Simplest hardening: App Service → Networking → Access Restrictions. Allow only known IP ranges or service tags.

### 8.2 VNet Integration (Outbound)

Gives the App Service (or Function Premium / Container Apps) an identity on a subnet so it can reach resources inside a VNet or over Private Endpoints.

**Requirements**

- Dedicated subnet (cannot be used for other purposes).
- On Windows App Service some limitations historically existed; Linux is generally smoother.
- Regional VNet Integration is the modern approach.

### 8.3 Private Endpoints (Inbound)

Gives a private IP to Azure SQL, Storage, Key Vault, Cosmos DB, Service Bus, App Configuration, etc. Public network access can then be disabled.

**Critical companion: Private DNS Zones**

When a Private Endpoint is created, Azure can also create a Private DNS zone record. That zone must be linked to the VNet that the App Service is integrated with. Otherwise name resolution still returns the public IP (or fails), and connectivity breaks.

**Typical failure symptom**: Timeout or connection refused after “securing” the resource with a Private Endpoint.

**Resolution checklist**

1. Private Endpoint is approved and in the Succeeded state.
2. Private DNS zone exists for the correct `privatelink.*` name.
3. Virtual network link exists from the zone to the VNet used by VNet Integration.
4. App Service VNet Integration is correctly configured on a suitable subnet.
5. NSGs / firewalls allow the traffic.

### 8.4 Network Security Groups, Azure Firewall, Service Tags

Use NSGs for basic allow/deny. For centralised egress control use Azure Firewall or a third-party NVA, and prefer service tags (`AzureKeyVault`, `Storage`, `Sql`, etc.) over raw IPs.

### 8.5 TLS, Certificates, HTTPS Only

- Force HTTPS Only on App Service.
- Minimum TLS version 1.2 (or 1.3 where available).
- Managed certificates for custom domains are free and auto-renewed (with some limitations).
- For mutual TLS or custom CA scenarios, upload certificates to App Service or Key Vault and reference them.

---

## 9. Monitoring, Logging, Diagnostics & Alerting

### 9.1 Application Insights / Azure Monitor OpenTelemetry

**Essential**. Without it you are flying blind.

```csharp
builder.Services.AddApplicationInsightsTelemetry();
// or the OpenTelemetry-based approach recommended for new projects
```

What you get:

- Request telemetry (URL, duration, success/failure)
- Dependency telemetry (SQL, HTTP, Redis, Service Bus, etc.)
- Exception tracking
- Custom events and metrics
- Live Metrics stream
- Availability tests
- Application Map

### 9.2 Logging

Use `ILogger<T>`. In production the logs flow to Application Insights and/or Log Analytics.

For App Service specific diagnostics:

- App Service logs (Application Logging, Web Server Logging, Detailed Error Messages, Failed Request Tracing)
- Log Stream (real-time)
- Kudu (`https://<app>.scm.azurewebsites.net`) for filesystem, environment and process exploration

### 9.3 Alerts

Create alerts on:

- Failed request rate
- Server response time
- Dependency failure rate
- CPU / memory / HTTP queue length (App Service plan metrics)
- Function execution failures / throttling
- Key Vault availability / 429s
- Cost budgets

### 9.4 Distributed Tracing

When you have multiple services, ensure the trace context is propagated (W3C Trace Context is the default in modern .NET). Application Insights / OpenTelemetry will then show end-to-end transactions.

---

## 10. CI/CD, Deployment Strategies & Infrastructure as Code

### 10.1 Infrastructure as Code

- **Bicep** — native, concise, excellent Azure support.
- **Terraform** — multi-cloud, large ecosystem.
- **Pulumi** — imperative, can use C#.

Every environment (dev, test, staging, prod) should be creatable from code.

### 10.2 Application Deployment

**GitHub Actions example (simplified)**

```yaml
- uses: azure/login@v2
  with:
    client-id: ${{ secrets.AZURE_CLIENT_ID }}
    tenant-id: ${{ secrets.AZURE_TENANT_ID }}
    subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}

- name: Deploy to Azure Web App
  uses: azure/webapps-deploy@v3
  with:
    app-name: myapp
    slot-name: staging
    package: ./publish
```

Prefer OIDC federation over long-lived client secrets for the pipeline identity.

### 10.3 Deployment slots

1. Deploy to staging slot.
2. Run smoke tests / warm-up.
3. Swap staging ↔ production (atomic from the routing perspective).
4. If something is wrong, swap back.

**Slot settings** — Mark application settings as “deployment slot setting” when they must not swap (e.g., connection strings that point to different databases per environment).

### 10.4 Data Protection Keys

When using cookie authentication or antiforgery tokens, the key ring must be shared across all instances and survive slot swaps. Store it in Azure Blob Storage or Key Vault:

```csharp
builder.Services.AddDataProtection()
    .PersistKeysToAzureBlobStorage(/* blob reference with Managed Identity */)
    .ProtectKeysWithAzureKeyVault(/* key identifier */, credential);
```

### 10.5 Health Checks

```csharp
builder.Services.AddHealthChecks()
    .AddSqlServer(...)
    .AddAzureBlobStorage(...)
    .AddCheck<MyCustomCheck>("custom");

app.MapHealthChecks("/health");
```

Configure the App Service health check path so that unhealthy instances are removed from the load balancer.

---

## 11. Complete Challenge Catalog & Resolutions

This section consolidates every major challenge you are likely to encounter, with root causes and concrete resolutions.

### 11.1 Startup & Deployment Failures

| Error / Symptom | Root Cause | Resolution |
|-----------------|------------|------------|
| HTTP 500.30 In-Process Start Failure | App crashed during startup (exception in `Program.cs` / `Startup`) | Enable detailed errors temporarily; check Log Stream / Event Log in Kudu; fix the exception |
| HTTP 500.31 ANCM Failed to Find Native Dependencies | Missing or wrong runtime | Install the correct .NET runtime site extension or align published target framework with App Service stack |
| HTTP 500.32 / BadImageFormatException | 32-bit vs 64-bit mismatch | Align platform (App Service → Configuration → General settings → Platform) with published bitness |
| HTTP 502.5 Process Failure | Process started then crashed | Same as 500.30 — look at logs |
| App works locally, fails after deploy | Missing app settings, wrong connection strings, culture / file path differences | Compare environment variables in Kudu; ensure production configuration is present |
| Old assemblies still present | Previous deployment left files | Delete `wwwroot` contents via Kudu and redeploy cleanly; or use Run-From-Package |
| Single-file publish + in-process | Not supported | Use out-of-process hosting or disable single-file |
| Missing native dependencies (libgdiplus, etc.) | Image processing / PDF libraries | Use container hosting or ensure the App Service image has the required libraries |
| Culture / DateTime parsing differences | Server culture vs local | Use invariant culture for parsing; store UTC |

### 11.2 Identity & Authentication Failures

| Symptom | Root Cause | Resolution |
|---------|------------|------------|
| 401 / 403 when calling Storage / SQL / Key Vault / Cosmos | Missing or wrong RBAC role | Assign the correct **data-plane** role; wait a few minutes; restart the app |
| Works with account key, fails with Managed Identity | Role not assigned or identity not enabled | Enable identity; assign role; use credential in code |
| Local works, Azure fails | Local uses developer identity; Azure uses app identity | Grant the **app’s** managed identity the required roles |
| Token acquired but still 403 | Role assigned at wrong scope, or token cached | Assign at the correct resource scope; restart app |
| Cosmos DB 403 with Managed Identity | Used control-plane role instead of data-plane | Assign `Cosmos DB Built-in Data Contributor` via CLI |
| DefaultAzureCredential picks wrong identity | Multiple credentials available | Switch to explicit `ManagedIdentityCredential` in production |
| User-assigned identity ignored | Client ID not specified in code | Pass `ManagedIdentityId.FromUserAssignedClientId(...)` |
| Identity works then suddenly fails | Role removed, identity disabled, or token service issue | Check Activity Log; re-enable identity; re-assign roles |
| Multi-tenant token issues | Wrong tenant authority | Use the correct tenant ID or “common” / “organizations” as appropriate |

### 11.3 Key Vault Specific

| Symptom | Root Cause | Resolution |
|---------|------------|------------|
| Key Vault reference unresolved | Identity lacks permission or network blocked | Grant Secrets User role; fix firewall / Private Endpoint / DNS; restart app |
| Intermittent 401 on Key Vault | Token expiry edge case or transient AAD issue | Retry policy; singleton client; Azure SDK handles most of this |
| 429 from Key Vault | Too many requests | Cache secrets; do not fetch on every HTTP request |
| Secret updated but app still uses old value | No refresh mechanism | Use App Configuration refresh or implement reactive re-fetch on failure |
| Soft-deleted secret cannot be recreated | Name still in soft-delete reserve | Recover or purge the secret (if purge protection allows) |
| Access policy vs RBAC confusion | Vault still on access-policy model | Prefer RBAC permission model on new vaults; migrate carefully |

### 11.4 Networking & Connectivity

| Symptom | Root Cause | Resolution |
|---------|------------|------------|
| Timeout after enabling Private Endpoint | DNS still resolving to public IP or no route | Create & link Private DNS zone; verify VNet Integration |
| Cannot reach SQL from App Service | Firewall or missing Private Endpoint | Add VNet Integration + Private Endpoint, or temporarily allow Azure services |
| SNAT port exhaustion | Too many outbound connections from limited outbound IPs | Use VNet Integration + NAT Gateway; reduce connection churn; use connection pooling correctly |
| Intermittent connectivity | Transient network or service issues | Implement retries with exponential backoff + jitter |
| Outbound calls to non-Azure endpoints fail after VNet Integration | Forced tunnelling or missing routes | Configure UDRs and NSGs correctly; allow required destinations |
| Private Endpoint in different region | Cross-region private connectivity complexity | Prefer same-region Private Endpoints; understand gateway requirements |

### 11.5 Data Access & Performance

| Symptom | Root Cause | Resolution |
|---------|------------|------------|
| SQL transient errors | Failover, patching, throttling | `EnableRetryOnFailure` in EF Core / SqlClient |
| Cosmos 429 | RU budget exceeded or hot partition | Increase RU/s or autoscale; fix partition key; optimise queries |
| EF Core slow queries | Missing indexes, N+1, large result sets | Review query plans; add indexes; use projection; AsNoTracking where appropriate |
| Connection pool exhaustion | Connections not disposed | `using` / `await using`; check for leaked contexts |
| Redis timeouts | Server load, blocking calls, network | Check server metrics; prefer async; tune timeouts and connect retry |
| Large result sets causing memory pressure | Loading entire tables | Paginate; stream; project only needed columns |

### 11.6 Scaling & Runtime Behaviour

| Symptom | Root Cause | Resolution |
|---------|------------|------------|
| Users logged out after scale-out or slot swap | Data Protection keys not shared | Persist keys to Blob Storage or Key Vault |
| Background service stops | App unloaded because of idle | Enable Always On; or move work to Functions / Container Apps Jobs |
| Function cold start too slow | Consumption plan | Move to Premium / Flex Consumption with pre-warmed instances; or keep a timer trigger |
| Uneven load across instances | Arrhenius / sticky sessions needed? | Evaluate Affinity Cookie; prefer stateless design |
| Memory leak / rising memory | Not disposing resources, caches growing | Memory dumps via Kudu / App Insights Profiler; fix leaks |
| Thread pool starvation | Blocking async calls (`.Result`, `.Wait()`) | Use pure async/await end-to-end |

### 11.7 Configuration & Environment

| Symptom | Root Cause | Resolution |
|---------|------------|------------|
| Setting present in Portal but null in app | Name mismatch or slot setting confusion | Exact name match (case-insensitive for env vars); remember `__` for nested config |
| Different behaviour in staging vs production | Slot settings not marked correctly | Mark environment-specific settings as deployment slot settings |
| Feature flag not updating | No refresh configured | Configure App Configuration refresh with sentinel key |
| Connection string type ignored | Wrong type selected in Portal | Use the correct type (SQLAzure, Custom, etc.) or prefer environment variables |

### 11.8 Cost & Quota

| Symptom | Root Cause | Resolution |
|---------|------------|------------|
| Unexpected bill | Over-provisioned plans, idle resources, high RU/s, chatty Storage | Budgets + alerts; right-size; use serverless where appropriate; review Cost Analysis |
| Quota exceeded (cores, IPs, etc.) | Subscription / region limits | Request quota increase; clean up unused resources |
| Function execution spikes | Infinite loop or poison message | Dead-letter; circuit breakers; monitoring |
| Storage transaction costs high | Many small operations | Batch; use larger blocks; lifecycle policies |

### 11.9 CI/CD & Deployment Pipeline

| Symptom | Root Cause | Resolution |
|---------|------------|------------|
| Deploy fails with authentication error | Service principal / OIDC misconfigured | Fix federated credentials or secret; check permissions |
| Package not found | Wrong path in pipeline | Align `package` path with publish output |
| Kudu build runs unexpectedly | `SCM_DO_BUILD_DURING_DEPLOYMENT` not false | Set the app setting to `false` |
| Slot swap fails | Sticky settings or health check failing | Review slot settings; fix health endpoint |
| Web Deploy fails with Entra auth | Basic auth disabled | Use Microsoft Entra ID authentication for Web Deploy or switch to ZipDeploy / Run-From-Package |

### 11.10 Additional Minimal / Edge Challenges

| Symptom | Root Cause | Resolution |
|---------|------------|------------|
| Time zone differences | Server runs UTC | Always store and compare UTC; convert only for display |
| File system is ephemeral (Linux App Service) | Local disk is not persistent | Use Blob Storage or Azure Files for persistent data |
| `/home` is shared but slow | Network-backed storage | Avoid heavy I/O on `/home`; use `/tmp` for temporary files |
| Certificate binding fails | Domain validation or rate limits | Use managed certificates or upload correctly; respect rate limits |
| Easy Auth + custom auth conflict | Double authentication | Disable Easy Auth if using full Microsoft.Identity.Web |
| CORS errors from SPA | Missing or incorrect CORS policy | Configure CORS in ASP.NET Core or App Service; avoid `*` with credentials |
| gRPC / HTTP/2 issues | Front-end protocol limitations | Ensure Application Gateway / Front Door supports the required protocol |
| WebSockets / SignalR disconnects | Load balancer idle timeout | Enable WebSockets; configure appropriate timeouts; use Azure SignalR Service for scale |

---

## 12. End-to-End Production Scenarios (Step-by-Step)

### Scenario A — Secure Web API + Azure SQL + Blob Storage (Most Common)

**Goal**: ASP.NET Core Web API, passwordless SQL, passwordless Blob, Private connectivity optional but recommended.

**Steps**

1. **Create resources** (Portal, Bicep or Terraform)
   - Resource Group
   - App Service Plan (Premium v3 recommended for VNet + Private Endpoints)
   - Web App (.NET 8/9/10, Linux preferred)
   - Azure SQL Server + Database (Entra auth enabled, SQL admin set to an Entra group)
   - Storage Account (StorageV2, TLS 1.2+, public access disabled if using Private Endpoint)
   - (Optional) Key Vault, App Configuration, Application Insights

2. **Enable Managed Identity** on the Web App (system-assigned is fine for a single app).

3. **Grant RBAC**
   - SQL: `CREATE USER [app-name] FROM EXTERNAL PROVIDER` + roles
   - Storage: `Storage Blob Data Contributor` on the container or account
   - Key Vault (if used): `Key Vault Secrets User`

4. **Configure connection strings / URIs** (no secrets)
   - SQL: `Authentication=Active Directory Default`
   - Blob: account URI only

5. **Code**
   - Register clients with `AddAzureClients` + `ManagedIdentityCredential` in production
   - EF Core with retry
   - Health checks

6. **Networking (production hardening)**
   - VNet + subnet for integration
   - Private Endpoints for SQL and Storage
   - Private DNS zones linked
   - Public network access disabled on data services

7. **Deployment**
   - GitHub Actions / Azure DevOps with OIDC
   - Deploy to staging slot → smoke test → swap

8. **Observability**
   - Application Insights
   - Alerts on failure rate, dependency failures, CPU
   - Budget alert

### Scenario B — Event-Driven Worker with Functions + Service Bus + Cosmos DB

1. Function App (Isolated worker, Flex Consumption or Premium).
2. Managed Identity enabled.
3. Service Bus namespace + queue/topic; grant `Data Receiver` / `Data Owner`.
4. Cosmos DB; grant data-plane Contributor via CLI.
5. Trigger function on Service Bus; process message; write to Cosmos.
6. Make processing idempotent (Cosmos upsert with deterministic ID, or check existence).
7. Dead-letter handling and monitoring.
8. Optional: Container Apps Job for long-running fan-out work.

### Scenario C — Multi-Service Enterprise App with Shared Identity and Private Network

1. Create a user-assigned Managed Identity.
2. Assign it to multiple App Services / Container Apps.
3. Place all compute in a VNet (VNet Integration or Container Apps environment with VNet).
4. All data services (SQL, Cosmos, Storage, Key Vault, Service Bus, App Configuration) use Private Endpoints.
5. Central App Configuration + Key Vault references.
6. Shared Application Insights workspace / Log Analytics.
7. Front Door or Application Gateway for global entry and WAF.
8. Strict NSG + Azure Firewall egress rules using service tags.

---

## 13. Alternatives & Decision Framework

### When Azure may not be the best fit

| Situation | Consider |
|-----------|----------|
| Already heavily invested in AWS | AWS Elastic Beanstalk, App Runner, ECS, Lambda + IAM Roles |
| Already on GCP | Cloud Run, GKE, App Engine + Workload Identity |
| Strict multi-cloud or on-prem only | Kubernetes (AKS / EKS / GKE / self-managed) + cloud-agnostic patterns |
| Extremely simple static site | Azure Static Web Apps, or even GitHub Pages / Netlify / Cloudflare Pages |
| Windows-only legacy with heavy COM / GDI+ dependencies | App Service Windows or VMs; long-term plan to remove the dependency |

### Decision factors

- Team skills (Azure / AWS / K8s)
- Existing agreements and committed spend
- Data residency and compliance requirements
- Latency to users
- Need for Windows containers or full OS control
- Preference for serverless vs always-on
- Multi-cloud strategy

The patterns in this guide (passwordless identity, least privilege, private networking, observability, retries) translate to the other clouds with different service names and SDKs.

---

## 14. Best Practices Master Checklist

### Security

- [ ] Managed Identity for every Azure resource access that supports it
- [ ] No secrets in source control or plain application settings
- [ ] Key Vault with soft-delete + purge protection
- [ ] Least-privilege data-plane RBAC roles
- [ ] Private Endpoints + disabled public access for production data services
- [ ] HTTPS only, TLS 1.2+, HSTS
- [ ] Regular review of role assignments and access policies

### Reliability

- [ ] Deployment slots + health checks + smoke tests before swap
- [ ] Retry policies with exponential backoff on all remote calls
- [ ] Data Protection keys stored externally (Blob or Key Vault)
- [ ] Always On (or equivalent) for in-process background work
- [ ] Idempotent message handlers
- [ ] Circuit breakers for downstream dependencies where appropriate

### Performance & Scaling

- [ ] Auto-scale rules defined and tested
- [ ] Partition keys and indexes reviewed for Cosmos / SQL
- [ ] Connection pooling understood and monitored
- [ ] Caching (Redis or in-memory) where it reduces load

### Operations

- [ ] Application Insights / OpenTelemetry enabled
- [ ] Alerts on failure rate, latency, dependency failures, infrastructure metrics
- [ ] Infrastructure as Code for all environments
- [ ] Budget alerts
- [ ] Runbooks for common incidents (identity failures, 429s, slot swap issues)

### Code & Configuration

- [ ] Explicit `ManagedIdentityCredential` in production
- [ ] Configuration hierarchy understood; slot settings marked correctly
- [ ] Health check endpoint that verifies critical dependencies
- [ ] Structured logging with correlation / trace IDs

---

## 15. Quick Reference Cheatsheet

### Essential packages

```bash
dotnet add package Azure.Identity
dotnet add package Microsoft.Extensions.Azure
dotnet add package Azure.Storage.Blobs
dotnet add package Azure.Security.KeyVault.Secrets
dotnet add package Azure.Messaging.ServiceBus
dotnet add package Microsoft.Data.SqlClient
dotnet add package Microsoft.Azure.Cosmos
dotnet add package Microsoft.ApplicationInsights.AspNetCore
```

### Production credential

```csharp
var credential = new ManagedIdentityCredential();
// or for user-assigned:
// new ManagedIdentityCredential(ManagedIdentityId.FromUserAssignedClientId(clientId));
```

### SQL passwordless

```
Server=tcp:<server>.database.windows.net,1433;Initial Catalog=<db>;Authentication=Active Directory Default;Encrypt=True;
```

### Blob client

```csharp
new BlobServiceClient(new Uri("https://<account>.blob.core.windows.net"), credential);
```

### Key Vault client

```csharp
new SecretClient(new Uri("https://<vault>.vault.azure.net/"), credential);
```

### Enable identity (CLI)

```bash
az webapp identity assign -n <app> -g <rg>
```

### Common data-plane roles

- Storage Blob Data Contributor
- Storage Queue Data Contributor
- Key Vault Secrets User
- Azure Service Bus Data Owner / Sender / Receiver
- Cosmos DB Built-in Data Contributor (via CLI)
- SQL: database roles via `CREATE USER ... FROM EXTERNAL PROVIDER`

---

**End of Guide**

This material is intended as a living reference. Azure services evolve; always cross-check the latest official documentation on learn.microsoft.com for service-specific changes, especially around Managed Identity support, RBAC role names and networking features. Combine these practices with the **Azure Well-Architected Framework** (Reliability, Security, Cost Optimization, Operational Excellence, Performance Efficiency) for production systems.

**Most important rule**: Prefer Managed Identity + least-privilege RBAC over any form of secret-based authentication whenever the platform supports it.

<!-- examples:start -->
## More examples & practice

The note explains passwordless identity, Key Vault references, Data Protection, messaging and private networking mostly in words and tables. These examples turn six of those ideas into complete code, scripts and fixes.

### Example 1 — One credential for production, another for local, with a user-assigned identity
Section 3.3 says to use `ManagedIdentityCredential` in production and `DefaultAzureCredential` locally. This registers the clients once, reads the identity's client ID from configuration, and uses them in an endpoint.
```csharp
using Azure.Core;
using Azure.Identity;
using Microsoft.Extensions.Azure;
using Azure.Storage.Blobs;

var builder = WebApplication.CreateBuilder(args);

TokenCredential credential = builder.Environment.IsDevelopment()
    ? new DefaultAzureCredential()                     // az login / Visual Studio
    : new ManagedIdentityCredential(                   // deterministic in Azure
          ManagedIdentityId.FromUserAssignedClientId(
              builder.Configuration["Azure:ManagedIdentityClientId"]!));

builder.Services.AddAzureClients(clients =>
{
    clients.AddBlobServiceClient(new Uri(builder.Configuration["Storage:BlobEndpoint"]!));
    clients.UseCredential(credential);   // one credential instance shared by all clients
});

var app = builder.Build();

app.MapGet("/reports", async (BlobServiceClient blobs) =>
{
    var container = blobs.GetBlobContainerClient("reports");
    var names = new List<string>();
    await foreach (var blob in container.GetBlobsAsync())
        names.Add(blob.Name);
    return Results.Ok(names);
});

app.Run();
```
```json
{
  "Azure": { "ManagedIdentityClientId": "11111111-2222-3333-4444-555555555555" },
  "Storage": { "BlobEndpoint": "https://stordersprod.blob.core.windows.net" }
}
```
**Why it matters:** There is no key or connection string anywhere. If it returns 403 in Azure, the identity is missing a data-plane role such as `Storage Blob Data Reader` (see Practice 1).

### Example 2 — Give a managed identity access to Azure SQL, then verify it
Section 3.4 shows the `CREATE USER` statements. Here they are with the verification query and the app's connection string. Run the script while connected as the Entra admin of the SQL server.
```sql
-- The user name must match the App Service (or user-assigned identity) name
CREATE USER [app-orders-api] FROM EXTERNAL PROVIDER;
ALTER ROLE db_datareader ADD MEMBER [app-orders-api];
ALTER ROLE db_datawriter ADD MEMBER [app-orders-api];

-- Verify the user and its roles
SELECT dp.name, dp.type_desc, r.name AS role_name
FROM sys.database_principals AS dp
JOIN sys.database_role_members AS m ON m.member_principal_id = dp.principal_id
JOIN sys.database_principals AS r  ON r.principal_id = m.role_principal_id
WHERE dp.name = N'app-orders-api';
```
| name | type_desc | role_name |
|---|---|---|
| app-orders-api | EXTERNAL_USER | db_datareader |
| app-orders-api | EXTERNAL_USER | db_datawriter |

The app then needs only this, with retries for transient errors:
```csharp
builder.Services.AddDbContext<OrdersContext>(options =>
    options.UseSqlServer(
        "Server=tcp:myserver.database.windows.net,1433;Initial Catalog=orders;" +
        "Authentication=Active Directory Default;Encrypt=True;",
        sql => sql.EnableRetryOnFailure(maxRetryCount: 5,
                                        maxRetryDelay: TimeSpan.FromSeconds(30),
                                        errorNumbersToAdd: null)));
```
> [!WARNING]
> `CREATE USER ... FROM EXTERNAL PROVIDER` fails if you are connected with a SQL login. You must connect as a Microsoft Entra user or group set as the server admin.

**Why it matters:** SQL has its own permission system. Assigning an Azure RBAC role on the server does not give the identity access inside the database.

### Example 3 — Key Vault references and slot-sticky settings
Section 6.3 shows the reference syntax and section 10.3 mentions slot settings. This sets both with the CLI so a staging slot never swaps its environment label into production.
```bash
# 1. Let the app's identity read secrets
az webapp identity assign -n myapp -g MyRG
PRINCIPAL=$(az webapp identity show -n myapp -g MyRG --query principalId -o tsv)
VAULT_ID=$(az keyvault show -n myvault -g MyRG --query id -o tsv)

az role assignment create --assignee-object-id $PRINCIPAL --assignee-principal-type ServicePrincipal \
  --role "Key Vault Secrets User" --scope $VAULT_ID

# 2. Point a setting at a secret instead of holding the value
az webapp config appsettings set -n myapp -g MyRG --settings \
  "Payments__ApiKey=@Microsoft.KeyVault(VaultName=myvault;SecretName=PaymentsApiKey)" \
  SCM_DO_BUILD_DURING_DEPLOYMENT=false

# 3. A setting that must stay with the slot and not swap
az webapp config appsettings set -n myapp -g MyRG --slot staging \
  --slot-settings Environment__Label=Staging
```
In code the reference is invisible, because it is just a normal configuration value:
```csharp
var apiKey = builder.Configuration["Payments:ApiKey"];   // from Payments__ApiKey
```
**Why it matters:** The secret value never lives in App Service settings or in source control. Rotation means creating a new secret version in Key Vault, not redeploying.

### Example 4 — Idempotent Service Bus processing that writes to Cosmos DB
Scenario B says handlers must be idempotent because a lost lock redelivers the message. Using the order ID as the Cosmos document ID makes a second delivery overwrite instead of duplicate.
```csharp
using Azure.Messaging.ServiceBus;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Cosmos;
using Microsoft.Extensions.Logging;
using System.Text.Json;

public record OrderPlaced(string OrderId, string CustomerId, decimal Amount);

public class ProcessOrderFunction(Container orders, ILogger<ProcessOrderFunction> logger)
{
    [Function("ProcessOrder")]
    public async Task Run(
        [ServiceBusTrigger("orders", Connection = "ServiceBus")] ServiceBusReceivedMessage message,
        ServiceBusMessageActions actions)
    {
        OrderPlaced? order;
        try
        {
            order = JsonSerializer.Deserialize<OrderPlaced>(message.Body);
        }
        catch (JsonException)
        {
            // Poison message: retrying will never help
            await actions.DeadLetterMessageAsync(message, deadLetterReason: "BadJson");
            return;
        }

        // id = OrderId, so a redelivery overwrites the same document
        await orders.UpsertItemAsync(
            new { id = order!.OrderId, order.CustomerId, order.Amount },
            new PartitionKey(order.CustomerId));

        logger.LogInformation("Order {OrderId} stored", order.OrderId);
        await actions.CompleteMessageAsync(message);
    }
}
```
```text
ServiceBus__fullyQualifiedNamespace = myns.servicebus.windows.net
```
The `Container` is assumed to be registered in DI at startup (for example from a singleton `CosmosClient` built with a `TokenCredential`). The setting above makes the trigger use the app's managed identity, so the identity needs `Azure Service Bus Data Receiver` and the Cosmos data-plane Contributor role.

**Why it matters:** At-least-once delivery means duplicates will happen. A deterministic ID makes them harmless.

### Example 5 — Data Protection keys shared across instances and slots
Section 10.4 and the challenge tables say users are logged out after a scale-out or slot swap when the key ring is local. This puts the keys in Blob Storage and wraps them with a Key Vault key.
```csharp
using Azure.Identity;
using Microsoft.AspNetCore.DataProtection;

var credential = new ManagedIdentityCredential();

builder.Services.AddDataProtection()
    .SetApplicationName("orders-web")   // same name on every instance and slot
    .PersistKeysToAzureBlobStorage(
        new Uri("https://stordersprod.blob.core.windows.net/dp-keys/keys.xml"), credential)
    .ProtectKeysWithAzureKeyVault(
        new Uri("https://myvault.vault.azure.net/keys/dp-key"), credential);
```
Packages: `Azure.Extensions.AspNetCore.DataProtection.Blobs` and `Azure.Extensions.AspNetCore.DataProtection.Keys`.

| Situation | Before | After |
|---|---|---|
| Scale out to 3 instances | Cookie from instance 1 is rejected on instance 2 | Any instance can decrypt it |
| Swap staging to production | All users signed out | Sessions continue |

> [!IMPORTANT]
> The identity needs `Storage Blob Data Contributor` on the container and `Key Vault Crypto User` on the vault, or the app fails at startup.

**Why it matters:** Cookies and antiforgery tokens are encrypted with these keys, so every instance must see the same key ring.

### Example 6 — Fixing "timeout after adding a Private Endpoint"
After locking Key Vault behind a Private Endpoint, the app times out. The cause in section 8.3 is that the name still resolves to a public IP because the Private DNS zone is missing or not linked to the VNet.
```bash
# From a Kudu SSH console or a VM in the VNet
nslookup myvault.vault.azure.net
```
```text
Name:    myvault.vault.azure.net
Address: 20.50.x.x          <- public IP, wrong
```
Create the zone, link it to the integration VNet, and attach it to the endpoint:
```bash
az network private-dns zone create -g MyRG -n privatelink.vaultcore.azure.net

az network private-dns link vnet create -g MyRG -n link-app-vnet \
  -z privatelink.vaultcore.azure.net -v MyVNet -e false

az network private-endpoint dns-zone-group create -g MyRG \
  --endpoint-name pe-kv -n default \
  --private-dns-zone privatelink.vaultcore.azure.net --zone-name vault
```
```text
Name:    myvault.privatelink.vaultcore.azure.net
Address: 10.0.2.4           <- private IP, correct
```
**Why it matters:** Private Endpoint problems are nearly always DNS problems. Check `nslookup` first, then firewall rules.

### Practice
1. The app uses a managed identity and gets 403 reading blobs, although the identity is Contributor on the storage account. What is the fix?
   **Answer:** Contributor is a control-plane role. Assign a data-plane role: `az role assignment create --assignee <principalId> --role "Storage Blob Data Reader" --scope <storage-account-id>`.
2. Why should `DefaultAzureCredential` be created once, not per request?
   **Answer:** Each instance probes several credential sources and keeps its own token cache, so creating it per request is slow and can cause token throttling. Register it, or `UseCredential`, once.
3. Write the connection string value for Service Bus in an isolated Function so it uses managed identity.
   **Answer:** Do not set a connection string. Set `ServiceBus__fullyQualifiedNamespace=myns.servicebus.windows.net` and use `Connection = "ServiceBus"` in the trigger.
<!-- examples:end -->
