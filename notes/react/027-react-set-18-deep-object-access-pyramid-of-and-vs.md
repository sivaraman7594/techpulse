<!-- part: Sets 17–22 — Everyday Patterns, Basic to Advanced -->
# React Interview Set 18 — Optional Chaining, Nullish Coalescing & CSS Modules
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five basic-vs-moderate comparisons that replace verbose or fragile code with a safer language or React feature. The big one: use `?.` and `??` instead of `&&` chains and `||` defaults.

```mermaid
flowchart LR
    A["Set 18 topics"] --> B["66 Deep access"]
    A --> C["67 Default values"]
    A --> D["68 CSS scoping"]
    A --> E["69 State shape"]
    A --> F["70 Component config"]
    B --> B1["&& pyramid to ?."]
    C --> C1["|| to ??"]
    D --> D1["Inline to CSS Modules"]
    E --> E1["Many states to one object"]
    F --> F1["Hardcoding to config object"]
```

### Key points
- **Optional chaining `?.`** stops at null or undefined and returns undefined instead of throwing.
- **Nullish coalescing `??`** falls back only for null or undefined, so `0` and `""` survive.
- **`||` default** replaces every falsy value, which silently turns a count of 0 into the default.
- **CSS Modules** scope class names per file, avoiding global collisions that plain CSS causes.
- **Inline styles** cannot express hover, media queries or pseudo-classes.
- **Grouped object state** keeps related fields together; update immutably with spread.
- **Configuration objects** drive repeated UI (menus, tabs, fields) from data instead of copy-pasted JSX.
- **Pattern** across the set: move complexity out of JSX and into data or language features.

### Quick example
```tsx
const user = { address: null, cart: { count: 0 } };

const city = user?.address?.city ?? "Unknown"; // "Unknown" (no crash)
const a = user.cart.count || 10;               // 10  (bug: 0 is falsy)
const b = user.cart.count ?? 10;               // 0   (correct)
```

> [!TIP]
> Interviewers love the `||` vs `??` trap: say that `??` is right whenever 0, false or an empty string are valid values.
<!-- visual:end -->

Here are five more comparisons focusing on **Syntax Sugar, Logic Safety, State Organization, Styling Scoping, and Component Patterns**.

---

### **66. Deep Object Access: "Pyramid of AND" vs. Optional Chaining**

**Basic (Logical AND `&&`):**
You try to access a property deep inside an object (e.g., `user.address.city`). If `user` or `address` is null, the app crashes. You defensively check every level with `&&`.

**Moderate (Optional Chaining `?.`):**
You use the modern JavaScript operator `?.`. It automatically stops and returns `undefined` if it hits a null value, preventing crashes.

| Feature | Basic Implementation | Moderate Implementation |
| :--- | :--- | :--- |
| **Safety** | Prone to "Cannot read property of null" | Crash-proof |
| **Readability** | Verbose and messy | Clean and linear |
| **Code Length** | Grows with depth | Stays constant |

**Simplification Code:**

```jsx
// --- BASIC: The Pyramid of AND (Ugly) ---
const UserCity = ({ user }) => {
  return (
    <div>
      {/* Have to check user, then address, then city */}
      City: {user && user.address && user.address.city ? user.address.city : 'Unknown'}
    </div>
  );
};

// --- MODERATE: Optional Chaining (Clean) ---
const UserCity = ({ user }) => {
  return (
    <div>
      {/* If any part is null, it stops and returns undefined */}
      City: {user?.address?.city ?? 'Unknown'}
    </div>
  );
};
```
**Why it simplifies:** It eliminates an entire category of runtime crashes. You don't have to mentally trace "Is this object defined?" every time you write a line of code.

---

### **67. Default Values: OR Operator vs. Nullish Coalescing**

**Basic (OR Operator `||`):**
You use `||` to provide a fallback. However, `||` triggers for *falsy* values (like `0` or empty string `""`). This causes bugs where legitimate data (like a count of 0) is overwritten by the default.

**Moderate (Nullish Coalescing `??`):**
You use `??`. It only triggers if the value is strictly `null` or `undefined`. It respects `0` and `""` as valid data.

| Feature | Basic Implementation | Moderate Implementation |
| :--- | :--- | :--- |
| **Logic** | Checks "Is it Truthy?" | Checks "Is it Null/Undefined?" |
| **Data Safety** | Overwrites valid falsy data | Preserves valid falsy data |
| **Bug Risk** | High (Silent data loss) | Low (Precise logic) |

**Simplification Code:**

```jsx
// --- BASIC: OR Operator (Dangerous) ---
const Quantity = ({ count }) => {
  // If count is 0 (Out of Stock), this displays 10 (Default)! 
  // because 0 is falsy.
  const displayCount = count || 10;

  return <span>Items: {displayCount}</span>;
};

// --- MODERATE: Nullish Coalescing (Correct) ---
const Quantity = ({ count }) => {
  // If count is 0, it stays 0.
  // If count is null/undefined, it becomes 10.
  const displayCount = count ?? 10;

  return <span>Items: {displayCount}</span>;
};
```
**Why it simplifies:** It makes your business logic more accurate. You don't have to write special exceptions for numbers that might be zero.

---

### **68. CSS Scoping: Inline Styles vs. CSS Modules**

**Basic (Inline Style Object):**
You write styles inside JavaScript objects (`style={{ color: 'red' }}`). This makes code messy, hard to override with media queries, and kills performance (React re-renders the style object constantly).

**Moderate (CSS Modules):**
You write standard CSS in a separate file. Webpack generates a unique class name (e.g., `Button_error_ax712`) so styles don't leak out, but you write normal CSS syntax.

| Feature | Basic Implementation | Moderate Implementation |
| :--- | :--- | :--- |
| **Syntax** | JS Objects (CamelCase) | Standard CSS (Kebab-case) |
| **Media Queries** | Impossible | Supported |
| **Conflicts** | None (Inline) | None (Generated unique names) |

**Simplification Code:**

```jsx
// --- BASIC: Inline Styles (Messy) ---
const ErrorBox = () => {
  return (
    <div style={{ 
      backgroundColor: '#fee', 
      borderLeft: '5px solid red', 
      padding: '10px',
      // Cannot do hover states or media queries easily here
    }}>
      Error occurred!
    </div>
  );
};

// --- MODERATE: CSS Modules (Professional) ---
import styles from './ErrorBox.module.css';
// CSS File: .errorBox { background: #fee; border-left: 5px solid red; }

const ErrorBox = () => {
  return (
    // Class name is scoped to this file automatically
    <div className={styles.errorBox}>
      Error occurred!
    </div>
  );
};
```
**Why it simplifies:** You use the full power of CSS (pseudo-classes, animations, variables) while keeping your React component code clean and readable.

---

### **69. State Organization: Multiple States vs. Grouped Object**

**Basic (Atomic State):**
You create a separate `useState` hook for every single form field or setting. This creates "props explosion" when passing data down and bloats the top of your component file.

**Moderate (Grouped State):**
You combine related fields into a single object state. This makes it easier to reset the form (just set the object back to initial state) and pass data around.

| Feature | Basic Implementation | Moderate Implementation |
| :--- | :--- | :--- |
| **Lines of Code** | High (Many useState calls) | Low (One useState call) |
| **Reset Logic** | Complex (Set 5 different setters) | Simple (Set 1 object) |
| **Data Passing** | Pass 5 separate props | Pass 1 state object |

**Simplification Code:**

```jsx
// --- BASIC: Scattered State (Verbose) ---
const SignupForm = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');

  const resetForm = () => {
    setEmail('');
    setPassword('');
    setFirstName('');
    setLastName('');
  };
  // ... handlers
};

// --- MODERATE: Grouped State (Concise) ---
const SignupForm = () => {
  const [formData, setFormData] = useState({
    email: '', password: '', firstName: '', lastName: ''
  });

  const handleChange = (e) => {
    // One handler for all inputs
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const resetForm = () => {
    setFormData({ email: '', password: '', firstName: '', lastName: '' });
  };
};
```
**Why it simplifies:** It reduces "hook clutter" at the top of your component and makes logic like "Clear All" or "Save All" trivial to implement.

---

### **70. Component Config: Hardcoding vs. Configuration Objects**

**Basic (Repeated Props):**
You have a reusable component (like a Table or Button) that accepts many optional parameters. You end up writing long lists of props or repeating similar JSX structures.

**Moderate (Config/Props Object):**
You define a configuration object or array of objects that drives the rendering. The component simply maps over this config.

| Feature | Basic Implementation | Moderate Implementation |
| :--- | :--- | :--- |
| **Repetition** | High (Copy-paste JSX) | Low (Data-driven) |
| **Maintenance** | Edit JSX manually | Edit JSON/Array |
| **Dynamic** | Hard to generate from API | Easy to generate |

**Simplification Code:**

```jsx
// --- BASIC: Repetitive JSX (Hardcoded) ---
const ActionMenu = () => {
  return (
    <div className="menu">
      <button onClick={handleEdit}>Edit</button>
      <button onClick={handleDelete}>Delete</button>
      <button onClick={handleArchive}>Archive</button>
      {/* To add a new button, you must edit JSX */}
    </div>
  );
};

// --- MODERATE: Config Driven (Flexible) ---
const ActionMenu = () => {
  const actions = [
    { label: 'Edit', onClick: handleEdit, icon: 'pencil' },
    { label: 'Delete', onClick: handleDelete, icon: 'trash', danger: true },
    { label: 'Archive', onClick: handleArchive, icon: 'box' },
  ];

  return (
    <div className="menu">
      {actions.map(action => (
        <button 
          key={action.label} 
          onClick={action.onClick}
          className={action.danger ? 'btn-danger' : ''}
        >
          {action.label}
        </button>
      ))}
    </div>
  );
};
```
**Why it simplifies:** It moves the logic from "Imperative" (how to draw the buttons) to "Declarative" (what buttons to draw). Adding a new feature becomes a data entry task, not a coding task.

<!-- examples:start -->
## More examples & practice

These examples cover the other forms of optional chaining, a table of what `||` and `??` do with every falsy value, CSS Modules with hover and media queries, a typed grouped form state, and a typed config array that drives the UI.

### Example 1 — Optional chaining on arrays, methods and with TypeScript types
The quick example only shows property access. `?.` also works for index access and for calling a function that may not exist.
```ts
interface Order { total: number }
interface Customer {
  name: string;
  address?: { city?: string };
  orders?: Order[];
  onVip?: () => void;
}

const c: Customer = { name: "Asha" };

const city = c.address?.city ?? "Unknown";        // "Unknown"
const firstTotal = c.orders?.[0]?.total;          // undefined (no orders property)
c.onVip?.();                                      // does nothing, no crash

const full: Customer = { name: "Ben", orders: [{ total: 25 }], address: { city: "Leeds" } };
console.log(full.orders?.[0]?.total, full.address?.city);
```
```text
Unknown
undefined
25 Leeds
```
> [!TIP]
> If the type says a property is required, do not add `?.` just to silence an error. It hides a real bug. Use `?.` where the data can truly be missing (optional fields, API responses, maps).

**Why it matters:** in TypeScript, `address?:` in the type and `?.` in the code match, so the compiler checks both sides.

### Example 2 — What `||` and `??` do with each value
A small table is the fastest way to remember the difference. The code prints it.
```ts
const values = [0, "", false, null, undefined, "text"] as const;

for (const v of values) {
  console.log(JSON.stringify(v) ?? "undefined", "| ||:", v || "DEFAULT", "| ??:", v ?? "DEFAULT");
}

// Assignment forms (ES2021)
let pageSize: number | undefined = 0;
pageSize ??= 20;      // stays 0, only fills null/undefined
let name = "";
name ||= "Guest";     // becomes "Guest", fills any falsy value
```
```text
0           | ||: DEFAULT | ??: 0
""          | ||: DEFAULT | ??:
false       | ||: DEFAULT | ??: false
null        | ||: DEFAULT | ??: DEFAULT
undefined   | ||: DEFAULT | ??: DEFAULT
"text"      | ||: text    | ??: text
```
```tsx
// In a form: an empty string is a valid value that the user typed
<input value={profile.nickname ?? ""} onChange={e => setNickname(e.target.value)} />
```
> [!IMPORTANT]
> You cannot mix `??` with `||` or `&&` without parentheses: `a ?? b || c` is a syntax error. Write `(a ?? b) || c`.

**Why it matters:** use `||` when "empty" should also get the default (a blank name becomes "Guest"). Use `??` when `0`, `false` and `""` are real data.

### Example 3 — CSS Modules with hover, media queries and variants
Inline styles cannot do `:hover` or `@media`. A module file can, and the class names are still scoped to the component.
```css
/* ErrorBox.module.css */
.box {
  background: #fee;
  border-left: 5px solid #c00;
  padding: 10px;
}
.box:hover { background: #fdd; }

.compact { padding: 4px; }

.title { font-weight: 600; margin: 0 0 4px; }

@media (max-width: 600px) {
  .box { border-left-width: 3px; }
  .title { font-size: 0.9rem; }
}
```
```tsx
// ErrorBox.tsx
import clsx from "clsx";
import styles from "./ErrorBox.module.css";

interface Props { title: string; compact?: boolean; children: React.ReactNode }

export function ErrorBox({ title, compact = false, children }: Props) {
  return (
    <div className={clsx(styles.box, compact && styles.compact)} role="alert">
      <p className={styles.title}>{title}</p>
      {children}
    </div>
  );
}
```
```text
Rendered HTML:
<div class="_box_1x3k2_1 _compact_1x3k2_9" role="alert"> ... (hash differs per build)
Another file with its own ".box" gets a different hash, so the two never clash.
```
**Why it matters:** you keep normal CSS features, and class collisions between teams or files are impossible. This works the same in Vite and webpack.

### Example 4 — Grouped form state with one typed handler
One object is easy to reset, but the handler should still be typed, handle checkboxes, and never mutate state.
```tsx
import { useState, type ChangeEvent, type FormEvent } from "react";

interface SignupData {
  firstName: string;
  lastName: string;
  email: string;
  newsletter: boolean;
}

const EMPTY: SignupData = { firstName: "", lastName: "", email: "", newsletter: false };

export function SignupForm({ onSave }: { onSave: (d: SignupData) => void }) {
  const [form, setForm] = useState<SignupData>(EMPTY);

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const { name, type, value, checked } = e.target;
    setForm(prev => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSave(form);
    setForm(EMPTY);                       // one line resets every field
  }

  return (
    <form onSubmit={handleSubmit}>
      <input name="firstName" value={form.firstName} onChange={handleChange} placeholder="First name" />
      <input name="lastName"  value={form.lastName}  onChange={handleChange} placeholder="Last name" />
      <input name="email" type="email" value={form.email} onChange={handleChange} placeholder="Email" />
      <label>
        <input name="newsletter" type="checkbox" checked={form.newsletter} onChange={handleChange} />
        Newsletter
      </label>
      <button>Save</button>
    </form>
  );
}
```
```text
Type "Asha" in firstName   -> form = { firstName: "Asha", lastName: "", email: "", newsletter: false }
Submit                    -> onSave called with that object, form returns to EMPTY
```
> [!TIP]
> If the fields start depending on each other (for example, changing country clears the state field), switch to `useReducer`, or use a form library.

**Why it matters:** `name` must match a key of `SignupData`, which is easy to check as the form grows.

### Example 5 — A typed config array that drives the UI
When the same markup repeats, describe the differences as data. With `satisfies`, TypeScript checks each entry and still remembers the exact keys.
```tsx
import type { ReactNode } from "react";

interface FieldConfig {
  name: string;
  label: string;
  type: "text" | "email" | "number";
  required?: boolean;
  adminOnly?: boolean;
}

const FIELDS = [
  { name: "name",   label: "Full name", type: "text",   required: true },
  { name: "email",  label: "Email",     type: "email",  required: true },
  { name: "salary", label: "Salary",    type: "number", adminOnly: true },
] as const satisfies readonly FieldConfig[];

export function DynamicFields({ isAdmin }: { isAdmin: boolean }): ReactNode {
  return FIELDS
    .filter(f => isAdmin || !("adminOnly" in f && f.adminOnly))
    .map(f => (
      <label key={f.name}>
        {f.label}
        <input name={f.name} type={f.type} required={"required" in f && f.required} />
      </label>
    ));
}
```
```text
isAdmin = false -> inputs: Full name, Email
isAdmin = true  -> inputs: Full name, Email, Salary
```
**Why it matters:** adding a field is a one-line data change, and the same array could come from an API or be reused to validate the form.

### Practice
1. Predict: `const qty = 0; console.log(qty || 5, qty ?? 5);`
   **Answer:** `5 0`
2. Convert `style={{ color: "red" }}` that must turn blue on hover into a CSS Module version.
   **Answer:** CSS file: `.link { color: red; } .link:hover { color: blue; }`, and in the component `import styles from "./Link.module.css"; <a className={styles.link}>...</a>`.
<!-- examples:end -->
