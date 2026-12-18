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
