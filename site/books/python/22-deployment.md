<!-- part: FastAPI in production -->
# Deployment: Docker and Azure
> Package the API in a small non-root container, ship it through CI/CD to App Service, Container Apps, or Functions, keep secrets in Key Vault, and expose health checks the platform can trust.

## From code to running service

Deployment turns your repository into a reproducible artifact, runs it on managed infrastructure, injects configuration and secrets safely, and verifies health. The container image is the portable unit: the same image runs on your laptop, in CI, and in Azure.

## Docker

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
