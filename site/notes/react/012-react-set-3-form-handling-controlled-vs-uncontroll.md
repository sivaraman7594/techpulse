<!-- part: Interview Q&A -->
# React set 3 - Form Handling: Controlled vs. Uncontrolled,Prop Drilling vs. Compound Components,Server State…
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Four patterns: controlled versus uncontrolled forms, compound components, server state with a query library, and derived state. The key idea is to compute values instead of syncing them, and to let libraries own forms and server data.

```mermaid
flowchart LR
    A["Form input"] --> B{"Approach"}
    B -->|"Controlled"| C["useState per field"]
    B -->|"Uncontrolled"| D["React Hook Form"]
    E["Server data"] --> F["Manual fetch + state"]
    E --> G["React Query cache"]
    H["Derived value"] --> I["Compute during render"]
```

### Key points
- **Controlled input** - value in state; re-renders on every keystroke.
- **React Hook Form** - registers inputs and reads values on submit, so fewer re-renders.
- **Schema validation** - Zod or Yup instead of manual checks.
- **Compound components** - parent shares implicit state with children, avoiding prop drilling.
- **React Query** - caching, retries, background refetch and dedupe for server state.
- **Derived state** - compute from existing state during render; do not copy it into more state.

### Quick example
```tsx
import { useForm } from "react-hook-form";

type Login = { email: string; password: string };

export function LoginForm() {
  const { register, handleSubmit } = useForm<Login>();
  return (
    <form onSubmit={handleSubmit(v => console.log(v))}>
      <input {...register("email")} />
      <input type="password" {...register("password")} />
      <button>Submit</button>
    </form>
  );
}
// Output: logs { email: "...", password: "..." } on submit, no re-render per keystroke
```

> [!TIP]
> If a value can be calculated from props or state, never store it in a separate useState plus useEffect sync.
<!-- visual:end -->

Here are four more critical comparisons where Advanced React patterns drastically simplify code that becomes unwieldy at the basic level.

---

### **6. Form Handling: Controlled vs. Uncontrolled (React Hook Form Pattern)**

**Basic (Controlled Components):**
You tie every input to a state variable. Every keystroke triggers a state update and a re-render. For a simple login, this is fine. For a 50-field application form, this causes performance lag and massive code bloat.

**Advanced (Uncontrolled / React Hook Form):**
You stop managing state for every input. Instead, you let the DOM handle the typing and only extract the data when the user submits. This pattern (used by libraries like React Hook Form) reduces re-renders and code volume significantly.

| Feature | Basic Implementation | Advanced / Simplified Implementation |
| :--- | :--- | :--- |
| **State Management** | `useState` for every input field | One `useForm` hook managing the whole form |
| **Re-renders** | Re-renders on every single keystroke | No re-renders on keystroke (better perf) |
| **Validation** | Manual `if/else` checks in `onChange` | Built-in schema validation (e.g., Zod/Yup) |

**Simplification Code:**

```jsx
// --- BASIC: Controlled Inputs (Tedious) ---
const BasicForm = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log(email, password);
    // Manual validation logic here...
  };

  return (
    <form onSubmit={handleSubmit}>
      {/* You have to write value and onChange for EVERY input */}
      <input 
        type="email" 
        value={email} 
        onChange={(e) => setEmail(e.target.value)} 
      />
      <input 
        type="password" 
        value={password} 
        onChange={(e) => setPassword(e.target.value)} 
      />
      <button>Submit</button>
    </form>
  );
};

// --- ADVANCED: React Hook Form (Simplified) ---
import { useForm } from 'react-hook-form';

const AdvancedForm = () => {
  // register: connects inputs; handleSubmit: handles validation/submission
  const { register, handleSubmit } = useForm();

  const onSubmit = (data) => {
    console.log(data); // All form data in one object
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* No useState, no onChange, no value props */}
      <input {...register("email")} />
      <input {...register("password")} />
      <button>Submit</button>
    </form>
  );
};
```
**Why it simplifies:** You delete all the state boilerplate. You don't need to manually sync the input value with state. The advanced pattern scales to 100 inputs as easily as it handles 2.

---

### **7. Component Composition: Prop Drilling vs. Compound Components**

**Basic (Props Configuration):**
You have a highly customizable component (like a Dropdown or Modal). You pass 10 different props to configure it (`isOpen`, `onClose`, `title`, `footer`, `width`, etc.). The JSX becomes unreadable.

**Advanced (Compound Components):**
You break the component into sub-components (`Modal.Header`, `Modal.Body`) that share state implicitly. The user of the component assembles them like Lego blocks.

| Feature | Basic Implementation | Advanced / Simplified Implementation |
| :--- | :--- | :--- |
| **Configuration** | Giant list of props on one component | Nested children components |
| **Flexibility** | Rigid order (Title always on top) | User controls order and structure |
| **Readability** | `<Modal title="x" footer="y" ... />` | `<Modal><Header /> <Body /></Modal>` |

**Simplification Code:**

```jsx
// --- BASIC: Prop Explosion (Confusing) ---
// The API is cluttered. What if I don't want a footer? What if I want the header at the bottom?
const ModalBasic = ({ isOpen, title, footer, children, onClose }) => {
  if (!isOpen) return null;
  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <h1>{title}</h1> {/* Fixed position */}
        <div>{children}</div>
        <div>{footer}</div> {/* Fixed position */}
      </div>
    </div>
  );
};

// Usage
<ModalBasic isOpen={true} title="Confirm" footer={<button>OK</button>}>
  Content here
</ModalBasic>


// --- ADVANCED: Compound Components (Flexible) ---
// The parent shares state (Context) with children implicitly.
const ModalContext = React.createContext();

const ModalAdvanced = ({ children, onClose }) => {
  // Internal state logic hidden from the user
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <ModalContext.Provider value={{ onClose }}>
          {children}
        </ModalContext.Provider>
      </div>
    </div>
  );
};

// Sub-components
ModalAdvanced.Header = ({ children }) => <h2 className="header">{children}</h2>;
ModalAdvanced.Body = ({ children }) => <div className="body">{children}</div>;
ModalAdvanced.Footer = ({ children }) => <div className="footer">{children}</div>;

// Usage (Clean, readable JSX)
<ModalAdvanced onClose={handleClose}>
  <ModalAdvanced.Header>Custom Title</ModalAdvanced.Header>
  <ModalAdvanced.Body>Any content here...</ModalAdvanced.Body>
  {/* User decides if they even want a footer */}
  <ModalAdvanced.Footer>
    <button onClick={handleClose}>Cancel</button>
  </ModalAdvanced.Footer>
</ModalAdvanced>
```
**Why it simplifies:** You don't need to memorize a long list of props. The structure of the JSX tells you exactly what the component looks like. It is infinitely flexible without changing the component's source code.

---

### **8. Server State: Manual Fetching vs. React Query**

**Basic (useEffect + useState):**
You treat server data like local state. You manually handle loading, errors, caching, and updating. If multiple components need the same data, you fetch it twice or create a complex Context.

**Advanced (Server State Management - TanStack Query):**
You acknowledge that server state is different from UI state. You use a library that handles caching, background updates, and stale data automatically.

| Feature | Basic Implementation | Advanced / Simplified Implementation |
| :--- | :--- | :--- |
| **Caching** | Manual (Store in Context/Redux) | Automatic (Data stays fresh) |
| **Loading/Error** | Manual `useState` booleans | Built-in returns |
| **Refetching** | Manual `useEffect` triggers | Automatic on window focus |

**Simplification Code:**

```jsx
// --- BASIC: Manual Management (Complex) ---
const UserList = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    fetch('/api/users')
      .then(res => res.json())
      .then(data => {
        setUsers(data);
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  if (loading) return 'Loading...';
  if (error) return 'Error!';

  return <ul>{users.map(u => <li key={u.id}>{u.name}</li>)}</ul>;
};

// --- ADVANCED: React Query (Declarative) ---
import { useQuery } from '@tanstack/react-query';

const UserList = () => {
  // useQuery handles loading, error, caching, and background updates automatically
  const { data: users, isLoading, error } = useQuery({
    queryKey: ['users'],
    queryFn: () => fetch('/api/users').then(res => res.json()),
  });

  if (isLoading) return 'Loading...';
  if (error) return 'Error!';

  return <ul>{users.map(u => <li key={u.id}>{u.name}</li>)}</ul>;
};
```
**Why it simplifies:** You delete almost all asynchronous logic from your component. You don't worry about "Did I already fetch this?" or "Is the data stale?". The library handles the complexity; you just ask for the data.

---

### **9. Derived State: Syncing vs. Computing**

**Basic (Syncing State):**
You try to keep two states in sync. For example, a list of items and a "total count" variable. Whenever the list updates, you manually update the count. This leads to bugs where they get out of sync.

**Advanced (Derived State):**
You only store the source of truth. Anything that can be calculated from that source is calculated inside the render or using `useMemo`.

| Feature | Basic Implementation | Advanced / Simplified Implementation |
| :--- | :--- | :--- |
| **Source of Truth** | Multiple states to sync | Single source of truth |
| **Bug Risk** | High (Data can get out of sync) | Zero (Always mathematically correct) |
| **Logic** | `setList` -> `setCount` | Just `setList` (Count is computed) |

**Simplification Code:**

```jsx
// --- BASIC: State Duplication (Bug Prone) ---
const ShoppingCart = () => {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0); // Redundant state

  const addItem = (item) => {
    const newItems = [...items, item];
    setItems(newItems);
    // Danger: You might forget to update total, or logic might differ
    setTotal(newItems.reduce((sum, i) => sum + i.price, 0));
  };

  const removeItem = (id) => {
    const newItems = items.filter(i => i.id !== id);
    setItems(newItems);
    // Danger: Must remember to update total here too!
    setTotal(newItems.reduce((sum, i) => sum + i.price, 0));
  };

  return <div>Total: {total}</div>;
};

// --- ADVANCED: Derived State (Reliable) ---
const ShoppingCart = () => {
  const [items, setItems] = useState([]);

  const addItem = (item) => {
    setItems([...items, item]);
    // No separate state update needed
  };

  // Derive the value on the fly. It can never be out of sync.
  // useMemo prevents recalculating if 'items' hasn't changed (optional optimization)
  const total = useMemo(() => {
    return items.reduce((sum, i) => sum + i.price, 0);
  }, [items]);

  return <div>Total: {total}</div>;
};
```
**Why it simplifies:** You eliminate an entire class of bugs (state synchronization). You write less code because the computer does the math for you, rather than you manually managing the relationships between variables.
