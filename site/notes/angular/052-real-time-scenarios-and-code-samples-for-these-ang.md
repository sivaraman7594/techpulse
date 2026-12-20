<!-- part: Scenarios & challenges -->
# real-time scenarios and code samples for these Angular Lazy Loading and Optimization questions.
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
