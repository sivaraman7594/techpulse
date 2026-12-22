<!-- part: Modern Angular, State & Architecture -->
# Angular Interview Set 8 — Role-Based Directives, Web Workers, XSS & Micro-Frontends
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

<!-- examples:start -->
## More examples & practice

The note shows each topic once. These examples make them closer to production: a role directive that reacts when roles change, a Web Worker with a promise wrapper, a typed dynamic form, safe handling of HTML and URLs, and query-parameter state that survives a page refresh.

### Example 1 — A role directive that reacts to changes, plus a route guard
The note's directive checks the role once in `ngOnInit`, so it stays wrong if the user logs out or gets a new role. A signal-based version updates the view by itself. The same rule is also enforced on the route.
```ts
import { Directive, TemplateRef, ViewContainerRef, computed, effect, inject, input, untracked } from '@angular/core';

@Directive({ selector: '[appHasRole]', standalone: true })
export class HasRoleDirective {
  private tpl = inject(TemplateRef);
  private vcr = inject(ViewContainerRef);
  private auth = inject(AuthService);        // exposes roles = signal<string[]>([])

  appHasRole = input.required<string[]>();

  private allowed = computed(() =>
    this.appHasRole().some(r => this.auth.roles().includes(r))
  );

  constructor() {
    effect(() => {
      const show = this.allowed();           // the only tracked value
      untracked(() => {
        this.vcr.clear();
        if (show) this.vcr.createEmbeddedView(this.tpl);
      });
    });
  }
}
```
```html
<button *appHasRole="['admin']" (click)="deleteUser()">Delete user</button>
<section *appHasRole="['admin', 'manager']">Financial report</section>
```
```ts
// the same rule on the route, because hiding a button protects nothing
export const roleGuard = (allowed: string[]): CanMatchFn => () => {
  const auth = inject(AuthService);
  return allowed.some(r => auth.roles().includes(r)) || inject(Router).createUrlTree(['/forbidden']);
};

{ path: 'reports', canMatch: [roleGuard(['admin', 'manager'])], loadComponent: () => import('./reports') }
```
```text
Logged in as manager: "Financial report" visible, "Delete user" hidden
Role changes to admin at runtime: both appear without a reload
```
**Why it matters:** `untracked` stops the view creation from being tracked by the effect, so only a role change re-runs it.

> [!WARNING]
> The directive and the guard only shape the UI. The API must still check the role on every request.

### Example 2 — A Web Worker behind a promise
Wrap the worker in a small service so components just `await` the result. The worker is generated with `ng generate web-worker csv-parser`.
```ts
// csv-parser.worker.ts
/// <reference lib="webworker" />

addEventListener('message', ({ data }: MessageEvent<string>) => {
  const rows = data
    .split('\n')
    .filter(line => line.trim().length > 0)
    .map(line => line.split(','));
  postMessage(rows);
});
```
```ts
// csv.service.ts
@Injectable({ providedIn: 'root' })
export class CsvService {
  parse(text: string): Promise<string[][]> {
    if (typeof Worker === 'undefined') {
      // SSR or old browser: fall back to the main thread
      return Promise.resolve(text.split('\n').filter(Boolean).map(l => l.split(',')));
    }
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./csv-parser.worker', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => { resolve(data); worker.terminate(); };
      worker.onerror = e => { reject(e); worker.terminate(); };
      worker.postMessage(text);
    });
  }
}

// component
async onFile(e: Event) {
  const file = (e.target as HTMLInputElement).files![0];
  this.busy.set(true);
  const rows = await this.csv.parse(await file.text());
  this.rows.set(rows);
  this.busy.set(false);
}
```
```text
50,000-line CSV: the spinner keeps animating while the worker parses
Result: rows.length = 50000
```
**Why it matters:** `file.text()` replaces the older `FileReader` callbacks. This simple split does not handle quoted commas, so use a CSV library inside the worker for real files.

### Example 3 — A typed dynamic form from a JSON description
The note's version builds `FormGroup` from `any`. This version types the config, builds validators from it, and uses `@switch` to render the right input.
```ts
export interface FieldConfig {
  key: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'select';
  required?: boolean;
  min?: number;
  max?: number;
  options?: { value: string; label: string }[];
}

function buildForm(fields: FieldConfig[]) {
  const form = new FormRecord<FormControl<string | number | null>>({});
  for (const f of fields) {
    const validators: ValidatorFn[] = [];
    if (f.required) validators.push(Validators.required);
    if (f.min !== undefined) validators.push(Validators.min(f.min));
    if (f.max !== undefined) validators.push(Validators.max(f.max));
    form.addControl(f.key, new FormControl<string | number | null>(null, validators));
  }
  return form;
}

@Component({
  selector: 'app-dynamic-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    @let f = form();
    <form [formGroup]="f" (ngSubmit)="submit()">
      @for (field of fields(); track field.key) {
        <label>{{ field.label }}
          @switch (field.type) {
            @case ('select') {
              <select [formControlName]="field.key">
                @for (o of field.options; track o.value) { <option [value]="o.value">{{ o.label }}</option> }
              </select>
            }
            @default { <input [type]="field.type" [formControlName]="field.key" /> }
          }
        </label>
        @if (f.controls[field.key].touched && f.controls[field.key].errors; as errs) {
          <small class="error">
            @if (errs['required']) { Required }
            @if (errs['min']) { Minimum is {{ errs['min'].min }} }
            @if (errs['max']) { Maximum is {{ errs['max'].max }} }
          </small>
        }
      }
      <button type="submit" [disabled]="f.invalid">Submit</button>
    </form>
  `,
})
export class DynamicFormComponent {
  fields = input.required<FieldConfig[]>();
  form = computed(() => buildForm(this.fields()));    // rebuilt if the config changes

  submit() { console.log(this.form().getRawValue()); }
}
```
```json
[
  { "key": "firstName", "label": "First name", "type": "text", "required": true },
  { "key": "age", "label": "Age", "type": "number", "min": 18, "max": 65 },
  { "key": "plan", "label": "Plan", "type": "select", "options": [ { "value": "free", "label": "Free" }, { "value": "pro", "label": "Pro" } ] }
]
```
```text
Submit with age = 12  ->  "Minimum is 18" appears and the button is disabled
Submit result: { firstName: 'Ada', age: 30, plan: 'pro' }
```
**Why it matters:** adding a new field type means adding one `@case`, and the form logic is not repeated.

### Example 4 — Angular's HTML sanitizer, and the legitimate bypass
By default `[innerHTML]` removes dangerous parts. A bypass should be limited to a value you build yourself and check.
```ts
@Component({
  selector: 'app-comment',
  standalone: true,
  template: `<div class="comment" [innerHTML]="html()"></div>`,
})
export class CommentComponent {
  html = input.required<string>();
}
// <app-comment [html]="comment" />
```
```text
Input:      Nice post! <img src="x" onerror="alert('hacked')"> <script>steal()</script>
Rendered:   Nice post! <img src="x">
            (onerror and the script tag are removed; Angular logs "sanitizing HTML stripped some content" in dev mode)
```
When you really need a bypass, build the value from a checked piece, never from raw user text:
```ts
@Pipe({ name: 'safeVideoUrl', standalone: true })
export class SafeVideoUrlPipe implements PipeTransform {
  private sanitizer = inject(DomSanitizer);

  transform(videoId: string): SafeResourceUrl {
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      throw new Error('Invalid video id');          // user input never becomes part of the URL unchecked
    }
    return this.sanitizer.bypassSecurityTrustResourceUrl(`https://videos.example.com/embed/${videoId}`);
  }
}
// <iframe [src]="post.videoId | safeVideoUrl"></iframe>
```
**Why it matters:** the host is fixed in code and only a strictly validated id is added, so the bypass cannot be turned into an open redirect or script injection.

> [!WARNING]
> Never pass `bypassSecurityTrustHtml` a value that came from a user, an email body or an API you do not control. If you must show rich text, clean it with a library such as DOMPurify first.

### Example 5 — Filters in query params that survive refresh
Query params are the right place for list filters because they can be bookmarked and shared. Read them as inputs, write them with `merge`.
```ts
// app.config.ts
provideRouter(routes, withComponentInputBinding());

@Component({ selector: 'app-products', standalone: true, imports: [FormsModule], templateUrl: './products.html' })
export class ProductsComponent {
  private router = inject(Router);

  // /products?sort=asc&page=2  ->  sort() = 'asc', page() = '2'
  sort = input<'asc' | 'desc'>('asc');
  page = input(1, { transform: numberAttribute });

  setSort(sort: 'asc' | 'desc') {
    this.router.navigate([], {
      queryParams: { sort, page: 1 },      // reset to page 1 when sorting changes
      queryParamsHandling: 'merge',        // keep other params such as ?q=shoes
      replaceUrl: true,                    // do not add a history entry for every change
    });
  }
}
```
```html
<a routerLink="/products" [queryParams]="{ sort: 'desc', page: 1 }">Newest first</a>
```
```text
Start:               /products?q=shoes
setSort('desc'):     /products?q=shoes&sort=desc&page=1
Refresh the browser: same list, same sort
Matrix form:         /products;category=shoes;color=red   (belongs to the "products" segment only)
```
**Why it matters:** the component has no subscription code, and `numberAttribute` turns the string `'2'` into the number `2`.

### Practice
1. Write the micro-frontend rule of thumb: which Angular packages should be `singleton: true` in Module Federation, and why?
   **Answer:** the framework packages (`@angular/core`, `@angular/common`, `@angular/router`, `rxjs`). Two copies of Angular on one page break dependency injection and change detection, so the shell and the remotes must share one.
2. Change `HasRoleDirective` so an `else` template can be shown to users without the role.
   **Answer:** add a second input `appHasRoleElse = input<TemplateRef<unknown>>()`, and when not allowed call `this.vcr.createEmbeddedView(this.appHasRoleElse()!)` if it is set. Use it as `*appHasRole="['admin']; else noAccess"`.
3. A page is opened at `/products?sort=asc&page=3`. What does `this.route.snapshot.queryParamMap.get('page')` return, and of what type?
   **Answer:** the string `'3'`, not a number. Convert with `Number(...)` or use an input with `numberAttribute`.
<!-- examples:end -->
