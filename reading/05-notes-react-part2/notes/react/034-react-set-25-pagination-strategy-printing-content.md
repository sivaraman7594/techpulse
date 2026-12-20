<!-- part: Interview Q&A -->
# React set 25 - Pagination Strategy, Printing Content, Accessibility (Screen Reader Announcements), Search E…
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
