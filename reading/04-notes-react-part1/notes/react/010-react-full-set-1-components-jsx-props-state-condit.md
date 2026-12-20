<!-- part: Interview Q&A -->
# React Full set 1 - Components & JSX, Props, State, Conditional Rendering, Lists and Keys, Side Effects (use…
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Fifteen React building blocks, from components, props and state to context, reducers, memoization, error boundaries and lazy loading. The key idea: data flows down as props, and state changes drive re-renders.

```mermaid
flowchart LR
    A["Components + JSX"] --> B["Props (down)"]
    A --> C["State (useState)"]
    C --> D["Effects (useEffect)"]
    C --> E["Context / useReducer"]
    A --> F["Lists + keys"]
    A --> G["Performance"]
    G --> H["useMemo, useCallback, memo"]
    A --> I["Error boundaries + lazy loading"]
```

### Key points
- **Props** - read-only data passed from parent to child.
- **useState** - local state; the setter schedules a re-render.
- **Conditional rendering** - use ternary or && inside JSX.
- **Keys** - unique stable ids for list items.
- **useEffect** - side effects after render; the dependency array controls when it runs.
- **useRef** - mutable value or DOM handle that does not cause re-render.
- **Context** - avoids prop drilling for shared values.
- **useReducer** - centralizes complex state transitions.
- **memo / useMemo / useCallback** - skip needless work when inputs are unchanged.
- **Error boundary** - catches render errors in its subtree and shows a fallback.
- **lazy + Suspense** - load code only when needed.

### Quick example
```tsx
import { useState, useEffect } from "react";

function Timer() {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSec(s => s + 1), 1000);
    return () => clearInterval(id);   // cleanup on unmount
  }, []);
  return <p>Elapsed: {sec}s</p>;
}
// Output: "Elapsed: 0s", then 1s, 2s ... counting up each second
```

> [!TIP]
> Always return a cleanup function from effects that start timers or subscriptions, or you leak resources.
<!-- visual:end -->

This is a comprehensive guide designed to take you from the foundational building blocks of React to advanced architectural patterns used in production applications. We will cover the "What", "Why", and "How" for each concept, accompanied by real-world scenarios and code examples.

---

# **Part 1: The Foundations (Basic Implementation)**

## **1. Components & JSX**
**Concept:** Components are the building blocks of a React application. They are independent, reusable pieces of UI. JSX (JavaScript XML) allows us to write HTML-like syntax in JavaScript.

**Real-Time Scenario:** You are building a dashboard. You need a "Navbar" that appears on every page. Instead of copying HTML across files, you create a `Navbar` component.

**Code Implementation:**
```jsx
// Greeting.jsx (Functional Component)
import React from 'react';

const Greeting = ({ name }) => {
  // JSX syntax: looks like HTML, acts like JS
  return (
    <div className="greeting-container">
      <h1>Hello, {name}!</h1> {/* curly braces for JS variables */}
      <p>Welcome to the React Guide.</p>
    </div>
  );
};

export default Greeting;
```

---

## **2. Props (Properties)**
**Concept:** Props are arguments passed into components. They are read-only and allow data to flow from parent to child.

**Real-Time Scenario:** An E-commerce product card. The parent (Product List) sends specific product details (Image, Price, Title) to each individual Card component.

**Code Implementation:**
```jsx
// Child Component
const ProductCard = ({ title, price, image }) => {
  return (
    <div className="card">
      <img src={image} alt={title} />
      <h3>{title}</h3>
      <p>${price}</p>
    </div>
  );
};

// Parent Component
const ProductList = () => {
  return (
    <div>
      <ProductCard title="Laptop" price="999" image="laptop.jpg" />
      <ProductCard title="Mouse" price="25" image="mouse.jpg" />
    </div>
  );
};
```

---

## **3. State (useState Hook)**
**Concept:** State is a built-in object that stores component data that changes over time. Unlike props, state is managed within the component and causes the UI to re-render when updated.

**Real-Time Scenario:** A "Like" button on a social media post. When a user clicks it, the count increments and the button color changes instantly.

**Code Implementation:**
```jsx
import React, { useState } from 'react';

const LikeButton = () => {
  // useState returns current state (likes) and a function to update it (setLikes)
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);

  const handleLike = () => {
    if (!liked) {
      setLikes(likes + 1);
      setLiked(true);
    } else {
      setLikes(likes - 1);
      setLiked(false);
    }
  };

  return (
    <button onClick={handleLike} style={{ color: liked ? 'blue' : 'black' }}>
      {likes} Likes
    </button>
  );
};
```

---

# **Part 2: Interaction & Lifecycle (Intermediate)**

## **4. Conditional Rendering**
**Concept:** Rendering different UI markup based on certain conditions (state or props).

**Real-Time Scenario:** An authentication system. If the user is logged in, show "Logout"; otherwise, show "Login".

**Code Implementation:**
```jsx
const AuthButton = ({ isLoggedIn }) => {
  return (
    <div>
      {isLoggedIn ? (
        <button>Logout</button>
      ) : (
        <button>Login</button>
      )}
    </div>
  );
};
```

---

## **5. Lists and Keys**
**Concept:** Rendering arrays of data. Keys help React identify which items have changed, added, or removed, ensuring efficient updates.

**Real-Time Scenario:** A Todo List application. You have an array of tasks in the database that you need to map to UI elements.

**Code Implementation:**
```jsx
const TodoList = () => {
  const tasks = [
    { id: 1, text: 'Learn React' },
    { id: 2, text: 'Build Project' },
    { id: 3, text: 'Deploy' }
  ];

  return (
    <ul>
      {tasks.map((task) => (
        // 'key' must be unique and stable (usually an ID from DB)
        <li key={task.id}>{task.text}</li>
      ))}
    </ul>
  );
};
```

---

## **6. Side Effects (useEffect Hook)**
**Concept:** Components generally perform two types of operations: rendering UI (pure logic) and "side effects" (impure logic). Side effects include data fetching, subscriptions, or manually changing the DOM. `useEffect` runs after the render is committed to the screen.

**Real-Time Scenario:** Fetching user data from an API when a profile page loads.

**Code Implementation:**
```jsx
import React, { useState, useEffect } from 'react';

const UserProfile = ({ userId }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // This function runs after the component mounts
    const fetchUser = async () => {
      try {
        const response = await fetch(`https://api.example.com/users/${userId}`);
        const data = await response.json();
        setUser(data);
      } catch (error) {
        console.error("Error fetching user:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchUser();

    // Cleanup function (optional): runs when component unmounts
    return () => {
      console.log("Cleanup: Component unmounted");
    };
  }, [userId]); // Dependency array: Only re-run if 'userId' changes

  if (loading) return <div>Loading...</div>;
  return <div><h1>{user.name}</h1><p>{user.email}</p></div>;
};
```

---

## **7. Forms and Controlled Components**
**Concept:** In HTML, form elements maintain their own state. In React, we make the React state the "single source of truth."

**Real-Time Scenario:** A registration form where you need to validate input in real-time (e.g., password strength) before submission.

**Code Implementation:**
```jsx
import React, { useState } from 'react';

const RegistrationForm = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    // Update specific field in state object
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault(); // Prevent default browser reload
    console.log('Form Submitted:', formData);
    // Send data to API...
  };

  return (
    <form onSubmit={handleSubmit}>
      <input 
        type="email" 
        name="email" 
        value={formData.email} 
        onChange={handleChange} 
        placeholder="Email" 
      />
      <input 
        type="password" 
        name="password" 
        value={formData.password} 
        onChange={handleChange} 
        placeholder="Password" 
      />
      <button type="submit">Register</button>
    </form>
  );
};
```

---

# **Part 3: Advanced State Management & Optimization**

## **8. useRef Hook**
**Concept:** `useRef` returns a mutable object whose `.current` property is initialized to the passed argument. It persists across renders but **does not trigger a re-render** when changed.

**Real-Time Scenario:** You need to focus an input field automatically when a modal opens, or you need to access a third-party library instance (like D3.js or Google Maps) that lives outside React's render cycle.

**Code Implementation:**
```jsx
import React, { useRef, useEffect } from 'react';

const SearchModal = () => {
  const inputRef = useRef(null);

  useEffect(() => {
    // Focus the input element when component mounts
    inputRef.current.focus();
  }, []);

  return (
    <div>
      <p>Search Users:</p>
      {/* Accessing the DOM element directly */}
      <input ref={inputRef} type="text" placeholder="Type here..." />
    </div>
  );
};
```

---

## **9. Context API (Prop Drilling Solution)**
**Concept:** Context provides a way to pass data through the component tree without having to pass props down manually at every level.

**Real-Time Scenario:** A Theme Switcher (Dark/Light mode). You don't want to pass the theme prop through Header -> Navbar -> Menu -> Button. You want the Button to access the theme directly.

**Code Implementation:**
```jsx
import React, { useState, useContext } from 'react';

// 1. Create Context
const ThemeContext = React.createContext();

// 2. Provider Component (Wrapper)
const App = () => {
  const [theme, setTheme] = useState('light');

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <div className={`app ${theme}`}>
        <Toolbar />
      </div>
    </ThemeContext.Provider>
  );
};

// 3. Consumer (Deeply nested child)
const Toolbar = () => <ThemedButton />;

const ThemedButton = () => {
  // Access context directly without props
  const { theme, toggleTheme } = useContext(ThemeContext);

  return (
    <button 
      onClick={toggleTheme}
      style={{ background: theme === 'dark' ? '#333' : '#eee', color: theme === 'dark' ? '#fff' : '#000' }}
    >
      Toggle Theme
    </button>
  );
};
```

---

## **10. useReducer Hook**
**Concept:** An alternative to `useState`. It is usually preferable for complex state logic that involves multiple sub-values or when the next state depends on the previous one.

**Real-Time Scenario:** A Shopping Cart. The cart has complex logic: add item, remove item, update quantity, clear cart, apply coupon.

**Code Implementation:**
```jsx
import React, { useReducer } from 'react';

// Reducer function defines how state changes based on action
const cartReducer = (state, action) => {
  switch (action.type) {
    case 'ADD_ITEM':
      return { ...state, items: [...state.items, action.payload], total: state.total + action.payload.price };
    case 'REMOVE_ITEM':
      return { ...state, items: state.items.filter(item => item.id !== action.payload.id), total: state.total - action.payload.price };
    case 'CLEAR_CART':
      return { items: [], total: 0 };
    default:
      return state;
  }
};

const ShoppingCart = () => {
  const [state, dispatch] = useReducer(cartReducer, { items: [], total: 0 });

  const addItem = () => {
    const newItem = { id: 1, name: 'Apple', price: 1.5 };
    dispatch({ type: 'ADD_ITEM', payload: newItem });
  };

  return (
    <div>
      <h2>Total: ${state.total}</h2>
      <button onClick={addItem}>Add Apple ($1.5)</button>
      <button onClick={() => dispatch({ type: 'CLEAR_CART' })}>Clear</button>
    </div>
  );
};
```

---

## **11. Performance Optimization (useMemo & useCallback)**
**Concept:**
*   **useMemo:** Memoizes a *calculated value*. Prevents expensive recalculations on every render.
*   **useCallback:** Memoizes a *function definition*. Prevents a function from being recreated on every render, useful when passing callbacks to optimized child components.

**Real-Time Scenario:**
1.  **useMemo:** You have a list of 10,000 products and a search filter. You only want to filter the list when the search term changes, not when unrelated state (like a modal toggle) changes.
2.  **useCallback:** You are passing a `handleClick` function to a memoized child component. If the parent re-renders, the function reference changes, causing the child to re-render unnecessarily. `useCallback` fixes this.

**Code Implementation:**
```jsx
import React, { useState, useMemo, useCallback } from 'react';

// Expensive calculation simulation
const heavyCalculation = (num) => {
  console.log("Calculating...");
  for (let i = 0; i < 1000000000; i++) {} // Simulate delay
  return num * 2;
};

const OptimizationComponent = () => {
  const [count, setCount] = useState(0);
  const [item, setItem] = useState(10);

  // useMemo: Only re-run heavyCalculation if 'item' changes
  const calculatedValue = useMemo(() => heavyCalculation(item), [item]);

  // useCallback: Keep the same function instance across renders
  const incrementCount = useCallback(() => {
    setCount(prev => prev + 1);
  }, []);

  return (
    <div>
      <h3>Count: {count}</h3>
      <h3>Calculated Value: {calculatedValue}</h3>
      
      {/* Clicking this does NOT trigger heavyCalculation because 'item' didn't change */}
      <button onClick={() => setCount(count + 1)}>Increment Count</button>
      
      {/* Clicking this DOES trigger heavyCalculation */}
      <button onClick={() => setItem(item + 1)}>Increment Item</button>
    </div>
  );
};
```

---

# **Part 4: Real-World Architectural Patterns**

## **12. Custom Hooks**
**Concept:** Extracting component logic into reusable functions. This allows you to share logic between components without changing hierarchy.

**Real-Time Scenario:** Multiple components need to fetch data from an API (e.g., User Profile, User Settings). Instead of rewriting `useEffect` + `fetch` + `loading` state in every file, you create a `useFetch` hook.

**Code Implementation:**
```jsx
// useFetch.js (Custom Hook)
import { useState, useEffect } from 'react';

export const useFetch = (url) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Network response was not ok');
        const json = await response.json();
        setData(json);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [url]);

  return { data, loading, error };
};

// Usage in Component
import { useFetch } from './useFetch';

const UserList = () => {
  const { data, loading, error } = useFetch('https://jsonplaceholder.typicode.com/users');

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;

  return (
    <ul>
      {data.map(user => <li key={user.id}>{user.name}</li>)}
    </ul>
  );
};
```

---

## **13. React.memo (Preventing Re-renders)**
**Concept:** A higher-order component. If your component renders the same result given the same props, you can wrap it in `React.memo` to skip rendering the component and reuse the last rendered result.

**Real-Time Scenario:** A parent component has a list of items and a counter. The list items are static. You don't want the list items to re-render just because the parent's counter state updated.

**Code Implementation:**
```jsx
import React, { useState } from 'react';

// Child Component
// React.memo prevents this from re-rendering if props haven't changed
const SlowList = React.memo(({ items }) => {
  console.log("SlowList re-rendered");
  return (
    <div>
      {items.map(item => <p key={item}>{item}</p>)}
    </div>
  );
});

// Parent Component
const App = () => {
  const [count, setCount] = useState(0);
  const items = ['Item 1', 'Item 2', 'Item 3'];

  return (
    <div>
      <button onClick={() => setCount(count + 1)}>Count: {count}</button>
      {/* Even if App re-renders, SlowList will NOT re-render because 'items' prop didn't change */}
      <SlowList items={items} />
    </div>
  );
};
```

---

## **14. Error Boundaries**
**Concept:** JavaScript errors in parts of the UI shouldn’t break the whole app. Error Boundaries catch JavaScript errors anywhere in their child component tree, log those errors, and display a fallback UI.

**Note:** Error Boundaries must be Class Components (currently).

**Real-Time Scenario:** A chat widget crashes due to bad data. Instead of the entire dashboard crashing, the chat widget shows a "Something went wrong" message, while the rest of the app works fine.

**Code Implementation:**
```jsx
import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    // Update state so the next render will show the fallback UI.
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // Log the error to an error reporting service
    console.error("Error caught by Boundary:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      // You can render any custom fallback UI
      return <h1>Something went wrong. Please refresh.</h1>;
    }

    return this.props.children; 
  }
}

// Usage
const App = () => {
  return (
    <ErrorBoundary>
      <ChatWidget />
    </ErrorBoundary>
  );
};
```

---

## **15. Code Splitting (Lazy Loading)**
**Concept:** Bundling involves aligning all components into a single file. If the app grows, the bundle gets too large, slowing down load times. Code splitting creates multiple bundles that can be loaded on demand.

**Real-Time Scenario:** A "Settings" page is rarely visited. There is no need to load the heavy code for the Settings page when the user lands on the Home page. We load it only when they click "Settings".

**Code Implementation:**
```jsx
import React, { Suspense, lazy } from 'react';

// Lazy load the component
const SettingsPage = lazy(() => import('./SettingsPage'));

const App = () => {
  return (
    <div>
      <h1>Dashboard</h1>
      {/* Suspense shows a fallback while the lazy component loads */}
      <Suspense fallback={<div>Loading Settings...</div>}>
        <SettingsPage />
      </Suspense>
    </div>
  );
};
```

---

### **Summary Roadmap**

1.  **Basics:** Build static UIs with Components & Props.
2.  **Interaction:** Add logic with State (`useState`) and Events.
3.  **Lifecycle:** Connect to the world with `useEffect`.
4.  **Architecture:** Scale your state with Context & Reducers.
5.  **Performance:** Optimize with Memoization (`useMemo`, `useCallback`, `React.memo`).
6.  **Production:** Make it robust with Custom Hooks, Error Boundaries, and Code Splitting.
