<!-- part: Python core -->
# Object-Oriented Programming
> Python classes bundle data and behavior, support multiple inheritance through a predictable method resolution order, and offer dataclasses, ABCs and protocols to reduce boilerplate and define interfaces.

## Classes and instances

A class is an object that creates other objects. Calling it runs `__new__` (allocates) then `__init__` (initializes).

```python
class Account:
    bank = "PyBank"                     # class attribute, shared

    def __init__(self, owner, balance=0):
        self.owner = owner              # instance attributes
        self.balance = balance

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("amount must be positive")
        self.balance += amount
        return self.balance

acct = Account("Ada", 100)
acct.deposit(50)
print(acct.balance, Account.bank)
```

`self` is just the first parameter: `acct.deposit(50)` is sugar for `Account.deposit(acct, 50)`. Instance attributes live in `acct.__dict__`; attribute lookup checks the instance first, then the class and its bases.

Besides ordinary methods there are `@classmethod` (receives the class, good for alternative constructors) and `@staticmethod` (no implicit argument, just namespaced):

```python
class Temperature:
    def __init__(self, celsius):
        self.celsius = celsius

    @classmethod
    def from_fahrenheit(cls, f):
        return cls((f - 32) * 5 / 9)

    @staticmethod
    def is_valid(c):
        return c >= -273.15

print(Temperature.from_fahrenheit(212).celsius)   # 100.0
```

By convention a leading underscore (`_cache`) marks an internal name. Python has no true private attributes; a double underscore triggers name mangling, intended to avoid clashes in subclasses, not for security.

## Inheritance and the MRO

```python
class Animal:
    def __init__(self, name):
        self.name = name
    def speak(self):
        return "..."

class Dog(Animal):
    def speak(self):
        return f"{self.name} says woof"

class Puppy(Dog):
    def speak(self):
        return super().speak() + " (squeaky)"

print(Puppy("Rex").speak())
```

`super()` does not mean "the parent"; it means "the next class in the **method resolution order** (MRO)". With multiple inheritance, Python linearizes the hierarchy using the C3 algorithm so that each class appears once and subclasses come before their bases.

```mermaid
classDiagram
    class Animal {
        +name
        +speak()
    }
    class Dog {
        +speak()
    }
    class Puppy {
        +speak()
    }
    Animal <|-- Dog
    Dog <|-- Puppy
```

Inspect it with `Puppy.__mro__`. Favor **composition** ("has a") over deep inheritance ("is a"); keep hierarchies shallow, and use mixins only for small, focused behavior.

## Dunder methods and properties

Dunder methods integrate classes with the language (chapter 02): `__repr__`, `__eq__`, `__len__`, `__iter__`, `__enter__`/`__exit__` and so on.

A **property** exposes a computed or validated attribute using plain attribute syntax. Start with simple public attributes and switch to properties later without changing callers.

```python
class Circle:
    def __init__(self, radius):
        self.radius = radius          # goes through the setter

    @property
    def radius(self):
        return self._radius

    @radius.setter
    def radius(self, value):
        if value < 0:
            raise ValueError("radius must be >= 0")
        self._radius = value

    @property
    def area(self):                    # read-only computed value
        return 3.14159 * self._radius ** 2

c = Circle(2)
print(c.area)
# c.radius = -1  -> ValueError
```

Properties are built on the **descriptor protocol** (`__get__`, `__set__`), the same mechanism behind methods and `classmethod`. Use `__slots__ = ("x", "y")` to reduce memory and block accidental attributes on classes with many instances.

## Dataclasses

`@dataclass` generates `__init__`, `__repr__` and `__eq__` from annotated fields, removing boilerplate for classes that mainly hold data.

```python
from dataclasses import dataclass, field

@dataclass(frozen=True, slots=True, order=True)
class Point:
    x: float
    y: float = 0.0

@dataclass
class Order:
    id: int
    items: list[str] = field(default_factory=list)   # never use = []
    total: float = 0.0

    def __post_init__(self):
        if self.total < 0:
            raise ValueError("negative total")

p = Point(1, 2)
print(p, p == Point(1, 2), Point(1, 2) < Point(2, 0))
```

Key options: `frozen=True` (immutable and hashable), `slots=True` (memory-efficient), `order=True` (comparison methods), `kw_only=True` (keyword-only fields). Mutable defaults require `default_factory`; dataclasses raise an error if you try a bare list. Use `dataclasses.replace(p, x=5)` to create a modified copy. Pydantic models (used later with FastAPI) look similar but add validation and parsing.

## Abstract base classes and protocols

Both define interfaces, but in different styles.

An **ABC** uses **nominal** typing: subclasses must explicitly inherit, and instantiation fails until abstract methods are implemented.

```python
from abc import ABC, abstractmethod

class Storage(ABC):
    @abstractmethod
    def save(self, key: str, data: bytes) -> None: ...

class MemoryStorage(Storage):
    def __init__(self):
        self._d = {}
    def save(self, key, data):
        self._d[key] = data

# Storage()  -> TypeError: can't instantiate abstract class
store = MemoryStorage()
```

A **protocol** (`typing.Protocol`) uses **structural** typing, often called static duck typing: any class with the right methods fits, with no inheritance.

```python
from typing import Protocol

class Closeable(Protocol):
    def close(self) -> None: ...

def shutdown(resource: Closeable) -> None:
    resource.close()

class Connection:               # does not inherit from Closeable
    def close(self) -> None:
        print("closed")

shutdown(Connection())          # accepted by type checkers
```

```mermaid
flowchart TD
    A["Need a shared interface"] --> B{"Control the classes?"}
    B -->|"yes, want enforcement at instantiation"| C["ABC"]
    B -->|"no, or want flexible duck typing"| D["Protocol"]
    A --> E{"Just data fields?"}
    E -->|"yes"| F["dataclass"]
```

Protocols are checked by tools like mypy and pyright, not at runtime, unless decorated with `@runtime_checkable`. We return to them in chapter 08.

## Common mistakes

- Mutable class attributes (`items = []` in the class body) shared among all instances.
- Forgetting `super().__init__()` in subclasses that define their own `__init__`.
- Overriding `__eq__` without `__hash__`.
- Deep inheritance trees where composition is clearer.
- Writing getters and setters for everything; plain attributes are fine until validation is needed.

## Key points
- `__init__` initializes an instance; `self` is explicit and attribute lookup goes instance, class, bases.
- Use `@classmethod` for alternative constructors and `@staticmethod` for namespaced helpers.
- `super()` follows the MRO computed by C3 linearization, which matters in multiple inheritance.
- Prefer composition over inheritance and keep hierarchies shallow.
- Properties add validation or computed values without changing the attribute syntax.
- Dataclasses generate boilerplate; use `default_factory` for mutable defaults, `frozen` for immutability.
- ABCs enforce explicit inheritance; Protocols describe structural interfaces for type checkers.
- Dunder methods let your objects behave like built-in types.

## Quiz
Q: What does `super()` return in a method?
- [ ] Always the direct parent class
- [x] A proxy to the next class in the method resolution order
- [ ] The root `object` class

Why: `super()` follows the MRO, which matters when multiple inheritance is used.

Q: How should you give a dataclass field an empty list default?
- [ ] `items: list = []`
- [x] `items: list = field(default_factory=list)`
- [ ] `items: list = list`

Why: A bare mutable default would be shared, so dataclasses require a factory.

Q: What is the key difference between an ABC and a Protocol?
- [ ] Protocols only work with dataclasses
- [x] ABCs require explicit inheritance, while Protocols match by structure
- [ ] ABCs cannot define methods

Why: Protocols use structural (duck) typing, so no subclassing is needed.

Q: What is a `@property` best used for?
- [ ] Making attributes truly private
- [ ] Speeding up attribute access
- [x] Adding validation or computed values behind normal attribute syntax

Why: Properties let callers keep using `obj.attr` while logic runs behind the scenes.
