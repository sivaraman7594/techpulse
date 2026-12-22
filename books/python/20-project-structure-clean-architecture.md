<!-- part: FastAPI in production -->
# Project Structure and Clean Architecture
> Separating transport, business logic, and persistence into layers with inward-pointing dependencies keeps a FastAPI codebase testable and changeable as it grows.

## Why structure matters

A tutorial app puts routes, SQL, and business rules in one file. That works until a rule changes in three places, a test needs a database to check a discount calculation, or you want to swap SQL Server for another store. Structure is the tool that keeps change local.

The guiding idea, shared by Clean, Hexagonal, and Onion architectures, is the **dependency rule**: source code dependencies point inward, toward the business rules. The domain knows nothing about FastAPI, SQLAlchemy, or HTTP. Outer layers adapt to it.

## The layers

```mermaid
flowchart TD
    Client["HTTP clients"] --> Api["API layer: routers, schemas, dependencies"]
    Api --> Svc["Service layer: use cases and business rules"]
    Svc --> Dom["Domain: entities and domain errors"]
    Svc --> Repo["Repository interfaces"]
    Infra["Infrastructure: SQLAlchemy repos, email, queues"] --> Repo
    Infra --> Db[("Database")]
    Infra --> Ext["External services"]
```

| Layer | Responsibility | May import | Must not import |
|---|---|---|---|
| API (presentation) | Routing, request/response schemas, status codes, auth wiring | services, schemas | SQLAlchemy sessions directly, SQL |
| Service (application) | Use cases, orchestration, transactions, business rules | domain, repository protocols | FastAPI, `Request`, `HTTPException` |
| Domain | Entities, value objects, domain exceptions | standard library | everything else |
| Infrastructure | DB models, repository implementations, external clients | domain, services' interfaces | API layer |

Terminology note: some teams keep ORM models and domain entities separate and map between them; others let SQLAlchemy models serve as entities for simplicity. The pragmatic middle path for most FastAPI services is: ORM models in infrastructure, Pydantic schemas in the API, and plain dataclasses or ORM objects returned across the service boundary. Pay for extra mapping only when the domain is genuinely complex.

## Layered versus feature folders

There are two common ways to lay out files.

**By layer** (everything of one type together):

```text
app/
  routers/    users.py  orders.py
  services/   users.py  orders.py
  repositories/
  models/
  schemas/
```

**By feature** (everything for one capability together), which scales better because a change usually touches one feature:

```text
app/
  main.py
  core/
    config.py
    database.py
    security.py
    errors.py
  features/
    users/
      router.py
      schemas.py
      models.py
      repository.py
      service.py
      dependencies.py
    orders/
      router.py
      schemas.py
      models.py
      repository.py
      service.py
      dependencies.py
  shared/
    pagination.py
    logging.py
tests/
  features/
    orders/
      test_service.py
      test_api.py
migrations/
pyproject.toml
Dockerfile
```

Within each feature the layers still exist as modules. Features should talk to each other through service interfaces, not by importing each other's repositories, otherwise you rebuild a tangled layered monolith. Cross-cutting infrastructure (config, database engine, auth, logging) lives in `core/`.

```mermaid
flowchart LR
    Main["main.py"] --> Users["features/users"]
    Main --> Orders["features/orders"]
    Orders -->|"calls UserService"| Users
    Users --> Core["core: config, db, security"]
    Orders --> Core
```

## A feature end to end

Domain error and schemas:

```python
# features/orders/schemas.py
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class OrderCreate(BaseModel):
    customer_id: int
    sku: str
    quantity: int = Field(gt=0)


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    customer_id: int
    sku: str
    quantity: int
    total: Decimal
```

Repository contract and implementation:

```python
# features/orders/repository.py
from typing import Protocol

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from features.orders.models import Order


class OrderRepository(Protocol):
    async def get(self, order_id: int) -> Order | None: ...
    def add(self, order: Order) -> None: ...


class SqlOrderRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get(self, order_id: int) -> Order | None:
        return await self._session.get(Order, order_id)

    def add(self, order: Order) -> None:
        self._session.add(order)

    async def for_customer(self, customer_id: int) -> list[Order]:
        rows = await self._session.scalars(select(Order).where(Order.customer_id == customer_id))
        return list(rows)
```

Service with business rules and no HTTP knowledge:

```python
# features/orders/service.py
from decimal import Decimal

from sqlalchemy.ext.asyncio import AsyncSession

from core.errors import NotFoundError, ValidationFailed
from features.orders.models import Order
from features.orders.repository import OrderRepository
from features.orders.schemas import OrderCreate

PRICES = {"A1": Decimal("9.99"), "B2": Decimal("24.50")}


class OrderService:
    def __init__(self, repo: OrderRepository, session: AsyncSession) -> None:
        self._repo = repo
        self._session = session          # owns the transaction boundary

    async def place(self, data: OrderCreate) -> Order:
        price = PRICES.get(data.sku)
        if price is None:
            raise ValidationFailed(f"Unknown SKU {data.sku}")
        total = price * data.quantity
        if data.quantity >= 10:
            total *= Decimal("0.90")        # bulk discount rule lives here
        order = Order(customer_id=data.customer_id, sku=data.sku,
                      quantity=data.quantity, total=total)
        self._repo.add(order)
        await self._session.commit()
        await self._session.refresh(order)
        return order

    async def get(self, order_id: int) -> Order:
        order = await self._repo.get(order_id)
        if order is None:
            raise NotFoundError(f"Order {order_id} not found")
        return order
```

Wiring through dependencies, and a thin router:

```python
# features/orders/dependencies.py
from typing import Annotated

from fastapi import Depends

from core.database import SessionDep
from features.orders.repository import SqlOrderRepository
from features.orders.service import OrderService


def get_order_service(session: SessionDep) -> OrderService:
    return OrderService(SqlOrderRepository(session), session)


OrderServiceDep = Annotated[OrderService, Depends(get_order_service)]
```

```python
# features/orders/router.py
from fastapi import APIRouter

from features.orders.dependencies import OrderServiceDep
from features.orders.schemas import OrderCreate, OrderOut

router = APIRouter(prefix="/orders", tags=["orders"])


@router.post("/", response_model=OrderOut, status_code=201)
async def place_order(payload: OrderCreate, service: OrderServiceDep):
    return await service.place(payload)


@router.get("/{order_id}", response_model=OrderOut)
async def get_order(order_id: int, service: OrderServiceDep):
    return await service.get(order_id)
```

```python
# main.py
from contextlib import asynccontextmanager

from fastapi import FastAPI

from core.config import get_settings
from core.database import engine
from core.errors import register_error_handlers
from features.orders.router import router as orders_router
from features.users.router import router as users_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    await engine.dispose()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title=settings.app_name, lifespan=lifespan)
    register_error_handlers(app)
    app.include_router(users_router)
    app.include_router(orders_router)
    return app


app = create_app()
```

An **app factory** (`create_app`) makes it easy to build the application with different settings in tests. The error handlers from chapter 18 translate `NotFoundError` to 404 and `ValidationFailed` to 422 in one place, so the router has no `try/except`.

```mermaid
sequenceDiagram
    participant C as Client
    participant R as Router
    participant S as OrderService
    participant Rp as OrderRepository
    participant D as Database
    C->>R: POST /orders
    R->>S: place(payload)
    S->>S: apply pricing and discount rules
    S->>Rp: add(order)
    S->>D: commit via session
    S-->>R: Order
    R-->>C: 201 OrderOut
```

## Configuration

**How it flows — from environment to code**

```mermaid
flowchart LR
  A[".env file / real env vars<br/>DATABASE_URL, SECRET_KEY"]:::input --> B["Settings(BaseSettings)<br/>read and validate once"]:::logic
  B --> C{"valid?"}:::logic
  C -->|no| D["App fails at startup<br/>clear error, not at 3am"]:::warn
  C -->|yes| E["get_settings()<br/>lru_cache, one shared object"]:::data
  E --> F["Depends(get_settings)<br/>injected where needed"]:::step
  F --> G["Database, auth and clients<br/>configured from settings"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Configuration comes from the environment, is validated once, and is passed in rather than read from scattered global lookups. A missing setting stops the app at boot.


Keep all configuration in one typed `Settings` class (chapter 13) in `core/config.py`, read from environment variables. Inject it with `Depends(get_settings)` or pass explicit values into factories. Avoid reading `os.environ` anywhere else, and avoid module-level code that needs configuration at import time, because it makes tests and tooling (Alembic, documentation generation) harder.

## Testing payoff

**How it flows — the same service in production and in a test**

```mermaid
flowchart LR
  A["OrderService<br/>depends on an OrderRepo interface"]:::logic --> B{"which repo is injected?"}:::logic
  B -->|production| C["SqlOrderRepo<br/>real database"]:::data
  B -->|unit test| D["FakeOrderRepo<br/>dict in memory"]:::data
  C --> E["Slow, needs infrastructure"]:::step
  D --> F["Instant, no database"]:::output
  F --> G["Test asserts business rules only<br/>discount, stock, totals"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Because the service depends on an abstraction, tests hand it a fake and check pure business logic in milliseconds. Only a few integration tests need the real database.


Because the service takes a repository protocol, a unit test can pass an in-memory fake with no database:

```python
class FakeRepo:
    def __init__(self):
        self.items = []

    async def get(self, order_id):
        return next((o for o in self.items if o.id == order_id), None)

    def add(self, order):
        self.items.append(order)
```

Test pricing rules at millisecond speed with the fake, then cover SQL behavior in a smaller set of integration tests against a real database (chapter 19).

## Best practices

- Keep routers thin: validate, call one service method, return.
- Put business rules in services or domain objects, never in routers or SQL.
- Define repository interfaces as `Protocol` classes where you need substitutability.
- Decide who owns the transaction (usually the service) and apply it consistently.
- Organize by feature once the app has more than a handful of routes.
- Raise domain errors; translate them in exception handlers.
- Enforce import direction with a linter such as `import-linter`.
- Use dependency aliases (`OrderServiceDep`) to keep signatures short.

## Common mistakes

- Over-engineering: building interfaces, mappers, and factories for a CRUD app with no real rules. Start simple and add layers when pain appears.
- Letting routers talk to the session and run queries.
- Returning ORM models directly as the public contract.
- Circular imports between features; extract shared code into `core` or `shared`.
- A giant `utils.py` that every layer imports.
- Services that import `HTTPException` or `Request`.

## Going deeper

### The missing core modules: database, errors, and config

The feature example imports `core.database`, `core.errors`, and `core.config` without showing them. Here are working versions, so the orders feature runs end to end.

```python
# core/config.py
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="APP_", env_file=".env", extra="ignore")
    app_name: str = "Orders API"
    database_url: str = "sqlite+aiosqlite:///./orders.db"
    pool_size: int = 10


@lru_cache
def get_settings() -> Settings:
    return Settings()
```

```python
# core/database.py
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from core.config import get_settings


class Base(DeclarativeBase):
    pass


_settings = get_settings()
engine = create_async_engine(_settings.database_url, pool_pre_ping=True)
SessionFactory = async_sessionmaker(engine, expire_on_commit=False)


async def get_session() -> AsyncIterator[AsyncSession]:
    async with SessionFactory() as session:
        yield session


SessionDep = Annotated[AsyncSession, Depends(get_session)]
```

```python
# core/errors.py
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


class AppError(Exception):
    status_code = 400
    code = "app_error"


class NotFoundError(AppError):
    status_code, code = 404, "not_found"


class ValidationFailed(AppError):
    status_code, code = 422, "business_rule_violation"


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle(request: Request, exc: AppError):
        return JSONResponse(status_code=exc.status_code, content={"code": exc.code, "message": str(exc)})
```

```bash
curl -s -X POST localhost:8000/orders/ -H "Content-Type: application/json" \
  -d '{"customer_id":7,"sku":"A1","quantity":12}'
# {"id":1,"customer_id":7,"sku":"A1","quantity":12,"total":"107.89"}      (12 x 9.99 x 0.90)

curl -s -X POST localhost:8000/orders/ -H "Content-Type: application/json" \
  -d '{"customer_id":7,"sku":"ZZ","quantity":1}'
# {"code":"business_rule_violation","message":"Unknown SKU ZZ"}
```

### Unit of work, transactional outbox, and a service test with a fake

**How it flows — a unit of work with an outbox**

```mermaid
flowchart LR
  A["async with uow<br/>begin transaction"]:::input --> B["uow.orders.add(order)<br/>repositories share one session"]:::step
  B --> C["uow.outbox.add(OrderCreated)<br/>event row, same transaction"]:::data
  C --> D{"block finished without error?"}:::logic
  D -->|yes| E["commit<br/>order and event saved together"]:::output
  D -->|no| F["rollback<br/>neither is saved"]:::warn
  E --> G["Relay process reads outbox<br/>publishes to the broker"]:::step
  G --> H["Mark event as sent"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The unit of work makes several repository changes succeed or fail together. Writing the event into an outbox table in the same transaction guarantees that a saved order always has its event published eventually.


When one use case writes to several repositories, or must publish an event only if the write succeeds, make the transaction boundary explicit and write the event to an **outbox table** in the same transaction. A separate relay publishes it (for example to Azure Service Bus), avoiding the classic "committed but message lost" dual-write bug.

```python
# core/uow.py
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from features.orders.repository import SqlOrderRepository
from features.outbox.repository import SqlOutboxRepository


class UnitOfWork:
    def __init__(self, factory: async_sessionmaker[AsyncSession]):
        self._factory = factory

    async def __aenter__(self) -> "UnitOfWork":
        self.session = self._factory()
        self.orders = SqlOrderRepository(self.session)
        self.outbox = SqlOutboxRepository(self.session)
        return self

    async def __aexit__(self, exc_type, exc, tb) -> None:
        if exc_type:
            await self.session.rollback()
        await self.session.close()

    async def commit(self) -> None:
        await self.session.commit()
```

```python
# features/orders/use_cases.py
async def place_order(uow, data):
    async with uow:
        order = build_order(data)             # pure function with the pricing rules
        uow.orders.add(order)
        await uow.session.flush()             # primary key assigned
        uow.outbox.add("order.placed", {"order_id": order.id, "total": str(order.total)})
        await uow.commit()                    # order and event commit atomically
        return order
```

```python
# tests/test_place_order.py
import pytest

from features.orders.use_cases import place_order


class FakeOrders:
    def __init__(self): self.rows = []
    def add(self, o): o.id = len(self.rows) + 1; self.rows.append(o)


class FakeOutbox:
    def __init__(self): self.events = []
    def add(self, topic, payload): self.events.append((topic, payload))


class FakeSession:
    async def flush(self): ...


class FakeUow:
    def __init__(self):
        self.orders, self.outbox, self.session, self.committed = FakeOrders(), FakeOutbox(), FakeSession(), False
    async def __aenter__(self): return self
    async def __aexit__(self, *a): ...
    async def commit(self): self.committed = True


@pytest.mark.anyio
async def test_bulk_discount_and_event():
    uow = FakeUow()
    order = await place_order(uow, type("D", (), {"customer_id": 1, "sku": "A1", "quantity": 10})())
    assert str(order.total) == "89.91" and uow.committed
    assert uow.outbox.events[0][0] == "order.placed"
```

### Reference: structure and tooling

| Tool or construct | One-line usage |
|---|---|
| `typing.Protocol` | Structural interface: a class satisfies it by shape, no inheritance needed |
| `abc.ABC` | Nominal interface; use when you want enforcement at instantiation |
| `dataclass(frozen=True, slots=True)` | Immutable value objects in the domain layer |
| `import-linter` (`lint-imports`) | Fail CI when a forbidden layer import appears |
| `pydantic.TypeAdapter` | Convert ORM objects to DTOs without new classes |
| `app.state` / `Depends` | Where singletons (engine) versus request-scoped objects (session, service) live |
| `FastAPI(openapi_url=..., root_path="/api")` | Mount behind a path-prefixing gateway |
| `generate_unique_id_function` | Stable operation ids for generated clients (`orders_place_order`) |
| `pyproject.toml` `[tool.ruff]` / `[tool.mypy]` | Lint and type-check gates, with `strict = true` for core and domain |
| `alembic` multi-feature metadata | Import every `models.py` in `migrations/env.py` so autogenerate sees all tables |

An `import-linter` contract that enforces the dependency rule:

```text
[importlinter]
root_package = app

[importlinter:contract:layers]
name = Inner layers must not import outer layers
type = layers
layers =
    app.features.orders.router
    app.features.orders.service
    app.features.orders.domain
```

### How it works internally

Nothing in FastAPI knows about layers; the structure is enforced by Python imports and by *where* you resolve dependencies. `Depends(get_order_service)` is resolved per request by `solve_dependencies`, which means the object graph (session, repository, service) is rebuilt for every request. Because each constructor is cheap (they only store references), this costs microseconds, while the expensive singletons (engine, Redis client, HTTP client) live in `lifespan` and `app.state`. A `Protocol` is erased at runtime: `OrderRepository` is only checked by static tools such as mypy, so a fake with the right methods works without registration, which is why plain classes suffice as test doubles.

Circular imports are the usual failure of feature folders. They occur because Python executes module bodies at import time: `features.orders.service` importing `features.users.service` while the latter imports the former fails with `ImportError: cannot import name ... (most likely due to a circular import)`. Break cycles by depending on a `Protocol` defined in the consumer, importing lazily inside a function, or moving shared types to `shared/`.

```mermaid
flowchart TD
    Lifespan["lifespan: build engine, Redis, HTTP client"] --> State["app.state singletons"]
    Req["Per request"] --> Solve["solve_dependencies"]
    Solve --> Sess["get_session"]
    Sess --> Repo["Repository(session)"]
    Repo --> Svc["Service(repo, session)"]
    State --> Sess
    Svc --> Router["Router endpoint"]
```

### Production recipes

- **Modular monolith first**: keep each feature behind a service interface and its own tables prefix or schema (`orders.`, `users.` schemas in SQL Server). If a feature later becomes a service, the boundary already exists.
- **Outbox relay on Azure**: a background worker (a Container Apps job or a Function with a timer) selects unpublished rows `WITH (UPDLOCK, READPAST)`, publishes to Service Bus with `message_id` set to the outbox id (duplicate detection), then marks them sent. Consumers must stay idempotent.
- **Configuration per environment**: one image, `APP_*` variables from Container Apps secrets and Key Vault references; no `if environment == "prod"` branching inside services.
- **API versioning**: `app/api/v1/` and `v2/` packages that translate schemas and call the same services.
- **Monorepo packages**: extract `core` into an internal package when two services share it, versioned through your private Azure Artifacts feed.

### Common errors and fixes

| Message | Cause | Fix |
|---|---|---|
| `ImportError: cannot import name 'X' from partially initialized module` | Circular import between features | Depend on a Protocol, lazy import, or move shared code |
| `sqlalchemy.exc.InvalidRequestError: When initializing mapper ... expression 'Customer' failed to locate a name` | Related model module never imported | Import all `models.py` in one place before first use |
| `sqlalchemy.exc.MissingGreenlet` in a service | Service returns ORM object, router lazy-loads a relationship | Eager load in the repository method |
| `TypeError: Protocol ... cannot be instantiated` | Instantiated the Protocol instead of the implementation | Wire the concrete class in the dependency |
| `ValidationError` on `OrderOut` with `from_attributes` | Missing `from_attributes=True` or attribute name mismatch | Add the config or rename the field |
| Two commits in one request | Both service and dependency commit | Pick one owner of the transaction |

### Senior interview angles

- **"Is this over-engineered?"** Defend the layers with a concrete change they make cheap (swap pricing rules, replace the queue) and admit when a CRUD feature should skip the service and repository.
- **Entity versus DTO versus ORM model**: three responsibilities (rules, contract, storage); discuss when merging them is acceptable and the cost of coupling API shape to table shape.
- **Where does validation belong?** Shape and format in Pydantic at the edge; invariants that depend on state (stock available, duplicate email) in the service; constraints as a last line of defense in the database (unique index) with the `IntegrityError` mapped to 409.
- **Distributed consistency**: outbox, idempotency keys, and sagas instead of two-phase commit.
- **Testing seams**: which boundaries get fakes (repository protocols, clock, message bus) and which get real infrastructure.

## Key points
- The dependency rule: inner layers (domain, services) never import outer layers (API, infrastructure).
- Layers: API for transport, services for use cases, repositories for persistence, domain for core concepts.
- Feature folders scale better than layer folders because changes stay local.
- Routers stay thin; services hold business rules and own transaction boundaries.
- Repository protocols let tests substitute fakes without a database.
- An app factory plus typed settings makes configuration and testing straightforward.
- Domain exceptions are translated to HTTP in one handler module.
- Do not add abstraction until complexity justifies it.

## Quiz
Q: What does the dependency rule state?
- [ ] Outer layers may be imported by the domain
- [x] Source code dependencies point inward toward business rules
- [ ] Every class needs an interface
Why: Inner layers stay independent of frameworks so they are easy to test and change.

Q: Which layer should decide the commit boundary of a business operation?
- [ ] The router
- [x] The service layer
- [ ] The Pydantic schema
Why: A use case may involve several repositories, so the service owns the transaction.

Q: Why use an app factory such as `create_app()`?
- [ ] FastAPI requires it
- [x] It builds the app with chosen settings, which simplifies testing and tooling
- [ ] It speeds up routing
Why: A factory avoids import-time global state and lets tests create differently configured apps.

Q: What is the main advantage of feature folders over layer folders?
- [ ] They remove the need for services
- [ ] They make imports circular
- [x] Code that changes together lives together
Why: Most changes touch one feature, so grouping by feature keeps edits local.

Q: What problem does the transactional outbox pattern solve?
- [ ] Slow database queries
- [x] Losing events when a database commit succeeds but publishing to the broker fails
- [ ] Circular imports between features
Why: Writing the event row in the same transaction as the data makes the change and its event atomic, with a relay publishing it later.

Q: Why can a test double satisfy a `Protocol`-typed repository without inheriting from it?
- [ ] Protocols are checked at runtime by FastAPI
- [x] Protocols use structural typing, so any class with matching methods conforms
- [ ] FastAPI registers fakes automatically
Why: A Protocol describes required shape for static type checkers and is erased at runtime, so duck-typed fakes work.
