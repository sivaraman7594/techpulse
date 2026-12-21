<!-- part: Interview Question Banks -->
# Angular Interview Set 24 — Basic, Moderate & Senior Topics by Level
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Questions grouped in three levels: Basic (foundation), Moderate (professional development) and Senior (architecture and optimisation). Know the basics cold, then show trade-off thinking at senior level.

```mermaid
flowchart LR
    L1["Level 1: Basic"] --> L2["Level 2: Moderate"] --> L3["Level 3: Senior"]
    L1 --> T1["Components, binding, directives"]
    L2 --> T2["Services, forms, HTTP, routing"]
    L3 --> T3["Architecture, performance"]
```

### Key points
- **Basic** covers components, data binding, directives and modules.
- **Moderate** covers services, DI, forms, HTTP and routing.
- **Senior** covers architecture, change detection and performance tuning.
- **Answer pattern**: definition, small example, then the trade-off.
- **Prefer modern APIs**: standalone components, signals, functional guards.

### Quick example
```typescript
@Component({
  selector: 'app-hello',
  standalone: true,
  template: `<h1>Hello {{ name() }}</h1>`
})
export class Hello { name = signal('Angular'); }
// renders: Hello Angular
```

> [!TIP]
> In Angular 19+ components are standalone by default, so `standalone: true` is optional there.
<!-- visual:end -->

Here is a curated list of Angular topics categorized by difficulty level, focusing on concepts that bridge the gap between learning the framework and architecting enterprise applications.

---

### **Level 1: Basic (The Foundation)**

These are the absolute essentials every Angular developer must know.

#### **1. String Interpolation vs. Property Binding**
**Scenario:** You want to display a name and disable a button.
*   **Interpolation `{{ }}`:** Used for displaying text content.
    ```html
    <h1>{{ title }}</h1>
    ```
*   **Property Binding `[ ]`:** Used to set HTML properties or attributes dynamically.
    ```html
    <!-- Disables button if isDisabled is true -->
    <button [disabled]="isDisabled">Save</button>
    
    <!-- Sets the image source -->
    <img [src]="imageUrl">
    ```

#### **2. Event Binding**
**Scenario:** Reacting to user clicks or inputs.
*   **Concept:** Use `( )` to listen to DOM events.
    ```html
    <button (click)="onSave()">Save</button>
    <input (input)="onInputChange($event)">
    ```

#### **3. Two-Way Binding (`[(ngModel)]`)**
**Scenario:** You have a form input. When the user types, you want the component variable to update *and* if the variable changes in code, the input should update.
*   **Concept:** It combines Property Binding `[ ]` and Event Binding `( )`. It requires `FormsModule`.
    ```html
    <input [(ngModel)]="userName">
    <p>Hello, {{ userName }}</p>
    ```

---

### **Level 2: Moderate (Professional Development)**

These topics differentiate a beginner from a productive team member.

#### **1. `*ngIf` with `else` (Template Management)**
**Scenario:** You want to show a "Loading..." spinner while data fetches, and the actual content once loaded.
**Explanation:** `*ngIf` can accept an `else` clause that points to a `ng-template` block.
```html
<div *ngIf="user; else noUser">
  Welcome back, {{ user.name }}!
</div>

<ng-template #noUser>
  <p>Please log in...</p>
</ng-template>
```

#### **2. `ng-container` (The Virtual Wrapper)**
**Scenario:** You need to apply `*ngIf` and `*ngFor` on the same element. Angular doesn't allow two structural directives on one element. Wrapping it in a `div` breaks your CSS (e.g., Flexbox).
**Solution:** `ng-container` groups elements without rendering a real DOM tag.
```html
<!-- No extra div is rendered in the browser -->
<div class="list">
  <ng-container *ngFor="let item of items">
    <div class="item" *ngIf="item.isActive">
      {{ item.name }}
    </div>
  </ng-container>
</div>
```

#### **3. The Safe Navigation Operator (`?.`)**
**Scenario:** You display `user.address.city`. The `user` object is null initially because the API hasn't returned yet. The app crashes with "Cannot read property 'address' of undefined".
**Solution:** Use `?.` to short-circuit the path if null.
```html
<!-- Renders nothing if user or address is null, instead of crashing -->
<p>{{ user?.address?.city }}</p>
```

---

### **Level 3: Senior (Architecture & Optimization)**

These topics are for Tech Leads and Architects focusing on performance, maintainability, and scalability.

#### **1. `ChangeDetectorRef` (Manual Control)**
**Scenario:** You are using a heavy charting library or running an infinite loop in the background. You want to update the UI *only* when you decide, completely bypassing Angular's automatic checking to save CPU.
**Concept:** Inject `ChangeDetectorRef` and detach from the tree. You then manually trigger updates.

```typescript
import { Component, ChangeDetectorRef, OnInit } from '@angular/core';

@Component({...})
export class HeavyComponent implements OnInit {
  constructor(private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    // 1. Detach this component from automatic checking
    this.cdr.detach();

    // Simulate heavy processing
    setInterval(() => {
      this.data = Math.random();
      
      // 2. Manually tell Angular to check this component NOW
      this.cdr.detectChanges(); 
    }, 1000);
  }
}
```

#### **2. `ngDoCheck` and `KeyValueDiffers` (Micro-Optimization)**
**Scenario:** You have a large list of items. You need to detect when *one specific item* inside the list changes (e.g., status change). Standard `ngOnChanges` won't fire because the list *reference* didn't change.
**Solution:** Use `KeyValueDiffers` to create a custom differ that tracks changes inside collections.

```typescript
import { Component, DoCheck, KeyValueDiffers, KeyValueDiffer } from '@angular/core';

export class OrderListComponent implements DoCheck {
  differ: KeyValueDiffer<string, any>;

  constructor(private differs: KeyValueDiffers) {
    // Create a differ to track this object
    this.differ = this.differs.find({}).create();
  }

  ngDoCheck() {
    // Check for changes in the orders object
    const changes = this.differ.diff(this.orders);

    if (changes) {
      changes.forEachChangedItem(item => {
        console.log(`Item ${item.key} changed. Old: ${item.oldValue}, New: ${item.currentValue}`);
        // Trigger specific logic for just this item update
      });
    }
  }
}
```

#### **3. Custom Structural Directives (The `*` Syntax)**
**Scenario:** You repeatedly use a pattern like `<div *ngIf="hasPermission('admin')">`. You want to simplify it to `<div *appRole="'admin'">`.
**Deep Dive:** Structural directives use a micro-syntax (`*appRole="value"`). Angular desugars this into a `<ng-template>`.

```typescript
import { Directive, Input, TemplateRef, ViewContainerRef } from '@angular/core';

@Directive({
  selector: '[appRole]'
})
export class RoleDirective {
  constructor(
    private templateRef: TemplateRef<any>,
    private vcr: ViewContainerRef
  ) {}

  @Input() set appRole(role: string) {
    // Clear previous view
    this.vcr.clear();

    // Check permission (pseudo-code)
    if (this.authService.hasRole(role)) {
      // Create the view (render the element)
      this.vcr.createEmbeddedView(this.templateRef);
    }
  }
}
```

#### **4. Dependency Injection: `providedIn` Scope Management**
**Scenario:** You have a `DialogService`. You want it to be a singleton for the *entire app* EXCEPT for a specific "Admin Dashboard" where you need a fresh instance for every visit.
**Solution:** Control the scope of the provider.
*   **Global Singleton:** `@Injectable({ providedIn: 'root' })`
*   **Module Scoped:** `@Injectable({ providedIn: AdminModule })` (One instance shared by all components in AdminModule).
*   **Component Scoped:** Add to component's `providers: []`. (New instance every time this specific component is created).

```typescript
// This service is available globally but tree-shakable
@Injectable({ providedIn: 'root' })
export class GlobalService {}

// This service is only instantiated when AdminModule loads
@Injectable({ providedIn: AdminModule })
export class AdminScopedService {}
```

<!-- examples:start -->
## More examples & practice

The note lists topics at three levels, many with only a short snippet. These examples show them as complete, modern code: signal two-way binding, new control flow with safe navigation, OnPush with `markForCheck`, a signal-driven structural directive, and provider scopes in standalone Angular.

### Example 1 — Two-way binding with `ngModel` and with a signal `model()`
The note shows `[(ngModel)]` only. In Angular 17.2+ a child component can expose its own two-way property with `model()`, which is what `[(...)]` really is: an input plus an output named `...Change`.
```ts
import { Component, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-rating',
  standalone: true,
  template: `
    @for (star of [1, 2, 3, 4, 5]; track star) {
      <button [class.on]="star <= value()" (click)="value.set(star)">*</button>
    }
  `,
})
export class RatingComponent {
  value = model(0);          // input + valueChange output in one line
}

@Component({
  selector: 'app-review',
  standalone: true,
  imports: [FormsModule, RatingComponent],
  template: `
    <input [(ngModel)]="userName" placeholder="Name" />
    <app-rating [(value)]="stars" />
    <p>{{ userName }} gave {{ stars() }} stars</p>
  `,
})
export class ReviewComponent {
  userName = '';
  stars = signal(3);         // a signal can be bound with [( )] directly
}
```
```text
Click the 4th star -> "Ann gave 4 stars"   (parent signal updated by the child)
```
**Why it matters:** `[(x)]` is just sugar for `[x]="..." (xChange)="..."`. Knowing that explains how to build your own two-way bindings.

### Example 2 — `@if`, `@for` and `@let` replace `ngIf else`, `ng-container` and `?.` chains
The note's three Level 2 topics all have a cleaner form in Angular 17/18.
```ts
@Component({
  selector: 'app-user-card',
  standalone: true,
  template: `
    @if (user(); as u) {
      @let city = u.address?.city ?? 'Unknown city';
      <h2>Welcome back, {{ u.name }}!</h2>
      <p>{{ city }}</p>
    } @else {
      <p>Please log in...</p>
    }

    <div class="list">
      @for (item of items(); track item.id) {
        @if (item.isActive) {
          <div class="item">{{ item.name }}</div>
        }
      }
    </div>
  `,
})
export class UserCardComponent {
  user = input<{ name: string; address?: { city?: string } } | null>(null);
  items = input<{ id: number; name: string; isActive: boolean }[]>([]);
}
```
```text
user = null                                  -> "Please log in..."
user = { name: 'Ann' }                       -> "Welcome back, Ann!" + "Unknown city"
user = { name: 'Raj', address: {city:'Pune'} } -> "Welcome back, Raj!" + "Pune"
```
**Why it matters:** `@if` and `@for` are blocks, not directives, so you can nest them without `ng-container`, and no extra DOM element appears. `@let` avoids repeating long paths.

### Example 3 — OnPush with `markForCheck`, and when `detach` is really useful
The note jumps to `detach()`. In practice OnPush plus `markForCheck` solves most cases. Use `detach` only when you want full manual control.
```ts
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';

@Component({
  selector: 'app-ticker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p>Price: {{ price }}</p>`,
})
export class TickerComponent implements OnInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  price = 0;
  private timer?: number;

  ngOnInit() {
    // Plain callback (not a signal, not an event in this template):
    // OnPush will not re-render by itself.
    this.timer = window.setInterval(() => {
      this.price = Math.round(Math.random() * 100);
      this.cdr.markForCheck();            // mark this component and its parents as dirty
    }, 1000);
  }
  ngOnDestroy() { clearInterval(this.timer); }
}

@Component({ selector: 'app-heavy', standalone: true, template: `{{ data }}` })
export class HeavyComponent implements OnInit {
  private cdr = inject(ChangeDetectorRef);
  data = 0;

  ngOnInit() {
    this.cdr.detach();                     // never checked automatically
    setInterval(() => { this.data++; this.cdr.detectChanges(); }, 1000);
  }
}
```
| Method | What it does |
|---|---|
| `markForCheck()` | Marks the view for the next normal change detection run |
| `detectChanges()` | Checks this view and its children right now |
| `detach()` / `reattach()` | Removes or adds the view in the automatic check tree |

> [!TIP]
> If `price` was a `signal`, you would not need `markForCheck` at all, because reading a signal in the template marks the view automatically.

**Why it matters:** with OnPush the usual bug is "my data changed but the screen did not", and `markForCheck` or a signal is the fix.

### Example 4 — Structural directive `*appRole` with `inject()` and signal input
The note's version uses constructor injection and an undefined `authService`. Here is a complete, current one.
```ts
import { Directive, TemplateRef, ViewContainerRef, effect, inject, input } from '@angular/core';

@Directive({
  selector: '[appRole]',
  standalone: true,
})
export class RoleDirective {
  private templateRef = inject(TemplateRef<unknown>);
  private vcr = inject(ViewContainerRef);
  private auth = inject(AuthService);

  appRole = input.required<string>();

  constructor() {
    effect(() => {
      this.vcr.clear();
      if (this.auth.hasRole(this.appRole())) {
        this.vcr.createEmbeddedView(this.templateRef);
      }
    });
  }
}
```
```html
<button *appRole="'admin'">Delete all</button>
<!-- Angular turns it into: <ng-template [appRole]="'admin'"><button>...</button></ng-template> -->
```
```text
Admin user   -> button rendered
Normal user  -> nothing rendered (not hidden by CSS, not in the DOM)
```
> [!WARNING]
> Hiding a button is only UI. The server must still check the role on every request.

**Why it matters:** the directive re-checks when the input changes, and the element does not exist in the DOM for users without the role.

### Example 5 — Provider scopes: root, route and component
The note uses `providedIn: AdminModule`, which is the NgModule way. With standalone code you give a route its own injector with `providers`, and a component its own instance with `providers`.
```ts
@Injectable()   // no providedIn: scope is decided by where it is provided
export class DialogService {
  readonly id = Math.floor(Math.random() * 1000);
  opened = 0;
}

// 1) Route scope: one instance for everything under /admin, created when the route loads
export const routes: Routes = [
  {
    path: 'admin',
    providers: [DialogService],
    children: [
      { path: 'users', component: AdminUsersComponent },
      { path: 'roles', component: AdminRolesComponent },
    ],
  },
  { path: 'home', component: HomeComponent },
];

// 2) Component scope: a new instance for every component instance
@Component({
  selector: 'app-panel',
  standalone: true,
  providers: [DialogService],
  template: `Panel dialog id: {{ dialogs.id }}`,
})
export class PanelComponent {
  dialogs = inject(DialogService);
}
```
```html
<app-panel /> <app-panel />
```
```text
Panel dialog id: 417
Panel dialog id: 902      <- different instances
```
**Why it matters:** the same service class can be a singleton, per-feature or per-component, only by choosing where it is provided. Component-scoped services are destroyed with the component.

### Practice
1. Convert `<div *ngIf="loading; else content">Loading</div><ng-template #content>Done</ng-template>`.
   **Answer:** `@if (loading) { <div>Loading</div> } @else { Done }`
2. What does `inject(AuthService, { optional: true })` return when no provider exists, and how do you type it?
   **Answer:** it returns `null`. The type is `AuthService | null`, so check it before use: `this.auth?.hasRole('admin')`.
3. Why does an OnPush component not update when you do `this.items.push(x)`?
   **Answer:** the array reference did not change, so Angular sees no new input. Use `this.items = [...this.items, x]`, or a signal with `items.update(l => [...l, x])`.
<!-- examples:end -->
