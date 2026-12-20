<!-- part: Complete guides -->
# basic but functional CI/CD for GitHub Actions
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
# Green check on the commit when tests pass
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
