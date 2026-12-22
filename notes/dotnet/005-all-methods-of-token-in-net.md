<!-- part: Authentication, Tokens, JWT & OAuth -->
# Token Passing in ASP.NET Core — Bearer, Cookies, Pipeline & Anti-Forgery
> From your notes · Token · updated 8 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Tokens reach an ASP.NET Core app through the Authorization header, a cookie or the query string, then flow through the authentication middleware to build a ClaimsPrincipal.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as UseAuthentication
    participant H as Auth handler
    participant Z as UseAuthorization
    participant E as Endpoint
    C->>A: Request with token
    A->>H: Extract and validate
    H-->>A: ClaimsPrincipal
    A->>Z: HttpContext.User set
    Z->>E: Allowed
    Z-->>C: 401 or 403 if denied
```

### Key points
- **Authorization header** with Bearer is the standard for APIs and mobile apps.
- **HttpOnly cookie** suits server-rendered apps; needs CSRF protection.
- **Query string** is a rare exception, for example SignalR WebSockets.
- **UseAuthentication** must come before UseAuthorization.
- **JwtBearerHandler** validates signature, issuer, audience and lifetime.
- **ClaimsPrincipal** becomes HttpContext.User for the endpoint.
- **Anti-forgery tokens** are a different kind of token that defends against CSRF.

### Quick example
```csharp
builder.Services.AddAuthentication("Bearer").AddJwtBearer();
builder.Services.AddAuthorization();
var app = builder.Build();
app.UseAuthentication();
app.UseAuthorization();
app.MapGet("/me", (ClaimsPrincipal u) => u.Identity?.Name).RequireAuthorization();
// No token: 401. Valid token: returns the user name
```

> [!TIP]
> A common mistake is placing UseAuthorization before UseAuthentication, which makes every user anonymous.
<!-- visual:end -->

In the .NET ecosystem (specifically ASP.NET Core), "tokens" usually refer to **Authentication Tokens** (like JWT Bearer tokens) or **Anti-Forgery Tokens** (CSRF tokens). The lifecycle and method of passing these tokens depend heavily on the architecture (Monolithic vs. Microservices) and the client type (Web App, Mobile API, or Service-to-Service).

Here is a complete breakdown of how tokens are passed through a .NET application, categorized by mechanism, code implementation, and flow.

---

### 1. Methods of Passing Tokens (Transport Layer)

There are three primary ways a client passes a token to a .NET application:

#### A. Authorization Header (The Standard for APIs)
This is the most common method for Web APIs and Microservices. The client sends the token in the HTTP Header.

*   **Format:** `Authorization: Bearer <token_string>`
*   **Usage:** REST APIs, Mobile apps, Single Page Applications (SPAs).

#### B. Cookies (The Standard for Traditional Web Apps)
The server sets the token in an `HttpOnly` cookie. The browser automatically attaches this cookie to every subsequent request.

*   **Format:** `Set-Cookie: access_token=<token_string>; Path=/; HttpOnly`
*   **Usage:** Traditional Server-Side Rendered Apps (Razor Pages, MVC).
*   **Pros:** Protects against XSS (JavaScript cannot read it).
*   **Cons:** Requires protection against CSRF (Cross-Site Request Forgery).

#### C. Query String (The Exception)
Used rarely, typically for WebSocket connections or legacy systems where headers cannot be set.

*   **Format:** `https://api.example.com/resource?access_token=<token_string>`
*   **Usage:** SignalR WebSockets, legacy deep-linking.

---

### 2. The Internal Pipeline (How .NET Processes Tokens)

When a request hits ASP.NET Core, the token passes through a middleware pipeline. Here is the step-by-step flow:

#### Step 1: The Middleware (`Program.cs`)
The request enters the pipeline. The `AuthenticationMiddleware` runs before the endpoint is executed.

```csharp
// Program.cs
app.UseAuthentication(); // 1. Decrypts/Validates token
app.UseAuthorization();  // 2. Checks permissions (Roles/Policies)
```

#### Step 2: The Authentication Handler
Behind the scenes, .NET uses specific handlers to extract the token.

*   **`JwtBearerHandler`**: Looks for the `Authorization` header. It validates the signature, issuer, and audience. If valid, it creates a `ClaimsPrincipal` (User Identity).
*   **`CookieAuthenticationHandler`**: Looks for the cookie in the request header, decrypts it, and creates the `ClaimsPrincipal`.

#### Step 3: The `HttpContext`
Once the handler validates the token, the resulting User Identity is attached to the `HttpContext`.

```csharp
// Inside a Controller or Middleware
var user = HttpContext.User; // This is the result of the token conversion
var userId = user.FindFirst(ClaimTypes.NameIdentifier)?.Value;
```

---

### 3. Implementation Details (Code Examples)

#### Type A: Passing JWT Tokens (API to API / SPA)

**1. Server-Side Configuration (Receiving)**
You configure the application to listen for the Bearer header.

```csharp
// Program.cs
builder.Services.AddAuthentication()
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]))
        };
        
        // ADVANCED: How to extract token if not in Header (e.g. Query String)
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                // Example: Reading from Query String for SignalR
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;
                if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs"))
                {
                    context.Token = accessToken;
                }
                return Task.CompletedTask;
            }
        };
    });
```

**2. Client-Side (Sending via HttpClient)**
When one service calls another, you must forward the token.

```csharp
public class ApiService
{
    private readonly HttpClient _httpClient;
    private readonly IHttpContextAccessor _httpContextAccessor;

    public ApiService(HttpClient client, IHttpContextAccessor accessor)
    {
        _httpClient = client;
        _httpContextAccessor = accessor;
    }

    public async Task GetDataAsync()
    {
        // 1. Retrieve the current token from the current request
        var token = await _httpContextAccessor.HttpContext.GetTokenAsync("access_token");

        // 2. Attach it to the outgoing request
        _httpClient.DefaultRequestHeaders.Authorization = 
            new AuthenticationHeaderValue("Bearer", token);

        await _httpClient.GetAsync("api/external-data");
    }
}
```

#### Type B: Passing Tokens via Cookies (MVC / Razor Pages)

This is often used for "Isomorphic" apps where the server renders the HTML.

**1. Server-Side Configuration**
```csharp
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.HttpOnly = true; // Security: JS cannot read
        options.Cookie.SecurePolicy = CookieSecurePolicy.Always; // HTTPS only
        options.ExpireTimeSpan = TimeSpan.FromMinutes(60);
        options.SlidingExpiration = true;
    });
```

**2. Signing In (Creating the Token/Cookie)**
```csharp
public async Task<IActionResult> Login(string username, string password)
{
    // verify user logic...
    
    var claims = new List<Claim>
    {
        new Claim(ClaimTypes.Name, username),
        new Claim("Role", "Admin")
    };

    var claimsIdentity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
    
    // This line creates the encrypted cookie and adds it to the Response
    await HttpContext.SignInAsync(
        CookieAuthenticationDefaults.AuthenticationScheme, 
        new ClaimsPrincipal(claimsIdentity));
        
    return RedirectToAction("Index");
}
```

---

### 4. Token Propagation in Microservices (The "Pass-through" Problem)

In a microservice architecture, if Service A calls Service B, which calls Service C, the original token must be passed down the chain.

**Method 1: Manual Forwarding (Common)**
You extract the token from the incoming request and attach it to the outgoing `HttpClient` request (as shown in the `HttpClient` example above).

**Method 2: YARP (Yet Another Reverse Proxy)**
If you are using a Gateway pattern, YARP can automatically forward headers.

```csharp
// Program.cs (in Gateway)
builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"))
    .AddTransforms(transformBuilderContext =>
    {
        // Automatically forward the Authorization header
        transformBuilderContext.AddRequestTransform(async transformContext =>
        {
            var token = transformContext.HttpContext.Request.Headers["Authorization"];
            if (token.Count > 0)
            {
                transformContext.ProxyRequest.Headers.Authorization = 
                    AuthenticationHeaderValue.Parse(token);
            }
        });
    });
```

---

### 5. Anti-Forgery Tokens (CSRF Protection)

If you use Cookie Authentication, you are vulnerable to CSRF. You must pass a second type of token (Anti-Forgery Token).

**How it is passed:**
1.  **Server:** Generates a token and sends it to the client (often in a hidden form field or a cookie).
2.  **Client:** Sends the token back in the Form Data (`__RequestVerificationToken`) or a Header (`X-XSRF-TOKEN`).
3.  **Server:** Validates that the token matches the cookie.

**Razor Pages Example (Automatic):**
```html
<form method="post">
    <!-- This helper injects the token into the HTML -->
    @Html.AntiForgeryToken() 
    <button type="submit">Submit</button>
</form>
```

**Validation (Attribute):**
```csharp
[HttpPost]
[ValidateAntiForgeryToken] // Validates the token before running the method
public IActionResult Submit()
{
    return View();
}
```

---

### 6. Summary of Access Methods inside Code

| Scenario | How to Access the Token |
| :--- | :--- |
| **Inside a Controller** | `User` property (`ControllerBase.User`). <br> `User.FindFirst("claim_type").Value` |
| **Inside a Service** | Inject `IHttpContextAccessor`. <br> `_accessor.HttpContext.User` |
| **Getting Raw Token String** | `await HttpContext.GetTokenAsync("access_token")` (Requires `Microsoft.AspNetCore.Authentication` namespace). |
| **Checking Authorization** | Use `[Authorize]` attribute on Class/Method. <br> Use `[Authorize(Policy = "AdminOnly")]` for granular control. |

### Complete Checklist for "How Tokens are Passed"

1.  **Extraction:** Middleware intercepts the request (Header/Cookie).
2.  **Validation:** Crypto verification (Signature/Expiry).
3.  **Conversion:** Token payload deserialized into `ClaimsPrincipal`.
4.  **Population:** `HttpContext.User` is populated.
5.  **Consumption:** Developer accesses `User` claims in logic.
6.  **Forwarding:** If calling downstream services, developer manually copies the token to `HttpClient` headers.

<!-- examples:start -->
## More examples & practice

The note explains how tokens arrive and are validated, but it never shows how a token is created, how an endpoint reads claims, or how to forward a token safely. These examples fill those gaps.

### Example 1 — Issuing a JWT from a login endpoint
The note covers validation only. To test it you need a token, so here is the sending side: a login endpoint that builds claims and signs a short-lived JWT.
```csharp
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;

app.MapPost("/login", (LoginRequest req, IConfiguration cfg) =>
{
    // Demo check only. Real apps verify a password hash from the database.
    if (req.UserName != "asha" || req.Password != "Secret#123")
        return Results.Unauthorized();

    var claims = new[]
    {
        new Claim(JwtRegisteredClaimNames.Sub, "42"),
        new Claim(ClaimTypes.Name, req.UserName),
        new Claim(ClaimTypes.Role, "Admin")
    };

    var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(cfg["Jwt:Key"]!)); // 32+ chars for HS256
    var token = new JwtSecurityToken(
        issuer: cfg["Jwt:Issuer"],
        audience: cfg["Jwt:Audience"],
        claims: claims,
        expires: DateTime.UtcNow.AddMinutes(15),
        signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));

    return Results.Ok(new { access_token = new JwtSecurityTokenHandler().WriteToken(token) });
});

public record LoginRequest(string UserName, string Password);
```
```text
POST /login  {"userName":"asha","password":"Secret#123"}
200 {"access_token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI0MiIs..."}
```
**Why it matters:** the `Issuer`, `Audience` and `Key` used here must match the `TokenValidationParameters` in the note's `AddJwtBearer`, otherwise every request is a 401.

> [!WARNING]
> Keep the signing key in user-secrets or Key Vault, not in `appsettings.json` that is committed to Git. Use a short lifetime (5 to 15 minutes) and a refresh token for longer sessions.

### Example 2 — Reading claims in an endpoint, a controller and a service
The note's table says how to reach `User`, but not what it looks like in practice. The same `ClaimsPrincipal` is available in three places.
```csharp
// 1. Minimal API: ClaimsPrincipal is injected
app.MapGet("/me", (ClaimsPrincipal user) => new
{
    Id = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub"),
    Name = user.Identity?.Name,
    IsAdmin = user.IsInRole("Admin"),
    Claims = user.Claims.Select(c => new { c.Type, c.Value })
}).RequireAuthorization();

// 2. Controller: User property
[Authorize]
[HttpGet("api/orders/mine")]
public IActionResult MyOrders() =>
    Ok(_orders.ForUser(User.FindFirstValue(ClaimTypes.NameIdentifier)!));

// 3. Service: wrap IHttpContextAccessor once, so other code never touches HttpContext
public interface ICurrentUser { string? Id { get; } bool IsAdmin { get; } }

public class CurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private ClaimsPrincipal? User => accessor.HttpContext?.User;
    public string? Id => User?.FindFirstValue(ClaimTypes.NameIdentifier);
    public bool IsAdmin => User?.IsInRole("Admin") ?? false;
}

// Program.cs
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUser, CurrentUser>();
```
`GET /me` with a valid token:
```json
{
  "id": "42",
  "name": "asha",
  "isAdmin": true,
  "claims": [
    { "type": "sub", "value": "42" },
    { "type": "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name", "value": "asha" },
    { "type": "http://schemas.microsoft.com/ws/2008/06/identity/claims/role", "value": "Admin" }
  ]
}
```
**Why it matters:** the claim type names are long URIs because the JWT handler maps short names like `role` to .NET types. Use `ClaimTypes.*` constants and wrap them in one service so the mapping lives in one place.

### Example 3 — Forward the caller's token with a DelegatingHandler
The note's `ApiService` sets `DefaultRequestHeaders.Authorization` on a shared `HttpClient`, which is not safe when requests run in parallel. A message handler sets the header per outgoing request instead.
```csharp
public class BearerTokenHandler(IHttpContextAccessor accessor) : DelegatingHandler
{
    protected override Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken ct)
    {
        // Copy the incoming Authorization header to the outgoing call
        var incoming = accessor.HttpContext?.Request.Headers.Authorization.ToString();
        if (!string.IsNullOrEmpty(incoming) &&
            AuthenticationHeaderValue.TryParse(incoming, out var header))
        {
            request.Headers.Authorization = header;
        }
        return base.SendAsync(request, ct);
    }
}

// Program.cs
builder.Services.AddHttpContextAccessor();
builder.Services.AddTransient<BearerTokenHandler>();
builder.Services.AddHttpClient<InventoryClient>(c =>
        c.BaseAddress = new Uri("https://inventory.internal/"))
    .AddHttpMessageHandler<BearerTokenHandler>();

public class InventoryClient(HttpClient http)
{
    public Task<StockDto?> GetStockAsync(string sku) =>
        http.GetFromJsonAsync<StockDto>($"api/stock/{sku}");
}
public record StockDto(string Sku, int Quantity);
```
```text
Browser -> Orders API   : Authorization: Bearer eyJ...A
Orders API -> Inventory : Authorization: Bearer eyJ...A   (added by the handler)
```
**Why it matters:** every call made through `InventoryClient` carries the token automatically, and no code can forget it.

> [!TIP]
> `HttpContext.GetTokenAsync("access_token")` from the note returns a value only if the token was saved, for example `AddJwtBearer(o => o.SaveToken = true)`. Reading the header, as above, always works.

### Example 4 — Cookie login with an anti-forgery token for a SPA
Cookie authentication needs CSRF protection, and a JavaScript front end needs a way to get the token. This sends the request token in a header, as mentioned in the note (`X-XSRF-TOKEN`).
```csharp
// Program.cs
builder.Services.AddAntiforgery(o => o.HeaderName = "X-XSRF-TOKEN");

// The SPA calls this once after login to get a request token
app.MapGet("/antiforgery/token", (IAntiforgery antiforgery, HttpContext ctx) =>
{
    var tokens = antiforgery.GetAndStoreTokens(ctx);   // also sets the cookie part
    return Results.Ok(new { token = tokens.RequestToken });
}).RequireAuthorization();

// A state-changing JSON endpoint validates the header itself
app.MapPost("/orders", async (OrderDto dto, IAntiforgery antiforgery, HttpContext ctx) =>
{
    try { await antiforgery.ValidateRequestAsync(ctx); }
    catch (AntiforgeryValidationException) { return Results.BadRequest("Invalid anti-forgery token"); }

    return Results.Created("/orders/1", dto);
}).RequireAuthorization();

public record OrderDto(string Sku, int Quantity);
```
```ts
// SPA side
const { token } = await (await fetch('/antiforgery/token')).json();

const res = await fetch('/orders', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': token },
  body: JSON.stringify({ sku: 'A1', quantity: 2 })
});
```
```text
With header    : 201 Created
Without header : 400 Invalid anti-forgery token
```
**Why it matters:** a cookie is sent by the browser automatically, even from an attacker's page. The header value cannot be added by another site, so it proves the call came from your app.

### Example 5 — 401 vs 403 with a role policy
The note says the pipeline ends in "401 or 403". This shows exactly when each happens, using a policy so the rule has a name.
```csharp
builder.Services.AddAuthorizationBuilder()
    .AddPolicy("AdminOnly", p => p.RequireRole("Admin"))
    .AddPolicy("Reports", p => p.RequireAuthenticatedUser()
                                .RequireClaim("department", "Finance", "Audit"));

app.MapGet("/admin/users", () => "user list").RequireAuthorization("AdminOnly");
app.MapGet("/reports/monthly", () => "report").RequireAuthorization("Reports");
```
Calls with curl:
```bash
curl -i https://localhost:5001/admin/users
curl -i https://localhost:5001/admin/users -H "Authorization: Bearer <token of a normal user>"
curl -i https://localhost:5001/admin/users -H "Authorization: Bearer <token of an admin>"
```
```text
HTTP/1.1 401 Unauthorized          <- no token: WHO are you?
HTTP/1.1 403 Forbidden             <- valid token, but not Admin: you may not do this
HTTP/1.1 200 OK                    <- valid token with role Admin
```
**Why it matters:** 401 means authentication failed or is missing (the client should log in again). 403 means the identity is known but lacks permission (logging in again will not help).

### Practice
1. Make an endpoint `GET /whoami` that returns the user id or `401` when the caller is anonymous.
   **Answer:**
   ```csharp
   app.MapGet("/whoami", (ClaimsPrincipal user) =>
       user.FindFirstValue(ClaimTypes.NameIdentifier)).RequireAuthorization();
   ```
2. A token is signed correctly, but the API returns 401 with the header `WWW-Authenticate: Bearer error="invalid_token", error_description="The audience '...' is invalid"`. What do you check?
   **Answer:** the `aud` claim of the token against `ValidAudience` in `TokenValidationParameters` (for example `Jwt:Audience` in settings).
3. Why do we put the token lifetime in `expires:` and also keep `ValidateLifetime = true`?
   **Answer:** `expires` writes the `exp` claim into the token. `ValidateLifetime` makes the API reject the token after that time. Without it an old token would work forever.
<!-- examples:end -->
