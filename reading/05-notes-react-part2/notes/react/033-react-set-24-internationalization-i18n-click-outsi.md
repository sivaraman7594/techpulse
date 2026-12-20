<!-- part: Interview Q&A -->
# React set 24 - Internationalization (i18n), Click Outside Detection, Toast/Notification System, Keyboard Sh…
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
