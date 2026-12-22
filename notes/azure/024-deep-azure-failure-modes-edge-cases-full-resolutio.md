<!-- part: Failure Scenarios, Challenges & Resolutions -->
# Deep Azure Failure Modes — Service Bus, Cosmos DB, SQL & Key Vault Edge Cases (Grok)
> From your notes · Azure · Grok · updated 7 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Exactly what happens inside Azure when things go wrong (network loss, throttling, lock expiry, region failure, poison messages) and the code that handles it. In Service Bus a message is never lost because of a network drop; its lock expires, delivery count rises and it eventually dead-letters.

```mermaid
sequenceDiagram
    participant C as Consumer
    participant S as Service Bus
    participant D as Dead-letter queue
    S->>C: Deliver message with lock
    Note over C: Network drops, cannot Complete
    S->>S: Lock expires, DeliveryCount + 1
    S->>C: Redeliver message
    S->>D: Move when DeliveryCount reaches MaxDeliveryCount
```

### Key points
- **Peek-lock** - message is locked, not deleted, while processed.
- **Lock expiry** - message becomes visible again and DeliveryCount increments.
- **MaxDeliveryCount** - default 10; then dead-lettered.
- **Removal** - only by Complete, TTL expiry, or DLQ purge.
- **Lock renewal** - the processor auto-renews for long work.
- **Idempotent handlers** - required because redelivery happens.
- **Throttling** - 429 or 503; honor retry-after and back off.
- **Region failure** - needs geo-replication or failover design.
- **Poison messages** - inspect and resubmit from the DLQ.

### Quick example
```csharp
var processor = client.CreateProcessor("orders", new ServiceBusProcessorOptions
{
    MaxConcurrentCalls = 4,
    MaxAutoLockRenewalDuration = TimeSpan.FromMinutes(5),
    AutoCompleteMessages = false
});
processor.ProcessMessageAsync += async args =>
{
    await HandleAsync(args.Message);       // must be idempotent
    await args.CompleteMessageAsync(args.Message);
};
processor.ProcessErrorAsync += args => { Console.WriteLine(args.Exception.Message); return Task.CompletedTask; };
await processor.StartProcessingAsync();
```

> [!TIP]
> Say that Service Bus is at-least-once, so exactly-once effect comes from idempotent processing, not from the broker.
<!-- visual:end -->

## Deep Azure Failure Modes, Edge Cases & Full Resolution Guide  
**.NET Core Focus — Exact Behaviour When Things Go Wrong**

This is the detailed, scenario-based coverage you asked for.  
It explains **exactly what happens inside Azure** when problems occur (network down, throttling, locks expiring, region failure, poison messages, etc.) and the precise steps + code to handle them correctly in ASP.NET Core / .NET.

---

## 1. Azure Service Bus — Complete Failure & Edge-Case Behaviour

### 1.1 Network Goes Down While Message Is Being Processed

**What actually happens**

1. Consumer receives a message → Service Bus gives it a **lock** (default 30–60 seconds, configurable up to 5 minutes).
2. Your code starts processing.
3. Network between your app and Service Bus drops.
4. The lock **expires** on the Service Bus side because the consumer cannot call `CompleteAsync`.
5. The message becomes **visible again** to other consumers (or the same consumer after restart).
6. The `DeliveryCount` is incremented.
7. If `DeliveryCount` reaches `MaxDeliveryCount` (default 10), the message is moved to the **Dead-Letter Queue (DLQ)**.

**Important**: The message is **never deleted** just because the network went down. It is only removed when:
- You successfully call `CompleteAsync`, or
- It expires by `TimeToLive`, or
- It is dead-lettered and you later purge the DLQ.

**Correct .NET handling**

```csharp
await using var client = new ServiceBusClient(fullyQualifiedNamespace, credential);
await using var processor = client.CreateProcessor(queueName, new ServiceBusProcessorOptions
{
    MaxConcurrentCalls = 1,
    AutoCompleteMessages = false,          // critical
    MaxAutoLockRenewalDuration = TimeSpan.FromMinutes(10)
});

processor.ProcessMessageAsync += async args =>
{
    try
    {
        // Your business logic
        await ProcessAsync(args.Message);

        await args.CompleteMessageAsync(args.Message);   // only complete on success
    }
    catch (Exception ex)
    {
        // Do NOT complete. Let the lock expire or explicitly abandon.
        await args.AbandonMessageAsync(args.Message);
        // or let it dead-letter after MaxDeliveryCount
    }
};

processor.ProcessErrorAsync += args =>
{
    // Log args.Exception
    return Task.CompletedTask;
};

await processor.StartProcessingAsync();
```

**Best practices**
- Always set `AutoCompleteMessages = false`.
- Make processing **idempotent** (use MessageId or a business key).
- Set a reasonable `MaxDeliveryCount` (5–10).
- Monitor the Dead-Letter Queue and have a reprocessing strategy.

### 1.2 What Happens When the Consumer Crashes Mid-Processing?

Same as network down: lock expires → message becomes available again → `DeliveryCount` increases → eventually dead-letters.

### 1.3 Duplicate Messages (At-Least-Once Delivery)

Service Bus is **at-least-once**. After a crash or network issue you **will** receive the same message again.

**Resolution**: Design every handler to be idempotent.

```csharp
// Example idempotency check
if (await _db.Orders.AnyAsync(o => o.MessageId == message.MessageId))
{
    await args.CompleteMessageAsync(args.Message); // already processed
    return;
}
```

### 1.4 Lock Lost Exception (`ServiceBusException` with `Reason = MessageLockLost`)

**Cause**: Processing took longer than the lock duration and auto-renewal failed (or was disabled).

**Resolution**
- Increase `MaxAutoLockRenewalDuration`.
- Reduce processing time.
- Use the **Claim Check** pattern for large payloads (store payload in Blob, send only reference).

### 1.5 Session-Enabled Queues / Topics – Session Lock Lost

Same concept, but the lock is on the **session**, not the individual message. If the session lock is lost, another consumer can take the session.

### 1.6 Service Bus Throttling (429 / Server Busy)

**What happens**
- Service Bus returns `ServiceBusException` with `Reason = ServiceTimeout` or `ServiceBusy`.
- The Azure SDK has built-in retry with exponential backoff.

**How to control it**

```csharp
var clientOptions = new ServiceBusClientOptions
{
    RetryOptions = new ServiceBusRetryOptions
    {
        Mode = ServiceBusRetryMode.Exponential,
        MaxRetries = 8,
        Delay = TimeSpan.FromSeconds(1),
        MaxDelay = TimeSpan.FromSeconds(30)
    }
};
var client = new ServiceBusClient(namespace, credential, clientOptions);
```

### 1.7 Message TTL Expires While Sitting in Queue

The message is **automatically moved to the Dead-Letter Queue** (if dead-lettering on expiration is enabled) or simply discarded (if not).

---

## 2. Azure Storage Queues — Behaviour Differences

Storage Queues are simpler and cheaper but have different failure semantics.

- Visibility timeout acts like a lock.
- If you do not delete the message before visibility timeout expires, it becomes visible again.
- There is **no built-in dead-letter queue**. You must implement your own (usually another queue + a `DequeueCount` check).

```csharp
if (message.DequeueCount > 5)
{
    // Move to poison queue manually
    await poisonQueue.SendMessageAsync(message.MessageText);
    await queue.DeleteMessageAsync(message.MessageId, message.PopReceipt);
}
else
{
    // Process and delete
    await queue.DeleteMessageAsync(message.MessageId, message.PopReceipt);
}
```

---

## 3. Azure Service Bus / Event Hubs / Storage – “Too Many Requests” (429) Deep Dive

### 3.1 What 429 Really Means

Azure services protect themselves with **request unit / throughput limits**. When you exceed them you receive HTTP 429 (or the Service Bus equivalent).

**Common sources**
- Cosmos DB RU/s exhaustion
- Service Bus namespace or entity throughput limits
- Storage account transaction limits
- Key Vault transaction limits (very low – ~2000 GET/10s per vault in some tiers)
- Event Hubs throughput units

### 3.2 How the Azure SDK Handles 429

All modern Azure SDKs (`Azure.*`) have a default retry policy that respects the `Retry-After` header.

You can customise it:

```csharp
var options = new BlobClientOptions
{
    Retry =
    {
        MaxRetries = 10,
        Delay = TimeSpan.FromMilliseconds(500),
        MaxDelay = TimeSpan.FromSeconds(30),
        Mode = RetryMode.Exponential,
        NetworkTimeout = TimeSpan.FromSeconds(100)
    }
};
```

### 3.3 Correct Application-Level Pattern

```csharp
// Use Polly for additional control if needed
var pipeline = new ResiliencePipelineBuilder()
    .AddRetry(new RetryStrategyOptions
    {
        ShouldHandle = new PredicateBuilder().Handle<RequestFailedException>(ex => ex.Status == 429),
        Delay = TimeSpan.FromSeconds(2),
        MaxRetryAttempts = 8,
        BackoffType = DelayBackoffType.Exponential,
        UseJitter = true
    })
    .Build();

await pipeline.ExecuteAsync(async ct =>
{
    await blobClient.UploadAsync(stream, cancellationToken: ct);
});
```

---

## 4. Azure Cosmos DB – Deep Failure Modes

### 4.1 429 Too Many Requests (RU Exhaustion)

**Exact behaviour**
- Cosmos returns 429 + `x-ms-retry-after-ms` header.
- SDK automatically retries (default up to 9 times).
- If all retries fail, you get `CosmosException` with StatusCode 429.

**Resolution strategy**
1. Check **Normalized RU Consumption** metric per partition.
2. If one partition is hot → change partition key design.
3. Increase autoscale max RU or provisioned throughput.
4. Use bulk executor for large imports.
5. Prefer point reads (`ReadItemAsync`) over queries when possible.

### 4.2 Network Failure Mid-Write

Cosmos DB writes are **acknowledged only after majority quorum**.  
If the network drops before the response reaches you:
- The write **may or may not** have succeeded.
- You must make writes **idempotent** (use deterministic IDs + upsert, or check existence).

```csharp
// Safe pattern
try
{
    await container.CreateItemAsync(item, new PartitionKey(pk));
}
catch (CosmosException ex) when (ex.StatusCode == HttpStatusCode.Conflict)
{
    // Already exists – treat as success if idempotent
}
```

### 4.3 Region Failover / Account Failover

- If you use multi-region writes, conflict resolution policy applies.
- If single-write region fails, Cosmos promotes another region (if configured).
- Your SDK with `ApplicationPreferredRegions` or `ApplicationRegion` will automatically redirect.

---

## 5. Azure SQL Database – Deep Failure Modes

### 5.1 Transient Errors (Network Glitch, Failover, Throttling)

Error numbers you must retry:  
`40613, 40197, 40501, 49918, 40540, 10928, 10929, 10053, 10054, 233, 64, 20, etc.`

**EF Core correct configuration**

```csharp
options.UseSqlServer(connectionString, sqlOptions =>
{
    sqlOptions.EnableRetryOnFailure(
        maxRetryCount: 8,
        maxRetryDelay: TimeSpan.FromSeconds(30),
        errorNumbersToAdd: null);
});
```

### 5.2 What Happens During Geo-Failover?

- If you use **Failover Groups**, the listener endpoint (`*.database.windows.net`) automatically points to the new primary.
- Existing connections are dropped; new connections go to the new primary.
- You must have retry logic (above) so the application recovers automatically.

### 5.3 Long-Running Transaction + Failover

Uncommitted transactions are rolled back. Design for short transactions.

---

## 6. Azure Storage (Blobs) – Edge Cases

### 6.1 Network Dies During Upload of Large File

- If you use `UploadAsync` with a single call, the whole upload fails and you must restart.
- **Correct approach**: use parallel block upload (default in recent SDKs) or explicit stages + commit.

```csharp
var transferOptions = new StorageTransferOptions
{
    MaximumConcurrency = 8,
    InitialTransferSize = 8 * 1024 * 1024,
    MaximumTransferSize = 8 * 1024 * 1024
};
await blobClient.UploadAsync(stream, new BlobUploadOptions { TransferOptions = transferOptions });
```

### 6.2 Conditional Write Failures (ETag / Lease)

When two instances write the same blob, one receives `412 Precondition Failed`.  
Handle it and retry with the new ETag if needed.

---

## 7. Azure Key Vault – Deep Behaviour

### 7.1 Network Down While Reading a Secret

- The call fails with a network exception or timeout.
- Because secrets are almost always cached in memory by the application, the impact is limited to the first request after a restart or cache expiry.
- Always cache secrets and refresh reactively on failure.

### 7.2 Secret Is Rotated While Application Is Running

- Old secret still works until you restart or refresh.
- New secret is available immediately in Key Vault.
- **Best pattern**: use App Configuration + Key Vault references with a sentinel key, or implement a reactive refresh on 401/403.

### 7.3 Key Vault Soft-Delete + Purge Protection

If someone deletes a secret:
- It goes into soft-deleted state (recoverable for 7–90 days).
- If purge protection is enabled, even administrators cannot permanently delete it until the retention period ends.

---

## 8. Azure App Service / Networking Failures

### 8.1 SNAT Port Exhaustion (Very Common Under Load)

**Symptom**: Intermittent timeouts when calling external services or Azure services.

**Exact cause**: Each App Service instance has a limited number of outbound SNAT ports (~128–1024 depending on plan).

**What happens**: New outbound connections fail until ports are released.

**Full Resolution**
1. Enable **VNet Integration**.
2. Attach a **NAT Gateway** to the integration subnet (gives ~64k ports).
3. Reuse `HttpClient` / `ServiceBusClient` / `SqlConnection` (do not create new ones per request).
4. Prefer connection pooling.

### 8.2 Private Endpoint + DNS Misconfiguration

After enabling Private Endpoint, DNS still returns public IP → connection attempts go to the public endpoint which is now blocked → timeout.

**Diagnosis from Kudu**:
```bash
nslookup mystorageaccount.blob.core.windows.net
```
Must return a 10.x.x.x address. If it returns public IP, Private DNS zone is missing or not linked.

---

## 9. Azure Functions Specific Deep Issues

### 9.1 Consumption Plan Cold Start + Queue Trigger

- Function app is scaled to zero.
- Message arrives in Service Bus / Storage Queue.
- Scale controller detects the message and starts a new instance (can take 5–30 seconds).
- During that time the message stays invisible / locked.

**Mitigation**: Premium / Flex Consumption plan with pre-warmed instances, or keep a timer trigger alive.

### 9.2 Function Host Crashes Mid-Execution

Same as Service Bus consumer crash: the message lock expires and the message is retried (or dead-lettered).

---

## 10. Frontend (React / Angular) + Backend Failure Scenarios

### 10.1 Token Expires While User Is Working

- Silent token acquisition fails.
- You must fall back to interactive login (popup or redirect).
- Always implement the MSAL `acquireTokenSilent` + fallback pattern.

### 10.2 Backend Returns 429 to Frontend

- Frontend must also respect `Retry-After` or implement exponential backoff.
- Better: hide the throttling behind the backend and use queues for heavy work.

### 10.3 CORS Preflight Fails After Deploying New Origin

- Browser blocks the call before it even reaches your API.
- Fix the CORS policy and redeploy (or use Azure Front Door / API Management to handle CORS centrally).

---

## 11. Master Resilience Patterns You Must Implement

| Pattern | When to use | .NET Implementation |
|---------|-------------|---------------------|
| Retry with exponential backoff + jitter | All remote calls | Azure SDK default + Polly |
| Circuit Breaker | Downstream service is down for long time | Polly `AddCircuitBreaker` |
| Idempotency | Any message processing or payment-like operation | MessageId / business key check |
| Claim Check | Large messages | Store payload in Blob, send reference |
| Bulkhead isolation | Protect critical paths | Polly bulkhead or separate App Service plans |
| Timeout | Prevent hanging requests | `CancellationToken` + `HttpClient.Timeout` |
| Fallback | Return degraded response | Polly fallback |

**Recommended Polly + Azure SDK combination**

```csharp
builder.Services.AddHttpClient("myclient")
    .AddStandardResilienceHandler();   // .NET 8+ built-in resilience
```

Or classic Polly for full control.

---

## 12. Quick Decision Table – What Happens to My Data/Message?

| Scenario | Service Bus | Storage Queue | Cosmos DB | Azure SQL | Blob Storage |
|----------|-------------|---------------|-----------|-----------|--------------|
| Network drops mid-operation | Message reappears after lock expiry | Message reappears after visibility timeout | Write may or may not have succeeded (need idempotency) | Transaction rolled back if not committed | Upload fails; restart needed (or resume with blocks) |
| Consumer crashes | Same as network drop | Same | Same | Same | Same |
| Max retries exceeded | Dead-letter queue | You must implement poison queue | SDK throws after retries | Exception after retries | Exception after retries |
| Region outage | Geo-disaster recovery (if configured) | RA-GRS secondary | Multi-region / failover | Failover group | RA-GRS secondary read |
| Throttling (429) | SDK retries | SDK retries | SDK retries | Transient error retry | SDK retries |

---

This level of detail is what you need for production systems. Every major failure mode of the core Azure services used with .NET Core is covered with exact behaviour and the code/configuration required to handle it correctly.

If you want me to go even deeper on any single service (for example only Service Bus sessions + transactions + duplicate detection, or only Cosmos DB multi-region conflict resolution, or only Azure SQL failover groups + connection resiliency), tell me which one and I will expand it further.

<!-- examples:start -->
## More examples & practice

The note explains what happens during each failure and gives short snippets. These examples add complete handlers for the fixes it names: race-safe idempotency, Claim Check, dead-letter resubmit, Storage Queue poison handling and ETag retries.

### Example 1 — Race-safe idempotency with a unique key
The note checks `AnyAsync` before processing. Two copies of the same message handled at the same moment can both pass that check. A primary key on the message id closes the gap, because the database accepts only one insert.
```csharp
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

public class ProcessedMessage
{
    public string MessageId { get; set; } = "";   // primary key
    public DateTime ProcessedAtUtc { get; set; }
}

// DbContext: modelBuilder.Entity<ProcessedMessage>().HasKey(x => x.MessageId);

processor.ProcessMessageAsync += async args =>
{
    var msg = args.Message;
    using var scope = scopes.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<OrdersDbContext>();

    var order = msg.Body.ToObjectFromJson<Order>();
    db.Orders.Add(order);
    db.ProcessedMessages.Add(new ProcessedMessage
    {
        MessageId = msg.MessageId,
        ProcessedAtUtc = DateTime.UtcNow
    });

    try
    {
        await db.SaveChangesAsync(args.CancellationToken);   // one transaction: order + marker
    }
    catch (DbUpdateException ex) when (ex.InnerException is SqlException { Number: 2627 or 2601 })
    {
        // Duplicate key: this message was already handled
    }
    await args.CompleteMessageAsync(msg);
};
```
```text
Delivery 1: order saved, marker saved, message completed
Delivery 2 (same MessageId): unique violation 2627, ignored, message completed
```
**Why it matters:** The order and the "done" marker are saved together, so you never get one without the other. Completing the message on a duplicate stops the redelivery loop.

### Example 2 — Claim Check for large payloads and lock-lost errors
Processing a 20 MB document keeps the lock too long, and large messages are slow. Store the payload in Blob Storage and send only a reference.
```csharp
using Azure.Messaging.ServiceBus;
using Azure.Storage.Blobs;

// Sender
var blobName = $"{Guid.NewGuid()}.json";
await container.GetBlobClient(blobName).UploadAsync(BinaryData.FromObjectAsJson(report), overwrite: true);

var message = new ServiceBusMessage { MessageId = blobName, Subject = "ReportReady" };
message.ApplicationProperties["blobName"] = blobName;
await sender.SendMessageAsync(message);

// Receiver
processor.ProcessMessageAsync += async args =>
{
    var name = (string)args.Message.ApplicationProperties["blobName"];
    var blob = container.GetBlobClient(name);

    BinaryData data = (await blob.DownloadContentAsync(args.CancellationToken)).Value.Content;
    var report = data.ToObjectFromJson<Report>();
    await HandleAsync(report, args.CancellationToken);

    await args.CompleteMessageAsync(args.Message);
    await blob.DeleteIfExistsAsync(cancellationToken: args.CancellationToken);
};
```
**Why it matters:** The message stays tiny, so locks are short. Delete the blob only after `Complete`, or a redelivery will find nothing to read.

### Example 3 — Inspect and resubmit dead-lettered messages
The note says to inspect and resubmit poison messages. This tool reads the dead-letter sub-queue, sends a copy back to the main queue and completes the original.
```csharp
using Azure.Messaging.ServiceBus;

await using var client = new ServiceBusClient(ns, new DefaultAzureCredential());
await using var dlq = client.CreateReceiver("orders",
    new ServiceBusReceiverOptions { SubQueue = SubQueue.DeadLetter });
await using var sender = client.CreateSender("orders");

var messages = await dlq.ReceiveMessagesAsync(maxMessages: 20, maxWaitTime: TimeSpan.FromSeconds(5));
foreach (var m in messages)
{
    Console.WriteLine($"{m.MessageId} | {m.DeadLetterReason} | {m.DeadLetterErrorDescription}");

    if (m.DeadLetterReason == "MaxDeliveryCountExceeded")   // the bug was fixed, so retry
    {
        var copy = new ServiceBusMessage(m);                // copies body and properties
        copy.ApplicationProperties["resubmitted"] = true;
        await sender.SendMessageAsync(copy);
        await dlq.CompleteMessageAsync(m);
    }
}
```
```text
a1f3... | MaxDeliveryCountExceeded | Delivery count of 10 exceeded
b7c9... | InvalidPayload | Required field 'CustomerId' missing
```
> [!WARNING]
> A resubmitted message keeps its `MessageId`. If duplicate detection is on and the window has not passed, the copy can be dropped as a duplicate.

**Why it matters:** The dead-letter reason decides what to do. Retry transient failures. Fix or discard bad data.

### Example 4 — A Storage Queue worker with a poison queue
Storage Queues have no dead-letter queue. This loop uses `DequeueCount` to move a message that keeps failing, and extends visibility for slow work.
```csharp
using Azure.Storage.Queues;

var queue = new QueueClient(new Uri("https://stmyapp.queue.core.windows.net/jobs"), new DefaultAzureCredential());
var poison = new QueueClient(new Uri("https://stmyapp.queue.core.windows.net/jobs-poison"), new DefaultAzureCredential());

while (!ct.IsCancellationRequested)
{
    var batch = await queue.ReceiveMessagesAsync(maxMessages: 10,
        visibilityTimeout: TimeSpan.FromSeconds(30), cancellationToken: ct);

    foreach (var m in batch.Value)
    {
        if (m.DequeueCount > 5)
        {
            await poison.SendMessageAsync(m.MessageText, cancellationToken: ct);
            await queue.DeleteMessageAsync(m.MessageId, m.PopReceipt, ct);
            continue;
        }
        try
        {
            await HandleAsync(m.MessageText, ct);
            await queue.DeleteMessageAsync(m.MessageId, m.PopReceipt, ct);
        }
        catch (Exception ex)
        {
            log.LogWarning(ex, "Job {Id} failed, attempt {N}", m.MessageId, m.DequeueCount);
            // Do nothing: it reappears after the visibility timeout
        }
    }
    if (batch.Value.Length == 0) await Task.Delay(TimeSpan.FromSeconds(2), ct);
}
```
**Why it matters:** The poison queue keeps one broken message from being retried forever and lets you look at it later.

### Example 5 — Retry on 412 with an ETag (optimistic concurrency)
Two instances update the same JSON blob. Without a condition, the last write silently wins. With `IfMatch`, the loser gets 412 and reads again.
```csharp
using Azure;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;
using System.Text.Json;

public static async Task IncrementAsync(BlobClient blob, CancellationToken ct)
{
    for (var attempt = 0; attempt < 5; attempt++)
    {
        var download = (await blob.DownloadContentAsync(ct)).Value;
        var counter = download.Content.ToObjectFromJson<Counter>()!;
        counter.Value++;

        try
        {
            await blob.UploadAsync(BinaryData.FromObjectAsJson(counter),
                new BlobUploadOptions
                {
                    Conditions = new BlobRequestConditions { IfMatch = download.Details.ETag }
                }, ct);
            return;
        }
        catch (RequestFailedException ex) when (ex.Status == 412)
        {
            // Someone else changed it: read again and retry
        }
    }
    throw new InvalidOperationException("Too many concurrent updates");
}

public record Counter { public int Value { get; set; } }
```
**Why it matters:** The write succeeds only if the blob is unchanged since you read it, so no update is lost.

### Practice
1. Why is "check with `AnyAsync`, then insert" not enough for idempotency?
   **Answer:** Two concurrent deliveries can both see "not found" and both insert. Use a unique key so the database rejects the second one.
2. A Storage Queue message has `DequeueCount = 6`. What should the worker do?
   **Answer:** Copy it to a poison queue and delete it from the main queue, because Storage Queues have no built-in dead-letter queue.
3. What HTTP status means "the ETag condition failed"?
   **Answer:** 412 Precondition Failed.
<!-- examples:end -->
