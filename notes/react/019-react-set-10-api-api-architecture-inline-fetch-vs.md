<!-- part: Sets 10–16 — API, Data & Architecture Patterns -->
# React Interview Set 10 — API Service Layer, Axios Interceptors & MSW
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Four topics: a service layer for API calls, Axios interceptors for auth, infinite scroll with useInfiniteQuery, and Mock Service Worker for development. Keep HTTP details out of components.

```mermaid
flowchart LR
    A["Component"] --> B["Custom hook / query"]
    B --> C["Service layer"]
    C --> D["Axios instance"]
    D -->|"interceptor adds token"| E["API"]
    F["MSW (dev and tests)"] -.-> D
```

### Key points
- **Service layer** - one module per resource wraps endpoints; components call functions, not URLs.
- **Interceptors** - attach the auth header and handle 401 centrally.
- **useInfiniteQuery** - manages pages, cursors and merging for you.
- **MSW** - intercepts requests at the network level with mock handlers.
- **Reuse** - the same mocks work in the browser, unit tests and Storybook.
- **Testability** - mocking the service layer is simpler than mocking fetch everywhere.

### Quick example
```ts
import axios from "axios";

const http = axios.create({ baseURL: "/api" });

http.interceptors.request.use(cfg => {
  const token = sessionStorage.getItem("token");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

export const userService = {
  list: () => http.get("/users").then(r => r.data),
  get: (id: number) => http.get(`/users/${id}`).then(r => r.data),
};
// Output: userService.list() sends GET /api/users with the Bearer header
```

> [!TIP]
> Explain why interceptors beat manual headers: one change point means no forgotten endpoint.
<!-- visual:end -->

Here are four advanced comparisons focusing specifically on **API Integration and Data Architecture** within React applications.

---

### **33. API Architecture: Inline Fetch vs. Service Layer Pattern**

**Basic (Inline API Calls):**
You write `fetch` or `axios` calls directly inside your components. The URL structure, headers, and JSON parsing are repeated in every file. If the backend changes the API URL, you have to hunt through 20 components to fix it.

**Advanced (Service Layer):**
You create a dedicated "Service" layer (a separate file/folder) that abstracts the HTTP client. The component calls a function like `getUser()`, completely unaware of *how* the data is fetched (fetch, axios, localStorage, or mock).

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Location** | Scattered inside Components | Centralized in `services/api.js` |
| **Maintenance** | Search/Replace across project | Change one file |
| **Reusability** | Copy-paste logic | Importable functions |

**Simplification Code:**

```jsx
// --- BASIC: Inline Logic (Scattered) ---
const UserProfile = () => {
  const [user, setUser] = useState(null);

  useEffect(() => {
    // Knowledge of URL and headers is stuck here
    fetch('https://api.mysite.com/v1/user', {
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') }
    })
      .then(res => res.json())
      .then(data => setUser(data));
  }, []);

  return <div>{user?.name}</div>;
};

// --- ADVANCED: Service Layer (Abstracted) ---
// services/userService.js
const getUser = async () => {
  const response = await apiClient.get('/user'); // apiClient handles baseURL & headers
  return response.data;
};

// UserProfile.jsx
import { getUser } from '../services/userService';

const UserProfile = () => {
  const { data: user } = useQuery(['user'], getUser); 
  // Component doesn't know about fetch, headers, or JSON parsing
  return <div>{user?.name}</div>;
};
```
**Why it simplifies:** You decouple your UI from the network implementation. If you switch from `fetch` to `axios`, or change your base URL, you edit **one** file, not fifty.

---

### **34. Auth Injection: Manual Headers vs. Axios Interceptors**

**Basic (Manual Token Attachment):**
You manually read the token from `localStorage` and add it to the headers of every single API call. If the token expires, you have to handle the `401` error in every component.

**Advanced (Interceptors):**
You configure the HTTP client (Axios) once. It automatically injects the token into every request and automatically redirects to login if a `401` error occurs globally.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Token Handling** | `headers: { Auth: ... }` everywhere | Automatic injection |
| **Error Handling** | `try/catch` for 401s everywhere | Global redirect to login |
| **Security** | Easy to forget a header | Enforced by the client |

**Simplification Code:**

```jsx
// --- BASIC: Manual Injection (Repetitive) ---
const fetchData = async () => {
  const token = localStorage.getItem('token');
  const res = await fetch('/api/data', {
    headers: { 'Authorization': `Bearer ${token}` } // Repeated logic
  });
  if (res.status === 401) {
    window.location.href = '/login'; // Repeated logic
  }
};

// --- ADVANCED: Interceptors (Global Automation) ---
// api/client.js
import axios from 'axios';

const apiClient = axios.create({ baseURL: '/api' });

// Request Interceptor: Auto-inject token
apiClient.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response Interceptor: Auto-handle errors
apiClient.interceptors.response.use(
  response => response,
  error => {
    if (error.response.status === 401) {
      // Redirect globally once, never worry again
      window.location.href = '/login'; 
    }
    return Promise.reject(error);
  }
);

export default apiClient;

// Usage in any component
apiClient.get('/data'); // Token is added automatically!
```
**Why it simplifies:** You stop worrying about authentication mechanics in your business logic. Security is handled centrally and consistently.

---

### **35. Infinite Scroll: Manual Merging vs. useInfiniteQuery**

**Basic (Manual Array Concatenation):**
You manage a page number state, a list state, and a loading state. When "Load More" is clicked, you fetch, then manually merge the new array with the old array. Handling "refreshing" (resetting the list) adds even more complexity.

**Advanced (React Query - useInfiniteQuery):**
The hook manages the pages, the merging, the caching, and the "next page" cursor for you.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **State Logic** | `setList([...old, ...new])` | Automatic |
| **Refresh** | Complex (Reset array, reset page) | Built-in `refetch()` |
| **Duplication** | Risk of duplicates if user clicks twice | Deduplication handled by query keys |

**Simplification Code:**

```jsx
// --- BASIC: Manual Pagination (Complex State) ---
const PostList = () => {
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const loadMore = async () => {
    setLoading(true);
    const res = await fetch(`/api/posts?page=${page}`);
    const data = await res.json();
    
    // Manual merging
    setPosts(prev => [...prev, ...data]);
    setPage(prev => prev + 1);
    setLoading(false);
  };

  return (
    <div>
      {posts.map(p => <div key={p.id}>{p.title}</div>)}
      <button onClick={loadMore} disabled={loading}>
        {loading ? 'Loading...' : 'Load More'}
      </button>
    </div>
  );
};

// --- ADVANCED: useInfiniteQuery (Declarative) ---
import { useInfiniteQuery } from '@tanstack/react-query';

const fetchPosts = async ({ pageParam = 1 }) => {
  const res = await fetch(`/api/posts?page=${pageParam}`);
  return res.json();
};

const PostList = () => {
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage
  } = useInfiniteQuery({
    queryKey: ['posts'],
    queryFn: fetchPosts,
    getNextPageParam: (lastPage) => lastPage.nextPage ?? undefined, // Logic provided by API
  });

  return (
    <div>
      {/* data.pages is an array of arrays. React Query flattens the concept for you. */}
      {data.pages.map((group) => 
        group.items.map(post => <div key={post.id}>{post.title}</div>)
      )}
      
      <button 
        onClick={() => fetchNextPage()} 
        disabled={!hasNextPage || isFetchingNextPage}
      >
        {isFetchingNextPage ? 'Loading...' : 'Load More'}
      </button>
    </div>
  );
};
```
**Why it simplifies:** You offload the mathematical logic of array merging and pagination cursors to the library. You just declare "Fetch the next page."

---

### **36. Development Workflow: Commenting vs. Mock Service Worker (MSW)**

**Basic (Commenting / Hardcoding):**
The backend API isn't ready yet. You comment out the real fetch and return hardcoded data `[{id:1, name:'test'}]`. You hope you remember to uncomment it before pushing to production (or worse, you break production because the API *still* isn't ready).

**Advanced (Mock Service Worker):**
You use MSW to intercept requests at the network level. Your React code **never changes**. It calls the API, but MSW returns mock data in development, while the real server returns data in production.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Code Changes** | Toggle comments in code | Zero code changes |
| **Risk** | High (Accidental commit of mocks) | None (Mock logic is separate) |
| **Realism** | Low (Static JSON) | High (Simulated delays, status codes) |

**Simplification Code:**

```jsx
// --- BASIC: Hardcoded Mocks (Messy) ---
const UserProfile = () => {
  // const { data } = useQuery(['user'], () => fetch('/api/user')); // Real API
  
  // Temporary Mock
  const data = { name: 'Mock User' }; 

  return <div>{data.name}</div>;
};
// Problem: This code is garbage. You have to refactor it later.


// --- ADVANCED: MSW (Seamless) ---
// React Code (Unchanged between Dev and Prod)
const UserProfile = () => {
  const { data } = useQuery(['user'], () => fetch('/api/user').then(r => r.json()));
  return <div>{data?.name}</div>;
};

// mocks/handlers.js (Runs only in Dev)
import { rest } from 'msw';

export const handlers = [
  rest.get('/api/user', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json({ name: 'Mock User (from MSW)' })
    );
  }),
];
```
**Why it simplifies:** You write your UI code **once**. You don't need to build "toggle modes" or wait for the backend to start working. You develop the frontend against a mock API that behaves exactly like the real one (latency, errors, etc.).

<!-- examples:start -->
## More examples & practice

These examples add a typed fetch-based service with a query hook (TanStack Query v5), a refresh-token interceptor, a cursor-based infinite list, and MSW v2 handlers used in a test.

### Example 1 — A typed service layer, with a query hook on top
The note's service returns `response.data` untyped, and its `useQuery(['user'], getUser)` is the v4 signature. This version uses a small fetch wrapper, typed results, and the v5 object syntax.
```ts
// api/http.ts
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const token = sessionStorage.getItem("token");
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`/api${path}`, { ...init, headers });
  if (!res.ok) throw new ApiError(res.status, `Request failed: ${res.status}`);
  return (await res.json()) as T;
}

// api/userService.ts
import { http } from "./http";

export interface User { id: number; name: string; email: string }

export const userService = {
  list: () => http<User[]>("/users"),
  get:  (id: number) => http<User>(`/users/${id}`),
};
```
```tsx
// hooks/useUser.ts
import { useQuery } from "@tanstack/react-query";
import { userService } from "../api/userService";

export function useUser(id: number) {
  return useQuery({
    queryKey: ["users", id],
    queryFn: () => userService.get(id),
    staleTime: 60_000,          // treat the data as fresh for one minute
  });
}

// UserProfile.tsx
function UserProfile({ id }: { id: number }) {
  const { data: user, isPending, error } = useUser(id);
  if (isPending) return <p>Loading...</p>;
  if (error) return <p>Could not load user.</p>;
  return <p>{user.name} ({user.email})</p>;
}
```
**Why it matters:** the component knows nothing about URLs or headers, and `user` is typed as `User` with no casts in the UI.

### Example 2 — An interceptor that refreshes an expired token once
A 401 does not always mean "log out". Often the access token just expired. The interceptor can refresh it and replay the failed request, and parallel failures must share a single refresh call.
```ts
import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

export const http = axios.create({ baseURL: "/api" });

http.interceptors.request.use(cfg => {
  const token = sessionStorage.getItem("token");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

let refreshing: Promise<string> | null = null;

async function refreshToken(): Promise<string> {
  // Plain axios (not "http") so this call does not go through the interceptor
  const { data } = await axios.post<{ accessToken: string }>(
    "/api/auth/refresh", null, { withCredentials: true });
  sessionStorage.setItem("token", data.accessToken);
  return data.accessToken;
}

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

http.interceptors.response.use(
  res => res,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined;

    // error.response is undefined on network errors, so use optional chaining
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true;
      refreshing ??= refreshToken().finally(() => { refreshing = null; });
      try {
        const token = await refreshing;
        original.headers.Authorization = `Bearer ${token}`;
        return http(original);                    // replay once
      } catch {
        window.location.assign("/login");
      }
    }
    return Promise.reject(error);
  }
);
```
```text
3 requests fail with 401 at the same moment
-> 1 POST /api/auth/refresh
-> 3 original requests replayed with the new token
```
> [!WARNING]
> The note's interceptor reads `error.response.status` directly. When the server is unreachable there is no `response`, so that line throws a `TypeError` and hides the real network error.

**Why it matters:** users stay signed in during normal token expiry, and the server sees one refresh call, not many.

### Example 3 — Infinite scroll with a cursor (TanStack Query v5)
In v5, `useInfiniteQuery` needs an `initialPageParam`, and pages are usually flattened for display.
```tsx
import { useInfiniteQuery } from "@tanstack/react-query";

interface Post { id: number; title: string }
interface PostsPage { items: Post[]; nextCursor: string | null }

async function fetchPosts(cursor: string | null): Promise<PostsPage> {
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  const res = await fetch(`/api/posts${qs}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function PostList() {
  const {
    data, fetchNextPage, hasNextPage, isFetchingNextPage, isPending, isError,
  } = useInfiniteQuery({
    queryKey: ["posts"],
    queryFn: ({ pageParam }) => fetchPosts(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: last => last.nextCursor,     // return null/undefined to stop
  });

  if (isPending) return <p>Loading...</p>;
  if (isError) return <p>Something went wrong.</p>;

  const posts = data.pages.flatMap(p => p.items);

  return (
    <div>
      {posts.map(p => <article key={p.id}>{p.title}</article>)}
      <button onClick={() => fetchNextPage()} disabled={!hasNextPage || isFetchingNextPage}>
        {isFetchingNextPage ? "Loading..." : hasNextPage ? "Load more" : "No more posts"}
      </button>
    </div>
  );
}
```
```text
GET /api/posts                -> { items: [20 posts], nextCursor: "p20" }
GET /api/posts?cursor=p20     -> { items: [20 posts], nextCursor: null }   (button shows "No more posts")
```
**Why it matters:** cursors stay correct when new posts are added, which page numbers (`?page=2`) cannot guarantee.

### Example 4 — MSW v2 handlers, reused in a test with a per-test override
The note's `rest.get` / `res(ctx...)` is the MSW v1 API. In v2 you use `http` and `HttpResponse`. The same handlers can run in the browser and in tests.
```ts
// mocks/handlers.ts
import { http, HttpResponse, delay } from "msw";

export const handlers = [
  http.get("/api/user", async () => {
    await delay(150);                                     // realistic latency
    return HttpResponse.json({ name: "Mock User" });
  }),
];

// mocks/server.ts (for Vitest / Node)
import { setupServer } from "msw/node";
import { handlers } from "./handlers";
export const server = setupServer(...handlers);

// mocks/browser.ts (for npm run dev)
import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";
export const worker = setupWorker(...handlers);
```
```tsx
// UserProfile.test.tsx
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, it, expect } from "vitest";
import { server } from "./mocks/server";
import { UserProfile } from "./UserProfile";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const wrap = (ui: React.ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {ui}
  </QueryClientProvider>
);

it("shows the user", async () => {
  render(wrap(<UserProfile />));
  expect(await screen.findByText("Mock User")).toBeTruthy();
});

it("shows an error when the API fails", async () => {
  server.use(http.get("/api/user", () => HttpResponse.json({ message: "boom" }, { status: 500 })));
  render(wrap(<UserProfile />));
  expect(await screen.findByText(/could not load/i)).toBeTruthy();
});
```
**Why it matters:** you can test the error state without touching component code, because the failure comes from the network layer.

### Practice
1. Write an MSW v2 handler for `POST /api/users` that returns status 201 and echoes the posted body plus `id: 1`.
   **Answer:**
   ```ts
   http.post("/api/users", async ({ request }) => {
     const body = (await request.json()) as Record<string, unknown>;
     return HttpResponse.json({ id: 1, ...body }, { status: 201 });
   })
   ```
2. Change `getNextPageParam` in Example 3 so that the list stops after 5 pages even if the server has more (page-number API).
   **Answer:** `getNextPageParam: (last, allPages) => (allPages.length < 5 && last.items.length > 0 ? allPages.length + 1 : undefined)`, with `initialPageParam: 1`.
<!-- examples:end -->
