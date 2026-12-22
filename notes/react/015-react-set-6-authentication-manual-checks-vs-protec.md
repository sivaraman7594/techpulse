<!-- part: Sets 2–9 — Core Patterns, Basic vs Advanced -->
# React Interview Set 6 — Protected Routes, Debouncing, forwardRef & Focus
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

<!-- examples:start -->
## More examples & practice

This note covers route guards, debouncing, refs and focus management at a basic level. These examples add the missing real-world parts: an auth state that avoids the "flicker", role-based guards that return the user to the page they wanted, a tested debounce hook, typed refs (including React 19) and a modal with a real focus trap.

### Example 1 — Auth context with a loading state (no login flicker)
The note's guard checks `if (!user)`. On a page reload `user` is `null` for a moment while the app asks the server who you are, so a logged-in user is wrongly sent to `/login`. A three-state status fixes that.
```tsx
import { createContext, ReactNode, useContext, useEffect, useState } from "react";

type User = { id: number; name: string; role: "user" | "admin" };

type AuthState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "authenticated"; user: User };

const AuthContext = createContext<AuthState>({ status: "loading" });
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    // The session cookie tells the server who we are
    fetch("/api/me", { credentials: "include", signal: controller.signal })
      .then(res => (res.ok ? (res.json() as Promise<User>) : null))
      .then(user => setAuth(user ? { status: "authenticated", user } : { status: "anonymous" }))
      .catch(err => {
        if (err.name !== "AbortError") setAuth({ status: "anonymous" });
      });
    return () => controller.abort();
  }, []);

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}
```
```text
Reload /dashboard while logged in:
t=0 ms    status "loading"        -> guard shows "Checking session..."
t=120 ms  status "authenticated"  -> Dashboard renders (no redirect to /login)
```
**Why it matters:** "not known yet" and "not logged in" are different states, and treating them as the same causes the flicker the note describes.

### Example 2 — A guard with roles that sends you back after login
The note's `ProtectedRoute` wraps each element. As a layout route it can guard a whole group of pages with one line, support roles, and remember where the user was going.
```tsx
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./auth";   // from Example 1

export function RequireAuth({ roles }: { roles?: Array<"user" | "admin"> }) {
  const auth = useAuth();
  const location = useLocation();

  if (auth.status === "loading") return <p>Checking session...</p>;

  if (auth.status === "anonymous") {
    // Remember the page the user asked for
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roles && !roles.includes(auth.user.role)) {
    return <Navigate to="/forbidden" replace />;
  }
  return <Outlet />;               // render the child routes
}

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? "/dashboard";

  async function onSubmit() {
    await fetch("/api/login", { method: "POST", credentials: "include" /* ...body */ });
    navigate(from, { replace: true });          // back to where they were going
  }
  return <button onClick={onSubmit}>Sign in</button>;
}

export const AppRoutes = () => (
  <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/forbidden" element={<h1>No access</h1>} />

    <Route element={<RequireAuth />}>                      {/* any signed-in user */}
      <Route path="/dashboard" element={<h1>Dashboard</h1>} />
      <Route path="/settings" element={<h1>Settings</h1>} />
    </Route>

    <Route element={<RequireAuth roles={["admin"]} />}>    {/* admins only */}
      <Route path="/admin" element={<h1>Admin</h1>} />
    </Route>
  </Routes>
);
```
```text
Anonymous user opens /settings -> redirected to /login
Signs in                       -> sent to /settings (not just /dashboard)
Normal user opens /admin       -> redirected to /forbidden
```
> [!IMPORTANT]
> As the note says, this is only user experience. The API must check the token and the role on every request.

**Why it matters:** adding a page to a group is a single `<Route>` line, so nobody can forget the check.

### Example 3 — A debounce hook and a test that proves it works
The note imports `useDebouncedValue` from a library. Writing it yourself takes six lines, and fake timers let you prove it only fires after the pause.
```tsx
// useDebouncedValue.ts
import { useEffect, useState } from "react";

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);       // typing again cancels the previous timer
  }, [value, delayMs]);
  return debounced;
}
```
```tsx
// useDebouncedValue.test.ts
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useDebouncedValue } from "./useDebouncedValue";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test("updates only after the delay with no new input", () => {
  const { result, rerender } = renderHook(({ q }) => useDebouncedValue(q, 500), {
    initialProps: { q: "" },
  });

  rerender({ q: "R" });
  rerender({ q: "Re" });
  rerender({ q: "React" });

  act(() => { vi.advanceTimersByTime(499); });
  expect(result.current).toBe("");              // still waiting

  act(() => { vi.advanceTimersByTime(1); });
  expect(result.current).toBe("React");         // one update, last value only
});
```
```text
 PASS  useDebouncedValue.test.ts
   updates only after the delay with no new input
```
**Why it matters:** the test shows the three intermediate values ("R", "Re") never reach the API.

### Example 4 — Passing a ref to a custom input: forwardRef and React 19
The note's `forwardRef` has no types, and React 19 makes it optional. Here are both versions with TypeScript.
```tsx
import { ComponentProps, ComponentPropsWithoutRef, forwardRef, useRef } from "react";

type FieldProps = { label: string };

// React 18 and earlier: forwardRef
export const TextField = forwardRef<HTMLInputElement, ComponentPropsWithoutRef<"input"> & FieldProps>(
  function TextField({ label, ...inputProps }, ref) {
    return (
      <label>
        {label}
        <input ref={ref} {...inputProps} />
      </label>
    );
  }
);

// React 19: ref is a normal prop on function components
export function TextField19({ label, ref, ...inputProps }: ComponentProps<"input"> & FieldProps) {
  return (
    <label>
      {label}
      <input ref={ref} {...inputProps} />
    </label>
  );
}

export function SignupPage() {
  const emailRef = useRef<HTMLInputElement>(null);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!emailRef.current?.value) emailRef.current?.focus();   // jump to the empty field
  }

  return (
    <form onSubmit={onSubmit}>
      <TextField ref={emailRef} label="Email" type="email" />
      <button>Continue</button>
    </form>
  );
}
```
```text
Click "Continue" with an empty email -> the Email input gets keyboard focus
```
**Why it matters:** the parent can focus the real `<input>`, and the custom component still accepts every normal input prop (`type`, `placeholder`, `aria-*`).

### Example 5 — An accessible dialog: focus in, Tab trap, Escape, focus back
The note moves focus in and out, but its effect also runs on the first render while `isOpen` is `false`, which would move focus to the trigger button when the page loads. This version only acts while the dialog is open, keeps Tab inside it and restores focus on close.
```tsx
import { ReactNode, useEffect, useId, useRef } from "react";

type DialogProps = { open: boolean; onClose: () => void; title: string; children: ReactNode };

const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function Dialog({ open, onClose, title, children }: DialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  // Keep the latest onClose without re-running the focus effect
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    if (!open) return;                                   // nothing to do while closed
    const dialog = dialogRef.current!;
    const opener = document.activeElement as HTMLElement | null;   // the trigger button
    dialog.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") return onCloseRef.current();
      if (e.key !== "Tab") return;

      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return e.preventDefault();
      const first = items[0];
      const last = items[items.length - 1];

      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
        e.preventDefault();
        last.focus();                                    // wrap backwards
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();                                   // wrap forwards
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      opener?.focus();                                   // restore focus on close
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="overlay">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <h2 id={titleId}>{title}</h2>
        {children}
        <button onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
```
```text
Tab from the last button  -> focus goes to the first control inside the dialog
Shift+Tab from the first  -> focus goes to the last control
Escape                    -> dialog closes, focus returns to the button that opened it
```
> [!TIP]
> The native `<dialog>` element with `showModal()` gives you most of this for free. A hand-made dialog is still a common interview exercise.

**Why it matters:** keyboard and screen reader users stay inside the dialog while it is open and do not lose their place when it closes.

### Practice
1. In Example 1, why is `{ status: "loading" }` not treated like `anonymous` in the guard?
   **Answer:** Because we do not know yet whether the user is signed in. Redirecting on `loading` would send signed-in users to `/login` on every reload.
2. In Example 2, how do you allow both `"user"` and `"admin"` to open `/reports` but nobody else?
   **Answer:** Wrap it in `<Route element={<RequireAuth roles={["user", "admin"]} />}>` and put the `/reports` route inside it.
3. In Example 3, what does the test result `""` after `advanceTimersByTime(499)` prove?
   **Answer:** The debounced value does not change before the 500 ms pause is complete, even though the input value changed three times.
<!-- examples:end -->
