<!-- part: Real-Time Scenarios -->
# HTTP Interceptor Scenarios with Code — Ordering, Spinners, Retries & Timing
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> HTTP interceptor scenarios: execution order, skipping an interceptor per request, a global loading spinner, retrying failed calls and measuring response time. Interceptors form a chain that wraps every request.

```mermaid
flowchart LR
    REQ["Request"] --> A["Auth"] --> L["Logging"] --> E["Error"] --> S["Server"]
    S --> E2["Error"] --> L2["Logging"] --> A2["Auth"] --> RES["Response"]
```

### Key points
- **Order**: requests pass interceptors in registration order; responses return in reverse.
- **Skip** an interceptor with `HttpContext` and a custom token or a marker header.
- **Global spinner** counts active requests and uses `finalize` to decrement.
- **Retry** with `retry({ count: 3, delay })` for transient failures only.
- **Timing** uses `performance.now()` or `Date.now()` before and after `next`.
- **Immutability**: requests are immutable, so use `req.clone()`.

### Quick example
```typescript
export const retryInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(retry({ count: 3, delay: 1000 }));
// provideHttpClient(withInterceptors([authInterceptor, retryInterceptor]))
// failing call is attempted up to 4 times in total (1 + 3 retries)
```

> [!TIP]
> Do not blindly retry non-idempotent calls such as POST; it can create duplicates.
<!-- visual:end -->

Here is a detailed explanation with real-time scenarios and code samples for these advanced HTTP Interceptor questions.

---

### 1. You have three interceptors (Auth, Logging, Error). In what order should they execute and why?

**Recommended Registration Order (in `providers` array):**
`[ErrorInterceptor, LoggingInterceptor, AuthInterceptor]`

**Explanation of the Flow:**
Angular interceptors form a chain. The execution order is **Top-Down** for outgoing requests and **Bottom-Up** for incoming responses.

1.  **Outgoing Request (Client → Server):**
    *   **ErrorInterceptor:** Runs first (Setup error handling context).
    *   **LoggingInterceptor:** Runs second (Logs the request details).
    *   **AuthInterceptor:** Runs last (Adds the Token). This is crucial because the token should be added *after* logging generic request info but *before* sending it to the server.

2.  **Incoming Response (Server → Client):**
    *   **AuthInterceptor:** Sees the response first. Ideally, it does nothing for success. If it's a `401`, it handles refreshing the token here.
    *   **LoggingInterceptor:** Sees the response second. It calculates the duration and logs the success/failure.
    *   **ErrorInterceptor:** Sees the response last. It catches any errors that weren't handled by Auth (like `500` or `404`) and shows a global "Toast" notification to the user.

**Why this order?**
You want the **Auth Interceptor** closest to the network (last on request, first on response) so it can handle authentication specifics (401 Refresh) before generic error handlers catch them and show UI notifications.

---

### 2. You need to add a custom header to only some API calls. How would you skip the interceptor for specific requests?

**Explanation:**
You can't "physically" skip an interceptor in the chain, but you can use a **flag** (usually a custom header) to tell the interceptor to ignore its logic for that specific request.

**Real-Time Scenario:**
You have a `CacheInterceptor` that returns cached data for API calls. However, for a "Refresh" button action, you need to force a network call and bypass the cache.

**Sample Code:**

**1. Service (Adding the header):**
```typescript
// This request tells the interceptor to skip logic
getFreshData() {
  const headers = new HttpHeaders({ 'X-Skip-Cache': 'true' });
  return this.http.get('/api/data', { headers });
}
```

**2. Interceptor (Checking the header):**
```typescript
intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
  // Check if the skip header exists
  if (req.headers.has('X-Skip-Cache')) {
    // Remove the header and pass through without caching logic
    const cleanReq = req.clone({ headers: req.headers.delete('X-Skip-Cache') });
    return next.handle(cleanReq);
  }

  // Normal caching logic
  return this.cacheService.get(req) || next.handle(req);
}
```

---

### 3. Your application needs to show a global loading spinner for all HTTP requests. How would you implement this using interceptors?

**Explanation:**
You can use a `LoadingService` with a counter (to handle concurrent requests) and the `finalize` RxJS operator to ensure the spinner hides whether the request succeeds or fails.

**Real-Time Scenario:**
A dashboard loads 5 widgets simultaneously. You want a spinner to appear as soon as the first request starts and disappear only after the *last* request finishes.

**Sample Code:**

**Interceptor:**
```typescript
intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
  // Tell service to show spinner (increment counter)
  this.loadingService.show();

  return next.handle(req).pipe(
    // finalize runs on both success and error
    finalize(() => {
      // Tell service to hide spinner (decrement counter)
      this.loadingService.hide();
    })
  );
}
```

**Loading Service Logic:**
```typescript
private loadingCount = 0;
private loadingSubject = new BehaviorSubject<boolean>(false);
loading$ = this.loadingSubject.asObservable();

show() {
  this.loadingCount++;
  this.loadingSubject.next(true);
}

hide() {
  this.loadingCount--;
  if (this.loadingCount === 0) {
    this.loadingSubject.next(false);
  }
}
```

---

### 4. If one API call fails, you need to retry it 3 times before showing an error. How would you implement this?

**Explanation:**
Network glitches can cause temporary failures. The `retry` RxJS operator allows you to automatically resubscribe to the observable (re-issue the HTTP request) a specified number of times before giving up.

**Real-Time Scenario:**
A mobile user enters an elevator and loses signal for a second. The API call fails. The `retry` operator waits and tries again. By the 2nd retry, the signal is back, and the request succeeds without the user seeing an error page.

**Sample Code:**
```typescript
import { retry } from 'rxjs/operators';

intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
  return next.handle(req).pipe(
    // Retry up to 3 times on failure
    retry(3) 
  );
}
```

**Advanced Scenario:**
You only want to retry on specific errors (like network timeouts), not on client errors (like 404 Not Found).
```typescript
import { retryWhen, delay, scan } from 'rxjs/operators';

// Logic to retry only on 503 or 0 (network error) with a 1-second delay
return next.handle(req).pipe(
  retryWhen(errors => 
    errors.pipe(
      delay(1000), // Wait 1 sec between retries
      scan((count, error) => {
        if (count >= 3 || (error.status !== 503 && error.status !== 0)) {
          throw error; // Give up
        }
        return count + 1;
      }, 0)
    )
  )
);
```

---

### 5. How would you measure API response time using an interceptor?

**Explanation:**
You capture the timestamp before sending the request and compare it with the timestamp in the `finalize` or `tap` operator when the response completes.

**Real-Time Scenario:**
You want to log performance metrics to your backend analytics. If an API takes longer than 2 seconds, you flag it as "slow" for your DevOps team to investigate.

**Sample Code:**
```typescript
import { tap, finalize } from 'rxjs/operators';

intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
  const startTime = Date.now(); // Start timer
  
  return next.handle(req).pipe(
    tap(event => {
      if (event instanceof HttpResponse) {
        // This block runs on success
        const endTime = Date.now();
        const duration = endTime - startTime;
        console.log(`API ${req.url} took ${duration}ms`);
        
        // Send to analytics service
        if (duration > 2000) {
          this.analyticsService.logSlowApi(req.url, duration);
        }
      }
    })
  );
}
```

<!-- examples:start -->
## More examples & practice

The note uses class-based interceptors and some deprecated operators such as `retryWhen`. These examples show the same scenarios as functional interceptors (Angular 15+, `provideHttpClient(withInterceptors([...]))`) and add two pieces the note describes without code: a cache with a skip flag and a global error toast driven by .NET problem details.

### Example 1 — See the interceptor order with your own eyes
The note says requests go through the interceptors in registration order and responses come back in reverse. This tiny test setup prints the order, so you can check it in a real app.
```ts
// order-demo.ts
import { HttpEventType, HttpInterceptorFn } from '@angular/common/http';
import { tap } from 'rxjs';

const tracer = (name: string): HttpInterceptorFn => (req, next) => {
  console.log(`${name}: request out`);
  return next(req).pipe(
    tap(event => {
      if (event.type === HttpEventType.Response) console.log(`${name}: response in`);
    })
  );
};

export const errorTracer = tracer('Error');
export const loggingTracer = tracer('Logging');
export const authTracer = tracer('Auth');

// app.config.ts
provideHttpClient(withInterceptors([errorTracer, loggingTracer, authTracer]))
```
```text
Error: request out
Logging: request out
Auth: request out
   ... HTTP call to the server ...
Auth: response in
Logging: response in
Error: response in
```
**Why it matters:** The first interceptor in the array is the outermost one. Put `auth` last and it sits closest to the network, so it sees the raw 401 first and can refresh the token before the error interceptor shows a toast.

### Example 2 — A cache interceptor with a per-request "skip" flag
The note passes a custom header and removes it again. `HttpContext` is cleaner: it travels with the request, never goes over the network, and is type-safe. Here a "Refresh" button bypasses the cache read but still updates the cache.
```ts
// cache.interceptor.ts
import { HttpContextToken, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { of, tap } from 'rxjs';

export const FORCE_REFRESH = new HttpContextToken<boolean>(() => false);

const cache = new Map<string, HttpResponse<unknown>>();

export const cacheInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method !== 'GET') return next(req);              // only cache reads

  if (!req.context.get(FORCE_REFRESH)) {
    const hit = cache.get(req.urlWithParams);
    if (hit) return of(hit.clone());                       // served without a network call
  }

  return next(req).pipe(
    tap(event => {
      if (event instanceof HttpResponse) cache.set(req.urlWithParams, event);
    })
  );
};

// data.service.ts
import { HttpClient, HttpContext } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class DataService {
  private readonly http = inject(HttpClient);

  getData() {
    return this.http.get<Item[]>('/api/data');
  }

  refreshData() {
    return this.http.get<Item[]>('/api/data', {
      context: new HttpContext().set(FORCE_REFRESH, true),
    });
  }
}
```
```text
getData()      -> GET /api/data  (network)
getData()      -> served from cache
refreshData()  -> GET /api/data  (network, cache updated)
getData()      -> served from cache (with the fresh data)
```
> [!TIP]
> A real cache also needs an expiry time and a way to clear it after POST, PUT or DELETE calls.

### Example 3 — A global loading spinner driven by a signal
The note uses a `BehaviorSubject` and a counter. With signals the service is smaller, and `finalize` still guarantees the counter goes down on success, error and cancellation.
```ts
// loading.service.ts
import { Injectable, computed, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly active = signal(0);
  readonly isLoading = computed(() => this.active() > 0);

  show() { this.active.update(n => n + 1); }
  hide() { this.active.update(n => Math.max(0, n - 1)); }
}

// loading.interceptor.ts
import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';

export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  const loading = inject(LoadingService);
  loading.show();
  return next(req).pipe(finalize(() => loading.hide()));
};
```
```html
<!-- app.component.html -->
@if (loading.isLoading()) {
  <div class="spinner" role="status" aria-label="Loading"></div>
}
<router-outlet />
```
```text
5 widgets start   -> active = 5, spinner ON
4 finish          -> active = 1, spinner still ON
last one fails    -> finalize runs, active = 0, spinner OFF
```
**Why it matters:** A counter, not a boolean, is what stops the spinner from disappearing while other requests are still running.

### Example 4 — Retry only what is safe, with exponential backoff
`retryWhen` is deprecated. `retry({ count, delay })` can decide per error whether to retry, and the delay function can grow with each attempt. Here only network errors (status 0) and 503 on idempotent methods are retried.
```ts
// retry.interceptor.ts
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { retry, throwError, timer } from 'rxjs';

const IDEMPOTENT = ['GET', 'HEAD', 'PUT', 'DELETE'];

export const retryInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    retry({
      count: 3,
      delay: (error: HttpErrorResponse, attempt: number) => {
        const transient = error.status === 0 || error.status === 503;
        if (!transient || !IDEMPOTENT.includes(req.method)) {
          return throwError(() => error);                  // give up immediately
        }
        return timer(500 * 2 ** (attempt - 1));            // 500 ms, 1 s, 2 s
      },
    })
  );
```
```text
GET /api/news -> 503   wait 0.5 s
GET /api/news -> 503   wait 1 s
GET /api/news -> 200   the component never sees an error

POST /api/orders -> 503   not retried, error goes straight to the caller
GET  /api/news   -> 404   not retried (client error)
```
> [!WARNING]
> Retrying a POST can create duplicate orders. Retry non-idempotent calls only if the API supports an idempotency key.

### Example 5 — A global error toast built from ASP.NET Core problem details
The note says the error interceptor "shows a global toast" but not how. ASP.NET Core can return a standard JSON error (RFC 7807), and the interceptor reads its `detail`.
```csharp
// Program.cs (.NET 8)
builder.Services.AddProblemDetails();
var app = builder.Build();
app.UseExceptionHandler();      // unhandled exceptions become problem details
app.UseStatusCodePages();       // plain 404, 403 and so on also use the same format

app.MapPost("/api/orders", (OrderDto dto) =>
    dto.Quantity <= 0
        ? Results.Problem(title: "Invalid order", detail: "Quantity must be at least 1.", statusCode: 400)
        : Results.Created($"/api/orders/{Guid.NewGuid()}", dto));

app.Run();

record OrderDto(string Sku, int Quantity);
```
```ts
// error.interceptor.ts
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

interface ProblemDetails { title?: string; detail?: string }

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401) {                            // 401 belongs to the auth interceptor
        const problem = err.error as ProblemDetails | null;
        toast.error(
          problem?.detail ?? problem?.title ?? (err.status === 0 ? 'Network error' : 'Unexpected error')
        );
      }
      return throwError(() => err);                        // callers can still handle it
    })
  );
};
```
```text
POST /api/orders  { "sku": "A1", "quantity": 0 }

400 Bad Request
{ "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1", "title": "Invalid order", "status": 400, "detail": "Quantity must be at least 1." }

Toast shown: "Quantity must be at least 1."
```
**Why it matters:** One convention on the server means one small interceptor on the client, instead of error parsing in every component.

### Practice
1. Why does an interceptor call `req.clone()` instead of changing `req.headers`?
   **Answer:** `HttpRequest` is immutable. `req.clone({ setHeaders: { 'X-Trace': id } })` returns a modified copy that you pass to `next`.
2. Add the auth header only for your own API, not for third-party URLs.
   **Answer:**
   ```ts
   export const authInterceptor: HttpInterceptorFn = (req, next) =>
     req.url.startsWith('/api/')
       ? next(req.clone({ setHeaders: { Authorization: `Bearer ${inject(AuthService).accessToken()}` } }))
       : next(req);
   ```
3. Register the three interceptors from Example 1 in the order Error, Logging, Auth.
   **Answer:** `provideHttpClient(withInterceptors([errorInterceptor, loggingInterceptor, authInterceptor]))`
<!-- examples:end -->
