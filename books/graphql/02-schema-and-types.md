<!-- part: Foundations -->
# Schema and the Type System

> The schema, written in SDL, is the contract between client and server: every type, field, argument and nullability rule is declared up front and enforced at runtime.

## SDL basics

The **Schema Definition Language** is a language-neutral syntax for describing a GraphQL type system. A schema has at least a `Query` root type, optionally `Mutation` and `Subscription`.

```graphql
schema {
  query: Query
  mutation: Mutation
  subscription: Subscription
}
```

If your root types are named `Query`, `Mutation`, `Subscription`, the `schema { }` block can be omitted. The type system has these kinds of named types:

| Kind | Purpose |
|------|---------|
| Scalar | Leaf values: `Int`, `Float`, `String`, `Boolean`, `ID`, plus custom |
| Object | Set of fields; the main building block |
| Interface | Abstract set of fields that objects implement |
| Union | One of several object types, no shared fields |
| Enum | Fixed set of allowed values |
| Input object | Structured argument for fields and mutations |

Plus wrapping types: **List** and **Non-Null**.

## Built-in scalars

| Scalar | Notes |
|--------|-------|
| `Int` | Signed 32-bit integer. Values beyond 2^31-1 cause an error |
| `Float` | Double precision |
| `String` | UTF-8 text |
| `Boolean` | `true` / `false` |
| `ID` | Unique identifier serialized as string; input accepts string or int |

Money should not be `Float`. Use integer minor units (`priceCents: Int!`) or a custom `Decimal` scalar.

## Custom scalars

Custom scalars give semantic meaning and validation to a leaf value. They are serialized in responses and parsed from variables and literals.

```graphql
scalar DateTime @specifiedBy(url: "https://scalars.graphql.org/andimarek/date-time")
scalar Decimal
scalar URL
scalar JSON
```

Strawberry ships `datetime`, `date`, `time`, `Decimal`, `UUID` out of the box (mapped from Python types) and lets you define your own:

```python
import datetime
from decimal import Decimal
import strawberry
from typing import NewType

# built-in mappings: datetime.datetime -> DateTime, Decimal -> Decimal, UUID -> UUID

Email = strawberry.scalar(
    NewType("Email", str),
    serialize=lambda v: v,
    parse_value=lambda v: _validate_email(v),
    description="RFC 5322 email address",
)

def _validate_email(value: str) -> str:
    if "@" not in value or value.startswith("@"):
        raise ValueError("Invalid email address")
    return value.lower()

@strawberry.type
class Customer:
    id: strawberry.ID
    email: Email
    created_at: datetime.datetime
    lifetime_value: Decimal
```

Query and response:

```graphql
query {
  customer(id: "7") { email createdAt lifetimeValue }
}
```

```json
{
  "data": {
    "customer": {
      "email": "ada@example.com",
      "createdAt": "2026-03-14T09:30:00+00:00",
      "lifetimeValue": "1280.50"
    }
  }
}
```

Invalid input is rejected with a variable coercion error:

```json
{
  "errors": [
    {
      "message": "Variable '$email' got invalid value 'nope'; Value cannot represent a Email: Invalid email address",
      "locations": [{ "line": 1, "column": 10 }]
    }
  ]
}
```

## Object types and fields

```graphql
type Product {
  id: ID!
  title: String!
  description: String
  priceCents: Int!
  tags: [String!]!
  category: Category!
}
```

Every field has a type, may take arguments, and is backed by a resolver at runtime.

### Fields with arguments

```graphql
type Product {
  # price in a requested currency, default USD
  price(currency: Currency = USD): Money!
  # image URL with size hint
  imageUrl(width: Int = 400, height: Int = 400): URL
}
```

Arguments can be required (`!`), have defaults, and may be input types or scalars/enums.

## Enums

```graphql
enum OrderStatus {
  PENDING
  PAID
  SHIPPED
  DELIVERED
  CANCELLED
}
```

In Strawberry:

```python
import enum
import strawberry

@strawberry.enum
class OrderStatus(enum.Enum):
    PENDING = "pending"
    PAID = "paid"
    SHIPPED = "shipped"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"
```

Enums appear in responses as the **name** (`"PAID"`), never the internal value. In queries they are written unquoted: `orders(status: PAID)`. Passing a string `"PAID"` as a literal is a validation error, although in variables JSON you write `"PAID"` as a string.

Adding an enum value is technically a breaking change for clients using exhaustive switches; plan for an `UNKNOWN` fallback in client code.

## Input object types

Objects cannot be used as arguments; use `input` types, which contain only scalars, enums and other inputs.

```graphql
input AddressInput {
  line1: String!
  line2: String
  city: String!
  postalCode: String!
  country: String! = "US"
}

input CreateCustomerInput {
  email: String!
  name: String!
  shippingAddress: AddressInput
}
```

```python
@strawberry.input
class AddressInput:
    line1: str
    city: str
    postal_code: str
    line2: str | None = None
    country: str = "US"

@strawberry.input
class CreateCustomerInput:
    email: str
    name: str
    shipping_address: AddressInput | None = None
```

Input field defaults apply when the key is **omitted**. An explicit `null` is different from omission, which matters for partial updates (chapter 4).

## Lists and non-null modifiers

**How it flows — non-null check at runtime**

```mermaid
flowchart LR
  A["Resolver returns<br/>a value for field: String!"]:::step --> B{"Value is null?"}:::logic
  B -->|no| C["Coerce to String<br/>put in response"]:::data
  B -->|yes| D["Field error<br/>non-null violated"]:::warn
  D --> E["Parent becomes null<br/>if parent is nullable"]:::warn
  E --> F["Error added to<br/>errors array with path"]:::output
  C --> G["Response data<br/>sent to client"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A `!` is a promise the server enforces: a null result becomes an error and bubbles up to the nearest nullable parent.

Every type is nullable by default. `!` makes it non-null; `[ ]` makes it a list. Combinations multiply:

| Type | List itself may be null? | Items may be null? | Valid example |
|------|--------------------------|--------------------|---------------|
| `[T]` | yes | yes | `null`, `[]`, `[a, null]` |
| `[T!]` | yes | no | `null`, `[]`, `[a, b]` |
| `[T]!` | no | yes | `[]`, `[a, null]` |
| `[T!]!` | no | no | `[]`, `[a, b]` |

`[T!]!` is the best default for collections: an empty list says "none", `null` is never needed to mean that, and clients never null-check items.

Non-null for **output** means "the server promises this". If a non-null resolver fails, the null **propagates** to the nearest nullable parent (chapter 6). For **inputs**, non-null means "client must supply".

```python
@strawberry.type
class Category:
    id: strawberry.ID
    name: str                       # String!
    parent: "Category | None"       # Category
    tags: list[str]                 # [String!]!
    legacy_codes: list[str | None] | None   # [String]
```

Strawberry types are non-null by default; add `| None` to make them nullable. This is the reverse of SDL.

## Interfaces

**How it flows — resolving an interface field**

```mermaid
flowchart LR
  A["Query<br/>search: [SearchResult]"]:::input --> B["Resolver returns<br/>mixed objects"]:::step
  B --> C{"resolve_type<br/>which concrete type?"}:::logic
  C -->|Book| D["Book type<br/>title, author"]:::data
  C -->|Movie| E["Movie type<br/>title, director"]:::data
  D --> F["Inline fragments<br/>on Book / on Movie select fields"]:::step
  E --> F
  F --> G["Response items<br/>with __typename"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
For an abstract type the executor must decide the concrete object type per value, then apply the matching fragment fields.

An interface declares fields that implementing types must have. Use it when types share behaviour and clients should query them uniformly.

```graphql
interface Node {
  id: ID!
}

interface Timestamped {
  createdAt: DateTime!
  updatedAt: DateTime!
}

type Product implements Node & Timestamped {
  id: ID!
  title: String!
  createdAt: DateTime!
  updatedAt: DateTime!
}

type Order implements Node & Timestamped {
  id: ID!
  status: OrderStatus!
  createdAt: DateTime!
  updatedAt: DateTime!
}
```

```python
import datetime
import strawberry

@strawberry.interface
class Timestamped:
    created_at: datetime.datetime
    updated_at: datetime.datetime

@strawberry.type
class Product(Timestamped):
    id: strawberry.ID
    title: str
```

An object must repeat every interface field with a compatible (same or more specific) type. Interfaces can implement other interfaces since the 2021 spec.

## Unions

A union is a set of object types with no required common fields. Interfaces model "is-a with shared fields", unions model "is one of".

```graphql
union SearchResult = Product | Category | Brand

type Query {
  search(term: String!): [SearchResult!]!
}
```

```python
SearchResult = strawberry.union("SearchResult", (Product, Category, Brand))
```

Members must be object types (not scalars, not interfaces, not other unions). Clients select fields using inline fragments (chapter 3).

```mermaid
classDiagram
    class Node {
        <<interface>>
        +ID id
    }
    class Product {
        +String title
        +Int priceCents
    }
    class Order {
        +OrderStatus status
    }
    class SearchResult {
        <<union>>
    }
    Node <|.. Product
    Node <|.. Order
    SearchResult o-- Product
    SearchResult o-- Category
    class Category {
        +String name
    }
```

## Descriptions

Triple-quoted strings document types, fields, arguments and enum values. They show up in GraphiQL and in introspection.

```graphql
"""
A purchasable item in the catalog.
"""
type Product {
  "Stable identifier, safe to cache."
  id: ID!

  """
  Price in minor units of the shop currency.
  Never negative.
  """
  priceCents: Int!

  "Filter by `IN_STOCK` to hide sold-out variants."
  variants(availability: Availability = ANY): [Variant!]!
}
```

In Strawberry use `description=`:

```python
@strawberry.type(description="A purchasable item in the catalog.")
class Product:
    id: strawberry.ID = strawberry.field(description="Stable identifier, safe to cache.")
    price_cents: int = strawberry.field(description="Price in minor units. Never negative.")
```

Treat descriptions as the primary documentation; clients read them in their IDE.

## Directives in the schema

Directives annotate schema elements or operations. Built-ins:

| Directive | Location | Purpose |
|-----------|----------|---------|
| `@deprecated(reason: String)` | field, argument, enum value, input field | Mark as obsolete |
| `@specifiedBy(url: String!)` | scalar | Point to scalar spec |
| `@skip(if: Boolean!)` | field, fragment | Operation-side: omit |
| `@include(if: Boolean!)` | field, fragment | Operation-side: include |
| `@oneOf` | input object | Exactly one field must be set (recent spec addition) |

Custom directives are declared in SDL:

```graphql
directive @auth(requires: Role = USER) on OBJECT | FIELD_DEFINITION
directive @cacheControl(maxAge: Int, scope: CacheScope) on FIELD_DEFINITION | OBJECT

enum Role { USER ADMIN }
enum CacheScope { PUBLIC PRIVATE }

type Query {
  me: Customer @auth
  catalog: [Product!]! @cacheControl(maxAge: 300, scope: PUBLIC)
  allOrders: [Order!]! @auth(requires: ADMIN)
}
```

Declaring a directive does nothing by itself; the server must implement its behaviour (schema transformation or extension). In Strawberry:

```python
from strawberry.schema_directive import Location

@strawberry.schema_directive(locations=[Location.FIELD_DEFINITION])
class Cache:
    max_age: int

@strawberry.type
class Query:
    @strawberry.field(directives=[Cache(max_age=300)])
    def catalog(self) -> list[Product]:
        ...
```

For enforcement, prefer permission classes:

```python
from strawberry.permission import BasePermission
from strawberry.types import Info

class IsAdmin(BasePermission):
    message = "Admin only"
    def has_permission(self, source, info: Info, **kwargs) -> bool:
        return info.context["user"].role == "ADMIN"

@strawberry.type
class Query:
    @strawberry.field(permission_classes=[IsAdmin])
    def all_orders(self) -> list["Order"]:
        ...
```

## Full example: e-commerce schema

```graphql
scalar DateTime
scalar Decimal
scalar URL

directive @auth(requires: Role = USER) on FIELD_DEFINITION

enum Role { USER ADMIN }
enum OrderStatus { PENDING PAID SHIPPED DELIVERED CANCELLED }
enum Currency { USD EUR GBP }
enum ProductSort { NEWEST PRICE_ASC PRICE_DESC }

interface Node {
  id: ID!
}

type Money {
  amount: Decimal!
  currency: Currency!
}

type Category implements Node {
  id: ID!
  name: String!
  parent: Category
  products(first: Int = 20): [Product!]!
}

type Product implements Node {
  id: ID!
  title: String!
  description: String
  price: Money!
  images: [URL!]!
  category: Category!
  inStock: Boolean!
  reviews(first: Int = 10): [Review!]!
}

type Review {
  id: ID!
  rating: Int!
  body: String
  author: Customer!
  createdAt: DateTime!
}

type Customer implements Node {
  id: ID!
  email: String!
  name: String!
  orders(status: OrderStatus): [Order!]! @auth
}

type OrderLine {
  product: Product!
  quantity: Int!
  unitPrice: Money!
}

type Order implements Node {
  id: ID!
  status: OrderStatus!
  lines: [OrderLine!]!
  total: Money!
  placedAt: DateTime!
}

union SearchResult = Product | Category

input ProductFilter {
  categoryId: ID
  minPriceCents: Int
  maxPriceCents: Int
  inStock: Boolean
}

input OrderLineInput {
  productId: ID!
  quantity: Int!
}

input PlaceOrderInput {
  lines: [OrderLineInput!]!
  couponCode: String
}

type PlaceOrderPayload {
  order: Order
  errors: [UserError!]!
}

type UserError {
  field: [String!]
  message: String!
  code: String!
}

type Query {
  node(id: ID!): Node
  product(id: ID!): Product
  products(filter: ProductFilter, sort: ProductSort = NEWEST, first: Int = 20): [Product!]!
  search(term: String!): [SearchResult!]!
  me: Customer @auth
}

type Mutation {
  placeOrder(input: PlaceOrderInput!): PlaceOrderPayload! @auth
  cancelOrder(id: ID!): Order! @auth
}
```

### Query against the schema

```graphql
query ProductPage($id: ID!) {
  product(id: $id) {
    title
    price { amount currency }
    category { name parent { name } }
    reviews(first: 2) { rating author { name } }
  }
}
```

```json
{ "id": "P-100" }
```

```json
{
  "data": {
    "product": {
      "title": "Mechanical Keyboard",
      "price": { "amount": "129.00", "currency": "USD" },
      "category": { "name": "Keyboards", "parent": { "name": "Peripherals" } },
      "reviews": [
        { "rating": 5, "author": { "name": "Ada" } },
        { "rating": 4, "author": { "name": "Linus" } }
      ]
    }
  }
}
```

### Strawberry implementation of a slice

```python
# schema.py
import datetime
from decimal import Decimal
from typing import Annotated
import strawberry

@strawberry.enum
class Currency:
    USD = "USD"
    EUR = "EUR"
    GBP = "GBP"

@strawberry.type
class Money:
    amount: Decimal
    currency: Currency

@strawberry.interface
class Node:
    id: strawberry.ID

@strawberry.type
class Category(Node):
    name: str
    parent_id: strawberry.Private[int | None] = None

    @strawberry.field
    def parent(self, info: strawberry.Info) -> "Category | None":
        if self.parent_id is None:
            return None
        return info.context["db"].category(self.parent_id)

@strawberry.type
class Product(Node):
    title: str
    description: str | None
    price_cents: strawberry.Private[int]
    category_id: strawberry.Private[int]

    @strawberry.field
    def price(self, currency: Currency = Currency.USD) -> Money:
        return Money(amount=Decimal(self.price_cents) / 100, currency=currency)

    @strawberry.field
    def category(self, info: strawberry.Info) -> Category:
        return info.context["db"].category(self.category_id)

@strawberry.type
class Query:
    @strawberry.field
    def product(self, info: strawberry.Info, id: strawberry.ID) -> Product | None:
        return info.context["db"].product(int(id))

schema = strawberry.Schema(query=Query)
print(schema.as_str())   # prints the SDL
```

`schema.as_str()` and the `strawberry export-schema app:schema` CLI command output SDL, which you should commit to the repository and diff in CI to detect breaking changes.

## Code-first vs schema-first

| Approach | Description | Tools |
|----------|-------------|-------|
| Schema-first | Write SDL, bind resolvers to it | Ariadne, graphql-tools, gqlgen |
| Code-first | Define types in code, SDL is generated | Strawberry, Pothos, Hot Chocolate, Graphene |

Both produce the same runtime. Code-first removes drift between SDL and implementation; schema-first encourages design before code and suits cross-team contracts. Whatever you choose, **export the SDL as an artifact**.

## Key points

- SDL declares all types; the schema is the enforced contract and the source for tooling.
- Built-in scalars are `Int` (32-bit), `Float`, `String`, `Boolean`, `ID`; add custom scalars for dates, decimals, emails.
- Never model money as `Float`; use integer minor units or a `Decimal` scalar.
- Inputs use `input` types; objects, interfaces and unions cannot be arguments.
- Types are nullable by default; `[T!]!` is the best default for lists.
- Interfaces share fields; unions group unrelated object types; both need type resolution at runtime.
- Descriptions are documentation shipped with the schema; write them.
- Directives declared in SDL need server-side implementation; `@deprecated` and `@specifiedBy` are built in.
- Strawberry is non-null by default and uses `| None` for nullable, the inverse of SDL.
- Export the SDL and check it into version control for breaking-change detection.

## Quiz
Q: What does the type `[String!]` allow?
- [ ] Only non-empty lists of non-null strings
- [x] `null`, an empty list, or a list of non-null strings
- [ ] A non-null list that may contain nulls
- [ ] Only a single string
Why: The `!` is on the item, so the list itself may still be null.

Q: Why can't an object type be used as a field argument?
- [ ] Objects cannot have scalar fields
- [x] Arguments must be input types because objects may have cyclic fields with resolvers and arguments
- [ ] Arguments only accept enums
- [ ] It is allowed but discouraged
Why: Input types are a separate, resolver-free kind, so structured arguments need `input`.

Q: How is an enum value serialized in a JSON response?
- [ ] As its internal numeric value
- [x] As its name, for example `"PAID"`
- [ ] As an object with name and value
- [ ] As lowercase text
Why: GraphQL enums serialize as the declared name string, not the backing value.

Q: When should you choose a union over an interface?
- [ ] When all types share many fields
- [x] When the possible types have no required common fields, such as search results
- [ ] When you want to add arguments
- [ ] When using scalar members
Why: Unions group unrelated object types; interfaces require shared fields.

Q: What is the default nullability of a field in SDL?
- [ ] Non-null
- [ ] Depends on the scalar
- [x] Nullable
Why: SDL types are nullable unless marked with `!`.

Q: Why is `Float` a poor choice for prices?
- [ ] It is not a built-in type
- [ ] It cannot be serialized in JSON
- [x] Binary floating point introduces rounding errors; use integer cents or Decimal
- [ ] It is 32-bit
Why: Floats cannot represent most decimal fractions exactly, causing money errors.
