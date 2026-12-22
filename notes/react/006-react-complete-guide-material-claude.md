<!-- part: Fundamentals & Complete Guides -->
# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)
> From your notes · Claude · updated 28 Jul 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> An end-to-end React guide from setup and JSX through components, hooks, state, routing and performance. The key idea: components are functions that turn props and state into UI.

```mermaid
flowchart LR
    A["Setup (Vite)"] --> B["JSX"]
    B --> C["Components + props"]
    C --> D["State + hooks"]
    D --> E["Forms + events"]
    D --> F["Routing"]
    D --> G["Data fetching"]
    C --> H["Performance"]
```

### Key points
- **Vite** - the modern way to scaffold a React project; Create React App is legacy.
- **Library** - React is UI only; Angular and Vue ship more built in.
- **One-way binding** - data flows down through props, events flow up.
- **JSX** - markup in JavaScript, compiled by the build tool.
- **useState** - local state; setters trigger re-renders.
- **useEffect** - side effects after render, with a dependency array.
- **Context** - shares values without prop drilling.
- **Entry point** - main.jsx renders App into the root element.

### Quick example
```bash
npm create vite@latest my-app -- --template react
cd my-app
npm install
npm run dev
# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)
```

> [!TIP]
> Know the difference between Vite (build tool) and React (library); interviewers often mix them to test you.
<!-- visual:end -->

## Complete React Guide — End to End, All Topics With Examples

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

## 1.1 What is React?
A JavaScript library (not a full framework) by Meta for building user interfaces using a component-based, declarative approach with a Virtual DOM for efficient updates.

## 1.2 React vs Angular vs Vue

| Aspect | React | Angular | Vue |
|---|---|---|---|
| Type | Library (UI only) | Full framework | Progressive framework |
| Language | JS/JSX (TypeScript optional) | TypeScript | JS/TS |
| Data binding | One-way | Two-way + one-way | Two-way + one-way |
| Learning curve | Moderate | Steeper | Gentle |
| State management | External (Redux, Zustand) or built-in hooks | Built-in services + NgRx | Built-in (Pinia/Vuex) |

## 1.3 Project Setup

```bash
# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)
npm create vite@latest my-app -- --template react
cd my-app
npm install
npm run dev

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)
npx create-react-app my-app
```

```
src/
  main.jsx          # entry point, renders <App /> into #root
  App.jsx
  components/
  index.css
index.html
package.json
vite.config.js
```

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

```jsx
function Greeting() {
  const name = "Raj";
  return (
    <div className="greeting">
      <h1>Hello, {name}!</h1>       {/* embed JS expressions with { } */}
      {name === "Raj" && <p>Welcome back!</p>}   {/* conditional rendering inline */}
    </div>
  );
}
```

### JSX Rules

| Rule | Example |
|---|---|
| Must return a single root element | Wrap multiple elements in `<>...</>` (Fragment) or a `<div>` |
| Use `className` instead of `class` | `<div className="box">` |
| Use `htmlFor` instead of `for` | `<label htmlFor="name">` |
| Self-close empty tags | `<img />`, `<br />` |
| Embed JS with curly braces | `{variable}`, `{expression}` |

```jsx
// Fragment - avoids unnecessary wrapper divs
function List() {
  return (
    <>
      <li>Item 1</li>
      <li>Item 2</li>
    </>
  );
}
```

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

## 3.1 Functional Components (modern standard, used almost everywhere today)

```jsx
function Employee({ name, age }) {
  return <p>{name} is {age} years old</p>;
}
export default Employee;
```

## 3.2 Class Components (legacy, still seen in older codebases)

```jsx
class Employee extends React.Component {
  render() {
    return <p>{this.props.name} is {this.props.age} years old</p>;
  }
}
```

### Functional vs Class Components

| Aspect | Functional | Class |
|---|---|---|
| Syntax | Plain function, returns JSX | ES6 class extending React.Component |
| State | `useState` hook | `this.state` + `this.setState()` |
| Lifecycle | `useEffect` hook | `componentDidMount`, `componentDidUpdate`, etc. |
| Current recommendation | **Preferred** — simpler, hooks give full power | Legacy, avoid for new code |

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

```jsx
function Parent() {
  return <Employee name="Raj" age={28} />;
}

function Employee({ name, age }) {   // destructured directly from props
  return <p>{name} - {age}</p>;
}
```

## 4.1 Props with Children

```jsx
function Card({ children }) {
  return <div className="card">{children}</div>;
}

// Usage
<Card>
  <h2>Title</h2>
  <p>Some content</p>
</Card>
```

## 4.2 PropTypes (runtime type checking, optional if not using TypeScript)

```jsx
import PropTypes from 'prop-types';

Employee.propTypes = {
  name: PropTypes.string.isRequired,
  age: PropTypes.number
};
```
> In TypeScript projects, prefer typed props interfaces instead of PropTypes:
```tsx
interface EmployeeProps { name: string; age: number; }
function Employee({ name, age }: EmployeeProps) { return <p>{name} - {age}</p>; }
```

**Props are read-only** — a child component must NEVER mutate the props it receives directly.

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

```jsx
import { useState } from 'react';

function Counter() {
  const [count, setCount] = useState(0);

  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>Increment</button>
      <button onClick={() => setCount(prev => prev + 1)}>Increment (functional)</button>
    </div>
  );
}
```

### Direct value vs Functional updater

```jsx
setCount(count + 1);           // uses the value from THIS render's closure - can be stale in rapid updates
setCount(prev => prev + 1);    // always uses the LATEST state - safer for multiple rapid updates
```

### State with Objects/Arrays (must create new reference, never mutate directly)

```jsx
const [employee, setEmployee] = useState({ name: 'Raj', age: 28 });

// WRONG - mutates state directly, React won't detect the change
employee.age = 29;

// RIGHT - spread to create a new object
setEmployee(prev => ({ ...prev, age: 29 }));

const [items, setItems] = useState([1, 2, 3]);
setItems(prev => [...prev, 4]);              // add
setItems(prev => prev.filter(i => i !== 2)); // remove
```

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

```jsx
function Form() {
  const handleClick = (e) => {
    e.preventDefault();
    console.log('Clicked!');
  };

  const handleChange = (e) => {
    console.log(e.target.value);
  };

  return (
    <form onSubmit={handleClick}>
      <input onChange={handleChange} />
      <button type="submit">Submit</button>
    </form>
  );
}
```
React uses **SyntheticEvent** — a cross-browser wrapper around native DOM events, normalizing behavior across browsers.

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

```jsx
// Conditional rendering
function Status({ isLoggedIn }) {
  if (isLoggedIn) return <p>Welcome back!</p>;
  return <p>Please log in</p>;
}

// Inline with ternary
<p>{isLoggedIn ? 'Welcome!' : 'Please log in'}</p>

// Inline with && (renders nothing if false)
{isLoggedIn && <p>Welcome!</p>}
```

```jsx
// Lists - ALWAYS use a stable, unique 'key'
function EmployeeList({ employees }) {
  return (
    <ul>
      {employees.map(emp => (
        <li key={emp.id}>{emp.name}</li>   // key helps React efficiently diff the list
      ))}
    </ul>
  );
}
```

**Why `key` matters:** Without a stable key (or using array index as key when list order changes), React can misidentify which DOM element corresponds to which data item, causing subtle bugs (wrong item highlighted, form input values jumping between rows, etc.).

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

## 8.1 useEffect (side effects: API calls, subscriptions, timers, DOM manipulation)

```jsx
import { useEffect, useState } from 'react';

function EmployeeList() {
  const [employees, setEmployees] = useState([]);

  useEffect(() => {
    fetch('/api/employees')
      .then(res => res.json())
      .then(data => setEmployees(data));
  }, []);   // empty dependency array = runs ONCE after initial render (like componentDidMount)

  return <ul>{employees.map(e => <li key={e.id}>{e.name}</li>)}</ul>;
}
```

### Dependency Array Behavior

| Dependency Array | Runs |
|---|---|
| No array at all | After EVERY render (rarely what you want) |
| `[]` (empty) | Only once, after initial mount |
| `[value]` | After mount AND whenever `value` changes |

### Cleanup Function (like componentWillUnmount)

```jsx
useEffect(() => {
  const timer = setInterval(() => console.log('tick'), 1000);
  return () => clearInterval(timer);   // cleanup - runs before next effect OR on unmount
}, []);
```

## 8.2 useContext (avoid prop drilling)

```jsx
const ThemeContext = createContext('light');

function App() {
  return (
    <ThemeContext.Provider value="dark">
      <Toolbar />
    </ThemeContext.Provider>
  );
}

function Toolbar() {
  return <ThemedButton />;   // no need to pass theme prop through Toolbar
}

function ThemedButton() {
  const theme = useContext(ThemeContext);   // read directly, skipping intermediate components
  return <button className={theme}>Click</button>;
}
```

## 8.3 useReducer (complex state logic, alternative to useState)

```jsx
function reducer(state, action) {
  switch (action.type) {
    case 'increment': return { count: state.count + 1 };
    case 'decrement': return { count: state.count - 1 };
    case 'reset': return { count: 0 };
    default: throw new Error('Unknown action');
  }
}

function Counter() {
  const [state, dispatch] = useReducer(reducer, { count: 0 });
  return (
    <div>
      <p>{state.count}</p>
      <button onClick={() => dispatch({ type: 'increment' })}>+</button>
      <button onClick={() => dispatch({ type: 'decrement' })}>-</button>
    </div>
  );
}
```

### useState vs useReducer

| Aspect | useState | useReducer |
|---|---|---|
| Best for | Simple, independent state values | Complex state with multiple sub-values or interdependent transitions |
| Update logic | Inline at call site | Centralized in a reducer function |
| Similar to | Local component variables | Redux-style state management |

## 8.4 useMemo (memoize expensive computed values)

```jsx
function ProductList({ products, filter }) {
  const filteredProducts = useMemo(() => {
    console.log('Filtering...'); // only logs when products or filter actually change
    return products.filter(p => p.category === filter);
  }, [products, filter]);

  return <ul>{filteredProducts.map(p => <li key={p.id}>{p.name}</li>)}</ul>;
}
```

## 8.5 useCallback (memoize function references)

```jsx
function Parent() {
  const [count, setCount] = useState(0);

  // Without useCallback, a NEW function is created every render,
  // causing Child (if wrapped in React.memo) to re-render unnecessarily
  const handleClick = useCallback(() => {
    console.log('Clicked');
  }, []);   // stable reference across renders

  return <Child onClick={handleClick} />;
}
```

### useMemo vs useCallback

| Aspect | useMemo | useCallback |
|---|---|---|
| Memoizes | A computed VALUE | A FUNCTION reference |
| Equivalent to | `useCallback(fn, deps)` = `useMemo(() => fn, deps)` | — |

## 8.6 useRef (persist a mutable value without causing re-render, or access DOM nodes)

```jsx
function TextInput() {
  const inputRef = useRef(null);

  const focusInput = () => inputRef.current.focus();   // direct DOM access

  return (
    <>
      <input ref={inputRef} />
      <button onClick={focusInput}>Focus</button>
    </>
  );
}

// useRef for mutable value that doesn't trigger re-render (e.g., storing previous value, timers)
function Timer() {
  const countRef = useRef(0);
  const increment = () => { countRef.current += 1; console.log(countRef.current); }; // no re-render happens
}
```

### useRef vs useState

| Aspect | useRef | useState |
|---|---|---|
| Triggers re-render on change | No | Yes |
| Use case | DOM refs, storing values across renders without re-rendering (timers, previous values) | Data that affects what's rendered on screen |

## 8.7 Custom Hooks (reusable stateful logic)

```jsx
function useFetch(url) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    fetch(url)
      .then(res => res.json())
      .then(data => setData(data))
      .catch(err => setError(err))
      .finally(() => setLoading(false));
  }, [url]);

  return { data, loading, error };
}

// Usage - reused across ANY component that needs to fetch data
function EmployeeList() {
  const { data: employees, loading, error } = useFetch('/api/employees');

  if (loading) return <p>Loading...</p>;
  if (error) return <p>Error: {error.message}</p>;
  return <ul>{employees.map(e => <li key={e.id}>{e.name}</li>)}</ul>;
}
```
**Rule:** Custom hook names must start with `use` — this lets React's linter enforce the Rules of Hooks on them too.

## 8.8 Rules of Hooks

1. Only call hooks at the TOP LEVEL of a component/custom hook — never inside loops, conditions, or nested functions.
2. Only call hooks from React function components or other custom hooks — never from regular JS functions.

```jsx
// WRONG
if (someCondition) {
  const [value, setValue] = useState(0);   // breaks hook call order between renders
}

// RIGHT
const [value, setValue] = useState(0);
if (someCondition) { /* use value here */ }
```

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

## 9.1 Controlled Components (React state is the single source of truth — recommended)

```jsx
function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log({ email, password });
  };

  return (
    <form onSubmit={handleSubmit}>
      <input value={email} onChange={e => setEmail(e.target.value)} />
      <input type="password" value={password} onChange={e => setPassword(e.target.value)} />
      <button type="submit">Login</button>
    </form>
  );
}
```

## 9.2 Uncontrolled Components (DOM holds the value, accessed via ref)

```jsx
function LoginForm() {
  const emailRef = useRef();

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log(emailRef.current.value);
  };

  return (
    <form onSubmit={handleSubmit}>
      <input ref={emailRef} defaultValue="" />
      <button type="submit">Login</button>
    </form>
  );
}
```

### Controlled vs Uncontrolled

| Aspect | Controlled | Uncontrolled |
|---|---|---|
| Source of truth | React state | The DOM itself |
| Validation on every keystroke | Easy | Harder |
| Performance (very large forms) | Slightly more re-renders | Fewer re-renders |
| Recommended for | Most cases (validation, dynamic UI) | Simple forms, file inputs, integrating with non-React code |

## 9.3 Form Libraries (React Hook Form — very common in real projects)

```jsx
import { useForm } from 'react-hook-form';

function EmployeeForm() {
  const { register, handleSubmit, formState: { errors } } = useForm();

  const onSubmit = (data) => console.log(data);

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <input {...register('name', { required: 'Name is required' })} />
      {errors.name && <span>{errors.name.message}</span>}
      <button type="submit">Submit</button>
    </form>
  );
}
```

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

```bash
npm install react-router-dom
```

```jsx
import { BrowserRouter, Routes, Route, Link, useParams, useNavigate } from 'react-router-dom';

function App() {
  return (
    <BrowserRouter>
      <nav>
        <Link to="/">Home</Link>
        <Link to="/employees">Employees</Link>
      </nav>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/employees" element={<EmployeeList />} />
        <Route path="/employees/:id" element={<EmployeeDetail />} />
        <Route path="*" element={<NotFound />} />   {/* 404 */}
      </Routes>
    </BrowserRouter>
  );
}

function EmployeeDetail() {
  const { id } = useParams();          // read route param
  const navigate = useNavigate();      // programmatic navigation
  return (
    <div>
      <p>Employee ID: {id}</p>
      <button onClick={() => navigate('/employees')}>Back</button>
    </div>
  );
}
```

## 10.1 Protected Routes

```jsx
function ProtectedRoute({ children }) {
  const isAuthenticated = useAuth();
  return isAuthenticated ? children : <Navigate to="/login" />;
}

<Route path="/admin" element={<ProtectedRoute><AdminPanel /></ProtectedRoute>} />
```

## 10.2 Lazy Loading Routes (code splitting)

```jsx
import { lazy, Suspense } from 'react';

const AdminPanel = lazy(() => import('./AdminPanel'));

<Suspense fallback={<p>Loading...</p>}>
  <Route path="/admin" element={<AdminPanel />} />
</Suspense>
```

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

## 11.1 Context API (built-in, good for simple/medium global state)

```jsx
const AuthContext = createContext();

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const login = (userData) => setUser(userData);
  const logout = () => setUser(null);

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

function useAuth() { return useContext(AuthContext); }
```
**Limitation:** Every consumer re-renders when ANY value in the context changes — not ideal for frequently-changing, large global state.

## 11.2 Redux Toolkit (predictable state container for large apps)

```jsx
// employeeSlice.js
import { createSlice } from '@reduxjs/toolkit';

const employeeSlice = createSlice({
  name: 'employees',
  initialState: [],
  reducers: {
    addEmployee: (state, action) => { state.push(action.payload); },  // Redux Toolkit allows "mutating" via Immer internally
    removeEmployee: (state, action) => state.filter(e => e.id !== action.payload)
  }
});

export const { addEmployee, removeEmployee } = employeeSlice.actions;
export default employeeSlice.reducer;
```

```jsx
// Component usage
import { useSelector, useDispatch } from 'react-redux';
import { addEmployee } from './employeeSlice';

function EmployeeList() {
  const employees = useSelector(state => state.employees);
  const dispatch = useDispatch();

  return (
    <div>
      <button onClick={() => dispatch(addEmployee({ id: 1, name: 'Raj' }))}>Add</button>
      {employees.map(e => <p key={e.id}>{e.name}</p>)}
    </div>
  );
}
```

## 11.3 Zustand (lightweight alternative, less boilerplate)

```jsx
import { create } from 'zustand';

const useEmployeeStore = create((set) => ({
  employees: [],
  addEmployee: (emp) => set(state => ({ employees: [...state.employees, emp] }))
}));

// Usage - no Provider needed!
function EmployeeList() {
  const { employees, addEmployee } = useEmployeeStore();
  return <button onClick={() => addEmployee({ id: 1, name: 'Raj' })}>Add</button>;
}
```

### Context API vs Redux vs Zustand

| Aspect | Context API | Redux Toolkit | Zustand |
|---|---|---|---|
| Boilerplate | Low | Higher (slices, store setup) | Very low |
| DevTools/time-travel debugging | No | Yes (excellent) | Limited |
| Best for | Simple global state (theme, auth) | Large, complex apps with many interdependent state slices | Small-medium apps wanting simplicity without Redux ceremony |
| Re-render granularity | Coarse (all consumers re-render) | Fine (via useSelector) | Fine (selector-based) |

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

## 12.1 Fetch API / Axios

```jsx
useEffect(() => {
  async function loadEmployees() {
    try {
      const res = await fetch('/api/employees');
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setEmployees(data);
    } catch (err) {
      setError(err.message);
    }
  }
  loadEmployees();
}, []);
```

## 12.2 React Query / TanStack Query (recommended for real apps — handles caching, refetching, loading states)

```jsx
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

function EmployeeList() {
  const { data: employees, isLoading, error } = useQuery({
    queryKey: ['employees'],
    queryFn: () => fetch('/api/employees').then(res => res.json())
  });

  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (newEmp) => fetch('/api/employees', { method: 'POST', body: JSON.stringify(newEmp) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['employees'] })   // auto-refetch after mutation
  });

  if (isLoading) return <p>Loading...</p>;
  if (error) return <p>Error!</p>;
  return <ul>{employees.map(e => <li key={e.id}>{e.name}</li>)}</ul>;
}
```
**Why React Query over plain useEffect+fetch:** Built-in caching, background refetching, deduplication of identical requests, and automatic loading/error state management — eliminates a LOT of boilerplate.

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

## 13.1 React.memo (skip re-render if props haven't changed)

```jsx
const EmployeeCard = React.memo(function EmployeeCard({ name }) {
  console.log('Rendering', name);
  return <p>{name}</p>;
});
```
Only re-renders when `name` prop actually changes (shallow comparison) — must be paired with `useCallback`/`useMemo` on the parent to avoid passing new object/function references every render.

## 13.2 Code Splitting with lazy + Suspense

```jsx
const HeavyChart = lazy(() => import('./HeavyChart'));

<Suspense fallback={<Spinner />}>
  <HeavyChart />
</Suspense>
```

## 13.3 Virtualization (for huge lists)

```jsx
import { FixedSizeList } from 'react-window';

<FixedSizeList height={400} itemCount={10000} itemSize={35} width={300}>
  {({ index, style }) => <div style={style}>Row {index}</div>}
</FixedSizeList>
```
Only renders the visible rows in the DOM, drastically improving performance for huge lists.

## 13.4 Avoiding Unnecessary Re-renders — Common Mistakes

```jsx
// BAD - creates a new object every render, breaks React.memo on Child
<Child style={{ color: 'red' }} />

// GOOD - stable reference
const style = useMemo(() => ({ color: 'red' }), []);
<Child style={style} />
```

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

```jsx
class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() { return { hasError: true }; }

  componentDidCatch(error, info) {
    console.error('Caught error:', error, info);
  }

  render() {
    if (this.state.hasError) return <h2>Something went wrong.</h2>;
    return this.props.children;
  }
}

// Usage
<ErrorBoundary>
  <EmployeeList />
</ErrorBoundary>
```
**Note:** Error Boundaries must currently be class components (no hook-based equivalent exists natively yet) — catches rendering errors in the component tree below them, but NOT errors in event handlers or async code (those need regular try/catch).

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

```jsx
// forwardRef - pass a ref through to a child's DOM node
const CustomInput = React.forwardRef((props, ref) => <input ref={ref} {...props} />);

function Parent() {
  const inputRef = useRef();
  useEffect(() => inputRef.current.focus(), []);
  return <CustomInput ref={inputRef} />;
}
```

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

```jsx
import { createPortal } from 'react-dom';

function Modal({ children }) {
  return createPortal(
    <div className="modal">{children}</div>,
    document.getElementById('modal-root')   // renders OUTSIDE the normal component DOM hierarchy
  );
}
```
**Use case:** Modals, tooltips, dropdowns — anything that needs to visually "break out" of a parent's CSS `overflow: hidden` or `z-index` stacking context, while still behaving as a normal React child for events/context.

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

## 17.1 HOC

```jsx
function withLoading(Component) {
  return function WrappedComponent({ isLoading, ...props }) {
    if (isLoading) return <p>Loading...</p>;
    return <Component {...props} />;
  };
}

const EmployeeListWithLoading = withLoading(EmployeeList);
```

## 17.2 Render Props

```jsx
function DataFetcher({ url, render }) {
  const [data, setData] = useState(null);
  useEffect(() => { fetch(url).then(res => res.json()).then(setData); }, [url]);
  return render(data);
}

// Usage
<DataFetcher url="/api/employees" render={data => <EmployeeList employees={data} />} />
```

**Note:** Both patterns are largely superseded by **custom hooks** in modern React — hooks solve the same reusability problem with far less nesting/boilerplate.

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

```jsx
// 1. Plain CSS / CSS Modules
import styles from './Employee.module.css';
<div className={styles.card}>...</div>

// 2. Inline styles
<div style={{ color: 'red', fontSize: 16 }}>...</div>

// 3. Styled Components (CSS-in-JS)
const Card = styled.div`
  padding: 16px;
  border-radius: 8px;
`;

// 4. Tailwind CSS (utility-first)
<div className="p-4 rounded-lg bg-white shadow">...</div>
```

| Approach | Pros | Cons |
|---|---|---|
| CSS Modules | Scoped by default, familiar CSS | Extra build config |
| Inline styles | Simple, dynamic | No pseudo-classes/media queries, no caching |
| Styled Components | Scoped, dynamic props-based styling | Runtime overhead, extra bundle size |
| Tailwind | Fast development, consistent design system | Verbose className strings, learning curve |

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

```jsx
import { render, screen, fireEvent } from '@testing-library/react';
import Counter from './Counter';

test('increments count when button is clicked', () => {
  render(<Counter />);
  const button = screen.getByRole('button', { name: /increment/i });
  fireEvent.click(button);
  expect(screen.getByText('Count: 1')).toBeInTheDocument();
});

test('renders employee name', () => {
  render(<Employee name="Raj" age={28} />);
  expect(screen.getByText(/Raj/i)).toBeInTheDocument();
});
```

**React Testing Library philosophy:** Test components the way a USER interacts with them (by visible text, roles, labels) rather than testing internal implementation details (like component state directly) — makes tests more resilient to refactoring.

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

## 20.1 Virtual DOM
React keeps a lightweight JS representation of the UI in memory. When state changes, React:
1. Builds a new Virtual DOM tree.
2. **Diffs** it against the previous Virtual DOM tree (reconciliation).
3. Calculates the minimal set of real DOM changes needed.
4. Applies only those changes to the actual DOM — much faster than re-rendering everything.

## 20.2 React Fiber
The reconciliation engine (since React 16) that makes rendering **interruptible** — React can pause, prioritize urgent updates (like typing), and resume less urgent work, instead of blocking the main thread with one long synchronous render pass.

## 20.3 Reconciliation & Keys (recap with more depth)
When comparing lists, React uses the `key` prop to match old and new elements. Without stable keys (or using array index when items are reordered/inserted), React may unnecessarily re-create or misattribute DOM elements/state.

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

| Feature | Description |
|---|---|
| Automatic Batching | Multiple state updates within an event handler (even across async boundaries) are batched into a single re-render |
| Concurrent Rendering | React can prepare multiple versions of the UI at once, prioritizing urgent updates |
| Suspense for Data Fetching | Declaratively show fallback UI while data loads, integrates with frameworks like Next.js/Relay |
| `useTransition` | Marks state updates as non-urgent, keeping the UI responsive during heavy re-renders |
| `useDeferredValue` | Defers re-rendering a value until more urgent updates finish (e.g., search-as-you-type) |
| Server Components (React 19 / Next.js) | Components that render on the server only, sending zero JS to the client for that part of the tree |

```jsx
// useTransition example
const [isPending, startTransition] = useTransition();

function handleChange(e) {
  const value = e.target.value;
  setInput(value);                       // urgent - update input immediately
  startTransition(() => {
    setFilteredResults(filterList(value)); // non-urgent - can be deferred if UI is busy
  });
}
```

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

React alone only handles the UI layer; Next.js is a full framework built on React adding:

| Feature | Benefit |
|---|---|
| File-based routing | No need for React Router — folder structure defines routes |
| Server-Side Rendering (SSR) | Pages rendered on the server per-request, better SEO/initial load |
| Static Site Generation (SSG) | Pages pre-rendered at build time, extremely fast |
| API Routes | Build backend endpoints within the same project |
| Server Components | Fetch data directly in components without client-side JS overhead |

```jsx
// app/employees/page.jsx (Next.js App Router)
async function EmployeesPage() {
  const res = await fetch('https://api.example.com/employees');  // runs on the SERVER
  const employees = await res.json();
  return <ul>{employees.map(e => <li key={e.id}>{e.name}</li>)}</ul>;
}
export default EmployeesPage;
```

### React (CSR) vs Next.js (SSR/SSG)

| Aspect | Plain React (Vite/CRA) | Next.js |
|---|---|---|
| Rendering | Client-side only (CSR) by default | SSR, SSG, ISR, and CSR all supported |
| SEO | Weaker (content loads via JS) | Strong (HTML pre-rendered) |
| Best for | SPAs, dashboards, internal tools | Public-facing sites needing SEO/fast first paint |

---

# Complete React Guide — Hooks, State, Routing, Forms & Performance (Claude)

| Term A | Term B | Key Difference |
|---|---|---|
| Functional Component | Class Component | See Section 3 |
| Controlled | Uncontrolled | See Section 9 |
| useMemo | useCallback | See Section 8.5 |
| useState | useReducer | See Section 8.3 |
| useRef | useState | See Section 8.6 |
| Props | State | Props = passed IN from parent, read-only; State = owned & managed within the component |
| Virtual DOM | Real DOM | See Section 20 |
| React.memo | useMemo | React.memo wraps a COMPONENT to skip re-render; useMemo memoizes a VALUE inside a component |
| Context API | Redux | See Section 11 |
| CSR | SSR | Client renders in browser via JS vs Server renders HTML upfront |
| Fragment (`<>`) | div wrapper | Fragment doesn't add an extra DOM node; div does |

---

## Final Interview Tips for React

1. Be ready to explain **why keys matter in lists** with a concrete bug example (e.g., input values swapping between rows).
2. Know **useMemo vs useCallback** cold — a very frequently asked hook question.
3. Practice explaining the **Virtual DOM diffing/reconciliation process** in plain language — a classic "how does React work" interview question.
4. Understand **when Context API becomes a performance problem** and why Redux/Zustand solve it (selector-based re-renders).
5. Be able to build a **custom hook live** (e.g., `useFetch` or `useDebounce`) — a common practical coding round task.
6. Know the **Rules of Hooks** and be able to spot a violation in a code snippet — commonly tested.

<!-- examples:start -->
## More examples & practice

This guide shows each topic with small snippets. These examples fill the gaps: a TypeScript entry point, a complete Redux Toolkit setup, correct lazy routes, a typed Zustand store and a real async test.

### Example 1 — The Vite entry point in TypeScript
The guide says `main.jsx` renders `App` into `#root`. This is the `.tsx` version created by the Vite `react-ts` template, with `StrictMode`.
```bash
npm create vite@latest my-app -- --template react-ts
```
```tsx
// src/main.tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// "!" tells TypeScript the element exists (it is in index.html)
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```
```html
<!-- index.html (the only HTML file) -->
<div id="root"></div>
<script type="module" src="/src/main.tsx"></script>
```
**Why it matters:** `StrictMode` runs effects twice in development on purpose. If your effect breaks when it runs twice, it is missing a cleanup.

### Example 2 — Redux Toolkit: store, Provider and typed hooks
The guide shows a slice and a component, but not how they are connected. You need `configureStore`, a `Provider` and typed hooks.
```ts
// src/store.ts
import { configureStore, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";

export type Employee = { id: number; name: string };

const employeeSlice = createSlice({
  name: "employees",
  initialState: [] as Employee[],
  reducers: {
    addEmployee: (state, action: PayloadAction<Employee>) => {
      state.push(action.payload); // safe: Immer turns this into an immutable update
    },
    removeEmployee: (state, action: PayloadAction<number>) =>
      state.filter(e => e.id !== action.payload),
  },
});

export const { addEmployee, removeEmployee } = employeeSlice.actions;

export const store = configureStore({
  reducer: { employees: employeeSlice.reducer },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Typed hooks (react-redux 9)
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
```
```tsx
// src/main.tsx
import { Provider } from "react-redux";
import { store } from "./store";
// <Provider store={store}><App /></Provider>

// src/EmployeeCount.tsx
import { useAppSelector } from "./store";

export function EmployeeCount() {
  // Re-renders only when this selected number changes
  const count = useAppSelector(s => s.employees.length);
  return <p>Employees: {count}</p>;
}
```
**Why it matters:** the selector is what gives Redux its fine-grained re-renders, which the guide's comparison table lists as its advantage over Context.

### Example 3 — Lazy routes: where Suspense must go
In the guide, `Suspense` wraps a single `Route`. A `Route` is only a configuration element and is not rendered by itself, so the fallback must wrap `Routes` (or the `element`).
```tsx
import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import Home from "./Home";

// The module must have a default export
const AdminPanel = lazy(() => import("./AdminPanel"));
// For a named export, map it to default:
const Reports = lazy(() =>
  import("./Reports").then(m => ({ default: m.Reports }))
);

export default function App() {
  return (
    <BrowserRouter>
      <nav>
        <Link to="/">Home</Link> <Link to="/admin">Admin</Link>
      </nav>
      <Suspense fallback={<p>Loading page...</p>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/admin" element={<AdminPanel />} />
          <Route path="/reports" element={<Reports />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
```
```text
Network tab:
  / (first visit)        -> index.js
  click "Admin"          -> AdminPanel-3f9a.js (new chunk downloaded on demand)
```
**Why it matters:** the Home page no longer pays for the admin code. Check that Vite creates a separate chunk with `npm run build`.

### Example 4 — Zustand with TypeScript and a selector
The guide's store is untyped and reads the whole store. This version has a type and subscribes to only what each component needs.
```tsx
import { create } from "zustand";

type Employee = { id: number; name: string };

type EmployeeStore = {
  employees: Employee[];
  filter: string;
  addEmployee: (e: Employee) => void;
  setFilter: (f: string) => void;
};

// Note the extra () after create<...>: it is the TypeScript pattern
export const useEmployeeStore = create<EmployeeStore>()(set => ({
  employees: [],
  filter: "",
  addEmployee: e => set(s => ({ employees: [...s.employees, e] })),
  setFilter: filter => set({ filter }),
}));

function SearchBox() {
  // Only re-renders when `filter` changes
  const filter = useEmployeeStore(s => s.filter);
  const setFilter = useEmployeeStore(s => s.setFilter);
  return <input value={filter} onChange={e => setFilter(e.target.value)} />;
}

function Count() {
  // Typing in SearchBox does NOT re-render this
  const total = useEmployeeStore(s => s.employees.length);
  return <p>Total: {total}</p>;
}
```
**Why it matters:** this is the "Re-render granularity: fine (selector-based)" row in the guide's table, shown in working code.

### Example 5 — Testing an async component with Vitest and Testing Library
The guide tests only a counter. Most real components fetch data. A Vite project normally uses Vitest, which has the same API shape as Jest.
```tsx
// EmployeeList.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { EmployeeList } from "./EmployeeList";

afterEach(() => vi.unstubAllGlobals());

test("shows employees after loading", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
    ok: true,
    json: async () => [{ id: 1, name: "Raj" }],
  }));

  render(<EmployeeList />);

  expect(screen.getByText(/loading/i)).toBeInTheDocument();
  // findBy... waits until the element appears
  expect(await screen.findByText("Raj")).toBeInTheDocument();
});

test("shows an error when the API fails", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));

  render(<EmployeeList />);

  expect(await screen.findByRole("alert")).toHaveTextContent(/failed/i);
});

test("filters by typed text", async () => {
  const user = userEvent.setup();
  render(<EmployeeList initial={[{ id: 1, name: "Raj" }, { id: 2, name: "Meera" }]} />);

  await user.type(screen.getByRole("textbox"), "mee");

  expect(screen.queryByText("Raj")).not.toBeInTheDocument();
  expect(screen.getByText("Meera")).toBeInTheDocument();
});
```
> [!TIP]
> `jest-dom` matchers such as `toBeInTheDocument` need a setup file that imports `@testing-library/jest-dom/vitest`.

**Why it matters:** query by role and text (what the user sees), and await anything async with `findBy`.

### Practice
1. In `main.tsx`, a `useEffect` starts a `setInterval` without cleanup. What will you notice in development with `StrictMode`?
   **Answer:** Two intervals run at the same time (mount, cleanup-less unmount, mount again), so the timer ticks twice as fast. Return `() => clearInterval(id)` to fix it.
2. Write a selector that returns only the names of employees from the Redux store in Example 2. What is the pitfall?
   **Answer:** `useAppSelector(s => s.employees.map(e => e.name))` creates a new array each time, so the component re-renders on every store change. Select `s.employees` and compute names with `useMemo`, or use a memoized selector (`createSelector`).
3. Why does `lazy(() => import("./Reports"))` fail if `Reports.tsx` has `export function Reports`?
   **Answer:** `lazy` expects a module with a default export. Map it: `import("./Reports").then(m => ({ default: m.Reports }))`.
<!-- examples:end -->
