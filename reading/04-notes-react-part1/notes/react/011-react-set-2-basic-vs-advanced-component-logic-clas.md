<!-- part: Interview Q&A -->
# React set 2 - Basic vs Advanced --- Component Logic: Class vs. Hooks,State Management: Singular vs. Complex…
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
