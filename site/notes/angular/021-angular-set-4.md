<!-- part: Performance, Memory & Change Detection -->
# Angular Interview Set 4 — CanDeactivate, Multicasting, takeUntil & APP_INITIALIZER
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Practical patterns: block navigation with unsaved changes, share one HTTP call among subscribers, clean up with takeUntil, load config at startup and separate smart from dumb components.

```mermaid
flowchart TD
    A["Smart container component"] -->|"Input data"| B["Dumb presentational component"]
    B -->|"Output events"| A
    A --> C["Service"]
    C --> D["API (shareReplay)"]
    A --> E["CanDeactivate guard"]
```

### Key points
- **CanDeactivate**: confirms before leaving a form with unsaved changes.
- **shareReplay**: multicasts one HTTP call to many subscribers and caches the result.
- **takeUntil pattern**: a destroy Subject ends subscriptions to prevent leaks.
- **APP_INITIALIZER**: runs async setup (like loading config) before the app starts; `provideAppInitializer` is the modern form.
- **Environment files**: separate settings per build target for CI/CD.
- **Smart component**: fetches data and holds state.
- **Dumb component**: only inputs and outputs, easy to test and reuse.

### Quick example
```typescript
data$ = this.http.get<User[]>('/api/users').pipe(shareReplay(1));

// two subscribers, one HTTP request
this.data$.subscribe(a => console.log('A', a));
this.data$.subscribe(b => console.log('B', b));
// Network tab shows a single GET /api/users
```

> [!TIP]
> Without shareReplay, each subscribe (or async pipe) to a cold HTTP Observable fires another request.
<!-- visual:end -->

Here are further advanced Angular topics focusing on architectural scalability, performance optimization, and complex real-time scenarios.

---

### **1. Preventing Unsaved Changes (CanDeactivate Guard)**
**Scenario:** A user is filling out a long "Insurance Application" form. They accidentally click the "Back" button or close the browser tab. All their data is lost.

**Solution:** Use a `CanDeactivate` guard to check if the form is dirty (unsaved) and prompt the user.

**Step 1: Create the Guard**
```typescript
import { Injectable } from '@angular/core';
import { CanDeactivate, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Observable } from 'rxjs';

// Interface that components must implement
export interface CanComponentDeactivate {
  canDeactivate: () => Observable<boolean> | Promise<boolean> | boolean;
}

@Injectable({
  providedIn: 'root'
})
export class PendingChangesGuard implements CanDeactivate<CanComponentDeactivate> {
  
  canDeactivate(
    component: CanComponentDeactivate,
    currentRoute: ActivatedRouteSnapshot,
    currentState: RouterStateSnapshot,
    nextState?: RouterStateSnapshot
  ): Observable<boolean> | Promise<boolean> | boolean {
    
    // If the component has a canDeactivate method, call it
    return component.canDeactivate ? component.canDeactivate() : true;
  }
}
```

**Step 2: Implement in Component**
```typescript
import { Component } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';

@Component({
  template: `<form [formGroup]="myForm">...</form>`
})
export class InsuranceFormComponent implements CanComponentDeactivate {
  myForm: FormGroup;

  constructor(private fb: FormBuilder) {
    this.myForm = this.fb.group({ /* controls */ });
  }

  canDeactivate(): boolean {
    // If form is not dirty, allow navigation
    if (!this.myForm.dirty) return true;
    
    // Otherwise ask user
    return confirm('You have unsaved changes. Discard them?');
  }
}
```

**Step 3: Apply in Routing**
```typescript
{ 
  path: 'insurance-form', 
  component: InsuranceFormComponent, 
  canDeactivate: [PendingChangesGuard] 
}
```

---

### **2. RxJS Multicasting: Avoiding Duplicate API Calls**
**Scenario:** You have a "User Profile" component used in the Header, Sidebar, and Main Content area. All three subscribe to `userService.getUserProfile()` simultaneously.

**Problem:** By default, Observables are "Unicast". This fires **3 HTTP requests** to the server.

**Solution:** Use `shareReplay`. This makes the Observable "Multicast", sharing the execution among all subscribers and caching the result.

**Service Code:**
```typescript
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, shareReplay } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class UserService {
  private cache$: Observable<any>;

  constructor(private http: HttpClient) {}

  getUserProfile(): Observable<any> {
    if (!this.cache$) {
      // shareReplay(1) caches the last emitted value
      // and replays it for new subscribers.
      this.cache$ = this.http.get('/api/profile').pipe(
        shareReplay(1)
      );
    }
    return this.cache$;
  }
  
  // Clear cache if user updates profile
  invalidateCache() {
    this.cache$ = null;
  }
}
```

**Result:** No matter how many components subscribe, only **one** HTTP request is made. The data is shared.

---

### **3. Handling Memory Leaks (The TakeUntil Pattern)**
**Scenario:** You subscribe to an infinite stream (e.g., WebSockets or `interval`) in a component. The user navigates away, but the subscription continues running in the background.

**Problem:** Memory leaks and application crashes.

**Solution:** Use the `takeUntil` operator to automatically unsubscribe when the component is destroyed.

```typescript
import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subject, interval, takeUntil } from 'rxjs';

@Component({
  selector: 'app-notifications',
  template: `...`
})
export class NotificationsComponent implements OnInit, OnDestroy {
  // 1. Create a subject to signal destruction
  private destroy$ = new Subject<void>();

  ngOnInit() {
    // 2. Stream emits every second
    const source$ = interval(1000);

    source$.pipe(
      // 3. Complete the stream when destroy$ emits
      takeUntil(this.destroy$)
    ).subscribe(val => {
      console.log('Checking notifications...', val);
    });
  }

  ngOnDestroy() {
    // 4. Trigger the destruction signal
    this.destroy$.next();
    this.destroy$.complete();
  }
}
```

---

### **4. Dynamic Configuration with APP_INITIALIZER**
**Scenario:** Your app needs to load a configuration file (e.g., `config.json` containing API keys or feature flags) from the server **before** the application starts. You cannot hardcode these in `environment.ts`.

**Solution:** Use `APP_INITIALIZER`.

**Step 1: Create a Config Service**
```typescript
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ConfigService {
  private config: any;

  constructor(private http: HttpClient) {}

  loadConfig(): Promise<void> {
    return firstValueFrom(this.http.get('/assets/config.json'))
      .then(data => {
        this.config = data;
      });
  }

  getConfig() {
    return this.config;
  }
}
```

**Step 2: Register in App Module/Config**
```typescript
import { APP_INITIALIZER } from '@angular/core';
import { ConfigService } from './config.service';

export const appConfig: ApplicationConfig = {
  providers: [
    // ... other providers
    {
      provide: APP_INITIALIZER,
      useFactory: (configService: ConfigService) => () => configService.loadConfig(),
      multi: true,
      deps: [ConfigService]
    }
  ]
};
```

**Result:** Angular will show the loading screen until `loadConfig()` resolves.

---

### **5. Environment Variables (CI/CD Ready)**
**Scenario:** You have Dev, Staging, and Prod environments. You don't want to manually change API URLs every time you build.

**Solution:** Use `environment` files.

**File Structure:**
```
src/
  environments/
    environment.ts          (Default/Dev)
    environment.prod.ts     (Production)
    environment.staging.ts  (Staging)
```

**environment.ts (Dev):**
```typescript
export const environment = {
  production: false,
  apiUrl: 'https://dev-api.myapp.com'
};
```

**environment.prod.ts:**
```typescript
export const environment = {
  production: true,
  apiUrl: 'https://api.myapp.com'
};
```

**Usage in Service:**
```typescript
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private baseUrl = environment.apiUrl; // Automatically switches based on build
  
  constructor(private http: HttpClient) {}
  
  getData() {
    return this.http.get(`${this.baseUrl}/data`);
  }
}
```

**Build Command:**
`ng build --configuration production` (Uses `environment.prod.ts`)

---

### **6. Angular Architectural Pattern: Smart vs. Dumb Components**
**Scenario:** You have a reusable "User Card" component. It works fine on the Dashboard, but when you use it on the Admin Panel, you need to change the API call logic inside the card. This leads to messy `if/else` logic inside the component.

**Real-Time Architecture:**

1.  **Smart Component (Container):** Knows about services, API calls, and business logic.
2.  **Dumb Component (Presentational):** Only knows about `@Input` and `@Output`. It has no knowledge of services.

**Dumb Component (user-card.component.ts):**
```typescript
import { Component, Input, Output, EventEmitter } from '@angular/core';

@Component({
  selector: 'app-user-card',
  template: `
    <div class="card">
      <h3>{{ user.name }}</h3>
      <button (click)="select.emit(user)">Select User</button>
    </div>
  `
})
export class UserCardComponent {
  // Data comes IN via Input
  @Input() user: any; 
  
  // Events go OUT via Output
  @Output() select = new EventEmitter<any>();
}
```

**Smart Component (user-list.component.ts):**
```typescript
import { Component } from '@angular/core';
import { UserService } from './user.service';

@Component({
  selector: 'app-user-list',
  template: `
    <app-user-card 
      *ngFor="let user of users"
      [user]="user"
      (select)="onUserSelect($event)">
    </app-user-card>
  `
})
export class UserListComponent {
  users: any[];

  constructor(private userService: UserService) {
    this.users = this.userService.getUsers(); // Logic here
  }

  onUserSelect(user: any) {
    console.log('Handling logic for:', user.id);
    // Navigate, open modal, etc.
  }
}
```

**Benefit:** `UserCardComponent` is now reusable anywhere. It doesn't care where the data comes from or what happens when clicked.

<!-- examples:start -->
## More examples & practice

The note shows class-based guards, `takeUntil` and `APP_INITIALIZER`. These examples show the current function-based versions and cover details the note leaves out: the browser tab close, a cache you can refresh, and a startup config that fails safely.

### Example 1 — A functional `CanDeactivate` guard plus tab-close protection
The guard only protects in-app navigation. Closing the tab or reloading needs a `beforeunload` handler as well. Also, after a successful save the form must be marked pristine, or the guard blocks the redirect that follows.
```ts
import { CanDeactivateFn } from '@angular/router';

export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) =>
  component.hasUnsavedChanges() ? confirm('You have unsaved changes. Leave anyway?') : true;

// routes
{ path: 'insurance-form', component: InsuranceFormComponent, canDeactivate: [unsavedChangesGuard] }
```
```ts
@Component({ selector: 'app-insurance-form', standalone: true, imports: [ReactiveFormsModule], templateUrl: './insurance-form.html' })
export class InsuranceFormComponent implements HasUnsavedChanges {
  private fb = inject(NonNullableFormBuilder);
  private router = inject(Router);
  private api = inject(InsuranceApi);

  form = this.fb.group({ fullName: [''], policyType: ['car'] });

  hasUnsavedChanges() { return this.form.dirty; }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(e: BeforeUnloadEvent) {
    if (this.form.dirty) e.preventDefault();   // the browser shows its own "Leave site?" prompt
  }

  save() {
    this.api.submit(this.form.getRawValue()).subscribe(() => {
      this.form.markAsPristine();              // otherwise the guard blocks the next line
      this.router.navigate(['/done']);
    });
  }
}
```
```text
Edit a field, click Back   -> "You have unsaved changes. Leave anyway?"
Edit a field, press Save   -> navigates to /done with no prompt
```
**Why it matters:** the guard and the `beforeunload` handler share one rule, `form.dirty`, so they cannot disagree.

### Example 2 — `takeUntilDestroyed` instead of the `destroy$` Subject
Same polling component as the note, with no `Subject`, no `ngOnDestroy` and no `OnInit` needed.
```ts
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval, switchMap } from 'rxjs';

@Component({
  selector: 'app-notifications',
  standalone: true,
  template: `<p>Unread: {{ unread() }}</p>`,
})
export class NotificationsComponent {
  private api = inject(NotificationApi);
  private destroyRef = inject(DestroyRef);
  unread = signal(0);

  constructor() {
    // in a constructor or field initializer, no argument is needed
    interval(30_000)
      .pipe(switchMap(() => this.api.unreadCount()), takeUntilDestroyed())
      .subscribe(n => this.unread.set(n));
  }

  startLater() {
    // outside the injection context, pass a DestroyRef
    interval(1000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(console.log);
  }
}
```
**Why it matters:** forgetting `ngOnDestroy` is the most common cause of leaks. This version cannot forget.

> [!WARNING]
> `takeUntilDestroyed()` with no argument throws if it is called outside an injection context, for example inside `ngOnInit`. Inject `DestroyRef` and pass it in that case.

### Example 3 — A shared cache that you can refresh
The note's `shareReplay(1)` cache never refreshes, and its `invalidateCache` makes the next caller start a new request but leaves current subscribers on stale data. A refresh trigger fixes both.
```ts
import { BehaviorSubject, shareReplay, switchMap } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private http = inject(HttpClient);
  private reload$ = new BehaviorSubject<void>(undefined);

  // every reload$.next() triggers a new GET and pushes the result to ALL subscribers
  readonly profile$ = this.reload$.pipe(
    switchMap(() => this.http.get<Profile>('/api/profile')),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  refresh() { this.reload$.next(); }
}

// Header and Sidebar both use: profile$ = inject(ProfileService).profile$;  and  {{ (profile$ | async)?.name }}
// After saving the profile: this.profileService.refresh();
```
```text
Page load: Header and Sidebar subscribe -> 1 x GET /api/profile (both show "Ada")
User saves a new name, refresh() is called -> 1 x GET /api/profile (both update to "Ada L.")
```
**Why it matters:** `refCount: true` lets the HTTP source stop when nobody is listening (all components destroyed), so the next visit loads fresh data instead of showing an old value.

### Example 4 — `provideAppInitializer` with a safe fallback
The config must be loaded before the app starts, but a failed config call should not leave the user with a blank page.
```ts
export interface AppSettings {
  apiBaseUrl: string;
  features: Record<string, boolean>;
}

const DEFAULTS: AppSettings = { apiBaseUrl: '/api', features: {} };

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private http = inject(HttpClient);
  private _settings = DEFAULTS;

  get settings(): AppSettings { return this._settings; }

  async load(): Promise<void> {
    try {
      this._settings = await firstValueFrom(this.http.get<AppSettings>('/config.json'));
    } catch {
      console.warn('config.json could not be loaded, using defaults');
    }
  }
}

// app.config.ts (Angular 19+)
export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(),
    provideAppInitializer(() => inject(SettingsService).load()),
  ],
};
```
```json
{ "apiBaseUrl": "https://api.contoso.com", "features": { "betaSearch": true } }
```
```text
Bootstrap waits for load() -> components see settings.apiBaseUrl = "https://api.contoso.com"
If /config.json returns 500 -> warning in console, app starts with apiBaseUrl "/api"
```
**Why it matters:** the same JSON file can be replaced on each server after build, so one build runs in dev, staging and production.

> [!TIP]
> Before Angular 19 the same thing is written with `{ provide: APP_INITIALIZER, multi: true, useFactory: ... }`. `APP_INITIALIZER` is deprecated in favour of `provideAppInitializer`.

### Example 5 — Smart and dumb components with signals and OnPush
The user card knows nothing about services. The list component owns the data and decides what "select" means.
```ts
// dumb: user-card.component.ts
@Component({
  selector: 'app-user-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card">
      <h3>{{ user().name }}</h3>
      <button (click)="selected.emit(user())">Select</button>
    </div>
  `,
})
export class UserCardComponent {
  user = input.required<User>();
  selected = output<User>();
}

// smart: user-list.component.ts
@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [UserCardComponent],
  template: `
    @for (u of users(); track u.id) {
      <app-user-card [user]="u" (selected)="open($event)" />
    }
  `,
})
export class UserListComponent {
  private router = inject(Router);
  users = toSignal(inject(UserService).getUsers(), { initialValue: [] as User[] });

  open(user: User) { this.router.navigate(['/users', user.id]); }
}
```
The same card on the Admin page only needs a different parent:
```ts
// admin-user-list.component.ts: same card, different behaviour
open(user: User) { this.dialog.open(UserEditDialog, { data: user }); }
```
**Why it matters:** the card has no `if (isAdmin)` branches, and it is easy to test with `fixture.componentRef.setInput('user', ...)`.

### Practice
1. Write the `ng build` command and `angular.json` fragment that swaps `environment.ts` for `environment.staging.ts` in a `staging` configuration.
   **Answer:** run `ng generate environments` once, then:
   ```json
   "configurations": {
     "staging": {
       "fileReplacements": [
         { "replace": "src/environments/environment.ts", "with": "src/environments/environment.staging.ts" }
       ]
     }
   }
   ```
   and build with `ng build --configuration staging`.
2. Two components subscribe to `profile$` from Example 3 with the `async` pipe. How many GET requests happen on load?
   **Answer:** One, because `shareReplay` shares a single subscription to the source.
3. Change `unsavedChangesGuard` so it returns a Promise from a custom confirm dialog instead of `confirm()`.
   **Answer:** `CanDeactivateFn` may return `boolean | Promise<boolean> | Observable<boolean>`. Call `inject` first, synchronously, then return the result:
   ```ts
   export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) => {
     const dialog = inject(MatDialog);
     return component.hasUnsavedChanges()
       ? firstValueFrom(dialog.open(ConfirmDialogComponent).afterClosed(), { defaultValue: false })
       : true;
   };
   ```
<!-- examples:end -->
