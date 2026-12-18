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
