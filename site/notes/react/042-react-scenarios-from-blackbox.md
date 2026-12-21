<!-- part: Real-Time Scenarios & Challenges -->
# React Scenarios with Code — Hooks, Forms, Context, HOCs & Portals (blackbox)
> From your notes · React · blackbox · updated 4 Apr 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A code-first tour of 18 React scenarios: components, props, hooks (useState, useEffect, custom, useReducer, useMemo, useCallback, refs), Context, Error Boundaries, HOCs, Portals, compound components and a full app. Hooks and state are the heart of it.

```mermaid
flowchart LR
    R["React scenarios"] --> C["Components and props"]
    R --> H["Hooks"]
    R --> S["State sharing"]
    R --> P["Patterns"]
    R --> X["Extras"]
    H --> H1["useState and useEffect"]
    H --> H2["useReducer"]
    H --> H3["useMemo and useCallback"]
    H --> H4["Refs and custom hooks"]
    S --> S1["Context API"]
    P --> P1["HOC"]
    P --> P2["Compound components"]
    X --> X1["Portals and Error Boundaries"]
```

### Key points
- **Functional components** are the standard; class components remain for Error Boundaries.
- **PropTypes** give runtime prop checks; in new TypeScript code, types replace them.
- **useState** state updates replace values; for objects, spread and copy.
- **useEffect** runs after render; the dependency array controls when, and cleanup prevents leaks.
- **Custom hooks** extract reusable stateful logic.
- **useReducer** suits state with many related transitions.
- **Context** shares values without prop drilling but re-renders all consumers on change.
- **useMemo / useCallback** keep references stable; use them for measured problems.
- **Portals** render children elsewhere in the DOM, for modals and tooltips.

### Quick example
```tsx
function Counter() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    document.title = `Clicks: ${count}`;
  }, [count]);
  return <button onClick={() => setCount((c) => c + 1)}>{count}</button>;
}
// after 3 clicks the button shows 3 and the tab title is "Clicks: 3"
```

> [!TIP]
> If asked about Error Boundaries, note that they catch render errors only, not errors in event handlers or async code.
<!-- visual:end -->

## Comprehensive React Scenarios with Code Examples

Here's a complete guide covering **all major React scenarios** from beginner to advanced levels:

## 🏗️ **1. Basic Component Creation**

### Functional Component
```jsx
import React from 'react';

const Welcome = ({ name }) => {
  return <h1>Hello, {name}!</h1>;
};

export default Welcome;
```

### Class Component
```jsx
import React, { Component } from 'react';

class WelcomeClass extends Component {
  render() {
    return <h1>Hello, {this.props.name}!</h1>;
  }
}
```

## 🎚️ **2. Props & PropTypes**

```jsx
import React from 'react';
import PropTypes from 'prop-types';

const UserCard = ({ user, onClick }) => {
  return (
    <div className="user-card" onClick={onClick}>
      <h3>{user.name}</h3>
      <p>{user.email}</p>
    </div>
  );
};

UserCard.propTypes = {
  user: PropTypes.shape({
    name: PropTypes.string.isRequired,
    email: PropTypes.string.isRequired,
  }).isRequired,
  onClick: PropTypes.func.isRequired,
};

UserCard.defaultProps = {
  user: { name: 'Anonymous', email: 'no-email@example.com' }
};
```

## 🪝 **3. useState Hook - All Scenarios**

### Multiple States
```jsx
import React, { useState } from 'react';

const Counter = () => {
  const [count, setCount] = useState(0);
  const [name, setName] = useState('');
  const [isActive, setIsActive] = useState(false);

  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>+</button>
      <input 
        value={name} 
        onChange={(e) => setName(e.target.value)} 
        placeholder="Enter name"
      />
      <button onClick={() => setIsActive(!isActive)}>
        Toggle: {isActive ? 'ON' : 'OFF'}
      </button>
    </div>
  );
};
```

### Object State Updates
```jsx
const [user, setUser] = useState({ name: '', age: 0 });

const updateUser = (field, value) => {
  setUser(prev => ({ ...prev, [field]: value }));
};

// Usage
updateUser('name', 'John');
```

## 📦 **4. useEffect Hook - All Scenarios**

### Basic Side Effect
```jsx
import React, { useState, useEffect } from 'react';

const DataFetcher = () => {
  const [data, setData] = useState(null);

  useEffect(() => {
    fetch('/api/data')
      .then(res => res.json())
      .then(setData);
  }, []); // Empty dependency = run once

  return <div>{data ? data.name : 'Loading...'}</div>;
};
```

### Multiple Effects
```jsx
const Timer = () => {
  const [seconds, setSeconds] = useState(0);

  // Effect 1: Timer
  useEffect(() => {
    const interval = setInterval(() => {
      setSeconds(s => s + 1);
    }, 1000);
    return () => clearInterval(interval); // Cleanup
  }, []);

  // Effect 2: Log on seconds change
  useEffect(() => {
    console.log(`Seconds updated: ${seconds}`);
  }, [seconds]);

  return <div>Seconds: {seconds}</div>;
};
```

## 🎯 **5. Custom Hooks**

```jsx
// useFetch Hook
import { useState, useEffect } from 'react';

const useFetch = (url) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const response = await fetch(url);
        const result = await response.json();
        setData(result);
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

// Usage
const MyComponent = () => {
  const { data, loading, error } = useFetch('/api/users');
  
  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;
  return <div>{JSON.stringify(data)}</div>;
};
```

## 📋 **6. Forms - Controlled & Uncontrolled**

### Controlled Form
```jsx
const LoginForm = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log('Form submitted:', formData);
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        name="email"
        type="email"
        value={formData.email}
        onChange={handleChange}
        placeholder="Email"
        required
      />
      <input
        name="password"
        type="password"
        value={formData.password}
        onChange={handleChange}
        placeholder="Password"
        required
      />
      <label>
        <input
          name="rememberMe"
          type="checkbox"
          checked={formData.rememberMe}
          onChange={handleChange}
        />
        Remember me
      </label>
      <button type="submit">Login</button>
    </form>
  );
};
```

## 🔄 **7. useReducer Hook**

```jsx
const todoReducer = (state, action) => {
  switch (action.type) {
    case 'ADD_TODO':
      return [...state, { id: Date.now(), text: action.payload, completed: false }];
    case 'TOGGLE_TODO':
      return state.map(todo =>
        todo.id === action.payload
          ? { ...todo, completed: !todo.completed }
          : todo
      );
    case 'DELETE_TODO':
      return state.filter(todo => todo.id !== action.payload);
    default:
      return state;
  }
};

const TodoApp = () => {
  const [todos, dispatch] = useReducer(todoReducer, []);

  const addTodo = (text) => {
    dispatch({ type: 'ADD_TODO', payload: text });
  };

  const toggleTodo = (id) => {
    dispatch({ type: 'TOGGLE_TODO', payload: id });
  };

  return (
    <div>
      <input onKeyPress={(e) => {
        if (e.key === 'Enter') addTodo(e.target.value);
      }} />
      {todos.map(todo => (
        <div key={todo.id} onClick={() => toggleTodo(todo.id)}>
          {todo.text} {todo.completed ? '✓' : '○'}
        </div>
      ))}
    </div>
  );
};
```

## 📊 **8. Context API**

```jsx
// ThemeContext.js
import React, { createContext, useContext, useState } from 'react';

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState('light');

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};

// Usage in Component
const Header = () => {
  const { theme, toggleTheme } = useTheme();
  
  return (
    <header className={theme}>
      <h1>My App</h1>
      <button onClick={toggleTheme}>Toggle {theme}</button>
    </header>
  );
};

// App.js
const App = () => (
  <ThemeProvider>
    <Header />
  </ThemeProvider>
);
```

## 🎨 **9. useMemo & useCallback**

```jsx
const ExpensiveComponent = ({ users, filter }) => {
  const [sortBy, setSortBy] = useState('name');

  // Memoized expensive computation
  const filteredUsers = useMemo(() => {
    console.log('Filtering users...');
    return users.filter(user => 
      user.name.toLowerCase().includes(filter.toLowerCase())
    );
  }, [users, filter]);

  // Memoized callback to prevent child re-renders
  const sortedUsers = useCallback(() => {
    return [...filteredUsers].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return a.age - b.age;
    });
  }, [filteredUsers, sortBy]);

  return (
    <div>
      <select onChange={(e) => setSortBy(e.target.value)} value={sortBy}>
        <option value="name">Name</option>
        <option value="age">Age</option>
      </select>
      <UserList users={sortedUsers()} />
    </div>
  );
};
```

## 📜 **10. Refs - All Use Cases**

```jsx
const TextInputWithFocusButton = () => {
  const inputRef = useRef(null);
  const fileRef = useRef();

  const focusInput = () => {
    inputRef.current.focus();
  };

  const handleFileUpload = () => {
    fileRef.current.click();
  };

  return (
    <div>
      <input ref={inputRef} type="text" />
      <button onClick={focusInput}>Focus Input</button>
      
      <input 
        ref={fileRef} 
        type="file" 
        style={{ display: 'none' }}
        onChange={(e) => console.log(e.target.files[0])}
      />
      <button onClick={handleFileUpload}>Upload File</button>
    </div>
  );
};
```

## 🚀 **11. Error Boundaries**

```jsx
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div>
          <h2>Something went wrong!</h2>
          <details>{this.state.error?.message}</details>
          <button onClick={() => this.setState({ hasError: false })}>
            Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// Usage
const App = () => (
  <ErrorBoundary>
    <BuggyComponent />
  </ErrorBoundary>
);
```

## 📱 **12. Responsive Components**

```jsx
import { useEffect, useState } from 'react';

const ResponsiveGrid = ({ items }) => {
  const [screenSize, setScreenSize] = useState('lg');

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      if (width < 640) setScreenSize('sm');
      else if (width < 1024) setScreenSize('md');
      else setScreenSize('lg');
    };

    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const cols = screenSize === 'sm' ? 1 : screenSize === 'md' ? 2 : 4;

  return (
    <div className="grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {items.map(item => (
        <div key={item.id}>{item.name}</div>
      ))}
    </div>
  );
};
```

## 🔄 **13. useImperativeHandle & forwardRef**

```jsx
// Child Component
const CustomInput = React.forwardRef((props, ref) => {
  const inputRef = useRef();

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current.focus(),
    clear: () => inputRef.current.value = '',
    getValue: () => inputRef.current.value
  }));

  return <input ref={inputRef} {...props} />;
});

// Parent Component
const Parent = () => {
  const inputRef = useRef();

  const handleFocus = () => inputRef.current.focus();
  const handleClear = () => inputRef.current.clear();
  const handleGetValue = () => console.log(inputRef.current.getValue());

  return (
    <div>
      <CustomInput ref={inputRef} />
      <button onClick={handleFocus}>Focus</button>
      <button onClick={handleClear}>Clear</button>
      <button onClick={handleGetValue}>Get Value</button>
    </div>
  );
};
```

## 🧩 **14. Higher-Order Components (HOC)**

```jsx
const withLoading = (WrappedComponent) => {
  return function WithLoading(props) {
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
      // Simulate async operation
      setTimeout(() => setIsLoading(false), 2000);
    }, []);

    if (isLoading) {
      return <div>Loading...</div>;
    }

    return <WrappedComponent {...props} />;
  };
};

const UserProfile = ({ user }) => (
  <div>
    <h2>{user.name}</h2>
    <p>{user.email}</p>
  </div>
);

const UserProfileWithLoading = withLoading(UserProfile);
```

## 🔗 **15. Portals**

```jsx
import { createPortal } from 'react-dom';

const Modal = ({ isOpen, onClose, children }) => {
  if (!isOpen) return null;

  return createPortal(
    <>
      <div className="overlay" onClick={onClose} />
      <div className="modal">
        <button onClick={onClose}>Close</button>
        {children}
      </div>
    </>,
    document.body
  );
};
```

## 📈 **16. Performance Optimization**

```jsx
const OptimizedList = ({ items, searchTerm }) => {
  const itemCount = items.length;

  const ListItem = React.memo(({ item }) => (
    <div>{item.name}</div>
  ));

  const visibleItems = useMemo(() => {
    return items.filter(item => 
      item.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [items, searchTerm]);

  return (
    <div>
      <p>Total Items: {itemCount}</p>
      {visibleItems.map(item => (
        <ListItem key={item.id} item={item} />
      ))}
    </div>
  );
};
```

## 🎭 **17. Compound Components Pattern**

```jsx
const Select = ({ children, value, onChange }) => {
  return (
    <div className="select">
      {React.Children.map(children, child => {
        if (React.isValidElement(child)) {
          return React.cloneElement(child, { value, onChange });
        }
      })}
    </div>
  );
};

const Option = ({ children, value, selectedValue, onChange }) => {
  const selected = value === selectedValue;
  return (
    <div 
      className={`option ${selected ? 'selected' : ''}`}
      onClick={() => onChange(value)}
    >
      {children}
    </div>
  );
};

Select.Option = Option;

// Usage
<Select value={selected} onChange={setSelected}>
  <Select.Option value="option1">Option 1</Select.Option>
  <Select.Option value="option2">Option 2</Select.Option>
</Select>
```

## 🛠️ **18. Complete App Example**

```jsx
import React, { useState, useReducer, useEffect, useCallback, useMemo } from 'react';

const App = () => {
  const [todos, dispatch] = useReducer(todoReducer, []);
  const [filter, setFilter] = useState('all');

  const filteredTodos = useMemo(() => {
    switch (filter) {
      case 'active': return todos.filter(todo => !todo.completed);
      case 'completed': return todos.filter(todo => todo.completed);
      default: return todos;
    }
  }, [todos, filter]);

  const addTodo = useCallback((text) => {
    dispatch({ type: 'ADD_TODO', payload: text });
  }, []);

  return (
    <div className="app">
      <h1>Todo App</h1>
      <TodoInput onAdd={addTodo} />
      <TodoFilter filter={filter} onFilterChange={setFilter} />
      <TodoList todos={filteredTodos} dispatch={dispatch} />
    </div>
  );
};

export default App;
```

This covers **ALL major React scenarios** with production-ready code examples. Each pattern is battle-tested and follows React best practices! 🚀
