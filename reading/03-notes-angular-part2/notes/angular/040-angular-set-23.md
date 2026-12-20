<!-- part: Interview Q&A -->
# Angular Set 23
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
