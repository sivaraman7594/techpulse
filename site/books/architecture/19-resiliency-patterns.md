<!-- part: Distributed Systems Patterns -->
# Resiliency Patterns
> Retries, circuit breakers, bulkheads, timeouts, rate limiting and health checks let a system keep working when its dependencies misbehave.

## Designing for failure
In a distributed system, failure is normal: networks drop packets, dependencies slow down, instances restart, quotas are exceeded. The fallacies of distributed computing begin with "the network is reliable". **Resilience** is the ability to absorb faults and recover without a total outage. The aim is graceful degradation, not the absence of failure.

Faults fall into two classes. **Transient faults** (a brief network glitch, throttling, a failover) disappear if you try again. **Persistent faults** (a dead dependency, a bad deployment) do not, and retrying them makes things worse. Good resilience combines patterns that handle each class.

```mermaid
flowchart LR
    R["Request"] --> RL["Rate limiter"]
    RL --> BH["Bulkhead"]
    BH --> CB["Circuit breaker"]
    CB --> RT["Retry with backoff"]
    RT --> TO["Timeout"]
    TO --> D["Dependency"]
```

Order matters. A common arrangement (outermost to innermost): rate limiter or bulkhead, circuit breaker, retry, timeout per attempt. Libraries such as Polly (and `Microsoft.Extensions.Http.Resilience` in .NET), resilience4j (Java), tenacity and pybreaker (Python) provide these as composable pipelines.

## Timeout
**Intent:** never wait forever. Every network call needs a deadline.

**Problem:** without timeouts, a hung dependency holds threads and connections until the caller itself runs out of resources, causing cascading failure. Many default HTTP clients have very long or infinite timeouts.

Guidelines:
- Set timeouts below the caller's own timeout. If the user-facing deadline is 3 seconds, an inner call cannot use 10.
- Use a **per-attempt timeout** and an **overall deadline**; propagate remaining deadline downstream (gRPC deadlines, `CancellationToken` in .NET).
- Base values on measured percentiles (for example slightly above p99 of healthy behaviour).
- Distinguish connect timeout from read timeout.

```csharp
using var cts = CancellationTokenSource.CreateLinkedTokenSource(ct);
cts.CancelAfter(TimeSpan.FromSeconds(2));
var response = await _http.GetAsync(url, cts.Token);
```

## Retry with backoff and jitter
**Intent:** transparently recover from transient faults by repeating the operation.

Naive immediate retries are dangerous: if a service is overloaded, many clients retrying at once amplify the load (a **retry storm** or thundering herd). Use:
- **Exponential backoff:** wait 1s, 2s, 4s, 8s between attempts.
- **Jitter:** add randomness so clients do not retry in lockstep. "Full jitter" picks a random delay between 0 and the exponential cap.
- **Maximum attempts** and a cap on total time.
- **Retry only idempotent operations**, or use idempotency keys (Chapter 16); retrying "charge card" without one can double charge.
- **Retry only retryable errors:** timeouts, 429, 503, connection resets. Do not retry 400 or 404.
- Honour `Retry-After` headers.
- **Retry budget:** limit retries to a fraction of traffic, and avoid retrying at multiple layers, which multiplies attempts (three layers each retrying three times produce 27 calls).

```python
from tenacity import retry, stop_after_attempt, wait_random_exponential, retry_if_exception_type

@retry(stop=stop_after_attempt(5),
       wait=wait_random_exponential(multiplier=0.5, max=20),
       retry=retry_if_exception_type(TransientError))
def call_inventory(sku):
    return http.get(f"/stock/{sku}", timeout=2)
```

## Circuit breaker
**Intent:** stop calling a dependency that is failing, give it time to recover and fail fast in the meantime.

**Problem:** retrying a dead dependency wastes resources and delays the caller. A circuit breaker watches calls and trips.

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> Open : "failure threshold reached"
    Open --> HalfOpen : "break duration elapsed"
    HalfOpen --> Closed : "trial calls succeed"
    HalfOpen --> Open : "trial call fails"
```

- **Closed:** calls flow normally; failures are counted over a sliding window.
- **Open:** calls fail immediately (or use a fallback) without touching the dependency.
- **Half-open:** after a cooldown, a few trial calls test recovery; success closes the breaker, failure reopens it.

Configure by failure ratio over a minimum throughput (for example 50 percent of at least 20 calls in 30 seconds) rather than a raw count. Pair it with a **fallback**: cached data, default value, degraded feature or a queued request. Emit metrics when circuits open, as that is a key operational signal.

```csharp
builder.Services.AddHttpClient("inventory")
    .AddResilienceHandler("inventory", pipeline =>
    {
        pipeline.AddTimeout(TimeSpan.FromSeconds(5));
        pipeline.AddRetry(new HttpRetryStrategyOptions
        {
            MaxRetryAttempts = 3, BackoffType = DelayBackoffType.Exponential, UseJitter = true
        });
        pipeline.AddCircuitBreaker(new HttpCircuitBreakerStrategyOptions
        {
            FailureRatio = 0.5, MinimumThroughput = 20,
            SamplingDuration = TimeSpan.FromSeconds(30),
            BreakDuration = TimeSpan.FromSeconds(15)
        });
    });
```

## Bulkhead
**Intent:** isolate resources so a failure in one part does not sink the rest, like watertight compartments in a ship.

**Problem:** one slow dependency consumes all threads or connections in a shared pool, starving unrelated features.

Implementations:
- **Concurrency limits** (semaphores) per dependency: at most 20 concurrent calls to the reporting service.
- **Separate thread or connection pools** per downstream.
- **Separate processes, queues or deployments** for critical versus non-critical workloads (the checkout path separate from the recommendation path).
- **Cell-based architecture:** replicate the whole stack in isolated cells, each serving a subset of customers, limiting blast radius.

```mermaid
flowchart TD
    A["Incoming requests"] --> P1["Pool: payments (20)"]
    A --> P2["Pool: recommendations (5)"]
    P1 --> S1["Payments service"]
    P2 --> S2["Recommendations service"]
```

If recommendations hang, its small pool fills and those calls are rejected quickly, while payments continue.

## Rate limiting and load shedding
**Intent:** protect a service from being overwhelmed, whether by abusive clients, buggy retry loops or genuine spikes.

Algorithms:
- **Fixed window:** N requests per interval; simple but allows bursts at window edges.
- **Sliding window:** smooths edge bursts.
- **Token bucket:** tokens refill at a steady rate; each request spends one; allows controlled bursts.
- **Leaky bucket:** processes at a steady rate, queueing or dropping excess.
- **Concurrency limiter:** caps in-flight requests.

Return **HTTP 429 Too Many Requests** with a `Retry-After` header. Apply limits per client, API key, tenant or IP, at the edge (an API gateway such as Azure API Management) and sometimes in the service. **Load shedding** rejects low-priority work when the system is saturated, prioritising critical traffic. **Backpressure** pushes the signal upstream, for example by bounded queues. Distributed rate limiting needs shared state (Redis) or approximate local limits.

```csharp
builder.Services.AddRateLimiter(o => o.AddTokenBucketLimiter("api", opt =>
{
    opt.TokenLimit = 100;
    opt.TokensPerPeriod = 20;
    opt.ReplenishmentPeriod = TimeSpan.FromSeconds(1);
    opt.QueueLimit = 0;
}));
```

## Health checks and related patterns
**Health endpoint monitoring:** expose endpoints that report status, used by load balancers, orchestrators and monitors.
- **Liveness:** is the process alive? If not, restart it. Keep it cheap and independent of dependencies, otherwise a database outage restarts every healthy instance.
- **Readiness:** can it serve traffic now? Include critical dependencies; if not ready, remove from rotation without restarting.
- **Startup:** has initialisation finished? Prevents premature liveness failures for slow starters.

```python
@app.get("/health/live")
def live(): return {"status": "ok"}

@app.get("/health/ready")
def ready():
    ok = db.ping() and cache.ping()
    return Response(status_code=200 if ok else 503)
```

Related practices: **graceful degradation** (serve cached or partial results), **fallbacks**, **queue-based load levelling** (Chapter 16), **redundancy across zones and regions**, **leader election**, **chaos engineering** (injecting failures deliberately, as with Azure Chaos Studio) and **hedged requests** (a second request if the first is slow, for idempotent reads).

## Trade-offs
- Each mechanism adds configuration that must be tuned with data; poor settings can hurt (timeouts too short cause false failures; retries without jitter cause storms).
- Combinations interact; test them under realistic fault injection.
- Fallbacks hide failures, so surface them in metrics.
- Resilience does not replace capacity planning.

**Real-world example.** A product page calls pricing, inventory and recommendations. Recommendations start timing out. The 5-concurrency bulkhead fills, its circuit breaker opens after a burst of failures, and the page renders without recommendations while pricing and inventory remain fast. The breaker half-opens after 30 seconds, probes, and closes once recommendations recover. Dashboards and alerts show the circuit transitions.

## Key points
- Distinguish transient from persistent faults; retries suit only the former.
- Always set timeouts, and keep inner timeouts shorter than outer deadlines.
- Retry with exponential backoff and jitter, only for idempotent, retryable errors, at one layer.
- Circuit breakers fail fast with closed, open and half-open states and should pair with fallbacks.
- Bulkheads isolate resource pools so one failing dependency cannot starve everything.
- Rate limiting (token bucket and others) protects services and returns 429 with Retry-After.
- Liveness checks should not depend on external services; readiness checks may.
- Test resilience with fault injection and monitor breaker, retry and shedding metrics.

## Quiz
Q: Why add jitter to exponential backoff?
- [ ] To make retries slower overall
- [x] To prevent many clients from retrying at the same moments
- [ ] To avoid timeouts

Why: Randomised delays spread retries out and avoid synchronised retry storms.

Q: What happens in the half-open state of a circuit breaker?
- [ ] All calls are blocked permanently
- [ ] All calls flow normally without monitoring
- [x] A limited number of trial calls test whether the dependency recovered

Why: Success closes the circuit and failure reopens it.

Q: What does the bulkhead pattern protect against?
- [ ] Malformed requests
- [x] A failing dependency exhausting shared resources and affecting unrelated features
- [ ] Database deadlocks

Why: Separate resource pools limit the blast radius of a slow or failing dependency.

Q: Why should a liveness probe avoid checking external dependencies?
- [x] A dependency outage would cause healthy instances to be restarted needlessly
- [ ] Liveness probes cannot make network calls
- [ ] Dependencies never fail

Why: Liveness should reflect only whether the process itself needs restarting; readiness handles dependencies.
