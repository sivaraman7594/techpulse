<!-- part: Python core -->
# How Python Runs and Setting Up a Project
> Python compiles your source to bytecode, runs it on a virtual machine that manipulates reference-counted objects, and is best managed with isolated virtual environments.

## From source to execution

Python is often called an "interpreted" language, but that hides a two-step process. When you run `python app.py`, the CPython interpreter first **compiles** your source into **bytecode**, a compact list of instructions for a stack-based virtual machine. It then **executes** that bytecode in a loop inside the interpreter (the "eval loop"). Nothing is compiled to machine code ahead of time, although Python 3.13 and later include an experimental JIT that can optimize hot code paths.

Compiled bytecode for imported modules is cached in `__pycache__/*.pyc` files so the next import can skip the compile step. The script you run directly is compiled every time, but it is rarely the slow part.

```mermaid
flowchart LR
    A["Source .py"] --> B["Parser and compiler"]
    B --> C["Bytecode"]
    C --> D["Python virtual machine"]
    D --> E["Program output"]
    C -.-> F["__pycache__ .pyc cache"]
```

You can look at bytecode yourself with the `dis` module:

```python
import dis

def add(a, b):
    return a + b

dis.dis(add)
# Shows instructions such as LOAD_FAST a, LOAD_FAST b, BINARY_OP, RETURN_VALUE
```

The exact opcodes change between Python versions, which is why `.pyc` files are tagged with a version (for example `cpython-313`). Treat bytecode as an implementation detail: useful for learning and debugging, never something to depend on.

CPython is the reference implementation, written in C. Others exist (PyPy with a tracing JIT, MicroPython for microcontrollers), but "Python" in this book means CPython 3.12 or newer.

## Objects, names and references

In Python, **everything is an object**: integers, functions, classes, modules. Every object has three things: an **identity** (its address, from `id()`), a **type**, and a **value**.

A variable is not a box holding a value. It is a **name bound to an object**. Assignment never copies; it makes the name point at the object.

```python
a = [1, 2, 3]
b = a            # b is another name for the same list
b.append(4)
print(a)         # [1, 2, 3, 4]
print(a is b)    # True: same identity
print(a == [1, 2, 3, 4])  # True: equal value
```

```mermaid
flowchart LR
    a["name a"] --> L["list object 1, 2, 3, 4"]
    b["name b"] --> L
    c["name c"] --> M["another equal list"]
```

Two operators matter here. `==` asks whether values are equal (it calls `__eq__`). `is` asks whether two names refer to the *same object*. Use `is` almost only for `None`, `True` and `False`: `if x is None`.

### Mutable versus immutable

**How it flows — the mutable default argument trap**

```mermaid
flowchart LR
  A["def add_item(item, bucket=[])<br/>runs once at definition"]:::step --> B["Default list created<br/>stored on the function object"]:::data
  C["Call 1: add_item(1)<br/>no bucket passed"]:::input --> D{"bucket given?"}:::logic
  E["Call 2: add_item(2)<br/>no bucket passed"]:::input --> D
  D -->|no| B
  B --> F["append mutates the SAME list<br/>[1] then [1, 2]"]:::warn
  D -->|yes| G["Caller's own list is used<br/>no sharing"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The default list is built once when `def` executes, so every call that omits the argument mutates that same object. The safe form uses `None` and creates a fresh list inside the call.


Immutable objects (`int`, `float`, `str`, `tuple`, `frozenset`, `bytes`) cannot change after creation. Mutable ones (`list`, `dict`, `set`, most user classes) can. This distinction explains a classic trap:

```python
def add_item(item, bucket=[]):   # BUG: default list is created once
    bucket.append(item)
    return bucket

print(add_item(1))  # [1]
print(add_item(2))  # [1, 2]  surprise!

def add_item_safe(item, bucket=None):
    if bucket is None:
        bucket = []
    bucket.append(item)
    return bucket
```

Default values are evaluated once, when the function is defined, so a mutable default is shared by every call. Use `None` as a sentinel instead.

Copying is explicit: `list(a)`, `a.copy()` or `a[:]` make a **shallow** copy (new outer container, same inner objects). `copy.deepcopy(a)` copies recursively.

## Memory management and garbage collection

CPython manages memory automatically with two cooperating mechanisms.

1. **Reference counting.** Each object stores how many references point to it. When the count reaches zero, the object is freed immediately and `__del__` (if any) runs. This gives fairly predictable cleanup.
2. **A cyclic garbage collector.** Reference counting cannot free objects that reference each other (`a.other = b; b.other = a`) because their counts never reach zero. The `gc` module detects and collects such cycles periodically, using generations so young objects are scanned more often than old ones.

```python
import sys, gc

x = []
print(sys.getrefcount(x))   # at least 2: the name x plus the call argument

class Node:
    def __init__(self):
        self.peer = None

a, b = Node(), Node()
a.peer, b.peer = b, a   # reference cycle
del a, b
print(gc.collect())      # collector finds the unreachable cycle
```

```mermaid
stateDiagram-v2
    [*] --> Alive: object created, count 1
    Alive --> Alive: new reference, count + 1
    Alive --> Freed: count reaches 0
    Alive --> Unreachable: only cycle references remain
    Unreachable --> Freed: cyclic GC runs
    Freed --> [*]
```

Practical advice: do not rely on `__del__` for important cleanup. Use context managers (chapter 06) so resources such as files and sockets are released deterministically, regardless of the garbage collector or the interpreter you run on.

## Setting up: virtual environments

Python packages install into a *site-packages* directory. If every project shared the system Python, version conflicts would be inevitable. A **virtual environment** is a lightweight directory with its own interpreter link and its own `site-packages`, so each project has isolated dependencies.

The built-in approach:

```python
# Run these in a terminal, shown here as comments:
# python -m venv .venv
# Windows:  .venv\Scripts\activate
# macOS/Linux:  source .venv/bin/activate
# python -m pip install fastapi
# python -m pip freeze > requirements.txt
import sys
print(sys.prefix != sys.base_prefix)  # True inside a venv
```

Always prefer `python -m pip` over bare `pip`; it guarantees you install into the interpreter you are actually running. Never install project dependencies with `sudo pip` into the system Python.

### uv: the modern workflow

**How it flows — a uv project lifecycle**

```mermaid
flowchart LR
  A["uv init myapp<br/>creates pyproject.toml"]:::input --> B["uv add fastapi<br/>resolve versions"]:::step
  B --> C["uv.lock<br/>exact pinned versions"]:::data
  B --> D[".venv<br/>packages installed"]:::data
  C --> E["git commit<br/>pyproject.toml + uv.lock"]:::step
  E --> F["Teammate or CI<br/>uv sync"]:::input
  F --> D
  D --> G["uv run python main.py<br/>runs inside the venv"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Adding a dependency resolves it, writes the exact versions to the lockfile and syncs `.venv`. Anyone who clones the repo runs `uv sync` and gets the identical environment.


`uv` is a fast package and project manager written in Rust that replaces pip, venv, and much of pip-tools and pyenv in one tool. Typical commands:

- `uv init myapp` creates a project with a `pyproject.toml`.
- `uv add fastapi` adds a dependency, updates the lockfile, and syncs the `.venv`.
- `uv run python main.py` runs inside the project environment, creating it if needed.
- `uv python install 3.13` downloads a Python interpreter.
- `uv pip install -r requirements.txt` is a drop-in, faster pip interface.

The **lockfile** (`uv.lock`) records exact resolved versions, making installs reproducible across machines. Commit it for applications.

## Project layout

A clean layout keeps imports predictable:

```text
myapp/
  pyproject.toml
  uv.lock
  README.md
  .gitignore          # contains .venv/ and __pycache__/
  src/
    myapp/
      __init__.py
      main.py
  tests/
    test_main.py
```

The `src/` layout prevents accidentally importing the local folder instead of the installed package. Each folder with an `__init__.py` is a regular package; the file may be empty. Keep the entry point guarded:

```python
def main() -> None:
    print("hello")

if __name__ == "__main__":
    main()
```

`__name__` equals `"__main__"` only when the file is run directly, so the module can also be imported without side effects.

## Common mistakes

- Using `is` to compare numbers or strings. Small ints and some strings are cached, so it sometimes works, then fails.
- Committing `.venv` to version control. Commit `pyproject.toml` and the lockfile instead.
- Naming your file after a library (`random.py`, `json.py`); it shadows the real module.
- Mutable default arguments, as shown above.
- Forgetting to activate (or `uv run`) and installing into the wrong interpreter.

## Going deeper

### Peeking inside a code object

Compilation produces a **code object**: bytecode plus the constants and names it needs. The compiler also does some work for you, such as constant folding.

```python
code = compile("x = 1 + 2\nprint(x)", "<demo>", "exec")
print(code.co_consts)    # (3, None)  1 + 2 was folded to 3 at compile time
print(code.co_names)     # ('x', 'print')

def add(a, b, scale=2):
    total = a + b
    return total * scale

print(add.__code__.co_varnames)   # ('a', 'b', 'scale', 'total')
print(add.__code__.co_argcount)   # 3
print(add.__defaults__)           # (2,)
print(add.__code__.co_filename.endswith(".py"))
```

`exec(code)` runs a code object, which is all that `python app.py` and `import` ultimately do. Since Python 3.11 the interpreter is **adaptive**: hot bytecode is rewritten in place into specialized instructions (for example a generic `BINARY_OP` becomes an integer-add fast path once the same types keep appearing). That is why a loop gets faster after a few iterations, and why micro-benchmarks need warm-up.

### Reference table: runtime introspection tools

| Tool | What it does | One-line sample |
|---|---|---|
| `dis.dis(f)` | Disassemble bytecode | `dis.dis(add)` |
| `compile(src, name, mode)` | Source to code object | `compile("1+2", "<s>", "eval")` |
| `sys.getrefcount(o)` | Current reference count (+1 for the argument) | `sys.getrefcount(x)` |
| `sys.getsizeof(o)` | Shallow size in bytes | `sys.getsizeof([])` (56 on 3.12, 64-bit) |
| `sys.intern(s)` | Force string interning | `a is sys.intern(b)` |
| `sys.modules` | Cache of imported modules | `"json" in sys.modules` |
| `sys.path` | Import search path | `print(sys.path[0])` |
| `gc.collect()` | Run the cycle collector now | `gc.collect()` returns number found |
| `gc.get_threshold()` | Collector tuning | `(700, 10, 10)` on older releases; design differs between versions |
| `weakref.ref(o)` | Reference that does not keep `o` alive | `r = weakref.ref(obj); r()` |
| `tracemalloc` | Where memory is allocated | `tracemalloc.start()` |
| `id(o)` | Identity (an address in CPython) | `id(a) == id(b)` |
| `python -X importtime` | Per-import time to stderr | `python -X importtime -c "import json"` |
| `python -O` | Strip `assert` and `__debug__` code | `python -O app.py` |
| `python -I` | Isolated mode, ignores env vars and cwd | `python -I script.py` |
| `python -m compileall` | Pre-build `.pyc` files | `python -m compileall src` |

### The import system

`import foo` is not "run the file". It first checks `sys.modules`; only on a miss does it search `sys.path`, create a module object, **store it in `sys.modules`**, and then execute the module body once. Every later import returns the cached object.

```mermaid
flowchart TD
    A["import foo"] --> B{"foo in sys.modules?"}
    B -->|"yes"| C["Return cached module"]
    B -->|"no"| D["Search sys.path finders"]
    D --> E{"Found?"}
    E -->|"no"| F["ModuleNotFoundError"]
    E -->|"yes"| G["Create module, add to sys.modules"]
    G --> H["Execute module body once"]
    H --> C
```

Because the module is registered *before* its body finishes, circular imports see a half-built module:

```python
# a.py
import b
x = 1

# b.py
from a import x      # a is only partially initialized here

# python a.py  ->
# ImportError: cannot import name 'x' from partially initialized module 'a'
# (most likely due to a circular import)
```

Fixes, in order of preference: move shared code to a third module, import inside the function that needs it, or use `import a` and access `a.x` later. Remember that `python a.py` runs the file as `__main__`, so a second `import a` would load it again under another name, which is another classic duplicate-execution bug.

### Identity puzzles: what does this print?

```python
a = 256; b = 256
print(a is b)                  # True: small ints (-5 to 256) are cached

a = int("257"); b = int("257")
print(a is b)                  # False: two separate objects at runtime

s = "hel"
print(("hel" + "lo") is "hello")   # usually True: folded at compile time (SyntaxWarning)
print((s + "lo") is "hello")       # False: built at runtime
import sys
print(sys.intern(s + "lo") is sys.intern("hello"))   # True
```

Never rely on any of this: caching is an optimization that differs between versions and implementations, and Python 3.8+ warns when you write `is` with a literal. Another puzzle, about in-place operators:

```python
a = [1, 2]
b = a
a += [3]          # list.__iadd__ mutates in place
print(b)          # [1, 2, 3]
a = a + [4]       # builds a NEW list and rebinds a
print(b)          # [1, 2, 3]
print(a)          # [1, 2, 3, 4]

x = (1, 2)
y = x
x += (3,)         # tuples are immutable: += rebinds x to a new tuple
print(y)          # (1, 2)
```

### Memory, immortality and weak references

Every CPython object carries a header with a reference count and a type pointer, so even `1` costs about 28 bytes. Python 3.12 made `None`, `True`, small ints and interned strings **immortal** (their count never changes), which removed writes to shared memory and was a prerequisite for per-interpreter GILs and free threading. Consequently `sys.getrefcount(None)` returns a huge constant, not a real count.

A **weak reference** observes an object without keeping it alive. It is the right tool for caches and registries that must not cause leaks:

```python
import weakref

class Blob:
    pass

obj = Blob()
ref = weakref.ref(obj)
print(ref() is obj)    # True
del obj                # last strong reference gone, freed immediately
print(ref())           # None

cache = weakref.WeakValueDictionary()
```

`__del__` is also a trap in cycles: since Python 3.4 objects with finalizers in cycles are collectable, but order is unspecified, so keep finalizers trivial. Prefer `weakref.finalize(obj, callback)` or context managers.

### Idiomatic versus non-idiomatic

| Non-idiomatic | Idiomatic | Why |
|---|---|---|
| `if x == None:` | `if x is None:` | `None` is a singleton; `==` can be overridden |
| `if type(x) == list:` | `if isinstance(x, list):` | Respects subclasses |
| `pip install` (bare) | `python -m pip install` or `uv add` | Targets the right interpreter |
| `import os; os.system("rm x")` | `pathlib` / `subprocess.run([...], check=True)` | No shell injection, real errors |
| Editing `sys.path` in scripts | Install the project (`uv sync`, `pip install -e .`) | Imports behave like production |
| Relying on `__del__` | `with` / `weakref.finalize` | Deterministic cleanup |

### Version notes

- **3.11**: faster CPython through the specializing adaptive interpreter, and zero-cost `try` blocks when nothing is raised.
- **3.12**: immortal objects, per-interpreter GIL groundwork, and the new f-string grammar.
- **3.13**: experimental copy-and-patch JIT (opt-in at build time) and the experimental free-threaded build; the interactive REPL was rewritten with multi-line editing.
- **3.14**: free-threaded build officially supported, lazy annotations, and further interpreter speedups. Check release notes before depending on any JIT behaviour: it is still evolving.

### Senior interview angles

- "Is Python pass-by-value or by reference?" Neither: names are bound to objects (call by object reference). Explain with the `a += [3]` versus `a = a + [4]` puzzle.
- "Why is `import` fast the second time?" `sys.modules`, plus cached `.pyc` for the first import in a new process.
- "How would you find a memory leak?" `tracemalloc` snapshots compared over time, `gc.get_objects()` counts by type, `objgraph`, and checking for unintended strong references in globals, caches and closures.
- "What does the GIL protect?" Interpreter state such as reference counts, not your data; compound operations like `x += 1` are still not atomic.
- "Why prefer a lockfile for applications?" Reproducible resolution, including transitive dependencies; libraries instead publish compatible ranges.

## Key points
- CPython compiles source to bytecode, caches it in `__pycache__`, and runs it on a stack-based virtual machine.
- Variables are names bound to objects; assignment copies references, not data.
- Use `==` for value equality and `is` for identity, mainly with `None`.
- Mutable defaults are evaluated once at definition time; use `None` as a sentinel.
- Memory is freed by reference counting, with a cyclic garbage collector for reference cycles.
- Use a virtual environment per project and run `python -m pip` to target the right interpreter.
- `uv` unifies environments, dependency management, lockfiles and Python installs.
- A `src/` layout with `pyproject.toml` and a `__main__` guard keeps projects clean.

## Quiz
Q: What does CPython do first when you run a script?
- [ ] Translates it directly to machine code
- [x] Compiles it to bytecode that a virtual machine then executes
- [ ] Sends it to a remote compiler

Why: CPython compiles source to bytecode and executes that bytecode in its eval loop.

Q: After `b = a` where `a` is a list, what does `b.append(1)` do?
- [ ] Changes only `b`, because assignment copies the list
- [ ] Raises an error because lists are immutable
- [x] Changes the list that both `a` and `b` refer to

Why: Assignment binds another name to the same object, so no copy is made.

Q: Why can reference counting alone not free every unused object?
- [ ] Integers cannot be counted
- [x] Objects that reference each other keep non-zero counts even when unreachable
- [ ] Counts are only updated at program exit

Why: Reference cycles never reach zero, so the cyclic garbage collector is needed.

Q: What is the main benefit of a virtual environment?
- [ ] It makes Python code run faster
- [ ] It compiles dependencies ahead of time
- [x] It isolates each project's installed packages from others and from the system

Why: Each venv has its own site-packages, preventing version conflicts between projects.

Q: A module is imported from three different files in one process. How many times does its top-level code run?
- [ ] Three times, once per import statement
- [x] Once, because later imports return the cached entry in `sys.modules`
- [ ] Once per thread

Why: The import system stores the module in `sys.modules` and reuses it for every later import.

Q: After `a = [1, 2]; b = a; a += [3]`, what is `b`?
- [ ] `[1, 2]`
- [x] `[1, 2, 3]`
- [ ] A `TypeError` is raised

Why: `+=` on a list extends it in place, so every name bound to that list sees the change.
