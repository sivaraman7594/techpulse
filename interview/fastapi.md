# FastAPI interview questions

### How does FastAPI routing work, and how do you organise routes in a larger app?
<!-- level: basic; kind: concept; ref: https://fastapi.tiangolo.com/tutorial/bigger-applications/ -->
Routes are registered by decorating functions with `@app.get`, `@app.post` and so on. Each decorator binds an HTTP method and path to a function, and FastAPI builds validation and documentation from the function signature. For anything beyond a small service, split code into modules with `APIRouter`, then attach each router to the app with a prefix, tags and shared dependencies.

```python
from fastapi import APIRouter, FastAPI

router = APIRouter(prefix="/orders", tags=["orders"])

@router.get("/{order_id}")
async def get_order(order_id: int): ...

app = FastAPI()
app.include_router(router)
```

Routes are matched in declaration order, so a fixed path such as `/users/me` must be declared before `/users/{user_id}`.

- Pitfall: declaring a parameterised route first silently swallows more specific paths.
- Interview tip: mention that router-level `dependencies=[...]` is a clean way to enforce auth on a whole module.

### How do path, query and body parameters differ, and how does FastAPI tell them apart?
<!-- level: basic; kind: concept; ref: https://fastapi.tiangolo.com/tutorial/query-params/ -->
FastAPI infers the source from the signature. A name that appears in the path template is a path parameter. A scalar with a default (or `None`) that is not in the path is a query parameter. A parameter typed as a Pydantic model is read from the JSON body. You can override the inference explicitly with `Path`, `Query`, `Body`, `Header` and `Cookie`.

```python
@app.put("/items/{item_id}")
async def update(item_id: int, dry_run: bool = False, item: Item = ...):
    ...
```

Here `item_id` comes from the URL, `dry_run` from `?dry_run=true`, and `item` from the body. Types are coerced and validated, so a non-integer `item_id` produces a 422 before your code runs. Use `Query(min_length=3, max_length=50)` or `Annotated[...]` to add constraints and documentation metadata.

- Pitfall: a list parameter needs `Query()` explicitly, otherwise it is expected in the body.
- Interview tip: GET bodies are technically allowed but poorly supported; prefer query parameters.

### What changed with Pydantic v2 models in FastAPI, and how do you use them for request and response shapes?
<!-- level: intermediate; kind: concept; ref: https://fastapi.tiangolo.com/tutorial/body/ -->
Modern FastAPI uses Pydantic v2, whose core is written in Rust and is much faster at validation and serialisation. API changes matter in interviews: `model_validate` and `model_dump` replace `parse_obj` and `dict`, validators use `@field_validator` and `@model_validator`, and `ConfigDict` replaces the inner `Config` class. To read from ORM objects set `from_attributes=True`.

Use separate models for input and output so internal fields never leak.

```python
class UserIn(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: EmailStr

@app.post("/users", response_model=UserOut, status_code=201)
async def create(user: UserIn): ...
```

`response_model` filters and validates what you return.

- Pitfall: reusing one model for both directions can expose password hashes.
- Interview tip: `model_dump(exclude_unset=True)` is the standard way to implement PATCH.

### How does dependency injection work in FastAPI, and why is it useful?
<!-- level: intermediate; kind: concept; ref: https://fastapi.tiangolo.com/tutorial/dependencies/ -->
Any parameter declared with `Depends(callable)` is resolved per request before the endpoint runs. Dependencies can themselves have dependencies, forming a graph that FastAPI caches within a single request. They are typically used for database sessions, the current user, pagination parameters and permission checks.

A `yield` dependency gives setup and teardown semantics:

```python
async def get_session():
    async with SessionLocal() as session:
        yield session

@app.get("/me")
async def me(db: Annotated[AsyncSession, Depends(get_session)]): ...
```

The main benefit is testability: `app.dependency_overrides[get_session] = fake` swaps real resources for test doubles without patching imports. It also keeps endpoints thin and makes cross-cutting concerns declarative.

- Pitfall: a dependency that returns a shared mutable global defeats per-request isolation.
- Interview tip: say that dependencies appear in the OpenAPI schema, so security schemes are documented automatically.

### When should an endpoint be `async def` versus plain `def`?
<!-- level: intermediate; kind: concept; ref: https://fastapi.tiangolo.com/async/ -->
`async def` endpoints run directly on the event loop, so they must only await non-blocking operations. Plain `def` endpoints are executed in a thread pool, so blocking calls do not stall other requests. The rule: use `async def` when every I/O call in the body has an async library (httpx, asyncpg, async SQLAlchemy); otherwise use `def`.

```python
@app.get("/report")
def report():            # runs in a worker thread
    return legacy_client.fetch()   # blocking is fine here
```

Mixing is the danger: calling `requests.get` or `time.sleep` inside `async def` freezes the whole worker. CPU-bound work helps neither style, because of the GIL, so offload it to a process pool or a task queue. The default thread pool is about 40 threads, which caps sync concurrency.

- Pitfall: `async def` is not automatically faster; with blocking code it is much slower.
- Interview tip: `run_in_threadpool` or `anyio.to_thread.run_sync` lets you call blocking code from async routes.

### How do you manage startup and shutdown with lifespan?
<!-- level: intermediate; kind: concept; ref: https://fastapi.tiangolo.com/advanced/events/ -->
The `lifespan` context manager is the recommended way to run code once per process at startup and shutdown. It replaces the deprecated `on_event` handlers. Everything before `yield` runs before the app accepts requests, and everything after runs during graceful shutdown. Typical uses are creating connection pools, HTTP clients, loading ML models and flushing buffers.

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.http = httpx.AsyncClient()
    yield
    await app.state.http.aclose()

app = FastAPI(lifespan=lifespan)
```

Each worker process runs its own lifespan, so with four Gunicorn workers you get four pools and four model copies. Lifespan is not triggered by `TestClient` unless it is used as a context manager.

- Pitfall: opening a client per request instead of once in lifespan wastes sockets and TLS handshakes.
- Interview tip: relate pool sizes to worker count when discussing database limits.

### What is middleware in FastAPI and how does it differ from a dependency?
<!-- level: intermediate; kind: concept; ref: https://fastapi.tiangolo.com/tutorial/middleware/ -->
Middleware wraps every request and response at the ASGI layer, before routing and after the response is produced. It suits cross-cutting behaviour that does not depend on the endpoint: request IDs, timing, CORS, GZip, security headers, trusted hosts. A dependency, by contrast, is resolved after routing, can read parsed parameters, appears in OpenAPI and can be applied selectively.

```python
@app.middleware("http")
async def timing(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    response.headers["X-Process-Time"] = f"{time.perf_counter()-start:.4f}"
    return response
```

Middleware added last runs outermost. Decorator-style `@app.middleware("http")` has quirks with streaming bodies and background tasks, so high-throughput code often uses pure ASGI middleware instead.

- Pitfall: reading `request.body()` in middleware can consume the stream for the endpoint.
- Interview tip: choose a dependency when you need per-route control or want the check documented.

### How would you implement OAuth2 password flow with JWT in FastAPI?
<!-- level: intermediate; kind: concept; ref: https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/ -->
Expose a `/token` endpoint that accepts `OAuth2PasswordRequestForm`, verifies the password hash, and returns a signed JWT. Protect other routes with `OAuth2PasswordBearer(tokenUrl="token")` as a dependency, which extracts the bearer token and wires the Authorize button into Swagger UI. A `get_current_user` dependency then decodes and validates the token, loads the user and raises 401 on failure.

```python
oauth2 = OAuth2PasswordBearer(tokenUrl="token")

async def get_current_user(token: Annotated[str, Depends(oauth2)]):
    try:
        claims = jwt.decode(token, KEY, algorithms=["HS256"])
    except InvalidTokenError:
        raise HTTPException(401, "Invalid token", headers={"WWW-Authenticate": "Bearer"})
```

Hash passwords with a slow algorithm such as Argon2 or bcrypt, set short expiry, and validate `exp`, `iss` and `aud`.

- Pitfall: accepting the algorithm from the token header enables downgrade attacks; always pin it.
- Interview tip: note that the password flow is legacy for third-party clients; prefer an identity provider with authorization code and PKCE.

### What are background tasks, and when are they not enough?
<!-- level: basic; kind: concept; ref: https://fastapi.tiangolo.com/tutorial/background-tasks/ -->
`BackgroundTasks` lets an endpoint schedule a function to run after the response has been sent. It is ideal for light, fast work such as sending an email or writing an audit record, because the client does not wait.

```python
@app.post("/signup", status_code=202)
async def signup(data: SignUp, tasks: BackgroundTasks):
    tasks.add_task(send_welcome, data.email)
    return {"status": "queued"}
```

Tasks run in the same process. They are lost if the process dies, they have no retries, no scheduling, no visibility and they compete for CPU and the event loop with live requests. For durable or heavy jobs (report generation, video processing, anything that must survive a deploy) use a queue and worker such as Celery, RQ, Arq or a cloud queue, and return a job id the client can poll.

- Pitfall: a sync task function runs in the thread pool but an async one runs on the loop, so a blocking async task stalls the server.
- Interview tip: state the trade-off clearly: convenience versus delivery guarantees.

### How do you test a FastAPI application?
<!-- level: basic; kind: concept; ref: https://fastapi.tiangolo.com/tutorial/testing/ -->
Use `TestClient` (built on httpx) for synchronous tests, calling the app in process without a network. Combine it with `dependency_overrides` to replace the database, clock and external services with fakes. For async code paths, such as testing with an async database driver, use `httpx.AsyncClient` with `ASGITransport` under `pytest-asyncio` or anyio.

```python
def test_read_item():
    app.dependency_overrides[get_session] = lambda: fake_session
    with TestClient(app) as client:
        r = client.get("/items/1")
    assert r.status_code == 200
    app.dependency_overrides.clear()
```

Using `TestClient` as a context manager runs lifespan. Layer tests: unit tests of pure functions, API tests with overridden dependencies, and a few integration tests against a real database in a container with transactions rolled back per test.

- Pitfall: forgetting to clear overrides leaks state between tests.
- Interview tip: mention testing the OpenAPI contract and error paths, not just the happy path.

### How do you integrate SQLAlchemy or SQLModel with FastAPI?
<!-- level: intermediate; kind: concept; ref: https://fastapi.tiangolo.com/tutorial/sql-databases/ -->
Create one engine per process, a session factory, and a `yield` dependency that provides a session per request and closes it afterwards. SQLModel combines SQLAlchemy and Pydantic so a single class can act as table and schema, which reduces boilerplate on small projects. On larger ones many teams keep SQLAlchemy models and Pydantic schemas separate to control the API contract.

```python
engine = create_async_engine(DB_URL, pool_size=10, max_overflow=5)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)

async def get_db():
    async with SessionLocal() as s:
        yield s
```

Use the async engine with an async driver inside `async def` endpoints, or the sync engine inside `def` endpoints. Manage schema changes with Alembic rather than `create_all`.

- Pitfall: lazy loading in async sessions raises errors; use `selectinload` or `joinedload` explicitly.
- Interview tip: pool size times worker count must stay under the database connection limit.

### How do you manage configuration and secrets in FastAPI?
<!-- level: basic; kind: concept; ref: https://fastapi.tiangolo.com/advanced/settings/ -->
Use `pydantic-settings` with a `BaseSettings` subclass. It reads environment variables (and optionally a `.env` file for local work), coerces types and fails fast at startup if a required value is missing. Expose it through a cached dependency so tests can override it.

```python
class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")
    database_url: str
    jwt_secret: SecretStr
    debug: bool = False

@lru_cache
def get_settings() -> Settings:
    return Settings()
```

Follow twelve-factor principles: configuration lives in the environment, not in the image. In production inject secrets from a secret manager or orchestrator rather than committing `.env` files. `SecretStr` keeps values out of logs and reprs.

- Pitfall: instantiating `Settings()` at import time makes tests hard to configure.
- Interview tip: mention separate settings per environment through env vars, not code branches.

### How does FastAPI generate OpenAPI documentation, and how can you customise it?
<!-- level: basic; kind: concept; ref: https://fastapi.tiangolo.com/tutorial/metadata/ -->
FastAPI builds an OpenAPI schema from route declarations, type hints, Pydantic models, dependencies and security schemes. It serves the JSON at `/openapi.json` and interactive UIs at `/docs` (Swagger UI) and `/redoc`. Because the schema is derived from code, documentation cannot drift from behaviour.

Customise it with app metadata, `tags`, `summary`, `description`, `responses={404: {...}}`, `Field(examples=[...])` and `operation_id` generators for clean client SDK names. The schema can feed client generators, contract tests and API gateways.

```python
app = FastAPI(title="Orders", version="2.1.0", docs_url=None if PROD else "/docs")
```

- Pitfall: leaving docs and the schema public on an internal API discloses your surface area.
- Interview tip: stable `operation_id` values matter if generated SDKs are consumed by other teams.

### How do you deploy FastAPI in production with Uvicorn and Gunicorn workers?
<!-- level: intermediate; kind: concept; ref: https://fastapi.tiangolo.com/deployment/server-workers/ -->
Uvicorn is an ASGI server that runs a single process with one event loop. To use multiple cores you need multiple processes. Options are `uvicorn --workers N`, or Gunicorn as a process manager with `-k uvicorn.workers.UvicornWorker` (or the newer `uvicorn-worker` package), which adds restarts and graceful reloads.

```bash
gunicorn app.main:app -k uvicorn_worker.UvicornWorker -w 4 --timeout 60
```

In containers and Kubernetes, the common advice is one process per container and scale with replicas, letting the orchestrator handle restarts and load balancing. Put a reverse proxy or load balancer in front for TLS and buffering. Start with workers near the CPU count for async apps and tune from measurements. Expose a health endpoint and handle SIGTERM for graceful draining.

- Pitfall: each worker has its own memory, caches and pools, so in-process state is not shared.
- Interview tip: explain how worker count multiplies database connections.

### How do you handle errors and custom exceptions in FastAPI?
<!-- level: intermediate; kind: concept; ref: https://fastapi.tiangolo.com/tutorial/handling-errors/ -->
Raise `HTTPException(status_code, detail)` for expected client-facing failures. For domain errors, define your own exception classes and register handlers with `@app.exception_handler`, so business code stays free of HTTP concerns. You can also override the default handler for `RequestValidationError` to return your organisation's error envelope.

```python
class OutOfStock(Exception):
    def __init__(self, sku: str): self.sku = sku

@app.exception_handler(OutOfStock)
async def out_of_stock(request, exc):
    return JSONResponse(status_code=409, content={"code": "out_of_stock", "sku": exc.sku})
```

Unhandled exceptions become 500 responses; log them with a request ID and avoid returning stack traces. Declare error shapes in `responses=` so they appear in OpenAPI.

- Pitfall: catching bare `Exception` in a handler can hide programming errors.
- Interview tip: use one consistent error schema across the API.

### How do you handle file uploads and streaming responses?
<!-- level: intermediate; kind: concept; ref: https://fastapi.tiangolo.com/tutorial/request-files/ -->
Declare `UploadFile` parameters (requires `python-multipart`). `UploadFile` uses a spooled temporary file, so large uploads spill to disk instead of memory, and exposes async `read`, `seek` and `close`. Plain `bytes` loads everything into memory and should be avoided for large files.

```python
@app.post("/upload")
async def upload(file: UploadFile):
    async with aiofiles.open(dest, "wb") as out:
        while chunk := await file.read(1024 * 1024):
            await out.write(chunk)
```

For downloads use `StreamingResponse` or `FileResponse` so the payload is not built in memory. Validate content type and size, generate your own filenames, and consider direct-to-object-storage uploads with pre-signed URLs for very large files.

- Pitfall: trusting the client filename allows path traversal.
- Interview tip: size limits are best enforced at the proxy as well as in the app.

### What is the difference between `response_model`, return type annotations and status codes in FastAPI?
<!-- level: advanced; kind: concept; ref: https://fastapi.tiangolo.com/tutorial/response-model/ -->
FastAPI can derive the response schema from the return annotation (`-> UserOut`) or from `response_model=`. Either way the returned value is validated and filtered through that model, serialised and documented. The explicit `response_model` is needed when the function returns something different from the documented type, for example an ORM object or a union.

```python
@app.get("/users/{id}", response_model=UserOut, response_model_exclude_none=True)
async def read_user(id: int) -> UserRecord: ...
```

Set `status_code` on the decorator for the success status (201 for creation, 204 for no content) and use `responses` to document alternatives. Returning a `Response` object directly bypasses validation and filtering, which is useful for performance or custom media types but removes protection.

- Pitfall: returning a `JSONResponse` skips `response_model`, so extra fields leak.
- Interview tip: response models cost CPU on large payloads; mention measuring before bypassing them.
