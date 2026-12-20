<!-- part: Interview Q&A -->
# Angular set 5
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
