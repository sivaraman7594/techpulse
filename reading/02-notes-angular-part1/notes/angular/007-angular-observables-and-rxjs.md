<!-- part: Complete guides -->
# Angular Observables and RxJS
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> An Observable is a lazy stream of values over time that only runs when subscribed. RxJS operators transform streams and Subjects let you multicast values.

```mermaid
flowchart LR
    A["Observable source"] --> B["pipe(operators)"]
    B --> C["map, filter, switchMap"]
    C --> D["subscribe"]
    D --> E["next"]
    D --> F["error"]
    D --> G["complete"]
```

### Key points
- **Observable**: lazy, can emit many values, errors or completion.
- **Promise vs Observable**: a Promise is eager and single-valued, an Observable is lazy, multi-valued and cancellable.
- **async pipe**: subscribes in the template and unsubscribes automatically.
- **Subject**: both Observable and Observer, multicasts to many subscribers.
- **BehaviorSubject**: needs an initial value and replays the latest value to new subscribers.
- **Unsubscribe**: `unsubscribe()`, `takeUntil`, `takeUntilDestroyed` or the async pipe.
- **Operators**: `map`, `filter`, `switchMap`, `debounceTime`, `catchError`.
- **Errors**: use `catchError` in the pipe or an error callback in `subscribe`.

### Quick example
```typescript
import { fromEvent, debounceTime, map, distinctUntilChanged, switchMap } from 'rxjs';

search$ = fromEvent<InputEvent>(input, 'input').pipe(
  map(e => (e.target as HTMLInputElement).value),
  debounceTime(300),
  distinctUntilChanged(),
  switchMap(term => this.http.get(`/api/search?q=${term}`))
);
// Only the latest term triggers a request; older in-flight ones are cancelled
```

> [!TIP]
> Know why `switchMap` suits search (cancels stale requests) while `mergeMap` runs in parallel and `concatMap` runs in order.
<!-- visual:end -->

Here is a detailed explanation and real-time scenario examples for the **8 questions regarding Angular Observables and RxJS** shown in your image.

---

### 1. What is an Observable in Angular?

**Explanation:**
An Observable is a lazy collection of multiple values over time. It is a data stream that can emit values (data), errors, or completion signals. To get data from an Observable, you must "subscribe" to it. It is a core part of the RxJS library used heavily in Angular for HTTP calls, event handling, and routing.

**Real-Time Scenario:**
Think of a **YouTube Live Stream**.
*   The **Observable** is the video stream.
*   The **Subscriber** is you (the viewer).
*   The stream sends data (video frames) over time. If you close the browser (unsubscribe), the stream stops for you, but the server continues broadcasting for others.

---

### 2. What is the use of the async pipe?

**Explanation:**
The `async` pipe subscribes to an Observable or Promise directly in the HTML template. It automatically handles two critical things:
1.  Subscribing to the data.
2.  **Unsubscribing** when the component is destroyed (preventing memory leaks).

**Real-Time Scenario:**
You fetch a list of products to display. Instead of subscribing in the TypeScript file and storing it in a variable, you use the `async` pipe in the HTML. Angular manages the data flow and cleanup automatically.

**Sample Code:**
```typescript
// Component
products$ = this.http.get<Product[]>('/api/products'); // Returns an Observable

// Template (HTML)
<ul>
  <li *ngFor="let product of products$ | async">
    {{ product.name }}
  </li>
</ul>
```

---

### 3. What is the difference between a Promise and an Observable?

**Explanation:**
This is a very common interview question.

| Feature | Promise | Observable |
| :--- | :--- | :--- |
| **Execution** | Eager (Executes immediately upon creation) | Lazy (Executes only when subscribed) |
| **Data Flow** | Emits a **single** value. | Emits **multiple** values over time. |
| **Cancellation** | Cannot be cancelled. | Can be cancelled via `unsubscribe()`. |
| **Operators** | No operators. | Powerful operators (`map`, `filter`, `retry`). |

**Real-Time Scenario:**
*   **Promise:** A "One-time Delivery". You order a pizza, it arrives once. You can't cancel it once it leaves the shop.
*   **Observable:** A "Radio Station". It plays music continuously (multiple values). You can turn it off (cancel/unsubscribe) whenever you want.

---

### 4. What are Subjects in RxJS?

**Explanation:**
A `Subject` is a special type of Observable that allows values to be **multicasted** to many Observers.
*   A standard Observable is **unicast** (each subscriber gets its own independent execution).
*   A Subject is **multicast** (all subscribers receive the same data).

**Real-Time Scenario:**
A **Notification System** in a social media app.
1.  User A likes a photo.
2.  The app sends a notification via a `Subject`.
3.  Multiple parts of the app (The Top Bar Badge, The Notification List Page, The Mobile Push Service) are all listening. They all receive the same notification simultaneously.

---

### 5. What is the difference between Subject and BehaviorSubject?

**Explanation:**
*   **Subject:** Does not have an initial value. A new subscriber will **not** receive the last emitted value; they only get values emitted *after* they subscribe.
*   **BehaviorSubject:** Requires an **initial value**. A new subscriber immediately receives the **last emitted value** (or the initial value) upon subscription.

**Real-Time Scenario:**
*   **Subject:** A "Doorbell". If you aren't home when someone rings it, you miss it.
*   **BehaviorSubject:** A "Temperature Display". When you walk into the room, the display immediately shows the current temperature (last value). You don't have to wait for the temperature to change to see it.

**Code:**
```typescript
const subject = new Subject<number>();
subject.next(1);
subject.subscribe(x => console.log(x)); // Output: (nothing)
subject.next(2); // Output: 2

const behavior = new BehaviorSubject<number>(0); // Initial value 0
behavior.next(1);
behavior.subscribe(x => console.log(x)); // Output: 1 (Receives last value)
```

---

### 6. How do you unsubscribe from an Observable?

**Explanation:**
If you subscribe manually (without the async pipe), you create a memory leak risk. You must unsubscribe when the component is destroyed (`ngOnDestroy`). The best modern approach is using the `takeUntil` pattern or Angular's `takeUntilDestroyed`.

**Real-Time Scenario:**
You have a component that listens to a real-time stock ticker. If the user navigates away from this page to a different module, the component is destroyed. If you don't unsubscribe, the code continues running in the background, slowing down the app.

**Sample Code (takeUntil pattern):**
```typescript
private destroy$ = new Subject<void>();

ngOnInit() {
  this.stockService.getTicker()
    .pipe(takeUntil(this.destroy$))
    .subscribe(price => console.log(price));
}

ngOnDestroy() {
  this.destroy$.next();
  this.destroy$.complete();
}
```

---

### 7. What are the common RxJS operators?

**Explanation:**
Operators are pure functions that enable sophisticated manipulation of data streams.

1.  **`map`**: Transforms data (e.g., multiply a number).
2.  **`filter`**: Filters data based on a condition.
3.  **`switchMap`**: Switches to a new Observable and cancels the previous one (Ideal for search inputs).
4.  **`tap`**: Performs side effects (like logging) without modifying the data.
5.  **`catchError`**: Handles errors gracefully.

**Real-Time Scenario:**
A **Search Bar**.
1.  User types "Ang".
2.  **`debounceTime(300)`**: Waits 300ms to ensure they stopped typing.
3.  **`distinctUntilChanged`**: Doesn't search again if they type the same thing.
4.  **`switchMap`**: Sends the search request to the API. If the user types "Angu" before the first request finishes, `switchMap` cancels the "Ang" request and starts "Angu".

---

### 8. How do you handle errors in Observables?

**Explanation:**
Errors in Observables can terminate the stream. To handle them gracefully, you use the `catchError` operator inside the `pipe`. You typically return a default value or re-throw the error to a global handler.

**Real-Time Scenario:**
Fetching a "User Profile". If the internet disconnects, the HTTP request fails.
Instead of crashing the app, `catchError` catches the error and returns a "default user" object or navigates the user to an "Offline" page.

**Sample Code:**
```typescript
this.http.get<User>('/api/user').pipe(
  catchError(error => {
    console.error('API Error:', error);
    // Return a default user so the app doesn't crash
    return of({ name: 'Guest', isOnline: false }); 
  })
).subscribe(user => console.log(user.name));
```
