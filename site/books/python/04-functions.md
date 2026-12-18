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
    participant Sorted as "sorted()"
    participant Key as "key function"
    Caller->>Sorted: "sorted(words, key=len)"
    loop "each element"
        Sorted->>Key: "len(word)"
        Key-->>Sorted: "sort key"
    end
    Sorted-->>Caller: "new sorted list"
```

## Best practices

- Keep functions small and focused with a docstring that states behavior.
- Prefer keyword-only parameters for optional flags (`*, verbose=False`).
- Avoid mutable defaults; use `None`.
- Return values instead of relying on side effects or globals.
- Annotate parameters and return types (chapter 08).
- Name lambdas by assigning them to a variable only if you must, otherwise use `def`.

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
