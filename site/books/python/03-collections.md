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
