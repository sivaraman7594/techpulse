<!-- part: Fundamentals & Complete Guides -->
# Complete React Guide for .NET Core Developers — Setup to Testing (Deepseek)
> From your notes · Deepseek · updated 13 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A tour of React for developers coming from .NET Core: components, state, hooks, API calls, routing, forms, testing and deployment. The key idea is that the UI is a function of state, and data flows one way from parent to child.

```mermaid
flowchart LR
    A["React app"] --> B["Components + props"]
    A --> C["State + hooks"]
    A --> D["Routing + forms"]
    C --> E["HTTP client"]
    E --> F[".NET Core Web API"]
    F --> G["Database"]
    A --> H["Test + build + deploy"]
```

### Key points
- **Component** - a reusable UI piece; closest .NET analogy is a Razor or Blazor component.
- **JSX** - HTML-like syntax inside JavaScript, compiled to function calls.
- **Props** - read-only inputs passed from parent to child.
- **State** - data owned by a component; changing it triggers a re-render.
- **Hooks** - functions such as useState and useEffect that add state and side effects to function components.
- **HTTP client** - call the .NET API with fetch or axios, usually from a central api module.
- **Routing** - React Router maps URLs to components without full page loads.
- **Controlled forms** - input values live in state, so React is the single source of truth.
- **Performance** - memoization, code splitting and stable keys avoid needless re-renders.

### Quick example
```tsx
import { useEffect, useState } from "react";

type Product = { id: number; name: string };

export function ProductList() {
  const [items, setItems] = useState<Product[]>([]);

  useEffect(() => {
    fetch("/api/products")            // ASP.NET Core endpoint
      .then(r => r.json())
      .then(setItems);
  }, []);                             // run once after first render

  return <ul>{items.map(p => <li key={p.id}>{p.name}</li>)}</ul>;
}
// Output: a bulleted list of product names once the API responds
```

> [!TIP]
> Interviewers like to hear that state is immutable: never change state directly, always call the setter with a new value.
<!-- visual:end -->

## Complete React Guide for .NET Core Developers

**A Comprehensive Guide to Building Modern Web Applications with React and .NET Core**

---

## Table of Contents
1. [Introduction to React](#1-introduction-to-react)
2. [Setting Up Your Development Environment](#2-setting-up-your-development-environment)
3. [React Core Concepts](#3-react-core-concepts)
4. [Components and Props](#4-components-and-props)
5. [State Management](#5-state-management)
6. [Hooks - The React Way](#6-hooks---the-react-way)
7. [HTTP Client and API Integration](#7-http-client-and-api-integration)
8. [Routing and Navigation](#8-routing-and-navigation)
9. [Forms in React](#9-forms-in-react)
10. [State Management with Redux](#10-state-management-with-redux)
11. [UI Components and Styling](#11-ui-components-and-styling)
12. [Testing React Applications](#12-testing-react-applications)
13. [Performance Optimization](#13-performance-optimization)
14. [Deployment and Production](#14-deployment-and-production)
15. [Common Challenges and Solutions](#15-common-challenges-and-solutions)
16. [Appendices](#appendices)

---

## 1. Introduction to React

### 1.1 What is React?

React is a JavaScript library for building user interfaces, created by Facebook. Unlike Angular (a full framework), React is a library focused solely on the view layer, making it more flexible and easier to integrate with other tools.

**Core Features:**

| Feature | Description | .NET Analogy |
| --- | --- | --- |
| **Component-Based** | UI built from reusable components | Similar to Blazor/Razor Components |
| **Virtual DOM** | Efficient DOM updates | Not directly comparable |
| **JSX** | JavaScript + XML syntax | Razor syntax |
| **Unidirectional Data Flow** | Data flows from parent to child | Similar to event-driven patterns |
| **Hooks** | Functional state management | Similar to using dependency injection |
| **React Native** | Mobile development | Xamarin.Forms/MAUI |

### 1.2 React vs Angular for .NET Developers

| Aspect | React | Angular |
| --- | --- | --- |
| **Learning Curve** | Gentle start, steeper later | Steeper start |
| **Architecture** | Flexible, library-based | Opinionated, framework-based |
| **Language** | JavaScript/JSX (TypeScript optional) | TypeScript (mandatory) |
| **State Management** | Multiple options (Redux, Context, MobX) | Built-in services + NgRx |
| **.NET Similarity** | More flexible, like .NET Core Minimal APIs | Structured, like ASP.NET MVC |
| **Tooling** | Create React App, Vite | Angular CLI |
| **Enterprise Ready** | Yes | Yes |
| **Community** | Largest ecosystem | Large, structured community |

---

## 2. Setting Up Your Development Environment

### 2.1 Prerequisites for React Development

| Component | Requirement | Verification Command |
| --- | --- | --- |
| **Node.js** | Active LTS version | `node -v` |
| **npm** | Included with Node.js | `npm -v` |
| **Visual Studio 2022** | v17.8+ with ASP.NET workload | From installer |
| **VS Code** | Latest version | From installer |

### 2.2 Creating a React Application

**Option 1: Create React App (CRA) - Traditional Approach**

```bash
# Complete React Guide for .NET Core Developers — Setup to Testing (Deepseek)
npx create-react-app my-app --template typescript

# Complete React Guide for .NET Core Developers — Setup to Testing (Deepseek)
cd my-app

# Complete React Guide for .NET Core Developers — Setup to Testing (Deepseek)
npm start
```

**Option 2: Vite (Modern, Faster Alternative)**

```bash
# Complete React Guide for .NET Core Developers — Setup to Testing (Deepseek)
npm create vite@latest my-app -- --template react-ts

# Complete React Guide for .NET Core Developers — Setup to Testing (Deepseek)
cd my-app

# Complete React Guide for .NET Core Developers — Setup to Testing (Deepseek)
npm install

# Complete React Guide for .NET Core Developers — Setup to Testing (Deepseek)
npm run dev
```

**Option 3: Visual Studio Built-in Template**

```bash
# Complete React Guide for .NET Core Developers — Setup to Testing (Deepseek)
# Complete React Guide for .NET Core Developers — Setup to Testing (Deepseek)
# Complete React Guide for .NET Core Developers — Setup to Testing (Deepseek)
```

### 2.3 Setting Up Proxy for Development

Create `vite.config.ts` or setup proxy configuration:

```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'https://localhost:5266',
        changeOrigin: true,
        secure: false
      }
    }
  }
});
```

### 2.4 Project Structure

```text
my-react-app/
├── src/
│   ├── components/
│   │   ├── Weather/
│   │   │   ├── WeatherComponent.tsx
│   │   │   └── WeatherComponent.css
│   │   └── Common/
│   ├── services/
│   │   └── weatherService.ts
│   ├── models/
│   │   └── weather.ts
│   ├── hooks/
│   │   └── useWeather.ts
│   ├── pages/
│   │   ├── Home.tsx
│   │   └── About.tsx
│   ├── App.tsx
│   ├── App.css
│   ├── main.tsx
│   └── vite-env.d.ts
├── public/
├── package.json
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
└── .env
```

---

## 3. React Core Concepts

### 3.1 JSX - The Building Block

JSX (JavaScript XML) allows you to write HTML-like syntax in JavaScript files.

```tsx
// Without JSX
const element = React.createElement(
  'div',
  { className: 'container' },
  React.createElement('h1', null, 'Hello, World!')
);

// With JSX (Recommended)
const element = (
  <div className="container">
    <h1>Hello, World!</h1>
  </div>
);
```

### 3.2 Rendering Elements

```tsx
// main.tsx - Entry point
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement
);

root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

### 3.3 Components in React

**Function Component (Modern Approach):**

```tsx
// WeatherComponent.tsx
import React, { useState, useEffect } from 'react';

interface WeatherForecast {
  date: string;
  temperatureC: number;
  summary: string;
}

export const WeatherComponent: React.FC = () => {
  const [forecasts, setForecasts] = useState<WeatherForecast[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchWeatherData();
  }, []);

  const fetchWeatherData = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/weather');
      if (!response.ok) throw new Error('Failed to fetch weather');
      const data = await response.json();
      setForecasts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="weather-container">
      <h2>Weather Forecast</h2>

      {loading && <div className="loading-spinner">Loading weather data...</div>}

      {error && <div className="error-message">{error}</div>}

      {forecasts.length > 0 && (
        <table className="weather-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Temperature (C)</th>
              <th>Temperature (F)</th>
              <th>Summary</th>
            </tr>
          </thead>
          <tbody>
            {forecasts.map((forecast) => (
              <tr key={forecast.date}>
                <td>{new Date(forecast.date).toLocaleDateString()}</td>
                <td>{forecast.temperatureC}</td>
                <td>{(forecast.temperatureC * 9/5) + 32}</td>
                <td>{forecast.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};
```

### 3.4 Component Lifecycle in React

React components have different lifecycle events depending on whether they are class or function components:

**Class Component Lifecycle:**

```tsx
class LifecycleDemo extends React.Component {
  constructor(props) {
    super(props);
    // Called before mount
    this.state = { data: [] };
  }

  componentDidMount() {
    // Called after mount
    this.fetchData();
  }

  componentDidUpdate(prevProps, prevState) {
    // Called after update
    if (prevProps.id !== this.props.id) {
      this.fetchData();
    }
  }

  componentWillUnmount() {
    // Called before unmount
    this.cleanup();
  }

  render() {
    return <div>{/* JSX */}</div>;
  }
}
```

**Function Component with Hooks (Modern Approach):**

```tsx
const FunctionComponent: React.FC<Props> = ({ id }) => {
  const [data, setData] = useState([]);

  // Equivalent to componentDidMount
  useEffect(() => {
    fetchData();
    return () => cleanup(); // Equivalent to componentWillUnmount
  }, []); // Empty dependency array = run once

  // Equivalent to componentDidUpdate
  useEffect(() => {
    fetchData();
  }, [id]); // Run when 'id' changes

  return <div>{/* JSX */}</div>;
};
```

---

## 4. Components and Props

### 4.1 Props - Passing Data Between Components

```tsx
// Child Component
interface WeatherCardProps {
  date: string;
  temperature: number;
  summary: string;
  onViewDetails: (date: string) => void;
}

const WeatherCard: React.FC<WeatherCardProps> = ({
  date,
  temperature,
  summary,
  onViewDetails
}) => {
  return (
    <div className="weather-card">
      <h3>{new Date(date).toLocaleDateString()}</h3>
      <p>Temperature: {temperature}°C</p>
      <p>Summary: {summary}</p>
      <button onClick={() => onViewDetails(date)}>
        View Details
      </button>
    </div>
  );
};

// Parent Component
const WeatherList: React.FC = () => {
  const [forecasts, setForecasts] = useState<WeatherForecast[]>([]);

  const handleViewDetails = (date: string) => {
    console.log(`Viewing details for ${date}`);
  };

  return (
    <div className="weather-list">
      {forecasts.map((forecast) => (
        <WeatherCard
          key={forecast.date}
          date={forecast.date}
          temperature={forecast.temperatureC}
          summary={forecast.summary}
          onViewDetails={handleViewDetails}
        />
      ))}
    </div>
  );
};
```

### 4.2 Children Prop - Composition

```tsx
interface CardProps {
  title: string;
  children: React.ReactNode;
  variant?: 'primary' | 'secondary';
}

const Card: React.FC<CardProps> = ({ title, children, variant = 'primary' }) => {
  return (
    <div className={`card card-${variant}`}>
      <div className="card-header">{title}</div>
      <div className="card-body">{children}</div>
    </div>
  );
};

// Usage
const Dashboard: React.FC = () => (
  <div>
    <Card title="Weather Summary">
      <p>Today's weather is sunny with a high of 25°C</p>
      <button>Refresh</button>
    </Card>

    <Card title="Recent Orders" variant="secondary">
      <OrderList />
    </Card>
  </div>
);
```

### 4.3 Prop Types Validation (TypeScript)

```tsx
// With TypeScript
interface User {
  id: number;
  name: string;
  email: string;
  role?: 'admin' | 'user' | 'guest';
}

interface UserCardProps {
  user: User;
  onEdit: (user: User) => void;
  onDelete: (id: number) => void;
  isEditable?: boolean;
}

const UserCard: React.FC<UserCardProps> = ({
  user,
  onEdit,
  onDelete,
  isEditable = true
}) => {
  return (
    <div className="user-card">
      <h3>{user.name}</h3>
      <p>Email: {user.email}</p>
      <p>Role: {user.role || 'Guest'}</p>
      {isEditable && (
        <div className="actions">
          <button onClick={() => onEdit(user)}>Edit</button>
          <button onClick={() => onDelete(user.id)}>Delete</button>
        </div>
      )}
    </div>
  );
};
```

---

## 5. State Management

### 5.1 useState - Local Component State

```tsx
const Counter: React.FC = () => {
  const [count, setCount] = useState<number>(0);
  const [message, setMessage] = useState('');

  const increment = () => {
    setCount(count + 1);
  };

  const decrement = () => {
    setCount(count - 1);
  };

  // Functional update (recommended for new state based on previous)
  const incrementWithPrev = () => {
    setCount(prevCount => prevCount + 1);
  };

  // Multiple state updates
  const reset = () => {
    setCount(0);
    setMessage('Counter has been reset');
  };

  return (
    <div>
      <h2>Count: {count}</h2>
      <p>{message}</p>
      <button onClick={increment}>+</button>
      <button onClick={decrement}>-</button>
      <button onClick={reset}>Reset</button>
    </div>
  );
};
```

### 5.2 useState with Objects

```tsx
interface UserFormState {
  name: string;
  email: string;
  age: number;
  isActive: boolean;
}

const UserForm: React.FC = () => {
  const [form, setForm] = useState<UserFormState>({
    name: '',
    email: '',
    age: 0,
    isActive: false
  });

  // Update single field
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm(prev => ({
      ...prev,
      name: e.target.value
    }));
  };

  // Update multiple fields
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setForm(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  return (
    <form>
      <input
        name="name"
        value={form.name}
        onChange={handleInputChange}
        placeholder="Name"
      />
      <input
        name="email"
        value={form.email}
        onChange={handleInputChange}
        placeholder="Email"
      />
      <input
        name="age"
        type="number"
        value={form.age}
        onChange={handleInputChange}
        placeholder="Age"
      />
      <label>
        <input
          name="isActive"
          type="checkbox"
          checked={form.isActive}
          onChange={handleInputChange}
        />
        Active
      </label>
    </form>
  );
};
```

### 5.3 useState with Arrays

```tsx
interface Todo {
  id: number;
  text: string;
  completed: boolean;
}

const TodoList: React.FC = () => {
  const [todos, setTodos] = useState<Todo[]>([
    { id: 1, text: 'Learn React', completed: false }
  ]);

  const addTodo = (text: string) => {
    const newTodo: Todo = {
      id: Date.now(),
      text,
      completed: false
    };
    setTodos([...todos, newTodo]);
  };

  const toggleTodo = (id: number) => {
    setTodos(todos.map(todo =>
      todo.id === id ? { ...todo, completed: !todo.completed } : todo
    ));
  };

  const deleteTodo = (id: number) => {
    setTodos(todos.filter(todo => todo.id !== id));
  };

  const clearCompleted = () => {
    setTodos(todos.filter(todo => !todo.completed));
  };

  return (
    <div>
      <ul>
        {todos.map(todo => (
          <li key={todo.id}>
            <span style={{ textDecoration: todo.completed ? 'line-through' : 'none' }}>
              {todo.text}
            </span>
            <input
              type="checkbox"
              checked={todo.completed}
              onChange={() => toggleTodo(todo.id)}
            />
            <button onClick={() => deleteTodo(todo.id)}>Delete</button>
          </li>
        ))}
      </ul>
      <button onClick={() => addTodo('New Todo')}>Add Todo</button>
      <button onClick={clearCompleted}>Clear Completed</button>
    </div>
  );
};
```

---

## 6. Hooks - The React Way

### 6.1 Built-in Hooks Reference

| Hook | Description | When to Use |
| --- | --- | --- |
| `useState` | Local state | Simple component state |
| `useEffect` | Side effects | API calls, subscriptions |
| `useContext` | Access context | Share data across components |
| `useReducer` | Complex state logic | State with multiple sub-values |
| `useCallback` | Memoized functions | Performance optimization |
| `useMemo` | Memoized values | Expensive calculations |
| `useRef` | Mutable references | DOM access, values that persist |
| `useLayoutEffect` | Synchronous effects | DOM measurements |

### 6.2 Custom Hooks - Reusable Logic

**Example: Custom Hook for API Calls**

```tsx
// hooks/useApi.ts
import { useState, useEffect, useCallback } from 'react';

interface ApiState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

export function useApi<T>(url: string, options?: RequestInit): ApiState<T> & { refetch: () => void } {
  const [state, setState] = useState<ApiState<T>>({
    data: null,
    loading: true,
    error: null
  });

  const fetchData = useCallback(async () => {
    setState(prev => ({ ...prev, loading: true, error: null }));

    try {
      const response = await fetch(url, options);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      setState({ data, loading: false, error: null });
    } catch (err) {
      setState({
        data: null,
        loading: false,
        error: err instanceof Error ? err.message : 'An error occurred'
      });
    }
  }, [url, options]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { ...state, refetch: fetchData };
}

// Usage in component
const WeatherComponent: React.FC = () => {
  const { data, loading, error, refetch } = useApi<WeatherForecast[]>('/api/weather');

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;
  if (!data) return <div>No data</div>;

  return (
    <div>
      <button onClick={refetch}>Refresh</button>
      {data.map(forecast => (
        <div key={forecast.date}>{forecast.summary}</div>
      ))}
    </div>
  );
};
```

### 6.3 useEffect - Handling Side Effects

```tsx
const DataComponent: React.FC = () => {
  const [data, setData] = useState([]);
  const [filter, setFilter] = useState('');
  const [filteredData, setFilteredData] = useState([]);

  // 1. API call on mount
  useEffect(() => {
    const fetchData = async () => {
      const response = await fetch('/api/data');
      const result = await response.json();
      setData(result);
    };
    fetchData();
  }, []); // Empty dependency array = run once

  // 2. Filter data when filter changes
  useEffect(() => {
    if (filter) {
      const filtered = data.filter(item =>
        item.name.toLowerCase().includes(filter.toLowerCase())
      );
      setFilteredData(filtered);
    }
  }, [filter, data]); // Run when filter or data changes

  // 3. Cleanup on unmount
  useEffect(() => {
    const subscription = someService.subscribe();
    return () => {
      subscription.unsubscribe(); // Cleanup
    };
  }, []);

  return <div>{/* Component JSX */}</div>;
};
```

---

## 7. HTTP Client and API Integration

### 7.1 Using Fetch API

```tsx
// services/weatherService.ts
export interface WeatherForecast {
  date: string;
  temperatureC: number;
  temperatureF: number;
  summary: string;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const weatherService = {
  async getForecasts(): Promise<WeatherForecast[]> {
    const response = await fetch(`${API_BASE_URL}/weather`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
  },

  async getForecastByDate(date: string): Promise<WeatherForecast> {
    const response = await fetch(`${API_BASE_URL}/weather/${date}`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
  }
};
```

### 7.2 Using Axios (Recommended)

```bash
npm install axios
```

```tsx
// services/axiosConfig.ts
import axios, { AxiosInstance, AxiosError, AxiosRequestConfig } from 'axios';

class ApiService {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    // Request interceptor
    this.client.interceptors.request.use(
      async (config) => {
        // Add auth token to requests
        const token = localStorage.getItem('token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        return Promise.reject(error);
      }
    );
  }

  public get<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return this.client.get<T>(url, config).then(response => response.data);
  }

  public post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return this.client.post<T>(url, data, config).then(response => response.data);
  }
}

export const apiService = new ApiService();
```

### 7.3 .NET Core API CORS Configuration

```csharp
// Program.cs
var builder = WebApplication.CreateBuilder(args);

// Configure CORS for React
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowReactApp", policy =>
    {
        policy.WithOrigins(
            "http://localhost:5173",  // Vite default
            "http://localhost:3000"   // Create React App default
        )
        .AllowAnyHeader()
        .AllowAnyMethod()
        .AllowCredentials();
    });
});

// Add services
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("AllowReactApp");
app.UseHttpsRedirection();
app.MapControllers();
app.Run();
```

---

## 8. Routing and Navigation

### 8.1 Setting Up React Router

```bash
npm install react-router-dom
```

```tsx
// App.tsx
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { Home } from './pages/Home';
import { About } from './pages/About';
import { Weather } from './pages/Weather';
import { OrderDetail } from './pages/OrderDetail';

const App: React.FC = () => {
  return (
    <Router>
      <nav>
        <ul>
          <li><Link to="/">Home</Link></li>
          <li><Link to="/about">About</Link></li>
          <li><Link to="/weather">Weather</Link></li>
          <li><Link to="/orders/123">Order #123</Link></li>
        </ul>
      </nav>

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/weather" element={<Weather />} />
        <Route path="/orders/:id" element={<OrderDetail />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  );
};
```

### 8.2 Navigation Programmatically

```tsx
import { useNavigate, useLocation } from 'react-router-dom';

const LoginComponent: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/dashboard';

  const handleLogin = async (credentials: Credentials) => {
    try {
      await login(credentials);
      navigate(from, { replace: true });
    } catch (error) {
      console.error('Login failed:', error);
    }
  };

  const handleCancel = () => {
    navigate('/');
  };

  return (
    <form onSubmit={handleLogin}>
      {/* Form fields */}
      <button type="submit">Login</button>
      <button type="button" onClick={handleCancel}>Cancel</button>
    </form>
  );
};
```

---

## 9. Forms in React

### 9.1 Controlled Components

```tsx
const ContactForm: React.FC = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    message: '',
    agree: false
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type, checked } = e.target as HTMLInputElement;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await submitForm(formData);
      alert('Message sent successfully!');
    } catch (error) {
      console.error('Form submission failed:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div>
        <label htmlFor="name">Name:</label>
        <input id="name" name="name" type="text" value={formData.name} onChange={handleChange} />
      </div>
      <div>
        <label htmlFor="email">Email:</label>
        <input id="email" name="email" type="email" value={formData.email} onChange={handleChange} />
      </div>
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Sending...' : 'Send Message'}
      </button>
    </form>
  );
};
```

### 9.2 Using React Hook Form (Recommended)

```bash
npm install react-hook-form @hookform/resolvers yup
```

```tsx
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';

const schema = yup.object().shape({
  name: yup.string().required('Name is required'),
  email: yup.string().email('Invalid email').required('Email is required'),
});

interface FormData {
  name: string;
  email: string;
}

const ReactHookForm: React.FC = () => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<FormData>({
    resolver: yupResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    try {
      await submitForm(data);
      console.log('Success:', data);
    } catch (error) {
      console.error('Submit failed:', error);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <div>
        <label>Name</label>
        <input {...register('name')} />
        {errors.name && <span className="error">{errors.name.message}</span>}
      </div>
      <div>
        <label>Email</label>
        <input {...register('email')} />
        {errors.email && <span className="error">{errors.email.message}</span>}
      </div>
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Submitting...' : 'Submit'}
      </button>
    </form>
  );
};
```

---

## 10. State Management with Redux

### 10.1 Setting Up Redux Toolkit

```bash
npm install @reduxjs/toolkit react-redux
```

```tsx
// store/index.ts
import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit';

interface UserState {
  user: User | null;
  isLoading: boolean;
  error: string | null;
}

const userSlice = createSlice({
  name: 'user',
  initialState: {
    user: null,
    isLoading: false,
    error: null
  } as UserState,
  reducers: {
    loginStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    loginSuccess: (state, action: PayloadAction<User>) => {
      state.isLoading = false;
      state.user = action.payload;
    },
    loginFailure: (state, action: PayloadAction<string>) => {
      state.isLoading = false;
      state.error = action.payload;
    },
  }
});

export const store = configureStore({
  reducer: {
    user: userSlice.reducer,
  }
});

export const { loginStart, loginSuccess, loginFailure } = userSlice.actions;
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
```

---

## 11. UI Components and Styling

### 11.1 Styling Options Comparison

| Method | Description | Pros | Cons | Best For |
| --- | --- | --- | --- | --- |
| **CSS Modules** | Scoped CSS files | Local scope, simple | Manual imports | Medium projects |
| **Styled Components** | CSS-in-JS | Scoped, dynamic styles | Bundle size | Component libraries |
| **Tailwind CSS** | Utility-first | Rapid development | Learning curve | Rapid UI development |
| **Material UI** | Component library | Pre-built components | Heavy | Enterprise apps |

### 11.2 Tailwind CSS Example

```bash
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

```tsx
// WeatherCard.tsx with Tailwind
const WeatherCard: React.FC<WeatherCardProps> = ({ date, temperature, summary }) => {
  return (
    <div className="p-4 border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-shadow">
      <h3 className="text-lg font-semibold text-gray-800">
        {new Date(date).toLocaleDateString()}
      </h3>
      <div className="mt-2 text-gray-600">
        <p>Temperature: <span className="font-medium">{temperature}°C</span></p>
        <p>Summary: <span className="text-blue-600">{summary}</span></p>
      </div>
      <button className="mt-3 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors">
        View Details
      </button>
    </div>
  );
};
```

---

## 12. Testing React Applications

### 12.1 Unit Testing with Jest

```bash
npm install --save-dev jest @testing-library/react @testing-library/jest-dom @testing-library/user-event
```

```tsx
// components/WeatherCard.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WeatherCard } from './WeatherCard';

describe('WeatherCard', () => {
  const mockForecast = {
    date: '2024-01-15',
    temperatureC: 25,
    summary: 'Sunny'
  };

  const mockOnViewDetails = jest.fn();

  beforeEach(() => {
    render(
      <WeatherCard
        {...mockForecast}
        onViewDetails={mockOnViewDetails}
      />
    );
  });

  it('should render weather card correctly', () => {
    expect(screen.getByText('25°C')).toBeInTheDocument();
    expect(screen.getByText('Sunny')).toBeInTheDocument();
  });

  it('should call onViewDetails when button is clicked', async () => {
    const button = screen.getByRole('button', { name: /View Details/i });
    await userEvent.click(button);

    expect(mockOnViewDetails).toHaveBeenCalledWith('2024-01-15');
  });
});
```

---

## 13. Performance Optimization

### 13.1 React Performance Optimization Techniques

| Technique | Description | Implementation |
| --- | --- | --- |
| **React.memo** | Memoize components | `export default React.memo(Component)` |
| **useCallback** | Memoize functions | `const fn = useCallback(() => {}, [deps])` |
| **useMemo** | Memoize values | `const value = useMemo(() => compute(), [deps])` |
| **Lazy Loading** | Load components on demand | `lazy(() => import('./Component'))` |

### 13.2 Code Splitting and Lazy Loading

```tsx
import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';

// Lazy load components
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Orders = lazy(() => import('./pages/Orders'));

const App: React.FC = () => {
  return (
    <BrowserRouter>
      <nav>
        <Link to="/">Dashboard</Link>
        <Link to="/orders">Orders</Link>
      </nav>

      <Suspense fallback={<div>Loading...</div>}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/orders" element={<Orders />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};
```

---

## 14. Deployment and Production

### 14.1 Building for Production

```bash
# Complete React Guide for .NET Core Developers — Setup to Testing (Deepseek)
npm run build

# Complete React Guide for .NET Core Developers — Setup to Testing (Deepseek)
VITE_API_BASE_URL=https://api.example.com npm run build
```

### 14.2 Docker Deployment

```dockerfile
# Complete React Guide for .NET Core Developers — Setup to Testing (Deepseek)
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

---

## 15. Common Challenges and Solutions

### 15.1 CORS Issues

**Problem**: React app makes API calls that fail with CORS errors.

**Solution**:

```csharp
// .NET Core API - Program.cs
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowReact", policy =>
    {
        policy.WithOrigins("http://localhost:5173", "http://localhost:3000")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

app.UseCors("AllowReact");
```

### 15.2 React Key Warning

**Problem**: Missing `key` prop in lists causing rendering issues.

**Solution**:

```tsx
// Bad
{items.map(item => <Item data={item} />)}

// Good - Use stable identifier
{items.map(item => <Item key={item.id} data={item} />)}
```

---

## Appendices

### Appendix A: Quick Reference

#### A.1 Essential React Hooks

| Hook | Purpose | Example |
| --- | --- | --- |
| `useState` | Local state | `const [count, setCount] = useState(0)` |
| `useEffect` | Side effects | `useEffect(() => { fetchData(); }, [])` |
| `useContext` | Context consumption | `const theme = useContext(ThemeContext)` |
| `useReducer` | Complex state | `const [state, dispatch] = useReducer(reducer, initialState)` |
| `useCallback` | Memoized functions | `const fn = useCallback(() => {}, [])` |
| `useMemo` | Memoized values | `const val = useMemo(() => compute(), [])` |
| `useRef` | Mutable refs | `const ref = useRef(null)` |

#### A.2 Common React Commands

| Command | Description |
| --- | --- |
| `npm start` | Start development server |
| `npm run build` | Build for production |
| `npm test` | Run tests |
| `npm install` | Install dependencies |

### Appendix B: Essential Packages

| Package | Purpose | Installation |
| --- | --- | --- |
| **react-router-dom** | Routing | `npm install react-router-dom` |
| **axios** | HTTP client | `npm install axios` |
| **@reduxjs/toolkit** | State management | `npm install @reduxjs/toolkit react-redux` |
| **@mui/material** | Material UI | `npm install @mui/material @emotion/react @emotion/styled` |
| **tailwindcss** | Styling | `npm install -D tailwindcss postcss autoprefixer` |
| **react-hook-form** | Forms | `npm install react-hook-form @hookform/resolvers yup` |
| **jest** | Testing | `npm install --save-dev jest @testing-library/react` |

---

## Conclusion

### Key Takeaways

| Area | Key Learning | .NET Parallel |
| --- | --- | --- |
| **Components** | Function components with hooks | Razor Components |
| **State Management** | useState, useReducer | ViewModel/State pattern |
| **Side Effects** | useEffect | Event handlers |
| **Routing** | React Router | MVC Routing |
| **HTTP Client** | Axios/Fetch | HttpClient |
| **Forms** | React Hook Form | Model Validation |
| **Testing** | Jest + React Testing Library | xUnit/NUnit |

### Best Practices Summary

- Use **Function Components** with Hooks instead of Class Components
- Implement **Custom Hooks** for reusable logic
- Use **React.memo** for expensive components
- Implement **Code Splitting** with lazy loading
- Use **TypeScript** for type safety
- Follow **React Style Guide** for consistency
- Write **Unit Tests** for components and services
- Configure **Environment Variables** for different environments
- Implement **Error Boundaries** for error handling
- Use **React DevTools** for debugging
- Monitor **Bundle Size** with build analysis

---

*This guide provides everything you need to build production-ready React applications that seamlessly integrate with .NET Core backends.*
