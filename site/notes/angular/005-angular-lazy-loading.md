<!-- part: Complete guides -->
# Angular Lazy Loading
> From your notes · Angular · updated 4 Mar 2026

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
