<!-- part: CI/CD Pipelines & Deployment -->
# CI/CD Pipeline Using Azure DevOps — YAML Build and Release Stages
> From your notes · CI/CD · updated 23 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> How to build a CI/CD pipeline with Azure DevOps Pipelines. Prefer YAML (pipeline as code, versioned with your source) over the Classic editor; CI builds and tests, CD releases through environments.

```mermaid
flowchart LR
    C["Commit"] --> CI["CI: restore, build, test"]
    CI --> A["Publish artifact"]
    A --> DEV["Deploy Dev"]
    DEV --> STG["Deploy Staging"]
    STG -->|"Manual approval"| PRD["Deploy Production"]
```

### Key points
- **Azure DevOps** - hosts repos, pipelines, boards and artifacts.
- **YAML pipelines** - azure-pipelines.yml in the repo; reviewable and versioned.
- **Classic editor** - visual, but not version-controlled with code.
- **Trigger** - branch filter such as main.
- **Pool** - agent image, for example ubuntu-latest.
- **Stages, jobs, steps** - the hierarchy of a pipeline.
- **Environments** - target for approvals and checks before production.
- **Service connection** - how the pipeline authenticates to Azure.

### Quick example
```yaml
trigger:
- main
pool:
  vmImage: ubuntu-latest
steps:
- task: UseDotNet@2
  inputs: { packageType: sdk, version: 8.x }
- task: DotNetCoreCLI@2
  inputs: { command: build, projects: "**/*.csproj" }
# CI/CD Pipeline Using Azure DevOps — YAML Build and Release Stages
```

> [!TIP]
> Know the stage, job, step hierarchy and that approvals attach to Environments, not to individual steps.
<!-- visual:end -->

Creating a CI/CD pipeline in Azure is typically done using **Azure DevOps Services**. There are two ways to do this: the modern **YAML approach** (Pipeline as Code) and the **Classic Editor** (Visual Drag-and-Drop).

Microsoft recommends **YAML** because it allows you to version-control your pipeline logic alongside your source code.

---

## 1. High-Level Architecture

A standard CI/CD pipeline consists of several stages that automate the flow of code from a developer's machine to the production environment.

---

## 2. Step-by-Step Setup (YAML Approach)

### Phase 1: Continuous Integration (The Build)

This part automatically compiles your code and runs tests every time you push a change.

1. **Sign in** to [Azure DevOps](https://dev.azure.com/) and select your project.
2. Navigate to **Pipelines** > **Create Pipeline**.
3. **Connect your code:** Select where your code is hosted (Azure Repos, GitHub, Bitbucket).
4. **Select Repository:** Choose the specific project repo.
5. **Configure:** Choose a template that matches your tech stack (e.g., *ASP.NET Core*, *Node.js*, or *Python*).
6. **Review the YAML:** Azure will generate an `azure-pipelines.yml` file. A basic .NET Core build file looks like this:

```yaml
trigger:
- main

pool:
  vmImage: 'ubuntu-latest'

steps:
- task: DotNetCoreCLI@2
  inputs:
    command: 'build'
    projects: '**/*.csproj'
- task: DotNetCoreCLI@2
  inputs:
    command: 'test'
    projects: '**/*Tests/*.csproj'

```

### Phase 2: Continuous Deployment (The Release)

Once the build is successful, you need to "Release" it to a server (like an Azure Web App).

1. **In your YAML file**, add a "Deployment" job or a "Publish" task to create a **Build Artifact**.
2. **Add a Service Connection:** Go to **Project Settings** > **Service Connections** to authorize Azure DevOps to talk to your Azure Subscription.
3. **Add the Deploy Task:** Use the "Task Assistant" in the YAML editor to search for **Azure Web App Deploy**. It will generate code like this:

```yaml
- task: AzureWebApp@1
  inputs:
    azureSubscription: 'MyAzureServiceConnection'
    appName: 'my-web-app-name'
    package: '$(System.DefaultWorkingDirectory)/**/*.zip'

```

---

## 3. Core Components to Know

| Component | Description |
| --- | --- |
| **Trigger** | What starts the pipeline (e.g., a push to the `main` branch). |
| **Agent** | The virtual machine (Windows, Linux, or macOS) that runs the build tasks. |
| **Artifact** | The compiled "output" of your build (the .zip or .exe file) ready for deployment. |
| **Variable Groups** | Securely store secrets like API keys or Database strings (found in **Pipelines > Library**). |

---

## 4. Why use YAML over Classic?

* **Version Control:** If a build breaks, you can check the history of the YAML file to see what changed.
* **Code Reviews:** Pipeline changes must go through the same Pull Request (PR) process as your app code.
* **Consistency:** It is easier to copy-paste snippets of YAML between different projects than to re-click visual menus.

**Would you like me to provide a specific YAML template for a particular technology, such as a React frontend or a Java/Maven backend?**

<!-- examples:start -->
## More examples & practice

The note shows a build snippet and one deploy task. These examples put the pieces together into a real multi-stage pipeline with environments, secrets, templates and a slot swap.

### Example 1 — A multi-stage pipeline: build, test, publish artifact, deploy to Dev then Production
The note describes stages, jobs and artifacts. Here is a complete `azure-pipelines.yml` with all three. The Production stage uses an Environment, which is where an approval is attached.
```yaml
trigger:
  branches:
    include: [ main ]

pool:
  vmImage: ubuntu-latest

variables:
  buildConfiguration: Release

stages:
- stage: Build
  jobs:
  - job: BuildTest
    steps:
    - task: UseDotNet@2
      inputs: { packageType: sdk, version: 8.x }

    - task: DotNetCoreCLI@2
      displayName: Test
      inputs:
        command: test
        projects: '**/*Tests/*.csproj'
        arguments: '-c $(buildConfiguration)'      # also publishes the test results

    - task: DotNetCoreCLI@2
      displayName: Publish
      inputs:
        command: publish
        projects: 'src/MyWebApi/MyWebApi.csproj'
        publishWebProjects: false
        arguments: '-c $(buildConfiguration) -o $(Build.ArtifactStagingDirectory)'
        zipAfterPublish: true

    - publish: $(Build.ArtifactStagingDirectory)
      artifact: drop

- stage: DeployDev
  dependsOn: Build
  jobs:
  - deployment: Dev
    environment: dev
    strategy:
      runOnce:
        deploy:
          steps:
          - task: AzureWebApp@1
            inputs:
              azureSubscription: 'MyAzureServiceConnection'
              appType: webAppLinux
              appName: 'my-web-app-dev'
              package: '$(Pipeline.Workspace)/drop/**/*.zip'

- stage: DeployProd
  dependsOn: DeployDev
  condition: succeeded()
  jobs:
  - deployment: Prod
    environment: production          # add "Approvals" on this Environment in the UI
    strategy:
      runOnce:
        deploy:
          steps:
          - task: AzureWebApp@1
            inputs:
              azureSubscription: 'MyAzureServiceConnection'
              appType: webAppLinux
              appName: 'my-web-app-prod'
              package: '$(Pipeline.Workspace)/drop/**/*.zip'
```
```text
Build         succeeded
DeployDev     succeeded
DeployProd    waiting for approval (environment: production)
```
**Why it matters:** The same zip built once is deployed to both environments. Nothing is rebuilt between Dev and Production.

### Example 2 — Using a variable group and secret variables safely
The note says variable groups hold secrets. One catch: secret variables are not automatically available to scripts as environment variables, so you must map them.
```yaml
variables:
- group: myapp-secrets            # Pipelines > Library; can be linked to Key Vault
- name: apiBaseUrl
  value: 'https://api.example.com'

steps:
- script: |
    echo "Calling $API_BASE_URL"
    ./run-integration-tests.sh
  displayName: Integration tests
  env:
    API_BASE_URL: $(apiBaseUrl)
    DB_CONNECTION: $(DbConnection)     # secret from the variable group, mapped explicitly
```
```text
Calling https://api.example.com
```
If a script echoes the secret, the log shows it masked:
```text
DB_CONNECTION=***
```
> [!WARNING]
> Masking only hides the exact value. A secret that is transformed (for example Base64-encoded) is not masked, so never print secrets.

**Why it matters:** Secrets stay out of the YAML in Git, and the `env:` mapping makes it clear which step can see them.

### Example 3 — Reusable step templates and smarter triggers
The same build steps are usually needed in several pipelines. A template holds them once, and trigger filters avoid running for documentation-only changes.
`templates/dotnet-build.yml`:
```yaml
parameters:
- name: project
  type: string
- name: configuration
  type: string
  default: Release

steps:
- task: UseDotNet@2
  inputs: { packageType: sdk, version: 8.x }
- script: dotnet build ${{ parameters.project }} -c ${{ parameters.configuration }}
  displayName: Build ${{ parameters.project }}
```
`azure-pipelines.yml`:
```yaml
trigger:
  branches:
    include: [ main ]
  paths:
    exclude: [ docs/*, '*.md' ]

pr:
  branches:
    include: [ main ]            # build every pull request to main

pool:
  vmImage: ubuntu-latest

steps:
- template: templates/dotnet-build.yml
  parameters:
    project: src/MyWebApi/MyWebApi.csproj
```
**Why it matters:** A fix to the build recipe is made in one file and every pipeline gets it. A README change no longer triggers a build.

### Example 4 — Deploy to a staging slot, then swap
The Production stage in Example 1 deploys straight to the live app. A slot deploys first, then swaps, which is zero-downtime. This needs at least a Standard App Service plan.
```yaml
steps:
- task: AzureWebApp@1
  displayName: Deploy to staging slot
  inputs:
    azureSubscription: 'MyAzureServiceConnection'
    appType: webAppLinux
    appName: 'my-web-app-prod'
    deployToSlotOrASE: true
    resourceGroupName: 'MyResourceGroup'
    slotName: 'staging'
    package: '$(Pipeline.Workspace)/drop/**/*.zip'

- script: curl --fail --retry 5 --retry-delay 5 https://my-web-app-prod-staging.azurewebsites.net/health
  displayName: Smoke test

- task: AzureAppServiceManage@0
  displayName: Swap staging to production
  inputs:
    azureSubscription: 'MyAzureServiceConnection'
    Action: 'Swap Slots'
    WebAppName: 'my-web-app-prod'
    ResourceGroupName: 'MyResourceGroup'
    SourceSlot: 'staging'
    SwapWithProduction: true
```
**Why it matters:** If the smoke test fails, the later steps are skipped and production never sees the bad build.

### Practice
1. Which part of the pipeline holds the approval for production, and why not a step?
   **Answer:** The Environment (`production`). Approvals and checks belong to environments, so they apply to every deployment job that targets it.
2. Add a condition so the Production stage runs only for the `main` branch.
   **Answer:** `condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))`
3. A step needs the secret `DbConnection` but gets an empty value. What do you check first?
   **Answer:** Whether it is mapped in the step's `env:` block, because secret variables are not exposed to scripts automatically.
<!-- examples:end -->
