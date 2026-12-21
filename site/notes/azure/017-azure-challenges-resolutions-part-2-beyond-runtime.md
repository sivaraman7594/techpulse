<!-- part: Failure Scenarios, Challenges & Resolutions -->
# Azure Challenges & Resolutions Part 2 — Security, Cost, Scaling & Compliance (Claude)
> From your notes · Claude · updated 8 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Non-runtime Azure problems that hurt teams: security misconfiguration, cost, scaling, networking, CI/CD, data migration, compliance, distributed observability and containers. The common fix is least privilege, automation and guardrails before problems appear.

```mermaid
flowchart LR
    P["Part 2 challenges"] --> S["Security"]
    P --> C["Cost"]
    P --> SC["Scaling"]
    P --> N["Networking"]
    P --> CI["CI/CD"]
    P --> D["Data migration"]
    P --> CO["Compliance"]
    P --> O["Observability"]
    P --> CT["Containers"]
    S --> S1["Least privilege RBAC"]
    S --> S2["No secrets in git"]
```

### Key points
- **RBAC scope** - assign Contributor at resource group, not subscription.
- **Custom roles** - grant only the actions needed.
- **Secret leaks** - Managed Identity, Key Vault and push protection.
- **Cost** - budgets, alerts, tags and right-sizing.
- **Scaling** - autoscale rules plus load testing.
- **Networking** - Private Endpoints and correct DNS.
- **CI/CD** - OIDC auth, approvals, slot swaps.
- **Compliance** - Azure Policy and audit logs.
- **Observability** - correlation IDs across services.

### Quick example
```bash
az role assignment create \
  --assignee-object-id <principal-id> --assignee-principal-type ServicePrincipal \
  --role "Website Contributor" \
  --scope /subscriptions/<sub>/resourceGroups/rg-myapp-prod
# Azure Challenges & Resolutions Part 2 — Security, Cost, Scaling & Compliance (Claude)
```

> [!TIP]
> When asked about security hardening, start with scope: least privilege at the narrowest practical scope.
<!-- visual:end -->

## Azure Challenges & Resolutions — Part 2 (Beyond Runtime Failures)

Your first guide covered runtime failure scenarios (network, cascading failures, DB, messaging, deployment, monitoring). This covers everything ELSE that actually bites teams running .NET Core + React/Angular on Azure: security misconfigurations, cost overruns, scaling problems, networking/connectivity, CI/CD pitfalls, data migration, compliance, observability in distributed systems, and container-specific issues.

---

# Azure Challenges & Resolutions Part 2 — Security, Cost, Scaling & Compliance (Claude)

## 1.1 Overly Broad RBAC Permissions

**The challenge:** Teams often grant `Contributor` or `Owner` role at the SUBSCRIPTION level "to keep things simple," meaning any compromised credential or careless script can affect EVERY resource in that subscription, not just the one it was meant to touch.

**The resolution — Least Privilege + scoped custom roles:**
```bash
az role assignment create --assignee "user@company.com" --role "Contributor" \
  --scope /subscriptions/xxxx/resourceGroups/MyRG   # scoped to ONE resource group, not the whole subscription
```
Define custom roles with ONLY the specific permissions needed (e.g., "can restart App Service, cannot delete it") rather than reaching for built-in broad roles by default.

## 1.2 Secrets Leaking Into Source Control or Logs

**The challenge:** A connection string or API key gets committed to a git repo (even briefly, then "removed" — it's still in git history) or accidentally logged in Application Insights/console output.

**The resolution:**
- Managed Identity + Key Vault (eliminates secrets from code/config entirely — covered in your Azure guide).
- **Git pre-commit scanning** (tools like `git-secrets` or GitHub's push protection) to block commits containing credential-shaped strings BEFORE they ever reach the remote repo.
- Scrub sensitive fields from logs explicitly:
```csharp
builder.Services.AddApplicationInsightsTelemetry();
builder.Services.Configure<TelemetryConfiguration>(config =>
    config.TelemetryProcessorChainBuilder.Use(next => new SensitiveDataScrubber(next)));
```
- If a secret DOES leak, **rotate it immediately** — removing it from git history is not sufficient since it may already be cached/scraped by bots that continuously scan public repos for exposed credentials.

## 1.3 Missing or Misconfigured Network Isolation

**The challenge:** A database or storage account is left with a public endpoint and an overly permissive firewall rule (`0.0.0.0-255.255.255.255`, i.e., "allow all"), set that way during initial development and never tightened before going to production.

**The resolution:** Private Endpoints (covered in your Azure guide) for production resources, NSGs scoped to only the specific subnets that need access, and a periodic **Azure Security Center / Defender for Cloud** review — it actively flags exactly this class of misconfiguration (public exposure, missing encryption, weak firewall rules) automatically.

## 1.4 Conditional Access Lockouts

**The challenge:** An overly strict Conditional Access policy (e.g., "block all access outside India") gets applied and accidentally locks out the ENTIRE admin team, including the people who'd normally fix the policy — a genuinely common, painful real-world incident.

**The resolution:** Always maintain a **"break-glass" emergency admin account** excluded from Conditional Access policies, with its credentials stored offline/securely, specifically for this scenario. Test new Conditional Access policies in **Report-Only mode** first (evaluates and logs what WOULD have happened without actually enforcing it) before turning on enforcement.

## 1.5 DDoS / Excessive Traffic

**The challenge:** A public-facing API or frontend gets hit with a traffic flood (malicious DDoS, or even just an unexpectedly viral moment) that overwhelms normal capacity.

**The resolution:** **Azure DDoS Protection** (Standard tier) for network-layer attacks, **Web Application Firewall (WAF)** on Front Door/Application Gateway for application-layer attacks (SQL injection attempts, malicious payloads), and rate limiting at the API Management or application level (Section on rate limiting in your first resilience guide) to cap how much any single client can consume.

---

# Azure Challenges & Resolutions Part 2 — Security, Cost, Scaling & Compliance (Claude)

## 2.1 Unexpected Bill Spikes ("Bill Shock")

**The challenge:** A team leaves a large VM or an expensive always-on resource running in a dev/test environment over a weekend or after a project ends, or a runaway process (an infinite retry loop, a misconfigured autoscale rule) causes far more resource consumption than intended.

**The resolution:**
- **Azure Budgets with alerts** — configure a spending threshold with automatic email/webhook alerts at 50%/80%/100% of budget, so you find out DAYS before the invoice, not after.
```bash
az consumption budget create --budget-name MonthlyBudget --amount 5000 --time-grain Monthly \
  --start-date 2026-08-01 --end-date 2027-08-01
```
- **Auto-shutdown schedules** for Dev/Test VMs (built-in VM feature) so non-production resources aren't billed 24/7 unnecessarily.
- **Azure Advisor** cost recommendations — flags underutilized VMs/databases and suggests right-sizing or deallocating them.

## 2.2 Over-Provisioned Resources ("Just in Case" Sizing)

**The challenge:** Teams pick a larger App Service Plan tier or higher DTU/RU tier than actually needed, "to be safe," without measuring real usage — paying for capacity that's never used.

**The resolution:** Right-size based on ACTUAL metrics (CPU/memory utilization trends in Azure Monitor over at least a few weeks of real traffic, not a guess), use **autoscale** so you pay for peak capacity only during actual peaks rather than provisioning for peak 24/7, and use **Reserved Instances / Azure Hybrid Benefit** for baseline, predictable workloads where you know you'll need that capacity long-term (up to 40-60% savings over pay-as-you-go for stable workloads).

## 2.3 Forgotten / Orphaned Resources

**The challenge:** A resource group from a finished experiment or decommissioned feature is never cleaned up, quietly accumulating charges indefinitely — a very common source of accumulated waste.

**The resolution:** Tag EVERY resource with an owner and purpose (`Environment=Dev`, `Owner=TeamA`, `ExpiryDate=2026-09-01`) at creation time, and run periodic automated cleanup scripts/Azure Policies that flag or auto-delete resources past their tagged expiry, or resources with zero activity/usage metrics over an extended period.

---

# Azure Challenges & Resolutions Part 2 — Security, Cost, Scaling & Compliance (Claude)

## 3.1 Cold Start Latency (Functions, Container Apps scaled to zero)

**The challenge:** Covered briefly in your first guide — the first request after idle time waits for a new instance to spin up, sometimes multiple seconds, which is unacceptable for latency-sensitive scenarios.

**The resolution, in more depth:**
- **Premium plan for Functions** — keeps pre-warmed instances always ready.
- **Minimum replica count > 0** for Container Apps, sacrificing some "scale to zero" cost savings for consistently warm instances.
- **.NET-specific mitigation — ReadyToRun (R2R) compilation and trimming** — precompiling your app's IL to native code ahead of time reduces JIT compilation overhead during startup, meaningfully cutting cold-start time specifically for .NET workloads.
- **Keep-alive pings** (a scheduled function/timer that calls your own endpoint periodically) to prevent scale-to-zero from happening at all during business hours, accepting the cost trade-off.

## 3.2 "Noisy Neighbor" Problems in Shared/Multi-Tenant Infrastructure

**The challenge:** On shared-tier resources (like a Basic App Service Plan hosting multiple apps, or a shared Elastic Pool for SQL databases), one app/tenant's heavy load can degrade performance for OTHERS sharing that same underlying infrastructure.

**The resolution:** Move performance-critical workloads to **dedicated/isolated tiers** (Isolated App Service Environment, dedicated elastic pool capacity), and if building a genuinely multi-tenant SaaS product, deliberately choose a tenant ISOLATION MODEL (separate database per tenant vs shared database with tenant ID filtering vs separate app instance per large tenant) based on how much isolation your SLAs actually require — this is a foundational multi-tenancy design decision, not an afterthought.

## 3.3 Autoscale Misconfiguration — Scaling Too Slowly or Flapping

**The challenge:** Autoscale rules that react too slowly mean users experience degraded performance during the RAMP-UP period before new instances come online; rules that are too aggressive/sensitive can cause "flapping" — rapidly scaling out then back in repeatedly as a metric hovers right at the threshold, adding instance-startup overhead repeatedly without real benefit.

**The resolution:** Use a **cooldown period** between scale actions to prevent flapping, scale out based on a LEADING indicator (queue length for a background processor, rather than CPU which may only rise AFTER a backlog has already built up), and load-test to understand how long a new instance actually takes to become useful (Container Apps/App Service instances aren't instantly ready) — set your scale-out THRESHOLD with enough margin to start scaling BEFORE you're already in trouble.

## 3.4 N+1 Query Problems & Missing Indexes at Scale

**The challenge:** A query pattern that performs fine with 100 test rows becomes catastrophically slow with 10 million production rows — classic N+1 lazy-loading issues or missing indexes only reveal themselves under real data volume, often after go-live.

**The resolution:** Load-test against PRODUCTION-SCALE data volumes before launch (not just functional testing with small datasets), use EF Core's `.Include()` proactively for known access patterns, enable and regularly review Azure SQL's **missing index DMV recommendations**, and use Application Insights' dependency tracking to catch N+1 patterns (many rapid, near-identical SQL calls within one request) before users complain about slowness.

---

# Azure Challenges & Resolutions Part 2 — Security, Cost, Scaling & Compliance (Claude)

## 4.1 Hybrid Connectivity Failures (On-Premises to Azure)

**The challenge:** A VPN Gateway or ExpressRoute circuit connecting on-premises infrastructure to Azure drops or degrades, breaking connectivity for hybrid applications that depend on both environments.

**The resolution:** Configure **redundant connections** (a backup VPN Gateway alongside a primary ExpressRoute circuit, so if the dedicated circuit fails, traffic can fail over to the VPN path), monitor connection health via **Azure Network Watcher**, and design applications to gracefully degrade (cache recent data, queue writes for later sync) rather than hard-failing if hybrid connectivity is briefly unavailable.

## 4.2 DNS Resolution Issues in Private Networks

**The challenge:** After configuring Private Endpoints (Section on VNets in your Azure guide), a common and confusing failure is that your app STILL resolves the resource's PUBLIC IP instead of the new private IP, because Azure's default DNS doesn't automatically know about the Private Endpoint mapping.

**The resolution:** Configure a **Private DNS Zone** linked to your VNet, with the correct A record pointing the resource's standard hostname to its NEW private IP — this is a genuinely common "I set up a Private Endpoint but it's still not working" troubleshooting scenario, and the fix is almost always a missing or misconfigured Private DNS Zone link.

## 4.3 CORS Misconfiguration in Production

**The challenge:** Covered at a basic level in your integration guide, but the DEEPER challenge: a wildcard CORS policy (`AllowAnyOrigin`) works fine in dev but represents a real security gap in production (any website could make authenticated requests to your API from a user's browser if they're logged in), while an overly restrictive policy breaks legitimate cross-origin scenarios (a mobile app's webview, a partner integration).

**The resolution:** Maintain EXPLICIT, environment-specific allowed origins (never a wildcard in production, especially when `AllowCredentials` is also enabled — combining wildcard origin with credentials is actually disallowed by browsers for exactly this security reason), and use configuration (App Settings) to manage the allowed-origins list per environment rather than hardcoding it.

## 4.4 Certificate Expiry Causing Outages

**The challenge:** An SSL/TLS certificate for a custom domain silently expires, causing the site to suddenly show security warnings or fail to load entirely — a surprisingly common, entirely preventable outage cause.

**The resolution:** Use **App Service Managed Certificates** or **Azure Key Vault-integrated certificates** with AUTOMATIC renewal, rather than manually-managed certificates requiring someone to remember a renewal date. Where manual certificates are unavoidable, set an Azure Monitor alert well BEFORE expiry (e.g., 30 days out) rather than discovering it via a support ticket.

---

# Azure Challenges & Resolutions Part 2 — Security, Cost, Scaling & Compliance (Claude)

## 5.1 Environment Parity Drift ("Works on Dev, Breaks in Production")

**The challenge:** Dev, Staging, and Production environments gradually diverge in configuration (different App Settings, different scaling tiers, subtly different dependent service versions) until a deployment that worked fine in Staging fails unexpectedly in Production.

**The resolution:** Manage ALL environment configuration through **Infrastructure as Code** (Bicep/Terraform, covered in your Azure guide) so environments are provisioned from the SAME template with only intentional, explicit parameter differences — eliminating configuration drift that accumulates from manual portal changes made "just this once" in one environment but not replicated to others.

## 5.2 Secrets Management Across Pipeline Stages

**The challenge:** CI/CD pipelines need access to secrets (deployment credentials, connection strings) to actually deploy — hardcoding them in pipeline YAML is a security risk, but managing them SEPARATELY per environment/stage adds real operational complexity.

**The resolution:** Use **Azure DevOps Variable Groups linked to Key Vault** (or GitHub Actions' encrypted secrets + OIDC federation with Azure, avoiding long-lived credentials entirely) so the pipeline retrieves secrets at RUN TIME from a central, access-controlled source, never storing them directly in pipeline definition files.

## 5.3 Long-Running / Flaky CI Pipelines Slowing Down Releases

**The challenge:** As a codebase grows, the build+test+deploy pipeline gets progressively slower, and flaky tests (that fail intermittently for reasons unrelated to actual code changes) erode trust in the pipeline, leading teams to start ignoring failures or disabling tests altogether — a genuinely dangerous cultural failure mode.

**The resolution:** Parallelize test execution, cache dependencies (NuGet/npm packages) between pipeline runs rather than re-downloading every time, and actively TRACK and FIX flaky tests as a priority (quarantine known-flaky tests separately rather than letting them erode confidence in the entire suite) — a pipeline people don't trust is worse than no pipeline at all, since it creates false confidence or trained-in ignoring of real failures.

## 5.4 Database Migrations in a Zero-Downtime Deployment

**The challenge:** Deploying a new app version alongside a schema-changing database migration is genuinely tricky — if the migration runs BEFORE the new code deploys, the OLD code (still briefly running during rollout) might break against the new schema; if it runs AFTER, the NEW code briefly runs against the old schema.

**The resolution — the Expand/Contract pattern:** Make schema changes BACKWARD-COMPATIBLE in phases: first "expand" (add a new column/table alongside the old one, without removing anything — both old and new code can run fine during this phase), deploy the new code that uses the new schema, THEN "contract" (remove the old column/table) only in a LATER deployment once you're confident no code still depends on it. This avoids ever having a moment where running code and the current schema are incompatible.

---

# Azure Challenges & Resolutions Part 2 — Security, Cost, Scaling & Compliance (Claude)

## 6.1 Large-Scale Data Migration to Azure With Minimal Downtime

**The challenge:** Migrating an on-premises database with terabytes of data to Azure SQL/Cosmos DB without an unacceptably long "everything is down" cutover window.

**The resolution:** **Azure Database Migration Service (DMS)** supports ONLINE migration — it performs an initial full data copy while the source database remains LIVE and continuously serving traffic, then continuously syncs ongoing changes, and only requires a brief final cutover window (typically minutes, not hours) to switch traffic over once the target is fully caught up.

## 6.2 Schema Evolution in Event-Driven Systems

**The challenge:** Once services are publishing/consuming events (per your EDA guide), changing an event's SHAPE (adding/removing/renaming a field) risks breaking OTHER services still expecting the old shape — and unlike a monolith, you often can't deploy all affected services simultaneously.

**The resolution:** Treat event schemas with the SAME discipline as a public API contract — only ADD optional fields (never remove or rename fields consumers might depend on) for backward compatibility, version event types explicitly when a breaking change is truly unavoidable (`OrderPlacedV2`), and consider a **schema registry** (a central, enforced catalog of event schemas) for larger systems to prevent accidental incompatible changes from ever being published.

## 6.3 Multi-Region Data Consistency Conflicts

**The challenge:** With Cosmos DB configured for multi-region WRITES (not just reads), it's possible for the SAME item to be updated concurrently in two different regions before either update has replicated to the other — a genuine conflict that needs resolution.

**The resolution:** Cosmos DB provides built-in conflict resolution policies — **Last-Writer-Wins** (based on a timestamp, simplest but can silently lose one of the concurrent updates) or a **custom conflict resolution stored procedure** (application-specific merge logic, e.g., "if both updates changed different fields, merge them; if they conflicted on the same field, apply business-specific priority rules") for scenarios where silently discarding one write isn't acceptable.

## 6.4 Backup & Restore Testing (Not Just Backup Configuration)

**The challenge:** Teams configure automated backups and consider the job done, without ever actually TESTING a restore — only discovering during a real disaster that the backup was incomplete, corrupted, or that the restore process takes far longer than the business's actual RTO tolerance.

**The resolution:** Schedule periodic **restore drills** (restoring a recent backup to a separate, isolated environment and verifying data integrity and application functionality against it) as a standing operational practice, not a one-time setup step — "we have backups" and "we've verified our backups actually work and meet our RTO" are very different claims.

---

# Azure Challenges & Resolutions Part 2 — Security, Cost, Scaling & Compliance (Claude)

## 7.1 Data Residency / Sovereignty Requirements

**The challenge:** Regulatory requirements (GDPR in the EU, data localization laws in specific countries) may require that certain data NEVER leaves a specific geographic region — a genuine constraint on architecture, not just a preference.

**The resolution:** Deliberately choose Azure regions that satisfy the residency requirement for the RELEVANT data (not just where it's cheapest/fastest), be aware that some Azure services replicate data GLOBALLY by default for redundancy (verify explicitly per service whether this can be scoped/restricted), and use **Azure Policy** to actively PREVENT resources from being deployed in disallowed regions, rather than relying on manual discipline alone.

## 7.2 Audit Trail Requirements

**The challenge:** Compliance frameworks (SOC 2, HIPAA, financial regulations) often require a complete, tamper-evident audit trail of who accessed or changed what data, and when — which most applications don't build in by default.

**The resolution:** **Azure SQL Auditing** and **Azure Activity Log** provide platform-level audit trails for infrastructure/data-access events; for APPLICATION-level business events (who approved this transaction, who viewed this record), you generally need explicit application-level audit logging (an `AuditLog` table or event stream, as covered in your SQL/EDA guides) since platform logs alone won't capture business-specific context.

## 7.3 Governance at Scale — Policy Enforcement Across Many Teams/Subscriptions

**The challenge:** As an organization grows to many teams and subscriptions, ensuring consistent baseline standards (mandatory tagging, approved regions, required encryption, no public IPs on databases) manually becomes impossible to enforce reliably.

**The resolution:** **Azure Policy** definitions applied at the Management Group level (covered in your Azure Advanced guide) to AUTOMATICALLY enforce or audit these rules across every subscription underneath, and **Azure Blueprints/Landing Zones** to give new subscriptions a compliant, pre-configured starting point rather than each team configuring governance from scratch (and inevitably inconsistently).

---

# Azure Challenges & Resolutions Part 2 — Security, Cost, Scaling & Compliance (Claude)

## 8.1 Tracing a Single Request Across Multiple Microservices

**The challenge:** In a monolith, a bug is in ONE codebase's logs. In microservices, a single user request might touch 5 different services, each with its OWN logs — correlating "what happened to THIS specific request" across all of them manually is extremely difficult without a coordinated approach.

**The resolution:** **Distributed tracing with correlation IDs** — Application Insights automatically propagates an `Operation Id` across service boundaries (via HTTP headers) for .NET Core apps using its SDK, letting you view the ENTIRE request's journey across every service it touched as one connected timeline in the Application Insights "End-to-end transaction details" view, rather than manually cross-referencing timestamps across five separate log sources.

```csharp
// Ensure correlation context propagates across an outbound HTTP call to another microservice
builder.Services.AddHttpClient<IInventoryClient, InventoryClient>();   // App Insights SDK auto-instruments this
```

## 8.2 Log Volume & Cost at Scale

**The challenge:** Verbose logging (especially `Debug`/`Trace` level left enabled in production) across many microservices generates enormous log volume, both slowing down log queries and generating substantial Application Insights/Log Analytics ingestion COSTS.

**The resolution:** Use **sampling** in Application Insights (only send a representative percentage of telemetry, not 100%, for high-volume normal-operation events — you can still sample at 100% for actual EXCEPTIONS/failures, since those are rarer and more important to capture completely), and set explicit log LEVELS per environment (`Warning`+ in Production, `Debug` only in Development), rather than one blanket verbosity setting everywhere.

## 8.3 Clock Skew Across Distributed Instances

**The challenge:** If different service instances' system clocks are even slightly out of sync, timestamp-based logic (event ordering, token expiry checks, "was this within the last 5 minutes" checks) can behave inconsistently or incorrectly across instances.

**The resolution:** Azure VMs/App Service instances sync time via NTP automatically in the vast majority of cases, but for time-SENSITIVE distributed logic, prefer LOGICAL ordering (sequence numbers, vector clocks) over relying purely on wall-clock timestamps for correctness-critical decisions, and be aware this is a real, if uncommon, class of subtle distributed-systems bug worth knowing about even if you rarely hit it directly.

---

# Azure Challenges & Resolutions Part 2 — Security, Cost, Scaling & Compliance (Claude)

## 9.1 Pod Evictions Due to Resource Pressure

**The challenge:** A pod without explicit resource LIMITS can consume more memory/CPU than intended, and Kubernetes may evict it (or OTHER pods on the same node) under node resource pressure — often manifesting as mysterious, seemingly random pod restarts.

**The resolution:** ALWAYS set explicit resource `requests` and `limits` on every container spec (never leave them unset "to be safe" — that's backwards, unset limits are what CAUSE this problem), sized based on actual measured usage, not guesses.

```yaml
resources:
  requests: { memory: "256Mi", cpu: "250m" }
  limits: { memory: "512Mi", cpu: "500m" }
```

## 9.2 Image Pull Failures

**The challenge:** A pod gets stuck in `ImagePullBackOff` because the image tag doesn't exist, the registry credentials are misconfigured, or (subtly) because `:latest` was used and a newer, broken image got pushed under that same mutable tag.

**The resolution:** NEVER use the `:latest` tag in production deployments — always deploy specific, immutable version tags (`myapp:1.4.2`) so a deployment is fully reproducible and a bad push to `:latest` can't silently affect running pods that reference a specific version. Verify AKS's managed identity has proper `AcrPull` role on your Azure Container Registry.

## 9.3 Configuration Management Across Many Microservice Deployments

**The challenge:** Managing consistent configuration (environment variables, secrets, feature flags) across dozens of microservices' Kubernetes manifests becomes unwieldy with plain YAML files copy-pasted per service.

**The resolution:** **Helm charts** (templated, parameterized Kubernetes manifests) or **Kustomize** to manage configuration variance across environments/services without duplicating entire YAML files, and **Azure Key Vault Provider for Secrets Store CSI Driver** to mount Key Vault secrets directly into pods, rather than duplicating secrets as Kubernetes Secrets objects (which are only base64-encoded, not encrypted, by default).

---

## Master Challenge Index — Quick Lookup

| Category | Key Challenges Covered |
|---|---|
| Security | RBAC scope, secret leaks, network isolation, Conditional Access lockouts, DDoS |
| Cost | Bill shock, over-provisioning, orphaned resources |
| Scalability | Cold starts, noisy neighbor, autoscale flapping, N+1 at scale |
| Networking | Hybrid connectivity, Private DNS, CORS, certificate expiry |
| CI/CD | Environment drift, pipeline secrets, flaky tests, zero-downtime migrations |
| Data | Large migrations, event schema evolution, multi-region conflicts, backup testing |
| Compliance | Data residency, audit trails, governance at scale |
| Observability | Distributed tracing, log cost/volume, clock skew |
| Containers/AKS | Pod evictions, image pull failures, config management |

---

## Final Interview Framing

Across both guides, the pattern interviewers are testing for is consistent: **can you name the SPECIFIC failure mode (not just "things can go wrong"), explain WHY it happens mechanically, and describe the established Azure-specific technique to address it — including the non-obvious operational detail (restore DRILLS, not just backups; Report-Only mode before enforcing Conditional Access; the Expand/Contract migration pattern) that only comes from having actually operated systems at scale, not just having read about the services.**

<!-- examples:start -->
## More examples & practice

The note names many problems and their fixes in words. Each example below takes one of them from a realistic problem to working code and a visible outcome: a custom RBAC role, CORS by environment, a zero-downtime column rename, autoscale rules that do not flap, an N+1 query, and safe AKS container settings.

### Example 1 — A custom role that can restart an app but not delete it
**Problem:** the support team keeps asking for Contributor on the production resource group just to restart a web app. Contributor also lets them delete it.
```json
{
  "Name": "Web App Restarter",
  "IsCustom": true,
  "Description": "Can view and restart App Service apps. Cannot change or delete them.",
  "Actions": [
    "Microsoft.Web/sites/read",
    "Microsoft.Web/sites/restart/action",
    "Microsoft.Web/sites/slots/read",
    "Microsoft.Web/sites/slots/restart/action"
  ],
  "NotActions": [],
  "AssignableScopes": [ "/subscriptions/<subscription-id>/resourceGroups/rg-myapp-prod" ]
}
```
```bash
az role definition create --role-definition @restarter-role.json

az role assignment create \
  --assignee "support-team@company.com" \
  --role "Web App Restarter" \
  --scope "/subscriptions/<subscription-id>/resourceGroups/rg-myapp-prod"

# Prove the boundary: this succeeds, a delete is refused
az webapp restart -g rg-myapp-prod -n myapp-prod
az webapp delete  -g rg-myapp-prod -n myapp-prod
```
```text
(AuthorizationFailed) The client 'support-team@company.com' does not have authorization
to perform action 'Microsoft.Web/sites/delete' over scope ...
```
**Why it matters:** the role is narrow in actions (restart only) and in scope (one resource group). This is least privilege at both levels.

### Example 2 — CORS origins per environment, never a wildcard in production
**Problem:** `AllowAnyOrigin()` was used in development and shipped to production. The API uses cookies or tokens from the browser, so any website can call it.
```csharp
// appsettings.Development.json: { "Cors": { "Origins": [ "http://localhost:4200" ] } }
// App Service setting in production: Cors__Origins__0=https://app.contoso.com
//                                    Cors__Origins__1=https://admin.contoso.com
var origins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [];

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy => policy
        .WithOrigins(origins)            // explicit list only
        .WithMethods("GET", "POST", "PUT", "DELETE")
        .WithHeaders("Authorization", "Content-Type")
        .AllowCredentials());            // legal ONLY because origins are explicit
});

var app = builder.Build();
app.UseCors("Frontend");
app.MapGet("/api/ping", () => "pong").RequireCors("Frontend");
app.Run();
```
A request from an unlisted origin gets no CORS headers, and the browser blocks the response:
```text
Origin: https://evil.example   ->  response has no Access-Control-Allow-Origin header
Origin: https://app.contoso.com ->  Access-Control-Allow-Origin: https://app.contoso.com
                                    Access-Control-Allow-Credentials: true
```
**Why it matters:** allowed origins are configuration, so adding a partner is an App Setting change, not a code change. `AllowCredentials` with a wildcard origin is rejected by ASP.NET Core and browsers.

### Example 3 — Rename a column with zero downtime (expand and contract)
**Problem:** `Customers.Name` must become `FullName`. Renaming it in one deployment breaks the old app version that is still running during the rollout.

Starting table (`Customers(CustomerId, Name, City)`):

| CustomerId | Name | City |
| --- | --- | --- |
| 1 | Asha Rao | Pune |
| 2 | Li Wei | Chennai |

**Release 1: expand.** Add the new column. Old and new code both still work.
```sql
ALTER TABLE dbo.Customers ADD FullName NVARCHAR(200) NULL;

-- Backfill in small batches so the table is not locked for long
WHILE 1 = 1
BEGIN
    UPDATE TOP (5000) dbo.Customers
    SET FullName = Name
    WHERE FullName IS NULL;

    IF @@ROWCOUNT = 0 BREAK;
END
```
The new app version writes both columns and reads `FullName`:
```csharp
customer.Name = request.FullName;       // keep the old column filled for old instances
customer.FullName = request.FullName;
```
**Release 2: contract.** Only after no running version reads `Name`:
```sql
ALTER TABLE dbo.Customers ALTER COLUMN FullName NVARCHAR(200) NOT NULL;
ALTER TABLE dbo.Customers DROP COLUMN Name;
```
Result after release 2:

| CustomerId | FullName | City |
| --- | --- | --- |
| 1 | Asha Rao | Pune |
| 2 | Li Wei | Chennai |

**Why it matters:** at every moment, the schema works with both the current and the previous app version, so a rolling deployment or a rollback never fails.

### Example 4 — Autoscale rules that do not flap
**Problem:** scale out at 70% CPU and scale in at 65% makes the plan add and remove instances every few minutes. The fix is a wide gap between thresholds and a cool-down.
```bash
# App Service plan must be Standard tier or higher
az monitor autoscale create -g rg-demo \
  --resource plan-demo --resource-type Microsoft.Web/serverfarms \
  --name autoscale-plan --min-count 2 --max-count 10 --count 2

# Scale out fast: 2 instances when CPU averages above 70% for 5 minutes
az monitor autoscale rule create -g rg-demo --autoscale-name autoscale-plan \
  --condition "CpuPercentage > 70 avg 5m" --scale out 2 --cooldown 10

# Scale in slowly: 1 instance when CPU averages below 30% for 15 minutes
az monitor autoscale rule create -g rg-demo --autoscale-name autoscale-plan \
  --condition "CpuPercentage < 30 avg 15m" --scale in 1 --cooldown 20
```
```text
Time   CPU avg   Instances   Action
10:00  45%       2           none (between 30 and 70)
10:10  78%       2 -> 4      scale out (+2), cooldown 10 min
10:25  55%       4           none
11:10  25%       4 -> 3      scale in (-1), cooldown 20 min
```
For a queue worker, scale on queue length instead of CPU (a leading signal), as in the Container Apps KEDA examples.

**Why it matters:** out fast and in slow protects users during spikes and avoids paying for instance start-up over and over.

### Example 5 — Find and fix an N+1 query before launch
**Problem:** the order list page is fast with 100 test rows and takes seconds in production. Using `Orders(OrderId, CustomerId, OrderDate, Amount)` and `Customers(CustomerId, Name, City)`:
```csharp
// BAD: 1 query for orders + 1 query per order for its customer (lazy loading)
var orders = await db.Orders.Take(50).ToListAsync();
foreach (var o in orders)
    Console.WriteLine($"{o.OrderId} {o.Customer.Name}");   // lazy load per row

// GOOD: one query, only the columns the page needs
var page = await db.Orders
    .OrderByDescending(o => o.OrderDate)
    .Take(50)
    .Select(o => new { o.OrderId, o.Amount, CustomerName = o.Customer.Name })
    .ToListAsync();
```
In logs, the bad version shows the pattern Application Insights dependency tracking would also reveal:
```text
SELECT TOP(50) ... FROM Orders
SELECT ... FROM Customers WHERE CustomerId = 7
SELECT ... FROM Customers WHERE CustomerId = 9
... (48 more near-identical queries)
```
Then ask SQL Server which index it wishes it had:
```sql
SELECT TOP 5
    d.statement AS table_name,
    d.equality_columns,
    d.included_columns,
    s.user_seeks
FROM sys.dm_db_missing_index_details d
JOIN sys.dm_db_missing_index_groups g ON g.index_handle = d.index_handle
JOIN sys.dm_db_missing_index_group_stats s ON s.group_handle = g.index_group_handle
ORDER BY s.user_seeks DESC;
```
| table_name | equality_columns | included_columns | user_seeks |
| --- | --- | --- | --- |
| [MyDb].[dbo].[Orders] | [CustomerId] | [OrderDate], [Amount] | 18240 |
```sql
CREATE INDEX IX_Orders_CustomerId ON dbo.Orders (CustomerId) INCLUDE (OrderDate, Amount);
```
**Why it matters:** the query count per request, not the row count, is the number to watch. The index suggestion DMV is only a hint: check that the index is not a duplicate before creating it.

### Example 6 — AKS deployment that avoids evictions and `:latest`
**Problem:** pods restart randomly and a bad push to `:latest` broke a running rollout. The manifest below sets requests and limits, an immutable tag, and probes.
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders-api
spec:
  replicas: 3
  selector:
    matchLabels: { app: orders-api }
  template:
    metadata:
      labels: { app: orders-api }
    spec:
      containers:
        - name: api
          image: myacr.azurecr.io/orders-api:1.4.2      # immutable version tag
          ports:
            - containerPort: 8080
          resources:
            requests: { memory: "256Mi", cpu: "250m" }  # what the scheduler reserves
            limits:   { memory: "512Mi", cpu: "500m" }  # the hard cap
          readinessProbe:
            httpGet: { path: /health/ready, port: 8080 }
            initialDelaySeconds: 5
          livenessProbe:
            httpGet: { path: /health/live, port: 8080 }
            initialDelaySeconds: 15
```
```bash
# Let the cluster's kubelet identity pull from ACR (grants AcrPull)
az aks update -g rg-demo -n aks-demo --attach-acr myacr

kubectl rollout status deployment/orders-api
kubectl describe pod -l app=orders-api | grep -A3 "Last State"
```
```text
deployment "orders-api" successfully rolled out
```
**Why it matters:** with requests and limits set, Kubernetes can place pods fairly, and a leaking pod hits its own limit instead of starving its neighbours. A version tag makes every rollout reproducible.

### Practice
1. You need a service principal to deploy only to `rg-myapp-prod`. Write the role assignment with a built-in role.
   **Answer:**
   ```bash
   az role assignment create --assignee-object-id <principal-id> --assignee-principal-type ServicePrincipal \
     --role "Website Contributor" --scope /subscriptions/<sub>/resourceGroups/rg-myapp-prod
   ```
2. In Example 3, why is `DROP COLUMN Name` not in the first release?
   **Answer:** instances of the old version are still running during the rollout and still read and write `Name`. Dropping it would break them.
3. Why is `scale in at 65%` with `scale out at 70%` a bad autoscale design?
   **Answer:** the metric will keep crossing between the two close thresholds, so instances are added and removed repeatedly (flapping). Use a wide gap and longer cool-downs.
<!-- examples:end -->
