<!-- part: Production -->
# Authentication and Authorization

> GraphQL has one endpoint, so identity is established per request in the context and permissions are enforced per resolver, field, or directive, never by URL.

## Where auth lives in a GraphQL stack

With REST you can protect `/admin/*` at the gateway. With GraphQL, `POST /graphql` carries everything, so coarse URL rules only help for **authentication** (who are you). **Authorization** (what may you see) must be evaluated inside the graph.

```mermaid
flowchart LR
    C["Client + Bearer token"] --> G["HTTP layer / middleware"]
    G -->|"validate JWT"| X["Build context: user, tenant, roles"]
    X --> E["GraphQL execution"]
    E --> R1["Resolver checks"]
    E --> R2["Directive / permission class"]
    R1 --> D["Data layer with tenant filter"]
    R2 --> D
```

Three layers, each with a distinct job:

| Layer | Question | Typical failure |
|---|---|---|
| Authentication | Is the token valid, who is the caller? | `UNAUTHENTICATED` |
| Authorization | May this caller run this field on this object? | `FORBIDDEN` |
| Data scoping | Which rows may they ever see (tenant, ownership)? | Empty result or `NOT_FOUND` |

## Authentication: JWT in the context

**How it flows — JWT to context to resolver**

```mermaid
flowchart LR
  A["HTTP request<br/>Authorization: Bearer token"]:::input --> B["Context factory<br/>runs once per request"]:::step
  B --> C{"Token valid<br/>signature and exp?"}:::logic
  C -->|yes| D["context.user<br/>id, roles, tenant"]:::data
  C -->|no| E["context.user = None<br/>anonymous"]:::warn
  D --> F["Resolvers read<br/>info.context.user"]:::step
  E --> F
  F --> G["Allow or deny<br/>per field"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Identity is resolved once per request into the context; every resolver then makes its own authorization decision from it.

The client sends `Authorization: Bearer <jwt>`. The server validates signature, issuer, audience, expiry, and builds a context object. Resolvers never parse tokens.

### FastAPI + Strawberry context with JWT validation

```python
# auth.py
from dataclasses import dataclass, field

import jwt  # PyJWT
from jwt import PyJWKClient

TENANT_ID = "00000000-0000-0000-0000-000000000000"
CLIENT_ID = "11111111-1111-1111-1111-111111111111"
ISSUER = f"https://login.microsoftonline.com/{TENANT_ID}/v2.0"
JWKS_URL = f"https://login.microsoftonline.com/{TENANT_ID}/discovery/v2.0/keys"

_jwks = PyJWKClient(JWKS_URL, cache_keys=True)


@dataclass
class CurrentUser:
    id: str
    email: str | None
    tenant_id: str
    roles: list[str] = field(default_factory=list)
    scopes: list[str] = field(default_factory=list)


class AuthError(Exception):
    pass


def validate_token(token: str) -> CurrentUser:
    try:
        signing_key = _jwks.get_signing_key_from_jwt(token).key
        claims = jwt.decode(
            token,
            signing_key,
            algorithms=["RS256"],
            audience=CLIENT_ID,
            issuer=ISSUER,
            options={"require": ["exp", "iss", "aud", "sub"]},
        )
    except jwt.PyJWTError as exc:
        raise AuthError(str(exc)) from exc
    return CurrentUser(
        id=claims["oid"] if "oid" in claims else claims["sub"],
        email=claims.get("preferred_username"),
        tenant_id=claims.get("tid", ""),
        roles=claims.get("roles", []),
        scopes=claims.get("scp", "").split(),
    )
```

```python
# context.py
from dataclasses import dataclass

from fastapi import Request
from strawberry.fastapi import BaseContext

from auth import AuthError, CurrentUser, validate_token


@dataclass
class Context(BaseContext):
    user: CurrentUser | None
    auth_error: str | None = None


async def get_context(request: Request) -> Context:
    header = request.headers.get("authorization", "")
    if not header.lower().startswith("bearer "):
        return Context(user=None)
    try:
        return Context(user=validate_token(header[7:]))
    except AuthError as exc:
        return Context(user=None, auth_error=str(exc))
```

Do **not** reject the HTTP request just because there is no token: public fields (e.g. product catalog, login mutation) must still work. Decide per field.

### Microsoft Entra ID setup

| Step | Detail |
|---|---|
| App registration | Register the API; expose an Application ID URI such as `api://<client-id>` and define scopes (`orders.read`) and app roles (`Admin`). |
| SPA registration | Separate registration for the front end, granted the API's scopes. |
| Token flow | SPA uses MSAL with authorization code + PKCE, requests `api://<client-id>/orders.read`, sends the access token. |
| Validation | Server checks `iss`, `aud`, `exp`, signature from JWKS, then `scp` (delegated) or `roles` (app permissions). |
| Multi-tenant apps | Issuer varies per tenant: validate `tid` against an allow-list rather than a fixed issuer. |

Frontend token acquisition with MSAL:

```javascript
import { PublicClientApplication } from "@azure/msal-browser";

const msal = new PublicClientApplication({
  auth: {
    clientId: "SPA-CLIENT-ID",
    authority: "https://login.microsoftonline.com/TENANT-ID",
    redirectUri: window.location.origin,
  },
});
await msal.initialize();

export async function getToken() {
  const account = msal.getAllAccounts()[0];
  const result = await msal.acquireTokenSilent({
    account,
    scopes: ["api://API-CLIENT-ID/orders.read"],
  });
  return result.accessToken;
}

export async function gql(query, variables) {
  const res = await fetch("/graphql", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${await getToken()}`,
    },
    body: JSON.stringify({ query, variables }),
  });
  return res.json();
}
```

### Apollo Server context (Node, `jose`)

```javascript
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@apollo/server/express4";
import { jwtVerify, createRemoteJWKSet } from "jose";
import express from "express";
import cors from "cors";

const TENANT = process.env.TENANT_ID;
const JWKS = createRemoteJWKSet(
  new URL(`https://login.microsoftonline.com/${TENANT}/discovery/v2.0/keys`)
);

async function userFromRequest(req) {
  const h = req.headers.authorization ?? "";
  if (!h.startsWith("Bearer ")) return null;
  try {
    const { payload } = await jwtVerify(h.slice(7), JWKS, {
      issuer: `https://login.microsoftonline.com/${TENANT}/v2.0`,
      audience: process.env.API_CLIENT_ID,
    });
    return {
      id: payload.oid ?? payload.sub,
      tenantId: payload.tid,
      roles: payload.roles ?? [],
      scopes: (payload.scp ?? "").split(" "),
    };
  } catch {
    return null;
  }
}

const server = new ApolloServer({ typeDefs, resolvers });
await server.start();
const app = express();
app.use(
  "/graphql",
  cors({ origin: ["https://app.example.com"] }),
  express.json(),
  expressMiddleware(server, {
    context: async ({ req }) => ({ user: await userFromRequest(req) }),
  })
);
app.listen(4000);
```

### Login mutation (own identity provider)

If you issue tokens yourself, keep the login mutation public and return a typed result:

```graphql
union LoginResult = AuthPayload | InvalidCredentials | AccountLocked

type AuthPayload { accessToken: String! expiresIn: Int! }
type InvalidCredentials { message: String! }
type AccountLocked { message: String! retryAfterSeconds: Int! }

type Mutation {
  login(email: String!, password: String!): LoginResult!
}
```

Prefer short-lived access tokens (5 to 15 minutes) and refresh tokens in `HttpOnly; Secure; SameSite` cookies over `localStorage`.

## Authorization at the resolver

The most explicit approach: check the user in each resolver.

```python
import strawberry
from graphql import GraphQLError
from strawberry.types import Info

from context import Context


def require_user(info: Info[Context, None]):
    user = info.context.user
    if user is None:
        raise GraphQLError("Authentication required",
                           extensions={"code": "UNAUTHENTICATED"})
    return user


def require_role(info: Info[Context, None], role: str):
    user = require_user(info)
    if role not in user.roles:
        raise GraphQLError("Not allowed", extensions={"code": "FORBIDDEN"})
    return user


@strawberry.type
class Query:
    @strawberry.field
    def me(self, info: Info[Context, None]) -> "User":
        u = require_user(info)
        return User(id=u.id, email=u.email or "")

    @strawberry.field
    def all_users(self, info: Info[Context, None]) -> list["User"]:
        require_role(info, "Admin")
        return load_users()
```

Drawback: easy to forget. Every new resolver is a new chance for a gap. Centralize with permission classes or directives.

## Strawberry permission classes

**How it flows — permission class check**

```mermaid
flowchart LR
  A["Field with<br/>permission_classes=[IsAdmin]"]:::input --> B["Before resolver<br/>has_permission(source, info)"]:::step
  B --> C{"Returns True?"}:::logic
  C -->|yes| D["Run resolver<br/>load data"]:::step
  C -->|no| E["Raise error<br/>message from permission class"]:::warn
  D --> F["Field value<br/>in response"]:::output
  E --> G["Field null + error<br/>or whole request fails if non-null"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The check runs before the resolver body, so denied callers never trigger the data access.

`BasePermission` runs before the resolver; if `has_permission` returns false, Strawberry raises an error using `message`.

```python
import typing

import strawberry
from strawberry.permission import BasePermission
from strawberry.types import Info

from context import Context


class IsAuthenticated(BasePermission):
    message = "User is not authenticated"
    error_extensions = {"code": "UNAUTHENTICATED"}

    def has_permission(self, source: typing.Any, info: Info, **kwargs) -> bool:
        return info.context.user is not None


class HasRole(BasePermission):
    message = "Insufficient role"
    error_extensions = {"code": "FORBIDDEN"}

    def __init__(self, role: str):
        self.role = role

    def has_permission(self, source: typing.Any, info: Info, **kwargs) -> bool:
        user = info.context.user
        return user is not None and self.role in user.roles


class HasScope(BasePermission):
    message = "Missing scope"
    error_extensions = {"code": "FORBIDDEN"}

    def __init__(self, scope: str):
        self.scope = scope

    def has_permission(self, source, info, **kwargs) -> bool:
        user = info.context.user
        return user is not None and self.scope in user.scopes


@strawberry.type
class Query:
    @strawberry.field(permission_classes=[IsAuthenticated])
    def me(self, info: Info) -> str:
        return info.context.user.id

    @strawberry.field(permission_classes=[IsAuthenticated, HasRole("Admin")])
    def audit_log(self) -> list[str]:
        return ["login ada", "delete user 4"]
```

Strawberry also supports `PermissionExtension` with `fail_silently=True`, which returns null (or an empty list) instead of an error, useful for optional fields:

```python
from strawberry.permission import PermissionExtension


@strawberry.type
class User:
    id: strawberry.ID
    name: str

    @strawberry.field(
        extensions=[PermissionExtension(permissions=[HasRole("HR")], fail_silently=True)]
    )
    def salary(self) -> int | None:
        return 120_000
```

Failing silently means the client cannot tell "no permission" from "no data". Choose deliberately.

## Field-level authorization

Different fields on the same type often have different audiences:

```graphql
type User {
  id: ID!
  name: String!
  email: String           # owner or admin only
  salary: Int             # HR only
  internalNotes: String   # admin only
}
```

The privileged fields must be **nullable**, because a denial yields null (or an error that would otherwise null the parent).

```python
@strawberry.type
class User:
    id: strawberry.ID
    name: str
    _email: strawberry.Private[str]
    _owner_id: strawberry.Private[str]

    @strawberry.field
    def email(self, info: Info[Context, None]) -> str | None:
        u = info.context.user
        if u and (u.id == self._owner_id or "Admin" in u.roles):
            return self._email
        return None
```

Important: authorize on the **object**, not just the entry point. A field reachable via several paths (`Query.user`, `Order.customer`, `Comment.author`) must be protected on the type, not on one query, or attackers will find the other path.

## Schema directives: `@auth`

Directives declare policy in the SDL so it is visible in the schema.

```graphql
directive @auth(requires: Role = USER) on OBJECT | FIELD_DEFINITION

enum Role { GUEST USER ADMIN }

type Query {
  products: [Product!]!
  me: User! @auth
  users: [User!]! @auth(requires: ADMIN)
}

type User @auth {
  id: ID!
  name: String!
}
```

### Apollo Server with `@graphql-tools/utils`

```javascript
import { mapSchema, getDirective, MapperKind } from "@graphql-tools/utils";
import { defaultFieldResolver } from "graphql";
import { GraphQLError } from "graphql";
import { makeExecutableSchema } from "@graphql-tools/schema";

const order = { GUEST: 0, USER: 1, ADMIN: 2 };

function authDirective(schema) {
  return mapSchema(schema, {
    [MapperKind.OBJECT_FIELD]: (fieldConfig) => {
      const dir = getDirective(schema, fieldConfig, "auth")?.[0];
      if (!dir) return fieldConfig;
      const required = dir.requires ?? "USER";
      const { resolve = defaultFieldResolver } = fieldConfig;
      fieldConfig.resolve = (source, args, ctx, info) => {
        if (!ctx.user) {
          throw new GraphQLError("Login required", {
            extensions: { code: "UNAUTHENTICATED" },
          });
        }
        const level = ctx.user.roles.includes("Admin") ? order.ADMIN : order.USER;
        if (level < order[required]) {
          throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
        }
        return resolve(source, args, ctx, info);
      };
      return fieldConfig;
    },
  });
}

let schema = makeExecutableSchema({ typeDefs, resolvers });
schema = authDirective(schema);
const server = new ApolloServer({ schema });
```

Note this snippet applies the directive to fields only. A type-level `@auth` needs a second mapper on `MapperKind.OBJECT_TYPE` that wraps all of the type's fields, or a directive lookup on `info.parentType` at runtime.

### Strawberry schema directive

Strawberry directives are mostly informational for SDL printing; enforcement is via permission classes. Combine them: annotate and enforce.

```python
import strawberry
from strawberry.schema_directive import Location


@strawberry.schema_directive(locations=[Location.FIELD_DEFINITION], name="auth")
class Auth:
    requires: str = "USER"


@strawberry.type
class Query:
    @strawberry.field(
        permission_classes=[IsAuthenticated, HasRole("Admin")],
        directives=[Auth(requires="ADMIN")],
    )
    def users(self) -> list[str]:
        return ["ada", "grace"]
```

## Authorization patterns compared

| Approach | Pros | Cons |
|---|---|---|
| Inline resolver checks | Explicit, flexible | Repetitive, easy to forget |
| Permission classes / middleware | Reusable, testable | Hard to express object-level rules without loading the object |
| Schema directive | Visible in SDL, declarative | Limited expressiveness, tool-specific implementation |
| Business-logic layer | Single enforcement point shared with REST, jobs | Needs discipline to pass the user in |
| Policy engine (OPA, Cedar, Casbin) | Centralized, auditable policy | Extra service/latency, learning curve |

Best practice: put **object-level** rules (can this user edit *this* order?) in the domain/service layer; use directives or permission classes for **coarse** checks (authenticated, role).

## Multi-tenant data filtering

The deadliest GraphQL bug is cross-tenant leakage: a field resolved by an ID without checking the tenant. Make the tenant filter impossible to forget.

```mermaid
flowchart TD
    T["Token claim tid or org_id"] --> C["Context.tenant_id"]
    C --> S["Tenant-scoped repository / session"]
    S --> Q["Every query adds WHERE tenant_id = ?"]
    Q --> DB["Database"]
    DB --> RLS["Optional: row-level security as backstop"]
```

### Scoped repository (SQLAlchemy)

```python
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models import Invoice


class TenantRepo:
    def __init__(self, session: AsyncSession, tenant_id: str):
        self.session = session
        self.tenant_id = tenant_id

    async def get_invoice(self, invoice_id: int) -> Invoice | None:
        stmt = select(Invoice).where(
            Invoice.id == invoice_id,
            Invoice.tenant_id == self.tenant_id,
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def list_invoices(self, limit: int = 50) -> list[Invoice]:
        stmt = (
            select(Invoice)
            .where(Invoice.tenant_id == self.tenant_id)
            .order_by(Invoice.id.desc())
            .limit(limit)
        )
        return list((await self.session.execute(stmt)).scalars())
```

Resolvers receive only `info.context.repo`, never a raw session. A cross-tenant ID returns `None`, surfacing as `null` or `NOT_FOUND`, which does not reveal that the invoice exists.

### Automatic filter with SQLAlchemy event

```python
from sqlalchemy import event
from sqlalchemy.orm import Session, with_loader_criteria

from models import TenantMixin


@event.listens_for(Session, "do_orm_execute")
def _add_tenant_filter(execute_state):
    tenant_id = execute_state.session.info.get("tenant_id")
    if (
        execute_state.is_select
        and tenant_id is not None
        and not execute_state.is_column_load
        and not execute_state.is_relationship_load
    ):
        execute_state.statement = execute_state.statement.options(
            with_loader_criteria(
                TenantMixin,
                lambda cls: cls.tenant_id == tenant_id,
                include_aliases=True,
            )
        )
```

Set `session.info["tenant_id"]` when you create the per-request session.

### Database row-level security as defence in depth

```sql
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON invoices
  USING (tenant_id = current_setting('app.tenant_id')::uuid);
```

```python
await session.execute(text("SELECT set_config('app.tenant_id', :t, true)"), {"t": tenant_id})
```

### DataLoader and tenants

DataLoaders are per-request, so keys are naturally per-user. But a loader that batches `WHERE id IN (...)` must also add `AND tenant_id = :tenant`. Never create a loader as a global singleton: its cache would leak data across tenants.

## What a protected request looks like

```graphql
query {
  me { id name }
  users { id email }
}
```

For a non-admin user:

```json
{
  "data": { "me": { "id": "u-7", "name": "Ada" }, "users": null },
  "errors": [
    {
      "message": "Insufficient role",
      "path": ["users"],
      "extensions": { "code": "FORBIDDEN" }
    }
  ]
}
```

Make `users` nullable (`[User!]`) so one denied field does not destroy the whole response.

## Testing authorization

```python
import pytest
from schema import schema
from auth import CurrentUser
from context import Context


def ctx(roles):
    return Context(user=CurrentUser(id="u1", email="a@x.io", tenant_id="t1", roles=roles))


def test_admin_can_list():
    r = schema.execute_sync("{ auditLog }", context_value=ctx(["Admin"]))
    assert r.errors is None


def test_user_denied():
    r = schema.execute_sync("{ auditLog }", context_value=ctx(["User"]))
    assert r.errors[0].extensions["code"] == "FORBIDDEN"


def test_anonymous_denied():
    r = schema.execute_sync("{ me }", context_value=Context(user=None))
    assert r.errors[0].extensions["code"] == "UNAUTHENTICATED"
```

## Common mistakes

- Trusting an ID argument without checking ownership (IDOR / BOLA). The number one API vulnerability.
- Protecting a query but not the same type reachable through a relationship or a subscription.
- Checking auth only in the HTTP layer, leaving WebSocket subscriptions (`connection_init` payload) unauthenticated.
- Putting tokens in query strings, which appear in logs.
- Leaking existence: "Forbidden" vs "Not found" for other tenants' data; prefer not found.
- Global DataLoader instances or caches keyed without tenant.
- Authenticating once at WebSocket connect and never re-checking token expiry.

## Key points
- Authenticate in HTTP middleware and put the user, tenant, and roles in the context; resolvers read them but never parse tokens.
- Allow anonymous requests through the HTTP layer and enforce per field so public operations still work.
- Validate JWT signature, issuer, audience, and expiry; for Entra ID use the JWKS endpoint and check `scp` or `roles`.
- Enforce authorization on types and fields, not only on entry-point queries, because graphs have many paths to an object.
- Use Strawberry `BasePermission` classes or `PermissionExtension` for reusable checks; use directives to document policy in SDL.
- Make protected fields nullable so denial does not null the parent.
- Scope every data access by tenant through a repository, ORM filter, and ideally database row-level security.
- Never share DataLoaders or caches across requests or tenants.
- Authenticate WebSocket subscriptions at connection time and handle token expiry.
- Return not found rather than forbidden for cross-tenant objects to avoid existence leaks.

## Quiz
Q: Why is URL-based protection insufficient for GraphQL?
- [ ] GraphQL does not support HTTPS
- [x] All operations share one endpoint, so permissions must be evaluated per field or resolver
- [ ] Gateways cannot read JSON
- [ ] Tokens cannot be sent to `/graphql`
Why: A single URL hides which fields a request touches, so authorization must live inside the graph.

Q: Where should JWT validation occur in a typical server?
- [ ] In every resolver
- [ ] In the client before sending
- [x] When building the request context, so resolvers receive a trusted user object
- [ ] Inside the database
Why: Centralizing validation in context creation avoids duplication and gaps.

Q: A `salary` field is protected by a permission class. What should its type be?
- [ ] Non-null `Int!`
- [x] Nullable `Int`
- [ ] A list
- [ ] `String!`
Why: A denial returns null or an error; non-null would propagate the null up and destroy the parent object.

Q: What is an IDOR/BOLA bug in GraphQL?
- [ ] An invalid directive on a field
- [ ] A cached introspection result
- [x] Fetching an object by ID without verifying that the caller may access that specific object
- [ ] Using GET for mutations
Why: Authentication is not enough; each object access must check ownership or tenant.

Q: Which is the safest way to enforce multi-tenancy?
- [ ] Ask clients to pass `tenantId` and trust it
- [ ] Filter in the front end
- [x] Derive tenant from the token into context and apply it in a scoped repository, backed by row-level security
- [ ] Use a global DataLoader keyed by ID
Why: The tenant must come from trusted claims and be applied automatically at the data layer, with a database backstop.

Q: What does Strawberry's `PermissionExtension(fail_silently=True)` do on denial?
- [ ] Logs the user out
- [ ] Raises a 500 error
- [x] Returns null or an empty value instead of raising an error
- [ ] Skips authentication entirely
Why: Silent failure hides the denial, which is handy for optional fields but removes the client's ability to distinguish denial from absence.
