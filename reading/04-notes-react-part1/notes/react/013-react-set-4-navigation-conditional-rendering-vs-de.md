<!-- part: Interview Q&A -->
# React set 4 - Navigation: Conditional Rendering vs. Declarative Routing,Overlays: Z-Index Wars vs. Portals,…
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
