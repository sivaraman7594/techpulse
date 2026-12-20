<!-- part: Interview Q&A -->
# React set 7 - UI Responsiveness: Blocking Updates vs. Concurrency (useTransition), Architecture: Monolith v…
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Four topics: concurrency with useTransition, container versus presentational split, component maps instead of switch statements, and a custom hook for localStorage. Keep urgent updates (typing) separate from slow ones (filtering).

```mermaid
flowchart LR
    A["Keystroke"] --> B["Urgent: update input"]
    A --> C["startTransition"]
    C --> D["Non-urgent: filter big list"]
    D -.->|"interrupted by newer input"| C
```

### Key points
- **useTransition** - marks an update as low priority so the UI stays responsive.
- **isPending** - flag for showing a loading hint during the transition.
- **Container/presentational** - separate data logic from pure display; today hooks often replace containers.
- **Component map** - object lookup from type to component replaces long switch blocks.
- **useLocalStorage** - custom hook syncing state with storage.
- **SSR caution** - guard window access when rendering on a server.

### Quick example
```tsx
import { useState, useTransition } from "react";

function Search({ items }: { items: string[] }) {
  const [query, setQuery] = useState("");
  const [list, setList] = useState(items);
  const [isPending, startTransition] = useTransition();

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setQuery(text);                                   // urgent
    startTransition(() => setList(items.filter(i => i.includes(text))));
  };
  return <input value={query} onChange={onChange} />;
}
// Output: input stays smooth while the large list filters in the background
```

> [!TIP]
> useTransition does not make code faster; it only lets React prioritize and interrupt the slow update.
<!-- visual:end -->

Here are four more advanced comparisons focusing on modern React features, architectural separation, and rendering patterns.

---

### **21. UI Responsiveness: Blocking Updates vs. Concurrency (useTransition)**

**Basic (Blocking Rendering):**
When a user types in a search box that filters a large list (e.g., 10,000 items), the UI "freezes" or stutters with every keystroke. The browser is too busy calculating the list update to update the input field immediately.

**Advanced (Concurrency - useTransition):**
You tell React that the list update is "non-urgent" (a transition). React prioritizes the input field update (urgent) so typing stays smooth, while the list updates in the background.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Responsiveness** | Lags on heavy calculations | Instant input feedback |
| **Prioritization** | All updates treated equally | Urgent vs. Non-Urgent updates |
| **User Experience** | "Janky" typing | Smooth, fluid interface |

**Simplification Code:**

```jsx
// --- BASIC: Blocking (Laggy) ---
const SearchList = () => {
  const [input, setInput] = useState('');
  const [list, setList] = useState([]);

  const handleChange = (e) => {
    const value = e.target.value;
    setInput(value); // Urgent update

    // Heavy calculation blocks the input from rendering visually
    const filtered = heavyFiltering(value); 
    setList(filtered); // Non-urgent update
  };

  return (
    <div>
      <input value={input} onChange={handleChange} />
      <List items={list} />
    </div>
  );
};

// --- ADVANCED: useTransition (Smooth) ---
import { useTransition } from 'react';

const SearchList = () => {
  const [input, setInput] = useState('');
  const [list, setList] = useState([]);
  // isPending tells us if the background task is running
  const [isPending, startTransition] = useTransition();

  const handleChange = (e) => {
    const value = e.target.value;
    
    // 1. Urgent Update: Input updates immediately
    setInput(value);

    // 2. Non-Urgent Update: Mark this as a "transition"
    startTransition(() => {
      const filtered = heavyFiltering(value);
      setList(filtered);
    });
  };

  return (
    <div>
      <input value={input} onChange={handleChange} />
      {/* Show a subtle loading state while the heavy work happens */}
      {isPending && <span>Updating list...</span>}
      <List items={list} />
    </div>
  );
};
```
**Why it simplifies:** You no longer need complex debounce functions (waiting 500ms) to keep the UI responsive. React handles the prioritization for you natively.

---

### **22. Architecture: Monolith vs. Container/Presentational Pattern**

**Basic (Monolith Component):**
You write one component that fetches data, handles logic, formats dates, and renders the HTML. It is hard to test (you need to mock API calls just to test a CSS class) and hard to reuse.

**Advanced (Container/Presentational):**
You split the component in two:
1.  **Container:** Handles logic, API calls, and state.
2.  **Presentational (UI):** Dumb component that just receives props and renders HTML.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Responsibility** | Mixed (Logic + View) | Separated (Logic vs. View) |
| **Reusability** | Low (Tied to API) | High (UI works with any data source) |
| **Testing** | Complex integration tests | Simple unit tests for UI |

**Simplification Code:**

```jsx
// --- BASIC: Monolith (Messy) ---
const UserCard = ({ id }) => {
  const [user, setUser] = useState(null);

  useEffect(() => {
    fetch(`/api/users/${id}`).then(res => res.json()).then(setUser);
  }, [id]);

  if (!user) return <div>Loading...</div>;

  // Logic mixed with View
  const formattedDate = new Date(user.joined).toLocaleDateString();

  return (
    <div className="card">
      <h3>{user.name}</h3>
      <p>Joined: {formattedDate}</p>
    </div>
  );
};

// --- ADVANCED: Separation (Clean) ---

// 1. Presentational Component (Easy to test, easy to reuse)
const UserCardView = ({ name, formattedDate }) => (
  <div className="card">
    <h3>{name}</h3>
    <p>Joined: {formattedDate}</p>
  </div>
);

// 2. Container Component (Handles the dirty work)
const UserCardContainer = ({ id }) => {
  const [user, setUser] = useState(null);

  useEffect(() => {
    fetch(`/api/users/${id}`).then(res => res.json()).then(setUser);
  }, [id]);

  if (!user) return <div>Loading...</div>;

  // Container handles formatting logic
  const formattedDate = new Date(user.joined).toLocaleDateString();

  // Passes clean data to the View
  return <UserCardView name={user.name} formattedDate={formattedDate} />;
};
```
**Why it simplifies:** If the design team changes the card layout, you only edit `UserCardView`. If the backend API changes, you only edit `UserCardContainer`. You stop breaking logic while fixing UI and vice versa.

---

### **23. Dynamic Rendering: Switch Statements vs. Component Maps**

**Basic (Switch/If-Else):**
You have a dashboard that renders different widgets based on a `type` string. You write a massive `switch` statement or a chain of ternary operators inside your JSX.

**Advanced (Object Maps):**
You create a mapping object that links the `type` string to the Component. You look up the component in the object and render it.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Readability** | Low (Nested ternaries) | High (Clean lookup table) |
| **Scalability** | Difficult (File grows huge) | Easy (Just add line to object) |
| **Maintainability** | Logic mixed with JSX | Configuration-based |

**Simplification Code:**

```jsx
// --- BASIC: Switch/Ternary (Ugly) ---
const WidgetRenderer = ({ type, data }) => {
  return (
    <div>
      {type === 'weather' && <WeatherWidget data={data} />}
      {type === 'stocks' && <StockWidget data={data} />}
      {type === 'news' && <NewsWidget data={data} />}
      {type === 'tasks' && <TasksWidget data={data} />}
      {/* Every new widget adds another line here */}
    </div>
  );
};

// --- ADVANCED: Component Map (Scalable) ---
import WeatherWidget from './WeatherWidget';
import StockWidget from './StockWidget';
import NewsWidget from './NewsWidget';
import TasksWidget from './TasksWidget';

// Define the mapping outside the component (Configuration)
const WIDGET_MAP = {
  weather: WeatherWidget,
  stocks: StockWidget,
  news: NewsWidget,
  tasks: TasksWidget,
};

const WidgetRenderer = ({ type, data }) => {
  // Lookup the component
  const WidgetComponent = WIDGET_MAP[type];

  // Handle case where type doesn't exist
  if (!WidgetComponent) return <div>Unknown Widget</div>;

  // Render dynamically
  return <WidgetComponent data={data} />;
};
```
**Why it simplifies:** It removes conditional logic entirely from the render function. Adding a new widget becomes a one-line import and a one-line entry in the object, rather than modifying the component's logic structure.

---

### **24. Data Persistence: Local Storage vs. Custom Hook Synchronization**

**Basic (Manual Sync):**
You want to save a user's theme preference (Dark/Light). You write `localStorage.getItem` in `useEffect` on mount, and `localStorage.setItem` in the `handleChange` function. You repeat this logic for every form or setting you want to save.

**Advanced (Abstracted Hook):**
You create a `useLocalStorage` hook that acts exactly like `useState` but automatically syncs with the browser's local storage.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Code Duplication** | High (Repeated useEffect) | None (Logic in Hook) |
| **API Surface** | Verbose (Get/Set manually) | Identical to `useState` |
| **Error Handling** | Scattered (Try/Catch blocks) | Centralized |

**Simplification Code:**

```jsx
// --- BASIC: Manual Sync (Repetitive) ---
const ThemeToggle = () => {
  const [theme, setTheme] = useState('light');

  // 1. Load on Mount
  useEffect(() => {
    const saved = localStorage.getItem('theme');
    if (saved) setTheme(saved);
  }, []);

  // 2. Save on Change
  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
  };

  return <button onClick={toggleTheme}>{theme}</button>;
};

// --- ADVANCED: Custom Hook (Seamless) ---
const useLocalStorage = (key, initialValue) => {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      return initialValue;
    }
  });

  const setValue = (value) => {
    setStoredValue(value);
    window.localStorage.setItem(key, JSON.stringify(value));
  };

  return [storedValue, setValue];
};

// Usage
const ThemeToggle = () => {
  // Looks and acts exactly like useState!
  const [theme, setTheme] = useLocalStorage('theme', 'light');

  return (
    <button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
      {theme}
    </button>
  );
};
```
**Why it simplifies:** You treat persistent data exactly the same as temporary state. You don't pollute your component with serialization (`JSON.stringify`) or browser API calls (`localStorage`).
