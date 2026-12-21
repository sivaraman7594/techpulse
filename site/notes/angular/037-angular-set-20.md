<!-- part: HTTP, API Integration, Interceptors & Security -->
# Angular Interview Set 20 — exhaustMap, Stale-While-Revalidate & Loading State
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

<!-- examples:start -->
## More examples & practice

These examples show the note's RxJS recipes as working code: a click-safe save button, a real stale-while-revalidate stream, infinite scroll with a reset, a typed query builder, a retry interceptor with backoff and a reusable loading-state operator.

### Example 1 — Double-click-proof save button with `exhaustMap` and `fromEvent`
The note pushes clicks through a `Subject`. You can skip the Subject by building the stream straight from the button, and show a saving state with a signal.
```ts
import { Component, ElementRef, afterNextRender, inject, signal, viewChild, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent, exhaustMap, finalize } from 'rxjs';

@Component({
  selector: 'app-save-bar',
  standalone: true,
  template: `
    <button #saveBtn [disabled]="saving()">{{ saving() ? 'Saving...' : 'Save' }}</button>
  `,
})
export class SaveBarComponent {
  private api = inject(ProfileService);
  private destroyRef = inject(DestroyRef);
  saving = signal(false);
  saveBtn = viewChild.required<ElementRef<HTMLButtonElement>>('saveBtn');

  constructor() {
    afterNextRender(() => {
      fromEvent(this.saveBtn().nativeElement, 'click').pipe(
        exhaustMap(() => {
          this.saving.set(true);
          return this.api.save().pipe(finalize(() => this.saving.set(false)));
        }),
        takeUntilDestroyed(this.destroyRef),
      ).subscribe({ next: () => console.log('Saved') });
    });
  }
}
```
```text
click, click, click (within 2 seconds)   -> one POST /api/profile is sent
the second and third clicks are ignored while the first request is running
```
> [!WARNING]
> If the inner observable errors and you do not catch the error inside `exhaustMap`, the whole click stream dies and the button stops working. Add `catchError(() => EMPTY)` inside the inner pipe when the stream must stay alive.

**Why it matters:** the guard against duplicates lives in the stream, not in boolean flags that can be forgotten.

### Example 2 — Real stale-while-revalidate with `startWith` and a cache signal
The note's RxJS version has an empty `if` block. A working stream emits the cached value first and then the fresh value.
```ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, startWith, EMPTY } from 'rxjs';

interface News { id: number; title: string; }

@Injectable({ providedIn: 'root' })
export class NewsService {
  private http = inject(HttpClient);
  private cache: News[] | null = null;

  getNews(): Observable<News[]> {
    const fresh$ = this.http.get<News[]>('/api/news').pipe(
      tap(list => (this.cache = list)),
    );
    // First emission is the cache (if any), then the network result
    return this.cache ? fresh$.pipe(startWith(this.cache)) : fresh$;
  }
}

// component
news$ = inject(NewsService).getNews();
```
```html
@for (n of news$ | async; track n.id) { <article>{{ n.title }}</article> }
```
```text
1st visit: network only            -> 1 emission (fresh list)
2nd visit: cache + network         -> 2 emissions (cached list at once, then fresh list)
```
**Why it matters:** the user sees content with no spinner, and the list silently updates when the server answers.

### Example 3 — Infinite scroll with `scan`, a reset, and a stop at the last page
The note's snippet only appends. A real feed also needs a filter change (reset to page 1) and to stop when the server has no more data.
```ts
import { Subject, merge, scan, concatMap, map } from 'rxjs';

type Action =
  | { type: 'reset' }
  | { type: 'append'; items: Item[] };

export class FeedComponent {
  private http = inject(HttpClient);
  private page = 1;
  hasMore = true;
  private next$ = new Subject<void>();
  private reset$ = new Subject<void>();

  items$ = merge(
    this.reset$.pipe(map((): Action => ({ type: 'reset' }))),
    this.next$.pipe(
      concatMap(() =>
        this.http.get<Item[]>('/api/items', { params: { page: this.page, size: 10 } })
      ),
      map((items): Action => {
        this.hasMore = items.length === 10;
        this.page++;
        return { type: 'append', items };
      }),
    ),
  ).pipe(
    scan((all, a) => (a.type === 'reset' ? [] : [...all, ...a.items]), [] as Item[]),
  );

  loadMore() { if (this.hasMore) this.next$.next(); }
  changeFilter() { this.page = 1; this.hasMore = true; this.reset$.next(); this.next$.next(); }
}
```
```text
page 1 -> 10 items   page 2 -> 20 items   page 3 -> 25 items (hasMore = false)
changeFilter() -> list cleared, page 1 loads again
```
**Why it matters:** `concatMap` keeps the pages in order, and `scan` holds the state without a mutable array in the component.

### Example 4 — Query strings from a filter object with `fromObject`
The note builds the params in a loop. `HttpParams` can take an object, and you can drop empty values first.
```ts
interface ProductFilter {
  q?: string;
  category?: string | null;
  page?: number;
  tags?: string[];
}

getProducts(filter: ProductFilter) {
  const clean = Object.fromEntries(
    Object.entries(filter).filter(([, v]) => v !== null && v !== undefined && v !== '')
  ) as Record<string, string | number | boolean | readonly (string | number | boolean)[]>;

  return this.http.get<Product[]>('/api/products', {
    params: new HttpParams({ fromObject: clean }),
  });
}

// getProducts({ q: 'angular 17', category: null, page: 2, tags: ['new', 'sale'] })
```
```text
GET /api/products?q=angular%2017&page=2&tags=new&tags=sale
```
**Why it matters:** arrays become repeated keys automatically, and spaces and `&` characters are encoded for you.

### Example 5 — Retry only what is safe, with exponential backoff, in a functional interceptor
The note retries everything twice. Retrying a POST can create duplicate records, so retry only GET requests and only for server or network errors.
```ts
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, retry, throwError, timer } from 'rxjs';

export const retryInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);
  if (req.method !== 'GET') return next(req);

  return next(req).pipe(
    retry({
      count: 2,
      delay: (error: HttpErrorResponse, attempt) => {
        const transient = error.status === 0 || error.status >= 500;
        // attempt 1 -> 500 ms, attempt 2 -> 1000 ms
        return transient ? timer(2 ** (attempt - 1) * 500) : throwError(() => error);
      },
    }),
    catchError((error: HttpErrorResponse) => {
      if (error.status === 0 || error.status >= 500) {
        toast.show('Server is unavailable. Please try again later.', 'error');
      }
      return throwError(() => error);
    }),
  );
};
```
```text
GET /api/news -> 503, wait 500 ms, 503, wait 1000 ms, 503 -> toast shown, error passed on
GET /api/news -> 404 -> no retry, error passed on
POST /api/orders -> 503 -> no retry
```
**Why it matters:** `retry` with a `delay` function gives backoff in a few lines, and 4xx errors, which will never succeed on retry, fail fast.

### Example 6 — Reusable loading-state operator with `startWith` and `catchError`
The note's helper has no error state and uses `concat` on the same source. A single operator can produce `loading`, `data` and `error`.
```ts
import { Observable, map, startWith, catchError, of } from 'rxjs';

export interface LoadState<T> { loading: boolean; data?: T; error?: string; }

export function withLoading<T>() {
  return (source$: Observable<T>): Observable<LoadState<T>> =>
    source$.pipe(
      map((data): LoadState<T> => ({ loading: false, data })),
      catchError(() => of<LoadState<T>>({ loading: false, error: 'Failed to load' })),
      startWith<LoadState<T>>({ loading: true }),
    );
}

// Each widget has its own state
user$ = this.users.getUser().pipe(withLoading());
orders$ = this.orders.getRecent().pipe(withLoading());
```
```html
@if (user$ | async; as s) {
  @if (s.loading) { <app-spinner /> }
  @else if (s.error) { <p class="error">{{ s.error }}</p> }
  @else { <h3>{{ s.data?.name }}</h3> }
}
```
**Why it matters:** each widget shows its own spinner and error, and one slow call does not block the others.

### Practice
1. Which operator would you use for a search box (cancel the old request) and which for a save button (ignore new clicks)?
   **Answer:** `switchMap` for search, `exhaustMap` for save. Use `concatMap` when every action must run in order, for example queued saves.
2. Show how `scan` can compute a running total of the numbers `1, 2, 3`.
   **Answer:** `of(1, 2, 3).pipe(scan((sum, n) => sum + n, 0))` emits `1, 3, 6`.
3. `HttpParams` is immutable. What is wrong with `params.set('page', '2'); this.http.get(url, { params });`?
   **Answer:** `set` returns a new object, so the original `params` is unchanged. Write `params = params.set('page', '2');`.
<!-- examples:end -->
