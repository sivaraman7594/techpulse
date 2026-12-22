<!-- part: Architecture & ecosystem -->
# Testing and Tooling

> Test a GraphQL API at four levels (schema, resolver, integration, contract), explore it with GraphiQL and Sandbox, lint the schema, and block breaking changes in CI with a schema registry.

## The testing pyramid for GraphQL

```mermaid
flowchart TD
    A["Schema snapshot and lint tests (seconds)"] --> B["Resolver and service unit tests"]
    B --> C["In-process operation tests: schema.execute"]
    C --> D["HTTP integration tests: httpx + pytest"]
    D --> E["Contract and breaking-change checks against registry"]
```

| Level | What it proves | Speed | Tools |
|---|---|---|---|
| Schema snapshot | The public contract did not change accidentally | Very fast | pytest, `strawberry export-schema`, `graphql-inspector` |
| Resolver/service unit | Business logic and edge cases | Very fast | pytest, mocks |
| In-process execution | Resolvers, loaders, auth, errors wired correctly | Fast | `schema.execute`, `schema.execute_sync` |
| HTTP integration | Middleware, context, headers, status codes, CORS | Medium | `httpx.AsyncClient`, FastAPI `TestClient` |
| Contract / CI checks | Existing client operations still valid | Medium | Rover, Inspector, Hive, Apollo Studio |

## Project under test

A small Strawberry schema used by all examples:

```python
# app/schema.py
from __future__ import annotations

from typing import Annotated

import strawberry
from graphql import GraphQLError
from strawberry.types import Info


@strawberry.type
class Product:
    id: strawberry.ID
    name: str
    price_cents: int
    in_stock: bool


@strawberry.type
class OutOfStock:
    message: str
    sku: str


@strawberry.input
class OrderInput:
    product_id: strawberry.ID
    quantity: int


@strawberry.type
class Order:
    id: strawberry.ID
    total_cents: int


OrderResult = Annotated[Order | OutOfStock, strawberry.union("OrderResult")]


class Repo:
    """Replaceable data access, so tests can inject a fake."""

    def __init__(self) -> None:
        self.products = {
            "1": Product(id=strawberry.ID("1"), name="Desk", price_cents=25000, in_stock=True),
            "2": Product(id=strawberry.ID("2"), name="Lamp", price_cents=4000, in_stock=False),
        }
        self.orders: list[Order] = []

    def get(self, pid: str) -> Product | None:
        return self.products.get(pid)

    def save_order(self, total: int) -> Order:
        o = Order(id=strawberry.ID(str(len(self.orders) + 1)), total_cents=total)
        self.orders.append(o)
        return o


@strawberry.type
class Query:
    @strawberry.field
    def product(self, info: Info, id: strawberry.ID) -> Product | None:
        return info.context["repo"].get(str(id))

    @strawberry.field
    def products(self, info: Info, first: int = 10) -> list[Product]:
        if first > 50:
            raise GraphQLError("first too large", extensions={"code": "BAD_USER_INPUT"})
        return list(info.context["repo"].products.values())[:first]


@strawberry.type
class Mutation:
    @strawberry.mutation
    def place_order(self, info: Info, input: OrderInput) -> OrderResult:
        repo: Repo = info.context["repo"]
        p = repo.get(str(input.product_id))
        if p is None:
            raise GraphQLError("Unknown product", extensions={"code": "NOT_FOUND"})
        if not p.in_stock:
            return OutOfStock(message="Item is out of stock", sku=str(p.id))
        return repo.save_order(p.price_cents * input.quantity)


schema = strawberry.Schema(query=Query, mutation=Mutation)
```

## Schema snapshot tests

Print the SDL and compare to a committed file. Any diff in a pull request is then visible and intentional.

```python
# tests/test_schema_snapshot.py
from pathlib import Path

from strawberry.printer import print_schema

from app.schema import schema

SNAPSHOT = Path(__file__).parent / "schema.snapshot.graphql"


def test_schema_matches_snapshot(request):
    current = print_schema(schema).strip() + "\n"
    if request.config.getoption("--update-snapshot", default=False) or not SNAPSHOT.exists():
        SNAPSHOT.write_text(current, encoding="utf-8")
    assert current == SNAPSHOT.read_text(encoding="utf-8"), (
        "Schema changed. Review the diff; if intentional run: pytest --update-snapshot"
    )
```

```python
# tests/conftest.py
def pytest_addoption(parser):
    parser.addoption("--update-snapshot", action="store_true", default=False)
```

The committed snapshot looks like:

```graphql
type Product {
  id: ID!
  name: String!
  priceCents: Int!
  inStock: Boolean!
}

union OrderResult = Order | OutOfStock

type Query {
  product(id: ID!): Product
  products(first: Int! = 10): [Product!]!
}
```

Library alternative: `syrupy` provides a `snapshot` fixture with `--snapshot-update`.

## Resolver and service unit tests

Keep resolvers thin and test the logic they call. For resolvers themselves, call them via the schema with a fake context rather than mocking GraphQL internals.

```python
# tests/test_place_order.py
import pytest

from app.schema import Repo, schema

PLACE = """
mutation Place($i: OrderInput!) {
  placeOrder(input: $i) {
    __typename
    ... on Order { id totalCents }
    ... on OutOfStock { message sku }
  }
}
"""


@pytest.fixture
def ctx():
    return {"repo": Repo()}


def test_order_success(ctx):
    r = schema.execute_sync(PLACE, variable_values={"i": {"productId": "1", "quantity": 2}},
                            context_value=ctx)
    assert r.errors is None
    assert r.data["placeOrder"] == {"__typename": "Order", "id": "1", "totalCents": 50000}


def test_order_out_of_stock(ctx):
    r = schema.execute_sync(PLACE, variable_values={"i": {"productId": "2", "quantity": 1}},
                            context_value=ctx)
    assert r.data["placeOrder"]["__typename"] == "OutOfStock"
    assert r.data["placeOrder"]["sku"] == "2"


def test_unknown_product_is_error(ctx):
    r = schema.execute_sync(PLACE, variable_values={"i": {"productId": "99", "quantity": 1}},
                            context_value=ctx)
    assert r.errors[0].extensions["code"] == "NOT_FOUND"


@pytest.mark.parametrize("first,ok", [(1, True), (50, True), (51, False)])
def test_pagination_cap(ctx, first, ok):
    r = schema.execute_sync("query($f:Int!){ products(first:$f){ id } }",
                            variable_values={"f": first}, context_value=ctx)
    assert (r.errors is None) is ok
```

### Async resolvers

```python
import pytest

@pytest.mark.asyncio
async def test_async_execute(ctx):
    r = await schema.execute('{ product(id: "1") { name priceCents } }', context_value=ctx)
    assert r.data == {"product": {"name": "Desk", "priceCents": 25000}}
```

Configure `pytest-asyncio` with `asyncio_mode = "auto"` in `pyproject.toml` to avoid marking each test.

## Mocking

Prefer **fakes** (in-memory repos) to deep mocks. Use mocks for external I/O boundaries: HTTP calls to other services, payment gateways, clocks.

```python
from unittest.mock import AsyncMock

import pytest
import strawberry


@strawberry.type
class Query:
    @strawberry.field
    async def shipping_rate(self, info, zip_code: str) -> int:
        return await info.context["carrier"].quote(zip_code)


schema = strawberry.Schema(query=Query)


@pytest.mark.asyncio
async def test_shipping_rate_uses_carrier():
    carrier = AsyncMock()
    carrier.quote.return_value = 799
    r = await schema.execute('{ shippingRate(zipCode: "98101") }',
                             context_value={"carrier": carrier})
    assert r.data == {"shippingRate": 799}
    carrier.quote.assert_awaited_once_with("98101")
```

For downstream HTTP, `respx` mocks `httpx`:

```python
import httpx, respx

@respx.mock
async def test_upstream_down():
    respx.post("https://pricing.internal/api").mock(return_value=httpx.Response(503))
    r = await schema.execute("{ price }")
    assert r.errors[0].extensions["code"] == "UPSTREAM_UNAVAILABLE"
```

Testing the N+1 problem: count queries.

```python
from sqlalchemy import event

def test_no_n_plus_one(engine, client):
    statements = []
    event.listen(engine.sync_engine, "before_cursor_execute",
                 lambda conn, cur, stmt, *a: statements.append(stmt))
    client.post("/graphql", json={"query": "{ books(first: 20) { title author { name } } }"})
    assert len(statements) <= 3
```

## HTTP integration tests with httpx and pytest

**How it flows — one integration test**

```mermaid
flowchart LR
  A["pytest fixture<br/>test DB + app instance"]:::data --> B["Seed data<br/>users, books"]:::step
  B --> C["httpx client<br/>POST /graphql query + variables"]:::input
  C --> D["Real stack runs<br/>context, resolvers, DB"]:::logic
  D --> E["Assert on JSON<br/>data and errors"]:::output
  E --> F{"Pass?"}:::logic
  F -->|no| G["Test fails<br/>CI blocks merge"]:::warn
  F -->|yes| H["Rollback DB<br/>isolated next test"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each test sends a real query through the whole stack against a seeded database and asserts on the JSON, then resets state.

```python
# app/main.py
from fastapi import FastAPI
from strawberry.fastapi import GraphQLRouter

from app.schema import Repo, schema

repo = Repo()


async def get_context():
    return {"repo": repo}


app = FastAPI()
app.include_router(GraphQLRouter(schema, context_getter=get_context), prefix="/graphql")


@app.get("/health")
def health():
    return {"status": "ok"}
```

```python
# tests/test_http.py
import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


async def gql(client, query, variables=None, headers=None):
    return await client.post("/graphql", json={"query": query, "variables": variables or {}},
                             headers=headers)


async def test_health(client):
    assert (await client.get("/health")).json() == {"status": "ok"}


async def test_query_over_http(client):
    r = await gql(client, '{ product(id:"1") { name inStock } }')
    assert r.status_code == 200
    assert r.json() == {"data": {"product": {"name": "Desk", "inStock": True}}}


async def test_validation_error_shape(client):
    r = await gql(client, "{ product(id:\"1\") { nope } }")
    body = r.json()
    assert "data" not in body or body["data"] is None
    assert "Cannot query field" in body["errors"][0]["message"]


async def test_invalid_json_rejected(client):
    r = await client.post("/graphql", content="not json",
                          headers={"content-type": "application/json"})
    assert r.status_code in (400, 422)


async def test_get_mutation_rejected(client):
    r = await client.get("/graphql", params={"query": "mutation { placeOrder(input:{productId:\"1\",quantity:1}) { __typename } }"})
    assert r.status_code in (400, 405)
```

Run:

```bash
pytest -q
# 12 passed in 0.8s
```

### Testing subscriptions

```python
import pytest
from starlette.testclient import TestClient

def test_subscription_over_ws():
    with TestClient(app).websocket_connect("/graphql", subprotocols=["graphql-transport-ws"]) as ws:
        ws.send_json({"type": "connection_init"})
        assert ws.receive_json()["type"] == "connection_ack"
        ws.send_json({"id": "1", "type": "subscribe",
                      "payload": {"query": "subscription { countdown(from: 2) }"}})
        values = [ws.receive_json()["payload"]["data"]["countdown"] for _ in range(2)]
        assert values == [2, 1]
```

### Node: testing Apollo Server

```javascript
import { ApolloServer } from "@apollo/server";
import assert from "node:assert";
import { test } from "node:test";

test("product query", async () => {
  const server = new ApolloServer({ typeDefs, resolvers });
  const res = await server.executeOperation(
    { query: "query($id: ID!) { product(id: $id) { name } }", variables: { id: "1" } },
    { contextValue: { repo: fakeRepo } }
  );
  assert.equal(res.body.kind, "single");
  assert.deepEqual(res.body.singleResult.data, { product: { name: "Desk" } });
});
```

`executeOperation` skips HTTP, so it is quick and ideal for most resolver tests.

## Exploration tools

| Tool | Use |
|---|---|
| GraphiQL | Reference in-browser IDE: docs explorer, autocomplete, history; embedded by most servers |
| Apollo Sandbox | Hosted explorer (works against localhost): query plan view, collections, schema reference |
| Nitro (Hot Chocolate) | IDE bundled with .NET server |
| Altair / Insomnia / Postman / Bruno | Desktop and API clients with environments, headers, and file upload |
| Voyager | Visualize the schema as an interactive graph |
| `curl` | Fast sanity checks |

Enable GraphiQL in development only:

```python
GraphQLRouter(schema, graphql_ide="graphiql" if settings.DEBUG else None)
```

Minimal `curl` check:

```bash
curl -s http://localhost:8000/graphql \
  -H 'content-type: application/json' \
  -d '{"query":"{ products(first:2) { id name } }"}'
# {"data":{"products":[{"id":"1","name":"Desk"},{"id":"2","name":"Lamp"}]}}
```

Introspection query useful for tooling: `{ __schema { types { name kind } } }`. Download the schema file for codegen and linting:

```bash
npx get-graphql-schema http://localhost:8000/graphql > schema.graphql
# or
rover graph introspect http://localhost:8000/graphql > schema.graphql
```

## Schema linting

Linting enforces conventions that keep the API consistent: naming, descriptions, deprecations, pagination.

```bash
npm i -D @graphql-eslint/eslint-plugin eslint graphql
```

```javascript
// eslint.config.js (flat config)
import graphqlPlugin from "@graphql-eslint/eslint-plugin";

export default [
  {
    files: ["**/*.graphql"],
    languageOptions: { parser: graphqlPlugin.parser },
    plugins: { "@graphql-eslint": graphqlPlugin },
    rules: {
      "@graphql-eslint/naming-convention": [
        "error",
        {
          types: "PascalCase",
          FieldDefinition: "camelCase",
          EnumValueDefinition: "UPPER_CASE",
          InputValueDefinition: "camelCase",
          "FieldDefinition[parent.name.value=Query]": { forbiddenPrefixes: ["get"] },
        },
      ],
      "@graphql-eslint/require-description": ["warn", { types: true, rootField: true }],
      "@graphql-eslint/require-deprecation-reason": "error",
      "@graphql-eslint/no-unreachable-types": "error",
      "@graphql-eslint/strict-id-in-types": ["error", { acceptedIdNames: ["id"], acceptedIdTypes: ["ID"] }],
      "@graphql-eslint/relay-connection-types": "warn",
      "@graphql-eslint/no-typename-prefix": "error",
    },
  },
];
```

```bash
npx eslint schema.graphql
#  12:3  error  Field "getProducts" should not be prefixed with "get"  naming-convention
```

Other linters: `graphql-schema-linter` (rule files, Ruby/Node heritage), Apollo's Studio linter, and Hive's policies. Lint operations too (`no-unused-fields`, `require-id-when-available` for cache normalization).

## Breaking-change detection

### What is breaking?

| Change | Breaking? |
|---|---|
| Remove a field, type, or enum value | Yes |
| Change a field's type from `String` to `Int` | Yes |
| Make a field non-null in output (`String` to `String!`) | Usually no, but clients that code for null still work |
| Make an output field nullable (`String!` to `String`) | Yes (clients assume non-null) |
| Make an input field/argument required | Yes |
| Make an input field optional | No |
| Add an optional argument | No |
| Add an enum value | Dangerous (clients with exhaustive switches) |
| Add a union member or interface implementation | Dangerous |
| Add a field or type | No |
| Deprecate a field | No |

### Compare schemas with GraphQL Inspector

```bash
npx graphql-inspector diff "git:origin/main:schema.graphql" "schema.graphql"
```

```text
Detected the following changes (3) between schemas:

✖  Field priceCents was removed from object type Product
✖  Field Query.products arg first changed type from Int to Int!
✔  Field description was added to object type Order
error Detected 2 breaking changes
```

### Check against real client usage

A schema registry knows which operations clients actually run, so removing a field nobody uses is allowed.

```mermaid
sequenceDiagram
    participant D as Developer
    participant CI as CI pipeline
    participant R as Schema registry
    participant P as Production traffic stats
    D->>CI: Open pull request with schema change
    CI->>R: check proposed schema
    R->>P: which operations use changed fields
    P-->>R: usage report
    R-->>CI: pass or fail with breaking list
    CI-->>D: status on pull request
    D->>CI: Merge
    CI->>R: publish new schema version
```

Registry options:

| Registry | Highlights |
|---|---|
| Apollo GraphOS (Studio) | Schema checks with operation traffic, composition for federation, launches, contracts |
| GraphQL Hive | Open source, self-hostable, checks, usage insights, CDN for schema |
| WunderGraph Cosmo | Open source federation platform with checks and analytics |
| Inspector + git | Free; static diff only, no usage data |

### GitHub Actions workflow

```yaml
name: schema-checks
on:
  pull_request:
    paths: ["app/**", "schema.graphql"]

jobs:
  schema:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }

      - uses: actions/setup-python@v5
        with: { python-version: "3.12" }
      - run: pip install -e ".[test]"

      - name: Export SDL from code
        run: strawberry export-schema app.schema:schema > schema.graphql

      - name: Snapshot unchanged or updated
        run: git diff --exit-code schema.graphql

      - uses: actions/setup-node@v4
        with: { node-version: 22 }

      - name: Lint
        run: npx eslint schema.graphql

      - name: Breaking changes vs main
        run: npx @graphql-inspector/cli diff "git:origin/main:schema.graphql" schema.graphql

      - name: Registry check (usage-aware)
        env:
          HIVE_TOKEN: ${{ secrets.HIVE_TOKEN }}
        run: npx @graphql-hive/cli schema:check schema.graphql

      - name: Run tests
        run: pytest -q
```

On merge to main, a second job runs `schema:publish` so the registry holds the latest contract and CDN artifact.

### Deprecation process

```graphql
type Product {
  price: Int @deprecated(reason: "Use priceCents. Removal planned 2027-03-01.")
  priceCents: Int!
}
```

1. Add the replacement; mark the old field `@deprecated` with a date and migration hint.
2. Watch usage metrics in the registry until the deprecated field reaches zero.
3. Remove it; the registry check passes because no operations use it.

## Client operation validation

**How it flows — validating client operations in CI**

```mermaid
flowchart LR
  A["Client code<br/>gql documents"]:::input --> B["Extract operations<br/>from source files"]:::step
  C["Schema<br/>from registry"]:::data --> D["Validate each operation<br/>graphql-inspector / eslint plugin"]:::logic
  B --> D
  D --> E{"All valid?"}:::logic
  E -->|yes| F["CI passes<br/>safe to deploy"]:::output
  E -->|no| G["Fail build<br/>unknown field or wrong type"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Operations in client code are checked against the current schema before merge, catching typos and removed fields at build time.

Validate client documents against the schema at build time:

```bash
npx graphql-inspector validate "src/**/*.graphql" schema.graphql
npx graphql-inspector coverage "src/**/*.graphql" schema.graphql   # which schema fields are used
```

Combined with codegen, a removed field becomes a TypeScript compile error in the client repository, before deploy.

## Load and performance testing

Functional tests do not catch a cost explosion. Replay real operations with k6:

```javascript
import http from "k6/http";
import { check } from "k6";

export const options = { vus: 20, duration: "30s", thresholds: { http_req_duration: ["p(95)<300"] } };

const QUERY = `query { products(first: 20) { id name priceCents } }`;

export default function () {
  const res = http.post("http://localhost:8000/graphql", JSON.stringify({ query: QUERY }),
    { headers: { "content-type": "application/json" } });
  check(res, { ok: (r) => r.status === 200 && !r.json("errors") });
}
```

## Common mistakes

- Asserting only HTTP 200 and ignoring the `errors` array.
- Testing resolvers with deep mocks of `info`, which breaks on refactors; execute real operations instead.
- Sharing mutable state (module-level repos) across tests so order matters.
- Snapshotting the SDL but never reviewing the diff.
- Schema checks that compare only static shape and ignore usage, blocking safe removals or missing risky ones.
- Leaving GraphiQL and introspection exposed in production.
- Not testing auth paths (anonymous, wrong role, wrong tenant).

## Key points
- Test at several levels: snapshot, unit, in-process execution, HTTP, and contract.
- Schema snapshots make any contract change an explicit, reviewable diff.
- `schema.execute` and `executeOperation` test real resolver wiring without HTTP; use `httpx` with ASGI transport for middleware and status behavior.
- Prefer fakes for repositories and mocks only for external I/O; count SQL statements to guard against N+1.
- Always assert on `errors` and on `extensions.code`, not only on `data`.
- GraphiQL, Apollo Sandbox, Nitro, and Voyager help explore and debug; keep them off in production.
- Lint schemas for naming, descriptions, deprecations, and pagination shape with GraphQL ESLint.
- Detect breaking changes in CI with Inspector (static) and a registry (usage-aware); treat adding enum values or union members as risky.
- Deprecate with a reason and date, then remove once usage reaches zero.

## Quiz
Q: What is the main purpose of a schema snapshot test?
- [ ] To measure latency
- [x] To make any change to the public schema an explicit, reviewable diff
- [ ] To generate client code
- [ ] To seed test data
Why: Comparing printed SDL to a committed file surfaces accidental contract changes.

Q: Which is a breaking change for clients?
- [ ] Adding a new field to a type
- [ ] Marking a field deprecated
- [x] Changing an output field from `String!` to `String`
- [ ] Adding an optional argument
Why: Clients that assume non-null may crash when null appears.

Q: What advantage does a registry check have over a plain schema diff?
- [ ] It runs without CI
- [x] It uses real operation traffic to decide whether a change actually affects clients
- [ ] It edits the schema automatically
- [ ] It bypasses code review
Why: A diff flags every removal; a registry can allow removals of unused fields and block used ones.

Q: Why is `server.executeOperation` (or `schema.execute`) useful in tests?
- [ ] It skips resolvers
- [ ] It requires a running database
- [x] It runs the full execution pipeline without HTTP overhead
- [ ] It disables validation
Why: Resolvers, loaders, and error handling run for real, only the transport is omitted.

Q: What should a test for a failing field assert on besides `data`?
- [ ] The server log text
- [ ] The HTTP method
- [x] The `errors` array including `extensions.code`
- [ ] The response size
Why: HTTP 200 can still carry errors, and clients branch on the code.

Q: What is the safest way to remove a field from a schema?
- [ ] Delete it immediately and tell clients
- [ ] Rename it quietly
- [x] Deprecate with a reason, monitor usage until zero, then remove
- [ ] Make it nullable
Why: Deprecation gives clients time and usage data confirms removal is safe.
