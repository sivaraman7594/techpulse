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

**How it flows — validating input into a model**

```mermaid
flowchart LR
  A["Raw data<br/>dict or JSON string"]:::input --> B["Model.model_validate(data)<br/>or model_validate_json"]:::step
  B --> C["pydantic-core in Rust<br/>per-field type check and coercion"]:::logic
  C --> D["Field constraints<br/>min_length, ge, pattern"]:::logic
  D --> E{"errors?"}:::logic
  E -->|yes| F["ValidationError<br/>all errors collected"]:::warn
  E -->|no| G["Model instance<br/>typed attributes"]:::data
  G --> H["model_dump / model_dump_json<br/>back to dict or JSON"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Validation runs in compiled Rust code built from your annotations when the class is defined. Valid input becomes a typed instance, and invalid input yields one `ValidationError` describing every problem.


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

**How it flows — where validators run**

```mermaid
flowchart LR
  A["Input value<br/>'  Ada@Example.com '"]:::input --> B["mode='before' validator<br/>sees raw input, e.g. strip"]:::step
  B --> C["Built-in type validation<br/>str, constraints"]:::logic
  C --> D["mode='after' validator<br/>sees typed value, e.g. lowercase"]:::step
  D --> E["model_validator(mode='after')<br/>cross-field rules"]:::step
  E --> F{"raised ValueError?"}:::logic
  F -->|yes| G["Collected into ValidationError"]:::warn
  F -->|no| H["Final field value stored"]:::data
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Before-validators clean raw input, the core check enforces the type, and after-validators work with a value that is already the right type. Cross-field rules belong in a model validator that sees all fields.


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

**How it flows — filtering a response**

```mermaid
flowchart LR
  A["POST /users<br/>UserCreate: email, password"]:::input --> B["Handler saves a UserDB<br/>includes password_hash"]:::step
  B --> C["return user_db"]:::data
  C --> D["response_model=UserPublic<br/>id and email only"]:::logic
  D --> E["Validate and filter fields<br/>drop password_hash"]:::logic
  E --> F["JSON response<br/>safe public shape"]:::output
  C -.-> G["Without response_model<br/>hash would leak"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Separate models for input, storage and output mean secrets cannot leave by accident. `response_model` filters whatever the handler returns down to the public shape.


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

## Going deeper

### A full PATCH/POST flow with partial updates and error output

```python
# users_api.py
from datetime import datetime, timezone
from typing import Annotated, Self

from fastapi import FastAPI, HTTPException
from pydantic import (
    AfterValidator, BaseModel, ConfigDict, EmailStr, Field, SecretStr,
    field_validator, model_validator,
)

Lower = Annotated[str, AfterValidator(str.lower)]


class UserBase(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    email: Annotated[EmailStr, AfterValidator(str.lower)]
    display_name: str = Field(min_length=2, max_length=40)


class UserCreate(UserBase):
    password: SecretStr = Field(min_length=12)

    @field_validator("password")
    @classmethod
    def strong(cls, v: SecretStr) -> SecretStr:
        s = v.get_secret_value()
        if s.lower() == s or not any(c.isdigit() for c in s):
            raise ValueError("password needs mixed case and a digit")
        return v


class UserUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    display_name: str | None = Field(None, min_length=2, max_length=40)
    email: EmailStr | None = None

    @model_validator(mode="after")
    def not_empty(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("send at least one field")
        return self


class UserPublic(UserBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    created_at: datetime


app = FastAPI()
STORE: dict[int, dict] = {}


@app.post("/users", response_model=UserPublic, status_code=201)
async def create(payload: UserCreate):
    uid = len(STORE) + 1
    STORE[uid] = payload.model_dump(exclude={"password"}) | {
        "id": uid, "created_at": datetime.now(timezone.utc)}
    return STORE[uid]


@app.patch("/users/{uid}", response_model=UserPublic)
async def patch(uid: int, changes: UserUpdate):
    if uid not in STORE:
        raise HTTPException(404, "User not found")
    STORE[uid].update(changes.model_dump(exclude_unset=True))
    return STORE[uid]
```

```bash
curl -s -X POST localhost:8000/users -H "Content-Type: application/json" \
  -d '{"email":"ADA@Example.com","display_name":" Ada ","password":"short"}'
```

```json
{"detail":[{"type":"string_too_short","loc":["body","password"],"msg":"String should have at least 12 characters","input":"short","ctx":{"min_length":12}}]}
```

```bash
curl -s -X PATCH localhost:8000/users/1 -H "Content-Type: application/json" -d '{}'
# {"detail":[{"type":"value_error","loc":["body"],"msg":"Value error, send at least one field","input":{},"ctx":{"error":{}}}]}
```

`model_fields_set` is the key to correct PATCH semantics: it distinguishes "field omitted" from "field explicitly null", which `None` defaults alone cannot do.

### Reference: Pydantic APIs worth knowing

| API | One-line usage |
|---|---|
| `Model.model_validate(obj, strict=True)` | Validate a dict or object; per-call strictness |
| `Model.model_validate_json(raw)` | Parse and validate JSON bytes in one Rust pass (faster than `json.loads` first) |
| `model_dump(mode="json", by_alias=True, exclude_unset=True)` | Dict output with JSON-safe values |
| `model_copy(update={...}, deep=True)` | Cheap clone without re-validation |
| `model_construct(**data)` | Build without validation (trusted data only) |
| `model_fields_set` | Names the caller explicitly provided |
| `TypeAdapter(T)` | Validate/serialize any type: `TypeAdapter(list[Item]).validate_python(rows)` |
| `Field(alias=, validation_alias=, serialization_alias=)` | Different names for input and output |
| `AliasGenerator(to_camel)` in `ConfigDict(alias_generator=...)` | camelCase JSON, snake_case Python |
| `BeforeValidator`, `AfterValidator`, `WrapValidator`, `PlainValidator` | Reusable validators inside `Annotated` |
| `ValidationError.errors()` / `.json()` | Structured error list for logging |
| `PydanticCustomError("code", "message {x}", {"x": 1})` | Raise errors with your own type and context |
| `ConfigDict(strict=True, frozen=True, validate_assignment=True)` | Common model-wide switches |

Example of camelCase APIs with snake_case code:

```python
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class Camel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)
    first_name: str


Camel(firstName="Ada").model_dump(by_alias=True)   # {'firstName': 'Ada'}
```

FastAPI serializes responses by alias by default (`response_model_by_alias=True`), so a camelCase client gets camelCase output without extra code.

### How it works internally

When a class is created, the `ModelMetaclass` collects annotations, then `pydantic._internal._generate_schema` converts them into a **core schema**: a nested dict describing validators (`{'type': 'model-fields', 'fields': {...}}`). That schema is handed to `pydantic_core.SchemaValidator` and `SchemaSerializer`, compiled Rust structures. After import, `Model.model_validate` is just a call into Rust with no per-field Python overhead unless you attach Python validators. This is why defining models inside a request handler is catastrophic: it rebuilds the core schema every call. It is also why `model_validate_json` is fastest: Rust parses the JSON bytes directly into the validated object tree.

FastAPI wraps each parameter and the response in a `TypeAdapter`-like `ModelField`. For responses it calls `field.validate(...)` then `field.serialize(...)`; when the endpoint returns a model instance of the declared class, v2 serialization uses the compiled serializer directly, which is why returning models is cheaper than returning dicts that need re-validation. In lax mode unions try each member and use "smart mode": an exact type match wins over a coercible one, so `int | str` with `"1"` stays `str`.

### Production recipes

- **SQL Server rows to models**: `UserPublic.model_validate(row)` with `from_attributes=True` works on SQLAlchemy 2.0 ORM instances and `Row` objects (`row._mapping` for plain mappings). Convert at the service boundary so ORM objects never leak.
- **Azure Key Vault secrets in settings**: load non-secret config from environment, and fetch secrets in `lifespan` via `azure.identity.aio.DefaultAzureCredential` plus `SecretClient`; or use App Service Key Vault references so the value simply appears as an environment variable that `SecretStr` consumes.
- **Redis cache of models**: `await redis.set(key, user.model_dump_json(), ex=300)` and `UserPublic.model_validate_json(await redis.get(key))`; both avoid an intermediate dict.
- **Versioned payloads**: use discriminated unions on a `schema_version` literal to accept old and new event shapes on a queue (Azure Service Bus) in the same consumer.
- **Fail fast**: instantiate `Settings()` at startup (call `get_settings()` in `lifespan`) so a missing variable stops the deploy rather than the first request.

### Common errors and fixes

| Message | Cause | Fix |
|---|---|---|
| `pydantic.errors.PydanticUserError: ... validators should be used with @classmethod` | Forgot `@classmethod` | Add it below `@field_validator` |
| `Input should be a valid string [type=string_type]` | Sent a number where `str` expected (lax mode does not coerce int to str) | Send a string or use `coerce_numbers_to_str=True` |
| `Input should be a valid datetime ... [type=datetime_from_date_parsing]` | Format not ISO 8601 | Send `2026-03-01T10:00:00Z` or add a `before` validator |
| `PydanticSerializationError: Unable to serialize unknown type` | Custom object in `model_dump(mode="json")` | Add `field_serializer` or `arbitrary_types_allowed` plus a serializer |
| `PydanticUserError: A non-annotated attribute was detected` | Class attribute without annotation on a model | Annotate it, or use `ClassVar` |
| `ImportError: email-validator is not installed` | Used `EmailStr` | `pip install "pydantic[email]"` |
| `RecursionError` or `class not fully defined` | Forward references unresolved | Call `Model.model_rebuild()` after all classes exist |

### Senior interview angles

- **v1 to v2 migration**: describe `bump-pydantic`, the renamed APIs, stricter coercion (no int to str, no float to int with fraction), and `validate_assignment` differences.
- **Validation versus serialization schemas**: `model_json_schema(mode="serialization")` can differ from validation, notably with `computed_field` and defaults; FastAPI exposes this via `separate_input_output_schemas`.
- **When to skip validation**: `model_construct` for trusted internal data in hot loops, with the trade-off that invariants are not enforced.
- **Why not validate in the ORM layer?** Different responsibility: Pydantic guards the boundary; SQLAlchemy models describe storage, and mixing them couples your API contract to your table layout.

```mermaid
flowchart LR
    Cls["class Model"] --> Meta["ModelMetaclass"]
    Meta --> Core["Core schema dict"]
    Core --> SV["SchemaValidator (Rust)"]
    Core --> SS["SchemaSerializer (Rust)"]
    SV --> Inst["Model instance"]
    SS --> Json["dict or JSON bytes"]
```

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

Q: How do you tell "the client omitted a field" from "the client sent null" in a PATCH model?
- [ ] Compare the field to None
- [x] Use model_fields_set or model_dump(exclude_unset=True)
- [ ] Declare the field as required
Why: Pydantic records which fields were explicitly provided, which a None default cannot distinguish.

Q: Why is declaring a Pydantic model class inside a request handler a performance problem?
- [ ] Models cannot be pickled
- [ ] It disables response_model
- [x] The core schema and Rust validator are rebuilt on every call
Why: Schema generation at class creation is the expensive step, so models should be defined once at import time.
