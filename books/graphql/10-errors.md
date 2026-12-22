<!-- part: Production -->
# Error Handling

> GraphQL returns HTTP 200 with a `data` and an `errors` array, so you must design error semantics deliberately: transport errors, partial failures, and typed domain errors modeled in the schema.

## How GraphQL errors differ from REST

In REST, the status code is the primary signal: 404, 422, 500. In GraphQL over HTTP, a request that was parsed and executed returns **200 OK** even when some or all fields failed. The response body carries the truth.

A GraphQL response is a JSON map with up to three top-level keys:

| Key | Meaning |
|---|---|
| `data` | Result of execution. `null` if the error happened before execution (parse/validation) or a non-null field bubbled up to the root. |
| `errors` | A non-empty list of error objects. Absent when everything succeeded. |
| `extensions` | Free-form server metadata (tracing, cost, request IDs). |

Under the newer GraphQL-over-HTTP spec, `application/graphql-response+json` clients may see 4xx for requests that fail before execution (malformed JSON, parse error, validation error), while `application/json` clients keep the legacy always-200 behavior. Know both, because interviewers ask.

```mermaid
flowchart TD
    A["HTTP request"] --> B{"Valid JSON body?"}
    B -->|"no"| C["400 / errors, no data"]
    B -->|"yes"| D{"Parses as GraphQL?"}
    D -->|"no"| E["Syntax error, no data"]
    D -->|"yes"| F{"Passes validation?"}
    F -->|"no"| G["Validation errors, no data"]
    F -->|"yes"| H["Execute resolvers"]
    H --> I{"Resolver raised?"}
    I -->|"no"| J["data only"]
    I -->|"yes"| K["data + errors (partial)"]
```

## Anatomy of an error object

Each entry in `errors` follows the spec:

| Field | Required | Purpose |
|---|---|---|
| `message` | yes | Human-readable description. |
| `locations` | no | List of `{line, column}` in the request document. |
| `path` | no | Response path to the failing field, e.g. `["order", "items", 2, "price"]`. Integers are list indices. |
| `extensions` | no | Machine-readable details: `code`, `retryAfter`, `field`, etc. |

### Schema used throughout this chapter

```graphql
type Query {
  user(id: ID!): User
  orders(first: Int = 10): [Order!]!
  me: User!
}

type Mutation {
  createUser(input: CreateUserInput!): CreateUserResult!
  placeOrder(input: PlaceOrderInput!): PlaceOrderPayload!
}

type User {
  id: ID!
  email: String!
  name: String!
  creditScore: Int
}

type Order {
  id: ID!
  total: Float!
  items: [OrderItem!]!
}

type OrderItem {
  sku: String!
  quantity: Int!
  price: Float
}

input CreateUserInput {
  email: String!
  name: String!
}
```

### A syntax error

```graphql
query { user(id: 1 { name } }
```

```json
{
  "errors": [
    {
      "message": "Syntax Error: Expected Name, found \"{\".",
      "locations": [{ "line": 1, "column": 22 }]
    }
  ]
}
```

No `data` key at all, because execution never started.

### A validation error

```graphql
query { user(id: "1") { nickname } }
```

```json
{
  "errors": [
    {
      "message": "Cannot query field \"nickname\" on type \"User\".",
      "locations": [{ "line": 1, "column": 24 }],
      "extensions": { "code": "GRAPHQL_VALIDATION_FAILED" }
    }
  ]
}
```

### A resolver error with a path

```graphql
query {
  orders(first: 2) {
    id
    items { sku price }
  }
}
```

```json
{
  "data": {
    "orders": [
      { "id": "1", "items": [{ "sku": "A1", "price": 9.99 }] },
      { "id": "2", "items": [{ "sku": "B2", "price": null }] }
    ]
  },
  "errors": [
    {
      "message": "Pricing service unavailable",
      "locations": [{ "line": 5, "column": 17 }],
      "path": ["orders", 1, "items", 0, "price"],
      "extensions": { "code": "UPSTREAM_UNAVAILABLE", "retryable": true }
    }
  ]
}
```

`price` is nullable, so the error nulls just that field. This is **partial data**.

## Null propagation and partial data

The execution algorithm is simple but surprising:

1. A resolver throws. The error is recorded with its `path`.
2. The field value becomes `null`.
3. If the field type is **non-null** (`!`), the null is invalid, so the *parent* becomes null instead.
4. This repeats upward until a nullable parent absorbs it, or `data` itself becomes `null`.

```mermaid
flowchart TD
    A["Query.orders: [Order!]!"] --> B["Order: nullable? no (Order!)"]
    B --> C["OrderItem.sku: String!"]
    C --> D["resolver throws"]
    D --> E["sku null invalid, item null"]
    E --> F["item null invalid, order null"]
    F --> G["order null invalid, orders null"]
    G --> H["orders null invalid, data null"]
```

In the schema above, `orders: [Order!]!` and `items: [OrderItem!]!` and `sku: String!` are all non-null. If `sku` fails, the whole response collapses to `"data": null`. This is the single most common production surprise.

**Design rule:** make fields that depend on flaky downstream systems nullable (`price: Float`, `creditScore: Int`). Reserve `!` for values you can always produce (IDs, values on the owning row).

| Choice | Effect of a failure |
|---|---|
| `price: Float` | Only `price` is null; siblings survive. |
| `price: Float!` | Bubbles to the nearest nullable ancestor. |
| `[Item!]` | An item error nulls the whole list. |
| `[Item]` | An item error nulls one entry. |

## Throwing errors in resolvers

### Strawberry (Python)

```python
import strawberry
from graphql import GraphQLError


@strawberry.type
class User:
    id: strawberry.ID
    email: str
    name: str


USERS = {"1": User(id=strawberry.ID("1"), email="ada@example.com", name="Ada")}


@strawberry.type
class Query:
    @strawberry.field
    def user(self, id: strawberry.ID) -> User | None:
        user = USERS.get(str(id))
        if user is None:
            raise GraphQLError(
                f"User {id} not found",
                extensions={"code": "NOT_FOUND", "resource": "User", "id": str(id)},
            )
        return user


schema = strawberry.Schema(query=Query)

if __name__ == "__main__":
    result = schema.execute_sync('{ user(id: "42") { name } }')
    print(result.data)      # {'user': None}
    print(result.errors[0].message)     # User 42 not found
    print(result.errors[0].extensions)  # {'code': 'NOT_FOUND', ...}
```

### Apollo Server (Node)

```javascript
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { GraphQLError } from "graphql";

const typeDefs = `#graphql
  type User { id: ID! name: String! }
  type Query { user(id: ID!): User }
`;

const users = new Map([["1", { id: "1", name: "Ada" }]]);

const resolvers = {
  Query: {
    user: (_, { id }) => {
      const u = users.get(id);
      if (!u) {
        throw new GraphQLError(`User ${id} not found`, {
          extensions: { code: "NOT_FOUND", http: { status: 404 } },
        });
      }
      return u;
    },
  },
};

const server = new ApolloServer({ typeDefs, resolvers });
const { url } = await startStandaloneServer(server, { listen: { port: 4000 } });
console.log(`Server ready at ${url}`);
```

Note `http.status` in Apollo Server 4: it lets you override the HTTP status when the error aborts the whole operation. Use it sparingly.

## Standard error codes

Agree on a small vocabulary and document it. A common set (many borrowed from Apollo):

| Code | When | Retry? |
|---|---|---|
| `GRAPHQL_PARSE_FAILED` | Syntax error | No |
| `GRAPHQL_VALIDATION_FAILED` | Unknown field, wrong type | No |
| `BAD_USER_INPUT` | Argument semantically invalid | No, fix input |
| `UNAUTHENTICATED` | No or expired credentials | After login |
| `FORBIDDEN` | Authenticated but not allowed | No |
| `NOT_FOUND` | Entity absent | No |
| `CONFLICT` | Version or uniqueness clash | Maybe |
| `RATE_LIMITED` | Quota hit; include `retryAfter` | Yes, later |
| `UPSTREAM_UNAVAILABLE` | Downstream outage | Yes |
| `INTERNAL_SERVER_ERROR` | Unexpected bug | Maybe |

Clients branch on `extensions.code`, never on `message`, because messages are for humans and may change or be localized.

## Two kinds of errors: exceptional vs expected

**How it flows — choosing the error channel**

```mermaid
flowchart TD
  A["Something went wrong<br/>in a resolver"]:::warn --> B{"Can the client<br/>act on it?"}:::logic
  B -->|yes, expected| C["Return typed result<br/>union member or payload error"]:::step
  C --> D["data.createUser<br/>EmailTaken { message }"]:::output
  B -->|no, unexpected| E["Raise exception<br/>bug, outage, timeout"]:::step
  E --> F["Mask message<br/>log with correlation ID"]:::logic
  F --> G["errors array<br/>code INTERNAL_SERVER_ERROR"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Domain outcomes the user can fix belong in the schema; surprises go to the errors array with details hidden from clients.

The central design idea of this chapter:

- **Exceptional errors** (bugs, outages, auth failure, timeouts). Use the top-level `errors` array.
- **Expected domain outcomes** (email already taken, card declined, validation failed). Model them **in the schema** as types. They are part of the contract and fully typed, discoverable, and documented by introspection.

Putting business failures in `errors` forces clients to parse strings or `extensions` blobs with no type safety. Typed results let code generators produce exhaustive switch statements.

## Result types with unions

```graphql
union CreateUserResult = User | ValidationError | EmailTakenError

interface Error {
  message: String!
}

type ValidationError implements Error {
  message: String!
  field: String!
}

type EmailTakenError implements Error {
  message: String!
  existingUserId: ID!
}
```

Client operation:

```graphql
mutation CreateUser($input: CreateUserInput!) {
  createUser(input: $input) {
    __typename
    ... on User { id email name }
    ... on ValidationError { message field }
    ... on EmailTakenError { message existingUserId }
  }
}
```

Variables and responses:

```json
{ "input": { "email": "ada@example.com", "name": "Ada" } }
```

```json
{
  "data": {
    "createUser": {
      "__typename": "EmailTakenError",
      "message": "That email is already registered",
      "existingUserId": "17"
    }
  }
}
```

Note: no `errors` array and the field is non-null (`CreateUserResult!`). The failure is just another valid shape.

### Full Strawberry implementation

```python
from __future__ import annotations

import re
from typing import Annotated

import strawberry

_USERS: dict[str, "User"] = {}


@strawberry.type
class User:
    id: strawberry.ID
    email: str
    name: str


@strawberry.interface
class Error:
    message: str


@strawberry.type
class ValidationError(Error):
    field: str


@strawberry.type
class EmailTakenError(Error):
    existing_user_id: strawberry.ID


CreateUserResult = Annotated[
    User | ValidationError | EmailTakenError,
    strawberry.union("CreateUserResult"),
]


@strawberry.input
class CreateUserInput:
    email: str
    name: str


EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@strawberry.type
class Query:
    @strawberry.field
    def ping(self) -> str:
        return "pong"


@strawberry.type
class Mutation:
    @strawberry.mutation
    def create_user(self, input: CreateUserInput) -> CreateUserResult:
        if not EMAIL_RE.match(input.email):
            return ValidationError(message="Invalid email format", field="email")
        if not input.name.strip():
            return ValidationError(message="Name is required", field="name")
        for u in _USERS.values():
            if u.email.lower() == input.email.lower():
                return EmailTakenError(
                    message="That email is already registered",
                    existing_user_id=u.id,
                )
        uid = strawberry.ID(str(len(_USERS) + 1))
        user = User(id=uid, email=input.email, name=input.name.strip())
        _USERS[str(uid)] = user
        return user


schema = strawberry.Schema(query=Query, mutation=Mutation)

if __name__ == "__main__":
    q = """
    mutation($i: CreateUserInput!) {
      createUser(input: $i) {
        __typename
        ... on User { id email }
        ... on ValidationError { field message }
        ... on EmailTakenError { existingUserId }
      }
    }
    """
    for email in ["bad", "a@x.io", "a@x.io"]:
        r = schema.execute_sync(q, variable_values={"i": {"email": email, "name": "A"}})
        print(r.data)
    # {'createUser': {'__typename': 'ValidationError', 'field': 'email', ...}}
    # {'createUser': {'__typename': 'User', 'id': '1', 'email': 'a@x.io'}}
    # {'createUser': {'__typename': 'EmailTakenError', 'existingUserId': '1'}}
```

### Payload pattern (alternative)

The other popular approach is a payload with an `errors` list, used by GitHub and Shopify:

```graphql
type PlaceOrderPayload {
  order: Order
  userErrors: [UserError!]!
}

type UserError {
  field: [String!]
  message: String!
  code: OrderErrorCode!
}

enum OrderErrorCode {
  OUT_OF_STOCK
  PAYMENT_DECLINED
  INVALID_QUANTITY
}
```

| Aspect | Union result | Payload with `userErrors` |
|---|---|---|
| Type safety per outcome | Strong, exhaustive | Weaker, both fields nullable |
| Multiple errors at once | Needs a list wrapper type | Natural |
| Schema evolution | Adding a member is breaking for strict clients | Adding an enum value similarly risky |
| Codegen ergonomics | Discriminated union | Optional fields |
| Familiarity | Newer | Widely used |

A hybrid works well: `union PlaceOrderResult = PlaceOrderSuccess | PlaceOrderFailure` where `PlaceOrderFailure { errors: [UserError!]! }`.

### Evolving unions safely

Adding a new member to a union can break clients that use exhaustive `switch`. Mitigation: always include a default branch (`... on Error { message }` using the interface) so unknown members still render a message.

```graphql
mutation {
  createUser(input: { email: "x", name: "X" }) {
    ... on User { id }
    ... on Error { message }
  }
}
```

## Handling errors in the client

```javascript
async function createUser(input) {
  const res = await fetch("http://localhost:4000/graphql", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: `mutation($input: CreateUserInput!) {
        createUser(input: $input) {
          __typename
          ... on User { id email }
          ... on ValidationError { field message }
          ... on EmailTakenError { message }
        }
      }`,
      variables: { input },
    }),
  });
  const body = await res.json();

  if (body.errors?.length) {
    const code = body.errors[0].extensions?.code;
    if (code === "UNAUTHENTICATED") return redirectToLogin();
    throw new Error(body.errors.map((e) => e.message).join("; "));
  }

  const r = body.data.createUser;
  switch (r.__typename) {
    case "User": return { ok: true, user: r };
    case "ValidationError": return { ok: false, field: r.field, message: r.message };
    case "EmailTakenError": return { ok: false, message: r.message };
    default: throw new Error("Unhandled result " + r.__typename);
  }
}
```

Apollo Client's `errorPolicy` controls how `errors` plus `data` combine:

| `errorPolicy` | Behavior |
|---|---|
| `none` (default) | Any error: result `data` is discarded, `error` set. |
| `ignore` | Errors dropped, `data` returned. |
| `all` | Both `data` and `errors` delivered, so partial data renders. |

For dashboards that tolerate partial failure, use `errorPolicy: "all"`.

## Masking internal errors

**How it flows — error masking pipeline**

```mermaid
flowchart LR
  A["Resolver raises<br/>DB connection refused"]:::warn --> B["Execution captures<br/>GraphQLError with path"]:::step
  B --> C{"Safe, public<br/>error type?"}:::logic
  C -->|yes| D["Keep message<br/>and extensions.code"]:::output
  C -->|no| E["Log full stack<br/>with correlation ID"]:::data
  E --> F["Replace message<br/>Internal server error"]:::step
  F --> G["Client sees<br/>code + correlationId only"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Internal details stay in server logs; the client gets a generic message plus an ID support can use to find the trace.

Unhandled exceptions often contain SQL fragments, hostnames, or stack traces. Leaking them is an information disclosure vulnerability. Rules:

1. Expected errors (`GraphQLError` with a code) pass through.
2. Everything else becomes `INTERNAL_SERVER_ERROR` with a generic message and a **correlation ID**; log the details server-side.
3. Never include `stacktrace` extensions in production (Apollo hides it when `NODE_ENV=production`, or set `includeStacktraceInErrorResponses: false`).

### Strawberry: SchemaExtension to mask errors

```python
import logging
import uuid

import strawberry
from graphql import GraphQLError
from strawberry.extensions import MaskErrors

log = logging.getLogger("graphql")


class SafeError(Exception):
    """Errors that may be shown to clients."""


def should_mask(error: GraphQLError) -> bool:
    return not isinstance(error.original_error, (SafeError, GraphQLError)) \
        and error.original_error is not None


@strawberry.type
class Query:
    @strawberry.field
    def boom(self) -> str:
        raise RuntimeError("connection to db-prod-3.internal:5432 refused")

    @strawberry.field
    def friendly(self) -> str:
        raise SafeError("Please try again later")


schema = strawberry.Schema(
    query=Query,
    extensions=[MaskErrors(should_mask_error=should_mask)],
)

r = schema.execute_sync("{ boom }")
print(r.errors[0].message)   # Unexpected error.
r = schema.execute_sync("{ friendly }")
print(r.errors[0].message)   # Please try again later
```

### Adding a correlation ID in Strawberry via a custom extension

```python
from strawberry.extensions import SchemaExtension


class CorrelationId(SchemaExtension):
    def on_operation(self):
        self.request_id = str(uuid.uuid4())
        yield
        result = self.execution_context.result
        if result and result.errors:
            for err in result.errors:
                log.error("gql error id=%s path=%s", self.request_id, err.path,
                          exc_info=err.original_error)
        if result is not None:
            result.extensions = {**(result.extensions or {}), "requestId": self.request_id}
```

### Apollo Server: formatError

```javascript
import { unwrapResolverError } from "@apollo/server/errors";
import { randomUUID } from "node:crypto";

const server = new ApolloServer({
  typeDefs,
  resolvers,
  includeStacktraceInErrorResponses: false,
  formatError: (formatted, error) => {
    const original = unwrapResolverError(error);
    const id = randomUUID();
    const known = ["NOT_FOUND", "BAD_USER_INPUT", "UNAUTHENTICATED", "FORBIDDEN"];
    if (known.includes(formatted.extensions?.code)) return formatted;
    console.error({ id, path: formatted.path, err: original });
    return {
      message: "Internal error",
      path: formatted.path,
      extensions: { code: "INTERNAL_SERVER_ERROR", errorId: id },
    };
  },
});
```

Support staff can search logs for `errorId` when a user reports a problem.

## Validation of inputs: where to put it

| Layer | Catches | Reports as |
|---|---|---|
| Schema types | Wrong type, missing required | Validation error (400-ish) |
| Custom scalars (`Email`, `PositiveInt`) | Format violations | Variable coercion error |
| Resolver/domain logic | Uniqueness, cross-field rules | Union/payload error |

Custom scalar failures are reported as errors before execution and cannot be nicely typed per field, so prefer plain `String` plus domain validation when you want rich error types, or use a scalar when the failure is clearly a client bug.

## Errors in subscriptions, batch, and defer

- **Subscriptions:** an error inside the event stream resolver sends an `error` or `next` message with `errors`; the stream may remain alive. Errors in the subscribe function terminate the stream.
- **Batched requests** (array of operations): each element has its own result and errors.
- **`@defer` / `@stream`:** incremental payloads carry their own `errors` and `path`, so a late failure affects only its fragment.

## Testing error behavior

```python
import pytest
from schema import schema


@pytest.mark.parametrize(
    "email,typename",
    [("nope", "ValidationError"), ("ok@x.io", "User")],
)
def test_create_user_union(email, typename):
    q = "mutation($i: CreateUserInput!){ createUser(input:$i){ __typename } }"
    r = schema.execute_sync(q, variable_values={"i": {"email": email, "name": "N"}})
    assert r.errors is None
    assert r.data["createUser"]["__typename"] == typename


def test_not_found_has_code():
    r = schema.execute_sync('{ user(id: "999") { id } }')
    assert r.data == {"user": None}
    assert r.errors[0].extensions["code"] == "NOT_FOUND"
```

## Common mistakes

- Returning 500s or throwing for validation failures that clients are expected to handle.
- Making everything non-null, causing whole-response nulls from one flaky field.
- Parsing `message` text on the client.
- Leaking stack traces and SQL.
- Wrapping every error in `extensions.code = "ERROR"` so nothing is actionable.
- Monitoring only HTTP status: a failing GraphQL service can show 100% 200s. Alert on the rate of responses with `errors` instead, grouped by `extensions.code`.

## Key points
- GraphQL responses commonly return HTTP 200 even when `errors` is present; inspect the body, not just the status.
- An error has `message`, optional `locations`, `path`, and `extensions`; put machine-readable `code` in `extensions`.
- `data` plus `errors` together is valid partial data; a non-null field failure propagates null to the nearest nullable parent.
- Make fields that depend on unreliable sources nullable to limit blast radius.
- Model expected business failures in the schema with unions or payload `userErrors`; reserve `errors` for exceptional problems.
- Add a catch-all `Error` interface fragment on clients so new union members do not break them.
- Mask unexpected exceptions, attach a correlation ID, and log details server-side.
- Use Apollo Client `errorPolicy: "all"` to render partial data.
- Monitor error rate by `extensions.code`, since HTTP status will not reveal GraphQL failures.

## Quiz
Q: A query returns `{"data": {"user": null}, "errors": [...]}` with HTTP 200. What is this?
- [ ] An invalid response that violates the spec
- [x] A valid partial result where the failing field was nullable
- [ ] A transport-level failure
- [ ] A validation error
Why: The spec allows `data` and `errors` together; the field became null because it was nullable.

Q: `sku: String!` inside `items: [OrderItem!]!` inside `orders: [Order!]!` throws in a resolver. What happens?
- [ ] Only `sku` becomes null
- [ ] Only that one order is removed
- [x] Null propagates up through every non-null ancestor, potentially making `data` null
- [ ] The server returns HTTP 500
Why: A null in a non-null position invalidates the parent, repeating until a nullable field or the root.

Q: What does the `path` entry `["orders", 1, "items", 0, "price"]` indicate?
- [ ] The location of the error in the query text
- [x] The response position of the failing field; integers are list indexes
- [ ] The file in the server where the error was thrown
- [ ] The order of resolver execution
Why: `path` identifies the response field, while `locations` points into the query document.

Q: Why model `EmailTakenError` as a union member rather than a top-level error?
- [ ] Top-level errors cannot contain messages
- [ ] Unions are faster to execute
- [x] It is an expected outcome that should be typed, discoverable, and handled exhaustively by clients
- [ ] The spec forbids custom error codes
Why: Domain outcomes belong in the contract so codegen can enforce handling.

Q: Which Apollo Client `errorPolicy` delivers both `data` and `errors` to the component?
- [ ] `none`
- [ ] `ignore`
- [x] `all`
- [ ] `partial`
Why: `all` keeps partial data alongside the errors; `none` discards data and `ignore` drops errors.

Q: What is the best way to handle an unexpected database exception in a resolver?
- [ ] Return the raw exception message so clients can debug
- [ ] Include the stack trace in `extensions` only for admins by checking a header
- [x] Log it with a correlation ID and return a generic `INTERNAL_SERVER_ERROR` containing only the ID
- [ ] Swallow it and return null with no error
Why: Masking prevents information disclosure while the ID lets you find the full details in logs.
