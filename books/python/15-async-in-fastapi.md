<!-- part: FastAPI -->
# Async in FastAPI
> Knowing when an endpoint runs on the event loop and when it runs in a thread is the single most important performance skill in FastAPI.

## The event loop and the threadpool

FastAPI serves requests on a single-threaded asyncio event loop per worker process. The loop can interleave thousands of connections, but only if no task holds it for long. A task yields control at every `await`; while it waits for I/O, other requests run.

FastAPI handles the two endpoint kinds differently:

- `async def` endpoints are awaited **directly on the event loop**. They must never block.
- `def` endpoints are run in a **threadpool** (AnyIO's default limiter allows 40 concurrent threads). Blocking is fine because only that worker thread waits.

```mermaid
flowchart TD
    Req["Request arrives"] --> Kind{"Endpoint type?"}
    Kind -->|"async def"| Loop["Run on event loop"]
    Kind -->|"def"| Pool["Run in threadpool worker"]
    Loop --> Await["await non-blocking I/O"]
    Pool --> Block["blocking calls allowed"]
    Await --> Resp["Response"]
    Block --> Resp
```

Choose by what the body does:

| Body contains | Use |
|---|---|
| `await` on async libraries (httpx, asyncpg, aioodbc, redis.asyncio) | `async def` |
| Blocking libraries (requests, pyodbc, sync SQLAlchemy, file IO, `time.sleep`) | `def` |
| Pure CPU-light logic | Either; `async def` has less overhead |
| Heavy CPU work | Neither; use a process pool or a job queue |

## The blocking pitfall

**How it flows — def versus async def endpoints**

```mermaid
flowchart TD
  A["Request routed to endpoint"]:::input --> B{"async def or def?"}:::logic
  B -->|async def| C["Runs on the event loop thread"]:::step
  B -->|def| D["Sent to the threadpool<br/>about 40 threads by default"]:::step
  C --> E{"blocking call inside?<br/>time.sleep, requests, sync DB"}:::logic
  E -->|yes| F["Loop frozen<br/>all requests stall"]:::warn
  E -->|no, only await| G["Loop stays free<br/>thousands of concurrent requests"]:::output
  D --> H["Blocking is fine<br/>only that thread waits"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
`async def` endpoints share one thread, so they must never block. Plain `def` endpoints are moved to a worker thread by FastAPI, so blocking code is acceptable there.


```python
import time

import httpx
from fastapi import FastAPI

app = FastAPI()


@app.get("/bad")
async def bad():
    time.sleep(2)            # freezes the entire event loop for 2 seconds
    return {"ok": True}


@app.get("/good-sync")
def good_sync():
    time.sleep(2)            # only blocks one threadpool worker
    return {"ok": True}


@app.get("/good-async")
async def good_async():
    import asyncio

    await asyncio.sleep(2)   # yields; other requests proceed
    return {"ok": True}
```

With `/bad`, ten simultaneous clients take 20 seconds total because the loop is stuck. With `/good-async` all ten finish in about two. Symptoms of accidental blocking: latency spikes under modest load, health checks timing out, and CPU near zero.

When you must call blocking code from `async def`, push it to a thread:

```python
import anyio
import requests
from anyio import to_thread
from fastapi import FastAPI
from starlette.concurrency import run_in_threadpool

app = FastAPI()


def legacy_call(url: str) -> int:
    return requests.get(url, timeout=5).status_code


@app.get("/legacy")
async def legacy():
    status = await run_in_threadpool(legacy_call, "https://example.com")
    return {"status": status}


@app.get("/legacy2")
async def legacy2():
    return {"status": await to_thread.run_sync(legacy_call, "https://example.com")}
```

For CPU-bound work, threads do not help because of the GIL. Use `concurrent.futures.ProcessPoolExecutor` via `loop.run_in_executor`, or better, a task queue (Celery, ARQ, Azure Queue/Service Bus workers).

To run concurrent I/O inside one request, use `asyncio.gather` or `asyncio.TaskGroup`:

```python
import asyncio

import httpx
from fastapi import FastAPI

app = FastAPI()


@app.get("/aggregate")
async def aggregate():
    async with httpx.AsyncClient(timeout=5) as client:
        async with asyncio.TaskGroup() as tg:
            a = tg.create_task(client.get("https://example.com/a"))
            b = tg.create_task(client.get("https://example.com/b"))
    return {"a": a.result().status_code, "b": b.result().status_code}
```

## Background tasks

**How it flows — BackgroundTasks after the response**

```mermaid
flowchart LR
  A["POST /signup"]:::input --> B["Handler creates the user<br/>background_tasks.add_task(send_email, addr)"]:::step
  B --> C["Return 201 response"]:::output
  C --> D["Response fully sent to client"]:::output
  D --> E["send_email runs afterwards<br/>same process"]:::logic
  E --> F{"task raises?"}:::logic
  F -->|yes| G["Client never sees it<br/>log it yourself"]:::warn
  F -->|no| H["Done"]:::data
  E -.-> I["Process crashes<br/>task lost, no retry"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The client gets its answer first and the small job runs afterwards in the same process. That is convenient but not durable, so important or long jobs belong in a real queue.


`BackgroundTasks` runs a callable after the response is sent, in the same process. It suits short, non-critical work such as sending an email or writing an audit row.

```python
from fastapi import BackgroundTasks, FastAPI

app = FastAPI()


def write_audit(user: str, action: str) -> None:
    with open("audit.log", "a", encoding="utf-8") as f:
        f.write(f"{user}:{action}\n")


@app.post("/orders", status_code=202)
async def create_order(background: BackgroundTasks):
    background.add_task(write_audit, "ada", "order_created")
    return {"status": "accepted"}
```

Both `def` and `async def` tasks are supported; `def` tasks go to the threadpool. Limitations: if the process dies, the task is lost; there is no retry, scheduling, or result tracking; and long tasks occupy worker capacity. For durable work use a real queue.

## Lifespan events

Startup and shutdown logic belongs in a **lifespan** context manager. It replaces the deprecated `@app.on_event("startup")` handlers. Create expensive shared resources (HTTP clients, connection pools, ML models) once here.

```python
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.http = httpx.AsyncClient(timeout=10)
    print("startup complete")
    yield
    await app.state.http.aclose()
    print("shutdown complete")


app = FastAPI(lifespan=lifespan)


@app.get("/proxy")
async def proxy(request: Request):
    r = await request.app.state.http.get("https://example.com")
    return {"status": r.status_code}
```

```mermaid
sequenceDiagram
    participant S as ASGI server
    participant L as lifespan
    participant A as App
    S->>L: lifespan.startup
    L->>A: create clients, pools, caches
    L-->>S: startup complete
    S->>A: handle requests
    S->>L: lifespan.shutdown
    L->>A: close clients, flush, dispose engine
```

Under Gunicorn with several workers, each worker runs its own lifespan, so each gets its own pool. Size pools accordingly (chapter 16).

## Streaming responses

`StreamingResponse` sends data as it is produced, which keeps memory flat for large exports and enables server-sent events.

```python
import asyncio
from collections.abc import AsyncIterator

from fastapi import FastAPI
from fastapi.responses import StreamingResponse

app = FastAPI()


async def numbers() -> AsyncIterator[str]:
    for i in range(1, 6):
        yield f"data: {i}\n\n"
        await asyncio.sleep(1)


@app.get("/events")
async def events():
    return StreamingResponse(numbers(), media_type="text/event-stream")
```

Recent FastAPI versions also support `EventSourceResponse` and plain generator endpoints for SSE; the manual approach above works everywhere. Stream rows from a cursor rather than loading them all, and make sure any blocking generator is a sync generator (which Starlette iterates in a thread) rather than a blocking async generator.

## WebSockets

**How it flows — a WebSocket connection**

```mermaid
flowchart LR
  A["Client<br/>HTTP Upgrade request"]:::input --> B["await ws.accept()<br/>handshake, 101 Switching Protocols"]:::step
  B --> C["Connection stays open<br/>register in a manager"]:::data
  C --> D["await ws.receive_text()"]:::logic
  D --> E["Handle message<br/>broadcast to other clients"]:::step
  E --> D
  D -->|WebSocketDisconnect| F["Remove from manager<br/>clean up"]:::warn
  E --> G["await ws.send_text(reply)"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
After the upgrade handshake the same connection carries messages both ways until either side closes. The handler loops on receive and must catch the disconnect to release resources.


WebSockets give full-duplex communication over one long-lived connection.

```python
from fastapi import FastAPI, WebSocket, WebSocketDisconnect

app = FastAPI()


class Hub:
    def __init__(self) -> None:
        self.clients: set[WebSocket] = set()

    async def join(self, ws: WebSocket) -> None:
        await ws.accept()
        self.clients.add(ws)

    def leave(self, ws: WebSocket) -> None:
        self.clients.discard(ws)

    async def broadcast(self, text: str) -> None:
        for ws in list(self.clients):
            await ws.send_text(text)


hub = Hub()


@app.websocket("/ws/chat")
async def chat(ws: WebSocket):
    await hub.join(ws)
    try:
        while True:
            msg = await ws.receive_text()
            await hub.broadcast(msg)
    except WebSocketDisconnect:
        hub.leave(ws)
```

Dependencies, headers, and query parameters work in WebSocket routes, but `HTTPException` does not: close with a code via `await ws.close(code=1008)`. A hub held in process memory only works on a single worker; for multiple workers or instances use Redis pub/sub or Azure Web PubSub as the fan-out layer. WebSockets also tie up a connection per client, so budget file descriptors and idle timeouts on proxies.

## Best practices

- Default to `async def` only when every call inside is awaitable; otherwise declare `def` and let FastAPI manage threads.
- Create shared async clients once in the lifespan, not per request.
- Always set timeouts on outgoing calls; an unbounded await ties up resources forever.
- Keep background tasks small; push durable or heavy jobs to a queue.
- Raise the threadpool limit only when you have measured thread starvation (`anyio.to_thread.current_default_thread_limiter().total_tokens`).
- Cancel-safety: use `async with` and `try/finally` so cancelled requests still release resources.

## Common mistakes

- Calling `requests`, `pyodbc`, sync SQLAlchemy, or `time.sleep` inside `async def`.
- Marking everything `async def` out of habit, then using sync libraries.
- Using `BackgroundTasks` for work that must not be lost.
- Using the old `on_event` handlers, or building a client inside every request.
- Holding a database session open across a long `await` on an unrelated service.
- Storing WebSocket connections in a module-level set and then scaling to multiple workers.

## Going deeper

### Bounded concurrency, timeouts, and graceful degradation

`asyncio.gather` over hundreds of outbound calls can overwhelm a downstream service or exhaust sockets. This runnable file fans out with a semaphore, a per-call timeout, and partial-failure reporting.

```python
# fanout.py
import asyncio
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, HttpUrl


@asynccontextmanager
async def lifespan(app: FastAPI):
    limits = httpx.Limits(max_connections=50, max_keepalive_connections=20)
    app.state.http = httpx.AsyncClient(limits=limits, timeout=httpx.Timeout(5, connect=2))
    app.state.gate = asyncio.Semaphore(10)      # at most 10 in-flight calls per worker
    yield
    await app.state.http.aclose()


app = FastAPI(lifespan=lifespan)


class Probe(BaseModel):
    urls: list[HttpUrl]


async def check(request: Request, url: str) -> dict:
    async with request.app.state.gate:
        try:
            async with asyncio.timeout(3):
                r = await request.app.state.http.head(url, follow_redirects=True)
            return {"url": url, "status": r.status_code}
        except TimeoutError:
            return {"url": url, "error": "timeout"}
        except httpx.HTTPError as exc:
            return {"url": url, "error": type(exc).__name__}


@app.post("/probe")
async def probe(body: Probe, request: Request):
    if len(body.urls) > 100:
        raise HTTPException(413, "too many urls")
    results = await asyncio.gather(*(check(request, str(u)) for u in body.urls))
    return {"ok": sum("status" in r for r in results), "results": results}
```

```bash
curl -s -X POST localhost:8000/probe -H "Content-Type: application/json" \
  -d '{"urls":["https://example.com","https://10.255.255.1"]}'
```

```json
{"ok": 1, "results": [{"url": "https://example.com/", "status": 200}, {"url": "https://10.255.255.1/", "error": "timeout"}]}
```

Catching errors inside `check` means one failing URL does not cancel its siblings; with `TaskGroup` any exception cancels the group, which is the right choice only when all results are required.

### Offloading CPU and legacy work: three tools compared

```python
# cpu.py
import asyncio
from concurrent.futures import ProcessPoolExecutor

import anyio
from fastapi import FastAPI

pool = ProcessPoolExecutor(max_workers=2)
app = FastAPI()


def heavy(n: int) -> int:                 # must be a top-level, picklable function
    return sum(i * i for i in range(n))


@app.get("/cpu/{n}")
async def cpu(n: int):
    loop = asyncio.get_running_loop()
    return {"sum": await loop.run_in_executor(pool, heavy, n)}


@app.get("/legacy-sql")
async def legacy_sql():
    # pyodbc is blocking: run it in a worker thread, bounded by the limiter
    return await anyio.to_thread.run_sync(lambda: {"rows": 3}, limiter=anyio.CapacityLimiter(8))
```

| Tool | Parallel CPU? | Overhead | Use for |
|---|---|---|---|
| `def` endpoint / `run_in_threadpool` | No (GIL) | Thread handoff | Blocking I/O libraries |
| `ProcessPoolExecutor` | Yes | Pickle in and out, process startup | Short CPU jobs, image resize, parsing |
| Queue (ARQ, Celery, Service Bus worker) | Yes, other machines | Broker round-trip, eventual result | Long, durable, retryable jobs |

A common pattern for the queue option is to return `202 Accepted` with a job id and expose `GET /jobs/{id}`, storing state in Redis or SQL.

### Reference: async-related APIs

| API | One-line usage |
|---|---|
| `asyncio.timeout(s)` (3.11+) | Context manager that raises `TimeoutError` and cancels the body |
| `asyncio.TaskGroup` | Structured concurrency; first failure cancels siblings |
| `asyncio.Semaphore(n)` | Cap concurrent calls to a downstream |
| `asyncio.Queue` | In-process producer/consumer; single worker only |
| `anyio.to_thread.run_sync(fn, limiter=)` | Run blocking code in a thread with a custom limiter |
| `anyio.CapacityLimiter` | Bound a resource independently of the default 40 threads |
| `starlette.concurrency.iterate_in_threadpool` | Turn a blocking generator into an async iterator |
| `await request.is_disconnected()` | Detect a client that went away during a long stream |
| `BackgroundTasks.add_task(fn, *a, **kw)` | Run after the response, same process |
| `asgiref.sync.sync_to_async` | Not needed in FastAPI; the equivalents above replace it |

### How it works internally

Uvicorn's loop (`uvloop` when installed) runs one `asyncio` task per request. Starlette invokes your endpoint inside `request_response`, which wraps the handler in an `anyio` task group. A `def` endpoint goes through `run_in_threadpool`, which calls `anyio.to_thread.run_sync`; AnyIO keeps worker threads alive and gates them with a `CapacityLimiter` (default 40 tokens). When all 40 are in use, new sync requests wait for a token **without** blocking the loop, so you see rising latency but a responsive health check, which is a useful diagnostic: sync saturation looks different from loop blocking.

Cancellation is cooperative. If a client disconnects, Starlette (with `BaseHTTPMiddleware` or streaming responses) may cancel the task; the next `await` raises `asyncio.CancelledError`. Code that swallows it with a bare `except Exception` is safe in 3.8+ (it derives from `BaseException`), but `finally` blocks must still release locks and sessions. `BackgroundTasks` run after `http.response.body` is sent, inside the same ASGI call, so the server keeps the connection slot until they finish.

```mermaid
flowchart LR
    Client["Client request"] --> Loop["Event loop thread"]
    Loop -->|"async def"| Coro["Coroutine runs, yields at await"]
    Loop -->|"def"| Lim["CapacityLimiter (40 tokens)"]
    Lim --> Th["Worker thread"]
    Th --> Loop
    Coro --> Loop
    Loop --> Out["Response events"]
```

### Production recipes

- **Detect loop blocking**: run with `PYTHONASYNCIODEBUG=1` locally (warns about callbacks slower than 100 ms) or schedule a heartbeat coroutine in `lifespan` that records `loop.time()` drift and exports it as a metric to Application Insights.
- **Redis pub/sub for WebSocket fan-out** (multiple workers or replicas):

```python
import asyncio
import redis.asyncio as redis
from fastapi import FastAPI, WebSocket, WebSocketDisconnect

app = FastAPI()
r = redis.from_url("redis://localhost:6379/0", decode_responses=True)


@app.websocket("/ws/{room}")
async def room(ws: WebSocket, room: str):
    await ws.accept()
    pubsub = r.pubsub()
    await pubsub.subscribe(f"room:{room}")

    async def pump():
        async for m in pubsub.listen():
            if m["type"] == "message":
                await ws.send_text(m["data"])

    task = asyncio.create_task(pump())
    try:
        while True:
            await r.publish(f"room:{room}", await ws.receive_text())
    except WebSocketDisconnect:
        pass
    finally:
        task.cancel()
        await pubsub.aclose()
```

- **Azure**: set App Service WebSocket support on and raise the idle timeout; behind Application Gateway use a WebSocket-capable listener and send pings every 30 seconds.
- **SSE under proxies**: send `Cache-Control: no-cache` and `X-Accel-Buffering: no`, emit a comment line (`: ping`) every 15 seconds, and check `await request.is_disconnected()` between events.
- **Graceful shutdown**: track in-flight background work in a set and `await asyncio.gather(*tasks)` in the lifespan shutdown with a deadline shorter than the platform's kill timeout.

### Common errors and fixes

| Message | Cause | Fix |
|---|---|---|
| `RuntimeWarning: coroutine 'x' was never awaited` | Called an async function without `await` | Add `await` or schedule with `create_task` |
| `RuntimeError: This event loop is already running` | `asyncio.run()` or `loop.run_until_complete` inside an endpoint | Just `await`; use `to_thread` for sync wrappers |
| `RuntimeError: Event loop is closed` | Reused an async client across test event loops | Create clients per test or use a session-scoped loop |
| `RuntimeError: Cannot send a message after the connection has been closed` | Writing to a WebSocket after disconnect | Catch `WebSocketDisconnect`; discard dead sockets from the hub |
| `httpx.PoolTimeout` | More concurrent requests than `max_connections` | Raise limits, add a semaphore, or reduce fan-out |
| `PicklingError: Can't pickle local object` | Submitted a lambda or nested function to a process pool | Use a module-level function |

### Senior interview angles

- **"Why is my async endpoint slower than the sync one?"** Usually a blocking call hidden in a library (DNS, ODBC, `json.dumps` of a huge payload, `bcrypt`) or per-request client creation; profile with `py-spy dump` to see the loop thread stuck in a C call.
- **Concurrency versus parallelism**: async gives many waiting tasks on one core; throughput on CPU-bound work scales only with processes.
- **Backpressure**: explain semaphores, bounded queues, and returning `429`/`503` early instead of letting latency grow without bound.
- **Exactly-once myths**: `BackgroundTasks` is at-most-once; queues are at-least-once, so handlers must be idempotent (dedupe on a message id in SQL or Redis `SET NX`).

## Key points
- `async def` runs on the event loop and must never block; `def` runs in a threadpool.
- A single blocking call in an async endpoint stalls every concurrent request on that worker.
- Use `run_in_threadpool` or `anyio.to_thread.run_sync` to wrap unavoidable blocking calls.
- CPU-bound work belongs in a process pool or a job queue, not in threads.
- `BackgroundTasks` runs after the response but is not durable.
- Lifespan context managers create and dispose shared resources once per worker.
- `StreamingResponse` keeps memory low and supports SSE; WebSockets need a shared broker for multi-worker scale.
- Always set timeouts on outbound I/O.

## Quiz
Q: What happens when you call `time.sleep(2)` inside an `async def` endpoint?
- [ ] Only that request is delayed
- [x] The event loop is blocked, delaying all concurrent requests on that worker
- [ ] FastAPI automatically moves it to a thread
Why: The loop is single-threaded, so a blocking call prevents any other coroutine from running.

Q: How does FastAPI run a plain `def` endpoint?
- [ ] Directly on the event loop
- [ ] In a new process
- [x] In a threadpool worker thread
Why: Synchronous endpoints are offloaded to AnyIO's threadpool so they cannot freeze the loop.

Q: Where should an HTTP client shared by all requests be created?
- [ ] Inside every endpoint
- [x] In the lifespan context manager, stored on app.state
- [ ] In a BackgroundTask
Why: Lifespan runs once per worker at startup and shutdown, which suits long-lived pooled resources.

Q: Which is a limitation of BackgroundTasks?
- [ ] They cannot call async functions
- [ ] They run before the response
- [x] They are lost if the process dies and have no retries
Why: They run in-process after the response, so durable or retryable work needs a real queue.

Q: All 40 threadpool tokens are busy with slow `def` endpoints. What do you observe?
- [ ] The event loop freezes and health checks time out
- [x] New sync requests queue for a thread token while async endpoints and health checks still respond
- [ ] FastAPI automatically spawns extra processes
Why: The CapacityLimiter makes sync requests wait without blocking the loop, which distinguishes thread saturation from loop blocking.

Q: Why does `asyncio.gather(*(call(u) for u in urls))` over 500 URLs often need a semaphore?
- [ ] gather cannot run more than 10 tasks
- [x] Unbounded fan-out can exhaust connection pools or overwhelm the downstream service
- [ ] Semaphores make coroutines run in parallel threads
Why: A semaphore caps in-flight calls, providing backpressure and keeping resource use predictable.
