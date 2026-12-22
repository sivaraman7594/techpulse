<!-- part: Routing, Guards & Lazy Loading -->
# Angular Routing Interview Questions — 7 Questions with Scenarios
> From your notes · Angular · updated 26 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> The Router maps URLs to components rendered in `<router-outlet>`; params, query params, programmatic navigation and a wildcard route cover most interview questions.

```mermaid
flowchart LR
    A["URL"] --> B["Routes array"]
    B --> C["Params and query params"]
    B --> D["Component in router-outlet"]
    B --> E["Wildcard 404"]
    D --> F["routerLink or navigate()"]
```

### Key points
- **Routing**: SPA navigation with no full page reload.
- **RouterModule / provideRouter**: supplies routing services and directives.
- **Route params**: `:id` in the path, identifies a resource.
- **Query params**: optional `?key=value` data, do not change which route matches.
- **Programmatic navigation**: `router.navigate([...])`.
- **Wildcard route**: `path: '**'` matches anything unmatched.
- **404 page**: wildcard route to a NotFound component, last in the array.

### Quick example
```typescript
constructor(private route: ActivatedRoute) {}

ngOnInit() {
  const id = this.route.snapshot.paramMap.get('id');
  const tab = this.route.snapshot.queryParamMap.get('tab');
  console.log(id, tab);
}
// URL /laptops/5?tab=specs -> "5" "specs"
```

> [!TIP]
> Use `paramMap` as an Observable (not snapshot) if the same component instance can be reused with changing params.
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

These interview answers get code that the note only describes: the classic NgModule setup, reacting to changing params, login redirects and the wildcard order bug.

### Example 1 — RouterModule.forRoot and forChild (NgModule style)
Interviewers often ask when to use `forRoot` and when to use `forChild`. In an NgModule app, the root module configures the router once, and each feature module only adds its own routes.
```ts
// app-routing.module.ts
@NgModule({
  imports: [RouterModule.forRoot(routes)],   // once, in the root: creates the Router service
  exports: [RouterModule]
})
export class AppRoutingModule {}

// products/products-routing.module.ts
const routes: Routes = [
  { path: '', component: ProductListComponent },
  { path: ':id', component: ProductDetailComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],  // feature: only registers routes
  exports: [RouterModule]
})
export class ProductsRoutingModule {}

// app-routing: lazy load the feature under /products
const routes: Routes = [
  { path: 'products', loadChildren: () => import('./products/products.module').then(m => m.ProductsModule) }
];
```
```text
/products     -> ProductListComponent
/products/5   -> ProductDetailComponent
```
**Why it matters:** calling `forRoot` again in a feature module creates a second router and breaks navigation. Use `forChild` there.

### Example 2 — Reading route params when the component is reused
Going from `/product/1` to `/product/2` reuses the same component instance, so `ngOnInit` does not run again. A snapshot would show stale data. Subscribe to `paramMap` instead.
```ts
@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [AsyncPipe],
  template: `
    @if (product$ | async; as product) {
      <h2>{{ product.name }}</h2>
      <a [routerLink]="['/product', product.id + 1]">Next product</a>
    }
  `
})
export class ProductDetailComponent {
  private route = inject(ActivatedRoute);
  private products = inject(ProductService);

  product$ = this.route.paramMap.pipe(
    map(params => Number(params.get('id'))),
    switchMap(id => this.products.getById(id))   // cancels the old request on change
  );
}
```
```text
/product/1 -> shows "Keyboard"
click Next -> URL /product/2, same component, shows "Mouse"
```
**Why it matters:** `snapshot.paramMap` is read once. The `paramMap` observable emits on every change.

> [!TIP]
> In Angular 16+ you can also enable `withComponentInputBinding()` and declare `@Input() id!: string;` so the param arrives as an input.

### Example 3 — Programmatic navigation after login, with a return URL
A user opens `/orders/55` while logged out, is sent to the login page, and should land on `/orders/55` after logging in. The guard stores the target and the login component uses it.
```ts
// auth.guard.ts
export const authGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  return inject(AuthService).isLoggedIn()
    ? true
    : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

// login.component.ts
export class LoginComponent {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);

  login(email: string, password: string) {
    this.auth.login(email, password).subscribe(() => {
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/dashboard';
      this.router.navigateByUrl(returnUrl);
    });
  }
}
```
```text
Logged out -> /orders/55  => redirected to /login?returnUrl=%2Forders%2F55
After login                => navigates to /orders/55
Direct visit to /login     => after login goes to /dashboard
```
**Why it matters:** `navigateByUrl` accepts the full URL string, which is what the query parameter contains.

> [!WARNING]
> Only accept return URLs that start with a single `/`. Otherwise an attacker could pass an external address (open redirect).

### Example 4 — Why the wildcard must be last, and a real 404 page
With the wildcard first, every URL, even valid ones, shows the 404 page. The fix is the order of entries.
```ts
// WRONG: ** matches everything, so /home never loads
const wrong: Routes = [
  { path: '**', component: PageNotFoundComponent },
  { path: 'home', component: HomeComponent }
];

// RIGHT
const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', component: HomeComponent },
  { path: 'products', component: ProductsComponent },
  { path: '**', component: PageNotFoundComponent }
];

// page-not-found.component.ts
@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <h1>404 - Page not found</h1>
    <p>The page you asked for does not exist.</p>
    <a routerLink="/home">Back to home</a>
  `
})
export class PageNotFoundComponent {}
```
```text
/dasboard  -> 404 page (typo)
/home      -> HomeComponent
```
**Why it matters:** the router uses the first matching route. Specific routes first, wildcard last.

> [!IMPORTANT]
> This 404 is a client-side page. The server still returns HTTP 200 for the index file unless you configure it to return 404 for unknown paths.

### Practice
1. In which module do you call `RouterModule.forRoot()` and `RouterModule.forChild()`?
   **Answer:** `forRoot` once in the root routing module (`AppRoutingModule`). `forChild` in every feature routing module.
2. Write code that reads the query parameter `tab` as an Observable.
   **Answer:** `this.route.queryParamMap.pipe(map(p => p.get('tab')))`
3. A button should navigate to `/product/101` from code. Write it with `navigate`.
   **Answer:** `this.router.navigate(['/product', 101]);`
<!-- examples:end -->
