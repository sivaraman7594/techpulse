<!-- part: Routing, Guards & Lazy Loading -->
# Angular Lazy Loading — Implementation, Preloading & Module Protection
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Lazy loading downloads a feature's code only when the user navigates to its route, which shrinks the initial bundle and speeds up Time to Interactive.

```mermaid
sequenceDiagram
    participant U as User
    participant R as Router
    participant S as Server
    U->>R: Open app
    R->>S: Fetch main bundle only
    U->>R: Click /admin
    R->>S: Fetch admin chunk
    S-->>R: admin.js
    R-->>U: Render admin page
```

### Key points
- **Eager loading**: everything ships in the first bundle, slow start.
- **Lazy loading**: a route loads its code on demand via `loadChildren` or `loadComponent`.
- **Smaller main bundle**: faster first paint and Time to Interactive.
- **Dynamic import**: `() => import('./admin/admin.routes')` creates a separate chunk.
- **Guards**: protect lazy areas (`canMatch` prevents even downloading the chunk).
- **Preloading**: `PreloadAllModules` or a custom strategy fetches chunks in idle time.
- **Standalone**: lazy-load components or route arrays, no NgModule needed.

### Quick example
```typescript
export const routes: Routes = [
  { path: '', component: HomeComponent },
  {
    path: 'admin',
    loadChildren: () => import('./admin/admin.routes').then(m => m.ADMIN_ROUTES)
  }
];
// admin.routes is only downloaded when the user visits /admin
```

> [!TIP]
> Do not import a lazy feature's components in the root module or routes, or the code ends up in the main bundle again.
<!-- visual:end -->

Here is a detailed explanation and real-time scenario examples for the **6 questions regarding Angular Lazy Loading** described in your image.

---

### 1. What is Lazy Loading in Angular?

**Explanation:**
Lazy Loading is a design pattern that loads feature modules (JavaScript code) **on demand** rather than at the initial application load. By default, Angular loads all modules eagerly (all at once). Lazy loading loads the module only when the user navigates to a specific route associated with that module.

**Real-Time Scenario:**
Consider an **E-commerce Application**.
*   **Eager Loading:** The user visits the homepage, but the app downloads the code for "Admin Dashboard," "Order History," and "Settings" immediately. This makes the initial load very slow.
*   **Lazy Loading:** The app only downloads the "Home Page" code initially. The "Admin Dashboard" code is only downloaded if (and when) the admin actually clicks the Admin link. If a regular user never visits the Admin section, that code is never downloaded to their browser.

---

### 2. Why is Lazy Loading important?

**Explanation:**
Lazy loading is crucial for performance optimization, specifically for the "Time to Interactive" metric. It reduces the size of the initial bundle (main.js), meaning the application starts up much faster.

**Real-Time Scenario:**
A banking app has a "Loan Calculator" module used by only 10% of users.
*   Without lazy loading, every user downloads the heavy math library for the calculator, slowing down the login page.
*   With lazy loading, 90% of users get a lightning-fast login experience because they never download the calculator code.

---

### 3. How do you implement Lazy Loading?

**Explanation:**
Lazy loading is implemented at the **Router** level. Instead of importing the module class directly in the route configuration, you use the `loadChildren` property with the dynamic `import()` syntax.

**Sample Code:**

**1. App Routing Module (app-routing.module.ts):**
```typescript
const routes: Routes = [
  {
    path: 'customers',
    // The module is loaded only when '/customers' is accessed
    loadChildren: () => import('./customers/customers.module').then(m => m.CustomersModule)
  },
  { path: '', redirectTo: '', pathMatch: 'full' }
];
```

**2. Feature Module Routing (customers-routing.module.ts):**
The feature module must have its own routing, typically pointing to a component.
```typescript
const routes: Routes = [
  { path: '', component: CustomerListComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class CustomersRoutingModule { }
```

---

### 4. How does Lazy Loading improve performance?

**Explanation:**
1.  **Smaller Initial Bundle:** The browser downloads less JavaScript code to bootstrap the application.
2.  **Faster Time to Interactive:** The user can see and interact with the main shell of the app quicker.
3.  **Bandwidth Conservation:** Mobile users save data because they only download code for the sections they actually visit.

**Real-Time Scenario:**
Imagine packing for a hike.
*   **Eager Loading:** You carry a backpack containing every possible item (tent, stove, fishing rod) for every possible scenario. You move slowly.
*   **Lazy Loading:** You carry only water and a map. When you decide to camp, you send a drone to bring the tent. You move fast and efficiently.

---

### 5. How does Lazy Loading help in protecting modules?

**Explanation:**
Lazy loading works hand-in-hand with the **`CanLoad` Guard**.
*   `CanActivate` checks if a user can see a page (but the code is already downloaded).
*   `CanLoad` checks if a user is authorized **before** the lazy-loaded module is even downloaded.

**Real-Time Scenario:**
You have a "Premium Videos" module. The video player code is very large (5MB).
*   If you only use `CanActivate`, the user might be blocked from viewing, but their browser still downloaded the 5MB of video player code. This is a waste of bandwidth.
*   If you use `CanLoad`, the guard checks the user's subscription first. If they are not premium, the 5MB module is **never downloaded**, saving bandwidth and protecting proprietary code.

**Code:**
```typescript
{
  path: 'premium',
  loadChildren: () => import('./premium/premium.module').then(m => m.PremiumModule),
  canLoad: [PremiumGuard] // Checks before downloading code
}
```

---

### 6. What are Preloading Strategies in Lazy Loading?

**Explanation:**
Lazy loading creates a trade-off: faster start-up, but a slight delay when navigating to a lazy-loaded route for the first time. Preloading strategies fix this by loading lazy modules in the background *after* the app starts.
*   **No Preloading (Default):** Modules load only when clicked.
*   **Preloading All Modules:** Loads all lazy modules in the background immediately after the app starts.

**Real-Time Scenario:**
A news website.
*   The user lands on the "Home" page. It loads instantly (Lazy Loading).
*   While the user is reading the headline, Angular silently downloads the "Sports" and "Politics" modules in the background (Preloading).
*   When the user clicks "Sports", the page appears instantly because the code was already preloaded.

**Code (Enabling Preloading):**
```typescript
RouterModule.forRoot(routes, {
  preloadingStrategy: PreloadAllModules
})
```

<!-- examples:start -->
## More examples & practice

The note shows lazy loading with NgModules and the old `canLoad` guard. These examples add the modern standalone version, the `canMatch` guard that replaces `canLoad`, a selective preloading strategy, and lazy loading inside a template with `@defer`.

### Example 1 — Lazy loading with standalone routes and how to confirm it worked (Q3)
No NgModule is needed. You can lazy load a single component with `loadComponent`, or a whole group of routes with `loadChildren`.
```ts
// app.routes.ts
export const routes: Routes = [
  { path: '', component: HomeComponent },
  {
    path: 'profile',
    loadComponent: () => import('./profile/profile.component').then(m => m.ProfileComponent)
  },
  {
    path: 'customers',
    loadChildren: () => import('./customers/customers.routes').then(m => m.CUSTOMER_ROUTES)
  }
];

// customers/customers.routes.ts
export const CUSTOMER_ROUTES: Routes = [
  {
    path: '',
    providers: [CustomerStore],     // this service exists only inside the lazy area
    children: [
      { path: '', component: CustomerListComponent },
      { path: ':id', loadComponent: () => import('./customer-detail.component').then(m => m.CustomerDetailComponent) }
    ]
  }
];
```
If a component uses `export default class ProfileComponent`, the shorter form works: `loadComponent: () => import('./profile/profile.component')`.

Run `ng build` and look at the table. Each `import()` became its own chunk (the names and sizes below are only an example):
```text
Initial chunk files   | Names                 |  Raw size
main-4F2A1C.js        | main                  | 182.40 kB
polyfills-FFHMD2TL.js | polyfills             |  34.52 kB

Lazy chunk files      | Names                 |  Raw size
chunk-7KQ2P1.js       | customers-routes      |  21.05 kB
chunk-B9XW3D.js       | profile-component     |   6.88 kB
```
> [!WARNING]
> If any file in the main bundle has a normal `import { ProfileComponent } from './profile/profile.component'` (even only for a type), the bundler keeps that code in `main`. Check that nothing outside the lazy area imports it.

**Why it matters:** the "Lazy chunk files" section is the proof. If your feature is missing from it, it is still eager.

### Example 2 — Protecting a lazy route with canMatch instead of canLoad (Q5)
`canLoad` is deprecated since Angular 15.1. Its replacement `canMatch` is a function, and it also stops the chunk from downloading. If it returns a `UrlTree`, the user is redirected.
```ts
export const premiumMatch: CanMatchFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isPremium() ? true : router.createUrlTree(['/upgrade']);
};

export const routes: Routes = [
  {
    path: 'premium',
    canMatch: [premiumMatch],                    // runs BEFORE the 5 MB chunk is requested
    loadChildren: () => import('./premium/premium.routes').then(m => m.PREMIUM_ROUTES)
  },
  { path: 'upgrade', component: UpgradeComponent }
];
```
A free user who opens `/premium` is sent to `/upgrade`, and the browser's Network tab shows no request for the premium chunk. A premium user sees the chunk load once and then the page renders.

> [!TIP]
> You can have two routes with the same path and different `canMatch` guards, for example one for admins and one for normal users, and Angular picks the first that matches.

### Example 3 — Preload only the routes you choose (Q6)
`PreloadAllModules` downloads everything, which can waste data. A custom strategy preloads only routes marked with `data: { preload: true }`.
```ts
import { Injectable } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { Observable, of } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SelectivePreloadingStrategy implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    return route.data?.['preload'] ? load() : of(null);
  }
}

// app.routes.ts
export const routes: Routes = [
  { path: 'sports',   data: { preload: true }, loadChildren: () => import('./sports/sports.routes').then(m => m.SPORTS_ROUTES) },
  { path: 'politics', data: { preload: true }, loadChildren: () => import('./politics/politics.routes').then(m => m.POLITICS_ROUTES) },
  { path: 'archive',  loadChildren: () => import('./archive/archive.routes').then(m => m.ARCHIVE_ROUTES) }
];

// app.config.ts
provideRouter(routes, withPreloading(SelectivePreloadingStrategy))
```
After the home page loads, the browser quietly downloads the `sports` and `politics` chunks. The `archive` chunk is downloaded only when the user clicks Archive.

For the NgModule style in the note, the same strategy is passed as `RouterModule.forRoot(routes, { preloadingStrategy: SelectivePreloadingStrategy })`.

### Example 4 — Lazy loading inside a template with @defer
Routes are not the only place to split code. A heavy chart on a page can load when it scrolls into view.
```ts
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [SalesChartComponent],       // standalone components only
  template: `
    <h2>Dashboard</h2>
    <p>Quick numbers load immediately.</p>

    @defer (on viewport) {
      <app-sales-chart />
    } @placeholder {
      <div style="height: 300px">Chart will load when visible</div>
    } @loading (minimum 300ms) {
      <p>Loading chart...</p>
    } @error {
      <p>Could not load the chart</p>
    }
  `
})
export class DashboardComponent {}
```
The chart code is placed in a separate chunk automatically. It is downloaded when the placeholder enters the viewport. Other triggers are `on idle`, `on interaction`, `on hover`, `on timer(5s)` and `when someCondition`.

**Why it matters:** the same idea as route lazy loading, but for one part of a page.

### Practice
1. You lazy load `/reports`, but the build table shows its code inside `main`. What is the most likely cause?
   **Answer:** some eager code (for example `app.routes.ts`, a shared barrel file or another component) imports the reports component with a normal `import`. Remove that static import so only the `import()` call remains.
2. Make `PreloadAllModules` the strategy in a standalone app.
   **Answer:** `provideRouter(routes, withPreloading(PreloadAllModules))`
3. Which command writes a JSON file you can open in a bundle analyzer to see what is in each chunk?
   **Answer:** `ng build --stats-json`
<!-- examples:end -->
