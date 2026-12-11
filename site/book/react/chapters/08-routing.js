BOOK.add({
  id: 'routing', part: 8, order: 1, icon: '🧭', minutes: 40,
  title: 'Routing',
  tagline: 'URLs, nested layouts, loaders, protected pages and SPA hosting: React Router v7, TanStack Router and Next.js compared.',
  summary: 'Routing connects the <b>address bar</b> to the <b>screen</b>. A router reads the URL, decides which components to show (often nested inside shared layouts), loads the data they need, and updates the URL without reloading the page. In 2026 most teams use <b>React Router v7</b>, <b>TanStack Router</b> or the router built into <b>Next.js</b>.',
  analogy: 'A router is the reception desk of a big building. You say an address ("/orders/42"). The desk finds the right floor and room (the matching route), the lift takes you there (navigation without reloading the building), and every floor shares the same lobby and signboards (the layout). If you give an address that does not exist, the desk shows you the "no such room" sign (404 or errorElement).',
  points: [
    'A <b>single-page app (SPA)</b> has one HTML file. The router uses the <b>History API</b> (<code>pushState</code>) to change the URL and re-render, so links feel instant.',
    'Put state that should survive a refresh or be shareable in the <b>URL</b> (path params for "which item", search params for filters and page numbers).',
    '<b>Nested routes + <code>&lt;Outlet /&gt;</code></b> let a layout (header, sidebar) stay mounted while only the inner part changes.',
    'React Router v7 has three modes: <b>declarative</b> (<code>&lt;BrowserRouter&gt;</code>), <b>data</b> (<code>createBrowserRouter</code> with loaders/actions) and <b>framework</b> (Vite plugin, file/route config, optional SSR).',
    '<b>Loaders</b> fetch data <i>before</i> the screen renders and <b>actions</b> handle form submissions, so you avoid "render, then fetch, then spinner" waterfalls.',
    'A protected route is a <b>UX convenience</b>, not security. The server must check permissions on every API call.',
    'A SPA needs a <b>fallback rewrite</b> on the host: any unknown path must return <code>index.html</code>, or deep links give a 404 on refresh.',
  ],
  read: [
    { h: 'What a router actually does', p: `
      <p>Without a router, an app is one screen. With links to other pages you have two choices: normal HTML links (the browser throws the page away and loads a new one) or <b>client-side routing</b> (JavaScript changes what is shown and just updates the URL).</p>
      <p>A client-side router does four jobs:</p>
      <ol>
        <li><b>Match</b> the current URL against a list of route patterns (<code>/products/:id</code>).</li>
        <li><b>Render</b> the matching components, nested inside parent layouts.</li>
        <li><b>Navigate</b> when the user clicks a <code>&lt;Link&gt;</code>, presses back/forward, or code calls <code>navigate()</code>.</li>
        <li><b>Expose</b> URL data to components: params, search params, location, navigation state.</li>
      </ol>
      <p>Modern routers add a fifth job: <b>load data and code in parallel</b> for the matched routes (loaders and lazy routes) so that the page is not built from a chain of waits.</p>` },
    { h: 'Under the hood: the History API', p: `
      <p>The browser gives you three tools. Every router is built on them:</p>
      <ul>
        <li><code>history.pushState(state, '', '/orders/42')</code> changes the URL and adds a history entry <b>without</b> loading anything. <code>replaceState</code> changes the URL but replaces the current entry (used for redirects).</li>
        <li>The <code>popstate</code> event fires when the user presses back/forward. The router listens and re-renders.</li>
        <li><code>location.hash</code> (<code>#/orders/42</code>) is the older trick. It needs no server setup because the part after <code>#</code> is never sent to the server. The <code>hashchange</code> event fires when it changes.</li>
      </ul>
<pre><code>// the smallest possible router (browser history)
function navigate(to) {
  history.pushState(null, '', to);
  render(location.pathname);      // your own function
}
window.addEventListener('popstate', () =&gt; render(location.pathname));
// intercept link clicks so the page does not reload
document.addEventListener('click', e =&gt; {
  const a = e.target.closest('a[href^="/"]');
  if (a) { e.preventDefault(); navigate(a.getAttribute('href')); }
});</code></pre>
      <p class="note"><b>Hash vs browser history:</b> hash URLs work on any static host with zero setup but look old and cannot be server-rendered. Browser history URLs are clean but need the host to rewrite unknown paths to <code>index.html</code> (see the deep-link section). In the playground below you build a tiny hash router yourself.</p>` },
    { h: 'React Router v7: three modes', p: `
      <p>React Router v7 merged the old Remix project into React Router. You install one package, <code>react-router</code>, and pick how much of it to use. All modes share the same route concepts.</p>
      <table><tr><th>Mode</th><th>How you start</th><th>You get</th><th>Use when</th></tr>
      <tr><td><b>Declarative</b></td><td><code>&lt;BrowserRouter&gt;</code> + <code>&lt;Routes&gt;</code> + <code>&lt;Route&gt;</code></td><td>Matching, nesting, <code>Link</code>, hooks. No loaders or actions.</td><td>Small apps, migrating from v5/v6, you fetch data with TanStack Query anyway.</td></tr>
      <tr><td><b>Data</b></td><td><code>createBrowserRouter(routes)</code> + <code>&lt;RouterProvider&gt;</code></td><td>Plus <code>loader</code>, <code>action</code>, <code>errorElement</code>, <code>lazy</code>, pending UI, <code>&lt;Form&gt;</code>, fetchers.</td><td>Vite SPA that wants data-before-render and form actions.</td></tr>
      <tr><td><b>Framework</b></td><td>Vite plugin <code>@react-router/dev</code>, a <code>routes.ts</code> file</td><td>Plus type-safe route modules, automatic code splitting, SSR / static pre-rendering, server loaders, deploy adapters.</td><td>New full-stack apps, SEO, fast first paint. It plays the role Next.js plays elsewhere.</td></tr></table>
<pre><code>// data mode: main.jsx
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createRoot } from 'react-dom/client';

const router = createBrowserRouter([
  {
    path: '/', Component: Root, ErrorBoundary: RootError,
    children: [
      { index: true, Component: Home },
      { path: 'products', Component: Products, loader: productsLoader },
      { path: 'products/:id', Component: Product, loader: productLoader },
      { path: 'cart', lazy: () =&gt; import('./cart-route') },
    ],
  },
]);

createRoot(document.getElementById('root')).render(
  &lt;RouterProvider router={router} /&gt;
);</code></pre>
      <p>In v7 the route object accepts both the older <code>element</code>/<code>errorElement</code> and the newer <code>Component</code>/<code>ErrorBoundary</code> (component references instead of JSX). Both work; <code>Component</code> is the direction the docs follow.</p>` },
    { h: 'Nested routes, layouts and Outlet', p: `
      <p>The URL <code>/dashboard/reports/7</code> is really a <b>chain</b> of three routes: <code>dashboard</code>, <code>reports</code>, <code>:id</code>. Each parent renders its own UI and an <code>&lt;Outlet /&gt;</code> marking where the child goes.</p>
<pre><code>function DashboardLayout() {
  return (
    &lt;div className="shell"&gt;
      &lt;Sidebar /&gt;                 {/* stays mounted when child routes change */}
      &lt;main&gt;&lt;Outlet /&gt;&lt;/main&gt;      {/* child route renders here */}
    &lt;/div&gt;
  );
}</code></pre>
      <ul>
        <li><b>Index route</b> (<code>index: true</code>): what shows at the parent URL itself (<code>/dashboard</code>).</li>
        <li><b>Layout route</b>: a route with no <code>path</code> that only wraps children (for example an "authenticated" shell, or a marketing shell vs app shell).</li>
        <li><b>Splat</b> (<code>*</code>): catch-all, used for 404 pages.</li>
        <li><b>Pathless + relative links</b>: links inside a route are relative to that route, so <code>&lt;Link to="edit"&gt;</code> inside <code>/products/5</code> goes to <code>/products/5/edit</code>.</li>
      </ul>
      <p>Because the layout stays mounted, its state (an open menu, a scroll position, a search box) is kept while the user moves between children. That is the main reason nesting beats "one page component per URL".</p>` },
    { h: 'URL as state: params and search params', p: `
      <p>The URL is state that the user can bookmark, share and refresh. Choose the right slot:</p>
      <table><tr><th>Slot</th><th>Example</th><th>Use for</th><th>Hook</th></tr>
      <tr><td>Path param</td><td><code>/products/42</code></td><td>Identity: which thing</td><td><code>useParams()</code></td></tr>
      <tr><td>Search param</td><td><code>/products?cat=shoes&amp;page=2</code></td><td>View options: filter, sort, page, tab</td><td><code>useSearchParams()</code></td></tr>
      <tr><td>Hash</td><td><code>/docs#install</code></td><td>Scroll to an anchor</td><td><code>useLocation().hash</code></td></tr>
      <tr><td>Location state</td><td>passed via <code>navigate(to, { state })</code></td><td>Temporary hints (e.g. "came from checkout"); lost in a new tab</td><td><code>useLocation().state</code></td></tr></table>
<pre><code>function ProductList() {
  const [params, setParams] = useSearchParams();
  const cat = params.get('cat') ?? 'all';
  const page = Number(params.get('page') ?? 1);
  return (
    &lt;&gt;
      &lt;select value={cat} onChange={e =&gt; setParams({ cat: e.target.value, page: '1' })}&gt; ... &lt;/select&gt;
      &lt;button onClick={() =&gt; setParams({ cat, page: String(page + 1) })}&gt;Next&lt;/button&gt;
    &lt;/&gt;
  );
}</code></pre>
      <p>Params are always <b>strings</b>. Parse and validate them (<code>Number(...)</code>, or a Zod schema). TanStack Router does this validation for you, with types.</p>` },
    { h: 'Loaders, actions, errors and pending UI', p: `
      <p>In data and framework mode a route can declare how to get its data, and how to change it:</p>
<pre><code>// loader runs before the route renders (and in parallel with sibling loaders)
export async function productLoader({ params, request }) {
  const res = await fetch('/api/products/' + params.id, { signal: request.signal });
  if (res.status === 404) throw new Response('Not found', { status: 404 });
  if (!res.ok) throw new Error('Could not load product');
  return res.json();
}

// action runs for non-GET form submissions
export async function reviewAction({ request, params }) {
  const form = await request.formData();
  await postReview(params.id, Object.fromEntries(form));
  return redirect('/products/' + params.id);   // or return validation errors
}

function Product() {
  const product = useLoaderData();
  const nav = useNavigation();                  // 'idle' | 'loading' | 'submitting'
  return (
    &lt;div aria-busy={nav.state !== 'idle'}&gt;
      &lt;h1&gt;{product.name}&lt;/h1&gt;
      &lt;Form method="post"&gt;&lt;textarea name="text" /&gt;&lt;button&gt;Send&lt;/button&gt;&lt;/Form&gt;
    &lt;/div&gt;
  );
}</code></pre>
      <ul>
        <li><b>Errors:</b> a thrown error or <code>Response</code> in a loader/action/render bubbles up to the nearest <code>errorElement</code> / <code>ErrorBoundary</code> route. Read it with <code>useRouteError()</code> and <code>isRouteErrorResponse()</code>. Put a boundary at the root and one per big section so one broken widget does not blank the app.</li>
        <li><b>After an action</b> React Router automatically <b>revalidates</b> (re-runs) the loaders on the page, so lists update without manual cache code.</li>
        <li><b>Pending UI:</b> <code>useNavigation()</code> tells you the next page is loading; keep the old page visible and show a thin progress bar.</li>
        <li><b>Fetchers:</b> <code>useFetcher</code> submits or loads without navigating (a "like" button, a typeahead).</li>
        <li><b>With TanStack Query:</b> a loader can call <code>queryClient.ensureQueryData(...)</code> to warm the cache, while components read with <code>useQuery</code>. This gives the best of both: early start plus caching.</li>
      </ul>
      <p class="note">Loaders in a pure SPA run in the browser. In framework mode you can have <code>loader</code> (server) and <code>clientLoader</code> (browser). Never put secrets in a client loader.</p>` },
    { h: 'Lazy routes and code splitting', p: `
      <p>Every route is a natural split point. The home page should not download the admin screens.</p>
<pre><code>// data mode: load the route module only when needed
{ path: 'admin', lazy: async () =&gt; {
    const m = await import('./admin-route');
    return { Component: m.Component, loader: m.loader, ErrorBoundary: m.ErrorBoundary };
} }

// declarative mode: React.lazy + Suspense
const Admin = React.lazy(() =&gt; import('./Admin'));
&lt;Route path="admin" element={&lt;Suspense fallback={&lt;Spinner /&gt;}&gt;&lt;Admin /&gt;&lt;/Suspense&gt;} /&gt;</code></pre>
      <p>With <code>lazy</code> the router fetches the chunk <b>and</b> runs the loader as soon as the navigation starts, instead of waiting for the component to render first. In framework mode splitting is automatic. Use <code>&lt;Link prefetch="intent"&gt;</code> (framework mode) or call your own prefetch on hover to make the next click instant. See the Performance chapter for budgets.</p>` },
    { h: 'Navigation, redirects and protected routes', p: `
      <ul>
        <li><b>Links:</b> use <code>&lt;Link to&gt;</code> for navigation and <code>&lt;NavLink&gt;</code> when you need an "active" style (it adds <code>aria-current="page"</code>). Real anchors keep middle-click, "open in new tab" and accessibility working. Never use <code>&lt;div onClick={navigate}&gt;</code> for navigation.</li>
        <li><b>Imperative:</b> <code>const navigate = useNavigate()</code>, then <code>navigate('/cart')</code>, <code>navigate(-1)</code> (back) or <code>navigate('/login', { replace: true })</code>.</li>
        <li><b>Redirects:</b> in a loader/action <code>return redirect('/login')</code> (or <code>throw redirect(...)</code>); in rendering use <code>&lt;Navigate to="/login" replace /&gt;</code>. Never call <code>navigate()</code> during render; use an effect or a loader.</li>
      </ul>
<pre><code>// protected area with a loader guard (data mode)
async function requireUser({ request }) {
  const user = await getSession();                    // cookie-based session check
  if (!user) {
    const from = new URL(request.url).pathname;
    throw redirect('/login?from=' + encodeURIComponent(from));
  }
  return user;
}
const routes = [{ path: 'app', loader: requireUser, Component: AppShell, children: [ ... ] }];</code></pre>
      <p class="note"><b>Important:</b> a client-side guard only hides the screen. Anyone can read your JavaScript bundle. Real protection is the <b>API</b> returning 401/403 for data the user may not see. Treat guards as user-experience, not security. See the Security chapter.</p>` },
    { h: 'TanStack Router: type-safe routing', p: `
      <p>TanStack Router is a client-first router where <b>everything is typed</b>: route paths, params, search params and loader data are inferred, so <code>&lt;Link to="/products/$id" params={{ id: 5 }}&gt;</code> fails to compile if the route or param is wrong. Typical features:</p>
      <ul>
        <li><b>File-based or code-based routes</b>; a Vite plugin (<code>@tanstack/router-plugin</code>) generates a <code>routeTree.gen.ts</code> file.</li>
        <li><b>Search params as first-class state:</b> <code>validateSearch</code> (often with Zod) parses and types <code>?page=2&amp;sort=asc</code>; updating one key keeps the others.</li>
        <li><b>Loaders with built-in caching</b> (stale time), <code>beforeLoad</code> for auth guards (<code>throw redirect({ to: '/login' })</code>), pending and error components per route, preloading on hover (<code>defaultPreload: 'intent'</code>).</li>
        <li>Pairs naturally with TanStack Query; also has an SSR/full-stack sibling, <b>TanStack Start</b>.</li>
      </ul>
      <p>Pick it when you value compile-time safety, complex search-param UIs (admin tables, dashboards) and are happy to use a smaller ecosystem than React Router.</p>` },
    { h: 'Next.js and framework routers: file-based routing', p: `
      <p>Frameworks derive routes from the <b>folder structure</b>. In the Next.js App Router:</p>
<pre><code>app/
  layout.tsx            // root layout (html, body)
  page.tsx              // /
  products/
    page.tsx            // /products
    [id]/page.tsx       // /products/42   (dynamic segment)
    loading.tsx         // Suspense fallback for this segment
    error.tsx           // error boundary for this segment
  (marketing)/about/page.tsx   // /about   (group folder, not in the URL)
  api/orders/route.ts   // an HTTP endpoint</code></pre>
      <p>Pages are <b>Server Components</b> by default: they can read the database directly and ship little JavaScript. Links use <code>next/link</code> (prefetching built in) and client code uses <code>useRouter</code>, <code>usePathname</code> and <code>useSearchParams</code> from <code>next/navigation</code>. Auth redirects usually live in a middleware / proxy file or in server code with <code>redirect()</code>. React Router framework mode and TanStack Start offer the same idea with different conventions. See the Frameworks and Server Components chapters.</p>
      <table><tr><th></th><th>Browser-only SPA router</th><th>Framework file router</th></tr>
      <tr><td>Where routes live</td><td>A JS array / JSX</td><td>Folders (or a routes file)</td></tr>
      <tr><td>First paint</td><td>After JS loads</td><td>HTML can arrive ready (SSR/SSG)</td></tr>
      <tr><td>Hosting</td><td>Any static host + fallback rule</td><td>Node/edge host, or static export</td></tr>
      <tr><td>SEO</td><td>Weak without pre-rendering</td><td>Strong</td></tr></table>` },
    { h: 'Deep links, 404s and hosting rewrites', p: `
      <p>A <b>deep link</b> is a URL to an inner page, such as <code>https://shop.contoso.com/orders/42</code>. When it is opened directly (bookmark, refresh, shared in WhatsApp), the browser asks the <b>server</b> for <code>/orders/42</code>. A static host has no such file, so it answers 404, and your router never gets a chance to run.</p>
      <p>The fix is a <b>fallback rewrite</b>: for any path that is not a real file, return <code>index.html</code> with status 200 (a rewrite, not a visible redirect). Then the router boots and reads the URL.</p>
<pre><code># Azure Static Web Apps: staticwebapp.config.json
{
  "navigationFallback": { "rewrite": "/index.html", "exclude": ["/assets/*", "/*.{png,jpg,svg,ico,webp}"] },
  "responseOverrides": { "404": { "rewrite": "/index.html", "statusCode": 200 } }
}

# nginx
location / { try_files $uri /index.html; }

# Netlify: public/_redirects
/*  /index.html  200

# Vercel: vercel.json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }</code></pre>
      <p>On object storage plus a CDN (S3 + CloudFront, Azure Blob + Front Door) configure the CDN to map 403/404 to <code>/index.html</code> with status 200. Also set <code>base</code> in <code>vite.config</code> (and the router <code>basename</code>) if the app is served from a sub-path such as <code>/app/</code>.</p>
      <p class="note"><b>Real 404s:</b> a SPA cannot send a real HTTP 404 for an unknown route, so search engines may index "soft 404" pages. Show a clear Not Found screen with a <code>*</code> route and, for public content, use a framework with SSR or pre-render. Cache headers: <code>index.html</code> must be <code>no-cache</code> while hashed files in <code>/assets</code> can be cached for a year.</p>` },
    { h: 'Scroll, focus and titles (small things users notice)', p: `
      <ul>
        <li><b>Scroll restoration:</b> on navigation scroll to top, on back restore the old position. React Router offers <code>&lt;ScrollRestoration /&gt;</code>; Next.js does it for you.</li>
        <li><b>Focus and announcements:</b> after a client-side navigation a screen reader hears nothing. Move focus to the new page <code>&lt;h1&gt;</code> (<code>tabIndex={-1}</code> + <code>focus()</code>) or use a live region. See the Accessibility chapter.</li>
        <li><b>Document title:</b> React 19 lets you render <code>&lt;title&gt;</code> inside any component and it is hoisted to <code>&lt;head&gt;</code>. In React Router framework mode use route <code>meta</code>.</li>
        <li><b>Blocking navigation</b> (unsaved changes): <code>useBlocker</code> in React Router; always also handle <code>beforeunload</code> for tab close.</li>
      </ul>` },
  ],
  terms: [
    ['SPA', 'Single-page application: one HTML page, JavaScript swaps the screens without full reloads.'],
    ['History API', 'Browser API (<code>pushState</code>, <code>replaceState</code>, <code>popstate</code>) to change the URL and manage back/forward without loading a page.'],
    ['Route', 'A rule that maps a URL pattern (for example <code>/products/:id</code>) to UI, and optionally to a loader, action and error UI.'],
    ['Nested route', 'A route rendered inside its parent route\'s <code>&lt;Outlet /&gt;</code>. The parent layout stays mounted while the child changes.'],
    ['Outlet', 'The placeholder component in a parent route where the matched child route renders.'],
    ['Index route', 'The child that renders at the parent\'s exact URL (<code>index: true</code>).'],
    ['Path param', 'A dynamic URL segment such as <code>:id</code>, read with <code>useParams()</code>. Always a string.'],
    ['Search params', 'The query string after <code>?</code>. Good for filters, sort and page. Read with <code>useSearchParams()</code>.'],
    ['Loader', 'A route function that fetches data before the route renders. Its result is read with <code>useLoaderData()</code>.'],
    ['Action', 'A route function that handles a form submission (POST/PUT/DELETE) and then triggers loader revalidation.'],
    ['errorElement / ErrorBoundary', 'The UI a route shows when it, or a child loader/action/render, throws.'],
    ['Lazy route', 'A route whose code is loaded on demand with <code>import()</code>, creating a separate JavaScript chunk.'],
    ['Redirect', 'Sending the user to another URL: <code>redirect()</code> in loaders/actions, <code>&lt;Navigate&gt;</code> in rendering.'],
    ['Deep link', 'A URL to an inner page that is opened directly; the host must serve <code>index.html</code> for it.'],
    ['SPA fallback', 'A host rule that rewrites unknown paths to <code>index.html</code> with status 200 so the client router can handle them.'],
    ['File-based routing', 'Routes created from the folder and file names (Next.js <code>app/</code>, React Router framework mode conventions).'],
  ],
  links: [
    ['React Router docs (v7)', 'https://reactrouter.com/home'],
    ['React Router: picking a mode', 'https://reactrouter.com/start/modes'],
    ['TanStack Router docs', 'https://tanstack.com/router/latest'],
    ['Next.js: routing fundamentals', 'https://nextjs.org/docs/app/getting-started/layouts-and-pages'],
    ['MDN: History API', 'https://developer.mozilla.org/docs/Web/API/History_API'],
    ['Azure Static Web Apps: configuration (navigationFallback)', 'https://learn.microsoft.com/azure/static-web-apps/configuration'],
    ['React: Suspense and lazy', 'https://react.dev/reference/react/lazy'],
  ],
  related: ['data-fetching', 'suspense-errors', 'frameworks', 'deploy', 'accessibility'],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'nav', title: 'One navigation: match, load, render', vb: [360, 480],
      labels: { sent: 'clicks', done: 'screens', waiting: 'waiting', retry: 'retries', dlq: 'error screens', failed: 'dropped' },
      desc: 'The user clicks a link. The router matches the URL, starts the route <b>loader</b> and the <b>lazy chunk</b> at the same time, then renders the new screen and commits it to the DOM. If the loader fails, the nearest <b>errorElement</b> is shown.',
      normal: 'Normal day: every click ends in a rendered screen.',
      zones: [{ label: 'Browser', x: 8, y: 8, w: 344, h: 464, tone: 'net' }],
      nodes: [
        { id: 'src', label: 'Click a link', sub: 'to /products/42', icon: '👆', x: 180, y: 52, kind: 'source', rate: 1,
          info: { what: 'A <code>&lt;Link&gt;</code> click, back button or <code>navigate()</code> call.', how: ['The router calls <code>preventDefault</code> so the page does not reload', 'It then calls <code>history.pushState</code>'], breaks: ['A plain <code>&lt;a href&gt;</code> inside a SPA reloads the whole app'] } },
        { id: 'router', label: 'Router', sub: 'match + guard', icon: '🧭', x: 180, y: 128, fanout: true, conc: 6, cap: 12,
          info: { what: 'Matches the URL to a chain of routes (layout, section, page) and starts loaders and lazy imports for all of them in parallel.', how: ['Parent and child loaders run together, not one after another', 'Pending state is exposed by <code>useNavigation()</code>'], see: 'data-fetching' } },
        { id: 'loader', label: 'Loader', sub: 'fetch data', icon: '📦', x: 90, y: 214, conc: 3, cap: 3, retries: 1, retryDelay: 1,
          info: { what: 'Runs the route\'s data function. A thrown error goes to the error boundary.', how: ['Pass <code>request.signal</code> to <code>fetch</code> so quick clicks cancel stale requests'], breaks: ['A slow loader keeps the old page on screen with no feedback unless you show a pending bar', 'Loaders that fetch one after another create waterfalls'] } },
        { id: 'chunk', label: 'Lazy chunk', sub: 'import()', icon: '🧩', x: 270, y: 214, kind: 'ext', conc: 4, cap: 5,
          info: { what: 'The JavaScript file for this route, downloaded on first visit and cached afterwards.', how: ['Hashed file name, cached for a year', 'Prefetch on hover or focus to hide the delay'], breaks: ['Deploying a new version removes old chunk files: users on an old tab get "Failed to fetch dynamically imported module". Handle it with an error boundary that reloads.'], see: 'performance' } },
        { id: 'api', label: 'API', sub: 'GET /products/42', icon: '🌐', x: 90, y: 304, kind: 'ext', conc: 3, cap: 4,
          info: { what: 'Your backend. The browser waits for it.', breaks: ['Slow or failing API is the most common reason a screen does not appear'] } },
        { id: 'view', label: 'Route UI', sub: 'render components', icon: '⚛️', x: 180, y: 384, conc: 6, cap: 10,
          info: { what: 'React renders the layout and the page with the loader data.', how: ['Layouts that are already mounted keep their state', 'Only changed route segments render again'] } },
        { id: 'dom', label: 'DOM', sub: 'commit + paint', icon: '🖼️', x: 140, y: 446, kind: 'store', w: 100, conc: 10, cap: 40,
          info: { what: 'React commits the result and the browser paints the new screen.' } },
        { id: 'err', label: 'errorElement', sub: 'error screen', icon: '🛟', x: 290, y: 384, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'The nearest error boundary renders a friendly message with a retry button instead of a blank page.', how: ['Use <code>useRouteError()</code> to show 404 vs 500', 'One at the root, more per section'] } },
      ],
      links: [
        { from: 'src', to: 'router', label: 'pushState' },
        { from: 'router', to: 'loader' },
        { from: 'router', to: 'chunk' },
        { from: 'loader', to: 'api', sync: true, label: 'fetch' },
        { from: 'api', to: 'view' },
        { from: 'chunk', to: 'view' },
        { from: 'view', to: 'dom', label: 'commit' },
        { from: 'loader', to: 'err', fail: true, label: 'throws', via: [[180, 214], [290, 300]] },
      ],
      scenarios: [
        { id: 'slowapi', label: 'API slow', slow: { api: 0.15 }, desc: '<b>The API answers very slowly.</b> The loader slots stay busy and clicks pile up. With no pending UI the user thinks the app is frozen. Fix: show progress from <code>useNavigation()</code>, set timeouts and cancel old requests.' },
        { id: 'apidown', label: 'API down', down: ['api'], desc: '<b>The API is offline.</b> The loader retries once, then throws, and the <b>errorElement</b> counter climbs (red). The layout and navigation still work because the error is contained in the route.' },
        { id: 'chunkslow', label: 'Chunk slow', slow: { chunk: 0.15 }, desc: '<b>Slow network, big route chunk.</b> The data may be ready but the screen waits for JavaScript. Fix: smaller chunks, prefetch on hover, route-level budgets.' },
        { id: 'fast', label: 'Rapid clicks ×4', load: 4, desc: '<b>The user clicks around quickly.</b> Loaders start for each click. Cancel the old ones (<code>request.signal</code>) so a slow response from page A never overwrites page B.' },
      ],
    },
    {
      id: 'deep', title: 'Deep link on a static host', vb: [360, 420],
      labels: { sent: 'visits', done: 'pages shown', waiting: 'waiting', retry: 'retries', dlq: 'host 404s', failed: 'dropped' },
      desc: 'Someone opens <code>/orders/42</code> directly. The host must answer with <code>index.html</code>. Without the fallback rule, the host returns its own 404 page and your app never starts.',
      normal: 'With the fallback rule, every deep link boots the app and the router shows the right page.',
      zones: [{ label: 'Hosting', x: 8, y: 80, w: 344, h: 160, tone: 'net' }, { label: 'Browser', x: 8, y: 250, w: 344, h: 160, tone: 'ext' }],
      nodes: [
        { id: 'user', label: 'Browser', sub: 'opens /orders/42', icon: '📱', x: 180, y: 42, kind: 'source', rate: 1,
          info: { what: 'A bookmark, a refresh or a link shared on chat. The browser sends the path to the server.' } },
        { id: 'host', label: 'Static host', sub: 'CDN / web server', icon: '🌍', x: 180, y: 118, conc: 8, cap: 12,
          info: { what: 'Serves files. For a path that is not a file it applies your rewrite rules.', how: ['Azure Static Web Apps: <code>navigationFallback</code>', 'nginx: <code>try_files $uri /index.html</code>'], breaks: ['No rule means a plain 404 on every refresh of an inner page'], see: 'deploy' } },
        { id: 'rule', label: 'Rewrite rule', sub: 'fallback to index', icon: '↪️', x: 90, y: 196, conc: 8, cap: 20,
          info: { what: 'Maps any non-file path to <code>/index.html</code> with status 200.', breaks: ['Excluding <code>/assets/*</code> is important, or a missing JS file returns HTML and you get "Unexpected token &lt;"'] } },
        { id: 'nf', label: 'Host 404', sub: 'not found page', icon: '🚫', x: 270, y: 196, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'What users see when the rewrite is missing.' } },
        { id: 'html', label: 'index.html', sub: 'tiny shell', icon: '📄', x: 90, y: 286, conc: 8, cap: 20,
          info: { what: 'Contains the root div and script tags. Serve with <code>Cache-Control: no-cache</code> so users always get the latest file names.' } },
        { id: 'bundle', label: 'JS bundle', sub: 'hashed files', icon: '📦', x: 270, y: 286, kind: 'ext', conc: 6, cap: 8,
          info: { what: 'Your app code. Cached for a long time because the file name contains a hash.', see: 'performance' } },
        { id: 'router', label: 'Router', sub: 'reads location', icon: '🧭', x: 270, y: 362, conc: 6, cap: 10,
          info: { what: 'Starts, reads <code>location.pathname</code>, matches <code>/orders/:id</code>.' } },
        { id: 'page', label: 'Order page', sub: 'rendered', icon: '🧾', x: 90, y: 362, kind: 'store', conc: 10, cap: 30,
          info: { what: 'The correct page, exactly as if the user had clicked through the app.' } },
      ],
      links: [
        { from: 'user', to: 'host', label: 'GET /orders/42' },
        { from: 'host', to: 'rule' },
        { from: 'rule', to: 'html', label: '200 index.html' },
        { from: 'html', to: 'bundle', label: '&lt;script&gt;' },
        { from: 'bundle', to: 'router' },
        { from: 'router', to: 'page', label: 'match' },
        { from: 'host', to: 'nf', fail: true, label: 'no rule' },
      ],
      scenarios: [
        { id: 'norule', label: 'No rewrite rule', down: ['rule'], desc: '<b>The rewrite rule is missing.</b> The host has no file for <code>/orders/42</code> and answers 404 (red). Clicking inside the app still works, but refresh and shared links break. This is the number one SPA deployment bug.' },
        { id: 'slowjs', label: 'Slow bundle', slow: { bundle: 0.15 }, desc: '<b>Big bundle on a slow phone.</b> The shell appears but the app starts late. Split by route and measure in the Budget tab.' },
        { id: 'launch', label: 'Launch day ×5', load: 5, desc: '<b>Traffic jumps.</b> Static hosting behind a CDN scales easily; the JS bundle download is the slowest hop on mobile.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- step-by-step flows
  flows: [
    {
      title: 'What happens when the user clicks a link', diagram: 'nav',
      desc: 'Follow one client-side navigation in a data-mode router.',
      steps: [
        { t: 'Click is intercepted', links: ['src>router'], d: '<p><code>&lt;Link&gt;</code> renders a real <code>&lt;a href&gt;</code>. Its click handler calls <code>preventDefault()</code>, then asks the router to navigate. Ctrl/Cmd-click and middle-click are left to the browser so "open in new tab" works.</p>' },
        { t: 'Router matches the URL', nodes: ['router'], d: '<p>The URL <code>/products/42</code> is matched against the route tree. The result is a list of matches: root layout, products section, product page, with <code>params = { id: "42" }</code>.</p>' },
        { t: 'Loaders and chunks start in parallel', links: ['router>loader', 'router>chunk'], d: '<p>Every matched route that has a loader or a <code>lazy</code> function starts at once. The router does <b>not</b> wait for the parent to finish before starting the child.</p>', tip: 'This is the biggest win over "fetch inside useEffect", where a child only starts fetching after its parent has rendered.' },
        { t: 'Loader calls the API', links: ['loader>api'], d: '<p>The loader receives <code>params</code> and <code>request</code>. It fetches JSON, checks <code>res.ok</code>, and returns the data or throws. The previous page stays visible, and <code>useNavigation().state</code> is <code>"loading"</code>.</p>', warn: 'fetch does not reject on 404/500. Check <code>res.ok</code> yourself or errors will render as empty pages.' },
        { t: 'Data and code are ready: render', links: ['api>view', 'chunk>view'], d: '<p>Only now does React render the new route elements. <code>useLoaderData()</code> returns the data synchronously, so there is no spinner inside the page itself.</p>' },
        { t: 'Commit and paint', links: ['view>dom'], d: '<p>React updates the DOM, the browser paints, the URL bar already shows <code>/products/42</code>. The router restores or resets scroll and your code may move focus to the heading.</p>' },
        { t: 'If it fails: error boundary', links: ['loader>err'], d: '<p>A thrown <code>Response(404)</code> or <code>Error</code> bubbles to the nearest <code>errorElement</code>. The layout above it remains, so the user can still navigate away.</p>' },
      ],
    },
    {
      title: 'Opening a deep link', diagram: 'deep',
      steps: [
        { t: 'Browser requests the path', links: ['user>host'], d: '<p>Typing or tapping <code>https://shop.contoso.com/orders/42</code> sends <code>GET /orders/42</code> to the server. The router does not exist yet in this browser tab.</p>' },
        { t: 'Host applies the fallback rule', links: ['host>rule'], d: '<p>There is no file called <code>orders/42</code>, so the host checks its rewrite rules. A <code>navigationFallback</code> / <code>try_files</code> rule says: serve <code>/index.html</code>.</p>' },
        { t: 'Without a rule: 404', links: ['host>nf'], d: '<p>If no rule exists the host sends its own 404 page. Your app is never loaded.</p>', warn: 'Test this by refreshing an inner page in the deployed site, not only in the dev server (Vite already has the fallback built in).' },
        { t: 'index.html is returned', links: ['rule>html'], d: '<p>Status 200 and the small HTML shell with <code>&lt;script type="module" src="/assets/index-abc123.js"&gt;</code>.</p>' },
        { t: 'Scripts load', links: ['html>bundle'], d: '<p>The browser downloads the hashed JavaScript (from cache on repeat visits).</p>' },
        { t: 'Router reads the URL and renders', links: ['bundle>router', 'router>page'], d: '<p>The router boots, reads <code>location.pathname</code> = <code>/orders/42</code>, matches <code>/orders/:id</code>, runs the loader and renders the order page.</p>', tip: 'Use absolute asset paths (<code>base: "/"</code>) so <code>/orders/42</code> does not try to load <code>/orders/assets/app.js</code>.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Pick by <b>where your app runs</b> (browser only or server too) and <b>how much data-loading help</b> you want from the router.',
    cols: ['', 'React Router declarative', 'React Router data', 'React Router framework', 'TanStack Router', 'Next.js App Router'],
    rows: [
      ['Setup', '<code>BrowserRouter</code>', '<code>createBrowserRouter</code>', 'Vite plugin + <code>routes.ts</code>', 'Vite plugin, generated route tree', 'Folders under <code>app/</code>'],
      ['Loaders / actions', 'No', 'Yes', 'Yes (server and client)', 'Loaders yes; mutations via Query/your code', 'Server Components + Server Actions'],
      ['Type safety', 'Basic', 'Basic', 'Generated route types', 'End-to-end (paths, params, search)', 'Typed routes option'],
      ['Code splitting', 'Manual <code>React.lazy</code>', '<code>lazy</code> per route', 'Automatic per route', 'Automatic (file-based)', 'Automatic per page'],
      ['SSR / SEO', 'No', 'No', 'Yes (or SPA mode)', 'Via TanStack Start', 'Yes (default)'],
      ['Search params', 'Strings', 'Strings', 'Strings', 'Validated and typed', 'Strings / hooks'],
      ['Best hosting', 'Any static host', 'Any static host', 'Node, edge or static', 'Static host (SPA)', 'Node/edge platforms, container'],
      ['Learning curve', 'Lowest', 'Medium', 'Medium–high', 'Medium', 'Medium–high (server concepts)'],
    ],
    best: [
      { name: 'React Router declarative', when: 'A small SPA or an old v5/v6 app you are upgrading; data fetching is handled by TanStack Query.' },
      { name: 'React Router data mode', when: 'A Vite SPA (internal dashboard) where loaders, actions and error boundaries per route remove boilerplate.' },
      { name: 'React Router framework mode', when: 'You want SSR/SEO and one mental model from SPA to full-stack, without Next.js.' },
      { name: 'TanStack Router', when: 'Type safety and search-param-heavy screens (tables with filters) matter most.' },
      { name: 'Next.js App Router', when: 'Public sites needing SEO and fast first paint, server rendering, large ecosystem and managed hosting.' },
    ],
  },
  decide: {
    title: 'Which router should I use?', start: 'q1',
    nodes: {
      q1: { q: 'Do you need SEO or server-rendered HTML (public marketing/shop pages)?', a: [['Yes', 'q2'], ['No, behind a login / internal tool', 'q3']] },
      q2: { q: 'Is your team already on Next.js or happy to host a Node/edge server?', a: [['Yes', 'rNext'], ['Prefer a lighter Vite-based stack', 'rRRF']] },
      q3: { q: 'Are type-safe URLs and complex, validated search params (filters, tables) a top priority?', a: [['Yes', 'rTan'], ['No', 'q4']] },
      q4: { q: 'Do you want the router to load data and handle form actions?', a: [['Yes', 'rData'], ['No, I use TanStack Query for data', 'rDecl']] },
      rNext: { r: 'Next.js App Router', why: 'File-based routes, Server Components, streaming, image and font optimisation, many hosting options.' },
      rRRF: { r: 'React Router framework mode', why: 'Loaders, actions, SSR or SPA mode, Vite-based, same concepts as data mode.' },
      rTan: { r: 'TanStack Router', why: 'Inferred types for paths, params and search; built-in caching loaders; preloading.' },
      rData: { r: 'React Router data mode', why: '<code>createBrowserRouter</code> with loaders, actions and errorElement; works on any static host.' },
      rDecl: { r: 'React Router declarative mode', why: 'Smallest API: <code>BrowserRouter</code>, <code>Routes</code>, <code>Route</code>, <code>Link</code>. Add lazy routes as needed.' },
    },
  },

  // ---------------------------------------------------------------- budget
  cost: {
    measure: { suffix: ' ms', per: ' to first screen', unit: 'ms' },
    tipsTitle: 'How to make navigation faster',
    note: 'Rough model: download time = size (KB, gzip) × 8 ÷ speed (Mbps); parsing and running JavaScript on a mid-range Android phone is about 1.5 ms per KB of gzip JS. Real values vary; measure with the Performance panel and Lighthouse.',
    intro: 'How much does <b>splitting by route</b> save on the first visit? Move the sliders and compare a single bundle with per-route chunks.',
    inputs: [
      { id: 'total', label: 'All app JavaScript (gzip)', min: 100, max: 3000, val: 700, log: true, unit: 'KB' },
      { id: 'shared', label: 'Shared code every page needs (React, router, UI kit)', min: 50, max: 600, val: 180, unit: 'KB' },
      { id: 'routes', label: 'Number of route chunks', min: 2, max: 40, val: 10, unit: '' },
      { id: 'mbps', label: 'Network speed', min: 0.5, max: 50, val: 4, log: true, unit: 'Mbps' },
    ],
    plans: [
      { name: 'One big bundle', note: 'everything downloaded on the first page', items: [
        { label: 'Download all JS', unit: 'ms', price: 1, qty: v => v.total * 8 / v.mbps },
        { label: 'Parse and run all JS', unit: 'ms', price: 1, qty: v => v.total * 1.5 },
      ] },
      { name: 'Split by route', note: 'shared code + only the current route', items: [
        { label: 'Download shared + one route', unit: 'ms', price: 1, qty: v => (v.shared + Math.max(0, v.total - v.shared) / v.routes) * 8 / v.mbps },
        { label: 'Parse and run shared + one route', unit: 'ms', price: 1, qty: v => (v.shared + Math.max(0, v.total - v.shared) / v.routes) * 1.5 },
      ] },
      { name: 'Split + prefetch on hover', note: 'same first load, near-zero wait on the next click', items: [
        { label: 'Download shared + one route', unit: 'ms', price: 1, qty: v => (v.shared + Math.max(0, v.total - v.shared) / v.routes) * 8 / v.mbps },
        { label: 'Parse and run shared + one route', unit: 'ms', price: 1, qty: v => (v.shared + Math.max(0, v.total - v.shared) / v.routes) * 1.5 },
        { label: 'Extra wait on the next click (prefetched)', note: 'only parse time remains', unit: 'ms', price: 1, qty: v => Math.max(0, v.total - v.shared) / v.routes * 0.3 },
      ] },
    ],
    tips: [
      'Split at the <b>route</b> level first. It gives the biggest win for the least code.',
      'Keep the shared part small: avoid importing a huge chart or date library into the layout.',
      'Prefetch the next likely route on hover/focus/viewport entry. Do not prefetch everything on a slow connection.',
      'Start loaders at navigation time (not in <code>useEffect</code>) so data and code travel together.',
      'Cache chunks forever with hashed names; cache <code>index.html</code> never.',
    ],
  },

  // ---------------------------------------------------------------- try it
  playground: [
    {
      title: 'A tiny hash router from scratch',
      desc: 'Routing is just "URL in, component out". This router keeps the path in state, syncs it with <code>location.hash</code> and listens to <code>hashchange</code> (the back button).',
      try: ['Add a new <code>Route</code> for <code>/contact</code> and a Link to it.', 'Press the back button of your browser or click links and watch the path in the box change.', 'Make <code>Link</code> add <code>aria-current="page"</code> when active.', 'Add a "not found" fallback that shows when no Route matches.'],
      code: `const { useState, useEffect, useContext, createContext } = React;
const Nav = createContext(null);

function Router({ children }) {
  const read = () => window.location.hash.slice(1) || '/';
  const [path, setPath] = useState(read);
  useEffect(() => {
    const on = () => setPath(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = to => { setPath(to); try { window.location.hash = to; } catch (e) {} };
  return <Nav.Provider value={{ path, go }}>{children}</Nav.Provider>;
}

function Link({ to, children }) {
  const { path, go } = useContext(Nav);
  return (
    <a href={'#' + to} onClick={e => { e.preventDefault(); go(to); }}
       style={{ marginRight: 14, fontWeight: path === to ? 700 : 400 }}>{children}</a>
  );
}

function Route({ path: want, children }) {
  const { path } = useContext(Nav);
  return path === want ? children : null;
}

function Path() {
  const { path } = useContext(Nav);
  return <code style={{ background: '#eee', padding: '2px 6px' }}>{path}</code>;
}

function App() {
  return (
    <Router>
      <nav><Link to="/">Home</Link><Link to="/about">About</Link><Link to="/cart">Cart</Link></nav>
      <p>Current path: <Path /></p>
      <Route path="/"><h2>Home</h2></Route>
      <Route path="/about"><h2>About us</h2></Route>
      <Route path="/cart"><h2>Your cart is empty</h2></Route>
    </Router>
  );
}`,
    },
    {
      title: 'Params, search params and a layout with Outlet',
      desc: 'A small route table with <code>:id</code> params, a parent layout that renders its child (like <code>&lt;Outlet /&gt;</code>) and a <code>?q=</code> filter read from the query string.',
      try: ['Type in the search box: the "URL" updates and the list is filtered.', 'Click a product and notice the header and counter in the layout keep their state.', 'Add a <code>/products/:id/reviews</code> route.', 'Make the layout counter reset only when you leave <code>/products</code>.'],
      code: `const { useState } = React;
const items = [{ id: 1, name: 'Shoes' }, { id: 2, name: 'Shirt' }, { id: 3, name: 'Shorts' }];

function match(pattern, path) {
  const a = pattern.split('/').filter(Boolean), b = path.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const params = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i][0] === ':') params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

function Layout({ url, go, children }) {
  const [visits, setVisits] = useState(0);
  return (
    <div style={{ border: '1px solid #aaa', padding: 10 }}>
      <b>Layout</b> <button onClick={() => setVisits(v => v + 1)}>clicks: {visits}</button>
      <div>URL: <code>{url}</code> <button onClick={() => go('/products')}>list</button></div>
      <hr />{children}
    </div>
  );
}

function App() {
  const [url, setUrl] = useState('/products');
  const [pathname, query = ''] = url.split('?');
  const q = new URLSearchParams(query).get('q') || '';
  const p = match('/products/:id', pathname);
  let page = <p>Not found</p>;
  if (pathname === '/products') {
    page = <div>
      <input placeholder="search" value={q} onChange={e => setUrl('/products?q=' + e.target.value)} />
      <ul>{items.filter(i => i.name.toLowerCase().includes(q.toLowerCase())).map(i =>
        <li key={i.id}><a href="#" onClick={e => { e.preventDefault(); setUrl('/products/' + i.id); }}>{i.name}</a></li>)}</ul>
    </div>;
  } else if (p) {
    const item = items.find(i => String(i.id) === p.id);
    page = <h3>{item ? item.name : 'No product ' + p.id}</h3>;
  }
  return <Layout url={url} go={setUrl}>{page}</Layout>;
}`,
    },
    {
      title: 'Protected route with redirect back',
      desc: 'A guard sends logged-out users to <code>/login</code>, remembering where they wanted to go. After login they land on the original page. Remember: this is only UX, the API must enforce access.',
      try: ['Click "Account" while logged out and watch the redirect.', 'Log in and see you land on <code>/account</code>, not <code>/</code>.', 'Add an <code>admin</code> role check that shows "Forbidden".', 'Replace the effect with a render-time check and see why the effect version is safer.'],
      code: `const { useState, useEffect } = React;

function Guard({ user, loc, go, children }) {
  useEffect(() => {
    if (!user) go({ path: '/login', from: loc.path });
  }, [user, loc.path]);
  return user ? children : null;
}

function App() {
  const [user, setUser] = useState(null);
  const [loc, setLoc] = useState({ path: '/' });
  const go = l => { console.log('navigate', l); setLoc(l); };

  const login = () => { setUser({ name: 'Asha' }); go({ path: loc.from || '/' }); };

  return (
    <div>
      <nav style={{ marginBottom: 10 }}>
        <button onClick={() => go({ path: '/' })}>Home</button>{' '}
        <button onClick={() => go({ path: '/account' })}>Account</button>{' '}
        {user && <button onClick={() => { setUser(null); go({ path: '/' }); }}>Log out</button>}
      </nav>
      <p>Path: <code>{loc.path}</code> {loc.from ? '(from ' + loc.from + ')' : ''}</p>
      {loc.path === '/' && <h2>Public home</h2>}
      {loc.path === '/login' && <div><h2>Login</h2><button onClick={login}>Log in as Asha</button></div>}
      {loc.path === '/account' && (
        <Guard user={user} loc={loc} go={go}><h2>Account of {user && user.name}</h2></Guard>
      )}
    </div>
  );
}`,
    },
  ],

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Build a small shop SPA with React Router v7 data mode: nested layout, a loader, a protected area, an error boundary, lazy route and a hosting fallback for deployment.',
    arch: 'Vite + React + <code>react-router</code>. Routes: <code>/</code>, <code>/products</code>, <code>/products/:id</code>, <code>/account</code> (guarded, lazy), <code>*</code> not found.',
    verify: [
      'Open <code>/products/2</code> directly in the browser and refresh: it loads (dev server and after deploy).',
      'Stop the API (or use a bad id): the error element appears, the header still works.',
      'In the Network tab the account chunk downloads only when you open <code>/account</code>.',
      'Back and forward buttons restore the previous page and scroll position.',
    ],
    steps: [
      { t: 'Create the project', d: 'Vite is the standard starter now (Create React App is deprecated).',
        shell: 'npm create vite@latest shop-router -- --template react-ts\ncd shop-router\nnpm install\nnpm install react-router' },
      { t: 'Define the routes', d: 'Data mode: an array of route objects, a root layout with an Outlet, a loader and an error boundary.',
        code: `// src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, redirect } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import Root from './Root';
import Products, { productsLoader } from './Products';
import Product, { productLoader } from './Product';

const router = createBrowserRouter([
  {
    path: '/', Component: Root, ErrorBoundary: RootError,
    children: [
      { index: true, Component: () => <h1>Welcome</h1> },
      { path: 'products', Component: Products, loader: productsLoader },
      { path: 'products/:id', Component: Product, loader: productLoader },
      {
        path: 'account',
        loader: () => { if (!localStorage.getItem('token')) throw redirect('/login?from=/account'); return null; },
        lazy: () => import('./account-route'),
      },
      { path: '*', Component: () => <h1>Page not found</h1> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode><RouterProvider router={router} /></StrictMode>
);` },
      { t: 'Layout, loader and error screen', d: 'The layout shows a pending bar using <code>useNavigation</code>. The loader checks <code>res.ok</code> and passes the abort signal.',
        code: `// src/Root.tsx
import { NavLink, Outlet, useNavigation, useRouteError, isRouteErrorResponse } from 'react-router';

export default function Root() {
  const nav = useNavigation();
  return (
    <>
      <header>
        <NavLink to="/">Home</NavLink> <NavLink to="/products">Products</NavLink> <NavLink to="/account">Account</NavLink>
        {nav.state !== 'idle' && <span role="status">Loading…</span>}
      </header>
      <main><Outlet /></main>
    </>
  );
}

export function RootError() {
  const err = useRouteError();
  const msg = isRouteErrorResponse(err) ? err.status + ' ' + err.statusText : 'Something went wrong';
  return <main><h1>{msg}</h1><a href="/">Back to home</a></main>;
}

// src/Product.tsx
import { useLoaderData, type LoaderFunctionArgs } from 'react-router';
export async function productLoader({ params, request }: LoaderFunctionArgs) {
  const res = await fetch('/api/products/' + params.id, { signal: request.signal });
  if (res.status === 404) throw new Response('Not found', { status: 404, statusText: 'Not found' });
  if (!res.ok) throw new Error('Failed to load product');
  return res.json() as Promise<{ id: number; name: string; price: number }>;
}
export default function Product() {
  const p = useLoaderData<typeof productLoader>();
  return <h1>{p.name} – Rs {p.price}</h1>;
}` },
      { t: 'Vite base and dev proxy', d: 'Proxy API calls in development so loaders can use relative URLs.',
        config: `// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/',                               // use '/app/' if hosted under a sub-path (and set basename on the router)
  server: { proxy: { '/api': 'http://localhost:3000' } },
});` },
      { t: 'Add the hosting fallback', d: 'Pick the file for your host. This one is for Azure Static Web Apps; put it in <code>public/</code> so Vite copies it to <code>dist/</code>.',
        config: `// public/staticwebapp.config.json
{
  "navigationFallback": {
    "rewrite": "/index.html",
    "exclude": ["/assets/*", "/*.{png,jpg,gif,svg,ico,webp,css,js}"]
  }
}

# nginx alternative
# location / { try_files $uri $uri/ /index.html; }

# Netlify alternative: public/_redirects
# /*  /index.html  200` },
      { t: 'Test the routes', d: 'Use a memory router so tests do not need a browser URL.',
        test: `// src/routes.test.tsx (Vitest + React Testing Library)
import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from './routes';          // export your route array separately from main.tsx

test('unknown URL shows the not-found page', async () => {
  const router = createMemoryRouter(routes, { initialEntries: ['/nope'] });
  render(<RouterProvider router={router} />);
  expect(await screen.findByText('Page not found')).toBeInTheDocument();
});` },
    ],
  },

  pitfalls: [
    { t: 'Refresh gives 404 in production', symptom: 'Works in <code>npm run dev</code> and when clicking links, but refreshing <code>/orders/42</code> on the live site shows the host\'s 404.', cause: 'The static host has no fallback rewrite; the dev server has one built in.', fix: 'Add <code>navigationFallback</code> / <code>try_files</code> / <code>_redirects</code>, exclude asset paths, and test a refresh on the deployed site.' },
    { t: 'Blank page when served from a sub-path', symptom: 'Console shows 404 for <code>/assets/index-xxx.js</code> at <code>https://host/app/</code>.', cause: 'Vite <code>base</code> and router <code>basename</code> are still <code>/</code>.', fix: 'Set <code>base: "/app/"</code> in Vite and <code>basename: "/app"</code> in <code>createBrowserRouter</code>/<code>BrowserRouter</code>.' },
    { t: 'Using &lt;a href&gt; for internal links', symptom: 'Every click reloads the page and all state is lost.', cause: 'A plain anchor makes the browser do a full navigation.', fix: 'Use <code>&lt;Link&gt;</code> or <code>&lt;NavLink&gt;</code>; reserve <code>&lt;a&gt;</code> for external URLs.' },
    { t: 'Navigate during render', symptom: 'Warning "Cannot update a component while rendering a different component", or infinite loops.', cause: 'Calling <code>navigate()</code> in the component body.', fix: 'Return <code>&lt;Navigate to="..." replace /&gt;</code>, redirect in a loader, or call <code>navigate</code> inside an effect or event handler.' },
    { t: 'Fetch waterfall in nested routes', symptom: 'Page shows spinner inside spinner inside spinner; total load time is the sum of all requests.', cause: 'Each level fetches in its own <code>useEffect</code>, so a child starts only after its parent rendered.', fix: 'Move fetching into route loaders (parallel) or prefetch in the router with TanStack Query\'s <code>ensureQueryData</code>.' },
    { t: 'Stale response overwrites the new page', symptom: 'Click product A then quickly product B; the screen shows A.', cause: 'The old request finished last and its result was applied.', fix: 'Pass <code>request.signal</code> to fetch in loaders; in effects use <code>AbortController</code>. Router loaders already ignore stale results.' },
    { t: 'Auth guard treated as security', symptom: 'A user opens the JS bundle, finds the admin API URL and calls it successfully.', cause: 'Only the UI was protected.', fix: 'Enforce authentication and authorisation on every API endpoint; use the client guard only for redirects and nicer UX.' },
    { t: 'Filters not in the URL', symptom: 'Refresh or "share link" loses the table filter and page number.', cause: 'View options are kept only in <code>useState</code>.', fix: 'Store filters, sort and page in search params; derive state from the URL.' },
    { t: 'Old tab breaks after a deploy', symptom: '"Failed to fetch dynamically imported module" when opening a lazy route.', cause: 'The old hashed chunk no longer exists on the server.', fix: 'Catch the error in the route error boundary and offer "Reload"; keep previous assets for a few hours when you can.' },
  ],

  checklist: [
    'Every internal link uses <code>Link</code>/<code>NavLink</code>; there are no plain anchors to your own routes.',
    'The deployed host has a fallback rewrite to <code>index.html</code> (tested by refreshing an inner page).',
    'There is a root error boundary and a <code>*</code> Not Found route; big sections have their own boundaries.',
    'Filters, sort, page and tab live in search params so links are shareable.',
    'Routes are split (lazy or automatic) and the initial JavaScript fits your budget.',
    'Navigation shows pending feedback and focus/scroll are handled after a route change.',
    'Auth guards redirect with a <code>from</code> parameter, and the API enforces permissions independently.',
    '<code>index.html</code> is served <code>no-cache</code>, hashed assets with long cache headers.',
    'Route components are tested with a memory router (not-found, loader error, redirect).',
  ],
  quiz: [
    { q: 'A user refreshes <code>/orders/42</code> on your static host and gets a 404. What is missing?', a: ['A loader on the route', 'A fallback rewrite to index.html', 'A Suspense boundary', 'The <code>basename</code> prop'], c: 1, why: 'The server has no file for that path. A rewrite to <code>/index.html</code> (status 200) lets the client router handle the URL.' },
    { q: 'Where should "which product" and "which page of results" be stored?', a: ['Both in useState', 'Product id as a path param, page as a search param', 'Both in localStorage', 'Both in a context'], c: 1, why: 'Identity belongs in the path, view options in search params; both survive refresh and sharing.' },
    { q: 'What does <code>&lt;Outlet /&gt;</code> do?', a: ['Renders the matched child route inside a parent layout', 'Exports a component to another app', 'Redirects to the home page', 'Lazy-loads a component'], c: 0, why: 'A parent route renders its own UI and places the child route where the Outlet is.' },
    { q: 'Which statement about a client-side protected route is true?', a: ['It fully secures the data', 'It is a UX redirect; the API must still check permissions', 'It is required by the History API', 'It only works in framework mode'], c: 1, why: 'Anyone can read the bundle and call the API. Server-side checks are the real protection.' },
    { q: 'Which React Router v7 mode is the right one for a Vite SPA that wants loaders and actions but no server?', a: ['Declarative mode', 'Data mode', 'Framework mode with SSR', 'None; loaders need Next.js'], c: 1, why: '<code>createBrowserRouter</code> + <code>RouterProvider</code> adds loaders, actions and error elements to a pure SPA.' },
    { q: 'Why are route loaders faster than fetching in <code>useEffect</code> of each page?', a: ['They use a faster network', 'They start in parallel at navigation time, before components render', 'They cache everything forever', 'They skip JSON parsing'], c: 1, why: 'Effects run only after render, so nested components fetch one after another. Loaders for all matched routes start together.' },
    { q: 'What is TanStack Router best known for?', a: ['File-based server rendering only', 'End-to-end type-safe paths, params and search params', 'Replacing the History API', 'Drag and drop'], c: 1, why: 'Routes, params and validated search params are inferred, so wrong links fail at compile time.' },
    { q: 'Which is the correct way to redirect a logged-out user inside a loader?', a: ['<code>navigate("/login")</code>', '<code>window.alert</code>', '<code>throw redirect("/login")</code> (or return it)', '<code>useEffect(() =&gt; redirect())</code>'], c: 2, why: '<code>redirect()</code> from the router library is built for loaders and actions; hooks cannot be used there.' },
  ],
});
