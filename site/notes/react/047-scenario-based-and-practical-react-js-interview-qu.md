<!-- part: Scenarios & challenges -->
# Scenario-Based and Practical React.js Interview Questions.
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
