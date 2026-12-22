<!-- part: Fundamentals & Complete Guides -->
# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)
> From your notes · Claude · updated 2 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Angular is a TypeScript framework for SPAs built on declarative, isolated components. You describe what the UI looks like for the data, and Angular updates the DOM.

```mermaid
flowchart LR
    A["Angular app"] --> B["Components"]
    A --> C["Data binding"]
    A --> D["Directives"]
    A --> E["Pipes"]
    A --> F["Communication"]
    B --> G["Class + template + styles"]
    C --> H["Interpolation, property, event, two-way"]
    F --> I["Input, Output, services"]
```

### Key points
- **Declarative UI**: you describe the view for a given state and Angular syncs the DOM.
- **TypeScript**: compile-time type checks catch bugs before users see them.
- **Component**: a class plus template with its own scope and scoped CSS.
- **Standalone components**: import dependencies directly, no NgModule needed (default in modern Angular).
- **Interpolation and property binding**: one-way, component to view.
- **Event binding**: one-way, view to component.
- **Two-way binding**: `[(ngModel)]` is sugar for property plus event binding and needs `FormsModule`.
- **Directives**: structural ones add or remove DOM nodes, attribute ones change appearance or behavior.
- **Pipes**: format values in templates without extra methods.
- **@Input / @Output**: parent-to-child and child-to-parent communication.

### Quick example
```typescript
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-hello',
  standalone: true,
  imports: [FormsModule],
  template: `
    <input [(ngModel)]="name">
    <h2>Hello, {{ name }}!</h2>
  `
})
export class HelloComponent {
  name = 'Raj';
}
// Typing in the input updates the heading live
```

> [!TIP]
> When asked "why", explain the problem each feature solves (for example, four binding types exist because each data direction has a different purpose).
<!-- visual:end -->

## Angular — Complete Guide With Full Explanations (Not Just Syntax)

Every topic below follows the same structure: **what it is → why it exists (the problem it solves) → how it actually works → example → common pitfalls**. This is the difference between memorizing syntax and actually understanding Angular well enough to explain it in an interview.

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**What it is:** Angular is a TypeScript-based framework for building single-page applications (SPAs) — apps where the browser loads one HTML page once, and JavaScript then handles all further "page changes" by swapping content in and out, without full page reloads.

**Why it exists:** Before frameworks like Angular, developers manually manipulated the DOM with jQuery — finding elements, updating their content, wiring up event handlers by hand. This worked for simple pages but became unmanageable as apps grew: you'd lose track of what part of the code updated which part of the screen, and keeping the UI in sync with changing data was error-prone and repetitive. Angular's core idea is **declarative UI**: instead of writing step-by-step instructions for how to update the DOM, you describe *what* the UI should look like for a given piece of data, and Angular figures out *how* to update the DOM to match. This is why Angular is "component-based" — each piece of UI is a self-contained unit with its own data and template, making large apps composable out of small, testable pieces instead of one tangled script.

**Why TypeScript specifically:** JavaScript alone doesn't catch type errors until runtime (e.g., calling `.toUpperCase()` on a number blows up only when that code actually executes). TypeScript adds compile-time type checking, so many bugs are caught while you're writing the code, before it ever reaches a user. For large, team-maintained codebases, this matters enormously — it's effectively free documentation and a safety net that JavaScript doesn't provide on its own.

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**What it is:** A component is a TypeScript class paired with an HTML template (and optionally CSS) that controls one piece of the UI.

**Why it exists:** Imagine building a page with a header, a product list, and a footer, all in one giant HTML file with one giant script. Any change to the product list risks accidentally breaking the header's logic, because everything shares the same scope. Components solve this by giving each piece of UI its **own isolated scope** — its own variables, its own methods, its own styles (scoped by default so they don't leak out and affect other components). This isolation is what makes large teams able to work on different parts of an app simultaneously without stepping on each other's code.

```typescript
@Component({
  selector: 'app-employee',       // the custom HTML tag other templates use to embed this component
  standalone: true,               // modern Angular (14+) - this component manages its own dependencies
  template: `<h2>{{ greet() }}</h2>`
})
export class EmployeeComponent {
  name = 'Raj';
  greet() { return `Hello, ${this.name}!`; }
}
```

**Why `standalone: true` matters:** Historically, every component had to be declared inside an `NgModule`, which acted as a "package" grouping related components/services together. This added a lot of ceremony (`declarations`, `imports`, `exports` arrays) for something conceptually simple. Standalone components (default since Angular 17) let a component directly `import` whatever it needs, cutting out the NgModule middleman. Angular moved this direction because most real-world apps found NgModules added bookkeeping overhead without proportional benefit for how small teams actually organize code.

**Common pitfall:** Forgetting that a component's CSS is scoped by default (Angular adds unique attributes behind the scenes to prevent style leakage) — so a `.card` style in one component won't accidentally style a `.card` element in a totally different component, unlike plain global CSS.

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**What it is:** Data binding connects your component's TypeScript data to what's shown/interacted with in the HTML template.

**Why four kinds exist, not just one:** Each direction of data flow has a different purpose, and conflating them causes bugs:

- **Interpolation `{{ }}`** — one-way, component → view, for displaying a *value* as text. It exists because you often just need to show data, not manipulate an element's properties.
- **Property binding `[property]`** — one-way, component → view, but for binding to an element's *actual DOM property* (like `disabled`, `src`) rather than just its visible text. This distinction matters because some things (like whether a button is disabled) aren't expressible as plain text content.
- **Event binding `(event)`** — one-way, view → component, for reacting to user actions (clicks, typing). Without this, your component would have no way to know the user did anything.
- **Two-way binding `[(ngModel)]`** — combines property + event binding into one syntax, for form inputs where the component's value and the input field need to always mirror each other. It exists purely as a convenience — you could always write out `[value]="x" (input)="x = $event.target.value"` manually, but that's repetitive for the extremely common case of "keep this variable and this input field in sync."

```html
<p>{{ employeeName }}</p>                          <!-- interpolation -->
<img [src]="imageUrl">                              <!-- property binding -->
<button (click)="onSave()">Save</button>            <!-- event binding -->
<input [(ngModel)]="employeeName">                  <!-- two-way binding -->
```

**Common pitfall:** Using `[(ngModel)]` without importing `FormsModule` — Angular will silently fail to recognize the syntax because `ngModel` is a directive that ships in that module, not core Angular.

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**What it is:** A directive is a way to attach custom behavior to an HTML element. Angular splits directives into **structural** (add/remove elements from the DOM) and **attribute** (change an existing element's appearance/behavior) because these are fundamentally different operations with different performance implications — adding/removing DOM nodes is much more expensive than just changing a CSS class, so Angular treats them as conceptually distinct.

## 4.1 Structural Directives

**Why `*ngIf` exists instead of just hiding elements with CSS:** `display: none` still leaves the element in the DOM (and Angular still runs change detection on it, and any child component inside it is still alive, holding memory and potentially running timers). `*ngIf` actually removes the element (and destroys any child components) when the condition is false, freeing up resources — critical for large lists or expensive child components.

```html
<p *ngIf="isLoggedIn">Welcome back!</p>
<li *ngFor="let emp of employees; let i = index">{{ i }} - {{ emp.name }}</li>
```

**Why the newer `@if`/`@for` block syntax (Angular 17+) replaced `*ngIf`/`*ngFor`:** The old syntax used a special "microsyntax" (the `*` prefix triggers a behind-the-scenes transformation into an `<ng-template>`), which was confusing to learn and required Angular to do extra parsing work at compile time. The new block syntax is native to Angular's template compiler, requires no imports, and compiles to more efficient code (Angular's team measured meaningful rendering performance improvements from this change).

```html
@if (isLoggedIn) { <p>Welcome back!</p> } @else { <p>Please log in</p> }
@for (emp of employees; track emp.id) { <li>{{ emp.name }}</li> } @empty { <li>No employees</li> }
```

**Why `track emp.id` is mandatory in the new `@for` (whereas `*ngFor` made tracking optional):** When a list re-renders, Angular needs to know "is this the same item, just moved, or a genuinely new item?" Without a tracking key, Angular's default assumption (previously, tracking by array index) causes it to think every item changed if the array is re-ordered or an item is removed from the middle — leading to it destroying and recreating DOM elements unnecessarily, which is slow and can cause visual glitches (like an input field losing focus because Angular thought it was a "new" input). By making `track` mandatory, Angular forces you to think about this from day one instead of hitting a subtle bug later.

## 4.2 Attribute Directives

**Why they're separate from structural directives:** `[ngClass]` and `[ngStyle]` don't add/remove elements — they just toggle CSS classes or inline styles on an element that already exists. This is a cheaper operation, so Angular's change detection treats it differently (no need to check if child components need to be destroyed/recreated).

```html
<p [ngClass]="{ 'active': isActive, 'error': hasError }">Status</p>
```

**Custom directive example — why you'd write one:** Sometimes you want to attach the SAME piece of DOM-manipulation behavior to many different elements (e.g., "highlight on hover") without duplicating the event-binding code everywhere. A custom attribute directive packages that behavior into a reusable, testable unit.

```typescript
@Directive({ selector: '[appHighlight]', standalone: true })
export class HighlightDirective {
  constructor(private el: ElementRef) { }
  @HostListener('mouseenter') onMouseEnter() { this.el.nativeElement.style.backgroundColor = 'yellow'; }
  @HostListener('mouseleave') onMouseLeave() { this.el.nativeElement.style.backgroundColor = ''; }
}
```

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**What it is:** A pipe transforms a value for display, using the `|` syntax: `{{ value | pipeName }}`.

**Why not just call a method like `{{ formatDate(birthDate) }}`?** You technically could, but Angular's change detection runs very frequently (on every event, timer, HTTP response), and by default it would **re-run that method call every single time**, even if `birthDate` never changed — wasteful for anything even slightly expensive. A **pure pipe** (the default) is smart about this: Angular only re-runs it when the *input value itself* changes (by reference for objects/arrays, by value for primitives), skipping the recalculation otherwise. This is a meaningful performance optimization that a plain method call in a template doesn't get for free.

```html
<p>{{ birthDate | date:'dd-MM-yyyy' }}</p>
<p>{{ price | currency:'INR' }}</p>
```

**Why impure pipes exist, and why you should avoid them unless necessary:** Some pipes (like a "time ago" pipe showing "5 minutes ago") need to re-calculate even when their literal input hasn't changed, because time itself is passing. Marking a pipe `pure: false` tells Angular to re-run it on every change detection cycle — but this is expensive if overused, since it runs constantly regardless of whether anything relevant actually changed.

```typescript
@Pipe({ name: 'truncate', standalone: true })
export class TruncatePipe implements PipeTransform {
  transform(value: string, limit: number = 20): string {
    return value.length > limit ? value.substring(0, limit) + '...' : value;
  }
}
```

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**The underlying problem:** Components are intentionally isolated (that's the whole point of components, per Section 2) — but real apps need pieces of UI to talk to each other. Angular provides different mechanisms depending on the *relationship* between the components involved, because a one-size-fits-all approach would either be too restrictive or too loosely coupled.

## 6.1 @Input() — Parent to Child

**Why it exists:** A parent component often needs to configure or feed data into a child it directly contains (e.g., a parent passing an employee's name into a child "employee card" component). `@Input()` is the explicit, type-checked "contract" for what data a child component accepts from outside — similar to a function parameter.

```typescript
@Component({ selector: 'app-child', standalone: true, template: `<p>{{ name }}</p>` })
export class ChildComponent { @Input() name: string = ''; }
```
```html
<app-child [name]="parentName"></app-child>
```

## 6.2 @Output() — Child to Parent

**Why it exists:** A child shouldn't directly reach "up" into its parent's internals and modify the parent's state — that would break the isolation that makes components independently testable and reusable. Instead, a child **emits an event**, and the parent decides what to do about it. This is the same principle as DOM events (`click`, `input`) — the child doesn't know or care who's listening, it just announces "this happened."

```typescript
@Output() clicked = new EventEmitter<string>();
notify() { this.clicked.emit('Button was clicked!'); }
```
```html
<app-child (clicked)="onChildClicked($event)"></app-child>
```

## 6.3 Shared Service — For Components That Aren't Directly Related

**Why @Input()/@Output() aren't enough:** They only work for direct parent-child pairs. If two sibling components (or components in completely different parts of the app) need to share state, there's no direct relationship to bind through. A shared, injectable service (see Section 8 on DI) acts as a common "meeting point" both components can inject and communicate through — typically using an Observable so both sides stay reactively in sync.

```typescript
@Injectable({ providedIn: 'root' })
export class DataSharingService {
  private messageSource = new BehaviorSubject<string>('default message');
  currentMessage$ = this.messageSource.asObservable();
  changeMessage(message: string) { this.messageSource.next(message); }
}
```

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**Why they exist at all:** A component isn't just "created" and "destroyed" instantaneously — it goes through distinct phases (inputs get set, the template renders, child components initialize, data can change over time). Different tasks need to happen at different phases: fetching initial data needs the component to exist but doesn't need the view rendered yet; grabbing a reference to a DOM element needs the view to be fully rendered first; cleanup needs to happen right before destruction to avoid memory leaks. Angular exposes hooks for each of these moments so you're not guessing when it's "safe" to do something.

| Hook | Why it exists |
|---|---|
| `ngOnChanges` | Fires whenever an `@Input()` value changes — needed because sometimes a child needs to *react* to new data from its parent (e.g., re-fetch something based on a new ID), not just passively display it |
| `ngOnInit` | Fires once, after the component's inputs are first set — the standard place for initial API calls, because doing this in the constructor is discouraged (constructors should just wire up dependencies, not do real work) |
| `ngAfterViewInit` | Fires after the component's view (and any child views) are fully rendered — necessary because you can't access a `@ViewChild` DOM reference before the view exists |
| `ngOnDestroy` | Fires just before Angular removes the component — this is where you MUST unsubscribe from Observables and clear timers, or you'll leak memory (the subscription keeps a reference alive even though the component is gone, silently doing work that's now pointless and can even cause errors if it tries to update a torn-down view) |

```typescript
export class DemoComponent implements OnInit, OnDestroy {
  private sub!: Subscription;
  ngOnInit() { this.sub = this.dataService.getData().subscribe(data => this.data = data); }
  ngOnDestroy() { this.sub.unsubscribe(); }   // prevents memory leak
}
```

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**The problem DI solves:** Imagine `EmployeeComponent` directly does `new EmployeeService()` inside itself. Now: (1) every component that needs employee data creates its *own separate instance*, so they can't share cached data or state; (2) testing `EmployeeComponent` in isolation is hard, because you can't swap in a fake/mock version of `EmployeeService` — the real one is hardcoded inside; (3) if `EmployeeService` itself needs an `HttpClient`, that dependency chain has to be manually wired everywhere it's used.

**How DI solves it:** Instead of a class creating its own dependencies, it *declares what it needs* (via constructor parameters), and a central container (the "injector") is responsible for creating and providing the right instance. This is the **Dependency Inversion Principle** in action — components depend on abstractions/services provided to them, not on concretely constructing everything themselves.

```typescript
@Injectable({ providedIn: 'root' })   // 'root' = one single shared instance for the whole app
export class EmployeeService {
  constructor(private http: HttpClient) { }   // HttpClient is ALSO injected, not manually constructed
  getAll(): Observable<Employee[]> { return this.http.get<Employee[]>(this.apiUrl); }
}
```

**Why provider *scope* matters (`root` vs component-level):** If `EmployeeService` is registered `providedIn: 'root'`, the ENTIRE app shares one instance — useful for things like a shared cache or auth state. If instead you register it in a specific component's `providers` array, a **new instance is created for every instance of that component** — useful when each instance needs its own isolated state (e.g., a form-editing service that shouldn't leak state between two open edit dialogs).

**Common pitfall:** Registering a service as a Singleton (`root`) that depends on something request-scoped (like `DbContext` in ASP.NET Core, or user-session data) — the singleton is created once and never sees updates to per-request data. This is the "captive dependency" problem, and it comes up whenever developers don't think carefully about *why* a given scope was chosen.

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**Why it exists:** In a traditional multi-page website, clicking a link makes the browser request a whole new HTML page from the server. In a single-page app, that would defeat the purpose — you'd lose all your JavaScript state and re-download the entire app on every navigation. Angular's Router intercepts navigation, matches the URL against a config, and swaps out which component is displayed **without a full page reload**, while still keeping the URL bar in sync (so bookmarking, back/forward buttons, and sharing links still work as users expect).

```typescript
export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'employees/:id', component: EmployeeDetailComponent },
  { path: 'admin', loadChildren: () => import('./admin/admin.routes').then(m => m.ADMIN_ROUTES) },
  { path: '**', component: NotFoundComponent }   // catches any URL that matched nothing above
];
```

**Why route parameters (`:id`) exist:** A single component definition (`EmployeeDetailComponent`) needs to show DIFFERENT data depending on which employee was clicked. Rather than defining a separate route/component per employee (impossible, since employees are dynamic data), the route captures the variable part of the URL and the component reads it at runtime.

## 9.1 Route Guards — Why They're Needed Beyond Just Hiding a Link in the UI

**The problem:** If you just hide an "Admin" link in the navigation for non-admin users, that ONLY stops casual navigation — a user could still type `/admin` directly into the URL bar and Angular would happily render it, because nothing is actually checking permission at the routing level. Guards run **before** a route activates, giving you a hook to block navigation entirely (and redirect elsewhere) regardless of how the user tried to reach that URL.

```typescript
export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  if (authService.isLoggedIn()) return true;
  router.navigate(['/login']);
  return false;
};
```
**Important nuance:** This is a client-side UX safeguard, not real security — a determined user can bypass client-side JavaScript entirely. The actual security enforcement MUST also happen on the backend API (see your API/JWT guide) — the guard just prevents showing UI the user shouldn't casually see.

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**Why both exist:** Angular deliberately offers two different philosophies because different apps have genuinely different needs.

**Template-Driven Forms** — the form's structure and validation rules live mostly in the HTML template, with Angular inferring the form model behind the scenes via directives like `ngModel`. This is simpler to write for small forms, and feels natural if you're used to plain HTML forms.

```html
<form #employeeForm="ngForm" (ngSubmit)="onSubmit(employeeForm)">
  <input name="name" [(ngModel)]="employee.name" required minlength="3">
</form>
```

**Reactive Forms** — the form's structure and validation rules are defined explicitly in TypeScript as a tree of `FormControl`/`FormGroup` objects, and the template just binds to that pre-built model. This is more verbose upfront, but crucially, it makes the form's state a **plain, synchronous, testable object** — you can write a unit test that constructs a `FormGroup`, calls `.setValue()`, and asserts on `.valid` without rendering any HTML at all. For anything with complex conditional validation (e.g., "field B is required only if field A equals X"), cross-field validation, or dynamic fields (add/remove rows), Reactive Forms give you a real programming model to express that logic, whereas Template-Driven forms would require awkward workarounds in the template.

```typescript
this.employeeForm = this.fb.group({
  name: ['', [Validators.required, Validators.minLength(3)]],
  email: ['', [Validators.required, Validators.email]]
});
```

**Why this matters for real projects:** Most production Angular codebases default to Reactive Forms specifically BECAUSE of testability and complex validation support — Template-Driven forms are usually reserved for genuinely simple cases (a two-field search bar, for example).

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**The problem:** Say every single API call in your app needs an `Authorization: Bearer <token>` header attached. Without interceptors, you'd have to remember to manually add that header in every single service method that calls `HttpClient` — extremely repetitive, and easy to forget in just one place, creating a subtle bug where one specific API call silently fails auth.

**How interceptors solve it:** An interceptor sits in the **pipeline** every outgoing HTTP request passes through (and every incoming response), letting you apply cross-cutting logic (auth headers, logging, global error handling) in ONE place instead of scattering it across every service.

```typescript
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('token');
  const cloned = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  return next(cloned);
};
```
**Why `req.clone()` instead of mutating `req` directly:** `HttpRequest` objects are immutable by design in Angular — this prevents one interceptor from accidentally corrupting state that a different interceptor (or the original caller) still expects to be unchanged. `clone()` produces a new request object with just the specified fields overridden.

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**The core problem Promises don't solve:** A `Promise` represents ONE eventual value (e.g., "the result of this one HTTP call"), and it starts running immediately once created — you can't "cancel" a Promise or get multiple values over time from it. But real UI needs often involve **streams of values over time**: keystrokes in a search box, WebSocket messages, a value that changes repeatedly. Observables model this natively — they represent a *stream* that can emit zero, one, or many values over time, and critically, they're **lazy** (nothing happens until something `.subscribe()`s) and **cancellable** (`.unsubscribe()` stops it, which matters for avoiding wasted work or memory leaks when a component is destroyed mid-request).

```typescript
searchInput.valueChanges.pipe(
  debounceTime(300),              // wait for the user to pause typing
  distinctUntilChanged(),         // skip if the value is the same as last time
  switchMap(term => this.searchService.search(term))   // cancel the PREVIOUS search if a new one starts
).subscribe(results => this.results = results);
```

**Why `switchMap` specifically matters here — the problem it solves:** Without it, if a user types "a", "ap", "app" quickly, you'd fire off three separate HTTP requests, and there's no guarantee the response for "a" arrives before or after the response for "app" — you could end up showing STALE results if the "a" response arrives last. `switchMap` automatically cancels the previous inner Observable (the previous HTTP call) whenever a new one starts, so only the most recent search's result is ever used.

**Why you must unsubscribe (or use the `async` pipe):** If a component subscribes to an Observable that keeps emitting (like a WebSocket or an interval timer) and never unsubscribes, that subscription keeps running even after the component is destroyed — silently wasting resources, and potentially throwing errors if it tries to update a view that no longer exists. The `async` pipe in templates (`{{ data$ | async }}`) exists specifically to make this automatic — Angular subscribes when the template renders and unsubscribes automatically when the component is destroyed, removing the whole class of bug.

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**The problem Signals solve:** Angular's traditional change detection (via Zone.js) works by patching almost all async browser APIs (`setTimeout`, event listeners, HTTP callbacks, Promises) so that ANY of them triggers Angular to re-check the ENTIRE component tree for changes, top to bottom, to see what needs updating in the DOM. This works, but it's inherently a blunt instrument — Angular doesn't actually know WHICH piece of data changed, so it re-checks everything just to be safe, which becomes a performance bottleneck in large apps with deep component trees.

**How Signals fix this:** A Signal is a wrapper around a value that Angular can track *precisely* — when you read a signal inside a template or a `computed()`, Angular records that dependency, so it knows EXACTLY which parts of the UI depend on which signal. When the signal changes, Angular can update ONLY the specific DOM bindings that actually depend on it, without re-checking the whole tree. This is a fundamentally more efficient model, and it's why Angular's long-term direction is toward signals (and eventually, zoneless change detection that doesn't need Zone.js patching browser APIs at all).

```typescript
count = signal(0);
doubleCount = computed(() => this.count() * 2);   // automatically recalculates ONLY when count() changes
increment() { this.count.update(value => value + 1); }
```

**Why Signals and Observables both still exist (not a replacement):** Signals are great for **synchronous, local component state** — but they don't have built-in operators for async orchestration (like `debounceTime`, `switchMap`, combining multiple async sources). RxJS remains the right tool for HTTP calls, WebSockets, and complex event-stream logic. Angular provides `toSignal()`/`toObservable()` specifically because real apps need both, for different jobs.

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**The default problem:** By default, whenever ANYTHING happens anywhere in the app (a click, an HTTP response, a timer), Angular's default change detection strategy re-checks EVERY component in the tree to see if any bindings need updating — even components that have nothing to do with what just happened. In a small app this is imperceptible; in a large app with hundreds of components, this becomes a real, measurable performance problem.

**How `OnPush` fixes it:** `ChangeDetectionStrategy.OnPush` tells Angular "only re-check THIS component if: its `@Input()` reference changed, an event originated from inside it, or an Observable it's using with the `async` pipe emitted." This means Angular can SKIP checking this component (and its children) during unrelated updates elsewhere in the app, provided the data flowing into it is treated as immutable (new object references on change, not mutated in place).

```typescript
@Component({ changeDetection: ChangeDetectionStrategy.OnPush, /* ... */ })
export class EmployeeComponent { }
```

**Why the "immutability" requirement is the actual gotcha people hit:** If a component uses `OnPush` and you MUTATE an array in place (`employees.push(newEmployee)`) instead of creating a new array reference (`employees = [...employees, newEmployee]`), Angular's `OnPush` check (which compares the input by reference, not deep equality) sees the SAME reference as before and concludes nothing changed — so the UI silently doesn't update, and this confuses almost everyone the first time they hit it.

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**Why NgModules existed originally:** Early Angular borrowed ideas from Angular's predecessor and other frameworks of the time, using `NgModule` as an organizational unit — a way to group related components/directives/pipes/services and declare what's available where. This was meant to help with code organization and lazy-loading boundaries.

**Why Angular moved away from requiring them:** In practice, most of what NgModules did (declaring dependencies) could be done directly at the component level, and the extra `declarations`/`imports`/`exports` bookkeeping added real friction for a benefit many teams didn't need. Standalone components let each component import exactly what IT needs, directly, cutting out an entire layer of indirection — which is why, since Angular 17, new projects default to standalone and NgModules are considered the legacy approach (still supported, since huge existing codebases use them, but no longer the recommended starting point).

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**The problem:** If your entire app's JavaScript (every feature, every admin panel, every rarely-used settings page) is bundled into one file, users have to download ALL of it before they can see even the login page — even if they'll never touch 90% of those features. This directly hurts initial load time, which matters enormously for user retention (users abandon slow-loading sites).

**How lazy loading solves it:** Instead of bundling everything upfront, Angular can split code into separate chunks that are only downloaded when a user actually navigates to that part of the app.

```typescript
{ path: 'admin', loadChildren: () => import('./admin/admin.routes').then(m => m.ADMIN_ROUTES) }
```
The `import()` here is a dynamic import — a browser/JS feature that fetches a separate JS file on demand, rather than the compiler bundling it into the initial download.

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**The problem NgRx solves:** A simple service with a `BehaviorSubject` works fine for small, localized shared state. But in large apps, state gets touched by MANY different components/services, in MANY different ways, and debugging "why did this value change, and what triggered it?" becomes genuinely hard when updates can come from anywhere, with no consistent pattern.

**How NgRx's approach helps:** NgRx enforces a strict, one-directional flow inspired by Redux: components dispatch **actions** (plain descriptions of "what happened," not "what to do"), a **reducer** (a pure function) computes the new state from the old state + action, and components read state via **selectors**. Because every single state change MUST go through this same pipeline, you get powerful debugging for free — tools like Redux DevTools can show you the entire history of every action and state change, and even let you "time travel" backward through them, which is invaluable for tracking down bugs in complex apps.

```typescript
export const addEmployee = createAction('[Employee] Add', props<{ employee: Employee }>());
export const employeeReducer = createReducer(initialState,
  on(addEmployee, (state, { employee }) => ({ ...state, employees: [...state.employees, employee] })));
```

**Why NOT to default to NgRx for every app:** The strict structure (actions, reducers, effects, selectors) is a real cost in boilerplate and learning curve. For small-medium apps, a plain injectable service using Signals or a `BehaviorSubject` gives 80% of the benefit (shared, reactive state) with a fraction of the ceremony — NgRx earns its cost specifically when an app's state complexity genuinely needs the strict discipline and debugging tools it provides.

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

**Why `TestBed` exists:** A component doesn't exist in isolation — it needs Angular's dependency injection, its template compiled, and (if standalone) its declared imports resolved. `TestBed` is Angular's way of spinning up a miniature, isolated Angular environment just for the test, so you can create a real component instance with real change detection, without needing to run your whole actual app.

```typescript
beforeEach(async () => {
  await TestBed.configureTestingModule({ imports: [EmployeeComponent] }).compileComponents();
  fixture = TestBed.createComponent(EmployeeComponent);
  component = fixture.componentInstance;
});
```

**Why you often mock `HttpClient` in tests rather than hitting a real API:** Tests need to be fast, deterministic, and not dependent on a real backend being up and returning specific data. `HttpTestingController` lets you intercept HTTP calls and manually control exactly what response comes back, so your test is testing YOUR component's logic, not the reliability of a network call.

---

# Angular Complete Guide — Explained Concepts, Directives & Route Guards (Claude)

- **OnPush** (Section 14) — reduces WASTED change-detection checks across the component tree.
- **Lazy loading** (Section 16) — reduces INITIAL download size.
- **`track` in `@for`** — reduces unnecessary DOM element recreation when lists change (Section 4.1).
- **Virtual scrolling** — for lists with thousands of items, rendering every single row's DOM element (even off-screen ones) is wasteful; virtual scrolling renders ONLY the rows currently visible in the viewport, recycling DOM elements as the user scrolls, which is why a list of 10,000 items can scroll smoothly instead of freezing the browser.

```html
<cdk-virtual-scroll-viewport itemSize="50" style="height: 400px">
  <div *cdkVirtualFor="let emp of employees">{{ emp.name }}</div>
</cdk-virtual-scroll-viewport>
```

Each of these solves a DIFFERENT performance problem — which is why "just turn on OnPush everywhere" isn't a universal fix; you need to diagnose which bottleneck you actually have (usually via Chrome DevTools' Performance tab) before picking the right tool.

---

## Final Note on How to Use This for Interviews

When asked "explain X in Angular," the strongest answers follow this same shape: **state what it is → state the specific problem it solves (ideally with a concrete "without this, you'd have to..." example) → show a short code snippet → mention the most common pitfall.** This is exactly the structure used above, and it's what separates an answer that sounds memorized from one that sounds genuinely understood.

<!-- examples:start -->
## More examples & practice

The guide explains the "why" of each Angular feature. These examples add complete, modern code for six areas that it only describes or shows in one line: signal inputs and outputs, the OnPush trap, reactive forms with a FormArray, interceptors, route guards with input binding, and HTTP testing.

### Example 1 — Signal inputs, outputs and a two-way model (Section 6)
Section 6 uses `@Input()` and `@Output()`. Since Angular 17.1+ you can use function-based `input()`, `output()` and `model()`, which work with signals and `computed()`.
```ts
import { Component, computed, input, model, output, signal } from '@angular/core';

interface Employee { id: number; name: string; }

@Component({
  selector: 'app-employee-card',
  standalone: true,
  template: `
    <h3>{{ name() }} ({{ label() }})</h3>
    <button (click)="selected.emit(id())">Select</button>
    <button (click)="stars.set(stars() + 1)">Rate: {{ stars() }}</button>
  `
})
export class EmployeeCardComponent {
  id = input.required<number>();       // must be provided by the parent
  name = input('Unknown');             // optional, default value
  label = computed(() => `#${this.id()}`);
  selected = output<number>();         // replaces @Output + EventEmitter
  stars = model(0);                    // input and output in one, for [(stars)]
}

@Component({
  selector: 'app-employee-list',
  standalone: true,
  imports: [EmployeeCardComponent],
  template: `
    @for (emp of employees(); track emp.id) {
      <app-employee-card [id]="emp.id" [name]="emp.name" [(stars)]="rating" (selected)="selectedId.set($event)" />
    }
    <p>Selected: {{ selectedName() }}, rating: {{ rating() }}</p>
  `
})
export class EmployeeListComponent {
  employees = signal<Employee[]>([{ id: 1, name: 'Raj' }, { id: 2, name: 'Asha' }]);
  selectedId = signal<number | null>(null);
  rating = signal(0);
  selectedName = computed(() => this.employees().find(e => e.id === this.selectedId())?.name ?? 'nobody');
}
```
Clicking "Select" on Asha's card shows `Selected: Asha, rating: 0`. Clicking the rate button three times shows `rating: 3` in the parent.

**Why it matters:** inputs are read as `name()`, so Angular tracks exactly which bindings depend on them. `input.required` also gives a compile-time error if the parent forgets it.

### Example 2 — The OnPush mutation trap, step by step (Section 14)
Section 14 explains the gotcha in words. Here is the bug and the three ways to fix it.
```ts
@Component({
  selector: 'app-emp-names',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ul>@for (e of employees; track e.id) { <li>{{ e.name }}</li> }</ul>`
})
export class EmpNamesComponent {
  @Input() employees: Employee[] = [];
}

@Component({
  selector: 'app-parent',
  standalone: true,
  imports: [EmpNamesComponent],
  template: `
    <button (click)="addBroken()">Add (broken)</button>
    <button (click)="addFixed()">Add (fixed)</button>
    <app-emp-names [employees]="list" />
  `
})
export class ParentComponent {
  list: Employee[] = [{ id: 1, name: 'Raj' }];
  private nextId = 2;

  addBroken() {
    this.list.push({ id: this.nextId++, name: 'New' });   // same array reference: child is NOT re-checked
  }
  addFixed() {
    this.list = [...this.list, { id: this.nextId++, name: 'New' }];   // new reference: child updates
  }
}
```
Click "Add (broken)": the list in the page stays the same. Click "Add (fixed)": the new names appear (including the ones pushed earlier).

Fix options:
- Create a new array (`[...list, item]`), as in `addFixed`.
- Keep the list in a `signal` and use `this.list.update(l => [...l, item])`, then read `list()` in the template.
- Pass an Observable and use the `async` pipe, which marks the component for check on each emission.

**Why it matters:** with OnPush, Angular compares inputs by reference only. Treat data as immutable.

### Example 3 — Reactive form with cross-field validation, conditional rules and dynamic rows (Section 10)
Section 10 says Reactive Forms handle these cases but shows only a two-field group. This form has a "passwords match" rule, a field that is required only for contractors, and a list of phone numbers.
```ts
import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

const passwordsMatch: ValidatorFn = (group: AbstractControl): ValidationErrors | null =>
  group.get('password')?.value === group.get('confirm')?.value ? null : { mismatch: true };

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="save()">
      <input type="password" formControlName="password" placeholder="Password">
      <input type="password" formControlName="confirm" placeholder="Confirm">
      @if (form.hasError('mismatch') && form.controls.confirm.touched) {
        <small>Passwords do not match</small>
      }

      <label><input type="checkbox" formControlName="isContractor"> Contractor</label>
      @if (form.controls.isContractor.value) {
        <input formControlName="agency" placeholder="Agency (required)">
      }

      @for (phone of form.controls.phones.controls; track $index) {
        <input [formControl]="phone" placeholder="10 digit phone">
        <button type="button" (click)="removePhone($index)">Remove</button>
      }
      <button type="button" (click)="addPhone()">Add phone</button>

      <button type="submit" [disabled]="form.invalid">Save</button>
    </form>
  `
})
export class RegisterComponent {
  private fb = inject(FormBuilder).nonNullable;

  form = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirm: [''],
    isContractor: [false],
    agency: [''],
    phones: this.fb.array([this.newPhone()])
  }, { validators: passwordsMatch });

  constructor() {
    // field B is required only when A is true
    this.form.controls.isContractor.valueChanges.pipe(takeUntilDestroyed()).subscribe(isContractor => {
      const agency = this.form.controls.agency;
      agency.setValidators(isContractor ? [Validators.required] : []);
      agency.updateValueAndValidity();
    });
  }

  private newPhone() {
    return this.fb.control('', [Validators.required, Validators.pattern(/^\d{10}$/)]);
  }
  addPhone() { this.form.controls.phones.push(this.newPhone()); }
  removePhone(i: number) { this.form.controls.phones.removeAt(i); }
  save() { console.log(this.form.getRawValue()); }
}
```
Typing `abc12345` and `abc12346` in the two password fields makes `form.errors` equal `{ mismatch: true }`, so the Save button stays disabled.

**Why it matters:** all rules are plain TypeScript, so you can test them with `form.setValue(...)` and `form.valid` without rendering any HTML.

### Example 4 — Registering interceptors and handling 401 (Section 11)
The guide shows one `authInterceptor` but not how it is registered or how to handle errors in one place.
```ts
// auth.interceptor.ts
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token();
  // only add the header for our own API, never for third-party URLs
  if (!token || !req.url.startsWith('/api')) return next(req);
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) router.navigate(['/login']);
      return throwError(() => err);        // let the caller handle it too
    })
  );
};

// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor]))
  ]
};
```
A request to `/api/employees` leaves with `Authorization: Bearer <token>`. If the server answers 401, the user is sent to `/login` and the original `subscribe` still receives the error.

> [!TIP]
> Interceptors run in the order listed for requests, and in reverse order for responses.

### Example 5 — Guards that redirect, plus route params as inputs (Section 9)
The guide's `authGuard` calls `router.navigate` and returns `false`. Returning a `UrlTree` is cleaner, and a guard factory lets one guard check different roles.
```ts
export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isLoggedIn()
    ? true
    : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const roleGuard = (role: string): CanActivateFn => () => {
  const auth = inject(AuthService);
  return auth.hasRole(role) ? true : inject(Router).createUrlTree(['/forbidden']);
};

// app.routes.ts
export const routes: Routes = [
  { path: 'employees/:id', component: EmployeeDetailComponent },
  {
    path: 'admin',
    canActivate: [authGuard, roleGuard('Admin')],
    loadChildren: () => import('./admin/admin.routes').then(m => m.ADMIN_ROUTES)
  },
  { path: '**', component: NotFoundComponent }
];

// app.config.ts
provideRouter(routes, withComponentInputBinding())

// employee-detail.component.ts: the :id segment arrives as a signal input
@Component({ standalone: true, template: `<h2>Employee {{ id() }}</h2>` })
export class EmployeeDetailComponent {
  id = input.required<string>();     // route params are strings
}
```
Visiting `/admin` while logged out redirects to `/login?returnUrl=%2Fadmin`. Visiting `/employees/7` shows `Employee 7`.

**Why it matters:** the router does the redirect itself (so it cancels the current navigation cleanly), and the component no longer needs `ActivatedRoute`.

### Example 6 — Testing a service with HttpTestingController (Section 18)
Section 18 mentions `HttpTestingController` without code. This test checks the URL, the method, and the error path with no real backend.
```ts
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private http = inject(HttpClient);
  getAll() { return this.http.get<Employee[]>('/api/employees'); }
}

describe('EmployeeService', () => {
  let service: EmployeeService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(EmployeeService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());   // fails if an expected call was never made or an extra one happened

  it('returns employees', () => {
    let result: Employee[] = [];
    service.getAll().subscribe(list => (result = list));

    const req = httpMock.expectOne('/api/employees');
    expect(req.request.method).toBe('GET');
    req.flush([{ id: 1, name: 'Raj' }, { id: 2, name: 'Asha' }]);

    expect(result.length).toBe(2);
  });

  it('passes the error to the caller', () => {
    let status = 0;
    service.getAll().subscribe({ error: e => (status = e.status) });

    httpMock.expectOne('/api/employees').flush('boom', { status: 500, statusText: 'Server Error' });

    expect(status).toBe(500);
  });
});
```
**Why it matters:** the test is fast and repeatable, and it proves your service builds the right request.

### Practice
1. Change `@Input() name = ''` in a child into a signal input and show how the template uses it.
   **Answer:** `name = input('');` and in the template `{{ name() }}`. The parent still writes `[name]="parentName"`.
2. A component subscribes to `interval(1000)` in `ngOnInit`. Remove the manual `ngOnDestroy` by using the modern helper.
   **Answer:**
   ```ts
   constructor() {
     interval(1000).pipe(takeUntilDestroyed()).subscribe(n => console.log(n));
   }
   ```
   (`takeUntilDestroyed()` without arguments must run in an injection context such as a constructor. In `ngOnInit`, inject `DestroyRef` and pass it.)
3. In Example 5, what must you change so a user with role `Manager` can also open `/admin`?
   **Answer:** make the factory accept several roles, for example `roleGuard(...roles: string[])` and check `roles.some(r => auth.hasRole(r))`.
<!-- examples:end -->
