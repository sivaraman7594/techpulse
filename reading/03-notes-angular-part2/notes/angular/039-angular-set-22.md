<!-- part: Interview Q&A -->
# Angular Set 22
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
