<!-- part: Real-Time Scenarios -->
# Lazy Loading & Optimization Scenarios with Code — Bundle Size & Preloading
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Lazy loading and optimisation: split the bundle by route, preload after startup, pick a preloading strategy, avoid duplicate service instances and avoid importing shared modules incorrectly.

```mermaid
flowchart LR
    I["Initial bundle: core and shell"] --> N["User navigates"]
    N --> L["Lazy chunk loads on demand"]
    I --> P["Idle: preload strategy"]
    P --> L2["Chunk cached before click"]
```

### Key points
- **Lazy loading** uses `loadComponent` or `loadChildren` with dynamic `import()`.
- **PreloadAllModules** fetches every lazy chunk after startup; a **custom strategy** preloads selected routes.
- **Singleton services** use `providedIn: 'root'` so lazy areas share one instance.
- **Providing a service in a lazy NgModule** creates a second instance.
- **Shared modules** should hold only declarations; providers in them can duplicate in lazy modules.
- **Standalone** components make lazy splitting simpler.

### Quick example
```typescript
export const routes: Routes = [
  { path: 'admin', loadChildren: () => import('./admin/admin.routes').then(m => m.ADMIN_ROUTES) }
];
// provideRouter(routes, withPreloading(PreloadAllModules))
```

> [!TIP]
> Check the build output sizes after splitting; a chunk imported eagerly anywhere stays in the main bundle.
<!-- visual:end -->

Here is a detailed explanation with real-time scenarios and code samples for these **Angular Lazy Loading and Optimization** questions.

---

### 1. Your initial bundle size is too large. How would you optimize it using lazy loading?

**Explanation:**
The primary cause of a large bundle is "Eager Loading" — Angular downloads all components, services, and modules into the main `main.js` file when the app starts. Lazy Loading splits the application into feature modules that are downloaded only when the user navigates to a specific route.

**Real-Time Scenario:**
An E-commerce app has a "Home Page", "Shop", "User Profile", and "Admin Dashboard".
*   **Problem:** The "Admin Dashboard" contains heavy charting libraries and data grids. If loaded eagerly, every regular customer downloads admin code they never use.
*   **Solution:** Configure the router to load the "Admin Dashboard" module only when the URL matches `/admin`.

**Implementation:**
Change the route configuration from importing the module class directly to using the `loadChildren` dynamic import syntax.

```typescript
// app-routing.module.ts
const routes: Routes = [
  {
    path: 'admin',
    // Dynamic import creates a separate chunk file (e.g., admin.module.js)
    loadChildren: () => import('./admin/admin.module').then(m => m.AdminModule)
  },
  { path: '', component: HomeComponent } // Loaded eagerly (Initial bundle)
];
```

---

### 2. You want to preload certain lazy modules after the app loads. How would you implement that?

**Explanation:**
Lazy loading creates a trade-off: a smaller initial bundle but a slight delay when clicking a link for the first time. Preloading allows the app to download lazy modules in the background *after* the critical initial content is rendered.

**Implementation:**
You can create a **Custom Preloading Strategy**. This service decides which modules to preload and which to skip.

**Real-Time Scenario:**
A Banking App.
*   **Initial Load:** Load the "Login" and "Dashboard" modules immediately.
*   **Preload:** In the background, download the "Transfer Money" and "Bill Pay" modules because 90% of users use them after logging in.
*   **No Preload:** Do NOT download the "Loan Application" module because it is rarely used and large.

**Code:**
```typescript
// custom-preloading.strategy.ts
@Injectable({ providedIn: 'root' })
export class SelectivePreloadingStrategy implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<any>): Observable<any> {
    // Check if the route has a 'data' property saying 'preload: true'
    if (route.data && route.data['preload']) {
      return load();
    } else {
      return of(null); // Skip preloading
    }
  }
}

// app-routing.module.ts
const routes: Routes = [
  { 
    path: 'transfer', 
    loadChildren: () => import('./transfer/transfer.module').then(m => m.TransferModule),
    data: { preload: true } // Flag this for preloading
  }
];

// Pass the strategy to RouterModule
RouterModule.forRoot(routes, {
  preloadingStrategy: SelectivePreloadingStrategy
})
```

---

### 3. What is the difference between PreloadAllModules and custom preloading strategies?

**Explanation:**
*   **PreloadAllModules:** A built-in Angular strategy. It blindly downloads **every** lazy-loaded module in the background immediately after the app boots.
    *   *Pros:* Zero configuration.
    *   *Cons:* Wastes bandwidth. Users on mobile data might download modules they never visit (e.g., "Settings" or "Contact Us").
*   **Custom Preloading Strategy:** A logic-based approach where you write code to decide *which* modules to preload.
    *   *Pros:* Optimizes bandwidth. You can preload only high-probability routes.
    *   *Cons:* Requires writing a service.

**Real-Time Scenario:**
*   **PreloadAllModules:** Good for a small internal tool used on WiFi where all features are equally likely to be used.
*   **Custom Strategy:** Essential for a public consumer app (like Amazon or Netflix) where you don't want to preload 500MB of "Video Player" code for a user who is just browsing text reviews.

---

### 4. A lazy-loaded module shares a service with the root module. How would you prevent multiple instances?

**Explanation:**
By default, Angular creates a new instance of a service for every injector scope. If you provide a service in `AppModule` AND in the `LazyModule`, you get **two instances**. This breaks state synchronization (e.g., the user logs in on the root, but the lazy module thinks they are logged out).

**Solution:**
Use the `providedIn: 'root'` syntax in the service decorator (Tree-shakable provider). This ensures the service is a singleton and is automatically available to the entire app, including lazy modules, without re-instantiating.

**Sample Code:**
```typescript
import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root' // Angular guarantees a single instance for the whole app
})
export class AuthService {
  constructor() { }
}
```
*Note: Do NOT add this service to the `providers: []` array of the lazy-loaded module if using `providedIn: 'root'`.*

---

### 5. What problems can occur if a shared module is imported incorrectly in lazy modules?

**Explanation:**
A common mistake is importing a `SharedModule` that contains `providers` (Services) into a Lazy Module.
*   **The Problem:** When a Lazy Module imports a module with `providers`, it creates a **child injector**. The lazy module gets its own fresh instance of those services, separate from the root instance.
*   **The Result:** State desynchronization.

**Real-Time Scenario:**
You have a `ThemeService` in a `SharedModule` that tracks if the user is in "Dark Mode".
1.  `AppModule` imports `SharedModule`. A singleton `ThemeService` is created.
2.  `LazyModule` imports `SharedModule`. A **second instance** of `ThemeService` is created specifically for that lazy chunk.
3.  User toggles "Dark Mode" on the Home Page (Root).
4.  User navigates to the Lazy Page. The Lazy Page uses its own `ThemeService` instance, which is still in "Light Mode". The UI breaks.

**Solution:**
*   **Services:** Never provide services inside `SharedModule`. Use `providedIn: 'root'` or a `CoreModule`.
*   **Components/Pipes:** Import `SharedModule` into Lazy Modules (for UI components), but ensure `SharedModule` has an **empty** `providers` array. Use `forRoot()` static method patterns if services must be configured at the module level.

<!-- examples:start -->
## More examples & practice

The note shows lazy loading with NgModules and explains preloading and duplicate services in words. These examples add the standalone way to split a bundle, a smarter preloading strategy, a runnable demonstration of the duplicate-service bug with its fix, and Angular 17's `@defer` for splitting inside a page.

### Example 1 — Split a bundle with standalone lazy routes and read the build output
No NgModule is needed any more. `loadComponent` lazy loads one component and `loadChildren` lazy loads a whole route file.
```ts
// app.routes.ts
import { Routes } from '@angular/router';
import { HomeComponent } from './home/home.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },                  // eager: part of main.js
  {
    path: 'shop',
    loadComponent: () => import('./shop/shop.component').then(m => m.ShopComponent),
  },
  {
    path: 'admin',
    loadChildren: () => import('./admin/admin.routes').then(m => m.ADMIN_ROUTES),
  },
];

// admin/admin.routes.ts
export const ADMIN_ROUTES: Routes = [
  { path: '', component: AdminDashboardComponent },
  { path: 'users', component: UserGridComponent },
];

// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes)],
};
```
```bash
ng build
```
```text
Initial chunk files   | Names         |  Raw size
main-4F2A9C1B.js      | main          | 212.40 kB
styles-9D8E7F6A.css   | styles        |   9.10 kB

Lazy chunk files      | Names         |  Raw size
chunk-B7C1D3E5.js     | admin-routes  | 640.20 kB
chunk-A9F8E7D6.js     | shop-component|  48.70 kB
```
(File names and sizes are illustrative; yours will differ.)

> [!WARNING]
> If any eager file imports something from `./admin/...` (even just a type used as a value, or a shared constant), the bundler keeps that code in `main.js`. After splitting, always check that the admin code appears only in the lazy chunk.

**Why it matters:** The build report is the proof. If the lazy chunk list is empty or `main` did not shrink, something is still imported eagerly.

### Example 2 — Preload only the routes that matter, and not on a slow connection
`PreloadAllModules` downloads everything. This strategy preloads only routes flagged in `data`, waits two seconds so it does not compete with the first render, and skips preloading when the user has turned on data saver or is on a very slow network.
```ts
// selective-preloading.strategy.ts
import { Injectable } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { Observable, mergeMap, of, timer } from 'rxjs';

type NetworkInfo = { saveData?: boolean; effectiveType?: string };

@Injectable({ providedIn: 'root' })
export class SelectivePreloadingStrategy implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    const connection = (navigator as Navigator & { connection?: NetworkInfo }).connection;
    const constrained =
      connection?.saveData === true || ['slow-2g', '2g'].includes(connection?.effectiveType ?? '');

    if (route.data?.['preload'] && !constrained) {
      return timer(2000).pipe(mergeMap(() => load()));     // load after 2 seconds
    }
    return of(null);                                        // skip
  }
}

// app.config.ts
provideRouter(routes, withPreloading(SelectivePreloadingStrategy))

// app.routes.ts
{
  path: 'transfer',
  loadChildren: () => import('./transfer/transfer.routes').then(m => m.TRANSFER_ROUTES),
  data: { preload: true },                                  // 90% of users go here
},
{
  path: 'loans',
  loadChildren: () => import('./loans/loans.routes').then(m => m.LOAN_ROUTES),   // rarely used: no flag
},
```
```text
Fast connection:   login page renders -> 2 s later the transfer chunk is fetched in the background
Data saver on:     nothing is preloaded, chunks load only when the user clicks
loans chunk:       loaded only when the user opens /loans
```
**Why it matters:** `navigator.connection` is not available in every browser, so the code treats a missing value as "not constrained". Preloading is an optimisation and should never be able to break the app.

### Example 3 — The duplicate service bug, reproduced and fixed (NgModule style)
This is the note's `ThemeService` scenario as code. Providing the service in a module that a lazy module also imports creates a second instance, so the lazy page does not see the dark mode that was set on the home page.
```ts
// theme.service.ts  (BUG: no providedIn)
@Injectable()
export class ThemeService {
  readonly instanceId = Math.random().toString(36).slice(2, 6);
  dark = false;
  toggle() { this.dark = !this.dark; }
}

// shared.module.ts  (BUG: providers in a shared module)
@NgModule({
  declarations: [CardComponent],
  exports: [CardComponent],
  providers: [ThemeService],
})
export class SharedModule {}

// app.module.ts and reports.module.ts BOTH import SharedModule

// header.component.ts (eager) and reports-page.component.ts (lazy)
constructor(theme: ThemeService) {
  console.log('ThemeService instance', theme.instanceId, 'dark =', theme.dark);
}
```
```text
Home page, user clicks the dark mode toggle:
ThemeService instance k3f9 dark = true
Navigate to the lazy Reports page:
ThemeService instance x7q2 dark = false      <- a different instance
```
The fix is to make the service a root singleton and keep the shared module free of providers:
```ts
@Injectable({ providedIn: 'root' })              // one instance for the whole app, lazy areas included
export class ThemeService {
  readonly dark = signal(false);
  toggle() { this.dark.update(v => !v); }
}

@NgModule({
  declarations: [CardComponent],
  exports: [CardComponent],
  // no providers here
})
export class SharedModule {}
```
```text
ThemeService instance k3f9 dark = true
ThemeService instance k3f9 dark = true       <- same instance on the lazy page
```
> [!TIP]
> If a service must differ per lazy area on purpose, provide it in that area's `providers` (or route `providers: []`), and name it clearly so nobody mistakes it for the global one.

### Example 4 — Split inside a page with `@defer` (Angular 17+)
Lazy routes split by page. `@defer` splits a heavy part of one page, such as a chart library, and loads it only when the user can see it.
```ts
import { Component } from '@angular/core';
import { RevenueChartComponent } from './revenue-chart.component';   // standalone, heavy

@Component({
  selector: 'app-sales',
  standalone: true,
  imports: [RevenueChartComponent],
  template: `
    <h2>Sales this year</h2>
    <p>Total: 1.2 million</p>

    @defer (on viewport; prefetch on idle) {
      <app-revenue-chart />
    } @placeholder (minimum 200ms) {
      <div class="chart-skeleton">The chart loads when you scroll here</div>
    } @loading (after 100ms; minimum 500ms) {
      <p>Loading chart...</p>
    } @error {
      <p>The chart could not be loaded. Please try again.</p>
    }
  `,
})
export class SalesComponent {}
```
```text
Page opens          -> main code only; the chart bundle is prefetched when the browser is idle
Chart scrolls into view -> placeholder swaps to the chart (already prefetched, so instant)
Chart code fails to download -> the @error block is shown
```
**Why it matters:** `RevenueChartComponent` must be used only inside `@defer` in that template. If it is also used outside it, or imported eagerly elsewhere, Angular cannot split it out.

### Practice
1. Which two lines in a route turn `AdminModule` from eager to lazy?
   **Answer:** Remove the module from `AppModule` imports and use `loadChildren: () => import('./admin/admin.module').then(m => m.AdminModule)`.
2. Why should a shared module avoid `providers`?
   **Answer:** Every lazy module that imports it creates its own child injector and a new instance of each provided service, which breaks shared state. Use `providedIn: 'root'` instead.
3. Write the router setup that preloads all lazy routes after startup.
   **Answer:** `provideRouter(routes, withPreloading(PreloadAllModules))`
<!-- examples:end -->
