<!-- part: Advanced Python -->
# Testing, Code Quality and Packaging
> Automated tests, a linter and formatter, and a pyproject.toml-based project make code reliable, consistent and shippable.

## Why test

Tests turn "I think it works" into evidence, and make refactoring safe. A healthy suite has many fast **unit tests** (one function or class, no network), fewer **integration tests** (several components, maybe a real database) and a handful of end-to-end checks. Pytest is the de facto standard runner and is what FastAPI's documentation uses.

## pytest basics

**How it flows — what pytest does with a test file**

```mermaid
flowchart LR
  A["pytest<br/>run in project root"]:::input --> B["Discovery<br/>test_*.py, test_ functions"]:::step
  B --> C["Collect tests<br/>apply marks and parametrize"]:::step
  C --> D["Build fixtures<br/>by parameter name"]:::data
  D --> E["Run test body<br/>plain assert statements"]:::logic
  E --> F{"assert true?"}:::logic
  F -->|yes| G["PASSED"]:::output
  F -->|no| H["FAILED<br/>rewritten assert shows values"]:::warn
  G --> I["Teardown fixtures"]:::step
  H --> I
  I --> J["Summary and exit code"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
pytest finds tests by naming convention, prepares the fixtures each one asks for, runs it, and always tears down afterwards. A failed plain `assert` is rewritten to show both sides of the comparison.


Pytest discovers files named `test_*.py` and functions named `test_*`. You use plain `assert`; pytest rewrites assertions to show helpful diffs on failure.

```python
# tests/test_pricing.py
import pytest

def apply_discount(price: float, percent: float) -> float:
    if not 0 <= percent <= 100:
        raise ValueError("percent must be between 0 and 100")
    return round(price * (1 - percent / 100), 2)

def test_basic_discount():
    assert apply_discount(100, 20) == 80

def test_invalid_percent_raises():
    with pytest.raises(ValueError, match="between 0 and 100"):
        apply_discount(100, 120)

@pytest.mark.parametrize(
    "price, percent, expected",
    [(100, 0, 100), (50, 50, 25), (19.99, 10, 17.99)],
)
def test_discount_table(price, percent, expected):
    assert apply_discount(price, percent) == pytest.approx(expected)
```

Run with `pytest -q`, select with `pytest -k discount`, stop at the first failure with `-x`, and show prints with `-s`. Use `pytest.approx` for floats. Parametrization runs one test body over many inputs, reported separately.

Follow the **Arrange, Act, Assert** shape: set up data, perform one action, check the outcome. Each test should be independent and deterministic: no reliance on test order, wall-clock time or randomness without control.

## Fixtures

A **fixture** provides setup (and optional teardown) that tests request by naming it as a parameter. This is dependency injection, similar in spirit to FastAPI's `Depends`.

```python
import pytest

class Repo:
    def __init__(self):
        self.items = {}
    def add(self, key, value):
        self.items[key] = value

@pytest.fixture
def repo():
    r = Repo()
    r.add("seed", 1)
    yield r                 # test runs here
    r.items.clear()         # teardown after the test

def test_add(repo):
    repo.add("a", 2)
    assert repo.items["a"] == 2
    assert "seed" in repo.items
```

```mermaid
sequenceDiagram
    participant P as pytest
    participant F as Fixture
    participant T as Test function
    P->>F: run setup
    F-->>P: yield value
    P->>T: call test with value
    T-->>P: pass or fail
    P->>F: resume for teardown
```

Fixtures have **scopes**: `function` (default), `class`, `module`, `session`; widen the scope for expensive resources. Put shared fixtures in `tests/conftest.py` and pytest finds them automatically. Built-ins worth knowing: `tmp_path` (a temporary directory), `monkeypatch` (temporarily change attributes or environment variables), `capsys` (capture output) and `caplog` (capture log records).

```python
def test_reads_config(tmp_path, monkeypatch):
    cfg = tmp_path / "cfg.txt"
    cfg.write_text("debug")
    monkeypatch.setenv("APP_CONFIG", str(cfg))
    import os
    assert os.environ["APP_CONFIG"].endswith("cfg.txt")
```

For `async` code, the `pytest-asyncio` or `anyio` plugins let you write `async def test_...` functions.

## Mocking

Use **test doubles** to replace slow or unpredictable collaborators (HTTP APIs, clocks, email). The standard library provides `unittest.mock`.

```python
from unittest.mock import Mock, patch

def get_username(client, user_id):
    data = client.get(f"/users/{user_id}")
    return data["name"].title()

def test_get_username_with_mock():
    client = Mock()
    client.get.return_value = {"name": "ada lovelace"}
    assert get_username(client, 7) == "Ada Lovelace"
    client.get.assert_called_once_with("/users/7")

# patch replaces a name where it is LOOKED UP
import time
def slow_hello():
    time.sleep(10)
    return "hello"

def test_patch_sleep():
    with patch("time.sleep") as fake_sleep:
        assert slow_hello() == "hello"
        fake_sleep.assert_called_once_with(10)
```

```mermaid
flowchart LR
    T["Test"] --> S["Code under test"]
    S --> M["Mock replaces real dependency"]
    M -.-> R["Real API or database, not called"]
    T --> A["Assert on result and calls"]
```

Guidelines:

- **Patch where the name is used**, not where it is defined (`patch("myapp.service.requests.get")`, not `patch("requests.get")` if the module imported it differently).
- Prefer `create_autospec` or `Mock(spec=...)` so the mock rejects attributes the real object lacks.
- Mock at boundaries (network, filesystem, time), not your own internals; over-mocking makes tests that pass while the code is broken.
- Prefer simple **fakes** (an in-memory repository) when they are easy to write; they survive refactoring better than call-assertion mocks.
- With FastAPI, override dependencies with `app.dependency_overrides` instead of patching.

## Coverage

Coverage tools report which lines your tests execute. With the `pytest-cov` plugin:

```text
pytest --cov=myapp --cov-report=term-missing --cov-fail-under=85
```

Coverage reveals untested code, but it cannot prove tests are meaningful: a test with no assertions still adds coverage. Treat a threshold as a floor, add `--cov-branch` to track if/else branches, and focus on risky logic rather than chasing 100 percent.

## Code quality with ruff

**Ruff** is a very fast Rust-based tool that replaces flake8, isort, pyupgrade and, via `ruff format`, Black. Configure it in `pyproject.toml`:

```toml
[tool.ruff]
line-length = 88
target-version = "py312"

[tool.ruff.lint]
select = ["E", "F", "I", "UP", "B", "SIM"]   # pycodestyle, pyflakes, imports, upgrades, bugbear, simplify
```

Commands: `ruff check --fix .` lints and auto-fixes, `ruff format .` formats. Combine it with a type checker (chapter 08) and run all three in CI and optionally in a **pre-commit** hook so problems never reach the repository.

```mermaid
flowchart LR
    A["Edit code"] --> B["ruff format"]
    B --> C["ruff check"]
    C --> D["mypy or pyright"]
    D --> E["pytest with coverage"]
    E --> F["Merge or release"]
```

## Packaging with pyproject.toml

`pyproject.toml` is the single standard configuration file for a Python project: metadata, dependencies, build system and tool settings.

```toml
[build-system]
requires = ["hatchling"]
build-backend = "hatchling.build"

[project]
name = "myapp"
version = "0.1.0"
description = "Example service"
requires-python = ">=3.12"
dependencies = [
    "fastapi>=0.115",
    "pydantic>=2",
]

[project.optional-dependencies]
dev = ["pytest>=8", "pytest-cov", "ruff", "mypy"]

[project.scripts]
myapp = "myapp.main:main"

[tool.pytest.ini_options]
testpaths = ["tests"]
```

- `[build-system]` names the backend (hatchling, setuptools, flit, uv_build) that turns your source into a **wheel** (`.whl`) and **sdist**.
- `[project]` holds metadata and runtime dependencies, using version specifiers such as `>=2,<3`.
- Optional dependencies or dependency groups (`[dependency-groups]`, supported by uv and pip) separate dev tools from runtime requirements.
- `[project.scripts]` creates a command-line entry point when installed.

Common commands: `uv sync` installs everything into `.venv`, `uv build` produces the wheel and sdist, `uv publish` uploads to PyPI, and `pip install -e .` installs your package in editable mode for development. Applications should commit a lockfile for reproducible builds; libraries should declare broad compatible ranges.

### Project structure

```text
myapp/
  pyproject.toml
  uv.lock
  src/myapp/
    __init__.py
    main.py
    services/
    models/
  tests/
    conftest.py
    test_services.py
```

Mirror the source layout inside `tests/`, keep configuration in the environment rather than in code, and separate business logic from framework glue so it can be unit-tested without starting a server.

## Common mistakes

- Tests that depend on each other or on shared global state.
- Asserting on implementation details, so every refactor breaks tests.
- Mocking so much that the real behavior is never exercised.
- Patching the wrong import path.
- Treating coverage percentage as the goal rather than a signal.
- Keeping dependencies only in a hand-edited `requirements.txt` with no lockfile or pinned versions.

## Going deeper

### What a failing pytest assertion looks like

Pytest rewrites `assert` statements at import time so failures show the intermediate values, with no `assertEqual` family needed:

```text
    def test_total():
>       assert total([1, 2, 3]) == 7
E       assert 6 == 7
E        +  where 6 = total([1, 2, 3])
```

Useful flags beyond `-x` and `-k`:

| Flag | Effect | Typical use |
|---|---|---|
| `--lf` / `--ff` | Run last failures only / failures first | Fast fix loop |
| `-m "not slow"` | Select by marker | Skip slow or integration tests locally |
| `--durations=10` | Print the slowest tests | Hunt slow tests |
| `-vv` | Full diffs of long structures | Debug dict or list mismatches |
| `--tb=short` / `--tb=no` | Shorter tracebacks | CI logs |
| `-n auto` (pytest-xdist) | Run in parallel on all cores | Big suites; tests must be independent |
| `--pdb` | Drop into the debugger on failure | Inspect state |
| `-p no:randomly` | Disable a plugin | Reproduce an order-dependent failure |
| `--strict-markers` | Unknown markers are errors | Catch typos |

Register markers and defaults once in `pyproject.toml`:

```toml
[tool.pytest.ini_options]
testpaths = ["tests"]
addopts = "-ra --strict-markers"
markers = [
    "slow: long-running tests",
    "integration: needs a real database",
]
```

### Parametrization, marks and fixtures in depth

```python
import pytest

def parse_qty(raw: str) -> int:
    return int(raw.strip())

@pytest.mark.parametrize(
    "raw, expected",
    [
        pytest.param("42", 42, id="plain"),
        pytest.param(" 7 ", 7, id="padded"),
        pytest.param("abc", None, id="invalid", marks=pytest.mark.xfail(raises=ValueError)),
    ],
)
def test_parse_qty(raw, expected):
    assert parse_qty(raw) == expected
# test_parse_qty[plain] PASSED, [padded] PASSED, [invalid] XFAIL
```

`skip`, `skipif(sys.platform == "win32", reason=...)` and `xfail` document known gaps without hiding them. A **parametrized fixture** runs every dependent test once per parameter, which is how you test the same behaviour against several backends:

```python
class MemoryRepo: ...
class SqliteRepo: ...

@pytest.fixture(params=[MemoryRepo, SqliteRepo], ids=["memory", "sqlite"])
def repo(request):
    return request.param()

def test_roundtrip(repo):          # runs as test_roundtrip[memory] and [sqlite]
    ...

@pytest.fixture
def make_user():                   # factory fixture: tests choose the arguments
    def _make(name="ada", admin=False):
        return {"name": name, "admin": admin}
    return _make

def test_admin(make_user):
    assert make_user(admin=True)["admin"]
```

`autouse=True` fixtures apply to every test in scope (for example freezing the environment); use them sparingly because they hide dependencies. Fixture lookup follows the directory tree, so a `conftest.py` in `tests/api/` overrides one in `tests/`. A narrower fixture may depend on a wider one (`function` on `session`), not the reverse.

```mermaid
flowchart TD
    S["session fixture: created once per run"] --> M["module fixture: once per file"]
    M --> C["class fixture: once per class"]
    C --> F["function fixture: once per test"]
    F --> T["Test body"]
    T --> D["Teardown runs in reverse order"]
```

### Test pitfalls: what does this do?

```python
def test_raises_block():
    with pytest.raises(ValueError):
        int("x")
        assert False, "never reached"     # the block ends at the first exception

def test_tuple_assert():
    assert (1 == 2, "message")            # always true: a non-empty tuple (pytest warns)

def test_approx():
    assert 0.1 + 0.2 == pytest.approx(0.3)        # passes: default relative tolerance 1e-6
    assert [0.1 + 0.2, 1] == pytest.approx([0.3, 1])
```

Other classic traps: a `session`-scoped fixture returning a mutable object that tests mutate (state leaks between tests); tests that pass alone but fail together because of shared module-level state; `match=` in `raises` is a **regex**, so escape `(` and `.`; and time-dependent code that fails only at midnight. Fix the last by injecting the clock:

```python
from datetime import datetime, timedelta, UTC

def is_expired(issued: datetime, ttl: timedelta, now: datetime | None = None) -> bool:
    now = now or datetime.now(UTC)
    return now - issued > ttl

def test_expired():
    t0 = datetime(2026, 1, 1, tzinfo=UTC)
    assert is_expired(t0, timedelta(hours=1), now=t0 + timedelta(hours=2))
```

### Mocking toolbox

| Tool | Purpose | One-line sample |
|---|---|---|
| `Mock()` / `MagicMock()` | Flexible fake; `MagicMock` supports dunder methods | `m = MagicMock(); len(m)` gives `0` |
| `return_value` / `side_effect` | Fixed result, sequence, or exception | `m.get.side_effect = [ConnectionError(), {"ok": 1}]` |
| `create_autospec(cls, instance=True)` | Mock that enforces the real signature | rejects wrong arguments |
| `patch("pkg.mod.name")` | Replace a name where it is looked up | context manager or decorator |
| `patch.object(obj, "attr")` | Replace one attribute | `patch.object(svc, "send")` |
| `patch.dict(os.environ, {...})` | Temporary dictionary edit | `patch.dict("os.environ", {"MODE": "test"})` |
| `mock_open(read_data=...)` | Fake `open()` | `patch("builtins.open", mock_open(read_data="a=1"))` |
| `AsyncMock` | Awaitable mock | `client.fetch = AsyncMock(return_value=3)` |
| `assert_called_once_with`, `call_args_list` | Verify interaction | `m.send.assert_called_once_with("x")` |

```python
import pytest
from unittest.mock import Mock, create_autospec

class Client:
    def get(self, path: str) -> dict: ...

def test_retry_then_success():
    m = Mock()
    m.get.side_effect = [ConnectionError("down"), {"ok": True}]
    with pytest.raises(ConnectionError):
        m.get()
    assert m.get() == {"ok": True}
    assert m.get.call_count == 2

def test_autospec_catches_misuse():
    fake = create_autospec(Client, instance=True)
    fake.get.return_value = {}
    fake.get("/users")
    with pytest.raises(TypeError):
        fake.get()                    # missing required argument 'path'
    with pytest.raises(AttributeError):
        fake.delete                   # the real class has no delete
```

Test-double vocabulary for interviews: a **dummy** fills a parameter, a **stub** returns canned answers, a **spy** records calls, a **mock** asserts on calls, and a **fake** is a working lightweight implementation such as an in-memory repository. Prefer fakes and stubs; assert on observable results first and calls second.

### Property-based testing

**How it flows — Hypothesis generating and shrinking**

```mermaid
flowchart LR
  A["@given(st.lists(st.integers()))<br/>describe the input space"]:::input --> B["Generate random example<br/>often nasty edge cases"]:::step
  B --> C["Run test<br/>assert sorted(xs) is ordered"]:::logic
  C --> D{"property holds?"}:::logic
  D -->|yes| E["Repeat about 100 times"]:::step
  E --> B
  D -->|no| F["Shrink<br/>find the smallest failing input"]:::warn
  F --> G["Report minimal example<br/>saved in example database"]:::output
  E --> H["All examples pass"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Instead of fixed examples you state a property that must always hold and let the library hunt for a counterexample. When it finds one it shrinks it to a minimal case you can debug.


`hypothesis` generates many inputs and shrinks failures to a minimal case. It is excellent for parsers, serializers and invariants:

```python
from hypothesis import given, strategies as st

@given(st.lists(st.integers()))
def test_sort_is_idempotent(xs):
    assert sorted(sorted(xs)) == sorted(xs)

@given(st.text())
def test_json_roundtrip(s):
    import json
    assert json.loads(json.dumps(s)) == s
```

### Quality gates in CI

**How it flows — a CI quality pipeline**

```mermaid
flowchart LR
  A["git push<br/>or pull request"]:::input --> B["ruff check and format --check<br/>style and lint"]:::step
  B --> C["mypy or pyright<br/>type check"]:::step
  C --> D["pytest --cov<br/>tests plus coverage"]:::logic
  D --> E{"all gates green?<br/>coverage above threshold"}:::logic
  E -->|yes| F["Build wheel<br/>uv build"]:::data
  F --> G["Merge allowed"]:::output
  B -->|fail| H["Pipeline stops<br/>fix and push again"]:::warn
  C -->|fail| H
  E -->|no| H
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Cheap checks run first so failures show up fast, and any failing gate blocks the merge. The same commands should work locally, so developers see problems before pushing.


```yaml
name: ci
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        python: ["3.12", "3.13", "3.14"]
    steps:
      - uses: actions/checkout@v4
      - uses: astral-sh/setup-uv@v5      # use the current major versions of both actions
      - run: uv python install ${{ matrix.python }}
      - run: uv sync --frozen            # fail if uv.lock is out of date
      - run: uv run ruff check .
      - run: uv run ruff format --check .
      - run: uv run mypy src
      - run: uv run pytest --cov --cov-branch --cov-fail-under=85
```

A local **pre-commit** configuration runs the quick checks before every commit:

```yaml
repos:
  - repo: https://github.com/astral-sh/ruff-pre-commit
    rev: vX.Y.Z            # pin to a current release
    hooks:
      - id: ruff
        args: [--fix]
      - id: ruff-format
```

### Packaging in more detail

```mermaid
flowchart LR
    A["src and pyproject.toml"] --> B["Build backend"]
    B --> C["sdist: source archive"]
    B --> D["wheel: ready to unpack"]
    C --> E["Index such as PyPI"]
    D --> E
    E --> F["pip or uv install"]
    F --> G["site-packages in a venv"]
```

A **wheel** is a zip with a standardized layout, installed without running arbitrary build code, which is why pip prefers it. An **sdist** contains source and is built on the user's machine when no suitable wheel exists. Versions follow PEP 440 (`1.2.0`, `1.2.0rc1`, `1.2.0.post1`, `1.2.0.dev3`) and are usually treated as semantic versions.

```toml
[project]
name = "myapp"
dynamic = ["version"]                 # single source of truth below
license = "MIT"                       # SPDX expression (PEP 639)
readme = "README.md"
classifiers = ["Programming Language :: Python :: 3.12"]

[dependency-groups]                   # PEP 735: dev-only, never published
dev = ["pytest>=8", "pytest-cov", "ruff", "mypy"]
docs = ["mkdocs"]

[tool.hatch.version]
path = "src/myapp/__init__.py"
```

```python
# src/myapp/__init__.py
__version__ = "0.1.0"

# Read the installed version from metadata, not from a file path:
from importlib.metadata import version
print(version("myapp"))        # 0.1.0
```

| Command | Purpose |
|---|---|
| `uv lock` / `uv sync --frozen` | Resolve dependencies / install exactly what the lock says |
| `uv sync --group docs` | Include an extra dependency group |
| `uv build` or `python -m build` | Produce `dist/*.whl` and `dist/*.tar.gz` |
| `uv run python -m myapp` | Run a package with a `__main__.py` |
| `pip install -e .` | Editable install: code changes apply immediately |
| `pip install "myapp[dev]"` | Install an optional-dependency extra |
| `python -m pip check` | Verify installed dependencies are consistent |

Libraries should declare **ranges** (`pydantic>=2,<3`) and test against the oldest and newest; applications pin through the lockfile. Add `py.typed` so users get your annotations, and consider a `__main__.py` so `python -m myapp` works next to the console script.

### Idiomatic versus non-idiomatic

| Non-idiomatic | Idiomatic |
|---|---|
| `unittest.TestCase` with `self.assertEqual` for new code | Plain functions with `assert` |
| Copy-pasted tests with different numbers | `@pytest.mark.parametrize` |
| `setUp`/`tearDown` boilerplate | Fixtures with `yield` |
| `try/except` plus `fail()` | `pytest.raises` |
| Patching internals of the code under test | Inject dependencies, or fake at the boundary |
| `requirements.txt` edited by hand | `pyproject.toml` plus a lockfile |
| `setup.py` for new projects | `pyproject.toml` with a build backend |
| `black`, `isort`, `flake8` as three tools | `ruff format` and `ruff check` |

### Version notes

- **3.11**: `tomllib`, so tools can read `pyproject.toml` with no dependency. **3.12**: `setuptools` is no longer installed in new venvs, so rely on declared build requirements; removed deprecated `unittest` aliases such as `assertEquals`.
- **3.12** also added `sys.monitoring`, a low-overhead event API that coverage tools can use to cut measurement cost.
- **3.14**: `unittest` output is colorized by default. PEP 735 dependency groups and the `uv_build` backend are mainstream tooling by now.

### Senior interview angles

- "How do you test code that calls the network or the clock?" Inject the collaborator, replace it with a fake or autospecced mock at the boundary, and keep a few real integration tests.
- "What is wrong with a mock-heavy suite?" It couples tests to implementation, so refactors break tests while real bugs slip through; prefer behaviour assertions.
- "How do you deal with flaky tests?" Reproduce with the seed and order (`-p randomly`, `--lf`), remove time and randomness, isolate shared state, quarantine with a marker and a ticket, never blindly rerun.
- "What does 90 percent coverage tell you?" Lines executed, not correctness; combine branch coverage with mutation testing (for example `mutmut`) on critical code.
- "Wheel versus sdist, and why a lockfile?" Wheels install without a build step; the lockfile gives reproducible environments including transitive dependencies.

## Key points
- Pytest finds `test_*` functions, uses plain `assert`, and offers `parametrize` and `raises`.
- Fixtures give reusable setup and teardown via `yield`; share them in `conftest.py`.
- Built-in fixtures `tmp_path`, `monkeypatch`, `capsys` and `caplog` cover most needs.
- Mock only at boundaries, patch where a name is used, and prefer fakes or autospecced mocks.
- Coverage shows untested code but not test quality; use `--cov-branch` and a sensible floor.
- Ruff handles linting, import sorting and formatting; run it with a type checker in CI.
- `pyproject.toml` centralizes metadata, dependencies, build backend and tool configuration.
- A `src/` layout, a lockfile and a mirrored `tests/` folder keep projects maintainable.

## Quiz
Q: How does a pytest fixture run teardown code?
- [ ] By defining an `__exit__` method
- [x] By using `yield` and placing cleanup code after it
- [ ] By calling `atexit`

Why: Code after the `yield` runs once the test finishes, whether it passed or failed.

Q: Where should `patch` target a function that `myapp.service` imported as `from time import sleep`?
- [ ] `time.sleep`
- [x] `myapp.service.sleep`
- [ ] `builtins.sleep`

Why: Patching must replace the name in the namespace where it is looked up at call time.

Q: What does 100 percent line coverage guarantee?
- [ ] The code has no bugs
- [ ] Every branch was tested
- [x] Every line was executed by some test, but not necessarily verified

Why: Coverage measures execution, not the quality of assertions.

Q: What is the role of the `[project]` table in `pyproject.toml`?
- [ ] It selects the build backend
- [x] It holds package metadata and runtime dependencies
- [ ] It configures only pytest

Why: `[project]` defines name, version, requires-python and dependencies; the backend is chosen in `[build-system]`.

Q: What happens to the second line inside `with pytest.raises(ValueError):` after `int("x")` raises?
- [ ] It runs, then the context manager checks the exception
- [x] It never runs, because the block exits at the first exception
- [ ] It runs only if `match=` is given

Why: An exception ends the `with` body immediately, so any statements after the raising line are skipped.

Q: What advantage does `create_autospec(Client, instance=True)` have over a plain `Mock()`?
- [ ] It runs faster
- [ ] It records no calls
- [x] It rejects calls and attributes that the real class does not have

Why: Autospec copies the real signatures, so mistaken arguments or misspelled methods fail in the test instead of passing silently.
