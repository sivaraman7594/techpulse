<!-- part: Components, Templates & Communication -->
# Angular Interview Set 12 — Nested Routing, ng-template, Services & Validators
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Everyday Angular building blocks: nested routes with a shell component, virtual containers in templates, service scope, custom validators, getters, environments and friendly HTTP errors.

```mermaid
flowchart TD
    URL["URL /admin/users"] --> R["Router matches admin"]
    R --> Shell["AdminComponent shell"]
    Shell --> Side["Sidebar always visible"]
    Shell --> Out["router-outlet"]
    Out --> Child["UserListComponent"]
```

### Key points
- **Nested routing** uses a parent route with `children`; children render in the parent's `router-outlet`.
- **ng-container** groups elements without adding a DOM node.
- **ng-template** is declared but only rendered when something (e.g. `else`) asks for it.
- **Singleton service** uses `providedIn: 'root'`; a component-level `providers` entry gives one instance per component.
- **Custom validator** is a function returning `null` when valid or an error object when invalid.
- **Getters** keep template expressions short and readable.
- **Environments** swap config such as API URLs per build.
- **Error handling** maps technical HTTP errors to user-friendly messages in one place.

### Quick example
```typescript
import { AbstractControl, ValidationErrors } from '@angular/forms';

export function noSpaces(c: AbstractControl): ValidationErrors | null {
  return /\s/.test(c.value ?? '') ? { noSpaces: true } : null;
}
// new FormControl('john doe', noSpaces).errors -> { noSpaces: true }
```

> [!TIP]
> A child route path is relative to its parent. Forgetting the `router-outlet` in the parent is the classic reason child routes show nothing.
<!-- visual:end -->

Here is a detailed guide covering **Basic to Moderate** Angular scenarios. These are concepts you will use frequently in day-to-day development, explained with the "why" and "how."

---

### **1. Nested Routing (Master-Detail Layout)**
**Scenario:** You are building an Admin Dashboard.
*   The URL `/admin` shows a sidebar and a header.
*   The URL `/admin/users` shows the User List *inside* the admin layout.
*   The URL `/admin/settings` shows the Settings *inside* the admin layout.

**Detailed Explanation:**
This requires a "Parent Route" that acts as a shell (layout) and "Child Routes" that render inside a specific placeholder within that shell.

**Step 1: Parent Component (The Shell)**
This component has the static UI (Sidebar) and a `<router-outlet>` for the dynamic content.

```typescript
// admin.component.ts
@Component({
  selector: 'app-admin',
  template: `
    <div class="admin-container">
      <!-- Static Sidebar (Always visible) -->
      <nav class="sidebar">
        <a routerLink="users">Manage Users</a>
        <a routerLink="settings">Settings</a>
      </nav>

      <!-- Dynamic Content Area (Changes based on URL) -->
      <main class="content">
        <router-outlet></router-outlet> 
      </main>
    </div>
  `
})
export class AdminComponent {}
```

**Step 2: Routing Configuration**
Notice the `children` array. The parent path is `admin`, children are `users` and `settings`.

```typescript
// app.routes.ts
import { Routes } from '@angular/router';
import { AdminComponent } from './admin.component';
import { UserListComponent } from './user-list.component';
import { SettingsComponent } from './settings.component';

export const routes: Routes = [
  {
    path: 'admin',
    component: AdminComponent, // Loads the Shell
    children: [ // These load inside the Shell's router-outlet
      { path: 'users', component: UserListComponent },
      { path: 'settings', component: SettingsComponent },
      { path: '', redirectTo: 'users', pathMatch: 'prefix' } // Default child
    ]
  }
];
```

---

### **2. Template Syntax: `ng-container` vs `ng-template` vs `div`**
**Scenario:** You want to display a list or a loading spinner, but using `<div>` wrappers messes up your CSS Grid or Flexbox layout.

**Detailed Explanation:**
*   **`<div>`:** Renders a real DOM element. Can mess up CSS selectors (e.g., `:nth-child`).
*   **`ng-container`:** A "virtual" container. It groups elements but **does not render to the DOM**. Perfect for structural directives like `*ngIf` without adding extra HTML.
*   **`ng-template`:** Defines a template that is **not rendered immediately**. It only renders when explicitly called (e.g., by `*ngIf`'s `else` clause).

**Code Example:**
```html
<!-- SCENARIO 1: Using ng-container to avoid extra DOM nodes -->
<!-- Result in DOM: <p>Hello</p> (No wrapper div) -->
<ng-container *ngIf="isLoggedIn">
  <p>Welcome back!</p>
</ng-container>

<!-- SCENARIO 2: ng-template for "Else" logic -->
<div *ngIf="serverIsUp; else maintenanceMode">
  <p>Server is running fine.</p>
</div>

<!-- This block is invisible unless 'maintenanceMode' is true -->
<ng-template #maintenanceMode>
  <div class="error-banner">
    <h3>Under Maintenance</h3>
    <p>Please check back later.</p>
  </div>
</ng-template>
```

---

### **3. Singleton Services vs. Component-Level Services**
**Scenario:** You have a `ToastService` that shows notifications. You want one instance for the whole app. You also have a `FilterService` that holds filter state for a specific list component; if you have two lists on screen, they shouldn't share filters.

**Detailed Explanation:**
*   **Singleton (App Level):** Provided in `root`. One instance shared by the whole app. Used for global state, API calls, Auth.
*   **Component Level:** Provided in the component's `providers` array. A new instance is created every time that component is initialized. Destroyed when the component is destroyed.

**Code Example:**

**Case A: Global Singleton (Standard)**
```typescript
@Injectable({ providedIn: 'root' }) 
export class AuthService {
  // There is only ONE instance of this class in the browser.
}
```

**Case B: Component Scoped (Isolated State)**
```typescript
@Component({
  selector: 'app-product-list',
  template: `...`,
  providers: [FilterService] // NEW INSTANCE created for THIS component only
})
export class ProductListComponent {
  constructor(private filterService: FilterService) {}
  // If another instance of ProductListComponent exists elsewhere, 
  // it gets a DIFFERENT FilterService instance.
}
```

---

### **4. Custom Validators in Reactive Forms**
**Scenario:** You have a registration form. The standard "required" validation isn't enough. You need to ensure the "Age" field is between 18 and 65.

**Detailed Explanation:**
Validators are functions. They receive a `FormControl` and return `null` if valid, or an error object `{ key: value }` if invalid.

**Validator Function:**
```typescript
// age.validator.ts
import { AbstractControl, ValidationErrors } from '@angular/forms';

export function ageRangeValidator(control: AbstractControl): ValidationErrors | null {
  const age = control.value;
  
  if (age !== null && (isNaN(age) || age < 18 || age > 65)) {
    return { 'ageRange': true, 'requiredAge': '18-65' }; // Return error object
  }
  return null; // Valid
}
```

**Usage in Component:**
```typescript
import { Component } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ageRangeValidator } from './age.validator';

@Component({...})
export class RegisterComponent {
  registerForm = this.fb.group({
    name: ['', Validators.required],
    age: [null, [Validators.required, ageRangeValidator]] // Add custom validator here
  });

  constructor(private fb: FormBuilder) {}
  
  onSubmit() {
    if (this.registerForm.invalid) {
      console.log('Age must be between 18 and 65');
    }
  }
}
```

---

### **5. Getter Properties for Clean Templates**
**Scenario:** You need to access a specific form control in your HTML to check its validity (e.g., `form.get('email').invalid`). Writing this long path repeatedly in HTML is messy and error-prone.

**Detailed Explanation:**
Use a "Getter" in the component class. It acts like a shortcut.

**Component:**
```typescript
export class LoginComponent {
  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  // Create a getter
  get email() {
    return this.loginForm.get('email');
  }
  
  constructor(private fb: FormBuilder) {}
}
```

**Template (Before vs After):**
```html
<!-- MESSY -->
<small *ngIf="loginForm.get('email')?.invalid && loginForm.get('email')?.touched">
  Email is invalid
</small>

<!-- CLEAN (Using Getter) -->
<small *ngIf="email?.invalid && email?.touched">
  Email is invalid
</small>
```

---

### **6. Handling Assets & Environments**
**Scenario:** You have a logo image. It works in development, but when you build for production (`dist` folder), the image breaks because the path changes.

**Detailed Explanation:**
Assets (images, fonts) must be handled correctly.
1.  **Assets Folder:** Put images in `src/assets/`.
2.  **Angular.json:** Angular copies this folder to the build output automatically.
3.  **Pathing:** Always use relative paths from the root.

**Configuration (`angular.json`):**
Angular CLI sets this up by default, but verify it:
```json
"assets": [
  "src/favicon.ico",
  "src/assets"
]
```

**Correct Usage in HTML:**
```html
<!-- GOOD: Starts from assets folder -->
<img src="assets/images/logo.png" alt="Logo">

<!-- BAD: Absolute path dependent on OS/Server root -->
<img src="/src/assets/images/logo.png"> 
```

**Environment Variables:**
Use `environment.ts` files to switch API URLs automatically.

```typescript
// environment.ts (Development)
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000'
};

// environment.prod.ts (Production)
export const environment = {
  production: true,
  apiUrl: 'https://api.myapp.com'
};
```

**Using it in Service:**
```typescript
import { environment } from '../../environments/environment';

@Injectable()
export class ApiService {
  // Angular replaces this with the correct file automatically during build
  private API_URL = environment.apiUrl; 
}
```

---

### **7. HTTP Error Handling: User Friendly Messages**
**Scenario:** An API returns a `404` or `500` error. You want to show a specific message to the user, not just "Http failure response".

**Detailed Explanation:**
We intercept the error, parse the backend message, and return a user-friendly string.

**Service Method:**
```typescript
getUser(id: number): Observable<User> {
  return this.http.get<User>(`${this.apiUrl}/users/${id}`).pipe(
    catchError(this.handleError)
  );
}

private handleError(error: HttpErrorResponse) {
  let errorMessage = 'An unknown error occurred!';
  
  if (error.error instanceof ErrorEvent) {
    // Client-side or network error
    errorMessage = `Error: ${error.error.message}`;
  } else {
    // Backend error
    if (error.status === 404) {
      errorMessage = 'User not found. Please check the ID.';
    } else if (error.status === 403) {
      errorMessage = 'You do not have permission to view this user.';
    } else {
      errorMessage = `Server Error: ${error.message}`;
    }
  }
  
  // Return an observable with a user-facing error message
  return throwError(() => new Error(errorMessage));
}
```

<!-- examples:start -->
## More examples & practice

These examples extend the everyday topics of the note: lazy child routes with an active link and relative navigation, a reusable template with context, a service whose scope you can prove from the output, validators that take parameters or work across fields or call the server, and one interceptor that turns every HTTP error into a message.

### Example 1 — Nested routes: lazy children, active links and relative navigation
The note defines the shell and two children. A real admin area usually lazy loads its children, highlights the current link and navigates relative to the current route.
```ts
// app.routes.ts
export const routes: Routes = [
  {
    path: 'admin',
    component: AdminComponent,                       // the shell with the sidebar and <router-outlet />
    loadChildren: () => import('./admin/admin.routes').then(m => m.adminRoutes),
  },
];

// admin/admin.routes.ts
export const adminRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'users' },   // 'full' is right for the empty path
  { path: 'users', component: UserListComponent },
  { path: 'users/:id', component: UserDetailComponent },
  { path: 'settings', component: SettingsComponent },
];
```
```ts
@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <nav class="sidebar">
      <a routerLink="users" routerLinkActive="active">Manage users</a>
      <a routerLink="settings" routerLinkActive="active">Settings</a>
    </nav>
    <main><router-outlet /></main>
  `,
})
export class AdminComponent {}

// in UserListComponent: go to a child of the current route
private router = inject(Router);
private route = inject(ActivatedRoute);
open(id: number) {
  this.router.navigate([id], { relativeTo: this.route });   // /admin/users/7
}
```
```text
/admin           -> redirects to /admin/users, "Manage users" link has class "active"
click a row (7)  -> /admin/users/7 (the sidebar stays, "Manage users" is still active)
/admin/settings  -> "Settings" link is active
```
**Why it matters:** `loadChildren` keeps the admin code out of the main bundle, and relative links keep working if the parent path is renamed.

> [!TIP]
> `pathMatch: 'prefix'` on an empty path matches every URL under the parent, so use `'full'` for default redirects.

### Example 2 — A reusable template with context (`ng-template` + `ngTemplateOutlet`)
`ng-template` is useful when the same markup is needed in several places. The context passes a value into it.
```ts
@Component({
  selector: 'app-user-table',
  standalone: true,
  imports: [NgTemplateOutlet],
  template: `
    <ng-template #statusBadge let-status let-label="label">
      <span class="badge" [class.ok]="status === 'active'">{{ label }}: {{ status }}</span>
    </ng-template>

    @for (u of users; track u.id) {
      <div class="row">
        {{ u.name }}
        <ng-container
          [ngTemplateOutlet]="statusBadge"
          [ngTemplateOutletContext]="{ $implicit: u.status, label: 'Account' }" />
      </div>
    }

    <h4>Summary</h4>
    <ng-container
      [ngTemplateOutlet]="statusBadge"
      [ngTemplateOutletContext]="{ $implicit: users[0].status, label: 'First user' }" />
  `,
})
export class UserTableComponent {
  users = [
    { id: 1, name: 'Ada', status: 'active' },
    { id: 2, name: 'Linus', status: 'blocked' },
  ];
}
```
```text
Ada    Account: active
Linus  Account: blocked
Summary
First user: active
```
**Why it matters:** the DOM contains only the `div` and `span` elements. `ng-container` adds no wrapper that could break a grid or flex layout.

### Example 3 — Prove the service scope with an instance id
The note says a component-level provider creates one instance per component. A counter makes that visible.
```ts
@Injectable()
export class FilterService {
  private static counter = 0;
  readonly id = ++FilterService.counter;
  text = signal('');
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private static counter = 0;
  readonly id = ++ToastService.counter;
}

@Component({
  selector: 'app-product-list',
  standalone: true,
  providers: [FilterService],                // one FilterService per ProductListComponent
  template: `<input [value]="filter.text()" (input)="filter.text.set($any($event.target).value)" />`,
})
export class ProductListComponent {
  filter = inject(FilterService);
  toast = inject(ToastService);

  constructor() {
    console.log(`FilterService #${this.filter.id}, ToastService #${this.toast.id}`);
  }
}

// parent template
// <app-product-list />
// <app-product-list />
```
```text
FilterService #1, ToastService #1
FilterService #2, ToastService #1
```
**Why it matters:** typing in the first list does not change the second, because each has its own `FilterService`. The root `ToastService` is the same object in both.

### Example 4 — Validators with parameters, across fields, and against the server
The note has a fixed 18 to 65 validator. Here are the three kinds you meet next.
```ts
// 1. A validator factory: reusable with any range. It ignores empty values so `required` can report them.
export function ageBetween(min: number, max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const v = control.value;
    if (v === null || v === '') return null;
    const n = Number(v);
    return Number.isNaN(n) || n < min || n > max
      ? { ageRange: { min, max, actual: v } }
      : null;
  };
}

// 2. A cross-field validator on the group
export const passwordsMatch: ValidatorFn = (group: AbstractControl) => {
  const p = group.get('password')?.value;
  const c = group.get('confirm')?.value;
  return p === c ? null : { passwordsMismatch: true };
};

// 3. An async validator that asks the server (and waits until typing pauses)
export function usernameFree(api: UserApi): AsyncValidatorFn {
  return (control) =>
    timer(400).pipe(
      switchMap(() => api.exists(control.value)),
      map(taken => (taken ? { usernameTaken: true } : null))
    );
}
```
```ts
form = this.fb.group(
  {
    username: ['', { validators: [Validators.required], asyncValidators: [usernameFree(this.api)] }],
    age: [null as number | null, [Validators.required, ageBetween(18, 65)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirm: [''],
  },
  { validators: [passwordsMatch] }
);
```
```text
age = 12            -> age.errors = { ageRange: { min: 18, max: 65, actual: 12 } }
password != confirm -> form.errors = { passwordsMismatch: true }
username "ada" taken -> username.errors = { usernameTaken: true } (while checking, username.status = 'PENDING')
```
**Why it matters:** the `timer` inside the async validator is cancelled when the user types again, so the server gets one call per pause, not one per key.

### Example 5 — One interceptor for friendly HTTP errors
Putting `catchError` in every service method repeats the same mapping. One functional interceptor does it once. ASP.NET Core APIs commonly send a `ProblemDetails` JSON body, which it reads.
```json
{
  "type": "about:blank",
  "title": "Not Found",
  "status": 404,
  "detail": "User 42 was not found."
}
```
```ts
@Injectable({ providedIn: 'root' })
export class ToastService {
  message = signal<string | null>(null);
  error(text: string) { this.message.set(text); }
}

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      const text =
        err.status === 0   ? 'No connection. Check your network.' :
        err.status === 403 ? 'You do not have permission to do that.' :
        err.status === 404 ? (err.error?.detail ?? 'The item was not found.') :
        err.status >= 500  ? 'The server had a problem. Please try again later.' :
                             (err.error?.title ?? 'Something went wrong.');
      toast.error(text);
      return throwError(() => err);        // still let the caller handle it if it wants
    })
  );
};

// app.config.ts
provideHttpClient(withInterceptors([errorInterceptor]));
```
```text
GET /api/users/42 -> 404 ProblemDetails -> toast: "User 42 was not found."
GET /api/users    -> status 0           -> toast: "No connection. Check your network."
```
**Why it matters:** service methods stay one line, and the message wording lives in a single place.

### Practice
1. Replace the getter from the note with a typed shortcut inside the template, using `@let`.
   **Answer:**
   ```html
   @let email = loginForm.controls.email;
   @if (email.invalid && email.touched) { <small>Email is invalid</small> }
   ```
2. A child route `{ path: 'settings' }` is under `admin`. What is the full URL, and what happens if `AdminComponent` has no `<router-outlet />`?
   **Answer:** `/admin/settings`. The URL changes but the settings component has nowhere to render, so nothing shows.
3. Write `ageBetween(18, 65)` usage that also marks the control as invalid when empty.
   **Answer:** `[Validators.required, ageBetween(18, 65)]`. The custom validator returns `null` for empty values, and `required` reports them.
<!-- examples:end -->
