<!-- part: Sets 23–30 — UI Infrastructure, Browser APIs & PWA -->
# React Interview Set 28 — Delete CRUD, Offline Support, Undo/Redo & Monitoring
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five topics: deleting items, offline support, undo/redo, geolocation and logging/monitoring. The main idea is the optimistic update with rollback, and keeping history as data.

```mermaid
sequenceDiagram
    participant U as User
    participant UI as UI state
    participant S as Server
    U->>UI: click delete
    UI->>UI: remove item now
    UI->>S: DELETE request
    alt success
        S-->>UI: 204 OK
    else failure
        S-->>UI: error
        UI->>UI: restore item and show error
    end
```

### Key points
- **Delete:** pessimistic waits for the server; optimistic updates the UI first and rolls back on error.
- **Offline:** cache data (localStorage, IndexedDB or a service worker) and queue writes until online.
- **Online status:** listen to the `online` and `offline` window events.
- **Undo/redo:** keep `past`, `present` and `future` arrays, usually inside a reducer.
- **Geolocation:** `navigator.geolocation` needs permission and HTTPS; handle denial and timeout.
- **Monitoring:** send errors to a service (for example Sentry) from an Error Boundary and global handlers.

### Quick example
```tsx
function reducer(state, action) {
  switch (action.type) {
    case "set": return { past: [...state.past, state.present], present: action.value, future: [] };
    case "undo": {
      const prev = state.past.at(-1);
      return { past: state.past.slice(0, -1), present: prev, future: [state.present, ...state.future] };
    }
    default: return state;
  }
}
// set(1), set(2), undo -> present is 1, future is [2]
```

> [!TIP]
> Always describe the rollback path when you propose an optimistic update.
<!-- visual:end -->

Here are five more topics comparing **Basic**, **Moderate**, and **Advanced** implementations, focusing on **CRUD Logic, Offline Support, State History, and Production Monitoring**.

---

### **46. CRUD Operations (Deleting Items)**

**Scenario:** Deleting an item from a list.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Pessimistic UI (Wait for Server)** | Call API -> Wait for success -> Remove from list. The UI feels laggy. If the network is slow, the user wonders if the click registered. |
| **Moderate** | **Optimistic UI (Instant Removal)** | Remove from list immediately -> Call API. If API fails, show an error toast. The item is gone from view, which might confuse the user if they can't see it failed. |
| **Advanced** | **Optimistic with Rollback** | Remove immediately -> Call API. If API fails, **re-add the item to the list** exactly where it was and show an error. This provides the fastest perceived speed with safety. |

**Code Evolution:**

```jsx
// --- BASIC: Pessimistic (Slow) ---
const deleteItem = async (id) => {
  setLoading(true);
  await api.delete(`/items/${id}`);
  setItems(items.filter(i => i.id !== id)); // Only removes after server says OK
  setLoading(false);
};

// --- MODERATE: Optimistic (Fast but Risky) ---
const deleteItem = (id) => {
  // 1. Update UI immediately
  setItems(items.filter(i => i.id !== id));
  
  // 2. Sync with server
  api.delete(`/items/${id}`).catch(() => {
    alert('Failed to delete'); // Item is already gone from UI!
  });
};

// --- ADVANCED: Optimistic with Rollback (Professional) ---
const deleteItem = async (id) => {
  // 1. Snapshot current state for rollback
  const previousItems = items;
  
  // 2. Optimistic Update
  setItems(items.filter(i => i.id !== id));

  try {
    await api.delete(`/items/${id}`);
  } catch (error) {
    // 3. Rollback on failure
    setItems(previousItems); 
    toast.error('Could not delete item. Restored.');
  }
};
```

---

### **47. Offline Support & Data Persistence**

**Scenario:** The user loses internet connection while using the app.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Network Error Alert** | API calls fail, and generic "Network Error" alerts pop up. The app becomes unusable. |
| **Moderate** | **Online/Offline Event Listener** | Detecting `navigator.onLine`. If offline, disable buttons or show a "You are offline" banner. Prevents failed requests. |
| **Advanced** | **Local-First (IndexedDB/Redux-Persist)** | The app reads/writes to a local database first. It syncs changes to the server in the background when connection returns. The app works seamlessly offline. |

**Code Evolution:**

```jsx
// --- BASIC: Error Handling (Reactive) ---
useEffect(() => {
  fetchUsers().catch(err => alert('Check your internet connection'));
}, []);

// --- MODERATE: Status Detection (Preventive) ---
const [isOnline, setIsOnline] = useState(navigator.onLine);

useEffect(() => {
  const handleOnline = () => setIsOnline(true);
  const handleOffline = () => setIsOnline(false);
  
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  
  return () => { /* cleanup */ };
}, []);

return (
  <div>
    {!isOnline && <div className="warning-banner">You are currently offline</div>}
    <button disabled={!isOnline}>Save Changes</button>
  </div>
);

// --- ADVANCED: Local-First Sync (Resilient) ---
// Using a library like TanStack Query or Redux-Persist with IndexedDB

// 1. Read from local cache immediately
const { data } = useQuery(['users'], fetchUsers, { 
  staleTime: Infinity, // Data is considered fresh
  cacheTime: Infinity 
});

// 2. Mutation queue
const queueMutation = useMutation(updateUser, {
  networkMode: 'offlineFirst', // TanStack Query feature
  onError: (err, variables, context) => {
    // Automatically retries when connection returns
  }
});
```

---

### **48. Undo/Redo Functionality**

**Scenario:** A canvas editor or form where users want to undo their last action.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Reset Button** | Clears the form entirely. Not a real undo. |
| **Moderate** | **History State Array** | Storing a snapshot of the state in an array every time a change happens. Consumes a lot of memory if the state is large. |
| **Advanced** | **Command Pattern (useReducer)** | Storing "actions" (e.g., `{ type: 'MOVE', x: 10 }`) instead of the whole state. To undo, you reverse the action. Much more memory efficient. |

**Code Evolution:**

```jsx
// --- BASIC: Reset (Destructive) ---
const resetForm = () => setFormData(initialState);

// --- MODERATE: State Snapshots (Memory Heavy) ---
const [history, setHistory] = useState([]);
const [currentIndex, setCurrentIndex] = useState(-1);

const handleChange = (newState) => {
  // Save a copy of the whole state
  const newHistory = history.slice(0, currentIndex + 1);
  newHistory.push(newState);
  setHistory(newHistory);
  setCurrentIndex(newHistory.length - 1);
};

const undo = () => {
  if (currentIndex > 0) {
    setCurrentIndex(currentIndex - 1);
    setFormData(history[currentIndex - 1]);
  }
};

// --- ADVANCED: Command Pattern (Efficient) ---
// State tracks 'past' actions and 'future' actions for redo
const initialState = { past: [], present: initialCanvas, future: [] };

function undoableReducer(state, action) {
  const { past, present, future } = state;

  switch (action.type) {
    case 'UNDO':
      const previous = past[past.length - 1];
      const newPast = past.slice(0, past.length - 1);
      return {
        past: newPast,
        present: previous,
        future: [present, ...future]
      };
    case 'DO_SOMETHING':
      // Only store the change instruction, not the whole state
      return {
        past: [...past, present],
        present: doSomething(present, action),
        future: []
      };
    // ...
  }
}
```

---

### **49. User Geolocation**

**Scenario:** Getting the user's current GPS coordinates for a "Store Locator".

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Navigator Callback** | Calling `navigator.geolocation.getCurrentPosition` inside `useEffect`. Does not handle permission denial or timeouts well. |
| **Moderate** | **Custom Hook (Loading/Error)** | Wrapping the API in a hook that handles the async nature, loading state, and permission denied errors explicitly. |
| **Advanced** | **Watch Position (Real-time)** | Using `watchPosition` to track the user moving. Includes logic to stop watching when the component unmounts to save battery. |

**Code Evolution:**

```jsx
// --- BASIC: Direct Call (One-time) ---
useEffect(() => {
  navigator.geolocation.getCurrentPosition(pos => {
    setCoords(pos.coords);
  });
}, []);

// --- MODERATE: useGeolocation Hook (Robust) ---
const useGeolocation = () => {
  const [location, setLocation] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!navigator.geolocation) {
      setError('Geolocation not supported');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => setLocation(pos.coords),
      (err) => setError(err.message)
    );
  }, []);

  return { location, error };
};

// --- ADVANCED: Watch Position (Live) ---
const useWatchPosition = (options) => {
  const [location, setLocation] = useState(null);
  
  useEffect(() => {
    // Start tracking
    const watchId = navigator.geolocation.watchPosition(
      (pos) => setLocation(pos.coords),
      console.error,
      options
    );

    // Stop tracking on unmount (Battery Saver)
    return () => navigator.geolocation.clearWatch(watchId);
  }, [options]);

  return location;
};
```

---

### **50. Application Logging & Monitoring**

**Scenario:** Tracking errors that happen on the user's browser (Production Debugging).

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Console.log** | Logs disappear when the user closes the browser. You never know if your app is crashing in production. |
| **Moderate** | **Global Error Handler** | `window.onerror` or React Error Boundary to log errors to the console or alert the developer. |
| **Advanced** | **Service Integration (Sentry/Datadog)** | Integrating a monitoring SDK. It captures the stack trace, the user's browser version, and breadcrumbs (what they clicked before the crash) and sends it to a dashboard. |

**Code Evolution:**

```jsx
// --- BASIC: Console (Invisible) ---
try {
  riskyFunction();
} catch (err) {
  console.error("Something broke", err); // Only helps local dev
}

// --- MODERATE: Global Error Boundary (Basic Catch) ---
class ErrorBoundary extends React.Component {
  componentDidCatch(error, info) {
    // Maybe send an email to admin?
    logErrorToService(error, info);
  }
  // ... render fallback
}

// --- ADVANCED: Sentry Integration (Contextual) ---
import * as Sentry from "@sentry/react";

// 1. Init once
Sentry.init({ dsn: "YOUR_DSN", environment: "production" });

// 2. Add context to who crashed
Sentry.setUser({ email: "user@example.com" });

// 3. Automatic capture
try {
  riskyFunction();
} catch (err) {
  Sentry.captureException(err); 
  // Dashboard shows: Error message, Browser (Safari 15), OS (iOS), User ID, Click trail.
}
```

<!-- examples:start -->
## More examples & practice

The note explains optimistic delete, offline queues, undo/redo, geolocation and monitoring mostly in words or with partial snippets. These examples show the complete, working versions, including the traps that the short snippets hide.

### Example 1 — Optimistic delete that restores the item at its original position
The note's rollback does `setItems(previousItems)`. If the user deleted or added something else while the request was running, that rollback wipes those changes. Restoring only the failed item is safer.
```tsx
import { useState } from "react";

type Item = { id: number; name: string };

export function ItemList({ initial }: { initial: Item[] }) {
  const [items, setItems] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  async function deleteItem(id: number) {
    const index = items.findIndex((i) => i.id === id);
    if (index === -1) return;
    const removed = items[index];

    setError(null);
    setItems((cur) => cur.filter((i) => i.id !== id));          // 1. remove now

    try {
      const res = await fetch(`/api/items/${id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`);
    } catch {
      setItems((cur) => {                                        // 2. roll back only this item
        if (cur.some((i) => i.id === removed.id)) return cur;
        const copy = [...cur];
        copy.splice(Math.min(index, copy.length), 0, removed);   // same position
        return copy;
      });
      setError(`Could not delete "${removed.name}". It was restored.`);
    }
  }

  return (
    <>
      {error && <p role="alert">{error}</p>}
      <ul>
        {items.map((i) => (
          <li key={i.id}>
            {i.name} <button onClick={() => deleteItem(i.id)}>Delete</button>
          </li>
        ))}
      </ul>
    </>
  );
}
```
```text
Items: A, B, C. Delete B while the network is down:
A, C        (instantly)
A, B, C     (after the request fails) + "Could not delete "B". It was restored."
```
**Why it matters:** using the functional form `setItems(cur => ...)` avoids stale closures, and a 404 counts as success because the item is already gone.

### Example 2 — Offline write queue (outbox) that syncs when the connection returns
The note mentions "queue writes until online" but shows only a library option. This is a small outbox in localStorage plus a hook that flushes it on the `online` event.
```tsx
import { useEffect, useSyncExternalStore } from "react";

type PendingOp = { id: string; url: string; method: "POST" | "PUT" | "DELETE"; body?: unknown };
const KEY = "outbox";

const load = (): PendingOp[] => JSON.parse(localStorage.getItem(KEY) ?? "[]");
const save = (ops: PendingOp[]) => localStorage.setItem(KEY, JSON.stringify(ops));

async function request(op: PendingOp) {
  return fetch(op.url, {
    method: op.method,
    headers: { "Content-Type": "application/json", "Idempotency-Key": op.id }, // safe to retry
    body: op.body ? JSON.stringify(op.body) : undefined,
  });
}

export async function send(op: Omit<PendingOp, "id">): Promise<"sent" | "queued"> {
  const full = { ...op, id: crypto.randomUUID() };
  if (!navigator.onLine) { save([...load(), full]); return "queued"; }
  try {
    const res = await request(full);
    if (res.status >= 500) throw new Error("server");
    return "sent";
  } catch {
    save([...load(), full]);
    return "queued";
  }
}

export async function flushOutbox() {
  for (const op of load()) {
    try {
      const res = await request(op);
      if (res.status >= 500) return;                              // try again later
      save(load().filter((o) => o.id !== op.id));                 // sent, or a 4xx that will never work
    } catch {
      return;                                                     // still offline, keep the rest
    }
  }
}

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnlineStatus() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  useEffect(() => {
    if (online) void flushOutbox();                               // also runs on app start
  }, [online]);
  return online;
}
```
```text
Offline: send({ url: "/api/notes", method: "POST", body: {...} }) -> "queued"
Back online: the "online" event fires -> flushOutbox() sends the queued notes in order
```
> [!WARNING]
> `navigator.onLine === true` only means a network interface is connected, not that your server is reachable. That is why `send` also catches failed requests.

**Why it matters:** the `Idempotency-Key` header lets the server ignore a duplicate if a request was received but the response was lost.

### Example 3 — A reusable undo/redo hook with a history limit
The note shows only `UNDO` and a placeholder. This generic hook adds redo, a size limit and keyboard shortcuts.
```tsx
import { useEffect, useReducer } from "react";

type History<T> = { past: T[]; present: T; future: T[] };
type Action<T> =
  | { type: "set"; value: T }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "reset"; value: T };

const LIMIT = 50;

function reducer<T>(s: History<T>, a: Action<T>): History<T> {
  switch (a.type) {
    case "set":
      if (Object.is(a.value, s.present)) return s;
      return { past: [...s.past, s.present].slice(-LIMIT), present: a.value, future: [] };
    case "undo": {
      if (s.past.length === 0) return s;
      return {
        past: s.past.slice(0, -1),
        present: s.past[s.past.length - 1],
        future: [s.present, ...s.future],
      };
    }
    case "redo": {
      if (s.future.length === 0) return s;
      const [next, ...rest] = s.future;
      return { past: [...s.past, s.present], present: next, future: rest };
    }
    case "reset":
      return { past: [], present: a.value, future: [] };
  }
}

export function useUndoable<T>(initial: T) {
  const [state, dispatch] = useReducer(reducer<T>, { past: [], present: initial, future: [] });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z") return;
      e.preventDefault();
      dispatch({ type: e.shiftKey ? "redo" : "undo" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return {
    value: state.present,
    set: (value: T) => dispatch({ type: "set", value }),
    undo: () => dispatch({ type: "undo" }),
    redo: () => dispatch({ type: "redo" }),
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}

export function TitleEditor() {
  const { value, set, undo, redo, canUndo, canRedo } = useUndoable("");
  return (
    <>
      <input value={value} onChange={(e) => set(e.target.value)} />
      <button onClick={undo} disabled={!canUndo}>Undo</button>
      <button onClick={redo} disabled={!canRedo}>Redo</button>
    </>
  );
}
```
```text
set("a"), set("ab")  -> past: ["", "a"], present: "ab", future: []
undo                 -> past: [""],      present: "a",  future: ["ab"]
redo                 -> past: ["", "a"], present: "ab", future: []
set("x") after undo  -> future is cleared (the redo branch is gone)
```
**Why it matters:** a new `set` clears `future`, exactly like a text editor. `LIMIT` stops the history from growing without bound.

### Example 4 — A geolocation hook with clear errors, plus "nearest store"
The note's `useWatchPosition(options)` re-subscribes on every render if the caller passes an inline `{ ... }` object, because a new object is a new dependency each time. Using the primitive values fixes that. The second part uses the coordinates for a store locator.
```tsx
import { useEffect, useState } from "react";

type GeoState =
  | { status: "loading" }
  | { status: "ok"; coords: GeolocationCoordinates }
  | { status: "error"; message: string };

const MESSAGES: Record<number, string> = {
  1: "Location permission was denied. Enter your postcode instead.",
  2: "Your position is not available right now.",
  3: "Finding your position took too long.",
};

export function useWatchPosition({
  enableHighAccuracy = false,
  timeout = 10_000,
  maximumAge = 30_000,
}: PositionOptions = {}): GeoState {
  const [state, setState] = useState<GeoState>({ status: "loading" });

  useEffect(() => {
    if (!("geolocation" in navigator)) {
      setState({ status: "error", message: "Geolocation is not supported." });
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (pos) => setState({ status: "ok", coords: pos.coords }),
      (err) => setState({ status: "error", message: MESSAGES[err.code] ?? err.message }),
      { enableHighAccuracy, timeout, maximumAge }
    );
    return () => navigator.geolocation.clearWatch(id);   // stop the GPS, save battery
  }, [enableHighAccuracy, timeout, maximumAge]);

  return state;
}

type Point = { lat: number; lng: number };
const toRad = (d: number) => (d * Math.PI) / 180;

export function distanceKm(a: Point, b: Point): number {      // haversine formula
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const stores = [
  { name: "London", lat: 51.5074, lng: -0.1278 },
  { name: "Paris", lat: 48.8566, lng: 2.3522 },
];

export function NearestStore() {
  const geo = useWatchPosition();                               // inline options are not needed
  if (geo.status === "loading") return <p>Finding you...</p>;
  if (geo.status === "error") return <p role="alert">{geo.message}</p>;

  const me = { lat: geo.coords.latitude, lng: geo.coords.longitude };
  const nearest = [...stores].sort((a, b) => distanceKm(me, a) - distanceKm(me, b))[0];
  return <p>Nearest store: {nearest.name} ({distanceKm(me, nearest).toFixed(0)} km)</p>;
}
```
```text
distanceKm(London, Paris) is about 343 km
User denies permission -> "Location permission was denied. Enter your postcode instead."
```
**Why it matters:** always offer a manual fallback such as a postcode field. Many users deny the permission prompt.

### Example 5 — Production error monitoring with Sentry
The note names Sentry but shows only a try/catch. In a real app you set it up once, protect the UI with an error boundary and remove personal data before sending.
```tsx
// main.tsx
import * as Sentry from "@sentry/react";
import { createRoot } from "react-dom/client";
import App from "./App";

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE,
  release: import.meta.env.VITE_APP_VERSION,   // lets you match errors to a deploy
  tracesSampleRate: 0.1,                        // 10 percent of page loads for performance data
  beforeSend(event) {
    if (event.user) {                           // do not send personal data
      delete event.user.email;
      delete event.user.ip_address;
    }
    return event;
  },
});

createRoot(document.getElementById("root")!).render(
  <Sentry.ErrorBoundary
    fallback={({ resetError }) => (
      <div role="alert">
        <p>Something went wrong. We have been notified.</p>
        <button onClick={resetError}>Try again</button>
      </div>
    )}
  >
    <App />
  </Sentry.ErrorBoundary>
);

// After login: identify by id only
Sentry.setUser({ id: "42" });

// In a feature: breadcrumbs and tagged errors
export async function pay(orderId: string) {
  Sentry.addBreadcrumb({ category: "checkout", message: "Clicked Pay", level: "info" });
  try {
    await fetch(`/api/orders/${orderId}/pay`, { method: "POST" });
  } catch (err) {
    Sentry.captureException(err, { tags: { feature: "checkout" }, extra: { orderId } });
    throw err;   // still let the UI show an error
  }
}
```
**Why it matters:** the error boundary catches render errors, Sentry's default handlers catch uncaught errors and unhandled promise rejections, and the `release` tag tells you which deploy introduced a bug.

### Practice
1. In Example 1, why is a 404 response treated as a successful delete?
   **Answer:** The goal of DELETE is that the item does not exist. A 404 means it is already gone (for example, deleted in another tab), so restoring it would show something that does not exist.
2. In Example 3, what is `future` after `set("a")`, `set("b")`, `undo`, `undo`, `set("c")`?
   **Answer:** `[]`. After two undos the future is `["a", "b"]`, but `set("c")` creates a new branch and clears it. `past` is `[""]` and `present` is `"c"`.
3. Why does Example 4 destructure `enableHighAccuracy`, `timeout` and `maximumAge` instead of using an `options` object in the dependency array?
   **Answer:** Objects are compared by reference. A new object each render would clear and restart the watch every render. Primitive values only change when their value changes.
<!-- examples:end -->
