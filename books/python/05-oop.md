<!-- part: Python core -->
# Object-Oriented Programming
> Python classes bundle data and behavior, support multiple inheritance through a predictable method resolution order, and offer dataclasses, ABCs and protocols to reduce boilerplate and define interfaces.

## Classes and instances

**How it flows — creating an instance**

```mermaid
flowchart LR
  A["p = Point(1, 2)<br/>call the class"]:::input --> B["type.__call__<br/>metaclass entry point"]:::step
  B --> C["Point.__new__(cls)<br/>allocate empty object"]:::logic
  C --> D["Point.__init__(self, 1, 2)<br/>set self.x and self.y"]:::step
  D --> E["Instance __dict__<br/>x=1, y=2"]:::data
  E --> F["p<br/>name bound to the instance"]:::output
  C -->|returns other type| G["__init__ is skipped"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Calling a class runs `__new__` to build the object and `__init__` to fill it in. Normally you only write `__init__`; `__new__` matters for immutables and singletons.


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

**How it flows — reading and writing a property**

```mermaid
flowchart LR
  A["acct.balance = -5<br/>assignment"]:::input --> B["Class has property 'balance'?<br/>data descriptor wins"]:::logic
  B -->|yes| C["Setter runs<br/>validates the value"]:::step
  C --> D{"value valid?"}:::logic
  D -->|no| E["raise ValueError"]:::warn
  D -->|yes| F["self._balance = value<br/>private storage"]:::data
  G["acct.balance<br/>read"]:::input --> H["Getter runs<br/>returns self._balance"]:::step
  F --> H
  H --> I["Caller sees a plain attribute"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A property looks like an attribute to callers but routes every read and write through a method. That lets you add validation later without changing the public interface.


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

**How it flows — what @dataclass generates**

```mermaid
flowchart LR
  A["class User:<br/>name: str, age: int = 0"]:::input --> B["@dataclass<br/>runs once at class creation"]:::step
  B --> C["Read __annotations__<br/>fields in order"]:::logic
  C --> D["__init__(name, age=0)"]:::data
  C --> E["__repr__<br/>User(name='Ada', age=36)"]:::data
  C --> F["__eq__<br/>compares field tuples"]:::data
  C --> G["order=True adds __lt__ ...<br/>frozen=True adds __hash__"]:::data
  D --> H["Finished class<br/>no boilerplate written"]:::output
  E --> H
  F --> H
  G --> H
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
The decorator inspects the annotated fields once and attaches the generated methods to the class. Options such as `order` and `frozen` switch on extra methods.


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

## Going deeper

### Attribute lookup, step by step

`obj.name` runs `type(obj).__getattribute__`, which follows a precise order. Data descriptors (those defining `__set__`, such as properties) beat the instance dictionary, while plain functions and other non-data descriptors lose to it.

```mermaid
flowchart TD
    A["obj.name"] --> B{"Data descriptor on the type?"}
    B -->|"yes"| C["Call its __get__"]
    B -->|"no"| D{"name in obj.__dict__?"}
    D -->|"yes"| E["Return the instance value"]
    D -->|"no"| F{"Found on class or bases?"}
    F -->|"function or non-data descriptor"| G["Bind via __get__, for example a bound method"]
    F -->|"plain value"| H["Return the class attribute"]
    F -->|"no"| I["Try __getattr__, else AttributeError"]
```

`__getattr__` is only a **fallback** for missing names (good for proxies and lazy attributes); `__getattribute__` intercepts every access and is easy to get wrong with infinite recursion. Methods are just functions stored on the class; accessing one through an instance calls `function.__get__`, which returns a bound method with `self` pre-filled.

A user-written descriptor makes the mechanism visible, and is the reusable form of a property:

```python
class Positive:
    def __set_name__(self, owner, name):      # called once at class creation
        self.name = "_" + name
    def __get__(self, obj, objtype=None):
        if obj is None:
            return self                       # access through the class
        return getattr(obj, self.name)
    def __set__(self, obj, value):
        if value <= 0:
            raise ValueError(f"{self.name[1:]} must be positive")
        setattr(obj, self.name, value)

class Item:
    price = Positive()
    qty = Positive()
    def __init__(self, price, qty):
        self.price, self.qty = price, qty

it = Item(5, 2)
print(it.price, it.__dict__)    # 5 {'_price': 5, '_qty': 2}
try:
    it.qty = 0
except ValueError as e:
    print(e)                    # qty must be positive
```

### Puzzles: what does this print?

```python
class Counter:
    count = 0
c1, c2 = Counter(), Counter()
c1.count += 1                 # read class value 0, then WRITE an instance attribute
print(c1.count, c2.count, Counter.count)    # 1 0 0

class Bag:
    items = []                # shared mutable class attribute
b1, b2 = Bag(), Bag()
b1.items.append("x")
print(b2.items)               # ['x']

class Secret:
    def __init__(self):
        self.__token = 1      # mangled to _Secret__token
print(Secret().__dict__)      # {'_Secret__token': 1}

class A:
    def hi(self): print("A")
class B(A):
    def hi(self): print("B"); super().hi()
class C(A):
    def hi(self): print("C"); super().hi()
class D(B, C):
    def hi(self): print("D"); super().hi()

D().hi()                                  # D B C A  (A runs once, after both parents)
print([k.__name__ for k in D.__mro__])    # ['D', 'B', 'C', 'A', 'object']
```

Cooperative multiple inheritance only works if every class calls `super()` and accepts `**kwargs` it does not recognise; one class that skips `super()` silently cuts the chain.

### Customizing creation: `__new__`, `__init_subclass__`, `type`

`__new__` allocates and returns the object; `__init__` then configures it. Override `__new__` for immutable built-ins or to return cached instances:

```python
class Upper(str):
    def __new__(cls, value):
        return super().__new__(cls, value.upper())

print(Upper("abc"), isinstance(Upper("x"), str))    # ABC True
```

`__init_subclass__` runs when a subclass is defined, which replaces most metaclass use cases such as plugin registries:

```python
class Plugin:
    registry: dict[str, type] = {}
    def __init_subclass__(cls, /, key: str, **kwargs):
        super().__init_subclass__(**kwargs)
        Plugin.registry[key] = cls

class CsvPlugin(Plugin, key="csv"): ...
print(Plugin.registry)       # {'csv': <class '__main__.CsvPlugin'>}

Dyn = type("Dyn", (), {"x": 1})     # classes are made by calling their metaclass
print(Dyn().x)                      # 1
```

A **metaclass** is the class of a class (`type` by default). You will rarely need one; reach for `__init_subclass__`, class decorators or descriptors first, since multiple metaclasses conflict.

### `__slots__`: memory and its limits

A normal instance holds a `__dict__`. `__slots__` replaces it with fixed storage, typically saving 40-60 percent memory for millions of small objects and slightly speeding attribute access.

```python
import sys

class Plain:
    def __init__(self): self.x, self.y = 1, 2

class Slim:
    __slots__ = ("x", "y")
    def __init__(self): self.x, self.y = 1, 2

p, s = Plain(), Slim()
print(hasattr(p, "__dict__"), hasattr(s, "__dict__"))   # True False
try:
    s.z = 3
except AttributeError as e:
    print(type(e).__name__)      # AttributeError
```

Trade-offs: no dynamic attributes, no `weakref` unless you add `"__weakref__"`, and inheritance needs care because a subclass without `__slots__` gets a `__dict__` again.

### Dataclasses beyond the basics

```python
from dataclasses import dataclass, field, InitVar, KW_ONLY, asdict, replace, fields

@dataclass
class User:
    name: str
    _: KW_ONLY                              # everything after is keyword-only
    admin: bool = False
    password: InitVar[str | None] = None    # passed to __post_init__, not stored
    digest: str = field(init=False, repr=False, default="")

    def __post_init__(self, password):
        self.digest = f"h({password})" if password else ""

u = User("ada", admin=True, password="s3")
print(u)                  # User(name='ada', admin=True)
print(asdict(u))          # {'name': 'ada', 'admin': True, 'digest': 'h(s3)'}
print(replace(u, name="bo").name)       # bo
print([f.name for f in fields(u)])      # ['name', 'admin', 'digest']
try:
    hash(u)
except TypeError as e:
    print(e)              # unhashable type: 'User'
```

A dataclass with `eq=True` (the default) and `frozen=False` sets `__hash__` to `None`, because mutable objects should not be hashed by value. `frozen=True` makes it hashable. Dataclasses also provide `__match_args__`, so they work in `match` statements: `case Point(x, y):`. Remember that `slots=True` makes the decorator build a *new* class, so references to the original class captured earlier (for example in registries or `super(Class, self)` calls) point at the wrong object.

### Reference table: built-ins for classes and objects

| Built-in / module | Purpose | One-line sample |
|---|---|---|
| `isinstance(o, (A, B))` | Type check including subclasses | `isinstance(3, (int, float))` |
| `issubclass(C, Base)` | Class relationship | `issubclass(bool, int)` is `True` |
| `getattr(o, "n", default)` | Dynamic attribute access | `getattr(cfg, "debug", False)` |
| `setattr` / `delattr` / `hasattr` | Dynamic mutation and test | `setattr(o, "x", 1)` |
| `vars(o)` | The `__dict__` | `vars(u)` |
| `dir(o)` | Names available | `[n for n in dir(o) if not n.startswith("_")]` |
| `type(o)` / `type(n, b, ns)` | Class of an object, or create a class | `type(3)` |
| `super()` | Next in MRO | `super().__init__(**kw)` |
| `copy.copy` / `copy.deepcopy` | Shallow / deep copy | `copy.copy(order)` |
| `functools.total_ordering` | Derive comparisons from `__eq__` and one of `<`, `>` | `@total_ordering` |
| `enum.Enum`, `StrEnum` | Named constants | `class S(StrEnum): ON = auto()` gives `"on"` |
| `abc.ABC`, `abstractmethod` | Enforced interfaces | `class Repo(ABC):` |
| `object.__repr__` | Default repr with address | `<Item object at 0x...>` |
| `__call__` | Make instances callable | `class Adder: def __call__(self, x): ...` |

```python
from enum import StrEnum, auto

class Status(StrEnum):
    ACTIVE = auto()           # value is the lowercase name: "active"
    BANNED = auto()

print(Status("active") is Status.ACTIVE, Status.ACTIVE == "active")   # True True
print(list(Status))           # [<Status.ACTIVE: 'active'>, <Status.BANNED: 'banned'>]
```

### Idiomatic versus non-idiomatic

| Non-idiomatic | Idiomatic |
|---|---|
| `get_x()` / `set_x()` pairs | Public attribute, upgrade to `@property` later |
| `if type(a) == Dog:` | `isinstance(a, Dog)`, or better, rely on polymorphism |
| Class full of static methods | A module with functions |
| Inheriting to reuse one method | Composition: hold the object and delegate |
| Manual `__init__`, `__repr__`, `__eq__` | `@dataclass` |
| String constants `"active"` scattered around | `StrEnum` |
| `raise NotImplementedError` in every base method | `ABC` with `@abstractmethod`, or a `Protocol` |

### Version notes

- **3.7**: dataclasses; **3.10**: `match` statement, `kw_only` and `slots` options for dataclasses.
- **3.11**: `StrEnum`, `typing.Self`, `enum.verify`; **3.12**: `@override`, generic class syntax `class Box[T]:`.
- **3.13**: `copy.replace()` generalizes `dataclasses.replace` to many types, and `__static_attributes__` records attributes assigned via `self`.
- **3.14**: annotations on classes are lazy, which makes self-referential dataclass fields work without quotes.

### Senior interview angles

- "Explain MRO and what `super()` returns." Walk the diamond above; mention C3 and that `super()` depends on the instance's class, not the defining class.
- "Why does a mutable default on a dataclass raise?" The shared-default bug is caught at class creation; use `default_factory`.
- "ABC versus Protocol: when each?" ABC when you own the hierarchy and want runtime enforcement; Protocol for third-party types and structural contracts checked statically.
- "What is a descriptor and where do you meet one?" Functions (binding), `property`, `classmethod`, `staticmethod`, `__slots__` members, and ORM fields.
- "Why avoid deep inheritance?" Fragile base classes, tangled MRO, and tests that need the whole chain; favour small composed collaborators.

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

Q: Given `class Counter: count = 0` and `c = Counter()`, what does `c.count += 1` do?
- [ ] Increments the class attribute for all instances
- [x] Creates an instance attribute `count` set to 1 and leaves the class attribute at 0
- [ ] Raises `AttributeError`

Why: The augmented assignment reads through to the class value but stores the result on the instance.

Q: What does `__slots__` change about instances?
- [ ] It makes attributes immutable
- [x] It removes the per-instance `__dict__`, saving memory and blocking undeclared attributes
- [ ] It makes the class abstract

Why: Slots allocate fixed storage for the named attributes instead of a dictionary.
