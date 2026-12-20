<!-- part: Interview Q&A -->
# React set 5 - Code Reusability: Higher-Order Components (HOCs) vs. Custom Hooks, Testing: Implementation vs…
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Questions 13 to 16 of the React series, each a basic vs advanced pair: HOCs vs custom hooks (code reuse), implementation vs behavior testing, loading states vs optimistic UI, and manual spread vs Immer for nested state. The theme is simplification: flat hooks, tests that survive refactors, instant-feeling UI and readable immutable updates.

```mermaid
flowchart LR
    A["React set 5"] --> Q13["13 Reuse"]
    A --> Q14["14 Testing"]
    A --> Q15["15 Network UX"]
    A --> Q16["16 State updates"]
    Q13 --> B13["HOC wrapper hell"] --> A13["Custom hook, flat"]
    Q14 --> B14["Test internal state"] --> A14["Test visible behavior"]
    Q15 --> B15["Spinner then update"] --> A15["Optimistic with rollback"]
    Q16 --> B16["Nested spread"] --> A16["Immer produce"]
```

### Key points
- **HOC vs custom hook**: a HOC wraps a component (`withRouter(withAuth(C))`), causing deep nesting and prop collisions; a hook like `useWindowSize` keeps the tree flat and the data source explicit.
- **Behavior testing**: React Testing Library queries what the user sees (`getByText`) and clicks like a user, so renaming state does not break the test.
- **Implementation testing**: Enzyme-style `wrapper.state('count')` or `setState` is brittle and fails on refactors.
- **Loading state (pessimistic)**: `setLoading(true)`, await the server, then update; safe but feels slow.
- **Optimistic UI**: update immediately, send the request in the background, and revert in `catch`; it often removes the need for spinners.
- **Spread syntax**: every nested level needs `...prev.user.details`, which is verbose and error-prone.
- **Immer**: `produce(draft => { draft.user.details.address.street = x })` looks like mutation but yields immutable state; it is the standard in Redux Toolkit.

### Quick example
```tsx
import { useState, useEffect } from "react";

// Custom hook replaces the withWindowSize HOC
function useWindowSize() {
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return width;
}

function MyComponent() {
  const width = useWindowSize();      // explicit, no wrapper
  return <div>Width: {width}</div>;   // Width: 1280
}
```

> [!TIP]
> Say that good tests survive refactors: if renaming a state variable breaks a test, it is testing implementation. For reuse, prefer a custom hook over a HOC.
<!-- visual:end -->

Here are four more critical topics where advanced patterns significantly reduce complexity and improve the developer experience.

---

### **13. Code Reusability: Higher-Order Components (HOCs) vs. Custom Hooks**

**Basic (Higher-Order Components):**
Before Hooks, the primary way to share logic was wrapping components in functions (HOCs). This created "Wrapper Hell"—deeply nested component trees that were hard to debug and read.

**Advanced (Custom Hooks):**
Hooks allow you to share logic without wrapping the component. The component stays flat, and the logic is simply imported.

| Feature | Basic Implementation (HOC) | Advanced Implementation (Hook) |
| :--- | :--- | :--- |
| **Nesting** | Deep nesting (`withRouter(withAuth(Component))`) | Flat structure |
| **Props** | Props can collide (overwriting names) | Explicit variable naming |
| **Readability** | Hard to see where data comes from | Clear data sources at the top of the function |

**Simplification Code:**

```jsx
// --- BASIC: Higher-Order Component (Wrapper Hell) ---
// A function that takes a component and returns a new component
const withWindowSize = (WrappedComponent) => {
  return class extends React.Component {
    state = { width: window.innerWidth };
    
    componentDidMount() {
      window.addEventListener('resize', this.handleResize);
    }
    
    handleResize = () => this.setState({ width: window.innerWidth });

    render() {
      // Passes the width as a prop
      return <WrappedComponent width={this.state.width} {...this.props} />;
    }
  };
};

// Usage: Must wrap the component export
const MyComponent = ({ width }) => <div>Width: {width}</div>;
export default withWindowSize(MyComponent); 
// Result: You can't easily see "width" comes from HOC when reading MyComponent file.


// --- ADVANCED: Custom Hook (Flat & Clean) ---
const useWindowSize = () => {
  const [width, setWidth] = useState(window.innerWidth);
  
  useEffect(() => {
    const handleResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return width;
};

// Usage: Just call the hook inside
const MyComponent = () => {
  const width = useWindowSize(); // Explicit and clear
  return <div>Width: {width}</div>;
};
```
**Why it simplifies:** You avoid complex nesting structures. The code is more "linear"—you read from top to bottom without jumping between files to understand which wrapper provided which prop.

---

### **14. Testing: Implementation vs. Behavior**

**Basic (Implementation Testing):**
Beginners often test internal state or methods directly (e.g., "Does state equal X?"). This is brittle—if you rename a variable, the test breaks, even if the app still works.

**Advanced (Behavior Testing):**
Using React Testing Library, you test *what the user sees and does*. You don't care about the internal state, only the output.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Focus** | Internal State, Instances | DOM Elements, User Interaction |
| **Brittleness** | Breaks during refactoring | Survives refactoring |
| **Query** | `component.state('count')` | `getByText('Count: 5')` |

**Simplification Code:**

```jsx
// Component to Test
const Counter = () => {
  const [count, setCount] = useState(0);
  return (
    <div>
      <span data-testid="count-value">{count}</span>
      <button onClick={() => setCount(c => c + 1)}>Increment</button>
    </div>
  );
};

// --- BASIC: Testing Implementation (Brittle) ---
// We assume we have access to the component instance (old Enzyme style)
it('updates state correctly', () => {
  const wrapper = shallow(<Counter />);
  wrapper.instance().setState({ count: 5 }); // Direct state manipulation
  expect(wrapper.state('count')).toBe(5); // Checking internal variable
});
// Why it fails: If you rename "count" to "counter", this test breaks.


// --- ADVANCED: Testing Behavior (Robust) ---
import { render, fireEvent, screen } from '@testing-library/react';

it('increments count when button is clicked', () => {
  render(<Counter />);
  
  // Find elements like a user does
  const button = screen.getByText('Increment');
  const countDisplay = screen.getByTestId('count-value');

  // Interact like a user
  fireEvent.click(button);

  // Assert on visible result
  expect(countDisplay).toHaveTextContent('1');
});
// Why it works: You can rename variables, change logic, or optimize performance. As long as the button works for the user, the test passes.
```
**Why it simplifies:** You stop fighting your own code. You don't have to update tests every time you refactor internal logic. Tests become a safety net, not a maintenance burden.

---

### **15. Network UX: Loading States vs. Optimistic UI**

**Basic (Pessimistic UI):**
The user clicks a button, sees a loading spinner, waits for the server, and then sees the result. This feels slow and unresponsive.

**Advanced (Optimistic UI):**
The user clicks a button, and the UI updates *instantly* (assuming success). The server request happens in the background. If it fails, the UI rolls back.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **User Experience** | "Wait for server" (Slow) | "Instant action" (Fast) |
| **State Logic** | `setLoading(true)` -> `await` -> `setData` | `setData(new)` -> `try` -> `rollback` |
| **Perceived Speed** | Network dependent | Instant |

**Simplification Code:**

```jsx
// --- BASIC: Pessimistic (Slow Feel) ---
const LikeButton = () => {
  const [liked, setLiked] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLike = async () => {
    setLoading(true);
    try {
      await api.likePost(); // Wait for server...
      setLiked(true);       // Then update UI
    } catch (err) {
      alert("Error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button onClick={handleLike} disabled={loading}>
      {loading ? 'Saving...' : (liked ? 'Liked' : 'Like')}
    </button>
  );
};

// --- ADVANCED: Optimistic (Instant Feel) ---
const LikeButtonOptimistic = () => {
  const [liked, setLiked] = useState(false);

  const handleLike = async () => {
    // 1. Update UI IMMEDIATELY
    setLiked(true);

    try {
      // 2. Send request in background
      await api.likePost();
    } catch (err) {
      // 3. Revert if it fails
      setLiked(false);
      alert("Could not save, please try again.");
    }
  };

  return (
    <button onClick={handleLike}>
      {liked ? 'Liked' : 'Like'} {/* No loading text needed */}
    </button>
  );
};
```
**Why it simplifies:** It simplifies the *User Experience* logic. You often don't need complex loading state management (spinners, skeletons) for simple actions because the app reacts instantly to user input.

---

### **16. State Mutations: Spread Syntax vs. Immer**

**Basic (Manual Spread Operator):**
Updating nested objects in React state requires copying every level of the object (shallow copying). It is verbose and hard to read.

**Advanced (Immer / Redux Toolkit):**
You write code that *looks* like you are mutating the state directly, but under the hood, a library handles the immutability safely.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Syntax** | `...state` nesting hell | Direct assignment syntax |
| **Readability** | Mathematical/Abstract | Intuitive |
| **Safety** | Easy to make mistakes (accidental mutation) | Guaranteed immutability |

**Simplification Code:**

```jsx
// Scenario: A user updates their street address in a nested object
const initialState = {
  user: {
    details: {
      address: {
        street: '123 Main St'
      }
    }
  }
};

// --- BASIC: Manual Spread (Ugly & Error Prone) ---
const [state, setState] = useState(initialState);

const updateStreet = (newStreet) => {
  setState(prev => ({
    ...prev,
    user: {
      ...prev.user,
      details: {
        ...prev.user.details,
        address: {
          ...prev.user.details.address,
          street: newStreet // Finally, the update
        }
      }
    }
  }));
};

// --- ADVANCED: Immer (Clean Logic) ---
import { produce } from 'immer';

const [state, setState] = useState(initialState);

const updateStreet = (newStreet) => {
  // 'produce' creates a draft you can "mutate"
  setState(produce(draft => {
    draft.user.details.address.street = newStreet; // Looks like mutation!
  }));
};
```
**Why it simplifies:** You stop spending mental energy tracking brackets and dots. You just say "Change this value," and the library handles the complex structural changes needed to keep React happy. This is the standard in modern Redux (Redux Toolkit).
