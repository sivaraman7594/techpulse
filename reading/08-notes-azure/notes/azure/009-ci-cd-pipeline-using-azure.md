<!-- part: Complete guides -->
# CI/CD pipeline using Azure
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
# Build runs on each push to main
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
