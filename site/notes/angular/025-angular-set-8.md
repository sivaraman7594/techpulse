<!-- part: Interview Q&A -->
# Angular Set 8
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Advanced app concerns: role-based UI with a custom structural directive, Web Workers, dynamic forms from JSON, XSS protection, micro-frontends and query versus matrix params.

```mermaid
flowchart LR
    A["Set 8"] --> B["Role directive"]
    A --> C["Web Workers"]
    A --> D["Dynamic forms"]
    A --> E["XSS sanitization"]
    A --> F["Micro-frontends"]
    A --> G["Query vs matrix params"]
    F --> H["Module Federation"]
```

### Key points
- **Structural directive**: uses `TemplateRef` and `ViewContainerRef` to show or hide by role.
- **Web Worker**: runs heavy CPU work off the main thread to keep the UI responsive.
- **Dynamic forms**: build controls from a JSON definition.
- **XSS**: Angular sanitizes bindings by default; avoid `bypassSecurityTrust*` and `innerHTML` with raw input.
- **Micro-frontends**: independently deployed apps composed with Module Federation.
- **Query params**: `?a=1` apply to the whole URL; matrix params `;a=1` belong to one path segment.

### Quick example
```typescript
@Directive({ selector: '[appHasRole]', standalone: true })
export class HasRoleDirective {
  private tpl = inject(TemplateRef);
  private vcr = inject(ViewContainerRef);
  private auth = inject(AuthService);
  @Input() set appHasRole(role: string) {
    this.vcr.clear();
    if (this.auth.hasRole(role)) this.vcr.createEmbeddedView(this.tpl);
  }
}
// <button *appHasRole="'admin'">Delete</button> shows only for admins
```

> [!WARNING]
> Hiding UI by role is cosmetic; the API must enforce permissions.
<!-- visual:end -->

Here are distinct, high-level Angular scenarios covering **Security/Permissions**, **CPU Performance**, **Form Complexity**, and **Micro-Frontend Architecture**.

---

### **1. Role-Based UI Control (Custom Structural Directive)**
**Scenario:** You have a "Delete User" button. You want to hide it if the logged-in user is not an 'Admin'. Using `*ngIf="user.role === 'admin'"` everywhere is messy and repetitive.

**Solution:** Create a custom structural directive `*appHasRole`. This cleans up your templates significantly.

**Step 1: Create the Directive**
```typescript
import { Directive, Input, TemplateRef, ViewContainerRef, OnInit } from '@angular/core';
import { AuthService } from './auth.service';

@Directive({
  selector: '[appHasRole]'
})
export class HasRoleDirective implements OnInit {
  // Input allows passing an array of allowed roles: *appHasRole="['admin', 'manager']"
  @Input() appHasRole: string[] = [];

  constructor(
    private templateRef: TemplateRef<any>,
    private viewContainer: ViewContainerRef,
    private authService: AuthService
  ) {}

  ngOnInit() {
    // Check if user role matches any role in the input array
    const hasRole = this.appHasRole.includes(this.authService.getCurrentUserRole());

    if (hasRole) {
      // Create the view (show the element)
      this.viewContainer.createEmbeddedView(this.templateRef);
    } else {
      // Clear the view (hide the element)
      this.viewContainer.clear();
    }
  }
}
```

**Step 2: Usage in Template**
```html
<!-- Only visible to Admins -->
<button *appHasRole="['admin']" (click)="deleteUser()">
  Delete User
</button>

<!-- Visible to Managers and Admins -->
<div *appHasRole="['admin', 'manager']">
  Financial Report Section
</div>
```

---

### **2. Web Workers: Offloading Heavy CPU Tasks**
**Scenario:** Your app allows users to import a CSV file with 50,000 rows. Parsing this in the main thread freezes the browser (UI becomes unresponsive) for 5-10 seconds.

**Solution:** Move the parsing logic to a **Web Worker**. This runs in a separate background thread, keeping the UI smooth.

**Step 1: Create Worker File (`csv.parser.worker.ts`)**
```typescript
// This runs in a separate thread
addEventListener('message', ({ data }) => {
  const csvText = data;
  
  console.log('Worker started parsing...');
  
  // Simulate heavy processing
  const rows = csvText.split('\n'); 
  const jsonData = rows.map(row => {
    // complex parsing logic here...
    return row.split(',');
  });

  // Send result back to main thread
  postMessage(jsonData);
});
```

**Step 2: Component Logic**
```typescript
import { Component } from '@angular/core';

@Component({
  selector: 'app-import',
  template: `<input type="file" (change)="onFileImport($event)">`
})
export class ImportComponent {
  
  onFileImport(event: any) {
    const file = event.target.files[0];
    const reader = new FileReader();
    
    reader.onload = (e) => {
      const csvText = e.target?.result as string;
      
      // 1. Create the worker
      if (typeof Worker !== 'undefined') {
        const worker = new Worker(new URL('./csv.parser.worker', import.meta.url), { type: 'module' });
        
        // 2. Listen for worker response
        worker.onmessage = ({ data }) => {
          console.log('Parsing done!', data);
          // Update UI with data
          worker.terminate(); // Clean up
        };
        
        // 3. Send data to worker
        worker.postMessage(csvText);
      } else {
        // Web Workers are not supported in this environment.
        console.error('Web Workers not supported');
      }
    };
    
    reader.readAsText(file);
  }
}
```

---

### **3. Dynamic Forms (Form Generation from JSON)**
**Scenario:** You are building a "Form Builder" or a CMS. The fields (Name, Age, DOB) are not hardcoded; they come from a database API. The frontend must render the form dynamically.

**Solution:** Iterate over a configuration array to build `FormGroup` and template.

**Service Config:**
```typescript
getFormConfig() {
  return [
    { key: 'firstName', type: 'text', label: 'First Name', required: true },
    { key: 'age', type: 'number', label: 'Age', required: false },
    { key: 'birthDate', type: 'date', label: 'Date of Birth', required: true }
  ];
}
```

**Component:**
```typescript
import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';

@Component({
  selector: 'app-dynamic-form',
  template: `
    <form [formGroup]="form" (ngSubmit)="onSubmit()">
      
      <!-- Iterate over config to render fields -->
      <div *ngFor="let field of fields" class="form-group">
        <label>{{ field.label }}</label>
        
        <!-- Dynamic Control based on type -->
        <input 
          *ngIf="field.type !== 'select'"
          [type]="field.type"
          [formControlName]="field.key"
          class="form-control"
        >
        
        <!-- Error Handling -->
        <small *ngIf="form.get(field.key)?.invalid && form.get(field.key)?.touched" class="error">
          {{ field.label }} is required
        </small>
      </div>

      <button type="submit">Submit</button>
    </form>
  `
})
export class DynamicFormComponent implements OnInit {
  form: FormGroup;
  fields: any[];

  constructor(private fb: FormBuilder, private service: FormConfigService) {}

  ngOnInit() {
    this.fields = this.service.getFormConfig();
    
    // Dynamically build the FormGroup
    const group = {};
    this.fields.forEach(field => {
      group[field.key] = field.required 
        ? this.fb.control('', Validators.required) 
        : this.fb.control('');
    });
    
    this.form = this.fb.group(group);
  }

  onSubmit() {
    if (this.form.valid) {
      console.log(this.form.value);
    }
  }
}
```

---

### **4. Security: Sanitizing User Input (XSS Prevention)**
**Scenario:** A user submits a comment: `<script>alert('Hacked')</script>`. If you display this using `innerHTML`, the script might execute.

**Solution:** Angular automatically sanitizes inputs, but if you need to bypass it (e.g., displaying HTML emails), you must understand `DomSanitizer`.

**The Danger Zone:**
```typescript
// DANGEROUS: This allows script execution if bypassSecurityTrustHtml is used blindly
this.sanitizer.bypassSecurityTrustHtml(userInput); 
```

**Correct Usage (Sanitizing styles/HTML):**
```typescript
import { Component } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

@Component({
  selector: 'app-safe-html',
  template: `<div [innerHTML]="safeHtmlContent"></div>`
})
export class SafeHtmlComponent {
  safeHtmlContent: SafeHtml;

  constructor(private sanitizer: DomSanitizer) {
    const html = '<h1 style="color:red">Safe Title</h1>'; // Assume this comes from API
    
    // Angular default sanitizer strips 'style' attributes for safety.
    // If you TRUST the source, you can bypass. 
    // WARNING: Only use this if the content is 100% trusted (e.g., your own DB).
    this.safeHtmlContent = this.sanitizer.bypassSecurityTrustHtml(html);
  }
}
```

---

### **5. Micro-Frontends Architecture (Module Federation)**
**Scenario:** A massive enterprise app (e.g., a Banking Portal). The "Loans" team works separately from the "Investments" team. You want to deploy them independently but load them in one shell app.

**Solution:** Webpack Module Federation (Angular 14+).

**Concept:**
1.  **Shell App (Host):** The main container with the header/footer.
2.  **Remote App (MFE):** The "Loans" app deployed on a different URL.

**Shell App Config (webpack.config.js):**
```javascript
module.exports = {
  plugins: [
    new ModuleFederationPlugin({
      name: 'shell',
      remotes: {
        // Pointing to the remote MFE entry point
        loans: 'https://loans-app.company.com/remoteEntry.js', 
      },
      shared: { 
        "@angular/core": { singleton: true }, 
        "@angular/common": { singleton: true } 
      }
    })
  ]
};
```

**Loading the Micro-Frontend in Shell:**
```typescript
// app.routes.ts
{
  path: 'loans',
  loadChildren: () => 
    // Loading a module from a completely different deployed app
    import('loans/LoansModule').then(m => m.LoansModule)
}
```

**Benefit:** The "Loans" team can deploy a new version without redeploying the main Shell app.

---

### **6. Advanced Routing: Query Params vs Matrix Params**
**Scenario:** You have a product list with filters.
*   **Query Params:** Global state (e.g., `?sort=asc`). The URL should be shareable.
*   **Matrix Params:** Local to a specific route segment (e.g., `/shop;category=shoes;color=red`). Rarely used, but useful when routing parameters shouldn't affect global browser history or sibling routes.

**Handling Query Params (The Standard Way):**
```typescript
// Navigating with Query Params
this.router.navigate(['/products'], { 
  queryParams: { sort: 'asc', page: 1 } 
});

// URL Result: /products?sort=asc&page=1

// Reading Query Params in Component
constructor(private route: ActivatedRoute) {}

ngOnInit() {
  // Snapshot: Get initial value (good for landing)
  this.sort = this.route.snapshot.queryParamMap.get('sort');

  // Observable: React to changes without reloading component
  this.route.queryParamMap.subscribe(params => {
    this.sort = params.get('sort');
  });
}
```

**Handling Matrix Params (Rare but specific):**
```typescript
// Navigation
this.router.navigate(['/products', { category: 'shoes' }]);

// URL Result: /products;category=shoes
```

**Key difference:** Query params `?` apply to the whole URL. Matrix params `;` apply to a specific segment (e.g., `/products;id=5/details`). This is useful if you have multiple routers outlets loading independent data.
