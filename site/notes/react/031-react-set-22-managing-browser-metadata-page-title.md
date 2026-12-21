<!-- part: Sets 17–22 — Everyday Patterns, Basic to Advanced -->
# React Interview Set 22 — Page Title, Clipboard, Field Arrays & Drag and Drop
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five browser-integration topics: page title, clipboard, dynamic field arrays, drag and drop, and third-party scripts. Each wraps an imperative browser API in a clean React pattern.

```mermaid
flowchart LR
    S["Set 22"] --> T["16 Page title"]
    S --> C["17 Clipboard"]
    S --> F["18 Field arrays"]
    S --> D["19 Drag and drop"]
    S --> X["20 Third-party scripts"]
    T --> T1["useEffect sets document.title"]
    C --> C1["navigator.clipboard async API"]
    F --> F1["Array state with stable ids"]
    D --> D1["HTML5 events or a library"]
    X --> X1["Load once, clean up"]
```

### Key points
- **Page title:** set `document.title` in an effect, or use a head manager for per-route titles.
- **Clipboard:** `navigator.clipboard.writeText` is async and needs a secure context (HTTPS) and a user gesture.
- **Field arrays:** give each row a stable id as `key`, never the index.
- **Drag and drop:** native HTML5 works for simple cases; libraries add accessibility and touch support.
- **Third-party scripts:** inject once, guard against duplicates, and remove or ignore on unmount.
- **Feedback:** show a short "Copied" state and reset it with a timer.

### Quick example
```tsx
function CopyButton({ text }) {
  const [ok, setOk] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setOk(true);
    setTimeout(() => setOk(false), 1500);
  };
  return <button onClick={copy}>{ok ? "Copied" : "Copy"}</button>;
}
```

> [!TIP]
> Mention that the Clipboard API can reject (permissions or insecure context), so wrap it in try/catch.
<!-- visual:end -->

Here are five more topics comparing **Basic**, **Moderate**, and **Advanced** implementations, focusing on browser integration, dynamic data, and third-party libraries.

---

### **16. Managing Browser Metadata (Page Title)**

**Scenario:** Changing the document title or meta tags when a user navigates to a specific page (e.g., a Profile page).

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **useEffect Hook** | Directly manipulates `document.title`. Simple, but scattered logic if used in many components. |
| **Moderate** | **Custom Hook** | Encapsulates the logic into `useDocumentTitle`. Keeps the component clean and reusable. |
| **Advanced** | **Head Manager (React Helmet)** | Declarative component that manages the entire `<head>`. Supports Server-Side Rendering (SEO) and nested overrides. |

**Code Evolution:**

```jsx
// --- BASIC: Direct Side Effect (Scattered) ---
const ProfilePage = () => {
  useEffect(() => {
    document.title = "User Profile"; 
    // Cleanup is often forgotten, leaving title stuck on previous page
  }, []);

  return <div>Profile Content</div>;
};

// --- MODERATE: Custom Hook (Reusable) ---
const useDocumentTitle = (title) => {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = title;
    
    // Cleanup: restore title on unmount
    return () => document.title = prevTitle;
  }, [title]);
};

const ProfilePage = () => {
  useDocumentTitle("User Profile");
  return <div>Profile Content</div>;
};

// --- ADVANCED: React Helmet (Declarative & SSR Ready) ---
import { Helmet } from 'react-helmet-async';

const ProfilePage = () => {
  return (
    <div>
      <Helmet>
        <title>User Profile | My App</title>
        <meta name="description" content="User details" />
      </Helmet>
      Profile Content
    </div>
  );
};
```

---

### **17. Clipboard Interaction (Copy to Clipboard)**

**Scenario:** A button that copies a discount code to the user's clipboard.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Async/Await Navigator** | Uses the modern Clipboard API directly in the handler. Fails silently on older browsers or non-HTTPS. |
| **Moderate** | **Try/Catch with Feedback** | Adds error handling and visual user feedback (changing button text to "Copied!"). |
| **Advanced** | **Abstracted Hook** | A `useCopyToClipboard` hook that handles the async logic, errors, and automatically resets the "Copied" state after a few seconds. |

**Code Evolution:**

```jsx
// --- BASIC: Direct Call (Fragile) ---
const CopyButton = ({ text }) => {
  return (
    <button onClick={() => navigator.clipboard.writeText(text)}>
      Copy Code
    </button>
  );
};

// --- MODERATE: State Feedback (Better UX) ---
const CopyButton = ({ text }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy");
    }
  };

  return (
    <button onClick={handleCopy}>
      {copied ? "Copied!" : "Copy Code"}
    </button>
  );
};

// --- ADVANCED: Custom Hook (Reusable Logic) ---
const useCopyToClipboard = (resetTime = 2000) => {
  const [state, setState] = useState(null);

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
      setTimeout(() => setState(null), resetTime);
    } catch (e) {
      setState('error');
    }
  };

  return [state, copy];
};

// Usage
const CopyButton = ({ text }) => {
  const [status, copy] = useCopyToClipboard();
  return (
    <button onClick={() => copy(text)}>
      {status === 'copied' ? "✓ Copied!" : "Copy Code"}
    </button>
  );
};
```

---

### **18. Dynamic Form Fields (Field Arrays)**

**Scenario:** A form where users can add multiple "Guest Names" dynamically.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Single Array State** | Manually managing an array in `useState`. Requires careful immutable updates (spreading arrays) when adding/removing. |
| **Moderate** | **useReducer** | Centralizes the logic for "add", "remove", and "update" in a reducer function. Easier to manage complex updates but requires boilerplate. |
| **Advanced** | **Form Library (useFieldArray)** | Using a library hook (React Hook Form) optimized for this specific problem. Handles unique IDs, indices, and validation automatically. |

**Code Evolution:**

```jsx
// --- BASIC: Manual Immutable Updates (Verbose) ---
const GuestForm = () => {
  const [guests, setGuests] = useState([{ name: '' }]);

  const handleChange = (index, e) => {
    const newGuests = [...guests];
    newGuests[index].name = e.target.value;
    setGuests(newGuests);
  };

  const addGuest = () => setGuests([...guests, { name: '' }]);
  
  const removeGuest = (index) => {
    setGuests(guests.filter((_, i) => i !== index));
  };

  return (
    <form>
      {guests.map((guest, i) => (
        <div key={i}>
          <input value={guest.name} onChange={(e) => handleChange(i, e)} />
          <button type="button" onClick={() => removeGuest(i)}>Remove</button>
        </div>
      ))}
      <button type="button" onClick={addGuest}>Add Guest</button>
    </form>
  );
};

// --- MODERATE: useReducer (Structured) ---
const reducer = (state, action) => {
  switch (action.type) {
    case 'ADD': return [...state, { name: '' }];
    case 'REMOVE': return state.filter((_, i) => i !== action.index);
    case 'UPDATE': 
      const copy = [...state];
      copy[action.index].name = action.value;
      return copy;
    default: return state;
  }
};

const GuestForm = () => {
  const [guests, dispatch] = useReducer(reducer, [{ name: '' }]);
  // ... dispatch handlers are cleaner
};

// --- ADVANCED: React Hook Form (Optimized) ---
import { useFieldArray, useForm } from 'react-hook-form';

const GuestForm = () => {
  const { control, register } = useForm();
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'guests'
  });

  return (
    <form>
      {fields.map((field, index) => (
        <div key={field.id}> {/* Unique ID handled automatically */}
          <input {...register(`guests.${index}.name`)} />
          <button type="button" onClick={() => remove(index)}>Remove</button>
        </div>
      ))}
      <button type="button" onClick={() => append({ name: '' })}>Add Guest</button>
    </form>
  );
};
```

---

### **19. Drag and Drop Implementation**

**Scenario:** A simple list where items can be reordered by dragging.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **HTML5 Drag API** | Uses native `onDragStart`, `onDrop`, etc. Requires manual math for positioning and reordering logic. Often buggy and hard to style. |
| **Moderate** | **Custom Hook Abstraction** | Hides the complex drag logic inside a hook. The component receives simple parameters (`draggedIndex`, `handleDrop`). |
| **Advanced** | **DnD Library (dnd-kit)** | Uses a specialized library that handles accessibility (keyboard support), collision detection, and animations out of the box. |

**Code Evolution:**

```jsx
// --- BASIC: HTML5 Native (Complex Logic) ---
const SimpleList = () => {
  const [items, setItems] = useState(['Item 1', 'Item 2']);
  const draggedItem = useRef(null);

  const onDragStart = (e, index) => {
    draggedItem.current = index;
  };

  const onDrop = (e, index) => {
    const copy = [...items];
    const item = copy.splice(draggedItem.current, 1)[0];
    copy.splice(index, 0, item);
    setItems(copy);
  };

  return (
    <ul>
      {items.map((item, index) => (
        <li 
          key={item}
          draggable 
          onDragStart={(e) => onDragStart(e, index)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => onDrop(e, index)}
        >
          {item}
        </li>
      ))}
    </ul>
  );
};

// --- ADVANCED: dnd-kit (Robust & Accessible) ---
import { DndContext, useSortable, SortableContext, verticalListSortingStrategy } from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';

const SortableItem = ({ id, item }) => {
  const { attributes, listeners, setNodeRef } = useSortable({ id });
  return (
    <li ref={setNodeRef} {...attributes} {...listeners}>{item}</li>
  );
};

const AdvancedList = () => {
  const [items, setItems] = useState(['Item 1', 'Item 2']);
  
  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (active.id !== over.id) {
      setItems(arrayMove(items, items.indexOf(active.id), items.indexOf(over.id)));
    }
  };

  return (
    <DndContext onDragEnd={handleDragEnd}>
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <ul>
          {items.map((item) => <SortableItem key={item} id={item} item={item} />)}
        </ul>
      </SortableContext>
    </DndContext>
  );
};
```

---

### **20. Third-Party Script Injection**

**Scenario:** Loading an external script like Google Maps or an Analytics tracker.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Index.html** | Placing the `<script>` tag in `index.html`. Blocks initial page load, slowing down the app startup time. |
| **Moderate** | **useEffect Injection** | Dynamically creating a script tag in `useEffect`. Loads only when the component mounts, but requires manual cleanup. |
| **Advanced** | **Next.js Script Component** | Uses the framework's optimization to load scripts with specific strategies (lazy, after interactive) without blocking the UI. |

**Code Evolution:**

```jsx
// --- BASIC: Hardcoded HTML (Blocking) ---
// index.html
<head>
  <script src="https://chat-widget.com/v1.js"></script> 
  // App won't render until this downloads and executes
</head>

// --- MODERATE: Dynamic Injection (Manual) ---
const ChatWidget = () => {
  useEffect(() => {
    const script = document.createElement('script');
    script.src = "https://chat-widget.com/v1.js";
    script.async = true;
    document.body.appendChild(script);

    return () => {
      document.body.removeChild(script); // Cleanup
    };
  }, []);

  return <div id="chat-container" />;
};

// --- ADVANCED: Next.js Strategy (Optimized) ---
import Script from 'next/script';

const ChatWidget = () => {
  return (
    <>
      {/* 'strategy="lazyOnload"' loads it when browser is idle */}
      <Script 
        src="https://chat-widget.com/v1.js" 
        strategy="lazyOnload"
        onLoad={() => console.log('Chat loaded')}
      />
      <div id="chat-container" />
    </>
  );
};
```

<!-- examples:start -->
## More examples & practice

These examples add typed, production-ready versions of the patterns in this set: a per-route title hook, a clipboard hook with a fallback, validated field arrays, a correct dnd-kit list and a script loader that never injects twice.

### Example 1 — A typed title hook with an app suffix, used per route
The note's hook restores the old title on unmount. In a real app you also want a consistent suffix and a title that updates when data loads (for example a user name).
```tsx
import { useEffect } from "react";

const APP_NAME = "My App";

export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (!title) return; // wait until data is ready
    const previous = document.title;
    document.title = `${title} | ${APP_NAME}`;
    return () => {
      document.title = previous; // restore on unmount
    };
  }, [title]);
}

export function ProfilePage({ user }: { user?: { name: string } }) {
  // Title is "Loading..." first, then "Ada Lovelace | My App"
  useDocumentTitle(user ? user.name : "Loading...");
  return <h1>{user?.name ?? "Loading..."}</h1>;
}
```
```text
Before navigation : My App
On /profile       : Ada Lovelace | My App
After leaving     : My App
```
**Why it matters:** one hook gives every page the same title format, and the cleanup stops a stale title from sticking on the next page.

### Example 2 — Copy to clipboard with a fallback for insecure contexts
`navigator.clipboard` is `undefined` on plain HTTP pages (except localhost). A good hook checks for it and falls back to a hidden textarea.
```tsx
import { useCallback, useEffect, useRef, useState } from "react";

type CopyStatus = "idle" | "copied" | "error";

async function writeText(text: string) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  // Legacy fallback
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(ta);
  if (!ok) throw new Error("Copy failed");
}

export function useCopyToClipboard(resetMs = 2000) {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []); // no timer leak

  const copy = useCallback(async (text: string) => {
    try {
      await writeText(text);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus("idle"), resetMs);
  }, [resetMs]);

  return { status, copy };
}
```
**Why it matters:** the timer is cleared on unmount and on repeated clicks, so you never call `setState` on an unmounted component or get a flickering label.

> [!TIP]
> `document.execCommand` is deprecated. Keep it only as a fallback for old browsers or HTTP pages.

### Example 3 — Field array with stable ids using useReducer
The note's reducer mutates `copy[action.index].name`, and the basic version uses the index as `key`. This version keeps state immutable and gives each row an id, so removing a middle row does not shift the typed values.
```tsx
import { useReducer } from "react";

type Guest = { id: string; name: string };
type Action =
  | { type: "add" }
  | { type: "remove"; id: string }
  | { type: "update"; id: string; name: string };

const newGuest = (): Guest => ({ id: crypto.randomUUID(), name: "" });

function reducer(state: Guest[], action: Action): Guest[] {
  switch (action.type) {
    case "add":
      return [...state, newGuest()];
    case "remove":
      return state.filter((g) => g.id !== action.id);
    case "update":
      return state.map((g) => (g.id === action.id ? { ...g, name: action.name } : g));
  }
}

export function GuestForm() {
  const [guests, dispatch] = useReducer(reducer, undefined, () => [newGuest()]);

  return (
    <form>
      {guests.map((g) => (
        <div key={g.id}>
          <input
            value={g.name}
            onChange={(e) => dispatch({ type: "update", id: g.id, name: e.target.value })}
          />
          <button type="button" onClick={() => dispatch({ type: "remove", id: g.id })}>
            Remove
          </button>
        </div>
      ))}
      <button type="button" onClick={() => dispatch({ type: "add" })}>Add guest</button>
    </form>
  );
}
```
**Why it matters:** with `key={index}`, deleting row 1 of 3 makes React reuse the wrong DOM inputs. A stable id keeps each input tied to its own data.

### Example 4 — React Hook Form field array with validation
The note shows `useFieldArray` without any validation or typing. Here every guest name is required and the error shows next to the field.
```tsx
import { useFieldArray, useForm } from "react-hook-form";

type FormValues = { guests: { name: string }[] };

export function GuestForm() {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: { guests: [{ name: "" }] } });

  const { fields, append, remove } = useFieldArray({ control, name: "guests" });

  return (
    <form onSubmit={handleSubmit((data) => console.log(data))}>
      {fields.map((field, index) => (
        <div key={field.id}>
          <input
            {...register(`guests.${index}.name` as const, {
              required: "Name is required",
              minLength: { value: 2, message: "At least 2 characters" },
            })}
          />
          {errors.guests?.[index]?.name && (
            <span role="alert">{errors.guests[index]?.name?.message}</span>
          )}
          <button type="button" onClick={() => remove(index)} disabled={fields.length === 1}>
            Remove
          </button>
        </div>
      ))}
      <button type="button" onClick={() => append({ name: "" })}>Add guest</button>
      <button type="submit">Save</button>
    </form>
  );
}
```
```text
Submit with an empty row  -> "Name is required" under that row, no submit
Submit with two valid rows -> { guests: [ { name: "Ada" }, { name: "Linus" } ] }
```
**Why it matters:** the library tracks ids, validation and touched state per row, so you write almost no state code.

### Example 5 — Sortable list with dnd-kit (correct imports and keyboard support)
In dnd-kit, `useSortable` and `SortableContext` come from `@dnd-kit/sortable`, not `@dnd-kit/core`. This version also adds drag styles and keyboard sorting.
```tsx
import { useState } from "react";
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor,
  useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext, arrayMove, sortableKeyboardCoordinates,
  useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

function SortableItem({ id }: { id: string }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  const style = { transform: CSS.Transform.toString(transform), transition };
  return (
    <li ref={setNodeRef} style={style} {...attributes} {...listeners}>
      {id}
    </li>
  );
}

export function SortableList() {
  const [items, setItems] = useState(["Item 1", "Item 2", "Item 3"]);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    if (over && active.id !== over.id) {
      setItems((list) =>
        arrayMove(list, list.indexOf(String(active.id)), list.indexOf(String(over.id)))
      );
    }
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <ul>{items.map((id) => <SortableItem key={id} id={id} />)}</ul>
      </SortableContext>
    </DndContext>
  );
}
```
**Why it matters:** the keyboard sensor lets users reorder with Space and arrow keys, which the native HTML5 drag API cannot do.

### Example 6 — A `useScript` hook that never injects the same script twice
The note's effect appends a script on every mount and removes it on unmount. If two components need the same library, you get duplicates. This hook shares one tag and reports its status.
```tsx
import { useEffect, useState } from "react";

type ScriptStatus = "loading" | "ready" | "error";

export function useScript(src: string): ScriptStatus {
  const [status, setStatus] = useState<ScriptStatus>("loading");

  useEffect(() => {
    let el = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);

    if (el?.dataset.status === "ready" || el?.dataset.status === "error") {
      setStatus(el.dataset.status as ScriptStatus);
      return;
    }
    if (!el) {
      el = document.createElement("script");
      el.src = src;
      el.async = true;
      el.dataset.status = "loading";
      document.body.appendChild(el);
    }

    const script = el;
    const onLoad = () => { script.dataset.status = "ready"; setStatus("ready"); };
    const onError = () => { script.dataset.status = "error"; setStatus("error"); };
    script.addEventListener("load", onLoad);
    script.addEventListener("error", onError);
    return () => {
      script.removeEventListener("load", onLoad);
      script.removeEventListener("error", onError);
    };
  }, [src]);

  return status;
}

export function ChatWidget() {
  const status = useScript("https://chat-widget.example.com/v1.js");
  if (status === "error") return <p>Chat is unavailable.</p>;
  return <div id="chat-container">{status === "loading" && "Loading chat..."}</div>;
}
```
**Why it matters:** the script tag stays in the page once loaded (third-party scripts usually cannot be "unloaded"), and each component only listens for its result.

### Practice
1. Write a `useDocumentTitle` variant that only sets the title and does not restore it. When is that the better choice?
   **Answer:** Remove the cleanup function: `useEffect(() => { document.title = title; }, [title]);`. It is fine when every page sets its own title, because the next page overwrites it anyway and there is no flash of the old title.
2. In Example 2, what happens on `http://mysite.com` (not localhost) without the fallback?
   **Answer:** `navigator.clipboard` is `undefined`, so `navigator.clipboard.writeText` throws a `TypeError`. The `try/catch` sets the status to `"error"`, and the button can show "Press Ctrl+C".
3. Add a "Duplicate" button to the reducer in Example 3.
   **Answer:** Add the action `{ type: "duplicate"; id: string }` and the case `case "duplicate": return state.flatMap((g) => g.id === action.id ? [g, { ...g, id: crypto.randomUUID() }] : [g]);`.
<!-- examples:end -->
