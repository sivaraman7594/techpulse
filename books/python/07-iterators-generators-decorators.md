<!-- part: Advanced Python -->
# Iterators, Generators and Decorators
> Iterators and generators let you process data lazily, and decorators let you wrap functions with reusable behavior without changing their code.

## The iteration protocol

A `for` loop is not magic. It relies on two protocols:

- An **iterable** has `__iter__()` returning an iterator (lists, dicts, files, strings).
- An **iterator** has `__next__()` returning the next value and raising `StopIteration` when exhausted; its `__iter__` returns itself.

```python
nums = [10, 20]
it = iter(nums)          # calls nums.__iter__()
print(next(it))          # 10
print(next(it))          # 20
# next(it) -> StopIteration

# What "for x in nums" really does:
it = iter(nums)
while True:
    try:
        x = next(it)
    except StopIteration:
        break
    print(x)
```

```mermaid
sequenceDiagram
    participant For as for loop
    participant Iterable
    participant Iterator
    For->>Iterable: iter()
    Iterable-->>For: iterator
    loop "until exhausted"
        For->>Iterator: next()
        Iterator-->>For: value
    end
    Iterator-->>For: raises StopIteration
```

You can write an iterator as a class:

```python
class Countdown:
    def __init__(self, start):
        self.current = start
    def __iter__(self):
        return self
    def __next__(self):
        if self.current <= 0:
            raise StopIteration
        self.current -= 1
        return self.current + 1

print(list(Countdown(3)))   # [3, 2, 1]
```

An iterator is **single-use**: once consumed, it is empty. A reusable iterable, like a list, produces a fresh iterator each time `iter()` is called. A common bug is looping twice over a generator and wondering why the second loop does nothing.

## Generators

Writing iterator classes is verbose. A **generator function** contains `yield`; calling it returns a generator object (an iterator) whose body runs lazily, pausing at each `yield` and keeping its local state.

```python
def countdown(n):
    while n > 0:
        yield n
        n -= 1

g = countdown(3)
print(next(g), next(g), next(g))   # 3 2 1
```

```mermaid
stateDiagram-v2
    [*] --> Created: call generator function
    Created --> Suspended: first next() runs to yield
    Suspended --> Suspended: next() resumes to next yield
    Suspended --> Finished: function returns
    Finished --> [*]: StopIteration
```

The main benefit is **memory efficiency**: values are produced one at a time, so you can handle streams larger than memory or even infinite ones.

```python
def read_large(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            yield line.rstrip("\n")

def fibonacci():
    a, b = 0, 1
    while True:
        yield a
        a, b = b, a + b

from itertools import islice
print(list(islice(fibonacci(), 10)))
```

### Pipelines, yield from and send

**How it flows — a lazy generator pipeline**

```mermaid
flowchart LR
  A["read_lines(file)<br/>yields one line"]:::input --> B["parse(lines)<br/>yields a dict"]:::step
  B --> C["only_errors(rows)<br/>skips non-matching"]:::logic
  C --> D["sum(1 for ...)<br/>consumer pulls values"]:::output
  D -->|next| C
  C -->|next| B
  B -->|next| A
  A --> E["File exhausted<br/>StopIteration ends chain"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Nothing runs until the final consumer asks for a value; each request pulls one item back through every stage. Only one line is in memory at a time, however large the file.


Generators compose into lazy pipelines where each stage pulls from the previous:

```python
def numbers():
    yield from range(1, 100)       # delegate to another iterable

def evens(source):
    return (n for n in source if n % 2 == 0)

def squared(source):
    return (n * n for n in source)

print(sum(squared(evens(numbers()))))
```

`yield from` delegates to a sub-iterator and forwards its return value. Generators can also receive values with `send()`, which is the mechanism that originally inspired coroutines, but modern code uses `async`/`await` for that (chapter 09). The `itertools` module offers lazy building blocks: `chain`, `islice`, `groupby`, `batched` (3.12+), `product`, `accumulate`.

Remember that generators hold open resources (like the file above) until finished or closed; use `with` inside the generator, and call `.close()` if you abandon one early.

## Decorators

**How it flows — applying and calling a decorator**

```mermaid
flowchart LR
  A["@timed<br/>def work(): ..."]:::input --> B["def runs<br/>function object created"]:::step
  B --> C["work = timed(work)<br/>at definition time"]:::logic
  C --> D["wrapper closure<br/>holds original func"]:::data
  E["work(5)<br/>later call"]:::input --> F["wrapper(*args, **kwargs)<br/>before logic, e.g. start timer"]:::step
  D --> F
  F --> G["func(*args, **kwargs)<br/>original body"]:::logic
  G --> H["after logic<br/>log duration, return result"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
The `@` line is just sugar: the name is rebound to whatever the decorator returns, usually a wrapper closure. Every later call goes through that wrapper first.


Functions are objects (chapter 04), so a function can receive another function and return a replacement. A **decorator** is that pattern with the `@` syntax:

```python
@my_decorator
def greet(): ...

# is exactly equivalent to:
greet = my_decorator(greet)
```

A basic decorator that times a function:

```python
import time
from functools import wraps

def timed(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        try:
            return func(*args, **kwargs)
        finally:
            elapsed = time.perf_counter() - start
            print(f"{func.__name__} took {elapsed:.4f}s")
    return wrapper

@timed
def compute(n):
    """Add numbers up to n."""
    return sum(range(n))

print(compute(1_000_000))
print(compute.__name__, compute.__doc__)   # preserved thanks to wraps
```

Without `functools.wraps`, `compute.__name__` would be `"wrapper"` and the docstring and signature information would be lost, breaking introspection, debugging and tools such as FastAPI that read function signatures. **Always use `@wraps(func)`.** It also sets `__wrapped__`, pointing to the original.

The wrapper takes `*args, **kwargs` so it can decorate any function and forward calls unchanged.

### Decorators with arguments

When a decorator needs configuration (`@retry(times=3)`), you add one more level: a **decorator factory** that takes the arguments and returns the real decorator.

```python
import time
from functools import wraps

def retry(times=3, delay=0.1, exceptions=(Exception,)):
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            last = None
            for attempt in range(1, times + 1):
                try:
                    return func(*args, **kwargs)
                except exceptions as exc:
                    last = exc
                    time.sleep(delay)
            raise last
        return wrapper
    return decorator

calls = {"n": 0}

@retry(times=3, exceptions=(ConnectionError,))
def flaky():
    calls["n"] += 1
    if calls["n"] < 3:
        raise ConnectionError("try again")
    return "ok"

print(flaky())   # ok, after two failures
```

```mermaid
flowchart TD
    A["retry(times=3)"] --> B["decorator(func)"]
    B --> C["wrapper(args, kwargs)"]
    C --> D["call original func"]
    D -->|"error"| E["retry or raise"]
    D -->|"success"| F["return result"]
```

Reading `@retry(times=3)` as "call `retry(3)` first, then apply what it returns as the decorator" makes the three nested layers easy to follow.

### Other forms and uses

Decorators can also be classes (with `__call__`), be stacked (applied bottom-up), or decorate classes. Built-in examples include `@property`, `@staticmethod`, `@functools.cache`, `@dataclass` and `@contextmanager`. Frameworks use them heavily: FastAPI's `@app.get("/items")` registers a function as a route handler and returns it unchanged, which is a decorator that does not wrap at all.

```python
registry = {}

def register(name):
    def decorator(func):
        registry[name] = func
        return func          # return the original, no wrapper
    return decorator

@register("hello")
def hello():
    return "hi"

print(registry["hello"]())
```

Decorating `async def` functions needs an `async def wrapper` that awaits the call; a sync wrapper would return an un-awaited coroutine.

## Common mistakes

- Forgetting `return` of the wrapper result, so the decorated function returns `None`.
- Omitting `@wraps`, which destroys the name, docstring and signature.
- Consuming a generator twice.
- Using `@decorator` without parentheses when it is a factory that requires them (or vice versa).
- Building a huge list when a generator expression would do.

## Going deeper

### Generator life cycle: send, throw, close and return

A generator is a suspended stack frame. Beyond `next()` you can push values in, inject exceptions, and read a final return value.

```python
import inspect

def averager():
    total, n, avg = 0.0, 0, None
    while True:
        x = yield avg            # yield is an expression: it receives send() values
        total += x
        n += 1
        avg = total / n

g = averager()
print(inspect.getgeneratorstate(g))      # GEN_CREATED
next(g)                                  # "prime": run to the first yield
print(g.send(10), g.send(20), g.send(30))   # 10.0 15.0 20.0
print(inspect.getgeneratorstate(g))      # GEN_SUSPENDED
g.close()                                # raises GeneratorExit at the yield
print(inspect.getgeneratorstate(g))      # GEN_CLOSED
```

```mermaid
sequenceDiagram
    participant C as Caller
    participant G as Generator
    C->>G: next(g) runs to first yield
    G-->>C: yields None
    C->>G: send(10)
    G-->>C: yields 10.0
    C->>G: throw(ValueError)
    G-->>C: raises inside the generator at the yield
    C->>G: close()
    G-->>C: GeneratorExit, finally blocks run
```

`return value` inside a generator ends it and stores the value on the `StopIteration` that `yield from` unwraps:

```python
def inner():
    yield 1
    yield 2
    return "done"

def outer():
    result = yield from inner()          # forwards send/throw too
    print("inner returned", result)
    yield 3

print(list(outer()))
# inner returned done
# [1, 2, 3]

def resource():
    try:
        yield 1
        yield 2
    finally:
        print("cleanup")

r = resource()
next(r)
r.close()                                # cleanup
```

Since PEP 479 (3.7) a stray `StopIteration` raised inside a generator becomes `RuntimeError`, so bugs cannot silently end a loop early:

```python
def bad():
    yield 1
    raise StopIteration

try:
    list(bad())
except RuntimeError as e:
    print(e)                             # generator raised StopIteration
```

### Lazy evaluation puzzles

```python
xs = [1, 2, 3]
g = (x * 2 for x in xs)      # the OUTERMOST iterable is evaluated right now
xs = [10]
print(list(g))               # [2, 4, 6]

n = 2
g = (x * n for x in range(3))    # but n is looked up lazily, at iteration time
n = 10
print(list(g))               # [0, 10, 20]

g = (i for i in range(3))
print(sum(g), sum(g))        # 3 0   exhausted after the first pass
print(bool(g))               # True  a generator is always truthy, even when empty
```

Memory difference at scale: `sys.getsizeof(list(range(1_000_000)))` is about 8 MB for the pointer array alone, while `sys.getsizeof(x for x in range(1_000_000))` is a couple of hundred bytes, because only the frame is stored. A generator still costs time per item (a resume and a yield), so for small data a list comprehension is often faster.

### Making your own classes iterable

**How it flows — what iter() does with an object**

```mermaid
flowchart TD
  A["for x in obj"]:::input --> B["iter(obj)"]:::step
  B --> C{"has __iter__?"}:::logic
  C -->|yes| D["Call __iter__<br/>must return an iterator"]:::step
  C -->|no| E{"has __getitem__?"}:::logic
  E -->|yes| F["Legacy protocol<br/>obj[0], obj[1] until IndexError"]:::step
  E -->|no| G["TypeError<br/>object is not iterable"]:::warn
  D --> H["Loop calls __next__"]:::step
  F --> H
  H --> I{"StopIteration?"}:::logic
  I -->|no| J["Body runs with x"]:::output
  J --> H
  I -->|yes| K["Loop ends"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
`for` first asks for an iterator, preferring `__iter__` and falling back to the old index-based protocol. A generator method as `__iter__` is the easiest way to satisfy it.


Return a fresh iterator from `__iter__` so the object can be looped many times. A generator method is the simplest way:

```python
class Playlist:
    def __init__(self, *songs):
        self.songs = list(songs)
    def __iter__(self):
        yield from self.songs            # new generator on every for loop
    def __reversed__(self):
        yield from reversed(self.songs)

p = Playlist("a", "b", "c")
print(list(p), list(p))                  # ['a', 'b', 'c'] ['a', 'b', 'c']
print(list(reversed(p)))                 # ['c', 'b', 'a']
```

If a class defines only `__getitem__` with integer indexes starting at 0, Python still iterates it through the old sequence protocol, a legacy you may meet in interviews. The two-argument form `iter(callable, sentinel)` turns "call until a sentinel appears" into a loop:

```python
import io
from functools import partial
stream = io.BytesIO(b"abcdefg")
print(list(iter(partial(stream.read, 3), b"")))   # [b'abc', b'def', b'g']
print(next(iter([]), "empty"))                    # empty  (default avoids StopIteration)
```

### Reference table: itertools

| Function | Purpose | One-line sample |
|---|---|---|
| `count(start, step)` | Infinite counter | `islice(count(10, 5), 3)` gives 10, 15, 20 |
| `cycle(it)` | Repeat forever (buffers items) | `islice(cycle("ab"), 5)` gives a, b, a, b, a |
| `chain(*its)` / `chain.from_iterable` | Concatenate lazily | `list(chain([1], [2, 3]))` |
| `islice(it, stop)` | Slice an iterator | `list(islice(gen, 5))` |
| `takewhile` / `dropwhile` | Prefix by predicate | `takewhile(str.isdigit, "12ab3")` gives 1, 2 |
| `groupby(it, key)` | Group **consecutive** equal keys | sort first by the same key |
| `accumulate(it, func)` | Running totals | `list(accumulate([1, 2, 3]))` gives `[1, 3, 6]` |
| `product(a, b)` | Cartesian product | `product("ab", repeat=2)` |
| `permutations` / `combinations` | Arrangements | `combinations("abc", 2)` gives 3 pairs |
| `zip_longest(a, b, fillvalue=)` | Pad shorter input | `zip_longest("ab", "c", fillvalue="-")` |
| `starmap(f, rows)` | Call `f(*row)` | `starmap(pow, [(2, 3)])` gives 8 |
| `tee(it, n)` | Independent copies of an iterator | Buffers data: avoid if one copy runs far ahead |
| `pairwise(it)` | Overlapping pairs (3.10+) | `pairwise([1, 2, 3])` |
| `batched(it, n)` | Fixed-size chunks (3.12+) | `batched(range(5), 2)` |

```python
from itertools import groupby

rows = sorted([("a", 1), ("b", 2), ("a", 3)], key=lambda r: r[0])
for key, grp in groupby(rows, key=lambda r: r[0]):
    print(key, [v for _, v in grp])
# a [1, 3]
# b [2]
# Without sorting, "a" would appear twice: groupby only merges neighbours.
```

### Decorator patterns beyond the basics

**Stacking order.** Decorators apply bottom-up, so the top one is outermost:

```python
def bold(f):
    return lambda: f"<b>{f()}</b>"

def italic(f):
    return lambda: f"<i>{f()}</i>"

@bold
@italic
def text():
    return "hi"

print(text())      # <b><i>hi</i></b>
```

**Usable with or without parentheses.** Make the first parameter optional and the rest keyword-only:

```python
from functools import wraps

def retry(func=None, *, times=3):
    def decorate(f):
        @wraps(f)
        def wrapper(*args, **kwargs):
            for attempt in range(1, times + 1):
                try:
                    return f(*args, **kwargs)
                except ConnectionError:
                    if attempt == times:
                        raise
        return wrapper
    return decorate if func is None else decorate(func)

@retry                  # bare form
def a(): ...

@retry(times=5)         # configured form
def b(): ...
```

**Class-based decorators** keep state naturally, but you must copy metadata yourself, and implement `__get__` if the target is used as a method:

```python
import functools

class CountCalls:
    def __init__(self, func):
        functools.update_wrapper(self, func)
        self.func, self.calls = func, 0
    def __call__(self, *args, **kwargs):
        self.calls += 1
        return self.func(*args, **kwargs)

@CountCalls
def hello():
    return "hi"

hello(); hello()
print(hello.calls, hello.__name__)      # 2 hello
```

**Async-aware** decorators need `async def wrapper` and `await`; `inspect.iscoroutinefunction(f)` lets one decorator support both:

```python
import inspect, time
from functools import wraps

def timed(f):
    if inspect.iscoroutinefunction(f):
        @wraps(f)
        async def awrapper(*a, **k):
            t = time.perf_counter()
            try:
                return await f(*a, **k)
            finally:
                print(f"{f.__name__}: {time.perf_counter() - t:.3f}s")
        return awrapper
    @wraps(f)
    def wrapper(*a, **k):
        t = time.perf_counter()
        try:
            return f(*a, **k)
        finally:
            print(f"{f.__name__}: {time.perf_counter() - t:.3f}s")
    return wrapper
```

`inspect.unwrap(f)` follows the `__wrapped__` chain back to the original function, which is how test code reaches an undecorated implementation. A class decorator receives and returns a class, for example to add a `__repr__` or register it. Typed decorators that preserve signatures use `ParamSpec` (chapter 08).

### Idiomatic versus non-idiomatic

| Non-idiomatic | Idiomatic |
|---|---|
| `result = []; for ...: result.append(f(x))` | List comprehension, or a generator if consumed once |
| Returning a list from a function that streams a file | `yield` each parsed item |
| Manual `while True: try: next(it)` | `for x in it:` |
| Hand-written iterator class | A generator function |
| Wrapper without `@wraps` | Always `@wraps(func)` |
| `len(list(gen))` | `sum(1 for _ in gen)` |
| Several `if retry_count:` branches in each function | One `@retry` decorator |

### Version notes

- **3.7**: PEP 479 makes `StopIteration` inside generators a `RuntimeError`.
- **3.10**: `aiter()` and `anext()` built-ins, `itertools.pairwise`.
- **3.12**: `itertools.batched`, and the three-argument form of `generator.throw()` is deprecated in favour of passing an exception instance.
- **3.13**: `itertools.batched(..., strict=True)`. In free-threaded builds (3.13+), do not share one generator between threads: resuming a running generator raises `ValueError: generator already executing`.

### Senior interview angles

- "Difference between an iterable and an iterator?" An iterable produces iterators; an iterator is its own iterator and is single-use. Explain `Playlist` above.
- "Why must a decorator return the wrapper's result?" Otherwise callers get `None`; also forward exceptions untouched.
- "How does `@contextmanager` work?" It wraps a generator: code before `yield` is `__enter__`, the yielded value is the `as` target, code after is `__exit__`, and exceptions are thrown into the generator.
- "Where would you not use a generator?" When you need random access, `len`, repeated passes, or when the per-item overhead dominates small data.
- "How would you implement `functools.lru_cache` yourself?" A decorator holding a dict keyed on `args` plus sorted `kwargs`, with `OrderedDict` for eviction.

## Key points
- `for` uses `iter()` and `next()`; iterators raise `StopIteration` and are single-use.
- Generators use `yield` to produce values lazily and keep their local state between calls.
- Lazy pipelines of generators process large or infinite data in constant memory.
- `yield from` delegates to a sub-iterator; `itertools` supplies many lazy tools.
- A decorator is a callable that takes a function and returns a replacement, applied with `@`.
- Always use `functools.wraps` so names, docstrings and signatures survive.
- Decorators with arguments are factories: three nested functions.
- Async functions require async wrappers.

## Quiz
Q: What exception ends iteration for an iterator?
- [ ] `IndexError`
- [x] `StopIteration`
- [ ] `EOFError`

Why: `__next__` raises `StopIteration` to signal that no values remain, and `for` loops handle it silently.

Q: What is the main advantage of a generator over building a list?
- [ ] It can be indexed
- [ ] It can be iterated many times
- [x] It produces values lazily, using little memory

Why: Generators compute one item at a time, so large or infinite streams are practical.

Q: What does `@wraps(func)` do inside a decorator?
- [ ] Makes the wrapper run faster
- [x] Copies the original name, docstring and other metadata to the wrapper
- [ ] Catches exceptions from the function

Why: It preserves introspection data that tools and frameworks depend on.

Q: What structure does `@retry(times=3)` require?
- [ ] A single function that takes `func`
- [x] A factory returning a decorator that returns a wrapper
- [ ] A class with no methods

Why: The arguments are consumed by the outer function, which returns the actual decorator.

Q: What does `g = (i for i in range(3)); print(sum(g), sum(g))` print?
- [ ] `3 3`
- [x] `3 0`
- [ ] `0 0`

Why: A generator is single-use, so the second `sum` finds it already exhausted.

Q: With `@bold` placed above `@italic` on a function, which wrapper is outermost at call time?
- [x] `bold`, because decorators are applied bottom-up and the top one wraps the result
- [ ] `italic`, because it is closest to the function
- [ ] Neither, they run in parallel

Why: `@bold @italic def f` equals `f = bold(italic(f))`, so `bold` runs first and calls `italic`.
