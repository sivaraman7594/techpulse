<!-- part: Azure Fundamentals & Service Overviews -->
# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)
> From your notes · Claude · updated 4 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A service-by-service Azure guide for .NET: what each service is, why it exists, how to configure it, plus interview Q&A. The core idea is that everything hangs off the Management Group, Subscription, Resource Group, Resource hierarchy, and that PaaS plus Managed Identity is the default choice.

```mermaid
flowchart TD
    MG["Management Group"] --> SUB["Subscription"]
    SUB --> RG["Resource Group"]
    RG --> APP["App Service / Functions"]
    RG --> DB["Azure SQL / Cosmos DB"]
    RG --> ST["Storage"]
    RG --> KV["Key Vault"]
    APP -->|"Managed Identity"| DB
    APP -->|"Managed Identity"| KV
    APP -->|"Managed Identity"| ST
```

### Key points
- **Hierarchy** - Management Group, Subscription, Resource Group, Resource; each level scopes policy, billing or lifecycle.
- **Resource Group** - the cleanup and lifecycle boundary; delete the group and everything in it goes.
- **Subscription** - billing and access boundary; use separate ones for Dev and Prod.
- **IaaS vs PaaS** - default to PaaS (App Service) so Azure patches the OS and runtime.
- **Functions** - serverless, event-driven, pay per execution.
- **AKS vs Container Apps** - Container Apps for simple container workloads, AKS when you need full Kubernetes control.
- **SQL vs Cosmos DB** - relational and transactional versus globally distributed NoSQL.
- **Managed Identity** - removes secrets from code; the app authenticates as itself through Entra ID.
- **Key Vault** - central, audited store for secrets, keys and certificates.

### Quick example
```bash
# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)
az group create --name rg-shop-dev --location centralindia
az group create --name rg-shop-prod --location centralindia
az group list --query "[].name" -o tsv
# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)
# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)
```

> [!TIP]
> When asked "Resource Group vs Subscription", answer in terms of purpose: Resource Group is the lifecycle boundary, Subscription is the billing and access boundary.
<!-- visual:end -->

## Azure — Complete Guide With Full Explanations, Config & Interview Q&A

Same explanatory depth as your Angular/React guides: **what it is → why it exists (the problem it solves) → how it works → config example → Interview Q&A** for every major Azure service.

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**What it is:** Azure organizes everything into a hierarchy: **Management Group → Subscription → Resource Group → Resource**.

**Why this hierarchy exists:** A large company might have hundreds of resources (databases, VMs, storage accounts) across multiple teams. Without structure, managing permissions, billing, and cleanup would be chaotic — you'd have no reliable way to answer "who owns this," "what does this cost," or "can I safely delete this without breaking something else." The hierarchy solves this at each level: **Resource Groups** let you manage a set of related resources (e.g., everything for one app) as a single unit — delete the group, everything in it goes with it, which is why it's the standard "cleanup boundary." **Subscriptions** are the billing AND access boundary — different subscriptions can have completely different owners, billing accounts, and quota limits, useful for separating Dev from Production, or one department from another. **Management Groups** exist for organizations with MANY subscriptions, letting them apply policy and access rules across all of them at once instead of configuring each subscription individually.

```bash
az group create --name MyResourceGroup --location centralindia
```

**Interview Q&A:**

**Q: What's the difference between a Resource Group and a Subscription?**
A: A Resource Group is a logical container for related resources that are typically managed and deleted together (like all resources for one application). A Subscription is a billing and access-control boundary that can contain many Resource Groups — think of the Subscription as "who pays and who has top-level access," and the Resource Group as "which resources belong together operationally."

**Q: Why would you use multiple Resource Groups instead of putting everything in one?**
A: Because Resource Groups are the natural unit for lifecycle management and access control — if Dev and Production environments share one Resource Group, you can't cleanly grant a developer access to Dev without also exposing Production, and you can't tear down just the Dev environment without risk to Production. Separate Resource Groups per environment (or per application) keep blast radius and permissions cleanly scoped.

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**What it is:** Three levels of how much infrastructure Azure manages for you vs. how much you manage yourself.

**Why this distinction matters practically (not just as trivia):** It directly determines what you're responsible for when something breaks, and how much operational overhead your team carries. With **IaaS** (Virtual Machines), YOU patch the OS, manage scaling, configure the web server — Azure just gives you the hardware/VM. With **PaaS** (App Service, Azure Functions), Azure manages the OS, runtime patching, and scaling infrastructure — you just deploy your code. With **SaaS** (Microsoft 365), you don't manage anything technical at all, just use the product. The reason this matters in real decisions: choosing IaaS when you don't need that level of control just means your team inherits patching/scaling work for no benefit — most modern .NET web apps should default to PaaS (App Service) specifically because it eliminates that overhead.

**Interview Q&A:**

**Q: When would you choose IaaS (VMs) over PaaS (App Service) for a .NET application?**
A: When you need OS-level control that PaaS doesn't expose — custom Windows services running alongside your app, specific OS-level software installed, legacy applications that can't run in App Service's sandboxed environment, or very specific networking/compliance requirements. For a standard ASP.NET Core Web API or MVC app, PaaS is almost always the better default because it removes patching and infrastructure management entirely.

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**What it is:** A fully managed PaaS for hosting web apps and APIs.

**Why it exists (the problem it solves):** Before PaaS, deploying a web app meant provisioning a VM, installing IIS or Kestrel, configuring the OS firewall, setting up SSL certificates manually, and being personally responsible for patching the OS against vulnerabilities — all before you'd written a single line of application-specific deployment work. App Service removes ALL of that: you push your code, and Azure handles the OS, the web server, SSL, and (critically) can automatically scale your app based on load, all without you touching infrastructure.

```bash
az appservice plan create --name MyPlan --resource-group MyResourceGroup --sku B1 --is-linux
az webapp create --name MyDotNetApp --resource-group MyResourceGroup --plan MyPlan --runtime "DOTNETCORE:8.0"
```

**Why "Deployment Slots" exist:** Deploying a new version directly to production risks downtime or shipping a broken build straight to users. A slot (like "staging") is a fully separate, live copy of your app where you can deploy and test the new version with production-like settings, THEN **swap** it into production — the swap is a near-instant DNS/routing change, not a redeploy, so there's effectively zero downtime, and if something's wrong, swapping back is just as fast.

```bash
az webapp deployment slot create --name MyDotNetApp --resource-group MyResourceGroup --slot staging
az webapp deployment slot swap --name MyDotNetApp --resource-group MyResourceGroup --slot staging --target-slot production
```

**Interview Q&A:**

**Q: Why use deployment slots instead of just deploying directly to production?**
A: Slots let you validate the new version against production-like configuration and traffic (you can even do a gradual traffic-split test) BEFORE it's live, and the swap itself is a routing change rather than a fresh deployment — meaning near-zero downtime and an easy, fast rollback if something's wrong, versus redeploying the old version from scratch if you deployed straight to production and it broke.

**Q: What's the difference between scaling up and scaling out in App Service, and when would you use each?**
A: Scaling UP means moving to a more powerful App Service Plan tier (more CPU/RAM per instance) — useful when a single request is resource-intensive. Scaling OUT means running MORE instances of your app behind the load balancer — useful when you have high request VOLUME rather than per-request intensity. Most production apps combine both: a reasonably capable tier, scaled out with autoscale rules based on CPU or request queue length.

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**What it is:** Event-driven, serverless compute — code that runs in response to a trigger (HTTP request, queue message, timer) without you managing any running server at all.

**Why it exists on top of App Service (which already runs your code without infrastructure management):** App Service keeps your app running continuously — you pay for that continuous availability whether or not it's handling requests. Many workloads are NOT continuous — a function that processes an uploaded file, or runs a nightly cleanup job, only needs to run for seconds, occasionally. Azure Functions' **Consumption plan** can literally scale down to ZERO instances when idle, and you're billed only for the actual execution time — a fundamentally different cost model suited to bursty, event-driven, or infrequent workloads, not "always-on" web APIs.

```csharp
[Function("CreateOrder")]
public HttpResponseData Run([HttpTrigger(AuthorizationLevel.Function, "post")] HttpRequestData req)
{
    var response = req.CreateResponse(HttpStatusCode.OK);
    return response;
}
```

**Why "cold start" is a real trade-off to understand:** Because the Consumption plan scales to zero, the FIRST request after idle time has to wait for Azure to spin up an instance before it can respond — a noticeable delay (sometimes seconds) that continuous App Service instances don't have (since they're already running). The **Premium plan** for Functions exists specifically to solve this — it keeps a small number of "pre-warmed" instances always ready, trading some of the cost savings for consistent low latency.

**Interview Q&A:**

**Q: When would you choose Azure Functions over App Service for a .NET API?**
A: When the workload is event-driven and bursty rather than continuously receiving traffic — processing messages off a queue, responding to a blob upload, running a scheduled job. If you have a standard web API receiving steady traffic all day, App Service is usually the better fit because you avoid cold-start latency and the pricing model favors continuous usage.

**Q: What causes a "cold start" in Azure Functions, and how would you mitigate it?**
A: On the Consumption plan, Azure deallocates your function's instance after a period of inactivity to avoid charging you for idle time; the next incoming request has to wait for a new instance to be provisioned and your app to initialize before it can respond. You mitigate this by moving to the Premium plan (which keeps pre-warmed instances ready) or the Dedicated (App Service) plan, at the cost of losing the "pay only when running" economics of Consumption.

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**What it is:** Both run containerized applications, but at very different levels of complexity and control.

**Why AKS exists:** If you have many microservices that need fine-grained control over networking, scaling policies, service discovery, and deployment strategies, Kubernetes is the industry-standard orchestrator for that — AKS gives you a REAL, full Kubernetes cluster, with Azure managing the control plane (the hardest part to run yourself) while you manage the worker nodes and workloads.

**Why Container Apps exists as a SEPARATE, simpler option:** Full Kubernetes has a genuinely steep learning curve — YAML manifests, networking concepts (ingress, services, pods), and operational complexity that's overkill for a team that just wants to run a handful of containerized microservices without becoming Kubernetes experts. Container Apps is built ON TOP of Kubernetes under the hood, but abstracts away almost all of that complexity, giving you serverless-style scaling (including scale-to-zero) for containers without you ever writing a Kubernetes manifest.

```bash
az containerapp create --name my-app --resource-group MyRG --image myregistry.azurecr.io/myapp:latest --ingress external
```

**Interview Q&A:**

**Q: Why would a team choose Container Apps over AKS, given AKS is more powerful?**
A: "More powerful" comes with real operational cost — someone on the team needs to understand Kubernetes concepts (pods, services, ingress controllers, RBAC) to run AKS well. If the team's actual need is "run a few containerized microservices with autoscaling," Container Apps delivers that with a fraction of the learning curve and operational burden, since Azure manages the underlying Kubernetes complexity entirely. AKS earns its complexity when you genuinely need Kubernetes-specific capabilities (custom operators, complex networking policies, specific ecosystem tools).

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**What it is:** Blob (unstructured files), Table (NoSQL key-value), Queue (messaging), and File (SMB shares) storage, all under one "Storage Account" resource.

**Why they're separate services instead of one generic "storage":** Each is optimized for a fundamentally different ACCESS PATTERN, and using the wrong one creates real problems. **Blob Storage** is built for large, unstructured files accessed via simple GET/PUT over HTTP (images, videos, backups) — trying to store structured queryable data here would be clumsy. **Table Storage** is a fast, cheap NoSQL store for simple key-value data at massive scale, when you don't need the complex querying of a real database. **Queue Storage** exists specifically for decoupling — if Component A needs to hand work to Component B without waiting for B to be immediately available, a queue lets A "drop off" the work and move on, while B processes it whenever it's ready — this is fundamentally different from Blob/Table, which are for STORING data, not for MESSAGING between components. **File Storage** exists because some legacy applications expect an actual mounted network drive (SMB protocol) — Blob storage's REST API doesn't help if your app literally calls `File.Open()` on a UNC path.

```csharp
var blobServiceClient = new BlobServiceClient(connectionString);
var containerClient = blobServiceClient.GetBlobContainerClient("uploads");
var blobClient = containerClient.GetBlobClient("myfile.pdf");
await blobClient.UploadAsync(fileStream, overwrite: true);
```

**Why Blob Storage has multiple "access tiers" (Hot/Cool/Archive):** Storage cost and retrieval cost are in tension — data you access constantly should be cheap to RETRIEVE (Hot tier), while data you rarely touch (old backups, compliance archives) should be cheap to STORE, even if retrieval is slower/costlier (Archive tier can take HOURS to retrieve). Picking the wrong tier for your access pattern means either overpaying for storage of rarely-used data, or overpaying for retrieval of frequently-used data.

**Interview Q&A:**

**Q: Why would you use Queue Storage instead of just calling another service's API directly?**
A: Direct calls create tight coupling and require BOTH services to be available and fast at the same moment — if the receiving service is slow or down, the caller either fails or blocks. A queue decouples them: the sender just needs the queue to be available (which is highly reliable), and the receiver processes messages at its own pace, providing natural buffering against traffic spikes and resilience against the receiver being temporarily unavailable.

**Q: When would you choose Archive tier over Cool tier for blob storage?**
A: Archive tier is for data you need to RETAIN (compliance, long-term backups) but essentially never need to retrieve quickly — retrieval can take hours and there's an early-deletion penalty if removed too soon. Cool tier is for data accessed infrequently but where you might still need reasonably fast access (e.g., monthly reports) — Archive would be the wrong choice if there's any realistic chance you need that data back within minutes.

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**What it is:** Azure SQL is a managed relational database (SQL Server compatible); Cosmos DB is a globally distributed NoSQL database.

**Why you'd choose one over the other — the actual decision criteria, not just "one is SQL and one isn't":** The real driver is your DATA SHAPE and SCALE requirements. Relational data with clear entities and relationships, needing strong transactional consistency (financial records, order systems where a partial update is unacceptable) fits Azure SQL's strengths — ACID transactions, joins, and a mature query language. Cosmos DB earns its place when you need **global distribution with low latency everywhere** (a single logical database automatically replicated across multiple Azure regions worldwide) — something Azure SQL doesn't do the same way — or when your data is naturally document/JSON-shaped and doesn't benefit from rigid relational structure, or when you need to scale WRITES horizontally beyond what a single relational database server can handle.

```csharp
// EF Core against Azure SQL
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("AzureSqlConnection")));

// Cosmos DB SDK
var cosmosClient = new CosmosClient(connectionString);
var container = cosmosClient.GetContainer("MyDatabase", "Orders");
await container.CreateItemAsync(order, new PartitionKey(order.Id));
```

**Why Cosmos DB's consistency levels exist as a CHOICE, not a fixed guarantee:** In a globally distributed database, there's an unavoidable trade-off between consistency (every read sees the absolute latest write, everywhere) and latency/availability (waiting for global consensus on every read is slow). Cosmos DB lets you pick where you land on that spectrum PER APPLICATION — Strong consistency for scenarios where correctness is critical even at some latency cost, Eventual consistency for scenarios (like a "like count") where a slightly stale read for a moment is a completely acceptable trade-off for much lower latency.

**Interview Q&A:**

**Q: Why not just always use Cosmos DB, since it's more scalable than Azure SQL?**
A: Scalability isn't free — Cosmos DB's pricing model (Request Units) can get expensive for workloads with complex relational queries and joins, which Cosmos DB doesn't handle as naturally as SQL. If your data is genuinely relational (orders, customers, inventory with strong referential integrity needs) and doesn't need global multi-region distribution, Azure SQL is usually simpler AND cheaper, with a query language (T-SQL) your team likely already knows well.

**Q: Explain the trade-off Cosmos DB's consistency levels represent.**
A: It's the classic distributed-systems trade-off between consistency and latency/availability. Strong consistency guarantees you always read the latest committed write, but requires waiting for that write to be confirmed across replicas, which increases latency, especially across regions. Eventual consistency returns much faster because it doesn't wait for that global confirmation, but a read might briefly return slightly stale data. Cosmos DB lets you choose per scenario, rather than forcing one global trade-off for your entire application.

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**What it is:** Entra ID is Azure's identity provider for authenticating users AND applications. Managed Identity is a feature that gives an Azure resource (like an App Service or Function) its own identity in Entra ID, WITHOUT you managing any credentials for it.

**Why Managed Identity exists — the actual problem it solves:** Before Managed Identity, if your App Service needed to read a secret from Key Vault, you'd need SOME credential to authenticate to Key Vault in the first place — which creates a chicken-and-egg problem (a secret needed to access your secrets), and that initial credential typically ended up hardcoded in configuration or a connection string, which is exactly the security risk you were trying to avoid in the first place (leaked connection strings in source control are a constant, real-world breach vector). Managed Identity solves this by having AZURE ITSELF vouch for your App Service's identity — no credential exists in your code or config AT ALL; Azure's platform automatically handles proving "this specific App Service instance is who it says it is" to other Azure services.

```csharp
// No connection string, no secret anywhere in code or config
var credential = new DefaultAzureCredential();
var secretClient = new SecretClient(new Uri("https://mykeyvault.vault.azure.net/"), credential);
KeyVaultSecret secret = await secretClient.GetSecretAsync("DbPassword");
```

**Why System-assigned vs User-assigned Managed Identity are different choices:** A System-assigned identity is tightly bound to ONE resource's lifecycle — created when the resource is created, destroyed when it's deleted, which is simple but means you can't share it. A User-assigned identity exists independently and can be attached to MULTIPLE resources — useful when several App Services or Functions all need the SAME set of permissions, so you manage that permission grant once instead of duplicating it per resource.

**Interview Q&A:**

**Q: Why is Managed Identity considered more secure than storing a connection string in App Settings?**
A: A connection string or secret, even in App Settings (not hardcoded in source), is still a credential that can be copied, logged, or exposed if App Settings are ever viewed by someone who shouldn't have that access, or accidentally exported/shared. Managed Identity means there IS no credential to leak — Azure's platform handles the authentication token issuance behind the scenes, tied to the specific resource's identity, so there's nothing for an attacker to steal even if they gain read access to your configuration.

**Q: When would you use a User-assigned Managed Identity instead of System-assigned?**
A: When multiple resources need to share the exact same set of permissions — for example, five different Function Apps that all need read access to the same Key Vault. With System-assigned, you'd have to grant Key Vault access to each of the five identities separately; with User-assigned, you create ONE identity, grant it access once, and attach it to all five resources.

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**What it is:** A managed service for storing secrets, encryption keys, and certificates securely.

**Why it exists instead of just having an encrypted `Secrets` table in your regular database:** A regular database, even encrypted, is a general-purpose data store — its access controls, audit logging, and encryption key management aren't purpose-built for the SPECIFIC needs of secret management: fine-grained per-secret access policies, automatic secret rotation, detailed audit logs of exactly who accessed which secret and when (critical for compliance), and hardware-backed key protection for actual cryptographic keys (not just passwords). Key Vault is purpose-built for exactly this, and integrates natively with Managed Identity so your app never needs to independently manage a credential to reach it.

```bash
az keyvault create --name MyKeyVault --resource-group MyResourceGroup
az keyvault secret set --vault-name MyKeyVault --name "DbPassword" --value "P@ssword123!"
```

```csharp
// Load ALL Key Vault secrets directly into IConfiguration at startup
builder.Configuration.AddAzureKeyVault(new Uri("https://mykeyvault.vault.azure.net/"), new DefaultAzureCredential());
```

**Interview Q&A:**

**Q: What's the actual security benefit of Key Vault beyond "it's where you put secrets"?**
A: Centralized, auditable access control (you can see exactly which identity accessed which secret and when), automatic secret rotation support so credentials don't stay static indefinitely, hardware security module (HSM) backing for cryptographic keys specifically, and crucially, it removes secrets from application config files/source control entirely — combined with Managed Identity, your application code never handles a raw credential to even REACH the secrets in the first place.

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**What it is:** A VNet is an isolated private network within Azure; Private Endpoints give an Azure service (like a database) a PRIVATE IP address inside your VNet, instead of only being reachable via its public internet endpoint.

**Why this matters beyond "it sounds more secure":** By default, many Azure PaaS services (like Azure SQL) are reachable via a public endpoint, protected by firewall rules and authentication — this is fine for many scenarios, but for regulated industries or high-security environments, having ANY path to your database that touches the public internet (even if firewalled) can fail compliance requirements or simply represents unnecessary exposed attack surface. A Private Endpoint makes the database reachable ONLY from within your private network — traffic never traverses the public internet at all, which is a fundamentally different security posture than "public endpoint + firewall rules," even though both can be configured to only allow your app through.

```bash
az network vnet create --resource-group MyRG --name MyVNet --address-prefix 10.0.0.0/16 --subnet-name MySubnet --subnet-prefix 10.0.0.0/24
```

**Interview Q&A:**

**Q: What's the difference between a Private Endpoint and a Service Endpoint?**
A: A Service Endpoint keeps traffic on Azure's backbone network (not the public internet) and restricts access to the service to your VNet, but the service STILL has a public IP and public DNS name — it's a routing/access optimization, not full isolation. A Private Endpoint actually gives the service a PRIVATE IP address inside your VNet — the service effectively becomes part of your private network, with no public IP involved at all for that connection path, which is the stronger isolation guarantee.

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**Why one "messaging service" isn't enough:** These solve genuinely different problems, and picking the wrong one causes real architectural pain.

**Service Bus** exists for RELIABLE, ORDERED business messaging — think "Order Placed" needing to reach the fulfillment system exactly once, in order, with guaranteed delivery (retry, dead-lettering for failed messages). This is the right tool when losing or duplicating a message has real business consequences.

**Event Grid** exists for REACTIVE, lightweight event notification — "a blob was uploaded," "a resource was created" — fire-and-forget events that many different subscribers might react to, at low volume per event, with the event itself typically small (metadata about what happened, not the full payload).

**Event Hub** exists for HIGH-VOLUME event STREAMING — telemetry from thousands of IoT devices, high-frequency logs — where the key requirements are massive throughput and the ability to REPLAY a window of recent events (multiple consumers can read the same stream independently, at their own pace), which Service Bus and Event Grid aren't built for at that scale.

```csharp
// Service Bus - reliable ordered messaging
var sender = client.CreateSender("orders-queue");
await sender.SendMessageAsync(new ServiceBusMessage("New Order #123"));
```

**Interview Q&A:**

**Q: Your app needs to process orders reliably, ensuring none are ever lost even if the processing service is temporarily down. Which messaging service, and why?**
A: Service Bus — it provides guaranteed delivery with retry and dead-lettering (messages that repeatedly fail processing are moved to a dead-letter queue for investigation rather than silently lost), and supports ordered, at-least-once delivery semantics appropriate for business-critical messages like orders. Event Grid's fire-and-forget model and Event Hub's high-throughput streaming focus don't provide the same delivery guarantees for this specific reliability requirement.

**Q: Why wouldn't you use Service Bus for IoT telemetry from 10,000 devices sending data every second?**
A: Service Bus is optimized for reliable, ordered delivery of discrete business messages, not sustained high-volume streaming — at that throughput, Event Hub's architecture (built specifically for high-ingestion-rate event streaming with partitioning and the ability to replay a time window of events to multiple independent consumers) is a much better fit, both technically and cost-wise.

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**What it is:** An Application Performance Monitoring (APM) service that automatically tracks requests, dependencies, exceptions, and performance metrics for your app.

**Why it exists beyond basic logging:** Plain logging tells you WHAT happened (an error occurred, a request was made), but doesn't easily answer questions like "which specific dependency call is causing my API to be slow," "how does this user's specific request trace across multiple services," or "what's my actual error rate trending over the last week compared to last month." Application Insights automatically instruments your app to capture this TELEMETRY (not just log lines) — request durations, dependency call timings (like how long each SQL query or HTTP call took), and can correlate all of this INTO a single request's full timeline, which is what makes diagnosing a slow or failing request in a distributed system practically possible instead of guesswork.

```csharp
builder.Services.AddApplicationInsightsTelemetry(builder.Configuration["ApplicationInsights:ConnectionString"]);
```

```csharp
// Custom tracking beyond automatic instrumentation
_telemetryClient.TrackEvent("OrderPlaced", new Dictionary<string, string> { { "OrderId", "1234" } });
```

**Interview Q&A:**

**Q: How does Application Insights help you diagnose a slow API endpoint in production?**
A: It automatically captures the timing breakdown of a request — how long the request itself took, plus how long each DEPENDENCY call within it took (database queries, outbound HTTP calls, etc.) — so instead of guessing, you can see directly whether the slowness is in your own code, a specific SQL query, or a downstream API call, often visualized as an end-to-end transaction timeline for that specific request.

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**Why CI/CD pipelines exist as a discipline, not just a nice-to-have:** Manual deployment (someone RDPs into a server or manually zips and uploads a build) is slow, inconsistent (easy to forget a step), and doesn't scale as a team grows — different people might deploy slightly differently, and there's no reliable audit trail of exactly what code is running in production and how it got there. A CI/CD pipeline makes deployment a repeatable, automated, auditable process: every deployment goes through the SAME steps (build, test, deploy), reducing human error, and — critically — makes it FAST and SAFE enough to deploy frequently (many small changes) rather than rarely (big, risky releases), which is strongly correlated with fewer production incidents in practice.

```yaml
trigger: [main]
pool: { vmImage: 'ubuntu-latest' }
steps:
  - task: UseDotNet@2
    inputs: { version: '8.0.x' }
  - script: dotnet build --configuration Release
  - task: AzureWebApp@1
    inputs: { azureSubscription: 'MyServiceConnection', appName: 'MyDotNetApp', package: '$(Build.ArtifactStagingDirectory)/**/*.zip' }
```

**Interview Q&A:**

**Q: Why deploy to a staging slot as part of the pipeline instead of directly to production?**
A: Combining CI/CD with deployment slots gives you an automated pipeline that ALSO includes a safety checkpoint — the build deploys to staging automatically, but the swap to production can be a deliberate, fast, low-risk step (potentially even gated by an approval), rather than the pipeline directly overwriting the live production app with an unverified build.

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**Why defining infrastructure in CODE, rather than clicking through the Portal, matters:** Manually configuring resources in the Azure Portal isn't repeatable, isn't version-controlled, and isn't reviewable — if a critical firewall rule or setting was configured by hand months ago, there's no record of WHY, and recreating an identical environment (for disaster recovery, or a new region) means manually redoing every click, which is slow and error-prone. Infrastructure as Code (IaC) treats your infrastructure definition like application code — checked into source control, reviewed via pull requests, and deployed repeatably and identically every time.

**Why Bicep exists when ARM templates already did this:** ARM templates (JSON) work, but verbose JSON with a lot of repetitive syntax is genuinely hard to write and read by hand — Bicep is a cleaner domain-specific language that COMPILES DOWN to ARM JSON, giving you the same underlying capability with dramatically better readability and less boilerplate, which is why Microsoft actively recommends Bicep for new projects over hand-writing ARM JSON.

```bicep
resource webApp 'Microsoft.Web/sites@2022-03-01' = {
  name: 'MyDotNetApp'
  location: 'centralindia'
  properties: { serverFarmId: appPlan.id }
}
```

**Interview Q&A:**

**Q: Why would a team choose Terraform over Bicep for an Azure-only environment?**
A: Bicep is Azure-specific and has the tightest, most immediate integration with new Azure features (since it's Microsoft's own tool). Terraform's advantage is being CLOUD-AGNOSTIC — if a team manages infrastructure across Azure AND AWS/GCP, or wants to avoid vendor lock-in on their IaC tooling specifically, Terraform's single consistent syntax across providers is valuable, even at the cost of sometimes lagging slightly behind Bicep for the newest Azure-specific features.

---

# Azure Complete Guide — Concepts, Configuration & Interview Q&A (Claude)

**Why autoscaling exists as a configured RULE rather than just "always run at max capacity":** Running at maximum capacity 24/7 "just in case" wastes money on unused capacity during low-traffic periods (nights, weekends) — but manually scaling up/down on a schedule doesn't handle UNEXPECTED spikes (a sudden traffic surge from a marketing campaign or viral moment). Autoscale rules solve both: they scale OUT automatically when a metric (CPU, queue length, request count) crosses a threshold, and scale back IN when demand drops, so you pay roughly proportional to actual demand while still handling unexpected spikes without manual intervention.

```bash
az monitor autoscale create --resource-group MyRG --resource MyPlan --resource-type Microsoft.Web/serverfarms \
  --name autoscale-setting --min-count 1 --max-count 5 --count 1
```

**Interview Q&A:**

**Q: What metric would you use to trigger autoscaling for a queue-processing background service, versus a web API?**
A: For a web API, CPU utilization or request queue length per instance are typical triggers — high CPU or a growing request backlog signals you need more instances to keep response times acceptable. For a queue-processing service, the more direct and meaningful signal is the QUEUE LENGTH itself (how many unprocessed messages are waiting) — scaling based on CPU alone could miss the real bottleneck if the service is I/O-bound waiting on a downstream dependency rather than CPU-bound.

---

## Final Note on How to Use This for Interviews

For any "explain Azure service X" question, the strongest answers follow the same shape used throughout this guide: **what it is → the SPECIFIC problem it solves (with a "without this, you'd have to..." example) → a short config/code snippet → when you'd actually choose it over the alternative**. Azure interviews in particular reward this comparative framing — "why THIS service and not that one" is asked far more often than "what does this service do" in isolation, because real architecture decisions are always a comparison between viable alternatives, not a single obvious choice.

<!-- examples:start -->
## More examples & practice

The guide explains each service and gives one short snippet. These examples go further with complete, working setups: deployment slots with a swap and rollback, a queue-triggered function, Managed Identity with Key Vault and Azure SQL, Service Bus dead-lettering, a full Bicep template, and resource-group governance (tags, access, locks).

### Example 1 — Deployment slots: deploy, test, swap, roll back
The guide creates an App Service plan with `B1` and then a slot. Deployment slots need the **Standard (S1) tier or higher**, so use `S1`. This script also keeps an environment setting that stays with the slot.
```bash
RG=rg-shop-dev
PLAN=plan-shop-dev
APP=app-shop-dev-001        # must be globally unique

az appservice plan create -g $RG -n $PLAN --sku S1 --is-linux
az webapp create -g $RG -p $PLAN -n $APP --runtime "DOTNETCORE:8.0"

# Staging slot, copying the production configuration
az webapp deployment slot create -g $RG -n $APP --slot staging --configuration-source $APP

# Slot settings do NOT move during a swap
az webapp config appsettings set -g $RG -n $APP --slot-settings ASPNETCORE_ENVIRONMENT=Production
az webapp config appsettings set -g $RG -n $APP --slot staging --slot-settings ASPNETCORE_ENVIRONMENT=Staging

# Deploy the build to staging only
az webapp deploy -g $RG -n $APP --slot staging --src-path ./publish.zip --type zip

# Smoke test the staging URL before anyone sees it
HOST=$(az webapp deployment slot list -g $RG -n $APP --query "[0].defaultHostName" -o tsv)
curl -fsS "https://$HOST/health"

# Go live
az webapp deployment slot swap -g $RG -n $APP --slot staging --target-slot production

# Something wrong? Swap back, the old version is now in the staging slot
az webapp deployment slot swap -g $RG -n $APP --slot staging --target-slot production
```
```text
{"status":"Healthy"}
```
**Why it matters:** The swap warms up the staging instance first and then switches routing, so users see no downtime, and the previous version stays in the staging slot as an instant rollback.

### Example 2 — A queue-triggered Azure Function (isolated worker, .NET 8)
The guide's function uses an HTTP trigger. Functions are most useful for background work, so here is a function that processes messages from a Storage queue.
```csharp
// Program.cs
using Microsoft.Azure.Functions.Worker;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

var host = new HostBuilder()
    .ConfigureFunctionsWebApplication()
    .ConfigureServices(services =>
    {
        services.AddApplicationInsightsTelemetryWorkerService();
        services.ConfigureFunctionsApplicationInsights();
    })
    .Build();

host.Run();
```
```csharp
// ProcessOrder.cs  (package: Microsoft.Azure.Functions.Worker.Extensions.Storage.Queues)
using Microsoft.Azure.Functions.Worker;
using Microsoft.Extensions.Logging;

public class ProcessOrder(ILogger<ProcessOrder> logger)
{
    [Function("ProcessOrder")]
    public void Run([QueueTrigger("orders", Connection = "AzureWebJobsStorage")] string message)
    {
        logger.LogInformation("Processing order message: {Message}", message);
        // throw here to retry; after 5 failed attempts the message moves to "orders-poison"
    }
}
```
Create the Function App on the Consumption plan:
```bash
az storage account create -g rg-shop-dev -n stshopfunc001 --sku Standard_LRS
az functionapp create -g rg-shop-dev -n func-shop-orders-001 \
  --storage-account stshopfunc001 --consumption-plan-location centralindia \
  --runtime dotnet-isolated --runtime-version 8.0 --functions-version 4 --os-type Linux
```
```text
Executing 'Functions.ProcessOrder' (Reason='New queue message detected on 'orders'.')
Processing order message: {"orderId":123}
Executed 'Functions.ProcessOrder' (Succeeded)
```
**Why it matters:** Nothing runs (and you pay nothing) while the queue is empty. When messages arrive, the platform scales out instances. If cold start is a problem, move to a Premium plan with pre-warmed instances, as the guide explains.

### Example 3 — Managed Identity to Key Vault and Azure SQL, with no secrets
The guide shows `DefaultAzureCredential`, but not the setup that makes it work. First give the web app an identity and let it read secrets:
```bash
PRINCIPAL_ID=$(az webapp identity assign -g rg-shop-dev -n app-shop-dev-001 --query principalId -o tsv)

az keyvault create -g rg-shop-dev -n kv-shop-dev-001 --enable-rbac-authorization true
KV_ID=$(az keyvault show -n kv-shop-dev-001 --query id -o tsv)

az role assignment create --assignee-object-id $PRINCIPAL_ID --assignee-principal-type ServicePrincipal \
  --role "Key Vault Secrets User" --scope $KV_ID
```
Load the secrets into configuration in the app (packages `Azure.Identity` and `Azure.Extensions.AspNetCore.Configuration.Secrets`):
```csharp
using Azure.Identity;

var builder = WebApplication.CreateBuilder(args);

// Locally DefaultAzureCredential uses your az login; in Azure it uses the managed identity
builder.Configuration.AddAzureKeyVault(
    new Uri(builder.Configuration["KeyVault:Uri"]!), new DefaultAzureCredential());

var app = builder.Build();
// A secret named "ConnectionStrings--Default" appears as ConnectionStrings:Default
app.MapGet("/", (IConfiguration cfg) => cfg["ConnectionStrings:Default"] is null ? "missing" : "loaded");
app.Run();
```
For Azure SQL you can skip the password too. Create a database user for the identity (run as an Entra admin of the database):
```sql
CREATE USER [app-shop-dev-001] FROM EXTERNAL PROVIDER;
ALTER ROLE db_datareader ADD MEMBER [app-shop-dev-001];
ALTER ROLE db_datawriter ADD MEMBER [app-shop-dev-001];
```
and use this connection string:
```text
Server=tcp:sql-shop-dev.database.windows.net,1433;Database=shop;Authentication=Active Directory Default;Encrypt=True;
```
**Why it matters:** No password exists anywhere. Access is granted by role assignments you can audit and remove. A secret needed by the app can also be referenced in App Settings as `@Microsoft.KeyVault(SecretUri=...)`, without any code.

### Example 4 — Service Bus: complete, dead-letter and inspect
The guide only sends a message. A real consumer has to decide what happens to a message that cannot be processed. First create a queue with a delivery limit:
```bash
az servicebus namespace create -g rg-shop-dev -n sb-shop-dev-001 --location centralindia --sku Standard
az servicebus queue create -g rg-shop-dev --namespace-name sb-shop-dev-001 -n orders-queue \
  --max-delivery-count 5 --lock-duration PT1M --enable-dead-lettering-on-message-expiration true
```
```csharp
using System.Text.Json;
using Azure.Identity;
using Azure.Messaging.ServiceBus;

await using var client = new ServiceBusClient("sb-shop-dev-001.servicebus.windows.net", new DefaultAzureCredential());
await using var processor = client.CreateProcessor("orders-queue",
    new ServiceBusProcessorOptions { MaxConcurrentCalls = 4, AutoCompleteMessages = false });

processor.ProcessMessageAsync += async args =>
{
    try
    {
        var order = JsonSerializer.Deserialize<Order>(args.Message.Body.ToString());
        if (order is null || order.Total <= 0)
        {
            // Will never succeed: park it for a human instead of retrying
            await args.DeadLetterMessageAsync(args.Message, "InvalidOrder", "Total must be positive");
            return;
        }
        await SaveAsync(order);                       // your real work
        await args.CompleteMessageAsync(args.Message);
    }
    catch (JsonException ex)
    {
        await args.DeadLetterMessageAsync(args.Message, "BadJson", ex.Message);
    }
    catch (HttpRequestException)
    {
        await args.AbandonMessageAsync(args.Message); // temporary problem: retry later
    }
};
processor.ProcessErrorAsync += args => { Console.WriteLine(args.Exception.Message); return Task.CompletedTask; };

await processor.StartProcessingAsync();
Console.ReadLine();
await processor.StopProcessingAsync();

static Task SaveAsync(Order o) => Task.CompletedTask;     // placeholder
record Order(int OrderId, decimal Total);
```
Read what ended up in the dead-letter sub-queue:
```csharp
await using var dlq = client.CreateReceiver("orders-queue",
    new ServiceBusReceiverOptions { SubQueue = SubQueue.DeadLetter });
foreach (var m in await dlq.ReceiveMessagesAsync(maxMessages: 10, maxWaitTime: TimeSpan.FromSeconds(5)))
    Console.WriteLine($"{m.MessageId}: {m.DeadLetterReason} - {m.DeadLetterErrorDescription}");
```
```text
a1f3...: InvalidOrder - Total must be positive
```
**Why it matters:** This is the "none are ever lost" behavior from the guide. Abandoned messages retry up to `max-delivery-count` times and are then dead-lettered automatically. Grant the app the "Azure Service Bus Data Receiver" and "Azure Service Bus Data Sender" roles so no connection string is needed.

### Example 5 — A complete Bicep template
The guide's Bicep snippet refers to `appPlan`, which is not defined. This template creates the plan, Application Insights, the web app with a managed identity, and a staging slot.
```bicep
@description('Short name used to build resource names')
param appName string
param location string = resourceGroup().location

@allowed(['S1', 'P1v3'])
param skuName string = 'S1'

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: 'plan-${appName}'
  location: location
  kind: 'linux'
  sku: {
    name: skuName
  }
  properties: {
    reserved: true          // required for Linux plans
  }
}

resource insights 'Microsoft.Insights/components@2020-02-02' = {
  name: 'appi-${appName}'
  location: location
  kind: 'web'
  properties: {
    Application_Type: 'web'
  }
}

resource web 'Microsoft.Web/sites@2023-12-01' = {
  name: 'app-${appName}'
  location: location
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'DOTNETCORE|8.0'
      appSettings: [
        {
          name: 'APPLICATIONINSIGHTS_CONNECTION_STRING'
          value: insights.properties.ConnectionString
        }
      ]
    }
  }
}

resource staging 'Microsoft.Web/sites/slots@2023-12-01' = {
  parent: web
  name: 'staging'
  location: location
  properties: {
    serverFarmId: plan.id
  }
}

output principalId string = web.identity.principalId
```
Preview, then deploy:
```bash
az deployment group what-if -g rg-shop-dev -f main.bicep -p appName=shop-dev-001
az deployment group create  -g rg-shop-dev -f main.bicep -p appName=shop-dev-001
```
```text
"outputs": { "principalId": { "type": "String", "value": "00000000-0000-0000-0000-000000000000" } }
```
**Why it matters:** `plan.id` and `insights.properties.ConnectionString` let Bicep work out the creation order for you. `what-if` shows what will change before anything changes, and the `principalId` output feeds the role assignment from Example 3.

### Example 6 — Resource group governance: tags, access and a delete lock
The guide says the resource group is the lifecycle and access boundary. Here is how you enforce that.
```bash
az group create -n rg-shop-dev -l centralindia --tags env=dev owner=shop-team costCenter=1234
RG_ID=$(az group show -n rg-shop-dev --query id -o tsv)

# Developers get Contributor on dev only
az role assignment create --assignee dev-team@contoso.com --role Contributor --scope $RG_ID

# Production cannot be deleted by accident
az lock create --name no-delete --lock-type CanNotDelete --resource-group rg-shop-prod

# Everything tagged env=dev, across the subscription
az resource list --tag env=dev --query "[].{name:name, type:type}" -o table
```
```text
Name                  Type
--------------------  ------------------------------------
plan-shop-dev         Microsoft.Web/serverfarms
app-shop-dev-001      Microsoft.Web/sites
kv-shop-dev-001       Microsoft.KeyVault/vaults
```
Trying to delete the locked group fails:
```text
(ScopeLocked) The scope '/subscriptions/<id>/resourceGroups/rg-shop-prod' cannot perform delete operation because following scope(s) are locked: '/subscriptions/<id>/resourceGroups/rg-shop-prod'. Please remove the lock and try again.
```
Cleaning up the dev environment is one command: `az group delete -n rg-shop-dev --yes --no-wait`.

**Why it matters:** Tags answer "who owns this and what does it cost", RBAC at group scope limits the blast radius, and a lock turns "delete the group and everything goes" from a risk into a deliberate step.

### Practice
1. Scale the App Service plan `plan-shop-dev` out to 3 instances with the CLI.
   **Answer:** `az appservice plan update -g rg-shop-dev -n plan-shop-dev --number-of-workers 3`
2. Which built-in role lets an app read secrets from an RBAC-enabled Key Vault, but not change them?
   **Answer:** Key Vault Secrets User (assign it to the app's managed identity at the vault scope).
3. Move the blob `reports/2024.pdf` to the Cool tier.
   **Answer:** `az storage blob set-tier --account-name stshop001 --container-name reports --name 2024.pdf --tier Cool --auth-mode login`
<!-- examples:end -->
