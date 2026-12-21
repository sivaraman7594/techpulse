<!-- part: CI/CD Pipelines & Deployment -->
# Basic GitHub Actions CI/CD for .NET — Step-by-Step Setup
> From your notes · CI/CD · updated 23 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A minimal GitHub Actions pipeline for .NET that builds, tests, publishes and deploys to Azure App Service on every push or pull request to main. One YAML file in .github/workflows is all that is needed.

```mermaid
flowchart LR
    P["Push / PR to main"] --> CO["Checkout"]
    CO --> SU["Setup .NET"]
    SU --> RE["Restore"]
    RE --> BU["Build"]
    BU --> TE["Test"]
    TE --> PU["Publish"]
    PU --> DE["Deploy to App Service"]
```

### Key points
- **Workflow file** - .github/workflows/dotnet-ci-cd.yml.
- **Triggers** - push and pull_request on main.
- **Runner** - GitHub-hosted ubuntu-latest VM.
- **Steps** - restore, build, test, publish in order; a failure stops the rest.
- **Publish profile** - simple deploy credential stored as a GitHub secret.
- **Deploy** - azure/webapps-deploy action pushes the published folder.
- **Better option** - OIDC login avoids long-lived publish profiles.

### Quick example
```yaml
on:
  push:
    branches: [ "main" ]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with: { dotnet-version: "8.0.x" }
      - run: dotnet test --configuration Release
# Basic GitHub Actions CI/CD for .NET — Step-by-Step Setup
```

> [!TIP]
> Mention that deploy should run only on main (not on PRs) and that publish profiles are being replaced by OIDC and federated credentials.
<!-- visual:end -->

Here is a clear, step-by-step process to set up a **basic but functional CI/CD pipeline** for a **.NET** application (e.g. .NET 6 / .NET 7 / .NET 8 Web API or MVC) using **GitHub Actions**.

This follows the structure and style you showed — simple, explanatory, production-viable for many teams, and using versions that were common and stable around 2023–2025.

### Step 1: Understand the Goal
We want to automatically:

- Build the project
- Run unit tests
- Create a publish package (ready for deployment)
- Deploy to a hosting environment (example: Azure App Service using publish profile — still very widely used)

every time code is pushed or a pull request is created to the `main` branch.

### Step 2: Create Folder Structure in Repository
In your GitHub repository (or locally → then push):

1. Create folder `.github`
2. Inside it create folder `workflows`
3. Inside `workflows` create file `dotnet-ci-cd.yml`

Final path:  
`.github/workflows/dotnet-ci-cd.yml`

### Step 3: Add Basic CI/CD YAML File

Copy and paste this content into `dotnet-ci-cd.yml`:

```yaml
name: .NET CI/CD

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
        dotnet-version: '8.0.x'           # ← change to '6.0.x', '7.0.x', '9.0.x' if needed

    - name: Restore Dependencies
      run: dotnet restore

    - name: Build
      run: dotnet build --no-restore --configuration Release

    - name: Test
      run: dotnet test --no-build --verbosity normal

    - name: Publish
      run: dotnet publish -c Release -o ./publish

    # Deployment Step (Example: Azure Web App using publish profile)
    - name: Deploy to Azure
      if: github.ref == 'refs/heads/main'     # only deploy on push to main (not on PR)
      uses: azure/webapps-deploy@v2
      with:
        app-name: 'your-app-name'              # ← change this
        publish-profile: ${{ secrets.AZURE_WEBAPP_PUBLISH_PROFILE }}
        package: ./publish
```

### Step 4: Adjust Paths (if your project is not in root)

If your `.csproj` or `.sln` file is **not** in the root folder, update the `dotnet` commands like this:

```yaml
    - name: Restore Dependencies
      run: dotnet restore src/MyApp.sln               # or MyWebApi/MyWebApi.csproj

    - name: Build
      run: dotnet build src/MyApp.sln --no-restore --configuration Release

    - name: Test
      run: dotnet test tests/MyApp.Tests/MyApp.Tests.csproj --no-build --verbosity normal

    - name: Publish
      run: dotnet publish src/MyWebApi/MyWebApi.csproj -c Release -o ./publish
```

### Step 5: Set Up Secrets (very important – security)

1. Go to your GitHub repository  
2. Settings → Secrets and variables → Actions  
3. Click **New repository secret**  
4. Name: `AZURE_WEBAPP_PUBLISH_PROFILE`  
5. Value: copy the full publish profile XML from Azure Portal  
   (Azure Portal → your App Service → Get publish profile → download → open file → copy **all content**)

### Step 6: Commit and Push the YAML File

```bash
git add .github/workflows/dotnet-ci-cd.yml
git commit -m "Add basic .NET GitHub Actions CI/CD pipeline"
git push
```

### Step 7: Watch It Run

1. Go to your repository on GitHub
2. Click tab **Actions**
3. You should see workflow name **.NET CI/CD**
4. Click the latest run → watch steps (Checkout → Setup .NET → Restore → Build → Test → Publish → Deploy)

Green = success  
Red = failed (click step to see error)

### Key Components Explained (same style as your example)

| Feature              | Purpose                                                                 |
|----------------------|-------------------------------------------------------------------------|
| `name:`              | Friendly name shown in Actions tab                                      |
| `on:`                | When the pipeline should run (push / pull request to main)              |
| `jobs:`              | One or more jobs (here we use only one combined job for simplicity)     |
| `runs-on:`           | Virtual machine type (ubuntu-latest = fast & free minutes)              |
| `steps:`             | Ordered tasks executed one after another                                |
| `uses:`              | Reusable action from GitHub Marketplace                                 |
| `with:`              | Inputs/parameters for that action                                       |
| `secrets`            | Safe way to store passwords, keys, profiles (never write them in code)  |

### Optional Improvements (add later when needed)

- Add **NuGet cache** → much faster restore (popular addition)
- Split into two jobs: `build-test` + separate `deploy`
- Use **OpenID Connect** instead of publish-profile (more secure, no secret rotation)
- Add **code coverage** upload (coverlet + codecov)
- Add **Docker build + push** to GHCR or Azure Container Registry

Would you like me to show:

- The version **with NuGet caching** (speeds up builds a lot)
- The **Docker + GHCR** version (containerized .NET app)
- The **split CI job + CD job** version (better security)
- How to migrate from publish-profile to **OIDC login** (modern Azure way)

Just tell me which direction you want to go next.

<!-- examples:start -->
## More examples & practice

The note ends with a list of "optional improvements" but shows none of them. These examples build four: NuGet caching with test results, a split build and deploy, OIDC login instead of a publish profile, and a Docker image pushed to GHCR.

### Example 1 — Cache NuGet packages and keep the test results
Restore downloads the same packages every run. A cache keyed on the project files skips that, and a `.trx` file gives you a downloadable test report even when the run fails.
```yaml
name: .NET CI
on:
  push:
    branches: [ "main" ]
  pull_request:
    branches: [ "main" ]

jobs:
  build-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-dotnet@v4
        with:
          dotnet-version: '8.0.x'

      - name: Cache NuGet packages
        uses: actions/cache@v4
        with:
          path: ~/.nuget/packages
          key: nuget-${{ runner.os }}-${{ hashFiles('**/*.csproj', '**/Directory.Packages.props') }}
          restore-keys: nuget-${{ runner.os }}-

      - run: dotnet restore
      - run: dotnet build --no-restore -c Release
      - run: dotnet test --no-build -c Release --logger "trx;LogFileName=results.trx" --results-directory ./TestResults

      - name: Upload test results
        if: always()                      # also when tests fail
        uses: actions/upload-artifact@v4
        with:
          name: test-results
          path: ./TestResults/*.trx
```
```text
Cache restored from key: nuget-Linux-3f9a...    (second run: restore takes about 3 s instead of 30 s)
Passed!  - Failed: 0, Passed: 42, Skipped: 0
```
**Why it matters:** When the `.csproj` files change, the hash changes and a fresh cache is built. Otherwise every run reuses the old one.

### Example 2 — Split into a build job and a deploy job
The note's single job deploys from the same job that tests. Two jobs let you build once, pass the result as an artifact, and deploy only from `main` after approval.
```yaml
jobs:
  build-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with: { dotnet-version: '8.0.x' }
      - run: dotnet test -c Release
      - run: dotnet publish src/MyWebApi/MyWebApi.csproj -c Release -o ./publish
      - uses: actions/upload-artifact@v4
        with:
          name: webapp
          path: ./publish

  deploy:
    needs: build-test                                   # waits for build-test to pass
    if: github.ref == 'refs/heads/main' && github.event_name == 'push'
    runs-on: ubuntu-latest
    environment: production                             # can require manual approval
    permissions:
      id-token: write
      contents: read
    steps:
      - uses: actions/download-artifact@v4
        with:
          name: webapp
          path: ./publish
      - uses: azure/login@v2
        with:
          client-id: ${{ secrets.AZURE_CLIENT_ID }}
          tenant-id: ${{ secrets.AZURE_TENANT_ID }}
          subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
      - uses: azure/webapps-deploy@v3
        with:
          app-name: your-app-name
          package: ./publish
```
| Event | build-test | deploy |
|---|---|---|
| Pull request to main | runs | skipped |
| Push to main, tests pass | runs | runs after approval |
| Push to main, tests fail | fails | skipped |

**Why it matters:** The pull request gets a test result without any chance of deploying. The deploy job also holds the only credentials that can touch Azure.

### Example 3 — Replacing the publish profile with OIDC
The note recommends OpenID Connect. These commands create an identity that GitHub can sign in as, with no secret to store or rotate.
```bash
# 1. App registration and service principal
APP_ID=$(az ad app create --display-name gh-deploy-myapp --query appId -o tsv)
az ad sp create --id $APP_ID

# 2. Trust tokens issued for this repo's main branch
cat > cred.json <<'EOF'
{
  "name": "github-main",
  "issuer": "https://token.actions.githubusercontent.com",
  "subject": "repo:YOUR-OWNER/YOUR-REPO:ref:refs/heads/main",
  "audiences": ["api://AzureADTokenExchange"]
}
EOF
az ad app federated-credential create --id $APP_ID --parameters cred.json

# 3. Allow it to deploy to one web app only
WEBAPP_ID=$(az webapp show -g MyRG -n your-app-name --query id -o tsv)
az role assignment create --assignee $APP_ID --role "Website Contributor" --scope $WEBAPP_ID
```
Then add `AZURE_CLIENT_ID`, `AZURE_TENANT_ID` and `AZURE_SUBSCRIPTION_ID` as repository secrets and use the `azure/login@v2` step from Example 2.

> [!IMPORTANT]
> If the job uses `environment: production`, the token's subject changes to `repo:OWNER/REPO:environment:production`. Create the federated credential with that subject instead, or login fails with "no matching federated identity record".

**Why it matters:** A leaked publish profile works until someone notices. An OIDC token works only for that repo and branch, and lives for minutes.

### Example 4 — Build a Docker image and push it to GHCR
The note offers a container version. This job builds the .NET app's Dockerfile and pushes it to GitHub Container Registry with the commit SHA as a tag.
```yaml
  docker:
    runs-on: ubuntu-latest
    needs: build-test
    if: github.ref == 'refs/heads/main'
    permissions:
      contents: read
      packages: write
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v6
        with:
          context: .
          push: true
          tags: |
            ghcr.io/${{ github.repository }}:latest
            ghcr.io/${{ github.repository }}:${{ github.sha }}
```
The Dockerfile it uses (multi-stage, .NET 8):
```text
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY . .
RUN dotnet publish src/MyWebApi/MyWebApi.csproj -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app .
ENTRYPOINT ["dotnet", "MyWebApi.dll"]
```
**Why it matters:** The `GITHUB_TOKEN` is created per run, so no registry password is stored. The SHA tag tells you exactly which commit is running.

### Practice
1. Make the test job run on both .NET 8 and .NET 9.
   **Answer:** Add `strategy: { matrix: { dotnet: ['8.0.x', '9.0.x'] } }` to the job and use `dotnet-version: ${{ matrix.dotnet }}` in `setup-dotnet`.
2. How do you stop two pushes to `main` from deploying at the same time?
   **Answer:** Add `concurrency: { group: deploy-prod, cancel-in-progress: false }` to the deploy job so the second waits.
3. Your solution is in `src/MyApp.sln`. Which line must change in the test step?
   **Answer:** Give the path: `dotnet test src/MyApp.sln --no-build -c Release`.
<!-- examples:end -->
