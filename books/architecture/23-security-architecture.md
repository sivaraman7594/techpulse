<!-- part: Cloud and Operations -->
# Security Architecture
> Zero trust, strong identity and disciplined secrets management make security a property of the design rather than a perimeter bolted on afterwards.

## Security as architecture
Security decisions are hard to retrofit: trust boundaries, identity flows, data classification and key management shape the entire system. Architects should treat security as a quality attribute (Chapter 25) and design with a clear threat model. Core ideas:

- **Defence in depth:** multiple independent layers so one failure is not fatal.
- **Least privilege:** every identity and component gets only the access it needs, for only as long as it needs it.
- **Secure by default:** the safe option is the default.
- **Assume breach:** design to limit blast radius and detect intrusion quickly.
- **Minimise attack surface:** expose less, run less, store less.
- **Fail securely:** errors deny access rather than grant it.

## Zero trust
The traditional model, a hardened perimeter with a trusted internal network, fails when attackers get inside once (stolen credentials, compromised laptops) and then move laterally, and when workloads run across clouds and remote users. **Zero trust** states: never trust, always verify. No request is trusted merely because of its network location.

Principles (NIST SP 800-207 and Microsoft's model):
1. **Verify explicitly:** authenticate and authorise using all signals: identity, device health, location, service, data sensitivity, risk.
2. **Use least-privilege access:** just-in-time and just-enough access, risk-based adaptive policies.
3. **Assume breach:** segment, encrypt everywhere, monitor and respond.

```mermaid
flowchart LR
    R["Request"] --> PEP["Policy enforcement point"]
    PEP --> PDP["Policy decision: identity, device, risk"]
    PDP -- "allow" --> RES["Resource"]
    PDP -- "deny or step-up" --> X["Blocked or MFA challenge"]
```

In practice this means: strong identity for users and workloads; device compliance checks; **micro-segmentation** and private networking; mutual TLS between services; short-lived tokens; continuous logging and analytics. It does not mean "no networks"; networks remain a defence layer, just never the sole one.

## Identity architecture
Identity is the new perimeter. Distinguish:
- **Authentication (AuthN):** who are you?
- **Authorisation (AuthZ):** what may you do?

**Protocols:** use standards, never invent your own.
- **OAuth 2.0** is a delegation framework issuing access tokens. **OpenID Connect (OIDC)** adds an identity layer on top (ID token). **SAML** persists in legacy enterprise SSO.
- **Authorization Code flow with PKCE** is the standard for browser, mobile and single-page apps. **Client credentials** is for service-to-service. Avoid the implicit and password flows (deprecated).
- Use a mature identity provider: Microsoft Entra ID (workforce) and Entra External ID (customers), Auth0, Keycloak, Okta. Do not store passwords yourself unless there is no alternative.
- **Passkeys (WebAuthn/FIDO2)** and multi-factor authentication resist phishing; prefer them to passwords and SMS codes.

```mermaid
sequenceDiagram
    participant U as User
    participant SPA as Browser app
    participant IdP as Identity provider
    participant API as Orders API
    U->>SPA: Sign in
    SPA->>IdP: Authorize request + PKCE challenge
    IdP->>U: Authenticate (MFA)
    IdP-->>SPA: Authorization code
    SPA->>IdP: Exchange code + verifier
    IdP-->>SPA: Access token (JWT), ID token
    SPA->>API: Call with bearer token
    API->>API: Validate signature, issuer, audience, expiry, scopes
```

**How it flows — validating a bearer token and authorising an object**

```mermaid
flowchart LR
  RQ["Request<br/>Authorization: Bearer JWT"]:::input --> SG{"Signature valid?<br/>RS256, IdP signing key"}:::logic
  SG -->|no| E401["401 Unauthorized"]:::warn
  SG -->|yes| CL{"iss, aud, exp<br/>all correct?"}:::logic
  CL -->|no| E401
  CL -->|yes| SC{"Scope present?<br/>orders.read"}:::logic
  SC -->|no| E403["403 Forbidden"]:::warn
  SC -->|yes| OB[("Load order<br/>from owning service")]:::data
  OB --> TN{"order.tenant = token tid?"}:::logic
  TN -->|no| E404["404 Not Found<br/>hides existence"]:::warn
  TN -->|yes| OK["200 with order"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Each check answers a different question: is the token genuine, is it meant for this API, may the caller do this kind of action, and may they touch this specific object. Failing any check denies access, which is failing securely.

**Token handling:** validate signature, `iss`, `aud`, `exp` and scopes or roles on every request; keep access tokens short-lived (minutes) with refresh tokens protected and rotated; do not put sensitive data in JWTs because they are only signed, not encrypted; store tokens safely (prefer a BFF holding tokens server-side with an HTTP-only cookie for browser apps).

**Authorisation models:** RBAC (roles), ABAC (attributes and policies), ReBAC (relationships, as in Zanzibar-style systems such as OpenFGA), and resource-based checks ("can this user edit *this* document?"). Enforce authorisation in the service that owns the data, not only at the gateway, and check object-level access to prevent broken object-level authorisation (BOLA), the top API risk in the OWASP API Security list.

```csharp
[Authorize(Policy = "CanApproveOrders")]
[HttpPost("{id}/approve")]
public async Task<IActionResult> Approve(Guid id)
{
    var order = await _repo.GetAsync(id);
    if (order.TenantId != User.GetTenantId()) return NotFound();   // object-level check
    ...
}
```

**Workload identity:** services get identities too. Use **managed identities** in Azure, workload identity federation for CI/CD and Kubernetes, and mutual TLS or SPIFFE identities in meshes. Prefer these to long-lived shared secrets. For multi-tenant systems, carry the tenant in the identity and enforce isolation everywhere, including row-level security.

## Secrets management
A secret is any credential: passwords, API keys, connection strings, certificates, signing keys.

**Rules:**
1. **Never commit secrets** to source control; scan repositories (GitHub secret scanning, gitleaks) and rotate anything that leaks.
2. **Prefer no secret at all:** managed identities and federated credentials eliminate whole classes.
3. **Central store:** Azure Key Vault, AWS Secrets Manager, HashiCorp Vault. Access via identity, with audit logs.
4. **Inject at runtime** through environment variables from the platform, Key Vault references or a sidecar, not baked into images or config files.
5. **Rotate** regularly and automatically; design apps to reload secrets (options monitor, Chapter 10) and to support two valid secrets during rotation.
6. **Scope narrowly:** one secret per purpose and consumer; short-lived dynamic credentials (Vault database secrets) where possible.
7. **Protect keys:** use HSM-backed keys for signing and encryption; keep key material out of applications by calling the vault's crypto operations.
8. **Separate by environment:** production secrets are inaccessible from dev and CI test stages.

```python
import os
from azure.identity import DefaultAzureCredential
from azure.keyvault.secrets import SecretClient

client = SecretClient(os.environ["VAULT_URL"], DefaultAzureCredential())
api_key = client.get_secret("partner-api-key").value     # fetched at runtime
```

## Data protection and application security
- **Encryption in transit:** TLS 1.2 or higher everywhere, including internal traffic; HSTS; mutual TLS for services.
- **Encryption at rest:** platform-managed keys by default, customer-managed keys where compliance requires; field-level encryption for highly sensitive data.
- **Data classification and minimisation:** know where personal and regulated data lives; do not collect or log what you do not need; plan retention and deletion for GDPR-style obligations.
- **Input validation and output encoding** against injection and XSS; parameterised queries always.
- **Secure software supply chain:** pin and scan dependencies (Dependabot, SCA), generate SBOMs, sign artifacts, use minimal base images, and protect CI/CD (least-privilege pipelines, OIDC rather than stored keys).
- **Threat modelling:** use STRIDE (spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege) on data-flow diagrams early and when designs change.
- **OWASP resources:** Top 10 for web apps, API Security Top 10, and ASVS for verification requirements.
- **Network controls:** private endpoints, segmentation, WAF at the edge, egress filtering, DDoS protection.
- **Logging and detection:** centralise security logs; alert on anomalies; practise incident response.

```mermaid
flowchart TD
    I["Internet"] --> W["WAF and DDoS protection"]
    W --> G["API gateway: token validation"]
    G --> S["Service: authorisation and validation"]
    S --> D[("Data: encryption and row-level security")]
    S -.-> V["Key Vault via managed identity"]
```

Each layer assumes the previous one could fail.

**How it flows — a request through defence in depth**

```mermaid
flowchart LR
  A["Attacker or user<br/>request from internet"]:::input --> W{"WAF and DDoS<br/>malicious pattern?"}:::logic
  W -->|yes| B1["Blocked at edge"]:::warn
  W -->|no| G{"Gateway<br/>token valid, rate ok?"}:::logic
  G -->|no| B2["401 or 429"]:::warn
  G -->|yes| S{"Service<br/>validates input, checks tenant"}:::logic
  S -->|no| B3["400 or 404"]:::warn
  S -->|yes| D[("Database<br/>row-level security filter")]:::data
  D --> R["Only the caller's rows<br/>returned"]:::output
  S -.->|managed identity| KV["Key Vault<br/>secrets fetched at runtime"]:::step
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Four independent layers each get a chance to stop the request. Even if the service forgets a tenant filter, the database policy still limits which rows come back.

## Trade-offs
- Security adds friction and latency (token checks, mTLS), so measure and automate rather than skip.
- Zero trust is a journey; adopt incrementally, starting with identity and critical assets.
- Fine-grained authorisation requires modelling effort; do not scatter ad hoc checks.
- Too many alerts cause fatigue; tune detection.
- Compliance (SOC 2, ISO 27001, HIPAA, PCI DSS) is not the same as security, but frameworks provide useful structure.

**Real-world example.** A healthcare SaaS uses Entra External ID with MFA and passkeys, a BFF that keeps tokens server-side, APIM validating JWTs, services authorising at object level with tenant checks and SQL row-level security, managed identities to reach Key Vault and Service Bus, private endpoints for data, secret scanning in CI, and a SIEM receiving audit logs. A leaked developer laptop credential reaches nothing because access is just-in-time and device-bound.

## Going deeper

### Full token validation in FastAPI
The chapter says to validate signature, issuer, audience, expiry and scope. This is what that looks like in a dependency, using the identity provider's published signing keys.

```python
import jwt                                   # PyJWT
from jwt import PyJWKClient
from fastapi import Depends, HTTPException, Security
from fastapi.security import HTTPBearer

TENANT = "11111111-2222-3333-4444-555555555555"
ISSUER = f"https://login.microsoftonline.com/{TENANT}/v2.0"
AUDIENCE = "api://orders"
jwks = PyJWKClient(f"https://login.microsoftonline.com/{TENANT}/discovery/v2.0/keys", cache_keys=True)
bearer = HTTPBearer(auto_error=False)

def current_user(creds=Security(bearer)) -> dict:
    if creds is None:
        raise HTTPException(401, "Missing token", headers={"WWW-Authenticate": "Bearer"})
    try:
        key = jwks.get_signing_key_from_jwt(creds.credentials).key
        claims = jwt.decode(creds.credentials, key, algorithms=["RS256"],   # never accept "none" or HS256
                            audience=AUDIENCE, issuer=ISSUER,
                            options={"require": ["exp", "iat", "iss", "aud"]}, leeway=30)
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid token", headers={"WWW-Authenticate": "Bearer"})
    return claims

def require_scope(scope: str):
    def check(claims=Depends(current_user)):
        if scope not in claims.get("scp", "").split():
            raise HTTPException(403, "Insufficient scope")
        return claims
    return check

@app.get("/orders/{oid}")
async def get_order(oid: str, claims=Depends(require_scope("orders.read"))):
    order = await repo.get(oid)
    if order is None or order.tenant_id != claims["tid"]:     # object-level check, 404 not 403
        raise HTTPException(404)
    return order
```

Pinning `algorithms` prevents the classic algorithm-confusion attack, and returning 404 rather than 403 for another tenant's object avoids confirming that it exists.

### The .NET version, with resource-based authorisation
```csharp
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddMicrosoftIdentityWebApi(builder.Configuration.GetSection("AzureAd"));   // validates iss, aud, exp, signature

builder.Services.AddAuthorizationBuilder()
    .AddPolicy("CanApproveOrders", p => p.RequireAuthenticatedUser()
        .RequireClaim("scp", "orders.approve"));

public class OrderOwnerHandler : AuthorizationHandler<OperationAuthorizationRequirement, Order>
{
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext ctx,
        OperationAuthorizationRequirement req, Order order)
    {
        var tenant = ctx.User.FindFirstValue("tid");
        if (order.TenantId.ToString() == tenant
            && (req == Operations.Read || ctx.User.IsInRole("OrderManager")))
            ctx.Succeed(req);
        return Task.CompletedTask;
    }
}

app.MapPost("/orders/{id:guid}/approve", async (Guid id, IAuthorizationService authz,
    ClaimsPrincipal user, IOrderRepository repo) =>
{
    var order = await repo.GetAsync(id);
    if (order is null) return Results.NotFound();
    var result = await authz.AuthorizeAsync(user, order, Operations.Update);
    return result.Succeeded ? Results.Ok(await Approve(order)) : Results.NotFound();
}).RequireAuthorization("CanApproveOrders");
```

Policy answers "may this kind of caller do this kind of thing", the resource handler answers "may this caller do it to this object". You need both.

### Row-level security as the last layer
Even if application code forgets a tenant filter, the database can enforce it.

```sql
CREATE FUNCTION security.fn_tenant_filter(@TenantId uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS
RETURN SELECT 1 AS ok
       WHERE @TenantId = CAST(SESSION_CONTEXT(N'tenant_id') AS uniqueidentifier);

CREATE SECURITY POLICY security.OrdersPolicy
  ADD FILTER PREDICATE security.fn_tenant_filter(TenantId) ON dbo.Orders,
  ADD BLOCK  PREDICATE security.fn_tenant_filter(TenantId) ON dbo.Orders AFTER INSERT;
```

```csharp
// set per connection, before any query
await using var cmd = conn.CreateCommand();
cmd.CommandText = "EXEC sp_set_session_context @key=N'tenant_id', @value=@t, @read_only=1";
cmd.Parameters.AddWithValue("@t", tenantId);
await cmd.ExecuteNonQueryAsync();
```

`read_only = 1` stops later code from switching tenants. With connection pooling, set it every time a connection is taken from the pool.

### Secret rotation without downtime
Use two-secret rotation so consumers keep working while the credential changes:
1. Create secret version B in Key Vault while A is still valid at the provider.
2. Apps pick up the new version (Key Vault reference refresh, or an options monitor reloading every few minutes).
3. Verify traffic is using B (provider logs, last-used timestamps).
4. Revoke A.

**How it flows — two-secret rotation without downtime**

```mermaid
flowchart LR
  EX["Near-expiry event<br/>Event Grid, 30 days before"]:::input --> RF["Rotation function<br/>create secret B at provider"]:::step
  RF --> KV[("Key Vault<br/>version B stored, A still valid")]:::data
  KV --> AP["Apps reload<br/>Key Vault reference refresh"]:::step
  AP --> CH{"Provider logs show<br/>all traffic uses B?"}:::logic
  CH -->|no| WT["Wait and retry check<br/>do not revoke A"]:::warn
  WT --> CH
  CH -->|yes| RV["Revoke secret A<br/>at provider"]:::step
  RV --> DN["Rotation complete<br/>no downtime"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Both secrets are valid during the switch, so apps that have not reloaded yet keep working. The old secret is revoked only after the provider confirms nobody uses it.

```bash
az keyvault secret set --vault-name kv-orders-prod --name partner-api-key --value "$NEW" --expires 2027-03-31T00:00:00Z
az keyvault secret show --vault-name kv-orders-prod --name partner-api-key --query "attributes.expires"
# near-expiry event to Event Grid triggers a rotation function
az eventgrid event-subscription create --name kv-nearexpiry \
  --source-resource-id $(az keyvault show -n kv-orders-prod --query id -o tsv) \
  --endpoint-type azurefunction --endpoint $FUNC_ID --included-event-types Microsoft.KeyVault.SecretNearExpiry
```

```bicep
resource kv 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: 'kv-orders-${env}'
  location: location
  properties: {
    sku: { family: 'A', name: 'standard' }
    tenantId: tenant().tenantId
    enableRbacAuthorization: true
    enableSoftDelete: true
    enablePurgeProtection: true
    publicNetworkAccess: 'Disabled'
    networkAcls: { defaultAction: 'Deny', bypass: 'AzureServices' }
  }
}
```

### STRIDE applied to one flow
Flow: browser to BFF to API to SQL.

| Threat | Example | Mitigation |
|---|---|---|
| Spoofing | Stolen access token replayed | Short lifetime, PKCE, token binding or DPoP, BFF with HTTP-only SameSite cookie |
| Tampering | Modified order total in the request | Server computes totals, signature on webhooks (HMAC), TLS |
| Repudiation | Admin denies approving a refund | Append-only audit log with user id, correlation id and immutable storage |
| Information disclosure | Verbose errors leak stack traces; BOLA | Problem Details without internals, object-level checks, RLS |
| Denial of service | Expensive GraphQL query, login flood | Rate limits, query cost limits, WAF, autoscale caps |
| Elevation of privilege | Role claim edited client-side | Roles only from validated token; policy checks server-side |

### Failure scenarios, step by step
1. **Access token stolen from a browser SPA (XSS).** With tokens in localStorage the attacker has up to the token lifetime (an hour). With a BFF cookie that is HTTP-only, XSS can still make requests as the user but cannot exfiltrate the token. Detect via anomalous IP and revoke the refresh token and session.
2. **Secret committed to Git.** Treat it as compromised immediately: rotate first, then purge history (the secret remains in forks and clones), then add a push-protection rule. Deleting the commit is not a fix.
3. **Compromised CI pipeline.** Federated credentials scoped to one repo and environment, least-privilege deploy role (Contributor on one resource group, not subscription Owner), required reviewers on the `production` environment, and pinned third-party actions by commit SHA.
4. **Insider with broad database access.** Just-in-time access through Privileged Identity Management, approval and expiry, plus audit logs sent to a separate workspace they cannot edit.
5. **Customer reports seeing another tenant's data.** Look first for a missing tenant filter; RLS and the object-level check are what turn this from a breach into a blocked request.

### Choosing an authorisation model
| Model | Good for | Weakness |
|---|---|---|
| RBAC | Coarse job functions (Admin, Support) | Role explosion for fine-grained rules |
| ABAC / policy engine (OPA, Cedar) | Rules on attributes: region, amount, time | Policy testing and tooling effort |
| ReBAC (OpenFGA, Zanzibar style) | Sharing: "editor of this folder" | Needs a relationship store and consistency design |
| Resource-based in code | Owner checks | Scattered if no shared abstraction |

### Numbers and rules of thumb
- Access tokens: 5 to 15 minutes for high-risk APIs, up to 60 minutes otherwise (Entra defaults around 60 to 90 minutes); refresh tokens rotated on use.
- Key rotation: secrets 90 days or less; certificates 1 year or less with automated renewal; signing keys per provider policy.
- bcrypt/Argon2 work factor: tune hashing to about 250 ms on your hardware if you must store passwords.
- Run dependency scans on every build; fix critical vulnerabilities within days, not quarters.
- Soft delete and purge protection on Key Vault are cheap insurance against accidental or malicious deletion.

### Senior-interview angles
- "JWT or session cookie?" For browsers, a server-side session or BFF cookie is safer; JWTs fit service-to-service and mobile with short lifetimes. Revocation is the hard part of JWTs.
- "How do you stop BOLA?" Authorise every object access against the caller's identity in the owning service, use unguessable ids only as defence in depth, add tests that try cross-tenant ids.
- "What does zero trust change for the network team?" Private endpoints and segmentation remain, but access decisions move to identity and device; VPNs stop being a trust grant.
- "Client credentials versus managed identity?" Managed identity has no secret to manage; use client credentials with certificates or federated credentials only where managed identity is unavailable.

## Key points
- Design for defence in depth, least privilege and assume breach.
- Zero trust verifies every request using identity, device and risk, not network location.
- Use standard protocols (OIDC, OAuth 2.0 with PKCE) and a managed identity provider.
- Validate tokens fully and enforce object-level authorisation inside the owning service.
- Prefer managed or federated workload identities to stored secrets.
- Store remaining secrets in a vault, inject at runtime, rotate automatically and never commit them.
- Encrypt in transit and at rest, minimise data collected, and secure the supply chain.
- Use threat modelling (such as STRIDE) early in design.

## Quiz
Q: What does zero trust mean?
- [ ] Trust everything inside the firewall
- [x] Never trust based on network location; verify every request explicitly
- [ ] Disable all authentication

Why: Each request is authenticated, authorised and evaluated for risk regardless of origin.

Q: Which OAuth 2.0 flow is recommended for browser and mobile apps?
- [ ] Implicit flow
- [ ] Resource owner password flow
- [x] Authorization code flow with PKCE

Why: PKCE protects the code exchange for public clients; implicit and password flows are deprecated.

Q: What is the best way to handle a database credential for an Azure-hosted service?
- [x] Use managed identity so no stored credential is needed
- [ ] Commit it to the repository in an encrypted file with the key beside it
- [ ] Share one password across all environments

Why: Eliminating the secret removes the risk of leaking or rotating it.

Q: What does broken object-level authorisation (BOLA) refer to?
- [ ] Weak TLS ciphers
- [x] Users accessing objects belonging to others because the API does not check ownership per object
- [ ] Expired certificates

Why: Role checks alone are insufficient; each object access must be authorised.

Q: Why should JWT validation pin the accepted signing algorithms instead of trusting the token header?
- [ ] To make tokens smaller
- [x] To prevent algorithm-confusion attacks such as a token declaring "none" or a symmetric algorithm
- [ ] Because RS256 cannot be verified without a secret

Why: The token header is attacker-controlled, so the verifier must decide which algorithms are acceptable.

Q: A secret was committed to a Git repository and then deleted in the next commit. What must you do?
- [ ] Nothing, because it is no longer in the latest commit
- [x] Treat it as compromised: rotate it first, then clean history and add push protection
- [ ] Wait for the next scheduled rotation

Why: The value remains in history, clones and forks, so only rotation actually removes the risk.
