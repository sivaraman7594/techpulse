<!-- part: Sets 10–16 — API, Data & Architecture Patterns -->
# React Interview Set 14 — dnd-kit, Toasts, Clipboard & Server Actions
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

<!-- examples:start -->
## More examples & practice

These examples add a sortable dnd-kit list with keyboard support, a toast store built on `useSyncExternalStore`, a safer clipboard hook, and a Next.js Server Component with a Server Action.

### Example 1 — A sortable list with pointer and keyboard sensors
The quick example only logs a drop. The most common real task is reordering. dnd-kit provides `arrayMove` and a sortable preset, and a keyboard sensor makes it usable without a mouse.
```tsx
import { useState } from "react";
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor,
  useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates,
  useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

function SortableItem({ id }: { id: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };
  return (
    <li ref={setNodeRef} style={style} {...attributes} {...listeners}>
      {id}
    </li>
  );
}

export function TaskList() {
  const [items, setItems] = useState(["Write spec", "Build UI", "Test", "Ship"]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), // small move starts a drag, so clicks still work
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    setItems(prev => arrayMove(prev, prev.indexOf(String(active.id)), prev.indexOf(String(over.id))));
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <ul>{items.map(id => <SortableItem key={id} id={id} />)}</ul>
      </SortableContext>
    </DndContext>
  );
}
```
```text
Drag "Ship" above "Test"  ->  ["Write spec", "Build UI", "Ship", "Test"]
Keyboard: Tab to an item, Space to pick up, Arrow keys to move, Space to drop
```
**Why it matters:** touch, mouse and keyboard all work with the same `onDragEnd`, and none of it needs pixel math.

### Example 2 — A toast store with several toasts and auto-dismiss
The note's bus keeps one message. This version keeps a list, removes each toast after a delay, and uses `useSyncExternalStore`, the React-recommended way to read an external store. It can still be called outside React.
```tsx
// toast.ts
import { useSyncExternalStore } from "react";

export interface ToastItem { id: number; message: string }

let toasts: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

export const toast = {
  show(message: string, ms = 3000) {
    const id = nextId++;
    toasts = [...toasts, { id, message }];        // new array = new snapshot
    emit();
    setTimeout(() => toast.dismiss(id), ms);
    return id;
  },
  dismiss(id: number) {
    toasts = toasts.filter(t => t.id !== id);
    emit();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  getSnapshot: () => toasts,
};

export function ToastContainer() {
  const items = useSyncExternalStore(toast.subscribe, toast.getSnapshot);
  return (
    <div role="status" aria-live="polite" className="toast-stack">
      {items.map(t => (
        <div key={t.id} className="toast">
          {t.message} <button onClick={() => toast.dismiss(t.id)} aria-label="Dismiss">x</button>
        </div>
      ))}
    </div>
  );
}
```
```ts
// api/client.ts - not a component, still works
import axios from "axios";
import { toast } from "../toast";

export const api = axios.create({ baseURL: "/api" });
api.interceptors.response.use(r => r, err => {
  if (err.response?.status === 500) toast.show("Server error, please try again");
  return Promise.reject(err);
});
```
**Why it matters:** `aria-live` makes screen readers announce each toast, and `getSnapshot` returns the same array until something really changes, which `useSyncExternalStore` requires.

### Example 3 — A clipboard hook that cleans up after itself
The note's hook sets a timeout that can fire after the component unmounted, and two quick clicks start two timers. This version keeps one timer and clears it.
```tsx
import { useCallback, useEffect, useRef, useState } from "react";

type CopyStatus = "idle" | "copied" | "error";

export function useCopyToClipboard(resetMs = 2000) {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);   // on unmount

  const copy = useCallback(async (text: string) => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);            // needs HTTPS (or localhost)
      setStatus("copied");
    } catch {
      setStatus("error");                                   // permission denied or insecure page
    }
    timer.current = setTimeout(() => setStatus("idle"), resetMs);
  }, [resetMs]);

  return { status, copy };
}

export function CopyButton({ text }: { text: string }) {
  const { status, copy } = useCopyToClipboard();
  return (
    <button onClick={() => copy(text)} aria-live="polite">
      {status === "copied" ? "Copied!" : status === "error" ? "Copy failed" : "Copy"}
    </button>
  );
}
```
```text
click -> "Copied!" -> (2 s) -> "Copy"
click twice within 2 s -> still one timer, "Copied!" lasts 2 s after the last click
```
**Why it matters:** the failure case now shows a message instead of an unhandled promise rejection.

### Example 4 — A Server Component with a Server Action (Next.js App Router)
The page reads data on the server, and a form calls a server function directly. No `/api/todos` route and no loading spinner for the first render.
```tsx
// app/todos/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { addTodo } from "@/lib/todos";

const TodoSchema = z.object({ title: z.string().trim().min(1).max(100) });

export async function createTodo(formData: FormData) {
  const parsed = TodoSchema.safeParse({ title: formData.get("title") });
  if (!parsed.success) return;               // a real app would return an error message
  await addTodo(parsed.data.title);
  revalidatePath("/todos");                  // re-render the list with the new item
}
```
```tsx
// app/todos/page.tsx  (Server Component by default)
import { getTodos } from "@/lib/todos";
import { createTodo } from "./actions";

export default async function TodosPage() {
  const todos = await getTodos();            // runs on the server, can query the database

  return (
    <main>
      <ul>{todos.map(t => <li key={t.id}>{t.title}</li>)}</ul>
      <form action={createTodo}>
        <input name="title" required />
        <button type="submit">Add</button>
      </form>
    </main>
  );
}
```
```text
Browser receives HTML that already contains the list.
Submitting the form -> POST to the server action -> list refreshes, no full page reload.
```
> [!WARNING]
> A Server Action is a public HTTP endpoint. Always validate the input and check that the user is allowed to do the action, exactly as you would in an API route.

**Why it matters:** the database code and secrets never reach the browser bundle.

### Practice
1. In Example 2, how do you show a toast for 6 seconds from any file?
   **Answer:** `toast.show("Saved", 6000)`
2. In Example 1, what changes if items are objects like `{ id: string; title: string }`?
   **Answer:** pass `items.map(i => i.id)` to `SortableContext`, and in `onDragEnd` find indexes with `findIndex(i => i.id === active.id)` instead of `indexOf`.
<!-- examples:end -->
