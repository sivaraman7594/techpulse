<!-- part: React with a .NET Backend -->
# React to .NET API Calls — Axios, React Query, File Upload & SignalR
> From your notes · React · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Every way a React front end talks to a .NET API: CRUD, uploads, real-time and caching. Centralize calls in one configured client instead of calling HTTP in each component.

```mermaid
flowchart LR
    R["React component"] --> A["Central api client"]
    A -->|"REST CRUD"| N[".NET Web API"]
    A -->|"multipart upload"| N
    R -->|"WebSocket / SignalR"| S["SignalR hub"]
    R --> Q["Query cache"]
    Q --> A
    N --> DB["Database"]
    S --> N
```

### Key points
- **Axios instance** - one place for baseURL, headers and interceptors.
- **GET** - fetch in useEffect (or a query library), track loading and error state.
- **POST/PUT/DELETE** - send JSON bodies, then refresh or update local state.
- **File upload** - use FormData with multipart/form-data.
- **Real-time** - SignalR or WebSockets push server events to the client.
- **Caching** - a query cache library dedupes requests and revalidates.
- **Error handling** - handle failures with try/catch and show feedback.
- **CORS** - the .NET API must allow the React origin.

### Quick example
```ts
import axios from "axios";

const api = axios.create({ baseURL: "https://localhost:5001/api" });

export async function uploadAvatar(file: File) {
  const form = new FormData();
  form.append("file", file);
  const res = await api.post("/profile/avatar", form);
  return res.data;
}
// Output: resolves with the JSON the .NET action returns, e.g. { "url": "/img/1.png" }
```

> [!TIP]
> Never let the browser block on unhandled errors: always show loading and error states for every request.
<!-- visual:end -->

Here is a comprehensive guide covering **all possible ways** API calls happen between a React application and a .NET application, ranging from basic CRUD operations to advanced patterns like File Uploads, Real-time, and Caching.

---

### **1. The Standard Approach: Axios Instance & CRUD**

In a professional React app, you never call `axios.get` directly in components. You create a centralized instance.

**A. Setup (`api.js`)**
This configures the base URL and headers for your .NET backend.

```javascript
import axios from 'axios';

const api = axios.create({
  baseURL: 'https://localhost:5001/api', // Your .NET URL
  headers: {
    'Content-Type': 'application/json',
  },
});

export default api;
```

**B. GET Requests (Fetching Data)**
*   **Scenario:** Fetching a list of products.
*   **.NET Endpoint:** `[HttpGet] public IActionResult GetProducts()`

```javascript
// React Component
import { useState, useEffect } from 'react';
import api from './api';

const ProductList = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await api.get('/products');
        setProducts(response.data);
      } catch (error) {
        console.error("Error fetching products", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  if (loading) return <p>Loading...</p>;

  return (
    <ul>
      {products.map(p => <li key={p.id}>{p.name}</li>)}
    </ul>
  );
};
```

**C. POST Requests (Creating Data)**
*   **Scenario:** Adding a new product.
*   **.NET Endpoint:** `[HttpPost] public IActionResult CreateProduct([FromBody] ProductDto product)`

```javascript
const AddProduct = () => {
  const handleSubmit = async (e) => {
    e.preventDefault();
    const newProduct = { name: 'Laptop', price: 1200 };

    try {
      const response = await api.post('/products', newProduct);
      if (response.status === 201) {
        alert('Product created successfully!');
      }
    } catch (error) {
      // Handling .NET Validation Errors (ModelState)
      if (error.response && error.response.status === 400) {
        console.error("Validation Errors:", error.response.data.errors);
      }
    }
  };

  return <form onSubmit={handleSubmit}><button type="submit">Add</button></form>;
};
```

**D. PUT / PATCH Requests (Updating Data)**
*   **Scenario:** Updating product price.
*   **.NET Endpoint:** `[HttpPut("{id}")]`

```javascript
const updateProduct = async (id, updatedData) => {
  await api.put(`/products/${id}`, updatedData);
};
```

**E. DELETE Requests**
*   **.NET Endpoint:** `[HttpDelete("{id}")]`

```javascript
const deleteProduct = async (id) => {
  await api.delete(`/products/${id}`);
};
```

---

### **2. Passing Data: Query Params vs Route Params**

**A. Route Parameters (REST Identifiers)**
Used when identifying a specific resource.
*   **URL:** `/products/5`
*   **React:** `api.get('/products/5')` or `api.get(\`/products/${id}\`)`
*   **.NET:** `[HttpGet("{id}")]`

**B. Query Parameters (Filtering/Sorting)**
Used for optional data.
*   **URL:** `/products?category=electronics&sort=desc`
*   **React:**

```javascript
const searchProducts = async (category, sort) => {
  // Axios automatically encodes the URL
  const response = await api.get('/products', {
    params: {
      category: category,
      sort: sort
    }
  });
  return response.data;
};
```

---

### **3. Advanced Patterns: File Uploads & Downloads**

**A. Uploading Files (Multipart Form Data)**
*   **Scenario:** Uploading a user avatar.
*   **.NET Endpoint:** Uses `IFormFile` parameter.

```javascript
const uploadFile = async (file) => {
  const formData = new FormData();
  formData.append('file', file); // 'file' must match .NET parameter name
  formData.append('userId', '123'); // Additional metadata

  try {
    const response = await api.post('/upload/avatar', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      // Optional: Track upload progress
      onUploadProgress: (progressEvent) => {
        const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        console.log(percentCompleted);
      },
    });
    return response.data;
  } catch (error) {
    console.error("Upload failed", error);
  }
};
```

**B. Downloading Files (Blob Handling)**
*   **Scenario:** Downloading a PDF report.
*   **Critical:** You must specify `responseType: 'blob'`, otherwise React will try to read the binary data as text and crash.

```javascript
const downloadReport = async () => {
  try {
    const response = await api.get('/reports/pdf', {
      responseType: 'blob', // Important for files
    });

    // Create a URL for the blob
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    
    // Extract filename from header if provided by .NET
    link.setAttribute('download', 'Report.pdf');
    document.body.appendChild(link);
    link.click();
    
    // Cleanup
    link.parentNode.removeChild(link);
  } catch (error) {
    console.error("Download error", error);
  }
};
```

---

### **4. Modern React: React Query (TanStack Query)**

Instead of manually managing `loading`, `error`, and `data` states, modern React apps use **React Query**. It handles caching, retries, and stale data automatically.

**Setup:**
```javascript
// App.js
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Products />
    </QueryClientProvider>
  );
}
```

**Usage:**
```javascript
import { useQuery, useMutation } from '@tanstack/react-query';
import api from './api';

// GET Request
const useProducts = () => {
  return useQuery({
    queryKey: ['products'], // Unique key for caching
    queryFn: async () => {
      const { data } = await api.get('/products');
      return data;
    },
    staleTime: 5000, // Data is fresh for 5 seconds
  });
};

// POST Request
const useAddProduct = () => {
  return useMutation({
    mutationFn: async (newProduct) => {
      return api.post('/products', newProduct);
    },
    onSuccess: () => {
      // Invalidate cache to refetch list
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
};
```

---

### **5. Real-Time Communication: SignalR**

For real-time updates (e.g., Chat, Notifications), HTTP calls are replaced with WebSockets via SignalR.

**React Implementation:**
```javascript
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { useEffect, useState } from 'react';

const ChatComponent = () => {
  const [connection, setConnection] = useState(null);
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    const connect = new HubConnectionBuilder()
      .withUrl("https://localhost:5001/chatHub") // .NET Hub URL
      .withAutomaticReconnect() // Auto-reconnect on disconnect
      .build();

    setConnection(connect);
  }, []);

  useEffect(() => {
    if (connection) {
      connection.start()
        .then(() => {
          console.log("Connected to SignalR Hub");
          
          // Listen for event from .NET
          connection.on("ReceiveMessage", (user, message) => {
            setMessages(prev => [...prev, { user, message }]);
          });
        })
        .catch(err => console.error("Connection failed: ", err));
    }
  }, [connection]);

  const sendMessage = async (user, message) => {
    if (connection) {
      // Invoke C# method on server
      await connection.invoke("SendMessage", user, message);
    }
  };

  return (
    <div>
      <button onClick={() => sendMessage("John", "Hello .NET!")}>Send</button>
      <ul>{messages.map((m, i) => <li key={i}>{m.user}: {m.message}</li>)}</ul>
    </div>
  );
};
```

---

### **6. Performance Optimization: Cancellation**

If a user navigates away while an API call is pending, you must cancel it to prevent memory leaks or race conditions.

```javascript
useEffect(() => {
  const controller = new AbortController();

  const fetchData = async () => {
    try {
      const response = await api.get('/large-data', {
        signal: controller.signal, // Pass the signal
      });
      setData(response.data);
    } catch (error) {
      if (error.name === 'CanceledError') {
        console.log('Request cancelled');
      }
    }
  };

  fetchData();

  // Cleanup function: runs when component unmounts
  return () => {
    controller.abort();
  };
}, []);
```

---

### **7. Security: Protected Calls (Interceptors)**

Automatically attaching tokens to every request (as discussed previously, but crucial for this list).

```javascript
// api.js
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
```

### **Summary of Approaches**

| Scenario | Method | Library/Tool |
| :--- | :--- | :--- |
| **Basic Data Fetching** | `GET`, `POST` | `axios` or `fetch` |
| **Complex State** | `GET`, `POST` | `React Query` (Best Practice) |
| **File Upload** | `POST` | `FormData` + `axios` |
| **File Download** | `GET` | `responseType: 'blob'` |
| **Real-time Data** | WebSocket | `SignalR` |
| **Global Auth** | Interceptor | `axios interceptors` |
| **Cleanup/Nav** | Abort | `AbortController` |

<!-- examples:start -->
## More examples & practice

The note lists each way a React app can call a .NET API, but mostly shows only the React half. These examples add the matching ASP.NET Core endpoints and show the results: CRUD with validation errors, file upload and download, query-string filtering, SignalR and request cancellation.

### Example 1 — CRUD with ASP.NET Core validation errors shown in the form
The note logs `error.response.data.errors` but never shows what the server sends. A minimal API with a validated DTO returns a standard `ValidationProblemDetails` body on `400`.
```csharp
// Program.cs (.NET 8)
using System.ComponentModel.DataAnnotations;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

var products = new List<Product> { new(1, "Keyboard", 25m) };

app.MapGet("/api/products", () => products);

app.MapPost("/api/products", (ProductDto dto) =>
{
    var errors = new Dictionary<string, string[]>();
    if (string.IsNullOrWhiteSpace(dto.Name)) errors["name"] = ["Name is required."];
    if (dto.Price <= 0) errors["price"] = ["Price must be greater than zero."];
    if (errors.Count > 0) return Results.ValidationProblem(errors);

    var product = new Product(products.Max(p => p.Id) + 1, dto.Name, dto.Price);
    products.Add(product);
    return Results.Created($"/api/products/{product.Id}", product);
});

app.Run();

record Product(int Id, string Name, decimal Price);
record ProductDto(string Name, decimal Price);
```
```tsx
import axios from "axios";
import { FormEvent, useState } from "react";
import api from "./api";

type FieldErrors = Record<string, string[]>;

export function AddProduct({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState(0);
  const [errors, setErrors] = useState<FieldErrors>({});

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    try {
      await api.post("/products", { name, price });          // 201 Created
      onCreated();
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 400) {
        setErrors(err.response.data.errors as FieldErrors);   // { name: [...], price: [...] }
      }
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <input value={name} onChange={e => setName(e.target.value)} />
      {errors.name?.map(m => <small key={m}>{m}</small>)}
      <input type="number" value={price} onChange={e => setPrice(Number(e.target.value))} />
      {errors.price?.map(m => <small key={m}>{m}</small>)}
      <button type="submit">Add</button>
    </form>
  );
}
```
```text
POST /api/products   { "name": "", "price": 0 }

400 Bad Request
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": {
    "name": ["Name is required."],
    "price": ["Price must be greater than zero."]
  }
}
```
**Why it matters:** The property names in `errors` match the form field names, so each message can sit under the right input.

### Example 2 — Query-string filtering, bound on the .NET side
The note sends `category` and `sort` as query parameters. Here is the endpoint that reads them, and a typed React function that skips empty values.
```csharp
app.MapGet("/api/products/search", (string? category, string? sort, int page = 1, int pageSize = 10) =>
{
    IEnumerable<Product> query = products;                                  // from Example 1, with a Category property added
    // ... filter by category, order by sort ("asc" or "desc"), then paginate
    return Results.Ok(new { page, pageSize, items = query.Skip((page - 1) * pageSize).Take(pageSize) });
});
```
```ts
// productApi.ts
import api from "./api";

export type ProductQuery = { category?: string; sort?: "asc" | "desc"; page?: number };

export async function searchProducts(q: ProductQuery) {
  const { data } = await api.get("/products/search", {
    params: q,                         // axios drops undefined values and encodes the rest
  });
  return data as { page: number; pageSize: number; items: { id: number; name: string }[] };
}
```
```text
searchProducts({ category: "electronics", sort: "desc" })
  -> GET /api/products/search?category=electronics&sort=desc
searchProducts({ page: 2 })
  -> GET /api/products/search?page=2
```
**Why it matters:** Query parameters are for optional filters and paging. Use the route (`/products/5`) to identify one resource.

### Example 3 — Upload with progress and download with the server's file name
The note uploads `file` and downloads a PDF with a hard-coded name. This version shows progress and uses the name from the `Content-Disposition` header. `.NET` side first.
```csharp
app.MapPost("/api/upload/avatar", async (IFormFile file, [FromForm] int userId) =>
{
    if (file.Length == 0 || file.Length > 2_000_000)
        return Results.BadRequest(new { error = "File must be between 1 byte and 2 MB." });

    var path = Path.Combine("uploads", $"{userId}-{Guid.NewGuid():N}{Path.GetExtension(file.FileName)}");
    Directory.CreateDirectory("uploads");
    await using var stream = File.Create(path);
    await file.CopyToAsync(stream);
    return Results.Ok(new { url = "/" + path.Replace('\\', '/') });
}).DisableAntiforgery();                                                   // required for IFormFile in .NET 8 minimal APIs without antiforgery

app.MapGet("/api/reports/pdf", () =>
    Results.File(File.ReadAllBytes("report.pdf"), "application/pdf", "Report-2026-12.pdf"));
```
```tsx
import { useState } from "react";
import api from "./api";

export function AvatarUpload() {
  const [percent, setPercent] = useState(0);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const form = new FormData();
    form.append("file", file);          // name must match the IFormFile parameter
    form.append("userId", "123");

    const { data } = await api.post<{ url: string }>("/upload/avatar", form, {
      onUploadProgress: p => setPercent(Math.round((p.loaded * 100) / (p.total ?? file.size))),
    });
    console.log("Uploaded to", data.url);
  }

  return (
    <>
      <input type="file" accept="image/*" onChange={onPick} />
      <progress value={percent} max={100} />
    </>
  );
}

export async function downloadReport() {
  const res = await api.get<Blob>("/reports/pdf", { responseType: "blob" });
  const header: string = res.headers["content-disposition"] ?? "";
  const name = /filename="?([^";]+)"?/.exec(header)?.[1] ?? "report.pdf";

  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);              // free the memory
}
```
```text
Pick a 1.5 MB image  -> progress 0, 18, 47, 100
                        { "url": "/uploads/123-8c1f....png" }
Click download       -> browser saves "Report-2026-12.pdf"
```
> [!TIP]
> Do not set `Content-Type: multipart/form-data` by hand with `FormData`. The browser adds the boundary part, and a hand-written header can break it. Axios 1.x sets it correctly on its own.

Note: in cross-origin setups the API must also expose the header with `WithExposedHeaders("Content-Disposition")` in the CORS policy, or the browser hides it from JavaScript.

### Example 4 — A SignalR hub and a React hook that cleans up after itself
The note's chat component never calls `off` or `stop`, so listeners can be added twice (React StrictMode runs effects twice in development) and connections stay open. This version creates and stops the connection inside one effect.
```csharp
// ChatHub.cs
using Microsoft.AspNetCore.SignalR;

public class ChatHub : Hub
{
    public Task SendMessage(string user, string message) =>
        Clients.All.SendAsync("ReceiveMessage", user, message);
}

// Program.cs
builder.Services.AddSignalR();
builder.Services.AddCors(o => o.AddPolicy("react", p =>
    p.WithOrigins("http://localhost:5173").AllowAnyHeader().AllowAnyMethod().AllowCredentials()));
// ...
app.UseCors("react");
app.MapHub<ChatHub>("/chatHub");
```
```tsx
import { HubConnection, HubConnectionBuilder, HubConnectionState } from "@microsoft/signalr";
import { useCallback, useEffect, useRef, useState } from "react";

type Message = { user: string; message: string };

export function useChat(hubUrl: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const connection = useRef<HubConnection | null>(null);

  useEffect(() => {
    const conn = new HubConnectionBuilder().withUrl(hubUrl).withAutomaticReconnect().build();
    conn.on("ReceiveMessage", (user: string, message: string) =>
      setMessages(prev => [...prev, { user, message }])
    );
    conn.start().catch(err => console.error("SignalR failed:", err));
    connection.current = conn;

    return () => {
      conn.off("ReceiveMessage");
      void conn.stop();                                       // close the socket on unmount
    };
  }, [hubUrl]);

  const send = useCallback(async (user: string, message: string) => {
    if (connection.current?.state === HubConnectionState.Connected) {
      await connection.current.invoke("SendMessage", user, message);
    }
  }, []);

  return { messages, send };
}
```
```text
Tab A: send("Asha", "Hello .NET!")
Tab A and Tab B both show: Asha: Hello .NET!
Leave the chat page: the WebSocket closes, no duplicate handlers after coming back
```
**Why it matters:** In SignalR the server calls `SendAsync("ReceiveMessage", ...)`, and the string must match the client's `conn.on("ReceiveMessage", ...)` exactly.

### Example 5 — Cancel a slow search when the user types again (Axios and AbortController)
The note cancels on unmount. The same pattern also solves a race condition in a search box: without it, a slow response for "ab" can arrive after the fast one for "abc" and overwrite it.
```tsx
import axios from "axios";
import { useEffect, useState } from "react";
import api from "./api";

export function ProductSearch() {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<{ id: number; name: string }[]>([]);

  useEffect(() => {
    if (term.length < 2) { setResults([]); return; }

    const controller = new AbortController();
    const timer = setTimeout(async () => {                    // wait 300 ms after the last keystroke
      try {
        const { data } = await api.get("/products/search", {
          params: { q: term },
          signal: controller.signal,
        });
        setResults(data.items);
      } catch (err) {
        if (!axios.isCancel(err)) console.error(err);         // ignore cancellations
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();                                     // runs before the next effect
    };
  }, [term]);

  return (
    <>
      <input value={term} onChange={e => setTerm(e.target.value)} placeholder="Search..." />
      <ul>{results.map(r => <li key={r.id}>{r.name}</li>)}</ul>
    </>
  );
}
```
```text
Type "ab"  -> request starts after 300 ms
Type "abc" while it is pending -> "ab" request aborted (shows as cancelled in the Network tab), "abc" request sent
Only the results for "abc" are shown
```
> [!IMPORTANT]
> The cancelled request is only abandoned by the browser. The .NET server may still run it, unless the action accepts a `CancellationToken` parameter. ASP.NET Core sets that token when the client disconnects.

### Practice
1. The API returns `201 Created`. Which property of the Axios response tells you this?
   **Answer:** `response.status === 201`. The new resource's URL is in `response.headers.location`.
2. Why does the download need `responseType: "blob"`?
   **Answer:** Without it Axios tries to parse the bytes as text or JSON and corrupts a binary file such as a PDF.
3. Add a default JSON header and a 10 second timeout to the shared client.
   **Answer:**
   ```ts
   const api = axios.create({
     baseURL: "https://localhost:5001/api",
     timeout: 10_000,
     headers: { "Content-Type": "application/json" },
   });
   ```
<!-- examples:end -->
