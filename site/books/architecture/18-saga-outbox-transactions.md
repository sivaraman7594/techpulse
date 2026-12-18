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
    O->>O: "Create order (Pending)"
    O->>I: "ReserveStock"
    I-->>O: "StockReserved"
    O->>P: "ChargePayment"
    P-->>O: "PaymentFailed"
    O->>I: "ReleaseStock (compensation)"
    I-->>O: "StockReleased"
    O->>O: "Mark order Cancelled"
```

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
    B->>C: "Message (id 9)"
    C->>D: "Begin transaction"
    C->>D: "Insert Inbox(id 9) - unique"
    C->>D: "Apply business change"
    C->>D: "Commit"
    C-->>B: "Ack"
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
