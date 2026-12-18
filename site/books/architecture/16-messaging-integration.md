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
    B->>C: "Message 42"
    C->>D: "Already processed 42?"
    D-->>C: "No"
    C->>D: "Apply change and record 42 (one transaction)"
    C-->>B: "Ack"
    B->>C: "Message 42 (redelivery)"
    C->>D: "Already processed 42?"
    D-->>C: "Yes"
    C-->>B: "Ack (skip)"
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
