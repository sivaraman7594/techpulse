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
    participant Code as with block
    participant CM as Context manager
    Code->>CM: __enter__()
    CM-->>Code: resource
    Code->>Code: run body
    alt "body raises"
        Code->>CM: __exit__(exc_type, exc, tb)
    else "body completes"
        Code->>CM: __exit__(None, None, None)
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

## Going deeper

### The exception hierarchy worth memorising

| Branch | Members you meet daily | Catch it when |
|---|---|---|
| `BaseException` | `KeyboardInterrupt`, `SystemExit`, `GeneratorExit` | Almost never; let them pass |
| `Exception` | Base of all "normal" errors | At a top-level boundary, with logging |
| `LookupError` | `KeyError`, `IndexError` | Missing key or index is expected |
| `OSError` | `FileNotFoundError`, `PermissionError`, `TimeoutError`, `ConnectionError` | Filesystem and network failures |
| `ValueError` | `UnicodeDecodeError`, `json.JSONDecodeError` | Right type, bad content |
| `TypeError` | Wrong operand types, bad call signature | Usually a bug: fix, do not catch |
| `ArithmeticError` | `ZeroDivisionError`, `OverflowError` | Numeric edge cases |
| `RuntimeError` | `RecursionError`, `NotImplementedError` | Rarely |

Catching `Exception` leaves Ctrl+C working because `KeyboardInterrupt` is outside it; a bare `except:` swallows it too.

### Cause, context and notes

**How it flows — exception chaining**

```mermaid
flowchart LR
  A["db.query()<br/>raises OSError"]:::warn --> B["except OSError as e<br/>handler catches it"]:::step
  B --> C{"how is the new error raised?"}:::logic
  C -->|raise ServiceError from e| D["__cause__ = e<br/>explicit chain"]:::data
  C -->|raise inside except| E["__context__ = e<br/>implicit chain"]:::data
  C -->|raise from None| F["Chain suppressed"]:::data
  D --> G["Traceback shows<br/>direct cause of"]:::output
  E --> H["Traceback shows<br/>during handling of"]:::output
  F --> I["Only the new error shown"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Translating a low-level error into a domain error keeps the original in the traceback. Use `from e` to say it is the cause, and `from None` only when the original is noise.


Every exception remembers why it happened. Raising inside an `except` block links the earlier error implicitly as `__context__`; `raise ... from e` sets the explicit `__cause__`; `from None` hides the context from the traceback.

```python
try:
    try:
        int("x")
    except ValueError as e:
        raise RuntimeError("config failed") from e
except RuntimeError as err:
    print(repr(err.__cause__))   # ValueError("invalid literal for int() with base 10: 'x'")

try:
    try:
        1 / 0
    except ZeroDivisionError as e:
        e.add_note("while computing ratio for batch 7")   # 3.11+
        raise
except ZeroDivisionError as e:
    print(e.__notes__)           # ['while computing ratio for batch 7']

try:
    1 / 0
except ZeroDivisionError as e:
    pass
print("e" in dir())              # False: the name e is deleted when the except block ends
```

`traceback.format_exception(exc)` returns the printable lines, and `e.with_traceback(tb)` lets you re-raise with a different traceback.

### Exception groups and `except*`

**How it flows — splitting an ExceptionGroup**

```mermaid
flowchart LR
  A["Several tasks fail<br/>ValueError, KeyError, TypeError"]:::warn --> B["ExceptionGroup<br/>bundles all failures"]:::data
  B --> C["except* ValueError<br/>takes matching subgroup"]:::logic
  B --> D["except* KeyError<br/>takes matching subgroup"]:::logic
  C --> E["Handler runs<br/>with the ValueErrors only"]:::step
  D --> F["Handler runs<br/>with the KeyErrors only"]:::step
  B --> G{"any exceptions left unmatched?"}:::logic
  G -->|yes| H["TypeError re-raised<br/>as a smaller group"]:::warn
  G -->|no| I["Execution continues"]:::output
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Unlike plain `except`, every `except*` clause runs on its own slice of the group. Anything no clause claims propagates upward, still wrapped in a group.


When many things fail at once (concurrent tasks, validation of a whole batch) Python 3.11 lets you raise them together and handle each kind separately:

```python
def run():
    raise ExceptionGroup("batch", [ValueError("a"), TypeError("b"), ValueError("c")])

try:
    run()
except* ValueError as eg:
    print("V", [str(x) for x in eg.exceptions])
except* TypeError as eg:
    print("T", [str(x) for x in eg.exceptions])
# V ['a', 'c']
# T ['b']
```

Each `except*` clause receives a sub-group with only the matching members, and every clause that matches runs. Anything unmatched is re-raised as a smaller group. You cannot mix `except` and `except*` in one `try`.

### Writing context managers correctly

`__exit__(exc_type, exc, tb)` decides what happens to an exception: returning a truthy value **suppresses** it; returning `None` lets it propagate.

```python
class Quiet:
    def __enter__(self):
        return self
    def __exit__(self, exc_type, exc, tb):
        print("exit:", exc_type.__name__ if exc_type else None)
        return True               # swallow whatever happened

with Quiet():
    raise ValueError("boom")
print("after")
# exit: ValueError
# after
```

Use suppression sparingly; `contextlib.suppress(FileNotFoundError)` states the intent explicitly. For a dynamic number of resources use `ExitStack`:

```python
from contextlib import ExitStack, suppress, nullcontext
from pathlib import Path

paths = [Path("a.txt"), Path("b.txt")]
with ExitStack() as stack:
    files = [stack.enter_context(p.open(encoding="utf-8")) for p in paths]
    # every file closes, in reverse order, even if one open() fails halfway

with suppress(FileNotFoundError):
    Path("stale.lock").unlink()          # or simply unlink(missing_ok=True)

def open_or_stdin(path):
    return open(path, encoding="utf-8") if path else nullcontext()
```

Since 3.10 you can group several managers with parentheses over multiple lines: `with (open(a) as fa, open(b) as fb):`.

### Files: modes, atomic writes, pathlib

**How it flows — an atomic file write**

```mermaid
flowchart LR
  A["Need to replace config.json"]:::input --> B["Write full content<br/>to config.json.tmp"]:::step
  B --> C["flush() and os.fsync()<br/>data reaches the disk"]:::step
  C --> D{"write succeeded?"}:::logic
  D -->|no| E["Delete temp file<br/>original untouched"]:::warn
  D -->|yes| F["os.replace(tmp, config.json)<br/>atomic rename"]:::step
  F --> G["Readers see old OR new file<br/>never a half-written one"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Writing straight into the target risks a corrupt file if the process dies midway. Write to a temp file in the same directory and swap it in with one atomic rename.


| Mode | Meaning | Notes |
|---|---|---|
| `"r"` / `"rb"` | Read text / bytes | Fails if the file is missing |
| `"w"` | Truncate, then write | Destroys content at open time |
| `"a"` | Append | Writes always go to the end |
| `"x"` | Create exclusively | `FileExistsError` if present: safe lock files |
| `"r+"` | Read and write | Does not truncate |
| `"b"` suffix | Binary | No encoding, no newline translation |

A crash in the middle of `write_text` leaves a half-written file. For configuration or state, write to a temporary file in the same directory and swap it in atomically:

```python
import os, tempfile
from pathlib import Path

def atomic_write(path: Path, text: str) -> None:
    fd, tmp = tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(text)
            f.flush()
            os.fsync(f.fileno())          # data is on disk before the rename
        os.replace(tmp, path)             # atomic on the same filesystem
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise
```

| `pathlib` call | Purpose | Sample |
|---|---|---|
| `p.iterdir()` | Children, lazily | `[c.name for c in p.iterdir()]` |
| `p.rglob("*.py")` | Recursive search | `sorted(p.rglob("test_*.py"))` |
| `p.with_suffix(".bak")` | Change extension | `Path("a.txt").with_suffix(".bak")` gives `a.bak` |
| `p.resolve()` | Absolute, symlinks resolved | `Path("..").resolve()` |
| `p.stat().st_size` | Size and times | `p.stat().st_mtime` |
| `p.unlink(missing_ok=True)` | Delete without racing | `lock.unlink(missing_ok=True)` |
| `p.walk()` (3.12+) | Like `os.walk` | `for d, dirs, files in p.walk():` |
| `shutil.copytree`, `rmtree` | Directory operations | `shutil.rmtree(tmp)` |
| `tempfile.TemporaryDirectory()` | Self-cleaning scratch space | `with TemporaryDirectory() as d:` |

Text mode translates line endings (`newline=None`); pass `newline=""` to `csv`, and always `encoding="utf-8"`. For huge binary files read in chunks, `while chunk := f.read(1 << 20):`.

### Logging as a system

Logger names form a dotted hierarchy, and records travel **up** to ancestors' handlers unless `propagate` is false:

```mermaid
flowchart TD
    A["myapp.db logger: debug call"] --> B{"Logger level allows it?"}
    B -->|"no"| X["Dropped"]
    B -->|"yes"| C["Handlers on myapp.db"]
    C --> D["Parent logger myapp handlers"]
    D --> E["Root logger handlers"]
    E --> F["Formatter then output"]
```

Configure once at startup with `dictConfig`, not scattered `basicConfig` calls:

```python
import logging, logging.config

logging.config.dictConfig({
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"plain": {"format": "%(levelname)s %(name)s: %(message)s"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "plain"}},
    "loggers": {"myapp": {"level": "DEBUG", "handlers": ["console"], "propagate": False}},
    "root": {"level": "WARNING", "handlers": ["console"]},
})

logging.getLogger("myapp.db").debug("query ok")    # DEBUG myapp.db: query ok
logging.getLogger("urllib3").info("hidden")         # nothing: root is at WARNING
logging.getLogger("urllib3").warning("slow")        # WARNING urllib3: slow
```

If you attach a handler to `myapp` but leave `propagate=True` and the root already has one, every line prints twice, the most common logging puzzle. A JSON formatter makes logs searchable:

```python
import json, logging

class JsonFormatter(logging.Formatter):
    def format(self, record):
        payload = {"level": record.levelname, "logger": record.name,
                   "msg": record.getMessage()}
        payload.update(getattr(record, "ctx", {}))        # fields passed via extra=
        if record.exc_info:
            payload["exc"] = self.formatException(record.exc_info)
        return json.dumps(payload)

handler = logging.StreamHandler()
handler.setFormatter(JsonFormatter())
log = logging.getLogger("svc")
log.addHandler(handler)
log.setLevel(logging.INFO)
log.info("order paid", extra={"ctx": {"order_id": 7}})
# {"level": "INFO", "logger": "svc", "msg": "order paid", "order_id": 7}
```

Other pieces: `logging.NullHandler()` for libraries, `RotatingFileHandler` / `TimedRotatingFileHandler` for files, `QueueHandler` plus `QueueListener` to keep slow handlers off hot threads, `logging.Filter` to inject request IDs, and `warnings.warn(..., DeprecationWarning, stacklevel=2)` for API changes. Level values are 10, 20, 30, 40 and 50.

### Idiomatic versus non-idiomatic

| Non-idiomatic | Idiomatic |
|---|---|
| `if os.path.exists(p): open(p)` (race window) | `try: open(p) except FileNotFoundError:` |
| `f = open(p); ...; f.close()` | `with open(p, encoding="utf-8") as f:` |
| `os.path.join(a, "b")` everywhere | `Path(a) / "b"` |
| `except Exception as e: print(e)` | `logger.exception("context")` then handle or re-raise |
| `return None` on failure silently | Raise a specific exception |
| f-string inside `logger.info(f"...")` | `logger.info("x %s", x)` |
| Catch-all in a loop that hides one bad item | Collect failures and raise an `ExceptionGroup` at the end |

### Version notes

- **3.10**: parenthesized `with` items; **3.11**: `add_note`, `ExceptionGroup`, `except*`, `contextlib.chdir`, `tomllib`.
- **3.12**: `Path.walk()` and `logging.getLevelNamesMapping()`.
- **3.13**: `Path.full_match`; **3.14**: `Path.copy()` and `Path.move()`, plus PEP 758 allows `except A, B:` without parentheses when there is no `as` clause, and `return`/`break` inside `finally` now emits a `SyntaxWarning`.
- UTF-8 as the default text encoding on every platform is scheduled for a later release; keep passing `encoding="utf-8"` regardless.

### Senior interview angles

- "What runs when `return` is inside `try` with a `finally`?" The return value is computed, `finally` runs, then the function returns, unless `finally` itself returns or raises.
- "EAFP or LBYL?" EAFP avoids time-of-check races (the file vanishes after `exists()`), though LBYL is fine for cheap, race-free checks.
- "How would you make writes crash-safe?" Temp file, flush, `fsync`, then `os.replace`; mention directory `fsync` for full durability.
- "Why does the traceback show 'During handling of the above exception, another exception occurred'?" Implicit `__context__`; use `from e` or `from None` deliberately.
- "How do you correlate logs across services?" A request-ID filter or `contextvars`, JSON output, and propagating the ID in headers (chapter 18).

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

Q: What happens if a context manager's `__exit__` returns `True` after the body raised `ValueError`?
- [ ] The exception propagates unchanged
- [x] The exception is suppressed and execution continues after the `with` block
- [ ] The exception is converted to `RuntimeError`

Why: A truthy return value from `__exit__` tells Python the exception has been handled.

Q: Why do some log lines appear twice after you add a handler to the `myapp` logger?
- [ ] Handlers always duplicate output
- [x] The record also propagates to the root logger's handler, because `propagate` is still true
- [ ] The level is set too low

Why: Records flow up the logger hierarchy, so a second handler higher up prints the same record again.
