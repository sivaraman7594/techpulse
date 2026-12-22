<!-- part: Sets 23–30 — UI Infrastructure, Browser APIs & PWA -->
# React Interview Set 26 — Dark Mode, Confirm Dialogs, Data Tables & Masking
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five UI features: dark mode, confirmation dialogs, sortable/filterable tables, input masking and fullscreen. Theming is best done with CSS variables toggled by one piece of state.

```mermaid
flowchart LR
    U["User toggles theme"] --> S["Theme state"]
    S --> A["Set data-theme on html"]
    S --> L["Save to localStorage"]
    A --> V["CSS variables switch colors"]
    B["App start"] --> R["Read saved or system preference"]
    R --> S
```

### Key points
- **Dark mode:** store the theme, apply it via an attribute or class, and persist it.
- **System preference:** default from `prefers-color-scheme` when nothing is saved.
- **Confirm dialogs:** use a reusable promise or context-based dialog instead of `window.confirm` for destructive actions.
- **Tables:** keep sort key and direction in state and derive the rows with `useMemo`.
- **Input masking:** format on change but keep the raw value for submission.
- **Fullscreen:** the Fullscreen API (`requestFullscreen`) must be triggered by a user gesture.

### Quick example
```tsx
function useTheme() {
  const [theme, setTheme] = useState(
    () => localStorage.getItem("theme") ?? "light"
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);
  return [theme, () => setTheme(t => (t === "light" ? "dark" : "light"))];
}
```

> [!TIP]
> Mention avoiding the flash of wrong theme by setting the attribute in an inline script before React hydrates.
<!-- visual:end -->

Here are five more topics comparing **Basic**, **Moderate**, and **Advanced** implementations, focusing on UI control patterns and complex data handling.

---

### **36. Theme Switching (Dark Mode)**

**Scenario:** Implementing a Dark/Light mode toggle for the application.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **CSS Class Toggle** | Toggling a class on the `<body>` or root element. Relies on CSS cascade. Flickers on load (Flash of incorrect theme). |
| **Moderate** | **CSS Variables + State** | Storing the theme in React state and updating CSS Custom Properties (`--bg-color`). Faster, no external CSS dependency. |
| **Advanced** | **System Preference + Hydration** | Using a library (like `next-themes`) to detect system preference, block the hydration mismatch warning, and prevent the "flash" of unstyled content. |

**Code Evolution:**

```jsx
// --- BASIC: Class Toggle (Simple) ---
const Toggle = () => {
  const [isDark, setIsDark] = useState(false);
  
  useEffect(() => {
    document.body.className = isDark ? 'dark' : 'light';
  }, [isDark]);

  return <button onClick={() => setIsDark(!isDark)}>Toggle</button>;
};

// --- MODERATE: CSS Variables (Dynamic) ---
const Toggle = () => {
  const [theme, setTheme] = useState('light');

  useEffect(() => {
    // Update CSS variables directly
    const root = document.documentElement;
    root.style.setProperty('--bg-color', theme === 'light' ? '#fff' : '#000');
  }, [theme]);

  return <button onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')}>Toggle</button>;
};

// --- ADVANCED: System Preference & No Flash (Robust) ---
import { useTheme } from 'next-themes';

const Toggle = () => {
  const { theme, setTheme, systemTheme } = useTheme();

  // Handles system preference detection and localStorage sync automatically
  const currentTheme = theme === 'system' ? systemTheme : theme;

  return (
    <button onClick={() => setTheme(currentTheme === 'dark' ? 'light' : 'dark')}>
      Toggle Mode
    </button>
  );
};
```

---

### **37. Confirmation Dialogs**

**Scenario:** Asking the user for confirmation before performing a dangerous action (e.g., deleting an account).

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Native Browser Confirm** | Using `window.confirm()`. It looks dated, cannot be styled, and blocks the browser tab. |
| **Moderate** | **State Controlled Modal** | Using a state variable (`showConfirm`) to render a custom Modal component. Requires managing the boolean state in the parent component for every action. |
| **Advanced** | **Promise-Based Hook** | A hook that returns a `confirm()` function returning a Promise. Allows writing async logic linearly (`await confirm()`) without managing visible state in the parent. |

**Code Evolution:**

```jsx
// --- BASIC: Native Alert (Ugly) ---
const DeleteButton = () => {
  const handleDelete = () => {
    if (window.confirm('Are you sure?')) {
      deleteItem();
    }
  };
  return <button onClick={handleDelete}>Delete</button>;
};

// --- MODERATE: State Controlled (Verbatim) ---
const DeleteButton = () => {
  const [showModal, setShowModal] = useState(false);
  
  const handleConfirm = () => {
    deleteItem();
    setShowModal(false);
  };

  return (
    <>
      <button onClick={() => setShowModal(true)}>Delete</button>
      {showModal && (
        <Modal>
          <p>Are you sure?</p>
          <button onClick={handleConfirm}>Yes</button>
          <button onClick={() => setShowModal(false)}>No</button>
        </Modal>
      )}
    </>
  );
};

// --- ADVANCED: Promise Hook (Clean Logic) ---
const useConfirm = () => {
  const [promise, setPromise] = useState(null);

  const confirm = () => new Promise((resolve) => {
    setPromise({ resolve });
  });

  const handleConfirm = () => {
    promise?.resolve(true);
    setPromise(null);
  };

  const handleCancel = () => {
    promise?.resolve(false);
    setPromise(null);
  };

  return { confirm, handleConfirm, handleCancel, isOpen: promise !== null };
};

// Usage
const DeleteButton = () => {
  const { confirm, handleConfirm, handleCancel, isOpen } = useConfirm();

  const handleDelete = async () => {
    if (await confirm()) {
      deleteItem(); // Logic is linear and clean
    }
  };

  return (
    <>
      <button onClick={handleDelete}>Delete</button>
      {isOpen && <Modal onConfirm={handleConfirm} onCancel={handleCancel} />}
    </>
  );
};
```

---

### **38. Data Tables (Sorting & Filtering)**

**Scenario:** Displaying a list of data with sortable columns.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Client-Side Sort on Click** | Sorting the array in state using `.sort()` when a header is clicked. Resets on re-render, manual logic for ascending/descending. |
| **Moderate** | **URL Search Params** | Storing sort criteria in the URL (`?sort=name&order=asc`). Enables sharing links and bookmarking. Requires manual parsing of URL. |
| **Advanced** | **TanStack Table (Headless)** | A hook-based library that handles sorting, filtering, and pagination logic. You only handle the rendering; the library manages the complex state machine. |

**Code Evolution:**

```jsx
// --- BASIC: In-Memory Sort (Stateful) ---
const Table = ({ data }) => {
  const [sorted, setSorted] = useState([...data]);

  const sortByName = () => {
    const newSorted = [...sorted].sort((a, b) => a.name.localeCompare(b.name));
    setSorted(newSorted);
  };

  return (
    <table>
      <thead><tr><th onClick={sortByName}>Name</th></tr></thead>
      <tbody>{sorted.map(row => <tr key={row.id}><td>{row.name}</td></tr>)}</tbody>
    </table>
  );
};

// --- MODERATE: URL Params (Sharable) ---
const Table = ({ data }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const sortKey = searchParams.get('sort') || 'name';

  const sortedData = useMemo(() => {
    return [...data].sort((a, b) => a[sortKey].localeCompare(b[sortKey]));
  }, [data, sortKey]);

  return (
    <table>
      <thead>
        <tr>
          <th onClick={() => setSearchParams({ sort: 'name' })}>Name</th>
          <th onClick={() => setSearchParams({ sort: 'age' })}>Age</th>
        </tr>
      </thead>
      {/* ... */}
    </table>
  );
};

// --- ADVANCED: TanStack Table (Feature Rich) ---
import { useReactTable, getCoreRowModel, getSortedRowModel } from '@tanstack/react-table';

const Table = ({ data }) => {
  const [sorting, setSorting] = useState([]);

  const table = useReactTable({
    data,
    columns, // Defined elsewhere
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <table>
      <thead>
        {table.getHeaderGroups().map(headerGroup => (
          <tr key={headerGroup.id}>
            {headerGroup.headers.map(header => (
              <th key={header.id} onClick={header.column.getToggleSortingHandler()}>
                {flexRender(header.column.columnDef.header, header.getContext())}
                {/* Auto adds arrows: '↑' or '↓' */}
                {{ asc: '↑', desc: '↓' }[header.column.getIsSorted()]} 
              </th>
            ))}
          </tr>
        ))}
      </thead>
      {/* ... */}
    </table>
  );
};
```

---

### **39. Input Masking**

**Scenario:** Formatting user input as they type (e.g., Phone Number `(123) 456-7890`).

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Controlled Input + Regex** | Stripping non-numbers on `onChange`. Hard to enforce the visual format while the user is typing (cursor jumps). |
| **Moderate** | **State Formatter** | Updating state with formatted string on every change. Can be buggy if the user deletes characters in the middle of the string. |
| **Advanced** | **Input Mask Library** | Using a library (like `react-input-mask` or `IMask`) that handles cursor position, deletion, and copy-paste logic correctly. |

**Code Evolution:**

```jsx
// --- BASIC: Regex Clean (No Visual Format) ---
const PhoneInput = () => {
  const [value, setValue] = useState('');

  const handleChange = (e) => {
    const cleaned = e.target.value.replace(/\D/g, ''); // Only digits
    setValue(cleaned);
  };

  return <input value={value} onChange={handleChange} />;
};

// --- MODERATE: Manual Formatter (Cursor Issues) ---
const PhoneInput = () => {
  const [value, setValue] = useState('');

  const handleChange = (e) => {
    let cleaned = e.target.value.replace(/\D/g, '');
    // Manual formatting logic
    let formatted = '';
    if (cleaned.length > 0) formatted = `(${cleaned.slice(0,3)}`;
    if (cleaned.length > 3) formatted += `) ${cleaned.slice(3,6)}`;
    if (cleaned.length > 6) formatted += `-${cleaned.slice(6,10)}`;
    
    setValue(formatted);
  };

  return <input value={value} onChange={handleChange} />;
};

// --- ADVANCED: Library (Bulletproof) ---
import InputMask from 'react-input-mask';

const PhoneInput = () => {
  const [value, setValue] = useState('');

  return (
    <InputMask
      mask="(999) 999-9999"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      placeholder="(123) 456-7890"
    >
      {(inputProps) => <input {...inputProps} type="tel" />}
    </InputMask>
  );
};
```

---

### **40. Fullscreen Mode**

**Scenario:** Toggling a video or dashboard to fill the entire screen.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **CSS Fullscreen (Fake)** | Setting `position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; z-index: 9999`. Works visually but doesn't hide the browser UI or OS taskbar. |
| **Moderate** | **Native API Ref** | Using `element.requestFullscreen()` directly in a handler. Requires handling browser prefixes and logic to check if already fullscreen. |
| **Advanced** | **Custom Hook** | A hook that handles the Fullscreen API, error handling (user denied), and listens for the `fullscreenchange` event to sync state (e.g., if user hits `Esc`). |

**Code Evolution:**

```jsx
// --- BASIC: CSS Hack (Fake) ---
const Player = () => {
  const [isFull, setIsFull] = useState(false);

  return (
    <div style={isFull ? { position: 'fixed', inset: 0, zIndex: 9999 } : {}}>
      <video src="..." />
      <button onClick={() => setIsFull(!isFull)}>
        {isFull ? 'Exit' : 'Fullscreen'}
      </button>
    </div>
  );
};

// --- MODERATE: Native API (Functional) ---
const Player = () => {
  const handleFullscreen = () => {
    const elem = document.getElementById('video-container');
    if (!document.fullscreenElement) {
      elem.requestFullscreen().catch(err => alert('Error'));
    } else {
      document.exitFullscreen();
    }
  };

  return (
    <div id="video-container">
      <video src="..." />
      <button onClick={handleFullscreen}>Fullscreen</button>
    </div>
  );
};

// --- ADVANCED: useFullscreen Hook (Robust) ---
const useFullscreen = (ref) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = () => {
    if (!isFullscreen) {
      ref.current?.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  };

  useEffect(() => {
    const handleChange = () => {
      setIsFullscreen(document.fullscreenElement === ref.current);
    };

    document.addEventListener('fullscreenchange', handleChange);
    return () => document.removeEventListener('fullscreenchange', handleChange);
  }, [ref]);

  return [isFullscreen, toggleFullscreen];
};

// Usage
const Player = () => {
  const ref = useRef();
  const [isFullscreen, toggle] = useFullscreen(ref);

  return (
    <div ref={ref}>
      <video src="..." />
      <button onClick={toggle}>
        {isFullscreen ? 'Exit Fullscreen' : 'Go Fullscreen'}
      </button>
    </div>
  );
};
```

<!-- examples:start -->
## More examples & practice

The note compares approaches in short snippets. These examples give complete, typed versions: a theme provider with a system option and no flash, a promise-based confirm dialog, a URL-driven sortable table, a phone mask and a fullscreen hook.

### Example 1 — Theme provider with "system" mode and no flash on load
The note's quick example stores only light or dark. Here the user can also choose "system", the app follows OS changes, and an inline script sets the theme before React loads.
```html
<!-- index.html, inside the head, before any CSS or JS bundle -->
<script>
  (function () {
    try {
      var t = localStorage.getItem("theme") || "system";
      var dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
    } catch (e) {}
  })();
</script>
```
```css
:root { --bg: #ffffff; --fg: #111111; color-scheme: light; }
[data-theme="dark"] { --bg: #111111; --fg: #eeeeee; color-scheme: dark; }
body { background: var(--bg); color: var(--fg); }
```
```tsx
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type Theme = "light" | "dark" | "system";
type Ctx = { theme: Theme; resolved: "light" | "dark"; setTheme: (t: Theme) => void };
const ThemeContext = createContext<Ctx | null>(null);
const query = "(prefers-color-scheme: dark)";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(
    () => (localStorage.getItem("theme") as Theme | null) ?? "system"
  );
  const [systemDark, setSystemDark] = useState(() => matchMedia(query).matches);

  useEffect(() => {
    const mq = matchMedia(query);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const resolved = theme === "system" ? (systemDark ? "dark" : "light") : theme;

  useEffect(() => { document.documentElement.dataset.theme = resolved; }, [resolved]);

  const setTheme = useCallback((t: Theme) => {
    localStorage.setItem("theme", t);
    setThemeState(t);
  }, []);

  const value = useMemo(() => ({ theme, resolved, setTheme }), [theme, resolved, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
```
**Why it matters:** the inline script runs before the first paint, so a dark-mode user never sees a white flash. The provider then keeps React state in sync with the attribute.

### Example 2 — A promise-based confirm dialog from a context provider
The note's `useConfirm` keeps its state in the component that calls it, and a second call would leave the first promise waiting forever. A single provider avoids both problems and can be called from any component.
```tsx
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type Options = { title: string; message: string; confirmLabel?: string };
type ConfirmFn = (options: Options) => Promise<boolean>;
const ConfirmContext = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<Options | null>(null);
  const resolveRef = useRef<((ok: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((opts) => {
    resolveRef.current?.(false);                      // settle any earlier dialog
    setOptions(opts);
    return new Promise<boolean>((resolve) => { resolveRef.current = resolve; });
  }, []);

  const close = (result: boolean) => {
    resolveRef.current?.(result);
    resolveRef.current = null;
    setOptions(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {options && (
        <div role="alertdialog" aria-modal="true" aria-label={options.title} className="overlay">
          <div className="content">
            <h2>{options.title}</h2>
            <p>{options.message}</p>
            <button onClick={() => close(false)} autoFocus>Cancel</button>
            <button onClick={() => close(true)}>{options.confirmLabel ?? "OK"}</button>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used inside ConfirmProvider");
  return ctx;
};

// Usage - the logic reads top to bottom
export function DeleteAccountButton({ deleteAccount }: { deleteAccount: () => Promise<void> }) {
  const confirm = useConfirm();
  const onClick = async () => {
    const ok = await confirm({
      title: "Delete account",
      message: "This cannot be undone.",
      confirmLabel: "Delete",
    });
    if (ok) await deleteAccount();
  };
  return <button onClick={onClick}>Delete account</button>;
}
```
**Why it matters:** the Cancel button has focus first, so pressing Enter by accident does not destroy data. Every promise is always settled, so no `await` hangs.

### Example 3 — A sortable, filterable table whose state lives in the URL
The note's URL example always sorts with `localeCompare` (which fails for numbers) and has no direction. This version supports ascending/descending, numeric columns and a search box, and the link can be shared.
```tsx
import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";

type Row = { id: number; name: string; age: number };
type SortKey = "name" | "age";

export function PeopleTable({ data }: { data: Row[] }) {
  const [params, setParams] = useSearchParams();

  const rawSort = params.get("sort");
  const sortKey: SortKey = rawSort === "age" ? "age" : "name";   // validate untrusted input
  const dir = params.get("dir") === "desc" ? "desc" : "asc";
  const q = params.get("q") ?? "";

  const rows = useMemo(() => {
    const sign = dir === "asc" ? 1 : -1;
    return data
      .filter((r) => r.name.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => {
        const x = a[sortKey], y = b[sortKey];
        const cmp = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
        return cmp * sign;
      });
  }, [data, sortKey, dir, q]);

  const toggle = (key: SortKey) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("sort", key);
      next.set("dir", sortKey === key && dir === "asc" ? "desc" : "asc");
      return next;                                               // keeps the q parameter
    });

  const aria = (key: SortKey) =>
    sortKey === key ? (dir === "asc" ? "ascending" : "descending") : "none";

  return (
    <>
      <input
        placeholder="Search name"
        value={q}
        onChange={(e) => setParams((p) => { const n = new URLSearchParams(p); n.set("q", e.target.value); return n; })}
      />
      <table>
        <thead>
          <tr>
            <th aria-sort={aria("name")}><button onClick={() => toggle("name")}>Name</button></th>
            <th aria-sort={aria("age")}><button onClick={() => toggle("age")}>Age</button></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => <tr key={r.id}><td>{r.name}</td><td>{r.age}</td></tr>)}
        </tbody>
      </table>
    </>
  );
}
```
```text
URL /people?sort=age&dir=desc&q=an
Rows: Anna (41), Ian (35), Dan (22)    (names containing "an", oldest first)
```
**Why it matters:** refreshing the page or sending the link keeps the same view. Sorting numbers with `x - y` avoids "10 comes before 9" text ordering.

### Example 4 — Phone input: format for display, keep digits as the value
The note's moderate version stores the formatted text, so the form submits `(123) 456-7890`. A better pattern is to store only digits and format when rendering.
```tsx
import { useState } from "react";

export function formatPhone(digits: string): string {
  const d = digits.replace(/\D/g, "").slice(0, 10);
  if (d.length === 0) return "";
  if (d.length <= 3) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

export function PhoneInput({ onValue }: { onValue: (digits: string) => void }) {
  const [digits, setDigits] = useState("");

  return (
    <input
      type="tel"
      inputMode="numeric"
      autoComplete="tel-national"
      placeholder="(123) 456-7890"
      value={formatPhone(digits)}
      onChange={(e) => {
        const next = e.target.value.replace(/\D/g, "").slice(0, 10);
        setDigits(next);
        onValue(next);                 // the form gets "1234567890"
      }}
    />
  );
}
```
```text
Typed digits   Displayed        Value sent
12             (12              12
1234           (123) 4          1234
1234567890     (123) 456-7890   1234567890
```
For correct caret handling when editing in the middle of the text, let a library do it. `react-input-mask` relies on `findDOMNode`, which was removed in React 19, so `react-imask` is a safer choice today:
```tsx
import { IMaskInput } from "react-imask";

export function PhoneMasked({ onValue }: { onValue: (digits: string) => void }) {
  return (
    <IMaskInput
      mask="(000) 000-0000"
      unmask                              // onAccept receives only the digits
      type="tel"
      placeholder="(123) 456-7890"
      onAccept={(value: string) => onValue(value)}
    />
  );
}
```
**Why it matters:** the display format and the stored value are different things. Submitting clean digits makes validation and the API simpler.

### Example 5 — A typed `useFullscreen` hook with error handling
The note's hook returns an untyped array and ignores a rejected request. The Fullscreen API returns promises that reject when the browser blocks the request.
```tsx
import { useCallback, useEffect, useRef, useState } from "react";

export function useFullscreen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement === ref.current);
    document.addEventListener("fullscreenchange", onChange);   // also fires on Esc
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggle = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await ref.current?.requestFullscreen();
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Fullscreen is not available.");
    }
  }, []);

  return { ref, isFullscreen, toggle, error, supported: document.fullscreenEnabled };
}

export function Dashboard() {
  const { ref, isFullscreen, toggle, error, supported } = useFullscreen<HTMLDivElement>();
  return (
    <div ref={ref} style={{ background: "var(--bg)" }}>
      <h1>Sales dashboard</h1>
      {supported && (
        <button onClick={toggle}>{isFullscreen ? "Exit fullscreen" : "Fullscreen"}</button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
```
> [!TIP]
> The element needs its own background color. In fullscreen, the browser shows a black backdrop behind elements with a transparent background.

**Why it matters:** the `fullscreenchange` listener keeps the button label correct when the user presses Esc, and `supported` hides the button where the API does not exist (for example, non-video elements on iPhone Safari).

### Practice
1. In Example 1, what does `resolved` return when `theme` is `"system"` and the OS is in dark mode?
   **Answer:** `"dark"`. `theme` stays `"system"` (so the preference is saved as system), but `resolved` is the actual theme applied to the page.
2. Make the confirm dialog in Example 2 close (as "cancel") when the user presses Escape.
   **Answer:** Add `onKeyDown={(e) => e.key === "Escape" && close(false)}` to the dialog container (and give it `tabIndex={-1}` with focus), or listen to `keydown` on `document` in an effect while `options` is set.
3. In Example 3, why copy `prev` into a new `URLSearchParams` instead of calling `setParams({ sort: key })`?
   **Answer:** Passing a plain object replaces all existing parameters, so the `q` search term would be lost on every sort click. Copying `prev` keeps the other parameters.
<!-- examples:end -->
