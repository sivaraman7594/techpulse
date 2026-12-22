<!-- part: Sets 23–30 — UI Infrastructure, Browser APIs & PWA -->
# React Interview Set 29 — Unsaved Changes Guard, Idle Timeout & PWA Install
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

<!-- examples:start -->
## More examples & practice

The note gives short versions of each pattern, often with `/* cleanup */` or `...` left out. These examples are complete: a router blocker that does not block after a successful save, an idle timer with a warning, a network-aware hook, a polite PWA install banner and clipboard data that really works with a custom type.

### Example 1 — Unsaved changes guard that does not block the save redirect
A common bug: after saving, the code calls `navigate("/profile")` in the same event handler. `isDirty` is still `true` in that render, so the blocker stops the redirect. The fix is to navigate from an effect after the state has updated. `useBlocker` needs a data router (`createBrowserRouter`).
```tsx
import { useCallback, useEffect, useState } from "react";
import { useBeforeUnload, useBlocker, useNavigate } from "react-router-dom";

export function ProfileForm({ initialName }: { initialName: string }) {
  const navigate = useNavigate();
  const [name, setName] = useState(initialName);
  const [saved, setSaved] = useState(false);

  const isDirty = name !== initialName && !saved;

  // In-app navigation (links, back button)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && currentLocation.pathname !== nextLocation.pathname
  );

  // Tab close and refresh
  useBeforeUnload(
    useCallback((e: BeforeUnloadEvent) => { if (isDirty) e.preventDefault(); }, [isDirty])
  );

  // Navigate AFTER isDirty has become false
  useEffect(() => { if (saved) navigate("/profile"); }, [saved, navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res.ok) setSaved(true);
  }

  return (
    <>
      <form onSubmit={onSubmit}>
        <input value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit">Save</button>
      </form>

      {blocker.state === "blocked" && (
        <div role="alertdialog" aria-label="Unsaved changes">
          <p>You have unsaved changes. Leave anyway?</p>
          <button onClick={() => blocker.proceed()}>Leave</button>
          <button onClick={() => blocker.reset()} autoFocus>Stay</button>
        </div>
      )}
    </>
  );
}
```
```text
Edit the name, click a nav link -> dialog "You have unsaved changes"
Click Stay  -> blocker.reset(), you remain on the form
Click Save  -> request succeeds, saved = true, effect navigates to /profile with no dialog
```
**Why it matters:** the guard has two layers. `useBlocker` covers router navigation and `beforeunload` covers closing the tab. Neither one covers the other.

### Example 2 — Idle timeout with a "Stay signed in" warning
The note's timers reset on every `mousemove` and keep no record of time. This hook stores the last activity time in a ref (no re-render on every event) and checks it once per second. Because it compares timestamps, a laptop that slept is still logged out correctly on wake-up.
```tsx
import { useCallback, useEffect, useRef, useState } from "react";

const EVENTS = ["pointerdown", "keydown", "scroll", "touchstart"] as const;

export function useIdleSession(opts: { idleMs: number; warnMs: number; onTimeout: () => void }) {
  const { idleMs, warnMs } = opts;
  const lastActivity = useRef(Date.now());
  const warning = useRef(false);
  const onTimeout = useRef(opts.onTimeout);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => { onTimeout.current = opts.onTimeout; });

  useEffect(() => {
    const mark = () => { if (!warning.current) lastActivity.current = Date.now(); };

    const check = () => {
      const idle = Date.now() - lastActivity.current;
      if (idle >= idleMs + warnMs) {
        clearInterval(id);
        onTimeout.current();
      } else if (idle >= idleMs) {
        warning.current = true;                              // activity no longer resets it
        setSecondsLeft(Math.ceil((idleMs + warnMs - idle) / 1000));
      }
    };

    const id = setInterval(check, 1000);
    EVENTS.forEach((ev) => window.addEventListener(ev, mark, { passive: true }));
    document.addEventListener("visibilitychange", check);   // check straight away when the tab returns

    return () => {
      clearInterval(id);
      EVENTS.forEach((ev) => window.removeEventListener(ev, mark));
      document.removeEventListener("visibilitychange", check);
    };
  }, [idleMs, warnMs]);

  const stay = useCallback(() => {
    lastActivity.current = Date.now();
    warning.current = false;
    setSecondsLeft(null);
  }, []);

  return { secondsLeft, stay };
}

export function SessionGuard({ logout }: { logout: () => void }) {
  const { secondsLeft, stay } = useIdleSession({
    idleMs: 14 * 60_000,     // warn after 14 minutes
    warnMs: 60_000,          // then 60 seconds to react
    onTimeout: logout,
  });

  if (secondsLeft === null) return null;
  return (
    <div role="alertdialog" aria-label="Session expiring">
      <p>You will be signed out in {secondsLeft}s.</p>
      <button onClick={stay}>Stay signed in</button>
    </div>
  );
}
```
> [!IMPORTANT]
> This is only user experience. The server must expire the session itself (for example with a short-lived access token), because anyone can disable client-side JavaScript timers.

**Why it matters:** no `setState` runs on mouse or key events, so the app does not re-render while the user works.

### Example 3 — `navigator.connection` wrapped with `useSyncExternalStore`
The note's hook falls back to `'4g'` and treats unsupported browsers as fast. This version also respects the user's Data Saver setting and subscribes to changes in a way that is safe for React 18/19. The Network Information API exists mainly in Chromium browsers, so treat it as an enhancement.
```tsx
import { useSyncExternalStore } from "react";

type NetworkInformation = EventTarget & {
  effectiveType?: "slow-2g" | "2g" | "3g" | "4g";
  saveData?: boolean;
};
const getConnection = () =>
  (navigator as Navigator & { connection?: NetworkInformation }).connection;

function subscribe(onChange: () => void) {
  const c = getConnection();
  c?.addEventListener("change", onChange);
  return () => c?.removeEventListener("change", onChange);
}

function getSnapshot(): boolean {
  const c = getConnection();
  if (!c) return false;                                   // unknown -> assume fast
  return c.saveData === true || c.effectiveType === "slow-2g" || c.effectiveType === "2g" || c.effectiveType === "3g";
}

export const useLowBandwidth = () => useSyncExternalStore(subscribe, getSnapshot, () => false);

export function Hero() {
  const low = useLowBandwidth();
  return (
    <section>
      <img src={low ? "/img/hero-sm.jpg" : "/img/hero-hd.jpg"} alt="Our latest products" />
      <video autoPlay={!low} muted loop preload={low ? "none" : "metadata"} controls>
        <source src={low ? "/video/promo-360p.mp4" : "/video/promo-1080p.mp4"} />
      </video>
    </section>
  );
}
```
```text
Chrome on a 4g connection        -> hero-hd.jpg, video autoplays
Chrome with Data Saver turned on -> hero-sm.jpg, video does not autoplay
Safari / Firefox (no API)        -> hero-hd.jpg (default)
```
**Why it matters:** `useSyncExternalStore` returns a simple boolean, so the component re-renders only when the answer changes, not on every small network event.

### Example 4 — A polite PWA install banner
The note's advanced version never removes its listeners, reads `installState.dismissed` from a stale closure and stores the dismissal forever. This one cleans up, hides itself for installed apps and waits 30 days after a "no".
```tsx
import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISSED_AT = "pwa-install-dismissed-at";
const COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

export function InstallBanner() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    const dismissedAt = Number(localStorage.getItem(DISMISSED_AT) ?? 0);
    if (standalone || Date.now() - dismissedAt < COOLDOWN_MS) return;   // already installed or asked recently

    const onPrompt = (e: Event) => {
      e.preventDefault();                                  // hide the mini-infobar
      setPromptEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setPromptEvent(null);

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!promptEvent) return null;

  const install = async () => {
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === "dismissed") localStorage.setItem(DISMISSED_AT, String(Date.now()));
    setPromptEvent(null);                                  // an event can be used only once
  };

  return (
    <aside role="region" aria-label="Install app">
      <p>Install this app for faster access and offline use.</p>
      <button onClick={install}>Install</button>
      <button onClick={() => { localStorage.setItem(DISMISSED_AT, String(Date.now())); setPromptEvent(null); }}>
        Not now
      </button>
    </aside>
  );
}
```
> [!TIP]
> `beforeinstallprompt` fires only in Chromium browsers and only for apps with a manifest and service worker. Safari on iOS has no such event, so show a short "Share, then Add to Home Screen" hint there instead.

**Why it matters:** an install prompt that returns every visit teaches users to ignore it. The cooldown respects their answer.

### Example 5 — Copy and paste a task with a custom format
The note writes `application/json` with `ClipboardItem`, but the async Clipboard API only accepts a few types (such as `text/plain`, `text/html` and `image/png`) and it would throw for others. Also, `clipboardData.items` is not an array, so `.find` does not exist on it. The reliable way is the synchronous `copy` and `paste` events with `DataTransfer`.
```tsx
import { useState } from "react";

type Task = { id: number; title: string; done: boolean };
const TASK_MIME = "application/x-task+json";

export function TaskCard({ task }: { task: Task }) {
  return (
    <div
      tabIndex={0}                                             // so it can be focused and receive Ctrl+C
      onCopy={(e) => {
        e.clipboardData.setData("text/plain", `${task.done ? "[x]" : "[ ]"} ${task.title}`);
        e.clipboardData.setData(TASK_MIME, JSON.stringify(task));
        e.preventDefault();                                    // use our data, not the selection
      }}
    >
      {task.title}
    </div>
  );
}

export function TaskBoard() {
  const [tasks, setTasks] = useState<Task[]>([{ id: 1, title: "Write report", done: false }]);

  const add = (t: Omit<Task, "id">) => setTasks((cur) => [...cur, { ...t, id: Date.now() }]);

  return (
    <div
      tabIndex={0}
      onPaste={(e) => {
        e.preventDefault();
        const json = e.clipboardData.getData(TASK_MIME);
        if (json) {
          try {
            const { title, done } = JSON.parse(json) as Task;  // restore the full object
            return add({ title, done });
          } catch { /* fall through to plain text */ }
        }
        const text = e.clipboardData.getData("text/plain").trim();
        if (text) add({ title: text.replace(/^\[( |x)\]\s*/, ""), done: /^\[x\]/.test(text) });
      }}
    >
      {tasks.map((t) => <TaskCard key={t.id} task={t} />)}
    </div>
  );
}
```
```text
Copy "Write report" card, paste into Notepad -> [ ] Write report
Copy the card, paste on the board           -> a new task with the same title and done flag (from JSON)
Paste "[x] Buy milk" copied from a chat app -> a new task "Buy milk", done = true (from text)
```
**Why it matters:** the plain-text format keeps the data useful in other apps, and the custom type keeps full fidelity inside yours. Always validate the JSON, because the clipboard is user-controlled input.

### Practice
1. In Example 1, what happens if you remove the `saved` state and call `navigate("/profile")` right after the successful `fetch`?
   **Answer:** `isDirty` is still `true` in that render, so the blocker intercepts the navigation and shows the "Leave anyway?" dialog right after a successful save.
2. In Example 2, change the timings to warn after 5 minutes and give 2 minutes to respond.
   **Answer:** `idleMs: 5 * 60_000, warnMs: 2 * 60_000`. The user is logged out after 7 minutes without activity.
3. Why does Example 3 return `false` as the server snapshot?
   **Answer:** `useSyncExternalStore` needs a value for server rendering, where there is no `navigator`. `false` means "assume a fast connection", so the server and the first client render agree and there is no hydration mismatch.
<!-- examples:end -->
