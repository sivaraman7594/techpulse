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

**How it flows — one call through the resilience pipeline**

```mermaid
flowchart LR
  REQ["Request<br/>GET /products/42"]:::input --> FB["Fallback<br/>outermost, sees all failures"]:::logic
  FB --> BH{"Bulkhead<br/>free slot of 20?"}:::logic
  BH -->|no| REJ["Rejected fast<br/>429 or fallback"]:::warn
  BH -->|yes| CB{"Circuit<br/>closed?"}:::logic
  CB -->|open| FAST["Fail fast<br/>no call made"]:::warn
  CB -->|closed| RT["Retry loop<br/>backoff plus jitter"]:::step
  RT --> TO["Timeout per attempt<br/>1 s"]:::step
  TO --> DEP["Dependency<br/>pricing service"]:::data
  DEP --> OK["Response<br/>returned to caller"]:::output
  REJ --> FB2["Cached or default value<br/>degraded result"]:::output
  FAST --> FB2
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The request passes the outer protections first and only reaches the dependency if there is capacity and the circuit is closed. Rejections and open circuits end in a fallback, so the user gets a degraded answer instead of an error.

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

**How it flows — deciding whether and when to retry**

```mermaid
flowchart TD
  F["Call failed<br/>timeout, 503, 400..."]:::warn --> E{"Retryable error?<br/>timeout, 429, 503, reset"}:::logic
  E -->|no, e.g. 400 or 404| GU["Give up<br/>return error"]:::warn
  E -->|yes| I{"Idempotent or<br/>has idempotency key?"}:::logic
  I -->|no| GU
  I -->|yes| A{"Attempts and total<br/>time within budget?"}:::logic
  A -->|no| GU
  A -->|yes| W["Wait<br/>random(0, min(cap, base x 2^n))"]:::step
  W --> RA["Retry call<br/>honour Retry-After"]:::step
  RA -->|success| OK["Result returned"]:::output
  RA -->|fails again| F
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Three checks gate every retry: the error must be transient, the operation must be safe to repeat, and the budget must remain. The wait grows exponentially with full jitter so clients do not retry in lockstep.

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
    Closed --> Open : failure threshold reached
    Open --> HalfOpen : break duration elapsed
    HalfOpen --> Closed : trial calls succeed
    HalfOpen --> Open : trial call fails
```

- **Closed:** calls flow normally; failures are counted over a sliding window.
- **Open:** calls fail immediately (or use a fallback) without touching the dependency.
- **Half-open:** after a cooldown, a few trial calls test recovery; success closes the breaker, failure reopens it.

**How it flows — a call through the circuit breaker**

```mermaid
flowchart LR
  C["Caller<br/>invokes dependency"]:::input --> ST{"Breaker state?"}:::logic
  ST -->|open| FF["Fail fast<br/>return fallback, no network"]:::warn
  ST -->|closed| CALL["Call dependency<br/>count result in window"]:::step
  ST -->|half-open| TR["Allow trial call<br/>few probes only"]:::step
  CALL --> R{"Failure ratio >= 50%<br/>of 20+ calls in 30 s?"}:::logic
  R -->|yes| TRIP["Trip to open<br/>wait 15 s, emit metric"]:::warn
  R -->|no| OK["Stay closed<br/>return response"]:::output
  TR -->|success| CL["Close breaker<br/>reset counters"]:::data
  TR -->|failure| TRIP
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The breaker decides per call based on its state. Failures are counted in a sliding window, tripping opens the circuit, and a cooldown followed by trial calls decides whether to close it again.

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

**How it flows — startup, liveness and readiness probes**

```mermaid
flowchart LR
  START["Container starts<br/>slow initialisation"]:::input --> SP{"Startup probe<br/>/health/startup ok?"}:::logic
  SP -->|no, keep waiting| SP
  SP -->|yes| LP{"Liveness probe<br/>/health/live ok?"}:::logic
  LP -->|3 failures| RS["Restart container<br/>process is stuck"]:::warn
  LP -->|ok| RP{"Readiness probe<br/>db and cache reachable?"}:::logic
  RP -->|no| OUT["Removed from rotation<br/>no restart, 503"]:::warn
  RP -->|yes| LB["Load balancer sends traffic<br/>instance is in rotation"]:::output
  RS --> START
  OUT --> RP
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Startup protects slow starters from premature restarts. Liveness restarts only a stuck process, while readiness quietly takes an instance out of rotation when a dependency is down.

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

## Going deeper

### Polly v8 pipeline for non-HTTP calls
The chapter shows the HTTP resilience handler. For any other call (a database, a gRPC client, an SDK) build a `ResiliencePipeline` explicitly, and remember that strategies run in the order added: the first is the outermost.

```csharp
builder.Services.AddResiliencePipeline("pricing", (pipeline, ctx) =>
{
    var logger = ctx.ServiceProvider.GetRequiredService<ILogger<Program>>();
    pipeline
        .AddFallback(new FallbackStrategyOptions<PriceQuote>
        {
            ShouldHandle = new PredicateBuilder<PriceQuote>()
                .Handle<BrokenCircuitException>().Handle<TimeoutRejectedException>(),
            FallbackAction = _ => Outcome.FromResultAsValueTask(PriceQuote.Cached)
        })
        .AddConcurrencyLimiter(permitLimit: 20, queueLimit: 10)       // bulkhead
        .AddCircuitBreaker(new CircuitBreakerStrategyOptions<PriceQuote>
        {
            FailureRatio = 0.5, MinimumThroughput = 20,
            SamplingDuration = TimeSpan.FromSeconds(30),
            BreakDuration = TimeSpan.FromSeconds(15),
            OnOpened = a => { logger.LogWarning("Pricing circuit OPEN"); return default; }
        })
        .AddRetry(new RetryStrategyOptions<PriceQuote>
        {
            MaxRetryAttempts = 3, Delay = TimeSpan.FromMilliseconds(200),
            BackoffType = DelayBackoffType.Exponential, UseJitter = true,
            ShouldHandle = new PredicateBuilder<PriceQuote>().Handle<HttpRequestException>()
        })
        .AddTimeout(TimeSpan.FromSeconds(1));                          // per attempt
});

// usage
public class PriceClient([FromKeyedServices("pricing")] ResiliencePipeline<PriceQuote> pipe, IPricingApi api)
{
    public ValueTask<PriceQuote> Get(string sku, CancellationToken ct) =>
        pipe.ExecuteAsync(async t => await api.GetAsync(sku, t), ct);
}
```

Note the order: fallback outermost (it must see circuit-open and timeout outcomes), then bulkhead, breaker, retry, and the timeout innermost so each attempt has its own deadline. Putting the breaker inside the retry would count each retry as a separate sample, which usually opens it too eagerly.

### Hedging for tail latency
```csharp
pipeline.AddHedging(new HedgingStrategyOptions<HttpResponseMessage>
{
    MaxHedgedAttempts = 1,
    Delay = TimeSpan.FromMilliseconds(150),       // roughly p95 of healthy latency
    ShouldHandle = new PredicateBuilder<HttpResponseMessage>()
        .HandleResult(r => (int)r.StatusCode >= 500)
});
```
Hedging sends a second request if the first is slower than the delay. Use it only for idempotent reads, and set the delay near p95, otherwise it simply adds load (a delay at p50 raises traffic by about 50 percent).

### Python: tenacity plus a circuit breaker
tenacity does not include a breaker, so combine it with `pybreaker` (or `aiobreaker` for asyncio). The breaker is outside the retry so retries within one logical call count once.

```python
import httpx, pybreaker
from tenacity import (retry, stop_after_attempt, stop_after_delay, wait_random_exponential,
                      retry_if_exception, before_sleep_log)

breaker = pybreaker.CircuitBreaker(fail_max=5, reset_timeout=15,
                                   exclude=[ClientError])      # 4xx must not trip it

def is_retryable(e: BaseException) -> bool:
    if isinstance(e, httpx.HTTPStatusError):
        return e.response.status_code in (429, 502, 503, 504)
    return isinstance(e, (httpx.ConnectError, httpx.ReadTimeout))

@breaker
@retry(stop=stop_after_attempt(4) | stop_after_delay(8),
       wait=wait_random_exponential(multiplier=0.25, max=5),
       retry=retry_if_exception(is_retryable),
       before_sleep=before_sleep_log(log, logging.WARNING), reraise=True)
async def get_price(client: httpx.AsyncClient, sku: str) -> dict:
    r = await client.get(f"/prices/{sku}", timeout=httpx.Timeout(1.0, connect=0.3))
    r.raise_for_status()
    return r.json()

@app.get("/products/{sku}")
async def product(sku: str):
    try:
        price = await get_price(app.state.http, sku)
    except pybreaker.CircuitBreakerError:
        price = cache.get(sku) or {"amount": None, "stale": True}   # fallback
    return {"sku": sku, "price": price}
```

`stop_after_attempt(4) | stop_after_delay(8)` enforces both a count and an overall deadline, which is the combination the chapter recommends.

### Retry amplification, with numbers
With three layers (browser, gateway, service) each making 3 attempts, one user click becomes up to 27 calls on the dependency. If the dependency's capacity is 1,000 rps and normal traffic is 700 rps, a 40 percent failure rate pushes effective load to roughly 700 x (1 + 0.4 + 0.16 + ...) which exceeds capacity, so failures increase and the system cannot recover: a **metastable failure**. Defences: retries at one layer only, retry budgets (for example at most 10 percent extra load), circuit breakers, and load shedding at the dependency.

### Failure scenarios, step by step
1. **Dependency slows from 50 ms to 20 s.** Without a timeout, threads pile up; with a 1 s timeout each call fails fast, the failure ratio crosses 50 percent over 20 calls, and the breaker opens. Callers get the fallback in microseconds.
2. **Half-open flapping.** The probe succeeds once but the dependency is still weak, the breaker closes, floods it and reopens. Mitigate with a larger `MinimumThroughput`, several required successes before closing, or a longer break duration with jitter.
3. **Deployment sends 503s for 10 seconds.** Three retries with exponential backoff (0.2, 0.4, 0.8 s with jitter) cover only 1.4 s. Either lengthen backoff to cover typical deploys or rely on readiness probes so new pods only receive traffic when ready.
4. **429 from a rate-limited upstream.** Honour `Retry-After`, do not trip the breaker (the dependency is healthy, just protecting itself), and slow your client with a local token bucket.

### Azure mapping and configuration
| Concern | Azure feature |
|---|---|
| Edge rate limit | API Management `rate-limit-by-key`, Front Door WAF rate rules |
| Retries on backend | APIM `retry` policy, Service Bus client retry options, Azure SDK built-in retry |
| Health probes | Container Apps probes, AKS probes, App Service health check, Front Door probes |
| Fault injection | Azure Chaos Studio |
| Regional failover | Front Door or Traffic Manager with health probes, zone-redundant services |

```xml
<inbound>
  <rate-limit-by-key calls="100" renewal-period="60"
      counter-key="@(context.Subscription.Id)" remaining-calls-variable-name="remaining" />
</inbound>
<backend>
  <retry condition="@(context.Response.StatusCode == 503)" count="2" interval="1" delta="1" first-fast-retry="true">
    <forward-request buffer-request-body="true" timeout="5" />
  </retry>
</backend>
```

```bicep
properties: {
  template: {
    containers: [{
      name: 'api'
      image: image
      probes: [
        { type: 'Startup',   httpGet: { path: '/health/startup', port: 8080 }, failureThreshold: 30, periodSeconds: 2 }
        { type: 'Liveness',  httpGet: { path: '/health/live',    port: 8080 }, periodSeconds: 10, failureThreshold: 3 }
        { type: 'Readiness', httpGet: { path: '/health/ready',   port: 8080 }, periodSeconds: 5,  failureThreshold: 2 }
      ]
    }]
  }
}
```

### Numbers and rules of thumb
- Timeout: roughly 2 to 3 times the p50 or just above p99 of healthy latency; never infinite.
- Retries: 2 to 3 attempts, first retry fast, total delay under the caller's deadline.
- Breaker: sample window 30 to 60 s, minimum throughput 10 to 20, break duration 15 to 60 s.
- Bulkhead size from Little's law: concurrency = throughput x latency. At 100 rps and 200 ms that is 20 in-flight; size the pool at 1.5 to 2 times that.
- Availability maths: five dependencies at 99.9 percent each give about 99.5 percent combined if all are required; every fallback that removes a hard dependency recovers availability.

### Senior-interview angles
- "Where do you put retries?" At one layer, close to the call that knows whether it is idempotent; everything above it should fail fast.
- "Why not retry on a timeout?" You can, but the original request may still be executing; require an idempotency key.
- "Circuit breaker versus rate limiter?" The breaker protects the caller from a failing dependency; the limiter protects the service from its callers.
- "What would you monitor?" Breaker state transitions, retry rate as a fraction of requests, rejected-by-bulkhead count, fallback ratio, and p99 per dependency.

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

Q: In a Polly pipeline with fallback, bulkhead, circuit breaker, retry and timeout, which strategy should be outermost?
- [ ] The per-attempt timeout
- [x] The fallback, so it can handle circuit-open, timeout and exhausted-retry outcomes
- [ ] The retry, so every strategy runs multiple times

Why: Strategies run outermost first, and only an outer fallback sees the failures produced by the inner ones.

Q: Three layers each retry a failing call three times. What can one user request cause at the dependency?
- [ ] 3 calls
- [ ] 9 calls
- [x] Up to 27 calls, which can push a struggling dependency into metastable failure

Why: Retries multiply across layers, so retry at one layer and use budgets and circuit breakers.
