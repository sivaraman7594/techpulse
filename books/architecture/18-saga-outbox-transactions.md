<!-- part: Distributed Systems Patterns -->
# Saga, Outbox, Inbox and Distributed Transactions
> When data is spread across services, consistency is achieved through compensating workflows and reliable messaging rather than a single ACID transaction.

## The distributed transaction problem
In a monolith with one database, placing an order, reserving stock and recording a payment can happen in one ACID transaction. If anything fails, everything rolls back. In microservices, each service owns its database, so no single transaction spans them.

**Two-phase commit (2PC)** can coordinate atomic commits across resources: a coordinator asks all participants to *prepare*, and if all vote yes, tells them to *commit*. It is rarely used between microservices because it requires locks held across the network, blocks if the coordinator fails, reduces availability and is unsupported by most cloud databases and message brokers. The CAP trade-off pushes distributed systems toward availability with eventual consistency, and sagas supply a structured way to get there.

```mermaid
flowchart TD
    A["Need atomic update across services"] --> B{"Single database possible?"}
    B -- "Yes" --> C["Use local ACID transaction"]
    B -- "No" --> D{"Can tolerate eventual consistency?"}
    D -- "Yes" --> E["Saga with outbox and inbox"]
    D -- "No" --> F["Reconsider boundaries or use 2PC within a resource manager"]
```

If you constantly need a saga across two services for one tiny operation, the service boundary may be wrong; merging them is a legitimate answer.

## Saga
**Intent:** manage a long-running business transaction as a sequence of local transactions, each followed by an event or message; if a step fails, run **compensating transactions** to undo earlier steps semantically.

Sagas were introduced by Garcia-Molina and Salem (1987) for long-lived database transactions. They give up isolation: intermediate states are visible to others, so design for that.

**Example: order placement.**
1. Orders: create order as Pending.
2. Inventory: reserve items.
3. Payments: charge customer.
4. Orders: mark Confirmed.

If payment fails, compensate: release the reservation, mark the order Cancelled.

```mermaid
sequenceDiagram
    participant O as Orders
    participant I as Inventory
    participant P as Payments
    O->>O: Create order (Pending)
    O->>I: ReserveStock
    I-->>O: StockReserved
    O->>P: ChargePayment
    P-->>O: PaymentFailed
    O->>I: ReleaseStock (compensation)
    I-->>O: StockReleased
    O->>O: Mark order Cancelled
```

**How it flows — orchestrated saga with compensation**

```mermaid
flowchart LR
  S0["Order submitted<br/>state Pending"]:::input --> S1["Reserve stock<br/>Inventory local tx"]:::step
  S1 -->|StockReserved| S2["Charge payment<br/>Payments local tx"]:::step
  S1 -->|StockFailed| X["Cancel order<br/>nothing to undo"]:::warn
  S2 -->|PaymentCompleted| S3["Confirm order<br/>state Confirmed"]:::output
  S2 -->|PaymentFailed or timeout| C1["Compensate: release stock<br/>idempotent, retried"]:::warn
  C1 --> C2["Mark order Cancelled<br/>notify customer"]:::warn
  ORC["Orchestrator<br/>persists saga state, deadlines"]:::logic -.-> S1
  ORC -.-> S2
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each step is a local transaction. A failure after stock was reserved triggers a compensating business action, while the orchestrator keeps the saga state and deadline so a silent step still ends in compensation.

**Compensation is not rollback.** You cannot un-send an email or un-ship a parcel; compensation is a new business action (a refund, a cancellation notice). Some steps are **pivot** or non-compensatable, so order them last, after steps that can be undone. Compensations must be idempotent and retryable.

### Choreography versus orchestration
**Choreography:** each service reacts to events and emits its own; no central controller.
- Pros: loose coupling, no single point of failure, simple for two or three steps.
- Cons: the workflow is implicit and scattered across services; cyclic dependencies and hard-to-follow flows as it grows.

**Orchestration:** a saga orchestrator (a process manager or state machine) sends commands and handles replies, tracking state.
- Pros: the flow is explicit in one place, easier to monitor, test and change; simpler error handling and timeouts.
- Cons: the orchestrator is another component to build and own; risk of becoming a "god service" that embeds domain logic of others.

Rule of thumb: choreography for simple, few-step flows; orchestration for complex, branching or long-running ones.

```csharp
// MassTransit-style state machine (sketch)
public class OrderSaga : MassTransitStateMachine<OrderState>
{
    public State AwaitingStock { get; private set; } = null!;
    public State AwaitingPayment { get; private set; } = null!;

    public OrderSaga()
    {
        InstanceState(x => x.CurrentState);
        Initially(When(OrderSubmitted).Send(ctx => new ReserveStock(ctx.Message.OrderId))
            .TransitionTo(AwaitingStock));
        During(AwaitingStock,
            When(StockReserved).Send(ctx => new ChargePayment(ctx.Message.OrderId))
                .TransitionTo(AwaitingPayment),
            When(StockFailed).Finalize());
        During(AwaitingPayment,
            When(PaymentFailed).Send(ctx => new ReleaseStock(ctx.Message.OrderId)).Finalize(),
            When(PaymentCompleted).Finalize());
    }
}
```

Durable workflow engines (Azure Durable Functions, Temporal, AWS Step Functions, Dapr workflows, NServiceBus and MassTransit sagas) persist saga state, handle timers and retries, and survive restarts. Prefer one over a homegrown implementation. Always add **timeouts** so a saga that never receives a reply eventually compensates.

## The dual-write problem and the transactional outbox
A service often needs to update its database and publish a message. Doing both separately risks inconsistency:

- Save to the database, then publish: if the process crashes in between, the event is lost.
- Publish, then save: if the save fails, a false event has been announced.

The database and broker cannot share a transaction, so one write must be derived from the other.

**Transactional outbox:** within the *same local transaction* as the business change, insert the message into an `Outbox` table. A separate relay (a background publisher, or change data capture such as Debezium reading the transaction log) reads unsent rows and publishes them to the broker, then marks them sent. Delivery is at-least-once, so consumers must be idempotent.

**How it flows — transactional outbox from commit to consumer**

```mermaid
flowchart LR
  CMD["Command<br/>PlaceOrder"]:::input --> TX["One local transaction<br/>BEGIN ... COMMIT"]:::step
  TX --> BT[("Orders table<br/>new order row")]:::data
  TX --> OB[("Outbox table<br/>OrderPlaced, sent_at null")]:::data
  OB --> RL["Relay or CDC<br/>SELECT unsent, SKIP LOCKED"]:::logic
  RL --> PUB["Publish to broker<br/>stable MessageId"]:::step
  PUB --> MK["Mark sent_at = now()"]:::step
  PUB -->|crash before mark| DUP["Row published again<br/>same MessageId"]:::warn
  DUP --> IN["Consumer inbox<br/>unique id ignores duplicate"]:::output
  MK --> IN
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The business row and the outbox row commit together, so the event cannot be lost. If the relay crashes after publishing, the event is sent twice, and the consumer's inbox absorbs the duplicate.

```mermaid
flowchart LR
    S["Service"] --> T["Local transaction"]
    T --> D[("Business tables")]
    T --> O[("Outbox table")]
    O --> R["Relay or CDC"]
    R --> B["Message broker"]
```

```python
def place_order(db, cmd):
    with db.transaction():
        order = Order.create(cmd)
        db.orders.add(order)
        db.outbox.add({
            "id": str(uuid4()),
            "type": "OrderPlaced",
            "payload": order.to_event(),
            "sent": False,
        })
# separate worker: SELECT unsent FROM outbox ... publish ... mark sent
```

Operational notes: poll with an index on unsent rows, publish in order per aggregate if ordering matters, delete or archive old rows, and monitor the outbox backlog. Frameworks such as MassTransit, NServiceBus, Wolverine and CAP include outbox implementations.

## The inbox pattern
The mirror image on the receiving side. When a message arrives, the consumer inserts its ID into an `Inbox` table (unique constraint) inside the same transaction as its business changes. A duplicate delivery violates the constraint and is ignored. This provides the effectively-once processing described in Chapter 16. Some implementations also store the message first and process it asynchronously from the inbox, which decouples acknowledgement from processing.

```mermaid
sequenceDiagram
    participant B as Broker
    participant C as Consumer
    participant D as Database
    B->>C: Message (id 9)
    C->>D: Begin transaction
    C->>D: Insert Inbox(id 9) - unique
    C->>D: Apply business change
    C->>D: Commit
    C-->>B: Ack
```

Outbox on the sender plus inbox on the receiver gives reliable, effectively-once messaging between services without distributed transactions.

## Other tools
- **Try-Confirm/Cancel (TCC):** reserve resources first (try), then confirm or cancel; explicit about reservations such as a held hotel room with an expiry.
- **Idempotent retries with deterministic IDs:** let clients safely repeat requests.
- **Semantic locks and countermeasures:** mark records as "pending" so other transactions know they are in flux, handling the lack of isolation. Others include commutative updates and re-reading values before decisions.
- **Reconciliation jobs:** periodic checks that compare systems and repair drift; a safety net, not a replacement.

## Trade-offs
Sagas add design effort: every step needs a compensation, timeouts, idempotency and observability. Business must accept intermediate states ("order pending") and occasional visible compensations. Testing needs failure injection at each step. The payoff is that services stay independent and available.

**Real-world example.** A travel booking platform books a flight, hotel and car. An orchestrator saga (Durable Functions) reserves each in turn. If the car rental fails, it cancels the hotel and flight bookings, issues refunds, and notifies the customer. Each service uses an outbox to publish results and an inbox to ignore duplicates, and the saga times out holds after 15 minutes.

## Going deeper

### Outbox table and a safe relay worker
The chapter's sketch ends at "a separate worker". The relay is where most bugs live: multiple relay instances, ordering and crashes between publish and mark-sent.

```sql
CREATE TABLE outbox (
    id            uuid PRIMARY KEY,
    aggregate_id  uuid        NOT NULL,
    type          text        NOT NULL,
    payload       jsonb       NOT NULL,
    headers       jsonb       NOT NULL DEFAULT '{}',   -- traceparent, correlation id
    created_at    timestamptz NOT NULL DEFAULT now(),
    sent_at       timestamptz
);
CREATE INDEX ix_outbox_unsent ON outbox (created_at) WHERE sent_at IS NULL;
```

```python
import asyncio, json
from azure.servicebus.aio import ServiceBusClient
from azure.servicebus import ServiceBusMessage

async def relay(pool, sb: ServiceBusClient, topic="order-events", batch=100):
    async with sb.get_topic_sender(topic) as sender:
        while True:
            async with pool.acquire() as conn, conn.transaction():
                rows = await conn.fetch(
                    """SELECT id, aggregate_id, type, payload, headers FROM outbox
                       WHERE sent_at IS NULL ORDER BY created_at
                       LIMIT $1 FOR UPDATE SKIP LOCKED""", batch)
                if rows:
                    msgs = [ServiceBusMessage(
                        r["payload"], message_id=str(r["id"]),          # stable id: dedup key
                        subject=r["type"], session_id=str(r["aggregate_id"]),
                        application_properties=json.loads(r["headers"])) for r in rows]
                    await sender.send_messages(msgs)
                    await conn.execute(
                        "UPDATE outbox SET sent_at = now() WHERE id = ANY($1)",
                        [r["id"] for r in rows])
            if not rows:
                await asyncio.sleep(0.2)
```

`FOR UPDATE SKIP LOCKED` lets several relay instances run without picking the same rows, and because the row lock is held until the mark-sent commits, a crashed relay releases its rows for another. If the process dies after `send_messages` but before commit, the rows are published again; the stable `message_id` plus broker duplicate detection and consumer inbox make that harmless. Per-aggregate ordering is preserved by `ORDER BY created_at` plus sessions, but strict ordering across relays is not guaranteed unless you shard by aggregate id.

In C#, the same loop is a hosted service. With EF Core the outbox write joins the business transaction automatically:

```csharp
public async Task Handle(PlaceOrder cmd, CancellationToken ct)
{
    var order = Order.Create(cmd);
    db.Orders.Add(order);
    foreach (var e in order.DomainEvents)
        db.Outbox.Add(new OutboxMessage(Guid.NewGuid(), order.Id, e.GetType().Name,
                                        JsonSerializer.Serialize(e, e.GetType()), Activity.Current?.Id));
    await db.SaveChangesAsync(ct);               // one commit: order + outbox rows
}

public class OutboxRelay(IServiceScopeFactory sf, ServiceBusSender sender) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            using var scope = sf.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDb>();
            var batch = await db.Outbox.FromSqlRaw(
                "SELECT TOP (100) * FROM Outbox WITH (UPDLOCK, READPAST) " +
                "WHERE SentAt IS NULL ORDER BY CreatedAt").ToListAsync(ct);
            foreach (var m in batch)
            {
                await sender.SendMessageAsync(new ServiceBusMessage(m.Payload)
                    { MessageId = m.Id.ToString(), Subject = m.Type, SessionId = m.AggregateId.ToString() }, ct);
                m.SentAt = DateTime.UtcNow;
            }
            await db.SaveChangesAsync(ct);
            if (batch.Count == 0) await Task.Delay(200, ct);
        }
    }
}
```

`UPDLOCK, READPAST` is SQL Server's counterpart to `SKIP LOCKED`. For lower latency than polling, use Debezium (or Cosmos DB change feed) to stream the table; polling every 200 ms adds that much worst-case delay and is usually fine.

### A persisted saga orchestrator
Whether you use MassTransit or write your own, the essential state is small: a saga row with a step, a deadline and a version.

```sql
CREATE TABLE order_saga (
    order_id   uuid PRIMARY KEY,
    state      text        NOT NULL,       -- AwaitingStock, AwaitingPayment, Compensating, Done, Failed
    data       jsonb       NOT NULL,
    deadline   timestamptz NOT NULL,
    version    int         NOT NULL DEFAULT 0
);
```

```python
async def on_event(conn, evt):
    async with conn.transaction():
        s = await conn.fetchrow(
            "SELECT * FROM order_saga WHERE order_id=$1 FOR UPDATE", evt.order_id)
        if (s["state"], evt.type) == ("AwaitingStock", "StockReserved"):
            await send(conn, "ChargePayment", evt.order_id)          # via outbox
            await set_state(conn, s, "AwaitingPayment", minutes=5)
        elif (s["state"], evt.type) == ("AwaitingPayment", "PaymentFailed"):
            await send(conn, "ReleaseStock", evt.order_id)
            await set_state(conn, s, "Compensating", minutes=5)
        elif (s["state"], evt.type) == ("Compensating", "StockReleased"):
            await set_state(conn, s, "Failed", minutes=0)
        # any other (state, event) pair is a stale or duplicate event: ignore
```

**How it flows — saga state machine event handling**

```mermaid
flowchart TD
  EV["Incoming event<br/>StockReserved, PaymentFailed, Timeout"]:::input --> LK["Load saga row<br/>FOR UPDATE, serialises per order"]:::data
  LK --> M{"State and event<br/>pair expected?"}:::logic
  M -->|no| IGN["Stale or duplicate<br/>ignore, log"]:::warn
  M -->|yes| ACT["Send next command<br/>via outbox, same transaction"]:::step
  ACT --> ST["Update state and deadline<br/>AwaitingPayment, +5 min"]:::data
  ST --> SW["Timeout sweeper<br/>deadline < now()"]:::logic
  SW -->|overdue| EV
  ST --> DONE["Done or Failed<br/>terminal state"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Every event is matched against the saga's current state under a row lock. Valid pairs trigger the next command and a new deadline, and the sweeper turns missed deadlines into Timeout events.

Sending commands through the outbox in the same transaction as the state change keeps the saga itself crash-safe. A timeout sweeper (`WHERE deadline < now() AND state NOT IN ('Done','Failed')`) injects a `Timeout` event.

### The same flow with Durable Functions
Durable Functions persists the orchestration history in Storage or Netherite/MSSQL and replays it, so the code reads like a normal function but must be deterministic.

```csharp
[Function("OrderSaga")]
public static async Task<string> Run([OrchestrationTrigger] TaskOrchestrationContext ctx)
{
    var order = ctx.GetInput<OrderInput>()!;
    var retry = new TaskOptions(new RetryPolicy(maxNumberOfAttempts: 3,
                                firstRetryInterval: TimeSpan.FromSeconds(5), backoffCoefficient: 2));
    await ctx.CallActivityAsync("ReserveStock", order, retry);
    try
    {
        var pay = ctx.CallActivityAsync<bool>("ChargePayment", order, retry);
        var timeout = ctx.CreateTimer(ctx.CurrentUtcDateTime.AddMinutes(15), CancellationToken.None);
        if (await Task.WhenAny(pay, timeout) == timeout || !pay.Result)
            throw new Exception("payment failed or timed out");
        await ctx.CallActivityAsync("ConfirmOrder", order);
        return "Confirmed";
    }
    catch
    {
        await ctx.CallActivityAsync("ReleaseStock", order, retry);    // compensation
        await ctx.CallActivityAsync("CancelOrder", order);
        return "Cancelled";
    }
}
```

Rules for orchestrators: no `DateTime.Now`, no random numbers, no direct I/O (use `ctx.CurrentUtcDateTime` and activities), because the code is replayed from history after every await.

### Failure scenarios, step by step
1. **Crash after outbox commit, before publish.** The row is still unsent; the relay publishes on restart. Nothing lost.
2. **Crash after publish, before mark-sent.** The row is published twice. Same `MessageId`: broker drops it inside the window, otherwise the consumer inbox does.
3. **Compensation itself fails.** Retry with backoff; compensation is idempotent. After the cap, mark the saga `NeedsAttention`, raise an alert and surface it in an operator dashboard. Never silently drop it.
4. **Late reply after timeout.** The saga already compensated; a late `PaymentCompleted` arrives in state `Failed`. The correct reaction is a refund compensation, not ignoring it, which is why every (state, event) pair needs a deliberate rule.
5. **Concurrent saga instances.** The `FOR UPDATE` row lock or the version column serialises events per saga instance.

### Choosing a coordination approach
| Option | Consistency | Complexity | Best for |
|---|---|---|---|
| Local ACID after merging services | Strong | Low | Operations always done together |
| Choreographed saga | Eventual | Low at 2 to 3 steps, high later | Simple, few participants |
| Orchestrated saga (state machine) | Eventual | Medium | Branching flows, timeouts, visibility |
| Durable Functions / Temporal | Eventual | Medium, engine handles state | Long-running, human steps, timers |
| TCC (try-confirm-cancel) | Eventual with reservations | High | Scarce resources with holds |
| 2PC / MSDTC | Strong | Medium, but fragile | Same-vendor resources in one trust zone |

### Numbers and rules of thumb
- Outbox polling at 100 to 500 ms with batches of 100 handles thousands of events per second per relay; scale out with `SKIP LOCKED` before reaching for CDC.
- Keep sent outbox rows 1 to 7 days for diagnostics, then delete in batches (partition by day to drop cheaply).
- Saga timeouts: pick them from business meaning (a payment hold lasts 15 minutes), not from technical latency.
- More than about 7 steps in one saga is a sign to split the process or revisit service boundaries.

### Senior-interview angles
- "Why not just publish inside the transaction?" Broker and DB cannot commit atomically; if the broker succeeds and the commit fails you announced something false.
- "Outbox versus CDC?" Same pattern; CDC avoids polling latency and application code but adds Debezium and Kafka Connect to operate, and exposes table shape as the contract.
- "How do you get isolation in a saga?" You do not; use semantic locks (`Pending` state), commutative updates, and re-read before deciding.
- "What is a pivot transaction?" The step after which the saga must complete rather than compensate; put it last among risky steps.

## Key points
- Cross-service ACID transactions are generally impractical; use sagas for consistency.
- A saga is a sequence of local transactions with compensating actions for failures.
- Compensation is a business action, not a rollback; order non-compensatable steps last.
- Choreography is decoupled but implicit; orchestration is explicit but centralised.
- The dual-write problem is solved by a transactional outbox, publishing from a table written in the same transaction.
- The inbox pattern deduplicates incoming messages inside the consumer's transaction.
- Use mature workflow engines or messaging frameworks, with timeouts and idempotent steps.
- If services always need joint atomicity, reconsider boundaries.

## Quiz
Q: Why is two-phase commit rarely used between microservices?
- [ ] It is not supported by any database
- [x] It holds locks across the network, hurts availability and is unsupported by many brokers and cloud services
- [ ] It cannot commit more than one row

Why: Blocking coordination across services conflicts with independence and availability.

Q: What does a compensating transaction do?
- [ ] Restores the database from backup
- [x] Performs a new business action that semantically undoes an earlier step
- [ ] Retries the failed step forever

Why: Sagas undo completed steps by applying compensating actions, not by technical rollback.

Q: What problem does the transactional outbox solve?
- [ ] Slow queries
- [x] The dual-write problem of updating a database and publishing a message atomically
- [ ] Broker authentication

Why: Writing the message to an outbox table in the same transaction ensures it is never lost or falsely sent.

Q: What does the inbox pattern provide?
- [x] Deduplication of incoming messages within the consumer's transaction
- [ ] Faster broker throughput
- [ ] A global ordering of all messages

Why: A unique message ID constraint makes redelivered messages harmless.

Q: Why does an outbox relay select rows with FOR UPDATE SKIP LOCKED (or UPDLOCK, READPAST)?
- [ ] To make the query run faster than an index scan
- [x] So several relay instances can run in parallel without publishing the same rows, and a crashed relay releases its rows
- [ ] To guarantee exactly-once delivery to the broker

Why: Row locks partition the work among relays; duplicates are still possible, so a stable message id and idempotent consumers remain necessary.

Q: A PaymentCompleted event arrives after the saga timed out and already compensated. What is the right behaviour?
- [ ] Ignore it silently
- [x] Treat it as a deliberate case and issue a compensating action such as a refund
- [ ] Restart the whole saga from the first step

Why: The money moved, so the late event must trigger a business compensation rather than being dropped.
