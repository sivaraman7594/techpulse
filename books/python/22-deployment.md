<!-- part: FastAPI in production -->
# Deployment: Docker and Azure
> Package the API in a small non-root container, ship it through CI/CD to App Service, Container Apps, or Functions, keep secrets in Key Vault, and expose health checks the platform can trust.

## From code to running service

Deployment turns your repository into a reproducible artifact, runs it on managed infrastructure, injects configuration and secrets safely, and verifies health. The container image is the portable unit: the same image runs on your laptop, in CI, and in Azure.

## Docker

**How it flows — from Dockerfile to a running container**

```mermaid
flowchart LR
  A["Dockerfile<br/>FROM python:3.13-slim"]:::input --> B["docker build<br/>one cached layer per step"]:::step
  B --> C["COPY pyproject and lock, install deps<br/>changes rarely, cached"]:::data
  C --> D["COPY app code<br/>changes often, rebuilt"]:::data
  D --> E["Image<br/>non-root USER, CMD uvicorn"]:::data
  E --> F["docker push<br/>registry, e.g. ACR"]:::step
  F --> G["Platform pulls image<br/>docker run or Container Apps"]:::logic
  G --> H["Container listening on 0.0.0.0:8000"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Order the Dockerfile so rarely changing steps come first and stay cached. The finished image is pushed to a registry, and the hosting platform pulls it and runs the same bytes you tested.


A production Dockerfile should be small, deterministic, and run as a non-root user. Use a multi-stage build so build tools never reach the final image, and install dependencies before copying source so Docker's layer cache is effective.

```text
# Dockerfile
FROM python:3.13-slim AS builder
ENV PIP_NO_CACHE_DIR=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /build
COPY requirements.txt .
RUN pip install --prefix=/install -r requirements.txt

FROM python:3.13-slim AS runtime
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PORT=8000
RUN apt-get update && apt-get install -y --no-install-recommends curl gnupg unixodbc \
    && curl -sSL https://packages.microsoft.com/keys/microsoft.asc | gpg --dearmor -o /usr/share/keyrings/microsoft.gpg \
    && echo "deb [signed-by=/usr/share/keyrings/microsoft.gpg] https://packages.microsoft.com/debian/12/prod bookworm main" > /etc/apt/sources.list.d/mssql.list \
    && apt-get update && ACCEPT_EULA=Y apt-get install -y --no-install-recommends msodbcsql18 \
    && rm -rf /var/lib/apt/lists/*
RUN useradd --create-home --uid 10001 appuser
WORKDIR /app
COPY --from=builder /install /usr/local
COPY app ./app
USER appuser
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD python -c "import urllib.request,sys; urllib.request.urlopen('http://127.0.0.1:8000/health/live', timeout=2)" || exit 1
CMD ["fastapi", "run", "app/main.py", "--port", "8000", "--proxy-headers"]
```

Notes: the ODBC lines are only needed for SQL Server; omit them otherwise. Add a `.dockerignore` (exclude `.git`, `.venv`, `__pycache__`, `tests`, `.env`). Use the exec form of `CMD` (a JSON array) so the process receives `SIGTERM` directly and shuts down gracefully, which makes lifespan shutdown code run. Pin base image versions, scan images (Defender for Cloud, Trivy), and never bake secrets into layers.

```text
docker build -t orders-api:1.0.0 .
docker run --rm -p 8000:8000 --env-file .env.local orders-api:1.0.0
```

## Choosing an Azure host

```mermaid
flowchart TD
    Start["Deploy FastAPI on Azure"] --> Q1{"Need containers, scale to zero, or microservices?"}
    Q1 -->|"yes"| ACA["Azure Container Apps"]
    Q1 -->|"no"| Q2{"Event-driven or sporadic traffic, minimal ops?"}
    Q2 -->|"yes"| Fn["Azure Functions with ASGI"]
    Q2 -->|"no"| AS["Azure App Service"]
```

| Option | Best for | Notes |
|---|---|---|
| App Service | Straightforward web APIs, teams new to containers | Code deploy or container, deployment slots, built-in auth and TLS |
| Container Apps | Containerized APIs, microservices, autoscaling to zero | KEDA scaling rules, revisions with traffic splitting, Dapr optional |
| Functions (ASGI) | Spiky or event-driven workloads, small APIs | Cold starts, execution time limits depend on plan |

### Azure App Service

Deploy as code (Linux, Python runtime) or as a container. For code deploys, set the startup command to a production server:

```text
az group create -n rg-orders -l westeurope
az appservice plan create -g rg-orders -n plan-orders --is-linux --sku P0v3
az webapp create -g rg-orders -p plan-orders -n orders-api-demo --runtime "PYTHON:3.13"
az webapp config set -g rg-orders -n orders-api-demo \
  --startup-file "gunicorn app.main:app -k uvicorn.workers.UvicornWorker -w 2 -b 0.0.0.0:8000"
az webapp config appsettings set -g rg-orders -n orders-api-demo \
  --settings SCM_DO_BUILD_DURING_DEPLOYMENT=true WEBSITES_PORT=8000
az webapp config set -g rg-orders -n orders-api-demo --generic-configurations '{"healthCheckPath": "/health/ready"}'
az webapp up -g rg-orders -n orders-api-demo
```

Use **deployment slots** (staging, production): deploy to staging, warm it, run smoke tests, then swap, which gives zero-downtime releases and fast rollback. Turn on Always On to avoid idle unloads, and configure autoscale rules on the plan.

### Azure Container Apps

Container Apps runs your image on a managed Kubernetes-based environment without exposing Kubernetes.

```text
az acr create -g rg-orders -n ordersacr123 --sku Basic
az acr build -r ordersacr123 -t orders-api:1.0.0 .
az containerapp env create -g rg-orders -n env-orders -l westeurope
az containerapp create -g rg-orders -n orders-api --environment env-orders \
  --image ordersacr123.azurecr.io/orders-api:1.0.0 \
  --registry-server ordersacr123.azurecr.io --registry-identity system \
  --target-port 8000 --ingress external \
  --min-replicas 1 --max-replicas 10 \
  --scale-rule-name http --scale-rule-type http --scale-rule-http-concurrency 50 \
  --system-assigned
```

Each new image creates a **revision**; with multiple-revision mode you can split traffic (for example 10 percent to the new revision) for canary releases. Scale rules can be HTTP concurrency, queue length (Service Bus), or schedules. Set `--min-replicas 0` to scale to zero for non-critical environments and accept cold starts. Configure startup, liveness, and readiness probes in the container spec.

### Azure Functions with FastAPI (ASGI)

The Python v2 programming model can host an ASGI app through `AsgiFunctionApp`, so you reuse your existing FastAPI routers.

```python
# function_app.py
import azure.functions as func
from fastapi import FastAPI

fastapi_app = FastAPI()


@fastapi_app.get("/hello/{name}")
async def hello(name: str):
    return {"message": f"Hello {name}"}


app = func.AsgiFunctionApp(app=fastapi_app, http_auth_level=func.AuthLevel.ANONYMOUS)
```

In `host.json` set `"extensions": {"http": {"routePrefix": ""}}` to serve from the root instead of `/api`. Keep in mind: the app is created per worker and instances can start cold, so keep imports light and defer heavy initialization; lifespan events have limited support, so lazy-initialize shared clients; WebSockets and long streaming responses are not a good fit; request duration limits depend on the hosting plan (Consumption, Flex Consumption, Premium). Choose Functions when traffic is bursty and you want pay-per-use. Choose the container options when you need WebSockets, long requests, or full control.

## CI/CD

Automate: test, build, scan, push, deploy, verify. A GitHub Actions workflow that builds an image and deploys it to Container Apps using OpenID Connect (no stored cloud passwords):

```text
name: deploy
on:
  push:
    branches: [main]
permissions:
  id-token: write
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: "3.13" }
      - run: pip install -r requirements.txt -r requirements-dev.txt
      - run: pytest -q
  deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: azure/login@v2
        with:
          client-id: ${{ secrets.AZURE_CLIENT_ID }}
          tenant-id: ${{ secrets.AZURE_TENANT_ID }}
          subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
      - run: az acr build -r ordersacr123 -t orders-api:${{ github.sha }} .
      - run: |
          az containerapp update -g rg-orders -n orders-api \
            --image ordersacr123.azurecr.io/orders-api:${{ github.sha }}
```

Run database migrations as a separate, explicit step (a one-off job or release task) before shifting traffic, using backward-compatible changes so the old and new versions can run side by side. Tag images with the commit SHA, not `latest`, so every deployment is traceable and rollbacks are a one-line change. Use infrastructure as code (Bicep or Terraform) to keep environments consistent.

```mermaid
flowchart LR
    Dev["Push to main"] --> Test["Run tests and lint"]
    Test --> Build["Build and scan image"]
    Build --> Push["Push to registry"]
    Push --> Staging["Deploy to staging"]
    Staging --> Smoke["Smoke tests"]
    Smoke --> Prod["Promote to production"]
```

## Secrets with Key Vault

**How it flows — reading a secret with managed identity**

```mermaid
flowchart LR
  A["App starts in Azure<br/>managed identity enabled"]:::input --> B["DefaultAzureCredential<br/>asks the identity endpoint for a token"]:::step
  B --> C["Microsoft Entra ID<br/>issues a short-lived token"]:::logic
  C --> D["SecretClient.get_secret('db-password')<br/>sends the token"]:::step
  D --> E{"identity has Key Vault Secrets User role?"}:::logic
  E -->|yes| F[("Key Vault<br/>returns the secret value")]:::data
  E -->|no| G["403 Forbidden<br/>assign the RBAC role"]:::warn
  F --> H["Settings object<br/>held in memory, never in the image"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The app proves who it is with a platform-issued identity instead of a stored password, then fetches secrets at runtime. Nothing sensitive lives in source control, the image or plain environment files.


Keep secrets out of the repository, images, and plain app settings. Use **Azure Key Vault** with **managed identity** so your app authenticates without any credential.

Two approaches:

1. **Platform references**: App Service supports app settings such as `@Microsoft.KeyVault(SecretUri=https://myvault.vault.azure.net/secrets/db-password/)`, and Container Apps supports secrets referencing Key Vault with a managed identity. The value arrives as an ordinary environment variable, so your `pydantic-settings` class needs no change.
2. **In code**, with the Azure SDK:

```python
from azure.identity.aio import DefaultAzureCredential
from azure.keyvault.secrets.aio import SecretClient


async def load_secret(name: str) -> str:
    async with DefaultAzureCredential() as cred:
        async with SecretClient("https://myvault.vault.azure.net", cred) as client:
            return (await client.get_secret(name)).value
```

`DefaultAzureCredential` uses your developer login locally and the managed identity in Azure. Grant the identity the **Key Vault Secrets User** role (RBAC) and nothing more. Rotate secrets on a schedule, and prefer passwordless options, for example Entra-based authentication to Azure SQL with the managed identity, which removes the database password entirely.

## Health checks

**How it flows — liveness versus readiness probes**

```mermaid
flowchart LR
  A["Platform probe<br/>every few seconds"]:::input --> B{"which endpoint?"}:::logic
  B -->|/health/live| C["Process responds?<br/>no dependency checks"]:::step
  C -->|fails repeatedly| D["Restart the container"]:::warn
  C -->|ok| E["Keep running"]:::output
  B -->|/health/ready| F["Check database and cache<br/>with short timeouts"]:::step
  F --> G{"all dependencies ok?"}:::logic
  G -->|yes| H["200 ready<br/>receives traffic"]:::output
  G -->|no| I["503 not ready<br/>removed from load balancer, not restarted"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Liveness asks whether the process is stuck and should be restarted; readiness asks whether it can serve traffic right now. Keeping dependency checks out of liveness avoids restart loops when only the database is down.


Platforms need to know whether to send traffic or restart you. Provide two distinct endpoints:

- **Liveness** (`/health/live`): the process is up. Cheap, no dependencies. Failure causes a restart.
- **Readiness** (`/health/ready`): the app can serve traffic, so dependencies such as the database respond. Failure removes the instance from the load balancer without restarting it.

```python
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/health", tags=["health"], include_in_schema=False)


@router.get("/live")
async def live() -> dict[str, str]:
    return {"status": "alive"}


@router.get("/ready")
async def ready(session: AsyncSession = Depends(get_session)) -> dict[str, str]:
    try:
        await session.execute(text("select 1"))
    except Exception as exc:
        raise HTTPException(status_code=503, detail="database unavailable") from exc
    return {"status": "ready"}
```

Do not make liveness depend on the database, or a database blip will restart every instance and make the outage worse. Also add a **startup probe** for slow initialization, and handle graceful shutdown: on `SIGTERM` Uvicorn stops accepting new connections and finishes in-flight requests, so set the platform's termination grace period longer than your longest request.

## End-to-end reference architecture

```mermaid
flowchart TD
    Users["Browsers and clients"] --> FD["Azure Front Door and WAF"]
    FD --> APIM["API Management: auth, quotas"]
    APIM --> ACA["Container Apps: FastAPI replicas"]
    ACA --> SQL[("Azure SQL Database")]
    ACA --> Redis[("Azure Cache for Redis")]
    ACA --> SB["Service Bus queue"]
    SB --> Worker["Worker container or Function"]
    Worker --> SQL
    ACA -.->|"managed identity"| KV["Key Vault"]
    ACA -.->|"OpenTelemetry"| AI["Application Insights and Log Analytics"]
    Entra["Entra ID"] -.->|"tokens"| Users
    ACR["Container Registry"] --> ACA
    GH["GitHub Actions"] --> ACR
```

How it fits together: Front Door terminates TLS, applies WAF rules, and routes globally. API Management enforces coarse quotas and can validate Entra tokens before traffic reaches your code. Container Apps replicas run the FastAPI image, scaling on concurrency; they read secrets from Key Vault through a managed identity, use Redis for caching and rate-limit counters, and talk to Azure SQL with pooled connections. Slow or retry-prone work goes onto a Service Bus queue, processed by a separate worker so API latency stays low. All services emit OpenTelemetry data to Application Insights, correlated by trace ID. GitHub Actions builds and pushes images to the registry and updates the revision. Use private endpoints and virtual network integration so the database, cache, and vault are not reachable from the public internet.

## Best practices

- One immutable image per commit, promoted through environments unchanged; vary only configuration.
- Run as non-root, with a read-only filesystem where possible.
- Configure through environment variables; keep secrets in Key Vault with managed identity.
- Separate liveness from readiness, and set graceful shutdown timeouts.
- Deploy with slots or revisions so you can roll back instantly.
- Make migrations backward compatible and run them as an explicit step.
- Capture logs to stdout and ship telemetry with OpenTelemetry.
- Define infrastructure in code and tear down test environments.

## Common mistakes

- Using `--reload` or the dev server in production.
- Shell-form `CMD`, so signals never reach the app.
- Binding to `127.0.0.1` inside a container, making it unreachable; bind `0.0.0.0`.
- Forgetting the proxy headers, so redirects and generated URLs use `http` instead of `https`.
- Using the `latest` tag, which breaks reproducibility.
- Liveness checks that call the database.
- Baking `.env` files or credentials into the image.

## Going deeper

### A local production-like stack with docker compose

Before pushing to Azure, run the API with the same engines it will meet there: SQL Server and Redis. `docker compose up --build` gives a repeatable stack, and the `migrate` service shows the "migrations as a separate step" rule in action.

```yaml
# compose.yaml
services:
  sql:
    image: mcr.microsoft.com/mssql/server:2022-latest
    environment:
      ACCEPT_EULA: "Y"
      MSSQL_SA_PASSWORD: "Str0ng!Passw0rd"
    ports: ["1433:1433"]
    healthcheck:
      test: ["CMD-SHELL", "/opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P \"$$MSSQL_SA_PASSWORD\" -Q 'select 1' || exit 1"]
      interval: 10s
      retries: 12

  redis:
    image: redis:7-alpine
    healthcheck: { test: ["CMD", "redis-cli", "ping"], interval: 5s, retries: 5 }

  migrate:
    build: .
    command: ["alembic", "upgrade", "head"]
    environment:
      APP_DATABASE_URL: "mssql+aioodbc://sa:Str0ng!Passw0rd@sql/master?driver=ODBC+Driver+18+for+SQL+Server&TrustServerCertificate=yes"
    depends_on: { sql: { condition: service_healthy } }

  api:
    build: .
    ports: ["8000:8000"]
    environment:
      APP_DATABASE_URL: "mssql+aioodbc://sa:Str0ng!Passw0rd@sql/master?driver=ODBC+Driver+18+for+SQL+Server&TrustServerCertificate=yes"
      APP_REDIS_URL: "redis://redis:6379/0"
    depends_on:
      migrate: { condition: service_completed_successfully }
      redis: { condition: service_healthy }
    stop_grace_period: 30s
```

```bash
docker compose up --build -d
curl -s localhost:8000/health/ready
# {"status":"ready"}
docker compose logs api | tail -3
```

`TrustServerCertificate=yes` exists only because the local container uses a self-signed certificate; remove it for Azure SQL, which presents a trusted one.

### Infrastructure as code: a Container App with managed identity (Bicep)

```text
// main.bicep (abbreviated)
param location string = resourceGroup().location
param image string
param kvName string

resource env 'Microsoft.App/managedEnvironments@2024-03-01' existing = { name: 'env-orders' }
resource kv 'Microsoft.KeyVault/vaults@2023-07-01' existing = { name: kvName }

resource app 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'orders-api'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    managedEnvironmentId: env.id
    configuration: {
      ingress: { external: true, targetPort: 8000, transport: 'auto' }
      secrets: [
        { name: 'db-password', keyVaultUrl: '${kv.properties.vaultUri}secrets/db-password', identity: 'system' }
      ]
    }
    template: {
      containers: [{
        name: 'api'
        image: image
        resources: { cpu: json('0.5'), memory: '1Gi' }
        env: [
          { name: 'APP_ENVIRONMENT', value: 'prod' }
          { name: 'APP_DB_PASSWORD', secretRef: 'db-password' }
        ]
        probes: [
          { type: 'Liveness',  httpGet: { path: '/health/live',  port: 8000 }, periodSeconds: 10 }
          { type: 'Readiness', httpGet: { path: '/health/ready', port: 8000 }, periodSeconds: 5 }
          { type: 'Startup',   httpGet: { path: '/health/live',  port: 8000 }, failureThreshold: 30, periodSeconds: 2 }
        ]
      }]
      scale: { minReplicas: 2, maxReplicas: 10,
               rules: [{ name: 'http', http: { metadata: { concurrentRequests: '50' } } }] }
    }
  }
}

resource kvRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: kv
  name: guid(kv.id, app.id, 'secrets-user')
  properties: {
    principalId: app.identity.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '4633458b-17de-408a-b874-0445c86b69e6')  // Key Vault Secrets User
  }
}
```

Run it with `az deployment group create -g rg-orders -f main.bicep -p image=ordersacr123.azurecr.io/orders-api:$SHA kvName=kv-orders`. Keeping `minReplicas: 2` avoids a single point of failure and cold starts for production.

### Reference: deployment commands and settings

| Command or setting | One-line usage |
|---|---|
| `az webapp deployment slot create -n app -g rg --slot staging` | Create a staging slot |
| `az webapp deployment slot swap -n app -g rg --slot staging --target-slot production` | Zero-downtime swap (with warm-up) |
| `az webapp log tail -n app -g rg` | Stream stdout and platform logs |
| `az containerapp revision list -n app -g rg -o table` | List revisions and traffic weights |
| `az containerapp ingress traffic set --revision-weight new=10 old=90` | Canary release |
| `az containerapp logs show -n app -g rg --follow` | Live container logs |
| `az containerapp job create --trigger-type Manual` | One-off migration job |
| `az keyvault secret set --vault-name kv --name db-password --value ...` | Store a secret |
| `docker buildx build --platform linux/amd64` | Build for Azure when developing on ARM |
| `fastapi run --workers N --proxy-headers --forwarded-allow-ips "*"` | Production server flags |
| `WEBSITES_CONTAINER_START_TIME_LIMIT=600` | Allow slow container starts on App Service |
| `WEBSITE_HEALTHCHECK_MAXPINGFAILURES` | Failures before App Service removes an instance |

### How it works internally

When you press `docker run`, the container runtime starts PID 1 as the `CMD`. Orchestrators stop a container by sending `SIGTERM` to PID 1, waiting `terminationGracePeriodSeconds` (App Service: `WEBSITES_CONTAINER_STOP_TIME_LIMIT`), then `SIGKILL`. Uvicorn installs a signal handler: on the first `SIGTERM` it stops accepting connections, waits for in-flight requests (bounded by `--timeout-graceful-shutdown`), then sends the ASGI `lifespan.shutdown` event so your `yield` cleanup runs. With shell-form `CMD`, PID 1 is `/bin/sh`, which does not forward the signal, so the platform waits out the grace period and kills the process with `SIGKILL`; your lifespan cleanup never runs and in-flight requests are cut.

A Container Apps rollout creates a new revision, starts its replicas, waits for the startup and readiness probes to pass, shifts ingress traffic, then deactivates the old revision (single-revision mode). If readiness never passes, traffic stays on the old revision, which is the safety net that makes bad deployments self-limiting. This only works if readiness reflects real ability to serve; a probe that always returns 200 turns the safety net off.

```mermaid
sequenceDiagram
    participant P as Platform
    participant N as New revision
    participant O as Old revision
    participant U as Users
    P->>N: start replicas
    N-->>P: startup and readiness probes pass
    P->>U: shift traffic to new revision
    P->>O: SIGTERM
    O->>O: stop accepting, finish in-flight, lifespan shutdown
    O-->>P: exit before grace period ends
```

### Production recipes

- **Zero-downtime migrations (expand and contract)**: release 1 adds a nullable column and writes both old and new; a backfill job fills history; release 2 reads the new column; release 3 drops the old one. Never rename or drop in the same release as the code change.
- **Managed identity to Azure SQL**: create a contained user (`CREATE USER [orders-api] FROM EXTERNAL PROVIDER; ALTER ROLE db_datareader ADD MEMBER [orders-api]; ALTER ROLE db_datawriter ADD MEMBER [orders-api];`) and connect with `Authentication=ActiveDirectoryMsi` or the token approach in chapter 16. Use a separate identity with DDL rights for the migration job.
- **Private networking**: VNet-integrated Container Apps environment, private endpoints for SQL, Redis, and Key Vault, and public network access disabled on those resources; add a private DNS zone link per service.
- **Cost control**: scale non-production to zero, use the Basic ACR tier, expire old images with an ACR retention policy, and set log retention to 30 days in Log Analytics.
- **Supply chain**: pin dependencies with hashes (`pip-compile --generate-hashes`), scan with Trivy in CI, sign images, and enable Defender for Containers.
- **Kusto for deployments**: `ContainerAppConsoleLogs_CL | where ContainerAppName_s == "orders-api" and Log_s has "ERROR" | summarize count() by bin(TimeGenerated, 5m)` to watch errors during a canary.

### Common errors and fixes

| Symptom or message | Cause | Fix |
|---|---|---|
| App Service shows "Application Error" / container exits | App binds to `127.0.0.1` or the wrong port | Bind `0.0.0.0` and set `WEBSITES_PORT` to match |
| `exec /usr/local/bin/fastapi: exec format error` | Image built on ARM, run on amd64 | `docker buildx build --platform linux/amd64` or build with `az acr build` |
| `ModuleNotFoundError: No module named 'app'` in the container | Wrong `WORKDIR` or missing `COPY` | Copy source to the working directory; run from `/app` |
| `Can't open lib 'ODBC Driver 18 for SQL Server'` | Driver missing from the image | Install `msodbcsql18` in the runtime stage |
| `Login timeout expired` / `Cannot open server ... requested by the login. Client with IP address ... is not allowed` | Azure SQL firewall or private endpoint DNS | Allow Azure services or fix the private DNS zone; check NSG rules |
| `ManagedIdentityCredential authentication unavailable` | No identity assigned or role missing | Enable system-assigned identity and grant the role; wait for propagation |
| Redirects point to `http://` | Proxy headers not trusted | `--proxy-headers --forwarded-allow-ips` for the platform ingress |
| Revision stuck "Activating" | Readiness or startup probe failing | Check `/health/ready` locally, extend `failureThreshold`, read console logs |
| Functions app returns 404 for all routes | Default `/api` route prefix | Set `routePrefix` to `""` in `host.json` |

### Senior interview angles

- **Blue/green versus canary versus rolling**: slots and revisions support the first two; explain the rollback story and what makes each unsafe (schema changes, long-lived connections, sticky caches).
- **Twelve-factor mapping**: config in environment, logs to stdout, disposable processes, port binding, dev/prod parity, one codebase with many deploys.
- **Choosing the host**: justify App Service (simplicity, slots), Container Apps (KEDA scaling, revisions, jobs), AKS (full control, higher operational cost), Functions (event-driven, cold starts), with the deciding constraint named.
- **Secrets**: why references and managed identity beat environment variables set by a pipeline, and how rotation propagates (App Service reads the latest version; Container Apps needs a new revision to refresh secret values).
- **Failure drills**: what happens when SQL fails over, Redis disappears, or a deploy introduces a bad migration; show the readiness behavior, retry policies, and the rollback command.

## Key points
- Containers make the same artifact run locally, in CI, and in Azure; use multi-stage builds, non-root users, and exec-form CMD.
- App Service suits simple web APIs, Container Apps suits containerized and autoscaling services, Functions suits bursty event-driven workloads.
- Azure Functions hosts FastAPI through `AsgiFunctionApp`, with cold start and lifespan caveats.
- CI/CD should test, build, scan, push by commit SHA, deploy to staging, smoke test, then promote.
- Key Vault with managed identity removes secrets from code and config; prefer passwordless database auth.
- Liveness checks process health only; readiness checks dependencies.
- Graceful shutdown requires signal handling and a termination period longer than your slowest request.
- A production architecture combines edge, gateway, container hosting, data stores, queues, secrets, and telemetry.

## Quiz
Q: Why use the exec form of `CMD` in a Dockerfile for a FastAPI container?
- [ ] It makes the image smaller
- [x] The server receives SIGTERM directly, allowing graceful shutdown and lifespan cleanup
- [ ] It enables HTTPS
Why: Shell form wraps the process in a shell that may not forward signals.

Q: What should a liveness probe check?
- [x] Only that the process is running and responsive
- [ ] The database, cache, and every downstream service
- [ ] That the latest migration was applied
Why: Dependency checks belong in readiness, otherwise a dependency outage triggers pointless restarts.

Q: How does an Azure Container App access Key Vault without stored credentials?
- [ ] By embedding a password in the image
- [x] Through a managed identity granted a Key Vault role
- [ ] Through a public anonymous URL
Why: Managed identities let Azure issue tokens to the app so no secret is needed to reach the vault.

Q: Which Azure option runs a FastAPI app through `AsgiFunctionApp`?
- [ ] Azure Container Apps
- [x] Azure Functions
- [ ] Azure Front Door
Why: The Functions Python v2 model wraps an ASGI app such as FastAPI with AsgiFunctionApp.

Q: In the expand-and-contract migration pattern, when is the old column dropped?
- [ ] In the same release that introduces the new column
- [x] In a later release, after no running code version reads or writes it
- [ ] Before the backfill job runs
Why: Old and new code versions overlap during rollouts, so destructive changes must wait until nothing depends on the old shape.

Q: What happens to a new Container Apps revision whose readiness probe never passes?
- [ ] It receives traffic anyway after a timeout
- [x] Traffic stays on the old revision, so the bad deployment never serves users
- [ ] The old revision is deleted immediately
Why: Ingress shifts only after the new replicas report ready, which makes a failing rollout self-limiting if readiness is meaningful.
