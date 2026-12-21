<!-- part: Sets 2–9 — Core Patterns, Basic vs Advanced -->
# React Interview Set 4 — Declarative Routing, Portals & Folder-by-Feature
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Three comparisons: state-switched pages versus declarative routing, z-index fights versus portals, and folder-by-type versus folder-by-feature. Use the URL as the source of truth for navigation.

```mermaid
flowchart LR
    U["URL change"] --> R["Router"]
    R -->|"/"| H["HomePage"]
    R -->|"/about"| A["AboutPage"]
    P["Modal component"] --> T["createPortal"]
    T --> B["document.body"]
```

### Key points
- **State-based pages** - URL never changes, back button and bookmarks break.
- **React Router** - maps paths to components and uses the History API.
- **Link** - updates the URL without a full reload.
- **Portal** - renders children into another DOM node while keeping React tree behavior.
- **Z-index wars** - modals nested in stacked parents get clipped; portals escape that.
- **Folder-by-feature** - keeps related components, hooks and tests together and scales better.

### Quick example
```tsx
import { BrowserRouter, Routes, Route, Link } from "react-router-dom";

export function App() {
  return (
    <BrowserRouter>
      <Link to="/about">About</Link>
      <Routes>
        <Route path="/" element={<h1>Home</h1>} />
        <Route path="/about" element={<h1>About</h1>} />
      </Routes>
    </BrowserRouter>
  );
}
// Output: clicking About changes the URL to /about and shows "About"
```

> [!TIP]
> For modals, mention portals plus focus trapping and Escape handling for accessibility.
<!-- visual:end -->

Here are three more critical comparisons where Advanced React patterns solve specific headaches found in basic implementations: **Navigation, CSS Layouts, and Project Architecture.**

---

### **10. Navigation: Conditional Rendering vs. Declarative Routing**

**Basic (Manual State Switching):**
Beginners often simulate "pages" by using a state variable (e.g., `currentPage`) and a giant `switch` statement or ternary operator to show different components.
*   **The Problem:** The URL doesn't change (so users can't bookmark or share specific pages), the browser "Back" button doesn't work, and it creates a messy "spaghetti" render function.

**Advanced (Declarative Routing):**
Using a library like React Router. You define the relationship between a URL path and a component. The Router handles the history API and URL updates automatically.

| Feature | Basic Implementation | Advanced / Simplified Implementation |
| :--- | :--- | :--- |
| **URL Handling** | Doesn't change (User stuck at `localhost:3000`) | Updates automatically (`/users`, /profile`) |
| **Back Button** | Broken (App doesn't navigate back) | Works natively |
| **Logic** | `if (page === 'home') ...` scattered in App.js | Centralized configuration in one file |

**Simplification Code:**

```jsx
// --- BASIC: Manual State Routing (Broken UX) ---
const App = () => {
  const [page, setPage] = useState('home');

  return (
    <div>
      <nav>
        <button onClick={() => setPage('home')}>Home</button>
        <button onClick={() => setPage('about')}>About</button>
      </nav>

      {/* Messy conditional logic */}
      {page === 'home' && <HomePage />}
      {page === 'about' && <AboutPage />}
    </div>
  );
};

// --- ADVANCED: React Router (Standard Practice) ---
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';

const App = () => {
  return (
    <BrowserRouter>
      <nav>
        {/* Links update the URL automatically */}
        <Link to="/">Home</Link>
        <Link to="/about">About</Link>
      </nav>

      {/* Routes map URL to Component cleanly */}
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
      </Routes>
    </BrowserRouter>
  );
};
```
**Why it simplifies:** You stop managing page state manually. You rely on the browser's native navigation (URL), which makes the app feel professional, shareable, and bookmarkable with zero extra logic.

---

### **11. Overlays: Z-Index Wars vs. Portals**

**Basic (Nested Modals):**
You place a Modal component inside a Parent component (e.g., a Card or a Sidebar).
*   **The Problem:** If the Parent has `overflow: hidden` or a specific `z-index`, the Modal gets cut off or stuck behind other elements. You start writing `z-index: 9999` hacks in CSS to force it on top.

**Advanced (React Portals):**
You render the Modal's HTML *outside* the parent DOM hierarchy, typically directly into the `<body>`, while keeping the React logic inside the parent component.

| Feature | Basic Implementation | Advanced / Simplified Implementation |
| :--- | :--- | :--- |
| **CSS Issues** | Cut off by `overflow: hidden` parents | Renders above everything |
| **Z-Index** | Requires high arbitrary values | Natural stacking context |
| **Event Logic** | Events bubble through DOM tree | Events bubble through React tree (logic stays intact) |

**Simplification Code:**

```jsx
// --- BASIC: Nested Modal (CSS Nightmare) ---
const Card = () => {
  const [showModal, setShowModal] = useState(false);

  return (
    // Imagine this Card has "overflow: hidden" or "z-index: 1"
    <div className="card" style={{ overflow: 'hidden', position: 'relative' }}>
      <h3>Card Title</h3>
      <button onClick={() => setShowModal(true)}>Open</button>

      {/* Modal is trapped inside the Card DOM node */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            I might get cut off or hidden!
          </div>
        </div>
      )}
    </div>
  );
};

// --- ADVANCED: Portals (Clean UI) ---
import { createPortal } from 'react-dom';

const Modal = ({ isOpen, children, onClose }) => {
  if (!isOpen) return null;

  // Render this HTML into the 'modal-root' div in index.html,
  // but the logic belongs to the parent component.
  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>,
    document.getElementById('modal-root') // A dedicated div in your HTML file
  );
};

// Usage
const Card = () => {
  const [showModal, setShowModal] = useState(false);

  return (
    <div className="card">
      <button onClick={() => setShowModal(true)}>Open</button>
      {/* Visual logic is here, but DOM rendering happens at root level */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)}>
        This renders on top of everything perfectly!
      </Modal>
    </div>
  );
};
```
**Why it simplifies:** You stop fighting CSS. You don't need to restructure your entire HTML/CSS hierarchy just to get a dropdown or modal to display correctly. The component logic stays clean, but the visual output breaks out of constraints.

---

### **12. File Architecture: Folder-by-Type vs. Folder-by-Feature**

**Basic (Folder-by-Type):**
Beginners organize files by *what they are* (components, hooks, utils).
*   **The Problem:** As the app grows, you end up with massive folders (`components` with 50 files). To build a "User Profile" feature, you have to open `components/UserProfile.js`, `styles/UserProfile.css`, `hooks/useUser.js`, and `utils/userApi.js`. It's a scavenger hunt.

**Advanced (Folder-by-Feature / Domain-Driven):**
You organize files by *what they do*. Everything related to "Users" lives in one folder.

| Feature | Basic Implementation | Advanced / Simplified Implementation |
| :--- | :--- | :--- |
| **Structure** | `src/components`, `src/hooks` | `src/features/User`, `src/features/Auth` |
| **Refactoring** | Touching multiple folders | Changes localized to one folder |
| **Reusability** | Hard to move features | Easy to copy/paste features to other apps |

**Visual Comparison:**

```text
// --- BASIC: Folder by Type (Scattered) ---
src/
├── components/
│   ├── Header.js
│   ├── Footer.js
│   ├── UserProfile.js    <-- Related
│   └── UserList.js       <-- Related
├── hooks/
│   ├── useAuth.js
│   └── useUser.js        <-- Related
├── utils/
│   └── userHelpers.js    <-- Related
└── styles/
    └── user.css          <-- Related

// Problem: To edit User features, you jump between 4 different folders.

// --- ADVANCED: Folder by Feature (Modular) ---
src/
├── components/            (Shared generic UI)
│   ├── Button.js
│   └── Card.js
├── features/              (Specific Business Logic)
│   ├── Auth/
│   │   ├── LoginForm.js
│   │   └── useAuth.js
│   └── User/              <-- Everything for "User" in ONE place
│       ├── UserProfile.js
│       ├── UserList.js
│       ├── useUser.js
│       ├── userApi.js
│       └── index.js       (Exports public API for this feature)

// Benefit: To delete the "User" feature, you just delete the "User" folder.
```

**Why it simplifies:** It creates a "Module". You can work on a feature in isolation. When you come back to the code 6 months later, you don't need to search the whole project; you just open the folder named after the feature you are fixing.

---

### **Summary of the Journey**

1.  **Basics** focus on "How do I make this work?" (State, Props, JSX).
2.  **Advanced** focuses on "How do I make this maintainable?" (Hooks, Compound Components, Portals, Modular Architecture).

In all these cases, the "Advanced" version isn't just harder—it's actually **simpler** to maintain, debug, and scale because it aligns your code structure closer to the actual business logic and user behavior.

<!-- examples:start -->
## More examples & practice

The note shows two-page routing, a basic portal modal and a folder tree. These examples go further: a layout with nested routes and a 404, filters stored in the URL, a modal portal that handles Escape and scrolling, proof that events bubble through a portal, and a feature folder with a public API.

### Example 1 — Layout route, nested routes, route params and a 404
The note's router has two flat routes. Real apps have a shared layout (header and menu) with pages rendered inside it through `Outlet`. This uses the data router API recommended by React Router 6.4+.
```tsx
import { createBrowserRouter, Link, NavLink, Outlet, RouterProvider, useParams } from "react-router-dom";

function RootLayout() {
  return (
    <>
      <header>
        <NavLink to="/" end>Home</NavLink>{" "}
        <NavLink to="/users">Users</NavLink>
      </header>
      <main>
        <Outlet />   {/* the matched child route renders here */}
      </main>
    </>
  );
}

const Home = () => <h1>Home</h1>;
const NotFound = () => <h1>404 - page not found</h1>;
const ErrorPage = () => <h1>Something went wrong</h1>;

function Users() {
  return (
    <ul>
      <li><Link to="/users/1">Ada</Link></li>
      <li><Link to="/users/2">Linus</Link></li>
    </ul>
  );
}

function UserDetail() {
  const { userId } = useParams<{ userId: string }>();
  return <h1>User #{userId}</h1>;
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    errorElement: <ErrorPage />,          // render errors in any child
    children: [
      { index: true, element: <Home /> },
      { path: "users", element: <Users /> },
      { path: "users/:userId", element: <UserDetail /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
```
```text
/               -> header + "Home"
/users          -> header + list of users
/users/2        -> header + "User #2"
/nothing-here   -> header + "404 - page not found"
```
**Why it matters:** the header is written once, the back button and bookmarks work, and adding a page is one line in the route list.

### Example 2 — Keep filters in the URL with useSearchParams
The note says the URL is the source of truth for navigation. The same idea works for filters and paging: a shared link then opens the same view.
```tsx
import { useSearchParams } from "react-router-dom";

const products = [
  { id: 1, name: "Keyboard", category: "tech" },
  { id: 2, name: "Desk", category: "home" },
  { id: 3, name: "Monitor", category: "tech" },
];

export function ProductList() {
  const [params, setParams] = useSearchParams();
  const category = params.get("category") ?? "all";
  const page = Number(params.get("page") ?? 1);

  const visible = products.filter(p => category === "all" || p.category === category);

  function chooseCategory(next: string) {
    // replace: filter changes should not fill the back-button history
    setParams({ category: next, page: "1" }, { replace: true });
  }

  return (
    <>
      <select value={category} onChange={e => chooseCategory(e.target.value)}>
        <option value="all">All</option>
        <option value="tech">Tech</option>
        <option value="home">Home</option>
      </select>
      <ul>{visible.map(p => <li key={p.id}>{p.name}</li>)}</ul>
      <button onClick={() => setParams({ category, page: String(page + 1) })}>Next page ({page})</button>
    </>
  );
}
```
```text
Choose "Tech"  -> URL becomes /products?category=tech&page=1  -> Keyboard, Monitor
Reload or share that URL -> the same filtered list appears
```
**Why it matters:** with `useState` the filter would be lost on reload and could not be shared.

### Example 3 — A modal portal that handles Escape and page scrolling
The note's portal modal renders correctly but a real user also expects Escape to close it and the page behind it not to scroll. The effect below adds both and cleans up.
```tsx
import { ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";

type ModalProps = { open: boolean; onClose: () => void; title: string; children: ReactNode };

export function Modal({ open, onClose, title, children }: ModalProps) {
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";            // lock background scroll

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;   // always restore
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="overlay" onClick={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={e => e.stopPropagation()}   // clicks inside do not close
      >
        <h2>{title}</h2>
        {children}
        <button onClick={onClose}>Close</button>
      </div>
    </div>,
    document.body                            // no #modal-root needed
  );
}
```
> [!TIP]
> If the parent passes a new `onClose` function each render, the effect re-subscribes each time. It still works. Wrap `onClose` in `useCallback` if that bothers you.

**Why it matters:** the portal solves the z-index problem, and the effect cleanup prevents a page that stays locked after the modal closes.

### Example 4 — Events bubble through the React tree, not the DOM tree
The note's table says portal events follow the React tree. This small demo proves it: the modal is in `document.body`, yet a click inside it reaches its React parent.
```tsx
import { useState } from "react";
import { createPortal } from "react-dom";

export function Parent() {
  const [log, setLog] = useState<string[]>([]);

  return (
    <div
      className="card"
      style={{ overflow: "hidden" }}
      onClick={() => setLog(l => [...l, "Parent heard a click"])}
    >
      <p>Card (overflow hidden)</p>
      {createPortal(
        <button onClick={() => setLog(l => [...l, "Portal button clicked"])}>
          I live in document.body
        </button>,
        document.body
      )}
      <ul>{log.map((m, i) => <li key={i}>{m}</li>)}</ul>
    </div>
  );
}
```
```text
Click the portal button:
Portal button clicked
Parent heard a click      <- bubbled to the React parent even though the DOM parent is <body>
```
**Why it matters:** analytics wrappers, "click outside" logic and error boundaries all keep working for portal content. Call `e.stopPropagation()` if you do not want that.

### Example 5 — Folder-by-feature with a public API (`index.ts`) and an alias
The note's tree has an `index.js` per feature. This shows what goes in it, how to import without long `../../` paths, and the rule that makes the structure pay off.
```text
src/
  features/
    orders/
      OrderList.tsx
      OrderRow.tsx          <- internal, not exported
      useOrders.ts
      ordersApi.ts
      index.ts              <- the public API of the feature
  shared/
    ui/Button.tsx
```
```ts
// src/features/orders/index.ts
export { OrderList } from "./OrderList";
export { useOrders } from "./useOrders";
export type { Order } from "./ordersApi";
// OrderRow and ordersApi are NOT exported: they are private details
```
```ts
// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
});
```
```json
// tsconfig.json (compilerOptions)
{
  "baseUrl": ".",
  "paths": { "@/*": ["src/*"] }
}
```
```tsx
// src/pages/OrdersPage.tsx
import { OrderList } from "@/features/orders";   // good: public API
import { Button } from "@/shared/ui/Button";
// import { OrderRow } from "@/features/orders/OrderRow";   // avoid: reaches into internals
```
**Why it matters:** other code can only depend on what the feature chooses to export, so you can rewrite the inside of `orders/` without touching the rest of the app.

### Practice
1. In Example 1, how do you make `/users/:userId` show "User not found" for ids that are not numbers?
   **Answer:** Read `userId` with `useParams`, check `Number.isInteger(Number(userId))`, and return `<NotFound />` (or `<Navigate to="/404" replace />`) if it fails.
2. In Example 2, why is `replace: true` used only in `chooseCategory` and not in the "Next page" button?
   **Answer:** Each page is a place the user may want to go back to, but a filter change usually should not add a history entry per click.
3. Why does the modal in Example 3 return a cleanup function from `useEffect`?
   **Answer:** To remove the keydown listener and restore `body` scrolling when the modal closes or unmounts, otherwise the listener leaks and the page stays locked.
<!-- examples:end -->
