<!-- part: Components, Templates & Communication -->
# Angular Interview Set 10 — ViewEncapsulation, ViewChild, Material Dialogs & i18n
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Component-level skills: ViewEncapsulation, ViewChild, Material dialogs, route params as snapshot versus Observable, animations and i18n.

```mermaid
flowchart LR
    A["Set 10"] --> B["ViewEncapsulation"]
    A --> C["ViewChild and ViewChildren"]
    A --> D["Material Dialog"]
    A --> E["Route params"]
    A --> F["Animations"]
    A --> G["i18n"]
    E --> H["snapshot or paramMap Observable"]
```

### Key points
- **ViewEncapsulation**: `Emulated` (default) scopes CSS, `None` makes it global, `ShadowDom` uses native shadow DOM.
- **ViewChild / ViewChildren**: query elements or child components; available after `ngAfterViewInit`.
- **MatDialog**: opens modal components and returns results via `afterClosed()`.
- **snapshot**: read route params once, fine if the component is recreated.
- **paramMap Observable**: required when the same component stays and params change.
- **Animations**: trigger, state and transition for smooth UI changes.
- **i18n**: mark text with `i18n`, extract with `ng extract-i18n`, build per locale.

### Quick example
```typescript
private route = inject(ActivatedRoute);

id$ = this.route.paramMap.pipe(map(p => p.get('id')));
// Navigating /product/1 -> /product/2 emits "1" then "2" without recreating the component
```

> [!TIP]
> If asked about `ViewChild` returning undefined, the answer is timing: it is not set until the view initializes.
<!-- visual:end -->

Here are more essential Angular topics covering **DOM Interaction**, **Styling Strategies**, **UI Components**, and **Internationalization**. These are frequently asked in interviews and used daily in projects.

---

### **1. ViewEncapsulation: Controlling CSS Scope**
**Scenario:** You write CSS for a specific component (e.g., `.btn { color: red; }`), but it accidentally changes the color of a button in the Header component. Or, you want a global style to penetrate into a specific component.

**Deep Dive:**
Angular simulates "Shadow DOM" behavior by default. It adds unique attributes to your HTML elements (e.g., `_nghost-123`) to scope styles.

**The 3 Strategies:**
1.  **`Emulated` (Default):** Styles are scoped to the component. They don't leak out, and global styles don't leak in.
2.  **`None`:** Styles defined in this component become **global**. They affect the whole app.
3.  **`ShadowDom`:** Uses the browser's native Shadow DOM. Styles are truly isolated. This is the most secure but has browser compatibility implications.

**Code Example:**
```typescript
import { Component, ViewEncapsulation } from '@angular/core';

@Component({
  selector: 'app-custom-button',
  template: `<button class="btn">Click Me</button>`,
  styles: [`.btn { background: red; }`],
  
  // OPTION 1: Default - safe, scoped.
  // encapsulation: ViewEncapsulation.Emulated 
  
  // OPTION 2: Global - this .btn style will affect ALL buttons in the app!
  encapsulation: ViewEncapsulation.None 
  
  // OPTION 3: Native - true isolation, styles inside cannot be touched by outside CSS.
  // encapsulation: ViewEncapsulation.ShadowDom 
})
export class CustomButtonComponent {}
```

---

### **2. ViewChild & ViewChildren: Direct DOM Access**
**Scenario:** You need to focus an input field automatically when a modal opens, or you need to read the width of a `div` to calculate layout.

**Concept:** Use `@ViewChild` to get a reference to a single element or child component, and `@ViewChildren` for a list (QueryList).

**Template Reference (`#`):**
```html
<!-- HTML -->
<input #searchInput type="text" placeholder="Search...">
<div #dataContainer>Data goes here</div>
```

**Component Logic:**
```typescript
import { Component, ViewChild, ElementRef, AfterViewInit } from '@angular/core';

@Component({ ... })
export class SearchComponent implements AfterViewInit {
  
  // 1. Access the element using local reference
  @ViewChild('searchInput') searchInput!: ElementRef;
  
  // 2. Access a child component instance
  @ViewChild(ChildComponent) childComp!: ChildComponent;

  ngAfterViewInit() {
    // Lifecycle hook: Runs after the view is initialized
    
    // Safe to access DOM here
    this.searchInput.nativeElement.focus();
    
    // Access native DOM properties (Width, Height, Style)
    const width = this.searchInput.nativeElement.offsetWidth;
    console.log('Input width:', width);
    
    // Call methods on child component
    // this.childComp.doSomething();
  }
}
```

**Warning:** Avoid manipulating the DOM (e.g., adding/removing nodes) directly with `nativeElement`. Let Angular handle the rendering. Only *read* properties or call methods like `focus()`.

---

### **3. Angular Material: Dialogs (Modals)**
**Scenario:** You need to open a "Confirm Delete" popup. Passing data into the popup and getting a result back is tricky with standard HTML/CSS modals.

**Solution:** Angular Material's `MatDialog` handles this elegantly.

**Step 1: Setup Dialog Component**
```typescript
// confirm-dialog.component.ts
import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

@Component({
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      <p>Are you sure you want to delete this item?</p>
    </mat-dialog-content>
    <mat-dialog-actions>
      <button mat-button (click)="onCancel()">Cancel</button>
      <button mat-raised-button color="warn" (click)="onConfirm()">Delete</button>
    </mat-dialog-actions>
  `
})
export class ConfirmDialogComponent {
  constructor(
    public dialogRef: MatDialogRef<ConfirmDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {}

  onConfirm() {
    // Close dialog and return 'true'
    this.dialogRef.close(true);
  }

  onCancel() {
    // Close dialog and return nothing (or false)
    this.dialogRef.close(false);
  }
}
```

**Step 2: Opening the Dialog from Parent**
```typescript
import { MatDialog } from '@angular/material/dialog';

export class AppComponent {
  constructor(private dialog: MatDialog) {}

  deleteItem() {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '350px',
      data: { title: 'Confirm Deletion' } // Pass data into dialog
    });

    // Subscribe to the result returned by the dialog
    dialogRef.afterClosed().subscribe(result => {
      if (result === true) {
        console.log('User confirmed delete. Proceeding...');
        // Execute delete logic
      } else {
        console.log('User cancelled.');
      }
    });
  }
}
```

---

### **4. Route Parameters: Snapshot vs. Observable**
**Scenario:** You have a route `/product/:id`. You navigate from Product 1 to Product 2.
*   **Problem:** If the component is reused (for performance), Angular destroys and recreates the component. But if you use `snapshot`, it holds the *old* ID.

**Solution:** Use `paramMap` Observable for scenarios where the user might navigate between routes that use the same component.

**Code:**
```typescript
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({ ... })
export class ProductDetailComponent implements OnInit {
  
  constructor(private route: ActivatedRoute) {}

  ngOnInit() {
    // BAD PRACTICE (Only works on first load)
    // const id = this.route.snapshot.paramMap.get('id');

    // GOOD PRACTICE (Reacts to changes in the URL)
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      console.log('Loading product:', id);
      this.loadProduct(id); // Re-fetch data when ID changes
    });
  }

  loadProduct(id: string | null) {
    // Service call...
  }
}
```

---

### **5. Animations: Making Transitions Smooth**
**Scenario:** You have a list of items. When a new item is added, it should fade in smoothly. When removed, it should slide out.

**Setup:** Import `BrowserAnimationsModule` in `app.config` or `app.module`.

**Component Code:**
```typescript
import { Component } from '@angular/core';
import { trigger, style, transition, animate, query, stagger } from '@angular/animations';

@Component({
  selector: 'app-todo-list',
  template: `
    <button (click)="addItem()">Add Item</button>
    
    <ul>
      <li *ngFor="let item of items" [@fadeSlide]="'in'">
        {{ item }}
      </li>
    </ul>
  `,
  animations: [
    trigger('fadeSlide', [
      transition(':enter', [ // :enter is alias for void => *
        style({ opacity: 0, transform: 'translateY(-20px)' }),
        animate('300ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
      ]),
      transition(':leave', [ // :leave is alias for * => void
        animate('300ms ease-in', style({ opacity: 0, transform: 'translateX(20px)' }))
      ])
    ])
  ]
})
export class TodoListComponent {
  items = ['Task 1', 'Task 2'];

  addItem() {
    this.items.push('New Task ' + Math.random());
  }
}
```

---

### **6. Internationalization (i18n) - Multi-Language Support**
**Scenario:** You need to build an app that switches between English and Spanish without rewriting code.

**Concept:**
1.  Mark static text in HTML with `i18n`.
2.  Run a command to extract text to a `.xlf` file (translation file).
3.  Translate the file.
4.  Build the app for specific languages.

**Template:**
```html
<!-- Mark text for translation -->
<h1 i18n>Welcome to My App</h1>

<!-- You can add a description for the translator -->
<p i18n="@@loginHint">Please log in to continue</p>
```

**Command Line:**
```bash
# Angular Interview Set 10 — ViewEncapsulation, ViewChild, Material Dialogs & i18n
ng extract-i18n --output-path src/locale

# Angular Interview Set 10 — ViewEncapsulation, ViewChild, Material Dialogs & i18n
ng build --configuration=es
```

**Result:** Angular generates separate bundles (e.g., `/dist/en/` and `/dist/es/`). The server serves the correct bundle based on user preference.

---

### **Summary of New Skills**

| Topic | Scenario | Key Takeaway |
| :--- | :--- | :--- |
| **ViewEncapsulation** | CSS Bleeding/Scoping | Controls if styles are global, scoped, or native Shadow DOM. |
| **ViewChild** | Focusing inputs, reading width | Access DOM elements imperatively in `ngAfterViewInit`. |
| **MatDialog** | Confirmation Popups | Pass data in, subscribe to result out. |
| **Route Params** | ID changing in same URL | Use `paramMap` Observable, not `snapshot`, for re-used components. |
| **Animations** | Fade/Slide Lists | Use `@angular/animations` triggers with `:enter`/`:leave`. |
| **i18n** | Multi-language apps | Use `i18n` attribute on static text, extract, and build. |

<!-- examples:start -->
## More examples & practice

The note names six component-level skills. These examples go one step further on each: theming through CSS variables, queries that react to the view, a typed dialog, route params as inputs, a state-based animation, and plural-aware translations.

### Example 1 — Theme a child through CSS custom properties, not `ViewEncapsulation.None`
You want the parent to change the colour of a button inside a reusable component without leaking styles. Custom properties pass through the encapsulation boundary, even `ShadowDom`.
```ts
@Component({
  selector: 'app-badge',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,   // default
  template: `<span class="badge"><ng-content /></span>`,
  styles: `
    :host { display: inline-block; }
    .badge {
      background: var(--badge-bg, #1976d2);   /* default when the parent sets nothing */
      color: var(--badge-fg, white);
      padding: 2px 8px;
      border-radius: 10px;
    }
  `,
})
export class BadgeComponent {}
```
```html
<app-badge>New</app-badge>
<app-badge style="--badge-bg: crimson">Sale</app-badge>
```
```text
"New"  -> blue badge (default)
"Sale" -> red badge (the variable is set on the host and inherited by the inner span)
```
**Why it matters:** the component documents its theme options (`--badge-bg`, `--badge-fg`) and nobody needs `::ng-deep` or global CSS.

### Example 2 — Signal queries: focus when an element appears
`@ViewChild` is `undefined` until the view exists, and an element inside `@if` can appear later. A signal query updates by itself.
```ts
import { Component, ElementRef, computed, effect, signal, viewChild, viewChildren } from '@angular/core';

@Component({
  selector: 'app-search-panel',
  standalone: true,
  template: `
    <button (click)="open.set(!open())">Toggle search</button>

    @if (open()) {
      <input #box placeholder="Search..." />
    }

    @for (tag of tags; track tag) { <span #chip class="chip">{{ tag }}</span> }
    <p>{{ chipCount() }} chips rendered</p>
  `,
})
export class SearchPanelComponent {
  open = signal(false);
  tags = ['angular', 'rxjs', 'signals'];

  box = viewChild<ElementRef<HTMLInputElement>>('box');   // undefined while the input is not rendered
  chips = viewChildren<ElementRef<HTMLElement>>('chip');
  chipCount = computed(() => this.chips().length);

  constructor() {
    effect(() => {
      this.box()?.nativeElement.focus();                  // runs when the input appears
    });
  }
}
```
```text
Initially:            chipCount = 3, box() is undefined
Click "Toggle search": the input renders and receives focus
Click again:          box() is undefined again
```
**Why it matters:** this removes the usual "ViewChild is undefined" bug, because you handle the not-yet-there case with `?.` instead of guessing hook timing.

### Example 3 — A typed `MatDialog` with a result
The note's dialog uses `any` and constructor injection. This version types both the data and the result.
```ts
export interface ConfirmData { title: string; message: string; }

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>{{ data.message }}</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button [mat-dialog-close]="false">Cancel</button>
      <button mat-flat-button color="warn" [mat-dialog-close]="true" cdkFocusInitial>Delete</button>
    </mat-dialog-actions>
  `,
})
export class ConfirmDialogComponent {
  data = inject<ConfirmData>(MAT_DIALOG_DATA);
}
```
```ts
@Component({ selector: 'app-user-row', standalone: true, template: `<button (click)="remove()">Delete</button>` })
export class UserRowComponent {
  private dialog = inject(MatDialog);
  private api = inject(UserApi);
  user = input.required<User>();

  remove() {
    this.dialog
      .open<ConfirmDialogComponent, ConfirmData, boolean>(ConfirmDialogComponent, {
        width: '350px',
        data: { title: 'Delete user', message: `Delete ${this.user().name}?` },
      })
      .afterClosed()
      .pipe(filter(Boolean), switchMap(() => this.api.delete(this.user().id)))
      .subscribe();
  }
}
```
```text
Click Delete -> dialog "Delete Ada?" -> Cancel: nothing happens
Click Delete -> dialog -> Delete: DELETE /api/users/7
```
**Why it matters:** the delete call only exists in the pipeline after `filter(Boolean)`, so it cannot run when the user cancels. `[mat-dialog-close]` replaces the `dialogRef` boilerplate.

### Example 4 — Route params as inputs: why `snapshot` fails
When the user moves from `/product/1` to `/product/2`, Angular normally reuses the same component instance, so `ngOnInit` does not run again and a `snapshot` read stays at `1`.
```ts
// BUG: runs once
ngOnInit() {
  const id = this.route.snapshot.paramMap.get('id');   // stays "1" after navigating to /product/2
  this.loadProduct(id);
}
```
```ts
// FIX: bind the route param to an input and react to it
// app.config.ts: provideRouter(routes, withComponentInputBinding())
@Component({
  selector: 'app-product-detail',
  standalone: true,
  template: `
    @if (product(); as p) { <h1>{{ p.name }}</h1> } @else { <p>Loading...</p> }
  `,
})
export class ProductDetailComponent {
  private api = inject(ProductApi);
  id = input.required<string>();                 // from /product/:id

  product = toSignal(
    toObservable(this.id).pipe(switchMap(id => this.api.get(id)))
  );
}
```
```text
/product/1 -> "Keyboard"
/product/2 -> "Mouse"      (same component instance, new value, old request cancelled)
```
**Why it matters:** the input changes when the URL changes, and `switchMap` cancels a slow request for the previous product.

### Example 5 — A state-based animation (expand and collapse)
The note animates enter and leave. A panel that opens and closes needs states.
```ts
import { animate, state, style, transition, trigger } from '@angular/animations';

@Component({
  selector: 'app-panel',
  standalone: true,
  animations: [
    trigger('expand', [
      state('closed', style({ height: '0', opacity: 0, overflow: 'hidden' })),
      state('open',   style({ height: '*', opacity: 1 })),
      transition('closed <=> open', animate('200ms ease-in-out')),
    ]),
  ],
  template: `
    <button (click)="isOpen.set(!isOpen())">{{ isOpen() ? 'Hide' : 'Show' }} details</button>
    <div [@expand]="isOpen() ? 'open' : 'closed'">
      <ng-content />
    </div>
  `,
})
export class PanelComponent {
  isOpen = signal(false);
}

// app.config.ts
providers: [provideAnimationsAsync()]
```
```text
Click "Show details": the box grows from 0 to its natural height in 200 ms and fades in
Click "Hide details": it shrinks back
```
**Why it matters:** `height: '*'` animates to the content's real height, which plain CSS cannot do from `0`.

> [!TIP]
> In recent Angular versions the animations package is being replaced by native CSS animations with `animate.enter` and `animate.leave`. The trigger syntax above is still widely used and works, so know both.

### Example 6 — i18n: plural forms and `$localize`
Translating a fixed label is easy. Counts and text built in code need ICU expressions and `$localize`.
```html
<h1 i18n="@@cartTitle">Your cart</h1>

<p i18n="@@cartCount">
  {count, plural, =0 {Your cart is empty} =1 {One item in your cart} other {{{ count }} items in your cart}}
</p>

<img src="cart.png" alt="Shopping cart" i18n-alt="@@cartImageAlt" />
```
```ts
const message = $localize`:@@welcomeUser:Welcome back, ${this.userName}:name:!`;
```
```json
{
  "projects": {
    "shop": {
      "i18n": {
        "sourceLocale": "en-US",
        "locales": { "es": { "translation": "src/locale/messages.es.xlf" } }
      },
      "architect": {
        "build": { "options": { "localize": true } }
      }
    }
  }
}
```
```bash
ng extract-i18n --output-path src/locale     # creates messages.xlf from the templates and $localize calls
ng build --localize                          # one bundle per locale: dist/shop/browser/en-US and /es
```
```text
count = 0 (es) -> "Tu carrito esta vacio"
count = 3 (es) -> "3 articulos en tu carrito"
```
**Why it matters:** fixed `@@ids` keep translations stable when the English text is edited, and the ICU plural lets each language apply its own plural rules.

### Practice
1. Which `ViewEncapsulation` would you pick to let a global stylesheet style the inside of a component, and what is the risk?
   **Answer:** `ViewEncapsulation.None`. The component's own styles also become global and can affect other components.
2. Write a `viewChild` that gets a component `ChartComponent` and calls `refresh()` on it when a button is clicked.
   **Answer:**
   ```ts
   chart = viewChild.required(ChartComponent);
   refresh() { this.chart().refresh(); }
   ```
3. Which RxJS operator should `toObservable(this.id).pipe(...)` use to load by id so an old slow response never overwrites a newer one?
   **Answer:** `switchMap`.
<!-- examples:end -->
