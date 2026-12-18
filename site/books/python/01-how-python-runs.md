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
    [*] --> Alive: "object created, count 1"
    Alive --> Alive: "new reference, count + 1"
    Alive --> Freed: "count reaches 0"
    Alive --> Unreachable: "only cycle references remain"
    Unreachable --> Freed: "cyclic GC runs"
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
