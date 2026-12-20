<!-- part: Interview Q&A -->
# Angular set 24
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
