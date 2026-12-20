<!-- part: Complete guides -->
# All Methods of token in .Net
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
