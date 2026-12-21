<!-- part: Modern Angular, State & Architecture -->
# Angular Interview Set 23 — Named Outlets, Input Masking, Hydration & SignalStore
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Advanced architecture topics: named router outlets, input mask directives, fixing SSR hydration mismatches, micro-frontends with Module Federation and SignalStore for state.

```mermaid
flowchart LR
    A["Angular set 23"] --> B["Named outlets"]
    A --> C["Input mask directive"]
    A --> D["Hydration mismatch"]
    A --> E["Module Federation"]
    A --> F["SignalStore"]
    E --> E1["Host loads remote at runtime"]
    D --> D1["Server HTML must equal client DOM"]
```

### Key points
- **Named outlets** render independent routes side by side, such as a main area and a chat panel.
- **Mask directive** formats input (phone, card) via a `HostListener` on the input event.
- **Hydration mismatch** happens when server-rendered HTML differs from what the client builds; avoid direct DOM access and browser-only values during render.
- **Module Federation** lets a host app load separately deployed remotes at runtime.
- **SignalStore** (NgRx) offers lightweight signal-based state with `withState`, `withComputed`, `withMethods`.

### Quick example
```typescript
export const CounterStore = signalStore(
  { providedIn: 'root' },
  withState({ count: 0 }),
  withMethods(store => ({
    inc: () => patchState(store, { count: store.count() + 1 })
  }))
);
// store.inc(); store.count() -> 1
```

> [!TIP]
> For hydration errors, check for `window`, `Date.now()` or random values used during server render, and use `afterNextRender` for browser-only code.
<!-- visual:end -->

Here are more advanced Angular topics covering **Complex Routing**, **Input Masking**, **SSR Debugging**, **Micro-Frontends**, and **Modern State Management**.

---

### **1. Routing: Named Outlets (Auxiliary Routes)**
**Scenario:** You have a standard application layout. However, you want a "Chat Widget" or "Help Panel" to slide out from the right side. This panel should have its own URL (e.g., `/chat`) so users can bookmark it, but it shouldn't replace the main content.

**Level 1: Basic (Single Router Outlet)**
*   *Concept:* One `<router-outlet>` in `app.component.html`. Navigation replaces the whole view.

**Level 2: Advanced (Named Outlets)**
*   *Concept:* You can have multiple outlets active simultaneously. The main content loads in the primary outlet, the chat loads in a secondary "auxiliary" outlet.

**Code:**

**1. Template (App Component):**
```html
<!-- Main Content -->
<router-outlet></router-outlet>

<!-- Secondary/Auxiliary Outlet for Chat -->
<router-outlet name="chat"></router-outlet>
```

**2. Routing Configuration:**
```typescript
const routes: Routes = [
  // Standard Route
  { path: 'home', component: HomeComponent },
  
  // Auxiliary Route: Loads ChatComponent into the 'chat' outlet
  // This route is active regardless of what the primary route is
  { 
    path: 'chat', 
    component: ChatComponent, 
    outlet: 'chat' 
  }
];
```

**3. Navigation Link:**
```html
<!-- Standard link -->
<a routerLink="/home">Home</a>

<!-- Link to open chat in the named outlet -->
<a [routerLink]="[{ outlets: { chat: ['chat'] } }]">Open Chat</a>

<!-- Link to close chat -->
<a [routerLink]="[{ outlets: { chat: null } }]">Close Chat</a>
```
*Result:* The URL becomes `localhost:4200/home(chat:chat)`. The main view stays on Home, while the Chat component loads in the side panel.

---

### **2. Forms: Real-Time Input Masking Directive**
**Scenario:** A user types a phone number: `1234567890`. You want it to automatically format as `(123) 456-7890` while they type, but you want the underlying `ngModel` value to remain just numbers (raw value).

**Level 1: Basic (Parsing on Submit)**
*   *Concept:* Let user type whatever, clean it up in the component `onSubmit()`.
*   *Problem:* User experience is poor; they don't see the format.

**Level 2: Advanced (Custom ControlValueAccessor)**
*   *Concept:* Create a directive that sits between the input element and the Angular Form. It intercepts writes (to format UI) and changes (to parse data).

**Code:**
```typescript
import { Directive, ElementRef, HostListener, forwardRef } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

@Directive({
  selector: '[appPhoneMask]',
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => PhoneMaskDirective),
    multi: true
  }]
})
export class PhoneMaskDirective implements ControlValueAccessor {
  
  onChange = (val: string) => {};
  onTouched = () => {};

  constructor(private el: ElementRef) {}

  // 1. Write value to the UI (Model -> View)
  writeValue(value: string): void {
    // Format it for display
    this.el.nativeElement.value = this.formatPhone(value);
  }

  // 2. Register change handler
  registerOnChange(fn: any): void {
    this.onChange = fn;
  }

  // 3. Register touch handler
  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  // 4. Listen to input events (View -> Model)
  @HostListener('input', ['$event.target.value'])
  onInput(value: string) {
    // Strip non-digits for the model
    const cleanValue = value.replace(/\D/g, '');
    
    // Pass the CLEAN value to the Angular Form
    this.onChange(cleanValue);
  }

  private formatPhone(val: string): string {
    if (!val) return '';
    const cleaned = ('' + val).replace(/\D/g, '');
    const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);
    if (match) {
      return `(${match[1]}) ${match[2]}-${match[3]}`;
    }
    return val;
  }
}
```

---

### **3. SSR Debugging: Hydration Mismatch Errors**
**Scenario:** You enabled Server-Side Rendering (SSR). The page loads, but the Angular app crashes in the browser console with: *"Hydration node mismatch"*.

**Deep Dive Explanation:**
Angular SSR renders HTML on the server. When the client loads, Angular "hydrates" the DOM, attaching event listeners. If the HTML generated on the server differs even slightly from what the client generates, Angular crashes.
*   **Common Cause:** Using `Date.now()` or `Math.random()` in the component template or constructor.

**Level 1: Basic (Disabling SSR)**
*   *Concept:* Only use CSR (Client Side Rendering).

**Level 2: Advanced (Fixing the Root Cause)**
*   *Concept:* Ensure deterministic rendering. Pass dates/data from the server to the client using `TransferState`.

**Code (The Problem):**
```typescript
// BAD: Server time and Client time are different
constructor() {
  this.now = new Date(); 
}
// Template: {{ now }} -> Mismatch!
```

**Code (The Solution):**
```typescript
import { TransferState, makeStateKey } from '@angular/platform-browser';
import { isPlatformServer } from '@angular/common';

const TIME_KEY = makeStateKey<string>('serverTime');

export class ClockComponent {
  time = '';

  constructor(
    private state: TransferState,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    if (isPlatformServer(this.platformId)) {
      // SERVER: Set time
      this.time = new Date().toISOString();
      this.state.set(TIME_KEY, this.time);
    } else {
      // CLIENT: Get time from server
      this.time = this.state.get(TIME_KEY, 'Loading...');
    }
  }
}
```

---

### **4. Micro-Frontends: Module Federation (Webpack 5)**
**Scenario:** You have a massive "Shell" app, but specific teams own the "Payments" or "User Profile" modules. You want to load these modules from completely different servers/bundles at runtime.

**Level 1: Basic (Lazy Loading)**
*   *Concept:* `loadChildren: () => import('./payments.module')`. The code is in the same repository.

**Level 2: Advanced (Module Federation)**
*   *Concept:* The "Shell" app knows nothing about the code of "Payments". It loads the JavaScript bundle from a different URL (CDN) at runtime.

**Configuration (webpack.config.js in Shell):**
```javascript
const ModuleFederationPlugin = require("webpack/lib/container/ModuleFederationPlugin");

module.exports = {
  plugins: [
    new ModuleFederationPlugin({
      name: "shell",
      // The Shell doesn't expose anything (or maybe exposes Auth)
      remotes: {
        // "payments" is the name of the remote app
        // "http://localhost:3000/remoteEntry.js" is where the other app is hosted
        payments: "payments@http://localhost:3000/remoteEntry.js",
      },
      shared: ["@angular/core", "@angular/common", "@angular/router"]
    })
  ]
};
```

**Routing in Shell:**
```typescript
{
  path: 'payments',
  loadChildren: () => 
    // Loading a module named 'PaymentsModule' from the 'payments' remote defined above
    import('payments/PaymentsModule').then(m => m.PaymentsModule)
}
```
*Note:* TypeScript will complain about `import('payments/...')` because the file doesn't exist locally. You must declare a types definition file `decl.d.ts`.

---

### **5. Modern State Management: SignalStore (NGXS/Akita alternative)**
**Scenario:** You want global state management (like Redux/NgRx) but find the boilerplate (Actions, Reducers, Effects) too heavy.

**Level 1: Basic (Service with Subject)**
*   *Concept:* Manually managing `BehaviorSubject` and `combineLatest`.

**Level 2: Advanced (SignalStore - The Modern Pattern)**
*   *Concept:* Using Angular Signals with a standardized Store pattern. Libraries like `@ngrx/signals` make this trivial.

**Code (Using @ngrx/signals style):**
```typescript
import { signalStore, withState, withComputed, withMethods, patchState } from '@ngrx/signals';

// 1. Define Store in one place
export const CounterStore = signalStore(
  // State
  withState({ count: 0 }),
  
  // Computed (Selectors)
  withComputed(({ count }) => ({
    doubleCount: computed(() => count() * 2),
  })),
  
  // Methods (Reducers/Actions)
  withMethods((store) => ({
    increment() {
      patchState(store, { count: store.count() + 1 });
    },
    decrement() {
      patchState(store, { count: store.count() - 1 });
    }
  }))
);

// 2. Inject in Component
@Component({ ... })
export class MyComponent {
  store = inject(CounterStore);
}

// 3. Usage in Template
// {{ store.count() }}
// {{ store.doubleCount() }}
// <button (click)="store.increment()">+</button>
```

<!-- examples:start -->
## More examples & practice

These examples make the note's advanced topics concrete: standalone named outlets with programmatic navigation, a complete masked input, hydration-safe browser code, a federated remote and a SignalStore that loads data.

### Example 1 — Named outlet with standalone routes, navigation from code, and a close button
The note shows links only. Here the chat panel is opened and closed from TypeScript, and the panel closes itself.
```ts
// app.routes.ts
export const routes: Routes = [
  { path: 'home', component: HomeComponent },
  { path: 'orders', component: OrdersComponent },
  { path: 'chat', component: ChatComponent, outlet: 'chat' },
  { path: '', pathMatch: 'full', redirectTo: 'home' },
];

// app.component.ts
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink],
  template: `
    <nav><a routerLink="/home">Home</a> <a routerLink="/orders">Orders</a></nav>
    <router-outlet />
    <router-outlet name="chat" />
  `,
})
export class AppComponent {}

// chat.component.ts
@Component({
  selector: 'app-chat',
  standalone: true,
  template: `<aside>Chat <button (click)="close()">x</button></aside>`,
})
export class ChatComponent {
  private router = inject(Router);

  close() {
    // null removes the secondary route, the primary route is not touched
    this.router.navigate([{ outlets: { chat: null } }]);
  }
}

// open from any component
openChat() {
  this.router.navigate([{ outlets: { chat: ['chat'] } }]);
}
```
```text
Click "Orders"  -> /orders
openChat()      -> /orders(chat:chat)     main view stays on Orders
close()         -> /orders
```
> [!TIP]
> Add `queryParamsHandling: 'preserve'` or relative navigation if the page uses query parameters, because navigating with only `outlets` can drop them.

**Why it matters:** the chat state is part of the URL, so the browser Back button and a shared link restore the panel.

### Example 2 — Phone mask as a standalone directive with the cursor and disabled state handled
The note's directive formats only a full 10-digit number and never updates the screen while typing. This version formats as you type and supports `setDisabledState`.
```ts
import { Directive, ElementRef, HostListener, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

@Directive({
  selector: 'input[appPhoneMask]',
  standalone: true,
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => PhoneMaskDirective),
    multi: true,
  }],
})
export class PhoneMaskDirective implements ControlValueAccessor {
  private el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private onChange: (v: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(raw: string | null): void {
    this.el.value = this.format(raw ?? '');
  }
  registerOnChange(fn: (v: string) => void) { this.onChange = fn; }
  registerOnTouched(fn: () => void) { this.onTouched = fn; }
  setDisabledState(disabled: boolean) { this.el.disabled = disabled; }

  @HostListener('input')
  onInput() {
    const digits = this.el.value.replace(/\D/g, '').slice(0, 10);
    this.el.value = this.format(digits);   // show the mask while typing
    this.onChange(digits);                 // model gets digits only
  }

  @HostListener('blur')
  onBlur() { this.onTouched(); }

  private format(d: string): string {
    if (d.length <= 3) return d;
    if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
    return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  }
}
```
```html
<input appPhoneMask [formControl]="phone" placeholder="(123) 456-7890" />
<p>Model value: {{ phone.value }}</p>
```
```text
User types 1234567890
Input shows:  (123) 456-7890
Model value:  1234567890
```
**Why it matters:** the form stores clean data for the API, while the user sees a readable format. `Validators.pattern(/^\d{10}$/)` then works on the raw value.

### Example 3 — Hydration-safe browser code with `afterNextRender` and HTTP transfer cache
The note fixes the time value with `TransferState`. For HTTP data, Angular does that for you, and for browser-only code there is `afterNextRender`.
```ts
// app.config.ts
import { provideClientHydration, withHttpTransferCacheOptions } from '@angular/platform-browser';

providers: [
  provideHttpClient(withFetch()),
  provideClientHydration(withHttpTransferCacheOptions({ includePostRequests: false })),
]

// clock.component.ts
import { Component, afterNextRender, signal } from '@angular/core';

@Component({
  selector: 'app-clock',
  standalone: true,
  template: `<p>Server renders: {{ time() }}</p>`,
})
export class ClockComponent {
  time = signal('--:--:--');           // same on server and in the first client render

  constructor() {
    afterNextRender(() => {            // runs in the browser only
      const tick = () => this.time.set(new Date().toLocaleTimeString());
      tick();
      setInterval(tick, 1000);
    });
  }
}

// A third-party widget that touches the DOM: skip hydration for it
// <app-map ngSkipHydration />
```
```text
Server HTML:  <p>Server renders: --:--:--</p>
Client first render: same text -> hydration succeeds
After render:  <p>Server renders: 14:03:22</p>
```
> [!WARNING]
> Do not use `window`, `document`, `localStorage` or `Math.random()` directly in a constructor or template that also runs on the server. Use `afterNextRender`, `isPlatformBrowser`, or the `DOCUMENT` token.

**Why it matters:** `HttpClient` GET responses fetched on the server are sent to the browser inside the page, so the client does not repeat the call and the content matches.

### Example 4 — Module Federation: the remote side, the host route and the type declaration
The note shows only the host config. The remote must expose what the host imports, and TypeScript needs a declaration.
```javascript
// payments/webpack.config.js  (the remote app, served on port 3000)
const ModuleFederationPlugin = require('webpack/lib/container/ModuleFederationPlugin');

module.exports = {
  output: { uniqueName: 'payments', publicPath: 'auto' },
  plugins: [
    new ModuleFederationPlugin({
      name: 'payments',
      filename: 'remoteEntry.js',
      exposes: {
        './Routes': './src/app/payments/payments.routes.ts',
      },
      shared: {
        '@angular/core': { singleton: true, strictVersion: true },
        '@angular/common': { singleton: true, strictVersion: true },
        '@angular/router': { singleton: true, strictVersion: true },
      },
    }),
  ],
};
```
```ts
// payments/src/app/payments/payments.routes.ts
export const PAYMENTS_ROUTES: Routes = [
  { path: '', component: PaymentsHomeComponent },
  { path: 'history', component: HistoryComponent },
];

// shell/src/decl.d.ts
declare module 'payments/Routes';

// shell routes
{
  path: 'payments',
  loadChildren: () => import('payments/Routes').then(m => m.PAYMENTS_ROUTES),
}
```
> [!IMPORTANT]
> Shared Angular libraries must be `singleton`. Two copies of `@angular/core` in one page break dependency injection. In new projects, also look at Native Federation, which gives the same idea without webpack.

**Why it matters:** the Payments team can deploy a new `remoteEntry.js` without rebuilding the shell, as long as the exposed route file keeps the same contract.

### Example 5 — SignalStore that loads data, with computed values and a loading flag
The note's counter is trivial. Here is a realistic store for a product list with an HTTP call through `rxMethod`.
```ts
import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { pipe, switchMap, tap } from 'rxjs';

interface Product { id: number; name: string; price: number; }
interface ProductState { items: Product[]; loading: boolean; error: string | null; filter: string; }

export const ProductStore = signalStore(
  { providedIn: 'root' },
  withState<ProductState>({ items: [], loading: false, error: null, filter: '' }),

  withComputed(({ items, filter }) => ({
    visible: computed(() =>
      items().filter(p => p.name.toLowerCase().includes(filter().toLowerCase()))
    ),
    total: computed(() => items().reduce((s, p) => s + p.price, 0)),
  })),

  withMethods((store, http = inject(HttpClient)) => ({
    setFilter(filter: string) { patchState(store, { filter }); },
    load: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { loading: true, error: null })),
        switchMap(() =>
          http.get<Product[]>('/api/products').pipe(
            tapResponse({
              next: items => patchState(store, { items, loading: false }),
              error: () => patchState(store, { loading: false, error: 'Could not load products' }),
            }),
          ),
        ),
      ),
    ),
  })),

  withHooks({ onInit: store => store.load() }),   // loads when the store is first created
);
```
```html
<input (input)="store.setFilter($any($event.target).value)" placeholder="Search" />
@if (store.loading()) { <p>Loading...</p> }
@for (p of store.visible(); track p.id) { <li>{{ p.name }} - {{ p.price }}</li> }
<p>Total: {{ store.total() }}</p>
```
**Why it matters:** state, derived values and side effects live in one declared place, and components only read signals and call methods.

### Practice
1. How do you navigate to `/home` and open the chat outlet in one navigation?
   **Answer:** `this.router.navigate(['/home', { outlets: { chat: ['chat'] } }])` gives `/home(chat:chat)`. Or navigate with `[{ outlets: { primary: ['home'], chat: ['chat'] } }]`.
2. Why is `Date.now()` in a template a hydration risk but a signal set inside `afterNextRender` is not?
   **Answer:** the template value is computed twice (server then client) and differs. `afterNextRender` runs only in the browser after hydration, so the first render of both sides is the same.
3. Add a `clearFilter()` method to the SignalStore in Example 5.
   **Answer:** `clearFilter() { patchState(store, { filter: '' }); }` inside `withMethods`.
<!-- examples:end -->
