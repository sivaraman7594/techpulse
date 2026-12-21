<!-- part: Modern Angular, State & Architecture -->
# Angular Interview Set 3 — Signals, Resolvers, Dynamic Components & WebSockets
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

<!-- examples:start -->
## More examples & practice

These examples extend the set with modern versions of each topic: a resolver that redirects on error, a typed `FormArray` with a live total, the classic OnPush mutation bug, dynamic components without `ComponentFactoryResolver`, and a WebSocket that reconnects.

### Example 1 — A resolver that redirects when the data is missing
The order page should not open at all if the order does not exist. Instead of showing an empty page, the resolver sends the user to a "not found" route.
```ts
import { inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { catchError, of } from 'rxjs';

export const orderResolver: ResolveFn<Order | RedirectCommand> = (route) => {
  const orders = inject(OrderService);
  const router = inject(Router);
  const id = route.paramMap.get('id')!;

  return orders.getOrderById(id).pipe(
    catchError((err: HttpErrorResponse) =>
      of(new RedirectCommand(router.parseUrl(err.status === 404 ? '/not-found' : '/error')))
    )
  );
};

// app.config.ts: withComponentInputBinding() copies resolved data into inputs
provideRouter(routes, withComponentInputBinding());

// routes
{ path: 'order/:id', component: OrderDetailComponent, resolve: { order: orderResolver } }

// component: the resolver key "order" becomes an input
export class OrderDetailComponent {
  order = input.required<Order>();
}
```
```text
/order/42   -> API returns 200 -> page renders with order 42
/order/999  -> API returns 404 -> navigation goes to /not-found, the order page never renders
```
**Why it matters:** `RedirectCommand` (Angular 18+) is the clean way to redirect from a resolver; before it, people called `router.navigate` and returned `EMPTY`.

### Example 2 — A typed `FormArray` with a live total
The invoice form from the note needs a quantity, a price and a running total. Typed forms catch mistakes such as reading `price` as a string.
```ts
import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, startWith } from 'rxjs';
import { CurrencyPipe } from '@angular/common';

@Component({
  selector: 'app-invoice-form',
  standalone: true,
  imports: [ReactiveFormsModule, CurrencyPipe],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <input formControlName="clientName" placeholder="Client" />
      <div formArrayName="items">
        @for (row of items.controls; track row; let i = $index) {
          <div [formGroupName]="i">
            <input formControlName="name" placeholder="Item" />
            <input formControlName="qty" type="number" />
            <input formControlName="price" type="number" />
            <button type="button" (click)="items.removeAt(i)">Remove</button>
          </div>
        }
      </div>
      <button type="button" (click)="add()">Add item</button>
      <p>Total: {{ total() | currency }}</p>
      <button type="submit" [disabled]="form.invalid">Save</button>
    </form>
  `,
})
export class InvoiceFormComponent {
  private fb = inject(NonNullableFormBuilder);

  form = this.fb.group({
    clientName: ['', Validators.required],
    items: this.fb.array([this.newItem()], Validators.minLength(1)),
  });

  get items() { return this.form.controls.items; }

  total = toSignal(
    this.items.valueChanges.pipe(
      startWith(null),
      map(() => this.items.getRawValue().reduce((sum, i) => sum + i.qty * i.price, 0))
    ),
    { initialValue: 0 }
  );

  newItem() {
    return this.fb.group({
      name: ['', Validators.required],
      qty: [1, [Validators.required, Validators.min(1)]],
      price: [0, [Validators.required, Validators.min(0.01)]],
    });
  }

  add() { this.items.push(this.newItem()); }

  submit() {
    console.log(this.form.getRawValue());
  }
}
```
```text
{ clientName: 'Acme', items: [ { name: 'Keyboard', qty: 2, price: 49 }, { name: 'Mouse', qty: 1, price: 19 } ] }
Total shown: $117.00
```
**Why it matters:** `NonNullableFormBuilder` makes every control type `string` or `number`, not `string | null`, and the total always matches the form because it is derived from `valueChanges`.

### Example 3 — The OnPush mutation bug and its fixes
The ticker list is OnPush, but adding a stock with `push` shows nothing new. Angular compares the array reference, which did not change.
```ts
@Component({
  selector: 'app-watchlist',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul>
      @for (s of symbols; track s) { <li>{{ s }}</li> }
    </ul>
  `,
})
export class WatchlistComponent {
  @Input() symbols: string[] = [];
}

@Component({
  selector: 'app-parent',
  standalone: true,
  imports: [WatchlistComponent],
  template: `
    <app-watchlist [symbols]="symbols" />
    <button (click)="addBroken()">Add (broken)</button>
    <button (click)="addFixed()">Add (fixed)</button>
  `,
})
export class ParentComponent {
  symbols = ['MSFT', 'AAPL'];

  addBroken() { this.symbols.push('NVDA'); }               // same reference: child is not checked
  addFixed()  { this.symbols = [...this.symbols, 'NVDA']; } // new reference: child re-renders
}
```
```text
Click "Add (broken)": the array now has NVDA, but the list on screen still shows MSFT, AAPL
Click "Add (fixed)":  the list shows MSFT, AAPL, NVDA (the new array also brings the earlier push to the screen)
```
**Why it matters:** with OnPush, treat data as immutable. A signal input or `signal<string[]>` with `update(s => [...s, x])` avoids the problem entirely.

> [!TIP]
> If you cannot change who mutates the array, inject `ChangeDetectorRef` in the child and call `markForCheck()`, but fixing the parent is cleaner.

### Example 4 — Dynamic components without `ComponentFactoryResolver`
`ComponentFactoryResolver` is no longer needed. `ViewContainerRef.createComponent` takes the class directly, and `setInput` works with both `@Input` and signal inputs.
```ts
import { Component, ComponentRef, Type, viewChild, ViewContainerRef } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';

const WIDGETS: Record<string, Type<unknown>> = {
  chart: ChartWidgetComponent,
  list: ListWidgetComponent,
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [NgComponentOutlet],
  template: `
    <!-- Option A: declarative -->
    @for (w of config; track w.id) {
      <ng-container *ngComponentOutlet="widgets[w.type]; inputs: { title: w.title }" />
    }

    <!-- Option B: imperative, when you need the ComponentRef -->
    <ng-container #host />
    <button (click)="addChart()">Add chart</button>
    <button (click)="removeLast()">Remove</button>
  `,
})
export class DashboardComponent {
  widgets = WIDGETS;
  config = [
    { id: 1, type: 'chart', title: 'Sales' },
    { id: 2, type: 'list', title: 'Orders' },
  ];

  private host = viewChild.required('host', { read: ViewContainerRef });
  private refs: ComponentRef<ChartWidgetComponent>[] = [];

  addChart() {
    const ref = this.host().createComponent(ChartWidgetComponent);
    ref.setInput('title', `Chart ${this.refs.length + 1}`);
    this.refs.push(ref);
  }

  removeLast() {
    this.refs.pop()?.destroy();   // removes it from the DOM and runs ngOnDestroy
  }
}
```
**Why it matters:** the widget map is data, so a database config like `["chart", "list"]` can drive the layout, and `destroy()` prevents leaked components.

### Example 5 — A WebSocket that reconnects and cleans up
The chat service from the note closes the socket manually. This version reconnects after errors, and the socket closes automatically when the component is destroyed.
```ts
import { Injectable } from '@angular/core';
import { webSocket } from 'rxjs/webSocket';
import { retry, share, scan } from 'rxjs';

export interface ChatMessage { user: string; text: string; }

@Injectable({ providedIn: 'root' })
export class ChatSocket {
  private socket$ = webSocket<ChatMessage>({
    url: 'wss://chat.example.com/ws',
    openObserver: { next: () => console.log('connected') },
  });

  // retry re-subscribes, which opens a new socket; share keeps one connection for all subscribers
  readonly messages$ = this.socket$.pipe(retry({ delay: 2000 }), share());

  send(msg: ChatMessage) { this.socket$.next(msg); }
}

@Component({
  selector: 'app-chat',
  standalone: true,
  template: `
    @for (m of messages(); track $index) { <p><b>{{ m.user }}:</b> {{ m.text }}</p> }
    <input #box (keyup.enter)="send(box.value); box.value = ''" />
  `,
})
export class ChatComponent {
  private chat = inject(ChatSocket);

  messages = toSignal(
    this.chat.messages$.pipe(scan((all, m) => [...all, m], [] as ChatMessage[])),
    { initialValue: [] as ChatMessage[] }
  );

  send(text: string) { this.chat.send({ user: 'me', text }); }
}
```
```text
connected
(server restarts)  ... 2 seconds later ...
connected
```
**Why it matters:** `toSignal` unsubscribes on destroy, and with `share()` the last unsubscribe closes the socket, so there is no `ngOnDestroy` to forget.

### Practice
1. In Example 2, show a red message under the client name when it is touched and empty, using the new control flow.
   **Answer:**
   ```html
   @if (form.controls.clientName.touched && form.controls.clientName.hasError('required')) {
     <small class="error">Client name is required</small>
   }
   ```
2. A signal holds `count = signal(0)`. Write a `computed` called `isEven` and an `effect` that logs only when the count is even.
   **Answer:**
   ```ts
   isEven = computed(() => this.count() % 2 === 0);
   constructor() {
     effect(() => { if (this.isEven()) console.log('even', this.count()); });
   }
   ```
3. Why does a resolver not need to unsubscribe from the Observable it returns?
   **Answer:** The router subscribes to it and manages that subscription itself. Return an Observable that completes, which `HttpClient` calls do.
<!-- examples:end -->
