<!-- part: HTTP, API Integration, Interceptors & Security -->
# Angular Interview Set 22 — XSRF, Rate Limiting, takeUntilDestroyed & GraphQL
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Hardening and observing an Angular HTTP layer: XSRF protection, client-side rate limiting, latency monitoring, network status, automatic unsubscription and GraphQL access.

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Angular HttpClient
    participant S as Server
    S->>B: Set XSRF-TOKEN cookie
    B->>A: Mutating request
    A->>S: Send X-XSRF-TOKEN header
    S-->>A: Validate then respond
```

### Key points
- **XSRF** protection reads the `XSRF-TOKEN` cookie and sends it back as the `X-XSRF-TOKEN` header on mutating requests.
- **Concurrency limit** uses `mergeMap` with a concurrency argument to cap parallel calls.
- **Latency interceptor** measures time per request for monitoring.
- **Network status service** wraps `online` and `offline` events in an observable.
- **takeUntilDestroyed** (Angular 16+) completes subscriptions when the component or service is destroyed.
- **GraphQL** (for example Apollo) queries exactly the fields needed through one endpoint.

### Quick example
```typescript
@Component({ /* ... */ })
export class Feed {
  private http = inject(HttpClient);
  constructor() {
    interval(5000).pipe(
      switchMap(() => this.http.get('/api/feed')),
      takeUntilDestroyed()   // auto-unsubscribes on destroy
    ).subscribe();
  }
}
```

> [!TIP]
> `takeUntilDestroyed()` without arguments only works in an injection context such as a constructor; elsewhere pass a `DestroyRef`.
<!-- visual:end -->

Here are more advanced API-related scenarios focusing on **Security**, **Client-Side Concurrency**, **Monitoring**, and **Modern Angular Patterns**.

---

### **1. Security: XSRF/CSRF Protection (The "Double Submit" Pattern)**
**Scenario:** Your backend team is worried about Cross-Site Request Forgery (CSRF). They want the frontend to read a token from a cookie and send it back in a header for every mutating request (POST, PUT, DELETE).

**Level 1: Basic (Manual Handling)**
*   *Concept:* Manually reading `document.cookie` and adding headers.
*   *Problem:* Browsers prevent JavaScript from reading `HttpOnly` cookies (which is actually safer).

**Level 2: Advanced (Angular HttpClient XSRF Support)**
*   *Concept:* Angular has built-in support for this. If the server sends a cookie (usually named `XSRF-TOKEN`), Angular automatically reads it (even if HttpOnly isn't set, or handles the flow if configured) and adds it to the request headers.
*   *Configuration:*

```typescript
// app.config.ts
import { provideHttpClient, withXsrfConfiguration } from '@angular/common/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withXsrfConfiguration({
        // 1. The name of the cookie the server sends
        cookieName: 'XSRF-TOKEN', 
        // 2. The name of the header Angular should send back
        headerName: 'X-XSRF-TOKEN' 
      })
    )
  ]
};
```
*Note:* Angular does this automatically for all non-GET requests. This is a critical enterprise security feature that requires almost zero code inside your components.

---

### **2. Client-Side Concurrency Control (Rate Limiting)**
**Scenario:** You need to process 100 items (e.g., "Bulk Delete"). You cannot fire 100 HTTP requests at once or the server will crash (DDOS). You want to process them in batches of 5.

**Level 1: Basic (Promise.all / forkJoin)**
*   *Problem:* Fires all requests simultaneously.

**Level 2: Advanced (RxJS `mergeMap` with Concurrency Parameter)**
*   *Concept:* `mergeMap` accepts a second argument `concurrent`, which limits how many inner observables are active at once.

**Code:**
```typescript
import { from } from 'rxjs';
import { mergeMap, toArray } from 'rxjs/operators';

export class BatchService {
  constructor(private http: HttpClient) {}

  deleteItems(ids: number[]) {
    from(ids).pipe(
      // Process 5 requests at a time
      mergeMap(id => this.http.delete(`/api/items/${id}`), 5),
      // Optional: Collect all results into a single array when done
      toArray()
    ).subscribe({
      next: (results) => console.log('All items deleted', results),
      error: (err) => console.error('One failed, stopping others if configured')
    });
  }
}
```

---

### **3. API Latency Monitoring (Performance Interceptor)**
**Scenario:** You want to log a warning if any API call takes longer than 2 seconds, so you can report it to your DevOps team.

**Level 1: Basic (Console Logs)**
*   *Concept:* `console.time()` and `console.timeEnd()` in every service.

**Level 2: Advanced (Timing Interceptor)**
*   *Concept:* Capture the start time in the request and calculate duration in the response.

**Code:**
```typescript
import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class PerformanceInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const startTime = Date.now();
    
    return next.handle(req).pipe(
      tap(() => {
        const duration = Date.now() - startTime;
        
        if (duration > 2000) {
          console.warn(`⚠️ API Slow: ${req.url} took ${duration}ms`);
          // this.analyticsService.trackSlowApi(req.url, duration);
        } else {
          console.log(`API OK: ${req.url} took ${duration}ms`);
        }
      })
    );
  }
}
```

---

### **4. Global Network Status Service (Online/Offline)**
**Scenario:** The user loses internet connection. You want to disable all "Submit" buttons globally and show a "You are offline" banner.

**Level 1: Basic (Navigator.onLine)**
*   *Problem:* Checks only once. Doesn't update when the connection comes back.

**Level 2: Advanced (RxJS `fromEvent`)**
*   *Concept:* Listen to browser `online` and `offline` events and expose them as an Observable.

**Code:**
```typescript
import { Injectable } from '@angular/core';
import { Observable, fromEvent, map, startWith } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class NetworkService {
  // Create an observable that emits true/false based on connection
  public isOnline$: Observable<boolean>;

  constructor() {
    this.isOnline$ = new Observable<boolean>(subscriber => {
      // Initial value
      subscriber.next(navigator.onLine);
      
      // Listen for changes
      window.addEventListener('online', () => subscriber.next(true));
      window.addEventListener('offline', () => subscriber.next(false));
    });
  }
}
```

**Usage in Component:**
```typescript
isOnline$ = this.networkService.isOnline$;

// Template
<div *ngIf="!(isOnline$ | async)" class="offline-banner">
  You are currently offline. Changes will not be saved.
</div>

<button [disabled]="!(isOnline$ | async)">Submit</button>
```

---

### **5. Automatic Cleanup: `takeUntilDestroyed` (Angular 16+)**
**Scenario:** You subscribe to an infinite stream (e.g., a WebSocket or a `BehaviorSubject`) in a component. You forget to unsubscribe in `ngOnDestroy`.

**Level 1: Basic (takeUntil subject)**
*   *Concept:* Creating a `destroy$` subject and calling `next()` in `ngOnDestroy` (seen in previous examples).

**Level 2: Advanced (Angular 16 Built-in)**
*   *Concept:* Use `takeUntilDestroyed()`. This operator automatically unsubscribes when the component's DestroyRef is triggered. No `ngOnDestroy` boilerplate needed.

**Code:**
```typescript
import { Component, OnInit, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({ ... })
export class ModernComponent implements OnInit {
  private dataService = inject(DataService);
  private destroyRef = inject(DestroyRef);

  ngOnInit() {
    this.dataService.getData().pipe(
      // Automatically unsubscribes when component is destroyed
      takeUntilDestroyed() 
    ).subscribe(data => {
      console.log(data);
    });
  }
  
  // No ngOnDestroy needed!
}
```

---

### **6. GraphQL Integration Pattern (Apollo)**
**Scenario:** Your company uses GraphQL instead of REST. You need to fetch data.

**Level 1: Basic (HTTP POST)**
*   *Concept:* Use `HttpClient` to POST to `/graphql` with a query string.
*   *Problem:* No caching, no type safety, manual query construction.

**Level 2: Advanced (Apollo Client)**
*   *Concept:* Use the Apollo Angular library. It acts as a state management layer for your API data.

**Setup:**
```typescript
import { Apollo } from 'apollo-angular';
import { gql } from 'graphql-tag';

const GET_USERS = gql`
  query GetUsers {
    users {
      id
      name
    }
  }
`;

@Component({ ... })
export class GraphQLComponent {
  users$: Observable<any>;

  constructor(private apollo: Apollo) {
    this.users$ = this.apollo.watchQuery({
      query: GET_USERS
    }).valueChanges.pipe(
      map((result: any) => result.data.users)
    );
  }
}
```
*Benefit:* Apollo handles caching automatically. If you request `users` again, it loads instantly from cache without hitting the server.

<!-- examples:start -->
## More examples & practice

These examples add the missing pieces around the note: the server side of XSRF, a bulk operation with progress and error counts, a functional latency interceptor, a signal-based online indicator and GraphQL calls with variables.

### Example 1 — XSRF end to end: Angular plus ASP.NET Core
The note only shows the Angular configuration. It works only if the server sets the cookie and validates the header. Here is a matching ASP.NET Core 8 setup.
```csharp
// Program.cs
using Microsoft.AspNetCore.Antiforgery;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddAntiforgery(o => o.HeaderName = "X-XSRF-TOKEN");
var app = builder.Build();

app.UseAntiforgery();

// Angular calls this once at startup (or after login)
app.MapGet("/api/csrf", (HttpContext ctx, IAntiforgery af) =>
{
    var tokens = af.GetAndStoreTokens(ctx);
    ctx.Response.Cookies.Append("XSRF-TOKEN", tokens.RequestToken!,
        new CookieOptions { HttpOnly = false, SameSite = SameSiteMode.Strict, Secure = true });
    return Results.NoContent();
});

app.MapPost("/api/orders", (OrderDto dto) => Results.Ok(dto))
   .RequireAuthorization();   // minimal APIs validate the antiforgery token for form binding;
                              // for JSON bodies validate explicitly if needed
app.Run();
```
```ts
// Angular: default names already match the cookie XSRF-TOKEN, so only the header needs setting
provideHttpClient(withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }))
```
```text
POST /api/orders
Cookie: XSRF-TOKEN=CfDJ8...          (set by the server)
X-XSRF-TOKEN: CfDJ8...                (added by Angular)
```
> [!IMPORTANT]
> Angular adds the header only for mutating requests (not GET or HEAD) and only to relative URLs or the same origin. It does not add it for calls to another domain.

**Why it matters:** the cookie must be readable by JavaScript (`HttpOnly = false`) for this pattern. The security comes from a different site not being able to read it.

### Example 2 — Bulk delete with 5 at a time, progress and failed items
The note stops everything at the first error. A real bulk job usually continues, counts what failed and reports progress.
```ts
import { from, of, mergeMap, catchError, scan, map } from 'rxjs';

interface BulkState { done: number; failed: number[]; total: number; }

deleteItems(ids: number[]): Observable<BulkState> {
  return from(ids).pipe(
    mergeMap(
      id =>
        this.http.delete(`/api/items/${id}`).pipe(
          map(() => ({ id, ok: true })),
          catchError(() => of({ id, ok: false })),   // do not stop the others
        ),
      5,                                              // max 5 requests at once
    ),
    scan<{ id: number; ok: boolean }, BulkState>(
      (s, r) => ({
        ...s,
        done: s.done + 1,
        failed: r.ok ? s.failed : [...s.failed, r.id],
      }),
      { done: 0, failed: [], total: ids.length },
    ),
  );
}

// component
this.svc.deleteItems(selectedIds).subscribe(s => {
  this.progress.set(Math.round((s.done / s.total) * 100));
  if (s.done === s.total && s.failed.length) this.error.set(`${s.failed.length} failed`);
});
```
```text
ids = 1..12, id 7 returns 500
progress: 8% 17% 25% ... 100%     final state: { done: 12, failed: [7], total: 12 }
```
**Why it matters:** `mergeMap` with a concurrency limit keeps the server healthy, and `catchError` inside the inner stream turns one failure into data instead of ending the whole job.

### Example 3 — Latency interceptor (functional) that works for failures too
The note's `tap(() => ...)` fires for every event type and not for errors. This version measures once, on completion, and also logs failed calls.
```ts
import { HttpInterceptorFn } from '@angular/common/http';
import { finalize } from 'rxjs';

export const latencyInterceptor: HttpInterceptorFn = (req, next) => {
  const start = performance.now();
  let outcome = 'ok';

  return next(req).pipe(
    tap({ error: () => (outcome = 'error') }),
    finalize(() => {
      const ms = Math.round(performance.now() - start);
      const msg = `${req.method} ${req.urlWithParams} ${outcome} ${ms}ms`;
      if (ms > 2000) console.warn('Slow API:', msg);
      else console.debug(msg);
    }),
  );
};
```
```text
GET /api/orders?page=1 ok 142ms
Slow API: GET /api/report error 3120ms
```
**Why it matters:** `performance.now()` is monotonic (unaffected by clock changes), and `finalize` also runs when the request is cancelled, so aborted calls are visible.

### Example 4 — Online/offline indicator with signals
The note's observable never removes its event listeners. `fromEvent` cleans up on unsubscribe, and `toSignal` removes the need for the `async` pipe.
```ts
import { Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { fromEvent, map, merge, startWith } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class NetworkService {
  readonly isOnline = toSignal(
    merge(
      fromEvent(window, 'online').pipe(map(() => true)),
      fromEvent(window, 'offline').pipe(map(() => false)),
    ).pipe(startWith(navigator.onLine)),
    { requireSync: true },
  );
}
```
```html
@if (!network.isOnline()) {
  <div class="offline-banner" role="alert">You are offline. Changes will not be saved.</div>
}
<button [disabled]="!network.isOnline()">Submit</button>
```
> [!TIP]
> `navigator.onLine === true` only means a network interface exists, not that your API is reachable. For critical flows also handle `HttpErrorResponse` with `status === 0`.

**Why it matters:** `requireSync: true` is valid because `startWith` gives a value immediately, so the signal is never `undefined`.

### Example 5 — GraphQL: typed query with variables, via `HttpClient` and Apollo
The note shows `watchQuery` without variables or types. Here are both options for a query with a parameter.
```ts
// Option A: plain HttpClient (no extra library, no cache)
interface UsersResult { data: { users: { id: string; name: string }[] }; errors?: { message: string }[]; }

getUsers(role: string) {
  const query = `query ($role: String!) { users(role: $role) { id name } }`;
  return this.http.post<UsersResult>('/graphql', { query, variables: { role } }).pipe(
    map(r => {
      if (r.errors?.length) throw new Error(r.errors[0].message);
      return r.data.users;
    }),
  );
}

// Option B: Apollo Angular
// app.config.ts
import { provideApollo } from 'apollo-angular';
import { HttpLink } from 'apollo-angular/http';
import { InMemoryCache } from '@apollo/client/core';

provideApollo(() => ({
  link: inject(HttpLink).create({ uri: '/graphql' }),
  cache: new InMemoryCache(),
})),

// user.service.ts
const GET_USERS = gql`
  query GetUsers($role: String!) { users(role: $role) { id name } }
`;

users$ = (role: string) =>
  this.apollo
    .watchQuery<{ users: User[] }, { role: string }>({ query: GET_USERS, variables: { role } })
    .valueChanges.pipe(map(r => r.data?.users ?? []));
```
```json
{ "data": { "users": [ { "id": "1", "name": "Ann" }, { "id": "2", "name": "Raj" } ] } }
```
**Why it matters:** GraphQL returns HTTP 200 even for query errors, so check the `errors` array. Never build the query string by joining user input; always use variables.

### Practice
1. Change Example 2 so that failed deletes are retried once before they count as failed.
   **Answer:** add `retry(1)` before `catchError` in the inner pipe: `this.http.delete(...).pipe(retry(1), map(...), catchError(...))`.
2. Why must the XSRF cookie not be `HttpOnly` in this pattern?
   **Answer:** Angular's JavaScript has to read the cookie value to copy it into the header. An `HttpOnly` cookie is invisible to scripts.
3. Rewrite `takeUntilDestroyed()` so it works inside `ngOnInit`.
   **Answer:** inject a `DestroyRef` and pass it: `private destroyRef = inject(DestroyRef);` then `.pipe(takeUntilDestroyed(this.destroyRef))`.
<!-- examples:end -->
