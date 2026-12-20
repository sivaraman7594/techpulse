<!-- part: Complete guides -->
# JWT Token Handling in a React application communicating with a .NET backend
> From your notes · React · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A full guide to JWT handling between React and a .NET API: Axios interceptors that attach the access token and refresh it on 401 (with a request queue), an AuthContext, backend login and refresh endpoints with rotation, real-world scenarios (parallel 401s, secure downloads, revocation, cross-tab logout), error handling and a security checklist. Safest storage keeps the refresh token in an HttpOnly cookie.

```mermaid
sequenceDiagram
    participant R as React
    participant A as .NET API
    R->>A: POST login (credentials)
    A-->>R: access token + refresh token
    R->>A: GET data with Bearer token
    A-->>R: 401 token expired
    R->>A: POST refresh (refresh token)
    A-->>R: new access token
    R->>A: retry GET with new token
    A-->>R: 200 data
```

### Key points
- **Access token**: short-lived (5 to 15 minutes), sent in the Authorization header; **refresh token** is long-lived (about 7 days) and only gets new access tokens.
- **Storage**: access token in memory, refresh token in an HttpOnly cookie (Secure, SameSite=Strict); the note's demo uses localStorage for simplicity, which XSS can read.
- **Request interceptor**: attaches the Bearer header automatically.
- **Response interceptor**: on 401 refreshes once (`_retry` flag), then retries the original request.
- **Race condition**: when five widgets get 401 together, `isRefreshing` plus `failedQueue` makes one refresh serve all.
- **Backend**: login returns both tokens; refresh checks the stored hashed token and issues new ones (rotation), invalidating the old.
- **Secure download**: `window.open` cannot send headers, so use a short-lived download token or a cookie.
- **Revocation**: on password change delete the user's refresh tokens; the other device's refresh fails (400) and the interceptor logs out.
- **Errors**: 401 refreshes silently, 403 shows Access Denied without refreshing, 400 on refresh forces re-login.
- **Cross-tab logout**: listen to the window `storage` event and clear user state when `accessToken` becomes null.

### Quick example
```ts
import axios from "axios";

let accessToken = "";                       // kept in memory
export const api = axios.create({ baseURL: "/api" });

api.interceptors.request.use(cfg => {
  if (accessToken) cfg.headers.Authorization = `Bearer ${accessToken}`;
  return cfg;
});
// Output: every request carries "Authorization: Bearer <token>"
```

> [!TIP]
> Mention that localStorage tokens are readable by any injected script, so prefer memory plus an HttpOnly refresh cookie.
<!-- visual:end -->

Here is a comprehensive guide on **JWT Token Handling in a React application communicating with a .NET backend**, covering architecture, implementation, maintenance, security, and real-time scenarios.

---

### **1. Architecture Overview: React & .NET Integration**

In a modern web application, authentication works as follows:

1.  **Login:** React App sends User Credentials (Username/Password) to .NET API (`/api/auth/login`).
2.  **Generation:** .NET validates credentials, generates a **JWT Access Token** (short-lived, e.g., 15 mins) and a **Refresh Token** (long-lived, e.g., 7 days).
3.  **Storage:** React stores these tokens.
4.  **Communication:** React sends the Access Token in the `Authorization` header of every API request.
5.  **Maintenance:** If the Access Token expires, React uses the Refresh Token to get a new Access Token seamlessly.

---

### **2. Detailed Workflow & Implementation**

#### **A. Token Storage Strategy**
*   **Access Token:** Store in **Memory** (React State/Context) or `localStorage` (less secure). Storing in memory is preferred to prevent XSS attacks.
*   **Refresh Token:** Store in an **HttpOnly Cookie**.
    *   *Why?* HttpOnly cookies cannot be accessed by JavaScript (immune to XSS), but are automatically sent with HTTP requests.
    *   *Note:* For this guide, we will assume a common implementation where both are returned in JSON, and we store them in `localStorage` for simplicity, but I will add the Secure Cookie note.

#### **B. The React Implementation**

We will use **Axios Interceptors**. This is the industry standard for handling tokens globally.

**Step 1: Create the Axios Instance (`api.js`)**
This file handles attaching tokens and refreshing them automatically.

```javascript
import axios from 'axios';

const api = axios.create({
  baseURL: 'https://your-dotnet-api.com/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// --- 1. Request Interceptor: Attach Token ---
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// --- 2. Response Interceptor: Handle Refresh ---
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Check if error is 401 (Unauthorized) and we haven't retried yet
    if (error.response.status === 401 && !originalRequest._retry) {
      
      if (isRefreshing) {
        // If already refreshing, queue this request
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Call .NET Refresh Endpoint
        const refreshToken = localStorage.getItem('refreshToken');
        const response = await axios.post('https://your-dotnet-api.com/api/auth/refresh', {
          token: refreshToken,
        });

        const newAccessToken = response.data.accessToken;
        const newRefreshToken = response.data.refreshToken;

        // Update Storage
        localStorage.setItem('accessToken', newAccessToken);
        localStorage.setItem('refreshToken', newRefreshToken);

        // Update Header for the queued requests
        api.defaults.headers.common['Authorization'] = `Bearer ${newAccessToken}`;
        
        // Process the queue of failed requests
        processQueue(null, newAccessToken);

        // Retry original request
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh failed -> Logout User
        processQueue(refreshError, null);
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login'; // Redirect to login
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;
```

**Step 2: Authentication Context (`AuthContext.js`)**
Manages the global state of the user.

```javascript
import React, { createContext, useState, useEffect } from 'react';
import api from './api'; // Import the axios instance above

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if user has token on app load
    const token = localStorage.getItem('accessToken');
    if (token) {
      // Optional: Validate token with backend or decode to get user info
      // For now, we assume token existence means logged in
      setUser({ token }); 
    }
    setLoading(false);
  }, []);

  const login = async (username, password) => {
    try {
      const response = await api.post('/auth/login', { username, password });
      const { accessToken, refreshToken, user } = response.data;
      
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      
      setUser(user);
      return { success: true };
    } catch (error) {
      return { success: false, message: error.response?.data?.message };
    }
  };

  const logout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setUser(null);
    // Optional: Call backend to revoke refresh token
    api.post('/auth/revoke');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
```

---

### **3. .NET Backend Processing (Brief Overview)**

To make the React code work, your .NET API needs to handle specific logic:

1.  **Login Endpoint:**
    *   Validates user credentials against the database.
    *   Generates JWT Access Token (using `System.IdentityModel.Tokens.Jwt`).
    *   Generates a random string for the Refresh Token, hashes it, and saves it in the database (linked to User ID).
    *   Returns both tokens to React.

2.  **Refresh Endpoint:**
    *   Takes the Refresh Token from the request body (or cookie).
    *   Checks if the token exists in the DB and hasn't expired/revoked.
    *   If valid, generates a **new** Access Token and a **new** Refresh Token (Rotation). Invalidates the old one.
    *   Returns new tokens.

---

### **4. Real-Time Scenarios & Solutions**

#### **Scenario 1: Race Condition (Multiple 401s)**
**Problem:** A dashboard loads 5 widgets simultaneously. The Access Token expired. All 5 API calls return 401 at the same time.
**Danger:** Without logic, the React app might try to refresh the token 5 times. The backend might revoke access thinking it's a replay attack.
**Solution:** The `isRefreshing` flag and `failedQueue` array in the `api.js` code above solve this.
*   The first 401 triggers the refresh API call.
*   The other 4 requests enter the `failedQueue` and wait.
*   Once the refresh succeeds, the queue is processed, and all 5 requests retry with the new token.

#### **Scenario 2: Token Expiration in Memory vs Storage**
**Problem:** User refreshes the page.
**Solution:**
*   If tokens are in `localStorage`, the app reads them on `useEffect` initialization (as shown in `AuthContext`).
*   **Production Best Practice:** Store the Refresh Token in an **HttpOnly Cookie**. The React app doesn't need to read it. When calling `/auth/refresh`, the browser automatically sends the cookie, and the server returns a new Access Token in the JSON response.

#### **Scenario 3: Secure File Download**
**Problem:** You need to download a PDF using `window.open('/api/report')`. You cannot add an `Authorization` header to a browser address bar request.
**Solution:**
1.  **Temp Token Approach:** Request a short-lived "download token" via API, append it to URL: `window.open('/api/report?token=xyz')`.
2.  **Cookie Approach:** Use a secure cookie for the download endpoint specifically.

#### **Scenario 4: Token Revocation (User Changes Password)**
**Problem:** User changes password on Device A. You want to log them out of Device B.
**Solution:**
*   In .NET, when the user changes a password, delete all Refresh Tokens associated with that User ID in the database.
*   When Device B tries to use its Refresh Token, the backend returns 400 (Invalid Token).
*   React's interceptor catches this failure in the `catch (refreshError)` block and forces logout/redirect.

---

### **5. Error Handling Strategy**

1.  **401 Unauthorized (Expired Access Token):**
    *   **Handled automatically** by the Interceptor. User doesn't notice anything.
2.  **403 Forbidden (Permissions):**
    *   User is logged in but lacks permissions.
    *   **Action:** Do NOT try to refresh. Show a specific UI error message ("Access Denied").
3.  **400 Bad Request (Invalid Refresh Token):**
    *   During the refresh call, if this happens, it means the session is dead.
    *   **Action:** Clear storage, redirect to Login, force user to re-authenticate.
4.  **Network Error:**
    *   Interceptor fails to reach the server.
    *   **Action:** Show "Network Error" toast, retry logic (optional).

### **6. Security Best Practices Checklist**

1.  **Https Only:** Never send tokens over HTTP.
2.  **Short Expiry:** Access tokens should live 5-15 minutes.
3.  **Refresh Token Rotation:** Every time you refresh, generate a new refresh token and invalidate the old one. This prevents token reuse attacks.
4.  **XSS Protection:** If storing in `localStorage`, ensure your app sanitizes inputs. If using `dangerouslySetInnerHTML`, you are vulnerable.
5.  **Cookie Attributes:** If using cookies, set `Secure`, `HttpOnly`, and `SameSite=Strict`.

### **7. Advanced Interview Question: How to sync logout across tabs?**

**Scenario:** User logs out in Tab A. They switch to Tab B. Tab B still thinks they are logged in.

**Solution:** Use the `storage` event listener.
```javascript
useEffect(() => {
  const handleStorageChange = (e) => {
    if (e.key === 'accessToken' && e.newValue === null) {
      // Token was removed in another tab
      setUser(null); 
    }
  };
  window.addEventListener('storage', handleStorageChange);
  return () => window.removeEventListener('storage', handleStorageChange);
}, []);
```
