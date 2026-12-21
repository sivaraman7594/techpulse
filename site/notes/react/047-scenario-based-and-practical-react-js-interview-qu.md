<!-- part: Real-Time Scenarios & Challenges -->
# Scenario-Based React Interview Questions — Performance, State, Routing & Testing
> From your notes · React · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Scenario questions in seven categories (performance, state and hooks, data fetching, architecture, routing, errors, testing), each listing the concepts to name. Most answers come down to referential equality, effect cleanup and where state lives.

```mermaid
flowchart LR
    S["Scenario questions"] --> P["1 Performance"]
    S --> H["2 State and hooks"]
    S --> D["3 Data fetching"]
    S --> A["4 Architecture"]
    S --> R["5 Routing"]
    S --> E["6 Errors and debugging"]
    S --> T["7 Testing"]
    P --> P1["memo, useMemo, virtualization, lazy"]
    H --> H1["stale closure, Context, key reset"]
    D --> D1["race condition, optimistic update"]
```

### Key points
- **Laggy input:** debounce, `useMemo`, or move heavy work off the main thread.
- **Needless re-render:** new object or function props break `React.memo`; stabilize with `useMemo` and `useCallback`.
- **Massive list:** virtualize (react-window) or paginate.
- **Bundle size:** `React.lazy`, dynamic imports, tree shaking, bundle analysis.
- **Stale closure:** use the functional update or a ref.
- **Prop drilling:** Context or composition; split contexts to limit re-renders.
- **State reset:** change the `key` prop to remount.
- **Race condition:** ignore stale responses or abort with `AbortController`.
- **Optimistic UI:** update first, roll back on failure.

### Quick example
```tsx
// Reset a form when the user changes: a new key remounts the component
<ProfileForm key={userId} userId={userId} />

const [count, setCount] = useState(0);
useEffect(() => {
  const id = setInterval(() => setCount((c) => c + 1), 1000); // no stale count
  return () => clearInterval(id);
}, []);
```

> [!TIP]
> Answer each scenario as: symptom, root cause, fix, trade-off. Naming the cause (for example referential equality) scores more than naming the tool.
<!-- visual:end -->

Here is an extensive list of **Scenario-Based and Practical React.js Interview Questions**. These are designed to test deep understanding, architectural decision-making, and problem-solving skills.

---

### **Category 1: Performance Optimization**

**1. The "Laggy Input" Scenario**
*   **Scenario:** You have a controlled input component. Every time the user types a character, the component re-renders. Inside this component, there is a heavy calculation running (e.g., filtering a list of 10,000 items). The input feels laggy and slow. How do you fix this?
*   **Concepts:** Debouncing, `useMemo`, moving logic to `onBlur` vs `onChange`, or using Web Workers.

**2. The "Unnecessary Re-render" Chain**
*   **Scenario:** A Parent component passes an object and a function to a Child component. The Parent re-renders frequently. Even though the Child's props haven't meaningfully changed, the Child re-renders every time. Why is this happening, and how do you prevent it?
*   **Concepts:** Referential equality, `React.memo`, `useCallback`, and `useMemo`.

**3. The Massive List Render**
*   **Scenario:** You need to render a table with 50,000 rows of data. The browser freezes when the data loads. How would you implement this efficiently?
*   **Concepts:** Virtualization (react-window/react-virtualized), Pagination, or Infinite Scrolling.

**4. Bundle Size Analysis**
*   **Scenario:** Your initial load time is 5 seconds. You inspect the network tab and see `main.js` is 4MB. How do you diagnose and fix this?
*   **Concepts:** Code Splitting (`React.lazy` + `Suspense`), Dynamic Imports, Tree Shaking, analyzing bundle size with `source-map-explorer`.

---

### **Category 2: State Management & Hooks**

**5. The "Stale Closure" Trap**
*   **Scenario:** You have an interval running inside `useEffect`. Inside the interval callback, you log a state variable `count`. Even though `count` updates in the UI, the interval keeps logging the initial value (0). Why?
*   **Concepts:** Closures in JavaScript, dependency arrays in `useEffect`, using `useRef` to hold mutable values, or the functional update form of `setState` (`setCount(c => c + 1)`).

**6. Prop Drilling vs. Context**
*   **Scenario:** You have an app theme (Dark/Light mode) needed by 30 components, but only the bottom-most component actually uses it. The top 29 components are just passing props down. How do you refactor this? What are the performance downsides of your chosen solution?
*   **Concepts:** Context API, splitting Context to prevent consumers from re-rendering unnecessarily, or using Composition (passing components as props).

**7. Multiple State Updates**
*   **Scenario:** You need to update three different state variables (`isLoading`, `data`, `error`) sequentially based on an API call. React batches updates in event handlers but sometimes not in async code. How do you ensure a single re-render instead of three?
*   **Concepts:** React 18 Automatic Batching, or grouping state into a single object, or using `unstable_batchedUpdates` (in older React versions).

**8. State Reset on Navigation**
*   **Scenario:** User fills out a form on Page A, navigates to Page B, then clicks "Back". The form data is still there, but business logic requires it to be reset. How do you force a component to reset/remount?
*   **Concepts:** Using the `key` prop (changing the key forces a remount), or `useEffect` cleanup logic.

---

### **Category 3: Data Fetching & Async Logic**

**9. The Race Condition**
*   **Scenario:** A user visits Profile A, gets impatient, and clicks Profile B. The API for Profile A returns *after* Profile B. The UI flashes Profile A's data, then shows Profile B. How do you prevent this race condition?
*   **Concepts:** Using a cleanup function in `useEffect` to ignore stale responses, using `AbortController` to cancel fetch requests, or using libraries like React Query (TanStack Query) which handle this internally.

**10. Optimistic UI Update**
*   **Scenario:** A user clicks "Like" on a post. Waiting for the server response takes 200ms, making the UI feel sluggish. How do you implement an "Optimistic Update"?
*   **Concepts:** Updating state immediately before the API call, handling errors (rollback logic) if the API fails.

**11. Global Loading State**
*   **Scenario:** You have 5 different components fetching data independently on a dashboard. You want a global "App Loading" spinner to show until *all* 5 requests finish. How do you coordinate this?
*   **Concepts:** Context API, Promise.all, or `useQuery` with `isFetching` flags (React Query).

---

### **Category 4: Architecture & Design Patterns**

**12. HOC vs. Hook Refactor**
*   **Scenario:** You are maintaining a legacy codebase with numerous Higher-Order Components (HOCs) like `withAuth`, `withTheme`, etc. The "Wrapper Hell" makes debugging hard. How would you refactor this using modern React?
*   **Concepts:** Custom Hooks (`useAuth`, `useTheme`) and functional composition.

**13. Controlled vs. Uncontrolled Decision**
*   **Scenario:** You are building a File Input component. The parent needs to know when a file is selected but doesn't care about the internal validation logic of the filename. Should this be Controlled or Uncontrolled? Why?
*   **Concepts:** Uncontrolled components using `useRef`, resetting via a ref call.

**14. Component Composition**
*   **Scenario:** You have a `<Layout>` component that has a header, a sidebar, and a footer. Different pages need different sidebars. How do you structure this flexibly so you don't have to write multiple Layout components?
*   **Concepts:** `props.children`, named slots (passing components as props), or Compound Components pattern.

**15. Micro-Frontends Strategy**
*   **Scenario:** Your team wants to split a monolithic React app into smaller micro-frontends managed by different teams. How would you architect the shell and the remote apps?
*   **Concepts:** Module Federation (Webpack 5), iframe integration (older approach), or single-spa framework.

---

### **Category 5: Advanced Routing & Navigation**

**16. Protected Routes Implementation**
*   **Scenario:** You have public routes (`/login`) and private routes (`/dashboard`). If a user tries to access `/dashboard` without a token, they should be redirected to `/login` and then back to `/dashboard` after logging in. How do you implement this redirection flow?
*   **Concepts:** Higher-Order Components for routes, `useNavigate`, storing "intended URL" in state or local storage.

**17. Dynamic Routing Parameters**
*   **Scenario:** You navigate from `/users/1` to `/users/2`. The component does *not* unmount (it's the same route path). The data doesn't update. Why?
*   **Concepts:** React Router hooks (`useParams`), and the fact that `useEffect` with `params` as a dependency must trigger the data fetch.

---

### **Category 6: Error Handling & Debugging**

**18. Error Boundaries Limitations**
*   **Scenario:** You wrapped your app in an Error Boundary. An API call inside a `useEffect` throws an error (401 Unauthorized). The Error Boundary does not catch it, and the app crashes. Why?
*   **Concepts:** Error Boundaries only catch errors during rendering, in lifecycle methods, and in constructors. They do **not** catch errors in async code, event handlers, or server-side rendering. You need `try/catch` or global error handling for those.

**19. Hydration Mismatch**
*   **Scenario:** You implement Server-Side Rendering (SSR). The server renders the HTML, but when React hydrates on the client, you get a "Hydration failed" warning. What causes this?
*   **Concepts:** Mismatch between server-rendered HTML and client-rendered HTML (e.g., using `Date.now()` or `Math.random()` during render, or invalid HTML nesting like `<div> inside <p>`).

---

### **Category 7: Testing Scenarios**

**20. Mocking API Calls**
*   **Scenario:** You are writing a unit test for a component that fetches data from an external API. You don't want to hit the real API during tests. How do you mock this?
*   **Concepts:** Jest Mock functions (`jest.fn()`), Mock Service Worker (MSW), or `jest.mock` on the service module.

**21. Testing User Interactions**
*   **Scenario:** You need to test a button click that triggers an async action and eventually shows a success message. How do you wait for the UI to update in the test?
*   **Concepts:** `waitFor`, `findBy` (async queries) vs `getBy` (sync queries) in React Testing Library.

<!-- examples:start -->
## More examples & practice

The note lists the concepts to name for each scenario but shows no code. These examples give a code-backed answer for five of the scenarios: re-render chains, huge lists, login redirects, Error Boundary limits and async testing.

### Example 1 — The "Unnecessary Re-render" chain, fixed (Scenario 2)
The parent re-renders every second. `Child` is wrapped in `React.memo`, but it still re-renders because the object and function props are new on each render (new references).
```tsx
import { memo, useCallback, useEffect, useMemo, useState } from "react";

const Child = memo(function Child(props: {
  options: { color: string };
  onSelect: (id: number) => void;
}) {
  console.log("Child rendered");
  return <button onClick={() => props.onSelect(1)} style={{ color: props.options.color }}>Select</button>;
});

export function Parent() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // BAD: new object and new function on every render -> memo is useless
  // <Child options={{ color: "red" }} onSelect={(id) => console.log(id)} />

  // GOOD: stable references
  const options = useMemo(() => ({ color: "red" }), []);
  const onSelect = useCallback((id: number) => console.log("selected", id), []);

  return (
    <>
      <p>{seconds}s</p>
      <Child options={options} onSelect={onSelect} />
    </>
  );
}
```
```text
Bad version:  "Child rendered" printed every second
Good version: "Child rendered" printed once
```
**Why it matters:** `React.memo` compares props with `Object.is`. Two equal-looking objects are still different references.

### Example 2 — Render 50,000 rows with virtualization (Scenario 3)
Only the rows that are visible (plus a few extra) exist in the DOM. This uses `@tanstack/react-virtual`.
```tsx
import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

type Row = { id: number; name: string };
const rows: Row[] = Array.from({ length: 50_000 }, (_, i) => ({ id: i, name: `Customer ${i}` }));

export function BigTable() {
  const parentRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 36, // row height in px
    overscan: 8,            // extra rows above and below the viewport
  });

  return (
    <div ref={parentRef} style={{ height: 400, overflow: "auto" }}>
      {/* a tall spacer gives the scrollbar its real length */}
      <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
        {virtualizer.getVirtualItems().map((v) => (
          <div
            key={rows[v.index].id}
            style={{
              position: "absolute", top: 0, left: 0, width: "100%", height: v.size,
              transform: `translateY(${v.start}px)`,
            }}
          >
            {rows[v.index].name}
          </div>
        ))}
      </div>
    </div>
  );
}
```
```text
DOM rows: about 20 instead of 50,000
```
**Why it matters:** Cost depends on what is visible, not on the size of the data set.

### Example 3 — Redirect to login and come back (Scenario 16)
Store where the user wanted to go in the router `state`, then use it after login.
```tsx
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";

declare function useAuth(): { token: string | null; login: (u: string, p: string) => Promise<void> };

export function PrivateRoute() {
  const { token } = useAuth();
  const location = useLocation();
  // remember the page the user asked for
  return token ? <Outlet /> : <Navigate to="/login" state={{ from: location }} replace />;
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string; search: string } } | null)?.from;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    await login(String(data.get("user")), String(data.get("pass")));
    navigate(from ? from.pathname + from.search : "/dashboard", { replace: true });
  }

  return (
    <form onSubmit={handleSubmit}>
      <input name="user" /><input name="pass" type="password" />
      <button>Sign in</button>
    </form>
  );
}
```
```text
Visit /dashboard?tab=sales (logged out) -> /login -> sign in -> /dashboard?tab=sales
```
> [!TIP]
> `replace` keeps the login page out of the history, so Back does not return to it after signing in.

### Example 4 — Error Boundaries do not catch async errors (Scenario 18)
A throw inside an effect or an event handler happens outside React's render phase, so the boundary ignores it. Hand the error to the boundary yourself with `react-error-boundary`.
```tsx
import { useEffect } from "react";
import { ErrorBoundary, useErrorBoundary } from "react-error-boundary";

function Profile() {
  const { showBoundary } = useErrorBoundary();

  useEffect(() => {
    fetch("/api/me")
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        return res.json();
      })
      .catch(showBoundary); // sends the async error to the nearest boundary
  }, [showBoundary]);

  return <p>Loading profile...</p>;
}

function Fallback({ error, resetErrorBoundary }: { error: Error; resetErrorBoundary: () => void }) {
  return (
    <div role="alert">
      <p>Something went wrong: {error.message}</p>
      <button onClick={resetErrorBoundary}>Try again</button>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary FallbackComponent={Fallback}>
      <Profile />
    </ErrorBoundary>
  );
}
```
Without `showBoundary`, the rejected promise is an unhandled rejection and the boundary never renders its fallback.

**Why it matters:** An interviewer expects you to know both the limit (render phase only) and a fix.

### Example 5 — Test a button that triggers an async action (Scenario 21)
`getBy*` fails at once if the element is missing. `findBy*` waits (default 1 second) for it to appear.
```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SaveButton } from "./SaveButton";

test("shows a success message after saving", async () => {
  const user = userEvent.setup();
  const save = vi.fn().mockResolvedValue({ ok: true }); // use jest.fn() with Jest

  render(<SaveButton onSave={save} />);

  expect(screen.queryByText(/saved/i)).not.toBeInTheDocument(); // not there yet
  await user.click(screen.getByRole("button", { name: /save/i }));

  // waits for the async update
  expect(await screen.findByText(/saved successfully/i)).toBeInTheDocument();
  expect(save).toHaveBeenCalledTimes(1);
});
```
**Why it matters:** `queryBy*` is for asserting absence, `getBy*` for things already on screen, `findBy*` for things that will appear.

### Practice
1. A `useEffect` logs `count` from a `setInterval` but always prints 0. Give two fixes.
   **Answer:** Use the functional update `setCount(c => c + 1)` when updating, or keep the latest value in a ref: `const ref = useRef(count); ref.current = count;` and log `ref.current`. Adding `count` to the dependency array also works but restarts the timer each change.
2. How do you make `<ProfileForm />` reset when `userId` changes?
   **Answer:** Give it a key: `<ProfileForm key={userId} userId={userId} />`. A new key unmounts the old instance and mounts a fresh one.
3. Load three dashboard requests and show one spinner until all finish, using plain promises.
   **Answer:** `const [a, b, c] = await Promise.all([getA(), getB(), getC()]);` inside an effect that sets `loading` to false in a `finally` block.
<!-- examples:end -->
