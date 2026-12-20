<!-- part: Complete guides -->
# CI/CD pipeline using Github Action
> From your notes · CI/CD · updated 23 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A CI/CD template for a .NET app using GitHub Actions: workflows are triggered by events, run jobs on runners, and each job is a list of steps defined in .github/workflows/*.yml.

```mermaid
flowchart TD
    EV["Event: push or PR"] --> WF["Workflow YAML"]
    WF --> JOB["Job on runner VM"]
    JOB --> S1["checkout"]
    JOB --> S2["setup-dotnet"]
    JOB --> S3["restore, build, test"]
    JOB --> S4["publish and deploy"]
```

### Key points
- **Workflow** - YAML file triggered by events.
- **Runner** - the VM (GitHub-hosted or self-hosted) that executes jobs.
- **Job** - group of steps; jobs run in parallel unless using needs.
- **Step** - either a uses action or a run command.
- **Actions** - reusable units such as actions/checkout@v4.
- **Secrets** - stored in repo settings and read as secrets.NAME.
- **Deploy gating** - use if conditions so only main deploys.

### Quick example
```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with: { dotnet-version: 8.0.x }
      - run: dotnet build --no-restore -c Release
  deploy:
    needs: build
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - run: echo "deploying"
```

> [!TIP]
> Pin actions to a major version or commit SHA and explain needs to order jobs.
<!-- visual:end -->

To set up a CI/CD pipeline for a .NET application using GitHub Actions, you utilize a YAML file located in your repository. This process automates the building, testing, and deployment of your code whenever you push to GitHub.

1. The Workflow Architecture

GitHub Actions uses "Workflows" triggered by events (like a Push or Pull Request). The workflow runs on a "Runner" (a virtual machine hosted by GitHub).

2. Creating the Workflow File

In your GitHub repository, create a folder structure: .github/workflows/. Inside that folder, create a file named dotnet.yml.

3. Basic CI/CD YAML Template

Here is a production-ready template for a .NET 8 application.


YAML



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
        dotnet-version: '8.0.x' # Specify your version

    - name: Restore Dependencies
      run: dotnet restore

    - name: Build
      run: dotnet build --no-restore --configuration Release

    - name: Test
      run: dotnet test --no-build --verbosity normal

    - name: Publish
      run: dotnet publish -c Release -o ./publish

    # Deployment Step (Example: Azure Web App)
    - name: Deploy to Azure
      uses: azure/webapps-deploy@v2
      with:
        app-name: 'your-app-name'
        publish-profile: ${{ secrets.AZURE_WEBAPP_PUBLISH_PROFILE }}
        package: ./publish

4. Key Components Explained

Feature

Purpose

on:

The trigger. Tells GitHub to run the script on every push to the main branch.

runs-on:

The OS of the build machine. ubuntu-latest is usually the fastest and cheapest.

steps:

The sequence of tasks (Checkout, Setup .NET, Build, Test).

secrets:

Encrypted variables (like API keys or Publish Profiles) stored in GitHub Settings > Secrets and variables > Actions.

5. How to handle Secrets (Security)

Never hardcode passwords or connection strings in your YAML file.

Go to your GitHub Repository Settings.

Click Secrets and variables > Actions.

Click New repository secret.

Add your secret (e.g., AZURE_WEBAPP_PUBLISH_PROFILE).

Reference it in your YAML using ${{ secrets.NAME }}.

6. Monitoring the Pipeline

Once you commit the dotnet.yml file:

Click the Actions tab at the top of your GitHub repository.

Select your workflow on the left.

You can click on a specific "Run" to see the live logs for Build, Test, and Deploy steps.

Would you like me to add a step for Dockerizing your .NET application and pushing it to GitHub Container Registry (GHCR) as part of this pipeline?
