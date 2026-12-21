<!-- part: CI/CD Pipelines & Deployment -->
# CI/CD Pipeline for .NET with GitHub Actions — Overview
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

<!-- examples:start -->
## More examples & practice

The note shows one workflow and defines jobs, steps, secrets and `needs` in words. These examples use those ideas in four common situations: integration tests against a real SQL Server, secrets and variables from the command line, job outputs, and a reusable workflow.

### Example 1 — Integration tests against a SQL Server service container
Unit tests need nothing, but integration tests need a database. A `services` block starts SQL Server next to the job and waits until it is healthy.
```yaml
name: Integration tests
on:
  pull_request:
    branches: [ "main" ]

jobs:
  integration:
    runs-on: ubuntu-latest

    services:
      sql:
        image: mcr.microsoft.com/mssql/server:2022-latest
        env:
          ACCEPT_EULA: "Y"
          MSSQL_SA_PASSWORD: "Test_Passw0rd!"
        ports:
          - 1433:1433
        options: >-
          --health-cmd "/opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P Test_Passw0rd! -Q 'SELECT 1'"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 10

    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with:
          dotnet-version: '8.0.x'
      - name: Run integration tests
        run: dotnet test tests/MyApp.IntegrationTests --configuration Release
        env:
          ConnectionStrings__Default: "Server=localhost,1433;Database=TestDb;User Id=sa;Password=Test_Passw0rd!;TrustServerCertificate=True"
```
```text
Starting sql container ... healthy
Passed!  - Failed: 0, Passed: 18, Skipped: 0
```
**Why it matters:** Each run gets a clean database that is thrown away afterward. The `__` in the variable name maps to `ConnectionStrings:Default` in ASP.NET Core configuration. The password here is a throwaway test value, never use a real one in YAML.

### Example 2 — Create secrets and variables from the command line
The note says to add secrets in the settings page. The GitHub CLI does it from the terminal, and a plain (non-secret) value belongs in a variable.
```bash
# Secret: encrypted, masked in logs
gh secret set AZURE_WEBAPP_PUBLISH_PROFILE < MyApp.PublishSettings

# Variable: visible, for non-sensitive settings
gh variable set APP_NAME --body "my-app-prod"

gh secret list
gh variable list
```
```text
NAME                          UPDATED
AZURE_WEBAPP_PUBLISH_PROFILE  less than a minute ago

NAME      VALUE        UPDATED
APP_NAME  my-app-prod  less than a minute ago
```
Use them in the workflow like this:
```yaml
      - name: Deploy to Azure
        if: github.ref == 'refs/heads/main'
        uses: azure/webapps-deploy@v3
        with:
          app-name: ${{ vars.APP_NAME }}
          publish-profile: ${{ secrets.AZURE_WEBAPP_PUBLISH_PROFILE }}
          package: ./publish
```
> [!WARNING]
> Secrets are not passed to workflows triggered from forked pull requests, so a deploy step there would fail by design. Keep deploys on `push` to `main`.

**Why it matters:** The app name can be changed without editing YAML, and the secret never appears in the repository.

### Example 3 — Pass a value between jobs with outputs, and avoid overlapping deploys
`needs` orders jobs, but jobs run on different runners and share nothing. An `outputs` entry carries a small value, such as a version number, to the next job.
```yaml
name: Release
on:
  push:
    branches: [ "main" ]

concurrency:
  group: release-main
  cancel-in-progress: false      # a second push waits for the first deploy

jobs:
  build:
    runs-on: ubuntu-latest
    outputs:
      version: ${{ steps.ver.outputs.version }}
    steps:
      - uses: actions/checkout@v4
      - name: Compute version
        id: ver
        run: echo "version=1.0.${{ github.run_number }}" >> "$GITHUB_OUTPUT"
      - uses: actions/setup-dotnet@v4
        with:
          dotnet-version: '8.0.x'
      - run: dotnet publish -c Release -o ./publish -p:Version=${{ steps.ver.outputs.version }}
      - uses: actions/upload-artifact@v4
        with:
          name: app
          path: ./publish

  deploy:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - run: echo "Deploying version ${{ needs.build.outputs.version }}"
```
```text
Deploying version 1.0.57
```
**Why it matters:** Jobs are isolated, so files travel as artifacts and small values travel as outputs. `concurrency` stops two releases from writing to the same app at once.

### Example 4 — A reusable workflow shared by several repositories
If ten .NET apps use the same pipeline, keep it in one place and let each app call it. The shared file triggers on `workflow_call` and declares its inputs and secrets.
Shared file `.github/workflows/dotnet-ci.yml` in a central repository:
```yaml
name: Reusable .NET CI
on:
  workflow_call:
    inputs:
      dotnet-version:
        type: string
        default: '8.0.x'
      project-path:
        type: string
        required: true
    secrets:
      publish-profile:
        required: false

jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with:
          dotnet-version: ${{ inputs.dotnet-version }}
      - run: dotnet restore ${{ inputs.project-path }}
      - run: dotnet build ${{ inputs.project-path }} --no-restore -c Release
      - run: dotnet test ${{ inputs.project-path }} --no-build -c Release
```
Caller workflow in each app repository:
```yaml
name: CI
on:
  pull_request:
    branches: [ "main" ]

jobs:
  call-shared-ci:
    uses: my-org/shared-workflows/.github/workflows/dotnet-ci.yml@v1
    with:
      project-path: src/MyApp.sln
    secrets: inherit
```
**Why it matters:** Update the recipe once and every repository gets it. Pinning to `@v1` (a tag or commit SHA) means a change is only picked up when you move the tag on purpose.

### Practice
1. Make a job run only when it is a push to `main`, not a pull request.
   **Answer:** `if: github.event_name == 'push' && github.ref == 'refs/heads/main'`
2. In Example 3, how do you read the version in a third job that only has `needs: deploy`?
   **Answer:** List both jobs: `needs: [build, deploy]`, then read `${{ needs.build.outputs.version }}`. Outputs are only available from jobs named in `needs`.
3. Which `uses:` form is safest against a hijacked action: `@v4`, `@main` or a full commit SHA?
   **Answer:** A full commit SHA, because tags can be moved. `@main` is the least safe.
<!-- examples:end -->
