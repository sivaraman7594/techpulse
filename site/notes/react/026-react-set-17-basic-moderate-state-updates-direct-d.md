<!-- part: Sets 17–22 — Everyday Patterns, Basic to Advanced -->
# React Interview Set 17 — Functional Updates, Early Returns & Spread Props
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five beginner-to-intermediate upgrades: functional state updates, safe conditional rendering, curried event handlers, early returns, and spread props. Use the previous value when the next state depends on it.

```mermaid
flowchart LR
    A["setCount(count + 1) twice"] --> B["Both read the same count"]
    B --> C["Result: +1"]
    D["setCount(prev => prev + 1) twice"] --> E["Each gets latest value"]
    E --> F["Result: +2"]
```

### Key points
- **Functional update** - setX(prev => ...) always sees the latest queued state.
- **Stale closure** - handlers capture the value from the render they were created in.
- **&& pitfall** - {count && <X/>} renders 0 when count is 0; use a ternary or a boolean.
- **Curried handlers** - a function returning a handler avoids repeated inline arrows.
- **Early returns** - handle loading and error first instead of nesting ternaries.
- **Spread props** - {...props} forwards many props, but can pass unwanted attributes down.

### Quick example
```tsx
import { useState } from "react";

function Counter() {
  const [count, setCount] = useState(0);
  const addTwo = () => {
    setCount(prev => prev + 1);
    setCount(prev => prev + 1);
  };
  return <button onClick={addTwo}>Count: {count}</button>;
}
// Output: each click adds 2 (with setCount(count + 1) twice it would add only 1)
```

> [!TIP]
> Know the 0 && pitfall: a numeric zero is rendered as text, so compare explicitly with count > 0.
<!-- visual:end -->

Here are five more comparisons focusing on the transition from **Basic (Beginner)** to **Moderate (Intermediate)** patterns. These are the "bread and butter" improvements that clean up code immediately.

---

### **61. State Updates: Direct Dependency vs. Functional Updates**

**Basic (Relying on Current State Variable):**
You update state using the current variable: `setCount(count + 1)`. This works most of the time, but if you call it multiple times quickly in the same function, it uses the "stale" (old) value because the variable hasn't updated yet.

**Moderate (Functional Updates):**
You pass a function to the setter: `setCount(prev => prev + 1)`. React guarantees that `prev` is the most current state value.

| Feature | Basic Implementation | Moderate Implementation |
| :--- | :--- | :--- |
| **Syntax** | `setState(value + 1)` | `setState(prev => prev + 1)` |
| **Reliability** | Fails in rapid loops/closures | Always correct |
| **Use Case** | Simple toggle buttons | Batch updates, async logic |

**Simplification Code:**

```jsx
// --- BASIC: Stale Closure Risk ---
const Counter = () => {
  const [count, setCount] = useState(0);

  const handleClick = () => {
    // If clicked very fast, these might both read '0' and set to '1'
    setCount(count + 1);
    setCount(count + 1); 
  };

  return <button onClick={handleClick}>{count}</button>;
};

// --- MODERATE: Functional Update (Reliable) ---
const Counter = () => {
  const [count, setCount] = useState(0);

  const handleClick = () => {
    // React queues these up: 0->1, then 1->2. Result is 2.
    setCount(prev => prev + 1);
    setCount(prev => prev + 1);
  };

  return <button onClick={handleClick}>{count}</button>;
};
```
**Why it simplifies:** You stop debugging weird "off-by-one" bugs. It is the safer, more robust default for any state that depends on its previous value.

---

### **62. Conditional Rendering: `&&` vs. Ternary Operator**

**Basic (The `&&` Short Circuit):**
You use `condition && <Component />`. This is clean, but has a famous trap: if the condition is `0` (falsy), React renders `0` to the DOM instead of nothing.

**Moderate (Ternary or Boolean Cast):**
You use `condition ? <Component /> : null` or `!!condition && <Component />`. This ensures strict control over what gets rendered.

| Feature | Basic Implementation | Moderate Implementation |
| :--- | :--- | :--- |
| **Syntax** | `x && <Y />` | `x ? <Y /> : null` |
| **Pitfall** | Renders `0` or `NaN` text | Renders nothing |
| **Readability** | Short | Explicit intent |

**Simplification Code:**

```jsx
// --- BASIC: The Zero Trap ---
const MessageList = ({ count }) => {
  return (
    <div>
      {/* If count is 0, the user sees a big "0" on the screen */}
      {count && <span>You have new messages!</span>}
    </div>
  );
};

// --- MODERATE: Safe Ternary ---
const MessageList = ({ count }) => {
  return (
    <div>
      {/* Explicitly returns null if false */}
      {count > 0 ? <span>You have new messages!</span> : null}
    </div>
  );
};
```
**Why it simplifies:** It prevents UI glitches where numbers accidentally appear on the screen. It shows you understand how React renders different data types.

---

### **63. Event Handlers: Inline Arrow vs. Curried Functions**

**Basic (Inline Arrow Function):**
You define the function logic right inside the `onClick`: `onClick={() => deleteItem(id)}`. This creates a new function definition every single time the component renders.

**Moderate (Curried Function / Higher Order):**
You define a handler that returns a function: `const handleDelete = (id) => () => { ... }`. You then pass it cleanly: `onClick={handleDelete(id)}`.

| Feature | Basic Implementation | Moderate Implementation |
| :--- | :--- | :--- |
| **Location** | Inside JSX | Outside JSX (cleaner) |
| **Performance** | New function every render | Slightly better (if memoized) |
| **Readability** | Cluttered JSX | Separated logic |

**Simplification Code:**

```jsx
// --- BASIC: Cluttered JSX ---
const TodoList = ({ items }) => {
  return (
    <ul>
      {items.map(item => (
        <li key={item.id}>
          {item.title}
          {/* Logic is mixed with HTML structure */}
          <button onClick={() => {
            console.log('Deleting', item.id);
            api.delete(item.id);
          }}>
            Delete
          </button>
        </li>
      ))}
    </ul>
  );
};

// --- MODERATE: Curried Handler ---
const TodoList = ({ items }) => {
  // Define logic outside. Takes ID, returns the click function.
  const handleDelete = (id) => () => {
    console.log('Deleting', id);
    api.delete(id);
  };

  return (
    <ul>
      {items.map(item => (
        <li key={item.id}>
          {item.title}
          {/* JSX remains clean */}
          <button onClick={handleDelete(item.id)}>
            Delete
          </button>
        </li>
      ))}
    </ul>
  );
};
```
**Why it simplifies:** It separates your "Visual" code (JSX) from your "Logic" code (Handlers). This makes files much easier to scan and understand.

---

### **64. Component Structure: Nested Ternaries vs. Early Returns**

**Basic (Nested Ternaries):**
You try to handle all loading/error/success logic inside one giant `return` statement using nested ternaries. It becomes a "pyramid of doom" that is hard to read.

**Moderate (Early Returns / Guard Clauses):**
You handle edge cases (loading, error) at the top of the component with `return`. The main "Happy Path" rendering sits at the bottom, un-indented and clean.

| Feature | Basic Implementation | Moderate Implementation |
| :--- | :--- | :--- |
| **Readability** | Low (Deep nesting) | High (Linear flow) |
| **Logic Flow** | "Jumping around" | "Top to Bottom" |
| **Debugging** | Hard to find the active path | Easy to check conditions |

**Simplification Code:**

```jsx
// --- BASIC: Pyramid of Doom (Hard to Read) ---
const UserProfile = ({ user, loading, error }) => {
  return (
    <div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <Error message={error} />
      ) : user ? (
        <div>
          <h1>{user.name}</h1>
          <p>{user.email}</p>
        </div>
      ) : (
        <EmptyState />
      )}
    </div>
  );
};

// --- MODERATE: Early Returns (Clean Flow) ---
const UserProfile = ({ user, loading, error }) => {
  // 1. Handle Loading
  if (loading) return <Spinner />;
  
  // 2. Handle Error
  if (error) return <Error message={error} />;
  
  // 3. Handle Empty
  if (!user) return <EmptyState />;

  // 4. Happy Path (Main Render) - No nesting!
  return (
    <div>
      <h1>{user.name}</h1>
      <p>{user.email}</p>
    </div>
  );
};
```
**Why it simplifies:** You turn complex conditional logic into a simple checklist. You read the code top-to-bottom, just like a story, without mentally tracking brackets.

---

### **65. Prop Passing: Individual Props vs. The Spread Operator**

**Basic (Explicit Listing):**
You have a generic `Button` component. You manually list every single prop it needs (`type`, `onClick`, `className`, `disabled`, etc.). If you add a new feature, you have to update the component signature and the calling location.

**Moderate (Rest Parameters `...rest`):**
You group all standard HTML attributes into a `...rest` prop and pass them down automatically. You only explicitly pull out the "special" props that need custom logic.

| Feature | Basic Implementation | Moderate Implementation |
| :--- | :--- | :--- |
| **Flexibility** | Rigid (Fixed props) | Flexible (Accepts any HTML attr) |
| **Maintenance** | High (Add prop -> update 2 places) | Low (Auto-passes through) |
| **Code Volume** | Verbose | Concise |

**Simplification Code:**

```jsx
// --- BASIC: Repetitive (Rigid) ---
// Button.jsx
const Button = ({ type, onClick, className, disabled, children }) => {
  return (
    <button 
      type={type} 
      onClick={onClick} 
      className={className} 
      disabled={disabled}
    >
      {children}
    </button>
  );
};

// Usage
<Button type="submit" onClick={fn} className="btn" disabled={false}>Save</Button>


// --- MODERATE: Spread Operator (Flexible) ---
// Button.jsx
const Button = ({ children, variant, ...rest }) => {
  // We pull out 'children' and 'variant' because they need custom logic.
  // '...rest' captures EVERYTHING else (onClick, type, disabled, id, data-*)
  
  return (
    <button className={`btn btn-${variant}`} {...rest}>
      {children}
    </button>
  );
};

// Usage
// We can pass standard HTML props without defining them in the component!
<Button variant="primary" type="submit" id="save-btn" autoFocus>
  Save
</Button>
```
**Why it simplifies:** It creates "Transparent Wrappers". Your custom components behave exactly like native HTML elements, accepting standard attributes (`id`, `autoFocus`, `aria-label`) without you having to write code for each one.

<!-- examples:start -->
## More examples & practice

These examples show the stale closure in a timer, what the `0 &&` trap really renders, why a curried handler is not a performance fix (and what is), the "rendered fewer hooks" mistake with early returns, and a typed transparent button.

### Example 1 — A stale closure inside setInterval
The quick example shows two updates in one click. The more painful version of the same bug happens in timers, where the callback keeps the value from the first render.
```tsx
import { useEffect, useState } from "react";

// BUG: the interval callback always sees count = 0
function BrokenCounter() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setCount(count + 1), 1000);   // count is captured as 0
    return () => clearInterval(id);
  }, []);                                                       // effect runs once
  return <p>{count}</p>;
}

// FIX: a functional update reads the latest state, so no dependency is needed
function Counter() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setCount(c => c + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return <p>{count}</p>;
}
```
```text
BrokenCounter: 0, 1, 1, 1, 1 ...   (always sets 0 + 1)
Counter:       0, 1, 2, 3, 4 ...
```
The same fix applies to objects and arrays when several updates are queued together:
```tsx
const [todos, setTodos] = useState<string[]>([]);
const addTwo = () => {
  setTodos(prev => [...prev, "A"]);
  setTodos(prev => [...prev, "B"]);     // sees the list that already contains "A"
};
```
**Why it matters:** with a functional update the effect has no dependency on `count`, so the interval is not recreated every second.

### Example 2 — What `&&` renders for 0, NaN and empty strings
React skips `false`, `null`, `undefined` and `true`, but it prints `0` and `NaN`. An empty string prints nothing visible, which can hide the problem.
```tsx
function Inbox({ messages }: { messages: string[] }) {
  return (
    <div>
      {messages.length && <ul>{messages.map(m => <li key={m}>{m}</li>)}</ul>}
    </div>
  );
}

// <Inbox messages={[]} />   renders:  <div>0</div>
```
Three correct versions:
```tsx
// 1. compare explicitly (best)
{messages.length > 0 && <MessageList items={messages} />}

// 2. ternary with a real else branch
{messages.length > 0 ? <MessageList items={messages} /> : <EmptyState />}

// 3. convert to boolean
{Boolean(messages.length) && <MessageList items={messages} />}
```
```text
messages = []        -> bug version shows "0"; fixed versions show nothing (or EmptyState)
messages = ["Hi"]    -> all versions show the list
```
**Why it matters:** a ternary also gives you a natural place for the empty state, which `&&` does not.

### Example 3 — Curried handlers do not stop re-renders; memo plus stable callbacks do
The note says a curried handler is "slightly better if memoized", but `handleDelete(item.id)` still creates a new function on every render. What really helps is a memoized item with a stable callback.
```tsx
import { memo, useCallback, useState } from "react";

interface Todo { id: number; title: string }

const TodoRow = memo(function TodoRow({ todo, onDelete }: { todo: Todo; onDelete: (id: number) => void }) {
  console.log("render row", todo.id);
  return (
    <li>
      {todo.title}
      <button onClick={() => onDelete(todo.id)}>Delete</button>   {/* cheap: only created in a child that re-renders rarely */}
    </li>
  );
});

export function TodoList({ initial }: { initial: Todo[] }) {
  const [todos, setTodos] = useState(initial);
  const [filter, setFilter] = useState("");

  const handleDelete = useCallback((id: number) => {
    setTodos(prev => prev.filter(t => t.id !== id));   // functional update, so no dependency on todos
  }, []);

  return (
    <>
      <input value={filter} onChange={e => setFilter(e.target.value)} />
      <ul>
        {todos.map(t => <TodoRow key={t.id} todo={t} onDelete={handleDelete} />)}
      </ul>
    </>
  );
}
```
```text
type in the filter box   -> TodoList re-renders, no "render row" logs (props did not change)
delete todo 2            -> only the list changes; rows 1 and 3 are skipped by memo
```
**Why it matters:** the child gets the same `onDelete` function every time, and the id is passed by the child itself, so no curry is needed.

### Example 4 — Early returns must come after all hooks
Guard clauses make the happy path flat, but a `return` placed before a hook changes the number of hooks between renders and React throws.
```tsx
import { useMemo } from "react";

interface Props { user: { name: string; tags: string[] } | null; loading: boolean }

// BUG: useMemo is skipped while loading, so React sees fewer hooks on that render
function ProfileBroken({ user, loading }: Props) {
  if (loading) return <p>Loading...</p>;
  const label = useMemo(() => user?.tags.join(", "), [user]);   // hook after a conditional return
  return <p>{user?.name}: {label}</p>;
}

// FIX: call every hook first, then return early
function Profile({ user, loading }: Props) {
  const label = useMemo(() => user?.tags.join(", ") ?? "", [user]);

  if (loading) return <p>Loading...</p>;
  if (!user) return <p>No user found.</p>;

  return <p>{user.name}: {label}</p>;
}
```
```text
ProfileBroken after loading finishes:
Error: Rendered more hooks than during the previous render.
```
**Why it matters:** the rule is simple: hooks at the top, guards below them.

### Example 5 — A transparent button with typed rest props
Spreading `...rest` is only safe when TypeScript knows which props are valid. `ComponentPropsWithoutRef<"button">` gives the component every native button prop.
```tsx
import type { ComponentPropsWithoutRef } from "react";

type ButtonProps = ComponentPropsWithoutRef<"button"> & {
  variant?: "primary" | "danger";
};

export function Button({ variant = "primary", className, type = "button", ...rest }: ButtonProps) {
  // type defaults to "button" so it does not submit forms by accident
  // {...rest} comes last, but className is merged before it so it is not overwritten
  return <button type={type} className={`btn btn-${variant} ${className ?? ""}`.trim()} {...rest} />;
}

// <Button variant="danger" onClick={remove} aria-label="Delete item" data-testid="del">Delete</Button>
// <Button colour="red">     -> TypeScript error: "colour" does not exist
```
```text
<button type="button" class="btn btn-danger" aria-label="Delete item" data-testid="del">Delete</button>
```
> [!WARNING]
> If `{...rest}` is placed after `className=...` in the JSX, a `className` inside `rest` would replace your merged class. Pull `className` out of the props first, as above.

**Why it matters:** wrapper components stay in sync with native HTML attributes automatically, and the compiler still catches typos.

### Practice
1. Predict the output after one click: `setCount(count + 1); setCount(c => c + 1); setCount(count + 1);` with `count` starting at 0.
   **Answer:** `1`. The queue is: set to 1, then update 1 to 2, then set to 1 (it uses the old `count`, which is 0). The last update wins, so the result is 1.
2. Rewrite `{cart.total && <Total value={cart.total} />}` so that a total of 0 shows "Free".
   **Answer:** `{cart.total > 0 ? <Total value={cart.total} /> : <span>Free</span>}`
<!-- examples:end -->
