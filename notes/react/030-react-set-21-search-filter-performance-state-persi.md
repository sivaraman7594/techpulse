<!-- part: Sets 17–22 — Everyday Patterns, Basic to Advanced -->
# React Interview Set 21 — Search Performance, Persistence, Validation & Responsive
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five topics: search/filter performance, state persistence, input validation, responsive layouts and asset/image handling. Each moves from a naive version to a debounced, persisted, schema-driven or optimized one.

```mermaid
sequenceDiagram
    participant U as User
    participant I as Input
    participant D as Debounce
    participant A as API
    U->>I: types "rea"
    I->>D: value changes
    U->>I: types "react"
    D-->>D: timer reset
    D->>A: one request after pause
    A-->>I: results
```

### Key points
- **Debouncing** waits for a typing pause before searching, cutting requests.
- **useMemo** caches filtered results so unrelated renders do not refilter big lists.
- **useDeferredValue / transitions** keep typing responsive while heavy filtering catches up.
- **State persistence** uses localStorage or the URL so state survives refresh; read it lazily in `useState`.
- **Validation** progresses from manual checks to schema validation (for example Zod).
- **Responsive layouts** prefer CSS media queries; use a hook only when JS behavior must change.
- **Images** need explicit width/height, lazy loading and modern formats to avoid layout shift.

### Quick example
```tsx
function useDebounce(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
// typing "react" quickly -> debounced value updates once, 300ms after the last key
```

> [!TIP]
> Mention cleanup of the timer: without it, stale timers fire and cause race conditions.
<!-- visual:end -->

Here are five more topics comparing **Basic**, **Moderate**, and **Advanced** implementations, focusing on user experience, data persistence, and architectural patterns.

---

### **11. Search & Filter Performance**

**Scenario:** A search input that filters a large list of items.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Immediate State Filter** | Filters the list on every keystroke. Causes lag if the list is large because the filtering logic runs synchronously, blocking the UI. |
| **Moderate** | **Debounced Search** | Uses a debounce function (e.g., 500ms delay) to wait until the user stops typing before filtering. Reduces CPU usage but adds artificial delay. |
| **Advanced** | **useDeferredValue (React 18)** | Uses React's concurrent features. The input updates instantly, but the list updates in the background. Keeps the UI responsive without waiting. |

**Code Evolution:**

```jsx
// --- BASIC: Immediate Filter (Laggy) ---
const SearchList = ({ items }) => {
  const [query, setQuery] = useState('');

  // Runs on every single character typed
  const filteredItems = items.filter(item => 
    item.name.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div>
      <input onChange={(e) => setQuery(e.target.value)} />
      <List items={filteredItems} />
    </div>
  );
};

// --- MODERATE: Debounce (Delayed) ---
import { useState, useEffect } from 'react';
import { debounce } from 'lodash';

const SearchList = ({ items }) => {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  // Only updates 'debouncedQuery' after user stops typing for 500ms
  const handleSearch = debounce((text) => setDebouncedQuery(text), 500);

  return (
    <div>
      <input onChange={(e) => { setQuery(e.target.value); handleSearch(e.target.value); }} />
      <List items={items.filter(i => i.name.includes(debouncedQuery))} />
    </div>
  );
};

// --- ADVANCED: useDeferredValue (Concurrent) ---
import { useState, useDeferredValue, useMemo } from 'react';

const SearchList = ({ items }) => {
  const [query, setQuery] = useState('');
  
  // React prioritizes the Input (urgent) over the List (non-urgent)
  const deferredQuery = useDeferredValue(query);

  // Memoize the heavy calculation
  const filteredItems = useMemo(() => {
    return items.filter(item => 
      item.name.toLowerCase().includes(deferredQuery.toLowerCase())
    );
  }, [deferredQuery, items]);

  return (
    <div>
      {/* Input updates instantly, no lag */}
      <input onChange={(e) => setQuery(e.target.value)} />
      {/* List updates slightly later, but UI never freezes */}
      <List items={filteredItems} />
    </div>
  );
};
```

---

### **12. State Persistence**

**Scenario:** Saving a user's theme preference (Dark/Light mode) so it persists after refreshing the page.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **useState Only** | Resets to default on every refresh. User has to toggle it every time they visit. |
| **Moderate** | **useEffect Sync** | Reads from `localStorage` on mount and writes to it on change. Requires manual JSON parsing/stringifying. |
| **Advanced** | **Custom Hook (`useLocalStorage`)** | Encapsulates the synchronization logic. Works exactly like `useState` but handles persistence automatically. |

**Code Evolution:**

```jsx
// --- BASIC: Ephemeral State (Lost on Refresh) ---
const ThemeToggle = () => {
  const [theme, setTheme] = useState('light');
  
  return <button onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')}>{theme}</button>;
};

// --- MODERATE: Manual Sync (Verbatim) ---
const ThemeToggle = () => {
  // 1. Initialize from storage
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');

  // 2. Save on change
  useEffect(() => {
    localStorage.setItem('theme', theme);
  }, [theme]);

  return <button onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')}>{theme}</button>;
};

// --- ADVANCED: Custom Hook (Seamless) ---
const useLocalStorage = (key, initialValue) => {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved ? JSON.parse(saved) : initialValue;
    } catch { return initialValue; }
  });

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue];
};

// Usage: Looks exactly like useState
const ThemeToggle = () => {
  const [theme, setTheme] = useLocalStorage('theme', 'light');
  return <button onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')}>{theme}</button>;
};
```

---

### **13. Input Validation**

**Scenario:** Validating a password field (e.g., minimum length, special characters).

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **On-Submit Alert** | Only checks validity when the user clicks "Submit". User has to re-fill the form if they make a mistake. |
| **Moderate** | **Real-time State Check** | Checks validity inside the `onChange` handler. Updates an error state variable. Immediate feedback, but logic gets messy inside the handler. |
| **Advanced** | **Schema Validation (Zod/Yup)** | Defines a validation schema. The library handles the complex logic (e.g., "must match confirm password"). Cleaner and scalable. |

**Code Evolution:**

```jsx
// --- BASIC: Submit Alert (Late Feedback) ---
const Form = () => {
  const [password, setPassword] = useState('');

  const handleSubmit = () => {
    if (password.length < 8) {
      alert('Password too short!'); // User has to fix it now
    } else {
      submitForm();
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input onChange={(e) => setPassword(e.target.value)} />
      <button>Submit</button>
    </form>
  );
};

// --- MODERATE: Real-time State (Immediate Feedback) ---
const Form = () => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const val = e.target.value;
    setPassword(val);
    if (val.length < 8) setError('Too short');
    else if (!/[A-Z]/.test(val)) setError('Needs capital');
    else setError(''); // Logic gets messy here
  };

  return (
    <form>
      <input onChange={handleChange} />
      {error && <span className="error">{error}</span>}
    </form>
  );
};

// --- ADVANCED: Schema Validation (Scalable) ---
import { z } from 'zod';

const passwordSchema = z.string()
  .min(8, 'Too short')
  .regex(/[A-Z]/, 'Needs capital letter');

const Form = () => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const val = e.target.value;
    setPassword(val);
    
    // Zod handles the logic
    const result = passwordSchema.safeParse(val);
    if (!result.success) setError(result.error.errors[0].message);
    else setError('');
  };
  
  // ... render
};
```

---

### **14. Responsive Layouts**

**Scenario:** Showing a mobile menu vs. a desktop sidebar.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **CSS Hiding** | Renders both components but hides one with CSS (`display: none`). Both components mount and run logic, wasting resources. |
| **Moderate** | **CSS Modules/Media Queries** | Uses CSS classes to toggle visibility. Cleaner styles, but DOM nodes still exist for the hidden element. |
| **Advanced** | **JS Media Query Hook** | Uses `useMediaQuery` hook. Only renders the component that matches the screen size. Saves memory and prevents layout thrashing. |

**Code Evolution:**

```jsx
// --- BASIC: CSS Hiding (Wasteful) ---
const Layout = () => {
  return (
    <div>
      {/* Both exist in DOM */}
      <div className="hidden md:block">
        <DesktopSidebar /> 
      </div>
      <div className="block md:hidden">
        <MobileMenu />
      </div>
    </div>
  );
};

// --- MODERATE: Class Logic (Standard) ---
const Layout = () => {
  // 'isMobile' derived from a resize event listener or CSS module logic
  return (
    <div className={styles.container}>
      <Sidebar /> {/* Sidebar internally uses CSS to change layout */}
    </div>
  );
};

// --- ADVANCED: Conditional Rendering (Optimized) ---
import { useMediaQuery } from 'react-responsive';

const Layout = () => {
  const isMobile = useMediaQuery({ maxWidth: 767 });

  return (
    <div>
      {/* Only ONE component is actually created in the DOM */}
      {isMobile ? <MobileMenu /> : <DesktopSidebar />}
    </div>
  );
};
```

---

### **15. Asset & Image Handling**

**Scenario:** Displaying images in a gallery or user profile.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Static Import Path** | Hardcoding the public URL (`src="/images/profile.png"`). No optimization, no resize handling. |
| **Moderate** | **Dynamic Imports** | Importing images as modules to get hashed filenames (cache busting). Passing the object as src. |
| **Advanced** | **Next.js Image Component** | Automatically resizes, compresses, and lazy-loads images. Prevents "Layout Shift" (CLS) by reserving space. |

**Code Evolution:**

```jsx
// --- BASIC: Static Path (Rigid) ---
const Avatar = () => {
  return <img src="/images/avatar.png" alt="Profile" />;
};

// --- MODERATE: Module Import (Cache Busted) ---
import avatarImg from '../assets/avatar.png'; // Returns a dynamic path like 'avatar.8234.png'

const Avatar = () => {
  return <img src={avatarImg} alt="Profile" />;
};

// --- ADVANCED: Optimized Component (Performance) ---
import Image from 'next/image';
import avatarImg from '../assets/avatar.png';

const Avatar = () => {
  return (
    <Image 
      src={avatarImg} 
      alt="Profile" 
      placeholder="blur" // Shows blur while loading
      // Next.js serves the image in WebP format and correct size automatically
    />
  );
};
```

<!-- examples:start -->
## More examples & practice

These examples add a debounced search wired to a query with cancellation, `useDeferredValue` with a memoized list, a persisted Zustand store with versioned migration, touched-field validation with Zod, and responsive layout and images using CSS first.

### Example 1 — Debounced server search with cancellation and no flicker
The note's lodash version creates a new debounced function on every render, so the debounce never works. A debounced value plus a query avoids that. The query cancels old requests and keeps the previous results on screen while new ones load.
```tsx
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";
import { useDebounce } from "./useDebounce";   // the hook from "At a glance": useDebounce(value, ms)

interface Product { id: number; name: string }

async function searchProducts(q: string, signal: AbortSignal): Promise<Product[]> {
  const res = await fetch(`/api/products?q=${encodeURIComponent(q)}`, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function ProductSearch() {
  const [text, setText] = useState("");
  const debounced = useDebounce(text, 300);

  const { data = [], isFetching } = useQuery({
    queryKey: ["search", debounced],
    queryFn: ({ signal }) => searchProducts(debounced, signal),   // aborted when the key changes
    enabled: debounced.trim().length >= 2,
    placeholderData: keepPreviousData,                            // old results stay until new ones arrive
  });

  return (
    <>
      <input value={text} onChange={e => setText(e.target.value)} placeholder="Search products" />
      {isFetching && <small>Searching...</small>}
      <ul>{data.map(p => <li key={p.id}>{p.name}</li>)}</ul>
    </>
  );
}
```
```text
User types "shoes" quickly (5 keystrokes in 400 ms)
-> 1 request: GET /api/products?q=shoes
User types "shoe" then "shoes" 350 ms later -> request for "shoe" is cancelled if still running
```
**Why it matters:** one request per pause, no out-of-order results, and no empty list flashing between searches.

### Example 2 — useDeferredValue with a memoized list, and a "stale" hint
`useDeferredValue` only helps if the slow child can skip work when its props did not change, so wrap it in `memo`.
```tsx
import { memo, useDeferredValue, useMemo, useState } from "react";

interface Item { id: number; name: string }

const ResultList = memo(function ResultList({ items }: { items: Item[] }) {
  return <ul>{items.map(i => <li key={i.id}>{i.name}</li>)}</ul>;
});

export function SearchList({ items }: { items: Item[] }) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const isStale = query !== deferredQuery;          // the list is behind the input

  const filtered = useMemo(() => {
    const q = deferredQuery.toLowerCase();
    return items.filter(i => i.name.toLowerCase().includes(q));
  }, [items, deferredQuery]);

  return (
    <>
      <input value={query} onChange={e => setQuery(e.target.value)} />
      <div style={{ opacity: isStale ? 0.6 : 1, transition: "opacity 0.15s" }}>
        <ResultList items={filtered} />
      </div>
    </>
  );
}
```
```text
Fast typing: input shows every letter at once; list dims, then jumps to the latest result.
No fixed delay: on a fast device the list updates almost immediately.
```
**Why it matters:** debounce waits a fixed time and cuts network calls. `useDeferredValue` is for slow rendering. Use debounce for requests, deferred values for heavy local filtering.

### Example 3 — A persisted store with a version and a migration
`useLocalStorage` is fine for one value. For app settings, Zustand's `persist` middleware can store only some fields and upgrade old saved data when the shape changes.
```ts
import { create } from "zustand";
import { persist } from "zustand/middleware";

type Theme = "light" | "dark";

interface PrefsState {
  theme: Theme;
  sidebarOpen: boolean;          // not persisted
  setTheme: (t: Theme) => void;
  toggleSidebar: () => void;
}

export const usePrefs = create<PrefsState>()(
  persist(
    set => ({
      theme: "light",
      sidebarOpen: true,
      setTheme: theme => set({ theme }),
      toggleSidebar: () => set(s => ({ sidebarOpen: !s.sidebarOpen })),
    }),
    {
      name: "prefs",                                   // localStorage key
      version: 1,
      partialize: s => ({ theme: s.theme }),           // save only the theme
      migrate: (persisted, version) => {
        const old = persisted as { dark?: boolean; theme?: Theme };
        if (version === 0) return { theme: old.dark ? "dark" : "light" } as { theme: Theme };  // v0 stored { dark: true }
        return persisted as { theme: Theme };
      },
    },
  ),
);
```
```text
localStorage["prefs"] before: {"state":{"dark":true},"version":0}
localStorage["prefs"] after : {"state":{"theme":"dark"},"version":1}
```
**Why it matters:** old visitors keep their choice after you rename a field, and temporary UI state does not leak into storage.

### Example 4 — Validate after the user leaves the field, with Zod
Showing errors on every keystroke is noisy. Track which fields were touched, and show every failed rule. Note that Zod issues are in `error.issues` (the older `error.errors` alias is not in Zod 4).
```tsx
import { useState } from "react";
import { z } from "zod";

const passwordSchema = z
  .string()
  .min(8, "At least 8 characters")
  .regex(/[A-Z]/, "One capital letter")
  .regex(/[0-9]/, "One number");

export function PasswordField() {
  const [value, setValue] = useState("");
  const [touched, setTouched] = useState(false);

  const result = passwordSchema.safeParse(value);
  const problems = result.success ? [] : result.error.issues.map(i => i.message);

  return (
    <div>
      <input
        type="password"
        value={value}
        onChange={e => setValue(e.target.value)}
        onBlur={() => setTouched(true)}
        aria-invalid={touched && problems.length > 0}
      />
      {touched && problems.length > 0 && (
        <ul role="alert">{problems.map(p => <li key={p}>{p}</li>)}</ul>
      )}
    </div>
  );
}
```
```text
Type "abc" and leave the field:
- At least 8 characters
- One capital letter
- One number
Type "Abcdefg1": the list disappears
```
**Why it matters:** the user sees all the rules at once instead of fixing one error at a time.

### Example 5 — Responsive layout and images without JavaScript
The note's JS `useMediaQuery` is only needed to mount different components. For layout, container queries react to the space the component really has, not the window.
```css
.cards { container-type: inline-size; }

.card-grid { display: grid; gap: 1rem; grid-template-columns: 1fr; }

@container (min-width: 600px) {
  .card-grid { grid-template-columns: repeat(2, 1fr); }
}
@container (min-width: 900px) {
  .card-grid { grid-template-columns: repeat(3, 1fr); }
}
```
```tsx
export function Gallery({ photos }: { photos: { id: number; alt: string; base: string }[] }) {
  return (
    <div className="cards">
      <div className="card-grid">
        {photos.map((p, i) => (
          <picture key={p.id}>
            <source type="image/avif" srcSet={`${p.base}-400.avif 400w, ${p.base}-800.avif 800w`} sizes="(min-width: 900px) 33vw, 100vw" />
            <source type="image/webp" srcSet={`${p.base}-400.webp 400w, ${p.base}-800.webp 800w`} sizes="(min-width: 900px) 33vw, 100vw" />
            <img
              src={`${p.base}-800.jpg`}
              alt={p.alt}
              width={800}
              height={600}
              loading={i < 3 ? "eager" : "lazy"}     // first row loads at once
              decoding="async"
            />
          </picture>
        ))}
      </div>
    </div>
  );
}
```
```text
Sidebar open (container 500 px wide) -> 1 column
Sidebar closed (container 1000 px)   -> 3 columns, with the same component and no JS
```
**Why it matters:** the browser picks the best format and size, `width` and `height` prevent layout shift, and no hook re-renders anything on resize.

### Practice
1. Why does `debounce(fn, 500)` inside a component body fail to debounce?
   **Answer:** each render creates a new debounced function with its own timer, so the timers never cancel each other. Debounce a value (`useDebounce`) or create the debounced function once with `useMemo`/`useRef`.
2. Add a "touched" state to Example 4 so errors also show after the user presses Submit without visiting the field.
   **Answer:** in the submit handler call `setTouched(true)` and stop if `problems.length > 0`: `if (!result.success) { setTouched(true); return; }`.
<!-- examples:end -->
