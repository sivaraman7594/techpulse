<!-- part: FastAPI -->
# Security: OAuth2, JWT, and Entra ID
> Secure FastAPI by hashing passwords properly, issuing short-lived signed tokens, enforcing scopes through dependencies, locking down CORS, and delegating identity to Entra ID when you can.

## Authentication versus authorization

**Authentication** answers "who are you?" and **authorization** answers "what may you do?". In FastAPI both are expressed as dependencies that read the `Authorization` header, verify it, and either return a user or raise `401` (not authenticated) or `403` (authenticated but forbidden). FastAPI's `fastapi.security` module provides classes such as `OAuth2PasswordBearer`, `HTTPBearer`, `APIKeyHeader`, and `SecurityScopes` that also register the scheme in OpenAPI, so the `/docs` page gets an Authorize button.

## Password hashing

**How it flows — registering and verifying a password**

```mermaid
flowchart LR
  A["Register<br/>password 'hunter2'"]:::input --> B["hash(password)<br/>Argon2 or bcrypt, random salt, slow on purpose"]:::logic
  B --> C[("users table<br/>stores the hash only")]:::data
  D["Login<br/>password attempt"]:::input --> E["verify(attempt, stored_hash)<br/>re-hash with stored salt"]:::logic
  C --> E
  E --> F{"match?"}:::logic
  F -->|yes| G["Issue token"]:::output
  F -->|no| H["401 Unauthorized<br/>same message for unknown user"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The plain password is never stored. A slow, salted hash means a stolen database cannot be cracked cheaply, and each login simply recomputes and compares.


Never store passwords or reversible encryption. Store a slow, salted hash. Argon2id is the current recommendation; bcrypt remains acceptable. The `pwdlib` package (FastAPI's current docs choice) wraps Argon2:

```python
from pwdlib import PasswordHash

password_hash = PasswordHash.recommended()   # Argon2id


def hash_password(plain: str) -> str:
    return password_hash.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    return password_hash.verify(plain, hashed)
```

Hashing is deliberately CPU heavy, so in `async def` endpoints run it with `run_in_threadpool` or declare the endpoint `def`. Verify against a dummy hash when the user does not exist so response timing does not reveal valid usernames.

## OAuth2 password flow with JWT

The password flow (client sends username and password to a token endpoint) suits first-party apps and learning; for third parties use the authorization-code flow with PKCE via an identity provider.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API token endpoint
    participant R as Protected route
    C->>A: POST /token username, password
    A->>A: verify password hash
    A-->>C: access token and refresh token
    C->>R: GET /me with Bearer access token
    R->>R: verify signature, exp, scopes
    R-->>C: 200 data
    C->>A: POST /refresh with refresh token
    A-->>C: new access token
```

A JSON Web Token has three base64url parts: header, payload (claims such as `sub`, `exp`, `iat`, `scope`), and a signature. The server signs it with a secret (HS256) or a private key (RS256/ES256). Anyone can read the payload, so never put secrets in it; the signature only proves it was not altered.

```python
from datetime import datetime, timedelta, timezone
from typing import Annotated

import jwt                                  # PyJWT
from fastapi import Depends, FastAPI, HTTPException, Security, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm, SecurityScopes
from jwt import InvalidTokenError
from pwdlib import PasswordHash
from pydantic import BaseModel

SECRET_KEY = "load-from-settings-or-key-vault"   # 32+ random bytes in real life
ALGORITHM = "HS256"
ACCESS_MINUTES = 15
REFRESH_DAYS = 7

pwd = PasswordHash.recommended()
app = FastAPI()

oauth2 = OAuth2PasswordBearer(
    tokenUrl="token",
    scopes={"items:read": "Read items", "items:write": "Modify items"},
)

USERS = {
    "ada": {"username": "ada", "hash": pwd.hash("s3cret"), "scopes": ["items:read", "items:write"]},
}


class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


def make_token(sub: str, scopes: list[str], kind: str, ttl: timedelta) -> str:
    now = datetime.now(timezone.utc)
    claims = {"sub": sub, "scope": " ".join(scopes), "type": kind, "iat": now, "exp": now + ttl}
    return jwt.encode(claims, SECRET_KEY, algorithm=ALGORITHM)


@app.post("/token", response_model=Token)
async def login(form: Annotated[OAuth2PasswordRequestForm, Depends()]):
    user = USERS.get(form.username)
    if not user or not pwd.verify(form.password, user["hash"]):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Bad credentials",
                            headers={"WWW-Authenticate": "Bearer"})
    granted = [s for s in form.scopes if s in user["scopes"]] or user["scopes"]
    return Token(
        access_token=make_token(user["username"], granted, "access", timedelta(minutes=ACCESS_MINUTES)),
        refresh_token=make_token(user["username"], granted, "refresh", timedelta(days=REFRESH_DAYS)),
    )


@app.post("/refresh", response_model=Token)
async def refresh(refresh_token: str):
    try:
        data = jwt.decode(refresh_token, SECRET_KEY, algorithms=[ALGORITHM])
    except InvalidTokenError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid refresh token")
    if data.get("type") != "refresh":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong token type")
    scopes = data["scope"].split()
    return Token(
        access_token=make_token(data["sub"], scopes, "access", timedelta(minutes=ACCESS_MINUTES)),
        refresh_token=make_token(data["sub"], scopes, "refresh", timedelta(days=REFRESH_DAYS)),
    )


async def current_user(security: SecurityScopes, token: Annotated[str, Depends(oauth2)]) -> dict:
    challenge = f'Bearer scope="{security.scope_str}"' if security.scopes else "Bearer"
    try:
        data = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])   # verifies exp
    except InvalidTokenError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid token",
                            headers={"WWW-Authenticate": challenge})
    if data.get("type") != "access":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong token type")
    have = set(data.get("scope", "").split())
    for needed in security.scopes:
        if needed not in have:
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"Missing scope {needed}",
                                headers={"WWW-Authenticate": challenge})
    user = USERS.get(data["sub"])
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Unknown user")
    return user


@app.get("/items")
async def list_items(user: Annotated[dict, Security(current_user, scopes=["items:read"])]):
    return {"owner": user["username"], "items": []}


@app.post("/items", status_code=201)
async def add_item(user: Annotated[dict, Security(current_user, scopes=["items:write"])]):
    return {"created_by": user["username"]}
```

Why each choice matters:

- **Pin the algorithm list** in `decode` (`algorithms=[...]`). Never accept `none` or whatever the token header claims.
- **Short access tokens** (5 to 15 minutes) limit damage from theft; **refresh tokens** live longer and should be stored server-side (a hash in a database) so they can be rotated and revoked. The example is stateless for brevity; production systems should rotate refresh tokens on each use and detect reuse.
- **Scopes** are coarse permissions inside the token. `Security(dep, scopes=[...])` is `Depends` plus scope metadata that `SecurityScopes` receives, and the scopes show up in the OpenAPI Authorize dialog.
- Store tokens in `HttpOnly`, `Secure`, `SameSite` cookies for browser apps when possible, because JavaScript-readable storage is exposed to XSS.

## API keys

**How it flows — authenticating an API key**

```mermaid
flowchart LR
  A["Request<br/>X-API-Key header"]:::input --> B["APIKeyHeader dependency<br/>reads the header"]:::step
  B --> C{"header present?"}:::logic
  C -->|no| D["401 Missing key"]:::warn
  C -->|yes| E["Hash the key<br/>look up the hash"]:::logic
  E --> F[("Key store<br/>hashed keys, owner, scopes")]:::data
  F --> G{"found and active?"}:::logic
  G -->|no| H["403 Invalid or revoked key"]:::warn
  G -->|yes| I["Client identity<br/>handler runs"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
An API key identifies a machine client rather than a user. Store only a hash of each key, compare in constant time, and make keys revocable.


For machine-to-machine access with simple needs, use `APIKeyHeader`. Compare in constant time and store only hashes of keys.

```python
import hmac
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Security
from fastapi.security import APIKeyHeader

app = FastAPI()
api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)
VALID_KEY = "demo-key-from-vault"


async def require_key(key: Annotated[str | None, Security(api_key_header)]) -> str:
    if not key or not hmac.compare_digest(key, VALID_KEY):
        raise HTTPException(status_code=401, detail="Invalid API key")
    return key


@app.get("/internal/stats", dependencies=[Depends(require_key)])
async def stats():
    return {"ok": True}
```

## CORS

**How it flows — a cross-origin request with preflight**

```mermaid
flowchart LR
  A["Browser page at app.example.com<br/>fetch to api.example.com with JSON"]:::input --> B{"simple request?"}:::logic
  B -->|no| C["Preflight<br/>OPTIONS with Origin and request headers"]:::step
  C --> D["CORSMiddleware checks<br/>allow_origins, methods, headers"]:::logic
  D -->|origin not allowed| E["No CORS headers<br/>browser blocks the call"]:::warn
  D -->|allowed| F["204 with Access-Control-Allow-*"]:::data
  F --> G["Browser sends the real request"]:::step
  B -->|yes| G
  G --> H["Response carries Allow-Origin<br/>JavaScript can read it"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
CORS is enforced by the browser, not the server: the server only declares which origins it trusts. A blocked call usually means the response lacked the right headers, not that the request failed.


Browsers block cross-origin JavaScript requests unless the server opts in with CORS headers. Add `CORSMiddleware` with explicit origins.

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://app.example.com"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
    max_age=600,
)
```

CORS protects browsers, not your API; non-browser clients ignore it. Do not combine `allow_origins=["*"]` with credentials (browsers reject it). Add middleware so CORS headers are present even on error responses, and remember that preflight `OPTIONS` requests must not require authentication.

## Entra ID (Azure AD) integration

In enterprise Azure environments, let Microsoft Entra ID authenticate users, and have your API only **validate** its access tokens.

```mermaid
flowchart LR
    User["User in SPA"] -->|"sign in, PKCE"| Entra["Entra ID"]
    Entra -->|"access token JWT"| User
    User -->|"Bearer token"| Api["FastAPI API"]
    Api -->|"fetch signing keys"| Jwks["Entra JWKS endpoint"]
    Api -->|"verify iss, aud, exp, scp or roles"| Api
```

Steps:

1. Register an app for the API in Entra ID; set an Application ID URI such as `api://<client-id>` and define scopes (delegated permissions) or app roles.
2. Register the client app (SPA or daemon) and grant it those permissions.
3. The client obtains a token with MSAL for scope `api://<client-id>/access_as_user`.
4. Your API downloads Entra's public keys (JWKS) and validates signature, issuer, audience, and expiry.

```python
from typing import Annotated

import jwt
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

TENANT_ID = "your-tenant-guid"
API_CLIENT_ID = "your-api-app-guid"
ISSUER = f"https://login.microsoftonline.com/{TENANT_ID}/v2.0"
JWKS_URL = f"https://login.microsoftonline.com/{TENANT_ID}/discovery/v2.0/keys"

jwks = PyJWKClient(JWKS_URL, cache_keys=True)
bearer = HTTPBearer()
app = FastAPI()


def entra_user(creds: Annotated[HTTPAuthorizationCredentials, Depends(bearer)]) -> dict:
    token = creds.credentials
    try:
        key = jwks.get_signing_key_from_jwt(token).key
        claims = jwt.decode(
            token, key, algorithms=["RS256"],
            audience=[API_CLIENT_ID, f"api://{API_CLIENT_ID}"], issuer=ISSUER,
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid token") from exc
    return claims


def require_scope(scope: str):
    def checker(claims: Annotated[dict, Depends(entra_user)]) -> dict:
        if scope not in claims.get("scp", "").split():
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Missing scope")
        return claims
    return checker


@app.get("/reports")
def reports(claims: Annotated[dict, Depends(require_scope("access_as_user"))]):
    return {"user": claims.get("preferred_username"), "oid": claims["oid"]}
```

Notes: delegated user tokens carry `scp`; application (client-credentials) tokens carry `roles`. Key on the `oid` or `sub` claim, not on email. The synchronous `PyJWKClient` performs network I/O, so use a `def` dependency (as above) or `run_in_threadpool`. Production setups can also use `fastapi-azure-auth` or put Azure App Service Authentication ("Easy Auth") in front of the app. For service-to-service calls inside Azure, use managed identities and `DefaultAzureCredential` rather than secrets.

## Best practices

- Terminate TLS everywhere; send tokens only over HTTPS.
- Load secrets from environment or Key Vault, never from source control.
- Validate `iss`, `aud`, `exp`, and algorithm on every token.
- Rate-limit login and refresh endpoints and log authentication failures.
- Apply least privilege: fine-grained scopes and roles.
- Return the same error for unknown user and wrong password.

## Common mistakes

- Using `jwt.decode` without `algorithms` or with `verify_signature` disabled.
- Putting sensitive data in the JWT payload.
- Long-lived access tokens with no revocation path.
- `allow_origins=["*"]` combined with credentials.
- Hashing with MD5, SHA-256, or any fast unsalted hash.
- Treating `401` and `403` as interchangeable.

## Going deeper

### Trying the token flow end to end

Using the password-flow app from this chapter, the form-encoded login and a protected call look like this (note `-d` sends `application/x-www-form-urlencoded`, which `OAuth2PasswordRequestForm` requires):

```bash
curl -s -X POST localhost:8000/token -d "username=ada&password=s3cret&scope=items:read"
```

```json
{"access_token":"eyJhbGciOiJIUzI1NiIs...","refresh_token":"eyJhbGciOiJIUzI1NiIs...","token_type":"bearer"}
```

```bash
curl -i localhost:8000/items
# HTTP/1.1 401 Unauthorized
# www-authenticate: Bearer
# {"detail":"Not authenticated"}

curl -s localhost:8000/items -H "Authorization: Bearer $TOKEN"
# {"owner":"ada","items":[]}

curl -s -X POST localhost:8000/items -H "Authorization: Bearer $READ_ONLY_TOKEN" -i
# HTTP/1.1 403 Forbidden
# www-authenticate: Bearer scope="items:write"
# {"detail":"Missing scope items:write"}
```

The same with `httpx`, including automatic bearer handling via a custom `Auth`:

```python
import httpx


class Bearer(httpx.Auth):
    def __init__(self, token: str): self.token = token
    def auth_flow(self, request):
        request.headers["Authorization"] = f"Bearer {self.token}"
        yield request


with httpx.Client(base_url="http://localhost:8000") as c:
    tok = c.post("/token", data={"username": "ada", "password": "s3cret"}).json()["access_token"]
    print(c.get("/items", auth=Bearer(tok)).json())
```

### Revocation, rate limiting, and security headers with Redis

Stateless JWTs cannot be revoked by themselves. Adding a `jti` (unique id) claim and a Redis deny-list that expires with the token solves logout and refresh-token reuse detection. A fixed-window counter protects the login endpoint.

```python
# hardening.py
import time
import uuid
from typing import Annotated

import jwt
import redis.asyncio as redis
from fastapi import Depends, FastAPI, HTTPException, Request
from starlette.middleware.base import BaseHTTPMiddleware

r = redis.from_url("redis://localhost:6379/0", decode_responses=True)
SECRET, ALG = "load-from-key-vault", "HS256"


def new_jti() -> str:
    return uuid.uuid4().hex


async def revoke(token: str) -> None:
    claims = jwt.decode(token, SECRET, algorithms=[ALG])
    ttl = max(1, int(claims["exp"] - time.time()))
    await r.set(f"revoked:{claims['jti']}", "1", ex=ttl)          # entry vanishes when the token would


async def not_revoked(token: str) -> dict:
    claims = jwt.decode(token, SECRET, algorithms=[ALG])
    if await r.exists(f"revoked:{claims['jti']}"):
        raise HTTPException(401, "Token revoked")
    return claims


async def login_limit(request: Request) -> None:
    key = f"rl:login:{request.client.host}:{int(time.time() // 60)}"
    count = await r.incr(key)
    if count == 1:
        await r.expire(key, 60)
    if count > 5:
        raise HTTPException(429, "Too many attempts", headers={"Retry-After": "60"})


class SecurityHeaders(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        resp = await call_next(request)
        resp.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
        resp.headers["X-Content-Type-Options"] = "nosniff"
        resp.headers["Referrer-Policy"] = "no-referrer"
        resp.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
        return resp


app = FastAPI()
app.add_middleware(SecurityHeaders)
# @app.post("/token", dependencies=[Depends(login_limit)])
```

Behind a proxy, `request.client.host` is the proxy address unless Uvicorn runs with `--proxy-headers --forwarded-allow-ips`; limit on the real client IP or on the username, not the proxy.

### Reference: security APIs and JWT claims

| API / claim | Meaning or usage |
|---|---|
| `OAuth2PasswordBearer(tokenUrl=, scopes=)` | Reads `Authorization: Bearer`; registers the password flow in OpenAPI |
| `OAuth2AuthorizationCodeBearer(authorizationUrl=, tokenUrl=)` | Documents the authorization-code flow for SPAs |
| `HTTPBearer` / `HTTPBasic` | Generic bearer extraction / basic auth credentials |
| `APIKeyHeader`, `APIKeyQuery`, `APIKeyCookie` | API key from header, query, or cookie |
| `auto_error=False` | Return `None` instead of 401 so you can offer several schemes |
| `SecurityScopes.scope_str` | Space-joined scopes required by the dependency chain |
| `Response.set_cookie(httponly=True, secure=True, samesite="strict")` | Safe cookie session |
| `jwt.decode(..., options={"require": ["exp","sub"]}, leeway=10)` | Require claims and tolerate small clock skew |
| `iss`, `aud`, `exp`, `nbf`, `iat`, `jti`, `sub` | Registered claims: issuer, audience, expiry, not-before, issued-at, id, subject |
| Entra `scp`, `roles`, `oid`, `tid`, `azp`, `ver` | Delegated scopes, app roles, object id, tenant id, client app id, token version |

### How it works internally

`OAuth2PasswordBearer.__call__(request)` is a dependency that reads `request.headers["Authorization"]`, splits scheme and credentials, and returns the token or raises `HTTPException(401, "Not authenticated", headers={"WWW-Authenticate": "Bearer"})`. When FastAPI builds the OpenAPI document it scans each route's dependency tree for instances of `SecurityBase` subclasses, adds their `model` to `components.securitySchemes`, and writes the `security` requirement (with scopes) on the operation; that is what lights up the Authorize button in Swagger UI. `Security()` is literally `Depends` with an extra `scopes` field, which `solve_dependencies` accumulates down the tree into `SecurityScopes`, and which also becomes part of the dependency cache key, so the same callable with different scopes is evaluated separately.

PyJWT's `decode` verifies in this order: parse header, check `alg` against your allow-list, verify signature with the key, then validate `exp`, `nbf`, `iat`, `aud`, `iss`. `PyJWKClient` fetches the JWKS document, picks the key whose `kid` matches the token header, and caches keys; Entra rotates keys periodically, so an unknown `kid` should trigger one refetch rather than a failure forever.

```mermaid
sequenceDiagram
    participant C as Client
    participant D as current_user dependency
    participant J as JWKS cache
    participant R as Redis
    C->>D: Authorization Bearer token
    D->>D: read header kid and alg
    D->>J: get key for kid
    J-->>D: public key (cached)
    D->>D: verify signature, exp, aud, iss
    D->>R: EXISTS revoked jti
    R-->>D: 0
    D-->>C: user claims injected into endpoint
```

### Production recipes

- **Entra ID client credentials (service to service)**: the caller obtains a token with `msal.ConfidentialClientApplication.acquire_token_for_client(scopes=["api://<api-id>/.default"])`, or with `DefaultAzureCredential().get_token("api://<api-id>/.default")` when running on a managed identity. Your API then authorizes on the `roles` claim (app roles) because these tokens carry no `scp`.
- **Async JWKS**: `PyJWKClient` blocks; either use a `def` dependency (threadpool), or fetch the JWKS with `httpx.AsyncClient` in `lifespan`, cache it in memory with a 1 hour TTL, and refresh on unknown `kid`.
- **Secrets**: `SECRET_KEY` in Azure Key Vault referenced from App Service settings (`@Microsoft.KeyVault(SecretUri=...)`); prefer asymmetric keys (RS256 or ES256) so verification services do not hold the signing key.
- **Easy Auth**: with App Service Authentication enabled, your app receives `X-MS-CLIENT-PRINCIPAL` headers; trust them only when the app is reachable exclusively through the platform front end.
- **Cookie sessions for browser UIs**: set the JWT in an `HttpOnly; Secure; SameSite=Lax` cookie and add a CSRF token (double-submit) for state-changing routes, since cookies are sent automatically.
- **Audit**: log `sub`, `oid`, route, status, and request id for every `401/403`; alert on spikes.

### Common errors and fixes

| Message | Cause | Fix |
|---|---|---|
| `{"detail":"Not authenticated"}` on every call | Missing or malformed `Authorization` header | Send `Authorization: Bearer <token>`; check proxies are not stripping it |
| `jwt.exceptions.ExpiredSignatureError: Signature has expired` | Short TTL or clock skew | Refresh the token; add `leeway=10` for skew |
| `jwt.exceptions.InvalidAudienceError: Audience doesn't match` | Token for another API or `aud` format differs (`api://id` versus plain id) | Accept both forms, or set `accessTokenAcceptedVersion` in the app manifest |
| `jwt.exceptions.InvalidAlgorithmError: The specified alg value is not allowed` | Token alg not in `algorithms=` | Fix the issuer settings; never widen to include `none` |
| `422 {"loc":["body","username"],"msg":"Field required"}` on `/token` | Sent JSON instead of form data | Use `-d` form fields or `data=` in httpx |
| Browser shows `blocked by CORS policy: No 'Access-Control-Allow-Origin'` on a 401 | Error response lacks headers because CORS middleware ordering or origin mismatch | Add `CORSMiddleware` last (outermost) and list the exact scheme, host, and port |
| `passlib` `AttributeError: module 'bcrypt' has no attribute '__about__'` | Old `passlib` with new `bcrypt` | Move to `pwdlib` (Argon2) |

### Senior interview angles

- **JWT versus server sessions**: JWTs scale statelessly but complicate revocation and size; sessions give instant revocation at the cost of a store lookup. Hybrid: short JWT plus Redis deny-list.
- **Where do scopes end and roles begin?** Scopes limit what a *client app* may do on a user's behalf; roles describe what a *principal* may do. Fine-grained resource ownership ("only my orders") belongs in the query (`WHERE owner_id = :sub`), not in the token.
- **IDOR / broken object-level authorization**: the number one API risk; show filtering by owner in SQL and returning `404` rather than `403` for foreign objects.
- **Timing and enumeration**: constant-time compare, uniform errors, hashing a dummy value for unknown users, and rate limits keyed by account plus IP.
- **Refresh token rotation**: issue a new refresh token per use, store a hash with a family id, and revoke the whole family when an old one is replayed.

## Key points
- Authentication is verifying identity; authorization is checking permissions; both are best done in dependencies.
- Store passwords only as Argon2id or bcrypt hashes and verify off the event loop.
- JWTs are signed, not encrypted; pin the algorithm and validate `exp`, `iss`, and `aud`.
- Use short access tokens plus rotated, revocable refresh tokens.
- `Security(dep, scopes=[...])` with `SecurityScopes` enforces OAuth2 scopes and documents them.
- API keys need constant-time comparison and hashed storage.
- CORS is a browser control; list explicit origins and never mix wildcard with credentials.
- With Entra ID the API validates tokens against the tenant JWKS and checks `scp` or `roles`.

## Quiz
Q: Which HTTP status should be returned for a valid token that lacks the required scope?
- [ ] 401
- [x] 403
- [ ] 404
Why: The caller is authenticated but not permitted, which is 403 Forbidden.

Q: Why must you pass `algorithms=[...]` when decoding a JWT?
- [x] To prevent attackers from choosing a weak or "none" algorithm via the token header
- [ ] To make decoding faster
- [ ] To encrypt the payload
Why: Pinning accepted algorithms stops algorithm-confusion attacks on signature verification.

Q: What does CORS protect?
- [ ] The server from non-browser clients
- [x] Browser users by restricting which origins may read cross-origin responses
- [ ] Passwords in the database
Why: CORS is enforced by browsers and does nothing to stop curl or server-side callers.

Q: When validating an Entra ID access token, which keys verify its signature?
- [ ] A shared secret copied into the client
- [x] The public signing keys published at the tenant's JWKS endpoint
- [ ] The user's password hash
Why: Entra signs with private keys and publishes the public keys for resource APIs to validate tokens.

Q: How can you support logout or revocation with otherwise stateless JWT access tokens?
- [ ] Delete the token from the server's JWKS endpoint
- [x] Give each token a jti and keep a deny-list (for example in Redis) that expires when the token does
- [ ] Shorten the signing key
Why: A small server-side deny-list keyed by jti makes individual tokens revocable without storing every valid session.

Q: An Entra ID token obtained with the client-credentials flow has no `scp` claim. Where do you authorize?
- [ ] The `preferred_username` claim
- [x] The `roles` claim containing app roles
- [ ] The password hash
Why: Application tokens have no delegated user scopes; permissions arrive as app roles in the roles claim.
