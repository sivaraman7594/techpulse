<!-- part: Interview Q&A -->
# Angular set 25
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
