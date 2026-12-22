<!-- part: Components, Templates & Communication -->
# Angular Interview Set 9 — Basics: @Input, @Output, Lifecycle, Directives & Pipes
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Angular basics: parent-child communication, constructor versus ngOnInit, template-driven forms, built-in versus custom directives and pipes.

```mermaid
sequenceDiagram
    participant P as Parent
    participant C as Child
    P->>C: Input data
    C->>C: ngOnInit runs
    C-->>P: Output event emit
    P->>P: Handle event
```

### Key points
- **@Input**: parent passes data to child.
- **@Output + EventEmitter**: child sends events to parent.
- **Constructor**: for dependency injection only, inputs are not ready yet.
- **ngOnInit**: runs after inputs are set, the place for initialization logic.
- **Template-driven form**: `ngModel` plus `ngForm` for simple forms.
- **Built-in directives**: `*ngIf`, `*ngFor` (or `@if`, `@for`); custom ones add your own behavior.
- **Pipes**: transform displayed values, such as `date`, `currency`, `uppercase`.

### Quick example
```typescript
@Component({
  selector: 'app-price',
  standalone: true,
  imports: [CurrencyPipe],
  template: `<p>{{ amount | currency:'USD' }}</p>`
})
export class PriceComponent {
  amount = 1234.5;
}
// Renders: $1,234.50
```

> [!TIP]
> Classic question: constructor wires dependencies, ngOnInit does work that needs bound inputs.
<!-- visual:end -->

Here are the **fundamental/basic scenarios** in Angular. These are the building blocks you will use in almost every application, regardless of its size. I will explain them with real-time analogies and code samples.

---

### **1. Parent to Child Communication (`@Input`)**
**Scenario:** You are building a "Product Card" for an e-commerce site. You have a list of products in the main page (Parent), and you want to pass the specific product details to a reusable card component (Child).

**Concept:** Data flows **down** from Parent to Child using the `@Input` decorator.

**Child Component (`product-card.component.ts`):**
```typescript
import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-product-card',
  template: `
    <div class="card">
      <h3>{{ product.name }}</h3>
      <p>Price: {{ product.price }}</p>
    </div>
  `
})
export class ProductCardComponent {
  // This variable receives data from the parent
  @Input() product: any; 
}
```

**Parent Component (`product-list.component.ts`):**
```typescript
import { Component } from '@angular/core';

@Component({
  selector: 'app-product-list',
  template: `
    <div class="grid">
      <!-- We loop through products and pass each one to the child -->
      <app-product-card 
        *ngFor="let item of productList" 
        [product]="item">
      </app-product-card>
    </div>
  `
})
export class ProductListComponent {
  productList = [
    { name: 'Laptop', price: 999 },
    { name: 'Phone', price: 699 }
  ];
}
```

---

### **2. Child to Parent Communication (`@Output` & `EventEmitter`)**
**Scenario:** Inside the Product Card, there is an "Add to Cart" button. The Child (Card) cannot add items to the cart itself; it needs to tell the Parent (List/Page) to handle the logic.

**Concept:** Data flows **up** from Child to Parent using `@Output` and `EventEmitter`.

**Child Component:**
```typescript
import { Component, Output, EventEmitter } from '@angular/core';

@Component({
  selector: 'app-product-card',
  template: `
    <button (click)="addToCart()">Add to Cart</button>
  `
})
export class ProductCardComponent {
  @Output() itemAdded = new EventEmitter<any>(); // 1. Create the emitter

  addToCart() {
    // 2. Emit the event (notify the parent)
    this.itemAdded.emit({ id: 1, name: 'Laptop' });
  }
}
```

**Parent Component:**
```typescript
@Component({
  template: `
    <app-product-card 
      (itemAdded)="handleAddToCart($event)">
    </app-product-card>
  `
})
export class ProductListComponent {
  handleAddToCart(item: any) {
    console.log('Parent received:', item);
    // Logic to update cart service or state
  }
}
```

---

### **3. Lifecycle Hooks: `ngOnInit` vs Constructor**
**Scenario:** Beginners often put API calls in the `constructor`. This can cause errors if the component isn't fully ready.

**Concept:**
*   **Constructor:** Used for Dependency Injection (injecting services). It runs *first*, before the view is ready.
*   **ngOnInit:** Runs *after* Angular has initialized the component's data-bound properties. This is the best place for API calls.

**Code:**
```typescript
import { Component, OnInit } from '@angular/core';
import { UserService } from './user.service';

@Component({ ... })
export class UserComponent implements OnInit {
  
  // 1. Inject service in Constructor
  constructor(private userService: UserService) {
    console.log('1. Constructor runs first');
    // Do NOT call API here.
  }

  // 2. Initialize logic in ngOnInit
  ngOnInit() {
    console.log('2. ngOnInit runs second');
    this.loadUserData(); // Correct place for API calls
  }

  loadUserData() {
    this.userService.getUsers().subscribe(...);
  }
}
```

---

### **4. Template-Driven Forms (Basic Login Form)**
**Scenario:** You need a simple login form quickly. You don't want the complexity of Reactive Forms.

**Concept:** Logic is defined in the HTML template using `ngModel`. Requires `FormsModule`.

**Template (`login.component.html`):**
```html
<!-- #loginForm="ngForm" creates a reference to the form object -->
<form #loginForm="ngForm" (ngSubmit)="onSubmit(loginForm)">
  
  <div>
    <label>Email</label>
    <!-- ngModel binds input to a model variable -->
    <input 
      type="email" 
      name="email" 
      ngModel 
      required 
      email
      #emailInput="ngModel">
    
    <!-- Show error if touched and invalid -->
    <small *ngIf="emailInput.invalid && emailInput.touched" class="error">
      Valid email is required.
    </small>
  </div>

  <div>
    <label>Password</label>
    <input type="password" name="password" ngModel required>
  </div>

  <!-- Disable button if form is invalid -->
  <button type="submit" [disabled]="loginForm.invalid">Login</button>
</form>
```

**Component:**
```typescript
onSubmit(form: NgForm) {
  if (form.valid) {
    console.log('Form Values:', form.value); // { email: '...', password: '...' }
    this.authService.login(form.value);
  }
}
```

---

### **5. Directives: Built-in (`*ngIf`, `*ngFor`) vs Custom**
**Scenario:** You want to show a "Loading..." text while data fetches, or apply a specific background color to elements based on a condition.

**Built-in Directives (Structural):**
These change the DOM structure (add/remove elements).
```html
<!-- *ngIf: If/Else -->
<div *ngIf="isLoading; else loaded">
  Loading spinner...
</div>
<ng-template #loaded>
  <div>Data loaded successfully!</div>
</ng-template>

<!-- *ngFor: Loops -->
<ul>
  <li *ngFor="let user of users; let i = index">
    {{ i + 1 }}. {{ user.name }}
  </li>
</ul>
```

**Custom Attribute Directive:**
Create a directive to highlight text on hover.
```typescript
// highlight.directive.ts
import { Directive, ElementRef, HostListener } from '@angular/core';

@Directive({
  selector: '[appHighlight]'
})
export class HighlightDirective {
  
  constructor(private el: ElementRef) {}

  @HostListener('mouseenter') onMouseEnter() {
    this.highlight('yellow');
  }

  @HostListener('mouseleave') onMouseLeave() {
    this.highlight('');
  }

  private highlight(color: string) {
    this.el.nativeElement.style.backgroundColor = color;
  }
}
```

**Usage:**
```html
<p appHighlight>Hover over me to see yellow background!</p>
```

---

### **6. Pipes: Transforming Data**
**Scenario:** You get a date string from an API like `"2023-10-25T10:30:00Z"`. You don't want to write a function in the component to format it for every view.

**Concept:** Pipes transform data in the template. Angular has built-in pipes, or you can create custom ones.

**Built-in Pipes:**
```html
<!-- Date Formatting -->
<p>Birthday: {{ birthday | date:'dd/MM/yyyy' }}</p>
<!-- Output: 25/10/2023 -->

<!-- Currency Formatting -->
<p>Price: {{ price | currency:'USD':'symbol':'1.2-2' }}</p>
<!-- Output: $999.00 -->

<!-- Uppercase -->
<p>{{ name | uppercase }}</p>
```

**Custom Pipe (Truncate Text):**
**Scenario:** You have a long description but only want to show the first 10 characters followed by "...".
```typescript
import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'truncate' })
export class TruncatePipe implements PipeTransform {
  transform(value: string, limit: number): string {
    if (value.length > limit) {
      return value.substring(0, limit) + '...';
    }
    return value;
  }
}
```

**Usage:**
```html
<p>{{ longDescription | truncate:20 }}</p>
<!-- Output: This is a very lo... -->
```

---

### **Summary of Basic vs Advanced**

| Feature | Basic Scenario | Key Concept |
| :--- | :--- | :--- |
| **Data In** | Passing product details to a card | `@Input` |
| **Data Out** | Clicking a button in a card | `@Output` & `EventEmitter` |
| **Init** | Fetching data on page load | `ngOnInit` (not Constructor) |
| **Forms** | Simple Login Form | Template Driven (`ngModel`) |
| **DOM** | Lists and Conditional text | `*ngFor`, `*ngIf` |
| **Display** | Formatting Dates and Currency | Pipes (`|`) |

<!-- examples:start -->
## More examples & practice

The note teaches the basics with the classic decorators. These examples show the same ideas the current way (signal inputs and outputs, new control flow), the lifecycle order in a real log, a reactive login form to compare with the template-driven one, built-in pipes with their output, and a directive with an input.

### Example 1 — Parent and child with `input()`, `output()` and `@for`
The same product card as the note, written with the current API. The parent passes a typed product and reacts to an event.
```ts
export interface Product { id: number; name: string; price: number; }

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [CurrencyPipe],
  template: `
    <div class="card">
      <h3>{{ product().name }}</h3>
      <p>{{ product().price | currency }}</p>
      <button (click)="added.emit(product())">Add to cart</button>
    </div>
  `,
})
export class ProductCardComponent {
  product = input.required<Product>();   // data in
  added = output<Product>();             // events out
}

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [ProductCardComponent],
  template: `
    @for (p of products; track p.id) {
      <app-product-card [product]="p" (added)="onAdded($event)" />
    } @empty {
      <p>No products</p>
    }
    <p>Cart items: {{ cart().length }}</p>
  `,
})
export class ProductListComponent {
  products: Product[] = [
    { id: 1, name: 'Laptop', price: 999 },
    { id: 2, name: 'Phone', price: 699 },
  ];
  cart = signal<Product[]>([]);

  onAdded(p: Product) { this.cart.update(c => [...c, p]); }
}
```
```text
Click "Add to cart" on Laptop, then on Phone  ->  Cart items: 2
```
**Why it matters:** `$event` is typed as `Product`, so there is no `any`, and a missing `[product]` binding is a compile error.

### Example 2 — The lifecycle order, in a real log
The note says the constructor runs first and `ngOnInit` after the inputs are set. This component logs every hook so you can see the whole order, including destroy.
```ts
@Component({
  selector: 'app-lifecycle',
  standalone: true,
  template: `<p>{{ label() }}</p><ng-content />`,
})
export class LifecycleComponent implements OnChanges, OnInit, AfterViewInit, OnDestroy {
  label = input('');   // signal input: read it in ngOnInit, not in the constructor

  constructor()        { console.log('1 constructor, label =', this.label()); }
  ngOnChanges(c: SimpleChanges) { console.log('2 ngOnChanges', Object.keys(c)); }
  ngOnInit()           { console.log('3 ngOnInit, label =', this.label()); }
  ngAfterViewInit()    { console.log('4 ngAfterViewInit'); }
  ngOnDestroy()        { console.log('5 ngOnDestroy'); }
}

// parent template
@if (show()) { <app-lifecycle label="Hello" /> }
```
```text
1 constructor, label = 
2 ngOnChanges ['label']
3 ngOnInit, label = Hello
4 ngAfterViewInit
(show() becomes false)
5 ngOnDestroy
```
**Why it matters:** at the constructor the input is still empty. Start loading data in `ngOnInit` (or in an `effect` or `toObservable` on the input).

### Example 3 — A reactive login form, to compare with the template-driven one
The same login as in the note, but the rules live in the class. This scales better when the form needs conditions, tests or dynamic fields.
```ts
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="onSubmit()">
      <label>Email <input type="email" formControlName="email" /></label>
      @if (form.controls.email.touched && form.controls.email.invalid) {
        <small class="error">Valid email is required.</small>
      }

      <label>Password <input type="password" formControlName="password" /></label>

      <button type="submit" [disabled]="form.invalid || busy()">Login</button>
    </form>
  `,
})
export class LoginComponent {
  private fb = inject(NonNullableFormBuilder);
  private auth = inject(AuthService);
  busy = signal(false);

  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  onSubmit() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.busy.set(true);
    this.auth.login(this.form.getRawValue()).subscribe({
      error: () => this.busy.set(false),
    });
  }
}
```
```text
form.getRawValue() -> { email: 'ada@site.com', password: 'secret1' }   (typed: both are string)
```
**Why it matters:** `markAllAsTouched()` shows every error when the user presses Login on an empty form, which the template-driven version needs extra work to do.

### Example 4 — Built-in pipes and their output
Instead of writing format functions, combine built-in pipes. The result of each is shown.
```ts
@Component({
  selector: 'app-pipes-demo',
  standalone: true,
  imports: [DatePipe, CurrencyPipe, DecimalPipe, PercentPipe, TitleCasePipe, SlicePipe, KeyValuePipe],
  template: `
    <p>{{ day | date:'fullDate' }}</p>
    <p>{{ 1234.5678 | number:'1.0-2' }}</p>
    <p>{{ 0.256 | percent }}</p>
    <p>{{ 1234.5 | currency:'EUR' }}</p>
    <p>{{ 'hello angular world' | titlecase }}</p>
    <p>{{ items | slice:1:3 }}</p>
    @for (kv of scores | keyvalue; track kv.key) {
      <p>{{ kv.key }}: {{ kv.value }}</p>
    }
  `,
})
export class PipesDemoComponent {
  day = new Date(2023, 9, 25);           // 25 October 2023
  items = ['a', 'b', 'c', 'd'];
  scores = { zoe: 7, adam: 9 };
}
```
```text
Wednesday, October 25, 2023
1,234.57
26%
€1,234.50
Hello Angular World
b,c
adam: 9
zoe: 7
```
**Why it matters:** the output uses the default `en-US` locale, and `keyvalue` sorts by key unless you pass a compare function.

> [!TIP]
> Each pipe is a standalone class you import into the component, so only the pipes you use end up in the bundle.

### Example 5 — A custom attribute directive with an input
The note's `HighlightDirective` has a fixed yellow colour. Let the caller choose the colour, and use `host` instead of `@HostListener`.
```ts
@Directive({
  selector: '[appHighlight]',
  standalone: true,
  host: {
    '(mouseenter)': 'on = true',
    '(mouseleave)': 'on = false',
    '[style.backgroundColor]': 'on ? color() : null',
  },
})
export class HighlightDirective {
  color = input('yellow', { alias: 'appHighlight' });
  on = false;
}
```
```html
<p appHighlight>Yellow on hover (default)</p>
<p [appHighlight]="'lightgreen'">Green on hover</p>
```
```text
Hover the first paragraph  -> yellow background
Hover the second paragraph -> lightgreen background
Mouse leaves               -> background removed
```
**Why it matters:** one input named like the selector lets you write `[appHighlight]="'lightgreen'"` with no extra attribute name to remember.

### Practice
1. Write a pipe `truncate` with a default limit of 20 that adds `...` and use it as `{{ text | truncate }}`.
   **Answer:**
   ```ts
   @Pipe({ name: 'truncate', standalone: true })
   export class TruncatePipe implements PipeTransform {
     transform(value: string, limit = 20): string {
       return value.length > limit ? value.slice(0, limit) + '...' : value;
     }
   }
   ```
2. A child has `@Output() closed = new EventEmitter<void>()`. Write the modern equivalent and the line that fires it.
   **Answer:** `closed = output<void>();` and `this.closed.emit();`
3. Why is calling an API in the constructor of a component that needs `@Input() userId` a bug?
   **Answer:** the input has not been set yet when the constructor runs, so `userId` is `undefined`. Use `ngOnInit`.
<!-- examples:end -->
