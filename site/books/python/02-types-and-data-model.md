<!-- part: Python core -->
# Types, Variables, Strings and Numbers
> Python is dynamically but strongly typed, and its built-in types plug into the language through the data model of special "dunder" methods.

## Dynamic yet strong typing

Python checks types **at runtime** (dynamic) and refuses to silently mix incompatible ones (strong). A name can be rebound to an object of any type, but operations on the objects must make sense.

```python
x = 10
x = "ten"          # fine: names have no fixed type
print(type(x))     # <class 'str'>

try:
    "5" + 5
except TypeError as e:
    print(e)       # can only concatenate str (not "int") to str
```

Contrast this with JavaScript, which would coerce to `"55"`. In Python you convert explicitly: `"5" + str(5)` or `int("5") + 5`. Type *hints* (chapter 08) add optional static checking, but the runtime ignores them.

```mermaid
flowchart TD
    A["Python object"] --> B["Numbers"]
    A --> C["Text and bytes"]
    A --> D["Collections"]
    A --> E["Singletons"]
    B --> B1["int, float, complex, bool"]
    C --> C1["str, bytes"]
    D --> D1["list, tuple, dict, set"]
    E --> E1["None, NotImplemented"]
```

## Numbers

**`int`** has arbitrary precision; it grows as large as memory allows, so there is no integer overflow.

```python
print(2 ** 200)        # a very large exact integer
print(7 // 2, -7 // 2) # 3 -4  (floor division rounds toward minus infinity)
print(7 % 3, -7 % 3)   # 1 2   (result takes the sign of the divisor)
print(divmod(17, 5))   # (3, 2)
print(1_000_000)       # underscores improve readability
```

**`float`** is a 64-bit IEEE 754 double, so some decimals cannot be represented exactly:

```python
print(0.1 + 0.2)                  # 0.30000000000000004
import math
print(math.isclose(0.1 + 0.2, 0.3))  # True

from decimal import Decimal
print(Decimal("0.1") + Decimal("0.2"))  # 0.3 exactly
```

Use `Decimal` for money, `Fraction` for exact rationals, and `math.isclose` instead of `==` for floats. `/` always returns a float; `//` floors.

**`bool`** is a subclass of `int` (`True == 1`), which is why `sum([True, False, True])` is 2.

### Truthiness

Every object has a truth value. Falsy values are `None`, `False`, zero of any numeric type, and empty containers or strings. Everything else is truthy, including user objects unless they define `__bool__` or `__len__`.

```python
items = []
if not items:           # idiomatic emptiness check
    print("nothing here")
```

## Strings

`str` is an immutable sequence of Unicode code points. `bytes` is an immutable sequence of integers 0-255. Convert between them with an explicit encoding, nearly always UTF-8.

```python
s = "naïve café"
data = s.encode("utf-8")        # str -> bytes
print(len(s), len(data))        # 10 12: bytes differ from characters
print(data.decode("utf-8") == s)
```

Common operations:

```python
name = "  Ada Lovelace  "
print(name.strip().lower())          # 'ada lovelace'
print(name.split())                  # ['Ada', 'Lovelace']
print("-".join(["a", "b", "c"]))     # 'a-b-c'
print("python"[1:4], "python"[::-1]) # 'yth' 'nohtyp'
print("ab" in "cabbage")             # True
print("Ada".startswith("A"))
```

Because strings are immutable, `s += "x"` in a loop creates many temporary strings. Collect pieces in a list and call `"".join(parts)` instead.

### Formatting with f-strings

F-strings are the preferred way to format text. Since Python 3.12 their grammar is more flexible (you can reuse the same quote type and nest freely inside expressions).

```python
price, qty = 19.989, 3
print(f"{qty} x {price:.2f} = {price * qty:,.2f}")
print(f"{'left':<10}|{'right':>10}|")
print(f"{42:08b} {255:#x} {0.256:.1%}")
value = 7
print(f"{value = }")        # value = 7  (debug form)
```

Python 3.14 also introduces template strings (`t"..."`), which look like f-strings but produce a structured object so libraries can safely process the parts, for example to escape HTML or SQL. Reach for them only when a library asks for it.

## The data model basics

The **data model** is the contract that makes your objects work with language syntax. Syntax is translated into calls to special methods ("dunder" methods, named with double underscores).

| You write | Python calls |
|---|---|
| `a + b` | `type(a).__add__(a, b)` |
| `len(x)` | `x.__len__()` |
| `x[i]` | `x.__getitem__(i)` |
| `a == b` | `a.__eq__(b)` |
| `str(x)` / `repr(x)` | `x.__str__()` / `x.__repr__()` |
| `if x:` | `x.__bool__()` or `__len__()` |

```mermaid
sequenceDiagram
    participant Code as "Your code"
    participant Py as "Interpreter"
    participant Obj as "Vector object"
    Code->>Py: "v1 + v2"
    Py->>Obj: "v1.__add__(v2)"
    Obj-->>Py: "new Vector"
    Py-->>Code: "result"
```

A small example makes the idea concrete:

```python
class Vector:
    def __init__(self, x, y):
        self.x, self.y = x, y

    def __repr__(self):
        return f"Vector({self.x!r}, {self.y!r})"

    def __add__(self, other):
        if not isinstance(other, Vector):
            return NotImplemented
        return Vector(self.x + other.x, self.y + other.y)

    def __eq__(self, other):
        return isinstance(other, Vector) and (self.x, self.y) == (other.x, other.y)

    def __hash__(self):
        return hash((self.x, self.y))

print(Vector(1, 2) + Vector(3, 4))   # Vector(4, 6)
```

Returning `NotImplemented` (not raising) lets Python try the other operand's reflected method (`__radd__`) before giving up with `TypeError`.

### repr versus str

`repr()` is for developers and should be unambiguous, ideally valid Python. `str()` is for end users. If you define only one, define `__repr__`; `str()` falls back to it.

### Equality and hashing

Objects used as dictionary keys or set members must be **hashable**: equal objects must have equal hashes, and the hash must not change. If you define `__eq__` without `__hash__`, Python sets `__hash__` to `None` and the class becomes unhashable. That is why lists and dicts cannot be keys, while tuples of hashables can.

## Common mistakes

- Comparing floats with `==`; use `math.isclose` or `Decimal`.
- Using `is` for string or number comparison.
- Forgetting that `/` returns a float even for exact division (`4 / 2 == 2.0`).
- Concatenating bytes and str; decode or encode explicitly.
- Defining `__eq__` and forgetting `__hash__` when instances need to be keys.
- Using `+=` on strings inside long loops.

## Key points
- Python is dynamically typed but strongly typed: no implicit coercion between unrelated types.
- `int` is unbounded; `float` is an IEEE double, so use `Decimal` for exact decimal math.
- `bool` is a subclass of `int`, and empty or zero values are falsy.
- `str` holds Unicode text and is immutable; `bytes` holds raw data; convert with explicit encoding.
- Prefer f-strings, and use `"".join(...)` to build large strings.
- Operators and built-ins map to dunder methods, which is the data model.
- Return `NotImplemented` from binary operators for unsupported operands.
- Define `__repr__` for every class; keep `__eq__` and `__hash__` consistent.

## Quiz
Q: What happens when you evaluate `"5" + 5`?
- [ ] It returns `"55"`
- [ ] It returns `10`
- [x] It raises a `TypeError`

Why: Python is strongly typed and does not implicitly convert between str and int.

Q: Which is the best way to compare `0.1 + 0.2` with `0.3`?
- [ ] `0.1 + 0.2 == 0.3`
- [x] `math.isclose(0.1 + 0.2, 0.3)`
- [ ] `0.1 + 0.2 is 0.3`

Why: Floats carry binary rounding error, so a tolerance-based comparison is needed.

Q: What does `len(x)` call under the hood?
- [ ] `x.length()`
- [x] `type(x).__len__(x)`
- [ ] `x.__size__()`

Why: Built-in functions delegate to dunder methods defined by the data model.

Q: What happens if a class defines `__eq__` but not `__hash__`?
- [ ] Instances hash by their value automatically
- [x] Its instances become unhashable
- [ ] Python raises an error at class definition time

Why: Defining `__eq__` alone sets `__hash__` to `None`, so instances cannot be dict keys or set members.
