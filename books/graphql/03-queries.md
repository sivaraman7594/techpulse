<!-- part: Foundations -->
# Queries in Depth

> A query is a tree of field selections; arguments, aliases, fragments, variables and directives let you reuse and shape that tree precisely.

All examples in this chapter run against the e-commerce schema from chapter 2 (products, categories, customers, orders, `SearchResult` union).

## Fields and nested selection

The simplest query selects scalar fields on the root type:

```graphql
query {
  product(id: "P-100") {
    id
    title
  }
}
```

```json
{
  "data": {
    "product": { "id": "P-100", "title": "Mechanical Keyboard" }
  }
}
```

Fields that return objects **must** have a sub-selection; scalars **must not**. Selection sets nest as deep as the schema graph allows:

```graphql
query {
  product(id: "P-100") {
    title
    category {
      name
      parent {
        name
      }
    }
    reviews(first: 2) {
      rating
      author { name }
    }
  }
}
```

```json
{
  "data": {
    "product": {
      "title": "Mechanical Keyboard",
      "category": { "name": "Keyboards", "parent": { "name": "Peripherals" } },
      "reviews": [
        { "rating": 5, "author": { "name": "Ada" } },
        { "rating": 4, "author": { "name": "Linus" } }
      ]
    }
  }
}
```

Key rule: the response key order and shape match the selection exactly. The server never adds unrequested fields.

```mermaid
flowchart TD
    Q["Query"] --> P["product(id: P-100)"]
    P --> T["title"]
    P --> C["category"]
    P --> R["reviews(first: 2)"]
    C --> CN["name"]
    C --> CP["parent"]
    CP --> CPN["name"]
    R --> RR["rating"]
    R --> RA["author"]
    RA --> RAN["name"]
```

## Arguments

Arguments can appear on **any** field, not only root fields. Order does not matter.

```graphql
query {
  products(
    filter: { categoryId: "C-5", minPriceCents: 5000, inStock: true }
    sort: PRICE_ASC
    first: 3
  ) {
    title
    price { amount currency }
  }
}
```

```json
{
  "data": {
    "products": [
      { "title": "USB-C Dock", "price": { "amount": "89.00", "currency": "USD" } },
      { "title": "Webcam 4K", "price": { "amount": "99.00", "currency": "USD" } },
      { "title": "Mechanical Keyboard", "price": { "amount": "129.00", "currency": "USD" } }
    ]
  }
}
```

Argument values can be literals, enums (unquoted), input objects (`{ key: value }`), lists, or variables. A field argument can also change the formatting of a value, for example `price(currency: EUR)`.

## Aliases

If you request the same field twice with different arguments, the response keys collide. Aliases rename the response key.

```graphql
query Compare {
  keyboard: product(id: "P-100") { title price { amount } }
  dock: product(id: "P-200") { title price { amount } }
}
```

```json
{
  "data": {
    "keyboard": { "title": "Mechanical Keyboard", "price": { "amount": "129.00" } },
    "dock": { "title": "USB-C Dock", "price": { "amount": "89.00" } }
  }
}
```

Without aliases this query would be invalid: two `product` fields with different arguments cannot merge ("Fields conflict"). Aliases are also useful for fetching `price(currency: USD)` and `price(currency: EUR)` side by side.

```graphql
query {
  product(id: "P-100") {
    usd: price(currency: USD) { amount }
    eur: price(currency: EUR) { amount }
  }
}
```

```json
{
  "data": {
    "product": {
      "usd": { "amount": "129.00" },
      "eur": { "amount": "119.40" }
    }
  }
}
```

## Fragments

**How it flows — fragment spread**

```mermaid
flowchart LR
  A["fragment UserBits on User<br/>id name avatar"]:::data --> C["Spread ...UserBits<br/>in several places"]:::step
  B["Query<br/>author and reviewers selections"]:::input --> C
  C --> D["Validation<br/>type condition must match"]:::logic
  D --> E["Executor merges<br/>fragment fields into selection"]:::step
  E --> F["Response<br/>same shape for every spread"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
A fragment is a named reusable selection; the engine validates its type condition and merges its fields wherever it is spread.

A fragment is a reusable selection set bound to a type. It removes duplication and enables **colocation**: a UI component declares the fields it needs as a fragment.

```graphql
query Cart {
  featured: products(first: 2) { ...ProductCard }
  recent: products(first: 2, sort: NEWEST) { ...ProductCard }
}

fragment ProductCard on Product {
  id
  title
  price { amount currency }
  inStock
}
```

```json
{
  "data": {
    "featured": [
      { "id": "P-100", "title": "Mechanical Keyboard", "price": { "amount": "129.00", "currency": "USD" }, "inStock": true },
      { "id": "P-200", "title": "USB-C Dock", "price": { "amount": "89.00", "currency": "USD" }, "inStock": true }
    ],
    "recent": [
      { "id": "P-310", "title": "Studio Mic", "price": { "amount": "149.00", "currency": "USD" }, "inStock": false },
      { "id": "P-300", "title": "Webcam 4K", "price": { "amount": "99.00", "currency": "USD" }, "inStock": true }
    ]
  }
}
```

Rules enforced by validation:

- A fragment must be used (no unused fragments).
- Fragments cannot form cycles.
- The type condition (`on Product`) must be able to apply where the fragment is spread.
- The server inlines fragments during execution; there is no extra network cost.

Fragments can nest: `ProductCard` may spread `PriceTag`. Clients such as Relay and Apollo use fragment colocation to guarantee each component receives only its own declared data.

## Inline fragments on interfaces and unions

When a field returns an interface or union, the concrete type is unknown at design time. Use `... on Type` to select type-specific fields.

```graphql
query Search($term: String!) {
  search(term: $term) {
    __typename
    ... on Product {
      id
      title
      price { amount currency }
    }
    ... on Category {
      id
      name
      products(first: 1) { title }
    }
  }
}
```

```json
{ "term": "key" }
```

```json
{
  "data": {
    "search": [
      {
        "__typename": "Product",
        "id": "P-100",
        "title": "Mechanical Keyboard",
        "price": { "amount": "129.00", "currency": "USD" }
      },
      {
        "__typename": "Category",
        "id": "C-5",
        "name": "Keyboards",
        "products": [{ "title": "Mechanical Keyboard" }]
      }
    ]
  }
}
```

For interfaces, shared fields can be selected directly, with `... on` only for extras:

```graphql
query {
  node(id: "P-100") {
    id
    ... on Product { title }
    ... on Customer { email }
  }
}
```

An inline fragment without a type condition can carry a directive: `... @include(if: $withReviews) { reviews { rating } }`.

### Strawberry server for the union

```python
import strawberry

@strawberry.type
class Product:
    id: strawberry.ID
    title: str

@strawberry.type
class Category:
    id: strawberry.ID
    name: str

SearchResult = strawberry.union("SearchResult", (Product, Category))

@strawberry.type
class Query:
    @strawberry.field
    def search(self, term: str) -> list[SearchResult]:
        results: list[SearchResult] = []
        for p in db.search_products(term):
            results.append(Product(id=p.id, title=p.title))
        for c in db.search_categories(term):
            results.append(Category(id=c.id, name=c.name))
        return results
```

Strawberry resolves the concrete type from the Python class returned (`isinstance` check), so no explicit `resolveType` is needed.

## Variables with defaults

**How it flows — variables into a query**

```mermaid
flowchart LR
  A["Operation text<br/>query Q($id: ID!, $n: Int = 10)"]:::input --> B["variables JSON<br/>{id: 42}"]:::input
  B --> C{"Variable provided?"}:::logic
  C -->|yes| D["Coerce to declared type<br/>ID!"]:::step
  C -->|no, has default| E["Use default<br/>n = 10"]:::step
  C -->|no, non-null| F["Validation error<br/>request rejected"]:::warn
  D --> G["Substitute into arguments<br/>user(id: 42)"]:::step
  E --> G
  G --> H["Execute<br/>same cached document, new values"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Variables are typed, coerced and checked before execution, so values never get spliced into the query string.

Never interpolate values into the query string. Declare variables in the operation signature and pass them in the `variables` JSON object. This enables caching of parsed documents, prevents injection, and gives typed validation.

```graphql
query ProductList(
  $category: ID
  $max: Int = 10000
  $sort: ProductSort = NEWEST
  $first: Int! = 5
) {
  products(filter: { categoryId: $category, maxPriceCents: $max }, sort: $sort, first: $first) {
    id
    title
  }
}
```

Variables JSON (only `category` provided; others fall back to defaults):

```json
{ "category": "C-5" }
```

Response:

```json
{
  "data": {
    "products": [
      { "id": "P-310", "title": "Studio Mic" },
      { "id": "P-100", "title": "Mechanical Keyboard" }
    ]
  }
}
```

Variable rules:

| Rule | Example |
|------|---------|
| Variable type must be compatible with the argument type | `$first: Int!` can feed `first: Int` but `$first: Int` cannot feed `first: Int!` unless it has a default |
| Variables can be used only in value positions, not for field names | `{ $field }` is invalid |
| Defaults apply when variable is **omitted**, not when it is `null` | `{"max": null}` passes null |
| Input objects can be passed whole | `$filter: ProductFilter` |

Passing a whole input object:

```graphql
query ($filter: ProductFilter!) {
  products(filter: $filter, first: 2) { title }
}
```

```json
{ "filter": { "minPriceCents": 10000, "inStock": true } }
```

Type mismatch produces a pre-execution error:

```json
{ "first": "five" }
```

```json
{
  "errors": [
    {
      "message": "Variable '$first' got invalid value 'five'; Int cannot represent non-integer value: 'five'",
      "locations": [{ "line": 1, "column": 9 }]
    }
  ]
}
```

## Directives: @include and @skip

**How it flows — conditional fields**

```mermaid
flowchart LR
  A["Query field<br/>comments @include(if: $withComments)"]:::input --> B{"$withComments<br/>true?"}:::logic
  B -->|true| C["Field is executed<br/>resolver runs"]:::step
  B -->|false| D["Field removed<br/>no resolver call"]:::warn
  C --> E["Included in response"]:::output
  D --> F["Absent from response<br/>not even null"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The boolean is evaluated before execution, so a skipped field costs nothing and leaves no key in the result.

Both take a Boolean `if` argument and work on fields, fragment spreads and inline fragments.

```graphql
query ProductDetail($id: ID!, $withReviews: Boolean!, $compact: Boolean = false) {
  product(id: $id) {
    title
    description @skip(if: $compact)
    reviews(first: 3) @include(if: $withReviews) {
      rating
      body
    }
  }
}
```

```json
{ "id": "P-100", "withReviews": false, "compact": true }
```

```json
{
  "data": {
    "product": { "title": "Mechanical Keyboard" }
  }
}
```

The skipped fields are **not executed**, so their resolvers never run: this saves real work. If both directives apply, the field is included only when `@include` is true and `@skip` is false.

| `@include` | `@skip` | Result |
|------------|---------|--------|
| true | false | included |
| true | true | omitted |
| false | any | omitted |

## __typename

`__typename` is a meta-field available on every object, interface and union selection. It returns the concrete runtime type name.

```graphql
query {
  node(id: "P-100") { __typename id }
  me { __typename }
}
```

```json
{
  "data": {
    "node": { "__typename": "Product", "id": "P-100" },
    "me": { "__typename": "Customer" }
  }
}
```

Uses: discriminating union members on the client, normalized cache keys (`Product:P-100`), and a cheap health probe (`{ __typename }` returns `{"data":{"__typename":"Query"}}` without touching any resolver).

## Operation names

Anonymous operations (`query { ... }` or `{ ... }`) work but are poor practice. Name them:

```graphql
query GetProductPage($id: ID!) { product(id: $id) { title } }
```

Benefits: readable server logs and traces, APM grouping by operation, persisted query IDs, and required when a document has several operations:

```graphql
query GetProduct($id: ID!) { product(id: $id) { title } }
query GetCategory($id: ID!) { category(id: $id) { name } }
```

```json
{
  "query": "query GetProduct($id: ID!) { product(id: $id) { title } } query GetCategory($id: ID!) { category(id: $id) { name } }",
  "operationName": "GetCategory",
  "variables": { "id": "C-5" }
}
```

Omitting `operationName` when there are two operations yields: `"Must provide operation name if query contains multiple operations."`

## Executing queries from Python

```python
import httpx

QUERY = """
query GetProduct($id: ID!) {
  product(id: $id) { title price { amount currency } }
}
"""

resp = httpx.post(
    "http://localhost:8000/graphql",
    json={"query": QUERY, "variables": {"id": "P-100"}, "operationName": "GetProduct"},
    timeout=10,
)
body = resp.json()
if "errors" in body:
    raise RuntimeError(body["errors"])
print(body["data"]["product"]["title"])
```

Or directly against a Strawberry schema in a unit test, with no HTTP:

```python
result = schema.execute_sync(
    QUERY,
    variable_values={"id": "P-100"},
    context_value={"db": FakeDb()},
)
assert result.errors is None
assert result.data["product"]["title"] == "Mechanical Keyboard"
```

## Introspection

Introspection lets clients query the schema using the same language. Two entry points exist: `__schema` and `__type(name:)` on the root query.

### List all types

```graphql
query AllTypes {
  __schema {
    queryType { name }
    mutationType { name }
    types {
      kind
      name
    }
  }
}
```

```json
{
  "data": {
    "__schema": {
      "queryType": { "name": "Query" },
      "mutationType": { "name": "Mutation" },
      "types": [
        { "kind": "OBJECT", "name": "Query" },
        { "kind": "OBJECT", "name": "Product" },
        { "kind": "INTERFACE", "name": "Node" },
        { "kind": "UNION", "name": "SearchResult" },
        { "kind": "ENUM", "name": "OrderStatus" },
        { "kind": "INPUT_OBJECT", "name": "ProductFilter" },
        { "kind": "SCALAR", "name": "DateTime" },
        { "kind": "SCALAR", "name": "String" },
        { "kind": "OBJECT", "name": "__Schema" }
      ]
    }
  }
}
```

(The real response also lists every other type; trimmed here.)

### Inspect one type

```graphql
query ProductType {
  __type(name: "Product") {
    name
    kind
    description
    interfaces { name }
    fields {
      name
      description
      isDeprecated
      args { name defaultValue type { kind name ofType { kind name } } }
      type { kind name ofType { kind name ofType { kind name } } }
    }
  }
}
```

```json
{
  "data": {
    "__type": {
      "name": "Product",
      "kind": "OBJECT",
      "description": "A purchasable item in the catalog.",
      "interfaces": [{ "name": "Node" }],
      "fields": [
        {
          "name": "id",
          "description": "Stable identifier, safe to cache.",
          "isDeprecated": false,
          "args": [],
          "type": { "kind": "NON_NULL", "name": null, "ofType": { "kind": "SCALAR", "name": "ID", "ofType": null } }
        },
        {
          "name": "reviews",
          "description": null,
          "isDeprecated": false,
          "args": [
            { "name": "first", "defaultValue": "10", "type": { "kind": "SCALAR", "name": "Int", "ofType": null } }
          ],
          "type": {
            "kind": "NON_NULL",
            "name": null,
            "ofType": {
              "kind": "LIST",
              "name": null,
              "ofType": { "kind": "NON_NULL", "name": null }
            }
          }
        }
      ]
    }
  }
}
```

Type wrappers appear as nested `NON_NULL` / `LIST` kinds with `ofType`; the final named type has a `name`. That nesting is how `[Review!]!` is reconstructed.

### Enum values and input fields

```graphql
{
  orderStatus: __type(name: "OrderStatus") {
    enumValues { name isDeprecated deprecationReason }
  }
  filter: __type(name: "ProductFilter") {
    inputFields { name type { name kind } defaultValue }
  }
}
```

```json
{
  "data": {
    "orderStatus": {
      "enumValues": [
        { "name": "PENDING", "isDeprecated": false, "deprecationReason": null },
        { "name": "PAID", "isDeprecated": false, "deprecationReason": null },
        { "name": "SHIPPED", "isDeprecated": false, "deprecationReason": null }
      ]
    },
    "filter": {
      "inputFields": [
        { "name": "categoryId", "type": { "name": "ID", "kind": "SCALAR" }, "defaultValue": null },
        { "name": "inStock", "type": { "name": "Boolean", "kind": "SCALAR" }, "defaultValue": null }
      ]
    }
  }
}
```

### Possible types of an abstract type

```graphql
{
  __type(name: "SearchResult") {
    kind
    possibleTypes { name }
  }
}
```

```json
{
  "data": {
    "__type": { "kind": "UNION", "possibleTypes": [{ "name": "Product" }, { "name": "Category" }] }
  }
}
```

### Introspection in production

Introspection is how code generators and IDEs work, and it is safe for first-party development. For public APIs it hands attackers a map of the schema. Many teams disable it in production and rely on a checked-in SDL file:

```python
from strawberry.extensions import DisableIntrospection

schema = strawberry.Schema(query=Query, extensions=[DisableIntrospection()])
```

Disabling introspection is not a substitute for authorization: hidden fields still work if guessed. Combine it with persisted queries and field-level auth.

## Execution detail: what the server runs

Given `{ product(id: "P-100") { title category { name } } }`, a Strawberry resolver trace looks like this:

```text
Query.product(id="P-100")        -> Product(id=P-100)
  Product.title                  -> default resolver, attribute access
  Product.category               -> resolver, DB lookup
    Category.name                -> default resolver
```

Only selected fields run. If the client never selects `category`, no category lookup occurs. This is why GraphQL can be efficient for backends when the schema is designed with lazy relationships (chapters 6 and 7).

## Common mistakes

- Putting variable values inside the query text, which defeats caching and invites injection.
- Writing huge anonymous queries with no operation name; logs become useless.
- Selecting `... on Type` inside non-abstract fields without need.
- Requesting deep nesting from untrusted clients with no depth or cost limit.
- Assuming `@skip`d fields still cost something; they do not run.
- Forgetting that aliases change only the **response key**, not the field called.

## Key points

- Queries are trees of fields; the response mirrors the selection exactly.
- Arguments work on any field and drive filtering, sorting and formatting.
- Aliases rename response keys, enabling the same field with different arguments in one query.
- Fragments reuse selections and enable component-level colocation; inline fragments select type-specific fields on interfaces and unions.
- Variables are typed, support defaults for omitted values, and must be used instead of string interpolation.
- `@include` and `@skip` prevent execution of unneeded fields.
- `__typename` identifies concrete types and is a free health-check field.
- Always name operations; use `operationName` when sending multi-operation documents.
- Introspection (`__schema`, `__type`) exposes the full schema; consider disabling it for public production APIs.

## Quiz
Q: Why are aliases needed in `{ product(id:"1"){title} product(id:"2"){title} }`?
- [ ] Aliases improve performance
- [x] Both fields would produce the same response key `product`, which conflicts
- [ ] Arguments must be aliased
- [ ] The query would be too long
Why: Two fields with the same response name and different arguments cannot be merged without an alias.

Q: When does a variable's default value apply?
- [ ] When the variable is `null`
- [x] When the variable is omitted from the variables JSON
- [ ] Only for required variables
- [ ] Never at runtime
Why: An explicit `null` is a value; defaults only fill omitted variables.

Q: What does `... on Product { title }` do inside a `SearchResult` selection?
- [ ] Casts the result to Product
- [ ] Filters the list to products on the server
- [x] Selects `title` only for results whose runtime type is Product
- [ ] Declares a new type
Why: Inline fragments apply conditionally by concrete type; other members skip those fields.

Q: What happens to a field marked `@skip(if: true)`?
- [ ] It returns null
- [ ] It is executed but hidden
- [x] It is omitted and its resolver does not run
- [ ] It causes a validation error
Why: Skipped fields are removed before execution, saving resolver work.

Q: How does introspection represent the type `[Review!]!`?
- [ ] As a single type named `[Review!]!`
- [x] As nested NON_NULL, LIST, NON_NULL wrappers around Review via `ofType`
- [ ] As an enum
- [ ] It cannot represent lists
Why: Wrapper kinds are chained with `ofType` until a named type is reached.

Q: What must you send when a document has two named operations?
- [ ] Two HTTP requests
- [ ] Nothing, the server picks the first
- [x] An `operationName` identifying which one to run
- [ ] A fragment
Why: The server requires `operationName` to select among multiple operations in one document.
