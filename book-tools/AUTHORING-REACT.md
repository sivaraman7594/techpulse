# React Living Book — extra rules (read AUTHORING.md first, it still applies)

Files: `C:\Users\Dev\TechPulse\site\book\react\chapters\NN-name.js` (names fixed in `site\book\react\index.html`).
Book settings: `site\book\react\book.config.js` (parts 1–19, tab labels: arch → "Live diagram", cost → "Budget").
There is no React reference chapter yet: match the depth/structure of the Azure reference chapter
`site\book\azure\chapters\07-messaging.js`, translated to React.

## Content standard
- Current React (2026): **React 19** is the baseline — `use`, Actions, `useActionState`, `useFormStatus`,
  `useOptimistic`, `ref` as a prop (forwardRef no longer needed), `<Context>` as provider, document metadata,
  React Compiler (automatic memoisation), Server Components / Server Functions (`'use server'`), `react-dom/client`
  `createRoot`/`hydrateRoot`. Mention what changed from 18 where useful. Create React App is deprecated — use Vite or
  a framework (Next.js, React Router v7 framework mode). Class components only as "legacy you will meet".
- Practical and logical: why → mental model → code → pitfalls. Plain English, real-life analogies, Indian audience
  is fine but examples generic (shop, dashboard, todo, chat). No real company/person names.
- Be accurate on library APIs (TanStack Query v5, React Router v7, Redux Toolkit 2, Zustand 5, React Hook Form 7,
  Zod, Vitest, React Testing Library, Playwright, Next.js App Router). If unsure of an exact API, describe it rather
  than inventing signatures. Links to react.dev / official docs.

## Live diagram (`arch`) for React
Same diagram schema and simulator. Model **flows of events, renders and data**, e.g.:
- click events (source) → event handler → state update queue (`queue: true`) → render of App → child components
  (use `fanout: true` on a parent to show props flowing to all children; a `memo` child can be modelled with a
  link `w` or as a separate quick node) → commit to DOM → browser paint.
- component → cache (TanStack Query) → network → API (`sync: true`), `retries` on the query node, `fail` link to an
  Error Boundary / error UI node (`kind: 'dlq'`), scenarios: API down, slow network, cache disabled, 10× users.
- Suspense: component → suspends → fallback → resolved data.
- Server Components: browser → server (RSC render) → stream → hydrate.
Labels default to started / completed / waiting / retries / errors / dropped; override per diagram with
`labels: { sent: 'clicks', done: 'paints', ... }`. Node `kind` meanings are the same (`ext` for network/API,
`store` for DOM/cache, `dlq` for error boundary/fallback UI).

## Try it (`playground`) — required: 2–4 per chapter
```js
playground: [{ title: 'Counter with useState', desc: 'HTML', try: ['Change X…', 'Add Y…'], code: `const { useState } = React;

function App() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(c => c + 1)}>Clicked {count} times</button>;
}` }]
```
Rules (the validator compiles every snippet with Babel and fails on violations):
- The runtime is **React 18.3 UMD + Babel** in a sandboxed iframe (offline). Globals: `React`, `ReactDOM`.
  Get hooks with `const { useState, useEffect } = React;`. **No `import`/`export`, no `createRoot`** — the runner
  renders `<App />` into `#root` for you. Define `function App()`.
- Only APIs that exist in React 18.3 can run (useState, useReducer, useEffect, useLayoutEffect, useRef, useMemo,
  useCallback, useContext, createContext, memo, lazy+Suspense, useTransition, useDeferredValue, useId,
  useSyncExternalStore, useImperativeHandle, forwardRef, Fragment, StrictMode, createPortal via ReactDOM,
  Profiler). For React 19-only APIs (use, useActionState, useOptimistic, useFormStatus, Server Components) show
  the code in Read/Build sections instead, and in the playground use an 18-compatible equivalent if helpful.
- No external libraries or network in the playground (no fetch to real APIs). Simulate APIs with
  `new Promise(r => setTimeout(() => r(data), 800))` and random failures.
- `console.log` output appears in the Console panel — use it to show render counts / effect order.
- Inline styles or a `<style>{`...`}</style>` element inside App are fine. Keep each snippet under ~60 lines.
- Inside a chapter file the code is a JS template literal: never write `${` in JSX template strings — use string
  concatenation or `'' + x` instead, and escape backticks.

## Budget (`cost`)
Use it for **performance budgets** (`measure` mode: bundle KB → download/parse ms on 4G/3G, number of re-renders
× render ms, images) or **hosting cost** (money mode: Azure Static Web Apps Free/Standard, App Service, Vercel
Pro, Netlify, CDN egress). Prices approximate, editable.

## Build
Use `shell` (npm/pnpm/npx commands), `code` (files), `config` (vite.config, tsconfig, eslint), `test`, `steps`.
Build steps should produce a working mini-project for the chapter topic.

## Check your work
```powershell
...validate.html?book=react&only=01-foundations
```
(otherwise same commands as AUTHORING.md; for screenshots use `/site/book/react/index.html?theme=light#/c/<id>/play`)
