<!-- part: Performance, Memory & Change Detection -->
# Angular Memory Leaks — Unsubscription, async Pipe & takeUntil
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A memory leak happens when something outlives its destroyed component (subscriptions, listeners, timers) and keeps it from being garbage collected. Always tie cleanup to the component's lifetime.

```mermaid
flowchart TD
    A["Component created"] --> B["Subscribe, add listener, start timer"]
    B --> C["User navigates away"]
    C --> D["Component destroyed"]
    D --> E{"Cleaned up?"}
    E -->|"No"| F["Reference kept, memory leak"]
    E -->|"Yes"| G["Garbage collected"]
```

### Key points
- **Unsubscribed Observables**: the most common cause, especially long-lived streams like `interval`.
- **Manual listeners and timers**: remove `addEventListener` and clear `setInterval`.
- **async pipe**: subscribes and unsubscribes automatically.
- **takeUntil**: complete the stream when a destroy Subject emits.
- **takeUntilDestroyed**: modern helper that does the same without boilerplate.
- **ngOnDestroy**: the place to unsubscribe manually.
- **HttpClient calls**: complete on their own, so they usually need no cleanup.

### Quick example
```typescript
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';

@Component({ selector: 'app-timer', standalone: true, template: `{{ tick }}` })
export class TimerComponent {
  tick = 0;
  constructor() {
    interval(1000).pipe(takeUntilDestroyed()).subscribe(n => this.tick = n);
  }
}
// The interval stops when the component is destroyed
```

> [!TIP]
> Interviewers expect a list: async pipe, takeUntil or takeUntilDestroyed, ngOnDestroy unsubscribe, clearing timers and listeners.
<!-- visual:end -->

Here is a detailed explanation and real-time scenario examples for the **7 questions regarding Angular Memory Leaks**.

---

### 1. What is a memory leak in Angular?

**Explanation:**
A memory leak occurs when an application allocates memory (RAM) for objects or data but fails to release that memory after the objects are no longer needed. In Angular, this typically happens when a component is destroyed (e.g., user navigates away), but references to that component are still held by active background processes (like open subscriptions or event listeners). This prevents the browser's Garbage Collector from cleaning up the memory.

**Real-Time Scenario:**
Imagine a **Hotel**.
*   **Memory:** Hotel rooms.
*   **Component:** A guest.
*   **Check-out:** The guest leaves (component destroyed).
*   **Memory Leak:** The guest leaves, but the hotel staff forgets to mark the room as empty. The room remains "occupied" forever. Eventually, the hotel runs out of rooms (browser crashes or slows down).

---

### 2. How do memory leaks happen in Angular applications?

**Explanation:**
They happen when you create resources in a component that have a longer lifespan than the component itself. Common causes include:
1.  Not unsubscribing from Observables (HTTP calls, Store, `interval`).
2.  Not removing event listeners added manually (e.g., `document.addEventListener`).
3.  Not clearing timers (`setInterval`, `setTimeout`).

**Real-Time Scenario:**
A dashboard component displays live stock prices using `setInterval` to update every second.
1.  User opens Dashboard -> Interval starts running.
2.  User navigates to "Profile" -> Dashboard component is destroyed.
3.  **The Leak:** The interval keeps running in the background because it wasn't cleared. It tries to update a component that no longer exists, holding onto memory.

---

### 3. How can unsubscribed Observables cause memory leaks?

**Explanation:**
When you subscribe to an Observable, a connection is created between the Observable (Producer) and the Component (Consumer). If the Observable is "hot" (active source like a WebSocket or User Input events) and the component is destroyed without calling `unsubscribe()`, the Observable continues to emit values and hold a reference to the component's context (`this`). The Garbage Collector cannot delete the component because the Observable still "sees" it.

**Real-Time Scenario:**
A chat application listens for new messages:
```typescript
// Component
ngOnInit() {
  this.chatService.messages.subscribe(msg => {
    this.messages.push(msg);
  });
}
// User navigates away, but the chatService is still trying to push messages to 'this.messages'.
```

---

### 4. How can you prevent memory leaks?

**Explanation:**
There are three main strategies:
1.  **Unsubscribe manually:** Store the subscription and call `unsubscribe()` in `ngOnDestroy`.
2.  **Use Operators:** Use RxJS operators like `take(1)`, `takeUntil`, or `first()`.
3.  **Use Async Pipe:** Let Angular handle the subscription lifecycle.

**Real-Time Scenario:**
You are watering a garden with a hose.
*   **Leak:** You walk away (navigate) but leave the hose running (subscription).
*   **Prevention:** You install a timer on the hose (`takeUntil`) or turn the valve off when you leave (`ngOnDestroy`).

---

### 5. What is the role of the async pipe in preventing memory leaks?

**Explanation:**
The `AsyncPipe` is the safest and easiest way to prevent leaks. It automatically subscribes to an Observable when a component is initialized and **automatically unsubscribes** when the component is destroyed. You don't need to write any manual cleanup code.

**Real-Time Scenario:**
Displaying a user profile.
Instead of subscribing in the TS file, you simply expose the Observable.

**Sample Code:**
```typescript
// Component
userProfile$ = this.userService.getUser(); // Just an Observable

// Template
<div *ngIf="userProfile$ | async as user">
  {{ user.name }}
</div>
<!-- Angular handles the cleanup automatically here -->
```

---

### 6. What is the takeUntil pattern?

**Explanation:**
The `takeUntil` operator is a robust RxJS pattern. It keeps the subscription alive until a specific "Notifier" Observable emits a value. This allows you to handle multiple subscriptions with a single cleanup line.

**Real-Time Scenario:**
A train (Subscription) runs on a track. It continues running until the station master blows a whistle (Notifier).

**Sample Code:**
```typescript
private destroy$ = new Subject<void>(); // The Whistle

ngOnInit() {
  // Subscription 1
  this.dataService.getData()
    .pipe(takeUntil(this.destroy$))
    .subscribe(data => console.log(data));

  // Subscription 2
  this.eventService.listen()
    .pipe(takeUntil(this.destroy$))
    .subscribe(event => console.log(event));
}

ngOnDestroy() {
  this.destroy$.next(); // Blow the whistle
  this.destroy$.complete(); // Finish
  // Both subscriptions stop immediately
}
```

---

### 7. How do you clean up subscriptions in ngOnDestroy?

**Explanation:**
The `ngOnDestroy` lifecycle hook is called right before Angular destroys the component. This is your "cleanup window."

**Method A: Manual Unsubscription**
Store your subscriptions in a variable and call `.unsubscribe()`.

**Sample Code:**
```typescript
private dataSubscription: Subscription;

ngOnInit() {
  this.dataSubscription = this.http.get('/api/data').subscribe();
}

ngOnDestroy() {
  if (this.dataSubscription) {
    this.dataSubscription.unsubscribe();
  }
}
```

**Method B: Handling Non-Observable Leaks (Timers/Events)**
You must also clear standard JavaScript timers here.

```typescript
private timerId: any;

ngOnInit() {
  this.timerId = setInterval(() => console.log('Running...'), 1000);
  window.addEventListener('resize', this.onResize);
}

ngOnDestroy() {
  // Clean up Timer
  clearInterval(this.timerId);
  
  // Clean up Event Listener
  window.removeEventListener('resize', this.onResize);
}
```

<!-- examples:start -->
## More examples & practice

The note names the causes of leaks and the fixes. These examples show a leak you can see in the console, the listener and timer leaks that are easy to get wrong, the async pipe trap, and the modern `DestroyRef` approach.

### Example 1 — Reproducing the chat leak and fixing it (Q3)
Q3 shows the leaky `subscribe`. Here is the whole picture: a service that emits every second, a leaky component, and the fixed component.
```ts
@Injectable({ providedIn: 'root' })
export class ChatService {
  private subject = new Subject<string>();
  messages$ = this.subject.asObservable();

  constructor() {
    interval(1000).subscribe(n => this.subject.next(`msg ${n}`));   // lives as long as the app
  }
}

// LEAKY
@Component({ selector: 'app-chat-leaky', standalone: true, template: `<p>{{ messages.length }} messages</p>` })
export class ChatLeakyComponent implements OnInit {
  private chat = inject(ChatService);
  messages: string[] = [];

  ngOnInit() {
    this.chat.messages$.subscribe(msg => {          // never unsubscribed
      this.messages.push(msg);
      console.log('Leaky component got', msg);
    });
  }
}

// FIXED
@Component({ selector: 'app-chat', standalone: true, template: `<p>{{ messages().length }} messages</p>` })
export class ChatComponent {
  messages = signal<string[]>([]);

  constructor() {
    inject(ChatService).messages$
      .pipe(takeUntilDestroyed())                   // stops when the component is destroyed
      .subscribe(msg => this.messages.update(list => [...list, msg]));
  }
}
```
Open the leaky page, leave it, open it again, leave again. The console now prints two lines every second, one per destroyed component that is still alive:
```text
Leaky component got msg 12
Leaky component got msg 12
```
With `ChatComponent` the logs stop as soon as you leave the page. In Chrome DevTools you can confirm this in the Memory tab by taking a heap snapshot and searching for `ChatLeakyComponent`. The number of instances grows with each visit.

**Why it matters:** every visit adds one more hidden component that keeps its array growing.

### Example 2 — Event listeners and timers: the bugs inside the "clean-up" code (Q7, Method B)
The note removes a listener with `window.removeEventListener('resize', this.onResize)`. That only works if `onResize` is the very same function object that was added, and if `this` is correct. Here are the wrong and right ways.
```ts
export class ResizeComponent implements OnInit, OnDestroy {
  width = window.innerWidth;
  private timerId?: ReturnType<typeof setInterval>;

  // Arrow function property: one stable reference, and `this` is the component
  private onResize = () => { this.width = window.innerWidth; };

  ngOnInit() {
    window.addEventListener('resize', this.onResize);
    this.timerId = setInterval(() => console.log('polling...'), 1000);
  }

  ngOnDestroy() {
    window.removeEventListener('resize', this.onResize);   // same reference, so it is removed
    clearInterval(this.timerId);
  }
}

// WRONG: a new arrow function is a different object, nothing is removed
window.addEventListener('resize', () => this.update());
window.removeEventListener('resize', () => this.update());
```
Two Angular ways that need no manual cleanup code at all:
```ts
// 1. HostListener: Angular removes it when the component is destroyed
@HostListener('window:resize')
onWindowResize() { this.width = window.innerWidth; }

// 2. Renderer2.listen returns a function that removes the listener
private renderer = inject(Renderer2);
private stopListening = this.renderer.listen('window', 'resize', () => this.width = window.innerWidth);
ngOnDestroy() { this.stopListening(); }
```
**Why it matters:** a clean-up line that does not match the original reference looks correct in a code review but removes nothing.

### Example 3 — The async pipe trap: calling a method in the template
The async pipe cleans up for you, but only if it receives the same Observable every time.
```ts
// BAD: a new Observable (and a new HTTP request) on every change detection run
getUser() { return this.http.get<User>('/api/user'); }
```
```html
<div>{{ (getUser() | async)?.name }}</div>
```
```ts
// GOOD: create the Observable once, as a field
user$ = this.http.get<User>('/api/user');
```
```html
@if (user$ | async; as user) {
  <h3>{{ user.name }}</h3>
  <p>{{ user.email }}</p>
} @else {
  <p>Loading...</p>
}
```
In the browser's Network tab, the bad version sends `GET /api/user` again and again as the component re-renders. The good version sends it once.

> [!TIP]
> Use one `async` pipe with `as user` instead of several `(user$ | async)?.x` in the same template. Each `async` pipe creates its own subscription, which means its own HTTP request unless you add `shareReplay(1)`.

### Example 4 — DestroyRef: cleanup outside the constructor, and the no-subscribe option (Q6, Q7)
`takeUntilDestroyed()` with no argument works only in an injection context such as a constructor. In `ngOnInit` or in other methods, pass a `DestroyRef`. The same object can also register any cleanup code.
```ts
@Component({
  selector: 'app-stock',
  standalone: true,
  template: `<p>Price: {{ price() }}</p>`
})
export class StockComponent implements OnInit {
  private destroyRef = inject(DestroyRef);
  private stocks = inject(StockService);
  price = signal(0);

  ngOnInit() {
    this.stocks.getTicker()
      .pipe(takeUntilDestroyed(this.destroyRef))        // works outside the constructor
      .subscribe(p => this.price.set(p));

    const id = setInterval(() => console.log('heartbeat'), 5000);
    this.destroyRef.onDestroy(() => clearInterval(id)); // any cleanup, no ngOnDestroy needed
  }
}
```
If you only need the latest value in the template, there is nothing to clean up at all:
```ts
price = toSignal(inject(StockService).getTicker(), { initialValue: 0 });   // unsubscribes automatically
```
**Why it matters:** the fewer manual `unsubscribe()` calls you write, the fewer you can forget.

### Practice
1. Why can `first()` be a bad way to stop a subscription, and what is safer?
   **Answer:** `first()` throws an `EmptyError` if the source completes without emitting. `take(1)` simply completes. Both only help for a stream that emits soon; they do not protect a stream that never emits.
2. Does an `HttpClient` call need `takeUntil` when the component is destroyed?
   **Answer:** it completes by itself, so there is no leak. But unsubscribing cancels the request if it is still in flight, which saves work for a slow request. Use `takeUntilDestroyed()` there if that matters.
3. You have three subscriptions in a component. Which pattern removes all three with one line?
   **Answer:** add `.pipe(takeUntilDestroyed(this.destroyRef))` to each, or collect them with `const subs = new Subscription(); subs.add(a$.subscribe()); subs.add(b$.subscribe());` and call `subs.unsubscribe()` once in `ngOnDestroy`.
<!-- examples:end -->
