<!-- part: Scenarios & challenges -->
# real-time scenario examples for these JWT Authentication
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
