<!-- part: Performance, Memory & Change Detection -->
# Angular Performance & Architecture Best Practices — Scenario Questions
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Scenario questions in two groups: performance and optimisation (render cost, bundle size, change detection) and architecture and best practices (structure, state, reuse). Start from measuring, then apply the targeted fix.

```mermaid
flowchart TD
    P["Slow app"] --> M["Measure: DevTools profiler, bundle analyzer"]
    M --> R{"Where is the cost?"}
    R -->|"Rendering"| R1["OnPush, trackBy, virtual scroll"]
    R -->|"Bundle size"| R2["Lazy loading, defer, tree shaking"]
    R -->|"Network"| R3["Caching, debounce, compression"]
```

### Key points
- **Measure first** with the Angular DevTools profiler and a bundle analyzer.
- **OnPush** limits change detection to components whose inputs or signals changed.
- **trackBy / track** avoids recreating DOM for unchanged list rows.
- **Virtual scrolling** renders only visible rows of long lists.
- **Lazy loading and @defer** shrink the initial bundle.
- **Pure pipes and signals** replace heavy template method calls.
- **Feature-based structure** with smart and dumb components keeps large apps maintainable.

### Quick example
```typescript
@for (u of users(); track u.id) {
  <app-user-row [user]="u" />   // stable identity, only changed rows re-render
}
// with cdk: <cdk-virtual-scroll-viewport itemSize="48"> for 10,000+ rows
```

> [!TIP]
> Avoid calling methods in templates; they run on every change detection pass. Use signals, computed or pure pipes.
<!-- visual:end -->

Here is a detailed explanation with real-time scenarios and code samples for the **Performance & Optimization** and **Architecture & Best Practices** questions.

---

### ⚡ Performance & Optimization – Scenario Based

#### 1. Your Angular app is slow. How would you identify performance bottlenecks?

**Explanation:**
You don't guess; you measure. The primary tool is **Angular DevTools** (a Chrome Extension) and Chrome Performance Profiler.

**Steps to Identify:**
1.  **Angular DevTools:** Open the "Profiler" tab. Record a user interaction (like clicking a button). It shows how long `ngOnChanges`, `ngOnInit`, and template evaluation took. It highlights slow components.
2.  **Change Detection Cycles:** Check if change detection is running too frequently. In DevTools, enable "Change Detection Debugging".
3.  **Network Tab:** Check for large bundles (JS files) or blocking API calls.
4.  **Memory Tab:** Take heap snapshots before and after navigating. If memory increases and doesn't go down, you have a memory leak.

**Real-Time Scenario:**
A dashboard takes 3 seconds to load a chart. Profiling reveals that the `ngOnInit` of the `ChartComponent` is parsing 5MB of JSON data synchronously, blocking the UI thread. The fix is to move that parsing to a Web Worker or optimize the backend.

---

#### 2. When would you use OnPush change detection strategy?

**Explanation:**
By default, Angular checks a component for changes on *every* event (click, timer, HTTP response). `OnPush` tells Angular to only check the component if:
1.  An `@Input` reference has changed.
2.  An event originated from the component or its children.
3.  An `AsyncPipe` is used in the view.

**Real-Time Scenario:**
A large data table displaying 1000 rows.
*   **Default:** If you click a totally unrelated "Logout" button somewhere else, Angular checks all 1000 rows for changes. This is slow.
*   **OnPush:** Angular skips checking the table entirely because the inputs (the data) didn't change, and the click happened outside the component.

**Code:**
```typescript
@Component({
  selector: 'app-user-list',
  templateUrl: './user-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush // Optimization
})
export class UserListComponent { ... }
```

---

#### 3. How does trackBy improve ngFor performance?

**Explanation:**
When `ngFor` re-renders a list (e.g., after data refresh from API), it destroys and recreates all DOM elements by default. `trackBy` allows Angular to track items by a unique ID. If the ID exists, Angular reuses the DOM element and updates the data, rather than destroying it.

**Real-Time Scenario:**
A chat application receives a new message list every 2 seconds.
*   **Without `trackBy`:** The chat list flickers, scrolling resets to the top, and images reload because the DOM nodes are destroyed and recreated.
*   **With `trackBy`:** The list updates smoothly; existing messages stay in place, and only the new message is added to the DOM.

**Code:**
```typescript
// Template
<li *ngFor="let msg of messages; trackBy: trackById">{{ msg.text }}</li>

// Component
trackById(index: number, msg: Message): number {
  return msg.id; // Unique identifier
}
```

---

#### 4. How would you reduce unnecessary API calls?

**Explanation:**
Use RxJS operators and caching strategies.
1.  **Debounce/Throttle:** Wait for user to stop typing (Search).
2.  **ShareReplay:** Cache the result so multiple components share the same API call.
3.  **Local Storage/Service Cache:** Don't fetch "User Profile" on every page load if you already have it.

**Real-Time Scenario:**
Three components on a dashboard need "User Settings".
*   **Problem:** Three API calls fire simultaneously.
*   **Solution:** Use `shareReplay(1)` in the service.

**Code:**
```typescript
getUserSettings() {
  return this.http.get('/api/settings').pipe(
    shareReplay(1) // Caches the result for subsequent subscribers
  );
}
```

---

#### 5. How would you implement virtual scrolling for large data lists?

**Explanation:**
Virtual scrolling renders only the items visible in the viewport. As the user scrolls, items leaving the viewport are destroyed, and new ones are created. This keeps the DOM small.

**Real-Time Scenario:**
A dropdown with 10,000 options or an infinite news feed. Rendering 10,000 DOM nodes crashes the browser. Virtual scrolling renders only ~10 items at a time.

**Implementation:**
Use `@angular/cdk/scrolling`.

**Code:**
```html
<cdk-virtual-scroll-viewport itemSize="50" class="viewport">
  <div *cdkVirtualFor="let item of items">
    {{ item.name }}
  </div>
</cdk-virtual-scroll-viewport>
```

---

### 🏗️ Architecture & Best Practices – Scenario Based

#### 1. How would you structure a large enterprise Angular application?

**Explanation:**
Use a **Modular Architecture** (Core, Shared, Features).
*   **Core Module:** Singleton services (AuthService, HttpInterceptor), Layouts, Guards. Imported only once in AppModule.
*   **Shared Module:** Reusable dumb components (Buttons, Cards), Pipes, Directives. Imported by Feature Modules.
*   **Feature Modules:** Specific business domains (Orders, Users, Inventory). Lazy loaded.

**Real-Time Scenario:**
A banking app.
*   `Core`: Contains the API interceptor and User session service.
*   `Shared`: Contains generic UI components like `TransactionTable` or `CurrencyPipe`.
*   `Features`: `LoansModule`, `TransfersModule` (Lazy loaded).

---

#### 2. How would you implement state management without NgRx?

**Explanation:**
Use **RxJS BehaviorSubjects** in a service. This provides a "Store" pattern without the boilerplate of NgRx.

**Real-Time Scenario:**
Managing a shopping cart.

**Code:**
```typescript
@Injectable({ providedIn: 'root' })
export class CartService {
  private cartSubject = new BehaviorSubject<CartItem[]>([]);
  cart$ = this.cartSubject.asObservable(); // Public observable

  addToCart(item: CartItem) {
    const currentItems = [...this.cartSubject.value, item];
    this.cartSubject.next(currentItems);
  }
}
```

---

#### 3. When would you choose NgRx over simple services?

**Explanation:**
Choose **NgRx** when:
*   The application is **large/complex**.
*   Multiple components need access to the same state.
*   You need **audit trails** (knowing exactly who changed what and when).
*   You need complex side effects (e.g., "When user logs in, fetch profile, fetch notifications, and update last login time").

**Choose Services** when:
*   The app is small to medium.
*   State is localized (only a few components care about it).
*   You want to avoid "boilerplate" code.

---

#### 4. How would you handle global error logging?

**Explanation:**
Create a global `ErrorHandler` class that overrides Angular's default handler. This sends errors to a backend server (like Sentry or a custom log API).

**Code:**
```typescript
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  constructor(private logger: LogService) {}

  handleError(error: Error) {
    // Log to external service
    this.logger.logError(error.stack);
    
    // Optionally show a user-friendly toast
    alert('An unexpected error occurred.');
  }
}

// In AppModule providers:
[{ provide: ErrorHandler, useClass: GlobalErrorHandler }]
```

---

#### 5. How would you implement feature-based folder structure?

**Explanation:**
Group files by business capability (Feature), not by file type.

**Bad Structure (Type-based):**
*   `controllers/` (UserComponent, OrderComponent)
*   `services/` (UserService, OrderService)

**Good Structure (Feature-based):**
*   `app/`
    *   `users/` (UserComponent, UserService, UserRoutingModule)
    *   `orders/` (OrderComponent, OrderService)

**Why?** It makes code easier to find and allows for easier lazy loading and potential extraction into micro-frontends later.

---

#### 6. How would you handle environment-specific configurations?

**Explanation:**
Angular CLI provides `environment.ts` (dev) and `environment.prod.ts` (prod). Use `fileReplacements` in `angular.json`.

**Real-Time Scenario:**
Dev environment points to `localhost:3000`. Prod points to `api.myapp.com`.

**Code:**
```typescript
// environment.ts
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000'
};

// Usage in service
import { environment } from '../../environments/environment';
this.http.get(environment.apiUrl + '/users');
```

---

#### 7. How would you implement micro-frontend architecture in Angular?

**Explanation:**
Use **Module Federation** (available in Webpack 5).
1.  **Shell (Host):** The main container app.
2.  **Remote (Micro-app):** A separate Angular app that exposes a module (e.g., `DashboardModule`).

The Shell loads the Remote's code at runtime.

**Real-Time Scenario:**
A company has a "Main Portal". The "HR Team" builds the "HR Module" as a separate Angular app. The "Sales Team" builds the "Sales Module". The Portal loads both dynamically. This allows independent deployments (HR can release a bug fix without touching the Sales app).

---

#### 8. How would you ensure code reusability across modules?

**Explanation:**
1.  **Shared Module:** Create a module that exports common components/pipes. Import this module into other feature modules.
2.  **Library (Nx/Ng):** Create a separate library project (`libs/ui-components`) that can be published and imported.

**Real-Time Scenario:**
A generic "Date Picker" component is needed in 5 different feature modules. Instead of copy-pasting code, put it in `SharedModule` and import `SharedModule` wherever needed.

---

#### 9. How would you secure sensitive API keys in Angular?

**Explanation:**
**You cannot truly hide API keys in a SPA (Single Page App).** The code runs on the user's browser.
*   **Do NOT:** Put secret keys (like Stripe Secret Key or AWS Secret Key) in Angular code.
*   **DO:** Move sensitive logic to the **Backend**.

**Real-Time Scenario:**
Processing a payment.
*   **Insecure:** Angular calls Stripe API directly with a Secret Key. (User can steal the key).
*   **Secure:** Angular sends payment details to *your* backend. Your backend (which holds the Secret Key) calls Stripe API and returns the result. The key never touches the browser.

---

#### 10. How would you handle version upgrades in a large Angular project?

**Explanation:**
1.  **Follow the Guide:** Use `update.angular.io` for specific instructions for your version pair.
2.  **Automated Tools:** Run `ng update`. This updates core packages and code migrations.
3.  **Incremental Updates:** Don't jump 5 versions at once. Upgrade one major version at a time (e.g., 12 -> 13 -> 14).
4.  **Testing:** Have a robust test suite (Unit + E2E). Run tests after every upgrade step.
5.  **Deprecation Policy:** Monitor console warnings during development to fix deprecated APIs before they break in the next major version.

<!-- examples:start -->
## More examples & practice

Each example here is a scenario from the note: a real problem, the code fix and the result. They cover a Web Worker for heavy parsing, template method calls versus `computed`, virtual scrolling with lazy loading, a signal-based store, a global error handler and keeping a payment secret on the server.

### Example 1 — The 5 MB JSON that freezes the chart: move parsing to a Web Worker
The note says to use a Web Worker but shows no code. The problem: `JSON.parse` and the aggregation run on the UI thread, so clicks do nothing for about a second.
```bash
ng generate web-worker chart/chart   # creates chart.worker.ts and updates tsconfig
```
```ts
// chart.worker.ts
/// <reference lib="webworker" />

addEventListener('message', ({ data }: MessageEvent<string>) => {
  const rows = JSON.parse(data) as { month: string; amount: number }[];
  const totals = new Map<string, number>();
  for (const r of rows) totals.set(r.month, (totals.get(r.month) ?? 0) + r.amount);
  postMessage([...totals.entries()]);          // small result goes back to the UI thread
});

// chart.component.ts
export class ChartComponent implements OnInit, OnDestroy {
  points = signal<[string, number][]>([]);
  loading = signal(true);
  private worker?: Worker;

  async ngOnInit() {
    const text = await (await fetch('/api/sales/raw')).text();   // the big payload as text
    if (typeof Worker === 'undefined') { /* fallback: parse here */ return; }

    this.worker = new Worker(new URL('./chart.worker', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }) => { this.points.set(data); this.loading.set(false); };
    this.worker.postMessage(text);
  }

  ngOnDestroy() { this.worker?.terminate(); }
}
```
```text
Before: UI frozen for ~900 ms (long task in the Performance tab)
After:  main thread task < 16 ms, spinner keeps animating, chart appears when the worker answers
```
**Why it matters:** a worker has no access to the DOM and communicates only by messages, so send small, plain data back and forth.

### Example 2 — Method calls in templates versus `computed` and a pure pipe
The note's OnPush advice only works if the template does not do heavy work on each check. The problem: `total()` below runs for every change detection pass.
```ts
// Slow: runs on every pass, also when the user types in an unrelated field
@Component({
  selector: 'app-cart-bad',
  template: `<p>Total: {{ total() }}</p>`,
})
export class CartBadComponent {
  items = [/* 5,000 items */];
  total() { console.count('total ran'); return this.items.reduce((s, i) => s + i.price * i.qty, 0); }
}

// Fast: computed is cached until `items` changes
@Component({
  selector: 'app-cart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, InitialsPipe],
  template: `
    <p>Total: {{ total() | currency }}</p>
    <p>Owner: {{ owner() | initials }}</p>
  `,
})
export class CartComponent {
  items = signal<{ price: number; qty: number }[]>([]);
  owner = input.required<string>();
  total = computed(() => this.items().reduce((s, i) => s + i.price * i.qty, 0));
}

@Pipe({ name: 'initials', standalone: true })   // pure by default: runs only when the input changes
export class InitialsPipe implements PipeTransform {
  transform(name: string) { return name.split(' ').map(p => p[0]).join('').toUpperCase(); }
}
```
```text
total ran: 1   total ran: 2   ... total ran: 143     (bad version, while typing in a search box)
total computed once; recalculated only after items.set(...) or items.update(...)
```
**Why it matters:** `computed` and pure pipes make the cost proportional to data changes, not to the number of change detection runs.

### Example 3 — 10,000 rows: virtual scroll with `trackBy` and load-more near the end
The problem: a dropdown or feed with thousands of rows creates thousands of DOM nodes. The viewport needs a fixed height, and you can fetch the next page when the user nears the end.
```ts
import { ScrollingModule, CdkVirtualScrollViewport } from '@angular/cdk/scrolling';

@Component({
  selector: 'app-feed',
  standalone: true,
  imports: [ScrollingModule],
  styles: [`.viewport { height: 400px; width: 100%; }`],
  template: `
    <cdk-virtual-scroll-viewport itemSize="50" class="viewport"
                                 (scrolledIndexChange)="onScroll()">
      <div *cdkVirtualFor="let item of items(); trackBy: trackById; templateCacheSize: 20"
           class="row">
        {{ item.id }} - {{ item.name }}
      </div>
    </cdk-virtual-scroll-viewport>
  `,
})
export class FeedComponent {
  private http = inject(HttpClient);
  viewport = viewChild.required(CdkVirtualScrollViewport);
  items = signal<{ id: number; name: string }[]>([]);
  private page = 0;
  private loading = false;

  constructor() { this.loadMore(); }

  trackById = (_: number, item: { id: number }) => item.id;

  onScroll() {
    const end = this.viewport().getRenderedRange().end;
    if (end >= this.items().length - 10) this.loadMore();     // near the end
  }

  private loadMore() {
    if (this.loading) return;
    this.loading = true;
    this.http.get<{ id: number; name: string }[]>('/api/feed', { params: { page: this.page++, size: 100 } })
      .subscribe(rows => { this.items.update(l => [...l, ...rows]); this.loading = false; });
  }
}
```
```text
Elements in DOM with 10,000 items: about 12 rows instead of 10,000
```
> [!TIP]
> Virtual scroll needs a fixed row height (`itemSize`). If rows have very different heights, use `autosize` from the CDK experimental package or paginate instead.

**Why it matters:** DOM size stays constant, so scroll stays smooth and memory stays low.

### Example 4 — State without NgRx: a cart store with signals and local persistence
The note uses `BehaviorSubject`. Signals do the same with less code, and an `effect` can save the cart.
```ts
interface CartItem { id: number; name: string; price: number; qty: number; }

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly _items = signal<CartItem[]>(JSON.parse(localStorage.getItem('cart') ?? '[]'));

  readonly items = this._items.asReadonly();
  readonly count = computed(() => this._items().reduce((n, i) => n + i.qty, 0));
  readonly total = computed(() => this._items().reduce((s, i) => s + i.price * i.qty, 0));

  constructor() {
    effect(() => localStorage.setItem('cart', JSON.stringify(this._items())));
  }

  add(item: Omit<CartItem, 'qty'>) {
    this._items.update(list =>
      list.some(i => i.id === item.id)
        ? list.map(i => (i.id === item.id ? { ...i, qty: i.qty + 1 } : i))
        : [...list, { ...item, qty: 1 }]
    );
  }
  remove(id: number) { this._items.update(list => list.filter(i => i.id !== id)); }
  clear() { this._items.set([]); }
}
```
```html
<a routerLink="/cart">Cart ({{ cart.count() }}) - {{ cart.total() | currency }}</a>
```
```text
add({id:1, price:10}) twice, add({id:2, price:5}) -> count 3, total 25 (and saved after a page reload)
```
**Why it matters:** the note's version added a duplicate row for the same product. Here the quantity is increased, and the state change is always a new array, which suits OnPush.

### Example 5 — Global error handler that logs to the server without showing `alert`
The note's handler calls `alert`, which blocks the browser. A better handler logs quietly, avoids loops and shows a toast only for the user's own actions.
```ts
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private injector = inject(Injector);           // get services lazily to avoid circular dependencies

  handleError(error: unknown): void {
    const err = error instanceof Error ? error : new Error(String(error));
    console.error(err);

    const payload = JSON.stringify({
      message: err.message,
      stack: err.stack,
      url: location.href,
      time: new Date().toISOString(),
    });
    // sendBeacon never throws into the app and survives page unload
    navigator.sendBeacon('/api/logs/client', new Blob([payload], { type: 'application/json' }));

    this.injector.get(ToastService).show('Something went wrong. We have been notified.', 'error');
  }
}

// app.config.ts
providers: [{ provide: ErrorHandler, useClass: GlobalErrorHandler }]
```
```csharp
// API side
app.MapPost("/api/logs/client", (ClientLog log, ILogger<Program> logger) =>
{
    logger.LogError("Client error {Message} at {Url}\n{Stack}", log.Message, log.Url, log.Stack);
    return Results.Accepted();
}).AllowAnonymous().RequireRateLimiting("client-logs");

public record ClientLog(string Message, string? Stack, string? Url, DateTime Time);
```
> [!WARNING]
> `ErrorHandler` catches errors in templates, event handlers and promises. It does not catch HTTP errors that you handled yourself with `catchError`; those need an interceptor.

**Why it matters:** rate limiting the log endpoint stops a broken page from flooding your server with reports.

### Example 6 — Keep the payment secret on the server
The note says "move sensitive logic to the backend". Here is the flow: the browser sends only a token it received from the payment provider's JavaScript, and the API adds the secret key.
```ts
// Angular: no secret anywhere
pay(paymentMethodId: string, amount: number) {
  return this.http.post<{ status: string }>('/api/payments', { paymentMethodId, amount });
}
```
```csharp
// Program.cs
builder.Services.AddHttpClient("gateway", c =>
{
    c.BaseAddress = new Uri("https://api.payments.example.com/");
    c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
        "Bearer", builder.Configuration["Payments:SecretKey"]);   // from Key Vault or user-secrets
});

app.MapPost("/api/payments", async (PayRequest req, IHttpClientFactory f, ClaimsPrincipal user) =>
{
    if (req.Amount <= 0) return Results.BadRequest("Invalid amount");

    var client = f.CreateClient("gateway");
    var res = await client.PostAsJsonAsync("v1/charges", new
    {
        amount = (long)(req.Amount * 100),
        method = req.PaymentMethodId,
        customer = user.FindFirstValue(ClaimTypes.NameIdentifier)
    });
    return res.IsSuccessStatusCode ? Results.Ok(new { status = "paid" }) : Results.StatusCode(502);
}).RequireAuthorization();

public record PayRequest(string PaymentMethodId, decimal Amount);
```
**Why it matters:** the Angular bundle can be read by anyone, so only public keys belong there. The amount is also validated on the server, never trusted from the client.

### Practice
1. Turn the note's `*ngFor ... trackBy: trackById` into the new syntax.
   **Answer:** `@for (msg of messages; track msg.id) { <li>{{ msg.text }}</li> }`. No function is needed.
2. Add `shareReplay` to the settings call so that it unsubscribes from the source when nobody is subscribed.
   **Answer:** `this.http.get<Settings>('/api/settings').pipe(shareReplay({ bufferSize: 1, refCount: true }))`
3. How do you create a separate API URL for production without a code change in each service (modern CLI)?
   **Answer:** run `ng generate environments`, put `apiUrl` in `environment.ts` and `environment.development.ts`, and let `fileReplacements` (added to the development configuration) swap the file. Services always import `environment` from the same path.
<!-- examples:end -->
