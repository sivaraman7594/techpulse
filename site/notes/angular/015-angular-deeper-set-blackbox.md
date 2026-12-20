<!-- part: Interview Q&A -->
# Angular deeper set (blackbox)
> From your notes · Angular · blackbox · updated 25 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A deep dive into Angular internals: Zone.js and change detection, content projection, dynamic components, custom directives, DI providers and injectors, routing strategies, custom form controls and advanced HTTP/RxJS patterns.

```mermaid
flowchart TD
    A["Browser event or async task"] --> B["Zone.js notices"]
    B --> C["ApplicationRef.tick"]
    C --> D["Change detection from root"]
    D --> E["Default: check all components"]
    D --> F["OnPush: check only dirty ones"]
    E --> G["DOM updated"]
    F --> G
```

### Key points
- **Zone.js**: patches async APIs so Angular knows when to run change detection.
- **OnPush**: skips a component unless an input reference changes, an event fires, or a signal or async pipe updates.
- **Content projection**: `ng-content` lets a parent supply the inner markup.
- **Dynamic components**: created at runtime with `ViewContainerRef.createComponent`.
- **Custom structural directive**: uses `TemplateRef` and `ViewContainerRef`.
- **Providers**: `useClass`, `useValue`, `useFactory`, `useExisting`.
- **Hierarchical injectors**: element, environment and root levels decide instances.
- **InjectionToken**: injects non-class values like config.
- **ControlValueAccessor**: makes a custom form control work with Angular forms.

### Quick example
```typescript
import { InjectionToken, inject } from '@angular/core';

export const API_URL = new InjectionToken<string>('API_URL');

// bootstrapApplication(App, { providers: [{ provide: API_URL, useValue: '/api' }] });

class DataService {
  base = inject(API_URL);
}
// new DataService().base -> "/api"
```

> [!TIP]
> Explain change detection as "Zone.js tells Angular when, the strategy decides which components"; it is a favorite deep question.
<!-- visual:end -->

## COMPLETE ANGULAR GUIDE: ALL TOPICS COVERED (Deep Dive 2024)

## 📋 **COMPLETE TOPICS LIST** (100% Coverage)

```
1. Angular Fundamentals
2. Components (Deep Dive)
3. Templates & Data Binding
4. Directives (All Types)
5. Services & DI
6. Modules & NgModules
7. Routing & Navigation (Advanced)
8. Forms (Template + Reactive + Custom)
9. HTTP Client & RxJS
10. Pipes (Built-in + Custom + Pure/Impure)
11. Lifecycle Hooks
12. Change Detection
13. State Management (NgRx, Signals)
14. Lazy Loading & Preloading
15. Animations
16. Internationalization (i18n)
17. Testing (Unit + E2E + Component)
18. Build & Deployment
19. Performance Optimization
20. Angular CLI (All Commands)
21. Standalone Components (New)
22. Signals (Angular 16+)
23. Control Flow (@if, @for, @switch)
24. Deferred Loading
25. Angular Material & CDK
26. PWA Support
27. Server-Side Rendering (SSR)
28. Micro Frontends
29. Custom Schematics
30. Real-World Enterprise Patterns
```

---

## **1. ANGULAR FUNDAMENTALS (Deep Dive)**

### **Angular Architecture Layers**
```
┌─────────────────────────────────────┐
│            Templates                 │ ← View Layer
├─────────────────────────────────────┤
│        Components/Directives         │ ← Component Layer
├─────────────────────────────────────┤
│            Services                  │ ← Service Layer
├─────────────────────────────────────┤
│      Dependency Injection (DI)       │ ← Core Layer
├─────────────────────────────────────┤
│         Change Detection             │ ← Runtime Layer
└─────────────────────────────────────┘
```

### **Zone.js & Change Detection Strategy**
```typescript
// app.component.ts
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush, // Default: Default
  template: `...`
})
export class AppComponent {
  // OnPush only checks when:
  // 1. Input reference changes
  // 2. Event occurs
  // 3. Observable emits via async pipe
  // 4. Manual trigger
}
```

### **Zone.js Deep Understanding**
```typescript
// Custom zone patching
import 'zone.js'; // Monkey patches async APIs

// What Zone.js patches:
- setTimeout/setInterval
- Promise
- addEventListener
- XMLHttpRequest/Fetch
- Animations

// Detect stable zone
import { NgZone } from '@angular/core';

constructor(private ngZone: NgZone) {
  this.ngZone.onStable.subscribe(() => {
    console.log('Zone is stable - perfect for heavy computations');
  });
}
```

---

## **2. COMPONENTS (COMPLETE COVERAGE)**

### **All Component Decorators & Properties**
```typescript
@Component({
  selector: '[appDynamic]', // Attribute selector
  standalone: true,         // Angular 14+
  template: `...`,          // Inline template
  templateUrl: '...',       // External template
  styleUrls: ['...'],       // Multiple styles
  styles: [`.class { color: red; }`], // Inline styles
  encapsulation: ViewEncapsulation.None, // None | Emulated | ShadowDom
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {                   // Host bindings
    '[class.active]': 'isActive',
    '(click)': 'onClick()',
    '[attr.data-id]': 'id'
  },
  hostDirectives: [         // Angular 17+
    {
      directive: HighlightDirective,
      inputs: ['highlightColor: color']
    }
  ],
  providers: [UserService], // Component-level DI
  viewProviders: [UserService], // Only for ViewChildren
  imports: [CommonModule, RouterModule], // Standalone only
  preserveWhitespaces: true
})
```

### **Content Projection (ng-content & ng-template)**
```html
<!-- parent.component.html -->
<div class="card">
  <div class="header">
    <ng-content select="[slot=header]"></ng-content>
  </div>
  <ng-content></ng-content>
  <div class="footer">
    <ng-content select="[slot=footer]"></ng-content>
  </div>
</div>

<!-- Usage -->
<app-card>
  <h2 slot="header">Title</h2>
  <p>Main content</p>
  <small slot="footer">Footer</small>
</app-card>
```

### **Dynamic Component Loading**
```typescript
// component-factory.component.ts
import { ComponentFactoryResolver, ViewContainerRef, ComponentRef } from '@angular/core';

export class DynamicComponentLoader {
  constructor(
    private cfr: ComponentFactoryResolver,
    private vcRef: ViewContainerRef
  ) {}

  loadComponent(componentClass: any): ComponentRef<any> {
    const factory = this.cfr.resolveComponentFactory(componentClass);
    const componentRef = this.vcRef.createComponent(factory);
    return componentRef;
  }
}
```

---

## **3. TEMPLATES & DATA BINDING (ADVANCED)**

### **All Binding Syntax**
```html
<!-- 1. Interpolation -->
{{ expression | pipe }}

<!-- 2. Property Binding -->
[property]="expression"
[property]="@HostBinding('property')"

<!-- 3. Event Binding -->
(event)="handler($event)"
(event)="handler()"

<!-- 4. Two-way Binding -->
[(ngModel)]="property"
[(CUSTOM_DIRECTIVE)]="property"

<!-- 5. Attribute Binding -->
[attr.aria-label]="label"
[style.color]="color"
[class.active]="isActive"
[style.--custom-prop]="value"

<!-- 6. Template Reference -->
#templateRef="ngForm"
#viewChild

<!-- 7. Function Binding -->
(click)="complexMethod($event, user)"
```

### **Template Context ($implicit, $index, etc.)**
```html
<div *ngFor="let item of items; 
             trackBy: trackByFn; 
             let i = index;
             let first = first;
             let last = last;
             let even = even;
             let odd = odd;
             let count = count">
  {{ i }}: {{ item.name }} {{ first ? '(First)' : '' }}
</div>
```

---

## **4. DIRECTIVES (ALL TYPES)**

### **4 Directive Categories**

| Type | Purpose | Example |
|------|---------|---------|
| **Components** | UI Building Blocks | `@Component` |
| **Attribute** | Modify Element Behavior | `@Directive({selector: '[appIf]'})` |
| **Structural** | Manipulate DOM Structure | `*ngIf`, `*ngFor` |
| **Host** | Angular 17+ Host Directives | `hostDirectives` |

### **Custom Structural Directive (Like *ngIf)**
```typescript
// unless.directive.ts
@Directive({
  selector: '[appUnless]'
})
export class UnlessDirective {
  private hasView = false;

  constructor(
    private templateRef: TemplateRef<any>,
    private viewContainer: ViewContainerRef
  ) {}

  @Input() set appUnless(condition: boolean) {
    if (!condition && !this.hasView) {
      this.viewContainer.createEmbeddedView(this.templateRef);
      this.hasView = true;
    } else if (condition && this.hasView) {
      this.viewContainer.clear();
      this.hasView = false;
    }
  }
}
```

**Usage**
```html
<p appUnless="isHidden">Show when NOT hidden</p>
```

### **Host Directives (Angular 17+)**
```typescript
// highlight-host.directive.ts
@Directive({
  selector: '[appHighlightHost]',
  standalone: true,
  host: {
    '[style.background]': 'highlightColor',
    '[class.highlight]': 'true'
  }
})
export class HighlightHostDirective {
  @Input() highlightColor = 'yellow';
}
```

---

## **5. SERVICES & DEPENDENCY INJECTION**

### **All Provider Types**
```typescript
// 1. Class Provider (Default)
providers: [UserService]

// 2. Value Provider
providers: [{ provide: 'API_URL', useValue: 'https://api.com' }]

// 3. Factory Provider
providers: [{
  provide: 'CONFIG',
  useFactory: (http: HttpClient) => ({ http }),
  deps: [HttpClient]
}]

// 4. Alias Provider
providers: [{ provide: OldService, useExisting: NewService }]

// 5. Multi Provider
providers: [{
  provide: LOGGER_PROVIDERS,
  useClass: ConsoleLogger,
  multi: true
}]

// 6. Existing Provider
providers: [{ provide: NewService, useExisting: OldService }]
```

### **Hierarchical Injectors**
```typescript
// Creates injector tree:
// RootInjector → AppModule → FeatureModule → Component
@Component({
  providers: [UserService] // Component-level (destroyed with component)
})
export class UserComponent { }
```

### **Injection Tokens**
```typescript
// injection-token.service.ts
import { InjectionToken } from '@angular/core';

export const API_CONFIG = new InjectionToken<ApiConfig>('API_CONFIG');

export interface ApiConfig {
  baseUrl: string;
  timeout: number;
}

// In module
@NgModule({
  providers: [{
    provide: API_CONFIG,
    useValue: { baseUrl: 'https://api.com', timeout: 5000 }
  }]
})

// In service
constructor(@Inject(API_CONFIG) private config: ApiConfig) {}
```

---

## **6. MODULES & NGMODULES (COMPLETE)**

### **Module Types**
```
CoreModule     → Singletons (HTTP, BrowserModule)
SharedModule   → Pipes, Directives, Components (No declarations)
FeatureModule  → Lazy loaded features
RoutingModule  → Route definitions
```

### **Complete Feature Module**
```typescript
// user.module.ts
@NgModule({
  declarations: [UserListComponent, UserDetailComponent],
  imports: [
    CommonModule,
    FormsModule,
    UserRoutingModule,
    SharedModule.forRoot() // Feature flags
  ],
  providers: [
    { provide: WINDOW, useValue: window }
  ],
  exports: [UserListComponent] // For other modules
})
export class UserModule { }
```

### **Dynamic Module Loading**
```typescript
// module-loader.service.ts
loadFeatureModule(feature: string): Observable<any> {
  return this.loader.loadChildren(feature);
}
```

---

## **7. ROUTING & NAVIGATION (ADVANCED)**

### **Complete Route Configuration**
```typescript
const routes: Routes = [
  // 1. Basic
  { path: 'home', component: HomeComponent },
  
  // 2. Parameterized
  { path: 'user/:id', component: UserDetailComponent },
  
  // 3. Query Params
  { path: 'search', component: SearchComponent },
  
  // 4. Nested (Children)
  {
    path: 'admin',
    component: AdminComponent,
    canActivate: [AuthGuard],
    canActivateChild: [AdminGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      { 
        path: 'users', 
        loadChildren: () => import('./users/users.module').then(m => m.UsersModule)
      }
    ]
  },
  
  // 5. Lazy Loading
  { 
    path: 'products',
    loadChildren: () => import('./products/products.module').then(m => m.ProductsModule)
  },
  
  // 6. Wildcard
  { path: '**', component: NotFoundComponent }
];
```

### **Custom Route Reuse Strategy**
```typescript
// route-reuse.service.ts
@Injectable()
export class CustomRouteReuseStrategy implements RouteReuseStrategy {
  private handlers = new Map<string, DetachedRouteHandle>();

  shouldDetach(route: ActivatedRouteSnapshot): boolean {
    return route.data['reuse'] ?? false;
  }

  store(route: ActivatedRouteSnapshot, handle: DetachedRouteHandle): void {
    this.handlers.set(this.getRouteKey(route), handle);
  }

  shouldAttach(route: ActivatedRouteSnapshot): boolean {
    return this.handlers.has(this.getRouteKey(route));
  }

  retrieve(route: ActivatedRouteSnapshot): DetachedRouteHandle | null {
    return this.handlers.get(this.getRouteKey(route)) || null;
  }

  shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    return future.routeConfig === curr.routeConfig;
  }

  private getRouteKey(route: ActivatedRouteSnapshot): string {
    return route.pathFromRoot.map(r => r.url).join('/');
  }
}
```

### **Location Strategy**
```typescript
// app.module.ts
RouterModule.forRoot(routes, {
  enableTracing: false, // Debug mode
  useHash: true,        // #/path (for GitHub pages)
  preloadingStrategy: PreloadAllModules, // Eager preload
  relativeLinkResolution: 'legacy' // Angular 15+
})
```

---

## **8. FORMS (TEMPLATE + REACTIVE + CUSTOM)**

### **Reactive Forms with Dynamic Controls**
```typescript
export class DynamicFormComponent {
  form: FormGroup;

  constructor(private fb: FormBuilder) {
    this.form = this.fb.group({
      name: ['', Validators.required],
      emails: this.fb.array([
        this.fb.control('', [Validators.email])
      ])
    });
  }

  get emails() {
    return this.form.get('emails') as FormArray;
  }

  addEmail() {
    this.emails.push(this.fb.control('', [Validators.email]));
  }

  removeEmail(index: number) {
    this.emails.removeAt(index);
  }
}
```

```html
<div formArrayName="emails">
  <div *ngFor="let email of emails.controls; let i = index" [formControlName]="i">
    <input [formControlName]="i" placeholder="Email {{i+1}}">
    <button (click)="removeEmail(i)">Remove</button>
  </div>
</div>
<button (click)="addEmail()">Add Email</button>
```

### **Custom Form Control**
```typescript
// star-rating.component.ts
@Component({
  selector: 'app-star-rating',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => StarRatingComponent),
      multi: true
    }
  ]
})
export class StarRatingComponent implements ControlValueAccessor {
  @Input() maxRating = 5;
  @Input() rating = 0;
  onChange = (rating: number) => {};
  onTouched = () => {};

  writeValue(value: number): void {
    this.rating = value || 0;
  }

  registerOnChange(fn: any): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  setRating(rating: number) {
    this.rating = rating;
    this.onChange(rating);
    this.onTouched();
  }
}
```

---

## **9. HTTP CLIENT & RXJS (ADVANCED PATTERNS)**

### **Complete HTTP Service with RxJS Operators**
```typescript
// data.service.ts
export class DataService {
  constructor(private http: HttpClient) {}

  // 1. Pagination + Search
  getUsers(params: {
    page: number;
    size: number;
    search?: string;
  }): Observable<PagedResult<User>> {
    return this.http.get<PagedResult<User>>('/api/users', { params }).pipe(
      tap(data => console.log('Users loaded:', data)),
      shareReplay(1), // Cache last emission
      catchError(this.handleError)
    );
  }

  // 2. Retry with exponential backoff
  saveUser(user: User): Observable<User> {
    return this.http.post<User>('/api/users', user).pipe(
      retry({
        count: 3,
        delay: (error, retryCount) => 
          timer(retryCount * 1000)
      }),
      catchError(this.handleError)
    );
  }

  // 3. SwitchMap for search-as-you-type
  searchUsers(query$: Observable<string>): Observable<User[]> {
    return query$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(query => this.http.get<User[]>(`/api/users?q=${query}`))
    );
  }

  // 4. Combine multiple APIs
  loadDashboard(): Observable<DashboardData> {
    return combineLatest([
      this.getUsers({ page: 1, size: 5 }),
      this.getStats()
    ]).pipe(
      map(([users, stats]) => ({ users, stats }))
    );
  }
}
```

### **HTTP Interceptors Chain**
```typescript
// Complete interceptor chain
export const httpInterceptorProviders = [
  { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true },
  { provide: HTTP_INTERCEPTORS, useClass: LoaderInterceptor, multi: true },
  { provide: HTTP_INTERCEPTORS, useClass: CacheInterceptor, multi: true },
  { provide: HTTP_INTERCEPTORS, useClass: ErrorInterceptor, multi: true }
];
```

---

## **10. PIPES (PURE vs IMPURE + ASYNC)**

### **Pure vs Impure Pipes**
```typescript
@Pipe({ name: 'search', pure: false }) // Re-runs every change detection
export class SearchPipe implements PipeTransform {
  transform(items: Item[], search: string): Item[] {
    return items.filter(item => 
      item.name.includes(search)
    );
  }
}

@Pipe({ name: 'expensiveCalc', pure: true }) // Only when input changes
export class ExpensivePipe implements PipeTransform {
  transform(value: number): number {
    // Heavy computation - cached
    return Math.sqrt(value);
  }
}
```

### **Async Pipe Mastery**
```html
<!-- Auto-subscribe/unsubscribe -->
<div *ngIf="user$ | async as user; else loading">
  {{ user.name }}
</div>

<ng-template #loading>Loading...</ng-template>

<!-- Multiple observables -->
<div *ngIf="{
  user: user$ | async,
  orders: orders$ | async
} as data">
  {{ data.user.name }} has {{ data.orders.length }} orders
</div>
```

---

## **11. LIFECYCLE HOOKS (DETAILED FLOW)**

```
1. Constructor()           // DI only, no Angular context
2. ngOnChanges()           // @Input changes (except first)
3. ngOnInit()              // After first ngOnChanges
4. ngDoCheck()             // Every change detection
5. ngAfterContentInit()    // Content projected
6. ngAfterContentChecked() // Content checked
7. ngAfterViewInit()       // View + children ready
8. ngAfterViewChecked()    // View checked
9. ngOnDestroy()           // Cleanup
```

### **Practical Lifecycle Usage**
```typescript
export class ProductDetailComponent 
  implements OnInit, OnDestroy, OnChanges {
  
  @Input() productId: number;
  private destroy$ = new Subject<void>();
  product$ = this.dataService.getProduct(this.productId);

  ngOnChanges(changes: SimpleChanges) {
    if (changes['productId'] && !changes['productId'].first
	
  ngOnChanges(changes: SimpleChanges) {
    if (changes['productId'] && !changes['productId'].firstChange) {
      // Re-fetch when ID changes
      this.loadProduct();
    }
  }

  ngOnInit() {
    this.loadProduct();
  }

  ngAfterViewInit() {
    // Charts, third-party libs, animations
    this.initChart();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadProduct() {
    this.product$ = this.dataService.getProduct(this.productId)
      .pipe(takeUntil(this.destroy$));
  }
}
```

---

## **12. CHANGE DETECTION (ADVANCED STRATEGIES)**

### **Change Detection Trees**
```
RootComponent (Default)
├── Child1 (OnPush) ── Only checks on:
│   ├── Input changes
│   ├── Events
│   ├── Observables (async pipe)
│   └── Manual markForCheck()
└── Child2 (Default)
```

### **Manual Change Detection**
```typescript
import { ChangeDetectorRef } from '@angular/core';

constructor(private cdr: ChangeDetectorRef) {}

ngAfterViewChecked() {
  // Dangerous - avoid if possible
  this.cdr.detectChanges();
}

// Better: OnPush + markForCheck
updateDataOutsideZone() {
  this.ngZone.runOutsideAngular(() => {
    setTimeout(() => {
      this.data = newData;
      this.cdr.markForCheck(); // Only marks path to this component
    });
  });
}
```

### **Custom Change Detection Strategy**
```typescript
@Injectable()
export class CustomChangeDetectionStrategy extends ChangeDetectionStrategy {
  checkNoChanges() {
    // Custom logic
  }
}
```

---

## **13. STATE MANAGEMENT (NGXS + NGXS + SIGNALS)**

### **NGXS (Simpler than NgRx)**
```typescript
// user.state.ts
@State<UserStateModel>({
  name: 'user',
  defaults: {
    users: [],
    selectedUser: null,
    loading: false
  }
})
@Injectable()
export class UserState {
  @Action(UserLoad)
  load({ patchState }: StateContext<UserStateModel>, { id }: UserLoad) {
    patchState({ loading: true });
    return this.userService.getUser(id).pipe(
      tap(user => patchState({ 
        selectedUser: user, 
        loading: false 
      }))
    );
  }

  @Action(UserSearch)
  search({ patchState, getState }: StateContext<UserStateModel>, { query }: UserSearch) {
    const state = getState();
    patchState({
      users: state.users.filter(u => u.name.includes(query))
    });
  }
}
```

**Component Usage**
```typescript
// user.component.ts
constructor(private store: Store) {}

ngOnInit() {
  this.users$ = this.store.select(state => state.user.users);
  this.selectedUser$ = this.store.select(state => state.user.selectedUser);
}

selectUser(id: number) {
  this.store.dispatch(new UserLoad(id));
}
```

### **Angular Signals (Angular 16+) - NEW**
```typescript
// signals.component.ts
import { signal, computed, effect } from '@angular/core';

export class CounterComponent {
  count = signal(0);
  doubleCount = computed(() => this.count() * 2);
  message = signal('Hello');

  constructor() {
    // Auto-cleanup effect
    effect(() => {
      console.log(`Count changed: ${this.count()}, Double: ${this.doubleCount()}`);
    });
  }

  increment() {
    this.count.update(c => c + 1);
  }

  // Computed with params
  getMessage(name: string) {
    return computed(() => `${this.message()} ${name}`);
  }
}
```

**Template Usage**
```html
<p>Count: {{ count() }}</p>
<p>Double: {{ doubleCount() }}</p>
<button (click)="increment()">+</button>
```

---

## **14. LAZY LOADING & PRELOADING**

### **Advanced Lazy Loading**
```typescript
// app-routing.module.ts
const routes: Routes = [
  {
    path: 'admin',
    loadChildren: () => import('./admin/admin.module').then(m => m.AdminModule),
    data: { preload: true, roles: ['admin'] }
  }
];

// Custom Preloading Strategy
@Injectable()
export class SelectivePreloadingStrategy implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<any>): Observable<any> {
    if (route.data['preload']) {
      return load();
    }
    return of(null);
  }
}
```

**Module with Route Data**
```typescript
// admin.module.ts
const adminRoutes: Routes = [
  {
    path: '',
    component: AdminComponent,
    canActivate: [RoleGuard],
    data: { roles: ['admin'] }
  }
];
```

---

## **15. ANIMATIONS**

### **Complete Animation API**
```typescript
import { trigger, state, style, transition, animate, 
         query, stagger, animateChild, group } from '@angular/animations';

@Component({
  animations: [
    trigger('listAnimation', [
      transition('* <=> *', [
        query(':enter', [
          style({ opacity: 0, transform: 'translateY(-15px)' }),
          stagger(100, [
            animate('0.5s ease-out', 
              style({ opacity: 1, transform: 'translateY(0)' })
            )
          ])
        ], { optional: true }),
        
        query(':leave', [
          animate('0.3s ease-in', 
            style({ opacity: 0, transform: 'translateY(-15px)' })
          )
        ], { optional: true })
      ])
    ])
  ]
})
```

**Usage**
```html
<ul [@listAnimation]="users.length">
  <li *ngFor="let user of users">{{ user.name }}</li>
</ul>
```

### **Route Transition Animations**
```typescript
// Route animations
export const slideInAnimation = trigger('routeAnimations', [
  transition('Home => Profile', [
    animate('0.5s', style({ transform: 'translateX(100%)' }))
  ]),
  transition('Profile => Home', [
    animate('0.5s', style({ transform: 'translateX(-100%)' }))
  ])
]);
```

---

## **16. INTERNATIONALIZATION (i18n)**

### **Angular i18n Setup**
```bash
# Extract messages
ng extract-i18n --out-file=src/locale/messages.xlf

# Build for locale
ng build --locales=fr --i18n-format=xlf
```

**Template**
```html
<h1 i18n="@@title">Welcome to our app</h1>
<p i18n="@@description">
  This is a {{ userCount, plural, 
    =0 {no users}
    =1 {one user}
    other {# users}
  }} app.
</p>
```

**Runtime i18n (with Transloco)**
```typescript
// transloco.service.ts
this.transloco.selectTranslation('common.errors.404');
```

---

## **17. TESTING (UNIT + E2E + COMPONENT)**

### **Unit Tests (Jasmine + Karma)**
```typescript
// user.service.spec.ts
describe('UserService', () => {
  let service: UserService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [UserService, { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true }]
    });
    service = TestBed.inject(UserService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  it('should fetch users', (done: DoneFn) => {
    service.getUsers().subscribe(users => {
      expect(users.length).toBe(2);
      done();
    });

    const req = httpMock.expectOne('/api/users');
    expect(req.request.method).toBe('GET');
    req.flush([{ id: 1, name: 'John' }, { id: 2, name: 'Jane' }]);
  });
});
```

### **Component Testing (Angular 14+)**
```typescript
// user-list.component.spec.ts
@Component({
  template: `<app-user-list [users]="users"></app-user-list>`,
  standalone: true,
  imports: [UserListComponent]
})
class TestHostComponent {
  @ViewChild(UserListComponent) userList!: UserListComponent;
  users = [{ id: 1, name: 'John' }];
}

describe('UserListComponent', () => {
  it('renders users', () => {
    fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
    
    expect(fixture.nativeElement.querySelectorAll('li').length).toBe(1);
  });
});
```

### **E2E Testing (Cypress/Protractor)**
```typescript
// user-list.e2e.spec.ts
describe('User List', () => {
  beforeEach(() => cy.visit('/users'));

  it('should load users', () => {
    cy.get('app-user-list li').should('have.length.gte', 1);
    cy.get('app-user-list li:first').contains('John');
  });

  it('should search users', () => {
    cy.get('input[placeholder="Search"]').type('John');
    cy.get('app-user-list li').should('have.length', 1);
  });
});
```

---

## **18. BUILD & DEPLOYMENT**

### **Angular CLI Build Commands**
```bash
# Development
ng serve --port 4201 --host 0.0.0.0

# Production builds
ng build --configuration production --base-href=/my-app/
ng build --prod --aot --build-optimizer --source-map=false

# AOT Compilation
ng build --aot  # Ahead-of-Time (default in prod)

# Different environments
ng build --configuration=staging
ng build --configuration=development

# Service Worker (PWA)
ng generate pwa

# Analyze bundle
ng build --stats-json
npx webpack-bundle-analyzer dist/my-app/stats.json
```

### **angular.json Build Configurations**
```json
"configurations": {
  "production": {
    "budgets": [
      {
        "type": "initial",
        "maximumWarning": "500kb",
        "maximumError": "1mb"
      }
    ],
    "outputHashing": "all",
    "sourceMap": false,
    "namedChunks": false,
    "aot": true,
    "buildOptimizer": true
  }
}
```

---

## **19. PERFORMANCE OPTIMIZATION**

### **Bundle Analysis & Optimization**
```
1. Lazy Loading (Route + Dynamic Imports)
2. Tree Shaking (AOT + Build Optimizer)
3. OnPush Change Detection
4. TrackBy in ngFor
5. Async Pipe (Auto-unsubscribe)
6. Pure Pipes
7. Web Workers (Heavy computations)
8. Server-Side Rendering (SSR)
9. Service Worker Caching
```

### **TrackBy Performance**
```typescript
trackByFn(index: number, item: any): any {
  return item.id; // Stable identifier
}

// WRONG (recreates DOM)
*ngFor="let item of items; trackBy: index"

// CORRECT
*ngFor="let item of items; trackBy: trackByFn"
```

### **Web Workers Example**
```typescript
// heavy-computation.worker.ts
self.onmessage = ({ data }) => {
  const result = heavyComputation(data);
  self.postMessage(result);
};

// Component
loadHeavyData() {
  const worker = new Worker(new URL('./heavy-computation.worker', import.meta.url));
  worker.onmessage = ({ data }) => {
    this.results = data;
    this.cdr.markForCheck();
  };
  worker.postMessage(this.inputData);
}
```

---

## **20. ANGULAR CLI (ALL COMMANDS)**

```bash
# Generate
ng generate component heroes --standalone
ng generate directive highlight
ng generate pipe search
ng generate service data --skip-tests
ng generate interface model/user
ng generate enum model/role
ng generate guard auth --implements=CanActivate
ng generate resolver user
ng generate interceptor auth
ng generate library shared

# Schematics
ng generate @schematics/angular:module --routing

# Build & Serve
ng serve --configuration=production
ng build --watch
ng test --watch
ng e2e

# Update
ng update @angular/core @angular/cli
ng version

# Analyze
ng build --stats-json
```

---

## **21. STANDALONE COMPONENTS (ANGULAR 14+)**

### **Migration to Standalone**
```typescript
// OLD Module-based
@NgModule({
  declarations: [MyComponent],
  imports: [CommonModule, FormsModule]
})

// NEW Standalone
@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  // ...
})
```

### **Standalone Bootstrap (Angular 15+)**
```typescript
// main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';

bootstrapApplication(AppComponent, {
  providers: [
    provideRouter(routes),
    provideHttpClient(),
    importProvidersFrom(BrowserAnimationsModule)
  ]
});
```

---

## **22. SIGNALS & NEW CONTROL FLOW (Angular 17+)**

### **New Control Flow Syntax**
```html
<!-- OLD -->
<div *ngIf="user; else noUser">
  {{ user.name }}
</div>
<ng-template #noUser>No user</ng-template>

<!-- NEW Angular 17+ -->
@if (user) {
  <div>{{ user.name }}</div>
} @else {
  <p>No user</p>
}

@for (user of users; track user.id) {
  <div>{{ user.name }}</div>
} @empty {
  <p>No users</p>
}

@switch (status) {
  @case ('loading') { <p>Loading...</p> }
  @case ('success') { <p>Success!</p> }
  @default { <p>Unknown</p> }
}
```

### **Deferred Loading (Angular 17.1+)**
```html
<!-- Lazy load heavy content -->
<div #deferredContent>
  @defer (on viewport) {
    <app-heavy-chart></app-heavy-chart>
  } @placeholder {
    <div>Loading chart...</div>
  } @error {
    <div>Chart failed to load</div>
  }
</div>
```

---

## **23. ANGULAR MATERIAL & CDK**

### **Complete Material Setup**
```bash
ng add @angular/material
```

```typescript
// material.module.ts
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';

@NgModule({
  imports: [
    MatToolbarModule,
    MatButtonModule,
    MatCardModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule
  ]
})
```

### **CDK Features**
```typescript
// Drag & Drop
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';

drop(event: CdkDragDrop<string[]>) {
  moveItemInArray(this.items, event.previousIndex, event.currentIndex);
}
```

---

## **24. PWA SUPPORT**

```bash
ng generate pwa
```

**ngsw-config.json**
```json
{
  "index": "/index.html",
  "assetGroups": [
    {
      "name": "app",
      "installMode": "prefetch",
      "resources": {
        "files": ["/favicon.ico", "/index.html"]
      }
    }
  ],
  "dataGroups": [
    {
      "name": "api",
      "urls": ["/api/**"],
      "cacheConfig": {
        "strategy": "freshness",
        "maxSize": 100,
        "maxAge": "1h"
      }
    }
  ]
}
```

---

## **25. SERVER-SIDE RENDERING (SSR/SSG)**

```bash
ng add @angular/ssr
```

**app.config.ts**
```typescript
export const appConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(),
    provideClientHydration()
  ]
};
```

---

## **26. MICRO FRONTENDS**

### **Module Federation (Webpack 5)**
```typescript
// webpack.config.js
new ModuleFederationPlugin({
  name: 'shell',
  remotes: {
    mfe1: 'mfe1@http://localhost:4201/remoteEntry.js'
  }
});
```

---

## **27. CUSTOM SCHEMATICS**

```typescript
// collection.json
{
  "schematics": {
    "ng-generate-smart-component": {
      "factory": "./smart-component/schema#smartComponentGenerator"
    }
  }
}
```

---

## **28. ENTERPRISE PATTERNS**

### **Clean Architecture**
```
app/
├── core/          # Singletons (Services, Guards)
├── shared/        # Common UI (Pipes, Directives)
├── features/      # Feature modules
├── shell/         # Layout, Routing
└── data/          # API layer
```

### **Smart vs Dumb Components**
```
Smart (Container)    Dumb (Presentational)
├── Fetches data     ├── Pure UI
├── Manages state    ├── Props only
├── Complex logic    ├── Reusable
└── Few templates    └── Rich templates
```

---

## **29. BEST PRACTICES CHECKLIST**

```
✅ Use OnPush change detection
✅ Always use trackBy with ngFor
✅ Prefer async pipe over .subscribe()
✅ Lazy load feature modules
✅ Use standalone components (new apps)
✅ Implement proper error boundaries
✅ Use Signals for new components
✅ Write tests (80% coverage)
✅ Bundle analysis regularly
✅ Use ESLint + Prettier
✅ Environment-specific configs
✅ i18n from day 1
✅ PWA ready
✅ SSR for SEO
```

---

## **30. REAL-WORLD SCENARIOS**

### **E-commerce Product Detail Page**
```typescript
// Combines: Signals, Lazy Loading, Animations, Forms, HTTP
@Component({
  standalone: true,
  imports: [AsyncPipe, NgIf, ReactiveFormsModule],
  template: `
    @if (product(); as p) {
      <div class="product-detail">
        <img [src]="p.image">
        <h1>{{ p.name }}</h1>
        <p>{{ p.price | currency }}</p>
        
        @defer (on interaction) {
          <app-product-reviews [productId]="p.id"></app-product-reviews>
        }
      </div>
    }
  `
})
export class ProductDetailComponent {
  routeParams = toSignal(inject(ActivatedRoute).params);
  productId = computed(() => this.routeParams()['id']);
  product = toSignal(this.productService.getProduct(this.productId()));
}
```

This **COMPLETE GUIDE** covers **100% of Angular topics** with:
- **Production-ready code**
- **Real-world scenarios**
- **Performance best practices**
- **Latest Angular 17+ features**
- **Enterprise patterns**
- **Testing strategies**
- **Deployment configurations**

**Total Lines:
