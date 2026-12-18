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
