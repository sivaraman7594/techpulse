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

Keep all configuration in one typed `Settings` class (chapter 13) in `core/config.py`, read from environment variables. Inject it with `Depends(get_settings)` or pass explicit values into factories. Avoid reading `os.environ` anywhere else, and avoid module-level code that needs configuration at import time, because it makes tests and tooling (Alembic, documentation generation) harder.

## Testing payoff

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
