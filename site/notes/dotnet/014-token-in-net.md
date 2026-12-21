<!-- part: Authentication, Tokens, JWT & OAuth -->
# Security Tokens in .NET Applications — JWT, Validation & Authorization Overview
> From your notes · Token · updated 12 Feb 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Tokens are signed, self-contained strings (usually JWTs) that carry claims, so an API can authenticate requests statelessly. The server issues and signs; the client sends; the API validates.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Auth server
    participant A as API
    C->>S: Login credentials
    S-->>C: Signed JWT
    C->>A: Authorization Bearer JWT
    A->>A: Validate signature and expiry
    A-->>C: 200 or 401
```

### Key points
- **JWT** has three dot-separated parts: header, payload and signature.
- **Claims** in the payload hold user ID, roles and expiry.
- **Bearer token** is sent in the Authorization header.
- **Issuance** creates and signs the token after login.
- **Validation** checks signature, issuer, audience and lifetime.
- **Refresh tokens** renew access without logging in again.
- **JwtBearer package** validates tokens in ASP.NET Core.
- **Other types** include SAML and OAuth tokens.

### Quick example
```csharp
var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret)); // 32+ bytes
var token = new JwtSecurityToken(
    issuer: "myapp", audience: "myapi",
    claims: new[] { new Claim(ClaimTypes.Name, "alice") },
    expires: DateTime.UtcNow.AddMinutes(15),
    signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
var jwt = new JwtSecurityTokenHandler().WriteToken(token);
// jwt looks like xxxxx.yyyyy.zzzzz
```

> [!TIP]
> Keep the signing key in configuration or a vault, never in source code, and keep access tokens short-lived.
<!-- visual:end -->

### Understanding Tokens in .NET Applications

In .NET applications, "tokens" typically refer to security tokens used for authentication and authorization. These are compact, self-contained pieces of information that verify a user's identity and permissions without needing to query a database on every request. The most common type in modern .NET apps (especially ASP.NET Core) is JSON Web Tokens (JWT), which are widely used in APIs, web apps, and microservices for stateless authentication.

Tokens help in scenarios like:
- Securing RESTful APIs.
- Single Sign-On (SSO) across services.
- Handling mobile or SPA (Single Page Application) authentication.
- OAuth 2.0 and OpenID Connect flows.

This response provides an in-depth overview, including concepts, implementation details, security best practices, and code samples. I'll focus on ASP.NET Core, as it's the current standard for .NET web development. If you meant something else (e.g., string tokens in parsing or access tokens in Azure AD), clarify for more tailored info.

#### 1. Core Concepts of Tokens in .NET
- **What is a Token?**
  A token is a string (often encoded) that represents claims about a user or entity. It's issued by an authentication server and validated by the application. Unlike session-based auth (which stores state on the server), tokens are stateless—everything needed for validation is in the token itself.

- **Types of Tokens in .NET:**
  - **Bearer Tokens:** Simple strings passed in HTTP headers (e.g., `Authorization: Bearer <token>`). JWTs are often used as bearer tokens.
  - **JSON Web Tokens (JWT):** Standardized (RFC 7519) tokens with three parts: Header (algorithm/metadata), Payload (claims like user ID, roles, expiration), and Signature (for integrity). Encoded as `xxxxx.yyyyy.zzzzz`.
  - **SAML Tokens:** XML-based, used in enterprise scenarios (e.g., with ADFS).
  - **OAuth Tokens:** Access/refresh tokens from OAuth flows, often JWT-formatted.
  - **Custom Tokens:** .NET allows creating custom security tokens via `System.IdentityModel.Tokens`.

- **How Tokens Work in .NET:**
  1. **Issuance:** User logs in (e.g., via username/password). Server generates a token with claims and signs it.
  2. **Transmission:** Client sends the token in requests (usually in Authorization header).
  3. **Validation:** Server verifies signature, checks expiration, and extracts claims to authorize actions.
  4. **Refresh:** For long-lived sessions, use refresh tokens to get new access tokens without re-login.

- **Key .NET Libraries:**
  - `Microsoft.AspNetCore.Authentication.JwtBearer`: For validating JWTs in ASP.NET Core.
  - `System.IdentityModel.Tokens.Jwt`: For creating/validating JWTs.
  - `Microsoft.Identity.Web`: For Azure AD integration.
  - NuGet packages: Install via `dotnet add package Microsoft.AspNetCore.Authentication.JwtBearer` and `System.IdentityModel.Tokens.Jwt`.

#### 2. In-Depth Implementation: JWT Authentication in ASP.NET Core
Let's dive into building a secure JWT-based auth system. Assume a web API project created with `dotnet new webapi`.

##### Step 1: Project Setup
- Create a new ASP.NET Core project: `dotnet new webapi -n JwtAuthDemo`.
- Add necessary packages:
  ```
  dotnet add package Microsoft.AspNetCore.Authentication.JwtBearer
  dotnet add package System.IdentityModel.Tokens.Jwt
  ```

##### Step 2: Configure JWT in Program.cs (or Startup.cs in older versions)
In `Program.cs` (for .NET 6+ minimal hosting), add authentication services. Use a secret key for signing (in production, use certificates or key vaults like Azure Key Vault).

```csharp
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();

// Configure JWT Authentication
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,              // Validate the issuer (e.g., your API domain)
        ValidateAudience = true,            // Validate the audience (e.g., intended recipients)
        ValidateLifetime = true,            // Check expiration and not-before
        ValidateIssuerSigningKey = true,    // Validate the signing key
        ValidIssuer = "https://yourdomain.com",  // Replace with your issuer
        ValidAudience = "https://yourdomain.com", // Replace with your audience
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes("YourSuperSecretKeyAtLeast32CharsLong")), // Secret key (use env vars in prod)
        ClockSkew = TimeSpan.Zero           // No clock skew tolerance for security
    };
    options.Events = new JwtBearerEvents
    {
        OnAuthenticationFailed = context =>
        {
            // Log failures (e.g., invalid signature)
            Console.WriteLine("Authentication failed: " + context.Exception.Message);
            return Task.CompletedTask;
        },
        OnTokenValidated = context =>
        {
            // Custom validation logic (e.g., check if user is banned)
            return Task.CompletedTask;
        }
    };
});

builder.Services.AddAuthorization(); // Enable authorization policies

var app = builder.Build();

// Configure the HTTP request pipeline.
app.UseHttpsRedirection();
app.UseAuthentication(); // Must come before UseAuthorization
app.UseAuthorization();

app.MapControllers();

app.Run();
```

- **Key Parameters Explained:**
  - `ValidateIssuer`/`ValidateAudience`: Prevents tokens issued for other apps from being accepted.
  - `IssuerSigningKey`: Uses HMAC-SHA256 by default. For asymmetric signing (RSA/ECDSA), use `new RsaSecurityKey(rsaParams)`.
  - `ClockSkew`: Set to zero to avoid timing attacks.
  - Events: Hook into lifecycle for logging or custom logic.

##### Step 3: Generating a JWT (e.g., in a Login Endpoint)
Create a controller for authentication. This endpoint validates credentials and issues a token.

```csharp
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly string _secretKey = "YourSuperSecretKeyAtLeast32CharsLong"; // Match the one in Program.cs
    private readonly string _issuer = "https://yourdomain.com";
    private readonly string _audience = "https://yourdomain.com";

    [HttpPost("login")]
    public IActionResult Login([FromBody] LoginModel model)
    {
        // In real app, validate against DB or IdentityServer
        if (model.Username != "test" || model.Password != "password") // Dummy check
        {
            return Unauthorized("Invalid credentials");
        }

        // Create claims (user info)
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, model.Username), // Subject (user ID)
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()), // Unique token ID
            new Claim(ClaimTypes.Role, "Admin"), // Custom claims (e.g., roles)
            new Claim("CustomClaim", "Value") // Arbitrary claims
        };

        // Signing credentials
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_secretKey));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        // Token descriptor
        var token = new JwtSecurityToken(
            issuer: _issuer,
            audience: _audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(30), // Short expiration for access tokens
            signingCredentials: creds
        );

        // Write token as string
        var jwt = new JwtSecurityTokenHandler().WriteToken(token);

        return Ok(new { Token = jwt });
    }
}

public class LoginModel
{
    public string Username { get; set; }
    public string Password { get; set; }
}
```

- **Claims In-Depth:**
  - Standard: `Sub` (subject), `Iss` (issuer), `Aud` (audience), `Exp` (expiration), `Nbf` (not before), `Iat` (issued at), `Jti` (JWT ID to prevent replay).
  - Custom: Add roles or permissions. Avoid sensitive data (tokens are base64-encoded, not encrypted).
  - Expiration: Use short-lived access tokens (5-30 mins) and refresh tokens for renewal.

##### Step 4: Protecting Endpoints with Authorization
Use `[Authorize]` attribute on controllers or actions.

```csharp
[ApiController]
[Route("api/[controller]")]
[Authorize] // Requires valid token
public class ValuesController : ControllerBase
{
    [HttpGet]
    public IActionResult Get()
    {
        // Access claims from token
        var userName = User.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
        var roles = User.FindAll(ClaimTypes.Role).Select(c => c.Value);

        return Ok(new { Message = $"Hello, {userName}! Your roles: {string.Join(", ", roles)}" });
    }

    [HttpGet("admin")]
    [Authorize(Roles = "Admin")] // Role-based authorization
    public IActionResult AdminOnly()
    {
        return Ok("Admin access granted");
    }
}
```

- **Advanced Authorization:**
  - Policies: In `Program.cs`, add `builder.Services.AddAuthorization(options => { options.AddPolicy("RequireAdmin", policy => policy.RequireRole("Admin")); });`.
  - Then use `[Authorize(Policy = "RequireAdmin")]`.
  - Claims-based: `policy.RequireClaim("CustomClaim", "Value");`.

##### Step 5: Client-Side Usage (Example in .NET Client)
From a client app (e.g., console or Blazor), send the token:

```csharp
using System.Net.Http.Headers;
using System.Net.Http.Json;

var client = new HttpClient();
client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "your-jwt-token");

var response = await client.GetFromJsonAsync<object>("https://localhost:5001/api/values");
Console.WriteLine(response);
```

#### 3. Security Considerations and Best Practices
- **Common Attacks and Mitigations:**
  - **Replay Attacks:** Use `Jti` claim and store/track used tokens (or short expirations).
  - **XSS/CSRF:** Store tokens in HttpOnly cookies or secure storage (not localStorage for web apps).
  - **Signature Weaknesses:** Always validate signature; use strong algorithms (avoid "none").
  - **Token Leakage:** Transmit over HTTPS only. Log tokens minimally.
  - **Expiration and Refresh:** Implement refresh tokens (long-lived, stored securely). Revoke on logout.
  - **OWASP Recommendations:** Follow JWT best practices—avoid storing secrets in tokens, use token binding.

- **Performance:**
  - Validation is fast (O(1) time), but for high-traffic apps, cache signing keys.
  - Use asymmetric keys for scalability (public key for validation).

- **Advanced Topics:**
  - **Integration with Identity Providers:** Use IdentityServer4/Duende.IdentityServer for full OAuth/OpenID. Or Azure AD: Configure via `AddMicrosoftIdentityWebApi`.
  - **Token Encryption:** If claims need confidentiality, use JWE (JSON Web Encryption) via `EncryptedSecurityToken`.
  - **Custom Token Handlers:** Extend `JwtSecurityTokenHandler` for custom formats.
  - **Testing:** Use tools like Postman or jwt.io to decode/validate tokens.
  - **Migration from Sessions:** Tokens reduce server load but require client-side state management.

- **Potential Pitfalls:**
  - Weak secrets: Use at least 256-bit keys (generate via `Convert.ToBase64String(new byte[32])`).
  - Overloading Claims: Keep tokens small (<4KB) to avoid header size issues.
  - Clock Sync: If using distributed systems, ensure NTP sync to avoid expiration mismatches.

For production, store secrets in `appsettings.json` or environment variables, and consider logging with Serilog or App Insights.

If you need to run/test these samples or expand on a specific part (e.g., refresh tokens, Blazor integration), let me know!

<!-- examples:start -->
## More examples & practice

The note explains refresh tokens, policies, key handling and token contents in words. These examples show them in code, using minimal APIs on .NET 8.

### Example 1 — Strongly typed JWT settings, no hard-coded key
The note hard-codes the secret in `Program.cs` and again in the controller. Here the settings live in configuration and are shared by the token issuer and the validator.
```csharp
// JwtSettings.cs
public sealed class JwtSettings
{
    public const string Section = "Jwt";
    public string Issuer { get; init; } = "";
    public string Audience { get; init; } = "";
    public string Key { get; init; } = "";          // from user-secrets / env var / Key Vault
    public int AccessMinutes { get; init; } = 15;
}

// Program.cs
var jwt = builder.Configuration.GetSection(JwtSettings.Section).Get<JwtSettings>()!;
builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection(JwtSettings.Section));

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o => o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidIssuer = jwt.Issuer,
        ValidAudience = jwt.Audience,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
        ValidateIssuerSigningKey = true,
        ClockSkew = TimeSpan.FromSeconds(30)
    });
```
```bash
# Keep the key out of source control during development
dotnet user-secrets init
dotnet user-secrets set "Jwt:Key" "a-random-value-of-at-least-32-characters!"
# In production use an environment variable: Jwt__Key=...
```
**Why it matters:** One source of truth for issuer, audience and key means the issuing code and the validating code can never drift apart.

### Example 2 — Issuing an access token plus a refresh token
Access tokens are short-lived. A refresh token is a long random string stored on the server (hashed), so it can be revoked.
```csharp
public sealed class TokenService(IOptions<JwtSettings> options)
{
    private readonly JwtSettings _s = options.Value;

    public string CreateAccessToken(string userId, IEnumerable<string> roles)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, userId),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };
        claims.AddRange(roles.Select(r => new Claim(ClaimTypes.Role, r)));

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_s.Key));
        var token = new JwtSecurityToken(
            _s.Issuer, _s.Audience, claims,
            expires: DateTime.UtcNow.AddMinutes(_s.AccessMinutes),
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    // 64 random bytes. Store only a hash of this value in the database.
    public static string CreateRefreshToken() =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));

    public static string Hash(string refreshToken) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(refreshToken)));
}

app.MapPost("/auth/refresh", async (RefreshRequest req, TokenService tokens, AppDb db) =>
{
    var hash = TokenService.Hash(req.RefreshToken);
    var stored = await db.RefreshTokens.Include(r => r.User)
        .FirstOrDefaultAsync(r => r.TokenHash == hash && r.RevokedAt == null && r.ExpiresAt > DateTime.UtcNow);
    if (stored is null) return Results.Unauthorized();

    stored.RevokedAt = DateTime.UtcNow;                       // rotate: one use only
    var newRefresh = TokenService.CreateRefreshToken();
    db.RefreshTokens.Add(new RefreshToken(stored.UserId, TokenService.Hash(newRefresh), DateTime.UtcNow.AddDays(7)));
    await db.SaveChangesAsync();

    return Results.Ok(new { accessToken = tokens.CreateAccessToken(stored.UserId, ["User"]), refreshToken = newRefresh });
});
```
```json
{ "accessToken": "eyJhbGciOiJIUzI1NiIs...", "refreshToken": "q1w2e3...==" }
```
> [!TIP]
> Rotating the refresh token on every use lets you detect theft: if an already-revoked token is presented again, revoke the whole family.

### Example 3 — Policies and claims in minimal APIs
The note mentions policies in one line. This shows a role policy, a claim policy and a custom requirement, then how an endpoint reads the user.
```csharp
builder.Services.AddAuthorization(o =>
{
    o.AddPolicy("RequireAdmin", p => p.RequireRole("Admin"));
    o.AddPolicy("PremiumOnly", p => p.RequireClaim("plan", "premium", "enterprise"));
    o.AddPolicy("Adult", p => p.RequireAssertion(ctx =>
        int.TryParse(ctx.User.FindFirstValue("age"), out var age) && age >= 18));
});

app.MapGet("/me", (ClaimsPrincipal user) => new
{
    Id = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub"),
    Roles = user.FindAll(ClaimTypes.Role).Select(c => c.Value)
}).RequireAuthorization();

app.MapDelete("/users/{id}", (int id) => Results.NoContent())
   .RequireAuthorization("RequireAdmin");

app.MapGet("/reports", () => "premium report").RequireAuthorization("PremiumOnly");
```
```text
GET /me           (no token)          -> 401 Unauthorized
GET /me           (valid token)       -> 200 {"id":"alice","roles":["User"]}
DELETE /users/5   (role User)         -> 403 Forbidden
DELETE /users/5   (role Admin)        -> 204 No Content
```
**Why it matters:** 401 means "who are you?" and 403 means "I know you, but no". Policies keep that rule in one place instead of scattering role strings across controllers.

### Example 4 — A JWT is encoded, not encrypted
The note warns that tokens are only base64-encoded. This code reads the payload with no key at all, which shows why secrets must never go in claims.
```csharp
var jwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhbGljZSIsInJvbGUiOiJBZG1pbiJ9.signature";

var handler = new JwtSecurityTokenHandler();
JwtSecurityToken parsed = handler.ReadJwtToken(jwt);   // does NOT validate anything

Console.WriteLine(parsed.Header.Alg);
foreach (var c in parsed.Claims)
    Console.WriteLine($"{c.Type} = {c.Value}");
```
```text
HS256
sub = alice
role = Admin
```
> [!WARNING]
> `ReadJwtToken` only decodes. Anyone can do this, and a client could edit the payload. Only `ValidateToken` or the JwtBearer middleware proves the signature is genuine.

### Example 5 — Testing a protected endpoint with a test token
Instead of calling a login endpoint in tests, build a token with the same key and call the API in memory.
```csharp
public class SecureEndpointTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    [Fact]
    public async Task Me_returns_401_without_token_and_200_with_token()
    {
        var client = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/me")).StatusCode);

        var token = TestTokens.Create("alice", "User");   // same issuer, audience and key as test config
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var response = await client.GetAsync("/me");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}
```
**Why it matters:** Security rules are easy to break by accident, and a two-line test catches an endpoint that lost its `RequireAuthorization()`.

### Practice
1. Change the access token lifetime to 5 minutes using only configuration, with no code change.
   **Answer:** Set `Jwt__AccessMinutes=5` as an environment variable (or `"AccessMinutes": 5` in `appsettings.json`). `JwtSettings.AccessMinutes` is bound from the `Jwt` section.
2. A client sends an expired token. Which status code does JwtBearer return and which header explains why?
   **Answer:** 401 Unauthorized, with `WWW-Authenticate: Bearer error="invalid_token", error_description="The token expired at ..."`.
3. Write a policy that allows only users with a `department` claim equal to `finance`.
   **Answer:** `o.AddPolicy("Finance", p => p.RequireClaim("department", "finance"));` then `.RequireAuthorization("Finance")` on the endpoint.
<!-- examples:end -->
