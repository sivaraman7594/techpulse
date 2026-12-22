<!-- part: Real-Time Scenarios & Challenges -->
# React Scenarios with Code — Hooks, Forms, Context, HOCs & Portals (blackbox)
> From your notes · React · blackbox · updated 4 Apr 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A code-first tour of 18 React scenarios: components, props, hooks (useState, useEffect, custom, useReducer, useMemo, useCallback, refs), Context, Error Boundaries, HOCs, Portals, compound components and a full app. Hooks and state are the heart of it.

```mermaid
flowchart LR
    R["React scenarios"] --> C["Components and props"]
    R --> H["Hooks"]
    R --> S["State sharing"]
    R --> P["Patterns"]
    R --> X["Extras"]
    H --> H1["useState and useEffect"]
    H --> H2["useReducer"]
    H --> H3["useMemo and useCallback"]
    H --> H4["Refs and custom hooks"]
    S --> S1["Context API"]
    P --> P1["HOC"]
    P --> P2["Compound components"]
    X --> X1["Portals and Error Boundaries"]
```

### Key points
- **Functional components** are the standard; class components remain for Error Boundaries.
- **PropTypes** give runtime prop checks; in new TypeScript code, types replace them.
- **useState** state updates replace values; for objects, spread and copy.
- **useEffect** runs after render; the dependency array controls when, and cleanup prevents leaks.
- **Custom hooks** extract reusable stateful logic.
- **useReducer** suits state with many related transitions.
- **Context** shares values without prop drilling but re-renders all consumers on change.
- **useMemo / useCallback** keep references stable; use them for measured problems.
- **Portals** render children elsewhere in the DOM, for modals and tooltips.

### Quick example
```tsx
function Counter() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    document.title = `Clicks: ${count}`;
  }, [count]);
  return <button onClick={() => setCount((c) => c + 1)}>{count}</button>;
}
// after 3 clicks the button shows 3 and the tab title is "Clicks: 3"
```

> [!TIP]
> If asked about Error Boundaries, note that they catch render errors only, not errors in event handlers or async code.
<!-- visual:end -->

## Comprehensive React Scenarios with Code Examples

Here's a complete guide covering **all major React scenarios** from beginner to advanced levels:

## 🏗️ **1. Basic Component Creation**

### Functional Component
```jsx
import React from 'react';

const Welcome = ({ name }) => {
  return <h1>Hello, {name}!</h1>;
};

export default Welcome;
```

### Class Component
```jsx
import React, { Component } from 'react';

class WelcomeClass extends Component {
  render() {
    return <h1>Hello, {this.props.name}!</h1>;
  }
}
```

## 🎚️ **2. Props & PropTypes**

```jsx
import React from 'react';
import PropTypes from 'prop-types';

const UserCard = ({ user, onClick }) => {
  return (
    <div className="user-card" onClick={onClick}>
      <h3>{user.name}</h3>
      <p>{user.email}</p>
    </div>
  );
};

UserCard.propTypes = {
  user: PropTypes.shape({
    name: PropTypes.string.isRequired,
    email: PropTypes.string.isRequired,
  }).isRequired,
  onClick: PropTypes.func.isRequired,
};

UserCard.defaultProps = {
  user: { name: 'Anonymous', email: 'no-email@example.com' }
};
```

## 🪝 **3. useState Hook - All Scenarios**

### Multiple States
```jsx
import React, { useState } from 'react';

const Counter = () => {
  const [count, setCount] = useState(0);
  const [name, setName] = useState('');
  const [isActive, setIsActive] = useState(false);

  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>+</button>
      <input 
        value={name} 
        onChange={(e) => setName(e.target.value)} 
        placeholder="Enter name"
      />
      <button onClick={() => setIsActive(!isActive)}>
        Toggle: {isActive ? 'ON' : 'OFF'}
      </button>
    </div>
  );
};
```

### Object State Updates
```jsx
const [user, setUser] = useState({ name: '', age: 0 });

const updateUser = (field, value) => {
  setUser(prev => ({ ...prev, [field]: value }));
};

// Usage
updateUser('name', 'John');
```

## 📦 **4. useEffect Hook - All Scenarios**

### Basic Side Effect
```jsx
import React, { useState, useEffect } from 'react';

const DataFetcher = () => {
  const [data, setData] = useState(null);

  useEffect(() => {
    fetch('/api/data')
      .then(res => res.json())
      .then(setData);
  }, []); // Empty dependency = run once

  return <div>{data ? data.name : 'Loading...'}</div>;
};
```

### Multiple Effects
```jsx
const Timer = () => {
  const [seconds, setSeconds] = useState(0);

  // Effect 1: Timer
  useEffect(() => {
    const interval = setInterval(() => {
      setSeconds(s => s + 1);
    }, 1000);
    return () => clearInterval(interval); // Cleanup
  }, []);

  // Effect 2: Log on seconds change
  useEffect(() => {
    console.log(`Seconds updated: ${seconds}`);
  }, [seconds]);

  return <div>Seconds: {seconds}</div>;
};
```

## 🎯 **5. Custom Hooks**

```jsx
// useFetch Hook
import { useState, useEffect } from 'react';

const useFetch = (url) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const response = await fetch(url);
        const result = await response.json();
        setData(result);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [url]);

  return { data, loading, error };
};

// Usage
const MyComponent = () => {
  const { data, loading, error } = useFetch('/api/users');
  
  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;
  return <div>{JSON.stringify(data)}</div>;
};
```

## 📋 **6. Forms - Controlled & Uncontrolled**

### Controlled Form
```jsx
const LoginForm = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log('Form submitted:', formData);
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        name="email"
        type="email"
        value={formData.email}
        onChange={handleChange}
        placeholder="Email"
        required
      />
      <input
        name="password"
        type="password"
        value={formData.password}
        onChange={handleChange}
        placeholder="Password"
        required
      />
      <label>
        <input
          name="rememberMe"
          type="checkbox"
          checked={formData.rememberMe}
          onChange={handleChange}
        />
        Remember me
      </label>
      <button type="submit">Login</button>
    </form>
  );
};
```

## 🔄 **7. useReducer Hook**

```jsx
const todoReducer = (state, action) => {
  switch (action.type) {
    case 'ADD_TODO':
      return [...state, { id: Date.now(), text: action.payload, completed: false }];
    case 'TOGGLE_TODO':
      return state.map(todo =>
        todo.id === action.payload
          ? { ...todo, completed: !todo.completed }
          : todo
      );
    case 'DELETE_TODO':
      return state.filter(todo => todo.id !== action.payload);
    default:
      return state;
  }
};

const TodoApp = () => {
  const [todos, dispatch] = useReducer(todoReducer, []);

  const addTodo = (text) => {
    dispatch({ type: 'ADD_TODO', payload: text });
  };

  const toggleTodo = (id) => {
    dispatch({ type: 'TOGGLE_TODO', payload: id });
  };

  return (
    <div>
      <input onKeyPress={(e) => {
        if (e.key === 'Enter') addTodo(e.target.value);
      }} />
      {todos.map(todo => (
        <div key={todo.id} onClick={() => toggleTodo(todo.id)}>
          {todo.text} {todo.completed ? '✓' : '○'}
        </div>
      ))}
    </div>
  );
};
```

## 📊 **8. Context API**

```jsx
// ThemeContext.js
import React, { createContext, useContext, useState } from 'react';

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState('light');

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};

// Usage in Component
const Header = () => {
  const { theme, toggleTheme } = useTheme();
  
  return (
    <header className={theme}>
      <h1>My App</h1>
      <button onClick={toggleTheme}>Toggle {theme}</button>
    </header>
  );
};

// App.js
const App = () => (
  <ThemeProvider>
    <Header />
  </ThemeProvider>
);
```

## 🎨 **9. useMemo & useCallback**

```jsx
const ExpensiveComponent = ({ users, filter }) => {
  const [sortBy, setSortBy] = useState('name');

  // Memoized expensive computation
  const filteredUsers = useMemo(() => {
    console.log('Filtering users...');
    return users.filter(user => 
      user.name.toLowerCase().includes(filter.toLowerCase())
    );
  }, [users, filter]);

  // Memoized callback to prevent child re-renders
  const sortedUsers = useCallback(() => {
    return [...filteredUsers].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return a.age - b.age;
    });
  }, [filteredUsers, sortBy]);

  return (
    <div>
      <select onChange={(e) => setSortBy(e.target.value)} value={sortBy}>
        <option value="name">Name</option>
        <option value="age">Age</option>
      </select>
      <UserList users={sortedUsers()} />
    </div>
  );
};
```

## 📜 **10. Refs - All Use Cases**

```jsx
const TextInputWithFocusButton = () => {
  const inputRef = useRef(null);
  const fileRef = useRef();

  const focusInput = () => {
    inputRef.current.focus();
  };

  const handleFileUpload = () => {
    fileRef.current.click();
  };

  return (
    <div>
      <input ref={inputRef} type="text" />
      <button onClick={focusInput}>Focus Input</button>
      
      <input 
        ref={fileRef} 
        type="file" 
        style={{ display: 'none' }}
        onChange={(e) => console.log(e.target.files[0])}
      />
      <button onClick={handleFileUpload}>Upload File</button>
    </div>
  );
};
```

## 🚀 **11. Error Boundaries**

```jsx
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div>
          <h2>Something went wrong!</h2>
          <details>{this.state.error?.message}</details>
          <button onClick={() => this.setState({ hasError: false })}>
            Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// Usage
const App = () => (
  <ErrorBoundary>
    <BuggyComponent />
  </ErrorBoundary>
);
```

## 📱 **12. Responsive Components**

```jsx
import { useEffect, useState } from 'react';

const ResponsiveGrid = ({ items }) => {
  const [screenSize, setScreenSize] = useState('lg');

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      if (width < 640) setScreenSize('sm');
      else if (width < 1024) setScreenSize('md');
      else setScreenSize('lg');
    };

    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const cols = screenSize === 'sm' ? 1 : screenSize === 'md' ? 2 : 4;

  return (
    <div className="grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {items.map(item => (
        <div key={item.id}>{item.name}</div>
      ))}
    </div>
  );
};
```

## 🔄 **13. useImperativeHandle & forwardRef**

```jsx
// Child Component
const CustomInput = React.forwardRef((props, ref) => {
  const inputRef = useRef();

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current.focus(),
    clear: () => inputRef.current.value = '',
    getValue: () => inputRef.current.value
  }));

  return <input ref={inputRef} {...props} />;
});

// Parent Component
const Parent = () => {
  const inputRef = useRef();

  const handleFocus = () => inputRef.current.focus();
  const handleClear = () => inputRef.current.clear();
  const handleGetValue = () => console.log(inputRef.current.getValue());

  return (
    <div>
      <CustomInput ref={inputRef} />
      <button onClick={handleFocus}>Focus</button>
      <button onClick={handleClear}>Clear</button>
      <button onClick={handleGetValue}>Get Value</button>
    </div>
  );
};
```

## 🧩 **14. Higher-Order Components (HOC)**

```jsx
const withLoading = (WrappedComponent) => {
  return function WithLoading(props) {
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
      // Simulate async operation
      setTimeout(() => setIsLoading(false), 2000);
    }, []);

    if (isLoading) {
      return <div>Loading...</div>;
    }

    return <WrappedComponent {...props} />;
  };
};

const UserProfile = ({ user }) => (
  <div>
    <h2>{user.name}</h2>
    <p>{user.email}</p>
  </div>
);

const UserProfileWithLoading = withLoading(UserProfile);
```

## 🔗 **15. Portals**

```jsx
import { createPortal } from 'react-dom';

const Modal = ({ isOpen, onClose, children }) => {
  if (!isOpen) return null;

  return createPortal(
    <>
      <div className="overlay" onClick={onClose} />
      <div className="modal">
        <button onClick={onClose}>Close</button>
        {children}
      </div>
    </>,
    document.body
  );
};
```

## 📈 **16. Performance Optimization**

```jsx
const OptimizedList = ({ items, searchTerm }) => {
  const itemCount = items.length;

  const ListItem = React.memo(({ item }) => (
    <div>{item.name}</div>
  ));

  const visibleItems = useMemo(() => {
    return items.filter(item => 
      item.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [items, searchTerm]);

  return (
    <div>
      <p>Total Items: {itemCount}</p>
      {visibleItems.map(item => (
        <ListItem key={item.id} item={item} />
      ))}
    </div>
  );
};
```

## 🎭 **17. Compound Components Pattern**

```jsx
const Select = ({ children, value, onChange }) => {
  return (
    <div className="select">
      {React.Children.map(children, child => {
        if (React.isValidElement(child)) {
          return React.cloneElement(child, { value, onChange });
        }
      })}
    </div>
  );
};

const Option = ({ children, value, selectedValue, onChange }) => {
  const selected = value === selectedValue;
  return (
    <div 
      className={`option ${selected ? 'selected' : ''}`}
      onClick={() => onChange(value)}
    >
      {children}
    </div>
  );
};

Select.Option = Option;

// Usage
<Select value={selected} onChange={setSelected}>
  <Select.Option value="option1">Option 1</Select.Option>
  <Select.Option value="option2">Option 2</Select.Option>
</Select>
```

## 🛠️ **18. Complete App Example**

```jsx
import React, { useState, useReducer, useEffect, useCallback, useMemo } from 'react';

const App = () => {
  const [todos, dispatch] = useReducer(todoReducer, []);
  const [filter, setFilter] = useState('all');

  const filteredTodos = useMemo(() => {
    switch (filter) {
      case 'active': return todos.filter(todo => !todo.completed);
      case 'completed': return todos.filter(todo => todo.completed);
      default: return todos;
    }
  }, [todos, filter]);

  const addTodo = useCallback((text) => {
    dispatch({ type: 'ADD_TODO', payload: text });
  }, []);

  return (
    <div className="app">
      <h1>Todo App</h1>
      <TodoInput onAdd={addTodo} />
      <TodoFilter filter={filter} onFilterChange={setFilter} />
      <TodoList todos={filteredTodos} dispatch={dispatch} />
    </div>
  );
};

export default App;
```

This covers **ALL major React scenarios** with production-ready code examples. Each pattern is battle-tested and follows React best practices! 🚀

<!-- examples:start -->
## More examples & practice

The note is a fast tour of 18 patterns. A few of its snippets have well-known pitfalls (a `useFetch` without error or cancel handling, a `memo` component defined inside another component, `defaultProps`, `cloneElement` for compound components). These examples show the corrected, typed versions you should use in a modern React 18/19 project.

### Example 1 — `useFetch` that checks `res.ok` and ignores stale responses
The note's hook never checks the HTTP status (a 404 page would be parsed as data) and has a race: if `url` changes quickly, an older response can overwrite a newer one.
```tsx
import { useEffect, useState } from "react";

type FetchState<T> = { data: T | null; loading: boolean; error: string | null };

export function useFetch<T>(url: string): FetchState<T> {
  const [state, setState] = useState<FetchState<T>>({ data: null, loading: true, error: null });

  useEffect(() => {
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));

    (async () => {
      try {
        const res = await fetch(url, { signal: ctrl.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as T;
        setState({ data, loading: false, error: null });
      } catch (err) {
        if (ctrl.signal.aborted) return;               // cancelled on purpose, not an error
        setState({ data: null, loading: false, error: err instanceof Error ? err.message : "Unknown error" });
      }
    })();

    return () => ctrl.abort();                          // url changed or component unmounted
  }, [url]);

  return state;
}

type User = { id: number; name: string };

export function Users() {
  const { data, loading, error } = useFetch<User[]>("/api/users");
  if (loading) return <p>Loading...</p>;
  if (error) return <p role="alert">Error: {error}</p>;
  return <ul>{data?.map((u) => <li key={u.id}>{u.name}</li>)}</ul>;
}
```
```text
/api/users -> 200  : the list
/api/users -> 404  : "Error: HTTP 404"
```
**Why it matters:** the generic `T` gives typed `data`, and the abort stops stale responses from overwriting newer ones.

### Example 2 — Why `React.memo` must be defined outside the component
In the note's performance example, `ListItem` is created inside `OptimizedList`. Each render creates a new component type, so React throws away and re-mounts every item and `memo` never helps. Define it at module level and pass stable props.
```tsx
import { memo, useCallback, useMemo, useState } from "react";

type Item = { id: number; name: string };

const ListItem = memo(function ListItem({ item, onSelect }: { item: Item; onSelect: (id: number) => void }) {
  console.log("render", item.name);
  return (
    <li>
      <button onClick={() => onSelect(item.id)}>{item.name}</button>
    </li>
  );
});

export function OptimizedList({ items, searchTerm }: { items: Item[]; searchTerm: string }) {
  const [selected, setSelected] = useState<number | null>(null);

  const visible = useMemo(
    () => items.filter((i) => i.name.toLowerCase().includes(searchTerm.toLowerCase())),
    [items, searchTerm]
  );

  // Stable function identity, so memoized children do not re-render
  const onSelect = useCallback((id: number) => setSelected(id), []);

  return (
    <>
      <p>Selected: {selected ?? "none"}</p>
      <ul>
        {visible.map((i) => <ListItem key={i.id} item={i} onSelect={onSelect} />)}
      </ul>
    </>
  );
}
```
```text
First render with Ann and Bob:   render Ann / render Bob
Click "Bob" (only `selected` changes): no more "render" lines
```
> [!TIP]
> The note's `useCallback(() => sortedUsers, ...)` that returns a function and is then called is really a value: use `useMemo` for computed values and `useCallback` only for functions you pass down.

**Why it matters:** memoization works only with stable component identity and stable props.

### Example 3 — Compound components with context instead of `cloneElement`
The note's `Select` injects props with `cloneElement`, which breaks as soon as an option is wrapped in another element (a `div` or a fragment). Context works at any depth and also lets you add accessibility roles.
```tsx
import { createContext, useContext, useState, type ReactNode } from "react";

type SelectContextValue = { value: string | null; onChange: (v: string) => void };
const SelectContext = createContext<SelectContextValue | null>(null);

function Select({ value, onChange, children }: SelectContextValue & { children: ReactNode }) {
  return (
    <SelectContext.Provider value={{ value, onChange }}>
      <div role="listbox">{children}</div>
    </SelectContext.Provider>
  );
}

function Option({ value, children }: { value: string; children: ReactNode }) {
  const ctx = useContext(SelectContext);
  if (!ctx) throw new Error("Select.Option must be used inside Select");
  const selected = ctx.value === value;

  return (
    <div
      role="option"
      aria-selected={selected}
      tabIndex={0}
      className={`option ${selected ? "selected" : ""}`}
      onClick={() => ctx.onChange(value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ctx.onChange(value); }
      }}
    >
      {children}
    </div>
  );
}

Select.Option = Option;

export function Demo() {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <Select value={selected} onChange={setSelected}>
      <Select.Option value="option1">Option 1</Select.Option>
      <div className="group">                          {/* wrapping still works */}
        <Select.Option value="option2">Option 2</Select.Option>
      </div>
    </Select>
  );
}
```
**Why it matters:** the parent and children share state through context, so the API stays declarative and flexible, the same way `Tabs` and `Accordion` in UI libraries work.

### Example 4 — Typed props with defaults, and a ref as a normal prop (React 19)
`PropTypes` and `defaultProps` are runtime checks for plain JavaScript. `defaultProps` on function components is removed in React 19. In TypeScript you use a type and default parameter values. React 19 also lets function components receive `ref` as a prop, so `forwardRef` is no longer required.
```tsx
import { useImperativeHandle, useRef, type ComponentProps, type Ref } from "react";

// Props + defaults
type UserCardProps = {
  user?: { name: string; email: string };
  onClick: () => void;
};
const anonymous = { name: "Anonymous", email: "no-email@example.com" };

export function UserCard({ user = anonymous, onClick }: UserCardProps) {
  return (
    <button className="user-card" onClick={onClick}>
      <h3>{user.name}</h3>
      <p>{user.email}</p>
    </button>
  );
}

// Imperative handle with a typed API
export type CustomInputHandle = { focus(): void; clear(): void; getValue(): string };
type CustomInputProps = Omit<ComponentProps<"input">, "ref"> & { ref?: Ref<CustomInputHandle> };

export function CustomInput({ ref, ...props }: CustomInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
    clear: () => { if (inputRef.current) inputRef.current.value = ""; },
    getValue: () => inputRef.current?.value ?? "",
  }), []);

  return <input ref={inputRef} {...props} />;
}

export function Parent() {
  const input = useRef<CustomInputHandle>(null);
  return (
    <>
      <CustomInput ref={input} />
      <button onClick={() => input.current?.focus()}>Focus</button>
      <button onClick={() => input.current?.clear()}>Clear</button>
      <button onClick={() => console.log(input.current?.getValue())}>Get value</button>
    </>
  );
}
```
In React 18 the same child needs `forwardRef`:
```tsx
import { forwardRef, useImperativeHandle, useRef, type ComponentProps } from "react";

export const CustomInput18 = forwardRef<CustomInputHandle, Omit<ComponentProps<"input">, "ref">>(
  function CustomInput18(props, ref) {
    const inputRef = useRef<HTMLInputElement>(null);
    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      clear: () => { if (inputRef.current) inputRef.current.value = ""; },
      getValue: () => inputRef.current?.value ?? "",
    }), []);
    return <input ref={inputRef} {...props} />;
  }
);
```
**Why it matters:** the compiler now checks props (a missing `onClick` is an error before the app runs), and the parent can only call the three methods you chose to expose, not touch the whole DOM node.

### Example 5 — Error boundary that can reset, and errors it cannot catch
The note's "Try Again" button only clears the error state. If the cause is still there (for example the same bad `userId`), the component crashes again at once. Resetting when an input changes is more useful. Boundaries also do not catch errors in event handlers or async code.
```tsx
import { Component, type ErrorInfo, type ReactNode } from "react";
import { ErrorBoundary as LibBoundary, useErrorBoundary } from "react-error-boundary";

type Props = { children: ReactNode; resetKey?: unknown };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Caught:", error, info.componentStack);     // send to your logging service here
  }

  componentDidUpdate(prev: Props) {
    // New input (for example another user id) -> try rendering again
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (this.state.error) {
      return (
        <div role="alert">
          <h2>Something went wrong.</h2>
          <details>{this.state.error.message}</details>
          <button onClick={() => this.setState({ error: null })}>Try again</button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Usage: the boundary resets when userId changes
export function Profile({ userId }: { userId: string }) {
  return (
    <ErrorBoundary resetKey={userId}>
      <UserDetails userId={userId} />
    </ErrorBoundary>
  );
}

// Errors in async code or handlers are NOT caught automatically: forward them
function SaveButton() {
  const { showBoundary } = useErrorBoundary();
  return (
    <button
      onClick={async () => {
        try {
          const res = await fetch("/api/save", { method: "POST" });
          if (!res.ok) throw new Error(`Save failed (${res.status})`);
        } catch (e) {
          showBoundary(e);                // now the nearest boundary shows the fallback
        }
      }}
    >
      Save
    </button>
  );
}

export const Page = () => (
  <LibBoundary fallbackRender={({ error }) => <p role="alert">{error.message}</p>}>
    <SaveButton />
  </LibBoundary>
);
```
**Why it matters:** resetting on a changed key is how "go to the next user" recovers without a page reload, and `showBoundary` closes the gap for errors that React cannot see.

### Example 6 — The todo app done fully: typed reducer, persistence and a form that clears
The note's last example uses `todoReducer`, `TodoInput` and the others without showing them, and its earlier reducer example uses the deprecated `onKeyPress` and never clears the input. Here is a complete, typed version.
```tsx
import { useEffect, useMemo, useReducer, useState } from "react";

type Todo = { id: string; text: string; completed: boolean };
type Action =
  | { type: "add"; text: string }
  | { type: "toggle"; id: string }
  | { type: "delete"; id: string };

function todoReducer(state: Todo[], action: Action): Todo[] {
  switch (action.type) {
    case "add":
      return [...state, { id: crypto.randomUUID(), text: action.text, completed: false }];
    case "toggle":
      return state.map((t) => (t.id === action.id ? { ...t, completed: !t.completed } : t));
    case "delete":
      return state.filter((t) => t.id !== action.id);
  }
}

const load = (): Todo[] => {
  try { return JSON.parse(localStorage.getItem("todos") ?? "[]"); } catch { return []; }
};

type Filter = "all" | "active" | "completed";

export function TodoApp() {
  const [todos, dispatch] = useReducer(todoReducer, undefined, load);   // lazy initial state
  const [filter, setFilter] = useState<Filter>("all");
  const [text, setText] = useState("");

  useEffect(() => { localStorage.setItem("todos", JSON.stringify(todos)); }, [todos]);

  const visible = useMemo(
    () => todos.filter((t) => filter === "all" || (filter === "active" ? !t.completed : t.completed)),
    [todos, filter]
  );

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    dispatch({ type: "add", text: value });
    setText("");                                                     // clear the input
  }

  return (
    <main>
      <h1>Todo App</h1>
      <form onSubmit={onSubmit}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="What needs doing?" />
        <button type="submit">Add</button>
      </form>

      {(["all", "active", "completed"] as const).map((f) => (
        <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>
      ))}

      <ul>
        {visible.map((t) => (
          <li key={t.id}>
            <label>
              <input type="checkbox" checked={t.completed} onChange={() => dispatch({ type: "toggle", id: t.id })} />
              <span style={{ textDecoration: t.completed ? "line-through" : "none" }}>{t.text}</span>
            </label>
            <button onClick={() => dispatch({ type: "delete", id: t.id })} aria-label={`Delete ${t.text}`}>x</button>
          </li>
        ))}
      </ul>
    </main>
  );
}
```
```text
Add "Buy milk", add "Write report", tick "Buy milk"
Filter "active"    -> Write report
Filter "completed" -> Buy milk
Reload the page    -> both todos are still there (localStorage)
```
**Why it matters:** the reducer is a pure function you can test without React, the `Action` union makes `dispatch` type-safe, and the `switch` has no `default` because TypeScript checks that every action is handled.

### Practice
1. In Example 2, what happens to the item re-renders if you replace `useCallback` with a plain inline function `(id) => setSelected(id)`?
   **Answer:** A new function is created on every render of `OptimizedList`, so the `onSelect` prop changes and every `ListItem` re-renders when `selected` changes. `memo` is defeated.
2. Add a `clearCompleted` action to the reducer in Example 6.
   **Answer:** Add `| { type: "clearCompleted" }` to `Action` and `case "clearCompleted": return state.filter((t) => !t.completed);` to the reducer, then `<button onClick={() => dispatch({ type: "clearCompleted" })}>Clear completed</button>`.
3. Why can the `ErrorBoundary` in Example 5 not catch an error thrown inside `onClick`?
   **Answer:** Boundaries catch errors thrown while React renders, in lifecycle methods and in constructors of the tree below them. An event handler runs later, outside rendering, so you must catch the error yourself (for example with `try/catch` and `showBoundary`).
<!-- examples:end -->
