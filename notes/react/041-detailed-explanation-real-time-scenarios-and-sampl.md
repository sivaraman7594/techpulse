<!-- part: Real-Time Scenarios & Challenges -->
# React Interview Scenarios Continued — Detailed Answers, Part A
> From your notes · React · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Detailed explanations with real-time scenarios and sample code across React fundamentals, hooks, forms, data fetching, state, performance, routing, security, testing and architecture. Start with how JSX becomes elements and how state drives re-renders.

```mermaid
flowchart LR
    T["Topic map"] --> F["Fundamentals"]
    T --> H["Hooks"]
    T --> FV["Forms and validation"]
    T --> API["API and data fetching"]
    T --> ST["State management"]
    T --> PF["Performance"]
    T --> RT["Routing"]
    T --> SC["Security"]
    T --> TS["Testing"]
    T --> AR["Architect level"]
```

```mermaid
flowchart LR
    J["JSX"] --> C["createElement call"] --> E["React element object"] --> V["Virtual DOM tree"] --> D["Real DOM update"]
```

### Key points
- **JSX** is syntax sugar for element-creating calls; the compiler (Babel, SWC, esbuild) converts it.
- **Fragments** group children without adding DOM nodes.
- **Hooks** must be called at the top level, in the same order every render.
- **Forms:** controlled inputs keep state in React; uncontrolled read from the DOM via refs.
- **Data fetching:** handle loading, error and cancellation, or use a query library.
- **Performance:** measure first; use memoization, code splitting and virtualization where it matters.
- **Security:** React escapes text by default; `dangerouslySetInnerHTML` needs sanitization.
- **Testing:** test behavior with React Testing Library, not implementation details.

### Quick example
```tsx
const el = <h1 className="greeting">Hello</h1>;
// compiles to the equivalent of:
// createElement("h1", { className: "greeting" }, "Hello")
// result: { type: "h1", props: { className: "greeting", children: "Hello" } }
```

> [!TIP]
> Explain that a React element is just a plain object describing the UI; React then reconciles it with the previous tree.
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

This note explains many topics with short snippets. These examples fix or complete the ones where the short snippet is incomplete or misleading: `useTransition`, debouncing, optimistic updates in Redux Toolkit, normalization, role-based access, feature flags and behavior testing.

### Example 1 — `useTransition` the right way: defer the rendering, not the filter call
The note calls `heavyFilterFunction` inside `startTransition`. That callback runs immediately, so the filtering still blocks typing. What a transition makes interruptible is the **render** caused by the state update. So put the query in transition state and derive the list from it.
```tsx
import { memo, useMemo, useState, useTransition } from "react";

const ALL_ITEMS = Array.from({ length: 10_000 }, (_, i) => `Item ${i + 1}`);

const ResultList = memo(function ResultList({ items }: { items: string[] }) {
  return <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul>;
});

export function Search() {
  const [input, setInput] = useState("");   // urgent: what the user typed
  const [query, setQuery] = useState("");   // non-urgent: what the list uses
  const [isPending, startTransition] = useTransition();

  const results = useMemo(() => {
    const q = query.toLowerCase();
    return ALL_ITEMS.filter((i) => i.toLowerCase().includes(q)).slice(0, 500);
  }, [query]);

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setInput(value);                         // input stays responsive
    startTransition(() => setQuery(value));  // the list render can be interrupted
  }

  return (
    <>
      <input value={input} onChange={onChange} placeholder="Filter items" />
      {isPending && <p>Updating list...</p>}
      <div style={{ opacity: isPending ? 0.6 : 1 }}>
        <ResultList items={results} />
      </div>
    </>
  );
}
```
When you do not own the state setter (for example the value is a prop), `useDeferredValue` gives the same effect:
```tsx
const deferredQuery = useDeferredValue(query);   // lags behind during heavy renders
const results = useMemo(() => filterItems(deferredQuery), [deferredQuery]);
```
**Why it matters:** the old list stays on screen (dimmed) while the new one renders, so typing never freezes. The `memo` on `ResultList` avoids re-rendering it when only `input` changes.

### Example 2 — A debounce that really debounces
The note creates `_.debounce(...)` inside the component body. Every render makes a new debounced function with its own timer, so each keystroke starts a separate timer and all of them fire. The debounced function must be created once.
```tsx
import debounce from "lodash/debounce";
import { useEffect, useMemo, useRef, useState } from "react";

export function useDebouncedCallback<A extends unknown[]>(fn: (...args: A) => void, delay: number) {
  const fnRef = useRef(fn);
  useEffect(() => { fnRef.current = fn; });            // always call the latest function

  const debounced = useMemo(
    () => debounce((...args: A) => fnRef.current(...args), delay),
    [delay]                                            // created once per delay value
  );
  useEffect(() => () => debounced.cancel(), [debounced]);   // no call after unmount
  return debounced;
}

export function Search() {
  const [query, setQuery] = useState("");
  const search = useDebouncedCallback((text: string) => {
    console.log("API call with:", text);
  }, 500);

  return (
    <input
      value={query}
      onChange={(e) => { setQuery(e.target.value); search(e.target.value); }}
    />
  );
}
```
```text
Typing "React" with less than 500 ms between keys:
Console: API call with: React        (one call)
The buggy version in the note: API call with: R, Re, Rea, Reac, React   (five calls, 500 ms later)
```
**Why it matters:** the ref keeps the debounced function stable while still seeing fresh state, and `cancel()` stops a pending call from running after the component is gone.

### Example 3 — Optimistic "Like" with Redux Toolkit that really compiles
The note puts `onPending`, `onFulfilled` and `onRejected` inside `createAsyncThunk`. Those options do not exist there. The handlers belong in `extraReducers`, and the thunk's `meta.arg` holds the id.
```ts
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

type Post = { id: number; title: string; liked: boolean; likes: number };

export const toggleLike = createAsyncThunk(
  "posts/toggleLike",
  async (postId: number) => {
    const res = await fetch(`/api/posts/${postId}/like`, { method: "POST" });
    if (!res.ok) throw new Error("Like failed");
    return (await res.json()) as { id: number; likes: number };   // server truth
  }
);

const flip = (p: Post) => { p.liked = !p.liked; p.likes += p.liked ? 1 : -1; };

const postsSlice = createSlice({
  name: "posts",
  initialState: { items: [] as Post[], error: null as string | null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(toggleLike.pending, (state, action) => {
        const post = state.items.find((p) => p.id === action.meta.arg);
        if (post) flip(post);                          // optimistic: change the UI now
        state.error = null;
      })
      .addCase(toggleLike.fulfilled, (state, action) => {
        const post = state.items.find((p) => p.id === action.payload.id);
        if (post) post.likes = action.payload.likes;   // sync the exact count
      })
      .addCase(toggleLike.rejected, (state, action) => {
        const post = state.items.find((p) => p.id === action.meta.arg);
        if (post) flip(post);                          // rollback: flip it back
        state.error = "Could not update the like.";
      });
  },
});

export default postsSlice.reducer;
```
```text
dispatch(toggleLike(7))          -> pending:   liked true,  likes 10 -> 11   (heart turns red)
server returns 500               -> rejected:  liked false, likes 11 -> 10   + error message
server returns { id: 7, likes: 12 } -> fulfilled: likes = 12 (someone else liked too)
```
**Why it matters:** Immer lets you write the "mutating" code safely inside reducers. Because pending and rejected both use `flip`, the rollback is exactly the inverse of the optimistic change.

### Example 4 — Normalized state with `createEntityAdapter`
The note shows the shape of normalized data by hand. Redux Toolkit generates this shape, the CRUD reducers and memoized selectors for you.
```ts
import { createEntityAdapter, createSlice } from "@reduxjs/toolkit";

type ApiUser = { id: number; name: string; posts: { id: number; title: string }[] };
type Post = { id: number; userId: number; title: string };

const postsAdapter = createEntityAdapter<Post>();      // uses `id` as the key by default

const postsSlice = createSlice({
  name: "posts",
  initialState: postsAdapter.getInitialState(),
  reducers: {
    postsLoaded: postsAdapter.setAll,
    postUpdated: postsAdapter.updateOne,
  },
});

export const { postsLoaded, postUpdated } = postsSlice.actions;
export const { selectAll: selectAllPosts, selectById: selectPostById } =
  postsAdapter.getSelectors((state: { posts: ReturnType<typeof postsSlice.reducer> }) => state.posts);

// Flatten the nested API response before dispatching
export function flattenPosts(users: ApiUser[]): Post[] {
  return users.flatMap((u) => u.posts.map((p) => ({ ...p, userId: u.id })));
}

// Usage
// dispatch(postsLoaded(flattenPosts(apiUsers)));
// dispatch(postUpdated({ id: 101, changes: { title: "New title" } }));   // O(1) lookup, no loops
```
```text
state.posts after postsLoaded:
{ ids: [101], entities: { 101: { id: 101, userId: 1, title: "Post 1" } } }

after postUpdated({ id: 101, changes: { title: "New title" } }):
{ ids: [101], entities: { 101: { id: 101, userId: 1, title: "New title" } } }
```
**Why it matters:** one post exists in one place, so a component that shows it updates once, and you never have to loop through users to find it.

### Example 5 — A role guard for routes and a percentage rollout for feature flags
The note's `withRole` crashes when `user` is `null` (not logged in yet) and mixes access control into each component. A route guard handles loading, login and role in one place. The flag helper shows how a 10% rollout works without a server round trip per check.
```tsx
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth";            // your AuthContext hook: { user, loading }

type Role = "admin" | "editor" | "user";

export function RequireRole({ allowed }: { allowed: Role[] }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p>Loading...</p>;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (!allowed.includes(user.role)) return <Navigate to="/forbidden" replace />;
  return <Outlet />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireRole allowed={["admin"]} />}>
        <Route path="/admin" element={<AdminPanel />} />
      </Route>
      <Route element={<RequireRole allowed={["admin", "editor"]} />}>
        <Route path="/articles/new" element={<NewArticle />} />
      </Route>
    </Routes>
  );
}
```
```ts
// flags.ts - the same user always gets the same answer
type Flag = { key: string; enabled: boolean; rolloutPercent: number };

function hash(text: string): number {             // FNV-1a, 32-bit
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function isEnabled(flag: Flag, userId: string): boolean {
  if (!flag.enabled) return false;                          // global kill switch
  return hash(`${flag.key}:${userId}`) % 100 < flag.rolloutPercent;
}

// isEnabled({ key: "newCheckout", enabled: true, rolloutPercent: 10 }, "user-42")
// -> the same true/false every time for user-42; about 10 in 100 users get true
```
> [!IMPORTANT]
> A role check in React only hides screens. Every API endpoint must check the role again on the server.

**Why it matters:** the hash makes the rollout sticky (a user does not flip between old and new checkout), and setting `enabled: false` turns the feature off for everyone at once.

### Example 6 — Test behavior instead of a snapshot
A snapshot fails on any markup change and says nothing about what the component should do. A behavior test with React Testing Library and Vitest checks what the user sees, including the failure path.
```tsx
// LikeButton.tsx
import { useState } from "react";

export function LikeButton({ initialLikes, onLike }: { initialLikes: number; onLike: () => Promise<void> }) {
  const [likes, setLikes] = useState(initialLikes);
  const [error, setError] = useState(false);

  async function click() {
    setError(false);
    setLikes((l) => l + 1);                // optimistic
    try {
      await onLike();
    } catch {
      setLikes((l) => l - 1);              // rollback
      setError(true);
    }
  }

  return (
    <>
      <button onClick={click}>Like ({likes})</button>
      {error && <p role="alert">Could not like this post.</p>}
    </>
  );
}
```
```tsx
// LikeButton.test.tsx
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LikeButton } from "./LikeButton";

describe("LikeButton", () => {
  it("increases the count after a successful like", async () => {
    const user = userEvent.setup();
    render(<LikeButton initialLikes={5} onLike={vi.fn().mockResolvedValue(undefined)} />);

    await user.click(screen.getByRole("button", { name: /like/i }));

    expect(screen.getByRole("button")).toHaveTextContent("Like (6)");
  });

  it("rolls back and shows an error when the API fails", async () => {
    const user = userEvent.setup();
    render(<LikeButton initialLikes={5} onLike={vi.fn().mockRejectedValue(new Error("500"))} />);

    await user.click(screen.getByRole("button", { name: /like/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not like this post.");
    expect(screen.getByRole("button")).toHaveTextContent("Like (5)");
  });
});
```
```text
 LikeButton
   increases the count after a successful like
   rolls back and shows an error when the API fails
 Tests  2 passed (2)
```
**Why it matters:** you can rewrite the component (change class names, split into parts) and the tests still pass as long as the behavior is the same.

### Practice
1. In Example 1, what is the difference between `input` and `query`, and what would happen if you used only one state variable?
   **Answer:** `input` is urgent (shows what the user typed), `query` is allowed to lag. With one variable, both updates are the same priority, so a slow list render would delay the text in the box.
2. Why must `useDebouncedCallback` in Example 2 keep the callback in a ref?
   **Answer:** The debounced function is created once, so without the ref it would keep calling the first version of `fn` with stale state. The ref always points to the newest function.
3. In Example 5, what does `hash(...) % 100 < rolloutPercent` give when `rolloutPercent` is 0 and when it is 100?
   **Answer:** With 0 the result is always `false` (nobody), and with 100 it is always `true` (everybody), because the remainder is always from 0 to 99.
<!-- examples:end -->
