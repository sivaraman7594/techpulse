<!-- part: Python core -->
# Functions, Scope and Closures
> Functions are first-class objects with flexible argument handling, lexical scoping and the ability to capture their surrounding state.

## Defining functions and passing arguments

A function is an object created by `def`. Calling it binds arguments to parameter names. Python supports several parameter kinds, which can be combined in a fixed order.

```python
def connect(host, port=5432, *, timeout=10, ssl=True):
    return f"{host}:{port} timeout={timeout} ssl={ssl}"

print(connect("db.local"))
print(connect("db.local", 5433, timeout=3))
# connect("db", 1, 2)  -> TypeError: timeout is keyword-only
```

- **Positional or keyword**: the default kind.
- **Defaults**: `port=5432`; remember they are evaluated once (chapter 01).
- **Keyword-only**: everything after a bare `*`. They make call sites self-documenting.
- **Positional-only**: everything before `/`, for names that callers should not depend on.

```python
def clamp(value, /, low=0, high=100):
    return max(low, min(value, high))

print(clamp(150))            # 100
print(clamp(5, low=10))      # 10
```

### *args and **kwargs

`*args` collects extra positional arguments into a **tuple**; `**kwargs` collects extra keyword arguments into a **dict**. The same stars also *unpack* at call time.

```python
def log(level, *messages, **context):
    print(level, messages, context)

log("INFO", "started", "ok", user="ada", retries=2)
# INFO ('started', 'ok') {'user': 'ada', 'retries': 2}

parts = ["a", "b"]
opts = {"user": "bo"}
log("DEBUG", *parts, **opts)
```

This pattern is what makes wrappers and decorators possible: a wrapper can accept `*args, **kwargs` and forward them untouched.

```mermaid
flowchart LR
    C["Call: f(1, 2, 3, k=4)"] --> P["Positional: 1"]
    C --> A["args tuple: 2, 3"]
    C --> K["kwargs dict: k=4"]
    P --> F["Function body"]
    A --> F
    K --> F
```

### Return values

A function without a `return` returns `None`. To return several values, return a tuple and unpack it: `lo, hi = bounds(data)`. Python passes references to objects ("pass by object reference"), so mutating a mutable argument is visible to the caller, while rebinding the parameter name is not.

```python
def mutate(items):
    items.append(1)      # caller sees this
    items = [99]         # rebinding only affects the local name

data = []
mutate(data)
print(data)              # [1]
```

## Scope and the LEGB rule

When Python looks up a name it searches four scopes in order:

1. **L**ocal: inside the current function.
2. **E**nclosing: in outer functions, for nested functions.
3. **G**lobal: at module level.
4. **B**uilt-in: names like `len` and `print`.

```mermaid
flowchart TD
    A["Name used in function"] --> L["Local scope"]
    L -->|"not found"| E["Enclosing function scopes"]
    E -->|"not found"| G["Module globals"]
    G -->|"not found"| B["Built-ins"]
    B -->|"not found"| N["NameError"]
```

Scope is decided **at compile time**: if a function assigns to a name anywhere in its body, that name is local for the whole function. That causes this well-known error:

```python
counter = 0

def bump():
    counter += 1      # UnboundLocalError: counter is local here

def bump_global():
    global counter
    counter += 1      # works, but global state is hard to test
```

Use `global` sparingly. For nested functions, `nonlocal` rebinds a name in the enclosing function.

## Closures

**How it flows — a closure and its cell**

```mermaid
flowchart LR
  A["make_counter(100)<br/>outer call"]:::input --> B["Local count = 100<br/>becomes a cell"]:::data
  A --> C["def increment<br/>inner function created"]:::step
  C --> D["return increment<br/>outer frame ends"]:::step
  B --> E["Cell survives<br/>kept by __closure__"]:::data
  D --> E
  F["c2()<br/>call later"]:::input --> G["nonlocal count<br/>count += step"]:::logic
  E --> G
  G --> H["Returns 101<br/>cell now holds 101"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
The variable `count` outlives the call that created it because the inner function holds its cell. Each call to `make_counter` makes a new cell, so counters stay independent.


A **closure** is a function that remembers variables from the scope where it was defined, even after that scope has finished.

```python
def make_counter(start=0):
    count = start
    def increment(step=1):
        nonlocal count
        count += step
        return count
    return increment

c1 = make_counter()
c2 = make_counter(100)
print(c1(), c1(), c2())      # 1 2 101
print(c1.__closure__[0].cell_contents)   # 2
```

Each call to `make_counter` creates a fresh `count`, stored in a **cell** object shared by the inner function. Closures are a lightweight alternative to classes for small stateful behavior, and they are the foundation of decorators.

A classic gotcha is **late binding**: closures capture the *variable*, not its value at creation time.

```python
funcs = [lambda: i for i in range(3)]
print([f() for f in funcs])           # [2, 2, 2]

funcs = [lambda i=i: i for i in range(3)]
print([f() for f in funcs])           # [0, 1, 2]  default captures the value
```

## Lambdas and higher-order functions

A `lambda` is an anonymous function limited to a single expression. It is handy as a short argument, but a named `def` is better for anything non-trivial (it gets a useful name in tracebacks and can have a docstring).

A **higher-order function** takes functions as arguments or returns them. Python's built-ins and standard library rely on this:

```python
words = ["pear", "fig", "banana"]
print(sorted(words, key=len))                  # ['fig', 'pear', 'banana']
print(list(map(str.upper, words)))
print(list(filter(lambda w: len(w) > 3, words)))
print(max(words, key=lambda w: w[-1]))

from functools import partial, reduce
from operator import mul, itemgetter
double = partial(mul, 2)
print(double(21))                              # 42
print(reduce(mul, [1, 2, 3, 4]))               # 24
rows = [{"n": "b", "v": 2}, {"n": "a", "v": 1}]
print(sorted(rows, key=itemgetter("v")))
```

In modern Python, a comprehension is usually more readable than `map` or `filter` with a lambda: `[w.upper() for w in words]`. `functools.partial` pre-fills arguments, and `functools.cache` memoizes pure functions:

```python
from functools import cache

@cache
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

print(fib(80))
```

```mermaid
sequenceDiagram
    participant Caller
    participant Sorted as sorted()
    participant Key as key function
    Caller->>Sorted: sorted(words, key=len)
    loop "each element"
        Sorted->>Key: len(word)
        Key-->>Sorted: sort key
    end
    Sorted-->>Caller: new sorted list
```

## Best practices

- Keep functions small and focused with a docstring that states behavior.
- Prefer keyword-only parameters for optional flags (`*, verbose=False`).
- Avoid mutable defaults; use `None`.
- Return values instead of relying on side effects or globals.
- Annotate parameters and return types (chapter 08).
- Name lambdas by assigning them to a variable only if you must, otherwise use `def`.

## Going deeper

### How a call binds arguments

**How it flows — binding arguments to parameters**

```mermaid
flowchart LR
  A["Call: f('db', timeout=3, region='eu')"]:::input --> B["Positional values<br/>fill parameters left to right"]:::step
  B --> C["Keyword values<br/>matched by name"]:::step
  C --> D{"name already filled<br/>or unknown?"}:::logic
  D -->|duplicate| E["TypeError<br/>multiple values for argument"]:::warn
  D -->|unknown name and kwargs exists| F["Extras go to kwargs dict"]:::data
  D -->|ok| G["Defaults fill the rest"]:::step
  F --> G
  G --> H{"required parameter missing?"}:::logic
  H -->|yes| E
  H -->|no| I["Run function body"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Python assigns positional arguments first, then keywords, then defaults, and complains if anything is duplicated or still missing. `inspect.signature().bind()` runs the same algorithm.


Python matches arguments to parameters in a fixed order: positional values fill positional parameters left to right, keyword arguments are matched by name, leftovers go to `*args` or `**kwargs`, and defaults fill the rest. The `inspect` module exposes the same machinery:

```python
import inspect

def connect(host, port=5432, *, timeout=10, **extra):
    ...

sig = inspect.signature(connect)
print(sig)                       # (host, port=5432, *, timeout=10, **extra)
bound = sig.bind("db", timeout=3, region="eu")
bound.apply_defaults()
print(bound.arguments)
# {'host': 'db', 'port': 5432, 'timeout': 3, 'extra': {'region': 'eu'}}

try:
    sig.bind()
except TypeError as e:
    print(e)                     # missing a required argument: 'host'

print(connect.__defaults__, connect.__kwdefaults__)   # (5432,) {'timeout': 10}
```

Frameworks such as FastAPI read exactly this signature to decide where each parameter comes from. Passing the same name twice fails early, and a positional-only name may reappear inside `**kwargs`:

```python
def f(a, /, **kw):
    return a, kw

print(f(1, a=2))                 # (1, {'a': 2})  no clash: positional-only a is separate

def g(a, b):
    return a + b

try:
    g(1, **{"a": 5, "b": 2})
except TypeError as e:
    print(e)                     # g() got multiple values for argument 'a'
```

### Closure internals

A variable captured by an inner function becomes a **cell**, a tiny box shared by the outer and inner function. Names are looked up through `LOAD_DEREF` instead of `LOAD_FAST`. Several closures created in the same call share the same cell, which is why they can cooperate:

```python
def make_pair():
    count = 0
    def inc():
        nonlocal count
        count += 1
    def get():
        return count
    return inc, get

inc, get = make_pair()
inc(); inc()
print(get())                                  # 2
print(inc.__code__.co_freevars)               # ('count',)
print(inc.__closure__[0] is get.__closure__[0])   # True: one shared cell
```

```mermaid
flowchart LR
    M["make_pair call frame ends"] --> C["cell holding count"]
    I["inc closure"] --> C
    G["get closure"] --> C
```

`nonlocal x` requires that `x` already exists in an enclosing function, otherwise Python raises `SyntaxError: no binding for nonlocal 'x' found`. A name is a free variable of the *closest* enclosing function that assigns it, and the decision is made when the code is compiled.

### Reference table: functools, operator and friends

| Tool | Purpose | One-line sample |
|---|---|---|
| `functools.partial(f, *a, **k)` | Pre-fill arguments | `int2 = partial(int, base=2)`; `int2("101")` gives `5` |
| `functools.cache` | Unbounded memoization (3.9+) | `@cache` |
| `functools.lru_cache(maxsize=n)` | Bounded memoization with stats | `f.cache_info()`, `f.cache_clear()` |
| `functools.cached_property` | Compute once per instance | `@cached_property def total(self): ...` |
| `functools.singledispatch` | Dispatch on the first argument's type | `@describe.register(int)` |
| `functools.reduce(f, it, init)` | Fold to a single value | `reduce(operator.or_, sets, set())` |
| `functools.cmp_to_key` | Use an old-style comparator | `sorted(xs, key=cmp_to_key(cmp))` |
| `functools.wraps` | Copy metadata in decorators | `@wraps(func)` |
| `operator.itemgetter / attrgetter` | Fast key functions | `sorted(rows, key=attrgetter("age"))` |
| `operator.methodcaller` | Call a method by name | `map(methodcaller("strip"), lines)` |
| `inspect.signature(f)` | Introspect parameters | `list(sig.parameters)` |
| `callable(x)` | Is it callable? | `callable(len)` is `True` |
| `any` / `all` with generators | Short-circuiting predicates | `any(map(str.isdigit, parts))` |

```python
from functools import cache, singledispatch, lru_cache

@cache
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

print(fib(80))             # 23416728348467685
print(fib.cache_info())    # CacheInfo(hits=78, misses=81, maxsize=None, currsize=81)

@singledispatch
def describe(x):
    return f"object {x!r}"

@describe.register
def _(x: int):
    return f"int {x}"

@describe.register(list)
def _(x):
    return f"list of {len(x)}"

print(describe(3), describe([1, 2]), describe(2.5))
# int 3 list of 2 object 2.5
```

Caches require **hashable** arguments and keep references to them alive, so a `lru_cache` on a method pins `self` in memory; use `cached_property` or a per-instance cache for methods. Never memoize functions with side effects or time-dependent results.

### Recursion, calls and cost

Python does not optimize tail calls, so recursion depth is bounded by `sys.getrecursionlimit()` (1000 by default). Python 3.12 applies that limit to Python frames only; deep recursion into C code is guarded separately.

```python
import sys

def depth(n=0):
    try:
        return depth(n + 1)
    except RecursionError:
        return n

print(depth() < sys.getrecursionlimit())     # True (a little under 1000)

def total(n):                                # convert deep recursion to a loop
    acc = 0
    while n:
        acc, n = acc + n, n - 1
    return acc
```

Raising the limit with `sys.setrecursionlimit` risks a hard crash of the process in older versions, so prefer an explicit stack or iteration. Function calls are among the costlier basic operations; since 3.11 Python-to-Python calls avoid growing the C stack, but a tight inner loop is still faster with fewer call layers. Use `timeit` rather than guessing.

### What does this print?

```python
x = 10
def f():
    print(x)
    x = 5

try:
    f()
except UnboundLocalError as e:
    print(e)
# cannot access local variable 'x' where it is not associated with a value

def g():
    try:
        return "try"
    finally:
        return "finally"
print(g())                    # finally  (a return in finally wins and swallows errors)

import time
def log(msg, when=time.time()):    # default evaluated ONCE, at def time
    return when
print(log("a") == log("b"))        # True: both reuse the stale timestamp

def counter():
    n = 0
    def inc():
        n += 1                 # UnboundLocalError when called: needs nonlocal
        return n
    return inc

adders = [lambda x, n=n: x + n for n in range(3)]
print([a(10) for a in adders])    # [10, 11, 12]
```

### Idiomatic versus non-idiomatic

| Non-idiomatic | Idiomatic |
|---|---|
| `def f(x=[]):` then mutate | `def f(x=None):` then `x = [] if x is None else x` |
| `map(lambda x: x * 2, xs)` | `[x * 2 for x in xs]` |
| `sorted(xs, key=lambda r: r["age"])` | `sorted(xs, key=itemgetter("age"))` |
| Returning `(ok, value)` tuples for errors | Raise an exception, or return `None` explicitly |
| A function taking 8 booleans | Keyword-only parameters, or a small dataclass |
| `global` state for counters | A closure, a class, or `itertools.count()` |
| `reduce(lambda a, b: a + b, xs)` | `sum(xs)` |

### Version notes

- **3.8**: positional-only parameters (`/`) and the walrus operator `:=`.
- **3.9**: `functools.cache`; **3.10**: clearer error messages for call-binding mistakes; **3.11**: cheaper Python-to-Python calls and exception notes.
- **3.12**: recursion limit applies to Python frames; inline comprehensions.
- **3.14**: annotations on functions are evaluated lazily, and `functools.Placeholder` lets `partial` pre-fill arguments that are not the leftmost.

### Senior interview angles

- "Explain closures and the late-binding trap." Variables, not values, are captured; fix with default arguments, `functools.partial`, or a factory function.
- "Why can't you assign to an outer variable without `nonlocal`?" Assignment creates a local binding at compile time; `nonlocal` redirects it to the enclosing cell.
- "How does `lru_cache` work and what are its hazards?" Dictionary keyed by the call arguments; unhashable arguments fail, methods leak instances, and results are shared mutable objects.
- "What is the difference between `*args` unpacking in a call and in a definition?" Definition collects, call expands; both preserve order, and `**` raises on duplicate keys.
- "Why does Python not do tail-call elimination?" A language-design choice to keep full tracebacks; convert to loops.

## Key points
- Parameters can be positional, keyword, keyword-only (after `*`) or positional-only (before `/`).
- `*args` gathers extras into a tuple and `**kwargs` into a dict; the stars also unpack in calls.
- Arguments are passed as object references: mutation is visible, rebinding is not.
- Name lookup follows LEGB and is resolved at compile time per function.
- Use `nonlocal` and `global` to rebind outer names, but prefer returning values.
- Closures capture variables, not values, which causes late-binding surprises in loops.
- Lambdas are single-expression functions; prefer `def` for anything non-trivial.
- `functools.partial`, `cache` and `operator` helpers reduce boilerplate.

## Quiz
Q: What does `*args` contain inside the function?
- [ ] A list of keyword arguments
- [x] A tuple of extra positional arguments
- [ ] A dict of extra arguments

Why: Extra positional arguments are collected into a tuple, while `**kwargs` is a dict.

Q: Why does `counter += 1` inside a function raise `UnboundLocalError` when `counter` is a module variable?
- [ ] Module variables are read-only
- [x] Assignment makes `counter` local for the whole function body
- [ ] `+=` is not supported on ints

Why: Python decides scope at compile time, so the local name is read before it is assigned.

Q: What does `[lambda: i for i in range(3)]` produce when each lambda is called afterwards?
- [ ] 0, 1, 2
- [x] 2, 2, 2
- [ ] An error

Why: Each closure captures the variable `i`, which holds 2 after the loop finishes.

Q: What does the bare `*` in `def f(a, *, b)` do?
- [ ] Collects extra positional arguments
- [ ] Makes `a` positional-only
- [x] Makes `b` keyword-only

Why: Parameters after a bare `*` can only be supplied by name.

Q: What does `def g():  try: return "try"  finally: return "finally"` return when called?
- [ ] `"try"`
- [x] `"finally"`
- [ ] `None`

Why: A `return` inside `finally` runs last and overrides the earlier return value.

Q: Why can `functools.lru_cache` on an instance method cause a memory leak?
- [ ] It stores results on disk
- [x] The cache keeps a reference to `self` as part of each key, so instances stay alive
- [ ] It disables garbage collection for the class

Why: Cache keys include `self`, so cached entries hold strong references that prevent the instances from being freed.
