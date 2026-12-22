<!-- part: React with a .NET Backend -->
# React and .NET Token Handling Scenarios — Security, UX, Architecture & Errors
> From your notes · React · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Scenario Q&A on token handling in a React and .NET app: security (XSS, CSRF), UX edge cases, scaling, backend details and error handling. Core idea: short-lived access token, httpOnly refresh cookie, one central place that refreshes on 401.

```mermaid
sequenceDiagram
    participant R as React app
    participant A as .NET API
    R->>A: request with access token
    A-->>R: 401 expired
    R->>A: POST refresh (httpOnly cookie)
    A-->>R: new access token
    R->>A: retry original request
    A-->>R: 200 data
```

```mermaid
flowchart LR
    N["Token handling"] --> S["1 Security"]
    N --> U["2 UX and edge cases"]
    N --> G["3 Architecture"]
    N --> B["4 .NET backend"]
    N --> E["5 Error handling"]
    S --> S1["XSS: httpOnly cookie"]
    S --> S2["CSRF: SameSite, token"]
```

### Key points
- **XSS:** anything JS can read (localStorage) can be stolen; keep refresh tokens in httpOnly cookies.
- **CSRF:** cookies are sent automatically, so use `SameSite` and anti-forgery tokens.
- **Access token:** short-lived and kept in memory.
- **Refresh:** one in-flight refresh; queue parallel 401 requests and retry them.
- **Rotation:** issue a new refresh token each time and revoke the old one.
- **Multi-tab:** sync logout across tabs (storage or BroadcastChannel event).
- **Errors:** distinguish 401 (re-authenticate) from 403 (not allowed) and network failure.

### Quick example
```typescript
let refreshing: Promise<string> | null = null;

api.interceptors.response.use(undefined, async (error) => {
  if (error.response?.status !== 401 || error.config._retry) throw error;
  error.config._retry = true;
  refreshing ??= refreshToken().finally(() => (refreshing = null));
  const token = await refreshing;           // all failed calls share one refresh
  error.config.headers.Authorization = `Bearer ${token}`;
  return api(error.config);                 // original request retried once
});
```

> [!TIP]
> Common mistake: firing several refresh calls at once; with rotation, the second one invalidates the first.
<!-- visual:end -->

Here are advanced scenario-based questions and detailed answers regarding Token Handling in a React/.NET application, covering Security, User Experience, Architecture, and Edge Cases.

---

### **Category 1: Security & Vulnerability Scenarios**

#### **Scenario 1: XSS Attack and Token Theft**
**Question:** You stored your JWT in `localStorage` because it was easy to access. A third-party script you included in your React app (e.g., an analytics library) turns out to be malicious. It scrapes `localStorage` and sends user tokens to a hacker.
*   **The Problem:** `localStorage` is accessible by any JavaScript running on your page.
*   **The Solution:** Move sensitive tokens to **HttpOnly Cookies**.
*   **Implementation Change:**
    1.  **React Login:** You send credentials.
    2.  **.NET Response:** The server sets the `Set-Cookie` header on the response. The React code does *not* handle the token in the response body.
    3.  **React API Calls:** Set `withCredentials: true` in Axios so the browser automatically sends the cookie.

**Code Sample (React Axios Config for Cookies):**
```javascript
const api = axios.create({
  baseURL: 'https://api.yourapp.com',
  withCredentials: true, // Important: Sends HttpOnly cookies automatically
});

// No need to manually add Authorization header for cookies
// api.interceptors.request.use(...) is simplified
```

**Code Sample (.NET Controller for Cookie):**
```csharp
[HttpPost("login")]
public async Task<IActionResult> Login(LoginDto dto)
{
    // ... validation logic ...
    
    var tokenString = _tokenService.GenerateToken(user);
    
    // Set HttpOnly Cookie
    Response.Cookies.Append("refreshToken", tokenString, new CookieOptions
    {
        HttpOnly = true, // JS cannot read this
        Secure = true,   // HTTPS only
        SameSite = SameSiteMode.Strict, // CSRF protection
        Expires = DateTimeOffset.UtcNow.AddDays(7)
    });

    return Ok(new { AccessToken = accessToken }); // Return access token in body, or another cookie
}
```

#### **Scenario 2: CSRF (Cross-Site Request Forgery) Attack**
**Question:** You switched to HttpOnly cookies for security. Now, a user visits a malicious website that has a hidden form posting to `your-api.com/api/transfer-money`. Since the browser sends cookies automatically, the transfer happens!
*   **The Problem:** Cookies are sent automatically with every request to the domain, even if the request originates from a different site.
*   **The Solution:** Use **Anti-Forgery Tokens (CSRF Tokens)** or configure **SameSite** cookies.

**Implementation:**
1.  **SameSite=Strict:** The browser only sends cookies if the request originates from *your* site. This is the modern standard solution.
2.  **CSRF Token (Double Submit Cookie):**
    *   Server generates a CSRF token, sends it in a readable cookie or header.
    *   React reads this token and adds it to the header of every non-GET request (e.g., `X-XSRF-TOKEN`).
    *   .NET validates if the header matches the cookie.

---

### **Category 2: User Experience & Edge Cases**

#### **Scenario 3: Idle Timeout (Auto-Logout)**
**Question:** The business requires that if a user is inactive for 30 minutes, they must be logged out, even if their token is valid for 1 hour.
*   **The Logic:** You need a client-side timer independent of the JWT expiration.
*   **Implementation:** Reset a timer on every user interaction (mousemove, click, keypress).

**Code Sample:**
```javascript
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const IDLE_TIMEOUT = 30 * 60 * 1000; // 30 minutes

export const useIdleTimeout = () => {
  const timerRef = useRef(null);
  const navigate = useNavigate();

  const resetTimer = () => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      // Logout logic here
      localStorage.clear();
      navigate('/login');
      alert('Session expired due to inactivity.');
    }, IDLE_TIMEOUT);
  };

  useEffect(() => {
    // Events to listen to
    const events = ['mousemove', 'keypress', 'click', 'scroll'];
    
    // Attach listeners
    events.forEach((event) => {
      window.addEventListener(event, resetTimer);
    });

    // Start timer
    resetTimer();

    // Cleanup
    return () => {
      events.forEach((event) => {
        window.removeEventListener(event, resetTimer);
      });
      clearTimeout(timerRef.current);
    };
  }, []);
};
```

#### **Scenario 4: Network Failure During Token Refresh**
**Question:** The Access Token expires. The Refresh Token request fires. However, the user's internet cuts out. The `refresh` API call fails. Currently, the user sees a generic error and is stuck.
*   **The Fix:** Distinguish between *validation failure* (401) and *network failure*.
*   **Implementation:** If the refresh call fails due to a network error, do not logout immediately. Show a "Connection Lost" modal and allow the user to "Retry" the action.

**Code Snippet (Interceptor catch block):**
```javascript
// Inside the interceptor catch block for the refresh call
catch (refreshError) {
  if (!refreshError.response) {
     // Network error (no response from server)
     // Don't logout. Show a "Retry" button in the UI.
     console.error("Network error, cannot refresh token.");
     // Optionally store the failed request to retry later
  } else {
     // 400/401 error - Token is actually invalid
     logoutUser();
  }
}
```

---

### **Category 3: Architecture & Scaling**

#### **Scenario 5: Microservices - Who Validates the Token?**
**Question:** Your React app talks to an API Gateway (.NET YARP/Ocelot). Behind it sits a User Service and an Order Service. Does every service validate the JWT?
*   **Approach A (Gateway Validation):** The API Gateway validates the JWT. It extracts the `userId` and `role`, and passes them as custom headers (e.g., `X-User-Id`) to internal services.
    *   *Pros:* Internal services are simpler; no JWT library needed.
    *   *Cons:* Trust boundary issues. If someone bypasses the Gateway, security breaks.
*   **Approach B (Token Propagation):** The Gateway passes the JWT token to the downstream service headers. Each service validates the JWT using the same Secret Key or Public Key.
    *   *Pros:* More secure; services are independently secure.
    *   *Cons:* Slight performance overhead for validation on every service.

**Recommendation:** Use Approach B (Token Propagation) for high security.

#### **Scenario 6: Real-Time Authentication (SignalR/WebSockets)**
**Question:** You are using SignalR for real-time chat. How do you authenticate the WebSocket connection? You can't add an `Authorization` header to a standard WebSocket handshake in the browser.
*   **Solution:** Use the **Query String** or **AccessTokenProvider**.

**Code Sample (React SignalR):**
```javascript
const connection = new HubConnectionBuilder()
  .withUrl('https://api.yourapp.com/chatHub', {
    accessTokenFactory: () => {
      // React provides the token from memory/storage
      return localStorage.getItem('accessToken');
    }
  })
  .build();

// .NET Backend: The SignalR middleware automatically reads this token 
// from the query string (access_token) and validates it.
```

---

### **Category 4: Advanced .NET Backend Scenarios**

#### **Scenario 7: "Remember Me" Functionality**
**Question:** How do you implement a "Remember Me" checkbox on login?
*   **Logic:** It affects the **Refresh Token Expiration**, not the Access Token.
*   **Implementation:**
    *   **Unchecked:** Refresh Token expires in 1 Hour (Session sliding).
    *   **Checked:** Refresh Token expires in 30 Days.

**Code Sample (.NET):**
```csharp
public async Task<IActionResult> Login(LoginDto dto)
{
    // ... auth logic ...
    
    int refreshTokenValidityDays = dto.RememberMe ? 30 : 1; // Or hours

    var refreshToken = GenerateRefreshToken();
    
    // Save to DB with specific expiry
    user.RefreshTokenExpiryTime = DateTime.Now.AddDays(refreshTokenValidityDays);
    
    // Set cookie or return in response
    return Ok(new { ... });
}
```

#### **Scenario 8: Limiting Concurrent Sessions**
**Question:** A user logs in on Device A. Then they log in on Device B. You want to invalidate the session on Device A.
*   **Logic:** When a new login happens, you must invalidate the *previous* Refresh Token.
*   **Implementation:**
    1.  In the `User` table in the database, store a `CurrentRefreshToken` and `RefreshTokenExpiryTime`.
    2.  When a user logs in (Device B), overwrite the `CurrentRefreshToken` in the DB with a new value.
    3.  When Device A tries to refresh its token, the database checks if the token sent by Device A matches `CurrentRefreshToken`.
    4.  Since Device B overwrote it, Device A's token will not match.
    5.  Return 401 -> Logout Device A.

---

### **Category 5: Error Handling Scenarios**

#### **Scenario 9: Clock Skew (Time Mismatch)**
**Question:** The user's computer clock is set 5 minutes into the future. Your app logs them in, and immediately says "Session Expired". Why?
*   **The Problem:** JWTs have `nbf` (Not Before) and `iat` (Issued At) claims. If the server creates a token at 12:00, and the user's clock thinks it is 12:06, but the user's clock is actually wrong... wait, usually the problem is the other way around.
*   **Actual Problem:** If the server creates a token at 12:05, but the client thinks it's 12:00 (Client is behind), the token might work. The common issue is the server validates `exp` (expiration).
*   **Solution:** .NET JWT validation has a `ClockSkew` property. By default, it allows a 5-minute buffer. If your users report immediate logouts, you might need to increase this buffer or ensure server time sync.

**Code Sample (.NET Program.cs):**
```csharp
options.TokenValidationParameters = new TokenValidationParameters
{
    // ... other settings ...
    ClockSkew = TimeSpan.FromMinutes(2) // Allows 2 min difference between server and token times
};
```

#### **Scenario 10: Invalidating User Roles Immediately**
**Question:** An Admin gets demoted to a regular User. You update the database. However, their JWT still says "Role: Admin" and is valid for 10 more minutes. They can still access Admin routes.
*   **Solutions:**
    1.  **Short Expiry:** Make Access Tokens very short (e.g., 2 mins). High security apps use this.
    2.  **Version Claim (Security Stamp):** Add a `SecurityStamp` or `TokenVersion` claim to the JWT. Store this version in the DB.
        *   Login: JWT gets version "v1".
        *   Role Change: DB updates version to "v2".
        *   Request: Middleware checks if JWT version matches DB version. "v1" != "v2" -> Reject.
    3.  **Blacklist:** Store revoked tokens in Redis. Check Redis on every request.

<!-- examples:start -->
## More examples & practice

The scenarios in this note describe fixes in words or with short fragments. These examples turn five of them into complete React and ASP.NET Core 8 code: CSRF protection, a refresh that survives network loss, SignalR authentication, "Remember me" with single-session login, and instant role revocation.

### Example 1 — CSRF protection for a cookie-based SPA (Scenario 2)
The note says to send an `X-XSRF-TOKEN` header and have .NET validate it, but shows no code. The API hands out a readable token cookie, and a filter validates the header on every write request.
```csharp
// Program.cs (.NET 8)
using Microsoft.AspNetCore.Antiforgery;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddAntiforgery(o => o.HeaderName = "X-XSRF-TOKEN");
var app = builder.Build();

// 1. The SPA calls this once after login (or on startup)
app.MapGet("/api/antiforgery", (IAntiforgery antiforgery, HttpContext ctx) =>
{
    var tokens = antiforgery.GetAndStoreTokens(ctx);        // also sets the hidden cookie
    ctx.Response.Cookies.Append("XSRF-TOKEN", tokens.RequestToken!, new CookieOptions
    {
        HttpOnly = false,                                    // JavaScript must read this one
        Secure = true,
        SameSite = SameSiteMode.Strict
    });
    return Results.NoContent();
});

// 2. Endpoint filter that rejects requests without a matching header
var protectedApi = app.MapGroup("/api").AddEndpointFilter(async (context, next) =>
{
    var method = context.HttpContext.Request.Method;
    if (!HttpMethods.IsGet(method) && !HttpMethods.IsHead(method))
    {
        var af = context.HttpContext.RequestServices.GetRequiredService<IAntiforgery>();
        try { await af.ValidateRequestAsync(context.HttpContext); }
        catch (AntiforgeryValidationException) { return Results.StatusCode(StatusCodes.Status400BadRequest); }
    }
    return await next(context);
});

protectedApi.MapPost("/transfer-money", (TransferDto dto) => Results.Ok(new { dto.To, dto.Amount }));

app.Run();

record TransferDto(string To, decimal Amount);
```
```ts
// api.ts - Axios copies the XSRF-TOKEN cookie into the X-XSRF-TOKEN header on same-origin requests
import axios from "axios";

export const api = axios.create({
  baseURL: "/",
  withCredentials: true,
  xsrfCookieName: "XSRF-TOKEN",
  xsrfHeaderName: "X-XSRF-TOKEN",
});

await api.get("/api/antiforgery");                                   // get the token cookie
await api.post("/api/transfer-money", { to: "ACC-2", amount: 50 });  // header is added automatically
```
```text
Hidden form on evil.com posts to /api/transfer-money -> 400 Bad Request (no header, and the site cannot read your cookie)
Your React app posts the same request                -> 200 OK
```
**Why it matters:** `SameSite=Strict` already blocks most cross-site requests. The token adds a second layer for older browsers and for sibling subdomains.

### Example 2 — A refresh that survives a network failure (Scenario 4)
The note says "do not log out on a network error", but not how to tell the two cases apart or how to let the user retry. This interceptor logs out only when the server says the refresh token is invalid.
```ts
import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

type Retryable = InternalAxiosRequestConfig & { _retry?: boolean };
export const api = axios.create({ baseURL: "/api", withCredentials: true });

let accessToken: string | null = null;
let refreshing: Promise<string> | null = null;

// Simple store the UI can subscribe to (for a "Connection lost" banner)
export const connection = { lost: false, listeners: new Set<() => void>() };
const setLost = (v: boolean) => { connection.lost = v; connection.listeners.forEach((l) => l()); };

api.interceptors.request.use((c) => {
  if (accessToken) c.headers.Authorization = `Bearer ${accessToken}`;
  return c;
});

function refresh(): Promise<string> {
  refreshing ??= axios
    .post<{ accessToken: string }>("/api/auth/refresh", null, { withCredentials: true })
    .then((r) => r.data.accessToken)
    .finally(() => { refreshing = null; });
  return refreshing;
}

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as Retryable | undefined;
    if (error.response?.status !== 401 || !original || original._retry) throw error;
    original._retry = true;

    try {
      accessToken = await refresh();
      setLost(false);
      original.headers.Authorization = `Bearer ${accessToken}`;
      return api(original);
    } catch (e) {
      const refreshError = e as AxiosError;
      if (!refreshError.response) {
        setLost(true);                       // no response = network problem: keep the session
        throw error;                         // the UI shows "Connection lost" with a Retry button
      }
      accessToken = null;                    // 400/401 from the server = the session is really over
      window.location.assign("/login");
      throw error;
    }
  }
);
```
```text
Wi-Fi drops, access token expired -> refresh has no response  -> connection.lost = true, user stays on the page
User clicks Retry                 -> the same call runs again   -> refresh succeeds, banner disappears
Refresh cookie expired            -> server answers 401         -> redirect to /login
```
**Why it matters:** `error.response` is `undefined` for network failures, and that single check separates "offline" from "logged out".

### Example 3 — Authenticating SignalR with a bearer token (Scenario 6)
The note says the SignalR middleware "automatically reads" `access_token` from the query string. It does not: you must tell the JWT bearer handler to do it, and only for hub paths.
```csharp
// Program.cs
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidateAudience = true,
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]!)),
        };

        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var token = context.Request.Query["access_token"];
                if (!string.IsNullOrEmpty(token) &&
                    context.HttpContext.Request.Path.StartsWithSegments("/chatHub"))
                {
                    context.Token = token;           // only for the hub, never for normal APIs
                }
                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddSignalR();
// ...
app.MapHub<ChatHub>("/chatHub");

[Authorize]
public class ChatHub : Hub
{
    public Task Send(string message) =>
        Clients.All.SendAsync("message", Context.User!.Identity!.Name, message);
}
```
```tsx
// React: @microsoft/signalr
import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr";
import { useEffect, useState } from "react";
import { getAccessToken } from "./auth";   // reads the in-memory token

export function useChat() {
  const [messages, setMessages] = useState<string[]>([]);

  useEffect(() => {
    const connection = new HubConnectionBuilder()
      .withUrl("/chatHub", { accessTokenFactory: () => getAccessToken() ?? "" }) // called on every (re)connect
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    connection.on("message", (user: string, text: string) =>
      setMessages((m) => [...m, `${user}: ${text}`])
    );
    connection.start().catch(console.error);

    return () => { void connection.stop(); };
  }, []);

  return messages;
}
```
> [!WARNING]
> Tokens in a query string can end up in server logs. Keep access tokens short-lived, and avoid logging full URLs for the hub path.

**Why it matters:** `accessTokenFactory` runs again after a reconnect, so a refreshed token is picked up without extra code. This also removes the need to read the token from `localStorage` as in the note.

### Example 4 — "Remember me" with hashed refresh tokens and one active session (Scenarios 7 and 8)
The note stores `CurrentRefreshToken` in plain text on the user row and uses `DateTime.Now`. Better: store only a hash, use UTC, and keep one row per token so you can revoke old ones.
```csharp
using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;

public class RefreshToken
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public string TokenHash { get; set; } = "";
    public DateTime ExpiresUtc { get; set; }
    public DateTime? RevokedUtc { get; set; }
}

public record LoginDto(string Email, string Password, bool RememberMe);

static class Tokens
{
    public static string NewRaw() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));
    public static string Hash(string raw) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(raw)));
}

// Program.cs
app.MapPost("/api/auth/login", async (LoginDto dto, AppDb db, IAuthService auth, HttpContext ctx) =>
{
    var user = await auth.ValidateCredentialsAsync(dto.Email, dto.Password);   // your own service
    if (user is null) return Results.Unauthorized();

    // Single session: revoke every active refresh token of this user
    await db.RefreshTokens
        .Where(t => t.UserId == user.Id && t.RevokedUtc == null)
        .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedUtc, DateTime.UtcNow));

    var lifetime = dto.RememberMe ? TimeSpan.FromDays(30) : TimeSpan.FromHours(1);
    var raw = Tokens.NewRaw();

    db.RefreshTokens.Add(new RefreshToken
    {
        UserId = user.Id,
        TokenHash = Tokens.Hash(raw),                 // the raw value is never stored
        ExpiresUtc = DateTime.UtcNow + lifetime
    });
    await db.SaveChangesAsync();

    ctx.Response.Cookies.Append("refreshToken", raw, new CookieOptions
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.Strict,
        Path = "/api/auth",
        // Remember me: persistent cookie. Otherwise a session cookie that ends with the browser.
        Expires = dto.RememberMe ? DateTimeOffset.UtcNow + lifetime : null
    });

    return Results.Ok(new { accessToken = auth.CreateAccessToken(user) });
});

app.MapPost("/api/auth/refresh", async (AppDb db, HttpContext ctx) =>
{
    var raw = ctx.Request.Cookies["refreshToken"];
    if (string.IsNullOrEmpty(raw)) return Results.Unauthorized();

    var hash = Tokens.Hash(raw);
    var token = await db.RefreshTokens.SingleOrDefaultAsync(t => t.TokenHash == hash);

    // Unknown, revoked (Device A after Device B logged in) or expired
    if (token is null || token.RevokedUtc is not null || token.ExpiresUtc <= DateTime.UtcNow)
        return Results.Unauthorized();

    // ... issue a new access token (and rotate the refresh token) here
    return Results.Ok();
});
```
```text
Device A logs in           -> token row #1 active
Device B logs in           -> row #1 gets RevokedUtc, row #2 active
Device A calls /refresh    -> hash matches row #1, but it is revoked -> 401 -> Device A is logged out
```
**Why it matters:** if the database leaks, hashes cannot be used as cookies. A session cookie (no `Expires`) also makes "unchecked" really mean "until the browser closes".

### Example 5 — Revoking a demoted admin immediately with a security stamp (Scenario 10)
The note lists three options. This is the "version claim" option in code, with the check done in the JWT middleware so every API gets it without extra attributes.
```csharp
// Login: put the stamp in the access token
var claims = new[]
{
    new Claim(JwtRegisteredClaimNames.Sub, user.Id),
    new Claim(ClaimTypes.Role, user.Role),
    new Claim("stamp", user.SecurityStamp)          // e.g. a Guid string stored on the user row
};

// Program.cs
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.TokenValidationParameters = new TokenValidationParameters
        {
            // ... issuer, audience, key ...
            ClockSkew = TimeSpan.FromSeconds(30)    // default is 5 minutes, which extends every token
        };

        o.Events = new JwtBearerEvents
        {
            OnTokenValidated = async ctx =>
            {
                var cache = ctx.HttpContext.RequestServices.GetRequiredService<IMemoryCache>();
                var userId = ctx.Principal!.FindFirstValue(ClaimTypes.NameIdentifier)!;   // from "sub"
                var tokenStamp = ctx.Principal.FindFirstValue("stamp");

                var currentStamp = await cache.GetOrCreateAsync($"stamp:{userId}", async entry =>
                {
                    entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(30);   // small cache
                    var db = ctx.HttpContext.RequestServices.GetRequiredService<AppDb>();
                    return await db.Users.Where(u => u.Id == userId)
                                         .Select(u => u.SecurityStamp)
                                         .FirstOrDefaultAsync();
                });

                if (currentStamp is null || currentStamp != tokenStamp)
                    ctx.Fail("The token is no longer valid.");
            }
        };
    });

// Demoting a user: change role AND stamp
user.Role = "User";
user.SecurityStamp = Guid.NewGuid().ToString();
await db.SaveChangesAsync();
```
```text
10:00 Admin token issued (stamp = A1)
10:02 Admin demoted, DB stamp = B2
10:03 Request with the old token -> stamp A1 != B2 -> 401 (within about 30 seconds because of the cache)
```
**Why it matters:** you pay one cheap cached lookup per request instead of keeping a blacklist, and the 30-second cache is the maximum delay before a role change takes effect.

### Practice
1. In Example 2, what goes wrong if the code logs out on every refresh failure?
   **Answer:** A user who walks through a tunnel or loses Wi-Fi for a few seconds would be sent to `/login` and lose unsaved work, even though their session is still valid. Only a server response (400/401) proves the refresh token is bad.
2. Scenario 9 describes clock skew. What does `ClockSkew = TimeSpan.Zero` do?
   **Answer:** The server rejects a token the moment its `exp` time passes. The default 5-minute skew accepts tokens up to 5 minutes after expiry, which hides small time differences between servers but also lets short-lived tokens live longer than planned.
3. Why is the refresh cookie in Example 4 limited with `Path = "/api/auth"`?
   **Answer:** The browser then sends it only to the auth endpoints, not with every API call, which reduces exposure and request size.
<!-- examples:end -->
