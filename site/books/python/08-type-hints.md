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

Checkers refine types through control flow, so `isinstance`, `is None` and truthiness checks all narrow a union:

```python
def length(value: str | list[int] | None) -> int:
    if value is None:
        return 0
    return len(value)      # here value is str | list[int]
```

## Checking your code: mypy and pyright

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
