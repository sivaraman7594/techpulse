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
