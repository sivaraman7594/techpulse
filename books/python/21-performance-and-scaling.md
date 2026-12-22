<!-- part: FastAPI in production -->
# Performance and Scaling
> Measure first, then fix the real bottleneck: usually the database, blocking calls, or missing caching, and scale out with multiple Uvicorn workers behind a load balancer.

## Measure before you optimize

Performance work without measurement is guessing. Define targets as percentiles (for example p95 under 300 ms at 200 requests per second), find the slowest layer, change one thing, and measure again. In a typical FastAPI service the framework overhead is small; time goes to the database, downstream HTTP calls, serialization of large payloads, and accidental blocking.

```mermaid
flowchart LR
    Goal["Set latency and throughput target"] --> Load["Generate realistic load"]
    Load --> Observe["Observe: traces, metrics, profiler"]
    Observe --> Find["Find the dominant bottleneck"]
    Find --> Fix["Change one thing"]
    Fix --> Load
```

## Profiling

- **Request timing and tracing**: the OpenTelemetry spans from chapter 18 show how long each SQL statement and outbound call took inside a request. Start here.
- **py-spy** attaches to a running process without code changes and produces flame graphs: `py-spy record -o profile.svg --pid <pid>`. `py-spy dump` shows what each thread is doing, which exposes event-loop blocking.
- **cProfile / pyinstrument** for in-process profiling. `pyinstrument` works well with async code because it reports wall-clock time by call stack.
- **asyncio debug mode** (`PYTHONASYNCIODEBUG=1`, or `loop.slow_callback_duration`) logs callbacks that hold the loop too long.
- **Database tools**: slow query logs, `EXPLAIN` plans, Azure Query Performance Insight or SQL Server Query Store.

A simple profiling middleware for development:

```python
from fastapi import FastAPI, Request
from pyinstrument import Profiler

app = FastAPI()


@app.middleware("http")
async def profile_when_asked(request: Request, call_next):
    if request.query_params.get("profile") != "1":
        return await call_next(request)
    profiler = Profiler(interval=0.001, async_mode="enabled")
    profiler.start()
    await call_next(request)
    profiler.stop()
    from fastapi.responses import HTMLResponse
    return HTMLResponse(profiler.output_html())
```

Never expose that in production.

## Async database access and N+1 queries

**How it flows — N+1 versus eager loading**

```mermaid
flowchart LR
  A["GET /authors<br/>return 100 authors with books"]:::input --> B{"how are books loaded?"}:::logic
  B -->|lazy per author| C["1 query for authors<br/>+ 100 queries for books"]:::warn
  C --> D["101 round trips<br/>latency grows with rows"]:::warn
  B -->|selectinload or joinedload| E["Query 1: authors<br/>Query 2: books WHERE author_id IN (...)"]:::step
  E --> F["2 round trips total"]:::data
  F --> G["Fast, flat response time"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Touching a relationship inside a loop fires one query per row. Telling SQLAlchemy up front to load related rows in bulk turns hundreds of queries into one or two. In async code lazy loading also raises an error, which makes the mistake easy to spot.


The most common performance bug is the **N+1 query**: one query to fetch a list, then one more per row for a relationship. Fix with eager loading (`selectinload`, `joinedload`) or a single join. Other database wins:

- Add indexes for filter, join, and sort columns; confirm with the execution plan.
- Select only needed columns (`select(User.id, User.name)`) for list endpoints.
- Batch writes with `session.add_all` or Core `insert().values([...])`, and use `fast_executemany` on pyodbc.
- Keep transactions short and sized properly (chapter 16 pool arithmetic).
- Use async drivers (`asyncpg`, `aioodbc`) so many slow queries overlap on one event loop, or sync code in `def` endpoints with a sized threadpool.

## Caching with Redis

**How it flows — the cache-aside pattern**

```mermaid
flowchart LR
  A["GET /products/9"]:::input --> B["redis.get('product:9')"]:::step
  B --> C{"hit?"}:::logic
  C -->|yes| D["Deserialize JSON<br/>return in about 1 ms"]:::output
  C -->|no| E["Query the database"]:::step
  E --> F["redis.set('product:9', json, ex=300)<br/>TTL 5 minutes"]:::data
  F --> G["Return response"]:::output
  H["PUT /products/9<br/>data changes"]:::input --> I["Update database<br/>redis.delete('product:9')"]:::warn
  I --> C
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The app checks the cache first and only on a miss reads the database and fills the cache. A time-to-live and explicit invalidation on writes keep stale data from lingering.


Cache expensive, frequently read, rarely changing data. Redis (Azure Cache for Redis) is shared across workers and instances, unlike in-process dicts.

```python
import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import redis.asyncio as redis
from fastapi import FastAPI, Request


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    app.state.redis = redis.from_url("redis://localhost:6379/0", decode_responses=True)
    yield
    await app.state.redis.aclose()


app = FastAPI(lifespan=lifespan)


async def load_product_from_db(product_id: int) -> dict:
    return {"id": product_id, "name": "widget"}   # stand-in for a slow query


@app.get("/products/{product_id}")
async def product(product_id: int, request: Request):
    r: redis.Redis = request.app.state.redis
    key = f"product:{product_id}"
    if (hit := await r.get(key)) is not None:
        return json.loads(hit)
    data = await load_product_from_db(product_id)
    await r.set(key, json.dumps(data), ex=300)      # 5 minute TTL
    return data
```

This is the **cache-aside** pattern. Key rules: always set a TTL; invalidate or update the key when the source changes; namespace keys (`product:42`, include a version prefix such as `v2:`); and protect against a **cache stampede** (many requests recomputing a hot key at once) with a short lock or request coalescing. Treat the cache as optional: if Redis is down, fall back to the database rather than failing. Also use HTTP caching headers (`Cache-Control`, `ETag`) so clients and CDNs avoid requests entirely.

## Pagination

Never return an unbounded list. **Offset pagination** (`limit` and `offset`) is simple but gets slower for deep pages because the database still scans skipped rows, and results can shift as data changes. **Keyset (cursor) pagination** uses the last seen key and stays fast:

```python
from typing import Annotated

from fastapi import FastAPI, Query
from pydantic import BaseModel
from sqlalchemy import select

app = FastAPI()


class Page(BaseModel):
    items: list[dict]
    next_cursor: int | None


@app.get("/events", response_model=Page)
async def events(
    session: SessionDep,                      # from chapter 16
    after_id: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
):
    stmt = select(Event).where(Event.id > after_id).order_by(Event.id).limit(limit + 1)
    rows = (await session.scalars(stmt)).all()
    has_more = len(rows) > limit
    rows = rows[:limit]
    return Page(
        items=[{"id": e.id, "name": e.name} for e in rows],
        next_cursor=rows[-1].id if has_more else None,
    )
```

Fetching `limit + 1` rows tells you whether another page exists without a costly `COUNT(*)`. Cap `limit` with `le=` so clients cannot request a million rows.

## Rate limiting

**How it flows — a fixed-window rate limiter in Redis**

```mermaid
flowchart LR
  A["Request with API key or IP"]:::input --> B["Build key<br/>rl:client42:minute-123456"]:::step
  B --> C["Redis INCR key<br/>EXPIRE 60 on first hit"]:::data
  C --> D{"count above limit of 100?"}:::logic
  D -->|no| E["Handler runs<br/>X-RateLimit-Remaining header"]:::output
  D -->|yes| F["429 Too Many Requests<br/>Retry-After header"]:::warn
  F --> G["Client backs off and retries"]:::input
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each client gets a counter that expires at the end of its time window, and requests over the limit are rejected with 429. Keeping the counter in Redis makes the limit shared across all workers and instances.


Rate limiting protects capacity and fairness. Algorithms: fixed window (simple, bursts at edges), sliding window, and token bucket (smooth, allows controlled bursts). Counters must be shared, so use Redis when you have multiple workers.

```python
import time

import redis.asyncio as redis
from fastapi import Depends, FastAPI, HTTPException, Request

app = FastAPI()


def rate_limit(max_calls: int, window_seconds: int):
    async def dependency(request: Request) -> None:
        r: redis.Redis = request.app.state.redis
        who = request.client.host if request.client else "unknown"
        bucket = int(time.time() // window_seconds)
        key = f"rl:{who}:{request.url.path}:{bucket}"
        count = await r.incr(key)
        if count == 1:
            await r.expire(key, window_seconds)
        if count > max_calls:
            raise HTTPException(
                status_code=429,
                detail="Too many requests",
                headers={"Retry-After": str(window_seconds)},
            )
    return dependency


@app.post("/login", dependencies=[Depends(rate_limit(5, 60))])
async def login():
    return {"ok": True}
```

Libraries such as `slowapi` or `fastapi-limiter` package this pattern. Behind a proxy, use the real client IP (via `--proxy-headers` and trusted forwarded addresses), or key on the authenticated user or API key instead. Many teams enforce coarse limits at the edge (Azure API Management or Front Door) and fine limits in the app. Return `429` with `Retry-After`.

## Workers, processes, and scaling out

One Uvicorn process uses one CPU core for Python code because of the GIL. To use more cores, run multiple worker processes.

```text
# simplest: Uvicorn's own multi-process mode
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4

# FastAPI CLI
fastapi run app/main.py --workers 4

# Gunicorn as process manager with Uvicorn workers
gunicorn app.main:app -k uvicorn.workers.UvicornWorker -w 4 -b 0.0.0.0:8000 \
    --timeout 60 --graceful-timeout 30 --keep-alive 5
```

```mermaid
flowchart TD
    LB["Load balancer"] --> I1["Container instance 1"]
    LB --> I2["Container instance 2"]
    I1 --> W1["Worker process"]
    I1 --> W2["Worker process"]
    I2 --> W3["Worker process"]
    I2 --> W4["Worker process"]
    W1 --> Redis[("Redis")]
    W3 --> Db[("Database")]
```

Sizing guidance:

- A common start is workers equal to CPU cores (Gunicorn's old formula of 2 x cores + 1 suits sync workers, not async ones).
- On Kubernetes or Azure Container Apps, many teams run **one worker per container** and scale by replica count, letting the platform handle restarts and autoscaling. Use multiple workers per container when the container has several cores and you want simple vertical use.
- Each worker has its own memory, caches, and connection pool; multiply pool sizes accordingly.
- Workers share nothing: do not store state in module-level dicts. Use Redis or a database.
- Use Gunicorn's `--max-requests` with jitter to recycle workers if there is slow memory growth.
- Set `--forwarded-allow-ips` or `--proxy-headers` correctly behind a reverse proxy.
- Autoscale on concurrency or request rate, not only CPU, since I/O-bound APIs idle the CPU.

Other levers: `orjson` or `ujson` via `ORJSONResponse` for large JSON (mind that the default response class may change by version), Gzip compression for large responses, `uvloop` and `httptools` (installed with `uvicorn[standard]`), and avoiding huge response models that spend time in serialization.

## Load testing

Test with realistic traffic against a production-like environment, never production itself without care.

```python
# locustfile.py
from locust import HttpUser, between, task


class ApiUser(HttpUser):
    wait_time = between(0.5, 2)

    def on_start(self):
        r = self.client.post("/token", data={"username": "ada", "password": "s3cret"})
        self.headers = {"Authorization": f"Bearer {r.json()['access_token']}"}

    @task(5)
    def list_items(self):
        self.client.get("/items", headers=self.headers)

    @task(1)
    def create_item(self):
        self.client.post("/items", json={"name": "pen", "price": 1.5}, headers=self.headers)
```

```text
locust -f locustfile.py --host http://localhost:8000 --users 200 --spawn-rate 20 --run-time 5m --headless
```

Alternatives are k6 (JavaScript scripts, great CI integration), `wrk`, `hey`, and Azure Load Testing. Read p50, p95, and p99 latency, error rate, and throughput, and watch the server's CPU, memory, database CPU or DTU, and pool wait time while ramping. Increase users gradually to find the knee where latency climbs, and run a soak test (hours at moderate load) to catch leaks.

## Best practices

- Fix queries and blocking calls before adding workers or hardware.
- Cache with TTLs, and design for graceful degradation when the cache is unavailable.
- Paginate every collection and cap page size.
- Keep services stateless so any instance can serve any request.
- Add timeouts, retries with backoff, and circuit breakers on downstream calls.
- Track latency percentiles, not averages.
- Load test in CI or before major releases and compare against a baseline.

## Common mistakes

- Optimizing code that is not on the critical path.
- Scaling workers without raising database capacity, causing pool exhaustion.
- Caching without invalidation or TTL, serving stale data forever.
- Using `COUNT(*)` on every page request of a huge table.
- Storing counters or sessions in process memory when running multiple workers.
- Rate limiting by proxy IP, which throttles all users behind one gateway.

## Going deeper

### Cache-aside done properly: stampede lock, stale fallback, and a decorator

The chapter's cache-aside example would let 500 concurrent requests all hit the database when a hot key expires. This version adds a single-flight lock, jittered TTLs, and a safe fallback when Redis is down.

```python
# cache.py
import asyncio
import json
import random
from collections.abc import Awaitable, Callable
from typing import Any

import redis.asyncio as redis
from redis.exceptions import RedisError


async def cached(
    r: redis.Redis, key: str, ttl: int, loader: Callable[[], Awaitable[Any]]
) -> Any:
    try:
        if (hit := await r.get(key)) is not None:
            return json.loads(hit)
    except RedisError:
        return await loader()                      # cache is optional: degrade, do not fail

    lock = r.lock(f"lock:{key}", timeout=10, blocking_timeout=2)
    got = await lock.acquire()
    try:
        if not got:                                # someone else is recomputing; poll briefly
            for _ in range(10):
                await asyncio.sleep(0.1)
                if (hit := await r.get(key)) is not None:
                    return json.loads(hit)
            return await loader()
        if (hit := await r.get(key)) is not None:  # double-check after acquiring
            return json.loads(hit)
        value = await loader()
        await r.set(key, json.dumps(value), ex=ttl + random.randint(0, ttl // 10))  # jitter
        return value
    finally:
        if got:
            try:
                await lock.release()
            except RedisError:
                pass
```

```python
# main.py
from fastapi import FastAPI, Request, Response
from cache import cached

@app.get("/products/{pid}")
async def product(pid: int, request: Request, response: Response):
    data = await cached(request.app.state.redis, f"v2:product:{pid}", 300, lambda: load_product(pid))
    response.headers["Cache-Control"] = "public, max-age=30"
    return data
```

Measure the effect with a load run; typical numbers for a 40 ms SQL query behind a hot key look like this:

| Scenario | p50 | p95 | DB queries per 1,000 requests |
|---|---|---|---|
| No cache | 48 ms | 120 ms | 1,000 |
| Cache-aside, TTL 300 s | 3 ms | 9 ms | about 1 |
| Cache-aside without lock, key expiry under 500 concurrent users | 4 ms | 410 ms (spike) | burst of 500 |
| With single-flight lock | 4 ms | 55 ms | 1 per expiry |

### Faster JSON, response models, and streaming big exports

Serialization is often the hidden cost on list endpoints. Compare approaches:

```python
from fastapi import FastAPI
from fastapi.responses import ORJSONResponse, StreamingResponse
from pydantic import BaseModel, TypeAdapter

app = FastAPI(default_response_class=ORJSONResponse)    # needs: pip install orjson


class Row(BaseModel):
    id: int
    name: str


ROWS = TypeAdapter(list[Row])


@app.get("/rows-fast")
async def rows_fast():
    data = [{"id": i, "name": f"n{i}"} for i in range(50_000)]
    # skip response_model re-validation: validate once, return bytes-ready objects
    return ORJSONResponse(ROWS.dump_python(ROWS.validate_python(data), mode="json"))


@app.get("/export.ndjson")
async def export():
    async def gen():
        async for chunk in stream_rows_from_db():       # yields batches from a server-side cursor
            yield "".join(f'{{"id":{r.id}}}\n' for r in chunk)
    return StreamingResponse(gen(), media_type="application/x-ndjson")
```

Returning a `Response` object bypasses FastAPI's validate-then-serialize pass, which for 50,000 rows can cut tens of milliseconds, at the cost of losing the response filter; only do it for trusted internal shapes. For multi-megabyte results, stream (NDJSON or CSV) so memory stays flat and the first byte arrives immediately.

### Reference: performance APIs and flags

| API or flag | Effect |
|---|---|
| `uvicorn --workers N`, `--limit-concurrency N`, `--backlog N` | Process count; shed load with 503 beyond N connections; accept queue size |
| `--timeout-keep-alive 75` | Keep idle connections longer than the load balancer's idle timeout (Azure LB defaults near 4 minutes, Application Gateway 2 minutes) to avoid 502s |
| `--limit-max-requests N` | Recycle a worker after N requests (leak mitigation) |
| `gunicorn --max-requests 1000 --max-requests-jitter 100` | Same with jitter to avoid simultaneous restarts |
| `GZipMiddleware(minimum_size=1000)` | Compress large JSON; skip when Front Door already compresses |
| `ORJSONResponse` / `UJSONResponse` | Faster JSON encoding |
| `redis.asyncio.ConnectionPool(max_connections=)` | Cap Redis sockets per worker |
| `redis.set(key, val, nx=True, ex=ttl)` | Atomic "set if absent" for locks and idempotency keys |
| `asyncio.Semaphore`, `anyio.CapacityLimiter` | Bound concurrency into slow dependencies |
| `PYTHONMALLOC`, `tracemalloc` | Investigate memory growth |
| `py-spy top --pid` | Live view of hot functions across threads |

### How it works internally

The default response path is: endpoint returns object, FastAPI runs `serialize_response`, which validates the value against the response field (Rust, fast) and then `jsonable_encoder` converts leftovers, and finally `JSONResponse.render` calls `json.dumps` (or orjson). For large lists of ORM objects, that means attribute access per row (`from_attributes`), validation per row, and encoding per row. Newer FastAPI versions, when the return annotation is a Pydantic type, serialize directly to JSON bytes in Rust with `model_dump_json`-like speed, so prefer annotating the return type instead of `response_model=` plus a dict.

Uvicorn's multi-process mode forks workers that each bind the same listening socket (`SO_REUSEPORT` or a shared inherited socket), so the kernel distributes accepted connections. Distribution is by connection, not by request: a client using HTTP keep-alive stays pinned to one worker, so uneven load is normal. Behind a load balancer that opens many connections this evens out; with a few long-lived connections, balance in the proxy instead.

```mermaid
flowchart LR
    Cl["Many clients"] --> LB["Azure load balancer"]
    LB --> C1["Replica A: 2 workers"]
    LB --> C2["Replica B: 2 workers"]
    C1 --> Pool1["4 x pool (10 + 5)"]
    C2 --> Pool2["4 x pool (10 + 5)"]
    Pool1 --> Sql[("Azure SQL: max workers and sessions")]
    Pool2 --> Sql
```

### Production recipes

- **Azure SQL limits**: the service tier caps concurrent workers and sessions (a small General Purpose tier allows only a few hundred). Put **PgBouncer-like pooling in the app** by capping `pool_size`, and alert on `sys.dm_exec_requests` waits (`RESOURCE_SEMAPHORE`, `LCK_M_*`). Use Query Store to find regressions after deployment.
- **Index checks on SQL Server**: for a keyset query `WHERE id > @after ORDER BY id`, the clustered primary key suffices; for `WHERE tenant_id = @t AND created_at > @c ORDER BY created_at, id` create `(tenant_id, created_at, id)` and verify an Index Seek, not a Scan, in the execution plan.
- **Azure Cache for Redis**: Standard/Premium tiers for replication; use TLS (port 6380), `rediss://` URLs, and handle failover by catching `ConnectionError` with retry plus backoff (`redis.asyncio.retry.Retry(ExponentialBackoff(), 3)`).
- **Autoscaling**: Container Apps HTTP rule at roughly 50 concurrent requests per replica; App Service autoscale on `HttpQueueLength` or CPU; scale in slowly to avoid thrash.
- **Edge caching**: Front Door caches responses with `Cache-Control: public`; vary on `Accept-Encoding` and purge with the CLI after data changes.
- **Capacity test recipe**: warm up 2 minutes, ramp to target in steps (50, 100, 200 users), hold 10 minutes per step, record p95 and error rate, and find the step where p95 doubles; that is your safe capacity, minus 30 percent headroom.

### Common errors and fixes

| Message or symptom | Cause | Fix |
|---|---|---|
| `sqlalchemy.exc.TimeoutError: QueuePool limit of size N overflow M reached` | Pool exhausted by slow queries or leaked sessions | Fix slow query, close sessions, raise pool only after checking DB capacity |
| 502 Bad Gateway from Application Gateway after idle periods | Uvicorn keep-alive timeout shorter than the proxy's | `--timeout-keep-alive` above the proxy idle timeout |
| `redis.exceptions.ConnectionError: Error 104 while writing to socket. Connection reset by peer` | Azure Redis closes idle connections or failover | `health_check_interval=30`, retry policy |
| `redis.exceptions.TimeoutError: Timeout reading from socket` | Big values or blocked Redis (`KEYS *`) | Use `SCAN`, shrink values, set `socket_timeout` |
| p99 spikes every few minutes | Cache expiry stampede or Gunicorn worker recycling | Jittered TTLs, single-flight lock, stagger `max-requests-jitter` |
| Memory grows until OOM-kill | Unbounded in-process cache or `lru_cache` on high-cardinality args | Bound with `maxsize`, `cachetools.TTLCache`, or move to Redis |
| Rate limit never triggers with 4 workers | In-process counters | Shared Redis counters |

### Senior interview angles

- **Little's Law**: concurrency = throughput x latency. With p50 100 ms and a target of 500 requests per second you need about 50 requests in flight; that sizes workers, pools, and autoscale thresholds.
- **Why average latency lies**: tail latency dominates user experience and compounds across fan-out calls (a request touching 10 services at p99 1 s each will often exceed 1 s overall).
- **Cache invalidation strategies**: TTL only, write-through, event-driven invalidation, versioned keys; and the consistency each gives.
- **Vertical versus horizontal scaling** for Python: GIL means cores need processes; state must be externalized; sticky sessions are a smell.
- **Backpressure and load shedding**: `--limit-concurrency`, bounded queues, circuit breakers, and returning `503 Retry-After` quickly instead of letting the queue grow.
- **When to leave Python on the hot path**: push CPU-heavy transforms to a worker, a compiled extension (orjson, numpy), or SQL itself.

## Key points
- Measure with traces, flame graphs, and load tests; optimize the dominant bottleneck first.
- N+1 queries, missing indexes, and blocking calls cause most latency problems.
- Cache-aside with Redis needs TTLs, invalidation, and fallback behavior.
- Keyset pagination scales better than deep offsets; always cap page size.
- Rate limit with shared state (Redis) and return 429 with Retry-After.
- Scale CPU-bound throughput with multiple worker processes or replicas; remember each has its own pool.
- Stateless services scale horizontally; autoscale on request concurrency.
- Load test with tools like Locust or k6 and watch percentiles and saturation.

## Quiz
Q: What is an N+1 query problem?
- [x] One query loads a list and then one extra query runs for each row's relationship
- [ ] A query that returns N plus 1 columns
- [ ] Running N workers plus one master
Why: Per-row lazy loading multiplies round trips; eager loading or joins fixes it.

Q: Why does a per-process in-memory rate limiter fail with four workers?
- [ ] Python cannot count
- [x] Each worker keeps its own counter, so the effective limit is multiplied
- [ ] Redis is required by FastAPI
Why: State must be shared across processes, which is why Redis or an edge gateway is used.

Q: Which pagination style stays fast on deep pages of a large table?
- [ ] Offset pagination with large offsets
- [x] Keyset (cursor) pagination
- [ ] Returning all rows
Why: Keyset filtering uses an indexed key instead of scanning skipped rows.

Q: What typically limits a single Uvicorn process's use of multiple CPU cores?
- [ ] The ASGI specification
- [x] The GIL, so extra cores require extra processes
- [ ] The Pydantic version
Why: Only one thread runs Python bytecode at a time per process.

Q: By Little's Law, roughly how many requests are in flight at 500 requests per second with 100 ms average latency?
- [ ] 5
- [x] 50
- [ ] 500
Why: Concurrency equals throughput times latency, so 500 per second times 0.1 seconds gives 50 concurrent requests.

Q: Why add jitter to cache TTLs and a single-flight lock around the loader for hot keys?
- [ ] To make Redis store less data
- [x] To avoid many requests recomputing the same key simultaneously when it expires
- [ ] To make keys case-insensitive
Why: Staggered expiry and one recomputing request prevent a stampede from overwhelming the database.
