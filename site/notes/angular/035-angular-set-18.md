<!-- part: Interview Q&A -->
# Angular Set 18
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
