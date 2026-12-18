<!-- part: FastAPI -->
# Security: OAuth2, JWT, and Entra ID
> Secure FastAPI by hashing passwords properly, issuing short-lived signed tokens, enforcing scopes through dependencies, locking down CORS, and delegating identity to Entra ID when you can.

## Authentication versus authorization

**Authentication** answers "who are you?" and **authorization** answers "what may you do?". In FastAPI both are expressed as dependencies that read the `Authorization` header, verify it, and either return a user or raise `401` (not authenticated) or `403` (authenticated but forbidden). FastAPI's `fastapi.security` module provides classes such as `OAuth2PasswordBearer`, `HTTPBearer`, `APIKeyHeader`, and `SecurityScopes` that also register the scheme in OpenAPI, so the `/docs` page gets an Authorize button.

## Password hashing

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
