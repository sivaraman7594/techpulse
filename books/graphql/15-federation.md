<!-- part: Architecture & ecosystem -->
# Federation and Schema Composition

> Compare a monolithic schema, schema stitching, and Apollo Federation v2, and learn how subgraphs, the router, and entities compose one supergraph.

## The problem: one graph, many teams

A single GraphQL schema is wonderful for clients. For the organization behind it, a single codebase becomes a coordination bottleneck: every team edits the same schema, deploys together, and shares one failure domain. Three architectures respond to that:

| Architecture | How the graph is assembled | Ownership | Typical scale |
|---|---|---|---|
| Monolithic schema | One server, one codebase | Shared | Up to a few teams |
| Schema stitching | A gateway merges remote schemas imperatively | Gateway team writes glue | Legacy, bespoke |
| Federation | Services declare how types relate; a router composes them | Each team owns its slice | Many teams |

```mermaid
flowchart TD
    subgraph M["Monolith"]
        M1["One GraphQL server"] --> M2["Users, Products, Reviews code"]
    end
    subgraph S["Stitching"]
        S1["Gateway with merge config"] --> S2["Remote schema A"]
        S1 --> S3["Remote schema B"]
    end
    subgraph F["Federation"]
        F1["Router + supergraph"] --> F2["Users subgraph"]
        F1 --> F3["Products subgraph"]
        F1 --> F4["Reviews subgraph"]
    end
```

## Schema stitching

Stitching (graphql-tools `stitchSchemas`) merges multiple schemas in a gateway. When types overlap or need linking, the gateway author writes **type merging** config or extension SDL with delegation.

```javascript
import { stitchSchemas } from "@graphql-tools/stitch";
import { buildHTTPExecutor } from "@graphql-tools/executor-http";
import { schemaFromExecutor } from "@graphql-tools/wrap";

const usersExec = buildHTTPExecutor({ endpoint: "http://users:4001/graphql" });
const reviewsExec = buildHTTPExecutor({ endpoint: "http://reviews:4002/graphql" });

const gatewaySchema = stitchSchemas({
  subschemas: [
    {
      schema: await schemaFromExecutor(usersExec),
      executor: usersExec,
      merge: {
        User: {
          fieldName: "user",
          selectionSet: "{ id }",
          args: (original) => ({ id: original.id }),
        },
      },
    },
    {
      schema: await schemaFromExecutor(reviewsExec),
      executor: reviewsExec,
      merge: {
        User: {
          fieldName: "userById",
          selectionSet: "{ id }",
          key: ({ id }) => id,
          argsFromKeys: (ids) => ({ ids }),
        },
      },
    },
  ],
});
```

Stitching's strengths: it can wrap non-GraphQL and third-party schemas you cannot change. Its weaknesses: the gateway is the single owner of composition; conflicts surface at runtime; there is no ecosystem-wide contract for entities.

## Federation concepts

**How it flows — resolving an entity across subgraphs**

```mermaid
flowchart LR
  A["Router<br/>query { order { user { name } } }"]:::logic --> B["Orders subgraph<br/>returns order + user key id: 5"]:::step
  B --> C["Router builds<br/>_entities representations"]:::logic
  C --> D["Users subgraph<br/>__resolveReference User id 5"]:::step
  D --> E["User fields<br/>name, email"]:::data
  E --> F["Router merges<br/>both results by path"]:::logic
  F --> G["One response<br/>to the client"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
An entity is identified by its @key; one subgraph returns just the key and the router asks the owning subgraph for the remaining fields.

Apollo Federation (v2 is current) lets each service declare its part of the graph and how its types connect, and a composition step produces a **supergraph schema**. A **router** executes operations against the supergraph.

| Term | Meaning |
|---|---|
| Subgraph | An independent GraphQL service with a federation-aware schema |
| Supergraph | The composed schema of all subgraphs, with routing metadata |
| Router | Gateway process that plans and executes operations (Apollo Router in Rust, or Cosmo, Hive Gateway, Hot Chocolate Fusion alternatives) |
| Entity | An object type that can be resolved across subgraphs, identified by `@key` |
| Composition | Validates subgraph SDL and produces the supergraph (Rover, GraphOS, or `@theguild/federation-composition`) |
| Query plan | The router's execution graph of subgraph fetches |

Federation is **declarative**: subgraph authors annotate types, and the router derives joins. The router does not hold business logic.

### Core directives (Federation v2)

| Directive | Purpose |
|---|---|
| `@key(fields: "id")` | Marks an entity and its primary identity. Multiple keys allowed. |
| `@shareable` | Allows several subgraphs to resolve the same field. Required in v2 (fields are exclusive by default). |
| `@external` | The field is defined in another subgraph but referenced here (for `@requires` / `@provides`). |
| `@requires(fields: "...")` | This field needs external fields from another subgraph to compute. |
| `@provides(fields: "...")` | This subgraph can resolve those entity fields on this path, saving a hop. |
| `@override(from: "Sub")` | Move a field's ownership from one subgraph to another (migration). |
| `@inaccessible` | Hide from the public API schema. |
| `@interfaceObject` | Add fields to an interface in a subgraph that does not know the implementations. |
| `@tag`, `@authenticated`, `@requiresScopes`, `@policy` | Metadata and router-enforced authorization |

## A three-subgraph example

Domain: users, products, and reviews, owned by three teams.

### Users subgraph

```graphql
extend schema
  @link(url: "https://specs.apollo.dev/federation/v2.5", import: ["@key", "@shareable"])

type Query {
  me: User
  user(id: ID!): User
}

type User @key(fields: "id") {
  id: ID!
  name: String!
  email: String!
}
```

### Products subgraph

```graphql
extend schema
  @link(url: "https://specs.apollo.dev/federation/v2.5", import: ["@key", "@shareable"])

type Query {
  products(first: Int = 10): [Product!]!
  product(upc: String!): Product
}

type Product @key(fields: "upc") {
  upc: String!
  name: String!
  price: Int!         # cents
  weight: Int         # grams
}
```

### Reviews subgraph

Reviews references `User` and `Product` **without owning them**, contributing new fields to those entities.

```graphql
extend schema
  @link(url: "https://specs.apollo.dev/federation/v2.5",
        import: ["@key", "@shareable", "@external", "@requires"])

type Review @key(fields: "id") {
  id: ID!
  body: String!
  rating: Int!
  author: User!
  product: Product!
}

# Stub of entities owned elsewhere: just the key fields
type User @key(fields: "id", resolvable: false) {
  id: ID!
  reviews: [Review!]!
}

type Product @key(fields: "upc") {
  upc: String!
  reviews: [Review!]!
}
```

### `@external` and `@requires` in a Shipping subgraph

A fourth subgraph can add a computed field to `Product` that depends on fields owned by Products:

```graphql
type Product @key(fields: "upc") {
  upc: String!
  price: Int @external
  weight: Int @external
  shippingEstimate: Int @requires(fields: "price weight")
}
```

The Shipping subgraph can now expose `shippingEstimate` on `Product` while Products still owns `price` and `weight`. The router first fetches `price` and `weight` from Products, then passes them in the representation to Shipping.

### Entities and `_entities`

Each subgraph automatically gets two special fields:

```graphql
scalar _Any
union _Entity = User | Product | Review
type Query {
  _entities(representations: [_Any!]!): [_Entity]!
  _service: _Service!
}
```

The router sends **representations**: objects with `__typename` and key fields.

```graphql
query ($representations: [_Any!]!) {
  _entities(representations: $representations) {
    ... on Product { reviews { id body rating } }
  }
}
```

```json
{ "representations": [ { "__typename": "Product", "upc": "A1" }, { "__typename": "Product", "upc": "B2" } ] }
```

Each subgraph implements a **reference resolver** for each entity: given the key, return the entity (or enough data for its field resolvers).

### Strawberry federation subgraph

```python
# reviews_subgraph.py
import strawberry
from strawberry.federation import Schema

REVIEWS = [
    {"id": "r1", "body": "Great", "rating": 5, "author_id": "u1", "upc": "A1"},
    {"id": "r2", "body": "Meh", "rating": 3, "author_id": "u2", "upc": "A1"},
]


@strawberry.federation.type(keys=["id"])
class User:
    id: strawberry.ID

    @strawberry.field
    def reviews(self) -> list["Review"]:
        return [Review.from_row(r) for r in REVIEWS if r["author_id"] == self.id]

    @classmethod
    def resolve_reference(cls, id: strawberry.ID) -> "User":
        return cls(id=id)


@strawberry.federation.type(keys=["upc"])
class Product:
    upc: str

    @strawberry.field
    def reviews(self) -> list["Review"]:
        return [Review.from_row(r) for r in REVIEWS if r["upc"] == self.upc]

    @classmethod
    def resolve_reference(cls, upc: str) -> "Product":
        return cls(upc=upc)


@strawberry.federation.type(keys=["id"])
class Review:
    id: strawberry.ID
    body: str
    rating: int
    _author_id: strawberry.Private[str]
    _upc: strawberry.Private[str]

    @strawberry.field
    def author(self) -> User:
        return User(id=strawberry.ID(self._author_id))

    @strawberry.field
    def product(self) -> Product:
        return Product(upc=self._upc)

    @classmethod
    def from_row(cls, r: dict) -> "Review":
        return cls(id=r["id"], body=r["body"], rating=r["rating"],
                   _author_id=r["author_id"], _upc=r["upc"])

    @classmethod
    def resolve_reference(cls, id: strawberry.ID) -> "Review":
        return cls.from_row(next(r for r in REVIEWS if r["id"] == id))


@strawberry.type
class Query:
    @strawberry.field
    def recent_reviews(self) -> list[Review]:
        return [Review.from_row(r) for r in REVIEWS]


schema = Schema(query=Query, types=[User, Product, Review], enable_federation_2=True)
```

```bash
uvicorn reviews_subgraph:app --port 4002   # mount with strawberry.asgi.GraphQL(schema) or FastAPI router
strawberry export-schema reviews_subgraph:schema > reviews.graphql
```

### Apollo subgraph in Node

```javascript
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { buildSubgraphSchema } from "@apollo/subgraph";
import gql from "graphql-tag";

const typeDefs = gql`
  extend schema @link(url: "https://specs.apollo.dev/federation/v2.5", import: ["@key"])

  type Product @key(fields: "upc") {
    upc: String!
    name: String!
    price: Int!
  }
  type Query { products: [Product!]! }
`;

const data = [{ upc: "A1", name: "Desk", price: 25000 }];

const resolvers = {
  Query: { products: () => data },
  Product: {
    __resolveReference: ({ upc }) => data.find((p) => p.upc === upc),
  },
};

const server = new ApolloServer({ schema: buildSubgraphSchema({ typeDefs, resolvers }) });
await startStandaloneServer(server, { listen: { port: 4001 } });
```

## Composition and the router

Compose subgraphs into a supergraph with Rover (local, no cloud required):

```yaml
# supergraph.yaml
federation_version: =2.9.0
subgraphs:
  users:
    routing_url: http://localhost:4001/graphql
    schema:
      file: ./users.graphql
  products:
    routing_url: http://localhost:4002/graphql
    schema:
      file: ./products.graphql
  reviews:
    routing_url: http://localhost:4003/graphql
    schema:
      file: ./reviews.graphql
```

```bash
rover supergraph compose --config supergraph.yaml > supergraph.graphql
./router --supergraph supergraph.graphql --config router.yaml
```

```yaml
# router.yaml
supergraph:
  listen: 0.0.0.0:4000
headers:
  all:
    request:
      - propagate:
          named: authorization
limits:
  max_depth: 15
  max_height: 200
introspection: false
telemetry:
  exporters:
    tracing:
      otlp:
        enabled: true
        endpoint: http://otel-collector:4317
        protocol: grpc
```

Composition fails fast when subgraphs conflict (a field defined in two places without `@shareable`, incompatible types for the same field, a key that no subgraph can resolve). That is the main safety advantage over stitching: invalid graphs never reach production.

```mermaid
flowchart LR
    U["users.graphql"] --> C["Composition (rover)"]
    P["products.graphql"] --> C
    R["reviews.graphql"] --> C
    C --> SG["supergraph.graphql"]
    SG --> RT["Router"]
    RT --> US["Users service"]
    RT --> PS["Products service"]
    RT --> RS["Reviews service"]
```

## Query planning

Given the client operation:

```graphql
query ProductPage($upc: String!) {
  product(upc: $upc) {
    name
    price
    reviews {
      body
      rating
      author { name }
    }
  }
}
```

The router computes a plan:

1. **Fetch** from Products: `product(upc) { __typename upc name price }`.
2. **Flatten/entity fetch** from Reviews with representation `{ __typename: Product, upc }`: `reviews { body rating author { __typename id } }`.
3. **Entity fetch** from Users with representation `{ __typename: User, id }` for the distinct author IDs: `name`.

```mermaid
sequenceDiagram
    participant C as Client
    participant R as Router
    participant P as Products subgraph
    participant V as Reviews subgraph
    participant U as Users subgraph
    C->>R: ProductPage query
    R->>P: product by upc, name, price
    P-->>R: product with upc A1
    R->>V: _entities Product A1, reviews
    V-->>R: reviews with author keys
    R->>U: _entities User u1 u2, name
    U-->>R: user names
    R-->>C: merged response
```

Steps that depend on earlier results run **sequentially**; independent branches run in **parallel**. Each hop adds latency, so the shape of your entity boundaries drives performance. Inspect plans with the router's query plan output (Apollo Sandbox "Query Plan" tab) or `rover` tools.

A simplified plan:

```text
QueryPlan {
  Sequence {
    Fetch(service: "products") { product(upc: $upc) { __typename upc name price } }
    Flatten(path: "product") {
      Fetch(service: "reviews") {
        { ... on Product { __typename upc } } =>
        { ... on Product { reviews { body rating author { __typename id } } } }
      }
    }
    Flatten(path: "product.reviews.@.author") {
      Fetch(service: "users") {
        { ... on User { __typename id } } => { ... on User { name } }
      }
    }
  }
}
```

### Batching in entity fetches

The router sends **one** `_entities` request per subgraph per plan step, with all representations. Inside the subgraph, a naive `resolve_reference` that queries once per representation recreates the N+1 problem. Use a DataLoader in `resolve_reference` (or batch lookup), keyed off all representations.

```python
@classmethod
async def resolve_reference(cls, info, id: strawberry.ID):
    return await info.context.user_loader.load(id)
```

## `@shareable` and value types

By default, each field must be resolved by exactly one subgraph. Types used identically across subgraphs (value types such as `Money`, or an entity's key fields) require `@shareable`:

```graphql
# in subgraph A and subgraph B
type Money @shareable {
  amount: Int!
  currency: String!
}
```

Both subgraphs resolve `Money` consistently; the router may fetch from whichever subgraph is cheapest.

## `@provides` for fewer hops

If Reviews can already return the author's name cheaply (denormalized), it can promise it:

```graphql
type Review @key(fields: "id") {
  id: ID!
  author: User! @provides(fields: "name")
}
type User @key(fields: "id") {
  id: ID!
  name: String! @external
}
```

On the path `Review.author.name`, the router skips the Users fetch. Use it only when the data is guaranteed consistent; otherwise users see stale names.

## `@override` migration

To move `User.email` from a monolith subgraph to a new Accounts subgraph without downtime:

```graphql
# accounts subgraph
type User @key(fields: "id") {
  id: ID!
  email: String! @override(from: "monolith")
}
```

Deploy Accounts, compose, and the router starts sending `email` to Accounts; then delete the field from the monolith. Progressive overrides (percentage rollout) exist in GraphOS for safer cutovers.

## Auth in a federated graph

- The router validates the JWT (JWKS) and can apply `@authenticated`, `@requiresScopes`, and `@policy` before planning.
- Forward identity to subgraphs with propagated headers; subgraphs must still authorize object-level access.
- Subgraphs must not be reachable directly from the internet; accept traffic only from the router (network policy, mTLS, or a shared secret header).

## Failure modes and operations

**How it flows — subgraph failure handling**

```mermaid
flowchart LR
  A["Router fetches<br/>from reviews subgraph"]:::step --> B{"Subgraph<br/>healthy?"}:::logic
  B -->|yes| C["Data merged<br/>into response"]:::output
  B -->|timeout or 5xx| D["Fetch fails<br/>per-subgraph timeout"]:::warn
  D --> E{"Field nullable?"}:::logic
  E -->|yes| F["Field null + error<br/>partial data returned"]:::output
  E -->|no| G["Null bubbles up<br/>to nearest nullable parent"]:::warn
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A slow subgraph hurts only the fields it owns; nullability decides how much of the response survives.

| Concern | Guidance |
|---|---|
| Partial failure | A failed subgraph nulls only the fields it owns; nullable boundaries matter (Chapter 10) |
| Latency | End-to-end is sum of sequential hops; keep entity chains shallow |
| N+1 at boundaries | DataLoader in `resolve_reference` |
| Schema changes | Run `rover subgraph check` in CI before merging; composition and client-usage checks |
| Versioning | Evolve additively, deprecate, remove after usage drops to zero |
| Observability | Propagate trace context; per-subgraph spans via OpenTelemetry |
| Router caching | Query plan cache; entity caching available in recent router versions |

## When to federate

Federate when:

- Several teams need to ship schema changes independently.
- Domains already map to separate services or data stores.
- You need independent scaling or failure isolation of domains.
- You want one graph for many client apps.

Do **not** federate when:

- One team and a modest codebase: a modular monolith is simpler and faster (no network hops).
- Domains are tightly coupled and every request touches all of them.
- You lack the platform capacity to run a router, composition pipeline, and distributed tracing.

A sound path: start with a **modular monolith** with domain modules behind one schema; extract subgraphs only when team boundaries hurt. Because entities are declared with `@key`, a monolith can be split into subgraphs later with `@override`, without breaking clients.

## Common mistakes

- Defining the same field in two subgraphs without `@shareable`, which composition rejects.
- Using federation to wrap REST endpoints one-to-one, creating chatty plans.
- Entity keys that are not stable or not resolvable (`resolvable: false` stubs on the wrong side).
- Skipping DataLoader in `resolve_reference`.
- Leaving subgraphs publicly reachable, bypassing router auth and limits.
- Treating the router as a place for business logic.
- Deploying subgraph changes without composition checks.

## Key points
- A monolithic schema is simplest; stitching merges schemas imperatively in a gateway; federation composes subgraphs declaratively.
- Federation v2 builds a supergraph from subgraphs; the router plans and executes operations without business logic.
- Entities are types with `@key`; subgraphs extend entities by field, and the router sends representations to `_entities`.
- `@shareable` permits multiple subgraphs to resolve a field; `@external`, `@requires`, and `@provides` express cross-subgraph dependencies.
- Query plans are sequences and parallel branches of subgraph fetches; entity boundaries determine latency.
- Always batch inside `resolve_reference` to avoid N+1 at boundaries.
- Composition checks in CI protect the graph from breaking changes; `@override` enables incremental migration.
- Authenticate at the router, authorize in subgraphs, and keep subgraphs off the public network.
- Federate for team autonomy, not as a default; a modular monolith is often the right start.

## Quiz
Q: What is the router's role in Federation?
- [ ] Storing business data
- [x] Planning operations over the supergraph and calling subgraphs
- [ ] Generating resolvers
- [ ] Replacing the database
Why: The router derives a query plan from the supergraph and executes it against subgraphs.

Q: What does `@key(fields: "upc")` declare?
- [ ] A cache key for CDN
- [ ] An authentication token
- [x] That the type is an entity identified by `upc`, resolvable across subgraphs
- [ ] A required argument on a query
Why: Keys let the router fetch and join the same object from different subgraphs.

Q: In Federation v2, what happens if two subgraphs both define `Product.price` without `@shareable`?
- [ ] The router picks one randomly
- [ ] The last composed wins
- [x] Composition fails
Why: Fields are single-owner by default; sharing must be explicit.

Q: What does `@requires(fields: "price weight")` on `shippingEstimate` do?
- [ ] Makes the fields non-null for clients
- [x] Tells the router to fetch `price` and `weight` from their owner and pass them to this subgraph
- [ ] Hides those fields
- [ ] Copies the fields into this database
Why: The computed field depends on external fields supplied through the entity representation.

Q: Why use a DataLoader in `resolve_reference`?
- [ ] To encrypt representations
- [ ] To reduce router memory
- [x] The router batches many representations into one call, and per-item lookups would cause N+1
- [ ] DataLoader is required by the spec
Why: A batch of representations should become a batch query, not many single queries.

Q: When is federation a poor choice?
- [ ] Multiple teams owning distinct domains
- [x] A single small team with tightly coupled domains and no platform capacity
- [ ] Independent scaling needs
- [ ] Many client applications
Why: Network hops, composition pipelines, and router operations add cost that a modular monolith avoids.
