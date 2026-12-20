<!-- part: Interview Q&A -->
# React set 14 - Drag and Drop: Native HTML5 vs. Libraries (dnd-kit), Notification System: Component State vs…
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Questions 49 to 52 of the React series, each a basic vs advanced pair: native HTML5 drag and drop vs dnd-kit, toast notifications via prop drilling vs a global event bus, an inline clipboard call vs a useCopyToClipboard hook, and client-side fetching vs React Server Components and Server Actions. The theme is wrapping fragile browser APIs and plumbing in libraries or hooks.

```mermaid
flowchart LR
    A["React set 14"] --> Q49["49 Drag and drop"]
    A --> Q50["50 Notifications"]
    A --> Q51["51 Clipboard"]
    A --> Q52["52 Backend access"]
    Q49 --> R49["Native events to dnd-kit"]
    Q50 --> R50["Prop drilling to toast event bus"]
    Q51 --> R51["Inline call to custom hook"]
    Q52 --> R52["useEffect fetch to Server Components"]
```

### Key points
- **Native HTML5 drag and drop**: manual `onDragStart`, `onDragOver` and `onDrop` with coordinate math; poor on touch screens, hard to animate and not accessible.
- **dnd-kit**: declarative `DndContext` with collision detection, touch support and screen reader and keyboard accessibility; you just handle the intent in `onDragEnd`.
- **Toast with local state**: the `showToast` setter must be drilled through many layers of props.
- **Toast event bus**: a singleton `toast.show(msg)` with subscribe and unsubscribe, plus one `ToastContainer` at the root; callable from deep components or API interceptors.
- **Inline clipboard call**: `navigator.clipboard.writeText` with no error handling or feedback risks unhandled rejections (needs HTTPS and permission).
- **useCopyToClipboard**: a hook with try/catch, a `copied` or `error` status and an automatic reset timeout, so every copy button behaves the same.
- **Client-side fetching**: JS loads, hydrates, then fetches, creating a waterfall and a spinner.
- **Server Components and Server Actions**: the server queries data before sending HTML, keeps secrets off the client and removes hand-written API routes; they need a framework such as Next.js.

### Quick example
```tsx
import { DndContext, useDraggable, useDroppable } from "@dnd-kit/core";

function Item() {
  const { setNodeRef, listeners, attributes } = useDraggable({ id: "item-1" });
  return <div ref={setNodeRef} {...listeners} {...attributes}>Item 1</div>;
}

function Zone() {
  const { setNodeRef, isOver } = useDroppable({ id: "list" });
  return <div ref={setNodeRef}>{isOver ? "Release to drop" : "Drop here"}</div>;
}

export function Board() {
  return (
    <DndContext onDragEnd={e => console.log(e.active.id, "->", e.over?.id)}>
      <Item /><Zone />
    </DndContext>
  );
}
// Output after dropping: item-1 -> list
```

> [!TIP]
> Name the trade-off: libraries like dnd-kit buy touch and accessibility support, and server actions and RSC need a framework such as Next.js because plain Vite apps are client-only.
<!-- visual:end -->

Here are four more advanced comparisons focusing on **Complex UI interactions, Global State Architecture, Utility Abstractions, and Modern Backend Integration**.

---

### **49. Drag and Drop: Native HTML5 vs. Libraries (dnd-kit)**

**Basic (Native HTML5 API):**
You implement `onDragStart`, `onDragOver`, and `onDrop` manually. You have to calculate pixel positions (X/Y coordinates) to determine where the item drops. It breaks easily on touch screens (mobile) and is a nightmare to animate.

**Advanced (dnd-kit / react-beautiful-dnd):**
You use a library that abstracts the coordinate math. You define the "intent" (move item A to list B), and the library handles the visuals, accessibility, and collision detection.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Math** | Manual X/Y coordinate calculation | Abstracted collision detection |
| **Mobile Support** | Broken (No native drag on mobile) | Works out of the box |
| **Accessibility** | Non-existent | Built-in screen reader support |

**Simplification Code:**

```jsx
// --- BASIC: Native HTML5 (Complex & Fragile) ---
const DragList = () => {
  const handleDragStart = (e) => e.dataTransfer.setData('text', e.target.id);
  const handleDrop = (e) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text');
    // Manual logic to insert node at specific mouse position...
    // This does not work on iPhones.
  };

  return (
    <div onDrop={handleDrop} onDragOver={(e) => e.preventDefault()}>
      <div id="item-1" draggable onDragStart={handleDragStart}>Item 1</div>
    </div>
  );
};

// --- ADVANCED: dnd-kit (Declarative) ---
import { DndContext, Draggable, Droppable } from '@dnd-kit/core';

const DragListAdvanced = () => {
  return (
    <DndContext onDragEnd={handleDragEnd}>
      <Droppable id="list">
        <Draggable id="item-1">
          {/* Library handles all events and animations */}
          <div>Item 1</div>
        </Draggable>
      </Droppable>
    </DndContext>
  );
};
```
**Why it simplifies:** You save weeks of development time. You don't worry about browser quirks, touch event translation, or pixel math. You focus purely on the business logic of reordering items.

---

### **50. Notification System: Component State vs. Event Bus (Toast Pattern)**

**Basic (Local State):**
You have a `<Toast />` component and a `showToast` state. To trigger a toast from a "Delete Button" deep in the app tree, you have to pass the `showToast` function down through 5 layers of props (Prop Drilling).

**Advanced (Event Bus / Portal Singleton):**
You create a global `toast.show()` function. Any component in the app can call it without knowing where the Toast component is rendered or having access to its state setters.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Coupling** | Tight (Parent controls Child) | Loose (Caller emits event) |
| **Code Location** | Logic in Parent | Logic in Utility/Service |
| **Convenience** | Requires prop passing | Import and call anywhere |

**Simplification Code:**

```jsx
// --- BASIC: Prop Drilling (Annoying) ---
// App.js
const App = () => {
  const [toast, setToast] = useState(null);
  return (
    <div>
      {toast && <div className="toast">{toast}</div>}
      <Dashboard showToast={(msg) => setToast(msg)} />
    </div>
  );
};

// Dashboard.js (Passing it down again)
const Dashboard = ({ showToast }) => <Button onClick={() => showToast('Saved!')} />;


// --- ADVANCED: Singleton/Event Bus (Clean) ---
// toastManager.js
const listeners = new Set();
const toast = {
  show: (msg) => listeners.forEach(fn => fn(msg)),
  subscribe: (fn) => listeners.add(fn),
  unsubscribe: (fn) => listeners.delete(fn)
};

// ToastContainer.jsx (Rendered once in App root)
const ToastContainer = () => {
  const [message, setMessage] = useState(null);

  useEffect(() => {
    toast.subscribe(setMessage);
    return () => toast.unsubscribe(setMessage);
  }, []);

  return message ? <div className="toast">{message}</div> : null;
};

// Button.jsx (Deep in the tree)
import { toast } from './toastManager';

const SaveButton = () => (
  <button onClick={() => toast.show('Saved!')}>
    Save
  </button>
);
```
**Why it simplifies:** You decouple the "Trigger" from the "Display". You can trigger notifications from API interceptors, utility files, or deeply nested components without complex wiring.

---

### **51. Clipboard & Permissions: Imperative API vs. Custom Hook**

**Basic (Imperative One-Liner):**
You write `navigator.clipboard.writeText(text)` directly in the onClick handler. You forget to handle errors (e.g., browser permissions denied, or not on HTTPS), leading to unhandled promise rejections.

**Advanced (Custom Hook Abstraction):**
You create a `useCopyToClipboard` hook. It handles the async operation, the error catching, and provides a "Copied!" state timeout automatically.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Error Handling** | None (App crashes on permissions) | Handled gracefully |
| **User Feedback** | None (User doesn't know it worked) | Built-in success state |
| **Reusability** | Copy-paste code | Import hook |

**Simplification Code:**

```jsx
// --- BASIC: Inline (Unsafe) ---
const CopyButton = ({ text }) => {
  return (
    <button onClick={() => navigator.clipboard.writeText(text)}>
      Copy
    </button>
  );
};

// --- ADVANCED: Custom Hook (Robust) ---
const useCopyToClipboard = () => {
  const [state, setState] = useState(null);

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
      // Reset state after 2 seconds
      setTimeout(() => setState(null), 2000);
    } catch (err) {
      setState('error');
      console.error('Copy failed', err);
    }
  };

  return [state, copy];
};

// Usage
const CopyButton = ({ text }) => {
  const [status, copy] = useCopyToClipboard();

  return (
    <button onClick={() => copy(text)}>
      {status === 'copied' ? '✓ Copied!' : 'Copy'}
    </button>
  );
};
```
**Why it simplifies:** You standardize the UX. Every copy button in your app behaves the same way (same error handling, same feedback duration) without rewriting the logic.

---

### **52. Modern Backend: Client-Side Fetch vs. Server Actions (RSC)**

**Basic (Client-Side Fetching):**
The browser downloads the JS, React hydrates, then it makes a fetch request to an API to get data. This creates a "waterfall" effect where the user sees a loading spinner before content.

**Advanced (React Server Actions / Server Components):**
The server fetches the data *before* sending the HTML to the browser. The user sees content immediately. Server Actions allow the client to call a server function directly, removing the need to build a separate REST API route.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Data Source** | External API Endpoint | Database directly on server |
| **Security** | API keys exposed (if public) | Keys stay on server |
| **Architecture** | Frontend + Backend separate | Full-stack React |

**Simplification Code:**

```jsx
// --- BASIC: Client-Side Data Fetching (Slower) ---
// app/page.js (Client Component)
const TodoList = () => {
  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/todos') // Client requests data after JS loads
      .then(r => r.json())
      .then(data => {
        setTodos(data);
        setLoading(false);
      });
  }, []);

  if (loading) return <Spinner />;
  return <ul>{todos.map(t => <li>{t.title}</li>)}</ul>;
};


// --- ADVANCED: React Server Components (Faster & Simpler) ---
// app/page.js (Server Component - Next.js 13+)
// This code runs ONLY on the server, before the HTML is sent.
import { db } from '@/lib/database'; // Direct DB access, no API needed!

const TodoList = async () => {
  // No useEffect, no useState, no loading spinner needed
  const todos = await db.query('SELECT * FROM todos');

  // HTML is rendered on server and sent to client populated
  return (
    <ul>
      {todos.map(t => <li key={t.id}>{t.title}</li>)}
    </ul>
  );
};
```
**Why it simplifies:** You remove the "Loading..." state for initial data. You stop building unnecessary API endpoints (`/api/users`, `/api/posts`) just to talk to your own database. The frontend and backend merge into a single, cohesive logic stream.
