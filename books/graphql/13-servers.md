<!-- part: Production -->
# Building GraphQL Servers

> A complete Strawberry + FastAPI + SQLAlchemy project with DataLoaders and tests, compared against Graphene, Apollo Server, and Hot Chocolate.

## Choosing an approach

There are two ways to build a server:

| Approach | Meaning | Example libraries |
|---|---|---|
| **Schema-first** | Write SDL, then bind resolvers to it | Apollo Server, Ariadne, graphql-tools |
| **Code-first** | Define types in code; SDL is generated | Strawberry, Graphene, Hot Chocolate, Pothos, NestJS code-first |

Code-first with type hints removes drift between schema and implementation and gives IDE support. Schema-first keeps the contract front and center and suits contract-driven teams. Both produce the same runtime artifact: a graph of types with resolvers.

```mermaid
flowchart LR
    CL["Client"] --> API["FastAPI app"]
    API --> CTX["Context: session, loaders, user"]
    CTX --> SCH["Strawberry schema"]
    SCH --> RES["Resolvers"]
    RES --> DL["DataLoaders"]
    DL --> ORM["SQLAlchemy async"]
    ORM --> DB["PostgreSQL / SQLite"]
```

## Project: a bookstore API with Strawberry and FastAPI

**How it flows — request through the Strawberry stack**

```mermaid
flowchart LR
  A["HTTP POST /graphql"]:::input --> B["FastAPI router<br/>GraphQLRouter"]:::step
  B --> C["get_context<br/>DB session + loaders"]:::step
  C --> D["Strawberry schema<br/>parse, validate, execute"]:::logic
  D --> E["Resolvers<br/>call service layer"]:::step
  E --> F["DataLoaders<br/>batch SQL"]:::logic
  F --> G["SQLAlchemy + DB<br/>books, authors"]:::data
  G --> F
  D --> H["JSON response"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
FastAPI hands the request to Strawberry with a per-request context; resolvers go through loaders to SQLAlchemy and the schema assembles the JSON.

Layout:

```text
bookstore/
  app/
    __init__.py
    db.py
    models.py
    loaders.py
    context.py
    schema.py
    main.py
  tests/
    conftest.py
    test_schema.py
    test_api.py
  pyproject.toml
```

Dependencies:

```bash
pip install "strawberry-graphql[fastapi]" fastapi uvicorn "sqlalchemy[asyncio]" aiosqlite pytest pytest-asyncio httpx
```

### `app/db.py`

```python
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

DATABASE_URL = "sqlite+aiosqlite:///./bookstore.db"

engine = create_async_engine(DATABASE_URL, echo=False)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
```

### `app/models.py`

```python
from sqlalchemy import ForeignKey, String, Text, Numeric
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class Author(Base):
    __tablename__ = "authors"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    bio: Mapped[str | None] = mapped_column(Text, nullable=True)

    books: Mapped[list["Book"]] = relationship(back_populates="author")


class Book(Base):
    __tablename__ = "books"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    price: Mapped[float] = mapped_column(Numeric(8, 2))
    author_id: Mapped[int] = mapped_column(ForeignKey("authors.id"))

    author: Mapped[Author] = relationship(back_populates="books")
    reviews: Mapped[list["Review"]] = relationship(back_populates="book")


class Review(Base):
    __tablename__ = "reviews"

    id: Mapped[int] = mapped_column(primary_key=True)
    book_id: Mapped[int] = mapped_column(ForeignKey("books.id"))
    rating: Mapped[int]
    comment: Mapped[str] = mapped_column(Text, default="")

    book: Mapped[Book] = relationship(back_populates="reviews")
```

### `app/loaders.py`

A DataLoader batches all `load(key)` calls made in the same event-loop tick into one function call. The batch function must return results in the **same order** as the keys.

```python
from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from strawberry.dataloader import DataLoader

from app.models import Author, Book, Review


def make_author_loader(session: AsyncSession) -> DataLoader[int, Author | None]:
    async def load_authors(keys: list[int]) -> list[Author | None]:
        rows = (await session.execute(select(Author).where(Author.id.in_(keys)))).scalars()
        by_id = {a.id: a for a in rows}
        return [by_id.get(k) for k in keys]

    return DataLoader(load_fn=load_authors)


def make_books_by_author_loader(session: AsyncSession) -> DataLoader[int, list[Book]]:
    async def load_books(keys: list[int]) -> list[list[Book]]:
        rows = (await session.execute(select(Book).where(Book.author_id.in_(keys)))).scalars()
        grouped: dict[int, list[Book]] = defaultdict(list)
        for b in rows:
            grouped[b.author_id].append(b)
        return [grouped.get(k, []) for k in keys]

    return DataLoader(load_fn=load_books)


def make_reviews_by_book_loader(session: AsyncSession) -> DataLoader[int, list[Review]]:
    async def load_reviews(keys: list[int]) -> list[list[Review]]:
        rows = (await session.execute(select(Review).where(Review.book_id.in_(keys)))).scalars()
        grouped: dict[int, list[Review]] = defaultdict(list)
        for r in rows:
            grouped[r.book_id].append(r)
        return [grouped.get(k, []) for k in keys]

    return DataLoader(load_fn=load_reviews)
```

### `app/context.py`

```python
from dataclasses import dataclass

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession
from strawberry.dataloader import DataLoader
from strawberry.fastapi import BaseContext

from app.db import SessionLocal
from app.loaders import (
    make_author_loader,
    make_books_by_author_loader,
    make_reviews_by_book_loader,
)


@dataclass
class Context(BaseContext):
    session: AsyncSession
    author_loader: DataLoader
    books_by_author_loader: DataLoader
    reviews_by_book_loader: DataLoader


async def get_session():
    async with SessionLocal() as session:
        yield session


async def get_context(session: AsyncSession = Depends(get_session)) -> Context:
    # new loaders per request: caches must never be shared between requests
    return Context(
        session=session,
        author_loader=make_author_loader(session),
        books_by_author_loader=make_books_by_author_loader(session),
        reviews_by_book_loader=make_reviews_by_book_loader(session),
    )
```

### `app/schema.py`

```python
from __future__ import annotations

from typing import Annotated

import strawberry
from graphql import GraphQLError
from sqlalchemy import func, select
from strawberry.types import Info

from app.context import Context
from app.models import Author as AuthorModel
from app.models import Book as BookModel
from app.models import Review as ReviewModel


@strawberry.type
class Review:
    id: strawberry.ID
    rating: int
    comment: str

    @classmethod
    def from_model(cls, m: ReviewModel) -> "Review":
        return cls(id=strawberry.ID(str(m.id)), rating=m.rating, comment=m.comment)


@strawberry.type
class Book:
    id: strawberry.ID
    title: str
    price: float
    _author_id: strawberry.Private[int]

    @strawberry.field
    async def author(self, info: Info[Context, None]) -> "Author":
        a = await info.context.author_loader.load(self._author_id)
        return Author.from_model(a)

    @strawberry.field
    async def reviews(self, info: Info[Context, None]) -> list[Review]:
        rows = await info.context.reviews_by_book_loader.load(int(self.id))
        return [Review.from_model(r) for r in rows]

    @strawberry.field
    async def average_rating(self, info: Info[Context, None]) -> float | None:
        rows = await info.context.reviews_by_book_loader.load(int(self.id))
        return sum(r.rating for r in rows) / len(rows) if rows else None

    @classmethod
    def from_model(cls, m: BookModel) -> "Book":
        return cls(id=strawberry.ID(str(m.id)), title=m.title,
                   price=float(m.price), _author_id=m.author_id)


@strawberry.type
class Author:
    id: strawberry.ID
    name: str
    bio: str | None

    @strawberry.field
    async def books(self, info: Info[Context, None]) -> list[Book]:
        rows = await info.context.books_by_author_loader.load(int(self.id))
        return [Book.from_model(b) for b in rows]

    @classmethod
    def from_model(cls, m: AuthorModel) -> "Author":
        return cls(id=strawberry.ID(str(m.id)), name=m.name, bio=m.bio)


@strawberry.input
class AddBookInput:
    title: str
    price: float
    author_id: strawberry.ID


@strawberry.type
class ValidationProblem:
    message: str
    field: str


AddBookResult = Annotated[
    Book | ValidationProblem, strawberry.union("AddBookResult")
]


@strawberry.type
class Query:
    @strawberry.field
    async def books(
        self, info: Info[Context, None], first: int = 20, search: str | None = None
    ) -> list[Book]:
        if not 1 <= first <= 100:
            raise GraphQLError("first must be 1..100",
                               extensions={"code": "BAD_USER_INPUT"})
        stmt = select(BookModel).order_by(BookModel.id).limit(first)
        if search:
            stmt = stmt.where(BookModel.title.ilike(f"%{search}%"))
        rows = (await info.context.session.execute(stmt)).scalars().all()
        return [Book.from_model(b) for b in rows]

    @strawberry.field
    async def book(self, info: Info[Context, None], id: strawberry.ID) -> Book | None:
        m = await info.context.session.get(BookModel, int(id))
        return Book.from_model(m) if m else None

    @strawberry.field
    async def author(self, info: Info[Context, None], id: strawberry.ID) -> Author | None:
        m = await info.context.author_loader.load(int(id))
        return Author.from_model(m) if m else None

    @strawberry.field
    async def book_count(self, info: Info[Context, None]) -> int:
        return (await info.context.session.execute(
            select(func.count()).select_from(BookModel))).scalar_one()


@strawberry.type
class Mutation:
    @strawberry.mutation
    async def add_book(self, info: Info[Context, None], input: AddBookInput) -> AddBookResult:
        if input.price <= 0:
            return ValidationProblem(message="Price must be positive", field="price")
        author = await info.context.author_loader.load(int(input.author_id))
        if author is None:
            return ValidationProblem(message="Unknown author", field="authorId")
        m = BookModel(title=input.title.strip(), price=input.price, author_id=author.id)
        info.context.session.add(m)
        await info.context.session.commit()
        return Book.from_model(m)

    @strawberry.mutation
    async def add_review(
        self, info: Info[Context, None], book_id: strawberry.ID, rating: int, comment: str = ""
    ) -> Review:
        if not 1 <= rating <= 5:
            raise GraphQLError("rating must be 1..5", extensions={"code": "BAD_USER_INPUT"})
        m = ReviewModel(book_id=int(book_id), rating=rating, comment=comment)
        info.context.session.add(m)
        await info.context.session.commit()
        return Review.from_model(m)


schema = strawberry.Schema(query=Query, mutation=Mutation)
```

### `app/main.py`

```python
from contextlib import asynccontextmanager

from fastapi import FastAPI
from strawberry.fastapi import GraphQLRouter

from app.context import get_context
from app.db import SessionLocal, init_db
from app.models import Author, Book, Review
from app.schema import schema


async def seed() -> None:
    async with SessionLocal() as s:
        if (await s.get(Author, 1)) is not None:
            return
        s.add_all([
            Author(id=1, name="Ursula K. Le Guin", bio="Science fiction author"),
            Author(id=2, name="Octavia Butler", bio=None),
            Book(id=1, title="The Dispossessed", price=12.5, author_id=1),
            Book(id=2, title="A Wizard of Earthsea", price=9.0, author_id=1),
            Book(id=3, title="Kindred", price=11.0, author_id=2),
            Review(book_id=1, rating=5, comment="Masterpiece"),
            Review(book_id=1, rating=4, comment="Dense but rewarding"),
        ])
        await s.commit()


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    await seed()
    yield


graphql_app = GraphQLRouter(schema, context_getter=get_context, graphql_ide="graphiql")

app = FastAPI(lifespan=lifespan)
app.include_router(graphql_app, prefix="/graphql")
```

Run it:

```bash
uvicorn app.main:app --reload
# open http://localhost:8000/graphql for GraphiQL
```

### Try it

```graphql
query Catalog {
  books(first: 10) {
    title
    price
    averageRating
    author { name }
    reviews { rating comment }
  }
}
```

```json
{
  "data": {
    "books": [
      {
        "title": "The Dispossessed", "price": 12.5, "averageRating": 4.5,
        "author": { "name": "Ursula K. Le Guin" },
        "reviews": [
          { "rating": 5, "comment": "Masterpiece" },
          { "rating": 4, "comment": "Dense but rewarding" }
        ]
      },
      { "title": "A Wizard of Earthsea", "price": 9.0, "averageRating": null,
        "author": { "name": "Ursula K. Le Guin" }, "reviews": [] },
      { "title": "Kindred", "price": 11.0, "averageRating": null,
        "author": { "name": "Octavia Butler" }, "reviews": [] }
    ]
  }
}
```

With echo on, SQL logs show three queries total (books, authors `IN (1, 2)`, reviews `IN (1, 2, 3)`), not 1 + 3 + 3. That is the DataLoader batching at work. One caveat: `averageRating` and `reviews` share the same loader key, so the second call is served from the loader's per-request cache.

Mutation with a union result:

```graphql
mutation {
  addBook(input: { title: "Dawn", price: 0, authorId: "2" }) {
    __typename
    ... on Book { id title }
    ... on ValidationProblem { field message }
  }
}
```

```json
{ "data": { "addBook": { "__typename": "ValidationProblem", "field": "price", "message": "Price must be positive" } } }
```

### Session lifetime and concurrency

An `AsyncSession` is **not** safe for concurrent use. Resolvers that run in parallel (sibling fields) share the context session, and two concurrent `execute` calls on one session raise errors with some drivers. Options:

| Option | Trade-off |
|---|---|
| One session per request, serialize DB calls | Simple, but loses parallelism |
| DataLoaders each open their own short session | Safe parallelism; more connections |
| `asyncio.Lock` around session usage | Simple guard, serializes |

A pragmatic pattern is to have each loader batch function use `async with SessionLocal() as s:` for its read, keeping the request session for mutations.

### Tests

```python
# tests/conftest.py
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

import app.context as ctx_module
import app.db as db
from app.main import app, seed


@pytest_asyncio.fixture
async def client(tmp_path, monkeypatch):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path}/test.db")
    maker = async_sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(db, "engine", engine)
    monkeypatch.setattr(db, "SessionLocal", maker)
    monkeypatch.setattr(ctx_module, "SessionLocal", maker)
    async with engine.begin() as conn:
        await conn.run_sync(db.Base.metadata.create_all)
    import app.main as main
    monkeypatch.setattr(main, "SessionLocal", maker)
    await seed()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c
    await engine.dispose()
```

```python
# tests/test_api.py
import pytest

pytestmark = pytest.mark.asyncio


async def gql(client, query, variables=None):
    r = await client.post("/graphql", json={"query": query, "variables": variables or {}})
    assert r.status_code == 200
    return r.json()


async def test_books_list(client):
    body = await gql(client, "{ books(first: 2) { title author { name } } }")
    assert "errors" not in body
    assert len(body["data"]["books"]) == 2
    assert body["data"]["books"][0]["author"]["name"] == "Ursula K. Le Guin"


async def test_add_book_validation(client):
    q = """mutation($i: AddBookInput!){ addBook(input:$i){ __typename } }"""
    body = await gql(client, q, {"i": {"title": "X", "price": -1, "authorId": "1"}})
    assert body["data"]["addBook"]["__typename"] == "ValidationProblem"


async def test_first_out_of_range(client):
    body = await gql(client, "{ books(first: 500) { id } }")
    assert body["errors"][0]["extensions"]["code"] == "BAD_USER_INPUT"
```

For pure schema tests you can bypass HTTP: `await schema.execute("{ bookCount }", context_value=ctx)`.

## Graphene comparison

Graphene (graphene-sqlalchemy, graphene-django) is the older Python library, class-based, with `graphene.ObjectType` and resolver methods named `resolve_<field>`.

```python
import graphene


class AuthorType(graphene.ObjectType):
    id = graphene.ID(required=True)
    name = graphene.String(required=True)


class BookType(graphene.ObjectType):
    id = graphene.ID(required=True)
    title = graphene.String(required=True)
    price = graphene.Float(required=True)
    author = graphene.Field(AuthorType)

    def resolve_author(parent, info):
        return info.context["author_loader"].load(parent.author_id)


class Query(graphene.ObjectType):
    books = graphene.List(BookType, first=graphene.Int(default_value=20))
    book = graphene.Field(BookType, id=graphene.ID(required=True))

    def resolve_books(root, info, first):
        return BOOKS[:first]

    def resolve_book(root, info, id):
        return next((b for b in BOOKS if str(b.id) == id), None)


class AddBook(graphene.Mutation):
    class Arguments:
        title = graphene.String(required=True)
        price = graphene.Float(required=True)

    Output = BookType

    def mutate(root, info, title, price):
        return BookType(id=99, title=title, price=price)


class Mutation(graphene.ObjectType):
    add_book = AddBook.Field()


schema = graphene.Schema(query=Query, mutation=Mutation)
print(schema.execute("{ books(first: 1) { title } }").data)
```

| Aspect | Strawberry | Graphene |
|---|---|---|
| Style | Dataclass + type hints | Class attributes (`graphene.String`) |
| Async | First-class | Supported, less ergonomic |
| Type checking | Strong (mypy/pyright) | Weak (fields are runtime objects) |
| Federation | Built-in (`strawberry.federation`) | Via `graphene-federation` |
| Maintenance pace | Active | Slower (v3 stable) |
| ORM helpers | Community integrations | `graphene-sqlalchemy`, `graphene-django` mature |
| Dataloader | `strawberry.dataloader` | `aiodataloader`, `promise` legacy |

Choose Graphene mainly for existing Django projects relying on `graphene-django`. Choose Strawberry for new async services. A third option is Ariadne (schema-first Python).

## Node: Apollo Server

A runnable Apollo Server 4 service with a DataLoader and context:

```javascript
// server.mjs
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import DataLoader from "dataloader";

const authors = [
  { id: "1", name: "Ursula K. Le Guin" },
  { id: "2", name: "Octavia Butler" },
];
const books = [
  { id: "1", title: "The Dispossessed", price: 12.5, authorId: "1" },
  { id: "2", title: "Kindred", price: 11.0, authorId: "2" },
];

const typeDefs = `#graphql
  type Author { id: ID! name: String! books: [Book!]! }
  type Book { id: ID! title: String! price: Float! author: Author! }
  type Query {
    books(first: Int = 20): [Book!]!
    author(id: ID!): Author
  }
  type Mutation {
    addBook(title: String!, price: Float!, authorId: ID!): Book!
  }
`;

const resolvers = {
  Query: {
    books: (_, { first }) => books.slice(0, first),
    author: (_, { id }, { loaders }) => loaders.author.load(id),
  },
  Mutation: {
    addBook: async (_, { title, price, authorId }, { loaders }) => {
      if (!(await loaders.author.load(authorId))) {
        throw new Error("Unknown author");
      }
      const b = { id: String(books.length + 1), title, price, authorId };
      books.push(b);
      return b;
    },
  },
  Book: {
    author: (book, _, { loaders }) => loaders.author.load(book.authorId),
  },
  Author: {
    books: (a) => books.filter((b) => b.authorId === a.id),
  },
};

function makeLoaders() {
  return {
    author: new DataLoader(async (ids) => {
      console.log("batch authors", ids);
      const map = new Map(authors.map((a) => [a.id, a]));
      return ids.map((id) => map.get(id) ?? null);
    }),
  };
}

const server = new ApolloServer({ typeDefs, resolvers });
const { url } = await startStandaloneServer(server, {
  listen: { port: 4000 },
  context: async () => ({ loaders: makeLoaders() }),
});
console.log(`Ready at ${url}`);
```

```bash
npm init -y && npm i @apollo/server graphql dataloader
node server.mjs
```

For production use `expressMiddleware` (Express) or the Fastify integration, add a health endpoint, graceful shutdown (`ApolloServerPluginDrainHttpServer`), and structured logging.

TypeScript projects often use **Pothos** or **TypeGraphQL** for code-first schemas, and **NestJS** wraps Apollo with decorators.

## .NET: Hot Chocolate

Hot Chocolate (ChilliCream) is the leading .NET server, with built-in filtering, sorting, projections, pagination, and cost analysis.

```csharp
// Program.cs  (dotnet new web; dotnet add package HotChocolate.AspNetCore; dotnet add package HotChocolate.Data.EntityFramework)
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContextFactory<BookDb>(o => o.UseSqlite("Data Source=books.db"));

builder.Services
    .AddGraphQLServer()
    .AddQueryType<Query>()
    .AddMutationType<Mutation>()
    .AddTypeExtension<BookExtensions>()
    .AddDataLoader<AuthorByIdDataLoader>()
    .AddFiltering()
    .AddSorting()
    .AddProjections()
    .AddMaxExecutionDepthRule(8);

var app = builder.Build();
app.MapGraphQL();   // /graphql with Nitro (Banana Cake Pop successor) IDE
app.Run();

public class Author { public int Id { get; set; } public string Name { get; set; } = ""; }

public class Book
{
    public int Id { get; set; }
    public string Title { get; set; } = "";
    public decimal Price { get; set; }
    public int AuthorId { get; set; }
}

public class BookDb(DbContextOptions<BookDb> options) : DbContext(options)
{
    public DbSet<Author> Authors => Set<Author>();
    public DbSet<Book> Books => Set<Book>();
}

public class Query
{
    [UsePaging(MaxPageSize = 50)]
    [UseProjection]
    [UseFiltering]
    [UseSorting]
    public IQueryable<Book> GetBooks(BookDb db) => db.Books;
}

public record AddBookInput(string Title, decimal Price, int AuthorId);

public class Mutation
{
    public async Task<Book> AddBookAsync(AddBookInput input, BookDb db)
    {
        var book = new Book { Title = input.Title, Price = input.Price, AuthorId = input.AuthorId };
        db.Books.Add(book);
        await db.SaveChangesAsync();
        return book;
    }
}

[ExtendObjectType(typeof(Book))]
public class BookExtensions
{
    public Task<Author> GetAuthorAsync([Parent] Book book, AuthorByIdDataLoader loader, CancellationToken ct)
        => loader.LoadAsync(book.AuthorId, ct);
}

public class AuthorByIdDataLoader(IDbContextFactory<BookDb> factory, IBatchScheduler scheduler, DataLoaderOptions options)
    : BatchDataLoader<int, Author>(scheduler, options)
{
    protected override async Task<IReadOnlyDictionary<int, Author>> LoadBatchAsync(
        IReadOnlyList<int> keys, CancellationToken ct)
    {
        await using var db = await factory.CreateDbContextAsync(ct);
        return await db.Authors.Where(a => keys.Contains(a.Id)).ToDictionaryAsync(a => a.Id, ct);
    }
}
```

A generated query with filtering and sorting works out of the box:

```graphql
{
  books(first: 5, where: { price: { lt: 12 } }, order: { title: ASC }) {
    nodes { title price author { name } }
    pageInfo { hasNextPage endCursor }
  }
}
```

Hot Chocolate offers a lot "for free" (Relay-style connections, filters, projections to SQL), at the cost of more convention to learn.

## Comparison table

| Dimension | Strawberry (Python) | Graphene (Python) | Apollo Server (Node) | Hot Chocolate (.NET) |
|---|---|---|---|---|
| Schema style | Code-first, type hints | Code-first, field objects | Schema-first (SDL) | Code-first / annotation, SDL optional |
| Async model | asyncio native | Limited | Promises native | async/await Task |
| Pagination helpers | Manual / `relay` module | Relay helpers | Manual | Built-in `[UsePaging]` |
| Filtering/sorting | Manual / community | Manual / ORM plugins | Manual / Prisma etc. | Built-in |
| DataLoader | Built-in | Separate package | `dataloader` package | Built-in |
| Federation v2 | Built-in | Community | Apollo Subgraph | Fusion (own approach) |
| Subscriptions | WebSocket, SSE | Via ASGI add-ons | `graphql-ws` | Built-in WebSocket |
| Cost analysis | Extensions | Manual | Plugins / router | Built-in |
| Best fit | Python async APIs, ML-adjacent teams | Existing Django | JS/TS full-stack teams | Enterprise .NET |

## Server design checklist

**How it flows — layers of a well-built server**

```mermaid
flowchart TD
  A["Edge<br/>TLS, CORS, rate limit"]:::input --> B["Pre-execution guards<br/>depth, cost, persisted queries"]:::logic
  B --> C["Context<br/>auth identity, loaders, DB session"]:::step
  C --> D["Resolvers<br/>thin, call services"]:::step
  D --> E["Service layer<br/>business rules and authz"]:::logic
  E --> F["Data layer<br/>batched queries"]:::data
  D --> G["Error formatter<br/>mask and log"]:::warn
  F --> H["Response + tracing<br/>metrics per field"]:::output
  G --> H
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each concern has one home: guards before execution, identity in context, rules in services, batching in the data layer.

1. Build a fresh context per request (user, session, loaders).
2. Never share DataLoaders across requests.
3. Keep resolvers thin: delegate to a service/repository layer reusable by REST and jobs.
4. Cap pagination, depth, and cost (previous chapter).
5. Mask unexpected errors (Chapter 10).
6. Expose `/health` outside the GraphQL endpoint for orchestrators.
7. Print the SDL in CI (`strawberry export-schema app.schema:schema`) and commit or diff it.
8. Use lifespan events for pools and clients, and close them on shutdown.

```bash
strawberry export-schema app.schema:schema > schema.graphql
```

## Common mistakes

- Creating a DataLoader at module scope, leaking data across users.
- Returning loader results in a different order than the keys.
- Sharing an async session across concurrent resolvers.
- Mapping ORM models directly to GraphQL types without a boundary, leaking columns like `password_hash`.
- Forgetting `.limit()` on root list queries.
- Using blocking calls in async resolvers, stalling the event loop (use `run_in_executor` or sync resolvers that Strawberry runs in a thread pool where applicable).

## Key points
- Code-first libraries generate SDL from types; schema-first libraries bind resolvers to hand-written SDL.
- A request context carries the session, user, and per-request DataLoaders.
- DataLoader batch functions must return one result per key in key order.
- Use union result types for expected mutation failures, and exceptions for exceptional ones.
- Keep GraphQL types separate from ORM models to avoid leaking internals and to shape the API deliberately.
- Test through HTTP with `httpx.AsyncClient` and ASGI transport, plus fast direct `schema.execute` tests.
- Graphene is best kept for legacy Django stacks; Strawberry fits new async Python services.
- Apollo Server is the default Node choice; Hot Chocolate gives .NET built-in filtering, paging, and projection.
- Export and diff the SDL in CI to catch accidental breaking changes.

## Quiz
Q: What must a DataLoader batch function guarantee?
- [ ] Results sorted by primary key
- [ ] It returns only non-null values
- [x] It returns exactly one result per key, in the same order as the keys
- [ ] It runs inside a database transaction
Why: The loader maps each awaiting caller to the result at the same index.

Q: Why create DataLoaders in the per-request context rather than at module level?
- [ ] They cannot be constructed twice
- [ ] Module-level objects are slower
- [x] Their cache would otherwise leak data across users and serve stale values
- [ ] FastAPI forbids global variables
Why: A loader memoizes loaded keys, so sharing it breaks isolation and freshness.

Q: In the Strawberry project, why does `books { author { name } }` over 3 books issue one author query?
- [ ] SQLAlchemy joins automatically
- [ ] SQLite caches the query
- [x] The loader collects all `load` calls in one event-loop tick into a single `IN` query
- [ ] Strawberry rewrites the query into a join
Why: Batching coalesces N loads into one call of the batch function.

Q: Which is a typical reason to prefer Strawberry over Graphene for a new service?
- [ ] Graphene cannot produce a schema
- [x] Type-hint-driven definitions and first-class asyncio support
- [ ] Strawberry works only with Django
- [ ] Graphene lacks mutations
Why: Strawberry's dataclass style gives static typing and native async.

Q: What is a risk of sharing one `AsyncSession` across parallel resolvers?
- [ ] The session auto-closes
- [x] Concurrent operations on one session can raise errors or interleave unsafely
- [ ] It disables DataLoader batching
- [ ] It forces HTTP 500 for all fields
Why: Sessions are not concurrency-safe; use separate sessions or serialize access.

Q: Which Hot Chocolate attributes give a paginated, filterable, sortable root field over EF Core?
- [ ] `[Authorize]`, `[Cost]`
- [ ] `[UseDefer]`, `[UseStream]`
- [x] `[UsePaging]`, `[UseProjection]`, `[UseFiltering]`, `[UseSorting]`
- [ ] `[Key]`, `[Shareable]`
Why: These middleware attributes generate the arguments and translate them to IQueryable operations.
