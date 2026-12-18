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

The most common performance bug is the **N+1 query**: one query to fetch a list, then one more per row for a relationship. Fix with eager loading (`selectinload`, `joinedload`) or a single join. Other database wins:

- Add indexes for filter, join, and sort columns; confirm with the execution plan.
- Select only needed columns (`select(User.id, User.name)`) for list endpoints.
- Batch writes with `session.add_all` or Core `insert().values([...])`, and use `fast_executemany` on pyodbc.
- Keep transactions short and sized properly (chapter 16 pool arithmetic).
- Use async drivers (`asyncpg`, `aioodbc`) so many slow queries overlap on one event loop, or sync code in `def` endpoints with a sized threadpool.

## Caching with Redis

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
