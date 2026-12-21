<!-- part: Routing, Guards & Lazy Loading -->
# Angular Routing — Router Setup, Parameters, Wildcards & 404 Pages
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> The Router matches the URL against a Routes array and renders the matching component in `<router-outlet>` without a page reload.

```mermaid
flowchart LR
    A["URL changes"] --> B["Router matches Routes"]
    B -->|"match"| C["Load component"]
    B -->|"no match"| D["Wildcard ** route"]
    C --> E["Render in router-outlet"]
    D --> F["NotFound page"]
```

### Key points
- **router-outlet**: the placeholder where the matched component renders.
- **Route params**: `/laptops/:id`, read with `ActivatedRoute`, required to identify a resource.
- **Query params**: `?sort=price`, optional filters.
- **routerLink**: declarative navigation in templates.
- **router.navigate()**: programmatic navigation from code.
- **Wildcard route**: the `**` path catches unknown URLs, place it last.
- **404 handling**: wildcard route pointing to a NotFound component.
- **provideRouter**: configures routing in standalone apps.

### Quick example
```typescript
export const routes: Routes = [
  { path: 'laptops', component: LaptopListComponent },
  { path: 'laptops/:id', component: LaptopDetailComponent },
  { path: '**', component: NotFoundComponent }
];

// in a component
this.router.navigate(['/laptops', 5], { queryParams: { tab: 'specs' } });
// URL: /laptops/5?tab=specs
```

> [!TIP]
> Route order matters: first match wins, so the `**` wildcard must be the last entry.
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

The note explains routing with small snippets. These examples add a full standalone setup, an orders list driven by query params, nested and lazy child routes, and relative navigation.

### Example 1 — A complete standalone routing setup
A shop app needs a home page, product pages, a redirect from the empty path and a 404 page. Everything is wired with `provideRouter`, with no NgModule.
```ts
// app.routes.ts
import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', component: HomeComponent, title: 'Home' },
  { path: 'products', component: ProductListComponent, title: 'Products' },
  { path: 'products/:id', component: ProductDetailComponent, title: 'Product details' },
  { path: '**', component: NotFoundComponent, title: 'Not found' }   // always last
];

// app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';

export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes)]
};

// app.component.ts
import { Component } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <nav>
      <a routerLink="/home" routerLinkActive="active">Home</a>
      <a routerLink="/products" routerLinkActive="active">Products</a>
    </nav>
    <router-outlet />
  `
})
export class AppComponent {}
```
```text
/               -> redirects to /home
/products/12    -> ProductDetailComponent, tab title "Product details"
/prodcts        -> NotFoundComponent
```
**Why it matters:** `pathMatch: 'full'` is needed on the empty-path redirect. Without it, every URL would match the empty prefix and redirect.

### Example 2 — Query params for filtering and paging an orders list
Status and page are optional, so they belong in the query string. The URL becomes shareable and the Back button works.
```ts
// orders.component.ts
import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

@Component({
  selector: 'app-orders',
  standalone: true,
  template: `
    <button (click)="setStatus('pending')">Pending</button>
    <button (click)="setStatus('shipped')">Shipped</button>
    <button (click)="nextPage()">Next page</button>
    <p>Status: {{ status() ?? 'all' }} | Page: {{ page() }}</p>
  `
})
export class OrdersComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  status = toSignal(this.route.queryParamMap.pipe(map(p => p.get('status'))));
  page = toSignal(this.route.queryParamMap.pipe(map(p => Number(p.get('page') ?? 1))),
                  { initialValue: 1 });

  setStatus(status: string) {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { status, page: 1 },
      queryParamsHandling: 'merge'      // keep other query params
    });
  }

  nextPage() {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: this.page() + 1 },
      queryParamsHandling: 'merge'
    });
  }
}
```
```text
Click Pending   -> /orders?status=pending&page=1
Click Next page -> /orders?status=pending&page=2
```
**Why it matters:** navigating to `[]` with `relativeTo` changes only the query string and keeps the same component instance.

### Example 3 — Nested child routes with a lazy-loaded feature
An admin area has its own layout with a sub-menu. Child routes render in the nested `router-outlet`, and the whole area is loaded only when visited.
```ts
// app.routes.ts
export const routes: Routes = [
  { path: 'home', component: HomeComponent },
  {
    path: 'admin',
    loadChildren: () => import('./admin/admin.routes').then(m => m.ADMIN_ROUTES)
  }
];

// admin/admin.routes.ts
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,        // contains its own <router-outlet />
    children: [
      { path: '', redirectTo: 'users', pathMatch: 'full' },
      { path: 'users', component: AdminUsersComponent },
      { path: 'users/:id', component: AdminUserEditComponent },
      { path: 'audit', component: AuditLogComponent }
    ]
  }
];
```
```html
<!-- admin-layout.component.html -->
<h2>Admin</h2>
<nav>
  <a routerLink="users" routerLinkActive="active">Users</a>
  <a routerLink="audit" routerLinkActive="active">Audit log</a>
</nav>
<router-outlet />
```
```text
/admin          -> redirects to /admin/users
/admin/users/4  -> AdminLayoutComponent with AdminUserEditComponent inside
```
**Why it matters:** links without a leading slash are relative to the current route, so the admin menu keeps working if the `admin` prefix changes.

### Example 4 — Relative navigation and `navigateByUrl`
After saving a product, the component should go back up one level to the list. It should also show how `navigate` and `navigateByUrl` differ.
```ts
import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

@Component({ selector: 'app-product-edit', standalone: true, template: `...` })
export class ProductEditComponent {
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  // current URL: /products/12/edit
  saveAndClose() {
    // go up one level -> /products/12
    this.router.navigate(['..'], { relativeTo: this.route });
  }

  goToList() {
    // absolute path as a command array
    this.router.navigate(['/products'], { queryParams: { saved: 12 } });
  }

  goByUrl() {
    // one complete URL string, including query and fragment
    this.router.navigateByUrl('/products?saved=12#row-12');
  }
}
```
```text
saveAndClose() -> /products/12
goToList()     -> /products?saved=12
goByUrl()      -> /products?saved=12#row-12
```
**Why it matters:** `navigate` builds the URL from segments, `navigateByUrl` takes a finished URL. Use whichever is clearer for the situation.

### Practice
1. Write the routes for `/laptops`, `/laptops/:id` and a 404 page. Where must the 404 route go?
   **Answer:**
   ```ts
   const routes: Routes = [
     { path: 'laptops', component: LaptopListComponent },
     { path: 'laptops/:id', component: LaptopDetailComponent },
     { path: '**', component: NotFoundComponent }   // last, first match wins
   ];
   ```
2. Show the code to go to `/orders` with `status=pending` and `page=2` from a component.
   **Answer:** `this.router.navigate(['/orders'], { queryParams: { status: 'pending', page: 2 } });`
3. Why does `{ path: '', redirectTo: 'home' }` without `pathMatch` fail?
   **Answer:** The default `pathMatch` is `'prefix'`, and every URL starts with the empty path, so all URLs would redirect. Add `pathMatch: 'full'` so only the empty URL redirects.
<!-- examples:end -->
