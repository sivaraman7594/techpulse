<!-- part: Interview Q&A -->
# Angular Set 20
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> RxJS recipes for real UI problems: block double clicks with exhaustMap, show cached data then refresh silently, accumulate pages with scan, build query strings safely, retry with a toast and track loading per request.

```mermaid
sequenceDiagram
    participant U as User
    participant B as Login button
    participant S as Server
    U->>B: Click
    B->>S: POST login
    U->>B: Click again
    Note over B: ignored by exhaustMap
    S-->>B: Response
    B-->>U: Done
```

### Key points
- **exhaustMap** ignores new triggers while an inner request is running; ideal for submit buttons.
- **Stale-while-revalidate** emits cached data immediately, then the fresh response.
- **scan** accumulates values over time, such as appending each page for infinite scroll.
- **HttpParams** builds encoded query strings without manual concatenation.
- **retry + catchError** recovers from transient errors and shows a toast.
- **Per-request loading state** avoids one global spinner for unrelated calls.

### Quick example
```typescript
const pages$ = loadMore$.pipe(
  concatMap(page => this.http.get<Item[]>('/api/items', { params: new HttpParams().set('page', page) })),
  scan((all, next) => [...all, ...next], [] as Item[])
);
// page 1 -> 10 items, page 2 -> 20 items (accumulated)
```

> [!TIP]
> `HttpParams` is immutable: `params.set(...)` returns a new object, so reassign it.
<!-- visual:end -->

Here are more advanced API-related scenarios focusing on **User Experience (UX)**, **Network Reliability**, and **Data Stream Management**.

---

### **1. The "Login Button" Problem: Preventing Double Clicks (`exhaustMap`)**
**Scenario:** A user clicks the "Login" button. The API takes 3 seconds. The user gets impatient and clicks it again. You don't want to fire two login requests.

**Level 1: Basic (Disabling Button)**
*   *Concept:* Set `isSubmitting = true` in the component to disable the button via `[disabled]`.
*   *Drawback:* You have to write this logic for every form.

**Level 2: Advanced (`exhaustMap` Operator)**
*   *Concept:* `exhaustMap` ignores new source values until the current inner observable completes. It is the perfect operator for "Action -> API -> Wait" scenarios like Login or Save forms.

**Code:**
```typescript
// component.ts
import { Subject } from 'rxjs';
import { exhaustMap } from 'rxjs/operators';

export class LoginComponent {
  private loginSubject = new Subject<Credentials>();

  constructor(private authService: AuthService) {
    this.loginSubject.pipe(
      // If user clicks rapidly, ignore clicks while the API call is pending
      exhaustMap(creds => this.authService.login(creds))
    ).subscribe({
      next: (res) => console.log('Logged in'),
      error: (err) => console.log('Login failed, button becomes active again')
    });
  }

  onButtonClick() {
    // Just push the event to the stream
    this.loginSubject.next({ user: '...', pass: '...' });
  }
}
```

---

### **2. "Stale-While-Revalidate" (Instant Data + Silent Update)**
**Scenario:** A news feed. You want the user to see the cached news *immediately* (so the UI is fast), but you still want to fetch the latest news in the background and update the list silently.

**Level 1: Basic (Cache or Network)**
*   *Concept:* You either show the cache OR show the spinner while fetching network.
*   *Problem:* User sees old data, or user sees a spinner unnecessarily.

**Level 2: Advanced (Hybrid Approach)**
*   *Concept:* 
    1.  Emit cached data immediately (if exists).
    2.  Fire API request.
    3.  Emit fresh data when it arrives.

**Code:**
```typescript
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, BehaviorSubject } from 'rxjs';
import { tap, shareReplay } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class NewsService {
  private cache$: Observable<any> | null = null;

  getNews(): Observable<any> {
    if (this.cache$) {
      // Return cached data immediately (synchronously)
      // Note: This part is simplified; usually involves BehaviorSubjects for true sync emission
    }
    
    // Fetch from network
    return this.http.get('/api/news').pipe(
      tap(data => {
        // Update cache after fetch
        this.cache$ = of(data); 
      }),
      shareReplay(1)
    );
  }
}
```

**Advanced Implementation (Using Signals - v16+):**
```typescript
@Injectable({ providedIn: 'root' })
export class NewsService {
  private newsCache = signal<News[] | null>(null); // Signal for state

  getNews() {
    // If cache exists, show it immediately
    if (this.newsCache()) {
      console.log('Showing cached data');
    }

    // Always fetch fresh data in background
    this.http.get<News[]>('/api/news').subscribe(data => {
      this.newsCache.set(data); // UI updates automatically
      console.log('Updated with fresh data');
    });

    return this.newsCache.asReadonly();
  }
}
```

---

### **3. Accumulating Infinite Scroll Data (`scan`)**
**Scenario:** You are implementing infinite scroll (e.g., Facebook feed). Each API call returns page 1, page 2, etc. You want a single Observable that accumulates these arrays into one big list.

**Level 1: Basic (Manual Array Push)**
*   *Concept:* Subscribe to the API, push items to a local `allItems` array.

**Level 2: Advanced (RxJS `scan` Operator)**
*   *Concept:* `scan` works like a `reduce` function in JavaScript. It takes the previous state and the new value to produce a new state.

**Code:**
```typescript
import { Component } from '@angular/core';
import { Subject, scan, switchMap, startWith } from 'rxjs';

@Component({ ... })
export class FeedComponent {
  private loadMore$ = new Subject<number>(); // Emits page numbers (1, 2, 3)
  
  // The final Observable containing ALL items
  feedItems$ = this.loadMore$.pipe(
    switchMap(page => this.http.get(`/api/feed?page=${page}`)),
    scan((acc, currentPageData) => {
      // Accumulate: Previous Items + New Items
      return [...acc, ...currentPageData];
    }, [] as any[]) // Start with empty array
  );

  constructor(private http: HttpClient) {
    // Kick off first load
    this.loadMore$.next(1);
  }

  onLoadMore() {
    // Trigger next page
    this.loadMore$.next(this.currentPage++);
  }
}
```

---

### **4. Clean Query String Handling (`HttpParams`)**
**Scenario:** You have a complex filter object: `{ category: 'books', sort: 'price', page: 1 }`. You need to append this to the URL as `?category=books&sort=price&page=1`.

**Level 1: Basic (String Concatenation)**
*   *Concept:* `const url = '/api/products?' + 'category=' + filters.category...`
*   *Problem:* Encoding issues (spaces, special characters), hard to read, handling undefined values.

**Level 2: Advanced (`HttpParams`)**
*   *Concept:* Angular's `HttpParams` class handles encoding and building automatically.

**Code:**
```typescript
getProducts(filters: any): Observable<any> {
  let params = new HttpParams();
  
  // Iterate and set params
  Object.keys(filters).forEach(key => {
    // Only add if value is not null/undefined
    if (filters[key] !== null && filters[key] !== undefined) {
      params = params.set(key, filters[key]);
    }
  });

  return this.http.get('/api/products', { params });
}
```
*Result:* If you pass `{ q: 'angular 17' }`, `HttpParams` automatically converts the space to `%20` or `+` depending on configuration, ensuring valid URLs.

---

### **5. Global Error Recovery (Toast Notification + Retry)**
**Scenario:** An API call fails (500 error). You want to show a Toast "Server Error, retrying..." and automatically retry 2 times. If it still fails, show "Server Down".

**Level 1: Basic (Try/Catch in Subscribe)**
*   *Concept:* Handle error in the `error` callback of subscribe.

**Level 2: Advanced (Interceptor + Toast Service)**
*   *Concept:* Centralize the retry logic and UI notification in an Interceptor.

**Code:**
```typescript
// error-handler.interceptor.ts
intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
  return next.handle(req).pipe(
    retry(2), // Retry twice on failure
    catchError(error => {
      // Inject Toast Service
      this.toastService.show('Server is currently unavailable.', 'error');
      
      // Pass error to component so UI can react (e.g., show error state)
      return throwError(() => error);
    })
  );
}
```

---

### **6. Managing Loading State per Request**
**Scenario:** You have a page with 3 different widgets calling 3 different APIs. You want a spinner for *each* widget, not one global spinner.

**Level 1: Basic (Manual Boolean Flags)**
*   *Concept:* `isLoadingWidget1`, `isLoadingWidget2` variables in component.

**Level 2: Advanced (RxJS Operator Wrapper)**
*   *Concept:* Create a reusable function that wraps an Observable with a loading indicator.

**Code:**
```typescript
import { Observable, of, concat } from 'rxjs';

// Helper function
function withLoadingIndicator<T>(source$: Observable<T>): Observable<{ loading: boolean, data?: T }> {
  // Emit loading true immediately
  const loadingStart = of({ loading: true });
  
  // Emit loading false with data when source completes
  const loadingEnd = source$.pipe(
    map(data => ({ loading: false, data }))
  );

  // Concat: (Start -> Data)
  return concat(loadingStart, loadingEnd);
}

// Usage in Component
this.userData$ = this.userService.getUser().pipe(
  // This transforms the stream to emit { loading: true } first, then { loading: false, data: ... }
  withLoadingIndicator
);

// Template
<ng-container *ngIf="userData$ | async as state">
  <spinner *ngIf="state.loading"></spinner>
  <div *ngIf="!state.loading && state.data">
    {{ state.data.name }}
  </div>
</ng-container>
```
