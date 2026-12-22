<!-- part: React vs Angular -->
# React vs Angular — Data Display and API Calls with .NET
> From your notes · Welcome! · updated 5 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Shows how the same API data (a product with `name` and `price`) is fetched and displayed in Angular and in React, and how each reads properties with dot notation.

```mermaid
flowchart LR
    subgraph AN["Angular flow"]
        A1["API"] --> A2["Service"] --> A3["Component"] --> A4["HTML template"] --> A5["Screen"]
    end
    subgraph RE["React flow"]
        R1["API"] --> R2["useEffect"] --> R3["State"] --> R4["JSX"] --> R5["Screen"]
    end
```

### Key points
- **Angular** is a full framework; **React** is a UI library.
- **Looping:** Angular uses `*ngFor` (or the newer `@for` block); React uses `map()`.
- **API call:** Angular uses `HttpClient`; React uses `fetch` or axios.
- **Dot notation:** `{{product.name}}` in Angular, `{product.name}` in React.
- **Binding:** `[(ngModel)]` is two-way; React state flows one way and changes via setters.
- **Keys:** React lists need a stable `key` on each item.

### Quick example
```tsx
const product = { id: 1, name: "Laptop", price: 50000 };

function Card() {
  return <h3>{product.name} - {product.price}</h3>;
}
// renders: Laptop - 50000
// Angular template: <h3>{{ product.name }} - {{ product.price }}</h3>
```

> [!TIP]
> The follow-up question is Virtual DOM vs change detection; be ready to explain both in two sentences.
<!-- visual:end -->

Your question mixes a few concepts, so I’ll break it down clearly. You are asking about the difference between Angular and React and how data is displayed (replicated) on the screen using APIs and dot notation. I'll explain with concept + example + code.


---

1. Core Difference: Angular vs React

Feature	Angular	React

Type	Full framework	Library for UI
Language	TypeScript by default	JavaScript / TypeScript
Architecture	MVC / MVVM structure built-in	Component-based UI only
Data Binding	Two-way binding	One-way binding
DOM	Uses Real DOM with change detection	Uses Virtual DOM
Size	Large framework	Lightweight library


Simple Meaning

Angular → Complete solution (routing, HTTP, forms, etc built-in).

React → Only UI library; you add other libraries for routing, API handling.



---

2. What you meant by “Replicating data on the screen”

You are referring to rendering API data on the UI.

Example API response:

{
  "id": 1,
  "name": "Laptop",
  "price": 50000
}

Dot notation means accessing properties like:

product.name
product.price


---

3. Angular Example (API + Screen Rendering)

Service (API Call)

// product.service.ts
import { HttpClient } from '@angular/common/http';

constructor(private http: HttpClient) {}

getProducts() {
  return this.http.get("https://api.example.com/products");
}


---

Component

// product.component.ts
products: any[] = [];

constructor(private productService: ProductService) {}

ngOnInit() {
  this.productService.getProducts().subscribe((data:any) => {
    this.products = data;
  });
}


---

HTML Template

<div *ngFor="let product of products">
  <h3>{{product.name}}</h3>
  <p>{{product.price}}</p>
</div>

Angular Dot Notation

product.name
product.price

Angular uses template interpolation

{{product.name}}


---

4. React Example (API + Screen Rendering)

Component

import React, { useEffect, useState } from "react";

function Products() {

  const [products, setProducts] = useState([]);

  useEffect(() => {
    fetch("https://api.example.com/products")
      .then(res => res.json())
      .then(data => setProducts(data));
  }, []);

  return (
    <div>
      {products.map(product => (
        <div key={product.id}>
          <h3>{product.name}</h3>
          <p>{product.price}</p>
        </div>
      ))}
    </div>
  );
}

export default Products;

React Dot Notation

product.name
product.price

Inside JSX:

{product.name}


---

5. Main Rendering Difference

Angular

Uses directives

*ngFor
*ngIf

Example:

*ngFor="let product of products"


---

React

Uses JavaScript map()

products.map()

Example:

products.map(product => ...)


---

6. Data Flow Difference

Angular (Two-Way Binding)

Component ↔ Template

Example:

[(ngModel)]="username"


---

React (One-Way Data Flow)

State → UI

If data changes:

setState()


---

7. Full Flow Comparison

Angular Flow

API → Service → Component → HTML Template → Screen


---

React Flow

API → useEffect → State → JSX → Screen


---

8. Quick Real Example (Dot Notation)

API response:

{
  "user":{
      "name":"John",
      "email":"john@gmail.com"
  }
}

Dot notation access:

user.name
user.email

Angular:

{{user.name}}

React:

{user.name}


---

✅ Summary

Concept	Angular	React

Rendering	Template directives	JSX
Loop	*ngFor	map()
API call	HttpClient	fetch / axios
Binding	Two-way	One-way
Data access	{{object.property}}	{object.property}



---

If you want, I can also explain a very important interview question for React/Angular developers:

"How does Virtual DOM work vs Angular Change Detection?"

This is asked in 90% of frontend interviews.

<!-- examples:start -->
## More examples & practice

The note shows how to read `product.name` and loop over a list in both frameworks. These examples cover what happens next in real apps: nested data that is not loaded yet, filtering and formatting before display, and why list keys matter.

### Example 1 — Dot notation on nested data that has not arrived yet
The API in the note returns `{ "user": { "name": "John", "email": "john@gmail.com" } }`. Before the response arrives, `user` is `null`, and `user.name` would throw an error. Guard it.

React:
```tsx
import { useEffect, useState } from "react";

type User = { name: string; email: string };

export function Profile() {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    fetch("https://api.example.com/me")
      .then((res) => res.json())
      .then((data: { user: User }) => setUser(data.user));
  }, []);

  if (!user) return <p>Loading...</p>; // stop here, so user.name below is safe
  return (
    <p>
      {user.name} ({user.email})
    </p>
  );
}
```
Angular (standalone component, new control flow):
```ts
import { Component, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { toSignal } from "@angular/core/rxjs-interop";
import { map } from "rxjs";

type User = { name: string; email: string };

@Component({
  selector: "app-profile",
  standalone: true,
  template: `
    @if (user(); as u) {
      <p>{{ u.name }} ({{ u.email }})</p>
    } @else {
      <p>Loading...</p>
    }
  `,
})
export class ProfileComponent {
  user = toSignal(
    inject(HttpClient).get<{ user: User }>("https://api.example.com/me").pipe(map((r) => r.user))
  );
}
```
```text
First render:  Loading...
After the API: John (john@gmail.com)
```
> [!TIP]
> For optional parts, use `user?.address?.city` in both a React expression and an Angular template. If any part is missing, the result is `undefined` and nothing crashes.

### Example 2 — Filter, sort and format the price before showing it
In the note the price is shown as raw `50000`. Real screens filter and format it. In React you use plain JavaScript; in Angular you use a computed value and a pipe.

React:
```tsx
import { useMemo, useState } from "react";

type Product = { id: number; name: string; price: number };

const products: Product[] = [
  { id: 1, name: "Laptop", price: 50000 },
  { id: 2, name: "Mouse", price: 500 },
  { id: 3, name: "Monitor", price: 12000 },
];

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export function ProductList() {
  const [minPrice, setMinPrice] = useState(1000);
  const visible = useMemo(
    () => products.filter((p) => p.price >= minPrice).sort((a, b) => a.price - b.price),
    [minPrice]
  );

  return (
    <>
      <input type="number" value={minPrice} onChange={(e) => setMinPrice(Number(e.target.value))} />
      {visible.map((p) => (
        <div key={p.id}>
          <h3>{p.name}</h3>
          <p>{money.format(p.price)}</p>
        </div>
      ))}
    </>
  );
}
```
Angular:
```ts
import { Component, computed, signal } from "@angular/core";
import { CurrencyPipe } from "@angular/common";
import { FormsModule } from "@angular/forms";

type Product = { id: number; name: string; price: number };

@Component({
  selector: "app-product-list",
  standalone: true,
  imports: [FormsModule, CurrencyPipe],
  template: `
    <input type="number" [(ngModel)]="minPrice" />
    @for (p of visible(); track p.id) {
      <div>
        <h3>{{ p.name }}</h3>
        <p>{{ p.price | currency: 'INR' : 'symbol' : '1.0-0' }}</p>
      </div>
    }
  `,
})
export class ProductListComponent {
  private products = signal<Product[]>([
    { id: 1, name: "Laptop", price: 50000 },
    { id: 2, name: "Mouse", price: 500 },
    { id: 3, name: "Monitor", price: 12000 },
  ]);
  minPrice = signal(1000);
  visible = computed(() =>
    this.products().filter((p) => p.price >= this.minPrice()).sort((a, b) => a.price - b.price)
  );
}
```
```text
minPrice = 1000 ->  Monitor ₹12,000, Laptop ₹50,000
```
**Why it matters:** The same idea in both: compute the visible list from the data, and let the framework redraw when the input changes.

### Example 3 — Why a stable key (or `track`) matters
With `key={index}`, React matches items by position. If you delete the first item, the input boxes keep their typed text but get attached to the wrong row.
```tsx
import { useState } from "react";

type Item = { id: number; label: string };

export function Rows() {
  const [items, setItems] = useState<Item[]>([
    { id: 1, label: "First" },
    { id: 2, label: "Second" },
  ]);

  return (
    <>
      <button onClick={() => setItems((list) => list.slice(1))}>Remove first</button>
      {items.map((item, index) => (
        // BAD:  <div key={index}>
        // GOOD: a stable id from the data
        <div key={item.id}>
          {item.label}: <input defaultValue="" />
        </div>
      ))}
    </>
  );
}
```
```text
Type "abc" in the First row, press "Remove first".
key={index}   -> the Second row now shows "abc" (state stayed with position 0)
key={item.id} -> the Second row stays empty and "abc" disappears with its own row
```
Angular's equivalent is the required `track` expression in `@for`: use `track item.id`, not `track $index`, for lists that can change order.

**Why it matters:** It also connects to the Virtual DOM question: React uses keys in its diff to decide which element is the same one, and Angular uses `track` for the same purpose.

### Practice
1. How do you write "show the city only if the address exists" in a React expression and in an Angular template?
   **Answer:** React: `{user.address?.city}`. Angular: `{{ user.address?.city }}` (or `@if (user.address) { ... }`).
2. What is the Angular 17+ replacement for `*ngFor="let p of products"`, and what is new about it?
   **Answer:** `@for (p of products; track p.id) { ... }`. The `track` part is required, and `@empty { ... }` can show a message for an empty list.
3. Why does the Angular form `[(ngModel)]` need `FormsModule` in a standalone component?
   **Answer:** `ngModel` comes from `FormsModule`; a standalone component must list what it uses in its own `imports` array.
<!-- examples:end -->
