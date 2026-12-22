<!-- part: React vs Angular -->
# React vs Angular — Application Flow, API Calls & Memory Behaviour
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

<!-- examples:start -->
## More examples & practice

The note compares the flow and the API style of React and Angular with one product-list sample. These examples go further: a live stream (Observables vs Promises), the modern Angular version without manual unsubscribe, how each framework cancels work, and how each is unit tested.

### Example 1 — A live price: where Observables are stronger than Promises
The note says a Promise gives the price "right now" while an Observable can give it every second. Here is that stock price in Angular 17+, with polling, retry and automatic cleanup.
```ts
import { Component, Injectable, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { HttpClient } from "@angular/common/http";
import { Observable, map, retry, switchMap, timer } from "rxjs";

@Injectable({ providedIn: "root" })
export class PriceService {
  private http = inject(HttpClient);

  price$(symbol: string): Observable<number> {
    return timer(0, 1000).pipe(                       // now, then every second
      switchMap(() => this.http.get<{ price: number }>(`/api/prices/${symbol}`)),
      map((r) => r.price),
      retry({ count: 3, delay: 2000 })                // wait 2 s, resubscribe, up to 3 times
    );
  }
}

@Component({
  selector: "app-price",
  standalone: true,
  template: `
    @if (price() !== null) {
      <p>MSFT: {{ price() }}</p>
    } @else {
      <p>Loading...</p>
    }
  `,
})
export class PriceComponent {
  // toSignal subscribes now and unsubscribes when the component is destroyed
  price = toSignal(inject(PriceService).price$("MSFT"), { initialValue: null });
}
```
`switchMap` also cancels the previous HTTP call if it is still running when the next tick arrives.

**Why it matters:** Polling, retry and cancellation are three operators, and no `ngOnDestroy` is needed.

### Example 2 — The same live price in React (what you write by hand)
React has no built-in stream type, so the interval, the abort and the cleanup are your code.
```tsx
import { useEffect, useState } from "react";

export function usePrice(symbol: string) {
  const [price, setPrice] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const res = await fetch(`/api/prices/${symbol}`, { signal: controller.signal });
        if (!res.ok) return; // keep the last price on a bad response
        const data: { price: number } = await res.json();
        setPrice(data.price);
      } catch (e) {
        if ((e as Error).name !== "AbortError") console.error(e);
      }
    }

    load();
    const id = setInterval(load, 1000);
    return () => {
      clearInterval(id);
      controller.abort(); // cancels the request in flight
    };
  }, [symbol]);

  return price;
}

export function Price() {
  const price = usePrice("MSFT");
  return price === null ? <p>Loading...</p> : <p>MSFT: {price}</p>;
}
```
If you want retry, caching and de-duplication too, use TanStack Query, which does it for you:
```tsx
import { useQuery } from "@tanstack/react-query";

const { data: price } = useQuery({
  queryKey: ["price", "MSFT"],
  queryFn: async ({ signal }) => (await fetch("/api/prices/MSFT", { signal })).json() as Promise<{ price: number }>,
  refetchInterval: 1000,
  retry: 3,
});
```
**Why it matters:** The difference in the note ("manual vs built-in") is mostly about who writes the cleanup: your code in React, the operators in Angular, or a library on either side.

### Example 3 — The note's Angular product list, written the modern way
The note's component uses `ngOnInit`, `Subscription` and `*ngFor`. Angular 17+ can do the same with `inject`, a signal and the new control flow. There is no manual unsubscribe and no `loading` flag to keep in sync.
```ts
import { Component, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { HttpClient } from "@angular/common/http";
import { catchError, map, of, startWith } from "rxjs";

type Product = { id: number; name: string };
type State = { loading: boolean; error: string | null; items: Product[] };

@Component({
  selector: "app-product-list",
  standalone: true,
  template: `
    @let s = state();
    @if (s.loading) {
      <p>Loading...</p>
    } @else if (s.error) {
      <p>Error: {{ s.error }}</p>
    } @else {
      <ul>
        @for (p of s.items; track p.id) {
          <li>{{ p.name }}</li>
        } @empty {
          <li>No products.</li>
        }
      </ul>
    }
  `,
})
export class ProductListComponent {
  private http = inject(HttpClient);

  state = toSignal(
    this.http.get<Product[]>("/api/products").pipe(
      map((items): State => ({ loading: false, error: null, items })),
      catchError((e) => of<State>({ loading: false, error: e.message, items: [] })),
      startWith<State>({ loading: true, error: null, items: [] })
    ),
    { requireSync: true } // startWith guarantees a value right away
  );
}
```
Provide `provideHttpClient()` in `app.config.ts` for `HttpClient` to work in a standalone app.

**Why it matters:** The "memory leak" worry in the note disappears, because `toSignal` unsubscribes when the component is destroyed.

### Example 4 — Testing: swapping the service in Angular vs mocking the module in React
The note says Angular DI makes tests easier. Both ways work, so compare them with the same assertion.

Angular (provider override, no module patching):
```ts
import { TestBed } from "@angular/core/testing";
import { of } from "rxjs";
import { ProductListComponent } from "./product-list.component";
import { ProductService } from "./product.service";

describe("ProductListComponent", () => {
  it("renders products from the service", () => {
    TestBed.configureTestingModule({
      imports: [ProductListComponent],
      providers: [
        { provide: ProductService, useValue: { getProducts: () => of([{ id: 1, name: "Pen" }]) } },
      ],
    });
    const fixture = TestBed.createComponent(ProductListComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain("Pen");
  });
});
```
React (mock the imported module):
```tsx
import { render, screen } from "@testing-library/react";
import { vi } from "vitest";
import ProductList from "./ProductList";
import * as api from "./api";

vi.mock("./api"); // every export becomes a mock function

it("renders products from the api module", async () => {
  vi.mocked(api.fetchProducts).mockResolvedValue([{ id: 1, name: "Pen" }]);
  render(<ProductList />);
  expect(await screen.findByText("Pen")).toBeInTheDocument();
});
```
**Why it matters:** Both are easy once you know the tool. Angular needs no mocking library; React needs the test runner's module mocking (or MSW to mock at the network level).

### Practice
1. What does `switchMap` do when a new value arrives while the previous HTTP request is still running?
   **Answer:** It unsubscribes from the old inner Observable, which cancels the HTTP request, and starts the new one.
2. In React, a request finishes after the component unmounted. What is the clean fix?
   **Answer:** Create an `AbortController` in the effect, pass `signal` to `fetch`, and call `controller.abort()` in the cleanup function.
3. Name the Angular feature that replaces `subscribe` plus `ngOnDestroy` in a template.
   **Answer:** The `async` pipe (`products$ | async`), or in newer code `toSignal(products$)`.
<!-- examples:end -->
