<!-- part: Interview Q&A -->
# React set 26 - Theme Switching (Dark Mode), Confirmation Dialogs, Data Tables (Sorting & Filtering), Input…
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
