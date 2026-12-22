<!-- part: Interview Question Banks -->
# Angular Interview Set 25 — DOM, Routing, Directives & Performance by Level
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Another three-level question set: essential syntax, feature development and senior architecture and performance. Use it to check that fundamentals and advanced trade-offs are both covered.

```mermaid
flowchart LR
    L1["Level 1: Essential syntax"] --> L2["Level 2: Feature development"] --> L3["Level 3: Architecture and performance"]
```

### Key points
- **Level 1** is syntax: bindings, directives, pipes and component basics.
- **Level 2** is building features: forms, services, HTTP and routing.
- **Level 3** is design: lazy loading, OnPush, state management, bundle size.
- **Interview habit**: explain why, not only how.
- **Performance basics**: OnPush, trackBy, lazy loading and avoiding heavy template functions.

### Quick example
```typescript
@Component({
  selector: 'app-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (i of items(); track i.id) { <li>{{ i.name }}</li> }`
})
export class List { items = input.required<{ id: number; name: string }[]>(); }
// re-renders only when the items input reference changes
```

> [!TIP]
> Under OnPush, mutating an array in place does not trigger an update; create a new array.
<!-- visual:end -->

Here is another set of Angular topics categorized by difficulty, focusing on **DOM Interaction**, **Routing Strategies**, **Directive Architecture**, and **Performance Tuning**.

---

### **Level 1: Basic (Essential Syntax)**

These are the daily tools you use to build views.

#### **1. Class & Style Binding (The Clean Way)**
**Scenario:** You want to apply a CSS class (`active`) if a user is selected, or change a font color dynamically.
**Concept:** While `[ngClass]` and `[ngStyle]` exist, direct binding syntax is often cleaner for single conditions.

**Code:**
```html
<!-- Class Binding: Add 'active' class if isSelected is true -->
<button [class.active]="isSelected">Click Me</button>

<!-- Style Binding: Set color to 'red' if error is true -->
<p [style.color]="hasError ? 'red' : 'black'">Status Message</p>
```

#### **2. Template Reference Variables (`#var`)**
**Scenario:** You want to access the value of an input field *without* using `ngModel` or a form group. Maybe you just want to pass it to a function when a button is clicked.
**Concept:** The `#` creates a reference to the DOM element within the template.

**Code:**
```html
<input type="text" #usernameInput placeholder="Enter name">

<!-- Pass the entire element to the function -->
<button (click)="saveUser(usernameInput)">Save</button>

<!-- Or access its properties directly -->
<p>You typed: {{ usernameInput.value }}</p>
```

---

### **Level 2: Moderate (Feature Development)**

These concepts are required for building robust, interactive features.

#### **1. `@HostListener` and `@HostBinding` (Directive Logic)**
**Scenario:** You are building a "Click Outside" directive. When a user clicks anywhere outside the current element, you want to close it.
**Concept:** Instead of adding global event listeners manually, use `@HostListener` to listen to events on the host element or the document.

**Code:**
```typescript
import { Directive, ElementRef, HostListener, Output, EventEmitter } from '@angular/core';

@Directive({
  selector: '[appClickOutside]'
})
export class ClickOutsideDirective {
  
  @Output() clickOutside = new EventEmitter<void>();

  // Listen for document:click
  @HostListener('document:click', ['$event.target'])
  public onClick(targetElement: HTMLElement) {
    const clickedInside = this.elementRef.nativeElement.contains(targetElement);
    
    if (!clickedInside) {
      this.clickOutside.emit();
    }
  }

  constructor(private elementRef: ElementRef) {}
}
```

#### **2. Route Resolvers (Pre-fetching Data)**
**Scenario:** You navigate to a "User Details" page. Currently, the page loads empty, shows a spinner, and then populates data. This causes "UI flicker". You want the data to be ready *before* the route activates.
**Concept:** A Resolver is a service that runs before a route finishes navigating.

**Code:**
```typescript
// user.resolver.ts
import { Injectable } from '@angular/core';
import { Resolve, ActivatedRouteSnapshot } from '@angular/router';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class UserResolver implements Resolve<User> {
  constructor(private userService: UserService) {}

  resolve(route: ActivatedRouteSnapshot): Observable<User> {
    const id = route.paramMap.get('id');
    return this.userService.getUser(id); // Route waits for this to complete
  }
}

// app-routing.module.ts
{
  path: 'user/:id',
  component: UserComponent,
  resolve: { userData: UserResolver } // Attach the resolver
}

// user.component.ts
ngOnInit() {
  // Access data synchronously (it is already there!)
  this.user = this.route.snapshot.data['userData'];
}
```

---

### **Level 3: Senior (Architecture & Performance)**

These topics are for optimizing large-scale apps and solving complex framework limitations.

#### **1. Dynamic Component Loading (`ViewContainerRef`)**
**Scenario:** You are building a highly customizable dashboard. The user drags and drops widgets onto the screen. You cannot hardcode these components in the template. You must instantiate them programmatically.
**Concept:** Use `ViewContainerRef` to insert a component dynamically into the DOM at runtime.

**Code:**
```typescript
import { Component, ViewChild, ViewContainerRef, ComponentFactoryResolver, AfterViewInit } from '@angular/core';

@Component({
  template: `<div #container></div>` 
})
export class DashboardComponent implements AfterViewInit {
  @ViewChild('container', { read: ViewContainerRef }) container!: ViewContainerRef;

  constructor(private resolver: ComponentFactoryResolver) {}

  ngAfterViewInit() {
    // 1. Resolve the factory for the component you want to load
    const factory = this.resolver.resolveComponentFactory(ChartComponent);
    
    // 2. Clear the container
    this.container.clear();
    
    // 3. Create the component dynamically
    const componentRef = this.container.createComponent(factory);
    
    // 4. Pass data to the dynamic component instance
    componentRef.instance.chartData = 'Sales Data'; 
  }
}
```

#### **2. Dependency Injection: `@SkipSelf` and `@Optional`**
**Scenario:** You have a nested structure (e.g., a Tab Group). A `TabComponent` needs access to the `TabGroupComponent` service, but it shouldn't look in its *own* injector; it must look in the *parent*.
**Concept:** By default, Angular looks for a provider in the current injector first. `@SkipSelf` tells Angular: "Start looking from the parent upwards."

**Code:**
```typescript
@Component({ ... })
export class TabComponent {
  // If TabGroupService is missing, don't crash (Optional)
  // Don't look inside TabComponent, look at Parent (SkipSelf)
  constructor(
    @Optional() @SkipSelf() private group: TabGroupService
  ) {
    if (group) {
      group.registerTab(this);
    }
  }
}
```

#### **3. `NgZone` and `runOutsideAngular` (High Performance)**
**Scenario:** You are integrating a heavy third-party library (like a Google Map or a Canvas Game) that runs a loop 60 times a second. You do not want Angular to trigger Change Detection on every frame.
**Concept:** Inject `NgZone` to run code *outside* Angular's zone, stopping the framework from checking for updates until you are ready.

**Code:**
```typescript
import { Component, NgZone, AfterViewInit } from '@angular/core';

@Component({ ... })
export class MapComponent implements AfterViewInit {
  constructor(private ngZone: NgZone) {}

  ngAfterViewInit() {
    // Run the heavy external library OUTSIDE Angular Zone
    this.ngZone.runOutsideAngular(() => {
      // This event fires constantly, but does NOT trigger Change Detection
      window.document.addEventListener('mousemove', (e) => {
        // Do heavy calculations...
        
        // ONLY if you need to update the UI, re-enter the zone
        if (e.clientX > 1000) {
          this.ngZone.run(() => {
            this.status = 'Mouse passed 1000px!'; // This triggers CD
          });
        }
      });
    });
  }
}
```

<!-- examples:start -->
## More examples & practice

These examples bring the note's snippets up to current Angular: a full class and style binding sheet, a click-outside directive with `output()`, a functional resolver, dynamic components without the removed factory resolver, a tree that uses `skipSelf`, and an animation loop outside the zone.

### Example 1 — Class and style binding cheat sheet, plus a template reference variable
The note shows one class and one style binding. These are the other forms you meet in real templates.
```html
<!-- one class -->
<button [class.active]="isSelected">Click Me</button>

<!-- several classes from an object (replaces most uses of ngClass) -->
<div [class]="{ card: true, selected: isSelected, 'has-error': hasError }">...</div>

<!-- style with a unit -->
<div [style.width.px]="panelWidth" [style.opacity]="visible ? 1 : 0.3">Panel</div>

<!-- set a CSS variable -->
<div class="theme-box" [style.--accent]="accentColor">Themed</div>

<!-- template reference variable used with an event -->
<input #search type="text" placeholder="Search" (keyup.enter)="find(search.value); search.select()" />
<button (click)="find(search.value)">Go</button>
```
```ts
export class SearchComponent {
  isSelected = true;
  hasError = false;
  panelWidth = 320;
  visible = true;
  accentColor = '#3498db';

  find(term: string) { console.log('Searching for', term); }
}
```
```text
<div class="card selected" style="width: 320px; opacity: 1;">
Pressing Enter in the input logs: Searching for angular
```
**Why it matters:** `[class.x]` and `[style.x.px]` change only that one class or property, so they do not remove other classes and are faster than `ngClass` and `ngStyle`.

### Example 2 — Click-outside directive with `output()`, tested in a dropdown
The note's directive uses `@Output` and a document listener for all instances. This version uses the `output()` function, `host` metadata and a cleaner check.
```ts
import { Directive, ElementRef, inject, output } from '@angular/core';

@Directive({
  selector: '[appClickOutside]',
  standalone: true,
  host: { '(document:click)': 'onDocumentClick($event)' },
})
export class ClickOutsideDirective {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  clickOutside = output<void>();

  onDocumentClick(event: MouseEvent) {
    if (!this.host.nativeElement.contains(event.target as Node)) {
      this.clickOutside.emit();
    }
  }
}

@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [ClickOutsideDirective],
  template: `
    <div class="menu" (appClickOutside)="open.set(false)">
      <button (click)="open.update(o => !o); $event.stopPropagation()">Menu</button>
      @if (open()) {
        <ul><li>Profile</li><li>Sign out</li></ul>
      }
    </div>
  `,
})
export class MenuComponent {
  open = signal(false);
}
```
```text
Click "Menu"            -> list appears
Click inside the list   -> stays open
Click on the page body  -> list closes
```
> [!TIP]
> `$event.stopPropagation()` on the toggle button stops that same click from reaching the document listener and closing the menu right after opening it.

**Why it matters:** one small reusable directive replaces custom document listeners in every dropdown, and `output()` works in templates exactly like `@Output`.

### Example 3 — Functional resolver with redirect on error and route input binding
The note uses the class-based `Resolve`, which is deprecated. Use `ResolveFn`, handle a missing user, and receive the result as an input.
```ts
// user.resolver.ts
import { inject } from '@angular/core';
import { ResolveFn, Router } from '@angular/router';
import { catchError, of, EMPTY } from 'rxjs';

export const userResolver: ResolveFn<User> = (route) => {
  const router = inject(Router);
  const id = Number(route.paramMap.get('id'));

  return inject(UserService).getUser(id).pipe(
    catchError(() => {
      router.navigate(['/not-found']);
      return EMPTY;                       // cancels the navigation
    }),
  );
};

// app.routes.ts
{ path: 'user/:id', component: UserComponent, resolve: { user: userResolver } }

// app.config.ts
provideRouter(routes, withComponentInputBinding())

// user.component.ts - resolved data arrives as an input named "user"
export class UserComponent {
  user = input.required<User>();
}
```
```text
/user/5    -> UserComponent renders immediately with data
/user/999  -> API returns 404 -> redirected to /not-found
```
**Why it matters:** the page never flashes an empty state, and the component does not need `ActivatedRoute` at all.

> [!WARNING]
> Resolvers delay the whole navigation. For slow calls prefer showing the page and a skeleton instead.

### Example 4 — Dynamic widgets without `ComponentFactoryResolver`
`ComponentFactoryResolver` is no longer needed (and is deprecated). `createComponent` takes the class directly, and `setInput` sets inputs safely.
```ts
import { Component, ComponentRef, Type, ViewContainerRef, inject, input, viewChild } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';

@Component({ selector: 'app-chart', standalone: true, template: `<p>Chart: {{ title() }}</p>` })
export class ChartComponent { title = input('Chart'); }

@Component({ selector: 'app-table', standalone: true, template: `<p>Table: {{ title() }}</p>` })
export class TableComponent { title = input('Table'); }

const WIDGETS: Record<string, Type<unknown>> = { chart: ChartComponent, table: TableComponent };

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [NgComponentOutlet],
  template: `
    <button (click)="add('chart', 'Sales')">Add chart</button>
    <button (click)="add('table', 'Orders')">Add table</button>
    <ng-container #host />

    <!-- Declarative alternative -->
    <ng-container *ngComponentOutlet="WIDGETS['chart']; inputs: { title: 'Revenue' }" />
  `,
})
export class DashboardComponent {
  readonly WIDGETS = WIDGETS;
  host = viewChild.required('host', { read: ViewContainerRef });
  private refs: ComponentRef<unknown>[] = [];

  add(kind: string, title: string) {
    const ref = this.host().createComponent(WIDGETS[kind]);
    ref.setInput('title', title);
    this.refs.push(ref);
  }

  removeLast() { this.refs.pop()?.destroy(); }
}
```
```text
Add chart, Add table ->
Chart: Sales
Table: Orders
```
**Why it matters:** a registry object lets you create widgets from saved layout data (`{ kind: 'chart', title: 'Sales' }`) without a hard-coded template.

### Example 5 — `skipSelf` and `optional` in a recursive tree
The note's tab example is hard to run. A tree node is a clear case: each node provides its own service and asks the parent node's instance for its depth.
```ts
import { Component, Injectable, inject, input } from '@angular/core';

@Injectable()
export class NodeContext {
  // look in the PARENT injector only; null for the root node
  private parent = inject(NodeContext, { optional: true, skipSelf: true });
  readonly depth: number = this.parent ? this.parent.depth + 1 : 0;
}

@Component({
  selector: 'app-tree-node',
  standalone: true,
  providers: [NodeContext],               // every node gets its own instance
  template: `
    <div [style.padding-left.px]="ctx.depth * 16">{{ node().name }} (depth {{ ctx.depth }})</div>
    @for (child of node().children ?? []; track child.name) {
      <app-tree-node [node]="child" />
    }
  `,
})
export class TreeNodeComponent {
  node = input.required<{ name: string; children?: any[] }>();
  ctx = inject(NodeContext);
}
```
```text
src (depth 0)
  app (depth 1)
    main.ts (depth 2)
```
> [!IMPORTANT]
> Without `skipSelf`, `inject(NodeContext)` would find the instance that the node itself provides, and the code would read its own field while it is being created.

**Why it matters:** `optional` makes the root case safe, and `skipSelf` gives the "parent chain" behaviour without passing inputs down.

### Example 6 — Canvas animation outside the zone
The note uses `mousemove`. A `requestAnimationFrame` loop is the classic 60 frames per second case.
```ts
import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, inject, signal, viewChild } from '@angular/core';

@Component({
  selector: 'app-game',
  standalone: true,
  template: `<canvas #cv width="400" height="200"></canvas><p>Score: {{ score() }}</p>`,
})
export class GameComponent implements AfterViewInit, OnDestroy {
  private zone = inject(NgZone);
  canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  score = signal(0);
  private raf = 0;
  private x = 0;

  ngAfterViewInit() {
    const ctx = this.canvas().nativeElement.getContext('2d')!;
    this.zone.runOutsideAngular(() => {
      const frame = () => {
        ctx.clearRect(0, 0, 400, 200);
        ctx.fillRect((this.x = (this.x + 2) % 400), 90, 20, 20);   // 60 times per second
        if (this.x === 0) this.zone.run(() => this.score.update(s => s + 1));
        this.raf = requestAnimationFrame(frame);
      };
      frame();
    });
  }

  ngOnDestroy() { cancelAnimationFrame(this.raf); }
}
```
```text
Animation runs at 60 fps, change detection runs once per lap (every 200 frames).
```
**Why it matters:** `requestAnimationFrame` is patched by Zone.js, so inside the zone it would trigger change detection 60 times a second.

### Practice
1. Write the bindings so a `<p>` has class `error` when `hasError` is true and font size 18px.
   **Answer:** `<p [class.error]="hasError" [style.font-size.px]="18">...</p>`
2. How do you read the resolved value `user` in a component that does not use input binding?
   **Answer:** `inject(ActivatedRoute).data` is an observable: `this.route.data.subscribe(d => d['user'])`, or `this.route.snapshot.data['user']`.
3. Which `inject` options correspond to `@Self`, `@SkipSelf`, `@Optional` and `@Host`?
   **Answer:** `inject(Token, { self: true, skipSelf: true, optional: true, host: true })`.
<!-- examples:end -->
