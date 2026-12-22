<!-- part: Real-Time Scenarios & Challenges -->
# React Scenario Set 31 — 100 Scenarios on Auth, APIs, Security & Performance
> From your notes · React · updated 17 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> 100 scenario questions in eight sections: auth and tokens, API handling, security, performance, state and hooks, routing, error handling and testing/architecture. Memorize the pattern: access token in memory, refresh token in an httpOnly cookie.

```mermaid
flowchart LR
    Q["100 scenarios"] --> A["1 Auth and tokens Q1-15"]
    Q --> B["2 API calls Q16-30"]
    Q --> C["3 Security Q31-45"]
    Q --> D["4 Performance Q46-60"]
    Q --> E["5 State and hooks Q61-80"]
    Q --> F["6 Routing Q81-85"]
    Q --> G["7 Errors and UX Q86-95"]
    Q --> H["8 Testing Q96-100"]
```

```mermaid
sequenceDiagram
    participant App as React app
    participant API as Server
    App->>API: GET /refresh-token (cookie)
    API-->>App: new access token
    App->>App: keep token in memory
    App->>API: requests with Bearer token
```

### Key points
- **Token storage:** refresh token in httpOnly Secure SameSite cookie; access token in memory.
- **Persisting login:** on app load call the refresh endpoint to restore the session.
- **API layer:** central axios or fetch wrapper with interceptors, retries and cancellation.
- **Security:** avoid `dangerouslySetInnerHTML`, validate inputs, use a Content Security Policy.
- **Performance:** memoization, code splitting, virtualization, debouncing.
- **State:** local state first, Context for shared UI state, a store or query cache for server data.
- **Routing:** protected routes, redirects, lazy routes.
- **Errors:** Error Boundaries plus user-friendly fallbacks.
- **Testing:** React Testing Library for behavior, mock the network.

### Quick example
```tsx
const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(null);
  useEffect(() => {
    axios.post("/refresh-token")
      .then((r) => setToken(r.data.accessToken))
      .catch(() => setToken(null)); // not logged in
  }, []);
  return <AuthContext.Provider value={token}>{children}</AuthContext.Provider>;
};
```

> [!TIP]
> Do not just say "use localStorage for tokens"; give the XSS trade-off and the cookie alternative.
<!-- visual:end -->

Here is a comprehensive list of 100 scenario-based React interview questions and answers, categorized by topic, covering basic to advanced implementations, security, scalability, and real-time scenarios.

---

### Section 1: Authentication & Token Management (Q1-Q15)

**1. Scenario: User logs in, and you receive a JWT `accessToken` and `refreshToken`. Where do you store them securely?**
**Answer:** Store the `refreshToken` in an `HttpOnly, Secure, SameSite=strict` cookie to prevent XSS and CSRF attacks. Store the `accessToken` in memory (React state/Context) or a standard cookie (if not HttpOnly, though memory is preferred for short-lived tokens).
**Code:**
```javascript
// API Response handling
const handleLogin = async (credentials) => {
  const response = await axios.post('/login', credentials);
  // refreshToken is set by the backend via Set-Cookie header (HttpOnly)
  // accessToken is stored in memory/state
  setAuthToken(response.data.accessToken); 
};
```

**2. Scenario: The application needs to persist login state across page reloads, but the access token expires in 15 minutes. How do you implement "Remember Me"?**
**Answer:** Since the access token is in memory, it is lost on refresh. On app load (App.js), call a `/refresh-token` endpoint. If the HttpOnly cookie is valid, the server issues a new access token. If it fails, redirect to login.
**Code:**
```javascript
const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(null);

  useEffect(() => {
    const verifyRefreshToken = async () => {
      try {
        const res = await axios.post('/refresh-token');
        setToken(res.data.accessToken);
      } catch (err) {
        console.log("Not authenticated");
      }
    };
    verifyRefreshToken();
  }, []);
  // ... render logic
};
```

**3. Scenario: A user is filling out a long form. Their access token expires while typing. When they hit submit, the API returns 401. How do you handle this without losing data?**
**Answer:** Implement an Axios interceptor. If a request fails with 401, pause the request queue, call the refresh endpoint, update the token, and retry the original request with the new token.
**Code:**
```javascript
axios.interceptors.response.use(
  response => response,
  async (error) => {
    const prevRequest = error.config;
    if (error.response.status === 401 && !prevRequest.sent) {
      prevRequest.sent = true;
      const newToken = await refreshAccessToken();
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
      prevRequest.headers['Authorization'] = `Bearer ${newToken}`;
      return axios(prevRequest);
    }
    return Promise.reject(error);
  }
);
```

**4. Scenario: You need to decode a JWT on the client side to check the user's role before making an API call. Is this secure?**
**Answer:** It is safe to decode for UI logic (hiding buttons), but **never** trust it for security logic on the backend. Client-side decoding is readable by anyone.
**Code:**
```javascript
const parseJwt = (token) => {
  try {
    return JSON.parse(atob(token.split('.')[1]));
  } catch (e) {
    return null;
  }
};
const userRole = parseJwt(token)?.role;
```

**5. Scenario: You are using OAuth2 (Google Login). How do you handle the "Authorization Code" flow in a React SPA?**
**Answer:** Redirect the user to the provider. The provider redirects back with a `code` in the URL. Send this code to your backend, which exchanges it for tokens. Do not exchange the code for a token in the browser (exposes client secret).
**Code:**
```javascript
// Callback Component
const urlParams = new URLSearchParams(window.location.search);
const code = urlParams.get('code');

useEffect(() => {
  if (code) {
    axios.post('/auth/google', { code }).then(res => {
      // Set tokens
    });
  }
}, [code]);
```

**6. Scenario: You want to implement automatic logout after 15 minutes of inactivity.**
**Answer:** Set a timer on user activity (mouse move, keypress) that clears and resets a countdown. If the countdown reaches 0, log out.
**Code:**
```javascript
let logoutTimer;
const INACTIVITY_LIMIT = 15 * 60 * 1000; 

const resetTimer = () => {
  clearTimeout(logoutTimer);
  logoutTimer = setTimeout(logout, INACTIVITY_LIMIT);
};

useEffect(() => {
  window.addEventListener('mousemove', resetTimer);
  window.addEventListener('keypress', resetTimer);
  return () => {
    window.removeEventListener('mousemove', resetTimer);
    window.removeEventListener('keypress', resetTimer);
  };
}, []);
```

**7. Scenario: What is the difference between `localStorage` and `HttpOnly` cookies regarding XSS?**
**Answer:** `localStorage` is accessible by JavaScript running on the domain, making it vulnerable to XSS theft. `HttpOnly` cookies cannot be accessed by JavaScript, preventing attackers from stealing tokens via XSS, though they remain vulnerable to CSRF.

**8. Scenario: How do you implement CSRF protection when using cookie-based authentication?**
**Answer:** The server generates a CSRF token, sends it in a separate cookie or header, and the client must include this token in the headers of POST/PUT/DELETE requests.
**Code:**
```javascript
// If using a library like csrf-double-submit
const csrfToken = getCookie('XSRF-TOKEN');
axios.post('/api/transfer', data, {
  headers: { 'X-XSRF-TOKEN': csrfToken }
});
```

**9. Scenario: You need to check if a token is expired before making a request to avoid an unnecessary 401 error.**
**Answer:** Check the `exp` claim in the JWT payload against the current time (Date.now() / 1000).
**Code:**
```javascript
const isTokenExpired = (token) => {
  const decoded = parseJwt(token);
  if (!decoded) return true;
  return decoded.exp < Date.now() / 1000;
};
```

**10. Scenario: Implementing a "Logout All Sessions" feature.**
**Answer:** This requires backend support. The backend maintains a "token version" or "invalidate list" in the database. When "logout all" is clicked, the backend increments the user's version number. All old tokens with the old version will be rejected during validation.

**11. Scenario: Handling multiple tabs. One tab logs out. Others should reflect the change.**
**Answer:** Use the `storage` event listener (for localStorage) or a BroadcastChannel API.
**Code:**
```javascript
useEffect(() => {
  const channel = new BroadcastChannel('auth_channel');
  channel.onmessage = (event) => {
    if (event.data === 'LOGOUT') {
      setUser(null);
    }
  };
  return () => channel.close();
}, []);
```

**12. Scenario: Refresh Token rotation. Why is it important?**
**Answer:** It enhances security. Every time a refresh token is used to get a new access token, the server also returns a new refresh token and invalidates the old one. This detects theft if a stolen refresh token is used twice.

**13. Scenario: Implementing Protected Routes (HOC approach).**
**Code:**
```javascript
const ProtectedRoute = ({ children }) => {
  const { token } = useAuth();
  if (!token) return <Navigate to="/login" />;
  return children;
};
// Usage
<Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
```

**14. Scenario: Storing sensitive data (like SSN) temporarily in the app.**
**Answer:** Never store sensitive non-token data in localStorage. Keep it in React state (memory). If it needs to persist across refresh, use server-side sessions or `sessionStorage` (cleared when tab closes), though memory is safest.

**15. Scenario: Handling token revocation immediately.**
**Answer:** Since JWTs are stateless, they can't be revoked instantly without a check. Implement a "Blacklist" in Redis on the backend. The middleware checks the Redis blacklist before allowing the request.

---

### Section 2: API Calls & Data Handling (Q16-Q30)

**16. Scenario: You have a search input. Typing "React" triggers 6 API calls (R, e, a, c, t). How do you ensure only the last one is processed?**
**Answer:** Use Debouncing.
**Code:**
```javascript
import { debounce } from 'lodash';

const handleSearch = debounce((query) => {
  axios.get(`/search?q=${query}`).then(setResults);
}, 300);

<input onChange={(e) => handleSearch(e.target.value)} />
```

**17. Scenario: You need to fetch data only once when the component mounts. How do you prevent the "React 18 Strict Mode" double invocation?**
**Answer:** In Strict Mode, effects run twice in development. If the API call is idempotent (GET), it's fine. If strictly once is required (e.g., payment), use a `useRef` flag or move logic outside React, or verify it's just a dev environment behavior.
**Code:**
```javascript
const hasFetched = useRef(false);

useEffect(() => {
  if (hasFetched.current) return;
  hasFetched.current = true;
  fetchData();
}, []);
```

**18. Scenario: Implementing infinite scrolling (e.g., Facebook feed).**
**Answer:** Use Intersection Observer API.
**Code:**
```javascript
const observer = useRef();
const lastElementRef = useCallback((node) => {
  if (loading) return;
  if (observer.current) observer.current.disconnect();
  
  observer.current = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting && hasMore) {
      setPage(prev => prev + 1);
    }
  });
  if (node) observer.current.observe(node);
}, [loading, hasMore]);
```

**19. Scenario: Handling race conditions where a slower previous request returns after a newer request.**
**Answer:** Use an AbortController to cancel previous requests or verify the request ID.
**Code:**
```javascript
useEffect(() => {
  const controller = new AbortController();
  
  const fetchData = async () => {
    try {
      const res = await axios.get('/api/data', { signal: controller.signal });
      setData(res.data);
    } catch (err) {
      if (axios.isCancel(err)) return; // Ignore cancelled requests
    }
  };
  fetchData();
  return () => controller.abort();
}, [dependency]);
```

**20. Scenario: Optimizing repeated API calls for data that rarely changes (e.g., Country List).**
**Answer:** Implement Caching (React Query, SWR, or simple Context state).
**Code:**
```javascript
// Using SWR
import useSWR from 'swr';
const { data } = useSWR('/api/countries', fetcher, { revalidateOnFocus: false });
```

**21. Scenario: How to structure a centralized API layer?**
**Answer:** Create a `services` folder. Create an Axios instance with interceptors and export specific API functions.
**Code:**
```javascript
// services/api.js
const api = axios.create({ baseURL: process.env.REACT_APP_API_URL });
export const getUser = (id) => api.get(`/users/${id}`);
export const updateUser = (id, data) => api.put(`/users/${id}`, data);
```

**22. Scenario: Uploading a large file (2GB) with progress indication.**
**Answer:** Use `FormData` and the `onUploadProgress` config in Axios.
**Code:**
```javascript
const uploadFile = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  
  await axios.post('/upload', formData, {
    onUploadProgress: (progressEvent) => {
      const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
      setProgress(percent);
    }
  });
};
```

**23. Scenario: API returns 500 Internal Server Error. How to handle globally?**
**Answer:** Use a response interceptor to catch 5xx errors and show a generic toast notification.
**Code:**
```javascript
axios.interceptors.response.use(
  res => res,
  error => {
    if (error.response?.status >= 500) {
      toast.error("Server error. Please try later.");
    }
    return Promise.reject(error);
  }
);
```

**24. Scenario: What is Polling? When to use it?**
**Answer:** Repeatedly calling an API at intervals. Used for data that updates frequently but doesn't support WebSockets (e.g., stock prices, job status).
**Code:**
```javascript
useEffect(() => {
  const interval = setInterval(() => {
    fetchStatus();
  }, 5000); // Poll every 5s
  return () => clearInterval(interval);
}, []);
```

**25. Scenario: GET vs POST for login?**
**Answer:** Always POST. GET parameters are stored in browser history and server logs, exposing credentials. POST sends credentials in the body, which is more secure.

**26. Scenario: REST vs GraphQL scenario.**
**Answer:** Use REST for simple, standard CRUD apps. Use GraphQL if you have complex data requirements where the client needs specific fields (over-fetching problem) or needs data from multiple resources in one request.

**27. Scenario: How to handle Pagination in API calls?**
**Answer:** Pass `page` and `limit` as query params.
**Code:**
```javascript
const fetchPosts = (page) => {
  axios.get(`/posts?page=${page}&limit=10`);
};
```

**28. Scenario: Implementing a retry mechanism for failed API calls.**
**Code:**
```javascript
const fetchWithRetry = async (url, retries = 3) => {
  try {
    return await axios.get(url);
  } catch (err) {
    if (retries === 0) throw err;
    return fetchWithRetry(url, retries - 1);
  }
};
```

**29. Scenario: Passing query parameters dynamically.**
**Code:**
```javascript
// Don't string concatenate.
// Use `params` object:
axios.get('/users', { params: { id: 123, role: 'admin' } });
// Generates: /users?id=123&role=admin
```

**30. Scenario: Handling file downloads (PDF/Excel).**
**Answer:** Set `responseType` to `blob`.
**Code:**
```javascript
const downloadPdf = async () => {
  const res = await axios.get('/report/pdf', { responseType: 'blob' });
  const url = window.URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'report.pdf');
  document.body.appendChild(link);
  link.click();
};
```

---

### Section 3: Security & Enhancements (Q31-Q45)

**31. Scenario: Preventing XSS attacks when rendering user-submitted HTML.**
**Answer:** Never use `dangerouslySetInnerHTML` without sanitization. Use `DOMPurify`.
**Code:**
```javascript
import DOMPurify from 'dompurify';

<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(userInput) }} />
```

**32. Scenario: What is Content Security Policy (CSP)? How to implement?**
**Answer:** CSP is an HTTP header that restricts sources of scripts/styles. It prevents execution of malicious injected scripts.
**Implementation:** Backend sets header: `Content-Security-Policy: default-src 'self'; script-src 'self' https://trusted.cdn.com`.

**33. Scenario: Protecting against SQL Injection in a React app?**
**Answer:** React (Frontend) cannot stop SQL injection directly. It is a backend issue. However, always sanitize inputs and use parameterized queries on the backend, never trust frontend data.

**34. Scenario: Hiding API Keys in a React application.**
**Answer:** You cannot truly hide keys in a SPA. Use Environment Variables (`process.env`) to keep them out of Git. For high security, proxy the request through your backend, hiding the third-party key entirely from the browser.

**35. Scenario: Implementing CORS errors handling.**
**Answer:** CORS is a browser-backend handshake. If you get a CORS error, the backend must allow your origin. In development, use a proxy in `package.json`.
**Code:**
```json
// package.json
"proxy": "https://api.example.com"
```

**36. Scenario: Preventing Clickjacking.**
**Answer:** Backend sets the `X-Frame-Options: DENY` header to prevent your site from being embedded in an iframe on another site.

**37. Scenario: Ensuring HTTPS in production.**
**Answer:** Enforce HTTPS on the server (Nginx/AWS/Cloudflare). React Router can use `<SecureRoute>` or you can check `window.location.protocol`.

**38. Scenario: Sanitizing URL parameters.**
**Answer:** If using URL params to redirect (e.g., `?redirect=/dashboard`), validate the URL to prevent Open Redirect vulnerabilities.
**Code:**
```javascript
const safeRedirect = (url) => {
  if (url.startsWith('/')) {
    navigate(url);
  } else {
    navigate('/');
  }
};
```

**39. Scenario: Implementing Role-Based Access Control (RBAC).**
**Code:**
```javascript
const canAccess = (user, requiredRole) => {
  return user.permissions.includes(requiredRole);
};

// Usage
{canAccess(user, 'admin') && <AdminPanel />}
```

**40. Scenario: Securely logging out.**
**Answer:** 1. Call backend logout endpoint (to invalidate refresh token). 2. Clear client state. 3. Clear cookies (if applicable). 4. Redirect to login.
**Code:**
```javascript
const logout = async () => {
  await axios.post('/logout'); // Clears HttpOnly cookie
  setUser(null);
  navigate('/login');
};
```

**41. Scenario: Hardcoding secrets in code. Is it safe?**
**Answer:** No. Build tools bundle all JS. Secrets in code become visible in the production bundle file.

**42. Scenario: Why use `SameSite` cookie attribute?**
**Answer:** It prevents CSRF. `SameSite=Strict` ensures the cookie is sent only for same-site requests. `Lax` allows top-level navigations.

**43. Scenario: Validating file types before upload.**
**Answer:** Check `file.type` and `file.size` client-side to prevent large/malicious uploads, but **always** validate on the server too.
**Code:**
```javascript
const isValidFile = (file) => {
  const validTypes = ['image/jpeg', 'image/png'];
  const maxSize = 2 * 1024 * 1024; // 2MB
  return validTypes.includes(file.type) && file.size <= maxSize;
};
```

**44. Scenario: Detecting if the user is automated/bot.**
**Answer:** Use ReCAPTCHA. It injects a token that you send to the backend for verification.

**45. Scenario: Differential Serving (Security/Performance).**
**Answer:** Serving modern bundles to modern browsers and legacy bundles to old ones. This reduces bundle size for most users. React build scripts often handle this or use `<script type="module">` vs `nomodule`.

---

### Section 4: Performance & Scalability (Q46-Q60)

**46. Scenario: The app bundle size is 5MB. How do you reduce it?**
**Answer:** 
1. Code Splitting (`React.lazy`).
2. Tree Shaking (import specific functions: `import { map } from 'lodash'`).
3. Analyze bundle with `webpack-bundle-analyzer`.
4. Use lighter alternatives for heavy libraries (e.g., `date-fns` vs `moment`).

**47. Scenario: Implementing Code Splitting for the Dashboard route.**
**Code:**
```javascript
const Dashboard = React.lazy(() => import('./Dashboard'));

<Suspense fallback={<Spinner />}>
  <Dashboard />
</Suspense>
```

**48. Scenario: A list of 10,000 rows is lagging. How do you optimize?**
**Answer:** Virtualization (Windowing). Render only visible items.
**Code:**
```javascript
import { FixedSizeList } from 'react-window';

<FixedSizeList
  height={600}
  itemCount={10000}
  itemSize={35}
  width={'100%'}
>
  {({ index, style }) => <div style={style}>Row {index}</div>}
</FixedSizeList>
```

**49. Scenario: Images are causing layout shifts and slow loads.**
**Answer:** 
1. Use Lazy Loading (`loading="lazy"`).
2. Use placeholder/skeleton.
3. Use `srcSet` for responsive images.
**Code:**
```javascript
<img src="hero.jpg" loading="lazy" alt="..." />
```

**50. Scenario: Avoiding Re-renders in a large list when parent updates.**
**Answer:** Use `React.memo` for the list item component and ensure props are not being recreated (use `useCallback` for passed functions).

**51. Scenario: `useMemo` vs `useCallback`.**
**Answer:** 
`useMemo`: Memoizes a *computed value* (e.g., sorting a list).
`useCallback`: Memoizes a *function definition* (to keep referential equality stable for child props).

**52. Scenario: Checking performance bottlenecks.**
**Answer:** Use React DevTools Profiler. Record a session and check "Ranked" chart to see which components render frequently.

**53. Scenario: Server-Side Rendering (SSR) vs Client-Side Rendering (CSR).**
**Answer:** Use SSR (Next.js) for SEO optimization and faster First Contentful Paint (FCP). Use CSR for internal dashboards where SEO doesn't matter.

**54. Scenario: Static Site Generation (SSG) use case.**
**Answer:** Use SSG for blogs/marketing pages. HTML is generated at build time. Extremely fast and scalable via CDN.

**55. Scenario: Preventing memory leaks.**
**Answer:** Always clean up subscriptions and event listeners in `useEffect`.
**Code:**
```javascript
useEffect(() => {
  const listener = () => {};
  window.addEventListener('resize', listener);
  return () => window.removeEventListener('resize', listener);
}, []);
```

**56. Scenario: Debouncing expensive calculations.**
**Code:**
```javascript
const expensiveValue = useMemo(() => {
  return heavyCalculation(input);
}, [input]);
```

**57. Scenario: Optimizing Webfonts.**
**Answer:** Use `font-display: swap` to show fallback fonts immediately, then swap. Preload fonts in `index.html` using `<link rel="preload">`.

**58. Scenario: When to use `useReducer` instead of `useState`?**
**Answer:** When state logic is complex (multiple sub-values) or the next state depends on the previous one. It scales better than multiple `useState` calls.

**59. Scenario: Concurrency in React 18.**
**Answer:** React 18 uses concurrent rendering. It allows React to prepare multiple versions of the UI simultaneously (e.g., keeping an old UI visible while the new one is "loading" to prevent blank screens).

**60. Scenario: Lazy loading components below the fold.**
**Answer:** Use Intersection Observer to trigger the import of a component only when the user scrolls near it.

---

### Section 5: State Management & Hooks (Q61-Q80)

**61. Scenario: Prop Drilling is getting messy. Solution?**
**Answer:** Context API. Create a Context and Provider. Consuming components can access data without intermediate props.

**62. Scenario: Redux vs Context API.**
**Answer:** Context is built-in, good for low-frequency updates (theme, auth). Redux is better for high-frequency updates (complex apps) because Context triggers re-renders on all consumers even if they don't use the changed value (though splitting contexts helps).

**63. Scenario: Creating a Custom Hook for fetching data.**
**Code:**
```javascript
const useFetch = (url) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(url)
      .then(res => res.json())
      .then(data => { setData(data); setLoading(false); });
  }, [url]);
  
  return { data, loading };
};
```

**64. Scenario: How to use `useRef` for accessing DOM elements?**
**Code:**
```javascript
const inputRef = useRef();
useEffect(() => inputRef.current.focus(), []);
<input ref={inputRef} />
```

**65. Scenario: Storing previous props or state.**
**Answer:** Custom hook `usePrevious`.
**Code:**
```javascript
const usePrevious = (value) => {
  const ref = useRef();
  useEffect(() => { ref.current = value; });
  return ref.current;
};
```

**66. Scenario: `useEffect` runs on every render. Why?**
**Answer:** Dependencies array might be missing or incorrect.
**Correct:**
```javascript
useEffect(() => {}, [dependency]); 
```

**67. Scenario: Updating state based on previous state.**
**Answer:** Always use the functional update form.
**Code:**
```javascript
setCount(prev => prev + 1); // Correct
setCount(count + 1); // Incorrect if called multiple times in same render
```

**68. Scenario: Handling forms efficiently.**
**Answer:** Use libraries like `react-hook-form` to minimize re-renders and handle validation. For simple forms, use controlled components (`useState`).

**69. Scenario: Lifting State Up.**
**Answer:** When two sibling components need to share data, move the state to their closest common parent and pass it down via props.

**70. Scenario: Global State without Redux.**
**Answer:** Zustand or Jotai. Lightweight state management libraries.
**Code (Zustand):**
```javascript
const useStore = create((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
}));
```

**71. Scenario: Why shouldn't we mutate state directly?**
**Answer:** React relies on referential equality. Mutating `state.push(item)` keeps the same array reference, so React doesn't detect changes. Use `setState([...state, item])`.

**72. Scenario: `useLayoutEffect` vs `useEffect`.**
**Answer:** `useEffect` runs asynchronously after render. `useLayoutEffect` runs synchronously after DOM mutations. Use `useLayoutEffect` if you need to measure the DOM or mutate it before the browser paints (prevents visual flicker).

**73. Scenario: Managing complex boolean logic (Modal, Drawer, Loader).**
**Answer:** Use a reducer or a state object, or a library like `useToggle`.
**Code:**
```javascript
const [isOpen, toggle] = useToggle(false);
```

**74. Scenario: Context API optimization (Preventing unnecessary renders).**
**Answer:** Split Context into two: State Context and Dispatch Context. Consumers subscribe only to what they need.

**75. Scenario: Using `forwardRef`.**
**Answer:** Allows a parent component to pass a ref down to a child DOM element inside a custom component.
**Code:**
```javascript
const FancyButton = forwardRef((props, ref) => (
  <button ref={ref} className="fancy">{props.children}</button>
));
```

**76. Scenario: `useImperativeHandle`.**
**Answer:** Used with `forwardRef` to expose specific methods of a child component to the parent, rather than the whole DOM node.

**77. Scenario: Batch updates in React.**
**Answer:** React automatically batches state updates inside event handlers. In React 18, it also batches updates inside Promises, setTimeouts, and native event handlers (Automatic Batching).

**78. Scenario: Persisting Redux state to LocalStorage.**
**Answer:** Use Redux Middleware or subscribe listener to save state on change, and load it during store creation (preloadedState).

**79. Scenario: Controlled vs Uncontrolled Components.**
**Answer:** Controlled: React state drives the input value. Uncontrolled: Input manages its own state, accessed via `ref`.

**80. Scenario: Error Boundaries.**
**Answer:** A class component that catches JS errors anywhere in the child component tree, logs those errors, and displays a fallback UI instead of crashing the whole app.

---

### Section 6: Routing & Navigation (Q81-Q85)

**81. Scenario: Passing data between routes without showing in URL.**
**Answer:** Use `useNavigate` with the `state` property.
**Code:**
```javascript
// Sending
navigate('/dashboard', { state: { from: 'login' } });

// Receiving
const location = useLocation();
console.log(location.state?.from);
```

**82. Scenario: Handling 404s (Not Found).**
**Code:**
```javascript
<Route path="*" element={<NotFound />} />
```

**83. Scenario: Dynamic Routing (`/user/:id`).**
**Code:**
```javascript
<Route path="/user/:id" element={<UserProfile />} />
// In Component
const { id } = useParams();
```

**84. Scenario: Route Guards / Private Route.**
**Answer:** Wrapper component that checks authentication context and redirects if false.

**85. Scenario: Programmatic Navigation.**
**Code:**
```javascript
const navigate = useNavigate();
if (success) navigate('/success');
```

---

### Section 7: Error Handling & UX (Q86-Q95)

**86. Scenario: API request is pending for too long.**
**Answer:** Implement a timeout wrapper around Axios.
**Code:**
```javascript
const source = axios.CancelToken.source();
const timeout = setTimeout(() => source.cancel('Timeout'), 5000);
axios.get('/api', { cancelToken: source.token });
```

**87. Scenario: Displaying error messages to the user.**
**Answer:** Use a Toast library (react-toastify) or a global Error State Context. Do not just `console.log`.

**88. Scenario: Skeleton Loading.**
**Answer:** Instead of a spinner, show a placeholder UI that mimics the content layout. Improves perceived performance.

**89. Scenario: Optimistic UI Update.**
**Answer:** Update the UI immediately (assume success) while the API runs. If API fails, revert the change.
**Code:**
```javascript
const deleteItem = (id) => {
  const oldItems = items;
  setItems(items.filter(i => i.id !== id)); // Optimistic
  api.deleteItem(id).catch(() => setItems(oldItems)); // Revert on fail
};
```

**90. Scenario: Handling network disconnection.**
**Answer:** Listen to the browser `online` and `offline` events.
**Code:**
```javascript
useEffect(() => {
  window.addEventListener('offline', () => setIsOnline(false));
}, []);
```

**91. Scenario: Retry button for failed requests.**
**Answer:** Keep the error state and data, provide a "Retry" button that calls the fetch function again.

**92. Scenario: Fallback images for broken image links.**
**Code:**
```javascript
<img src="url" onError={(e) => e.target.src = 'fallback.jpg'} />
```

**93. Scenario: Accessibility (a11y) in forms.**
**Answer:** Always associate `<label>` with inputs. Use `aria-live` regions for dynamic error messages so screen readers pick them up.

**94. Scenario: Handling "stale" data.**
**Answer:** When the user focuses the window tab, refetch data (React Query has `refetchOnWindowFocus`).

**95. Scenario: Preventing double clicks on submit buttons.**
**Answer:** Disable the button while `isSubmitting` is true.
**Code:**
```javascript
<button disabled={isSubmitting}>{isSubmitting ? 'Saving...' : 'Save'}</button>
```

---

### Section 8: Testing & Architecture (Q96-Q100)

**96. Scenario: Unit testing a component that relies on Context.**
**Answer:** Wrap the component in the Provider within the test file.
**Code:**
```javascript
render(<AuthProvider><Dashboard /></AuthProvider>);
```

**97. Scenario: Mocking API calls in tests.**
**Answer:** Use `jest.mock` or MSW (Mock Service Worker).
**Code:**
```javascript
jest.mock('axios');
axios.get.mockResolvedValue({ data: { id: 1 } });
```

**98. Scenario: Component folder structure for scalability.**
**Answer:** Feature-based structure (Features/Auth, Features/Dashboard) vs Type-based (Components, Containers). Feature-based scales better for large teams.

**99. Scenario: Separation of concerns (Business Logic vs UI).**
**Answer:** Use "Container/Presentational" pattern or Custom Hooks. The Hook handles logic/API, the Component handles rendering.

**100. Scenario: E2E testing strategy.**
**Answer:** Use Cypress or Playwright. Simulate real user flows (Login -> Add to Cart -> Checkout) to verify the entire system works together.

<!-- examples:start -->
## More examples & practice

The note answers many questions in one line (concurrency, Context vs Redux, optimistic UI, mocking APIs). These examples show them as working TypeScript code, plus a safer version of the 401 refresh interceptor.

### Example 1 — Refresh the token once, even when many requests fail together (Q3, Q12)
The simple interceptor in Q3 can call `/refresh-token` many times if five requests get 401 at the same moment. With refresh token rotation (Q12) the second call would use an already-used token and log the user out. Share one refresh promise instead.
```ts
import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

export const api = axios.create({ baseURL: "/api", withCredentials: true });

let accessToken: string | null = null;
export const setAccessToken = (t: string | null) => { accessToken = t; };

let refreshPromise: Promise<string> | null = null;

function refreshAccessToken(): Promise<string> {
  // All callers share the same in-flight request
  refreshPromise ??= axios
    .post<{ accessToken: string }>("/api/refresh-token", null, { withCredentials: true })
    .then((r) => {
      setAccessToken(r.data.accessToken);
      return r.data.accessToken;
    })
    .finally(() => { refreshPromise = null; });
  return refreshPromise;
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

type RetryConfig = InternalAxiosRequestConfig & { _retried?: boolean };

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as RetryConfig | undefined;
    if (error.response?.status === 401 && original && !original._retried) {
      original._retried = true;
      const token = await refreshAccessToken(); // throws if refresh fails
      original.headers.Authorization = `Bearer ${token}`;
      return api(original);
    }
    return Promise.reject(error);
  }
);
```
```text
5 requests -> 5x 401
1 POST /api/refresh-token
5 retried requests -> 200
```
**Why it matters:** One shared promise means one refresh call, so token rotation does not treat your own app as a token thief.

### Example 2 — Keep typing smooth with useDeferredValue and useTransition (Q59)
The note says React 18 can keep the old UI while preparing a new one. Here a search box filters 20,000 items. The input stays responsive because the heavy list update is low priority.
```tsx
import { memo, useDeferredValue, useMemo, useState } from "react";

const items = Array.from({ length: 20000 }, (_, i) => `Item ${i}`);

const ResultList = memo(function ResultList({ query }: { query: string }) {
  const filtered = useMemo(
    () => items.filter((x) => x.toLowerCase().includes(query.toLowerCase())),
    [query]
  );
  return (
    <ul>
      {filtered.slice(0, 200).map((x) => <li key={x}>{x}</li>)}
    </ul>
  );
});

export function Search() {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query); // lags behind while React is busy
  const stale = query !== deferredQuery;

  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" />
      <div style={{ opacity: stale ? 0.5 : 1 }}>
        <ResultList query={deferredQuery} />
      </div>
    </>
  );
}
```
Use `useTransition` instead when you own the `setState` call: `startTransition(() => setFilter(value))`, and read `isPending` to show a spinner.

**Why it matters:** The urgent update (the text in the input) is never blocked by the slow update (the list).

### Example 3 — Split Context so consumers do not re-render needlessly (Q62, Q74)
One context holding `{ user, theme, setTheme }` re-renders every consumer when any value changes. Two contexts, with memoized values, avoid that.
```tsx
import { createContext, ReactNode, useContext, useMemo, useState } from "react";

type Theme = "light" | "dark";
const ThemeContext = createContext<Theme>("light");
const ThemeActionsContext = createContext<() => void>(() => {});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  // actions never change, so components that only toggle never re-render
  const toggle = useMemo(
    () => () => setTheme((t) => (t === "light" ? "dark" : "light")),
    []
  );
  return (
    <ThemeContext.Provider value={theme}>
      <ThemeActionsContext.Provider value={toggle}>{children}</ThemeActionsContext.Provider>
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
export const useToggleTheme = () => useContext(ThemeActionsContext);

// Re-renders only when its own context value changes (here: never)
export function ToggleButton() {
  const toggle = useToggleTheme();
  return <button onClick={toggle}>Toggle theme</button>;
}
```
> [!TIP]
> Rule of thumb: split by update frequency. Put values that change often and values that never change in different contexts.

### Example 4 — Optimistic delete with rollback using TanStack Query (Q89)
The note's version stores `oldItems` in a closure, which can be stale if two deletes overlap. TanStack Query v5 gives a proper pattern with `onMutate`, `onError` and `onSettled`.
```tsx
import { useMutation, useQueryClient } from "@tanstack/react-query";

type Todo = { id: number; title: string };

export function useDeleteTodo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      fetch(`/api/todos/${id}`, { method: "DELETE" }).then((r) => {
        if (!r.ok) throw new Error("Delete failed");
      }),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ["todos"] }); // stop in-flight refetch from overwriting us
      const previous = qc.getQueryData<Todo[]>(["todos"]);
      qc.setQueryData<Todo[]>(["todos"], (old = []) => old.filter((t) => t.id !== id));
      return { previous };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.previous) qc.setQueryData(["todos"], ctx.previous); // roll back
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["todos"] }), // sync with server
  });
}
```
**Why it matters:** The UI feels instant, a failed call restores the list, and the final refetch makes sure the screen matches the server.

### Example 5 — Test a component with Context and a mocked API using MSW (Q96, Q97)
`jest.mock('axios')` replaces the library. MSW intercepts the real network call, so the test also covers your fetch code. This uses MSW 2, Vitest or Jest, and React Testing Library.
```tsx
import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { AuthContext } from "./AuthContext";
import { Profile } from "./Profile";

const server = setupServer(
  http.get("/api/profile", () => HttpResponse.json({ name: "Asha", role: "admin" }))
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

test("shows the profile name for a logged-in user", async () => {
  render(
    <AuthContext.Provider value="fake-token">
      <Profile />
    </AuthContext.Provider>
  );
  // findBy* waits for the async fetch to finish
  expect(await screen.findByText("Asha")).toBeInTheDocument();
});

test("shows an error when the API fails", async () => {
  server.use(http.get("/api/profile", () => new HttpResponse(null, { status: 500 })));
  render(
    <AuthContext.Provider value="fake-token">
      <Profile />
    </AuthContext.Provider>
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(/something went wrong/i);
});
```
**Why it matters:** Tests describe what the user sees, and you can simulate a 500 by changing one handler.

### Practice
1. In Example 1, what happens if the refresh call itself returns 401?
   **Answer:** `refreshAccessToken()` rejects, so the awaiting interceptor rejects and each original request fails. Add a catch that clears the token and redirects to `/login`.
2. Write a `usePrevious` hook in TypeScript that works for any value type.
   **Answer:**
   ```tsx
   import { useEffect, useRef } from "react";
   function usePrevious<T>(value: T): T | undefined {
     const ref = useRef<T>();
     useEffect(() => { ref.current = value; }, [value]);
     return ref.current;
   }
   ```
   (In React 19 types, write `useRef<T | undefined>(undefined)`.)
3. Why does `setCount(count + 1)` twice in one handler add only 1?
   **Answer:** Both calls read the same `count` from that render. Use `setCount(c => c + 1)` twice to get +2.
<!-- examples:end -->
