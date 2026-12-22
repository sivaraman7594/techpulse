<!-- part: Sets 10–16 — API, Data & Architecture Patterns -->
# React Interview Set 16 — Virtualization, CSS Variables, Selectors & Images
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

<!-- examples:start -->
## More examples & practice

These examples add a variable-height virtual list (chat messages), a theme switch driven by a `data-theme` attribute, a `useMemo` demo that shows when the work really runs, and responsive images for Next.js and plain HTML.

### Example 1 — A virtual list with rows of different heights
Chat messages do not have a fixed height. TanStack Virtual can measure each row after it renders, so only the visible rows exist in the DOM.
```tsx
import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

interface Message { id: number; text: string }

export function ChatLog({ messages }: { messages: Message[] }) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 56,                       // first guess, replaced by the real size
    overscan: 6,                                  // render a few extra rows to avoid blank gaps
    getItemKey: index => messages[index].id,      // stable keys, not array indexes
  });

  return (
    <div ref={parentRef} style={{ height: 480, overflow: "auto" }}>
      <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
        {virtualizer.getVirtualItems().map(item => (
          <div
            key={item.key}
            data-index={item.index}                 // required by measureElement
            ref={virtualizer.measureElement}        // measures the real height
            style={{
              position: "absolute", top: 0, left: 0, width: "100%",
              transform: `translateY(${item.start}px)`,
            }}
          >
            {messages[item.index].text}
          </div>
        ))}
      </div>
      <button onClick={() => virtualizer.scrollToIndex(messages.length - 1)}>Jump to latest</button>
    </div>
  );
}
```
```text
messages.length = 5000
DOM rows in the document: about 15 (visible rows + overscan), not 5000
```
**Why it matters:** the page stays fast, but the scrollbar still has the right total size.

### Example 2 — Theme switching with one attribute and CSS variables
React only changes `data-theme` on the root element. CSS does the rest, so no component needs a theme prop and nothing re-renders just for colors.
```tsx
import { useEffect, useState } from "react";

type Theme = "light" | "dark";

function getInitialTheme(): Theme {
  const saved = localStorage.getItem("theme");
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;     // <html data-theme="dark">
    localStorage.setItem("theme", theme);
  }, [theme]);

  return (
    <button onClick={() => setTheme(t => (t === "light" ? "dark" : "light"))}>
      Switch to {theme === "light" ? "dark" : "light"}
    </button>
  );
}
```
```css
:root            { --bg: #ffffff; --fg: #111827; --accent: #2563eb; }
[data-theme="dark"] { --bg: #0b1020; --fg: #e5e7eb; --accent: #60a5fa; }

body   { background: var(--bg); color: var(--fg); transition: background 0.2s, color 0.2s; }
button { background: var(--accent); color: var(--bg); border: 0; padding: 0.5rem 1rem; }
```
> [!TIP]
> To avoid a flash of the wrong theme on first load, set `data-theme` with a tiny inline script in `index.html` before the app bundle runs.

**Why it matters:** hundreds of components change color from one attribute change, and the CSS file stays the single place where the palette lives.

### Example 3 — Seeing when useMemo really saves work
Unrelated state (a counter) should not repeat an expensive filter and sort. A log line makes the difference visible.
```tsx
import { memo, useMemo, useState } from "react";

interface User { id: number; name: string }

const List = memo(function List({ users }: { users: User[] }) {
  return <ul>{users.map(u => <li key={u.id}>{u.name}</li>)}</ul>;
});

export function Directory({ users }: { users: User[] }) {
  const [search, setSearch] = useState("");
  const [clicks, setClicks] = useState(0);        // unrelated state

  const visible = useMemo(() => {
    console.log("filter + sort running");
    return users
      .filter(u => u.name.toLowerCase().includes(search.toLowerCase()))
      .toSorted((a, b) => a.name.localeCompare(b.name));   // toSorted does not change the original
  }, [users, search]);

  return (
    <>
      <input value={search} onChange={e => setSearch(e.target.value)} />
      <button onClick={() => setClicks(c => c + 1)}>Clicked {clicks}</button>
      <List users={visible} />   {/* same array reference -> List is skipped too */}
    </>
  );
}
```
```text
type "a"        -> "filter + sort running"
click button    -> (nothing logged, List not re-rendered)
click button    -> (nothing logged)
type "al"       -> "filter + sort running"
```
> [!WARNING]
> Never call `.sort()` directly on a prop or state array. It reorders the original in place. Copy first (`[...users].sort(...)`) or use `toSorted`.

**Why it matters:** `useMemo` helps most when it also keeps a stable reference for a `memo` child. Measure first, because for small lists the memo itself costs more than it saves.

### Example 4 — Responsive images with and without Next.js
The goal is the same everywhere: reserve space, send a size that fits the screen, and lazy-load what is below the fold.
```tsx
// Next.js: hero image above the fold (LCP), fills a box with a fixed ratio
import Image from "next/image";

export function Hero() {
  return (
    <div style={{ position: "relative", aspectRatio: "16 / 9" }}>
      <Image
        src="/hero.jpg"
        alt="Mountain lake at sunrise"
        fill
        sizes="(max-width: 768px) 100vw, 1200px"   // tells the browser which width it will need
        priority                                    // preload, because it is the main visible image
        style={{ objectFit: "cover" }}
      />
    </div>
  );
}
```
```ts
// next.config.ts: allow images from your CDN
import type { NextConfig } from "next";

const config: NextConfig = {
  images: {
    remotePatterns: [{ protocol: "https", hostname: "cdn.example.com", pathname: "/photos/**" }],
  },
};
export default config;
```
```tsx
// Plain React (Vite): the same ideas with native attributes
export function Photo() {
  return (
    <img
      src="/photo-800.jpg"
      srcSet="/photo-400.jpg 400w, /photo-800.jpg 800w, /photo-1600.jpg 1600w"
      sizes="(max-width: 600px) 100vw, 800px"
      width={800}
      height={533}              // reserves space, so no layout shift
      loading="lazy"
      decoding="async"
      alt="Street market at night"
    />
  );
}
```
**Why it matters:** `width` and `height` (or an aspect ratio) stop the page from jumping, and `sizes` stops phones from downloading desktop-sized files.

### Practice
1. In Example 1, why must `getItemKey` return the message id and not the index?
   **Answer:** if messages are added at the top or removed, an index key points to a different message, so cached measurements would be reused for the wrong row. A stable id keeps each measurement attached to its message.
2. Add a third theme `"sepia"` to Example 2. Which two places change?
   **Answer:** the `Theme` type (`"light" | "dark" | "sepia"`) and a new CSS block `[data-theme="sepia"] { --bg: #f4ecd8; --fg: #3b2f1e; --accent: #8a5a2b; }`. The toggle logic must cycle through three values.
<!-- examples:end -->
