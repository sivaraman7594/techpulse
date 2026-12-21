<!-- part: Authentication, Tokens, JWT & OAuth -->
# Azure AD (Microsoft Entra ID) Tokens — Comprehensive Overview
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

<!-- examples:start -->
## More examples & practice

The note explains Entra ID token types and shows the basic setup. These examples add scope and role checks in the API, the client credentials flow, reading token claims, calling Graph the clean way and managing app registrations from the command line.

### Example 1 — Protecting API endpoints with scopes and app roles
The note says tokens carry `scp` (delegated scopes) and `roles` (app roles) but never shows how an API checks them. `Microsoft.Identity.Web` has an attribute for scopes, and normal role checks work for app roles.
```json
{
  "AzureAd": {
    "Instance": "https://login.microsoftonline.com/",
    "TenantId": "11111111-2222-3333-4444-555555555555",
    "ClientId": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    "Audience": "api://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"
  }
}
```
```csharp
using Microsoft.Identity.Web;
using Microsoft.Identity.Web.Resource;

builder.Services.AddMicrosoftIdentityWebApiAuthentication(builder.Configuration, "AzureAd");

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class InvoicesController : ControllerBase
{
    // A signed-in USER calls this: token must contain scp = "Invoices.Read"
    [HttpGet]
    [RequiredScope("Invoices.Read")]
    public IActionResult List() => Ok(new[] { "INV-1", "INV-2" });

    // A DAEMON app calls this: token must contain roles = ["Invoices.Admin"]
    [HttpDelete("{id}")]
    [Authorize(Roles = "Invoices.Admin")]
    public IActionResult Delete(string id) => NoContent();
}
```
Result of calls:
```text
Token with scp "Invoices.Read"        GET    /api/invoices      -> 200 OK
Token with scp "Invoices.Write" only  GET    /api/invoices      -> 403 Forbidden
Token with roles ["Invoices.Admin"]   DELETE /api/invoices/INV-1 -> 204 No Content
User token without the role           DELETE /api/invoices/INV-1 -> 403 Forbidden
```
**Why it matters:** `scp` is for delegated access (a user using an app), while `roles` is for app permissions (no user). Choosing the right one in code and in the app registration is a common interview question.

> [!IMPORTANT]
> Check that the API's app registration has the scope or role defined under "Expose an API" or "App roles", and that the client has been granted it, or the claim will never appear in the token.

### Example 2 — Client credentials flow for a background service
The note names this flow for daemons. Here it is with MSAL (`Microsoft.Identity.Client`) and as the raw HTTP call underneath.
```csharp
using Microsoft.Identity.Client;

var app = ConfidentialClientApplicationBuilder
    .Create("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee")                 // client id of the daemon
    .WithClientSecret(Environment.GetEnvironmentVariable("CLIENT_SECRET"))
    .WithAuthority(new Uri("https://login.microsoftonline.com/11111111-2222-3333-4444-555555555555"))
    .Build();

// ".default" means: give me every application permission already granted to this app
var result = await app.AcquireTokenForClient(new[] { "api://orders-api-id/.default" })
                      .ExecuteAsync();

using var http = new HttpClient();
http.DefaultRequestHeaders.Authorization = new("Bearer", result.AccessToken);
var json = await http.GetStringAsync("https://orders.contoso.com/api/invoices");

Console.WriteLine($"Token expires: {result.ExpiresOn:u}");
```
```text
Token expires: 2026-12-20 10:42:17Z
```
The same request without a library:
```bash
curl -X POST "https://login.microsoftonline.com/<tenant-id>/oauth2/v2.0/token" \
  -d "grant_type=client_credentials" \
  -d "client_id=<client-id>" \
  -d "client_secret=<secret>" \
  -d "scope=api://orders-api-id/.default"
```
```json
{ "token_type": "Bearer", "expires_in": 3599, "access_token": "eyJ0eXAiOiJKV1Qi..." }
```
**Why it matters:** there is no user and no refresh token in this flow. MSAL caches the token and asks again when it expires, so call `AcquireTokenForClient` each time you need one.

> [!TIP]
> On Azure, prefer a managed identity (no secret to store or rotate). `DefaultAzureCredential` can get a token for an API scope without any secret in configuration.

### Example 3 — Inspecting the claims of a token (decode, not validate)
The note says tokens are JWTs with `aud`, `iss`, `scp`, `roles` and `oid`. This small tool shows what a real token contains, which helps when debugging a 401.
```csharp
using System.IdentityModel.Tokens.Jwt;

var jwt = new JwtSecurityTokenHandler().ReadJwtToken(args[0]);   // no signature check!

Console.WriteLine($"alg      : {jwt.Header.Alg}  kid: {jwt.Header.Kid}");
Console.WriteLine($"issuer   : {jwt.Issuer}");
Console.WriteLine($"audience : {string.Join(",", jwt.Audiences)}");
Console.WriteLine($"expires  : {jwt.ValidTo:u}  (expired: {jwt.ValidTo < DateTime.UtcNow})");

foreach (var name in new[] { "oid", "tid", "scp", "roles", "azp" })
{
    var values = jwt.Claims.Where(c => c.Type == name).Select(c => c.Value);
    Console.WriteLine($"{name,-8} : {string.Join(" ", values)}");
}
```
```text
alg      : RS256  kid: i6lGk3FZxhRcUbM63Kj7W9BP-852vRdU3tL0Lh32RGU
issuer   : https://login.microsoftonline.com/11111111-2222-3333-4444-555555555555/v2.0
audience : aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee
expires  : 2026-12-20 10:42:17Z  (expired: False)
oid      : 5d2c0b6e-3a41-4c8f-9a22-7a1e6f0c9b10
tid      : 11111111-2222-3333-4444-555555555555
scp      : Invoices.Read
roles    :
azp      : 99999999-8888-7777-6666-555555555555
```
**Why it matters:** most "invalid token" errors are a wrong `aud` (token was issued for another API) or a wrong `iss` (v1 vs v2 endpoint). Reading the claims shows which one at once.

> [!WARNING]
> Decoding is not validation. Anyone can create a token that decodes fine. Only the API middleware, which checks the signature, may trust the claims.

### Example 4 — Calling Microsoft Graph without `new HttpClient()`
The note's controller creates a new `HttpClient` per request and builds the header by hand. `Microsoft.Identity.Web` can acquire the token (on behalf of the user), cache it and call the API for you.
```json
{
  "AzureAd": { "Instance": "https://login.microsoftonline.com/", "TenantId": "...", "ClientId": "...", "ClientSecret": "..." },
  "Graph": {
    "BaseUrl": "https://graph.microsoft.com/v1.0/",
    "Scopes": [ "User.Read" ]
  }
}
```
```csharp
// Program.cs
builder.Services.AddMicrosoftIdentityWebApiAuthentication(builder.Configuration)
    .EnableTokenAcquisitionToCallDownstreamApi()
    .AddDownstreamApi("Graph", builder.Configuration.GetSection("Graph"))
    .AddInMemoryTokenCaches();

// Endpoint
app.MapGet("/profile", async (IDownstreamApi graph) =>
{
    var me = await graph.GetForUserAsync<GraphUser>("Graph",
        o => o.RelativePath = "me");
    return Results.Ok(me);
}).RequireAuthorization();

public record GraphUser(string DisplayName, string? Mail, string UserPrincipalName);
```
```json
{ "displayName": "Asha Kumar", "mail": "asha@contoso.com", "userPrincipalName": "asha@contoso.com" }
```
**Why it matters:** this is the On-Behalf-Of flow in three lines. The library exchanges the incoming access token for a Graph token, caches it per user and refreshes it, and `IHttpClientFactory` is used inside, so there is no socket problem.

> [!TIP]
> If the user must give extra consent, `GetForUserAsync` throws `MicrosoftIdentityWebChallengeUserException`. In a web app use `[AuthorizeForScopes]`; in an API return a 401 or 403 so the client app can ask again.

### Example 5 — Managing app registrations and finding Global Administrators with the Azure CLI
The "Global AD" part of the note describes the Global Administrator role and app registrations in words. Here are the commands an admin runs for the same tasks.
```bash
# 1. Register an API app and create its service principal
az ad app create --display-name "orders-api" --sign-in-audience AzureADMyOrg
# note the "appId" from the output, then:
az ad sp create --id <appId>

# 2. Create a client secret that expires in 6 months (store it in Key Vault!)
az ad app credential reset --id <appId> --append --years 0.5 --display-name "daemon-secret"

# 3. List the members of the Global Administrator role
#    (62e90394-... is the fixed role template id of Global Administrator)
az rest --method GET \
  --url "https://graph.microsoft.com/v1.0/directoryRoles/roleTemplateId=62e90394-69f5-4237-9190-012177145e10/members" \
  --query "value[].userPrincipalName" -o tsv
```
```text
admin1@contoso.com
breakglass@contoso.com
```
**Why it matters:** the note recommends keeping 2 to 5 Global Admins. A quick list like this is how you audit that number. Scripts also make app registration repeatable across dev, test and production tenants.

> [!IMPORTANT]
> Your own account needs enough directory permission to read role members (for example Directory Readers or an admin role). Prefer PIM so the Global Administrator role is only active when needed.

### Practice
1. A client app gets a token for Microsoft Graph and sends it to your own API. Why does your API reject it, and what is the fix?
   **Answer:** the `aud` claim is Graph, not your API. A token must be requested for your API's scope, for example `api://<api-client-id>/Invoices.Read`.
2. Which claim tells you whether a token came from a signed-in user or from a daemon using client credentials?
   **Answer:** a user token has `scp` (and user claims such as `name` or `preferred_username`). A daemon token has `roles` and no `scp`. The `idtyp` optional claim can also show `app`.
3. Write the attribute that allows an endpoint only for tokens that contain the scope `Invoices.Write`.
   **Answer:** `[RequiredScope("Invoices.Write")]` on the action or controller, together with `[Authorize]`.
<!-- examples:end -->
