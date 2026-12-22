<!-- part: FastAPI -->
# Dependency Injection
> Depends lets you declare what an endpoint needs and have FastAPI build, share, and clean up those pieces for each request.

## What dependency injection means here

A dependency is any callable (function, class, or object with `__call__`) whose parameters are themselves resolved by FastAPI the same way endpoint parameters are. When you write `Depends(get_db)`, you are saying "call `get_db` for me, and pass its result as this argument." The callable may read headers, query parameters, or other dependencies, so reusable behavior composes into a graph.

Why bother?

- **Reuse**: authentication, pagination, and database sessions are declared once.
- **Testability**: any dependency can be replaced during tests.
- **Separation**: endpoints describe business intent, not plumbing.
- **Documentation**: parameters read by dependencies appear in OpenAPI automatically.

```python
from typing import Annotated

from fastapi import Depends, FastAPI, Query

app = FastAPI()


class Pagination:
    def __init__(
        self,
        limit: Annotated[int, Query(ge=1, le=100)] = 20,
        offset: Annotated[int, Query(ge=0)] = 0,
    ):
        self.limit = limit
        self.offset = offset


PageDep = Annotated[Pagination, Depends()]   # Depends() reuses the annotation


@app.get("/articles")
async def articles(page: PageDep):
    return {"limit": page.limit, "offset": page.offset}
```

Defining `PageDep = Annotated[Pagination, Depends()]` once and reusing it everywhere is the idiomatic modern style. A class used as a dependency works because calling a class returns an instance, and FastAPI inspects the `__init__` signature.

## The dependency graph

Dependencies can depend on other dependencies (sub-dependencies). FastAPI resolves them into a directed acyclic graph per request.

```python
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException

app = FastAPI()


async def get_token(authorization: Annotated[str | None, Header()] = None) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    return authorization.removeprefix("Bearer ")


async def get_current_user(token: Annotated[str, Depends(get_token)]) -> dict:
    if token != "valid":
        raise HTTPException(status_code=401, detail="Bad token")
    return {"id": 1, "name": "ada", "role": "admin"}


async def require_admin(user: Annotated[dict, Depends(get_current_user)]) -> dict:
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admins only")
    return user


CurrentUser = Annotated[dict, Depends(get_current_user)]
AdminUser = Annotated[dict, Depends(require_admin)]


@app.get("/me")
async def me(user: CurrentUser):
    return user


@app.delete("/users/{user_id}")
async def delete_user(user_id: int, admin: AdminUser):
    return {"deleted": user_id, "by": admin["name"]}
```

```mermaid
flowchart TD
    E["delete_user endpoint"] --> A["Depends(require_admin)"]
    A --> U["Depends(get_current_user)"]
    U --> T["Depends(get_token)"]
    T --> H["Authorization header"]
```

If any dependency raises `HTTPException`, the endpoint never runs and the exception becomes the response.

## Caching within a request

**How it flows — one dependency used twice**

```mermaid
flowchart LR
  A["Request arrives"]:::input --> B["Endpoint needs user and orders<br/>both Depends(get_db)"]:::step
  B --> C{"get_db already resolved<br/>in this request?"}:::logic
  C -->|no| D["Call get_db()<br/>open one session"]:::step
  D --> E["Cache result<br/>keyed by the function"]:::data
  C -->|yes| E
  E --> F["Same session object<br/>shared by both dependencies"]:::output
  F --> G["Request ends<br/>cache discarded"]:::data
  C -.-> H["use_cache=False<br/>forces a fresh call"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Within a single request FastAPI calls each dependency once and reuses the result wherever it is declared. A new request starts with an empty cache.


If the same dependency appears more than once in a request's graph, FastAPI calls it **once** and shares the result. Here `get_current_user` is used by both the endpoint and `require_admin`, but runs a single time. That makes it safe to depend liberally without repeated database lookups.

Disable it with `Depends(func, use_cache=False)` when you need a fresh value each time (for example a generator of random IDs). The cache lives only for one request; it is not a cross-request cache. For that, use `functools.lru_cache` on a function such as `get_settings`, or Redis (chapter 21).

## Dependencies with yield

A dependency that uses `yield` is a context manager: code before `yield` runs before the endpoint, code after runs once the response is done. This is the standard way to manage resources like database sessions.

```python
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, FastAPI
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

engine = create_async_engine("sqlite+aiosqlite:///./demo.db")
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)

app = FastAPI()


async def get_session() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


SessionDep = Annotated[AsyncSession, Depends(get_session)]


@app.get("/ping-db")
async def ping_db(session: SessionDep):
    from sqlalchemy import text

    result = await session.execute(text("select 1"))
    return {"result": result.scalar_one()}
```

```mermaid
sequenceDiagram
    participant F as FastAPI
    participant D as get_session
    participant E as Endpoint
    F->>D: enter (before yield)
    D-->>F: session
    F->>E: call with session
    E-->>F: return value
    F->>D: resume after yield
    D->>D: commit or rollback and close
    F-->>F: send response
```

Details that matter:

- Exceptions raised in the endpoint are re-raised inside the dependency at the `yield`, so `try/except/finally` works for rollback logic.
- Since FastAPI 0.106 the exit code runs **after the response is sent only if** you use background tasks or streaming correctly; by default exit code now runs before the response is finished sending for normal responses, and an `HTTPException` raised after `yield` can no longer change the response. In 0.118+ the scope of yield dependencies can be tuned with `Depends(..., scope="function")` or `"request"`. Prefer doing commit work before the response is formed when failure must reach the client.
- Do not `return` a value and `yield` in the same function, and yield exactly once.
- Sync generator dependencies (`def` with `yield`) are also supported and run in the threadpool.

## Class dependencies and callable objects

**How it flows — a parameterized dependency**

```mermaid
flowchart LR
  A["checker = RoleChecker('admin')<br/>__init__ stores the config"]:::input --> B["Depends(checker)<br/>instance is the dependency"]:::step
  C["Request with token"]:::input --> D["FastAPI calls checker(user)<br/>__call__ runs per request"]:::logic
  B --> D
  D --> E{"user.role == 'admin'?"}:::logic
  E -->|no| F["raise HTTPException 403"]:::warn
  E -->|yes| G["Return user<br/>endpoint continues"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Configuration is fixed once when the object is created, and the check runs on every request through `__call__`. One class therefore yields many differently configured dependencies.


Classes suit dependencies that hold configuration. A callable instance lets you parameterize a dependency:

```python
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException

app = FastAPI()


class RoleChecker:
    def __init__(self, *allowed: str):
        self.allowed = set(allowed)

    def __call__(self, role: str = "guest") -> str:
        if role not in self.allowed:
            raise HTTPException(status_code=403, detail="Forbidden")
        return role


@app.get("/reports", dependencies=[Depends(RoleChecker("admin", "analyst"))])
async def reports():
    return ["q1", "q2"]
```

Each `RoleChecker(...)` instance is a separate dependency, so different routes get different rules. Note: because the instance is created at import time, instance state is shared across requests and must be immutable or thread-safe.

## Where dependencies can be declared

| Level | Syntax | Runs for |
|---|---|---|
| Parameter | `x: Annotated[T, Depends(f)]` | That endpoint; value is injected |
| Decorator | `@app.get(..., dependencies=[Depends(f)])` | That endpoint; value discarded |
| Router | `APIRouter(dependencies=[...])` | Every route in the router |
| Application | `FastAPI(dependencies=[...])` | Every route in the app |

Use the decorator, router, or app level for side-effect-only dependencies such as authorization checks, audit logging, or rate limiting.

## Overriding dependencies in tests

**How it flows — swapping a dependency for a test**

```mermaid
flowchart LR
  A["Test setup<br/>app.dependency_overrides[get_db] = fake_db"]:::input --> B["client.get('/orders')"]:::step
  B --> C["FastAPI resolves Depends(get_db)"]:::logic
  C --> D{"get_db in dependency_overrides?"}:::logic
  D -->|yes| E["Call fake_db instead<br/>in-memory or test session"]:::data
  D -->|no| F["Call real get_db<br/>production database"]:::warn
  E --> G["Handler runs unchanged"]:::step
  G --> H["Assert on response"]:::output
  H --> I["Teardown<br/>dependency_overrides.clear()"]:::step
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Overrides are looked up by the original function object, so no production code changes. Always clear them afterwards or later tests inherit the fake.


`app.dependency_overrides` is a dictionary mapping the original callable to a replacement. The replacement can itself take parameters.

```python
from fastapi.testclient import TestClient

from main import app, get_current_user  # from the earlier example


def fake_user():
    return {"id": 99, "name": "tester", "role": "admin"}


def test_me_uses_fake_user():
    app.dependency_overrides[get_current_user] = fake_user
    try:
        client = TestClient(app)
        resp = client.get("/me")
        assert resp.status_code == 200
        assert resp.json()["name"] == "tester"
    finally:
        app.dependency_overrides.clear()
```

Because the key is the function object, always import the very same callable used in `Depends(...)`. Wrap override setup in a pytest fixture so it is always cleaned up. This is also how you swap a real database session for a test one, or a settings object for a test configuration (see chapter 19).

## Best practices

- Create `Annotated` aliases (`SessionDep`, `CurrentUser`) so signatures stay short and consistent.
- Keep dependencies small and single-purpose; compose them rather than building one giant function.
- Make `get_settings`, `get_session`, and external client factories dependencies so everything is replaceable.
- Use `yield` for anything that needs cleanup: sessions, file handles, locks.
- Put authorization in dependencies, not scattered `if` statements in endpoints.
- Prefer `async def` dependencies when they await I/O; plain `def` dependencies are run in the threadpool.

## Common mistakes

- Creating expensive objects (HTTP clients, engines) inside a per-request dependency instead of once in the lifespan (chapter 15).
- Overriding with a different function object than the one used in `Depends`.
- Assuming the dependency cache lasts across requests.
- Raising exceptions after `yield` and expecting them to alter the already-started response.
- Creating circular dependencies; FastAPI cannot resolve a cycle.
- Using a blocking call in an `async def` dependency.

## Going deeper

### A layered example: settings, session, repository, service

Real applications chain several dependencies so endpoints receive a ready-made service. The file below is runnable with SQLite (swap the URL for SQL Server later) and shows factory dependencies, a repository, and a service built from them.

```python
# app.py
from collections.abc import AsyncIterator
from functools import lru_cache
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Request
from pydantic import BaseModel
from pydantic_settings import BaseSettings
from sqlalchemy import String, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Settings(BaseSettings):
    database_url: str = "sqlite+aiosqlite:///./demo.db"
    max_page: int = 50


@lru_cache
def get_settings() -> Settings:
    return Settings()


class Base(DeclarativeBase): ...


class Note(Base):
    __tablename__ = "notes"
    id: Mapped[int] = mapped_column(primary_key=True)
    text: Mapped[str] = mapped_column(String(200))


class NoteOut(BaseModel):
    id: int
    text: str
    model_config = {"from_attributes": True}


async def get_session(request: Request) -> AsyncIterator[AsyncSession]:
    async with request.app.state.sessions() as session:   # factory built in lifespan
        yield session


SessionDep = Annotated[AsyncSession, Depends(get_session)]


class NoteRepo:
    def __init__(self, session: SessionDep):
        self.session = session

    async def add(self, text: str) -> Note:
        note = Note(text=text)
        self.session.add(note)
        await self.session.flush()          # assigns the primary key
        return note

    async def list(self, limit: int) -> list[Note]:
        return list((await self.session.scalars(select(Note).limit(limit))).all())


class NoteService:
    def __init__(self, repo: Annotated[NoteRepo, Depends()],
                 settings: Annotated[Settings, Depends(get_settings)]):
        self.repo, self.settings = repo, settings

    async def create(self, text: str) -> Note:
        if not text.strip():
            raise HTTPException(422, "text must not be blank")
        return await self.repo.add(text.strip())


ServiceDep = Annotated[NoteService, Depends()]


from contextlib import asynccontextmanager


@asynccontextmanager
async def lifespan(app: FastAPI):
    engine = create_async_engine(get_settings().database_url)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    app.state.sessions = async_sessionmaker(engine, expire_on_commit=False)
    yield
    await engine.dispose()


app = FastAPI(lifespan=lifespan)


@app.post("/notes", response_model=NoteOut, status_code=201)
async def create(body: dict[str, str], svc: ServiceDep, session: SessionDep):
    note = await svc.create(body.get("text", ""))
    await session.commit()                  # explicit commit before the response is built
    return note


@app.get("/notes", response_model=list[NoteOut])
async def list_notes(svc: ServiceDep):
    return await svc.repo.list(svc.settings.max_page)
```

`session: SessionDep` in the endpoint and inside `NoteRepo` is the same dependency, so both receive the **same** `AsyncSession` thanks to per-request caching; this is what makes a unit-of-work spanning several classes work. A class dependency with `Depends()` and no argument uses the annotation as the callable.

```bash
curl -s -X POST localhost:8000/notes -H "Content-Type: application/json" -d '{"text":"buy milk"}'
# {"id":1,"text":"buy milk"}
curl -s localhost:8000/notes
# [{"id":1,"text":"buy milk"}]
```

### A parameterized dependency factory and a test with overrides

```python
# permissions.py
from typing import Annotated, Callable

from fastapi import Depends, Header, HTTPException


def require_scope(scope: str) -> Callable[..., str]:
    async def checker(x_scopes: Annotated[str, Header()] = "") -> str:
        if scope not in x_scopes.split():
            raise HTTPException(403, f"missing scope: {scope}")
        return scope
    return checker


# usage: @app.get("/x", dependencies=[Depends(require_scope("reports:read"))])
```

```python
# test_notes.py
import pytest
from httpx import ASGITransport, AsyncClient

from app import app, get_settings, Settings


@pytest.fixture
def override_settings():
    app.dependency_overrides[get_settings] = lambda: Settings(database_url="sqlite+aiosqlite:///:memory:", max_page=1)
    yield
    app.dependency_overrides.clear()


@pytest.mark.anyio
async def test_page_limit(override_settings):
    async with app.router.lifespan_context(app):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
            for t in ("a", "b"):
                await c.post("/notes", json={"text": t})
            assert len((await c.get("/notes")).json()) == 1
```

A factory returns a *new function object per call*, so each `Depends(require_scope("x"))` is an independent dependency and cache entry. If you want to override such a dependency in a test you must keep a reference to that exact function object.

### Reference: dependency-related APIs

| API | One-line usage |
|---|---|
| `Depends(fn, use_cache=False)` | Call again even if already resolved in this request |
| `Depends()` (no arg) | Use the annotated class as the callable |
| `Security(fn, scopes=[...])` | Like `Depends` but records OAuth2 scopes for `SecurityScopes` and OpenAPI |
| `SecurityScopes` | Dependency parameter that collects every scope required down the graph |
| `fastapi.Request` / `WebSocket` / `BackgroundTasks` / `Response` | Special parameters injected without `Depends` |
| `app.dependency_overrides` | `dict[callable, callable]`; replacement gets its own sub-dependencies resolved |
| `contextlib.asynccontextmanager` | Alternative way to write reusable resource scopes inside a dependency |
| `Annotated[T, Depends(f)]` | Reusable alias so signatures stay short |

### How it works internally

At decoration time `get_dependant` builds a `Dependant` dataclass tree: each node has the `call`, lists of path/query/header/cookie/body parameters, and `dependencies` (child nodes). At request time `solve_dependencies` walks that tree recursively. For each child it computes a cache key `(call, tuple(sorted(oauth_scopes)))`, returns the cached value if present, otherwise runs the callable. Generator and async-generator callables are wrapped with `contextmanager_in_threadpool` or `asynccontextmanager` and **entered on an `AsyncExitStack`** stored in the request scope; when the request finishes, FastAPI closes that stack, which resumes each generator after its `yield` in reverse order. Plain `def` callables are executed with `run_in_threadpool`; `async def` are awaited. Errors raised by parameter validation inside the tree are collected, not raised immediately, so a single 422 can report problems from several dependencies at once.

```mermaid
flowchart TD
    Req["Request"] --> Solve["solve_dependencies(dependant)"]
    Solve --> Key{"cache key already resolved?"}
    Key -->|"yes"| Reuse["Reuse value"]
    Key -->|"no"| Kind{"callable kind"}
    Kind -->|"async def"| A["await call"]
    Kind -->|"def"| T["run in threadpool"]
    Kind -->|"generator"| G["enter on AsyncExitStack"]
    A --> Store["store in cache"]
    T --> Store
    G --> Store
    Store --> Endpoint["call endpoint"]
    Endpoint --> Exit["close exit stack in reverse order"]
```

### Production recipes

- **SQL Server**: engine URL `mssql+aioodbc://user:pass@host/db?driver=ODBC+Driver+18+for+SQL+Server&TrustServerCertificate=no`, created once in `lifespan`; `pool_size=10, max_overflow=5, pool_pre_ping=True, pool_recycle=1800` to survive Azure SQL idle disconnects.
- **Azure managed identity**: a dependency (or the engine's `do_connect` event) that obtains a token with `DefaultAzureCredential` and passes it through `attrs_before={1256: token_struct}`, so no password lives in settings.
- **Redis**: `async def get_redis(request: Request) -> Redis: return request.app.state.redis`; the client owns its pool, so the dependency just returns it (no `yield` needed).
- **Per-request context**: set a `contextvars.ContextVar` (tenant id, correlation id) inside a dependency to make it visible to logging filters and deep service code without threading parameters.
- **Commit strategy**: commit inside the endpoint or service (explicit unit of work). Committing after `yield` runs after the response body may be streamed, so a failed commit cannot return an error status.

### Common errors and fixes

| Message | Cause | Fix |
|---|---|---|
| `fastapi.exceptions.FastAPIError: Invalid args for response field! ... Pydantic field` | A dependency class or `AsyncSession` ended up as a body/response field because `Depends` was missing | Wrap with `Annotated[..., Depends(...)]` |
| `TypeError: get_db() missing 1 required positional argument` | Called a dependency function manually | Never call it; let FastAPI inject it |
| `RuntimeError: Task ... attached to a different loop` | Engine or client created at import time, used under another loop (tests) | Create inside lifespan or per-test fixture |
| `sqlalchemy.exc.MissingGreenlet` | Lazy load in async session after commit | `selectinload`, `expire_on_commit=False`, or fetch explicitly |
| Override has no effect | Overrode a different function object (re-imported module, factory result) | Import the same callable; keep factory output in a variable |
| `ExceptionGroup` / `anyio` errors from deep yield dependencies | Exception raised in teardown after the response started | Move fallible work before `yield` returns control |

### Senior interview angles

- **Depends versus a global object**: contrast testability, lifecycle, and request scoping; explain that FastAPI has no container, so `Depends` is a per-request resolver, not a singleton registry. Singletons live in `lifespan`/`app.state`.
- **Why classes as dependencies?** The signature doubles as the parameter spec for OpenAPI, and the instance bundles related inputs.
- **Where does the unit of work live?** The session dependency is request-scoped and shared via cache; discuss explicit commit versus commit-on-exit and error visibility.
- **Thread safety**: `def` dependencies run in worker threads, so a shared mutable object they touch needs locking; `async` code is single-threaded but interleaves at every `await`.

## Key points
- A dependency is any callable whose own parameters FastAPI resolves like endpoint parameters.
- Sub-dependencies form a per-request graph; identical dependencies run once and are cached for that request.
- `use_cache=False` forces a fresh call each time.
- `yield` dependencies act as context managers for cleanup such as commit, rollback, and close.
- Classes and callable instances allow parameterized dependencies such as role checks.
- Dependencies can be attached to a parameter, a decorator, a router, or the whole app.
- `app.dependency_overrides` swaps any dependency in tests; clear it afterward.
- `Annotated` aliases make dependencies readable and reusable.

## Quiz
Q: If `get_current_user` appears twice in one request's dependency graph, how many times does FastAPI call it by default?
- [ ] Twice
- [x] Once, with the result cached for that request
- [ ] Once per process
Why: Within a single request, identical dependencies are cached unless `use_cache=False`.

Q: What does the code after `yield` in a dependency typically do?
- [ ] Runs before the endpoint
- [x] Performs cleanup such as commit, rollback, or closing a resource
- [ ] Replaces the return value of the endpoint
Why: A yield dependency works like a context manager, with teardown after the endpoint runs.

Q: How do you replace a dependency in a test?
- [ ] Monkeypatch the endpoint function
- [ ] Edit the OpenAPI schema
- [x] Assign a replacement to `app.dependency_overrides[original_callable]`
Why: The overrides dictionary is keyed by the original callable and consulted when resolving dependencies.

Q: Which declaration runs a dependency for every route in a feature without injecting its value?
- [ ] `Depends()` in a single parameter
- [x] `APIRouter(dependencies=[Depends(...)])`
- [ ] `lru_cache`
Why: Router-level dependencies run for each route and are ideal for authorization-style checks.

Q: Why do an endpoint and a repository class that both declare `session: SessionDep` receive the same session in one request?
- [ ] Because the session is a global singleton
- [x] Because identical dependencies are cached per request, keyed by callable and scopes
- [ ] Because FastAPI copies the session between them
Why: solve_dependencies reuses the cached result for the same cache key within a single request.

Q: A test overrides a dependency created by a factory call such as `Depends(require_scope("x"))`, but the override is ignored. Why?
- [ ] Factories cannot be overridden
- [x] The factory returns a new function each call, so the override key is a different object
- [ ] Overrides only work for async dependencies
Why: dependency_overrides is keyed by the exact callable object, so keep a reference to the function the route actually uses.
