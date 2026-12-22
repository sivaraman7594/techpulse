<!-- part: Execution -->
# Schema Design

> A good GraphQL schema models the product domain for client use cases, names things consistently, uses nullability deliberately, and evolves by adding and deprecating rather than versioning.

## Design principles

1. **Model the domain, not the database.** The schema is a product API. Tables, join tables and foreign keys are implementation details.
2. **Design from client demand.** Start with the screens and the data each needs, then derive types and fields.
3. **Be specific.** Prefer precise types (enums, custom scalars, input objects) over `String` and `JSON`.
4. **Make illegal states unrepresentable** where the type system allows.
5. **Evolve, do not version.** Additive changes plus deprecation keep one live schema.

## Naming conventions

| Element | Convention | Good | Bad |
|---------|-----------|------|-----|
| Types | PascalCase nouns | `Order`, `OrderLine` | `order`, `OrderLineItemData` |
| Fields | camelCase | `createdAt`, `priceCents` | `created_at`, `CreatedAt` |
| Arguments | camelCase | `first`, `after`, `orderBy` | `page_size` |
| Enum types | PascalCase | `OrderStatus` | `order_status` |
| Enum values | SCREAMING_SNAKE_CASE | `PENDING`, `OUT_OF_STOCK` | `Pending` |
| Input types | `<Thing>Input` | `AddressInput` | `AddressArgs` |
| Mutations | `verbNoun` | `cancelOrder` | `orderCancel`, `cancel` |
| Mutation input / payload | `<Mutation>Input` / `<Mutation>Payload` | `CancelOrderInput` | `CancelOrderData` |
| Booleans | `is`/`has`/`can` or adjective | `isActive`, `inStock` | `active_flag` |
| Lists | Plural | `orders`, `tags` | `orderList` |
| Connections | `<Type>Connection` / `<Type>Edge` | `OrderConnection` | `OrderPage` |
| Subscriptions | Event in past tense | `orderStatusChanged` | `watchOrder` |

Additional rules:

- Do not prefix types with the service name or `Type` (`GQLProduct`, `ProductType`).
- Do not repeat the parent: `Order.status`, not `Order.orderStatus`.
- Avoid abbreviations and implementation words (`dto`, `info`, `data`).
- Strawberry converts snake_case Python names to camelCase automatically; keep Python idiomatic and let the schema look right.

```python
import strawberry

@strawberry.type
class Order:
    id: strawberry.ID
    placed_at: str          # schema: placedAt
    is_gift: bool           # schema: isGift
```

## Nullability strategy

Every field is nullable unless marked `!`. Choose per field, consciously.

| Situation | Recommendation | Reason |
|-----------|----------------|--------|
| Field always present, local data (`id`, `title`) | `T!` | Clients skip null checks |
| Field from another service or flaky source | `T` (nullable) | Failure stays local (chapter 6) |
| Field that may not exist for valid reasons (`description`, `deletedAt`) | `T` | Null carries meaning |
| List fields | `[T!]!` | Empty list, not null, means "none" |
| Query field returning one entity by id | `T` | Not found returns null, not an error |
| Mutation payload | `Payload!` with nullable inner object | Payload always exists; entity may be null on failure |
| Required input | `T!` | Validation by type system |
| Optional input that may be cleared | `T` | Distinguish omitted from null |
| Argument with default | `T! = default` or `T = default` | Make the client's life easy |

Two principles:

- **Non-null is a promise you cannot easily take back.** Changing `String!` to `String` is breaking for clients that assume non-null (generated types change). Changing `String` to `String!` is breaking for server code that returned null. Start nullable if unsure for output of unreliable data.
- **Input is the opposite**: new required arguments or required input fields are breaking; making required optional is safe.

| Change | Output field | Input field |
|--------|--------------|-------------|
| `T` to `T!` | Safe for clients, risky for server | Breaking |
| `T!` to `T` | Breaking for clients | Safe |

Example of the trade-off in a type:

```graphql
type Product {
  id: ID!                      # local, always present
  title: String!               # local, required by business rule
  description: String          # optional content
  price: Money!                # local
  inventory: Inventory         # remote service, nullable on purpose
  reviews: [Review!]!          # empty list when none
  recommendations: [Product!]  # remote ML service: null means "unavailable"
}
```

```json
{
  "data": {
    "product": {
      "id": "P-100",
      "title": "Mechanical Keyboard",
      "description": null,
      "inventory": null,
      "reviews": [],
      "recommendations": null
    }
  },
  "errors": [
    { "message": "Inventory service timeout", "path": ["product", "inventory"] },
    { "message": "Recommendation service unavailable", "path": ["product", "recommendations"] }
  ]
}
```

The page still renders with partial data. Had `inventory` been `Inventory!`, the whole `product` would be null.

## Evolving a schema without versions

REST APIs use `/v1` and `/v2`. GraphQL clients select fields, so **additions are free**: unused new fields do not affect old clients. This enables continuous evolution.

### Safe changes

- Add a type, field, enum value (with caveat), optional argument, optional input field, new union member (with caveat).
- Make an input field optional or give it a default.
- Add a directive.

### Breaking changes

| Change | Why it breaks |
|--------|---------------|
| Remove or rename a field, type, argument | Existing queries fail validation |
| Change a field's type | Client decoding breaks |
| Make an output field nullable | Generated non-null client types fail |
| Make an input required, add a required argument | Existing requests invalid |
| Remove an enum value | Clients may send or receive it |
| Add an enum value | Clients with exhaustive switch statements break |
| Add a union member or interface implementation | Clients without a handler for it can break |

Handle "dangerous" changes (enum values, union members) by documenting that clients must treat unknown values as a default case, and by testing in CI.

### The deprecation workflow

```graphql
type Product {
  id: ID!
  title: String!
  priceCents: Int! @deprecated(reason: "Use `price { amount currency }`. Removal planned 2027-03-01.")
  price: Money!
}

enum OrderStatus {
  PENDING
  PAID
  SHIPPED
  FULFILLED
  DELIVERED @deprecated(reason: "Renamed to FULFILLED")
}
```

In Strawberry:

```python
@strawberry.type
class Product:
    id: strawberry.ID
    title: str

    @strawberry.field(deprecation_reason="Use `price { amount currency }`. Removal planned 2027-03-01.")
    def price_cents(self) -> int:
        return self._price_cents

    @strawberry.field
    def price(self) -> Money:
        return Money(amount=Decimal(self._price_cents) / 100, currency="USD")
```

Introspection exposes it, and IDEs show a strikethrough:

```graphql
{
  __type(name: "Product") {
    fields(includeDeprecated: true) { name isDeprecated deprecationReason }
  }
}
```

```json
{
  "data": {
    "__type": {
      "fields": [
        { "name": "priceCents", "isDeprecated": true, "deprecationReason": "Use `price { amount currency }`. Removal planned 2027-03-01." },
        { "name": "price", "isDeprecated": false, "deprecationReason": null }
      ]
    }
  }
}
```

Process:

```mermaid
flowchart LR
    A["Add replacement field"] --> B["Mark old field deprecated"]
    B --> C["Track usage per field"]
    C --> D{"Usage near zero?"}
    D -->|"no"| E["Contact clients, wait"]
    E --> C
    D -->|"yes"| F["Remove old field"]
```

- Track field usage with tracing or schema usage reports (Apollo GraphOS, Hive, or your own logs of `info.path`). **Remove only when measured usage is zero.**
- Mobile apps live for years; keep deprecated fields as long as your supported app versions need them.
- Run a schema diff in CI (GraphQL Inspector, `graphql-inspector diff`) to block unplanned breaking changes:

```bash
npx graphql-inspector diff schema.main.graphql schema.pr.graphql
```

```text
Detected the following changes (2) between schemas:

✖  Field priceCents was removed from object type Product
⚠  Enum value FULFILLED was added to enum OrderStatus
```

(The tool output uses symbols; treat removal as failing and additions of enum values as a warning.)

## Node interface and global IDs

**How it flows — refetching by global ID**

```mermaid
flowchart LR
  A["Client<br/>node(id: 'VXNlcjo0Mg==')"]:::input --> B["Decode global ID<br/>base64 gives User:42"]:::step
  B --> C{"Type name?"}:::logic
  C -->|User| D["User loader<br/>fetch id 42"]:::data
  C -->|Order| E["Order loader<br/>fetch id 42"]:::data
  C -->|unknown| F["Return null<br/>or error"]:::warn
  D --> G["Node result<br/>concrete type via __typename"]:::output
  E --> G
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A global ID packs type and local id, so one `node` field can route to the right loader and clients can refetch or normalise any object.

The Relay **Object Identification** pattern gives every refetchable entity a globally unique ID and a single entry point to load any of them.

```graphql
interface Node {
  id: ID!
}

type Query {
  node(id: ID!): Node
  nodes(ids: [ID!]!): [Node]!
}

type Product implements Node { id: ID! title: String! }
type Order implements Node { id: ID! status: OrderStatus! }
type Customer implements Node { id: ID! name: String! }
```

Why:

- Client caches normalise on `id` (usually combined with `__typename`), so IDs must be unique across types. Database ids (`1`) collide between tables.
- A generic `node(id:)` lets clients refetch or paginate any object, and lets mutation payloads trigger cache updates.
- Federation and gateways use it to route entity fetches.

**Global ID** encoding: base64 of `Typename:localId`.

```python
import base64
import strawberry

def to_global_id(type_name: str, local_id: int | str) -> strawberry.ID:
    return strawberry.ID(base64.urlsafe_b64encode(f"{type_name}:{local_id}".encode()).decode())

def from_global_id(gid: str) -> tuple[str, str]:
    type_name, _, local_id = base64.urlsafe_b64decode(gid.encode()).decode().partition(":")
    return type_name, local_id

print(to_global_id("Product", 100))     # UHJvZHVjdDoxMDA=
```

Resolver for `node`:

```python
LOADERS = {"Product": load_product, "Order": load_order, "Customer": load_customer}

@strawberry.interface
class Node:
    id: strawberry.ID

@strawberry.type
class Query:
    @strawberry.field
    async def node(self, info: strawberry.Info, id: strawberry.ID) -> Node | None:
        try:
            type_name, local_id = from_global_id(id)
        except Exception:
            return None
        loader = LOADERS.get(type_name)
        return await loader(info, int(local_id)) if loader else None
```

Query and response:

```graphql
query Refetch($id: ID!) {
  node(id: $id) {
    __typename
    id
    ... on Product { title }
    ... on Order { status }
  }
}
```

```json
{ "id": "UHJvZHVjdDoxMDA=" }
```

```json
{
  "data": {
    "node": { "__typename": "Product", "id": "UHJvZHVjdDoxMDA=", "title": "Mechanical Keyboard" }
  }
}
```

Strawberry's built-in `strawberry.relay.Node` provides `GlobalID`, `node`, and `nodes` fields with this behaviour. Whichever approach you use, treat IDs as opaque, and check authorization inside every `node` loader since it is a universal backdoor to every type.

## Designing for clients (demand-driven design)

**How it flows — demand-driven design loop**

```mermaid
flowchart LR
  A["Collect real queries<br/>from web and mobile teams"]:::input --> B["Model use-case fields<br/>shaped for the screen"]:::step
  B --> C["Domain-verb mutations<br/>approveOrder, not updateOrder"]:::step
  C --> D["Validate with real queries<br/>run in CI against schema"]:::logic
  D --> E{"All queries<br/>pass?"}:::logic
  E -->|no| B
  E -->|yes| F["Ship and monitor usage<br/>field-level metrics"]:::data
  F --> G["Deprecate unused fields<br/>evolve without versions"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Start from what clients really ask for, design fields around it, test with their queries, then keep evolving from usage data.

Design the schema from the UI backwards.

### Step 1: collect real queries

Take a product-detail screen. Its needs: title, gallery, price with discount, stock status, 3 reviews with author names, average rating, related products.

### Step 2: model use-case shaped fields

```graphql
type Product implements Node {
  id: ID!
  title: String!
  images(first: Int = 5): [Image!]!
  price: Money!
  compareAtPrice: Money            # shows strike-through when present
  availability: Availability!      # enum, derived on the server
  rating: RatingSummary!           # average and count, computed once
  reviews(first: Int = 3, after: String): ReviewConnection!
  related(first: Int = 4): [Product!]!
}

enum Availability { IN_STOCK LOW_STOCK OUT_OF_STOCK PREORDER }

type RatingSummary {
  average: Float!
  count: Int!
}
```

Compare with a table-shaped schema that forces the client to compute: `stockQuantity: Int` plus `reservedQuantity: Int` and `reorderLevel: Int`. Business logic leaks into every client and differs between platforms. Put derived values (`availability`) on the server.

### Step 3: prefer domain verbs for mutations

`cancelOrder`, `changeShippingAddress`, `applyCoupon` instead of one generic `updateOrder(input: {status, address, coupon})`. Each has precise validation, authorization and error cases.

### Step 4: one schema, many clients

A single graph serves web, mobile and partners. Resist per-client schemas. Use fields and arguments for variants (`images(width:)`, `price(currency:)`), not new types per platform. For radically different audiences (public vs internal admin), expose separate graphs rather than flags in one.

### Step 5: validate with real queries

Write the client queries first, run them against a mock (Strawberry can print SDL; tools like GraphQL Faker mock data) and review before implementing resolvers.

## Anti-patterns

| Anti-pattern | Problem | Better |
|--------------|---------|--------|
| 1:1 mapping of database tables | Leaks storage, forces N+1 joins on clients | Domain-shaped types |
| Exposing foreign keys (`customerId: Int`) instead of objects | Client must do a second query | `customer: Customer!` |
| Generic `JSON` or `Map` fields | No validation, no tooling, no deprecation | Typed objects or unions |
| God query `search(args: JSON)` | Untyped, unmaintainable | Typed `search` with unions and filters |
| Unpaginated lists | Memory/DoS risk | Connections with max page size |
| `Boolean` flags for state (`isPaid`, `isShipped`, `isCancelled`) | Inconsistent combinations | One `status` enum |
| Prefixed mega-mutations: `updateEverything` | Hard to authorize and evolve | Intent-specific mutations |
| Returning bare scalars from mutations (`Boolean`) | No room for data or errors | Payload types |
| Versioned types (`ProductV2`) | Fragmented graph | Evolve with deprecation |
| Everything non-null | One failure wipes the response | Nullable for unreliable fields |
| Business errors as top-level exceptions | Untyped, hard for forms | Errors in payload or union |
| Leaking internals in errors | Security risk | Masked messages, `extensions.code` |
| Relying on field order or hidden coupling | Fragile | Explicit arguments |
| Embedding UI strings or layout (`buttonColor`) | Couples schema to one design | Data, not presentation |
| Huge mutually recursive types with no limits | Unbounded query cost | Depth and cost limits |

Example of the boolean-flag smell:

```graphql
# smell: 8 combinations, only 4 valid
type Order {
  isPaid: Boolean!
  isShipped: Boolean!
  isCancelled: Boolean!
}

# fix
type Order {
  status: OrderStatus!
}
```

Example of FK exposure:

```graphql
# smell
type Order { id: ID! customerId: Int! }

# fix: expose the relation; the resolver can use a DataLoader (chapter 7)
type Order { id: ID! customer: Customer! }
```

## Governance and tooling

- Keep the SDL in git and review schema changes like API contracts (a CODEOWNERS entry for `schema.graphql`).
- Lint with `graphql-eslint` or `graphql-schema-linter`: naming, descriptions required, no `Boolean` args named oddly.
- Run `graphql-inspector diff` and operation validation in CI against the **registered client operations** to detect breakage.
- Use a schema registry (Apollo GraphOS, Hive) for checks, usage metrics and change history.
- Write descriptions for every type and field; they are the docs.

Export from Strawberry and check it:

```bash
strawberry export-schema app.schema:schema > schema.graphql
graphql-inspector diff origin/main:schema.graphql schema.graphql
```

## A worked redesign

Original, database-shaped:

```graphql
type Query {
  getOrders(user_id: Int, status: String, page: Int, size: Int): [OrderRow]
}
type OrderRow {
  order_id: Int
  user_id: Int
  status: String
  total: Float
  paid: Boolean
  shipped: Boolean
}
```

Redesigned:

```graphql
type Query {
  me: Customer
  node(id: ID!): Node
}

type Customer implements Node {
  id: ID!
  orders(first: Int = 20, after: String, status: [OrderStatus!]): OrderConnection!
}

type Order implements Node {
  id: ID!
  status: OrderStatus!
  total: Money!
  placedAt: DateTime!
  lines: [OrderLine!]!
  customer: Customer!
}

enum OrderStatus { PENDING PAID SHIPPED DELIVERED CANCELLED }
```

Client query:

```graphql
query MyOrders($after: String) {
  me {
    orders(first: 10, after: $after, status: [PAID, SHIPPED]) {
      edges { node { id status total { amount currency } placedAt } }
      pageInfo { hasNextPage endCursor }
    }
  }
}
```

```json
{
  "data": {
    "me": {
      "orders": {
        "edges": [
          { "node": { "id": "T3JkZXI6NTAwMQ==", "status": "SHIPPED", "total": { "amount": "129.00", "currency": "USD" }, "placedAt": "2026-12-10T08:15:00Z" } }
        ],
        "pageInfo": { "hasNextPage": false, "endCursor": "WyIyMDI2LTEyLTEwVDA4OjE1OjAwWiIsNTAwMV0=" }
      }
    }
  }
}
```

Improvements: typed enum instead of string, money as an object, paging via connection, scoping via `me` (no `user_id` argument that could be spoofed), global IDs, no boolean flags.

## Key points

- Model the domain and client use cases rather than tables; design from the UI backwards.
- Follow consistent naming: PascalCase types, camelCase fields, SCREAMING_SNAKE_CASE enum values, verb-noun mutations, `Input` and `Payload` suffixes.
- Non-null outputs are promises; use nullable for remote or unreliable data and `[T!]!` for lists.
- For inputs, adding required fields is breaking while relaxing them is safe.
- Evolve additively; use `@deprecated`, track field usage, and remove only at zero usage.
- Run schema diffs in CI and treat the SDL as a reviewed contract.
- Implement the Node interface with opaque global IDs so caches and refetching work; enforce authorization in every node loader.
- Derive business state on the server (enums, computed fields) so clients stay thin.
- Avoid anti-patterns: table mirroring, JSON blobs, boolean state flags, unpaginated lists, bare-scalar mutations, versioned types.

## Quiz
Q: Which is the correct enum value style?
- [ ] `outOfStock`
- [ ] `OutOfStock`
- [x] `OUT_OF_STOCK`
- [ ] `out_of_stock`
Why: GraphQL convention is SCREAMING_SNAKE_CASE for enum values.

Q: Why should a field backed by a separate unreliable service be nullable?
- [ ] Nullable fields are faster
- [x] A failure then nulls only that field rather than propagating to a non-null parent
- [ ] Clients prefer null
- [ ] Non-null fields cannot call services
Why: Nullability contains failure scope.

Q: Which change is breaking for existing clients?
- [ ] Adding a new optional field to a type
- [ ] Adding an optional argument
- [x] Removing a field that clients still query
- [ ] Adding a new type
Why: Removed fields cause existing queries to fail validation.

Q: When should a deprecated field be removed?
- [ ] Immediately after marking it deprecated
- [ ] After one release
- [x] When field-usage metrics show no client still requests it
- [ ] Never, ever
Why: Usage tracking makes removal safe without versioning.

Q: What is the main benefit of global IDs and the Node interface?
- [ ] Shorter queries
- [x] Cache normalisation and refetching of any object by a single unique id
- [ ] Faster SQL
- [ ] Automatic pagination
Why: Unique ids across types let clients cache and refetch via `node(id:)`.

Q: Which is an anti-pattern?
- [ ] Mutations with payload types
- [ ] `[T!]!` for list fields
- [x] Several boolean flags (`isPaid`, `isShipped`, `isCancelled`) instead of a status enum
- [ ] Descriptions on every field
Why: Flags allow invalid combinations and complicate evolution; a single enum models the state machine.
