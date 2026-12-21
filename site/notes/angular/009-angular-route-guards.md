<!-- part: Routing, Guards & Lazy Loading -->
# Angular Route Guards — CanActivate, CanDeactivate, CanLoad & Resolve
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Route guards decide whether navigation may proceed. They return `true`, `false` or a `UrlTree` redirect (also as Promise or Observable).

```mermaid
flowchart TD
    A["Navigation requested"] --> B["canMatch"]
    B --> C["canActivate"]
    C --> D["resolve"]
    D --> E["Component renders"]
    C -->|"false"| F["Blocked"]
    C -->|"UrlTree"| G["Redirect to /login"]
    E --> H["canDeactivate on leave"]
```

### Key points
- **CanActivate**: controls entering a route (for example an auth check).
- **CanDeactivate**: controls leaving (for example unsaved changes warning).
- **canMatch / CanLoad**: stops a lazy route from even downloading its code.
- **Resolve**: fetches data before the route activates.
- **Multiple guards**: run in order and all must pass.
- **Return types**: boolean, UrlTree, Promise or Observable of those.
- **Route data**: pass roles or config via `data` and read it from the route snapshot.
- **Functional guards**: the modern style, using `inject()` instead of classes.

### Quick example
```typescript
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isLoggedIn() ? true : router.createUrlTree(['/login']);
};
// { path: 'admin', component: AdminComponent, canActivate: [authGuard] }
```

> [!TIP]
> Guards only protect the UI; always enforce authorization again on the server API.
<!-- visual:end -->

Here is a detailed explanation and real-time scenario examples for the **10 questions regarding Angular Route Guards** shown in your image.

---

### 1. What are route guards in Angular?

**Explanation:**
Route Guards are interfaces provided by Angular's Router module that allow you to control navigation. They act as security checkpoints or logic gates that determine if a user can activate a specific route (navigate to it) or deactivate it (leave it). They return `true` to allow navigation or `false`/`UrlTree` to block/redirect it.

**Real-Time Scenario:**
Think of a **VIP Lounge** at an airport.
*   The "Route" is the VIP Lounge.
*   The "Route Guard" is the security personnel at the door.
*   When a passenger (User) tries to enter, the guard checks their boarding pass (Authentication State). If they have access, the guard returns `true` and lets them in. If not, they are blocked or redirected to the main terminal.

---

### 2. What is the difference between CanActivate and CanDeactivate?

**Explanation:**
*   **CanActivate:** Controls navigation **entering** a route. It decides if a user can visit a page.
*   **CanDeactivate:** Controls navigation **leaving** a route. It decides if a user is allowed to exit a page.

**Real-Time Scenario:**
*   **CanActivate:** A user tries to visit the "Admin Dashboard". The guard checks if the user is an Admin.
*   **CanDeactivate:** A user is filling out a long "Job Application" form. They accidentally click the "Back" button. The guard pops up a dialog: "You have unsaved changes. Are you sure you want to leave?" If the user clicks "No", navigation is cancelled.

---

### 3. How does CanActivate guard work?

**Explanation:**
It is a class implementing the `CanActivate` interface. The router calls the `canActivate()` method before navigating. It receives `ActivatedRouteSnapshot` and `RouterStateSnapshot` as arguments.

**Sample Code:**
```typescript
@Injectable({ providedIn: 'root' })
export class AuthGuard implements CanActivate {
  constructor(private authService: AuthService, private router: Router) {}

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): boolean | UrlTree {
    if (this.authService.isLoggedIn()) {
      return true; // Allow entry
    } else {
      return this.router.createUrlTree(['/login']); // Redirect to Login
    }
  }
}
```

---

### 4. What is the purpose of CanLoad guard?

**Explanation:**
`CanLoad` is used specifically for **lazy-loaded modules**. It prevents the application from downloading the code bundle (the JavaScript file) for a module if the guard returns false.
*   *Difference from CanActivate:* `CanActivate` loads the module first, then checks if you can see it. `CanLoad` checks *before* downloading the code.

**Real-Time Scenario:**
You have a massive "Admin Module" (containing 50 components) that is lazy-loaded.
*   If a regular user (without admin rights) tries to navigate there, `CanLoad` stops the download of the Admin Module bundle entirely. This saves bandwidth and improves security by not exposing admin-specific code to regular users.

---

### 5. How can you pass data to a guard?

**Explanation:**
You can pass data to a guard via the Route's `data` property in the routing configuration. The guard can then read this data using `route.data`.

**Real-Time Scenario:**
You have a generic `RoleGuard`. You don't want to write a different guard for "Admin", "Manager", and "Editor". Instead, you pass the required role name in the route config.

**Sample Code:**
*   **Route Config:**
    ```typescript
    {
      path: 'manager',
      component: ManagerComponent,
      canActivate: [RoleGuard],
      data: { expectedRole: 'manager' } // Passing data here
    }
    ```
*   **Guard Logic:**
    ```typescript
    canActivate(route: ActivatedRouteSnapshot): boolean {
      const expectedRole = route.data['expectedRole']; // Reading data
      return this.authService.hasRole(expectedRole);
    }
    ```

---

### 6. How do guards interact with lazy-loaded modules?

**Explanation:**
Guards play a crucial role in lazy loading performance and security.
*   **CanLoad:** Runs *before* the module bundle is fetched.
*   **CanActivate:** Runs *after* the module is loaded but *before* the component is instantiated.

**Real-Time Scenario:**
If you have a "Premium Videos" module:
1.  **CanLoad Guard:** Checks if the user has a premium subscription. If not, the video player module code is never even downloaded to the user's browser.
2.  **CanActivate Guard:** Once the module loads, it checks specific permissions for the video (e.g., "Is this video age-restricted?").

---

### 7. Can you have multiple guards on a single route? How are they executed?

**Explanation:**
Yes, you can assign an array of guards to a single route.
*   **Execution Order:** They run **sequentially** (one after another), not in parallel.
*   **Short-circuiting:** If the first guard returns `false`, the router stops and does not execute the remaining guards.

**Real-Time Scenario:**
Accessing a "Financial Report" page.
1.  **Guard 1 (Auth):** Is the user logged in? (No -> Stop).
2.  **Guard 2 (Role):** Is the user an 'Accountant'? (No -> Stop).
3.  **Guard 3 (Permission):** Does the user have 'Read' access for Q4 Reports? (Yes -> Allow).

**Code:**
```typescript
{
  path: 'report',
  component: ReportComponent,
  canActivate: [AuthGuard, RoleGuard, PermissionGuard] // Runs left to right
}
```

---

### 8. What is the role of Resolve guard?

**Explanation:**
The `Resolve` guard (Resolve interface) is used to **pre-fetch data** before the route is activated. It ensures that necessary data is available before the component loads, preventing the need for loading spinners inside the component.

**Real-Time Scenario:**
A "User Profile" page. Without Resolve, the component loads, shows a spinner, and *then* calls the API. With Resolve, the router waits for the user details to be fetched from the backend, and only then renders the Profile Component with the data ready.

**Code:**
```typescript
resolve(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): Observable<User> {
  return this.userService.getUser(route.paramMap.get('id'));
}
```

---

### 9. How do you handle asynchronous validation in a guard?

**Explanation:**
Guards inherently support asynchronicity. You can return an `Observable<boolean>` or a `Promise<boolean>`. The Angular Router will subscribe to the observable and wait for it to emit a value before proceeding.

**Real-Time Scenario:**
You need to validate a session token with the backend before letting a user enter a secure page. This involves an HTTP call (asynchronous).

**Sample Code:**
```typescript
canActivate(): Observable<boolean> {
  return this.authService.checkTokenValidity().pipe(
    map(isValid => {
      if (isValid) return true;
      else {
        this.router.navigate(['/login']);
        return false;
      }
    })
  );
}
```

---

### 10. How do guards return boolean, UrlTree, Promise, or Observable?

**Explanation:**
The return type of a guard is flexible to handle different scenarios:
1.  **`boolean`:** Immediate decision (Synchronous). `true` allows navigation, `false` blocks it.
2.  **`UrlTree`:** Used for redirection. Instead of just `false`, returning a `UrlTree` (e.g., `/login`) cancels current navigation and redirects the user to that specific URL. This is the modern best practice.
3.  **`Observable` / `Promise`:** Used when the decision requires time (API calls, checking database).

**Real-Time Scenario:**
*   **Boolean:** Checking if a local variable is set.
*   **UrlTree:** User is not logged in -> Return `router.createUrlTree(['/login'])`. This automatically redirects them.
*   **Observable:** Checking a backend API to see if a shop is open. The router waits for the API response.

<!-- examples:start -->
## More examples & practice

The note explains the guard types mostly in words and class-based code. These examples show the modern functional style for unsaved-changes warnings, role checks with route data, lazy-route protection, resolvers and async checks.

### Example 1 — CanDeactivate: warn about unsaved changes
A job application form should ask for confirmation before the user leaves with unsaved edits. The guard asks the component itself, through a small interface.
```ts
// can-leave.guard.ts
import { CanDeactivateFn } from '@angular/router';

export interface CanLeave {
  canLeave(): boolean;
}

export const unsavedChangesGuard: CanDeactivateFn<CanLeave> = (component) =>
  component.canLeave() ||
  confirm('You have unsaved changes. Leave this page anyway?');

// job-application.component.ts
@Component({
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `<form [formGroup]="form"> ... </form>`
})
export class JobApplicationComponent implements CanLeave {
  form = inject(FormBuilder).nonNullable.group({ name: [''], resume: [''] });

  canLeave(): boolean {
    return !this.form.dirty;   // safe to leave when nothing was edited
  }
}

// app.routes.ts
{ path: 'apply', component: JobApplicationComponent, canDeactivate: [unsavedChangesGuard] }
```
```text
Edit a field -> click Back -> browser dialog: "You have unsaved changes..."
Cancel  -> navigation is cancelled, user stays on /apply
OK      -> navigation continues
```
**Why it matters:** the guard stays generic. Any component that implements `CanLeave` can reuse it.

### Example 2 — One reusable role guard using route data
Instead of writing an Admin guard, a Manager guard and an Editor guard, one guard factory reads the allowed roles from `data`.
```ts
// role.guard.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const allowed = route.data['roles'] as string[];   // read from route config

  if (!auth.isLoggedIn()) {
    return router.createUrlTree(['/login']);
  }
  return allowed.some(r => auth.hasRole(r))
    ? true
    : router.createUrlTree(['/forbidden']);
};

// app.routes.ts
export const routes: Routes = [
  {
    path: 'reports',
    component: ReportsComponent,
    canActivate: [roleGuard],
    data: { roles: ['accountant', 'manager'] }
  },
  {
    path: 'settings',
    component: SettingsComponent,
    canActivate: [roleGuard],
    data: { roles: ['admin'] }
  },
  { path: 'login', component: LoginComponent },
  { path: 'forbidden', component: ForbiddenComponent }
];
```
```text
Not logged in, visits /reports   -> redirected to /login
Logged in as editor, /settings   -> redirected to /forbidden
Logged in as manager, /reports   -> allowed
```
**Why it matters:** returning a `UrlTree` replaces the current navigation cleanly, which is better than calling `router.navigate()` and then returning `false`.

### Example 3 — canMatch: do not even download the admin code
The admin area is a big lazy-loaded route. Regular users should never download its bundle. `canMatch` runs before the lazy code is fetched, and it can let the router try the next route with the same path.
```ts
// admin-match.guard.ts
import { inject } from '@angular/core';
import { CanMatchFn } from '@angular/router';

export const adminMatchGuard: CanMatchFn = () => inject(AuthService).hasRole('admin');

// app.routes.ts
export const routes: Routes = [
  {
    path: 'dashboard',
    canMatch: [adminMatchGuard],
    loadComponent: () =>
      import('./admin/admin-dashboard.component').then(m => m.AdminDashboardComponent)
  },
  {
    path: 'dashboard',                       // same path, tried when the guard returns false
    loadComponent: () =>
      import('./user/user-dashboard.component').then(m => m.UserDashboardComponent)
  }
];
```
```text
Admin visits /dashboard -> admin-dashboard chunk is downloaded
User visits /dashboard  -> only user-dashboard chunk is downloaded
```
**Why it matters:** `canMatch` replaces the older `CanLoad` and also allows different components for the same URL by role.

> [!WARNING]
> The browser still receives whatever you ship in other bundles. A guard hides UI, it does not secure data. The API must check the role too.

### Example 4 — Resolve: have the data ready before the component renders
The user profile page should not show an empty shell and a spinner. A resolver fetches the user first. If the user does not exist, the resolver redirects.
```ts
// user.resolver.ts
import { inject } from '@angular/core';
import { ResolveFn, Router } from '@angular/router';
import { catchError, EMPTY } from 'rxjs';

export const userResolver: ResolveFn<User> = (route) => {
  const router = inject(Router);
  const id = route.paramMap.get('id')!;

  return inject(UserService).getUser(id).pipe(
    catchError(() => {
      router.navigate(['/not-found']);
      return EMPTY;                       // cancels the current navigation
    })
  );
};

// app.routes.ts
{ path: 'users/:id', component: ProfileComponent, resolve: { user: userResolver } }

// app.config.ts  (lets resolved data arrive as component inputs)
provideRouter(routes, withComponentInputBinding())

// profile.component.ts
export class ProfileComponent {
  @Input() user!: User;       // filled from the resolver result named "user"
}
```
```text
/users/7   -> router waits for GET /api/users/7, then renders ProfileComponent with user set
/users/999 -> API returns 404, navigation is cancelled and the app goes to /not-found
```
**Why it matters:** the component can assume the data exists, so it needs no loading or null checks.

### Example 5 — Async guard that validates a session and falls back safely
The guard must call the API to confirm the session. If the API is down, the guard must not hang or throw an unhandled error.
```ts
// session.guard.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';

export const sessionGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);

  return inject(AuthService).checkTokenValidity().pipe(
    map(isValid =>
      isValid
        ? true
        : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } })
    ),
    catchError(() => of(router.createUrlTree(['/login'])))   // API error -> treat as logged out
  );
};

// Several guards run in order, and the first failure stops the rest
{
  path: 'report',
  component: ReportComponent,
  canActivate: [sessionGuard, roleGuard],
  data: { roles: ['accountant'] }
}
```
```text
Token expired, visits /report -> /login?returnUrl=%2Freport
API returns 500               -> /login
Valid token + accountant role -> /report opens
```
**Why it matters:** the `returnUrl` lets the login page send the user back to where they wanted to go.

### Practice
1. Write a functional `CanActivateFn` called `premiumGuard` that allows navigation only when `inject(SubscriptionService).isPremium()` is true, otherwise redirects to `/upgrade`.
   **Answer:**
   ```ts
   export const premiumGuard: CanActivateFn = () =>
     inject(SubscriptionService).isPremium()
       ? true
       : inject(Router).createUrlTree(['/upgrade']);
   ```
2. A route has `canActivate: [authGuard, roleGuard]`. The user is not logged in and `authGuard` returns a `UrlTree` to `/login`. Does `roleGuard` run?
   **Answer:** No. Guards run in order, and a non-true result (false or a UrlTree) stops the check and cancels or redirects the navigation.
3. Which guard would you use so that a lazy route's JavaScript is never downloaded for a user without access?
   **Answer:** `canMatch` (the modern replacement for `CanLoad`). `canActivate` runs only after the route has matched and the code has loaded.
<!-- examples:end -->
