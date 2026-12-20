<!-- part: Interview Q&A -->
# most critical and frequently asked questions
> From your notes · React · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> The most critical React interview questions, each with an explanation, a real-time scenario and sample code. Start with the virtual DOM, props versus state and keys.

```mermaid
flowchart LR
    A["Critical questions"] --> B["Fundamentals"]
    B --> C["Virtual DOM + reconciliation"]
    B --> D["Props vs state"]
    B --> E["Keys in lists"]
    A --> F["Hooks"]
    A --> G["Performance + state management"]
```

### Key points
- **Virtual DOM** - a new tree is built on state change, diffed, then the real DOM is patched.
- **Props** - immutable inputs from the parent.
- **State** - mutable internal data that triggers re-render.
- **Keys** - stable unique ids; avoid array index when items can move or be deleted.
- **Index keys bug** - deleting a middle item can leave stale input text on the wrong row.
- **Scenario answers** - interviewers want a real-world case, not only a definition.

### Quick example
```tsx
// Bad: index as key breaks identity when the list changes
items.map((item, index) => <li key={index}>{item.name}</li>);

// Good: stable unique id
items.map(item => <li key={item.id}>{item.name}</li>);
// Output: with id keys, deleting one row removes only that row's DOM node
```

> [!TIP]
> Mention that index keys are fine only for static lists that never reorder or change.
<!-- visual:end -->

Due to the extensive list of questions (over 100+), providing a detailed explanation, real-time scenario, and code sample for every single one in a single response would be too long. I have curated the **most critical and frequently asked questions** from each section, providing the deep dive you requested.

---

### 🟢 1. React Fundamentals

#### **What is the Virtual DOM and Reconciliation?**
*   **Detailed Explanation:** The Virtual DOM (VDOM) is a lightweight JavaScript representation of the Real DOM. When you render a React component, React doesn't touch the browser DOM immediately. Instead, it creates a tree of React elements (VDOM). When state changes, a new VDOM tree is created. React compares the new tree with the old one (Diffing). It calculates the minimum number of operations needed to update the Real DOM and applies them (Reconciliation).
*   **Real-Time Scenario:** Imagine a seating chart for a stadium (Real DOM). If one person moves seats, you wouldn't erase and redraw the whole stadium. You would look at your digital list (Virtual DOM), see the difference, and update only that specific dot on the stadium chart.
*   **Code Concept:**
    ```javascript
    // React element (Virtual DOM node)
    const element = <h1>Hello, world</h1>;
    // React renders this to Real DOM only when necessary
    ReactDOM.createRoot(document.getElementById('root')).render(element);
    ```

#### **Difference between Props and State?**
*   **Detailed Explanation:**
    *   **Props (Properties):** Inputs passed from parent to child. They are immutable (read-only) within the child component.
    *   **State:** Data managed internally by the component. It is mutable (via `setState`/`useState`) and causes the component to re-render when changed.
*   **Real-Time Scenario:** A "User Card" component.
    *   **Props:** The `username` and `profilePic` passed from the parent list.
    *   **State:** The `isFollowing` button status inside the card (clicked or not clicked).
*   **Sample Code:**
    ```javascript
    function Parent() {
      return <Child name="John" />; // 'name' is a prop
    }

    function Child({ name }) {
      const [age, setAge] = useState(25); // 'age' is state
      return <div>{name} is {age}</div>;
    }
    ```

#### **Purpose of Keys in Lists?**
*   **Detailed Explanation:** Keys help React identify which items in a list have changed, been added, or removed. They give elements a stable identity.
*   **Real-Time Scenario:** You have a list of tasks. You delete the middle task. Without keys (or using index as keys), React might get confused and leave the old text in the remaining input fields because it thinks the last item was removed, not the middle one.
*   **Sample Code:**
    ```javascript
    // BAD: Using index
    items.map((item, index) => <li key={index}>{item}</li>);

    // GOOD: Using unique ID
    items.map((item) => <li key={item.id}>{item.name}</li>);
    ```

---

### 🟢 2. React Hooks

#### **What is useEffect and how does it replace Lifecycle methods?**
*   **Detailed Explanation:** `useEffect` lets you perform side effects (data fetching, subscriptions) in functional components. It accepts two arguments: a function and a dependency array.
*   **Real-Time Scenario:**
    *   `componentDidMount`: Fetch initial data when page loads.
    *   `componentDidUpdate`: Re-fetch data when a filter ID changes.
    *   `componentWillUnmount`: Clean up event listeners or timers.
*   **Sample Code:**
    ```javascript
    useEffect(() => {
      // 1. componentDidMount & componentDidUpdate logic
      console.log('Component mounted or userId changed');
      
      const timer = setInterval(() => console.log('Tick'), 1000);

      // 2. componentWillUnmount logic (Cleanup)
      return () => {
        clearInterval(timer);
        console.log('Cleanup on unmount');
      };
    }, [userId]); // 3. Dependency array: Empty [] for Mount only
    ```

#### **useMemo vs useCallback**
*   **Detailed Explanation:**
    *   **useMemo:** Memoizes a **value** (result of a calculation).
    *   **useCallback:** Memoizes a **function** (the function reference itself).
*   **Real-Time Scenario:** Filtering a list of 10,000 items. You don't want to re-run the filter every time an unrelated input changes.
*   **Sample Code:**
    ```javascript
    const [count, setCount] = useState(0);
    const [items] = useState(largeArray);

    // useMemo: Caches the result of the calculation
    const filteredItems = useMemo(() => {
      return items.filter(item => item.value > 10);
    }, [items]);

    // useCallback: Caches the function definition
    const handleClick = useCallback(() => {
      console.log('Clicked');
    }, []);
    ```

---

### 🟡 3. Component Lifecycle & Error Boundaries

#### **What are Error Boundaries?**
*   **Detailed Explanation:** React components that catch JavaScript errors anywhere in their child component tree, log those errors, and display a fallback UI instead of crashing the whole app. They must be Class Components.
*   **Real-Time Scenario:** A chart widget in a dashboard crashes due to bad data. Instead of the entire dashboard going white/crashing, the Error Boundary catches it and shows a "Chart Failed to Load" message in that specific widget.
*   **Sample Code:**
    ```javascript
    class ErrorBoundary extends React.Component {
      constructor(props) {
        super(props);
        this.state = { hasError: false };
      }

      static getDerivedStateFromError(error) {
        return { hasError: true };
      }

      render() {
        if (this.state.hasError) {
          return <h1>Something went wrong.</h1>;
        }
        return this.props.children;
      }
    }
    // Usage: <ErrorBoundary><MyComponent /></ErrorBoundary>
    ```

---

### 🟡 4. Forms & Validation

#### **Controlled vs Uncontrolled Components**
*   **Detailed Explanation:**
    *   **Controlled:** React state is the "single source of truth". The input value is forced to match the state.
    *   **Uncontrolled:** The input maintains its own internal state. You use a `ref` to get the value only when needed (e.g., on submit).
*   **Real-Time Scenario:**
    *   **Controlled:** A search bar that filters a list instantly as you type (you need state on every keystroke).
    *   **Uncontrolled:** A file upload input or a simple "reset" form where you don't care about the value until submission.
*   **Sample Code:**
    ```javascript
    // Controlled
    const [value, setValue] = useState('');
    return <input value={value} onChange={e => setValue(e.target.value)} />;

    // Uncontrolled
    const inputRef = useRef();
    const handleSubmit = () => console.log(inputRef.current.value);
    return <input ref={inputRef} />;
    ```

---

### 🟠 5. API Calls & Data Fetching

#### **How to cancel API requests (Race Conditions)?**
*   **Detailed Explanation:** When a user navigates away or triggers a new request before the old one finishes, you must cancel the old request to prevent memory leaks or race conditions (old data overwriting new data).
*   **Real-Time Scenario:** A user types "React". A request fires. They then type "React Hooks". A second request fires. If the first request returns *after* the second, the UI will show "React" results instead of "React Hooks". Cancellation fixes this.
*   **Sample Code:**
    ```javascript
    useEffect(() => {
      const controller = new AbortController();
      
      async function fetchData() {
        try {
          const response = await fetch('/api', { signal: controller.signal });
          // ...
        } catch (error) {
          if (error.name === 'AbortError') console.log('Request cancelled');
        }
      }
      fetchData();

      return () => controller.abort(); // Cleanup on unmount/update
    }, [query]);
    ```

---

### 🔵 6. State Management

#### **Context API vs Redux**
*   **Detailed Explanation:**
    *   **Context API:** Built-in. Good for low-frequency updates (Theme, Auth User). Can cause unnecessary re-renders if used for high-frequency state changes.
    *   **Redux:** Library. Good for complex state, high-frequency updates, and debugging. Uses a centralized store and pure reducers.
*   **Real-Time Scenario:** Use Context for switching between Dark Mode and Light Mode. Use Redux for a shopping cart where items are constantly added, removed, or updated, and you need to track history or perform complex logic.

#### **What is Middleware (Thunk/Saga)?**
*   **Detailed Explanation:** Middleware sits between dispatching an action and the moment it reaches the reducer. It allows asynchronous logic.
*   **Sample Code (Redux Thunk):**
    ```javascript
    // Action Creator that returns a function (Thunk)
    const fetchUser = (id) => async (dispatch) => {
      dispatch({ type: 'FETCH_REQUEST' });
      try {
        const res = await api.get(`/users/${id}`);
        dispatch({ type: 'FETCH_SUCCESS', payload: res.data });
      } catch (error) {
        dispatch({ type: 'FETCH_FAILURE', error });
      }
    };
    ```

---

### 🔴 7. Performance Optimization

#### **React.memo and Virtualization**
*   **Detailed Explanation:**
    *   **React.memo:** A Higher-Order Component that memoizes the result. If props haven't changed, React skips rendering the component.
    *   **Virtualization (Windowing):** Rendering only the visible rows in a large list.
*   **Real-Time Scenario:**
    *   **React.memo:** A user profile card in a list. If the list re-renders, but the card's data didn't change, skip re-rendering the card.
    *   **Virtualization:** Rendering a list of 10,000 log entries. Without virtualization, the browser will crash creating 10,000 DOM nodes. With it, only ~20 nodes exist at a time.

---

### 🟣 8. Routing

#### **Protected Routes Implementation**
*   **Detailed Explanation:** A wrapper component that checks if a user is authenticated. If yes, it renders the child component (the protected page). If no, it redirects to login.
*   **Sample Code:**
    ```javascript
    import { Navigate, Outlet } from 'react-router-dom';

    const ProtectedRoute = ({ isAuthenticated }) => {
      if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
      }
      return <Outlet />; // Renders child routes
    };

    // In Router
    <Route element={<ProtectedRoute isAuthenticated={user} />}>
      <Route path="/dashboard" element={<Dashboard />} />
    </Route>
    ```

---

### 🟤 9. Security

#### **Preventing XSS and Handling JWT**
*   **Detailed Explanation:**
    *   **XSS (Cross-Site Scripting):** React escapes content in JSX by default. Never use `dangerouslySetInnerHTML` with user input.
    *   **JWT Storage:** Storing tokens in `localStorage` is vulnerable to XSS attacks. The secure method is to store the JWT in an **HttpOnly Cookie** (inaccessible to JavaScript) and use `credentials: 'include'` in fetch requests.

---

### ⚫ 10. Testing

#### **Testing Async Components**
*   **Detailed Explanation:** When testing components that fetch data, you must mock the API call and wait for the UI to update. Use `findBy...` queries which wait for elements to appear.
*   **Sample Code:**
    ```javascript
    import { render, screen, waitFor } from '@testing-library/react';
    import userEvent from '@testing-library/user-event';

    test('displays data after loading', async () => {
      // Mock API
      jest.spyOn(global, 'fetch').mockResolvedValue({
        json: async () => [{ name: 'Item 1' }]
      });

      render(<ItemList />);

      // findBy waits for appearance
      const item = await screen.findByText('Item 1');
      expect(item).toBeInTheDocument();
    });
    ```

---

### 🔥 11. Advanced & Architect Level

#### **Token Refresh Logic Architecture**
*   **Detailed Explanation:** Access tokens expire quickly. Instead of forcing the user to log in again, use a Refresh Token.
    1.  API returns 401 (Unauthorized).
    2.  Interceptor pauses the failed request.
    3.  Call `/refresh-token` endpoint.
    4.  Update Access Token.
    5.  Retry the original failed request with the new token.
*   **Real-Time Scenario:** A user is writing an email. Their session token expires after 15 minutes. When they hit "Send", the refresh logic happens silently in the background, the email sends successfully, and the user never knows their session was renewed.

#### **Preventing Race Conditions in API Calls**
*   **Detailed Explanation:** Ensure that if a user triggers multiple rapid searches, only the result of the last one is displayed.
*   **Solution:** Use `AbortController` (as shown in Section 5) or an incremented request ID to verify if the response matches the latest request.
