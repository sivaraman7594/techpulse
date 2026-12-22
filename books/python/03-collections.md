<!-- part: Python core -->
# Collections and Comprehensions
> Lists, tuples, dicts and sets cover most data-structure needs in Python, and choosing between them is largely a question of mutability, ordering and lookup cost.

## The four core collections

| Type | Ordered | Mutable | Duplicates | Typical use |
|---|---|---|---|---|
| `list` | yes | yes | yes | sequence of items |
| `tuple` | yes | no | yes | fixed record, dict key |
| `dict` | insertion order | yes | unique keys | mapping by key |
| `set` | no | yes | no | membership, uniqueness |

```mermaid
flowchart TD
    A["Need a collection"] --> B{"Key to value lookup?"}
    B -->|"yes"| C["dict"]
    B -->|"no"| D{"Only uniqueness or membership?"}
    D -->|"yes"| E["set"]
    D -->|"no"| F{"Will it change?"}
    F -->|"yes"| G["list"]
    F -->|"no"| H["tuple"]
```

## Lists

**How it flows — list.append and over-allocation**

```mermaid
flowchart LR
  A["lst.append(x)"]:::input --> B{"spare capacity left?"}:::logic
  B -->|yes| C["Write pointer into next slot<br/>O(1)"]:::step
  B -->|no| D["Allocate bigger array<br/>about 12.5 percent extra"]:::warn
  D --> E["Copy all pointers<br/>free old array"]:::step
  E --> C
  C --> F["len grows by 1<br/>capacity kept for later"]:::data
  F --> G["Amortized O(1) append"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Most appends just fill spare room. Only when the array is full does CPython pay for a reallocation and copy, and the extra room it adds makes that rare enough to average out to constant time.


A list is a **dynamic array**: a contiguous block of pointers that is over-allocated so appends are cheap on average.

```python
nums = [3, 1, 4]
nums.append(1)            # O(1) amortized
nums.insert(0, 9)         # O(n): shifts every element
nums.sort()               # in place, returns None
print(sorted(nums, reverse=True))   # new list
print(nums[1:3], nums[-1])
nums.extend([5, 6])
last = nums.pop()         # O(1); pop(0) is O(n)
```

Indexing is O(1), `x in list` is O(n), and removing from the front is O(n). If you need fast operations at both ends, use `collections.deque`. Sorting is O(n log n) using Timsort, which is stable: equal items keep their original relative order, so you can sort by several keys in successive passes.

```python
people = [("Ana", 31), ("Bo", 25), ("Cy", 31)]
people.sort(key=lambda p: (-p[1], p[0]))   # age desc, then name
print(people)
```

## Tuples

A tuple is an immutable sequence. Use it for heterogeneous records (a point, a row) and for returning multiple values. Immutability makes tuples of hashable items hashable, so they work as dictionary keys.

```python
point = (3, 4)
x, y = point                 # unpacking
first, *rest = [1, 2, 3, 4]  # starred unpacking: rest == [2, 3, 4]
single = (1,)                # the comma makes it a tuple
grid = {(0, 0): "start", (2, 3): "goal"}
```

Immutability is shallow: a tuple containing a list still lets you mutate that list.

## Dictionaries

A dict is a **hash table**. Lookups, inserts and deletes are O(1) on average. Since Python 3.7 it preserves insertion order officially.

```python
user = {"name": "Ada", "age": 36}
user["email"] = "ada@example.com"
print(user.get("phone", "n/a"))        # safe lookup with default
for key, value in user.items():
    print(key, value)

merged = user | {"age": 37}            # merge, right side wins (3.9+)
user.setdefault("tags", []).append("admin")

from collections import defaultdict, Counter
groups = defaultdict(list)
for word in ["apple", "avocado", "banana"]:
    groups[word[0]].append(word)
print(Counter("mississippi").most_common(2))
```

Accessing a missing key with `d[key]` raises `KeyError`; use `get`, `setdefault` or `defaultdict` when absence is normal. Keys must be hashable. Never modify a dict's size while iterating it; iterate over `list(d)` if you must.

```mermaid
flowchart LR
    K["key"] --> H["hash function"]
    H --> I["index into table"]
    I --> S{"slot matches key?"}
    S -->|"yes"| V["return value"]
    S -->|"collision"| P["probe next slot"]
    P --> S
```

## Sets

A set is a hash table without values. Membership tests are O(1) on average, which makes sets the right tool for deduplication and fast `in` checks.

```python
a = {1, 2, 3}
b = {3, 4}
print(a | b, a & b, a - b, a ^ b)   # union, intersection, difference, symmetric diff
print(2 in a)                        # fast
unique = set([1, 1, 2, 2, 3])
frozen = frozenset({1, 2})           # hashable, immutable
empty_set = set()                    # {} would create an empty dict!
```

Sets are unordered, so do not rely on iteration order. If you need ordered de-duplication, use `list(dict.fromkeys(items))`.

## Complexity cheat sheet

| Operation | list | dict / set | deque |
|---|---|---|---|
| index `x[i]` | O(1) | n/a | O(n) in the middle |
| append / add | O(1) amortized | O(1) average | O(1) |
| `x in c` | O(n) | O(1) average | O(n) |
| insert/pop at front | O(n) | n/a | O(1) |
| iteration | O(n) | O(n) | O(n) |

A frequent performance bug is testing membership against a list inside a loop, making it quadratic:

```python
allowed = ["a", "b", "c"]          # for large data, use a set
allowed_set = set(allowed)
data = ["a", "x", "c"]
clean = [d for d in data if d in allowed_set]   # O(1) per check
```

## Comprehensions

**How it flows — a comprehension versus a generator expression**

```mermaid
flowchart LR
  A["range(1_000_000)<br/>source iterable"]:::input --> B["for n in ...<br/>own scope"]:::step
  B --> C{"if n % 2 == 0?"}:::logic
  C -->|no| B
  C -->|yes| D["expression n * n"]:::step
  D --> E["[ ... ]<br/>list built fully in memory"]:::data
  D --> F["( ... )<br/>generator yields one at a time"]:::output
  E --> G["sum(list)<br/>needs the whole list"]:::step
  F --> H["sum(generator)<br/>constant memory"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Both forms loop, filter and transform the same way. Square brackets materialise every result at once, while parentheses produce values lazily as the consumer asks for them.


A comprehension builds a collection from an iterable in one expression. They are usually clearer and faster than the equivalent loop with `append`.

```python
squares = [n * n for n in range(10) if n % 2 == 0]
lookup = {name: len(name) for name in ["ann", "bob"]}
unique_lengths = {len(w) for w in ["a", "bb", "cc"]}
pairs = [(x, y) for x in range(3) for y in range(3) if x != y]
flat = [item for row in [[1, 2], [3]] for item in row]
```

Each comprehension has its own scope, so the loop variable does not leak. Keep them readable: if you need more than one condition plus nested loops, use a normal loop. A **generator expression** uses parentheses and produces values lazily, avoiding a full list in memory:

```python
total = sum(n * n for n in range(1_000_000))   # no intermediate list
```

```mermaid
flowchart LR
    A["Iterable"] --> B["Optional filter"]
    B --> C["Expression applied"]
    C --> D["New list, dict or set"]
```

## Common mistakes

- Using `[[0] * 3] * 3` to build a grid; all rows are the same list. Use `[[0] * 3 for _ in range(3)]`.
- Modifying a list while iterating over it.
- Expecting `list.sort()` or `append()` to return the list; they return `None`.
- Writing `{}` expecting an empty set.
- Using mutable objects, like lists, as dict keys.
- Using list membership tests on large data.

## Going deeper

### How a list really grows

A list stores a pointer array plus a spare capacity. When it fills, CPython reallocates with roughly 12.5 percent extra room, which makes `append` amortized `O(1)` but occasionally costly. You can see the over-allocation:

```python
import sys

lst, last = [], None
for i in range(33):
    lst.append(i)
    size = sys.getsizeof(lst)
    if size != last:
        print(len(lst), size)
        last = size
# 1 88 | 5 120 | 9 184 | 17 248 | 25 312 | 33 376   (64-bit CPython 3.12)
```

A list of a million ints therefore holds a million pointers *and* a million int objects (about 28 bytes each beyond the small-int cache). When memory or cache locality matters, use `array.array("i", ...)`, `bytes`/`bytearray`, `memoryview` (zero-copy slices) or NumPy.

### Dict internals

Since 3.6 a dict is a **compact** hash table: a small sparse `indices` array holds positions into a dense `entries` array of `(hash, key, value)` triples stored in insertion order. That gives ordering for free and uses 20-25 percent less memory than the old layout.

```mermaid
flowchart LR
    K["key"] --> H["hash(key) masked to table size"]
    H --> I["indices array: small ints"]
    I --> E["entries array: hash, key, value in insertion order"]
    E --> C{"hash and key equal?"}
    C -->|"yes"| V["Return value"]
    C -->|"no"| P["Probe next index"]
    P --> I
```

Lookups compare the stored hash first and only then call `__eq__`, so a bad `__hash__` (all instances returning the same number) degrades a dict to `O(n)` per lookup. Deleting leaves a dummy marker; the table is rebuilt on resize, which is why `del` in a loop followed by inserts can still trigger a resize. Instances of ordinary classes use **key-sharing dictionaries** for `__dict__`, storing the key layout once per class.

```python
d = {"a": 1, "b": 2, "c": 3}
print(d.popitem())            # ('c', 3)  LIFO since 3.7
print(list(reversed(d)))      # ['b', 'a']  reversible since 3.8
print(d.keys() & {"b", "z"})  # {'b'}  keys() and items() views behave like sets
d |= {"a": 10, "x": 0}        # in-place merge (3.9+)
print(d)                      # {'a': 10, 'b': 2, 'x': 0}

try:
    for k in d:
        d[k + "!"] = 0
except RuntimeError as e:
    print(e)                  # dictionary changed size during iteration

shared = dict.fromkeys(range(3), [])   # ONE list shared by all values
shared[0].append("x")
print(shared)                 # {0: ['x'], 1: ['x'], 2: ['x']}
```

### Reference table: built-ins and standard-library helpers

| Tool | Purpose | One-line sample |
|---|---|---|
| `enumerate(it, start=1)` | Index plus item | `for i, x in enumerate(items, 1):` |
| `zip(a, b, strict=True)` | Parallel iteration, errors on length mismatch (3.10+) | `dict(zip(keys, values, strict=True))` |
| `sorted(it, key=, reverse=)` | New sorted list | `sorted(rows, key=itemgetter("age"))` |
| `min/max(it, key=, default=)` | Extremes, safe on empty | `max(xs, default=0)` |
| `any` / `all` | Short-circuit tests | `all(x > 0 for x in xs)` |
| `bisect.bisect_left(a, x)` | Binary search position, `O(log n)` | `bisect_left([1, 3, 5], 3)` gives `1` |
| `bisect.insort(a, x)` | Insert keeping order, `O(n)` shift | `insort(a, 4)` |
| `heapq.heappush/heappop` | Priority queue, `O(log n)` | `heappush(h, (prio, item))` |
| `heapq.nsmallest(n, it)` | Top-n without full sort | `nsmallest(2, [5, 1, 4, 2])` gives `[1, 2]` |
| `collections.deque(maxlen=n)` | Ring buffer | `deque([1, 2, 3], maxlen=3)` |
| `collections.Counter` | Multiset arithmetic | `Counter("aab") + Counter("bcc")` |
| `collections.ChainMap` | Layered lookups, no copying | `ChainMap(cli, env, defaults)["port"]` |
| `collections.namedtuple` | Lightweight record | `P = namedtuple("P", "x y")` |
| `itertools.pairwise(it)` | Overlapping pairs (3.10+) | `list(pairwise("abc"))` gives `[('a', 'b'), ('b', 'c')]` |
| `itertools.batched(it, n)` | Chunks (3.12+) | `list(batched(range(5), 2))` |
| `copy.deepcopy(x)` | Recursive copy | `deepcopy(config)` |
| `array.array(code, it)` | Compact typed numbers | `array("d", [1.0, 2.0])` |

```python
from collections import Counter, deque, ChainMap
print(Counter("aab") + Counter("bcc"))        # Counter({'a': 2, 'b': 2, 'c': 2})
print(Counter("aab").total())                 # 3  (3.10+)
buf = deque([1, 2, 3], maxlen=3)
buf.append(4)
print(buf)                                    # deque([2, 3, 4], maxlen=3)
buf.rotate(1)
print(buf)                                    # deque([4, 2, 3], maxlen=3)
print(ChainMap({"a": 1}, {"a": 2, "b": 3})["a"])   # 1  first mapping wins
```

### Slicing, unpacking and edge cases

Slices never raise `IndexError` for out-of-range bounds, and slice assignment can resize a list:

```python
a = [1, 2, 3, 4, 5]
print(a[10:], a[-100:2])      # [] [1, 2]
a[1:3] = [9]                  # replace two items by one
print(a)                      # [1, 9, 4, 5]
a = [1, 2, 3, 4, 5]
a[::2] = [0, 0, 0]            # extended slices must match in length
print(a)                      # [0, 2, 0, 4, 0]
del a[::2]
print(a)                      # [2, 4]
first, *middle, last = range(5)
print(first, middle, last)    # 0 [1, 2, 3] 4
(a1, b1), c1 = (1, 2), 3      # nested unpacking
```

Puzzles worth memorising:

```python
t = ([1], 2)
try:
    t[0] += [3]
except TypeError as e:
    print(e)        # 'tuple' object does not support item assignment
print(t)            # ([1, 3], 2)  the list was mutated BEFORE the assignment failed

print(sorted(["b", "A", "c"], key=str.lower))   # ['A', 'b', 'c']
print(sorted([3, 1, 2], reverse=True) == [3, 2, 1])
try:
    sorted([1, None])
except TypeError as e:
    print(e)        # '<' not supported between instances of 'NoneType' and 'int'

x = [1, 2, 3, 4]
for item in x:
    if item % 2 == 0:
        x.remove(item)
print(x)            # [1, 3]  the iterator skipped an element; build a new list instead

print([n for n in range(3)], "n" in dir())   # [0, 1, 2] False  loop variable did not leak
```

`+=` on a tuple element works in two steps (read, `__iadd__` in place, then store back), which is why the list changes even though the store fails. Python 3.12 inlined comprehensions (PEP 709), making them noticeably faster, while still keeping the isolated-scope behaviour. The walrus operator lets you reuse a computed value: `[y for x in data if (y := f(x)) is not None]`.

### Complexity: beyond the cheat sheet

| Operation | Cost | Note |
|---|---|---|
| `list.sort()` on already sorted data | `O(n)` | Timsort detects runs |
| `list.remove(x)`, `list.index(x)` | `O(n)` | Linear scan with `==` |
| `a + b` for lists | `O(len(a) + len(b))` | New list; repeated `+` in a loop is quadratic |
| `list.extend(b)` | `O(len(b))` | Amortized |
| `dict.update(other)` | `O(len(other))` | |
| `set1 & set2` | `O(min(len1, len2))` | Iterates the smaller one |
| `deque[i]` in the middle | `O(n)` | Linked blocks, not an array |
| `heapq.heapify(xs)` | `O(n)` | Cheaper than n pushes |
| `bisect.insort` | `O(log n)` search, `O(n)` shift | Fine for small lists only |

### Idiomatic versus non-idiomatic

```python
# Non-idiomatic
result = []
for i in range(len(names)):
    result.append((i, names[i].upper()))
if key in d.keys():
    ...
for k in d.keys():
    ...
count = {}
for w in words:
    if w in count:
        count[w] += 1
    else:
        count[w] = 1

# Idiomatic
result = [(i, n.upper()) for i, n in enumerate(names)]
if key in d:
    ...
for k in d:
    ...
count = Counter(words)
```

### Version notes

- **3.9**: `dict | dict`, builtin generics (`list[int]`), `str.removeprefix`.
- **3.10**: `zip(strict=True)`, `itertools.pairwise`, `match` statement for structural pattern matching on lists, tuples and dicts.
- **3.12**: `itertools.batched`, inlined comprehensions.
- **3.13/3.14**: free-threaded builds make built-in containers thread-safe at the operation level through per-object locks, but compound check-then-act sequences still need your own lock; `batched(..., strict=True)` arrived in 3.13.

### Senior interview angles

- "Why is dict lookup `O(1)` on average and what is the worst case?" Hash collisions; adversarial keys give `O(n)`, which is why string hashing is randomized per process (`PYTHONHASHSEED`).
- "Why can't a list be a dict key, and what would break?" Mutation would change the hash after insertion and strand the entry.
- "How do you remove duplicates while preserving order?" `list(dict.fromkeys(items))`.
- "Design an LRU cache." `OrderedDict.move_to_end` or `functools.lru_cache`; know that a plain dict plus `deque` is `O(n)` on reorder.
- "Top-k of a stream of a billion items?" A bounded min-heap of size k, `O(n log k)` time and `O(k)` memory.

## Key points
- Lists are dynamic arrays: fast append and index, slow front insertion and membership.
- Tuples are immutable records, hashable when their items are, and support unpacking.
- Dicts and sets are hash tables with average O(1) lookups and require hashable keys.
- Dicts keep insertion order; sets do not.
- Use `get`, `setdefault`, `defaultdict` and `Counter` for tidy dictionary code.
- Convert a list to a set for repeated membership tests.
- Comprehensions are concise and fast; generator expressions are lazy.
- Avoid shared-reference bugs like `[[0] * 3] * 3`.

## Quiz
Q: What is the average cost of `x in my_set`?
- [ ] O(n)
- [x] O(1)
- [ ] O(log n)

Why: Sets are hash tables, so membership is a constant-time hash lookup on average.

Q: Which expression creates an empty set?
- [ ] `{}`
- [ ] `[]`
- [x] `set()`

Why: Empty braces create an empty dict, so `set()` is required.

Q: What is wrong with `grid = [[0] * 3] * 3`?
- [ ] It raises a `TypeError`
- [x] All three rows refer to the same inner list
- [ ] It creates a tuple

Why: Multiplication repeats the reference, so changing one row changes them all.

Q: Which structure gives O(1) insertion and removal at both ends?
- [ ] `list`
- [ ] `tuple`
- [x] `collections.deque`

Why: A deque is a double-ended queue, while list front operations shift all elements.

Q: What does `dict.fromkeys(range(3), [])` produce?
- [ ] Three independent empty lists
- [x] Three keys that all refer to the same single list object
- [ ] A `TypeError`, because lists are unhashable

Why: The default value is evaluated once and shared, so appending through one key changes every value.

Q: Which expression removes duplicates from `items` while keeping first-seen order?
- [ ] `list(set(items))`
- [x] `list(dict.fromkeys(items))`
- [ ] `sorted(items)`

Why: Dict keys are unique and ordered by insertion, whereas a set does not guarantee order.
