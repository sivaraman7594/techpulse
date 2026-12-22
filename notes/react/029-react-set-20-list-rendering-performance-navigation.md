<!-- part: Sets 17–22 — Everyday Patterns, Basic to Advanced -->
# React Interview Set 20 — Lists, Routing, Network Layer & Error Handling
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five basic/moderate/advanced topics: list rendering, routing, network layer, error handling and lifecycle subscriptions. The recurring idea is isolating work so one change does not cause everything to redo.

```mermaid
flowchart TD
    P["Parent re-renders"] --> L["List component"]
    L --> M{"Item wrapped in React.memo?"}
    M -->|"No"| R["Every item re-renders"]
    M -->|"Yes, props same"| S["Item skipped"]
    M -->|"Yes, props changed"| U["Only that item renders"]
```

### Key points
- **List rendering:** map in render, then extract an item component, then `React.memo` to skip unchanged items.
- **Navigation:** plain anchors reload the page; a router gives client-side navigation, and route-level code splitting is the advanced step.
- **Network layer:** scattered `fetch` calls, then an API module, then a shared client with interceptors or a query library.
- **Error handling:** try/catch per call, then error state in UI, then Error Boundaries plus global handling.
- **Subscriptions:** always return a cleanup function from `useEffect` to avoid leaks.
- **Stable keys:** use ids, not array indexes, so memoization and reordering work.

### Quick example
```tsx
const Item = React.memo(({ user, selected }) => <li>{user.name}</li>);
// Parent re-renders because selectedId changed:
// only the two items whose `selected` prop changed re-render.
useEffect(() => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id); // cleanup on unmount
}, []);
```

> [!TIP]
> `React.memo` only helps if props are referentially stable; pair it with `useCallback` or `useMemo` for function and object props.
<!-- visual:end -->

Here are five more topics comparing **Basic**, **Moderate**, and **Advanced** implementations, focusing on performance, architecture, and reliability.

---

### **6. List Rendering & Performance**

**Scenario:** Displaying a list of items where the parent component frequently updates (e.g., a timer or a separate input field).

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Map in Render** | Logic is mixed with JSX. Every time the parent re-renders (even unrelated state), the entire list function runs again. |
| **Moderate** | **Extracted Component** | Moving the list item into a separate component. Improves readability and separation of concerns. |
| **Advanced** | **Memoization (`React.memo`)** | Wrapping the list item in `React.memo`. If the parent re-renders but the list data hasn't changed, the list items skip re-rendering entirely. |

**Code Evolution:**

```jsx
// --- BASIC: Map in Render (Inefficient) ---
const UserList = ({ users, selectedUserId }) => {
  // Every time 'selectedUserId' changes, this map runs and creates new vDOM
  return (
    <ul>
      {users.map(user => (
        <li key={user.id} style={{ color: user.id === selectedUserId ? 'red' : 'black' }}>
          {user.name}
        </li>
      ))}
    </ul>
  );
};

// --- MODERATE: Extracted Component (Readable) ---
const UserItem = ({ user, isSelected }) => {
  return <li style={{ color: isSelected ? 'red' : 'black' }}>{user.name}</li>;
};

const UserList = ({ users, selectedUserId }) => {
  return (
    <ul>
      {users.map(user => (
        <UserItem 
          key={user.id} 
          user={user} 
          isSelected={user.id === selectedUserId} 
        />
      ))}
    </ul>
  );
};

// --- ADVANCED: Memoization (Optimized) ---
// React.memo checks props. If 'user' and 'isSelected' are the same, it skips rendering.
const UserItem = React.memo(({ user, isSelected }) => {
  console.log(`Rendering ${user.name}`);
  return <li style={{ color: isSelected ? 'red' : 'black' }}>{user.name}</li>;
});

const UserList = ({ users, selectedUserId }) => {
  return (
    <ul>
      {users.map(user => (
        <UserItem 
          key={user.id} 
          user={user} 
          isSelected={user.id === selectedUserId} 
        />
      ))}
    </ul>
  );
};
```

---

### **7. Navigation & Routing**

**Scenario:** Moving between pages in an application.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Conditional State** | Using `useState` to show/hide "pages". The URL stays the same (`localhost:3000`). Users can't bookmark or use the back button. |
| **Moderate** | **Declarative Router** | Using `react-router-dom`. Maps URL paths to components. Enables browser history, bookmarking, and deep linking. |
| **Advanced** | **Protected Routes (Guards)** | A wrapper component that checks authentication logic before rendering the route. Redirects unauthenticated users to login. |

**Code Evolution:**

```jsx
// --- BASIC: Conditional State (Broken UX) ---
const App = () => {
  const [page, setPage] = useState('home');

  return (
    <div>
      <nav>
        <button onClick={() => setPage('home')}>Home</button>
        <button onClick={() => setPage('dashboard')}>Dashboard</button>
      </nav>
      {page === 'home' && <HomePage />}
      {page === 'dashboard' && <DashboardPage />}
    </div>
  );
};

// --- MODERATE: React Router (Standard) ---
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';

const App = () => (
  <BrowserRouter>
    <nav>
      <Link to="/">Home</Link>
      <Link to="/dashboard">Dashboard</Link>
    </nav>
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/dashboard" element={<DashboardPage />} />
    </Routes>
  </BrowserRouter>
);

// --- ADVANCED: Protected Route (Secure) ---
const ProtectedRoute = ({ user, children }) => {
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

const App = () => (
  <BrowserRouter>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route 
        path="/dashboard" 
        element={
          <ProtectedRoute user={currentUser}>
            <DashboardPage />
          </ProtectedRoute>
        } 
      />
    </Routes>
  </BrowserRouter>
);
```

---

### **8. Network Layer Architecture**

**Scenario:** Making HTTP requests to a backend API.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Direct Fetch in Component** | Writing `fetch` logic inside `useEffect`. Hard-coded URLs, repeated headers, difficult to test or change. |
| **Moderate** | **Service Layer** | Creating a separate `api.js` file. Functions like `getUsers()` abstract the URL logic. Components call these functions. |
| **Advanced** | **Axios Interceptors** | Configuring a global axios instance. Automatically injects auth tokens and handles global errors (like 401 logout) without code in every request. |

**Code Evolution:**

```jsx
// --- BASIC: Direct Fetch (Messy) ---
const UserProfile = () => {
  const [user, setUser] = useState(null);
  
  useEffect(() => {
    fetch('https://api.mysite.com/user/1', {
      headers: { 'Authorization': 'Bearer ' + token }
    })
      .then(res => res.json())
      .then(data => setUser(data));
  }, []);

  return <div>{user?.name}</div>;
};

// --- MODERATE: Service Layer (Cleaner) ---
// services/userService.js
export const getUser = (id) => {
  return fetch(`https://api.mysite.com/user/${id}`).then(r => r.json());
};

// UserProfile.jsx
import { getUser } from '../services/userService';
const UserProfile = () => {
  // ... same useEffect logic, but cleaner call
  useEffect(() => {
    getUser(1).then(setUser);
  }, []);
  // ...
};

// --- ADVANCED: Interceptors (Powerful) ---
// api/client.js
import axios from 'axios';

const api = axios.create({ baseURL: 'https://api.mysite.com' });

// Auto-inject token
api.interceptors.request.use(config => {
  config.headers.Authorization = `Bearer ${getToken()}`;
  return config;
});

// Auto-handle errors (e.g., force logout on 401)
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response.status === 401) store.dispatch(logout());
    return Promise.reject(err);
  }
);

export default api;

// UserProfile.jsx
import api from '../api/client';
// Just use api.get. Token is injected, errors are handled.
useEffect(() => {
  api.get('/user/1').then(res => setUser(res.data));
}, []);
```

---

### **9. Error Handling**

**Scenario:** Dealing with application crashes or runtime errors.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Null Checks** | Using `&&` or `?.` to prevent accessing undefined properties. Prevents some crashes, but hard to track bugs. |
| **Moderate** | **Try/Catch Blocks** | Wrapping risky code (like API calls) in `try/catch`. Allows setting specific error states to show user feedback. |
| **Advanced** | **Error Boundaries** | A React component that catches JavaScript errors anywhere in the child component tree. Prevents the whole app from crashing ("White Screen of Death"). |

**Code Evolution:**

```jsx
// --- BASIC: Null Checks (Defensive) ---
const UserDetails = ({ user }) => {
  // If user is null, we hide the component
  if (!user) return null;
  return <h1>{user.name}</h1>;
};

// --- MODERATE: Try/Catch (Reactive) ---
const UserDetails = () => {
  const [error, setError] = useState(null);

  useEffect(() => {
    try {
      fetchData();
    } catch (e) {
      setError('Failed to load');
    }
  }, []);

  if (error) return <div>{error}</div>;
  // ...
};

// --- ADVANCED: Error Boundary (Robust) ---
// ErrorBoundary.jsx (Must be a Class Component)
class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    logErrorToService(error, info); // Log to Sentry/Bugsnag
  }

  render() {
    if (this.state.hasError) {
      return <h1>Something went wrong.</h1>;
    }
    return this.props.children;
  }
}

// Usage: Wrapping risky parts of the app
<ErrorBoundary>
  <UserDetails />
</ErrorBoundary>
```

---

### **10. Lifecycle & Subscriptions**

**Scenario:** Setting up a timer or a websocket connection when a component mounts.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Effect without Cleanup** | Setting up the subscription. Forgetting to tear it down causes memory leaks and errors when the component unmounts. |
| **Moderate** | **Effect with Cleanup** | Returning a function from `useEffect` to clear the interval or close the socket. Prevents memory leaks. |
| **Advanced** | **Custom Hook Abstraction** | Encapsulating the setup/cleanup logic into a hook like `useTimer`. The component just consumes the value (`count`), unaware of the lifecycle details. |

**Code Evolution:**

```jsx
// --- BASIC: No Cleanup (Memory Leak) ---
const Timer = () => {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    // This interval keeps running even if user navigates away!
    setInterval(() => {
      setSeconds(s => s + 1);
    }, 1000);
  }, []);

  return <div>{seconds}</div>;
};

// --- MODERATE: Cleanup Function (Correct) ---
const Timer = () => {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setSeconds(s => s + 1);
    }, 1000);

    // Cleanup: runs when component unmounts
    return () => clearInterval(interval);
  }, []);

  return <div>{seconds}</div>;
};

// --- ADVANCED: Custom Hook (Reusable Logic) ---
// hooks/useTimer.js
const useTimer = (interval = 1000) => {
  const [seconds, setSeconds] = useState(0);
  
  useEffect(() => {
    const id = setInterval(() => setSeconds(s => s + 1), interval);
    return () => clearInterval(id);
  }, [interval]);

  return seconds;
};

// Timer.jsx
const Timer = () => {
  // Component logic is clean and declarative
  const seconds = useTimer(1000);
  return <div>{seconds}</div>;
};
```

<!-- examples:start -->
## More examples & practice

The quick example shows `React.memo` and a cleanup function. These examples add the memo pitfall with callbacks, route guards with the React Router data API, a fetch wrapper with timeout and retry, error boundaries with `react-error-boundary`, and a subscription hook that survives StrictMode.

### Example 1 — React.memo is defeated by an inline callback
Wrapping `UserItem` in `memo` does nothing if the parent passes a new function on every render. A counter in the parent makes the problem visible.
```tsx
import { memo, useCallback, useState } from "react";

interface User { id: number; name: string }

const UserItem = memo(function UserItem(
  { user, selected, onSelect }: { user: User; selected: boolean; onSelect: (id: number) => void },
) {
  console.log("render", user.name);
  return (
    <li style={{ color: selected ? "red" : "black" }} onClick={() => onSelect(user.id)}>
      {user.name}
    </li>
  );
});

export function UserList({ users }: { users: User[] }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [ticks, setTicks] = useState(0);                    // unrelated state, for example a timer

  // useCallback keeps the same function between renders
  const handleSelect = useCallback((id: number) => setSelectedId(id), []);

  return (
    <>
      <button onClick={() => setTicks(t => t + 1)}>Tick {ticks}</button>
      <ul>
        {users.map(u => (
          <UserItem key={u.id} user={u} selected={u.id === selectedId} onSelect={handleSelect} />
        ))}
      </ul>
    </>
  );
}
```
```text
With useCallback, 100 users:
  click Tick            -> 0 "render" logs
  select user 7         -> 2 logs (the previously selected row and row 7)
With onSelect={id => setSelectedId(id)} inline:
  click Tick            -> 100 logs (memo is useless)
```
**Why it matters:** `memo`, `useCallback` and stable keys work as a team. If one is missing, the others save nothing. (React Compiler can add much of this automatically.)

### Example 2 — Route guards with loaders and lazy routes (React Router data API)
A `ProtectedRoute` wrapper works, but loaders can redirect before the page renders, and `lazy` splits the code per route.
```tsx
import { createBrowserRouter, redirect, RouterProvider, type LoaderFunctionArgs } from "react-router-dom";
import { isLoggedIn } from "./auth";

function requireAuth({ request }: LoaderFunctionArgs) {
  if (!isLoggedIn()) {
    const from = new URL(request.url).pathname;
    throw redirect(`/login?from=${encodeURIComponent(from)}`);
  }
  return null;
}

const router = createBrowserRouter([
  { path: "/", Component: HomePage },
  { path: "/login", Component: LoginPage },
  {
    path: "/dashboard",
    loader: requireAuth,                                     // runs before the page renders
    lazy: async () => {
      const { DashboardPage } = await import("./DashboardPage");   // separate JS chunk
      return { Component: DashboardPage };
    },
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
```
```text
Anonymous user opens /dashboard   -> redirected to /login?from=%2Fdashboard (dashboard chunk is not even downloaded)
After login, navigate(from)       -> user lands on /dashboard
```
> [!WARNING]
> A client-side guard only improves the user experience. The API must check the token on every request, because anyone can change JavaScript in their own browser.

**Why it matters:** the check runs once per navigation, not after the protected page already started rendering.

### Example 3 — A fetch wrapper with timeout and retry for GET
The note's interceptor reads `err.response.status`, which crashes on network errors. With plain `fetch` you can build the same safety into one function.
```ts
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export async function api<T>(path: string, init: RequestInit = {}, retries = 2): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(`/api${path}`, {
        ...init,
        headers,
        signal: init.signal ?? AbortSignal.timeout(8000),     // give up after 8 seconds
      });
      if (!res.ok) throw new ApiError(res.status, `HTTP ${res.status}`);
      return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
    } catch (e) {
      const aborted = e instanceof DOMException && e.name === "AbortError";   // user cancelled
      const serverFault = !(e instanceof ApiError) || e.status >= 500;        // network or 5xx
      const canRetry = method === "GET" && attempt < retries && serverFault && !aborted;
      if (!canRetry) throw e;
      await sleep(300 * 2 ** attempt);                         // 300 ms, 600 ms
    }
  }
}

// Usage
try {
  const user = await api<{ name: string }>("/users/1");
} catch (e) {
  if (e instanceof ApiError && e.status === 404) console.log("No such user");
}
```
```text
GET /api/users/1 -> 503, 503, 200   -> returns the user (2 retries used)
POST /api/orders -> 503             -> throws at once (never retry a non-idempotent request blindly)
GET /api/users/9 -> 404             -> throws ApiError at once (a retry cannot help)
```
**Why it matters:** retries only happen where they are safe, and failures arrive as a typed `ApiError`.

### Example 4 — Error boundaries with react-error-boundary
A class component works, but this library gives a reset button, reset keys and a hook for errors that boundaries cannot catch by themselves (event handlers and async code).
```tsx
import { ErrorBoundary, useErrorBoundary, type FallbackProps } from "react-error-boundary";
import { useState } from "react";

function Fallback({ error, resetErrorBoundary }: FallbackProps) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <div role="alert">
      <p>Something went wrong: {message}</p>
      <button onClick={resetErrorBoundary}>Try again</button>
    </div>
  );
}

function SaveButton() {
  const { showBoundary } = useErrorBoundary();

  async function save() {
    try {
      const res = await fetch("/api/save", { method: "POST" });
      if (!res.ok) throw new Error(`Save failed (${res.status})`);
    } catch (e) {
      showBoundary(e);            // an async error is sent to the nearest boundary
    }
  }
  return <button onClick={save}>Save</button>;
}

export function Page({ userId }: { userId: string }) {
  return (
    <ErrorBoundary
      FallbackComponent={Fallback}
      resetKeys={[userId]}                                  // a new user resets the error automatically
      onError={(error, info) => console.error(error, info.componentStack)}   // send to Sentry here
    >
      <SaveButton />
      <UserDetails id={userId} />
    </ErrorBoundary>
  );
}
```
```text
Render error inside UserDetails -> only this section shows "Something went wrong", the rest of the app stays alive
User clicks "Try again"          -> the children render again
```
**Why it matters:** a plain `try/catch` in an event handler does not reach a boundary, so `showBoundary` closes that gap.

### Example 5 — A subscription hook, and what StrictMode does to it
In development, StrictMode mounts, unmounts and mounts every component again to expose missing cleanup. A correct subscribe/unsubscribe pair survives it.
```tsx
import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  console.log("subscribe");
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    console.log("unsubscribe");
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function useOnlineStatus() {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,     // client snapshot
    () => true,                 // server snapshot
  );
}

export function StatusBar() {
  const online = useOnlineStatus();
  return <p>{online ? "Online" : "Offline - changes will sync later"}</p>;
}
```
```text
Dev console on first mount (StrictMode):
subscribe
unsubscribe
subscribe
Production: subscribe (once)
```
**Why it matters:** if the cleanup were missing, you would see two active listeners after the first render. The double run is a test, not a bug.

### Practice
1. A memoized row still re-renders on every parent render. The prop `style={{ color: "red" }}` is passed. Why, and what is the fix?
   **Answer:** the inline object is a new reference each time. Move it to a constant outside the component, or wrap it in `useMemo`.
2. Write a `useTimer` hook that can be paused.
   **Answer:**
   ```tsx
   function useTimer(running: boolean, ms = 1000) {
     const [seconds, setSeconds] = useState(0);
     useEffect(() => {
       if (!running) return;
       const id = setInterval(() => setSeconds(s => s + 1), ms);
       return () => clearInterval(id);
     }, [running, ms]);
     return seconds;
   }
   ```
<!-- examples:end -->
