<!-- part: Components, Templates & Communication -->
# Angular Interview Set 14 — ngOnChanges, BehaviorSubject, ngClass & trackBy
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Practical component patterns: react to input changes, share state through a service with BehaviorSubject, guard against undefined data, style dynamically and render lists efficiently with trackBy.

```mermaid
flowchart LR
    C1["Component A"] -->|"next(value)"| S["Service with BehaviorSubject"]
    S -->|"state$ observable"| C2["Component B"]
    S -->|"state$ observable"| C3["Component C"]
```

### Key points
- **ngOnChanges** fires when an `@Input` changes and gives old and new values via `SimpleChanges`.
- **Input setter** is a simpler way to react to a single input.
- **BehaviorSubject** holds the current value and replays it to new subscribers; good for shared state.
- **Safe navigation** (`user?.name`) or `@if` prevents "Cannot read property of undefined".
- **ngClass / ngStyle** bind CSS classes and styles from component state.
- **Template reference variables** (`#email="ngModel"`) expose validation state in the template.
- **trackBy** gives list items a stable identity so only changed rows are re-rendered.

### Quick example
```typescript
@Injectable({ providedIn: 'root' })
export class CartService {
  private count = new BehaviorSubject<number>(0);
  count$ = this.count.asObservable();
  add() { this.count.next(this.count.value + 1); }
}
// any subscriber to count$ gets 0 immediately, then 1, 2 ... after add()
```

> [!TIP]
> Expose `asObservable()` instead of the subject itself so components cannot call `next` on your state.
<!-- visual:end -->

Here are more **Basic to Moderate** Angular scenarios, focusing on practical patterns you will use in daily development to write cleaner and more efficient code.

---

### **1. Reacting to Input Changes: `ngOnChanges` vs. `Setters`**
**Scenario:** You have a `UserDetailComponent`. The parent passes a `userId` input. When the parent changes the ID (e.g., user clicks a different user in a list), the child component needs to fetch new data.

**Detailed Explanation:**
There are two ways to detect input changes.
1.  **`ngOnChanges`:** Good when you need to see the *previous* and *current* value, or react to multiple inputs changing at once.
2.  **Setters:** Cleaner and simpler if you just need to run code when a specific input updates.

**Approach A: Using a Setter (Recommended for single inputs)**
```typescript
export class UserDetailComponent {
  private _userId = 0;

  // Use a setter to intercept the input assignment
  @Input() 
  set userId(id: number) {
    this._userId = id;
    this.loadUserData(id); // React immediately
  }

  get userId(): number {
    return this._userId;
  }

  loadUserData(id: number) {
    console.log('Fetching data for user:', id);
    // this.userService.getUser(id).subscribe(...)
  }
}
```

**Approach B: Using `ngOnChanges`**
```typescript
export class UserDetailComponent implements OnChanges {
  @Input() userId: number = 0;

  ngOnChanges(changes: SimpleChanges) {
    // Check if userId changed
    if (changes['userId'] && !changes['userId'].firstChange) {
      // changes['userId'].previousValue is available here
      // changes['userId'].currentValue is the new value
      this.loadUserData(changes['userId'].currentValue);
    }
  }
  
  // ...
}
```

---

### **2. State Management with Services (BehaviorSubject)**
**Scenario:** You need to share state (e.g., "Shopping Cart Count") between a Navigation Bar (Component A) and a Product Page (Component B). You don't want to use a heavy library like NgRx for simple data.

**Detailed Explanation:**
A `BehaviorSubject` is a type of Observable that:
1.  Requires an initial value.
2.  Holds the "current" value.
3.  Emits the current value immediately to any new subscriber.

**Service Code:**
```typescript
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class CartService {
  // 1. Private source (internal use only)
  private cartCountSubject = new BehaviorSubject<number>(0);

  // 2. Public Observable (components subscribe to this)
  cartCount$: Observable<number> = this.cartCountSubject.asObservable();

  // 3. Method to update state
  updateCartCount(count: number) {
    this.cartCountSubject.next(count);
  }

  // Helper to get current snapshot value without subscribing
  getCurrentCount(): number {
    return this.cartCountSubject.getValue();
  }
}
```

**Component A (Updates State):**
```typescript
addToCart() {
  this.cartService.updateCartCount(this.cartService.getCurrentCount() + 1);
}
```

**Component B (Reads State):**
```typescript
// Template: <span>Items: {{ cartCount$ | async }}</span>
cartCount$ = this.cartService.cartCount$;
```

---

### **3. Handling "Cannot read property of undefined"**
**Scenario:** You try to display `user.address.city` in your template. If the API hasn't returned the user data yet, `user` is null. The app crashes with a cryptic error.

**Detailed Explanation:**
Angular templates try to evaluate all expressions immediately. Accessing a property of `undefined` causes a crash.

**Solution 1: The Safe Navigation Operator (`?.`)**
This is the easiest fix. It tells Angular: "If the left side is null/undefined, stop and return null instead of crashing."

```html
<!-- Safe Navigation Operator -->
<p>User City: {{ user?.address?.city }}</p>
```

**Solution 2: Using `*ngIf`**
This blocks rendering until data exists.

```html
<div *ngIf="user">
  <p>User City: {{ user.address.city }}</p>
</div>
```

---

### **4. Dynamic CSS Styling (`[ngClass]` and `[ngStyle]`)**
**Scenario:** You have a table. Rows with status "Active" should be green. Rows with status "Pending" should be yellow. You need to apply CSS classes dynamically.

**Detailed Explanation:**
*   `[ngClass]`: Toggles CSS classes based on conditions.
*   `[ngStyle]`: Applies inline styles based on conditions.

**Code Example:**
```typescript
// component.ts
statusClassMap = {
  'active-row': false,
  'pending-row': true,
  'danger-row': false
};
```

```html
<!-- SCENARIO 1: ngClass with Object Syntax (Cleanest) -->
<tr [ngClass]="{
  'bg-success': user.status === 'Active',
  'bg-warning': user.status === 'Pending',
  'bg-danger': user.status === 'Failed'
}">
  <td>{{ user.name }}</td>
</tr>

<!-- SCENARIO 2: ngStyle for inline styles -->
<p [ngStyle]="{
  'color': isError ? 'red' : 'black',
  'font-weight': isBold ? 'bold' : 'normal'
}">
  Important Message
</p>
```

---

### **5. Template Reference Variables (`#var`) for Form Validation**
**Scenario:** You want to show an error message for a specific input, but you don't want to create a complex Reactive Form. You just want to check if the input is valid.

**Detailed Explanation:**
By adding `#var="ngModel"` to an input, you expose the `ngModel` controller to the template. You can then check `var.invalid`, `var.dirty`, `var.touched`, etc.

**Code Example:**
```html
<form #myForm="ngForm">
  <div>
    <label>Email</label>
    
    <!-- #email="ngModel" exposes the control state -->
    <input 
      type="email" 
      name="email" 
      ngModel 
      required 
      email 
      #email="ngModel">

    <!-- Detailed Validation Logic -->
    <div *ngIf="email.errors && (email.dirty || email.touched)" class="error">
      
      <!-- Check specific errors -->
      <small *ngIf="email.errors['required']">
        Email is mandatory.
      </small>
      
      <small *ngIf="email.errors['email']">
        Please enter a valid email format.
      </small>
      
    </div>
  </div>
</form>
```

---

### **6. Optimizing `*ngFor` with `trackBy`**
**Scenario:** You have a list of 100 items. An API refresh updates one item's data. Angular destroys all 100 DOM elements and re-renders them. This causes flickering and slow performance.

**Detailed Explanation:**
By default, Angular tracks objects by reference (memory address). If you get new objects from an API (new references), Angular thinks everything changed.
`trackBy` tells Angular to use a unique ID (like `id`) to identify items. If the ID is the same, Angular updates the text content instead of destroying the element.

**Component Code:**
```typescript
trackByFn(index: number, item: any): number {
  return item.id; // Return a unique identifier
}
```

**Template Code:**
```html
<ul>
  <li *ngFor="let item of items; trackBy: trackByFn">
    {{ item.name }}
  </li>
</ul>
```

**Result:** If you update `items`, Angular compares IDs. It sees that ID 1, 2, 3 exist, so it just updates the text inside the existing `<li>` tags. Much faster.
