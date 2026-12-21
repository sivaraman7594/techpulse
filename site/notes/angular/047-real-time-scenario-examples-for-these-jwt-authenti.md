<!-- part: Real-Time Scenarios -->
# JWT Authentication Scenarios — Token Refresh, Storage & Permission Routing
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> JWT in Angular: persist the session across refresh, renew tokens with a refresh token, make concurrent 401s trigger only one refresh, control routes and UI by permission, store tokens safely and handle 401 globally.

```mermaid
sequenceDiagram
    participant C as Angular client
    participant A as API
    participant AU as Auth endpoint
    C->>A: Request with access token
    A-->>C: 401 expired
    C->>AU: Send refresh token
    AU-->>C: New access token
    C->>A: Retry original request
    A-->>C: 200 OK
```

### Key points
- **Refresh logout** happens because memory state is lost; restore the token from storage on app start.
- **Refresh token** is long-lived and only used to get new short-lived access tokens.
- **Race condition**: use a `BehaviorSubject` or lock so only the first 401 refreshes; others wait.
- **Permission routing** uses guards plus a directive or `@if` to hide UI.
- **Storage**: HttpOnly secure cookies resist XSS; localStorage is readable by scripts.
- **Global 401 handling** in an interceptor logs the user out or refreshes.
- **Decoding** a JWT only reads claims in the browser; it does not verify it.

### Quick example
```typescript
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).accessToken();
  const authed = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(authed);
};
// every outgoing request now carries: Authorization: Bearer <jwt>
```

> [!TIP]
> Never trust decoded claims for security decisions on the client; the server must validate the signature and permissions.
<!-- visual:end -->

Based on the description provided, the image contains a list of **8 technical questions regarding JWT (JSON Web Token)** authentication in Angular. These questions focus on advanced real-world scenarios like token refresh logic, race conditions, and security.

Here is a detailed explanation and real-time scenario examples for these **JWT Authentication** questions.

---

### 1. Why does the user get logged out when refreshing the page? How do you solve it?

**Explanation:**
By default, Angular applications are Single Page Apps (SPAs) that store data in memory. If you store the JWT in a TypeScript variable or a service property, that data is lost as soon as the browser refreshes because the JavaScript memory is cleared.

**Solution:**
You must persist the token in the browser's storage.
*   **localStorage:** Survives browser restarts and refreshes.
*   **sessionStorage:** Survives refreshes but clears when the tab/window closes.

**Real-Time Scenario:**
A user is filling out a long form. They accidentally hit F5 (Refresh).
*   **Without Persistence:** The token is lost. When the page loads, the app detects no token and redirects them to the Login page. They lose their form data.
*   **With Persistence:** The app reads the token from `localStorage` on bootstrap (`APP_INITIALIZER`). The user remains logged in, and if you used a state management solution, they might even retain their form state.

---

### 2. How do you implement an Automatic Token Renewal (Refresh Token) mechanism?

**Explanation:**
Access Tokens (JWTs) typically have a short expiration time (e.g., 15 minutes) for security. A "Refresh Token" is a long-lived token (e.g., 7 days) used to get a new Access Token without asking the user to log in again.

**Implementation Steps:**
1.  Backend provides both `accessToken` and `refreshToken`.
2.  Store both securely.
3.  When an API call fails with a `401 Unauthorized` error, the Interceptor intercepts it.
4.  The Interceptor calls the `/refresh-token` endpoint.
5.  If successful, save the new `accessToken` and retry the original failed request.

**Real-Time Scenario:**
A user is watching a long video on a streaming platform.
*   Their 15-minute access token expires after 15 minutes.
*   The video player requests the next chunk of video data -> gets a 401 error.
*   The Interceptor silently refreshes the token in the background and retries the video request.
*   **Result:** The video continues playing uninterrupted. The user never sees a login screen.

---

### 3. How do you handle token refresh when multiple API calls fail simultaneously (Race Condition)?

**Explanation:**
This is a classic concurrency issue. Imagine a dashboard loads 5 widgets simultaneously. All 5 API calls fire. If the token is expired, all 5 return `401`.
*   **The Problem:** If you don't handle this, your interceptor tries to refresh the token 5 times. This might lock the user account or invalidate previous refresh requests.

**Solution:**
You must use a "locking" mechanism or a Subject to ensure only **one** refresh call happens.
1.  Set a flag `isRefreshing = false` and a `refreshTokenSubject`.
2.  When the first 401 comes in, set `isRefreshing = true`, call the refresh API, and store the observable in `refreshTokenSubject`.
3.  When the other 4 requests come in (while the refresh is in progress), they see `isRefreshing = true`. Instead of calling the API again, they `.pipe(filter())` the `refreshTokenSubject` to wait for the result.

**Sample Code (Concept):**
```typescript
if (this.isRefreshing) {
  // If already refreshing, wait for the new token
  return this.refreshTokenSubject.pipe(
    filter(token => token != null),
    take(1),
    switchMap(token => {
      return next.handle(this.addToken(req, token));
    })
  );
} else {
  this.isRefreshing = true;
  this.refreshTokenSubject.next(null);
  
  return this.authService.refreshToken().pipe(
    switchMap((token: any) => {
      this.isRefreshing = false;
      this.refreshTokenSubject.next(token.jwt);
      return next.handle(this.addToken(req, token.jwt));
    })
  );
}
```

---

### 4. How do you implement Dynamic Permission Routing and UI Control?

**Explanation:**
JWTs often contain user roles (e.g., `Role: 'Admin'`). You can decode the token to control what the user sees.

*   **Routing Control:** Use a `CanActivate` guard. The guard decodes the token, checks the role, and allows/blocks navigation.
*   **UI Control:** Use structural directives (`*ngIf`) to hide buttons (like "Delete User") based on the role from the token.

**Real-Time Scenario:**
An ERP system.
*   The JWT payload contains: `{ "sub": "123", "role": "Manager" }`.
*   **Route Guard:** User tries to navigate to `/admin/settings`. The guard sees "Manager" role is not "Admin". Access Denied -> Redirect to Dashboard.
*   **UI Control:** The HTML checks `*ngIf="hasRole('Admin')"`. The "Delete Database" button is hidden from the Manager.

---

### 5. Where should you store JWT tokens? (Security)

**Explanation:**
This is a debate between convenience and security.

1.  **localStorage:** Easy to implement, survives refreshes.
    *   *Risk:* Vulnerable to **XSS (Cross-Site Scripting)**. If a hacker injects a script into your page, they can read `localStorage` and steal the token.
2.  **HttpOnly Cookies:** The server sets the token in a cookie with the `HttpOnly` flag.
    *   *Benefit:* JavaScript cannot read this cookie. It is immune to XSS.
    *   *Risk:* Vulnerable to **CSRF (Cross-Site Request Forgery)**. (Mitigated using Anti-CSRF tokens or SameSite attributes).

**Best Practice:** For high-security apps, use **HttpOnly Cookies**. For less critical apps, `localStorage` is common but requires strict XSS sanitization.

---

### 6. How do you handle 401 errors globally to log the user out?

**Explanation:**
If the refresh token fails or is missing, the user is effectively "logged out". You need to clean up the app state.

**Implementation:**
In your HTTP Interceptor, inside the `catchError` block:
1.  Check if error status is `401`.
2.  Call `authService.logout()`.
3.  Clear `localStorage`.
4.  Navigate to the Login Page using `Router`.

---

### 7. What is the difference between Access Token and Refresh Token?

**Explanation:**
*   **Access Token:** Contains user identity and permissions. Short-lived (e.g., 5-15 mins). Sent with every API request in the Header. Used to **access** resources.
*   **Refresh Token:** A random string (usually opaque). Long-lived (e.g., 1 week). Used **only once** to get a new Access Token when the old one expires. Stored securely and rarely sent over the network.

---

### 8. How do you decode a JWT in Angular?

**Explanation:**
A JWT is a Base64 encoded string. To read the payload (e.g., to get the User ID or Role), you need to decode it. You should not use complex libraries for this; simple JavaScript functions work.

**Sample Code:**
```typescript
decodeToken(token: string): any {
  try {
    // Split the token by '.' and get the payload (index 1)
    const payload = token.split('.')[1];
    
    // Decode Base64
    return JSON.parse(atob(payload));
  } catch (e) {
    return null;
  }
}

// Usage
const userRole = this.decodeToken(this.token).role;
```

<!-- examples:start -->
## More examples & practice

The note explains JWT scenarios in words and shows old class-based snippets. These examples give a complete modern version (Angular 17+, functional interceptors and guards, signals) plus the ASP.NET Core side of the HttpOnly refresh cookie.

### Example 1 — An AuthService that survives F5 and decodes the token safely
Memory is cleared on refresh, so the service restores the token from storage when it is created. The note's `atob(payload)` fails on some tokens because JWTs use base64url and may contain non-ASCII characters. This decoder handles both.
```ts
// jwt.util.ts
export function decodeJwt<T = Record<string, unknown>>(token: string): T | null {
  try {
    const part = token.split('.')[1];
    // base64url -> base64, then restore the padding
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/')
      .padEnd(Math.ceil(part.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as T;   // UTF-8 safe
  } catch {
    return null;
  }
}

// auth.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';

interface Claims { sub: string; exp: number; [key: string]: unknown }
const ROLE_URI = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  // Restored from storage when the app boots, so F5 does not log the user out
  private readonly _token = signal<string | null>(sessionStorage.getItem('access_token'));
  readonly accessToken = this._token.asReadonly();

  readonly claims = computed(() => {
    const t = this._token();
    return t ? decodeJwt<Claims>(t) : null;
  });

  readonly roles = computed<string[]>(() => {
    const raw = this.claims()?.['role'] ?? this.claims()?.[ROLE_URI];
    return Array.isArray(raw) ? raw : raw ? [String(raw)] : [];
  });

  isLoggedIn(): boolean {
    const c = this.claims();
    return !!c && c.exp * 1000 > Date.now();     // UX check only; the API validates the signature
  }

  setToken(token: string | null) {
    token ? sessionStorage.setItem('access_token', token) : sessionStorage.removeItem('access_token');
    this._token.set(token);
  }

  refresh(): Observable<string> {
    return this.http
      .post<{ accessToken: string }>('/api/auth/refresh', {}, { withCredentials: true })
      .pipe(map(r => r.accessToken), tap(t => this.setToken(t)));
  }

  logout() {
    this.setToken(null);
    this.router.navigate(['/login']);
  }
}
```
```text
Press F5 on /orders -> constructor reads sessionStorage -> isLoggedIn() is true -> user stays on /orders
```
> [!TIP]
> ASP.NET Core writes `ClaimTypes.Role` into the token under the long URI key shown above unless you map it to `role`. That is why the service checks both.

### Example 2 — One refresh for five parallel 401s, with a functional interceptor
A dashboard fires five requests with an expired token. This interceptor shares one in-flight refresh. If the refresh fails, every waiting request fails and the user is logged out once.
```ts
// auth.interceptor.ts
import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, finalize, shareReplay, switchMap, throwError } from 'rxjs';

let refresh$: Observable<string> | null = null;   // the single in-flight refresh

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  return next(withToken(req, auth.accessToken())).pipe(
    catchError((err: unknown) => {
      const is401 = err instanceof HttpErrorResponse && err.status === 401;
      if (!is401 || req.url.includes('/auth/refresh')) {
        return throwError(() => err);
      }

      // The first 401 starts the refresh; the others reuse the same observable
      refresh$ ??= auth.refresh().pipe(
        catchError(e => { auth.logout(); return throwError(() => e); }),
        finalize(() => (refresh$ = null)),
        shareReplay(1)
      );

      return refresh$.pipe(switchMap(token => next(withToken(req, token))));
    })
  );
};

// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor]))]
};
```
```text
GET /api/widgets/1  -> 401
GET /api/widgets/2  -> 401
GET /api/widgets/3  -> 401
GET /api/widgets/4  -> 401
GET /api/widgets/5  -> 401
POST /api/auth/refresh -> 200   (only once)
GET /api/widgets/1..5 retried with the new token -> 200
```
**Why it matters:** Sharing the refresh observable is a simpler version of the note's `isRefreshing` flag plus `BehaviorSubject`. It also removes the risk of waiting requests hanging forever when the refresh fails.

### Example 3 — A role guard that returns a UrlTree, plus a template check
Instead of a class with `CanActivate`, use a guard factory. It redirects cleanly and sends users who are not logged in to the login page with the URL they wanted.
```ts
// role.guard.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const roleGuard = (...allowed: string[]): CanActivateFn => (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  }
  return allowed.some(r => auth.roles().includes(r))
    ? true
    : router.createUrlTree(['/dashboard']);          // logged in, but not allowed
};

// app.routes.ts
export const routes: Routes = [
  { path: 'dashboard', component: DashboardComponent, canActivate: [roleGuard('Manager', 'Admin')] },
  { path: 'admin/settings', component: SettingsComponent, canActivate: [roleGuard('Admin')] },
  { path: 'login', component: LoginComponent },
];
```
```html
<!-- dashboard.component.html (Angular 17 control flow) -->
@if (auth.roles().includes('Admin')) {
  <button (click)="deleteDatabase()">Delete Database</button>
}
```
```text
Manager opens /admin/settings -> redirected to /dashboard
Anonymous user opens /admin/settings -> redirected to /login?returnUrl=%2Fadmin%2Fsettings
```
> [!IMPORTANT]
> Roles decoded in the browser are only for navigation and display. A user can edit them in DevTools, so the API must authorise every call with `[Authorize(Roles = "Admin")]` or a policy.

### Example 4 — The server side of an HttpOnly refresh cookie (ASP.NET Core 8)
The safest option in the note is to keep the refresh token out of JavaScript. The server sets it as a cookie, and Angular only holds the short-lived access token. `ITokenService` stands for your own code that validates and rotates stored refresh tokens.
```csharp
public record TokenPair(string AccessToken, string RefreshToken);

public interface ITokenService
{
    Task<TokenPair?> RotateAsync(string refreshToken);   // returns null if unknown, expired or revoked
}

app.MapPost("/api/auth/refresh", async (HttpContext ctx, ITokenService tokens) =>
{
    if (!ctx.Request.Cookies.TryGetValue("refresh_token", out var current))
        return Results.Unauthorized();

    var pair = await tokens.RotateAsync(current);          // old token is invalidated here
    if (pair is null)
        return Results.Unauthorized();

    ctx.Response.Cookies.Append("refresh_token", pair.RefreshToken, new CookieOptions
    {
        HttpOnly = true,                                   // JavaScript cannot read it (XSS)
        Secure = true,
        SameSite = SameSiteMode.Strict,                    // not sent from other sites (CSRF)
        Path = "/api/auth",                                // only sent to auth endpoints
        Expires = DateTimeOffset.UtcNow.AddDays(7)
    });

    return Results.Ok(new { accessToken = pair.AccessToken });
});
```
```text
POST /api/auth/refresh
Cookie: refresh_token=<opaque value>

200 OK
Set-Cookie: refresh_token=<new value>; path=/api/auth; secure; samesite=strict; httponly
{ "accessToken": "eyJhbGciOi..." }
```
**Why it matters:** This matches `refresh()` in Example 1, which uses `withCredentials: true` so the browser sends the cookie. An XSS attack can still use the app, but it cannot steal the long-lived refresh token.

### Practice
1. After a successful refresh, the user can still see the old access token in `sessionStorage`. Which line in Example 1 prevents that?
   **Answer:** `tap(t => this.setToken(t))` inside `refresh()`. It updates both storage and the signal, so the interceptor uses the new token.
2. Write a guard that allows navigation only if the token expires in more than one minute.
   **Answer:**
   ```ts
   export const freshTokenGuard: CanActivateFn = () => {
     const exp = inject(AuthService).claims()?.exp ?? 0;
     return exp * 1000 - Date.now() > 60_000 || inject(Router).createUrlTree(['/login']);
   };
   ```
3. Why does the interceptor skip URLs containing `/auth/refresh`?
   **Answer:** If the refresh call itself returns 401, handling it would start another refresh and loop forever. It must fail straight away and log the user out.
<!-- examples:end -->
