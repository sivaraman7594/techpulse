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
    U->>SPA: "Sign in"
    SPA->>IdP: "Authorize request + PKCE challenge"
    IdP->>U: "Authenticate (MFA)"
    IdP-->>SPA: "Authorization code"
    SPA->>IdP: "Exchange code + verifier"
    IdP-->>SPA: "Access token (JWT), ID token"
    SPA->>API: "Call with bearer token"
    API->>API: "Validate signature, issuer, audience, expiry, scopes"
```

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

## Trade-offs
- Security adds friction and latency (token checks, mTLS), so measure and automate rather than skip.
- Zero trust is a journey; adopt incrementally, starting with identity and critical assets.
- Fine-grained authorisation requires modelling effort; do not scatter ad hoc checks.
- Too many alerts cause fatigue; tune detection.
- Compliance (SOC 2, ISO 27001, HIPAA, PCI DSS) is not the same as security, but frameworks provide useful structure.

**Real-world example.** A healthcare SaaS uses Entra External ID with MFA and passkeys, a BFF that keeps tokens server-side, APIM validating JWTs, services authorising at object level with tenant checks and SQL row-level security, managed identities to reach Key Vault and Service Bus, private endpoints for data, secret scanning in CI, and a SIEM receiving audit logs. A leaked developer laptop credential reaches nothing because access is just-in-time and device-bound.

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
