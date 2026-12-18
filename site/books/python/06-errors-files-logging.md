<!-- part: Python core -->
# Errors, Context Managers, File I/O and Logging
> Python handles failure with exceptions, guarantees cleanup with context managers, and records what happened with the logging module.

## Exceptions

An exception is an object that interrupts normal flow and travels up the call stack until something handles it. If nothing does, the program prints a traceback and exits. All exceptions derive from `BaseException`; ordinary errors derive from `Exception`.

```python
def parse_age(text):
    try:
        age = int(text)
    except ValueError as exc:
        raise ValueError(f"invalid age: {text!r}") from exc
    else:
        return age                      # runs only if no exception
    finally:
        print("parse attempted")        # always runs

print(parse_age("42"))
```

The four clauses:

- `try`: the code that might fail.
- `except`: handle specific exception types (first match wins).
- `else`: runs only when `try` raised nothing; keeps the `try` block narrow.
- `finally`: always runs, even on `return` or an unhandled error. Used for cleanup.

```mermaid
flowchart TD
    A["try block runs"] --> B{"Exception raised?"}
    B -->|"no"| C["else block"]
    B -->|"yes"| D{"Matching except?"}
    D -->|"yes"| E["except block"]
    D -->|"no"| F["Propagates to caller"]
    C --> G["finally block"]
    E --> G
    F --> G
```

### Raising and designing exceptions

`raise ValueError("msg")` throws one. `raise ... from exc` chains the cause so tracebacks show both. A bare `raise` inside `except` re-raises the current one unchanged. Define your own hierarchy for your application's failures:

```python
class AppError(Exception):
    """Base class for this application."""

class NotFoundError(AppError):
    def __init__(self, resource, key):
        super().__init__(f"{resource} {key!r} not found")
        self.resource, self.key = resource, key

try:
    raise NotFoundError("user", 7)
except AppError as e:
    print(e)
```

FastAPI later maps exceptions like these to HTTP responses, so a clear hierarchy pays off. Python 3.11+ also supports **exception groups** and `except*` for handling several simultaneous errors, which asyncio task groups use (chapter 09).

### Best practices

- Catch the most specific exception you can handle. Never write bare `except:`, and be cautious with `except Exception:`; if you use it, log and re-raise or convert.
- Keep `try` blocks small.
- Follow EAFP ("easier to ask forgiveness than permission"): try the operation and handle failure, rather than checking conditions that can change before use.
- Do not use exceptions silently: `except Exception: pass` hides bugs.
- Use `assert` for internal invariants only; assertions vanish under `python -O`, so never use them to validate user input.

## Context managers

A context manager guarantees setup and teardown around a block. The `with` statement calls `__enter__` on entry and `__exit__` on exit, **even if an exception occurs**.

```python
with open("notes.txt", "w", encoding="utf-8") as f:
    f.write("hello\n")
# f is closed here, always
```

```mermaid
sequenceDiagram
    participant Code as "with block"
    participant CM as "Context manager"
    Code->>CM: "__enter__()"
    CM-->>Code: "resource"
    Code->>Code: "run body"
    alt "body raises"
        Code->>CM: "__exit__(exc_type, exc, tb)"
    else "body completes"
        Code->>CM: "__exit__(None, None, None)"
    end
```

You can write one as a class, or far more simply with `contextlib.contextmanager`:

```python
import time
from contextlib import contextmanager

@contextmanager
def timer(label):
    start = time.perf_counter()
    try:
        yield
    finally:
        print(f"{label}: {time.perf_counter() - start:.3f}s")

with timer("work"):
    sum(range(1_000_000))
```

Code before `yield` is setup, code after is teardown; wrapping `yield` in `try/finally` ensures cleanup on errors. Other useful tools: `contextlib.suppress(FileNotFoundError)`, `ExitStack` for a dynamic number of resources, and `async with` for asynchronous resources (chapter 09). Context managers fit locks, database transactions, temporary directories and network connections.

## File I/O

Prefer `pathlib.Path` over string paths; it works across operating systems and bundles common operations.

```python
from pathlib import Path

base = Path("data")
base.mkdir(exist_ok=True)
path = base / "report.txt"           # / joins paths

path.write_text("line 1\nline 2\n", encoding="utf-8")
print(path.read_text(encoding="utf-8"))

with path.open(encoding="utf-8") as f:
    for line in f:                   # lazy, one line at a time
        print(line.rstrip())

print(path.exists(), path.suffix, path.stem, path.parent)
for p in base.glob("*.txt"):
    print(p.name)
```

Always pass `encoding="utf-8"` for text files; the default depends on the platform, a classic source of cross-machine bugs (newer Python versions are moving toward UTF-8 by default, but being explicit is harmless). Iterating over the file object streams data instead of loading it all, which matters for big files. Modes: `"r"` read, `"w"` truncate and write, `"a"` append, `"x"` create only, plus `"b"` for binary.

Structured formats have standard modules:

```python
import json, csv
from pathlib import Path

Path("cfg.json").write_text(json.dumps({"debug": True}, indent=2), encoding="utf-8")
cfg = json.loads(Path("cfg.json").read_text(encoding="utf-8"))

with open("rows.csv", "w", newline="", encoding="utf-8") as f:
    csv.writer(f).writerows([["id", "name"], [1, "Ada"]])
```

For JSON, `json.load/dump` work on file objects while `loads/dumps` work on strings. Use `tomllib` (standard library, read-only) for TOML config such as `pyproject.toml`.

## Logging

`print` is fine for scripts; applications need **logging**: levels, timestamps, destinations and per-module control. The module is organized around loggers, handlers and formatters.

```python
import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

def process(item_id):
    logger.info("processing %s", item_id)
    try:
        1 / 0
    except ZeroDivisionError:
        logger.exception("failed on %s", item_id)   # includes traceback

process(5)
```

```mermaid
flowchart LR
    A["logger.info call"] --> B{"Level high enough?"}
    B -->|"no"| X["Dropped"]
    B -->|"yes"| C["Handlers"]
    C --> D["Formatter"]
    D --> E["Console, file or service"]
```

Levels from low to high: `DEBUG`, `INFO`, `WARNING`, `ERROR`, `CRITICAL`. Guidelines:

- Create a logger per module with `logging.getLogger(__name__)`; libraries should never configure handlers, only applications should, once at startup.
- Use lazy `%s` arguments (`logger.info("x %s", v)`) so formatting is skipped when the level is disabled.
- Use `logger.exception` inside `except` blocks to capture the traceback.
- Never log secrets or personal data.
- For production, emit structured (JSON) logs through a handler or formatter so log platforms can search them.

## Key points
- Use `try/except/else/finally`; catch specific exceptions and keep `try` blocks small.
- Chain errors with `raise ... from exc` and build an application exception hierarchy.
- `finally` and context managers guarantee cleanup, even when errors occur.
- `with` calls `__enter__` and `__exit__`; `@contextmanager` makes writing them easy.
- Use `pathlib` and explicit `encoding="utf-8"` for file work, and stream large files line by line.
- Use `json`, `csv` and `tomllib` instead of hand-parsing.
- Use `logging.getLogger(__name__)` with levels instead of `print`, and `logger.exception` for tracebacks.
- Never swallow exceptions silently with bare `except` or `pass`.

## Quiz
Q: When does the `else` block of a `try` statement run?
- [ ] Always, after `finally`
- [ ] Only when an exception was caught
- [x] Only when the `try` block raised no exception

Why: `else` holds code that should run on success but whose errors should not be caught by the `except` clauses.

Q: What does `with open(path) as f:` guarantee?
- [ ] The file is created if missing
- [x] The file is closed on exit, even if the body raises
- [ ] The file is read into memory

Why: `__exit__` is always called, and a file's `__exit__` closes it.

Q: Which call logs an error message together with the current traceback?
- [ ] `logger.debug`
- [x] `logger.exception`
- [ ] `logger.info`

Why: `logger.exception` logs at ERROR level and attaches exception information from the active handler.

Q: Why prefer `raise NewError(...) from exc`?
- [ ] It suppresses the original error
- [x] It preserves the original error as the explicit cause in the traceback
- [ ] It makes the code run faster

Why: Chaining keeps the root cause visible while still presenting a domain-appropriate error.
