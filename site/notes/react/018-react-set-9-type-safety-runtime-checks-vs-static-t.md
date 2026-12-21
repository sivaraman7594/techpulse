<!-- part: Sets 2–9 — Core Patterns, Basic vs Advanced -->
# React Interview Set 9 — TypeScript, AbortController, SVG & Headless UI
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

<!-- examples:start -->
## More examples & practice

These examples cover the limit of static typing (API data), a reusable abortable fetch hook, a typed SVG icon component, and the current Headless UI v2 API.

### Example 1 — TypeScript cannot check data that arrives at runtime
Types are erased when the code is compiled. A prop type protects component usage, but a JSON response can still be wrong. Zod checks the data once at the boundary and gives you the TypeScript type for free.
```ts
import { z } from "zod";

const UserSchema = z.object({
  name: z.string(),
  age: z.number().int().nonnegative(),
});
export type User = z.infer<typeof UserSchema>;   // { name: string; age: number }

export async function getUser(id: number): Promise<User> {
  const res = await fetch(`/api/users/${id}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json: unknown = await res.json();         // unknown, not any
  return UserSchema.parse(json);                  // throws if the API sends age as "42"
}
```
```text
API returns { "name": "Asha", "age": "42" }
-> ZodError: age - Expected number, received string
```
**Why it matters:** the bug is reported at the network boundary with a clear message, not as a strange `NaN` on screen later.

### Example 2 — A reusable fetch hook that avoids stale responses
The note aborts inside one effect. Here the same idea becomes a typed hook that also handles HTTP errors, which `fetch` does not reject on its own.
```tsx
import { useEffect, useState } from "react";

type FetchState<T> =
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; error: Error };

export function useFetchJson<T>(url: string): FetchState<T> {
  const [state, setState] = useState<FetchState<T>>({ status: "loading" });

  useEffect(() => {
    const ctrl = new AbortController();
    setState({ status: "loading" });

    fetch(url, { signal: ctrl.signal })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);   // 404 and 500 do not reject by themselves
        return res.json() as Promise<T>;
      })
      .then(data => setState({ status: "success", data }))
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return; // expected
        setState({ status: "error", error: e instanceof Error ? e : new Error(String(e)) });
      });

    return () => ctrl.abort();          // runs on unmount and before the next effect
  }, [url]);

  return state;
}
```
```text
url changes from /api/users/1 to /api/users/2 quickly
-> request 1 is cancelled, its AbortError is ignored, only user 2 is ever shown
```
> [!TIP]
> In React 18/19 development, StrictMode runs effects twice (mount, cleanup, mount). The abort in cleanup is exactly what makes this safe. An `isMounted` flag does not cancel anything.

**Why it matters:** the `status` union means the component cannot read `data` while loading.

### Example 3 — A typed SVG icon component
An inline SVG can take size, color and accessibility props, and it inherits color from the text through `currentColor`.
```tsx
import type { SVGProps } from "react";

interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number;
  title?: string;     // when given, the icon is announced by screen readers
}

export function CloseIcon({ size = 20, title, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      {...rest}
    >
      {title && <title>{title}</title>}
      <path d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

// <button className="text-gray-500 hover:text-red-500" aria-label="Close"><CloseIcon /></button>
```
With Vite you can skip hand-copying SVG code by using the SVGR plugin:
```ts
// vite.config.ts
import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [react(), svgr()] });

// In a component:  import CloseIcon from "./close.svg?react";
```
**Why it matters:** one icon file serves every color and size, and decorative icons are hidden from screen readers.

### Example 4 — A dropdown with Headless UI v2
The note uses the v1 style (`Menu.Button`, render-prop `active`). Version 2 uses named components and a `data-focus` attribute. You still write all the styles.
```tsx
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";

export function AccountMenu() {
  return (
    <Menu>
      <MenuButton className="rounded bg-blue-500 px-4 py-2 text-white">
        Options
      </MenuButton>

      <MenuItems
        anchor="bottom start"
        className="w-56 rounded-md bg-white shadow-lg [--anchor-gap:8px]"
      >
        <MenuItem>
          <button className="block w-full px-4 py-2 text-left data-[focus]:bg-blue-100">
            Account settings
          </button>
        </MenuItem>
        <MenuItem>
          <button className="block w-full px-4 py-2 text-left data-[focus]:bg-blue-100">
            Sign out
          </button>
        </MenuItem>
      </MenuItems>
    </Menu>
  );
}
```
```text
Keyboard: Enter/Space opens the menu, Arrow keys move focus, Escape closes it
          and returns focus to the button. None of this code is written by you.
```
**Why it matters:** the hard parts (focus management, ARIA roles, keyboard handling) come from the library, and the look is yours.

### Practice
1. Make the request in Example 2 also stop after 5 seconds, in addition to unmount.
   **Answer:** combine signals:
   ```ts
   const signal = AbortSignal.any([ctrl.signal, AbortSignal.timeout(5000)]);
   fetch(url, { signal })
   ```
   A timeout rejects with a `TimeoutError`, so it appears as an error state (only `AbortError` is ignored).
2. A prop is typed `age: number`, but the API sends `"42"`. Does TypeScript catch it? What does?
   **Answer:** no, because the data is only typed by a cast like `as User`. Validate at runtime (Zod `parse`) to catch it.
<!-- examples:end -->
