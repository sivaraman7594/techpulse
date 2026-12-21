<!-- part: Fundamentals & Complete Guides -->
# Angular Overview — Core Concepts to Advanced Topics, 2024 Edition (blackbox)
> From your notes · Angular · blackbox · updated 25 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A basics-to-advanced Angular overview: components, templates, directives, services and DI, routing, forms, HTTP, pipes, modules, lifecycle hooks, state management and performance.

```mermaid
flowchart LR
    A["Angular overview"] --> B["Components and templates"]
    A --> C["Directives and pipes"]
    A --> D["Services and DI"]
    A --> E["Routing"]
    A --> F["Forms"]
    A --> G["HTTP client"]
    A --> H["Lifecycle hooks"]
    A --> I["State management"]
    A --> J["Performance"]
    D --> G
    B --> H
```

### Key points
- **Component**: class plus template plus styles, the unit of UI.
- **Data binding**: interpolation, property, event and two-way.
- **Directives**: structural (`@if`, `@for`, `*ngIf`) and attribute (`ngClass`).
- **Services and DI**: share logic and state, injected by Angular.
- **Routing**: URL to component mapping, guards, lazy loading.
- **Forms**: template-driven or reactive.
- **HttpClient**: Observable-based API calls, with interceptors.
- **Lifecycle hooks**: `ngOnInit`, `ngOnChanges`, `ngOnDestroy` and others.
- **Performance**: OnPush, lazy loading, trackBy, and signals.

### Quick example
```typescript
@Component({
  selector: 'app-counter',
  standalone: true,
  template: `<button (click)="inc()">{{ count() }}</button>`
})
export class CounterComponent implements OnInit, OnDestroy {
  count = signal(0);
  inc() { this.count.update(c => c + 1); }
  ngOnInit() { console.log('init'); }
  ngOnDestroy() { console.log('destroy'); }
}
// Click -> button text 1, 2, 3 ...
```

> [!TIP]
> Mention the order of lifecycle hooks (constructor, ngOnChanges, ngOnInit, ngAfterViewInit, ngOnDestroy) when asked about components.
<!-- visual:end -->

## Complete Angular Guide: From Basics to Advanced (2024 Edition)

## Table of Contents
1. [Introduction to Angular](#introduction)
2. [Core Concepts](#core-concepts)
3. [Components](#components)
4. [Templates & Data Binding](#templates)
5. [Directives](#directives)
6. [Services & Dependency Injection](#services)
7. [Routing](#routing)
8. [Forms](#forms)
9. [HTTP Client & APIs](#http)
10. [Pipes](#pipes)
11. [Modules](#modules)
12. [Lifecycle Hooks](#lifecycle)
13. [State Management](#state)
14. [Advanced Topics](#advanced)
15. [Real-World Scenarios](#real-world)
16. [Best Practices](#best-practices)
17. [Performance Optimization](#performance)

## 1. Introduction to Angular {#introduction}

**Angular** is a TypeScript-based, open-source framework for building scalable web applications. Developed by Google, it follows the **Model-View-Controller (MVC)** architecture.

### Key Features
```
- Component-based architecture
- Two-way data binding
- Dependency Injection
- Routing
- Forms handling
- HTTP Client
- RxJS integration
- CLI tooling
- TypeScript support
```

### Angular vs React vs Vue
| Feature | Angular | React | Vue |
|---------|---------|-------|-----|
| Architecture | Full Framework | Library | Progressive Framework |
| Language | TypeScript | JavaScript | JavaScript |
| Learning Curve | Steep | Moderate | Easy |
| Size | Large | Small | Medium |

## 2. Core Concepts {#core-concepts}

### Setup & Installation
```bash
# Angular Overview — Core Concepts to Advanced Topics, 2024 Edition (blackbox)
npm install -g @angular/cli

# Angular Overview — Core Concepts to Advanced Topics, 2024 Edition (blackbox)
ng new my-app
cd my-app
ng serve
```

**Project Structure**
```
my-app/
├── src/
│   ├── app/
│   │   ├── app.component.ts
│   │   ├── app.module.ts
│   │   └── app-routing.module.ts
│   ├── assets/
│   ├── environments/
│   └── index.html
├── angular.json
└── package.json
```

## 3. Components {#components}

**Components** are the building blocks of Angular applications.

### Basic Component
```typescript
// app.component.ts
import { Component } from '@angular/core';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  title = 'My Angular App';
  isActive = true;
}
```

```html
<!-- app.component.html -->
<h1>{{ title }}</h1>
<button [class.active]="isActive">Toggle</button>
```

### Real-time Scenario: Product Card Component
```typescript
// product-card.component.ts
import { Component, Input, Output, EventEmitter } from '@angular/core';

@Component({
  selector: 'app-product-card',
  template: `
    <div class="product-card">
      <img [src]="product.image" [alt]="product.name">
      <h3>{{ product.name }}</h3>
      <p>{{ product.price | currency:'USD' }}</p>
      <button 
        [disabled]="product.inStock === 0"
        (click)="addToCart()">
        {{ product.inStock === 0 ? 'Out of Stock' : 'Add to Cart' }}
      </button>
    </div>
  `,
  styleUrls: ['./product-card.component.css']
})
export class ProductCardComponent {
  @Input() product: any = {};
  @Output() addToCartEvent = new EventEmitter<any>();

  addToCart() {
    this.addToCartEvent.emit(this.product);
  }
}
```

**Parent Component Usage**
```html
<!-- products.component.html -->
<app-product-card 
  *ngFor="let product of products"
  [product]="product"
  (addToCartEvent)="onAddToCart($event)">
</app-product-card>
```

## 4. Templates & Data Binding {#templates}

### 4 Types of Data Binding

| Binding Type | Syntax | Data Flow | Example |
|--------------|--------|-----------|---------|
| Interpolation | `{{ }}` | Component → Template | `{{ user.name }}` |
| Property | `[property]` | Component → Template | `[src]="imageUrl"` |
| Event | `(event)` | Template → Component | `(click)="onClick()"` |
| Two-way | `[(ngModel)]` | Bidirectional | `[(ngModel)]="name"` |

### Complete Example: User Profile Form
```html
<!-- user-profile.component.html -->
<div class="user-profile">
  <!-- Interpolation -->
  <h2>Welcome, {{ user.name }}!</h2>
  
  <!-- Property Binding -->
  <img [src]="user.avatar" [alt]="user.name" class="avatar">
  
  <!-- Event Binding -->
  <button (click)="toggleEdit()" [disabled]="isSaving">
    {{ isEditing ? 'Save' : 'Edit' }}
  </button>
  
  <!-- Two-way Binding -->
  <input [(ngModel)]="user.name" *ngIf="isEditing">
  
  <!-- Property with Expression -->
  <p>Member since: {{ getJoinDate() | date:'medium' }}</p>
</div>
```

```typescript
// user-profile.component.ts
export class UserProfileComponent {
  user = {
    name: 'John Doe',
    avatar: 'assets/john.jpg',
    joined: new Date()
  };
  isEditing = false;
  isSaving = false;

  toggleEdit() {
    if (this.isEditing) {
      this.isSaving = true;
      // Simulate API call
      setTimeout(() => {
        this.isSaving = false;
      }, 1000);
    }
    this.isEditing = !this.isEditing;
  }

  getJoinDate() {
    return this.user.joined;
  }
}
```

## 5. Directives {#directives}

### Structural Directives
```html
<!-- *ngIf -->
<div *ngIf="user; else noUser">
  Hello {{ user.name }}
</div>
<ng-template #noUser>
  <p>No user logged in</p>
</ng-template>

<!-- *ngFor -->
<ul>
  <li *ngFor="let item of items; trackBy: trackByFn; let i = index">
    {{ i }}: {{ item.name }}
  </li>
</ul>

<!-- *ngSwitch -->
<div [ngSwitch]="status">
  <p *ngSwitchCase="'success'">Success!</p>
  <p *ngSwitchCase="'error'">Error!</p>
  <p *ngSwitchDefault>Unknown</p>
</div>
```

### Attribute Directives Example
```typescript
// highlight.directive.ts
import { Directive, ElementRef, HostListener, Input } from '@angular/core';

@Directive({
  selector: '[appHighlight]'
})
export class HighlightDirective {
  @Input('appHighlight') highlightColor: string = 'yellow';

  constructor(private el: ElementRef) {}

  @HostListener('mouseenter') onMouseEnter() {
    this.highlight(this.highlightColor);
  }

  @HostListener('mouseleave') onMouseLeave() {
    this.highlight(null);
  }

  private highlight(color: string | null) {
    this.el.nativeElement.style.backgroundColor = color;
  }
}
```

**Usage**
```html
<p appHighlight="#ffeb3b">Hover over me!</p>
<p appHighlight="lightblue">Different color</p>
```

## 6. Services & Dependency Injection {#services}

### Real-time Scenario: User Service
```typescript
// user.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';

export interface User {
  id: number;
  name: string;
  email: string;
}

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private apiUrl = 'https://api.example.com/users';
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  constructor(private http: HttpClient) {}

  getUsers(): Observable<User[]> {
    return this.http.get<User[]>(this.apiUrl).pipe(
      catchError(this.handleError)
    );
  }

  getUser(id: number): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/${id}`).pipe(
      tap(user => this.currentUserSubject.next(user)),
      catchError(this.handleError)
    );
  }

  private handleError(error: any) {
    console.error('API Error:', error);
    return throwError(() => new Error('Something went wrong'));
  }
}
```

**Component Usage**
```typescript
// user-list.component.ts
export class UserListComponent implements OnInit {
  users: User[] = [];
  loading = false;

  constructor(private userService: UserService) {}

  ngOnInit() {
    this.loadUsers();
  }

  loadUsers() {
    this.loading = true;
    this.userService.getUsers().subscribe({
      next: (users) => {
        this.users = users;
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading users:', error);
        this.loading = false;
      }
    });
  }
}
```

## 7. Routing {#routing}

### Basic Routing Setup
```typescript
// app-routing.module.ts
import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { HomeComponent } from './home/home.component';
import { UserDetailComponent } from './user-detail/user-detail.component';

const routes: Routes = [
  { path: '', redirectTo: '/home', pathMatch: 'full' },
  { path: 'home', component: HomeComponent },
  { path: 'user/:id', component: UserDetailComponent },
  { path: '**', component: PageNotFoundComponent }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
```

### Advanced Routing: Guards & Resolvers
```typescript
// auth.guard.ts
import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {
  constructor(private authService: AuthService, private router: Router) {}

  canActivate(): boolean {
    if (this.authService.isLoggedIn()) {
      return true;
    }
    this.router.navigate(['/login']);
    return false;
  }
}
```

```typescript
// user.resolver.ts
@Injectable({
  providedIn: 'root'
})
export class UserResolver implements Resolve<User> {
  constructor(private userService: UserService) {}

  resolve(route: ActivatedRouteSnapshot): Observable<User> {
    return this.userService.getUser(+route.params['id']);
  }
}
```

**Route Configuration with Guards & Resolvers**
```typescript
const routes: Routes = [
  {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [AuthGuard],
    resolve: { user: UserResolver }
  }
];
```

## 8. Forms {#forms}

### Template-driven Forms
```html
<!-- login.component.html -->
<form #loginForm="ngForm" (ngSubmit)="onSubmit(loginForm)">
  <div class="form-group">
    <label>Email</label>
    <input 
      type="email" 
      name="email" 
      ngModel 
      #email="ngModel"
      required 
      email
      [(ngModel)]="loginData.email">
    <div *ngIf="email.invalid && email.touched" class="error">
      Valid email required
    </div>
  </div>
  
  <button type="submit" [disabled]="!loginForm.valid">
    Login
  </button>
</form>
```

### Reactive Forms (Recommended)
```typescript
// user-form.component.ts
import { FormBuilder, FormGroup, Validators } from '@angular/forms';

export class UserFormComponent implements OnInit {
  userForm: FormGroup;

  constructor(private fb: FormBuilder) {
    this.userForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      age: [null, [Validators.required, Validators.min(18)]],
      subscribe: [false]
    });
  }

  ngOnInit() {}

  onSubmit() {
    if (this.userForm.valid) {
      console.log(this.userForm.value);
    }
  }

  get name() { return this.userForm.get('name'); }
  get email() { return this.userForm.get('email'); }
}
```

```html
<!-- user-form.component.html -->
<form [formGroup]="userForm" (ngSubmit)="onSubmit()">
  <div class="form-group">
    <label>Name</label>
    <input formControlName="name">
    <div *ngIf="name?.invalid && name?.touched" class="error">
      Name is required (min 2 chars)
    </div>
  </div>

  <div formGroupName="address">
    <input formControlName="street" placeholder="Street">
  </div>

  <button [disabled]="userForm.invalid">Submit</button>
</form>
```

### Custom Validator
```typescript
function forbiddenNameValidator(control: AbstractControl): ValidationErrors | null {
  const forbidden = 'admin';
  return control.value === forbidden 
    ? { forbiddenName: { value: control.value } }
    : null;
}

// Usage
this.userForm = this.fb.group({
  name: ['', [Validators.required, forbiddenNameValidator]]
});
```

## 9. HTTP Client & APIs {#http}

### HTTP Service with Interceptors
```typescript
// api.service.ts
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { retry, catchError, map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private baseUrl = 'https://api.example.com';
  private httpOptions = {
    headers: new HttpHeaders({
      'Content-Type': 'application/json'
    })
  };

  constructor(private http: HttpClient) {}

  private handleError(error: HttpErrorResponse) {
    if (error.error instanceof ErrorEvent) {
      console.error('Client Error:', error.error.message);
    } else {
      console.error('Server Error:', error.status, error.error);
    }
    return throwError(() => new Error('Something went wrong'));
  }

  get<T>(url: string): Observable<T> {
    return this.http.get<T>(`${this.baseUrl}${url}`, this.httpOptions)
      .pipe(retry(1), catchError(this.handleError));
  }

  post<T>(url: string, data: any): Observable<T> {
    return this.http.post<T>(`${this.baseUrl}${url}`, data, this.httpOptions)
      .pipe(catchError(this.handleError));
  }
}
```

### HTTP Interceptor for Auth
```typescript
// auth.interceptor.ts
import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler } from '@angular/common/http';
import { AuthService } from './auth.service';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(private authService: AuthService) {}

  intercept(req: HttpRequest<any>, next: HttpHandler) {
    const token = this.authService.getToken();
    
    if (token) {
      const authReq = req.clone({
        headers: req.headers.set('Authorization', `Bearer ${token}`)
      });
      return next.handle(authReq);
    }
    
    return next.handle(req);
  }
}
```

## 10. Pipes {#pipes}

### Built-in Pipes
```html
<p>{{ today | date:'short' | uppercase }}</p>
<p>{{ price | currency:'EUR':'symbol':'1.2-2' }}</p>
<p>{{ text | slice:0:20 }}</p>
<p>{{ users | json }}</p>
```

### Custom Pipe
```typescript
// search.pipe.ts
import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'search',
  pure: false  // Re-evaluate on every change detection
})
export class SearchPipe implements PipeTransform {
  transform(items: any[], searchTerm: string): any[] {
    if (!items || !searchTerm) {
      return items;
    }
    return items.filter(item => 
      item.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }
}
```

**Usage**
```html
<input [(ngModel)]="searchTerm" placeholder="Search users...">
<ul>
  <li *ngFor="let user of users | search:searchTerm">
    {{ user.name }}
  </li>
</ul>
```

## 11. Modules {#modules}

### Feature Module Example
```typescript
// user.module.ts
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UserRoutingModule } from './user-routing.module';
import { UserListComponent } from './user-list/user-list.component';
import { UserDetailComponent } from './user-detail/user-detail.component';
import { SharedModule } from '../shared/shared.module';

@NgModule({
  declarations: [
    UserListComponent,
    UserDetailComponent
  ],
  imports: [
    CommonModule,
    UserRoutingModule,
    SharedModule
  ]
})
export class UserModule { }
```

### Standalone Components (Angular 14+)
```typescript
// standalone-user-list.component.ts
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <h2>Users</h2>
    <ul>
      <li *ngFor="let user of users">
        <a [routerLink]="['/user', user.id]">{{ user.name }}</a>
      </li>
    </ul>
  `
})
export class UserListComponent {
  users = [
    { id: 1, name: 'John' },
    { id: 2, name: 'Jane' }
  ];
}
```

## 12. Lifecycle Hooks {#lifecycle}

```
ngOnChanges() → ngOnInit() → ngDoCheck() → ngAfterContentInit() 
→ ngAfterContentChecked() → ngAfterViewInit() → ngAfterViewChecked() → ngOnDestroy()
```

## 1. Lifecycle Hooks 🔄

Angular components have a predictable lifecycle. Hooks allow you to tap into these moments.

### All Lifecycle Hooks (Execution Order):
```
1. ngOnChanges()          // Input changes
2. ngOnInit()             // After first ngOnChanges()
3. ngDoCheck()            // Change detection
4. ngAfterContentInit()   // Content projection done
5. ngAfterContentChecked()
6. ngAfterViewInit()      // View & child views initialized
7. ngAfterViewChecked()
8. ngOnDestroy()          // Cleanup before destruction
```

### Practical Examples:

```typescript
@Component({
  selector: 'app-user-profile',
  template: `
    <div *ngIf="user">
      <h2>{{ user.name }}</h2>
      <app-user-details [user]="user"></app-user-details>
    </div>
  `
})
export class UserProfileComponent implements OnInit, OnChanges, OnDestroy {
  @Input() user: User | null = null;
  private destroy$ = new Subject<void>();

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['user'] && changes['user'].currentValue) {
      console.log('User input changed:', this.user);
    }
  }

  ngOnInit(): void {
    // Initial setup - API calls, subscriptions
    this.loadUserData();
  }

  ngAfterViewInit(): void {
    // DOM & child views ready - animations, third-party libs
    this.initializeCharts();
  }

  ngOnDestroy(): void {
    // Cleanup subscriptions, timers, event listeners
    this.destroy$.next();
    this.destroy$.complete();
  }
}
```

**Pro Tip**: Always implement `OnDestroy` for cleanup!

## 2. State Management 🏗️

### Local State (Component/Services)
```typescript
// Simple service for component state
@Injectable({ providedIn: 'root' })
export class TodoService {
  private todos$ = new BehaviorSubject<Todo[]>([]);
  todos$ = this.todos$.asObservable();

  addTodo(todo: Todo): void {
    const current = this.todos$.value;
    this.todos$.next([...current, todo]);
  }

  updateTodo(id: string, updates: Partial<Todo>): void {
    this.todos$.next(
      this.todos$.value.map(todo => 
        todo.id === id ? { ...todo, ...updates } : todo
      )
    );
  }
}
```

### NgRx (Global State) - Recommended for Complex Apps
```typescript
// actions.ts
export const todoActions = createActionGroup({
  source: 'Todo',
  events: {
    'Load Todos': emptyProps(),
    'Load Todos Success': props<{ todos: Todo[] }>(),
    'Add Todo': props<{ todo: Omit<Todo, 'id'> }>()
  }
});

// effects.ts
@Injectable()
export class TodoEffects {
  loadTodos$ = createEffect(() =>
    this.actions$.pipe(
      ofType(TodoActions.loadTodos),
      switchMap(() =>
        this.todoService.getTodos().pipe(
          map(todos => TodoActions.loadTodosSuccess({ todos })),
          catchError(() => of(TodoActions.loadTodosFailure()))
        )
      )
    )
  );
}

// reducer.ts
export const todoReducer = createReducer(
  initialState,
  on(TodoActions.loadTodosSuccess, (state, { todos }) => 
    ({ ...state, todos, loading: false })
);
```

## 3. Advanced Topics 🎯

### Signals (Angular 17+) - Next-Gen Reactivity
```typescript
@Component({
  template: `
    <div>
      <input [value]="name()" (input)="setName($any($event.target).value)">
      <p>Hello {{ fullName() }}</p>
    </div>
  `
})
export class UserComponent {
  name = signal('John');
  age = signal(30);

  fullName = computed(() => `${this.name()} (${this.age()})`);

  setName(name: string): void {
    this.name.set(name);
  }

  incrementAge(): void {
    this.age.update(age => age + 1);
  }
}
```

### Standalone Components (Angular 14+)
```typescript
// No NgModule needed!
import { Component, input, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-user-card',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="card">
      <h3>{{ user().name }}</h3>
      <p>Age: {{ age }}</p>
      <a [routerLink]="['/user', user().id]">View Profile</a>
    </div>
  `
})
export class UserCardComponent {
  user = input.required<User>();
  age = computed(() => this.user().age);
}
```

### Custom Decorators
```typescript
function UntilDestroyed() {
  return function (target: any, key?: string) {
    // Auto-unsubscribe on destroy
  };
}

@Component({...})
export class MyComponent {
  @UntilDestroyed() myObservable$ = this.someService.data$;
}
```

## 4. Real-World Scenarios 🌍

### Lazy Loading Feature Modules
```typescript
// app-routing.module.ts
const routes: Routes = [
  {
    path: 'dashboard',
    loadChildren: () => import('./dashboard/dashboard.module').then(m => m.DashboardModule)
  },
  {
    path: 'admin',
    loadChildren: () => import('./admin/admin.module').then(m => m.AdminModule),
    canActivate: [AuthGuard]
  }
];
```

### Resolvers for Data Preloading
```typescript
@Injectable({ providedIn: 'root' })
export class UserResolver implements Resolve<User> {
  constructor(private userService: UserService) {}

  resolve(route: ActivatedRouteSnapshot): Observable<User> {
    return this.userService.getUser(route.params['id']).pipe(
      catchError(() => EMPTY)
    );
  }
}

// routing
{
  path: 'user/:id',
  component: UserDetailComponent,
  resolve: { user: UserResolver }
}
```

### Dynamic Forms with FormArray
```typescript
export class DynamicFormComponent {
  @Input() questions: QuestionBase<any>[] = [];
  form = this.fb.group({});

  ngOnInit() {
    this.questions.forEach(question => {
      const control = this.fb.control(question.value);
      this.form.addControl(question.key, control);
    });
  }
}
```

## 5. Best Practices ✅

### Folder Structure
```
src/
  app/
    core/              # Singletons (interceptors, guards)
    shared/            # Reusable components/pipes
    features/          # Feature modules
      users/
        +state/        # NgRx state
        components/
        services/
        user-routing.module.ts
    app.component.ts
```

### Error Handling & Loading States
```typescript
// Custom Http Interceptor
@Injectable()
export class LoadingInterceptor implements HttpInterceptor {
  constructor(private loadingService: LoadingService) {}

  intercept(req: HttpRequest<any>, next: HttpHandler) {
    this.loadingService.setLoading(true);
    
    return next.handle(req).pipe(
      finalize(() => this.loadingService.setLoading(false)),
      catchError(error => {
        this.loadingService.setError(error);
        return throwError(() => error);
      })
    );
  }
}
```

### Pure Pipes for Performance
```typescript
@Pipe({ name: 'sort', pure: true })
export class SortPipe implements PipeTransform {
  transform(items: any[], field: string): any[] {
    return items.sort((a, b) => a[field] > b[field] ? 1 : -1);
  }
}
```

## 6. Performance Optimization ⚡

### OnPush Change Detection
```typescript
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OptimizedListComponent {
  @Input() items: Item[] = [];
  items$ = new BehaviorSubject<Item[]>([]);

  constructor() {
    effect(() => {
      this.items$.next(this.items); // Only emits when items reference changes
    });
  }
}
```

### TrackBy for *ngFor
```typescript
trackByFn(index: number, item: Item): string {
  return item.id; // Stable identifier
}

<!-- template -->
<div *ngFor="let item of items$ | async; trackBy: trackByFn">
  {{ item.name }}
</div>
```

### Lazy Loading Images
```typescript
@Directive({
  selector: 'img[appLazyLoad]',
  host: {
    '[src]': 'safeSrc',
    '(viewport:enter)': 'loadImage()'
  }
})
export class LazyLoadDirective {
  @HostBinding('attr.src') safeSrc = 'assets/placeholder.png';

  constructor(private el: ElementRef<HTMLImageElement>) {}

  loadImage() {
    const img = new Image();
    img.src = this.el.nativeElement.dataset.src;
    img.onload = () => this.safeSrc = img.src;
  }
}
```

### Bundle Analysis
```json
// angular.json
"budgets": [
  {
    "type": "initial",
    "maximumWarning": "500kb",
    "maximumError": "1mb"
  }
]
```

## Quick Checklist 📋

- ✅ Use `OnPush` change detection
- ✅ Implement `OnDestroy` cleanup
- ✅ Use `trackBy` with `*ngFor`
- ✅ Lazy load feature modules
- ✅ Use Signals for new components
- ✅ Async pipe over manual subscriptions
- ✅ Standalone components (Angular 14+)
- ✅ Pure pipes when possible
- ✅ Resolvers for route data
- ✅ Http interceptors for loading/errors

This covers everything you need for production-ready Angular apps! 🚀

**Need deeper dive into any topic?** Let me know! 👇

<!-- examples:start -->
## More examples & practice

The overview lists many features quickly. These examples give working, modern versions of five areas where the original snippets are incomplete or have problems: lifecycle order, pipes and list filtering, a loading indicator, simple state, and a complete NgRx feature.

### Example 1 — Seeing the lifecycle hook order in the console (Section 12)
The note lists the order of the hooks. This component logs every hook, so you can watch the order yourself.
```ts
import {
  AfterContentChecked, AfterContentInit, AfterViewChecked, AfterViewInit, Component,
  DoCheck, Input, OnChanges, OnDestroy, OnInit, SimpleChanges
} from '@angular/core';

@Component({
  selector: 'app-lifecycle-demo',
  standalone: true,
  template: `<p>{{ label }}</p>`
})
export class LifecycleDemoComponent implements OnChanges, OnInit, DoCheck, AfterContentInit,
  AfterContentChecked, AfterViewInit, AfterViewChecked, OnDestroy {
  @Input() label = '';

  constructor() { console.log('constructor'); }
  ngOnChanges(c: SimpleChanges) { console.log('ngOnChanges ->', c['label'].currentValue); }
  ngOnInit() { console.log('ngOnInit'); }
  ngDoCheck() { console.log('ngDoCheck'); }
  ngAfterContentInit() { console.log('ngAfterContentInit'); }
  ngAfterContentChecked() { console.log('ngAfterContentChecked'); }
  ngAfterViewInit() { console.log('ngAfterViewInit'); }
  ngAfterViewChecked() { console.log('ngAfterViewChecked'); }
  ngOnDestroy() { console.log('ngOnDestroy'); }
}

@Component({
  selector: 'app-lifecycle-host',
  standalone: true,
  imports: [LifecycleDemoComponent],
  template: `
    <button (click)="show = !show">Toggle</button>
    <button (click)="label = label + '!'">Change label</button>
    @if (show) { <app-lifecycle-demo [label]="label" /> }
  `
})
export class LifecycleHostComponent {
  show = true;
  label = 'Hi';
}
```
When the page first renders:
```text
constructor
ngOnChanges -> Hi
ngOnInit
ngDoCheck
ngAfterContentInit
ngAfterContentChecked
ngAfterViewInit
ngAfterViewChecked
```
After "Change label" (the input changed, so `ngOnChanges` runs again, but the `Init` hooks do not):
```text
ngOnChanges -> Hi!
ngDoCheck
ngAfterContentChecked
ngAfterViewChecked
```
After "Toggle" (the component is removed): `ngOnDestroy`.

**Why it matters:** `ngDoCheck` and the `...Checked` hooks run on every change detection cycle, so never put heavy work in them.

### Example 2 — Pure pipes done right, and filtering with a computed signal (Section 10, Section 5.5)
The note's `SearchPipe` is impure (runs on every cycle), and its `SortPipe` calls `items.sort()`, which changes the original array in place. Here are safer versions.
```ts
// Pure pipe that does NOT change its input: it sorts a copy
@Pipe({ name: 'sortBy', standalone: true })   // pure by default
export class SortByPipe implements PipeTransform {
  transform<T>(items: readonly T[] | null, field: keyof T): T[] {
    return [...(items ?? [])].sort((a, b) =>
      String(a[field]).localeCompare(String(b[field]), undefined, { numeric: true }));
  }
}
```
For search, a `computed` signal replaces the impure pipe. It re-runs only when the list or the term changes.
```ts
interface User { id: number; name: string; }

@Component({
  selector: 'app-user-search',
  standalone: true,
  imports: [SortByPipe],
  template: `
    <input #search placeholder="Search users..." (input)="term.set(search.value)">
    <ul>
      @for (user of filtered() | sortBy:'name'; track user.id) { <li>{{ user.name }}</li> }
      @empty { <li>No users found</li> }
    </ul>
  `
})
export class UserSearchComponent {
  users = signal<User[]>([{ id: 1, name: 'John' }, { id: 2, name: 'Jane' }, { id: 3, name: 'Adam' }]);
  term = signal('');

  filtered = computed(() => {
    const t = this.term().toLowerCase();
    return this.users().filter(u => u.name.toLowerCase().includes(t));
  });
}
```
With an empty box the list is `Adam, Jane, John`. Typing `ja` shows only `Jane`. Typing `zzz` shows `No users found`.

**Why it matters:** the original array in `users()` is never reordered, so other parts of the app that read it are not affected.

### Example 3 — A loading indicator that works with parallel requests (Section 5.5)
The note's `LoadingInterceptor` calls `setLoading(false)` when any request finishes. If two requests run together, the spinner disappears when the first one ends. Count the requests instead, using the functional interceptor style.
```ts
import { Injectable, computed, signal } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { finalize } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private pending = signal(0);
  readonly isLoading = computed(() => this.pending() > 0);

  start() { this.pending.update(n => n + 1); }
  stop()  { this.pending.update(n => Math.max(0, n - 1)); }
}

export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  const loading = inject(LoadingService);
  loading.start();
  return next(req).pipe(finalize(() => loading.stop()));   // runs on success, error and cancel
};

// app.config.ts
provideHttpClient(withInterceptors([loadingInterceptor]))

// app.component.ts
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    @if (loading.isLoading()) { <div class="spinner">Loading...</div> }
    <router-outlet />
  `
})
export class AppComponent {
  loading = inject(LoadingService);
}
```
Two requests start: the count goes `0 -> 1 -> 2`. The first one finishes: `2 -> 1`, the spinner stays. The second finishes: `1 -> 0`, the spinner disappears.

> [!TIP]
> If you still have class-based interceptors (`implements HttpInterceptor`, like the `AuthInterceptor` in the note), keep them working with `provideHttpClient(withInterceptorsFromDi())` and register them under the `HTTP_INTERCEPTORS` token.

### Example 4 — A todo store with signals, fixing the duplicate name in the note (Section 2, State Management)
The note's `TodoService` declares `todos$` twice (the private subject and the public stream share one name), so it does not compile. Here is the same service with signals, plus a template that uses it.
```ts
export interface Todo { id: string; title: string; done: boolean; }

@Injectable({ providedIn: 'root' })
export class TodoStore {
  private readonly _todos = signal<Todo[]>([]);
  readonly todos = this._todos.asReadonly();                       // outside code cannot call set()
  readonly remaining = computed(() => this._todos().filter(t => !t.done).length);

  add(title: string) {
    this._todos.update(list => [...list, { id: crypto.randomUUID(), title, done: false }]);
  }
  update(id: string, changes: Partial<Todo>) {
    this._todos.update(list => list.map(t => (t.id === id ? { ...t, ...changes } : t)));
  }
  remove(id: string) {
    this._todos.update(list => list.filter(t => t.id !== id));
  }
}

@Component({
  selector: 'app-todos',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <input #title (keyup.enter)="store.add(title.value); title.value = ''" placeholder="New todo">
    <p>{{ store.remaining() }} left</p>
    <ul>
      @for (t of store.todos(); track t.id) {
        <li>
          <input type="checkbox" [checked]="t.done" (change)="store.update(t.id, { done: !t.done })">
          {{ t.title }}
          <button (click)="store.remove(t.id)">x</button>
        </li>
      }
    </ul>
  `
})
export class TodosComponent {
  store = inject(TodoStore);
}
```
Add "Buy milk" and "Write notes": the page shows `2 left`. Tick "Buy milk": `1 left`. Because every change creates a new array, `OnPush` updates the view correctly.

If you prefer RxJS, the corrected names are `private readonly _todos$ = new BehaviorSubject<Todo[]>([]);` and `readonly todos$ = this._todos$.asObservable();`.

### Example 5 — A complete NgRx feature that compiles (Section 2, NgRx)
The note's NgRx snippet mixes `todoActions` and `TodoActions`, and the reducer is missing a closing bracket. This is a full minimal feature with `createFeature` and a functional effect (NgRx 17+).
```ts
// todo.actions.ts
export const TodoActions = createActionGroup({
  source: 'Todo',
  events: {
    'Load Todos': emptyProps(),
    'Load Todos Success': props<{ todos: Todo[] }>(),
    'Load Todos Failure': props<{ error: string }>()
  }
});

// todo.feature.ts  (reducer + selectors in one place)
interface TodoState { todos: Todo[]; loading: boolean; error: string | null; }
const initialState: TodoState = { todos: [], loading: false, error: null };

export const todoFeature = createFeature({
  name: 'todos',
  reducer: createReducer(
    initialState,
    on(TodoActions.loadTodos, state => ({ ...state, loading: true, error: null })),
    on(TodoActions.loadTodosSuccess, (state, { todos }) => ({ ...state, todos, loading: false })),
    on(TodoActions.loadTodosFailure, (state, { error }) => ({ ...state, loading: false, error }))
  )
});
// createFeature gives you todoFeature.selectTodos, selectLoading and selectError for free

// todo.effects.ts
export const loadTodos = createEffect(
  (actions$ = inject(Actions), api = inject(TodoApi)) =>
    actions$.pipe(
      ofType(TodoActions.loadTodos),
      exhaustMap(() =>
        api.getTodos().pipe(
          map(todos => TodoActions.loadTodosSuccess({ todos })),
          catchError(err => of(TodoActions.loadTodosFailure({ error: String(err.message ?? err) })))
        )
      )
    ),
  { functional: true }
);

// app.config.ts
providers: [provideStore(), provideState(todoFeature), provideEffects({ loadTodos }), provideHttpClient()]

// component
@Component({
  selector: 'app-todo-list',
  standalone: true,
  template: `
    @if (loading()) { <p>Loading...</p> }
    @for (t of todos(); track t.id) { <li>{{ t.title }}</li> }
  `
})
export class TodoListComponent implements OnInit {
  private store = inject(Store);
  todos = this.store.selectSignal(todoFeature.selectTodos);
  loading = this.store.selectSignal(todoFeature.selectLoading);

  ngOnInit() { this.store.dispatch(TodoActions.loadTodos()); }
}
```
The flow in Redux DevTools is: `[Todo] Load Todos` (loading becomes true), then `[Todo] Load Todos Success` (todos set, loading false), or `Load Todos Failure` if the API fails.

**Why it matters:** the whole state change is described by plain actions, which is what makes time-travel debugging possible.

### Practice
1. In which hook can you safely use a `@ViewChild` element, and why not in `ngOnInit`?
   **Answer:** `ngAfterViewInit`. In `ngOnInit` the component's view has not been created yet, so the reference is still `undefined`.
2. Replace `*ngFor="let item of items; trackBy: trackByFn"` with the new syntax.
   **Answer:** `@for (item of items; track item.id) { {{ item.name }} }`, and the `trackByFn` method is no longer needed.
3. Why is a pipe that calls `items.sort(...)` on its input a bug waiting to happen?
   **Answer:** `Array.prototype.sort` changes the array in place. The input array belongs to the parent, so its order changes without the parent knowing. Always copy first: `[...items].sort(...)`.
<!-- examples:end -->
