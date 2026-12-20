<!-- part: Interview Q&A -->
# React set 19 - basic vs moderate vs advanced --- Form State Management, Global State Architecture, Componen…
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
