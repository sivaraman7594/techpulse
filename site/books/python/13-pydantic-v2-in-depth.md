<!-- part: FastAPI -->
# Pydantic v2 in Depth
> Pydantic v2 turns type hints into fast, strict, self-documenting validation and serialization, and FastAPI uses it for every boundary of your API.

## Why Pydantic sits at the center

Every piece of data crossing an API boundary is untrusted: JSON from clients, environment variables, database rows. Pydantic parses it into typed Python objects or raises a detailed `ValidationError`. Version 2 rewrote the core in Rust (`pydantic-core`), which is several times faster than v1 and exposes a cleaner API. FastAPI uses it three ways: validating requests, serializing responses, and generating JSON Schema for OpenAPI.

```mermaid
flowchart LR
    Raw["Raw JSON or dict"] --> Validate["model_validate"]
    Validate --> Obj["Typed model instance"]
    Obj --> Logic["Business logic"]
    Logic --> Dump["model_dump or model_dump_json"]
    Dump --> Out["JSON response"]
    Obj --> Schema["model_json_schema"]
    Schema --> Docs["OpenAPI"]
```

## Models and fields

```python
from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, HttpUrl


class Product(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid",            # reject unknown keys
        frozen=False,
        populate_by_name=True,
    )

    id: int
    sku: Annotated[str, Field(min_length=3, max_length=20, pattern=r"^[A-Z0-9-]+$")]
    name: str = Field(min_length=1, description="Display name")
    price: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    homepage: HttpUrl | None = None
    created_at: datetime = Field(default_factory=datetime.now)
    tags: list[str] = Field(default_factory=list)
```

Key behaviors:

- Pydantic runs in **lax mode** by default: the string `"42"` becomes `42` for an `int`. Set `strict=True` on a field, model, or per call to forbid coercion.
- Mutable defaults are safe in Pydantic (they are copied), but `default_factory` is clearer.
- `Field(alias="productId")` maps a different external name; combine with `populate_by_name=True` to accept both.
- `EmailStr` needs the `email-validator` package; `HttpUrl`, `UUID`, `datetime`, `Decimal`, `SecretStr`, and `IPvAnyAddress` work out of the box.
- Use `Decimal` for money, never `float`.

Core v2 method names you should know:

| v1 | v2 |
|---|---|
| `.dict()` | `.model_dump()` |
| `.json()` | `.model_dump_json()` |
| `parse_obj()` | `model_validate()` |
| `parse_raw()` | `model_validate_json()` |
| `schema()` | `model_json_schema()` |
| `class Config` | `model_config = ConfigDict(...)` |
| `orm_mode` | `from_attributes=True` |

## Validators

Validators run during parsing. There are four flavors for fields and one for the whole model.

```python
from typing import Self

from pydantic import (
    BaseModel,
    ValidationInfo,
    field_validator,
    model_validator,
)


class Signup(BaseModel):
    username: str
    password: str
    confirm: str
    age: int

    @field_validator("username")
    @classmethod
    def normalize_username(cls, v: str) -> str:
        v = v.strip().lower()
        if not v.isidentifier():
            raise ValueError("username must be a valid identifier")
        return v

    @field_validator("age", mode="before")
    @classmethod
    def age_from_text(cls, v):
        # runs BEFORE type coercion; accept "18 years"
        if isinstance(v, str) and v.endswith("years"):
            return int(v.split()[0])
        return v

    @field_validator("confirm")
    @classmethod
    def passwords_match(cls, v: str, info: ValidationInfo) -> str:
        if "password" in info.data and v != info.data["password"]:
            raise ValueError("passwords do not match")
        return v

    @model_validator(mode="after")
    def adult_only(self) -> Self:
        if self.age < 18:
            raise ValueError("must be 18 or older")
        return self
```

- `mode="after"` (default) receives the already-coerced value; `mode="before"` receives raw input; `mode="wrap"` lets you call the inner validator yourself; `mode="plain"` replaces the built-in validation.
- Raise `ValueError` or `AssertionError`; Pydantic wraps them into a `ValidationError` entry with the field location.
- Fields are validated in declaration order, so `info.data` only contains fields declared earlier. Put `confirm` after `password`.
- For reusable rules, build an annotated type: `Lowercase = Annotated[str, AfterValidator(str.lower)]`.

## Serializers

Serialization controls how a model leaves your app.

```python
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, computed_field, field_serializer


class Invoice(BaseModel):
    net: Decimal
    tax_rate: Decimal = Decimal("0.20")
    issued: datetime

    @computed_field
    @property
    def gross(self) -> Decimal:
        return (self.net * (1 + self.tax_rate)).quantize(Decimal("0.01"))

    @field_serializer("issued")
    def iso_utc(self, v: datetime) -> str:
        return v.isoformat(timespec="seconds")
```

`computed_field` includes a property in output and in the OpenAPI schema. `model_dump(mode="json")` returns JSON-safe primitives (strings for decimals and dates), while the default `mode="python"` keeps rich types. Useful options: `exclude_none`, `exclude_unset`, `by_alias`, `include`, `exclude`.

## Nested models and inheritance

```python
from pydantic import BaseModel


class Line(BaseModel):
    sku: str
    qty: int


class Order(BaseModel):
    id: int
    lines: list[Line]
    meta: dict[str, str] = {}


order = Order.model_validate({"id": 1, "lines": [{"sku": "A1", "qty": 2}]})
print(order.lines[0].qty)   # 2
```

Errors in nested data report a full location path such as `("lines", 0, "qty")`, which FastAPI forwards to clients. For polymorphic data use discriminated unions:

```python
from typing import Annotated, Literal

from pydantic import BaseModel, Field


class Card(BaseModel):
    kind: Literal["card"]
    number: str


class Bank(BaseModel):
    kind: Literal["bank"]
    iban: str


Payment = Annotated[Card | Bank, Field(discriminator="kind")]
```

The discriminator makes validation faster and error messages precise.

## response_model and the input/output split

The most important FastAPI pattern: use different models for what comes in and what goes out.

```python
from fastapi import FastAPI
from pydantic import BaseModel, ConfigDict, EmailStr

app = FastAPI()


class UserCreate(BaseModel):
    email: EmailStr
    password: str


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: EmailStr


class UserRow:  # stand-in for an ORM object
    def __init__(self, id: int, email: str, password_hash: str):
        self.id, self.email, self.password_hash = id, email, password_hash


@app.post("/users", response_model=UserPublic, status_code=201)
async def create_user(payload: UserCreate):
    row = UserRow(1, payload.email, "hashed")
    return row      # password_hash is filtered out
```

FastAPI validates the returned value against `response_model`, drops undeclared fields, and uses that model for the OpenAPI response schema. `from_attributes=True` lets Pydantic read attributes from ORM objects, replacing v1's `orm_mode`. Handy flags on the decorator: `response_model_exclude_unset=True` (omit defaults for PATCH-like responses), `response_model_exclude_none=True`, `response_model_by_alias`.

For partial updates, create a model where every field is optional and use `payload.model_dump(exclude_unset=True)` so only fields the client actually sent are applied.

## Settings with pydantic-settings

Configuration lives in environment variables (twelve-factor). `pydantic-settings` is a separate package (`pip install pydantic-settings`) that validates them:

```python
from functools import lru_cache

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="APP_",
        env_nested_delimiter="__",
        extra="ignore",
    )

    environment: str = "dev"
    database_url: str
    jwt_secret: SecretStr
    debug: bool = False
    allowed_origins: list[str] = Field(default_factory=list)


@lru_cache
def get_settings() -> Settings:
    return Settings()
```

With `APP_DATABASE_URL=...` set, the settings load, convert types, and fail fast at startup if a required value is missing. `SecretStr` hides values in logs and reprs (use `.get_secret_value()` to read). Complex types such as lists parse from JSON strings: `APP_ALLOWED_ORIGINS='["https://a.com"]'`. Inject it as a dependency (`Depends(get_settings)`) so tests can override it, which chapter 14 covers.

```mermaid
flowchart TD
    Env["Environment variables"] --> S["Settings class"]
    Dot[".env file"] --> S
    Secrets["Secrets directory"] --> S
    S --> Cached["get_settings with lru_cache"]
    Cached --> Dep["Depends(get_settings)"]
    Dep --> Routes["Endpoints and services"]
```

Source priority (highest first): init arguments, environment variables, `.env`, secrets files, defaults.

## Best practices

- Separate `Create`, `Update`, `Public`, and database models; share fields via small base classes.
- Prefer `Annotated` field constraints for reusable types.
- Use `extra="forbid"` on request models to catch typos in client payloads.
- Keep validators pure and cheap; never call the network or database inside them.
- Use `TypeAdapter(list[Product])` to validate non-model types without defining a class.
- Reuse model classes rather than creating them per request; schema building is the expensive part.

## Common mistakes

- Using v1 decorators (`@validator`, `@root_validator`) which are deprecated or removed.
- Forgetting `@classmethod` under `@field_validator`.
- Returning ORM objects without `from_attributes=True`.
- Using `float` for currency and getting rounding surprises.
- Assuming validators can see later fields in `info.data`.
- Instantiating `Settings()` on every request, which rereads the environment and `.env` file repeatedly.

## Key points
- Pydantic v2 uses a Rust core; method names changed: `model_dump`, `model_validate`, `model_json_schema`.
- Lax mode coerces compatible types; use strict mode where coercion is dangerous.
- `field_validator` and `model_validator` support before, after, wrap, and plain modes.
- `computed_field` and `field_serializer` shape the output and its schema.
- Discriminated unions give fast, precise validation of polymorphic payloads.
- Split input, output, and storage models; `response_model` filters leaked fields.
- `from_attributes=True` enables validating ORM objects.
- `pydantic-settings` loads typed configuration from environment variables and `.env`, cached with `lru_cache`.

## Quiz
Q: Which v2 method replaces the v1 `.dict()`?
- [ ] model_validate()
- [x] model_dump()
- [ ] model_schema()
Why: `model_dump()` serializes a model to a dict in v2.

Q: What does `response_model` do in a FastAPI route?
- [ ] Validates the incoming request body only
- [x] Validates and filters the returned data, and defines the response schema in OpenAPI
- [ ] Converts the function into a background task
Why: The returned value is parsed through the model so extra fields are dropped and docs match.

Q: In a `field_validator` with default mode, which fields can you see in `info.data`?
- [ ] All fields of the model
- [ ] Only fields declared after the current one
- [x] Only fields declared before the current one that validated successfully
Why: Fields are validated in declaration order, so later fields are not yet available.

Q: Why is `get_settings()` usually decorated with `lru_cache`?
- [x] To avoid re-reading and re-validating the environment on every call
- [ ] Because BaseSettings cannot be instantiated twice
- [ ] To make environment variables immutable
Why: Caching builds the Settings object once and reuses it as a cheap dependency.
