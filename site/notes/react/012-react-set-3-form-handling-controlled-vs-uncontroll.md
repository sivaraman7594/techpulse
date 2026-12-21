<!-- part: Sets 2–9 — Core Patterns, Basic vs Advanced -->
# React Interview Set 3 — Controlled Forms, Compound Components & React Query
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

<!-- examples:start -->
## More examples & practice

The note shows the "simple" version of each advanced pattern. These examples add what you need in a real app: schema validation with React Hook Form, a working compound component, an optimistic update with React Query, a derived-state bug and a React 19 form action.

### Example 1 — React Hook Form with Zod validation and error messages
The note says "built-in schema validation (Zod/Yup)" but only shows `register`. This form validates with Zod and shows field errors and a submitting state.
```tsx
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters"),
  age: z.coerce.number().int().min(18, "You must be 18 or older"), // input gives a string
});

type FormValues = z.infer<typeof schema>;   // the TS type comes from the schema

export function SignupForm() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    await fetch("/api/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <input placeholder="Email" {...register("email")} />
      {errors.email && <small role="alert">{errors.email.message}</small>}

      <input type="password" placeholder="Password" {...register("password")} />
      {errors.password && <small role="alert">{errors.password.message}</small>}

      <input type="number" placeholder="Age" {...register("age")} />
      {errors.age && <small role="alert">{errors.age.message}</small>}

      <button disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Sign up"}</button>
    </form>
  );
}
```
```text
Submit with email "abc", password "123", age "16":
  Enter a valid email
  At least 8 characters
  You must be 18 or older
(onSubmit is not called until all rules pass)
```
**Why it matters:** the rules live in one schema, and the same schema can validate on the server.

### Example 2 — Compound components: a Tabs component that shares state
The note's `Modal.Header/Body` shows the shape. Here is a version where the parent really shares state (the active tab) with its children through Context.
```tsx
import { createContext, ReactNode, useContext, useState } from "react";

type TabsContextValue = { active: string; setActive: (id: string) => void };
const TabsContext = createContext<TabsContextValue | null>(null);

function useTabs() {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error("Tabs parts must be used inside <Tabs>");
  return ctx;
}

export function Tabs({ defaultTab, children }: { defaultTab: string; children: ReactNode }) {
  const [active, setActive] = useState(defaultTab);
  return <TabsContext.Provider value={{ active, setActive }}>{children}</TabsContext.Provider>;
}

Tabs.List = function TabsList({ children }: { children: ReactNode }) {
  return <div role="tablist">{children}</div>;
};

Tabs.Tab = function Tab({ id, children }: { id: string; children: ReactNode }) {
  const { active, setActive } = useTabs();
  return (
    <button role="tab" aria-selected={active === id} onClick={() => setActive(id)}>
      {children}
    </button>
  );
};

Tabs.Panel = function Panel({ id, children }: { id: string; children: ReactNode }) {
  const { active } = useTabs();
  return active === id ? <div role="tabpanel">{children}</div> : null;
};

export const Demo = () => (
  <Tabs defaultTab="profile">
    <Tabs.List>
      <Tabs.Tab id="profile">Profile</Tabs.Tab>
      <Tabs.Tab id="billing">Billing</Tabs.Tab>
    </Tabs.List>
    <Tabs.Panel id="profile">Your profile form</Tabs.Panel>
    <Tabs.Panel id="billing">Your invoices</Tabs.Panel>
  </Tabs>
);
```
```text
Initial:             [Profile*] [Billing]   Your profile form
Click "Billing":     [Profile] [Billing*]   Your invoices
```
**Why it matters:** the caller decides the order and can add their own elements between the parts, and no props are drilled.

### Example 3 — Server state: an optimistic update with React Query
The note's React Query example only reads data. Most apps also change it. This toggles a todo instantly and rolls back if the server fails (TanStack Query v5).
```tsx
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

type Todo = { id: number; title: string; done: boolean };

const fetchTodos = async (): Promise<Todo[]> => {
  const res = await fetch("/api/todos");
  if (!res.ok) throw new Error("Failed to load");
  return res.json();
};

export function TodoList() {
  const queryClient = useQueryClient();
  const { data: todos = [], isLoading } = useQuery({ queryKey: ["todos"], queryFn: fetchTodos });

  const toggle = useMutation({
    mutationFn: async (todo: Todo) => {
      const res = await fetch(`/api/todos/${todo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done: !todo.done }),
      });
      if (!res.ok) throw new Error("Save failed");
    },
    onMutate: async todo => {
      await queryClient.cancelQueries({ queryKey: ["todos"] });          // stop in-flight refetches
      const previous = queryClient.getQueryData<Todo[]>(["todos"]);      // snapshot for rollback
      queryClient.setQueryData<Todo[]>(["todos"], old =>
        old?.map(t => (t.id === todo.id ? { ...t, done: !t.done } : t))
      );
      return { previous };
    },
    onError: (_err, _todo, context) => {
      queryClient.setQueryData(["todos"], context?.previous);           // roll back
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["todos"] }), // resync with server
  });

  if (isLoading) return <p>Loading...</p>;
  return (
    <ul>
      {todos.map(t => (
        <li key={t.id}>
          <label>
            <input type="checkbox" checked={t.done} onChange={() => toggle.mutate(t)} />
            {t.title}
          </label>
        </li>
      ))}
    </ul>
  );
}
```
```text
Click checkbox -> ticked immediately
Server returns 500 -> box un-ticks (rollback) and the list refetches
Server returns 200 -> box stays ticked, background refetch confirms
```
**Why it matters:** the cache is the single source of truth, so every component showing `["todos"]` updates at once.

### Example 4 — Derived state: store the id, not a copy of the object
The note says never copy values you can compute. A very common version of that bug is storing the selected object in state. When the list is edited, the copy goes stale.
```tsx
import { useMemo, useState } from "react";

type Product = { id: number; name: string; price: number };

const initial: Product[] = [
  { id: 1, name: "Keyboard", price: 50 },
  { id: 2, name: "Monitor", price: 200 },
];

export function ProductPicker() {
  const [products, setProducts] = useState(initial);
  const [query, setQuery] = useState("");

  // BUG version: const [selected, setSelected] = useState<Product | null>(null);
  // After a price change, `selected` still shows the OLD price.

  // GOOD: keep only the id, derive the object
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = products.find(p => p.id === selectedId) ?? null;

  // Derived list: no extra state, recalculated when inputs change
  const visible = useMemo(
    () => products.filter(p => p.name.toLowerCase().includes(query.toLowerCase())),
    [products, query]
  );

  const raisePrice = (id: number) =>
    setProducts(prev => prev.map(p => (p.id === id ? { ...p, price: p.price + 10 } : p)));

  return (
    <>
      <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Filter" />
      <ul>
        {visible.map(p => (
          <li key={p.id}>
            <button onClick={() => setSelectedId(p.id)}>{p.name}</button>
            <button onClick={() => raisePrice(p.id)}>+10</button>
          </li>
        ))}
      </ul>
      {selected && <p>Selected: {selected.name} (${selected.price})</p>}
    </>
  );
}
```
```text
Select "Monitor":      Selected: Monitor ($200)
Click "+10" on it:     Selected: Monitor ($210)   (a stored copy would still say $200)
```
**Why it matters:** one source of truth (`products`) means no `useEffect` is needed to "sync" anything.

### Example 5 — React 19 form actions with useActionState
The note contrasts controlled and uncontrolled forms. React 19 adds a third style: a form `action` function. React reads the fields from `FormData`, tracks pending state and can reset uncontrolled inputs after success.
```tsx
import { useActionState } from "react";

type FormState = { ok: boolean; message: string };

// Runs when the form is submitted: (previous state, form data) => new state
async function subscribeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email.includes("@")) return { ok: false, message: "Enter a valid email" };

  const res = await fetch("/api/subscribe", { method: "POST", body: formData });
  if (!res.ok) return { ok: false, message: "Server error, try again" };
  return { ok: true, message: `Subscribed ${email}` };
}

export function SubscribeForm() {
  const [state, formAction, isPending] = useActionState(subscribeAction, { ok: false, message: "" });

  return (
    <form action={formAction}>
      <input name="email" type="email" placeholder="you@example.com" required />
      <button disabled={isPending}>{isPending ? "Subscribing..." : "Subscribe"}</button>
      {state.message && <p role={state.ok ? "status" : "alert"}>{state.message}</p>}
    </form>
  );
}
```
> [!IMPORTANT]
> `useActionState` and function values for the `action` prop on `<form>` are stable in React 19. On React 18 use controlled inputs or React Hook Form as in Example 1.

**Why it matters:** no `useState` per field and no `preventDefault`, and the pending flag comes for free.

### Practice
1. In Example 1, why is `z.coerce.number()` used for age?
   **Answer:** `<input type="number">` registered with React Hook Form still gives a string, so Zod converts it to a number before checking `int()` and `min(18)`.
2. In Example 3, what is the purpose of `onSettled` calling `invalidateQueries`?
   **Answer:** Whether the call succeeded or failed, it refetches from the server so the cache matches the real data (it fixes any difference between the guess and the truth).
3. You have `const [items, setItems] = useState([...])` and `const [count, setCount] = useState(0)`. Remove `count` by deriving it.
   **Answer:** Delete the `count` state and write `const count = items.length;` (or `useMemo` for an expensive calculation).
<!-- examples:end -->
