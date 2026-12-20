<!-- part: Interview Q&A -->
# Angular Set 3
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Senior topics: Signals, resolvers, dynamic components, dynamic form arrays, OnPush change detection and WebSockets with RxJS. Signals are the modern way to hold reactive state.

```mermaid
flowchart LR
    A["Set 3"] --> B["Signals"]
    A --> C["Resolvers"]
    A --> D["Dynamic components"]
    A --> E["FormArray"]
    A --> F["OnPush"]
    A --> G["WebSockets and RxJS"]
    B --> H["signal, computed, effect"]
    C --> I["Data ready before render"]
```

### Key points
- **signal()**: a reactive value, read by calling it, changed with `set` or `update`.
- **computed()**: derived value that recalculates only when its dependencies change.
- **effect()**: runs side effects when signals change.
- **Resolver**: fetches data before the route activates, avoiding loading flicker.
- **Dynamic component**: created at runtime with `ViewContainerRef`.
- **FormArray**: add and remove form controls dynamically.
- **OnPush**: component re-checks only on input change, event or signal update.
- **WebSocket with RxJS**: `webSocket()` gives an Observable stream for real-time data.

### Quick example
```typescript
const count = signal(1);
const double = computed(() => count() * 2);

effect(() => console.log('double is', double()));
count.set(5);
// logs: double is 2, then double is 10
```

> [!TIP]
> Contrast signals with Observables: signals always hold a current value and are synchronous, Observables are streams over time.
<!-- visual:end -->

Here are advanced Angular topics that are critical for large-scale enterprise applications, complete with real-time scenarios and code samples.

---

### **1. Angular Signals (The Future of Angular)**
**Scenario:** You are building a dashboard with a "User Profile" widget. In traditional Angular (Zone.js), if you update a user's name, Angular checks the entire component tree for changes, which is performance-heavy.

**Solution:** Use **Signals** (Angular 16+). Signals tell Angular *exactly* which component needs updating, bypassing the need for Zone.js checks.

**Code Example:**

```typescript
import { Component, signal, computed, effect } from '@angular/core';

@Component({
  selector: 'app-user-dashboard',
  template: `
    <h1>Welcome, {{ fullName() }}</h1>
    
    <button (click)="setFirstName('John')">Set First Name</button>
  `
})
export class UserDashboardComponent {
  // 1. Signal: A wrapper around a value that notifies interested consumers when it changes.
  firstName = signal('Jane');
  lastName = signal('Doe');

  // 2. Computed Signal: Derives a value from other signals. 
  // It automatically updates when dependencies change.
  fullName = computed(() => `${this.firstName()} ${this.lastName()}`);

  constructor() {
    // 3. Effect: Runs side effects when signals change.
    // Useful for logging or syncing with local storage.
    effect(() => {
      console.log(`User name changed to: ${this.fullName()}`);
      localStorage.setItem('userName', this.fullName());
    });
  }

  setFirstName(name: string) {
    // .set() replaces the value
    this.firstName.set(name);
    
    // .update() modifies based on previous value
    // this.firstName.update(prev => prev + '!');
  }
}
```

**Why this matters:** It eliminates the need for `async` pipes in many cases and makes state management synchronous and easier to debug.

---

### **2. Resolvers: Pre-fetching Data (No More Loading Flicker)**
**Scenario:** A user clicks "View Order Details". The page loads empty, shows a spinner, and then data pops in. This is a bad User Experience (UX).

**Solution:** Use a **Resolver** to fetch the data *before* the route activates. The user only navigates to the page once the data is ready.

**File: `order.resolver.ts`**
```typescript
import { inject } from '@angular/core';
import { ResolveFn, ActivatedRouteSnapshot } from '@angular/router';
import { OrderService } from './order.service';
import { Observable } from 'rxjs';

// Functional Resolver (Modern Angular)
export const orderResolver: ResolveFn<any> = (
  route: ActivatedRouteSnapshot
): Observable<any> => {
  const orderService = inject(OrderService);
  const orderId = route.paramMap.get('id');

  return orderService.getOrderById(orderId);
};
```

**File: `app.routes.ts`**
```typescript
import { Routes } from '@angular/router';
import { orderResolver } from './order.resolver';
import { OrderDetailComponent } from './order-detail.component';

export const routes: Routes = [
  {
    path: 'order/:id',
    component: OrderDetailComponent,
    resolve: { orderData: orderResolver } // The route waits here until resolved
  }
];
```

**File: `order-detail.component.ts`**
```typescript
import { Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  template: `<h1>Order: {{ data?.id }}</h1>` // Data is already available!
})
export class OrderDetailComponent {
  data: any;

  constructor(private route: ActivatedRoute) {
    // Access the resolved data immediately
    this.data = this.route.snapshot.data['orderData'];
  }
}
```

---

### **3. Dynamic Component Loading (Advanced UIs)**
**Scenario:** You are building a configurable Dashboard where users can add widgets (Charts, Calendars, Lists). The widgets are not hardcoded; they are determined by configuration from the database.

**Solution:** Load components dynamically at runtime using `ViewContainerRef`.

**Step 1: Create a Directive to mark the insertion point.**
```typescript
import { Directive, ViewContainerRef } from '@angular/core';

@Directive({
  selector: '[widgetHost]'
})
export class WidgetHostDirective {
  constructor(public viewContainerRef: ViewContainerRef) { }
}
```

**Step 2: The Component that loads others.**
```typescript
import { Component, ViewChild, ComponentFactoryResolver, OnInit } from '@angular/core';
import { WidgetHostDirective } from './widget-host.directive';
import { ChartWidgetComponent } from './chart-widget.component';
import { ListWidgetComponent } from './list-widget.component';

@Component({
  selector: 'app-dynamic-dashboard',
  template: `
    <div class="dashboard-container">
      <!-- This is where dynamic components will be placed -->
      <ng-template widgetHost></ng-template>
    </div>
  `
})
export class DynamicDashboardComponent implements OnInit {
  @ViewChild(WidgetHostDirective, { static: true }) widgetHost!: WidgetHostDirective;

  // Map configuration strings to actual Component Classes
  widgetMap: { [key: string]: any } = {
    'chart': ChartWidgetComponent,
    'list': ListWidgetComponent
  };

  constructor(private componentFactoryResolver: ComponentFactoryResolver) {}

  ngOnInit() {
    // Assume this comes from API
    const userConfig = ['chart', 'list']; 

    userConfig.forEach(widgetKey => {
      this.loadWidget(widgetKey);
    });
  }

  loadWidget(key: string) {
    const component = this.widgetMap[key];
    if (!component) return;

    const viewContainerRef = this.widgetHost.viewContainerRef;
    
    // Clear previous content if needed
    // viewContainerRef.clear();

    // Create the component dynamically
    const componentRef = viewContainerRef.createComponent(component);
    
    // You can pass data to the dynamic component!
    // componentRef.instance.someInput = "Data passed to dynamic widget";
  }
}
```

---

### **4. Reactive Forms with Dynamic Arrays**
**Scenario:** A "Create Invoice" form. The user needs to add an unknown number of line items. Each item has a name, quantity, and price.

**Solution:** Use `FormArray`.

**Component Code:**
```typescript
import { Component } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';

@Component({
  selector: 'app-invoice-form',
  template: `
    <form [formGroup]="invoiceForm" (ngSubmit)="onSubmit()">
      <input formControlName="clientName" placeholder="Client Name">
      
      <div formArrayName="items">
        <h3>Items</h3>
        <button type="button" (click)="addItem()">Add Item</button>
        
        <div *ngFor="let item of items.controls; let i = index">
          <div [formGroupName]="i">
            <input formControlName="name" placeholder="Item Name">
            <input formControlName="price" placeholder="Price" type="number">
          </div>
          <button type="button" (click)="removeItem(i)">Remove</button>
        </div>
      </div>
      
      <button type="submit">Submit</button>
    </form>
  `
})
export class InvoiceFormComponent {
  invoiceForm: FormGroup;

  constructor(private fb: FormBuilder) {
    this.invoiceForm = this.fb.group({
      clientName: ['', Validators.required],
      items: this.fb.array([]) // Initialize empty array
    });
  }

  // Getter for easy access in template
  get items(): FormArray {
    return this.invoiceForm.get('items') as FormArray;
  }

  addItem() {
    const itemGroup = this.fb.group({
      name: ['', Validators.required],
      price: [0, Validators.min(1)]
    });
    this.items.push(itemGroup);
  }

  removeItem(index: number) {
    this.items.removeAt(index);
  }

  onSubmit() {
    if (this.invoiceForm.valid) {
      console.log(this.invoiceForm.value);
    }
  }
}
```

---

### **5. Change Detection Strategy (Performance Tuning)**
**Scenario:** A real-time stock ticker app. Data updates every 100ms. Angular's default check checks the entire tree, causing the browser to freeze.

**Solution:** Use `ChangeDetectionStrategy.OnPush`. This tells Angular: "Only check this component if its `@Input` references change, or if an event originates from this component."

**Code:**
```typescript
import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'app-stock-ticker',
  template: `
    <div class="ticker" [class.flash]="priceChanged">
      {{ symbol }}: {{ price | currency }}
    </div>
  `,
  styles: [`.flash { animation: flash 0.5s; }`],
  // MAGIC HAPPENS HERE
  changeDetection: ChangeDetectionStrategy.OnPush 
})
export class StockTickerComponent {
  @Input() symbol: string;
  @Input() price: number;
  
  // If the parent component passes the same object reference, 
  // this component will NOT be checked, saving massive resources.
}
```

**When does it update?**
1.  The `@Input` reference changes (e.g., `price` changes from `10` to `11`).
2.  An event happens inside the component (click, submit).
3.  You manually inject `ChangeDetectorRef` and call `.markForCheck()`.

---

### **6. WebSockets with RxJS (Real-Time Data)**
**Scenario:** A chat application or live sports score feed. HTTP is not enough; we need a persistent connection.

**Service Code:**
```typescript
import { Injectable } from '@angular/core';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class WebSocketService {
  private socket$: WebSocketSubject<any>;

  constructor() {
    // Connect to WebSocket server
    this.socket$ = webSocket('wss://echo.websocket.org'); 
  }

  // 1. Method to receive messages
  public getMessages(): Observable<any> {
    return this.socket$.asObservable();
  }

  // 2. Method to send messages
  public sendMessage(msg: any) {
    this.socket$.next(msg);
  }

  // 3. Close connection
  public close() {
    this.socket$.complete();
  }
}
```

**Component Usage:**
```typescript
export class ChatComponent implements OnInit, OnDestroy {
  messages: string[] = [];

  constructor(private wsService: WebSocketService) {}

  ngOnInit() {
    this.wsService.getMessages().subscribe({
      next: (msg) => this.messages.push(msg.data), // Real-time updates
      error: (err) => console.error(err),
      complete: () => console.warn('Connection closed')
    });
  }

  send(msg: string) {
    this.wsService.sendMessage({ data: msg });
  }
  
  ngOnDestroy() {
    this.wsService.close(); // Clean up to prevent memory leaks
  }
}
```

### **Summary of Senior Skills Covered:**

| Topic | Scenario | Key Takeaway |
| :--- | :--- | :--- |
| **Signals** | Performance dashboards | Fine-grained reactivity; no Zone.js dependency. |
| **Resolvers** | View Details Page | Prevents UI flicker; data loads before navigation. |
| **Dynamic Components** | Configurable Widgets | Load components at runtime based on DB config. |
| **FormArray** | Invoice/Order Forms | Handling variable-length lists of inputs. |
| **OnPush Strategy** | Heavy Data Grids | Stops unnecessary rendering cycles. |
| **WebSockets** | Chat/Tickers | Real-time bidirectional communication using RxJS. |
