<!-- part: Architecture Styles -->
# Event-Driven and Serverless Architecture
> Event-driven systems communicate by publishing facts that others react to, and serverless platforms run that reaction logic without you managing servers.

## Event-driven architecture (EDA)
In an event-driven architecture, components communicate by producing and consuming **events**: immutable records that something happened ("OrderPlaced", "PaymentFailed"). Producers do not know who consumes the events, and consumers do not know who produced them. A broker or event log sits between them.

**Problem it solves:** in request/response systems, adding a new reaction to "order placed" (send email, update loyalty points, notify the warehouse) means changing the order service to call each new system. Services become tightly coupled in time and in knowledge of one another.

```mermaid
flowchart LR
    O["Order service"] -- "OrderPlaced" --> B["Event broker"]
    B --> E["Email service"]
    B --> L["Loyalty service"]
    B --> W["Warehouse service"]
    B --> A["Analytics"]
```

Adding Analytics later means adding a subscriber. The order service is unchanged, which is the Open/Closed Principle at system scale.

## Event types
Be precise about what a message is:

- **Event notification:** a thin message saying something happened, with an identifier. Consumers call back for details. Low coupling in data, but extra calls.
- **Event-carried state transfer:** the event contains enough data for consumers to act without calling back, and to maintain local copies. Increases autonomy and reduces runtime coupling, at the cost of larger payloads and duplicated data.
- **Domain event:** a business-meaningful fact within a bounded context (Chapter 15).
- **Integration event:** a stable, versioned event published across contexts or services.
- **Command:** not an event; it is a request to do something ("ChargeCard"), directed at one handler and possibly rejected. Mixing commands and events muddles ownership. Name events in the past tense, commands in the imperative.

**How it flows — notification versus state transfer**

```mermaid
flowchart LR
  P["Producer<br/>order saved"]:::input --> E["Event<br/>OrderPlaced"]:::step
  E --> K{"Payload kind?"}:::logic
  K -->|notification| N["Thin event<br/>only orderId"]:::data
  K -->|state transfer| S["Fat event<br/>orderId, items, total"]:::data
  N --> CB["Consumer calls back<br/>GET /orders/id"]:::warn
  CB --> R["Consumer acts<br/>needs producer up"]:::output
  S --> L["Consumer acts<br/>from local copy"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A thin notification forces the consumer to call the producer back, so it depends on the producer being up. A state-carrying event lets the consumer act alone, at the cost of a bigger payload and duplicated data.

## Topologies
**Broker topology:** events flow through a broker; there is no central coordinator, and each service decides what to do. Highly decoupled and scalable, but the end-to-end flow is implicit and hard to see or debug. This is **choreography**.

**Mediator (orchestrator) topology:** a central component receives an initial event and directs steps in order. The flow is explicit and error handling is easier, but the orchestrator is a coupling point. This is **orchestration**; Chapter 18 compares the two for sagas.

```mermaid
sequenceDiagram
    participant O as Order
    participant B as Broker
    participant P as Payment
    participant S as Shipping
    O->>B: OrderPlaced
    B->>P: OrderPlaced
    P->>B: PaymentCompleted
    B->>S: PaymentCompleted
    S->>B: OrderShipped
```

## Benefits and challenges
**Benefits:** loose coupling; independent scaling and deployment; resilience (a slow consumer does not block the producer, and messages wait while it is down); extensibility; natural audit trail; good fit for streaming and real-time reaction.

**Challenges:**
- **Eventual consistency:** state is updated asynchronously, so users may see stale data and UIs must cope.
- **Ordering and duplicates:** brokers typically deliver at least once, so consumers must be idempotent (Chapter 16). Ordering is usually guaranteed only within a partition or session.
- **Observability:** a flow spans many services; correlation IDs and distributed tracing are essential (Chapter 24).
- **Schema evolution:** events are public contracts; use versioning and a schema registry.
- **Debugging and testing:** implicit flows are harder to follow; contract testing is valuable.
- **Poison messages and dead-letter queues** need operational handling.
- **Event storms:** cascades of events triggering more events can cause loops.

```csharp
public record OrderPlaced(Guid OrderId, Guid CustomerId, decimal Total, DateTime OccurredAt);

public class LoyaltyHandler : IEventHandler<OrderPlaced>
{
    public async Task Handle(OrderPlaced e)
    {
        if (await _processed.ExistsAsync(e.OrderId)) return;   // idempotent
        await _points.AddAsync(e.CustomerId, (int)(e.Total / 10));
        await _processed.MarkAsync(e.OrderId);
    }
}
```

Technology examples: Kafka and Azure Event Hubs (partitioned logs for high-throughput streaming), Azure Service Bus, RabbitMQ and AWS SQS/SNS (queues and topics), Azure Event Grid and AWS EventBridge (routing discrete events), and CloudEvents as a common envelope format.

## Serverless architecture
Serverless means building and running applications without managing servers. The provider handles provisioning, scaling (including to zero) and patching, and you pay per execution or per resource consumed rather than for idle capacity. It has two main forms:

- **Function as a Service (FaaS):** small functions triggered by events: Azure Functions, AWS Lambda, Google Cloud Functions.
- **Backend as a Service and managed services:** databases, queues, identity and storage consumed as services (Cosmos DB, Service Bus, Blob Storage, managed auth).

```mermaid
flowchart LR
    U["Client"] --> G["API Management"]
    G --> F1["Function: create order"]
    F1 --> Q["Service Bus queue"]
    Q --> F2["Function: process order"]
    F2 --> DB[("Cosmos DB")]
    BL["Blob upload"] --> F3["Function: resize image"]
```

```python
import azure.functions as func

app = func.FunctionApp()

@app.service_bus_queue_trigger(arg_name="msg", queue_name="orders",
                               connection="ServiceBusConnection")
def process_order(msg: func.ServiceBusMessage):
    order = json.loads(msg.get_body())
    save_order(order)
```

**Triggers and bindings:** functions run in response to HTTP requests, timers, queue messages, blob changes, database change feeds and event streams. Declarative bindings reduce boilerplate for reading and writing to other services.

**How it flows — serverless scale-out and cold start**

```mermaid
flowchart LR
  T["Trigger<br/>queue message or HTTP"]:::input --> H{"Warm instance<br/>available?"}:::logic
  H -->|yes| X["Run function<br/>milliseconds"]:::step
  H -->|no| CS["Cold start<br/>allocate host, load runtime"]:::warn
  CS --> X
  X --> B["Output binding<br/>write to Cosmos DB"]:::data
  X --> M["Scale controller<br/>queue length rises, add instances"]:::logic
  M --> LIM["Concurrency limit<br/>protects the database"]:::step
  B --> D["Result stored<br/>pay per execution"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each trigger is routed to a warm instance if one exists, otherwise a cold start adds latency. The scale controller watches load and adds instances, and concurrency limits keep that scale from overwhelming downstream stores.

**Benefits:** no server management; automatic elastic scaling; pay-per-use economics for spiky or low-traffic workloads; fast time to market; a natural match for event-driven processing.

**Challenges:**
- **Cold starts:** first invocation after idle incurs startup latency. Mitigate with pre-warmed or always-ready instances (premium and flex plans), smaller packages, ahead-of-time compilation and lighter runtimes.
- **Execution limits:** time limits (for consumption-plan functions, minutes), memory caps and limited local state. Long workflows need durable orchestration such as Durable Functions or Step Functions.
- **Statelessness:** instances are ephemeral; state belongs in external stores.
- **Vendor coupling:** triggers, bindings and platform services tie you to a provider. Keep business logic in plain libraries and make the function a thin adapter (hexagonal architecture applies).
- **Cost at scale:** steady, high-volume workloads can be cheaper on containers or VMs. Runaway scale (a retry loop, an infinite trigger) can produce large bills; set concurrency limits and budgets.
- **Observability and local development:** many small units are harder to trace and test; use emulators and distributed tracing.
- **Concurrency and downstream limits:** a function that scales to hundreds of instances can overwhelm a database; apply throttling and queue-based load levelling.

## Serverless containers and the middle ground
Container-based serverless (Azure Container Apps, AWS Fargate, Google Cloud Run) scales containers, including to zero and with event-driven scalers like KEDA, without cluster management. It removes the execution-model limits of FaaS and suits existing apps, at the cost of a bit more packaging work. For many teams this is a practical middle path between functions and Kubernetes.

## When to use or avoid
**Use event-driven architecture** when multiple independent reactions to a fact are needed, when you require temporal decoupling and load levelling, when integrating many systems, or when streaming and real-time analytics matter. **Avoid it** where users need immediate strong consistency, where a simple request/response is clearer, or when the team lacks the operational maturity for brokers and tracing.

**Use serverless** for spiky, event-triggered, glue and background workloads, prototypes, and APIs with unpredictable traffic. **Avoid it** for constant heavy compute, ultra-low latency requirements, long-running processes, or when portability is paramount.

**Real-world example.** An image-sharing app stores uploads in blob storage. An upload event triggers a function that generates thumbnails and publishes `ImageProcessed` to a topic. A moderation function and a notification function each subscribe. At night there is almost no traffic and little cost; during a viral spike the platform scales out, and the queue absorbs bursts so the moderation database is not overwhelmed.

## Going deeper

### A production-grade idempotent consumer
The chapter's handler checks and marks in two steps, which has a race: two copies of the same message processed concurrently can both pass the check. The reliable fix is to make the *effect and the dedup record one atomic write*, using a unique constraint as the arbiter.

**How it flows — idempotent consumer with retry and dead-letter**

```mermaid
flowchart LR
  Q["Queue<br/>deliver message, lock 1 min"]:::data --> F["Function<br/>begin transaction"]:::step
  F --> I["INSERT message_id<br/>unique key (consumer, id)"]:::logic
  I -->|new id| EF["Apply business effect<br/>points += total / 10"]:::step
  I -->|conflict| DUP["Duplicate<br/>skip effect"]:::logic
  EF --> C["Commit<br/>effect and dedup row together"]:::data
  C --> AK["Complete message"]:::output
  DUP --> AK
  F -->|throws| RT["Lock released<br/>redeliver, count + 1"]:::warn
  RT -->|count = 5| DL["Dead-letter queue<br/>alert and inspect"]:::warn
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The dedup row and the business effect commit atomically, so a redelivered message hits the unique key and is acknowledged without repeating the effect. Repeated failures end in the dead-letter queue after the maximum delivery count.

```sql
CREATE TABLE processed_messages (
    consumer      varchar(100) NOT NULL,
    message_id    varchar(100) NOT NULL,
    processed_at  timestamptz  NOT NULL DEFAULT now(),
    PRIMARY KEY (consumer, message_id)
);
```

```python
import json
import asyncpg
import azure.functions as func

app = func.FunctionApp()

@app.service_bus_queue_trigger(arg_name="msg", queue_name="order-placed",
                               connection="ServiceBusConnection")
async def loyalty(msg: func.ServiceBusMessage):
    event = json.loads(msg.get_body())
    pool = await get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            inserted = await conn.fetchval(
                """INSERT INTO processed_messages (consumer, message_id)
                   VALUES ('loyalty', $1) ON CONFLICT DO NOTHING RETURNING 1""",
                msg.message_id)
            if inserted is None:
                return                      # duplicate: ack silently
            await conn.execute(
                "UPDATE loyalty SET points = points + $2 WHERE customer_id = $1",
                event["customerId"], int(event["total"] // 10))
```

The C# equivalent uses the isolated worker model and lets Service Bus handle completion:

```csharp
public class LoyaltyFunction(LoyaltyDbContext db, ILogger<LoyaltyFunction> log)
{
    [Function("Loyalty")]
    public async Task Run(
        [ServiceBusTrigger("order-placed", Connection = "ServiceBusConnection")]
        ServiceBusReceivedMessage message, ServiceBusMessageActions actions)
    {
        var e = message.Body.ToObjectFromJson<OrderPlaced>();
        await using var tx = await db.Database.BeginTransactionAsync();
        try
        {
            db.Processed.Add(new ProcessedMessage("loyalty", message.MessageId));
            var acct = await db.Loyalty.FindAsync(e.CustomerId);
            acct!.Points += (int)(e.Total / 10);
            await db.SaveChangesAsync();          // PK violation if duplicate
            await tx.CommitAsync();
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            log.LogInformation("Duplicate {Id}", message.MessageId);
        }
        await actions.CompleteMessageAsync(message);
    }
}
```

### Infrastructure: queue, dead-letter and retry settings
Retry behaviour is split between the broker (`maxDeliveryCount`) and the function host. Set both deliberately.

```bicep
resource ns 'Microsoft.ServiceBus/namespaces@2024-01-01' = {
  name: 'sb-techpulse-prod'
  location: resourceGroup().location
  sku: { name: 'Standard', tier: 'Standard' }
}

resource q 'Microsoft.ServiceBus/namespaces/queues@2024-01-01' = {
  parent: ns
  name: 'order-placed'
  properties: {
    maxDeliveryCount: 5                 // then moved to the DLQ
    lockDuration: 'PT1M'                // must exceed worst-case handler time
    deadLetteringOnMessageExpiration: true
    defaultMessageTimeToLive: 'P2D'
    requiresDuplicateDetection: true
    duplicateDetectionHistoryTimeWindow: 'PT10M'
  }
}
```

```json
{
  "version": "2.0",
  "extensions": {
    "serviceBus": {
      "maxConcurrentCalls": 16,
      "maxAutoLockRenewalDuration": "00:05:00",
      "autoCompleteMessages": false
    }
  }
}
```

`maxConcurrentCalls` is your downstream protection dial: 16 per instance times 20 instances is 320 concurrent database calls. Broker-side duplicate detection only catches duplicates *published* within the window; it does nothing for redelivery, so the consumer-side table is still required.

### Failure scenarios, step by step
```mermaid
sequenceDiagram
    participant P as Producer
    participant Q as Queue
    participant F as Function
    participant D as Dead-letter queue
    P->>Q: Send OrderPlaced
    Q->>F: Deliver (count 1)
    F-->>Q: Throws, lock released
    Q->>F: Deliver (count 2)
    F-->>Q: Throws again
    Q->>F: Deliver (count 5)
    F-->>Q: Throws again
    Q->>D: Move after max delivery
```

1. **Handler crashes after the DB write but before completing the message.** The lock expires, the message is redelivered, the PK insert conflicts, the duplicate is acknowledged. Net effect: exactly-once *effect* on at-least-once delivery.
2. **Poison message (malformed JSON).** Retrying never helps. Catch deserialisation errors and dead-letter immediately with a reason (`DeadLetterMessageAsync(message, "SchemaError", ex.Message)`) rather than burning five deliveries.
3. **Downstream outage.** All messages fail and land in the DLQ after five tries, a self-inflicted data loss scenario. Use a circuit breaker (Chapter 19) or throw a transient error with a longer lock so messages stay queued; alert on active-message age, not just DLQ depth.
4. **Event loop.** Service A reacts to `StockChanged` by changing stock, publishing `StockChanged`. Add a causation id and a hop counter, and drop events whose hop count exceeds a threshold.
5. **Out-of-order events.** `OrderCancelled` arrives before `OrderPlaced`. Either use sessions (ordering per `sessionId = orderId`) or store a version number and ignore events older than the stored version.

### Choosing the messaging service on Azure
| Need | Service | Why |
|---|---|---|
| Commands, work queues, transactions, DLQ, sessions | Service Bus | Rich broker semantics, FIFO per session |
| Reactive routing of discrete events (blob created, resource changed) | Event Grid | Push, filtering, near-zero ops, at-least-once |
| High-volume telemetry or streams, replay | Event Hubs | Partitioned log, consumer groups, Kafka endpoint |
| Existing Kafka ecosystem, self-managed control | Kafka (Confluent or AKS) | Compaction, rich tooling |
| Simple background queue, cheap | Storage Queues | 64 KB messages, no ordering, very cheap |

Hosting plan for the consumer:

| Plan | Cold start | Scale | Use when |
|---|---|---|---|
| Consumption | Yes (seconds) | 0 to 200 instances | Spiky, tolerant of latency |
| Flex Consumption | Reduced with always-ready | Per-function scaling, up to 1000 | Default for new event workloads |
| Premium (EP1+) | Pre-warmed, none | Min instances, VNet | Latency sensitive, private networking |
| Container Apps + KEDA | Optional min replicas | Scale rule on queue length | Existing containers, long handlers |

### Numbers and rules of thumb
- Service Bus Standard messages are up to 256 KB (Premium 100 MB); keep events under 64 KB, and use the claim-check pattern for blobs.
- Event Hubs throughput unit: 1 MB/s or 1,000 events/s ingress per unit; partitions cap parallel consumers, and the partition count cannot be lowered later (size for peak consumers, commonly 8 to 32).
- Cold start: .NET isolated roughly 1 to 3 seconds on Consumption, Python roughly 1 to 5 depending on imports; measure p95 rather than the average.
- A function that waits on another HTTP call is paying for idle time; prefer fire-and-forget through a queue.
- Cost crossover: steady load above roughly 30 to 40 percent utilisation of a small always-on instance usually favours containers.

### Senior-interview angles
- "How do you get exactly-once?" You do not; you get at-least-once delivery plus an idempotent effect. Describe the unique-key transaction above.
- "Event notification or state transfer?" Notification when the data is volatile or sensitive; state transfer when consumers must keep working with the producer down. Mention the staleness and schema-coupling cost.
- "How do you debug a choreography?" Propagate `traceparent` and a business correlation id in message properties, and keep an event catalogue (AsyncAPI) so the implicit flow is documented.
- "Why did our function bill explode?" Retry loop plus unbounded scale. Answer with `maxConcurrentCalls`, `WEBSITE_MAX_DYNAMIC_APPLICATION_SCALE_OUT`, budgets and DLQ alerts.

## Key points
- Events are immutable past-tense facts; commands are requests directed at one handler.
- Event notification keeps messages small; event-carried state transfer increases consumer autonomy.
- Choreography is decoupled but implicit; orchestration is explicit but centralised.
- Plan for eventual consistency, at-least-once delivery, idempotent consumers and schema evolution.
- Serverless removes server management and scales to zero but brings cold starts, limits and platform coupling.
- Keep business logic independent of the function wrapper to limit lock-in.
- Protect downstream systems from serverless scale with queues, concurrency limits and throttling.
- Serverless containers offer a flexible middle ground.

## Quiz
Q: What distinguishes a command from an event?
- [ ] Commands are always synchronous
- [x] A command asks one handler to do something and may be rejected; an event records a fact that already happened
- [ ] Events can be rejected; commands cannot

Why: Events are immutable past facts; commands are intents directed at a specific recipient.

Q: What does event-carried state transfer provide?
- [ ] Smaller messages with no data
- [x] Consumers get the data they need without calling back the producer
- [ ] Guaranteed exactly-once ordering

Why: Including state in the event raises consumer autonomy at the cost of larger payloads and duplicated data.

Q: What is a cold start?
- [ ] A failed deployment
- [x] Extra latency when a serverless platform initialises a new instance after idle time
- [ ] A database restart

Why: The platform must allocate and start a runtime before the first request can run.

Q: Why must consumers in an event-driven system be idempotent?
- [ ] Brokers never deliver messages
- [x] Messages are commonly delivered at least once, so duplicates occur
- [ ] Events are always processed in parallel

Why: Retries and redelivery mean the same event can arrive more than once, and effects must not repeat.

Q: What is the most reliable way to make a consumer idempotent when two copies of a message may be processed concurrently?
- [ ] Check an in-memory set before processing
- [x] Insert the message id into a table with a unique key in the same transaction as the business effect
- [ ] Enable broker duplicate detection only

Why: The unique constraint makes the check and the effect atomic; broker duplicate detection does not cover redelivery.

Q: A message with malformed JSON keeps failing in a queue consumer. What is the best handling?
- [ ] Retry it indefinitely
- [x] Dead-letter it immediately with a reason instead of consuming all delivery attempts
- [ ] Delete it silently

Why: Retrying a permanent failure cannot succeed; dead-lettering preserves the message for inspection and replay.
