<!-- part: Interview Q&A -->
# Angular Set 16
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
