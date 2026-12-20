<!-- part: Complete guides -->
# JWT vs Cookies in-depth
> From your notes · Token · updated 10 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Cookies are stateful (the server stores a session and the browser sends the ID automatically). JWTs are stateless (the server stores nothing and verifies a signed token). Pick based on scalability, revocation and client type.

```mermaid
flowchart LR
    subgraph CK["Cookie auth (stateful)"]
        C1["Login"] --> C2["Server creates session"]
        C2 --> C3["Set-Cookie session id"]
        C3 --> C4["Browser auto-sends cookie"]
        C4 --> C5["Server looks up session"]
    end
    subgraph JW["JWT auth (stateless)"]
        J1["Login"] --> J2["Server signs token"]
        J2 --> J3["Client stores token"]
        J3 --> J4["Bearer header on calls"]
        J4 --> J5["Server verifies signature"]
    end
```

### Key points
- **Cookie** auth stores session state on the server, so revocation is instant.
- **JWT** auth keeps no server state, which scales well across servers and microservices.
- **Cookie risk** is CSRF; use SameSite and anti-forgery tokens.
- **JWT risk** is theft via XSS if stored in localStorage; revocation is hard.
- **HttpOnly** cookies cannot be read by JavaScript.
- **Short expiry plus refresh tokens** limit the damage of a stolen JWT.
- **Best fit**: cookies for server-rendered web apps, JWT for APIs, mobile and SPAs.

### Quick example
```csharp
// Cookie scheme
builder.Services.AddAuthentication("Cookies").AddCookie(o =>
{
    o.Cookie.HttpOnly = true;
    o.Cookie.SecurePolicy = CookieSecurePolicy.Always;
});
// JWT scheme
builder.Services.AddAuthentication("Bearer").AddJwtBearer();
// Cookie: browser sends it automatically. JWT: client sets the header.
```

> [!TIP]
> Avoid saying one is more secure. Say each has different threats (CSRF versus XSS) and different mitigations.
<!-- visual:end -->

This is a comprehensive guide to understanding **Cookie Authentication** vs. **JWT (JSON Web Token) Authentication**. This is a critical architectural decision that affects scalability, security, and mobile compatibility.

---

### Part 1: The Core Concept (Stateful vs. Stateless)

To understand the difference, you must first understand how the web works: **HTTP is stateless**. The server forgets you immediately after sending a response. To "remember" a user, we need a mechanism.

#### 1. Cookie Authentication (Stateful)
*   **Concept:** The server creates a session (a block of memory) storing user info. It generates a unique ID for this session (the Session ID). It sends this ID to the browser in a `Set-Cookie` header.
*   **Mechanism:** The browser automatically attaches this cookie to every subsequent request. The server looks at the cookie ID, finds the matching session in memory/DB, and restores the user's state.
*   **Key Phrase:** "I don't know who you are, but here is a ticket (Cookie). I will look you up in my registry (Session) when you come back."

#### 2. JWT Authentication (Stateless)
*   **Concept:** The server creates a "passport" (Token) containing user data (ID, Role, Expiry) and signs it with a secret key. It sends this token to the client. The server does **not** store the token.
*   **Mechanism:** The client must manually send this token (usually in the `Authorization` header). The server verifies the signature. If valid, it trusts the data inside the token without looking up a database.
*   **Key Phrase:** "Here is a signed passport (Token). I trust you based on this document; I don't need to check a registry."

---

### Part 2: Cookie Authentication (Deep Dive)

#### How it works internally
1.  User posts `/Login` with credentials.
2.  Server validates credentials.
3.  Server creates a Session in memory (or Redis). Key: `sess_123`, Value: `{UserId: 1, Role: "Admin"}`.
4.  Server sends response: `Set-Cookie: session_id=sess_123; HttpOnly; Secure`.
5.  Browser stores the cookie.
6.  Next request: Browser automatically sends `Cookie: session_id=sess_123`.
7.  Server middleware intercepts, reads `sess_123`, looks up memory, and populates `HttpContext.User`.

#### Real-Time Example
**Scenario:** A traditional enterprise HR Portal built with ASP.NET Core MVC (Razor Pages).
*   **Why:** The app runs on a single server or a web farm with a shared Redis cache. You want the browser to handle the transmission automatically. You need the ability to revoke access immediately (delete the session from Redis) if the user is fired.

#### Code Implementation (ASP.NET Core)

**Program.cs Setup:**
```csharp
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "MyAppCookie";
        options.LoginPath = "/Account/Login"; // Redirect here if unauthorized
        options.AccessDeniedPath = "/Account/AccessDenied";
        options.ExpireTimeSpan = TimeSpan.FromDays(7);
    });

// For Web Farms, you must use Distributed Cache for Session
// builder.Services.AddDistributedMemoryCache(); 
// builder.Services.AddSession();
```

**Login Logic:**
```csharp
public async Task<IActionResult> Login(string username, string password)
{
    // 1. Verify credentials (Database check)
    if (username == "admin" && password == "password") 
    {
        // 2. Create Claims (The data you want to store about the user)
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.Name, username),
            new Claim(ClaimTypes.Role, "Admin")
        };

        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        var principal = new ClaimsPrincipal(identity);

        // 3. Sign In (Creates cookie and sends Set-Cookie header)
        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);
        
        return RedirectToAction("Index");
    }
    return View();
}
```

**Pros:**
*   **Automatic Handling:** Browser sends cookies automatically; you don't need frontend logic.
*   **Revocation:** You can invalidate a session instantly on the server.
*   **Security:** Supports `HttpOnly` (JS cannot read it) preventing XSS theft.

**Cons:**
*   **CSRF Vulnerable:** Since the browser sends cookies automatically, a hacker can trick a user into clicking a link that transfers money. The browser happily sends the auth cookie. (Requires Anti-Forgery Tokens to fix).
*   **Scalability:** The server must store session state. In a web farm, you need a shared Redis cache.
*   **Mobile Unfriendly:** Native mobile apps (iOS/Android) do not have a "cookie jar" like browsers.

---

### Part 3: JWT Authentication (Deep Dive)

#### Anatomy of a JWT
A JWT is a string: `xxxxx.yyyyy.zzzzz`
1.  **Header (Red):** Algorithm used (e.g., HS256).
2.  **Payload (Purple):** The data (Claims like UserId, Expiry). **Note: This is encoded, not encrypted. Anyone can read it.**
3.  **Signature (Blue):** A mathematical hash of Header + Payload using a Secret Key. This ensures the token wasn't tampered with.

#### Real-Time Example
**Scenario:** A Modern Single Page Application (React/Angular) with a Mobile App (iOS/Android) connecting to a .NET Core Web API.
*   **Why:** The API is stateless. It can handle millions of requests without looking up a session DB. The mobile app can store the token easily. You can share the token across subdomains or different services easily.

#### Code Implementation (ASP.NET Core)

**Program.cs Setup:**
```csharp
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = "MyApp",
        ValidAudience = "MyAppUsers",
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes("MySuperSecretKeyForTesting123!")) // Should be in appsettings
    };
});
```

**Token Generation Service:**
```csharp
public string GenerateToken(string username)
{
    var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes("MySuperSecretKeyForTesting123!"));
    var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);

    var claims = new[]
    {
        new Claim(ClaimTypes.Name, username),
        new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()) // Unique ID for token
    };

    var token = new JwtSecurityToken(
        issuer: "MyApp",
        audience: "MyAppUsers",
        claims: claims,
        expires: DateTime.Now.AddHours(1),
        signingCredentials: credentials);

    return new JwtSecurityTokenHandler().WriteToken(token);
}
```

**Login Endpoint:**
```csharp
[HttpPost("login")]
public IActionResult Login([FromBody] LoginModel model)
{
    // 1. Validate User
    if (model.Username == "admin") 
    {
        // 2. Generate Token
        var token = GenerateToken(model.Username);
        
        // 3. Return Token in Response Body (NOT a cookie)
        return Ok(new { token = token });
    }
    return Unauthorized();
}
```

**Client-Side Usage (JavaScript/Fetch):**
```javascript
// Client must manually store token
localStorage.setItem('token', response.token);

// Client must manually attach token
fetch('/api/secure-data', {
    headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('token')
    }
});
```

**Pros:**
*   **Stateless (Scalable):** The server doesn't store anything. Any server instance can verify the signature.
*   **Mobile Friendly:** Easy to store in mobile app storage.
*   **Cross-Domain:** You can generate a token on `auth.mysite.com` and use it on `api.mysite.com` easily. Cookies are harder to share across domains.
*   **CSRF Immune:** The browser doesn't send the token automatically. The JS code must explicitly attach it.

**Cons:**
*   **Revocation is Hard:** If a user is banned, the server can't "delete" the token because it doesn't have it. The token remains valid until it expires. (Solution: Use short expiry + Refresh Tokens).
*   **XSS Vulnerable:** If your site has a Cross-Site Scripting vulnerability, hackers can steal the token from LocalStorage.
*   **Payload Size:** Cookies are tiny. JWTs can be large if you put too many claims, increasing bandwidth usage.

---

### Part 4: Summary Comparison Table

| Feature | Cookie Authentication | JWT Authentication |
| :--- | :--- | :--- |
| **Storage** | Browser Cookie Jar | Client Storage (Localstorage/Cookie) |
| **Transmission** | Automatic (Browser handles it) | Manual (Client adds `Authorization` header) |
| **Server State** | **Stateful** (Session stored in Memory/DB) | **Stateless** (Server just verifies signature) |
| **Scalability** | Harder (requires distributed cache like Redis) | Easier (no server storage needed) |
| **Mobile Support** | Poor | Excellent |
| **CSRF Risk** | High (Needs Anti-Forgery Tokens) | Low (Requires explicit header) |
| **XSS Risk** | Low (If `HttpOnly` is used) | High (If stored in LocalStorage) |
| **Revocation** | Easy (Delete session from server) | Hard (Wait for expiry or implement Blacklist) |

---

### Part 5: The "Best Practice" Hybrid Approach

In modern web development, we often combine them to get the best of both worlds.

**The Pattern: JWT stored in HttpOnly Cookie.**

1.  Server generates a JWT.
2.  Instead of sending it in the JSON body, the server sends it in a `Set-Cookie` header (marked `HttpOnly` to prevent XSS).
3.  The browser sends the cookie automatically (solving the need for frontend logic).
4.  The server validates the JWT from the cookie (Stateless).

This gives you:
*   **Statelessness** of JWT.
*   **Automatic Transmission** of Cookies.
*   **XSS Protection** of HttpOnly Cookies.

**Code (Hybrid):**
```csharp
// Login
var tokenString = GenerateToken(user);
Response.Cookies.Append("jwt_token", tokenString, new CookieOptions
{
    HttpOnly = true, // JS cannot read it
    Secure = true,   // HTTPS only
    SameSite = SameSiteMode.Strict // CSRF protection
});

// Middleware Configuration
// You still use JwtBearer, but you tell it to read from the cookie instead of the header.
options.Events = new JwtBearerEvents
{
    OnMessageReceived = context =>
    {
        context.Token = context.Request.Cookies["jwt_token"];
        return Task.CompletedTask;
    }
};
```
