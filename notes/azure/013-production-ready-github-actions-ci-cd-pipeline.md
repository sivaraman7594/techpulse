<!-- part: Complete guides -->
# production-ready GitHub Actions CI/CD pipeline
> From your notes · CI/CD · updated 23 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A production-grade GitHub Actions pipeline for .NET: restore caching, tests with coverage, artifact upload and deploy to App Service. Separate build from deploy so the exact tested artifact is what ships.

```mermaid
flowchart LR
    T["Push / PR / manual"] --> B["Job: build and test"]
    B --> COV["Coverage report"]
    B --> ART["Upload artifact"]
    ART --> D["Job: deploy"]
    D --> ENV["Environment: production"]
    ENV --> APP["Azure App Service"]
```

### Key points
- **Triggers** - push and PR on main and develop, plus workflow_dispatch.
- **NuGet caching** - speeds restore using the lock file or csproj hash.
- **Tests and coverage** - fail fast before any deploy.
- **Artifacts** - build once, deploy the same package everywhere.
- **needs** - orders deploy after build.
- **Environments** - add approvals and scoped secrets.
- **OIDC** - azure/login with federated credentials replaces stored secrets.
- **Concurrency** - prevents overlapping deploys.

### Quick example
```yaml
permissions:
  id-token: write
  contents: read
concurrency:
  group: deploy-prod
  cancel-in-progress: false
steps:
  - uses: azure/login@v2
    with:
      client-id: ${{ secrets.AZURE_CLIENT_ID }}
      tenant-id: ${{ secrets.AZURE_TENANT_ID }}
      subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
# Login succeeds with a short-lived token, no client secret stored
```

> [!TIP]
> Mention OIDC federated credentials and building once, deploying the same artifact to each environment.
<!-- visual:end -->

Here’s a **complete, production-ready GitHub Actions CI/CD pipeline** for a modern **.NET** application (typically .NET 6 / 8 / 9 / ASP.NET Core Web API or MVC project) as of 2026.

This pipeline includes:

- Trigger on push & pull_request to main/develop branches
- Build + Restore caching
- Unit/Integration tests
- Code coverage (optional but recommended)
- Artifact upload (optional)
- Deployment to Azure App Service (most common target; alternatives shown for Docker/ECS/IIS)

### Folder Structure (in your repository)

```
your-repo/
├── src/
│   └── YourWebApi/          ← your .csproj or .sln lives here
├── tests/
│   └── YourWebApi.Tests/
├── .github/
│   └── workflows/
│       └── dotnet-ci-cd.yml   ← main pipeline file
└── README.md
```

### Recommended .github/workflows/dotnet-ci-cd.yml

```yaml
name: .NET CI/CD Pipeline

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main, develop ]
  workflow_dispatch:   # allows manual trigger from GitHub UI

env:
  DOTNET_VERSION: '9.0.x'          # ← change to '8.0.x' or '10.0.x' if needed
  PROJECT_PATH: src/YourWebApi      # adjust to your folder structure
  TEST_PROJECT_PATH: tests/YourWebApi.Tests
  AZURE_WEBAPP_NAME: your-app-name  # ← your Azure App Service name
  AZURE_WEBAPP_PACKAGE_PATH: '.'    # '.' = deploy from publish folder root

jobs:
  build-and-test:
    runs-on: ubuntu-latest           # faster & cheaper than windows for .NET nowadays
    # runs-on: windows-latest        # use if you have Windows-specific dependencies

    steps:
    - name: Checkout code
      uses: actions/checkout@v4

    - name: Setup .NET SDK
      uses: actions/setup-dotnet@v4
      with:
        dotnet-version: ${{ env.DOTNET_VERSION }}

    - name: Enable global package cache
      uses: actions/cache@v4
      with:
        path: ~/.nuget/packages
        key: ${{ runner.os }}-nuget-${{ hashFiles('**/*.csproj') }}
        restore-keys: |
          ${{ runner.os }}-nuget-

    - name: Restore dependencies
      run: dotnet restore ${{ env.PROJECT_PATH }}

    - name: Build
      run: dotnet build ${{ env.PROJECT_PATH }} --configuration Release --no-restore

    - name: Run tests
      run: dotnet test ${{ env.TEST_PROJECT_PATH }} --configuration Release --no-restore --logger "console;verbosity=detailed"

    # Optional: Collect coverage (requires coverlet + reportgenerator)
    - name: Test with coverage
      run: |
        dotnet test ${{ env.TEST_PROJECT_PATH }} \
          --configuration Release \
          --no-restore \
          /p:CollectCoverage=true \
          /p:CoverletOutputFormat=opencover \
          /p:CoverletOutput=./TestResults/coverage.opencover.xml

    - name: Upload coverage to Codecov (optional)
      uses: codecov/codecov-action@v4
      with:
        token: ${{ secrets.CODECOV_TOKEN }}   # add secret in repo settings
        files: ${{ env.TEST_PROJECT_PATH }}/TestResults/coverage.opencover.xml

    - name: Publish artifact
      run: dotnet publish ${{ env.PROJECT_PATH }} --configuration Release --no-restore --output ./publish

    - name: Upload publish artifact
      uses: actions/upload-artifact@v4
      with:
        name: app-publish
        path: ./publish
        retention-days: 3

  deploy:
    needs: build-and-test
    if: github.ref == 'refs/heads/main'   # only deploy from main (protect other branches)
    runs-on: ubuntu-latest
    environment: production              # enables environment protection rules & approvals

    steps:
    - name: Download artifact
      uses: actions/download-artifact@v4
      with:
        name: app-publish

    - name: Azure Login (using OIDC - recommended)
      uses: azure/login@v2
      with:
        client-id: ${{ secrets.AZURE_CLIENT_ID }}
        tenant-id: ${{ secrets.AZURE_TENANT_ID }}
        subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}

    # Alternative: use publish profile (older but still common)
    # - name: Deploy to Azure Web App
    #   uses: azure/webapps-deploy@v3
    #   with:
    #     app-name: ${{ env.AZURE_WEBAPP_NAME }}
    #     publish-profile: ${{ secrets.AZURE_WEBAPP_PUBLISH_PROFILE }}
    #     package: .

    - name: Deploy to Azure App Service
      uses: azure/webapps-deploy@v3
      with:
        app-name: ${{ env.AZURE_WEBAPP_NAME }}
        package: .
```

### Modern OIDC Setup (Recommended 2025–2026)

1. In Azure → Microsoft Entra ID → App registrations → New registration
2. Set redirect URI = `https://github.com/login/oauth/authorize`
3. Add federated credential → GitHub Actions → select repo & branch
4. Add role assignment: Contributor on the App Service or Resource Group
5. In GitHub repo Settings → Secrets and variables → Actions → New repository secret:
   - `AZURE_CLIENT_ID`
   - `AZURE_TENANT_ID`
   - `AZURE_SUBSCRIPTION_ID`

### Quick Alternatives / Variations

**Docker + Container Registry + Azure / AWS / GitHub Container Registry**

```yaml
    - name: Login to GitHub Container Registry
      uses: docker/login-action@v3
      with:
        registry: ghcr.io
        username: ${{ github.actor }}
        password: ${{ secrets.GITHUB_TOKEN }}

    - name: Build & push Docker image
      uses: docker/build-push-action@v6
      with:
        context: ${{ env.PROJECT_PATH }}
        push: true
        tags: ghcr.io/${{ github.repository }}:${{ github.sha }}
        labels: |
          org.opencontainers.image.source=${{ github.repository }}
```

**Deploy to Azure Container Apps / AKS / AWS ECS / Kubernetes** — replace deploy step with appropriate action (e.g. `azure/aks-set-context`, `aws-actions/amazon-ecs-deploy-task-definition`).

**Self-hosted Windows runner needed?** (e.g. legacy .NET Framework)

Change `runs-on: windows-latest` or `windows-2019` (older runners still have full .NET Framework).

### Best Practices Summary (2025–2026)

- Use **caching** for NuGet packages → saves 30–70% time
- Prefer **ubuntu-latest** unless Windows-specific
- Use **actions/setup-dotnet@v4** (always latest major version)
- Separate **CI** (build+test) from **CD** (deploy) jobs
- Protect **main** branch + use **environments** with approval gates
- Prefer **OpenID Connect** (no long-lived secrets) over publish profiles
- Add **linting** (e.g. dotnet format) + **security scan** (Dependabot, CodeQL, Trivy)
- Keep **dotnet-version** in one place (env variable)

This pipeline is flexible — adjust paths, versions, and deployment target to match your project.

Let me know your target deployment platform (Azure App Service, Docker, AWS, on-prem IIS, etc.) if you want a more tailored version!
