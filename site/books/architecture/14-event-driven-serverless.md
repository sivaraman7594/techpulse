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

## Topologies
**Broker topology:** events flow through a broker; there is no central coordinator, and each service decides what to do. Highly decoupled and scalable, but the end-to-end flow is implicit and hard to see or debug. This is **choreography**.

**Mediator (orchestrator) topology:** a central component receives an initial event and directs steps in order. The flow is explicit and error handling is easier, but the orchestrator is a coupling point. This is **orchestration**; Chapter 18 compares the two for sagas.

```mermaid
sequenceDiagram
    participant O as Order
    participant B as Broker
    participant P as Payment
    participant S as Shipping
    O->>B: "OrderPlaced"
    B->>P: "OrderPlaced"
    P->>B: "PaymentCompleted"
    B->>S: "PaymentCompleted"
    S->>B: "OrderShipped"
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
