<!-- part: Interview Q&A -->
# React set 8 - State Logic: Impossible States vs. Finite State Machines, Parent-Child Control: Prop Drilling…
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Four topics: modeling state as a finite state machine, useImperativeHandle for parent-child control, dynamic styling with clsx or CVA, and dependency injection instead of hardcoded imports. Make impossible states unrepresentable.

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> loading: fetch
    loading --> success: resolved
    loading --> error: rejected
    error --> loading: retry
    success --> idle: reset
```

### Key points
- **Impossible states** - separate booleans (isLoading and isError) can both be true.
- **State machine** - a single status value allows only valid transitions.
- **useImperativeHandle** - exposes a small imperative API (focus, reset) through a ref.
- **CVA / clsx** - build class names from variants instead of string concatenation.
- **Dependency injection** - pass services via props or context so they can be swapped in tests.
- **Discriminated union** - TypeScript type that enforces the state shapes.

### Quick example
```ts
type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: string[] }
  | { status: "error"; message: string };

function reducer(s: State, a: { type: "fetch" | "ok" | "fail" }): State {
  if (a.type === "fetch") return { status: "loading" };
  if (a.type === "ok") return { status: "success", data: [] };
  return { status: "error", message: "failed" };
}
// Output: state is always exactly one of four valid shapes
```

> [!TIP]
> Replace multiple related booleans with one status field; interviewers like the phrase "make impossible states impossible".
<!-- visual:end -->

Here are four more advanced comparisons focusing on logic stability, component APIs, styling architecture, and robust state patterns.

---

### **25. State Logic: Impossible States vs. Finite State Machines**

**Basic (Multiple Booleans):**
You use several boolean flags like `isLoading`, `isError`, and `isSuccess`. This inevitably leads to "impossible states" (e.g., `isLoading` and `isError` are both true simultaneously), causing UI glitches.

**Advanced (Finite State Machines):**
You define exactly which states are allowed (Idle, Loading, Success, Error) and how to transition between them. The app can never be in an invalid state.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **State Definition** | Multiple independent booleans | Single string/enum state |
| **Bug Potential** | High (Invalid combinations) | Zero (Strict transitions) |
| **Logic Clarity** | Scattered if/else logic | Visualized flow chart logic |

**Simplification Code:**

```jsx
// --- BASIC: Boolean Explosion (Bug Prone) ---
const FetchData = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const fetch = async () => {
    setIsLoading(true); 
    setIsError(false);  // Must remember to reset others...
    
    try {
      const data = await api();
      setIsSuccess(true);
      setIsLoading(false);
    } catch {
      setIsError(true);
      setIsLoading(false);
      setIsSuccess(false);
    }
    // What happens if I forget one? UI breaks.
  };

  if (isLoading) return <Spinner />;
  if (isError) return <Error />;
  return <div>Content</div>;
};

// --- ADVANCED: State Machine (Predictable) ---
const FetchData = () => {
  // Only one state is possible at a time
  const [status, setStatus] = useState('idle'); // 'idle' | 'loading' | 'success' | 'error'

  const fetch = async () => {
    setStatus('loading');
    
    try {
      await api();
      setStatus('success');
    } catch {
      setStatus('error');
    }
  };

  // Clean switch logic
  switch (status) {
    case 'loading': return <Spinner />;
    case 'error': return <Error />;
    case 'success': return <Success />;
    default: return <button onClick={fetch}>Load</button>;
  }
};
```
**Why it simplifies:** You eliminate an entire category of bugs. You don't need to manage the relationship between variables; the state itself defines the reality of your UI.

---

### **26. Parent-Child Control: Prop Drilling vs. useImperativeHandle**

**Basic (Prop Drilling for Actions):**
A parent component needs to trigger a function inside a child (e.g., "Focus the input" or "Shake the animation"). You create a `ref`, pass it down, and the child exposes its internal DOM node.

**Advanced (useImperativeHandle):**
The child controls exactly what the parent sees. Instead of exposing the raw DOM node, the child exposes a specific set of functions (API), hiding the internal implementation details.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Exposure** | Entire DOM node exposed (Unsafe/Uncontrolled) | Specific methods exposed (Encapsulated) |
| **Coupling** | Parent relies on child's HTML structure | Parent relies on child's API |
| **Refactoring** | Hard (HTML changes break parent) | Easy (Internal logic stays hidden) |

**Simplification Code:**

```jsx
// --- BASIC: Exposing Everything (Unsafe) ---
const FancyInput = (props, ref) => {
  // Parent gets direct access to the <input> DOM node
  return <input ref={ref} className="fancy-border" />;
};

// Parent
const App = () => {
  const inputRef = useRef();
  return (
    <>
      <FancyInput ref={inputRef} />
      {/* Parent must know it's an input element to call focus() */}
      <button onClick={() => inputRef.current.focus()}>Focus</button>
    </>
  );
};

// --- ADVANCED: Encapsulated Handle (Safe) ---
const FancyInput = (props, ref) => {
  const internalRef = useRef();

  // Define exactly what the parent can do
  useImperativeHandle(ref, () => ({
    // Parent can ONLY call focus, they can't access 'value' or 'style'
    focus: () => {
      internalRef.current.focus();
    },
    // Maybe add a custom method that isn't native to DOM
    clear: () => {
      internalRef.current.value = '';
    }
  }));

  return <input ref={internalRef} className="fancy-border" />;
};

// Parent
const App = () => {
  const inputRef = useRef();
  return (
    <>
      <FancyInput ref={inputRef} />
      {/* The button doesn't know or care that it's an input element */}
      <button onClick={() => inputRef.current.focus()}>Focus</button>
      <button onClick={() => inputRef.current.clear()}>Clear</button>
    </>
  );
};
```
**Why it simplifies:** It allows you to change the child's internal structure (e.g., changing `<input>` to a `<div contenteditable>`) without breaking the parent component, as long as the exposed API (`focus`, `clear`) stays the same.

---

### **27. Styling: Static Classes vs. Dynamic Styling (CVA/clsx)**

**Basic (String Manipulation):**
You manage CSS classes by concatenating strings or using ternary operators inside the `className` prop. This gets messy quickly (`"btn " + (primary ? "btn-primary" : "")`).

**Advanced (Utility Libraries like `clsx` or `cva`):**
You use a library to conditionally map styles based on props. This keeps the className logic readable and type-safe.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Logic** | String concatenation / Ternaries | Object mapping |
| **Readability** | Low (Hard to scan) | High (Key-Value pairs) |
| **Maintainability** | Error-prone (Missing spaces) | Clean and automated |

**Simplification Code:**

```jsx
// --- BASIC: String Mess (Hard to Read) ---
const Button = ({ primary, disabled, size }) => {
  return (
    <button
      className={
        "btn " + 
        (primary ? "btn-primary " : "btn-secondary ") +
        (disabled ? "btn-disabled " : "") +
        (size === 'large' ? "btn-lg" : "btn-sm")
      }
    >
      Click me
    </button>
  );
};

// --- ADVANCED: clsx / cva (Clean) ---
import clsx from 'clsx';

const Button = ({ primary, disabled, size }) => {
  return (
    <button
      className={clsx(
        'btn', // Base class
        {
          'btn-primary': primary,
          'btn-secondary': !primary,
          'btn-disabled': disabled,
          'btn-lg': size === 'large',
          'btn-sm': size !== 'large'
        }
      )}
    >
      Click me
    </button>
  );
};
```
**Why it simplifies:** You stop worrying about missing spaces between class names or complex nested ternaries. The logic becomes declarative: "If this prop is true, apply this class."

---

### **28. Initialization: Hardcoded Imports vs. Dependency Injection**

**Basic (Direct Import):**
You import a specific service or API client directly inside the component. This makes the component hard to test (you can't swap the API for a mock) and hard to reuse in different contexts.

**Advanced (Dependency Injection via Context/Props):**
You pass the service into the component via props or Context. The component doesn't know *where* the data comes from, only that it calls a specific method.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Testing** | Requires mocking global modules | Pass in a mock object directly |
| **Flexibility** | Tied to one specific backend | Works with any backend (Real/Mock/Proxy) |
| **Coupling** | High | Low |

**Simplification Code:**

```jsx
// --- BASIC: Hardcoded Dependency (Rigid) ---
import apiClient from './apiClient'; // Tightly coupled

const UserProfile = () => {
  const [user, setUser] = useState(null);

  useEffect(() => {
    // Direct usage
    apiClient.fetchUser().then(setUser);
  }, []);

  return <div>{user?.name}</div>;
};

// --- ADVANCED: Dependency Injection (Flexible) ---
// 1. Define the interface via Context
const ApiContext = React.createContext();

const UserProfile = () => {
  // 2. Consume the interface, not the implementation
  const api = useContext(ApiContext);
  const [user, setUser] = useState(null);

  useEffect(() => {
    api.fetchUser().then(setUser);
  }, [api]);

  return <div>{user?.name}</div>;
};

// 3. Injection happens at the top level (App)
const App = () => {
  // Real App passes real client
  return (
    <ApiContext.Provider value={realApiClient}>
      <UserProfile />
    </ApiContext.Provider>
  );
};

// 4. Test Environment passes mock client
const TestApp = () => {
  const mockApi = { fetchUser: () => Promise.resolve({ name: 'Test User' }) };
  return (
    <ApiContext.Provider value={mockApi}>
      <UserProfile />
    </ApiContext.Provider>
  );
};
```
**Why it simplifies:** This is the foundation of scalable architecture. It allows you to swap your entire backend, implement "Preview Mode" (using a different API), or write unit tests without complex environment setup.
