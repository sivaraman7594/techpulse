<!-- part: Sets 23–30 — UI Infrastructure, Browser APIs & PWA -->
# React Interview Set 27 — Race Conditions, Parallel Fetching & Token Refresh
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

<!-- examples:start -->
## More examples & practice

The note describes the fixes in words and short snippets. These examples give complete versions you can paste into a project: a debounced and cancelled search, a resilient parallel dashboard, an authenticated download, a focus trap hook and the same search with TanStack Query.

### Example 1 — Debounce plus AbortController for a search box
The note's "ignore flag" stops stale results from rendering, but the old requests still run on the server. Aborting cancels them, and debouncing avoids sending one request per keystroke.
```tsx
import { useEffect, useState } from "react";

type Result = { id: number; title: string };

function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export function Search() {
  const [query, setQuery] = useState("");
  const debounced = useDebounced(query.trim());
  const [results, setResults] = useState<Result[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  useEffect(() => {
    if (!debounced) { setResults([]); setState("idle"); return; }

    const ctrl = new AbortController();
    setState("loading");

    fetch(`/api/search?q=${encodeURIComponent(debounced)}`, { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);   // fetch does not reject on 404/500
        return r.json() as Promise<Result[]>;
      })
      .then((data) => { setResults(data); setState("idle"); })
      .catch((e) => {
        if (e instanceof DOMException && e.name === "AbortError") return; // expected
        setState("error");
      });

    return () => ctrl.abort();   // a new query cancels the old request
  }, [debounced]);

  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search..." />
      {state === "loading" && <p>Searching...</p>}
      {state === "error" && <p role="alert">Search failed.</p>}
      <ul>{results.map((r) => <li key={r.id}>{r.title}</li>)}</ul>
    </>
  );
}
```
```text
Typing "r", "re", "rea", "reac", "react" within 300 ms of each other
-> one request: GET /api/search?q=react
Typing "react" then quickly "reactive"
-> the "react" request is cancelled in the browser, only "reactive" updates the list
```
**Why it matters:** the AbortError is an expected outcome, not a failure, so it must not show an error message.

### Example 2 — A parallel dashboard where one failure does not break the page
The note uses `Promise.allSettled` and replaces failures with `null`, which hides why a section is empty. A typed result keeps the error message. It also checks `res.ok` and cancels on unmount.
```tsx
import { useEffect, useState } from "react";

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.json() as Promise<T>;
}

type Section<T> = { status: "ok"; value: T } | { status: "error"; message: string };

const toSection = <T,>(r: PromiseSettledResult<T>): Section<T> =>
  r.status === "fulfilled"
    ? { status: "ok", value: r.value }
    : { status: "error", message: r.reason instanceof Error ? r.reason.message : "Unknown error" };

type Data = {
  user: Section<{ name: string }>;
  notifs: Section<{ id: number; text: string }[]>;
  stats: Section<{ visits: number }>;
};

export function Dashboard() {
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    Promise.allSettled([
      getJson<{ name: string }>("/api/user", ctrl.signal),
      getJson<{ id: number; text: string }[]>("/api/notifs", ctrl.signal),
      getJson<{ visits: number }>("/api/stats", ctrl.signal),
    ]).then(([user, notifs, stats]) => {
      if (ctrl.signal.aborted) return;
      setData({ user: toSection(user), notifs: toSection(notifs), stats: toSection(stats) });
    });
    return () => ctrl.abort();
  }, []);

  if (!data) return <p>Loading...</p>;
  return (
    <div>
      <h1>{data.user.status === "ok" ? `Hi ${data.user.value.name}` : "Hi"}</h1>
      {data.stats.status === "ok"
        ? <p>Visits: {data.stats.value.visits}</p>
        : <p role="alert">Stats unavailable: {data.stats.message}</p>}
      <p>Notifications: {data.notifs.status === "ok" ? data.notifs.value.length : "n/a"}</p>
    </div>
  );
}
```
```text
/api/stats returns 500:
Hi Ada
Stats unavailable: /api/stats returned 500
Notifications: 3
```
**Why it matters:** the three calls run together (total time is the slowest one), and a broken widget shows its own message instead of taking down the page.

### Example 3 — Authenticated download that uses the server's file name
The note hardcodes `report.pdf`. The server usually sends the real name in the `Content-Disposition` header. This function reads it, checks for errors and revokes the object URL safely.
```ts
export async function downloadFile(url: string, token: string, fallbackName = "download") {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Download failed (${res.status})`);

  // e.g. attachment; filename="report-2026-03.pdf"
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  const filename = match ? decodeURIComponent(match[1]) : fallbackName;

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => URL.revokeObjectURL(objectUrl), 0);   // free the memory after the click
}
```
```text
HTTP/1.1 200 OK
Content-Type: application/pdf
Content-Disposition: attachment; filename="report-2026-03.pdf"
Access-Control-Expose-Headers: Content-Disposition
```
> [!WARNING]
> If your API is on another origin, the browser hides `Content-Disposition` from JavaScript unless the server sends `Access-Control-Expose-Headers: Content-Disposition`. Without it, the code falls back to `fallbackName`.

**Why it matters:** a plain `<a href>` cannot send the Authorization header. Fetching a Blob can, and the object URL is only a local pointer that must be revoked.

### Example 4 — A focus trap hook with focus restore
The note only names `focus-trap-react`. Here is a small hook that shows exactly what a trap does: it moves focus in, loops Tab and Shift+Tab, and returns focus to the opener.
```tsx
import { useEffect, useRef, type ReactNode } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useFocusTrap<T extends HTMLElement>(active: boolean) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const container = ref.current;
    if (!active || !container) return;

    const previous = document.activeElement as HTMLElement | null;
    const items = () => Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE));
    (items()[0] ?? container).focus();                     // move focus into the dialog

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const list = items();
      if (list.length === 0) { e.preventDefault(); return; }
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();                                      // Shift+Tab on first -> last
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();                                     // Tab on last -> first
      }
    };

    container.addEventListener("keydown", onKeyDown);
    return () => {
      container.removeEventListener("keydown", onKeyDown);
      previous?.focus();                                   // give focus back to the opener
    };
  }, [active]);

  return ref;
}

export function Dialog({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useFocusTrap<HTMLDivElement>(open);
  if (!open) return null;
  return (
    <div className="overlay">
      <div ref={ref} role="dialog" aria-modal="true" tabIndex={-1}>
        {children}
        <button onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
```
**Why it matters:** without the loop, a keyboard user can Tab out of the modal into the page behind it, and a screen-reader user may not notice.

### Example 5 — The same search with TanStack Query (races handled for you)
Hand-written abort logic is easy to get wrong. TanStack Query v5 passes an `AbortSignal` to the query function, caches by key and ignores stale responses.
```tsx
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

type Result = { id: number; title: string };

async function searchApi(q: string, signal: AbortSignal): Promise<Result[]> {
  const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function Search() {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);

  const { data = [], isFetching, isError } = useQuery({
    queryKey: ["search", debounced],
    queryFn: ({ signal }) => searchApi(debounced, signal),   // cancelled when the key changes
    enabled: debounced.length > 0,
    placeholderData: keepPreviousData,                       // no flicker between keys
    staleTime: 30_000,                                       // typing "react" again is instant
  });

  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      {isFetching && <p>Searching...</p>}
      {isError && <p role="alert">Search failed.</p>}
      <ul>{data.map((r) => <li key={r.id}>{r.title}</li>)}</ul>
    </>
  );
}
```
**Why it matters:** the key `["search", debounced]` makes each term its own cache entry, so a late response can only fill its own entry, never the one on screen.

### Practice
1. In Example 1, what happens if you remove `encodeURIComponent` and the user types `a&b=1`?
   **Answer:** The URL becomes `/api/search?q=a&b=1`, so the server sees two parameters (`q=a` and `b=1`) instead of the search text `a&b=1`. Encoding turns `&` into `%26`.
2. Change Example 2 to use `Promise.all` and say what the user sees when `/api/stats` fails.
   **Answer:** `Promise.all` rejects as soon as one call fails, so you need a `.catch` that sets one error state, and the whole dashboard shows an error instead of the user and notifications.
3. Why is the `fetch` error check `if (!res.ok) throw ...` needed in every example?
   **Answer:** `fetch` only rejects on network failures. A 401, 404 or 500 response still resolves, so without the check the code would try to parse an error page as data.
<!-- examples:end -->
