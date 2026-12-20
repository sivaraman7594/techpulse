<!-- part: Complete guides -->
# Angular complete guide material (Claude)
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

# 1. Angular Fundamentals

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

# 2. Components — The Building Block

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

# 3. Data Binding (All 4 Types)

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

# 4. Directives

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

# 5. Pipes (Transform Data in Templates)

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

# 6. Component Communication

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

# 7. Lifecycle Hooks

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

# 8. Services & Dependency Injection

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

# 9. Routing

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

# 10. Forms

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

# 11. HTTP Client & Interceptors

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

# 12. RxJS & Observables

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

# 13. Signals (Angular 16+, the modern reactivity model)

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

# 14. Change Detection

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

# 15. Modules (NgModule — legacy but still widely used)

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

# 16. Lazy Loading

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

# 17. State Management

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

# 18. Content Projection (ng-content)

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

# 19. Testing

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

# 20. Performance Optimization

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

# 21. Angular CLI Commands Cheat Sheet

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

# 22. Angular Version Evolution (Quick Context)

| Version | Notable Feature |
|---|---|
| Angular 2 | Complete rewrite from AngularJS, TypeScript-based |
| Angular 9 | Ivy renderer became default |
| Angular 14 | Standalone components introduced (preview) |
| Angular 16 | Signals introduced |
| Angular 17 | New control flow (@if/@for/@switch), standalone as default in CLI |
| Angular 18+ | Signals maturing further, zoneless change detection (experimental → stabilizing) |

---

# 23. Quick-Fire Angular Differences Table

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
