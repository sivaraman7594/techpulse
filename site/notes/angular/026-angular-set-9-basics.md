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
