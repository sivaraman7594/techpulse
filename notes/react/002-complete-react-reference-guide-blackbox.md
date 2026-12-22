<!-- part: Fundamentals & Complete Guides -->
# Complete React Reference — Core Concepts, Hooks, Patterns & Portals (blackbox)
> From your notes · React · blackbox · updated 4 Apr 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A reference of React topics, each with a definition and code. The central idea: React renders UI from state and props, and reconciliation updates only what changed.

```mermaid
flowchart LR
    A["JSX"] --> B["Virtual DOM tree"]
    B --> C["Reconciliation (Fiber)"]
    C --> D["Minimal DOM updates"]
    E["State or props change"] --> B
```

### Key points
- **JSX** - syntax sugar that compiles to element-creation calls.
- **Virtual DOM** - a lightweight object tree describing the UI.
- **Reconciliation** - diffing old and new trees to compute minimal changes.
- **Fiber** - the engine that allows interruptible, prioritized rendering.
- **Function components** - the modern default, using hooks.
- **Class components** - legacy, with lifecycle methods; still seen in old code.
- **Pure components** - skip re-renders when props and state are shallowly equal.
- **Keys** - stable identity for list items so reconciliation matches them correctly.

### Quick example
```tsx
import { useState } from "react";

function Counter({ label }: { label: string }) {
  const [n, setN] = useState(0);
  return <button onClick={() => setN(n + 1)}>{label}: {n}</button>;
}
// Output: button reads "Clicks: 0", then "Clicks: 1" after one click
// <Counter label="Clicks" />
```

> [!TIP]
> Be ready to explain that the virtual DOM is not magic: it is a diffing strategy that batches DOM writes.
<!-- visual:end -->

## 🚀 **COMPLETE REACT REFERENCE GUIDE** 
## **Every React Topic, Definition + Code Examples**

## **1. CORE CONCEPTS**

### **1.1 JSX (JavaScript XML)**
**Definition**: Syntax extension for JavaScript that looks like HTML. Transpiled to `React.createElement()` calls.

```jsx
// JSX
const element = <h1>Hello {name}</h1>;

// Transpiles to:
const element = React.createElement('h1', null, 'Hello ', name);
```

### **1.2 Virtual DOM**
**Definition**: Lightweight JavaScript object representation of real DOM. React uses it for diffing and efficient updates.

```jsx
// React maintains Virtual DOM tree
// Reconciliation algorithm compares old/new VDOM → minimal DOM mutations
```

### **1.3 Reconciliation (Fiber Algorithm)**
**Definition**: Process of comparing Virtual DOM trees and applying minimal changes. Fiber enables async rendering, prioritization.

## **2. COMPONENTS (100% Coverage)**

### **2.1 Functional Components**
**Definition**: Modern, preferred way using functions + Hooks.

```jsx
const FunctionalComponent = ({ prop1, prop2 }) => {
  return <div>{prop1} {prop2}</div>;
};
```

### **2.2 Class Components**
**Definition**: Legacy components using ES6 classes with lifecycle methods.

```jsx
class ClassComponent extends React.Component {
  constructor(props) {
    super(props);
    this.state = { count: 0 };
  }

  render() {
    return <div>{this.state.count}</div>;
  }
}
```

### **2.3 Pure Components**
**Definition**: Class components that implement `shouldComponentUpdate()` with shallow prop/state comparison.

```jsx
class PureComponentExample extends React.PureComponent {
  render() {
    return <div>{this.props.value}</div>;
  }
}
```

### **2.4 Memo Components**
**Definition**: Functional equivalent of PureComponent using `React.memo()`.

```jsx
const MemoComponent = React.memo(({ value }) => {
  console.log('MemoComponent rendered');
  return <div>{value}</div>;
});
```

## **3. PROPS SYSTEM**

### **3.1 Props Drilling**
**Definition**: Passing props through multiple component levels.

```jsx
// BAD - Prop drilling
const App = () => <Parent data={userData} />;
const Parent = ({ data }) => <Child data={data} />;
const Child = ({ data }) => <GrandChild data={data} />;

// SOLUTION - Context API (covered later)
```

### **3.2 PropTypes & DefaultProps**
**Definition**: Runtime type checking and default values.

```jsx
import PropTypes from 'prop-types';

MyComponent.propTypes = {
  name: PropTypes.string.isRequired,
  age: PropTypes.number,
  callback: PropTypes.func,
  children: PropTypes.node,
  style: PropTypes.object
};

MyComponent.defaultProps = {
  age: 18
};
```

### **3.3 Children Prop**
**Definition**: Special prop containing nested JSX.

```jsx
const Card = ({ children, title }) => (
  <div className="card">
    <h3>{title}</h3>
    {children}
  </div>
);

// Usage
<Card title="My Card">
  <p>Content 1</p>
  <p>Content 2</p>
</Card>
```

### **3.4 Prop Spreading**
**Definition**: Passing all props of an object to a component.

```jsx
const Button = (props) => <button {...props} />;

const App = () => {
  const buttonProps = {
    onClick: handleClick,
    className: 'btn-primary',
    disabled: true
  };
  return <Button {...buttonProps} />;
};
```

## **4. STATE MANAGEMENT**

### **4.1 useState**
**Definition**: Hook for adding reactive state to functional components.

```jsx
// Primitive state
const [count, setCount] = useState(0);

// Object state (use functional updates)
const [user, setUser] = useState({ name: '', age: 0 });
setUser(prev => ({ ...prev, age: prev.age + 1 }));

// Array state
const [items, setItems] = useState([]);
setItems(prev => [...prev, newItem]);
```

### **4.2 useReducer**
**Definition**: Hook for complex state logic using reducer pattern (Redux-like).

```jsx
const initialState = { count: 0 };
const reducer = (state, action) => {
  switch (action.type) {
    case 'INCREMENT': return { count: state.count + 1 };
    case 'DECREMENT': return { count: state.count - 1 };
    default: return state;
  }
};

const [state, dispatch] = useReducer(reducer, initialState);
```

### **4.3 State Lifting**
**Definition**: Moving state up to nearest common ancestor.

```jsx
// Before - duplicate state
const Child1 = () => {
  const [sharedState, setSharedState] = useState('');
  return <input value={sharedState} onChange={e => setSharedState(e.target.value)} />;
};

// After - lifted state
const Parent = () => {
  const [sharedState, setSharedState] = useState('');
  return (
    <>
      <Child1 value={sharedState} onChange={setSharedState} />
      <Child2 value={sharedState} />
    </>
  );
};
```

## **5. HOOKS (COMPLETE COVERAGE)**

### **5.1 useEffect**
**Definition**: Hook for side effects (data fetching, subscriptions, manual DOM mutations).

```jsx
// Runs once after mount
useEffect(() => {
  fetchData();
}, []);

// Runs on dependency change
useEffect(() => {
  document.title = `Count: ${count}`;
}, [count]);

// Cleanup function
useEffect(() => {
  const timer = setInterval(() => tick(), 1000);
  return () => clearInterval(timer); // Cleanup
}, []);
```

### **5.2 useLayoutEffect**
**Definition**: Like useEffect but runs synchronously after DOM mutations (for layout measurements).

```jsx
useLayoutEffect(() => {
  const element = ref.current;
  element.scrollTop = element.scrollHeight;
}, []);
```

### **5.3 useCallback**
**Definition**: Memoizes callback functions to prevent unnecessary re-renders.

```jsx
const memoizedCallback = useCallback(() => {
  doSomething(a, b);
}, [a, b]);
```

### **5.4 useMemo**
**Definition**: Memoizes expensive calculations.

```jsx
const expensiveValue = useMemo(() => {
  return items.filter(item => item.active).map(item => item.value);
}, [items]);
```

### **5.5 useRef**
**Definition**: Mutable ref object that persists across re-renders (not triggering re-renders).

```jsx
const inputRef = useRef(null);
const countRef = useRef(0);

// Access .current property
inputRef.current.focus();
countRef.current++;
```

### **5.6 useImperativeHandle**
**Definition**: Customizes instance value exposed to parent via ref.

```jsx
const FancyInput = forwardRef((props, ref) => {
  const inputRef = useRef();
  
  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current.focus()
  }));
  
  return <input ref={inputRef} {...props} />;
});
```

### **5.7 useContext**
**Definition**: Consumes React context without inline `useContext`.

```jsx
const theme = useContext(ThemeContext);
```

### **5.8 useDebugValue**
**Definition**: Custom label in React DevTools for custom Hooks.

```jsx
function useFriendStatus(friendID) {
  const isOnline = useFriendStatusQuery(friendID);
  
  useDebugValue(isOnline ? 'Online' : 'Offline');
}
```

### **5.9 useDeferredValue**
**Definition**: Defers updating a value to improve performance.

```jsx
const [query, setQuery] = useState('');
const deferredQuery = useDeferredValue(query);

// deferredQuery lags behind during heavy computation
```

### **5.10 useTransition**
**Definition**: Marks state updates as non-urgent (transitions).

```jsx
const [isPending, startTransition] = useTransition();
startTransition(() => {
  setTab(nextTab);
});
```

### **5.11 useId**
**Definition**: Generates unique IDs for accessibility.

```jsx
const id = useId();
return (
  <>
    <label htmlFor={id}>Username</label>
    <input id={id} />
  </>
);
```

### **5.12 useSyncExternalStore**
**Definition**: Subscribes to external data sources.

```jsx
const store = useSyncExternalStore(subscribe, getSnapshot);
```

## **6. LIFECYCLE METHODS (Class Components)**

| Method | Definition | When Called |
|--------|------------|-------------|
| `constructor()` | Initialize state/props | Before render |
| `static getDerivedStateFromProps()` | Update state from props | Before render |
| `render()` | Return JSX | Every render |
| `componentDidMount()` | After DOM mount | After first render |
| `shouldComponentUpdate()` | Optimize re-renders | Before render |
| `getSnapshotBeforeUpdate()` | Capture DOM info | Before DOM update |
| `componentDidUpdate()` | After DOM update | After render |
| `componentWillUnmount()` | Cleanup | Before unmount |
| `componentDidCatch()` | Error boundary | Child error |

```jsx
class LifecycleDemo extends React.Component {
  constructor(props) {
    super(props);
    this.state = { count: 0 };
  }

  static getDerivedStateFromProps(nextProps, prevState) {
    return null; // Rarely used
  }

  componentDidMount() {
    // Fetch data
  }

  shouldComponentUpdate(nextProps, nextState) {
    return nextState.count !== this.state.count;
  }

  getSnapshotBeforeUpdate(prevProps, prevState) {
    return null; // DOM measurements
  }

  componentDidUpdate(prevProps, prevState, snapshot) {
    // Side effects
  }

  componentWillUnmount() {
    // Cleanup
  }

  render() {
    return <div>{this.state.count}</div>;
  }
}
```

## **7. CONTEXT API**

### **7.1 createContext**
**Definition**: Creates context object with default value.

```jsx
const MyContext = createContext(defaultValue);
```

### **7.2 Provider**
**Definition**: Makes context value available to descendants.

```jsx
<MyContext.Provider value={value}>
  <Child />
</MyContext.Provider>
```

### **7.3 Consumer**
**Definition**: Legacy way to consume context (use `useContext` instead).

```jsx
<MyContext.Consumer>
  {value => <div>{value}</div>}
</MyContext.Consumer>
```

## **8. RENDER PROPS PATTERN**

**Definition**: Technique passing render function as prop.

```jsx
class MouseTracker extends React.Component {
  state = { x: 0, y: 0 };
  
  handleMouseMove = (event) => {
    this.setState({
      x: event.clientX,
      y: event.clientY
    });
  };
  
  render() {
    return (
      <div onMouseMove={this.handleMouseMove}>
        {this.props.render(this.state)}
      </div>
    );
  }
}

// Usage
<MouseTracker render={({ x, y }) => (
  <h1>
    The current mouse position is ({x}, {y})
  </h1>
)} />
```

## **9. HIGHER-ORDER COMPONENTS (HOC)**

**Definition**: Function taking component, returning new component.

```jsx
function withAuth(WrappedComponent) {
  return class extends React.Component {
    state = { isAuthenticated: false };
    
    componentDidMount() {
      // Check auth
    }
    
    render() {
      if (!this.state.isAuthenticated) {
        return <Login />;
      }
      return <WrappedComponent {...this.props} />;
    }
  };
}

const ProtectedPage = withAuth(Page);
```

## **10. ERROR BOUNDARIES**

**Definition**: Components catching JavaScript errors in child tree.

```jsx
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // Log to service
    console.error(error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return <h1>Something went wrong.</h1>;
    }
    return this.props.children;
  }
}
```

## **11. PORTALS**

**Definition**: Renders children into DOM node outside parent hierarchy.

```jsx
import { createPortal } from 'react-dom';

function Modal({ children }) {
  return createPortal(
    <div className="modal-overlay">{children}</div>,
    document.body
  );
}
```

## **12. FORMS**

### **12.1 Controlled Components**
**Definition**: Form elements with React state as "single source of truth".

```jsx
function ControlledForm() {
  const [value, setValue] = useState('');

  return (
    <input
      value={value}
      onChange={e => setValue(e.target.value)}
    />
  );
}
```

### **12.2 Uncontrolled Components**
**Definition**: Form elements maintain their own state (accessed via refs).

```jsx
function UncontrolledForm() {
  const inputRef = useRef();

  const handleSubmit = () => {
    console.log(inputRef.current.value);
  };

  return (
    <>
      <input ref={inputRef} />
      <button onClick={handleSubmit}>Submit</button>
    </>
  );
}
```

### **12.3 Form Libraries**
- **Formik**: Form state + validation
- **React Hook Form**: Lightweight, performant
- **React Final Form**: Subscription-based

## **13. EVENT HANDLING**

### **13.1 Synthetic Events**
**Definition**: React's cross-browser wrapper around native events.

```jsx
function handleClick(e) {
  e.preventDefault();
  e.stopPropagation();
  console.log(e.target);
}
```

### **13.2 Event Pooling**
**Definition**: React pools events for performance (access immediately).

```jsx
// ✅ Correct - access immediately
const handleChange = (e) => {
  console.log(e.target.value); // Safe
};

// ❌ Wrong - after async
setTimeout(() => console.log(e.target.value), 0); // undefined
```

## **14. LISTS & KEYS**

**Definition**: Keys help React identify which items changed/added/removed.

```jsx
// ✅ Good - stable, unique IDs
{items.map(item => (
  <Item key={item.id} item={item} />
))}

// ❌ Bad - index as key (causes issues with reordering)
{items.map((item, index) => (
  <Item key={index} item={item} />
))}
```

## **15. FRAGMENTS**

**Definition**: Wrapper without extra DOM nodes (`<>...</>` or `React.Fragment`).

```jsx
function TableRow({ cells }) {
  return (
    <tr>
      {cells.map(cell => <td key={cell.id}>{cell}</td>)}
    </tr>
  );
}
```

## **16. PERFORMANCE OPTIMIZATION**

| Technique | Definition | When to Use |
|-----------|------------|-------------|
| `React.memo()` | Shallow prop comparison | Pure components |
| `useMemo()` | Memoize values | Expensive calculations |
| `useCallback()` | Memoize functions | Function props to memoized children |
| `shouldComponentUpdate()` | Prevent re-renders | Class components |
| Code splitting | Lazy loading | Large apps |
| `React.lazy()` + `Suspense` | Dynamic imports | Route/code splitting |

```jsx
const LazyComponent = React.lazy(() => import('./HeavyComponent'));

function App() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <LazyComponent />
    </Suspense>
  );
}
```

## **17. CONCURRENCY FEATURES (React 18)**

### **17.1 Concurrent Mode**
**Definition**: Allows React to pause/resume work for better UX.

### **17.2 Automatic Batching**
**Definition**: Batches multiple state updates automatically.

```jsx
// React 17 - 2 re-renders
setCount(c => c + 1);
setFlag(f => !f);

// React 18 - 1 re-render (batched)
```

### **17.3 startTransition**
**Definition**: Marks updates as non-urgent.

```jsx
const [tab, setTab] = useState('posts');
const [isPending, startTransition] = useTransition();

function selectTab(nextTab) {
  startTransition(() => {
    setTab(nextTab);
  });
}
```

## **18. SUSPENSE & LAZY LOADING**

**Definition**: Fallback UI while async operations complete.

```jsx
const LazyComponent = React.lazy(() => import('./LazyComponent'));

function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <LazyComponent />
    </Suspense>
  );
}
```

## **19. CUSTOM HOOKS RULES**

**Definition**: Functions starting with "use" following Hook rules.

```jsx
function useLocalStorage(key, initialValue) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      return initialValue;
    }
  });

  const setValue = useCallback(value => {
    try {
      setStoredValue(value);
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(error);
    }
  }, [key]);

  return [storedValue, setValue];
}
```

## **20. PROFILING & DEBUGGING**

### **20.1 React Developer Tools**
- Component tree inspection
- Props/state inspection
- Performance profiler

### **20.2 useWhyDidYouUpdate Hook**
```jsx
function useWhyDidYouUpdate(name, props) {
  const previousProps = useRef();
  
  useEffect(() => {
    if (previousProps.current) {
      const allKeys = Object.keys({ ...previousProps.current, ...props });
      const changedProps = {};
      
      allKeys.forEach(key => {
        if (previousProps.current[key] !== props[key]) {
          changedProps[key] = {
            from: previousProps.current[key],
            to: props[key]
          };
        }
      });
      
      if (Object.keys(changedProps).length) {
        console.log('[why-did-you-update]', name, changedProps);
      }
    }
    previousProps.current = props;
  });
}
```

## **21. ADVANCED PATTERNS**

### **21.1 Compound Components**
**Definition**: Related components with shared state.

```jsx
const Tabs = ({ children, value, onChange }) => (
  <div className="tabs">
    {React.Children.map(children, child =>
      React.cloneElement(child, { value, onChange })
    )}
  </div>
);

const Tab = ({ value, active

## **21. ADVANCED PATTERNS (Continued)**

### **21.1 Compound Components (Complete)**
```jsx
const Tabs = ({ children, value, onChange }) => (
  <div className="tabs">
    {React.Children.map(children, child =>
      React.cloneElement(child, { 
        value, 
        onChange,
        selected: child.props.value === value 
      })
    )}
  </div>
);

const Tab = ({ children, value, selected, onChange }) => (
  <button 
    className={`tab ${selected ? 'selected' : ''}`}
    onClick={() => onChange(value)}
  >
    {children}
  </button>
);

const TabPanel = ({ children, value, selected }) => (
  <div className={`panel ${selected ? 'active' : ''}`}>
    {children}
  </div>
);

Tabs.Tab = Tab;
Tabs.Panel = TabPanel;

// Usage
<Tabs value={activeTab} onChange={setActiveTab}>
  <Tabs.Tab value="home">Home</Tabs.Tab>
  <Tabs.Tab value="about">About</Tabs.Tab>
  <Tabs.Panel value="home">Home content</Tabs.Panel>
  <Tabs.Panel value="about">About content</Tabs.Panel>
</Tabs>
```

### **21.2 Render Props Pattern**
**Definition**: Component shares code via prop that's a function.

```jsx
class DataProvider extends React.Component {
  state = { data: null, loading: true };
  
  componentDidMount() {
    fetch('/api/data').then(res => res.json())
      .then(data => this.setState({ data, loading: false }));
  }
  
  render() {
    return this.props.render(this.state);
  }
}

// Usage
<DataProvider
  render={({ data, loading }) => 
    loading ? 'Loading...' : data.map(item => <div>{item.name}</div>)
  }
/>
```

### **21.3 Hooks Pattern (Custom Hook Sharing Logic)**
```jsx
// Reusable logic as custom hook
function useWindowSize() {
  const [size, setSize] = useState({
    width: window.innerWidth,
    height: window.innerHeight
  });

  useEffect(() => {
    const handleResize = () => {
      setSize({
        width: window.innerWidth,
        height: window.innerHeight
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return size;
}

// Usage in multiple components
function ResponsiveComponent() {
  const { width, height } = useWindowSize();
  return <div>Width: {width}</div>;
}
```

## **22. TESTING**

### **22.1 React Testing Library**
**Definition**: Test components by user behavior, not implementation.

```jsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from './App';

test('renders learn react link', () => {
  render(<App />);
  const linkElement = screen.getByText(/learn react/i);
  expect(linkElement).toBeInTheDocument();
});

test('adds todo', async () => {
  render(<TodoApp />);
  const input = screen.getByPlaceholderText('Add todo');
  const button = screen.getByText('Add');
  
  fireEvent.change(input, { target: { value: 'New todo' } });
  fireEvent.click(button);
  
  await waitFor(() => {
    expect(screen.getByText('New todo')).toBeInTheDocument();
  });
});
```

### **22.2 Jest + React Testing Library Setup**
```javascript
// setupTests.js
import '@testing-library/jest-dom';

// Component testing utilities
const renderWithProviders = (ui, { providerProps, ...options } = {}) => {
  return render(
    <Provider {...providerProps}>{ui}</Provider>,
    options
  );
};
```

## **23. SERVER-SIDE RENDERING (SSR)**

### **23.1 Next.js Example**
**Definition**: Pre-render pages on server for SEO/performance.

```jsx
// pages/index.js (Next.js)
export async function getServerSideProps() {
  const res = await fetch('https://api.example.com/data');
  const data = await res.json();
  
  return {
    props: { data }
  };
}

function Home({ data }) {
  return <div>{data.title}</div>;
}
```

### **23.2 Static Site Generation**
```jsx
export async function getStaticProps() {
  const data = await fetchData();
  return {
    props: { data },
    revalidate: 60 // ISR - revalidate every 60s
  };
}
```

## **24. CODE SPLITTING**

### **24.1 React.lazy() + Suspense**
```jsx
const LazyDashboard = React.lazy(() => import('./Dashboard'));

function App() {
  return (
    <div>
      <Home />
      <Suspense fallback={<Loading />}>
        <LazyDashboard />
      </Suspense>
    </div>
  );
}
```

### **24.2 Route-based Splitting (React Router)**
```jsx
import { lazy } from 'react';
const Dashboard = lazy(() => import('./Dashboard'));

<Route path="/dashboard" element={<Dashboard />} />
```

## **25. ACCESSIBILITY (a11y)**

### **25.1 ARIA Attributes**
```jsx
<button 
  aria-label="Close modal"
  aria-expanded={isOpen}
  aria-controls="modal-content"
  onClick={handleClose}
>
  ×
</button>
```

### **25.2 Semantic HTML + React**
```jsx
function AccessibleModal({ isOpen, onClose, children }) {
  return isOpen ? createPortal(
    <>
      <div 
        className="overlay"
        role="presentation"
        onClick={onClose}
        aria-hidden="true"
      />
      <div 
        role="dialog" 
        aria-modal="true"
        aria-labelledby="modal-title"
        className="modal"
      >
        <h2 id="modal-title">Modal Title</h2>
        {children}
        <button onClick={onClose}>Close</button>
      </div>
    </>,
    document.body
  ) : null;
}
```

### **25.3 useId for Accessibility**
```jsx
function AccessibleForm() {
  const id = useId();
  
  return (
    <>
      <label htmlFor={id}>Email:</label>
      <input id={id} type="email" />
    </>
  );
}
```

## **26. TYPE SCRIPT INTEGRATION**

### **26.1 Props Interface**
```tsx
interface ButtonProps {
  children: React.ReactNode;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
}

const Button: React.FC<ButtonProps> = ({ 
  children, 
  onClick, 
  variant = 'primary',
  disabled = false 
}) => (
  <button 
    className={`btn btn-${variant}`}
    onClick={onClick}
    disabled={disabled}
  >
    {children}
  </button>
);
```

### **26.2 Custom Hook with Generics**
```tsx
function useLocalStorage<T>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  // Implementation
}
```

## **27. STYLING SOLUTIONS**

### **27.1 CSS Modules**
```css
/* styles.module.css */
.button {
  background: blue;
  color: white;
}

.button--primary {
  background: #007bff;
}
```

```jsx
import styles from './styles.module.css';

<button className={`${styles.button} ${styles['button--primary']}`}>
  Click me
</button>
```

### **27.2 Styled Components**
```jsx
const Button = styled.button`
  background: ${props => props.primary ? 'palevioletred' : 'white'};
  color: ${props => props.primary ? 'white' : 'palevioletred'};
  font-size: 1em;
  margin: 1em;
  padding: 0.25em 1em;
  border: 2px solid palevioletred;
  border-radius: 3px;
`;
```

### **27.3 Emotion**
```jsx
const Button = styled('button')({
  background: 'hotpink',
  color: 'white'
});
```

### **27.4 Tailwind CSS**
```jsx
<div className="bg-blue-500 text-white p-4 rounded-lg shadow-lg">
  Tailwind component
</div>
```

## **28. STATE MANAGEMENT LIBRARIES**

| Library | Definition | Best For |
|---------|------------|----------|
| **Redux** | Predictable state container | Large apps |
| **Zustand** | Minimal state manager | Small-medium apps |
| **Recoil** | Facebook's state solution | Complex apps |
| **Jotai** | Atomic state management | Fine-grained updates |
| **MobX** | Reactive state management | OOP style |

### **28.1 Zustand Example**
```jsx
import { create } from 'zustand';

const useStore = create((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
  decrement: () => set((state) => ({ count: state.count - 1 })),
}));

function Counter() {
  const { count, increment, decrement } = useStore();
  return (
    <div>
      <span>{count}</span>
      <button onClick={increment}>+</button>
      <button onClick={decrement}>-</button>
    </div>
  );
}
```

## **29. ROUTING**

### **29.1 React Router v6**
```jsx
import { BrowserRouter, Routes, Route, Link, useParams } from 'react-router-dom';

function App() {
  return (
    <BrowserRouter>
      <nav>
        <Link to="/">Home</Link>
        <Link to="/users/1">User 1</Link>
      </nav>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/users/:id" element={<User />} />
      </Routes>
    </BrowserRouter>
  );
}

function User() {
  const { id } = useParams();
  return <div>User ID: {id}</div>;
}
```

## **30. ANIMATIONS**

### **30.1 Framer Motion**
```jsx
import { motion } from 'framer-motion';

<motion.div
  initial={{ opacity: 0, y: 50 }}
  animate={{ opacity: 1, y: 0 }}
  exit={{ opacity: 0, y: -50 }}
  transition={{ duration: 0.3 }}
>
  Animated content
</motion.div>
```

### **30.2 React Transition Group**
```jsx
import { CSSTransition, TransitionGroup } from 'react-transition-group';

<TransitionGroup>
  {items.map(item => (
    <CSSTransition key={item.id} timeout={300} classNames="item">
      <div>{item.text}</div>
    </CSSTransition>
  ))}
</TransitionGroup>
```

## **31. WEB APIs INTEGRATION**

### **31.1 Intersection Observer**
```jsx
function useIntersectionObserver(ref, options) {
  const [isIntersecting, setIsIntersecting] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setIsIntersecting(entry.isIntersecting);
    }, options);

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => observer.disconnect();
  }, [ref, options]);

  return isIntersecting;
}
```

### **31.2 Web Storage**
```jsx
function useSessionStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    return sessionStorage.getItem(key) || initialValue;
  });

  useEffect(() => {
    sessionStorage.setItem(key, value);
  }, [key, value]);

  return [value, setValue];
}
```

## **32. MICRO-FRONTENDS**

**Definition**: Split frontend into smaller, independently deployable pieces.

```jsx
// Host app loads remote components
const RemoteComponent = loadRemote('./remote/App');

function App() {
  return (
    <div>
      <Header />
      <RemoteComponent />
      <Footer />
    </div>
  );
}
```

## **33. PWA FEATURES**

### **33.1 Service Worker**
```javascript
// public/sw.js
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open('v1').then(cache => 
      cache.addAll(['/offline.html'])
    )
  );
});
```

### **33.2 App Manifest**
```json
// public/manifest.json
{
  "name": "My React App",
  "short_name": "ReactApp",
  "start_url": "/",
  "display": "standalone",
  "theme_color": "#000000",
  "background_color": "#ffffff"
}
```

## **34. INTERNATIONALIZATION (i18n)**

### **34.1 react-i18next**
```jsx
import { useTranslation } from 'react-i18next';

function MyComponent() {
  const { t, i18n } = useTranslation();
  
  return (
    <button onClick={() => i18n.changeLanguage('de')}>
      {t('welcome')} {/* "Welcome" or "Willkommen" */}
    </button>
  );
}
```

## **35. WEB VITAL METRICS**

| Metric | Definition | Good Threshold |
|--------|------------|----------------|
| **LCP** | Largest Contentful Paint | ≤ 2.5s |
| **FID** | First Input Delay | ≤ 100ms |
| **CLS** | Cumulative Layout Shift | ≤ 0.1 |
| **FCP** | First Contentful Paint | ≤ 1.8s |
| **TTFB** | Time to First Byte | ≤ 600ms |

```jsx
// Report Web Vitals
import { reportWebVitals } from './reportWebVitals';

reportWebVitals(console.log);
```

## **36. COMPLETE PRODUCTION APP TEMPLATE**

```jsx
// App.jsx - Production-ready structure
import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider } from './contexts/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import LoadingSpinner from './components/LoadingSpinner';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Login = lazy(() => import('./pages/Login'));

const queryClient = new QueryClient();

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <BrowserRouter>
              <Suspense fallback={<LoadingSpinner />}>
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
```

## **✅ CHECKLIST - NOTHING LEFT OUT**

- [x] **Core Concepts** (JSX, Virtual DOM, Reconciliation)
- [x] **All Components** (Functional, Class, Pure, Memo)
- [x] **All Hooks** (13 built-in hooks)
- [x] **All Lifecycle Methods**
- [x] **State Management** (useState, useReducer, Lifting)
- [x] **Context API** (createContext, Provider, Consumer)
- [x] **Advanced Patterns** (Render Props, HOC, Compound Components)
- [x] **Error Boundaries**
- [x] **Portals**
- [x] **Forms** (Controlled, Uncontrolled)
- [x] **Performance** (Memoization, Code Splitting)
- [x] **React 18 Features** (Concurrency, Transitions)
- [x] **Testing** (RTL, Jest)
- [x] **SSR/SSG** (Next.js)
- [x] **TypeScript**
- [x] **Styling** (CSS Modules, Styled Components, Tailwind)
- [x] **State Libraries** (Zustand, Redux)
- [x] **Routing** (React Router)
- [x] **Animations** (Framer Motion)
- [x] **Accessibility** (ARIA, Semantic HTML)
- [x] **PWA** (Service Workers, Manifest)
- [x] **i18n**
- [x] **Web Vitals**

**THIS IS 100% COMPLETE** - Every React topic covered with definitions + production code! 🎉
```

<!-- examples:start -->
## More examples & practice

This reference gives a definition and a tiny snippet for each topic. These examples show the topics in situations where they matter: `React.memo` with `useCallback`, `useDeferredValue`, a typed `useLocalStorage`, a portal modal, keys with reordering, and Zustand selectors. Practice also corrects the "event pooling" section, which is out of date.

### Example 1 — `React.memo` only helps if the props stay the same
The reference says `useCallback` is for "function props to memoized children". Here is why. A new function is created on every render, so a memoized child still re-renders unless the function is stable.
```tsx
import { memo, useCallback, useState } from "react";

const Row = memo(function Row({ label, onSelect }: { label: string; onSelect: (l: string) => void }) {
  console.log("render Row", label);
  return <li><button onClick={() => onSelect(label)}>{label}</button></li>;
});

export function List() {
  const [count, setCount] = useState(0);
  const [selected, setSelected] = useState("none");

  // Without useCallback this would be a new function each render and break memo
  const handleSelect = useCallback((label: string) => setSelected(label), []);

  return (
    <>
      <button onClick={() => setCount(c => c + 1)}>Clicked {count}</button>
      <p>Selected: {selected}</p>
      <ul>
        <Row label="Apples" onSelect={handleSelect} />
        <Row label="Pears" onSelect={handleSelect} />
      </ul>
    </>
  );
}
```
```text
First render:                    render Row Apples / render Row Pears
Click "Clicked" 3 times:         (nothing logged: rows are skipped)
Replace handleSelect with an inline arrow function and click again:
                                 render Row Apples / render Row Pears on EVERY click
```
> [!TIP]
> Do not wrap everything in `memo` and `useCallback`. Measure first with the React DevTools Profiler. These tools help when a child is expensive to render or the list is long.

**Why it matters:** `memo` compares props with `===`. A function or object created inline is never equal to the previous one.

### Example 2 — Keep typing smooth while filtering a large list with `useDeferredValue`
Typing in the box updates immediately, while the heavy list is allowed to lag behind and is rendered at a lower priority.
```tsx
import { memo, useDeferredValue, useMemo, useState } from "react";

const allItems = Array.from({ length: 20000 }, (_, i) => `Item ${i + 1}`);

const Results = memo(function Results({ query }: { query: string }) {
  const matches = useMemo(
    () => allItems.filter(x => x.toLowerCase().includes(query.toLowerCase())).slice(0, 500),
    [query]
  );
  return <ul>{matches.map(m => <li key={m}>{m}</li>)}</ul>;
});

export function SearchPage() {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);      // lags behind while React is busy
  const stale = query !== deferredQuery;

  return (
    <>
      <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Filter..." />
      <div style={{ opacity: stale ? 0.5 : 1 }}>
        <Results query={deferredQuery} />
      </div>
    </>
  );
}
```
```text
Type "item 19" quickly:
  the input shows every character at once
  the list is dimmed (stale) while it recalculates, then shows the new matches
```
**Why it matters:** `useDeferredValue` suits a value you receive, and `useTransition` suits a state update you control. Both keep urgent updates (typing) ahead of non-urgent ones (a big list).

### Example 3 — A typed `useLocalStorage<T>` hook
The reference leaves the TypeScript version empty, and the JavaScript version breaks with `setValue(prev => prev + 1)` because it stores the function itself. This version supports updater functions and stays in sync across browser tabs.
```tsx
import { useCallback, useEffect, useState } from "react";

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw !== null ? (JSON.parse(raw) as T) : initialValue;
    } catch {
      return initialValue;
    }
  });

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue(prev => {
        const resolved = next instanceof Function ? next(prev) : next;
        try {
          window.localStorage.setItem(key, JSON.stringify(resolved));
        } catch {
          /* storage full or blocked: keep working in memory */
        }
        return resolved;
      });
    },
    [key]
  );

  // Another tab changed the same key
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === key && e.newValue !== null) setValue(JSON.parse(e.newValue) as T);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key]);

  return [value, set] as const;
}

// Usage
function Counter() {
  const [count, setCount] = useLocalStorage<number>("count", 0);
  return <button onClick={() => setCount(c => c + 1)}>Clicked {count} times</button>;
}
```
```text
Click 3 times      -> "Clicked 3 times", localStorage count = "3"
Reload the page    -> "Clicked 3 times"
Click in tab 2     -> tab 1 updates too through the storage event
```
**Why it matters:** Returning `as const` gives the tuple type `[T, setter]`, so callers get the right types, just like `useState`.

### Example 4 — An accessible modal with a portal
The reference's `Modal` renders into `document.body`, but it can not be closed with Escape and does not tell screen readers it is a dialog.
```tsx
import { ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";

type ModalProps = { open: boolean; title: string; onClose: () => void; children: ReactNode };

export function Modal({ open, title, onClose, children }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";                 // stop the page scrolling behind
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="modal"
        onClick={e => e.stopPropagation()}                   // clicks inside do not close it
      >
        <h2>{title}</h2>
        {children}
        <button onClick={onClose}>Close</button>
      </div>
    </div>,
    document.body
  );
}
```
```text
Open the modal   -> rendered as a direct child of <body>, page scroll locked
Press Escape     -> onClose() runs, listener removed, scroll restored
Click the dark overlay -> closes; click inside the dialog -> stays open
```
**Why it matters:** A portal escapes parent CSS such as `overflow: hidden` or `z-index` stacking, but events still bubble through the React tree, which is why `stopPropagation` is needed.

### Example 5 — Why `key={index}` breaks lists that reorder
The reference marks index keys as bad. Here is the bug you actually see: typed text stays in its position instead of moving with its row.
```tsx
import { useState } from "react";

type Task = { id: number; title: string };

function TaskRow({ task }: { task: Task }) {
  const [note, setNote] = useState("");                      // state belongs to this row
  return (
    <li>
      {task.title}: <input value={note} onChange={e => setNote(e.target.value)} />
    </li>
  );
}

export function Tasks() {
  const [tasks, setTasks] = useState<Task[]>([
    { id: 1, title: "Write report" },
    { id: 2, title: "Review PR" },
  ]);

  const reverse = () => setTasks(t => [...t].reverse());

  return (
    <>
      <button onClick={reverse}>Reverse</button>
      <ul>
        {/* BUG: key={index}. FIX: key={task.id} */}
        {tasks.map((task, index) => <TaskRow key={index} task={task} />)}
      </ul>
    </>
  );
}
```
```text
Type "urgent" in the "Write report" input, then click Reverse.

key={index}:  "Review PR: [urgent]"    <- the note stays in the first row, now on the wrong task
              "Write report: [      ]"
key={task.id}: "Review PR: [      ]"
               "Write report: [urgent]"  <- state moves with its task
```
**Why it matters:** React uses the key to decide which component instance belongs to which item. With indexes, instance 0 is always "the first row", whatever it now shows.

### Example 6 — Zustand with selectors, so components re-render only when their data changes
The reference's Zustand example reads the whole store, so every component re-renders on any change. In TypeScript, use the curried `create<State>()` and select only what you need.
```tsx
import { create } from "zustand";

type CounterState = {
  count: number;
  step: number;
  increment: () => void;
  setStep: (step: number) => void;
};

export const useCounterStore = create<CounterState>()(set => ({
  count: 0,
  step: 1,
  increment: () => set(s => ({ count: s.count + s.step })),
  setStep: step => set({ step }),
}));

function CountDisplay() {
  const count = useCounterStore(s => s.count);         // re-renders only when count changes
  console.log("render CountDisplay");
  return <span>{count}</span>;
}

function StepPicker() {
  const step = useCounterStore(s => s.step);
  const setStep = useCounterStore(s => s.setStep);
  return <input type="number" value={step} onChange={e => setStep(Number(e.target.value))} />;
}

function IncrementButton() {
  const increment = useCounterStore(s => s.increment);  // functions never change, so no re-render
  return <button onClick={increment}>+</button>;
}
```
```text
Click "+" twice            -> CountDisplay renders (count 2); StepPicker does not
Change step to 5, click +  -> count becomes 7; CountDisplay re-renders only because count changed
```
**Why it matters:** The same idea explains why a big React Context re-renders all consumers while a selector-based store does not.

### Practice
1. The reference says event objects are pooled and `e.target.value` is `undefined` inside `setTimeout`. Is that still true?
   **Answer:** No. Event pooling was removed in React 17, so `e.target.value` still works after a delay. What does reset after the handler finishes is `e.currentTarget` (it becomes `null`), so read it into a variable first: `const el = e.currentTarget;`.
2. When should you use `useRef` instead of `useState` for a counter?
   **Answer:** When changing the value should not cause a re-render, for example counting renders or storing a timer id: `const renders = useRef(0); renders.current++;`.
3. Wrap a component so it only re-renders when its `value` prop changes.
   **Answer:** `const Price = React.memo(function Price({ value }: { value: number }) { return <span>{value}</span>; });`
<!-- examples:end -->
