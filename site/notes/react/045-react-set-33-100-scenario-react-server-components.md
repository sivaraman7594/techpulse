<!-- part: Real-Time Scenarios & Challenges -->
# React Scenario Set 33 — 100 Scenarios on Server Components, a11y, PWA & i18n
> From your notes · React · updated 17 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> 100 scenarios led by React Server Components in the Next.js App Router, then performance, styling, accessibility, data visualization, offline/PWA, micro-frontends and i18n. Core rule: components are server by default; add `'use client'` only for interactivity.

```mermaid
flowchart TD
    C["New component"] --> Q{"Needs state, effects or browser APIs?"}
    Q -->|"No"| S["Server Component"]
    Q -->|"Yes"| K["Add use client"]
    S --> D["Can fetch data with async await"]
    K --> I["Handles events and hooks"]
    S --> P["Passes serializable props to client"]
```

```mermaid
flowchart LR
    Q2["Set 33"] --> A["RSC Q1-20"]
    Q2 --> B["Performance Q21-35"]
    Q2 --> C2["Styling Q36-50"]
    Q2 --> D2["Accessibility Q51-65"]
    Q2 --> E["Data viz Q66-75"]
    Q2 --> F["Offline PWA Q76-85"]
    Q2 --> G["Micro-frontends Q86-90"]
    Q2 --> H["i18n and misc Q91-100"]
```

### Key points
- **Server Components** run on the server, ship no JS for themselves and can be `async`.
- **`'use client'`** marks a boundary; everything imported below it is client code.
- **Serializable props:** only data that can cross the boundary (no plain functions); Server Actions are the exception.
- **Streaming and Suspense** show page parts as they become ready.
- **Performance:** virtualize large lists, lazy load heavy charts, optimize images.
- **Accessibility:** semantic HTML, keyboard support, focus management, ARIA only when needed.
- **Offline:** service workers and caching strategies for PWAs.
- **Micro-frontends:** independent deploys, for example via Module Federation.

### Quick example
```tsx
// app/profile/page.tsx  (Server Component)
export default async function Profile({ params }) {
  const user = await getUser(params.id); // runs on the server
  return <LikeButton initial={user.likes} />; // client island
}
// LikeButton.tsx starts with 'use client' and uses useState
```

> [!TIP]
> A frequent mistake is putting `'use client'` at the top of everything; push it to the smallest interactive leaf.
<!-- visual:end -->

Here is the third set of 100 scenario-based React questions and answers. This set focuses heavily on **React Server Components (Next.js/App Router)**, **Advanced Performance**, **Animation**, **Accessibility (a11y)**, **Micro-frontends**, and **Offline-First architectures**.

---

### Section 1: React Server Components (RSC) & Next.js App Router (Q1-Q20)

**1. Scenario: You are fetching data in a component. Should you use `useEffect` or an `async` component?**
**Answer:** In the App Router (RSC), make the component `async` and fetch directly. This eliminates client-side waterfalls and loading spinners for initial data.
**Code:**
```javascript
// This is a Server Component
async function UserProfile({ id }) {
  const user = await fetch(`/api/users/${id}`); 
  return <div>{user.name}</div>;
}
```

**2. Scenario: You need to toggle a modal state (`isOpen`), but you get an error: "useState cannot be used inside Server Component".**
**Answer:** Convert the component to a Client Component by adding `'use client'` at the top of the file. Interactive UI logic must run on the client.
**Code:**
```javascript
'use client'; // Pragma to mark as client component

import { useState } from 'react';
export default function Modal() {
  const [open, setOpen] = useState(false);
  // ...
}
```

**3. Scenario: Passing a serialized JSON object from a Server Component to a Client Component.**
**Answer:** Props passed from Server to Client components must be serializable (JSON).
**Code:**
```javascript
// ServerComponent.js
import ClientButton from './ClientButton';
export default function Server() {
  const data = { id: 1, name: "Test" }; // Must be plain JSON
  return <ClientButton initialData={data} />;
}
```

**4. Scenario: You want to fetch data in a parent layout without blocking the child page UI.**
**Answer:** Use React `Suspense` boundaries. Wrap the component that fetches data in `<Suspense>`. Next.js will stream the HTML.

**5. Scenario: You need to share a global state (Context) between Client Components, but the root layout is a Server Component.**
**Answer:** Create a Client Component provider (e.g., `ThemeProvider.js`) using `'use client'`, wrap the Context logic there, and import it into the root Server Layout.
**Code:**
```javascript
// app/layout.js (Server)
import ThemeProvider from './ThemeProvider';
export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
```

**6. Scenario: Preventing sensitive API keys from being exposed in the client bundle.**
**Answer:** Use Server Actions or Server Components. Variables prefixed with `NEXT_PUBLIC_` are exposed; others are only available in Server Components/Node.js environment.

**7. Scenario: Optimistic UI updates with Server Actions.**
**Answer:** Use the `useOptimistic` hook to show the expected state immediately while the server action processes.
**Code:**
```javascript
'use client';
import { useOptimistic } from 'react';

export function TodoList({ todos, addTodoAction }) {
  const [optimisticTodos, addOptimisticTodo] = useOptimistic(
    todos,
    (state, newTodo) => [...state, newTodo]
  );
  // Form calls addTodoAction
}
```

**8. Scenario: Handling 404s in a Server Component fetch.**
**Answer:** Use `notFound()` function from `next/navigation`.
**Code:**
```javascript
import { notFound } from 'next/navigation';
async function getData() {
  const res = await fetch('...');
  if (!res.ok) return undefined;
  return res.json();
}
export default async function Page() {
  const data = await getData();
  if (!data) notFound(); // Renders not-found.js
}
```

**9. Scenario: Invalidating cache after a mutation (Revalidation).**
**Answer:** Use `revalidatePath` or `revalidateTag` inside a Server Action.
**Code:**
```javascript
'use server';
import { revalidatePath } from 'next/cache';

export async function createPost(formData) {
  // ... save to DB
  revalidatePath('/posts'); // Purges cache for this path
}
```

**10. Scenario: Sharing server-side logic (e.g., DB connection) without importing heavy libraries to the client.**
**Answer:** Keep logic in Server Components or `'use server'` files. The client only receives the serializable result, not the code.

**11. Scenario: Nesting layouts without re-rendering the sidebar on page navigation.**
**Answer:** Next.js App Router handles this natively. Define a `layout.js` in a folder. The layout persists while `page.js` changes.

**12. Scenario: Redirecting a user on the server side.**
**Answer:** Use `redirect()` from `next/navigation` inside Server Components or Actions.
**Code:**
```javascript
if (!session) redirect('/login');
```

**13. Scenario: Accessing cookies in a Server Component.**
**Answer:** Use `cookies()` from `next/headers`.
**Code:**
```javascript
import { cookies } from 'next/headers';
export default async function Page() {
  const cookieStore = cookies();
  const token = cookieStore.get('token');
}
```

**14. Scenario: Client Component hydration mismatch due to browser extensions.**
**Answer:** Suppress hydration warnings on specific elements if you know it's safe (e.g., `<div suppressHydrationWarning>`) or ensure dynamic content is rendered purely on client.

**15. Scenario: Loading states for specific parts of a page.**
**Answer:** Create a `loading.js` file in the same directory as `page.js`. It automatically wraps the page in a Suspense boundary.

**16. Scenario: Error handling boundaries in RSC.**
**Answer:** Create an `error.js` file. It must be a Client Component (`'use client'`) to handle errors gracefully.

**17. Scenario: Streaming text responses (ChatGPT style) in React.**
**Answer:** Use standard Web Stream APIs in Server Components or Server Actions and render the iterator on the client.

**18. Scenario: Why `useEffect` is discouraged for data fetching in modern React?**
**Answer:** It lacks proper race condition handling, causes waterfalls, and hurts SEO. RSC or libraries like React Query/SWR are preferred.

**19. Scenario: Parallel vs Sequential data fetching.**
**Answer:** In Server Components, define fetching functions and call them simultaneously using `Promise.all`.
**Code:**
```javascript
const [users, posts] = await Promise.all([fetchUsers(), fetchPosts()]);
```

**20. Scenario: When to use `use` hook (React 19)?**
**Answer:** To read a Promise or Context in a component (including inside conditions/loops, unlike `useContext`).
**Code:**
```javascript
function Comments({ commentsPromise }) {
  const comments = use(commentsPromise); // Unwraps promise
  return comments.map(c => <p>{c}</p>);
}
```

---

### Section 2: Advanced Performance & Optimization (Q21-Q35)

**21. Scenario: `useMemo` vs `useCallback` performance cost.**
**Answer:** They have a cost (creating deps array, memoizing). Don't use them for every value. Use them only for:
1.  Expensive calculations.
2.  Referential equality checks (passing props to memoized children).

**22. Scenario: Why is the bundle size huge even after lazy loading?**
**Answer:** Large dependencies might be imported synchronously by mistake. Use `webpack-bundle-analyzer` to identify which module imports the heavy library.

**23. Scenario: Optimizing Google Lighthouse CLS (Cumulative Layout Shift).**
**Answer:** 
1.  Add `width` and `height` attributes to images.
2.  Reserve space for dynamic content (Skeletons).
3.  Use `font-display: swap` for fonts.

**24. Scenario: Preventing re-renders of a heavy component triggered by an unrelated parent state change.**
**Answer:** Move the state down. Don't keep state in a parent if only one child needs it.

**25. Scenario: Preloading images on hover.**
**Code:**
```javascript
const preloadImage = (src) => {
  const img = new Image();
  img.src = src;
};

<Link onMouseEnter={() => preloadImage('/dashboard-bg.png')}>Go</Link>
```

**26. Scenario: Improving Time to Interactive (TTI).**
**Answer:** Code split aggressively, defer non-critical scripts, and reduce main thread work by using Web Workers for heavy calculations.

**27. Scenario: `React.memo` is not working. Why?**
**Answer:** Check props. If you are passing an object or function created in the render scope (e.g., `style={{ color: 'red' }}`), it creates a new reference every time. Wrap the object in `useMemo` or define outside.

**28. Scenario: Virtualizing a grid, not just a list.**
**Answer:** Use libraries like `react-virtuoso` or `react-window` with `VariableSizeGrid`.

**29. Scenario: Dealing with "Jank" during scroll.**
**Answer:** 
1.  Avoid complex CSS shadows/gradients in scroll containers.
2.  Use `will-change: transform` sparingly.
3.  Throttle scroll event handlers.

**30. Scenario: Optimizing "Context" performance.**
**Answer:** Split context. Create a separate context for the `dispatch` function so components that only dispatch don't re-render when state changes.

**31. Scenario: Image optimization without Next.js `Image` component.**
**Answer:** Use a CDN (Cloudinary, Imgix) to serve images in `webp`/`avif` format and resize them on the fly based on the URL.

**32. Scenario: Critical CSS extraction.**
**Answer:** Extract CSS required for above-the-fold content and inline it in `<head>`. Load the rest asynchronously.

**33. Scenario: When to use `dangerouslySetInnerHTML` over creating React elements?**
**Answer:** When dealing with large HTML strings from a CMS. Parsing HTML to React elements is slow. Sanitize and inject directly.

**34. Scenario: Reducing render time of large forms.**
**Answer:** Isolate fields. Each input should be its own component that handles its own state, preventing the parent form from re-rendering on every keystroke.

**35. Scenario: Memory leak in production builds.**
**Answer:** Check for:
1.  Uncleared intervals/timeouts.
2.  Event listeners not removed.
3.  Closures holding references to large objects.

---

### Section 3: Styling, Theming & Architecture (Q36-Q50)

**36. Scenario: Implementing Dark Mode without flickering on load.**
**Answer:** Read the preference in a blocking script in `<head>` before React hydrates, or use CSS variables and `localStorage` access strictly before paint.

**37. Scenario: CSS-in-JS vs Utility Classes (Tailwind) performance.**
**Answer:** Utility classes have zero runtime cost. CSS-in-JS (Emotion/Styled-components) has a runtime cost for injecting styles. For critical performance, prefer Zero-Runtime CSS-in-JS (Vanilla Extract, Linaria) or Tailwind.

**38. Scenario: Creating a responsive grid that changes columns based on container width (not window width).**
**Answer:** Use CSS Grid `auto-fill`/`auto-fit` or the new Container Query API.
**Code:**
```css
.container {
  container-type: inline-size;
}
@container (min-width: 700px) {
  .child { grid-template-columns: 1fr 1fr; }
}
```

**39. Scenario: Styling a component passed as a prop (Slot pattern).**
**Answer:** Clone the element and inject props.
**Code:**
```javascript
const Card = ({ children }) => {
  return (
    <div className="card">
      {React.cloneElement(children, { className: 'card-child' })}
    </div>
  );
};
```

**40. Scenario: Implementing safe area insets for mobile notches.**
**Answer:** Use CSS environment variables.
**Code:**
```css
padding-top: env(safe-area-inset-top);
```

**41. Scenario: Managing global styles in a Micro-frontend architecture.**
**Answer:** Use CSS Modules, Scoped CSS, or Shadow DOM to prevent style bleeding between apps.

**42. Scenario: Applying styles based on a theme prop without runtime overhead.**
**Answer:** Pre-define classes or CSS variables.
**Code:**
```javascript
// CSS: .btn.primary { ... }
const Button = ({ variant }) => <button className={`btn ${variant}`} />;
```

**43. Scenario: Animating height: auto.**
**Answer:** CSS cannot animate `auto`. Use a library like `framer-motion` with `layout` prop, or calculate height via ref and animate to that pixel value.

**44. Scenario: Implementing a Typewriter effect.**
**Answer:** Use `setInterval` to append characters to state, or pure CSS `steps()` animation with a monospace font.

**45. Scenario: Handling CSS specificity wars.**
**Answer:** Increase specificity intentionally using `:where()` or utility class layers (Tailwind/CSS Layers).

**46. Scenario: Dynamic SVG icons.**
**Answer:** Use `@svgr/webpack` to import SVGs as React components, allowing you to pass props like `color` or `size`.

**47. Scenario: Sticky headers vs Sticky footers logic.**
**Answer:** Use CSS `position: sticky`. For complex app logic (e.g., shrinking header on scroll), use `IntersectionObserver`.

**48. Scenario: Rendering RTL (Right-to-Left) support.**
**Answer:** Use logical properties (`margin-inline-start` instead of `margin-left`) or libraries like `rtl-cssjs`.

**49. Scenario: Implementing a Grid System from scratch.**
**Answer:** Flexbox or Grid wrapper with a `gap` prop.
**Code:**
```javascript
const Grid = ({ cols, gap, children }) => (
  <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap }}>
    {children}
  </div>
);
```

**50. Scenario: Preventing "FOUC" (Flash of Unstyled Content).**
**Answer:** Ensure styles are loaded in `<head>` or use `Suspense` boundaries to block rendering until the component (and its styles) is ready.

---

### Section 4: Accessibility (a11y) & UX Patterns (Q51-Q65)

**51. Scenario: Making a custom dropdown accessible.**
**Answer:** Use `aria-expanded`, `aria-controls`, and keyboard navigation (Arrow keys, Enter, Escape).
**Code:**
```javascript
<button aria-expanded={isOpen} aria-haspopup="listbox">Menu</button>
{isOpen && <ul role="listbox">...</ul>}
```

**52. Scenario: Managing focus when a modal opens.**
**Answer:** Focus should move to the modal, and stay trapped inside.
**Code:**
```javascript
useEffect(() => {
  if (isOpen) {
    previousActiveElement = document.activeElement;
    modalRef.current?.focus();
  } else {
    previousActiveElement?.focus();
  }
}, [isOpen]);
```

**53. Scenario: Implementing "Skip to Content" links.**
**Answer:** Add a link at the top of the DOM that is visually hidden but appears on focus.
**Code:**
```css
.skip-link { position: absolute; top: -40px; }
.skip-link:focus { top: 0; }
```
`<a href="#main" className="skip-link">Skip to content</a>`

**54. Scenario: Accessible form validation errors.**
**Answer:** Use `aria-describedby`.
**Code:**
```javascript
<input aria-invalid={!!error} aria-describedby="error-id" />
{error && <span id="error-id">{error}</span>}
```

**55. Scenario: Screen reader announcements for dynamic updates (e.g., Toast).**
**Answer:** Use `aria-live="polite"` regions.
**Code:**
```javascript
<div aria-live="polite" aria-atomic="true">
  {notificationMessage}
</div>
```

**56. Scenario: Handling keyboard shortcuts (Cmd+K for search).**
**Answer:** Add a global keydown listener.
**Code:**
```javascript
useEffect(() => {
  const handleKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      openSearch();
    }
  };
  window.addEventListener('keydown', handleKeyDown);
  return () => window.removeEventListener('keydown', handleKeyDown);
}, []);
```

**57. Scenario: Ensuring color contrast compliance.**
**Answer:** Use tools like `axe-core` in CI/CD pipelines. Do not rely on color alone to convey state (e.g., add icons for errors, not just red borders).

**58. Scenario: Accessible Drag and Drop.**
**Answer:** Standard DnD is not keyboard accessible. Provide a re-ordering mechanism (up/down buttons) or use `react-beautiful-dnd`/`dnd-kit` which handle accessibility internally.

**59. Scenario: Handling `prefers-reduced-motion`.**
**Answer:** Check media query to disable animations.
**Code:**
```javascript
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!prefersReducedMotion) {
  // Run animation
}
```

**60. Scenario: Hiding content visually but keeping it for screen readers.**
**Code:**
```css
.visually-hidden {
  border: 0; clip: rect(0 0 0 0); height: 1px; margin: -1px;
  overflow: hidden; padding: 0; position: absolute; width: 1px;
}
```

**61. Scenario: Implementing a "Toaster" notification stack.**
**Answer:** Use a Portal (`createPortal`) to render notifications in a fixed position container outside the DOM hierarchy.

**62. Scenario: Skeleton Loaders semantics.**
**Answer:** Use `aria-busy="true"` on the container and hide content from screen readers until loaded.

**63. Scenario: Popover positioning logic.**
**Answer:** Ensure the popover stays within viewport boundaries (collision detection). Libraries like `Floating UI` (formerly Popper.js) handle this best.

**64. Scenario: Infinite scroll accessibility.**
**Answer:** Announce "Loading more items" and append to the DOM. Ensure focus management doesn't jump unexpectedly.

**65. Scenario: Ensuring all interactive elements have visible focus rings.**
**Answer:** Never use `outline: none` without providing an alternative focus style.

---

### Section 5: Data Visualization & Heavy Data (Q66-Q75)

**66. Scenario: Rendering a graph with 10,000 nodes. DOM is slow.**
**Answer:** Use Canvas or WebGL (Three.js) instead of SVG/DOM elements for massive datasets.

**67. Scenario: Performance of Recharts/Victory is bad with large data.**
**Answer:** Downsample the data on the server or client (e.g., return average for every hour instead of every second) before passing it to the chart.

**68. Scenario: Animating a line chart draw.**
**Answer:** SVG Stroke Dasharray animation.
**Code:**
```css
.line {
  stroke-dasharray: 1000;
  stroke-dashoffset: 1000;
  animation: dash 5s linear forwards;
}
@keyframes dash { to { stroke-dashoffset: 0; } }
```

**69. Scenario: Exporting a React chart to PNG.**
**Answer:** Use `html2canvas` or `dom-to-image`. Be aware of CSS restrictions and CORS issues with images inside the chart.

**70. Scenario: Zooming and Panning a chart.**
**Answer:** Implement scale logic (D3-zoom) or render in Canvas and transform the context matrix.

**71. Scenario: Real-time updating chart (Stock ticker).**
**Answer:** Update data state via WebSocket. Use a transition to slide the new point in. Keep a buffer of points (e.g., max 50) to prevent memory growth.

**72. Scenario: Responsive SVG container.**
**Answer:** Use `viewBox` and `preserveAspectRatio` on SVG, and let the container div dictate size (width: 100%).

**73. Scenario: Tooltip on a dense scatter plot.**
**Answer:** Implement a Voronoi diagram overlay to capture mouse events efficiently without overlapping hit areas.

**74. Scenario: Server-side rendering Charts.**
**Answer:** Charts often rely on `window`. Use dynamic imports with `{ ssr: false }` or check for `typeof window` before rendering.

**75. Scenario: Large JSON data in state causing memory pressure.**
**Answer:** Normalize data (Redux style). Store IDs in lists and entities in a lookup object for O(1) access and lower memory overhead than arrays of objects.

---

### Section 6: Offline, PWA & Browser APIs (Q76-Q85)

**76. Scenario: Making the app work offline.**
**Answer:** Use Service Workers. In Next.js, use `next-pwa` plugin to generate the service worker automatically.

**77. Scenario: Detecting if the app is installed (Standalone mode).**
**Code:**
```javascript
const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
```

**78. Scenario: Syncing offline data when the user comes back online.**
**Answer:** Use the Background Sync API (Service Worker) or store actions in IndexedDB/LocalStorage while offline, and flush the queue on `online` event.

**79. Scenario: Asking for permission to send Push Notifications.**
**Answer:** Check `Notification.permission`. If `default`, trigger `Notification.requestPermission()`.

**80. Scenario: Copying text to clipboard in a specific format (HTML).**
**Answer:** Use `navigator.clipboard.write()` with `ClipboardItem`.
**Code:**
```javascript
const blob = new Blob([htmlString], { type: 'text/html' });
const data = [new ClipboardItem({ 'text/html': blob })];
await navigator.clipboard.write(data);
```

**81. Scenario: Detecting the user's battery status.**
**Answer:** `navigator.getBattery()`. Useful for reducing animations on low battery.

**82. Scenario: Handling file system access (editing a local text file).**
**Answer:** Use the File System Access API (`window.showOpenFilePicker`).

**83. Scenario: Geolocation tracking.**
**Code:**
```javascript
navigator.geolocation.watchPosition(
  (pos) => updatePosition(pos),
  (err) => console.error(err),
  { enableHighAccuracy: true }
);
```

**84. Scenario: Handling media queries in JS logic.**
**Answer:** Use `window.matchMedia` listener inside `useEffect`.

**85. Scenario: Fullscreen mode toggle.**
**Code:**
```javascript
if (document.fullscreenElement) document.exitFullscreen();
else element.requestFullscreen();
```

---

### Section 7: Micro-frontends & Modular Architecture (Q86-Q90)

**86. Scenario: Loading a React component from a different remote server (Module Federation).**
**Answer:** Use Webpack Module Federation. Define the remote in `webpack.config.js` and import the exposed component dynamically.

**87. Scenario: Sharing the React library between Shell and Micro-apps.**
**Answer:** Mark `react` and `react-dom` as `singleton` and `eager: true` in Module Federation config to avoid multiple React instances (hooks errors).

**88. Scenario: Routing between Micro-frontends.**
**Answer:** Use specific routes (e.g., `/app1/*`) handled by the Shell Router, which mounts the Micro-app container.

**89. Scenario: Styling isolation between Micro-frontends.**
**Answer:** CSS Modules, Scoped CSS, or Shadow DOM.

**90. Scenario: Communication between independent Micro-frontends.**
**Answer:** 
1.  Custom Events (`window.dispatchEvent`).
2.  Shared State Library (Zustand) imported as a shared module.
3.  Query String parameters.

---

### Section 8: Internationalization (i18n) (Q91-Q95)

**91. Scenario: Switching languages without reloading the page.**
**Answer:** Use `react-i18next`. Store JSON files or fetch them on demand. Changing the language triggers a re-render.

**92. Scenario: Handling pluralization.**
**Code:**
```javascript
// i18n config
{ "key_one": "item", "key_other": "items" }
// Usage
{t('key', { count: items.length })}
```

**93. Scenario: Translating dynamic content from a CMS.**
**Answer:** The API should return content in the requested language header (`Accept-Language`) or have translated fields in the DB.

**94. Scenario: RTL support logic.**
**Answer:** Set `dir="rtl"` on the `<html>` tag. Use logical CSS properties (`start`/`end` instead of `left`/`right`).

**95. Scenario: Formatting dates/currencies based on locale.**
**Answer:** Use `Intl` API.
**Code:**
```javascript
new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(price);
```

---

### Section 9: Misc & Edge Cases (Q96-Q100)

**96. Scenario: Rendering HTML strings safely from a rich text editor.**
**Answer:** Use `DOMPurify` and `dangerouslySetInnerHTML`.
**Code:**
```javascript
<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content) }} />
```

**97. Scenario: Copying to clipboard fails on HTTP.**
**Answer:** `navigator.clipboard` works only on Secure Contexts (HTTPS or localhost). Create a fallback using `document.execCommand('copy')`.

**98. Scenario: Detecting "Idle" state for analytics.**
**Answer:** Use `requestIdleCallback` or a debounce timer on user activity events.

**99. Scenario: Handling click events on a transparent overlay (pointer-events).**
**Answer:** Use `pointer-events: none` on the overlay to click "through" it, but keep `pointer-events: auto` on specific buttons inside it.

**100. Scenario: Persisting a component's state across navigation without global state.**
**Answer:** Wrap the component in a `KeepAlive` implementation (often found in community libraries) or hide it with `display: none` instead of unmounting it.

<!-- examples:start -->
## More examples & practice

This note gives short answers on streaming, Server Actions, modal focus and micro-frontends. These examples show each one as full code. The Next.js examples use the App Router with Next.js 15 and React 19.

### Example 1 — Stream a slow section with Suspense and fetch in parallel (Q4, Q15, Q19)
A product page needs fast product info and a slow reviews list. If you `await` both at the top, the whole page waits. Fetch the product first and let reviews stream in behind a Suspense boundary.
```tsx
// app/products/[id]/page.tsx  (Server Component)
import { Suspense } from "react";
import { notFound } from "next/navigation";

type Product = { id: string; name: string; price: number };
type Review = { id: string; text: string };

async function getProduct(id: string): Promise<Product | null> {
  const res = await fetch(`https://api.example.com/products/${id}`);
  return res.ok ? res.json() : null;
}
async function getReviews(id: string): Promise<Review[]> {
  const res = await fetch(`https://api.example.com/products/${id}/reviews`); // slow
  return res.json();
}

async function Reviews({ id }: { id: string }) {
  const reviews = await getReviews(id);
  return <ul>{reviews.map((r) => <li key={r.id}>{r.text}</li>)}</ul>;
}

// In Next.js 15, params is a Promise
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await getProduct(id);
  if (!product) notFound();

  return (
    <main>
      <h1>{product.name}</h1>
      <p>{product.price} USD</p>
      <Suspense fallback={<p>Loading reviews...</p>}>
        <Reviews id={id} />
      </Suspense>
    </main>
  );
}
```
For two independent fetches in the same component, start both before awaiting:
```ts
const [users, posts] = await Promise.all([fetchUsers(), fetchPosts()]); // total time = slowest, not the sum
```
**Why it matters:** The user sees the title and price immediately; only the reviews area shows a placeholder.

### Example 2 — A Server Action with validation, pending state and revalidation (Q7, Q9)
The note shows `useOptimistic` and `revalidatePath` separately. Here they work together with React 19's `useActionState`.
```tsx
// app/todos/actions.ts
"use server";
import { revalidatePath } from "next/cache";

export type FormState = { error: string | null };

export async function addTodo(_prev: FormState, formData: FormData): Promise<FormState> {
  const title = String(formData.get("title") ?? "").trim();
  if (title.length < 3) return { error: "Title must have at least 3 characters." };
  await db.todo.create({ data: { title } }); // your data layer
  revalidatePath("/todos"); // refresh the server-rendered list
  return { error: null };
}
```
```tsx
// app/todos/TodoForm.tsx
"use client";
import { useActionState, useOptimistic } from "react";
import { addTodo } from "./actions";

type Todo = { id: string; title: string; sending?: boolean };

export function TodoForm({ todos }: { todos: Todo[] }) {
  const [state, formAction, pending] = useActionState(addTodo, { error: null });
  const [optimisticTodos, addOptimistic] = useOptimistic(
    todos,
    (current: Todo[], title: string) => [...current, { id: `tmp-${title}`, title, sending: true }]
  );

  return (
    <>
      <form
        action={(formData) => {
          addOptimistic(String(formData.get("title") ?? ""));
          formAction(formData);
        }}
      >
        <input name="title" />
        <button disabled={pending}>{pending ? "Saving..." : "Add"}</button>
        {state.error && <p role="alert">{state.error}</p>}
      </form>
      <ul>
        {optimisticTodos.map((t) => (
          <li key={t.id} style={{ opacity: t.sending ? 0.5 : 1 }}>{t.title}</li>
        ))}
      </ul>
    </>
  );
}
```
> [!IMPORTANT]
> Always validate again inside the Server Action. A Server Action is a public HTTP endpoint, so client-side checks are not enough.

### Example 3 — Module Federation: a shell loading a remote component (Q86, Q87)
The shell app loads a `CartWidget` from another team's app at runtime. Both share a single copy of React so hooks work.
```js
// cart-app/webpack.config.js  (remote)
const { ModuleFederationPlugin } = require("webpack").container;
const deps = require("./package.json").dependencies;

module.exports = {
  // ...entry, output.publicPath: "http://localhost:3001/", devServer.port: 3001
  plugins: [
    new ModuleFederationPlugin({
      name: "cart",
      filename: "remoteEntry.js",
      exposes: { "./CartWidget": "./src/CartWidget" },
      shared: {
        react: { singleton: true, requiredVersion: deps.react },
        "react-dom": { singleton: true, requiredVersion: deps["react-dom"] },
      },
    }),
  ],
};
```
```js
// shell/webpack.config.js  (host)
new ModuleFederationPlugin({
  name: "shell",
  remotes: { cart: "cart@http://localhost:3001/remoteEntry.js" },
  shared: {
    react: { singleton: true, requiredVersion: deps.react },
    "react-dom": { singleton: true, requiredVersion: deps["react-dom"] },
  },
});
```
```tsx
// shell/src/App.tsx
import { lazy, Suspense } from "react";

// "cart/CartWidget" = remote name + exposed path
const CartWidget = lazy(() => import("cart/CartWidget"));

export default function App() {
  return (
    <Suspense fallback={<p>Loading cart...</p>}>
      <CartWidget />
    </Suspense>
  );
}
```
```ts
// shell/src/remotes.d.ts - tells TypeScript the module exists
declare module "cart/CartWidget" {
  const CartWidget: React.ComponentType;
  export default CartWidget;
}
```
> [!TIP]
> Instead of `eager: true` on shared modules, make `index.ts` do `import("./bootstrap")`. The async boundary gives webpack time to negotiate shared versions.

### Example 4 — An accessible modal with the native dialog element (Q52)
Writing a focus trap by hand is easy to get wrong. The `<dialog>` element opened with `showModal()` traps focus, closes on Escape and restores focus to the opener.
```tsx
import { useEffect, useRef, ReactNode } from "react";

type ModalProps = { open: boolean; onClose: () => void; title: string; children: ReactNode };

export function Modal({ open, onClose, title, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal(); // focus moves inside, page behind becomes inert
    if (!open && dialog.open) dialog.close();     // focus returns to the element that opened it
  }, [open]);

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="modal-title">
      <h2 id="modal-title">{title}</h2>
      {children}
      <button onClick={onClose}>Close</button>
    </dialog>
  );
}
```
The `onClose` event also fires when the user presses Escape, so the parent state stays in sync.

**Why it matters:** You get keyboard behaviour that matches what screen reader users expect, with almost no code.

### Example 5 — Typed messages between micro-frontends (Q90)
Two independent apps cannot import each other's state. A typed wrapper around `CustomEvent` keeps the contract explicit.
```ts
// shared/events.ts  (published as a tiny shared package)
export type AppEvents = {
  "cart:item-added": { sku: string; qty: number };
  "user:logged-out": undefined;
};

export function emit<K extends keyof AppEvents>(name: K, detail: AppEvents[K]) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

export function on<K extends keyof AppEvents>(
  name: K,
  handler: (detail: AppEvents[K]) => void
) {
  const listener = (e: Event) => handler((e as CustomEvent<AppEvents[K]>).detail);
  window.addEventListener(name, listener);
  return () => window.removeEventListener(name, listener); // unsubscribe
}
```
```tsx
// header micro-app: shows the cart count
import { useEffect, useState } from "react";
import { on } from "shared/events";

export function CartBadge() {
  const [count, setCount] = useState(0);
  useEffect(() => on("cart:item-added", (d) => setCount((c) => c + d.qty)), []);
  return <span>Cart ({count})</span>;
}

// product micro-app: sends the event
// emit("cart:item-added", { sku: "A-100", qty: 1 });
```
**Why it matters:** The apps only share event names and payload types, so each team can deploy on its own.

### Practice
1. Why does the Modal in Example 4 not need `aria-modal` or a manual focus trap?
   **Answer:** `showModal()` makes the rest of the page inert and moves focus into the dialog, so the browser provides both behaviours.
2. In Next.js 15, how do you read a cookie in a Server Component?
   **Answer:** `cookies()` is async now: `const store = await cookies(); const token = store.get("token")?.value;`
3. Format 1234.5 as euros for a German user.
   **Answer:** `new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(1234.5)` returns `1.234,50 €`.
<!-- examples:end -->
