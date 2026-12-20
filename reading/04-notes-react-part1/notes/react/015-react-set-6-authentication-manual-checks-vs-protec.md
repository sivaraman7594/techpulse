<!-- part: Interview Q&A -->
# React Set 6 - Authentication: Manual Checks vs. Protected Routes, Search Inputs: Immediate Events vs. Debou…
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Questions 17 to 20 of the React series, each a basic vs advanced pair: manual auth checks vs a ProtectedRoute wrapper, immediate search events vs debouncing, ref prop drilling vs forwardRef, and static ARIA attributes vs focus management in modals. The theme is centralizing logic and avoiding wasted work or inaccessible UI.

```mermaid
flowchart TD
    A["React set 6"] --> Q17["17 Authentication"]
    A --> Q18["18 Search input"]
    A --> Q19["19 Component refs"]
    A --> Q20["20 Accessibility"]
    Q17 --> R17["ProtectedRoute wrapper, redirect to login"]
    Q18 --> R18["Debounce, one call per pause"]
    Q19 --> R19["forwardRef, parent focuses child input"]
    Q20 --> R20["Focus into modal, restore on close"]
```

### Key points
- **Manual checks**: an `if (!user) return <Navigate to="/login" />` in every page duplicates code, is easy to forget on new pages and can flicker.
- **ProtectedRoute**: one wrapper component guards each route in the router, so adding a page is just wrapping it; use `replace` on the redirect.
- **Immediate search events**: an effect on every keystroke fires one request per character (R, Re, Rea...), wasting server work and causing race conditions.
- **Debouncing**: `useDebouncedValue(query, 500)` or a custom hook triggers the search only after typing pauses.
- **Ref prop drilling**: passing `inputRef` is non-standard because `ref` is not a normal prop on function components in older React.
- **forwardRef**: `React.forwardRef((props, ref) => <input ref={ref} />)` lets the parent call `myRef.current.focus()`.
- **Static ARIA only**: `aria-label` and `role` do not decide where keyboard focus goes after a modal opens or closes.
- **Focus management**: focus the dialog (`tabIndex={-1}`, `role="dialog"`, `aria-modal`) on open and return focus to the trigger on close; this is critical for screen reader users.

### Quick example
```tsx
import { useContext } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

function ProtectedRoute({ children }: { children: JSX.Element }) {
  const user = useContext(AuthContext);
  return user ? children : <Navigate to="/login" replace />;
}

<Routes>
  <Route path="/login" element={<LoginPage />} />
  <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
</Routes>
// Output: an anonymous visit to /dashboard redirects to /login
```

> [!TIP]
> Always state that front-end route guards are only UX, not security; the API must verify tokens and roles. For search, mention debouncing to cut requests and avoid race conditions.
<!-- visual:end -->

Here are four more advanced comparisons that bridge the gap between "making it work" and "engineering a robust product."

---

### **17. Authentication: Manual Checks vs. Protected Routes**

**Basic (Conditional Checks in Components):**
You manually check if the user is logged in at the top of every page or component. If they aren't, you redirect them. This leads to code duplication and "flicker" (the page briefly showing before redirecting).

**Advanced (Protected Routes / Auth Guards):**
You create a wrapper component that handles the logic once. You wrap your secure routes in this guard, ensuring clean separation between public and private areas.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Location** | `if (!user) redirect` in every component | One wrapper component |
| **Security** | Easy to forget a check on a new page | Centralized enforcement |
| **User Experience** | Content flicker before redirect | Seamless protection |

**Simplification Code:**

```jsx
// --- BASIC: Manual Checks (Tedious) ---
const Dashboard = () => {
  const user = useContext(AuthContext);
  
  // Logic scattered in every page
  if (!user) {
    return <Navigate to="/login" />;
  }

  return <h1>Dashboard Data</h1>;
};

const Settings = () => {
  const user = useContext(AuthContext);

  // Duplicated logic
  if (!user) {
    return <Navigate to="/login" />;
  }

  return <h1>Settings</h1>;
};

// --- ADVANCED: Protected Route (Clean) ---
const ProtectedRoute = ({ children }) => {
  const user = useContext(AuthContext);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

// Usage in Router configuration
<Routes>
  <Route path="/login" element={<LoginPage />} />
  {/* Cleanly wrap protected pages */}
  <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
  <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
</Routes>
```
**Why it simplifies:** You define the security rule in one place (the Router). Adding a new protected page is as simple as wrapping it in `<ProtectedRoute>`. You never forget to add the check.

---

### **18. Search Inputs: Immediate Events vs. Debouncing**

**Basic (Every Keystroke Triggers Action):**
You tie an input directly to a search API call or a heavy filter function. If the user types "React" quickly, you fire 5 API requests (`R`, `Re`, `Rea`...). This wastes server resources and creates race conditions (where the last letter arrives before the first).

**Advanced (Debouncing):**
You "wait" until the user stops typing for a specific time (e.g., 500ms) before triggering the action.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **API Calls** | 1 call per character (Expensive) | 1 call per phrase (Cheap) |
| **Performance** | Laggy UI on heavy filtering | Smooth typing experience |
| **Race Conditions** | Frequent (Old data overwriting new) | Rare |

**Simplification Code:**

```jsx
// --- BASIC: Immediate Trigger (Inefficient) ---
const SearchBasic = () => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    // fires on every single character change!
    console.log(`Searching for ${query}...`);
    // fetch(`/api/search?q=${query}`)...
  }, [query]);

  return <input onChange={(e) => setQuery(e.target.value)} />;
};

// --- ADVANCED: Debounced Hook (Efficient) ---
import { useDebouncedValue } from '@mantine/hooks'; // or custom hook

const SearchAdvanced = () => {
  const [query, setQuery] = useState('');
  // Only updates 'debouncedQuery' 500ms after user STOPS typing
  const [debouncedQuery] = useDebouncedValue(query, 500);

  useEffect(() => {
    if (debouncedQuery) {
      console.log(`Searching for ${debouncedQuery}...`);
      // fetch(`/api/search?q=${debouncedQuery}`)...
    }
  }, [debouncedQuery]); // Dependency is the debounced value

  return <input onChange={(e) => setQuery(e.target.value)} />;
};
```
**Why it simplifies:** It drastically reduces backend load and CPU usage. You stop managing complex "loading" states for every intermediate keystroke.

---

### **19. Component APIs: Ref Prop Drilling vs. Forwarding Refs**

**Basic (Ref Isolation):**
You build a reusable `CustomInput` component. You try to pass a `ref` to it from the parent to focus the input, but it doesn't work because React components don't pass `ref` as a prop by default. You end up creating awkward prop names like `inputRef`.

**Advanced (forwardRef):**
You use `forwardRef` to allow the parent component to pass a ref directly through your custom component to a DOM element inside it.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Ref Access** | Broken (Ref points to component instance) | Working (Ref points to DOM) |
| **Prop Naming** | Non-standard (`innerRef`, `inputRef`) | Standard (`ref`) |
| **Library Compatible** | Hard to integrate with 3rd party libs | Works seamlessly |

**Simplification Code:**

```jsx
// --- BASIC: Ref Prop Drilling (Awkward) ---
// Parent
const App = () => {
  const myRef = useRef();
  return <CustomInput inputRef={myRef} />; // Not standard 'ref'
};

// Child
const CustomInput = ({ inputRef }) => {
  return <input ref={inputRef} />;
};


// --- ADVANCED: forwardRef (Standard) ---
const CustomInput = React.forwardRef((props, ref) => {
  // 'ref' is the second argument provided by React
  return <input ref={ref} {...props} />;
});

// Parent
const App = () => {
  const myRef = useRef();
  
  const focusInput = () => {
    myRef.current.focus(); // Works perfectly!
  };

  return (
    <>
      <CustomInput ref={myRef} />
      <button onClick={focusInput}>Focus</button>
    </>
  );
};
```
**Why it simplifies:** Your components behave like native HTML elements. It makes your component library much more "React-native" and easier for other developers to use without learning custom prop names.

---

### **20. Accessibility: Manual Attributes vs. Focus Management**

**Basic (Static Attributes):**
You add `aria-label` and `role` attributes manually. While good, it doesn't handle the dynamic nature of accessibility, like where the keyboard focus goes after a modal closes.

**Advanced (Focus Management):**
When a modal opens, you move the keyboard focus *into* the modal. When it closes, you return focus to the button that opened it. This is critical for screen reader users.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **A11y Scope** | Static Labels | Interactive Flow |
| **Keyboard User** | Lost (Focus trapped in background) | Guided (Focus moves logically) |
| **Complexity** | Low (Just HTML attributes) | Medium (Requires Refs & effects) |

**Simplification Code:**

```jsx
// --- BASIC: Static Modal (Inaccessible Focus) ---
const ModalBasic = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="overlay">
      <div className="content">
        {/* User has to tab 10 times to get here from the mouse click */}
        <input placeholder="Name" />
        <button onClick={onClose}>Close</button>
      </div>
    </div>
  );
};

// --- ADVANCED: Focus Trap & Restoration ---
import { useEffect, useRef } from 'react';

const ModalAdvanced = ({ isOpen, onClose, triggerRef }) => {
  const modalRef = useRef();

  useEffect(() => {
    if (isOpen) {
      // 1. Move focus INTO the modal
      modalRef.current.focus();
      
      // (Optional) Add event listener for 'Escape' key
    } else {
      // 2. Restore focus back to the TRIGGER when closed
      if (triggerRef && triggerRef.current) {
        triggerRef.current.focus();
      }
    }
  }, [isOpen, triggerRef]);

  if (!isOpen) return null;

  return (
    <div className="overlay">
      {/* tabIndex={-1} allows a div (or focused element) to receive programmatic focus */}
      <div 
        ref={modalRef} 
        tabIndex={-1} 
        role="dialog" 
        aria-modal="true"
      >
        <input placeholder="Name" />
        <button onClick={onClose}>Close</button>
      </div>
    </div>
  );
};
```
**Why it simplifies:** It transforms your app from "visual only" to "usable by everyone." In real-world enterprise applications, this isn't optional; it's a legal requirement. Using advanced patterns ensures you meet these standards without hacking the DOM.
