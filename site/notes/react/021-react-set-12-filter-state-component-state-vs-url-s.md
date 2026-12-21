<!-- part: Sets 10–16 — API, Data & Architecture Patterns -->
# React Interview Set 12 — URL Filters, useMediaQuery, Zod & DOMPurify
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Four topics: URL search params as filter state, useMediaQuery versus CSS hiding, schema validation with Zod, and sanitizing HTML with DOMPurify. Let the URL hold shareable state and never trust raw HTML.

```mermaid
flowchart LR
    A["User picks filter"] --> B["Update URL ?sort=price"]
    B --> C["useSearchParams reads URL"]
    C --> D["Render filtered list"]
    E["Refresh or share link"] --> C
```

### Key points
- **URL as state** - filters survive refresh, can be shared and work with back and forward.
- **useMediaQuery** - avoids rendering heavy components that CSS merely hides.
- **Zod** - one schema gives validation and TypeScript types.
- **dangerouslySetInnerHTML** - an XSS risk with untrusted content.
- **DOMPurify** - sanitizes HTML before rendering.
- **Server validation** - client validation is for UX; the server must validate again.

### Quick example
```tsx
import { useSearchParams } from "react-router-dom";

function Filters() {
  const [params, setParams] = useSearchParams();
  const category = params.get("category") ?? "all";
  return (
    <select value={category} onChange={e => setParams({ category: e.target.value })}>
      <option value="all">All</option>
      <option value="shoes">Shoes</option>
    </select>
  );
}
// Output: choosing Shoes changes the URL to ?category=shoes and survives refresh
```

> [!TIP]
> Say that URL state is ideal for anything a user might want to bookmark or share, such as filters, sort and page.
<!-- visual:end -->

Here are four more advanced comparisons focusing on **State Persistence, Responsive Logic, Validation Architecture, and Security**.

---

### **41. Filter State: Component State vs. URL Search Params**

**Basic (Component State):**
You manage filter inputs (e.g., "Sort by Price", "Category: Shoes") in local `useState`. If the user refreshes the page, the filters reset. If they share the link with a friend, the friend sees the default unfiltered view.

**Advanced (URL as State):**
You store the filters in the URL query string (e.g., `?sort=price&category=shoes`). The URL acts as the "Source of Truth". It is bookmarkable, shareable, and persists on refresh.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Persistence** | Lost on refresh | Survives refresh |
| **Shareability** | Impossible (Link is generic) | Perfect (Link contains exact state) |
| **Browser History** | Back button ignores filters | Back button undoes filters |

**Simplification Code:**

```jsx
// --- BASIC: Local State (Fragile) ---
const ProductList = () => {
  const [category, setCategory] = useState('all');
  
  // If I refresh, 'category' resets to 'all'
  useEffect(() => {
    fetch(`/api/products?cat=${category}`);
  }, [category]);

  return (
    <select onChange={(e) => setCategory(e.target.value)}>
      <option value="all">All</option>
      <option value="shoes">Shoes</option>
    </select>
  );
};

// --- ADVANCED: URL State (Resilient) ---
import { useSearchParams } from 'react-router-dom';

const ProductList = () => {
  // Reads/Writes directly to URL
  const [searchParams, setSearchParams] = useSearchParams();
  
  // Get 'category' from URL, default to 'all'
  const category = searchParams.get('category') || 'all';

  useEffect(() => {
    fetch(`/api/products?cat=${category}`);
  }, [category]);

  const handleChange = (e) => {
    const newCategory = e.target.value;
    if (newCategory === 'all') {
      searchParams.delete('category'); // Clean URL
    } else {
      searchParams.set('category', newCategory);
    }
    setSearchParams(searchParams);
  };

  return (
    <select value={category} onChange={handleChange}>
      <option value="all">All</option>
      <option value="shoes">Shoes</option>
    </select>
  );
};
```
**Why it simplifies:** You don't need to build a "Share this Search" button—the browser URL bar *is* that button. It also integrates natively with the browser's "Back" button, saving you from writing custom history logic.

---

### **42. Responsive Logic: CSS Hiding vs. `useMediaQuery`**

**Basic (CSS Display None):**
You render both the Mobile Menu and Desktop Menu into the DOM, then use CSS to hide one and show the other.
*   **Problem:** Both components mount and run their logic (e.g., event listeners, data fetching) even though one is invisible. This wastes resources.

**Advanced (JS Media Queries):**
You detect the screen size in JavaScript and *only* render the component that matches. The other component doesn't exist in the DOM.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **DOM Weight** | Heavy (Redundant nodes) | Light (Only necessary nodes) |
| **Performance** | Both components run logic | Only visible component runs |
| **CSS Complexity** | Requires override classes | Pure conditional rendering |

**Simplification Code:**

```jsx
// --- BASIC: CSS Hiding (Wasteful) ---
const Navbar = () => {
  return (
    <div>
      {/* Both exist in DOM. Both initialize. */}
      <div className="hidden md:block">
        <DesktopMenu />
      </div>
      <div className="block md:hidden">
        <MobileMenu />
      </div>
    </div>
  );
};

// --- ADVANCED: useMediaQuery (Efficient) ---
import { useMediaQuery } from 'react-responsive';

const Navbar = () => {
  const isDesktop = useMediaQuery({ minWidth: 768 });

  return (
    <div>
      {/* Only ONE is rendered */}
      {isDesktop ? <DesktopMenu /> : <MobileMenu />}
    </div>
  );
};
```
**Why it simplifies:** You prevent "jank" caused by invisible components doing heavy work in the background. It also keeps your CSS files smaller as you don't need complex display logic.

---

### **43. Validation: Imperative Rules vs. Schema Validation (Zod)**

**Basic (Imperative If/Else):**
You write a long chain of `if` statements to validate a form (e.g., "If email is empty, set error. If email doesn't have @, set error"). This is hard to read and becomes a nightmare to maintain as rules grow.

**Advanced (Declarative Schema):**
You define a "Schema" (a blueprint) of what valid data looks like. The validation engine runs the data against the schema automatically.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Code Structure** | Logic-heavy (How to validate) | Data-heavy (What is valid) |
| **Reusability** | Locked to this form | Shareable with API backend |
| **Complexity** | Grows linearly (more ifs) | Grows marginally (add line to schema) |

**Simplification Code:**

```jsx
// --- BASIC: Imperative Validation (Messy) ---
const validate = (values) => {
  const errors = {};
  
  if (!values.email) {
    errors.email = 'Required';
  } else if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(values.email)) {
    errors.email = 'Invalid email address';
  }

  if (!values.password) {
    errors.password = 'Required';
  } else if (values.password.length < 8) {
    errors.password = 'Must be 8 chars';
  }
  
  return errors;
};

// --- ADVANCED: Zod Schema (Clean) ---
import { z } from 'zod';

// Define the shape of your data
const UserSchema = z.object({
  email: z.string().min(1, "Required").email("Invalid email address"),
  password: z.string().min(8, "Must be 8 chars"),
  age: z.number().min(18, "Must be 18+").optional()
});

// Usage in React Hook Form
const { register, handleSubmit } = useForm({
  resolver: zodResolver(UserSchema) // Plug and play
});
```
**Why it simplifies:** You move validation out of your UI component entirely. You can share this Schema with your backend (Node.js) to ensure frontend and backend validation are perfectly synced without writing code twice.

---

### **44. Security: Dangerous HTML vs. Sanitization (DOMPurify)**

**Basic (dangerouslySetInnerHTML):**
You receive rich text (HTML) from an API (e.g., a CMS blog post) and render it directly. This opens up **XSS (Cross-Site Scripting)** attacks where malicious JavaScript can execute on your site.

**Advanced (Sanitization):**
You pass the HTML through a library (DOMPurify) that strips out `<script>` tags and malicious attributes before React renders it.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Security** | Vulnerable to XSS | Secure |
| **Trust** | Blindly trusts API | Trusts but verifies |
| **Risk** | Session hijacking | Safe rendering |

**Simplification Code:**

```jsx
// --- BASIC: Vulnerable (Dangerous) ---
const BlogPost = ({ content }) => {
  // If content contains <script>alert('hacked')</script>, it runs!
  return <div dangerouslySetInnerHTML={{ __html: content }} />;
};

// --- ADVANCED: Sanitized (Secure) ---
import DOMPurify from 'dompurify';

const BlogPost = ({ content }) => {
  // Strips scripts, iframes, onclick handlers, etc.
  const cleanContent = DOMPurify.sanitize(content);
  
  return <div dangerouslySetInnerHTML={{ __html: cleanContent }} />;
};
```
**Why it simplifies:** It allows you to safely render complex HTML content without manually parsing strings. You delegate the security burden to a trusted, widely audited library.

<!-- examples:start -->
## More examples & practice

These examples add multi-filter URL state with typed parsing, a `useMediaQuery` hook built on `useSyncExternalStore`, a Zod plus React Hook Form signup, and DOMPurify with a restricted allow-list.

### Example 1 — Several filters in the URL, parsed safely
The URL is user input. Anyone can type `?page=abc`, so parse and clamp values before using them, and reset the page when a filter changes.
```tsx
import { useSearchParams } from "react-router-dom";

const SORTS = ["price", "name", "newest"] as const;
type Sort = (typeof SORTS)[number];

export function useProductFilters() {
  const [params, setParams] = useSearchParams();

  const category = params.get("category") ?? "all";
  const sortParam = params.get("sort");
  const sort: Sort = SORTS.includes(sortParam as Sort) ? (sortParam as Sort) : "newest";
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);

  function update(changes: Record<string, string | null>, resetPage = true) {
    setParams(prev => {
      const next = new URLSearchParams(prev);                // do not mutate prev
      for (const [k, v] of Object.entries(changes)) {
        if (v === null || v === "") next.delete(k); else next.set(k, v);
      }
      if (resetPage) next.delete("page");                    // new filter -> back to page 1
      return next;
    }, { replace: true });                                   // do not fill history on every change
  }

  return { category, sort, page, update };
}

function Toolbar() {
  const { category, sort, page, update } = useProductFilters();
  return (
    <>
      <select value={category} onChange={e => update({ category: e.target.value === "all" ? null : e.target.value })}>
        <option value="all">All</option>
        <option value="shoes">Shoes</option>
      </select>
      <select value={sort} onChange={e => update({ sort: e.target.value })}>
        {SORTS.map(s => <option key={s} value={s}>{s}</option>)}
      </select>
      <button onClick={() => update({ page: String(page + 1) }, false)}>Next page</button>
    </>
  );
}
```
```text
/products?category=shoes&sort=price&page=3   -> category "shoes", sort "price", page 3
/products?sort=hacked&page=abc               -> sort "newest", page 1
```
**Why it matters:** links stay shareable, and bad URLs fall back to defaults instead of crashing.

### Example 2 — useMediaQuery with useSyncExternalStore
Instead of a library, the browser's `matchMedia` can feed React directly. `useSyncExternalStore` avoids tearing and handles server rendering through a fallback value.
```tsx
import { useCallback, useSyncExternalStore } from "react";

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    const mql = window.matchMedia(query);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,   // client snapshot
    () => false,                              // server snapshot
  );
}

export function Navbar() {
  const isDesktop = useMediaQuery("(min-width: 768px)");
  return isDesktop ? <DesktopMenu /> : <MobileMenu />;   // only one is mounted
}
```
```text
Window resized from 1000px to 600px -> the hook returns false -> DesktopMenu unmounts, MobileMenu mounts
```
> [!TIP]
> If only the layout differs (not what is mounted), plain CSS media queries are simpler and have no flash on first paint. Use the hook when the two versions are heavy or behave differently.

**Why it matters:** no extra dependency, and the component re-renders only when the query result actually flips.

### Example 3 — One Zod schema for the form, the types and the server
The schema gives validation messages, the TypeScript type, and a cross-field check (password confirmation).
```tsx
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

export const SignupSchema = z
  .object({
    email: z.string().min(1, "Required").email("Invalid email address"),
    password: z.string().min(8, "Must be 8 chars"),
    confirm: z.string(),
  })
  .refine(v => v.password === v.confirm, {
    message: "Passwords do not match",
    path: ["confirm"],                       // show the error on the confirm field
  });

export type SignupValues = z.infer<typeof SignupSchema>;

export function SignupForm({ onSubmit }: { onSubmit: (v: SignupValues) => Promise<void> }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<SignupValues>({ resolver: zodResolver(SignupSchema) });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <input type="email" placeholder="Email" {...register("email")} />
      {errors.email && <p role="alert">{errors.email.message}</p>}

      <input type="password" placeholder="Password" {...register("password")} />
      {errors.password && <p role="alert">{errors.password.message}</p>}

      <input type="password" placeholder="Confirm" {...register("confirm")} />
      {errors.confirm && <p role="alert">{errors.confirm.message}</p>}

      <button disabled={isSubmitting}>Create account</button>
    </form>
  );
}
```
The same schema runs on the server, because client checks are only for user experience:
```ts
// Node/Express handler
const result = SignupSchema.safeParse(req.body);
if (!result.success) return res.status(400).json(result.error.flatten().fieldErrors);
```
```json
{ "confirm": ["Passwords do not match"], "password": ["Must be 8 chars"] }
```
**Why it matters:** the rule "password has 8 characters" is written once and cannot drift between front end and back end.

### Example 4 — Sanitizing rich text with an allow-list
Default DOMPurify settings are good, but for a blog you usually know exactly which tags you accept. An allow-list is stricter.
```tsx
import DOMPurify from "dompurify";
import { useMemo } from "react";

const dirty = `<p>Hi <b>there</b></p><img src=x onerror="alert(1)"><script>steal()</script>`;

export function RichText({ html }: { html: string }) {
  const clean = useMemo(
    () => DOMPurify.sanitize(html, {
      ALLOWED_TAGS: ["p", "b", "i", "em", "strong", "a", "ul", "ol", "li"],
      ALLOWED_ATTR: ["href", "title"],
    }),
    [html],
  );
  return <div dangerouslySetInnerHTML={{ __html: clean }} />;
}

// <RichText html={dirty} />
```
```text
Input : <p>Hi <b>there</b></p><img src=x onerror="alert(1)"><script>steal()</script>
Output: <p>Hi <b>there</b></p>
```
> [!WARNING]
> Sanitize on the server too when you store HTML, and set a Content-Security-Policy header. Sanitizing is one layer, not the only one.

**Why it matters:** `useMemo` avoids sanitizing again on every render, and the allow-list removes anything you did not plan for.

### Practice
1. In Example 1, add a `q` search term to the URL that updates on every keystroke without adding history entries.
   **Answer:** `onChange={e => update({ q: e.target.value || null })}`. The `{ replace: true }` option inside `update` already prevents extra history entries.
2. In Example 4 links are allowed. How can you force every link to open in a new tab safely?
   **Answer:** add a DOMPurify hook that runs after attributes are sanitized, so you set the attributes yourself:
   ```ts
   DOMPurify.addHook("afterSanitizeAttributes", node => {
     if (node.tagName === "A") {
       node.setAttribute("target", "_blank");
       node.setAttribute("rel", "noopener noreferrer");
     }
   });
   ```
<!-- examples:end -->
