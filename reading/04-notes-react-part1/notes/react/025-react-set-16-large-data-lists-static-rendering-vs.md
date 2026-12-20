<!-- part: Interview Q&A -->
# React set 16 - Large Data Lists: Static Rendering vs. Virtualization, Dynamic Theming: Inline Styles vs. CS…
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Four topics: virtualizing large lists, theming with CSS variables, memoized computed data, and optimized image components. Render and compute only what is needed right now.

```mermaid
flowchart TD
    A["5000 items in memory"] --> B["Virtualizer"]
    B --> C["Visible window (about 10 rows)"]
    C --> D["DOM nodes"]
    E["User scrolls"] --> B
```

### Key points
- **Virtualization** - only visible rows exist in the DOM (react-window, TanStack Virtual).
- **Benefit** - far fewer nodes, less memory and smoother scrolling.
- **CSS variables** - switch themes by changing variables, avoiding re-renders from inline styles.
- **useMemo / selectors** - cache expensive derived data until inputs change.
- **Image components** - lazy loading, responsive sizes and modern formats.
- **Layout shift** - set width and height so images do not jump the page.

### Quick example
```tsx
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";

function BigList({ items }: { items: string[] }) {
  const parent = useRef<HTMLDivElement>(null);
  const v = useVirtualizer({ count: items.length, getScrollElement: () => parent.current, estimateSize: () => 32 });
  return (
    <div ref={parent} style={{ height: 400, overflow: "auto" }}>
      <div style={{ height: v.getTotalSize(), position: "relative" }}>
        {v.getVirtualItems().map(r => (
          <div key={r.key} style={{ position: "absolute", top: 0, transform: `translateY(${r.start}px)` }}>
            {items[r.index]}
          </div>
        ))}
      </div>
    </div>
  );
}
// Output: only about a dozen rows exist in the DOM even for 5000 items
```

> [!TIP]
> Mention pagination and server-side filtering as alternatives; virtualization fixes rendering, not data transfer.
<!-- visual:end -->

Here are four more advanced comparisons focusing on **List Performance, Dynamic Styling, Computed Data, and Modern Image Handling**.

---

### **57. Large Data Lists: Static Rendering vs. Virtualization**

**Basic (Mapping All Items):**
You have a list of 5,000 chat messages or log entries. You use `.map()` to render all of them into the DOM. The browser creates 5,000 DOM nodes, causing the page to lag, scroll to stutter, and memory usage to spike.

**Advanced (Windowing / Virtualization):**
You use a library (like `react-window` or `tanstack-virtual`) that only renders the 10 items currently visible on the screen. As the user scrolls, it recycles the DOM nodes and swaps in new data.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **DOM Nodes** | 5,000 (Heavy) | ~10 (Lightweight) |
| **Memory Usage** | High | Low |
| **Scroll Performance** | Laggy | Buttery smooth (60fps) |

**Simplification Code:**

```jsx
// --- BASIC: Render Everything (Crashes Browser) ---
const LargeList = ({ items }) => {
  return (
    <div>
      {items.map(item => (
        <div key={item.id} style={{ height: 50 }}>
          {item.name}
        </div>
      ))}
    </div>
  );
};

// --- ADVANCED: Virtualization (Efficient) ---
import { FixedSizeList } from 'react-window';

const LargeList = ({ items }) => {
  // Row renderer defines how to render a single row
  const Row = ({ index, style }) => (
    <div style={style}> {/* style handles absolute positioning */}
      {items[index].name}
    </div>
  );

  return (
    <FixedSizeList
      height={500} // Height of the visible window
      itemCount={items.length}
      itemSize={50} // Height of a single row
      width="100%"
    >
      {Row}
    </FixedSizeList>
  );
};
```
**Why it simplifies:** You can render massive datasets that would otherwise crash the browser. The complexity of calculating scroll position and visibility is handled by the library.

---

### **58. Dynamic Theming: Inline Styles vs. CSS Variables**

**Basic (Conditional Style Objects):**
You toggle themes by passing JavaScript objects to the `style` prop or using class toggles for every element. This limits you to the properties you explicitly define in JS and breaks the "Cascading" nature of CSS.

**Advanced (CSS Custom Properties):**
You define theme colors as CSS Variables (`--primary-color`) on a root element (like `<body>`). React simply updates the variable values, and the entire CSS stylesheet instantly reacts to the change.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Scope** | Component-level | Global (Automatic propagation) |
| **Performance** | React re-renders components to change styles | No re-render, CSS handles the update |
| **CSS Integration** | Poor (Styles trapped in JS) | Excellent (Styles stay in .css files) |

**Simplification Code:**

```jsx
// --- BASIC: Inline Styles (Re-renders) ---
const ThemedButton = ({ theme }) => {
  // Changing theme requires React to process this style object
  const style = {
    background: theme === 'dark' ? 'black' : 'white',
    color: theme === 'dark' ? 'white' : 'black'
  };
  return <button style={style}>Click Me</button>;
};

// --- ADVANCED: CSS Variables (Instant) ---
// App.js
const App = () => {
  const [theme, setTheme] = useState('light');

  useEffect(() => {
    // Update the root variable, CSS does the rest
    document.documentElement.style.setProperty('--bg-color', 
      theme === 'dark' ? '#000' : '#fff'
    );
  }, [theme]);

  return <ThemedButton />; // Button doesn't need props!
};

// styles.css
button {
  background: var(--bg-color); /* Automatically updates */
}
```
**Why it simplifies:** You stop passing theme props down the component tree. You also decouple the styling logic from the component logic—your CSS files can handle the visual variations.

---

### **59. Computed Data: Inline Calculation vs. Memoized Selectors**

**Basic (Inline Filter/Sort):**
You filter or sort a list directly inside the render function or `useEffect`. If the list is large, this calculation runs on *every* single render, even if the sort criteria hasn't changed.

**Advanced (Memoized Selectors / Reselect):**
You wrap the calculation in `useMemo` or a specialized selector library. The result is cached. The heavy calculation only runs when the actual data changes, not when unrelated state updates.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Execution** | Runs every render | Runs only on data change |
| **Performance** | Wasted CPU cycles | Optimized |
| **Complexity** | Simple logic (Initial) | Scalable logic (Long term) |

**Simplification Code:**

```jsx
// --- BASIC: Inline Calculation (Wasteful) ---
const UserList = ({ users, searchTerm }) => {
  // This sorts and filters 10,000 users every time ANY prop changes
  const visibleUsers = users
    .filter(u => u.name.includes(searchTerm))
    .sort((a, b) => a.name.localeCompare(b.name));

  return <ul>{visibleUsers.map(u => <li key={u.id}>{u.name}</li>)}</ul>;
};

// --- ADVANCED: Memoized Selector (Optimized) ---
import { useMemo } from 'react';

const UserList = ({ users, searchTerm }) => {
  // Only re-calculate if 'users' or 'searchTerm' actually changes
  const visibleUsers = useMemo(() => {
    console.log("Expensive calculation running...");
    return users
      .filter(u => u.name.includes(searchTerm))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [users, searchTerm]);

  return <ul>{visibleUsers.map(u => <li key={u.id}>{u.name}</li>)}</ul>;
};
```
**Why it simplifies:** It prevents "jank" in interactive apps. You can type in a search box, move a slider, or toggle a modal without causing the app to stutter from unnecessary recalculations.

---

### **60. Image Handling: Standard Tags vs. Next/Image Component**

**Basic (`<img>` tag):**
You use a standard image tag. You have to manually specify width/height to prevent layout shift, optimize file sizes yourself, and handle lazy loading manually. This often results in poor "Core Web Vitals" scores (CLS).

**Advanced (Next.js Image Optimization):**
You use a framework-specific Image component. It automatically resizes the image to the perfect size, serves modern formats (WebP), and prevents layout shift automatically.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Optimization** | Manual (Photoshop/CLI) | Automatic (On-demand) |
| **Layout Shift** | Common (CLS issues) | Prevented (Reserved space) |
| **Lazy Loading** | `loading="lazy"` attribute | Intersection Observer (Better) |

**Simplification Code:**

```jsx
// --- BASIC: Standard Image (Unoptimized) ---
const Hero = () => {
  return (
    <img 
      src="/hero.jpg" 
      alt="Hero" 
      // Browser downloads the full 4000px image even for mobile screens
      // Layout jumps around as it loads
    />
  );
};

// --- ADVANCED: Next.js Image (Optimized) ---
import Image from 'next/image';

const Hero = () => {
  return (
    <Image 
      src="/hero.jpg" 
      alt="Hero"
      width={1920}
      height={1080}
      // Framework automatically:
      // 1. Serves a 300px wide image for mobile, 1920px for desktop
      // 2. Converts to WebP if browser supports it
      // 3. Blurs in while loading
      // 4. Reserves space so layout doesn't jump
    />
  );
};
```
**Why it simplifies:** You stop fighting with Figma exports and Photoshop. You drop an image in, and the framework handles the complex optimization logic required for fast load times and stable UIs.
