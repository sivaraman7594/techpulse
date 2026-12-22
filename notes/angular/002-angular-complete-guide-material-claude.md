<!-- part: Fundamentals & Complete Guides -->
# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)
> From your notes · Claude · updated 28 Jul 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> An end-to-end Angular reference: fundamentals, components, binding, directives, pipes, services and DI, routing, forms, HTTP and RxJS. Everything hangs off the component plus dependency injection model.

```mermaid
flowchart LR
    A["Angular app"] --> B["Component"]
    A --> C["Service"]
    A --> D["Router"]
    A --> E["Forms"]
    A --> F["HttpClient"]
    B -->|"template"| G["Binding and directives"]
    B -->|"injects"| C
    C --> F
    F --> H["Observable (RxJS)"]
    D -->|"loads"| B
```

### Key points
- **Angular vs AngularJS**: Angular 2+ is TypeScript and component-based, AngularJS was MVC with digest cycles.
- **Angular vs React**: Angular is a full framework, React is a library needing add-ons.
- **Angular CLI**: `ng new`, `ng serve` scaffold and run the app.
- **Component**: class plus template plus styles, selected by a custom tag.
- **Services and DI**: shared logic is injected, not created with `new`.
- **Router**: maps URLs to components and supports guards and lazy loading.
- **Forms**: template-driven for simple, reactive for complex cases.
- **HttpClient**: returns Observables that you subscribe to or pipe.
- **RxJS**: operators transform async streams.

### Quick example
```typescript
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private http = inject(HttpClient);
  getAll() {
    return this.http.get<{ name: string }[]>('/api/employees');
  }
}
// Component: inject(EmployeeService).getAll().subscribe(list => ...)
```

> [!TIP]
> Use `inject()` or constructor DI and let Angular manage service lifetime; never instantiate services manually.
<!-- visual:end -->

## Complete Angular Guide — End to End, All Topics With Examples

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

## 1.1 What is Angular?
A TypeScript-based front-end framework by Google for building single-page applications (SPAs) with a component-based architecture, built-in routing, forms, HTTP client, and dependency injection.

## 1.2 Angular vs AngularJS vs React

| Aspect | AngularJS (1.x) | Angular (2+) | React |
|---|---|---|---|
| Language | JavaScript | TypeScript | JavaScript/TypeScript (JSX) |
| Architecture | MVC | Component-based | Component-based |
| Data binding | Two-way (digest cycle) | Two-way + one-way | One-way (default) |
| Type | Full framework | Full framework | Library (needs router/state add-ons) |

## 1.3 Project Structure (Angular CLI)

```bash
ng new my-app
cd my-app
ng serve
```

```
src/
  app/
    app.component.ts
    app.component.html
    app.component.css
    app.module.ts (or app.config.ts for standalone)
  main.ts
  index.html
angular.json
package.json
tsconfig.json
```

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

```typescript
// employee.component.ts
import { Component } from '@angular/core';

@Component({
  selector: 'app-employee',
  templateUrl: './employee.component.html',
  styleUrls: ['./employee.component.css']
})
export class EmployeeComponent {
  name: string = 'Raj';
  age: number = 28;

  greet(): string {
    return `Hello, ${this.name}!`;
  }
}
```

```html
<!-- employee.component.html -->
<h2>{{ greet() }}</h2>
<p>Age: {{ age }}</p>
```

### Component Decorator Properties

| Property | Purpose |
|---|---|
| selector | Custom HTML tag used to embed this component |
| templateUrl / template | External file or inline HTML |
| styleUrls / styles | CSS for this component (scoped by default) |
| standalone | (Angular 14+) If true, no NgModule needed |

## 2.1 Standalone Components (Modern Angular, 14+)

```typescript
@Component({
  selector: 'app-employee',
  standalone: true,
  imports: [CommonModule, FormsModule],   // import dependencies directly, no NgModule
  templateUrl: './employee.component.html'
})
export class EmployeeComponent { }
```
**Why it matters:** Since Angular 17+, standalone is the DEFAULT approach for new projects — NgModules are becoming optional/legacy.

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

```html
<!-- 1. Interpolation (component -> view, one-way) -->
<p>{{ employeeName }}</p>

<!-- 2. Property Binding (component -> view) -->
<img [src]="imageUrl" [disabled]="isDisabled">

<!-- 3. Event Binding (view -> component) -->
<button (click)="onSave()">Save</button>

<!-- 4. Two-Way Binding (component <-> view) -->
<input [(ngModel)]="employeeName">
```

| Type | Syntax | Direction |
|---|---|---|
| Interpolation | `{{ value }}` | Component → View |
| Property Binding | `[property]="value"` | Component → View |
| Event Binding | `(event)="handler()"` | View → Component |
| Two-Way Binding | `[(ngModel)]="value"` | Both |

> Two-way binding with `ngModel` requires importing `FormsModule`.

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

## 4.1 Structural Directives (change DOM structure)

```html
<!-- *ngIf -->
<p *ngIf="isLoggedIn">Welcome back!</p>
<p *ngIf="isLoggedIn; else loggedOut">Welcome!</p>
<ng-template #loggedOut><p>Please log in</p></ng-template>

<!-- *ngFor -->
<li *ngFor="let emp of employees; let i = index">{{ i }} - {{ emp.name }}</li>

<!-- *ngSwitch -->
<div [ngSwitch]="role">
  <p *ngSwitchCase="'Admin'">Admin Panel</p>
  <p *ngSwitchCase="'User'">User Dashboard</p>
  <p *ngSwitchDefault>Unknown Role</p>
</div>
```

## 4.2 New Control Flow Syntax (Angular 17+, replaces *ngIf/*ngFor)

```html
@if (isLoggedIn) {
  <p>Welcome back!</p>
} @else {
  <p>Please log in</p>
}

@for (emp of employees; track emp.id) {
  <li>{{ emp.name }}</li>
} @empty {
  <li>No employees found</li>
}

@switch (role) {
  @case ('Admin') { <p>Admin Panel</p> }
  @case ('User') { <p>User Dashboard</p> }
  @default { <p>Unknown Role</p> }
}
```
**Why the change:** Built-in block syntax is faster (no directive overhead) and requires no imports.

## 4.3 Attribute Directives (change appearance/behavior, don't change DOM structure)

```html
<p [ngClass]="{ 'active': isActive, 'error': hasError }">Status</p>
<p [ngStyle]="{ 'color': isError ? 'red' : 'green' }">Message</p>
```

## 4.4 Custom Directive

```typescript
import { Directive, ElementRef, HostListener } from '@angular/core';

@Directive({
  selector: '[appHighlight]',
  standalone: true
})
export class HighlightDirective {
  constructor(private el: ElementRef) { }

  @HostListener('mouseenter') onMouseEnter() {
    this.el.nativeElement.style.backgroundColor = 'yellow';
  }
  @HostListener('mouseleave') onMouseLeave() {
    this.el.nativeElement.style.backgroundColor = '';
  }
}
```
```html
<p appHighlight>Hover over me!</p>
```

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

```html
<p>{{ birthDate | date:'dd-MM-yyyy' }}</p>
<p>{{ price | currency:'INR' }}</p>
<p>{{ name | uppercase }}</p>
<p>{{ description | slice:0:50 }}</p>
<p>{{ score | number:'1.2-2' }}</p>
<p>{{ user | json }}</p>
```

### Custom Pipe

```typescript
import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'truncate', standalone: true })
export class TruncatePipe implements PipeTransform {
  transform(value: string, limit: number = 20): string {
    return value.length > limit ? value.substring(0, limit) + '...' : value;
  }
}
```
```html
<p>{{ longText | truncate:30 }}</p>
```

### Pure vs Impure Pipes

| Aspect | Pure (default) | Impure |
|---|---|---|
| Re-evaluated | Only when input reference changes | Every change detection cycle |
| Performance | Better | Worse (use sparingly) |
| Declaration | `@Pipe({ name: 'x' })` | `@Pipe({ name: 'x', pure: false })` |

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

## 6.1 @Input() — Parent to Child

```typescript
// child.component.ts
@Component({ selector: 'app-child', standalone: true, template: `<p>{{ name }}</p>` })
export class ChildComponent {
  @Input() name: string = '';
}
```
```html
<!-- parent.component.html -->
<app-child [name]="parentName"></app-child>
```

## 6.2 @Output() — Child to Parent

```typescript
// child.component.ts
@Component({ selector: 'app-child', standalone: true, template: `<button (click)="notify()">Click</button>` })
export class ChildComponent {
  @Output() clicked = new EventEmitter<string>();
  notify() { this.clicked.emit('Button was clicked!'); }
}
```
```html
<!-- parent.component.html -->
<app-child (clicked)="onChildClicked($event)"></app-child>
```

## 6.3 ViewChild — Direct access to child component/element

```typescript
@ViewChild(ChildComponent) child!: ChildComponent;

ngAfterViewInit() {
  console.log(this.child.name);
}
```

## 6.4 Shared Service (for unrelated components)

```typescript
@Injectable({ providedIn: 'root' })
export class DataSharingService {
  private messageSource = new BehaviorSubject<string>('default message');
  currentMessage$ = this.messageSource.asObservable();
  changeMessage(message: string) { this.messageSource.next(message); }
}
```

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

```typescript
export class DemoComponent implements OnInit, OnChanges, OnDestroy, AfterViewInit {
  ngOnChanges(changes: SimpleChanges) { }   // called when an @Input() value changes
  ngOnInit() { }                            // called once, after first ngOnChanges, good for API calls
  ngDoCheck() { }                           // called during every change detection run
  ngAfterContentInit() { }                  // after content (ng-content) projected
  ngAfterContentChecked() { }
  ngAfterViewInit() { }                     // after component's view (and child views) initialized
  ngAfterViewChecked() { }
  ngOnDestroy() { }                         // cleanup - unsubscribe, clear timers
}
```

| Hook | When it Runs | Common Use |
|---|---|---|
| ngOnChanges | Before ngOnInit, and whenever @Input() changes | React to input changes |
| ngOnInit | Once, after constructor | Initial data fetch |
| ngAfterViewInit | After view fully rendered | Access ViewChild elements |
| ngOnDestroy | Just before component removed | Unsubscribe observables, clear intervals |

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

```typescript
@Injectable({ providedIn: 'root' })   // singleton, tree-shakable, available app-wide
export class EmployeeService {
  private apiUrl = 'https://api.example.com/employees';
  constructor(private http: HttpClient) { }

  getAll(): Observable<Employee[]> {
    return this.http.get<Employee[]>(this.apiUrl);
  }
}
```

```typescript
// Injecting into a component
export class EmployeeListComponent {
  constructor(private employeeService: EmployeeService) { }
}

// Modern alternative (Angular 14+) - inject() function
export class EmployeeListComponent {
  private employeeService = inject(EmployeeService);
}
```

### DI Provider Scopes

| Scope | Declaration | Lifetime |
|---|---|---|
| Root (app-wide singleton) | `providedIn: 'root'` | Entire app |
| Module-level | Listed in `@NgModule({ providers: [...] })` | That module |
| Component-level | Listed in `@Component({ providers: [...] })` | New instance per component instance |

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

```typescript
// app.routes.ts
export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'employees', component: EmployeeListComponent },
  { path: 'employees/:id', component: EmployeeDetailComponent },
  { path: 'admin', loadChildren: () => import('./admin/admin.routes').then(m => m.ADMIN_ROUTES) },  // lazy loading
  { path: '**', component: NotFoundComponent }   // wildcard - 404
];
```

```typescript
// main.ts (standalone bootstrap)
bootstrapApplication(AppComponent, {
  providers: [provideRouter(routes)]
});
```

```html
<!-- app.component.html -->
<nav>
  <a routerLink="/employees" routerLinkActive="active">Employees</a>
</nav>
<router-outlet></router-outlet>
```

### Route Parameters

```typescript
// Reading a route param
export class EmployeeDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  employeeId!: string;

  ngOnInit() {
    this.employeeId = this.route.snapshot.paramMap.get('id')!;
    // OR reactively (recommended for param changes without full reload):
    this.route.paramMap.subscribe(params => this.employeeId = params.get('id')!);
  }
}
```

### Navigation Programmatically

```typescript
private router = inject(Router);
this.router.navigate(['/employees', employeeId]);
```

## 9.1 Route Guards

```typescript
export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  if (authService.isLoggedIn()) return true;
  router.navigate(['/login']);
  return false;
};

// Applied in routes
{ path: 'admin', component: AdminComponent, canActivate: [authGuard] }
```

| Guard Type | Purpose |
|---|---|
| CanActivate | Controls if a route can be entered |
| CanDeactivate | Controls if user can leave a route (e.g., unsaved changes warning) |
| CanMatch | Controls if a route config even matches (useful with lazy loading) |
| Resolve | Pre-fetches data before route activates |

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

## 10.1 Template-Driven Forms

```html
<form #employeeForm="ngForm" (ngSubmit)="onSubmit(employeeForm)">
  <input name="name" [(ngModel)]="employee.name" required minlength="3" #name="ngModel">
  <div *ngIf="name.invalid && name.touched">Name is required (min 3 chars)</div>

  <button type="submit" [disabled]="employeeForm.invalid">Submit</button>
</form>
```
Requires `FormsModule`. Good for simple forms; logic lives mostly in the template.

## 10.2 Reactive Forms (recommended for complex forms)

```typescript
export class EmployeeFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  employeeForm!: FormGroup;

  ngOnInit() {
    this.employeeForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      email: ['', [Validators.required, Validators.email]],
      age: [null, [Validators.required, Validators.min(18)]]
    });
  }

  onSubmit() {
    if (this.employeeForm.valid) {
      console.log(this.employeeForm.value);
    }
  }
}
```
```html
<form [formGroup]="employeeForm" (ngSubmit)="onSubmit()">
  <input formControlName="name">
  <div *ngIf="employeeForm.get('name')?.invalid && employeeForm.get('name')?.touched">
    Name is required
  </div>

  <input formControlName="email">
  <button type="submit" [disabled]="employeeForm.invalid">Submit</button>
</form>
```

### Template-Driven vs Reactive Forms

| Aspect | Template-Driven | Reactive |
|---|---|---|
| Logic location | Mostly in HTML template | Mostly in TypeScript component |
| Testability | Harder | Easier (form model is plain TS objects) |
| Best for | Simple forms | Complex, dynamic forms with custom validation |
| Module needed | FormsModule | ReactiveFormsModule |

### FormArray (dynamic list of fields)

```typescript
this.employeeForm = this.fb.group({
  skills: this.fb.array([this.fb.control('')])
});

get skills() { return this.employeeForm.get('skills') as FormArray; }
addSkill() { this.skills.push(this.fb.control('')); }
```

### Custom Validator

```typescript
export function noSpecialCharsValidator(control: AbstractControl): ValidationErrors | null {
  const regex = /^[a-zA-Z0-9\s]*$/;
  return regex.test(control.value) ? null : { specialChars: true };
}
// Usage: ['', [Validators.required, noSpecialCharsValidator]]
```

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

```typescript
// main.ts
bootstrapApplication(AppComponent, {
  providers: [provideHttpClient(withInterceptors([authInterceptor]))]
});
```

```typescript
// service.ts
export class EmployeeService {
  private http = inject(HttpClient);

  getEmployees(): Observable<Employee[]> {
    return this.http.get<Employee[]>('/api/employees');
  }
  addEmployee(emp: Employee): Observable<Employee> {
    return this.http.post<Employee>('/api/employees', emp);
  }
  updateEmployee(id: number, emp: Employee): Observable<Employee> {
    return this.http.put<Employee>(`/api/employees/${id}`, emp);
  }
  deleteEmployee(id: number): Observable<void> {
    return this.http.delete<void>(`/api/employees/${id}`);
  }
}
```

## 11.1 HTTP Interceptor (functional, Angular 15+)

```typescript
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('token');
  const cloned = req.clone({
    setHeaders: { Authorization: `Bearer ${token}` }
  });
  return next(cloned);
};
```
**Use cases:** Attaching auth tokens, global error handling, logging requests, adding loading spinners.

## 11.2 Error Handling

```typescript
this.http.get<Employee[]>('/api/employees').pipe(
  catchError(error => {
    console.error('Error fetching employees', error);
    return of([]);   // fallback value
  })
).subscribe(data => this.employees = data);
```

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

## 12.1 Observable Basics

```typescript
const observable = new Observable<number>(subscriber => {
  subscriber.next(1);
  subscriber.next(2);
  subscriber.complete();
});

observable.subscribe({
  next: value => console.log(value),
  error: err => console.error(err),
  complete: () => console.log('Done')
});
```

### Observable vs Promise

| Aspect | Promise | Observable |
|---|---|---|
| Values | Single value | Stream of multiple values over time |
| Execution | Eager (runs immediately) | Lazy (runs only on subscribe) |
| Cancellable | No | Yes (unsubscribe) |
| Operators | Limited (.then/.catch) | Rich operator set (map, filter, debounce, etc.) |

## 12.2 Common RxJS Operators

```typescript
searchInput.valueChanges.pipe(
  debounceTime(300),               // wait 300ms after last keystroke
  distinctUntilChanged(),          // ignore if same value as before
  switchMap(term => this.searchService.search(term))  // cancel previous request, use latest
).subscribe(results => this.results = results);

// map - transform emitted values
this.http.get<Employee[]>('/api/employees').pipe(
  map(employees => employees.filter(e => e.active))
);

// tap - side effects without changing the stream
this.http.get('/api/data').pipe(tap(data => console.log('Received:', data)));

// forkJoin - wait for multiple observables to complete (like Promise.all)
forkJoin([this.http.get('/api/employees'), this.http.get('/api/departments')])
  .subscribe(([employees, departments]) => { });

// combineLatest - emits whenever ANY source emits, combining latest values
combineLatest([this.filter$, this.sort$]).subscribe(([filter, sort]) => { });
```

### switchMap vs mergeMap vs concatMap vs exhaustMap

| Operator | Behavior |
|---|---|
| switchMap | Cancels previous inner observable when a new one starts (good for search-as-you-type) |
| mergeMap | Runs all inner observables concurrently, no cancellation |
| concatMap | Runs inner observables one after another, in order (queues them) |
| exhaustMap | Ignores new emissions while current inner observable is still running (good for preventing double form submits) |

## 12.3 Subjects

```typescript
const subject = new Subject<number>();          // no initial value, only new subscribers get future emissions
const behaviorSubject = new BehaviorSubject<number>(0);  // has current value, new subscribers get it immediately
const replaySubject = new ReplaySubject<number>(3);       // replays last N values to new subscribers
```

## 12.4 Unsubscribing (avoid memory leaks)

```typescript
private destroy$ = new Subject<void>();

ngOnInit() {
  this.employeeService.getAll().pipe(
    takeUntil(this.destroy$)
  ).subscribe(data => this.employees = data);
}

ngOnDestroy() {
  this.destroy$.next();
  this.destroy$.complete();
}
```
> Alternative: use the `async` pipe in templates — it auto-subscribes/unsubscribes.
```html
<div *ngFor="let emp of employees$ | async">{{ emp.name }}</div>
```

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

```typescript
export class CounterComponent {
  count = signal(0);
  doubleCount = computed(() => this.count() * 2);   // auto-recalculates when count changes

  increment() {
    this.count.update(value => value + 1);
    // or: this.count.set(this.count() + 1);
  }

  constructor() {
    effect(() => console.log(`Count changed to: ${this.count()}`));  // reacts to signal changes
  }
}
```
```html
<p>Count: {{ count() }}</p>
<p>Double: {{ doubleCount() }}</p>
<button (click)="increment()">+</button>
```

### Signals vs RxJS Observables

| Aspect | Signals | Observables (RxJS) |
|---|---|---|
| Complexity | Simpler, synchronous | More powerful, async streams, many operators |
| Change detection | Fine-grained, more efficient | Works with Zone.js (or manual) |
| Best for | Local component state | Async operations (HTTP, WebSockets, complex event streams) |
| Angular direction | Increasingly the default going forward | Still essential for HTTP/async |

**Interop:** `toSignal()` and `toObservable()` convert between the two when needed.

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

## 14.1 Default vs OnPush Strategy

```typescript
@Component({
  selector: 'app-employee',
  changeDetection: ChangeDetectionStrategy.OnPush,   // only re-checks when @Input() reference changes or an event fires
  standalone: true,
  template: `...`
})
export class EmployeeComponent { }
```

| Strategy | Behavior |
|---|---|
| Default | Checks the ENTIRE component tree on every event/async operation (can be slow at scale) |
| OnPush | Only re-checks when: an `@Input()` reference changes, an event originates from the component, or an Observable emits (with async pipe) |

**Why it matters for interviews:** OnPush is a key performance optimization technique for large Angular apps — pairs well with immutable data patterns.

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

```typescript
@NgModule({
  declarations: [AppComponent, EmployeeListComponent],
  imports: [BrowserModule, FormsModule, HttpClientModule, AppRoutingModule],
  providers: [EmployeeService],
  bootstrap: [AppComponent]
})
export class AppModule { }
```

### Standalone Components vs NgModules

| Aspect | NgModule-based | Standalone (14+, default since 17) |
|---|---|---|
| Boilerplate | More (declarations, imports, exports) | Less (component imports its own deps) |
| Learning curve | Steeper for beginners | Simpler |
| New projects | Legacy approach | Recommended default |

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

```typescript
// admin.routes.ts
export const ADMIN_ROUTES: Routes = [
  { path: '', component: AdminDashboardComponent }
];

// app.routes.ts
{ path: 'admin', loadChildren: () => import('./admin/admin.routes').then(m => m.ADMIN_ROUTES) }
```
**Benefit:** The admin module's JS is only downloaded when the user actually navigates to `/admin`, reducing initial bundle size and improving startup performance.

## 16.1 Lazy Loading a Standalone Component Directly

```typescript
{ path: 'profile', loadComponent: () => import('./profile.component').then(m => m.ProfileComponent) }
```

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

## 17.1 Simple State (Service + Signals/BehaviorSubject) — good for small/medium apps

```typescript
@Injectable({ providedIn: 'root' })
export class CartStateService {
  private items = signal<CartItem[]>([]);
  readonly cartItems = this.items.asReadonly();
  readonly total = computed(() => this.items().reduce((sum, i) => sum + i.price, 0));

  addItem(item: CartItem) { this.items.update(items => [...items, item]); }
}
```

## 17.2 NgRx (Redux pattern for large, complex apps)

```typescript
// Actions
export const addEmployee = createAction('[Employee] Add', props<{ employee: Employee }>());

// Reducer
export const employeeReducer = createReducer(
  initialState,
  on(addEmployee, (state, { employee }) => ({ ...state, employees: [...state.employees, employee] }))
);

// Selector
export const selectAllEmployees = (state: AppState) => state.employees;

// Component usage
private store = inject(Store);
employees$ = this.store.select(selectAllEmployees);
addEmployee(emp: Employee) { this.store.dispatch(addEmployee({ employee: emp })); }
```

### When to Use NgRx vs Simple Service-Based State

| Aspect | Service + Signals/BehaviorSubject | NgRx |
|---|---|---|
| Complexity | Low | Higher (actions, reducers, effects, selectors) |
| Best for | Small-medium apps | Large apps with complex, shared, cross-cutting state |
| Debugging | Basic | Excellent (Redux DevTools, time-travel debugging) |
| Boilerplate | Minimal | More upfront setup |

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

```typescript
// card.component.ts
@Component({
  selector: 'app-card',
  standalone: true,
  template: `
    <div class="card">
      <div class="card-header"><ng-content select="[card-title]"></ng-content></div>
      <div class="card-body"><ng-content></ng-content></div>
    </div>
  `
})
export class CardComponent { }
```
```html
<!-- usage -->
<app-card>
  <h3 card-title>Employee Info</h3>
  <p>Name: Raj</p>
</app-card>
```

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

## 19.1 Unit Testing a Component (Jasmine + Karma)

```typescript
describe('EmployeeComponent', () => {
  let component: EmployeeComponent;
  let fixture: ComponentFixture<EmployeeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EmployeeComponent]   // standalone component imported directly
    }).compileComponents();

    fixture = TestBed.createComponent(EmployeeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should display employee name', () => {
    component.name = 'Raj';
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h2')?.textContent).toContain('Raj');
  });
});
```

## 19.2 Testing a Service with HttpClient Mock

```typescript
describe('EmployeeService', () => {
  let service: EmployeeService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [EmployeeService, provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(EmployeeService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  it('should fetch employees', () => {
    const mockData = [{ id: 1, name: 'Raj' }];
    service.getAll().subscribe(data => expect(data).toEqual(mockData));

    const req = httpMock.expectOne('/api/employees');
    expect(req.request.method).toBe('GET');
    req.flush(mockData);
  });
});
```

### Unit Testing vs E2E Testing (Cypress/Playwright)

| Aspect | Unit Testing | E2E Testing |
|---|---|---|
| Scope | Single component/service in isolation | Entire app flow, real browser |
| Tools | Jasmine + Karma (default), Jest | Cypress, Playwright, Protractor (deprecated) |
| Speed | Fast | Slower |

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

| Technique | Description |
|---|---|
| OnPush Change Detection | Reduces unnecessary re-checks (Section 14) |
| Lazy Loading | Load feature modules/components only when needed |
| TrackBy in @for/*ngFor | Prevents re-rendering entire list on minor changes |
| Signals | Fine-grained reactivity, less over-checking than Zone.js |
| Pure Pipes | Avoid recalculating unless input actually changes |
| Virtual Scrolling (CDK) | Renders only visible list items for huge lists |
| AOT Compilation | Default in production builds — compiles templates ahead of time |
| Bundle analysis | `ng build --stats-json` + webpack-bundle-analyzer to find bloat |

```html
<!-- trackBy example -->
@for (emp of employees; track emp.id) { <li>{{ emp.name }}</li> }
```

```html
<!-- Virtual scrolling -->
<cdk-virtual-scroll-viewport itemSize="50" style="height: 400px">
  <div *cdkVirtualFor="let emp of employees">{{ emp.name }}</div>
</cdk-virtual-scroll-viewport>
```

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

```bash
ng new my-app                          # create new project
ng serve                               # run dev server
ng generate component employee         # scaffold a component (ng g c employee)
ng generate service employee           # scaffold a service
ng generate module admin --route admin --module app  # lazy-loaded module
ng build --configuration production    # production build
ng test                                # run unit tests
ng e2e                                 # run e2e tests
ng update                              # update Angular packages
```

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

| Version | Notable Feature |
|---|---|
| Angular 2 | Complete rewrite from AngularJS, TypeScript-based |
| Angular 9 | Ivy renderer became default |
| Angular 14 | Standalone components introduced (preview) |
| Angular 16 | Signals introduced |
| Angular 17 | New control flow (@if/@for/@switch), standalone as default in CLI |
| Angular 18+ | Signals maturing further, zoneless change detection (experimental → stabilizing) |

---

# Complete Angular Guide — Components, Directives, Routing, Forms, RxJS & Testing (Claude)

| Term A | Term B | Key Difference |
|---|---|---|
| Component | Directive | Component has a template; Directive modifies behavior/appearance of existing elements, no own template |
| Constructor | ngOnInit | Constructor is for DI setup only; ngOnInit is for initialization logic (data fetch etc.) after inputs are bound |
| Template-driven Forms | Reactive Forms | See Section 10 |
| Observable | Promise | See Section 12 |
| switchMap | mergeMap | See Section 12.2 |
| Signal | Observable | See Section 13 |
| Lazy Loading | Eager Loading | Lazy = loaded on demand; Eager = loaded with initial bundle |
| Pure Pipe | Impure Pipe | See Section 5 |
| @Input | @Output | Parent→Child data flow vs Child→Parent event flow |
| Default CD | OnPush CD | See Section 14 |
| NgModule | Standalone Component | See Section 15 |

---

## Final Interview Tips for Angular

1. Be ready to explain **the difference between Observable and Signal**, and WHEN you'd use each — this is now a very common modern Angular interview question.
2. Practice explaining **OnPush change detection** with a concrete scenario (e.g., "why isn't my UI updating when I mutate an array directly").
3. Know **switchMap vs mergeMap vs concatMap vs exhaustMap** with a one-line real-world example each — asked constantly.
4. Be able to build a **Reactive Form with custom validation** live — a very common practical/whiteboard task.
5. Understand **why standalone components are now preferred** over NgModules for new projects.

<!-- examples:start -->
## More examples & practice

This reference gives tables for the RxJS operators, Subjects, guards and NgModules, but little code to run. These examples show the four flattening operators side by side, Subjects with output, an async validator, `CanDeactivate` plus `Resolve`, a signal-based search, and the classic NgModule setup.

### Example 1 — switchMap vs mergeMap vs concatMap vs exhaustMap, side by side (Section 12.2)
The same three clicks and the same slow request, run through each operator. Each request takes 250 ms and the clicks arrive at 100, 200 and 300 ms.
```ts
import { interval, map, take, timer, switchMap, mergeMap, concatMap, exhaustMap } from 'rxjs';

const clicks$ = interval(100).pipe(take(3), map(i => i + 1));        // 1 at 100ms, 2 at 200ms, 3 at 300ms
const request = (id: number) => timer(250).pipe(map(() => `response ${id}`));

clicks$.pipe(switchMap(request)).subscribe(v => console.log('switchMap:', v));
clicks$.pipe(mergeMap(request)).subscribe(v => console.log('mergeMap:', v));
clicks$.pipe(concatMap(request)).subscribe(v => console.log('concatMap:', v));
clicks$.pipe(exhaustMap(request)).subscribe(v => console.log('exhaustMap:', v));
```
| Operator | Responses you receive | Finishes at | Real-world use |
|---|---|---|---|
| switchMap | only `response 3` (1 and 2 were cancelled) | about 550 ms | search as you type |
| mergeMap | `response 1`, `2`, `3` (in the order they finish) | about 550 ms | independent uploads |
| concatMap | `response 1`, `2`, `3` one after another | about 850 ms | saving changes in order |
| exhaustMap | only `response 1` (clicks 2 and 3 were ignored) | about 350 ms | login or submit button |

**Why it matters:** the question is always "what should happen to the old request when a new event arrives": cancel it, run both, queue it, or ignore the new one.

### Example 2 — Subject, BehaviorSubject and ReplaySubject for a late subscriber (Section 12.3)
The note lists the three types in comments. This code shows what a subscriber that arrives late actually receives.
```ts
import { Subject, BehaviorSubject, ReplaySubject } from 'rxjs';

const subject = new Subject<number>();
subject.next(1);
subject.subscribe(v => console.log('Subject', v));        // joins after 1 was sent
subject.next(2);

const behavior = new BehaviorSubject<number>(0);
behavior.next(1);
behavior.subscribe(v => console.log('BehaviorSubject', v)); // gets the current value at once
behavior.next(2);

const replay = new ReplaySubject<number>(2);              // remember the last 2 values
replay.next(1); replay.next(2); replay.next(3);
replay.subscribe(v => console.log('ReplaySubject', v));
replay.next(4);
```
```text
Subject 2
BehaviorSubject 1
BehaviorSubject 2
ReplaySubject 2
ReplaySubject 3
ReplaySubject 4
```
**Why it matters:** use `BehaviorSubject` for "current state" (logged-in user, selected item) because a new component always gets a value straight away.

### Example 3 — Async validator: is this email already taken? (Section 10.2)
The note only shows a synchronous custom validator. A check against the server needs an async validator, which returns an Observable.
```ts
import { AbstractControl, AsyncValidatorFn, ValidationErrors } from '@angular/forms';
import { Observable, catchError, map, of, switchMap, timer } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class EmployeeApi {
  private http = inject(HttpClient);
  emailExists(email: string): Observable<boolean> {
    return this.http.get<boolean>('/api/employees/email-exists', { params: { email } });
  }
}

export function uniqueEmailValidator(api: EmployeeApi): AsyncValidatorFn {
  return (control: AbstractControl): Observable<ValidationErrors | null> => {
    if (!control.value) return of(null);
    return timer(400).pipe(                          // simple debounce: a new keystroke cancels this one
      switchMap(() => api.emailExists(control.value)),
      map(exists => (exists ? { emailTaken: true } : null)),
      catchError(() => of(null))                     // do not block the form if the server fails
    );
  };
}

// In the component
private api = inject(EmployeeApi);
email = new FormControl('', {
  nonNullable: true,
  validators: [Validators.required, Validators.email],
  asyncValidators: [uniqueEmailValidator(this.api)]
});
```
```html
<input [formControl]="email" placeholder="Email">
@if (email.pending) { <small>Checking...</small> }
@if (email.hasError('emailTaken')) { <small>This email is already used</small> }
```
While the request runs, `email.status` is `PENDING`. If the API returns `true`, the status becomes `INVALID` with `{ emailTaken: true }`.

> [!TIP]
> Async validators only run after all sync validators pass, so the server is not called for an empty or badly formatted email.

### Example 4 — Unsaved changes warning with CanDeactivate and a Resolve (Section 9.1)
The guard table lists `CanDeactivate` and `Resolve` but does not show them. Here they protect an edit page.
```ts
// guards and resolver
export interface HasUnsavedChanges { hasUnsavedChanges(): boolean; }

export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = component =>
  !component.hasUnsavedChanges() || confirm('You have unsaved changes. Leave anyway?');

export const employeeResolver: ResolveFn<Employee> = route =>
  inject(EmployeeService).getById(Number(route.paramMap.get('id')));

// routes
{
  path: 'employees/:id/edit',
  component: EmployeeEditComponent,
  canDeactivate: [unsavedChangesGuard],
  resolve: { employee: employeeResolver }       // data is loaded BEFORE the page opens
}

// component
@Component({
  selector: 'app-employee-edit',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `<input [formControl]="name"> <button (click)="save()">Save</button>`
})
export class EmployeeEditComponent implements HasUnsavedChanges {
  private employee: Employee = inject(ActivatedRoute).snapshot.data['employee'];
  name = new FormControl(this.employee.name, { nonNullable: true });

  hasUnsavedChanges() { return this.name.dirty; }
  save() { /* call API, then */ this.name.markAsPristine(); }
}
```
If the user types a new name and clicks another link, a confirm box appears. After Save, `markAsPristine()` lets navigation continue silently.

**Why it matters:** with the resolver the component always starts with data, so there is no half-empty page and no loading flags.

### Example 5 — Search box with RxJS inside and signals outside (Section 13 interop)
Signals are good for state in the template. RxJS is good for timing. `toSignal()` joins them and unsubscribes automatically.
```ts
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, startWith, switchMap } from 'rxjs';

@Component({
  selector: 'app-employee-search',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <input [formControl]="search" placeholder="Search employees">
    <p>{{ count() }} result(s)</p>
    <ul>
      @for (e of results(); track e.id) { <li>{{ e.name }}</li> } @empty { <li>No matches</li> }
    </ul>
  `
})
export class EmployeeSearchComponent {
  private api = inject(EmployeeService);          // has search(term): Observable<Employee[]>
  search = new FormControl('', { nonNullable: true });

  results = toSignal(
    this.search.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(term => this.api.search(term))
    ),
    { initialValue: [] as Employee[] }
  );
  count = computed(() => this.results().length);
}
```
Typing "ra" quickly sends one request for `ra` after 300 ms of silence. The list and the count update together. There is no `subscribe` and no `ngOnDestroy`.

### Example 6 — The classic NgModule app with a lazy feature module (Section 15)
The note shows only `AppModule`. This is the full NgModule way, in case you work on an older code base.
```ts
// main.ts
platformBrowserDynamic().bootstrapModule(AppModule).catch(err => console.error(err));

// app.module.ts
@NgModule({
  declarations: [AppComponent, HomeComponent],
  imports: [BrowserModule, AppRoutingModule],
  providers: [provideHttpClient(withInterceptorsFromDi())],   // replaces HttpClientModule (deprecated in v18)
  bootstrap: [AppComponent]
})
export class AppModule {}

// app-routing.module.ts
const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'employees', loadChildren: () => import('./employees/employees.module').then(m => m.EmployeesModule) }
];
@NgModule({ imports: [RouterModule.forRoot(routes)], exports: [RouterModule] })
export class AppRoutingModule {}

// employees/employees.module.ts  (lazy feature module)
@NgModule({
  declarations: [EmployeeListComponent, EmployeeDetailComponent],
  imports: [CommonModule, ReactiveFormsModule, EmployeesRoutingModule]
})
export class EmployeesModule {}

// employees/employees-routing.module.ts
const routes: Routes = [
  { path: '', component: EmployeeListComponent },
  { path: ':id', component: EmployeeDetailComponent }
];
@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class EmployeesRoutingModule {}
```
> [!WARNING]
> In Angular 19 and later, components are standalone by default. A component that is listed in `declarations` of an NgModule must be written with `standalone: false`.

**Why it matters:** compare the number of files with the standalone version (`loadChildren` pointing to a routes array). That difference is why standalone is the new default.

### Practice
1. A "Pay" button must not send two payments if the user double-clicks. Which operator, and how?
   **Answer:** `exhaustMap`:
   ```ts
   fromEvent(button, 'click').pipe(exhaustMap(() => this.api.pay(order))).subscribe();
   ```
2. A new component must always get the last selected department, even if it is created after the selection. Which Subject type?
   **Answer:** `BehaviorSubject<Department | null>(null)` (current value), or `ReplaySubject<Department>(1)` if there is no sensible initial value.
3. Write a pure pipe `initials` that turns `"Raj Kumar"` into `"RK"`.
   **Answer:**
   ```ts
   @Pipe({ name: 'initials', standalone: true })
   export class InitialsPipe implements PipeTransform {
     transform(value: string): string {
       return value.split(' ').filter(Boolean).map(w => w[0].toUpperCase()).join('');
     }
   }
   ```
<!-- examples:end -->
