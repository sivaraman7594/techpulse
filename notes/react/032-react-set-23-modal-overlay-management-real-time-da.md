<!-- part: Sets 23–30 — UI Infrastructure, Browser APIs & PWA -->
# React Interview Set 23 — Modals, Real-Time Data, Animation & File Uploads
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five topics: modals and overlays, real-time connections, animation, code splitting and file uploads. The shared theme is managing resources with a lifecycle (open/close, connect/disconnect, load/unload).

```mermaid
stateDiagram-v2
    [*] --> Connecting
    Connecting --> Open: socket opened
    Open --> Open: message received
    Open --> Reconnecting: connection lost
    Reconnecting --> Open: retry succeeded
    Open --> Closed: component unmounts
    Closed --> [*]
```

### Key points
- **Modals** should use a portal, trap focus, close on Escape and lock background scroll.
- **Real-time:** open the WebSocket or SSE connection in an effect and close it in cleanup.
- **Reconnect** with backoff so a flaky network does not flood the server.
- **Animation:** prefer CSS transitions and transform/opacity; use an animation library for mount/unmount.
- **Code splitting:** `React.lazy` plus `Suspense` loads a component only when needed.
- **File uploads:** validate type and size, show progress, and consider presigned URLs for large files.

### Quick example
```tsx
const Chart = React.lazy(() => import("./Chart"));

function Page() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <Chart />   {/* chunk downloads on first render */}
    </Suspense>
  );
}
```

> [!TIP]
> Always show cleanup: a missing socket close in the effect return is the classic leak.
<!-- visual:end -->

Here are five more topics comparing **Basic**, **Moderate**, and **Advanced** implementations, focusing on UI infrastructure, real-time data, and user experience.

---

### **21. Modal & Overlay Management**

**Scenario:** Opening a popup modal dialog.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Conditional Rendering** | Renders the modal inside the parent component's DOM flow. Often suffers from `z-index` issues or being clipped by parent `overflow: hidden`. |
| **Moderate** | **React Portals** | Renders the modal HTML at the `document.body` level, bypassing CSS stacking contexts, while keeping the React logic in the parent. |
| **Advanced** | **Context Manager** | A global Modal Context allows any component to open a modal without knowing where it is rendered. Centralizes modal state for the whole app. |

**Code Evolution:**

```jsx
// --- BASIC: Conditional Render (CSS Issues) ---
const App = () => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="container-with-overflow-hidden">
      <button onClick={() => setIsOpen(true)}>Open</button>
      {/* Modal might get cut off here */}
      {isOpen && <Modal onClose={() => setIsOpen(false)} />} 
    </div>
  );
};

// --- MODERATE: Portals (Layout Safe) ---
import { createPortal } from 'react-dom';

const Modal = ({ children, onClose }) => {
  return createPortal(
    <div className="overlay" onClick={onClose}>
      <div className="content" onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>,
    document.body // Renders physically at end of body tag
  );
};

// --- ADVANCED: Context Manager (Centralized) ---
const ModalContext = createContext();

export const ModalProvider = ({ children }) => {
  const [modalContent, setModalContent] = useState(null);

  const openModal = (content) => setModalContent(content);
  const closeModal = () => setModalContent(null);

  return (
    <ModalContext.Provider value={{ openModal, closeModal }}>
      {children}
      {/* One single place to render all modals */}
      {modalContent && createPortal(modalContent, document.body)}
    </ModalContext.Provider>
  );
};

// Usage anywhere in app
const SomeDeepComponent = () => {
  const { openModal } = useContext(ModalContext);
  return <button onClick={() => openModal(<ConfirmDialog />)}>Delete</button>;
};
```

---

### **22. Real-Time Data Connections**

**Scenario:** Receiving live updates (e.g., a chat app or stock ticker).

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Polling (setInterval)** | Repeatedly fetching data using `setInterval`. Easier to implement but creates unnecessary network load and isn't truly real-time. |
| **Moderate** | **WebSocket Connection** | Establishing a persistent socket connection inside `useEffect`. Updates are instant. |
| **Advanced** | **Hook with Reconnect Logic** | A custom hook that manages the connection, automatic reconnection on disconnect, and heartbeat checks. |

**Code Evolution:**

```jsx
// --- BASIC: Polling (Inefficient) ---
const StockTicker = () => {
  const [price, setPrice] = useState(0);

  useEffect(() => {
    const interval = setInterval(async () => {
      const res = await fetch('/api/price');
      setPrice(await res.json());
    }, 3000); // Refresh every 3 seconds
    return () => clearInterval(interval);
  }, []);

  return <h1>${price}</h1>;
};

// --- MODERATE: WebSocket (Direct) ---
const StockTicker = () => {
  const [price, setPrice] = useState(0);

  useEffect(() => {
    const socket = new WebSocket('wss://api.mysite.com/price');

    socket.onmessage = (event) => {
      setPrice(JSON.parse(event.data));
    };

    return () => socket.close();
  }, []);

  return <h1>${price}</h1>;
};

// --- ADVANCED: Robust Hook (Resilient) ---
const useSocket = (url) => {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('connecting');

  useEffect(() => {
    let ws;
    const connect = () => {
      ws = new WebSocket(url);
      
      ws.onopen = () => setStatus('connected');
      ws.onclose = () => {
        setStatus('disconnected');
        // Auto-reconnect logic after 3 seconds
        setTimeout(connect, 3000); 
      };
      ws.onerror = () => ws.close();
      ws.onmessage = (e) => setData(JSON.parse(e.data));
    };

    connect();
    return () => ws && ws.close(); // Cleanup on unmount
  }, [url]);

  return { data, status };
};
```

---

### **23. Animation & Transitions**

**Scenario:** Animating a component as it enters or leaves the screen.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **CSS Class Toggle** | Toggling a class like `.visible`. Works for simple opacity changes, but difficult to coordinate exit animations (element disappears before animation finishes). |
| **Moderate** | **CSS Transition Group** | Using a library like `react-transition-group`. It applies specific classes (`-enter`, `-exit`) during the transition phases, allowing CSS to handle the timing. |
| **Advanced** | **Orchestrated Motion (Framer Motion)** | Using a physics-based animation library. Handles layout shifts, gestures (drag), and complex orchestration with minimal code. |

**Code Evolution:**

```jsx
// --- BASIC: CSS Toggle (Limited) ---
const Alert = ({ show, message }) => {
  // If 'show' becomes false, component unmounts instantly (no fade out)
  if (!show) return null;
  
  return <div className="alert visible">{message}</div>;
};

// --- MODERATE: Transition Group (Standard) ---
import { CSSTransition } from 'react-transition-group';

const Alert = ({ show, message }) => {
  return (
    <CSSTransition 
      in={show} 
      timeout={300} 
      classNames="fade"
      unmountOnExit
    >
      {/* Adds .fade-enter, .fade-enter-active, etc. dynamically */}
      <div className="alert">{message}</div>
    </CSSTransition>
  );
};

// --- ADVANCED: Framer Motion (Powerful) ---
import { motion, AnimatePresence } from 'framer-motion';

const Alert = ({ show, message }) => {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: -50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -50 }} // Handles exit animation smoothly
          transition={{ duration: 0.3 }}
        >
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
```

---

### **24. Code Splitting & Lazy Loading**

**Scenario:** Loading a heavy component (like a chart library) only when needed.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Static Import** | Importing the component normally. It gets bundled into the main `app.js`, slowing down the initial page load. |
| **Moderate** | **React.lazy + Suspense** | Dynamically importing the component. It is loaded in a separate chunk only when rendered. Requires a fallback loading state. |
| **Advanced** | **Error Boundaries + Preloading** | Wrapping the lazy component in an Error Boundary to handle import failures (e.g., offline) and preloading it on user hover. |

**Code Evolution:**

```jsx
// --- BASIC: Static Import (Heavy Load) ---
import HeavyChart from './HeavyChart'; // Included in main bundle

const Dashboard = () => {
  return <HeavyChart />;
};

// --- MODERATE: Lazy Loading (On-Demand) ---
import { lazy, Suspense } from 'react';

const HeavyChart = lazy(() => import('./HeavyChart')); // Separate chunk

const Dashboard = () => {
  return (
    <Suspense fallback={<div>Loading Chart...</div>}>
      <HeavyChart />
    </Suspense>
  );
};

// --- ADVANCED: Preloading + Error Handling (Robust) ---
import { lazy, Suspense, useEffect } from 'react';
const HeavyChart = lazy(() => import('./HeavyChart'));

const Dashboard = () => {
  // Preload the component when user hovers over a tab
  const handleMouseOver = () => {
    import('./HeavyChart'); 
  };

  return (
    <div>
      <button onMouseOver={handleMouseOver}>Show Chart</button>
      <ErrorBoundary FallbackComponent={<div>Failed to load</div>}>
        <Suspense fallback={<Spinner />}>
          <HeavyChart />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
};
```

---

### **25. File Uploads**

**Scenario:** Uploading a file to the server.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Simple Form Submit** | Using a standard HTML form. Works but refreshes the page or requires page reload logic. No progress indication. |
| **Moderate** | **Axios + Progress Bar** | Using `axios` to upload asynchronously. Tracks upload progress to update a progress bar state. |
| **Advanced** | **Presigned URL (Direct Upload)** | Requesting a temporary URL from the backend and uploading directly to Cloud Storage (AWS S3/Cloudinary). Offloads bandwidth from your server. |

**Code Evolution:**

```jsx
// --- BASIC: Form Submit (Page Reload) ---
const UploadForm = () => {
  return (
    <form action="/api/upload" method="POST" encType="multipart/form-data">
      <input type="file" name="file" />
      <button type="submit">Upload</button>
    </form>
  );
};

// --- MODERATE: Axios Progress (Feedback) ---
const UploadForm = () => {
  const [progress, setProgress] = useState(0);

  const handleUpload = (e) => {
    const file = e.target.files[0];
    const formData = new FormData();
    formData.append('file', file);

    axios.post('/api/upload', formData, {
      onUploadProgress: (progressEvent) => {
        const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        setProgress(percent);
      }
    });
  };

  return (
    <div>
      <input type="file" onChange={handleUpload} />
      <progress value={progress} max="100" />
    </div>
  );
};

// --- ADVANCED: Direct to Cloud (Scalable) ---
const UploadForm = () => {
  const handleUpload = async (e) => {
    const file = e.target.files[0];

    // 1. Get presigned URL from your backend
    const { url, fields } = await fetch('/api/get-upload-url').then(r => r.json());

    // 2. Upload directly to S3/Cloudinary
    const formData = new FormData();
    Object.entries(fields).forEach(([key, value]) => formData.append(key, value));
    formData.append('file', file);

    await fetch(url, { method: 'POST', body: formData });
    
    console.log('File uploaded to cloud!');
  };
  
  // ... render
};
```

<!-- examples:start -->
## More examples & practice

These examples fill gaps in this set: an accessible modal, a WebSocket hook that backs off and stops after unmount, a lazy component with retry and an error boundary, an animated toast list and a validated upload with progress and cancel.

### Example 1 — A portal modal with Escape, focus and scroll lock
The note's portal modal renders in the right place, but it ignores the keyboard and lets the page scroll behind it. This version closes on Escape, locks scrolling and moves focus into the dialog.
```tsx
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

type ModalProps = { title: string; onClose: () => void; children: ReactNode };

export function Modal({ title, onClose, children }: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";       // lock background scroll
    dialogRef.current?.focus();                    // move focus into the dialog

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = oldOverflow;
      previouslyFocused?.focus();                  // give focus back
    };
  }, [onClose]);

  return createPortal(
    <div className="overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="content"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <h2>{title}</h2>
        {children}
        <button onClick={onClose}>Close</button>
      </div>
    </div>,
    document.body
  );
}
```
**Why it matters:** screen-reader users get a real dialog, keyboard users can leave with Escape, and focus returns to the button that opened it.

> [!TIP]
> The native `<dialog>` element with `showModal()` gives you focus trapping and Escape handling for free. Use a portal modal when you need custom animation or older browser support.

### Example 2 — A WebSocket hook with exponential backoff that stops after unmount
The note's `useSocket` has a bug: when the component unmounts, `ws.close()` triggers `onclose`, which schedules another `connect()` and the socket reconnects forever. This version fixes that and backs off.
```tsx
import { useEffect, useState } from "react";

type Status = "connecting" | "open" | "reconnecting";

export function useSocket<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<Status>("connecting");

  useEffect(() => {
    let ws: WebSocket | null = null;
    let retry = 0;
    let timer: number | undefined;
    let disposed = false;                      // set true on cleanup

    const connect = () => {
      ws = new WebSocket(url);
      ws.onopen = () => {
        retry = 0;                             // reset the backoff
        setStatus("open");
      };
      ws.onmessage = (e) => setData(JSON.parse(e.data) as T);
      ws.onclose = () => {
        if (disposed) return;                  // do not reconnect after unmount
        setStatus("reconnecting");
        const delay = Math.min(1000 * 2 ** retry, 30_000); // 1s, 2s, 4s ... max 30s
        retry += 1;
        timer = window.setTimeout(connect, delay);
      };
    };

    connect();
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      ws?.close();
    };
  }, [url]);

  return { data, status };
}

// Usage
function Ticker() {
  const { data, status } = useSocket<{ symbol: string; price: number }>("wss://api.example.com/price");
  return <p>{status === "open" ? `${data?.symbol}: ${data?.price}` : `Status: ${status}`}</p>;
}
```
```text
Server goes down: reconnect after 1s, 2s, 4s, 8s ...
Server comes back: status = open, retry counter resets to 0
User leaves the page: socket closed, no more timers
```
**Why it matters:** backoff protects your server from a "thundering herd" of clients reconnecting at once, and the `disposed` flag removes a classic leak.

### Example 3 — Lazy loading with an error boundary and retry
The note passes `FallbackComponent` an element, but `react-error-boundary` expects a component (or `fallbackRender`). This version also retries a failed chunk download, which happens after a new deploy changes file names.
```tsx
import { lazy, Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

// Retry the dynamic import a few times before giving up
function lazyWithRetry<T extends React.ComponentType<any>>(
  load: () => Promise<{ default: T }>,
  retries = 2
) {
  return lazy(async () => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await load();
      } catch (err) {
        if (attempt >= retries) throw err;
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
  });
}

const HeavyChart = lazyWithRetry(() => import("./HeavyChart"));

export function Dashboard() {
  return (
    <ErrorBoundary
      fallbackRender={({ resetErrorBoundary }) => (
        <div role="alert">
          <p>Could not load the chart.</p>
          <button onClick={resetErrorBoundary}>Try again</button>
        </div>
      )}
    >
      <Suspense fallback={<p>Loading chart...</p>}>
        <HeavyChart />
      </Suspense>
    </ErrorBoundary>
  );
}
```
**Why it matters:** a failed chunk would otherwise crash the whole page with a blank screen. The boundary contains the failure to one widget.

### Example 4 — Animated toasts with AnimatePresence and reduced motion
The note animates one alert. A list needs a stable `key` per item so each toast can play its exit animation, and users who prefer less motion should be respected.
```tsx
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

type Toast = { id: number; text: string };

export function Toasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const reduce = useReducedMotion();

  const add = () =>
    setToasts((t) => [...t, { id: Date.now(), text: "Saved!" }]);
  const remove = (id: number) =>
    setToasts((t) => t.filter((x) => x.id !== id));

  return (
    <>
      <button onClick={add}>Save</button>
      <ul>
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <motion.li
              key={t.id}                              // stable key is required for exit
              layout={!reduce}
              initial={{ opacity: 0, y: reduce ? 0 : -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: reduce ? 0 : 0.25 }}
            >
              {t.text} <button onClick={() => remove(t.id)}>x</button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </>
  );
}
```
**Why it matters:** without `AnimatePresence`, React removes the element at once and the exit animation never runs. With `layout`, the remaining toasts slide up smoothly.

### Example 5 — File upload with validation, progress and cancel
The note's axios upload has no checks and cannot be stopped. This version validates type and size first, shows progress and supports cancel with `AbortController`. It uses a presigned PUT URL.
```tsx
import axios from "axios";
import { useRef, useState } from "react";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED = ["image/png", "image/jpeg"];

export function Uploader() {
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED.includes(file.type)) return setError("Only PNG or JPEG files.");
    if (file.size > MAX_BYTES) return setError("File is larger than 5 MB.");
    setError(null);

    // 1. Ask our API for a presigned URL
    const { data } = await axios.post<{ url: string }>("/api/upload-url", {
      fileName: file.name,
      contentType: file.type,
    });

    // 2. Upload straight to storage and track progress
    abortRef.current = new AbortController();
    try {
      await axios.put(data.url, file, {
        headers: { "Content-Type": file.type },
        signal: abortRef.current.signal,
        onUploadProgress: (p) =>
          setProgress(Math.round((p.loaded * 100) / (p.total ?? file.size))),
      });
    } catch (err) {
      if (!axios.isCancel(err)) setError("Upload failed. Please try again.");
    }
  }

  return (
    <div>
      <input type="file" accept="image/png,image/jpeg" onChange={onChange} />
      <progress value={progress} max={100} />
      <button onClick={() => abortRef.current?.abort()}>Cancel</button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
```
> [!WARNING]
> Client-side checks are only for user experience. Always validate type and size again on the server, or in the presigned URL conditions.

**Why it matters:** users get instant feedback, large files never pass through your API server, and a cancel button stops wasted bandwidth.

### Practice
1. In Example 2, what would happen if you removed `if (disposed) return;`?
   **Answer:** On unmount, `ws.close()` fires `onclose`, which would schedule a new `connect()`. The socket would reopen and keep running with nothing listening, and `setStatus` would be called on an unmounted component.
2. Make the modal in Example 1 close when the user clicks the overlay but not when text is selected inside the dialog and the mouse is released on the overlay.
   **Answer:** Close on `onMouseDown` of the overlay when `e.target === e.currentTarget` instead of on `onClick`: `<div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>`.
3. Preload the chart from Example 3 when the user focuses the "Show chart" button, not only on hover.
   **Answer:** Add `onFocus={() => import("./HeavyChart")}` next to `onMouseEnter`. The browser caches the module, so the later `lazy` import resolves immediately.
<!-- examples:end -->
