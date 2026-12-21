<!-- part: Components, Templates & Communication -->
# Angular Interview Set 12 — Nested Routing, ng-template, Services & Validators
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Everyday Angular building blocks: nested routes with a shell component, virtual containers in templates, service scope, custom validators, getters, environments and friendly HTTP errors.

```mermaid
flowchart TD
    URL["URL /admin/users"] --> R["Router matches admin"]
    R --> Shell["AdminComponent shell"]
    Shell --> Side["Sidebar always visible"]
    Shell --> Out["router-outlet"]
    Out --> Child["UserListComponent"]
```

### Key points
- **Nested routing** uses a parent route with `children`; children render in the parent's `router-outlet`.
- **ng-container** groups elements without adding a DOM node.
- **ng-template** is declared but only rendered when something (e.g. `else`) asks for it.
- **Singleton service** uses `providedIn: 'root'`; a component-level `providers` entry gives one instance per component.
- **Custom validator** is a function returning `null` when valid or an error object when invalid.
- **Getters** keep template expressions short and readable.
- **Environments** swap config such as API URLs per build.
- **Error handling** maps technical HTTP errors to user-friendly messages in one place.

### Quick example
```typescript
import { AbstractControl, ValidationErrors } from '@angular/forms';

export function noSpaces(c: AbstractControl): ValidationErrors | null {
  return /\s/.test(c.value ?? '') ? { noSpaces: true } : null;
}
// new FormControl('john doe', noSpaces).errors -> { noSpaces: true }
```

> [!TIP]
> A child route path is relative to its parent. Forgetting the `router-outlet` in the parent is the classic reason child routes show nothing.
<!-- visual:end -->

Here is a detailed guide covering **Basic to Moderate** Angular scenarios. These are concepts you will use frequently in day-to-day development, explained with the "why" and "how."

---

### **1. Nested Routing (Master-Detail Layout)**
**Scenario:** You are building an Admin Dashboard.
*   The URL `/admin` shows a sidebar and a header.
*   The URL `/admin/users` shows the User List *inside* the admin layout.
*   The URL `/admin/settings` shows the Settings *inside* the admin layout.

**Detailed Explanation:**
This requires a "Parent Route" that acts as a shell (layout) and "Child Routes" that render inside a specific placeholder within that shell.

**Step 1: Parent Component (The Shell)**
This component has the static UI (Sidebar) and a `<router-outlet>` for the dynamic content.

```typescript
// admin.component.ts
@Component({
  selector: 'app-admin',
  template: `
    <div class="admin-container">
      <!-- Static Sidebar (Always visible) -->
      <nav class="sidebar">
        <a routerLink="users">Manage Users</a>
        <a routerLink="settings">Settings</a>
      </nav>

      <!-- Dynamic Content Area (Changes based on URL) -->
      <main class="content">
        <router-outlet></router-outlet> 
      </main>
    </div>
  `
})
export class AdminComponent {}
```

**Step 2: Routing Configuration**
Notice the `children` array. The parent path is `admin`, children are `users` and `settings`.

```typescript
// app.routes.ts
import { Routes } from '@angular/router';
import { AdminComponent } from './admin.component';
import { UserListComponent } from './user-list.component';
import { SettingsComponent } from './settings.component';

export const routes: Routes = [
  {
    path: 'admin',
    component: AdminComponent, // Loads the Shell
    children: [ // These load inside the Shell's router-outlet
      { path: 'users', component: UserListComponent },
      { path: 'settings', component: SettingsComponent },
      { path: '', redirectTo: 'users', pathMatch: 'prefix' } // Default child
    ]
  }
];
```

---

### **2. Template Syntax: `ng-container` vs `ng-template` vs `div`**
**Scenario:** You want to display a list or a loading spinner, but using `<div>` wrappers messes up your CSS Grid or Flexbox layout.

**Detailed Explanation:**
*   **`<div>`:** Renders a real DOM element. Can mess up CSS selectors (e.g., `:nth-child`).
*   **`ng-container`:** A "virtual" container. It groups elements but **does not render to the DOM**. Perfect for structural directives like `*ngIf` without adding extra HTML.
*   **`ng-template`:** Defines a template that is **not rendered immediately**. It only renders when explicitly called (e.g., by `*ngIf`'s `else` clause).

**Code Example:**
```html
<!-- SCENARIO 1: Using ng-container to avoid extra DOM nodes -->
<!-- Result in DOM: <p>Hello</p> (No wrapper div) -->
<ng-container *ngIf="isLoggedIn">
  <p>Welcome back!</p>
</ng-container>

<!-- SCENARIO 2: ng-template for "Else" logic -->
<div *ngIf="serverIsUp; else maintenanceMode">
  <p>Server is running fine.</p>
</div>

<!-- This block is invisible unless 'maintenanceMode' is true -->
<ng-template #maintenanceMode>
  <div class="error-banner">
    <h3>Under Maintenance</h3>
    <p>Please check back later.</p>
  </div>
</ng-template>
```

---

### **3. Singleton Services vs. Component-Level Services**
**Scenario:** You have a `ToastService` that shows notifications. You want one instance for the whole app. You also have a `FilterService` that holds filter state for a specific list component; if you have two lists on screen, they shouldn't share filters.

**Detailed Explanation:**
*   **Singleton (App Level):** Provided in `root`. One instance shared by the whole app. Used for global state, API calls, Auth.
*   **Component Level:** Provided in the component's `providers` array. A new instance is created every time that component is initialized. Destroyed when the component is destroyed.

**Code Example:**

**Case A: Global Singleton (Standard)**
```typescript
@Injectable({ providedIn: 'root' }) 
export class AuthService {
  // There is only ONE instance of this class in the browser.
}
```

**Case B: Component Scoped (Isolated State)**
```typescript
@Component({
  selector: 'app-product-list',
  template: `...`,
  providers: [FilterService] // NEW INSTANCE created for THIS component only
})
export class ProductListComponent {
  constructor(private filterService: FilterService) {}
  // If another instance of ProductListComponent exists elsewhere, 
  // it gets a DIFFERENT FilterService instance.
}
```

---

### **4. Custom Validators in Reactive Forms**
**Scenario:** You have a registration form. The standard "required" validation isn't enough. You need to ensure the "Age" field is between 18 and 65.

**Detailed Explanation:**
Validators are functions. They receive a `FormControl` and return `null` if valid, or an error object `{ key: value }` if invalid.

**Validator Function:**
```typescript
// age.validator.ts
import { AbstractControl, ValidationErrors } from '@angular/forms';

export function ageRangeValidator(control: AbstractControl): ValidationErrors | null {
  const age = control.value;
  
  if (age !== null && (isNaN(age) || age < 18 || age > 65)) {
    return { 'ageRange': true, 'requiredAge': '18-65' }; // Return error object
  }
  return null; // Valid
}
```

**Usage in Component:**
```typescript
import { Component } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ageRangeValidator } from './age.validator';

@Component({...})
export class RegisterComponent {
  registerForm = this.fb.group({
    name: ['', Validators.required],
    age: [null, [Validators.required, ageRangeValidator]] // Add custom validator here
  });

  constructor(private fb: FormBuilder) {}
  
  onSubmit() {
    if (this.registerForm.invalid) {
      console.log('Age must be between 18 and 65');
    }
  }
}
```

---

### **5. Getter Properties for Clean Templates**
**Scenario:** You need to access a specific form control in your HTML to check its validity (e.g., `form.get('email').invalid`). Writing this long path repeatedly in HTML is messy and error-prone.

**Detailed Explanation:**
Use a "Getter" in the component class. It acts like a shortcut.

**Component:**
```typescript
export class LoginComponent {
  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  // Create a getter
  get email() {
    return this.loginForm.get('email');
  }
  
  constructor(private fb: FormBuilder) {}
}
```

**Template (Before vs After):**
```html
<!-- MESSY -->
<small *ngIf="loginForm.get('email')?.invalid && loginForm.get('email')?.touched">
  Email is invalid
</small>

<!-- CLEAN (Using Getter) -->
<small *ngIf="email?.invalid && email?.touched">
  Email is invalid
</small>
```

---

### **6. Handling Assets & Environments**
**Scenario:** You have a logo image. It works in development, but when you build for production (`dist` folder), the image breaks because the path changes.

**Detailed Explanation:**
Assets (images, fonts) must be handled correctly.
1.  **Assets Folder:** Put images in `src/assets/`.
2.  **Angular.json:** Angular copies this folder to the build output automatically.
3.  **Pathing:** Always use relative paths from the root.

**Configuration (`angular.json`):**
Angular CLI sets this up by default, but verify it:
```json
"assets": [
  "src/favicon.ico",
  "src/assets"
]
```

**Correct Usage in HTML:**
```html
<!-- GOOD: Starts from assets folder -->
<img src="assets/images/logo.png" alt="Logo">

<!-- BAD: Absolute path dependent on OS/Server root -->
<img src="/src/assets/images/logo.png"> 
```

**Environment Variables:**
Use `environment.ts` files to switch API URLs automatically.

```typescript
// environment.ts (Development)
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000'
};

// environment.prod.ts (Production)
export const environment = {
  production: true,
  apiUrl: 'https://api.myapp.com'
};
```

**Using it in Service:**
```typescript
import { environment } from '../../environments/environment';

@Injectable()
export class ApiService {
  // Angular replaces this with the correct file automatically during build
  private API_URL = environment.apiUrl; 
}
```

---

### **7. HTTP Error Handling: User Friendly Messages**
**Scenario:** An API returns a `404` or `500` error. You want to show a specific message to the user, not just "Http failure response".

**Detailed Explanation:**
We intercept the error, parse the backend message, and return a user-friendly string.

**Service Method:**
```typescript
getUser(id: number): Observable<User> {
  return this.http.get<User>(`${this.apiUrl}/users/${id}`).pipe(
    catchError(this.handleError)
  );
}

private handleError(error: HttpErrorResponse) {
  let errorMessage = 'An unknown error occurred!';
  
  if (error.error instanceof ErrorEvent) {
    // Client-side or network error
    errorMessage = `Error: ${error.error.message}`;
  } else {
    // Backend error
    if (error.status === 404) {
      errorMessage = 'User not found. Please check the ID.';
    } else if (error.status === 403) {
      errorMessage = 'You do not have permission to view this user.';
    } else {
      errorMessage = `Server Error: ${error.message}`;
    }
  }
  
  // Return an observable with a user-facing error message
  return throwError(() => new Error(errorMessage));
}
```
