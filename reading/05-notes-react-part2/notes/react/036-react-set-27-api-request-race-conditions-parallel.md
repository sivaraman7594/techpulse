<!-- part: Interview Q&A -->
# React set 27 - API Request Race Conditions, Parallel Data Fetching, Secure File Downloads, Focus Management…
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five API-side topics: request race conditions, parallel fetching, secure downloads, focus management and token refresh. The most important idea is to cancel or ignore stale requests and to serialize token refresh.

```mermaid
sequenceDiagram
    participant UI as Component
    participant API as Server
    UI->>API: request for item A
    UI->>API: request for item B
    Note over UI: effect cleanup aborts A
    API-->>UI: response B
    UI->>UI: render B
    API--xUI: response A ignored
```

### Key points
- **Race condition:** a slow earlier response can overwrite a newer one; abort with `AbortController` or an `ignore` flag in cleanup.
- **Parallel fetching:** use `Promise.all` for independent calls to avoid waterfalls; `Promise.allSettled` if partial results are fine.
- **Secure downloads:** fetch a blob with the auth header, then use an object URL; revoke it afterwards.
- **Focus management:** move focus into a dialog on open and restore it on close.
- **Token refresh:** on 401 refresh once, queue other failing requests, then retry them.
- **Libraries** such as TanStack Query handle cancellation and dedupe for you.

### Quick example
```tsx
useEffect(() => {
  const ctrl = new AbortController();
  fetch(`/api/users/${id}`, { signal: ctrl.signal })
    .then((r) => r.json())
    .then(setUser)
    .catch((e) => { if (e.name !== "AbortError") throw e; });
  return () => ctrl.abort(); // switching id cancels the old request
}, [id]);
```

> [!TIP]
> Say "AbortError is expected, not a failure" so the interviewer knows you handle cancellation correctly.
<!-- visual:end -->

Here are five more topics comparing **Basic**, **Moderate**, and **Advanced** implementations, specifically focusing on **API Side Logic** and **Architectural Scenarios**.

---

### **41. API Request Race Conditions**

**Scenario:** A search input where typing quickly triggers multiple API calls. The responses may return in the wrong order (the last letter typed returns first), showing incorrect data.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **No Handling** | Just fires requests on every keystroke. The UI shows the result of the *last request that finished*, which might not match the current input. |
| **Moderate** | **Loading Flag Disable** | Disabling the input or showing a loader while fetching. Prevents new requests until the previous one finishes, but feels sluggish. |
| **Advanced** | **Stale State Check / Cleanup** | Using a flag in `useEffect` cleanup or `AbortController` to ensure only the latest request updates the state. |

**Code Evolution:**

```jsx
// --- BASIC: Race Condition Bug (Incorrect) ---
const Search = () => {
  const [results, setResults] = useState([]);

  useEffect(() => {
    fetch(`/api/search?q=${query}`).then(res => res.json()).then(setResults);
    // If I type "A" then "AB", "A" might return last and overwrite "AB" results.
  }, [query]);

  return <input onChange={e => setQuery(e.target.value)} />;
};

// --- MODERATE: Disable Input (Slow UX) ---
const Search = () => {
  const [loading, setLoading] = useState(false);
  
  const handleChange = async (e) => {
    if (loading) return; // Block new requests
    setLoading(true);
    const res = await fetch(...);
    setResults(res);
    setLoading(false);
  };
  // ...
};

// --- ADVANCED: Stale Check / Cleanup (Correct & Fast) ---
const Search = () => {
  const [results, setResults] = useState([]);

  useEffect(() => {
    let ignore = false; // Flag to track if effect is stale

    const fetchData = async () => {
      const res = await fetch(`/api/search?q=${query}`);
      if (!ignore) { // Only update if this is the latest request
        setResults(res);
      }
    };

    fetchData();

    return () => { ignore = true; }; // Cleanup sets flag to true
  }, [query]);

  return <input ... />;
};
```

---

### **42. Parallel Data Fetching**

**Scenario:** A dashboard needs to fetch User Profile, Notifications, and Stats simultaneously.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Sequential Requests** | `await`ing one request before starting the next. Total wait time = Request A + Request B + Request C. Slow. |
| **Moderate** | **Promise.all** | Triggering all requests at once. Total wait time = Longest Request. Faster. |
| **Advanced** | **Promise.allSettled** | Triggering in parallel but handling partial failures. If Stats fail, Profile and Notifications still show. |

**Code Evolution:**

```jsx
// --- BASIC: Sequential (Slow Waterfall) ---
const Dashboard = () => {
  const [data, setData] = useState({});

  useEffect(() => {
    const fetchAll = async () => {
      const user = await fetch('/api/user').then(r => r.json());
      const notifs = await fetch('/api/notifs').then(r => r.json()); // Waits for user first
      const stats = await fetch('/api/stats').then(r => r.json());   // Waits for notifs first
      setData({ user, notifs, stats });
    };
    fetchAll();
  }, []);

  return <div>...</div>;
};

// --- MODERATE: Promise.all (Fast but Fragile) ---
useEffect(() => {
  const fetchAll = async () => {
    const [user, notifs, stats] = await Promise.all([
      fetch('/api/user').then(r => r.json()),
      fetch('/api/notifs').then(r => r.json()),
      fetch('/api/stats').then(r => r.json())
    ]);
    setData({ user, notifs, stats });
  };
  fetchAll();
}, []);
// If one fails, the whole dashboard crashes.

// --- ADVANCED: allSettled (Resilient) ---
useEffect(() => {
  const fetchAll = async () => {
    const results = await Promise.allSettled([
      fetch('/api/user').then(r => r.json()),
      fetch('/api/notifs').then(r => r.json()),
      fetch('/api/stats').then(r => r.json())
    ]);

    const [user, notifs, stats] = results.map(r => 
      r.status === 'fulfilled' ? r.value : null // Handle individual failures
    );
    
    setData({ user, notifs, stats });
  };
  fetchAll();
}, []);
```

---

### **43. Secure File Downloads**

**Scenario:** Downloading a private PDF report that requires authentication headers.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Window Open** | `window.open('/api/file.pdf')`. Simple, but sends no Auth headers. Fails on protected routes. |
| **Moderate** | **Anchor Tag** | `<a href="..." download>`. Same issue; browser navigates, losing headers. |
| **Advanced** | **Blob + Object URL** | Fetch file via JS with headers, create a Blob, generate a temporary URL, and trigger a programmatic click. |

**Code Evolution:**

```jsx
// --- BASIC: Window Open (No Auth) ---
const handleDownload = () => {
  window.open('https://api.mysite.com/report.pdf');
};

// --- MODERATE: Anchor Tag (No Auth) ---
<a href="https://api.mysite.com/report.pdf" download>
  Download Report
</a>

// --- ADVANCED: Blob Download (Secure) ---
const handleDownload = async () => {
  try {
    // 1. Fetch with Auth headers
    const response = await fetch('/api/report.pdf', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    // 2. Convert to Blob
    const blob = await response.blob();
    
    // 3. Create temporary URL
    const url = window.URL.createObjectURL(blob);
    
    // 4. Create invisible link and click it
    const a = document.createElement('a');
    a.href = url;
    a.download = 'report.pdf';
    document.body.appendChild(a);
    a.click();
    
    // 5. Cleanup
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  } catch (err) {
    console.error("Download failed");
  }
};
```

---

### **44. Focus Management (Accessibility)**

**Scenario:** Moving keyboard focus to a modal when it opens and trapping it there.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **AutoFocus Attribute** | Adding `autoFocus` to an input inside the modal. Works for initial load, but doesn't handle "trapping" focus inside the modal (Tab key escapes to background). |
| **Moderate** | **Ref Focus on Mount** | Using `useEffect` to call `ref.current.focus()`. Better control, but still allows Tab to leave the modal. |
| **Advanced** | **Focus Trap Hook** | A custom hook or library (like `focus-trap-react') that intercepts Tab/Shift+Tab and cycles focus only through focusable elements within the container. |

**Code Evolution:**

```jsx
// --- BASIC: AutoFocus (Partial) ---
const Modal = () => {
  return (
    <div className="overlay">
      <input autoFocus /> {/* Focus moves here, but Tab escapes */}
    </div>
  );
};

// --- MODERATE: Manual Focus (Better) ---
const Modal = () => {
  const inputRef = useRef();

  useEffect(() => {
    inputRef.current?.focus(); // Programmatic focus
  }, []);

  return (
    <div className="overlay">
      <input ref={inputRef} />
    </div>
  );
};

// --- ADVANCED: Focus Trap (Accessible) ---
import { FocusTrap } from 'focus-trap-react';

const Modal = () => {
  return (
    <FocusTrap>
      <div className="overlay" role="dialog" aria-modal="true">
        <input />
        <button>Close</button>
        {/* Tab cycles only between input and button */}
      </div>
    </FocusTrap>
  );
};
```

---

### **45. API Token Refresh Logic**

**Scenario:** The user's access token expires after 1 hour. The app needs to get a new token without forcing the user to log in again.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Logout on 401** | If the API returns 401 Unauthorized, redirect immediately to Login. Poor User Experience. |
| **Moderate** | **Manual Check** | In every API call's catch block, check for 401, call refresh, then retry. Code duplication. |
| **Advanced** | **Axios Interceptors** | A global interceptor catches 401, pauses all other requests, refreshes the token, updates the header, and retries the original requests automatically. |

**Code Evolution:**

```jsx
// --- BASIC: Force Logout (Annoying) ---
api.get('/profile').catch(err => {
  if (err.status === 401) {
    window.location.href = '/login'; // User loses work
  }
});

// --- MODERATE: Manual Retry (Verbatim) ---
const fetchWithRefresh = async (url) => {
  try {
    return await api.get(url);
  } catch (err) {
    if (err.status === 401) {
      const newToken = await refreshToken();
      setToken(newToken);
      return api.get(url, { headers: { Auth: newToken } }); // Retry once
    }
    throw err;
  }
};

// --- ADVANCED: Interceptor Queue (Invisible to User) ---
// api.js
let isRefreshing = false;
let failedQueue = [];

api.interceptors.response.use(
  res => res,
  async error => {
    const originalRequest = error.config;

    if (error.response.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        // Queue this request until token is refreshed
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(token => {
          originalRequest.headers.Authorization = 'Bearer ' + token;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const newToken = await refreshToken();
        api.defaults.headers.common['Authorization'] = 'Bearer ' + newToken;
        
        // Process queue
        failedQueue.forEach(prom => prom.resolve(newToken));
        return api(originalRequest); // Retry original
      } catch (err) {
        failedQueue.forEach(prom => prom.reject(err));
        window.location.href = '/login'; // Final logout
      } finally {
        isRefreshing = false;
        failedQueue = [];
      }
    }
    return Promise.reject(error);
  }
);
```
