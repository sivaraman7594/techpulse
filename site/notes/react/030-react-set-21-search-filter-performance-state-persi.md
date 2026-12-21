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
