<!-- part: Failure Scenarios, Challenges & Resolutions -->
# Azure Problems & Fixes — App Service, Identity, SQL, Cosmos DB & Functions (Grok)
> From your notes · Azure · Grok · updated 7 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A troubleshooting catalogue of real production problems for ASP.NET Core with React or Angular on Azure. Each entry has symptom, root cause, resolution and prevention; the first step is always to read the logs.

```mermaid
flowchart TD
    S["App fails after deploy"] --> L["Read logs: Log stream / App Insights"]
    L --> Q{"HTTP 500.30?"}
    Q -->|"Yes"| R1["Startup exception: config, DB, missing runtime"]
    Q -->|"No"| R2["Check status code class"]
    R1 --> F["Fix settings, redeploy"]
    R2 --> F
```

### Key points
- **500.30** - ASP.NET Core failed to start; usually bad config, missing connection string or runtime mismatch.
- **Log stream** - fastest view of startup errors.
- **App settings** - environment variables override appsettings.json.
- **CORS** - SPA calls fail unless the API allows the SPA origin.
- **Health check path** - failing probes cause restarts.
- **Always On** - avoids idle unload on dedicated plans.
- **SPA routing** - needs fallback to index.html.
- **Prevention** - staging slots, health checks, alerts.

### Quick example
```kusto
AppServiceConsoleLogs
| where TimeGenerated > ago(1h)
| where ResultDescription has_any ("Unhandled exception", "Application startup exception")
| project TimeGenerated, ResultDescription
| order by TimeGenerated desc
// Returns the most recent startup failures
```

> [!TIP]
> Show a method: logs, then configuration, then dependencies, then code; do not guess at fixes.
<!-- visual:end -->

## Complete Azure Problems, Failures & Resolution Guide  
**.NET Core + React + Angular — Every Major Challenge with Full Step-by-Step Fixes**

This document focuses **only** on real problems that occur in production and development when building applications with:

- ASP.NET Core (Web API / MVC / Minimal APIs / Blazor)
- React (SPA + Azure backend)
- Angular (SPA + Azure backend)

Every entry contains:
- **Problem / Failure symptom**
- **Root cause explanation**
- **Full resolution steps**
- **Code / CLI / Portal examples**
- **Prevention tips**

---

## 1. Azure App Service Problems

### 1.1 HTTP 500.30 – In-Process Start Failure

**Symptom**  
App shows `HTTP Error 500.30 - ASP.NET Core app failed to start` after deployment.

**Root Cause**  
Unhandled exception during startup (`Program.cs` / `Startup.cs`), missing configuration, wrong connection string, or DI failure.

**Full Resolution Steps**

1. Open Kudu: `https://<your-app>.scm.azurewebsites.net`
2. Go to **Debug console → CMD/PowerShell** → navigate to `LogFiles`
3. Open `eventlog.xml` or use **Log Stream** in Azure Portal.
4. Look for the actual .NET exception (NullReference, configuration missing, etc.).
5. Common fixes:
   - Missing Application Setting → add it in **Configuration → Application settings**.
   - Connection string null → check name matches exactly (case-insensitive for env vars).
   - DI failure → register the service correctly.

**Example (.NET Core)**
```csharp
// Bad – throws if setting missing
var conn = builder.Configuration["ConnectionStrings:Default"];

// Good
var conn = builder.Configuration.GetConnectionString("Default")
    ?? throw new InvalidOperationException("Connection string 'Default' not found");
```

**Prevention**  
Always use `IHostEnvironment` checks and validate configuration at startup with `builder.Configuration.GetRequiredSection(...)` or Options pattern validation.

---

### 1.2 HTTP 500.31 – ANCM Failed to Find Native Dependencies / Wrong Runtime

**Symptom**  
`HTTP Error 500.31 - Failed to find available native dependencies` or runtime version mismatch.

**Root Cause**  
App targets a .NET version not installed on the App Service, or bitness mismatch (x86 vs x64).

**Full Resolution Steps**

1. Portal → App Service → **Configuration → General settings**.
2. Set **Stack** to the correct .NET version (e.g. .NET 8, .NET 9).
3. Set **Platform** to 64 Bit (recommended).
4. In project file ensure:
```xml
<TargetFramework>net8.0</TargetFramework>
<PlatformTarget>x64</PlatformTarget>
```
5. If using self-contained publish:
```bash
dotnet publish -c Release -r win-x64 --self-contained true
```
6. Restart the app.

**Prevention**  
Pin the runtime in CI and use framework-dependent deployment when the App Service stack is reliable.

---

### 1.3 HTTP 502.5 – Process Failure

**Symptom**  
`HTTP Error 502.5 - Process Failure`.

**Root Cause**  
The .NET process started then immediately crashed (same as 500.30 but reported differently).

**Resolution**  
Same as 500.30 – check Log Stream / `eventlog.xml` and fix the startup exception.

---

### 1.4 App Works Locally but Fails in Azure

**Symptom**  
Everything perfect on localhost, 500 or connection errors only in Azure.

**Root Causes & Resolutions**

| Cause | Resolution |
|-------|------------|
| Missing Application Settings | Copy all settings from `launchSettings` / `appsettings.Development.json` into Azure Portal Configuration |
| Connection string uses `localhost` | Change to Azure SQL / Cosmos endpoint |
| Uses Windows Authentication | Switch to Managed Identity or SQL auth |
| File path differences (`\` vs `/`) | Use `Path.Combine` and `IWebHostEnvironment.ContentRootPath` |
| Culture / DateTime parsing | Always use `CultureInfo.InvariantCulture` for parsing |

**Example fix for connection string**
```csharp
// appsettings.json (local)
"DefaultConnection": "Server=localhost;Database=MyDb;Trusted_Connection=True"

// Azure Application Setting
"DefaultConnection": "Server=tcp:myserver.database.windows.net,1433;Authentication=Active Directory Default;Database=MyDb;Encrypt=True"
```

---

### 1.5 Users Logged Out After Slot Swap or Scale-Out

**Symptom**  
After deployment slot swap or scaling to multiple instances, all users are logged out.

**Root Cause**  
Data Protection keys are different on each instance / slot.

**Full Resolution Steps**

1. Create a Storage Account (or use existing).
2. Create a container (e.g. `dataprotection-keys`).
3. Enable Managed Identity on App Service.
4. Assign **Storage Blob Data Contributor** role to the identity.
5. In `Program.cs`:

```csharp
builder.Services.AddDataProtection()
    .PersistKeysToAzureBlobStorage(
        new Uri("https://<storage>.blob.core.windows.net/dataprotection-keys/keys.xml"),
        new DefaultAzureCredential())
    .SetApplicationName("MyApp"); // important for multiple apps sharing keys
```

6. Restart and test login → swap → login still works.

---

### 1.6 Always On / Background Service Stops

**Symptom**  
`IHostedService` / `BackgroundService` stops working after some idle time.

**Root Cause**  
App Service unloads the process when idle (if Always On is off).

**Resolution**  
Portal → Configuration → General settings → **Always On = On** (requires Basic tier or higher).  
Better long-term: move background work to Azure Functions or Container Apps Jobs.

---

## 2. Managed Identity & Authentication Problems

### 2.1 401 / 403 When Calling Azure SQL / Storage / Key Vault / Cosmos

**Symptom**  
`Unauthorized` or `Forbidden` even though Managed Identity is enabled.

**Root Cause**  
- Identity not enabled  
- Wrong role (control-plane instead of data-plane)  
- Role assigned at wrong scope  
- Token still cached with old permissions  

**Full Resolution Steps (example for Azure SQL)**

1. Portal → App Service → **Identity** → System assigned → **On** → Save. Note the Object (Principal) ID.
2. Connect to Azure SQL as Entra admin and run:
```sql
CREATE USER [<app-name>] FROM EXTERNAL PROVIDER;
ALTER ROLE db_datareader ADD MEMBER [<app-name>];
ALTER ROLE db_datawriter ADD MEMBER [<app-name>];
```
3. Connection string must be:
```
Server=tcp:myserver.database.windows.net,1433;Authentication=Active Directory Default;Database=mydb;Encrypt=True;
```
4. Restart the App Service (important – forces new token).
5. Test again.

**For Storage**
```bash
az role assignment create \
  --assignee <principal-id> \
  --role "Storage Blob Data Contributor" \
  --scope /subscriptions/.../storageAccounts/<account>
```

**For Cosmos DB** (special case – data plane roles often need CLI)
```bash
az cosmosdb sql role assignment create \
  --account-name <account> \
  --resource-group <rg> \
  --scope "/" \
  --principal-id <principal-id> \
  --role-definition-id 00000000-0000-0000-0000-000000000002
```

---

### 2.2 Local Works, Azure Fails (Identity)

**Symptom**  
`DefaultAzureCredential` works on developer machine, fails in Azure.

**Root Cause**  
Locally it uses your Azure CLI / Visual Studio identity. In Azure it uses the app’s Managed Identity, which has no permissions.

**Resolution**  
Grant the **Managed Identity** (not your user) the required roles. Then restart the app.

---

### 2.3 DefaultAzureCredential Picks Wrong Credential in Production

**Symptom**  
Sometimes works, sometimes fails, or uses unexpected identity.

**Resolution**  
Use explicit credential in production:

```csharp
TokenCredential credential = builder.Environment.IsProduction()
    ? new ManagedIdentityCredential()
    : new DefaultAzureCredential();
```

---

## 3. Azure SQL Database Problems

### 3.1 Firewall Blocks Connection

**Symptom**  
`Cannot open server ... requested by the login. Client with IP address ... is not allowed to access the server.`

**Resolution Options (in order of preference)**

1. **Best**: Private Endpoint + VNet Integration (no public IP needed).
2. Add App Service outbound IPs (Portal → App Service → Properties → Outbound IP addresses) to SQL firewall (fragile – IPs can change).
3. Temporarily enable “Allow Azure services and resources to access this server” (less secure).

---

### 3.2 Transient Failures (40613, Timeouts, etc.)

**Symptom**  
Random `SqlException` with error numbers 40613, 40197, 40501, 49918, etc.

**Resolution**  
Enable retry in EF Core:

```csharp
options.UseSqlServer(connectionString, sql =>
{
    sql.EnableRetryOnFailure(
        maxRetryCount: 5,
        maxRetryDelay: TimeSpan.FromSeconds(30),
        errorNumbersToAdd: null);
});
```

Also set `CommandTimeout` appropriately for long queries.

---

### 3.3 Login Failed for User (Managed Identity)

**Symptom**  
`Login failed for user '<token-identified principal>'`

**Resolution**  
1. Confirm Entra admin is set on the SQL server.  
2. Confirm `CREATE USER ... FROM EXTERNAL PROVIDER` was run.  
3. Confirm the name matches the App Service name (system-assigned) or Managed Identity name (user-assigned).  
4. Restart app after granting permissions.

---

## 4. Azure Cosmos DB Problems

### 4.1 403 Forbidden with Managed Identity

**Symptom**  
Works with key, fails with Managed Identity.

**Root Cause**  
You assigned `Contributor` on the resource group (control plane). Data plane needs special roles.

**Resolution**  
Use the CLI command shown in section 2.1 for Cosmos DB data-plane roles.

---

### 4.2 429 Too Many Requests (RU Exhaustion)

**Symptom**  
Frequent 429 responses, high latency.

**Resolution Steps**

1. Check Metrics → Total Request Units.
2. Identify hot partition (Metrics → Normalized RU Consumption by Partition Key Range).
3. Options:
   - Increase autoscale max RU/s.
   - Change partition key to higher cardinality.
   - Optimise queries (point reads instead of queries, project only needed fields).
   - Use bulk execution for large imports.

**Example – point read instead of query**
```csharp
// Bad (cross-partition possible)
var item = container.GetItemLinqQueryable<MyEntity>()
    .Where(x => x.Id == id).FirstOrDefault();

// Good
var response = await container.ReadItemAsync<MyEntity>(id, new PartitionKey(partitionKeyValue));
```

---

## 5. Azure Storage Problems

### 5.1 403 Authentication Failed (Managed Identity)

**Same as section 2** – assign `Storage Blob Data Contributor` (data plane), not just `Contributor`.

### 5.2 Public Container Accidentally Left Open

**Symptom**  
Anyone can read/write blobs.

**Resolution**  
1. Portal → Storage Account → Containers → change Public access level to **Private**.  
2. Use SAS tokens with short expiry or Managed Identity from the backend only.  
3. For React/Angular direct upload, use **user delegation SAS** generated by the .NET backend.

**Example – generate user delegation SAS from .NET**
```csharp
var blobServiceClient = new BlobServiceClient(uri, new DefaultAzureCredential());
var userDelegationKey = await blobServiceClient.GetUserDelegationKeyAsync(
    DateTimeOffset.UtcNow, DateTimeOffset.UtcNow.AddHours(1));

var sasBuilder = new BlobSasBuilder
{
    BlobContainerName = container,
    BlobName = blobName,
    Resource = "b",
    ExpiresOn = DateTimeOffset.UtcNow.AddHours(1)
};
sasBuilder.SetPermissions(BlobSasPermissions.Write | BlobSasPermissions.Create);

var sas = sasBuilder.ToSasQueryParameters(userDelegationKey, accountName).ToString();
```

Frontend (React/Angular) then uploads directly to the SAS URL.

---

## 6. Azure Key Vault Problems

### 6.1 Key Vault Reference Shows as Unresolved

**Symptom**  
In App Service Configuration the value appears as `@Microsoft.KeyVault(...)` instead of the secret.

**Resolution Steps**

1. Confirm Managed Identity is **On**.
2. Grant the identity **Key Vault Secrets User** role on the vault.
3. If firewall is enabled:
   - Allow the App Service outbound IPs, **or**
   - Use Private Endpoint + Private DNS, **or**
   - Enable “Allow trusted Microsoft services”.
4. Restart the App Service (sometimes required).
5. If still failing, toggle System-assigned identity Off → On.

### 6.2 429 Too Many Requests from Key Vault

**Symptom**  
Throttling when reading secrets.

**Resolution**  
Never read secrets on every request. Cache them:

```csharp
builder.Services.AddSingleton<ISecretCache, SecretCache>();

// Inside cache – fetch once, refresh periodically or on failure
```

Or use App Configuration + Key Vault references with refresh.

---

## 7. Networking & Private Endpoint Problems

### 7.1 Timeout After Enabling Private Endpoint

**Symptom**  
Application suddenly cannot reach SQL / Storage / Key Vault after “securing” them.

**Root Cause**  
DNS still resolves to the public IP, or no route exists from the App Service.

**Full Resolution Steps**

1. Create Private Endpoint for the resource.
2. Create Private DNS zone (`privatelink.database.windows.net`, `privatelink.blob.core.windows.net`, `privatelink.vaultcore.azure.net`, etc.).
3. Link the Private DNS zone to the VNet used by App Service VNet Integration.
4. Enable **VNet Integration** on the App Service (Regional).
5. Disable public network access on the data service.
6. From Kudu console run `nslookup <your-server>.database.windows.net` – it must return a private IP (10.x.x.x).
7. Restart App Service.

---

### 7.2 SNAT Port Exhaustion

**Symptom**  
Intermittent outbound connection failures under load.

**Root Cause**  
App Service has limited outbound SNAT ports.

**Resolution**  
1. Use VNet Integration + NAT Gateway (gives many more ports).  
2. Reduce connection churn (reuse HttpClient, SqlConnection pooling, etc.).  
3. Prefer connection pooling and long-lived clients.

---

## 8. Frontend-Specific Problems (React & Angular)

### 8.1 CORS Errors

**Symptom**  
Browser console: `Access-Control-Allow-Origin` missing or credentials issue.

**Resolution (.NET Core)**

```csharp
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins("http://localhost:4200", "https://myangularapp.azurestaticapps.net",
                           "http://localhost:3000", "https://myreactapp.azurestaticapps.net")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials(); // only if you use cookies / auth headers
    });
});

app.UseCors("AllowFrontend");
```

For Azure Static Web Apps, also configure `staticwebapp.config.json` if needed.

### 8.2 Authentication Redirect / Token Issues (MSAL)

**React (MSAL.js) / Angular (@azure/msal-angular) common failures**

| Problem | Resolution |
|---------|------------|
| Redirect URI mismatch | Exact match in App Registration (including trailing slash rules) |
| `AADSTS50011` | Add the exact redirect URI used by the SPA |
| Token expired / silent acquire fails | Implement proper `acquireTokenSilent` + fallback to `acquireTokenPopup` / redirect |
| CORS on token endpoint | Never call token endpoint from browser with client secret – use PKCE (public client) |
| Conditional Access blocking | Test with a user not subject to the policy or adjust policy |

**Correct SPA App Registration settings**
- Platform: Single-page application
- Redirect URIs: `http://localhost:4200`, `https://your-app.azurestaticapps.net`
- Implicit grant: **unchecked** (use Auth Code + PKCE)
- API permissions: delegated permissions to your .NET API

**.NET API must validate the audience**
```csharp
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddMicrosoftIdentityWebApi(builder.Configuration.GetSection("AzureAd"));
```

### 8.3 Calling API with Token from React / Angular

**React example (MSAL)**
```typescript
const token = await instance.acquireTokenSilent({
  scopes: ["api://<api-client-id>/access_as_user"]
});
axios.get("https://myapi.azurewebsites.net/weather", {
  headers: { Authorization: `Bearer ${token.accessToken}` }
});
```

**Angular example**
```typescript
this.http.get("https://myapi.azurewebsites.net/weather", {
  headers: new HttpHeaders({
    Authorization: `Bearer ${this.authService.getAccessToken()}`
  })
});
```

### 8.4 Static Web Apps + API Backend Problems

- API not found → check `staticwebapp.config.json` routes and `api` folder structure.
- Authentication not flowing → use built-in SWA auth or custom MSAL.
- Environment variables → use SWA Application Settings, not `.env` in production.

---

## 9. Azure Functions Problems

### 9.1 Cold Start Latency

**Symptom**  
First request after idle takes 5–15 seconds.

**Resolution**
- Move to **Flex Consumption** or **Premium** plan.
- Use pre-warmed instances (Premium).
- Keep a Timer trigger that runs every few minutes (hacky but works).
- Prefer Container Apps for more predictable scaling.

### 9.2 Function Cannot Reach SQL / Storage

Same Managed Identity + RBAC steps as App Service.

### 9.3 Poison Messages / Infinite Retries

**Resolution**  
Configure max delivery count and dead-letter queue. Make processing **idempotent**. Monitor dead-letter queue and create a reprocessing strategy.

---

## 10. CI/CD & Deployment Problems

### 10.1 Deploy Succeeds but App Still Shows Old Version

**Causes & Fixes**
- Browser cache → hard refresh / cache-control headers.
- Slot not swapped → perform the swap.
- Run-From-Package still pointing to old zip → check `WEBSITE_RUN_FROM_PACKAGE` setting.

### 10.2 Pipeline Authentication Failure

Prefer **OIDC federation** instead of client secrets:

```yaml
- uses: azure/login@v2
  with:
    client-id: ${{ secrets.AZURE_CLIENT_ID }}
    tenant-id: ${{ secrets.AZURE_TENANT_ID }}
    subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
```

### 10.3 Kudu Still Tries to Build

Set Application Setting:
```
SCM_DO_BUILD_DURING_DEPLOYMENT = false
```

---

## 11. Monitoring & Diagnostics Problems

### 11.1 No Logs Appearing in Application Insights

**Resolution**
1. Confirm Instrumentation Key / Connection String is set.
2. Package `Microsoft.ApplicationInsights.AspNetCore` is referenced.
3. `builder.Services.AddApplicationInsightsTelemetry()` is called.
4. Sampling is not discarding everything (check Adaptive Sampling settings).
5. Wait 2–5 minutes (ingestion delay).

### 11.2 Cannot See Startup Errors

Use **Log Stream** + **App Service Logs** (turn on Application Logging and Detailed Error Messages).

---

## 12. Cost & Quota Problems

| Problem | Resolution |
|---------|------------|
| Sudden high bill | Cost Analysis + Budgets + Alerts; right-size App Service Plan; use autoscale; check Cosmos RU and Storage transactions |
| Quota exceeded (cores, public IPs, etc.) | Request increase in Azure Portal → Subscriptions → Usage + quotas |
| Idle resources still costing money | Delete unused App Service Plans, disks, public IPs, NICs |

---

## 13. React + Angular + .NET Core Specific Integration Checklist

| Area | Common Failure | Fix |
|------|----------------|-----|
| CORS | Preflight fails | Configure exact origins + `AllowCredentials` if needed |
| Auth token | 401 from API | Correct scope, audience validation, token in `Authorization` header |
| Environment config | Wrong API URL in production | Use environment files + CI replacement or runtime config endpoint |
| File upload | CORS or auth on Storage | Backend generates user-delegation SAS; frontend uploads to SAS URL |
| SignalR | Connection fails behind Azure | Use Azure SignalR Service or enable WebSockets + correct sticky sessions |
| Static files | 404 after deploy | Correct `base href` (Angular) / `homepage` (React) + SWA routes |

---

## 14. Master Troubleshooting Flow (Use This Every Time)

1. **Reproduce** and note exact error message + time (UTC).
2. **Check Log Stream / Application Insights / Kudu eventlog.xml**.
3. **Identity first** — is Managed Identity on? Correct data-plane role? Restarted after role assignment?
4. **Networking second** — Private Endpoint + DNS? Firewall? VNet Integration?
5. **Configuration third** — exact setting names, slot settings, no secrets in code.
6. **Code fourth** — retries, disposal, async, credential type.
7. **Frontend last** — CORS, token, environment URLs.

---

This covers virtually every major problem you will encounter when running .NET Core backends with React or Angular frontends on Azure, together with concrete, step-by-step resolutions and code examples.

If you need deeper expansion on any single service (for example only Cosmos DB, only Front Door + WAF, only Azure SignalR, only Static Web Apps auth, etc.), tell me which one and I will expand it further.

<!-- examples:start -->
## More examples & practice

The guide names many fixes but shows code for only some. These examples add startup validation for 500.30, a real secret cache for Key Vault 429, MSAL silent-token fallback, a private endpoint with DNS, and passwordless GitHub login with OIDC.

### Example 1 — Fail fast at startup with a clear message (HTTP 500.30)
A missing setting causes a vague `NullReferenceException` deep in the app, and Azure shows 500.30. Validating options at startup turns this into one readable error in the log stream.
```csharp
using System.ComponentModel.DataAnnotations;

public sealed class StorageOptions
{
    public const string SectionName = "Storage";

    [Required, Url]
    public string AccountUri { get; init; } = "";

    [Required, MinLength(3)]
    public string Container { get; init; } = "";
}

// Program.cs
builder.Services.AddOptions<StorageOptions>()
    .BindConfiguration(StorageOptions.SectionName)
    .ValidateDataAnnotations()
    .ValidateOnStart();   // runs when the host starts, not on first use
```
```text
Unhandled exception. Microsoft.Extensions.Options.OptionsValidationException:
DataAnnotation validation failed for 'StorageOptions' members: 'AccountUri' with the error: 'The AccountUri field is required.'.
```
**Why it matters:** In App Service app settings, nested names use a double underscore: `Storage__AccountUri`. The error above tells you exactly which setting is missing.

### Example 2 — A real secret cache for Key Vault 429
The guide shows `SecretCache` as an empty comment. Here is a working version that reads each secret at most once every 10 minutes, and keeps serving the old value if Key Vault fails.
```csharp
using Azure;
using Azure.Security.KeyVault.Secrets;
using Microsoft.Extensions.Caching.Memory;

public interface ISecretCache { Task<string> GetAsync(string name, CancellationToken ct = default); }

public sealed class SecretCache(SecretClient client, IMemoryCache cache, ILogger<SecretCache> log)
    : ISecretCache
{
    public async Task<string> GetAsync(string name, CancellationToken ct = default)
    {
        if (cache.TryGetValue<string>(name, out var value) && value is not null)
            return value;

        try
        {
            KeyVaultSecret s = await client.GetSecretAsync(name, cancellationToken: ct);
            cache.Set(name, s.Value, TimeSpan.FromMinutes(10));
            cache.Set(name + ":stale", s.Value, TimeSpan.FromHours(12));
            return s.Value;
        }
        catch (RequestFailedException ex) when (ex.Status is 429 or >= 500)
        {
            log.LogWarning(ex, "Key Vault unavailable, using stale secret {Name}", name);
            if (cache.TryGetValue<string>(name + ":stale", out var stale) && stale is not null)
                return stale;
            throw;
        }
    }
}

builder.Services.AddMemoryCache();
builder.Services.AddSingleton(new SecretClient(
    new Uri("https://kv-myapp.vault.azure.net/"), new DefaultAzureCredential()));
builder.Services.AddSingleton<ISecretCache, SecretCache>();
```
**Why it matters:** Key Vault limits requests per vault. With a cache you make a few calls per hour instead of one per HTTP request.

### Example 3 — MSAL in React: silent token with interactive fallback
The guide's React snippet calls `acquireTokenSilent` only. When the session needs a new sign-in, that call throws, and the user sees a broken page.
```tsx
import {
  InteractionRequiredAuthError,
  type AccountInfo,
  type IPublicClientApplication,
} from "@azure/msal-browser";

const apiScopes = ["api://<api-client-id>/access_as_user"];

export async function getAccessToken(
  instance: IPublicClientApplication,
  account: AccountInfo
): Promise<string> {
  const request = { scopes: apiScopes, account };
  try {
    const result = await instance.acquireTokenSilent(request);
    return result.accessToken;
  } catch (err) {
    if (err instanceof InteractionRequiredAuthError) {
      // Session expired or consent needed: send the user to sign in again
      await instance.acquireTokenRedirect(request);
    }
    throw err;
  }
}

// usage
const token = await getAccessToken(instance, accounts[0]);
const res = await fetch("https://myapi.azurewebsites.net/weather", {
  headers: { Authorization: `Bearer ${token}` },
});
```
**Why it matters:** Silent first keeps users unaware of refreshes. Redirect only happens when interaction is really needed.

### Example 4 — Private endpoint for Azure SQL with Private DNS (7.1)
After you disable public access, the app times out because DNS still resolves the public IP. These commands create the endpoint, the DNS zone and the link in one pass.
```bash
sqlId=$(az sql server show -g rg-data -n sql-myapp --query id -o tsv)

az network private-endpoint create -g rg-net -n pe-sql \
  --vnet-name vnet-app --subnet snet-private-endpoints \
  --private-connection-resource-id $sqlId \
  --group-id sqlServer --connection-name sql-conn

az network private-dns zone create -g rg-net -n privatelink.database.windows.net

az network private-dns link vnet create -g rg-net \
  -n link-vnet-app -z privatelink.database.windows.net \
  -v vnet-app -e false

az network private-endpoint dns-zone-group create -g rg-net \
  --endpoint-name pe-sql -n default \
  --private-dns-zone privatelink.database.windows.net --zone-name sql
```
Check from the Kudu console (the app must have VNet Integration):
```text
> nslookup sql-myapp.database.windows.net
Name:    sql-myapp.privatelink.database.windows.net
Address: 10.20.4.5
```
**Why it matters:** A private address (10.x) in the answer proves DNS is right. If you still see a public IP, the zone is not linked to the VNet used by the app.

### Example 5 — Passwordless GitHub Actions deploy with OIDC (10.2)
Instead of a client secret, GitHub gets a short-lived token. First create a federated credential on the app registration, then use it in the workflow.
```bash
cat > cred.json <<'EOF'
{
  "name": "github-main",
  "issuer": "https://token.actions.githubusercontent.com",
  "subject": "repo:my-org/my-repo:ref:refs/heads/main",
  "audiences": ["api://AzureADTokenExchange"]
}
EOF
az ad app federated-credential create --id <app-object-id> --parameters cred.json
```
```yaml
name: deploy
on:
  push:
    branches: [main]

permissions:
  id-token: write   # required to request the OIDC token
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with: { dotnet-version: '8.0.x' }
      - run: dotnet publish -c Release -o out
      - uses: azure/login@v2
        with:
          client-id: ${{ secrets.AZURE_CLIENT_ID }}
          tenant-id: ${{ secrets.AZURE_TENANT_ID }}
          subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
      - uses: azure/webapps-deploy@v3
        with:
          app-name: my-app
          package: out
```
**Why it matters:** There is no secret to rotate or leak. The `subject` limits login to one repo and branch.

### Practice
1. In App Service, how do you set `Storage:AccountUri` as an app setting?
   **Answer:** Use the name `Storage__AccountUri` (double underscore for the colon).
2. Which exception type from MSAL means "the user must sign in again"?
   **Answer:** `InteractionRequiredAuthError`. Catch it and call `acquireTokenRedirect` or `acquireTokenPopup`.
3. After linking a Private DNS zone, `nslookup` still returns a public IP. What do you check first?
   **Answer:** That the zone is linked to the same VNet the App Service integrates with, and that the private endpoint has a DNS zone group.
<!-- examples:end -->
