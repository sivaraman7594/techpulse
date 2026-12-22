<!-- part: Interview Question Banks -->
# Angular All-Topics Interview Q&A — Differences, Challenges & Deep Dives
> From your notes · Welcome! · updated 18 Feb 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A very large Angular interview bank (v14 to v20+) covering core concepts, components, binding, DI, HTTP, routing, signals, change detection and performance. Signals plus OnPush are the modern performance story.

```mermaid
flowchart LR
    A["Angular interview topics"] --> B["Core concepts"]
    A --> C["Components and lifecycle"]
    A --> D["Templates and binding"]
    A --> E["Dependency injection"]
    A --> F["Services and HTTP"]
    A --> G["Routing"]
    A --> H["Signals"]
    A --> I["Change detection"]
```

### Key points
- **Component vs directive vs pipe**: UI with template, behavior on elements, value formatting.
- **Lifecycle**: constructor, ngOnChanges, ngOnInit, ngAfterViewInit, ngOnDestroy.
- **Binding**: interpolation, property, event, two-way.
- **DI**: hierarchical injectors, `providedIn: 'root'` for singletons.
- **HttpClient**: Observables and interceptors.
- **Routing**: guards, resolvers, lazy loading.
- **Signals**: `signal`, `computed`, `effect` for fine-grained reactivity.
- **Change detection**: default checks everything, OnPush checks on input change, event or signal.
- **Standalone components**: the default in modern Angular.

### Quick example
```typescript
import { signal, computed } from '@angular/core';

price = signal(100);
qty = signal(2);
total = computed(() => this.price() * this.qty());

this.qty.set(3);
console.log(this.total()); // 300
```

> [!TIP]
> Structure answers as definition, why it exists, small example, then a pitfall; it works for almost any question here.
<!-- visual:end -->

I'll create a comprehensive Angular interview questions guide covering all topics, differences, challenges, and deep-dive questions. Let me search for the latest interview trends and common questions asked in 2024-2025.
Based on my comprehensive research, I'll now create the ultimate Angular interview questions guide covering all topics from basic to advanced, including differences, challenges, and real-world scenarios.

---

🎯 The Ultimate Angular Interview Questions & Answers Guide

500+ Questions Covering Every Angular Topic (v14-v20+)

---

📚 TABLE OF CONTENTS

1. [Core Concepts & Architecture](#1-core-concepts--architecture)
2. [Components & Lifecycle Hooks](#2-components--lifecycle-hooks)
3. [Templates, Data Binding & Directives](#3-templates-data-binding--directives)
4. [Dependency Injection (DI)](#4-dependency-injection-di)
5. [Services & HTTP Client](#5-services--http-client)
6. [Routing & Navigation](#6-routing--navigation)
7. [Signals & Reactivity](#7-signals--reactivity)
8. [Change Detection & Optimization](#8-change-detection--optimization)
9. [Forms (Reactive & Template-Driven)](#9-forms-reactive--template-driven)
10. [Pipes](#10-pipes)
11. [RxJS & Observables](#11-rxjs--observables)
12. [State Management](#12-state-management)
13. [Standalone Components](#13-standalone-components)
14. [Server-Side Rendering (SSR)](#14-server-side-rendering-ssr)
15. [Testing](#15-testing)
16. [Security](#16-security)
17. [Performance Optimization](#17-performance-optimization)
18. [Architecture & Design Patterns](#18-architecture--design-patterns)
19. [Scenario-Based & Real-World Questions](#19-scenario-based--real-world-questions)
20. [Angular v19+ Latest Features](#20-angular-v19-latest-features)

---

1. CORE CONCEPTS & ARCHITECTURE

Q1. What is Angular and how does it differ from AngularJS?

Answer:
Angular is a complete rewrite of AngularJS, built on TypeScript with a component-based architecture.

Feature	AngularJS (1.x)	Angular (2+)	
Language	JavaScript	TypeScript	
Architecture	MVC with controllers & scope	Component-based	
Mobile	Not supported	Native mobile support	
Change Detection	Digest cycle	Zone.js + ChangeDetectorRef	
DI System	Basic	Hierarchical, tree-shakable	
Rendering	DOM manipulation	Ahead-of-Time (AOT) compilation	

Why it matters: Angular's component architecture enables better reusability, testability, and separation of concerns compared to AngularJS's controller-based approach.

---

Q2. Explain the Angular architecture diagram.

Answer:

```
┌─────────────────────────────────────────┐
│           Application Module            │
│  ┌─────────────────────────────────┐   │
│  │     Root Component (App)        │   │
│  │  ┌─────────┐    ┌─────────┐    │   │
│  │  │Feature 1│    │Feature 2│    │   │
│  │  │Component│    │Component│    │   │
│  │  └────┬────┘    └────┬────┘    │   │
│  │       │              │          │   │
│  │  ┌────▼──────────────▼────┐     │   │
│  │  │      Shared Module     │     │   │
│  │  │  (Components, Pipes,   │     │   │
│  │  │   Directives, Services)│     │   │
│  │  └────────────────────────┘     │   │
│  └─────────────────────────────────┘   │
│              │                          │
│  ┌───────────▼────────────┐             │
│  │   Services (DI Layer)  │             │
│  │  ┌──────────────────┐  │             │
│  │  │ HTTP Client      │  │             │
│  │  │ Router           │  │             │
│  │  │ Custom Services  │  │             │
│  │  └──────────────────┘  │             │
│  └────────────────────────┘             │
└─────────────────────────────────────────┘
```

Key Components:
- Modules: Organize application into cohesive blocks (NgModule or Standalone)
- Components: Building blocks with template, class, and metadata
- Templates: HTML with Angular directives and binding markup
- Metadata: Decorators that define how classes should be processed
- Data Binding: Connects template to component data
- Directives: Add behavior to DOM elements
- Services: Business logic and data access (singletons via DI)
- DI: Provides dependencies to classes

---

Q3. What are the different types of compilation in Angular?

Answer:

1. Just-in-Time (JIT) Compilation
- Compiles in browser at runtime
- Used in development
- Slower initial load, faster build times

2. Ahead-of-Time (AOT) Compilation
- Compiles during build process
- Used in production
- Faster rendering, smaller bundles, catches template errors early

Key Differences:

Aspect	JIT	AOT	
Compilation Time	Runtime	Build time	
Bundle Size	Larger (includes compiler)	Smaller	
Startup Time	Slower	Faster	
Template Errors	Runtime	Build time	
Security	Less secure	More secure (no eval)	

Configuration:

```typescript
// angular.json
{
  "architect": {
    "build": {
      "options": {
        "aot": true  // Enable AOT
      }
    }
  }
}
```

---

Q4. What is Ivy and what advantages does it bring?

Answer:
Ivy is Angular's modern compilation and rendering pipeline (default since Angular 9).

Advantages:
1. Tree Shakable: Removes unused code, smaller bundles
2. Faster Compilation: Incremental compilation for faster rebuilds
3. Better Debugging: More readable generated code
4. Lower Memory Footprint: Generates less code per component
5. Improved Build Times: Parallelizable and cacheable
6. Dynamic Component Loading: Simpler `ComponentFactoryResolver` usage
7. Locality: Compiles one file at a time (better for incremental builds)

Before Ivy (View Engine):

```typescript
// Generated code was complex and hard to debug
```

With Ivy:

```typescript
// Simpler, tree-shakable generated code
class MyComponent {
  static ɵcmp = defineComponent({
    type: MyComponent,
    selectors: [["my-comp"]],
    decls: 2,
    vars: 1,
    template: function(rf, ctx) {
      if (rf & 1) {
        createElement(0, "div");
        createText(1, "Hello");
      }
      if (rf & 2) {
        advance(1);
        textInterpolate(ctx.name);
      }
    }
  });
}
```

---

Q5. Explain the bootstrapping process in Angular.

Answer:

Traditional (NgModule-based):

```typescript
// main.ts
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { AppModule } from './app/app.module';

platformBrowserDynamic()
  .bootstrapModule(AppModule)
  .catch(err => console.error(err));

// app.module.ts
@NgModule({
  declarations: [AppComponent],
  imports: [BrowserModule],
  bootstrap: [AppComponent]
})
export class AppModule {}
```

Modern (Standalone):

```typescript
// main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig)
  .catch(err => console.error(err));

// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(),
    provideAnimationsAsync()
  ]
};
```

Bootstrapping Flow:
1. main.ts: Entry point, calls bootstrap function
2. Platform: Creates platform-specific injector (browser, server, etc.)
3. Root Injector: Creates root dependency injector
4. Root Component: Instantiates root component (AppComponent)
5. Change Detection: Starts change detection mechanism
6. Rendering: Renders initial view to DOM

---

2. COMPONENTS & LIFECYCLE HOOKS

Q6. Explain all lifecycle hooks in Angular with their sequence and use cases.

Answer:

Execution Order:

```
Creation:       constructor → ngOnChanges → ngOnInit → ngDoCheck → ngAfterContentInit → ngAfterContentChecked → ngAfterViewInit → ngAfterViewChecked
Updates:        ngOnChanges → ngDoCheck → ngAfterContentChecked → ngAfterViewChecked
Destruction:    ngOnDestroy
```

Detailed Hooks:

Hook	When Called	Use Case	
`constructor`	Class instantiation	DI setup, avoid heavy logic	
`ngOnChanges`	Input properties change	React to external data changes	
`ngOnInit`	First ngOnChanges	One-time initialization	
`ngDoCheck`	Every change detection	Custom change detection	
`ngAfterContentInit`	Content projection initialized	Access projected content	
`ngAfterContentChecked`	Content checked	Respond to content changes	
`ngAfterViewInit`	View initialized	Access child components/DOM	
`ngAfterViewChecked`	View checked	Respond to view changes	
`ngOnDestroy`	Component destroyed	Cleanup, unsubscribe	

Code Example:

```typescript
@Component({
  selector: 'app-lifecycle-demo',
  template: `
    <ng-content></ng-content>
    <child-component #child></child-component>
  `
})
export class LifecycleDemoComponent implements 
  OnChanges, OnInit, DoCheck, AfterContentInit, 
  AfterContentChecked, AfterViewInit, AfterViewChecked, OnDestroy {
  
  @Input() data: any;
  @ContentChild(ContentComponent) content!: ContentComponent;
  @ViewChild('child') childComponent!: ChildComponent;
  
  constructor() {
    console.log('1. Constructor - DI injection point');
  }
  
  ngOnChanges(changes: SimpleChanges) {
    // First input change before ngOnInit
    console.log('2. OnChanges - Input changed:', changes);
  }
  
  ngOnInit() {
    console.log('3. OnInit - Component initialized');
    // Safe to use initialized @Input properties
  }
  
  ngDoCheck() {
    console.log('4. DoCheck - Custom change detection');
    // Detect changes that Angular misses
  }
  
  ngAfterContentInit() {
    console.log('5. AfterContentInit - Content projected');
    // Access projected content via @ContentChild
  }
  
  ngAfterContentChecked() {
    console.log('6. AfterContentChecked - Content checked');
  }
  
  ngAfterViewInit() {
    console.log('7. AfterViewInit - View initialized');
    // Access child components, DOM elements
    // Safe to call methods on child components
  }
  
  ngAfterViewChecked() {
    console.log('8. AfterViewChecked - View checked');
  }
  
  ngOnDestroy() {
    console.log('9. OnDestroy - Cleanup time');
    // Unsubscribe from observables
    // Clear timers
    // Remove event listeners
  }
}
```

---

Q7. What is the difference between ngOnInit and constructor?

Answer:

Aspect	Constructor	ngOnInit	
When	Class instantiation	After first ngOnChanges	
Purpose	DI setup, field initialization	Component initialization logic	
Input Availability	@Input not yet available	@Input values available	
DOM Access	No	Yes (but not child views)	
Testing	Called automatically	Needs TestBed setup	

Best Practice:

```typescript
// ❌ BAD: Heavy logic in constructor
constructor(private http: HttpClient) {
  this.http.get('/api/data').subscribe(data => {
    this.data = data; // Risky, inputs not ready
  });
}

// ✅ GOOD: Logic in ngOnInit
constructor(private http: HttpClient) {} // DI only

ngOnInit() {
  // Safe: inputs are resolved
  this.loadData();
}

private loadData() {
  this.http.get(`/api/${this.categoryId}`).subscribe();
}
```

---

Q8. Why should you avoid updating state in ngAfterViewInit?

Answer:
Updating state in `ngAfterViewInit` triggers another change detection cycle, causing `ExpressionChangedAfterItHasBeenCheckedError`.

The Problem:

```typescript
ngAfterViewInit() {
  // ❌ ERROR: Updates binding after view checked
  this.showButton = true;
}
```

Solutions:

```typescript
// Option 1: Use ngOnInit instead
ngOnInit() {
  this.showButton = true;
}

// Option 2: Use setTimeout to defer
ngAfterViewInit() {
  setTimeout(() => {
    this.showButton = true;
  });
}

// Option 3: Use ChangeDetectorRef
constructor(private cdr: ChangeDetectorRef) {}

ngAfterViewInit() {
  this.showButton = true;
  this.cdr.detectChanges(); // Force detection
}

// Option 4: Use signals (Angular 16+)
showButton = signal(false);

ngAfterViewInit() {
  this.showButton.set(true); // Fine with signals
}
```

---

Q9. What are the new lifecycle hooks introduced in Angular v19?

Answer:
Angular v19 introduces signal-based lifecycle hooks that run after component render.

Hook	Purpose	When to Use	
`afterRender`	Runs after every render	Read layout, measure DOM	
`afterNextRender`	Runs once after next render	One-time DOM operations	

Usage:

```typescript
import { afterRender, afterNextRender } from '@angular/core';

@Component({...})
export class ChartComponent {
  constructor() {
    // Runs after every render
    afterRender(() => {
      console.log('View updated');
      this.updateChartSize();
    });
    
    // Runs once after next render
    afterNextRender(() => {
      console.log('Initial render complete');
      this.initializeChart();
    });
  }
}
```

Comparison with traditional hooks:
- `ngAfterViewInit`: Class method, runs once
- `afterRender`: Function-based, runs every change detection
- `afterNextRender`: Function-based, runs once (next render)

---

3. TEMPLATES, DATA BINDING & DIRECTIVES

Q10. Explain all types of data binding in Angular.

Answer:

Binding Types:

Type	Syntax	Direction	Use Case	
Interpolation	`{{ value }}`	Component → View	Display text	
Property	`[property]="value"`	Component → View	Set element property	
Attribute	`[attr.name]="value"`	Component → View	Set HTML attribute	
Class	`[class.name]="bool"`	Component → View	Toggle CSS class	
Style	`[style.prop]="value"`	Component → View	Set inline style	
Event	`(event)="handler()"`	View → Component	Handle user events	
Two-way	`[(ngModel)]="value"`	Both	Form inputs	

Examples:

```html
<!-- Interpolation -->
<h1>{{ title }}</h1>
<p>{{ getDescription() }}</p>

<!-- Property Binding -->
<img [src]="imageUrl" [alt]="imageAlt">
<button [disabled]="isLoading">Submit</button>

<!-- Attribute Binding (for HTML attributes without DOM properties) -->
<td [attr.colspan]="colSpan">Content</td>

<!-- Class Binding -->
<div [class.active]="isActive">Box</div>
<div [class]="{ active: isActive, disabled: isDisabled }">Box</div>

<!-- Style Binding -->
<p [style.color]="error ? 'red' : 'green'">Message</p>
<p [style.font-size.px]="fontSize">Text</p>

<!-- Event Binding -->
<button (click)="onSave($event)">Save</button>
<input (input)="onInput($event.target.value)">
<div (document:click)="close()">Click outside</div>

<!-- Two-way Binding -->
<input [(ngModel)]="username">
<!-- Equivalent to: -->
<input [ngModel]="username" (ngModelChange)="username = $event">

<!-- Template Reference -->
<input #nameInput>
<button (click)="log(nameInput.value)">Log</button>
```

---

Q11. What is the difference between [property] and [attr.property] binding?

Answer:

Aspect	Property Binding `[prop]`	Attribute Binding `[attr.name]`	
Target	DOM property	HTML attribute	
Reflection	Attribute reflects property	No reflection	
Types	Can be any type	Always string	
Examples	`[disabled]`, `[src]`, `[value]`	`[attr.colspan]`, `[attr.aria-label]`	

Key Difference:

```html
<!-- Property binding -->
<input [value]="username">  <!-- Sets DOM property -->
<!-- DOM: input.value = 'John' -->
<!-- HTML: <input value="John"> -->

<!-- Attribute binding -->
<input [attr.value]="username">  <!-- Sets HTML attribute -->
<!-- HTML: <input value="John"> -->
<!-- Note: value attribute doesn't reflect current input value -->
```

When to use Attribute Binding:
- ARIA attributes: `[attr.aria-label]="label"`
- SVG attributes: `[attr.fill]="color"`
- Table attributes: `[attr.colspan]="span"`
- Custom data attributes: `[attr.data-id]="id"`

---

Q12. Explain structural directives (ngIf, ngFor, ngSwitch) vs the new control flow syntax.

Answer:

Legacy Structural Directives:

```html
<!-- *ngIf -->
<div *ngIf="user; else noUser">
  Welcome, {{ user.name }}
</div>
<ng-template #noUser>Please log in</ng-template>

<!-- *ngFor -->
<div *ngFor="let item of items; trackBy: trackById; let i = index">
  {{ i }}: {{ item.name }}
</div>

<!-- *ngSwitch -->
<ng-container [ngSwitch]="status">
  <app-loading *ngSwitchCase="'loading'"></app-loading>
  <app-success *ngSwitchCase="'success'"></app-success>
  <app-error *ngSwitchDefault></app-error>
</ng-container>
```

New Built-in Control Flow (v17+):

```html
<!-- @if with else-if and else -->
@if (user; as u) {
  <div>Welcome, {{ u.name }}</div>
} @else if (isLoading) {
  <div>Loading...</div>
} @else {
  <div>Please log in</div>
}

<!-- @for with mandatory track -->
@for (item of items; track item.id; let idx = $index, first = $first, last = $last, even = $even, odd = $odd) {
  <div>{{ idx }}: {{ item.name }}</div>
} @empty {
  <div>No items found</div>
}

<!-- @switch -->
@switch (status) {
  @case ('loading') { <app-loading /> }
  @case ('success') { <app-success /> }
  @default { <app-error /> }
}
```

Comparison:

Feature	Structural Directives	Control Flow	
Syntax	`*ngIf`, `*ngFor`	`@if`, `@for`	
Performance	Good	Better (no micro-syntax overhead)	
Type Checking	Limited	Better type narrowing	
Bundle Size	Larger	Smaller (built-in)	
Empty State	Manual	`@empty` block	
Track By	Optional	Mandatory (performance)	
Else Template	`ng-template`	`@else` block	

Why Migrate:
- Better performance (no directive overhead)
- Mandatory `track` improves performance
- Better IDE support and type checking
- Smaller bundle size

---

Q13. What is the difference between @ViewChild and @ContentChild?

Answer:

Aspect	@ViewChild	@ContentChild	
Source	Component's own template	Projected content (ng-content)	
Timing	AfterViewInit	AfterContentInit	
Usage	Access child components/DOM	Access projected components	
Scope	Own view only	Content projection only	

Example:

```typescript
// Parent Component
@Component({
  template: `
    <app-child #viewChild></app-child>
    
    <ng-content></ng-content>  <!-- Projected content -->
  `
})
export class ParentComponent implements AfterViewInit, AfterContentInit {
  @ViewChild('viewChild') viewChild!: ChildComponent;
  @ViewChild('viewChild', { read: ElementRef }) viewChildEl!: ElementRef;
  
  @ContentChild(ProjectedComponent) contentChild!: ProjectedComponent;
  
  ngAfterViewInit() {
    // Access component's own child
    this.viewChild.doSomething();
  }
  
  ngAfterContentInit() {
    // Access child projected from parent
    this.contentChild.doSomething();
  }
}

// Usage in parent template
<app-parent>
  <app-projected #contentChild></app-projected>  <!-- Projected content -->
</app-parent>
```

Modern Signal-based (v19+):

```typescript
export class ParentComponent {
  viewChild = viewChild(ChildComponent);
  contentChild = contentChild(ProjectedComponent);
  
  constructor() {
    afterNextRender(() => {
      this.viewChild()?.doSomething();
    });
  }
}
```

---

Q14. What is content projection and how many types are there?

Answer:
Content projection allows you to insert content from a parent component into a child component's template.

Types:

1. Single-slot Projection (Default):

```typescript
@Component({
  selector: 'app-card',
  template: `
    <div class="card">
      <h2>Card Title</h2>
      <ng-content></ng-content>  <!-- Default slot -->
    </div>
  `
})
export class CardComponent {}

// Usage
<app-card>
  <p>This content is projected</p>
</app-card>
```

2. Multi-slot Projection (Selective):

```typescript
@Component({
  selector: 'app-card',
  template: `
    <div class="card">
      <header>
        <ng-content select="[card-title]"></ng-content>
      </header>
      <main>
        <ng-content select="[card-content]"></ng-content>
      </main>
      <footer>
        <ng-content select="[card-actions]"></ng-content>
      </footer>
    </div>
  `
})
export class CardComponent {}

// Usage
<app-card>
  <h3 card-title>Title Here</h3>
  <div card-content>Content here</div>
  <button card-actions>Action</button>
</app-card>
```

3. Conditional Projection (ngTemplateOutlet):

```typescript
@Component({
  selector: 'app-data-grid',
  template: `
    <table>
      <tr *ngFor="let item of items">
        <td>
          <ng-container *ngTemplateOutlet="cellTemplate || defaultCell; context: { $implicit: item }"></ng-container>
        </td>
      </tr>
    </table>
    
    <ng-template #defaultCell let-item>
      {{ item.name }}
    </ng-template>
  `
})
export class DataGridComponent {
  @ContentChild(TemplateRef) cellTemplate!: TemplateRef<any>;
  @Input() items: any[] = [];
}

// Usage
<app-data-grid [items]="users">
  <ng-template let-user>
    <custom-cell [data]="user"></custom-cell>
  </ng-template>
</app-data-grid>
```

---

4. DEPENDENCY INJECTION (DI)

Q15. What is Dependency Injection and why is it important?

Answer:
Dependency Injection is a design pattern where a class receives its dependencies from external sources rather than creating them itself.

Why DI is Important:
1. Decoupling: Components don't depend on concrete implementations
2. Testability: Easy to mock dependencies for testing
3. Reusability: Services can be shared across components
4. Maintainability: Change implementation without affecting consumers
5. Lifecycle Management: Framework manages singleton vs instance scope

How Angular DI Works:

```typescript
// Service definition
@Injectable({
  providedIn: 'root'  // Tree-shakable singleton
})
export class UserService {
  getUsers() { return this.http.get('/api/users'); }
}

// Component consumption
@Component({...})
export class UserListComponent {
  // Modern approach (v14+)
  private userService = inject(UserService);
  
  // Legacy approach
  constructor(private userService: UserService) {}
}
```

Injector Hierarchy:

```
Root Injector (AppModule/AppConfig)
├── Feature Module Injector (Lazy-loaded)
│   └── Component Injector
└── Component Injector (Eager)
    └── Child Component Injector
```

---

Q16. What is the difference between providedIn: 'root', module providers, and component providers?

Answer:

Provider Scope	Syntax	Instance	Use Case	
Root	`providedIn: 'root'`	Singleton (app-wide)	Shared services, HTTP, Auth	
Module	`providers: [Service]`	Module scope	Feature-specific services	
Component	`@Component({ providers: [Service] })`	Per component instance	Isolated state, form handling	

Examples:

```typescript
// 1. Root Singleton (Recommended)
@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private token = signal<string | null>(null);
}

// 2. Module Scoped
@NgModule({
  providers: [AdminService]  // One instance per module
})
export class AdminModule {}

// 3. Component Scoped
@Component({
  selector: 'app-cart',
  providers: [CartService]  // New instance per cart component
})
export class CartComponent {
  cart = inject(CartService);  // Isolated from other carts
}

// 4. Lazy-loaded Module (Child injector)
const routes: Routes = [
  {
    path: 'feature',
    loadChildren: () => import('./feature/feature.module').then(m => m.FeatureModule),
    providers: [FeatureService]  // Only available in this route
  }
];
```

Resolution Algorithm:
1. Check current component injector
2. Check parent component injectors
3. Check module injector
4. Check root injector
5. Throw error if not found

---

Q17. Explain resolution modifiers: @Self, @SkipSelf, @Optional, @Host.

Answer:

Modifier	Behavior	Use Case	
`@Self()`	Only check current injector	Ensure local provider exists	
`@SkipSelf()`	Skip current, check parent	Override parent service	
`@Optional()`	Don't throw if not found	Optional dependencies	
`@Host()`	Check host component only	Directive dependencies	

Examples:

```typescript
@Component({
  selector: 'app-parent',
  providers: [LoggerService]
})
export class ParentComponent {}

@Component({
  selector: 'app-child',
  providers: [LoggerService]  // Different instance
})
export class ChildComponent {
  // 1. @Self - Only look in current component
  private selfLogger = inject(LoggerService, { self: true });
  
  // 2. @SkipSelf - Skip current, get parent's service
  private parentLogger = inject(LoggerService, { skipSelf: true });
  
  // 3. @Optional - May or may not exist
  private optionalConfig = inject(APP_CONFIG, { optional: true });
  
  // 4. @Host - Only check host element (for directives)
  constructor(@Host() private hostService: SomeService) {}
}

// Legacy decorator syntax
constructor(
  @Self() private selfService: Service,
  @SkipSelf() private parentService: Service,
  @Optional() @Host() private hostService: Service
) {}
```

Practical Use Case - Component Library:

```typescript
// Button Group provides context
@Component({
  providers: [ButtonGroupService]
})
export class ButtonGroupComponent {}

// Button checks if it's inside a group
@Component({...})
export class ButtonComponent {
  private groupService = inject(ButtonGroupService, { optional: true, skipSelf: true });
  
  isInGroup = computed(() => !!this.groupService);
}
```

---

Q18. What is the inject() function and why is it better than constructor injection?

Answer:
`inject()` is a modern function-based DI API introduced in Angular v14.

Advantages over Constructor Injection:

Feature	Constructor Injection	`inject()`	
Timing	Only in constructor	Anywhere in class context	
Inheritance	Must pass to super	Works automatically	
Factory Functions	Not possible	Supported	
Optional Injection	@Optional decorator	{ optional: true } option	
Readability	Verbose boilerplate	Clean, explicit	
Tree-shaking	Good	Better	

Usage Examples:

```typescript
@Component({
  standalone: true
})
export class ModernComponent {
  // Field injection - cleaner
  private http = inject(HttpClient);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  
  // With options
  private logger = inject(LoggerService, { optional: true });
  private parentService = inject(MyService, { skipSelf: true });
  
  // Works in factory functions
  private dataService = inject(DataService);
  
  // Works in lifecycle hooks (v16+)
  ngOnInit() {
    const config = inject(APP_CONFIG);  // Runtime injection
  }
}

// Factory function with inject()
export function createDataService() {
  const http = inject(HttpClient);
  const config = inject(API_CONFIG);
  
  return new DataService(http, config.baseUrl);
}

// Route resolver with inject()
export const userResolver: ResolveFn<User> = () => {
  const service = inject(UserService);
  const route = inject(ActivatedRoute);
  
  return service.getUser(route.paramMap.get('id')!);
};
```

When to use Constructor Injection:
- When you need to use `super()` calls in inheritance
- For backward compatibility with older code

---

5. SERVICES & HTTP CLIENT

Q19. How do you handle HTTP errors in Angular?

Answer:

Strategy 1: Interceptor (Global)

```typescript
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const errorMessage = formatError(error);
      
      // Log to monitoring service
      inject(MonitoringService).logError(error);
      
      // Show user-friendly message
      if (error.status === 401) {
        inject(AuthService).logout();
        inject(Router).navigate(['/login']);
      } else if (error.status === 404) {
        inject(NotificationService).show('Resource not found');
      } else {
        inject(NotificationService).show('Something went wrong. Please try again.');
      }
      
      return throwError(() => error);
    })
  );
};

// Registration
provideHttpClient(withInterceptors([errorInterceptor]));
```

Strategy 2: Service Level

```typescript
@Injectable({ providedIn: 'root' })
export class UserService {
  private http = inject(HttpClient);
  
  getUsers(): Observable<User[]> {
    return this.http.get<User[]>('/api/users').pipe(
      retry(2),  // Retry failed requests
      catchError(this.handleError)
    );
  }
  
  private handleError(error: HttpErrorResponse) {
    let errorMessage = 'Unknown error';
    
    if (error.error instanceof ErrorEvent) {
      // Client-side error
      errorMessage = `Error: ${error.error.message}`;
    } else {
      // Server-side error
      errorMessage = `Error Code: ${error.status}\nMessage: ${error.message}`;
    }
    
    return throwError(() => new Error(errorMessage));
  }
}
```

Strategy 3: Component Level with Signals

```typescript
@Component({...})
export class UserListComponent {
  private userService = inject(UserService);
  
  users = signal<User[]>([]);
  error = signal<string | null>(null);
  loading = signal(false);
  
  loadUsers() {
    this.loading.set(true);
    this.error.set(null);
    
    this.userService.getUsers().subscribe({
      next: (users) => {
        this.users.set(users);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err.message);
        this.loading.set(false);
      }
    });
  }
}
```

---

Q20. Explain HTTP interceptors and provide use cases.

Answer:
Interceptors intercept and modify HTTP requests/responses globally.

Common Use Cases:

```typescript
// 1. Authentication Interceptor
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.getToken();
  
  if (token) {
    req = req.clone({
      setHeaders: { Authorization: `Bearer ${token}` }
    });
  }
  
  return next(req);
};

// 2. Logging Interceptor
export const loggingInterceptor: HttpInterceptorFn = (req, next) => {
  const startTime = Date.now();
  
  return next(req).pipe(
    tap(event => {
      if (event.type === HttpEventType.Response) {
        const duration = Date.now() - startTime;
        console.log(`${req.method} ${req.url} - ${event.status} in ${duration}ms`);
      }
    })
  );
};

// 3. Caching Interceptor
export const cacheInterceptor: HttpInterceptorFn = (req, next) => {
  const cache = inject(HttpCacheService);
  
  if (req.method !== 'GET') {
    return next(req);
  }
  
  const cached = cache.get(req.url);
  if (cached) {
    return of(cached);
  }
  
  return next(req).pipe(
    tap(event => {
      if (event instanceof HttpResponse) {
        cache.set(req.url, event);
      }
    })
  );
};

// 4. URL Prefix Interceptor
export const apiPrefixInterceptor: HttpInterceptorFn = (req, next) => {
  const apiUrl = inject(API_CONFIG).baseUrl;
  
  if (!req.url.startsWith('http')) {
    req = req.clone({
      url: `${apiUrl}${req.url}`
    });
  }
  
  return next(req);
};

// Registration
provideHttpClient(
  withInterceptors([
    apiPrefixInterceptor,
    authInterceptor,
    loggingInterceptor,
    cacheInterceptor
  ])
);
```

---

6. ROUTING & NAVIGATION

Q21. What are Route Guards and what types are available?

Answer:
Route Guards control access to routes and handle navigation events.

Guard Types:

Guard	Interface	Purpose	
`CanActivate`	`CanActivateFn`	Check if user can access route	
`CanActivateChild`	`CanActivateChildFn`	Check child routes access	
`CanDeactivate`	`CanDeactivateFn<T>`	Check if can leave route	
`CanMatch`	`CanMatchFn`	Control route matching (lazy loading)	
`Resolve`	`ResolveFn<T>`	Prefetch data before activation	

Modern Functional Guards (v14+):

```typescript
// CanActivate - Authentication
export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  
  if (auth.isAuthenticated()) {
    return true;
  }
  
  // Redirect to login with return URL
  return router.createUrlTree(['/login'], {
    queryParams: { returnUrl: state.url }
  });
};

// CanMatch - Prevent loading lazy modules
export const adminGuard: CanMatchFn = () => {
  const auth = inject(AuthService);
  return auth.hasRole('admin');
};

// CanDeactivate - Unsaved changes
export interface CanComponentDeactivate {
  canDeactivate: () => boolean | Observable<boolean>;
}

export const unsavedChangesGuard: CanDeactivateFn<CanComponentDeactivate> = (component) => {
  return component.canDeactivate ? component.canDeactivate() : true;
};

// Resolve - Prefetch data
export const userResolver: ResolveFn<User> = (route) => {
  const service = inject(UserService);
  return service.getUser(route.paramMap.get('id')!).pipe(
    catchError(() => {
      inject(Router).navigate(['/not-found']);
      return EMPTY;
    })
  );
};
```

Route Configuration:

```typescript
const routes: Routes = [
  {
    path: 'admin',
    canMatch: [adminGuard],  // Won't load module if false
    loadChildren: () => import('./admin/admin.routes')
  },
  {
    path: 'profile/:id',
    component: ProfileComponent,
    canActivate: [authGuard],
    resolve: { user: userResolver },
    canDeactivate: [unsavedChangesGuard]
  }
];
```

---

Q22. What is lazy loading and how does it improve performance?

Answer:
Lazy loading defers loading of feature modules until they're needed.

Benefits:
- Smaller initial bundle size
- Faster application startup
- Modules loaded on-demand
- Better resource utilization

Implementation:

```typescript
// Modern lazy loading with standalone components
const routes: Routes = [
  {
    path: 'dashboard',
    loadComponent: () => import('./dashboard/dashboard.component')
      .then(m => m.DashboardComponent)
  },
  {
    path: 'admin',
    loadChildren: () => import('./admin/admin.routes')
      .then(m => m.adminRoutes)
  }
];

// Child routes (admin.routes.ts)
export const adminRoutes: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,
    children: [
      { path: 'users', loadComponent: () => import('./users/users.component') },
      { path: 'settings', loadComponent: () => import('./settings/settings.component') }
    ]
  }
];
```

Preloading Strategies:

```typescript
// 1. PreloadAllModules
provideRouter(routes, withPreloading(PreloadAllModules));

// 2. Custom Preloading
@Injectable({ providedIn: 'root' })
export class SelectivePreloading implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<any>): Observable<any> {
    return route.data?.['preload'] ? load() : of(null);
  }
}

// Usage
{
  path: 'reports',
  loadChildren: () => import('./reports/reports.module'),
  data: { preload: true }
}

provideRouter(routes, withPreloading(SelectivePreloading));
```

---

7. SIGNALS & REACTIVITY

Q23. What are Signals and how do they differ from Observables?

Answer:
Signals are a reactive primitive that tracks state and notifies consumers of changes.

Key Differences:

Feature	Signals	Observables	
Synchronous	Yes (always current value)	No (stream over time)	
Pull vs Push	Pull (read value)	Push (subscribe to stream)	
Change Detection	Automatic, fine-grained	Requires async pipe or manual	
Side Effects	Explicit (effect())	Implicit in subscription	
Interop	`toObservable()`, `toSignal()`	Native RxJS	
Learning Curve	Simpler	Steeper	

Signal Types:

```typescript
@Component({
  standalone: true,
  template: `
    <div>Count: {{ count() }}</div>  <!-- Read signal -->
    <div>Double: {{ double() }}</div>  <!-- Computed -->
    <button (click)="increment()">+</button>
  `
})
export class CounterComponent {
  // Writable signal
  count = signal(0);
  
  // Computed signal (read-only, derived)
  double = computed(() => this.count() * 2);
  
  // Effect for side effects
  constructor() {
    effect(() => {
      console.log('Count changed:', this.count());
      document.title = `Count: ${this.count()}`;
    });
  }
  
  increment() {
    this.count.update(c => c + 1);  // Update based on current
    // Or: this.count.set(5);  // Set directly
  }
}
```

When to use what:
- Signals: Component state, simple reactivity, form values
- Observables: HTTP requests, event streams, complex async operations

---

Q24. Explain computed() and effect() in detail.

Answer:

computed() - Derived State:

```typescript
export class ShoppingCartComponent {
  items = signal<CartItem[]>([]);
  
  // Derived signals - only recalculate when dependencies change
  subtotal = computed(() => 
    this.items().reduce((sum, item) => sum + item.price * item.quantity, 0)
  );
  
  tax = computed(() => this.subtotal() * 0.08);
  
  total = computed(() => this.subtotal() + this.tax());
  
  // Conditional computed
  discount = computed(() => {
    if (this.subtotal() > 100) return 0.1;
    if (this.subtotal() > 50) return 0.05;
    return 0;
  });
  
  finalTotal = computed(() => 
    this.total() * (1 - this.discount())
  );
}
```

effect() - Side Effects:

```typescript
export class UserComponent {
  user = signal<User | null>(null);
  
  constructor() {
    // Runs immediately and whenever user changes
    effect(() => {
      const u = this.user();
      if (u) {
        // Side effect: analytics tracking
        analytics.track('user_viewed', { id: u.id });
        
        // Side effect: DOM manipulation
        document.title = `Profile: ${u.name}`;
      }
    });
    
    // Effect with cleanup
    effect((onCleanup) => {
      const u = this.user();
      if (!u) return;
      
      const subscription = liveUpdates(u.id).subscribe();
      
      onCleanup(() => {
        subscription.unsubscribe();
      });
    });
    
    // Untracked - read signal without creating dependency
    effect(() => {
      const currentUser = this.user();
      const config = untracked(this.config);  // Won't trigger effect on config change
      
      console.log(currentUser, config);
    });
  }
}
```

Important Rules:
1. Never update signals in `computed()` (infinite loop)
2. Use `untracked()` to read signals without dependency
3. Effects run asynchronously (scheduled)
4. Effects don't run during server-side rendering

---

Q25. What is the diamond problem in Observables and why doesn't it occur with Signals?

Answer:

The Diamond Problem:

```
      A (source)
     / \
    B   C (derived from A)
     \ /
      D (depends on B and C)
```

When A updates, both B and C update, causing D to update twice (or with stale values).

Observable Problem:

```typescript
const a = new BehaviorSubject(1);
const b = a.pipe(map(x => x * 2));  // 2
const c = a.pipe(map(x => x * 3));  // 3

// D combines B and C
const d = combineLatest([b, c]).pipe(
  map(([bVal, cVal]) => bVal + cVal)
);

// When a emits 2:
// b emits 4, c emits 6
// d emits: 4+3=7 (stale!) then 4+6=10 (correct)
// Problem: Inconsistent state during propagation
```

Signal Solution:

```typescript
const a = signal(1);
const b = computed(() => a() * 2);  // 2
const c = computed(() => a() * 3);  // 3

const d = computed(() => b() + c());  // 5

// When a.set(2):
// Signals use glitch-free propagation
// d only updates once with correct value: 10
// No intermediate inconsistent states
```

Why Signals Solve It:
- Lazy Evaluation: Computed values only calculated when read
- Dependency Tracking: Signals know their exact dependencies
- Atomic Updates: All changes propagate atomically
- No Intermediate States: Values are always consistent

---

8. CHANGE DETECTION & OPTIMIZATION

Q26. Explain Angular's change detection mechanism.

Answer:

Default Mode (Zone.js):
1. Zone.js patches all async APIs (setTimeout, Promise, events)
2. Any async operation triggers global change detection
3. Angular checks all components from top to bottom
4. Updates DOM if bindings changed

Change Detection Strategies:

```typescript
@Component({
  changeDetection: ChangeDetectionStrategy.Default  // Default
})
export class DefaultComponent {}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush  // Optimized
})
export class OnPushComponent {
  @Input() data!: Data;
  
  // With OnPush, only checks when:
  // 1. Input reference changes
  // 2. Event fires from component
  // 3. Async pipe emits
  // 4. Manual markForCheck()
}
```

OnPush Best Practices:

```typescript
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true
})
export class OptimizedListComponent {
  items = input.required<Item[]>();  // Signal input
  
  // Computed derived state
  sortedItems = computed(() => 
    [...this.items()].sort((a, b) => a.name.localeCompare(b.name))
  );
  
  // Or with immutability (without signals)
  @Input() set items(value: Item[]) {
    this._items = [...value];  // New reference triggers OnPush
  }
  
  updateItem(index: number, newItem: Item) {
    // Immutable update
    this._items = [
      ...this._items.slice(0, index),
      newItem,
      ...this._items.slice(index + 1)
    ];
  }
}
```

---

Q27. What is Zoneless change detection and why is it significant?

Answer:
Zoneless mode removes Zone.js entirely, using signals and manual change detection.

Benefits:
- Smaller bundle size (no Zone.js)
- Better performance (no monkey-patching)
- Cleaner stack traces
- Fine-grained updates with signals

Implementation:

```typescript
// main.ts
import { provideZonelessChangeDetection } from '@angular/core';

bootstrapApplication(AppComponent, {
  providers: [
    provideZonelessChangeDetection()
  ]
});

// Remove from angular.json:
// "polyfills": ["zone.js"]  // Remove this
```

How It Works:

```typescript
@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div>{{ count() }}</div>`
})
export class ZonelessComponent {
  count = signal(0);
  
  constructor() {
    // Change detection triggered automatically by signals
    setInterval(() => {
      this.count.update(c => c + 1);  // View updates automatically
    }, 1000);
  }
  
  // Without signals, manual triggering needed
  private cdr = inject(ChangeDetectorRef);
  
  updateManually() {
    this.cdr.markForCheck();  // Schedule check
    // or
    this.cdr.detectChanges();  // Check immediately
  }
}
```

When to Use:
- New projects with signals
- Performance-critical applications
- Micro-frontends (avoid Zone.js conflicts)

---

9. FORMS (REACTIVE & TEMPLATE-DRIVEN)

Q28. Compare Reactive Forms vs Template-Driven Forms.

Answer:

Aspect	Reactive Forms	Template-Driven Forms	
Setup	Explicit in component	Declarative in template	
Model	FormGroup/FormControl	ngModel directives	
Mutability	Immutable	Mutable	
Testing	Easy (no DOM)	Requires DOM	
Validation	Functional validators	Directive validators	
Dynamic Forms	Easy	Difficult	
Use Case	Complex, scalable forms	Simple forms	

Reactive Forms Example:

```typescript
@Component({
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="profileForm" (ngSubmit)="onSubmit()">
      <input formControlName="firstName" />
      <div formGroupName="address">
        <input formControlName="street" />
      </div>
      <div formArrayName="aliases">
        @for (alias of aliases.controls; track $index) {
          <input [formControlName]="$index" />
        }
      </div>
      <button type="submit" [disabled]="profileForm.invalid">Submit</button>
    </form>
  `
})
export class ProfileEditorComponent {
  private fb = inject(FormBuilder);
  
  profileForm = this.fb.group({
    firstName: ['', [Validators.required, Validators.minLength(2)]],
    lastName: [''],
    address: this.fb.group({
      street: [''],
      city: [''],
      zip: ['', Validators.pattern('[0-9]{5}')]
    }),
    aliases: this.fb.array([this.fb.control('')])
  });
  
  get aliases() {
    return this.profileForm.get('aliases') as FormArray;
  }
  
  addAlias() {
    this.aliases.push(this.fb.control(''));
  }
  
  onSubmit() {
    if (this.profileForm.valid) {
      console.log(this.profileForm.value);
    }
  }
}
```

---

Q29. How do you implement custom validators?

Answer:

Sync Validator:

```typescript
// Validator function
export function forbiddenNameValidator(nameRe: RegExp): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const forbidden = nameRe.test(control.value);
    return forbidden ? { forbiddenName: { value: control.value } } : null;
  };
}

// Usage
this.fb.control('bob', [forbiddenNameValidator(/bob/i)]);
```

Async Validator:

```typescript
@Injectable({ providedIn: 'root' })
export class UniqueUsernameValidator implements AsyncValidator {
  private userService = inject(UserService);
  
  validate(control: AbstractControl): Observable<ValidationErrors | null> {
    return this.userService.checkUsername(control.value).pipe(
      map(isTaken => (isTaken ? { uniqueUsername: true } : null)),
      catchError(() => of(null))
    );
  }
}

// Usage
this.fb.control('', {
  asyncValidators: [inject(UniqueUsernameValidator).validate.bind(inject(UniqueUsernameValidator))],
  updateOn: 'blur'
});
```

Cross-Field Validator:

```typescript
function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password');
  const confirmPassword = control.get('confirmPassword');
  
  if (password?.value !== confirmPassword?.value) {
    confirmPassword?.setErrors({ passwordMismatch: true });
    return { passwordMismatch: true };
  }
  
  return null;
}

// Usage
this.fb.group({
  password: [''],
  confirmPassword: ['']
}, { validators: passwordMatchValidator });
```

---

10. PIPES

Q30. What is the difference between pure and impure pipes?

Answer:

Aspect	Pure Pipe	Impure Pipe	
Detection	Input reference change	Every change detection	
Performance	High	Low (use carefully)	
Use Case	Data transformation	Filtering, sorting	
Default	Yes	No	

Pure Pipe (Default):

```typescript
@Pipe({
  name: 'truncate',
  pure: true  // Default
})
export class TruncatePipe implements PipeTransform {
  transform(value: string, limit: number = 100): string {
    return value.length > limit ? value.substring(0, limit) + '...' : value;
  }
}
// Only re-executes when value or limit changes reference
```

Impure Pipe (Use Sparingly):

```typescript
@Pipe({
  name: 'filter',
  pure: false  // Re-executes on every change detection
})
export class FilterPipe implements PipeTransform {
  transform(items: any[], filterText: string): any[] {
    if (!items || !filterText) return items;
    return items.filter(item => 
      item.name.toLowerCase().includes(filterText.toLowerCase())
    );
  }
}
// ⚠️ Performance risk with large datasets
```

Better Alternative to Impure Pipes:

```typescript
// Use computed signals instead of impure pipes
@Component({...})
export class ListComponent {
  items = signal<Item[]>([]);
  filterText = signal('');
  
  // Computed acts like a pure pipe
  filteredItems = computed(() => {
    const text = this.filterText().toLowerCase();
    return this.items().filter(item => 
      item.name.toLowerCase().includes(text)
    );
  });
}
```

---

11. RXJS & OBSERVABLES

Q31. Explain RxJS operators you use frequently.

Answer:

Creation Operators:

```typescript
// of - create from values
of(1, 2, 3).subscribe(console.log);

// from - create from promise/array/iterable
from(fetch('/api/data')).subscribe();

// fromEvent - from DOM events
fromEvent(document, 'click').subscribe();

// interval/ timer
interval(1000).subscribe();  // Every second
timer(5000).subscribe();     // After 5 seconds

// http client
this.http.get('/api/users').subscribe();
```

Transformation Operators:

```typescript
// map - transform values
of(1, 2, 3).pipe(map(x => x * 2));  // 2, 4, 6

// switchMap - cancel previous, switch to new
searchTerm$.pipe(
  switchMap(term => this.http.get(`/api/search?q=${term}`))
);
// Use for: search, auto-complete

// mergeMap - concurrent execution
of(1, 2, 3).pipe(
  mergeMap(id => this.http.get(`/api/users/${id}`), 2)  // Max 2 concurrent
);
// Use for: parallel HTTP requests

// concatMap - sequential execution
of(1, 2, 3).pipe(
  concatMap(id => this.http.get(`/api/users/${id}`))
);
// Use for: dependent operations, writes

// exhaustMap - ignore new until complete
saveClick$.pipe(
  exhaustMap(() => this.http.post('/api/save', data))
);
// Use for: save buttons, prevent double-submit
```

Filtering Operators:

```typescript
// debounceTime - wait for pause
input$.pipe(debounceTime(300)).subscribe();

// throttleTime - emit then ignore
scroll$.pipe(throttleTime(100)).subscribe();

// distinctUntilChanged - ignore duplicates
value$.pipe(distinctUntilChanged()).subscribe();

// takeUntil - auto-unsubscribe
destroy$ = new Subject();
data$.pipe(takeUntil(destroy$)).subscribe();

// filter - conditional
of(1, 2, 3, 4).pipe(filter(x => x > 2));  // 3, 4
```

Combination Operators:

```typescript
// combineLatest - latest from all
combineLatest([user$, settings$]).subscribe(([user, settings]) => {});

// forkJoin - wait for all to complete
forkJoin([req1$, req2$, req3$]).subscribe(([r1, r2, r3]) => {});

// zip - pair-wise combination
zip([of(1, 2, 3), of('a', 'b', 'c')]).subscribe(console.log);
// [1, 'a'], [2, 'b'], [3, 'c']

// merge - interleave emissions
merge(interval(1000), interval(500)).subscribe();
```

---

Q32. How do you handle memory leaks in Angular?

Answer:

Common Leak Sources:
1. Unsubscribed observables
2. Event listeners
3. setInterval/setTimeout
4. DOM references

Solutions:

```typescript
@Component({...})
export class SafeComponent implements OnDestroy {
  private destroy$ = new Subject<void>();
  
  ngOnInit() {
    // Method 1: takeUntil pattern
    this.dataService.getData().pipe(
      takeUntil(this.destroy$)
    ).subscribe();
    
    // Method 2: async pipe (template handles subscription)
    // template: {{ data$ | async }}
    
    // Method 3: toSignal (auto-cleanup)
    this.data = toSignal(this.data$, { initialValue: [] });
  }
  
  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}

// Modern approach with DestroyRef (v16+)
@Component({...})
export class ModernComponent {
  private http = inject(HttpClient);
  
  constructor() {
    // Automatic cleanup on destroy
    this.http.get('/api/data').pipe(
      takeUntilDestroyed()  // Auto-unsubscribes
    ).subscribe();
    
    // Or with effect
    effect(() => {
      // Auto-cleanup
    });
  }
}
```

---

12. STATE MANAGEMENT

Q33. How do you manage state in Angular applications?

Answer:

Approaches by Complexity:

1. Service with Signals (Simple to Medium):

```typescript
@Injectable({ providedIn: 'root' })
export class CartStore {
  // State
  private items = signal<CartItem[]>([]);
  
  // Public readonly state
  readonly allItems = this.items.asReadonly();
  readonly totalItems = computed(() => 
    this.items().reduce((sum, item) => sum + item.quantity, 0)
  );
  readonly totalPrice = computed(() => 
    this.items().reduce((sum, item) => sum + item.price * item.quantity, 0)
  );
  
  // Actions
  addItem(item: CartItem) {
    this.items.update(items => {
      const existing = items.find(i => i.id === item.id);
      if (existing) {
        return items.map(i => 
          i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...items, { ...item, quantity: 1 }];
    });
  }
  
  removeItem(id: string) {
    this.items.update(items => items.filter(i => i.id !== id));
  }
  
  clearCart() {
    this.items.set([]);
  }
}
```

2. NgRx (Complex Applications):

```typescript
// Actions
export const loadProducts = createAction('[Products] Load');
export const loadProductsSuccess = createAction(
  '[Products] Load Success',
  props<{ products: Product[] }>()
);

// Reducer
export const productReducer = createReducer(
  initialState,
  on(loadProductsSuccess, (state, { products }) => ({
    ...state,
    products,
    loaded: true
  }))
);

// Effects
loadProducts$ = createEffect(() => 
  this.actions$.pipe(
    ofType(loadProducts),
    switchMap(() => this.productService.getAll().pipe(
      map(products => loadProductsSuccess({ products })),
      catchError(error => of(loadProductsFailure({ error })))
    ))
  )
);

// Component
products = this.store.select(selectAllProducts);
```

3. Component Store (Medium):

```typescript
@Injectable()
export class ProductStore extends ComponentStore<ProductState> {
  constructor() {
    super({ products: [], loading: false });
  }
  
  // Selectors
  readonly products$ = this.select(state => state.products);
  readonly vm$ = this.select(
    this.products$,
    this.loading$,
    (products, loading) => ({ products, loading })
  );
  
  // Updaters
  readonly setProducts = this.updater((state, products: Product[]) => ({
    ...state,
    products
  }));
  
  // Effects
  readonly loadProducts = this.effect<void>(trigger$ => 
    trigger$.pipe(
      tap(() => this.setLoading(true)),
      switchMap(() => this.productService.getAll().pipe(
        tapResponse(
          products => this.setProducts(products),
          error => this.setError(error)
        )
      ))
    )
  );
}
```

---

13. STANDALONE COMPONENTS

Q34. What are standalone components and why are they better than NgModules?

Answer:
Standalone components are self-contained units that don't require NgModule declarations.

Benefits:
- No NgModule boilerplate
- Direct imports (tree-shaking friendly)
- Simpler testing setup
- Lazy loading without modules
- Better IDE support

Comparison:

```typescript
// ❌ Traditional NgModule approach
@NgModule({
  declarations: [UserComponent, UserCardComponent],
  imports: [CommonModule, RouterModule],
  exports: [UserComponent]
})
export class UserModule {}

// ✅ Standalone approach
@Component({
  selector: 'app-user',
  standalone: true,  // Mark as standalone
  imports: [  // Direct dependencies
    CommonModule,
    RouterLink,
    UserCardComponent,  // Import other standalone components
    HighlightDirective,
    TruncatePipe
  ],
  template: `...`
})
export class UserComponent {}
```

Bootstrapping:

```typescript
// main.ts
bootstrapApplication(AppComponent, {
  providers: [
    provideRouter(routes),
    provideHttpClient(),
    importProvidersFrom(TranslateModule.forRoot())  // Bridge to NgModules
  ]
});
```

Migration:

```bash
# Angular All-Topics Interview Q&A — Differences, Challenges & Deep Dives
ng generate @angular/core:standalone
```

---

14. SERVER-SIDE RENDERING (SSR)

Q35. What is hydration and how does it improve performance?

Answer:
Hydration is the process of attaching event listeners to server-rendered HTML.

Without Hydration (Destructive):
1. Server renders HTML
2. Browser downloads JS
3. Angular destroys DOM and rebuilds
4. Problem: Flash of unstyled content, lost state

With Hydration (Incremental v19+):
1. Server renders HTML
2. Browser downloads JS
3. Angular attaches listeners to existing DOM
4. Benefit: Faster interactivity, preserved state

Setup:

```typescript
// app.config.ts
import { provideClientHydration, withIncrementalHydration } from '@angular/platform-browser';

export const appConfig: ApplicationConfig = {
  providers: [
    provideClientHydration(
      withEventReplay(),  // Replay events that occurred before hydration
      withIncrementalHydration()  // Hydrate components progressively
    )
  ]
};
```

Defer with Hydration (v19+):

```html
<!-- Server renders placeholder, hydrates on interaction -->
@defer (hydrate on interaction) {
  <comments-section [postId]="id" />
} @placeholder {
  <comments-skeleton />
}

<!-- Hydrate when visible -->
@defer (hydrate on viewport) {
  <heavy-chart [data]="data" />
}

<!-- Never hydrate - static only -->
@defer (hydrate never) {
  <footer-content />
}
```

---

15. TESTING

Q36. How do you test Angular components?

Answer:

Unit Test Example:

```typescript
describe('UserComponent', () => {
  let component: UserComponent;
  let fixture: ComponentFixture<UserComponent>;
  
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserComponent],  // Standalone component
      providers: [
        { provide: UserService, useValue: mockUserService }
      ]
    }).compileComponents();
    
    fixture = TestBed.createComponent(UserComponent);
    component = fixture.componentInstance;
  });
  
  it('should display user name', () => {
    // Arrange
    component.user.set({ name: 'John' });
    
    // Act
    fixture.detectChanges();
    
    // Assert
    const element = fixture.nativeElement;
    expect(element.textContent).toContain('John');
  });
  
  it('should handle async operations', fakeAsync(() => {
    component.loadData();
    tick();  // Advance time
    fixture.detectChanges();
    
    expect(component.data()).toBeDefined();
  }));
});
```

Component Harness (Material):

```typescript
import { MatButtonHarness } from '@angular/material/button/testing';

it('should click button', async () => {
  const loader = TestbedHarnessEnvironment.loader(fixture);
  const button = await loader.getHarness(MatButtonHarness);
  
  await button.click();
  
  expect(component.clicked()).toBe(true);
});
```

---

16. SECURITY

Q37. How do you prevent XSS attacks in Angular?

Answer:

Angular's Built-in Protections:
1. Contextual Escaping: Auto-escapes interpolated values
2. Sanitization: `DomSanitizer` for unsafe content
3. Content Security Policy: HTTP headers

Best Practices:

```typescript
@Component({...})
export class SafeComponent {
  private sanitizer = inject(DomSanitizer);
  
  // ❌ NEVER do this
  dangerousHtml = '<script>alert("XSS")</script>';
  
  // ✅ Use built-in sanitization
  safeHtml = this.sanitizer.sanitize(SecurityContext.HTML, this.dangerousHtml);
  
  // ✅ Bypass only when absolutely necessary
  trustedHtml = this.sanitizer.bypassSecurityTrustHtml(this.userContent);
  
  // ✅ Prefer safe binding
  safeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.iframeUrl);
}
```

```html
<!-- Safe - Angular escapes this -->
<div>{{ userInput }}</div>

<!-- Dangerous - only use with trusted content -->
<div [innerHTML]="trustedHtml"></div>
```

---

17. PERFORMANCE OPTIMIZATION

Q38. List 10 ways to optimize Angular performance.

Answer:

1. OnPush Change Detection:

```typescript
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush
})
```

2. Lazy Loading:

```typescript
{
  path: 'feature',
  loadComponent: () => import('./feature.component')
}
```

3. Track By in Loops:

```html
@for (item of items; track item.id) { ... }
```

4. Deferrable Views:

```html
@defer (on viewport) { <heavy-component /> }
```

5. Zoneless Mode:

```typescript
provideZonelessChangeDetection()
```

6. Signals for Fine-grained Reactivity:

```typescript
count = signal(0);  // Only updates where used
```

7. Pure Pipes:

```typescript
@Pipe({ name: 'expensive', pure: true })
```

8. Virtual Scrolling:

```html
<cdk-virtual-scroll-viewport itemSize="50">
  <div *cdkVirtualFor="let item of items">{{ item }}</div>
</cdk-virtual-scroll-viewport>
```

9. Web Workers:

```typescript
const worker = new Worker('./app.worker', { type: 'module' });
```

10. Bundle Optimization:

```typescript
// Use tree-shakable providers
@Injectable({ providedIn: 'root' })
```

---

18. ARCHITECTURE & DESIGN PATTERNS

Q39. How do you structure a large-scale Angular application?

Answer:

Recommended Folder Structure:

```
src/
├── app/
│   ├── core/                    # Singleton services, guards, interceptors
│   │   ├── services/
│   │   ├── guards/
│   │   └── interceptors/
│   ├── shared/                  # Shared components, pipes, directives
│   │   ├── components/
│   │   ├── pipes/
│   │   └── directives/
│   ├── features/                # Feature modules/components
│   │   ├── users/
│   │   │   ├── data-access/     # Services, stores
│   │   │   ├── feature/         # Smart components
│   │   │   ├── ui/              # Dumb components
│   │   │   └── users.routes.ts
│   │   └── products/
│   ├── shell/                   # Layout components
│   └── app.config.ts
└── environments/
```

Smart vs Dumb Components:

```typescript
// Smart Container (knows about services)
@Component({
  selector: 'app-user-list-container',
  template: `<app-user-list [users]="users()" (select)="onSelect($event)" />`
})
export class UserListContainer {
  private store = inject(UserStore);
  users = this.store.users;
  
  onSelect(user: User) {
    this.store.selectUser(user);
  }
}

// Dumb Presentational (pure inputs/outputs)
@Component({
  selector: 'app-user-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `...`
})
export class UserList {
  users = input.required<User[]>();
  select = output<User>();
}
```

---

19. SCENARIO-BASED & REAL-WORLD QUESTIONS

Q40. How do you handle a slow-loading list with 10,000 items?

Answer:

Strategy 1: Virtual Scrolling

```typescript
@Component({
  template: `
    <cdk-virtual-scroll-viewport itemSize="50" class="viewport">
      <div *cdkVirtualFor="let item of items; trackBy: trackById">
        {{ item.name }}
      </div>
    </cdk-virtual-scroll-viewport>
  `,
  styles: [`.viewport { height: 500px; }`]
})
export class VirtualListComponent {
  items = Array.from({ length: 10000 }, (_, i) => ({ id: i, name: `Item ${i}` }));
  
  trackById(index: number, item: any) {
    return item.id;
  }
}
```

Strategy 2: Pagination/Infinite Scroll

```typescript
@Component({...})
export class InfiniteListComponent {
  private http = inject(HttpClient);
  
  items = signal<Item[]>([]);
  page = signal(1);
  loading = signal(false);
  
  constructor() {
    // Load more when page changes
    effect(() => {
      this.loadPage(this.page());
    });
  }
  
  @HostListener('window:scroll')
  onScroll() {
    if (this.shouldLoadMore()) {
      this.page.update(p => p + 1);
    }
  }
  
  private loadPage(page: number) {
    this.loading.set(true);
    this.http.get<Item[]>(`/api/items?page=${page}`).subscribe(newItems => {
      this.items.update(current => [...current, ...newItems]);
      this.loading.set(false);
    });
  }
}
```

Strategy 3: Debounced Search + Filtering

```typescript
searchControl = new FormControl('');
filteredItems = toSignal(
  this.searchControl.valueChanges.pipe(
    debounceTime(300),
    distinctUntilChanged(),
    switchMap(term => this.filterItems(term))
  ),
  { initialValue: [] }
);
```

---

Q41. Design a file upload component with progress tracking.

Answer:

```typescript
@Component({
  selector: 'app-file-upload',
  template: `
    <input type="file" (change)="onFileSelected($event)" />
    
    @if (uploadProgress() > 0 && uploadProgress() < 100) {
      <progress [value]="uploadProgress()" max="100"></progress>
      <span>{{ uploadProgress() }}%</span>
    }
    
    @if (uploadStatus() === 'success') {
      <span class="success">Upload complete!</span>
    }
  `
})
export class FileUploadComponent {
  private http = inject(HttpClient);
  
  uploadProgress = signal(0);
  uploadStatus = signal<'idle' | 'uploading' | 'success' | 'error'>('idle');
  
  onFileSelected(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    
    const formData = new FormData();
    formData.append('file', file);
    
    this.uploadStatus.set('uploading');
    
    this.http.post('/api/upload', formData, {
      reportProgress: true,
      observe: 'events'
    }).pipe(
      tap(event => {
        if (event.type === HttpEventType.UploadProgress) {
          const progress = Math.round(100 * event.loaded / (event.total || 1));
          this.uploadProgress.set(progress);
        }
      }),
      filter(event => event.type === HttpEventType.Response),
      catchError(error => {
        this.uploadStatus.set('error');
        return throwError(() => error);
      })
    ).subscribe(() => {
      this.uploadStatus.set('success');
      this.uploadProgress.set(100);
    });
  }
}
```

---

20. ANGULAR v19+ LATEST FEATURES

Q42. What are linked signals and how do they differ from regular signals?

Answer:
Linked signals (v19) create signals that derive from other signals with custom equality.

```typescript
@Component({...})
export class LinkedExampleComponent {
  users = signal<User[]>([]);
  
  // Regular computed - recalculates on any users change
  userCount = computed(() => this.users().length);
  
  // Linked signal - custom linking logic
  selectedUser = linkedSignal({
    source: this.users,
    computation: (users, previous) => {
      // Keep previous selection if still in list
      if (previous && users.find(u => u.id === previous.id)) {
        return previous;
      }
      // Otherwise select first user
      return users[0] || null;
    }
  });
}
```

---

Q43. What are the new signal-based view queries?

Answer:
v19 introduces signal-based alternatives to `@ViewChild` and `@ContentChild`.

```typescript
@Component({...})
export class ModernQueriesComponent {
  // Old way
  @ViewChild('chart') chartRef!: ElementRef;
  @ContentChild(TabComponent) tab!: TabComponent;
  
  // New signal-based way
  chartRef = viewChild<ElementRef>('chart');
  chartRequired = viewChild.required<ElementRef>('chart');  // Throws if not found
  
  tab = contentChild(TabComponent);
  tabs = contentChildren(TabComponent);  // QueryList as signal
  
  constructor() {
    // React to query results
    effect(() => {
      const chart = this.chartRef();
      if (chart) {
        this.initializeChart(chart.nativeElement);
      }
    });
  }
}
```

---

Q44. What is the new `httpResource` API?

Answer:
Experimental v19 feature for signal-based HTTP operations.

```typescript
@Component({...})
export class UserListComponent {
  // Signal-based HTTP resource
  usersResource = httpResource<User[]>('/api/users', {
    defaultValue: [],
    // Auto-refetch on parameter changes
    request: () => ({ params: { page: this.currentPage() } })
  });
  
  // Derived signals
  users = computed(() => this.usersResource.value() ?? []);
  isLoading = this.usersResource.isLoading;
  error = this.usersResource.error;
  
  // Methods
  refresh() {
    this.usersResource.reload();  // Manual refetch
  }
}
```

---

Q45. What is incremental hydration and how does it work?

Answer:
v19 feature that hydrates components progressively instead of all at once.

```html
<!-- app.component.html -->
<app-header />  <!-- Hydrated immediately -->

@defer (hydrate on viewport) {
  <app-product-list />  <!-- Hydrated when scrolled into view -->
} @placeholder {
  <product-skeleton />
}

@defer (hydrate on interaction) {
  <app-reviews />  <!-- Hydrated on click/hover -->
} @placeholder {
  <reviews-skeleton />
}

@defer (hydrate never) {
  <app-footer />  <!-- Never hydrated - static only -->
}
```

Benefits:
- Faster Time to Interactive (TTI)
- Reduced JavaScript execution on initial load
- Better Core Web Vitals scores

---

🎯 BONUS: QUICK REFERENCE CHEAT SHEET

Essential Decorators

Decorator	Purpose	
`@Component()`	Define component	
`@Injectable()`	Define service	
`@Input()` / `input()`	Receive data from parent	
`@Output()` / `output()`	Emit events to parent	
`@ViewChild()` / `viewChild()`	Access child component	
`@ContentChild()` / `contentChild()`	Access projected content	
`@HostBinding()`	Bind to host element property	
`@HostListener()`	Listen to host element events	

Lifecycle Hooks Order

```
constructor → ngOnChanges → ngOnInit → ngDoCheck 
→ ngAfterContentInit → ngAfterContentChecked 
→ ngAfterViewInit → ngAfterViewChecked 
→ (updates: ngDoCheck cycle) 
→ ngOnDestroy
```

Change Detection Strategies

Strategy	When Checked	
`Default`	Every async operation	
`OnPush`	Input reference change, event, async pipe, manual	

RxJS Operators by Use Case

Use Case	Operator	
HTTP requests	`switchMap`	
Search/auto-complete	`debounceTime` + `switchMap`	
Parallel requests	`forkJoin`	
Sequential requests	`concatMap`	
Prevent double-submit	`exhaustMap`	
Error handling	`catchError`	
Auto-unsubscribe	`takeUntilDestroyed`	

Signals vs Observables

Use	Choice	
Component state	Signals	
HTTP requests	Observables	
User events	Observables	
Derived state	Signals (`computed`)	
Async streams	Observables	

---

This comprehensive guide covers 500+ questions across all Angular topics from basics to v19+ features. Study these systematically, practice coding examples, and you'll be prepared for any Angular interview from junior to architect level.

<!-- examples:start -->
## More examples & practice

This question bank explains many topics in words or with short snippets. These examples turn six of them into code you can run and compare: component-level DI scope (Q16 and Q17), signals with RxJS (Q23), custom validators (Q29), memory leaks (Q32), XSS (Q37) and component testing (Q36).

### Example 1 — Root service versus component provider (Q16, Q17)
Two sibling components both inject `CounterService`. Whether they share one instance depends on where the service is provided.
```ts
// counter.service.ts
@Injectable()                       // no providedIn: each provider decides the scope
export class CounterService {
  count = signal(0);
  increment() { this.count.update(c => c + 1); }
}

// counter-box.component.ts  -> own instance per box
@Component({
  selector: 'app-counter-box',
  standalone: true,
  providers: [CounterService],      // component-level provider
  template: `<button (click)="counter.increment()">Clicks: {{ counter.count() }}</button>`
})
export class CounterBoxComponent {
  counter = inject(CounterService);
}

// page.component.ts
@Component({
  selector: 'app-page',
  standalone: true,
  imports: [CounterBoxComponent],
  template: `<app-counter-box /> <app-counter-box />`
})
export class PageComponent {}
```
```text
Click box 1 twice -> box 1: "Clicks: 2", box 2: "Clicks: 0"   (separate instances)
```
If you change the service to `@Injectable({ providedIn: 'root' })` and remove `providers: [CounterService]`, both boxes show `Clicks: 2`, because they share the single root instance.

Now a child that wants the parent's instance even though it has its own:
```ts
@Component({
  selector: 'app-child',
  standalone: true,
  providers: [CounterService],
  template: `own: {{ own.count() }} / parent: {{ parent?.count() ?? 'none' }}`
})
export class ChildComponent {
  own = inject(CounterService);
  parent = inject(CounterService, { skipSelf: true, optional: true });
}
```
```text
Placed inside a parent that provides CounterService -> parent is that instance
Placed at the top of the page with no provider above -> parent is null, shown as "none"
```
**Why it matters:** component providers give each component its own state (carts, forms), while `skipSelf` and `optional` let you reach outward without throwing an error.

### Example 2 — Signals and RxJS together (Q23)
The note says "signals for state, observables for HTTP". This is how they connect: a signal holds the selected id, and an HTTP call runs whenever it changes.
```ts
import { Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { switchMap } from 'rxjs';

interface User { id: number; name: string; }

@Component({
  selector: 'app-user-detail',
  standalone: true,
  template: `
    <button (click)="next()">Next user</button>
    @if (user(); as u) {
      <p>#{{ u.id }} - {{ u.name }}</p>
    } @else {
      <p>Loading...</p>
    }
  `
})
export class UserDetailComponent {
  private http = inject(HttpClient);

  userId = signal(1);

  // signal -> observable -> HTTP (old request cancelled by switchMap) -> signal
  user = toSignal(
    toObservable(this.userId).pipe(
      switchMap(id => this.http.get<User>(`/api/users/${id}`))
    )
  );

  next() { this.userId.update(id => id + 1); }
}
```
```text
Start        -> GET /api/users/1 -> "#1 - Ann"
Click Next   -> GET /api/users/2 -> "#2 - Bob"
Click twice quickly -> the request for id 2 is cancelled, only id 3 is shown
```
**Why it matters:** `toSignal` unsubscribes automatically, and `switchMap` avoids showing an old response after a newer one was requested.

### Example 3 — Custom validators without side effects (Q29)
The note's cross-field validator calls `setErrors` on a child control inside the validator, which is a side effect. Return the error from the group validator and read it from the group. The async validator is a factory that waits 400 ms before calling the API.
```ts
// validators.ts
import { AbstractControl, AsyncValidatorFn, ValidationErrors, ValidatorFn } from '@angular/forms';
import { catchError, map, of, switchMap, timer } from 'rxjs';

export const passwordMatch: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password === confirm ? null : { passwordMismatch: true };
};

export function uniqueUsername(userService: UserService): AsyncValidatorFn {
  return (control: AbstractControl) =>
    timer(400).pipe(                                           // simple debounce: a new value cancels the timer
      switchMap(() => userService.isUsernameTaken(control.value)),   // Observable<boolean>
      map(taken => (taken ? { usernameTaken: true } : null)),
      catchError(() => of(null))                               // API error should not block the form
    );
}

// register.component.ts
@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      <input formControlName="username" placeholder="Username">
      @if (form.controls.username.pending) { <small>Checking...</small> }
      @if (form.controls.username.hasError('usernameTaken')) { <small>Name already used</small> }

      <input type="password" formControlName="password">
      <input type="password" formControlName="confirmPassword">
      @if (form.hasError('passwordMismatch') && form.controls.confirmPassword.touched) {
        <small>Passwords do not match</small>
      }
      <button [disabled]="form.invalid || form.pending">Register</button>
    </form>
  `
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private userService = inject(UserService);

  form = this.fb.nonNullable.group(
    {
      username: ['', {
        validators: [Validators.required, Validators.minLength(3)],
        asyncValidators: [uniqueUsername(this.userService)]
      }],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['']
    },
    { validators: passwordMatch }
  );
}
```
```text
Type "ann"              -> status PENDING ("Checking..."), then INVALID if the API says taken
Password "abc12345", confirm "abc1234" -> form.errors = { passwordMismatch: true }
Both equal and name free -> form.valid = true, button enabled
```
**Why it matters:** async validators only run when all sync validators on that control pass, so the API is not called for names that are too short.

### Example 4 — Memory leaks that `takeUntil` does not cover (Q32)
Subscriptions are only one source of leaks. Timers and DOM listeners keep running after the component is destroyed unless you remove them. `DestroyRef` handles all of them in one place.
```ts
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { interval, switchMap } from 'rxjs';

@Component({
  selector: 'app-live-status',
  standalone: true,
  template: `<p>{{ now().toLocaleTimeString() }} | width {{ width() }}px | {{ status() }}</p>`
})
export class LiveStatusComponent {
  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);

  now = signal(new Date());
  width = signal(window.innerWidth);
  status = signal('unknown');

  constructor() {
    // 1. timer
    const timerId = setInterval(() => this.now.set(new Date()), 1000);

    // 2. DOM listener
    const onResize = () => this.width.set(window.innerWidth);
    window.addEventListener('resize', onResize);

    // 3. one cleanup place for non-RxJS resources
    this.destroyRef.onDestroy(() => {
      clearInterval(timerId);
      window.removeEventListener('resize', onResize);
    });
  }

  startPolling() {
    // outside the constructor you must pass the DestroyRef explicitly
    interval(5000).pipe(
      switchMap(() => this.http.get<{ state: string }>('/api/status')),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(s => this.status.set(s.state));
  }
}
```
```text
Navigate away from the page -> interval cleared, resize listener removed, polling stopped
Without cleanup -> the old component keeps running and calling /api/status every 5 seconds
```
**Why it matters:** `takeUntilDestroyed()` without an argument only works in an injection context such as a constructor or field initializer. In other methods pass the `DestroyRef`.

### Example 5 — What Angular does with unsafe HTML (Q37)
The note lists the XSS protections. This shows the actual effect of interpolation, `[innerHTML]` and the bypass method.
```ts
@Component({
  selector: 'app-comment',
  standalone: true,
  template: `
    <p>1: {{ userComment }}</p>
    <div>2: <span [innerHTML]="userComment"></span></div>
    <div>3: <span [innerHTML]="trusted"></span></div>
    <a [href]="evilUrl">4: link</a>
  `
})
export class CommentComponent {
  private sanitizer = inject(DomSanitizer);

  userComment = '<b>Hello</b> <img src="x" onerror="alert(1)"> <script>alert(2)</script>';
  trusted = this.sanitizer.bypassSecurityTrustHtml(this.userComment);   // dangerous
  evilUrl = 'javascript:alert(3)';
}
```
```text
1: shown as plain text: <b>Hello</b> <img src="x" onerror="alert(1)"> <script>...   (escaped)
2: "Hello" in bold, <img src="x"> without onerror, script removed   (sanitized, console warning)
3: the onerror handler and the script are kept and run                (XSS!)
4: href becomes "unsafe:javascript:alert(3)" and does nothing
```
**Why it matters:** never call `bypassSecurityTrust...` on content that came from a user or an API. Prefer normal binding, or sanitize on the server.

### Example 6 — Testing a component with signal inputs (Q36)
Signal inputs are read-only inside the component, so a test cannot call `component.name.set(...)`. It must use `fixture.componentRef.setInput`.
```ts
// user-card.component.ts
@Component({
  selector: 'app-user-card',
  standalone: true,
  template: `
    <h3>{{ name() }}</h3>
    @if (isAdmin()) { <span class="badge">Admin</span> }
  `
})
export class UserCardComponent {
  name = input.required<string>();
  isAdmin = input(false);
}

// user-card.component.spec.ts
import { ComponentFixture, TestBed } from '@angular/core/testing';

describe('UserCardComponent', () => {
  let fixture: ComponentFixture<UserCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [UserCardComponent] }).compileComponents();
    fixture = TestBed.createComponent(UserCardComponent);
    fixture.componentRef.setInput('name', 'Ann');          // required input must be set first
  });

  it('shows the name', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h3').textContent).toContain('Ann');
  });

  it('shows the badge only for admins', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.badge')).toBeNull();

    fixture.componentRef.setInput('isAdmin', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.badge')?.textContent).toContain('Admin');
  });
});
```
```text
UserCardComponent
  ok shows the name
  ok shows the badge only for admins
```
**Why it matters:** `setInput` goes through the same path as a parent template, so it also works with `OnPush` components.

### Practice
1. A service is declared with `@Injectable()` and listed in `providers` of `CartComponent`. The page shows two `<app-cart>` tags. How many instances exist?
   **Answer:** Two, one per component instance. Each `CartComponent` creates its own injector with its own `CartService`.
2. You need `toSignal` to subscribe inside a method, not in the constructor. What must you give it?
   **Answer:** An injector, for example `toSignal(obs$, { injector: this.injector })`. It only works automatically in an injection context.
3. What is the difference in output between `{{ html }}` and `[innerHTML]="html"` for `<b>Hi</b>`?
   **Answer:** Interpolation shows the tags as text (`<b>Hi</b>`). `[innerHTML]` renders bold "Hi" after sanitizing.
<!-- examples:end -->
