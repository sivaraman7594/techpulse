<!-- part: Components, Templates & Communication -->
# Event Binding & Component Communication — 7 Questions with Scenarios
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Event binding sends user actions from the view to the component, and @Input / @Output (or services) move data between components. Data goes down through inputs and events go up through outputs.

```mermaid
sequenceDiagram
    participant P as Parent
    participant C as Child
    P->>C: [item]=value (Input)
    C-->>P: (saved)=handler (Output emit)
    P->>P: update state
    P->>C: new Input value
```

### Key points
- **Event binding**: `(click)="fn()"` is one-way, view to component.
- **(click) vs (change)**: click fires on the action, change fires when a value is committed.
- **$event**: carries the event payload; pass template values as arguments too.
- **@Input**: parent passes data down to a child.
- **@Output + EventEmitter**: child notifies the parent upward.
- **Template reference variable**: `#ref` gives direct access to an element or child in the template.
- **Shared service**: for unrelated components, use a service with a Subject or signal.

### Quick example
```typescript
@Component({
  selector: 'app-child',
  standalone: true,
  template: `<button (click)="saved.emit(item)">Save {{ item }}</button>`
})
export class ChildComponent {
  @Input() item = '';
  @Output() saved = new EventEmitter<string>();
}
// Parent: <app-child item="A" (saved)="onSaved($event)" />
// Click -> onSaved('A')
```

> [!TIP]
> Do not mutate an @Input from the child; emit an event and let the parent own the state.
<!-- visual:end -->

Here is a detailed explanation and real-time scenario examples for the **7 questions regarding Angular Event Binding and Component Communication**.

---

### 1. What are event bindings in Angular?

**Explanation:**
Event binding allows you to listen to user actions (like keystrokes, mouse clicks, or touches) and respond to them. It is a **one-way data binding** mechanism that flows from the View (HTML Template) to the Component (TypeScript Class). The syntax uses parentheses `()` around the event name.

**Real-Time Scenario:**
A user clicks a "Add to Cart" button. The application needs to detect this click to update the cart count.

**Sample Code:**
```html
<!-- HTML Template -->
<button (click)="addToCart()">Add to Cart</button>
```
```typescript
// Component
addToCart() {
  this.cartCount++;
  console.log('Item added!');
}
```

---

### 2. What is the difference between (click) and (change)?

**Explanation:**
Both handle user interactions, but they trigger at different times and for different purposes.

*   **`(click)`**: Fires when the user clicks an element (usually a button or a link). It is about the **action** of clicking.
*   **`(change)`**: Fires when the value of an input element changes **and** the user commits the change (usually by moving focus away or pressing enter). It is about the **data change**.

**Real-Time Scenario:**
*   **(click):** A "Submit" button. It doesn't matter if the data changed or not; the user is explicitly saying "Do this now."
*   **(change):** A Dropdown Menu for "Country Selection". You only want to trigger the "Load States" function *after* the user has finished selecting the country, not while they are just browsing the list.

**Code Comparison:**
```html
<!-- Click: Fires immediately on mouse release -->
<button (click)="submitForm()">Submit</button>

<!-- Change: Fires only when user picks a new option and closes dropdown -->
<select (change)="onCountryChange($event)">
  <option value="USA">USA</option>
  <option value="UK">UK</option>
</select>
```

---

### 3. How do you pass data with event binding?

**Explanation:**
You can pass data to your event handler method in two ways:
1.  Using the `$event` object (which contains all info about the event).
2.  Passing specific values directly from the template.

**Real-Time Scenario:**
A list of products. When the user clicks "Delete", you need to pass the specific `product.id` to the delete function so the app knows which one to remove.

**Sample Code:**
```html
<!-- Passing the whole event object -->
<input (keyup)="onKey($event)">

<!-- Passing specific data (Product ID) -->
<button (click)="deleteProduct(product.id)">Delete</button>
```
```typescript
onKey(event: KeyboardEvent) {
  console.log(event.target.value); // logs the input value
}

deleteProduct(id: number) {
  this.service.delete(id);
}
```

---

### 4. What is two-way data binding?

**Explanation:**
Two-way data binding keeps the Model (Component) and the View (Template) in sync automatically. If you change the data in the component, the view updates. If the user changes the data in the view (input), the component updates immediately.
It uses the "Banana in a Box" syntax: `[()]`.

**Real-Time Scenario:**
A "Profile Settings" page. When the user types their name into an input box, the preview text on the same page updates instantly, letter by letter.

**Sample Code:**
```html
<input [(ngModel)]="userName" placeholder="Enter name">
<p>Hello, {{ userName }}!</p>
```
*(Note: Requires `FormsModule` to be imported).*

---

### 5. What is EventEmitter?

**Explanation:**
`EventEmitter` is a class used in Angular components to create custom events. It is primarily used by child components to emit data to their parent components. It acts like a radio station: the child broadcasts (emits), and the parent listens (subscribes).

**Real-Time Scenario:**
A generic "Star Rating" component. The component doesn't know what to do when a star is clicked (maybe save to DB, maybe just log it). It just emits the value (e.g., 4 stars) to the parent component to handle the logic.

---

### 6. How do child components communicate with parent components?

**Explanation:**
Child-to-Parent communication is achieved using the `@Output` decorator and `EventEmitter`.
1.  Child creates an `@Output` property.
2.  Child calls `.emit(data)` when something happens.
3.  Parent binds to this property in the HTML using parentheses `()`.

**Real-Time Scenario:**
A "Terms and Conditions" modal (Child).
*   The modal has an "Accept" button.
*   When clicked, the Modal emits an event `accepted`.
*   The Main App (Parent) catches this event and unlocks the "Continue" button.

**Sample Code:**
**Child Component (child.component.ts):**
```typescript
@Output() newItemEvent = new EventEmitter<string>();

addNewItem(value: string) {
  this.newItemEvent.emit(value);
}
```
**Child HTML:**
```html
<button (click)="addNewItem('Item 1')">Add Item</button>
```
**Parent HTML:**
```html
<app-child (newItemEvent)="handleItem($event)"></app-child>
```

---

### 7. What are @Input and @Output decorators?

**Explanation:**
These are the main mechanisms for component interaction.
*   **`@Input`:** Used to pass data **INTO** a child component. (Parent -> Child). It is a property binding `[property]`.
*   **`@Output`:** Used to send data **OUT OF** a child component. (Child -> Parent). It is an event binding `(event)`.

**Real-Time Scenario:**
A **User Card Component**.
*   **@Input (`user`):** The parent sends the user's profile data (Name, Image) into the card to display it.
*   **@Output (`editUser`):** When the "Edit" button on the card is clicked, the card emits the user ID back to the parent so the parent can open the edit form.

**Visual Representation:**
```text
PARENT COMPONENT
   |
   |  [user] (Data)  ----->  @Input  --->  CHILD COMPONENT
   |
   |  (edit) (Event) <-----  @Output <----
```

<!-- examples:start -->
## More examples & practice

The note explains event binding and component communication with short snippets. These examples add typed event handlers, a complete child component for the star-rating and terms-modal scenarios, and a shared service for unrelated components.

### Example 1 — Typed event handlers, key filters and template reference variables
Q3 reads `event.target.value`, which does not compile in strict TypeScript because `target` is an `EventTarget`. Here are the correct typed handlers, plus `keyup.enter`, `#ref` variables and stopping an event from bubbling.
```html
<!-- template reference variable: read the input without any component field -->
<input #nameInput placeholder="Add a name"
       (keyup.enter)="addName(nameInput.value); nameInput.value = ''">

<!-- (input) fires on every keystroke, (change) only when the value is committed -->
<input placeholder="Live preview" (input)="onType($event)">
<p>Preview: {{ preview }}</p>

<select (change)="onCountryChange($event)">
  <option value="USA">USA</option>
  <option value="UK">UK</option>
</select>

<!-- bubbling: a click on the button also reaches the div unless stopped -->
<div (click)="log('outer div')">
  <button (click)="onInner($event)">Inner button</button>
</div>

<a href="/help" (click)="openHelp($event)">Help</a>
```
```ts
names: string[] = [];
preview = '';

addName(name: string) { if (name.trim()) this.names.push(name.trim()); }

onType(event: Event) {
  this.preview = (event.target as HTMLInputElement).value.toUpperCase();
}
onCountryChange(event: Event) {
  const country = (event.target as HTMLSelectElement).value;
  console.log('Load states for', country);
}
onInner(event: MouseEvent) {
  event.stopPropagation();          // the outer div handler will NOT run
  this.log('inner button');
}
openHelp(event: MouseEvent) {
  event.preventDefault();           // stop the browser from following the link
  this.showHelp = true;
}
log(source: string) { console.log('Clicked:', source); }
```
Clicking "Inner button" prints `Clicked: inner button` only. Without `stopPropagation()` it would also print `Clicked: outer div`.

**Why it matters:** `keyup.enter` removes the need to check `event.key` in code, and a `#ref` avoids extra state for simple cases.

### Example 2 — A reusable star rating with @Input and @Output (Q5, Q7)
Q5 describes the star rating but shows no code. The child only displays and announces. The parent decides what a rating means.
```ts
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-star-rating',
  standalone: true,
  template: `
    @for (star of stars; track star) {
      <button type="button" (click)="rate(star)">{{ star <= value ? '★' : '☆' }}</button>
    }
  `
})
export class StarRatingComponent {
  @Input() value = 0;                                // data comes in
  @Output() rated = new EventEmitter<number>();      // events go out
  stars = [1, 2, 3, 4, 5];

  rate(star: number) { this.rated.emit(star); }      // do not change `value` here
}

@Component({
  selector: 'app-movie',
  standalone: true,
  imports: [StarRatingComponent],
  template: `
    <h3>Dune</h3>
    <app-star-rating [value]="movieRating" (rated)="onRated($event)" />
    <p>Your rating: {{ movieRating }}</p>
  `
})
export class MovieComponent {
  movieRating = 0;
  onRated(rating: number) {
    this.movieRating = rating;       // parent owns the state
    // this.api.saveRating(movieId, rating).subscribe();
  }
}
```
Clicking the 4th star shows `★★★★☆` and `Your rating: 4`.

**Why it matters:** the same star component can be used to save to a database in one page and only filter a list in another.

### Example 3 — Terms and Conditions modal with the modern output() (Q6)
The scenario in Q6 (modal emits `accepted`, parent unlocks "Continue") written with the function-based API available since Angular 17.3, and a signal in the parent.
```ts
import { Component, output, signal } from '@angular/core';

@Component({
  selector: 'app-terms-modal',
  standalone: true,
  template: `
    <p>Please read and accept the terms.</p>
    <button (click)="accepted.emit()">Accept</button>
  `
})
export class TermsModalComponent {
  accepted = output<void>();         // no payload needed
}

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [TermsModalComponent],
  template: `
    <app-terms-modal (accepted)="termsAccepted.set(true)" />
    <button [disabled]="!termsAccepted()">Continue</button>
  `
})
export class SignupComponent {
  termsAccepted = signal(false);
}
```
The Continue button is disabled until the user clicks Accept, then it becomes enabled.

> [!TIP]
> `output()` has the same template syntax as `@Output()`: `(accepted)="..."`. Only the class side changes.

### Example 4 — Unrelated components sharing a cart count through a service
A product button and the page header are not parent and child, so `@Input` and `@Output` cannot connect them. A root service with a signal can.
```ts
import { Injectable, computed, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class CartService {
  private items = signal<string[]>([]);
  readonly count = computed(() => this.items().length);

  add(name: string) { this.items.update(list => [...list, name]); }
}

@Component({
  selector: 'app-product',
  standalone: true,
  template: `<button (click)="cart.add('Keyboard')">Add to Cart</button>`
})
export class ProductComponent {
  cart = inject(CartService);
}

@Component({
  selector: 'app-header',
  standalone: true,
  template: `<span>Cart ({{ cart.count() }})</span>`
})
export class HeaderComponent {
  cart = inject(CartService);
}
```
After two clicks on "Add to Cart" the header shows `Cart (2)`, with no event wiring between the two components.

**Why it matters:** both components get the same instance because the service is `providedIn: 'root'`.

### Practice
1. Run `search()` only when the user presses Enter in a text box.
   **Answer:** `<input (keyup.enter)="search()">`
2. A child edits a copy of its `@Input() user` and the parent still shows old data. Where should the saved user go?
   **Answer:** the child emits it: `@Output() saved = new EventEmitter<User>();` and `this.saved.emit(updatedUser)`. The parent replaces its own `user` in `(saved)="user = $event"`.
3. You need the text of an input only when a button is clicked. Which two options avoid `[(ngModel)]`?
   **Answer:** a template reference variable (`<input #q> <button (click)="search(q.value)">`) or a `FormControl`.
<!-- examples:end -->
