<!-- part: Scenarios & challenges -->
# real-time scenarios and code samples for these advanced HTTP Interceptor questions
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
