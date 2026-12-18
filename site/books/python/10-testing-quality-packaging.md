<!-- part: Advanced Python -->
# Testing, Code Quality and Packaging
> Automated tests, a linter and formatter, and a pyproject.toml-based project make code reliable, consistent and shippable.

## Why test

Tests turn "I think it works" into evidence, and make refactoring safe. A healthy suite has many fast **unit tests** (one function or class, no network), fewer **integration tests** (several components, maybe a real database) and a handful of end-to-end checks. Pytest is the de facto standard runner and is what FastAPI's documentation uses.

## pytest basics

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
    participant P as "pytest"
    participant F as "Fixture"
    participant T as "Test function"
    P->>F: "run setup"
    F-->>P: "yield value"
    P->>T: "call test with value"
    T-->>P: "pass or fail"
    P->>F: "resume for teardown"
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
