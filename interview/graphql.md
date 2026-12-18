# GraphQL interview questions

### What is a GraphQL schema and what kinds of types does it contain?
<!-- level: basic; kind: concept; ref: https://graphql.org/learn/schema/ -->
A schema is the contract between client and server, written in the Schema Definition Language (SDL). It describes every type a client can request and the entry points (`Query`, `Mutation`, `Subscription`). Type kinds are object types, scalars (`Int`, `Float`, `String`, `Boolean`, `ID`, plus custom ones such as `DateTime`), enums, interfaces, unions, input objects, and list and non-null wrappers.

```graphql
type Book {
  id: ID!
  title: String!
  author: Author!
  tags: [String!]!
}
type Query {
  book(id: ID!): Book
}
```

`!` means non-null. The schema is strongly typed, so tools can validate queries, generate clients and autocomplete. Input types are distinct from output types: you cannot use an object type as an argument.

- Pitfall: marking too many fields non-null means one failing field nulls its parent.
- Interview tip: explain that null-ability is a design decision about failure propagation.

### What are queries, mutations and subscriptions?
<!-- level: basic; kind: concept; ref: https://graphql.org/learn/queries/ -->
A query reads data and should have no side effects. A mutation changes data and returns the affected object so the client can update its cache. A subscription establishes a long-lived stream of results, usually over WebSockets or server-sent events, when a server-side event occurs.

Top-level query fields may be executed in parallel, but top-level mutation fields execute serially in the order written, so dependent changes are safe.

```graphql
mutation {
  addComment(input: { postId: "7", body: "Nice" }) {
    id
    body
  }
}

subscription { commentAdded(postId: "7") { id body } }
```

Design mutations with a single `input` object and a payload type that carries both the result and user errors.

- Pitfall: using a query for a state-changing operation breaks caching and safety assumptions.
- Interview tip: mention that subscriptions need infrastructure (pub/sub, sticky connections) that queries do not.

### What is a resolver and how does execution work?
<!-- level: basic; kind: concept; ref: https://graphql.org/learn/execution/ -->
A resolver is a function that produces the value for one field. The execution engine walks the query tree, calling the resolver for each selected field with four inputs: the parent object, the arguments, a shared context (auth, loaders, db), and info about the query. If the field returns an object, execution continues into its sub-selection; scalars complete the branch.

```js
const resolvers = {
  Query: { book: (_, { id }, ctx) => ctx.db.books.find(id) },
  Book:  { author: (book, _, ctx) => ctx.db.authors.find(book.authorId) },
};
```

Fields with no explicit resolver use a default that reads a property of the parent. Because each field resolves independently, resolvers should be small and delegate to a service layer. Errors in one resolver are captured and do not necessarily stop sibling fields.

- Pitfall: putting business rules in resolvers makes them untestable and duplicated.
- Interview tip: describe the context object as per-request, which is the right place for per-request loaders.

### What is the N+1 problem in GraphQL and how does DataLoader solve it?
<!-- level: intermediate; kind: concept; ref: https://graphql.org/learn/performance/ -->
Because field resolvers run per parent object, a query listing 50 books and their authors can call the author resolver 50 times, issuing one query for books plus 50 for authors. That is the N+1 problem.

DataLoader batches and caches. Each call to `load(key)` in the same tick of the event loop is collected, then a single batch function loads all keys at once and returns results in the same order as the keys.

```js
const authorLoader = new DataLoader(async (ids) => {
  const rows = await db.authors.whereIn("id", ids);
  const byId = new Map(rows.map(r => [r.id, r]));
  return ids.map(id => byId.get(id));
});
// resolver: (book) => ctx.loaders.author.load(book.authorId)
```

Create loaders per request so cache and authorisation never leak between users. Other options include join-based look-ahead using the query selection set.

- Pitfall: a batch function that does not return values aligned to the input keys corrupts results.
- Interview tip: say that batching is the main value; caching is per request only.

### How do you implement pagination in GraphQL, and what is the connection pattern?
<!-- level: intermediate; kind: concept; ref: https://graphql.org/learn/pagination/ -->
Offset pagination (`limit` and `offset`) is simple but unstable when data changes and slow on deep pages. Cursor-based pagination uses an opaque cursor that marks a position, and is robust to inserts and deletes. The Relay-style connection specification standardises it with `edges` (each with `node` and `cursor`), `pageInfo` (`hasNextPage`, `endCursor`) and arguments `first`, `after`, `last`, `before`.

```graphql
type Query {
  posts(first: Int = 20, after: String): PostConnection!
}
type PostConnection {
  edges: [PostEdge!]!
  pageInfo: PageInfo!
}
```

Cursors should be opaque (often base64 of the sort key) so clients cannot depend on their format. The backing query should use keyset conditions such as `WHERE (created_at, id) < (...)` with a matching index. Enforce a maximum page size.

- Pitfall: a cursor that encodes only a non-unique sort column causes skipped or duplicated items.
- Interview tip: mention total counts are expensive and should be optional.

### How are errors handled in GraphQL?
<!-- level: intermediate; kind: concept; ref: https://graphql.org/learn/response/ -->
A GraphQL response may contain `data`, `errors`, or both. Errors in the top-level `errors` array carry a message, `path`, `locations` and optional `extensions` (for example a machine-readable code). When a field resolver throws, that field becomes null; if it is non-null, the null propagates to the nearest nullable parent. Because of this partial success, HTTP status is usually 200 even when errors exist, though request-level failures (malformed or invalid queries) may return 4xx depending on transport.

For expected business failures such as validation or insufficient funds, many teams model them in the schema as part of the payload (a union or an `errors` field), reserving the top-level `errors` for unexpected failures.

```graphql
union CreateUserResult = User | EmailTaken | ValidationFailed
```

Never expose stack traces or internal messages in production; mask errors and log them with a correlation ID.

- Pitfall: clients that only check HTTP status will miss errors.
- Interview tip: contrast "expected, typed errors" with "exceptional, untyped errors".

### How do you handle authentication and authorisation in a GraphQL API?
<!-- level: intermediate; kind: concept; ref: https://graphql.org/learn/authorization/ -->
Authentication happens before execution: middleware validates the token or session and puts the user in the context. The GraphQL layer should not invent its own login mechanism. Authorisation, deciding what the user may see or do, belongs in the business logic layer that both resolvers and other entry points call, not scattered through resolvers.

```js
Mutation: {
  deletePost: async (_, { id }, ctx) => ctx.postService.delete(ctx.user, id),
}
```

Field-level checks are possible via directives or middleware (`@auth(role: ADMIN)`), but rely on a single enforcement point for consistency. Because clients choose fields, every object reachable through any path must be protected: a user's `orders` may be reachable through `Query.me`, `Order.customer.orders`, or a node lookup.

Return null or an error for forbidden fields consistently, and avoid leaking existence through different messages.

- Pitfall: checking permission only at the top-level query and not on nested objects.
- Interview tip: say "authorize in the domain layer, authenticate in middleware".

### How does caching work in GraphQL compared with REST?
<!-- level: intermediate; kind: concept; ref: https://graphql.org/learn/caching/ -->
REST benefits from URL-based HTTP caching. GraphQL usually uses a single endpoint with POST, so CDN and browser caches do not apply by default. Strategies move caching to other layers.

On the client, normalised caches (Apollo Client, Relay, urql) store objects by a globally unique identifier such as `__typename` plus `id`, so mutations returning updated objects refresh every view. On the server, cache at the data layer (DataLoader per request, Redis, database), cache resolved fields with TTL hints (`@cacheControl`), and use full-response caching for anonymous traffic. For HTTP caching, combine persisted queries with GET requests so a CDN can cache by query ID and variables.

```graphql
type Product @cacheControl(maxAge: 300) { id: ID! name: String! }
```

Consider private versus public scope for user-specific data.

- Pitfall: caching responses that include per-user fields leaks data across users.
- Interview tip: global object identification (`Node` interface) enables normalised caches.

### What are persisted queries and why use them?
<!-- level: advanced; kind: concept; ref: https://graphql.org/learn/serving-over-http/ -->
A persisted query replaces the full query text in a request with a short identifier, typically a hash, that the server maps to a stored document. Benefits are smaller requests, better CDN cacheability using GET, and security: in an allow-list mode the server only executes queries that were registered at build time, rejecting arbitrary queries completely.

Two styles exist. Automatic persisted queries (APQ): the client sends the hash, and if unknown the server asks for the text once and caches it. Trusted documents (or operation allow-lists): a build step extracts operations from client code, uploads them to the server or gateway, and production traffic is limited to those IDs.

```json
{ "extensions": { "persistedQuery": { "version": 1, "sha256Hash": "ecf4..." } },
  "variables": { "id": "7" } }
```

Allow-listing suits first-party clients; public APIs need other defences.

- Pitfall: APQ alone does not stop malicious queries, since clients can register any text.
- Interview tip: relate trusted documents to abuse prevention.

### What is GraphQL federation and when would you use it?
<!-- level: advanced; kind: concept; ref: https://graphql.org/learn/federation/ -->
Federation composes multiple independently owned GraphQL services (subgraphs) into one unified supergraph that clients query through a gateway or router. Each subgraph owns part of the schema, and types can be shared across subgraphs using entity keys, so the user subgraph defines `User` while the reviews subgraph extends it with `reviews`.

```graphql
type User @key(fields: "id") {
  id: ID!
  reviews: [Review!]!
}
```

The router builds a query plan, calls subgraphs in the right order, and resolves entity references through a `_entities` lookup. Use it when many teams own different domains and need autonomy yet a single client-facing graph. It adds operational complexity: composition checks in CI, router performance, cross-subgraph N+1, and distributed tracing needs.

- Pitfall: federating a small team's single service adds cost with no benefit.
- Interview tip: contrast it with schema stitching and a simple monolithic graph.

### How do you evolve a GraphQL API without versioning?
<!-- level: intermediate; kind: concept; ref: https://graphql.org/learn/best-practices/ -->
GraphQL encourages continuous evolution instead of `/v2` endpoints. Adding fields and types is non-breaking because clients request only what they know. Removing or changing things is breaking, so deprecate first.

```graphql
type User {
  name: String! @deprecated(reason: "Use displayName")
  displayName: String!
}
```

Process: introduce the replacement, mark the old field `@deprecated`, measure usage per field through schema usage reporting or operation logs, notify consumers, and remove once usage is zero. Use schema diff tools in CI to flag breaking changes (removing fields, making a nullable field non-null in output is safe but the reverse is not, adding required arguments, changing types). Adding a value to an enum can break clients with exhaustive switches.

Because mobile apps linger on old versions, keep deprecated fields longer for them.

- Pitfall: tightening input nullability or adding required arguments breaks existing clients.
- Interview tip: say that evolution depends on observability of field usage.

### How do you protect a GraphQL server from abusive or expensive queries?
<!-- level: advanced; kind: concept; ref: https://graphql.org/learn/security/ -->
Since clients compose queries, a single request can be enormously expensive through deep nesting, wide fan-out or aliases repeating a costly field. Layered controls:

1. Limit query depth and total node count.
2. Assign a cost to fields (multiplied by list sizes) and reject requests above a budget, with per-client rate limiting based on cost.
3. Cap page sizes and require pagination on lists.
4. Set request timeouts and body size limits, and limit alias and batch counts.
5. Use persisted or trusted documents for first-party clients.
6. Disable introspection and field suggestions in production where appropriate.

```js
const server = new ApolloServer({
  schema,
  validationRules: [depthLimit(8)],
});
```

Also protect the data layer with DataLoader and timeouts. Rate limit by authenticated identity, not just IP.

- Pitfall: a depth limit alone does not stop wide queries or alias floods.
- Interview tip: name cost analysis as the more precise tool.

### When would you choose GraphQL over REST, and when not?
<!-- level: basic; kind: concept; ref: https://graphql.org/learn/ -->
GraphQL shines when many clients (web, mobile, partners) need different shapes of related data, when over-fetching and multiple round trips hurt (especially on mobile), when you want a typed, self-documenting contract and strong tooling, and when product teams iterate quickly on the front end.

REST often fits better for simple resource APIs, file transfer, webhooks, public APIs relying on HTTP caching and CDNs, and teams without the capacity to run GraphQL-specific infrastructure. GraphQL moves complexity to the server: query cost control, N+1 handling, caching and authorisation per field are your responsibility, and monitoring needs per-operation rather than per-URL metrics.

They can coexist: GraphQL as a backend-for-frontend aggregating REST or gRPC services. Evaluate by consumer needs, team skills and operational readiness rather than fashion.

- Pitfall: adopting GraphQL for a single internal client with simple needs.
- Interview tip: give balanced trade-offs and a concrete example from experience.

### What is introspection and should you disable it in production?
<!-- level: intermediate; kind: concept; ref: https://graphql.org/learn/introspection/ -->
Introspection lets clients query the schema itself using meta fields such as `__schema` and `__type`. It powers tools like GraphiQL, IDE autocompletion, documentation and code generators.

```graphql
{
  __type(name: "User") {
    fields { name type { name kind } }
  }
}
```

For public APIs, introspection is part of the developer experience and is often left on. For private APIs consumed only by your own clients, disabling it in production reduces information disclosure, though it is not a substitute for authorisation: attackers can still guess fields, and some servers leak names through "did you mean" suggestions, which should also be turned off. Keep introspection available in development and in CI for generating types, and consider enabling it only for authenticated or internal callers.

- Pitfall: treating hidden schema as security; protect data with authorisation.
- Interview tip: pair disabling introspection with persisted queries.

### What is the difference between code-first and schema-first development?
<!-- level: intermediate; kind: concept; ref: https://graphql.org/learn/schema/ -->
In schema-first, you write SDL by hand as the source of truth, then implement resolvers to match. It makes the contract explicit, easy to review in pull requests, and language neutral, supporting design discussions with front-end teams before code exists. Downsides are keeping resolvers and types in sync and boilerplate, mitigated by code generation of resolver types.

In code-first, you define types using the host language (Pothos, Nexus, TypeGraphQL, Strawberry, graphene) and the library emits the SDL. It gives refactoring support, type safety shared with the domain model, and less duplication. The downside is that the SDL becomes a build artefact that must still be committed or published for review and breaking-change checks.

```ts
builder.objectType(Book, { fields: t => ({ title: t.exposeString("title") }) });
```

Either works; what matters is that the generated or hand-written schema is versioned and diffed in CI.

- Pitfall: letting the database model leak directly into the schema in either style.
- Interview tip: choose by team workflow, not ideology.

### What are interfaces, unions and fragments, and when do you use each?
<!-- level: intermediate; kind: concept; ref: https://graphql.org/learn/schema/ -->
An interface declares fields that several object types must implement, such as `Node { id: ID! }` or `Character { name: String! }`. A union groups object types that share no required fields, such as `SearchResult = Book | Author | Publisher`. Clients use type conditions to select fields per concrete type, and `__typename` to discriminate.

```graphql
query {
  search(text: "dune") {
    __typename
    ... on Book { title }
    ... on Author { name }
  }
}
```

A fragment is a reusable selection set, either named (`fragment BookCard on Book { ... }`) or inline. Fragments let components declare their own data needs (colocation), which is central to Relay and Apollo patterns.

Use interfaces for polymorphism with shared behaviour, unions for heterogeneous results, and unions for typed error results in mutations.

- Pitfall: adding a new union member can break clients that do not handle unknown types.
- Interview tip: mention requesting `__typename` for client cache normalisation.

### How do variables, directives and input types work in a request?
<!-- level: basic; kind: concept; ref: https://graphql.org/learn/queries/ -->
Variables separate dynamic values from the static query text. The operation declares typed variables, and the client sends a JSON map alongside, which avoids string concatenation (and injection-like problems) and lets servers cache parsed documents.

```graphql
query Book($id: ID!, $withAuthor: Boolean = false) {
  book(id: $id) {
    title
    author @include(if: $withAuthor) { name }
  }
}
```

Directives modify execution. The built-ins are `@include`, `@skip` and `@deprecated` (and `@specifiedBy`); servers can define custom ones such as `@auth` or `@cacheControl`. Input object types group arguments for mutations and filters, and can have default values and non-null fields, but cannot contain fields that return object types or unions.

Variable types must be compatible with the argument types where used.

- Pitfall: interpolating user input into query strings instead of using variables.
- Interview tip: name-check `@oneOf` input objects as a newer way to express "exactly one of these fields".
