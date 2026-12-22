<!-- part: Sets 17–22 — Everyday Patterns, Basic to Advanced -->
# React Interview Set 19 — Form State, Global State, Layouts & Data Fetching
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five topics (forms, global state, layouts, data fetching, styling) each shown at three levels: basic, moderate, advanced. Each step trades simplicity for scalability.

```mermaid
flowchart LR
    B["Basic"] --> M["Moderate"] --> A["Advanced"]
    B --> B1["useState per field"]
    M --> M1["One object state"]
    A --> A1["React Hook Form"]
    B --> B2["Prop drilling"]
    M --> M2["Context API"]
    A --> A2["Store library"]
    B --> B3["useEffect fetch"]
    M --> M3["Custom hook"]
    A --> A3["TanStack Query"]
```

### Key points
- **Form state:** individual `useState`, then one object, then React Hook Form (uncontrolled inputs, fewer re-renders).
- **Global state:** prop drilling, then Context, then a store such as Redux Toolkit or Zustand.
- **Layouts:** hardcoded wrappers, then `children`, then slots or compound components.
- **Data fetching:** manual `useEffect`, then a reusable hook, then a cache library like TanStack Query.
- **Dynamic styling:** inline styles, then class toggling, then CSS Modules or utility/CSS-in-JS tooling.
- **Rule of thumb:** start at the simplest level that works and move up only when pain appears.

### Quick example
```tsx
import { useForm } from "react-hook-form";

function Signup() {
  const { register, handleSubmit } = useForm();
  return (
    <form onSubmit={handleSubmit((data) => console.log(data))}>
      <input {...register("email")} />
      <button>Send</button>
    </form>
  ); // submit logs: { email: "a@b.com" }
}
```

> [!TIP]
> Do not jump to the advanced option by reflex; explain what problem at the lower level justifies the upgrade.
<!-- visual:end -->

Here are five comprehensive topics comparing **Basic**, **Moderate**, and **Advanced** implementations. This progression highlights how solutions evolve from simple implementations to professional architectural patterns.

---

### **1. Form State Management**

**Scenario:** Building a user registration form with multiple fields.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Individual State Hooks** | Uses `useState` for every input field. Simple for 1-2 fields, but becomes repetitive and verbose for large forms. |
| **Moderate** | **Grouped Object State** | Uses a single `useState` holding an object. Simplifies updates and resets, but still manually manages validation and errors. |
| **Advanced** | **Form Library (React Hook Form)** | Uncontrolled components. Handles validation, submission, and error rendering automatically. Reduces re-renders and code volume. |

**Code Evolution:**

```jsx
// --- BASIC: Individual States (Verbose) ---
const BasicForm = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  const handleSubmit = () => console.log(email, password, name);

  return (
    <form onSubmit={handleSubmit}>
      <input placeholder="Name" onChange={(e) => setName(e.target.value)} />
      <input placeholder="Email" onChange={(e) => setEmail(e.target.value)} />
      <input placeholder="Password" onChange={(e) => setPassword(e.target.value)} />
      <button>Submit</button>
    </form>
  );
};

// --- MODERATE: Grouped State (Cleaner) ---
const ModerateForm = () => {
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });

  const handleChange = (e) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = () => console.log(formData);

  return (
    <form onSubmit={handleSubmit}>
      <input name="name" onChange={handleChange} />
      <input name="email" onChange={handleChange} />
      <input name="password" onChange={handleChange} />
      <button>Submit</button>
    </form>
  );
};

// --- ADVANCED: Form Library (Robust & Scalable) ---
import { useForm } from 'react-hook-form';

const AdvancedForm = () => {
  const { register, handleSubmit } = useForm();

  const onSubmit = (data) => console.log(data);

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* 'register' handles the value binding automatically */}
      <input {...register("name")} />
      <input {...register("email")} />
      <input {...register("password")} />
      <button>Submit</button>
    </form>
  );
};
```

---

### **2. Global State Architecture**

**Scenario:** Sharing user authentication status across the app (Navbar, Profile, Dashboard).

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Prop Drilling** | Passing props through intermediate components. Hard to maintain; components become coupled to data they don't use. |
| **Moderate** | **Context API** | Creates a global "pipe". Solves prop drilling, but can cause unnecessary re-renders if the context value changes too often. |
| **Advanced** | **State Manager (Zustand/Redux)** | External store. Components subscribe only to specific data slices. Optimized performance, easy debugging, and persistence. |

**Code Evolution:**

```jsx
// --- BASIC: Prop Drilling (Painful) ---
const App = () => {
  const [user, setUser] = useState({ name: 'John' });
  return <Layout user={user} />; // Pass down
};

const Layout = ({ user }) => {
  return <Sidebar user={user} />; // Pass down again
};

const Sidebar = ({ user }) => {
  return <UserAvatar user={user} />; // Finally used
};

// --- MODERATE: Context API (Better) ---
const UserContext = createContext();

const App = () => {
  const [user, setUser] = useState({ name: 'John' });
  return (
    <UserContext.Provider value={{ user, setUser }}>
      <Layout />
    </UserContext.Provider>
  );
};

const UserAvatar = () => {
  const { user } = useContext(UserContext); // Consume directly
  return <div>{user.name}</div>;
};

// --- ADVANCED: Zustand (Optimized) ---
import { create } from 'zustand';

// Store defined outside component tree
const useUserStore = create((set) => ({
  user: { name: 'John' },
  updateUser: (newUser) => set({ user: newUser })
}));

const UserAvatar = () => {
  // Component only re-renders when 'user' changes
  const user = useUserStore((state) => state.user);
  return <div>{user.name}</div>;
};
```

---

### **3. Component Flexibility (Layouts)**

**Scenario:** Creating a reusable `Card` component that sometimes needs a header, footer, or specific layout.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Props for Everything** | Passing strings or React Nodes as props (e.g., `headerTitle`, `footerContent`). Limits flexibility; prop list grows long. |
| **Moderate** | **Slots Pattern** | Passing components as specific props (e.g., `header={<Header />}`). Clear intent, but still defines API in the parent. |
| **Advanced** | **Compound Components** | Sub-components (`Card.Header`, `Card.Body`) share state implicitly. The user controls the structure and order. |

**Code Evolution:**

```jsx
// --- BASIC: Props Configuration (Rigid) ---
const Card = ({ title, content, footer }) => (
  <div className="card">
    <div className="header">{title}</div>
    <div className="body">{content}</div>
    <div className="footer">{footer}</div>
  </div>
);
// Usage: <Card title="Hello" content="World" footer="Bye" />

// --- MODERATE: Slots Pattern (Flexible) ---
const Card = ({ header, children, footer }) => (
  <div className="card">
    {header && <div className="header">{header}</div>}
    <div className="body">{children}</div>
    {footer && <div className="footer">{footer}</div>}
  </div>
);
// Usage: <Card header={<h1>Hello</h1>} footer={<button>Save</button>}>Content</Card>

// --- ADVANCED: Compound Components (Powerful) ---
const CardContext = createContext();

const Card = ({ children }) => {
  const [state, setState] = useState(false);
  return (
    <CardContext.Provider value={{ state, setState }}>
      <div className="card">{children}</div>
    </CardContext.Provider>
  );
};

Card.Header = ({ children }) => <div className="header">{children}</div>;
Card.Body = ({ children }) => <div className="body">{children}</div>;
Card.Footer = ({ children }) => <div className="footer">{children}</div>;

// Usage: User can rearrange or omit parts freely
<Card>
  <Card.Header>Title</Card.Header>
  <Card.Body>Main Content</Card.Body>
</Card>
```

---

### **4. Data Fetching Strategy**

**Scenario:** Fetching data from an API and displaying it.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **useEffect + Fetch** | Manual loading states, error handling, and JSON parsing. Logic is coupled to the component. |
| **Moderate** | **Custom Hook** | Abstracts the fetch logic into a reusable hook. The component focuses on UI, but caching is still manual. |
| **Advanced** | **Server State (React Query)** | Treats API data as a cache. Handles deduplication, stale-data refetching, retries, and optimistic updates automatically. |

**Code Evolution:**

```jsx
// --- BASIC: Manual Fetch (Repetitive) ---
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

  if (loading) return <Spinner />;
  return <ul>{users.map(u => <li key={u.id}>{u.name}</li>)}</ul>;
};

// --- MODERATE: Custom Hook (Reusable) ---
const useFetch = (url) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(url).then(res => res.json()).then(data => {
      setData(data);
      setLoading(false);
    });
  }, [url]);

  return { data, loading };
};

const UserList = () => {
  const { data: users, loading } = useFetch('/api/users');
  if (loading) return <Spinner />;
  return <ul>{users.map(u => <li key={u.id}>{u.name}</li>)}</ul>;
};

// --- ADVANCED: React Query (Intelligent) ---
import { useQuery } from '@tanstack/react-query';

const fetchUsers = () => fetch('/api/users').then(res => res.json());

const UserList = () => {
  // Handles caching, background updates, retries automatically
  const { data: users, isLoading } = useQuery({ 
    queryKey: ['users'], 
    queryFn: fetchUsers 
  });

  if (isLoading) return <Spinner />;
  return <ul>{users.map(u => <li key={u.id}>{u.name}</li>)}</ul>;
};
```

---

### **5. Dynamic Styling**

**Scenario:** Applying styles based on props (e.g., a Button with variants like "primary", "danger").

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Inline Styles** | `style={{ color: props.color }}`. Limited capabilities (no media queries, hover states). Hard to override. |
| **Moderate** | **Conditional Classes (clsx)** | Uses utility functions to join class names. Requires maintaining separate CSS files. Good balance of control. |
| **Advanced** | **CSS-in-JS (Styled Components)** | Styles are generated at runtime based on props. Scoped automatically. Supports theming and full CSS power. |

**Code Evolution:**

```jsx
// --- BASIC: Inline Styles (Limited) ---
const Button = ({ variant }) => {
  return (
    <button style={{ 
      backgroundColor: variant === 'danger' ? 'red' : 'blue',
      color: 'white'
    }}>
      Click Me
    </button>
  );
};

// --- MODERATE: Conditional Classes (Standard) ---
import clsx from 'clsx';
import './Button.css'; // .btn-danger { background: red; }

const Button = ({ variant }) => {
  return (
    <button className={clsx('btn', {
      'btn-primary': variant === 'primary',
      'btn-danger': variant === 'danger'
    })}>
      Click Me
    </button>
  );
};

// --- ADVANCED: CSS-in-JS (Dynamic & Scoped) ---
import styled from 'styled-components';

const StyledButton = styled.button`
  background: ${props => props.variant === 'danger' ? 'red' : 'blue'};
  color: white;
  padding: 10px;
  
  &:hover { // Hover states work naturally
    opacity: 0.8;
  }
`;

const Button = ({ variant }) => <StyledButton variant={variant}>Click Me</StyledButton>;
```

<!-- examples:start -->
## More examples & practice

The note shows each of the five topics at three levels but with minimal code at the advanced level. These examples go one step further for each: React Hook Form with validation, Context done well versus Zustand with selectors, a compound component that really shares state, an optimistic update with TanStack Query, and styled-components with transient props.

### Example 1 — React Hook Form with validation, errors and a server error
The advanced form in the note only registers inputs. A real form needs validation rules, error messages, a disabled button while saving, and a place to show a server error.
```tsx
import { useForm } from "react-hook-form";

interface RegisterValues { name: string; email: string; password: string }

export function RegisterForm() {
  const {
    register, handleSubmit, setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({ defaultValues: { name: "", email: "", password: "" } });

  async function onSubmit(values: RegisterValues) {
    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    if (res.status === 409) {
      setError("email", { message: "This email is already registered" });   // server-side error on one field
    } else if (!res.ok) {
      setError("root", { message: "Something went wrong, please retry" });
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <input placeholder="Name" {...register("name", { required: "Name is required" })} />
      {errors.name && <p role="alert">{errors.name.message}</p>}

      <input placeholder="Email" {...register("email", {
        required: "Email is required",
        pattern: { value: /^\S+@\S+\.\S+$/, message: "Invalid email" },
      })} />
      {errors.email && <p role="alert">{errors.email.message}</p>}

      <input type="password" placeholder="Password" {...register("password", {
        required: "Password is required",
        minLength: { value: 8, message: "At least 8 characters" },
      })} />
      {errors.password && <p role="alert">{errors.password.message}</p>}

      {errors.root && <p role="alert">{errors.root.message}</p>}
      <button disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Register"}</button>
    </form>
  );
}
```
```text
Submit with empty form -> "Name is required", "Email is required", "Password is required" (no request sent)
Server answers 409     -> "This email is already registered" under the email field
```
**Why it matters:** inputs are uncontrolled, so typing in one field does not re-render the whole form like the `useState` versions do.

### Example 2 — Context done carefully, and Zustand with a selector
The Context in the note puts `{ user, setUser }` in a new object on every render, so every consumer re-renders whenever the provider does. Memoizing the value and using a guard hook fixes the worst of it. A store with selectors avoids the rest.
```tsx
// Context version
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

interface User { name: string }
interface UserCtx { user: User | null; setUser: (u: User | null) => void }

const UserContext = createContext<UserCtx | null>(null);

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>({ name: "John" });
  const value = useMemo(() => ({ user, setUser }), [user]);   // same object until user changes
  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}

export function useUser() {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser must be used inside <UserProvider>");
  return ctx;
}
```
```tsx
// Zustand version (v5): components subscribe to a slice
import { create } from "zustand";

interface UserState {
  user: User | null;
  cartCount: number;
  setUser: (u: User | null) => void;
  addToCart: () => void;
}

export const useAppStore = create<UserState>()(set => ({
  user: { name: "John" },
  cartCount: 0,
  setUser: user => set({ user }),
  addToCart: () => set(s => ({ cartCount: s.cartCount + 1 })),
}));

function UserAvatar() {
  const name = useAppStore(s => s.user?.name);     // re-renders only when the name changes
  return <div>{name}</div>;
}
function CartBadge() {
  const count = useAppStore(s => s.cartCount);     // not affected by user changes
  return <span>{count}</span>;
}
```
```text
Click "add to cart" 3 times:
- Zustand: only CartBadge re-renders.
- A single Context holding both user and cart: every consumer re-renders.
```
> [!TIP]
> Split contexts by how often they change (for example `ThemeContext` and `CartContext`). Choose a store when many unrelated parts of the UI change often.

**Why it matters:** the "advanced" option is faster only because of the selector, so say that in an interview.

### Example 3 — Compound components that really share state
In the note, `Card` holds state but no sub-component reads it. Here is a collapsible card where `Card.Toggle` and `Card.Body` both use the shared state.
```tsx
import { createContext, useContext, useState, type ReactNode } from "react";

interface CardCtx { open: boolean; toggle: () => void }
const CardContext = createContext<CardCtx | null>(null);

function useCard() {
  const ctx = useContext(CardContext);
  if (!ctx) throw new Error("Card.* components must be used inside <Card>");
  return ctx;
}

function CardRoot({ children, defaultOpen = true }: { children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <CardContext.Provider value={{ open, toggle: () => setOpen(o => !o) }}>
      <div className="card">{children}</div>
    </CardContext.Provider>
  );
}

function Header({ children }: { children: ReactNode }) {
  return <div className="header">{children}</div>;
}
function Toggle() {
  const { open, toggle } = useCard();
  return <button onClick={toggle} aria-expanded={open}>{open ? "Hide" : "Show"}</button>;
}
function Body({ children }: { children: ReactNode }) {
  const { open } = useCard();
  return open ? <div className="body">{children}</div> : null;
}

export const Card = Object.assign(CardRoot, { Header, Toggle, Body });

// Usage: the caller decides the order and what to include
<Card defaultOpen={false}>
  <Card.Header>Order #1042 <Card.Toggle /></Card.Header>
  <Card.Body>3 items, shipped on Monday</Card.Body>
</Card>
```
```text
Initial: header and "Show" button visible, body hidden
Click "Show": body appears, button becomes "Hide"
```
**Why it matters:** the parent has no props for header, footer or layout, and the pieces still stay in sync.

### Example 4 — An optimistic update with TanStack Query v5
The note says React Query handles "optimistic updates", but not how. The UI changes first, and rolls back if the server refuses.
```tsx
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

interface User { id: number; name: string }

const fetchUsers = async (): Promise<User[]> => (await fetch("/api/users")).json();

export function UserList() {
  const qc = useQueryClient();
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: fetchUsers });

  const rename = useMutation({
    mutationFn: async (v: { id: number; name: string }) => {
      const res = await fetch(`/api/users/${v.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: v.name }),
      });
      if (!res.ok) throw new Error("Rename failed");
    },
    onMutate: async v => {
      await qc.cancelQueries({ queryKey: ["users"] });          // stop in-flight refetches
      const previous = qc.getQueryData<User[]>(["users"]);
      qc.setQueryData<User[]>(["users"], old => old?.map(u => (u.id === v.id ? { ...u, name: v.name } : u)));
      return { previous };                                       // saved for rollback
    },
    onError: (_err, _v, ctx) => qc.setQueryData(["users"], ctx?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: ["users"] }),   // sync with the server either way
  });

  return (
    <ul>
      {users.map(u => (
        <li key={u.id}>
          {u.name}
          <button onClick={() => rename.mutate({ id: u.id, name: u.name + "!" })}>Rename</button>
        </li>
      ))}
    </ul>
  );
}
```
```text
Click Rename -> name changes at once
Server returns 500 -> name flips back to the old value
```
**Why it matters:** the interface feels instant, and the cache is always repaired from the server in `onSettled`.

### Example 5 — styled-components with transient props and a theme
In the note `variant` is passed to a DOM `<button>`, which React reports as an unknown attribute. Prefix styling-only props with `$` (transient props, v5.1+) and put colors in a theme.
```tsx
import styled, { ThemeProvider } from "styled-components";

const theme = { colors: { primary: "#2563eb", danger: "#dc2626" } };

type Variant = "primary" | "danger";

const StyledButton = styled.button<{ $variant: Variant }>`
  background: ${({ theme, $variant }) => theme.colors[$variant]};
  color: white;
  padding: 10px;
  border: 0;
  border-radius: 4px;

  &:hover { opacity: 0.85; }
  &:disabled { opacity: 0.5; cursor: not-allowed; }

  @media (max-width: 600px) { width: 100%; }
`;

export function Button({ variant = "primary", children }: { variant?: Variant; children: React.ReactNode }) {
  return <StyledButton $variant={variant}>{children}</StyledButton>;
}

export function App() {
  return (
    <ThemeProvider theme={theme}>
      <Button>Save</Button>
      <Button variant="danger">Delete</Button>
    </ThemeProvider>
  );
}
```
> [!NOTE]
> For TypeScript, `theme.colors` needs a `DefaultTheme` declaration in a `styled.d.ts` file, otherwise `theme` is typed as empty.

**Why it matters:** hover, media queries and theming all work, and the button element receives no invalid attribute.

### Practice
1. In Example 1, show a custom validation that rejects passwords containing the word "password".
   **Answer:** add `validate: v => !v.toLowerCase().includes("password") || "Too easy to guess"` inside `register("password", { ... })`.
2. In Example 2, why does `useAppStore(s => ({ name: s.user?.name, cart: s.cartCount }))` cause extra renders in Zustand v5, and how do you fix it?
   **Answer:** it returns a new object on every call, so the snapshot always looks changed (v5 can even warn about an infinite loop). Select one value per call, or wrap the selector with `useShallow` from `zustand/react/shallow`.
<!-- examples:end -->
