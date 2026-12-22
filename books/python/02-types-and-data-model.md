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
    participant Code as Your code
    participant Py as Interpreter
    participant Obj as Vector object
    Code->>Py: v1 + v2
    Py->>Obj: v1.__add__(v2)
    Obj-->>Py: new Vector
    Py-->>Code: result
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

**How it flows — putting an object in a dict or set**

```mermaid
flowchart LR
  A["d[key] = value<br/>or set.add(key)"]:::input --> B["hash(key)<br/>calls __hash__"]:::step
  B --> C{"hashable?"}:::logic
  C -->|no| D["TypeError<br/>unhashable type: 'list'"]:::warn
  C -->|yes| E["Pick slot from hash"]:::step
  E --> F{"slot used by an equal key?<br/>hash match, then __eq__"}:::logic
  F -->|yes| G["Replace the value<br/>one key only"]:::data
  F -->|no| H["Store new entry"]:::data
  G --> I["Lookup later finds it<br/>same hash and equal"]:::output
  H --> I
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The hash picks the slot and `__eq__` confirms the match, so equal objects must hash equally and the hash must never change. That is why `1`, `1.0` and `True` collapse into one key.


Objects used as dictionary keys or set members must be **hashable**: equal objects must have equal hashes, and the hash must not change. If you define `__eq__` without `__hash__`, Python sets `__hash__` to `None` and the class becomes unhashable. That is why lists and dicts cannot be keys, while tuples of hashables can.

## Common mistakes

- Comparing floats with `==`; use `math.isclose` or `Decimal`.
- Using `is` for string or number comparison.
- Forgetting that `/` returns a float even for exact division (`4 / 2 == 2.0`).
- Concatenating bytes and str; decode or encode explicitly.
- Defining `__eq__` and forgetting `__hash__` when instances need to be keys.
- Using `+=` on strings inside long loops.

## Going deeper

### Numbers: the details that bite

Python's `int` is stored as an array of 30-bit "digits", so arithmetic cost grows with size: adding two million-digit numbers is linear, multiplying them is roughly `O(n^1.58)` (Karatsuba). Since 3.11, converting a very long decimal string to an `int` (or back) is capped at 4,300 digits to prevent denial-of-service attacks on parsers.

```python
import math, sys
print((255).bit_length())                 # 8
print((255).to_bytes(2, "big"))           # b'\x00\xff'
print(int.from_bytes(b"\x01\x00", "little"))   # 1
print(divmod(-7, 2), int(-3.7), math.floor(-3.7), math.trunc(-3.7))
# (-4, 1) -3 -4 -3
print(round(0.5), round(1.5), round(2.5))      # 0 2 2  (ties go to even)
print(round(2.675, 2))                         # 2.67   (binary 2.675 is slightly below)
try:
    int("9" * 5000)
except ValueError as e:
    print(e)    # Exceeds the limit (4300 digits) for integer string conversion...
```

Floats have special values you must handle deliberately:

```python
nan = float("nan")
print(nan == nan)            # False: NaN is unequal to everything, itself included
print(nan in [nan])          # True: containers test identity before equality
print(math.isnan(nan))       # True
print(-0.0 == 0.0, str(-0.0))   # True -0.0
print(sum([0.1] * 10))       # 0.9999999999999999
print(math.fsum([0.1] * 10)) # 1.0  (exact partial sums)
print(sys.float_info.epsilon)   # 2.220446049250313e-16
```

`Decimal` and `Fraction` fix different problems. Always build a `Decimal` from a **string**, never from a float, or you inherit the float's error:

```python
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction

print(Decimal(0.1))   # 0.1000000000000000055511151231257827021181583404541015625
print(Decimal("2.675").quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))   # 2.68
print(Fraction(1, 3) + Fraction(1, 6))   # 1/2
```

`bool`, `int` and `float` hash alike when they compare equal, which produces a famous puzzle:

```python
print({1, True, 1.0})              # {1}
print(True + True)                 # 2
print(hash(1) == hash(1.0) == hash(True))   # True
d = {1: "a"}; d[True] = "b"; d[1.0] = "c"
print(d)                           # {1: 'c'}  one key, last value wins
```

### Strings and Unicode under the hood

**How it flows — text to bytes and back**

```mermaid
flowchart LR
  A["str<br/>Unicode code points"]:::data --> B["normalize NFC<br/>e + accent becomes one char"]:::logic
  B --> C["encode('utf-8')<br/>1 to 4 bytes per char"]:::step
  C --> D["bytes<br/>disk, socket, HTTP body"]:::data
  D --> E["decode('utf-8')"]:::step
  E --> F{"valid UTF-8?"}:::logic
  F -->|yes| G["str again<br/>same text"]:::output
  F -->|no| H["UnicodeDecodeError<br/>or errors='replace'"]:::warn
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Text lives as `str` inside the program and becomes `bytes` only at the edges, always with an explicit encoding. Decoding bytes that are not valid in that encoding fails loudly unless you choose an error handler.


Since PEP 393 a `str` is stored using 1, 2 or 4 bytes per character depending on the widest character it contains, so `"a" * 1000` is about 1 KB while `"\U0001F600" * 1000` is about 4 KB. Indexing is still `O(1)`. A "character" a user sees may be several code points:

```python
import unicodedata
a = "é"            # e-acute as one code point
b = "é"           # e plus combining acute accent
print(a == b, len(a), len(b))                              # False 1 2
print(unicodedata.normalize("NFC", b) == a)                # True
print("ß".upper(), "ß".casefold(), "ß".lower() == "ß")     # SS ss True
print("İ".lower() == "i")                                  # False (lower() adds a combining dot)
```

Normalize (NFC) text before comparing or storing identifiers, and use `casefold()` for case-insensitive matching rather than `lower()`.

| Method | Purpose | One-line sample |
|---|---|---|
| `s.split(sep, maxsplit)` | Split on a separator | `"a=b=c".split("=", 1)` gives `['a', 'b=c']` |
| `s.partition(sep)` | Split once into a 3-tuple | `"k=v".partition("=")` gives `('k', '=', 'v')` |
| `s.removeprefix(p)` | Drop a prefix (3.9+) | `"test_x".removeprefix("test_")` gives `'x'` |
| `s.strip(chars)` | Remove any of the chars from both ends | `"xxhixx".strip("x")` gives `'hi'` |
| `s.replace(a, b, count)` | Substitute | `"aaa".replace("a", "b", 2)` gives `'bba'` |
| `s.find(sub)` / `s.index(sub)` | Position, `-1` or `ValueError` | `"abc".find("z")` gives `-1` |
| `s.zfill(n)` | Left-pad with zeros | `"42".zfill(5)` gives `'00042'` |
| `s.isdigit()` / `isalpha()` | Character class tests | `"²".isdigit()` is `True`, `int("²")` fails |
| `s.encode(enc, errors)` | Text to bytes | `"é".encode("ascii", "replace")` gives `b'?'` |
| `str.maketrans` / `translate` | Fast character mapping | `"abc".translate(str.maketrans("ab", "xy"))` gives `'xyc'` |
| `textwrap.dedent` | Strip common indentation | `textwrap.dedent(block)` |
| `string.Template` | Safe user-supplied templates | `Template("$a").substitute(a=1)` |

### The format mini-language

The part after `:` in an f-string is the same language used by `format()` and `str.format`: `[[fill]align][sign][#][0][width][grouping][.precision][type]`.

```python
from datetime import datetime
print(f"{3.14159:10.3f}|")        #      3.142|
print(f"{'x':^7}|{'x':*<4}|")     #    x   |x***|
print(f"{1234567:_}  {1e6:,.0f}") # 1_234_567  1,000,000
print(f"{255:#010b}")             # 0b11111111
print(f"{12:+d} {-12:+d}")        # +12 -12
print(f"{'hi'!r:>6}")             #   'hi'
print(f"{datetime(2026, 12, 18):%Y-%m-%d}")   # 2026-12-18
width = 8
print(f"{'dyn':>{width}}")        #      dyn
```

Your own classes join in by defining `__format__(self, spec)`, which is how `datetime` supports `%Y`. In logging calls prefer `%s` arguments over f-strings so the formatting is lazy (chapter 06); in SQL or HTML never format user data into text at all.

### Operator dispatch and the reflected methods

```mermaid
flowchart TD
    A["a + b"] --> B{"type of b is a subclass of type of a and overrides __radd__?"}
    B -->|"yes"| C["Try b.__radd__ first"]
    B -->|"no"| D["Try a.__add__"]
    D --> E{"Returned NotImplemented?"}
    E -->|"no"| R["Use the result"]
    E -->|"yes"| F["Try b.__radd__"]
    C --> E
    F --> G{"Returned NotImplemented?"}
    G -->|"yes"| H["TypeError"]
    G -->|"no"| R
```

This is why `sum()` works on your own types once you support the integer `0` it starts with:

```python
class Money:
    def __init__(self, cents):
        self.cents = cents
    def __repr__(self):
        return f"Money({self.cents})"
    def __add__(self, other):
        if isinstance(other, Money):
            return Money(self.cents + other.cents)
        return NotImplemented
    def __radd__(self, other):
        return self if other == 0 else NotImplemented

print(sum([Money(150), Money(250)]))   # Money(400)
```

For ordering, define `__eq__` and one of `__lt__` then add `@functools.total_ordering`, or use a dataclass with `order=True` (chapter 05). Hash consistency puzzle:

```python
class A:
    def __eq__(self, other):
        return True

try:
    {A()}
except TypeError as e:
    print(e)           # unhashable type: 'A'

class B(A):
    __hash__ = object.__hash__    # explicitly restore identity hashing
print(len({B(), B()}))  # 2: equal by __eq__ but different hashes, a broken contract
```

### Idiomatic versus non-idiomatic

| Non-idiomatic | Idiomatic |
|---|---|
| `if len(items) == 0:` | `if not items:` |
| `"%s-%s" % (a, b)` or `"{}".format(a)` | `f"{a}-{b}"` |
| `str(x) + "," + str(y)` in a loop | `",".join(map(str, values))` |
| `if flag == True:` | `if flag:` |
| `isinstance(x, int)` to accept bool silently | Decide explicitly: `type(x) is int` or reject `bool` |
| `float` for currency | `Decimal` (or integer cents) |
| `open(p).read().decode()` | `Path(p).read_text(encoding="utf-8")` |

### Version notes

- **3.11**: int/str conversion limit, `typing.Self`, faster arithmetic through specialization.
- **3.12**: f-strings parsed by the real grammar (nested quotes, multi-line expressions, backslashes), `type` statement, `itertools.batched`.
- **3.13**: `locals()` has defined semantics inside functions (it returns an independent snapshot), which matters for code that mutated it.
- **3.14**: template strings (`t"..."`) and lazily evaluated annotations; check the release notes before relying on newer numeric helpers.

### Senior interview angles

- "Why does `0.1 + 0.2 != 0.3`, and how do you handle money?" Binary fractions cannot represent 0.1; store integer minor units or `Decimal` built from strings, and round with an explicit mode.
- "Explain `__eq__`/`__hash__` and what breaks if a key is mutated after insertion." The entry sits in the wrong bucket and becomes unfindable.
- "How can `a == b` and `a is b` differ, and when do you want `is`?" Singletons and sentinels such as `_MISSING = object()`.
- "Is `str` a sequence of characters?" Of code points; grapheme clusters need normalization or a library such as `regex`.
- "What are `NotImplemented` and `NotImplementedError`?" A return value for the operator protocol versus an exception for abstract methods; mixing them up is a frequent review comment.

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

Q: What does `print({1, True, 1.0})` display?
- [ ] `{1, True, 1.0}`
- [x] `{1}`
- [ ] `{1, 1.0}`

Why: The three values are equal and share a hash, so the set keeps only the first one inserted.

Q: What is the correct way to create a `Decimal` that holds exactly 0.1?
- [ ] `Decimal(0.1)`
- [x] `Decimal("0.1")`
- [ ] `Decimal(1) / 10.0`

Why: A float argument carries the binary rounding error into the Decimal, while a string is parsed exactly.
