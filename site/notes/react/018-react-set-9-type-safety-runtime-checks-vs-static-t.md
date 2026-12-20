<!-- part: Interview Q&A -->
# React set 9 - Type Safety: Runtime Checks vs. Static Typing (TypeScript), Async Safety: "Is Mounted" Checks…
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Four topics: TypeScript instead of runtime prop checks, AbortController for safe async effects, SVGs as components, and headless UI libraries. Catch errors at compile time and cancel work you no longer need.

```mermaid
sequenceDiagram
    participant C as Component
    participant F as fetch
    C->>F: start request with signal
    C->>C: unmount or deps change
    C->>F: controller.abort()
    F-->>C: AbortError (ignore)
```

### Key points
- **Static typing** - TypeScript props catch wrong usage before runtime.
- **PropTypes** - runtime-only checks and no longer the recommended approach.
- **Is-mounted flags** - an anti-pattern for guarding setState after unmount.
- **AbortController** - cancels the request itself, saving bandwidth and avoiding races.
- **SVG components** - inline SVG can be styled with CSS and props.
- **Headless UI** - libraries give behavior and accessibility, you supply the styles.

### Quick example
```tsx
import { useEffect, useState } from "react";

function User({ id }: { id: number }) {
  const [name, setName] = useState("");
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/users/${id}`, { signal: ctrl.signal })
      .then(r => r.json())
      .then(u => setName(u.name))
      .catch(e => { if (e.name !== "AbortError") throw e; });
    return () => ctrl.abort();
  }, [id]);
  return <p>{name}</p>;
}
// Output: fast id changes never show a stale user from an earlier request
```

> [!TIP]
> Mention race conditions: abort the old request so a slow earlier response cannot overwrite a newer one.
<!-- visual:end -->

Here are four more advanced comparisons focusing on type safety, asynchronous safety, asset management, and modern UI library architecture.

---

### **29. Type Safety: Runtime Checks vs. Static Typing (TypeScript)**

**Basic (PropTypes):**
You define prop types using a library (`prop-types`). This checks the data *after* the code runs in the browser. If you pass a string instead of a number, the app might crash before the warning appears in the console.

**Advanced (TypeScript):**
You define types before the code runs. The editor (IDE) tells you immediately if you are passing the wrong data type. It acts as "living documentation."

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Checking Time** | Runtime (When user opens app) | Compile-time (While you write code) |
| **Feedback** | Console warnings (Ignored by users) | Red lines in editor |
| **Refactoring** | Scary (Easy to break things) | Safe (IDE updates all references) |

**Simplification Code:**

```jsx
// --- BASIC: PropTypes (Reactive) ---
import PropTypes from 'prop-types';

const UserProfile = ({ user }) => {
  // If user.age is a string, this displays incorrectly, but no error caught until runtime
  return <div>Age: {user.age}</div>;
};

UserProfile.propTypes = {
  user: PropTypes.shape({
    name: PropTypes.string.isRequired,
    age: PropTypes.number.isRequired
  }).isRequired
};

// --- ADVANCED: TypeScript (Proactive) ---
interface User {
  name: string;
  age: number;
}

// If you try to pass a string for age, the CODE won't compile/run.
// You see the error instantly in your editor.
const UserProfile = ({ user }: { user: User }) => {
  return <div>Age: {user.age}</div>;
};
```
**Why it simplifies:** It removes the anxiety of "Did I pass the right props?" You get autocomplete for all your data fields, meaning you don't have to memorize the API response structure.

---

### **30. Async Safety: "Is Mounted" Checks vs. AbortController**

**Basic (Boolean Flag):**
You fetch data in `useEffect`. If the user navigates away before the fetch finishes, you try to set state on an unmounted component, causing a memory leak warning. Beginners fix this with a messy `isMounted` variable.

**Advanced (AbortController):**
You use the native browser API to cancel the fetch request entirely when the component unmounts. No request means no response, meaning no memory leak.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Method** | `let isMounted = true` | `controller.abort()` |
| **Efficiency** | Request finishes in background (Wasted) | Request cancelled immediately |
| **Code Clarity** | Nested `if (isMounted)` checks | Clean cleanup function |

**Simplification Code:**

```jsx
// --- BASIC: isMounted Flag (Messy) ---
useEffect(() => {
  let isMounted = true;

  fetch('/api/data')
    .then(res => res.json())
    .then(data => {
      // Must check every time we set state
      if (isMounted) {
        setData(data);
      }
    });

  return () => {
    isMounted = false;
  };
}, []);

// --- ADVANCED: AbortController (Native & Clean) ---
useEffect(() => {
  const controller = new AbortController();

  fetch('/api/data', { signal: controller.signal })
    .then(res => res.json())
    .then(data => setData(data))
    .catch(err => {
      // Abort errors are harmless and expected
      if (err.name !== 'AbortError') throw err;
    });

  return () => {
    // Cancels the actual network request
    controller.abort();
  };
}, []);
```
**Why it simplifies:** You stop managing boolean flags manually. You leverage the browser's native capabilities to handle the cancellation, resulting in cleaner code and saved bandwidth.

---

### **31. Asset Management: Static Files vs. SVG Components**

**Basic (Image Tags):**
You export an SVG from Figma, put it in a folder, and load it via `<img src="icon.svg" />`. You cannot change the color or size via CSS because it's treated as a static image file.

**Advanced (SVG as Components):**
You import the SVG directly as a React component. You can then style it using CSS props (change color on hover, animate it, etc.).

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Styling** | Static (Cannot change color via CSS) | Dynamic (Accepts `color`/`fill`) |
| **Load Time** | Extra HTTP request (unless inline) | Bundled into JS (Instant) |
| **Control** | `width/height` attrs only | Full CSS access |

**Simplification Code:**

```jsx
// --- BASIC: Static Image (Rigid) ---
// Icon is locked to the colors inside the file
const CloseButton = () => {
  return (
    <button>
      <img src="/close-icon.svg" width="20" height="20" />
    </button>
  );
};

// --- ADVANCED: SVG Component (Flexible) ---
// Using Vite/Webpack plugin or manually copying SVG code
const CloseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
    <path d="M6 18L18 6M6 6l12 12" />
  </svg>
);

const CloseButton = () => {
  return (
    <button className="text-gray-500 hover:text-red-500">
      {/* Icon inherits color from CSS 'currentColor' */}
      <CloseIcon />
    </button>
  );
};
```
**Why it simplifies:** You treat icons like text. You don't need 5 versions of the same icon (black.svg, white.svg, blue.svg). You just change the CSS color.

---

### **32. UI Library Strategy: Monolithic vs. Headless UI**

**Basic (Monolithic Libraries):**
You use a library like Material UI or Bootstrap. They give you complete components (Button, Datepicker). However, customizing the look to match your specific brand design is incredibly difficult (fighting `!important` CSS overrides).

**Advanced (Headless UI):**
You use libraries like Radix UI, Headless UI, or React Aria. They provide *only* the logic (accessibility, open/close state, keyboard interaction) and *zero* styles. You write the CSS, giving you total design control.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Look & Feel** | "Generic App" look | Fully custom branded look |
| **Logic** | Often locked to specific behavior | Logic is exposed and flexible |
| **Bundle Size** | Heavy (Loads styles you don't use) | Light (Only logic) |

**Simplification Code:**

```jsx
// --- BASIC: Monolithic (Fighting Styles) ---
import { Button } from 'heavy-ui-library';

const CustomButton = () => {
  return (
    <Button 
      variant="outlined" 
      // Trying to override their styles is painful
      style={{ borderRadius: '0', backgroundColor: 'purple !important' }} 
    >
      Submit
    </Button>
  );
};

// --- ADVANCED: Headless (Total Control) ---
// Logic comes from library, Styles come from you
import { Menu } from '@headlessui/react';

const Dropdown = () => (
  <Menu>
    <Menu.Button className="px-4 py-2 bg-blue-500 text-white rounded">
      Options
    </Menu.Button>
    
    {/* Menu.Items handles positioning and accessibility automatically */}
    <Menu.Items className="absolute mt-2 w-56 bg-white shadow-lg rounded-md">
      <Menu.Item>
        {({ active }) => (
          // You control the classes. 'active' state is provided by library
          <a className={`${active && 'bg-blue-100'} block px-4 py-2`}>
            Account Settings
          </a>
        )}
      </Menu.Item>
    </Menu.Items>
  </Menu>
);
```
**Why it simplifies:** You stop fighting the library. You get the complex logic (accessibility, interaction) for free without sacrificing your design vision. This is the dominant pattern in modern professional frontend development.
