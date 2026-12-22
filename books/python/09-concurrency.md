<!-- part: Advanced Python -->
# Concurrency: Threads, Processes and asyncio
> Choose threads or asyncio for waiting on I/O, processes for CPU-bound work, and understand how the GIL and the event loop shape each choice.

## Concurrency versus parallelism

**Concurrency** means managing several tasks whose lifetimes overlap; **parallelism** means executing several at the very same instant on multiple cores. A web server spends most of its time waiting on networks and databases (I/O-bound), so concurrency alone gives huge gains. Number crunching (CPU-bound) needs real parallelism.

## Threads and the GIL

The `threading` module runs functions in OS threads that share memory. In the standard CPython build, the **Global Interpreter Lock (GIL)** allows only one thread to execute Python bytecode at a time. The GIL protects the interpreter's internals (such as reference counts) but means threads do not speed up CPU-bound pure Python code. It is **released during blocking I/O** and in many C extensions, so threads do help with I/O.

```python
import time
from concurrent.futures import ThreadPoolExecutor

def fetch(n):
    time.sleep(1)            # stands in for a network call
    return n * 2

start = time.perf_counter()
with ThreadPoolExecutor(max_workers=5) as pool:
    results = list(pool.map(fetch, range(5)))
print(results, f"{time.perf_counter() - start:.1f}s")   # about 1s, not 5s
```

Because threads share data, **race conditions** are possible: two threads doing `counter += 1` can lose updates since the operation is several bytecodes. Protect shared state with `threading.Lock`, or better, communicate through `queue.Queue`, which is thread-safe.

```python
import threading

counter = 0
lock = threading.Lock()

def work():
    global counter
    for _ in range(100_000):
        with lock:
            counter += 1

threads = [threading.Thread(target=work) for _ in range(4)]
for t in threads: t.start()
for t in threads: t.join()
print(counter)   # 400000
```

### Free-threaded Python

Python 3.13 introduced an experimental **free-threaded build** (PEP 703) with the GIL disabled, and in 3.14 it became officially supported but optional (it is a separate build, often installed as `python3.14t`). Threads can then run Python code truly in parallel on multiple cores. Trade-offs: some single-thread slowdown, and C extension packages must declare compatibility. You can check at runtime with `sys._is_gil_enabled()`. Even without the GIL, shared mutable state still needs locks; the GIL never made compound operations atomic. For most applications today the default build remains the safe choice.

## Multiprocessing

**How it flows — a process pool running CPU-bound work**

```mermaid
flowchart LR
  A["Main process<br/>pool.map(crunch, items)"]:::input --> B["Split items into chunks"]:::step
  B --> C["Pickle chunk<br/>send through pipe"]:::step
  C --> D["Worker 1<br/>own interpreter and GIL"]:::logic
  C --> E["Worker 2<br/>own interpreter and GIL"]:::logic
  C --> F["Worker N<br/>runs on its own core"]:::logic
  D --> G["Pickle results<br/>send back"]:::step
  E --> G
  F --> G
  G --> H["Main process<br/>ordered list of results"]:::output
  C -.-> I["Unpicklable argument<br/>lambda or open file"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each worker is a separate process, so the GIL no longer limits CPU work. The price is that arguments and results are pickled and copied between processes, so they must be picklable and not too large.


For CPU-bound work in the default build, use **processes**. Each has its own interpreter and memory, so there is no shared GIL. The cost is startup time and the need to pickle data passed between processes.

```python
from concurrent.futures import ProcessPoolExecutor

def heavy(n):
    return sum(i * i for i in range(n))

if __name__ == "__main__":          # required: children re-import this module
    with ProcessPoolExecutor() as pool:
        print(list(pool.map(heavy, [2_000_000] * 4)))
```

The `if __name__ == "__main__"` guard is mandatory on Windows and macOS, which start children by spawning a fresh interpreter. (Python 3.14 also changed Linux's default start method away from fork for safety.) Arguments and results must be picklable; lambdas and open files are not. Keep messages small, since serialization overhead can erase the gains.

## asyncio and the event loop

`asyncio` runs many tasks **cooperatively on a single thread**. An **event loop** keeps a queue of ready tasks and resumes each one until it reaches an `await` on something not yet ready, then switches to another. No thread switching and no locks are needed for simple cases, and one thread can hold thousands of open connections. This is why FastAPI and other modern servers use it.

```mermaid
sequenceDiagram
    participant EL as Event EL
    participant A as Task A
    participant B as Task B
    participant IO as Network
    EL->>A: run until await
    A->>IO: request data
    A-->>EL: suspended
    EL->>B: run until await
    B->>IO: request data
    B-->>EL: suspended
    IO-->>EL: A response ready
    EL->>A: resume
    A-->>EL: finished
```

### async and await

`async def` defines a **coroutine function**; calling it returns a coroutine object that does nothing until awaited or scheduled. `await` pauses the current coroutine, handing control back to the loop, until the awaited thing completes.

```python
import asyncio

async def fetch(name, delay):
    await asyncio.sleep(delay)         # non-blocking pause
    return f"{name} done"

async def main():
    print(await fetch("a", 1))         # sequential: one after another
    results = await asyncio.gather(    # concurrent: about 1s total
        fetch("b", 1), fetch("c", 1), fetch("d", 1)
    )
    print(results)

asyncio.run(main())                    # starts the loop, runs main, closes
```

Forgetting `await` is the classic bug: you get a coroutine object and a "never awaited" warning instead of a result.

### Tasks and structured concurrency

**How it flows — a TaskGroup when one task fails**

```mermaid
flowchart TD
  A["async with TaskGroup() as tg"]:::input --> B["tg.create_task(fetch_a)"]:::step
  A --> C["tg.create_task(fetch_b)"]:::step
  A --> D["tg.create_task(fetch_c)"]:::step
  B --> E{"any task raises?"}:::logic
  C --> E
  D --> E
  E -->|no| F["Block exits when all finish<br/>results on each task"]:::output
  E -->|yes| G["Cancel the sibling tasks"]:::warn
  G --> H["Wait for cancellation to complete"]:::step
  H --> I["Raise ExceptionGroup<br/>catch with except*"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The `async with` block owns its tasks: it does not exit until every one has finished or been cancelled. A failure cancels the siblings, so no task is left running in the background.


`asyncio.create_task(coro)` schedules a coroutine to run in the background immediately. Since Python 3.11 the recommended pattern is **`asyncio.TaskGroup`**, which waits for all child tasks and cancels siblings if one fails, raising an exception group.

```python
import asyncio

async def job(n):
    await asyncio.sleep(0.1 * n)
    return n * n

async def main():
    async with asyncio.TaskGroup() as tg:
        tasks = [tg.create_task(job(i)) for i in range(1, 4)]
    print([t.result() for t in tasks])         # [1, 4, 9]

    try:
        async with asyncio.timeout(0.05):      # 3.11+
            await job(5)
    except TimeoutError:
        print("too slow")

asyncio.run(main())
```

Keep a reference to tasks you create, since the loop holds only weak references and an unreferenced task may be garbage collected mid-run. Use `asyncio.Semaphore` to bound concurrency, `asyncio.Queue` for producer/consumer patterns, `async with` for async context managers and `async for` for async iterators.

### Never block the loop

**How it flows — blocking the loop versus offloading**

```mermaid
flowchart LR
  A["Request arrives<br/>async def handler"]:::input --> B{"call type?"}:::logic
  B -->|time.sleep or requests.get| C["Blocks the only thread<br/>every other request waits"]:::warn
  B -->|await asyncio.sleep or httpx| D["Yields to the event loop<br/>other tasks run meanwhile"]:::output
  B -->|blocking library or CPU work| E["await asyncio.to_thread(fn)"]:::step
  E --> F["Worker thread runs fn<br/>loop stays free"]:::data
  F --> G["Result returned to the task"]:::output
  D --> G
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The event loop runs on one thread, so a blocking call freezes everything. Use awaitable libraries, or push unavoidable blocking work to a thread (or a process for heavy CPU).


A single blocking call, such as `time.sleep()`, a synchronous HTTP request, or a heavy computation, freezes **every** task. Offload it:

```python
import asyncio, time

def blocking():
    time.sleep(1)
    return "done"

async def main():
    result = await asyncio.to_thread(blocking)   # runs in a worker thread
    print(result)

asyncio.run(main())
```

For CPU-heavy work use `loop.run_in_executor` with a `ProcessPoolExecutor`. FastAPI applies the same idea: `def` endpoints run in a thread pool, while `async def` endpoints run directly on the loop and must not block.

## Which should I use?

```mermaid
flowchart TD
    A["What is the bottleneck?"] --> B{"Waiting on I/O?"}
    B -->|"yes, many connections"| C{"Async libraries available?"}
    C -->|"yes"| D["asyncio"]
    C -->|"no, blocking libraries"| E["Threads"]
    B -->|"no, CPU-bound"| F{"Free-threaded build?"}
    F -->|"no"| G["multiprocessing"]
    F -->|"yes"| H["Threads or processes"]
```

| Approach | Best for | Limits |
|---|---|---|
| asyncio | Thousands of I/O waits, servers | Needs async libraries; any blocking call hurts |
| Threads | Blocking I/O libraries, simple parallel I/O | GIL for CPU work; locks needed |
| Processes | CPU-bound parallel work | Startup cost, pickling, more memory |

Measure before choosing: concurrency adds complexity, and a plain sequential program is often fast enough.

## Common mistakes

- Blocking calls inside `async def`.
- Forgetting `await`, or creating tasks without keeping references.
- Sharing mutable state between threads without a lock.
- Omitting the `__main__` guard with multiprocessing.
- Using threads for CPU-bound Python on the default build and expecting speedups.
- Mixing `asyncio.run()` calls inside code that already runs in a loop.

## Going deeper

### What the GIL does, precisely

The interpreter asks the running thread to release the GIL every 5 ms (`sys.getswitchinterval()` returns `0.005`), and a thread also releases it voluntarily around blocking system calls. Switching can therefore occur between almost any two bytecodes, which is why unsynchronized read-modify-write code breaks:

```python
import dis

def bump(box):
    box["n"] += 1

dis.dis(bump)
# ... BINARY_SUBSCR (load box["n"]), LOAD_CONST 1, BINARY_OP +=, STORE_SUBSCR ...
# A thread switch between the load and the store loses an update.
```

Single bytecode operations such as `list.append` or `dict[key] = value` are effectively atomic in the default build, but sequences of them are not, so "check then act" always needs a lock.

```mermaid
sequenceDiagram
    participant T1 as Thread 1
    participant G as GIL
    participant T2 as Thread 2
    T1->>G: acquire
    T1->>T1: run bytecode
    T1->>G: release on blocking I/O
    T2->>G: acquire
    T2->>T2: run bytecode
    T1->>G: I/O finished, request GIL
    G-->>T1: granted when T2 releases or the switch interval expires
```

### Reference table: threading and futures

| Tool | Purpose | One-line sample |
|---|---|---|
| `threading.Lock` | Mutual exclusion | `with lock: counter += 1` |
| `threading.RLock` | Re-entrant lock for the same thread | recursive methods that lock |
| `threading.Event` | One-shot signal | `stop = Event(); stop.wait(1.0)` |
| `threading.Condition` | Wait for a state change | `with cond: cond.wait_for(pred)` |
| `threading.Semaphore(n)` | Limit concurrent access | `with sem:` around a connection |
| `threading.Barrier(n)` | Rendezvous point | `barrier.wait()` |
| `threading.local()` | Per-thread storage | `local.conn = connect()` |
| `queue.Queue(maxsize)` | Thread-safe FIFO with back-pressure | `q.put(x)` blocks when full |
| `Executor.submit(f, *a)` | Returns a `Future` | `fut = pool.submit(f, 1)` |
| `as_completed(futs)` | Iterate as results finish | `for f in as_completed(futs):` |
| `Future.result(timeout)` | Value or re-raised exception | `fut.result(timeout=2)` |
| `multiprocessing.shared_memory` | Share buffers without pickling | `SharedMemory(create=True, size=1024)` |

A producer/consumer pair, with a sentinel to stop, shows back-pressure through a bounded queue:

```python
import queue, threading

q = queue.Queue(maxsize=2)           # producer blocks when 2 items are waiting
DONE = object()

def producer():
    for i in range(4):
        q.put(i)
    q.put(DONE)

def consumer():
    while (item := q.get()) is not DONE:
        print("got", item)

t1, t2 = threading.Thread(target=producer), threading.Thread(target=consumer)
t1.start(); t2.start(); t1.join(); t2.join()
# got 0
# got 1
# got 2
# got 3
```

Futures carry exceptions across the thread boundary, so handle them where you collect results:

```python
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

def work(n):
    time.sleep(n / 10)
    if n == 3:
        raise ValueError("bad 3")
    return n

with ThreadPoolExecutor() as pool:
    futs = {pool.submit(work, n): n for n in (3, 1, 2)}
    for f in as_completed(futs):
        try:
            print(futs[f], f.result())
        except ValueError as e:
            print(futs[f], "failed:", e)
# 1 1
# 2 2
# 3 failed: bad 3
```

**Deadlock** needs a cycle: thread A holds lock 1 and wants lock 2 while B holds 2 and wants 1. Prevent it by always acquiring locks in one global order, using timeouts (`lock.acquire(timeout=1)`), or avoiding shared locks through queues.

### Processes: start methods and costs

| Start method | Default on | How it works | Caveat |
|---|---|---|---|
| `spawn` | Windows, macOS | Fresh interpreter imports your module | Needs the `__main__` guard, picklable targets |
| `fork` | Linux before 3.14 | Copies the parent process | Unsafe with threads; deprecated warning in 3.12+ when threads exist |
| `forkserver` | Linux from 3.14 | A clean helper process forks workers | Slightly slower start |

Pass big data through `shared_memory` or memory-mapped files rather than pickling it for every task; use `chunksize` in `pool.map` to reduce per-item overhead; and remember that returning huge results also costs a pickle round trip.

### asyncio behaviours you must know

```python
import asyncio

async def a():
    print("a1"); await asyncio.sleep(0); print("a2")

async def b():
    print("b1"); await asyncio.sleep(0); print("b2")

async def main():
    await asyncio.gather(a(), b())      # a1 b1 a2 b2: sleep(0) yields to the loop

asyncio.run(main())
```

`gather` preserves argument order in its results. By default the first exception propagates (other awaitables keep running); `return_exceptions=True` returns them as values:

```python
async def ok():
    await asyncio.sleep(0.01); return "ok"

async def boom():
    await asyncio.sleep(0.02); raise ValueError("x")

async def main():
    print(await asyncio.gather(ok(), boom(), return_exceptions=True))
    # ['ok', ValueError('x')]

asyncio.run(main())
```

**Cancellation** is delivered as `CancelledError` at the next `await`. Clean up, then **re-raise**; swallowing it breaks timeouts and `TaskGroup`:

```python
async def worker():
    try:
        await asyncio.sleep(10)
    except asyncio.CancelledError:
        print("cleaning up")
        raise

async def main():
    t = asyncio.create_task(worker())
    await asyncio.sleep(0.01)
    t.cancel()
    try:
        await t
    except asyncio.CancelledError:
        print("cancelled", t.cancelled())
    # cleaning up
    # cancelled True

asyncio.run(main())
```

More puzzles:

```python
async def one():
    return 1

async def main():
    c = one()
    print(await c)                # 1
    try:
        await c
    except RuntimeError as e:
        print(e)                  # cannot reuse already awaited coroutine

# asyncio.run(main()) called inside a running loop (a notebook, or a callback):
# RuntimeError: asyncio.run() cannot be called from a running event loop
```

Bound concurrency with a semaphore so a thousand tasks do not open a thousand sockets, and give producers back-pressure with a bounded `asyncio.Queue` (3.13 adds `Queue.shutdown()` for clean termination):

```python
async def fetch_all(urls, limit=10):
    sem = asyncio.Semaphore(limit)
    async def one(u):
        async with sem:
            await asyncio.sleep(0.01)      # stands in for an HTTP call
            return u.upper()
    async with asyncio.TaskGroup() as tg:
        tasks = [tg.create_task(one(u)) for u in urls]
    return [t.result() for t in tasks]

print(asyncio.run(fetch_all(["a", "b", "c"])))   # ['A', 'B', 'C']
```

Request-scoped data (a request ID) should use `contextvars.ContextVar`, which each task inherits and can change without affecting siblings, unlike a global or `threading.local`. Turn on `asyncio.run(main(), debug=True)` to log slow callbacks that block the loop, and in 3.14 inspect live tasks with `python -m asyncio ps PID` or `pstree PID`. A faster loop (uvloop) is an optional drop-in on Linux and macOS.

### Choosing and measuring

| Workload | Default build | Free-threaded build |
|---|---|---|
| 10,000 concurrent sockets | asyncio | asyncio |
| 20 blocking DB calls | Threads | Threads |
| CPU-bound pure Python | `ProcessPoolExecutor` | Threads can scale; measure |
| CPU-bound with NumPy | Threads often fine (C code releases the GIL) | Threads |
| Isolation or crash containment | Processes | Processes |

Always measure with `time.perf_counter()` over realistic data; a thread pool of size 5 on a task that takes 2 ms may be slower than a plain loop because of coordination overhead.

### Idiomatic versus non-idiomatic

| Non-idiomatic | Idiomatic |
|---|---|
| Manual `Thread` objects and shared lists | `ThreadPoolExecutor` and `Future` results |
| `time.sleep` in `async def` | `await asyncio.sleep` or `to_thread` |
| `asyncio.create_task(f())` and discard it | Keep the reference, or use `TaskGroup` |
| `asyncio.wait_for` wrapped around everything | `async with asyncio.timeout(...)` scope |
| Catch `Exception` and swallow `CancelledError` | Let cancellation propagate |
| `global` counters with locks everywhere | Queues or immutable messages |
| Creating a new `ProcessPoolExecutor` per call | One pool, reused |

### Version notes

- **3.9**: `asyncio.to_thread`. **3.11**: `TaskGroup`, `asyncio.timeout`, `ExceptionGroup`, `asyncio.Runner`.
- **3.12**: eager task factory (`asyncio.eager_task_factory`) lets coroutines that finish without suspending skip the scheduling cost; `fork` with live threads warns.
- **3.13**: experimental free-threaded build, `asyncio.Queue.shutdown`.
- **3.14**: supported free-threaded build, `concurrent.interpreters` and `InterpreterPoolExecutor` for isolated subinterpreters with their own GIL, forkserver default on Linux, and asyncio task introspection tools.

### Senior interview angles

- "How does `await` work internally?" Coroutines are generator-like frames; `await` suspends the frame and returns control to the loop, which resumes it when the future completes.
- "Threads or asyncio for 5,000 slow HTTP calls?" asyncio: memory per task is a few KB against roughly 8 MB of reserved stack per thread (virtual), and no lock bugs for simple flows.
- "What are the four conditions for deadlock?" Mutual exclusion, hold and wait, no preemption, circular wait; break any one.
- "Is the GIL going away?" Optional free-threaded builds exist; libraries must be audited and lock-free assumptions revisited.
- "How do you apply back-pressure?" Bounded queues, semaphores, and rejecting or slowing producers rather than buffering without limit.

## Key points
- Concurrency overlaps waiting; parallelism uses several cores at once.
- The GIL lets one thread run bytecode at a time, but is released during blocking I/O.
- Free-threaded builds (supported but optional in 3.14) allow true thread parallelism; shared state still needs locks.
- Use processes for CPU-bound work, with the `__main__` guard and picklable data.
- asyncio schedules coroutines cooperatively on one thread; `await` is where switching happens.
- Prefer `asyncio.run`, `TaskGroup`, `gather` and `timeout`, and keep references to tasks.
- Never block the event loop; use `asyncio.to_thread` or executors for blocking work.
- Choose asyncio or threads for I/O, processes for CPU.

## Quiz
Q: What does the GIL prevent in the standard CPython build?
- [ ] Threads from doing I/O
- [x] Multiple threads from executing Python bytecode at the same time
- [ ] Processes from running in parallel

Why: Only the thread holding the GIL runs bytecode, so CPU-bound threads do not scale across cores.

Q: What happens when you call an `async def` function without `await`?
- [ ] It runs synchronously
- [x] It returns a coroutine object that has not run
- [ ] It raises `SyntaxError`

Why: Coroutines run only when awaited or scheduled on the event loop.

Q: Which is the best choice for speeding up CPU-heavy pure Python on the default build?
- [ ] Threads
- [ ] asyncio
- [x] multiprocessing

Why: Separate processes each have their own interpreter and GIL, giving real parallelism.

Q: Why is `time.sleep(5)` inside an `async def` handler harmful?
- [ ] It raises an error
- [x] It blocks the event loop, freezing all other tasks
- [ ] It cancels the task

Why: The loop is single-threaded, so a blocking call stops every task until it returns.

Q: What should a coroutine do after catching `asyncio.CancelledError` to run cleanup code?
- [ ] Swallow it and return normally
- [x] Re-raise it once cleanup is done
- [ ] Convert it to `TimeoutError`

Why: Swallowing cancellation breaks timeouts and TaskGroups, which rely on the exception propagating.

Q: Which prevents deadlock between two threads that each need locks A and B?
- [ ] Taking the locks in a different order in each thread
- [x] Always acquiring the locks in the same global order
- [ ] Using more threads

Why: A consistent lock order removes the circular wait that deadlock requires.
