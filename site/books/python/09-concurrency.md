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
    participant Loop as "Event loop"
    participant A as "Task A"
    participant B as "Task B"
    participant IO as "Network"
    Loop->>A: "run until await"
    A->>IO: "request data"
    A-->>Loop: "suspended"
    Loop->>B: "run until await"
    B->>IO: "request data"
    B-->>Loop: "suspended"
    IO-->>Loop: "A response ready"
    Loop->>A: "resume"
    A-->>Loop: "finished"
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
