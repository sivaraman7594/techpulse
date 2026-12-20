<!-- part: Interview Q&A -->
# Performance & Optimization and Architecture & Best Practices questions.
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
