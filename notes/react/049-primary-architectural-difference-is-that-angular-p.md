<!-- part: React vs Angular -->
# React vs Angular — Interceptors, Token Management & Error Handling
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

<!-- examples:start -->
## More examples & practice

The note shows class-based Angular interceptors and axios interceptors. These examples add the modern functional style, a refresh flow that does not fire twice, a route guard in both frameworks, a global loading indicator, and form validation side by side.

### Example 1 — A functional Angular interceptor that refreshes the token once (Angular 17)
The class-based `HttpInterceptor` in the note still works, but new code uses `HttpInterceptorFn`. If five requests get 401 together, they must share one refresh call.
```ts
import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from "@angular/common/http";
import { inject } from "@angular/core";
import { Observable, catchError, finalize, shareReplay, switchMap, throwError } from "rxjs";
import { AuthService } from "./auth.service";

let refreshing$: Observable<string> | null = null; // shared by all failed requests

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService); // auth.token(): string | null, auth.refresh(): Observable<string>

  return next(withToken(req, auth.token())).pipe(
    catchError((err: unknown) => {
      const is401 = err instanceof HttpErrorResponse && err.status === 401;
      if (!is401 || req.url.includes("/auth/refresh")) return throwError(() => err);

      refreshing$ ??= auth.refresh().pipe(
        finalize(() => (refreshing$ = null)),
        shareReplay(1)
      );
      // wait for the single refresh, then replay this request with the new token
      return refreshing$.pipe(switchMap((token) => next(withToken(req, token))));
    })
  );
};
```
```ts
// app.config.ts
import { ApplicationConfig } from "@angular/core";
import { provideHttpClient, withInterceptors } from "@angular/common/http";

export const appConfig: ApplicationConfig = {
  providers: [provideHttpClient(withInterceptors([authInterceptor]))],
};
```
**Why it matters:** Components call `this.http.get(...)` and never see tokens or refreshes. This is the "infrastructure" the note talks about.

### Example 2 — Route guards: Angular guard vs React wrapper route
Both protect `/admin`, send anonymous users to login and others to a "forbidden" page.

Angular (functional guard returning a `UrlTree`, with a lazy standalone component):
```ts
import { inject } from "@angular/core";
import { CanActivateFn, Router, Routes } from "@angular/router";
import { AuthService } from "./auth.service";

export const roleGuard = (role: string): CanActivateFn => () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isLoggedIn()) return router.createUrlTree(["/login"]);
  return auth.hasRole(role) || router.createUrlTree(["/forbidden"]);
};

export const routes: Routes = [
  {
    path: "admin",
    canActivate: [roleGuard("admin")],
    // the code for this page is downloaded only if the guard passes
    loadComponent: () => import("./admin.component").then((m) => m.AdminComponent),
  },
];
```
React (React Router v6 layout route):
```tsx
import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";

declare function useAuth(): { user: { role: string } | null };

const Admin = lazy(() => import("./Admin"));

function RequireRole({ role }: { role: string }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return user.role === role ? <Outlet /> : <Navigate to="/forbidden" replace />;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <Routes>
        <Route element={<RequireRole role="admin" />}>
          <Route path="/admin" element={<Admin />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
```
> [!WARNING]
> Both are only UI protection. The API must enforce the role too.

### Example 3 — A global loading indicator
The note says Angular interceptors can emit loading events. Here is a counter in a service (so overlapping requests work), and the React equivalent.

Angular:
```ts
import { Injectable, computed, signal } from "@angular/core";
import { HttpInterceptorFn } from "@angular/common/http";
import { inject } from "@angular/core";
import { finalize } from "rxjs";

@Injectable({ providedIn: "root" })
export class LoadingService {
  private active = signal(0);
  readonly isLoading = computed(() => this.active() > 0);
  start() { this.active.update((n) => n + 1); }
  stop() { this.active.update((n) => n - 1); }
}

export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  const loading = inject(LoadingService);
  loading.start();
  return next(req).pipe(finalize(() => loading.stop())); // runs on success, error and cancel
};

// app.component template:  @if (loading.isLoading()) { <div class="spinner"></div> }
```
React with TanStack Query (it already counts the in-flight requests):
```tsx
import { useIsFetching, useIsMutating } from "@tanstack/react-query";

export function GlobalSpinner() {
  const busy = useIsFetching() + useIsMutating();
  return busy > 0 ? <div className="spinner" role="status" aria-label="Loading" /> : null;
}
```
**Why it matters:** A simple boolean breaks when two requests overlap (the first to finish hides the spinner). A counter does not.

### Example 4 — Form validation: Angular Reactive Forms vs React Hook Form with Zod
Same rule in both: valid email, password at least 8 characters, and the confirmation must match.

Angular (typed reactive form with a group validator):
```ts
import { Component, inject } from "@angular/core";
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from "@angular/forms";

const passwordsMatch = (g: AbstractControl): ValidationErrors | null =>
  g.get("password")?.value === g.get("confirm")?.value ? null : { mismatch: true };

@Component({
  selector: "app-signup",
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <input formControlName="email" />
      @if (form.controls.email.touched && form.controls.email.invalid) { <small>Valid email required</small> }
      <input type="password" formControlName="password" />
      <input type="password" formControlName="confirm" />
      @if (form.errors?.['mismatch'] && form.controls.confirm.touched) { <small>Passwords differ</small> }
      <button [disabled]="form.invalid">Sign up</button>
    </form>
  `,
})
export class SignupComponent {
  private fb = inject(FormBuilder).nonNullable;
  form = this.fb.group(
    {
      email: ["", [Validators.required, Validators.email]],
      password: ["", [Validators.required, Validators.minLength(8)]],
      confirm: [""],
    },
    { validators: passwordsMatch }
  );
  submit() { console.log(this.form.getRawValue()); }
}
```
React:
```tsx
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const schema = z
  .object({
    email: z.string().email("Valid email required"),
    password: z.string().min(8, "At least 8 characters"),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords differ" });

type FormData = z.infer<typeof schema>;

export function Signup() {
  const { register, handleSubmit, formState: { errors, isValid } } = useForm<FormData>({
    resolver: zodResolver(schema),
    mode: "onTouched",
  });

  return (
    <form onSubmit={handleSubmit((d) => console.log(d))}>
      <input {...register("email")} />
      {errors.email && <small>{errors.email.message}</small>}
      <input type="password" {...register("password")} />
      <input type="password" {...register("confirm")} />
      {errors.confirm && <small>{errors.confirm.message}</small>}
      <button disabled={!isValid}>Sign up</button>
    </form>
  );
}
```
**Why it matters:** Angular ships the form engine; in React you pick one (React Hook Form) and a schema library, and you can reuse the Zod schema on a Node server.

### Practice
1. Why is `refreshing$` declared outside the interceptor function in Example 1?
   **Answer:** The function runs once per request. A module-level variable lets all concurrent requests see the same in-flight refresh and share it.
2. Which RxJS operator runs code on success, error and cancellation alike (for hiding a spinner)?
   **Answer:** `finalize`.
3. In Angular, how does a guard redirect instead of just blocking navigation?
   **Answer:** Return a `UrlTree`, for example `router.createUrlTree(["/login"])`, instead of `false`.
<!-- examples:end -->
