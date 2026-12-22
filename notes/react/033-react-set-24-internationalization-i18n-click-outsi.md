<!-- part: Sets 23–30 — UI Infrastructure, Browser APIs & PWA -->
# React Interview Set 24 — i18n, Click Outside, Toasts, Shortcuts & Auth
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five reusable UI features: i18n, click-outside detection, toasts, keyboard shortcuts and authentication architecture. Most are best built once as a hook or provider and reused.

```mermaid
flowchart TD
    L["User opens app"] --> A{"Token valid?"}
    A -->|"Yes"| P["Render protected routes"]
    A -->|"No"| R["Redirect to login"]
    R --> S["Login success"]
    S --> T["Store token or session"]
    T --> P
    P --> E["API returns 401"]
    E --> R
```

### Key points
- **i18n:** keep strings in translation files and use a library (for example react-i18next) instead of hardcoding.
- **Click outside:** attach a document listener in an effect and check `ref.current.contains(event.target)`.
- **Toasts:** a context provider plus a `useToast` hook lets any component trigger them.
- **Keyboard shortcuts:** register `keydown` in an effect, ignore inputs, and remove on cleanup.
- **Auth architecture:** an AuthProvider, protected-route wrapper and API layer that handles 401.
- **Token storage:** prefer httpOnly cookies over localStorage to reduce XSS exposure.

### Quick example
```tsx
function useClickOutside(ref, onOutside) {
  useEffect(() => {
    const h = (e) => { if (!ref.current?.contains(e.target)) onOutside(); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [ref, onOutside]);
}
// click anywhere outside the menu -> onOutside() closes it
```

> [!TIP]
> When asked about auth in React, say the real security is on the server; client route guards are only UX.
<!-- visual:end -->

Here are five more topics comparing **Basic**, **Moderate**, and **Advanced** implementations, focusing on user interaction patterns and application architecture.

---

### **26. Internationalization (i18n)**

**Scenario:** Supporting multiple languages in your application.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Hardcoded Strings** | Text is written directly in JSX. Changing languages requires changing code and redeploying. |
| **Moderate** | **JSON Object Mapping** | Storing translations in a simple JSON object and using a helper function to look them up. |
| **Advanced** | **i18next Framework** | A full-featured library that handles interpolation (inserting variables), pluralization, lazy loading of languages, and formatting dates/numbers. |

**Code Evolution:**

```jsx
// --- BASIC: Hardcoded (Rigid) ---
const Welcome = () => {
  return <h1>Welcome to my App</h1>;
};

// --- MODERATE: JSON Mapping (Flexible) ---
const translations = {
  en: { welcome: "Welcome to my App" },
  es: { welcome: "Bienvenido a mi App" }
};

const Welcome = ({ lang }) => {
  return <h1>{translations[lang].welcome}</h1>;
};

// --- ADVANCED: i18next (Robust) ---
import { useTranslation } from 'react-i18next';

const Welcome = () => {
  const { t } = useTranslation();

  return (
    <h1>
      {/* Handles complex grammar, variables, and formatting */}
      {t('welcome_message', { name: 'User' })}
    </h1>
  );
};
```

---

### **27. Click Outside Detection**

**Scenario:** Closing a dropdown menu or modal when the user clicks outside of it.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **No Handling** | The dropdown stays open or requires a specific "Close" button click. Poor UX. |
| **Moderate** | **Ref + Event Listener** | Attaching a `mousedown` listener to the `document` and checking if the click target is inside the `ref.current`. Requires careful cleanup. |
| **Advanced** | **Custom Hook (`useClickOutside`)** | Encapsulating the logic into a reusable hook that can be attached to any component. |

**Code Evolution:**

```jsx
// --- BASIC: Toggle Only (Manual) ---
const Dropdown = () => {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button onClick={() => setOpen(!open)}>Toggle</button>
      {open && <div className="menu">...</div>}
    </div>
  );
};

// --- MODERATE: Manual Listener (Verbatim) ---
const Dropdown = () => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (ref.current && !ref.current.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={ref}>
      <button onClick={() => setOpen(!open)}>Toggle</button>
      {open && <div className="menu">...</div>}
    </div>
  );
};

// --- ADVANCED: Custom Hook (Reusable) ---
const useClickOutside = (ref, handler) => {
  useEffect(() => {
    const listener = (event) => {
      if (!ref.current || ref.current.contains(event.target)) return;
      handler(event);
    };

    document.addEventListener('mousedown', listener);
    return () => document.removeEventListener('mousedown', listener);
  }, [ref, handler]);
};

// Usage
const Dropdown = () => {
  const [open, setOpen] = useState(false);
  const ref = useRef();
  useClickOutside(ref, () => setOpen(false));

  return <div ref={ref}>{/* ... */}</div>;
};
```

---

### **28. Toast/Notification System**

**Scenario:** Showing temporary success/error messages that stack and disappear automatically.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Local State Alert** | Rendering a message box inside the component. Hard to trigger from other parts of the app (e.g., inside an Axios interceptor). |
| **Moderate** | **Context Provider** | A global Context that holds the message array. Components can add toasts via a `showToast` function. |
| **Advanced** | **Event Bus / External Store** | Using a standalone library (like React Hot Toast or Zustand) where the toast queue lives outside React. Can be triggered from anywhere, even outside components. |

**Code Evolution:**

```jsx
// --- BASIC: Local State (Isolated) ---
const Form = () => {
  const [message, setMessage] = useState('');

  const handleSubmit = () => {
    // ... logic
    setMessage('Saved!');
    setTimeout(() => setMessage(''), 3000);
  };

  return (
    <form onSubmit={handleSubmit}>
      {message && <div className="toast">{message}</div>}
      {/* Form inputs */}
    </form>
  );
};

// --- MODERATE: Context (Global within React) ---
const ToastContext = createContext();

const Form = () => {
  const { showToast } = useContext(ToastContext);
  return <button onClick={() => showToast('Saved!')}>Save</button>;
};

// --- ADVANCED: External Library (Trigger Anywhere) ---
import toast from 'react-hot-toast';

// Can be called in a component
const Form = () => {
  return <button onClick={() => toast.success('Saved!')}>Save</button>;
};

// Can be called in an API utility (outside component)
api.interceptors.response.use(
  res => res,
  err => {
    toast.error('Network Error!'); // Works here too!
    return Promise.reject(err);
  }
);
```

---

### **29. Keyboard Shortcuts**

**Scenario:** Allowing users to press `Esc` to close a modal or `Enter` to submit a form.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Inline Event Handler** | Adding `onKeyDown` directly to specific inputs. Only works when that specific element is focused. |
| **Moderate** | **Global Effect Listener** | Adding a `keydown` listener to `window` in `useEffect`. Works globally but requires manual cleanup and logic branching. |
| **Advanced** | **Custom Hook (`useKeyPress`)** | A hook that binds/unbinds listeners automatically and handles key combinations (e.g., `Ctrl+S`). |

**Code Evolution:**

```jsx
// --- BASIC: Local Handler (Focus Dependent) ---
const Input = () => {
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') console.log('Submit');
  };
  
  return <input onKeyDown={handleKeyDown} />;
};

// --- MODERATE: Global Effect (Global Scope) ---
const Modal = ({ onClose }) => {
  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  return <div>Modal Content</div>;
};

// --- ADVANCED: Custom Hook (Reusable) ---
const useKeyPress = (targetKey, callback) => {
  useEffect(() => {
    const handler = (e) => {
      if (e.key === targetKey) callback(e);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [targetKey, callback]);
};

// Usage
const Modal = ({ onClose }) => {
  useKeyPress('Escape', onClose);
  return <div>Modal Content</div>;
};
```

---

### **30. Authentication Architecture**

**Scenario:** Managing user login state, protecting routes, and handling tokens.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Local Storage Check** | Checking `localStorage.getItem('token')` directly in components. No central state, difficult to sync across tabs. |
| **Moderate** | **Auth Context** | A Context Provider that holds `user` state. Loads token on mount and provides `login/logout` functions. |
| **Advanced** | **Auth Provider + Interceptors + Refresh Logic** | A comprehensive system where the Auth state automatically refreshes expired tokens using API interceptors and persists securely (e.g., HttpOnly cookies managed by backend). |

**Code Evolution:**

```jsx
// --- BASIC: Local Storage (Scattered) ---
const Dashboard = () => {
  if (!localStorage.getItem('token')) return <Navigate to="/login" />;
  return <div>Private Data</div>;
};

// --- MODERATE: Context (Centralized State) ---
const AuthContext = createContext();

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);

  const login = async (credentials) => {
    const { token } = await apiLogin(credentials);
    localStorage.setItem('token', token);
    setUser(decodedUser);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

// --- ADVANCED: Integrated Architecture (Robust) ---
// 1. Auth Provider manages state.
// 2. Axios Interceptor injects token.
// 3. Interceptor handles automatic token refresh if 401 occurs.

const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  useEffect(() => {
    // Setup interceptor for auto-refresh
    const interceptor = axios.interceptors.response.use(
      res => res,
      async (error) => {
        if (error.response.status === 401 && state.refreshToken) {
          const newToken = await refreshToken(state.refreshToken);
          dispatch({ type: 'REFRESH', payload: newToken });
          // Retry original request
          error.config.headers.Authorization = `Bearer ${newToken}`;
          return axios.request(error.config);
        }
        return Promise.reject(error);
      }
    );
    return () => axios.interceptors.response.eject(interceptor);
  }, [state]);

  // ... render
};
```

<!-- examples:start -->
## More examples & practice

The note names i18next, toasts, shortcuts and token refresh but shows them in a few lines. These examples give complete setups: translations with plurals, a toast provider that works from outside React, a hotkey hook, and a refresh interceptor that avoids duplicate refresh calls.

### Example 1 — i18next setup with interpolation, plurals and number formatting
The note calls `t('welcome_message', { name: 'User' })` but never shows where the text comes from. Here is the full setup and a language switcher.
```tsx
// i18n.ts
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

i18n.use(initReactI18next).init({
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false }, // React already escapes
  resources: {
    en: { translation: {
      welcome_message: "Welcome, {{name}}!",
      cart_one: "{{count}} item in your cart",
      cart_other: "{{count}} items in your cart",
    } },
    de: { translation: {
      welcome_message: "Willkommen, {{name}}!",
      cart_one: "{{count}} Artikel im Warenkorb",
      cart_other: "{{count}} Artikel im Warenkorb",
    } },
  },
});
export default i18n;

// Header.tsx
import { useTranslation } from "react-i18next";

export function Header({ items, total }: { items: number; total: number }) {
  const { t, i18n } = useTranslation();
  const money = new Intl.NumberFormat(i18n.language, { style: "currency", currency: "EUR" });

  return (
    <header>
      <h1>{t("welcome_message", { name: "Ada" })}</h1>
      <p>{t("cart", { count: items })} - {money.format(total)}</p>
      <button onClick={() => i18n.changeLanguage("de")}>Deutsch</button>
      <button onClick={() => i18n.changeLanguage("en")}>English</button>
    </header>
  );
}
```
```text
en, items = 1 : Welcome, Ada!   1 item in your cart - €1,234.50
en, items = 3 : Welcome, Ada!   3 items in your cart - €1,234.50
de, items = 3 : Willkommen, Ada!   3 Artikel im Warenkorb - 1.234,50 €
```
**Why it matters:** pluralization and number formats differ by language. A plain JSON lookup cannot handle "1 item" vs "3 items" or `1,234.50` vs `1.234,50`.

### Example 2 — A typed `useClickOutside` that also handles touch and Escape
The note's hook uses `mousedown` only, and passes an inline `handler` that changes every render, which re-attaches the listener each time. This version keeps the latest handler in a ref.
```tsx
import { useEffect, useRef, useState, type RefObject } from "react";

export function useClickOutside<T extends HTMLElement>(
  ref: RefObject<T | null>,
  onOutside: () => void
) {
  const handlerRef = useRef(onOutside);
  useEffect(() => { handlerRef.current = onOutside; });   // always the latest

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) handlerRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handlerRef.current();
    };
    document.addEventListener("pointerdown", onPointerDown);  // mouse, touch and pen
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref]);
}

export function Dropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));   // inline function is fine now

  return (
    <div ref={ref}>
      <button aria-expanded={open} onClick={() => setOpen((o) => !o)}>Menu</button>
      {open && <ul className="menu"><li>Profile</li><li>Sign out</li></ul>}
    </div>
  );
}
```
**Why it matters:** the listener is attached once, works for touch screens, and closing with Escape is a basic accessibility expectation for menus.

### Example 3 — Toast provider that can also be called from an Axios interceptor
A context toast is easy to call in components but not in plain functions. A tiny bridge object solves that without a new library.
```tsx
import {
  createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from "react";

type ToastType = "success" | "error";
type Toast = { id: number; type: ToastType; text: string };
type ShowToast = (text: string, type?: ToastType) => void;

// Plain object that non-React code can call
export const toastBridge: { show: ShowToast } = { show: () => {} };

const ToastContext = createContext<{ showToast: ShowToast } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const showToast = useCallback<ShowToast>((text, type = "success") => {
    const id = nextId.current++;
    setToasts((t) => [...t, { id, type, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3000);
  }, []);

  useEffect(() => {
    toastBridge.show = showToast;          // connect the bridge
    return () => { toastBridge.show = () => {}; };
  }, [showToast]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div aria-live="polite" className="toast-stack">
        {toasts.map((t) => (
          <div key={t.id} role="status" className={`toast ${t.type}`}>{t.text}</div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}

// api.ts - outside React
import axios from "axios";
export const api = axios.create({ baseURL: "/api" });
api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (!err.response) toastBridge.show("Network error. Check your connection.", "error");
    return Promise.reject(err);
  }
);
```
**Why it matters:** the provider owns the UI, the bridge lets any module raise a toast, and the `aria-live` region makes the message audible to screen readers.

### Example 4 — A `useHotkey` hook for Ctrl+S and "/" that ignores typing
The note's `useKeyPress` fires for every matching key, even while the user types "/" in a text box, and it cannot do combinations. This version handles modifiers and skips form fields for plain keys.
```tsx
import { useEffect, useRef } from "react";

// combo examples: "escape", "/", "mod+s" (mod = Ctrl on Windows/Linux, Cmd on Mac)
export function useHotkey(combo: string, handler: (e: KeyboardEvent) => void) {
  const handlerRef = useRef(handler);
  useEffect(() => { handlerRef.current = handler; });

  useEffect(() => {
    const parts = combo.toLowerCase().split("+");
    const key = parts[parts.length - 1];
    const needsMod = parts.includes("mod");
    const needsShift = parts.includes("shift");

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing =
        target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if (typing && !needsMod && key !== "escape") return;   // let users type "/"

      const modOk = needsMod === (e.ctrlKey || e.metaKey);
      const shiftOk = needsShift === e.shiftKey;
      if (e.key.toLowerCase() === key && modOk && shiftOk) {
        e.preventDefault();                                  // stop browser "Save page"
        handlerRef.current(e);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [combo]);
}

export function Editor() {
  const searchRef = useRef<HTMLInputElement>(null);
  useHotkey("mod+s", () => console.log("Saving document..."));
  useHotkey("/", () => searchRef.current?.focus());
  return <input ref={searchRef} placeholder="Search (press /)" />;
}
```
```text
Ctrl+S anywhere     -> "Saving document..." (browser save dialog is blocked)
"/" on the page     -> search box gets focus
"/" inside a field  -> character is typed normally
```
**Why it matters:** shortcuts that hijack normal typing are a common bug report. Checking the event target avoids it.

### Example 5 — Token refresh interceptor that sends only one refresh request
The note's interceptor refreshes once per failed request. If five calls fail with 401 at the same time, it sends five refresh requests, and with rotating refresh tokens four of them fail. Sharing one promise fixes this.
```ts
import axios, { type InternalAxiosRequestConfig } from "axios";

let accessToken: string | null = null;            // kept in memory, not localStorage
export const setAccessToken = (t: string | null) => { accessToken = t; };

export const api = axios.create({ baseURL: "/api", withCredentials: true });

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

let refreshPromise: Promise<string> | null = null;
function refreshAccessToken(): Promise<string> {
  // The refresh token lives in an httpOnly cookie, so no body is needed.
  refreshPromise ??= axios
    .post<{ accessToken: string }>("/api/auth/refresh", null, { withCredentials: true })
    .then((r) => r.data.accessToken)
    .finally(() => { refreshPromise = null; });
  return refreshPromise;
}

type Retryable = InternalAxiosRequestConfig & { _retry?: boolean };

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config as Retryable;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const token = await refreshAccessToken();   // all waiting calls share this
        setAccessToken(token);
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);                        // retry once
      } catch {
        setAccessToken(null);
        window.location.assign("/login");
      }
    }
    return Promise.reject(error);
  }
);
```
```text
5 requests -> 5 x 401
1 x POST /api/auth/refresh -> 200
5 requests retried with the new token -> 200
```
> [!IMPORTANT]
> The refresh call uses plain `axios`, not `api`, so a 401 from the refresh endpoint cannot trigger the interceptor again and loop forever.

**Why it matters:** one shared promise prevents a refresh storm and keeps the access token out of XSS reach.

### Practice
1. Add the Spanish key `welcome_message` to Example 1 and switch the language on page load from `navigator.language`.
   **Answer:** Add `es: { translation: { welcome_message: "Bienvenido, {{name}}!" } }`, then set `lng: navigator.language.split("-")[0]` in `init` (or use `i18next-browser-languagedetector`). Missing keys fall back to `en`.
2. Why does Example 2 store the handler in a ref instead of listing `onOutside` in the effect dependencies?
   **Answer:** An inline arrow function is a new function each render, so the effect would remove and re-add the document listeners every render. The ref keeps one listener and still calls the newest handler.
3. Show a success toast after a form saves, using Example 3.
   **Answer:** `const { showToast } = useToast(); ... await save(); showToast("Saved!");`. The component must be inside `ToastProvider`.
<!-- examples:end -->
