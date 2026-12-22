<!-- part: React vs Angular -->
# React vs Angular — Architect's Comparison, Decision Matrix & Code
> From your notes · React vs Angular · updated 5 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> An architect's comparison of React (an unopinionated view library) and Angular (an opinionated full framework): philosophy, a feature table, Virtual DOM vs Ivy, one-way vs two-way binding, learning curve, side-by-side component code and a decision matrix. Choose by team size, skills and project lifespan, not by which is "better".

```mermaid
flowchart TD
    Q["React vs Angular"] --> P["Philosophy"]
    Q --> T["Feature table"]
    Q --> D["Deep dive"]
    Q --> C["Component code"]
    Q --> M["Decision matrix"]
    P --> P1["React: library, flexible"]
    P --> P2["Angular: framework, structured"]
    D --> D1["Virtual DOM vs Ivy"]
    D --> D2["One-way vs two-way binding"]
    D --> D3["Learning curve and teams"]
    M --> M1["React: flexibility, React Native"]
    M --> M2["Angular: enterprise, 20+ devs"]
```

### Key points
- **Philosophy**: React is a library you assemble (engine only); Angular is a platform with router, HTTP, forms, DI and testing included.
- **Language**: Angular mandates TypeScript; React works with JavaScript or TypeScript.
- **Syntax**: React uses JSX (HTML in JavaScript, `map` and ternaries); Angular uses templates with `*ngIf` and `*ngFor`.
- **Rendering**: React diffs a Virtual DOM and patches only changes; Angular's Ivy compiler emits optimized Incremental DOM instructions.
- **Binding**: React is one-way (props down, callbacks up) and easy to debug; Angular offers two-way binding via `[(ngModel)]`.
- **Dependency injection**: built into Angular (hierarchical); React relies on context or libraries.
- **Learning curve**: React is productive in a day but causes decision fatigue (state, routing); Angular is steep (TypeScript, RxJS, decorators) but consistent.
- **Choose React** for flexibility, highly dynamic UIs, React Native sharing and micro-frontends.
- **Choose Angular** for enterprise scale, large teams, standardization and strict typing or OOP.

### Quick example
```tsx
// React: fetch users, JavaScript logic inside JSX
function UserList() {
  const [users, setUsers] = useState<{ id: number; name: string }[]>([]);
  useEffect(() => {
    fetch("/api/users").then(r => r.json()).then(setUsers);
  }, []);
  return users.length === 0
    ? <p>No users found</p>
    : <ul>{users.map(u => <li key={u.id}>{u.name}</li>)}</ul>;
}
// Angular: same view as <p *ngIf="!users.length">No users found</p>
// and <li *ngFor="let u of users">{{ u.name }}</li>, with HttpClient injected
```

> [!TIP]
> Answer with a decision rule, not a winner: "Angular for large enterprise teams needing consistency, React when flexibility matters."
<!-- visual:end -->

As a Senior Architect, the decision between React and Angular is rarely about which is "better" globally, but which is the correct tool for your specific organizational context, team skillset, and project requirements.

Here is a comprehensive breakdown of the differences between React and Angular, categorized by architectural concern.

### 1. The Core Philosophical Difference

*   **React (The Library):** React is a **library**, not a framework. It focuses on doing one thing exceptionally well: rendering views. It leaves routing, state management, and data fetching to the developer to choose. It is "Unopinionated."
    *   *Architectural Analogy:* React gives you the engine, wheels, and steering wheel. You have to buy the chassis, seats, and radio separately from third-party vendors.
*   **Angular (The Framework):** Angular is a full-fledged **platform/framework**. It provides everything you need out of the box: routing, HTTP client, forms, testing utilities, and strict coding patterns. It is "Opinionated."
    *   *Architectural Analogy:* Angular is a fully assembled car straight from the factory. You can drive it immediately, but modifying the engine requires specific knowledge of that manufacturer.

---

### 2. Complete Comparison Table

| Feature | React | Angular |
| :--- | :--- | :--- |
| **Type** | JavaScript Library (View Layer only). | Full-fledged Framework (MVC/MVVM). |
| **Architecture** | Component-based. No built-in structure (Relies on Redux/Context). | Component-based. Built-in MVC pattern. |
| **Language** | JavaScript (ES6+) or TypeScript (Optional but recommended). | TypeScript (Mandatory/First-class citizen). |
| **Rendering** | **Virtual DOM** (Updates a copy of the DOM first, then syncs changes). | **Real DOM** (Updates the actual browser DOM directly) + Incremental DOM (Ivy). |
| **Data Binding** | **One-way binding** (Data flows down, events flow up). More predictable. | **Two-way binding** (Model changes update View automatically, and vice versa). |
| **Syntax** | **JSX** (HTML written inside JavaScript). | **HTML Templates** (HTML with Angular directives like `*ngIf`). |
| **Performance** | High performance due to Virtual DOM optimization. | Great performance now (Ivy Engine), but initial load slightly heavier. |
| **Dependency Injection** | No built-in DI. Relies on module system or libraries (InversifyJS). | Built-in Hierarchical Dependency Injection. |
| **Tooling** | Create React App, Vite, Next.js (Ecosystem tools). | Angular CLI (Official, powerful, generates code/blueprints). |
| **Learning Curve** | **Moderate.** Easy to start, hard to master ecosystem (Redux, Sagas). | **Steep.** Must learn TypeScript, RxJS, Decorators, and Angular syntax simultaneously. |
| **Testing** | Relies on community tools (Jest, React Testing Library). | Built-in tools (Jasmine, Karma, Protractor/Cypress integration). |
| **Mobile Solution** | React Native (Native mobile apps). | Ionic (Hybrid apps) or NativeScript. |
| **Opinionation** | Low. You build the stack. | High. Decisions are made for you. |
| **Ecosystem** | Massive community, huge library of 3rd party components. | Strong enterprise community, official libraries. |

---

### 3. Deep Dive: Architectural Concepts

#### A. DOM Manipulation (Virtual DOM vs. Real DOM)
*   **React (Virtual DOM):** When state changes in React, it creates a lightweight "Virtual" representation of the UI. It compares this new tree with the previous one (Diffing). It calculates the minimal number of changes required and updates *only* those specific parts of the real browser DOM.
    *   *Benefit:* Very fast updates, especially in apps with frequent data changes.
*   **Angular (Real DOM + Ivy):** Traditionally, Angular updated the Real DOM directly, which was slower. However, modern Angular uses the **Ivy Engine**. It compiles components into highly optimized instructions. It skips the "Virtual DOM" overhead and directly manipulates the DOM efficiently using a technique called Incremental DOM.

#### B. Data Binding (One-Way vs. Two-Way)
*   **React (One-Way):** Data flows in one direction (Parent -> Child).
    *   *Code:* `<Child data={parentState} />`
    *   *Reasoning:* It makes debugging easier. You always know *where* data came from. To change data, you must pass a callback function down.
*   **Angular (Two-Way):** The Model and View are synchronized automatically.
    *   *Code:* `<input [(ngModel)]="userName">`
    *   *Reasoning:* Rapid development. If you type in the input, the variable `userName` updates instantly. If code changes `userName`, the input updates.

#### C. Learning Curve & Team Dynamics
*   **React:** You can be productive in a day. You write JS and HTML together. However, as your app grows, *you* must decide how to handle state (Context? Redux? Zustand?), routing, and API calls. This "decision fatigue" is an architectural risk for junior teams.
*   **Angular:** You cannot just "start coding." You must understand Angular's specific patterns (Modules, Services, Decorators). It is harder initially, but once learned, teams follow a strict, consistent pattern. This is ideal for large teams where developers move between projects frequently.

---

### 4. Code Comparison: A Simple Component

#### React Component (JSX)
JSX allows writing HTML inside JavaScript. It uses standard JavaScript logic for loops and conditions.

```jsx
// React: UserList.jsx
import React, { useState, useEffect } from 'react';

function UserList() {
  const [users, setUsers] = useState([]);

  useEffect(() => {
    // Fetching data
    fetch('/api/users')
      .then(res => res.json())
      .then(data => setUsers(data));
  }, []);

  return (
    <div>
      <h1>User List</h1>
      {/* JavaScript logic inside HTML */}
      {users.length === 0 ? (
        <p>No users found</p>
      ) : (
        <ul>
          {users.map(user => (
            <li key={user.id}>{user.name}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

#### Angular Component (TypeScript + Template)
Angular separates logic (Class) from view (HTML Template). It uses specific directives (`*ngFor`, `*ngIf`).

```typescript
// Angular: user-list.component.ts
import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-user-list',
  template: `
    <div>
      <h1>User List</h1>
      <!-- Angular Directives -->
      <p *ngIf="users.length === 0">No users found</p>
      <ul>
        <li *ngFor="let user of users">
          {{ user.name }}
        </li>
      </ul>
    </div>
  `
})
export class UserListComponent implements OnInit {
  users: any[] = [];

  constructor(private http: HttpClient) {} // Dependency Injection

  ngOnInit() {
    this.http.get<any[]>('/api/users').subscribe(data => {
      this.users = data;
    });
  }
}
```

---

### 5. Architect's Decision Matrix: When to Choose What?

#### Choose **React** if:
1.  **You need flexibility:** You want to choose the best libraries for your specific needs (e.g., a specific state manager or router).
2.  **Performance is critical:** The app is highly dynamic with many frequent state updates (e.g., a trading dashboard, interactive visualizations).
3.  **Team Skills:** Your team is strong in JavaScript and prefers functional programming concepts.
4.  **Mobile Development:** You plan to share code with a React Native mobile app.
5.  **Micro-frontends:** React's lack of opinionation makes it easier to integrate small pieces into an existing legacy app.

#### Choose **Angular** if:
1.  **Enterprise Scale:** You are building a massive application (ERP, CRM, Healthcare systems) that will last 5-10 years. Angular's structure prevents the code from turning into "spaghetti code" over time.
2.  **Large Teams:** You have 20+ developers. Angular's strict structure ensures everyone writes code exactly the same way.
3.  **Standardization:** You want a "batteries-included" solution where the router, forms, and HTTP client are officially supported and don't require researching 3rd party options.
4.  **TypeScript First:** Your organization mandates strict typing and OOP patterns (Dependency Injection, Decorators).
5.  **Consistency:** You want to avoid the "Javascript Fatigue" of constantly having to choose new libraries.

### Summary
*   **React** is a **Library** for building UIs. It favors **flexibility** and **functional programming**. It requires you to build the architecture yourself.
*   **Angular** is a **Framework** for building applications. It favors **structure** and **object-oriented programming**. It provides the architecture for you.

<!-- examples:start -->
## More examples & practice

The note compares binding, DI and structure in words and with one user list. These examples show the same ideas in code: one-way vs two-way binding, parent and child communication, dependency injection, and shared state, written in modern React and Angular.

### Example 1 — One-way vs two-way binding, side by side
Two-way binding is just a property binding plus an event binding. Seeing that makes the difference with React's controlled input much smaller.

React (the data flows down, the event flows up, and you write both):
```tsx
import { useState } from "react";

export function NameForm() {
  const [userName, setUserName] = useState("");
  return (
    <>
      <input value={userName} onChange={(e) => setUserName(e.target.value)} />
      <p>Hello, {userName}</p>
    </>
  );
}
```
Angular (standalone component, `[(ngModel)]` does both parts):
```ts
import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";

@Component({
  selector: "app-name-form",
  standalone: true,
  imports: [FormsModule],
  template: `
    <input [(ngModel)]="userName" />
    <!-- the line above is shorthand for: -->
    <input [ngModel]="userName" (ngModelChange)="userName = $event" />
    <p>Hello, {{ userName }}</p>
  `,
})
export class NameFormComponent {
  userName = "";
}
```
```text
Typing "Asha" -> the paragraph shows "Hello, Asha" in both versions
```
**Why it matters:** Angular's "two-way" is syntax sugar. The value is still set by an explicit event, so debugging is not as different from React as the table suggests.

### Example 2 — Parent and child communication
The note says in React "you pass a callback down". Angular does the same with an output event. Here is a `Counter` child that shows a value and asks the parent to change it.

React:
```tsx
import { useState } from "react";

function Counter({ value, onChange }: { value: number; onChange: (next: number) => void }) {
  return <button onClick={() => onChange(value + 1)}>Clicked {value}</button>;
}

export function Parent() {
  const [count, setCount] = useState(0);
  return (
    <>
      <Counter value={count} onChange={setCount} />
      <p>Parent sees: {count}</p>
    </>
  );
}
```
Angular 17.2+ (signal-based `input()` and `output()`):
```ts
import { Component, input, output, signal } from "@angular/core";

@Component({
  selector: "app-counter",
  standalone: true,
  template: `<button (click)="changed.emit(value() + 1)">Clicked {{ value() }}</button>`,
})
export class CounterComponent {
  value = input.required<number>();   // like a prop
  changed = output<number>();         // like an onChange callback
}

@Component({
  selector: "app-parent",
  standalone: true,
  imports: [CounterComponent],
  template: `
    <app-counter [value]="count()" (changed)="count.set($event)" />
    <p>Parent sees: {{ count() }}</p>
  `,
})
export class ParentComponent {
  count = signal(0);
}
```
**Why it matters:** In both frameworks the child never changes the parent's data directly. It reports, and the parent decides.

### Example 3 — Dependency injection: built in vs built with Context
Angular gives you DI. In React you can get the same testability by putting a service object in Context.

Angular (service plus `inject`):
```ts
import { Injectable, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";

export interface User { id: number; name: string }

@Injectable({ providedIn: "root" })
export class UserApi {
  private http = inject(HttpClient);
  list() { return this.http.get<User[]>("/api/users"); }
}

// In a component:  private api = inject(UserApi);
// In a test:       providers: [{ provide: UserApi, useValue: fakeApi }]
```
React (a typed context holds the service; tests pass a fake):
```tsx
import { createContext, ReactNode, useContext } from "react";

interface User { id: number; name: string }
interface UserApi { list(): Promise<User[]> }

const realApi: UserApi = {
  list: () => fetch("/api/users").then((r) => r.json()),
};

const ApiContext = createContext<UserApi>(realApi); // default = the real service

export const useUserApi = () => useContext(ApiContext);

export function ApiProvider({ api, children }: { api: UserApi; children: ReactNode }) {
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}

// In a test:
// render(<ApiProvider api={{ list: async () => [{ id: 1, name: "Test" }] }}><UserList /></ApiProvider>);
```
**Why it matters:** The React version is about 10 lines, so "React has no DI" is less a limit than a choice you build yourself.

### Example 4 — Sharing state between unrelated components
Angular uses a service holding a signal. React uses a small store; Zustand is the usual pick. Both examples keep a shopping cart.

Angular:
```ts
import { Injectable, computed, signal } from "@angular/core";

export interface CartItem { sku: string; price: number; qty: number }

@Injectable({ providedIn: "root" })
export class CartStore {
  private items = signal<CartItem[]>([]);
  readonly all = this.items.asReadonly();
  readonly total = computed(() => this.items().reduce((s, i) => s + i.price * i.qty, 0));

  add(item: CartItem) {
    this.items.update((list) => [...list, item]);
  }
}
// Any component:  cart = inject(CartStore);   template: {{ cart.total() }}
```
React with Zustand:
```tsx
import { create } from "zustand";

interface CartItem { sku: string; price: number; qty: number }
interface CartState {
  items: CartItem[];
  add: (item: CartItem) => void;
}

export const useCart = create<CartState>((set) => ({
  items: [],
  add: (item) => set((s) => ({ items: [...s.items, item] })),
}));

// Select only what you need, so the component re-renders only when the total changes
export function CartTotal() {
  const total = useCart((s) => s.items.reduce((sum, i) => sum + i.price * i.qty, 0));
  return <p>Total: {total}</p>;
}
```
```text
add({ sku: "A", price: 10, qty: 2 }) then add({ sku: "B", price: 5, qty: 1 })  ->  Total: 25
```
**Why it matters:** This is the "decision fatigue" from the note in practice: Angular has one standard way, React has several (Context, Redux Toolkit, Zustand, Jotai).

### Practice
1. Rewrite `[(ngModel)]="userName"` without the banana-in-a-box syntax.
   **Answer:** `[ngModel]="userName" (ngModelChange)="userName = $event"`.
2. In React, why do you write `onChange={(e) => setUserName(e.target.value)}` for an input that has `value`?
   **Answer:** A controlled input shows only what state says. Without the handler, typing does nothing because state never changes.
3. What are the Angular equivalents of React `props` and of a callback prop like `onChange`?
   **Answer:** `input()` for props and `output()` (with `.emit()`) for callbacks. Older code uses `@Input()` and `@Output() EventEmitter`.
<!-- examples:end -->
