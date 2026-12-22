<!-- part: Real-Time Scenarios -->
# Route Guard Scenarios with Code — Unsaved Changes, Auth & Redirect After Login
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Route guards by purpose: CanDeactivate for unsaved changes, CanMatch/CanLoad to stop unauthorised lazy bundles from downloading, multiple guards in order, redirect-after-login and guards that never complete.

```mermaid
flowchart TD
    N["Navigation starts"] --> CM["canMatch: may route be used?"]
    CM --> CA["canActivate: auth and subscription"]
    CA --> L["Load component"]
    L --> CD["canDeactivate on leaving"]
    CA -->|"false or UrlTree"| X["Redirect to login"]
```

### Key points
- **CanDeactivate** asks to confirm leaving a dirty form.
- **CanMatch** (replaces CanLoad) blocks the lazy chunk download for unauthorised users.
- **Multiple guards** in `canActivate: [a, b]` all must pass, and run in order.
- **Return URL**: store the attempted URL, then navigate to it after login.
- **Never-completing Observable**: the navigation hangs, so use `take(1)` or `first()`.
- **UrlTree** return value redirects cleanly.

### Quick example
```typescript
export const unsavedGuard: CanDeactivateFn<{ form: FormGroup }> =
  c => !c.form.dirty || confirm('Discard changes?');
// { path: 'edit', component: Edit, canDeactivate: [unsavedGuard] }
// dirty form + Cancel -> navigation stays
```

> [!TIP]
> Always end guard Observables with `take(1)`; router guards need a value, and a long-lived stream stalls navigation.
<!-- visual:end -->

Here is a detailed explanation with real-time scenarios and code samples for these advanced Angular Routing Guard questions.

---

### 1. You have a form with 100 fields, and the user clicks the browser back button without saving. How would you prevent navigation using CanDeactivate?

**Explanation:**
The `CanDeactivate` guard is the perfect tool for this. It runs before a user leaves a route. You need to check the state of the form (e.g., `dirty` or `touched`) inside the component. If the form has unsaved changes, the guard should return `false` (canceling navigation) or prompt the user with a confirmation dialog.

**Real-Time Scenario:**
A user is filling out a complex "Tax Return" form. They accidentally click the browser's back button.
1.  The guard detects the form is `dirty`.
2.  A generic browser confirm dialog appears: "You have unsaved changes. If you leave, your data will be lost."
3.  If the user clicks "Cancel", they stay on the page. If "OK", they are allowed to leave.

**Implementation Steps:**
1.  Create a `CanDeactivate` interface for your component.
2.  Check `this.myForm.dirty` inside the guard logic.

**Sample Code:**
```typescript
// unsaved-changes.guard.ts
export interface CanComponentDeactivate {
  canDeactivate: () => Observable<boolean> | Promise<boolean> | boolean;
}

@Injectable({ providedIn: 'root' })
export class UnsavedChangesGuard implements CanDeactivate<CanComponentDeactivate> {
  canDeactivate(component: CanComponentDeactivate) {
    // If component has the method, call it
    return component.canDeactivate ? component.canDeactivate() : true;
  }
}

// tax-form.component.ts
canDeactivate(): boolean {
  if (this.taxForm.dirty) {
    return confirm('You have unsaved changes. Discard them?');
  }
  return true;
}
```

---

### 2. You need to restrict lazy-loaded modules from being downloaded unless the user is authorized. Which guard would you use and why?

**Explanation:**
You must use the **`CanLoad`** guard.

**Why not `CanActivate`?**
*   `CanActivate` runs *after* Angular has fetched the lazy-loaded module bundle (the JavaScript code). Even if the guard blocks the user from seeing the page, the code has already been downloaded to their browser.
*   `CanLoad` runs *before* the module bundle is fetched.

**Real-Time Scenario:**
An "Admin Dashboard" module is large (2MB).
*   **Using `CanActivate`:** A regular user tries to access `/admin`. The `CanActivate` guard blocks them, but their browser still downloads the 2MB of admin code. This is a waste of bandwidth and a minor security risk (exposing admin UI structure).
*   **Using `CanLoad`:** The guard checks permissions first. Since the user isn't an admin, the 2MB bundle is **never downloaded**. This saves bandwidth and protects proprietary code.

---

### 3. A route requires both authentication and subscription validation. How would you implement multiple guards?

**Explanation:**
Angular allows you to assign an array of guards to a route. They execute **sequentially** (in the order defined). If the first guard returns `false`, the second one never runs.

**Real-Time Scenario:**
A "Premium Movies" page.
1.  **Guard 1 (Auth):** Is the user logged in? (No -> Redirect to Login. Stop execution).
2.  **Guard 2 (Subscription):** Does the user have an active "Gold Plan"? (No -> Redirect to Pricing Page).

**Implementation:**
```typescript
const routes: Routes = [
  {
    path: 'premium-content',
    component: PremiumComponent,
    // Runs AuthGuard first, then SubscriptionGuard
    canActivate: [AuthGuard, SubscriptionGuard] 
  }
];
```

**Why order matters:** You don't want to check a user's subscription (which might involve an API call to a billing service) if they aren't even logged in yet. `AuthGuard` acts as the first filter.

---

### 4. You want to redirect users to the last attempted URL after login. How would you achieve this?

**Explanation:**
You need to capture the URL the user tried to access *before* they were redirected to the login page, store it temporarily, and navigate to it after a successful login.

**Implementation Steps:**
1.  **In the Guard:** When `AuthGuard` fails, grab the `state: RouterStateSnapshot` url and store it in a Service (or `sessionStorage`).
2.  **In the Login Component:** After successful login, check if a redirect URL exists. If yes, navigate there; otherwise, go to the default home.

**Sample Code:**

**AuthGuard:**
```typescript
canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean {
  if (this.authService.isLoggedIn()) {
    return true;
  } else {
    // 1. Store the attempted URL
    this.authService.setRedirectUrl(state.url);
    // 2. Redirect to Login
    this.router.navigate(['/login']);
    return false;
  }
}
```

**LoginComponent:**
```typescript
onLoginSuccess() {
  // 3. Retrieve and navigate
  const redirectUrl = this.authService.getRedirectUrl() || '/home';
  this.router.navigate([redirectUrl]);
}
```

---

### 5. What happens if a guard returns an Observable that never completes?

**Explanation:**
The Angular Router waits for the Observable to emit a value (`true`, `false`, or `UrlTree`).
*   **If the Observable never emits:** The router will hang indefinitely. The route navigation will be stuck in a "pending" state.
*   **The UI Effect:** The user clicks a link, and nothing happens. The page doesn't change, no error is thrown, and the spinner (if any) spins forever.

**Real-Time Scenario (The Common Mistake):**
A developer returns an HTTP call (like checking session validity) in a guard but forgets that HTTP calls return Observables that complete. However, if they use a `Subject` manually and forget to call `.next()` and `.complete()`.

**Example of a Stuck Guard:**
```typescript
canActivate(): Observable<boolean> {
  const subject = new Subject<boolean>();
  // Logic error: Forgot to call subject.next(true);
  return subject.asObservable(); 
}
// Result: Navigation freezes completely.
```

**How to fix:** Always ensure your Observable emits a value. If using APIs, use `map` to transform the response into a boolean.

<!-- examples:start -->
## More examples & practice

The note uses class-based guards and `canActivate: [AuthGuard]`. These examples show the modern functional style (Angular 15+) and cover the gaps: login with a return URL, `canMatch` for lazy routes, a careful look at guard order, and a complete unsaved-changes guard.

### Example 1 — Auth guard with a safe return URL
The user opens `/orders/42` while logged out. The guard sends them to login and remembers the URL in a query parameter, so no shared service is needed.
```ts
// auth.guard.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.isLoggedIn()
    ? true
    : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

// login.component.ts (after a successful login)
onLoginSuccess() {
  const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');

  // Accept only local paths: "/orders/42" yes, "//evil.com" or "https://evil.com" no
  const safe = returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//')
    ? returnUrl
    : '/home';

  this.router.navigateByUrl(safe);
}
```
```text
Logged out, open /orders/42  ->  /login?returnUrl=%2Forders%2F42
Log in                        ->  /orders/42
```
**Why it matters:** Returning a `UrlTree` replaces the old pattern of calling `router.navigate()` and then returning `false`. The router cancels the current navigation and starts the redirect in one step. The `startsWith` checks stop an attacker from crafting a login link that redirects to another site.

### Example 2 — `canMatch` keeps the admin bundle away from normal users
`canActivate` runs after the lazy chunk is downloaded. `canMatch` runs while the router is still choosing a route, so a non-admin never requests the admin code. It also lets two routes share one path.
```ts
// app.routes.ts
import { CanMatchFn, Routes } from '@angular/router';
import { inject } from '@angular/core';

export const adminOnly: CanMatchFn = () => inject(AuthService).roles().includes('Admin');

export const routes: Routes = [
  {
    path: 'admin',
    canMatch: [adminOnly],
    loadChildren: () => import('./admin/admin.routes').then(m => m.ADMIN_ROUTES),   // 2 MB chunk
  },
  {
    // Same path: used when the route above does not match
    path: 'admin',
    loadComponent: () => import('./errors/not-authorized.component').then(m => m.NotAuthorizedComponent),
  },
  { path: '**', loadComponent: () => import('./errors/not-found.component').then(m => m.NotFoundComponent) },
];
```
```text
Network tab for a normal user opening /admin:
  main.js                 (already loaded)
  not-authorized chunk    (small)
  admin chunk             <- never requested
```
> [!TIP]
> `CanLoad` is deprecated. Use `canMatch`, which covers lazy loading and also works for non-lazy routes.

### Example 3 — Guards in one array are not a sequence; use parent and child routes
The note says guards in `[AuthGuard, SubscriptionGuard]` run in order and the second never runs if the first fails. In current Angular versions, guards in the same array are started together, and the router then uses the first result (in array order) that is not `true`. That matters if the second guard calls a billing API, because the call can still happen for a logged-out user. To guarantee order, put the cheap check on a parent route. A parent's guards finish before its child's guards start.
```ts
// subscription.guard.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of, take } from 'rxjs';

export const subscriptionGuard = (plan: string): CanActivateFn => () => {
  const router = inject(Router);
  const pricing = router.createUrlTree(['/pricing']);

  return inject(BillingService).hasPlan(plan).pipe(
    take(1),                                  // a guard needs ONE value
    map(ok => ok || pricing),                 // true, or redirect
    catchError(() => of(pricing))             // billing service down: send to pricing
  );
};

// app.routes.ts
export const routes: Routes = [
  {
    path: 'premium',
    canActivate: [authGuard],                 // runs first and finishes first
    children: [
      {
        path: 'movies',
        component: PremiumMoviesComponent,
        canActivate: [subscriptionGuard('gold')],   // only starts if authGuard passed
      },
    ],
  },
];
```
```text
Logged out, open /premium/movies   -> authGuard returns /login URL, billing API is never called
Logged in, no Gold plan            -> authGuard passes, subscriptionGuard redirects to /pricing
Logged in with Gold plan           -> PremiumMoviesComponent renders
```
**Why it matters:** The same idea fixes slow guards: put cheap, local checks (is there a token?) on the parent and expensive ones (HTTP calls) on the child.

### Example 4 — A complete unsaved-changes guard, including closing the tab
`CanDeactivate` covers in-app navigation and the browser back button. It does not fire when the user closes the tab or reloads, so add a `beforeunload` listener as well.
```ts
// unsaved-changes.guard.ts
import { inject, Injectable } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { Observable, of } from 'rxjs';

export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  ask(message: string): Observable<boolean> {
    return of(window.confirm(message));       // swap for a dialog component later
  }
}

export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = component =>
  component.hasUnsavedChanges()
    ? inject(ConfirmService).ask('You have unsaved changes. Discard them?')
    : true;

// tax-form.component.ts
@Component({ /* ... */ })
export class TaxFormComponent implements HasUnsavedChanges {
  readonly form = inject(NonNullableFormBuilder).group({ income: [0], deductions: [0] });

  hasUnsavedChanges() { return this.form.dirty; }

  @HostListener('window:beforeunload', ['$event'])
  warnOnClose(event: BeforeUnloadEvent) {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();                 // the browser shows its own generic prompt
    }
  }

  save() {
    // ... call the API, then:
    this.form.markAsPristine();
  }
}

// app.routes.ts
{ path: 'tax-return', component: TaxFormComponent, canDeactivate: [unsavedChangesGuard] }
```
```text
Edit a field, click Back   -> "You have unsaved changes..." -> Cancel -> stays on /tax-return
Edit a field, press Save   -> form is pristine -> Back leaves without a prompt
Edit a field, close tab    -> browser's own "Leave site?" prompt (from beforeunload)
```
**Why it matters:** One generic guard works for every form page, because the component only has to implement `hasUnsavedChanges()`.

### Practice
1. A guard returns an observable built from a `BehaviorSubject` that keeps emitting. Which operator makes sure the guard gives exactly one value?
   **Answer:** `take(1)` (or `first()`), as in `subscriptionGuard` above.
2. Write a `CanMatchFn` that matches a route only when `localStorage` contains the key `beta`.
   **Answer:**
   ```ts
   export const betaOnly: CanMatchFn = () => localStorage.getItem('beta') !== null;
   ```
3. How do you redirect to `/login` from a functional guard without calling `router.navigate`?
   **Answer:** Return a `UrlTree`: `return inject(Router).createUrlTree(['/login']);`
<!-- examples:end -->
