<!-- part: Interview Question Banks -->
# Most Critical React Interview Questions — Curated Answers with Examples
> From your notes · React · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> The most critical React interview questions, each with an explanation, a real-time scenario and sample code. Start with the virtual DOM, props versus state and keys.

```mermaid
flowchart LR
    A["Critical questions"] --> B["Fundamentals"]
    B --> C["Virtual DOM + reconciliation"]
    B --> D["Props vs state"]
    B --> E["Keys in lists"]
    A --> F["Hooks"]
    A --> G["Performance + state management"]
```

### Key points
- **Virtual DOM** - a new tree is built on state change, diffed, then the real DOM is patched.
- **Props** - immutable inputs from the parent.
- **State** - mutable internal data that triggers re-render.
- **Keys** - stable unique ids; avoid array index when items can move or be deleted.
- **Index keys bug** - deleting a middle item can leave stale input text on the wrong row.
- **Scenario answers** - interviewers want a real-world case, not only a definition.

### Quick example
```tsx
// Bad: index as key breaks identity when the list changes
items.map((item, index) => <li key={index}>{item.name}</li>);

// Good: stable unique id
items.map(item => <li key={item.id}>{item.name}</li>);
// Output: with id keys, deleting one row removes only that row's DOM node
```

> [!TIP]
> Mention that index keys are fine only for static lists that never reorder or change.
<!-- visual:end -->

Due to the extensive list of questions (over 100+), providing a detailed explanation, real-time scenario, and code sample for every single one in a single response would be too long. I have curated the **most critical and frequently asked questions** from each section, providing the deep dive you requested.

---

### 🟢 1. React Fundamentals

#### **What is the Virtual DOM and Reconciliation?**
*   **Detailed Explanation:** The Virtual DOM (VDOM) is a lightweight JavaScript representation of the Real DOM. When you render a React component, React doesn't touch the browser DOM immediately. Instead, it creates a tree of React elements (VDOM). When state changes, a new VDOM tree is created. React compares the new tree with the old one (Diffing). It calculates the minimum number of operations needed to update the Real DOM and applies them (Reconciliation).
*   **Real-Time Scenario:** Imagine a seating chart for a stadium (Real DOM). If one person moves seats, you wouldn't erase and redraw the whole stadium. You would look at your digital list (Virtual DOM), see the difference, and update only that specific dot on the stadium chart.
*   **Code Concept:**
    ```javascript
    // React element (Virtual DOM node)
    const element = <h1>Hello, world</h1>;
    // React renders this to Real DOM only when necessary
    ReactDOM.createRoot(document.getElementById('root')).render(element);
    ```

#### **Difference between Props and State?**
*   **Detailed Explanation:**
    *   **Props (Properties):** Inputs passed from parent to child. They are immutable (read-only) within the child component.
    *   **State:** Data managed internally by the component. It is mutable (via `setState`/`useState`) and causes the component to re-render when changed.
*   **Real-Time Scenario:** A "User Card" component.
    *   **Props:** The `username` and `profilePic` passed from the parent list.
    *   **State:** The `isFollowing` button status inside the card (clicked or not clicked).
*   **Sample Code:**
    ```javascript
    function Parent() {
      return <Child name="John" />; // 'name' is a prop
    }

    function Child({ name }) {
      const [age, setAge] = useState(25); // 'age' is state
      return <div>{name} is {age}</div>;
    }
    ```

#### **Purpose of Keys in Lists?**
*   **Detailed Explanation:** Keys help React identify which items in a list have changed, been added, or removed. They give elements a stable identity.
*   **Real-Time Scenario:** You have a list of tasks. You delete the middle task. Without keys (or using index as keys), React might get confused and leave the old text in the remaining input fields because it thinks the last item was removed, not the middle one.
*   **Sample Code:**
    ```javascript
    // BAD: Using index
    items.map((item, index) => <li key={index}>{item}</li>);

    // GOOD: Using unique ID
    items.map((item) => <li key={item.id}>{item.name}</li>);
    ```

---

### 🟢 2. React Hooks

#### **What is useEffect and how does it replace Lifecycle methods?**
*   **Detailed Explanation:** `useEffect` lets you perform side effects (data fetching, subscriptions) in functional components. It accepts two arguments: a function and a dependency array.
*   **Real-Time Scenario:**
    *   `componentDidMount`: Fetch initial data when page loads.
    *   `componentDidUpdate`: Re-fetch data when a filter ID changes.
    *   `componentWillUnmount`: Clean up event listeners or timers.
*   **Sample Code:**
    ```javascript
    useEffect(() => {
      // 1. componentDidMount & componentDidUpdate logic
      console.log('Component mounted or userId changed');
      
      const timer = setInterval(() => console.log('Tick'), 1000);

      // 2. componentWillUnmount logic (Cleanup)
      return () => {
        clearInterval(timer);
        console.log('Cleanup on unmount');
      };
    }, [userId]); // 3. Dependency array: Empty [] for Mount only
    ```

#### **useMemo vs useCallback**
*   **Detailed Explanation:**
    *   **useMemo:** Memoizes a **value** (result of a calculation).
    *   **useCallback:** Memoizes a **function** (the function reference itself).
*   **Real-Time Scenario:** Filtering a list of 10,000 items. You don't want to re-run the filter every time an unrelated input changes.
*   **Sample Code:**
    ```javascript
    const [count, setCount] = useState(0);
    const [items] = useState(largeArray);

    // useMemo: Caches the result of the calculation
    const filteredItems = useMemo(() => {
      return items.filter(item => item.value > 10);
    }, [items]);

    // useCallback: Caches the function definition
    const handleClick = useCallback(() => {
      console.log('Clicked');
    }, []);
    ```

---

### 🟡 3. Component Lifecycle & Error Boundaries

#### **What are Error Boundaries?**
*   **Detailed Explanation:** React components that catch JavaScript errors anywhere in their child component tree, log those errors, and display a fallback UI instead of crashing the whole app. They must be Class Components.
*   **Real-Time Scenario:** A chart widget in a dashboard crashes due to bad data. Instead of the entire dashboard going white/crashing, the Error Boundary catches it and shows a "Chart Failed to Load" message in that specific widget.
*   **Sample Code:**
    ```javascript
    class ErrorBoundary extends React.Component {
      constructor(props) {
        super(props);
        this.state = { hasError: false };
      }

      static getDerivedStateFromError(error) {
        return { hasError: true };
      }

      render() {
        if (this.state.hasError) {
          return <h1>Something went wrong.</h1>;
        }
        return this.props.children;
      }
    }
    // Usage: <ErrorBoundary><MyComponent /></ErrorBoundary>
    ```

---

### 🟡 4. Forms & Validation

#### **Controlled vs Uncontrolled Components**
*   **Detailed Explanation:**
    *   **Controlled:** React state is the "single source of truth". The input value is forced to match the state.
    *   **Uncontrolled:** The input maintains its own internal state. You use a `ref` to get the value only when needed (e.g., on submit).
*   **Real-Time Scenario:**
    *   **Controlled:** A search bar that filters a list instantly as you type (you need state on every keystroke).
    *   **Uncontrolled:** A file upload input or a simple "reset" form where you don't care about the value until submission.
*   **Sample Code:**
    ```javascript
    // Controlled
    const [value, setValue] = useState('');
    return <input value={value} onChange={e => setValue(e.target.value)} />;

    // Uncontrolled
    const inputRef = useRef();
    const handleSubmit = () => console.log(inputRef.current.value);
    return <input ref={inputRef} />;
    ```

---

### 🟠 5. API Calls & Data Fetching

#### **How to cancel API requests (Race Conditions)?**
*   **Detailed Explanation:** When a user navigates away or triggers a new request before the old one finishes, you must cancel the old request to prevent memory leaks or race conditions (old data overwriting new data).
*   **Real-Time Scenario:** A user types "React". A request fires. They then type "React Hooks". A second request fires. If the first request returns *after* the second, the UI will show "React" results instead of "React Hooks". Cancellation fixes this.
*   **Sample Code:**
    ```javascript
    useEffect(() => {
      const controller = new AbortController();
      
      async function fetchData() {
        try {
          const response = await fetch('/api', { signal: controller.signal });
          // ...
        } catch (error) {
          if (error.name === 'AbortError') console.log('Request cancelled');
        }
      }
      fetchData();

      return () => controller.abort(); // Cleanup on unmount/update
    }, [query]);
    ```

---

### 🔵 6. State Management

#### **Context API vs Redux**
*   **Detailed Explanation:**
    *   **Context API:** Built-in. Good for low-frequency updates (Theme, Auth User). Can cause unnecessary re-renders if used for high-frequency state changes.
    *   **Redux:** Library. Good for complex state, high-frequency updates, and debugging. Uses a centralized store and pure reducers.
*   **Real-Time Scenario:** Use Context for switching between Dark Mode and Light Mode. Use Redux for a shopping cart where items are constantly added, removed, or updated, and you need to track history or perform complex logic.

#### **What is Middleware (Thunk/Saga)?**
*   **Detailed Explanation:** Middleware sits between dispatching an action and the moment it reaches the reducer. It allows asynchronous logic.
*   **Sample Code (Redux Thunk):**
    ```javascript
    // Action Creator that returns a function (Thunk)
    const fetchUser = (id) => async (dispatch) => {
      dispatch({ type: 'FETCH_REQUEST' });
      try {
        const res = await api.get(`/users/${id}`);
        dispatch({ type: 'FETCH_SUCCESS', payload: res.data });
      } catch (error) {
        dispatch({ type: 'FETCH_FAILURE', error });
      }
    };
    ```

---

### 🔴 7. Performance Optimization

#### **React.memo and Virtualization**
*   **Detailed Explanation:**
    *   **React.memo:** A Higher-Order Component that memoizes the result. If props haven't changed, React skips rendering the component.
    *   **Virtualization (Windowing):** Rendering only the visible rows in a large list.
*   **Real-Time Scenario:**
    *   **React.memo:** A user profile card in a list. If the list re-renders, but the card's data didn't change, skip re-rendering the card.
    *   **Virtualization:** Rendering a list of 10,000 log entries. Without virtualization, the browser will crash creating 10,000 DOM nodes. With it, only ~20 nodes exist at a time.

---

### 🟣 8. Routing

#### **Protected Routes Implementation**
*   **Detailed Explanation:** A wrapper component that checks if a user is authenticated. If yes, it renders the child component (the protected page). If no, it redirects to login.
*   **Sample Code:**
    ```javascript
    import { Navigate, Outlet } from 'react-router-dom';

    const ProtectedRoute = ({ isAuthenticated }) => {
      if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
      }
      return <Outlet />; // Renders child routes
    };

    // In Router
    <Route element={<ProtectedRoute isAuthenticated={user} />}>
      <Route path="/dashboard" element={<Dashboard />} />
    </Route>
    ```

---

### 🟤 9. Security

#### **Preventing XSS and Handling JWT**
*   **Detailed Explanation:**
    *   **XSS (Cross-Site Scripting):** React escapes content in JSX by default. Never use `dangerouslySetInnerHTML` with user input.
    *   **JWT Storage:** Storing tokens in `localStorage` is vulnerable to XSS attacks. The secure method is to store the JWT in an **HttpOnly Cookie** (inaccessible to JavaScript) and use `credentials: 'include'` in fetch requests.

---

### ⚫ 10. Testing

#### **Testing Async Components**
*   **Detailed Explanation:** When testing components that fetch data, you must mock the API call and wait for the UI to update. Use `findBy...` queries which wait for elements to appear.
*   **Sample Code:**
    ```javascript
    import { render, screen, waitFor } from '@testing-library/react';
    import userEvent from '@testing-library/user-event';

    test('displays data after loading', async () => {
      // Mock API
      jest.spyOn(global, 'fetch').mockResolvedValue({
        json: async () => [{ name: 'Item 1' }]
      });

      render(<ItemList />);

      // findBy waits for appearance
      const item = await screen.findByText('Item 1');
      expect(item).toBeInTheDocument();
    });
    ```

---

### 🔥 11. Advanced & Architect Level

#### **Token Refresh Logic Architecture**
*   **Detailed Explanation:** Access tokens expire quickly. Instead of forcing the user to log in again, use a Refresh Token.
    1.  API returns 401 (Unauthorized).
    2.  Interceptor pauses the failed request.
    3.  Call `/refresh-token` endpoint.
    4.  Update Access Token.
    5.  Retry the original failed request with the new token.
*   **Real-Time Scenario:** A user is writing an email. Their session token expires after 15 minutes. When they hit "Send", the refresh logic happens silently in the background, the email sends successfully, and the user never knows their session was renewed.

#### **Preventing Race Conditions in API Calls**
*   **Detailed Explanation:** Ensure that if a user triggers multiple rapid searches, only the result of the last one is displayed.
*   **Solution:** Use `AbortController` (as shown in Section 5) or an incremented request ID to verify if the response matches the latest request.

<!-- examples:start -->
## More examples & practice

The note gives explanations and short snippets, but a few answers stop before the code: the Context vs Redux re-render problem, virtualization, secure JWT storage and the "request id" fix for race conditions. These examples complete them.

### Example 1 — Context vs Redux: one big context re-renders everyone
The note says Context can cause unnecessary re-renders for frequently changing state. Here a clock value changes every second, and the theme badge re-renders even though the theme never changed.
```tsx
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";

// BAD: theme and seconds share one context value
const AppContext = createContext({ theme: "dark", seconds: 0 });

function BadProvider({ children }: { children: ReactNode }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return <AppContext.Provider value={{ theme: "dark", seconds }}>{children}</AppContext.Provider>;
}

function BadThemeBadge() {
  const { theme } = useContext(AppContext);
  console.log("BadThemeBadge render");        // logs every second
  return <span>{theme}</span>;
}

// GOOD: one context per concern, with a stable value
const ThemeContext = createContext("dark");
const ClockContext = createContext(0);

function GoodProvider({ children }: { children: ReactNode }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const theme = useMemo(() => "dark", []);
  return (
    <ThemeContext.Provider value={theme}>
      <ClockContext.Provider value={seconds}>{children}</ClockContext.Provider>
    </ThemeContext.Provider>
  );
}

function GoodThemeBadge() {
  const theme = useContext(ThemeContext);
  console.log("GoodThemeBadge render");       // logs once
  return <span>{theme}</span>;
}
```
```text
After 3 seconds:
BadThemeBadge render   x4
GoodThemeBadge render  x1
```
> [!TIP]
> This is the practical reason the note suggests Context for rarely changing data (theme, auth user) and Redux or Zustand for frequently changing data.

**Why it matters:** a component that uses `useContext` re-renders whenever the context value changes, even if it only needs one field.

### Example 2 — Virtualization: render 20 rows out of 10,000
The note says without virtualization 10,000 log entries would crash the page. This uses TanStack Virtual, which only renders the rows in view.
```tsx
import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

const logs = Array.from({ length: 10_000 }, (_, i) => `Log entry #${i + 1}`);

export function LogViewer() {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: logs.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 28,   // row height in px
    overscan: 5,              // extra rows above and below the viewport
  });

  return (
    <div ref={parentRef} style={{ height: 400, overflow: "auto" }}>
      {/* A tall spacer gives the scrollbar the real size of the list */}
      <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
        {virtualizer.getVirtualItems().map(item => (
          <div
            key={item.key}
            style={{
              position: "absolute", top: 0, left: 0, width: "100%", height: item.size,
              transform: `translateY(${item.start}px)`,
            }}
          >
            {logs[item.index]}
          </div>
        ))}
      </div>
    </div>
  );
}
```
```text
DOM nodes (rows) in the page:
without virtualization: 10000
with virtualization:    about 19  (400px / 28px = 14 visible + overscan)
```
**Why it matters:** cost now depends on the viewport size, not on the number of records.

### Example 3 — JWT in an HttpOnly cookie, end to end
The note says to store the JWT in an HttpOnly cookie and use `credentials: 'include'`. This shows both sides of that sentence.
```ts
// server.ts (Express)
import express from "express";
import jwt from "jsonwebtoken";

const app = express();
app.use(express.json());

app.post("/api/login", (req, res) => {
  // ...check the password first...
  const token = jwt.sign({ sub: "42", role: "user" }, process.env.JWT_SECRET!, { expiresIn: "15m" });

  res.cookie("access_token", token, {
    httpOnly: true,         // JavaScript (and XSS) cannot read it
    secure: true,           // HTTPS only
    sameSite: "lax",        // basic CSRF protection
    maxAge: 15 * 60 * 1000,
  });
  res.json({ ok: true });
});
```
```tsx
// client: the browser attaches the cookie, our code never sees the token
async function login(email: string, password: string) {
  const res = await fetch("https://api.example.com/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",          // send and accept cookies cross-origin
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error("Login failed");
}
```
```text
HTTP/1.1 200 OK
Set-Cookie: access_token=eyJhbGciOi...; Max-Age=900; Path=/; HttpOnly; Secure; SameSite=Lax
```
> [!IMPORTANT]
> For a cross-origin API the server must also send `Access-Control-Allow-Credentials: true` and a specific (not `*`) `Access-Control-Allow-Origin`.

**Why it matters:** with `localStorage`, any XSS bug can steal the token. With HttpOnly, the script can still make requests as the user but cannot copy the token.

### Example 4 — Race condition fixed with a request id
The note offers "an incremented request ID" as an alternative to `AbortController`. This works even when the API client cannot be cancelled.
```tsx
import { useRef, useState } from "react";

async function searchApi(q: string): Promise<string[]> {
  const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
  return res.json();
}

export function Search() {
  const [results, setResults] = useState<string[]>([]);
  const latestRequest = useRef(0);   // a ref: changing it does not re-render

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const id = ++latestRequest.current;       // this request's number
    const data = await searchApi(e.target.value);

    // A newer request started while we waited: ignore this stale answer
    if (id !== latestRequest.current) return;
    setResults(data);
  }

  return (
    <>
      <input onChange={onChange} placeholder="Search..." />
      <ul>{results.map(r => <li key={r}>{r}</li>)}</ul>
    </>
  );
}
```
```text
type "React"        -> request #1 (slow, 900 ms)
type "React Hooks"  -> request #2 (fast, 200 ms)
#2 returns -> shown
#1 returns -> ignored (id 1 !== latest 2)
```
**Why it matters:** without the check, the slow first response would replace the correct results.

### Practice
1. In Example 1, how many times does `GoodThemeBadge` render after the provider's `seconds` changes 10 times?
   **Answer:** Still once. Its context value (`"dark"`) did not change, and the badge only reads `ThemeContext`.
2. In Example 2, you change the row height to 50px. Which line do you change?
   **Answer:** `estimateSize: () => 50`. The total height and positions are computed from it.
3. Why is `sameSite: "lax"` or `"strict"` added to the cookie in Example 3?
   **Answer:** Cookies are sent automatically by the browser, so a malicious site could trigger requests. SameSite stops the cookie being sent on most cross-site requests (CSRF defense).
<!-- examples:end -->
