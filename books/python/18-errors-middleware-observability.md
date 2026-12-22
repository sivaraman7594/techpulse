<!-- part: FastAPI in production -->
# Errors, Middleware, and Observability
> Consistent error responses, well-placed middleware, structured logs, correlation IDs, and OpenTelemetry traces make a FastAPI service diagnosable in production.

## Error handling model

FastAPI converts exceptions into HTTP responses through **exception handlers** registered on the app. Three kinds exist by default:

- `HTTPException` (from FastAPI or Starlette) becomes a response with the given status and a `{"detail": ...}` body.
- `RequestValidationError` (a 422) is raised when request data fails Pydantic validation.
- Any other exception propagates to Starlette's `ServerErrorMiddleware`, which returns a bare 500 and re-raises so the server logs the traceback.

```mermaid
flowchart TD
    Exc["Exception raised"] --> Q1{"HTTPException?"}
    Q1 -->|"yes"| H1["HTTP exception handler"]
    Q1 -->|"no"| Q2{"RequestValidationError?"}
    Q2 -->|"yes"| H2["Validation handler returns 422"]
    Q2 -->|"no"| Q3{"Custom handler registered?"}
    Q3 -->|"yes"| H3["Your handler"]
    Q3 -->|"no"| H4["ServerErrorMiddleware returns 500"]
```

### Custom domain exceptions

**How it flows — a domain error becomes an HTTP response**

```mermaid
flowchart LR
  A["Service rule fails<br/>raise InsufficientFunds"]:::warn --> B["Exception propagates up<br/>past repository and route"]:::step
  B --> C["FastAPI looks for a handler<br/>by exception class"]:::logic
  C --> D["@app.exception_handler(DomainError)<br/>maps type to status"]:::logic
  D --> E["409 Conflict<br/>JSON body with code and message"]:::output
  C -->|no handler matches| F["500 Internal Server Error<br/>generic body, logged"]:::warn
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Business code raises meaningful exceptions without knowing about HTTP. One registered handler translates each exception type into a consistent status code and body.


Do not raise `HTTPException` from deep inside services; it couples business code to HTTP. Raise domain exceptions and map them once at the edge.

```python
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


class DomainError(Exception):
    status_code = 400
    code = "domain_error"

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class NotFoundError(DomainError):
    status_code = 404
    code = "not_found"


class ConflictError(DomainError):
    status_code = 409
    code = "conflict"


app = FastAPI()


@app.exception_handler(DomainError)
async def domain_error_handler(request: Request, exc: DomainError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"code": exc.code, "message": exc.message},
    )


@app.get("/orders/{order_id}")
async def get_order(order_id: int):
    if order_id != 1:
        raise NotFoundError(f"Order {order_id} does not exist")
    return {"id": 1}
```

## Problem Details (RFC 9457)

**How it flows — building a problem+json response**

```mermaid
flowchart LR
  A["Any error<br/>HTTPException, validation, domain"]:::warn --> B["Registered exception handlers"]:::logic
  B --> C["Build problem object<br/>type, title, status, detail, instance"]:::step
  C --> D["Add extensions<br/>errors list, request_id"]:::data
  D --> E["JSONResponse<br/>Content-Type: application/problem+json"]:::output
  E --> F["Client switches on type URI<br/>not on message text"]:::input
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Every failure, whatever its source, is funnelled into the same standard shape. Clients can then handle errors by the stable `type` value instead of parsing free text.


RFC 9457 (which obsoleted RFC 7807) defines `application/problem+json`, a standard error body with `type`, `title`, `status`, `detail`, and `instance`, plus any extensions. Using it gives clients a predictable error contract.

```python
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

app = FastAPI()
PROBLEM = "application/problem+json"


def problem(request: Request, status: int, title: str, detail: str, **extra) -> JSONResponse:
    body = {
        "type": f"https://errors.example.com/{status}",
        "title": title,
        "status": status,
        "detail": detail,
        "instance": str(request.url.path),
        "correlation_id": getattr(request.state, "correlation_id", None),
        **extra,
    }
    return JSONResponse(body, status_code=status, media_type=PROBLEM)


@app.exception_handler(StarletteHTTPException)
async def http_exc(request: Request, exc: StarletteHTTPException):
    return problem(request, exc.status_code, "HTTP error", str(exc.detail))


@app.exception_handler(RequestValidationError)
async def validation_exc(request: Request, exc: RequestValidationError):
    errors = [{"loc": list(e["loc"]), "msg": e["msg"], "type": e["type"]} for e in exc.errors()]
    return problem(request, 422, "Validation failed", "One or more fields are invalid", errors=errors)


@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception):
    # log the full traceback here; never leak it to the client
    return problem(request, 500, "Internal error", "An unexpected error occurred")
```

Register the handler for `StarletteHTTPException` (the parent class) so errors raised by Starlette itself, such as unknown routes returning 404, are formatted too. Do not include `exc.errors()` raw if it may contain the submitted input values (`input`, `ctx`), which can echo secrets back to the caller. Declare error shapes in `responses={404: {"model": ProblemModel}}` so they appear in OpenAPI.

## Middleware

Middleware wraps every request and response. Each layer receives the request, calls the next layer, and can act before and after. Use it for cross-cutting concerns: correlation IDs, timing, security headers, compression, CORS.

```python
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.gzip import GZipMiddleware

app = FastAPI()
app.add_middleware(GZipMiddleware, minimum_size=1024)


@app.middleware("http")
async def timing_and_correlation(request: Request, call_next):
    cid = request.headers.get("x-correlation-id") or str(uuid.uuid4())
    request.state.correlation_id = cid
    start = time.perf_counter()
    response = await call_next(request)
    response.headers["X-Correlation-ID"] = cid
    response.headers["X-Process-Time-ms"] = f"{(time.perf_counter() - start) * 1000:.1f}"
    return response
```

Ordering: middleware added **last** wraps everything added earlier, so it runs **first** on the way in and last on the way out. Put CORS and correlation-ID middleware outermost so they cover errors.

```mermaid
sequenceDiagram
    participant C as Client
    participant M1 as Correlation middleware
    participant M2 as Timing middleware
    participant E as Endpoint
    C->>M1: request
    M1->>M2: set correlation id
    M2->>E: start timer
    E-->>M2: response
    M2-->>M1: add timing header
    M1-->>C: add correlation header
```

`@app.middleware("http")` is built on `BaseHTTPMiddleware`, which is convenient but has caveats: it buffers via an internal task, can interfere with `contextvars` set in endpoints, and handles streaming and background tasks less efficiently. For performance-critical or streaming-heavy services write a **pure ASGI middleware**:

```python
import uuid
from contextvars import ContextVar

correlation_id: ContextVar[str] = ContextVar("correlation_id", default="-")


class CorrelationIdMiddleware:
    def __init__(self, app, header: bytes = b"x-correlation-id"):
        self.app = app
        self.header = header

    async def __call__(self, scope, receive, send):
        if scope["type"] not in ("http", "websocket"):
            await self.app(scope, receive, send)
            return
        headers = dict(scope["headers"])
        cid = headers.get(self.header, b"").decode() or str(uuid.uuid4())
        token = correlation_id.set(cid)

        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                message.setdefault("headers", []).append((self.header, cid.encode()))
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        finally:
            correlation_id.reset(token)
```

Add it with `app.add_middleware(CorrelationIdMiddleware)`. The `ContextVar` makes the ID available to any code, including loggers, without passing it through function arguments.

## Structured logging with correlation IDs

**How it flows — one request id across every log line**

```mermaid
flowchart LR
  A["Request arrives<br/>X-Request-ID header or none"]:::input --> B["Middleware<br/>reuse header or generate uuid4"]:::step
  B --> C["contextvar request_id.set(id)"]:::data
  C --> D["Handler, service, repository<br/>logger.info('order created')"]:::logic
  D --> E["Log filter or processor<br/>adds request_id automatically"]:::step
  E --> F["JSON log lines<br/>same request_id everywhere"]:::output
  B --> G["Response header X-Request-ID<br/>client can quote it"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
A context variable carries the id through async calls without passing it as an argument. Searching the logs for one id then shows the whole story of that request.


Plain text logs are hard to search. Emit one JSON object per line with consistent keys, and stamp every record with the correlation ID using a logging filter.

```python
import json
import logging
import sys

from middleware import correlation_id   # the ContextVar from above


class CorrelationFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.correlation_id = correlation_id.get()
        return True


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "ts": self.formatTime(record, "%Y-%m-%dT%H:%M:%S"),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "correlation_id": getattr(record, "correlation_id", "-"),
        }
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload)


def configure_logging(level: str = "INFO") -> None:
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())
    handler.addFilter(CorrelationFilter())
    root = logging.getLogger()
    root.handlers = [handler]
    root.setLevel(level)
    logging.getLogger("uvicorn.access").handlers = []   # avoid duplicate access lines
```

Rules for good logs: write to stdout and let the platform (Docker, Azure Monitor) collect them; log events and identifiers, not secrets or full request bodies; use levels deliberately (`INFO` for business events, `WARNING` for recoverable issues, `ERROR` with `exc_info` for failures); and pass the correlation ID to downstream HTTP calls in the same header so a request can be followed across services.

## OpenTelemetry

OpenTelemetry (OTel) is the vendor-neutral standard for traces, metrics, and logs. A **trace** is a tree of **spans** representing one request across services. Auto-instrumentation creates spans for incoming requests, outgoing HTTP calls, and database queries with no code changes in endpoints.

```text
pip install opentelemetry-sdk opentelemetry-exporter-otlp \
    opentelemetry-instrumentation-fastapi opentelemetry-instrumentation-httpx \
    opentelemetry-instrumentation-sqlalchemy
```

```python
from fastapi import FastAPI
from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.instrumentation.httpx import HTTPXClientInstrumentor
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor


def setup_tracing(app: FastAPI) -> None:
    provider = TracerProvider(resource=Resource.create({"service.name": "orders-api"}))
    provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))  # reads OTEL_EXPORTER_OTLP_* env vars
    trace.set_tracer_provider(provider)
    FastAPIInstrumentor.instrument_app(app, excluded_urls="health,metrics")
    HTTPXClientInstrumentor().instrument()


app = FastAPI()
setup_tracing(app)
tracer = trace.get_tracer(__name__)


@app.get("/checkout")
async def checkout():
    with tracer.start_as_current_span("calculate-totals") as span:
        span.set_attribute("cart.items", 3)
        return {"total": 42}
```

```mermaid
flowchart LR
    Api["FastAPI with OTel SDK"] --> Collector["OTel Collector or Azure Monitor exporter"]
    Collector --> Traces["Traces backend"]
    Collector --> Metrics["Metrics backend"]
    Collector --> Logs["Log store"]
    Traces --> Dash["Dashboards and alerts"]
    Metrics --> Dash
    Logs --> Dash
```

OTel propagates context with the W3C `traceparent` header, and the trace ID can be used as your correlation ID (many teams simply log `trace_id`). In Azure, `azure-monitor-opentelemetry` provides `configure_azure_monitor()` to send telemetry to Application Insights. Sample in high-volume systems (for example 10 percent of traces) and exclude health checks.

## Best practices

- Map domain exceptions to HTTP at one place; keep services free of HTTP types.
- Return a single, documented error shape for every status.
- Log traceback server-side, return a generic message plus a correlation ID to the client.
- Prefer pure ASGI middleware for hot paths; keep middleware fast and side-effect-light.
- Emit the three signals: logs for events, metrics for rates and latencies, traces for causality.
- Expose `/health` endpoints and exclude them from tracing and access logs.

## Common mistakes

- Catching `Exception` in endpoints and returning 200 with an error message.
- Leaking stack traces or SQL in 500 responses.
- Registering a handler for FastAPI's `HTTPException` only, missing Starlette-raised errors.
- Using `BaseHTTPMiddleware` with long-lived streaming or reliance on contextvars.
- Logging passwords, tokens, or full payloads.
- Forgetting to forward the correlation ID to downstream calls.

## Going deeper

### One file that wires errors, metrics, health, and redacted logging

The chapter showed the pieces separately. This runnable module combines a pure ASGI request-metrics middleware (Prometheus), liveness and readiness probes, a sanitized validation handler, and a logging filter that redacts secrets. `pip install fastapi prometheus-client`.

```python
# obs_app.py
import logging
import re
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Histogram, generate_latest
from pydantic import BaseModel, Field
from starlette.exceptions import HTTPException as StarletteHTTPException

REQUESTS = Counter("http_requests_total", "Requests", ["method", "route", "status"])
LATENCY = Histogram("http_request_seconds", "Latency", ["method", "route"],
                    buckets=(0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5))
SECRET = re.compile(r"(?i)(authorization|password|token)(\"?[:=]\s*\"?)([^\s\",]+)")


class Redact(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.msg = SECRET.sub(r"\1\2***", record.getMessage())
        record.args = ()
        return True


logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logging.getLogger().addFilter(Redact())
log = logging.getLogger("api")


class Metrics:
    """Pure ASGI middleware: no BaseHTTPMiddleware task or stream overhead."""
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        start, status = time.perf_counter(), 500

        async def wrapped(message):
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, wrapped)
        finally:
            route = scope.get("route")                       # set by the router after matching
            path = getattr(route, "path", "unmatched")        # template, not raw URL: bounded cardinality
            REQUESTS.labels(scope["method"], path, str(status)).inc()
            LATENCY.labels(scope["method"], path).observe(time.perf_counter() - start)


READY = {"db": False}


@asynccontextmanager
async def lifespan(app: FastAPI):
    READY["db"] = True            # pretend the pool warmed up
    yield
    READY["db"] = False


app = FastAPI(lifespan=lifespan)
app.add_middleware(Metrics)


@app.exception_handler(RequestValidationError)
async def validation(request: Request, exc: RequestValidationError):
    errors = [{"field": ".".join(map(str, e["loc"][1:])), "message": e["msg"]} for e in exc.errors()]
    return JSONResponse(status_code=422, content={"code": "validation_failed", "errors": errors})


@app.exception_handler(StarletteHTTPException)
async def http_error(request: Request, exc: StarletteHTTPException):
    return JSONResponse(status_code=exc.status_code, content={"code": f"http_{exc.status_code}", "message": exc.detail})


@app.exception_handler(Exception)
async def crash(request: Request, exc: Exception):
    ref = uuid.uuid4().hex[:12]
    log.exception("unhandled error ref=%s path=%s", ref, request.url.path)
    return JSONResponse(status_code=500, content={"code": "internal_error", "reference": ref})


@app.get("/health/live", include_in_schema=False)
async def live():
    return {"status": "alive"}


@app.get("/health/ready", include_in_schema=False)
async def ready(response: Response):
    if not all(READY.values()):
        response.status_code = 503
    return {"checks": READY}


@app.get("/metrics", include_in_schema=False)
async def metrics():
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


class Pay(BaseModel):
    amount: float = Field(gt=0)


@app.post("/pay")
async def pay(p: Pay):
    if p.amount > 1000:
        raise RuntimeError("gateway exploded token=abc123")
    return {"ok": True}
```

```bash
curl -s -X POST localhost:8000/pay -H "Content-Type: application/json" -d '{"amount":-5}'
# {"code":"validation_failed","errors":[{"field":"amount","message":"Input should be greater than 0"}]}

curl -s -X POST localhost:8000/pay -H "Content-Type: application/json" -d '{"amount":5000}'
# {"code":"internal_error","reference":"9be41c07a2d4"}     (log line shows token=***)

curl -s localhost:8000/metrics | grep http_requests_total
# http_requests_total{method="POST",route="/pay",status="422"} 1.0
# http_requests_total{method="POST",route="/pay",status="500"} 1.0
```

Labelling by route template (`/orders/{id}`) instead of the raw path is essential: raw paths create unbounded label cardinality and can take down a Prometheus server.

### Reference: error and observability APIs

| API | One-line usage |
|---|---|
| `HTTPException(status_code, detail, headers)` | Raise an HTTP error; `detail` can be any JSON-serializable value |
| `@app.exception_handler(ExcOrStatusCode)` | Register for a class or an integer status such as `404` |
| `RequestValidationError.errors()` / `.body` | Structured Pydantic errors and the raw body |
| `fastapi.exception_handlers.request_validation_exception_handler` | Call the default handler from your own to extend it |
| `app.add_middleware(cls, **kw)` | Add class-based ASGI middleware; last added is outermost |
| `scope["route"]`, `scope["path_params"]` | Matched route info available to pure ASGI middleware after routing |
| `request.state` | Per-request namespace shared by middleware and endpoints |
| `logging.config.dictConfig` | Declarative handler, formatter, and filter setup |
| `trace.get_current_span().get_span_context().trace_id` | Read the active trace id for log correlation |
| `span.record_exception(exc)`, `span.set_status(...)` | Attach failures to a trace |
| `configure_azure_monitor(connection_string=...)` | One-call Application Insights exporter |

### How it works internally

`Starlette.build_middleware_stack()` produces a list `[ServerErrorMiddleware, *user_middleware, ExceptionMiddleware]` and wraps them around `app.router`. Handlers for `Exception` (or `500`) are attached to the **outer** `ServerErrorMiddleware`, which means the response they produce does not pass through your own middleware (for example CORS), and the exception is re-raised afterwards so the server still logs it. All other handlers live in the **inner** `ExceptionMiddleware`, so their responses do travel back through your middleware. This is the reason CORS headers go missing on 500 responses and the standard fix is to catch the error in your own innermost layer or ensure CORS wraps everything.

`BaseHTTPMiddleware.__call__` runs the downstream app in a separate task and exposes its output through an anyio memory object stream, which is why `ContextVar` values set inside endpoints are not visible after `call_next` returns in the middleware, and why the response body is pumped through an extra hop. A pure ASGI wrapper just calls `self.app(scope, receive, send_wrapper)`, so there is no task and no buffer.

```mermaid
flowchart TD
    Req["Request"] --> SEM["ServerErrorMiddleware (handles Exception and 500)"]
    SEM --> UM["Your middleware stack"]
    UM --> EM["ExceptionMiddleware (HTTPException, validation, custom)"]
    EM --> Rt["Router and endpoint"]
    Rt -->|"raises HTTPException"| EM
    Rt -->|"raises Exception"| SEM
    EM --> UM
    UM --> SEM
    SEM --> Resp["Response"]
```

### Production recipes

- **Azure Monitor / Application Insights**: `from azure.monitor.opentelemetry import configure_azure_monitor; configure_azure_monitor()` before creating the app, with `APPLICATIONINSIGHTS_CONNECTION_STRING` set as an App Service setting. It instruments FastAPI, httpx, requests, and `logging`, so `log.exception` becomes an exception telemetry item linked to the request. Set `OTEL_TRACES_SAMPLER=parentbased_traceidratio` and `OTEL_TRACES_SAMPLER_ARG=0.1` to sample.
- **Kusto query** to find slow routes: `requests | where timestamp > ago(1h) | summarize p95=percentile(duration,95), n=count() by name | order by p95 desc`.
- **Health probes**: Azure App Service health check path `/health/ready`; Kubernetes or Container Apps liveness hits `/health/live` (process up) and readiness hits `/health/ready` (dependencies reachable). Never make liveness depend on the database, or a database outage restarts every replica.
- **Redis for error budgets**: increment a per-route 5xx counter in Redis with a TTL to drive circuit breakers or alerts when Prometheus is not available.
- **Alerting**: alert on symptom SLOs (error rate above 1 percent for 5 minutes, p95 above 800 ms), not on CPU alone.
- **PII**: configure the redaction filter for log records and use `exc.errors()` without the `input` field before logging validation failures.

### Common errors and fixes

| Symptom | Cause | Fix |
|---|---|---|
| `TypeError: Object of type bytes is not JSON serializable` inside the 422 handler | Returned `exc.errors()` that contains bytes input | Build your own list of `loc`/`msg`/`type` as shown |
| Custom `HTTPException` handler never fires for 404 on unknown paths | Registered FastAPI's `HTTPException` only | Register `starlette.exceptions.HTTPException` |
| `RuntimeError: No response returned.` from `BaseHTTPMiddleware` | Client disconnected while the middleware waited | Use pure ASGI middleware, or ignore on disconnect |
| `ValueError: ... Unexpected ASGI message 'http.response.start' sent, after response already completed` | Middleware or handler sent a second start message | Send exactly one response; inspect `send_wrapper` logic |
| Duplicate log lines | Both root handler and `uvicorn` handlers emit | Clear `uvicorn.access` handlers or set `propagate=False` |
| Prometheus memory growth | Labels contain raw paths or user ids | Label by route template and bounded enums |
| CORS error masking a real 500 in the browser | Error response lacks CORS headers (see internals) | Fix the exception, and make sure CORS is outermost |

### Senior interview angles

- **Where do you convert errors?** Domain exceptions in services, mapped once at the edge; infrastructure exceptions (timeouts, deadlocks) translated to 503 with `Retry-After` so clients can back off.
- **Logs, metrics, traces**: explain what question each answers (what happened, how often or how slow, where did the time go) and how a shared `trace_id` links them.
- **RED and USE**: Rate, Errors, Duration for request-driven services; Utilization, Saturation, Errors for resources such as pools and queues. Pool saturation (waiting for a connection) is a leading indicator.
- **Why not `try/except` in every endpoint?** It duplicates mapping, hides failures behind 200s, and bypasses central logging.
- **Cardinality and cost**: sampling strategy, excluding health checks, and why high-cardinality labels belong in traces and logs rather than metrics.

## Key points
- Exception handlers translate exceptions to responses; register one for the Starlette `HTTPException` base class and for `RequestValidationError`.
- Raise domain exceptions in services and map them to HTTP status codes at the edge.
- Problem Details (RFC 9457, `application/problem+json`) gives clients a standard error contract.
- Middleware wraps requests; the last added runs outermost.
- Pure ASGI middleware avoids the limits of `BaseHTTPMiddleware`.
- A `ContextVar` carries the correlation ID into every log line without argument passing.
- Structured JSON logs to stdout are easiest to collect and query.
- OpenTelemetry auto-instrumentation yields traces across HTTP, database, and downstream calls via `traceparent`.

## Quiz
Q: Why register an exception handler for Starlette's `HTTPException` rather than only FastAPI's?
- [ ] FastAPI's class is deprecated
- [x] FastAPI's HTTPException subclasses Starlette's, and Starlette itself raises the parent for things like unknown routes
- [ ] Starlette handlers run faster
Why: Handling the parent class catches errors from both frameworks and keeps the format consistent.

Q: In what order does middleware execute when several are added with `add_middleware`?
- [ ] First added runs outermost
- [x] Last added runs outermost, wrapping earlier ones
- [ ] Random order
Why: Each added middleware wraps the existing stack, making the most recent the outer layer.

Q: What is the purpose of a correlation ID?
- [ ] Encrypting the request
- [ ] Caching responses
- [x] Tying together all log lines and downstream calls for one request
Why: A shared identifier lets you follow one request across logs and services.

Q: Which media type does RFC 9457 define for error bodies?
- [ ] application/error+json
- [x] application/problem+json
- [ ] text/problem
Why: Problem Details responses use application/problem+json.

Q: Why do CORS headers sometimes go missing on a 500 response from FastAPI?
- [ ] CORS middleware ignores POST requests
- [x] The handler for unhandled Exception lives in the outermost ServerErrorMiddleware, so its response bypasses your middleware
- [ ] Browsers strip headers from error responses
Why: Responses built by the 500 handler are produced outside the user middleware stack, so they never gain CORS headers.

Q: Why should Prometheus labels use the route template such as `/orders/{id}` instead of the raw path?
- [ ] Templates are shorter to store
- [x] Raw paths create unbounded label cardinality that exhausts the metrics server
- [ ] Prometheus rejects paths with digits
Why: Each distinct label value creates a new time series, so labels must come from a small, bounded set.
