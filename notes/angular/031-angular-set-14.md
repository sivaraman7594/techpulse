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

<!-- examples:start -->
## More examples & practice

The note covers daily patterns with `ngOnChanges`, `BehaviorSubject`, `?.`, `ngClass` and `trackBy`. These examples show how each looks in current Angular and prove the behaviour with output: input changes as a stream, a signal-based store, null-safe templates, class and style bindings, and what `track` does to the DOM.

### Example 1 — React to an input change without races
Setters and `ngOnChanges` start a new request on every change, and a slow earlier response can arrive last and overwrite the newer one. Turning the input into a stream with `switchMap` cancels the old call.
```ts
@Component({
  selector: 'app-user-detail',
  standalone: true,
  template: `
    @if (user(); as u) { <h2>{{ u.name }}</h2> } @else { <p>Loading...</p> }
  `,
})
export class UserDetailComponent {
  private api = inject(UserService);
  userId = input.required<number>();

  user = toSignal(
    toObservable(this.userId).pipe(
      tap(id => console.log('Fetching', id)),
      switchMap(id => this.api.getUser(id))
    )
  );
}
```
```text
Parent changes userId quickly: 1 -> 2 -> 3
Fetching 1
Fetching 2   (request 1 is cancelled)
Fetching 3   (request 2 is cancelled)
Screen shows user 3, even if user 1's response would have been the slowest
```
When you need the previous value, `ngOnChanges` is still the tool:
```ts
ngOnChanges(changes: SimpleChanges) {
  const c = changes['userId'];
  if (c && !c.firstChange) {
    console.log(`userId changed from ${c.previousValue} to ${c.currentValue}`);
  }
}
```
**Why it matters:** the stream version is race-free by design. Use `ngOnChanges` for comparing old and new values, not for loading data.

### Example 2 — A cart store with signals (instead of `BehaviorSubject`)
The same shared cart as the note, with derived values. No `getValue()`, no `async` pipe, and consumers cannot change the state except through your methods.
```ts
export interface CartItem { id: number; name: string; price: number; qty: number; }

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly _items = signal<CartItem[]>([]);

  readonly items = this._items.asReadonly();                      // read-only view
  readonly count = computed(() => this._items().reduce((n, i) => n + i.qty, 0));
  readonly total = computed(() => this._items().reduce((s, i) => s + i.price * i.qty, 0));

  add(product: Omit<CartItem, 'qty'>) {
    this._items.update(list => {
      const existing = list.find(i => i.id === product.id);
      return existing
        ? list.map(i => (i.id === product.id ? { ...i, qty: i.qty + 1 } : i))
        : [...list, { ...product, qty: 1 }];
    });
  }

  remove(id: number) { this._items.update(list => list.filter(i => i.id !== id)); }
}
```
```ts
// Navbar: reads the count
@Component({ selector: 'app-nav', standalone: true, template: `Cart ({{ cart.count() }})` })
export class NavComponent { cart = inject(CartService); }

// Product page: updates the cart
addToCart() { this.cart.add({ id: 1, name: 'Keyboard', price: 49 }); }
```
```text
add(Keyboard), add(Keyboard), add(Mouse 19)
count() = 3, total() = 117
Navbar shows: Cart (3)
```
**Why it matters:** `count` and `total` are always in sync with the items, and the navbar updates without any subscription code.

> [!TIP]
> If you need an Observable from the store (for example to combine with other streams), use `toObservable(cart.count)`.

### Example 3 — Null-safe templates: four ways and what each shows
The note uses `?.` and `*ngIf`. Here are the current options with the result for three kinds of data.
```ts
interface User { name: string; address?: { city?: string } | null; }
user = signal<User | null>(null);
```
```html
<!-- 1. Safe navigation with a fallback -->
<p>City: {{ user()?.address?.city ?? 'unknown' }}</p>

<!-- 2. Narrow once with @if ... as -->
@if (user(); as u) {
  <h2>{{ u.name }}</h2>
  <p>{{ u.address?.city ?? 'no address' }}</p>
} @else {
  <p>Loading user...</p>
}

<!-- 3. Keep a local alias with @let -->
@let city = user()?.address?.city;
@if (city) { <app-map [city]="city" /> }
```
```text
user = null                                   -> "City: unknown", "Loading user..."
user = { name: 'Ada' }                        -> "City: unknown", "Ada", "no address"
user = { name: 'Ada', address: { city: 'Rome' } } -> "City: Rome", "Ada", "Rome", map for Rome
```
**Why it matters:** `?.` stops at the first missing value, and `??` gives a visible default instead of an empty gap. `@if ... as` narrows the type, so inside it `u` is never `null`.

### Example 4 — Class and style bindings, current style
`[ngClass]` and `[ngStyle]` still work, but plain bindings are shorter and need no import.
```ts
@Component({
  selector: 'app-user-row',
  standalone: true,
  template: `
    <tr [class]="rowClasses()" [style.opacity]="user().status === 'Failed' ? 0.6 : 1">
      <td>{{ user().name }}</td>
      <td [class.bold]="user().isVip" [style.width.px]="120">{{ user().status }}</td>
    </tr>
  `,
})
export class UserRowComponent {
  user = input.required<{ name: string; status: 'Active' | 'Pending' | 'Failed'; isVip: boolean }>();

  rowClasses = computed(() => ({
    'bg-success': this.user().status === 'Active',
    'bg-warning': this.user().status === 'Pending',
    'bg-danger': this.user().status === 'Failed',
  }));
}
```
```text
status 'Pending', isVip true renders:
<tr class="bg-warning" style="opacity: 1">
  <td>Ada</td>
  <td class="bold" style="width: 120px">Pending</td>
</tr>
```
**Why it matters:** `[class]` with an object only adds or removes the keys you list, and it keeps classes added by other code. Moving the logic into a `computed` keeps the template tidy.

### Example 5 — What `track` does to the DOM
`trackBy` and `track` decide which DOM rows Angular can reuse after the list changes. The row component below logs when a row is created.
```ts
@Component({
  selector: 'app-row',
  standalone: true,
  template: `<li>{{ item().name }}</li>`,
})
export class RowComponent {
  item = input.required<{ id: number; name: string }>();
  constructor() { console.log('Row created'); }
}

@Component({
  selector: 'app-list',
  standalone: true,
  imports: [RowComponent],
  template: `
    <button (click)="refresh()">Refresh from API</button>
    <ul>
      @for (it of items(); track it.id) { <app-row [item]="it" /> }
    </ul>
  `,
})
export class ListComponent {
  items = signal([{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }]);

  refresh() {
    // the API returns NEW objects; only item 2 has changed
    this.items.set([{ id: 1, name: 'A' }, { id: 2, name: 'B2' }, { id: 3, name: 'C' }]);
  }
}
```
```text
Initial render:                      Row created x3
Click Refresh with track it.id:      (nothing logged: 3 rows reused, row 2 text updated to "B2")
Click Refresh with track it (object): Row created x3 (all rows destroyed and rebuilt, inputs and focus lost)
```
**Why it matters:** use a stable id. `track $index` is only safe when the list is never reordered or filtered.

> [!WARNING]
> Tracking by `it` (the object itself) is what Angular does when nothing else is given in old code. If the API returns fresh objects each time, every row is rebuilt.

### Practice
1. Convert `<li *ngFor="let t of tasks; trackBy: byId">` and `<div *ngIf="user">` to the new syntax.
   **Answer:** `@for (t of tasks; track t.id) { <li>{{ t.name }}</li> }` and `@if (user) { <div>...</div> }`.
2. In the cart service, add a method `clear()` and a computed `isEmpty`.
   **Answer:** `clear() { this._items.set([]); }` and `readonly isEmpty = computed(() => this._items().length === 0);`
3. When would you keep `ngOnChanges` instead of `toObservable(input)`?
   **Answer:** when you need the previous value (`previousValue`), or need to react to several inputs changing in the same cycle with one handler.
<!-- examples:end -->
