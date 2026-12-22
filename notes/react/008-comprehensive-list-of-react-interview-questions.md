<!-- part: Interview Question Banks -->
# React Interview Question Bank — Core, Hooks, Router & Testing with Answers
> From your notes · React · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> React interview questions with answers and real-world analogies, from basics to advanced. The key idea to repeat: React re-renders from state changes and updates only the parts of the DOM that differ.

```mermaid
flowchart TD
    A["State change"] --> B["New virtual DOM tree"]
    B --> C["Diffing"]
    C --> D["Reconciliation"]
    D --> E["Real DOM patched"]
```

### Key points
- **React** - a UI library for single-page apps built from components.
- **Virtual DOM** - cheap JS copy of the DOM used to compute minimal updates.
- **Functional vs class** - functions use hooks, classes use lifecycle methods.
- **Props vs state** - props are read-only from the parent, state is owned and mutable via setters.
- **JSX** - cannot run in the browser directly; it must be compiled.
- **Single root** - return one element or a Fragment.
- **Analogy** - think of the stadium seating chart: change one seat, not the whole chart.

### Quick example
```tsx
function UserCard({ username }: { username: string }) {
  const [following, setFollowing] = useState(false);
  return (
    <div>
      <h3>{username}</h3>
      <button onClick={() => setFollowing(!following)}>
        {following ? "Following" : "Follow"}
      </button>
    </div>
  );
}
// Output: button label toggles between Follow and Following
```

> [!TIP]
> Use a concrete analogy plus a small code sample; it shows you understand the concept rather than memorized it.
<!-- visual:end -->

Here are detailed answers and real-time examples for the comprehensive list of React interview questions.

---

### **1. React Basics & Core Concepts**

#### **What is React, and what are its main features?**
**Answer:** React is an open-source JavaScript library created by Facebook for building user interfaces, specifically single-page applications. It allows developers to create large web applications that can update and render efficiently in response to data changes without reloading the page.
**Key Features:**
*   **Virtual DOM:** Improves performance by only updating the parts of the DOM that changed.
*   **Component-Based:** UI is broken down into reusable, isolated pieces.
*   **Unidirectional Data Flow:** Data flows downwards from parent to child, making debugging easier.
*   **JSX:** A syntax extension allowing HTML-like code in JavaScript.

#### **What is the Virtual DOM, and how does React use it to improve performance?**
**Answer:** The Virtual DOM (VDOM) is a lightweight JavaScript representation of the Real DOM. When state changes occur, React creates a new Virtual DOM tree and compares it (Diffing Algorithm) with the previous one. It calculates the minimum number of changes required and updates only those specific parts in the Real DOM (Reconciliation).
**Real-Time Example:** Imagine a seating chart for a stadium. Instead of erasing and redrawing the whole chart because one person changed seats (Real DOM), you update a digital copy (Virtual DOM), see the difference, and only update that single dot on the physical chart.

#### **What is the difference between a Functional Component and a Class Component?**
**Answer:**
*   **Functional Components:** Simple JavaScript functions that accept props and return JSX. They use Hooks (`useState`, `useEffect`) for state and lifecycle. They are easier to read and test.
*   **Class Components:** ES6 classes that extend `React.Component`. They use `render()` methods and have dedicated lifecycle methods (`componentDidMount`). They are older and slightly more verbose.
**Example:**
```javascript
// Functional
const Welcome = (props) => <h1>Hello, {props.name}</h1>;

// Class
class Welcome extends React.Component {
  render() { return <h1>Hello, {this.props.name}</h1>; }
}
```

#### **What are Props in React? How do they differ from State?**
**Answer:**
*   **Props (Properties):** Arguments passed into components. They are **read-only** and immutable. Data flows down from parent to child.
*   **State:** Data managed within a component. It is **mutable** (via `setState` or `useState`) and controlled by the component itself. Changes in state trigger a re-render.
**Real-Time Example:** A "UserCard" component.
*   **Props:** The `username` passed to the card (the parent tells the child who to display).
*   **State:** The "isFollowing" button status inside the card (the child manages its own interaction state).

#### **What is JSX? Can browsers read JSX directly?**
**Answer:** JSX (JavaScript XML) is a syntax extension that allows writing HTML-like structures in JavaScript files.
**No, browsers cannot read JSX directly.** It must be compiled (transpiled) into standard JavaScript (specifically `React.createElement()` calls) by tools like Babel before reaching the browser.

#### **Why do we need to return a single root element (or use Fragments) in a component?**
**Answer:** JSX is syntactic sugar for `React.createElement()`. A function can only return one value. If you try to return multiple elements, it looks like `return (div1, div2)`, which is invalid syntax. Returning a single parent `div` or `React.Fragment` wraps them into one unit.

#### **What is the difference between Controlled and Uncontrolled Components?**
**Answer:**
*   **Controlled:** React controls the form element's value. The component's state is the "single source of truth." (e.g., `<input value={state} onChange={handler} />`).
*   **Uncontrolled:** The DOM itself maintains the internal state. You use `Refs` to pull values when needed (e.g., `inputRef.current.value`).
**Real-Time Example:**
*   **Controlled:** A search bar where you type, and the list filters instantly. You need the value in state on every keystroke.
*   **Uncontrolled:** A simple file upload input or a form that submits via traditional methods where you only need the value upon button click.

#### **What are React Fragments, and why would you use them?**
**Answer:** Fragments (`<React.Fragment>` or `<>`) let you group a list of children without adding extra nodes to the DOM.
**Why:** Adding unnecessary parent `divs` can break CSS layouts (like Flexbox or Grid) or bloat the HTML structure.

#### **What is the purpose of key prop in lists?**
**Answer:** Keys help React identify which items have changed, are added, or are removed. They give elements a stable identity.
**Real-Time Example:** If you delete an item from the middle of a list, the key tells React that the specific "Item B" was removed, rather than "Item C" turning into "Item B". Without keys (or using index as keys), React might inefficiently re-render the whole list or lose input state.

#### **What are Refs in React? When should you use them?**
**Answer:** Refs (`useRef` or `React.createRef`) provide a way to access DOM nodes or React elements created in the render method directly.
**Use Cases:**
*   Managing focus, text selection, or media playback.
*   Triggering imperative animations.
*   Integrating with third-party DOM libraries (like D3.js).

#### **What is the difference between createElement and cloneElement?**
**Answer:**
*   `createElement`: Creates a new React element.
*   `cloneElement`: Used to clone an element and pass new props to it. Useful in advanced patterns like Compound Components where a parent wants to pass implicit props to children.

#### **How do you conditionally render components in React?**
**Answer:**
*   **Ternary Operator:** `{isLoggedIn ? <Dashboard /> : <Login />}`
*   **Logical && Operator:** `{isAdmin && <AdminPanel />}`
*   **Element Variables:** Store components in variables and render them based on logic.

#### **What is the difference between "declarative" and "imperative" programming?**
**Answer:**
*   **Declarative (React):** You describe *what* the UI should look like based on the state. "Show a blue button if `isPrimary` is true."
*   **Imperative (Vanilla JS):** You describe *how* to achieve it step-by-step. "Find the button element, remove class 'red', add class 'blue'."

---

### **2. React Hooks (Modern React)**

#### **What are React Hooks, and why were they introduced?**
**Answer:** Hooks are functions that let you "hook into" React state and lifecycle features from function components.
**Why:**
*   To use state in functional components without converting them to classes.
*   To reuse stateful logic between components (replacing HOCs and Render Props).
*   To group related logic (e.g., setup and cleanup) together rather than splitting them across lifecycle methods.

#### **Explain the rules of Hooks.**
**Answer:**
1.  **Only Call Hooks at the Top Level:** Not inside loops, conditions, or nested functions. This ensures hooks are called in the same order each render.
2.  **Only Call Hooks from React Functions:** Call them from React function components or custom hooks.

#### **useState: How does it work? How do you update state based on the previous state?**
**Answer:** `useState` returns a pair: the current state value and a function to update it.
**Updating based on previous state:** Pass a function to the setter. This ensures you are working with the latest state value.
**Example:**
```javascript
const [count, setCount] = useState(0);
// Correct way if new state depends on old state
setCount(prevCount => prevCount + 1);
```

#### **useEffect: What is its purpose? How do you handle cleanup (unmounting logic)?**
**Answer:** `useEffect` serves the same purpose as `componentDidMount`, `componentDidUpdate`, and `componentWillUnmount` combined. It runs side effects (data fetching, subscriptions) after the render.
**Cleanup:** Return a function from the `useEffect` callback.
**Example:**
```javascript
useEffect(() => {
  const subscription = props.source.subscribe();
  return () => {
    // Cleanup (equivalent to componentWillUnmount)
    subscription.unsubscribe();
  };
}, [props.source]);
```

#### **How do you replicate componentDidMount, componentDidUpdate, and componentWillUnmount using useEffect?**
**Answer:**
*   **componentDidMount:** `useEffect(() => { ... }, [])` (Empty dependency array).
*   **componentDidUpdate:** `useEffect(() => { ... }, [prop1, state1])` (Dependencies listed).
*   **componentWillUnmount:** The cleanup function returned inside `useEffect`.

#### **useContext: What is it, and how does it help avoid prop drilling?**
**Answer:** `useContext` accepts a context object (created by `createContext`) and returns the current context value for that context.
**Avoiding Prop Drilling:** Instead of passing data through every intermediate component in a tree, you wrap the tree in a `Provider` and consume the value directly in any child component using `useContext`.

#### **useReducer: When would you use useReducer instead of useState?**
**Answer:** Use `useReducer` when:
*   The state logic is complex (multiple sub-values).
*   The next state depends on the previous one.
*   You want to separate state logic from the rendering layer (testability).
**Real-Time Example:** A form with multiple fields and validation steps, or a complex shopping cart state.

#### **useMemo: What does it do? How does it differ from useCallback?**
**Answer:**
*   `useMemo` memoizes a **value** (a computed result). It re-calculates only when dependencies change.
*   `useCallback` memoizes a **function** definition.
**Example:** `useMemo` is used to filter a list of 10,000 items; it won't re-run the filter unless the list changes.

#### **useCallback: When should you use it? How does it relate to referential equality?**
**Answer:** Use `useCallback` when passing callbacks to optimized child components that rely on reference equality to prevent unnecessary re-renders (e.g., child wrapped in `React.memo`).
**Referential Equality:** In JavaScript, `function() {} !== function() {}`. Without `useCallback`, a new function instance is created on every render, causing `React.memo` children to think props have changed.

#### **useRef: How is it different from creating a variable inside the component body?**
**Answer:**
*   A normal variable inside the component body is re-initialized every time the component renders.
*   `useRef` persists the value across renders. Changing `useRef.current` does **not** cause a re-render.

#### **How do you create a Custom Hook? What is the difference between a Custom Hook and a regular utility function?**
**Answer:** A Custom Hook is a JavaScript function whose name starts with "use" and that may call other hooks.
**Difference:** A utility function is standard JS (e.g., a math helper). A Custom Hook can use React state/lifecycle features (like `useState` or `useEffect`).
**Example:** `useFetch(url)` returns `{ data, loading, error }` and handles the API call internally.

---

### **3. State Management & Data Flow**

#### **What is "Lifting State Up"?**
**Answer:** When several components need to reflect the same changing data, it is recommended to lift the shared state up to their closest common ancestor. The parent passes the state down via props.
**Real-Time Example:** A temperature calculator. One input is Celsius, the other is Fahrenheit. Both need to stay in sync. You lift the state (Celsius) to the parent Calculator component, which converts and passes values down to both inputs.

#### **What is Prop Drilling, and how can you avoid it?**
**Answer:** Prop Drilling is the process of passing data from a parent component through multiple layers of intermediate components to reach a deeply nested child that needs it.
**Avoid:** Use **Context API** or state management libraries (Redux, Zustand) to access global state directly where needed.

#### **Explain the Context API. When should you use it vs. a third-party library like Redux?**
**Answer:** Context API allows you to share values (theme, user, locale) across the tree without prop drilling.
**Use Context when:** The data is global but low-frequency updates (e.g., Theme, Auth User).
**Use Redux when:** The state is complex, updated frequently, and requires strict structure, middleware, or time-travel debugging capabilities.

#### **What is Redux? Explain the concepts of Store, Actions, and Reducers.**
**Answer:**
*   **Store:** The single object that holds the entire application state.
*   **Actions:** Plain JavaScript objects that describe *what happened* (must have a `type` property).
*   **Reducers:** Pure functions that take the previous state and an action, and return the next state.

#### **What is Redux Thunk or Redux Saga? Why do we need middleware in Redux?**
**Answer:** By default, Redux is synchronous. Middleware like **Thunk** or **Saga** allows you to write async logic (API calls) that interacts with the store.
*   **Thunk:** Allows you to return a function instead of an action object.
*   **Saga:** Uses ES6 generators for complex async flows.

#### **How do you handle asynchronous actions in React?**
**Answer:**
1.  **Inside `useEffect`:** Standard for simple component-level fetching.
2.  **Custom Hooks:** Encapsulate the logic.
3.  **State Management Middleware:** Redux Thunk/Saga for global app state.

---

### **4. React Lifecycle (Class Components & Equivalents)**

#### **What are the different phases of the React lifecycle?**
**Answer:**
1.  **Mounting:** Putting elements into the DOM.
2.  **Updating:** Updating props or state.
3.  **Unmounting:** Removing elements from the DOM.
4.  **Error Handling:** Catching errors during rendering.

#### **What happens during the Mounting phase?**
**Answer:** Constructor -> `getDerivedStateFromProps` -> `render` -> `componentDidMount` (good for API calls).

#### **What happens during the Updating phase?**
**Answer:** New Props/State -> `getDerivedStateFromProps` -> `shouldComponentUpdate` -> `render` -> `getSnapshotBeforeUpdate` -> `componentDidUpdate`.

#### **What happens during the Unmounting phase?**
**Answer:** `componentWillUnmount` (cleanup, cancel requests, remove listeners).

#### **Why is componentWillMount deprecated?**
**Answer:** It was often misused for fetching data. Since it runs before render, asynchronous operations wouldn't finish before the initial render anyway. Also, it could be called multiple times in some versions of React, leading to bugs.

---

### **5. Performance Optimization**

#### **What is React Memoization?**
**Answer:** An optimization technique to cache results of expensive function calls or component renders and return the cached result when the same inputs occur again.

#### **How does React.memo work? When would you use it?**
**Answer:** `React.memo` is a Higher-Order Component. If your component renders the same result given the same props, wrap it in `React.memo`. It will skip re-rendering the component if props haven't changed.
**Use Case:** A pure functional child component that renders often but receives complex object props.

#### **What is Code Splitting? How do you implement it in React?**
**Answer:** Code Splitting allows you to split your code into various bundles which can then be loaded on demand or in parallel.
**Implementation:** Use `React.lazy` and `Suspense`.
```javascript
const OtherComponent = React.lazy(() => import('./OtherComponent'));

function MyComponent() {
  return (
    <React.Suspense fallback={<div>Loading...</div>}>
      <OtherComponent />
    </React.Suspense>
  );
}
```

#### **How would you optimize a React application that is rendering large lists of data?**
**Answer:** Use **Windowing** or **Virtualization** (e.g., libraries like `react-window` or `react-virtualized`). They only render the items currently visible in the viewport, reducing the number of DOM nodes created.

#### **Why is it important to use unique keys instead of the array index as keys in lists?**
**Answer:** Using the index as a key can negatively impact performance and cause issues with component state. If an item is inserted in the middle, the indexes change. React might confuse the new item with the old item (because they have the same key/index), leading to incorrect rendering or loss of state (like input values).

---

### **6. React Router**

#### **What is the difference between BrowserRouter and HashRouter?**
**Answer:**
*   **BrowserRouter:** Uses the HTML5 history API (pushState, replaceState) to keep UI in sync with the URL. Looks cleaner (`/home`).
*   **HashRouter:** Uses URL hash (`#`). Useful for legacy servers that don't support history API (`/#/home`).

#### **What is the difference between Link and NavLink?**
**Answer:** Both navigate without page reload. `NavLink` is a special version of `Link` that adds styling attributes (like `activeClassName` or `activeStyle`) when the current URL matches its `to` prop. Useful for navigation menus.

#### **How do you implement Protected Routes?**
**Answer:** Create a wrapper component that checks for authentication. If authenticated, render the child component (outlet/route). If not, redirect to the login page.
**Example:**
```javascript
function PrivateRoute({ children }) {
  const auth = useAuth();
  return auth ? children : <Navigate to="/login" />;
}
```

---

### **7. Advanced React Concepts**

#### **What are Higher-Order Components (HOCs)?**
**Answer:** An HOC is a function that takes a component and returns a new enhanced component. It's a pattern for reusing component logic.
**Example:** `withAuth(ProfileComponent)` adds authentication check logic to the profile.

#### **What is the "Render Props" pattern?**
**Answer:** A technique where a component receives a function as a prop (usually called `render`) that returns a React element. The component uses this function to know what to render, allowing shared logic to be separated from the UI.

#### **What are Error Boundaries?**
**Answer:** React components that catch JavaScript errors anywhere in their child component tree, log those errors, and display a fallback UI instead of crashing the whole app. They are implemented using Class Components with `static getDerivedStateFromError()` or `componentDidCatch()`.

#### **What are Portals?**
**Answer:** Portals provide a way to render children into a DOM node that exists outside the DOM hierarchy of the parent component.
**Use Case:** Modals, Tooltips, or Dropdowns that need to visually break out of a `overflow: hidden` container.

#### **What is the Strict Mode in React?**
**Answer:** `StrictMode` is a tool for highlighting potential problems in an application. It activates additional checks and warnings for its descendants (like identifying unsafe lifecycles). It runs components twice in development to detect side effects but has no impact on production builds.

#### **What is the difference between "Server-Side Rendering" (SSR) and "Client-Side Rendering" (CSR)?**
**Answer:**
*   **CSR:** Browser downloads a minimal HTML file and JavaScript, then renders the UI in the browser. (Faster subsequent loads, slower initial load, SEO harder).
*   **SSR:** Server generates the full HTML for a page on each request. (Slower server response, faster initial paint, better SEO). Frameworks like Next.js use SSR.

#### **What is Hydration in React?**
**Answer:** Hydration is the process of attaching event listeners to the HTML markup that was rendered by the server (SSR). React "hydrates" the static HTML to make it interactive.

#### **What is the difference between Synthetic Events and Native Events?**
**Answer:**
*   **Native Events:** Browser-native events.
*   **Synthetic Events:** Cross-browser wrappers around the browser's native event. They have the same interface regardless of the browser, ensuring consistency. React passes these to your handlers.

---

### **8. Testing**

#### **What tools do you use for testing React applications?**
**Answer:** **Jest** (Test runner/assertions), **React Testing Library** (DOM testing utilities), **Cypress** (End-to-end testing).

#### **What is the difference between fireEvent and userEvent?**
**Answer:** `fireEvent` dispatches a DOM event immediately. `userEvent` simulates the full interaction (like focusing before clicking, typing character by character). `userEvent` is preferred as it more closely resembles real user behavior.

#### **What is Snapshot Testing?**
**Answer:** Snapshot tests compare the rendered output of a component to a stored "snapshot" file. If the output changes, the test fails. It helps catch unintended UI changes.

---

### **9. Scenario-Based / Practical Questions**

#### **State Sync: You have two sibling components that need to share data. How do you implement this?**
**Answer:** You lift the state up to their mutual parent component. The parent holds the state and passes it down as props to both siblings, along with a callback function to update the state.

#### **Memory Leak: You make an API call in useEffect, but the user navigates away before it finishes. How do you prevent memory leaks?**
**Answer:** Use a cleanup function or a boolean flag.
**Example:**
```javascript
useEffect(() => {
  let isMounted = true;
  fetchData().then(data => {
    if (isMounted) setData(data);
  });
  return () => { isMounted = false; }; // Cleanup
}, []);
```

#### **Performance: A parent component re-renders, causing all children to re-render unnecessarily. How do you fix this?**
**Answer:**
1.  Wrap the child component in `React.memo`.
2.  Ensure props passed to the child are referentially stable (use `useCallback` for functions, `useMemo` for objects).

#### **Deep Update: How do you update a deeply nested property in the state efficiently?**
**Answer:** Use the spread operator carefully or use a library like **Immer** (via `useImmer` hook) which allows you to write "mutative" syntax while producing immutable state updates.

---

### **10. Comparison & Miscellaneous**

#### **React vs. Angular vs. Vue.**
**Answer:**
*   **React:** Library (not framework). Focuses only on UI. Uses Virtual DOM. Flexible, large ecosystem.
*   **Angular:** Full Framework. Uses Real DOM (change detection). Opinionated structure (MVC), built-in routing/http. Uses TypeScript heavily.
*   **Vue:** Progressive Framework. Hybrid of React and Angular. Easy to learn. Uses Virtual DOM.

#### **How do you handle SEO in React applications?**
**Answer:** Since standard React is Client-Side Rendered (hard for bots to scrape), use **Server-Side Rendering** (Next.js) or **Static Site Generation** (Gatsby) to pre-render HTML for search engines.

#### **What are Pure Components?**
**Answer:** `React.PureComponent` is similar to `React.Component`, but it automatically implements `shouldComponentUpdate()` with a shallow prop and state comparison. If props/state haven't changed, it skips the re-render.

<!-- examples:start -->
## More examples & practice

The answers in this note are explained in words with a few short snippets. These six examples give a working, code-backed answer for questions that have none: `cloneElement`, lifting state up, Redux basics, `NavLink`, hydration and `fireEvent` vs `userEvent`.

### Example 1 — "createElement vs cloneElement" with a RadioGroup
The note says `cloneElement` helps parents pass implicit props to children. A `RadioGroup` can inject `name`, `checked` and `onChange` into each `Radio` so the user does not repeat them.
```tsx
import { Children, cloneElement, isValidElement, ReactElement, useState } from "react";

type RadioProps = { value: string; label: string; name?: string; checked?: boolean; onChange?: (v: string) => void };

function Radio({ value, label, name, checked, onChange }: RadioProps) {
  return (
    <label>
      <input type="radio" name={name} checked={checked} onChange={() => onChange?.(value)} />
      {label}
    </label>
  );
}

function RadioGroup({ name, children }: { name: string; children: ReactElement<RadioProps>[] }) {
  const [selected, setSelected] = useState("");

  return (
    <fieldset>
      {Children.map(children, child =>
        isValidElement<RadioProps>(child)
          ? cloneElement(child, { name, checked: child.props.value === selected, onChange: setSelected })
          : child
      )}
    </fieldset>
  );
}

export const Demo = () => (
  <RadioGroup name="size">
    <Radio value="s" label="Small" />
    <Radio value="m" label="Medium" />
  </RadioGroup>
);
```
> [!TIP]
> `cloneElement` is rarely needed in new code. Context-based compound components are usually clearer, but interviewers still ask about it.

**Why it matters:** `createElement` builds a new element from scratch, `cloneElement` copies an existing element and overrides some props.

### Example 2 — "Lifting state up": the temperature calculator
The note names this scenario. Two inputs stay in sync because the parent owns one value (Celsius) and passes it down.
```tsx
import { useState } from "react";

const toF = (c: number) => (c * 9) / 5 + 32;
const toC = (f: number) => ((f - 32) * 5) / 9;

type Props = { label: string; value: string; onChange: (v: string) => void };

function TemperatureInput({ label, value, onChange }: Props) {
  return (
    <label>
      {label}: <input value={value} onChange={e => onChange(e.target.value)} />
    </label>
  );
}

export function Calculator() {
  // Single source of truth, stored as the text the user last typed
  const [state, setState] = useState({ scale: "c" as "c" | "f", text: "" });

  const num = parseFloat(state.text);
  const celsius = state.scale === "c" ? state.text : Number.isNaN(num) ? "" : String(+toC(num).toFixed(1));
  const fahrenheit = state.scale === "f" ? state.text : Number.isNaN(num) ? "" : String(+toF(num).toFixed(1));

  return (
    <>
      <TemperatureInput label="Celsius" value={celsius} onChange={text => setState({ scale: "c", text })} />
      <TemperatureInput label="Fahrenheit" value={fahrenheit} onChange={text => setState({ scale: "f", text })} />
    </>
  );
}
```
```text
Type 100 in Celsius    -> Fahrenheit shows 212
Type 32 in Fahrenheit  -> Celsius shows 0
```
**Why it matters:** the second input is derived from the first, never copied into its own state, so they cannot drift apart.

### Example 3 — "Store, Actions, Reducers" in plain code
The note defines the three Redux terms. This runs without any React so you can see the data flow.
```ts
import { configureStore } from "@reduxjs/toolkit";

type State = { count: number };
type Action = { type: "increment" } | { type: "add"; payload: number } | { type: "reset" };

// Reducer: a pure function (state, action) => new state
function counterReducer(state: State = { count: 0 }, action: Action): State {
  switch (action.type) {
    case "increment": return { count: state.count + 1 };
    case "add":       return { count: state.count + action.payload };
    case "reset":     return { count: 0 };
    default:          return state;
  }
}

const store = configureStore({ reducer: counterReducer });

store.subscribe(() => console.log("state:", store.getState()));

store.dispatch({ type: "increment" });          // actions are plain objects
store.dispatch({ type: "add", payload: 5 });
store.dispatch({ type: "reset" });
```
```text
state: { count: 1 }
state: { count: 6 }
state: { count: 0 }
```
**Why it matters:** because reducers are pure, the same list of actions always gives the same state, which is what makes time-travel debugging possible.

### Example 4 — "Link vs NavLink" with an active style
Both navigate without a page reload. `NavLink` also knows whether its route is active. In React Router v6 you give `className` a function.
```tsx
import { BrowserRouter, NavLink, Route, Routes } from "react-router-dom";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? "nav-link active" : "nav-link";

export function App() {
  return (
    <BrowserRouter>
      <nav>
        {/* "end" stops "/" from being active on every page */}
        <NavLink to="/" end className={linkClass}>Home</NavLink>
        <NavLink to="/orders" className={linkClass}>Orders</NavLink>
        <NavLink
          to="/profile"
          style={({ isActive }) => ({ fontWeight: isActive ? "bold" : "normal" })}
        >
          Profile
        </NavLink>
      </nav>
      <Routes>
        <Route path="/" element={<h1>Home</h1>} />
        <Route path="/orders" element={<h1>Orders</h1>} />
        <Route path="/profile" element={<h1>Profile</h1>} />
      </Routes>
    </BrowserRouter>
  );
}
```
```text
URL /orders  ->  <a class="nav-link active" aria-current="page" href="/orders">
```
**Why it matters:** the note mentions `activeClassName`, which is the v5 API. In v6 and v7 use the `isActive` function and the automatic `active` class.

### Example 5 — "What is hydration?" server render then hydrateRoot
The server sends ready-made HTML (fast first paint, good SEO). The browser then attaches event handlers to that HTML instead of rebuilding it.
```tsx
// App.tsx (shared by server and client)
import { useState } from "react";
export function App() {
  const [n, setN] = useState(0);
  return <button onClick={() => setN(n + 1)}>Clicked {n} times</button>;
}
```
```tsx
// server.tsx (Node, e.g. with Express)
import express from "express";
import { renderToString } from "react-dom/server";
import { App } from "./App";

const app = express();
app.use("/static", express.static("dist"));
app.get("/", (_req, res) => {
  const html = renderToString(<App />);
  res.send(`<!doctype html><div id="root">${html}</div><script type="module" src="/static/client.js"></script>`);
});
app.listen(3000);
```
```tsx
// client.tsx
import { hydrateRoot } from "react-dom/client";
import { App } from "./App";

// Reuses the server HTML and only attaches listeners
hydrateRoot(document.getElementById("root")!, <App />);
```
> [!WARNING]
> The first client render must produce the same markup as the server. Using `Date.now()` or `Math.random()` while rendering causes a hydration mismatch warning.

**Why it matters:** hydration is what turns static server HTML into an interactive app.

### Example 6 — "fireEvent vs userEvent" shows a real difference
A click by a real user also moves focus to the input first. `fireEvent.click` skips that, so a test can pass or fail for the wrong reason.
```tsx
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";

function Field() {
  const [focused, setFocused] = useState(false);
  return (
    <>
      <input aria-label="Name" onFocus={() => setFocused(true)} />
      {focused && <p>Editing</p>}
    </>
  );
}

test("fireEvent.click does not focus", () => {
  render(<Field />);
  fireEvent.click(screen.getByLabelText("Name"));
  expect(screen.queryByText("Editing")).not.toBeInTheDocument();
});

test("userEvent.click focuses like a real user", async () => {
  const user = userEvent.setup();
  render(<Field />);
  await user.click(screen.getByLabelText("Name"));
  expect(screen.getByText("Editing")).toBeInTheDocument();
});
```
**Why it matters:** this is the practical reason the note says `userEvent` is preferred: it fires the whole chain of events (pointer, focus, click, input).

### Practice
1. In Example 1, what does `child.props.value === selected` decide?
   **Answer:** It sets `checked` for each radio, so only the radio whose value equals the selected value is checked.
2. Add a `"decrement"` action to the reducer in Example 3 so the count never goes below 0.
   **Answer:** add `| { type: "decrement" }` to `Action` and `case "decrement": return { count: Math.max(0, state.count - 1) };`
3. In `hydrateRoot`, what happens if the server renders `Clicked 0 times` but the client renders `Clicked 1 times`?
   **Answer:** React logs a hydration mismatch warning (and may re-render that part on the client). Render the same output on both sides and move random or time-based values into `useEffect`.
<!-- examples:end -->
