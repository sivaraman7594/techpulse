<!-- part: Sets 23–30 — UI Infrastructure, Browser APIs & PWA -->
# React Interview Set 25 — Pagination, Printing, Accessibility & Timers
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five topics: pagination, printing, accessibility announcements, search highlighting and timers/intervals. Choose the approach that fits data size and user needs, and always clean up side effects.

```mermaid
flowchart TD
    Q["Large list to show"] --> D{"Data size and use"}
    D -->|"Small or browse"| P["Page numbers"]
    D -->|"Feed style"| I["Infinite scroll"]
    D -->|"Huge, live data"| C["Cursor based paging"]
    P --> O["Offset and limit query"]
    I --> V["IntersectionObserver trigger"]
    C --> K["Server returns next cursor"]
```

### Key points
- **Pagination:** offset paging is simple; cursor paging stays stable when data changes.
- **Infinite scroll** needs an IntersectionObserver and an accessible "load more" fallback.
- **Printing:** use `@media print` CSS and hide navigation instead of printing the whole screen.
- **Screen readers:** an `aria-live` region announces dynamic changes such as "5 results found".
- **Highlighting:** split text on the match and wrap it in `<mark>`; escape regex input.
- **Timers:** store the id and clear it in effect cleanup; use functional state updates inside intervals.

### Quick example
```tsx
function Counter() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setN((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return <p aria-live="polite">Seconds: {n}</p>; // 1, 2, 3 ...
}
```

> [!TIP]
> A stale closure in `setInterval` is a favorite question; the fix is the functional update `setN(x => x + 1)`.
<!-- visual:end -->

Here are five more topics comparing **Basic**, **Moderate**, and **Advanced** implementations, focusing on navigation patterns, data display, and user accessibility.

---

### **31. Pagination Strategy**

**Scenario:** Displaying a large dataset that cannot fit on one screen.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Page Number Buttons** | Standard "Prev / Next" or page numbers (1, 2, 3). Requires clicking to load new data. Good for specific navigation. |
| **Moderate** | **"Load More" Button** | Appends new data to the existing list. Better UX for browsing, but DOM size grows indefinitely (can slow down). |
| **Advanced** | **Infinite Scroll (Intersection Observer)** | Automatically loads data when the user scrolls to the bottom. Efficiently combines with virtualization for performance. |

**Code Evolution:**

```jsx
// --- BASIC: Pagination Controls (Manual) ---
const UserList = () => {
  const [page, setPage] = useState(1);
  const { data } = useQuery(['users', page], () => fetchUsers(page));

  return (
    <div>
      <ul>{data.items.map(user => <li key={user.id}>{user.name}</li>)}</ul>
      <button onClick={() => setPage(p => p - 1)} disabled={page === 1}>Prev</button>
      <button onClick={() => setPage(p => p + 1)}>Next</button>
    </div>
  );
};

// --- MODERATE: Load More (Accumulative) ---
const UserList = () => {
  const [page, setPage] = useState(1);
  // 'keepPreviousData' is a React Query feature (or similar manual logic)
  const { data } = useInfiniteQuery(...); 

  return (
    <div>
      <ul>
        {data.pages.flat().map(user => <li key={user.id}>{user.name}</li>)}
      </ul>
      <button onClick={() => fetchNextPage()}>Load More</button>
    </div>
  );
};

// --- ADVANCED: Infinite Scroll (Seamless UX) ---
import { useInView } from 'react-intersection-observer';

const UserList = () => {
  const { data, fetchNextPage, hasNextPage } = useInfiniteQuery(...);
  const { ref, inView } = useInView();

  useEffect(() => {
    if (inView && hasNextPage) {
      fetchNextPage();
    }
  }, [inView, hasNextPage]);

  return (
    <div>
      {data.pages.map(page => (
        page.items.map(user => <li key={user.id}>{user.name}</li>)
      ))}
      {/* Invisible trigger div at the bottom */}
      <div ref={ref} style={{ height: '1px' }} />
    </div>
  );
};
```

---

### **32. Printing Content**

**Scenario:** Allowing a user to print a specific component (like an Invoice) without printing the entire app sidebar/nav.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **window.print()** | Opens the browser print dialog. Prints the entire page including sidebars and navigation. Usually looks messy. |
| **Moderate** | **CSS @media print** | Hiding navigation/sidebars using CSS media queries when the print dialog is open. Requires maintaining a separate CSS stylesheet. |
| **Advanced** | **Print Portal** | Renders the component to be printed into a hidden iframe or a dedicated print-only DOM node. Ensures perfect isolation and formatting. |

**Code Evolution:**

```jsx
// --- BASIC: Native Print (Messy) ---
const Invoice = () => {
  return (
    <div>
      <Sidebar />
      <Content>
        <h1>Invoice #123</h1>
        <button onClick={() => window.print()}>Print</button>
      </Content>
    </div>
  );
};

// --- MODERATE: CSS Media Queries (Standard) ---
// styles.css
@media print {
  .no-print { display: none !important; }
}

const Invoice = () => {
  return (
    <div>
      <Sidebar className="no-print" /> {/* Hidden on print */}
      <Content>
        <h1>Invoice #123</h1>
        <button className="no-print" onClick={() => window.print()}>Print</button>
      </Content>
    </div>
  );
};

// --- ADVANCED: Print Portal (Isolated) ---
import { useRef } from 'react';

const PrintButton = ({ contentRef }) => {
  const handlePrint = () => {
    const printWindow = window.open('', '', 'height=600,width=800');
    printWindow.document.write('<html><head><title>Print</title>');
    // Copy styles
    document.querySelectorAll('link, style').forEach(el => {
      printWindow.document.write(el.outerHTML);
    });
    printWindow.document.write('</head><body>');
    // Copy content
    printWindow.document.write(contentRef.current.innerHTML);
    printWindow.document.write('</body></html>');
    printWindow.document.close();
    printWindow.print();
  };

  return <button onClick={handlePrint}>Print Invoice</button>;
};
```

---

### **33. Accessibility (Screen Reader Announcements)**

**Scenario:** Notifying a screen reader user that an action occurred (e.g., "Item added to cart") without showing a visual popup.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Visual Only** | Updating text on the screen. A blind user might not focus on that area and misses the update. |
| **Moderate** | **aria-live Regions** | Adding a visually hidden div with `aria-live="polite"`. Screen readers announce when text inside changes. |
| **Advanced** | **Abstracted Announcer Hook** | A custom hook `useAnnouncer` that manages a global live region queue, preventing overlapping announcements. |

**Code Evolution:**

```jsx
// --- BASIC: Visual Update (Inaccessible) ---
const AddToCart = () => {
  const [msg, setMsg] = useState('');
  
  return (
    <div>
      <button onClick={() => setMsg('Added!')}>Add</button>
      <div>{msg}</div> {/* Screen reader might miss this if focus isn't here */}
    </div>
  );
};

// --- MODERATE: aria-live (Accessible) ---
const AddToCart = () => {
  return (
    <div>
      <button onClick={() => document.getElementById('status').innerText = 'Added!'}>
        Add
      </button>
      {/* aria-live tells the reader to interrupt and read this */}
      <div id="status" aria-live="polite" className="sr-only"></div>
    </div>
  );
};

// --- ADVANCED: Hook Pattern (Robust) ---
// useAnnouncer.js
export const useAnnouncer = () => {
  const announcerRef = useRef(document.getElementById('announcer'));

  const announce = (message) => {
    if (announcerRef.current) {
      announcerRef.current.textContent = ''; // Reset
      setTimeout(() => {
        announcerRef.current.textContent = message;
      }, 100);
    }
  };
  return announce;
};

// App Root (ensure this div exists)
<div id="announcer" aria-live="assertive" aria-atomic="true" className="sr-only" />

// Usage in component
const AddToCart = () => {
  const announce = useAnnouncer();
  return <button onClick={() => announce('Item added to cart')}>Add</button>;
};
```

---

### **34. Search Experience (Highlighting)**

**Scenario:** Searching a list and highlighting the matching text in the results.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Plain Text Display** | Shows the item if it matches. The user has to scan the text to find *where* the match is. |
| **Moderate** | **String Manipulation** | Splitting the string by the search term and manually wrapping the match in a `<span>` or `<mark>` tag. |
| **Advanced** | **Fuzzy Search Library (Fuse.js)** | Handles typos and partial matches. Uses a library to generate match indices, allowing for precise highlighting even with fuzzy results. |

**Code Evolution:**

```jsx
// --- BASIC: Plain Text (Unhelpful) ---
const Result = ({ text, query }) => {
  if (!text.includes(query)) return null;
  return <div>{text}</div>;
};

// --- MODERATE: Manual Highlight (Simple) ---
const Result = ({ text, query }) => {
  if (!query) return <div>{text}</div>;
  
  const parts = text.split(new RegExp(`(${query})`, 'gi'));
  
  return (
    <div>
      {parts.map((part, i) => 
        part.toLowerCase() === query.toLowerCase() 
          ? <mark key={i}>{part}</mark> 
          : part
      )}
    </div>
  );
};

// --- ADVANCED: Fuzzy Highlight (Smart) ---
import Fuse from 'fuse.js';

const Result = ({ item, query }) => {
  // Fuse.js provides match indices
  const fuse = new Fuse([item], { includeMatches: true, keys: ['text'] });
  const result = fuse.search(query)[0];

  if (!result) return <div>{item.text}</div>;

  return (
    <div>
      {result.matches[0].indices.map((range, i) => {
        const str = item.text.substring(range[0], range[1] + 1);
        // Logic to render marked vs unmarked based on indices
        return <mark key={i}>{str}</mark>; 
      })}
    </div>
  );
};
```

---

### **35. Side Effects (Timers/Intervals)**

**Scenario:** Running a timer (e.g., "Resend Code in 60s").

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **setInterval in Render** | Setting the interval directly. Often leads to multiple intervals running simultaneously if dependencies are wrong, or memory leaks if not cleaned. |
| **Moderate** | **useEffect Cleanup** | Properly storing the interval ID and calling `clearInterval` in the cleanup function. |
| **Advanced** | **Custom useInterval Hook** | A hook that dynamically adjusts to changing delays and pauses when the component is unmounted or the tab is inactive. |

**Code Evolution:**

```jsx
// --- BASIC: Leaky Interval (Buggy) ---
const Timer = () => {
  const [time, setTime] = useState(10);
  
  setInterval(() => {
    setTime(t => t - 1);
  }, 1000);

  return <div>{time}</div>;
};

// --- MODERATE: Cleanup (Correct) ---
const Timer = () => {
  const [time, setTime] = useState(10);

  useEffect(() => {
    const id = setInterval(() => {
      setTime(t => t - 1);
    }, 1000);
    
    return () => clearInterval(id); // Stop on unmount
  }, []);

  return <div>{time}</div>;
};

// --- ADVANCED: Dynamic Hook (Flexible) ---
const useInterval = (callback, delay) => {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (delay !== null) {
      const id = setInterval(() => savedCallback.current(), delay);
      return () => clearInterval(id);
    }
  }, [delay]);
};

// Usage
const Timer = () => {
  const [time, setTime] = useState(10);
  
  // Can dynamically change delay (e.g., pause by setting delay to null)
  useInterval(() => {
    setTime(t => t - 1);
  }, time > 0 ? 1000 : null);

  return <div>{time}</div>;
};
```

<!-- examples:start -->
## More examples & practice

The note shows pagination with `useInfiniteQuery(...)` left unfinished and several other patterns in a few lines. These examples give working TanStack Query v5 code for page and cursor paging, a print stylesheet, an announcer provider, safe search highlighting and a drift-free countdown.

### Example 1 — Page-number pagination that keeps the old page while loading
Without help, each page change shows an empty list while the next page loads. TanStack Query v5 keeps the previous data on screen with `placeholderData`.
```tsx
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";

type User = { id: number; name: string };
type UsersPage = { items: User[]; totalPages: number };

async function fetchUsers(page: number): Promise<UsersPage> {
  const res = await fetch(`/api/users?page=${page}&pageSize=10`);
  if (!res.ok) throw new Error("Failed to load users");
  return res.json();
}

export function UserList() {
  const [page, setPage] = useState(1);
  const { data, isPending, isError, isPlaceholderData } = useQuery({
    queryKey: ["users", page],
    queryFn: () => fetchUsers(page),
    placeholderData: keepPreviousData,   // v5 replacement for keepPreviousData: true
  });

  if (isPending) return <p>Loading...</p>;
  if (isError) return <p role="alert">Something went wrong.</p>;

  return (
    <div style={{ opacity: isPlaceholderData ? 0.6 : 1 }}>
      <ul>{data.items.map((u) => <li key={u.id}>{u.name}</li>)}</ul>
      <button onClick={() => setPage((p) => p - 1)} disabled={page === 1}>Prev</button>
      <span> Page {page} of {data.totalPages} </span>
      <button
        onClick={() => setPage((p) => p + 1)}
        disabled={isPlaceholderData || page >= data.totalPages}
      >
        Next
      </button>
    </div>
  );
}
```
**Why it matters:** the list dims instead of flashing empty, and "Next" is disabled while the new page is still a placeholder so users cannot skip pages by double-clicking.

### Example 2 — Cursor-based infinite scroll with a "Load more" fallback
The note leaves `useInfiniteQuery(...)` as dots. In v5 you must give `initialPageParam`, and cursor paging stays correct when rows are inserted while the user scrolls.
```tsx
import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useInView } from "react-intersection-observer";

type User = { id: number; name: string };
type Page = { items: User[]; nextCursor: string | null };

async function fetchUsers(cursor: string | null): Promise<Page> {
  const url = `/api/users?limit=20${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to load users");
  return res.json();
}

export function UserFeed() {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, status } = useInfiniteQuery({
    queryKey: ["users", "feed"],
    queryFn: ({ pageParam }) => fetchUsers(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,   // null means no more pages
  });

  const { ref, inView } = useInView({ rootMargin: "200px" }); // trigger a bit early

  useEffect(() => {
    if (inView && hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (status === "pending") return <p>Loading...</p>;
  if (status === "error") return <p role="alert">Could not load users.</p>;

  return (
    <>
      <ul>
        {data.pages.flatMap((p) => p.items).map((u) => <li key={u.id}>{u.name}</li>)}
      </ul>
      <div ref={ref} />
      {hasNextPage && (
        <button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
          {isFetchingNextPage ? "Loading..." : "Load more"}
        </button>
      )}
    </>
  );
}
```
**Why it matters:** the button gives keyboard and screen-reader users a way to load more, and the `isFetchingNextPage` check stops the observer from firing the same request many times.

### Example 3 — A print stylesheet for an invoice
The note says to hide the sidebar with a `no-print` class. A real invoice also needs page size, repeating table headers and no split rows.
```css
@page {
  size: A4;
  margin: 15mm;
}

@media print {
  nav,
  aside,
  .no-print {
    display: none !important;
  }

  body {
    background: #fff;
    color: #000;
  }

  .invoice thead {
    display: table-header-group;   /* repeat the header on every page */
  }

  .invoice tr,
  .invoice .totals {
    break-inside: avoid;           /* never split a row across pages */
  }

  a[href]::after {
    content: " (" attr(href) ")";  /* show link targets on paper */
  }
}
```
```tsx
// Give the PDF a good file name by setting the title only while printing
export function printWithTitle(title: string) {
  const previous = document.title;
  document.title = title;
  window.addEventListener("afterprint", () => { document.title = previous; }, { once: true });
  window.print();
}

export function PrintButton({ invoiceNo }: { invoiceNo: string }) {
  return (
    <button className="no-print" onClick={() => printWithTitle(`Invoice-${invoiceNo}`)}>
      Print
    </button>
  );
}
```
**Why it matters:** the browser's "Save as PDF" uses the page title as the file name, so users get `Invoice-123.pdf` instead of the app title.

### Example 4 — An announcer provider for screen readers
The note's `useAnnouncer` reads `document.getElementById` during render, when the element may not exist yet. A provider owns the live region and guarantees it is there.
```tsx
import {
  createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from "react";

const AnnouncerContext = createContext<(message: string) => void>(() => {});

export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState("");
  const timer = useRef<number | undefined>(undefined);

  const announce = useCallback((text: string) => {
    setMessage("");                                   // clear so repeated text is read again
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(text), 100);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <AnnouncerContext.Provider value={announce}>
      {children}
      <div aria-live="polite" aria-atomic="true" className="sr-only">{message}</div>
    </AnnouncerContext.Provider>
  );
}

export const useAnnouncer = () => useContext(AnnouncerContext);

export function SearchResults({ count }: { count: number }) {
  const announce = useAnnouncer();
  useEffect(() => { announce(`${count} results found`); }, [count, announce]);
  return <p>{count} results</p>;
}
```
```css
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
```
**Why it matters:** `polite` waits until the user finishes the current sentence. Use `assertive` (as in the note) only for urgent errors, because it interrupts speech.

### Example 5 — Safe search highlighting, plus Fuse.js match ranges
The note builds `new RegExp(query)` from user input, so typing `c++` or `(` throws an error. Escape it first. Splitting with a capture group also puts matches at odd indexes, so no lower-casing is needed.
```tsx
import Fuse from "fuse.js";
import { useMemo, type ReactNode } from "react";

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function Highlight({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const parts = text.split(new RegExp(`(${escapeRegExp(query)})`, "gi"));
  return (
    <>
      {parts.map((part, i) => (i % 2 === 1 ? <mark key={i}>{part}</mark> : part))}
    </>
  );
}

// Fuzzy version: Fuse returns [start, end] ranges (end is inclusive)
function Ranges({ text, ranges }: { text: string; ranges: readonly [number, number][] }) {
  const out: ReactNode[] = [];
  let last = 0;
  ranges.forEach(([start, end], i) => {
    if (start > last) out.push(text.slice(last, start));
    out.push(<mark key={i}>{text.slice(start, end + 1)}</mark>);
    last = end + 1;
  });
  out.push(text.slice(last));
  return <>{out}</>;
}

export function FuzzyList({ items, query }: { items: { id: number; name: string }[]; query: string }) {
  const fuse = useMemo(
    () => new Fuse(items, { keys: ["name"], includeMatches: true, threshold: 0.3 }),
    [items]
  );
  const results = query ? fuse.search(query) : items.map((item) => ({ item, matches: undefined }));

  return (
    <ul>
      {results.map(({ item, matches }) => (
        <li key={item.id}>
          <Ranges text={item.name} ranges={matches?.find((m) => m.key === "name")?.indices ?? []} />
        </li>
      ))}
    </ul>
  );
}
```
```text
query "c++"      -> "Learning <mark>C++</mark> basics"   (no crash)
query "reat" on "React" -> "R<mark>eact</mark>"
query "Raect" (typo)    -> Fuse still finds "React" and marks the matching letters
```
**Why it matters:** the Fuse instance is built once with `useMemo` (the note rebuilds it for every item on every render), and user input never reaches `RegExp` unescaped.

### Example 6 — A "Resend code in 60s" countdown that does not drift
Intervals in background tabs are throttled, so counting `time - 1` each tick can show the wrong value. Store a deadline and compute the remaining time from the clock.
```tsx
import { useCallback, useEffect, useState } from "react";

export function useCountdown(seconds: number) {
  const [deadline, setDeadline] = useState<number | null>(null);
  const [left, setLeft] = useState(0);

  const start = useCallback(() => setDeadline(Date.now() + seconds * 1000), [seconds]);

  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) setDeadline(null);
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [deadline]);

  return { left, start, running: deadline !== null };
}

export function ResendCode() {
  const { left, start, running } = useCountdown(60);
  return (
    <button
      disabled={running}
      onClick={() => { fetch("/api/send-code", { method: "POST" }); start(); }}
    >
      {running ? `Resend code in ${left}s` : "Resend code"}
    </button>
  );
}
```
```text
Click          -> "Resend code in 60s"
After 10 s     -> "Resend code in 50s"
Tab hidden 30 s, return -> "Resend code in 20s" (correct, not 30s late)
After 60 s     -> "Resend code" (enabled)
```
**Why it matters:** the deadline is the single source of truth, so throttled timers only delay the screen update, not the real countdown.

### Practice
1. In Example 1, what changes if you remove `placeholderData: keepPreviousData`?
   **Answer:** Each new page has a new query key with no cached data, so `isPending` becomes `true` and the list is replaced by "Loading..." on every page change.
2. Why does Example 2 check `!isFetchingNextPage` before calling `fetchNextPage()`?
   **Answer:** While a request is running, the sentinel can stay in view and the effect can run again. Without the check you could trigger duplicate requests for the same cursor.
3. Write the regex-escaping function's result for the input `a.b` and say why it matters.
   **Answer:** `escapeRegExp("a.b")` returns `a\.b`. Without it, `.` matches any character, so "axb" would be highlighted as a match.
<!-- examples:end -->
