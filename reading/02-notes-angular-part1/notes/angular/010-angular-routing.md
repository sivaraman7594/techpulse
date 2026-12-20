<!-- part: Complete guides -->
# Angular Routing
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
