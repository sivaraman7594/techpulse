<!-- part: Interview Q&A -->
# React set 28 - CRUD Operations (Deleting Items), Offline Support & Data Persistence, Undo/Redo Functionalit…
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
