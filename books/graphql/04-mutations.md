<!-- part: Foundations -->
# Mutations

> Mutations are the write side of GraphQL; good mutation design uses a single input object, returns a payload with the changed data and typed errors, and is safe to retry.

## Query vs mutation semantics

Syntactically a mutation is a query with a different root. The difference is **execution**: root-level mutation fields run **serially** in document order, while root query fields may run in parallel. Nested fields under a mutation behave like normal fields.

```graphql
mutation {
  a: addToCart(productId: "P-1", quantity: 1) { itemCount }
  b: addToCart(productId: "P-2", quantity: 1) { itemCount }
}
```

`a` completes fully (including its sub-selection) before `b` starts, so `b` sees the effects of `a`.

```json
{
  "data": {
    "a": { "itemCount": 1 },
    "b": { "itemCount": 2 }
  }
}
```

Convention: mutation names are `verbNoun` (`createProduct`, `cancelOrder`, `addToCart`), never `getX` or `setEverything`.

## Design rule 1: one input object argument

Prefer a single `input` argument, conventionally named `input`, of type `<MutationName>Input!`.

```graphql
input CreateProductInput {
  title: String!
  description: String
  priceCents: Int!
  categoryId: ID!
  tags: [String!] = []
  clientMutationId: String
}
```

Why: adding optional fields stays backward compatible; clients send one variable; codegen yields one typed object; and it matches Relay's convention.

Compare the fragile alternative:

```graphql
# avoid
type Mutation {
  createProduct(title: String!, description: String, priceCents: Int!, categoryId: ID!, tags: [String!]): Product
}
```

Each new argument changes the field signature; long argument lists are error-prone.

## Design rule 2: payload types, not bare objects

Return a dedicated `<MutationName>Payload` object rather than the entity directly. A payload can later grow without breaking clients (extra objects, errors, edges).

```graphql
type CreateProductPayload {
  product: Product
  errors: [UserError!]!
}

type Mutation {
  createProduct(input: CreateProductInput!): CreateProductPayload!
}
```

### Return what changed

The payload should include every object the client may need to refresh its cache, including related ones, so the client does not need a follow-up query.

```graphql
type AddToCartPayload {
  cart: Cart
  cartLine: CartLine
  errors: [UserError!]!
}
```

Client-side caches normalize by `__typename` + `id`, so returning the updated `cart` and `cartLine` automatically updates every screen that shows them.

### Complete example: operation, variables, response

```graphql
mutation CreateProduct($input: CreateProductInput!) {
  createProduct(input: $input) {
    product {
      id
      title
      price { amount currency }
      category { name }
    }
    errors {
      field
      code
      message
    }
  }
}
```

```json
{
  "input": {
    "title": "Studio Mic",
    "priceCents": 14900,
    "categoryId": "C-9",
    "tags": ["audio", "usb"]
  }
}
```

```json
{
  "data": {
    "createProduct": {
      "product": {
        "id": "P-310",
        "title": "Studio Mic",
        "price": { "amount": "149.00", "currency": "USD" },
        "category": { "name": "Audio" }
      },
      "errors": []
    }
  }
}
```

## Server implementation in Strawberry + FastAPI

```python
# mutations.py
from typing import Annotated
import strawberry
from strawberry.types import Info

@strawberry.input
class CreateProductInput:
    title: str
    price_cents: int
    category_id: strawberry.ID
    description: str | None = None
    tags: list[str] = strawberry.field(default_factory=list)

@strawberry.type
class UserError:
    field: list[str] | None
    code: str
    message: str

@strawberry.type
class CreateProductPayload:
    product: Product | None
    errors: list[UserError]

def validate(input: CreateProductInput) -> list[UserError]:
    errors: list[UserError] = []
    if len(input.title.strip()) < 3:
        errors.append(UserError(field=["input", "title"], code="TOO_SHORT",
                                message="Title must have at least 3 characters"))
    if input.price_cents <= 0:
        errors.append(UserError(field=["input", "priceCents"], code="INVALID",
                                message="Price must be positive"))
    return errors

@strawberry.type
class Mutation:
    @strawberry.mutation
    async def create_product(self, info: Info, input: CreateProductInput) -> CreateProductPayload:
        errors = validate(input)
        if errors:
            return CreateProductPayload(product=None, errors=errors)

        db = info.context["db"]
        row = await db.insert_product(
            title=input.title.strip(),
            price_cents=input.price_cents,
            category_id=int(input.category_id),
            description=input.description,
            tags=input.tags,
        )
        return CreateProductPayload(
            product=Product(id=strawberry.ID(f"P-{row.id}"), title=row.title, price_cents=row.price_cents),
            errors=[],
        )

schema = strawberry.Schema(query=Query, mutation=Mutation)
```

## Error handling: errors in the payload

**How it flows — mutation with payload errors**

```mermaid
flowchart LR
  A["Mutation<br/>createUser(input)"]:::input --> B["Resolver<br/>validate input"]:::step
  B --> C{"Valid and<br/>allowed?"}:::logic
  C -->|yes| D["Write to DB<br/>in a transaction"]:::data
  C -->|no| E["Build user errors<br/>field + message"]:::warn
  D --> F["Payload<br/>user set, errors empty"]:::output
  E --> G["Payload<br/>user null, errors listed"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Expected failures like bad input are returned as data inside the payload, so the client reads them like any field instead of parsing the top-level errors array.

There are two error channels:

| Channel | Used for | Client reaction |
|---------|----------|-----------------|
| Top-level `errors` array | Unexpected failures: bugs, timeouts, auth failures, validation of the document | Show a generic failure, log, retry |
| Errors **in the payload** (domain errors) | Expected, user-fixable outcomes: invalid input, out of stock, duplicate email | Show messages next to form fields |

Domain errors are part of the schema, therefore typed and discoverable. Example failing response:

```json
{
  "data": {
    "createProduct": {
      "product": null,
      "errors": [
        { "field": ["input", "title"], "code": "TOO_SHORT", "message": "Title must have at least 3 characters" },
        { "field": ["input", "priceCents"], "code": "INVALID", "message": "Price must be positive" }
      ]
    }
  }
}
```

Note HTTP status is 200 and there is no top-level `errors`.

### Typed errors with unions

A more expressive approach models each error as its own type and returns a union:

```graphql
interface Error {
  message: String!
}

type OutOfStockError implements Error {
  message: String!
  productId: ID!
  available: Int!
}

type CouponExpiredError implements Error {
  message: String!
  expiredAt: DateTime!
}

type PlaceOrderSuccess {
  order: Order!
}

union PlaceOrderResult = PlaceOrderSuccess | OutOfStockError | CouponExpiredError

type Mutation {
  placeOrder(input: PlaceOrderInput!): PlaceOrderResult!
}
```

Client:

```graphql
mutation Place($input: PlaceOrderInput!) {
  placeOrder(input: $input) {
    __typename
    ... on PlaceOrderSuccess { order { id total { amount currency } } }
    ... on OutOfStockError { productId available message }
    ... on CouponExpiredError { expiredAt message }
  }
}
```

```json
{
  "input": {
    "lines": [{ "productId": "P-100", "quantity": 5 }],
    "couponCode": "SPRING"
  }
}
```

```json
{
  "data": {
    "placeOrder": {
      "__typename": "OutOfStockError",
      "productId": "P-100",
      "available": 2,
      "message": "Only 2 units of Mechanical Keyboard are available"
    }
  }
}
```

Strawberry:

```python
@strawberry.interface
class Error:
    message: str

@strawberry.type
class OutOfStockError(Error):
    product_id: strawberry.ID
    available: int

@strawberry.type
class CouponExpiredError(Error):
    expired_at: datetime.datetime

@strawberry.type
class PlaceOrderSuccess:
    order: Order

PlaceOrderResult = Annotated[
    PlaceOrderSuccess | OutOfStockError | CouponExpiredError,
    strawberry.union("PlaceOrderResult"),
]

@strawberry.type
class Mutation:
    @strawberry.mutation
    async def place_order(self, info: Info, input: PlaceOrderInput) -> PlaceOrderResult:
        try:
            order = await info.context["orders"].place(input)
        except OutOfStock as e:
            return OutOfStockError(message=str(e), product_id=e.product_id, available=e.available)
        except CouponExpired as e:
            return CouponExpiredError(message="Coupon expired", expired_at=e.at)
        return PlaceOrderSuccess(order=order)
```

| Pattern | Pros | Cons |
|---------|------|------|
| `errors: [UserError!]!` in payload | Simple, uniform, easy for forms | Error shape is generic |
| Union of typed errors | Precise, exhaustive client handling | More types, more client fragments |
| Top-level exceptions only | Easy to write | Not typed; mixes bugs with business outcomes |

Whichever you choose, apply it **consistently** across all mutations.

## Partial updates and null vs omitted

For update mutations clients often send only changed fields. Distinguish "not provided" from "set to null".

```graphql
input UpdateProductInput {
  id: ID!
  title: String
  description: String
  priceCents: Int
}
```

```json
{ "input": { "id": "P-100", "description": null } }
```

Here `description: null` means "clear the description", and omission of `title` means "leave unchanged". Strawberry exposes this with `strawberry.UNSET`:

```python
@strawberry.input
class UpdateProductInput:
    id: strawberry.ID
    title: str | None = strawberry.UNSET
    description: str | None = strawberry.UNSET
    price_cents: int | None = strawberry.UNSET

@strawberry.mutation
async def update_product(self, info: Info, input: UpdateProductInput) -> UpdateProductPayload:
    changes = {}
    for name in ("title", "description", "price_cents"):
        value = getattr(input, name)
        if value is not strawberry.UNSET:
            changes[name] = value
    # title cannot be nulled because the column is NOT NULL
    if "title" in changes and changes["title"] is None:
        return UpdateProductPayload(product=None, errors=[UserError(field=["input", "title"], code="NULL_NOT_ALLOWED", message="Title cannot be null")])
    row = await info.context["db"].update_product(int(input.id), **changes)
    return UpdateProductPayload(product=to_gql(row), errors=[])
```

## Multiple mutations in one request

Because root mutation fields run serially, a client can batch dependent writes in one HTTP request:

```graphql
mutation Checkout($cartInput: CreateCartInput!, $addr: AddressInput!) {
  cart: createCart(input: $cartInput) { cart { id } }
  address: saveAddress(input: $addr) { address { id } }
  order: placeOrder(input: { fromCart: true }) { order { id status } }
}
```

Important caveats:

- **No transaction across fields.** If the second mutation fails, the first stays committed. GraphQL gives you ordering, not atomicity.
- A failing non-null root field nulls `data` entirely (null propagation), potentially hiding successful earlier writes from the response. Return nullable payload fields, or keep payloads non-null and signal failure inside them.
- If atomicity is needed, design a single coarse-grained mutation (`checkout`) that performs a DB transaction on the server.

```mermaid
sequenceDiagram
    participant C as Client
    participant G as GraphQL server
    participant D as Database
    C->>G: mutation with 3 root fields
    G->>D: addToCart (commit)
    D-->>G: ok
    G->>D: saveAddress (commit)
    D-->>G: error
    G-->>C: data with 2 results and 1 error entry
    Note over G,D: first commit is not rolled back
```

## Idempotency keys

**How it flows — safe retry with an idempotency key**

```mermaid
flowchart LR
  A["Client<br/>mutation + idempotencyKey: k1"]:::input --> B{"Key k1 seen<br/>before?"}:::logic
  B -->|no| C["Run mutation<br/>charge the card once"]:::step
  C --> D["Store key and result<br/>in DB or Redis with TTL"]:::data
  D --> E["Return result"]:::output
  B -->|yes| F["Load stored result<br/>skip the work"]:::data
  F --> G["Return same result<br/>no duplicate charge"]:::output
  H["Network timeout<br/>client retries"]:::warn --> A
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The first call does the work and records the result under the key; any retry with the same key just replays that result.

Networks retry. If a client resends `placeOrder` after a timeout, you must not create two orders. Add an idempotency key to the input (or send it in an HTTP header) and store the result.

```graphql
input PlaceOrderInput {
  idempotencyKey: String!
  lines: [OrderLineInput!]!
  couponCode: String
}
```

Server logic:

```python
import hashlib, json

@strawberry.mutation
async def place_order(self, info: Info, input: PlaceOrderInput) -> PlaceOrderPayload:
    db = info.context["db"]
    user_id = info.context["user"].id
    fingerprint = hashlib.sha256(
        json.dumps({"lines": [(l.product_id, l.quantity) for l in input.lines],
                    "coupon": input.coupon_code}, sort_keys=True).encode()
    ).hexdigest()

    async with db.transaction():
        existing = await db.get_idempotency(user_id, input.idempotency_key)
        if existing:
            if existing.fingerprint != fingerprint:
                return PlaceOrderPayload(
                    order=None,
                    errors=[UserError(field=["input", "idempotencyKey"], code="KEY_REUSED",
                                      message="Key already used with a different request")],
                )
            return PlaceOrderPayload(order=await db.order(existing.order_id), errors=[])

        order = await create_order(db, user_id, input)
        await db.save_idempotency(user_id, input.idempotency_key, fingerprint, order.id)
    return PlaceOrderPayload(order=order, errors=[])
```

Supporting table (unique constraint enforces the rule under concurrency):

```sql
CREATE TABLE idempotency_keys (
    user_id     BIGINT      NOT NULL,
    key         VARCHAR(64) NOT NULL,
    fingerprint CHAR(64)    NOT NULL,
    order_id    BIGINT      NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, key)
);
```

Rules: scope keys per user, compare request fingerprints, expire keys after 24-72 hours, and return the original result on replay.

Client retry sample:

```json
{
  "input": {
    "idempotencyKey": "6d1f4a52-6a3c-4b5e-9a1f-1c0a8d2b9f10",
    "lines": [{ "productId": "P-100", "quantity": 1 }]
  }
}
```

Generate the key once per user intent (button click), not once per HTTP attempt.

## File uploads (multipart request spec)

JSON cannot carry binary. The community **GraphQL multipart request specification** sends a `multipart/form-data` body with three kinds of parts: `operations`, `map`, and the files.

Schema:

```graphql
scalar Upload

input AttachImageInput {
  productId: ID!
  altText: String
}

type AttachImagePayload {
  imageUrl: URL
  errors: [UserError!]!
}

type Mutation {
  attachProductImage(input: AttachImageInput!, file: Upload!): AttachImagePayload!
}
```

The request:

```bash
curl http://localhost:8000/graphql \
  -F operations='{
        "query": "mutation($input: AttachImageInput!, $file: Upload!) { attachProductImage(input: $input, file: $file) { imageUrl errors { message } } }",
        "variables": { "input": { "productId": "P-100", "altText": "Front view" }, "file": null }
      }' \
  -F map='{ "0": ["variables.file"] }' \
  -F 0=@keyboard.jpg
```

| Part | Content |
|------|---------|
| `operations` | Normal GraphQL request JSON, file variables set to `null` |
| `map` | JSON mapping each file part name to the variable path(s) it fills |
| `0`, `1`, ... | The binary files |

Response:

```json
{
  "data": {
    "attachProductImage": {
      "imageUrl": "https://cdn.example.com/products/P-100/front-4f9a.jpg",
      "errors": []
    }
  }
}
```

Strawberry supports this natively with `strawberry.file_uploads.Upload`:

```python
import uuid
from strawberry.file_uploads import Upload

MAX_BYTES = 5 * 1024 * 1024
ALLOWED = {"image/jpeg", "image/png", "image/webp"}

@strawberry.type
class AttachImagePayload:
    image_url: str | None
    errors: list[UserError]

@strawberry.type
class Mutation:
    @strawberry.mutation
    async def attach_product_image(self, info: Info, input: AttachImageInput, file: Upload) -> AttachImagePayload:
        if file.content_type not in ALLOWED:
            return AttachImagePayload(image_url=None, errors=[UserError(field=["file"], code="UNSUPPORTED_TYPE", message="Use JPEG, PNG or WebP")])
        data = await file.read()
        if len(data) > MAX_BYTES:
            return AttachImagePayload(image_url=None, errors=[UserError(field=["file"], code="TOO_LARGE", message="Max 5 MB")])
        key = f"products/{input.product_id}/{uuid.uuid4().hex}"
        url = await info.context["storage"].put(key, data, file.content_type)
        return AttachImagePayload(image_url=url, errors=[])
```

FastAPI integration needs `python-multipart` installed. Notes:

- Multipart bypasses some JSON-oriented protections; enable CSRF protection (require a custom header such as `Apollo-Require-Preflight`).
- Enforce size limits at the reverse proxy too.
- **Production alternative**: a mutation `createUpload(filename, contentType)` that returns a pre-signed object-storage URL; the client PUTs the file directly and then calls `attachProductImage(uploadId:)`. This keeps large binaries off the GraphQL server.

```graphql
type UploadTarget {
  uploadId: ID!
  url: URL!
  headers: [Header!]!
  expiresAt: DateTime!
}
```

## Authorization and transactions

- Check permissions **inside** the mutation (or with permission classes), not just at the gateway.
- Wrap multi-row writes in a database transaction in the resolver; GraphQL will not do it for you.
- After commit, publish events (chapter 5) so subscriptions and caches update. Use the outbox pattern if you must not lose events.

## Common mistakes

- Using `Query` fields with side effects; caches and GET requests will replay them.
- Returning bare entities, which leaves no room for errors or extra data.
- One giant `updateEverything(input)` mutation; prefer intent-revealing mutations (`cancelOrder`, `changeShippingAddress`).
- Assuming multiple mutations in one request are atomic.
- Accepting `Upload` without type and size checks.
- Throwing exceptions for business rules, so forms cannot map errors to fields.

## Key points

- Mutations run root fields serially in order; queries may run them in parallel.
- Use one `input` argument and a dedicated payload type per mutation to keep schemas evolvable.
- Return everything that changed so client caches update without refetching.
- Put expected, user-fixable failures in the payload (or a union of error types); reserve top-level errors for unexpected failures.
- Distinguish omitted from `null` in partial updates with `UNSET`.
- Batched mutations are ordered but not transactional; design coarse-grained mutations when atomicity matters.
- Idempotency keys with a unique constraint and request fingerprint make retries safe.
- File uploads use the multipart spec (`operations`, `map`, files); validate type and size, or use pre-signed URLs.
- Name mutations as verb phrases that express business intent.

## Quiz
Q: What is the guaranteed difference in execution between queries and mutations?
- [ ] Mutations use POST, queries use GET
- [x] Root mutation fields execute serially in order; root query fields may execute in parallel
- [ ] Mutations cannot have sub-selections
- [ ] Mutations skip validation
Why: The spec mandates serial execution of top-level mutation fields.

Q: Why return a payload type instead of the entity directly?
- [ ] Payloads are faster
- [ ] The spec requires it
- [x] Payloads can later add errors or related objects without breaking clients
- [ ] Entities cannot be returned from mutations
Why: A wrapper type gives room to evolve the response shape.

Q: Three mutations in one request: the second fails. What happens to the first?
- [ ] It is rolled back automatically
- [x] It stays committed, because GraphQL provides ordering but no cross-field transaction
- [ ] It is retried
- [ ] The server hides it
Why: Each root field is independent; atomicity must be implemented server-side.

Q: What is the purpose of an idempotency key?
- [ ] To encrypt the request
- [ ] To authenticate the user
- [x] To make retried requests return the original result instead of duplicating the action
- [ ] To order mutations
Why: The server stores the first result under the key and replays it.

Q: In the multipart upload spec, what does the `map` part do?
- [ ] Holds the file bytes
- [x] Links each uploaded file part to a variable path in `operations`
- [ ] Declares the schema
- [ ] Sets size limits
Why: It maps part names such as `0` to paths like `variables.file`.

Q: A client sends `{"description": null}` in an update input and omits `title`. What should the server do?
- [ ] Ignore both
- [ ] Set both to null
- [x] Clear the description and leave the title unchanged
- [ ] Reject the request
Why: Explicit null means "set to null", while omission means "no change".
