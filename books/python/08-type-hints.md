<!-- part: Advanced Python -->
# Type Hints in Depth
> Type hints describe the shapes of your data so tools can catch bugs before runtime, and they are the foundation that Pydantic and FastAPI build on.

## What hints do, and what they do not

Annotations attach type information to variables, parameters and return values. **CPython does not enforce them at runtime.** They are metadata for static checkers (mypy, pyright), editors and libraries that read them. FastAPI and Pydantic are exactly such libraries: they inspect annotations at runtime to validate and convert data.

```python
def greet(name: str, times: int = 1) -> str:
    return ", ".join([f"hello {name}"] * times)

count: int = 3
names: list[str] = []
```

```mermaid
flowchart LR
    A["Annotated source code"] --> B["Static checker: mypy or pyright"]
    A --> C["Runtime: ignored by Python itself"]
    A --> D["Libraries read annotations: Pydantic, FastAPI"]
    B --> E["Errors found before running"]
    D --> F["Validation and docs"]
```

Python 3.14 evaluates annotations lazily by default (PEP 649/749), so forward references to classes defined later usually work without quotes. On older versions use quoted names (`"Node"`) or `from __future__ import annotations`.

## Everyday type syntax

Modern syntax (3.10+) uses built-in generics and the `|` operator:

```python
from collections.abc import Callable, Iterable, Mapping, Sequence

def first(items: Sequence[int]) -> int | None:
    return items[0] if items else None

def total(prices: Mapping[str, float]) -> float:
    return sum(prices.values())

def apply(func: Callable[[int], str], values: Iterable[int]) -> list[str]:
    return [func(v) for v in values]

pair: tuple[int, str] = (1, "a")
ids: tuple[int, ...] = (1, 2, 3)       # variable length
config: dict[str, list[int]] = {}
```

Use `X | None` instead of `Optional[X]`. Prefer abstract parameter types (`Sequence`, `Mapping`, `Iterable`) and concrete return types (`list`, `dict`): accept the widest thing you can handle, return something specific. Useful extras: `Any` (opt out), `object` (anything, but you can do nothing with it), `Literal["r", "w"]`, `Final`, `ClassVar`, `NoReturn`/`Never`, and `Self` for methods returning their own class.

## Generics

A **generic** function or class works across types while preserving the relationship between them. Python 3.12 added concise syntax with square brackets (PEP 695):

```python
def first_or[T](items: list[T], default: T) -> T:
    return items[0] if items else default

class Stack[T]:
    def __init__(self) -> None:
        self._items: list[T] = []

    def push(self, item: T) -> None:
        self._items.append(item)

    def pop(self) -> T:
        return self._items.pop()

s = Stack[int]()
s.push(1)
# s.push("x")  -> flagged by the type checker

type UserId = int                      # 3.12 type alias statement
type Tree[T] = T | list["Tree[T]"]
```

Before 3.12 you declared `T = TypeVar("T")` and inherited from `Generic[T]`; you will still see this in existing code. Bounds restrict a type variable: `def biggest[T: (int, float)](...)` for a constraint, or `[T: Comparable]` for an upper bound. Related tools are `ParamSpec` (preserves a decorator's parameter types) and `TypeVarTuple` (variadic generics).

```mermaid
classDiagram
    class Stack_T {
        -items
        +push(item)
        +pop()
    }
    class Stack_int {
    }
    class Stack_str {
    }
    Stack_T <|-- Stack_int : "T is int"
    Stack_T <|-- Stack_str : "T is str"
```

## TypedDict and NamedTuple

A `TypedDict` describes the exact keys and value types of a dictionary, ideal for JSON-shaped data. At runtime it is just a normal dict.

```python
from typing import TypedDict, NotRequired, NamedTuple

class Movie(TypedDict):
    title: str
    year: int
    rating: NotRequired[float]

m: Movie = {"title": "Alien", "year": 1979}

class Coord(NamedTuple):
    lat: float
    lon: float

c = Coord(1.0, 2.0)
print(c.lat, c[1])
```

Use TypedDict when you must keep a plain dict (for example, parsed JSON), a dataclass for internal objects, and a Pydantic model when you need validation.

## Protocol, Annotated and more

**How it flows — structural typing with a Protocol**

```mermaid
flowchart LR
  A["class Closeable(Protocol)<br/>def close(self) -> None"]:::data --> B["def shutdown(r: Closeable)<br/>parameter type"]:::step
  C["class Conn<br/>defines close(), no inheritance"]:::input --> D{"checker: has matching close?"}:::logic
  B --> D
  D -->|yes| E["shutdown(Conn()) accepted"]:::output
  F["class Menu<br/>no close method"]:::input --> G{"checker: has matching close?"}:::logic
  B --> G
  G -->|no| H["Error: incompatible argument"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A Protocol describes the methods an argument must have, and any class with matching methods qualifies without inheriting from it. This is duck typing that a checker can verify.


**Protocol** gives structural typing (see chapter 05):

```python
from typing import Protocol, runtime_checkable

@runtime_checkable
class SupportsClose(Protocol):
    def close(self) -> None: ...

def cleanup(items: list[SupportsClose]) -> None:
    for item in items:
        item.close()
```

**Annotated** attaches extra metadata to a type without changing the type itself. Static checkers see only the base type, while runtime libraries read the metadata. This is central to modern FastAPI and Pydantic:

```python
from typing import Annotated, get_type_hints, get_args

PositiveInt = Annotated[int, "must be > 0"]

def set_quantity(q: PositiveInt) -> None: ...

hints = get_type_hints(set_quantity, include_extras=True)
print(hints["q"])               # Annotated[int, 'must be > 0']
print(get_args(hints["q"]))     # (<class 'int'>, 'must be > 0')

# In FastAPI you will write things like:
# limit: Annotated[int, Query(ge=1, le=100)] = 10
```

Other helpers worth knowing:

- `TypeGuard` / `TypeIs`: functions that narrow a type for the checker.
- `@overload`: declare several call signatures for one implementation.
- `@override` (3.12): mark a method that intentionally overrides a parent's, so a checker flags typos.
- `cast(T, value)`: assert a type to the checker without runtime effect; use sparingly.

```python
from typing import overload, override

@overload
def parse(x: str) -> int: ...
@overload
def parse(x: bytes) -> float: ...
def parse(x):
    return int(x) if isinstance(x, str) else float(x)

class Base:
    def run(self) -> None: ...

class Child(Base):
    @override
    def run(self) -> None: ...
```

### Narrowing

**How it flows — narrowing a union type**

```mermaid
flowchart TD
  A["value: str | int | None<br/>declared type"]:::data --> B{"value is None?"}:::logic
  B -->|yes| C["Type is None<br/>return early"]:::output
  B -->|no| D["Type is str | int"]:::data
  D --> E{"isinstance(value, str)?"}:::logic
  E -->|yes| F["Type is str<br/>value.upper() allowed"]:::output
  E -->|no| G["Type is int<br/>value + 1 allowed"]:::output
  A --> H["value.upper() here<br/>None and int have no upper"]:::warn
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each runtime check removes possibilities from the declared type inside that branch. The checker follows those checks, so code after them can safely use the narrower type.


Checkers refine types through control flow, so `isinstance`, `is None` and truthiness checks all narrow a union:

```python
def length(value: str | list[int] | None) -> int:
    if value is None:
        return 0
    return len(value)      # here value is str | list[int]
```

## Checking your code: mypy and pyright

**How it flows — static checking versus runtime**

```mermaid
flowchart LR
  A["Source with hints<br/>def f(x: int) -> str"]:::input --> B["mypy / pyright<br/>reads code, never runs it"]:::logic
  B --> C{"types consistent?"}:::logic
  C -->|no| D["Error report<br/>arg-type, return-value"]:::warn
  D --> E["Developer fixes code"]:::step
  E --> A
  C -->|yes| F["CI passes"]:::output
  A --> G["python app.py<br/>hints stored, not enforced"]:::step
  G --> H["Runtime behaviour<br/>same with or without hints"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The checker is a separate pass over the source that finds mismatches before the program runs. The interpreter itself ignores the hints, so checking only helps if you run it in your editor and CI.


- **mypy**, the original checker, is configured in `pyproject.toml` (`[tool.mypy]`, with `strict = true` for maximum rigor). Run `mypy src`.
- **pyright** is faster and powers Pylance in VS Code. Run `pyright`.
- Newer Rust-based checkers such as `ty` and `pyrefly` are emerging as faster alternatives; the annotations you write work with all of them.

Adopt gradually: start with annotations on public functions, enable stricter flags over time, and run the checker in CI next to your tests (chapter 10). Add `py.typed` to a package to tell users that it ships type information. Use `# type: ignore[code]` sparingly, always with a specific error code and a reason.

## Common mistakes

- Assuming hints are validated at runtime; passing a `str` to an `int` parameter will not fail by itself.
- Using `Any` everywhere, which turns the checker off.
- Using mutable defaults like `list[str] = []` in signatures.
- Annotating parameters with concrete `list` when `Sequence` or `Iterable` is enough.
- Over-annotating local variables the checker can already infer.

## Going deeper

### Reading annotations at runtime

Annotations live in `__annotations__`, and string (forward) references are resolved by `typing.get_type_hints`. `get_origin` and `get_args` take a generic apart, which is how Pydantic and FastAPI discover that a parameter is `list[int] | None`.

```python
from typing import get_type_hints, get_origin, get_args

def f(a: int, b: "str" = "", *items: float) -> bool: ...

print(f.__annotations__)
# {'a': <class 'int'>, 'b': 'str', 'items': <class 'float'>, 'return': <class 'bool'>}
print(get_type_hints(f)["b"])                  # <class 'str'>

print(get_origin(list[int]), get_args(dict[str, int]))
# <class 'list'> (<class 'str'>, <class 'int'>)
print(get_args(int | None))                    # (<class 'int'>, <class 'NoneType'>)
```

Since 3.14, annotations are evaluated lazily, and the new `annotationlib.get_annotations(obj, format=...)` can return real objects, forward-reference stand-ins, or source strings, which makes libraries more robust against names that do not exist yet. Also in 3.14, `typing.Union[int, str]` and `int | str` produce the same kind of object, so code that inspects unions with `get_origin` should handle both spellings.

### Variance: why `list[Dog]` is not a `list[Animal]`

```python
from collections.abc import Sequence

class Animal: ...
class Dog(Animal): ...

def feed(animals: list[Animal]) -> None:
    animals.append(Animal())          # legal for list[Animal]

def count(animals: Sequence[Animal]) -> int:
    return len(animals)

dogs: list[Dog] = [Dog()]
feed(dogs)    # mypy: Argument 1 to "feed" has incompatible type "list[Dog]"; expected "list[Animal]"
count(dogs)   # fine: Sequence is read-only, hence covariant
```

`list` and `dict` values are **invariant** because they can be written to; read-only protocols (`Sequence`, `Mapping` values, `Iterable`) are **covariant**; consumers such as `Callable` parameters are **contravariant**. With PEP 695 syntax (`class Box[T]:`) the checker infers variance from how `T` is used, so you no longer declare `covariant=True` by hand.

```mermaid
flowchart TD
    A["Parameter holds a collection"] --> B{"Only iterate once?"}
    B -->|"yes"| C["Iterable"]
    B -->|"no"| D{"Need len or indexing?"}
    D -->|"yes"| E["Sequence"]
    D -->|"no"| F{"Key lookup only?"}
    F -->|"yes"| G["Mapping"]
    F -->|"no, must mutate"| H["list, dict, MutableSequence"]
```

### Typed decorators with ParamSpec

Without `ParamSpec`, decorating a function erases its signature in the checker's eyes. With it, the wrapper keeps the original parameters and return type:

```python
from collections.abc import Callable
from functools import wraps

def logged[**P, R](func: Callable[P, R]) -> Callable[P, R]:
    @wraps(func)
    def wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
        print(f"calling {func.__name__}")
        return func(*args, **kwargs)
    return wrapper

@logged
def add(a: int, b: int = 0) -> int:
    return a + b

print(add(1, b=2))      # calling add
                        # 3
# add("x")              # mypy still reports: Argument 1 has incompatible type "str"
```

On Python before 3.12 write `P = ParamSpec("P")` and `R = TypeVar("R")` at module level. `Concatenate[Request, P]` describes decorators that inject a leading argument, which is exactly what dependency-style helpers do.

### Reference table: typing constructs

| Construct | Meaning | One-line sample |
|---|---|---|
| `Any` / `object` | Opt out / accept anything but use nothing | `def log(x: object) -> None` |
| `Never`, `NoReturn` | Function never returns, or unreachable code | `def fail() -> NoReturn: raise SystemExit` |
| `Literal["a", "b"]` | Exact values | `mode: Literal["r", "w"]` |
| `Final`, `@final` | Constant or non-overridable | `MAX: Final = 10` |
| `ClassVar[T]` | Class-level attribute | `registry: ClassVar[dict[str, int]]` |
| `NewType` | Distinct type, zero runtime cost | `UserId = NewType("UserId", int)` |
| `type X = ...` | Alias statement (3.12) | `type Json = dict[str, "Json"] \| list["Json"] \| str` |
| `Self` | Return the instance's own class | `def with_x(self) -> Self` |
| `TypeGuard` / `TypeIs` | User-defined narrowing (`TypeIs` in 3.13) | `def is_str(x: object) -> TypeIs[str]` |
| `Required`, `NotRequired`, `ReadOnly` | TypedDict key rules (`ReadOnly` 3.13) | `id: ReadOnly[int]` |
| `Unpack[TD]` | Type `**kwargs` from a TypedDict | `**opts: Unpack[Options]` |
| `ParamSpec`, `Concatenate` | Signature-preserving wrappers | `Callable[P, R]` |
| `TypeVarTuple` | Variadic generics | `def f[*Ts](*args: *Ts)` |
| `assert_never` | Exhaustiveness check | `case _: assert_never(x)` |
| `assert_type`, `reveal_type` | Test or print the inferred type | `reveal_type(x)` |
| `TYPE_CHECKING` | Import only for the checker | `if TYPE_CHECKING: from m import U` |
| `warnings.deprecated` (3.13) | Mark API deprecated, checkers warn too | `@deprecated("use g")` |
| `cast(T, x)` | Assert a type without checking | `cast(int, value)` |

```python
from typing import Literal, NewType, TypeIs, assert_never

UserId = NewType("UserId", int)
uid = UserId(5)
print(uid, type(uid))                # 5 <class 'int'>  zero runtime overhead

def area(shape: Literal["circle", "square"], x: float) -> float:
    match shape:
        case "circle":
            return 3.14159 * x * x
        case "square":
            return x * x
        case _:
            assert_never(shape)      # adding "triangle" to the Literal makes the checker fail here

def is_str_list(v: list[object]) -> TypeIs[list[str]]:
    return all(isinstance(i, str) for i in v)

def shout(v: list[object]) -> list[str]:
    if is_str_list(v):
        return [s.upper() for s in v]     # narrowed to list[str] in this branch
    return []
```

`TypeIs` narrows in both branches (the `else` branch knows the value is *not* that type), while the older `TypeGuard` only narrows the positive branch, so prefer `TypeIs` unless the guard is not a true subtype check.

### Circular imports and forward references

**How it flows — breaking an import cycle with TYPE_CHECKING**

```mermaid
flowchart LR
  A["models.py<br/>needs Order for a hint"]:::input --> B{"who is reading the file?"}:::logic
  B -->|type checker| C["TYPE_CHECKING is True<br/>import orders.Order runs"]:::step
  C --> D["Hint resolved<br/>checks pass"]:::output
  B -->|Python runtime| E["TYPE_CHECKING is False<br/>import skipped"]:::step
  E --> F["Hint is a string<br/>'Order' or lazy annotation"]:::data
  F --> G["No cycle at import time"]:::output
  A -.-> H["Plain import at top<br/>orders imports models back"]:::warn
  H --> I["ImportError<br/>partially initialized module"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Imports guarded by `TYPE_CHECKING` exist only for the checker, so they never run and cannot create a runtime cycle. The hint is written as a string or deferred annotation so Python does not need the name.


```python
from __future__ import annotations      # annotations become strings (pre-3.14 workaround)
from typing import TYPE_CHECKING

if TYPE_CHECKING:                       # never executed at runtime
    from myapp.models import User

def load(uid: int) -> User: ...         # no quotes needed, no runtime import
```

Caution: libraries that read annotations at runtime (Pydantic, FastAPI) must be able to resolve those names. A type imported only under `TYPE_CHECKING` cannot be resolved by `get_type_hints`, so FastAPI path-operation parameters and Pydantic fields need real imports.

### Protocol details and `runtime_checkable` limits

```python
from typing import Protocol, runtime_checkable

@runtime_checkable
class SupportsClose(Protocol):
    def close(self) -> None: ...

class Wrong:
    def close(self, force: bool) -> None: ...     # incompatible signature

print(isinstance(Wrong(), SupportsClose))   # True: only method NAMES are checked at runtime

class Handler(Protocol):                     # "callback protocol": types a callable precisely
    def __call__(self, event: str, *, retries: int = ...) -> bool: ...
```

Use the runtime check for dispatch, never as validation; the static checker is what compares signatures. Python 3.13 added type-parameter defaults (PEP 696), so you can write `class Box[T = int]:` and an unparameterized `Box` means `Box[int]`.

### Gradual typing in practice

Typing is **gradual**: unannotated code is treated as `Any`, and errors only appear where annotated code meets annotated code. Typical mypy results look like this:

```python
def parse(s: str) -> int:
    if s.isdigit():
        return int(s)
# error: Missing return statement  [return]

def take(n: int) -> None: ...
take("3")
# error: Argument 1 to "take" has incompatible type "str"; expected "int"  [arg-type]
```

Useful flags, set in `[tool.mypy]`: `disallow_untyped_defs`, `warn_return_any`, `warn_unused_ignores`, `no_implicit_optional`. Use `# type: ignore[arg-type]` rather than a blanket ignore, and `reveal_type(x)` to ask the checker what it believes.

### Idiomatic versus non-idiomatic

| Non-idiomatic | Idiomatic |
|---|---|
| `Optional[str]`, `Union[int, str]`, `List[int]` | `str \| None`, `int \| str`, `list[int]` |
| `def f(x: list) -> list:` | `def f(x: Sequence[int]) -> list[int]:` |
| `x: Any` to silence an error | `object`, a Protocol, or `cast` with a comment |
| `TypeVar("T")` plus `Generic[T]` on 3.12+ | `class Box[T]:` |
| `dict` for fixed-shape records | `TypedDict`, dataclass or Pydantic model |
| String constants `"asc"` / `"desc"` | `Literal["asc", "desc"]` or `StrEnum` |
| Casting after every call | Fix the declared return type once |

### Version notes

- **3.9**: builtin generics (`list[int]`), `Annotated`. **3.10**: `X | Y`, `ParamSpec`, `TypeAlias`, `TypeGuard`.
- **3.11**: `Self`, `LiteralString`, `Never`, `assert_never`, `Required`/`NotRequired`, `TypeVarTuple`.
- **3.12**: PEP 695 syntax (`def f[T]`, `class C[T]`, `type X = ...`) with inferred variance, `@override`.
- **3.13**: `TypeIs`, `ReadOnly`, `warnings.deprecated`, type parameter defaults.
- **3.14**: deferred annotation evaluation (PEP 649/749) and `annotationlib`.

### Senior interview angles

- "Are type hints checked at runtime?" No; explain who reads them (checker, FastAPI, Pydantic, dataclasses).
- "Why is `list[int]` not a subtype of `list[float]`?" Invariance; passing it would allow appending a float to a list of ints.
- "`Any` versus `object`?" `Any` disables checking both ways; `object` is the top type and allows only operations every object supports.
- "How do you type a decorator that preserves the signature?" `ParamSpec` and `Callable[P, R]`, as above.
- "How would you introduce typing to a legacy codebase?" Annotate public boundaries first, enable `disallow_untyped_defs` per package, track an error baseline, and keep CI green throughout.

## Key points
- Hints are ignored by CPython, but checkers and libraries like Pydantic and FastAPI read them.
- Use `list[int]`, `dict[str, int]` and `X | None`; prefer abstract parameter types.
- Python 3.12 generic syntax (`def f[T]`, `class C[T]`, `type X = ...`) replaces TypeVar boilerplate.
- TypedDict types dict-shaped JSON; dataclasses and Pydantic models suit richer objects.
- Protocol enables structural typing; `@override` and `@overload` improve safety and APIs.
- `Annotated[T, metadata]` carries extra information for runtime libraries without changing the type.
- Run mypy or pyright in CI and adopt strictness gradually.

## Quiz
Q: What does CPython do with a type hint like `x: int = "a"`?
- [x] Nothing; it is not enforced at runtime
- [ ] Raises a `TypeError`
- [ ] Converts the value to `int`

Why: Annotations are metadata for tools; enforcement requires a checker or a validation library.

Q: How do you write "an int or None" in modern Python?
- [ ] `Optional(int)`
- [x] `int | None`
- [ ] `int or None`

Why: The `|` operator for unions is supported in annotations since Python 3.10.

Q: What is `Annotated[int, Query(ge=1)]` used for?
- [ ] It makes the checker require values of at least 1
- [ ] It converts the value to a float
- [x] It keeps the type `int` while attaching metadata that runtime libraries can read

Why: Checkers treat it as `int`, while FastAPI or Pydantic read the metadata for validation.

Q: What is the benefit of a `Protocol`?
- [ ] It enforces inheritance at runtime
- [x] It lets any class with matching methods satisfy the type without subclassing
- [ ] It generates the class's `__init__`

Why: Protocols provide structural typing, also called static duck typing.

Q: Why does a type checker reject passing a `list[Dog]` where `list[Animal]` is expected?
- [ ] Because `Dog` does not inherit from `Animal`
- [x] Because `list` is invariant: the callee could append a non-`Dog` animal
- [ ] Because lists cannot be generic

Why: Mutable containers are invariant, whereas read-only types like `Sequence` are covariant and would be accepted.

Q: What does `ParamSpec` let a decorator do?
- [ ] Validate arguments at runtime
- [x] Give the wrapper the same parameter types and return type as the wrapped function
- [ ] Make the wrapped function asynchronous

Why: `Callable[P, R]` carries the original signature through the decorator so callers stay fully type-checked.
