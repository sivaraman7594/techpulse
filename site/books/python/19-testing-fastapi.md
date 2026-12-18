<!-- part: FastAPI in production -->
# Testing FastAPI
> Fast, isolated tests come from TestClient or httpx AsyncClient, dependency overrides, a disciplined database strategy, and contract checks against the OpenAPI schema.

## The testing pyramid for an API

Most of your confidence should come from many fast **unit tests** of services and pure functions, a healthy layer of **API tests** that drive the app in-process, and a few **integration and contract tests** against real infrastructure. FastAPI makes the middle layer cheap because the app is just an ASGI callable: you can call it without opening a socket.

```mermaid
flowchart TD
    Unit["Unit tests: services, validators, pure logic"] --> Api["API tests: TestClient with overrides"]
    Api --> Integ["Integration tests: real database in a container"]
    Integ --> Contract["Contract tests: OpenAPI schema checks"]
    Contract --> Smoke["Smoke tests on deployed environment"]
```

Install the tools:

```text
pip install pytest pytest-asyncio httpx anyio
```

## TestClient

`fastapi.testclient.TestClient` (from Starlette, built on httpx) lets you call the app synchronously. It runs the ASGI app in a background event loop thread, so even `async def` endpoints work from plain `def` tests.

```python
# app.py
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

app = FastAPI()


class Item(BaseModel):
    name: str
    price: float


ITEMS: dict[int, Item] = {}


@app.post("/items/{item_id}", status_code=201)
async def create(item_id: int, item: Item):
    if item_id in ITEMS:
        raise HTTPException(status_code=409, detail="exists")
    ITEMS[item_id] = item
    return item


@app.get("/items/{item_id}")
async def read(item_id: int):
    if item_id not in ITEMS:
        raise HTTPException(status_code=404, detail="missing")
    return ITEMS[item_id]
```

```python
# test_items.py
import pytest
from fastapi.testclient import TestClient

from app import ITEMS, app


@pytest.fixture(autouse=True)
def clean_state():
    ITEMS.clear()
    yield
    ITEMS.clear()


@pytest.fixture
def client():
    with TestClient(app) as c:      # context manager runs lifespan startup and shutdown
        yield c


def test_create_and_read(client):
    r = client.post("/items/1", json={"name": "pen", "price": 1.5})
    assert r.status_code == 201
    assert client.get("/items/1").json() == {"name": "pen", "price": 1.5}


def test_duplicate_conflicts(client):
    client.post("/items/1", json={"name": "pen", "price": 1.5})
    assert client.post("/items/1", json={"name": "x", "price": 1}).status_code == 409


@pytest.mark.parametrize("payload", [{}, {"name": "x"}, {"name": "x", "price": "abc"}])
def test_invalid_payloads_return_422(client, payload):
    assert client.post("/items/2", json=payload).status_code == 422
```

Use `TestClient` as a context manager when your app has a lifespan; otherwise startup and shutdown do not run. Pass `raise_server_exceptions=False` if you want to assert on a 500 response instead of seeing the exception re-raised in the test.

## httpx AsyncClient

When the test itself must `await` things (async database fixtures, async helpers), use `httpx.AsyncClient` with `ASGITransport`. It does not run lifespan automatically, so add `asgi-lifespan`'s `LifespanManager` if you need it.

```python
import httpx
import pytest
import pytest_asyncio

from app import app


@pytest_asyncio.fixture
async def aclient():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        yield client


@pytest.mark.asyncio
async def test_read_missing(aclient):
    r = await aclient.get("/items/404")
    assert r.status_code == 404
```

Configure pytest once in `pyproject.toml` to avoid decorating every test:

```text
[tool.pytest.ini_options]
asyncio_mode = "auto"
```

Rule of thumb: choose sync `TestClient` by default for simplicity; switch to `AsyncClient` only when you need an async event loop shared with your fixtures.

## Dependency overrides

Overrides are the main isolation tool (see chapter 14). Replace the current-user dependency, settings, outbound clients, and the database session.

```python
import pytest
from fastapi.testclient import TestClient

from app.deps import get_current_user, get_settings
from app.main import app
from app.settings import Settings


def fake_admin():
    return {"id": 1, "role": "admin"}


def test_settings():
    return Settings(database_url="sqlite://", jwt_secret="x", environment="test")


@pytest.fixture
def client():
    app.dependency_overrides[get_current_user] = fake_admin
    app.dependency_overrides[get_settings] = test_settings
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
```

Prefer overriding at the **seam** closest to the outside world (a payment gateway client, an email sender) so the code between still runs for real. Override the user dependency for most tests, but keep a few tests that send real tokens to prove the security wiring works end to end. Remember pytest collects functions named `test_*`; a helper such as `test_settings` above should be renamed (`make_settings`) so pytest does not treat it as a test.

## Database test strategies

```mermaid
flowchart LR
    S1["In-memory SQLite"] --> Fast["Fast but dialect differences"]
    S2["Containerized real database"] --> Real["Realistic, slower to start"]
    S3["Transaction rollback per test"] --> Iso["Isolated and fast"]
    S4["Truncate tables per test"] --> Simple["Simple but slower"]
```

Options, with trade-offs:

- **SQLite in memory**: very fast, but SQL Server and PostgreSQL behave differently (types, constraints, locking, JSON, collation). Good for early development; risky as your only strategy.
- **Real database in a container** (Testcontainers for PostgreSQL, or the SQL Server container image): same engine as production, so migrations and queries are truly verified. Start it once per test session.
- **Rollback per test**: open a connection, begin an outer transaction, bind the session to it, and roll back at the end. Tests are isolated and fast without recreating the schema.
- **Truncate or recreate**: simple and robust, slower on big schemas.

A reliable pattern with SQLAlchemy 2.0 async: create the schema once per session (run Alembic migrations, not `create_all`, so migrations are tested), then give each test a rolled-back transaction.

```python
import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db import get_session
from app.main import app
from app.models import Base

TEST_URL = "sqlite+aiosqlite:///:memory:"


@pytest_asyncio.fixture(scope="session")
async def engine():
    eng = create_async_engine(TEST_URL)
    async with eng.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield eng
    await eng.dispose()


@pytest_asyncio.fixture
async def session(engine):
    async with engine.connect() as conn:
        trans = await conn.begin()
        maker = async_sessionmaker(
            bind=conn, expire_on_commit=False, join_transaction_mode="create_savepoint"
        )
        async with maker() as s:
            yield s
        await trans.rollback()


@pytest_asyncio.fixture
async def client(session: AsyncSession):
    async def override():
        yield session

    app.dependency_overrides[get_session] = override
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as c:
        yield c
    app.dependency_overrides.clear()
```

`join_transaction_mode="create_savepoint"` lets application code call `commit()` while the outer transaction still rolls back at the end. For in-memory SQLite shared across connections, use `StaticPool` (and a file or `cache=shared` URI) so all connections see the same database.

Also build data with **factories** (plain functions or `factory_boy`) instead of large static fixtures; each test creates only what it needs, which keeps intent visible.

## Contract tests

FastAPI emits an OpenAPI document, so you can protect your consumers from accidental breaking changes.

1. **Snapshot the schema.** Commit `openapi.json` and fail the build if the generated schema differs without an approved update.
2. **Diff for breaking changes.** Use a tool such as `oasdiff` in CI to classify removed fields, narrowed types, or new required parameters as breaking.
3. **Property-based testing against the schema.** `schemathesis` reads `/openapi.json` and generates requests to find 500s and schema violations.
4. **Consumer-driven contracts.** Pact lets each client publish expectations that the provider verifies.

```python
import json
from pathlib import Path

from app.main import app


def test_openapi_matches_snapshot():
    snapshot = Path("tests/openapi.snapshot.json")
    current = json.dumps(app.openapi(), indent=2, sort_keys=True)
    if not snapshot.exists():
        snapshot.write_text(current, encoding="utf-8")
    assert snapshot.read_text(encoding="utf-8") == current, (
        "OpenAPI changed. If intentional, delete the snapshot and review the diff."
    )
```

```text
schemathesis run http://localhost:8000/openapi.json --checks all --max-examples 50
```

## Best practices

- Name tests by behavior: `test_duplicate_order_returns_409`.
- Test the failure paths: validation, 401, 403, 404, conflict.
- Keep services testable without HTTP, then use fewer API tests for wiring.
- Make tests independent and order-agnostic; never rely on state left by another test.
- Run the suite in CI on every pull request, with coverage as a signal, not a goal.
- Freeze time and randomness where results depend on them (`freezegun`, `time-machine`).
- Use `pytest.mark.parametrize` for input matrices.

## Common mistakes

- Forgetting to clear `dependency_overrides`, which leaks fakes into later tests.
- Using `TestClient` without the `with` block and then wondering why lifespan resources are missing.
- Mixing event loops: a session fixture created in one loop and used in another.
- Testing only the happy path.
- Relying exclusively on SQLite for an app that runs on SQL Server.
- Hitting real third-party services in unit tests.

## Key points
- Because FastAPI is ASGI, tests call the app in-process without network sockets.
- `TestClient` is the simple default; use it as a context manager to run lifespan.
- `httpx.AsyncClient` with `ASGITransport` suits tests that must `await` fixtures.
- `app.dependency_overrides` isolates auth, settings, and external clients; always clear it.
- Prefer a real database engine in containers, with per-test transaction rollback.
- Run Alembic migrations in tests to verify them.
- Snapshot and diff the OpenAPI schema, and use schemathesis or Pact for contract confidence.
- Cover error paths and parametrize inputs.

## Quiz
Q: Why use `with TestClient(app) as client:`?
- [ ] It makes tests run in parallel
- [x] It triggers the app's lifespan startup and shutdown
- [ ] It disables validation
Why: Lifespan events only run when TestClient is used as a context manager.

Q: What is a major drawback of using only in-memory SQLite to test a SQL Server application?
- [x] Dialect, type, and constraint behavior differ from production, so bugs can hide
- [ ] SQLite cannot run SQLAlchemy
- [ ] It cannot be rolled back
Why: Testing against a different engine can miss production-specific failures.

Q: What does `app.dependency_overrides.clear()` after a test prevent?
- [ ] Memory leaks in the database
- [x] Fakes leaking into subsequent tests
- [ ] Slow imports
Why: Overrides are global app state, so they must be removed to keep tests independent.

Q: Which technique detects accidental breaking changes to the API's public interface?
- [ ] Increasing coverage
- [x] Snapshotting and diffing the OpenAPI schema
- [ ] Using more fixtures
Why: Comparing generated schemas reveals removed fields, changed types, and new required inputs.
