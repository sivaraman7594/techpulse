<!-- part: Modern Angular, State & Architecture -->
# Angular Interview Set 18 — SEO, NgOptimizedImage, Spies & Theming
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Basic vs advanced for SEO tags, images, unit-test mocking, runtime configuration, theming and template patterns. The advanced option usually moves work out of hard-coded files into services, initializers or built-in optimisations.

```mermaid
flowchart TD
    S["App starts"] --> I["App initializer loads config JSON"]
    I --> R["App renders"]
    R --> M["Route sets Title and Meta tags"]
    R --> P["NgOptimizedImage loads images"]
```

### Key points
- **Title and Meta services** set per-page SEO tags dynamically on route change.
- **NgOptimizedImage** (`ngSrc`) enforces width/height, lazy loads and supports priority for the LCP image.
- **Spy mocking** (`jasmine.createSpyObj`) isolates a component from the real service.
- **Environment files** are baked in at build time; an **app initializer** loads config at runtime.
- **CSS variables** let one class switch the whole theme.
- **ngSwitch / containers** replace deeply nested `*ngIf` blocks.

### Quick example
```typescript
const api = jasmine.createSpyObj('UserService', ['getUsers']);
api.getUsers.and.returnValue(of([{ id: 1, name: 'Ann' }]));
TestBed.configureTestingModule({ providers: [{ provide: UserService, useValue: api }] });
// component now receives the fake list; no HTTP call is made
```

> [!TIP]
> Mark only the above-the-fold hero image with `priority`; marking many images defeats the purpose.
<!-- visual:end -->

Here are more advanced topics focusing on **SEO/Performance utilities**, **Testing strategies**, and **Deployment patterns**, moving from basic implementations to professional standards.

---

### **1. SEO & Meta Tags: Basic vs. Advanced (Dynamic SEO)**
**Scenario:** You want your Single Page Application (SPA) to be shareable on social media (Facebook, Twitter, LinkedIn) with correct titles and images.

**Level 1: Basic (Static Index.html)**
*   *Concept:* You hardcode `<title>` and `<meta>` tags in `index.html`.
*   *Limitation:* Every page in your app shows the same title "My App". Google and Social Crawlers cannot see specific product details.

**Level 2: Advanced (Dynamic Meta Service)**
*   *Scenario:* You have a Product Detail page. When the router activates, you update the browser title and meta tags dynamically based on the product data.
*   *Code:*

```typescript
import { Component, OnInit } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser'; // Import services

@Component({ ... })
export class ProductDetailComponent implements OnInit {
  constructor(
    private meta: Meta, 
    private title: Title,
    private route: ActivatedRoute
  ) {}

  ngOnInit() {
    // Assume we fetched product data
    const product = { name: 'Gaming Laptop', description: 'Best laptop for gaming...' };

    // 1. Set the Browser Tab Title
    this.title.setTitle(`${product.name} | MyStore`);

    // 2. Update Meta Tags for SEO and Social Sharing
    this.meta.updateTag({ 
      name: 'description', 
      content: product.description 
    });
    
    // 3. Open Graph (Facebook/LinkedIn)
    this.meta.updateTag({ 
      property: 'og:title', 
      content: product.name 
    });
    
    // 4. Twitter Card
    this.meta.updateTag({ 
      name: 'twitter:card', 
      content: 'summary_large_image' 
    });
  }
}
```

---

### **2. Image Handling: Basic vs. Advanced (NgOptimizedImage)**
**Scenario:** Displaying images in a gallery or product list.

**Level 1: Basic (<img> tag)**
*   *Concept:* Standard HTML image tag.
*   *Problem:* No Lazy Loading (downloads all images immediately), causes Layout Shift (CLS - Cumulative Layout Shift) while loading, and lacks optimization hints.

**Level 2: Advanced (NgOptimizedImage - v15.2+)**
*   *Concept:* A directive that enforces best practices automatically: Lazy Loading, Priority for above-the-fold images, and placeholders.
*   *Code:*

```typescript
// app.config.ts
import { provideImageLoader } from '@angular/common';

export const appConfig: ApplicationConfig = {
  providers: [
    // Optional: Configure CDN base URL
    provideImageLoader('https://my-cdn.com/')
  ]
};
```

```html
<!-- Template -->
<!-- fill: Image adapts to parent container size (Responsive) -->
<!-- priority: Loads immediately (for main banners), disables lazy loading -->
<!-- placeholder: Shows a blurry preview while loading -->

<img 
  ngSrc="products/laptop.jpg" 
  alt="Laptop"
  fill
  priority
  placeholder
/>
```
*Benefit:* Improves Core Web Vitals score significantly (LCP - Largest Contentful Paint).

---

### **3. Unit Testing: Basic (Real Service) vs. Advanced (Mocking with Spy)**
**Scenario:** Testing a Component that calls an API.

**Level 1: Basic (Using Real Service)**
*   *Problem:* Your unit test calls the real backend. This makes tests slow, flaky, and dependent on server status. It’s an Integration Test, not a Unit Test.

**Level 2: Advanced (Mocking with jasmine.createSpyObj)**
*   *Concept:* You create a "Fake" version of the service that returns dummy data instantly. You verify that the method was *called*, not that the server worked.

**Code:**
```typescript
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserComponent } from './user.component';
import { UserService } from './user.service';

describe('UserComponent', () => {
  let component: UserComponent;
  let fixture: ComponentFixture<UserComponent>;
  
  // Create a fake service with spy methods
  const mockUserService = jasmine.createSpyObj('UserService', ['getUsers']);
  
  // Configure the spy to return dummy data
  mockUserService.getUsers.and.returnValue(of([{ id: 1, name: 'Test User' }]));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [UserComponent],
      providers: [
        // Provide the MOCK instead of the REAL service
        { provide: UserService, useValue: mockUserService }
      ]
    }).compileComponents();
    
    fixture = TestBed.createComponent(UserComponent);
    component = fixture.componentInstance;
  });

  it('should load users on init', () => {
    fixture.detectChanges(); // Triggers ngOnInit
    
    // Verify the component has the dummy data
    expect(component.users.length).toBe(1);
    expect(component.users[0].name).toBe('Test User');
    
    // Verify the service method was actually called
    expect(mockUserService.getUsers).toHaveBeenCalled();
  });
});
```

---

### **4. Configuration: Basic (Environment.ts) vs. Advanced (App Initializer)**
**Scenario:** You need an API Key to run the app.

**Level 1: Basic (Compile-time Config)**
*   *Concept:* Use `environment.ts`. You hardcode keys there.
*   *Problem:* You have to **rebuild** the application every time you move from Dev to QA to Prod. This is bad for CI/CD pipelines.

**Level 2: Advanced (Runtime Config with APP_INITIALIZER)**
*   *Concept:* Load a `config.json` file from the server *before* the app starts. You can change the config file on the server without rebuilding the Angular app.

**Code:**
```typescript
// app.config.ts
import { APP_INITIALIZER } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

// 1. The Factory Function
export function loadConfig(http: HttpClient) {
  return () => {
    return firstValueFrom(http.get('/assets/config.json')).then(config => {
      // Store config globally or in a service
      console.log('Config loaded:', config);
      AppConfig.settings = config;
    });
  };
}

// 2. Provider Configuration
export const appConfig: ApplicationConfig = {
  providers: [
    {
      provide: APP_INITIALIZER,
      useFactory: loadConfig,
      deps: [HttpClient],
      multi: true
    }
  ]
};
```

---

### **5. Styling: Basic (CSS Class) vs. Advanced (CSS Variables Theming)**
**Scenario:** Building a "Dark Mode" toggle or a White-Label application (branding changes per client).

**Level 1: Basic (Multiple Stylesheets)**
*   *Concept:* Maintain `light-theme.css` and `dark-theme.css`. Swap `<link>` tags in `index.html`.
*   *Problem:* Hard to maintain. Duplication of styles.

**Level 2: Advanced (CSS Custom Properties)**
*   *Concept:* Define variables in `:root`. Update them via TypeScript when the user toggles themes. The browser repaints instantly.

**SCSS:**
```scss
// styles.scss
:root {
  --primary-bg: #ffffff;
  --text-color: #000000;
}

[data-theme="dark"] {
  --primary-bg: #121212;
  --text-color: #ffffff;
}

body {
  background-color: var(--primary-bg);
  color: var(--text-color);
  transition: background-color 0.3s ease; // Smooth transition
}
```

**TypeScript:**
```typescript
export class ThemeService {
  toggleDarkMode(isDark: boolean) {
    if (isDark) {
      document.body.setAttribute('data-theme', 'dark');
    } else {
      document.body.removeAttribute('data-theme');
    }
  }
}
```

---

### **6. Template Patterns: Basic (Nested Ifs) vs. Advanced (ngSwitch & Containers)**
**Scenario:** Displaying different UI states based on a status code (e.g., 'Active', 'Pending', 'Rejected', 'Archived').

**Level 1: Basic (Nested *ngIf)**
*   *Problem:* The HTML becomes a pyramid of doom (deeply nested tags).
```html
<div *ngIf="status === 'Active'">...</div>
<div *ngIf="status === 'Pending'">...</div>
```

**Level 2: Advanced (ngSwitch)**
*   *Concept:* A switch-case structure for the DOM. Cleaner and more readable.

**Code:**
```html
<div [ngSwitch]="status">
  <app-active-view *ngSwitchCase="'Active'"></app-active-view>
  <app-pending-view *ngSwitchCase="'Pending'"></app-pending-view>
  <app-rejected-view *ngSwitchCase="'Rejected'"></app-rejected-view>
  
  <!-- Default Case -->
  <app-unknown-view *ngSwitchDefault></app-unknown-view>
</div>
```

<!-- examples:start -->
## More examples & practice

These examples extend the note with route-level titles, a responsive `NgOptimizedImage`, a standalone component test, a typed runtime config loaded at startup and a theme service that follows the operating system setting.

### Example 1 — Set page titles from the router instead of in each component
The note sets the title inside `ngOnInit`. Angular can do this from the route definition, and a custom `TitleStrategy` adds a common suffix.
```ts
// app.routes.ts
export const routes: Routes = [
  { path: 'products', title: 'Products', component: ProductListComponent },
  {
    path: 'products/:id',
    // resolver-style title: runs before the page is shown
    title: (route) => inject(ProductService).getName(route.paramMap.get('id')!),
    component: ProductDetailComponent,
  },
];

// app-title.strategy.ts
import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class AppTitleStrategy extends TitleStrategy {
  private title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const pageTitle = this.buildTitle(snapshot);
    this.title.setTitle(pageTitle ? `${pageTitle} | MyStore` : 'MyStore');
  }
}

// app.config.ts
providers: [
  provideRouter(routes),
  { provide: TitleStrategy, useClass: AppTitleStrategy },
]
```
```text
/products          -> tab title: "Products | MyStore"
/products/42       -> tab title: "Gaming Laptop | MyStore"
```
**Why it matters:** titles are defined next to the route, so none of them is forgotten, and screen readers announce each page change.

### Example 2 — Responsive `NgOptimizedImage` with `ngSrcset`
The note shows `fill` and `priority`. In a product grid you also need the browser to choose the right image size.
```html
<!-- Hero image: above the fold, so priority -->
<img ngSrc="banner.jpg" width="1200" height="400" priority alt="Summer sale" />

<!-- Grid images: lazy by default, browser picks size from sizes -->
<ul class="grid">
  @for (p of products; track p.id) {
    <li>
      <img
        [ngSrc]="p.image"
        ngSrcset="320w, 640w, 960w"
        sizes="(max-width: 600px) 100vw, 33vw"
        width="320"
        height="240"
        [alt]="p.name" />
    </li>
  }
</ul>
```
```ts
// app.config.ts - an image loader generates the URLs for 320w, 640w ...
import { provideImgixLoader } from '@angular/common';
providers: [provideImgixLoader('https://my-site.imgix.net/')]
```
> [!IMPORTANT]
> Import `NgOptimizedImage` from `@angular/common` in the component's `imports` array. Without `width` and `height` (or `fill`) Angular logs an error in dev mode.

**Why it matters:** mobile users download the 320w file, not the 960w one, and the explicit size stops layout shift.

### Example 3 — Testing a service with `HttpTestingController` and a standalone component with a spy
The note mocks the service with a spy. Here is the other half: testing the real service without a backend, and a modern standalone component test.
```ts
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

describe('UserService', () => {
  let service: UserService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(UserService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify()); // fails if a request was not expected

  it('requests /api/users with GET', () => {
    service.getUsers().subscribe(users => expect(users.length).toBe(1));

    const req = http.expectOne('/api/users');
    expect(req.request.method).toBe('GET');
    req.flush([{ id: 1, name: 'Ann' }]);
  });

  it('handles a 500 error', () => {
    service.getUsers().subscribe({ error: e => expect(e.status).toBe(500) });
    http.expectOne('/api/users').flush('fail', { status: 500, statusText: 'Server Error' });
  });
});

// Standalone component: imports, not declarations
await TestBed.configureTestingModule({
  imports: [UserComponent],
  providers: [{ provide: UserService, useValue: mockUserService }],
}).compileComponents();
```
**Why it matters:** `HttpTestingController` checks the URL, method and body that you really send, which a spy on the service cannot do.

### Example 4 — Runtime configuration with a typed token and `provideAppInitializer`
The note uses the older `APP_INITIALIZER` and a static `AppConfig.settings`. Since Angular 19 `provideAppInitializer` is the recommended form, and the loaded value can be injected like any service.
```ts
// config.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface RuntimeConfig { apiUrl: string; featureX: boolean; }

@Injectable({ providedIn: 'root' })
export class ConfigService {
  private http = inject(HttpClient);
  private _config!: RuntimeConfig;

  get config(): RuntimeConfig { return this._config; }

  async load(): Promise<void> {
    this._config = await firstValueFrom(this.http.get<RuntimeConfig>('/config.json'));
  }
}

// app.config.ts
import { provideAppInitializer, inject } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(),
    provideAppInitializer(() => inject(ConfigService).load()),
  ],
};
```
```json
{ "apiUrl": "https://qa.myapp.com/api", "featureX": true }
```
**Why it matters:** the same build runs in Dev, QA and Prod. Only `config.json` changes, and the app does not render until it is loaded.

> [!TIP]
> On Angular 15 to 18 use `{ provide: APP_INITIALIZER, useFactory: ..., deps: [...], multi: true }`. It still works in later versions but is deprecated.

### Example 5 — Theme service that follows the operating system and remembers the choice
Extends the note's CSS variable theme: the service decides the first value from `prefers-color-scheme` and stores the user's choice.
```ts
import { Injectable, effect, signal } from '@angular/core';

type Theme = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private static readonly KEY = 'theme';

  readonly theme = signal<Theme>(this.initial());

  constructor() {
    effect(() => {
      const t = this.theme();
      document.documentElement.setAttribute('data-theme', t);
      localStorage.setItem(ThemeService.KEY, t);
    });
  }

  toggle() { this.theme.update(t => (t === 'dark' ? 'light' : 'dark')); }

  private initial(): Theme {
    const saved = localStorage.getItem(ThemeService.KEY) as Theme | null;
    if (saved) return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
}
```
```html
<button (click)="themeService.toggle()">
  Switch to {{ themeService.theme() === 'dark' ? 'light' : 'dark' }} mode
</button>
```
**Why it matters:** first-time visitors with a dark operating system get dark mode, and the user's explicit choice always wins afterwards.

### Practice
1. Replace the note's `[ngSwitch]` status block with the new control flow.
   **Answer:**
   ```html
   @switch (status) {
     @case ('Active')   { <app-active-view /> }
     @case ('Pending')  { <app-pending-view /> }
     @case ('Rejected') { <app-rejected-view /> }
     @default           { <app-unknown-view /> }
   }
   ```
2. Add a Twitter and Open Graph image tag for a product using the `Meta` service, without creating duplicate tags on each navigation.
   **Answer:** use `updateTag`, not `addTag`: `this.meta.updateTag({ property: 'og:image', content: product.imageUrl });` and `this.meta.updateTag({ name: 'twitter:image', content: product.imageUrl });`
3. Why does `afterEach(() => http.verify())` matter?
   **Answer:** it throws if any request was made that the test did not match with `expectOne`, so hidden extra calls are found.
<!-- examples:end -->
