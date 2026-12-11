BOOK.add({
  id: 'performance', part: 11, order: 1, icon: '⚡', minutes: 45,
  title: 'Performance',
  tagline: 'Measure first: Web Vitals, the Profiler, fewer renders, virtual lists, code splitting, images and server rendering.',
  summary: 'A fast React app is almost never about clever tricks. It is about <b>measuring</b> the right thing (load speed, interaction speed, layout stability), finding the <b>one big cause</b> (too much JavaScript, a slow component, a huge list, a late image), and fixing that. This chapter gives you the tools, the mental model and the fixes, in the order you should apply them.',
  analogy: 'Performance is like a restaurant. <b>Load time</b> is how long until the first dish arrives (LCP). <b>Responsiveness</b> is how fast the waiter reacts when you wave (INP). <b>Stability</b> is whether the table keeps moving while you eat (CLS). You do not fix a slow restaurant by guessing: you time the kitchen, find the slow station, and fix that. Re-hiring every cook (rewriting with memo everywhere) is rarely the answer.',
  points: [
    '<b>Measure first.</b> Use Lighthouse, the Chrome Performance panel, the React DevTools Profiler and real-user data. Optimising without a measurement is guessing.',
    'Core Web Vitals: <b>LCP</b> (loading, good ≤ 2.5 s), <b>INP</b> (responsiveness, good ≤ 200 ms), <b>CLS</b> (layout stability, good ≤ 0.1).',
    'Most slow React apps have one of four problems: <b>too much JavaScript</b>, <b>a slow render</b>, <b>a huge list</b>, or <b>late/heavy images and data</b>.',
    '<b>State colocation</b> (keep state close to where it is used) and splitting components fix more re-render problems than <code>memo</code>.',
    'The <b>React Compiler</b> (stable since late 2025) memoises automatically, so manual <code>useMemo</code>/<code>useCallback</code>/<code>memo</code> become the exception.',
    '<b>Virtualise</b> long lists (TanStack Virtual, react-window): render only the rows on screen.',
    '<b>Code-split</b> by route and for heavy widgets; ship less JavaScript. <b>Transitions</b> (<code>useTransition</code>, <code>useDeferredValue</code>) keep typing smooth while heavy updates run.',
    '<b>Server rendering</b> (SSR/SSG, Server Components) puts real content in the first HTML response and usually improves LCP.',
  ],
  read: [
    { h: 'Step 0: what does "slow" mean?', p: `
      <p>"Slow" is three different problems with three different fixes:</p>
      <table><tr><th>Problem</th><th>Metric</th><th>Good</th><th>Typical cause</th><th>Fix direction</th></tr>
      <tr><td>The page appears late</td><td><b>LCP</b> Largest Contentful Paint</td><td>≤ 2.5 s</td><td>Big JS bundle, slow server, late hero image, data waterfalls</td><td>Less JS, SSR, preload the image, parallel fetching</td></tr>
      <tr><td>Taps and typing feel laggy</td><td><b>INP</b> Interaction to Next Paint</td><td>≤ 200 ms</td><td>Long tasks on the main thread: heavy renders, big lists, expensive handlers</td><td>Fewer/lighter renders, transitions, virtualisation, move work off the main thread</td></tr>
      <tr><td>Things jump around</td><td><b>CLS</b> Cumulative Layout Shift</td><td>≤ 0.1</td><td>Images without size, late-loading banners, font swaps</td><td>Reserve space, set width/height, stable skeletons</td></tr></table>
      <p>Poor thresholds are LCP over 4 s, INP over 500 ms and CLS over 0.25. These are measured at the 75th percentile of <b>real users</b>, so a fast laptop hides the problem: test on a mid-range Android phone with CPU throttling (4× slowdown) and "Fast 4G" network.</p>
      <p><b>Lab vs field data:</b> Lighthouse and DevTools are <i>lab</i> data (one device, repeatable). Real-user monitoring (the <code>web-vitals</code> library sending numbers to your analytics, Chrome UX Report, Application Insights) is <i>field</i> data. Use lab to debug, field to know whether users are actually suffering.</p>` },
    { h: 'The tools', p: `
      <ul>
        <li><b>Lighthouse</b> (Chrome DevTools or CLI): a quick score and a list of opportunities. Run it in an incognito window, on a production build.</li>
        <li><b>Chrome DevTools → Performance panel:</b> record a page load or an interaction. Look for <b>long tasks</b> (red corners, over 50 ms), the main thread flame chart, layout and paint costs, and the network waterfall. Use CPU 4× slowdown.</li>
        <li><b>React DevTools → Profiler:</b> record, interact, then see which components rendered, how long each took and <b>why</b> (enable "Record why each component rendered"). "Highlight updates when components render" flashes boxes live. Newer React versions also add React-specific tracks inside the Chrome Performance panel; check the current docs for your version.</li>
        <li><b>Network panel:</b> request waterfall, sizes, caching, compression.</li>
        <li><b>Bundle analysers:</b> <code>rollup-plugin-visualizer</code> (Vite), <code>@next/bundle-analyzer</code>, <code>source-map-explorer</code>. They show which package is eating KB.</li>
        <li><b>In code:</b> <code>web-vitals</code> (<code>onLCP</code>, <code>onINP</code>, <code>onCLS</code>), <code>&lt;Profiler onRender&gt;</code> for custom timings, <code>performance.mark/measure</code>.</li>
        <li><b>Always profile the production build</b> (<code>npm run build</code> + <code>preview</code>): development mode is much slower because of extra checks and StrictMode double rendering.</li>
      </ul>
<pre><code>// real-user monitoring in 6 lines
import { onLCP, onINP, onCLS } from 'web-vitals';
function send(metric) {
  navigator.sendBeacon('/vitals', JSON.stringify({ name: metric.name, value: metric.value, id: metric.id }));
}
onLCP(send); onINP(send); onCLS(send);</code></pre>` },
    { h: 'How a React update reaches the screen (and where time goes)', p: `
      <p>Every interaction passes the same pipeline. Time can be lost at each step:</p>
      <ol>
        <li><b>Event handler</b> runs (your code). Slow handler = slow INP.</li>
        <li><b>State update</b> is queued; React batches several updates into one render.</li>
        <li><b>Render phase:</b> React calls your components to compute the new tree. Cost grows with the number of components that re-render and what each one computes.</li>
        <li><b>Commit phase:</b> React applies the minimal DOM changes. Cost grows with how many DOM nodes change.</li>
        <li><b>Browser:</b> style, layout, paint. Cost grows with the DOM size.</li>
      </ol>
      <p>Open the <b>Live diagram</b> tab: it shows this pipeline with a slow component and a long list as scenarios. The rule: <b>do less work, less often</b>. Fewer components re-render, each does less, and the DOM stays small.</p>
      <p>Also remember the <b>key fact about renders</b>: a component re-renders when its state changes or its <b>parent re-renders</b> (even if the props are identical). A render is not a DOM update: React compares and only touches the DOM if something changed. Renders are usually cheap; they only matter when they are slow or very numerous.</p>` },
    { h: 'Avoid unnecessary work: colocate state first', p: `
      <p>Before you reach for <code>memo</code>, look at <b>where the state lives</b>. If an input\'s text is stored in the page component, each keystroke re-renders the whole page. Move the state down into the component that needs it.</p>
<pre><code>// slow: typing re-renders HeavyChart on every key
function Page() {
  const [text, setText] = useState('');
  return (&lt;&gt;
    &lt;input value={text} onChange={e =&gt; setText(e.target.value)} /&gt;
    &lt;HeavyChart /&gt;
  &lt;/&gt;);
}

// fix 1: colocate - the state moves into its own component
function SearchBox() {
  const [text, setText] = useState('');
  return &lt;input value={text} onChange={e =&gt; setText(e.target.value)} /&gt;;
}
function Page() { return (&lt;&gt;&lt;SearchBox /&gt;&lt;HeavyChart /&gt;&lt;/&gt;); }

// fix 2: pass the slow part as children (it is created by the parent, so it does not re-render)
function Typing({ children }) {
  const [text, setText] = useState('');
  return (&lt;&gt;&lt;input value={text} onChange={e =&gt; setText(e.target.value)} /&gt;{children}&lt;/&gt;);
}
&lt;Typing&gt;&lt;HeavyChart /&gt;&lt;/Typing&gt;</code></pre>
      <ul>
        <li><b>Derive, do not store:</b> compute filtered lists and totals during render instead of copying them into state plus an effect.</li>
        <li><b>Do not put frequently changing values in context</b> if many components read it; split the context or use a store with selectors (Zustand) so only subscribers re-render.</li>
        <li><b>Stable keys, no random keys:</b> <code>key={Math.random()}</code> remounts every row on each render.</li>
        <li><b>Avoid creating work in render:</b> sorting 10,000 items or building big objects on every render is the typical slow render; compute once or memoise.</li>
      </ul>` },
    { h: 'memo, useMemo, useCallback and the React Compiler', p: `
      <p>These are tools to <b>skip</b> work when inputs are unchanged:</p>
      <table><tr><th>Tool</th><th>Skips</th><th>Use when</th></tr>
      <tr><td><code>React.memo(Component)</code></td><td>Re-rendering a component if its props are shallow-equal</td><td>An expensive child receives the same props while its parent re-renders often</td></tr>
      <tr><td><code>useMemo(() =&gt; value, deps)</code></td><td>Recomputing a value</td><td>A genuinely expensive calculation (measure it!), or an object/array passed to a memoised child</td></tr>
      <tr><td><code>useCallback(fn, deps)</code></td><td>Creating a new function identity</td><td>A function passed to a memoised child or used in an effect dependency list</td></tr></table>
      <p><b>React Compiler</b> is a build-time tool (a Babel plugin) that analyses your components and inserts this memoisation for you, as long as you follow the Rules of React (pure render, no mutation of props/state). With it enabled you can mostly delete hand-written <code>useMemo</code>/<code>useCallback</code>/<code>memo</code>. Keep them only where the compiler cannot help, or where you need an exact identity guarantee (for example effect dependencies).</p>
<pre><code>// vite.config.js (React Compiler)
import react from '@vitejs/plugin-react';
export default {
  plugins: [react({ babel: { plugins: [['babel-plugin-react-compiler', {}]] } })],
};
// npm i -D babel-plugin-react-compiler   (and enable the compiler lint rules in eslint-plugin-react-hooks)</code></pre>
      <p class="note"><b>Rule:</b> memoisation has a cost too (comparing props, storing values). Use it only where the Profiler shows a slow or very frequent render. Wrapping every component in <code>memo</code> by habit makes code harder to read with little gain. See the Memo & hooks chapter for details.</p>` },
    { h: 'Long lists: virtualisation', p: `
      <p>Rendering 10,000 rows means 10,000 components and maybe 100,000 DOM nodes: slow to render, slow to scroll, slow to update. <b>Virtualisation</b> (windowing) renders only the rows visible in the viewport plus a small buffer and fakes the scrollbar with a tall spacer.</p>
<pre><code>import { useVirtualizer } from '@tanstack/react-virtual';

function BigList({ rows }) {
  const parentRef = useRef(null);
  const v = useVirtualizer({
    count: rows.length,
    getScrollElement: () =&gt; parentRef.current,
    estimateSize: () =&gt; 48,        // px per row (use measureElement for variable heights)
    overscan: 6,                   // extra rows above/below
  });
  return (
    &lt;div ref={parentRef} style={{ height: 480, overflow: 'auto' }}&gt;
      &lt;div style={{ height: v.getTotalSize(), position: 'relative' }}&gt;
        {v.getVirtualItems().map(item =&gt; (
          &lt;div key={item.key} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: item.size, transform: 'translateY(' + item.start + 'px)' }}&gt;
            {rows[item.index].name}
          &lt;/div&gt;
        ))}
      &lt;/div&gt;
    &lt;/div&gt;
  );
}</code></pre>
      <ul>
        <li><b>TanStack Virtual</b>: headless, flexible (lists, grids, variable sizes, horizontal). <b>react-window</b> (and its larger sibling react-virtualized): ready-made list/grid components; check the docs because the newer major version changed its API.</li>
        <li>Alternatives before virtualising: <b>pagination</b>, "load more", server-side filtering, or <code>content-visibility: auto</code> in CSS for long static content.</li>
        <li>Trade-offs: browser "find in page" cannot see off-screen rows; accessibility needs care (<code>aria-rowcount</code>, <code>aria-rowindex</code> for tables and grids); keep row components cheap.</li>
        <li>Table libraries (TanStack Table) handle the data model; combine with a virtualiser for big grids.</li>
      </ul>` },
    { h: 'Keep the main thread responsive: transitions and deferred values', p: `
      <p>Some updates are inherently heavy (filtering 20,000 items, rendering a big chart). React lets you mark them as <b>non-urgent</b> so that typing and clicking stay instant.</p>
<pre><code>// useTransition: mark the heavy state update as a transition
const [query, setQuery] = useState('');
const [filter, setFilter] = useState('');
const [isPending, startTransition] = useTransition();

function onChange(e) {
  setQuery(e.target.value);                       // urgent: the input updates immediately
  startTransition(() =&gt; setFilter(e.target.value));   // non-urgent: the list may lag, and can be interrupted
}

// useDeferredValue: same idea when you only receive the value
const deferredQuery = useDeferredValue(query);
const results = useMemo(() =&gt; slowFilter(items, deferredQuery), [deferredQuery]);</code></pre>
      <ul>
        <li>Transitions make rendering <b>interruptible</b>: if the user types again, React drops the stale render. This improves INP because input handling is not blocked by a long render.</li>
        <li>They do not make the work cheaper. If a render takes 400 ms, it still takes 400 ms; it just no longer blocks input. Combine with memoisation/virtualisation.</li>
        <li>For truly CPU-heavy tasks (parsing a big CSV, image processing) use a <b>Web Worker</b> (<code>new Worker(new URL('./w.js', import.meta.url), { type: 'module' })</code>, or the Comlink library) to keep the UI thread free.</li>
        <li>Break long event handlers: do the minimum first (update UI), defer the rest with <code>setTimeout</code>, <code>requestIdleCallback</code> or <code>scheduler.yield()</code> where supported.</li>
        <li><b>Debounce</b> expensive reactions to typing (server search): 250–400 ms, and cancel stale requests.</li>
      </ul>` },
    { h: 'Ship less JavaScript: code splitting and bundle hygiene', p: `
      <p>JavaScript is the most expensive byte on the web: it must be downloaded, parsed, compiled and executed, mostly on a phone CPU. Typical plan:</p>
      <ol>
        <li><b>Analyse</b> the production bundle with a visualiser. Find the top 5 packages.</li>
        <li><b>Split by route:</b> <code>React.lazy(() =&gt; import('./Reports'))</code> inside <code>&lt;Suspense&gt;</code>, or router <code>lazy</code> (frameworks do this automatically).</li>
        <li><b>Split heavy widgets:</b> chart libraries, rich text editors, maps, PDF viewers, markdown: load them when the user opens that feature.</li>
        <li><b>Prefer lighter libraries:</b> <code>date-fns</code> or the native <code>Intl</code> API instead of moment; import single functions (<code>lodash-es</code> or native methods); avoid pulling a whole UI kit for one button.</li>
        <li><b>Tree-shaking works only with ES modules and named imports.</b> Avoid <code>import * as</code> of huge libraries and barrel files that re-export everything.</li>
        <li><b>Remove dead code:</b> unused dependencies, polyfills for browsers you no longer support (check your <code>browserslist</code>).</li>
        <li><b>Compress and cache:</b> Brotli or gzip on the server/CDN, hashed file names with <code>Cache-Control: immutable</code>, HTTP/2 or HTTP/3.</li>
        <li><b>Prefetch the next route</b> on hover or when idle so navigation feels instant.</li>
      </ol>
<pre><code>const Reports = React.lazy(() =&gt; import('./Reports'));

&lt;Suspense fallback={&lt;Skeleton /&gt;}&gt;
  &lt;Reports /&gt;
&lt;/Suspense&gt;

// prefetch on hover
&lt;a onMouseEnter={() =&gt; import('./Reports')} href="/reports"&gt;Reports&lt;/a&gt;</code></pre>
      <p>Set a <b>performance budget</b>: for example "initial JavaScript under 170 KB gzip for the landing page" and fail the CI build if it grows. The Budget tab lets you play with the numbers.</p>` },
    { h: 'Images, fonts and layout stability', p: `
      <ul>
        <li><b>LCP image:</b> usually the hero image or a headline. Do <b>not</b> lazy-load it; give it <code>fetchpriority="high"</code> (React 19 supports <code>fetchPriority</code> on <code>&lt;img&gt;</code>) and preload it in the document head. Serve the right size with <code>srcset</code> and <code>sizes</code>.</li>
        <li><b>Other images:</b> <code>loading="lazy"</code>, <code>decoding="async"</code>, modern formats (WebP/AVIF), correct dimensions, an image CDN/transform service. Next.js <code>&lt;Image&gt;</code> automates much of this.</li>
        <li><b>Always set <code>width</code> and <code>height</code></b> (or CSS <code>aspect-ratio</code>) so the browser reserves space: this is the cheapest CLS fix.</li>
        <li><b>Fonts:</b> self-host, subset, use WOFF2 and variable fonts, <code>font-display: swap</code> (or <code>optional</code>), preload the one or two critical files, and match fallback metrics (<code>size-adjust</code>) to reduce the jump.</li>
        <li><b>Skeletons and reserved space</b> for async content (ads, banners, embeds); never insert content above what the user is reading.</li>
        <li><b>Third-party scripts</b> (analytics, chat, tag managers) are a top cause of poor INP. Load them late (<code>async</code>/<code>defer</code>, after interaction) and audit them.</li>
        <li>React 19 hoists <code>&lt;link rel="preload"&gt;</code>, <code>&lt;title&gt;</code> and <code>&lt;meta&gt;</code> rendered inside components into the head, and offers resource hints like <code>preload</code>, <code>preconnect</code>, <code>prefetchDNS</code> in <code>react-dom</code>.</li>
      </ul>` },
    { h: 'Data and rendering strategy: server rendering for LCP', p: `
      <p>A client-rendered SPA must download JavaScript, run it, and <b>then</b> request data before showing content. That chain (HTML → JS → API → render) is why LCP is slow on phones. Ways to shorten it:</p>
      <table><tr><th>Strategy</th><th>What the first response contains</th><th>Good for</th></tr>
      <tr><td>CSR (client rendering)</td><td>Empty shell + JS</td><td>Logged-in dashboards where SEO and first paint matter less</td></tr>
      <tr><td>SSG (static generation)</td><td>Complete HTML built at deploy time</td><td>Docs, marketing, blogs, catalogue pages that rarely change</td></tr>
      <tr><td>SSR (server rendering)</td><td>HTML rendered per request, then hydrated</td><td>Personalised or fresh pages that need SEO and a fast first paint</td></tr>
      <tr><td>Streaming SSR + Suspense</td><td>Shell first, slow parts stream in later</td><td>Pages with one slow data source</td></tr>
      <tr><td>Server Components</td><td>HTML + no client JS for server-only parts</td><td>Reducing bundle size and data waterfalls</td></tr></table>
      <ul>
        <li><b>Fix waterfalls:</b> fetch independent data in parallel (<code>Promise.all</code>, route loaders, prefetching with TanStack Query); never fetch inside a child that only mounts after the parent fetched.</li>
        <li><b>Cache:</b> TanStack Query with sensible <code>staleTime</code>, HTTP caching headers, CDN for static assets and public API responses.</li>
        <li><b>Hydration cost:</b> SSR HTML still needs JavaScript to become interactive. Fewer client components = less hydration. Selective hydration with Suspense lets React hydrate important parts first.</li>
        <li><b>Resource hints:</b> <code>preconnect</code> to your API and CDN origins.</li>
      </ul>
      <p>See the Server Components and Frameworks chapters for how Next.js and React Router framework mode implement these options.</p>` },
    { h: 'A performance routine that works', p: `
      <ol>
        <li><b>Set targets</b> (LCP, INP, CLS and a JavaScript budget) and measure on a mid-range phone profile.</li>
        <li><b>Measure</b> the real problem: Lighthouse for load, Performance panel for slow interactions, Profiler for slow components.</li>
        <li><b>Fix the biggest cause first</b> (usually: remove or lazy-load JavaScript, fix the LCP image, colocate state, virtualise one list).</li>
        <li><b>Re-measure.</b> Keep the change only if the number improved.</li>
        <li><b>Prevent regressions:</b> bundle-size checks in CI, Lighthouse CI, <code>web-vitals</code> in production with alerts.</li>
      </ol>
      <p class="note"><b>Premature optimisation warning:</b> most components are fast enough. Do not add <code>memo</code>, virtual lists or workers without evidence. Simple, readable code that renders correctly is the best baseline, and the React Compiler removes much of the manual tuning.</p>` },
  ],
  terms: [
    ['LCP', 'Largest Contentful Paint: when the biggest visible element (hero image or heading) is drawn. Good: 2.5 s or less.'],
    ['INP', 'Interaction to Next Paint: how long the page takes to show a visual response after a click, tap or key press. Good: 200 ms or less.'],
    ['CLS', 'Cumulative Layout Shift: how much visible content jumps around while loading. Good: 0.1 or less.'],
    ['Long task', 'Main-thread work over 50 ms. It blocks input and hurts INP.'],
    ['Profiler', 'React DevTools tab (and <code>&lt;Profiler&gt;</code> component) that records renders and their cost.'],
    ['Re-render', 'React calling your component again to compute new output. Cheap unless the component is slow or renders very often.'],
    ['State colocation', 'Keeping state in the lowest component that needs it, so fewer components re-render.'],
    ['memo', '<code>React.memo</code>: skips re-rendering a component when its props are shallow-equal to last time.'],
    ['React Compiler', 'Build-time tool that automatically memoises components and values.'],
    ['Virtualisation', 'Rendering only visible list items (windowing) so huge lists stay fast.'],
    ['Code splitting', 'Breaking the bundle into chunks loaded on demand with <code>import()</code> / <code>React.lazy</code>.'],
    ['Tree shaking', 'Build-time removal of unused exports from ES modules.'],
    ['Transition', 'A non-urgent update (<code>startTransition</code>) that React can interrupt to keep urgent input responsive.'],
    ['Hydration', 'React attaching event handlers to server-rendered HTML so it becomes interactive.'],
    ['Performance budget', 'An agreed limit (KB of JS, seconds to LCP) that the build or CI enforces.'],
    ['Waterfall', 'Requests that run one after another because each depends on the previous, instead of in parallel.'],
  ],
  links: [
    ['web.dev: Core Web Vitals', 'https://web.dev/articles/vitals'],
    ['web.dev: Optimise INP', 'https://web.dev/articles/optimize-inp'],
    ['React: Profiler and performance', 'https://react.dev/reference/react/Profiler'],
    ['React: useTransition', 'https://react.dev/reference/react/useTransition'],
    ['React: useDeferredValue', 'https://react.dev/reference/react/useDeferredValue'],
    ['React Compiler', 'https://react.dev/learn/react-compiler'],
    ['TanStack Virtual', 'https://tanstack.com/virtual/latest'],
    ['web-vitals library', 'https://github.com/GoogleChrome/web-vitals'],
    ['Chrome DevTools: Performance panel', 'https://developer.chrome.com/docs/devtools/performance'],
    ['Lighthouse', 'https://developer.chrome.com/docs/lighthouse/overview'],
  ],
  related: ['rendering', 'memo-hooks', 'suspense-errors', 'server-components', 'routing', 'styling'],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'pipeline', title: 'The render pipeline: where the time goes', vb: [360, 500],
      labels: { sent: 'inputs', done: 'frames', waiting: 'waiting', retry: 'retries', dlq: 'janky frames', failed: 'dropped inputs' },
      desc: 'Every keystroke or click goes through an event handler, a state queue, a render of the tree and a commit to the DOM. Cheap parts are fast; a <b>slow component</b> or a <b>huge list</b> in the tree makes the whole pipeline back up, and the queue fills (laggy typing = bad INP).',
      normal: 'Normal day: inputs flow through quickly and the state queue stays short.',
      zones: [{ label: 'JavaScript (main thread)', x: 8, y: 8, w: 344, h: 400, tone: 'net' }, { label: 'Browser', x: 8, y: 414, w: 344, h: 78, tone: 'ext' }],
      nodes: [
        { id: 'input', label: 'User input', sub: 'typing / taps', icon: '⌨️', x: 180, y: 50, kind: 'source', rate: 1.5,
          info: { what: 'Key presses and taps. Each one must get a visual response quickly (INP).', how: ['Under 200 ms from input to next paint is "good"'] } },
        { id: 'handler', label: 'Event handler', sub: 'setState(...)', icon: '🖱️', x: 180, y: 122, conc: 6, cap: 30,
          info: { what: 'Your <code>onChange</code>/<code>onClick</code>. Keep it tiny: update state, return.', breaks: ['Sorting 10,000 items inside the handler blocks the thread'] } },
        { id: 'queue', label: 'State updates', sub: 'batched queue', icon: '📥', x: 180, y: 194, kind: 'queue', queue: true, cap: 30, qmax: 24,
          info: { what: 'React batches updates and renders after the handler. If a render is slow, new inputs wait here: the user feels lag.', how: ['Transitions mark some updates as interruptible'] } },
        { id: 'app', label: 'Render App', sub: 'call components', icon: '⚛️', x: 180, y: 266, fanout: true, conc: 3, cap: 8,
          info: { what: 'React calls the changed component and, by default, <b>all its children</b>. Parent re-render means child re-render unless skipped with memo/Compiler or not in the tree.', how: ['State colocation shrinks this subtree'], see: 'rendering' } },
        { id: 'cheap', label: 'Cheap parts', sub: 'header, inputs', icon: '🧩', x: 65, y: 340, w: 96, conc: 6, cap: 40,
          info: { what: 'Small components: microseconds each. Hundreds of them are fine.' } },
        { id: 'slow', label: 'Slow component', sub: 'heavy compute', icon: '🐌', x: 180, y: 340, w: 96, conc: 2, cap: 4,
          info: { what: 'A component that does expensive work in render: filtering 20,000 rows, a big chart, markdown parsing.', how: ['Fix: move state down, <code>memo</code> / Compiler, <code>useMemo</code> for the calculation, <code>useDeferredValue</code>, or compute on the server'], breaks: ['Runs again on every keystroke if it sits under a parent whose state changes'], see: 'memo-hooks' } },
        { id: 'list', label: 'Long list', sub: '5,000 rows', icon: '📜', x: 295, y: 340, w: 96, conc: 3, cap: 5,
          info: { what: 'Thousands of row components and DOM nodes.', how: ['Fix: virtualise (TanStack Virtual), paginate, or <code>content-visibility: auto</code>'], breaks: ['Each update diffs thousands of nodes; scrolling janks'] } },
        { id: 'commit', label: 'Commit DOM', sub: 'apply changes', icon: '🧱', x: 180, y: 410, conc: 6, cap: 20,
          info: { what: 'React updates only the DOM nodes that changed. Cost scales with the number of changed nodes.' } },
        { id: 'paint', label: 'Paint', sub: 'frame shown', icon: '🖼️', x: 140, y: 460, kind: 'store', conc: 10, cap: 40,
          info: { what: 'Browser style, layout and paint. Target: a new frame within 16 ms for animations, 200 ms for any interaction.' } },
        { id: 'jank', label: 'Janky frame', sub: 'late or dropped', icon: '🥶', x: 280, y: 460, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Input that waited too long in the queue. The user sees stutter or a frozen input.' } },
      ],
      links: [
        { from: 'input', to: 'handler', label: 'event' },
        { from: 'handler', to: 'queue' },
        { from: 'queue', to: 'app', label: 'render' },
        { from: 'app', to: 'cheap', sync: true },
        { from: 'app', to: 'slow', sync: true },
        { from: 'app', to: 'list', sync: true },
        { from: 'cheap', to: 'commit', bend: 10 }, { from: 'slow', to: 'commit' }, { from: 'list', to: 'commit', bend: -10 },
        { from: 'commit', to: 'paint', label: 'paint' },
        { from: 'queue', to: 'jank', fail: true, label: 'too late', via: [[330, 194], [330, 460]] },
      ],
      scenarios: [
        { id: 'slowc', label: 'Slow component', slow: { slow: 0.2 }, desc: '<b>One component takes 5× longer</b> (a heavy filter). Because the parent renders it on every keystroke, the render slot stays busy and the <b>state queue fills</b>. Fix it with colocation, <code>memo</code>/Compiler, <code>useDeferredValue</code> or by making it cheaper.' },
        { id: 'longlist', label: 'Long list', slow: { list: 0.15 }, desc: '<b>A list of thousands of rows.</b> Every update diffs and renders them all. The queue grows. Fix: virtualise so only about 20 rows exist.' },
        { id: 'fixed', label: 'After fix (memo)', slow: { slow: 6, list: 4 }, desc: '<b>The heavy parts are skipped</b> (memoised/virtualised): they cost almost nothing, the queue stays empty. Compare with the earlier scenarios.' },
        { id: 'fast', label: 'Fast typist ×3', load: 3, desc: '<b>Three times more input.</b> Even a modest pipeline starts to queue. Real users type bursts, so test with bursts.' },
      ],
    },
    {
      id: 'load', title: 'Page load path and LCP', vb: [360, 490],
      labels: { sent: 'visits', done: 'LCP painted', waiting: 'waiting', retry: 'retries', dlq: 'blank/late pages', failed: 'dropped' },
      desc: 'A visit loads HTML, then CSS, fonts, the JavaScript bundle and the hero image in parallel. In a client-rendered app the content appears only after JS <b>and</b> the API call. Slow any step in the scenarios to see which one delays the largest paint.',
      normal: 'Normal day: all four parallel downloads finish; the page paints.',
      zones: [{ label: 'Network and server', x: 8, y: 80, w: 344, h: 130, tone: 'ext' }, { label: 'Browser main thread', x: 8, y: 222, w: 344, h: 150, tone: 'net' }],
      nodes: [
        { id: 'visit', label: 'User visit', sub: 'tap a link', icon: '📱', x: 180, y: 44, kind: 'source', rate: 1,
          info: { what: 'A real visit on a mid-range phone and 4G.' } },
        { id: 'html', label: 'HTML', sub: 'from CDN / server', icon: '📄', x: 180, y: 118, fanout: true, conc: 10, cap: 20,
          info: { what: 'The first response. With SSR/SSG it already contains the content; with CSR it is an empty shell.', how: ['TTFB under about 0.8 s is a good target'], breaks: ['Slow server or no CDN delays everything'], see: 'server-components' } },
        { id: 'bundle', label: 'JS bundle', sub: 'download + parse', icon: '📦', x: 65, y: 196, w: 96, conc: 4, cap: 3, kind: 'ext',
          info: { what: 'Your React code. Cost = download + parse + execute, and the biggest lever you control.', how: ['Split by route', 'Drop heavy libraries', 'Brotli compression'], see: 'routing' } },
        { id: 'css', label: 'CSS + fonts', sub: 'render-blocking', icon: '🎨', x: 180, y: 196, w: 96, conc: 6, cap: 8, kind: 'ext',
          info: { what: 'CSS blocks painting; web fonts can delay or swap text.', how: ['<code>font-display: swap</code>', 'Preload critical font'] } },
        { id: 'img', label: 'Hero image', sub: 'LCP element', icon: '🖼️', x: 295, y: 196, w: 96, conc: 4, cap: 3, kind: 'ext',
          info: { what: 'Often the LCP element. Keep it small and high priority.', how: ['<code>fetchpriority="high"</code>', 'Responsive <code>srcset</code>', 'Never lazy-load it'] } },
        { id: 'render', label: 'Run React', sub: 'hydrate / render', icon: '⚛️', x: 65, y: 282, w: 96, conc: 2, cap: 3,
          info: { what: 'Executes the bundle, renders components, attaches handlers.', how: ['The CPU-bound step on phones'] } },
        { id: 'api', label: 'API data', sub: 'fetch after render', icon: '🌐', x: 65, y: 356, w: 96, kind: 'ext', conc: 3, cap: 3,
          info: { what: 'In CSR the data request starts only after the JS ran: a waterfall.', how: ['Start it earlier: route loader, SSR, preload'] } },
        { id: 'paint', label: 'LCP paint', sub: 'content visible', icon: '✅', x: 220, y: 432, kind: 'store', conc: 10, cap: 40,
          info: { what: 'The moment the largest element is shown. Compare the scenarios to see what delays it.' } },
        { id: 'blank', label: 'Blank / spinner', sub: 'waiting users', icon: '⏳', x: 70, y: 432, w: 96, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Visits that gave up or still stare at a blank screen.' } },
      ],
      links: [
        { from: 'visit', to: 'html', label: 'GET /' },
        { from: 'html', to: 'bundle' }, { from: 'html', to: 'css' }, { from: 'html', to: 'img' },
        { from: 'bundle', to: 'render' },
        { from: 'render', to: 'api', sync: true, label: 'fetch' },
        { from: 'api', to: 'paint', via: [[65, 400], [150, 410]] },
        { from: 'css', to: 'paint' },
        { from: 'img', to: 'paint', bend: -20 },
        { from: 'html', to: 'blank', fail: true, label: 'abandoned', via: [[335, 118], [335, 395], [118, 432]] },
      ],
      scenarios: [
        { id: 'bigjs', label: 'Big bundle', slow: { bundle: 0.2, render: 0.4 }, desc: '<b>A 1.5 MB bundle on a mid-range phone.</b> The JS download and execution dominate, and everything that depends on it (the API call, the content) starts late. Fix: code-split, remove libraries, SSR.' },
        { id: 'slowapi', label: 'Slow API', slow: { api: 0.2 }, desc: '<b>The API is slow.</b> The shell and image are ready but the content waits for data fetched after render. Fix: start the fetch earlier (loader/SSR), cache, or stream.' },
        { id: 'slow3g', label: 'Slow network', slow: { bundle: 0.3, css: 0.4, img: 0.25, api: 0.5 }, desc: '<b>A slow 3G-like connection.</b> All downloads stretch. Smaller assets and a CDN help every step.' },
        { id: 'launch', label: 'Traffic ×4', load: 4, desc: '<b>Campaign traffic.</b> Static assets on a CDN scale easily; per-request server rendering and the API are what you must watch.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- flows
  flows: [
    {
      title: 'What happens on one keystroke', diagram: 'pipeline',
      steps: [
        { t: 'Input event', links: ['input>handler'], d: '<p>The browser queues a <code>keydown</code>/<code>input</code> event and runs your handler on the main thread. Anything slower than a few milliseconds here is wasted.</p>' },
        { t: 'State update is queued', links: ['handler>queue'], d: '<p><code>setText(...)</code> does not render immediately: React queues the update and renders after the handler returns. Several <code>setState</code> calls in one event become <b>one</b> render (batching).</p>' },
        { t: 'React renders from the changed component', links: ['queue>app'], d: '<p>React calls the component whose state changed and its children. It does not touch the DOM yet: this is the <b>render phase</b>, pure computation.</p>', tip: 'Open the Profiler and enable "why did this render" to see the reason for each component.' },
        { t: 'Children render: cheap, slow, long', links: ['app>cheap', 'app>slow', 'app>list'], d: '<p>Cheap components cost nothing. A slow component or a long list is the bulk of the time. These run <b>one after another on the same thread</b>; the total is what the user waits.</p>', warn: 'A re-render of the whole tree on every keystroke is the most common cause of laggy inputs.' },
        { t: 'Commit to the DOM', links: ['cheap>commit', 'slow>commit', 'list>commit'], d: '<p>React compares old and new output and applies only the differences. Lists with thousands of nodes make this phase heavier.</p>' },
        { t: 'Browser paints', links: ['commit>paint'], d: '<p>Style, layout and paint. If everything finished under about 200 ms the interaction is "good" for INP.</p>' },
        { t: 'If the queue backs up', links: ['queue>jank'], d: '<p>New inputs wait while the previous render still runs. The user sees characters appear late. Fixes: do less per render (colocate, memo, virtualise), or make the update a transition so typing is handled first.</p>' },
      ],
    },
    {
      title: 'Loading a page, step by step', diagram: 'load',
      steps: [
        { t: 'Request the HTML', links: ['visit>html'], d: '<p>DNS, TLS and the request to the CDN or server. With SSR/SSG the response already has real content, so the user can read before any JavaScript runs.</p>' },
        { t: 'Parallel downloads start', links: ['html>bundle', 'html>css', 'html>img'], d: '<p>The browser discovers scripts, styles, fonts and images and fetches them in parallel. Use <code>preload</code> for the LCP image and critical font so they start early.</p>' },
        { t: 'JavaScript executes', links: ['bundle>render'], d: '<p>The bundle is parsed and run; React renders (CSR) or hydrates (SSR). On a phone this is CPU-bound: 300 KB gzip of JS is roughly 1 MB or more of code to compile and run.</p>' },
        { t: 'Data is requested after render (CSR)', links: ['render>api'], d: '<p>This is the classic waterfall: HTML → JS → API → content. Loaders, SSR or prefetching remove the middle step.</p>' },
        { t: 'Everything the largest element needs arrives', links: ['api>paint', 'css>paint', 'img>paint'], d: '<p>LCP is recorded when the biggest content element is painted: it depends on CSS, the image or text, and the data. The slowest of these decides it.</p>', tip: 'In the Network panel sort by "waterfall" and look at what the LCP element depends on.' },
        { t: 'Users who leave', links: ['html>blank'], d: '<p>A large share of visitors leave if nothing appears within a few seconds. Speed is a conversion metric, not only a technical one.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Match the technique to the problem. "Effort" is how much code you change; "Risk" is how easy it is to introduce bugs.',
    cols: ['', 'State colocation', 'React Compiler', 'memo / useMemo', 'Virtualisation', 'Transitions', 'Code splitting', 'SSR / Server Components'],
    rows: [
      ['Fixes', 'Too many re-renders', 'Too many re-renders (automatic)', 'A specific slow subtree', 'Huge lists / grids', 'Laggy typing, heavy updates', 'Big initial JS (LCP)', 'Slow first paint, big JS'],
      ['Helps metric', 'INP', 'INP', 'INP', 'INP, memory', 'INP', 'LCP', 'LCP, SEO'],
      ['Effort', 'Low', 'Low (setup once)', 'Low per use', 'Medium', 'Low', 'Low–medium', 'High (architecture)'],
      ['Risk', 'Low', 'Low (needs pure components)', 'Stale values if deps are wrong', 'Accessibility, find-in-page', 'Visual lag by design', 'Loading flicker', 'Server/client boundary bugs'],
      ['Try it', 'First', 'Second', 'Only with evidence', 'When a list has hundreds+ rows', 'Search/filter UIs', 'Routes and heavy widgets', 'New projects, public pages'],
    ],
    best: [
      { name: 'State colocation', when: 'Typing in one part re-renders unrelated parts. The cheapest and safest fix.' },
      { name: 'React Compiler', when: 'You want automatic memoisation across the app and your components follow the Rules of React.' },
      { name: 'memo / useMemo / useCallback', when: 'The Profiler shows one slow child re-rendering with unchanged props, and the Compiler is not an option.' },
      { name: 'Virtualisation', when: 'Lists or tables with more than a few hundred rows.' },
      { name: 'useTransition / useDeferredValue', when: 'A search box filters a big list or chart and typing must stay smooth.' },
      { name: 'Code splitting', when: 'Initial bundle is large; routes or widgets are rarely used.' },
      { name: 'SSR / SSG / Server Components', when: 'Public, SEO-sensitive pages and slow mobile first paint.' },
    ],
  },
  decide: {
    title: 'What should I fix first?', start: 'q1',
    nodes: {
      q1: { q: 'Is the problem when the page <b>loads</b> or when you <b>interact</b> (type, click, scroll)?', a: [['Loading is slow', 'q2'], ['Interactions are laggy', 'q4'], ['Content jumps around', 'rCls']] },
      q2: { q: 'In the Network panel, is your JavaScript over about 300 KB gzip?', a: [['Yes', 'rSplit'], ['No', 'q3']] },
      q3: { q: 'Does the content appear only after an API call that starts after JS runs?', a: [['Yes', 'rSsr'], ['No: the hero image or fonts are late', 'rImg']] },
      q4: { q: 'Is the slow thing a list or table with hundreds or thousands of rows?', a: [['Yes', 'rVirt'], ['No', 'q5']] },
      q5: { q: 'In the Profiler, does typing re-render many unrelated components?', a: [['Yes', 'rColoc'], ['No, one component is simply expensive', 'rHeavy']] },
      rCls: { r: 'Reserve space', why: 'Set <code>width</code>/<code>height</code> on images, use skeletons of the final size, avoid inserting content above existing content, and fix font swap.' },
      rSplit: { r: 'Analyse and split the bundle', why: 'Run a bundle visualiser, lazy-load routes and heavy widgets, replace big libraries, enable Brotli.' },
      rSsr: { r: 'Move data earlier: loader, SSR/SSG or Server Components', why: 'Remove the HTML → JS → API waterfall so real content is in the first response or fetched in parallel.' },
      rImg: { r: 'Optimise the LCP image and fonts', why: 'Preload, <code>fetchpriority="high"</code>, right size and format, self-hosted subset fonts with <code>font-display: swap</code>.' },
      rVirt: { r: 'Virtualise (or paginate) the list', why: 'TanStack Virtual / react-window render only visible rows. Keep rows cheap.' },
      rColoc: { r: 'Colocate state, then enable the React Compiler', why: 'Move state into small components or pass slow parts as children; the Compiler memoises the rest.' },
      rHeavy: { r: 'Make it cheaper or non-urgent', why: 'Optimise the calculation (<code>useMemo</code>), defer it (<code>useDeferredValue</code>/<code>useTransition</code>), or move it to a Web Worker or the server.' },
    },
  },

  // ---------------------------------------------------------------- budget
  cost: {
    measure: { suffix: ' ms', per: ' estimated', unit: 'ms' },
    tipsTitle: 'Budget rules of thumb',
    note: 'Simple model for planning, not a prediction. Download = KB × 8 ÷ Mbps. Parse/execute ≈ 1.5 ms per KB gzip JS on a mid-range phone (about 4× faster on a laptop). Network round trips = number × RTT. Always verify with Lighthouse and the Performance panel on a real device.',
    intro: 'Two budgets in one: <b>page load</b> (bundle size and network) and <b>interaction</b> (re-renders × cost per render). Try the numbers of your app and compare with the targets: loading under about 2.5 s, interaction under 200 ms (aim for under 100 ms).',
    inputs: [
      { id: 'kb', label: 'Initial JavaScript (gzip)', min: 50, max: 3000, val: 450, log: true, unit: 'KB' },
      { id: 'mbps', label: 'Network speed', min: 0.5, max: 50, val: 4, log: true, unit: 'Mbps' },
      { id: 'rtt', label: 'Round-trip time to server', min: 20, max: 800, val: 150, log: true, unit: 'ms' },
      { id: 'trips', label: 'Sequential round trips before content (HTML, JS, API...)', min: 1, max: 8, val: 4, unit: 'trips' },
      { id: 'renders', label: 'Components re-rendering per interaction', min: 1, max: 5000, val: 400, log: true, unit: 'components' },
      { id: 'ms', label: 'Average render cost of one component', min: 0.01, max: 5, val: 0.15, log: true, unit: 'ms' },
      { id: 'skip', label: 'Share of renders skipped after optimising', min: 0, max: 99, val: 80, unit: '%' },
    ],
    plans: [
      { name: 'Page load: one bundle', note: 'everything shipped on the first page', items: [
        { label: 'Download JavaScript', unit: 'ms', price: 1, qty: v => v.kb * 8 / v.mbps },
        { label: 'Parse and execute JavaScript', unit: 'ms', price: 1, qty: v => v.kb * 1.5 },
        { label: 'Network round trips', unit: 'ms', price: 1, qty: v => v.trips * v.rtt },
      ] },
      { name: 'Page load: split, 40% initial', note: 'route-level code splitting, 40% of JS up front', items: [
        { label: 'Download JavaScript', unit: 'ms', price: 1, qty: v => v.kb * 0.4 * 8 / v.mbps },
        { label: 'Parse and execute JavaScript', unit: 'ms', price: 1, qty: v => v.kb * 0.4 * 1.5 },
        { label: 'Network round trips', unit: 'ms', price: 1, qty: v => v.trips * v.rtt },
      ] },
      { name: 'Page load: SSR/SSG + split', note: 'content in the first HTML; JS loads after', items: [
        { label: 'HTML round trip (content already inside)', unit: 'ms', price: 1, qty: v => v.rtt * 2 },
        { label: 'Download HTML + CSS (about 40 KB)', unit: 'ms', price: 1, qty: v => 40 * 8 / v.mbps },
      ] },
      { name: 'Interaction: all re-render', noBest: true, note: 'before optimising', items: [
        { label: 'Render components per interaction', unit: 'ms', price: 1, qty: v => v.renders * v.ms },
      ] },
      { name: 'Interaction: optimised', noBest: true, note: 'colocation + memo/Compiler + virtualisation', items: [
        { label: 'Remaining renders', unit: 'ms', price: 1, qty: v => v.renders * (1 - v.skip / 100) * v.ms },
      ] },
    ],
    tips: [
      'Mid-range phones are about 4 to 6 times slower than a developer laptop. Multiply your local timings.',
      'Every KB of JavaScript costs download <b>and</b> CPU time; 100 KB of images costs only download. Cut JS first.',
      'Sequential round trips are expensive on mobile networks (150 ms or more each): remove waterfalls before shaving bytes.',
      'For interactions aim at under 100 ms of your own work so the browser has room for style, layout and paint within 200 ms.',
      'Set the budget in CI (for example a size limit check) so it cannot silently grow.',
    ],
  },

  // ---------------------------------------------------------------- try it
  playground: [
    {
      title: 'See renders: state colocation vs lifting state up',
      desc: 'Typing in the input re-renders <code>Slow</code> when the state lives in <code>App</code>. Flip the switch to move the state down into <code>SearchBox</code> and watch the render counter and the typing feel. <code>Slow</code> burns about 8 ms per render on purpose.',
      try: ['Type fast with "state in App" and watch Slow\'s render count climb.', 'Switch to "state in SearchBox": the count stops growing.', 'Wrap <code>Slow</code> in <code>React.memo</code> with the state in App and compare.', 'Raise the busy loop to 30 ms to feel the lag.'],
      code: `const { useState, useRef, memo } = React;

function Slow() {
  const n = useRef(0); n.current += 1;
  const t = performance.now(); while (performance.now() - t < 8) {}   // pretend heavy work
  console.log('Slow rendered', n.current);
  return <p>Slow component rendered <b>{n.current}</b> times</p>;
}

function SearchBox({ value, onChange }) {
  const [own, setOwn] = useState('');
  const controlled = value !== undefined;
  return <input placeholder="type here" value={controlled ? value : own}
    onChange={e => (controlled ? onChange(e.target.value) : setOwn(e.target.value))} />;
}

function App() {
  const [local, setLocal] = useState(false);
  const [text, setText] = useState('');
  return (
    <div>
      <label><input type="checkbox" checked={local} onChange={e => setLocal(e.target.checked)} /> state in SearchBox (colocated)</label>
      <div style={{ margin: '8px 0' }}>
        {local ? <SearchBox /> : <SearchBox value={text} onChange={setText} />}
      </div>
      <Slow />
    </div>
  );
}`,
    },
    {
      title: 'Smooth typing with useDeferredValue',
      desc: 'Filtering 3,000 rows with a deliberately slow row render. Without deferral the input stutters; with <code>useDeferredValue</code> the input updates at once and the list catches up when React is free (and shows a dim state while stale).',
      try: ['Type quickly with deferral OFF and notice the input lag.', 'Turn deferral ON: the input stays smooth, the list dims then updates.', 'Reduce the row count to 300 and see that it hardly matters.', 'Replace the checkbox logic with <code>useTransition</code> around <code>setQuery</code> for the list.'],
      code: `const { useState, useDeferredValue, useMemo, memo } = React;
const ALL = Array.from({ length: 3000 }, (_, i) => 'Item number ' + i);

const Row = memo(function Row({ text }) {
  const t = performance.now(); while (performance.now() - t < 0.25) {}
  return <li>{text}</li>;
});

function List({ query }) {
  const rows = useMemo(() => ALL.filter(x => x.toLowerCase().includes(query.toLowerCase())).slice(0, 400), [query]);
  return <ul style={{ maxHeight: 180, overflow: 'auto' }}>{rows.map(r => <Row key={r} text={r} />)}</ul>;
}

function App() {
  const [query, setQuery] = useState('');
  const [defer, setDefer] = useState(true);
  const deferred = useDeferredValue(query);
  const shown = defer ? deferred : query;
  return (
    <div>
      <label><input type="checkbox" checked={defer} onChange={e => setDefer(e.target.checked)} /> use useDeferredValue</label>
      <div><input placeholder="search items" value={query} onChange={e => setQuery(e.target.value)} /></div>
      <div style={{ opacity: defer && shown !== query ? 0.5 : 1 }}>
        <List query={shown} />
      </div>
    </div>
  );
}`,
    },
    {
      title: 'A virtualised list from scratch',
      desc: 'Ten thousand rows, but only about 15 DOM rows exist at any time. The scroll position decides which slice to render, and a tall spacer fakes the scrollbar. This is the idea inside TanStack Virtual and react-window.',
      try: ['Scroll and watch "rendered rows" stay small.', 'Change <code>COUNT</code> to 1,000,000: it still works.', 'Increase <code>OVERSCAN</code> to avoid blank flashes on fast scroll.', 'Replace the fixed row height by variable heights (this is where libraries help).'],
      code: `const { useState } = React;
const COUNT = 10000, ROW = 32, VIEW = 280, OVERSCAN = 3;

function App() {
  const [top, setTop] = useState(0);
  const first = Math.max(0, Math.floor(top / ROW) - OVERSCAN);
  const last = Math.min(COUNT - 1, Math.ceil((top + VIEW) / ROW) + OVERSCAN);
  const rows = [];
  for (let i = first; i <= last; i++) {
    rows.push(
      <div key={i} style={{ position: 'absolute', top: i * ROW, height: ROW, left: 0, right: 0, padding: '6px 8px', boxSizing: 'border-box', borderBottom: '1px solid #ddd' }}>
        Row {i}
      </div>
    );
  }
  return (
    <div>
      <p>Total rows: {COUNT} · rendered rows: <b>{rows.length}</b></p>
      <div onScroll={e => setTop(e.currentTarget.scrollTop)} style={{ height: VIEW, overflow: 'auto', border: '1px solid #999' }}>
        <div style={{ height: COUNT * ROW, position: 'relative' }}>{rows}</div>
      </div>
    </div>
  );
}`,
    },
    {
      title: 'Code splitting with lazy + Suspense',
      desc: 'The chart "chunk" only loads when you open it. Here the download is simulated with a 1.2 s promise; in a real app <code>import()</code> fetches a separate JavaScript file. The fallback prevents a blank gap.',
      try: ['Click "Show chart" and see the fallback, then the chart.', 'Click hide and show again: the second time it is instant (cached).', 'Prefetch on hover by calling <code>loadChart()</code> in <code>onMouseEnter</code>.', 'Change the delay to 4000 ms and add an error boundary idea in your head.'],
      code: `const { useState, lazy, Suspense } = React;

function HeavyChart() {
  return <div style={{ padding: 12, background: '#e0f2fe', borderRadius: 8 }}>
    <b>Chart loaded</b>
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 70 }}>
      {[30, 55, 40, 70, 60].map((h, i) => <div key={i} style={{ width: 24, height: h, background: '#0a66c2' }} />)}
    </div>
  </div>;
}

let started = null;
function loadChart() {
  if (!started) started = new Promise(r => setTimeout(() => { console.log('chunk downloaded'); r({ default: HeavyChart }); }, 1200));
  return started;
}
const Chart = lazy(loadChart);

function App() {
  const [show, setShow] = useState(false);
  return (
    <div>
      <button onClick={() => setShow(s => !s)} onMouseEnter={loadChart}>{show ? 'Hide' : 'Show'} chart</button>
      {show && (
        <Suspense fallback={<p>Loading chart...</p>}>
          <Chart />
        </Suspense>
      )}
    </div>
  );
}`,
    },
  ],

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Make a Vite + React app measurable and fast: analyse the bundle, split a route, virtualise a list, enable the React Compiler and record real-user Web Vitals.',
    arch: 'Vite + React 19, <code>rollup-plugin-visualizer</code>, <code>@tanstack/react-virtual</code>, <code>babel-plugin-react-compiler</code>, <code>web-vitals</code>, Lighthouse.',
    verify: [
      'The visualiser report opens and you can name the three largest packages.',
      'Loading the home page no longer downloads the reports chunk (Network panel).',
      'Scrolling a 10,000-row list stays smooth; the DOM has about 20 rows.',
      'The console / endpoint receives LCP, INP and CLS values after you interact and leave the page.',
      'Lighthouse (mobile preset, production build) improves versus your first run.',
    ],
    steps: [
      { t: 'Take a baseline', d: 'Always measure a production build, never the dev server.',
        shell: 'npm create vite@latest perf-lab -- --template react\ncd perf-lab\nnpm install\nnpm install -D rollup-plugin-visualizer babel-plugin-react-compiler\nnpm install @tanstack/react-virtual web-vitals\nnpm run build\nnpx vite preview --port 4173\n# DevTools > Lighthouse > Mobile > Analyze page load (save the numbers)' },
      { t: 'Add the bundle visualiser', d: 'Open <code>stats.html</code> after a build and look for big boxes.',
        config: `// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';

export default defineConfig({
  plugins: [
    react(),
    visualizer({ filename: 'stats.html', gzipSize: true, brotliSize: true, open: false }),
  ],
  build: { chunkSizeWarningLimit: 500 },   // warn when a chunk is over 500 KB (uncompressed)
});` },
      { t: 'Split a route and prefetch it', d: 'Heavy screens load only when needed.',
        code: `// src/App.jsx
import { lazy, Suspense, useState } from 'react';

const loadReports = () => import('./Reports');
const Reports = lazy(loadReports);

export default function App() {
  const [page, setPage] = useState('home');
  return (
    <>
      <nav>
        <button onClick={() => setPage('home')}>Home</button>
        <button onClick={() => setPage('reports')} onMouseEnter={loadReports} onFocus={loadReports}>Reports</button>
      </nav>
      {page === 'home' && <h1>Home</h1>}
      {page === 'reports' && (
        <Suspense fallback={<p role="status">Loading reports…</p>}><Reports /></Suspense>
      )}
    </>
  );
}` },
      { t: 'Virtualise the big list', d: 'TanStack Virtual with fixed row height.',
        code: `// src/BigList.jsx
import { useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';

export default function BigList({ rows }) {
  const parentRef = useRef(null);
  const v = useVirtualizer({ count: rows.length, getScrollElement: () => parentRef.current, estimateSize: () => 40, overscan: 8 });
  return (
    <div ref={parentRef} style={{ height: 480, overflow: 'auto' }}>
      <div style={{ height: v.getTotalSize(), position: 'relative' }}>
        {v.getVirtualItems().map(item => (
          <div key={item.key} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: item.size, transform: 'translateY(' + item.start + 'px)' }}>
            {rows[item.index].name}
          </div>
        ))}
      </div>
    </div>
  );
}` },
      { t: 'Turn on the React Compiler', d: 'Then remove hand-written memoisation where the Profiler shows no problem. Keep the ESLint rules on to catch code the compiler cannot optimise.',
        config: `// vite.config.js (plugins array)
react({ babel: { plugins: [['babel-plugin-react-compiler', {}]] } })

// Verify: React DevTools shows a "Memo ✨" badge next to compiled components.
// Roll out gradually if needed with the compiler's "annotation" mode (opt-in per component with a "use memo" directive).` },
      { t: 'Report real-user Web Vitals', d: 'Send LCP, INP and CLS to your analytics endpoint (or Application Insights custom events).',
        code: `// src/vitals.js
import { onLCP, onINP, onCLS } from 'web-vitals';

function report(metric) {
  const body = JSON.stringify({ name: metric.name, value: Math.round(metric.value * 100) / 100, rating: metric.rating, path: location.pathname });
  if (navigator.sendBeacon) navigator.sendBeacon('/api/vitals', body);
  else fetch('/api/vitals', { method: 'POST', body, keepalive: true });
}
onLCP(report); onINP(report); onCLS(report);

// src/main.jsx:  import './vitals';` },
      { t: 'Guard the budget in CI', d: 'Fail the build when the initial JavaScript grows past the budget.',
        test: `# package.json devDependency: size-limit + @size-limit/file
# .size-limit.json
[
  { "path": "dist/assets/index-*.js", "limit": "170 KB", "gzip": true }
]
# package.json scripts: "size": "size-limit"
# CI step: npm run build && npm run size` },
    ],
  },

  pitfalls: [
    { t: 'Optimising without measuring', symptom: 'Hours spent on memo and callbacks, no visible gain.', cause: 'The real bottleneck was a 1.2 MB bundle or an API waterfall.', fix: 'Start with Lighthouse and the Performance panel; fix the biggest item only.' },
    { t: 'Profiling the dev build', symptom: 'Everything looks slow; double renders everywhere.', cause: 'Development mode and StrictMode add extra work on purpose.', fix: 'Profile <code>npm run build</code> + <code>preview</code> on a throttled CPU.' },
    { t: 'Inline objects and functions defeat memo', symptom: '<code>memo</code> children still re-render every time.', cause: 'A new <code>{}</code> or <code>() =&gt; ...</code> is passed as a prop on each render, so shallow comparison fails.', fix: 'Use the React Compiler, or <code>useMemo</code>/<code>useCallback</code> for the specific props, or restructure so the child needs no such prop.' },
    { t: 'Context value changes on every render', symptom: 'Every consumer re-renders when anything in the provider changes.', cause: '<code>value={{ user, theme }}</code> creates a new object each render.', fix: 'Split contexts by change frequency, memoise the value, or use a selector-based store.' },
    { t: 'Index or random keys', symptom: 'Lists flicker, inputs lose state, extra DOM work.', cause: '<code>key={Math.random()}</code> remounts all rows; index keys misalign on reorder.', fix: 'Use stable ids from the data.' },
    { t: 'Rendering huge tables fully', symptom: 'Page freezes for seconds; memory grows.', cause: '10,000 rows × many cells in the DOM.', fix: 'Virtualise or paginate, and keep cell components minimal.' },
    { t: 'Lazy-loading the LCP image', symptom: 'LCP is poor although the image is optimised.', cause: '<code>loading="lazy"</code> on the hero image delays the request.', fix: 'Remove lazy loading from the above-the-fold image, add <code>fetchpriority="high"</code> and preload.' },
    { t: 'Layout shift from missing sizes', symptom: 'Content jumps as images and ads load; CLS above 0.1.', cause: 'No <code>width</code>/<code>height</code> or reserved space.', fix: 'Set dimensions or <code>aspect-ratio</code>; use skeletons that match the final size.' },
    { t: 'Heavy third-party scripts', symptom: 'Page seems loaded but taps respond slowly.', cause: 'Tag managers, chat widgets and ads run long tasks on the main thread.', fix: 'Audit them, load after interaction, remove unused ones; check the Performance panel for their long tasks.' },
    { t: 'Effects that fetch in waterfalls', symptom: 'A spinner appears inside another spinner.', cause: 'Each child fetches after it mounts, one level at a time.', fix: 'Fetch in parallel in a loader/parent, prefetch, or use Server Components.' },
  ],

  checklist: [
    'Targets set: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1, and an initial JavaScript budget.',
    'Performance is measured on a production build with mobile CPU/network throttling, not on a developer laptop only.',
    'Real-user Web Vitals are collected and reviewed (<code>web-vitals</code> or your monitoring tool).',
    'Bundle analysed; routes and heavy widgets are lazy-loaded; large libraries have been replaced or imported narrowly.',
    'State lives as close as possible to where it is used; context values are split or memoised.',
    'React Compiler enabled (or memo used deliberately, backed by Profiler evidence).',
    'Lists above a few hundred rows are virtualised or paginated.',
    'LCP image is prioritised and sized; all images have dimensions; fonts are subset and swap safely.',
    'No data waterfalls: independent requests run in parallel; slow data is streamed or cached.',
    'Bundle-size and Lighthouse checks run in CI to catch regressions.',
  ],
  quiz: [
    { q: 'Which metric measures how quickly the page responds to taps and key presses?', a: ['LCP', 'CLS', 'INP', 'TTFB'], c: 2, why: 'Interaction to Next Paint measures responsiveness; 200 ms or less is good.' },
    { q: 'A page re-renders a heavy chart on every keystroke in a search box. What is usually the best first fix?', a: ['Wrap everything in <code>memo</code>', 'Move the search state into its own component (colocate state)', 'Use <code>key={Math.random()}</code>', 'Switch to class components'], c: 1, why: 'If the chart is not under the component that owns the changing state, it will not re-render at all.' },
    { q: 'What does <code>useDeferredValue</code> do?', a: ['Makes the calculation faster', 'Lets the urgent UI update first and renders the heavy part with a lagging value, interruptibly', 'Delays network requests', 'Caches values on the server'], c: 1, why: 'It keeps input responsive; the expensive render is low priority and can be interrupted.' },
    { q: 'Why virtualise a list of 10,000 rows?', a: ['To sort faster', 'So only the visible rows exist in the DOM', 'To avoid using keys', 'To enable SSR'], c: 1, why: 'Fewer components and DOM nodes mean faster renders, updates and scrolling.' },
    { q: 'Which is the right treatment for the hero (LCP) image?', a: ['<code>loading="lazy"</code>', 'High priority and preloaded, with width and height', 'Load it with JavaScript after hydration', 'Base64 encode it in the bundle'], c: 1, why: 'The LCP image should be fetched as early as possible and never lazy-loaded.' },
    { q: 'What does the React Compiler do?', a: ['Compiles JSX to HTML on the server', 'Automatically adds memoisation at build time', 'Makes network calls faster', 'Replaces the Virtual DOM'], c: 1, why: 'It analyses components and inserts the equivalent of memo/useMemo/useCallback where safe.' },
    { q: 'Why is "HTML → JS → API → render" slow on phones?', a: ['The API is always slow', 'Each step waits for the previous one, so delays add up (waterfall)', 'JSON is a heavy format', 'React cannot cache'], c: 1, why: 'Sequential dependencies stack network round trips and CPU time; loaders or SSR remove steps.' },
    { q: 'Where should you profile performance?', a: ['In the development server', 'On a production build, with CPU and network throttling', 'Only in Node.js', 'Only on the fastest laptop'], c: 1, why: 'Dev mode does extra checks and double renders; real users have slower devices.' },
  ],
});
