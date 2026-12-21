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
