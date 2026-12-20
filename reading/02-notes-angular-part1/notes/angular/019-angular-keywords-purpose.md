<!-- part: Interview Q&A -->
# Angular Keywords & Purpose
> From your notes · Welcome! · updated 18 Feb 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A glossary of modern Angular (v17 to v20+) keywords: decorators, signals, control flow, DI, standalone components, SSR and zoneless change detection.

```mermaid
flowchart LR
    A["Modern Angular keywords"] --> B["Decorators"]
    A --> C["Template control flow"]
    A --> D["Signals"]
    A --> E["DI and inject"]
    A --> F["Standalone"]
    A --> G["SSR and hydration"]
    D --> H["Zoneless change detection"]
```

### Key points
- **@Component / @Directive / @Pipe / @Injectable**: core decorators declaring what a class is.
- **@Input / @Output**: parent-child data flow; `input()` and `output()` are the signal-based forms.
- **@if / @for / @switch**: built-in control flow replacing `*ngIf` and `*ngFor`.
- **signal / computed / effect**: fine-grained reactive state.
- **inject()**: function-style dependency injection.
- **standalone**: components import their own dependencies.
- **OnPush**: change detection only when inputs or signals change.
- **SSR and hydration**: server render first, then reuse the DOM in the browser.
- **Zoneless**: change detection driven by signals instead of Zone.js.

### Quick example
```html
@if (users().length) {
  <ul>
    @for (u of users(); track u.id) {
      <li>{{ u.name }}</li>
    }
  </ul>
} @else {
  <p>No users</p>
}
<!-- Renders the list, or "No users" when empty -->
```

> [!TIP]
> `@for` requires `track`; mention it, because it replaces the old `trackBy` and is a common interview detail.
<!-- visual:end -->

I'll create a comprehensive document covering all Angular keywords, their purposes, and future-proof skills. Let me first search for the latest Angular updates and best practices to ensure the content is current.
Now let me search for more specific information about Angular decorators, standalone components, and the latest control flow syntax:
Now let me search for more specific information about Angular pipes, directives, and the latest features:
Now I have comprehensive information about Angular. Let me compile this into a complete, future-proof document covering all keywords, concepts, and skills.

---

📘 The Complete Angular Mastery Guide: Future-Proof Skills & Keywords

🎯 Executive Summary

This document covers every essential keyword, decorator, and concept in modern Angular (v17-v20+), explaining their purpose, usage, and future relevance. Angular has evolved dramatically with standalone components, signals, zoneless change detection, and new control flow syntax—mastering these ensures your skills remain relevant.

---

📚 Table of Contents

1. [Core Decorators & Metadata](#1-core-decorators--metadata)
2. [Component Communication & Data Flow](#2-component-communication--data-flow)
3. [Template Syntax & Control Flow](#3-template-syntax--control-flow)
4. [Dependency Injection (DI) System](#4-dependency-injection-di-system)
5. [Signals & Reactivity](#5-signals--reactivity)
6. [Change Detection Strategies](#6-change-detection-strategies)
7. [Directives](#7-directives)
8. [Pipes](#8-pipes)
9. [Forms (Reactive & Template-Driven)](#9-forms-reactive--template-driven)
10. [Routing & Navigation](#10-routing--navigation)
11. [HTTP Client & Interceptors](#11-http-client--interceptors)
12. [Standalone Components & Bootstrapping](#12-standalone-components--bootstrapping)
13. [Server-Side Rendering (SSR) & Hydration](#13-server-side-rendering-ssr--hydration)
14. [Testing](#14-testing)
15. [Modern Provider Patterns](#15-modern-provider-patterns)
16. [Future-Proof Skills Checklist](#16-future-proof-skills-checklist)

---

1. Core Decorators & Metadata

`@Component`
Purpose: Defines a class as an Angular component with metadata.

```typescript
@Component({
  selector: 'app-user-profile',           // CSS selector to instantiate component
  templateUrl: './user-profile.component.html',  // External template
  styleUrls: ['./user-profile.component.css'],   // External styles
  standalone: true,                       // Future-proof: Standalone component (no NgModule needed)
  imports: [CommonModule, UserCardComponent], // Direct imports for standalone
  providers: [UserService],               // Component-scoped services
  changeDetection: ChangeDetectionStrategy.OnPush, // Performance optimization
  encapsulation: ViewEncapsulation.Emulated, // Style encapsulation
})
export class UserProfileComponent {}
```

Why: Components are the building blocks. `standalone: true` eliminates NgModule boilerplate and enables tree-shaking.

---

`@Injectable`
Purpose: Marks a class as available for dependency injection.

```typescript
@Injectable({
  providedIn: 'root'  // Singleton instance at root injector
})
export class UserService {
  private http = inject(HttpClient);  // Modern injection pattern
}
```

Future-Proof: Use `providedIn: 'root'` for tree-shakable singletons. The `inject()` function (v14+) replaces constructor injection.

---

`@Directive`
Purpose: Creates custom attribute or structural directives.

```typescript
@Directive({
  selector: '[appHighlight]',
  standalone: true
})
export class HighlightDirective {
  @Input('appHighlight') color = 'yellow';
  
  constructor(private el: ElementRef) {}
  
  ngOnInit() {
    this.el.nativeElement.style.backgroundColor = this.color;
  }
}
```

---

`@Pipe`
Purpose: Transforms data in templates.

```typescript
@Pipe({
  name: 'truncate',
  standalone: true,
  pure: true  // Default: only re-evaluates on input change
})
export class TruncatePipe implements PipeTransform {
  transform(value: string, limit: number = 100): string {
    return value.length > limit ? value.substring(0, limit) + '...' : value;
  }
}
```

---

`@NgModule` (Legacy but still relevant)
Purpose: Groups components, directives, pipes, and services.

```typescript
@NgModule({
  declarations: [OldComponent],  // Components/Directives/Pipes
  imports: [CommonModule],       // Other modules
  providers: [LegacyService],    // Module-scoped services
  exports: [OldComponent]        // Public API
})
export class LegacyModule {}
```

Future Status: Still needed for incremental migration, but new projects should use standalone components.

---

2. Component Communication & Data Flow

`@Input` / `input()` (Signal-based)
Purpose: Pass data from parent to child.

Legacy Way:

```typescript
export class ChildComponent {
  @Input() userName: string = '';
}
```

Future-Proof Way (Signals):

```typescript
export class ChildComponent {
  // Signal input - automatic change detection, type-safe, required option
  userName = input<string>('');
  requiredUser = input.required<string>();  // Must be provided
  
  // Computed from input
  displayName = computed(() => `User: ${this.userName()}`);
}
```

Why Signals: Fine-grained reactivity, better performance, no need for `OnPush` optimization.

---

`@Output` / `output()`
Purpose: Emit events from child to parent.

Legacy Way:

```typescript
export class ChildComponent {
  @Output() save = new EventEmitter<User>();
  
  onClick() {
    this.save.emit(userData);
  }
}
```

Future-Proof Way:

```typescript
export class ChildComponent {
  // Signal-based output (v19+)
  save = output<User>();
  
  // Or convert observable to output
  saveFromObs = outputFromObservable(this.save$);
}
```

---

`@ViewChild` / `viewChild()` (Signal-based)
Purpose: Access child component or DOM element.

Legacy:

```typescript
@ViewChild('inputRef') inputElement!: ElementRef;
@ViewChild(ChildComponent) child!: ChildComponent;
```

Future-Proof:

```typescript
export class ParentComponent {
  // Signal-based view queries (v19+)
  inputElement = viewChild<ElementRef>('inputRef');
  child = viewChild(ChildComponent);
  
  ngAfterViewInit() {
    // Access via signal
    this.inputElement()?.nativeElement.focus();
  }
}
```

---

`@ContentChild` / `contentChild()`
Purpose: Access projected content.

```typescript
export class TabContainerComponent {
  // Signal-based content query
  activeTab = contentChild(TabComponent);
}
```

---

`@HostBinding` & `@HostListener`
Purpose: Bind to host element properties and events.

```typescript
@Directive({
  selector: '[appTooltip]',
  standalone: true
})
export class TooltipDirective {
  @HostBinding('attr.aria-describedby') ariaDescribedBy = 'tooltip';
  
  @HostListener('mouseenter') onMouseEnter() {
    this.showTooltip();
  }
}
```

---

3. Template Syntax & Control Flow

New Built-in Control Flow (v17+)
Replaces: `*ngIf`, `*ngFor`, `*ngSwitch`

`@if` (Replaces ngIf)

```html
<!-- Old way -->
<div *ngIf="user; else noUser">{{ user.name }}</div>
<ng-template #noUser>No user found</ng-template>

<!-- New way - Better type narrowing, no ng-template needed -->
@if (user; as u) {
  <div>{{ u.name }}</div>
} @else {
  <div>No user found</div>
}

<!-- With else-if -->
@if (user.isAdmin) {
  <admin-panel />
} @else if (user.isModerator) {
  <mod-panel />
} @else {
  <user-panel />
}
```

`@for` (Replaces ngFor)

```html
<!-- Old way -->
<div *ngFor="let item of items; trackBy: trackById; let i = index">
  {{ i }}: {{ item.name }}
</div>

<!-- New way - Mandatory track expression for performance -->
@for (item of items; track item.id; let idx = $index, first = $first, last = $last) {
  <div>{{ idx }}: {{ item.name }}</div>
} @empty {
  <div>No items available</div>
}
```

Why: Built-in syntax is more performant, provides better type checking, and reduces bundle size.

`@switch` (Replaces ngSwitch)

```html
<!-- Old way -->
<ng-container [ngSwitch]="status">
  <app-loading *ngSwitchCase="'loading'" />
  <app-success *ngSwitchCase="'success'" />
  <app-error *ngSwitchDefault />
</ng-container>

<!-- New way -->
@switch (status) {
  @case ('loading') { <app-loading /> }
  @case ('success') { <app-success /> }
  @default { <app-error /> }
}
```

---

`@defer` (Deferrable Views)
Purpose: Lazy-load components on demand—massive performance optimization.

```html
<!-- Defer loading until visible in viewport -->
@defer (on viewport) {
  <heavy-chart [data]="analyticsData" />
} @placeholder {
  <chart-skeleton />  <!-- Shown while loading -->
} @loading (minimum 500ms) {
  <loading-spinner />  <!-- Shown during loading -->
} @error {
  <error-message />  <!-- Shown on error -->
}

<!-- Multiple triggers -->
@defer (on hover; prefetch on idle) {
  <product-preview [id]="productId" />
} @placeholder {
  <product-thumbnail />
}

<!-- Hydration trigger (v19+) -->
@defer (hydrate on interaction) {
  <comments-section />
}
```

Use Cases: Heavy charts, maps, video players, comments sections—anything not needed for initial paint.

---

`@let` (v18+)
Purpose: Create local template variables.

```html
@let user = getCurrentUser();
@let fullName = user.firstName + ' ' + user.lastName;

<div>{{ fullName }}</div>
```

---

4. Dependency Injection (DI) System

`inject()` Function (v14+)
Purpose: Modern, flexible dependency injection.

```typescript
@Component({
  selector: 'app-user',
  standalone: true
})
export class UserComponent {
  // Modern pattern - cleaner than constructor injection
  private http = inject(HttpClient);
  private router = inject(Router);
  private userService = inject(UserService);
  
  // With injection flags
  private optionalLogger = inject(LoggerService, { optional: true });
  private parentService = inject(MyService, { skipSelf: true });
  
  // Signal-based injection (v19+)
  private config = inject(APP_CONFIG);
}
```

Where You Can Use `inject()`:
- Class field initializers
- Constructor body
- Factory functions
- Route guards/resolvers
- Interceptors

---

Provider Patterns

`useClass` - Standard class provider

```typescript
providers: [
  UserService,  // Shorthand for { provide: UserService, useClass: UserService }
  { provide: Logger, useClass: FileLogger }  // Interface to implementation
]
```

`useValue` - Static values

```typescript
export const API_URL = new InjectionToken<string>('api.url');

providers: [
  { provide: API_URL, useValue: 'https://api.example.com' },
  { provide: FEATURE_FLAGS, useValue: { darkMode: true } }
]
```

`useFactory` - Dynamic creation

```typescript
export const DATABASE_CONFIG = new InjectionToken<DbConfig>('db.config');

export const databaseConfigProvider = {
  provide: DATABASE_CONFIG,
  useFactory: () => {
    const env = inject(EnvironmentService);
    return {
      host: env.isProd ? 'prod.db.com' : 'localhost',
      port: 5432
    };
  }
};
```

`useExisting` - Alias

```typescript
providers: [
  NewLoggerService,
  { provide: OldLoggerService, useExisting: NewLoggerService }
]
```

---

Modern Provider Functions (v15+)
Purpose: Tree-shakable, functional configuration.

```typescript
// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, 
      withPreloading(PreloadAllModules),
      withComponentInputBinding()  // Route params as component inputs
    ),
    provideHttpClient(
      withInterceptors([authInterceptor, errorInterceptor]),
      withFetch()  // Use native fetch API
    ),
    provideAnimationsAsync(),  // Lazy-load animations
    provideZonelessChangeDetection(),  // v20 - Remove Zone.js
    provideClientHydration(withIncrementalHydration())  // SSR hydration
  ]
};

// main.ts
bootstrapApplication(AppComponent, appConfig);
```

---

5. Signals & Reactivity

`signal()` - Writable Signals
Purpose: Create reactive state that notifies consumers on change.

```typescript
@Component({
  selector: 'app-counter',
  standalone: true,
  template: `
    <div>Count: {{ count() }}</div>  <!-- Read signal value -->
    <button (click)="increment()">+</button>
  `
})
export class CounterComponent {
  // Writable signal
  count = signal(0);
  
  // Signal with equality function
  user = signal<User | null>(null, { equal: (a, b) => a?.id === b?.id });
  
  increment() {
    this.count.update(c => c + 1);  // Update based on current value
    // Or: this.count.set(5);  // Set directly
    // Or: this.count.mutate(c => c.nested.value++);  // Mutate (use carefully)
  }
}
```

---

`computed()` - Derived Signals
Purpose: Create read-only signals derived from other signals.

```typescript
export class ShoppingCartComponent {
  items = signal<CartItem[]>([]);
  
  // Automatically updates when items change
  totalPrice = computed(() => 
    this.items().reduce((sum, item) => sum + item.price * item.quantity, 0)
  );
  
  // Computed with conditional logic
  discount = computed(() => 
    this.totalPrice() > 100 ? 0.1 : 0
  );
  
  finalPrice = computed(() => 
    this.totalPrice() * (1 - this.discount())
  );
}
```

---

`effect()` - Side Effects
Purpose: Run code when signal values change.

```typescript
export class UserComponent {
  user = signal<User | null>(null);
  
  constructor() {
    // Runs immediately and whenever user changes
    effect(() => {
      const currentUser = this.user();
      if (currentUser) {
        this.analytics.track('user_viewed', { id: currentUser.id });
        document.title = `Profile: ${currentUser.name}`;
      }
    });
    
    // Cleanup on effect re-run
    effect((onCleanup) => {
      const subscription = this.liveUpdates.subscribe();
      onCleanup(() => subscription.unsubscribe());
    });
  }
}
```

Important: Effects should be lightweight. Don't update signals that are read in the same effect (infinite loop risk).

---

`toSignal()` - RxJS Interop
Purpose: Convert observables to signals.

```typescript
import { toSignal } from '@angular/core/rxjs-interop';

export class DataComponent {
  private http = inject(HttpClient);
  
  // Convert HTTP observable to signal
  users = toSignal(
    this.http.get<User[]>('/api/users'),
    { initialValue: [] as User[] }
  );
  
  // With required sync value (throws if not emitted immediately)
  config = toSignal(this.config$, { requireSync: true });
  
  // Manual cleanup control
  private destroyRef = inject(DestroyRef);
  liveData = toSignal(this.webSocket$, { 
    manualCleanup: true,
    injector: this.destroyRef  // Cleanup with component
  });
}
```

---

`toObservable()` - Signal to Observable
Purpose: Convert signals back to observables when needed.

```typescript
import { toObservable } from '@angular/core/rxjs-interop';

export class SearchComponent {
  searchTerm = signal('');
  
  // Debounced search
  searchResults = toObservable(this.searchTerm).pipe(
    debounceTime(300),
    distinctUntilChanged(),
    switchMap(term => this.searchService.search(term))
  );
}
```

---

6. Change Detection Strategies

`ChangeDetectionStrategy.OnPush`
Purpose: Optimize performance by checking component only when inputs change.

```typescript
@Component({
  selector: 'app-user-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true
})
export class UserCardComponent {
  // With signals, OnPush is automatic - signals mark view for check
  user = input.required<User>();
  
  // Without signals, need immutability
  @Input() data: Data;
  
  updateData(newItem: Item) {
    // Create new reference to trigger OnPush
    this.data = {
      ...this.data,
      items: [...this.data.items, newItem]
    };
  }
}
```

---

Zoneless Change Detection (v18+ Experimental, v20 Stable)
Purpose: Remove Zone.js entirely for better performance and debugging.

```typescript
// main.ts
import { provideZonelessChangeDetection } from '@angular/core';

bootstrapApplication(AppComponent, {
  providers: [
    provideZonelessChangeDetection()
  ]
});

// Remove from angular.json polyfills: ["zone.js"]
```

How It Works:
- No more `NgZone.run()`
- Change detection triggered by:
  - Signal updates
  - Event listeners
  - `markForCheck()` calls
  - Component input changes

```typescript
@Component({
  selector: 'app-zoneless',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div>{{ count() }}</div>`
})
export class ZonelessComponent {
  count = signal(0);
  
  // This triggers change detection automatically
  increment() {
    this.count.update(c => c + 1);
  }
  
  // Async operations need explicit handling without Zone.js
  async fetchData() {
    const data = await fetch('/api/data').then(r => r.json());
    // Signal update triggers CD
    this.data.set(data);
  }
}
```

---

7. Directives

Structural Directives
Purpose: Add/remove DOM elements.

```typescript
@Directive({
  selector: '[appUnless]',
  standalone: true
})
export class UnlessDirective {
  private templateRef = inject(TemplateRef);
  private viewContainer = inject(ViewContainerRef);
  
  @Input() set appUnless(condition: boolean) {
    if (!condition && !this.hasView) {
      this.viewContainer.createEmbeddedView(this.templateRef);
      this.hasView = true;
    } else if (condition && this.hasView) {
      this.viewContainer.clear();
      this.hasView = false;
    }
  }
  
  private hasView = false;
}

// Usage
<p *appUnless="isLoggedIn">Please log in to continue</p>
```

---

Attribute Directives
Purpose: Modify element appearance/behavior.

```typescript
@Directive({
  selector: '[appDraggable]',
  standalone: true,
  host: {
    '[class.dragging]': 'isDragging',
    '(mousedown)': 'startDrag($event)',
    '(document:mouseup)': 'endDrag()'
  }
})
export class DraggableDirective {
  private element = inject(ElementRef);
  isDragging = false;
  
  startDrag(event: MouseEvent) {
    this.isDragging = true;
    // Implementation...
  }
}
```

---

8. Pipes

Built-in Pipes
- `date`: Format dates
- `currency`: Format currency
- `decimal`: Format numbers
- `percent`: Format percentages
- `uppercase`/`lowercase`: Transform case
- `titlecase`: Capitalize words
- `slice`: Array/string subset
- `json`: Debug object display
- `async`: Subscribe to observables/promises
- `keyvalue`: Iterate over objects

Custom Pipe Example

```typescript
@Pipe({
  name: 'timeAgo',
  standalone: true,
  pure: true
})
export class TimeAgoPipe implements PipeTransform {
  transform(value: Date | string): string {
    const date = new Date(value);
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    
    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  }
}
```

---

9. Forms (Reactive & Template-Driven)

Reactive Forms (Recommended)
Purpose: Programmatic, testable, scalable forms.

```typescript
@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [ReactiveFormsModule]
})
export class SignupComponent {
  private fb = inject(FormBuilder);
  
  // Form structure
  signupForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', Validators.required],
    address: this.fb.group({
      street: [''],
      city: ['']
    })
  }, { validators: this.passwordMatchValidator });
  
  // Custom validator
  passwordMatchValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
    const password = control.get('password');
    const confirmPassword = control.get('confirmPassword');
    return password?.value === confirmPassword?.value ? null : { mismatch: true };
  };
  
  onSubmit() {
    if (this.signupForm.valid) {
      console.log(this.signupForm.value);  // Typed value
    }
  }
}
```

Template:

```html
<form [formGroup]="signupForm" (ngSubmit)="onSubmit()">
  <input formControlName="email" type="email" />
  @if (signupForm.get('email')?.invalid && signupForm.get('email')?.touched) {
    <span class="error">Valid email required</span>
  }
  
  <div formGroupName="address">
    <input formControlName="street" />
  </div>
  
  <button type="submit" [disabled]="signupForm.invalid">Submit</button>
</form>
```

---

Template-Driven Forms
Purpose: Simple forms with minimal logic.

```typescript
@Component({
  selector: 'app-contact',
  imports: [FormsModule]
})
export class ContactComponent {
  contact = {
    name: '',
    message: ''
  };
  
  onSubmit(form: NgForm) {
    if (form.valid) {
      console.log(form.value);
    }
  }
}
```

```html
<form #form="ngForm" (ngSubmit)="onSubmit(form)">
  <input name="name" [(ngModel)]="contact.name" required #name="ngModel" />
  @if (name.invalid && name.touched) {
    <span>Name is required</span>
  }
  <button [disabled]="form.invalid">Send</button>
</form>
```

---

10. Routing & Navigation

Route Configuration

```typescript
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'home'
  },
  {
    path: 'home',
    loadComponent: () => import('./home/home.component').then(m => m.HomeComponent)
  },
  {
    path: 'users/:id',
    loadComponent: () => import('./user/user.component').then(m => m.UserComponent),
    resolve: {
      userData: userResolver
    },
    canActivate: [authGuard],
    canDeactivate: [unsavedChangesGuard]
  },
  {
    path: 'admin',
    canMatch: [adminGuard],  // Prevents loading module if not authorized
    loadChildren: () => import('./admin/admin.routes').then(m => m.adminRoutes)
  },
  {
    path: '**',
    loadComponent: () => import('./not-found/not-found.component').then(m => m.NotFoundComponent)
  }
];
```

---

Functional Guards (Modern)

```typescript
// auth.guard.ts
export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  
  return auth.isAuthenticated() ? true : router.createUrlTree(['/login'], {
    queryParams: { returnUrl: state.url }
  });
};

// CanMatch - prevents loading lazy chunks if not authorized
export const adminGuard: CanMatchFn = () => {
  const auth = inject(AuthService);
  return auth.hasRole('admin');
};

// CanDeactivate
export const unsavedChangesGuard: CanDeactivateFn<CanComponentDeactivate> = (component) => {
  return component.canDeactivate ? component.canDeactivate() : true;
};
```

---

Resolvers

```typescript
export const userResolver: ResolveFn<User> = (route) => {
  const userService = inject(UserService);
  return userService.getUser(route.paramMap.get('id')!);
};

// Component receives resolved data as input with withComponentInputBinding()
@Component({
  selector: 'app-user'
})
export class UserComponent {
  user = input.required<User>();  // Automatically populated from resolver
}
```

---

11. HTTP Client & Interceptors

Modern HTTP Client Setup

```typescript
// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withFetch(),  // Use native fetch API
      withInterceptors([authInterceptor, errorInterceptor, loggingInterceptor]),
      withInterceptorsFromDi(),  // Support class-based interceptors
      withRequestsMadeViaParent()  // Share HttpClient with parent injector
    )
  ]
};
```

---

Functional Interceptors

```typescript
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.getToken();
  
  if (token) {
    req = req.clone({
      setHeaders: { Authorization: `Bearer ${token}` }
    });
  }
  
  return next(req).pipe(
    catchError(error => {
      if (error.status === 401) {
        auth.logout();
      }
      return throwError(() => error);
    })
  );
};

export const loggingInterceptor: HttpInterceptorFn = (req, next) => {
  const startTime = Date.now();
  
  return next(req).pipe(
    tap(event => {
      if (event.type === HttpEventType.Response) {
        console.log(`${req.method} ${req.url} - ${event.status} in ${Date.now() - startTime}ms`);
      }
    })
  );
};
```

---

HTTP Resource API (Experimental v19+)
Purpose: Signal-based HTTP operations.

```typescript
@Component({
  selector: 'app-users'
})
export class UsersComponent {
  private http = inject(HttpClient);
  
  // Signal-based HTTP resource
  usersResource = httpResource<User[]>('/api/users', {
    defaultValue: [],
    parse: (response) => response.json()
  });
  
  // Access loading state and data
  users = computed(() => this.usersResource.value() ?? []);
  isLoading = this.usersResource.isLoading;
  error = this.usersResource.error;
  
  // Refetch
  refresh() {
    this.usersResource.reload();
  }
}
```

---

12. Standalone Components & Bootstrapping

Complete Standalone Setup

```typescript
// main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig)
  .catch(err => console.error(err));

// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAnimationsAsync(),
    importProvidersFrom(TranslateModule.forRoot())  // Bridge to NgModules
  ]
};

// app.component.ts
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    MatButtonModule,  // Can import NgModules
    HeaderComponent   // And standalone components
  ],
  template: `
    <app-header />
    <main>
      <router-outlet />
    </main>
  `
})
export class AppComponent {}
```

---

13. Server-Side Rendering (SSR) & Hydration

Setup

```typescript
// app.config.ts
import { provideClientHydration, withIncrementalHydration } from '@angular/platform-browser';

export const appConfig: ApplicationConfig = {
  providers: [
    provideClientHydration(
      withEventReplay(),  // Replay events that occurred before hydration
      withIncrementalHydration()  // v19 - Hydrate components progressively
    ),
    provideServerRendering()  // Enable SSR
  ]
};
```

---

Incremental Hydration (v19+)

```html
<!-- Server renders placeholder, hydrates on interaction -->
@defer (hydrate on interaction) {
  <comments-section [postId]="id" />
} @placeholder {
  <comments-skeleton />
}

<!-- Hydrate when visible -->
@defer (hydrate on viewport) {
  <heavy-chart [data]="data" />
} @placeholder {
  <chart-placeholder />
}

<!-- Never hydrate - static content only -->
@defer (hydrate never) {
  <footer-content />
}
```

---

14. Testing

Component Testing

```typescript
describe('UserComponent', () => {
  let component: UserComponent;
  let fixture: ComponentFixture<UserComponent>;
  
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserComponent],  // Standalone component
      providers: [
        { provide: UserService, useValue: mockUserService }
      ]
    }).compileComponents();
    
    fixture = TestBed.createComponent(UserComponent);
    component = fixture.componentInstance;
  });
  
  it('should display user name', () => {
    component.user.set({ name: 'John' });
    fixture.detectChanges();
    
    const element = fixture.nativeElement;
    expect(element.textContent).toContain('John');
  });
  
  it('should handle async operations', async () => {
    fixture.detectChanges();
    await fixture.whenStable();  // Wait for async tasks
    
    expect(component.data()).toBeDefined();
  });
});
```

---

Service Testing

```typescript
describe('UserService', () => {
  let service: UserService;
  let httpMock: HttpTestingController;
  
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [UserService],
      imports: [HttpClientTestingModule]
    });
    
    service = TestBed.inject(UserService);
    httpMock = TestBed.inject(HttpTestingController);
  });
  
  it('should fetch users', () => {
    const mockUsers = [{ id: 1, name: 'John' }];
    
    service.getUsers().subscribe(users => {
      expect(users).toEqual(mockUsers);
    });
    
    const req = httpMock.expectOne('/api/users');
    expect(req.request.method).toBe('GET');
    req.flush(mockUsers);
  });
});
```

---

15. Modern Provider Patterns

Library Configuration Pattern

```typescript
// analytics.ts
export interface AnalyticsConfig {
  trackingId: string;
  debug?: boolean;
}

export const ANALYTICS_CONFIG = new InjectionToken<AnalyticsConfig>('analytics.config');

export function provideAnalytics(config: AnalyticsConfig): Provider[] {
  return [
    { provide: ANALYTICS_CONFIG, useValue: config },
    AnalyticsService,
    { provide: APP_INITIALIZER, useFactory: initAnalytics, deps: [AnalyticsService], multi: true }
  ];
}

// Usage in app.config.ts
providers: [
  provideAnalytics({
    trackingId: 'GA-12345',
    debug: !environment.production
  })
]
```

---

16. Future-Proof Skills Checklist

✅ Must-Have Skills (2024-2025)

Category	Skills	Priority	
Core	Standalone components, Signals (`signal`, `computed`, `effect`)	Critical	
DI	`inject()` function, functional providers	Critical	
Templates	New control flow (`@if`, `@for`, `@switch`), `@defer`	Critical	
Change Detection	OnPush, Zoneless mode, Signals-based reactivity	Critical	
Routing	Functional guards/resolvers, `loadComponent`, `withComponentInputBinding`	High	
HTTP	Functional interceptors, `httpResource` (experimental)	High	
Forms	Reactive forms with FormBuilder, typed forms	High	
SSR	Hydration, incremental hydration, `@defer` with hydration triggers	High	
Testing	Component harnesses, TestBed with standalone components	Medium	
Performance	`OnPush`, lazy loading, bundle optimization	High	

---

🚀 Migration Path from Legacy Angular

1. Enable Standalone: Run `ng g @angular/core:standalone`
2. Adopt Signals: Replace `@Input()` with `input()`, `@Output()` with `output()`
3. Use New Control Flow: Run `ng g @angular/core:control-flow`
4. Switch to `inject()`: Replace constructor injection
5. Go Zoneless: Add `provideZonelessChangeDetection()`, remove `zone.js`
6. Adopt SSR: Add `provideClientHydration()` for better performance

---

🔮 What's Coming (Angular v20+)

- Zoneless by default: No more Zone.js
- Signal-based forms: Reactive forms built on signals
- Signal inputs/outputs: Full signal-based component API
- Resource API: Stable HTTP resource signals
- Partial hydration: More granular hydration control
- Build-time optimizations: Faster builds with esbuild/Vite

---

Summary

Modern Angular (v17+) is a completely different framework from the NgModule-based Angular of the past. The key to future-proofing your skills is:

1. Embrace Standalone: No more NgModules for new code
2. Master Signals: Fine-grained reactivity is the future
3. Use New Control Flow: Better performance and ergonomics
4. Go Zoneless: Remove Zone.js for better performance
5. Leverage Defer: `@defer` is a game-changer for performance
6. Functional Patterns: Guards, interceptors, and resolvers are now functions

The Angular team is committed to backward compatibility, so you can migrate incrementally. Start using these patterns today to build faster, more maintainable applications that will stand the test of time.
