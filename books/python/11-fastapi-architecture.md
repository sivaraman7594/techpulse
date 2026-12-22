<!-- part: FastAPI -->
# FastAPI Architecture and Your First App
> FastAPI is a thin, typed layer over Starlette and Pydantic that runs on any ASGI server, and understanding those layers explains almost everything it does.

## The stack at a glance

FastAPI is not a web server and not a monolithic framework. It is a composition of four well-defined pieces, each with one job:

- **Uvicorn** (or Hypercorn, Granian) is the ASGI server. It owns sockets, parses HTTP, and speaks the ASGI protocol to your application.
- **Starlette** is the ASGI toolkit. It provides routing, requests and responses, middleware, WebSockets, background tasks, and the test client. `FastAPI` is literally a subclass of `Starlette`.
- **Pydantic** (v2, with its Rust core `pydantic-core`) validates and serializes data using Python type hints.
- **FastAPI itself** glues them together: it inspects your function signatures, builds a dependency graph, generates validation code paths, and produces an OpenAPI schema.

```mermaid
flowchart TD
    Client["HTTP client"] --> Server["Uvicorn (ASGI server)"]
    Server --> MW["Middleware stack"]
    MW --> Router["Starlette router"]
    Router --> Dep["FastAPI dependency solver"]
    Dep --> Val["Pydantic validation"]
    Val --> Endpoint["Your endpoint function"]
    Endpoint --> Ser["Pydantic serialization"]
    Ser --> Server
```

## ASGI in one page

**How it flows — one ASGI call**

```mermaid
flowchart LR
  A["Client sends HTTP request"]:::input --> B["Uvicorn<br/>parses bytes into events"]:::step
  B --> C["await app(scope, receive, send)<br/>scope = method, path, headers"]:::logic
  C --> D["receive()<br/>request body events"]:::data
  C --> E["Starlette routing<br/>and FastAPI handler"]:::logic
  D --> E
  E --> F["send(response.start)<br/>then send(response.body)"]:::step
  F --> G["Uvicorn writes the HTTP response"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
The server turns network bytes into a `scope` dict plus `receive` and `send` channels and awaits your app with them. Everything FastAPI does sits inside that single async callable.


ASGI (Asynchronous Server Gateway Interface) is the successor to WSGI. A WSGI app is a synchronous callable that returns a response. An ASGI app is an async callable taking three arguments:

```python
async def app(scope, receive, send):
    ...
```

- `scope` is a dict describing the connection: type (`http`, `websocket`, `lifespan`), path, headers, query string, client address.
- `receive` is an awaitable that yields incoming events, such as `http.request` carrying body chunks.
- `send` is an awaitable you call to emit events such as `http.response.start` and `http.response.body`.

Because it is event based, ASGI naturally supports long-lived connections (WebSockets, server-sent events) and concurrency on a single event loop. Here is a complete, framework-free ASGI application so you can see what FastAPI is hiding:

```python
# raw_asgi.py  -- run with: uvicorn raw_asgi:app
async def app(scope, receive, send):
    if scope["type"] != "http":
        return
    await send({
        "type": "http.response.start",
        "status": 200,
        "headers": [(b"content-type", b"text/plain")],
    })
    await send({"type": "http.response.body", "body": b"hello from raw ASGI"})
```

Every FastAPI application is, at the bottom, this same shape: `FastAPI.__call__(scope, receive, send)` is inherited from Starlette, which wraps your middleware and router.

## Request lifecycle end to end

Follow one request, `POST /items/`, through the stack.

```mermaid
sequenceDiagram
    participant C as Client
    participant U as Uvicorn
    participant M as Middleware
    participant R as Router
    participant D as Dependency solver
    participant P as Pydantic
    participant E as Endpoint
    C->>U: HTTP request bytes
    U->>M: scope, receive, send
    M->>R: pass request on
    R->>D: matched route found
    D->>P: validate path, query, headers, body
    P-->>D: typed values or errors
    D->>E: call with resolved arguments
    E-->>D: return value
    D->>P: serialize via response_model
    P-->>M: JSON bytes
    M-->>U: response events
    U-->>C: HTTP response
```

In prose:

1. Uvicorn accepts the TCP connection, parses the HTTP request with `httptools` (or `h11`), and builds the ASGI `scope`.
2. The middleware stack wraps the app like an onion. Built-in `ServerErrorMiddleware` and `ExceptionMiddleware` sit at the outer and inner edges, with your own middleware in between.
3. The router matches the path and method against compiled regular expressions and picks a route.
4. FastAPI's request handler reads the body (if the signature needs one), then runs `solve_dependencies`. This resolves every parameter: path, query, header, cookie, body, and `Depends(...)` sub-dependencies.
5. Pydantic validates each piece. If anything fails, a `RequestValidationError` is raised and turned into a `422` response listing every failing field.
6. Your function is called. If it is `async def`, it is awaited on the event loop. If it is plain `def`, it runs in a worker thread via `anyio` so it cannot block the loop.
7. The return value is validated and filtered through the `response_model`, serialized to JSON, and wrapped in a `JSONResponse`.
8. Response events flow back through the middleware to Uvicorn, which writes them to the socket.

The key design idea: **FastAPI does its work at import time as much as possible.** When you decorate a function, FastAPI inspects its signature once, builds the dependency tree, and creates Pydantic fields. At request time it just executes that precomputed plan.

## Your first app

**How it flows — from main.py to a running server**

```mermaid
flowchart LR
  A["uvicorn main:app --reload"]:::input --> B["Import main.py<br/>find the variable app"]:::step
  B --> C["app = FastAPI()<br/>create the ASGI app"]:::logic
  C --> D["Decorators run<br/>@app.get registers routes"]:::step
  D --> E["Route table<br/>path, method, endpoint, types"]:::data
  E --> F["Server listens on port 8000<br/>serves /docs and /openapi.json"]:::output
  F --> G["Edit a file"]:::input
  G -->|reload watcher restarts| B
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Routes are registered at import time by the decorators, before the first request ever arrives. With `--reload` a file change restarts the process and repeats the import.


Install the packages (the `standard` extra pulls in Uvicorn, httpx, and the CLI):

```text
pip install "fastapi[standard]"
```

Create `main.py`:

```python
from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(
    title="Inventory API",
    version="1.0.0",
    description="A tiny inventory service used to learn FastAPI.",
)


class ItemIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    price: float = Field(gt=0)
    tags: list[str] = []


class ItemOut(ItemIn):
    id: int


_db: dict[int, ItemOut] = {}


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/items/", response_model=ItemOut, status_code=201, tags=["items"])
async def create_item(item: ItemIn) -> ItemOut:
    new_id = len(_db) + 1
    stored = ItemOut(id=new_id, **item.model_dump())
    _db[new_id] = stored
    return stored


@app.get("/items/{item_id}", response_model=ItemOut, tags=["items"])
async def read_item(item_id: int) -> ItemOut:
    from fastapi import HTTPException

    if item_id not in _db:
        raise HTTPException(status_code=404, detail="Item not found")
    return _db[item_id]
```

Run it in development mode with auto-reload:

```text
fastapi dev main.py
```

Or, the classic way: `uvicorn main:app --reload`. In production use `fastapi run main.py` or a process manager (covered in chapters 21 and 22).

What you get for free:

- `POST /items/` with `{"name": "", "price": -1}` returns `422` with a structured error naming `name` and `price`.
- `GET /items/abc` returns `422` because `item_id` must be an `int`.
- The response never leaks extra fields, since `response_model` filters it.

## OpenAPI and the interactive docs

FastAPI builds an OpenAPI 3.1 document from your routes and models. It is served at `/openapi.json`, and two UIs consume it:

- `/docs` is Swagger UI, where you can try every endpoint in the browser.
- `/redoc` is ReDoc, a read-only reference rendering.

```mermaid
flowchart LR
    Code["Type hints and decorators"] --> Gen["get_openapi()"]
    Gen --> Json["/openapi.json"]
    Json --> Swagger["/docs Swagger UI"]
    Json --> Redoc["/redoc ReDoc"]
    Json --> Clients["Generated clients and contract tests"]
```

The schema is generated lazily on first request to `/openapi.json` and then cached on `app.openapi_schema`. Because the schema is machine readable, you can generate typed clients (TypeScript, C#, Python) with tools such as `openapi-generator`, and use it for contract testing (chapter 19).

You can customize the documentation through constructor arguments and decorator parameters:

```python
app = FastAPI(
    title="Inventory API",
    docs_url="/docs",          # set to None to disable in production
    redoc_url=None,
    openapi_url="/openapi.json",
    openapi_tags=[{"name": "items", "description": "Item management"}],
)


@app.get("/legacy", deprecated=True, summary="Old endpoint", include_in_schema=True)
async def legacy() -> dict[str, str]:
    """Docstrings become the long description in the docs (Markdown allowed)."""
    return {"note": "use /items instead"}
```

## Why type hints drive everything

**How it flows — one signature, many jobs**

```mermaid
flowchart LR
  A["async def get_item(item_id: int, q: str | None = None)"]:::input --> B["FastAPI inspects the signature<br/>once at startup"]:::logic
  B --> C["Parsing<br/>path string to int"]:::step
  B --> D["Validation<br/>422 if not an int"]:::warn
  B --> E["Documentation<br/>OpenAPI parameters"]:::output
  B --> F["Editor help<br/>autocomplete and type checks"]:::output
  C --> G["Handler receives clean typed values"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
You write the types once and FastAPI reuses them for parsing, validation, docs and tooling. Fixing the hint fixes all four at the same time.


FastAPI reads the annotations of your function parameters to decide where each value comes from:

- A parameter whose name appears in the path template is a **path parameter**.
- A scalar type (`int`, `str`, `bool`) not in the path is a **query parameter**.
- A Pydantic model (or `Body(...)`) is read from the **JSON body**.
- Anything wrapped in `Depends`, `Header`, `Cookie`, `Query`, `Path`, `Form`, or `File` is read as declared.

The return annotation (`-> ItemOut`) doubles as a response model in modern FastAPI, so you often do not need the `response_model=` argument at all. Use the explicit argument when the returned object differs from the public shape, for instance a database row that includes a password hash.

## Best practices

- Create the `FastAPI()` instance once, in a module such as `main.py` or `app/main.py`, and keep it free of business logic.
- Always set `title`, `version`, and tags. They become the contract your consumers read.
- Disable `/docs` and `/redoc` for internal-only or locked-down production services, or protect them with authentication.
- Prefer `fastapi dev` locally and a real process model in production. `--reload` is a development feature only.
- Use explicit `status_code` values (`201` for creation, `204` for deletion).
- Pin versions: FastAPI, Starlette, and Pydantic evolve together, and a lockfile prevents surprise upgrades.

## Common mistakes

- **Treating FastAPI as the server.** It does not listen on a port; Uvicorn does. Misconfiguring the server (workers, timeouts, proxy headers) is a server problem, not a framework problem.
- **Mixing Pydantic v1 syntax into v2 code.** `class Config`, `.dict()`, `@validator`, and `orm_mode` are the old API. Use `model_config`, `.model_dump()`, `@field_validator`, and `from_attributes`.
- **Returning the same model for input and output.** This leaks internal fields and makes evolution painful. Split into `In` and `Out` models.
- **Running blocking code in `async def`.** It freezes the event loop for every client. Chapter 15 covers this in depth.
- **Forgetting that `/openapi.json` is public.** The schema reveals every route; secure it if the surface is sensitive.

## Going deeper

### A fuller application: lifespan, app state, and a request-id middleware

The first app used a module-level dict. Real services own resources (HTTP clients, connection pools) whose lifetime matches the process. Starlette's `lifespan` context manager is the supported place to create and close them; the older `@app.on_event("startup")` hooks are deprecated.

```python
# app/main.py
import logging
import time
import uuid
from contextlib import asynccontextmanager
from typing import Annotated

import httpx
from fastapi import Depends, FastAPI, HTTPException, Request
from pydantic import BaseModel, Field

log = logging.getLogger("inventory")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # startup: runs once per worker process, before the first request
    app.state.http = httpx.AsyncClient(timeout=httpx.Timeout(5.0, connect=2.0))
    app.state.items = {}
    log.info("startup complete")
    yield
    # shutdown: runs after the server stops accepting connections
    await app.state.http.aclose()
    log.info("shutdown complete")


app = FastAPI(title="Inventory API", version="1.1.0", lifespan=lifespan)


@app.middleware("http")
async def request_id_and_timing(request: Request, call_next):
    rid = request.headers.get("x-request-id") or uuid.uuid4().hex
    started = time.perf_counter()
    response = await call_next(request)
    response.headers["X-Request-ID"] = rid
    response.headers["X-Process-Time-Ms"] = f"{(time.perf_counter() - started) * 1000:.1f}"
    return response


def get_items(request: Request) -> dict[int, dict]:
    return request.app.state.items


Items = Annotated[dict[int, dict], Depends(get_items)]


class ItemIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    price: float = Field(gt=0)


@app.post("/items/", status_code=201)
async def create_item(item: ItemIn, items: Items) -> dict:
    new_id = len(items) + 1
    items[new_id] = {"id": new_id, **item.model_dump()}
    return items[new_id]


@app.get("/items/{item_id}")
async def read_item(item_id: int, items: Items) -> dict:
    if item_id not in items:
        raise HTTPException(status_code=404, detail="Item not found")
    return items[item_id]
```

Exercise it with curl (`-i` shows the headers added by the middleware):

```bash
curl -i -X POST http://127.0.0.1:8000/items/ \
  -H "Content-Type: application/json" -d '{"name":"Keyboard","price":49.9}'
# HTTP/1.1 201 Created
# x-request-id: 3f1c9a...   x-process-time-ms: 0.8
# {"id":1,"name":"Keyboard","price":49.9}

curl -s -X POST http://127.0.0.1:8000/items/ \
  -H "Content-Type: application/json" -d '{"name":"","price":-1}'
```

```json
{
  "detail": [
    {"type": "string_too_short", "loc": ["body", "name"], "msg": "String should have at least 1 character", "input": "", "ctx": {"min_length": 1}},
    {"type": "greater_than", "loc": ["body", "price"], "msg": "Input should be greater than 0", "input": -1, "ctx": {"gt": 0.0}}
  ]
}
```

The same call from Python with `httpx` against the in-process app (no server needed) is a one-liner in tests: `httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")`. Note that `@app.middleware("http")` is built on `BaseHTTPMiddleware`; for high-throughput services prefer a pure ASGI middleware class, because `BaseHTTPMiddleware` adds a task and a memory stream per request.

### Reference: the objects you touch most

| API | Origin | One-line usage |
|---|---|---|
| `FastAPI(lifespan=...)` | FastAPI | Async context manager for startup/shutdown resources |
| `app.state` | Starlette | Namespace for process-wide objects (clients, pools, caches) |
| `request.app` / `request.state` | Starlette | Reach the app from a dependency; per-request scratch space |
| `app.include_router()` | FastAPI | Mount an `APIRouter` with prefix, tags, dependencies |
| `app.add_middleware(cls, **opts)` | Starlette | Register a class-based ASGI middleware (outermost is added last) |
| `app.mount(path, asgi_app)` | Starlette | Delegate a path prefix to another ASGI app |
| `app.openapi()` | FastAPI | Build (and cache) the schema dict; override to post-process |
| `app.dependency_overrides` | FastAPI | Dict of dependency to replacement, used in tests |
| `app.exception_handler(Exc)` | Starlette | Map an exception class to a response |
| `fastapi.testclient.TestClient` | Starlette | Synchronous client that drives the ASGI app in-process |

### How it works internally

`FastAPI.__init__` creates an `APIRouter` (`app.router`) and a lazily built middleware stack. The first time a request arrives, `build_middleware_stack()` wraps the router in `ExceptionMiddleware`, then your middleware (in reverse registration order), then `ServerErrorMiddleware`. This is why `app.add_middleware` after the first request raises `RuntimeError: Cannot add middleware after an application has started`.

Each decorator call (`@app.get`) creates an `APIRoute`. In its constructor FastAPI calls `get_dependant(path=..., call=endpoint)`, which walks the signature with `inspect`, creates a `ModelField` (a thin wrapper around a Pydantic `TypeAdapter`) per parameter, and records sub-dependencies. `APIRoute.get_route_handler()` returns the closure produced by `fastapi.routing.get_request_handler`. That closure is the real per-request code: read and parse the body, call `solve_dependencies`, run the endpoint (`run_endpoint_function` chooses `await` or `run_in_threadpool`), then `serialize_response` through the response field. Starlette's routing itself uses `compile_path`, which turns `/items/{item_id}` into a regex and a set of convertors (`int`, `str`, `path`, `uuid`), and `Route.matches` returns `Match.FULL`, `Match.PARTIAL` (path fits, method does not, giving a 405), or `Match.NONE` (404).

### Production recipes

- **Azure App Service (Linux)**: set the startup command to `gunicorn -k uvicorn.workers.UvicornWorker -w 4 -b 0.0.0.0:8000 app.main:app`, set `WEBSITES_PORT=8000`, and add a health probe on `/health`. Behind Azure Front Door or Application Gateway pass `--proxy-headers --forwarded-allow-ips="*"` (or specific proxy IPs) so `request.url.scheme` and `request.client.host` are correct.
- **Containers**: `fastapi run` (or `uvicorn`) as PID 1 in a slim image, one worker per container, scale with replicas; set `--timeout-graceful-shutdown 25` so the lifespan shutdown finishes before Kubernetes or Azure Container Apps sends SIGKILL.
- **Hide docs in production**: `FastAPI(docs_url=None, redoc_url=None, openapi_url=None)` driven by a setting, or keep them and gate them behind auth.
- **Structured logging**: log `request_id` from the middleware as JSON so Application Insights or Log Analytics can correlate a request across services.

### Common errors and fixes

| Error text | Cause | Fix |
|---|---|---|
| `RuntimeError: Cannot add middleware after an application has started` | `add_middleware` called after the first request | Register all middleware at import time |
| `ModuleNotFoundError` / `Error loading ASGI app. Could not import module "main"` | Wrong module path or working directory | Run from the project root with `app.main:app` and keep `__init__.py` packages importable |
| `AttributeError: 'State' object has no attribute 'http'` | Lifespan did not run (for example `TestClient(app)` used without a `with` block) | Use `with TestClient(app) as client:` so startup executes |
| `INFO: ... "POST /items HTTP/1.1" 307` | Trailing slash redirect | Call the exact declared path or set `redirect_slashes=False` on the router |
| `422 {"type":"missing","loc":["body"]}` | Missing `Content-Type: application/json` or empty body | Send the header; with curl use `-H` and `-d` together |

### Senior interview angles

- **"Is FastAPI faster than Flask?"** Mostly because of async I/O concurrency and the Rust validation core, not because Python executes faster. A CPU-bound endpoint gains nothing.
- **"What does `async def` buy me?"** Concurrency while awaiting I/O on one thread; it does not add parallelism. Parallelism comes from multiple worker processes.
- **"Where would you keep a database pool?"** Created in `lifespan`, stored on `app.state`, exposed through a dependency; never a module global created at import time, because forked workers would share sockets.
- **"What is the difference between `BaseHTTPMiddleware` and a pure ASGI middleware?"** The former is simple but buffers via streams and breaks `contextvars` propagation in some cases and background tasks ordering; the latter wraps `scope/receive/send` directly and is the performant, streaming-safe option.

```mermaid
flowchart TD
    Start["Process start"] --> Import["Import module: build routes and dependants"]
    Import --> Life["lifespan startup: create pools and clients"]
    Life --> Serve["Serve requests"]
    Serve --> Stop["SIGTERM: stop accepting connections"]
    Stop --> Down["lifespan shutdown: close pools"]
    Down --> Exit["Process exit"]
```

## Key points
- FastAPI subclasses Starlette and uses Pydantic for validation; Uvicorn is the separate ASGI server that actually serves requests.
- ASGI apps are async callables with `scope`, `receive`, and `send`, which enables WebSockets and high concurrency.
- A request passes through middleware, routing, dependency resolution, Pydantic validation, your endpoint, and response serialization.
- FastAPI inspects signatures at import time and executes a precomputed plan per request.
- `def` endpoints run in a threadpool; `async def` endpoints run directly on the event loop.
- OpenAPI is generated from type hints and served at `/openapi.json`, `/docs`, and `/redoc`.
- Validation failures automatically produce structured `422` responses.
- Separate input and output models, and use `fastapi dev` for local work only.

## Quiz
Q: Which component is responsible for accepting TCP connections and speaking the ASGI protocol to the app?
- [ ] Pydantic
- [ ] Starlette's router
- [x] Uvicorn
Why: Uvicorn is the ASGI server; FastAPI and Starlette are the application side of the protocol.

Q: What happens when a request body fails Pydantic validation in a FastAPI endpoint?
- [x] FastAPI returns a 422 response describing each invalid field without calling the endpoint
- [ ] The endpoint runs with default values
- [ ] The server returns a 500 error
Why: Validation occurs before your function is invoked, and errors are converted to a structured 422.

Q: How does FastAPI treat a plain `def` endpoint?
- [ ] It raises an error because endpoints must be async
- [x] It runs it in a worker thread so the event loop is not blocked
- [ ] It runs it in a separate process
Why: FastAPI offloads synchronous endpoints to a threadpool via anyio.

Q: Where is the OpenAPI schema served by default?
- [ ] /schema.yaml
- [ ] /swagger
- [x] /openapi.json
Why: FastAPI exposes the generated schema at /openapi.json, and the /docs and /redoc UIs read from it.

Q: Where should a shared `httpx.AsyncClient` or database pool be created and closed in modern FastAPI?
- [ ] At module import time as a global
- [x] In a lifespan async context manager, stored on app.state
- [ ] Inside every endpoint function
Why: Lifespan runs once per worker process around the serving period, giving a clean place for startup and shutdown of resources.

Q: When does a `Route.matches` result lead to a 405 response instead of a 404?
- [ ] When the path has a trailing slash
- [x] When the path pattern matches but the HTTP method does not (a partial match)
- [ ] When the body fails validation
Why: Starlette distinguishes Match.PARTIAL (path fits, method differs) from Match.NONE, producing 405 versus 404.
