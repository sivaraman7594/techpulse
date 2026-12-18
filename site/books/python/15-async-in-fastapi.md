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
