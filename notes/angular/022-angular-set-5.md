<!-- part: Performance, Memory & Change Detection -->
# Angular Interview Set 5 — Route Reuse, Virtual Scrolling, Content Projection & SSR
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Performance and flexibility topics: route reuse, virtual scrolling for large lists, content projection, injection tokens for configuration, server-side rendering and the CDK overlay.

```mermaid
flowchart LR
    A["Set 5"] --> B["Route reuse strategy"]
    A --> C["Virtual scrolling"]
    A --> D["Content projection"]
    A --> E["InjectionToken config"]
    A --> F["SSR"]
    A --> G["CDK Overlay"]
    F --> H["Faster first paint and SEO"]
```

### Key points
- **RouteReuseStrategy**: keep a component alive when navigating away and back.
- **Virtual scrolling**: renders only visible rows, so huge lists stay fast.
- **ng-content**: lets a parent inject markup into a reusable component.
- **InjectionToken**: injects config values that are not classes.
- **SSR**: renders HTML on the server for SEO and faster first paint; hydration then reuses it.
- **CDK Overlay**: floating panels for dropdowns and tooltips.

### Quick example
```html
<cdk-virtual-scroll-viewport itemSize="48" style="height: 400px">
  <div *cdkVirtualFor="let item of items">{{ item.name }}</div>
</cdk-virtual-scroll-viewport>
<!-- 100,000 items, only about 10 DOM rows exist at a time -->
```

> [!TIP]
> Mention that Angular Universal is now part of `@angular/ssr`, with hydration enabled via `provideClientHydration()`.
<!-- visual:end -->

Here are more advanced, high-value Angular topics that address specific enterprise challenges: Route Reuse, Virtual Scrolling for performance, Content Projection for reusable UIs, and Server-Side Rendering (SSR).

---

### **1. Custom Route Reuse Strategy (Don't Reload What You Don't Have To)**
**Scenario:** A user is on a "Product List" page. They scroll down, apply filters, and click on a product to see details. When they click "Back", the standard Angular behavior destroys the List component. The user loses their scroll position and filters.

**Solution:** Implement `RouteReuseStrategy` to cache the component instance.

**File: `custom-reuse.strategy.ts`**
```typescript
import { ActivatedRouteSnapshot, DetachedRouteHandle, RouteReuseStrategy } from '@angular/router';

export class CustomReuseStrategy implements RouteReuseStrategy {
  
  // 1. Store handlers here (Cache)
  private storedRoutes = new Map<string, DetachedRouteHandle>();

  // 2. Decide if we want to detach (store) the route
  shouldDetach(route: ActivatedRouteSnapshot): boolean {
    // Only cache routes that have 'reuse: true' in data
    return route.data['reuse'] === true;
  }

  // 3. Store the component
  store(route: ActivatedRouteSnapshot, handle: DetachedRouteHandle): void {
    const key = this.getRouteKey(route);
    if (handle) {
      this.storedRoutes.set(key, handle);
    }
  }

  // 4. Decide if we want to attach (restore) the route
  shouldAttach(route: ActivatedRouteSnapshot): boolean {
    const key = this.getRouteKey(route);
    return this.storedRoutes.has(key);
  }

  // 5. Retrieve the stored component
  retrieve(route: ActivatedRouteSnapshot): DetachedRouteHandle {
    const key = this.getRouteKey(route);
    return this.storedRoutes.get(key);
  }

  shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    return future.routeConfig === curr.routeConfig;
  }

  private getRouteKey(route: ActivatedRouteSnapshot): string {
    // Create a unique key based on URL
    return route.routeConfig?.path || '';
  }
}
```

**Registration (app.config.ts):**
```typescript
providers: [
  { provide: RouteReuseStrategy, useClass: CustomReuseStrategy }
]
```

**Usage in Routing:**
```typescript
{
  path: 'products',
  component: ProductListComponent,
  data: { reuse: true } // This tells the strategy to cache this route
}
```

---

### **2. Virtual Scrolling (Handling Massive Lists)**
**Scenario:** You have a dropdown or list with 10,000 items (e.g., a list of all cities). Rendering 10,000 DOM nodes crashes the browser and freezes the UI.

**Solution:** Use `@angular/cdk/scrolling`. It only renders the items visible on the screen (+ a small buffer), regardless of list size.

**Setup:**
`ng add @angular/cdk`

**Template:**
```typescript
import { ScrollingModule } from '@angular/cdk/scrolling';

@Component({
  selector: 'app-city-list',
  template: `
    <cdk-virtual-scroll-viewport itemSize="50" class="viewport">
      <div *cdkVirtualFor="let city of cities" class="item">
        {{ city.name }}
      </div>
    </cdk-virtual-scroll-viewport>
  `,
  styles: [`
    .viewport { height: 500px; width: 100%; }
    .item { height: 50px; }
  `]
})
export class CityListComponent {
  cities = Array(10000).fill(0).map((_, i) => ({ name: `City ${i}` }));
}
```
**Note:** `*cdkVirtualFor` replaces `*ngFor`. The `itemSize` is critical for the scrollbar calculation.

---

### **3. Content Projection (Creating Flexible UI Components)**
**Scenario:** You are building a Design System. You need a "Card" component. Sometimes it has a footer, sometimes it has buttons in the header. You don't want to use complex `@Input` flags.

**Solution:** Use `ng-content` (slots) to project HTML from the parent into the child component.

**The Wrapper Component (`app-card`):**
```typescript
@Component({
  selector: 'app-card',
  template: `
    <div class="card">
      <div class="header">
        <ng-content select="[header]"></ng-content> <!-- Slot 1 -->
      </div>
      
      <div class="body">
        <ng-content></ng-content> <!-- Default Slot -->
      </div>
      
      <div class="footer">
        <ng-content select="[footer]"></ng-content> <!-- Slot 2 -->
      </div>
    </div>
  `
})
export class CardComponent {}
```

**Usage in Parent Component:**
```html
<app-card>
  <!-- This goes to the header slot -->
  <h2 header>My Card Title</h2>

  <!-- This goes to the default body -->
  <p>This is the main content.</p>

  <!-- This goes to the footer slot -->
  <button footer>Save</button>
</app-card>
```

---

### **4. Dependency Injection Tokens (Injecting Configuration)**
**Scenario:** You have a generic `LoggerService`. You want to configure the log level (e.g., 'DEBUG' or 'ERROR') differently for the Admin Module vs the User Module, without creating two different service classes.

**Solution:** Use `InjectionToken`.

**Step 1: Define the Token**
```typescript
import { InjectionToken } from '@angular/core';

export const LOG_LEVEL = new InjectionToken<string>('log-level');
```

**Step 2: Provide the Value**
```typescript
// app.config.ts (Global Level)
providers: [
  { provide: LOG_LEVEL, useValue: 'ERROR' }
]

// In a specific Feature Module (Override)
@NgModule({
  providers: [
    { provide: LOG_LEVEL, useValue: 'DEBUG' } 
  ]
})
export class AdminModule {}
```

**Step 3: Inject into Service**
```typescript
@Injectable()
export class LoggerService {
  constructor(@Inject(LOG_LEVEL) private level: string) {}

  log(msg: string) {
    if (this.level === 'DEBUG') {
      console.log(msg);
    }
  }
}
```

---

### **5. Server-Side Rendering (Angular Universal)**
**Scenario:** You build a blog or e-commerce site. You want it to rank on Google. Standard Angular apps render in the browser (Client-Side Rendering), which Google bots often struggle to read (blank page initially).

**Solution:** Angular Universal renders the HTML on the server before sending it to the browser.

**Setup:**
```bash
ng add @nguniversal/express-engine
```

**How it works:**
1.  **Server:** Node.js server executes Angular components, generates HTML, sends it to the client.
2.  **Client:** Browser displays the static HTML immediately (Fast First Paint).
3.  **Hydration:** Angular takes over and makes the page interactive.

**Key Coding Adjustment:**
In SSR, `window`, `document`, and `localStorage` do not exist on the server. You must check the platform.

```typescript
import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

@Injectable({ providedIn: 'root' })
export class StorageService {
  constructor(@Inject(PLATFORM_ID) private platformId: object) {}

  saveToken(token: string) {
    // Only access localStorage if running in the browser
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem('token', token);
    }
  }
}
```

---

### **6. Angular CDK Overlay (Dropdowns/Tooltips)**
**Scenario:** You are building a Custom Select Dropdown or Tooltip. The dropdown is inside a div with `overflow: hidden`. The dropdown gets cut off.

**Solution:** Use the Angular CDK Overlay. It dynamically "lifts" the dropdown out of the DOM hierarchy and positions it globally, preventing clipping issues.

**Conceptual Usage (Simplified):**
```typescript
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';

// Inside Component
constructor(private overlay: Overlay, private viewContainerRef: ViewContainerRef) {}

openDropdown() {
  const positionStrategy = this.overlay.position()
    .flexibleConnectedTo(this.triggerButton) // Reference to the trigger element
    .withPositions([{
      originX: 'start',
      originY: 'bottom',
      overlayX: 'start',
      overlayY: 'top'
    }]);

  const overlayRef = this.overlay.create({
    positionStrategy,
    hasBackdrop: true, // Click outside to close
    backdropClass: 'cdk-overlay-transparent-backdrop'
  });

  // Attach your dynamic content
  const portal = new TemplatePortal(this.dropdownTemplate, this.viewContainerRef);
  overlayRef.attach(portal);
  
  // Handle backdrop click
  overlayRef.backdropClick().subscribe(() => overlayRef.detach());
}
```

<!-- examples:start -->
## More examples & practice

The note explains each topic and shows a first example. These add what you meet next in a real project: loading more data from a virtual list, slot defaults and template slots in content projection, keeping filters without a custom reuse strategy, route-level token overrides, and browser-only code in SSR.

### Example 1 — Virtual scrolling that loads the next page near the end
A list of cities comes from the API in pages of 100. The viewport renders only a few rows, and loads more when the user is within 10 rows of the end.
```ts
import { Component, inject, signal, viewChild } from '@angular/core';
import { CdkVirtualScrollViewport, ScrollingModule } from '@angular/cdk/scrolling';

interface City { id: number; name: string; }

@Component({
  selector: 'app-city-list',
  standalone: true,
  imports: [ScrollingModule],
  template: `
    <cdk-virtual-scroll-viewport itemSize="48" class="viewport" (scrolledIndexChange)="onScroll()">
      <div *cdkVirtualFor="let city of cities(); trackBy: trackById" class="row">
        {{ city.name }}
      </div>
    </cdk-virtual-scroll-viewport>
    @if (loading()) { <p>Loading...</p> }
  `,
  styles: `
    .viewport { height: 480px; }
    .row { height: 48px; }
  `,
})
export class CityListComponent {
  private api = inject(CityApi);
  private viewport = viewChild.required(CdkVirtualScrollViewport);

  cities = signal<City[]>([]);
  loading = signal(false);
  private page = 0;

  constructor() { this.loadMore(); }

  trackById = (_: number, c: City) => c.id;

  onScroll() {
    const end = this.viewport().getRenderedRange().end;
    if (end >= this.cities().length - 10) this.loadMore();
  }

  private loadMore() {
    if (this.loading()) return;
    this.loading.set(true);
    this.api.getPage(this.page++, 100).subscribe(rows => {
      this.cities.update(all => [...all, ...rows]);
      this.loading.set(false);
    });
  }
}
```
```text
Start: 100 cities loaded, about 11 DOM rows exist
Scroll to row 90: next page requested -> 200 cities, still about 11 DOM rows
```
**Why it matters:** both the data and the DOM stay small, and the fixed `itemSize` must match the real row height (48px) or the scrollbar jumps.

### Example 2 — Content projection with default content and `ngProjectAs`
Since Angular 18 an `ng-content` slot can hold fallback content that shows only when the parent projects nothing. `ngProjectAs` lets a wrapper element match a slot.
```ts
@Component({
  selector: 'app-card',
  standalone: true,
  template: `
    <div class="card">
      <header><ng-content select="[header]">Untitled</ng-content></header>
      <section><ng-content /></section>
      <footer><ng-content select="[footer]">
        <button>Close</button>
      </ng-content></footer>
    </div>
  `,
})
export class CardComponent {}
```
```html
<!-- 1. Everything provided -->
<app-card>
  <h2 header>Order 42</h2>
  <p>3 items</p>
  <button footer>Pay</button>
</app-card>

<!-- 2. Only a body: header shows "Untitled", footer shows the Close button -->
<app-card><p>Just some text</p></app-card>

<!-- 3. A conditional header needs a wrapper; ngProjectAs makes it match the [header] slot -->
<app-card>
  <ng-container ngProjectAs="[header]">
    @if (isDraft) { <h2>Draft</h2> }
  </ng-container>
  <p>Body</p>
</app-card>
```
```text
Case 2 renders: header "Untitled", body "Just some text", footer "Close"
```
**Why it matters:** the design system gets sensible defaults, and callers override only what they need.

### Example 3 — A template slot with context (`ngTemplateOutlet`)
`ng-content` projects fixed markup. When the child owns the data (a list) but the parent owns the look of each row, pass a template and let the child supply the row.
```ts
@Component({
  selector: 'app-list',
  standalone: true,
  imports: [NgTemplateOutlet],
  template: `
    <ul>
      @for (item of items(); track $index; let i = $index) {
        <li>
          <ng-container
            [ngTemplateOutlet]="rowTpl() ?? defaultRow"
            [ngTemplateOutletContext]="{ $implicit: item, index: i }" />
        </li>
      }
    </ul>
    <ng-template #defaultRow let-item>{{ item }}</ng-template>
  `,
})
export class ListComponent<T> {
  items = input.required<T[]>();
  rowTpl = contentChild<TemplateRef<unknown>>('row');
}
```
```html
<app-list [items]="users">
  <ng-template #row let-user let-n="index">
    <strong>{{ n + 1 }}.</strong> {{ user.name }} ({{ user.role }})
  </ng-template>
</app-list>
```
```text
1. Ada (admin)
2. Linus (editor)
```
**Why it matters:** this is how Material tables and most component libraries let you customise rows or cells.

### Example 4 — Keep filters and scroll position without a custom `RouteReuseStrategy`
A custom reuse strategy keeps whole component instances alive, which can hold stale data and memory. For a product list, the usual need is only "come back and see the same filters and scroll position". Put the filters in the URL and ask the router to restore scroll.
```ts
// app.config.ts
provideRouter(
  routes,
  withComponentInputBinding(),                                   // query params become inputs
  withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }) // Back restores scroll
);
```
```ts
import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { switchMap } from 'rxjs';

@Component({ selector: 'app-product-list', standalone: true, templateUrl: './product-list.html' })
export class ProductListComponent {
  private router = inject(Router);
  private api = inject(ProductApi);

  // /products?category=shoes&sort=price  ->  category() = 'shoes', sort() = 'price'
  category = input<string>();
  sort = input<string>('name');

  products = toSignal(
    toObservable(computed(() => ({ c: this.category(), s: this.sort() }))).pipe(
      switchMap(({ c, s }) => this.api.list(c, s))
    ),
    { initialValue: [] as Product[] }
  );

  setCategory(category: string) {
    this.router.navigate([], { queryParams: { category }, queryParamsHandling: 'merge' });
  }
}
```
```text
/products                         -> all products
click "shoes"                     -> /products?category=shoes
open a product, press Back        -> /products?category=shoes (same filter, same scroll position)
```
**Why it matters:** the page state is also shareable by link, which a cached component instance cannot give you.

### Example 5 — Override an `InjectionToken` for one route
The note overrides `LOG_LEVEL` in an `AdminModule`. In a standalone app, give the route its own providers.
```ts
export const LOG_LEVEL = new InjectionToken<'DEBUG' | 'ERROR'>('LOG_LEVEL', {
  providedIn: 'root',
  factory: () => 'ERROR',
});

@Injectable({ providedIn: 'root' })
export class LoggerService {
  private level = inject(LOG_LEVEL);

  log(msg: string) {
    if (this.level === 'DEBUG') console.log(msg);
  }
}

// routes
export const routes: Routes = [
  {
    path: 'admin',
    providers: [
      { provide: LOG_LEVEL, useValue: 'DEBUG' },
      LoggerService,                 // a fresh LoggerService for this route tree sees DEBUG
    ],
    loadChildren: () => import('./admin/admin.routes').then(m => m.adminRoutes),
  },
];
```
```text
Inside /admin/*: logger.log('x') prints "x"
Everywhere else: logger.log('x') prints nothing
```
**Why it matters:** the route creates its own environment injector, so the override stays inside that route. Remember to list the service in the same `providers` array, otherwise the root instance (with `ERROR`) is still used.

### Example 6 — Browser-only code with SSR
`localStorage`, `window` and focus calls fail on the server. Prefer `afterNextRender` for code that must touch the DOM, and set page metadata for SEO.
```bash
ng new shop --ssr          # new project with SSR and hydration
ng add @angular/ssr        # add to an existing project
```
```ts
import { afterNextRender, Component, effect, inject, input, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';

@Component({ selector: 'app-product', standalone: true, template: `<h1>{{ product().name }}</h1>` })
export class ProductComponent {
  product = input.required<Product>();
  private title = inject(Title);
  private meta = inject(Meta);
  private platformId = inject(PLATFORM_ID);

  constructor() {
    // runs on the server too: good for SEO tags
    effect(() => {
      this.title.setTitle(this.product().name);
      this.meta.updateTag({ name: 'description', content: this.product().summary });
    });

    // runs only in the browser, after the first render
    afterNextRender(() => {
      const last = localStorage.getItem('lastViewed');
      console.log('last viewed', last);
      localStorage.setItem('lastViewed', String(this.product().id));
    });
  }

  addToWishlist() {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem('wish', String(this.product().id));
    }
  }
}
```
**Why it matters:** search engines get the title and description in the server HTML, and nothing in the component throws `localStorage is not defined` on the server.

> [!TIP]
> `@nguniversal/express-engine` from the note is the old package. Current projects use `@angular/ssr`, and hydration is on with `provideClientHydration()`.

### Practice
1. Add a virtual scroll viewport with `itemSize="60"` to a component that shows a 5,000-item array called `logs`. Which import do you need?
   **Answer:** import `ScrollingModule` (or `CdkVirtualScrollViewport` and `CdkVirtualForOf`) from `@angular/cdk/scrolling`, then `<cdk-virtual-scroll-viewport itemSize="60" style="height: 400px"><div *cdkVirtualFor="let l of logs">{{ l }}</div></cdk-virtual-scroll-viewport>`.
2. A `CardComponent` has one default slot and one `[footer]` slot. Which slot gets `<button footer>Save</button>`, and where does `<p>Hi</p>` go?
   **Answer:** the button goes to the `[footer]` slot (it matches the `select`), and `<p>Hi</p>` goes to the default `<ng-content />`.
3. Create a token `PAGE_SIZE` with default 20 and read it in a service.
   **Answer:**
   ```ts
   export const PAGE_SIZE = new InjectionToken<number>('PAGE_SIZE', { providedIn: 'root', factory: () => 20 });
   // in a service: private pageSize = inject(PAGE_SIZE);
   ```
<!-- examples:end -->
