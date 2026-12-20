<!-- part: Complete guides -->
# Angular Event Binding and Component Communication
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
