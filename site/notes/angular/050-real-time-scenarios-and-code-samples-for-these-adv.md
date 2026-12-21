<!-- part: Real-Time Scenarios -->
# Routing Scenarios with Code — Breadcrumbs, Child Routes & Route Reuse
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Routing scenarios: breadcrumbs from route data, protecting child routes with one parent guard, route reuse strategy, why a component does not reload when only a parameter changes, and a wildcard 404 page.

```mermaid
flowchart TD
    R["Router config"] --> P["Parent route with canActivateChild"]
    P --> C1["Child: list"]
    P --> C2["Child: detail/:id"]
    R --> W["Wildcard route ** to NotFound"]
```

### Key points
- **Breadcrumbs** read `data: { breadcrumb }` from the route tree on `NavigationEnd`.
- **canActivateChild** or `canActivate` on a parent protects all children.
- **RouteReuseStrategy** decides whether to keep a component alive between navigations.
- **Same-component navigation** (`/user/1` to `/user/2`) reuses the instance, so `ngOnInit` does not run again.
- **Fix**: subscribe to `paramMap` or use `withComponentInputBinding` input.
- **404**: put `{ path: '**', component: NotFound }` last.

### Quick example
```typescript
export class UserDetail {
  private route = inject(ActivatedRoute);
  user$ = this.route.paramMap.pipe(
    map(p => p.get('id')!),
    switchMap(id => this.api.getUser(id))
  );
}
// /user/1 -> /user/2 : user$ emits again, no reload needed
```

> [!TIP]
> Route order matters: the `**` wildcard must be the last entry or it hides routes defined after it.
<!-- visual:end -->

Here is a detailed explanation with real-time scenarios and code samples for these advanced **Angular Routing** questions.

---

### 1. How would you implement dynamic breadcrumbs based on routes?

**Explanation:**
Breadcrumbs usually reflect the navigation path. You can build them dynamically by analyzing the `ActivatedRoute` snapshot tree or the `Router` configuration. The cleanest approach is to define a `breadcrumb` label in the route `data` property and build a service that listens to navigation events.

**Real-Time Scenario:**
An E-commerce app.
*   URL: `/electronics/laptops/macbook-pro`
*   Breadcrumbs: `Home > Electronics > Laptops > MacBook Pro`

**Implementation:**
1.  **Route Config:** Add `data` to your routes.
    ```typescript
    const routes: Routes = [
      { path: '', data: { breadcrumb: 'Home' }, component: HomeComponent },
      {
        path: 'electronics',
        data: { breadcrumb: 'Electronics' },
        children: [
          {
            path: 'laptops',
            data: { breadcrumb: 'Laptops' },
            children: [
              { path: ':id', component: ProductDetailComponent } // Dynamic breadcrumb handled in component
            ]
          }
        ]
      }
    ];
    ```
2.  **Service/Component Logic:** Listen to `NavigationEnd` and walk the route tree to build the list.

**Sample Code (Component Logic):**
```typescript
ngOnInit() {
  this.router.events.pipe(
    filter(event => event instanceof NavigationEnd)
  ).subscribe(() => {
    this.breadcrumbs = this.buildBreadcrumbs(this.activatedRoute.root);
  });
}

buildBreadcrumbs(route: ActivatedRoute, url: string = '', breadcrumbs: Breadcrumb[] = []): Breadcrumb[] {
  const label = route.routeConfig?.data?.['breadcrumb'];
  const path = route.routeConfig?.path;

  // If label exists, add it to the list
  if (label) {
    breadcrumbs.push({ label, url: `${url}/${path}` });
  }

  // Recursively check children
  if (route.firstChild) {
    return this.buildBreadcrumbs(route.firstChild, url, breadcrumbs);
  }

  return breadcrumbs;
}
```

---

### 2. You need to protect child routes under a parent route. How would you configure it?

**Explanation:**
Instead of adding `canActivate` guards to every single child route, you can use the **`canActivateChild`** guard on the parent route. This guard runs before any of the child routes are activated.

**Real-Time Scenario:**
A "Settings" area with multiple sub-pages: "Profile Settings", "Account Settings", and "Privacy". All require the user to be logged in.

**Configuration:**
```typescript
const routes: Routes = [
  {
    path: 'settings',
    component: SettingsLayoutComponent,
    canActivateChild: [AuthGuard], // This applies to all children below
    children: [
      { path: 'profile', component: ProfileComponent },
      { path: 'account', component: AccountComponent },
      { path: 'privacy', component: PrivacyComponent }
    ]
  }
];
```

**Why use it?**
It prevents code duplication and ensures that no sub-route can be accessed accidentally without the parent check.

---

### 3. How would you handle route reuse strategy?

**Explanation:**
By default, Angular destroys a component when you navigate away from it and recreates it when you navigate back. A custom `RouteReuseStrategy` allows you to store the component's state in memory and reattach it later, preventing the need to re-fetch data or lose scroll position.

**Real-Time Scenario:**
A User List page with complex filters and pagination.
1.  User sets filter to "Active Users" and scrolls to page 5.
2.  User clicks a specific user to view details.
3.  User clicks "Back".
4.  **Default Behavior:** The list reloads, resets to page 1, and filters are lost.
5.  **With Reuse Strategy:** The list is detached from DOM (hidden) and reattached exactly as it was (Page 5, "Active Users") without API calls.

**Implementation:**
Implement the abstract class `BaseRouteReuseStrategy`. The key methods are:
*   `shouldDetach`: Should we save this route?
*   `store`: Save the component instance.
*   `shouldAttach`: Should we restore a saved route?
*   `retrieve`: Restore the saved component.

---

### 4. A route parameter changes but the component does not reload. Why?

**Explanation:**
This is a performance optimization feature of Angular. If you navigate from `/product/1` to `/product/2`, Angular realizes both routes use the **same component** (`ProductDetailComponent`). Instead of destroying and recreating the component (which is expensive), Angular **reuses** the component instance and simply updates the route parameters.

**The Problem:**
If you fetch data in `ngOnInit`, it won't run again because the component wasn't recreated.

**Solution:**
You must subscribe to `ActivatedRoute.params` or `paramMap`. The observable updates whenever the parameter changes.

**Sample Code:**
```typescript
// BAD: Only works on first load
ngOnInit() {
  const id = this.route.snapshot.paramMap.get('id'); // Static snapshot
  this.loadProduct(id);
}

// GOOD: Reacts to parameter changes
ngOnInit() {
  this.route.paramMap.subscribe(params => {
    const id = params.get('id'); // Dynamic update
    this.loadProduct(id);
  });
}
```

---

### 5. How would you implement a 404 page for invalid routes?

**Explanation:**
To catch all unmatched routes, you use a **Wildcard Route** defined with two asterisks `**`. This route must be the **last** entry in your `Routes` array.

**Real-Time Scenario:**
A user types `myapp.com/dasboard` (misspelled "dashboard") or tries to access a deleted resource.

**Implementation:**
1.  Create a `PageNotFoundComponent` with a friendly message ("Page does not exist") and a link to Home.
2.  Configure the router.

**Code:**
```typescript
const routes: Routes = [
  { path: 'home', component: HomeComponent },
  { path: 'products', component: ProductsComponent },
  // Wildcard route - catches everything else
  { path: '**', component: PageNotFoundComponent }
];
```

**Important Note:**
Order matters. The router matches routes top-to-bottom. If `path: '**'` were first, it would match *every* URL, and no other route would ever be reached.

<!-- examples:start -->
## More examples & practice

The note explains breadcrumbs, child guards, route reuse and parameter changes mostly in words. These examples give complete working code for each: a breadcrumb service with dynamic labels, route parameters as signal inputs, a per-child permission guard, and a full custom `RouteReuseStrategy`.

### Example 1 — A breadcrumb service with a dynamic label for `:id`
The note leaves the last crumb ("MacBook Pro") to the component. A function in the route `data` can build the label from the route parameters. The service reads `routeConfig.data`, not `route.data`, because a child under a component-less parent would inherit the parent's label and show it twice.
```ts
// breadcrumb.service.ts
import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

export interface Crumb { label: string; url: string }

@Injectable({ providedIn: 'root' })
export class BreadcrumbService {
  private readonly router = inject(Router);

  readonly crumbs = toSignal(
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd),
      startWith(null),                                         // build once on creation
      map(() => this.build(this.router.routerState.snapshot.root))
    ),
    { initialValue: [] as Crumb[] }
  );

  private build(route: ActivatedRouteSnapshot, url = '', crumbs: Crumb[] = []): Crumb[] {
    const segment = route.url.map(s => s.path).join('/');
    const next = segment ? `${url}/${segment}` : url;

    const raw = route.routeConfig?.data?.['breadcrumb'];
    const label = typeof raw === 'function' ? raw(route) : raw;   // static text or a function
    if (label) crumbs.push({ label, url: next || '/' });

    return route.firstChild ? this.build(route.firstChild, next, crumbs) : crumbs;
  }
}

// app.routes.ts
export const routes: Routes = [
  {
    path: 'electronics',
    data: { breadcrumb: 'Electronics' },
    children: [
      {
        path: 'laptops',
        data: { breadcrumb: 'Laptops' },
        children: [
          {
            path: ':slug',
            component: ProductDetailComponent,
            data: { breadcrumb: (r: ActivatedRouteSnapshot) => r.paramMap.get('slug') },
          },
        ],
      },
    ],
  },
];
```
```html
<!-- breadcrumbs.component.html -->
<nav aria-label="Breadcrumb">
  <a routerLink="/">Home</a>
  @for (crumb of crumbs(); track crumb.url; let last = $last) {
    <span> &gt; </span>
    @if (last) {
      <span aria-current="page">{{ crumb.label }}</span>
    } @else {
      <a [routerLink]="crumb.url">{{ crumb.label }}</a>
    }
  }
</nav>
```
```text
/electronics/laptops/macbook-pro  ->  Home > Electronics > Laptops > macbook-pro
```
**Why it matters:** Route `data` is the right place for labels because the router config stays the single source of truth for the page structure.

### Example 2 — Fix "the component does not reload" with route inputs
Navigating from `/product/1` to `/product/2` reuses the same component instance, so `ngOnInit` does not run again. With `withComponentInputBinding()` (Angular 16+), route parameters become component inputs, and a signal input (17.1+) can drive the data load.
```ts
// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(),
  ],
};

// app.routes.ts
{ path: 'product/:id', component: ProductDetailComponent }

// product-detail.component.ts
import { CurrencyPipe } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [CurrencyPipe],
  template: `
    @if (product(); as p) {
      <h2>{{ p.name }}</h2>
      <p>{{ p.price | currency }}</p>
    } @else {
      <p>Loading...</p>
    }
  `,
})
export class ProductDetailComponent {
  private readonly api = inject(ProductApi);

  readonly id = input.required<string>();                  // bound from the :id route parameter

  readonly product = toSignal(
    toObservable(this.id).pipe(switchMap(id => this.api.get(id)))   // new id -> new request, old one cancelled
  );
}
```
```text
/product/1  -> GET /api/products/1   shows "Keyboard"
/product/2  -> GET /api/products/2   same component instance, shows "Mouse"
```
> [!TIP]
> The same binding works for query parameters, `data` and resolved data. Inputs are matched by name, so a query parameter `?page=3` fills `page = input<string>()`.

### Example 3 — One guard for all children, with a permission per child
`canActivateChild` runs for every child route. Each child declares the permission it needs in its own `data`, so one guard protects the whole Settings area.
```ts
// permission.guard.ts
import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';

export const permissionGuard: CanActivateChildFn = (childRoute, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  }

  const needed = childRoute.data['permission'] as string | undefined;
  return !needed || auth.permissions().includes(needed)
    ? true
    : router.createUrlTree(['/forbidden']);
};

// app.routes.ts
{
  path: 'settings',
  component: SettingsLayoutComponent,                      // has a <router-outlet>
  canActivateChild: [permissionGuard],
  children: [
    { path: 'profile', component: ProfileComponent },                                 // login only
    { path: 'account', component: AccountComponent, data: { permission: 'account.edit' } },
    { path: 'privacy', component: PrivacyComponent, data: { permission: 'privacy.manage' } },
  ],
},
{ path: 'forbidden', component: ForbiddenComponent },
```
```text
User with permissions ['account.edit']:
  /settings/profile  -> allowed (no permission needed)
  /settings/account  -> allowed
  /settings/privacy  -> redirected to /forbidden
```
**Why it matters:** Adding a new settings page only needs a route entry. Nobody has to remember to attach a guard.

### Example 4 — A custom `RouteReuseStrategy` that keeps the user list alive
The note describes the four methods but gives no code. This strategy keeps routes marked `data: { reuse: true }` in memory, so going from the list to a detail page and back restores filters, page number and scroll position.
```ts
// list-reuse.strategy.ts
import { ActivatedRouteSnapshot, DetachedRouteHandle, RouteReuseStrategy } from '@angular/router';

export class ListReuseStrategy implements RouteReuseStrategy {
  private readonly handles = new Map<string, DetachedRouteHandle>();

  private key(route: ActivatedRouteSnapshot): string {
    return route.routeConfig?.path ?? '';
  }
  private marked(route: ActivatedRouteSnapshot): boolean {
    return route.routeConfig?.data?.['reuse'] === true;
  }

  shouldDetach(route: ActivatedRouteSnapshot): boolean {
    return this.marked(route);                       // leaving a marked route: keep it
  }
  store(route: ActivatedRouteSnapshot, handle: DetachedRouteHandle | null): void {
    if (handle) this.handles.set(this.key(route), handle);
    else this.handles.delete(this.key(route));
  }
  shouldAttach(route: ActivatedRouteSnapshot): boolean {
    return this.marked(route) && this.handles.has(this.key(route));
  }
  retrieve(route: ActivatedRouteSnapshot): DetachedRouteHandle | null {
    return this.marked(route) ? this.handles.get(this.key(route)) ?? null : null;
  }
  shouldReuseRoute(future: ActivatedRouteSnapshot, current: ActivatedRouteSnapshot): boolean {
    return future.routeConfig === current.routeConfig;    // the default behaviour
  }

  /** Call on logout so the next user does not see cached data. */
  clear() { this.handles.clear(); }
}

// app.config.ts
providers: [
  provideRouter(routes),
  { provide: RouteReuseStrategy, useClass: ListReuseStrategy },
]

// app.routes.ts
{ path: 'users', component: UserListComponent, data: { reuse: true } },
{ path: 'users/:id', component: UserDetailComponent },
```
```text
/users          -> set filter "Active", go to page 5
/users/17       -> UserListComponent is detached (kept in memory, not destroyed)
Back to /users  -> reattached: filter "Active", page 5, no API call, ngOnInit does not run again
```
> [!WARNING]
> Detached components stay in memory and their subscriptions stay alive. Only mark pages that really benefit, and refresh stale data yourself (for example on `NavigationEnd`) because `ngOnInit` will not run on reattach.

### Practice
1. Where must the `{ path: '**' }` route be placed, and what happens if it is first?
   **Answer:** Last. The router matches top to bottom, so a wildcard in first place matches every URL and no later route is ever reached.
2. Add a legacy redirect so `/old-dashboard` goes to `/dashboard`.
   **Answer:** `{ path: 'old-dashboard', redirectTo: 'dashboard', pathMatch: 'full' }`
3. Without signal inputs, how can a component react to `/product/1` changing to `/product/2`?
   **Answer:** Subscribe to `route.paramMap`, for example `this.route.paramMap.pipe(map(p => p.get('id')!), switchMap(id => this.api.get(id)))`, and use the `async` pipe.
<!-- examples:end -->
