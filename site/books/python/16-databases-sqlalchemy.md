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
