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
    participant For as "for loop"
    participant Iterable
    participant Iterator
    For->>Iterable: "iter()"
    Iterable-->>For: "iterator"
    loop "until exhausted"
        For->>Iterator: "next()"
        Iterator-->>For: "value"
    end
    Iterator-->>For: "raises StopIteration"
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
    [*] --> Created: "call generator function"
    Created --> Suspended: "first next() runs to yield"
    Suspended --> Suspended: "next() resumes to next yield"
    Suspended --> Finished: "function returns"
    Finished --> [*]: "StopIteration"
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
