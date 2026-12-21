<!-- part: CI/CD Pipelines & Deployment -->
# Production-Ready GitHub Actions CI/CD Pipeline for .NET with OIDC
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
# Production-Ready GitHub Actions CI/CD Pipeline for .NET with OIDC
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

<!-- examples:start -->
## More examples & practice

The note gives one full pipeline and the OIDC steps in words. These examples show the OIDC setup as CLI commands (including the subject mistake that breaks most first attempts), a staging-then-production promotion of one artifact, and a coverage report you can read in the run summary.

### Example 1 — Create the OIDC federated credential with the Azure CLI
The note lists portal clicks. The `deploy` job uses `environment: production`, so the token GitHub sends has an **environment** subject, not a branch subject. A credential created for `refs/heads/main` will not match it.
```bash
# 1. App registration + service principal
APP_ID=$(az ad app create --display-name "gh-dotnet-deploy" --query appId -o tsv)
az ad sp create --id "$APP_ID"

# 2. Federated credential that matches the job running in environment "production"
cat > credential.json <<EOF
{
  "name": "github-production-env",
  "issuer": "https://token.actions.githubusercontent.com",
  "subject": "repo:my-org/my-repo:environment:production",
  "audiences": ["api://AzureADTokenExchange"]
}
EOF
az ad app federated-credential create --id "$APP_ID" --parameters credential.json

# 3. Least privilege: Contributor on ONE resource group only
az role assignment create \
  --assignee "$APP_ID" \
  --role "Contributor" \
  --scope "/subscriptions/<subscription-id>/resourceGroups/rg-demo"
```
Subjects GitHub can send, depending on how the job is configured:
```text
repo:my-org/my-repo:ref:refs/heads/main        (job with no environment, on main)
repo:my-org/my-repo:environment:production     (job with environment: production)
repo:my-org/my-repo:pull_request               (workflow triggered by a pull request)
```
**Why it matters:** the error `AADSTS70021: No matching federated identity record found` almost always means the subject in Azure does not equal the subject in the table above.

### Example 2 — Build once, promote the same artifact to staging and production
The pipeline's promise is that the exact tested package ships. Here one build job feeds two deploy jobs, and production waits for an approval on its environment.
```yaml
name: promote

on:
  push:
    branches: [ main ]

permissions:
  id-token: write
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with:
          dotnet-version: '8.0.x'
      - run: dotnet publish src/YourWebApi -c Release -o ./publish
      - uses: actions/upload-artifact@v4
        with:
          name: app-publish
          path: ./publish

  deploy-staging:
    needs: build
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - uses: actions/download-artifact@v4
        with: { name: app-publish, path: ./publish }
      - uses: azure/login@v2
        with:
          client-id: ${{ secrets.AZURE_CLIENT_ID }}
          tenant-id: ${{ secrets.AZURE_TENANT_ID }}
          subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
      - uses: azure/webapps-deploy@v3
        with:
          app-name: your-app-staging
          package: ./publish

  deploy-production:
    needs: deploy-staging
    runs-on: ubuntu-latest
    environment:
      name: production          # required reviewers are configured on this environment
      url: ${{ steps.deploy.outputs.webapp-url }}
    concurrency:
      group: deploy-prod
      cancel-in-progress: false  # never kill a running production deploy
    steps:
      - uses: actions/download-artifact@v4
        with: { name: app-publish, path: ./publish }
      - uses: azure/login@v2
        with:
          client-id: ${{ secrets.AZURE_CLIENT_ID }}
          tenant-id: ${{ secrets.AZURE_TENANT_ID }}
          subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
      - id: deploy
        uses: azure/webapps-deploy@v3
        with:
          app-name: your-app-name
          package: ./publish
```
Each environment can hold its own secrets, so staging and production can use different Azure identities, and each needs its own federated credential (subject `environment:staging` and `environment:production`).

**Why it matters:** no rebuild happens between staging and production, so what you tested is byte-for-byte what you release.

### Example 3 — Show test coverage in the run summary
The note's coverage step needs `coverlet.msbuild` and the `/p:` switches. The `coverlet.collector` package works with plain `dotnet test`, and ReportGenerator can write a Markdown table straight into the GitHub run page.
```yaml
      - name: Test with coverage
        run: >
          dotnet test tests/YourWebApi.Tests
          --configuration Release
          --collect:"XPlat Code Coverage"
          --results-directory ./TestResults

      - name: Build coverage summary
        run: |
          dotnet tool install --global dotnet-reportgenerator-globaltool
          reportgenerator \
            -reports:"TestResults/**/coverage.cobertura.xml" \
            -targetdir:coverage \
            -reporttypes:"MarkdownSummaryGithub;Html"
          cat coverage/SummaryGithub.md >> "$GITHUB_STEP_SUMMARY"

      - name: Upload HTML coverage report
        uses: actions/upload-artifact@v4
        with:
          name: coverage-report
          path: coverage
```
The test project needs the collector package:
```bash
dotnet add tests/YourWebApi.Tests package coverlet.collector
```
```text
| Package   | Line coverage | Branch coverage |
|-----------|---------------|-----------------|
| YourWebApi| 82.4%         | 71.0%           |
```
**Why it matters:** reviewers see coverage on every run without downloading anything, and the HTML report is attached for detail.

> [!TIP]
> `actions/setup-dotnet@v4` can cache NuGet for you: add `cache: true` and `cache-dependency-path: '**/packages.lock.json'` (this needs lock files, enabled with `RestorePackagesWithLockFile`).

### Practice
1. The pipeline runs on every push, even when only `README.md` changed. Change the trigger so docs-only changes are skipped.
   **Answer:**
   ```yaml
   on:
     push:
       branches: [ main, develop ]
       paths-ignore:
         - '**.md'
         - 'docs/**'
   ```
2. Why is `cancel-in-progress: false` right for the deploy concurrency group, but `true` is often right for CI on pull requests?
   **Answer:** a cancelled deploy can leave the app half-updated, so deploys queue instead. A cancelled CI run on an old commit is harmless because a newer commit replaces it.
3. Your login step fails with `AADSTS70021`. The federated credential was created for branch `main`, and the job has `environment: production`. How do you fix it?
   **Answer:** add a second federated credential with subject `repo:my-org/my-repo:environment:production` (Example 1). The branch credential is never matched once the job uses an environment.
<!-- examples:end -->
