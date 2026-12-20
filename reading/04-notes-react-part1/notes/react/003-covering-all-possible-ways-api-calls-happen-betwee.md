<!-- part: Complete guides -->
# covering all possible ways API calls happen between a React application and a .NET application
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
