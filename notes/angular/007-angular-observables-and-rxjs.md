<!-- part: Forms & RxJS Observables -->
# Angular Observables & RxJS — Subjects, Operators & Error Handling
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

<!-- examples:start -->
## More examples & practice

The note explains Observables, Subjects, operators and errors with analogies. These examples make four of them concrete: lazy versus eager execution, a notification system built on a Subject, an operator pipeline with its printed output, and error handling with retry.

### Example 1 — Promise is eager, Observable is lazy (Q1, Q3)
The table in Q3 says "eager" and "lazy". This code prints the order in which things happen.
```ts
import { Observable, firstValueFrom } from 'rxjs';

const promise = new Promise<number>(resolve => {
  console.log('Promise body runs');
  resolve(1);
});

const observable$ = new Observable<number>(subscriber => {
  console.log('Observable body runs');
  subscriber.next(1);
  subscriber.complete();
});

console.log('--- both created ---');
observable$.subscribe(v => console.log('subscriber 1 got', v));
observable$.subscribe(v => console.log('subscriber 2 got', v));
```
```text
Promise body runs
--- both created ---
Observable body runs
subscriber 1 got 1
Observable body runs
subscriber 2 got 1
```
The Promise body ran at creation. The Observable body ran only when subscribed, and once per subscriber (this is what "unicast" means). When you need `await` in a method, convert it:
```ts
async loadUser() {
  const user = await firstValueFrom(this.http.get<User>('/api/user'));   // subscribes, takes the first value, completes
  console.log(user.name);
}
```
> [!TIP]
> `firstValueFrom` replaces the old `.toPromise()`, which was removed in RxJS 8.

### Example 2 — A notification system with a Subject (Q4)
The social media scenario in Q4 has three listeners for one event. Here is the code: one service, three consumers.
```ts
export interface AppNotification { id: number; text: string; }

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly subject = new Subject<AppNotification>();
  readonly notifications$ = this.subject.asObservable();   // consumers cannot call next()

  notify(n: AppNotification) { this.subject.next(n); }
}

// 1. Top bar badge
@Component({ selector: 'app-badge', standalone: true, template: `Alerts: {{ unread() }}` })
export class BadgeComponent {
  unread = signal(0);
  constructor() {
    inject(NotificationService).notifications$
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.unread.update(n => n + 1));
  }
}

// 2. Notification list page (newest first)
@Component({
  selector: 'app-notification-list',
  standalone: true,
  template: `<ul>@for (n of items(); track n.id) { <li>{{ n.text }}</li> }</ul>`
})
export class NotificationListComponent {
  items = toSignal(
    inject(NotificationService).notifications$.pipe(scan((all, n) => [n, ...all], [] as AppNotification[])),
    { initialValue: [] as AppNotification[] }
  );
}

// 3. Push service, a plain class
@Injectable({ providedIn: 'root' })
export class PushService {
  constructor() {
    inject(NotificationService).notifications$.subscribe(n => console.log('Push sent:', n.text));
  }
}

// Somewhere else in the app
inject(NotificationService).notify({ id: 1, text: 'Asha liked your photo' });
```
After the call: the badge shows `Alerts: 1`, the list shows "Asha liked your photo", and the console prints `Push sent: Asha liked your photo`.

**Why it matters:** the sender does not know who is listening. A fourth listener needs no change to the sender. Note that a plain `Subject` does not replay, so a component created later will miss earlier notifications.

### Example 3 — Operators one by one, with the printed result (Q7)
Q7 lists `map`, `filter`, `tap` and more. This pipeline shows how each value moves through them.
```ts
import { of, tap, filter, map, scan } from 'rxjs';

of(1, 2, 3, 4, 5, 6).pipe(
  tap(n => console.log('in', n)),          // side effect only
  filter(n => n % 2 === 0),                // keep even numbers
  map(n => n * 10),                        // transform
  scan((total, n) => total + n, 0)         // running total, like reduce but emits each step
).subscribe(total => console.log('running total', total));
```
```text
in 1
in 2
running total 20
in 3
in 4
running total 60
in 5
in 6
running total 120
```
Each value travels through the whole pipe before the next value starts. Values rejected by `filter` (1, 3, 5) never reach `map` or `scan`.

**Why it matters:** operators are small steps, and you can read a pipe from top to bottom like a list of instructions.

### Example 4 — Error handling: where to put catchError, and retry (Q8)
Q8 shows `catchError` at the end of one HTTP call. Two more situations matter: transient failures and long-lived streams like search.
```ts
// 1. Retry server errors with a growing delay, then fall back to a default user
loadUser(): Observable<User> {
  return this.http.get<User>('/api/user').pipe(
    retry({
      count: 2,
      delay: (error, retryCount) =>
        error instanceof HttpErrorResponse && error.status >= 500
          ? timer(retryCount * 1000)            // wait 1s, then 2s
          : throwError(() => error)             // do not retry 4xx errors
    }),
    catchError(() => of({ name: 'Guest', isOnline: false } as User))
  );
}

// 2. Search box: catchError INSIDE switchMap keeps the outer stream alive
results$ = this.searchControl.valueChanges.pipe(
  debounceTime(300),
  switchMap(term =>
    this.http.get<Item[]>('/api/items', { params: { q: term ?? '' } }).pipe(
      catchError(() => of([] as Item[]))        // one failed request gives an empty list
    )
  )
);

// WRONG: catchError after switchMap
// valueChanges.pipe(switchMap(...), catchError(() => of([])))
// The first error ends the whole stream. The search box stops working until the page is reloaded.
```
If `/api/user` fails twice with 503 and a third time, the user sees `Guest`. If the API returns 404, there is no retry and the user is `Guest` straight away. In the search example, a failing request shows an empty list, and the next keystroke still triggers a new search.

**Why it matters:** an error terminates an Observable. Handle it on the inner stream when the outer stream must keep running.

### Practice
1. What is the output?
   ```ts
   const s = new BehaviorSubject<number>(5);
   s.subscribe(v => console.log('A', v));
   s.next(6);
   s.subscribe(v => console.log('B', v));
   ```
   **Answer:** `A 5`, `A 6`, `B 6`. The second subscriber gets the latest value right away.
2. Turn the service in Example 2 into one where a late subscriber also gets the last notification.
   **Answer:** use `ReplaySubject<AppNotification>(1)` (or a `BehaviorSubject` if you have an initial value) instead of `Subject`.
3. How do you stop a subscription after the first 3 values?
   **Answer:** `source$.pipe(take(3)).subscribe(...)`. The stream completes by itself, so no `unsubscribe()` is needed.
<!-- examples:end -->
