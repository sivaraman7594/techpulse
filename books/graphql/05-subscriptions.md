<!-- part: Execution -->
# Subscriptions and Real-Time

> Subscriptions turn a GraphQL operation into a long-lived stream: the server pushes a new result every time a matching event happens, over WebSocket or Server-Sent Events.

## What a subscription is

**How it flows — one event to many subscribers**

```mermaid
flowchart LR
  A["Client<br/>subscription { messageAdded }"]:::input --> B["WebSocket or SSE<br/>long-lived connection"]:::step
  B --> C["Server subscribes<br/>to topic messages"]:::logic
  D["Mutation<br/>sendMessage"]:::input --> E["Publish event<br/>to the topic"]:::step
  E --> C
  C --> F["Run selection set<br/>for each subscriber"]:::logic
  F --> G["Push result<br/>next message over the stream"]:::output
  G --> B
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
A subscriber holds a stream open; every published event is run through that client's own selection set and pushed down the same connection.

A subscription looks like a query but its root field returns a **stream** (an async iterator) instead of a single value. Each event produced by the source stream is run through the selection set and delivered to the client as a normal `{ "data": ... }` payload.

```graphql
type Subscription {
  orderStatusChanged(orderId: ID!): Order!
  messageAdded(roomId: ID!): Message!
  stockLevel(productId: ID!): StockEvent!
}
```

Client operation:

```graphql
subscription WatchOrder($id: ID!) {
  orderStatusChanged(orderId: $id) {
    id
    status
    updatedAt
  }
}
```

```json
{ "id": "O-5001" }
```

Events received over time:

```json
{ "data": { "orderStatusChanged": { "id": "O-5001", "status": "PAID", "updatedAt": "2026-12-18T10:00:02Z" } } }
```

```json
{ "data": { "orderStatusChanged": { "id": "O-5001", "status": "SHIPPED", "updatedAt": "2026-12-18T14:21:40Z" } } }
```

Only one root field is allowed per subscription operation. Use subscriptions for genuinely push-driven needs (chat, live dashboards, order tracking). For infrequent updates, polling a query is simpler and often cheaper.

## Transports

HTTP request/response cannot push, so subscriptions need another transport.

| Transport | Protocol | Notes |
|-----------|----------|-------|
| WebSocket | `graphql-transport-ws` (the "graphql-ws" library) | De facto standard, bidirectional, works with Apollo, urql, Relay |
| WebSocket (legacy) | `subscriptions-transport-ws` | Deprecated and unmaintained; avoid |
| SSE | GraphQL over SSE (distinct connections or single connection mode) | One-way, plain HTTP, proxy friendly, auto reconnect |
| Multipart HTTP | `multipart/mixed` | Used for incremental delivery and some Apollo subscriptions |

## graphql-ws protocol

The `graphql-transport-ws` sub-protocol is a JSON message protocol over a WebSocket opened with the `Sec-WebSocket-Protocol: graphql-transport-ws` header.

| Message | Direction | Purpose |
|---------|-----------|---------|
| `connection_init` | client to server | Open the session, carry auth payload |
| `connection_ack` | server to client | Accept the session |
| `ping` / `pong` | both | Keep-alive, detect dead connections |
| `subscribe` | client to server | Start an operation with a client-chosen `id` |
| `next` | server to client | One result for an operation |
| `error` | server to client | Operation failed validation or start |
| `complete` | both | Operation ended (server finished, or client cancelled) |

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    C->>S: WebSocket upgrade (graphql-transport-ws)
    C->>S: connection_init with token
    S-->>C: connection_ack
    C->>S: subscribe id 1 with query
    S-->>C: next id 1 (event A)
    S-->>C: next id 1 (event B)
    S-->>C: ping
    C->>S: pong
    C->>S: complete id 1
    Note over C,S: socket may carry many operations by id
```

Raw frames, in order:

```json
{ "type": "connection_init", "payload": { "authorization": "Bearer eyJhbGciOi..." } }
```

```json
{ "type": "connection_ack" }
```

```json
{
  "id": "1",
  "type": "subscribe",
  "payload": {
    "operationName": "WatchOrder",
    "query": "subscription WatchOrder($id: ID!) { orderStatusChanged(orderId: $id) { id status } }",
    "variables": { "id": "O-5001" }
  }
}
```

```json
{ "id": "1", "type": "next", "payload": { "data": { "orderStatusChanged": { "id": "O-5001", "status": "PAID" } } } }
```

```json
{ "id": "1", "type": "complete" }
```

Details worth knowing for interviews:

- Authentication cannot rely on HTTP headers after the upgrade in browsers (the WebSocket API cannot set custom headers), so tokens go in `connection_init.payload` or a query string.
- The server closes with code `4401` for unauthorized, `4400` for malformed messages, `4408` if `connection_init` is not received in time.
- One socket multiplexes many operations; each has a unique `id`.
- Clients should reconnect with exponential backoff and re-subscribe; events missed during the gap are lost unless you implement catch-up.

## Strawberry subscription code

Strawberry subscriptions are async generators. FastAPI integration adds a WebSocket route to the same router.

```python
# app.py
import asyncio
from typing import AsyncGenerator
import strawberry
from fastapi import FastAPI
from strawberry.fastapi import GraphQLRouter
from strawberry.subscriptions import GRAPHQL_TRANSPORT_WS_PROTOCOL, GRAPHQL_WS_PROTOCOL

@strawberry.enum
class OrderStatus:
    PENDING = "pending"
    PAID = "paid"
    SHIPPED = "shipped"

@strawberry.type
class Order:
    id: strawberry.ID
    status: OrderStatus

@strawberry.type
class Query:
    @strawberry.field
    def ping(self) -> str:
        return "pong"

@strawberry.type
class Subscription:
    @strawberry.subscription
    async def countdown(self, start: int = 5) -> AsyncGenerator[int, None]:
        for i in range(start, 0, -1):
            yield i
            await asyncio.sleep(1)

schema = strawberry.Schema(query=Query, subscription=Subscription)

graphql_app = GraphQLRouter(
    schema,
    subscription_protocols=[GRAPHQL_TRANSPORT_WS_PROTOCOL, GRAPHQL_WS_PROTOCOL],
)
app = FastAPI()
app.include_router(graphql_app, prefix="/graphql")
```

Operation and the five events (one per second):

```graphql
subscription { countdown(start: 3) }
```

```json
{ "data": { "countdown": 3 } }
```

```json
{ "data": { "countdown": 2 } }
```

```json
{ "data": { "countdown": 1 } }
```

then a `complete` message because the generator ended.

### Cleanup on disconnect

**How it flows — subscription lifecycle and cleanup**

```mermaid
flowchart LR
  A["connection_init<br/>auth payload"]:::input --> B{"Token valid?"}:::logic
  B -->|no| C["Close 4401<br/>unauthorized"]:::warn
  B -->|yes| D["connection_ack"]:::step
  D --> E["subscribe<br/>id: 1, query"]:::step
  E --> F["Async generator<br/>yields events"]:::data
  F --> G["next messages<br/>to the client"]:::output
  G --> H["complete or socket closes<br/>client leaves"]:::input
  H --> I["finally block<br/>unsubscribe, free resources"]:::step
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The generator keeps yielding until the client completes or drops; the finally block releases the broker subscription so nothing leaks.

When the client disconnects, Strawberry cancels the generator, raising `asyncio.CancelledError` at the `yield`. Use `try/finally` to release resources.

```python
@strawberry.subscription
async def stock_level(self, info: strawberry.Info, product_id: strawberry.ID) -> AsyncGenerator[StockEvent, None]:
    broker = info.context["broker"]
    queue = await broker.subscribe(f"stock:{product_id}")
    try:
        while True:
            yield await queue.get()
    finally:
        await broker.unsubscribe(f"stock:{product_id}", queue)
```

### Authentication in connection_init

```python
from strawberry.fastapi import GraphQLRouter
from fastapi import WebSocket, Depends

async def get_context(ws: WebSocket = None):
    return {"user": None}

class AuthRouter(GraphQLRouter):
    pass

@strawberry.type
class Subscription:
    @strawberry.subscription
    async def my_orders(self, info: strawberry.Info) -> AsyncGenerator[Order, None]:
        payload = info.context["connection_params"]      # connection_init payload
        user = await verify_token(payload.get("authorization", ""))
        if user is None:
            raise PermissionError("Unauthorized")
        async for order in order_events(user_id=user.id):
            yield order
```

For Strawberry, `info.context["connection_params"]` exposes the `connection_init` payload. Verify authorization once per connection if possible and also re-check per event for sensitive data.

## Pub/sub backends

An in-process `asyncio.Queue` works only with one server process. Production needs a message broker so that a mutation handled by instance A reaches a subscriber connected to instance B.

```mermaid
flowchart LR
    M["Mutation on instance A"] -->|"publish"| R[("Redis pub/sub")]
    R -->|"deliver"| S1["Instance A subscribers"]
    R -->|"deliver"| S2["Instance B subscribers"]
    R -->|"deliver"| S3["Instance C subscribers"]
    S1 --> C1["Client 1"]
    S2 --> C2["Client 2"]
    S3 --> C3["Client 3"]
```

| Backend | Delivery | Persistence | Use when |
|---------|----------|-------------|----------|
| In-memory queues | at-most-once | none | Single process, dev, tests |
| Redis Pub/Sub | at-most-once, fan-out | none | Simple live updates, missed events acceptable |
| Redis Streams | at-least-once, consumer groups, replay by ID | yes | Need catch-up after reconnect |
| Kafka / NATS JetStream | at-least-once, replay | yes | High volume, event-sourced systems |
| Postgres LISTEN/NOTIFY | at-most-once | none | Small scale, no extra infrastructure |

### Redis pub/sub implementation

```python
# events.py
import json
import redis.asyncio as redis

pool = redis.from_url("redis://localhost:6379/0", decode_responses=True)

async def publish(channel: str, payload: dict) -> None:
    await pool.publish(channel, json.dumps(payload))

async def listen(channel: str):
    pubsub = pool.pubsub()
    await pubsub.subscribe(channel)
    try:
        async for message in pubsub.listen():
            if message["type"] == "message":
                yield json.loads(message["data"])
    finally:
        await pubsub.unsubscribe(channel)
        await pubsub.aclose()
```

```python
# schema.py
@strawberry.type
class Mutation:
    @strawberry.mutation
    async def ship_order(self, info: strawberry.Info, id: strawberry.ID) -> Order:
        order = await info.context["orders"].mark_shipped(int(id))      # commit first
        await publish(f"order:{id}", {"id": str(id), "status": "SHIPPED"})  # then publish
        return Order(id=id, status=OrderStatus.SHIPPED)

@strawberry.type
class Subscription:
    @strawberry.subscription
    async def order_status_changed(self, info: strawberry.Info, order_id: strawberry.ID) -> AsyncGenerator[Order, None]:
        await authorize_order(info, order_id)
        async for evt in listen(f"order:{order_id}"):
            yield Order(id=evt["id"], status=OrderStatus[evt["status"]])
```

Event flow:

```text
1. Client subscribes -> instance B subscribes to Redis channel order:5001
2. Admin calls shipOrder(5001) on instance A -> DB commit -> PUBLISH order:5001
3. Redis fans out to B -> B yields -> run selection set -> next frame to client
```

Design guidance:

- **Commit, then publish.** If you publish before commit, subscribers may query data that does not exist yet. For guaranteed delivery use the transactional outbox pattern.
- Send **IDs and minimal state** in the event; resolve nested fields per subscriber so field-level authorization still applies.
- Filter on the server (`orderId` argument), never broadcast everything to every client.
- Authorize at subscribe time and re-check if permissions can change during the stream.

## Server-Sent Events (SSE)

SSE streams `text/event-stream` over plain HTTP. It is one-way, which is all subscriptions need, and it works through HTTP/2 proxies without special WebSocket support. The GraphQL over SSE protocol has two modes: **distinct connections** (one HTTP request per subscription) and **single connection** (a reservation token and multiplexed operations).

Request:

```bash
curl -N http://localhost:8000/graphql \
  -H "Accept: text/event-stream" \
  -H "Content-Type: application/json" \
  -d '{"query":"subscription { countdown(start: 3) }"}'
```

Stream:

```text
event: next
data: {"data":{"countdown":3}}

event: next
data: {"data":{"countdown":2}}

event: next
data: {"data":{"countdown":1}}

event: complete
data: 

```

Browser client with the standard `fetch` streaming or `graphql-sse` package:

```javascript
import { createClient } from "graphql-sse";

const client = createClient({ url: "https://api.example.com/graphql" });

const dispose = client.subscribe(
  { query: "subscription { countdown(start: 3) }" },
  {
    next: (result) => console.log(result.data.countdown),
    error: (err) => console.error(err),
    complete: () => console.log("done"),
  }
);
// later: dispose();
```

| Aspect | WebSocket | SSE |
|--------|-----------|-----|
| Direction | Bidirectional | Server to client |
| Setup | Upgrade handshake, sticky routing helpful | Plain HTTP |
| Auth | `connection_init` payload | Normal `Authorization` header (with fetch-based clients) |
| Proxies/CDN | Often needs configuration | Friendly (disable buffering) |
| Connection limit | None practical | 6 per origin on HTTP/1.1 in distinct mode |
| Reconnect | Manual | Built into EventSource |

## Incremental delivery: @defer and @stream

Not every streamed result needs a subscription. **Incremental delivery** lets a normal query return its fast parts first and the slow parts later, over the same response.

### @defer

`@defer` on a fragment tells the server it may deliver that part after the initial payload.

```graphql
query ProductPage($id: ID!) {
  product(id: $id) {
    id
    title
    price { amount currency }
    ... @defer(label: "reviews") {
      reviews(first: 10) { rating body author { name } }
    }
    ... @defer(label: "recs") {
      recommendations(first: 4) { id title }
    }
  }
}
```

The server responds with `multipart/mixed` (or SSE). Chunk 1:

```json
{
  "data": { "product": { "id": "P-100", "title": "Mechanical Keyboard", "price": { "amount": "129.00", "currency": "USD" } } },
  "pending": [
    { "id": "0", "path": ["product"], "label": "reviews" },
    { "id": "1", "path": ["product"], "label": "recs" }
  ],
  "hasNext": true
}
```

Chunk 2 (reviews finished first):

```json
{
  "incremental": [
    {
      "id": "0",
      "data": { "reviews": [ { "rating": 5, "body": "Great switches", "author": { "name": "Ada" } } ] }
    }
  ],
  "completed": [{ "id": "0" }],
  "hasNext": true
}
```

Chunk 3:

```json
{
  "incremental": [
    { "id": "1", "data": { "recommendations": [ { "id": "P-200", "title": "USB-C Dock" } ] } }
  ],
  "completed": [{ "id": "1" }],
  "hasNext": false
}
```

(The exact envelope shape, `pending`/`incremental`/`completed`, follows the latest incremental-delivery proposal; older implementations used `path` and `label` inside each incremental entry. Check your server and client versions.)

### @stream

`@stream` applies to list fields: the first `initialCount` items arrive immediately, the rest follow as they are produced.

```graphql
query FeedPage {
  feed(first: 20) @stream(initialCount: 3, label: "feed") {
    id
    headline
  }
}
```

```json
{
  "data": { "feed": [ { "id": "1", "headline": "A" }, { "id": "2", "headline": "B" }, { "id": "3", "headline": "C" } ] },
  "pending": [{ "id": "0", "path": ["feed"], "label": "feed" }],
  "hasNext": true
}
```

```json
{
  "incremental": [ { "id": "0", "items": [ { "id": "4", "headline": "D" }, { "id": "5", "headline": "E" } ] } ],
  "hasNext": true
}
```

| Directive | Applies to | Effect |
|-----------|------------|--------|
| `@defer(if, label)` | fragment spread / inline fragment | Delay a sub-tree |
| `@stream(initialCount, if, label)` | list field | Send list in batches |

Practical notes:

- A resolver for a list marked `@stream` should return an **async generator** (Python) or async iterable so the server can truly yield items; otherwise the whole list is computed first.
- Deferred fields must be nullable-safe: an error in a deferred fragment affects only that fragment.
- Use `@defer` for secondary content (reviews, recommendations), `@stream` for long ordered lists.
- Support varies: graphql-js 17 and Apollo Router implement it; check your server library before promising it. When unsupported, the server must ignore the directives or reject them.

## Choosing the mechanism

| Need | Use |
|------|-----|
| Live updates, chat, notifications | Subscription (WebSocket or SSE) |
| Slow parts of a page screen | `@defer` |
| Very long list rendered progressively | `@stream` |
| Rare changes, simple clients | Poll a query every N seconds |
| Must not lose events | Subscription plus durable log (Redis Streams, Kafka) and a catch-up query |

Catch-up pattern: expose `ordersSince(cursor)` as a query; the client calls it after reconnect, then resumes the subscription.

## Scaling and operational concerns

- WebSockets are stateful: each connection holds memory and a file descriptor. Plan for tens of thousands of connections per node; tune `ulimit -n`.
- Use load balancers with idle timeouts above your ping interval, for example ping every 25 seconds against a 60 second timeout.
- Apply per-connection limits on active subscriptions and operation complexity.
- Graceful shutdown: send `complete` or close code `1001` so clients reconnect to a healthy node.
- Monitor connection count, subscribe latency, and event-to-delivery lag.

## Key points

- A subscription root field is an async stream; each event is executed through the selection set.
- `graphql-transport-ws` is the standard WebSocket protocol; messages are `connection_init`, `subscribe`, `next`, `error`, `complete`, `ping`, `pong`.
- Browsers cannot set WebSocket headers, so credentials travel in `connection_init`.
- Strawberry subscriptions are `async def` generators; use `try/finally` for cleanup.
- Multi-instance deployments need a shared broker such as Redis; pub/sub is at-most-once, Streams or Kafka give replay.
- Commit data before publishing the event; send minimal payloads and re-resolve per subscriber.
- SSE is a simpler, proxy-friendly alternative for one-way streaming.
- `@defer` and `@stream` deliver parts of a normal query incrementally via `multipart/mixed` or SSE.
- Provide a catch-up query so clients can recover events missed during disconnects.

## Quiz
Q: Why does `graphql-transport-ws` send credentials in `connection_init`?
- [ ] HTTP headers are forbidden by the spec
- [x] The browser WebSocket API cannot set custom headers
- [ ] It is faster
- [ ] Tokens must be encrypted separately
Why: Browser WebSockets cannot add Authorization headers, so the payload carries the token.

Q: What is a problem with in-memory pub/sub in production?
- [ ] It is too slow
- [x] Events published on one server instance never reach subscribers connected to another
- [ ] It cannot yield values
- [ ] It requires Redis
Why: A shared broker is needed to fan out events across instances.

Q: In what order should a mutation persist and publish an event?
- [ ] Publish, then commit
- [ ] Publish only
- [x] Commit, then publish (or use an outbox)
- [ ] Order does not matter
Why: Publishing before commit lets subscribers see state that does not yet exist or may roll back.

Q: Which feature fits "show the product immediately, load reviews when ready" in one query?
- [ ] Subscription
- [x] `@defer` on the reviews fragment
- [ ] Mutation batching
- [ ] Persisted queries
Why: `@defer` delivers the slow fragment as a later incremental payload.

Q: What does `@stream(initialCount: 3)` do?
- [ ] Limits the list to 3 items
- [x] Sends the first 3 items in the initial payload and the rest incrementally
- [ ] Opens a WebSocket
- [ ] Caches 3 items
Why: Remaining list items follow in later incremental chunks.

Q: What should a Strawberry subscription do when the client disconnects?
- [ ] Nothing, Python garbage collects everything
- [x] Release resources in a `finally` block, because the generator is cancelled
- [ ] Send a mutation
- [ ] Restart the generator
Why: Cancellation raises inside the generator, so cleanup belongs in `try/finally`.
