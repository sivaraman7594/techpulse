<!-- part: Interview Q&A -->
# Angular set 17
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Modern Angular replaces older patterns: new control flow over structural directives, standalone components over NgModules, deferrable views over manual lazy loading, harnesses over raw TestBed queries and signals over subjects for local state.

```mermaid
flowchart LR
    O1["ngIf / ngFor"] --> N1["@if / @for"]
    O2["NgModules"] --> N2["Standalone components"]
    O3["Lazy routes only"] --> N3["@defer blocks"]
    O4["TestBed DOM queries"] --> N4["Component harnesses"]
    O5["Subject state"] --> N5["Signals"]
    O6["Scoped CSS only"] --> N6["CSS variables theming"]
```

### Key points
- **Control flow** `@if`, `@for` (with required `track`) and `@switch` are built into templates and faster.
- **Standalone** components import their own dependencies; no NgModule needed.
- **@defer** loads a template chunk on a trigger such as viewport, idle or interaction.
- **Component harnesses** test through a stable API rather than fragile CSS selectors.
- **Signals** give simple synchronous reactive state without subscriptions.
- **CSS variables** allow runtime theming that scoped CSS alone cannot.

### Quick example
```html
@if (user(); as u) {
  <p>Hello {{ u.name }}</p>
} @else {
  <p>Please log in</p>
}
@defer (on viewport) {
  <app-heavy-chart />
} @placeholder {
  <p>Chart loads when visible</p>
}
```

> [!TIP]
> `@for` requires a `track` expression; use a unique id, not the index, to avoid unnecessary DOM re-creation.
<!-- visual:end -->

Here are more advanced topics focusing on the **latest Angular features (v17+)** and professional development patterns that bridge the gap between "writing code" and "architecting an application."

---

### **1. Template Syntax: Structural Directives vs. New Control Flow**
**Scenario:** Conditionally showing content and looping through lists.

**Level 1: Basic (Classic Structural Directives)**
*   *Concept:* Using `*ngIf` and `*ngFor`.
*   *Drawback:* Requires importing `CommonModule`. Syntax can get messy with multiple directives (e.g., preventing "flash of content").

**Level 2: Advanced (New Built-in Control Flow - v17+)**
*   *Concept:* Angular's new syntax is faster, doesn't require imports, and offers better type safety.
*   *Code Comparison:*

**Old Way:**
```html
<div *ngIf="user; else noUser">
  Welcome, {{ user.name }}
</div>
<ng-template #noUser>
  <p>Please log in.</p>
</ng-template>

<ul>
  <li *ngFor="let item of items; trackBy: trackFn">{{ item.name }}</li>
</ul>
```

**New Way (Advanced):**
```html
<!-- Cleaner syntax, built-in 'else' and 'else if' -->
@if (user) {
  Welcome, {{ user.name }}
} @else {
  Please log in.
}

<!-- 'track' is mandatory for performance, not optional -->
@for (item of items; track item.id) {
  <li>{{ item.name }}</li>
} @empty {
  <p>No items found.</p>
}
```

---

### **2. Architecture: NgModules vs. Standalone Components**
**Scenario:** Organizing your application structure.

**Level 1: Basic (NgModule Based)**
*   *Concept:* You group components, services, and pipes into a Module (`AppModule`, `SharedModule`). You have to import modules to use directives like `*ngFor` or `HttpClient`.
*   *Drawback:* Boilerplate code; circular dependency issues; complex dependency injection tree.

**Level 2: Advanced (Standalone Components - v14+)**
*   *Concept:* Components are self-contained. They import their own dependencies directly. This is the **modern standard**.
*   *Code:*

```typescript
// user-card.component.ts
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common'; // Import specific modules needed

@Component({
  selector: 'app-user-card',
  standalone: true, // <-- Makes it independent
  imports: [CommonModule], // <-- Direct access to *ngFor, etc.
  template: `...`
})
export class UserCardComponent {}
```

**Bootstrapping the App (main.ts):**
```typescript
// No AppModule needed!
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app.component';
import { provideHttpClient } from '@angular/common/http';

bootstrapApplication(AppComponent, {
  providers: [
    provideHttpClient() // Providing services at root level
  ]
});
```

---

### **3. Performance: Lazy Loading vs. Deferrable Views**
**Scenario:** You have a heavy "Chart Component" or "Footer" at the bottom of the page. You don't want to download its code until the user needs it.

**Level 1: Basic (Lazy Loading Routes)**
*   *Concept:* Load a module only when the user clicks a link.
*   *Code:* `{ path: 'dashboard', loadChildren: () => import('./dashboard.module')... }`

**Level 2: Advanced (Deferrable Views `@defer` - v17+)**
*   *Scenario:* You want to lazy load a component *on the same page* (not a route). For example, a "Recommended Products" section lower down the page.
*   *Concept:* The browser skips downloading the JavaScript for this component until the user scrolls near it.

**Code:**
```html
<div class="main-content">
  <h1>Main Article</h1>
  <p>Loads immediately...</p>
</div>

<!-- This component code and its dependencies are deferred -->
@defer (on viewport) {
  <app-recommended-products />
} @placeholder {
  <!-- Shown while loading -->
  <div class="skeleton-loader">Loading recommendations...</div>
}
```
**Benefits:** Massive reduction in initial bundle size and JavaScript execution time.

---

### **4. Testing: TestBed vs. Component Harnesses**
**Scenario:** Testing a component with a date picker or a complex button interaction.

**Level 1: Basic (TestBed & Manual DebugElement)**
*   *Concept:* You query the DOM using CSS selectors (`fixture.debugElement.query(By.css('.btn'))`). You trigger events manually.
*   *Drawback:* Brittle. If you change the CSS class `.btn` to `.submit-btn`, your test breaks.

**Level 2: Advanced (Component Harnesses)**
*   *Concept:* You create a "Harness" class that acts as an API for your component. Tests interact with the Harness, not the raw DOM. This is how Angular Material tests itself.

**Code:**
```typescript
// 1. Create the Harness
class ButtonHarness extends ComponentHarness {
  static hostSelector = 'app-button'; // The component selector

  // Get the internal button element
  async getButtonText(): Promise<string> {
    const button = await this.locatorFor('button')();
    return button.text();
  }

  async click(): Promise<void> {
    const button = await this.locatorFor('button')();
    await button.click();
  }
}

// 2. Use in Test
it('should toggle status on click', async () => {
  // Setup loader
  const loader = TestbedHarnessEnvironment.loader(fixture);
  
  // Get the harness (like a puppet)
  const harness = await loader.getHarness(ButtonHarness);
  
  // Interact via methods (Abstracted implementation)
  await harness.click();
  
  expect(component.status).toBe(true);
});
```

---

### **5. RxJS: Subject vs. Signal (State Management Evolution)**
**Scenario:** Sharing state between components.

**Level 1: Basic (RxJS Subject)**
*   *Concept:* Use `BehaviorSubject` to hold state. You must use `async` pipe or manual subscriptions.
*   *Code:* `this.data$.subscribe(...)`

**Level 2: Advanced (Signals - The Modern Way)**
*   *Concept:* Signals are a reactivity primitive. They are synchronous (no `subscribe`), auto-track dependencies, and granular (update only the exact text node that changed, not the whole component tree).

**Code:**
```typescript
// Service
@Injectable({ providedIn: 'root' })
export class CartService {
  // Writable Signal
  cartCount = signal(0);

  // Computed Signal (Auto-updates when cartCount changes)
  doubleCount = computed(() => this.cartCount() * 2);

  add() {
    this.cartCount.update(v => v + 1);
  }
}

// Component
export class HeaderComponent {
  cartCount = this.cartService.cartCount; // Direct reference (synchronous)

  constructor(private cartService: CartService) {}
}
```
```html
<!-- No async pipe needed! -->
<span>Cart: {{ cartCount() }}</span>
```

---

### **6. Styling: CSS Scoped vs. CSS Variables (Theming)**
**Scenario:** Building a Dark Mode toggle or a White-Label app (changing branding for different clients).

**Level 1: Basic (Scoped CSS)**
*   *Concept:* You define styles in `component.css`. They apply only to that component.
*   *Limitation:* Hard to change values dynamically based on user settings.

**Level 2: Advanced (CSS Custom Properties + HMR)**
*   *Concept:* You define variables in `styles.scss` (global) or `:host`. Angular updates these variables at runtime, and the browser re-renders styles instantly.

**Code:**
```scss
// styles.scss (Global Theme)
:root {
  --primary-color: #3498db;
  --text-color: #333;
}

[data-theme="dark"] {
  --primary-color: #e74c3c;
  --text-color: #fff;
}
```

**Component Style:**
```scss
.button {
  background-color: var(--primary-color); // Uses the variable
  color: var(--text-color);
}
```

**TypeScript Logic:**
```typescript
toggleTheme() {
  const body = document.body;
  if (body.getAttribute('data-theme') === 'dark') {
    body.setAttribute('data-theme', 'light');
  } else {
    body.setAttribute('data-theme', 'dark');
  }
}
```
