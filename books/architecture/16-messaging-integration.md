<!-- part: Distributed Systems Patterns -->
# Messaging and Integration Patterns
> Queues, topics, competing consumers and idempotent handlers let separate systems exchange work reliably even when networks and processes fail.

## Why messaging
When service A calls service B synchronously, A is only as available and as fast as B. Asynchronous messaging inserts a durable intermediary, a broker, between them. The sender hands over a message and continues; the receiver processes it when it can. This gives **temporal decoupling** (both need not be up at the same time), **load levelling** (spikes are absorbed by the queue), and a place to attach retry and dead-letter handling.

The classic reference is *Enterprise Integration Patterns* by Hohpe and Woolf. Its vocabulary is still the standard: message channel, endpoint, router, translator, aggregator, and so on.

```mermaid
flowchart LR
    P["Producer"] --> Q["Message queue"]
    Q --> C["Consumer"]
    C --> DB[("Database")]
```

## Message kinds
- **Command message:** asks a specific receiver to do something.
- **Event message:** announces a fact; any number of subscribers.
- **Document message:** transfers data.
- **Request-reply:** a request on one channel with a reply-to address and correlation ID on which the reply returns.

A message has a **payload**, **headers** (message ID, correlation ID, content type, timestamp, trace context) and often a time-to-live. Keep payloads small or store large blobs externally and send a reference (the **claim check** pattern).

## Queues: point-to-point
A queue delivers each message to exactly one consumer. The broker keeps a message until the consumer acknowledges success. If the consumer crashes before acknowledging, the message becomes visible again and is redelivered. This yields **at-least-once delivery**, the default guarantee for practically all brokers.

**How it flows — message lifecycle in a queue**

```mermaid
flowchart LR
  P["Producer<br/>send with MessageId"]:::input --> Q["Queue<br/>message stored durably"]:::data
  Q --> L["Peek-lock<br/>hidden from others, 1 min"]:::step
  L --> H{"Handler result?"}:::logic
  H -->|success| C["Complete<br/>message deleted"]:::output
  H -->|transient error| A["Abandon<br/>visible again, count + 1"]:::warn
  H -->|lock expires| A
  A --> D{"Delivery count<br/>over max?"}:::logic
  D -->|no| Q
  D -->|yes| DLQ["Dead-letter queue<br/>inspect and resubmit"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A message is locked while processed, then deleted on success or returned to the queue on failure. Once it has failed too many times it moves to the dead-letter queue instead of blocking the rest.

Key queue features:
- **Visibility timeout or peek-lock:** the message is hidden while being processed, then deleted on completion or returned on failure.
- **Dead-letter queue (DLQ):** messages that fail repeatedly (poison messages) or expire move aside for inspection, so one bad message does not block the queue.
- **Scheduled and deferred delivery.**
- **Sessions (FIFO groups):** ordering guaranteed per session or partition key.
- **Duplicate detection:** the broker drops messages with a repeated message ID within a time window.

```python
# Azure Service Bus consumer sketch
with client.get_queue_receiver("orders") as receiver:
    for msg in receiver:
        try:
            handle(json.loads(str(msg)))
            receiver.complete_message(msg)
        except TransientError:
            receiver.abandon_message(msg)          # redeliver
        except Exception:
            receiver.dead_letter_message(msg, reason="unprocessable")
```

## Publish/subscribe
A **topic** delivers a copy of each message to every subscription. Each subscriber group has its own queue-like subscription, so subscribers process independently and at their own speed. New subscribers can be added without touching the publisher.

```mermaid
flowchart LR
    P["Publisher"] --> T["Topic: OrderPlaced"]
    T --> S1["Subscription: Billing"]
    T --> S2["Subscription: Shipping"]
    T --> S3["Subscription: Analytics"]
    S1 --> B1["Billing consumers"]
    S2 --> B2["Shipping consumers"]
```

**How it flows — topic fan-out with filters and competing consumers**

```mermaid
flowchart LR
  PUB["Publisher<br/>OrderPlaced, region=EU"]:::input --> TOP["Topic<br/>order-events"]:::step
  TOP --> F1{"Filter<br/>region = EU?"}:::logic
  TOP --> F2{"Filter<br/>none, all messages"}:::logic
  F1 -->|match| SQ1["Subscription queue<br/>shipping-eu"]:::data
  F1 -->|no match| DROP["Not copied<br/>to this subscription"]:::warn
  F2 --> SQ2["Subscription queue<br/>analytics"]:::data
  SQ1 --> W1["Consumer 1<br/>shipping"]:::output
  SQ1 --> W2["Consumer 2<br/>shipping"]:::output
  SQ2 --> W3["Analytics consumer"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each subscription evaluates its own filter and receives its own copy. Inside one subscription, competing consumers share the work so each message is handled once.

Subscriptions can have **filters** (only messages where region equals EU). Distinguish a *topic with subscriptions* (broker keeps a queue per subscription, as in Service Bus, SNS+SQS) from a *log* (Kafka, Event Hubs), where messages are retained in a partitioned append-only log and each consumer group tracks its own offset, so history can be replayed.

## Competing consumers
**Intent:** scale processing of a queue by running several consumer instances that all pull from the same queue; each message is processed by one of them.

**Problem:** a single consumer cannot keep up with volume.

```mermaid
flowchart LR
    Q["Queue"] --> C1["Consumer 1"]
    Q --> C2["Consumer 2"]
    Q --> C3["Consumer 3"]
```

Consumers are interchangeable and stateless; add or remove instances by load (autoscale on queue length, for example with KEDA or Functions scaling). Considerations: **ordering is lost** across consumers unless messages are partitioned by key or sessions are used; **prefetch and concurrency settings** control throughput; consumers must tolerate a message being processed twice; processing time must be shorter than the lock duration or lock must be renewed. A related pattern, **queue-based load leveling**, uses the queue as a buffer between a bursty producer and a steady consumer so the backend is not overwhelmed.

## Delivery guarantees and idempotency
Three possible guarantees:
- **At-most-once:** may lose messages, never duplicates.
- **At-least-once:** never loses, may duplicate. The common default.
- **Exactly-once:** appealing but not achievable end to end across independent systems. Some platforms offer exactly-once *processing* within their own boundaries (Kafka transactions with read-process-write inside Kafka), but once a side effect leaves the platform (an email, a payment, a REST call) duplicates are possible.

The practical answer is **at-least-once delivery plus idempotent consumers**. An operation is idempotent if performing it several times has the same effect as once.

Techniques:
1. **Naturally idempotent operations:** "set status to Shipped" rather than "increment counter".
2. **Idempotency key / deduplication table:** store processed message IDs and skip duplicates, ideally updating this record in the same database transaction as the business change.
3. **Conditional updates:** optimistic concurrency with version numbers, or "update where state = expected".
4. **Idempotency keys for APIs:** clients send a unique key (for example a payment request header) and the server returns the stored result for a repeated key; payment providers do this.

```csharp
public async Task Handle(OrderPlaced msg, CancellationToken ct)
{
    await using var tx = await _db.Database.BeginTransactionAsync(ct);
    if (await _db.ProcessedMessages.AnyAsync(m => m.Id == msg.MessageId, ct))
        return;                                       // duplicate, ignore

    _db.Invoices.Add(Invoice.For(msg.OrderId, msg.Total));
    _db.ProcessedMessages.Add(new ProcessedMessage(msg.MessageId));
    await _db.SaveChangesAsync(ct);
    await tx.CommitAsync(ct);
}
```

```mermaid
sequenceDiagram
    participant B as Broker
    participant C as Consumer
    participant D as Database
    B->>C: Message 42
    C->>D: Already processed 42?
    D-->>C: No
    C->>D: Apply change and record 42 (one transaction)
    C-->>B: Ack
    B->>C: Message 42 (redelivery)
    C->>D: Already processed 42?
    D-->>C: Yes
    C-->>B: Ack (skip)
```

## Other integration patterns
- **Message router:** content-based routing to different channels.
- **Message translator and canonical model:** convert between formats; canonical models reduce point-to-point translators but become a shared coupling point, so use judiciously.
- **Aggregator and splitter:** break a message into parts and recombine results.
- **Scatter-gather:** broadcast a request and collect replies.
- **Claim check:** store large payload in blob storage, send a reference.
- **Priority queue and routing slip:** control processing order or path.
- **Transactional outbox / inbox:** reliably publish and consume with database consistency (Chapter 18).
- **Dead-letter and retry queues:** staged retries with increasing delay before final dead-lettering.
- **Message envelope standards:** CloudEvents for event metadata, AsyncAPI for describing message-driven APIs.

## Broker choice
- **Azure Service Bus / RabbitMQ / SQS:** rich queue semantics, per-message acknowledgement, DLQs, sessions. Good for commands and workflows.
- **Kafka / Event Hubs:** high-throughput partitioned log, replay, stream processing. Good for event streams and analytics.
- **Event Grid / EventBridge:** lightweight discrete event routing, reactive integrations with cloud services.
- **Redis streams, NATS:** lightweight, fast options for simple or low-latency needs.

## Trade-offs and pitfalls
- **Complexity** of running and monitoring a broker; use managed services.
- **Eventual consistency** and stale reads.
- **Hidden flows:** trace with correlation IDs.
- **Backlogs** can grow silently: alert on queue depth and age of oldest message.
- **Poison messages and retries:** unlimited retries can create an infinite loop; cap attempts and dead-letter.
- **Schema drift:** version messages and be tolerant readers (ignore unknown fields).
- **Reply handling** for synchronous-feeling flows adds complexity; consider whether HTTP is simpler.

**Real-world example.** An online store publishes `OrderPlaced` to a Service Bus topic. Billing, Shipping and Analytics each own a subscription. Shipping runs ten competing consumers that autoscale on queue length; a poison message ends up in the dead-letter queue, triggering an alert. Billing records processed message IDs in the same transaction as invoice creation so redelivery is harmless.

## Going deeper

### Topic, subscriptions and filters as infrastructure
The chapter describes subscription filters; here they are in Bicep, including a per-subscription dead-letter policy.

```bicep
resource topic 'Microsoft.ServiceBus/namespaces/topics@2024-01-01' = {
  parent: ns
  name: 'order-events'
  properties: { requiresDuplicateDetection: true, duplicateDetectionHistoryTimeWindow: 'PT10M' }
}

resource shipEu 'Microsoft.ServiceBus/namespaces/topics/subscriptions@2024-01-01' = {
  parent: topic
  name: 'shipping-eu'
  properties: {
    maxDeliveryCount: 10
    lockDuration: 'PT2M'
    deadLetteringOnMessageExpiration: true
    deadLetteringOnFilterEvaluationExceptions: true
  }
}

resource euRule 'Microsoft.ServiceBus/namespaces/topics/subscriptions/rules@2024-01-01' = {
  parent: shipEu
  name: 'eu-only'
  properties: {
    filterType: 'CorrelationFilter'
    correlationFilter: { label: 'OrderPlaced', properties: { region: 'EU' } }
  }
}
```

Correlation filters are matched by hash lookup and are much cheaper than SQL filters, so prefer them when equality on a few properties is enough. Remember that filters see only message *properties*, not the body, so the publisher must copy routing keys into `application_properties`.

### Sessions for per-key ordering
Competing consumers lose ordering. Sessions restore it per key: all messages with the same `session_id` go to one consumer at a time, in order.

```python
from azure.servicebus.aio import ServiceBusClient
from azure.servicebus import ServiceBusMessage, NEXT_AVAILABLE_SESSION

async def send(sender, order_id: str, event: dict):
    await sender.send_messages(ServiceBusMessage(
        json.dumps(event), session_id=order_id, message_id=event["eventId"],
        application_properties={"region": event["region"]}))

async def consume(client: ServiceBusClient):
    async with client.get_queue_receiver(
            "orders-ordered", session_id=NEXT_AVAILABLE_SESSION,
            max_wait_time=30) as receiver:
        async for msg in receiver:
            await handle(msg)
            await receiver.complete_message(msg)
```

```csharp
var processor = client.CreateSessionProcessor("orders-ordered", new ServiceBusSessionProcessorOptions
{
    MaxConcurrentSessions = 8,           // parallelism across keys
    MaxConcurrentCallsPerSession = 1,    // strict order within a key
    SessionIdleTimeout = TimeSpan.FromSeconds(30)
});
processor.ProcessMessageAsync += async args =>
{
    await Handle(args.Message);
    await args.CompleteMessageAsync(args.Message);
};
```

Throughput is bounded by `MaxConcurrentSessions` times per-message latency; a "hot" key (one customer with half the traffic) serialises on one session. Choose a key with an even distribution.

### Claim check, implemented
```python
from azure.storage.blob.aio import BlobServiceClient

async def publish_with_claim_check(sender, blobs: BlobServiceClient, payload: bytes, meta: dict):
    blob_name = f"{meta['tenant']}/{uuid.uuid4()}.bin"
    await blobs.get_blob_client("claim-checks", blob_name).upload_blob(payload)
    await sender.send_messages(ServiceBusMessage(
        json.dumps({"blob": blob_name, "size": len(payload), **meta})))
```

Consumers download the blob by reference; a lifecycle rule deletes blobs after seven days so abandoned checks do not accumulate. Use this when payloads exceed about 64 KB; Standard tier caps messages at 256 KB.

### Delayed retries with exponential backoff
Immediate redelivery hammers a failing dependency. Move to a staged retry using scheduled messages:

**How it flows — staged retry with backoff**

```mermaid
flowchart LR
  M["Message fails<br/>handler throws"]:::warn --> R{"attempt >= 5?"}:::logic
  R -->|no| S["Schedule copy<br/>delay 5 x 2^attempt seconds"]:::step
  S --> CP["Complete original<br/>keep same MessageId"]:::step
  CP --> Q["Queue<br/>copy enqueued after delay"]:::data
  Q --> RT["Handler retries<br/>attempt + 1"]:::output
  RT -->|fails again| M
  R -->|yes| DLQ["Dead-letter<br/>reason RetriesExhausted"]:::warn
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each failure schedules a later copy with a longer delay, giving the dependency time to recover. After the attempt limit the message is dead-lettered for a human.

```csharp
public async Task HandleFailure(ServiceBusReceivedMessage msg, ServiceBusSender sender,
                                ServiceBusReceiver rx, Exception ex)
{
    int attempt = msg.ApplicationProperties.TryGetValue("attempt", out var a) ? (int)a : 0;
    if (attempt >= 5)
    {
        await rx.DeadLetterMessageAsync(msg, "RetriesExhausted", ex.Message);
        return;
    }
    var retry = new ServiceBusMessage(msg) { ScheduledEnqueueTime =
        DateTimeOffset.UtcNow.AddSeconds(Math.Pow(2, attempt) * 5) };   // 5, 10, 20, 40, 80 s
    retry.ApplicationProperties["attempt"] = attempt + 1;
    await sender.SendMessageAsync(retry);
    await rx.CompleteMessageAsync(msg);
}
```

The scheduled copy keeps the original `MessageId`, so consumer-side deduplication still works. Add jitter in production to avoid synchronized retry waves.

### Operating the dead-letter queue
A DLQ nobody reads is a silent data-loss store. Minimum runbook:
1. Alert when the DLQ count is above zero for 15 minutes (Azure Monitor metric `DeadletteredMessages`).
2. Inspect `DeadLetterReason` and `DeadLetterErrorDescription` properties to classify: code bug, bad data or dependency outage.
3. Fix the cause, then *resubmit* by receiving from `orders/$deadletterqueue` and sending a clone to the main queue (Service Bus Explorer or a small tool).
4. Keep resubmission idempotent-safe: consumers already tolerate duplicates.

### Failure scenarios
| Failure | What happens | Handling |
|---|---|---|
| Consumer exceeds lock duration | Message reappears, a second consumer runs it concurrently | Renew the lock, or set `lockDuration` above p99 handler time; idempotent writes make this harmless |
| Producer sends then crashes before recording success | Producer retries, creating a duplicate | Set `MessageId` deterministically (business key) and use broker duplicate detection |
| Producer commits DB then fails to publish | Event lost | Transactional outbox (Chapter 18) |
| Subscription filter has a bad expression | Messages dropped silently | Enable dead-lettering on filter evaluation exceptions; test rules |
| Queue backlog after outage | Age of oldest message grows | Autoscale on queue length, but cap concurrency to protect the database |
| Duplicate detection window expired | Late duplicate passes the broker | Consumer-side dedup table is authoritative |

### Choosing between queue, topic and log
| Question | Queue | Topic with subscriptions | Log (Event Hubs, Kafka) |
|---|---|---|---|
| Consumers per message | One | One per subscription | One per consumer group |
| Retention after consume | Deleted | Deleted per subscription | Kept 1 to 90 days, replayable |
| Per-message ack, DLQ | Yes | Yes | No, offset checkpoint only |
| Ordering | Sessions | Sessions | Per partition |
| Typical use | Work distribution | Business event fan-out | Telemetry, streaming, event sourcing feed |

A log consumer checkpoints offsets rather than acknowledging messages, so a poison record blocks its partition unless you skip it explicitly and park it in your own error topic. This is the single biggest behavioural difference from queues.

### Numbers and rules of thumb
- A Standard Service Bus namespace handles low thousands of messages per second per entity; Premium scales with messaging units (1, 2, 4, 8, 16) and gives predictable latency, VNet integration and 100 MB messages.
- Prefetch of 0 gives fairness; prefetch of 10 to 20 times concurrency boosts throughput for fast handlers.
- Lock duration default is 1 minute, maximum 5; for longer work, renew or split the job.
- Poison threshold: 5 to 10 deliveries is typical; more simply delays detection.
- Alert on queue age, not depth: 10,000 messages that drain in a minute are fine, 50 messages that are an hour old are not.

### Senior-interview angles
- "Queue or topic?" One logical consumer group scaling out is a queue; several independent business reactions are a topic with subscriptions.
- "How do you keep order with competing consumers?" Partition or session by entity key; accept lower parallelism per key.
- "Request-reply over messaging: good idea?" Only when the caller must not depend on the callee being up; otherwise HTTP is simpler. If used, correlate by `reply_to` and `correlation_id` and time out the caller.
- "What does exactly-once mean in Kafka?" Idempotent producer plus transactions inside Kafka; external side effects still need idempotency.

## Key points
- Messaging provides temporal decoupling, load levelling and a durable buffer between systems.
- Queues give each message to one consumer; topics give each subscriber a copy.
- Competing consumers scale processing but sacrifice global ordering.
- At-least-once delivery is the norm; exactly-once end to end is not practical.
- Make consumers idempotent using natural idempotency, dedup tables, conditional updates or idempotency keys.
- Use dead-letter queues, bounded retries and monitoring of queue depth and age.
- Pick brokers by semantics: queues for commands and workflows, logs for streams and replay.

## Quiz
Q: What delivery guarantee do most brokers provide by default?
- [ ] Exactly-once end to end
- [ ] At-most-once
- [x] At-least-once

Why: Unacknowledged messages are redelivered, so duplicates are possible but loss is not.

Q: What is the competing consumers pattern used for?
- [ ] Guaranteeing global message order
- [x] Scaling message processing by having multiple instances pull from one queue
- [ ] Sending copies to every subscriber

Why: Each message goes to one consumer, so adding consumers increases throughput.

Q: Which technique makes a consumer idempotent?
- [ ] Increasing the retry count
- [x] Recording processed message IDs in the same transaction as the business change
- [ ] Disabling acknowledgements

Why: Skipping already-recorded IDs makes redelivery harmless.

Q: What is a dead-letter queue for?
- [x] Holding messages that repeatedly fail or expire, so they do not block processing
- [ ] Storing every message for audit
- [ ] Increasing message priority

Why: It isolates poison messages for inspection while the main queue continues.

Q: How do you keep per-order ordering while running many competing consumers on Service Bus?
- [ ] Use a single consumer for the whole queue
- [x] Set the order id as the session id so each key is handled by one consumer at a time in sequence
- [ ] Disable the lock duration

Why: Sessions give FIFO per key while still allowing parallelism across different keys.

Q: Which metric best signals a messaging backlog that is hurting users?
- [ ] Total messages ever sent
- [x] Age of the oldest message in the queue
- [ ] CPU of the broker

Why: Depth alone can be harmless if it drains quickly; message age shows how long work is actually waiting.
