<!-- part: Real-Time Scenarios & Challenges -->
# React Interview Scenarios Continued — Detailed Answers, Part B
> From your notes · React · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Explanations, real-time scenarios and sample code for the remaining critical React topics, from fundamentals and hooks through performance, security, testing and architect-level questions. Understand re-rendering and effect timing first.

```mermaid
flowchart LR
    T["Topic map"] --> F["Fundamentals"]
    T --> H["Hooks"]
    T --> FV["Forms"]
    T --> API["Data fetching"]
    T --> ST["State"]
    T --> PF["Performance"]
    T --> RT["Routing"]
    T --> SC["Security"]
    T --> TS["Testing"]
    T --> AR["Architect level"]
```

```mermaid
stateDiagram-v2
    [*] --> Mount
    Mount --> Render: first render
    Render --> Effect: after paint
    Effect --> Render: state or props change
    Effect --> Cleanup: deps change or unmount
    Cleanup --> Effect: deps changed
    Cleanup --> [*]: unmount
```

### Key points
- **JSX** compiles to element-creating calls producing plain objects.
- **Fragments** avoid extra wrapper nodes (important for valid HTML such as `dl`).
- **Hooks rules:** call at top level, only in components or custom hooks.
- **Effects** run after render; always return cleanup for subscriptions and timers.
- **Controlled forms** keep value in state; validate on submit and blur.
- **State:** lift state up, then Context, then a dedicated store when needed.
- **Performance:** profile, then memoize or split code.
- **Security:** avoid unsanitized HTML, keep tokens out of JS-readable storage.

### Quick example
```tsx
function Timer() {
  const [s, setS] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setS((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return <p>{s}s</p>; // 0s, 1s, 2s ...
}
```

> [!TIP]
> This note repeats the topics of note 041; study them together and focus on the cleanup and dependency array questions.
<!-- visual:end -->

Here is the detailed explanation, real-time scenarios, and sample code for the remaining critical topics.

---

### 🟢 1. React Fundamentals (Continued)

#### **What is JSX and how does it get transformed?**
*   **Detailed Explanation:** JSX is syntactic sugar for `React.createElement(component, props, ...children)`. It allows writing HTML-like code in JavaScript. Browsers cannot read JSX; it must be compiled.
*   **Real-Time Scenario:** You write `<div className="card">Hello</div>`. Babel transforms this into a function call that creates a JavaScript object representing that div.
*   **Sample Code:**
    ```javascript
    // What you write (JSX)
    const element = <h1 className="greeting">Hello, world!</h1>;

    // What Babel compiles it to
    const element = React.createElement(
      'h1',
      {className: 'greeting'},
      'Hello, world!'
    );

    // The resulting object (React Element)
    const element = {
      type: 'h1',
      props: {
        className: 'greeting',
        children: 'Hello, world!'
      }
    };
    ```

#### **What are Fragments?**
*   **Detailed Explanation:** A common pattern in React is for a component to return multiple elements. Fragments let you group a list of children without adding extra nodes to the DOM.
*   **Real-Time Scenario:** You are building a Definition List (`<dl>`) with Terms (`<dt>`) and Descriptions (`<dd>`). These must be direct children of `<dl>`. You cannot wrap them in a `<div>` because it would break HTML validation. Use a Fragment instead.
*   **Sample Code:**
    ```javascript
    function Glossary(props) {
      return (
        <dl>
          {props.items.map(item => (
            // Without Fragment, we'd need a <div>, breaking <dl> rules
            <React.Fragment key={item.id}>
              <dt>{item.term}</dt>
              <dd>{item.description}</dd>
            </React.Fragment>
          ))}
        </dl>
      );
    }
    // Short syntax: <>...</> (but cannot accept key prop)
    ```

#### **What are Synthetic Events?**
*   **Detailed Explanation:** React implements a synthetic event system. It wraps the browser's native event into a cross-browser wrapper to ensure that event handlers behave identically across all browsers (IE, Chrome, Firefox).
*   **Real-Time Scenario:** In older browsers, `event.target` vs `event.srcElement` was an issue. React normalizes this so you always use `event.target`.
*   **Sample Code:**
    ```javascript
    function Button() {
      const handleClick = (e) => {
        // 'e' is a synthetic event.
        // It works the same in all browsers.
        e.preventDefault(); 
        console.log(e.type); // "click"
      };
      return <button onClick={handleClick}>Click Me</button>;
    }
    ```

---

### 🟢 2. React Hooks (Continued)

#### **What is useRef?**
*   **Detailed Explanation:** `useRef` returns a mutable ref object (`{ current: ... }`). It serves two purposes:
    1.  Accessing DOM elements directly.
    2.  Holding mutable values that persist across renders without causing a re-render.
*   **Real-Time Scenario:** You want to focus an input field when a modal opens. You need access to the DOM node to call `.focus()`. Or, you want to track how many times a component rendered without triggering a render loop.
*   **Sample Code:**
    ```javascript
    function TextInputWithFocusButton() {
      const inputEl = useRef(null);
      const renderCount = useRef(0);

      // Tracking renders without causing re-renders
      useEffect(() => { renderCount.current += 1; });

      const onButtonClick = () => {
        // Accessing DOM directly
        inputEl.current.focus();
      };

      return (
        <>
          <input ref={inputEl} type="text" />
          <button onClick={onButtonClick}>Focus the input</button>
        </>
      );
    }
    ```

#### **What is useReducer?**
*   **Detailed Explanation:** An alternative to `useState` for complex state logic. It accepts a reducer function and an initial state. It returns the current state and a dispatch method.
*   **Real-Time Scenario:** A multi-step form wizard where "Next" action depends on current step validation, and "Back" decrements the step. Logic is too complex for simple state setters.
*   **Sample Code:**
    ```javascript
    const initialState = {count: 0};

    function reducer(state, action) {
      switch (action.type) {
        case 'increment':
          return {count: state.count + 1};
        case 'decrement':
          return {count: state.count - 1};
        case 'reset':
          return {count: action.payload};
        default:
          throw new Error();
      }
    }

    function Counter() {
      const [state, dispatch] = useReducer(reducer, initialState);
      return (
        <>
          Count: {state.count}
          <button onClick={() => dispatch({type: 'decrement'})}>-</button>
          <button onClick={() => dispatch({type: 'increment'})}>+</button>
          <button onClick={() => dispatch({type: 'reset', payload: 0})}>Reset</button>
        </>
      );
    }
    ```

#### **What is useTransition?**
*   **Detailed Explanation:** A hook in React 18 that lets you mark state updates as "transitions" (non-urgent). This keeps the UI responsive (e.g., typing in an input) while a heavy update (filtering a list) runs in the background.
*   **Real-Time Scenario:** A search bar filtering a list of 10,000 items. Without `useTransition`, typing in the search box would lag because the heavy list re-render blocks the input keystroke.
*   **Sample Code:**
    ```javascript
    import { useState, useTransition } from 'react';

    function SearchComponent() {
      const [isPending, startTransition] = useTransition();
      const [input, setInput] = useState("");
      const [list, setList] = useState([]);

      const handleChange = (e) => {
        const value = e.target.value;
        
        // Urgent update: Update input field immediately
        setInput(value);

        // Non-urgent update: Filter list in background
        startTransition(() => {
          const filtered = heavyFilterFunction(value);
          setList(filtered);
        });
      };

      return (
        <div>
          <input value={input} onChange={handleChange} />
          {isPending ? <p>Loading list...</p> : <ResultList items={list} />}
        </div>
      );
    }
    ```

---

### 🟡 4. Forms & Validation (Continued)

#### **How do you handle large forms efficiently?**
*   **Detailed Explanation:** Using `useState` for every input in a large form causes the entire component to re-render on every keystroke, which can be slow. Efficient methods:
    1.  **Use `useReducer`:** Consolidate state updates.
    2.  **Libraries (React Hook Form):** Uses uncontrolled components and refs to minimize re-renders.
*   **Real-Time Scenario:** A job application form with 50 fields. Typing in "First Name" shouldn't re-validate the entire form or re-render unrelated fields.
*   **Sample Code (React Hook Form):**
    ```javascript
    import { useForm } from "react-hook-form";

    function App() {
      const { register, handleSubmit, formState: { errors } } = useForm();
      
      const onSubmit = data => console.log(data);

      return (
        <form onSubmit={handleSubmit(onSubmit)}>
          {/* No re-renders on keystroke */}
          <input {...register("firstName", { required: true })} />
          {errors.firstName && <span>This field is required</span>}
          
          <input type="submit" />
        </form>
      );
    }
    ```

---

### 🟠 5. API Calls & Data Fetching (Continued)

#### **Difference between Fetch and Axios?**
*   **Detailed Explanation:**
    *   **Fetch:** Native browser API. Requires manual JSON parsing (`res.json()`). Does not reject promise on HTTP errors (e.g., 404/500).
    *   **Axios:** Third-party library. Automatic JSON transformation. Rejects on non-2xx responses. Supports request timeouts and interceptors.
*   **Real-Time Scenario:** You need to handle a 404 error. Fetch requires checking `res.ok` manually, while Axios goes straight to the `catch` block.
*   **Sample Code:**
    ```javascript
    // Fetch
    fetch(url)
      .then(res => {
        if (!res.ok) throw new Error('Network response was not ok');
        return res.json();
      })
      .then(data => console.log(data))
      .catch(error => console.error(error));

    // Axios
    axios.get(url)
      .then(response => console.log(response.data)) // Auto parsed
      .catch(error => {
        // Catches network errors AND 4xx/5xx responses
        console.error(error);
      });
    ```

#### **How to debounce API calls?**
*   **Detailed Explanation:** Debouncing ensures a function is not called again until a certain amount of time has passed without it being called. Crucial for search inputs.
*   **Real-Time Scenario:** User types "React". Without debounce, API calls fire for "R", "Re", "Rea"... (5 calls). With debounce, it waits 500ms after the user stops typing and fires only 1 call.
*   **Sample Code:**
    ```javascript
    import { useState, useEffect } from 'react';
    import _ from 'lodash'; // or use a custom helper

    function Search() {
      const [query, setQuery] = useState('');

      // Create a debounced function
      const handleSearch = _.debounce((text) => {
        console.log('API Call with:', text);
      }, 500);

      const onChange = (e) => {
        const text = e.target.value;
        setQuery(text);
        handleSearch(text);
      };

      return <input value={query} onChange={onChange} />;
    }
    ```

---

### 🔵 6. State Management (Continued)

#### **How do you handle Optimistic Updates?**
*   **Detailed Explanation:** Updating the UI immediately as if the API request succeeded, before the server response arrives. If the request fails, you roll back the state.
*   **Real-Time Scenario:** A "Like" button on Facebook. You click it, the heart turns red immediately. If the server fails, it un-likes itself.
*   **Sample Code (Redux Toolkit):**
    ```javascript
    updatePost: createAsyncThunk(
      'posts/updatePost',
      async (newPost) => {
        const response = await fetch(`/api/posts/${newPost.id}`, { method: 'PUT', body: JSON.stringify(newPost) });
        return response.json();
      },
      {
        // Optimistic Update Logic
        onPending: (state, action) => {
          state.posts.find(p => p.id === action.meta.arg.id).status = 'saving';
        },
        onFulfilled: (state, action) => {
          state.posts = action.payload;
        },
        onRejected: (state, action) => {
          // ROLLBACK logic here
          state.error = 'Failed to save';
        },
      }
    )
    ```

#### **What is Normalization in Redux?**
*   **Detailed Explanation:** Storing relational data in a flat structure, similar to database tables (IDs as keys), rather than nested arrays.
*   **Real-Time Scenario:** You fetch users and posts. A user has many posts. If you store them nested, updating a specific post requires looping through the user array. With normalization, you look up the post by ID in a `posts` dictionary instantly.
*   **Sample Code:**
    ```javascript
    // BAD (Nested)
    const state = {
      users: [
        { id: 1, name: 'User 1', posts: [{ id: 101, title: 'Post 1' }] }
      ]
    };

    // GOOD (Normalized)
    const state = {
      users: { ids: [1], entities: { 1: { id: 1, name: 'User 1', posts: [101] } } },
      posts: { ids: [101], entities: { 101: { id: 101, title: 'Post 1' } } }
    };
    ```

---

### 🔴 7. Performance Optimization (Continued)

#### **What is Lazy Loading and Suspense?**
*   **Detailed Explanation:** Splitting your code into chunks and loading them only when needed.
*   **Real-Time Scenario:** Your app has a heavy "Admin Dashboard" module. Regular users shouldn't have to download the code for it. Only load it when the user navigates to `/admin`.
*   **Sample Code:**
    ```javascript
    import React, { Suspense, lazy } from 'react';
    import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';

    // This creates a separate JS chunk
    const AdminDashboard = lazy(() => import('./AdminDashboard'));

    function App() {
      return (
        <Router>
          <Suspense fallback={<div>Loading...</div>}>
            <Routes>
              <Route path="/admin" element={<AdminDashboard />} />
            </Routes>
          </Suspense>
        </Router>
      );
    }
    ```

---

### 🟣 8. Routing (Continued)

#### **HashRouter vs BrowserRouter**
*   **Detailed Explanation:**
    *   **BrowserRouter:** Uses HTML5 History API (`pushState`, `popstate`). URLs are clean (`example.com/about`). Requires server-side configuration to redirect all routes to `index.html`.
    *   **HashRouter:** Uses URL hash (`#`). URLs look like `example.com/#/about`. No server config needed, as the server ignores the part after `#`.
*   **Real-Time Scenario:** Use `BrowserRouter` for modern production apps. Use `HashRouter` for static file hosting (like GitHub Pages) where you cannot configure the server routing.

---

### 🟤 9. Security (Continued)

#### **How do you handle CSRF (Cross-Site Request Forgery)?**
*   **Detailed Explanation:** An attack where a malicious site tricks a user into performing an action on your site where they are already authenticated.
*   **Real-Time Scenario:** User is logged into `Bank.com`. They visit `Evil.com`. `Evil.com` sends a hidden POST request to `Bank.com/transfer`.
*   **Prevention:**
    1.  **CSRF Tokens:** Server generates a unique token for each session. Every form submission must include this token.
    2.  **SameSite Cookies:** Set cookie attribute `SameSite=Strict` or `Lax` to prevent browsers from sending cookies in cross-site requests.

#### **How to implement Role-Based Access Control (RBAC)?**
*   **Detailed Explanation:** Checking user permissions before rendering UI or allowing navigation.
*   **Sample Code:**
    ```javascript
    // Higher Order Component for Role Check
    const withRole = (WrappedComponent, allowedRoles) => {
      return (props) => {
        const { user } = useAuth();
        if (allowedRoles.includes(user.role)) {
          return <WrappedComponent {...props} />;
        }
        return <div>Access Denied</div>;
      };
    };

    // Usage
    const AdminPanel = withRole(RealAdminPanel, ['admin']);
    ```

---

### ⚫ 10. Testing (Continued)

#### **What is Snapshot Testing?**
*   **Detailed Explanation:** Capturing the rendered output of a component and saving it. If the UI changes, the test fails, warning the developer. If the change was intentional, you update the snapshot.
*   **Real-Time Scenario:** You are refactoring a library component. You want to ensure you didn't accidentally change the class names or structure of the "Button" component.
*   **Sample Code:**
    ```javascript
    import { render } from '@testing-library/react';
    import MyComponent from './MyComponent';

    test('renders correctly', () => {
      const { asFragment } = render(<MyComponent />);
      // Creates a __snapshots__ folder
      expect(asFragment()).toMatchSnapshot();
    });
    ```

---

### 🔥 11. Advanced & Architect Level (Continued)

#### **How to implement Micro-frontends?**
*   **Detailed Explanation:** Splitting a monolithic frontend into smaller, independently deployable apps.
*   **Real-Time Scenario:** An E-commerce site. "Product List" is built by Team A (React). "Cart" is built by Team B (Vue). "Header" is built by Team C (React).
*   **Implementation:** **Module Federation** (Webpack 5). The "Shell" app loads remote components from different URLs at runtime.

#### **How to handle Offline-First Architecture?**
*   **Detailed Explanation:** Designing the app to function without an internet connection.
*   **Real-Time Scenario:** A note-taking app like Google Keep. You can write notes offline. When connection returns, it syncs.
*   **Implementation:**
    1.  **Service Workers:** Intercept network requests and serve cached assets (PWA).
    2.  **IndexedDB / LocalStorage:** Store data locally.
    3.  **Sync Logic:** Listen for `online` event to push local changes to server.

#### **How to implement Real-time Dashboards?**
*   **Detailed Explanation:** Updating UI instantly when server data changes.
*   **Real-Time Scenario:** A stock trading dashboard or a live delivery tracking map.
*   **Sample Code (WebSockets):**
    ```javascript
    useEffect(() => {
      const socket = new WebSocket('ws://stock-data.com');

      socket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        // Update Redux/Context state
        dispatch(updatePrice(data));
      };

      return () => socket.close();
    }, []);
    ```

#### **How to design Feature Flags?**
*   **Detailed Explanation:** A technique to turn features on or off without deploying code.
*   **Real-Time Scenario:** Rolling out a "New Checkout" flow to only 10% of users. If bugs appear, you turn it off instantly for everyone without a rollback.
*   **Implementation:** Check a configuration JSON (from an API like LaunchDarkly) inside the component.
    ```javascript
    const Checkout = () => {
      const { features } = useFlags();
      if (features.newCheckout) {
        return <NewCheckoutFlow />;
      }
      return <OldCheckoutFlow />;
    };
    ```

<!-- examples:start -->
## More examples & practice

This note explains normalization, optimistic updates, debouncing, RBAC, offline-first and feature flags mostly in words or with sketch code. These examples give complete, working TypeScript versions.

### Example 1 — Normalized state and a real optimistic "Like" with Redux Toolkit (normalization, optimistic updates)
The note's `onPending` / `onFulfilled` options are not real `createAsyncThunk` options. In Redux Toolkit you handle the thunk's lifecycle actions in `extraReducers`. `createEntityAdapter` gives you the normalized `ids` / `entities` shape for free.
```ts
import { createAsyncThunk, createEntityAdapter, createSlice } from "@reduxjs/toolkit";

type Post = { id: number; title: string; liked: boolean; likes: number };

const postsAdapter = createEntityAdapter<Post>(); // state = { ids: [], entities: {} }

export const toggleLike = createAsyncThunk("posts/toggleLike", async (id: number) => {
  const res = await fetch(`/api/posts/${id}/like`, { method: "POST" });
  if (!res.ok) throw new Error("Like failed");
  return (await res.json()) as Post; // server truth
});

function flipLike(post: Post) {
  post.liked = !post.liked;
  post.likes += post.liked ? 1 : -1;
}

const postsSlice = createSlice({
  name: "posts",
  initialState: postsAdapter.getInitialState(),
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(toggleLike.pending, (state, action) => {
        const post = state.entities[action.meta.arg]; // arg = post id
        if (post) flipLike(post); // optimistic: change the UI now
      })
      .addCase(toggleLike.rejected, (state, action) => {
        const post = state.entities[action.meta.arg];
        if (post) flipLike(post); // rollback: flip back
      })
      .addCase(toggleLike.fulfilled, (state, action) => {
        postsAdapter.upsertOne(state, action.payload); // replace with the server version
      });
  },
});

export default postsSlice.reducer;
export const { selectById: selectPostById, selectAll: selectAllPosts } =
  postsAdapter.getSelectors((state: { posts: ReturnType<typeof postsSlice.reducer> }) => state.posts);
```
```text
click Like  -> pending   -> heart red, likes 10 -> 11
server 500  -> rejected  -> heart grey, likes 11 -> 10
server ok   -> fulfilled -> state replaced with server data
```
**Why it matters:** Looking up `entities[id]` is O(1), and one post is stored once, so there is only one place to update.

### Example 2 — A debounce that actually works in a component (debounce API calls)
In the note, `_.debounce(...)` is created inside the component body, so every render makes a new debounced function and the timer is lost. A hook that debounces the value fixes this, and `AbortController` drops outdated responses.
```tsx
import { useEffect, useState } from "react";

function useDebouncedValue<T>(value: T, delay = 500): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id); // typing again cancels the previous timer
  }, [value, delay]);
  return debounced;
}

type Repo = { id: number; name: string };

export function Search() {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 500);
  const [results, setResults] = useState<Repo[]>([]);

  useEffect(() => {
    if (!debouncedQuery) { setResults([]); return; }
    const controller = new AbortController();
    fetch(`/api/search?q=${encodeURIComponent(debouncedQuery)}`, { signal: controller.signal })
      .then((r) => r.json())
      .then(setResults)
      .catch((e) => { if (e.name !== "AbortError") console.error(e); });
    return () => controller.abort(); // cancel the old request if the query changes
  }, [debouncedQuery]);

  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul>{results.map((r) => <li key={r.id}>{r.name}</li>)}</ul>
    </>
  );
}
```
```text
User types "React" quickly -> 0 requests while typing -> 1 request for "React" 500 ms after the last key
```
**Why it matters:** The input is still updated on every key press, but only the settled value triggers the API.

### Example 3 — Role-based routes with React Router (RBAC)
The HOC in the note works, but it crashes when `user` is `null`. A layout route that guards all its children is simpler and handles "not logged in" too.
```tsx
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";

type Role = "admin" | "editor" | "viewer";
type User = { name: string; role: Role };

// useAuth comes from your AuthContext and returns User | null
declare function useAuth(): { user: User | null };

export function RequireRole({ allowed }: { allowed: Role[] }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (!allowed.includes(user.role)) return <Navigate to="/forbidden" replace />;
  return <Outlet />; // render the matched child route
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<p>Login page</p>} />
      <Route path="/forbidden" element={<p>Access denied</p>} />

      <Route element={<RequireRole allowed={["admin", "editor", "viewer"]} />}>
        <Route path="/dashboard" element={<p>Dashboard</p>} />
      </Route>

      <Route element={<RequireRole allowed={["admin"]} />}>
        <Route path="/admin" element={<p>Admin panel</p>} />
        <Route path="/admin/users" element={<p>Users</p>} />
      </Route>
    </Routes>
  );
}
```
> [!WARNING]
> This only hides screens. The API must check the role on every request; anyone can edit client code.

### Example 4 — Offline-first note saving with a retry queue (offline-first)
The note lists the pieces (local store, `online` event, sync). This hook ties them together: if sending fails or the browser is offline, the note goes into a queue in `localStorage`, and the queue is flushed when the connection returns.
```tsx
import { useCallback, useEffect } from "react";

type PendingNote = { clientId: string; text: string };
const KEY = "pending-notes";

const loadQueue = (): PendingNote[] => JSON.parse(localStorage.getItem(KEY) ?? "[]");
const saveQueue = (q: PendingNote[]) => localStorage.setItem(KEY, JSON.stringify(q));

async function send(note: PendingNote) {
  const res = await fetch("/api/notes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(note), // clientId lets the server ignore duplicates
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

async function flushQueue() {
  const queue = loadQueue();
  for (let i = 0; i < queue.length; i++) {
    try {
      await send(queue[i]);
    } catch {
      saveQueue(queue.slice(i)); // keep the rest, in order, for next time
      return;
    }
  }
  saveQueue([]);
}

export function useOfflineNotes() {
  useEffect(() => {
    window.addEventListener("online", flushQueue);
    flushQueue(); // also try on startup
    return () => window.removeEventListener("online", flushQueue);
  }, []);

  return useCallback(async (text: string) => {
    const note = { clientId: crypto.randomUUID(), text };
    saveQueue([...loadQueue(), note]); // always queue first, so nothing is lost
    if (navigator.onLine) await flushQueue();
  }, []);
}
```
**Why it matters:** The user can keep writing on a train. A stable `clientId` makes retries safe because the server can detect duplicates.

### Example 5 — Feature flags with a percentage rollout (feature flags)
The note checks `features.newCheckout`. For "10% of users", the decision must be stable: the same user always gets the same answer. Hash the user id.
```tsx
import { createContext, ReactNode, useContext } from "react";

type FlagConfig = Record<string, { enabled: boolean; rolloutPercent: number }>;

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0; // 32-bit unsigned
  return h;
}

export function isEnabled(flags: FlagConfig, flag: string, userId: string): boolean {
  const cfg = flags[flag];
  if (!cfg || !cfg.enabled) return false;
  return hash(`${flag}:${userId}`) % 100 < cfg.rolloutPercent; // bucket 0-99
}

const FlagsContext = createContext<{ flags: FlagConfig; userId: string }>({ flags: {}, userId: "" });

export function FlagsProvider(props: { flags: FlagConfig; userId: string; children: ReactNode }) {
  return <FlagsContext.Provider value={{ flags: props.flags, userId: props.userId }}>{props.children}</FlagsContext.Provider>;
}

export function useFlag(flag: string) {
  const { flags, userId } = useContext(FlagsContext);
  return isEnabled(flags, flag, userId);
}

// Usage
function Checkout() {
  const newCheckout = useFlag("newCheckout");
  return newCheckout ? <p>New checkout</p> : <p>Old checkout</p>;
}
// <FlagsProvider flags={{ newCheckout: { enabled: true, rolloutPercent: 10 } }} userId="u-1042">
```
**Why it matters:** Set `rolloutPercent` to 0 to switch the feature off for everyone, with no deploy. Raise it to 50, then 100, as confidence grows.

### Practice
1. Why does `fetch` not go to `.catch` on a 404, and how do you fix that?
   **Answer:** `fetch` only rejects on network failure. Check `if (!res.ok) throw new Error(res.statusText)` before `res.json()`, or use Axios, which rejects on non-2xx.
2. Write a Fragment version of a table row group that needs a `key`.
   **Answer:** `items.map(i => <Fragment key={i.id}><tr><td>{i.a}</td></tr><tr><td>{i.b}</td></tr></Fragment>)` with `import { Fragment } from "react"`. The `<>` short syntax cannot take a key.
3. In Example 4, why is the note queued before sending?
   **Answer:** If the tab closes or the request fails halfway, the note is already stored locally and is retried on the next start.
<!-- examples:end -->
