<!-- part: FastAPI -->
# Routing and Parameters
> FastAPI maps every part of an HTTP request to a typed Python parameter, validates it, and lets APIRouter organize routes as the application grows.

## Where parameters come from

Each endpoint parameter is bound to a source of the request. FastAPI decides the source from the name and the annotation:

| Source | How declared | Example |
|---|---|---|
| Path | name appears in `{braces}` | `/users/{user_id}` |
| Query | scalar not in path | `?limit=10` |
| Header | `Header()` | `User-Agent`, `X-Request-ID` |
| Cookie | `Cookie()` | `session_id` |
| Body | Pydantic model or `Body()` | JSON payload |
| Form / File | `Form()`, `File()` | HTML form, uploads |

```mermaid
flowchart TD
    Req["Incoming request"] --> Path["Path parameters"]
    Req --> Query["Query string"]
    Req --> Headers["Headers"]
    Req --> Cookies["Cookies"]
    Req --> Body["JSON or form body"]
    Path --> Solve["Dependency solver"]
    Query --> Solve
    Headers --> Solve
    Cookies --> Solve
    Body --> Solve
    Solve --> Fn["Endpoint arguments"]
```

## Path parameters

**How it flows — matching and converting a path parameter**

```mermaid
flowchart LR
  A["GET /users/42"]:::input --> B["Router tries routes in order<br/>/users/{user_id}"]:::logic
  B --> C["Capture '42' as a string"]:::step
  C --> D{"valid int?"}:::logic
  D -->|yes| E["user_id = 42<br/>handler runs"]:::output
  D -->|no, e.g. /users/abc| F["422 Unprocessable Entity<br/>detail names the field"]:::warn
  B -->|no route matches| G["404 Not Found"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Routes are tried in declaration order, which is why a fixed path like `/users/me` must come before `/users/{user_id}`. The captured text is then converted by the declared type.


```python
from enum import Enum
from typing import Annotated

from fastapi import FastAPI, Path

app = FastAPI()


class Kind(str, Enum):
    book = "book"
    video = "video"


@app.get("/users/{user_id}")
async def get_user(user_id: Annotated[int, Path(ge=1, description="Database id")]):
    return {"user_id": user_id}


@app.get("/media/{kind}")
async def by_kind(kind: Kind):
    return {"kind": kind.value}


@app.get("/files/{file_path:path}")
async def read_file(file_path: str):
    return {"file_path": file_path}   # captures slashes too
```

Order matters. Starlette matches routes in registration order, so a fixed route like `/users/me` must be declared before `/users/{user_id}`; otherwise `me` is parsed as an integer and fails with `422`.

## Query parameters and validation with Annotated

**How it flows — validating a query parameter**

```mermaid
flowchart LR
  A["GET /items?limit=500&q=ab"]:::input --> B["Parse query string<br/>limit='500', q='ab'"]:::step
  B --> C["Annotated[int, Query(ge=1, le=100)]<br/>limit rule"]:::logic
  C --> D{"limit between 1 and 100?"}:::logic
  D -->|no| E["422 with loc, msg, type<br/>less_than_equal"]:::warn
  D -->|yes| F["Missing value?<br/>use declared default"]:::data
  F --> G["Handler gets limit: int, q: str"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Query values arrive as strings, are converted to the annotated type, and are then checked against the constraints in `Query(...)`. A failure never reaches your function.


Since FastAPI 0.95 the recommended style is `Annotated`. The default value stays a normal Python default, which means the function remains callable as plain Python and editors understand it.

```python
from typing import Annotated, Literal

from fastapi import FastAPI, Query

app = FastAPI()


@app.get("/search")
async def search(
    q: Annotated[str | None, Query(min_length=2, max_length=50, pattern=r"^[\w\s-]+$")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
    sort: Literal["name", "created"] = "name",
    tag: Annotated[list[str] | None, Query()] = None,   # ?tag=a&tag=b
):
    return {"q": q, "limit": limit, "offset": offset, "sort": sort, "tag": tag}
```

Rules worth memorizing:

- A parameter with a default is optional; without one it is required.
- `str | None = None` means optional and nullable.
- A list in the query must be wrapped in `Query()`, otherwise FastAPI would treat it as a body.
- `Literal` and `Enum` give you automatic allowed-value validation and documentation.
- Booleans accept `true`, `1`, `yes`, `on` and their opposites.

### Grouping query parameters in a model

Since FastAPI 0.115 you can declare a Pydantic model for query, header, or cookie parameters:

```python
from typing import Annotated, Literal

from fastapi import FastAPI, Query
from pydantic import BaseModel, Field

app = FastAPI()


class Page(BaseModel):
    model_config = {"extra": "forbid"}   # unknown query params produce 422

    limit: int = Field(20, ge=1, le=100)
    offset: int = Field(0, ge=0)
    order: Literal["asc", "desc"] = "asc"


@app.get("/orders")
async def orders(page: Annotated[Page, Query()]):
    return page
```

This keeps signatures short and makes pagination rules reusable.

## Headers and cookies

```python
from typing import Annotated

from fastapi import Cookie, FastAPI, Header

app = FastAPI()


@app.get("/whoami")
async def whoami(
    user_agent: Annotated[str | None, Header()] = None,
    x_request_id: Annotated[str | None, Header()] = None,
    session_id: Annotated[str | None, Cookie()] = None,
):
    return {"ua": user_agent, "request_id": x_request_id, "session": session_id}
```

FastAPI converts underscores to hyphens for headers: `x_request_id` reads `X-Request-ID`. Header lookup is case-insensitive. Use `Header(convert_underscores=False)` for the rare header that really contains underscores.

## Request bodies

**How it flows — a JSON body becomes a model**

```mermaid
flowchart LR
  A["POST /items<br/>Content-Type: application/json"]:::input --> B["Read body bytes"]:::step
  B --> C{"valid JSON?"}:::logic
  C -->|no| D["422 JSON decode error"]:::warn
  C -->|yes| E["ItemCreate.model_validate(data)<br/>types, constraints, validators"]:::logic
  E --> F{"all fields valid?"}:::logic
  F -->|no| G["422 list of errors<br/>loc: body, field"]:::warn
  F -->|yes| H["item: ItemCreate<br/>typed object in the handler"]:::data
  H --> I["Return value<br/>serialized by response_model"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
A parameter typed as a Pydantic model is read from the JSON body and validated as a whole before your code runs. Errors from all invalid fields are reported together.


```python
from typing import Annotated

from fastapi import Body, FastAPI
from pydantic import BaseModel, Field

app = FastAPI()


class Address(BaseModel):
    city: str
    zip_code: str = Field(pattern=r"^\d{5}$")


class Customer(BaseModel):
    name: str
    address: Address


@app.put("/customers/{customer_id}")
async def update_customer(
    customer_id: int,
    customer: Customer,
    priority: Annotated[int, Body(ge=0, le=5)] = 0,
):
    return {"id": customer_id, "customer": customer, "priority": priority}
```

With one body parameter that is a model, the JSON is the model itself. With several body parameters (here `customer` and `priority`), FastAPI expects an object keyed by parameter name: `{"customer": {...}, "priority": 1}`. Use `Body(embed=True)` to force that shape for a single parameter.

For forms and uploads install `python-multipart`:

```python
from typing import Annotated

from fastapi import FastAPI, File, Form, UploadFile

app = FastAPI()


@app.post("/upload")
async def upload(
    title: Annotated[str, Form()],
    doc: Annotated[UploadFile, File()],
):
    data = await doc.read()
    return {"title": title, "filename": doc.filename, "size": len(data)}
```

`UploadFile` spools large files to disk instead of holding them in memory. Do not mix `Form` and JSON `Body` in the same endpoint; HTTP cannot carry both content types in one request.

## Response control

```python
from fastapi import FastAPI, Response, status

app = FastAPI()


@app.delete("/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_item(item_id: int, response: Response):
    response.headers["X-Deleted-Id"] = str(item_id)
```

Declare a `Response` parameter to set headers, cookies, or the status code without constructing a response object yourself. Return a `Response` subclass directly (`RedirectResponse`, `FileResponse`, `StreamingResponse`) when you need full control; FastAPI skips `response_model` processing in that case.

## APIRouter and bigger applications

A single file stops scaling quickly. `APIRouter` is a mini-application that holds routes, then gets mounted on the main app with a shared prefix, tags, and dependencies.

```text
app/
  main.py
  dependencies.py
  routers/
    __init__.py
    users.py
    items.py
```

```python
# app/routers/users.py
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path

from app.dependencies import get_current_user

router = APIRouter(
    prefix="/users",
    tags=["users"],
    dependencies=[Depends(get_current_user)],
    responses={404: {"description": "Not found"}},
)

FAKE_USERS = {1: "ada", 2: "linus"}


@router.get("/")
async def list_users():
    return list(FAKE_USERS.values())


@router.get("/{user_id}")
async def get_user(user_id: Annotated[int, Path(ge=1)]):
    if user_id not in FAKE_USERS:
        raise HTTPException(status_code=404, detail="User not found")
    return {"id": user_id, "name": FAKE_USERS[user_id]}
```

```python
# app/dependencies.py
from typing import Annotated

from fastapi import Header, HTTPException


async def get_current_user(x_token: Annotated[str, Header()]):
    if x_token != "secret":
        raise HTTPException(status_code=401, detail="Invalid token")
    return {"name": "demo"}
```

```python
# app/main.py
from fastapi import FastAPI

from app.routers import items, users

app = FastAPI(title="Shop API")
app.include_router(users.router)
app.include_router(items.router, prefix="/v1")
```

```mermaid
flowchart TD
    Main["FastAPI app"] --> R1["users router /users"]
    Main --> R2["items router /v1/items"]
    R1 --> E1["GET /users/"]
    R1 --> E2["GET /users/{user_id}"]
    R2 --> E3["POST /v1/items/"]
    Dep["get_current_user"] -.-> R1
```

Routers can be nested (`router.include_router(child)`), and `include_router` accepts extra `prefix`, `tags`, and `dependencies`, so versioning (`/v1`, `/v2`) is just another mount point. Router-level dependencies run for every route in the router, which is the cleanest way to apply authentication to a whole feature.

To attach a completely separate ASGI app (an admin UI, a static site), use `app.mount("/static", StaticFiles(directory="static"))`. Mounted apps have their own docs and are not part of the parent OpenAPI schema.

## Best practices

- Use `Annotated` everywhere; define reusable aliases such as `PositiveId = Annotated[int, Path(ge=1)]`.
- Keep route functions thin: parse, call a service, return.
- Use plural nouns and consistent URL shapes: `/orders`, `/orders/{id}`, `/orders/{id}/lines`.
- Give each router a `prefix` and `tags` so the docs group cleanly.
- Set `operation_id` conventions (for instance via a custom `generate_unique_id_function`) if you generate client SDKs.
- Add pagination parameters to every collection endpoint from day one.

## Common mistakes

- Declaring `/users/{user_id}` before `/users/me`, so the fixed route is shadowed.
- Using a mutable default like `tags: list[str] = []` on a query parameter without `Query()`; use `Annotated[list[str], Query()] = []` or `None`.
- Expecting a `list[str]` parameter to read from the query without `Query()`.
- Mixing `Form` and JSON body fields.
- Forgetting `python-multipart`, which produces a startup error for form routes.
- Putting a trailing-slash mismatch in URLs; FastAPI redirects `/items` to `/items/` with a 307 when the route was declared with a slash, which some clients mishandle.

## Going deeper

### A complete paginated, filtered endpoint with reusable types

This single file combines reusable `Annotated` aliases, a query-parameter model, a `Response` header, and a generic page envelope. It is runnable as-is with `fastapi dev orders.py`.

```python
# orders.py
from datetime import date
from typing import Annotated, Generic, Literal, TypeVar

from fastapi import APIRouter, FastAPI, HTTPException, Path, Query, Response
from pydantic import BaseModel, Field

T = TypeVar("T")
OrderId = Annotated[int, Path(ge=1, description="Order primary key")]


class Filters(BaseModel):
    model_config = {"extra": "forbid"}

    limit: int = Field(20, ge=1, le=100)
    offset: int = Field(0, ge=0)
    status: Literal["new", "paid", "shipped"] | None = None
    placed_after: date | None = None


class Order(BaseModel):
    id: int
    customer: str
    status: Literal["new", "paid", "shipped"]
    placed: date


class Page(BaseModel, Generic[T]):
    total: int
    items: list[T]


DB = [
    Order(id=i, customer=f"cust-{i % 3}", status=s, placed=date(2026, 1, i))
    for i, s in enumerate(["new", "paid", "shipped", "paid", "new"], start=1)
]

router = APIRouter(prefix="/orders", tags=["orders"])


@router.get("", response_model=Page[Order])
async def list_orders(f: Annotated[Filters, Query()], response: Response):
    rows = [o for o in DB if (f.status is None or o.status == f.status)
            and (f.placed_after is None or o.placed > f.placed_after)]
    response.headers["X-Total-Count"] = str(len(rows))
    return Page[Order](total=len(rows), items=rows[f.offset : f.offset + f.limit])


@router.get("/{order_id}", response_model=Order)
async def get_order(order_id: OrderId):
    for o in DB:
        if o.id == order_id:
            return o
    raise HTTPException(404, "Order not found")


app = FastAPI()
app.include_router(router, prefix="/v1")
```

```bash
curl -s "http://127.0.0.1:8000/v1/orders?status=paid&limit=1"
```

```json
{"total": 2, "items": [{"id": 2, "customer": "cust-2", "status": "paid", "placed": "2026-01-02"}]}
```

```bash
curl -s "http://127.0.0.1:8000/v1/orders?limit=500&colour=red"
```

```json
{"detail": [
  {"type": "less_than_equal", "loc": ["query", "limit"], "msg": "Input should be less than or equal to 100", "input": "500", "ctx": {"le": 100}},
  {"type": "extra_forbidden", "loc": ["query", "colour"], "msg": "Extra inputs are not permitted", "input": "red"}
]}
```

The same checks from Python with `httpx`:

```python
import httpx

r = httpx.get("http://127.0.0.1:8000/v1/orders", params={"status": "new", "offset": 1})
print(r.status_code, r.headers["x-total-count"], r.json()["items"])   # 200 2 [{'id': 5, ...}]
```

### Reference: parameter and routing APIs

| API | Use |
|---|---|
| `Path(ge=, le=, pattern=)` | Constrain a path segment; always required |
| `Query(alias=, deprecated=, include_in_schema=)` | Rename (`item-query`), deprecate, or hide a query parameter |
| `Header(convert_underscores=False)` | Read a header whose name contains real underscores |
| `Body(embed=True, examples=[...])` | Wrap a single body model in a key; add schema examples |
| `Form()` / `File()` / `UploadFile` | `multipart/form-data` and `application/x-www-form-urlencoded` input |
| `Response` / `JSONResponse` / `ORJSONResponse` | Set headers and status, or return a fully custom response |
| `RedirectResponse(url, status_code=303)` | Redirect after a POST |
| `StreamingResponse(async_gen, media_type=)` | Send large or incremental bodies without buffering |
| `FileResponse(path, filename=)` | Serve a file with range and content-disposition support |
| `APIRouter(prefix, tags, dependencies, responses, route_class)` | Group routes; `route_class` swaps the `APIRoute` implementation |
| `app.add_api_route(path, fn, methods=[...])` | Register a route imperatively |
| `app.url_path_for("name", **params)` / `request.url_for` | Reverse routing by endpoint name |

### How it works internally

Path templates are compiled by `starlette.routing.compile_path` into a regex such as `^/orders/(?P<order_id>[0-9]+)$` when a convertor is declared (`{order_id:int}`); plain `{order_id}` uses the `str` convertor `[^/]+`. FastAPI always converts the matched string through the annotation again with Pydantic, so `{order_id}` plus `int` yields a 422 for `abc` rather than a 404. If you declare `{order_id:int}` in the template, Starlette itself refuses to match `abc` and the response is a 404, which is sometimes the better contract.

`include_router` does not nest routers at runtime. It iterates the child router's routes and calls `add_api_route` on the parent with the combined prefix, tags, dependencies and responses, producing new `APIRoute` objects. Consequences: routes added to a child router after `include_router` was called are silently missing, and a router-level dependency is simply prepended to each route's dependency list.

Parameter classification happens in `analyze_param`: if the annotation has `Depends` metadata it becomes a sub-dependency; if it has a `FieldInfo` (`Query`, `Header`, ...) that decides the source; otherwise the name is looked up in the path template; scalar types fall to query; and anything else (a `BaseModel`, `dict`, `list` without `Query`) is body. When the endpoint ends up with more than one body field FastAPI automatically embeds them under their names.

### Production recipes

- **Versioned routers**: `app.include_router(v1.router, prefix="/v1")` and `v2` side by side; keep shared business logic in services so versions differ only in schemas. Mark retired routes `deprecated=True` and add a `Sunset` header via a router dependency.
- **Large uploads to Azure Blob Storage**: stream rather than `await doc.read()`. Read chunks (`while chunk := await doc.read(1024 * 1024)`) and call `blob_client.stage_block` from `azure.storage.blob.aio`; enforce a size limit at the reverse proxy (`client_max_body_size` in nginx, request size limit in Application Gateway) because FastAPI itself imposes none.
- **Downloads**: return `StreamingResponse` from an async generator that pulls from Blob Storage so memory stays flat, and set `Content-Disposition` for the filename.
- **Cache headers**: for read-heavy lookups add `response.headers["Cache-Control"] = "public, max-age=60"` and an `ETag`; Azure Front Door honors them.
- **Custom route class** for cross-cutting behavior (gzip request bodies, timing) without middleware: subclass `APIRoute`, override `get_route_handler`, and pass `route_class=` to the router.

### Common errors and fixes

| Symptom or message | Cause | Fix |
|---|---|---|
| `RuntimeError: Form data requires "python-multipart" to be installed` | Form or File parameter without the package | `pip install python-multipart` |
| `AssertionError: Path parameter {id} must be required` (older) / `Path parameters cannot have default values` | Gave a path param a default | Remove the default |
| `422 {"type":"model_attributes_type","loc":["body"]}` | Body is not a JSON object (a list or form data was sent) | Send `application/json` with an object, or change the annotation to `list[Model]` |
| `405 Method Not Allowed` with an `Allow` header | Path fits, method does not | Check the decorator verb; add `OPTIONS` handling via CORS middleware |
| Query list arrives as one string | Sent `tag=a,b` instead of repeating | Repeat the key, or parse a comma-separated string yourself |
| `Non-body parameters cannot use Body` style startup error with a `dict` in GET | Complex type on a GET without a source | Wrap in `Query()` as a model or use POST |

### Senior interview angles

- **Query model versus many parameters**: models make pagination reusable and allow `extra="forbid"`, but the OpenAPI output flattens into individual parameters, so clients see no difference.
- **Why 422 and not 400?** FastAPI follows semantic validation status (`Unprocessable Entity`); you can remap it with a `RequestValidationError` handler if your contract demands 400.
- **Offset versus keyset pagination**: offset is simple but scans and skips rows (O(offset) on SQL Server with `OFFSET ... FETCH`); keyset (`WHERE id > :last ORDER BY id`) stays constant. Expose a `next_cursor` for large tables.
- **Route order problems in production**: explain Starlette's first-match rule and how `{id:int}` convertors reduce collisions.

```mermaid
flowchart TD
    Req["GET /v1/orders/abc"] --> Match["Route.matches against compiled regex"]
    Match -->|"template uses str convertor"| Pyd["Pydantic int validation fails"]
    Pyd --> R422["422 response"]
    Match -->|"template uses int convertor"| None["Match.NONE"]
    None --> R404["404 response"]
```

## Key points
- Parameter source is inferred from the name (path) and annotation (query, body) or declared with `Path`, `Query`, `Header`, `Cookie`, `Body`, `Form`, `File`.
- `Annotated[type, Query(...)]` is the modern style and keeps real Python defaults.
- Declare specific routes before parameterized routes; matching follows registration order.
- Headers convert underscores to hyphens and are case-insensitive.
- Multiple body parameters are expected as an object keyed by parameter name.
- Query, header, and cookie parameter models (0.115+) group related inputs and can forbid extras.
- `APIRouter` provides prefix, tags, dependencies, and nesting for modular apps.
- Returning a `Response` object bypasses `response_model` processing.

## Quiz
Q: Why must `/users/me` be declared before `/users/{user_id}`?
- [ ] FastAPI sorts routes alphabetically
- [x] Routes are matched in registration order, so the parameterized route would capture "me" first
- [ ] Path parameters are always lower priority than query parameters
Why: Starlette matches the first route whose pattern fits, so a broader pattern declared earlier shadows specific ones.

Q: What is required to accept a repeated query parameter like `?tag=a&tag=b` as a list?
- [ ] Nothing, a list annotation is enough
- [x] Wrapping the annotation with Query()
- [ ] Declaring it as a Body parameter
Why: Without Query(), a list annotation is interpreted as a request body.

Q: How does FastAPI read the header `X-Request-ID` into a Python parameter?
- [ ] Parameter named `X-Request-ID`
- [x] Parameter named `x_request_id` annotated with Header()
- [ ] Parameter named `request` with Query()
Why: Underscores in the parameter name are converted to hyphens and matching is case-insensitive.

Q: What does `dependencies=[Depends(...)]` on an APIRouter do?
- [ ] Applies the dependency only to the first route
- [ ] Adds the dependency's return value to every function signature
- [x] Runs the dependency for every route in the router
Why: Router-level dependencies execute for each route, making them ideal for shared authentication.

Q: A route is declared as `/orders/{order_id:int}` and the client calls `/orders/abc`. What is returned?
- [ ] 422 with a Pydantic error for order_id
- [x] 404, because the int convertor makes the path pattern not match at all
- [ ] 500, because the convertor raises
Why: Starlette's compiled regex for the int convertor rejects "abc" before FastAPI validation runs, so no route matches.

Q: What happens to routes added to a child `APIRouter` after `parent.include_router(child)` has been called?
- [ ] They are picked up automatically at request time
- [x] They are not registered on the parent, because include_router copies the routes at call time
- [ ] FastAPI raises an error at startup
Why: include_router iterates the child's current routes and re-adds them to the parent, so later additions are missed.
