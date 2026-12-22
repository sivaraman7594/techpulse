<!-- part: Sets 2–9 — Core Patterns, Basic vs Advanced -->
# React Interview Set 2 — Class vs Hooks, Context, Custom Hooks & Optimization
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five basic-versus-advanced comparisons: class versus hooks, complex state, prop drilling versus context, custom data-fetching hooks and optimization. The takeaway: advanced React reduces complexity instead of adding it.

```mermaid
flowchart LR
    A["Basic"] --> B["Class components"]
    A --> C["Prop drilling"]
    A --> D["Fetch in every component"]
    E["Advanced"] --> F["Function + hooks"]
    E --> G["Context"]
    E --> H["Custom hook"]
    B -.-> F
    C -.-> G
    D -.-> H
```

### Key points
- **Hooks vs classes** - logic grouped by purpose, no this binding.
- **useEffect** - replaces componentDidMount and componentDidUpdate in one place.
- **useReducer** - better than many useState calls for related, complex state.
- **Context** - skips the intermediate components when passing data deep.
- **Custom hook** - packages fetching, loading and error state for reuse.
- **Memoization** - React.memo, useMemo and useCallback avoid wasted renders; measure first.

### Quick example
```tsx
import { useState, useEffect } from "react";

function useFetch<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch(url).then(r => r.json()).then(d => { setData(d); setLoading(false); });
  }, [url]);
  return { data, loading };
}
// Usage: const { data, loading } = useFetch<User[]>("/api/users");
// Output: loading is true first, then false with data filled in
```

> [!TIP]
> Do not memoize everything; say you profile first, then optimize the proven hot spots.
<!-- visual:end -->

Here is a guide comparing **Basic Implementation** (how we start) vs. **Advanced Implementation** (how it simplifies and scales in the real world).

The key takeaway is that **Advanced React is about reducing complexity, not adding it.**

---

### **1. Component Logic: Class vs. Hooks**

**Basic (Class Components):**
In the early days (or beginner tutorials), we used Class components. You have to understand `this`, binding methods, and lifecycle methods are split apart.

**Advanced (Functional Components + Hooks):**
Modern React uses functions. Logic is grouped by *what it does*, not *when it happens*. No more `this`.

| Feature | Basic Implementation | Advanced / Simplified Implementation |
| :--- | :--- | :--- |
| **Code Style** | Verbose Classes | Concise Functions |
| **State** | `this.state` / `this.setState` | `useState` hook |
| **Lifecycle** | `componentDidMount`, `componentDidUpdate` (scattered logic) | `useEffect` (grouped logic) |

**Simplification Code:**

```jsx
// --- BASIC: Class Component (Verbose) ---
class UserStatus extends React.Component {
  constructor(props) {
    super(props);
    this.state = { count: 0 };
  }

  componentDidMount() {
    document.title = `Count: ${this.state.count}`;
  }

  componentDidUpdate() {
    document.title = `Count: ${this.state.count}`;
  }

  render() {
    return (
      <button onClick={() => this.setState({ count: this.state.count + 1 })}>
        Count: {this.state.count}
      </button>
    );
  }
}

// --- ADVANCED: Functional Component (Simplified) ---
import { useState, useEffect } from 'react';

const UserStatus = () => {
  const [count, setCount] = useState(0);

  // useEffect handles both Mount and Update in one place
  useEffect(() => {
    document.title = `Count: ${count}`;
  }, [count]); // Dependency array controls when it runs

  return (
    <button onClick={() => setCount(count + 1)}>
      Count: {count}
    </button>
  );
};
```
**Why it simplifies:** You write 50% less code. Logic related to the document title is in one block, not split across two lifecycle methods.

---

### **2. State Management: Singular vs. Complex**

**Basic (Multiple useState hooks):**
Beginners often create a separate state variable for every field. This leads to "prop drilling" or repetitive update logic.

**Advanced (useReducer):**
When state logic gets complex (multiple sub-values or dependent actions), `useReducer` centralizes all logic into a single "reducer" function.

| Feature | Basic Implementation | Advanced / Simplified Implementation |
| :--- | :--- | :--- |
| **Scenario** | Simple form with 2 inputs | Complex form (validation, reset, multi-step) |
| **Approach** | `useState` for email, `useState` for password | `useReducer` for the whole form state |
| **Maintenance** | Logic scattered in handlers | Logic centralized in one switch statement |

**Simplification Code:**

```jsx
// --- BASIC: Multiple States (Scattered Logic) ---
const FormBasic = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  // Logic is repeated inside event handlers
  const handleEmail = (e) => {
    setEmail(e.target.value);
    if(!e.target.value.includes('@')) setError('Invalid');
    else setError('');
  }
  // ... more handlers for password etc.
  return ( <form>...inputs...</form> );
};

// --- ADVANCED: useReducer (Centralized Logic) ---
const initialState = { email: '', password: '', error: '' };

const formReducer = (state, action) => {
  switch (action.type) {
    case 'FIELD_CHANGE':
      return { ...state, [action.field]: action.value, error: '' };
    case 'VALIDATE':
      return { ...state, error: action.payload };
    case 'RESET':
      return initialState;
    default:
      return state;
  }
};

const FormAdvanced = () => {
  const [state, dispatch] = useReducer(formReducer, initialState);

  // One unified handler for all inputs
  const handleChange = (e) => {
    dispatch({ 
      type: 'FIELD_CHANGE', 
      field: e.target.name, 
      value: e.target.value 
    });
  };

  return (
    <form>
      <input name="email" onChange={handleChange} />
      {/* No logic needed inside the component itself */}
    </form>
  );
};
```
**Why it simplifies:** The component becomes "dumb" (just UI). All the heavy lifting logic lives in the reducer, which is easier to test and debug.

---

### **3. Data Sharing: Prop Drilling vs. Context**

**Basic (Prop Drilling):**
Passing data through multiple layers of components that don't even need the data, just to get it to a child deep down.

**Advanced (Context API):**
Creating a "global pipe" that bypasses the intermediate components.

| Feature | Basic Implementation | Advanced / Simplified Implementation |
| :--- | :--- | :--- |
| **Method** | Passing props `Parent -> Child -> GrandChild` | Context Provider/Consumer |
| **Pain Point** | Changing data shape requires editing 3 components | Changes only happen in Provider and Consumer |
| **Readability** | Component signatures are cluttered with props | Components only declare what they need |

**Simplification Code:**

```jsx
// --- BASIC: Prop Drilling (Messy) ---
const App = () => {
  const user = { name: 'John' };
  return <Layout user={user} />; // Pass user down
};

const Layout = ({ user }) => {
  return <Sidebar user={user} />; // Layout doesn't use 'user', just passes it
};

const Sidebar = ({ user }) => {
  return <UserAvatar user={user} />; // Finally uses 'user'
};

// --- ADVANCED: Context (Clean) ---
const UserContext = React.createContext();

const App = () => {
  const user = { name: 'John' };
  return (
    <UserContext.Provider value={user}>
      <Layout /> 
    </UserContext.Provider>
  );
};

const Layout = () => {
  return <Sidebar />; // No props needed!
};

const Sidebar = () => {
  return <UserAvatar />; 
};

const UserAvatar = () => {
  // Only the component that needs data consumes it
  const user = useContext(UserContext);
  return <div>{user.name}</div>;
};
```
**Why it simplifies:** Intermediate components (`Layout`, `Sidebar`) are decoupled from the data. They don't break if you change the user structure.

---

### **4. Data Fetching: Isolated vs. Custom Hooks**

**Basic (Inside Component):**
Writing `useEffect`, `fetch`, loading states, and error handling inside every component that needs data.

**Advanced (Custom Hooks):**
Extracting the fetching logic into a reusable hook. The component only cares about the result.

| Feature | Basic Implementation | Advanced / Simplified Implementation |
| :--- | :--- | :--- |
| **Location** | Logic inside Component UI | Logic inside Custom Hook |
| **Reusability** | Copy-pasting code for different components | Import hook anywhere |
| **Component Size** | Large (Logic + UI) | Small (UI only) |

**Simplification Code:**

```jsx
// --- BASIC: Logic inside Component (Cluttered) ---
const UserList = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/users')
      .then(res => res.json())
      .then(data => {
        setUsers(data);
        setLoading(false);
      });
  }, []);

  if (loading) return <div>Loading...</div>;
  return <ul>{users.map(u => <li key={u.id}>{u.name}</li>)}</ul>;
};

// --- ADVANCED: Custom Hook (Clean) ---
// 1. The Logic (Saved in useFetch.js)
const useFetch = (url) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(url)
      .then(res => res.json())
      .then(data => {
        setData(data);
        setLoading(false);
      });
  }, [url]);

  return { data, loading };
};

// 2. The Component (Super Simple)
const UserList = () => {
  const { data: users, loading } = useFetch('/api/users');

  if (loading) return <div>Loading...</div>;
  return <ul>{users.map(u => <li key={u.id}>{u.name}</li>)}</ul>;
};
```
**Why it simplifies:** The component file is drastically shorter. If you need to change how fetching works (e.g., add authentication headers), you change the Hook file once, and it updates everywhere.

---

### **5. Performance: Optimization**

**Basic (Re-renders on everything):**
By default, React re-renders a component and all its children whenever its state changes. This is fine for small apps but kills performance in large lists or heavy charts.

**Advanced (Memoization):**
Using `React.memo`, `useMemo`, and `useCallback` to tell React: "Don't recalculate this unless specific data changes."

| Feature | Basic Implementation | Advanced / Simplified Implementation |
| :--- | :--- | :--- |
| **Rendering** | Re-renders everything on parent update | Selective re-rendering |
| **Functions** | Functions recreated every render | Stable function references with `useCallback` |
| **Heavy Math** | Runs on every render | Runs only when inputs change (`useMemo`) |

**Simplification Code:**

```jsx
// --- BASIC: Performance Waste ---
const App = () => {
  const [count, setCount] = useState(0);
  const [list, setList] = useState(['Apple', 'Banana']);

  // This function is recreated every time 'count' changes
  const removeItem = (item) => {
    setList(list.filter(i => i !== item));
  };

  return (
    <div>
      <button onClick={() => setCount(count + 1)}>Count: {count}</button>
      {/* List re-renders even though only 'count' changed */}
      <ShoppingList items={list} removeItem={removeItem} />
    </div>
  );
};

// --- ADVANCED: Optimized ---
const App = () => {
  const [count, setCount] = useState(0);
  const [list, setList] = useState(['Apple', 'Banana']);

  // useCallback keeps this function stable (same memory reference)
  const removeItem = useCallback((item) => {
    setList(prev => prev.filter(i => i !== item));
  }, []); // No dependencies = function never changes

  return (
    <div>
      <button onClick={() => setCount(count + 1)}>Count: {count}</button>
      {/* React.memo ensures List does NOT re-render if props haven't changed */}
      <ShoppingList items={list} removeItem={removeItem} />
    </div>
  );
};

// Wrap component in memo to enable shallow prop comparison
const ShoppingList = React.memo(({ items, removeItem }) => {
  console.log("List Rendered"); // Won't log when 'count' changes in parent
  return <ul>{items.map(i => <li key={i}>{i}</li>)}</ul>;
});
```
**Why it simplifies:** It prevents the browser from doing unnecessary work. You decouple the heavy parts of your UI from the frequently changing parts (like a simple counter or text input).

---

### **Summary Table: The Evolution**

| Topic | Basic Approach | Advanced Approach | How it Simplifies |
| :--- | :--- | :--- | :--- |
| **Logic** | Class Components | Functional Hooks | Less boilerplate, easier to read. |
| **State** | Multiple `useState` | `useReducer` | Centralizes complex logic. |
| **Data Flow** | Prop Drilling | Context API | Removes intermediate dependencies. |
| **Async** | `useEffect` inside component | Custom Hooks (`useFetch`) | Reusable logic, cleaner UI files. |
| **Performance**| Re-renders everything | `React.memo` / `useMemo` | Prevents lag in large applications. |

The path from Basic to Advanced is the path from **"Writing code that works"** to **"Writing code that is maintainable, reusable, and fast."**

<!-- examples:start -->
## More examples & practice

This note compares basic and advanced ways to write React. These examples add a lifecycle migration that has a real bug in the class version, a typed reducer, a way to fix prop drilling without Context, a reusable generic fetch hook and a way to measure before you optimize.

### Example 1 — Class lifecycle to hooks: the "room changed" bug
The note's class example only updates the page title. A more realistic case is a chat room subscription that must change when the `roomId` prop changes. Classes need three methods and are easy to get wrong.
```tsx
import { Component, useEffect } from "react";

// Fake chat client used by both versions
const chat = {
  subscribe(roomId: string, onMsg: (m: string) => void) {
    console.log("connect", roomId);
    const id = setInterval(() => onMsg(`hello from ${roomId}`), 2000);
    return () => { console.log("disconnect", roomId); clearInterval(id); };
  },
};

// --- BASIC: class. Forget componentDidUpdate and the old room stays connected
class ChatRoomClass extends Component<{ roomId: string }> {
  private unsubscribe?: () => void;

  componentDidMount() {
    this.unsubscribe = chat.subscribe(this.props.roomId, console.log);
  }
  componentDidUpdate(prev: { roomId: string }) {
    if (prev.roomId !== this.props.roomId) {
      this.unsubscribe?.();
      this.unsubscribe = chat.subscribe(this.props.roomId, console.log);
    }
  }
  componentWillUnmount() {
    this.unsubscribe?.();
  }
  render() { return <h2>Room: {this.props.roomId}</h2>; }
}

// --- ADVANCED: one effect describes connect + disconnect for the current roomId
function ChatRoom({ roomId }: { roomId: string }) {
  useEffect(() => {
    const unsubscribe = chat.subscribe(roomId, console.log);
    return unsubscribe;      // runs when roomId changes AND on unmount
  }, [roomId]);

  return <h2>Room: {roomId}</h2>;
}
```
```text
Mount with "general"       -> connect general
Change prop to "random"    -> disconnect general, connect random
Unmount                    -> disconnect random
```
**Why it matters:** with hooks, the dependency array replaces the manual "did the prop change?" comparison.

### Example 2 — A typed useReducer for a multi-field form
The note's reducer handles only text fields. Real forms also have a submit status. TypeScript's discriminated unions make every action checkable.
```tsx
import { FormEvent, useReducer } from "react";

type State = {
  values: { email: string; password: string };
  errors: Partial<Record<"email" | "password", string>>;
  status: "idle" | "submitting" | "success";
};

type Action =
  | { type: "change"; field: "email" | "password"; value: string }
  | { type: "invalid"; errors: State["errors"] }
  | { type: "submit" }
  | { type: "success" }
  | { type: "reset" };

const initial: State = { values: { email: "", password: "" }, errors: {}, status: "idle" };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "change":
      return { ...state, values: { ...state.values, [action.field]: action.value }, errors: {} };
    case "invalid":  return { ...state, errors: action.errors, status: "idle" };
    case "submit":   return { ...state, status: "submitting" };
    case "success":  return { ...state, status: "success" };
    case "reset":    return initial;
  }
}

export function LoginForm() {
  const [state, dispatch] = useReducer(reducer, initial);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const { email, password } = state.values;
    if (!email.includes("@")) return dispatch({ type: "invalid", errors: { email: "Invalid email" } });
    if (password.length < 8) return dispatch({ type: "invalid", errors: { password: "Too short" } });

    dispatch({ type: "submit" });
    await new Promise(r => setTimeout(r, 500));   // pretend API call
    dispatch({ type: "success" });
  }

  if (state.status === "success") return <button onClick={() => dispatch({ type: "reset" })}>Done, log out</button>;

  return (
    <form onSubmit={onSubmit}>
      <input value={state.values.email} placeholder="Email"
             onChange={e => dispatch({ type: "change", field: "email", value: e.target.value })} />
      {state.errors.email && <small>{state.errors.email}</small>}
      <input type="password" value={state.values.password} placeholder="Password"
             onChange={e => dispatch({ type: "change", field: "password", value: e.target.value })} />
      {state.errors.password && <small>{state.errors.password}</small>}
      <button disabled={state.status === "submitting"}>
        {state.status === "submitting" ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
```
**Why it matters:** `dispatch({ type: "chnage" })` is a compile error, and the whole state machine can be tested without rendering.

### Example 3 — Fix prop drilling with composition (no Context)
The note fixes drilling with Context. Often you can fix it by passing the finished element down instead. `Layout` and `Sidebar` never see `user`.
```tsx
import { ReactNode } from "react";

type User = { name: string };

function UserAvatar({ user }: { user: User }) {
  return <div className="avatar">{user.name[0]}</div>;
}

// Layout only knows it has "a sidebar slot" and "children"
function Layout({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
  return (
    <div className="layout">
      <aside>{sidebar}</aside>
      <main>{children}</main>
    </div>
  );
}

export function App() {
  const user: User = { name: "John" };

  return (
    <Layout sidebar={<UserAvatar user={user} />}>
      <h1>Welcome, {user.name}</h1>
    </Layout>
  );
}
```
```text
Rendered: [J]  | Welcome, John
```
> [!TIP]
> Try composition first. Use Context when many unrelated components at different depths need the same value.

**Why it matters:** the data goes from where it lives to where it is used with zero intermediate props and no extra re-render rules to learn.

### Example 4 — A generic, reusable data hook with errors and refetch
The note's `useFetch` returns only `data` and `loading`, never handles errors, and cannot cancel. This version is typed, cancels stale requests and can be refreshed.
```tsx
import { useCallback, useEffect, useState } from "react";

type FetchState<T> = { data: T | null; loading: boolean; error: string | null };

export function useFetch<T>(url: string) {
  const [state, setState] = useState<FetchState<T>>({ data: null, loading: true, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState(s => ({ ...s, loading: true, error: null }));

    fetch(url, { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<T>;
      })
      .then(data => setState({ data, loading: false, error: null }))
      .catch(err => {
        if (err.name !== "AbortError") setState({ data: null, loading: false, error: err.message });
      });

    return () => controller.abort();
  }, [url, reloadKey]);

  const refetch = useCallback(() => setReloadKey(k => k + 1), []);
  return { ...state, refetch };
}

type User = { id: number; name: string };

export function UserList() {
  const { data: users, loading, error, refetch } = useFetch<User[]>("/api/users");

  if (loading) return <p>Loading...</p>;
  if (error) return <p role="alert">{error} <button onClick={refetch}>Retry</button></p>;
  return (
    <>
      <ul>{users!.map(u => <li key={u.id}>{u.name}</li>)}</ul>
      <button onClick={refetch}>Refresh</button>
    </>
  );
}
```
**Why it matters:** the `<User[]>` type argument makes `users` typed everywhere, and fixing a bug in the hook fixes every screen that uses it.

### Example 5 — Measure first: React Profiler before you memoize
The note's tip says to profile first. React ships a `Profiler` component that reports render times, so you can prove whether `React.memo` helps.
```tsx
import { Profiler, ProfilerOnRenderCallback, memo, useState } from "react";

const onRender: ProfilerOnRenderCallback = (id, phase, actualDuration) => {
  console.log(`${id} ${phase}: ${actualDuration.toFixed(1)} ms`);
};

function slowSquares(n: number) {
  return Array.from({ length: n }, (_, i) => i * i);   // pretend heavy work
}

function ListPlain({ size }: { size: number }) {
  return <ul>{slowSquares(size).map(v => <li key={v}>{v}</li>)}</ul>;
}
const ListMemo = memo(ListPlain);

export function App() {
  const [count, setCount] = useState(0);
  return (
    <>
      <button onClick={() => setCount(c => c + 1)}>Clicked {count}</button>
      <Profiler id="plain" onRender={onRender}><ListPlain size={5000} /></Profiler>
      <Profiler id="memo" onRender={onRender}><ListMemo size={5000} /></Profiler>
    </>
  );
}
```
```text
First render:
plain mount: 38.4 ms
memo mount: 37.9 ms
After each click on the button:
plain update: 36.2 ms
memo update: 0.1 ms      <- the memoized list was skipped
```
> [!WARNING]
> The numbers above are examples. Measure in a production build, because development mode with StrictMode is slower and renders twice.

**Why it matters:** if the "plain" update takes 2 ms, memoization is not worth the extra code.

### Practice
1. In Example 1's hook version, which line replaces `componentWillUnmount`?
   **Answer:** `return unsubscribe;` (the cleanup function returned from the effect).
2. In Example 2, what happens if you delete the `case "reset"` branch from the reducer?
   **Answer:** TypeScript reports that the function does not return a value in all cases (the union is not exhausted), so you find the bug at compile time instead of at runtime.
3. In Example 4, how do you load users for a search term `q` instead of a fixed URL?
   **Answer:** Build the URL from the term: `useFetch<User[]>(`/api/users?q=${encodeURIComponent(q)}`)`. The hook re-fetches and aborts the old request when `url` changes.
<!-- examples:end -->
