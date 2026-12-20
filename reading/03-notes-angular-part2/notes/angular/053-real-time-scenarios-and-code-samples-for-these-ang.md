<!-- part: Scenarios & challenges -->
# real-time scenarios and code samples for these Angular Memory Leak and Unsubscription questions
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Memory leaks come from subscriptions that outlive their component. Detect them with DevTools heap snapshots and fix them with the async pipe, takeUntil or takeUntilDestroyed, and by cleaning up router event subscriptions.

```mermaid
stateDiagram-v2
    [*] --> Created
    Created --> Subscribed: subscribe
    Subscribed --> Destroyed: component destroyed
    Destroyed --> Leak: no unsubscribe
    Destroyed --> Clean: takeUntilDestroyed or async pipe
    Leak --> [*]
    Clean --> [*]
```

### Key points
- **Detect** leaks by navigating repeatedly and comparing heap snapshots in Chrome DevTools.
- **Many subscriptions**: group with one `Subject` and `takeUntil`, or use `takeUntilDestroyed`.
- **async pipe** unsubscribes automatically when the view is destroyed.
- **Router events** in a component keep firing after destroy if not unsubscribed.
- **takeUntil** must be the last operator in the pipe.
- **HTTP calls** complete on their own and rarely leak; long-lived streams do.

### Quick example
```typescript
private destroyRef = inject(DestroyRef);
ngOnInit() {
  this.router.events.pipe(takeUntilDestroyed(this.destroyRef))
    .subscribe(e => console.log(e));
}
// subscription ends when the component is destroyed
```

> [!TIP]
> Put `takeUntil` last in the pipe; operators after it may still create subscriptions that leak.
<!-- visual:end -->

Here is a detailed explanation with real-time scenarios and code samples for these **Angular Memory Leak and Unsubscription** questions.

---

### 1. Your application becomes slow after navigating between components multiple times. How would you detect and fix memory leaks?

**Explanation:**
This symptom suggests that components are not being garbage collected after destruction, usually because references to them are still held by active Observables or event listeners.

**Detection Steps:**
1.  **Chrome DevTools:** Open the **Memory** tab.
2.  **Heap Snapshot:** Take a snapshot.
3.  **Action:** Navigate to a component, then navigate away. Click the "Trash Can" icon (Collect Garbage) in DevTools.
4.  **Comparison:** Take a second snapshot. Filter by "Objects allocated between Snapshot 1 and 2".
5.  **Analysis:** If you still see your Component class (e.g., `HeavyDashboardComponent`) in the list, it was not cleaned up. Retainers will show you what is holding it (e.g., a `Subject` subscription or a `setInterval`).

**Fixing:**
Look for `ngOnDestroy` lifecycle hooks. Ensure you unsubscribe from all Observables and clear intervals.

**Real-Time Scenario:**
A dashboard component has a real-time chart updating every second using `setInterval`. If you navigate away and the interval isn't cleared, the component stays in memory, and the browser keeps executing the chart update logic for a "ghost" component.

**Code Fix:**
```typescript
export class DashboardComponent implements OnInit, OnDestroy {
  private intervalId: any;

  ngOnInit() {
    this.intervalId = setInterval(() => {
      console.log('Updating chart...');
    }, 1000);
  }

  ngOnDestroy() {
    // FIX: Clear the timer
    clearInterval(this.intervalId);
  }
}
```

---

### 2. A component subscribes to multiple Observables. How would you manage unsubscription efficiently?

**Explanation:**
Managing multiple subscriptions manually (creating variables for each) is messy. The efficient way is to collect all subscriptions into a single `Subscription` object and unsubscribe once in `ngOnDestroy`.

**Real-Time Scenario:**
A User Profile component listens to: Route Params (to get ID), User Service (to get details), and WebSockets (for status updates).

**Sample Code:**
```typescript
import { Subscription } from 'rxjs';

export class UserProfileComponent implements OnInit, OnDestroy {
  private subscriptions = new Subscription(); // A collection bucket

  ngOnInit() {
    // Add each subscription to the bucket
    this.subscriptions.add(
      this.route.params.subscribe(params => console.log(params))
    );

    this.subscriptions.add(
      this.userService.getUser().subscribe(user => console.log(user))
    );
  }

  ngOnDestroy() {
    // One-liner to unsubscribe from ALL of them
    this.subscriptions.unsubscribe();
  }
}
```

---

### 3. How does the async pipe prevent memory leaks?

**Explanation:**
The `async` pipe is the "best practice" for avoiding memory leaks because it automates the subscription lifecycle.
1.  It subscribes to the Observable when the component initializes.
2.  It automatically **unsubscribes** when the component is destroyed.

**Real-Time Scenario:**
A search component displaying a list of results.
*   **Manual Way:** You subscribe in TS, must remember to unsubscribe. High risk of leaks.
*   **Async Pipe Way:** You simply expose the Observable in TS. Angular handles the cleanup. If the user navigates away, the pipe automatically detaches the listener.

**Sample Code:**
```typescript
// Component (TS)
users$: Observable<User[]> = this.http.get<User[]>('/api/users');
// No need for subscribe() or ngOnDestroy!

// Template (HTML)
<ul>
  <!-- Async pipe handles subscription AND unsubscription -->
  <li *ngFor="let user of users$ | async">{{ user.name }}</li>
</ul>
```

---

### 4. What happens if you forget to unsubscribe from router events?

**Explanation:**
`router.events` is an infinite Observable stream (it never completes). If you subscribe to it and don't unsubscribe, the subscription lives forever.

**Consequences:**
1.  **Memory Leak:** The component instance cannot be garbage collected because the Router is still holding a reference to the subscription callback.
2.  **Performance Hit:** If the user visits that route 10 times, there are now 10 "ghost" subscriptions. Every navigation triggers the logic 10 times (e.g., 10 console logs, 10 API calls).

**Real-Time Scenario:**
A component logs navigation for analytics.
```typescript
// BAD CODE
ngOnInit() {
  this.router.events.subscribe((event) => {
    console.log('Navigation detected'); 
    // This will run forever, even after you leave the component.
  });
}
```

---

### 5. How would you use takeUntil pattern in a real project?

**Explanation:**
The `takeUntil` operator is a declarative pattern to automate unsubscription. It keeps the stream alive until a "Notifier" Observable emits a value. This is cleaner than managing a `Subscription` array.

**Implementation:**
1.  Create a Subject (e.g., `destroy$`).
2.  Use `pipe(takeUntil(this.destroy$))` on all Observables.
3.  In `ngOnDestroy`, emit a value on `destroy$`.

**Real-Time Scenario:**
A complex component with 5 different data streams. You want to ensure they all die when the component dies.

**Sample Code:**
```typescript
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

export class SmartComponent implements OnInit, OnDestroy {
  // 1. The Notifier
  private destroy$ = new Subject<void>();

  ngOnInit() {
    // 2. Apply takeUntil to every stream
    this.dataService.getData()
      .pipe(takeUntil(this.destroy$))
      .subscribe(data => console.log(data));

    this.socketService.getMessages()
      .pipe(takeUntil(this.destroy$))
      .subscribe(msg => console.log(msg));
  }

  ngOnDestroy() {
    // 3. Trigger the kill switch
    this.destroy$.next();
    this.destroy$.complete();
  }
}
```
