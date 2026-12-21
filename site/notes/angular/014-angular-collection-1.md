<!-- part: Routing, Guards & Lazy Loading -->
# Angular Routing Questions Collection 1 — Router, Params & Navigation
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Seven routing questions: how the Router works, route vs query params, programmatic navigation, wildcard and 404 handling.

```mermaid
flowchart TD
    A["Routing Q and A"] --> B["How routing works"]
    A --> C["RouterModule"]
    A --> D["Route params vs query params"]
    A --> E["navigate() and routerLink"]
    A --> F["Wildcard and 404"]
    B --> G["Routes array to router-outlet"]
```

### Key points
- **Router**: matches the URL to a route and renders it in `<router-outlet>`.
- **RouterModule**: provides `forRoot`, `forChild`, `routerLink` and the outlet.
- **Route param**: part of the path, such as `/users/:id`.
- **Query param**: optional filter after `?`.
- **navigate()**: programmatic navigation, for example after saving a form.
- **Wildcard route**: the `**` path must be last, used for the 404 page.

### Quick example
```html
<a [routerLink]="['/users', user.id]" [queryParams]="{ tab: 'orders' }">Orders</a>
<router-outlet />
<!-- Click -> /users/7?tab=orders -->
```

> [!TIP]
> Be ready to contrast route params (identify a resource) with query params (optional state like sorting).
<!-- visual:end -->

Here is a detailed explanation and real-time scenario examples for the **7 questions regarding Angular Routing**.

---

### 1. How does Angular routing work?

**Explanation:**
Angular routing allows a Single Page Application (SPA) to simulate multi-page navigation. When the URL in the browser changes, the Angular Router looks at the `Routes` configuration array. It finds the matching path, dynamically loads the associated component, and renders it inside the `<router-outlet>` directive in the template. The page does not reload; only the content inside the outlet changes.

**Real-Time Scenario:**
An **E-commerce website**.
*   User clicks "Laptops" -> URL changes to `/laptops`.
*   Router matches `/laptops` -> Loads `LaptopListComponent`.
*   User clicks specific "Laptop X" -> URL changes to `/laptops/1`.
*   Router matches `/laptops/:id` -> Loads `LaptopDetailComponent`.
All of this happens without the browser refreshing the white screen.

---

### 2. What is RouterModule?

**Explanation:**
`RouterModule` is a critical Angular module that provides the necessary services, directives, and operators for routing. You must import it (usually in `AppRoutingModule`) to use routing features. It provides the `forRoot` method (for the main app routing) and `forChild` method (for feature module routing), as well as directives like `routerLink` and `router-outlet`.

**Real-Time Scenario:**
Think of `RouterModule` as the **Traffic Control Department**. Without establishing this department (importing the module), you cannot have roads (Routes), road signs (`routerLink`), or destinations (`router-outlet`).

---

### 3. How do you pass parameters in routes?

**Explanation:**
You define parameters in the route path using the colon `:` syntax. This indicates a dynamic segment of the URL.

**Sample Code:**
**Route Config:**
```typescript
{ path: 'product/:id', component: ProductDetailComponent }
```

**Navigating to it:**
```typescript
// HTML
<a [routerLink]="['/product', 101]">View Product 101</a>

// TypeScript
this.router.navigate(['/product', 101]);
```

**Reading the parameter in the Component:**
```typescript
constructor(private route: ActivatedRoute) {}

ngOnInit() {
  const id = this.route.snapshot.paramMap.get('id'); // "101"
}
```

---

### 4. What is the difference between route parameters and query parameters?

**Explanation:**
*   **Route Parameters:** Essential data required for the route to function. They are part of the URL path. (e.g., `/user/5`).
*   **Query Parameters:** Optional data used for filtering, sorting, or tracking. They appear after the `?` symbol. (e.g., `/users?sort=asc&page=2`).

**Real-Time Scenario:**
*   **Route Parameter:** You are viewing a specific order. The URL is `/orders/1234`. The `1234` is mandatory; without it, you don't know which order to show.
*   **Query Parameter:** You are viewing a list of orders. You want to see only "Pending" orders on page 2. The URL is `/orders?status=pending&page=2`. The route works fine without the query parameters (it would just show defaults), but they modify the result.

---

### 5. How do you navigate programmatically?

**Explanation:**
You inject the `Router` service into your component and use the `navigate()` or `navigateByUrl()` methods. This allows you to trigger navigation based on logic (like a button click or a successful API call).

**Real-Time Scenario:**
A **Login Page**.
1.  User enters credentials and clicks "Login".
2.  The code verifies the credentials.
3.  If successful, the code calls `this.router.navigate(['/dashboard'])` automatically.

**Sample Code:**
```typescript
import { Router } from '@angular/router';

constructor(private router: Router) {}

login() {
  this.authService.login().subscribe(() => {
    // Programmatic navigation
    this.router.navigate(['/dashboard']);
  });
}
```

---

### 6. What is a wildcard route?

**Explanation:**
A wildcard route uses two asterisks `**` as the path. It is a "catch-all" route. If the user tries to navigate to a URL that does not match any defined path in the router configuration, the router will activate the wildcard route's component.

**Real-Time Scenario:**
A user mistypes the URL as `www.myapp.com/dasboard` instead of `dashboard`.
*   The router doesn't find a match for "dasboard".
*   It falls back to the `**` route.
*   This prevents the app from showing a blank screen or crashing.

**Code:**
```typescript
const routes: Routes = [
  { path: 'home', component: HomeComponent },
  { path: '**', component: PageNotFoundComponent } // Must be last!
];
```

---

### 7. How do you handle 404 pages in Angular?

**Explanation:**
Handling a 404 (Not Found) error in Angular is done by combining the **Wildcard Route** with a custom `PageNotFoundComponent`.
*   **Step 1:** Create a `PageNotFoundComponent` (shows a "Page does not exist" message and a link to Home).
*   **Step 2:** Define the wildcard route `{ path: '**', component: PageNotFoundComponent }`.
*   **Important:** This route must be the **last** element in the `Routes` array. The router matches routes top-to-bottom; if the wildcard is first, it will match everything, and no other route will load.

**Sample Code:**
```typescript
const routes: Routes = [
  { path: '', redirectTo: '/home', pathMatch: 'full' },
  { path: 'home', component: HomeComponent },
  { path: 'products', component: ProductsComponent },
  // The 404 handler - catches everything else
  { path: '**', component: PageNotFoundComponent }
];
```

<!-- examples:start -->
## More examples & practice

The note answers seven routing questions in words and short snippets. These examples add signal inputs bound to the URL, redirects for renamed URLs, page-view tracking with router events and a router test for the 404 page.

### Example 1 — Route and query params as component inputs
Reading `ActivatedRoute` needs injection and subscriptions. With `withComponentInputBinding()` the router sets component inputs straight from path params and query params that have the same name.
```ts
// app.config.ts
import { provideRouter, withComponentInputBinding } from '@angular/router';

export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes, withComponentInputBinding())]
};

// app.routes.ts
{ path: 'users/:id', component: UserDetailComponent }

// user-detail.component.ts
import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-user-detail',
  standalone: true,
  template: `
    <h2>User {{ id() }}</h2>
    <p>Active tab: {{ activeTab() }}</p>
  `
})
export class UserDetailComponent {
  id = input.required<string>();      // from :id
  tab = input<string>();              // from ?tab=...  (optional)
  activeTab = computed(() => this.tab() ?? 'profile');
}
```
```text
/users/7?tab=orders  -> User 7, Active tab: orders
/users/7             -> User 7, Active tab: profile
/users/8             -> same component instance, id() becomes "8" automatically
```
**Why it matters:** inputs update when the params change, so you do not need `snapshot` versus `paramMap` decisions.

### Example 2 — Redirect an old URL and keep the parameter
The shop renamed `/laptop/:id` to `/laptops/:id`. Old bookmarks must still work.
```ts
export const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', component: HomeComponent },
  { path: 'laptops', component: LaptopListComponent },
  { path: 'laptops/:id', component: LaptopDetailComponent },

  // old URL -> new URL, the :id segment is carried over
  { path: 'laptop/:id', redirectTo: 'laptops/:id' },

  { path: '**', component: PageNotFoundComponent }
];
```
```text
/laptop/42   -> URL becomes /laptops/42 and LaptopDetailComponent loads
/laptopz/42  -> PageNotFoundComponent
```
**Why it matters:** the redirect must be placed before the wildcard, otherwise the wildcard would catch the old URL first.

### Example 3 — Track page views with router events
The team wants to send a page-view event to analytics and scroll to the top on every navigation.
```ts
// app.config.ts
import { provideRouter, withInMemoryScrolling } from '@angular/router';

providers: [
  provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }))
]

// app.component.ts
import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `<router-outlet />`
})
export class AppComponent {
  constructor() {
    inject(Router).events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(e => console.log('page view:', e.urlAfterRedirects));
  }
}
```
```text
page view: /home
page view: /laptops/42
page view: /laptops/42?tab=specs
```
**Why it matters:** `urlAfterRedirects` is the final URL, so redirects such as `/` to `/home` are logged correctly.

### Example 4 — Test that an unknown URL shows the 404 page
You can test routing without a browser using `RouterTestingHarness`.
```ts
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

describe('routing', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes)]     // the same routes array as the app
    });
  });

  it('shows the 404 page for an unknown URL', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/does-not-exist');
    expect(component).toBeInstanceOf(PageNotFoundComponent);
  });

  it('loads the detail page and passes the id', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/laptops/5');
    expect(harness.routeNativeElement?.textContent).toContain('5');
  });
});
```
```text
routing
  ok shows the 404 page for an unknown URL
  ok loads the detail page and passes the id
```
**Why it matters:** a test on the real routes array catches the classic mistake of putting `**` before other routes.

### Practice
1. Write a `routerLink` in a template that goes to `/users/7` with `?tab=orders`.
   **Answer:** `<a [routerLink]="['/users', 7]" [queryParams]="{ tab: 'orders' }">Orders</a>`
2. Which router feature lets a component receive `:id` as an `input()`?
   **Answer:** `withComponentInputBinding()` passed to `provideRouter`.
3. How do you read the final URL after redirects in a `NavigationEnd` event?
   **Answer:** `event.urlAfterRedirects`
<!-- examples:end -->
