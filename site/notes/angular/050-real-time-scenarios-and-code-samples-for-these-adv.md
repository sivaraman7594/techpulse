<!-- part: Scenarios & challenges -->
# real-time scenarios and code samples for these advanced Angular Routing questions.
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
