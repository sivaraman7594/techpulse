<!-- part: Scenarios & challenges -->
# Azure Failure Scenarios & Resilience — Complete Guide (.NET Core + React/Angular (Claude)
> From your notes · Claude · updated 8 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Every major way a cloud app fails (transient network faults, cascading failures, database, messaging, deployment, monitoring) with the matching technique. Transient faults are normal in Azure, so retry with backoff and jitter, and protect callers with circuit breakers and timeouts.

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> Open: Failures exceed threshold
    Open --> HalfOpen: Break duration elapsed
    HalfOpen --> Closed: Probe succeeds
    HalfOpen --> Open: Probe fails
```

### Key points
- **Transient faults** - brief failures that succeed on retry; expected at cloud scale.
- **Retry** - exponential backoff with jitter avoids retry storms.
- **Circuit breaker** - stops hammering a failing dependency.
- **Timeout** - bound every call so threads are not stuck.
- **Bulkhead** - isolate resources so one dependency cannot exhaust all.
- **Fallback** - degrade gracefully with cached or default data.
- **Idempotency** - makes retries safe.
- **Health checks and alerts** - detect failure early.
- **Frontend** - show errors and retry in React or Angular.

### Quick example
```csharp
builder.Services.AddHttpClient<IOrderApiClient, OrderApiClient>()
    .AddStandardResilienceHandler();
// Adds rate limiter, total timeout, retry (exponential, jitter), circuit breaker and attempt timeout
```

> [!TIP]
> Distinguish transient errors (timeouts, 429, 503) from permanent ones (401, 400) and only retry the former.
<!-- visual:end -->

## Azure Failure Scenarios & Resilience — Complete Guide (.NET Core + React/Angular)

Every major way a cloud application can fail, why it happens, how to detect it, and the proven technique to handle it — across the backend (.NET Core + Azure) and frontend (React/Angular).

---

# 1. Transient Network Failures — The Most Common Failure Class

**What it is:** A brief, temporary failure — a dropped connection, a momentary DNS blip, a request timing out — that would likely SUCCEED if simply retried a moment later, as opposed to a permanent failure (like bad credentials) that retrying won't fix.

**Why it happens in Azure specifically:** Cloud infrastructure involves many network hops (load balancers, service meshes, shared infrastructure) — Microsoft's own guidance acknowledges transient faults are a NORMAL, expected part of operating at cloud scale, not a sign something is broken. Services can also briefly throttle or restart during platform maintenance/scaling events.

**The technique — Retry with Exponential Backoff + Jitter (using Polly):**

```csharp
builder.Services.AddHttpClient<IOrderApiClient, OrderApiClient>()
    .AddResilienceHandler("retry-policy", builder =>
    {
        builder.AddRetry(new RetryStrategyOptions<HttpResponseMessage>
        {
            MaxRetryAttempts = 3,
            BackoffType = DelayBackoffType.Exponential,
            UseJitter = true,   // adds randomness so many clients don't all retry at the EXACT same moment
            ShouldHandle = new PredicateBuilder<HttpResponseMessage>().Handle<HttpRequestException>()
        });
    });
```

**Why Jitter specifically matters (a detail most people miss):** If 1,000 clients all fail at the same moment and ALL retry after exactly 2 seconds, you create a "thundering herd" that hits the recovering service with a synchronized spike, potentially causing it to fail AGAIN. Jitter randomizes each client's retry delay slightly, spreading the retry load out instead of synchronizing it.

**Why NOT to retry everything blindly:** Retrying a `400 Bad Request` (a genuinely malformed request) or `401 Unauthorized` (bad credentials) wastes time and resources — these are PERMANENT failures that retrying won't fix. Only retry on transient-classified errors: network exceptions, `408 Request Timeout`, `429 Too Many Requests`, and `5xx` server errors.

---

# 2. Cascading Failures — When One Failure Takes Down Everything

**What it is:** Service A calls Service B; B becomes slow/unresponsive; A's threads pile up waiting on B, exhausting A's own resources (thread pool, connections), which then makes A itself unresponsive to ITS callers — the failure spreads outward like a chain reaction, even though A's own code had no bug.

**The technique — Circuit Breaker:**

```csharp
builder.AddCircuitBreaker(new CircuitBreakerStrategyOptions<HttpResponseMessage>
{
    FailureRatio = 0.5,                      // open the circuit if 50% of recent calls failed
    SamplingDuration = TimeSpan.FromSeconds(30),
    MinimumThroughput = 10,                   // need at least 10 calls before evaluating the ratio
    BreakDuration = TimeSpan.FromSeconds(30)  // stay open (fail fast) for 30s before testing recovery
});
```

**Why this specifically prevents cascading failure:** Once the circuit "opens," Service A stops even ATTEMPTING calls to B for the cooldown period — failing FAST instead of hanging, which frees A's own threads/resources immediately instead of holding them hostage waiting on a struggling dependency. This protects A's ability to keep serving requests that DON'T depend on B, and gives B breathing room to recover instead of being hit with continuous retry traffic.

**The technique — Bulkhead Isolation (the complementary pattern):**

```csharp
builder.AddConcurrencyLimiter(maxConcurrency: 10, queueLimit: 5);
```
**Why this matters beyond the circuit breaker:** Named after ship bulkheads (compartments that stop a hull breach from flooding the ENTIRE ship), this limits how many concurrent calls/resources any ONE dependency can consume — so if Service B monopolizes threads, it can only take DOWN the resources allocated to it specifically, not your entire application's thread pool, leaving capacity for calls to OTHER, healthy dependencies.

---

# 3. Timeout Handling — Why Every External Call Needs an Explicit One

**The problem without an explicit timeout:** A hung call to a downstream service (Azure SQL, another microservice, a third-party API) can wait INDEFINITELY by default, silently consuming a thread/connection forever, and the caller never gets a response to act on.

```csharp
builder.AddTimeout(TimeSpan.FromSeconds(5));
```

**Why timeout VALUES need to be chosen deliberately, not just "always 30 seconds":** Too short a timeout causes false failures on requests that were just slightly slow but would have succeeded; too long a timeout means a genuinely hung dependency ties up your resources for that entire duration before you learn something's wrong. The right value comes from measuring your dependency's ACTUAL p99 latency under normal load, and setting the timeout with reasonable margin above that — not a guess.

---

# 4. Database Connection Failures & Exhaustion

## 4.1 Connection Pool Exhaustion

**What it is:** Your app opens more database connections than the pool/database allows, so new requests wait for a connection to free up, or fail outright with a pool-timeout exception.

**Why it happens:** Not disposing `DbContext`/connections properly (not using `using`/dependency-injected scoped lifetimes correctly), or genuinely too much concurrent load for the configured max pool size.

```csharp
// Correct - scoped DbContext lifetime automatically disposed at the end of the request
builder.Services.AddDbContext<AppDbContext>(options => options.UseSqlServer(connectionString));
// Connection string can tune pool size explicitly:
// "...;Max Pool Size=200;Min Pool Size=10;"
```

**Interview-relevant technique — Retry on transient SQL errors specifically (EF Core's built-in resiliency):**
```csharp
options.UseSqlServer(connectionString, sqlOptions => sqlOptions.EnableRetryOnFailure(maxRetryCount: 5));
```
**Why this exists as a SEPARATE mechanism from a generic Polly retry:** EF Core's execution strategy understands database-specific transient error CODES (specific SQL Server error numbers known to be transient, like a brief failover) and correctly handles retrying an entire OPERATION (including any surrounding transaction) safely — a naive generic retry wrapped around EF Core calls can cause subtle bugs if a transaction was partially committed before the failure.

## 4.2 Azure SQL Throttling / DTU Exhaustion

**What it is:** Azure SQL enforces resource limits per pricing tier (DTU or vCore) — if your app exceeds them (too many concurrent queries, an expensive unindexed query run repeatedly), Azure SQL throttles or rejects new requests.

**How to detect it:** Query `sys.dm_db_resource_stats` for recent CPU/IO/log utilization percentages, or monitor `Azure SQL Database DTU percentage` metrics in Azure Monitor.

**Techniques:** Scale UP the tier (more DTUs/vCores) if genuinely under-provisioned; add missing indexes to reduce per-query resource cost (Section on Indexes in your SQL guide); implement caching (Section 8 below) to reduce redundant query load; and apply EF Core's retry-on-failure (above) since throttling responses ARE classified as transient by SQL Server's error codes.

## 4.3 Failover to a Geo-Replicated Secondary

**What it is:** If the primary Azure SQL region has an outage, a geo-replicated secondary can be failed-over-to for continued availability, at the cost of some data loss risk (asynchronous replication means the secondary might be slightly behind).

**The technique — Active Geo-Replication with auto-failover groups:** Configure a failover group so your connection string points at a LISTENER endpoint that automatically redirects to whichever replica is currently primary — your application code doesn't need to know which physical region is active at any given moment.

---

# 5. Rate Limiting / Throttling (429 Too Many Requests)

**Where this happens across Azure services:** Cosmos DB (Request Unit exhaustion), Azure SQL, Service Bus, and any API you call (including your own, if you implement rate limiting) can all return `429`.

**The technique — respect the `Retry-After` header, don't just blindly retry immediately:**

```csharp
public async Task<T> ExecuteWithRetryAsync<T>(Func<Task<T>> operation)
{
    try { return await operation(); }
    catch (CosmosException ex) when (ex.StatusCode == (HttpStatusCode)429)
    {
        await Task.Delay(ex.RetryAfter ?? TimeSpan.FromSeconds(1));   // Cosmos SDK provides the exact wait time
        return await operation();
    }
}
```

**Why this specific detail matters:** The service TELLS you exactly how long to wait before its capacity resets — ignoring that and retrying immediately (or on your own fixed schedule) just gets you throttled again immediately, wasting the retry attempt. Cosmos DB's SDK actually handles this automatically by default in most cases, but understanding WHY matters for explaining the pattern generally (including for services that don't auto-handle it).

**The architectural technique — provision appropriately AND design around it:** For Cosmos DB specifically, choose Request Units (RU/s) based on MEASURED actual query cost (using the SDK's request charge diagnostics), not a guess, and consider **autoscale RU/s** so provisioned throughput adjusts automatically with demand instead of requiring manual tuning.

---

# 6. Message Queue Failures — Poison Messages & Dead-Lettering

**What it is:** A message that repeatedly fails processing (due to a bug, or malformed data) would, without safeguards, be retried FOREVER, blocking every message behind it in the queue.

**The technique — Dead-Letter Queue (built into Azure Service Bus):**

```csharp
var processor = client.CreateProcessor("orders-queue", new ServiceBusProcessorOptions { MaxAutoLockRenewalDuration = TimeSpan.FromMinutes(5) });
processor.ProcessMessageAsync += async args =>
{
    try { await ProcessOrderAsync(args.Message); await args.CompleteMessageAsync(args.Message); }
    catch (Exception ex)
    {
        if (args.Message.DeliveryCount >= 5)
            await args.DeadLetterMessageAsync(args.Message, "MaxRetriesExceeded", ex.Message);   // move aside, stop blocking the queue
        else
            await args.AbandonMessageAsync(args.Message);   // return to queue for another attempt
    }
};
```

**Why this is a genuinely important failure-handling detail:** Without explicit dead-lettering logic, a single bad message can silently halt processing of an ENTIRE queue behind it (if your consumer keeps re-reading and re-failing on the SAME message first), causing a much bigger outage than the one bad message alone warranted.

**The related technique — idempotent consumers (covered in depth in your EDA guide):** Since Service Bus guarantees AT-LEAST-once delivery, a message might be delivered twice even without failure — handlers must be safe to process the same message more than once without duplicating side effects.

---

# 7. Authentication & Token Expiry Failures

**What it is:** A JWT access token expires mid-session; the next API call fails with `401 Unauthorized`, and without handling, the user sees a broken app or is unexpectedly logged out.

**The technique — Automatic refresh-and-retry via interceptor (Angular/React), covered fully in your API/Auth guide:**

```typescript
// Angular interceptor - on 401, silently refresh and retry the ORIGINAL failed request
catchError(error => {
  if (error.status === 401) {
    return authService.refreshToken().pipe(
      switchMap(newToken => next(req.clone({ setHeaders: { Authorization: `Bearer ${newToken}` } })))
    );
  }
  return throwError(() => error);
})
```

**The failure mode to specifically guard against — refresh token ALSO expired/invalid:** If the refresh itself fails, the interceptor must stop retrying and redirect to login instead of looping — a common bug is an infinite refresh-retry loop when BOTH tokens are invalid.

**Backend-side technique — Managed Identity avoids this class of failure entirely for service-to-service calls:** Since Managed Identity tokens are automatically obtained and refreshed by the Azure SDK/platform under the hood, there's no manually-managed token lifecycle to get wrong for service-to-Azure-resource authentication (only user-facing JWT flows need the explicit refresh handling above).

---

# 8. Reducing Failure Exposure — Caching as a Resilience Technique, Not Just Performance

**Why caching belongs in a FAILURE-handling discussion, not just a performance one:** If your database or downstream API becomes temporarily unavailable, and you have NO cache, every single request depending on that data fails immediately. A cache can serve slightly-stale data during an outage, dramatically reducing the user-visible IMPACT of a backend failure.

```csharp
builder.Services.AddStackExchangeRedisCache(options => options.Configuration = redisConnectionString);

public async Task<Product> GetProductAsync(int id)
{
    var cached = await _cache.GetStringAsync($"product:{id}");
    if (cached != null) return JsonSerializer.Deserialize<Product>(cached);

    try
    {
        var product = await _dbContext.Products.FindAsync(id);
        await _cache.SetStringAsync($"product:{id}", JsonSerializer.Serialize(product), new DistributedCacheEntryOptions { AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10) });
        return product;
    }
    catch (SqlException) when (await _cache.GetStringAsync($"product:{id}:stale") is string stale)
    {
        return JsonSerializer.Deserialize<Product>(stale);   // fallback to a longer-lived "stale" copy during an outage
    }
}
```
**Why keeping a separate longer-lived "stale" fallback copy is a genuinely advanced technique:** A normal cache entry might expire before an outage even starts. Keeping an intentionally longer-retained fallback copy specifically for "serve something rather than nothing during an outage" is a deliberate resilience design choice, distinct from normal performance caching with short TTLs.

---

# 9. Regional Outages & Disaster Recovery

**What it is:** An entire Azure region becomes unavailable (rare, but has happened) — every resource hosted only in that region goes down together.

**The techniques, layered:**
- **Availability Zones** — protects against a single DATA CENTER failure within a region (different physical buildings, same region) — the first, cheapest layer of protection.
- **Multi-region deployment + Azure Front Door** — deploys your App Service/Container Apps to MULTIPLE regions, with Front Door automatically routing traffic to a healthy region if one goes down (health-probe based failover).
- **Geo-replicated data (Azure SQL failover groups, Cosmos DB multi-region writes)** — ensures your DATA is also available in the secondary region, not just your compute — a multi-region APP with single-region DATA still fully fails if that data region goes down.

**The genuinely important, often-missed detail — RTO vs RPO:**

| Term | Meaning |
|---|---|
| RTO (Recovery Time Objective) | How long you're willing to be DOWN before service is restored |
| RPO (Recovery Point Objective) | How much DATA (measured in time) you're willing to potentially lose |

**Why this distinction drives real architecture decisions:** A tight RPO (near-zero data loss tolerance) requires SYNCHRONOUS replication, which has a latency/availability cost on every write. A looser RPO allows ASYNCHRONOUS replication (cheaper, faster normal-operation writes) at the cost of potentially losing the last few seconds/minutes of writes during an actual failover. Choosing the right replication strategy REQUIRES knowing your business's actual RTO/RPO requirements — "always use synchronous" or "always use asynchronous" without that context is architecturally wrong for one direction or the other.

---

# 10. Frontend-Specific Failure Handling (React & Angular)

## 10.1 Network Failure / Offline Detection

```typescript
// Angular - detecting connectivity loss
window.addEventListener('offline', () => this.notificationService.show('You are offline'));
window.addEventListener('online', () => this.notificationService.show('Back online'));
```
```jsx
// React equivalent
useEffect(() => {
  const handleOffline = () => setIsOffline(true);
  const handleOnline = () => setIsOffline(false);
  window.addEventListener('offline', handleOffline);
  window.addEventListener('online', handleOnline);
  return () => { window.removeEventListener('offline', handleOffline); window.removeEventListener('online', handleOnline); };
}, []);
```

**Why this matters beyond just showing a message:** Without detecting offline state explicitly, a user on a flaky connection sees confusing, generic error messages ("something went wrong") for what's actually a simple connectivity issue — explicit offline detection lets you show an ACCURATE, actionable message ("You're offline — changes will sync when reconnected") and can drive different behavior (like queuing actions locally to retry once back online).

## 10.2 Retry Failed Requests on the Frontend

```jsx
// React Query - built-in retry with backoff, exactly the resilience pattern discussed in Section 1, on the client side
const { data } = useQuery({
  queryKey: ['products'],
  queryFn: fetchProducts,
  retry: 3,
  retryDelay: attempt => Math.min(1000 * 2 ** attempt, 30000)   // exponential backoff, capped
});
```

## 10.3 SignalR Connection Drops — Reconnection Handling

**The problem:** A WebSocket connection (SignalR) can drop due to network changes (switching WiFi, going through a tunnel), and without explicit handling, the app silently stops receiving real-time updates with no indication to the user.

```typescript
const connection = new signalR.HubConnectionBuilder()
  .withUrl('/notificationHub')
  .withAutomaticReconnect([0, 2000, 10000, 30000])   // retry immediately, then with increasing delay
  .build();

connection.onreconnecting(() => this.connectionStatus.set('Reconnecting...'));
connection.onreconnected(() => this.connectionStatus.set('Connected'));
connection.onclose(() => this.connectionStatus.set('Disconnected - please refresh'));
```
**Why showing connection STATE to the user matters:** Without this, a user might not realize they've stopped receiving live updates at all (silent failure is worse than a visible one) — showing "Reconnecting..." sets correct expectations, and `onclose` (permanent failure after exhausting the reconnect attempts) tells the user an actual page refresh is needed.

## 10.4 Graceful Degradation for Failed API Calls

```jsx
function ProductList() {
  const { data, error, isLoading } = useQuery({ queryKey: ['products'], queryFn: fetchProducts });
  if (isLoading) return <Spinner />;
  if (error) return <ErrorBanner message="Couldn't load products. Showing cached results." fallback={<CachedProductList />} />;
  return <ActualProductList data={data} />;
}
```
**Why "graceful degradation" beats a hard error screen:** Showing a full-page error for ONE failed API call (when the rest of the app/page might still be usable) is a worse user experience than degrading just that ONE section while everything else continues working — this is the frontend equivalent of the Bulkhead pattern (Section 2), isolating failure impact to just the affected piece.

---

# 11. Deployment Failures — Why Rollback Strategy Matters As Much As Deployment Strategy

**What it is:** A new deployment introduces a bug or performance regression that wasn't caught in testing, discovered only after it's live.

**The technique — Deployment Slots + Swap (covered in your Azure guide) as a rollback mechanism, not just a staging tool:** Since a slot swap is a fast routing change, swapping BACK to the previous slot is an equally fast rollback — far faster than redeploying the previous version's build from scratch.

**The technique — Health checks driving automated rollback:**
```csharp
builder.Services.AddHealthChecks().AddSqlServer(connectionString).AddCheck<CustomBusinessLogicCheck>("business-rules");
app.MapHealthChecks("/health");
```
**Why wiring health checks INTO the deployment pipeline matters:** A deployment pipeline that automatically checks `/health` after swapping, and automatically swaps BACK if the health check fails, catches broken deployments within seconds/minutes — versus relying on a human noticing user complaints or dashboards, which is far slower and more damaging.

**The technique — Canary/gradual rollout instead of all-at-once:** Azure Front Door / Traffic Manager can route a small PERCENTAGE of traffic to the new version first, gradually increasing if error rates stay normal — limiting the BLAST RADIUS of a bad deployment to a small fraction of users instead of everyone at once.

---

# 12. Monitoring & Detecting Failures Before Users Report Them

**Why detection technique matters as much as the fix:** A perfect resilience strategy is useless if you don't know a failure is HAPPENING until users complain — proactive detection is what makes fast response possible.

```csharp
builder.Services.AddApplicationInsightsTelemetry();
```
```kql
// Application Insights - alert query: error rate spike
requests
| where timestamp > ago(15m)
| summarize FailureRate = countif(success == false) * 100.0 / count() by bin(timestamp, 5m)
| where FailureRate > 5
```

**The technique — Alerts tied to Action Groups for automatic notification:**
```bash
az monitor metrics alert create --name HighErrorRate --resource-group MyRG \
  --condition "avg exceptions/server > 10" --action myActionGroup
```

**Why alerting on LEADING indicators (rising latency, rising retry counts) beats only alerting on hard failures:** By the time your app is fully DOWN, users are already impacted. Monitoring rising latency or an increasing circuit-breaker trip rate can catch a DEGRADING dependency before it fully fails, giving you time to react (scale up, investigate) before a full outage occurs.

---

# 13. Chaos Engineering — Proactively Testing Failure Handling

**What it is:** Deliberately injecting failures (killing an instance, adding artificial latency, blocking a dependency) into a system to verify your resilience mechanisms ACTUALLY work, rather than assuming they do because the code looks right.

**Why this matters — a genuinely senior-level point:** Untested resilience code is a common source of production surprises — a circuit breaker configured with a typo'd threshold, or a retry policy that doesn't actually cover the exception type actually thrown in practice, often isn't discovered until a REAL failure happens, at the worst possible time. **Azure Chaos Studio** is Azure's managed service for deliberately injecting failures (VM shutdown, network latency, CPU pressure) into a controlled test environment specifically to validate resilience mechanisms work as designed BEFORE a real incident tests them for the first time.

---

## Master Summary Table — Failure Scenario → Technique

| Failure Scenario | Primary Technique |
|---|---|
| Transient network blip | Retry with exponential backoff + jitter |
| Downstream service degraded/down | Circuit breaker |
| One dependency monopolizing resources | Bulkhead isolation |
| Call hanging indefinitely | Explicit timeout |
| DB connection pool exhaustion | Proper DbContext lifetime + EF Core retry-on-failure |
| Azure SQL/Cosmos throttling (429) | Respect Retry-After, autoscale provisioning |
| Poison message blocking a queue | Dead-letter queue after max delivery count |
| Duplicate message delivery | Idempotent consumers |
| Access token expired | Auto-refresh interceptor with redirect-to-login fallback |
| Backend temporarily unavailable | Caching with stale-data fallback |
| Entire region down | Multi-region deployment + Front Door + geo-replicated data |
| Bad deployment | Slots for fast rollback + automated health-check-driven rollback |
| Frontend network loss | Online/offline detection + client-side retry (React Query, etc.) |
| SignalR connection drop | withAutomaticReconnect + visible connection state |
| Unknown/undetected failures | Application Insights alerts on leading indicators |
| Untested resilience code | Chaos Engineering (Azure Chaos Studio) |

---

## Final Interview Framing

The strongest way to answer ANY "how would you handle failure X" question is the same shape used throughout this guide: **name the specific failure mode → explain WHY it happens (not just what it is) → name the specific pattern/technique → explain the ONE non-obvious detail that shows real experience** (jitter in retries, respecting Retry-After, idempotent consumers for at-least-once delivery, RTO/RPO driving replication choice). Interviewers assessing resilience/reliability experience are almost always listening for whether you understand the FAILURE MODE deeply, not just whether you can name "Polly" or "circuit breaker" as buzzwords.
