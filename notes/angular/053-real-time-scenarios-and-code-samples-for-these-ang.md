<!-- part: Real-Time Scenarios -->
# Memory Leak & Unsubscription Scenarios with Code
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

<!-- examples:start -->
## More examples & practice

The note explains leaks and shows the classic fixes. These examples add what it only describes: a router-events leak you can see in the console, cleanup with `DestroyRef`, the operator-order mistake with `takeUntil`, and a unit test that proves a component does not leak.

### Example 1 — The router events leak, visible in the console, and its fix
Each time the component is created, a new subscription to the never-ending `router.events` stream is added. After three visits, every navigation runs the callback three times.
```ts
// BAD
@Component({ selector: 'app-analytics-badge', standalone: true, template: `<span>tracking</span>` })
export class AnalyticsBadgeComponent implements OnInit {
  private readonly router = inject(Router);

  ngOnInit() {
    this.router.events
      .pipe(filter(e => e instanceof NavigationEnd))
      .subscribe(e => console.log('page view', (e as NavigationEnd).urlAfterRedirects));
  }
}
```
```text
Visit the page that hosts the badge 3 times (leave and come back), then navigate to /home:
page view /home
page view /home
page view /home       <- three ghost subscriptions, three analytics calls
```
The fix is one operator. `takeUntilDestroyed()` with no argument works in the constructor or a field initializer (an injection context).
```ts
// GOOD
@Component({ selector: 'app-analytics-badge', standalone: true, template: `<span>tracking</span>` })
export class AnalyticsBadgeComponent {
  constructor() {
    inject(Router).events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(e => console.log('page view', e.urlAfterRedirects));
  }
}
```
```text
Visit 3 times, navigate to /home:
page view /home        <- exactly one
```
**Why it matters:** A leak is not only memory. Here it silently sends duplicate analytics events, which is often how it is first noticed.

### Example 2 — `DestroyRef` for timers, listeners and subscriptions outside the constructor
`ngOnDestroy` plus a field per resource is noisy. `DestroyRef.onDestroy` registers cleanup next to the code that creates the resource, and it also passes to `takeUntilDestroyed` when you subscribe later, for example in `ngOnInit` or a click handler.
```ts
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent, interval } from 'rxjs';

@Component({
  selector: 'app-live-dashboard',
  standalone: true,
  template: `<p>Updated {{ ticks() }} times, window width {{ width() }}px</p>`,
})
export class LiveDashboardComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  readonly ticks = signal(0);
  readonly width = signal(window.innerWidth);

  ngOnInit() {
    // 1. A plain timer: register its cleanup right where it is created
    const id = setInterval(() => this.ticks.update(n => n + 1), 1000);
    this.destroyRef.onDestroy(() => clearInterval(id));

    // 2. An RxJS stream outside the constructor: pass the DestroyRef explicitly
    fromEvent(window, 'resize')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.width.set(window.innerWidth));

    // 3. Another independent stream, same pattern
    interval(5000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => console.log('refresh chart data'));
  }
}
```
```text
Dashboard open:   ticks counts up, resize updates the width, chart refreshes every 5 s
Navigate away:    the interval is cleared, the resize listener is removed, the 5 s stream completes
DevTools heap snapshot: no LiveDashboardComponent instance is retained
```
> [!TIP]
> `takeUntilDestroyed()` without an argument throws outside an injection context. In `ngOnInit` or an event handler, inject `DestroyRef` once and pass it in.

### Example 3 — `takeUntil` in the wrong place still leaks
The note says `takeUntil` must be last. This example shows why. Placed before `switchMap`, it completes the outer stream, but the inner `interval` that is already running keeps going.
```ts
export class ExportComponent implements OnDestroy {
  private readonly destroy$ = new Subject<void>();
  private readonly start$ = new Subject<void>();

  constructor() {
    // BAD: takeUntil is before switchMap. After destroy the inner interval keeps ticking.
    this.start$
      .pipe(
        takeUntil(this.destroy$),
        switchMap(() => interval(1000))
      )
      .subscribe(n => console.log('bad tick', n));

    // GOOD: takeUntil is last, so it ends the whole chain including the inner stream
    this.start$
      .pipe(
        switchMap(() => interval(1000)),
        takeUntil(this.destroy$)
      )
      .subscribe(n => console.log('good tick', n));
  }

  start() { this.start$.next(); }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
```
```text
start() called, then the component is destroyed after 2.5 seconds:
bad tick 0
good tick 0
bad tick 1
good tick 1
   -- component destroyed --
bad tick 2         <- keeps running forever
bad tick 3
```
**Why it matters:** `switchMap` only completes when its source and its current inner stream have both completed. The same rule applies to `mergeMap`, `concatMap` and `exhaustMap`.

### Example 4 — A unit test that fails when a component leaks
You can test cleanup without DevTools. Since RxJS 7.2 a `Subject` has an `observed` property that is `true` while someone is subscribed.
```ts
import { Component, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class FeedService {
  readonly messages$ = new Subject<string>();
}

@Component({ selector: 'app-feed', standalone: true, template: `<p>{{ last }}</p>` })
export class FeedComponent {
  last = '';
  constructor(feed: FeedService) {
    feed.messages$.pipe(takeUntilDestroyed()).subscribe(m => (this.last = m));
  }
}

describe('FeedComponent', () => {
  it('shows messages and stops listening after destroy', () => {
    const feed = TestBed.inject(FeedService);
    const fixture = TestBed.createComponent(FeedComponent);

    feed.messages$.next('hello');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('hello');
    expect(feed.messages$.observed).toBeTrue();

    fixture.destroy();
    expect(feed.messages$.observed).toBeFalse();      // fails if the component leaks
  });
});
```
```text
FeedComponent
  ✓ shows messages and stops listening after destroy
```
**Why it matters:** Remove `takeUntilDestroyed()` and the last assertion fails. The test protects the fix from being undone in a later refactor.

### Practice
1. Replace this template code so no manual unsubscribe is needed: `<li *ngFor="let u of users$ | async">`. Write the signal version.
   **Answer:** `users = toSignal(this.http.get<User[]>('/api/users'), { initialValue: [] });` and in the template `@for (u of users(); track u.id) { <li>{{ u.name }}</li> }`. `toSignal` unsubscribes automatically when the component is destroyed.
2. Does an `HttpClient` call need `takeUntilDestroyed` to avoid a memory leak?
   **Answer:** Not for leaks, because the stream completes after one response. It is still useful to cancel a slow request when the user leaves the page.
3. What does `Subject.observed` tell you in a test?
   **Answer:** Whether at least one subscriber is currently subscribed. It should be `false` after the component is destroyed.
<!-- examples:end -->
