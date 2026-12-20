<!-- part: Interview Q&A -->
# React set 23 - Modal & Overlay Management, Real-Time Data Connections, Animation & Transitions, Code Splitt…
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
