<!-- part: Real-Time Scenarios -->
# RxJS & State Management Scenarios with Code — switchMap, Sharing & Errors
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> RxJS in real apps: cancel stale searches with switchMap, combine multiple API calls, choose between switchMap and mergeMap, share data between components and recover from errors.

```mermaid
flowchart TD
    Q["Need to combine or flatten streams?"] --> T{"Goal"}
    T -->|"Latest only"| SW["switchMap"]
    T -->|"All in parallel"| ME["mergeMap"]
    T -->|"Wait for all once"| FJ["forkJoin"]
    T -->|"React to any change"| CL["combineLatest"]
```

### Key points
- **switchMap** cancels the previous request when a new term arrives.
- **forkJoin** returns the last values after all complete; **combineLatest** keeps emitting.
- **mergeMap** keeps all requests alive; results may arrive out of order.
- **Shared data** uses a service with `BehaviorSubject` or `shareReplay`, or a signal.
- **catchError** returns a fallback observable so the stream survives.
- **retry** repeats on failure; combine with a delay or backoff.

### Quick example
```typescript
users$ = this.http.get<User[]>('/api/users').pipe(
  retry({ count: 2, delay: 500 }),
  catchError(() => of([] as User[])),  // fallback keeps the stream alive
  shareReplay(1)                        // many subscribers, one request
);
// failing API after retries -> emits [] instead of erroring
```

> [!TIP]
> Place `catchError` inside the inner observable of `switchMap` so one failure does not kill the outer stream.
<!-- visual:end -->

Here is a detailed explanation with real-time scenarios and code samples for these **RxJS and State Management** questions.

---

### 1. You need to cancel previous API calls when a new search term is entered. Which RxJS operator would you use?

**Explanation:**
You would use the **`switchMap`** operator.
`switchMap` is designed to "switch" to a new observable whenever the source emits. It automatically unsubscribes (cancels) the previous inner observable before subscribing to the new one.

**Real-Time Scenario:**
A **Typeahead Search** (Google Search bar).
1.  User types "Angular". An API call fires.
2.  Before "Angular" returns, the user types "Angular Material". A second API call fires.
3.  **Using `switchMap`:** The first call for "Angular" is automatically cancelled. The app only processes the results for "Angular Material". This prevents the UI from flickering with old results or showing outdated data.

**Sample Code:**
```typescript
this.searchInput.valueChanges.pipe(
  debounceTime(300), // Wait for user to stop typing
  distinctUntilChanged(), // Only emit if value changed
  switchMap(searchTerm => this.http.get(`/api/search?q=${searchTerm}`))
).subscribe(results => {
  this.results = results;
});
```

---

### 2. How would you combine results from multiple API calls before displaying them?

**Explanation:**
You would use the **`forkJoin`** operator.
`forkJoin` takes an array (or object) of Observables, waits for **all** of them to complete, and emits a single array (or object) containing the last emitted value from each. It is the RxJS equivalent of `Promise.all`.

**Real-Time Scenario:**
A **User Dashboard** that requires data from three different backend endpoints simultaneously:
1.  User Profile (`/api/user`)
2.  User Permissions (`/api/permissions`)
3.  Notification Count (`/api/notifications`)

You cannot render the dashboard until you have all three sets of data.

**Sample Code:**
```typescript
ngOnInit() {
  forkJoin({
    profile: this.userService.getProfile(),
    permissions: this.userService.getPermissions(),
    notifications: this.notifyService.getCount()
  }).subscribe(({ profile, permissions, notifications }) => {
    // All calls are finished, now update the UI
    this.profile = profile;
    this.permissions = permissions;
    this.notifications = notifications;
  });
}
```

---

### 3. What is the difference between switchMap and mergeMap in real scenarios?

**Explanation:**
*   **`switchMap`:** Cancels the previous request. It ensures order and prevents race conditions for the *latest* data.
*   **`mergeMap`:** Runs all requests concurrently. It does **not** cancel previous requests. It is used when you want to process every action, regardless of order.

**Real-Time Scenario:**

**Scenario A: Search (Use `switchMap`)**
User types fast. You only care about the *latest* search term. Cancel the old ones.
*   Input: "A", "AB", "ABC".
*   Action: Cancel "A" and "AB". Only show results for "ABC".

**Scenario B: File Upload / Saving Forms (Use `mergeMap`)**
User rapidly clicks "Save" on 3 different items in a list.
*   Click 1: Save Item A.
*   Click 2: Save Item B.
*   Click 3: Save Item C.
*   **Action:** You want all 3 saves to happen. You don't want to cancel "Save Item A" just because the user clicked "Save Item C". `mergeMap` runs them in parallel.

**Code Comparison:**
```typescript
// switchMap: Only the last click matters
this.saveClick$.pipe(
  switchMap(() => this.http.post('/save', data)) 
);

// mergeMap: Every click matters, run them all
this.saveClick$.pipe(
  mergeMap(() => this.http.post('/save', data))
);
```

---

### 4. You need to share API data between multiple components. How would you implement it?

**Explanation:**
You should use a Service with a **`BehaviorSubject`** or the **`shareReplay`** operator.
*   **`BehaviorSubject`:** Acts as a state store. It holds the current value and emits it to any new subscriber immediately.
*   **`shareReplay(1)`:** Replays the last emitted value to new subscribers without re-executing the HTTP call.

**Real-Time Scenario:**
A **Shopping Cart**.
1.  The "Header Component" needs to show the cart count.
2.  The "Checkout Page" needs the list of items.
3.  The "Product Page" needs to add items.
Instead of making an API call in every component, you fetch the data once in a service and share it.

**Sample Code (using shareReplay):**
```typescript
// product.service.ts
private products$ = this.http.get<Product[]>('/api/products').pipe(
  shareReplay(1) // Cache the result and share it
);

getProducts() {
  return this.products$;
}
```
*Now, if Component A and Component B call `getProducts()` simultaneously, the HTTP request is made only once, and the result is shared.*

---

### 5. How would you handle error recovery in RxJS streams?

**Explanation:**
In RxJS, if an error occurs in a stream, the stream **dies** (completes) and stops emitting future values. To handle errors gracefully, you use:
*   **`catchError`:** Catches the error and returns a replacement Observable (like default data or an empty stream) so the main stream continues.
*   **`retry` / `retryWhen`:** Automatically resubscribes to the source observable.

**Real-Time Scenario:**
A **Live News Feed**.
1.  The app polls the server every 5 seconds.
2.  The server temporarily crashes (500 Error).
3.  **Without Recovery:** The stream dies. The news feed stops updating forever, even after the server recovers.
4.  **With `retry`:** The app catches the error, waits 2 seconds, and tries again. The stream stays alive.

**Sample Code:**
```typescript
this.http.get<News[]>('/api/news').pipe(
  // If error happens, return an empty array so the UI doesn't crash
  catchError((error) => {
    console.error('API failed, showing empty list', error);
    return of([]); // Return fallback data
  }),
  // OR: Retry up to 3 times before failing
  retry(3) 
).subscribe(data => this.news = data);
```

<!-- examples:start -->
## More examples & practice

The note names the right operators. These examples show them working together and with their traps: a full typeahead, `forkJoin` with per-call fallbacks, a runnable comparison of the four flattening operators, a small `BehaviorSubject` store, and polling that survives errors.

### Example 1 — A complete typeahead with cancellation, loading state and error handling
The note's snippet has no loading state, no minimum length, and one failed request would kill the stream. This version fixes all three. `HttpParams` also encodes the search text safely.
```ts
import { HttpClient, HttpParams } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { catchError, debounceTime, distinctUntilChanged, filter, finalize, map, of, switchMap, tap } from 'rxjs';

interface Hit { id: number; title: string }

@Component({
  selector: 'app-search',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <input [formControl]="term" placeholder="Search..." />
    @if (loading()) { <small>Searching...</small> }
    <ul>
      @for (hit of results(); track hit.id) { <li>{{ hit.title }}</li> }
    </ul>
  `,
})
export class SearchComponent {
  private readonly http = inject(HttpClient);
  readonly term = new FormControl('', { nonNullable: true });
  readonly loading = signal(false);

  readonly results = toSignal(
    this.term.valueChanges.pipe(
      debounceTime(300),
      map(t => t.trim()),
      distinctUntilChanged(),
      filter(t => t.length >= 2),
      tap(() => this.loading.set(true)),
      switchMap(t =>
        this.http.get<Hit[]>('/api/search', { params: new HttpParams().set('q', t) }).pipe(
          catchError(() => of([] as Hit[])),             // inside switchMap: the outer stream survives
          finalize(() => this.loading.set(false))
        )
      )
    ),
    { initialValue: [] as Hit[] }
  );
}
```
```text
User types "a"                 -> nothing (shorter than 2 characters)
User types "an", pauses         -> GET /api/search?q=an
User types "ang" before reply   -> "an" request cancelled, GET /api/search?q=ang
Server error for "angu"         -> results become [], next keystroke still searches
```
**Why it matters:** `finalize` also runs when `switchMap` cancels the old request, so the "Searching..." text is hidden correctly in every case.

### Example 2 — `forkJoin` for a dashboard, and the trap that makes it never emit
Three calls load in parallel. One failing call should not blank the whole dashboard, so each call gets its own fallback. The second part shows the classic mistake.
```ts
import { catchError, forkJoin, of, BehaviorSubject, take } from 'rxjs';

ngOnInit() {
  forkJoin({
    profile: this.userService.getProfile(),
    permissions: this.userService.getPermissions().pipe(catchError(() => of([] as string[]))),
    notifications: this.notifyService.getCount().pipe(catchError(() => of(0))),
  }).subscribe(({ profile, permissions, notifications }) => {
    this.profile = profile;                  // if profile fails, the whole forkJoin errors: that is intended
    this.permissions = permissions;
    this.notifications = notifications;
  });
}

// TRAP: forkJoin waits for COMPLETE, and a BehaviorSubject never completes
const user$ = new BehaviorSubject({ name: 'Asha' });
forkJoin([user$, of(1)]).subscribe(console.log);                   // never prints

// FIX: take the current value and complete
forkJoin([user$.pipe(take(1)), of(1)]).subscribe(console.log);     // [{ name: 'Asha' }, 1]
```
```text
Permissions endpoint returns 500:
  dashboard still renders, permissions = [], notifications = 4
```
> [!TIP]
> If you want "update whenever any source changes", use `combineLatest`. If you want "wait for all, once", use `forkJoin`.

### Example 3 — `switchMap`, `mergeMap`, `concatMap` and `exhaustMap` side by side
Two saves start at the same moment: A takes 300 ms and B takes 100 ms. Each operator treats them differently. This script runs in Node or in any browser console with RxJS 7.
```ts
import { concatMap, exhaustMap, from, map, mergeMap, switchMap, timer } from 'rxjs';

const items = [{ id: 'A', ms: 300 }, { id: 'B', ms: 100 }];
const save = (i: { id: string; ms: number }) => timer(i.ms).pipe(map(() => `saved ${i.id}`));

from(items).pipe(mergeMap(save)).subscribe(v => console.log('mergeMap  ', v));
from(items).pipe(concatMap(save)).subscribe(v => console.log('concatMap ', v));
from(items).pipe(exhaustMap(save)).subscribe(v => console.log('exhaustMap', v));
from(items).pipe(switchMap(save)).subscribe(v => console.log('switchMap ', v));
```
```text
mergeMap    saved B   (100 ms)   both run at once, results arrive in finish order
mergeMap    saved A   (300 ms)

concatMap   saved A   (300 ms)   one after the other, order kept
concatMap   saved B   (400 ms)

exhaustMap  saved A   (300 ms)   B was ignored because A was still running

switchMap   saved B   (100 ms)   A was cancelled when B arrived
```
| Need | Operator |
|---|---|
| Latest only (search box) | `switchMap` |
| Everything, order does not matter | `mergeMap` |
| Everything, in order (saving a document) | `concatMap` |
| Ignore clicks while busy (submit button) | `exhaustMap` |

**Why it matters:** The note's "save" example with `mergeMap` is fine for independent items. For a single record that must be saved in order, `concatMap` is safer, and for a double-clicked submit button `exhaustMap` prevents duplicates.

### Example 4 — Share cart data with a `BehaviorSubject` store
The header needs the count, the checkout page needs the lines, and the product page adds items. One service owns the state and exposes read-only streams.
```ts
import { Injectable } from '@angular/core';
import { BehaviorSubject, distinctUntilChanged, map } from 'rxjs';

export interface CartLine { productId: number; name: string; qty: number; price: number }

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly lines = new BehaviorSubject<CartLine[]>([]);

  readonly lines$ = this.lines.asObservable();                        // read-only for consumers
  readonly count$ = this.lines$.pipe(
    map(ls => ls.reduce((n, l) => n + l.qty, 0)),
    distinctUntilChanged()
  );
  readonly total$ = this.lines$.pipe(map(ls => ls.reduce((s, l) => s + l.qty * l.price, 0)));

  add(line: Omit<CartLine, 'qty'>) {
    const current = this.lines.value;
    const existing = current.find(l => l.productId === line.productId);
    this.lines.next(
      existing
        ? current.map(l => (l === existing ? { ...l, qty: l.qty + 1 } : l))   // new objects, never mutate
        : [...current, { ...line, qty: 1 }]
    );
  }

  remove(productId: number) {
    this.lines.next(this.lines.value.filter(l => l.productId !== productId));
  }
}
```
```html
<!-- header.component.html -->
<a routerLink="/cart">Cart ({{ cart.count$ | async }})</a>
```
```text
add(Keyboard 25.00)   -> header: Cart (1)   total 25
add(Keyboard 25.00)   -> header: Cart (2)   total 50
add(Mouse 12.50)      -> header: Cart (3)   total 62.5
remove(Keyboard)      -> header: Cart (1)   total 12.5
```
**Why it matters:** Exposing `asObservable()` means components cannot call `next()` on your state. Only the store's methods can change it.

### Example 5 — Polling that survives server errors
The note's news feed polls every 5 seconds. Where you put `catchError` or `retry` decides whether the polling continues. Put them on the inner request, not on the outer timer.
```ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, EMPTY, retry, shareReplay, switchMap, timer } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class NewsService {
  private readonly http = inject(HttpClient);

  readonly news$ = timer(0, 5000).pipe(                              // now, then every 5 seconds
    switchMap(() =>
      this.http.get<News[]>('/api/news').pipe(
        retry({ count: 2, delay: 2000 }),                            // transient failure: try again in 2 s
        catchError(() => EMPTY)                                      // still failing: skip this tick only
      )
    ),
    shareReplay({ bufferSize: 1, refCount: true })                   // one poller for all subscribers
  );
}
```
```text
t=0s    GET /api/news -> 200   feed shown
t=5s    GET /api/news -> 500
t=7s    retry 1       -> 500
t=9s    retry 2       -> 500   this tick gives up silently (EMPTY), old feed stays on screen
t=10s   GET /api/news -> 200   polling carried on, feed updates
```
> [!WARNING]
> With `catchError` after `switchMap` (on the outer stream), the first error would complete the whole poller and the feed would never update again until the page is reloaded.

### Practice
1. Which operator turns the stream of a `BehaviorSubject` into something `forkJoin` can wait for?
   **Answer:** `take(1)` (or `first()`), because `forkJoin` waits for completion.
2. What do `debounceTime(300)` and `distinctUntilChanged()` each prevent in a search box?
   **Answer:** `debounceTime` avoids a request per keystroke; `distinctUntilChanged` avoids repeating a request when the text ends up the same as before.
3. A "Submit order" button is double-clicked. Which operator guarantees only one request while it is running?
   **Answer:** `exhaustMap`: `submit$.pipe(exhaustMap(() => this.http.post('/api/orders', order)))`.
<!-- examples:end -->
