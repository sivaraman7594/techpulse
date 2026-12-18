# GraphQL scenario interview questions

### A list screen is very slow and the database shows hundreds of nearly identical queries per request. What do you do?
<!-- level: intermediate; kind: scenario; ref: https://graphql.org/learn/performance/ -->
Observe: one GraphQL request produces N+1 SQL queries; tracing shows many short resolver spans for the same field, such as `Order.customer`.

Diagnose: enable tracing or query logging and correlate to the resolver. Each parent row triggers a separate lookup because the child resolver fetches independently.

Fix: introduce DataLoader (or the framework's batching facility) for the relationship, created per request in the context, and make the batch function use one `WHERE id IN (...)` query returning rows aligned with the keys. For one-to-many, batch by parent key and group results. Where appropriate, use the selection set to join in the parent query.

```js
customer: (order, _, { loaders }) => loaders.customer.load(order.customerId)
```

Prevent: add a test asserting query counts for key operations, include resolver-level timing in tracing, and review new relationships for batching.

- Pitfall: a shared global loader caches across users and serves stale or unauthorised data.
- Interview tip: say how you proved the fix: query count before and after.

### A client discovers that sending a deeply nested query makes the server time out. How do you respond?
<!-- level: advanced; kind: scenario; ref: https://graphql.org/learn/security/ -->
Observe: CPU and database load spike, requests time out, and logs show queries like `user { friends { friends { friends ... } } }` or hundreds of aliases.

Diagnose: identify the offending operation from logs or traces by its hash and caller. Check whether depth, complexity or pagination limits exist, and whether the cyclic relationship is unbounded.

Fix: immediately rate limit or block the caller, then add controls: a depth limit, a cost-analysis rule that multiplies list sizes by `first` arguments and rejects over-budget queries, maximum page size, alias and batch limits, and a request timeout that cancels downstream work. Consider trusted documents for first-party clients.

```js
validationRules: [depthLimit(10), costLimit({ maximumCost: 1000 })]
```

Prevent: run these rules in all environments, load test with adversarial queries, and alert on top cost per client.

- Pitfall: depth limits alone miss wide queries and alias multiplication.
- Interview tip: explain cost based on worst-case rows, not just nesting.

### Clients receive HTTP 200 but pages show missing data after a backend field started failing. How do you handle partial failures?
<!-- level: intermediate; kind: scenario; ref: https://graphql.org/learn/response/ -->
Observe: responses include both `data` with nulls and an `errors` array, monitoring shows no 5xx, yet users see empty sections.

Diagnose: because GraphQL returns partial data, HTTP-level monitoring misses it. Check which resolver errors appear, their `path`, and whether a non-null field propagated null upward and erased a larger object.

Fix: repair the failing dependency, add timeouts and fallbacks. Review nullability: fields backed by unreliable services should be nullable so a failure affects only that part of the page, and clients should treat `errors` as first-class, rendering degraded UI. Monitor error counts by operation and `extensions.code`.

```graphql
type Product { id: ID!  recommendations: [Product!] }  # nullable on purpose
```

Prevent: alert on error rate derived from response bodies, test failure paths in clients, and agree guidelines on nullability.

- Pitfall: marking every field non-null "for cleanliness" magnifies outages.
- Interview tip: mention that error rate must be computed per operation, not per HTTP status.

### A mobile app shipped last year relies on a field you want to remove. How do you proceed?
<!-- level: intermediate; kind: scenario; ref: https://graphql.org/learn/best-practices/ -->
Observe: the schema has a field that duplicates a better one, and old app versions still request it.

Diagnose: measure usage rather than guess. Use schema usage reporting from your gateway or operation logs to count requests per field, per client name and version. Determine how many users remain on versions that use it.

Fix: add the replacement, mark the old field `@deprecated(reason: ...)` so tooling warns developers, and update current clients. Keep serving the old field, perhaps by resolving it from the new data, until usage drops below an agreed threshold. For stragglers, use forced upgrade prompts. Remove only after zero or acceptable usage, with a schema check in CI flagging the breaking change.

Prevent: require clients to send an operation name and client version header, and include deprecation reviews in your release cycle.

- Pitfall: removing based on web usage alone while mobile versions persist for years.
- Interview tip: stress data-driven deprecation.

### A user can read another user's data by changing an ID in a query. How do you fix it?
<!-- level: intermediate; kind: scenario; ref: https://graphql.org/learn/authorization/ -->
Observe: a report shows `order(id: "123")` returns an order belonging to someone else. This is a broken object-level authorisation issue.

Diagnose: the resolver authenticates the caller but loads by ID without checking ownership. Then audit every path to the same object: `node(id:)`, nested fields (`Customer.orders`), search results, and mutations. Check logs for exploitation.

Fix: enforce authorisation in the service layer: load with the user's scope (`WHERE id = ? AND owner_id = ?`) or check permission after load, and return not-found for unauthorised IDs to avoid revealing existence. Apply the same check in loaders so batched loads cannot bypass it.

```js
order: (_, { id }, ctx) => ctx.orderService.getForUser(ctx.user, id)
```

Prevent: write tests that attempt cross-user access for each type, use opaque global IDs, and centralise policy rather than per-resolver checks.

- Pitfall: authorisation only at the root field and not on object types.
- Interview tip: call it object-level authorisation, and say you audit all access paths.

### Your gateway shows many unknown, ad-hoc queries from the internet hitting a first-party GraphQL API. How do you lock it down?
<!-- level: advanced; kind: scenario; ref: https://graphql.org/learn/serving-over-http/ -->
Observe: operations with no name or known client, introspection queries from unknown IPs, and bursts of expensive documents.

Diagnose: confirm which traffic is legitimate by operation name, client header and hash. Since only your web and mobile apps should call the API, free-form queries are unnecessary.

Fix: adopt trusted documents. Extract operations at build time, publish the manifest to the server or router, and reject any operation whose ID is not registered. Disable introspection and suggestions in production, require authentication on the endpoint, keep cost and depth limits as defence in depth, and rate limit per identity.

```json
{ "id": "sha256:9a1f...", "variables": { "first": 20 } }
```

Prevent: make manifest publishing part of CI/CD, keep old manifests available for older app versions, and alert on rejected unknown operations.

- Pitfall: forgetting that old mobile releases need their operations kept in the allow-list.
- Interview tip: note this does not suit public third-party APIs.

### Subscriptions work in development but drop or miss events in production behind a load balancer. Why, and what do you do?
<!-- level: advanced; kind: scenario; ref: https://graphql.org/learn/subscriptions/ -->
Observe: clients disconnect every minute or so, events are not received by some users, and behaviour differs between instances.

Diagnose: check idle timeouts on proxies and load balancers killing long-lived WebSocket or SSE connections, and whether keep-alive pings are configured. Check how events are published: with an in-memory pub/sub, an event published on instance A never reaches subscribers connected to instance B. Look at auth: tokens expire while the connection lives.

Fix: configure ping/pong keep-alive below proxy timeouts, enable WebSocket upgrade support, and replace in-memory pub/sub with a shared broker (Redis, Kafka, NATS). Implement client reconnect with resubscribe and catch-up using a last-event cursor, because subscriptions give no delivery guarantee. Re-validate auth periodically.

Prevent: load test connection counts, monitor active subscriptions per instance, and consider whether polling or server-sent events suffice.

- Pitfall: assuming exactly-once delivery from subscriptions.
- Interview tip: say a subscription is a notification, with a query to resync.

### Two teams own separate services, and a federated query to the combined graph is suddenly slow. How do you investigate?
<!-- level: advanced; kind: scenario; ref: https://graphql.org/learn/federation/ -->
Observe: latency rose for operations spanning subgraphs; router metrics show high time in a particular fetch.

Diagnose: inspect the query plan and distributed trace. Look for sequential subgraph hops that could be parallel, an `_entities` call fetching hundreds of keys that the subgraph resolves one by one (N+1 inside the subgraph), a recently changed `@requires` or `@provides` directive forcing extra hops, or one subgraph's slowness dominating.

Fix: implement batch entity resolvers (`__resolveReference` using DataLoader) in the subgraph, move fields with `@provides` where the data is already available to avoid extra fetches, add caching at the router or subgraph, and set per-subgraph timeouts. Work with the owning team to optimise the dominant subgraph.

```js
User: { __resolveReference: (ref, ctx) => ctx.loaders.user.load(ref.id) }
```

Prevent: run composition and performance checks in CI, and define latency budgets per subgraph.

- Pitfall: optimising the router while the real cost is subgraph N+1.
- Interview tip: show you can read a query plan.

### A mutation sometimes creates duplicate records when users double-click or the network retries. How do you make it safe?
<!-- level: intermediate; kind: scenario; ref: https://graphql.org/learn/queries/ -->
Observe: duplicates with timestamps milliseconds apart, associated with mobile retries and slow networks.

Diagnose: the server received the same mutation twice. Clients and gateways retry on timeouts without knowing whether the first request succeeded, and mutations are not idempotent by default. Confirm using request logs with identical variables.

Fix: add an idempotency key as part of the mutation input, generated by the client per user action, and store it with a unique constraint so the second attempt returns the original result. Return a payload with the created object. Also disable the submit control during the request and avoid automatic retries for mutations lacking keys.

```graphql
input CreateOrderInput { idempotencyKey: ID!  items: [OrderItemInput!]! }
```

Prevent: make idempotency standard for creation mutations that have side effects like payments, and expire keys after a window.

- Pitfall: relying only on front-end button disabling.
- Interview tip: relate it to at-least-once delivery.

### A single cached page is showing one user's private data to another. How do you diagnose and fix it?
<!-- level: advanced; kind: scenario; ref: https://graphql.org/learn/caching/ -->
Observe: a user reports seeing someone else's name and orders; the issue began after enabling CDN or full-response caching for GraphQL GET requests.

Diagnose: check the cache key. If it is only the query text and variables, a response with `me { orders }` is shared among all users. Verify `Cache-Control` and `Vary` headers and whether the cache considers the `Authorization` header or cookie. Also check server-side response caches and per-request DataLoader scoping, since a global loader cache can cause identical symptoms.

Fix: immediately purge the cache and disable it for authenticated traffic. Mark responses containing private fields `Cache-Control: private` (cache control hints with `scope: PRIVATE` propagate this), include identity in the key where per-user caching is wanted, and restrict public caching to anonymous queries. Ensure loaders are created per request.

Prevent: add tests with two users, treat caching changes as security-sensitive, and assess data exposure.

- Pitfall: any private field in a query makes the whole response private.
- Interview tip: say the most restrictive field scope wins.

### You must migrate a REST backend to GraphQL without disrupting current clients. What is your plan?
<!-- level: advanced; kind: scenario; ref: https://graphql.org/learn/ -->
Observe: several REST endpoints serve web and mobile apps, with over-fetching and chained calls on slow networks.

Diagnose: identify the screens with the worst round trips and payload sizes, and decide the ownership and domain boundaries for the schema. Assess whether GraphQL is the right move versus tailored REST endpoints.

Fix: introduce GraphQL as a layer in front of existing services. Design the schema around the domain, not the endpoints, with resolvers calling the current REST or service code, using DataLoader to batch. Keep REST running, migrate one client screen at a time, and measure improvements. Add auth, cost limits, tracing and schema checks from the start. Gradually move resolvers to talk to data stores directly where valuable.

Prevent: define schema governance (naming, nullability, pagination conventions), a deprecation process, and clear ownership. Avoid mirroring each REST endpoint one-to-one.

- Pitfall: a thin wrapper that reproduces REST's problems and adds N+1 calls to upstream APIs.
- Interview tip: describe incremental adoption and measurable wins.

### Clients complain that a query fails validation after a schema deploy, though no field was removed. What happened?
<!-- level: intermediate; kind: scenario; ref: https://graphql.org/learn/validation/ -->
Observe: operations that worked yesterday now return validation errors such as "Field X argument Y of type Z! is required" or "Variable $id of type String used in position expecting ID!".

Diagnose: diff the deployed schema against the previous one. Non-removal changes that still break clients include making an argument required or adding a required argument without a default, changing an argument or input field type, making an input field non-null, renaming a type used in fragments or variable declarations, and removing an enum value a client sends.

Fix: roll back or restore compatibility: make the new argument optional with a default, accept both types, or keep the old enum value. Then roll forward through a proper deprecation path.

Prevent: run a breaking-change detector (for example GraphQL Inspector or the schema registry's checks) in CI against both the previous schema and real client operations captured from production, and block the merge on failures.

- Pitfall: checking the diff but not validating real client documents against the new schema.
- Interview tip: remember inputs and outputs have opposite safe directions for changing nullability.

### Your API returns enormous responses for a list field, hurting mobile performance. How do you fix it?
<!-- level: basic; kind: scenario; ref: https://graphql.org/learn/pagination/ -->
Observe: payloads of several megabytes, slow parse times on devices, and high database load for a field like `products`.

Diagnose: the list field has no pagination or a very high default, and clients select heavy nested fields for each item. Check the operation size distribution and the cost per request.

Fix: convert the list to a cursor-based connection with `first` and `after`, a sensible default (for example 20) and a hard maximum (for example 100). Back it with keyset pagination and a supporting index. Use `@defer` or separate queries for heavy, non-critical parts where supported, and compress responses (gzip or brotli). Update clients to infinite scroll or paged loading.

```graphql
products(first: Int = 20, after: String): ProductConnection!
```

Prevent: enforce pagination on any list that can grow, include limits in cost analysis, and track response size per operation.

- Pitfall: adding pagination later is a breaking change, so design lists as connections early.
- Interview tip: mention both server-side and client-side parts of the fix.
