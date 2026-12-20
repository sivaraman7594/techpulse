<!-- part: React vs Angular -->
# React vs Angular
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
