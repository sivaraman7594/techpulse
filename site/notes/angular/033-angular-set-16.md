<!-- part: Modern Angular, State & Architecture -->
# Angular Interview Set 16 — Functional Guards, InjectionToken, Signals & shareReplay
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Basic vs advanced pairs for guards, dependency injection, zone performance, signals, forms validation and HTTP caching. The modern advanced forms are functional guards, InjectionToken, runOutsideAngular, computed/effect, async validators and shareReplay.

```mermaid
flowchart TD
    N["Navigation request"] --> G{"Functional guard"}
    G -->|"allowed"| OK["Route activates"]
    G -->|"denied"| U["Return UrlTree redirect"]
```

### Key points
- **Functional guards** are plain functions using `inject()`; returning a `UrlTree` redirects instead of just blocking.
- **InjectionToken** injects non-class values (config, interfaces) with an optional factory.
- **runOutsideAngular** runs noisy code (scroll, timers) without triggering change detection.
- **computed()** derives a value from signals; **effect()** runs side effects when signals change.
- **Async validators** check against the server, for example a username availability call.
- **shareReplay(1)** caches an HTTP response so many subscribers cause one request.

### Quick example
```typescript
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isLoggedIn() ? true : router.createUrlTree(['/login']);
};
// { path: 'admin', component: Admin, canActivate: [authGuard] }
```

> [!TIP]
> Class-based guards are deprecated in favour of functional guards; mention this when asked about guards.
<!-- visual:end -->

Here are more topics taking core concepts from **Basic** implementation to **Advanced** architecture, focusing on modern Angular standards (v16+) and performance optimization.

---

### **1. Route Guards: Basic (Class) vs. Advanced (Functional & UrlTree)**
**Scenario:** Protecting routes (e.g., only Admins can access `/admin`).

**Level 1: Basic (Class-Based Guard)**
*   *Concept:* Create a class implementing `CanActivate`.
*   *Code:*
    ```typescript
    @Injectable({ providedIn: 'root' })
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

**Level 2: Advanced (Functional Guard & UrlTree)**
*   *Concept:* Modern Angular (v14.1+) favors functional guards. They are lighter (no class overhead) and easier to tree-shake. Returning a `UrlTree` is cleaner than injecting the Router to navigate.
*   *Code:*
    ```typescript
    // auth.guard.ts
    import { inject } from '@angular/core';
    import { CanActivateFn, Router } from '@angular/router';

    export const authGuard: CanActivateFn = () => {
      const authService = inject(AuthService);
      const router = inject(Router);

      if (authService.isLoggedIn()) {
        return true; // Allow access
      }
      
      // Return a UrlTree to redirect immediately
      // This is cleaner than router.navigate(...)
      return router.parseUrl('/login');
    };
    ```

---

### **2. Dependency Injection: Basic (Service) vs. Advanced (InjectionToken & Factory)**
**Scenario:** Injecting configuration or services.

**Level 1: Basic (Class Provider)**
*   *Concept:* You inject a Service class.
*   *Code:* `constructor(private http: HttpClient) {}`

**Level 2: Advanced (InjectionToken & Factory Provider)**
*   *Scenario:* You need to inject a **Configuration Object** (not a class) or decide at runtime which implementation of a service to use (e.g., `MockService` vs `RealService`).

**Code:**
```typescript
// 1. Define a Token (since it's not a class)
export const APP_CONFIG = new InjectionToken<AppConfig>('app-config');

// 2. Define the Factory (Logic to create the value)
export function configFactory() {
  // Logic: Read from window, environment, or async source
  return {
    apiUrl: 'https://api.myapp.com',
    theme: 'dark'
  };
}

// 3. Provide it in module or config
providers: [
  { 
    provide: APP_CONFIG, 
    useFactory: configFactory 
  }
]

// 4. Inject it using @Inject
constructor(@Inject(APP_CONFIG) private config: AppConfig) {
  console.log(this.config.apiUrl);
}
```

---

### **3. Performance: Basic (NgZone) vs. Advanced (runOutsideAngular)**
**Scenario:** Running heavy computations or third-party libraries (like D3.js charts or Google Maps).

**Level 1: Basic (Running inside Zone)**
*   *Problem:* Everything you do triggers Angular's change detection. If a third-party library triggers events rapidly (like a `mousemove` or a scroll event), Angular checks the whole app for changes thousands of times per second, freezing the UI.

**Level 2: Advanced (runOutsideAngular)**
*   *Concept:* Execute code *outside* Angular's Zone, so it doesn't trigger change detection. Only when you are finished, manually trigger an update.

**Code:**
```typescript
import { Component, NgZone } from '@angular/core';

export class ChartComponent {
  constructor(private ngZone: NgZone) {}

  initHeavyChart() {
    // Run this OUTSIDE Angular Zone
    this.ngZone.runOutsideAngular(() => {
      
      // Imagine this is a heavy D3.js interaction or mousemove event
      document.addEventListener('mousemove', (e) => {
        // This runs without triggering Angular change detection
        console.log('Mouse moving... UI stays smooth');
        
        if (e.clientX > 500) {
          // IF we need to update the UI, re-enter the zone manually
          this.ngZone.run(() => {
            this.message = 'Crossed threshold!';
          });
        }
      });
      
    });
  }
}
```

---

### **4. Signals: Basic (State) vs. Advanced (Computed & Effects)**
**Scenario:** Managing reactive state without RxJS Subject boilerplate.

**Level 1: Basic (Signal)**
*   *Concept:* A wrapper around a value that notifies subscribers when it changes.
*   *Code:*
    ```typescript
    count = signal(0);
    increment() { this.count.update(v => v + 1); }
    // Template: {{ count() }}
    ```

**Level 2: Advanced (Computed & Effects)**
*   *Scenario:* You have a cart. You need the Total Price to update automatically whenever Items or Tax changes. You also need to log to the console whenever Total Price changes.

**Code:**
```typescript
export class CartComponent {
  // 1. Source Signals
  items = signal<Item[]>([]);
  taxRate = signal(0.05);

  // 2. Computed Signal (Derived State)
  // Automatically recalculates if 'items' or 'taxRate' changes
  totalPrice = computed(() => {
    const subtotal = this.items().reduce((sum, item) => sum + item.price, 0);
    return subtotal * (1 + this.taxRate());
  });

  constructor() {
    // 3. Effect (Side Effects)
    // Runs automatically when any accessed signal changes
    effect(() => {
      if (this.totalPrice() > 1000) {
        console.log('High value cart:', this.totalPrice());
        // Trigger analytics or discount modal
      }
    });
  }
}
```

---

### **5. Forms: Basic (Validation) vs. Advanced (Async Validators)**
**Scenario:** Validating user input.

**Level 1: Basic (Sync Validators)**
*   *Concept:* Checking required, minLength, or patterns immediately.
*   *Code:* `Validators.required, Validators.email`

**Level 2: Advanced (Async Validators)**
*   *Scenario:* Checking if a username is already taken in the database. This requires an API call.

**Code:**
```typescript
// unique-username.validator.ts
import { AbstractControl, ValidationErrors } from '@angular/forms';
import { UserService } from './user.service';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';

export class UniqueUsernameValidator {
  static createValidator(userService: UserService) {
    return (control: AbstractControl): Observable<ValidationErrors | null> => {
      return userService.checkUsername(control.value).pipe(
        map(isTaken => (isTaken ? { usernameTaken: true } : null)),
        catchError(() => of(null)) // Return null if API fails to allow submission
      );
    };
  }
}

// Usage in Component
this.fb.control('', {
  asyncValidators: [UniqueUsernameValidator.createValidator(this.userService)],
  updateOn: 'blur' // Optimization: Only check when user leaves input
});
```

---

### **6. HTTP: Basic (Get Data) vs. Advanced (Caching with shareReplay)**
**Scenario:** Fetching common data like "App Settings" or "User Profile".

**Level 1: Basic (Fresh Request)**
*   *Problem:* Every time you call `getSettings()`, it sends a new HTTP request. If 3 components need settings, you fire 3 API calls.

**Level 2: Advanced (Caching via shareReplay)**
*   *Concept:* Use RxJS to share the execution of the observable and replay the last result to new subscribers.

**Code:**
```typescript
export class SettingsService {
  private settingsCache$: Observable<Settings>;

  constructor(private http: HttpClient) {}

  getSettings(): Observable<Settings> {
    if (!this.settingsCache$) {
      this.settingsCache$ = this.http.get<Settings>('/api/settings').pipe(
        // 1. shareReplay(1) keeps the last result in memory
        // 2. It replays it to any new subscriber
        // 3. It prevents multiple HTTP calls
        shareReplay(1) 
      );
    }
    return this.settingsCache$;
  }

  // Force refresh
  refreshSettings() {
    this.settingsCache$ = null;
    return this.getSettings();
  }
}
```

<!-- examples:start -->
## More examples & practice

These examples go beyond the note's basic snippets: a role-based guard that reads route data, a tree-shakable InjectionToken, a debounced async validator, a time-limited HTTP cache and a scroll listener that stays outside the zone.

### Example 1 — Role-based functional guard that reads route data
The note shows a login guard. In a real app one guard should be reused for many routes, with the required role set per route in `data`.
```ts
// role.guard.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const roleGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const required = route.data['role'] as string | undefined;

  if (!auth.isLoggedIn()) {
    // Remember where the user wanted to go
    return router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url },
    });
  }
  if (required && !auth.hasRole(required)) {
    return router.createUrlTree(['/forbidden']);
  }
  return true;
};

// app.routes.ts
export const routes: Routes = [
  { path: 'admin', component: AdminComponent,
    canActivate: [roleGuard], data: { role: 'Admin' } },
  { path: 'reports', component: ReportsComponent,
    canActivate: [roleGuard], data: { role: 'Manager' } },
];
```
```text
Anonymous user  -> /admin   => redirected to /login?returnUrl=%2Fadmin
Logged in (User) -> /admin  => redirected to /forbidden
Logged in (Admin) -> /admin => route activates
```
**Why it matters:** returning a `UrlTree` lets the router cancel the current navigation cleanly, and `route.data` makes one guard reusable.

### Example 2 — InjectionToken with a default factory and `inject()`
Writing a factory by hand and listing it in every module is noisy. A token can carry its own default factory, so it works without any provider.
```ts
import { InjectionToken, inject, Component } from '@angular/core';

export interface AppConfig {
  apiUrl: string;
  theme: 'light' | 'dark';
}

// Tree-shakable: no provider needed, the default comes from the factory
export const APP_CONFIG = new InjectionToken<AppConfig>('app-config', {
  providedIn: 'root',
  factory: () => ({ apiUrl: '/api', theme: 'light' }),
});

// Override for one environment in app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    { provide: APP_CONFIG, useValue: { apiUrl: 'https://api.myapp.com', theme: 'dark' } },
  ],
};

@Component({ selector: 'app-header', standalone: true, template: `<h1>{{ cfg.theme }}</h1>` })
export class HeaderComponent {
  cfg = inject(APP_CONFIG); // no @Inject decorator, no constructor
}
```
**Why it matters:** `inject(TOKEN)` works in field initialisers and functional guards, and a default factory means tests need no extra setup.

### Example 3 — Async validator with debounce (no request per keystroke)
The note's validator calls the API on every change. Using a timer inside the validator cancels stale requests automatically, because Angular unsubscribes from the previous run.
```ts
import { AbstractControl, AsyncValidatorFn, ValidationErrors } from '@angular/forms';
import { Observable, of, timer } from 'rxjs';
import { switchMap, map, catchError } from 'rxjs/operators';

export function uniqueUsername(userService: UserService, delayMs = 400): AsyncValidatorFn {
  return (control: AbstractControl): Observable<ValidationErrors | null> => {
    if (!control.value) return of(null);
    return timer(delayMs).pipe(
      switchMap(() => userService.checkUsername(control.value)),
      map(isTaken => (isTaken ? { usernameTaken: true } : null)),
      catchError(() => of(null)),
    );
  };
}

// Component
form = this.fb.nonNullable.group({
  username: ['', {
    validators: [Validators.required, Validators.minLength(3)],
    asyncValidators: [uniqueUsername(this.userService)],
  }],
});
```
```html
@if (form.controls.username.pending) { <small>Checking...</small> }
@if (form.controls.username.hasError('usernameTaken')) { <small>Name already used</small> }
```
> [!TIP]
> Async validators only run when all sync validators pass, so `minLength` also saves API calls.

**Why it matters:** `pending` status lets the UI show a spinner, and the timer avoids flooding the server.

### Example 4 — HTTP cache that expires, with `shareReplay` config
`shareReplay(1)` alone keeps the value forever, and can keep a failed source alive. A config object plus an expiry timer fixes both.
```ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, shareReplay, timer, switchMap, BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private http = inject(HttpClient);
  private refresh$ = new BehaviorSubject<void>(undefined);

  // Reloads every 5 minutes or when refresh() is called
  readonly settings$: Observable<Settings> = this.refresh$.pipe(
    switchMap(() => this.http.get<Settings>('/api/settings')),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  refresh() { this.refresh$.next(); }
}
```
**Why it matters:** `refCount: true` unsubscribes from the source when nobody listens, so the cache does not leak, and `refresh()` replaces the fragile "set cache to null" pattern.

### Example 5 — Scroll listener outside the zone, update UI only when needed
The note uses `mousemove`. Here is a more common case: a "back to top" button that must not trigger change detection on every scroll event.
```ts
import { Component, NgZone, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { fromEvent, Subscription, auditTime, map, distinctUntilChanged } from 'rxjs';

@Component({
  selector: 'app-back-to-top',
  standalone: true,
  template: `@if (visible()) { <button (click)="top()">Top</button> }`,
})
export class BackToTopComponent implements OnInit, OnDestroy {
  private zone = inject(NgZone);
  visible = signal(false);
  private sub?: Subscription;

  ngOnInit() {
    this.zone.runOutsideAngular(() => {
      this.sub = fromEvent(window, 'scroll').pipe(
        auditTime(100),
        map(() => window.scrollY > 400),
        distinctUntilChanged(),            // only react when the flag flips
      ).subscribe(show => this.zone.run(() => this.visible.set(show)));
    });
  }

  top() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
  ngOnDestroy() { this.sub?.unsubscribe(); }
}
```
**Why it matters:** change detection runs only twice (show and hide), not hundreds of times per scroll.

### Practice
1. Write a `computed` signal `isHighValue` that is true when the cart total is above 1000, and an `effect` that logs only when it flips to true.
   **Answer:**
   ```ts
   isHighValue = computed(() => this.totalPrice() > 1000);
   constructor() {
     effect(() => { if (this.isHighValue()) console.log('High value cart'); });
   }
   ```
2. Change `roleGuard` so a route can accept several roles (`data: { roles: ['Admin','Manager'] }`).
   **Answer:** read `const roles = route.data['roles'] as string[] ?? [];` and check `roles.length === 0 || roles.some(r => auth.hasRole(r))`.
3. Why can `ngZone.run(...)` inside `runOutsideAngular` be called many times safely?
   **Answer:** it only re-enters the zone for that one callback, which triggers one change detection pass per call. Reduce calls with `distinctUntilChanged` or `auditTime`.
<!-- examples:end -->
