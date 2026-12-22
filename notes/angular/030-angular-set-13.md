<!-- part: Components, Templates & Communication -->
# Angular Interview Set 13 — switchMap, Pure Pipes, async Pipe & Template Refs
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Choose the right RxJS flattening operator (switchMap, mergeMap, concatMap) and let Angular handle subscriptions (async pipe, pure pipes) to avoid race conditions, leaks and slow change detection.

```mermaid
flowchart TD
    Q["Need to run an inner request?"] --> A{"New value arrives while one is running"}
    A -->|"Cancel the old one"| S["switchMap: search typeahead"]
    A -->|"Run all in parallel"| M["mergeMap: bulk delete"]
    A -->|"Wait in line"| C["concatMap: ordered saves"]
```

### Key points
- **switchMap** cancels the previous inner request; ideal for search boxes.
- **mergeMap** runs all inner requests at once; order of results is not guaranteed.
- **concatMap** queues requests so they run one after another.
- **Pure pipe** reruns only when its input reference changes (the default and cheap).
- **Impure pipe** reruns on every change detection cycle; avoid it.
- **async pipe** subscribes and unsubscribes automatically and works with OnPush.
- **Template reference variable** (`#var`) gives direct access to an element or directive in the template.
- **ng-template, ng-container, ng-content** define lazy markup, group without DOM, and project content.

### Quick example
```typescript
search$ = this.term$.pipe(
  debounceTime(300),
  distinctUntilChanged(),
  switchMap(term => this.http.get<Item[]>(`/api/items?q=${term}`))
);
// template: @for (i of search$ | async; track i.id) { ... }
// typing "Ang" then "Angu" quickly -> the "Ang" request is cancelled
```

> [!TIP]
> Never use `switchMap` for saves or deletes: a cancelled request may leave the server in an unknown state. Use `concatMap` or `exhaustMap` there.
<!-- visual:end -->

Here are more **Basic to Moderate** Angular scenarios with detailed explanations, focusing on common stumbling blocks and best practices.

---

### **1. RxJS Operators: `switchMap` vs `mergeMap` vs `concatMap`**
**Scenario:** You are implementing different types of API interactions, and using the wrong operator causes bugs (e.g., race conditions).

**Detailed Explanation:**
These operators handle "Inner Observables" (API calls) differently.

*   **`switchMap` (The "Cancel Previous"):**
    *   **Use Case:** Search Typeahead (Search Bar).
    *   **Logic:** If a new request comes in, **cancel** the previous unfinished request.
    *   **Scenario:** User types "Ang". Request fires. User types "Angu" before "Ang" returns. "Ang" request is cancelled. Only "Angu" result is used.
    *   **Code:** `searchInput$.pipe(switchMap(term => this.http.get(term)))`

*   **`mergeMap` (The "Parallel"):**
    *   **Use Case:** Deleting multiple items at once.
    *   **Logic:** Run all requests simultaneously. Do not cancel.
    *   **Scenario:** User selects 5 emails and clicks "Delete". You want to fire 5 delete requests at the same time.
    *   **Code:** `selectedIds$.pipe(mergeMap(id => this.http.delete(id)))`

*   **`concatMap` (The "Queue"):**
    *   **Use Case:** Saving sequential data (Order -> Invoice -> Email).
    *   **Logic:** Wait for the current request to finish before starting the next one.
    *   **Scenario:** You must ensure the Order is saved before you try to generate the Invoice.
    *   **Code:** `saveActions$.pipe(concatMap(action => this.http.post(action)))`

---

### **2. Pure vs Impure Pipes (Performance Impact)**
**Scenario:** You create a custom pipe to filter a list of items. Every time you type in an input box, the app freezes for a second.

**Detailed Explanation:**
*   **Pure Pipes (Default):** Angular executes the pipe **only** when the input reference changes. It ignores changes inside the array (e.g., adding an item).
*   **Impure Pipes:** Angular executes the pipe on **every** change detection cycle (every keystroke, mouse move). This is expensive but necessary for mutable data.

**Code Example:**
```typescript
import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'filterList',
  pure: false // WARNING: Setting to false makes it run constantly!
})
export class FilterPipe implements PipeTransform {
  transform(items: any[], filterText: string): any[] {
    console.log('Pipe running...'); 
    // If pure: false, this console log appears constantly in the console.
    // If pure: true (default), it only runs if 'items' reference changes.
    
    return items.filter(item => item.name.includes(filterText));
  }
}
```
**Best Practice:** Avoid Impure Pipes. Instead, filter the data in the Component before passing it to the template.

---

### **3. The `async` Pipe (Automatic Subscriptions)**
**Scenario:** You subscribe to an Observable in the component to get data. You forget to unsubscribe in `ngOnDestroy`, causing a memory leak.

**Detailed Explanation:**
The `async` pipe subscribes to an Observable automatically in the template and **unsubscribes automatically when the component is destroyed**. It also handles marking the component for check (if using OnPush).

**Code Example:**
```typescript
// Component
export class UserComponent {
  // Just define the observable. DO NOT subscribe here.
  users$ = this.userService.getUsers(); 
  
  constructor(private userService: UserService) {}
}
```

```html
<!-- Template -->
<ul>
  <!-- 'async' pipe handles the subscription -->
  <li *ngFor="let user of users$ | async">
    {{ user.name }}
  </li>
</ul>
```

**Advanced Trick:**
If you need the data in both the template *and* the TS code, use the `async` pipe with `ngIf` and store the result in a local template variable.

```html
<div *ngIf="users$ | async as users; else loading">
  <!-- Now 'users' is a plain array available in this div -->
  <p>Total Users: {{ users.length }}</p>
  <ul>
    <li *ngFor="let user of users">{{ user.name }}</li>
  </ul>
</div>

<ng-template #loading>Loading users...</ng-template>
```

---

### **4. Styling: Overriding Child Styles from Parent**
**Scenario:** You are using a 3rd party component (like a Material Button or a reusable UI library) and need to change its internal CSS (e.g., make the button text red), but your styles don't apply.

**Detailed Explanation:**
Angular's `ViewEncapsulation` adds unique attributes to HTML, preventing your parent styles from "reaching inside" the child component.

**Solution 1: `::ng-deep` (Deprecated but widely used)**
This forces a style to penetrate the shadow DOM boundaries.
```css
/* parent.component.css */
/* Applies to ALL buttons inside this component and its children */
::ng-deep .mat-button {
  background-color: red !important;
}
```

**Solution 2: Global Styles (Best Practice)**
Put styles that need to override libraries in the global `styles.css` file (outside the component). This avoids encapsulation entirely.

---

### **5. Reference Variables (`#var`) in Templates**
**Scenario:** You want to access a value from one input field to validate another field, or focus an input from a button click, without writing code in the Component TS file.

**Detailed Explanation:**
Using `#variableName` in HTML creates a reference to that element. You can pass it to functions or use it in other parts of the template.

**Code Example:**
```html
<div>
  <!-- #passwordInput creates a reference to this input -->
  <input type="password" #passwordInput placeholder="Password">

  <!-- We can access the value of the input above directly in the template -->
  <input type="password" placeholder="Confirm Password" 
         [class.error]="passwordInput.value !== confirmPasswordInput.value">

  <input type="password" #confirmPasswordInput placeholder="Confirm Password">

  <!-- We can pass the reference to a function -->
  <button (click)="checkPasswords(passwordInput.value)">Submit</button>
</div>
```

---

### **6. `ng-template`, `ng-container`, and `ng-content` (The Structural Trio)**
**Scenario:** You need to build a highly reusable card component where the header, body, and footer are customizable by the developer using the component.

**Detailed Explanation:**
*   **`ng-content`:** Projects content from the parent into the child.
*   **`ng-template`:** Defines a chunk of HTML that is NOT rendered until explicitly asked.
*   **`ng-container`:** A grouping element that leaves no footprint in the DOM.

**Real-Time Example: A Smart Card Component**

**Child Component (`smart-card.component.ts`):**
```typescript
@Component({
  selector: 'app-smart-card',
  template: `
    <div class="card">
      <div class="header">
        <ng-content select="[card-header]"></ng-content>
      </div>
      
      <div class="body">
        <!-- If the user didn't provide a body, show default -->
        <ng-content select="[card-body]"></ng-content>
      </div>

      <div class="footer">
        <ng-content select="[card-footer]"></ng-content>
      </div>
    </div>
  `
})
export class SmartCardComponent {}
```

**Parent Component Usage:**
```html
<app-smart-card>
  <!-- These attributes match the 'select' queries in the child -->
  <h2 card-header>My Custom Title</h2>
  
  <div card-body>
    <p>This is specific content passed from the parent.</p>
  </div>
  
  <button card-footer (click)="doSomething()">Action</button>
</app-smart-card>
```

<!-- examples:start -->
## More examples & practice

The note describes the flattening operators in words. These examples run them side by side with timings, apply `exhaustMap` to a save button, replace an impure filter pipe with a signal, model loading and error states with the `async` pipe, and theme a child with CSS variables.

### Example 1 — The four flattening operators, side by side
The source emits 1, 2, 3 at 50 ms, 100 ms and 150 ms. The work for item 1 takes 300 ms, for the others 100 ms. Same input, different operator, different result.
```ts
import { interval, map, take, timer, switchMap, mergeMap, concatMap, exhaustMap } from 'rxjs';

const source$ = interval(50).pipe(take(3), map(i => i + 1));      // 1 at 50ms, 2 at 100ms, 3 at 150ms
const work = (id: number) =>
  timer(id === 1 ? 300 : 100).pipe(map(() => `done ${id}`));

source$.pipe(switchMap(work)).subscribe(v => console.log('switchMap:', v));
source$.pipe(mergeMap(work)).subscribe(v => console.log('mergeMap: ', v));
source$.pipe(concatMap(work)).subscribe(v => console.log('concatMap:', v));
source$.pipe(exhaustMap(work)).subscribe(v => console.log('exhaustMap:', v));
```
```text
switchMap: done 3                       (1 and 2 were cancelled by newer values)
mergeMap:  done 2, done 3, done 1       (all run at once, fastest first)
concatMap: done 1, done 2, done 3       (strict queue, total about 500 ms)
exhaustMap: done 1                      (2 and 3 were ignored while 1 was running)
```
**Why it matters:** choose by the question "what should happen to a new value while the old work runs": cancel the old (`switchMap`), run both (`mergeMap`), wait (`concatMap`) or ignore the new (`exhaustMap`).

### Example 2 — `exhaustMap` stops double submits
A user who clicks Save twice should not create two orders. `exhaustMap` ignores clicks while the first request is still running.
```ts
@Component({
  selector: 'app-order-form',
  standalone: true,
  template: `
    <button (click)="save$.next()" [disabled]="saving()">
      {{ saving() ? 'Saving...' : 'Save order' }}
    </button>
  `,
})
export class OrderFormComponent {
  private http = inject(HttpClient);
  save$ = new Subject<void>();
  saving = signal(false);

  constructor() {
    this.save$.pipe(
      tap(() => this.saving.set(true)),
      exhaustMap(() =>
        this.http.post<Order>('/api/orders', this.buildOrder()).pipe(
          catchError(() => EMPTY),                       // keep the pipeline alive after an error
          finalize(() => this.saving.set(false))
        )
      ),
      takeUntilDestroyed()
    ).subscribe(order => console.log('Saved order', order.id));
  }

  private buildOrder() { return { items: [1, 2] }; }
}
```
```text
Click, click, click within 200 ms -> 1 x POST /api/orders
Server answers                    -> button is enabled again
```
**Why it matters:** `catchError` goes inside `exhaustMap`. If it were outside, the first error would end the whole stream and the button would stop working.

### Example 3 — Replace an impure filter pipe with `computed`
The note's `filterList` pipe is impure to see array changes, and it runs on every change detection. A computed signal reruns only when the list or the text changes.
```ts
@Component({
  selector: 'app-user-filter',
  standalone: true,
  template: `
    <input [value]="text()" (input)="text.set($any($event.target).value)" placeholder="Filter" />
    <button (click)="add()">Add user</button>
    <ul>
      @for (u of visible(); track u.id) { <li>{{ u.name }}</li> }
    </ul>
    <p>{{ visible().length }} of {{ users().length }} shown</p>
  `,
})
export class UserFilterComponent {
  users = signal<User[]>([{ id: 1, name: 'Ada' }, { id: 2, name: 'Alan' }, { id: 3, name: 'Grace' }]);
  text = signal('');

  visible = computed(() => {
    console.log('filtering...');
    const t = this.text().toLowerCase();
    return this.users().filter(u => u.name.toLowerCase().includes(t));
  });

  add() {
    this.users.update(list => [...list, { id: list.length + 1, name: 'New user' }]);
  }
}
```
```text
Typing "a": "filtering..." is logged once per keystroke
Mouse moves, other clicks: nothing is logged
Click "Add user": logged once, the list updates
```
**Why it matters:** with a pure pipe, `users.push(...)` is not seen. With a signal you replace the array, and the result is cached between changes.

### Example 4 — A loading, error and data view-model with the `async` pipe
Showing a spinner and an error message without subscribing yourself: one observable carries all three states.
```ts
type UsersVm =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; users: User[] };

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [AsyncPipe],
  template: `
    @if (vm$ | async; as vm) {
      @switch (vm.status) {
        @case ('loading') { <p>Loading users...</p> }
        @case ('error')   { <p class="error">{{ vm.message }}</p> }
        @case ('ready') {
          <p>Total users: {{ vm.users.length }}</p>
          <ul>
            @for (u of vm.users; track u.id) { <li>{{ u.name }}</li> }
          </ul>
        }
      }
    }
  `,
})
export class UsersComponent {
  private api = inject(UserService);

  vm$: Observable<UsersVm> = this.api.getUsers().pipe(
    map((users): UsersVm => ({ status: 'ready', users })),
    startWith<UsersVm>({ status: 'loading' }),
    catchError(() => of<UsersVm>({ status: 'error', message: 'Could not load users' }))
  );
}
```
```text
t=0     Loading users...
t=1s    Total users: 3, then the list
(on failure) Could not load users
```
**Why it matters:** `vm.users` only exists inside the `'ready'` case, so the compiler stops you from reading it while loading. The `async` pipe unsubscribes when the component is destroyed.

### Example 5 — Style a library component without `::ng-deep`
The note offers `::ng-deep` (deprecated) or global styles. Many libraries expose CSS variables. Your own components can too, and the parent sets them from its own stylesheet.
```css
/* parent.component.css */
:host {
  --btn-bg: #c62828;
  --btn-radius: 2px;
}

app-action-button.danger {
  --btn-bg: darkred;
}
```
```ts
@Component({
  selector: 'app-action-button',
  standalone: true,
  template: `<button><ng-content /></button>`,
  styles: `
    button {
      background: var(--btn-bg, #1976d2);
      border-radius: var(--btn-radius, 6px);
      color: white;
      border: 0;
      padding: 8px 16px;
    }
  `,
})
export class ActionButtonComponent {}
```
```html
<app-action-button>Save</app-action-button>
<app-action-button class="danger">Delete</app-action-button>
```
```text
Save   -> red (#c62828), radius 2px  (inherited from :host of the parent)
Delete -> darkred
```
**Why it matters:** custom properties inherit through the DOM, so no style needs to break into the child's encapsulation.

> [!TIP]
> Angular Material components expose theme tokens (CSS variables) in recent versions. Use them before reaching for `::ng-deep`.

### Practice
1. Template reference variable on a component: add a `Timer` child with `start()` and a button in the parent that starts it, with no code in the parent class.
   **Answer:**
   ```html
   <app-timer #t />
   <button (click)="t.start()">Start</button>
   ```
   `#t` refers to the component instance, so its public methods can be called from the template.
2. Which flattening operator would you use for a typeahead search, a "delete selected items" action, and an ordered chat message send?
   **Answer:** `switchMap` for the search, `mergeMap` for the bulk delete, `concatMap` for ordered messages.
3. Why is `{{ getItems() }}` in a template worse than `{{ items() }}` where `items` is a signal or `computed`?
   **Answer:** a method is called on every change detection run and may return a new array each time. A computed signal is cached until its dependencies change.
<!-- examples:end -->
