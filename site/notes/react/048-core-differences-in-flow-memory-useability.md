<!-- part: React vs Angular -->
# core differences in flow, memory, useability
> From your notes · React vs Angular · updated 5 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Compares how a user action reaches the screen in React (state change, re-render, diff) and Angular (change detection over a component tree), and how each calls APIs (promises and fetch vs RxJS and HttpClient).

```mermaid
flowchart TD
    subgraph RF["React flow"]
        R1["User click"] --> R2["setState"] --> R3["Re-render component"] --> R4["Diff virtual DOM"] --> R5["Commit to real DOM"]
    end
    subgraph AF["Angular flow"]
        A1["User click"] --> A2["Zone.js or signal notifies"] --> A3["Change detection tick"] --> A4["Check bindings"] --> A5["Update DOM nodes"]
    end
```

```mermaid
flowchart LR
    RA["React: component"] --> RB["useEffect"] --> RC["fetch or axios"] --> RD["setState"]
    AA["Angular: component"] --> AB["Service"] --> AC["HttpClient Observable"] --> AD["subscribe or async pipe"]
```

### Key points
- **React updates** by re-running component functions and diffing the result.
- **Angular updates** by running change detection over bindings; Zone.js triggers it (newer versions also support signals and zoneless apps).
- **React API calls** use promises, usually inside `useEffect`.
- **Angular API calls** use `HttpClient` returning Observables from injectable services.
- **Cancellation:** React needs `AbortController`; Angular cancels on unsubscribe.
- **Transformation:** React uses `.then`; Angular uses RxJS operators like `map` and `retry`.
- **Trade-off:** Angular is heavier but more structured; React is lighter but you assemble the pieces.

### Quick example
```tsx
// React side of the "Product List" feature
function Products() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/products", { signal: c.signal })
      .then((r) => r.json()).then(setItems);
    return () => c.abort();
  }, []);
  return <ul>{items.map((p) => <li key={p.id}>{p.name}</li>)}</ul>;
}
```

> [!TIP]
> Do not say Angular "has no virtual DOM so it is slower"; both are fast, they differ in how they find what changed.
<!-- visual:end -->

As a Senior Architect, understanding the "flow" of data and execution is critical for debugging and performance tuning. While both frameworks ultimately produce a DOM, the path they take to get there—and how they handle external data (APIs)—is fundamentally different.

Here is the detailed breakdown of Application Flow and API integration.

---

### 1. Application Flow: The Lifecycle Journey

This is how a user action (like clicking a button) travels through the framework internals to update the screen.

#### React Flow (The "Re-render" Cycle)
React is based on **Functional Reactive Programming**. It flows in one direction: State Change $\rightarrow$ Re-render.

1.  **User Action:** User clicks a button.
2.  **Event Handler:** Executes a function (e.g., `onClick`).
3.  **State Update:** The function calls `setState` (or `useState` setter).
4.  **Schedule Update:** React marks the component as "dirty" and schedules a render.
5.  **Virtual DOM Diffing:** React runs the component function again. It creates a new Virtual DOM tree. It compares (diffs) this new tree with the old one.
6.  **Reconciliation:** React calculates the minimum set of changes required on the actual Browser DOM.
7.  **Commit:** React updates the real DOM.

#### Angular Flow (The "Digest" Cycle)
Angular relies on **Zone.js** and a hierarchical change detection tree.

1.  **User Action:** User clicks a button.
2.  **Zone.js Interception:** Angular uses "Zones" to monkey-patch asynchronous events (clicks, setTimeout, HTTP). It knows *something* happened.
3.  **Tick:** The ApplicationRef triggers a `tick()` (change detection cycle).
4.  **Check Dirty:** Angular traverses the component tree from top to bottom.
5.  **Comparison:** It checks if the property in the component model has changed (comparing references).
6.  **Update DOM:** If changed, it updates the specific DOM node bindings.
7.  **Lifecycle Hooks:** It triggers specific lifecycle events (`ngOnChanges`, `ngAfterViewChecked`).

---

### 2. API Calls: Architectural Comparison

This is where the biggest practical difference lies for developers.

| Feature | React | Angular |
| :--- | :--- | :--- |
| **Tool** | `fetch` (Browser Native) or `axios` (3rd Party). | `HttpClient` (Built-in Service). |
| **Pattern** | **Promise/Async-Await** based. Standard JavaScript. | **RxJS Observable** based. Requires understanding of Streams. |
| **Integration** | Usually called inside `useEffect` hook (Functional) or `componentDidMount` (Class). | Called inside Services, injected into Components. Subscribed in `ngOnInit`. |
| **Cancellation** | Manual (AbortController). | Built-in (Unsubscribing from Observable). |
| **Transformation** | Manual (`.then()`, `.map()`). | Built-in Operators (`map`, `catchError`, `retry`). |

---

### 3. Code Sample: The "Product List" Feature

Let's build a feature that fetches a list of products from an API and displays them.

#### A. React Implementation (Promise & Hooks)

In React, the logic lives inside the component. We use `useEffect` to trigger the API call when the component mounts.

```jsx
import React, { useState, useEffect } from 'react';
import axios from 'axios'; // 3rd party library

const ProductList = () => {
  // 1. State Management
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // 2. Side Effect (API Call)
  useEffect(() => {
    // Async function inside useEffect
    const fetchProducts = async () => {
      try {
        const response = await axios.get('https://api.store.com/products');
        setProducts(response.data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []); // Empty array means "Run once on mount"

  // 3. Render (JSX)
  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;

  return (
    <ul>
      {products.map(product => (
        <li key={product.id}>{product.name}</li>
      ))}
    </ul>
  );
};

export default ProductList;
```

#### B. Angular Implementation (Observables & Services)

Angular enforces separation of concerns. We create a **Service** for the API logic and a **Component** for the view.

**Step 1: The Service (`product.service.ts`)**
Handles the HTTP request. Note the use of RxJS `Observable`.

```typescript
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root' // Singleton Service
})
export class ProductService {
  private apiUrl = 'https://api.store.com/products';

  // Inject HttpClient (Dependency Injection)
  constructor(private http: HttpClient) {}

  // Returns an Observable, NOT data
  getProducts(): Observable<any[]> {
    return this.http.get<any[]>(this.apiUrl);
  }
}
```

**Step 2: The Component (`product-list.component.ts`)**
Subscribes to the Observable.

```typescript
import { Component, OnInit, OnDestroy } from '@angular/core';
import { ProductService } from './product.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-product-list',
  template: `
    <div *ngIf="loading">Loading...</div>
    <div *ngIf="error">Error: {{ error }}</div>
    
    <ul>
      <li *ngFor="let product of products">
        {{ product.name }}
      </li>
    </ul>
  `
})
export class ProductListComponent implements OnInit, OnDestroy {
  products: any[] = [];
  loading = true;
  error: string | null = null;
  private subscription: Subscription = new Subscription();

  // Dependency Injection of the Service
  constructor(private productService: ProductService) {}

  ngOnInit() {
    // Subscribe to the Observable
    this.subscription = this.productService.getProducts().subscribe({
      next: (data) => {
        this.products = data;
        this.loading = false;
      },
      error: (err) => {
        this.error = err.message;
        this.loading = false;
      }
    });
  }

  ngOnDestroy() {
    // IMPORTANT: Clean up to prevent memory leaks
    this.subscription.unsubscribe();
  }
}
```

---

### 4. Deep Dive: Why the Angular Approach is "Heavier" but "Safer"

You might notice the Angular code is longer. Here is the architectural reasoning:

#### 1. The Async Model (Promises vs. Observables)
*   **React (Promises):** `await axios.get()` returns a single value once. It is simple and covers 90% of use cases. If you need to retry or cancel, you write manual logic.
*   **Angular (Observables):** `this.http.get()` returns a stream.
    *   *Real-time example:* Imagine a stock price app. A Promise gives you the price *right now*. An Observable can give you the price *every second* for the next hour.
    *   *Operators:* You can pipe operators: `this.http.get().pipe(retry(3), map(data => data.filter(...)))`. This makes complex async flows easier to manage once you master the learning curve.

#### 2. Memory Leaks
*   **React:** If the component unmounts (user navigates away) before the API finishes, React doesn't inherently know. You need to use cleanup functions in `useEffect` (or a boolean flag `isMounted`) to stop `setState` on an unmounted component.
*   **Angular:** The `Subscription` pattern requires explicit `unsubscribe()`. However, Angular provides the `AsyncPipe` to handle this automatically.
    *   *Better Angular Pattern:*
        ```typescript
        // In Component
        products$ = this.productService.getProducts();
        
        // In Template
        <li *ngFor="let product of products$ | async">
        ```
        The `async` pipe subscribes automatically and **unsubscribes automatically when the component dies**. This is architecturally superior for safety.

#### 3. Dependency Injection (DI)
*   **React:** We import the service or function directly (`import { fetchProducts } ...`). This makes unit testing slightly harder as you have to mock the module.
*   **Angular:** We inject the class via the constructor.
    *   *Testing Benefit:* In your unit test, you can easily swap `ProductService` for a `MockProductService` without touching the component code. This is crucial for large enterprise apps with strict testing requirements.

### Summary Flow Chart

**React Flow:**
`Component Mounts` $\rightarrow$ `useEffect runs` $\rightarrow$ `fetch(Promise)` $\rightarrow$ `Await Response` $\rightarrow$ `setState` $\rightarrow$ `Virtual DOM Diff` $\rightarrow$ `Real DOM Update`

**Angular Flow:**
`Component Init` $\rightarrow$ `Service Injected` $\rightarrow$ `http.get(Observable)` $\rightarrow$ `Subscribe` $\rightarrow$ `Zone.js detects async event` $\rightarrow$ `Change Detection Cycle` $\rightarrow$ `Update Real DOM` $\rightarrow$ `Unsubscribe on Destroy`
