<!-- part: React vs Angular -->
# primary architectural difference is that Angular provides **Infrastructure** (Interceptors), while React pr…
> From your notes · React vs Angular · updated 5 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Angular ships infrastructure (HTTP interceptors) for cross-cutting concerns; React gives mechanisms (hooks, context) so you build wrappers yourself. The note covers interceptors vs wrappers, token handling and error/status code handling.

```mermaid
flowchart LR
    subgraph AN["Angular"]
        C1["Component"] --> I1["HttpClient"] --> IN["Interceptor chain"] --> S1["Server"]
    end
    subgraph RE["React"]
        C2["Component"] --> W["Axios instance or fetch wrapper"] --> S2["Server"]
    end
```

```mermaid
sequenceDiagram
    participant App as App
    participant H as Interceptor or wrapper
    participant API as Server
    App->>H: request
    H->>API: add Authorization header
    API-->>H: 401
    H->>API: refresh token
    API-->>H: new token
    H->>API: retry request
    API-->>App: 200 data
```

### Key points
- **Interceptors** in Angular are a built-in middleware pipeline for requests and responses.
- **React equivalent** is an axios instance with interceptors, or a custom fetch wrapper or hook.
- **Token attach:** add the Authorization header in one central place, not per call.
- **401 handling:** refresh once and retry; on failure, log out and redirect.
- **Status codes:** map 400/403/404/500 to consistent user messages centrally.
- **Architecture lesson:** Angular gives consistency by default; React needs team conventions.
- **Modern Angular** also offers functional interceptors (`HttpInterceptorFn`) in addition to class-based ones.

### Quick example
```typescript
import axios from "axios";

export const api = axios.create({ baseURL: "/api" });

api.interceptors.request.use((cfg) => {
  cfg.headers.Authorization = `Bearer ${getToken()}`; // every request gets the token
  return cfg;
});
```

> [!TIP]
> Frame the answer as "same concern, different place": Angular provides the pipeline, React makes you design it.
<!-- visual:end -->

As a Senior Architect, handling cross-cutting concerns (concerns that affect the whole application) like Error Handling, Token Management, and HTTP Status Codes defines the stability of your system.

The primary architectural difference is that Angular provides **Infrastructure** (Interceptors), while React provides **Mechanisms** (Hooks/Context), requiring you to build the infrastructure yourself.

Here is the detailed comparison.

---

### 1. HTTP Interceptors vs. Wrappers
This is the most distinct difference. Angular has a built-in middleware pipeline for HTTP requests. React does not.

#### Angular: The `HttpInterceptor`
Angular allows you to sit *between* the application and the backend. You can modify requests (add tokens) and responses (handle errors) globally without touching the component code.

**Architectural Pattern:** Middleware / Pipeline.

**Code: Auth Interceptor (Angular)**
```typescript
import { Injectable } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpErrorResponse
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  
  constructor(private authService: AuthService) {}

  intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    // 1. Clone request and add Token
    const authReq = request.clone({
      setHeaders: {
        Authorization: `Bearer ${this.authService.getToken()}`
      }
    });

    // 2. Handle Response
    return next.handle(authReq).pipe(
      catchError((error: HttpErrorResponse) => {
        // 3. Global Error Handling
        if (error.status === 401) {
          // Auto Refresh Token Logic
          return this.handle401Error(authReq, next);
        }
        return throwError(() => error);
      })
    );
  }
}
```

#### React: Axios Interceptors or Custom Hooks
In React, you typically wrap a library like `axios` or create a Custom Hook. You must configure this instance and reuse it.

**Architectural Pattern:** Higher-Order Function / Singleton Instance.

**Code: Axios Setup (React)**
```javascript
import axios from 'axios';

const api = axios.create({
  baseURL: 'https://api.myapp.com',
});

// Request Interceptor (Add Token)
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response Interceptor (Handle Errors)
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    // Handle 401 Status Code
    if (error.response.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      // Call refresh token endpoint...
      // Then retry original request
      return api(originalRequest);
    }
    return Promise.reject(error);
  }
);

export default api;
```

---

### 2. Token Management (Auth Flow)

Managing JWTs (JSON Web Tokens) involves storing them securely and attaching them to headers.

| Feature | Angular Approach | React Approach |
| :--- | :--- | :--- |
| **Storage** | `LocalStorage` or Cookies (via Service). | `LocalStorage` or Cookies (via Context/Custom Hook). |
| **Injection** | HTTP Interceptor automatically attaches header. | You import the `api` instance (created above) or use a Context Provider. |
| **Refresh Flow** | Handled inside Interceptor using `catchError` and `switchMap`. | Handled inside Axios interceptor or a wrapper function. |

**Key Architectural Difference:**
In Angular, the component simply calls `this.http.get()`. It knows nothing about tokens. In React, the component usually imports a configured `api` client, or you wrap your whole app in an `AuthProvider` that injects headers.

---

### 3. Error Handling & Status Codes

How do we handle specific HTTP codes (404, 500, 403)?

#### Angular: Centralized Handling
You can have a `GlobalErrorHandler` that implements `ErrorHandler` and `HttpInterceptor` to catch errors globally.

*   **401 Unauthorized:** Interceptor redirects to Login Page.
*   **403 Forbidden:** Interceptor redirects to "Access Denied" Page.
*   **500 Server Error:** Interceptor shows a generic "Toast" notification.

**Code: Handling Specific Status Codes (Angular Interceptor)**
```typescript
// Inside intercept method...
return next.handle(authReq).pipe(
  catchError((error: HttpErrorResponse) => {
    switch (error.status) {
      case 401:
        this.router.navigate(['/login']);
        break;
      case 403:
        this.router.navigate(['/forbidden']);
        break;
      case 404:
        this.toastr.error("Resource not found");
        break;
      case 500:
        this.toastr.error("Internal Server Error");
        break;
    }
    return throwError(() => new Error(error.message));
  })
);
```

#### React: Error Boundaries & Toasts
React does not have a global HTTP error handler built-in. You rely on:
1.  **Axios Interceptors:** (As shown above) to handle API errors.
2.  **Error Boundaries:** A React component that catches JavaScript errors anywhere in the child component tree (e.g., a rendering crash, not API errors).

**Code: Error Boundary (React)**
```jsx
class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError(error) {
    // Update state so the next render will show the fallback UI.
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // Log to an error reporting service (e.g., Sentry)
    logErrorToService(error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return <h1>Something went wrong. Please refresh.</h1>;
    }
    return this.props.children;
  }
}

// Usage
<ErrorBoundary>
  <App />
</ErrorBoundary>
```

---

### 4. Summary: Architectural Comparison Table

| Cross-Cutting Concern | Angular Implementation | React Implementation |
| :--- | :--- | :--- |
| **HTTP Client** | Built-in `HttpClient`. | Requires `fetch` or `axios`. |
| **Middleware** | `HttpInterceptor` (Class-based). | `axios.interceptors` (Function-based). |
| **Token Attachment** | Automatic via Interceptor. | Manual via Interceptor or explicit header setting. |
| **Global Error Logic** | `HttpInterceptor` + `ErrorHandler` class. | Axios Interceptor + Error Boundary Component. |
| **Status Code Handling** | Centralized `switch` statement in Interceptor. | Centralized logic in Axios response interceptor. |
| **Loading State** | Can use Interceptors to emit loading events to a Service. | Usually local state (`useState`) or Context. |

---

### 5. Other Critical Topics

#### A. Route Guards (Authorization)
*   **Angular:** `CanActivate` Guard. A service that returns `boolean` or `UrlTree`. If false, navigation stops.
    *   *Architect:* Great for security. The route doesn't even load the code bundle if the guard fails.
*   **React:** Higher Order Components (HOCs) or Wrapper Components.
    *   *Code:* `<PrivateRoute><Dashboard /></PrivateRoute>`.
    *   *Architect:* More flexible but requires manual implementation.

#### B. Form Validation
*   **Angular:** Reactive Forms. Built-in `Validators` class. Syncs input to model instantly. Very strict and testable.
*   **React:** Controlled Components (state drives input). Usually requires libraries like `React Hook Form` or `Formik`.

#### C. Lazy Loading
*   **Angular:** Built into the Router config: `loadChildren: () => import('./module').then(m => m.Module)`.
*   **React:** Built into React (React.lazy): `const Comp = React.lazy(() => import('./Comp'))`. Used with `<Suspense>`.

### Final Senior Architect Advice
If your application has **strict security requirements** (complex token refresh logic, role-based routing), **Angular's Interceptor/Guard** model provides a robust, standardized architecture that is harder to break.

If your application requires **rapid iteration** and simpler state flows, **React's flexible interceptor pattern** combined with libraries like React Query (for API caching) is often more productive than Angular's boilerplate.
