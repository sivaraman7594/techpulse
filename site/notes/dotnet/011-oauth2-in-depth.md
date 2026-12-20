<!-- part: Complete guides -->
# OAuth2 in-depth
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
