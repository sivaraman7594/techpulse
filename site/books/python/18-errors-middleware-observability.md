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
