<!-- part: FastAPI -->
# Databases with SQLAlchemy 2.0
> SQLAlchemy 2.0 with a session per request, a thin repository layer, Alembic migrations, and a tuned connection pool gives FastAPI a reliable data layer, including on SQL Server.

## Engine, session, and the 2.0 style

SQLAlchemy has two layers: **Core** (SQL expressions, engines, connections) and the **ORM** (mapped classes and the `Session` unit of work). Version 2.0 unified the query API around `select()` and typed mappings.

- The **Engine** owns the connection pool and dialect. Create one per process.
- A **Session** is a short-lived unit of work: it tracks objects, issues SQL on `flush`, and commits a transaction. It is not thread-safe or task-safe; use one per request.
- A **sessionmaker** is a factory that creates sessions with consistent settings.

Declarative models use `Mapped[...]` and `mapped_column`:

```python
from datetime import datetime

from sqlalchemy import ForeignKey, String, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Author(Base):
    __tablename__ = "authors"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), index=True)
    books: Mapped[list["Book"]] = relationship(back_populates="author")


class Book(Base):
    __tablename__ = "books"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    author_id: Mapped[int] = mapped_column(ForeignKey("authors.id"))
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    author: Mapped[Author] = relationship(back_populates="books")
```

```mermaid
erDiagram
    AUTHORS ||--o{ BOOKS : writes
    AUTHORS {
        int id PK
        string name
    }
    BOOKS {
        int id PK
        string title
        int author_id FK
        datetime created_at
    }
```

## Session per request (async)

Async SQLAlchemy uses `create_async_engine` and `AsyncSession` with an async driver (`asyncpg`, `aiosqlite`, `aioodbc`/`mssql+aioodbc`).

```python
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import selectinload

from models import Author, Base, Book   # the models above

engine = create_async_engine(
    "sqlite+aiosqlite:///./library.db", echo=False, pool_pre_ping=True
)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def get_session() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session


SessionDep = Annotated[AsyncSession, Depends(get_session)]


class BookOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str


class AuthorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    books: list[BookOut] = []


app = FastAPI()


@app.get("/authors/{author_id}", response_model=AuthorOut)
async def get_author(author_id: int, session: SessionDep):
    stmt = select(Author).where(Author.id == author_id).options(selectinload(Author.books))
    author = (await session.execute(stmt)).scalar_one_or_none()
    if author is None:
        raise HTTPException(status_code=404, detail="Author not found")
    return author
```

Critical async rules:

- Set `expire_on_commit=False`; otherwise attributes expire after commit and the next access would trigger an implicit lazy load, which fails in async code.
- Lazy loading does not work in async. Load relationships eagerly with `selectinload`, `joinedload`, or `subqueryload`, or the serializer will raise `MissingGreenlet`.
- Use `await session.execute(select(...))`, then `.scalars()`, `.scalar_one()`, or `.scalar_one_or_none()`.

For a **sync** stack, use `create_engine`, `sessionmaker`, a `def` dependency, and plain `def` endpoints. FastAPI runs them in the threadpool. Sync SQLAlchemy is perfectly good and often simpler; choose async when you want many concurrent slow queries without a large thread count.

```mermaid
sequenceDiagram
    participant C as Client
    participant F as FastAPI
    participant D as get_session
    participant S as AsyncSession
    participant DB as Database
    C->>F: GET /authors/1
    F->>D: resolve dependency
    D->>S: open session
    F->>S: execute select
    S->>DB: SQL via pooled connection
    DB-->>S: rows
    S-->>F: Author object
    F-->>C: JSON
    D->>S: close, connection returns to pool
```

Transaction strategy: either commit explicitly in the service layer (`await session.commit()`), or use `async with session.begin():` blocks so the commit and rollback are automatic. Avoid committing inside the dependency after `yield` when failures need to reach the client, because the response may already be underway.

## Repository pattern

**How it flows — a request through the repository**

```mermaid
flowchart LR
  A["Route handler<br/>GET /users/7"]:::input --> B["Service<br/>business rules"]:::step
  B --> C["UserRepository.get(7)<br/>no SQL in the service"]:::logic
  C --> D["select(User).where(User.id == 7)<br/>await session.execute"]:::step
  D --> E[("Database")]:::data
  E --> F["User ORM object or None"]:::data
  F --> G{"found?"}:::logic
  G -->|no| H["Service raises NotFound<br/>handler maps to 404"]:::warn
  G -->|yes| I["Schema returned as JSON"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The repository is the only place that knows how data is fetched, so services stay free of SQL and are easy to test with a fake. Swapping the database touches one layer.


A repository hides query details behind domain-oriented methods. Services depend on the repository, and tests can substitute a fake.

```python
from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models import Book


class BookRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get(self, book_id: int) -> Book | None:
        return await self.session.get(Book, book_id)

    async def list_by_author(self, author_id: int, *, limit: int = 50, offset: int = 0) -> Sequence[Book]:
        stmt = (
            select(Book)
            .where(Book.author_id == author_id)
            .order_by(Book.id)
            .limit(limit)
            .offset(offset)
        )
        return (await self.session.scalars(stmt)).all()

    def add(self, book: Book) -> None:
        self.session.add(book)

    async def delete(self, book: Book) -> None:
        await self.session.delete(book)
```

The repository does not commit. The service (or a unit-of-work wrapper) owns the transaction boundary, so several repositories can take part in one transaction. Do not wrap every ORM call in a repository by reflex; add it when it removes duplication or isolates a seam you want to test.

## Alembic migrations

Alembic tracks schema changes as versioned scripts.

```text
pip install alembic
alembic init -t async migrations
```

In `migrations/env.py`, import your `Base` and set `target_metadata = Base.metadata`, and read the database URL from your settings rather than hard-coding it in `alembic.ini`. Then:

```text
alembic revision --autogenerate -m "create authors and books"
alembic upgrade head
alembic downgrade -1
alembic history
```

```mermaid
flowchart LR
    Models["Edit ORM models"] --> Auto["alembic revision --autogenerate"]
    Auto --> Review["Review the script by hand"]
    Review --> Commit["Commit to source control"]
    Commit --> Upgrade["alembic upgrade head in CI/CD"]
    Upgrade --> Db[("Database")]
```

Autogenerate compares metadata to the live schema; it misses renames (it sees drop plus add), some constraint changes, and data migrations, so always review the script. Run migrations as a deployment step before new code starts, not at application import time, and make destructive changes in two phases (add new column and backfill, deploy, then drop the old one) for zero-downtime releases.

## SQL Server via pyodbc and aioodbc

**How it flows — from async code to SQL Server**

```mermaid
flowchart LR
  A["await session.execute(stmt)<br/>SQLAlchemy async"]:::input --> B["mssql+aioodbc dialect<br/>builds T-SQL"]:::logic
  B --> C["aioodbc<br/>runs pyodbc calls in a thread"]:::step
  C --> D["pyodbc<br/>Python ODBC bindings"]:::step
  D --> E["ODBC Driver 18 for SQL Server<br/>native client library"]:::step
  E --> F[("SQL Server<br/>TLS on port 1433")]:::data
  F --> G["Rows back up the same chain"]:::output
  E -.-> H["Driver not installed<br/>Data source name not found"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
ODBC is a blocking C interface, so the async layer wraps it in worker threads. The Microsoft ODBC driver must be installed on the host or container image for any of this to connect.


For Azure SQL or SQL Server, install Microsoft's ODBC Driver 18 on the host (the Docker image needs it) and the Python packages.

```python
from urllib.parse import quote_plus

from sqlalchemy import create_engine
from sqlalchemy.ext.asyncio import create_async_engine

odbc = (
    "Driver={ODBC Driver 18 for SQL Server};"
    "Server=tcp:myserver.database.windows.net,1433;"
    "Database=appdb;Uid=appuser;Pwd=change-me;"
    "Encrypt=yes;TrustServerCertificate=no;Connection Timeout=30;"
)

sync_engine = create_engine(
    f"mssql+pyodbc:///?odbc_connect={quote_plus(odbc)}",
    pool_size=10,
    max_overflow=5,
    pool_pre_ping=True,
    pool_recycle=1800,
    fast_executemany=True,
)

async_engine = create_async_engine(
    f"mssql+aioodbc:///?odbc_connect={quote_plus(odbc)}",
    pool_size=10,
    max_overflow=5,
    pool_pre_ping=True,
    pool_recycle=1800,
)
```

SQL Server specifics:

- Use `fast_executemany=True` for bulk inserts with pyodbc.
- Prefer managed identity or Entra authentication in Azure over passwords (chapter 17 and 22); with ODBC 18 use `Authentication=ActiveDirectoryMsi`.
- `OFFSET ... FETCH` pagination requires an `ORDER BY`; always specify one.
- Azure SQL serverless may pause; keep `pool_pre_ping=True` and a generous connection timeout so the first request after a pause recovers.
- `aioodbc` runs pyodbc calls in its own threads, so it is not truly non-blocking at the driver level, but it keeps the event loop free.

## Connection pooling

**How it flows — checking out a pooled connection**

```mermaid
flowchart LR
  A["Request needs the database<br/>session executes a query"]:::input --> B{"idle connection in pool?"}:::logic
  B -->|yes| C["Check out connection<br/>pool_pre_ping tests it"]:::step
  B -->|no| D{"open connections below pool_size + max_overflow?"}:::logic
  D -->|yes| E["Open a new connection"]:::step
  D -->|no| F["Wait up to pool_timeout"]:::warn
  F -->|timeout| G["TimeoutError<br/>pool exhausted"]:::warn
  C --> H["Run SQL"]:::data
  E --> H
  H --> I["Session closes<br/>connection returned to pool"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Opening a database connection is slow, so the engine keeps a pool and lends connections out. The pool size caps concurrent queries, and leaked sessions show up as timeouts waiting for a free connection.


Each process holds its own pool. `pool_size` connections stay open, and up to `max_overflow` more are created under burst. Further requests wait up to `pool_timeout` seconds (default 30) and then raise `TimeoutError`.

Capacity rule: total connections = workers x instances x (pool_size + max_overflow). That product must stay below the database's connection limit. Four workers on three containers at 15 each is 180 connections, which can exhaust a small Azure SQL tier. Tune with:

- `pool_pre_ping=True` to detect dead connections after network drops.
- `pool_recycle` below the idle timeout of any firewall or load balancer in the path.
- `pool_size` close to expected concurrent queries, not expected concurrent users.

A session holds its connection only while a transaction is active, but a request that does slow non-database work while a transaction is open pins a connection. Keep transactions short.

## Best practices

- One engine per process, created at import or in lifespan; dispose it on shutdown (`await engine.dispose()`).
- One session per request, injected via `Depends`.
- Never return ORM objects past the API boundary without a response model.
- Use eager loading deliberately to avoid N+1 queries; log SQL with `echo=True` during development to spot them.
- Index foreign keys and filtered columns; verify with execution plans.
- Keep migrations in CI and test `upgrade` and `downgrade` on a scratch database.

## Common mistakes

- Sharing a global session between requests.
- Using `expire_on_commit=True` with async sessions.
- Relying on lazy loading in async endpoints.
- Calling `Base.metadata.create_all` in production instead of using migrations.
- Forgetting the connection arithmetic across workers and replicas.
- Running a sync driver inside `async def` endpoints.

## Going deeper

### A complete async CRUD service with keyset pagination and optimistic concurrency

This runs on SQLite as written; to target SQL Server change only `DATABASE_URL` (shown later). A `version` column implements optimistic concurrency, which maps onto SQL Server's `rowversion` in production.

```python
# catalog.py
from collections.abc import AsyncIterator
from decimal import Decimal
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Numeric, String, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

DATABASE_URL = "sqlite+aiosqlite:///./catalog.db"
engine = create_async_engine(DATABASE_URL, pool_pre_ping=True)
Session = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase): ...


class Product(Base):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(primary_key=True)
    sku: Mapped[str] = mapped_column(String(32), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    version: Mapped[int] = mapped_column(default=1)


class ProductIn(BaseModel):
    sku: str = Field(min_length=3, max_length=32)
    name: str
    price: Decimal = Field(gt=0, decimal_places=2)


class ProductOut(ProductIn):
    model_config = ConfigDict(from_attributes=True)
    id: int
    version: int


async def get_session() -> AsyncIterator[AsyncSession]:
    async with Session() as s:
        yield s


Db = Annotated[AsyncSession, Depends(get_session)]
app = FastAPI()


@app.on_event("startup")   # kept short for the demo; prefer lifespan in real code
async def init() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


@app.post("/products", response_model=ProductOut, status_code=201)
async def create(body: ProductIn, db: Db):
    p = Product(**body.model_dump())
    db.add(p)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409, "SKU already exists")
    return p


@app.get("/products", response_model=list[ProductOut])
async def page(db: Db, after: Annotated[int, Query(ge=0)] = 0, limit: Annotated[int, Query(le=100)] = 20):
    stmt = select(Product).where(Product.id > after).order_by(Product.id).limit(limit)
    return (await db.scalars(stmt)).all()


@app.put("/products/{pid}", response_model=ProductOut)
async def replace(pid: int, body: ProductIn, db: Db, response: Response,
                  if_match: Annotated[int, Header()]):
    result = await db.execute(
        update(Product).where(Product.id == pid, Product.version == if_match)
        .values(**body.model_dump(), version=Product.version + 1)
    )
    if result.rowcount == 0:
        exists = await db.get(Product, pid)
        raise HTTPException(404 if exists is None else 412,
                            "Not found" if exists is None else "Version mismatch")
    await db.commit()
    return await db.get(Product, pid, populate_existing=True)
```

```bash
curl -s -X POST localhost:8000/products -H "Content-Type: application/json" \
  -d '{"sku":"KB-100","name":"Keyboard","price":"49.90"}'
# {"sku":"KB-100","name":"Keyboard","price":"49.90","id":1,"version":1}

curl -s -X PUT localhost:8000/products/1 -H "If-Match: 7" -H "Content-Type: application/json" \
  -d '{"sku":"KB-100","name":"Keyboard v2","price":"54.00"}'
# 412 {"detail":"Version mismatch"}
```

Duplicate `sku` returns `409`. Keyset paging (`?after=20`) costs the same on page 10,000 as on page 1, whereas `OFFSET 200000` makes SQL Server read and discard 200,000 rows.

### Reference: SQLAlchemy 2.0 calls you will use

| API | One-line usage |
|---|---|
| `select(M).where(...).order_by(...)` | Build a query; execute with `await session.scalars(stmt)` |
| `session.get(M, pk, populate_existing=True)` | Primary key lookup via identity map; force refresh |
| `session.add_all([...])`, `await session.flush()` | Stage objects; send SQL without committing (gets identities) |
| `insert(M).values([...])`, `update(M)`, `delete(M)` | Bulk statements that bypass per-object tracking |
| `selectinload`, `joinedload`, `contains_eager` | Eager relationship loading strategies |
| `session.begin()` / `begin_nested()` | Transaction block / SAVEPOINT |
| `await session.refresh(obj)` | Reload an object's columns |
| `with_for_update(skip_locked=True)` | Row locks (`UPDLOCK, READPAST` on SQL Server) for queue-like tables |
| `engine.execution_options(isolation_level="SNAPSHOT")` | Per-engine or per-connection isolation |
| `await conn.run_sync(Base.metadata.create_all)` | Run sync-only DDL helpers inside an async connection |
| `event.listens_for(engine.sync_engine, "do_connect")` | Hook to inject tokens or tweak connection args |

### How it works internally

An `AsyncSession` is a thin proxy over a normal `Session`. Every awaited method calls `greenlet_spawn`, which runs the synchronous ORM code in a greenlet and switches back to the event loop whenever the driver would block (`await_only`). That is why lazy loading fails: attribute access happens outside any `greenlet_spawn`, so there is no way to suspend, producing `MissingGreenlet`. `await session.run_sync(fn)` lets you run sync-style ORM code intentionally inside that bridge.

The Unit of Work tracks objects in the identity map. On `flush` it topologically sorts pending inserts, updates, and deletes by foreign-key dependencies and emits batched statements; `commit` flushes then commits the DBAPI transaction. SQLAlchemy "autobegin"s a transaction on first use, so a session that only read data still holds a connection until `close()` or `rollback()`, which is why the context manager in `get_session` matters. The pool uses a `QueuePool`; `pool_pre_ping` issues a lightweight `SELECT 1` (or ODBC ping) when checking a connection out.

```mermaid
flowchart TD
    Call["await session.execute(stmt)"] --> GS["greenlet_spawn"]
    GS --> Sync["Sync ORM code runs"]
    Sync --> Drv["Async driver call"]
    Drv --> Sw["Greenlet switches back to loop"]
    Sw --> Db[("Database")]
    Db --> Sw
    Sw --> Sync
    Sync --> Res["Result returned to coroutine"]
```

### Production recipes

- **SQL Server with Entra token auth (no password)**:

```python
import struct

from azure.identity import DefaultAzureCredential
from sqlalchemy import event
from sqlalchemy.ext.asyncio import create_async_engine

cred = DefaultAzureCredential()
engine = create_async_engine(
    "mssql+aioodbc:///?odbc_connect=Driver%3D%7BODBC+Driver+18+for+SQL+Server%7D%3B"
    "Server%3Dtcp%3Amysrv.database.windows.net%2C1433%3BDatabase%3Dappdb%3BEncrypt%3Dyes",
    pool_pre_ping=True, pool_recycle=1800,
)


@event.listens_for(engine.sync_engine, "do_connect")
def inject_token(dialect, conn_rec, cargs, cparams):
    token = cred.get_token("https://database.windows.net/.default").token.encode("utf-16-le")
    cparams["attrs_before"] = {1256: struct.pack(f"<I{len(token)}s", len(token), token)}   # SQL_COPT_SS_ACCESS_TOKEN
```

Tokens last about an hour, so keep `pool_recycle` well below that; each new physical connection fetches a fresh one.
- **Transient fault retry**: Azure SQL returns error codes 40613, 40197, 40501, 49918, and deadlock 1205. Wrap idempotent units of work in a retry helper (for example `tenacity` with `wait_exponential_jitter`) that catches `sqlalchemy.exc.OperationalError` and checks `exc.orig.args[0]` against that set.
- **Isolation**: enable `READ_COMMITTED_SNAPSHOT` on the database so readers stop blocking writers; use `SNAPSHOT` explicitly only for long reports.
- **Read replicas**: create a second engine pointing at the readable secondary (`ApplicationIntent=ReadOnly`) and expose a `ReadSessionDep` for query-only endpoints.
- **Redis cache-aside**: check Redis for `product:{id}` JSON before querying; invalidate (or bump a version key) in the same service method that commits the write.
- **Alembic in CI/CD**: run `alembic upgrade head` as a pipeline job or an init container with a migration-only identity (DDL rights), while the app identity holds only data read/write.

### Common errors and fixes

| Message | Cause | Fix |
|---|---|---|
| `sqlalchemy.exc.MissingGreenlet: greenlet_spawn has not been called` | Lazy load or expired attribute accessed in async code | Eager load, `expire_on_commit=False`, or `await session.refresh(obj)` |
| `InterfaceError: ('IM002', ... Data source name not found and no default driver specified)` | ODBC Driver 18 not installed in the image | Install `msodbcsql18` and `unixodbc` in the Dockerfile |
| `OperationalError: ... SSL Provider: certificate verify failed` | Driver 18 encrypts by default; self-signed dev cert | Use a trusted cert; for local dev only `TrustServerCertificate=yes` |
| `QueuePool limit of size 10 overflow 5 reached, connection timed out` | Sessions held open too long or leaked | Shorten transactions, close sessions via the dependency, size the pool |
| `StatementError: ... A transaction is already begun` / `InvalidRequestError: This session is in 'prepared' state` | Mixed autobegin and explicit `begin()` calls | Use one style per unit of work |
| `ProgrammingError: Invalid usage of the option NEXT in the FETCH statement` | `OFFSET/FETCH` without `ORDER BY` | Add `order_by` |
| `DetachedInstanceError` | Accessing unloaded attributes after the session closed | Load what the response needs before returning |

### Senior interview angles

- **N+1 detection**: turn on `echo=True` or the `sqlalchemy.engine` logger and count statements per request; fix with `selectinload` (one extra `IN` query) versus `joinedload` (one wide join, good for many-to-one).
- **Async versus sync SQLAlchemy**: aioodbc still uses threads internally, so async brings little throughput gain on SQL Server compared with sync under the threadpool; choose it for consistency with other async I/O, not for speed.
- **Isolation and locking**: explain `READ COMMITTED SNAPSHOT`, lost updates, and how `If-Match` plus a version column returns `412` instead of silently overwriting.
- **Repository versus plain session**: SQLAlchemy's Session already implements Unit of Work and identity map; a repository earns its keep only when it hides non-trivial queries or enables fast unit tests.

## Key points
- Engine is created once per process; sessions are created per request and are never shared.
- SQLAlchemy 2.0 uses `select()`, `Mapped`, and `mapped_column` with `session.execute` or `session.scalars`.
- Async sessions need `expire_on_commit=False` and explicit eager loading.
- Repositories encapsulate queries; the service layer owns commits.
- Alembic autogenerate needs manual review, and migrations run as a deployment step.
- SQL Server uses `mssql+pyodbc` or `mssql+aioodbc` with ODBC Driver 18 and `fast_executemany`.
- Total connections equal workers times instances times pool size plus overflow.
- `pool_pre_ping` and `pool_recycle` protect against stale connections.

## Quiz
Q: Why set `expire_on_commit=False` on an async sessionmaker?
- [ ] It speeds up the connection pool
- [x] It prevents attribute access after commit from triggering an implicit, disallowed lazy load
- [ ] It disables transactions
Why: Expired attributes would reload lazily, which raises MissingGreenlet in async code.

Q: What is the correct lifetime of a SQLAlchemy Session in a web API?
- [ ] One per process
- [ ] One per user forever
- [x] One per request
Why: Sessions are not safe for sharing and are meant to be short units of work.

Q: Four workers in three containers each use pool_size 10 and max_overflow 5. What is the worst-case connection count?
- [ ] 30
- [ ] 60
- [x] 180
Why: 4 x 3 x (10 + 5) = 180 connections against the database.

Q: Which tool applies versioned schema changes to a SQLAlchemy database?
- [ ] Base.metadata.create_all in production
- [x] Alembic
- [ ] Pydantic
Why: Alembic records and applies migrations in order, with upgrade and downgrade support.

Q: Why is keyset pagination (`WHERE id > :last ORDER BY id LIMIT n`) preferred over large OFFSET values?
- [ ] It returns rows in random order
- [x] Its cost stays constant per page, while OFFSET makes the database read and discard all skipped rows
- [ ] It removes the need for an index
Why: A seek on an indexed key avoids scanning the skipped rows, so deep pages stay fast.

Q: What internal mechanism lets AsyncSession reuse synchronous ORM code, and why does lazy loading break it?
- [ ] A background thread pool; lazy loads are too slow
- [x] greenlet_spawn bridges sync code to awaits; attribute access outside it cannot suspend, so MissingGreenlet is raised
- [ ] A separate async ORM; lazy loading is not implemented
Why: Awaited session methods run ORM code in a greenlet that can switch to the loop, but plain attribute access has no such bridge.
