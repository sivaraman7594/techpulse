<!-- part: Real-Time Scenarios & Challenges -->
# React Scenario Set 32 — 100 Scenarios on Advanced Hooks, Router v6, TypeScript & Testing
> From your notes · React · updated 17 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> 100 scenarios on React 18+ hooks, architecture patterns, React Router v6+, forms, TypeScript, testing, real-time integrations and performance. Key idea: concurrent features (`useDeferredValue`, `useTransition`) keep the UI responsive by marking work as low priority.

```mermaid
flowchart LR
    Q["Set 32"] --> A["1 React 18 hooks Q1-20"]
    Q --> B["2 Architecture Q21-35"]
    Q --> C["3 Router v6 Q36-45"]
    Q --> D["4 Forms Q46-60"]
    Q --> E["5 TypeScript Q61-75"]
    Q --> F["6 Testing Q76-85"]
    Q --> G["7 Real-time Q86-95"]
    Q --> H["8 Performance Q96-100"]
```

```mermaid
flowchart TD
    K["Keystroke"] --> U["Urgent: input value updates"]
    K --> L["Low priority: deferred list filter"]
    U --> P1["Paint input immediately"]
    L --> P2["Render list when idle"]
```

### Key points
- **useDeferredValue** defers a value so expensive derived UI lags behind input.
- **useTransition** marks a state update as non-urgent and exposes `isPending`.
- **useId** creates ids that match between server and client rendering.
- **Patterns:** custom hooks, compound components, render props, container/presentational split.
- **Router v6+:** nested routes, `Outlet`, loaders and actions in data routers.
- **Forms:** React Hook Form with schema validation.
- **TypeScript:** type props, generics for reusable components, typed hooks.
- **Testing:** query by role, simulate users with `user-event`, mock the network.

### Quick example
```tsx
const [query, setQuery] = useState("");
const deferred = useDeferredValue(query);
const rows = useMemo(() => filterHeavy(items, deferred), [items, deferred]);
// typing stays instant; rows update after the browser has spare time
```

> [!TIP]
> Distinguish debounce (delays the work) from `useDeferredValue` (does the work but at lower priority).
<!-- visual:end -->

Here is the second set of 100 scenario-based React questions and answers, focusing on advanced hooks, architecture patterns, performance optimization, React Router v6+, Forms, TypeScript integration, and modern testing strategies.

---

### Section 1: React 18+ & Advanced Hooks (Q1-Q20)

**1. Scenario: You have a search input that filters a list of 10,000 items. Typing feels laggy. How do you fix this using React 18 features?**
**Answer:** Use `useDeferredValue`. It allows the input to update immediately (high priority) while deferring the expensive list filtering (low priority) until the browser is idle.
**Code:**
```javascript
const [query, setQuery] = useState('');
const deferredQuery = useDeferredValue(query);

const filteredList = useMemo(() => {
  return heavyFiltering(items, deferredQuery);
}, [deferredQuery]);

// Input updates query immediately, list updates deferred
<input onChange={(e) => setQuery(e.target.value)} />
```

**2. Scenario: You need to update a progress bar inside a heavy loop, but the UI freezes until the loop finishes.**
**Answer:** Use `useTransition` to mark the heavy update as non-urgent, allowing the UI to remain responsive.
**Code:**
```javascript
const [isPending, startTransition] = useTransition();

const handleClick = () => {
  startTransition(() => {
    // This state update is marked as low priority
    processLargeData();
  });
};
```

**3. Scenario: Generating unique IDs for accessibility attributes (`id="header"`) that must match server-side rendering (SSR).**
**Answer:** Use the `useId` hook. It generates stable unique IDs that are consistent between server and client, avoiding hydration mismatches.
**Code:**
```javascript
const id = useId();
return (
  <>
    <label htmlFor={id}>Email</label>
    <input id={id} type="email" />
  </>
);
```

**4. Scenario: You need to use a non-React store (e.g., a global variable or `window.innerWidth`) and have React components re-render when it changes.**
**Answer:** Use `useSyncExternalStore`. It creates a binding between React and the external store.
**Code:**
```javascript
const useWindowSize = () => {
  return useSyncExternalStore(
    (callback) => window.addEventListener('resize', callback), // Subscribe
    () => window.innerWidth, // Get snapshot
    () => 0 // Server snapshot
  );
};
```

**5. Scenario: A CSS-in-JS library needs to inject styles into the DOM *before* the component reads layout, to avoid flickering.**
**Answer:** Use `useInsertionEffect`. It runs before all DOM mutations, specifically designed for CSS-in-JS libraries.
**Code:**
```javascript
useInsertionEffect(() => {
  // Inject <style> tags here synchronously
  const style = document.createElement('style');
  style.textContent = '.my-class { color: red; }';
  document.head.appendChild(style);
}, []);
```

**6. Scenario: You want to run code only when a specific prop changes, but `useEffect` runs on mount too.**
**Answer:** Use a `useRef` to track the initial render.
**Code:**
```javascript
const isFirstRender = useRef(true);

useEffect(() => {
  if (isFirstRender.current) {
    isFirstRender.current = false;
    return;
  }
  console.log('Prop changed:', someProp);
}, [someProp]);
```

**7. Scenario: Implementing a `usePrevious` hook to compare current vs old props.**
**Code:**
```javascript
const usePrevious = (value) => {
  const ref = useRef();
  useEffect(() => {
    ref.current = value;
  }, [value]); // Runs after render, capturing the value
  return ref.current;
};
```

**8. Scenario: You need to throttle a function (e.g., window scroll handler) inside a component.**
**Answer:** Create a custom hook with `useRef` and `useEffect` cleanup.
**Code:**
```javascript
const useThrottle = (callback, delay) => {
  const lastRun = useRef(Date.now());
  
  return useCallback((...args) => {
    const now = Date.now();
    if (now - lastRun.current >= delay) {
      callback(...args);
      lastRun.current = now;
    }
  }, [callback, delay]);
};
```

**9. Scenario: Managing a complex form with deeply nested state.**
**Answer:** Use `useReducer` instead of multiple `useState` hooks. It centralizes logic.
**Code:**
```javascript
const initialState = { name: '', address: { city: '', zip: '' } };
const formReducer = (state, action) => {
  switch (action.type) {
    case 'SET_FIELD':
      return { ...state, [action.field]: action.value };
    default: return state;
  }
};
const [state, dispatch] = useReducer(formReducer, initialState);
```

**10. Scenario: Why does `useState` return a function for updates?**
**Answer:** Functional updates ensure you are working with the most current state, especially useful when multiple updates happen in the same event loop (e.g., incrementing a counter 3 times).
**Code:**
```javascript
// Bad: Might batch incorrectly
setCount(count + 1);
// Good: Uses latest state
setCount(prev => prev + 1);
```

**11. Scenario: Detecting clicks outside of a modal component to close it.**
**Answer:** Create a `useClickOutside` hook using `useRef` and `addEventListener`.
**Code:**
```javascript
const useClickOutside = (ref, handler) => {
  useEffect(() => {
    const listener = (e) => {
      if (!ref.current || ref.current.contains(e.target)) return;
      handler();
    };
    document.addEventListener('mousedown', listener);
    return () => document.removeEventListener('mousedown', listener);
  }, [ref, handler]);
};
```

**12. Scenario: You need to measure the dimensions of a DOM element after it renders.**
**Answer:** Use `useLayoutEffect`. It runs synchronously after all DOM mutations but before the browser paints, preventing visual flicker.
**Code:**
```javascript
const boxRef = useRef();
useLayoutEffect(() => {
  if (boxRef.current) {
    console.log(boxRef.current.getBoundingClientRect().width);
  }
}, []);
```

**13. Scenario: Creating a `useFetch` hook that cancels the request if the component unmounts or URL changes.**
**Code:**
```javascript
const useFetch = (url) => {
  const [data, setData] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then(res => res.json())
      .then(setData)
      .catch(err => { if (err.name !== 'AbortError') throw err; });
    return () => controller.abort();
  }, [url]);
  return data;
};
```

**14. Scenario: Implementing a `useDebounce` hook.**
**Code:**
```javascript
const useDebounce = (value, delay) => {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debouncedValue;
};
```

**15. Scenario: Sharing logic between two components without inheritance.**
**Answer:** Use Custom Hooks. It allows extracting stateful logic into a reusable function.

**16. Scenario: Managing a timer (setInterval) that pauses when the tab is inactive.**
**Answer:** Listen to the `visibilitychange` event and clear/set the interval accordingly.
**Code:**
```javascript
useEffect(() => {
  const handleVisibility = () => {
    if (document.hidden) clearInterval(timerRef.current);
    else timerRef.current = setInterval(tick, 1000);
  };
  document.addEventListener('visibilitychange', handleVisibility);
  // cleanup
}, []);
```

**17. Scenario: Implementing an undo/redo feature.**
**Answer:** Use `useReducer` with a `past`, `present`, and `future` state array.

**18. Scenario: Persisting state to `localStorage` synchronously.**
**Answer:** Use `useSyncExternalStore` or a wrapper hook that reads/writes `localStorage` inside `useState` initialization.
**Code:**
```javascript
const useLocalStorage = (key, initialValue) => {
  const [value, setValue] = useState(() => {
    const saved = localStorage.getItem(key);
    return saved !== null ? JSON.parse(saved) : initialValue;
  });
  // Effect to save updates
};
```

**19. Scenario: How to force a re-render functionally?**
**Answer:** Use a dummy state or reducer. `const [, forceUpdate] = useReducer(x => x + 1, 0);`

**20. Scenario: Why avoid inline function creation in render?**
**Answer:** It creates a new function reference on every render. If passed to a child component wrapped in `React.memo`, it breaks memoization. Solution: `useCallback`.

---

### Section 2: Architecture & Design Patterns (Q21-Q35)

**21. Scenario: Building a Tabs component where the parent defines the tabs and the children define the content.**
**Answer:** Use the **Compound Components** pattern.
**Code:**
```javascript
const Tabs = ({ children }) => {
  const [active, setActive] = useState(0);
  return (
    <TabsContext.Provider value={{ active, setActive }}>
      {children}
    </TabsContext.Provider>
  );
};
Tabs.Panel = ({ index, children }) => {
  const { active } = useTabsContext();
  return active === index ? children : null;
};
```

**22. Scenario: You need a flexible List component that allows the parent to control the rendering of each item.**
**Answer:** Use the **Render Props** pattern.
**Code:**
```javascript
const List = ({ items, renderItem }) => {
  return items.map((item) => renderItem(item));
};
// Usage: <List items={data} renderItem={(item) => <div>{item.name}</div>} />
```

**23. Scenario: A generic `Button` component that must support all standard HTML button props plus custom ones.**
**Answer:** Use Component Composition or generic types in TypeScript to extend native props.
**Code:**
```javascript
// TypeScript
type ButtonProps = React.ComponentProps<'button'> & { variant?: 'primary' };
```

**24. Scenario: Implementing an Error Boundary to catch JS errors in the tree.**
**Code:**
```javascript
class ErrorBoundary extends React.Component {
  state = { hasError: false };
  static getDerivedStateFromError(error) {
    return { hasError: true };
  }
  componentDidCatch(error, info) { logError(error); }
  render() {
    if (this.state.hasError) return <h1>Something went wrong.</h1>;
    return this.props.children;
  }
}
```

**25. Scenario: Controlling a component's state from the outside (Parent) but allowing internal state if not provided (Controlled vs Uncontrolled).**
**Answer:** Use the **Control Props** pattern.
**Code:**
```javascript
const Input = ({ value: propValue, onChange, defaultValue }) => {
  const [internalValue, setInternal] = useState(defaultValue);
  const isControlled = propValue !== undefined;
  const value = isControlled ? propValue : internalValue;
  
  const handleChange = (e) => {
    if (!isControlled) setInternal(e.target.value);
    onChange?.(e.target.value);
  };
  // ...
};
```

**26. Scenario: Providing a dependency injection mechanism for services (e.g., API service) for easier testing.**
**Answer:** Create a Context for the service and a Provider that injects the implementation.
**Code:**
```javascript
const ServiceContext = createContext();
const useService = () => useContext(ServiceContext);

// In test: <ServiceProvider value={mockService}> ...
```

**27. Scenario: A component is getting too large. How to split logic from UI?**
**Answer:** Container/Presentational Pattern.
*   **Container:** Handles data fetching, logic, state (Hooks).
*   **Presentational:** Receives props and renders UI.

**28. Scenario: Implementing a Layout system (Sidebar + Main) that adapts to routes.**
**Answer:** Create a Layout component with `<Outlet />` (React Router).
**Code:**
```javascript
const MainLayout = () => (
  <div className="flex">
    <Sidebar />
    <main><Outlet /></main>
  </div>
);
// Route definition
<Route element={<MainLayout />}>
  <Route path="/dashboard" element={<Dashboard />} />
</Route>
```

**29. Scenario: Implementing a "State Reducer" pattern to invert control (allowing users to modify internal reducer logic).**
**Answer:** Accept a `reducer` prop in the hook/component, allowing the user to override internal state transitions.

**30. Scenario: Organizing folder structure for scalability.**
**Answer:** Feature-based structure (`features/Auth/`, `features/Dashboard/`) vs Type-based (`components/`, `hooks/`). Feature-based is preferred for large apps.

**31. Scenario: When to use `React.forwardRef`?**
**Answer:** When building reusable UI libraries (e.g., custom Inputs) where you want the parent to be able to access the underlying DOM node `ref`.

**32. Scenario: Hiding implementation details using the Facade pattern.**
**Answer:** Export a single object or component that simplifies usage, hiding the complexity of multiple sub-components or hooks.

**33. Scenario: Handling deep prop drilling without Context.**
**Answer:** Use Component Composition. Pass components as props (e.g., `<Layout left={<Sidebar />} right={<Content />} />`) or use the "slots" pattern.

**34. Scenario: Preventing multiple instances of a component (Singleton pattern).**
**Answer:** Use a global state manager or a wrapper component that tracks active instances via a ref or context.

**35. Scenario: Creating a Plugin architecture for a UI library.**
**Answer:** Use a Registry Context where plugins register themselves on mount, and the main app iterates over them.

---

### Section 3: React Router v6+ & Navigation (Q36-Q45)

**36. Scenario: Fetching data *before* rendering a route (blocking navigation).**
**Answer:** Use Router `loaders` (React Router v6.4+) and `useLoaderData`.
**Code:**
```javascript
const router = createBrowserRouter([
  {
    path: "/user/:id",
    element: <User />,
    loader: async ({ params }) => {
      return fetch(`/api/users/${params.id}`);
    },
  },
]);
// In Component
const user = useLoaderData();
```

**37. Scenario: Performing a mutation (delete) and automatically reloading the data.**
**Answer:** Use Router `actions` and `useRevalidator`.
**Code:**
```javascript
// Route definition
action: async ({ request }) => {
  const formData = await request.formData();
  return updateData(formData);
},
// Component
const revalidator = useRevalidator();
<form onSubmit={() => revalidator.revalidate()}>
```

**38. Scenario: Handling 404 (Not Found) routes.**
**Code:**
```javascript
<Route path="*" element={<NotFound />} />
```

**39. Scenario: Protecting routes based on user roles.**
**Answer:** Create a wrapper component that checks permissions and returns `<Navigate to="/unauthorized" />` if failed.

**40. Scenario: Passing state via navigation without showing it in the URL.**
**Code:**
```javascript
navigate('/confirm', { state: { from: 'checkout' } });
// Receiving
const location = useLocation();
console.log(location.state?.from);
```

**41. Scenario: Implementing "Prompt" to prevent navigation with unsaved changes.**
**Answer:** Use `useBlocker` (React Router v6).
**Code:**
```javascript
const blocker = useBlocker(
  ({ currentLocation, nextLocation }) => 
    !isSaved && currentLocation.pathname !== nextLocation.pathname
);
if (blocker.state === "blocked") return <ConfirmDialog />;
```

**42. Scenario: Reading and setting Query Parameters (e.g., `?page=2&sort=desc`).**
**Code:**
```javascript
const [searchParams, setSearchParams] = useSearchParams();
searchParams.get("page"); // "2"
setSearchParams({ page: 3 }); // Updates URL
```

**43. Scenario: Rendering multiple components for a single route (Sidebar + Detail).**
**Answer:** Define child routes or use the `<Outlet context={...} />` to share data between siblings rendered in the outlet.

**44. Scenario: Handling Error responses (500, 401) within loaders.**
**Answer:** Throw a `Response` object or custom error, and define an `errorElement` in the route config.
**Code:**
```javascript
// Route config
errorElement: <ErrorBoundary />,
// Loader
if (!data) throw new Response("Not Found", { status: 404 });
```

**45. Scenario: Programmatic navigation inside an event handler.**
**Code:**
```javascript
const navigate = useNavigate();
const handleClick = () => navigate('/home');
```

---

### Section 4: Forms & User Input (Q46-Q60)

**46. Scenario: Form performance is slow due to re-rendering on every keystroke.**
**Answer:** Use React Hook Form. It isolates input state from component state, reducing re-renders.

**47. Scenario: Validating a password match (Confirm Password) field.**
**Answer:** Use a schema validation library like Zod or Yup with React Hook Form.
**Code:**
```javascript
const schema = z.object({
  password: z.string(),
  confirmPassword: z.string()
}).refine((data) => data.password === data.confirmPassword);
```

**48. Scenario: Handling an array of inputs (Dynamic Fields).**
**Answer:** Use `useFieldArray` from React Hook Form.
**Code:**
```javascript
const { fields, append, remove } = useFieldArray({ control, name: "users" });
```

**49. Scenario: Integrating a complex 3rd party input (e.g., DatePicker) with React Hook Form.**
**Answer:** Use the `<Controller />` component to bridge the controlled input to the form library.
**Code:**
```javascript
<Controller
  control={control}
  name="date"
  render={({ field }) => <DatePicker onChange={field.onChange} selected={field.value} />}
/>
```

**50. Scenario: Implementing "Dirty Check" (is form changed?).**
**Answer:** Use `formState.isDirty` provided by React Hook Form.

**51. Scenario: Multi-step wizard form.**
**Answer:** Store data in a global context or state at the top level, or use the state of a parent component, validating each step individually before moving to the next.

**52. Scenario: Handling file uploads in forms.**
**Answer:** Handle the `onChange` event, extract `e.target.files[0]`, and store it in state or append it to a `FormData` object.

**53. Scenario: Real-time validation vs On-blur validation.**
**Answer:** Configure validation mode in React Hook Form: `useForm({ mode: 'onBlur' })` or `mode: 'onChange'`.

**54. Scenario: Submitting a form to an API.**
**Code:**
```javascript
const onSubmit = (data) => {
  const formData = new FormData();
  for (const key in data) formData.append(key, data[key]);
  axios.post('/upload', formData);
};
```

**55. Scenario: Accessibility for input errors.**
**Answer:** Use `aria-invalid="true"` and `aria-describedby="error-id"` on the input, linking it to the error message element.

**56. Scenario: Formatting currency inputs as user types.**
**Answer:** Use a library like `react-number-format` or `Cleave.js` inside a Controller.

**57. Scenario: Debouncing validation (e.g., checking username availability).**
**Answer:** Use `react-hook-form`'s `trigger` method inside a debounced `useEffect` or a custom async validation rule.

**58. Scenario: Resetting form after submit.**
**Answer:** Call `reset()` in the `onSubmit` handler.

**59. Scenario: Handling Copy/Paste disabled inputs.**
**Answer:** Add `onPaste={(e) => e.preventDefault()}` attribute.

**60. Scenario: Sanitizing input before submission.**
**Answer:** Strip HTML tags or dangerous characters using a library like `DOMPurify` inside the `onSubmit` handler.

---

### Section 5: TypeScript & React (Q61-Q75)

**61. Scenario: Typing a reusable Button component's props.**
**Code:**
```typescript
type ButtonProps = React.ComponentProps<'button'> & {
  variant?: 'primary' | 'secondary';
};
```

**62. Scenario: Typing a generic custom hook (e.g., `useLocalStorage`).**
**Code:**
```typescript
const useLocalStorage = <T,>(key: string, initialValue: T): [T, (v: T) => void] => {
  // ...
};
```

**63. Scenario: Typing `useRef` for a DOM element.**
**Code:**
```typescript
const inputRef = useRef<HTMLInputElement>(null);
// Access: inputRef.current?.focus();
```

**64. Scenario: Typing `useReducer` actions using Discriminated Unions.**
**Code:**
```typescript
type Action =
  | { type: 'FETCH_START' }
  | { type: 'FETCH_SUCCESS'; payload: Data }
  | { type: 'FETCH_ERROR'; error: string };
```

**65. Scenario: Typing a component that accepts children.**
**Answer:** Use `React.PropsWithChildren` or include `children: React.ReactNode` in props.

**66. Scenario: Typing an `onChange` handler.**
**Code:**
```typescript
const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  console.log(e.target.value);
};
```

**67. Scenario: Typing a `forwardRef` component.**
**Code:**
```typescript
const MyInput = forwardRef<HTMLInputElement, MyInputProps>((props, ref) => {
  return <input ref={ref} {...props} />;
});
```

**68. Scenario: Extracting the type of props from an existing component.**
**Code:**
```typescript
type MyComponentProps = React.ComponentProps<typeof MyComponent>;
```

**69. Scenario: Handling `event` types for forms.**
**Answer:** `React.FormEvent<HTMLFormElement>` for the submit event.

**70. Scenario: Typing a Render Prop.**
**Code:**
```typescript
type Props = {
  renderItem: (item: Item) => React.ReactNode;
};
```

**71. Scenario: Strict null checks in state.**
**Code:**
```typescript
const [user, setUser] = useState<User | null>(null);
// Checks required: user?.name
```

**72. Scenario: Typing Context.**
**Code:**
```typescript
type AuthContextType = { user: User | null; login: (u: string) => void };
const AuthContext = createContext<AuthContextType | undefined>(undefined);
// Hook with safety check
const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside Provider");
  return ctx;
};
```

**73. Scenario: Typing `useEffect` dependencies.**
**Answer:** TypeScript infers this automatically based on variables used in the effect scope.

**74. Scenario: Utility types for Props.**
**Answer:** Use `Pick<AllProps, 'id' | 'name'>` or `Omit<AllProps, 'onClick'>` to create variations of prop types.

**75. Scenario: Typing an asynchronous function in props.**
**Code:**
```typescript
type Props = {
  onSubmit: (data: FormData) => Promise<void>;
};
```

---

### Section 6: Testing & Debugging (Q76-Q85)

**76. Scenario: Testing component interaction (Button click).**
**Answer:** Use React Testing Library (`fireEvent` or `userEvent`).
**Code:**
```javascript
render(<Button />);
await userEvent.click(screen.getByRole('button'));
expect(screen.getByText('Clicked')).toBeInTheDocument();
```

**77. Scenario: Testing a component that relies on Context.**
**Answer:** Wrap the render in the Provider.
**Code:**
```javascript
render(<MyComponent />, { wrapper: MyContextProvider });
```

**78. Scenario: Mocking an API call in a test.**
**Answer:** Use `jest.mock` on the service module.
**Code:**
```javascript
jest.mock('../api', () => ({
  fetchData: jest.fn(() => Promise.resolve({ data: 'mock' }))
}));
```

**79. Scenario: Testing asynchronous state updates.**
**Answer:** Use `waitFor` or `findBy` queries.
**Code:**
```javascript
// findBy waits for appearance
expect(await screen.findByText('Loaded')).toBeInTheDocument();
```

**80. Scenario: Debugging "Not wrapped in act()" warning.**
**Answer:** Ensure all pending state updates and promises resolve before test ends. Use `act()` manually if necessary, but `findBy` usually handles this.

**81. Scenario: Testing accessibility.**
**Answer:** Use `jest-axe`.
**Code:**
```javascript
const { container } = render(<App />);
const results = await axe(container);
expect(results).toHaveNoViolations();
```

**82. Scenario: Snapshot testing.**
**Answer:** `expect(container).toMatchSnapshot();` Be careful, snapshots can become stale if not reviewed.

**83. Scenario: Mocking the `window` object.**
**Code:**
```javascript
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
  })),
});
```

**84. Scenario: Testing React Router.**
**Answer:** Use `MemoryRouter` and `RouterProvider` in tests.
**Code:**
```javascript
render(<MemoryRouter initialEntries={['/home']}>...</MemoryRouter>);
```

**85. Scenario: Determining code coverage.**
**Answer:** Run `jest --coverage`. Aim for >80% on critical logic.

---

### Section 7: Real-time, WebSockets & Integrations (Q86-Q95)

**86. Scenario: Implementing a real-time notification system.**
**Answer:** Initialize a WebSocket connection in a `useEffect` and store messages in state.
**Code:**
```javascript
useEffect(() => {
  const ws = new WebSocket('ws://site.com/notifications');
  ws.onmessage = (event) => setNotifications(prev => [...prev, event.data]);
  return () => ws.close();
}, []);
```

**87. Scenario: Handling WebSocket reconnection.**
**Answer:** Listen for `onclose` event and use a `setTimeout` to re-initialize the connection logic.

**88. Scenario: Integrating a charting library (Chart.js/D3) that modifies the DOM directly.**
**Answer:** Use `useRef` to get the canvas element, and `useEffect` to initialize the chart. Clean up the chart instance on unmount.

**89. Scenario: Printing a specific component, not the whole page.**
**Answer:** Open a new window, write the component's HTML content, and call `window.print()`.

**90. Scenario: Implementing "Drag and Drop" functionality.**
**Answer:** Use a library like `dnd-kit` or `react-beautiful-dnd`. For native: manage `onDragStart`, `onDragOver`, `onDrop` events.

**91. Scenario: Copying text to clipboard.**
**Code:**
```javascript
const copyToClipboard = (text) => navigator.clipboard.writeText(text);
```

**92. Scenario: Detecting user inactivity to pause WebSockets.**
**Answer:** Listen to document events (`mousemove`, `keydown`). If idle for X minutes, close WebSocket.

**93. Scenario: Optimistic UI updates with WebSockets.**
**Answer:** Update local state immediately when user performs action. Revert state if a "failure" message comes through the socket listener.

**94. Scenario: Integrating a third-party script (Google Maps).**
**Answer:** Use `react-helmet` to inject the `<script>` tag or create a custom hook that appends the script to `document.body` and resolves a promise `onload`.

**95. Scenario: Polling an API as a fallback for WebSockets.**
**Answer:** Check browser support. If no WebSockets, `setInterval(fetchData, 5000)`.

---

### Section 8: Performance & Scalability Deep Dive (Q96-Q100)

**96. Scenario: Analyzing why a component renders slowly.**
**Answer:** Use the React DevTools "Profiler". Record an interaction and check the "Ranked" chart to find the slowest components.

**97. Scenario: Bundle size is huge due to a heavy library (e.g., Moment.js).**
**Answer:** Replace it with a lighter library (date-fns, dayjs) or import locales dynamically: `import('moment/locale/fr')`.

**98. Scenario: Reducing initial load time.**
**Answer:** Use `React.lazy` for code splitting routes.
**Code:**
```javascript
const Home = React.lazy(() => import('./Home'));
// Wrap in <Suspense>
```

**99. Scenario: Handling memory leaks in long-running apps.**
**Answer:** Strict cleanup in `useEffect`. If a component subscribes to a global event or store, ensure the unsubscribe function is returned.

**100. Scenario: Preloading data for faster navigation.**
**Answer:** Prefetch data on `onMouseEnter` over a link.
**Code:**
```javascript
<Link
  to="/dashboard"
  onMouseEnter={() => queryClient.prefetchQuery('dashboard', fetchDashboard)}
>
```

<!-- examples:start -->
## More examples & practice

Several answers in this note are only one sentence: WebSocket reconnection, the state reducer pattern, the plugin registry, router actions and error handling, and loading third-party scripts. These examples turn them into complete TypeScript code.

### Example 1 — A WebSocket hook that reconnects with backoff (Q86, Q87)
The note says "use setTimeout on onclose". A real hook also needs growing delays, a stop on unmount, and no reconnect after an intentional close.
```tsx
import { useEffect, useRef, useState } from "react";

export function useWebSocket(url: string, onMessage: (data: string) => void) {
  const [connected, setConnected] = useState(false);
  const handlerRef = useRef(onMessage);
  handlerRef.current = onMessage; // always call the latest handler without reconnecting

  useEffect(() => {
    let ws: WebSocket | null = null;
    let retry = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;

    const connect = () => {
      ws = new WebSocket(url);
      ws.onopen = () => { retry = 0; setConnected(true); };
      ws.onmessage = (e) => handlerRef.current(String(e.data));
      ws.onclose = () => {
        setConnected(false);
        if (disposed) return; // closed by cleanup, do not retry
        const delay = Math.min(1000 * 2 ** retry++, 30_000); // 1s, 2s, 4s ... max 30s
        timer = setTimeout(connect, delay);
      };
    };

    connect();
    return () => {
      disposed = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, [url]);

  return connected;
}

// Usage
function Notifications() {
  const [items, setItems] = useState<string[]>([]);
  const online = useWebSocket("wss://example.com/notifications", (m) =>
    setItems((prev) => [...prev, m])
  );
  return <p>{online ? "Live" : "Reconnecting..."} ({items.length} messages)</p>;
}
```
```text
close -> wait 1s -> retry fails -> wait 2s -> retry ok -> retry counter reset to 0
```
**Why it matters:** Without a delay cap and a `disposed` flag you get either a reconnect storm or a socket that revives after the component is gone.

### Example 2 — The State Reducer pattern: let the caller change the rules (Q29)
A `useCounter` hook has its own reducer, but the caller can wrap it to block or change a transition. The default behaviour is exported so callers can reuse it.
```tsx
import { useReducer } from "react";

type State = { count: number };
type Action = { type: "inc" } | { type: "dec" } | { type: "reset" };
type Reducer = (state: State, action: Action) => State;

export const defaultReducer: Reducer = (state, action) => {
  switch (action.type) {
    case "inc": return { count: state.count + 1 };
    case "dec": return { count: state.count - 1 };
    case "reset": return { count: 0 };
  }
};

export function useCounter(reducer: Reducer = defaultReducer, initial = 0) {
  const [state, dispatch] = useReducer(reducer, { count: initial });
  return {
    count: state.count,
    inc: () => dispatch({ type: "inc" }),
    dec: () => dispatch({ type: "dec" }),
    reset: () => dispatch({ type: "reset" }),
  };
}

// Consumer: never go above 5. Define the reducer outside the component (stable identity).
const capped: Reducer = (state, action) => {
  const next = defaultReducer(state, action);
  return next.count > 5 ? state : next;
};

export function Limited() {
  const { count, inc } = useCounter(capped);
  return <button onClick={inc}>Count: {count}</button>;
}
```
```text
Clicks 1..5 -> Count: 1 ... Count: 5
Click 6     -> Count: 5 (blocked by the custom reducer)
```
**Why it matters:** Library authors do not need a new prop for every rule; the caller composes the default reducer.

### Example 3 — Router loader, action and error element together (Q36, Q37, Q44)
The note shows a loader and an action in separate fragments, and `useRevalidator`. With `<Form>` and an `action`, React Router re-runs the loaders for you.
```tsx
import {
  createBrowserRouter, Form, isRouteErrorResponse, redirect,
  RouterProvider, useLoaderData, useRouteError,
  type ActionFunctionArgs, type LoaderFunctionArgs,
} from "react-router-dom";

type User = { id: number; name: string };

async function userLoader({ params }: LoaderFunctionArgs): Promise<User> {
  const res = await fetch(`/api/users/${params.id}`);
  if (res.status === 404) throw new Response("User not found", { status: 404 });
  if (!res.ok) throw new Response("Server error", { status: res.status });
  return res.json();
}

async function userAction({ params }: ActionFunctionArgs) {
  await fetch(`/api/users/${params.id}`, { method: "DELETE" });
  return redirect("/users"); // loaders for /users run after the redirect
}

function UserPage() {
  const user = useLoaderData() as User;
  return (
    <>
      <h1>{user.name}</h1>
      <Form method="post" onSubmit={(e) => { if (!confirm("Delete?")) e.preventDefault(); }}>
        <button type="submit">Delete user</button>
      </Form>
    </>
  );
}

function RouteError() {
  const error = useRouteError();
  if (isRouteErrorResponse(error)) {
    return <h1>{error.status}: {error.data}</h1>;
  }
  return <h1>Unexpected error</h1>;
}

const router = createBrowserRouter([
  {
    path: "/users/:id",
    element: <UserPage />,
    loader: userLoader,
    action: userAction,
    errorElement: <RouteError />,
  },
]);

export default function App() { return <RouterProvider router={router} />; }
```
```text
GET /users/99 (API returns 404)  ->  "404: User not found"
```
**Why it matters:** Loading, mutation and error states live in the route config, so components contain no `useEffect` fetching.

### Example 4 — A plugin registry with Context (Q35)
Plugins register themselves on mount and the host renders whatever is registered. The registry is a Context holding a list and a `register` function that returns an unregister callback.
```tsx
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";

type Plugin = { id: string; title: string; render: () => ReactNode };
type Registry = { plugins: Plugin[]; register: (p: Plugin) => () => void };

const RegistryContext = createContext<Registry | null>(null);

export function PluginHost({ children }: { children: ReactNode }) {
  const [plugins, setPlugins] = useState<Plugin[]>([]);
  const register = useCallback((p: Plugin) => {
    setPlugins((prev) => [...prev.filter((x) => x.id !== p.id), p]);
    return () => setPlugins((prev) => prev.filter((x) => x.id !== p.id));
  }, []);
  return (
    <RegistryContext.Provider value={{ plugins, register }}>
      {children}
      <aside>
        {plugins.map((p) => (
          <section key={p.id}>
            <h3>{p.title}</h3>
            {p.render()}
          </section>
        ))}
      </aside>
    </RegistryContext.Provider>
  );
}

export function useRegisterPlugin(plugin: Plugin) {
  const ctx = useContext(RegistryContext);
  if (!ctx) throw new Error("useRegisterPlugin must be used inside <PluginHost>");
  const { register } = ctx;
  useEffect(() => register(plugin), [register, plugin]); // plugin must be a stable object
}

// A plugin is just a component that registers itself
const weather: Plugin = { id: "weather", title: "Weather", render: () => <p>21 C, sunny</p> };
export function WeatherPlugin() {
  useRegisterPlugin(weather);
  return null;
}
```
> [!TIP]
> Define the plugin object outside the component (or memoize it) so the effect does not re-register on each render.

### Example 5 — Load a third-party script once (Q94)
The note suggests a custom hook that appends a script and resolves on load. This one shares loads between components and reports status.
```tsx
import { useEffect, useState } from "react";

type Status = "loading" | "ready" | "error";

export function useScript(src: string): Status {
  const [status, setStatus] = useState<Status>(() =>
    document.querySelector(`script[src="${src}"]`)?.getAttribute("data-loaded") === "true"
      ? "ready"
      : "loading"
  );

  useEffect(() => {
    let script = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = src;
      script.async = true;
      document.body.appendChild(script);
    }
    const onLoad = () => { script!.setAttribute("data-loaded", "true"); setStatus("ready"); };
    const onError = () => setStatus("error");

    if (script.getAttribute("data-loaded") === "true") setStatus("ready");
    script.addEventListener("load", onLoad);
    script.addEventListener("error", onError);
    return () => {
      script!.removeEventListener("load", onLoad);
      script!.removeEventListener("error", onError);
    };
  }, [src]);

  return status;
}

// Usage
export function Map() {
  const status = useScript("https://maps.example.com/sdk.js");
  if (status === "loading") return <p>Loading map...</p>;
  if (status === "error") return <p>Map failed to load.</p>;
  return <div id="map" style={{ height: 300 }} />;
}
```
**Why it matters:** Two components can call the hook and the script is still added only once.

### Practice
1. In Example 1, why is `handlerRef` used instead of putting `onMessage` in the effect dependencies?
   **Answer:** If `onMessage` were a dependency, every render with a new function would close and reopen the socket. The ref keeps the connection stable and still calls the newest handler.
2. Change the capped reducer in Example 2 so it also blocks values below 0.
   **Answer:**
   ```tsx
   const bounded: Reducer = (state, action) => {
     const next = defaultReducer(state, action);
     return next.count < 0 || next.count > 5 ? state : next;
   };
   ```
3. Which hook gives a component a stable id for `htmlFor` that also matches on the server?
   **Answer:** `useId()`, for example `const id = useId(); <label htmlFor={id}>Email</label><input id={id} />`.
<!-- examples:end -->
