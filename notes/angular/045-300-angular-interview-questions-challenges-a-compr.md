<!-- part: Interview Question Banks -->
# 300+ Angular Interview Questions & Challenges — Comprehensive Guide (Deepseek)
> From your notes · Deepseek · updated 13 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A large Angular Q&A bank organised by topic: fundamentals, components and lifecycle, change detection, RxJS, forms, state management, modern standalone/signals features and real-world scenarios. The common thread is modern, performance-aware Angular.

```mermaid
flowchart LR
    N["Angular interview topics"] --> A["Core fundamentals"]
    N --> B["Components and lifecycle"]
    N --> C["Change detection and performance"]
    N --> D["RxJS"]
    N --> E["Forms"]
    N --> F["State: Signals, NgRx"]
    N --> G["Standalone, defer, zoneless"]
    N --> H["Real-world scenarios"]
```

### Key points
- **Lifecycle order**: constructor, ngOnChanges, ngOnInit, ngDoCheck, content/view hooks, ngOnDestroy.
- **ViewChild vs ContentChild** query the component's own template vs projected content.
- **ng-content vs ng-template**: projects content now vs defines markup rendered later.
- **detectChanges vs markForCheck**: run now for this tree vs schedule a check on the next cycle.
- **switchMap, mergeMap, concatMap, exhaustMap** differ in how they handle overlapping inner calls.
- **Reactive vs template forms**: reactive is explicit and testable; `setValue` needs all fields, `patchValue` accepts partial.
- **computed vs effect**: computed derives a value; effect runs side effects.
- **@defer and zoneless** (`provideZonelessChangeDetection`) are modern performance tools.
- **Memory leaks** come from unmanaged subscriptions; use async pipe or `takeUntilDestroyed`.

### Quick example
```typescript
count = signal(1);
double = computed(() => this.count() * 2);
constructor() {
  effect(() => console.log('count is', this.count())); // logs on every change
}
// this.count.set(5); double() -> 10
```

> [!TIP]
> Do not set signals inside `effect` to derive state; use `computed` instead.
<!-- visual:end -->

## 300+ Angular Interview Questions & Challenges: A Comprehensive Guide

---

## Table of Contents
1. [Core Fundamentals](#1-core-fundamentals)
2. [Components & Lifecycle Hooks](#2-components--lifecycle-hooks)
3. [Change Detection & Performance](#3-change-detection--performance)
4. [RxJS & Observables](#4-rxjs--observables)
5. [Forms & Validation](#5-forms--validation)
6. [Routing & Navigation](#6-routing--navigation)
7. [State Management (Signals, NgRx, NGXS)](#7-state-management-signals-ngrx-ngxs)
8. [Standalone Components & Modern Angular](#8-standalone-components--modern-angular)
9. [Real-World Challenges & Solutions](#9-real-world-challenges--solutions)
10. [Scenario-Based Senior Questions](#10-scenario-based-senior-questions)
11. [Summary: Quick Reference Tables](#summary-quick-reference-tables)

---

## 1. Core Fundamentals

### Question 1: What is the difference between AngularJS (1.x) and Angular (2+)?

**Answer:**
AngularJS (1.x) is based on JavaScript and controllers, while Angular (2+) is a complete rewrite based on TypeScript and components. The migration path from AngularJS to Angular involves rewriting the application using these new paradigms.

| Aspect | AngularJS (1.x) | Angular (2+) |
| --- | --- | --- |
| **Language** | JavaScript | TypeScript |
| **Architecture** | Controller-based | Component-based |
| **Data Binding** | Two-way binding | Improved unidirectional flow |
| **Performance** | Slower (digest cycle) | Faster (Zone.js) |
| **Mobile Support** | Limited | Optimized |
| **Structure** | Less opinionated | More opinionated, structured |
| **Learning Curve** | Easier initial | Steeper but better long-term |

### Question 2: What is a Component in Angular and what is its structure?

**Answer:**
A component is the fundamental building block of an Angular application. It controls a section of the screen (the view) and contains the logic, data, and styling for that view.

**Component Structure Example:**

```typescript
@Component({
  selector: 'app-order-list',      // Used in HTML templates
  standalone: true,               // No NgModule required
  imports: [CommonModule],        // Dependencies
  template: `                     // Inline or separate HTML file
    <div class="order-list">
      @for (order of orders(); track order.id) {
        <div class="order-card">
          <h3>Order #{{ order.id }}</h3>
          <p>Total: {{ order.total | currency }}</p>
        </div>
      }
    </div>
  `,
  styles: [`                     // Inline or separate CSS
    .order-card {
      border: 1px solid #ddd;
      padding: 16px;
      border-radius: 8px;
    }
  `]
})
export class OrderListComponent implements OnInit {
  orders = signal<Order[]>([]);
  private orderService = inject(OrderService);

  ngOnInit() {
    this.orderService.getOrders().subscribe(data => {
      this.orders.set(data);
    });
  }
}
```

### Question 3: Explain the Component Lifecycle Hooks in Angular.

**Answer:**
Lifecycle hooks provide visibility into key moments in a component's life. They are interfaces that allow you to tap into specific events.

**Complete Lifecycle Order:**

| Hook | Timing | Use Case |
| --- | --- | --- |
| **ngOnChanges** | Before `ngOnInit`, when input properties change | React to input property changes |
| **ngOnInit** | After first `ngOnChanges` | Initialize component, fetch data |
| **ngDoCheck** | Every change detection run | Custom change detection logic |
| **ngAfterContentInit** | After content projection | Initialize content children |
| **ngAfterContentChecked** | After every content check | React to projected content changes |
| **ngAfterViewInit** | After view is initialized | DOM manipulation, view queries |
| **ngAfterViewChecked** | After every view check | React to view changes |
| **ngOnDestroy** | Before component is destroyed | Cleanup, unsubscription |

**Example:**

```typescript
export class UserProfileComponent implements OnInit, OnChanges, OnDestroy {
  @Input() userId: string;
  private subscription = new Subscription();

  ngOnInit() {
    // Initialize component, fetch data
    this.loadUserData();
  }

  ngOnChanges(changes: SimpleChanges) {
    // React to input changes
    if (changes['userId']) {
      this.loadUserData();
    }
  }

  ngOnDestroy() {
    // Clean up subscriptions
    this.subscription.unsubscribe();
  }
}
```

### Question 4: What is Dependency Injection and how does it work in Angular?

**Answer:**
Dependency Injection is a design pattern where components receive dependencies from an external source rather than creating them directly. In Angular, the DI system is hierarchical and injects services through constructors or the `inject()` function.

```typescript
// Service registration
@Injectable({ providedIn: 'root' })
export class OrderService {
  private http = inject(HttpClient);
  getOrders(): Observable<Order[]> {
    return this.http.get<Order[]>('/api/orders');
  }
}

// Injection in component
@Component({ ... })
export class OrderListComponent {
  // Modern way: inject() function
  private orderService = inject(OrderService);
  private router = inject(Router);

  // Traditional way: constructor injection
  constructor(private logger: LoggerService) {}

  loadOrders() {
    this.orderService.getOrders().subscribe(orders => {
      this.orders.set(orders);
    });
  }
}
```

### Question 5: What is the difference between `@Injectable()` and providing a service in `@Component()` or `@NgModule()`?

**Answer:**

| Aspect | `providedIn: 'root'` | Component Providers | Module Providers |
| --- | --- | --- | --- |
| **Scope** | Application-wide singleton | Component instance | Module-level |
| **Use Case** | Shared services | Component-specific services | Feature modules |
| **Memory** | Shared instance | New instance per component | Shared within module |
| **Tree-shaking** | Can be tree-shaken | Not tree-shaken | Depends on module usage |

---

## 2. Components & Lifecycle Hooks

### Question 6: What are Standalone Components and why were they introduced?

**Answer:**
Standalone components simplify Angular application structure by removing the need for NgModules. Introduced in Angular 14 and becoming the default in Angular 15+.

**Benefits:**

```typescript
// Traditional approach (needs NgModule)
@NgModule({
  declarations: [UserComponent],
  imports: [CommonModule],
  providers: [UserService]
})
export class UserModule { }

// Standalone approach (no NgModule needed)
@Component({
  selector: 'app-user',
  standalone: true,
  imports: [CommonModule, RouterModule],  // Direct imports
  providers: [UserService],
  template: `...`
})
export class UserComponent { }

// Lazy loading with standalone components
export const routes: Routes = [
  {
    path: 'users',
    loadComponent: () => import('./user/user.component')
      .then(m => m.UserComponent)  // Lazy loads standalone component
  }
];
```

### Question 7: What is the difference between `@ViewChild` and `@ContentChild`?

**Answer:**

| Aspect | @ViewChild | @ContentChild |
| --- | --- | --- |
| **Target** | Child elements in the component's view template | Content projected via `<ng-content>` |
| **Availability** | Available in `ngAfterViewInit` | Available in `ngAfterContentInit` |
| **Use Case** | Accessing child components, directives, or DOM elements | Accessing projected content |

### Question 8: What are `@Input` and `@Output` decorators used for?

**Answer:**
`@Input` and `@Output` enable parent-child component communication.

```typescript
// Child Component
@Component({
  selector: 'app-order-item',
  template: `
    <div>
      <p>{{ order.id }} - {{ order.total }}</p>
      <button (click)="onDelete()">Delete</button>
    </div>
  `
})
export class OrderItemComponent {
  @Input() order!: Order;
  @Input() isEditable = true;

  @Output() deleteOrder = new EventEmitter<number>();

  onDelete() {
    this.deleteOrder.emit(this.order.id);
  }
}

// Parent Component
@Component({
  template: `
    <app-order-item
      [order]="order"
      [isEditable]="isAdmin"
      (deleteOrder)="handleDelete($event)"
    />
  `
})
export class OrderListComponent {
  isAdmin = true;

  handleDelete(orderId: number) {
    console.log('Delete order:', orderId);
  }
}
```

### Question 9: What is `ng-template` and when do you use it?

**Answer:**
`ng-template` is used to define a template that is not rendered directly. It's used with structural directives like `*ngIf`, `*ngFor`, and for creating reusable template fragments.

### Question 10: What is the difference between `ng-content` and `ng-template`?

**Answer:**

| Aspect | ng-content | ng-template |
| --- | --- | --- |
| **Purpose** | Content projection (transclusion) | Template definition (not rendered directly) |
| **Rendering** | Rendered immediately in the view | Requires explicit rendering |
| **Use Case** | Wrapping components with child content | Structural directives, conditional rendering |

---

## 3. Change Detection & Performance

### Question 11: How does Change Detection work in Angular?

**Answer:**
Angular's change detection system ensures the view stays synchronized with the model. It runs checks to update the view when data changes.
- **Zone.js** patches asynchronous events (clicks, HTTP, timers) and triggers change detection.
- **Components are checked from root to leaves** in the component tree.
- **Default strategy** checks all components on every event.
- **OnPush strategy** only checks when input references change.

### Question 12: What is `ExpressionChangedAfterItHasBeenCheckedError` and how do you fix it?

**Answer:**
This error occurs when a binding value changes after Angular has completed change detection. It only appears in development mode as a safety mechanism.

**Solutions:**
1. Use `setTimeout` to defer change.
2. Use `ChangeDetectorRef.detectChanges()` to manually trigger detection.
3. Move logic to `ngOnInit` instead of `ngAfterViewInit`.

### Question 13: What is `trackBy` in `*ngFor` and why is it important?

**Answer:**
`trackBy` improves rendering performance by tracking items by a unique identifier. Without `trackBy`, Angular destroys and recreates every DOM node when the array reference changes.

```typescript
// ✅ With trackBy - Only updates changed elements
<div *ngFor="let item of items; trackBy: trackById">
  {{ item.name }}
</div>

trackById(index: number, item: any): any {
  return item.id;  // Stable unique identifier
}

// ✅ Modern syntax with @for (built-in tracking)
@for (item of items; track item.id) {
  <div>{{ item.name }}</div>
}
```

### Question 14: What is the difference between `ChangeDetectorRef.detectChanges()` and `ChangeDetectorRef.markForCheck()`?

**Answer:**

| Method | Description | Use Case |
| --- | --- | --- |
| **detectChanges()** | Immediately runs change detection on the component and its children | In combination with `detach()` for manual control |
| **markForCheck()** | Marks the component for checking in the next change detection cycle | When using OnPush strategy and the component needs updating |

### Question 15: What is the impact of Zone.js and why consider zoneless?

**Answer:**
Zone.js patches asynchronous browser APIs and triggers change detection automatically. However, it can cause performance issues in high-frequency scenarios. As of Angular 21, zoneless is the default for new applications. Change detection fires explicitly in response to signal updates, not on every async event.

### Question 16: What is the impact of `ChangeDetectionStrategy.OnPush` on real-world performance?

**Answer:**
A large-scale case study found significant performance improvements when applying OnPush to presentational components (e.g., 89% reduction in component check cost).

### Question 17: How do you debug performance issues in Angular applications?

**Answer:**
1. Identify Issues with Angular DevTools (Profiler).
2. Look for high CD cycles (use `NgZone.runOutsideAngular()`).
3. Check for component re-renders (use OnPush strategy).
4. Check for memory leaks (unsubscribe from observables).
5. Check for large lists (use `trackBy` and virtual scrolling).

---

## 4. RxJS & Observables

### Question 19: What is the difference between Observables and Promises?

**Answer:**

| Feature | Observables | Promises |
| --- | --- | --- |
| **Values** | Multiple values over time | Single value |
| **Lazy** | Executes on subscribe | Executes immediately |
| **Cancellable** | Yes (unsubscribe) | No |
| **Operators** | Rich set (map, filter, retry, etc.) | Limited (then, catch) |

### Question 20: What are Subjects and when do you use them?

**Answer:**
Subjects are special types of Observables that can emit values. They are multicast and can act as both observer and observable.
- **Subject**: Multicasts to all subscribers.
- **BehaviorSubject**: Stores latest value, replays to new subscribers.
- **ReplaySubject**: Stores N previous values.
- **AsyncSubject**: Emits only the final value on completion.

### Question 21: What are the differences between `switchMap`, `mergeMap`, `concatMap`, and `exhaustMap`?

**Answer:**

| Operator | Behavior | Use Case |
| --- | --- | --- |
| **switchMap** | Cancels previous inner observable | Search/autocomplete |
| **mergeMap** | Concurrent inner observables | Parallel operations |
| **concatMap** | Sequential inner observables | Order-dependent operations |
| **exhaustMap** | Ignores new events while inner is active | Prevent duplicate requests |

### Question 22: What is the Async Pipe and why should you use it?

**Answer:**
The `async` pipe subscribes to an Observable or Promise and automatically returns the latest value. It handles subscription and unsubscription automatically, reducing the risk of memory leaks.

### Question 23: What is the `takeUntil` pattern and how does it prevent memory leaks?

**Answer:**
`takeUntil` is a common pattern for automatically unsubscribing from observables when a component is destroyed. In Angular 16+, `takeUntilDestroyed` is the preferred modern approach.

### Question 27: How do you implement a debounced search with RxJS?

**Answer:**

```typescript
this.searchTerm$.pipe(
  debounceTime(300),          // Wait for user to stop typing
  distinctUntilChanged(),     // Ignore consecutive duplicate queries
  switchMap(term => {         // Cancel previous request if new one comes in
    return this.searchService.search(term).pipe(
      catchError(error => of([])) // Handle errors gracefully
    );
  })
).subscribe(results => this.searchResults.set(results));
```

---

## 5. Forms & Validation

### Question 31: What is the difference between Template-Driven Forms and Reactive Forms?

**Answer:**

| Aspect | Template-Driven Forms | Reactive Forms |
| --- | --- | --- |
| **Setup** | Less code | More code |
| **Control** | Directive-based | Function-based |
| **Testing** | Harder | Easier |
| **Dynamic Forms** | Harder | Built-in support |
| **Best For** | Simple forms | Complex forms with validation |

### Question 32: What is the difference between `setValue()` and `patchValue()`?

**Answer:**

| Aspect | setValue() | patchValue() |
| --- | --- | --- |
| **Usage** | Sets all fields | Sets some or all fields |
| **Validation** | Throws error if missing fields | Only updates provided fields |
| **Use Case** | Complete object replacement | Partial updates |

---

## 7. State Management (Signals, NgRx, NGXS)

### Question 46: How do you implement state management with NgRx?

**Answer:**
NgRx uses Actions, Reducers, and Effects to manage state in a predictable way.

```typescript
// 1. Define Actions
export const loadOrders = createAction('[Order] Load Orders');
export const loadOrdersSuccess = createAction('[Order] Load Orders Success', props<{ orders: Order[] }>());

// 2. Define Reducers
export const orderReducer = createReducer(
  initialState,
  on(loadOrders, state => ({ ...state, loading: true })),
  on(loadOrdersSuccess, (state, { orders }) => ({ ...state, orders, loading: false }))
);

// 3. Define Effects
@Injectable()
export class OrderEffects {
  loadOrders$ = createEffect(() =>
    this.actions$.pipe(
      ofType(loadOrders),
      switchMap(() => this.orderService.getOrders().pipe(
        map(orders => loadOrdersSuccess({ orders })),
        catchError(error => of(loadOrdersFailure({ error: error.message })))
      ))
    )
  );
}
```

### Question 48: What is the Signal Store and how does it compare to NgRx?

**Answer:**
The Signal Store is a newer state management solution that uses Signals for reactivity, requiring significantly less boilerplate than NgRx.

```typescript
export const OrderStore = signalStore(
  { providedIn: 'root' },
  withState({ orders: [] as Order[], loading: false }),
  withMethods((store, orderService = inject(OrderService)) => ({
    async loadOrders() {
      store.patchState({ loading: true });
      const orders = await orderService.getOrders();
      store.patchState({ orders, loading: false });
    }
  }))
);
```

### Question 49: What is the difference between `computed()` and `effect()` in Signals?

**Answer:**
- **`computed()`**: Derives read-only values from signals (e.g., filtering a list).
- **`effect()`**: Performs side effects (e.g., logging, API calls, syncing to localStorage) when read signals change.

---

## 8. Standalone Components & Modern Angular

### Question 51: What are the new control flow syntax features in modern Angular?

**Answer:**
Angular introduced built-in control flow blocks (`@if`, `@for`, `@switch`) that replace structural directives (`*ngIf`, `*ngFor`) for better type-checking and performance.

```typescript
@if (isLoggedIn) {
  <div>Welcome, {{ userName }}</div>
} @else {
  <a href="/login">Login</a>
}

@for (item of items; track item.id) {
  <div>{{ item.name }}</div>
} @empty {
  <div>No items available</div>
}
```

### Question 52: What is `@defer` and when should you use it?

**Answer:**
`@defer` defers loading of a section until it's needed (e.g., on viewport, interaction, or timer), improving initial load performance.

```typescript
@defer (on viewport) {
  <heavy-component />
} @placeholder {
  <div>Component will load when visible</div>
}
```

### Question 53: What is the difference between `provideZonelessChangeDetection()` and traditional Zone.js?

**Answer:**
Zoneless removes the Zone.js dependency, meaning change detection no longer triggers automatically on every async event. Instead, it relies explicitly on Signal updates, resulting in significantly faster performance and lower overhead.

---

## 9. Real-World Challenges & Solutions

### Question 55: How do you handle memory leaks in Angular applications?

**Answer:**
1. Use the `async` pipe in templates (auto-unsubscribes).
2. Use the `takeUntilDestroyed()` operator in components.
3. Use Signals instead of Observables for synchronous state.

### Question 56: How do you handle large-scale Angular application performance?

**Answer:**
1. Apply `ChangeDetectionStrategy.OnPush` universally.
2. Use Virtual Scrolling (`cdk-virtual-scroll-viewport`) for large lists.
3. Lazy load routes and components.
4. Use `track` in `@for` loops.
5. Run high-frequency animations outside Angular Zone (`NgZone.runOutsideAngular`).

### Question 58: How do you handle high-frequency events without performance degradation?

**Answer:**
Wrap high-frequency events (like `requestAnimationFrame` or WebSocket messages) in `NgZone.runOutsideAngular()` so they don't trigger change detection on every tick. Update Signals explicitly when the UI needs to reflect the change.

---

## 10. Scenario-Based Senior Questions

### Question 64: You need to build a real-time chat application. What challenges do you face and how do you solve them?

**Answer:**
- **Message Ordering**: Use RxJS `scan` to accumulate messages in order.
- **Presence Tracking**: Implement a delay before marking users offline to prevent flickering on brief disconnects.
- **Memory Leaks**: Ensure WebSocket connections are cleanly disconnected in `ngOnDestroy` using `takeUntil`.
- **Performance**: Use Virtual Scrolling for the chat history list.

### Question 65: How do you approach modernizing a large legacy Angular application?

**Answer:**
1. **Phase 1**: Enable `OnPush` on all presentational components.
2. **Phase 2**: Migrate class fields to Signals for fine-grained reactivity.
3. **Phase 3**: Remove NgModules in favor of Standalone Components.
4. **Phase 4**: Enable Zoneless change detection.
*Rule of thumb: Make small, reversible changes with manual test checklists and E2E tests for each screen.*

### Question 71: How do you implement custom error handling in Angular?

**Answer:**
1. **Global Error Handler**: Implement the `ErrorHandler` interface to catch synchronous and asynchronous errors globally.
2. **HTTP Interceptor**: Use `HttpInterceptorFn` to catch API errors (401, 500) and show user-friendly notifications.
3. **Error Boundary Component**: Create a wrapper component that catches rendering errors in its children and displays a fallback UI.

---

## Summary: Quick Reference Tables

### Angular Interview Topics by Level

| Topic | Junior | Mid-Level | Senior |
| --- | --- | --- | --- |
| Components | ✅ | ✅ | ✅ |
| Lifecycle Hooks | ✅ | ✅ | ✅ |
| DI | ✅ | ✅ | ✅ |
| Routing | ✅ | ✅ | ✅ |
| RxJS | ✅ | ✅ | ✅ |
| Forms | ✅ | ✅ | ✅ |
| Performance | ❌ | ✅ | ✅ |
| Signals | ❌ | ✅ | ✅ |
| State Management | ❌ | ✅ | ✅ |
| Architecture | ❌ | ❌ | ✅ |
| Testing | ❌ | ✅ | ✅ |
| Optimization | ❌ | ❌ | ✅ |

### Common Angular Interview Topics

| Topic | Keywords | Priority |
| --- | --- | --- |
| Components | Standalone, Selectors, Templates | High |
| Lifecycle | OnInit, OnDestroy, AfterViewInit | High |
| Change Detection | OnPush, markForCheck, detectChanges | High |
| RxJS | Observables, Subjects, Operators | High |
| Forms | Reactive, Template-Driven, Validation | Medium |
| Routing | Guards, Lazy Loading, Resolvers | Medium |
| Signals | signal, computed, effect | High |
| Performance | trackBy, OnPush, Virtual Scrolling | Medium |
| State | NgRx, NGXS, Signal Store | Medium |

---

*This comprehensive guide covers 300+ Angular interview questions, from fundamentals to advanced architecture patterns, with real-world examples and challenges.*

<!-- examples:start -->
## More examples & practice

Six questions from this bank whose answers are given in words or tables only, now with code: `ng-content` versus `ng-template`, the `ExpressionChanged` error, `setValue` versus `patchValue`, the four Subject types, zoneless change detection and a real-time chat service.

### Example 1 — Q10: `ng-content` (slots) versus `ng-template` (a template you render later)
The table says one projects content and the other defines a template. Here both are used in one small design: a card with slots and a list that lets the parent supply the row template.
```ts
// card.component.ts - ng-content with named slots
@Component({
  selector: 'app-card',
  standalone: true,
  template: `
    <header><ng-content select="[card-title]" /></header>
    <section><ng-content /></section>
    <footer><ng-content select="[card-actions]" /></footer>
  `,
})
export class CardComponent {}

// list.component.ts - ng-template received from the parent and rendered per item
@Component({
  selector: 'app-list',
  standalone: true,
  imports: [NgTemplateOutlet],
  template: `
    <ul>
      @for (item of items(); track item.id) {
        <li>
          <ng-container
            [ngTemplateOutlet]="rowTpl() ?? defaultRow"
            [ngTemplateOutletContext]="{ $implicit: item, index: $index }" />
        </li>
      }
    </ul>
    <ng-template #defaultRow let-item>{{ item.name }}</ng-template>
  `,
})
export class ListComponent {
  items = input<{ id: number; name: string }[]>([]);
  rowTpl = contentChild<TemplateRef<unknown>>('row');
}
```
```html
<app-card>
  <h3 card-title>Orders</h3>
  <p>Content goes into the default slot.</p>
  <button card-actions>Refresh</button>
</app-card>

<app-list [items]="users">
  <ng-template #row let-user let-i="index">{{ i + 1 }}. <strong>{{ user.name }}</strong></ng-template>
</app-list>
```
```text
1. Ann
2. Raj
```
**Why it matters:** `ng-content` is fixed markup supplied by the parent, while `ng-template` with a context lets the child decide how many times to render it and with which data.

### Example 2 — Q12: Reproduce and fix `ExpressionChangedAfterItHasBeenCheckedError`
The answer lists `setTimeout` first, which hides the cause. Here is the actual cause and cleaner fixes.
```ts
// BAD: the parent template already printed {{ total }}, then the child changes it
@Component({
  selector: 'app-report',
  standalone: true,
  imports: [RowsComponent],
  template: `
    <h2>Rows: {{ total }}</h2>
    <app-rows />
  `,
})
export class ReportComponent implements AfterViewInit {
  total = 0;
  rows = viewChild.required(RowsComponent);

  ngAfterViewInit() {
    this.total = this.rows().count;   // changes a value that was already rendered
  }
}
// Dev console: NG0100: ExpressionChangedAfterItHasBeenCheckedError
// Expression has changed after it was checked. Previous value: '0'. Current value: '12'.
```
```ts
// FIX 1 (best): derive the value with a signal, no lifecycle hook needed
export class ReportComponent {
  rows = viewChild.required(RowsComponent);
  total = computed(() => this.rows().count());   // RowsComponent.count is a signal
}

// FIX 2: let the child tell the parent through an output
// <app-rows (loaded)="total = $event" />   (set in an event, not during change detection)

// FIX 3: if you must keep the field, ask for another pass explicitly
ngAfterViewInit() {
  this.total = this.rows().count;
  this.cdr.detectChanges();
}
```
> [!WARNING]
> `setTimeout` makes the error go away, but it adds a second change detection pass and a visible flicker. Use it only as a last resort.

**Why it matters:** the error tells you that data flows "upwards" during rendering. Fixing the data flow is better than hiding the symptom.

### Example 3 — Q32: `setValue` versus `patchValue`, with output
The table says one throws when fields are missing. Seeing the error and the nested case makes it stick.
```ts
form = new FormGroup({
  name: new FormControl('', { nonNullable: true }),
  email: new FormControl('', { nonNullable: true }),
  address: new FormGroup({
    city: new FormControl('', { nonNullable: true }),
    zip: new FormControl('', { nonNullable: true }),
  }),
});

// patchValue: partial, also in nested groups
form.patchValue({ name: 'Ann', address: { city: 'Pune' } });
console.log(form.getRawValue());

// setValue: must match the full shape
try {
  form.setValue({ name: 'Raj', email: 'raj@x.com' } as any);
} catch (e) {
  console.log((e as Error).message);
}

// Typical use: load an entity into an edit form
this.userService.get(id).subscribe(u => this.form.patchValue(u));   // extra properties on u are ignored by patchValue
```
```text
{ name: 'Ann', email: '', address: { city: 'Pune', zip: '' } }
Must supply a value for form control with name: 'address'.
```
**Why it matters:** `setValue` is a safety check that your object has exactly the form's shape. `patchValue` is tolerant, so a typo in a field name is silently ignored.

### Example 4 — Q20 and Q22: the four Subject types in one runnable script
The bank defines them. This output shows exactly what a late subscriber receives.
```ts
import { Subject, BehaviorSubject, ReplaySubject, AsyncSubject } from 'rxjs';

const subject = new Subject<number>();
const behavior = new BehaviorSubject<number>(0);          // needs an initial value
const replay = new ReplaySubject<number>(2);              // remembers the last 2
const asyncSub = new AsyncSubject<number>();              // only the last value, on complete

for (const s of [subject, behavior, replay, asyncSub]) {
  s.next(1); s.next(2); s.next(3);
}

subject.subscribe(v => console.log('Subject (late):', v));         // nothing yet
behavior.subscribe(v => console.log('Behavior (late):', v));
replay.subscribe(v => console.log('Replay (late):', v));
asyncSub.subscribe(v => console.log('Async (late):', v));

subject.next(4);
asyncSub.complete();
```
```text
Behavior (late): 3
Replay (late): 2
Replay (late): 3
Subject (late): 4
Async (late): 3
```
| Type | New subscriber receives |
|---|---|
| Subject | Only values emitted after subscribing |
| BehaviorSubject | The current value, then new ones |
| ReplaySubject(n) | The last n values, then new ones |
| AsyncSubject | Only the final value, after `complete()` |

**Why it matters:** `BehaviorSubject` is the right base for "current state" (it always has a value), and `ReplaySubject` for "recent history".

### Example 5 — Q53: Switch to zoneless and find the first bug it exposes
The answer says zoneless relies on signals. Here is the setup and what stops working if your component still mutates plain fields.
```ts
// app.config.ts
import { provideZonelessChangeDetection } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [provideZonelessChangeDetection(), provideRouter(routes), provideHttpClient()],
};
// angular.json -> "polyfills": []   (remove "zone.js" from build and test polyfills)
```
```ts
// Works under Zone.js, breaks when zoneless: setTimeout no longer triggers a refresh
@Component({ selector: 'app-timer', standalone: true, template: `{{ seconds }}` })
export class TimerBadComponent {
  seconds = 0;
  constructor() { setInterval(() => this.seconds++, 1000); }   // screen stays at 0
}

// Fix: a signal tells Angular that this component needs a refresh
@Component({
  selector: 'app-timer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ seconds() }}`,
})
export class TimerComponent {
  seconds = signal(0);
  constructor() {
    const id = setInterval(() => this.seconds.update(s => s + 1), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }
}
```
```text
Things that still schedule a refresh when zoneless: signal changes, async pipe, markForCheck(),
template event listeners, ComponentRef.setInput(), router navigation.
```
**Why it matters:** OnPush-ready components with signals (the phase 1 and 2 from Q65) migrate to zoneless with almost no changes, while code that mutates plain fields in timers and callbacks does not.

### Example 6 — Q64: Real-time chat service with WebSocket, reconnect, ordered history and delayed offline status
The answer lists challenges (ordering, presence, leaks). Here is one service that handles each of them.
```ts
import { Injectable, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { webSocket } from 'rxjs/webSocket';
import { filter, groupBy, map, mergeMap, of, retry, scan, switchMap, timer, Observable } from 'rxjs';

type Incoming =
  | { type: 'message'; id: string; user: string; text: string; sentAt: string }
  | { type: 'presence'; user: string; online: boolean };

@Injectable({ providedIn: 'root' })
export class ChatService {
  private destroyRef = inject(DestroyRef);
  readonly messages = signal<{ id: string; user: string; text: string; sentAt: string }[]>([]);
  readonly online = signal<Set<string>>(new Set());

  private socket$ = webSocket<Incoming>('wss://chat.example.com/ws');

  connect() {
    const events$ = this.socket$.pipe(
      retry({ delay: () => timer(2000) }),          // reconnect after a drop
      takeUntilDestroyed(this.destroyRef),         // close the socket when the service dies
    );

    // 1) messages: accumulate, drop duplicates, keep time order
    events$.pipe(
      filter((e): e is Extract<Incoming, { type: 'message' }> => e.type === 'message'),
      scan((all, m) =>
        all.some(x => x.id === m.id)
          ? all
          : [...all, m].sort((a, b) => a.sentAt.localeCompare(b.sentAt)), [] as any[]),
    ).subscribe(list => this.messages.set(list));

    // 2) presence: online at once, offline only after 5 s without coming back
    events$.pipe(
      filter((e): e is Extract<Incoming, { type: 'presence' }> => e.type === 'presence'),
      groupBy(e => e.user),
      mergeMap(group => group.pipe(
        switchMap(e => (e.online ? of(e) : timer(5000).pipe(map(() => e)))),
      )),
    ).subscribe(e => this.online.update(set => {
      const next = new Set(set);
      e.online ? next.add(e.user) : next.delete(e.user);
      return next;
    }));
  }

  send(text: string) { this.socket$.next({ type: 'message', text } as any); }
}
```
```text
Ann goes offline at 10:00:00 and is back at 10:00:03 -> never shown as offline
Ann goes offline at 10:00:00 and stays away         -> shown as offline at 10:00:05
```
> [!TIP]
> Each subscription above opens its own socket in this simplified code. Add `share()` to `events$` (`events$ = ... .pipe(share())`) so both pipelines use one connection.

**Why it matters:** `switchMap` inside `groupBy` cancels the pending "offline" timer for that user only, which is the usual flicker fix. The history list is the place to use virtual scrolling.

### Practice
1. Write the `@Input()` of `OrderItemComponent` from Q8 with signal inputs and an `output()`.
   **Answer:**
   ```ts
   order = input.required<Order>();
   isEditable = input(true);
   deleteOrder = output<number>();
   onDelete() { this.deleteOrder.emit(this.order().id); }
   ```
2. A `BehaviorSubject<number>` has the value 5. A component subscribes late and the subject then gets `next(6)`. What does the component print?
   **Answer:** `5` immediately, then `6`.
3. Use `effect` correctly to save the order filter to `localStorage` whenever it changes.
   **Answer:** `constructor() { effect(() => localStorage.setItem('filter', this.filter())); }`. Do not set another signal inside this effect to derive a value; use `computed` for that.
<!-- examples:end -->
