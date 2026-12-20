<!-- part: Complete guides -->
# Step by step for Azure CI/CD
> From your notes · CI/CD · updated 23 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A topic-by-topic walkthrough of the Azure pieces behind a GitHub Actions deployment of a .NET app: App Service, resource group, credentials, secrets, slots and monitoring. Set up Azure first, then let the workflow deploy into it.

```mermaid
flowchart TD
    A["Create Resource Group"] --> B["Create App Service Plan and Web App"]
    B --> C["Configure deploy credentials"]
    C --> D["Add GitHub secrets"]
    D --> E["Workflow builds and deploys"]
    E --> F["Staging slot"]
    F -->|"Swap"| G["Production"]
```

### Key points
- **App Service** - PaaS host for .NET with built-in runtime, slots, custom domains and TLS.
- **Linux vs Windows** - Linux is usually cheaper and faster for ASP.NET Core.
- **Runtime stack** - choose .NET 8 or newer LTS to match the project.
- **Publish profile** - quick deploy credential kept as a GitHub secret.
- **OIDC** - preferred modern alternative with no stored secret.
- **Deployment slots** - deploy to staging, warm up, then swap.
- **App settings** - configure environment values in Azure, not in the repo.

### Quick example
```bash
az group create -n rg-demo -l centralindia
az appservice plan create -g rg-demo -n plan-demo --is-linux --sku B1
az webapp create -g rg-demo -p plan-demo -n my-dotnet-app-123 --runtime "DOTNETCORE:8.0"
az webapp deployment slot create -g rg-demo -n my-dotnet-app-123 --slot staging
# Slot URL: https://my-dotnet-app-123-staging.azurewebsites.net
```

> [!TIP]
> Slots need Standard tier or higher; mention this when proposing zero-downtime swaps on a basic plan.
<!-- visual:end -->

### Introduction to Azure Integration in .NET CI/CD Pipeline with GitHub Actions

Hello Sivaraman! Setting up a CI/CD pipeline for a .NET application using GitHub Actions with Azure deployment involves several Azure-specific topics. Below, I'll cover **all key Azure-related details topic-wise**, in a **step-by-step approach**. Each topic includes explanations, steps, examples, and best practices (based on stable patterns from 2023–2025, but compatible with current .NET 8/9).

This focuses on deploying a .NET app (e.g., ASP.NET Core Web API) to **Azure App Service** (most common), but I'll also cover alternatives like containers. We'll use the basic YAML from before as a base, expanding it.

Assumptions:
- Your .NET project is in the repo root (adjust paths if not).
- You're using Azure Portal for setup.

---

### Topic 1: Understanding Azure App Service for .NET Deployment

**Purpose**: Azure App Service is a PaaS (Platform as a Service) for hosting .NET web apps without managing servers. It supports .NET 6/7/8/9, auto-scaling, and easy integration with GitHub Actions.

**Key Features**:
- Built-in support for .NET runtime.
- Deployment slots (e.g., staging/prod).
- Custom domains, SSL, monitoring.

**Step-by-Step Setup**:
1. Log in to Azure Portal (portal.azure.com).
2. Search for "App Services" → Create → Web App.
3. Basics tab: Subscription, Resource Group (create new if needed), Name (e.g., "my-dotnet-app"), Publish: Code, Runtime stack: .NET 8 (LTS), OS: Linux (cheaper/faster) or Windows.
4. Deployment tab: Skip for now (we'll use GitHub Actions).
5. Review + Create → Deploy.
6. Once created, go to the App Service → Overview → Note the URL (e.g., my-dotnet-app.azurewebsites.net).

**Example**: For a .NET 8 Web API, choose "ASP.NET Core 8.0" in Runtime stack. Test by browsing the URL – it shows a default page.

**Best Practice**: Use Linux plan for cost savings (Windows if you need legacy features like full IIS).

---

### Topic 2: Azure Authentication Methods for GitHub Actions

**Purpose**: Securely connect GitHub Actions to Azure without exposing credentials.

**Two Main Methods** (We'll cover both; start with Publish Profile for simplicity, then upgrade to OIDC).

#### Sub-Topic 2.1: Using Publish Profile (Simple, Legacy Method)
**Purpose**: Quick setup using a downloadable XML file with credentials.

**Step-by-Step**:
1. In Azure Portal → Your App Service → Deployment Center → Settings → Get publish profile → Download the .publishsettings file.
2. Open the file in a text editor → Copy the entire XML content.
3. In GitHub Repo → Settings → Secrets and variables → Actions → New repository secret.
4. Name: `AZURE_WEBAPP_PUBLISH_PROFILE` → Paste the XML content → Add.

**Example YAML Integration** (Add to your `dotnet-ci-cd.yml` under steps):
```yaml
- name: Deploy to Azure
  if: github.ref == 'refs/heads/main'
  uses: azure/webapps-deploy@v2
  with:
    app-name: 'my-dotnet-app'  # From Azure
    publish-profile: ${{ secrets.AZURE_WEBAPP_PUBLISH_PROFILE }}
    package: ./publish
```

**Pros/Cons**: Easy, but secrets expire/rotate. Rotate every 90 days.

#### Sub-Topic 2.2: Using OpenID Connect (OIDC) (Modern, Secure Method)
**Purpose**: No long-lived secrets; uses federated identity for temporary access.

**Step-by-Step**:
1. In Azure Portal → Microsoft Entra ID (search for it) → App registrations → New registration.
   - Name: "GitHub-Actions-MyApp" → Supported account types: Single tenant → Register.
2. In the new app → Certificates & secrets → Federated credentials → Add credential.
   - Federated credential scenario: GitHub Actions → Entity: your-org/your-repo → Branch: main → Name: "main-branch" → Create.
3. Grant permissions: Go to your App Service → Access control (IAM) → Add role assignment → Role: Contributor → Assign to: Managed identity (select your app registration) → Review + assign.
4. Note down: App (client) ID, Directory (tenant) ID, Subscription ID (from Azure home).
5. In GitHub Repo → Settings → Secrets and variables → Actions → Add three secrets:
   - `AZURE_CLIENT_ID` = App ID
   - `AZURE_TENANT_ID` = Tenant ID
   - `AZURE_SUBSCRIPTION_ID` = Subscription ID

**Example YAML Integration** (Replace the deploy step):
```yaml
- name: Azure Login with OIDC
  uses: azure/login@v1
  with:
    client-id: ${{ secrets.AZURE_CLIENT_ID }}
    tenant-id: ${{ secrets.AZURE_TENANT_ID }}
    subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}

- name: Deploy to Azure
  if: github.ref == 'refs/heads/main'
  uses: azure/webapps-deploy@v2
  with:
    app-name: 'my-dotnet-app'
    package: ./publish
```

**Pros/Cons**: More secure (no secret rotation), but initial setup takes 10–15 mins.

**Best Practice**: Always use OIDC for production; fallback to publish profile for testing.

---

### Topic 3: Configuring Deployment Slots in Azure

**Purpose**: Use slots for zero-downtime deployments (e.g., staging slot for testing before swapping to production).

**Step-by-Step**:
1. In Azure Portal → Your App Service → Deployment slots → Add slot.
2. Name: "staging" → Clone settings from production → Create.
3. Deploy to staging first, test, then swap.
4. To automate swap in pipeline: Use Azure CLI in YAML.

**Example YAML Addition** (After deploy step, for swapping):
```yaml
- name: Swap Slots
  if: github.ref == 'refs/heads/main'
  uses: azure/CLI@v1
  with:
    inlineScript: |
      az webapp deployment slot swap --name my-dotnet-app --resource-group MyResourceGroup --slot staging --target-slot production
```

**Example Usage**: Deploy to `slot: 'staging'` in webapps-deploy action, then swap.

**Best Practice**: Enable auto-swap on successful deployment for hands-off process.

---

### Topic 4: Environment Variables and Connection Strings in Azure

**Purpose**: Securely manage app settings (e.g., database connections) without hardcoding in code.

**Step-by-Step**:
1. In Azure Portal → Your App Service → Configuration → Application settings → New application setting.
2. Add keys like `ASPNETCORE_ENVIRONMENT=Production` or `ConnectionStrings__Default=your-db-string`.
3. For secrets: Mark as "Connection string" type.
4. In your .NET app: Access via `Configuration.GetConnectionString("Default")`.

**Example**: For a SQL connection:
- Name: `ConnectionStrings__MyDb`
- Value: `Server=tcp:myserver.database.windows.net;Database=myDb;User ID=user;Password=pass;`
- Type: SQLAzure

**Best Practice**: Use Azure Key Vault for sensitive secrets (integrate via Managed Identity).

---

### Topic 5: Monitoring and Logging in Azure

**Purpose**: Track pipeline success, app errors, and performance.

**Step-by-Step**:
1. In Azure Portal → Your App Service → Monitoring → App Insights → Enable (create new if needed).
2. Install NuGet: `Microsoft.ApplicationInsights.AspNetCore` in your .NET project.
3. In `Program.cs`: Add `.AddApplicationInsightsTelemetry()`.
4. For pipeline: In GitHub Actions tab → View logs for each run.

**Example YAML for Notifications** (Optional: Add Slack/Email action on failure):
```yaml
- name: Notify on Failure
  if: failure()
  uses: slackapi/slack-github-action@v1.23.0
  with:
    payload: '{"text": "Deployment failed!"}'
    slack-webhook-url: ${{ secrets.SLACK_WEBHOOK }}
```

**Best Practice**: Set alerts in App Insights for 500 errors or high CPU.

---

### Topic 6: Alternative Azure Deployments (Beyond App Service)

#### Sub-Topic 6.1: Docker Container to Azure Container Registry (ACR) + App Service
**Purpose**: For containerized .NET apps.

**Step-by-Step**:
1. Create ACR in Azure Portal → Registries → Create.
2. Add Dockerfile in repo root:
   ```dockerfile
   FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS base
   WORKDIR /app
   COPY ./publish .
   ENTRYPOINT ["dotnet", "MyWebApi.dll"]
   ```
3. Build/push in YAML.

**Example YAML Addition**:
```yaml
- name: Login to ACR
  uses: azure/docker-login@v1
  with:
    login-server: myacr.azurecr.io
    username: ${{ secrets.ACR_USERNAME }}
    password: ${{ secrets.ACR_PASSWORD }}

- name: Build and Push Docker
  uses: docker/build-push-action@v3
  with:
    push: true
    tags: myacr.azurecr.io/my-dotnet-app:${{ github.sha }}
```

Then deploy to App Service with container settings.

#### Sub-Topic 6.2: To Azure Kubernetes Service (AKS)
**Purpose**: Scalable, orchestrated deployments.

**Step-by-Step**: Similar to above, but use `azure/aks-set-context` action + `kubectl apply`.

**Example**: Advanced; requires Helm charts for .NET apps.

**Best Practice**: Start with App Service; move to containers for microservices.

---

### Topic 7: Troubleshooting Common Azure Issues

**Purpose**: Fix frequent problems.

**Step-by-Step Examples**:
1. **Deployment Fails (401 Unauthorized)**: Check secret values; regenerate publish profile.
2. **App Doesn't Start**: Check Azure Logs → Diagnostic settings → Stream to browser.
3. **Slow Builds**: Add caching (see below example).
4. **OIDC Errors**: Verify role assignments.

**Example: Add Caching to YAML** (For faster restores):
```yaml
- name: Cache NuGet
  uses: actions/cache@v3
  with:
    path: ~/.nuget/packages
    key: ${{ runner.os }}-nuget-${{ hashFiles('**/*.csproj') }}
```

---

### Final Full YAML Example (With OIDC + Caching)

Combine all: Use the base from before, swap to OIDC, add caching.

```yaml
name: .NET CI/CD to Azure

on:
  push:
    branches: [ "main" ]
  pull_request:
    branches: [ "main" ]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest

    steps:
    - name: Checkout Code
      uses: actions/checkout@v4

    - name: Setup .NET
      uses: actions/setup-dotnet@v4
      with:
        dotnet-version: '8.0.x'

    - name: Cache NuGet
      uses: actions/cache@v3
      with:
        path: ~/.nuget/packages
        key: ${{ runner.os }}-nuget-${{ hashFiles('**/*.csproj') }}

    - name: Restore Dependencies
      run: dotnet restore

    - name: Build
      run: dotnet build --no-restore --configuration Release

    - name: Test
      run: dotnet test --no-build --verbosity normal

    - name: Publish
      run: dotnet publish -c Release -o ./publish

    - name: Azure Login with OIDC
      uses: azure/login@v1
      with:
        client-id: ${{ secrets.AZURE_CLIENT_ID }}
        tenant-id: ${{ secrets.AZURE_TENANT_ID }}
        subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}

    - name: Deploy to Azure
      if: github.ref == 'refs/heads/main'
      uses: azure/webapps-deploy@v2
      with:
        app-name: 'my-dotnet-app'
        package: ./publish
```

Commit this, monitor in Actions tab.

Would you like me to expand on a specific topic (e.g., Key Vault integration) or provide a variant for Azure Functions / Static Web Apps?
