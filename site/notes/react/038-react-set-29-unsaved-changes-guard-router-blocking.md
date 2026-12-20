<!-- part: Interview Q&A -->
# React set 29 - Unsaved Changes Guard (Router Blocking), Idle Session Timeout, Adaptive Network Loading, PWA…
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five topics: unsaved-changes guard, idle session timeout, adaptive network loading, PWA install prompt and rich clipboard data. Each hooks into a browser or router event and must unsubscribe cleanly.

```mermaid
stateDiagram-v2
    [*] --> Active
    Active --> Active: user activity resets timer
    Active --> Warning: idle threshold reached
    Warning --> Active: user clicks stay
    Warning --> LoggedOut: countdown ends
    LoggedOut --> [*]
```

### Key points
- **Unsaved guard:** use the router's blocker for in-app navigation plus `beforeunload` for tab close or refresh.
- **Idle timeout:** reset a timer on mousemove, keydown and click; warn before logging out.
- **Adaptive loading:** read `navigator.connection` where supported (not in every browser) to serve lighter assets.
- **PWA install:** capture `beforeinstallprompt`, store the event, and call `prompt()` from a button (Chromium browsers).
- **Rich clipboard:** read and write multiple MIME types with `ClipboardItem`.
- **Server still decides:** a client timeout is UX; session expiry must be enforced on the server.

### Quick example
```tsx
useEffect(() => {
  if (!dirty) return;
  const h = (e) => { e.preventDefault(); e.returnValue = ""; };
  window.addEventListener("beforeunload", h);
  return () => window.removeEventListener("beforeunload", h);
}, [dirty]);
// with dirty = true, closing the tab shows the browser confirmation
```

> [!TIP]
> Browsers ignore custom text in `beforeunload`; do not promise a custom message.
<!-- visual:end -->

Here are five more topics comparing **Basic**, **Moderate**, and **Advanced** implementations, focusing on **Router Guards, Security, Performance Optimization, and PWA features**.

---

### **51. Unsaved Changes Guard (Router Blocking)**

**Scenario:** Preventing the user from accidentally navigating away from a form they have started filling out.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Browser Alert (onbeforeunload)** | Uses the native browser popup when the window closes or refreshes. Does **not** work for internal React Router navigation (clicking links). |
| **Moderate** | **Custom State Check** | Checking a `isDirty` state variable on every link click. Requires wrapping every `<Link>` component with logic manually. |
| **Advanced** | **Router Blocker Hook** | Using React Router's `useBlocker` (v6.4+) or a custom history listener to intercept navigation globally and show a custom modal. |

**Code Evolution:**

```jsx
// --- BASIC: Browser Alert (Limited Scope) ---
useEffect(() => {
  const handleBeforeUnload = (e) => {
    if (formIsDirty) {
      e.preventDefault();
      e.returnValue = ''; // Chrome requires returnValue
    }
  };
  window.addEventListener('beforeunload', handleBeforeUnload);
  return () => window.removeEventListener('beforeunload', handleBeforeUnload);
}, [formIsDirty]);

// --- MODERATE: Manual Link Check (Verbatim) ---
const navigate = useNavigate();

const handleNavigation = (path) => {
  if (formIsDirty) {
    if (window.confirm('Discard changes?')) {
      navigate(path);
    }
  } else {
    navigate(path);
  }
};

return <button onClick={() => handleNavigation('/home')}>Go Home</button>;

// --- ADVANCED: Router Blocker (Seamless) ---
// React Router v6.4+ hook
import { useBlocker } from 'react-router-dom';

const Form = () => {
  const [isDirty, setIsDirty] = useState(false);
  
  // Blocks navigation automatically if condition is true
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => 
      isDirty && currentLocation.pathname !== nextLocation.pathname
  );

  return (
    <>
      <form onChange={() => setIsDirty(true)}>...</form>
      
      {/* Render custom modal when blocker.state is 'blocked' */}
      {blocker.state === 'blocked' && (
        <Modal>
          <p>You have unsaved changes. Leave anyway?</p>
          <button onClick={blocker.proceed}>Leave</button>
          <button onClick={blocker.reset}>Stay</button>
        </Modal>
      )}
    </>
  );
};
```

---

### **52. Idle Session Timeout**

**Scenario:** Automatically logging the user out after 15 minutes of inactivity for security.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Simple Timer** | `setTimeout` on component mount. The timer keeps running even if the user is active, forcing logout while they are working. |
| **Moderate** | **Event Listener Reset** | Listening for `mousemove` or `keypress` and resetting the timer. Works, but constantly triggers events, affecting performance. |
| **Advanced** | **Visibility API + Debounce** | Uses `requestIdleCallback` or `setTimeout` with cleanup. Checks `document.visibilityState` to pause/resume timers efficiently when the tab is inactive. |

**Code Evolution:**

```jsx
// --- BASIC: Static Timer (Annoying) ---
useEffect(() => {
  const timer = setTimeout(() => {
    logout();
  }, 900000); // 15 mins
  return () => clearTimeout(timer);
}, []);

// --- MODERATE: Event Reset (Functional) ---
useEffect(() => {
  let timer;

  const resetTimer = () => {
    clearTimeout(timer);
    timer = setTimeout(logout, 900000);
  };

  // Add listeners for activity
  window.addEventListener('mousemove', resetTimer);
  window.addEventListener('keypress', resetTimer);

  resetTimer(); // Initial start

  return () => {
    clearTimeout(timer);
    window.removeEventListener('mousemove', resetTimer);
    window.removeEventListener('keypress', resetTimer);
  };
}, []);

// --- ADVANCED: Visibility Optimized (Efficient) ---
const useIdleTimeout = (timeout, onTimeout) => {
  const timeoutRef = useRef();
  const isIdle = useRef(false);

  const resetTimer = useCallback(() => {
    if (isIdle.current) return; // Don't reset if already logged out
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      isIdle.current = true;
      onTimeout();
    }, timeout);
  }, [timeout, onTimeout]);

  useEffect(() => {
    // Throttle the event listener for performance
    const throttledReset = throttle(resetTimer, 1000);

    window.addEventListener('mousemove', throttledReset);
    window.addEventListener('keypress', throttledReset);
    
    // Handle tab visibility changes
    const handleVisibility = () => {
      if (document.hidden) clearTimeout(timeoutRef.current);
      else resetTimer();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    resetTimer();

    return () => { /* cleanup listeners */ };
  }, [resetTimer]);
};
```

---

### **53. Adaptive Network Loading**

**Scenario:** Detecting if the user is on a slow connection (3G) and serving lower-quality assets.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **One Size Fits All** | Serving high-res images to everyone. Slow for users on mobile data. |
| **Moderate** | **Device Width Check** | Checking `window.innerWidth` to serve smaller images for mobile devices. Doesn't account for *network speed* (WiFi tablet vs 3G phone). |
| **Advanced** | **Network Information API** | Using `navigator.connection` to detect effective network type (4g, 3g) and dynamically switching image quality or disabling auto-play videos. |

**Code Evolution:**

```jsx
// --- BASIC: Static Asset ---
<img src="/images/hero-hd.jpg" alt="Hero" />;

// --- MODERATE: Responsive Images (CSS/HTML) ---
<picture>
  <source media="(max-width: 600px)" srcSet="/images/hero-sm.jpg" />
  <source media="(min-width: 601px)" srcSet="/images/hero-hd.jpg" />
  <img src="/images/hero-hd.jpg" alt="Hero" />
</picture>;

// --- ADVANCED: Network Aware Hook ---
const useNetworkStatus = () => {
  const [effectiveType, setEffectiveType] = useState('4g');

  useEffect(() => {
    const connection = navigator.connection || navigator.mozConnection;
    if (connection) {
      const updateConnectionStatus = () => {
        setEffectiveType(connection.effectiveType); // 'slow-2g', '2g', '3g', '4g'
      };
      connection.addEventListener('change', updateConnectionStatus);
      updateConnectionStatus();
      return () => connection.removeEventListener('change', updateConnectionStatus);
    }
  }, []);

  return { isSlow: effectiveType.includes('2g') || effectiveType.includes('3g') };
};

// Usage
const VideoPlayer = () => {
  const { isSlow } = useNetworkStatus();

  return (
    <video autoPlay={!isSlow} controls>
      {/* Serve different sources based on speed */}
      <source src={isSlow ? "video-low.mp4" : "video-hd.mp4"} />
    </video>
  );
};
```

---

### **54. PWA Install Prompt**

**Scenario:** Encouraging users to "Install" the web app to their home screen.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Native Prompt Only** | Waiting for the browser to show the mini-infobar automatically. Browsers often suppress this or show it at random times. |
| **Moderate** | **Event Listener** | Catching the `beforeinstallprompt` event, preventing the default, and showing a custom "Install" button. |
| **Advanced** | **User Choice Handling** | Tracking if the user dismissed the prompt to avoid annoying them again. Checking if the app is *already* installed. |

**Code Evolution:**

```jsx
// --- BASIC: Default Browser UI ---
// No code needed, but unpredictable timing.

// --- MODERATE: Custom Button Trigger ---
const InstallButton = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault(); // Stop the mini-infobar
      setDeferredPrompt(e); // Save the event for later
    });
  }, []);

  const handleInstall = () => {
    if (deferredPrompt) {
      deferredPrompt.prompt(); // Show the native dialog
    }
  };

  if (!deferredPrompt) return null;

  return <button onClick={handleInstall}>Install App</button>;
};

// --- ADVANCED: Smart Prompting (Respectful) ---
const InstallPrompt = () => {
  const [installState, setInstallState] = useState({
    installable: false,
    dismissed: localStorage.getItem('pwa_dismissed') === 'true'
  });

  useEffect(() => {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      // Don't show if previously dismissed
      if (!installState.dismissed) {
        setInstallState(s => ({ ...s, installable: true, event: e }));
      }
    });

    window.addEventListener('appinstalled', () => {
      // Clean up after install
      setInstallState({ installable: false });
    });
  }, []);

  const handleInstall = async () => {
    installState.event.prompt();
    const { outcome } = await installState.event.userChoice;
    
    if (outcome === 'dismissed') {
      localStorage.setItem('pwa_dismissed', 'true');
      setInstallState(s => ({ ...s, installable: false }));
    }
  };

  return installState.installable ? <Banner onClick={handleInstall} /> : null;
};
```

---

### **55. Clipboard Rich Data (Copy/Paste)**

**Scenario:** Copying complex data (like a table row or a task card) and pasting it into another app or another part of the same app.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Text Only** | Copying just the text content. Losing formatting or IDs. |
| **Moderate** | **JSON Stringify** | Stringifying an object to the clipboard. Allows pasting back into the same app, but looks like garbage JSON if pasted into Notepad. |
| **Advanced** | **Multiple Mime Types** | Writing two formats to the clipboard: `text/plain` (for Notepad) and `application/json` (for your app). The pasting destination chooses the best one. |

**Code Evolution:**

```jsx
// --- BASIC: Simple Text ---
const handleCopy = (text) => {
  navigator.clipboard.writeText(text);
};

// --- MODERATE: JSON Object ---
const handleCopy = (task) => {
  const stringified = JSON.stringify(task);
  navigator.clipboard.writeText(stringified);
  // Pastes: {"id":1, "title":"Task"}
};

// --- ADVANCED: Dual Format (Hybrid) ---
const handleCopy = async (task) => {
  const textPlain = `Task: ${task.title}`; // For Notepad/Slack
  const json = JSON.stringify(task);       // For internal use

  // Create a Blob for the custom MIME type
  const blob = new Blob([json], { type: 'application/json' });
  const data = [new ClipboardItem({ 
    'text/plain': new Blob([textPlain], { type: 'text/plain' }),
    'application/json': blob 
  })];

  await navigator.clipboard.write(data);
};

// Handling the Paste (Reading)
const handlePaste = async (e) => {
  const clipboardData = e.clipboardData;
  
  // 1. Try internal JSON format first
  const jsonItem = clipboardData.items.find(i => i.type === 'application/json');
  if (jsonItem) {
    const data = await new Response(jsonItem.getAsFile()).json();
    insertTask(data); // Restore full object
  } else {
    // 2. Fallback to plain text
    const text = clipboardData.getData('text');
    createTaskFromText(text);
  }
};
```
