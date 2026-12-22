<!-- part: Real-Time Scenarios & Challenges -->
# .NET Core Token Scenarios — 100 Questions on JWT, Refresh Tokens & Policies
> From your notes · Token · updated 17 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> One hundred token scenarios in eight sections: JWT generation, validation middleware, refresh tokens, authorization policies, attacks, microservices, SignalR and testing. Key idea: short-lived signed access tokens plus a controlled refresh lifecycle.

```mermaid
flowchart LR
    A["Token scenarios"] --> S1["JWT generation"]
    A --> S2["Validation middleware"]
    A --> S3["Refresh tokens"]
    A --> S4["Authorization policies"]
    A --> S5["Security and attacks"]
    A --> S6["Microservices"]
    A --> S7["SignalR"]
    A --> S8["Testing"]
```

```mermaid
stateDiagram-v2
    [*] --> Issued
    Issued --> Valid: signature and claims ok
    Valid --> Expired: lifetime ends
    Expired --> Refreshed: valid refresh token
    Refreshed --> Valid: new access token
    Expired --> LoggedOut: refresh invalid or revoked
    LoggedOut --> [*]
```

### Key points
- **Generation**: claims, SymmetricSecurityKey, SigningCredentials, then JwtSecurityToken.
- **Secret storage**: environment variables or Key Vault in production, never hardcoded.
- **Custom claims**: add UserId, Role and domain claims such as Department.
- **Lifetime**: access tokens 15 to 30 minutes; refresh tokens days.
- **Validation**: issuer, audience, lifetime and signing key checked by AddJwtBearer.
- **Refresh flow**: exchange a refresh token for a new pair and rotate.
- **Policies**: claims- and requirement-based authorization beyond roles.
- **Attacks**: token theft, replay and algorithm confusion need short lifetimes, HTTPS and strict validation.
- **Downstream calls**: forward or exchange tokens between microservices.
- **SignalR**: pass tokens through the query string for WebSockets.

### Quick example
```csharp
var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_config["Jwt:Key"]));
var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
var token = new JwtSecurityToken(
    issuer: _config["Jwt:Issuer"],
    audience: _config["Jwt:Audience"],
    claims: new[] { new Claim(ClaimTypes.Name, user.Username) },
    expires: DateTime.UtcNow.AddMinutes(15),
    signingCredentials: creds);
return new JwtSecurityTokenHandler().WriteToken(token); // eyJhbGciOi...
```

> [!TIP]
> Use UTC for expiry and keep the lifetime short; a JWT is signed, not encrypted, so never place secrets in its claims.
<!-- visual:end -->

Here is a comprehensive collection of 100 scenario-based questions and answers for handling tokens in **.NET Core (ASP.NET Core)**, covering generation, validation, advanced security, microservices architecture, and real-time failures.

---

### Section 1: JWT Generation & Configuration (Q1-Q15)

**1. Scenario: Generating a simple JWT upon user login.**
**Answer:** Use `System.IdentityModel.Tokens.Jwt`. Create claims, signing credentials, and write the token.
**Code:**
```csharp
var claims = new[] { new Claim(ClaimTypes.Name, user.Username) };
var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_config["Jwt:Key"]));
var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

var token = new JwtSecurityToken(
    issuer: _config["Jwt:Issuer"],
    audience: _config["Jwt:Audience"],
    claims: claims,
    expires: DateTime.Now.AddMinutes(30),
    signingCredentials: creds);

return new JwtSecurityTokenHandler().WriteToken(token);
```

**2. Scenario: Where to store the JWT Secret Key securely?**
**Answer:** Never hardcode. Use `appsettings.json` for development, but **Environment Variables** or **Azure Key Vault** for production.
**Code:**
```csharp
// Program.cs
builder.Services.AddAuthentication()
    .AddJwtBearer(options => {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]))
        };
    });
```

**3. Scenario: Adding custom claims (UserId, Role) to the token.**
**Code:**
```csharp
var claims = new List<Claim>
{
    new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
    new Claim(ClaimTypes.Role, user.Role),
    new Claim("Department", user.Department) // Custom claim
};
```

**4. Scenario: Token expiration time best practices.**
**Answer:** Access tokens should be short-lived (15-30 mins). Refresh tokens should be long-lived (7-30 days).
**Code:**
```csharp
expires: DateTime.UtcNow.AddMinutes(15) // Short lifespan
```

**5. Scenario: Using RSA instead of HMAC for signing (better for microservices).**
**Answer:** Use `RsaSecurityKey`. You can share the public key with other services without sharing the private key.
**Code:**
```csharp
using (RSA rsa = RSA.Create(2048))
{
    var signingCredentials = new SigningCredentials(new RsaSecurityKey(rsa), SecurityAlgorithms.RsaSha256);
    // Generate token...
}
```

**6. Scenario: Encrypting the JWT payload (JWE).**
**Answer:** Use `SecurityTokenDescriptor` with `EncryptingCredentials`.
**Code:**
```csharp
var descriptor = new SecurityTokenDescriptor
{
    Subject = new ClaimsIdentity(claims),
    Expires = DateTime.UtcNow.AddMinutes(30),
    SigningCredentials = signingCredentials,
    EncryptingCredentials = new EncryptingCredentials(
        new SymmetricSecurityKey(Encoding.UTF8.GetBytes(encryptionKey)), 
        SecurityAlgorithms.Aes256KW, 
        SecurityAlgorithms.Aes256CbcHmacSha512)
};
```

**7. Scenario: Setting the Issuer and Audience validation strictly.**
**Code:**
```csharp
options.TokenValidationParameters = new TokenValidationParameters
{
    ValidateIssuer = true,
    ValidateAudience = true,
    ValidIssuer = config["Jwt:Issuer"],
    ValidAudience = config["Jwt:Audience"]
};
```

**8. Scenario: Handling Clock Skew (server time differences).**
**Answer:** Default is 5 minutes. For strict security, reduce it.
**Code:**
```csharp
options.TokenValidationParameters.ClockSkew = TimeSpan.Zero;
```

**9. Scenario: Generating a Refresh Token.**
**Answer:** Use a cryptographically secure random string, store its hash in the database.
**Code:**
```csharp
var refreshToken = Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));
// Store: refreshToken, userId, expiryDate, isRevoked in DB
```

**10. Scenario: Mapping default Claim Types (Role, Name).**
**Answer:** JWT uses "role", ASP.NET uses `ClaimTypes.Role`. Clear the mapping if your JWT uses custom claim names.
**Code:**
```csharp
options.TokenValidationParameters.RoleClaimType = "role";
// or
JwtSecurityTokenHandler.DefaultMapInboundClaims = false;
```

**11. Scenario: Injecting `IConfiguration` vs `IOptions` for JWT settings.**
**Answer:** `IOptions<JwtSettings>` is preferred for the Options pattern.
**Code:**
```csharp
builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection("Jwt"));
// In Service:
public AuthService(IOptions<JwtSettings> options) { _settings = options.Value; }
```

**12. Scenario: Generating a token for a specific device (DeviceId claim).**
**Code:**
```csharp
claims.Add(new Claim("DeviceId", deviceId));
// Useful for invalidating tokens from specific devices later.
```

**13. Scenario: Limiting the number of active sessions (Max 3 devices).**
**Answer:** When issuing a new token, check DB for active refresh tokens count. If > 3, revoke the oldest.

**14. Scenario: Token contains sensitive data (PII). How to hide it?**
**Answer:** Don't put PII in the payload; it's Base64 encoded, not encrypted. Reference the User ID and fetch details from the DB, or use JWE (Encryption).

**15. Scenario: Creating a token that never expires (Service-to-Service).**
**Answer:** Omit `expires`. Use this only for internal APIs behind a firewall or API Keys.

---

### Section 2: Authentication Middleware & Validation (Q16-Q30)

**16. Scenario: Setting up JWT Bearer Authentication in Program.cs.**
**Code:**
```csharp
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options => {
        // Configuration...
    });
app.UseAuthentication();
app.UseAuthorization();
```

**17. Scenario: Accessing claims inside a Controller.**
**Code:**
```csharp
var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
var role = User.IsInRole("Admin");
```

**18. Scenario: Handling "401 Unauthorized" manually (Custom Response).**
**Answer:** Use `OnChallenge` event.
**Code:**
```csharp
options.Events = new JwtBearerEvents
{
    OnChallenge = async context => 
    {
        context.HandleResponse();
        context.Response.StatusCode = 401;
        await context.Response.WriteAsync("{\"error\": \"Unauthorized access\"}");
    }
};
```

**19. Scenario: Logging failed authentication attempts.**
**Answer:** Use `OnAuthenticationFailed` event.
**Code:**
```csharp
options.Events.OnAuthenticationFailed = context => 
{
    logger.LogError(context.Exception, "Auth Failed");
    return Task.CompletedTask;
};
```

**20. Scenario: Validating a token received via Query String (WebSocket scenario).**
**Code:**
```csharp
options.Events = new JwtBearerEvents
{
    OnMessageReceived = context => 
    {
        var accessToken = context.Request.Query["access_token"];
        if (!string.IsNullOrEmpty(accessToken))
            context.Token = accessToken;
        return Task.CompletedTask;
    }
};
```

**21. Scenario: Allowing multiple authentication schemes (Cookies + JWT).**
**Code:**
```csharp
builder.Services.AddAuthentication()
    .AddCookie()
    .AddJwtBearer();

// Controller
[Authorize(AuthenticationSchemes = "Cookies,JwtBearer")]
```

**22. Scenario: Dynamically resolving signing keys (Multi-tenant).**
**Answer:** Use `IssuerSigningKeyResolver` or `OnTokenValidated`.
**Code:**
```csharp
options.TokenValidationParameters.IssuerSigningKeyResolver = (token, securityToken, kid, parameters) => 
{
    // Fetch key from DB based on tenant/issuer
    return GetKeyForTenant(kid); 
};
```

**23. Scenario: What happens if the token signature is invalid?**
**Answer:** Middleware returns 401. The `OnAuthenticationFailed` event is triggered with `SecurityTokenInvalidSignatureException`.

**24. Scenario: Token Lifetime validation failing immediately after creation.**
**Answer:** Check `ClockSkew`. If servers are in different time zones, ensure `DateTime.UtcNow` is used consistently.

**25. Scenario: Reading token claims without validation (for logging/debugging).**
**Code:**
```csharp
var handler = new JwtSecurityTokenHandler();
var jwt = handler.ReadJwtToken(tokenString);
var claim = jwt.Claims.FirstOrDefault(c => c.Type == "sub");
```

**26. Scenario: Requiring Authentication globally for all endpoints.**
**Code:**
```csharp
builder.Services.AddAuthorization(options => 
{
    options.FallbackPolicy = new AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .Build();
});
```

**27. Scenario: Excluding specific endpoints (Health Checks) from authentication.**
**Code:**
```csharp
app.MapHealthChecks("/health").AllowAnonymous();
```

**28. Scenario: Custom middleware to extract token from custom header.**
**Code:**
```csharp
public async Task InvokeAsync(HttpContext context)
{
    if (context.Request.Headers.ContainsKey("X-Auth-Token"))
    {
        var token = context.Request.Headers["X-Auth-Token"];
        // Attach to context.Items or validate manually
    }
    await _next(context);
}
```

**29. Scenario: Handling `Bearer` prefix in Authorization header.**
**Answer:** JWT Middleware handles this automatically. If custom prefix is needed, modify `OnMessageReceived`.

**30. Scenario: Persisting token in `HttpContext` items.**
**Answer:** Inside `OnTokenValidated`, store the token for later use (e.g., downstream calls).
**Code:**
```csharp
context.HttpContext.Items["JwtToken"] = context.SecurityToken;
```

---

### Section 3: Refresh Tokens & Advanced Lifecycle (Q31-Q45)

**31. Scenario: Implementing the Refresh Token endpoint.**
**Answer:** Accept `token` and `refreshToken`. Validate refresh token against DB, ensure not expired/revoked. Issue new JWT + new Refresh Token.
**Code:**
```csharp
var storedToken = await _context.RefreshTokens.FirstOrDefaultAsync(r => r.Token == request.RefreshToken);
if (storedToken == null || storedToken.IsRevoked || storedToken.Expires < DateTime.UtcNow) 
    return Unauthorized();

// Generate new JWT
// Rotate Refresh Token (Optional: mark old as used/revoked)
```

**32. Scenario: Refresh Token Rotation (RTR). Why?**
**Answer:** It prevents replay attacks. Every time a refresh token is used, issue a new one and invalidate the old one.

**33. Scenario: Detecting Refresh Token Reuse Attack.**
**Answer:** If a user tries to use an old, revoked refresh token (which was presumably stolen), it implies a security breach. Revoke the whole chain (all tokens for that user).
**Code:**
```csharp
if (storedToken.IsRevoked) 
{
    // Revoke all user tokens
    await RevokeAllUserTokens(storedToken.UserId);
    throw new SecurityException("Potential token theft detected");
}
```

**34. Scenario: Revoking a Refresh Token (Logout).**
**Code:**
```csharp
var token = await _context.RefreshTokens.FindAsync(request.RefreshToken);
token.IsRevoked = true;
await _context.SaveChangesAsync();
```

**35. Scenario: Storing Refresh Tokens securely.**
**Answer:** Store the **Hash** of the token, not the plain text.
**Code:**
```csharp
var hashedToken = HashToken(refreshToken);
var dbEntry = new RefreshToken { TokenHash = hashedToken, ... };
```

**36. Scenario: Handling "Remember Me" functionality.**
**Answer:** Extend the expiration date of the Refresh Token based on the login checkbox.
**Code:**
```csharp
var expiryDays = request.RememberMe ? 30 : 1;
token.Expires = DateTime.UtcNow.AddDays(expiryDays);
```

**37. Scenario: Sliding Expiration with Refresh Tokens.**
**Answer:** Only issue a new access token if the user is active. If the refresh token is used, reset its expiration timer.

**38. Scenario: Invalidating all sessions for a user (Password Reset).**
**Answer:** Delete or flag `IsRevoked = true` for all refresh tokens associated with the UserId in the database.

**39. Scenario: Passing the new token back to the client.**
**Answer:** Return in a JSON body or HttpOnly Cookie. Prefer HttpOnly Cookie to prevent XSS.
**Code:**
```csharp
Response.Cookies.Append("refreshToken", newToken, new CookieOptions
{
    HttpOnly = true,
    Expires = DateTime.UtcNow.AddDays(7),
    Secure = true
});
```

**40. Scenario: Preventing Refresh Token sharing across domains.**
**Answer:** Set `SameSite=Strict` on the cookie containing the refresh token.

**41. Scenario: Refresh Token Family tracking.**
**Answer:** Store a `FamilyId` with tokens. If a token from an old family member is used, revoke the whole family.

**42. Scenario: Limiting Refresh Token usage count.**
**Answer:** Add `MaxUsageCount` to DB. Useful for one-time use tokens.

**43. Scenario: Handling database failure during token refresh.**
**Answer:** Return 500. Client should not retry indefinitely. Notify user to login again.

**44. Scenario: Refresh token expired vs invalid.**
**Answer:** `Expired` -> Normal flow, ask to login. `Invalid` -> Suspicious, log alert.

**45. Scenario: Token Binding (Binding token to User Agent/IP).**
**Code:**
```csharp
if (storedToken.UserAgent != Request.Headers.UserAgent)
{
    await RevokeAllUserTokens(userId);
    return Unauthorized();
}
```

---

### Section 4: Authorization & Policies (Q46-Q60)

**46. Scenario: Creating a Policy requiring "Admin" role.**
**Code:**
```csharp
builder.Services.AddAuthorization(options => 
{
    options.AddPolicy("RequireAdminRole", policy => policy.RequireRole("Admin"));
});

[Authorize(Policy = "RequireAdminRole")]
```

**47. Scenario: Policy based on a custom claim (e.g., "Department").**
**Code:**
```csharp
options.AddPolicy("HROnly", policy => policy.RequireClaim("Department", "HR"));
```

**48. Scenario: Creating a complex policy requirement (e.g., Age > 18).**
**Answer:** Implement `IAuthorizationRequirement` and `AuthorizationHandler`.
**Code:**
```csharp
public class AgeRequirement : IAuthorizationRequirement { public int MinimumAge { get; } public AgeRequirement(int age) => MinimumAge = age; }

public class AgeHandler : AuthorizationHandler<AgeRequirement>
{
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, AgeRequirement requirement)
    {
        var birthDateClaim = context.User.FindFirst("BirthDate");
        if (birthDateClaim != null)
        {
            var age = DateTime.Today.Year - DateTime.Parse(birthDateClaim.Value).Year;
            if (age >= requirement.MinimumAge) context.Succeed(requirement);
        }
        return Task.CompletedTask;
    }
}
```

**49. Scenario: Registering the custom handler.**
**Code:**
```csharp
builder.Services.AddSingleton<IAuthorizationHandler, AgeHandler>();
builder.Services.AddAuthorization(options => options.AddPolicy("Over18", policy => policy.Requirements.Add(new AgeRequirement(18))));
```

**50. Scenario: Authorizing based on resource data (e.g., Owner of document).**
**Answer:** Use Imperative Authorization in the controller.
**Code:**
```csharp
var result = await _authorizationService.AuthorizeAsync(User, document, "EditPolicy");
if (!result.Succeeded) return Forbid();
```

**51. Scenario: `AllowAnonymous` attribute overriding global auth.**
**Answer:** Works automatically if `[AllowAnonymous]` is placed on the action/controller.

**52. Scenario: Handling 403 Forbidden vs 401 Unauthorized.**
**Answer:** 401 = "Who are you?" (No valid token). 403 = "I know who you are, but you can't do this." (Policy failed).

**53. Scenario: Checking permissions in Razor Views.**
**Code:**
```html
@if (User.IsInRole("Admin")) { <a href="/admin">Admin Panel</a> }
```

**54. Scenario: Role hierarchy (Admin > Manager > User).**
**Answer:** Policies are better for this. `RequireRole("Admin", "Manager")`. Or custom logic in a handler.

**55. Scenario: Using `[Authorize]` at controller level, `[AllowAnonymous]` at action level.**
**Answer:** This allows specific actions (like Login/Register) to be public while the rest of the controller is protected.

**56. Scenario: Middleware redirection for 401.**
**Code:**
```csharp
builder.Services.ConfigureApplicationCookie(options => 
{
    options.LoginPath = "/Account/Login";
    options.AccessDeniedPath = "/Account/AccessDenied";
});
```

**57. Scenario: Permission-based authorization (Better than Role-based).**
**Answer:** Add claims like "Permission:EditPost". Check for that claim in the policy.
**Code:**
```csharp
options.AddPolicy("CanEditPost", policy => policy.RequireClaim("Permission", "EditPost"));
```

**58. Scenario: Testing policies in unit tests.**
**Answer:** Mock `IAuthorizationService` or construct `ClaimsPrincipal` manually and run the handler.

**59. Scenario: Setting default policy.**
**Code:**
```csharp
options.DefaultPolicy = new AuthorizationPolicyBuilder()
    .RequireAuthenticatedUser()
    .RequireClaim("TenantId")
    .Build();
```

**60. Scenario: Using Middleware to append Claims from DB.**
**Answer:** In `OnTokenValidated`, fetch user details from DB and add claims to the current principal identity.

---

### Section 5: Security, Attacks & Edge Cases (Q61-Q75)

**61. Scenario: Preventing XSS from stealing tokens.**
**Answer:** Store tokens in `HttpOnly` Cookies. Do not store in `localStorage`.

**62. Scenario: Preventing CSRF attacks when using Cookies.**
**Answer:** Use Anti-Forgery tokens or validate the `Referer`/`Origin` header. Since APIs are stateless, usually standard headers are enough.

**63. Scenario: Validating the "Signing Key" integrity.**
**Answer:** If `IssuerSigningKey` is missing or wrong, middleware throws `SecurityTokenInvalidSigningKeyException`.

**64. Scenario: Key Rollover strategy.**
**Answer:** Support multiple keys.
**Code:**
```csharp
options.TokenValidationParameters.IssuerSigningKeys = new List<SecurityKey> { oldKey, newKey };
// Issue new tokens with newKey, accept both during transition.
```

**65. Scenario: Handling Replay Attacks.**
**Answer:** Add a `jti` (JWT ID) claim. Store used `jti`s in Redis with TTL = Token Expiration. Reject if `jti` exists in Redis.

**66. Scenario: Protecting against brute force on Login endpoint.**
**Answer:** Implement Rate Limiting middleware (Asp.Net Core RateLimiting package).

**67. Scenario: CORS configuration for Tokens.**
**Code:**
```csharp
builder.Services.AddCors(options => 
{
    options.AddPolicy("AllowSpecificOrigin", builder => 
    {
        builder.WithOrigins("https://trusted.com")
               .AllowCredentials(); // Crucial for Cookies
    });
});
```

**68. Scenario: What if `nbf` (Not Before) claim is in the future?**
**Answer:** Middleware returns 401. Check server clocks.

**69. Scenario: Token Leaking via URL.**
**Answer:** Never put tokens in URL parameters (logs capture them). Use Headers or Cookies. Exception: SignalR/WebSocket handshake where Headers are often unsupported.

**70. Scenario: Handling "alg: none" attack.**
**Answer:** .NET Core validates algorithms strictly. Ensure `ValidateIssuerSigningKey = true` (Default).

**71. Scenario: Protecting the Login Endpoint.**
**Answer:** Enforce HTTPS. Use `RequireHttpsMetadata = true` in JWT options.

**72. Scenario: Sanitizing User Input in Claims.**
**Answer:** Ensure claim values don't contain special characters that might break token parsing, though .NET handles serialization.

**73. Scenario: Token Revocation Blacklist.**
**Answer:** Store revoked tokens in Redis. Check in `OnTokenValidated`.
**Code:**
```csharp
if (await redis.KeyExistsAsync($"blacklist_{context.SecurityToken.Id}"))
    context.Fail("Token Revoked");
```

**74. Scenario: Forwarding Token to Legacy System.**
**Answer:** Use `OnTokenValidated` to extract the token string and pass it via a custom header to a downstream internal service.

**75. Scenario: DDoS via heavy token validation logic.**
**Answer:** Keep validation logic fast. Avoid DB calls inside `OnTokenValidated` unless necessary or cached.

---

### Section 6: Microservices & Downstream Calls (Q76-Q85)

**76. Scenario: Passing the token from Gateway to Microservice.**
**Answer:** Gateway validates, forwards the token or claims.
**Code:**
```csharp
// In Gateway Controller
var token = HttpContext.GetTokenAsync("access_token").Result;
httpClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
```

**77. Scenario: Delegating Handler for automatic token forwarding.**
**Code:**
```csharp
public class TokenForwardingHandler : DelegatingHandler
{
    private readonly IHttpContextAccessor _httpContextAccessor;
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var token = await _httpContextAccessor.HttpContext.GetTokenAsync("access_token");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return await base.SendAsync(request, cancellationToken);
    }
}
```

**78. Scenario: Token Exchange (Trading ID Token for Access Token).**
**Answer:** Call the Token Endpoint with `grant_type=urn:ietf:params:oauth:grant-type:token-exchange`.

**79. Scenario: Machine-to-Machine Communication (Client Credentials).**
**Code:**
```csharp
// Get token from Auth Server (IdentityServer/Auth0)
var client = new HttpClient();
var response = await client.RequestClientCredentialsTokenAsync(new ClientCredentialsTokenRequest
{
    Address = "https://auth/connect/token",
    ClientId = "service_client",
    ClientSecret = "secret",
    Scope = "api1"
});
```

**80. Scenario: Propagating Context (Correlation ID + Token).**
**Answer:** Use Middleware to read Correlation ID from headers and add to downstream calls.

**81. Scenario: Centralized Authentication Server (IdentityServer/Duende).**
**Answer:** All microservices trust the Signing Key of the Auth Server. Microservices only validate, never generate.

**82. Scenario: Handling Token in gRPC Metadata.**
**Code:**
```csharp
var headers = new Metadata { { "Authorization", $"Bearer {token}" } };
await client.SayHelloAsync(request, headers);
```

**83. Scenario: Validation Caching for high-load APIs.**
**Answer:** .NET validates signature every time. If high load, use `Microsoft.IdentityModel.Tokens` distributed cache for validation results.

**84. Scenario: One token to rule them all (Monolith vs Microservices).**
**Answer:** Monolith generates token. Microservices trust the monolith's public key.

**85. Scenario: Auditing who called what.**
**Answer:** Middleware extracts `sub` (Subject) claim and logs it to the Audit DB.

---

### Section 7: SignalR & Real-Time (Q86-Q90)

**86. Scenario: Authenticating SignalR WebSocket connection.**
**Answer:** Use the `OnMessageReceived` event to read token from Query String (as browsers don't support Auth headers on WebSocket upgrade).
**Code:**
```csharp
// Program.cs
options.Events = new JwtBearerEvents
{
    OnMessageReceived = context => 
    {
        var accessToken = context.Request.Query["access_token"];
        var path = context.HttpContext.Request.Path;
        if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs"))
            context.Token = accessToken;
        return Task.CompletedTask;
    }
};
```

**87. Scenario: Sending token in SignalR Client (JS).**
**Code:**
```javascript
const connection = new signalR.HubConnectionBuilder()
    .withUrl("/hubs/chat", { accessTokenFactory: () => token })
    .build();
```

**88. Scenario: Accessing User in SignalR Hub.**
**Code:**
```csharp
public class ChatHub : Hub
{
    public async Task SendMessage(string message)
    {
        var user = Context.User.Identity.Name;
        await Clients.All.SendAsync("ReceiveMessage", user, message);
    }
}
```

**89. Scenario: Reconnecting SignalR with refreshed token.**
**Answer:** Handle `Close` event, refresh token via API, and restart connection.

**90. Scenario: Authorizing specific methods in Hub.**
**Code:**
```csharp
[Authorize(Policy = "AdminOnly")]
public async Task SendAdminAlert(string msg) { ... }
```

---

### Section 8: Testing & Troubleshooting (Q91-Q100)

**91. Scenario: Unit Testing a controller with `[Authorize]` attribute.**
**Answer:** Mock the Controller Context with a GenericPrincipal.
**Code:**
```csharp
var user = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim(ClaimTypes.Name, "Test") }, "mock"));
controller.ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = user } };
```

**92. Scenario: Debugging "WWW-Authenticate" header contents.**
**Answer:** Inspect the 401 response header. It tells you *why* it failed (e.g., `error="invalid_token", error_description="The token expired"`).

**93. Scenario: Using Postman to test JWT.**
**Answer:** In Authorization tab, select Bearer Token, paste the JWT string.

**94. Scenario: Automating Token retrieval in Postman.**
**Answer:** Create a pre-request script to call `/login`, parse the token, and set the environment variable.

**95. Scenario: Testing Token Expiration.**
**Answer:** Create a token with 1-second expiration. Wait 2 seconds, call API. Expect 401.

**96. Scenario: Handling `SecurityTokenNotYetValidException`.**
**Answer:** Client clock is ahead of server. Check `nbf` claim.

**97. Scenario: Logs showing "AuthenticationScheme was not authenticated".**
**Answer:** Check if `app.UseAuthentication()` is placed **before** `app.UseAuthorization()` and before endpoints.

**98. Scenario: Using `JwtSecurityTokenHandler` directly for custom validation.**
**Code:**
```csharp
var handler = new JwtSecurityTokenHandler();
var principal = handler.ValidateToken(token, tokenValidationParams, out var securityToken);
```

**99. Scenario: Handling large JWTs (>8KB).**
**Answer:** Headers have size limits. Reduce claims (fetch details from DB instead of embedding). Use Reference Tokens (Introspection).

**100. Scenario: In-depth Logging for Auth issues.**
**Answer:** Add logging to `OnAuthenticationFailed` and `OnTokenValidated`.
**Code:**
```csharp
options.Events.OnAuthenticationFailed = context =>
{
    logger.LogError(context.Exception, "Auth failed");
    return Task.CompletedTask;
};
options.Events.OnTokenValidated = context =>
{
    logger.LogInformation("Token Validated: {User}", context.Principal.Identity.Name);
    return Task.CompletedTask;
};
```

<!-- examples:start -->
## More examples & practice

The hundred scenarios here are mostly one-liners. These six examples turn the ones with the least code into working solutions: RSA signing with key rollover, revoking an access token by `jti`, resource-based authorization, SignalR with token refresh, forwarding tokens between services, and unit tests for expiry and bad tokens.

### Example 1 — RSA signing, public-key validation and key rollover (Q5, Q64, Q84)
**Problem:** with HMAC every microservice must hold the secret that can also create tokens. With RSA only the auth server holds the private key, and APIs get the public key. A `kid` header lets you rotate keys without breaking tokens that are still valid.
```csharp
using System.Security.Cryptography;
using Microsoft.IdentityModel.Tokens;

// One-time: create a key pair (keep the private PEM in Key Vault, publish the public PEM)
using (var rsa = RSA.Create(2048))
{
    File.WriteAllText("jwt-private.pem", rsa.ExportPkcs8PrivateKeyPem());
    File.WriteAllText("jwt-public.pem", rsa.ExportSubjectPublicKeyInfoPem());
}

// Auth server: sign with the private key and tag the token with the key id
var privateRsa = RSA.Create();
privateRsa.ImportFromPem(File.ReadAllText("jwt-private.pem"));
var signingKey = new RsaSecurityKey(privateRsa) { KeyId = "2026-12" };

var token = new JwtSecurityToken(
    issuer: "https://auth.example", audience: "orders-api",
    claims: [new Claim(ClaimTypes.NameIdentifier, "42")],
    expires: DateTime.UtcNow.AddMinutes(15),
    signingCredentials: new SigningCredentials(signingKey, SecurityAlgorithms.RsaSha256));

// API: public keys only. During a rollover, accept the old and the new one.
static RsaSecurityKey LoadPublic(string pemPath, string kid)
{
    var rsa = RSA.Create();                       // not disposed: the key object keeps using it
    rsa.ImportFromPem(File.ReadAllText(pemPath));
    return new RsaSecurityKey(rsa) { KeyId = kid };
}

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = "https://auth.example",
            ValidAudience = "orders-api",
            IssuerSigningKeys = [LoadPublic("jwt-public.pem", "2026-12"),
                                 LoadPublic("jwt-public-old.pem", "2026-06")],
            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });
```
```text
Token header: {"alg":"RS256","kid":"2026-12","typ":"JWT"}
Rollover: 1) add new public key to APIs  2) start signing with the new key (new kid)
          3) wait one access-token lifetime  4) remove the old public key
```
**Why it matters:** a stolen API server cannot mint tokens, because it never had the private key. The `kid` tells the validator which key to try.

### Example 2 — Revoking an access token before it expires, using `jti` (Q65, Q73)
**Problem:** logout should kill the current access token immediately, but a signed JWT stays valid until `exp`. Keep a small deny-list of token ids that lives exactly until each token would have expired anyway.
```csharp
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.Extensions.Caching.Distributed;

// When issuing: add a unique id
// claims.Add(new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()));

builder.Services.AddDistributedMemoryCache();   // use Redis in production

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var jti = context.Principal?.FindFirstValue(JwtRegisteredClaimNames.Jti);
                var cache = context.HttpContext.RequestServices.GetRequiredService<IDistributedCache>();

                if (jti is not null && await cache.GetStringAsync($"revoked:{jti}") is not null)
                    context.Fail("Token has been revoked");       // result: 401
            }
        };
    });

app.MapPost("/api/auth/logout", async (ClaimsPrincipal user, IDistributedCache cache) =>
{
    var jti = user.FindFirstValue(JwtRegisteredClaimNames.Jti);
    var exp = user.FindFirstValue(JwtRegisteredClaimNames.Exp);
    if (jti is null || !long.TryParse(exp, out var expSeconds)) return Results.BadRequest();

    await cache.SetStringAsync($"revoked:{jti}", "1", new DistributedCacheEntryOptions
    {
        AbsoluteExpiration = DateTimeOffset.FromUnixTimeSeconds(expSeconds)   // entry disappears with the token
    });
    return Results.NoContent();
}).RequireAuthorization();
```
```text
POST /api/auth/logout   Bearer <token A>   -> 204 No Content
GET  /api/orders        Bearer <token A>   -> 401 Unauthorized  (WWW-Authenticate: Bearer error="invalid_token")
GET  /api/orders        Bearer <token B>   -> 200 OK            (other sessions are not affected)
```
> [!WARNING]
> Each request now makes one cache lookup. Keep that lookup fast (Redis, not SQL), as Q75 warns, and keep access tokens short so the deny-list stays small.

**Why it matters:** this gives you real logout and "revoke this device" without giving up stateless JWTs for the rest of the validation.

### Example 3 — Resource-based authorization: only the owner may edit (Q50)
**Problem:** `[Authorize]` and roles cannot answer "is this user the owner of document 7?", because the answer depends on the data. Load the resource, then ask the authorization service.
```csharp
using Microsoft.AspNetCore.Authorization;

public class Document
{
    public int Id { get; set; }
    public string OwnerId { get; set; } = "";
    public string Title { get; set; } = "";
}

public class DocumentOwnerRequirement : IAuthorizationRequirement { }

public class DocumentOwnerHandler : AuthorizationHandler<DocumentOwnerRequirement, Document>
{
    protected override Task HandleRequirementAsync(
        AuthorizationHandlerContext context, DocumentOwnerRequirement requirement, Document document)
    {
        var userId = context.User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == document.OwnerId || context.User.IsInRole("Admin"))
            context.Succeed(requirement);
        return Task.CompletedTask;
    }
}

// Program.cs
builder.Services.AddSingleton<IAuthorizationHandler, DocumentOwnerHandler>();
builder.Services.AddAuthorizationBuilder()
    .AddPolicy("EditDocument", p => p.Requirements.Add(new DocumentOwnerRequirement()));

public record UpdateDocumentDto(string Title);

app.MapPut("/api/documents/{id:int}", async (
    int id, UpdateDocumentDto dto, ClaimsPrincipal user, IAuthorizationService auth, AppDbContext db) =>
{
    var doc = await db.Documents.FindAsync(id);
    if (doc is null) return Results.NotFound();

    var result = await auth.AuthorizeAsync(user, doc, "EditDocument");
    if (!result.Succeeded) return Results.Forbid();

    doc.Title = dto.Title;
    await db.SaveChangesAsync();
    return Results.NoContent();
}).RequireAuthorization();
```
| Caller | Document | Result |
|---|---|---|
| user 42 (owner) | id 7 owned by 42 | 204 No Content |
| user 99 (not owner, role User) | id 7 | 403 Forbidden |
| user 1 (Admin) | id 7 | 204 No Content |
| user 42 | id 999 (missing) | 404 Not Found |

**Why it matters:** the check runs against the real owner stored in the database, so a user cannot edit someone else's record by guessing its id.

### Example 4 — SignalR with the token in the query string, and fresh tokens on reconnect (Q86-Q89)
**Problem:** browsers cannot set an `Authorization` header on a WebSocket handshake, and the access token expires while the connection lives. Accept the token from the query string for hub paths only, and let the client supply a fresh token each time it connects.
```csharp
using Microsoft.AspNetCore.SignalR;

builder.Services.AddSignalR();
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                if (!string.IsNullOrEmpty(accessToken) &&
                    context.HttpContext.Request.Path.StartsWithSegments("/hubs"))   // only hubs, not the whole API
                {
                    context.Token = accessToken;
                }
                return Task.CompletedTask;
            }
        };
    });

[Authorize]
public class ChatHub : Hub
{
    public async Task SendToUser(string userId, string message)
    {
        var from = Context.User?.Identity?.Name ?? "unknown";
        await Clients.User(userId).SendAsync("ReceiveMessage", from, message);  // Context.UserIdentifier = NameIdentifier claim
    }
}

app.MapHub<ChatHub>("/hubs/chat");
```
```ts
import { HubConnectionBuilder } from "@microsoft/signalr";

let accessToken = "";                                   // set after login

function expiresInSeconds(jwt: string): number {
  const payload = JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  return payload.exp - Date.now() / 1000;
}

async function getFreshToken(): Promise<string> {
  if (!accessToken || expiresInSeconds(accessToken) < 60) {
    const res = await fetch("/api/auth/refresh", { method: "POST", credentials: "include" });
    accessToken = (await res.json()).accessToken;
  }
  return accessToken;
}

const connection = new HubConnectionBuilder()
  .withUrl("/hubs/chat", { accessTokenFactory: getFreshToken })   // called on every connect and reconnect
  .withAutomaticReconnect()
  .build();

connection.on("ReceiveMessage", (from: string, message: string) => console.log(`${from}: ${message}`));
await connection.start();
```
```text
GET /hubs/chat?access_token=eyJ...   (negotiate and WebSocket)  -> 101 Switching Protocols
Token expires while connected: the socket stays open. After a drop, withAutomaticReconnect calls getFreshToken again.
```
> [!WARNING]
> The token is part of the URL, so it can end up in server and proxy logs. Keep it short-lived, and avoid logging full query strings for `/hubs`.

**Why it matters:** the connection is authenticated once at connect time, so what you must make sure of is that every new connect uses a valid token.

### Example 5 — Forwarding the caller's token from a gateway to a downstream service (Q76-Q77)
**Problem:** the note's handler uses `GetTokenAsync("access_token")`, which returns null unless `SaveToken = true`, and it overwrites any header. Reading the incoming `Authorization` header is simpler and always works.
```csharp
public class TokenForwardingHandler(IHttpContextAccessor accessor) : DelegatingHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        var incoming = accessor.HttpContext?.Request.Headers.Authorization.ToString();
        if (!string.IsNullOrEmpty(incoming) && request.Headers.Authorization is null)
            request.Headers.TryAddWithoutValidation("Authorization", incoming);

        return base.SendAsync(request, ct);
    }
}

public class OrdersClient(HttpClient http)
{
    public Task<string> GetOrdersAsync(CancellationToken ct) => http.GetStringAsync("api/orders", ct);
}

// Program.cs of the gateway
builder.Services.AddHttpContextAccessor();
builder.Services.AddTransient<TokenForwardingHandler>();
builder.Services.AddHttpClient<OrdersClient>(c => c.BaseAddress = new Uri("https://orders.internal/"))
    .AddHttpMessageHandler<TokenForwardingHandler>();

app.MapGet("/api/my-orders", async (OrdersClient orders, CancellationToken ct) =>
    Results.Content(await orders.GetOrdersAsync(ct), "application/json"))
   .RequireAuthorization();
```
```text
Client  -> GET /api/my-orders  Authorization: Bearer eyJ...
Gateway -> GET https://orders.internal/api/orders  Authorization: Bearer eyJ... (same token)
Orders service validates the signature, issuer and audience itself, then returns the caller's orders.
```
> [!IMPORTANT]
> Forward the token only to your own services, and only if their audience is included in it. For third parties, or to narrow permissions, use token exchange (Q78) so that each service gets its own token.

**Why it matters:** the downstream service sees the real end user, so its own authorization and audit logging work without extra plumbing.

### Example 6 — Unit tests for expired, not-yet-valid and forged tokens (Q95, Q96, Q98)
**Problem:** waiting for a token to expire in a test is slow and flaky. Create tokens with chosen `NotBefore` and `Expires` and validate them with the same parameters as the API.
```csharp
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using Xunit;

public class TokenValidationTests
{
    private static readonly SymmetricSecurityKey Key =
        new(Encoding.UTF8.GetBytes("unit-test-signing-key-at-least-32-chars!"));

    private static readonly TokenValidationParameters Parameters = new()
    {
        ValidateIssuer = true, ValidIssuer = "test-issuer",
        ValidateAudience = true, ValidAudience = "test-api",
        ValidateLifetime = true, ValidateIssuerSigningKey = true,
        IssuerSigningKey = Key,
        ClockSkew = TimeSpan.Zero
    };

    private static string CreateToken(DateTime notBefore, DateTime expires,
        SecurityKey? key = null, string audience = "test-api")
    {
        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity([new Claim(ClaimTypes.Name, "alice")]),
            Issuer = "test-issuer", Audience = audience,
            NotBefore = notBefore, Expires = expires,
            SigningCredentials = new SigningCredentials(key ?? Key, SecurityAlgorithms.HmacSha256)
        };
        return new JwtSecurityTokenHandler().CreateEncodedJwt(descriptor);
    }

    private static ClaimsPrincipal Validate(string token) =>
        new JwtSecurityTokenHandler().ValidateToken(token, Parameters, out _);

    [Fact]
    public void Valid_token_is_accepted() =>
        Assert.Equal("alice", Validate(CreateToken(DateTime.UtcNow.AddMinutes(-1), DateTime.UtcNow.AddMinutes(10))).Identity!.Name);

    [Fact]
    public void Expired_token_throws() =>
        Assert.Throws<SecurityTokenExpiredException>(() =>
            Validate(CreateToken(DateTime.UtcNow.AddMinutes(-10), DateTime.UtcNow.AddMinutes(-5))));

    [Fact]
    public void Token_from_the_future_throws_not_yet_valid() =>
        Assert.Throws<SecurityTokenNotYetValidException>(() =>
            Validate(CreateToken(DateTime.UtcNow.AddMinutes(10), DateTime.UtcNow.AddMinutes(20))));

    [Fact]
    public void Wrong_audience_throws() =>
        Assert.Throws<SecurityTokenInvalidAudienceException>(() =>
            Validate(CreateToken(DateTime.UtcNow.AddMinutes(-1), DateTime.UtcNow.AddMinutes(10), audience: "other-api")));

    [Fact]
    public void Token_signed_with_another_key_is_rejected()
    {
        var otherKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes("a-completely-different-32-char-key!!"));
        Assert.ThrowsAny<SecurityTokenException>(() =>
            Validate(CreateToken(DateTime.UtcNow.AddMinutes(-1), DateTime.UtcNow.AddMinutes(10), otherKey)));
    }
}
```
```text
Passed Valid_token_is_accepted
Passed Expired_token_throws
Passed Token_from_the_future_throws_not_yet_valid
Passed Wrong_audience_throws
Passed Token_signed_with_another_key_is_rejected
```
**Why it matters:** each exception type maps to a clear 401 reason in the `WWW-Authenticate` header, so these tests document exactly what your API will answer for each kind of bad token.

### Practice
1. A client reports "401, the token is not yet valid" a few seconds after login. What is the likely cause and the quick fix?
   **Answer:** The auth server's clock is ahead of the API server's, so `nbf` is in the future for the API. Sync both servers (NTP) and keep a small `ClockSkew` (for example 30 seconds) instead of zero.
2. Why restrict `access_token` from the query string to paths starting with `/hubs`?
   **Answer:** A token in the URL leaks into logs and referrer headers. Accepting it only for the SignalR handshake (where headers are not possible) keeps every other endpoint header-only.
3. Why is RS256 a better fit than HS256 when ten microservices validate the same tokens?
   **Answer:** With RS256 the services need only the public key, which cannot create tokens. With HS256 every service holds the secret and any one of them could forge a token.
<!-- examples:end -->
