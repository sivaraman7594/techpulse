<!-- part: Authentication, Tokens, JWT & OAuth -->
# OAuth 2.0 In-Depth — Grant Types, OIDC & ASP.NET Core Implementation
> From your notes · Token · updated 10 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> OAuth 2.0 is an authorization framework that lets an app get limited, expiring access to a user's data through tokens, without ever seeing the user's password.

```mermaid
sequenceDiagram
    participant U as Resource owner
    participant C as Client app
    participant A as Authorization server
    participant R as Resource server
    C->>A: Redirect user with scopes
    U->>A: Sign in and consent
    A-->>C: Authorization code
    C->>A: Code + client secret (+ PKCE)
    A-->>C: Access token
    C->>R: API call with access token
    R-->>C: Protected data
```

### Key points
- **Resource owner** is the user; **client** is the app; **authorization server** issues tokens; **resource server** hosts the API.
- **Authorization Code flow** (with PKCE) is the standard for web, SPA and mobile apps.
- **Client Credentials flow** is for machine-to-machine calls with no user.
- **Scopes** define exactly what access is granted.
- **Access token** is short-lived; a **refresh token** gets a new one.
- **Implicit and password flows** are legacy and should be avoided in new apps.
- **OpenID Connect** adds authentication (an ID token) on top of OAuth 2.0.

### Quick example
```csharp
builder.Services.AddAuthentication(o =>
{
    o.DefaultScheme = "Cookies";
    o.DefaultChallengeScheme = "oidc";
})
.AddCookie("Cookies")
.AddOpenIdConnect("oidc", o =>
{
    o.Authority = "https://login.example.com";
    o.ClientId = "web-app";
    o.ResponseType = "code";   // Authorization Code flow
    o.UsePkce = true;
});
// The user is redirected to sign in, then returns with a code
```

> [!TIP]
> Remember that OAuth 2.0 is about authorization, not authentication. Authentication needs OpenID Connect.
<!-- visual:end -->

This is a comprehensive guide to **OAuth 2.0 (Open Authorization)**. While the previous answer explained how to handle tokens (JWT/Cookies), OAuth 2.0 explains **how to get those tokens** and how to grant limited access to your resources without sharing your password.

---

### Part 1: The Core Concept (The "Valet Key" Analogy)

OAuth 2.0 is an **authorization framework** (not a protocol, strictly speaking, because it has extensions).

**The Analogy:**
Imagine you go to a hotel. You have a suitcase (Your Data). You want the Bellboy (Client App) to take your suitcase to your room.
*   **The Old Way (Basic Auth):** You give the Bellboy your Master Key (Password). Now he has access to your room, the safe, and the pool. He could make copies of the key. This is unsafe.
*   **The OAuth Way:** You go to the Front Desk (Authorization Server). You say, "Give the Bellboy a key card that only opens the service elevator and Room 301, and it expires in 1 hour."
    *   You hand the Bellboy this special **Access Token** (Key Card).
    *   He never sees your Master Key (Password).
    *   He can only do what you allowed (Scopes).

---

### Part 2: The Key Actors (The Cast)

To understand the flow, you must know the players:

1.  **Resource Owner (User):** The person who owns the data (You).
2.  **Client:** The application requesting access (e.g., Canva, Spotify Web Player).
3.  **Authorization Server:** The "Front Desk" that issues tokens (e.g., Google, Facebook, Auth0, IdentityServer).
4.  **Resource Server:** The API holding the data (e.g., Google Drive API, Spotify API).

---

### Part 3: The Grant Types (The "Flows")

OAuth 2.0 defines different "flows" for different scenarios.

#### 1. Authorization Code Flow (The Standard)
**Used for:** Server-side web apps (ASP.NET Core, Node.js). **Most Secure.**

**How it works:**
1.  **Redirect:** User clicks "Login with Google". The app redirects the browser to Google's login page.
2.  **Authentication:** User logs in on Google's site.
3.  **Code:** Google redirects back to your app with a temporary **Authorization Code** in the URL (e.g., `?code=xyz`). **Note:** This code is not the token yet.
4.  **Exchange (Back-Channel):** Your server backend takes this code and sends a secret POST request to Google (including a `client_secret`).
5.  **Token:** Google validates the code and secret, and returns an **Access Token** (JWT).

**Why is this safe?**
The Access Token is never exposed to the browser/frontend. The browser only sees the temporary code, which is useless without the `client_secret` known only by your server.

#### 2. Client Credentials Flow
**Used for:** Machine-to-Machine communication (Microservices, Background Workers). No user involved.

**How it works:**
1.  Service A sends its `Client ID` and `Client Secret` directly to the Auth Server.
2.  Auth Server returns an Access Token.
3.  Service A calls Service B using that token.

#### 3. Authorization Code + PKCE (Mobile & SPAs)
**Used for:** Mobile Apps (iOS/Android) and Single Page Apps (React/Angular).

**The Problem:** These apps cannot keep a `Client Secret` safe because the code is downloaded to the user's device (decompilation risk).
**The Solution:** PKCE (Proof Key for Code Exchange).
*   The app generates a random string (Code Verifier) and a hash of it (Code Challenge).
*   It sends the hash during the login redirect.
*   When exchanging the code for a token, it sends the original string.
*   The Auth Server verifies the hash matches the string. This proves the requester is the same one who started the login, eliminating the need for a static secret.

---

### Part 4: Real-Time Scenario (Login with Google)

**Scenario:** A user wants to print photos using a website `PrintMyPhotos.com` (Client). The photos are stored in Google Drive (Resource Server).

1.  **Consent:** User clicks "Import from Google Drive".
2.  **Redirect:** `PrintMyPhotos` redirects the user to `accounts.google.com`.
    *   *Query Params:* `client_id`, `redirect_uri`, `scope=drive.readonly`, `response_type=code`.
3.  **Login:** User logs into Google. Google asks: *"PrintMyPhotos wants to view your Google Drive photos. Allow?"*
4.  **Code:** User clicks "Allow". Google redirects back to `PrintMyPhotos/callback?code=AUTH_CODE_123`.
5.  **Exchange:** `PrintMyPhotos` backend server POSTs to Google:
    *   *Body:* `code=AUTH_CODE_123`, `client_id=ABC`, `client_secret=SECRET`.
6.  **Token Issuance:** Google verifies and returns:
    *   `access_token`: "eyJhbGc..." (Valid for 1 hour).
    *   `refresh_token`: "Rt_..." (Valid for months).
7.  **Access:** `PrintMyPhotos` calls `googleapis.com/drive/v3/files` with header `Authorization: Bearer eyJhbGc...`.
8.  **Result:** Google Drive API returns the photos.

---

### Part 5: Code Implementation (ASP.NET Core)

We will implement the **Authorization Code Flow** using Microsoft's generic OAuth handler.

**1. Register the Service (Program.cs)**
This tells your app how to talk to an external provider (e.g., GitHub, Google, or a custom Auth0 instance).

```csharp
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.OAuth;

var builder = WebApplication.CreateBuilder(args);

// Add Authentication services
builder.Services.AddAuthentication(options =>
{
    options.DefaultScheme = CookieAuthenticationDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = "MyOAuthProvider"; // Name of our provider
})
.AddCookie() // We still use cookies to persist the login locally
.AddOAuth("MyOAuthProvider", options =>
{
    // 1. Configuration (Usually from appsettings.json)
    options.ClientId = "your_client_id";
    options.ClientSecret = "your_client_secret"; // Keep this safe!
    
    // 2. The Endpoints (Discovery Document from your Auth Server)
    options.AuthorizationEndpoint = "https://auth.example.com/authorize";
    options.TokenEndpoint = "https://auth.example.com/oauth/token";
    
    // 3. Scopes (Permissions requested)
    options.Scope.Add("profile");
    options.Scope.Add("email");

    // 4. Callback Path (Must match the one registered in Auth Server)
    options.CallbackPath = new PathString("/signin-oauth");

    // 5. Event Handlers (The "Glue")
    options.Events = new OAuthEvents
    {
        OnCreatingTicket = async context =>
        {
            // This runs after we successfully get the Access Token.
            // We can use the token to get user data (UserInfo Endpoint)
            
            // Example: Call /userinfo endpoint with the access token
            var request = new HttpRequestMessage(HttpMethod.Get, "https://auth.example.com/userinfo");
            request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", context.AccessToken);
            
            var response = await context.Backchannel.SendAsync(request);
            var user = System.Text.Json.JsonDocument.Parse(await response.Content.ReadAsStringAsync());

            // Add claims to the local User Identity
            context.Identity.AddClaim(new Claim(ClaimTypes.Name, user.RootElement.GetProperty("name").GetString()));
            context.Identity.AddClaim(new Claim("access_token", context.AccessToken)); // Store token if needed
        }
    };
});

var app = builder.Build();

app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/login", async context => 
{
    // This triggers the OAuth Challenge (Redirects to Auth Server)
    await context.ChallengeAsync("MyOAuthProvider", new AuthenticationProperties { RedirectUri = "/" });
});

app.Run();
```

---

### Part 6: Access Tokens vs. Refresh Tokens

#### Access Token
*   **Purpose:** Access resources.
*   **Lifetime:** Short (e.g., 5 minutes to 1 hour).
*   **Storage:** In Memory (or HttpOnly Cookie).
*   **Risk:** If stolen, the hacker has access until it expires.

#### Refresh Token
*   **Purpose:** Get a new Access Token when the current one expires.
*   **Lifetime:** Long (Days/Months).
*   **Storage:** Securely in Database (hashed) or HttpOnly Cookie.
*   **Flow:**
    1.  App tries API -> Fails (401 Unauthorized).
    2.  App sends Refresh Token to Auth Server.
    3.  Auth Server issues new Access Token (and maybe a new Refresh Token).
*   **Revocation:** If a user changes their password, the Auth Server should invalidate all Refresh Tokens, forcing a re-login.

---

### Part 7: OAuth 2.0 vs. OpenID Connect (OIDC)

This is the most common confusion point.

*   **OAuth 2.0:** Is about **Authorization** (Access).
    *   *Question:* "Can this app read my Google Drive?"
    *   *Result:* An Access Token.
*   **OpenID Connect (OIDC):** Is an identity layer **on top** of OAuth 2.0.
    *   *Question:* "Who is this user?"
    *   *Result:* An `id_token` (a JWT specifically containing user profile info) + Access Token.

**Real World Example:**
*   **"Login with Google" button** is actually **OIDC**. You are authenticating the user (Who are you?) and authorizing the app (Can I have your email?).
*   **"Connect Stripe to your shop"** is pure **OAuth 2.0**. You don't care who the user is personally, you just want permission to process payments on their behalf.

### Summary Checklist
1.  **Delegated Authorization:** Never share passwords. Give tokens.
2.  **Scopes:** Limit what the token can do (e.g., `read:contacts` vs `write:contacts`).
3.  **Flows:**
    *   Server-Side Web App -> **Auth Code Flow**.
    *   Mobile/SPA -> **Auth Code + PKCE**.
    *   Machine/Service -> **Client Credentials**.
4.  **Tokens:** Access Token (Short life) + Refresh Token (Long life).

<!-- examples:start -->
## More examples & practice

The note explains the OAuth 2.0 flows in words and shows one OAuth handler setup. These examples make the flows concrete: PKCE step by step, client credentials with token caching, a scope check in the API, the refresh token grant, and an OpenID Connect login that keeps the tokens.

### Example 1 — PKCE step by step: verifier, challenge and token request
The note describes PKCE as "a random string and a hash of it". Here is the actual calculation and the two requests it protects. (Libraries do this for you, but you should know what they send.)
```csharp
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.WebUtilities;

static string Base64Url(byte[] bytes) =>
    Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

var verifier  = Base64Url(RandomNumberGenerator.GetBytes(32));                 // kept secret in the app
var challenge = Base64Url(SHA256.HashData(Encoding.ASCII.GetBytes(verifier))); // sent in the redirect
var state     = Base64Url(RandomNumberGenerator.GetBytes(16));                 // checked on return (anti-CSRF)

var url = QueryHelpers.AddQueryString("https://auth.example.com/authorize", new Dictionary<string, string?>
{
    ["response_type"] = "code",
    ["client_id"] = "spa-client",
    ["redirect_uri"] = "https://app.example.com/callback",
    ["scope"] = "openid profile read:contacts",
    ["state"] = state,
    ["code_challenge"] = challenge,
    ["code_challenge_method"] = "S256"
});
Console.WriteLine(url);
```
Example values from the PKCE specification (RFC 7636):
```text
verifier  = dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk
challenge = E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
```
After the user signs in, the app gets `?code=AUTH_CODE_123&state=...`. It first checks that `state` equals the value it stored, then exchanges the code, sending the **verifier** and no client secret:
```bash
curl -X POST https://auth.example.com/oauth/token \
  -d "grant_type=authorization_code" \
  -d "code=AUTH_CODE_123" \
  -d "redirect_uri=https://app.example.com/callback" \
  -d "client_id=spa-client" \
  -d "code_verifier=dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
```
```json
{ "access_token": "eyJhbGciOi...", "token_type": "Bearer", "expires_in": 3600, "refresh_token": "Rt_8f2a..." }
```
**Why it matters:** if an attacker steals the authorization code from the redirect URL, the code is useless without the verifier, which never left the app. The server checks `SHA256(verifier) == challenge`.

### Example 2 — Client credentials flow with token caching
For service-to-service calls the note says "send client id and secret, get a token". A real worker should not request a new token for every call. This provider caches the token until shortly before it expires.
```csharp
public record TokenResponse(
    [property: JsonPropertyName("access_token")] string AccessToken,
    [property: JsonPropertyName("expires_in")] int ExpiresIn);

public class MachineTokenProvider(IHttpClientFactory factory, IMemoryCache cache, IConfiguration config)
{
    public async Task<string> GetTokenAsync(CancellationToken ct = default)
    {
        var token = await cache.GetOrCreateAsync("m2m-token", async entry =>
        {
            var http = factory.CreateClient("auth");     // BaseAddress = https://auth.example.com/
            var response = await http.PostAsync("oauth/token", new FormUrlEncodedContent(
                new Dictionary<string, string>
                {
                    ["grant_type"] = "client_credentials",
                    ["client_id"] = config["OAuth:ClientId"]!,
                    ["client_secret"] = config["OAuth:ClientSecret"]!,
                    ["scope"] = "orders.read"
                }), ct);
            response.EnsureSuccessStatusCode();

            var body = (await response.Content.ReadFromJsonAsync<TokenResponse>(ct))!;
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(body.ExpiresIn - 60); // renew 1 min early
            return body.AccessToken;
        });
        return token!;
    }
}

// Program.cs
builder.Services.AddMemoryCache();
builder.Services.AddSingleton<MachineTokenProvider>();
builder.Services.AddHttpClient("auth", c => c.BaseAddress = new Uri("https://auth.example.com/"));
```
```text
Call 1 (cache empty)  -> POST /oauth/token ... then GET /orders
Call 2 .. Call 500    -> GET /orders only (token reused)
After 59 minutes      -> POST /oauth/token again
```
**Why it matters:** token endpoints are rate limited, and each token request adds latency. Reusing the token is both faster and kinder to the authorization server.

### Example 3 — Checking scopes in the resource server
Scopes "define what access is granted", but the API has to enforce them. A scope arrives as one space-separated claim, so a small authorization handler splits it.
```csharp
public class ScopeRequirement(string scope) : IAuthorizationRequirement
{
    public string Scope { get; } = scope;
}

public class ScopeHandler : AuthorizationHandler<ScopeRequirement>
{
    protected override Task HandleRequirementAsync(
        AuthorizationHandlerContext context, ScopeRequirement requirement)
    {
        // "scope": "openid profile read:contacts"   (some providers use "scp" instead)
        var scopes = context.User.FindAll("scope")
            .SelectMany(c => c.Value.Split(' ', StringSplitOptions.RemoveEmptyEntries));

        if (scopes.Contains(requirement.Scope))
            context.Succeed(requirement);

        return Task.CompletedTask;
    }
}

// Program.cs
builder.Services.AddSingleton<IAuthorizationHandler, ScopeHandler>();
builder.Services.AddAuthorizationBuilder()
    .AddPolicy("contacts:read",  p => p.AddRequirements(new ScopeRequirement("read:contacts")))
    .AddPolicy("contacts:write", p => p.AddRequirements(new ScopeRequirement("write:contacts")));

app.MapGet("/contacts", () => new[] { "Asha", "Ravi" }).RequireAuthorization("contacts:read");
app.MapPost("/contacts", (string name) => Results.Created($"/contacts/{name}", name))
   .RequireAuthorization("contacts:write");
```
```text
Token scope "openid read:contacts"   GET  /contacts -> 200 ["Asha","Ravi"]
Token scope "openid read:contacts"   POST /contacts -> 403 Forbidden
Token scope "write:contacts"         POST /contacts -> 201 Created
```
**Why it matters:** the authorization server decides what the user consented to, but only the API can refuse the call. A valid token with the wrong scope must give 403, not 200.

### Example 4 — Using a refresh token and handling `invalid_grant`
The note describes the refresh flow in a few lines. Here is the request and the error you must handle, because a refresh token can be revoked, expired or already used.
```csharp
public record OAuthError(
    [property: JsonPropertyName("error")] string Error,
    [property: JsonPropertyName("error_description")] string? Description);

public async Task<TokenResponse?> RefreshAsync(HttpClient http, string refreshToken)
{
    var response = await http.PostAsync("oauth/token", new FormUrlEncodedContent(
        new Dictionary<string, string>
        {
            ["grant_type"] = "refresh_token",
            ["refresh_token"] = refreshToken,
            ["client_id"] = "web-app",
            ["client_secret"] = _secret
        }));

    if (response.IsSuccessStatusCode)
        return await response.Content.ReadFromJsonAsync<TokenResponse>();

    var error = await response.Content.ReadFromJsonAsync<OAuthError>();
    if (error?.Error == "invalid_grant")
        return null;                      // revoked or expired: send the user to sign in again

    throw new HttpRequestException($"Token endpoint error: {error?.Error}");
}
```
Responses from the token endpoint:
```json
{ "access_token": "eyJhbGciOi...", "expires_in": 3600, "refresh_token": "Rt_new..." }
```
```json
{ "error": "invalid_grant", "error_description": "Refresh token has been revoked" }
```
**Why it matters:** if the response contains a new `refresh_token`, store it and discard the old one (rotation). Treating `invalid_grant` as "user must log in again" avoids endless retry loops.

### Example 5 — Login with OpenID Connect and calling an API with the saved token
The note's quick example configures OIDC but not what happens afterwards. With `SaveTokens` the tokens are stored in the sign-in cookie, so server code can call an API on the user's behalf.
```csharp
builder.Services.AddAuthentication(o =>
{
    o.DefaultScheme = CookieAuthenticationDefaults.AuthenticationScheme;
    o.DefaultChallengeScheme = OpenIdConnectDefaults.AuthenticationScheme;
})
.AddCookie()
.AddOpenIdConnect(o =>
{
    o.Authority = "https://login.example.com";
    o.ClientId = "web-app";
    o.ClientSecret = builder.Configuration["Oidc:ClientSecret"];
    o.ResponseType = "code";
    o.UsePkce = true;
    o.SaveTokens = true;                       // keep id, access and refresh tokens in the cookie
    o.GetClaimsFromUserInfoEndpoint = true;
    o.Scope.Add("profile");
    o.Scope.Add("offline_access");             // ask for a refresh token
    o.Scope.Add("read:contacts");
});

app.MapGet("/contacts-page", async (HttpContext ctx, IHttpClientFactory factory) =>
{
    var accessToken = await ctx.GetTokenAsync("access_token");
    var client = factory.CreateClient("contactsApi");
    client.DefaultRequestHeaders.Authorization = new("Bearer", accessToken);
    return Results.Content(await client.GetStringAsync("contacts"), "application/json");
}).RequireAuthorization();

app.MapGet("/whoami", (ClaimsPrincipal user) => user.FindFirstValue("name")).RequireAuthorization();

app.MapGet("/logout", () => Results.SignOut(
    new AuthenticationProperties { RedirectUri = "/" },
    [CookieAuthenticationDefaults.AuthenticationScheme, OpenIdConnectDefaults.AuthenticationScheme]));
```
```text
GET /whoami  (not signed in) -> 302 to https://login.example.com/authorize?...&code_challenge=...
(user signs in, returns to /signin-oidc, cookie is created)
GET /whoami                  -> 200 "Asha Kumar"
GET /logout                  -> clears the local cookie and signs out at the provider
```
**Why it matters:** the ID token proves who the user is (OIDC), the access token is for calling the API (OAuth), and `SaveTokens` lets the web app use the second one without asking the user again.

> [!WARNING]
> Mutating `DefaultRequestHeaders` on a client from the factory is fine here only because `CreateClient` returns a new instance each time. For shared typed clients, set headers per request with a `DelegatingHandler`.

### Practice
1. A SPA user is redirected back with `?code=abc&state=999`, but the app stored `state=123`. What should it do?
   **Answer:** reject the response and do not exchange the code. A mismatched `state` means the redirect was not started by this app session, which is a CSRF or replay sign.
2. Why does the Client Credentials example not need PKCE or a refresh token?
   **Answer:** there is no user and no redirect, so there is no authorization code to protect. The service just asks again with its secret when the token expires.
3. Your API accepts a valid token that has only `read:contacts` on `POST /contacts`. Which policy or check is missing?
   **Answer:** a scope requirement for `write:contacts`, as in Example 3, applied with `RequireAuthorization("contacts:write")`.
<!-- examples:end -->
