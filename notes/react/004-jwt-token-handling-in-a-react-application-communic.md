<!-- part: React with a .NET Backend -->
# JWT Token Handling in React with a .NET Backend — Flow & Security
> From your notes · React · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A full guide to JWT handling between React and a .NET API: Axios interceptors that attach the access token and refresh it on 401 (with a request queue), an AuthContext, backend login and refresh endpoints with rotation, real-world scenarios (parallel 401s, secure downloads, revocation, cross-tab logout), error handling and a security checklist. Safest storage keeps the refresh token in an HttpOnly cookie.

```mermaid
sequenceDiagram
    participant R as React
    participant A as .NET API
    R->>A: POST login (credentials)
    A-->>R: access token + refresh token
    R->>A: GET data with Bearer token
    A-->>R: 401 token expired
    R->>A: POST refresh (refresh token)
    A-->>R: new access token
    R->>A: retry GET with new token
    A-->>R: 200 data
```

### Key points
- **Access token**: short-lived (5 to 15 minutes), sent in the Authorization header; **refresh token** is long-lived (about 7 days) and only gets new access tokens.
- **Storage**: access token in memory, refresh token in an HttpOnly cookie (Secure, SameSite=Strict); the note's demo uses localStorage for simplicity, which XSS can read.
- **Request interceptor**: attaches the Bearer header automatically.
- **Response interceptor**: on 401 refreshes once (`_retry` flag), then retries the original request.
- **Race condition**: when five widgets get 401 together, `isRefreshing` plus `failedQueue` makes one refresh serve all.
- **Backend**: login returns both tokens; refresh checks the stored hashed token and issues new ones (rotation), invalidating the old.
- **Secure download**: `window.open` cannot send headers, so use a short-lived download token or a cookie.
- **Revocation**: on password change delete the user's refresh tokens; the other device's refresh fails (400) and the interceptor logs out.
- **Errors**: 401 refreshes silently, 403 shows Access Denied without refreshing, 400 on refresh forces re-login.
- **Cross-tab logout**: listen to the window `storage` event and clear user state when `accessToken` becomes null.

### Quick example
```ts
import axios from "axios";

let accessToken = "";                       // kept in memory
export const api = axios.create({ baseURL: "/api" });

api.interceptors.request.use(cfg => {
  if (accessToken) cfg.headers.Authorization = `Bearer ${accessToken}`;
  return cfg;
});
// Output: every request carries "Authorization: Bearer <token>"
```

> [!TIP]
> Mention that localStorage tokens are readable by any injected script, so prefer memory plus an HttpOnly refresh cookie.
<!-- visual:end -->

Here is a comprehensive guide on **JWT Token Handling in a React application communicating with a .NET backend**, covering architecture, implementation, maintenance, security, and real-time scenarios.

---

### **1. Architecture Overview: React & .NET Integration**

In a modern web application, authentication works as follows:

1.  **Login:** React App sends User Credentials (Username/Password) to .NET API (`/api/auth/login`).
2.  **Generation:** .NET validates credentials, generates a **JWT Access Token** (short-lived, e.g., 15 mins) and a **Refresh Token** (long-lived, e.g., 7 days).
3.  **Storage:** React stores these tokens.
4.  **Communication:** React sends the Access Token in the `Authorization` header of every API request.
5.  **Maintenance:** If the Access Token expires, React uses the Refresh Token to get a new Access Token seamlessly.

---

### **2. Detailed Workflow & Implementation**

#### **A. Token Storage Strategy**
*   **Access Token:** Store in **Memory** (React State/Context) or `localStorage` (less secure). Storing in memory is preferred to prevent XSS attacks.
*   **Refresh Token:** Store in an **HttpOnly Cookie**.
    *   *Why?* HttpOnly cookies cannot be accessed by JavaScript (immune to XSS), but are automatically sent with HTTP requests.
    *   *Note:* For this guide, we will assume a common implementation where both are returned in JSON, and we store them in `localStorage` for simplicity, but I will add the Secure Cookie note.

#### **B. The React Implementation**

We will use **Axios Interceptors**. This is the industry standard for handling tokens globally.

**Step 1: Create the Axios Instance (`api.js`)**
This file handles attaching tokens and refreshing them automatically.

```javascript
import axios from 'axios';

const api = axios.create({
  baseURL: 'https://your-dotnet-api.com/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// --- 1. Request Interceptor: Attach Token ---
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// --- 2. Response Interceptor: Handle Refresh ---
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Check if error is 401 (Unauthorized) and we haven't retried yet
    if (error.response.status === 401 && !originalRequest._retry) {
      
      if (isRefreshing) {
        // If already refreshing, queue this request
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Call .NET Refresh Endpoint
        const refreshToken = localStorage.getItem('refreshToken');
        const response = await axios.post('https://your-dotnet-api.com/api/auth/refresh', {
          token: refreshToken,
        });

        const newAccessToken = response.data.accessToken;
        const newRefreshToken = response.data.refreshToken;

        // Update Storage
        localStorage.setItem('accessToken', newAccessToken);
        localStorage.setItem('refreshToken', newRefreshToken);

        // Update Header for the queued requests
        api.defaults.headers.common['Authorization'] = `Bearer ${newAccessToken}`;
        
        // Process the queue of failed requests
        processQueue(null, newAccessToken);

        // Retry original request
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh failed -> Logout User
        processQueue(refreshError, null);
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login'; // Redirect to login
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;
```

**Step 2: Authentication Context (`AuthContext.js`)**
Manages the global state of the user.

```javascript
import React, { createContext, useState, useEffect } from 'react';
import api from './api'; // Import the axios instance above

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if user has token on app load
    const token = localStorage.getItem('accessToken');
    if (token) {
      // Optional: Validate token with backend or decode to get user info
      // For now, we assume token existence means logged in
      setUser({ token }); 
    }
    setLoading(false);
  }, []);

  const login = async (username, password) => {
    try {
      const response = await api.post('/auth/login', { username, password });
      const { accessToken, refreshToken, user } = response.data;
      
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      
      setUser(user);
      return { success: true };
    } catch (error) {
      return { success: false, message: error.response?.data?.message };
    }
  };

  const logout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setUser(null);
    // Optional: Call backend to revoke refresh token
    api.post('/auth/revoke');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
```

---

### **3. .NET Backend Processing (Brief Overview)**

To make the React code work, your .NET API needs to handle specific logic:

1.  **Login Endpoint:**
    *   Validates user credentials against the database.
    *   Generates JWT Access Token (using `System.IdentityModel.Tokens.Jwt`).
    *   Generates a random string for the Refresh Token, hashes it, and saves it in the database (linked to User ID).
    *   Returns both tokens to React.

2.  **Refresh Endpoint:**
    *   Takes the Refresh Token from the request body (or cookie).
    *   Checks if the token exists in the DB and hasn't expired/revoked.
    *   If valid, generates a **new** Access Token and a **new** Refresh Token (Rotation). Invalidates the old one.
    *   Returns new tokens.

---

### **4. Real-Time Scenarios & Solutions**

#### **Scenario 1: Race Condition (Multiple 401s)**
**Problem:** A dashboard loads 5 widgets simultaneously. The Access Token expired. All 5 API calls return 401 at the same time.
**Danger:** Without logic, the React app might try to refresh the token 5 times. The backend might revoke access thinking it's a replay attack.
**Solution:** The `isRefreshing` flag and `failedQueue` array in the `api.js` code above solve this.
*   The first 401 triggers the refresh API call.
*   The other 4 requests enter the `failedQueue` and wait.
*   Once the refresh succeeds, the queue is processed, and all 5 requests retry with the new token.

#### **Scenario 2: Token Expiration in Memory vs Storage**
**Problem:** User refreshes the page.
**Solution:**
*   If tokens are in `localStorage`, the app reads them on `useEffect` initialization (as shown in `AuthContext`).
*   **Production Best Practice:** Store the Refresh Token in an **HttpOnly Cookie**. The React app doesn't need to read it. When calling `/auth/refresh`, the browser automatically sends the cookie, and the server returns a new Access Token in the JSON response.

#### **Scenario 3: Secure File Download**
**Problem:** You need to download a PDF using `window.open('/api/report')`. You cannot add an `Authorization` header to a browser address bar request.
**Solution:**
1.  **Temp Token Approach:** Request a short-lived "download token" via API, append it to URL: `window.open('/api/report?token=xyz')`.
2.  **Cookie Approach:** Use a secure cookie for the download endpoint specifically.

#### **Scenario 4: Token Revocation (User Changes Password)**
**Problem:** User changes password on Device A. You want to log them out of Device B.
**Solution:**
*   In .NET, when the user changes a password, delete all Refresh Tokens associated with that User ID in the database.
*   When Device B tries to use its Refresh Token, the backend returns 400 (Invalid Token).
*   React's interceptor catches this failure in the `catch (refreshError)` block and forces logout/redirect.

---

### **5. Error Handling Strategy**

1.  **401 Unauthorized (Expired Access Token):**
    *   **Handled automatically** by the Interceptor. User doesn't notice anything.
2.  **403 Forbidden (Permissions):**
    *   User is logged in but lacks permissions.
    *   **Action:** Do NOT try to refresh. Show a specific UI error message ("Access Denied").
3.  **400 Bad Request (Invalid Refresh Token):**
    *   During the refresh call, if this happens, it means the session is dead.
    *   **Action:** Clear storage, redirect to Login, force user to re-authenticate.
4.  **Network Error:**
    *   Interceptor fails to reach the server.
    *   **Action:** Show "Network Error" toast, retry logic (optional).

### **6. Security Best Practices Checklist**

1.  **Https Only:** Never send tokens over HTTP.
2.  **Short Expiry:** Access tokens should live 5-15 minutes.
3.  **Refresh Token Rotation:** Every time you refresh, generate a new refresh token and invalidate the old one. This prevents token reuse attacks.
4.  **XSS Protection:** If storing in `localStorage`, ensure your app sanitizes inputs. If using `dangerouslySetInnerHTML`, you are vulnerable.
5.  **Cookie Attributes:** If using cookies, set `Secure`, `HttpOnly`, and `SameSite=Strict`.

### **7. Advanced Interview Question: How to sync logout across tabs?**

**Scenario:** User logs out in Tab A. They switch to Tab B. Tab B still thinks they are logged in.

**Solution:** Use the `storage` event listener.
```javascript
useEffect(() => {
  const handleStorageChange = (e) => {
    if (e.key === 'accessToken' && e.newValue === null) {
      // Token was removed in another tab
      setUser(null); 
    }
  };
  window.addEventListener('storage', handleStorageChange);
  return () => window.removeEventListener('storage', handleStorageChange);
}, []);
```

<!-- examples:start -->
## More examples & practice

The note's main demo keeps both tokens in `localStorage` for simplicity and says the safer design is memory plus an HttpOnly refresh cookie. These examples build that safer design in TypeScript, plus the .NET refresh endpoint with rotation and reuse detection, revocation on password change, cross-tab logout without `localStorage`, and a secure file download.

### Example 1 — The safer Axios client: access token in memory, one shared refresh
The access token lives in a module variable, and the refresh token is an HttpOnly cookie that JavaScript never sees. Instead of the `isRefreshing` flag and queue, all parallel 401s await the same promise.
```ts
// api.ts
import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;

export const setAccessToken = (t: string | null) => { accessToken = t; };

export const api = axios.create({ baseURL: "/api", withCredentials: true });

api.interceptors.request.use(config => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// Plain axios, so this call does not go through the interceptor below
export async function refreshAccessToken(): Promise<string> {
  const { data } = await axios.post<{ accessToken: string }>("/api/auth/refresh", null, { withCredentials: true });
  accessToken = data.accessToken;
  return data.accessToken;
}

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

api.interceptors.response.use(
  response => response,
  async (error: AxiosError) => {
    const original = error.config as RetryConfig | undefined;
    if (error.response?.status !== 401 || !original || original._retry) {
      return Promise.reject(error);                        // 403, 500, network error: not our business
    }
    original._retry = true;

    try {
      // The first 401 starts the refresh; the others await the same promise
      refreshPromise ??= refreshAccessToken().finally(() => { refreshPromise = null; });
      const token = await refreshPromise;
      original.headers.Authorization = `Bearer ${token}`;
      return api(original);                                // retry once
    } catch (refreshError) {
      setAccessToken(null);
      window.dispatchEvent(new Event("auth:logout"));      // the AuthProvider reacts to this
      return Promise.reject(refreshError);
    }
  }
);
```
```text
Dashboard sends 5 requests with an expired token:
  GET /api/widgets/1..5 -> 401 (all five)
  POST /api/auth/refresh -> 200 (one call, cookie sent automatically)
  GET /api/widgets/1..5 -> 200 (retried with the new token)
Refresh returns 401 (cookie expired or revoked):
  all five requests reject, "auth:logout" is dispatched once per failing request
```
**Why it matters:** Nothing sensitive is in `localStorage`. An XSS attack can still make requests while the page is open, but it cannot copy a long-lived token to use later.

### Example 2 — `AuthProvider` that restores the session on reload using the cookie
With the token only in memory, a page reload loses it. The provider asks the server for a new access token at startup. If the cookie is valid, the user stays logged in.
```tsx
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, refreshAccessToken, setAccessToken } from "./api";

type User = { id: number; name: string; role: string };
type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // On startup: try to get an access token from the refresh cookie
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await refreshAccessToken();
        const { data } = await api.get<User>("/auth/me");
        if (!cancelled) setUser(data);
      } catch {
        /* no valid session: stay logged out */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // The interceptor tells us when a refresh failed
  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener("auth:logout", onLogout);
    return () => window.removeEventListener("auth:logout", onLogout);
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    try {
      const { data } = await api.post<{ accessToken: string; user: User }>("/auth/login", { username, password });
      setAccessToken(data.accessToken);                    // refresh cookie was set by the server
      setUser(data.user);
      return true;
    } catch {
      return false;
    }
  }, []);

  const logout = useCallback(async () => {
    await api.post("/auth/revoke").catch(() => undefined);   // server deletes the token and cookie
    setAccessToken(null);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
```
```text
Reload the page with a valid cookie  -> loading: true, then refresh + /auth/me succeed -> user is set
Reload with no cookie                -> refresh returns 401 -> user stays null, login page shown
```
> [!TIP]
> Render a spinner while `loading` is true. Otherwise a logged-in user briefly sees the login page on every reload.

### Example 3 — Log out in every tab when tokens are not in `localStorage`
The note's `storage` event trick relies on `localStorage`. With in-memory tokens, use a `BroadcastChannel`, which sends a message to all tabs of the same origin.
```tsx
import { useEffect } from "react";

const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("auth") : null;

export function broadcastLogout() {
  channel?.postMessage({ type: "logout" });
}

// Call inside AuthProvider
export function useCrossTabLogout(onLogout: () => void) {
  useEffect(() => {
    if (!channel) return;
    const handler = (e: MessageEvent<{ type: string }>) => {
      if (e.data.type === "logout") onLogout();
    };
    channel.addEventListener("message", handler);
    return () => channel.removeEventListener("message", handler);
  }, [onLogout]);
}

// In logout():
//   await api.post("/auth/revoke");
//   setAccessToken(null);
//   setUser(null);
//   broadcastLogout();            // other tabs clear their state too
```
```text
Tab A: click Log out
Tab B (open in the background): receives { type: "logout" } -> user = null -> redirected to /login
```
**Why it matters:** A `BroadcastChannel` does not send the message back to the tab that posted it, so the logging-out tab does not run its own handler twice.

### Example 4 — The .NET refresh endpoint with rotation, hashing and reuse detection
The note describes rotation in words. This ASP.NET Core 8 / EF Core 8 version stores only a hash, retires the old token on each use, and treats a second use of an already-rotated token as theft. `AppDb`, `User` and `ITokenFactory` (creates the JWT) are your own types.
```csharp
using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;

public class RefreshToken
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public string TokenHash { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
    public DateTime? RevokedAt { get; set; }
}

static class Tokens
{
    public static string NewRaw() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));
    public static string Hash(string raw) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(raw)));
}

app.MapPost("/api/auth/refresh", async (HttpContext ctx, AppDb db, ITokenFactory jwt) =>
{
    var raw = ctx.Request.Cookies["refresh_token"];
    if (raw is null) return Results.Unauthorized();

    var hash = Tokens.Hash(raw);
    var stored = await db.RefreshTokens.Include(t => t.User).SingleOrDefaultAsync(t => t.TokenHash == hash);
    if (stored is null) return Results.Unauthorized();

    if (stored.RevokedAt is not null)
    {
        // An old token came back: someone copied it. Kill every session of this user.
        await db.RefreshTokens
            .Where(t => t.UserId == stored.UserId && t.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, DateTime.UtcNow));
        return Results.Unauthorized();
    }
    if (stored.ExpiresAt < DateTime.UtcNow) return Results.Unauthorized();

    // Rotate: retire the old token, issue a new one
    var newRaw = Tokens.NewRaw();
    stored.RevokedAt = DateTime.UtcNow;
    db.RefreshTokens.Add(new RefreshToken
    {
        UserId = stored.UserId,
        TokenHash = Tokens.Hash(newRaw),
        ExpiresAt = DateTime.UtcNow.AddDays(7),
    });
    await db.SaveChangesAsync();

    ctx.Response.Cookies.Append("refresh_token", newRaw, new CookieOptions
    {
        HttpOnly = true, Secure = true, SameSite = SameSiteMode.Strict,
        Path = "/api/auth", Expires = DateTimeOffset.UtcNow.AddDays(7),
    });
    return Results.Ok(new { accessToken = jwt.Create(stored.User) });
});

// Password changed on Device A: Device B's refresh will now fail
app.MapPost("/api/auth/change-password", async (int userId, AppDb db /* , ChangePasswordDto dto */) =>
{
    // ... verify and save the new password hash ...
    await db.RefreshTokens.Where(t => t.UserId == userId).ExecuteDeleteAsync();
    return Results.NoContent();
}).RequireAuthorization();
```
```text
Normal refresh:         200 { "accessToken": "eyJ..." } + Set-Cookie (new value), old row RevokedAt set
Same cookie used again: 401, and every active refresh token of that user is revoked
After password change:  Device B's refresh -> 401 -> the interceptor logs it out
```
> [!IMPORTANT]
> Parallel refreshes from two tabs can look like token reuse. Keep the single-flight promise from Example 1, and consider a short grace period (a few seconds) before treating reuse as theft.

### Example 5 — Download a protected file with the token, without `window.open`
The note's two options are a download token in the URL or a cookie. A third option avoids both: fetch the file through the Axios client (which adds the `Authorization` header) and save the blob.
```ts
import { api } from "./api";

export async function downloadReport(id: number) {
  const res = await api.get<Blob>(`/reports/${id}/pdf`, { responseType: "blob" });

  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = `report-${id}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
```
```text
Click "Download"  -> GET /api/reports/7/pdf with Authorization: Bearer <token>
                  -> if the token expired: 401 -> refresh -> retry -> file saved as report-7.pdf
```
**Why it matters:** The token never appears in a URL, so it cannot leak through browser history, server logs or a `Referer` header. The trade-off is that the whole file is held in memory, so use a short-lived signed URL for very large files.

### Practice
1. Which response status should the client treat as "show Access Denied" and not try to refresh?
   **Answer:** `403 Forbidden`. The user is authenticated but not allowed. Only `401` triggers a refresh.
2. Why is the refresh call made with plain `axios` and not with the `api` instance?
   **Answer:** If the `api` instance were used, a `401` from the refresh endpoint would go through the same interceptor and try to refresh again, causing a loop.
3. Name the three cookie attributes that protect the refresh token and what each stops.
   **Answer:** `HttpOnly` (JavaScript cannot read it, so XSS cannot steal it), `Secure` (sent only over HTTPS), `SameSite=Strict` (not sent on cross-site requests, which limits CSRF).
<!-- examples:end -->
