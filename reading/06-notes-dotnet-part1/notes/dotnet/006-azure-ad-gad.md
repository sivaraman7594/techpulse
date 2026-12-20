<!-- part: Complete guides -->
# Azure AD + GAD
> From your notes · Token · updated 12 Feb 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Microsoft Entra ID (formerly Azure AD) issues JWT tokens over OAuth 2.0 and OpenID Connect. Access tokens authorize API calls, ID tokens prove who signed in, and refresh tokens get new ones.

```mermaid
sequenceDiagram
    participant U as User
    participant App as Client app
    participant E as Entra ID
    participant API as Protected API
    U->>App: Sign in
    App->>E: Authorization code request
    E-->>App: Code
    App->>E: Exchange code
    E-->>App: ID, access and refresh tokens
    App->>API: Bearer access token
    API-->>App: Protected data
```

### Key points
- **Access token** authorizes calls to an API; short-lived, and the client should treat it as opaque.
- **ID token** tells the client who the user is (authentication, OIDC).
- **Refresh token** obtains new access tokens without another sign-in.
- **JWT structure** has header, payload and signature, signed with RS256.
- **aud and iss** claims identify the intended API and the token issuer.
- **scp and roles** claims carry delegated scopes and app roles.
- **Authorization Code flow** is used for interactive apps; client credentials for daemons.
- **Validation** checks signature, issuer, audience and expiry, for example with Microsoft.Identity.Web.

### Quick example
```csharp
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddMicrosoftIdentityWebApi(builder.Configuration.GetSection("AzureAd"));

[Authorize]
[HttpGet("me")]
public IActionResult Me() => Ok(User.FindFirst("oid")?.Value);
// Returns the caller's object ID when a valid token is sent
```

> [!TIP]
> Never parse or rely on access tokens in the client. Only the API that is the audience should validate them.
<!-- visual:end -->

### Azure AD (Microsoft Entra ID) Tokens: Comprehensive Overview

Azure Active Directory (Azure AD), now rebranded as Microsoft Entra ID, is Microsoft's cloud-based identity and access management service. It provides authentication and authorization for applications, APIs, and users across cloud, hybrid, and on-premises environments. Tokens are central to this system, serving as secure, self-contained credentials that prove identity and grant access without repeated logins. They follow standards like OAuth 2.0 and OpenID Connect (OIDC), and are typically JSON Web Tokens (JWTs) containing claims (key-value pairs asserting user or app details).

Tokens enable scenarios like single sign-on (SSO), API security, and delegated access. There are three main types: access tokens (for authorization), ID tokens (for authentication), and refresh tokens (for token renewal). I'll cover each in depth, including structure, claims, acquisition, validation, security, and .NET integration with code samples. Note: While Azure AD is now Entra ID, documentation and APIs often still use "Azure AD" for compatibility.

#### 1. Access Tokens
Access tokens authorize a client (e.g., a web app or mobile app) to access protected resources like Microsoft Graph API or custom APIs on behalf of a user. They are short-lived (typically 60-90 minutes) to minimize risk if compromised. Access tokens are opaque to the client—treat them as black boxes and never parse them client-side.

##### Structure
Access tokens are JWTs with three base64-encoded parts separated by dots: **Header** (algorithm and metadata), **Payload** (claims), and **Signature** (for integrity verification).
- **Header Example** (decoded): `{"typ": "JWT", "alg": "RS256", "kid": "i6lGk3FZxhRcUbM63Kj7W9BP-852vRdU3tL0Lh32RGU"}`
- **Payload**: Contains claims (see below).
- **Signature**: Signed with RS256 (asymmetric) using public keys from Microsoft's metadata endpoints.
- Versions: v1.0 (for Entra-only apps) and v2.0 (for consumer accounts). v2.0 is recommended for new apps.

Sample v1.0 Access Token (truncated and redacted):
```
eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiIsIng1dCI6Imk2bEdrM0ZaenhSY1ViMkMzbkVRN3N5SEpsWSIsImtpZCI6Imk2bEdrM0ZaenhSY1ViMkMzbkVRN3N5SEpsWSJ9.eyJhdWQiOiJlZjFkYTlkNC1mZjc3LTRjM2UtYTAwNS04NDBjM2Y4MzA3NDUiLCJpc3MiOiJodHRwczovL3N0cy53aW5kb3dzLm5ldC9mYTE1ZDY5Mi1lOWM3LTQ0NjAtYTc0My0yOWYyOTUyMjIyOS8iLCJpYXQiOjE1MzcyMzMxMDYsIm5iZiI6MTUzNzIzMzEwNiwiZXhwIjoxNTM3MjM3MDA2LCJhY3IiOiIxIiwiYWlvIjoiQVhRQWkvOElBQUFBRm0rRS9RVEcrZ0ZuVnhMaldkdzhLKzYxQUdyU091TU1GNmViYU1qN1hPM0libUQzZkdtck95RCtOdlp5R24yVmFUL2tES1h3NE1JaHJnR1ZxNkJuOHdMWG9UMUxrSVorRnpRVmtKUFBMUU9WNEtjWHFTbENWUERTL0RpQ0RnRTIyMlRJbU12V05hRU1hVU9Uc0lHdlRRPT0iLCJhbXIiOlsid2lhIl0sImFwcGlkIjoiNzVkYmU3N2YtMTBhMy00ZTU5LTg1ZmQtOGMxMjc1NDRmMTdjIiwiYXBwaWRhY3IiOiIwIiwiZW1haWwiOiJBYmVMaUBtaWNyb3NvZnQuY29tIiwiZmFtaWx5X25hbWUiOiJMaW5jb2xuIiwiZ2l2ZW5fbmFtZSI6IkFiZSAoTVNGVCkiLCJpZHAiOiJodHRwczovL3N0cy53aW5kb3dzLm5ldC83MmY5ODhiZi04NmYxLTQxYWYtOTFhYi0yZDdjZDAxMjIyNDcvIiwiaXBhZGRyIjoiMjIyLjIyMi4yMjIuMjIiLCJuYW1lIjoiYWJlbGkiLCJvaWQiOiIwMjIyM2I2Yi1hYTFkLTQyZDQtOWVjMC0xYjJiYjkxOTQ0MzgiLCJyaCI6IkkiLCJzY3AiOiJ1c2VyX2ltcGVyc29uYXRpb24iLCJzdWIiOiJsM19yb0lTUVUyMjJiVUxTOXlpMmswWHBxcE9pTXo1SDNaQUNvMUdlWEEiLCJ0aWQiOiJmYTE1ZDY5Mi1lOWM3LTQ0NjAtYTc0My0yOWYyOTU2ZmQ0MjkiLCJ1bmlxdWVfbmFtZSI6ImFiZWxpQG1pY3Jvc29mdC5jb20iLCJ1dGkiOiJGVnNHeFlYSTMwLVR1aWt1dVVvRkFBIiwidmVyIjoiMS4wIn0.D3H6pMUtQnoJAGq6AHd
```

##### Claims
Claims are assertions about the token subject. Common ones include:
- `aud` (audience): Resource identifier (e.g., API's App ID URI).
- `iss` (issuer): e.g., `https://sts.windows.net/{tenant-id}/`.
- `iat` (issued at), `nbf` (not before), `exp` (expiration): Timestamps.
- `scp` (scopes): Permissions (e.g., `user_impersonation`).
- `sub` (subject): Unique user ID.
- User info: `name`, `email`, `oid` (object ID).
- v2.0-specific: `azp` (authorized party, client ID).

Full claims vary by version; v2.0 omits some user profile claims for privacy.

##### Acquiring Access Tokens
Use OAuth 2.0 flows via endpoints like `https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token`. Common flows:
- **Authorization Code Flow** (interactive, for web/mobile apps): User signs in, app gets code, exchanges for token.
- **Client Credentials Flow** (daemon apps): App authenticates itself.
- **On-Behalf-Of Flow**: For APIs calling other APIs.

Response example:
```json
{
  "access_token": "eyJ0eXAiOi...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "scope": "https://graph.microsoft.com/user.read"
}
```

##### Validation
Only the resource API validates access tokens (not clients). Steps:
1. Verify signature using public keys from OpenID metadata (e.g., `https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration`).
2. Check `iss`, `aud`, `exp`.
3. Use libraries like `Microsoft.IdentityModel.Tokens`.

In .NET, use `Microsoft.Identity.Web` for automatic validation.

##### Security and Best Practices
- Transmit over HTTPS.
- Short lifetimes reduce exposure.
- Validate strictly to prevent "confused deputy" attacks.
- Use CAE (Continuous Access Evaluation) for longer-lived tokens (up to 28 hours) in compliant scenarios.

#### 2. ID Tokens
ID tokens prove successful authentication and provide user profile info. They are sent in OIDC flows (e.g., alongside access tokens in hybrid flows). Unlike access tokens, they are for clients to consume directly.

##### Structure
JWT format, similar to access tokens. Versions: v1.0 and v2.0.

Sample v2.0 ID Token (truncated):
```
eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiIsImtpZCI6IjFMVE16YWtpaGlSbGFfOHoyQkVKVlhlV01xbyJ9.eyJ2ZXIiOiIyLjAiLCJpc3MiOiJodHRwczovL2xvZ2luLm1pY3Jvc29mdG9ubGluZS5jb20vOTEyMjA0MGQtNmM2Ny00YzViLWIxMTItMzZhMzA0YjY2ZGFkL3YyLjAiLCJzdWIiOiJBQUFBQUFBQUFBQUFBQUFBQUFBQUFJa3pxRlZyU2FTYUZIeTc4MmJidGFRIiwiYXVkIjoiNmNiMDQwMTgtYTNmNS00NmE3LWI5OTUtOTQwYzc4ZjVhZWYzIiwiZXhwIjoxNTM2MzYxNDExLCJpYXQiOjE1MzYyNzQ3MTEsIm5iZiI6MTUzNjI3NDcxMSwibmFtZSI6IkFiZSBMaW5jb2xuIiwicHJlZmVycmVkX3VzZXJuYW1lIjoiQWJlTGlAbWljcm9zb2Z0LmNvbSIsIm9pZCI6IjAwMDAwMDAwLTAwMDAtMDAwMC02NmYzLTMzMzJlY2E3ZWE4MSIsInRpZCI6IjkxMjIwNDBkLTZjNjctNGM1Yi1iMTEyLTM2YTMwNGI2NmRhZCIsIm5vbmNlIjoiMTIzNTIzIiwiYWlvIjoiRGYyVVZYTDFpeCFsTUNXTVNPSkJjRmF0emNHZnZGR2hqS3Y4cTVnMHg3MzJkUjVNQjVCaXN2R1FPN1lXQnlqZDhpUURMcSFlR2JJRGFreXA1bW5PcmNkcUhlWVNubHRlcFFtUnA2QUlaOGpZIn0.1AFWW-Ck5nROwSlltm7GzZvDwUkqvhSQpm55TQsmVo9Y59cLhRXpvB8n-55HCr9Z6G_31_UbeUkoz612I2j_Sm9FFShSDDjoaLQr54CreGIJvjtmS3EkK9a7SJBbcpL1MpUtlfygow39tFjY7EVNW9plWUvRrTgVk7lYLprvfzw-CIqw3gHC-T7IK_m_xkr08INERBtaecwhTeN4chPC4W3jdmw_lIxzC48YoQ0dB1L9-ImX98Egypfrlbm0IBL5spFzL6JDZIRRJOu8vecJvj1mq-IUhGt0MacxX8jdxYLP-KUu2d9MbNKpCKJuZ7p8gwTL5B7NlUdh_dmSviPWrw
```

##### Claims
Similar to access tokens, but focused on user identity:
- `sub`, `oid`, `name`, `preferred_username`.
- `nonce` (to prevent replay attacks).
- Authentication details: `amr` (methods, e.g., `["pwd"]`).
- Default lifetime: 1 hour.

##### Acquiring and Usage
Requested via `/authorize` endpoint with `scope=openid`. Used for:
- Signing users into apps.
- Extracting user claims for personalization.
- Hybrid flows (with access tokens).

Validation: Confidential clients (e.g., web servers) must validate; public clients (e.g., SPAs) should not.

#### 3. Refresh Tokens
Refresh tokens are long-lived (up to 90 days, but revocable) and used to obtain new access/ID tokens without re-authentication. They are encrypted and bound to the client/user.

##### How They Work
- Issued with access tokens in flows like auth code.
- Redeem via `/token` endpoint: Send refresh token to get new access/refresh pair.
- Replace old refresh token with the new one upon use.
- For SPAs: Fixed 24-hour lifetime due to browser security.

Response example:
```json
{
  "access_token": "eyJ0eXAiOi...",
  "refresh_token": "0.ARoA6Q0a... (opaque string)",
  "expires_in": 3600
}
```

##### Security
- Store securely (e.g., HttpOnly cookies).
- Revoked on password changes or admin actions.
- Best practice: Handle revocation by prompting re-auth.

#### Integration with .NET Applications
In ASP.NET Core, use `Microsoft.AspNetCore.Authentication.OpenIdConnect` and `Microsoft.Identity.Web` for Entra ID integration. Install via NuGet: `dotnet add package Microsoft.Identity.Web`.

##### Setup in Program.cs
```csharp
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Identity.Web;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddMicrosoftIdentityWebApiAuthentication(builder.Configuration)
    .EnableTokenAcquisitionToCallDownstreamApi()
    .AddInMemoryTokenCaches(); // For token caching

builder.Services.AddAuthorization();

var app = builder.Build();

app.UseAuthentication();
app.UseAuthorization();

app.Run();
```

appsettings.json:
```json
{
  "AzureAd": {
    "Instance": "https://login.microsoftonline.com/",
    "TenantId": "your-tenant-id",
    "ClientId": "your-client-id",
    "ClientSecret": "your-client-secret", // For confidential clients
    "Scopes": "api://your-api-id/.default"
  }
}
```

##### Acquiring Tokens (e.g., in a Controller)
Use `ITokenAcquisition` to get tokens:
```csharp
[ApiController]
[Route("api/[controller]")]
[Authorize]
public class WeatherForecastController : ControllerBase
{
    private readonly ITokenAcquisition _tokenAcquisition;

    public WeatherForecastController(ITokenAcquisition tokenAcquisition)
    {
        _tokenAcquisition = tokenAcquisition;
    }

    [HttpGet]
    public async Task<IActionResult> Get()
    {
        // Acquire access token for downstream API (e.g., Graph)
        string[] scopes = new[] { "https://graph.microsoft.com/User.Read" };
        string accessToken = await _tokenAcquisition.GetAccessTokenForUserAsync(scopes);

        // Use token in HttpClient
        var client = new HttpClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        var response = await client.GetAsync("https://graph.microsoft.com/v1.0/me");

        return Ok(await response.Content.ReadAsStringAsync());
    }
}
```

##### Validating Tokens
The middleware handles validation automatically. For custom:
```csharp
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;

// In a service
var handler = new JwtSecurityTokenHandler();
var validationParameters = new TokenValidationParameters
{
    ValidateIssuer = true,
    ValidIssuer = "https://login.microsoftonline.com/{tenant-id}/v2.0",
    ValidateAudience = true,
    ValidAudience = "your-audience",
    IssuerSigningKeyResolver = (token, securityToken, kid, parameters) =>
    {
        // Fetch keys from metadata
        var client = new HttpClient();
        var json = client.GetStringAsync("https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration").Result;
        // Parse and return keys
        return new List<SecurityKey> { /* resolved key */ };
    }
};

handler.ValidateToken("your-token", validationParameters, out var validatedToken);
```

For refresh tokens: Use the library to handle renewal silently.

#### Global AD: Understanding "Global AD" in Azure Context
Based on common terminology, "Global AD" likely refers to the **Global Administrator** role in Azure AD (Entra ID), a high-privilege built-in role for managing directory-wide features. This differs from on-premises Active Directory (AD DS), which Azure AD can hybrid-sync with via Microsoft Entra Connect.

##### Global Administrator Role
- **Permissions**: Full access to Entra ID admin features, including user/group management, app registrations, role assignments, and services like Microsoft 365, Exchange, SharePoint. Global Admins can elevate to manage Azure resources (e.g., via User Access Administrator).
- **vs. Owner Role**: Owner is an Azure RBAC role for resource management (e.g., VMs, storage). Global Admin is directory-level and can impact tokens by managing apps that issue/validate them.
- **Best Practices**: Limit to 2-5 users; use separate admin accounts (not daily ones) to avoid compromise. Enable PIM (Privileged Identity Management) for just-in-time access.
- **Relation to Tokens**: Global Admins can register apps (which get client IDs for token flows), configure consents, and revoke tokens/sessions. They don't directly handle token issuance but control the ecosystem.

If "Global AD" means hybrid integration with on-premises AD:
- Use **Microsoft Entra Connect** to sync users/groups/passwords between on-premises AD and Entra ID. This enables seamless token-based auth across environments (e.g., SSO to cloud apps using on-prem credentials).
- Features: Password hash sync, pass-through auth, federation (e.g., with AD FS).
- Global Nature: Entra ID is inherently global, replicated across 30+ datacenters for high availability.

For troubleshooting: Use tools like jwt.ms to decode tokens (non-validating). If you meant something else by "global AD" (e.g., Azure AD B2C for global consumers), provide more details!
