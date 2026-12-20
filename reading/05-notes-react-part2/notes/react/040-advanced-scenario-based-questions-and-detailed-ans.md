<!-- part: Scenarios & challenges -->
# advanced scenario-based questions and detailed answers regarding Token Handling in a React/.NET application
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
