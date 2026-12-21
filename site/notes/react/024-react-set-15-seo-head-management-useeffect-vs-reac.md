<!-- part: Sets 10–16 — API, Data & Architecture Patterns -->
# React Interview Set 15 — React Helmet, Skeleton Screens & Normalization
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Questions 53 to 56 of the React series, each a basic vs advanced pair: `document.title` in useEffect vs React Helmet or Next.js Head for SEO, blocking script tags vs the Next.js Script component, spinners vs skeleton screens, and nested data vs normalized state. The theme is crawlable pages, non-blocking scripts, stable loading UX and consistent data.

```mermaid
flowchart LR
    A["React set 15"] --> Q53["53 SEO head"]
    A --> Q54["54 Third-party scripts"]
    A --> Q55["55 Loading UX"]
    A --> Q56["56 Relational data"]
    Q53 --> R53["useEffect title to Helmet"]
    Q54 --> R54["Blocking tag to lazyOnload Script"]
    Q55 --> R55["Spinner to skeleton"]
    Q56 --> R56["Nested objects to normalized by id"]
```

### Key points
- **useEffect for title**: imperative, client-only, can flash the old title and does not work for server-side rendering, so crawlers may miss it.
- **Helmet or Next.js Head**: declarative `<title>`, description and Open Graph tags co-located with the UI and SSR friendly.
- **Script tags in index.html**: a plain `<script>` blocks rendering and hurts Time to Interactive, and loads on every page.
- **Script component**: `<Script strategy="lazyOnload">` (or Partytown) loads scripts when idle and only on the routes that need them.
- **Spinners**: a generic spinner causes layout shift and feels slow.
- **Skeleton screens**: gray placeholders mimicking the real layout keep it stable and make waiting feel shorter, reducing rage clicks.
- **Nested data**: an author duplicated inside each post must be updated in every copy, risking desync.
- **Normalization**: store posts and authors in separate id-keyed maps with posts holding `authorId`; this is the basis of Redux and React Query caching.

### Quick example
```tsx
import { Helmet } from "react-helmet-async";

function BlogPost({ title, description }: { title: string; description: string }) {
  return (
    <>
      <Helmet>
        <title>{title} | My Blog</title>
        <meta name="description" content={description} />
        <meta property="og:title" content={title} />
      </Helmet>
      <h1>{title}</h1>
    </>
  );
}
// Output: head contains <title>Intro | My Blog</title> for title "Intro", also in SSR HTML
```

> [!TIP]
> For SEO questions, point out that client-only rendering is risky and that SSR or static generation gives crawlers real HTML; React 19 can also render title and meta tags natively.
<!-- visual:end -->

Here are four more advanced comparisons focusing on **SEO Management, Script Loading, Loading UX, and Data Architecture**.

---

### **53. SEO & Head Management: useEffect vs. React Helmet**

**Basic (Manual `document.title`):**
You use `useEffect` to change the page title or meta tags. This often causes a "flash" where the old title is visible before the new one updates. It also doesn't work well for Server-Side Rendering (SSR), which is critical for SEO.

**Advanced (React Helmet / Next.js Head):**
You use a dedicated component to declaratively manage the `<head>`. It works seamlessly with SSR, ensuring search engines see the correct title immediately.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Method** | Imperative DOM manipulation | Declarative Components |
| **SSR Support** | Broken (Client-side only) | Works perfectly |
| **Maintainability** | Logic scattered in components | Co-located with UI |

**Simplification Code:**

```jsx
// --- BASIC: Imperative (Client-Side Only) ---
const BlogPost = ({ title }) => {
  useEffect(() => {
    document.title = title;
    // Hard to manage meta tags this way
  }, [title]);

  return <h1>{title}</h1>;
};

// --- ADVANCED: Declarative (SEO Friendly) ---
import { Helmet } from 'react-helmet-async';
// OR import Head from 'next/head';

const BlogPost = ({ title, description }) => {
  return (
    <>
      <Helmet>
        <title>{title} | My Blog</title>
        <meta name="description" content={description} />
        <meta property="og:title" content={title} />
      </Helmet>
      <h1>{title}</h1>
    </>
  );
};
```
**Why it simplifies:** You treat the document head just like any other part of your React tree. You don't worry about the DOM API, and your app becomes SEO-ready without extra engineering.

---

### **54. Third-Party Scripts: Script Tags vs. Script Component**

**Basic (Index.html / useEffect):**
You paste `<script src="https://analytics.com/tracker.js">` into your `index.html`. This blocks the initial page render, slowing down your Time to Interactive. Or, you inject it via `useEffect`, which is hard to manage if the script is needed on specific routes only.

**Advanced (Next.js Script / Partytown):**
You use a specialized `<Script>` component that allows you to control loading strategies (lazy load, post-hydration) to prevent blocking the main thread.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Render Blocking** | High (Blocks main thread) | None (Async strategies) |
| **Control** | Global (Loads on every page) | Granular (Loads where needed) |
| **Performance Score** | Lower | Higher |

**Simplification Code:**

```jsx
// --- BASIC: Blocking Script (Slow) ---
// index.html
<head>
  <!-- This blocks rendering until downloaded -->
  <script src="https://maps.googleapis.com/maps/api/js"></script>
</head>

// --- ADVANCED: Strategy-Based (Fast) ---
import Script from 'next/script';

const MapPage = () => {
  return (
    <>
      {/* 'strategy="lazyOnload"' ensures this only loads when browser is idle */}
      <Script
        src="https://maps.googleapis.com/maps/api/js"
        strategy="lazyOnload"
        onLoad={() => console.log('Map script loaded')}
      />
      <div id="map">...</div>
    </>
  );
};
```
**Why it simplifies:** You gain precise control over performance trade-offs. You can prioritize critical scripts and delay non-critical ones (like chat widgets or analytics) without complex vanilla JS logic.

---

### **55. Loading UX: Spinners vs. Skeleton Screens**

**Basic (Loading Spinner):**
You show a generic "Loading..." spinner while data fetches. This causes "layout shift"—the content jumps around as it loads, disorienting the user.

**Advanced (Skeleton Loading):**
You display a "ghost" UI that mimics the shape of the content (gray boxes for text, circles for images). This creates a perception of speed and keeps the layout stable.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Layout Stability** | Low (Content jumps) | High (Stable structure) |
| **Perceived Speed** | Slow (Waiting for spinner) | Fast (Instant feedback) |
| **User Anxiety** | High (Uncertainty of result) | Low (Predictable outcome) |

**Simplification Code:**

```jsx
// --- BASIC: Spinner (Jumpy) ---
const Post = ({ isLoading, post }) => {
  if (isLoading) return <Spinner />;
  return (
    <div>
      <h2>{post.title}</h2>
      <p>{post.body}</p>
    </div>
  );
};

// --- ADVANCED: Skeleton (Smooth) ---
const PostSkeleton = () => (
  <div>
    {/* Mimics the structure of the real content */}
    <div className="animate-pulse bg-gray-200 h-6 w-3/4 rounded mb-4" />
    <div className="animate-pulse bg-gray-200 h-4 w-full rounded mb-2" />
    <div className="animate-pulse bg-gray-200 h-4 w-full rounded" />
  </div>
);

const Post = ({ isLoading, post }) => {
  return (
    <div>
      {isLoading ? <PostSkeleton /> : (
        <>
          <h2>{post.title}</h2>
          <p>{post.body}</p>
        </>
      )}
    </div>
  );
};
```
**Why it simplifies:** It improves the "perceived performance." Even if the API takes 2 seconds, the user feels like something is happening immediately, reducing frustration and "rage clicks."

---

### **56. Relational Data: Nested Fetching vs. Normalization**

**Basic (Nested Objects / Prop Drilling):**
You fetch a list of Posts, and each Post object contains an Author object. If you update the Author's name in one component, you have to manually find and update that author inside every single Post object in your state.

**Advanced (Normalized State):**
You store data "flat" (like a database). Authors are in one list, Posts are in another. Posts only store `authorId`. Updating an Author in one place updates every Post that references them instantly.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **State Shape** | Nested (Tree structure) | Flat (Lookup table) |
| **Updates** | Complex (Deep mapping) | Simple (ID lookup) |
| **Consistency** | Desync possible | Single source of truth |

**Simplification Code:**

```jsx
// --- BASIC: Nested State (Inconsistent) ---
const state = {
  posts: [
    { id: 1, title: 'Hello', author: { id: 1, name: 'Alice' } },
    { id: 2, title: 'World', author: { id: 1, name: 'Alice' } } // Duplicate data
  ]
};

// To change 'Alice' to 'Bob', you must iterate and update BOTH objects
state.posts = state.posts.map(p => 
  p.author.id === 1 ? { ...p, author: { ...p.author, name: 'Bob' }} : p
);


// --- ADVANCED: Normalized (Consistent) ---
// Using a library like 'normalizr' or manual normalization
const state = {
  posts: {
    entities: {
      1: { id: 1, title: 'Hello', author: 1 }, // Just the ID
      2: { id: 2, title: 'World', author: 1 }
    }
  },
  authors: {
    entities: {
      1: { id: 1, name: 'Alice' } // Defined ONCE
    }
  }
};

// To change 'Alice' to 'Bob', update ONE entry
state.authors.entities[1].name = 'Bob';
// Now both posts automatically reflect the new name!
```
**Why it simplifies:** It eliminates data synchronization bugs. This pattern is the foundation of Redux and React Query (which normalizes data internally), enabling complex applications where data relations remain consistent without manual merging.

<!-- examples:start -->
## More examples & practice

These examples add React 19 native metadata and Next.js `generateMetadata`, a `useScript` hook for plain React apps, a layout-matching skeleton with Suspense, and a normalized store with immutable updates.

### Example 1 — Metadata without a library (React 19 and Next.js)
React 19 hoists `<title>` and `<meta>` rendered anywhere in a component into the document head. In Next.js, the App Router has its own metadata API that runs on the server.
```tsx
// React 19 (client or server rendered), no Helmet needed
export function BlogPost({ title, description }: { title: string; description: string }) {
  return (
    <article>
      <title>{`${title} | My Blog`}</title>
      <meta name="description" content={description} />
      <meta property="og:title" content={title} />
      <h1>{title}</h1>
    </article>
  );
}
```
```tsx
// Next.js 15 App Router: app/blog/[slug]/page.tsx
import type { Metadata } from "next";
import { getPost } from "@/lib/posts";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  return {
    title: `${post.title} | My Blog`,
    description: post.excerpt,
    openGraph: { title: post.title, type: "article" },
  };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const post = await getPost(slug);
  return <h1>{post.title}</h1>;
}
```
```text
<head> in the server HTML:
<title>Intro to React | My Blog</title>
<meta name="description" content="A short intro">
```
**Why it matters:** crawlers that do not run JavaScript still see the right title, because the tags are part of the first HTML response.

### Example 2 — Loading a third-party script only where it is needed
In Next.js use the `Script` component. In a plain Vite app you can write a small hook that loads the script once and reports its status.
```tsx
// Next.js: load after the page is idle, only on this route
import Script from "next/script";

export default function MapPage() {
  return (
    <>
      <Script
        src="https://maps.example.com/api.js"
        strategy="lazyOnload"          // other options: "afterInteractive" (default), "beforeInteractive"
        onLoad={() => console.log("map script ready")}
      />
      <div id="map" style={{ height: 400 }} />
    </>
  );
}
```
```tsx
// Vite / plain React: useScript.ts
import { useEffect, useState } from "react";

export function useScript(src: string): "loading" | "ready" | "error" {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    const el = existing ?? Object.assign(document.createElement("script"), { src, async: true });

    if (el.dataset.loaded === "true") { setStatus("ready"); return; }

    const onLoad = () => { el.dataset.loaded = "true"; setStatus("ready"); };
    const onError = () => setStatus("error");
    el.addEventListener("load", onLoad);
    el.addEventListener("error", onError);
    if (!existing) document.body.appendChild(el);

    return () => {
      el.removeEventListener("load", onLoad);
      el.removeEventListener("error", onError);
    };
  }, [src]);

  return status;
}

// const status = useScript("https://maps.example.com/api.js");
// if (status !== "ready") return <p>Loading map...</p>;
```
**Why it matters:** the script is downloaded once, never blocks the first render, and only on pages that call the hook.

### Example 3 — A skeleton that matches the real layout, with Suspense
A skeleton prevents layout shift only if it has the same size as the content. Suspense shows it while a query is loading, with no `isLoading` ternaries in the component.
```tsx
import { Suspense } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";

interface Post { id: number; title: string; body: string }

function PostView({ id }: { id: number }) {
  const { data } = useSuspenseQuery({
    queryKey: ["posts", id],
    queryFn: async (): Promise<Post> => {
      const res = await fetch(`/api/posts/${id}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
  });
  return (
    <article className="post">
      <h2 className="post-title">{data.title}</h2>
      <p className="post-body">{data.body}</p>
    </article>
  );
}

function PostSkeleton() {
  return (
    <div className="post" aria-busy="true" aria-label="Loading post">
      <div className="skeleton post-title" />
      <div className="skeleton post-body" />
    </div>
  );
}

export function PostPage({ id }: { id: number }) {
  return (
    <Suspense fallback={<PostSkeleton />}>
      <PostView id={id} />
    </Suspense>
  );
}
```
```css
.post-title { height: 1.75rem; margin-bottom: 1rem; }
.post-body  { min-height: 6rem; }              /* same reserved height in both states */
.skeleton {
  background: linear-gradient(90deg, #e5e7eb 25%, #f3f4f6 50%, #e5e7eb 75%);
  background-size: 200% 100%;
  border-radius: 4px;
  animation: shimmer 1.2s infinite;
}
@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
@media (prefers-reduced-motion: reduce) { .skeleton { animation: none; } }
```
> [!TIP]
> Wrap the `Suspense` in an error boundary too, because a failed query with `useSuspenseQuery` throws during render.

**Why it matters:** the title and body keep the same height before and after loading, so nothing jumps.

### Example 4 — Normalize once, update once, with immutable state
The note changes `state.authors.entities[1].name = 'Bob'` directly. In React state that mutation would not trigger a re-render. Here is the same idea with immutable updates and a selector that joins the data again.
```ts
interface Author { id: number; name: string }
interface Post { id: number; title: string; authorId: number }
interface ApiPost { id: number; title: string; author: Author }

function normalize(apiPosts: ApiPost[]) {
  const postsById: Record<number, Post> = {};
  const authorsById: Record<number, Author> = {};
  for (const p of apiPosts) {
    authorsById[p.author.id] = p.author;                       // overwritten, never duplicated
    postsById[p.id] = { id: p.id, title: p.title, authorId: p.author.id };
  }
  return { postsById, authorsById, postIds: apiPosts.map(p => p.id) };
}
type Store = ReturnType<typeof normalize>;

const renameAuthor = (s: Store, id: number, name: string): Store => ({
  ...s,
  authorsById: { ...s.authorsById, [id]: { ...s.authorsById[id], name } },
});

const selectPosts = (s: Store) =>
  s.postIds.map(id => {
    const post = s.postsById[id];
    return { ...post, authorName: s.authorsById[post.authorId].name };
  });

const api: ApiPost[] = [
  { id: 1, title: "Hello", author: { id: 1, name: "Alice" } },
  { id: 2, title: "World", author: { id: 1, name: "Alice" } },
];

let store = normalize(api);
store = renameAuthor(store, 1, "Bob");           // one change
console.log(selectPosts(store));
```
```text
[
  { id: 1, title: 'Hello', authorId: 1, authorName: 'Bob' },
  { id: 2, title: 'World', authorId: 1, authorName: 'Bob' }
]
```
**Why it matters:** the author exists once, so both posts show "Bob" after a single update. Redux Toolkit's `createEntityAdapter` generates this same `ids` and `entities` structure for you.

### Practice
1. In Example 3, how many skeleton lines should a list of 5 comments show while loading?
   **Answer:** 5 skeleton items with the same height as a real comment, for example `Array.from({ length: 5 }, (_, i) => <CommentSkeleton key={i} />)`. Index keys are fine because the list is static.
2. Add a `deleteAuthor` rule to Example 4 that removes the author and all of their posts.
   **Answer:**
   ```ts
   const deleteAuthor = (s: Store, id: number): Store => {
     const postIds = s.postIds.filter(pid => s.postsById[pid].authorId !== id);
     const postsById = Object.fromEntries(postIds.map(pid => [pid, s.postsById[pid]]));
     const { [id]: _removed, ...authorsById } = s.authorsById;
     return { postsById, authorsById, postIds };
   };
   ```
<!-- examples:end -->
