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

**How it flows — a test calling the app in process**

```mermaid
flowchart LR
  A["def test_create_item(client)<br/>client = TestClient(app)"]:::input --> B["client.post('/items', json=...)<br/>httpx-style call"]:::step
  B --> C["In-memory ASGI transport<br/>no socket, no server"]:::logic
  C --> D["Real app code runs<br/>routing, validation, handler"]:::logic
  D --> E["Response object<br/>status_code, json()"]:::data
  E --> F{"assert status == 201<br/>and body correct"}:::logic
  F -->|pass| G["Test passes in milliseconds"]:::output
  F -->|fail| H["Assertion diff shows body"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
`TestClient` drives the real ASGI app directly in memory, so tests exercise routing, validation and handlers without starting a server. They stay fast and deterministic.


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

**How it flows — a fixture that isolates a test**

```mermaid
flowchart LR
  A["pytest fixture client<br/>setup"]:::input --> B["Create test engine and session<br/>SQLite or rolled-back transaction"]:::data
  B --> C["dependency_overrides[get_db] = override<br/>dependency_overrides[get_current_user] = fake"]:::step
  C --> D["yield TestClient(app)"]:::logic
  D --> E["Test body<br/>calls the API"]:::step
  E --> F["Teardown<br/>overrides.clear(), rollback"]:::output
  E -.-> G["Forgot to clear<br/>state leaks into next test"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The fixture swaps real database and auth dependencies for test versions before the test and restores everything after. Each test therefore starts from a known clean state.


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

**How it flows — checking the API against its schema**

```mermaid
flowchart LR
  A["app.openapi()<br/>generated schema"]:::data --> B["Contract test<br/>loads the schema"]:::input
  C["Committed openapi.json<br/>agreed contract"]:::data --> D{"compare schemas"}:::logic
  B --> D
  D -->|breaking change| E["Test fails<br/>removed field, changed type"]:::warn
  D -->|compatible| F["Test passes"]:::output
  G["Schemathesis<br/>generates requests from schema"]:::step --> H["Call the app<br/>check status and response shape"]:::step
  A --> G
  H -->|response violates schema| E
  H -->|conforms| F
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The OpenAPI schema is the contract between your API and its clients. Tests diff it against an approved copy or generate requests from it, so accidental breaking changes fail CI.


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

## Going deeper

### Testing code that calls other services: MockTransport and an overridable client

The chapter overrides the database and user. Outbound HTTP needs the same seam. Expose the `httpx.AsyncClient` through a dependency, then swap its transport in tests with `httpx.MockTransport`, so no network is touched and no extra library is needed.

```python
# app/main.py
from typing import Annotated

import httpx
from fastapi import Depends, FastAPI, HTTPException

app = FastAPI()


def get_rates_client() -> httpx.AsyncClient:
    return httpx.AsyncClient(base_url="https://rates.example.com", timeout=3)


Rates = Annotated[httpx.AsyncClient, Depends(get_rates_client)]


@app.get("/convert")
async def convert(amount: float, to: str, rates: Rates):
    try:
        r = await rates.get("/v1/latest", params={"symbol": to})
        r.raise_for_status()
    except httpx.TimeoutException:
        raise HTTPException(504, "rates service timed out")
    except httpx.HTTPStatusError as exc:
        raise HTTPException(502, f"rates service returned {exc.response.status_code}")
    return {"amount": amount, "to": to, "result": round(amount * r.json()["rate"], 2)}
```

```python
# tests/test_convert.py
import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app, get_rates_client


def override_with(handler):
    def factory() -> httpx.AsyncClient:
        return httpx.AsyncClient(base_url="https://rates.example.com", transport=httpx.MockTransport(handler))
    app.dependency_overrides[get_rates_client] = factory


@pytest.fixture(autouse=True)
def reset():
    yield
    app.dependency_overrides.clear()


def test_happy_path():
    override_with(lambda req: httpx.Response(200, json={"rate": 1.1}))
    r = TestClient(app).get("/convert", params={"amount": 10, "to": "EUR"})
    assert r.status_code == 200 and r.json() == {"amount": 10.0, "to": "EUR", "result": 11.0}


def test_upstream_timeout_maps_to_504():
    def boom(req):
        raise httpx.ReadTimeout("slow", request=req)
    override_with(boom)
    assert TestClient(app).get("/convert", params={"amount": 1, "to": "EUR"}).status_code == 504


@pytest.mark.parametrize("status,expected", [(500, 502), (429, 502), (404, 502)])
def test_upstream_errors_map_to_502(status, expected):
    override_with(lambda req: httpx.Response(status))
    assert TestClient(app).get("/convert", params={"amount": 1, "to": "EUR"}).status_code == expected
```

Testing the failure modes of a dependency (timeouts, 5xx, malformed JSON) is where API tests earn their keep, because those paths are almost never exercised manually. The same technique works with `respx` (`respx.mock` routes) if you prefer a declarative style.

### A reusable conftest with factories, auth tokens, and time control

```python
# tests/conftest.py
import itertools
from datetime import datetime, timedelta, timezone

import jwt
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.settings import get_settings, Settings

_ids = itertools.count(1)


@pytest.fixture(scope="session")
def settings() -> Settings:
    return Settings(database_url="sqlite+aiosqlite:///:memory:", jwt_secret="test-secret", environment="test")


@pytest.fixture
def client(settings):
    app.dependency_overrides[get_settings] = lambda: settings
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def make_token(settings):
    def _make(sub="u1", scopes=("items:read",), minutes=15) -> str:
        now = datetime.now(timezone.utc)
        claims = {"sub": sub, "scope": " ".join(scopes), "type": "access", "iat": now,
                  "exp": now + timedelta(minutes=minutes)}
        return jwt.encode(claims, settings.jwt_secret.get_secret_value(), algorithm="HS256")
    return _make


@pytest.fixture
def auth(make_token):
    return lambda **kw: {"Authorization": f"Bearer {make_token(**kw)}"}


def order_payload(**over) -> dict:           # factory, not a fixed fixture
    base = {"id": next(_ids), "sku": "KB-100", "qty": 1}
    return base | over
```

```python
def test_expired_token_is_rejected(client, auth):
    r = client.get("/items", headers=auth(minutes=-1))
    assert r.status_code == 401 and r.headers["www-authenticate"].startswith("Bearer")


def test_missing_scope_is_forbidden(client, auth):
    r = client.post("/items", headers=auth(scopes=("items:read",)), json={})
    assert r.status_code == 403
```

Generating real signed tokens in these tests proves the full security wiring (algorithm pinning, expiry, scopes) rather than only the business logic that sits behind an overridden user.

### Reference: testing APIs

| API | One-line usage |
|---|---|
| `TestClient(app, raise_server_exceptions=False)` | Get a 500 response instead of a raised exception |
| `client.websocket_connect("/ws")` | Context manager for WebSocket tests (`send_json`, `receive_json`) |
| `client.stream("GET", url)` | Consume streaming and SSE responses incrementally |
| `httpx.ASGITransport(app=app, raise_app_exceptions=False)` | In-process transport for async clients |
| `asgi_lifespan.LifespanManager(app)` | Run lifespan around an `AsyncClient` |
| `httpx.MockTransport(handler)` | Fake outbound HTTP at the transport layer |
| `pytest.mark.anyio` / `asyncio_mode = "auto"` | Run async tests without per-test decorators |
| `monkeypatch.setenv` / `setattr` | Change environment or module attributes for one test |
| `time_machine.travel("2026-03-01 12:00", tick=False)` | Freeze time for token expiry and scheduling tests |
| `caplog` | Assert on log records, for example that a secret was redacted |
| `pytest --cov=app --cov-fail-under=85` | Coverage gate in CI |
| `schemathesis run` / `st.from_dict` | Fuzz endpoints against the OpenAPI schema |

### How it works internally

`TestClient` subclasses `httpx.Client` and plugs in `_TestClientTransport`, which converts each request to an ASGI `scope`, then runs the app through `anyio.from_thread.start_blocking_portal`. The portal is a background thread with its own event loop; this is why `async def` endpoints work in sync tests, and why objects created in the test thread (an `AsyncEngine`, an `AsyncClient`) can be bound to a different loop than the app uses, producing `attached to a different loop` errors. With `with TestClient(app)`, the portal stays alive for the whole block, so lifespan startup runs once and a single loop serves all calls, matching production.

`httpx.AsyncClient(transport=ASGITransport(app))` instead runs the app in the **test's** loop, so async fixtures and the app share it. It builds the scope, drives `receive` with the request body, and collects `send` events into a response; unlike a server it does not run lifespan, does not stream the body incrementally for the client, and does not enforce timeouts.

```mermaid
flowchart LR
    T["Sync test"] --> TC["TestClient"]
    TC --> P["Blocking portal thread with loop"]
    P --> A["ASGI app"]
    T2["Async test"] --> AC["AsyncClient with ASGITransport"]
    AC --> L["Test event loop"]
    L --> A
```

### Production recipes

- **SQL Server in CI**: use the `mcr.microsoft.com/mssql/server:2022-latest` container (`ACCEPT_EULA=Y`, `MSSQL_SA_PASSWORD`), started once per pipeline run via Testcontainers (`testcontainers.mssql.SqlServerContainer`) or an Azure DevOps/GitHub Actions service container. Run `alembic upgrade head` in a session fixture, then isolate each test with a savepoint-based rollback as in this chapter. Expect 15 to 30 seconds of startup, so keep it session-scoped.
- **Redis**: use `fakeredis.aioredis.FakeRedis` for unit-level tests and a real `redis:7` service container for the integration tier, because Lua scripts, pub/sub, and eviction behavior differ in fakes.
- **Azure SDK clients**: wrap `BlobServiceClient` behind your own interface and inject a fake; for integration use the Azurite emulator container.
- **Pipeline layout**: stage 1 `ruff` + `mypy` + unit and API tests with SQLite (under a minute); stage 2 integration tests with containers; stage 3 schemathesis and OpenAPI diff; stage 4 smoke tests against the deployed slot before swapping.
- **Parallelism**: `pytest-xdist -n auto` requires one database (or schema) per worker, for example suffixing the database name with `worker_id`.

### Common errors and fixes

| Message | Cause | Fix |
|---|---|---|
| `RuntimeError: Task ... got Future ... attached to a different loop` | Async resource created in one loop, used in another | Create it inside the same loop (async fixture) and set `asyncio_default_fixture_loop_scope` consistently |
| `fixture 'client' not found` / `async def functions are not natively supported` | Missing plugin or mode | Install `pytest-asyncio` and set `asyncio_mode = "auto"` |
| `sqlite3.OperationalError: no such table` | In-memory SQLite gives each connection its own database | Use `StaticPool` or a shared-cache URI |
| `AssertionError: assert 307 == 200` | Trailing-slash redirect followed by TestClient | Request the exact declared path |
| `httpx.ConnectError` in a test | An outbound call was not mocked | Add a `MockTransport` override; block sockets with `pytest-socket` |
| Override works alone but not in the suite | Another test failed to clear `dependency_overrides` | Use an autouse fixture that always clears |
| `DeprecationWarning: The 'app' shortcut is now deprecated` | `AsyncClient(app=app)` in newer httpx | Use `transport=ASGITransport(app=app)` |

### Senior interview angles

- **What do you mock?** Only at process boundaries you do not own (HTTP, queues, clocks); mocking your own repositories hides integration bugs, so keep a few tests that go through real SQL.
- **Test pyramid trade-offs**: why API tests with in-memory fakes are fast but can miss dialect issues, and how a containerized tier closes that gap.
- **Flaky tests**: shared global state (`ITEMS` dict, `dependency_overrides`), time, ordering, and event-loop leakage are the usual causes; show the fixtures that remove each.
- **Contract testing**: producer-side snapshot diffs versus consumer-driven Pact; which catches a removed field versus a changed semantic.
- **Mutation and property testing**: mention `mutmut` to check test strength and Hypothesis for validators with many edge cases.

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

Q: How can you test your code's handling of an upstream service timing out without any network access?
- [ ] Call the real service with a tiny timeout
- [x] Inject an httpx client with MockTransport whose handler raises httpx.ReadTimeout
- [ ] Lower the OpenAPI schema timeout
Why: A mocked transport simulates failure modes deterministically at the HTTP boundary while the rest of the code runs for real.

Q: Why can a sync `TestClient` test hit "attached to a different loop" errors with an async engine created in the test?
- [ ] TestClient is not ASGI
- [x] TestClient runs the app on a separate portal thread with its own event loop, so loop-bound objects cross loops
- [ ] Async engines cannot be reused after a commit
Why: Async resources are bound to the loop they were created in, and TestClient's background loop differs from the test thread's.
