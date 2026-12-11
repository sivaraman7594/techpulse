BOOK.add({
  id: 'react-intro', part: 1, order: 1, icon: '⚛️', minutes: 35,
  title: 'What React is and how an app runs',
  tagline: 'From index.html to pixels: the one idea behind React, and where Vite, Next.js and Server Components fit.',
  summary: `React is a JavaScript library for building user interfaces out of small, reusable pieces called <b>components</b>. You describe <i>what the screen should look like for the current data</i>, and React works out the smallest set of changes needed to make the browser match. You stop hand-editing the page and start changing data.`,
  analogy: `Think of a restaurant menu board run by a very fast assistant. You never walk to the board with a marker. You hand the assistant today's list of dishes (the <b>state</b>) and say "the board should look like this". The assistant compares the new list with what is already written and rubs out or writes only the lines that changed. React is that assistant; the board is the browser's DOM.`,
  points: [
    `<b>UI = function(state).</b> Same data in, same screen out. React re-runs your component functions when data changes.`,
    `A React app is just JavaScript that runs in the browser: <code>index.html</code> loads a bundle, the bundle calls <code>createRoot(...).render(&lt;App /&gt;)</code>, and React builds the DOM.`,
    `React itself is small. Routing, data loading, forms and styling come from the <b>ecosystem</b> or from a <b>framework</b> (Next.js, React Router v7) built on React.`,
    `Rendering has four modes: <b>SPA</b> (browser renders), <b>SSR</b> (server renders HTML per request), <b>SSG</b> (HTML built ahead of time) and <b>Server Components</b> (parts of the tree run only on the server).`,
    `For a new project in 2026: start with <b>Vite</b> for a plain SPA, or a <b>framework</b> when you need SEO, server rendering or file-based routing. Create React App is deprecated.`,
    `React 19 is the current baseline: Actions, <code>use</code>, <code>ref</code> as a prop, document metadata, and the React Compiler for automatic memoisation.`,
  ],
  read: [
    { h: 'What problem React solves', p: `
      <p>Plain JavaScript updates a page by <b>commands</b>: "find that element, change its text, add a class, remove that row". With ten pieces of data and fifty elements, the commands multiply and the screen drifts out of sync with the data. That is the bug class React was built to remove.</p>
      <p>React flips it to <b>declarative</b> style. You write a function that returns the UI for the current data. When data changes, React calls the function again, compares the new result with the old one (this is called <b>reconciliation</b>) and applies only the differences to the DOM.</p>
      <table><tr><th></th><th>Imperative (plain JS)</th><th>Declarative (React)</th></tr>
      <tr><td>You write</td><td>Steps to change the page</td><td>What the page looks like for given data</td></tr>
      <tr><td>Bug source</td><td>Forgot to update one place</td><td>Wrong data, not wrong DOM</td></tr>
      <tr><td>Reuse</td><td>Copy-paste markup + code</td><td>A component, used many times</td></tr></table>` },
    { h: 'Components: the building block', p: `
      <p>A component is a JavaScript function that returns markup (JSX). Its name starts with a capital letter. You build screens by nesting components, like Lego: <code>App</code> contains <code>Header</code> and <code>ProductList</code>, and <code>ProductList</code> contains many <code>ProductCard</code>s.</p>
<pre><code>function ProductCard({ name, price }) {
  return (
    &lt;li&gt;
      {name} - Rs {price}
    &lt;/li&gt;
  );
}

export default function App() {
  return (
    &lt;ul&gt;
      &lt;ProductCard name="Tea" price={120} /&gt;
      &lt;ProductCard name="Coffee" price={240} /&gt;
    &lt;/ul&gt;
  );
}</code></pre>
      <p>Data flows <b>down</b> the tree as <b>props</b> (inputs). Things that change over time live in <b>state</b>. Remember: <i>props in, JSX out, state when it changes</i>.</p>` },
    { h: 'How a React app runs, end to end', p: `
      <p>A classic single-page app (SPA) built with Vite works like this:</p>
      <ol>
        <li>The browser requests your site and gets a tiny <code>index.html</code> with an empty <code>&lt;div id="root"&gt;&lt;/div&gt;</code> and one <code>&lt;script type="module" src="/src/main.jsx"&gt;</code>.</li>
        <li>The browser downloads the JavaScript <b>bundle</b> (in production, one or a few hashed files like <code>assets/index-4f3a9c.js</code>). In development Vite serves your files as separate modules.</li>
        <li><code>main.jsx</code> runs. It calls <code>createRoot(document.getElementById('root'))</code> and <code>.render(&lt;App /&gt;)</code>.</li>
        <li>React calls <code>App()</code>, which returns JSX describing child components. React calls those too, down the tree, until everything is plain HTML tags. This is the <b>render phase</b>.</li>
        <li>React writes the result into the real DOM. This is the <b>commit phase</b>. The browser then paints.</li>
        <li>The user clicks. Your event handler calls a state setter. React schedules a new render, compares, and commits only the difference.</li>
      </ol>
<pre><code>// src/main.jsx  (React 19)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  &lt;StrictMode&gt;
    &lt;App /&gt;
  &lt;/StrictMode&gt;
);</code></pre>
      <p class="note"><b>StrictMode</b> only does extra checks in development (it renders components twice to expose impure code). It costs nothing in production.</p>` },
    { h: 'Virtual DOM, in plain words', p: `
      <p>Your JSX does not create DOM nodes directly. It creates cheap plain JavaScript objects called <b>React elements</b> ("this is a <code>li</code> with text Tea"). The tree of these objects is often called the <i>virtual DOM</i>. React keeps the previous tree, builds the new one, diffs them, and calls real DOM methods only for what differs.</p>
      <p>The point is not that "the virtual DOM is faster than the DOM". The point is that <b>you never have to write the update code</b>, and React batches the DOM writes for you.</p>` },
    { h: 'SPA, SSR, SSG and Server Components', p: `
      <p>Where the React code runs decides speed, SEO and cost. Real apps often mix modes.</p>
      <table><tr><th>Mode</th><th>Who builds the HTML?</th><th>Good for</th><th>Watch out</th></tr>
      <tr><td><b>SPA</b> (client rendering)</td><td>The browser, after JS loads</td><td>Dashboards, admin tools, apps behind a login</td><td>Blank screen until JS runs; weak SEO; big bundles hurt</td></tr>
      <tr><td><b>SSR</b></td><td>A server, on every request</td><td>Public pages with personal or fresh data, SEO</td><td>Needs a server; page must then be <b>hydrated</b></td></tr>
      <tr><td><b>SSG</b></td><td>A build step, once</td><td>Blogs, docs, marketing pages</td><td>Data is as old as the last build (unless revalidated)</td></tr>
      <tr><td><b>RSC</b> (Server Components)</td><td>Server, per component; streamed to the browser</td><td>Data-heavy pages; less JS to the client</td><td>Needs a supporting framework; split server and client components</td></tr></table>
      <p><b>Hydration</b> means the browser first shows server-made HTML, then React downloads and attaches event handlers (<code>hydrateRoot</code>). Until it finishes the page <i>looks</i> ready but buttons may not respond.</p>
      <p><b>Server Components</b> run only on the server, never ship their code to the browser, and can read a database directly. A component marked <code>'use client'</code> is the normal interactive kind. Server Functions (<code>'use server'</code>) let the browser call a server function like an async function. See <a href="#/c/server-components">Server Components</a> and <a href="#/c/frameworks">Frameworks</a>.</p>` },
    { h: 'Where Vite, Next.js and React Router fit', p: `
      <p>React alone gives no routing, build system or server rendering. Pick one layer:</p>
      <table><tr><th>Tool</th><th>What it is</th><th>Pick when</th></tr>
      <tr><td><b>Vite</b></td><td>Fast dev server and bundler. You add a router and data library yourself.</td><td>SPA, internal tools, learning, full control</td></tr>
      <tr><td><b>Next.js</b> (App Router)</td><td>Full-stack framework: file routing, SSR/SSG, Server Components, Server Functions</td><td>Public sites, SEO, full-stack in one repo</td></tr>
      <tr><td><b>React Router v7</b> (framework mode)</td><td>Remix lineage merged into React Router: loaders, actions, SSR or SPA mode, on Vite</td><td>Route-centred apps</td></tr>
      <tr><td><b>Expo</b></td><td>React Native framework</td><td>Mobile apps with the same React ideas</td></tr></table>
      <p class="note">Create React App was officially deprecated in 2025. The React team recommends a framework for most new apps, and Vite when you build your own setup.</p>` },
    { h: 'What changed from React 18 to 19', p: `
      <ul>
        <li><b>Actions</b>: async functions passed to <code>&lt;form action={...}&gt;</code> with built-in pending state (<code>useActionState</code>, <code>useFormStatus</code>, <code>useOptimistic</code>).</li>
        <li><b>The <code>use</code> API</b> reads a promise or context during render (works with Suspense).</li>
        <li><b><code>ref</code> is a normal prop</b> for function components; <code>forwardRef</code> is no longer needed.</li>
        <li><b><code>&lt;Context&gt;</code> works as a provider</b> (no more <code>Context.Provider</code>).</li>
        <li><b>Document metadata</b>: <code>&lt;title&gt;</code>, <code>&lt;meta&gt;</code>, <code>&lt;link&gt;</code> inside components are hoisted to <code>&lt;head&gt;</code>.</li>
        <li><b>Removed</b>: <code>propTypes</code> and <code>defaultProps</code> on function components, string refs, legacy context.</li>
        <li><b>React Compiler</b> (a build plugin) adds memoisation automatically.</li>
      </ul>
      <p>Everything you learn about components, state and effects in React 18 still applies. The in-book playground runs React 18.3, so 19-only code is shown in the text.</p>` },
    { h: 'How to use this book', p: `
      <p>Each chapter has tabs: <b>Read</b>, <b>Live diagram</b> (watch renders and data move, try failure scenarios), <b>Flow</b> (step by step), <b>Try it</b> (edit and run real code), <b>Budget</b>, <b>Build</b> (a small working project) and <b>Check</b> (pitfalls, checklist, quiz). Do the <b>Try it</b> tab for every chapter: React is learned by changing code and watching the screen.</p>` },
  ],
  terms: [
    [`Component`, `A function that takes props and returns JSX. Name starts with a capital letter. The unit of reuse in React.`],
    [`JSX`, `Markup-like syntax inside JavaScript. A compiler turns it into function calls that create React elements.`],
    [`Props`, `The read-only inputs a parent passes to a component, like function arguments.`],
    [`State`, `Data a component remembers between renders. Changing it (through a setter) triggers a new render.`],
    [`Render`, `React calling your component function to find out what the UI should look like. Not the same as painting.`],
    [`Commit`, `The step where React applies the differences to the real DOM.`],
    [`Reconciliation`, `React's diffing: comparing the new element tree with the previous one to find minimal changes.`],
    [`Virtual DOM`, `The tree of lightweight React elements kept in memory, used for diffing before touching the real DOM.`],
    [`DOM`, `The browser's live tree of page elements. Slow to touch compared with plain objects.`],
    [`Bundle`, `The JavaScript file(s) produced by the build tool, with your code and libraries combined and minified.`],
    [`SPA`, `Single-page app: one HTML page, JavaScript swaps the screens without full reloads.`],
    [`SSR`, `Server-side rendering: the server returns ready HTML for each request, then the browser hydrates it.`],
    [`SSG`, `Static site generation: HTML built once at build time and served from a CDN.`],
    [`Hydration`, `Attaching React event handlers to HTML that was rendered on the server.`],
    [`Server Component (RSC)`, `A component that runs only on the server; its code is not sent to the browser.`],
    [`Framework`, `A layer on top of React (Next.js, React Router v7) adding routing, data loading and server rendering.`],
  ],
  links: [
    [`React: Quick Start`, `https://react.dev/learn`],
    [`React: Describing the UI`, `https://react.dev/learn/describing-the-ui`],
    [`Creating a React app (start a new project)`, `https://react.dev/learn/creating-a-react-app`],
    [`React 19 release post`, `https://react.dev/blog/2024/12/05/react-19`],
    [`createRoot reference`, `https://react.dev/reference/react-dom/client/createRoot`],
    [`Sunsetting Create React App`, `https://react.dev/blog/2025/02/14/sunsetting-create-react-app`],
  ],

  arch: [
    {
      id: 'boot', title: 'From URL to first paint (SPA)', vb: [360, 560],
      desc: `A visitor opens a single-page app. The tiny HTML file loads the JavaScript bundle, <code>createRoot</code> starts React, <code>App</code> renders its children and React writes the DOM. Tap any box for details, then try the scenarios.`,
      normal: `Normal day: every visit loads the bundle and ends in a painted page.`,
      labels: { sent: 'visits', done: 'painted', waiting: 'waiting', retry: 'retries', dlq: 'blank pages', failed: 'dropped' },
      zones: [{ label: 'Inside the browser tab', x: 8, y: 232, w: 344, h: 300, tone: 'net' }],
      nodes: [
        { id: 'src', label: 'Visitor', sub: 'opens the URL', icon: '🧑', x: 180, y: 40, kind: 'source', rate: 0.9,
          info: { what: `A person (or a search bot) requesting your page.`, breaks: [`A bot that does not run JavaScript sees only the empty root div.`] } },
        { id: 'html', label: 'index.html', sub: 'tiny shell', icon: '📄', x: 180, y: 115, conc: 6, cap: 6,
          info: { what: `The only HTML file of an SPA. It contains <code>&lt;div id="root"&gt;</code> and a script tag.`, how: [`Served from a CDN or static host`, `Very small (about 1 KB)`], breaks: [`If the script fails to load, the user sees a blank page.`] } },
        { id: 'bundle', label: 'main.js', sub: 'React + your code', icon: '📦', x: 180, y: 190, kind: 'ext', conc: 4, cap: 3,
          info: { what: `The JavaScript bundle. React and react-dom are about 55-60 KB gzipped by themselves; your code and libraries add to it.`, how: [`File name has a content hash so it can be cached for a year`, `Download + parse time grows with size`], breaks: [`CDN outage or a wrong path after deploy gives a blank page`, `A 2 MB bundle on a slow phone means seconds of white screen`], see: 'performance' } },
        { id: 'root', label: 'createRoot', sub: 'starts React', icon: '🚀', x: 180, y: 265, conc: 4, cap: 8,
          info: { what: `<code>createRoot(el).render(&lt;App /&gt;)</code> hands the root DOM node to React.`, see: 'tooling' } },
        { id: 'app', label: 'App', sub: 'root component', icon: '🧩', x: 180, y: 340, fanout: true, conc: 4, cap: 8,
          info: { what: `React calls <code>App()</code>. It returns JSX with child components; React renders each child in turn.`, how: [`Fan-out: one parent produces work for every child`], see: 'components-props' } },
        { id: 'head', label: 'Header', sub: 'component', icon: '🔹', x: 90, y: 415, conc: 4, cap: 10,
          info: { what: `A child component. Runs after its parent.` } },
        { id: 'main', label: 'ProductList', sub: 'component', icon: '🔹', x: 270, y: 415, conc: 4, cap: 6,
          info: { what: `Another child. Renders many cards from an array with <code>map</code> and keys.` } },
        { id: 'dom', label: 'Real DOM', sub: 'commit + paint', icon: '🖼️', x: 180, y: 490, kind: 'store', conc: 8, cap: 20,
          info: { what: `React writes the finished tree into the browser DOM (commit). The browser lays out and paints.` } },
        { id: 'blank', label: 'Blank page', sub: 'script failed', icon: '⬜', x: 295, y: 115, w: 90, kind: 'dlq', queue: true, qmax: 20,
          info: { what: `What users see when the bundle cannot load or throws before React starts.`, how: [`Add a <code>&lt;noscript&gt;</code> message and error monitoring`], breaks: [`Nobody notices until users complain, because the server returned 200 for the HTML.`] } },
      ],
      links: [
        { from: 'src', to: 'html', label: 'GET /' },
        { from: 'html', to: 'bundle', label: 'script tag', sync: true },
        { from: 'bundle', to: 'root', label: 'executes' },
        { from: 'root', to: 'app', label: 'render()' },
        { from: 'app', to: 'head' },
        { from: 'app', to: 'main' },
        { from: 'head', to: 'dom' },
        { from: 'main', to: 'dom' },
        { from: 'html', to: 'blank', fail: true, label: 'load failed' },
      ],
      scenarios: [
        { id: 'slow', label: 'Slow 3G phone', slow: { bundle: 0.15 }, desc: `<b>The bundle downloads slowly.</b> Visits pile up in front of <code>main.js</code> and the white-screen time grows. Fix: smaller bundle, code splitting, caching, a CDN.` },
        { id: 'cdn', label: 'Bundle 404 / CDN down', down: ['bundle'], desc: `<b>The script cannot load.</b> HTML arrives (HTTP 200) but nothing renders: every visit ends in a <b>blank page</b> (red). Typical after a bad deploy that removed old hashed files.` },
        { id: 'rush', label: 'Traffic x4', load: 4, desc: `<b>Four times the visitors.</b> A static host and CDN absorb this easily because each browser does its own rendering. This is the SPA scaling advantage: the work happens on the user's device.` },
      ],
    },
    {
      id: 'modes', title: 'Server rendering and hydration', vb: [360, 560],
      desc: `The same visit with a server in the loop (SSR or Server Components). The server asks the database for data, renders HTML, streams it, and the browser hydrates it. Note how the server and database now sit on the critical path.`,
      normal: `Normal day: the server renders, the browser hydrates, the page becomes interactive.`,
      labels: { sent: 'visits', done: 'interactive', waiting: 'waiting', retry: 'retries', dlq: 'fallbacks', failed: 'dropped' },
      zones: [{ label: 'Your servers', x: 8, y: 150, w: 344, h: 150, tone: 'net' }],
      nodes: [
        { id: 'v', label: 'Visitor', sub: 'opens the URL', icon: '🧑', x: 180, y: 40, kind: 'source', rate: 0.9, info: { what: `Browser or search bot. Bots get full HTML, which is why SSR helps SEO.` } },
        { id: 'edge', label: 'CDN / edge', sub: 'cache + routing', icon: '🌍', x: 180, y: 110, conc: 20, cap: 30,
          info: { what: `Serves cached static pages (SSG) directly. Cache misses go to the server.`, how: [`Static pages never reach the server at all`] } },
        { id: 'srv', label: 'App server', sub: 'renders React', icon: '🖥️', x: 180, y: 190, conc: 4, cap: 3,
          info: { what: `Runs your components to HTML (SSR) or Server Components. Node.js or an edge runtime.`, how: [`Limited slots: each render holds one while it waits for data`], breaks: [`Slow database makes every request slow`, `Server crash = no pages unless cached`], see: 'server-components' } },
        { id: 'db', label: 'API / DB', sub: 'data source', icon: '🗄️', x: 180, y: 265, kind: 'ext', conc: 6, cap: 8,
          info: { what: `Where data comes from. In the server model the component can await it directly.` } },
        { id: 'html', label: 'HTML stream', sub: 'markup + payload', icon: '📃', x: 180, y: 340, conc: 10, cap: 20,
          info: { what: `Rendered markup, streamed in chunks. Suspense boundaries let the shell arrive before slow parts.` } },
        { id: 'br', label: 'Browser', sub: 'hydrates', icon: '🌐', x: 180, y: 415, conc: 6, cap: 10,
          info: { what: `Shows HTML immediately, then downloads client JS and hydrates it.`, breaks: [`Hydration mismatch if server and client HTML differ (dates, random numbers)`], see: 'performance' } },
        { id: 'ui', label: 'Interactive', sub: 'buttons work', icon: '✅', x: 180, y: 490, kind: 'store', conc: 10, cap: 30,
          info: { what: `After hydration the page responds to clicks.` } },
        { id: 'static', label: 'Static copy', sub: 'stale fallback', icon: '🗃️', x: 295, y: 190, w: 90, kind: 'dlq', queue: true, qmax: 20,
          info: { what: `A cached or pre-built page served when the server is down. Old but better than an error.` } },
      ],
      links: [
        { from: 'v', to: 'edge', label: 'GET /shop' },
        { from: 'edge', to: 'srv', label: 'cache miss', sync: true },
        { from: 'srv', to: 'db', label: 'query', sync: true },
        { from: 'db', to: 'html', label: 'render' },
        { from: 'html', to: 'br', label: 'stream' },
        { from: 'br', to: 'ui', label: 'hydrate' },
        { from: 'edge', to: 'static', fail: true, label: 'server down', via: [[295, 110]] },
      ],
      scenarios: [
        { id: 'dbslow', label: 'Database slow', slow: { db: 0.12 }, desc: `<b>The data source answers slowly.</b> Server slots stay busy waiting (sync call), so requests queue at the server. Fix: cache, stream with Suspense, fetch in parallel.` },
        { id: 'srvdown', label: 'Server crash', down: ['srv'], desc: `<b>The app server is down.</b> The CDN falls back to a static copy (red). Without a fallback, every dynamic page would be an error. SPAs on a static host do not have this failure mode.` },
        { id: 'peak', label: 'Traffic x5', load: 5, desc: `<b>Five times the visitors.</b> Unlike the SPA, each request costs <i>server</i> CPU. Watch the server queue grow. Cache pages, use SSG for public content, or scale out.` },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens when a SPA loads', diagram: 'boot',
      steps: [
        { t: 'The browser asks for the page', links: ['src>html'], d: `<p>A normal HTTPS <code>GET /</code>. The host answers with a tiny HTML file: head, an empty <code>&lt;div id="root"&gt;</code> and a script tag with <code>type="module"</code>.</p>` },
        { t: 'The browser fetches the bundle', links: ['html>bundle'], d: `<p>The script tag triggers a second request. The file name carries a content hash (<code>index-4f3a9c.js</code>) so it can be cached for a long time and replaced safely on every deploy.</p>`, tip: `Slow link? This download is usually the longest step. Watch the bundle size.` },
        { t: 'JavaScript runs main.jsx', links: ['bundle>root'], d: `<p>The browser parses and executes the code: imports resolve, then <code>createRoot(...).render(&lt;App /&gt;)</code> is called.</p>` },
        { t: 'React renders App', links: ['root>app'], d: `<p>React calls your <code>App</code> function. It returns JSX: plain objects describing child components and HTML tags. Nothing has touched the DOM yet. This is the <b>render phase</b>.</p>` },
        { t: 'Children render', links: ['app>head', 'app>main'], d: `<p>React walks down the tree and calls each child component with its props. Lists are turned into elements with <code>map</code>; each item needs a <code>key</code>.</p>` },
        { t: 'Commit to the DOM', links: ['head>dom', 'main>dom'], d: `<p>With the whole tree known, React creates the real DOM nodes and inserts them in one go (<b>commit phase</b>). The browser then lays out and paints.</p>` },
        { t: 'Later updates are tiny', nodes: ['app', 'dom'], d: `<p>After a click, a state setter schedules a re-render. React runs the affected components, diffs the result and patches only the changed DOM nodes. The bundle is never downloaded again.</p>`, warn: `If the script in step 2 fails, steps 3 to 6 never run: the page stays blank.` },
      ],
    },
    {
      title: 'SSR request with streaming and hydration', diagram: 'modes',
      steps: [
        { t: 'Request hits the edge', links: ['v>edge'], d: `<p>The CDN checks its cache. A static (SSG) page is answered right here. A dynamic page is passed to the server.</p>` },
        { t: 'Server starts rendering', links: ['edge>srv'], d: `<p>The framework matches the route and calls your components on the server. This holds one server slot until the response is finished.</p>` },
        { t: 'Data is fetched on the server', links: ['srv>db'], d: `<p>Server components (or loaders) can <code>await</code> the database or API directly. Secrets stay on the server.</p>`, warn: `Sequential awaits add up. Start independent fetches together.` },
        { t: 'HTML is streamed', links: ['db>html', 'html>br'], d: `<p>React sends the page shell first and fills in slower parts as they resolve (Suspense). The browser can paint before the whole page is ready.</p>` },
        { t: 'The browser hydrates', links: ['br>ui'], d: `<p>Client JavaScript downloads and React attaches handlers to the existing HTML with <code>hydrateRoot</code>. Only then do buttons respond. If the client would render something different from the server HTML you get a hydration mismatch warning.</p>`, tip: `Server Components send no JS for server-only parts, so hydration has less to do.` },
        { t: 'When the server is down', links: ['edge>static'], d: `<p>A good setup serves a cached or static page instead of an error.</p>` },
      ],
    },
  ],

  options: {
    intro: `Rendering mode is a trade between <b>speed, freshness, SEO and server cost</b>. Most real sites use two or three modes at once.`,
    cols: ['', 'SPA (Vite)', 'SSR', 'SSG', 'Server Components'],
    rows: [
      ['HTML built', 'In the browser', 'On server, per request', 'At build time', 'On server, per component'],
      ['First content', 'After JS loads and runs', 'Fast (HTML first)', 'Fastest (CDN file)', 'Fast, streamed'],
      ['SEO', 'Weak unless pre-rendered', 'Good', 'Excellent', 'Good'],
      ['Fresh data', 'Fetch after load', 'Every request', 'Only at rebuild / revalidate', 'Every request or cached'],
      ['Server needed', 'No (static host)', 'Yes', 'No', 'Yes'],
      ['JS sent to browser', 'Everything', 'Everything (for hydration)', 'Everything', 'Only client components'],
      ['Typical tool', 'Vite + React Router', 'Next.js, React Router v7', 'Next.js, Astro, Vite plugins', 'Next.js App Router'],
      ['Hosting cost', 'Very low', 'Server compute', 'Very low', 'Server compute'],
    ],
    best: [
      { name: 'SPA with Vite', when: `Dashboards, admin panels, tools behind a login, internal apps. SEO does not matter and you want the simplest hosting.` },
      { name: 'Next.js / framework with SSR + RSC', when: `Public product pages, content sites that need SEO, personalised pages, or UI and API in one project.` },
      { name: 'SSG', when: `Docs, blogs, marketing pages. Content changes rarely; speed and low cost matter most.` },
      { name: 'Mix', when: `Marketing pages static, product pages server-rendered, account area as a client-side SPA. Frameworks let you choose per route.` },
    ],
  },
  decide: {
    title: 'Which rendering mode for my app?', start: 'q1',
    nodes: {
      q1: { q: `Do public search engines or link previews need to see the content?`, a: [[`Yes`, 'q2'], [`No (behind login / internal)`, 'rSpa']] },
      q2: { q: `Does the content change rarely (blog, docs, marketing)?`, a: [[`Yes`, 'rSsg'], [`No, it is personal or changes constantly`, 'q3']] },
      q3: { q: `Are you happy to run and pay for a server (or serverless functions)?`, a: [[`Yes`, 'rSsr'], [`No, static hosting only`, 'rPre']] },
      rSpa: { r: `SPA with Vite`, why: `Simplest to build and host. Add code splitting and a router. SEO is not a goal here.` },
      rSsg: { r: `Static generation (SSG)`, why: `Pre-build pages and serve from a CDN. Cheapest, fastest. Use revalidation if you need occasional updates.` },
      rSsr: { r: `Framework with SSR / Server Components`, why: `Next.js or React Router v7 framework mode. Stream HTML, fetch on the server, send less JavaScript.` },
      rPre: { r: `SPA plus pre-rendering of key pages`, why: `Pre-render the public routes at build time (a framework or plugin can do this) and keep the rest client-side.` },
    },
  },

  cost: {
    intro: `Estimate <b>time until the page is usable</b> for the three delivery styles. The numbers are rough models (not benchmarks): they show which input matters most. Change the network and see how the winner changes.`,
    measure: { suffix: ' ms', per: ' to interactive', unit: 'ms' },
    inputs: [
      { id: 'js', label: `JavaScript size (gzipped)`, min: 50, max: 1500, val: 250, log: true, unit: 'KB' },
      { id: 'rtt', label: `Network round-trip time`, min: 20, max: 600, val: 150, log: true, unit: 'ms' },
      { id: 'mbps', label: `Download speed`, min: 1, max: 100, val: 10, log: true, unit: 'Mbps' },
      { id: 'api', label: `Data fetch time (server side)`, min: 20, max: 1500, val: 300, log: true, unit: 'ms' },
    ],
    plans: [
      { name: `SPA (client rendering)`, note: `HTML, then JS, then data, then render`, items: [
        { label: `HTML: connect + request`, note: `2 round trips`, unit: 'ms', price: 1, qty: v => 2 * v.rtt },
        { label: `Download JavaScript`, note: `KB x 8 / Mbps`, unit: 'ms', price: 1, qty: v => v.js * 8 / v.mbps },
        { label: `Parse and run JavaScript`, note: `about 3 ms per KB on a mid phone`, unit: 'ms', price: 1, qty: v => v.js * 3 },
        { label: `Fetch data from the browser`, note: `1 round trip + API time`, unit: 'ms', price: 1, qty: v => v.rtt + v.api },
        { label: `First render`, unit: 'ms', price: 1, qty: v => 40 },
      ] },
      { name: `SSR (server rendering + hydration)`, note: `content early, interactive after hydration`, items: [
        { label: `HTML: connect + request`, unit: 'ms', price: 1, qty: v => 2 * v.rtt },
        { label: `Server fetches data and renders`, unit: 'ms', price: 1, qty: v => v.api + 60 },
        { label: `Download JavaScript for hydration`, unit: 'ms', price: 1, qty: v => v.js * 8 / v.mbps },
        { label: `Parse JS and hydrate`, note: `about 4 ms per KB`, unit: 'ms', price: 1, qty: v => v.js * 4 },
      ] },
      { name: `SSG (pre-built HTML on a CDN)`, note: `nearby CDN, no data wait`, items: [
        { label: `HTML from a nearby edge`, unit: 'ms', price: 1, qty: v => v.rtt * 0.8 },
        { label: `Download JavaScript for hydration`, unit: 'ms', price: 1, qty: v => v.js * 8 / v.mbps },
        { label: `Parse JS and hydrate`, unit: 'ms', price: 1, qty: v => v.js * 4 },
      ] },
    ],
    note: `Simplified model: ignores caching, HTTP/2 parallelism, images and layout. SSR and SSG show useful content much earlier than the number above (right after the HTML); the total is time until buttons work. Use Lighthouse and real devices for real numbers.`,
    tipsTitle: `What moves the needle`,
    tips: [
      `JavaScript size hurts twice: download <i>and</i> parse. On slow phones parsing often costs more than the network. Split code per route.`,
      `A SPA's data fetch starts only after the JS runs. Start it earlier: route loaders, preloading, or server rendering.`,
      `SSR trades browser work for server work and a longer wait for the first byte. Streaming with Suspense reduces the pain.`,
      `Static pages on a CDN win whenever the content allows it.`,
    ],
  },

  playground: [
    { title: `JSX is just function calls`, desc: `The same button written with <code>React.createElement</code> and with JSX. Click both and watch the console. JSX is syntax sugar that your build tool compiles into these calls.`,
      try: [`Change the text of one button and see only that one change.`, `Add a third argument to <code>h(...)</code> to create a button with two children.`, `Log <code>plain</code> in the console to see the element is a plain object.`],
      code: `const { createElement: h } = React;

function App() {
  const plain = h('button', { onClick: () => console.log('plain clicked') }, 'Say hi (createElement)');
  console.log('element type:', plain.type, 'props:', plain.props);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <p>Button 1 is built without JSX:</p>
      {plain}
      <p>Button 2 is built with JSX:</p>
      <button onClick={() => console.log('jsx clicked')}>Say hi (JSX)</button>
    </div>
  );
}` },
    { title: `State change = re-render`, desc: `Typing changes state in <code>App</code>, so <code>App</code> renders again, and so does its child <code>Badge</code> (children re-render with the parent by default). Watch the console.`,
      try: [`Type in the box: both components log "rendered" on every key.`, `Click +1 and note the order: parent first, then child.`, `Wrap Badge in <code>React.memo</code> and compare the logs when typing.`],
      code: `const { useState } = React;

function Badge({ n }) {
  console.log('Badge rendered');
  return <b style={{ color: 'teal' }}>{n}</b>;
}

function App() {
  const [count, setCount] = useState(0);
  const [text, setText] = useState('');
  console.log('App rendered');
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <input value={text} onChange={e => setText(e.target.value)} placeholder="type here" />
      <button onClick={() => setCount(c => c + 1)} style={{ marginLeft: 8 }}>+1</button>
      <p>Count: <Badge n={count} /></p>
      <p>You typed: {text}</p>
    </div>
  );
}` },
    { title: `A tiny single-page app`, desc: `Pages switch without reloading the browser: React just renders different components for different state. A real app uses a router, but the idea is this.`,
      try: [`Add a third page (for example "Contact").`, `Add a "Back to list" button inside the detail page.`],
      code: `const { useState } = React;

const PRODUCTS = [
  { id: 1, name: 'Masala tea', price: 120 },
  { id: 2, name: 'Filter coffee', price: 240 },
  { id: 3, name: 'Lemon soda', price: 60 },
];

function List({ onOpen }) {
  return (
    <ul>
      {PRODUCTS.map(p => (
        <li key={p.id}>
          {p.name} <button onClick={() => onOpen(p.id)}>open</button>
        </li>
      ))}
    </ul>
  );
}

function Detail({ id }) {
  const p = PRODUCTS.find(x => x.id === id);
  return <p>{p.name} costs Rs {p.price}</p>;
}

function App() {
  const [page, setPage] = useState('list');
  const [id, setId] = useState(null);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <nav>
        <button onClick={() => setPage('list')}>Products</button>
        <button onClick={() => setPage('about')}>About</button>
      </nav>
      {page === 'list' && <List onOpen={x => { setId(x); setPage('detail'); }} />}
      {page === 'detail' && <Detail id={id} />}
      {page === 'about' && <p>A tiny shop, built with React.</p>}
    </div>
  );
}` },
  ],

  build: {
    intro: `Create a working React 19 + Vite project, run it, edit a component, and ship a production build. This is the base used in the rest of the book.`,
    arch: `Vite project with <code>index.html</code>, <code>src/main.jsx</code>, <code>src/App.jsx</code> and a <code>ProductCard</code> component. Runs on <code>http://localhost:5173</code>.`,
    verify: [
      `<code>npm run dev</code> opens a page with your product list; editing <code>App.jsx</code> updates the browser without a reload.`,
      `<code>npm run build</code> creates <code>dist/</code> with a hashed JS file; <code>npm run preview</code> serves it.`,
      `In DevTools Network tab you can see <code>index.html</code> (about 1 KB) and one JS file.`,
    ],
    steps: [
      { t: `Check Node and create the project`, d: `Vite needs a current Node.js LTS (check the Vite docs for the minimum). The command asks for a name and variant; choose <b>React</b> and <b>JavaScript</b> (or TypeScript later).`,
        shell: `node --version\nnpm create vite@latest shop-ui -- --template react\ncd shop-ui\nnpm install\nnpm run dev` },
      { t: `Look at the entry point`, d: `Open <code>index.html</code> and <code>src/main.jsx</code>. Find the root div, the script tag and the <code>createRoot</code> call.`,
        code: `// src/main.jsx\nimport { StrictMode } from 'react';\nimport { createRoot } from 'react-dom/client';\nimport App from './App.jsx';\n\ncreateRoot(document.getElementById('root')).render(\n  <StrictMode>\n    <App />\n  </StrictMode>\n);` },
      { t: `Write a component`, d: `Create <code>src/ProductCard.jsx</code> and use it from <code>App.jsx</code>. Props go in, JSX comes out.`,
        code: `// src/ProductCard.jsx\nexport default function ProductCard({ name, price }) {\n  return (\n    <li>\n      {name} - Rs {price}\n    </li>\n  );\n}\n\n// src/App.jsx\nimport ProductCard from './ProductCard.jsx';\n\nconst products = [\n  { id: 1, name: 'Masala tea', price: 120 },\n  { id: 2, name: 'Filter coffee', price: 240 },\n];\n\nexport default function App() {\n  return (\n    <main>\n      <h1>Shop</h1>\n      <ul>\n        {products.map(p => (\n          <ProductCard key={p.id} name={p.name} price={p.price} />\n        ))}\n      </ul>\n    </main>\n  );\n}` },
      { t: `Add state`, d: `A counter proves that React re-renders on state change. Put it in <code>App.jsx</code> and watch HMR keep state while you edit markup.`,
        code: `import { useState } from 'react';\n\nexport default function App() {\n  const [cart, setCart] = useState(0);\n  return (\n    <main>\n      <button onClick={() => setCart(c => c + 1)}>Cart: {cart}</button>\n    </main>\n  );\n}` },
      { t: `Build and preview the production bundle`, d: `The build minifies, tree-shakes and hashes file names. Preview serves <code>dist/</code> locally.`,
        shell: `npm run build\nnpm run preview` },
    ],
  },

  pitfalls: [
    { t: `Thinking React is a full framework`, symptom: `You look for built-in routing, data fetching or a form library and cannot find them.`, cause: `React is only the UI layer.`, fix: `Pick a router (React Router) and a data tool (TanStack Query) or choose a framework such as Next.js that includes them.` },
    { t: `Starting a new project with Create React App`, symptom: `Old tutorials say <code>npx create-react-app</code>; it is slow and unmaintained.`, cause: `CRA was deprecated in 2025.`, fix: `Use <code>npm create vite@latest</code> or a framework. See the Tooling chapter.` },
    { t: `Blank page after deploy`, symptom: `Site loads, nothing renders, console shows 404 for a JS file.`, cause: `Wrong base path (site hosted in a sub-folder), or old cached HTML pointing at deleted hashed files.`, fix: `Set Vite <code>base</code> correctly, do not cache <code>index.html</code> long, keep SPA fallback rewrites.` },
    { t: `SPA with great SEO expectations`, symptom: `Google and link previews show an empty page or the default title.`, cause: `Content only exists after JavaScript runs.`, fix: `Pre-render or server-render public pages (SSG/SSR) and set titles and meta tags per page.` },
    { t: `Hydration mismatch`, symptom: `Console warns "Text content did not match" in SSR apps.`, cause: `Server and client rendered different output (<code>Date.now()</code>, <code>Math.random()</code>, <code>window</code> checks).`, fix: `Render the same thing on both; move browser-only values into an effect after hydration.` },
    { t: `Believing "the virtual DOM makes it fast"`, symptom: `You skip thinking about re-render cost and the app feels slow with big lists.`, cause: `Diffing still costs CPU. React is fast enough by default, not infinitely.`, fix: `Keep state local, keep lists small or virtualised, measure with the Profiler before optimising.` },
    { t: `Putting secrets in client code`, symptom: `API key visible in the browser's Sources tab.`, cause: `Everything in a SPA bundle is public.`, fix: `Keep secrets on a server or Server Function; the browser gets only public keys.` },
  ],
  checklist: [
    `I can explain "UI is a function of state" in one sentence.`,
    `I know the path: index.html, bundle, createRoot, App, DOM.`,
    `I can say what render and commit mean, and that render is not paint.`,
    `I chose SPA, SSR, SSG or a mix for my app and can justify it (SEO, freshness, hosting).`,
    `New projects start from Vite or a framework, not Create React App.`,
    `I know which features need React 19 (Actions, use, ref as prop) and which work in 18.`,
    `I know nothing in a client bundle is secret.`,
    `I have a project running locally with <code>npm run dev</code> and a production build with <code>npm run build</code>.`,
  ],
  quiz: [
    { q: `What does React do when state changes?`, a: [`Reloads the page`, `Re-runs affected components, compares the result and updates only the changed DOM`, `Edits the DOM directly as you set state`, `Re-downloads the bundle`], c: 1, why: `React re-renders, diffs against the previous result and commits the minimal DOM changes.` },
    { q: `Which is the best fit for a dashboard behind a login with no SEO needs?`, a: [`SSG`, `A SPA built with Vite`, `A server-rendered page per click`, `A static HTML file`], c: 1, why: `A SPA on static hosting is the simplest and cheapest; SEO does not matter.` },
    { q: `What is hydration?`, a: [`Compressing the bundle`, `Attaching React event handlers to server-rendered HTML`, `Fetching data on the server`, `Saving state to disk`], c: 1, why: `hydrateRoot makes server HTML interactive.` },
    { q: `Where does a Server Component run?`, a: [`In the browser`, `Only on the server; its code is not sent to the browser`, `In a web worker`, `At build time only`], c: 1, why: `Server Components render on the server (per request or at build) and ship no component code to the client.` },
    { q: `What is the recommended way to start a new plain React SPA in 2026?`, a: [`Create React App`, `Vite`, `Copy a script tag from a CDN`, `Webpack from scratch`], c: 1, why: `CRA is deprecated. Vite is the standard lightweight setup; frameworks are recommended for full-featured apps.` },
    { q: `What does "render" mean in React?`, a: [`Painting pixels`, `Calling component functions to compute what the UI should be`, `Writing to the database`, `Compiling JSX`], c: 1, why: `Render is just running your components. Commit writes the DOM; the browser paints afterwards.` },
    { q: `A SPA page shows blank in the browser and DevTools shows a 404 for main.js. What failed?`, a: [`React crashed during render`, `The bundle never loaded, so React never started`, `The API is down`, `CSS is missing`], c: 1, why: `If the script fails to load, createRoot never runs and the root div stays empty.` },
  ],
});


BOOK.add({
  id: 'js-for-react', part: 1, order: 2, icon: '🟨', minutes: 40,
  title: 'The JavaScript you need for React',
  tagline: 'let/const, arrow functions, destructuring, spread, modules, array methods, async/await, closures and immutability.',
  summary: `React is "just JavaScript". Most beginner struggles are JavaScript struggles in disguise: <code>map</code> on arrays, destructuring props, copying objects without mutating them, and understanding when callbacks run. This chapter covers exactly the JavaScript that React code uses every day.`,
  analogy: `Learning React without modern JavaScript is like learning to cook without knowing how to use a knife. The recipes (components) are simple; every step uses the same few cuts (map, filter, spread, destructuring). Master the cuts and every recipe becomes easy.`,
  points: [
    `Use <code>const</code> by default, <code>let</code> only when you reassign, never <code>var</code>.`,
    `<b>Destructuring</b> and <b>spread</b> (<code>...</code>) are in almost every component: <code>function Card({ title, ...rest })</code>.`,
    `<b>map / filter / find / reduce</b> turn data arrays into UI and new data without loops that mutate.`,
    `React state must be treated as <b>immutable</b>: build a new object or array instead of changing the old one.`,
    `<code>async/await</code> and <code>fetch</code> power data loading. <code>fetch</code> does <b>not</b> throw on HTTP 404 or 500; check <code>res.ok</code>.`,
    `<b>Closures</b>: every render's functions remember the values from that render. This explains "stale state" bugs.`,
    `JavaScript runs one thing at a time. Long synchronous work freezes the page; promises and timers let the browser stay responsive.`,
  ],
  read: [
    { h: 'Variables, functions and template strings', p: `
      <p><code>const</code> means the <i>binding</i> cannot be reassigned (the object it points to can still change; that is why immutability is a habit, not a language rule). <code>let</code> allows reassignment. Both are block-scoped.</p>
<pre><code>const price = 120;
let qty = 1;
qty = qty + 1;

// arrow function: short form, no own "this"
const total = (p, q) =&gt; p * q;

// template string (backticks), expressions inside &#36;{ }
const label = &#96;Total: Rs &#36;{total(price, qty)}&#96;;</code></pre>
      <p>Arrow functions are everywhere in React: <code>onClick={() =&gt; setOpen(true)}</code>. A body in <code>( )</code> returns an object directly: <code>const make = n =&gt; ({ id: n })</code>.</p>` },
    { h: 'Destructuring, spread and rest', p: `
      <p><b>Destructuring</b> pulls values out of objects and arrays into variables. <b>Spread</b> (<code>...</code>) copies items into a new object or array. <b>Rest</b> collects "the others".</p>
<pre><code>const user = { name: 'Asha', city: 'Pune', role: 'admin' };
const { name, city = 'Delhi' } = user;      // default if missing
const { role, ...others } = user;           // rest: { name, city }

const next = { ...user, city: 'Chennai' };  // copy + override
const nums = [1, 2, 3];
const more = [...nums, 4];                  // [1,2,3,4]

const [first, second] = nums;               // array destructuring
const [count, setCount] = useState(0);      // you will write this a lot

function Button({ label, onClick, ...rest }) {
  return &lt;button onClick={onClick} {...rest}&gt;{label}&lt;/button&gt;;
}</code></pre>
      <p class="note">Spread is a <b>shallow</b> copy. Nested objects are still shared. Copy each level you change.</p>` },
    { h: 'Modules: import and export', p: `
      <p>Every file is a module. A file can have one <b>default export</b> and many <b>named exports</b>.</p>
<pre><code>// Button.jsx
export default function Button() { ... }     // default
export const SIZES = ['sm', 'md', 'lg'];     // named

// App.jsx
import Button, { SIZES } from './Button.jsx';
import { useState } from 'react';            // package
import * as utils from './utils.js';         // everything
const mod = await import('./Chart.jsx');     // dynamic, loaded later</code></pre>
      <p>Relative paths start with <code>./</code>. Packages have no dot. Bundlers use imports to <b>tree-shake</b> unused code, so prefer named imports from libraries.</p>` },
    { h: 'Array methods you will use every day', p: `
      <p>Rendering a list is <code>array.map(...)</code>. These methods never change the original array (they return new values), which is exactly what React wants.</p>
      <table><tr><th>Method</th><th>Returns</th><th>React use</th></tr>
      <tr><td><code>map(fn)</code></td><td>New array, same length</td><td>Data to JSX list</td></tr>
      <tr><td><code>filter(fn)</code></td><td>Items where fn is true</td><td>Search, remove an item</td></tr>
      <tr><td><code>find(fn)</code></td><td>First match or undefined</td><td>Look up by id</td></tr>
      <tr><td><code>some / every</code></td><td>true or false</td><td>Validation, "any selected?"</td></tr>
      <tr><td><code>reduce(fn, start)</code></td><td>One value</td><td>Totals, group by</td></tr>
      <tr><td><code>sort / reverse / splice / push</code></td><td><b>Mutate</b> the array</td><td>Avoid on state. Copy first: <code>[...a].sort()</code>, or <code>toSorted()</code></td></tr></table>
<pre><code>const cart = [{ id: 1, price: 120, qty: 2 }, { id: 2, price: 60, qty: 1 }];
const total = cart.reduce((sum, i) =&gt; sum + i.price * i.qty, 0);   // 300
const cheap = cart.filter(i =&gt; i.price &lt; 100);
const ids = cart.map(i =&gt; i.id);
const withoutOne = cart.filter(i =&gt; i.id !== 1);   // "delete" in state</code></pre>` },
    { h: 'Optional chaining, nullish and logical operators', p: `
      <p><code>?.</code> stops safely at null/undefined. <code>??</code> gives a default only for null/undefined. <code>||</code> gives a default for any falsy value (0, '' and false too), which is often a bug.</p>
<pre><code>const city = user?.address?.city;        // undefined instead of a crash
const pageSize = settings.size ?? 20;    // 0 stays 0
const bad = settings.size || 20;         // 0 becomes 20!
onSave?.();                              // call only if a function was passed</code></pre>
      <p><code>a &amp;&amp; b</code> returns <code>b</code> if <code>a</code> is truthy, else <code>a</code>. In JSX: <code>{isAdmin &amp;&amp; &lt;AdminMenu /&gt;}</code>. Careful: <code>{count &amp;&amp; ...}</code> renders a literal <b>0</b> when count is 0.</p>` },
    { h: 'Promises, async/await and fetch', p: `
      <p>A <b>promise</b> is a value that arrives later. <code>await</code> pauses the function (not the whole page) until it arrives. Always handle failure with <code>try/catch</code>.</p>
<pre><code>async function loadProducts(signal) {
  const res = await fetch('/api/products', { signal });
  if (!res.ok) throw new Error('HTTP ' + res.status);   // fetch does NOT throw for 404/500
  return res.json();
}

try {
  const list = await loadProducts();
} catch (err) {
  console.error(err);      // network down or HTTP error
}

// run independent requests together
const [a, b] = await Promise.all([fetch('/a'), fetch('/b')]);</code></pre>
      <p>An <code>AbortController</code> lets you cancel a request (when a component unmounts or a new search replaces an old one). Chapter <a href="#/c/data-fetching">Data fetching</a> shows why you usually let a library do this.</p>` },
    { h: 'Closures: why handlers "remember" old values', p: `
      <p>A function remembers the variables around it when it was created. In React every render creates new functions that remember <b>that render's</b> props and state.</p>
<pre><code>function Counter() {
  const [count, setCount] = useState(0);
  function showLater() {
    setTimeout(() =&gt; console.log(count), 2000);  // prints the count from THIS render
  }
  ...
}</code></pre>
      <p>Click "+1" three times after pressing "show later" and it still prints the old number. That is not a bug; it is a closure. When you need the latest value, use the updater form <code>setCount(c =&gt; c + 1)</code> or a ref (Refs chapter).</p>` },
    { h: 'Immutability: never change, always replace', p: `
      <p>React decides whether something changed by comparing references (<code>Object.is</code>). If you mutate an object and set it back, the reference is the same and React may skip the update.</p>
<pre><code>// WRONG: mutates state
todos[0].done = true;
setTodos(todos);

// RIGHT: new array, new object only for the changed item
setTodos(todos.map(t =&gt; t.id === 1 ? { ...t, done: true } : t));

setTodos([...todos, newTodo]);                    // add
setTodos(todos.filter(t =&gt; t.id !== 1));          // remove
setUser({ ...user, address: { ...user.address, city: 'Goa' } });  // nested</code></pre>
      <p>For deep trees the <code>Immer</code> library (built into Redux Toolkit) lets you write "mutating" code that is turned into immutable updates.</p>` },
    { h: 'The event loop in 60 seconds', p: `
      <p>JavaScript in the browser has one thread. It runs the <b>call stack</b> to completion, then takes the next task. <b>Promise callbacks (microtasks)</b> run right after the current code finishes; <b>timers, clicks and network events (tasks)</b> run after that, and the browser may paint between tasks.</p>
<pre><code>console.log('1');
setTimeout(() =&gt; console.log('3 timer'), 0);
Promise.resolve().then(() =&gt; console.log('2 promise'));
console.log('1b');
// order: 1, 1b, 2 promise, 3 timer</code></pre>
      <p>Consequence for React: a slow loop inside render or an event handler <b>blocks painting</b>, so the UI freezes. Move heavy work out, split it, or use <code>useTransition</code> (Performance chapter).</p>` },
  ],
  terms: [
    [`const / let`, `Block-scoped variable declarations. const cannot be reassigned.`],
    [`Arrow function`, `Short function syntax <code>(a) =&gt; a + 1</code>. Does not bind its own <code>this</code>.`],
    [`Destructuring`, `Unpacking object properties or array items into variables: <code>const { a } = obj</code>.`],
    [`Spread / rest`, `<code>...x</code> copies items out (spread) or gathers the remaining items (rest).`],
    [`Template literal`, `String in backticks that can contain expressions and span lines.`],
    [`Module`, `A file with its own scope that shares code with <code>import</code> and <code>export</code>.`],
    [`Tree-shaking`, `Build step that drops exports nobody imports.`],
    [`Optional chaining`, `<code>a?.b</code> returns undefined instead of throwing when a is null or undefined.`],
    [`Nullish coalescing`, `<code>a ?? b</code> uses b only when a is null or undefined.`],
    [`Promise`, `Object representing a value that will be available later (or an error).`],
    [`async / await`, `Syntax for writing promise code that reads top to bottom.`],
    [`Closure`, `A function together with the variables it captured from where it was created.`],
    [`Immutability`, `Treating data as read-only: create a changed copy instead of editing in place.`],
    [`Shallow copy`, `A copy of the top level only; nested objects are shared with the original.`],
    [`Event loop`, `The mechanism that runs tasks and promise callbacks one after another on the single JS thread.`],
    [`Microtask`, `A queued promise callback that runs as soon as the current code finishes, before the next task.`],
  ],
  links: [
    [`MDN: JavaScript guide`, `https://developer.mozilla.org/docs/Web/JavaScript/Guide`],
    [`javascript.info (free modern tutorial)`, `https://javascript.info/`],
    [`React: Updating objects in state`, `https://react.dev/learn/updating-objects-in-state`],
    [`React: Updating arrays in state`, `https://react.dev/learn/updating-arrays-in-state`],
    [`MDN: Using the Fetch API`, `https://developer.mozilla.org/docs/Web/API/Fetch_API/Using_Fetch`],
    [`MDN: Event loop`, `https://developer.mozilla.org/docs/Web/JavaScript/Event_loop`],
  ],

  arch: [
    {
      id: 'loop', title: 'Click, fetch and the event loop', vb: [360, 500],
      desc: `A click runs a handler on the call stack, which starts a <code>fetch</code>. The network works in the background; when it answers, the promise callback waits in a queue until the stack is empty, then runs and updates the screen. Try making the stack busy or the network slow.`,
      normal: `Normal day: clicks run quickly, the network answers, the screen updates.`,
      labels: { sent: 'clicks', done: 'screen updates', waiting: 'waiting', retry: 'retries', dlq: 'error states', failed: 'dropped' },
      nodes: [
        { id: 'click', label: 'User click', sub: 'event', icon: '👆', x: 180, y: 40, kind: 'source', rate: 0.9, info: { what: `Every click, key press or timer becomes a task for the event loop.` } },
        { id: 'stack', label: 'Call stack', sub: 'runs your code', icon: '📚', x: 180, y: 115, conc: 2, cap: 6,
          info: { what: `Only one function runs at a time. Your click handler, and any render it triggers, run here.`, how: [`Slots: 1. Nothing else runs while it is busy`], breaks: [`A heavy loop here freezes clicks and painting`], see: 'performance' } },
        { id: 'net', label: 'fetch()', sub: 'browser network', icon: '🌐', x: 180, y: 190, kind: 'ext', conc: 6, cap: 3,
          info: { what: `The browser does the network work off the main thread. Your code is not blocked while waiting.`, breaks: [`Offline: the promise rejects. HTTP error: <code>res.ok</code> is false`], see: 'data-fetching' } },
        { id: 'mq', label: 'Callback queue', sub: 'promise .then', icon: '📥', x: 180, y: 265, kind: 'queue', queue: true, qmax: 20, cap: 8,
          info: { what: `Finished promises wait here. They run only when the call stack is empty.` } },
        { id: 'loop', label: 'Event loop', sub: 'moves work in', icon: '🔄', x: 180, y: 340, conc: 2, cap: 8,
          info: { what: `Checks: is the stack empty? Then push the next callback.` } },
        { id: 'ui', label: 'Screen', sub: 'setState + render', icon: '🖼️', x: 180, y: 415, kind: 'store', conc: 8, cap: 20,
          info: { what: `The callback calls <code>setData(...)</code>, React renders, and the browser paints.` } },
        { id: 'err', label: 'Error state', sub: 'catch block', icon: '⚠️', x: 295, y: 190, w: 90, kind: 'dlq', queue: true, qmax: 20,
          info: { what: `Where your <code>catch</code> shows "Something went wrong". Without a catch, the user sees nothing.` } },
      ],
      links: [
        { from: 'click', to: 'stack', label: 'handler' },
        { from: 'stack', to: 'net', label: 'fetch(url)', sync: true },
        { from: 'net', to: 'mq', label: 'resolved' },
        { from: 'mq', to: 'loop', label: 'stack empty?' },
        { from: 'loop', to: 'ui', label: 'setState' },
        { from: 'stack', to: 'err', fail: true, label: 'catch' },
      ],
      scenarios: [
        { id: 'slownet', label: 'Slow network', slow: { net: 0.2 }, desc: `<b>The network is slow.</b> Requests pile up at <code>fetch()</code> but the page stays responsive: waiting is free. Show a loading state so the user knows.` },
        { id: 'heavy', label: 'Heavy loop', slow: { stack: 0.12 }, desc: `<b>A long synchronous loop runs in a handler.</b> The single call stack is busy, so new clicks <b>wait</b>. This is a frozen UI. Fix: do less work, move it to a Web Worker, or use <code>useTransition</code>.` },
        { id: 'offline', label: 'Offline', down: ['net'], desc: `<b>No network.</b> The promise rejects and control goes to your <code>catch</code> (red). If you forgot the catch, you get an unhandled rejection and the user sees nothing.` },
        { id: 'burst', label: 'Clicks x4', load: 4, desc: `<b>The user is mashing the button.</b> One thread handles clicks one by one; many fetches run in parallel in the browser. Disable the button while loading or debounce.` },
      ],
    },
  ],

  flows: [
    {
      title: 'One click that loads data', diagram: 'loop',
      steps: [
        { t: 'The click handler runs', links: ['click>stack'], d: `<p>The browser puts the click on the task queue; the event loop runs your handler on the empty call stack.</p>` },
        { t: 'fetch starts and returns a promise at once', links: ['stack>net'], d: `<p><code>await fetch(url)</code> hands the request to the browser and <b>pauses this function</b>. The stack is now free, so the page can paint and handle other clicks.</p>`, tip: `Waiting on the network costs no CPU.` },
        { t: 'The response arrives', links: ['net>mq'], d: `<p>When headers arrive the promise resolves and its continuation is queued. Note: HTTP 404 or 500 still resolve; check <code>res.ok</code>.</p>`, warn: `A network failure rejects; an HTTP error status does not.` },
        { t: 'The loop runs the continuation', links: ['mq>loop'], d: `<p>As soon as the stack is empty the loop runs the code after <code>await</code>: parse JSON, then call the state setter.</p>` },
        { t: 'State is set, React renders', links: ['loop>ui'], d: `<p><code>setData(list)</code> schedules a render; React runs components, commits the DOM, the browser paints. The user sees the data.</p>` },
        { t: 'On failure the catch runs', links: ['stack>err'], d: `<p>In <code>catch</code> set an error state so the UI can show a message and a retry button.</p>` },
      ],
    },
  ],

  options: {
    intro: `Several ways to do the same job in modern JavaScript. For React state, the right column is almost always the immutable one.`,
    cols: ['', 'Mutating (avoid in state)', 'Immutable (use in state)'],
    rows: [
      ['Add to array', 'arr.push(x)', '[...arr, x]'],
      ['Remove from array', 'arr.splice(i, 1)', 'arr.filter(x =&gt; x.id !== id)'],
      ['Update one item', 'arr[i].done = true', 'arr.map(x =&gt; x.id === id ? { ...x, done: true } : x)'],
      ['Sort', 'arr.sort()', '[...arr].sort() or arr.toSorted()'],
      ['Update object', 'obj.name = "x"', '{ ...obj, name: "x" }'],
      ['Reverse', 'arr.reverse()', '[...arr].reverse() or arr.toReversed()'],
    ],
    best: [
      { name: `Spread and map/filter`, when: `Normal state updates. Clear and needs no library.` },
      { name: `Immer (or Redux Toolkit)`, when: `Deeply nested state where spread chains become unreadable.` },
      { name: `structuredClone`, when: `A one-off deep copy of plain data (not functions or class instances).` },
    ],
  },
  decide: {
    title: 'Which array method?', start: 'q1',
    nodes: {
      q1: { q: `Do you want one single value (sum, object, string) out of the array?`, a: [[`Yes`, 'rReduce'], [`No`, 'q2']] },
      q2: { q: `Do you want to keep only some items?`, a: [[`Yes, several`, 'rFilter'], [`Yes, just the first`, 'rFind'], [`No, change every item`, 'rMap']] },
      rReduce: { r: `reduce`, why: `Total, count by key, group by. Always give a start value.` },
      rFilter: { r: `filter`, why: `Returns a new array. Also the way to remove an item from state.` },
      rFind: { r: `find`, why: `Returns the first match or undefined. Use <code>findIndex</code> for the position.` },
      rMap: { r: `map`, why: `Same length output. Used to render lists: remember the <code>key</code>.` },
    },
  },

  playground: [
    { title: `Array methods turn data into UI`, desc: `A search box filters products with <code>filter</code>, <code>map</code> renders them, and <code>reduce</code> calculates the total.`,
      try: [`Add a price limit input and chain a second <code>filter</code>.`, `Sort by price with <code>[...list].sort((a, b) =&gt; a.price - b.price)</code>.`, `Show a "No results" message when the list is empty.`],
      code: `const { useState } = React;

const PRODUCTS = [
  { id: 1, name: 'Masala tea', price: 120 },
  { id: 2, name: 'Filter coffee', price: 240 },
  { id: 3, name: 'Lemon soda', price: 60 },
  { id: 4, name: 'Cold coffee', price: 180 },
];

function App() {
  const [q, setQ] = useState('');
  const shown = PRODUCTS.filter(p => p.name.toLowerCase().includes(q.toLowerCase()));
  const total = shown.reduce((sum, p) => sum + p.price, 0);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="search" />
      <ul>
        {shown.map(p => <li key={p.id}>{p.name} - Rs {p.price}</li>)}
      </ul>
      <b>Total of shown: Rs {total}</b>
    </div>
  );
}` },
    { title: `Immutable updates with spread`, desc: `Toggle a todo by creating a new array and a new object for the changed item. The console shows that the old and new arrays are different references, which is what tells React to re-render.`,
      try: [`Replace the map with a version that mutates (<code>t.done = !t.done; setTodos(todos)</code>) and watch the UI fail to update.`, `Add a "delete" button using <code>filter</code>.`, `Add a new todo with <code>[...todos, newItem]</code>.`],
      code: `const { useState } = React;

function App() {
  const [todos, setTodos] = useState([
    { id: 1, text: 'Learn JSX', done: true },
    { id: 2, text: 'Learn props', done: false },
  ]);

  function toggle(id) {
    const next = todos.map(t => (t.id === id ? { ...t, done: !t.done } : t));
    console.log('same array?', next === todos, '| same first item?', next[0] === todos[0]);
    setTodos(next);
  }

  return (
    <ul style={{ fontFamily: 'sans-serif' }}>
      {todos.map(t => (
        <li key={t.id} onClick={() => toggle(t.id)} style={{ cursor: 'pointer', textDecoration: t.done ? 'line-through' : 'none' }}>
          {t.text}
        </li>
      ))}
    </ul>
  );
}` },
    { title: `async/await with loading and error`, desc: `A fake API that sometimes fails. Note the three states (loading, error, data) and the <code>try/catch</code>.`,
      try: [`Make the fake API fail more often and click Load repeatedly.`, `Disable the button while loading.`, `Add a "Retry" label that appears only after an error.`],
      code: `const { useState } = React;

function fakeApi() {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (Math.random() < 0.4) reject(new Error('Server error 500'));
      else resolve(['Tea', 'Coffee', 'Soda']);
    }, 800);
  });
}

function App() {
  const [state, setState] = useState({ status: 'idle', data: null, error: null });

  async function load() {
    setState({ status: 'loading', data: null, error: null });
    try {
      const data = await fakeApi();
      setState({ status: 'ok', data, error: null });
    } catch (err) {
      setState({ status: 'error', data: null, error: err.message });
    }
  }

  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <button onClick={load}>Load</button>
      {state.status === 'loading' && <p>Loading...</p>}
      {state.status === 'error' && <p style={{ color: 'crimson' }}>{state.error}</p>}
      {state.status === 'ok' && <ul>{state.data.map(x => <li key={x}>{x}</li>)}</ul>}
    </div>
  );
}` },
    { title: `Closures and stale values`, desc: `Press "Show in 2s", then click +1 a few times. The closure version prints the count from the render where you clicked, not the latest. The ref version always reads the latest.`,
      try: [`Click "Show in 2s (closure)", then +1 three times, and compare the two outputs.`, `Change the stale handler to use a ref and see the difference.`],
      code: `const { useState, useRef } = React;

function App() {
  const [count, setCount] = useState(0);
  const [msg, setMsg] = useState('');
  const latest = useRef(count);
  latest.current = count;

  function showStale() {
    setTimeout(() => setMsg('stale closure saw ' + count), 2000);
  }
  function showLatest() {
    setTimeout(() => setMsg('ref saw ' + latest.current), 2000);
  }

  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <button onClick={() => setCount(c => c + 1)}>+1 (count {count})</button>
      <button onClick={showStale}>Show in 2s (closure)</button>
      <button onClick={showLatest}>Show in 2s (ref)</button>
      <p>{msg}</p>
    </div>
  );
}` },
  ],

  build: {
    intro: `Build a small utility module and a component that uses it, in the Vite project from the previous chapter. You will practise modules, array methods and immutable updates, and add a unit test with Vitest.`,
    arch: `<code>src/cart.js</code> (pure functions) imported by <code>src/Cart.jsx</code> (component). Tests in <code>src/cart.test.js</code>.`,
    verify: [
      `Adding the same product twice increases quantity instead of adding a second row.`,
      `The original array in state is never mutated (the test checks this).`,
      `<code>npm test</code> passes.`,
    ],
    steps: [
      { t: `Write pure helper functions`, d: `Each returns a new array. Pure functions are easy to test and safe for React state.`,
        code: `// src/cart.js\nexport const addItem = (cart, product) =>\n  cart.some(i => i.id === product.id)\n    ? cart.map(i => (i.id === product.id ? { ...i, qty: i.qty + 1 } : i))\n    : [...cart, { ...product, qty: 1 }];\n\nexport const removeItem = (cart, id) => cart.filter(i => i.id !== id);\n\nexport const total = cart => cart.reduce((sum, i) => sum + i.price * i.qty, 0);` },
      { t: `Use them in a component`, d: `State holds the array. Every update replaces it.`,
        code: `// src/Cart.jsx\nimport { useState } from 'react';\nimport { addItem, removeItem, total } from './cart.js';\n\nconst PRODUCTS = [{ id: 1, name: 'Tea', price: 120 }, { id: 2, name: 'Coffee', price: 240 }];\n\nexport default function Cart() {\n  const [cart, setCart] = useState([]);\n  return (\n    <section>\n      {PRODUCTS.map(p => (\n        <button key={p.id} onClick={() => setCart(c => addItem(c, p))}>Add {p.name}</button>\n      ))}\n      <ul>\n        {cart.map(i => (\n          <li key={i.id}>\n            {i.name} x {i.qty}\n            <button onClick={() => setCart(c => removeItem(c, i.id))}>remove</button>\n          </li>\n        ))}\n      </ul>\n      <b>Total: Rs {total(cart)}</b>\n    </section>\n  );\n}` },
      { t: `Install Vitest and add a test script`, d: `Vitest works with Vite config out of the box.`,
        shell: `npm install -D vitest\nnpm pkg set scripts.test="vitest run"` },
      { t: `Write a test that proves immutability`, d: `The test is the safety net when you refactor.`,
        test: `// src/cart.test.js\nimport { describe, it, expect } from 'vitest';\nimport { addItem, total } from './cart.js';\n\ndescribe('cart', () => {\n  it('increments quantity and does not mutate', () => {\n    const start = [{ id: 1, name: 'Tea', price: 120, qty: 1 }];\n    const next = addItem(start, { id: 1, name: 'Tea', price: 120 });\n    expect(next[0].qty).toBe(2);\n    expect(start[0].qty).toBe(1);\n    expect(total(next)).toBe(240);\n  });\n});` },
    ],
  },

  pitfalls: [
    { t: `Mutating state`, symptom: `You change data and the screen does not update (or updates late).`, cause: `<code>push</code>, <code>splice</code>, <code>sort</code> or property assignment on state keeps the same reference.`, fix: `Create a new array or object with spread, <code>map</code> or <code>filter</code>, then set it.` },
    { t: `Forgetting res.ok`, symptom: `The page shows empty data after a 500 error; no error appears.`, cause: `<code>fetch</code> only rejects on network failure, not HTTP errors.`, fix: `Check <code>if (!res.ok) throw new Error(...)</code> before <code>res.json()</code>.` },
    { t: `|| instead of ??`, symptom: `A value of 0 or an empty string is replaced by a default.`, cause: `<code>||</code> treats every falsy value as missing.`, fix: `Use <code>??</code> when 0, '' and false are valid.` },
    { t: `{count &amp;&amp; &lt;List /&gt;} shows 0`, symptom: `A stray 0 appears on screen.`, cause: `<code>0 &amp;&amp; x</code> evaluates to 0, and React renders numbers.`, fix: `Use <code>count &gt; 0 &amp;&amp; ...</code> or a ternary.` },
    { t: `Stale closures`, symptom: `A timer or async handler uses an old value.`, cause: `The function captured the variables of an earlier render.`, fix: `Use the updater form of setState, or a ref for "latest value".` },
    { t: `Shallow copy trap`, symptom: `Editing a copy changes the original's nested data.`, cause: `Spread copies one level; nested objects are shared.`, fix: `Spread each level you change, or use Immer / <code>structuredClone</code>.` },
    { t: `Sorting state in place`, symptom: `Lists reorder strangely, or the UI does not update after sort.`, cause: `<code>state.sort()</code> mutates and returns the same array.`, fix: `<code>[...state].sort(...)</code> or <code>state.toSorted(...)</code>.` },
  ],
  checklist: [
    `I use const by default and never var.`,
    `I can destructure props and use rest to forward extra props.`,
    `I render lists with map and a stable key (not the index).`,
    `I update state with spread, map and filter and never mutate it.`,
    `I check <code>res.ok</code> and handle errors in every fetch.`,
    `I know <code>??</code> vs <code>||</code> and why <code>{n &amp;&amp; ...}</code> can print 0.`,
    `I understand that a handler sees the values of the render it was created in.`,
    `I know long synchronous loops freeze the page.`,
  ],
  quiz: [
    { q: `Which line updates state correctly?`, a: [`todos.push(t); setTodos(todos)`, `setTodos([...todos, t])`, `todos[0] = t`, `setTodos(todos.sort())`], c: 1, why: `A new array has a new reference, so React sees the change. The others mutate.` },
    { q: `settings.size is 0. What does <code>settings.size ?? 20</code> give?`, a: [`20`, `0`, `undefined`, `null`], c: 1, why: `?? only replaces null or undefined, so 0 stays.` },
    { q: `Does fetch reject on an HTTP 404?`, a: [`Yes`, `No, you must check res.ok`, `Only for POST`, `Only in Safari`], c: 1, why: `fetch rejects only for network-level failures.` },
    { q: `What does <code>const { a, ...rest } = obj</code> do?`, a: [`Deletes a from obj`, `Copies a into a variable and the other properties into rest`, `Throws if there is no a`, `Makes obj immutable`], c: 1, why: `Destructuring with rest collects the remaining properties into a new object.` },
    { q: `Which prints first: a promise .then callback or a setTimeout(fn, 0) callback?`, a: [`The timer`, `The promise callback (microtask)`, `They run together`, `It depends on the browser`], c: 1, why: `Promise callbacks (microtasks) run before the next timer task.` },
    { q: `Which method turns an array into a single value?`, a: [`map`, `filter`, `reduce`, `find`], c: 2, why: `reduce folds the array into one value (a number, object, string...).` },
    { q: `Why does a setTimeout callback show an old count?`, a: [`React is slow`, `It closed over the count of the render where it was created`, `State is async`, `Timers ignore state`], c: 1, why: `Closures remember the values of their render. Use the updater form or a ref.` },
  ],
});


BOOK.add({
  id: 'jsx', part: 1, order: 3, icon: '🧬', minutes: 35,
  title: 'JSX: markup inside JavaScript',
  tagline: 'The rules, expressions, conditionals, lists, fragments, attributes, how JSX compiles, and why React output is XSS-safe by default.',
  summary: `JSX is a syntax extension that lets you write HTML-like markup inside JavaScript. It is not HTML and not a template language: a compiler turns every tag into a function call that returns a plain object (a React element). Because it is just JavaScript, you can use <code>map</code>, <code>if</code> and variables right next to your markup.`,
  analogy: `JSX is like a printed form with blanks. The fixed text is your markup; every <code>{ }</code> is a blank where you write a JavaScript expression. Before the form is used, a clerk (the compiler) converts the whole form into plain instructions the machine understands.`,
  points: [
    `A component returns <b>one root</b>: a single element or a fragment <code>&lt;&gt;...&lt;/&gt;</code>.`,
    `Use <code>{ }</code> for JavaScript <b>expressions</b> (values), not statements. No <code>if</code> or <code>for</code> inside braces; use <code>&amp;&amp;</code>, ternary and <code>map</code>.`,
    `Attributes are camelCase JS names: <code>className</code>, <code>htmlFor</code>, <code>onClick</code>, <code>tabIndex</code>. <code>style</code> takes an <b>object</b>.`,
    `Lowercase tags are HTML (<code>&lt;div&gt;</code>); Capitalised tags are components (<code>&lt;Card&gt;</code>).`,
    `Lists need a stable <code>key</code> on each item. Every tag must be closed: <code>&lt;img /&gt;</code>, <code>&lt;input /&gt;</code>.`,
    `Text inside <code>{ }</code> is <b>escaped</b>, so user input cannot inject HTML. <code>dangerouslySetInnerHTML</code> turns that safety off.`,
    `JSX compiles to <code>jsx()</code> calls (the automatic runtime), so you no longer need <code>import React</code> in every file.`,
  ],
  read: [
    { h: 'The basic rules', p: `
      <ol>
        <li><b>Return one root.</b> Wrap siblings in a parent or in a fragment.</li>
        <li><b>Close every tag</b>, including <code>&lt;br /&gt;</code> and <code>&lt;img /&gt;</code>.</li>
        <li><b>camelCase most attributes</b>: <code>class</code> becomes <code>className</code>, <code>for</code> becomes <code>htmlFor</code>, <code>onclick</code> becomes <code>onClick</code>. <code>aria-*</code> and <code>data-*</code> keep their dashes.</li>
        <li><b>Braces switch to JavaScript</b>: <code>&lt;h1&gt;{title}&lt;/h1&gt;</code>, <code>&lt;img src={url} /&gt;</code>. Quotes mean a fixed string; braces mean an expression.</li>
        <li><b>Comments</b> inside JSX are <code>{/* like this */}</code>.</li>
      </ol>
<pre><code>function Profile({ user }) {
  return (
    &lt;&gt;
      &lt;h1 className="title"&gt;{user.name}&lt;/h1&gt;
      &lt;img src={user.photo} alt={user.name + ' photo'} width={48} /&gt;
      &lt;label htmlFor="bio"&gt;Bio&lt;/label&gt;
      &lt;textarea id="bio" defaultValue={user.bio} /&gt;
    &lt;/&gt;
  );
}</code></pre>` },
    { h: 'Expressions in braces', p: `
      <p>Any JavaScript <b>expression</b> works in <code>{ }</code>: variables, function calls, arithmetic, ternaries, template strings, <code>array.map(...)</code>. Statements (<code>if</code>, <code>for</code>, <code>const</code>) do not. Objects need double braces when passed inline: <code>style={{ color: 'red' }}</code> is a normal object inside the braces.</p>
<pre><code>const total = items.length;
return (
  &lt;p style={{ fontWeight: total &gt; 5 ? 'bold' : 'normal' }}&gt;
    {total} item{total === 1 ? '' : 's'} - Rs {(price * qty).toFixed(2)}
  &lt;/p&gt;
);</code></pre>` },
    { h: 'Conditional rendering', p: `
      <p>Pick the form that reads best. All of them are just JavaScript.</p>
<pre><code>// 1. early return (clearest for loading/error)
if (loading) return &lt;Spinner /&gt;;
if (error) return &lt;ErrorMessage error={error} /&gt;;

// 2. ternary: either / or
{user ? &lt;Dashboard user={user} /&gt; : &lt;Login /&gt;}

// 3. &amp;&amp;: show or nothing
{isAdmin &amp;&amp; &lt;AdminMenu /&gt;}
{items.length &gt; 0 &amp;&amp; &lt;List items={items} /&gt;}   // NOT {items.length &amp;&amp; ...}

// 4. a variable holding JSX
let badge = null;
if (stock === 0) badge = &lt;span&gt;Sold out&lt;/span&gt;;</code></pre>
      <p><code>null</code>, <code>undefined</code>, <code>true</code> and <code>false</code> render <b>nothing</b>. The number <code>0</code> and the empty string <b>do</b> render (0 shows a "0").</p>` },
    { h: 'Lists and keys', p: `
      <p>Turn an array into elements with <code>map</code>. Give each item a <code>key</code>: a string or number that is <b>unique among siblings and stable</b> (a database id). React uses keys to match old and new items, so reordering, inserting and deleting keep each row's state and DOM.</p>
<pre><code>&lt;ul&gt;
  {products.map(p =&gt; (
    &lt;li key={p.id}&gt;{p.name}&lt;/li&gt;
  ))}
&lt;/ul&gt;</code></pre>
      <p>Do not use the array index as a key if the list can be reordered, filtered or edited: state (like what you typed in an input) will stick to the wrong row. Do not generate keys with <code>Math.random()</code> during render: every render remounts every row. The key goes on the <b>outermost element returned by map</b>, and is not passed as a prop. See also <a href="#/c/composition">Composition</a>.</p>` },
    { h: 'Fragments, attributes and style', p: `
      <p>A <b>fragment</b> groups children without adding a DOM node. Use <code>&lt;&gt;...&lt;/&gt;</code>, or <code>&lt;Fragment key={id}&gt;</code> when you need a key.</p>
      <table><tr><th>HTML</th><th>JSX</th></tr>
      <tr><td><code>class="a"</code></td><td><code>className="a"</code></td></tr>
      <tr><td><code>for="email"</code></td><td><code>htmlFor="email"</code></td></tr>
      <tr><td><code>style="color:red; font-size:14px"</code></td><td><code>style={{ color: 'red', fontSize: 14 }}</code> (numbers become px)</td></tr>
      <tr><td><code>onclick="go()"</code></td><td><code>onClick={go}</code> (pass the function, do not call it)</td></tr>
      <tr><td><code>tabindex</code>, <code>maxlength</code></td><td><code>tabIndex</code>, <code>maxLength</code></td></tr>
      <tr><td><code>checked</code>, <code>disabled</code></td><td><code>checked={true}</code> or just <code>disabled</code></td></tr></table>
      <p>Classic mistake: <code>onClick={go()}</code> calls <code>go</code> during render. Write <code>onClick={go}</code> or <code>onClick={() =&gt; go(id)}</code>. Spread props with <code>&lt;Button {...props} /&gt;</code>.</p>` },
    { h: 'What JSX compiles to', p: `
      <p>Browsers cannot run JSX. Your build tool (Vite uses esbuild or SWC; others use Babel) rewrites each tag into a function call. Since React 17 the "automatic runtime" imports <code>jsx</code> from <code>react/jsx-runtime</code> for you:</p>
<pre><code>// you write
const el = &lt;button className="btn" onClick={save}&gt;Save&lt;/button&gt;;

// compiled (automatic runtime)
import { jsx as _jsx } from 'react/jsx-runtime';
const el = _jsx('button', { className: 'btn', onClick: save, children: 'Save' });

// classic runtime (older)
const el = React.createElement('button', { className: 'btn', onClick: save }, 'Save');</code></pre>
      <p>The result is a plain object with a <code>type</code> (<code>'button'</code> or your component function), <code>props</code> and <code>key</code>. React never sees your tags, only these objects. That is why a component name <b>must</b> start with a capital: <code>&lt;card /&gt;</code> compiles to the HTML tag string <code>'card'</code>, while <code>&lt;Card /&gt;</code> compiles to the function <code>Card</code>. The Try it tab can show the compiled output live.</p>` },
    { h: 'Escaping and XSS safety', p: `
      <p>Cross-site scripting (XSS) happens when attacker-controlled text is inserted as HTML. React protects you by default: anything inside <code>{ }</code> is rendered as <b>text</b>, never parsed as markup.</p>
<pre><code>const comment = '&lt;img src=x onerror="steal()"&gt;';
&lt;p&gt;{comment}&lt;/p&gt;     // shows the characters literally; nothing runs</code></pre>
      <p>The danger zones are the escape hatches:</p>
      <ul>
        <li><code>dangerouslySetInnerHTML={{ __html: html }}</code>: inserts raw HTML. Only use with HTML you trust or have <b>sanitised</b> (for example with DOMPurify).</li>
        <li><code>href</code> / <code>src</code> from users: a <code>javascript:</code> URL can run code when clicked. Validate that the protocol is <code>http</code>, <code>https</code> or <code>mailto</code>.</li>
        <li>Directly writing <code>element.innerHTML</code> in a ref or effect.</li>
        <li>Server-side: building HTML strings by hand, or inserting user data into inline scripts.</li>
      </ul>
      <p>See <a href="#/c/security">Security</a> for the full list, including CSP headers and token storage.</p>` },
    { h: 'Readability habits', p: `
      <ul>
        <li>Keep JSX shallow. When a <code>map</code> body or conditional grows, extract a component.</li>
        <li>Compute values before the <code>return</code> (<code>const label = ...</code>), keep the markup simple.</li>
        <li>Avoid nested ternaries; use early returns or small components.</li>
        <li>Wrap multi-line JSX in parentheses after <code>return</code>, otherwise automatic semicolon insertion returns <code>undefined</code>.</li>
        <li>Let Prettier format it. Do not argue about style.</li>
      </ul>` },
  ],
  terms: [
    [`JSX`, `HTML-like syntax in JavaScript files that compiles to function calls.`],
    [`React element`, `A plain object <code>{ type, props, key }</code> describing what to render. Cheap to create.`],
    [`Expression`, `Code that produces a value (<code>a + b</code>, <code>fn()</code>, <code>x ? y : z</code>). Allowed inside <code>{ }</code>.`],
    [`Fragment`, `<code>&lt;&gt;...&lt;/&gt;</code>: a wrapper that adds no DOM element.`],
    [`Key`, `A stable unique id for each list item among siblings, used by React to track items.`],
    [`className`, `JSX name for the HTML <code>class</code> attribute.`],
    [`htmlFor`, `JSX name for the label attribute <code>for</code>.`],
    [`Automatic runtime`, `Compiler mode that imports <code>jsx</code> from <code>react/jsx-runtime</code> automatically (React 17+).`],
    [`createElement`, `Older function that JSX compiled to: <code>React.createElement(type, props, ...children)</code>.`],
    [`Conditional rendering`, `Showing different JSX based on data, with if, ternary or &amp;&amp;.`],
    [`Self-closing tag`, `A tag with no children, written <code>&lt;Tag /&gt;</code>. Required for void elements.`],
    [`Escaping`, `Converting characters like &lt; and &amp; to harmless text so they are not read as HTML.`],
    [`XSS`, `Cross-site scripting: injecting attacker script into your page via unescaped input.`],
    [`dangerouslySetInnerHTML`, `Prop that inserts raw HTML. The name is a warning.`],
    [`Sanitising`, `Removing unsafe tags and attributes from HTML before inserting it (DOMPurify).`],
  ],
  links: [
    [`React: Writing markup with JSX`, `https://react.dev/learn/writing-markup-with-jsx`],
    [`React: JavaScript in JSX with curly braces`, `https://react.dev/learn/javascript-in-jsx-with-curly-braces`],
    [`React: Conditional rendering`, `https://react.dev/learn/conditional-rendering`],
    [`React: Rendering lists`, `https://react.dev/learn/rendering-lists`],
    [`Introducing the new JSX transform`, `https://legacy.reactjs.org/blog/2020/09/22/introducing-the-new-jsx-transform.html`],
    [`OWASP XSS prevention cheat sheet`, `https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html`],
  ],

  arch: [
    {
      id: 'compile', title: 'From JSX file to pixels', vb: [360, 500],
      desc: `A saved <code>.jsx</code> file goes through a compiler (at build or dev time), becomes <code>jsx()</code> calls, which create plain element objects at runtime; React DOM turns those into real DOM. A syntax error stops the chain at the compiler.`,
      normal: `Normal day: JSX compiles, elements are created and the DOM updates.`,
      labels: { sent: 'saves', done: 'DOM updates', waiting: 'waiting', retry: 'retries', dlq: 'error overlays', failed: 'dropped' },
      nodes: [
        { id: 'src', label: 'Your .jsx', sub: 'you press save', icon: '📝', x: 180, y: 40, kind: 'source', rate: 0.9, info: { what: `Source with tags inside JavaScript.` } },
        { id: 'comp', label: 'Compiler', sub: 'esbuild / SWC', icon: '🔧', x: 180, y: 115, conc: 4, cap: 6,
          info: { what: `Rewrites each JSX tag as a <code>jsx()</code> call. Also strips TypeScript types if present.`, how: [`Runs at dev time (per file) and build time`, `Browsers never see JSX`], breaks: [`Syntax error: unclosed tag, two roots, a statement in braces`], see: 'tooling' } },
        { id: 'calls', label: 'jsx() calls', sub: 'compiled JS', icon: '⚙️', x: 180, y: 190, conc: 4, cap: 8,
          info: { what: `Plain JavaScript: <code>_jsx('button', { children: 'Save' })</code>.` } },
        { id: 'els', label: 'Elements', sub: 'plain objects', icon: '🧱', x: 180, y: 265, conc: 6, cap: 10,
          info: { what: `Running the calls creates small objects: type, props, key. Creating them is cheap; no DOM is touched yet.`, breaks: [`Creating huge trees on every render costs CPU`], see: 'rendering' } },
        { id: 'rdom', label: 'React DOM', sub: 'diff + commit', icon: '⚛️', x: 180, y: 340, conc: 3, cap: 4,
          info: { what: `Compares new elements with the previous ones and applies only the differences.`, see: 'rendering' } },
        { id: 'dom', label: 'Real DOM', sub: 'what you see', icon: '🖼️', x: 180, y: 415, kind: 'store', conc: 8, cap: 20,
          info: { what: `Text is inserted as text nodes (escaped), so user input cannot become HTML.` } },
        { id: 'ovl', label: 'Error overlay', sub: 'red screen in dev', icon: '🟥', x: 295, y: 115, w: 90, kind: 'dlq', queue: true, qmax: 20,
          info: { what: `Vite shows the compile error in the browser with file and line.`, how: [`Read the first line of the message`, `Look for an unclosed tag or missing parenthesis`] } },
      ],
      links: [
        { from: 'src', to: 'comp', label: 'transform' },
        { from: 'comp', to: 'calls' },
        { from: 'calls', to: 'els', label: 'run' },
        { from: 'els', to: 'rdom', label: 'render' },
        { from: 'rdom', to: 'dom', label: 'commit' },
        { from: 'src', to: 'ovl', fail: true, label: 'syntax error' },
      ],
      scenarios: [
        { id: 'syntax', label: 'Syntax error', down: ['comp'], desc: `<b>The compiler cannot parse the file</b> (for example two roots, or an unclosed tag). Nothing reaches the browser: you get the red error overlay instead. Fix the line it points at.` },
        { id: 'big', label: 'Huge tree', slow: { rdom: 0.15 }, desc: `<b>Thousands of elements per render.</b> Diffing and committing become the bottleneck and work queues up. Fix: render fewer rows (pagination or virtualisation), split components, keep state local.` },
        { id: 'typing', label: 'Fast edits x4', load: 4, desc: `<b>Rapid saves or fast typing triggering renders.</b> Compiling is fast and the render path keeps up. Slow-downs here point to render cost, not JSX itself.` },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens to one JSX tag', diagram: 'compile',
      steps: [
        { t: 'You write markup in JavaScript', links: ['src>comp'], d: `<p><code>&lt;button className="btn"&gt;Save&lt;/button&gt;</code>. The dev server watches the file and sends it to the compiler on every save.</p>` },
        { t: 'The compiler rewrites it', links: ['comp>calls'], d: `<p>The tag becomes <code>_jsx('button', { className: 'btn', children: 'Save' })</code> and an import of <code>react/jsx-runtime</code> is added at the top.</p>` },
        { t: 'The call creates an element object', links: ['calls>els'], d: `<p>When the component runs, the call returns <code>{ type: 'button', props: {...}, key: null }</code>. A whole tree is a nest of these objects.</p>`, tip: `console.log a JSX value once to see it: it is just an object.` },
        { t: 'React diffs and commits', links: ['els>rdom', 'rdom>dom'], d: `<p>React compares the new tree to the previous one. If the button already exists it only updates changed props; text is set with <code>textContent</code>-like calls so it cannot become HTML.</p>` },
        { t: 'If the syntax is wrong', links: ['src>ovl'], d: `<p>Compilation fails and the dev server shows an overlay. In production builds, the build command fails instead, so broken JSX never ships.</p>`, warn: `A runtime error is different: the code compiled but threw while rendering. That needs an error boundary.` },
      ],
    },
  ],

  options: {
    intro: `Several ways to express "show this only sometimes". Pick for readability.`,
    cols: ['', 'Early return', 'Ternary', '&amp;&amp;', 'Variable'],
    rows: [
      ['Best for', 'Loading / error / empty states', 'Two alternatives', 'Show or hide one thing', 'Three or more branches'],
      ['Example', 'if (!user) return &lt;Login /&gt;', '{ok ? &lt;A /&gt; : &lt;B /&gt;}', '{admin &amp;&amp; &lt;Menu /&gt;}', 'let view = null; if...'],
      ['Gotcha', 'Hooks must stay above it', 'Nested ternaries unreadable', '0 renders as "0"', 'Verbose'],
      ['Hides with', 'Replaces the whole component', 'Renders one of two', 'null (renders nothing)', 'null or element'],
    ],
    best: [
      { name: `Early return`, when: `The whole component is meaningless in this state (loading, error, no data).` },
      { name: `Ternary`, when: `Exactly two outcomes inline.` },
      { name: `&amp;&amp;`, when: `One optional element. Make the left side a real boolean.` },
      { name: `Separate component`, when: `The branch contains more than a few lines of JSX.` },
    ],
  },
  decide: {
    title: 'How should I render this part?', start: 'q1',
    nodes: {
      q1: { q: `Is it a list of items from an array?`, a: [[`Yes`, 'q2'], [`No`, 'q3']] },
      q2: { q: `Does each item have a stable unique id?`, a: [[`Yes`, 'rKey'], [`No (static list that never changes)`, 'rIdx']] },
      q3: { q: `Is it shown only under a condition?`, a: [[`Yes, one optional element`, 'rAnd'], [`Yes, two alternatives`, 'rTern'], [`No`, 'rPlain']] },
      rKey: { r: `map with key={item.id}`, why: `The correct default. Keeps state attached to the right row.` },
      rIdx: { r: `map with the index as key (acceptable here)`, why: `Only safe when the list never reorders, filters or edits. Otherwise add ids to the data.` },
      rAnd: { r: `cond &amp;&amp; &lt;Thing /&gt;`, why: `Make sure cond is a boolean (<code>n &gt; 0</code>, not <code>n</code>).` },
      rTern: { r: `cond ? &lt;A /&gt; : &lt;B /&gt;`, why: `Clear for two outcomes. Extract components if the branches are large.` },
      rPlain: { r: `Plain JSX with braces`, why: `Just interpolate the value: <code>{name}</code>.` },
    },
  },

  playground: [
    { title: `See what JSX compiles to`, desc: `Edit the JSX on the left side of the code (the string) and see the compiled output. This uses the same Babel the playground runs on.`,
      try: [`Add a child element and see the nested <code>createElement</code> call.`, `Change <code>Card</code> to <code>card</code> and see the first argument change from a variable to a string.`, `Add <code>{...props}</code> to see the spread output.`],
      code: `const { useState } = React;

function App() {
  const [src, setSrc] = useState('<Card title="Tea"><b className="price">120</b></Card>');
  let out;
  try {
    out = window.Babel ? window.Babel.transform(src, { presets: ['react'] }).code : 'Babel not available';
  } catch (e) {
    out = 'Syntax error: ' + e.message;
  }
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <textarea value={src} onChange={e => setSrc(e.target.value)} rows={3} style={{ width: '100%', fontFamily: 'monospace' }} />
      <p>Compiled (classic runtime):</p>
      <pre style={{ background: '#eee', padding: 8, whiteSpace: 'pre-wrap' }}>{out}</pre>
    </div>
  );
}` },
    { title: `Conditionals and lists`, desc: `Early return, ternary, <code>&amp;&amp;</code> and <code>map</code> with keys, in one small component. Note the "0" trap in the second line.`,
      try: [`Fix the "0" bug by changing <code>{count &amp;&amp; ...}</code> to <code>{count &gt; 0 &amp;&amp; ...}</code>.`, `Add a "remove" button for each row (use <code>filter</code>).`, `Try <code>key={index}</code> and type in the inputs, then remove the first row.`],
      code: `const { useState } = React;

function App() {
  const [rows, setRows] = useState([{ id: 1, name: 'Tea' }, { id: 2, name: 'Coffee' }]);
  const [loggedIn, setLoggedIn] = useState(false);
  const count = rows.length;

  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <button onClick={() => setLoggedIn(!loggedIn)}>{loggedIn ? 'Log out' : 'Log in'}</button>
      <p>{loggedIn ? 'Welcome back' : 'Please log in'}</p>
      <button onClick={() => setRows(rows.slice(1))}>Remove first</button>
      <p>Rows: {count}</p>
      <div>{count && <b>Has rows</b>}</div>
      <ul>
        {rows.map(r => (
          <li key={r.id}>{r.name} <input placeholder="note" /></li>
        ))}
      </ul>
    </div>
  );
}` },
    { title: `Text is escaped (XSS safety)`, desc: `The same dangerous-looking string is shown safely as text, and then inserted as HTML with <code>dangerouslySetInnerHTML</code>. In real apps never do the second with untrusted input.`,
      try: [`Edit the string to include <code>&lt;i&gt;italic&lt;/i&gt;</code> and compare both outputs.`, `Add a function that removes all tags before using the HTML version (a mini sanitiser: <code>s.replace(/&lt;[^&gt;]*&gt;/g, '')</code>).`],
      code: `const { useState } = React;

function App() {
  const [s, setS] = useState('<b>Hello</b> <img src="x" onerror="console.log(1)">');
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <input value={s} onChange={e => setS(e.target.value)} style={{ width: '100%' }} />
      <h4>As text (safe):</h4>
      <div style={{ border: '1px solid #8a8', padding: 6 }}>{s}</div>
      <h4>With dangerouslySetInnerHTML (unsafe):</h4>
      <div style={{ border: '1px solid #c88', padding: 6 }} dangerouslySetInnerHTML={{ __html: s }} />
    </div>
  );
}` },
  ],

  build: {
    intro: `Build a small "product list" with conditions, lists and attributes, and add lint rules that catch common JSX mistakes.`,
    arch: `<code>ProductList.jsx</code> renders loading, empty and filled states; ESLint checks keys and hooks.`,
    verify: [
      `Removing the <code>key</code> prop makes the console warn "Each child in a list should have a unique key".`,
      `With an empty array you see "No products", not a "0".`,
      `A label click focuses its input (htmlFor/id are matched).`,
    ],
    steps: [
      { t: `Write the component with all three states`, d: `Early returns for the exceptional states, <code>map</code> for the happy path.`,
        code: `// src/ProductList.jsx\nexport default function ProductList({ products, loading }) {\n  if (loading) return <p>Loading...</p>;\n  if (products.length === 0) return <p>No products</p>;\n  return (\n    <ul className="products">\n      {products.map(p => (\n        <li key={p.id} style={{ opacity: p.stock === 0 ? 0.5 : 1 }}>\n          {p.name} - Rs {p.price}\n          {p.stock === 0 && <em> (sold out)</em>}\n        </li>\n      ))}\n    </ul>\n  );\n}` },
      { t: `Add an accessible label and input`, d: `Match <code>htmlFor</code> and <code>id</code>. Use <code>useId</code> when the component is reused.`,
        code: `import { useId } from 'react';\n\nexport function SearchBox({ value, onChange }) {\n  const id = useId();\n  return (\n    <>\n      <label htmlFor={id}>Search</label>\n      <input id={id} value={value} onChange={e => onChange(e.target.value)} />\n    </>\n  );\n}` },
      { t: `Check the compiled output`, d: `Build and search the bundle for <code>jsx</code> calls, or just trust the dev server. Add a deliberate syntax error to see the overlay.`,
        shell: `npm run build\n# then in dist/assets/*.js you will see minified jsx() calls` },
      { t: `Enable the lint rule for list keys`, d: `The Vite template ships ESLint. The <code>react/jsx-key</code> rule belongs to <code>eslint-plugin-react</code>; the hooks rules come with <code>eslint-plugin-react-hooks</code> (see the Tooling chapter).`,
        shell: `npm install -D eslint-plugin-react` },
    ],
  },

  pitfalls: [
    { t: `Two root elements`, symptom: `Error "Adjacent JSX elements must be wrapped in an enclosing tag".`, cause: `A component returned two siblings.`, fix: `Wrap in a fragment <code>&lt;&gt;...&lt;/&gt;</code>.` },
    { t: `Missing or index keys`, symptom: `Warning about keys, or inputs keep text of the wrong row after delete/sort.`, cause: `No key, or index used for a changing list.`, fix: `Use a stable id from the data.` },
    { t: `Calling the handler during render`, symptom: `Too many re-renders, or the action runs on page load.`, cause: `<code>onClick={save()}</code> instead of <code>onClick={save}</code>.`, fix: `Pass the function, or wrap: <code>() =&gt; save(id)</code>.` },
    { t: `class and for attributes`, symptom: `Warning "Invalid DOM property class", styles missing.`, cause: `HTML habits.`, fix: `Use <code>className</code> and <code>htmlFor</code>.` },
    { t: `{0 &amp;&amp; ...} prints 0`, symptom: `A stray 0 appears in the layout.`, cause: `Number on the left of <code>&amp;&amp;</code>.`, fix: `Compare: <code>n &gt; 0 &amp;&amp; ...</code>.` },
    { t: `Style as a string`, symptom: `Error "The style prop expects a mapping".`, cause: `<code>style="color:red"</code>.`, fix: `<code>style={{ color: 'red' }}</code>.` },
    { t: `Unsanitised dangerouslySetInnerHTML`, symptom: `A comment field can run scripts (XSS).`, cause: `Raw HTML from users inserted.`, fix: `Render as text, or sanitise with DOMPurify, and set a CSP.` },
    { t: `Lowercase component name`, symptom: `<code>&lt;card /&gt;</code> shows nothing or an unknown element warning.`, cause: `Lowercase means an HTML tag.`, fix: `Capitalise component names.` },
  ],
  checklist: [
    `Components return a single root or a fragment.`,
    `Every list item has a stable, unique key (not Math.random, not the index for dynamic lists).`,
    `Handlers are passed, not called: <code>onClick={fn}</code>.`,
    `Conditions on numbers are real booleans (<code>n &gt; 0</code>).`,
    `<code>className</code>, <code>htmlFor</code> and camelCase props used correctly; style is an object.`,
    `No <code>dangerouslySetInnerHTML</code> without sanitising; user-provided URLs are checked.`,
    `Big JSX is split into components; no nested ternaries.`,
    `Prettier formats the code, ESLint runs in CI.`,
  ],
  quiz: [
    { q: `What does <code>&lt;Card title="x" /&gt;</code> compile to (automatic runtime)?`, a: [`A DOM node`, `A call such as _jsx(Card, { title: 'x' }) returning an element object`, `An HTML string`, `A class instance`], c: 1, why: `JSX compiles to jsx() calls that return plain objects.` },
    { q: `Which is valid inside JSX braces?`, a: [`if (a) { ... }`, `a ? <A /> : <B />`, `for (const x of xs) {}`, `const y = 1`], c: 1, why: `Braces take expressions, not statements. A ternary is an expression.` },
    { q: `Why is <code>key={index}</code> risky?`, a: [`It is slow`, `Item state sticks to the position, so reorder/delete mismatches rows`, `It throws an error`, `It disables memoisation`], c: 1, why: `When positions change, React matches old state to the wrong item.` },
    { q: `What does <code>{items.length &amp;&amp; &lt;List /&gt;}</code> render when items is empty?`, a: [`Nothing`, `The text 0`, `An error`, `An empty list`], c: 1, why: `0 is a renderable number; &amp;&amp; returns the left side when it is falsy.` },
    { q: `User text "&lt;script&gt;alert(1)&lt;/script&gt;" placed in <code>{text}</code> will...`, a: [`Run the script`, `Be shown as text`, `Be removed silently`, `Crash React`], c: 1, why: `React escapes text content by default.` },
    { q: `Which attribute name is correct in JSX?`, a: [`class`, `className`, `klass`, `cssClass`], c: 1, why: `class is a reserved word in JavaScript; JSX uses className.` },
    { q: `Why must component names start with a capital letter?`, a: [`Style convention only`, `Lowercase names compile to HTML tag strings`, `ESLint requires it`, `Babel requires it`], c: 1, why: `<code>&lt;card /&gt;</code> becomes the string 'card', not your function.` },
  ],
});


BOOK.add({
  id: 'tooling', part: 1, order: 4, icon: '🛠️', minutes: 40,
  title: 'Tooling: Node, Vite, ESLint, DevTools',
  tagline: 'Set up a modern React project, understand the dev server and HMR, env variables, linting, formatting and debugging.',
  summary: `A React project is a normal Node.js project with a few good tools around it: a <b>package manager</b> (npm or pnpm) to install libraries, <b>Vite</b> to run and build the app, <b>ESLint</b> to catch mistakes, <b>Prettier</b> to format, and <b>React DevTools</b> to inspect components. Setting these up right once saves hours every week.`,
  analogy: `Tooling is the workshop around the carpenter. The package manager is the supplier who delivers wood and screws; Vite is the workbench that shapes things instantly as you work; ESLint is the supervisor who says "that joint will not hold"; Prettier keeps the shop tidy; DevTools is the x-ray machine.`,
  points: [
    `Install a current <b>Node.js LTS</b>. It brings <code>npm</code>; <code>pnpm</code> is a faster, disk-saving alternative.`,
    `Start with <code>npm create vite@latest my-app -- --template react</code>. Create React App is deprecated.`,
    `The Vite dev server starts in under a second and updates the browser with <b>HMR</b> (hot module replacement) without losing component state.`,
    `Environment variables: only names starting with <code>VITE_</code> reach the browser via <code>import.meta.env</code>. They are <b>public</b>, never put secrets there.`,
    `ESLint with the <code>react-hooks</code> plugin catches the two most common React bugs: breaking the Rules of Hooks and wrong effect dependencies.`,
    `Use <b>Prettier</b> for formatting, <b>React DevTools</b> (Components and Profiler) for inspection, and the browser Network and Performance tabs for load time.`,
    `Watch your bundle size: every KB of JavaScript costs download <i>and</i> parse time on slow phones.`,
  ],
  read: [
    { h: 'Node.js, npm and pnpm', p: `
      <p>Node.js runs JavaScript outside the browser. Your build tools are Node programs. Install the current <b>LTS</b> version (the long-term-support line) and check <code>node --version</code>. A node version manager (<code>nvm</code>, <code>fnm</code>, <code>volta</code>) lets different projects use different versions.</p>
      <table><tr><th>Tool</th><th>Notes</th></tr>
      <tr><td><b>npm</b></td><td>Comes with Node. Lock file <code>package-lock.json</code>. Good default.</td></tr>
      <tr><td><b>pnpm</b></td><td>Shares one store of packages across projects, strict about undeclared dependencies, fast in monorepos. Lock file <code>pnpm-lock.yaml</code>. Install with <code>npm i -g pnpm</code>.</td></tr>
      <tr><td><b>yarn</b></td><td>Still common in older projects.</td></tr></table>
      <p>Always commit the lock file and use <code>npm ci</code> in CI for exact, repeatable installs. <code>dependencies</code> are needed at runtime/bundle time; <code>devDependencies</code> (Vite, ESLint, Vitest) only for development. Check packages before installing: downloads, maintenance, size (<code>bundlephobia</code>-style tools), licence.</p>` },
    { h: 'Creating a project with Vite', p: `
      <p>Vite is the standard lightweight tool for a React SPA. The template gives you a working app in seconds.</p>
<pre><code>npm create vite@latest shop-ui -- --template react      # JavaScript
npm create vite@latest shop-ui -- --template react-ts   # TypeScript
cd shop-ui
npm install
npm run dev        # http://localhost:5173
npm run build      # production bundle in dist/
npm run preview    # serve dist/ locally to test the real build</code></pre>
<pre><code>shop-ui/
  index.html          entry: has &lt;div id="root"&gt; and the module script
  package.json        scripts and dependencies
  vite.config.js      plugins, base path, dev server, build options
  eslint.config.js    lint rules
  public/             copied as-is (favicon, robots.txt)
  src/
    main.jsx          createRoot(...).render(&lt;App /&gt;)
    App.jsx
    assets/           images imported from code (hashed in the build)</code></pre>
      <p>Note that <code>index.html</code> is at the project root, not in <code>public</code>: it is the entry point Vite reads. Imported assets get a content hash; files in <code>public/</code> keep their names and are referenced with absolute paths like <code>/logo.svg</code>.</p>
      <p class="note">If you need SSR, file routing or Server Components, start from a framework instead (Next.js, React Router v7). See <a href="#/c/frameworks">Frameworks</a>.</p>` },
    { h: 'Dev server and HMR', p: `
      <p>In development Vite does not bundle your code. It serves each file as a native ES module and compiles only what the browser asks for (so start-up is near instant). Dependencies from <code>node_modules</code> are pre-bundled once (with esbuild) and cached.</p>
      <p><b>HMR</b>: when you save a component file, Vite sends the new module over a WebSocket and the React plugin ("Fast Refresh") swaps it in <b>while keeping state</b> of components whose hooks did not change. If you edit a file that exports non-components, the page reloads fully instead.</p>
      <ul>
        <li>Port in use? Vite picks the next one, or set <code>server.port</code>.</li>
        <li>Test on your phone: <code>npm run dev -- --host</code> and open the LAN address.</li>
        <li>Calling a backend with CORS trouble in dev? Use <code>server.proxy</code> to forward <code>/api</code> to the real server.</li>
      </ul>
      <p>The production build (<code>vite build</code>) bundles, tree-shakes, minifies and splits code, using Rollup (newer Vite versions are moving to a Rust bundler called Rolldown; the commands stay the same).</p>` },
    { h: 'Environment variables', p: `
      <p>Put settings in <code>.env</code> files. Vite loads <code>.env</code>, <code>.env.local</code>, <code>.env.development</code>, <code>.env.production</code> and exposes only variables that start with <code>VITE_</code> to client code.</p>
<pre><code># .env.production
VITE_API_URL=https://api.example.com
DB_PASSWORD=never-here          # NOT exposed (no VITE_ prefix), but still don't commit it

// in code
const api = import.meta.env.VITE_API_URL;
if (import.meta.env.DEV) console.log('dev only');   // PROD, MODE, BASE_URL also exist</code></pre>
      <p>These values are <b>baked into the bundle at build time</b> and visible to anyone. They are configuration, not secrets. A real secret (a payment key, a database URL) lives on a server. Add <code>.env.local</code> to <code>.gitignore</code>. To change a value you must rebuild. If you need runtime config (one build, many environments), load a <code>/config.json</code> at start-up instead.</p>` },
    { h: 'ESLint and the hooks rules', p: `
      <p>ESLint reads your code and reports problems before you run it. For React the two key rules come from <code>eslint-plugin-react-hooks</code>:</p>
      <ul>
        <li><code>rules-of-hooks</code> (error): hooks only at the top level of components/custom hooks, never in conditions, loops or after an early return.</li>
        <li><code>exhaustive-deps</code> (warning): every reactive value used inside <code>useEffect</code>, <code>useMemo</code> or <code>useCallback</code> must be in the dependency array.</li>
      </ul>
<pre><code>// eslint.config.js  (flat config)
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';

export default [
  { ignores: ['dist'] },
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true }, sourceType: 'module' },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...js.configs.recommended.rules,
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
];</code></pre>
      <p>The Vite template already ships a similar file. Treat a hooks warning as a real bug until proven otherwise: silencing <code>exhaustive-deps</code> is how stale-state bugs are born. Run <code>npm run lint</code> in CI and install the ESLint extension in your editor.</p>` },
    { h: 'Prettier and editor setup', p: `
      <p><b>Prettier</b> formats code in one agreed style, so reviews are about logic. Add <code>eslint-config-prettier</code> if ESLint style rules conflict. Format on save in VS Code.</p>
<pre><code>npm install -D prettier
// .prettierrc
{ "singleQuote": true, "semi": true, "printWidth": 100 }
// package.json scripts
"format": "prettier --write src"</code></pre>
      <p>Useful editor extensions: ESLint, Prettier, an ES7+ snippet pack, and (for TypeScript) the built-in language service. Enable path auto-imports.</p>` },
    { h: 'Debugging tools', p: `
      <ul>
        <li><b>React DevTools</b> (browser extension): <i>Components</i> tab shows the tree with live props, state and hooks and lets you edit them; the setting "Highlight updates when components render" flashes what re-rendered. <i>Profiler</i> tab records a session and shows which components rendered, why, and how long they took.</li>
        <li><b>Browser DevTools</b>: Console (errors, <code>console.log</code>), Sources (breakpoints; enable source maps), <b>Network</b> (file sizes, waterfall, throttle to "Slow 4G"), <b>Performance</b> (long tasks), <b>Lighthouse</b> (scores and advice).</li>
        <li><b>StrictMode</b> double-render in dev is a feature: if logs appear twice, that is React checking purity.</li>
      </ul>
      <p>Habit: when something re-renders too much or shows stale data, open Components, select the component, and look at its props and state before guessing.</p>` },
    { h: 'Build, bundle size and splitting', p: `
      <p>After <code>npm run build</code>, Vite prints each file's size with gzip size. Aim for a small first-load bundle. Tools: a bundle visualiser plugin (for example <code>rollup-plugin-visualizer</code>) shows what is big.</p>
<pre><code>// load a heavy page only when needed
import { lazy, Suspense } from 'react';
const Reports = lazy(() =&gt; import('./Reports.jsx'));

&lt;Suspense fallback={&lt;p&gt;Loading...&lt;/p&gt;}&gt;
  &lt;Reports /&gt;
&lt;/Suspense&gt;</code></pre>
      <p>Big wins in order: split by route, replace heavy libraries (moment with date-fns or the built-in <code>Intl</code>), import only what you use, compress images, and lazy load below-the-fold widgets. The Budget tab lets you estimate the effect.</p>` },
    { h: 'Optional: React Compiler and Vitest', p: `
      <p>The <b>React Compiler</b> is a build plugin that adds memoisation automatically (reaching a stable 1.0 release in late 2025). With Vite you add <code>babel-plugin-react-compiler</code> through the React plugin's <code>babel</code> option; with Next.js it is a config flag. It needs the code to follow the Rules of React, which the ESLint plugin helps check. See <a href="#/c/memo-hooks">memo-hooks</a>.</p>
      <p><b>Vitest</b> is the test runner that reuses your Vite config, with React Testing Library for components (<a href="#/c/testing">Testing</a>).</p>` },
  ],
  terms: [
    [`Node.js`, `JavaScript runtime outside the browser. Runs build tools and servers.`],
    [`npm / pnpm`, `Package managers that install libraries into <code>node_modules</code> and record versions in a lock file.`],
    [`package.json`, `Project manifest: name, scripts, dependencies, devDependencies.`],
    [`Lock file`, `Exact installed versions. Commit it so everyone and CI get identical packages.`],
    [`Vite`, `Fast dev server and production bundler with a plugin system; the standard for SPAs.`],
    [`HMR / Fast Refresh`, `Updating changed modules in the running page without a reload and without losing state.`],
    [`ES module`, `Standard JavaScript module system (<code>import</code>/<code>export</code>) that browsers understand natively.`],
    [`Bundler`, `Tool that combines modules into optimised files for production.`],
    [`Tree-shaking`, `Dropping code that is imported nowhere.`],
    [`Code splitting`, `Producing several chunks so a page loads only the code it needs (<code>import()</code>, <code>lazy</code>).`],
    [`import.meta.env`, `Vite object with build-time variables: <code>VITE_*</code>, <code>MODE</code>, <code>DEV</code>, <code>PROD</code>.`],
    [`ESLint`, `Linter that finds bugs and bad patterns in code.`],
    [`eslint-plugin-react-hooks`, `Official rules: rules-of-hooks and exhaustive-deps.`],
    [`Prettier`, `Opinionated code formatter.`],
    [`React DevTools`, `Browser extension to inspect the component tree and profile renders.`],
    [`Source map`, `File that maps minified code back to your source for debugging.`],
  ],
  links: [
    [`Vite: Getting started`, `https://vite.dev/guide/`],
    [`Vite: Env variables and modes`, `https://vite.dev/guide/env-and-mode`],
    [`React: Start a new React project`, `https://react.dev/learn/start-a-new-react-project`],
    [`React: Setup / editor and tools`, `https://react.dev/learn/editor-setup`],
    [`eslint-plugin-react-hooks`, `https://react.dev/reference/eslint-plugin-react-hooks`],
    [`React Developer Tools`, `https://react.dev/learn/react-developer-tools`],
    [`React Compiler`, `https://react.dev/learn/react-compiler`],
  ],

  arch: [
    {
      id: 'dev', title: 'Save a file: dev server, lint, HMR', vb: [360, 420],
      desc: `You press save. Vite notices, sends a hot update to the browser (HMR) and the editor runs ESLint in parallel. Try stopping the dev server or making the machine slow.`,
      normal: `Normal day: every save updates the page in milliseconds and refreshes lint problems.`,
      labels: { sent: 'saves', done: 'updates shown', waiting: 'waiting', retry: 'retries', dlq: 'stale pages', failed: 'dropped' },
      nodes: [
        { id: 'ed', label: 'Editor save', sub: 'you press Ctrl+S', icon: '💾', x: 180, y: 40, kind: 'source', rate: 0.8, info: { what: `Each save writes a file in <code>src/</code>.` } },
        { id: 'vite', label: 'Vite dev', sub: 'port 5173', icon: '⚡', x: 180, y: 115, fanout: true, conc: 4, cap: 6,
          info: { what: `Watches files, compiles only the changed module, and tells connected browsers.`, how: [`Native ES modules, no full bundling in dev`, `Pre-bundled dependencies cached in <code>node_modules/.vite</code>`], breaks: [`Server stopped or crashed: the page stays as it was`, `Huge dependency re-optimisation causes a one-time slow start`], see: 'tooling' } },
        { id: 'esl', label: 'ESLint', sub: 'in your editor', icon: '🧹', x: 90, y: 190, conc: 2, cap: 3,
          info: { what: `Reports rule violations (hooks order, missing deps, unused vars).`, how: [`Runs as an editor extension and in CI`] } },
        { id: 'hmr', label: 'HMR update', sub: 'websocket', icon: '🔌', x: 270, y: 190, conc: 4, cap: 8,
          info: { what: `Sends the new module code to the browser.` } },
        { id: 'prob', label: 'Problems panel', sub: 'warnings', icon: '📋', x: 90, y: 265, kind: 'store', conc: 6, cap: 20,
          info: { what: `Where you see red and yellow squiggles.` } },
        { id: 'br', label: 'Browser', sub: 'Fast Refresh', icon: '🌐', x: 270, y: 265, conc: 4, cap: 8,
          info: { what: `Replaces the changed component function and re-renders, keeping state when possible.` } },
        { id: 'ui', label: 'UI updated', sub: 'no reload', icon: '✅', x: 270, y: 340, kind: 'store', conc: 8, cap: 20,
          info: { what: `The screen shows the new code.` } },
        { id: 'stale', label: 'Stale page', sub: 'old code runs', icon: '🕰️', x: 295, y: 40, w: 90, kind: 'dlq', queue: true, qmax: 20,
          info: { what: `With the dev server stopped, the open tab still shows the old build; you think your fix does not work.`, how: [`Check the terminal first`] } },
      ],
      links: [
        { from: 'ed', to: 'vite', label: 'file change', sync: true },
        { from: 'vite', to: 'esl', label: 'lint' },
        { from: 'vite', to: 'hmr', label: 'hot update' },
        { from: 'esl', to: 'prob' },
        { from: 'hmr', to: 'br', label: 'websocket' },
        { from: 'br', to: 'ui', label: 'swap module' },
        { from: 'ed', to: 'stale', fail: true, label: 'no server', via: [[295, 78]] },
      ],
      scenarios: [
        { id: 'stopped', label: 'Dev server stopped', down: ['vite'], desc: `<b>The terminal process died.</b> Saves go nowhere; the tab keeps showing old code (red). Look at the terminal and restart <code>npm run dev</code>.` },
        { id: 'slow', label: 'Slow machine', slow: { vite: 0.1 }, desc: `<b>Compilation is slow</b> (low RAM, antivirus scanning <code>node_modules</code>, project on a network drive). Saves queue up. Fix: exclude node_modules from scanning, close heavy apps, keep the project on a local SSD.` },
        { id: 'rapid', label: 'Rapid saves x4', load: 4, desc: `<b>Auto-save on every keystroke.</b> Vite coalesces and keeps up; lint results trail slightly. Fine in practice.` },
      ],
    },
  ],

  flows: [
    {
      title: 'What a save triggers', diagram: 'dev',
      steps: [
        { t: 'The file changes on disk', links: ['ed>vite'], d: `<p>Vite's file watcher notices <code>src/Cart.jsx</code> changed and invalidates just that module and the modules that import it.</p>` },
        { t: 'Lint runs beside it', links: ['vite>esl', 'esl>prob'], d: `<p>Your editor's ESLint extension re-checks the file and shows problems. This is independent of the browser.</p>`, tip: `Treat the hooks warnings as bugs.` },
        { t: 'Vite compiles and sends the module', links: ['vite>hmr'], d: `<p>Only the changed file is compiled (JSX to JS), then pushed over a WebSocket to every open tab.</p>` },
        { t: 'The browser swaps the module', links: ['hmr>br', 'br>ui'], d: `<p>Fast Refresh re-runs the component with the new code, keeping hooks state if the hook order is unchanged. The UI updates without a reload.</p>`, warn: `If you edit a file that exports more than components, or change hooks order, state resets or the page reloads.` },
        { t: 'If the server is down', links: ['ed>stale'], d: `<p>No update arrives. A browser tab does not know. Always glance at the terminal when "nothing changes".</p>` },
      ],
    },
  ],

  options: {
    intro: `Choosing the base tool for a new project in 2026.`,
    cols: ['', 'Vite (SPA)', 'Next.js', 'React Router v7 (framework)', 'Create React App'],
    rows: [
      ['Status', 'Active, standard', 'Active', 'Active', 'Deprecated (2025)'],
      ['Routing', 'Add React Router / TanStack Router', 'Built in (files)', 'Built in', 'Add yourself'],
      ['SSR / RSC', 'No (manual)', 'Yes, both', 'SSR yes', 'No'],
      ['Dev start-up', 'Very fast', 'Fast', 'Fast (Vite based)', 'Slow'],
      ['Hosting', 'Any static host', 'Node server or platform', 'Node server or static', 'Static'],
      ['Learning curve', 'Smallest', 'Largest', 'Medium', 'n/a'],
    ],
    best: [
      { name: `Vite + React`, when: `Dashboards, internal tools, learning, anything client-side only.` },
      { name: `Next.js`, when: `SEO, public sites, server rendering, a backend in the same repo.` },
      { name: `React Router v7 framework mode`, when: `Route-centred apps with loaders/actions, web-standards style.` },
      { name: `npm vs pnpm`, when: `npm is fine for one app; pnpm shines with many projects or monorepos.` },
    ],
  },
  decide: {
    title: 'Which setup should I start with?', start: 'q1',
    nodes: {
      q1: { q: `Is the app public with SEO needs, or do you want server rendering?`, a: [[`Yes`, 'q2'], [`No, it is an SPA / internal tool`, 'q3']] },
      q2: { q: `Do you want the largest ecosystem and a full-stack setup?`, a: [[`Yes`, 'rNext'], [`I prefer route loaders and web standards`, 'rRR']] },
      q3: { q: `Do you have several apps or packages in one repo?`, a: [[`Yes`, 'rPnpm'], [`No, one app`, 'rVite']] },
      rNext: { r: `Next.js (App Router)`, why: `Server Components, SSR/SSG, API routes. Largest community.` },
      rRR: { r: `React Router v7 framework mode`, why: `Loaders, actions, SSR or SPA mode, built on Vite.` },
      rPnpm: { r: `Vite + pnpm workspaces`, why: `Fast installs and strict dependency boundaries across packages.` },
      rVite: { r: `Vite + React with npm`, why: `Simplest path. Add React Router and TanStack Query when needed.` },
    },
  },

  cost: {
    intro: `Estimate <b>page load time from bundle size</b> on different networks. React + ReactDOM is about 55-60 KB gzipped before your code. Parsing and running JavaScript on a mid-range phone is often slower than downloading it.`,
    measure: { suffix: ' ms', per: ' to load and run', unit: 'ms' },
    inputs: [
      { id: 'app', label: `Your app code (gzipped)`, min: 10, max: 1000, val: 120, log: true, unit: 'KB' },
      { id: 'libs', label: `Third-party libraries (gzipped)`, min: 0, max: 1500, val: 150, step: 10, unit: 'KB' },
      { id: 'img', label: `Images on first screen`, min: 0, max: 3000, val: 400, step: 50, unit: 'KB' },
    ],
    plans: [
      { name: `Wi-Fi / 5G`, note: `about 50 Mbps, 30 ms round trip`, items: [
        { label: `Round trips (HTML, JS, data)`, unit: 'ms', price: 1, qty: v => 3 * 30 },
        { label: `Download JS (React 58 KB + yours)`, unit: 'ms', price: 1, qty: v => (58 + v.app + v.libs) * 8 / 50 },
        { label: `Parse + run JS`, note: `about 3 ms per KB, mid phone`, unit: 'ms', price: 1, qty: v => (58 + v.app + v.libs) * 3 },
        { label: `Download images`, unit: 'ms', price: 1, qty: v => v.img * 8 / 50 },
      ] },
      { name: `4G (typical India city)`, note: `about 10 Mbps, 100 ms round trip`, items: [
        { label: `Round trips`, unit: 'ms', price: 1, qty: v => 3 * 100 },
        { label: `Download JS`, unit: 'ms', price: 1, qty: v => (58 + v.app + v.libs) * 8 / 10 },
        { label: `Parse + run JS`, unit: 'ms', price: 1, qty: v => (58 + v.app + v.libs) * 3 },
        { label: `Download images`, unit: 'ms', price: 1, qty: v => v.img * 8 / 10 },
      ] },
      { name: `Slow 3G / weak signal`, note: `about 1.6 Mbps, 300 ms round trip`, items: [
        { label: `Round trips`, unit: 'ms', price: 1, qty: v => 3 * 300 },
        { label: `Download JS`, unit: 'ms', price: 1, qty: v => (58 + v.app + v.libs) * 8 / 1.6 },
        { label: `Parse + run JS (slow CPU)`, note: `about 5 ms per KB`, unit: 'ms', price: 1, qty: v => (58 + v.app + v.libs) * 5 },
        { label: `Download images`, unit: 'ms', price: 1, qty: v => v.img * 8 / 1.6 },
      ] },
    ],
    note: `Rough model for intuition: ignores caching, parallel downloads, HTTP/2 and rendering time. Measure with Lighthouse and a throttled real phone. The "best value" badge simply marks the fastest network.`,
    tipsTitle: `Ways to load faster`,
    tips: [
      `Split code per route with <code>lazy</code>; the first screen should not download the admin pages.`,
      `Replace big libraries: date-fns or <code>Intl</code> instead of moment; avoid pulling a whole icon pack.`,
      `Serve images in modern formats (WebP/AVIF), at the right size, with <code>loading="lazy"</code> below the fold.`,
      `Cache hashed assets for a year; keep <code>index.html</code> uncached.`,
      `Enable gzip or Brotli on the host; check the sizes Vite prints after build.`,
    ],
  },

  playground: [
    { title: `Which env variables reach the browser?`, desc: `A simulation of Vite's rule: only keys starting with <code>VITE_</code> are exposed. Add your own variable and see whether it would ship to every visitor.`,
      try: [`Add <code>VITE_STRIPE_PUBLIC_KEY</code> (fine) and <code>SECRET_TOKEN</code> (never exposed).`, `Think: is <code>VITE_ADMIN_PASSWORD</code> safe? (No: it is exposed and public.)`],
      code: `const { useState } = React;

function App() {
  const [vars, setVars] = useState({
    VITE_API_URL: 'https://api.example.com',
    VITE_APP_NAME: 'Shop',
    DB_PASSWORD: 'hunter2',
  });
  const [k, setK] = useState('');
  const [v, setV] = useState('');
  const exposed = Object.fromEntries(Object.entries(vars).filter(([key]) => key.startsWith('VITE_')));
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <input placeholder="NAME" value={k} onChange={e => setK(e.target.value)} />
      <input placeholder="value" value={v} onChange={e => setV(e.target.value)} />
      <button onClick={() => { if (k) { setVars({ ...vars, [k]: v }); setK(''); setV(''); } }}>Add</button>
      <h4>All variables in .env</h4>
      <pre>{JSON.stringify(vars, null, 2)}</pre>
      <h4>import.meta.env (visible to every visitor)</h4>
      <pre>{JSON.stringify(exposed, null, 2)}</pre>
    </div>
  );
}` },
    { title: `Code splitting with lazy and Suspense`, desc: `The "Chart" component is loaded only when you click the button. Here the download is simulated with a 1 second delay; in a real app <code>import('./Chart.jsx')</code> fetches a separate JS file.`,
      try: [`Change the delay to 3000 and watch the fallback.`, `Click hide and show again: the second time is instant because the module is already loaded.`],
      code: `const { useState, lazy, Suspense } = React;

function ChartImpl() {
  return <div style={{ background: '#cfe8ff', padding: 20 }}>Pretend this is a big chart library</div>;
}

const Chart = lazy(() => new Promise(resolve => {
  console.log('downloading chart chunk...');
  setTimeout(() => resolve({ default: ChartImpl }), 1000);
}));

function App() {
  const [show, setShow] = useState(false);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <button onClick={() => setShow(s => !s)}>{show ? 'Hide' : 'Show'} chart</button>
      {show && (
        <Suspense fallback={<p>Loading chart...</p>}>
          <Chart />
        </Suspense>
      )}
    </div>
  );
}` },
    { title: `Bundle budget picker`, desc: `Tick the libraries you plan to use and see the total gzipped size and a 4G load estimate. Sizes are rough illustrations, not exact.`,
      try: [`Add everything and note how close you get to a 300 KB budget.`, `Change the budget to 170 KB (a commonly quoted target for mobile).`],
      code: `const { useState } = React;

const LIBS = [
  { name: 'react + react-dom', kb: 58, fixed: true },
  { name: 'router', kb: 20 },
  { name: 'data fetching lib', kb: 14 },
  { name: 'charts', kb: 90 },
  { name: 'date library', kb: 12 },
  { name: 'UI kit', kb: 60 },
];

function App() {
  const [on, setOn] = useState({});
  const [budget, setBudget] = useState(300);
  const total = LIBS.filter(l => l.fixed || on[l.name]).reduce((s, l) => s + l.kb, 0);
  const ms = Math.round(total * 8 / 10 + total * 3);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      {LIBS.map(l => (
        <label key={l.name} style={{ display: 'block' }}>
          <input type="checkbox" disabled={l.fixed} checked={l.fixed || !!on[l.name]}
            onChange={e => setOn({ ...on, [l.name]: e.target.checked })} /> {l.name} ({l.kb} KB)
        </label>
      ))}
      <p>Budget (KB): <input type="number" value={budget} onChange={e => setBudget(Number(e.target.value))} /></p>
      <b style={{ color: total > budget ? 'crimson' : 'green' }}>{total} KB gzip, about {ms} ms on 4G + mid phone</b>
    </div>
  );
}` },
  ],

  build: {
    intro: `Set up a production-grade React 19 + Vite starter: lint, format, env files, a test runner and clean scripts. This becomes your template for every later chapter.`,
    arch: `Vite project + ESLint (hooks rules) + Prettier + Vitest + <code>.env</code> files + a <code>lazy</code> route.`,
    verify: [
      `<code>npm run lint</code> reports a warning when you leave out a <code>useEffect</code> dependency.`,
      `<code>npm run build</code> prints chunk sizes; the lazy chunk appears as a separate file.`,
      `Variables without <code>VITE_</code> are <code>undefined</code> in the browser.`,
    ],
    steps: [
      { t: `Create and run`, d: `Use the official template.`,
        shell: `npm create vite@latest shop-ui -- --template react\ncd shop-ui\nnpm install\nnpm run dev` },
      { t: `Configure Vite`, d: `Plugin, a proxy so the dev server forwards <code>/api</code>, and source maps for production debugging.`,
        config: `// vite.config.js\nimport { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\n\nexport default defineConfig({\n  plugins: [react()],\n  server: {\n    port: 5173,\n    proxy: { '/api': 'http://localhost:3000' },\n  },\n  build: { sourcemap: true },\n});` },
      { t: `Add environment files`, d: `Public config only. Commit <code>.env</code> with safe defaults; ignore <code>.env.local</code>.`,
        config: `# .env\nVITE_API_URL=/api\n\n# .env.production\nVITE_API_URL=https://api.example.com\n\n# .gitignore (add)\n.env.local\ndist` },
      { t: `Add Prettier and Vitest`, d: `Formatting and tests with scripts you can run in CI.`,
        shell: `npm install -D prettier vitest\nnpm pkg set scripts.format="prettier --write src"\nnpm pkg set scripts.test="vitest run"\nnpm run lint\nnpm test` },
      { t: `Lazy load a page`, d: `Split a rarely used page into its own chunk.`,
        code: `// src/App.jsx\nimport { lazy, Suspense, useState } from 'react';\nconst Reports = lazy(() => import('./Reports.jsx'));\n\nexport default function App() {\n  const [open, setOpen] = useState(false);\n  return (\n    <main>\n      <p>API: {import.meta.env.VITE_API_URL}</p>\n      <button onClick={() => setOpen(true)}>Open reports</button>\n      {open && (\n        <Suspense fallback={<p>Loading...</p>}>\n          <Reports />\n        </Suspense>\n      )}\n    </main>\n  );\n}\n\n// src/Reports.jsx\nexport default function Reports() {\n  return <h2>Reports</h2>;\n}` },
      { t: `Build and preview`, d: `Always test the production build, not only the dev server.`,
        shell: `npm run build\nnpm run preview` },
    ],
  },

  pitfalls: [
    { t: `Secrets in VITE_ variables`, symptom: `An API secret is visible in the browser Sources tab.`, cause: `Variables are inlined into the bundle at build time.`, fix: `Keep secrets on a server; expose only public keys.` },
    { t: `Env change not picked up`, symptom: `You edit .env but the app shows the old value.`, cause: `Values are read at start-up (dev) or build time (prod).`, fix: `Restart <code>npm run dev</code> or rebuild.` },
    { t: `Blank page in a sub-folder deployment`, symptom: `404 for assets after deploying to <code>/app/</code>.`, cause: `Vite <code>base</code> defaults to <code>/</code>.`, fix: `Set <code>base: '/app/'</code> in vite.config and add SPA fallback rewrites on the host.` },
    { t: `Silencing exhaustive-deps`, symptom: `Effects use stale values; random bugs.`, cause: `Disabling the rule instead of fixing dependencies.`, fix: `Fix the code (move logic, use updater form, useEffectEvent in newer React, or refs).` },
    { t: `Works in dev, breaks in production`, symptom: `Case-sensitive import, missing env var or minification issue only after build.`, cause: `Dev and prod pipelines differ; Windows is case-insensitive, Linux hosts are not.`, fix: `Run <code>build</code> and <code>preview</code> in CI; match import casing exactly.` },
    { t: `Huge first bundle`, symptom: `Lighthouse says "Reduce unused JavaScript"; slow on cheap phones.`, cause: `All routes and libraries in one chunk.`, fix: `Route-level <code>lazy</code>, lighter libraries, a bundle visualiser.` },
    { t: `Mixed package managers`, symptom: `Different versions on different machines; weird install errors.`, cause: `Both package-lock.json and pnpm-lock.yaml committed.`, fix: `One manager per repo; delete the other lock file; use <code>npm ci</code> in CI.` },
    { t: `Old Node version`, symptom: `Vite refuses to start or crashes with syntax errors.`, cause: `Node older than the Vite minimum.`, fix: `Upgrade to a current LTS and pin it (<code>.nvmrc</code> or <code>engines</code>).` },
  ],
  checklist: [
    `Node LTS installed and pinned (<code>.nvmrc</code> or <code>engines</code>); one package manager; lock file committed.`,
    `Project started from Vite or a framework, not Create React App.`,
    `ESLint with <code>rules-of-hooks</code> (error) and <code>exhaustive-deps</code> (warn) runs in the editor and CI.`,
    `Prettier formats on save.`,
    `Only public values use the <code>VITE_</code> prefix; <code>.env.local</code> is git-ignored.`,
    `Production build tested with <code>npm run preview</code>.`,
    `Bundle size reviewed; heavy routes are lazy loaded.`,
    `React DevTools installed; I can open the Profiler.`,
  ],
  quiz: [
    { q: `Which variable is exposed to browser code by Vite?`, a: [`DB_PASSWORD`, `VITE_API_URL`, `API_URL`, `SECRET`], c: 1, why: `Only variables whose names start with VITE_ are exposed via import.meta.env.` },
    { q: `Why is Vite's dev server start so fast?`, a: [`It skips JavaScript`, `It serves native ES modules and compiles only requested files`, `It bundles everything first`, `It uses a cache from the cloud`], c: 1, why: `No upfront full bundle; dependencies are pre-bundled once.` },
    { q: `What does the exhaustive-deps rule warn about?`, a: [`Unused variables`, `Missing dependencies in hook dependency arrays`, `Too many components`, `Slow renders`], c: 1, why: `It checks that effects and memos list every reactive value they use.` },
    { q: `Which command tests the real production output locally?`, a: [`npm run dev`, `npm run preview (after build)`, `npm run lint`, `npm start`], c: 1, why: `preview serves the dist/ folder.` },
    { q: `Why commit the lock file?`, a: [`It is required by Git`, `So every machine and CI installs the same versions`, `To save disk space`, `To speed up the browser`], c: 1, why: `Lock files record exact versions for repeatable installs.` },
    { q: `What is true of HMR with React Fast Refresh?`, a: [`It reloads the page every time`, `It swaps changed components and can keep their state`, `It only works in production`, `It needs a plugin for CSS only`], c: 1, why: `Edited components are replaced live; state is preserved when hook order is unchanged.` },
    { q: `What makes the biggest difference to load time on a slow phone?`, a: [`Prettier config`, `Less JavaScript: split code, trim libraries`, `More comments`, `A bigger monitor`], c: 1, why: `Download and parse time scale with JavaScript size.` },
  ],
});
