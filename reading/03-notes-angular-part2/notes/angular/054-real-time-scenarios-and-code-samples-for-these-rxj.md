<!-- part: Scenarios & challenges -->
# real-time scenarios and code samples for these RxJS and State Management questions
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
