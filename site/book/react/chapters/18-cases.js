BOOK.add({
  id: 'case-dashboard', part: 18, order: 1, icon: '📊', minutes: 45,
  title: 'Case study: an admin dashboard',
  tagline: 'Vite + React Router + TanStack Query + MSAL sign-in + charts + virtualised tables, deployed to Azure Static Web Apps.',
  summary: 'We design a realistic <b>internal admin dashboard</b> for "Contoso Retail": sign in with company accounts, see sales KPIs and charts, browse a table of 50,000 orders, and edit order status. It is a <b>client-side SPA</b> because it sits behind a login, needs no SEO, and is highly interactive. We follow the data from the browser to the API, and look at performance, tests and deployment.',
  analogy: 'A dashboard is the control room of a factory: screens show live numbers, and every dial must stay readable while the factory runs. If the control room redraws every screen on every sensor tick, the operators go blind. The craft is deciding <b>what updates, how often, and what is only drawn when someone looks at it</b> (that is virtualisation and lazy loading).',
  points: [
    '<b>SPA is the right call</b> behind a login: Vite + React Router, static hosting, an API for data. No server rendering needed.',
    '<b>TanStack Query owns server data</b> (caching, polling, retries, invalidation). Components stay thin; the URL owns filters.',
    '<b>MSAL React signs users in</b> with Entra ID; roles in the ID token drive menus and routes, <b>but the API enforces the real authorisation</b>.',
    '<b>Virtualise big tables</b> (TanStack Table + TanStack Virtual): render only the 30 visible rows, not 50,000.',
    '<b>Lazy-load charts</b> and heavy routes; the first screen should not pay for libraries used on the third.',
    '<b>Test pyramid:</b> many Vitest + Testing Library tests with mocked network (MSW), a few Playwright flows on a preview deployment.',
    '<b>Deploy to Azure Static Web Apps:</b> fallback routing, immutable asset caching, PR previews, Functions or a linked API behind <code>/api</code>.',
  ],
  read: [
    { h: 'The brief and the requirements', p: `
      <p>Contoso Retail\'s operations team needs one screen to run the day:</p>
      <ul>
        <li><b>Sign in</b> with company accounts (Entra ID, MFA). Two roles: <code>Viewer</code> (read) and <code>Manager</code> (can change order status).</li>
        <li><b>Overview:</b> KPI cards (orders today, revenue, refunds), a revenue-by-day line chart, orders by region bar chart, refreshed every 30 seconds.</li>
        <li><b>Orders table:</b> 50,000+ rows, sort, filter by status/region/date, search, row details, export CSV. Filters survive refresh and can be shared as a link.</li>
        <li><b>Edit:</b> managers change an order\'s status with an optimistic update and clear errors.</li>
        <li><b>Non-functional:</b> loads under 3 s on a mid-range phone on 4G, works at 1080p desktop and a phone, accessible (keyboard, contrast), errors are reported.</li>
      </ul>
      <p>Why an SPA and not Next.js? No public pages, no SEO, users are authenticated, and static hosting is the cheapest and simplest thing to operate. Choose a framework when you need SEO, server rendering, or want to avoid shipping a data layer to the browser.</p>` },
    { h: 'Architecture and stack', p: `
      <table><tr><th>Concern</th><th>Choice</th><th>Why</th></tr>
      <tr><td>Build</td><td>Vite + React 19 + TypeScript</td><td>Fast dev server, static output</td></tr>
      <tr><td>Routing</td><td>React Router (v7, declarative or data mode)</td><td>Nested layouts, lazy routes, search params</td></tr>
      <tr><td>Server state</td><td>TanStack Query v5</td><td>Cache, polling, retries, mutations, devtools</td></tr>
      <tr><td>Auth</td><td>MSAL React (<code>@azure/msal-react</code>)</td><td>Entra ID code flow + PKCE, silent token refresh</td></tr>
      <tr><td>Tables</td><td>TanStack Table v8 + TanStack Virtual</td><td>Headless sorting/filtering + windowed rendering</td></tr>
      <tr><td>Charts</td><td>Recharts (or ECharts for huge data)</td><td>Declarative SVG charts, easy to compose</td></tr>
      <tr><td>Validation</td><td>Zod on API responses and forms</td><td>Types come from schemas; bad data fails early</td></tr>
      <tr><td>UI</td><td>Tailwind + shadcn/ui (Radix)</td><td>Accessible primitives, you own the code</td></tr>
      <tr><td>Tests</td><td>Vitest, Testing Library, MSW, Playwright</td><td>Fast feedback, realistic network mocks</td></tr>
      <tr><td>Hosting</td><td>Azure Static Web Apps + Azure Functions or linked API</td><td>Static CDN, same-origin API, PR previews</td></tr></table>
      <p><b>Data flow in one sentence:</b> route → page component → query hook → TanStack Query cache → fetch wrapper (attaches the MSAL access token) → API → database; results flow back into the cache and every component subscribed to that query key re-renders.</p>` },
    { h: 'Folder structure', p: `
<pre><code>admin-dashboard/
  public/
    staticwebapp.config.json
    config.json                 # runtime config (api url, client id)
  src/
    app/
      main.tsx                  # createRoot, MsalProvider, QueryClientProvider
      App.tsx                   # routes
      layout/AppShell.tsx       # sidebar, header, skip link, error boundary
      auth/                     # msal.ts, RequireRole.tsx, useUser.ts
    features/
      overview/
        api/overview.queries.ts # useKpis(), useRevenueSeries()
        components/KpiCard.tsx
        components/RevenueChart.tsx   # lazy-loaded
        routes/OverviewPage.tsx
      orders/
        api/orders.service.ts   # getOrders(), updateStatus()
        api/orders.queries.ts   # keys + hooks
        components/OrdersTable.tsx    # virtualised
        components/OrderFilters.tsx
        hooks/useOrderFilters.ts      # URL search params &lt;-&gt; filter object
        routes/OrdersPage.tsx
        index.ts
    shared/
      lib/http.ts  lib/format.ts  lib/logger.ts
      ui/ (Button, Dialog, Skeleton, DataTable shell)
  e2e/ (Playwright)</code></pre>
      <p>The structure follows the <b>architecture</b> chapter: feature folders with a public <code>index.ts</code>, shared code below, lint rules to enforce direction.</p>` },
    { h: 'Auth, routing and roles', p: `
      <p>The app shell wraps everything in <code>MsalProvider</code>. Routes below it require sign-in; sensitive routes also require a role from the ID token\'s <code>roles</code> claim (defined as <b>app roles</b> in the Entra app registration and assigned to groups).</p>
<pre><code>// App.tsx
const OrdersPage = lazy(() =&gt; import('@/features/orders').then(m =&gt; ({ default: m.OrdersPage })));
const OverviewPage = lazy(() =&gt; import('@/features/overview').then(m =&gt; ({ default: m.OverviewPage })));

export function App() {
  return (
    &lt;MsalAuthenticationTemplate interactionType={InteractionType.Redirect}
        authenticationRequest={{ scopes: ['api://contoso-admin/access_as_user'] }}&gt;
      &lt;Routes&gt;
        &lt;Route element={&lt;AppShell /&gt;}&gt;
          &lt;Route index element={&lt;Suspense fallback={&lt;PageSkeleton /&gt;}&gt;&lt;OverviewPage /&gt;&lt;/Suspense&gt;} /&gt;
          &lt;Route path="orders" element={&lt;Suspense fallback={&lt;PageSkeleton /&gt;}&gt;&lt;OrdersPage /&gt;&lt;/Suspense&gt;} /&gt;
          &lt;Route path="forbidden" element={&lt;Forbidden /&gt;} /&gt;
        &lt;/Route&gt;
      &lt;/Routes&gt;
    &lt;/MsalAuthenticationTemplate&gt;
  );
}

// auth/useUser.ts
export function useUser() {
  const { accounts } = useMsal();
  const claims = accounts[0]?.idTokenClaims as { name?: string; roles?: string[] } | undefined;
  return { name: claims?.name ?? '', roles: claims?.roles ?? [], can: (r: string) =&gt; !!claims?.roles?.includes(r) };
}

// http.ts: attach a fresh access token to every call
export async function http&lt;T&gt;(path: string, init: RequestInit = {}): Promise&lt;T&gt; {
  const account = msal.getAllAccounts()[0];
  const { accessToken } = await msal.acquireTokenSilent({ scopes: API_SCOPES, account });
  const res = await fetch(cfg.apiUrl + path, { ...init, headers: { ...init.headers, Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' } });
  if (res.status === 401) throw new AuthError();
  if (!res.ok) throw new ApiError(res.status, await res.text());
  return res.status === 204 ? (undefined as T) : res.json();
}</code></pre>
      <p><b>Roles in the UI:</b> <code>{can('Manager') &amp;&amp; &lt;StatusMenu /&gt;}</code> hides buttons for viewers. This is UX only. The API must reject a viewer\'s <code>PATCH</code> with 403 (it validates the token\'s <code>roles</code>). Handle <code>InteractionRequiredAuthError</code> by redirecting to sign in again.</p>` },
    { h: 'Data flow with TanStack Query', p: `
      <p>Each feature owns its <b>query keys</b> and hooks. Rules we apply in this dashboard:</p>
      <ul>
        <li><b>Filters live in the URL</b>, are parsed into an object, and become part of the query key: <code>['orders', 'list', { status, region, page, sort }]</code>. Changing a filter changes the key and fetches that slice; the back button works.</li>
        <li><b>Polling KPIs:</b> <code>refetchInterval: 30_000</code>, with <code>refetchIntervalInBackground: false</code> so hidden tabs do not hammer the API. Keep showing previous numbers while refetching, never a spinner flash.</li>
        <li><b>Smooth paging:</b> <code>placeholderData: keepPreviousData</code> keeps the old rows on screen while the next page loads.</li>
        <li><b>Optimistic mutation</b> for status change: update the cached row in <code>onMutate</code>, roll back in <code>onError</code>, and <code>invalidateQueries</code> in <code>onSettled</code>.</li>
        <li><b>Server-side everything for large data:</b> sorting, filtering and paging happen in the API (or virtual scrolling with infinite queries). Do not download 50,000 rows to filter them in the browser.</li>
      </ul>
<pre><code>export const useOrders = (f: OrderFilter) =&gt;
  useQuery({
    queryKey: orderKeys.list(f),
    queryFn: ({ signal }) =&gt; getOrders(f, signal),       // signal cancels stale requests
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });

export function useUpdateStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateStatus,
    onMutate: async ({ id, status }) =&gt; {
      await qc.cancelQueries({ queryKey: orderKeys.all });
      const prev = qc.getQueriesData&lt;Page&gt;({ queryKey: orderKeys.all });
      qc.setQueriesData&lt;Page&gt;({ queryKey: orderKeys.all }, p =&gt;
        p && { ...p, rows: p.rows.map(r =&gt; (r.id === id ? { ...r, status } : r)) });
      return { prev };
    },
    onError: (_e, _v, ctx) =&gt; ctx?.prev.forEach(([key, data]) =&gt; qc.setQueryData(key, data)),
    onSettled: () =&gt; qc.invalidateQueries({ queryKey: orderKeys.all }),
  });
}</code></pre>` },
    { h: 'Big tables: TanStack Table + Virtual', p: `
      <p>Rendering 5,000 table rows creates 50,000+ DOM nodes: slow to render, slow to scroll, heavy on memory. <b>Virtualisation</b> keeps a spacer the full height and renders only the rows in view plus a few extra (<i>overscan</i>). TanStack Table gives headless sorting/column logic; TanStack Virtual does the windowing.</p>
<pre><code>function OrdersTable({ rows }: { rows: Order[] }) {
  const parentRef = useRef&lt;HTMLDivElement&gt;(null);
  const table = useReactTable({ data: rows, columns, getCoreRowModel: getCoreRowModel(), manualSorting: true });
  const items = table.getRowModel().rows;
  const v = useVirtualizer({ count: items.length, getScrollElement: () =&gt; parentRef.current, estimateSize: () =&gt; 40, overscan: 8 });

  return (
    &lt;div ref={parentRef} style={{ height: 520, overflow: 'auto' }} role="region" aria-label="Orders" tabIndex={0}&gt;
      &lt;div style={{ height: v.getTotalSize(), position: 'relative' }}&gt;
        {v.getVirtualItems().map(vi =&gt; {
          const row = items[vi.index];
          return (
            &lt;div key={row.id} className="row" style={{ position: 'absolute', top: 0, height: vi.size, transform: 'translateY(' + vi.start + 'px)' }}&gt;
              {row.getVisibleCells().map(c =&gt; &lt;div key={c.id} className="cell"&gt;{flexRender(c.column.columnDef.cell, c.getContext())}&lt;/div&gt;)}
            &lt;/div&gt;
          );
        })}
      &lt;/div&gt;
    &lt;/div&gt;
  );
}</code></pre>
      <p><b>Accessibility note:</b> virtualised tables confuse screen readers (rows come and go). Give the container <code>role="grid"</code>/<code>aria-rowcount</code> and <code>aria-rowindex</code> if you use real grid semantics, or keep pages small (50 rows) with pagination as the accessible default and virtualisation for scrolling-heavy views. Also provide CSV export so power users do not need to scroll.</p>` },
    { h: 'Charts that stay fast', p: `
      <ul>
        <li><b>Lazy-load the chart library</b> (usually 80–200 KB): <code>const RevenueChart = lazy(() =&gt; import('./RevenueChart'))</code> inside a <code>Suspense</code> with a skeleton of the same height (avoids layout shift).</li>
        <li><b>Aggregate on the server.</b> A line chart cannot show 100,000 points; send daily or hourly buckets (a few hundred points).</li>
        <li><b>Memoise derived chart data</b> (<code>useMemo</code>) so a re-render from the filter bar does not rebuild series; keep chart props referentially stable (the React Compiler can do much of this).</li>
        <li><b>Responsive:</b> <code>ResponsiveContainer</code> with a fixed height; on phones simplify (fewer ticks, no legends).</li>
        <li><b>Accessible:</b> a text summary ("Revenue rose 12% this week"), a data-table toggle, colours that do not rely on hue alone.</li>
        <li><b>For tens of thousands of points</b> or maps, use canvas-based ECharts or uPlot, not SVG.</li>
      </ul>` },
    { h: 'Performance and testing', p: `
      <p><b>Performance plan:</b> route-level code splitting; chart and table libraries off the critical path; <code>staleTime</code> to avoid duplicate calls; debounce the search box (300 ms) and use <code>useDeferredValue</code> for local filtering; memoised row components for editable cells; images and icons as SVG sprites. Set a <b>budget</b> in CI (for example main JS under 250 KB gzipped) with a bundle-size check, and verify with Lighthouse and the React DevTools Profiler. See the Budget tab for the arithmetic.</p>
      <p><b>Testing strategy:</b></p>
      <ul>
        <li><b>Unit/component (Vitest + Testing Library):</b> render the page inside a test <code>QueryClientProvider</code> (retry off), mock the network with <b>MSW</b>, assert what the user sees: KPI numbers, error banner with Retry, "Manager" sees the status menu, "Viewer" does not.</li>
        <li><b>Auth in tests:</b> mock <code>useMsal</code> or wrap with a fake provider that supplies an account with roles; never call real Entra in tests.</li>
        <li><b>E2E (Playwright):</b> a handful of flows on the PR preview URL using a test user saved as a <code>storageState</code>: open overview, filter orders, change a status. Add an axe scan.</li>
        <li><b>Contract:</b> generate the API client from OpenAPI, so a backend change breaks the build, not production.</li>
      </ul>` },
    { h: 'Deploying to Azure Static Web Apps', p: `
      <ol>
        <li>Create the SWA (<b>Standard</b> if you need a linked backend or custom OIDC; Free is fine for a prototype). Connect the GitHub repo; the workflow builds with Vite and uploads <code>dist/</code>.</li>
        <li>In the Entra app registration add <b>SPA redirect URIs</b> for each environment: <code>https://admin.contoso.example</code>, the SWA default hostname, and <code>http://localhost:5173</code>. Preview environments get random hostnames, so use a dedicated "dev/preview" app registration or a wildcard-free approach such as a fixed preview domain.</li>
        <li><b>Config:</b> <code>staticwebapp.config.json</code> provides SPA fallback, <code>immutable</code> caching for <code>/assets</code>, a strict CSP allowing <code>login.microsoftonline.com</code> and your API origin, and optional route rules.</li>
        <li><b>API:</b> either Functions in <code>/api</code> (same origin, no CORS) or a linked Container App/App Service/Functions app (Standard plan) so the browser calls <code>/api/...</code>. If you call a separate API origin, configure CORS for exactly your SWA origins.</li>
        <li><b>Runtime config:</b> <code>config.json</code> is replaced per environment so one build serves staging and production.</li>
        <li><b>Operate:</b> Application Insights for JS errors and API timings, an availability test, alerts, and rollback by re-running the last good workflow.</li>
      </ol>
      <p>Alternatives: put the SPA in a Storage static website + Front Door, or in a container behind a BFF if you later decide tokens must not live in the browser (see the security chapter).</p>` },
  ],
  terms: [
    ['SPA', 'Single-page application: the browser loads one HTML page and JavaScript changes the screen without full reloads.'],
    ['Query key', 'The array identifying a cached query; changing a filter changes the key and triggers a new fetch.'],
    ['staleTime', 'How long cached data counts as fresh before TanStack Query will refetch it in the background.'],
    ['Optimistic update', 'Showing the expected result immediately and rolling back if the server rejects the change.'],
    ['Virtualisation (windowing)', 'Rendering only the rows visible in the viewport, plus a small buffer, instead of every row.'],
    ['Overscan', 'Extra rows rendered above and below the viewport so fast scrolling does not show blank gaps.'],
    ['App role', 'A role defined in an Entra app registration and delivered in the token\'s <code>roles</code> claim.'],
    ['MsalAuthenticationTemplate', 'MSAL React component that renders children only for signed-in users and starts sign-in otherwise.'],
    ['acquireTokenSilent', 'MSAL call that returns a cached or refreshed access token without showing UI.'],
    ['Skeleton', 'A grey placeholder shaped like the content, shown while data loads, to avoid layout shifts.'],
    ['Code splitting', 'Breaking the bundle into chunks loaded on demand, usually per route.'],
    ['MSW', 'Mock Service Worker: intercepts network requests in tests and returns fake responses.'],
    ['Bundle budget', 'A size limit for JavaScript checked in CI to stop the app from getting slowly heavier.'],
    ['Linked backend (SWA)', 'Standard-plan feature that routes <code>/api</code> to your own Functions, App Service or Container App.'],
  ],
  links: [
    ['TanStack Query: React guides', 'https://tanstack.com/query/latest/docs/framework/react/overview'],
    ['TanStack Table', 'https://tanstack.com/table/latest'],
    ['TanStack Virtual', 'https://tanstack.com/virtual/latest'],
    ['React Router', 'https://reactrouter.com/'],
    ['MSAL React tutorial (Microsoft Learn)', 'https://learn.microsoft.com/entra/identity-platform/tutorial-single-page-app-react-sign-in-prepare-app'],
    ['Entra app roles', 'https://learn.microsoft.com/entra/identity-platform/howto-add-app-roles-in-apps'],
    ['Recharts', 'https://recharts.org/'],
    ['Azure Static Web Apps: configuration', 'https://learn.microsoft.com/azure/static-web-apps/configuration'],
    ['Mock Service Worker', 'https://mswjs.io/'],
  ],

  arch: [
    {
      id: 'flow', title: 'Dashboard data flow', vb: [360, 500],
      desc: 'A user opens the overview. The page reads data through the <b>query cache</b>. Fresh data renders immediately. Otherwise the cache gets an access token from MSAL, calls the admin API, which queries the database. Repeated failures end in the error UI.',
      normal: 'Normal day: mostly cache hits with periodic refreshes through the API.',
      zones: [{ label: 'Browser (SPA)', x: 8, y: 70, w: 344, h: 250, tone: 'net' }, { label: 'Azure backend', x: 8, y: 326, w: 344, h: 164, tone: 'ext' }],
      nodes: [
        { id: 'user', label: 'Operator', sub: 'filters, refreshes', icon: '🧑‍💼', x: 180, y: 34, kind: 'source', rate: 1.4,
          info: { what: 'A staff member using the dashboard. Also the 30-second poller counts as "user" activity.' } },
        { id: 'page', label: 'Page', sub: 'route + filters', icon: '📄', x: 180, y: 108, conc: 8, cap: 14,
          info: { what: 'Reads filters from the URL and calls <code>useOrders(filter)</code> and <code>useKpis()</code>.' } },
        { id: 'cache', label: 'Query cache', sub: 'TanStack Query', icon: '🧠', x: 180, y: 184, retries: 2, retryDelay: 0.8, conc: 8, cap: 14,
          info: { what: 'Returns fresh data instantly, refetches stale data in the background, retries failures with back-off.', how: ['<code>staleTime</code> 15 s for orders, <code>refetchInterval</code> 30 s for KPIs'], breaks: ['Missing signal: old requests finish after new ones and overwrite the screen'] } },
        { id: 'ui', label: 'Table + charts', sub: 'rendered view', icon: '🖥️', x: 70, y: 262, w: 96, kind: 'store', conc: 8, cap: 20,
          info: { what: 'The visible result: KPI cards, a virtualised table and lazy-loaded charts.' } },
        { id: 'msal', label: 'MSAL token', sub: 'acquireTokenSilent', icon: '🔑', x: 250, y: 262, w: 100, conc: 6, cap: 10,
          info: { what: 'Gets a cached access token, or silently refreshes it with Entra ID.', how: ['Falls back to redirect sign-in if interaction is needed'], breaks: ['Entra unreachable: cached tokens still work until they expire'] } },
        { id: 'err', label: 'Error UI', sub: 'banner + retry', icon: '🛟', x: 70, y: 360, w: 96, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Shows an inline error with a Retry button and keeps last known data visible when possible. Logs to Application Insights.' } },
        { id: 'api', label: 'Admin API', sub: 'validates JWT + role', icon: '🔌', x: 250, y: 360, w: 100, kind: 'ext', conc: 6, cap: 8,
          info: { what: 'Checks the token, applies server-side filtering, sorting and paging, enforces Manager vs Viewer.', breaks: ['Unbounded queries (no page limit) take the database down'] } },
        { id: 'db', label: 'SQL database', sub: 'orders, sales', icon: '🗄️', x: 250, y: 440, w: 100, kind: 'store', conc: 8, cap: 14,
          info: { what: 'Source of truth. Needs indexes for the filter columns.' } },
      ],
      links: [
        { from: 'user', to: 'page' },
        { from: 'page', to: 'cache', label: 'useQuery' },
        { from: 'cache', to: 'ui', w: 3, label: 'cache hit' },
        { from: 'cache', to: 'msal', w: 1, sync: true, label: 'miss', at: 0.4 },
        { from: 'msal', to: 'api', sync: true, label: 'Bearer' },
        { from: 'api', to: 'db', sync: true, label: 'SQL' },
        { from: 'cache', to: 'err', fail: true, label: 'after retries', via: [[14, 184], [14, 360]] },
      ],
      scenarios: [
        { id: 'apidown', label: 'API down', down: ['api'], desc: '<b>The API is unavailable.</b> Cached views keep rendering. Fresh fetches retry twice (amber), then the <b>error UI</b> (red) appears with the last data still visible. The poller stops hammering after errors (back-off).' },
        { id: 'slowdb', label: 'Slow database', slow: { db: 0.15 }, desc: '<b>Queries take 6× longer.</b> Only misses are affected; the UI shows skeletons while keeping previous rows (<code>keepPreviousData</code>). Fix at the source: indexes, paging, summary tables.' },
        { id: 'tokendown', label: 'Entra unreachable', down: ['msal'], desc: '<b>Silent token refresh fails.</b> Cache hits still work, but any new API call needs a token, so fetches fail. Show "Session expired, sign in again" instead of a generic error.' },
        { id: 'monday', label: 'Everyone logs in ×5', load: 5, desc: '<b>Monday 9 am.</b> Five times the usual users. The cache absorbs repeats, but the API and database see more misses. Make sure polling intervals and dedup are in place.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Opening the Orders page', diagram: 'flow',
      steps: [
        { t: 'Route loads and the URL becomes a filter', links: ['user>page'], d: '<p>The user opens <code>/orders?status=pending&amp;region=south&amp;page=2</code>. The lazy route chunk loads; the page parses the search params into a typed filter object (validated with Zod, falling back to defaults).</p>' },
        { t: 'The hook asks the cache', links: ['page>cache'], d: '<p><code>useOrders(filter)</code> builds the key <code>[\'orders\',\'list\',filter]</code>. A cache entry from a few seconds ago is <b>fresh</b>, so no network call is made.</p>' },
        { t: 'Cache hit: instant paint', links: ['cache>ui'], d: '<p>The virtualised table renders the 30 visible rows. A background refetch may run if the data is stale (stale-while-revalidate).</p>' },
        { t: 'Cache miss: get a token', links: ['cache>msal'], d: '<p>The query function calls <code>acquireTokenSilent</code>. MSAL returns the cached access token or refreshes it using the refresh token (a hidden call to Entra ID).</p>' },
        { t: 'Call the API with a Bearer token', links: ['msal>api', 'api>db'], d: '<p>The API validates the JWT (issuer, audience, scope, roles), runs a paged, indexed SQL query and returns 50 rows plus the total count.</p>', tip: 'Return <code>total</code> and a cursor so the UI can show "50,000 orders" without downloading them.' },
        { t: 'Failure path', links: ['cache>err'], d: '<p>On network error or 5xx the cache retries (2 times, back-off). If it still fails, the page shows an error banner with Retry, keeps the previous page of rows, and reports the error with the correlation id.</p>', warn: '401 means "sign in again"; 403 means "you are not allowed". Do not retry either blindly.' },
      ],
    },
  ],

  playground: [
    {
      title: 'Windowed list: render 10,000 rows with ~25 nodes',
      desc: 'A hand-made virtual list: a tall spacer, absolutely positioned visible rows, and a window computed from <code>scrollTop</code>. The counter shows how many rows are really in the DOM.',
      try: ['Scroll quickly and watch "rows in DOM" stay small.', 'Set overscan to 0 and scroll fast: blank flashes appear.', 'Change TOTAL to 1,000,000: still smooth.', 'Replace the list with a plain map over all rows and feel the difference (try 5,000).'],
      code: `const { useState } = React;

const TOTAL = 10000, ROW = 28, VIEW = 280;

function App() {
  const [top, setTop] = useState(0);
  const overscan = 5;
  const start = Math.max(0, Math.floor(top / ROW) - overscan);
  const end = Math.min(TOTAL, Math.ceil((top + VIEW) / ROW) + overscan);
  const rows = [];
  for (let i = start; i < end; i++) {
    rows.push(
      <div key={i} style={{ position: 'absolute', top: i * ROW, height: ROW, left: 0, right: 0, padding: '0 8px',
        lineHeight: ROW + 'px', borderBottom: '1px solid #eee', background: i % 2 ? '#fafafa' : '#fff' }}>
        Order #{10000 + i} · {i % 3 ? 'Shipped' : 'Pending'}
      </div>
    );
  }
  return (
    <div style={{ fontFamily: 'sans-serif', fontSize: 14 }}>
      <p>Rows in DOM: <b>{rows.length}</b> of {TOTAL.toLocaleString('en-IN')}</p>
      <div onScroll={e => setTop(e.currentTarget.scrollTop)} style={{ height: VIEW, overflow: 'auto', border: '1px solid #aaa', position: 'relative' }}>
        <div style={{ height: TOTAL * ROW, position: 'relative' }}>{rows}</div>
      </div>
    </div>
  );
}`,
    },
    {
      title: 'KPI card: polling that keeps stale data on error',
      desc: 'A mini query hook: first load shows a skeleton, later refreshes keep the old number visible with a small "updating" badge, and failures show an error chip while keeping the last value. This is the behaviour TanStack Query gives you for free.',
      try: ['Watch the refresh badge appear every 3 seconds.', 'When a refresh fails, the number stays and an error chip shows.', 'Click Pause polling and Refresh now.', 'Change the failure rate to 80%.'],
      code: `const { useState, useEffect, useRef, useCallback } = React;

function useKpi(intervalMs, paused) {
  const [s, setS] = useState({ data: null, fetching: true, error: null });
  const n = useRef(0);
  const load = useCallback(async () => {
    setS(x => ({ ...x, fetching: true }));
    try {
      await new Promise(r => setTimeout(r, 600));
      if (Math.random() < 0.3) throw new Error('API 503');
      n.current += 1;
      setS({ data: 1200 + n.current * 7, fetching: false, error: null });
    } catch (e) {
      setS(x => ({ ...x, fetching: false, error: e.message }));
    }
  }, []);
  useEffect(() => {
    load();
    if (paused) return;
    const id = setInterval(load, intervalMs);
    return () => clearInterval(id);
  }, [load, intervalMs, paused]);
  return { ...s, refetch: load };
}

function App() {
  const [paused, setPaused] = useState(false);
  const { data, fetching, error, refetch } = useKpi(3000, paused);
  return (
    <div style={{ fontFamily: 'sans-serif', width: 240, padding: 12, border: '1px solid #bbb', borderRadius: 8 }}>
      <div style={{ color: '#666', fontSize: 13 }}>Orders today {fetching && data !== null && <i>· updating…</i>}</div>
      <div style={{ fontSize: 34, fontWeight: 700, minHeight: 44 }}>
        {data === null ? <span style={{ background: '#eee', display: 'inline-block', width: 90, height: 30 }} /> : data.toLocaleString('en-IN')}
      </div>
      {error && <div style={{ color: '#b00020', fontSize: 13 }}>⚠ {error} · showing last value</div>}
      <button onClick={() => setPaused(p => !p)}>{paused ? 'Resume' : 'Pause'} polling</button>{' '}
      <button onClick={refetch}>Refresh now</button>
    </div>
  );
}`,
    },
    {
      title: 'Chart with filters: memoised aggregation and render counts',
      desc: 'Pure SVG bars from raw order data. Filtering by region recomputes totals with <code>useMemo</code>; typing in the unrelated note box does not. Watch the Console for "aggregate ran".',
      try: ['Switch region: "aggregate ran" logs once.', 'Type in the note box: no aggregate log (memo works).', 'Remove useMemo and type again to see wasted work.', 'Add a second chart that reuses the same memoised data.'],
      code: `const { useState, useMemo } = React;

const ORDERS = Array.from({ length: 4000 }, (_, i) => ({
  month: i % 6, region: ['North', 'South', 'East', 'West'][i % 4], amount: 200 + ((i * 37) % 900),
}));
const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function App() {
  const [region, setRegion] = useState('All');
  const [note, setNote] = useState('');
  const totals = useMemo(() => {
    console.log('aggregate ran for', region);
    const t = [0, 0, 0, 0, 0, 0];
    ORDERS.forEach(o => { if (region === 'All' || o.region === region) t[o.month] += o.amount; });
    return t;
  }, [region]);
  const max = Math.max(...totals);
  return (
    <div style={{ fontFamily: 'sans-serif', fontSize: 14 }}>
      <label>Region{' '}
        <select value={region} onChange={e => setRegion(e.target.value)}>
          {['All', 'North', 'South', 'East', 'West'].map(r => <option key={r}>{r}</option>)}
        </select></label>
      <svg width="300" height="150" role="img" aria-label={'Revenue by month, ' + region} style={{ display: 'block', margin: '8px 0' }}>
        {totals.map((v, i) => {
          const h = (v / max) * 110;
          return (
            <g key={i}>
              <rect x={10 + i * 48} y={120 - h} width="34" height={h} fill="#3b82f6" />
              <text x={27 + i * 48} y="138" fontSize="11" textAnchor="middle">{MONTHS[i]}</text>
              <text x={27 + i * 48} y={114 - h} fontSize="10" textAnchor="middle">{Math.round(v / 1000)}k</text>
            </g>
          );
        })}
      </svg>
      <input placeholder="Unrelated note…" value={note} onChange={e => setNote(e.target.value)} />
    </div>
  );
}`,
    },
  ],

  options: {
    intro: 'Pick the chart library by <b>how much data</b> and <b>how custom</b> the charts are.',
    cols: ['', 'Recharts', 'Apache ECharts', 'Chart.js (react-chartjs-2)', 'visx / D3'],
    rows: [
      ['Rendering', 'SVG', 'Canvas (or SVG)', 'Canvas', 'SVG (you choose)'],
      ['Best data size', 'Up to a few thousand points', 'Hundreds of thousands', 'Tens of thousands', 'Depends on your code'],
      ['React fit', 'Declarative components, very natural', 'Wrapper around an imperative engine', 'Wrapper around an imperative engine', 'Primitives; you assemble charts'],
      ['Chart variety', 'Common business charts', 'Huge: maps, heatmaps, gauges, treemaps', 'Common charts', 'Anything you can draw'],
      ['Bundle size (approx.)', 'Moderate', 'Large (tree-shake modules)', 'Small to moderate', 'Small per piece'],
      ['Effort', 'Low', 'Medium', 'Low', 'High'],
    ],
    best: [
      { name: 'Recharts', when: 'Typical admin dashboards: line, bar, area, pie with a few hundred points.' },
      { name: 'ECharts', when: 'Large datasets, many chart types, maps, zooming and brush selection.' },
      { name: 'Chart.js', when: 'Simple, lightweight canvas charts with a familiar API.' },
      { name: 'visx / D3', when: 'Fully custom visualisations and design-system-specific charts.' },
    ],
  },
  decide: {
    title: 'How should the big orders table be rendered?', start: 'q1',
    nodes: {
      q1: { q: 'Does one screen need to show more than about 200 rows at once?', a: [['No', 'rPlain'], ['Yes', 'q2']] },
      q2: { q: 'Is the data on the server and users mostly filter, sort and page?', a: [['Yes', 'rServer'], ['No, users scroll a huge list', 'q3']] },
      q3: { q: 'Do you need Excel-like features (cell editing, grouping, pinned columns, export)?', a: [['Yes', 'rGrid'], ['No', 'rVirtual']] },
      rPlain: { r: 'Plain table with pagination', why: 'Simplest and most accessible. 50 rows per page, server-side sorting.' },
      rServer: { r: 'Server-side paging + TanStack Table', why: 'The API does filtering/sorting; the browser only holds one page. Add virtualisation only if pages are large.' },
      rVirtual: { r: 'TanStack Table + TanStack Virtual (infinite query)', why: 'Windowed rendering with fetching more pages as the user scrolls.' },
      rGrid: { r: 'A data-grid product (AG Grid, MUI X Data Grid)', why: 'Spreadsheet features are expensive to build; check licensing for enterprise features.' },
    },
  },

  cost: {
    measure: { suffix: ' ms', per: ' to interactive (mid-range phone, 4G)', unit: 'ms' },
    note: 'A back-of-the-envelope model: about 3 ms per KB of gzipped JavaScript for download plus parse and run, and about 0.12 ms per DOM table row to render. Edit the numbers to match your measurements.',
    tipsTitle: 'How to stay inside the budget',
    intro: 'Estimate how the dashboard\'s <b>time to interactive</b> changes with three decisions: splitting the chart library out of the main bundle, and virtualising the table. Edit the unit costs to match your own profiling.',
    inputs: [
      { id: 'js', label: 'App JavaScript (gzipped)', min: 50, max: 1000, val: 220, unit: 'KB' },
      { id: 'chart', label: 'Chart library (gzipped)', min: 0, max: 300, val: 90, unit: 'KB' },
      { id: 'rows', label: 'Rows in the table', min: 20, max: 20000, val: 3000, log: true, unit: 'rows' },
    ],
    plans: [
      { name: 'One bundle, render every row', note: 'naive first version', items: [
        { label: 'Download + parse JavaScript (app + charts)', unit: 'KB', price: 3, qty: v => v.js + v.chart },
        { label: 'Render all table rows', unit: 'rows', price: 0.12, qty: v => v.rows },
      ] },
      { name: 'Code-split charts, render every row', note: 'chart chunk loads after first paint', items: [
        { label: 'Download + parse JavaScript (app only)', unit: 'KB', price: 3, qty: v => v.js },
        { label: 'Render all table rows', unit: 'rows', price: 0.12, qty: v => v.rows },
      ] },
      { name: 'Code-split + virtualised table', note: 'about 40 rows in the DOM', items: [
        { label: 'Download + parse JavaScript (app only)', unit: 'KB', price: 3, qty: v => v.js },
        { label: 'Render visible rows only', unit: 'rows', price: 0.12, qty: v => Math.min(v.rows, 40) },
      ] },
    ],
    tips: [
      'Lazy-load the chart library and any route the user does not land on first: it is the cheapest saving, often 80–150 KB.',
      'Virtualise anything that can exceed about 200 rows, but prefer server-side paging when users filter more than they scroll.',
      'Measure on a mid-range Android phone with throttling, not on your laptop.',
      'Set a CI budget (for example main chunk under 250 KB gzipped) so the number cannot creep up unnoticed.',
    ],
  },

  build: {
    intro: 'Build the skeleton of the dashboard: Vite + React Router + TanStack Query + MSAL, with a virtualised table, lazy chart, tests and a deployment to Azure Static Web Apps.',
    arch: '<code>MsalProvider → QueryClientProvider → Router → AppShell → lazy pages</code>; <code>http()</code> attaches the token; SWA hosts the build and proxies <code>/api</code>.',
    steps: [
      { t: 'Scaffold and install', d: 'React 19 + TypeScript on Vite, plus the libraries.',
        shell: 'npm create vite@latest admin-dashboard -- --template react-ts\ncd admin-dashboard\nnpm install react-router @tanstack/react-query @tanstack/react-table @tanstack/react-virtual @azure/msal-browser @azure/msal-react recharts zod\nnpm install -D vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom msw @playwright/test' },
      { t: 'Providers and sign-in', d: 'MSAL first, then the query client, then the router. Redirect URI must match the Entra app registration (SPA platform).',
        code: '// src/app/main.tsx\nimport { createRoot } from \'react-dom/client\';\nimport { BrowserRouter } from \'react-router\';\nimport { MsalProvider } from \'@azure/msal-react\';\nimport { QueryClient, QueryClientProvider } from \'@tanstack/react-query\';\nimport { msal } from \'./auth/msal\';\nimport { App } from \'./App\';\n\nconst qc = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 2, refetchOnWindowFocus: false } } });\n\nawait msal.initialize();\nawait msal.handleRedirectPromise();\n\ncreateRoot(document.getElementById(\'root\')!).render(\n  <MsalProvider instance={msal}>\n    <QueryClientProvider client={qc}>\n      <BrowserRouter><App /></BrowserRouter>\n    </QueryClientProvider>\n  </MsalProvider>\n);' },
      { t: 'The orders query and filters from the URL', d: 'The URL is the single source of truth for filters.',
        code: '// src/features/orders/hooks/useOrderFilters.ts\nimport { useSearchParams } from \'react-router\';\nimport { z } from \'zod\';\n\nconst Filter = z.object({\n  status: z.enum([\'all\', \'pending\', \'shipped\', \'refunded\']).catch(\'all\'),\n  region: z.string().catch(\'all\'),\n  page: z.coerce.number().int().min(1).catch(1),\n});\nexport type OrderFilter = z.infer<typeof Filter>;\n\nexport function useOrderFilters() {\n  const [sp, setSp] = useSearchParams();\n  const filter = Filter.parse(Object.fromEntries(sp));\n  const set = (patch: Partial<OrderFilter>) =>\n    setSp({ ...Object.fromEntries(sp), ...patch, page: String(patch.page ?? 1) } as Record<string, string>);\n  return [filter, set] as const;\n}' },
      { t: 'Lazy chart with a same-height skeleton', d: 'The chart library stays out of the main chunk.',
        code: '// src/features/overview/routes/OverviewPage.tsx\nimport { lazy, Suspense } from \'react\';\nconst RevenueChart = lazy(() => import(\'../components/RevenueChart\'));\n\nexport function OverviewPage() {\n  const { data } = useRevenueSeries();\n  return (\n    <section aria-labelledby="rev-h">\n      <h2 id="rev-h">Revenue, last 30 days</h2>\n      <Suspense fallback={<div className="skeleton" style={{ height: 280 }} />}>\n        {data && <RevenueChart data={data} />}\n      </Suspense>\n    </section>\n  );\n}' },
      { t: 'Test the page with MSW and roles', d: 'No real network, no real sign-in.',
        test: '// src/features/orders/OrdersPage.test.tsx\nimport { render, screen } from \'@testing-library/react\';\nimport { http, HttpResponse } from \'msw\';\nimport { setupServer } from \'msw/node\';\nimport { QueryClient, QueryClientProvider } from \'@tanstack/react-query\';\nimport { MemoryRouter } from \'react-router\';\nimport { describe, it, expect, beforeAll, afterAll, vi } from \'vitest\';\nimport { OrdersPage } from \'./routes/OrdersPage\';\n\nvi.mock(\'@/app/auth/useUser\', () => ({ useUser: () => ({ name: \'Asha\', roles: [\'Viewer\'], can: (r: string) => r === \'Viewer\' }) }));\nvi.mock(\'@/shared/lib/token\', () => ({ getToken: async () => \'test-token\' }));\n\nconst server = setupServer(\n  http.get(\'*/api/orders\', () => HttpResponse.json({ total: 1, rows: [{ id: \'1\', customer: \'Fabrikam\', status: \'pending\' }] }))\n);\nbeforeAll(() => server.listen());\nafterAll(() => server.close());\n\nit(\'shows orders and hides the status menu for viewers\', async () => {\n  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });\n  render(<QueryClientProvider client={qc}><MemoryRouter><OrdersPage /></MemoryRouter></QueryClientProvider>);\n  expect(await screen.findByText(\'Fabrikam\')).toBeInTheDocument();\n  expect(screen.queryByRole(\'button\', { name: /change status/i })).toBeNull();\n});' },
      { t: 'Hosting config', d: 'Placed in <code>public/staticwebapp.config.json</code>.',
        config: '{\n  "navigationFallback": { "rewrite": "/index.html", "exclude": ["/assets/*", "/api/*", "/*.{png,jpg,svg,ico,css,js,map,json}"] },\n  "routes": [\n    { "route": "/assets/*", "headers": { "cache-control": "public, max-age=31536000, immutable" } },\n    { "route": "/index.html", "headers": { "cache-control": "no-cache" } }\n  ],\n  "globalHeaders": {\n    "Content-Security-Policy": "default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data:; connect-src \'self\' https://login.microsoftonline.com https://api.contoso.example; frame-ancestors \'none\'",\n    "X-Content-Type-Options": "nosniff"\n  }\n}' },
      { t: 'Create the Static Web App and ship', d: 'Standard plan for a linked API and custom domain; use Free while prototyping.',
        cli: 'az group create -n rg-admin-prod -l centralindia\naz staticwebapp create -n swa-admin-prod -g rg-admin-prod \\\n  --source https://github.com/<your-org>/admin-dashboard --branch main \\\n  --app-location "/" --output-location "dist" --sku Standard --login-with-github\n\n# link an existing backend (Container App / App Service) as /api\naz staticwebapp backends link -n swa-admin-prod -g rg-admin-prod \\\n  --backend-resource-id <resource-id-of-backend> --backend-region centralindia' },
    ],
    verify: [
      'Signing in redirects to Entra and back; a Viewer account sees orders but no status menu, and a direct API PATCH returns 403.',
      'Scrolling the orders table keeps the DOM row count near 40 (check in DevTools Elements).',
      'The network tab shows the chart chunk loading only when the Overview route is opened.',
      'Stopping the API shows the error banner and keeps the last data; restarting it recovers on Retry.',
      '<code>npm run build</code> reports the main chunk under your budget.',
    ],
  },

  pitfalls: [
    { t: 'Downloading everything to filter in the browser', symptom: 'Page freezes after login; memory spikes.', cause: 'The client fetches all 50,000 rows and filters locally.', fix: 'Server-side filtering, sorting and paging; the query key carries the filter.' },
    { t: 'Rendering thousands of DOM rows', symptom: 'Slow scroll, high memory, long input delay.', cause: 'No virtualisation or pagination.', fix: 'Paginate (accessible default) or virtualise with TanStack Virtual.' },
    { t: 'Role checks only in the UI', symptom: 'A viewer calls the API and changes data.', cause: 'Hidden buttons treated as security.', fix: 'Enforce roles in the API from the validated token; UI hiding is cosmetic.' },
    { t: 'Race between filters', symptom: 'The table shows results for an old filter after typing fast.', cause: 'Older request finishes last and overwrites state (manual fetch in useEffect).', fix: 'TanStack Query with keys and the abort signal; debounce the search input.' },
    { t: 'Polling in background tabs', symptom: 'API load grows with open tabs; token refresh storms.', cause: 'setInterval or refetchInterval without checking visibility.', fix: '<code>refetchIntervalInBackground: false</code> (default) and pause when hidden; longer intervals.' },
    { t: 'Chart bundle in the main chunk', symptom: 'Slow first load even on the login page.', cause: 'Static import of the chart library at the top of the app.', fix: 'Dynamic <code>import()</code> inside lazy routes or components; check with a bundle visualizer.' },
    { t: 'Redirect URI mismatch', symptom: 'AADSTS50011 error after deployment or on a preview URL.', cause: 'The deployed hostname is not registered as a SPA redirect URI.', fix: 'Register each environment URL; use a separate app registration for previews.' },
    { t: 'Optimistic update without rollback', symptom: 'UI shows "Shipped" but the server rejected it.', cause: 'No onError restore, no invalidate.', fix: 'Snapshot in onMutate, restore in onError, invalidate in onSettled, and show a toast.' },
  ],

  checklist: [
    'Entra app registration has SPA redirect URIs for every environment and app roles assigned to groups.',
    'The API validates tokens and enforces roles and row-level access; UI checks are only cosmetic.',
    'Filters live in the URL; query keys include every parameter that changes the data.',
    'Large lists use server-side paging, and virtualisation only where scrolling is truly needed.',
    'Charts and heavy routes are lazy-loaded with same-size skeletons; chart data is aggregated server-side.',
    'Error states show retry and keep last data; errors go to Application Insights with a correlation id.',
    'Accessibility: keyboard-reachable tables and menus, text alternatives for charts, contrast checked.',
    'Tests: MSW-based component tests, a few Playwright flows against the PR preview, a bundle budget in CI.',
    'Hosting: SPA fallback, immutable asset caching, CSP, runtime config.json, preview environments use staging data.',
    'Rollback and monitoring (availability test, error rate alert) are in place.',
  ],
  quiz: [
    { q: 'Why is a client-side SPA a good fit for this dashboard?', a: ['It is faster for SEO', 'It sits behind a login, needs no SEO and is highly interactive', 'It needs no API', 'It avoids authentication'], c: 1, why: 'Internal authenticated tools gain little from SSR; static hosting is cheap and simple.' },
    { q: 'Where should the orders filters (status, region, page) be stored?', a: ['Component state only', 'The URL search params', 'localStorage', 'A cookie'], c: 1, why: 'URL state is shareable, survives refresh and works with back/forward.' },
    { q: 'What does virtualisation do?', a: ['Compresses data', 'Renders only the rows currently visible plus a buffer', 'Moves rendering to a worker', 'Caches API calls'], c: 1, why: 'It keeps the DOM small regardless of the total row count.' },
    { q: 'A Viewer should not change orders. Where is the rule enforced?', a: ['Hide the button only', 'In the API using the token\'s roles', 'In React Router', 'In the CSS'], c: 1, why: 'Client checks are bypassable; the API is the authority.' },
    { q: 'What keeps the previous table page visible while the next one loads?', a: ['placeholderData: keepPreviousData', 'staleTime: 0', 'Suspense', 'useMemo'], c: 0, why: 'keepPreviousData shows old data as placeholder for the new key.' },
    { q: 'How do you keep a 90 KB chart library out of the first load?', a: ['Minify harder', 'Dynamic import via React.lazy in the route or component', 'Use a bigger CDN', 'Add more props'], c: 1, why: 'Code splitting loads the chunk only when needed.' },
    { q: 'Why register a redirect URI per environment in Entra ID?', a: ['For CORS', 'The login response may only return to registered URIs', 'To enable HTTPS', 'To assign roles'], c: 1, why: 'Entra rejects redirects to unregistered URIs (AADSTS50011).' },
  ],
  related: ['data-fetching', 'routing', 'security', 'deploy', 'architecture'],
});

BOOK.add({
  id: 'case-shop', part: 18, order: 2, icon: '🛍️', minutes: 45,
  title: 'Case study: an e-commerce storefront',
  tagline: 'Next.js App Router: Server Component product pages, client cart, Server Action checkout, caching, SEO, images, payments, deployment.',
  summary: 'We build the storefront for "Fabrikam Home", an Indian online shop. Unlike the admin dashboard, a shop lives or dies by <b>search traffic, speed and trust</b>. So product pages are <b>Server Components</b> (fast, indexable), the cart is <b>client state</b>, checkout is a <b>Server Action</b>, and payment is confirmed by a <b>server-side webhook</b>, never by the browser.',
  analogy: 'A good shop has a bright window display everyone can see from the street (cached, server-rendered product pages that Google can read), a basket you carry around (client-side cart), and a till behind the counter that checks the money before handing over goods (server-side checkout and payment confirmation). You never let the customer tell the till "I already paid".',
  points: [
    '<b>Product and category pages are rendered on the server</b> and cached (static + revalidation), so they are fast and crawlable. Metadata, canonical URLs and JSON-LD come from the same data.',
    '<b>The cart is interactive client state</b> (Zustand, persisted locally, merged with a server cart after login). Everything else on the page can stay a Server Component.',
    '<b>Checkout uses a Server Action</b>: validate with Zod, re-read prices on the server, create the order, then hand over to the payment gateway.',
    '<b>Never trust the browser about payment.</b> The order becomes "paid" only when the gateway\'s signed <b>webhook</b> arrives; make it idempotent.',
    '<b>Caching is a feature:</b> tag product data, <code>revalidateTag</code> when the catalogue changes, keep cart and account pages dynamic.',
    '<b>Images decide your LCP:</b> <code>next/image</code> with correct <code>sizes</code>, <code>priority</code> on the hero, modern formats.',
    '<b>Deploy</b> to Vercel or to Azure Container Apps (standalone Docker) with a CDN; plan a shared cache if you run many instances.',
  ],
  read: [
    { h: 'What makes a shop different', p: `
      <ul>
        <li><b>SEO is revenue.</b> Product pages must be server-rendered HTML with good titles, descriptions, structured data and fast loads. A client-only SPA is a poor fit.</li>
        <li><b>Speed is revenue.</b> On Indian mobile networks every extra second of load costs conversions. Largest Contentful Paint (LCP) is usually the product image.</li>
        <li><b>Mixed freshness:</b> catalogue data changes hourly (cache it), price and stock change often (revalidate quickly), the cart and account are per-user (never shared cache).</li>
        <li><b>Money and trust:</b> checkout must be correct, idempotent and safe against tampering. Failures need clear messages and safe retries.</li>
      </ul>
      <p>Next.js App Router fits because it lets you choose <b>per page and per component</b> how to render and cache.</p>` },
    { h: 'Rendering strategy per page', p: `
      <table><tr><th>Page</th><th>Strategy</th><th>Why</th></tr>
      <tr><td>Home, category lists</td><td>Static + <b>ISR</b> (revalidate every few minutes or on demand)</td><td>Same for everyone, high traffic, needs speed and SEO</td></tr>
      <tr><td>Product detail</td><td>Server Component, pre-render top products with <code>generateStaticParams</code>, others on first request; revalidate by tag</td><td>SEO + fresh price/stock</td></tr>
      <tr><td>Search results</td><td>Server-rendered on demand (dynamic) with search params, short cache</td><td>Infinite combinations</td></tr>
      <tr><td>Cart</td><td>Client Component with persisted state</td><td>Instant interaction, per user</td></tr>
      <tr><td>Checkout, account, orders</td><td>Dynamic, authenticated, <code>no-store</code></td><td>Personal and sensitive</td></tr>
      <tr><td>Add to cart button, quantity picker, image gallery</td><td>Client Components (islands) inside server pages</td><td>Only the interactive parts ship JavaScript</td></tr></table>
      <p>Folder shape (App Router):</p>
<pre><code>app/
  layout.tsx                  # fonts, header (server), cart badge (client island)
  page.tsx                    # home
  products/
    page.tsx                  # list with filters from searchParams
    [slug]/page.tsx           # product detail (RSC)
    [slug]/loading.tsx        # skeleton while streaming
  cart/page.tsx               # client cart view
  checkout/
    page.tsx                  # form using a Server Action
    actions.ts                # 'use server' placeOrder()
  api/webhooks/payment/route.ts   # gateway webhook (POST)
  sitemap.ts  robots.ts
components/ (ProductCard.tsx, AddToCart.tsx 'use client', ...)
lib/ (catalog.ts, orders.ts, payment.ts, db.ts)</code></pre>` },
    { h: 'Product page as a Server Component', p: `
      <p>The page is an <code>async</code> function that reads data directly on the server: no API route, no loading state, no JavaScript for the data fetching. Only the small <code>AddToCart</code> island is a Client Component.</p>
<pre><code>// app/products/[slug]/page.tsx
import { notFound } from 'next/navigation';
import Image from 'next/image';
import type { Metadata } from 'next';
import { cache } from 'react';
import { AddToCart } from '@/components/AddToCart';

type Props = { params: Promise&lt;{ slug: string }&gt; };      // params is a Promise in Next 15+

const getProduct = cache(async (slug: string) =&gt; {       // de-duplicated within one request
  const res = await fetch(process.env.CATALOG_URL + '/products/' + slug, {
    next: { revalidate: 3600, tags: ['products', 'product:' + slug] },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Catalog error ' + res.status);
  return (await res.json()) as Product;
});

export async function generateStaticParams() {
  const top = await getTopProductSlugs();                 // build-time: pre-render bestsellers
  return top.map(slug =&gt; ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise&lt;Metadata&gt; {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p) return {};
  return {
    title: p.name + ' | Fabrikam Home',
    description: p.summary,
    alternates: { canonical: '/products/' + p.slug },
    openGraph: { images: [p.images[0].url] },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p) notFound();
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, image: p.images.map(i =&gt; i.url),
    offers: { '@type': 'Offer', priceCurrency: 'INR', price: p.price, availability: p.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' },
  };
  return (
    &lt;main&gt;
      &lt;Image src={p.images[0].url} alt={p.images[0].alt} width={900} height={900} priority sizes="(max-width: 768px) 100vw, 50vw" /&gt;
      &lt;h1&gt;{p.name}&lt;/h1&gt;
      &lt;p&gt;{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(p.price)}&lt;/p&gt;
      &lt;AddToCart product={{ id: p.id, name: p.name, price: p.price }} /&gt;
      &lt;script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/&lt;/g, '\\u003c') }} /&gt;
    &lt;/main&gt;
  );
}</code></pre>
      <p>Notes: <code>notFound()</code> renders the 404 page with a real 404 status. The JSON-LD is safe because we escape <code>&lt;</code>. In the <code>AddToCart</code> prop we pass only what the client needs (never the whole database row).</p>` },
    { h: 'Cart: client state', p: `
      <p>The cart is interactive and per user, so it is client state. <b>Zustand</b> with the <code>persist</code> middleware stores it in <code>localStorage</code>; the header badge subscribes only to the count.</p>
<pre><code>// lib/cart-store.ts
'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type Line = { id: string; name: string; price: number; qty: number };
type CartState = {
  lines: Line[];
  add: (p: Omit&lt;Line, 'qty'&gt;) =&gt; void;
  setQty: (id: string, qty: number) =&gt; void;
  clear: () =&gt; void;
};

export const useCart = create&lt;CartState&gt;()(persist((set) =&gt; ({
  lines: [],
  add: (p) =&gt; set(s =&gt; {
    const hit = s.lines.find(l =&gt; l.id === p.id);
    return { lines: hit ? s.lines.map(l =&gt; (l.id === p.id ? { ...l, qty: l.qty + 1 } : l)) : [...s.lines, { ...p, qty: 1 }] };
  }),
  setQty: (id, qty) =&gt; set(s =&gt; ({ lines: qty &lt;= 0 ? s.lines.filter(l =&gt; l.id !== id) : s.lines.map(l =&gt; (l.id === id ? { ...l, qty } : l)) })),
  clear: () =&gt; set({ lines: [] }),
}), { name: 'cart-v1' }));

// components/CartBadge.tsx
'use client';
export function CartBadge() {
  const count = useCart(s =&gt; s.lines.reduce((n, l) =&gt; n + l.qty, 0));   // selector: re-render only when count changes
  const [mounted, setMounted] = useState(false);
  useEffect(() =&gt; setMounted(true), []);       // localStorage is not on the server: avoid hydration mismatch
  return &lt;a href="/cart" aria-label={'Cart, ' + (mounted ? count : 0) + ' items'}&gt;🛒 {mounted ? count : 0}&lt;/a&gt;;
}</code></pre>
      <p><b>Rules:</b> prices in the cart are for display only. The server recomputes totals from its own catalogue at checkout. For logged-in users, sync the cart to the server (so it follows them across devices) and merge on login. Use <code>useOptimistic</code> or the pattern in the playground for instant "added" feedback while the server confirms stock.</p>` },
    { h: 'Checkout with a Server Action', p: `
      <p>The form posts to a Server Action. The action is a public endpoint, so it <b>authenticates, validates, recomputes and creates the order itself</b>.</p>
<pre><code>// app/checkout/actions.ts
'use server';
import { z } from 'zod';
import { redirect } from 'next/navigation';
import { revalidateTag } from 'next/cache';

const Schema = z.object({
  name: z.string().min(2), phone: z.string().regex(/^[6-9]\\d{9}$/, 'Enter a 10-digit mobile number'),
  pincode: z.string().regex(/^\\d{6}$/), address: z.string().min(8),
  lines: z.string(),                                     // JSON of [{ id, qty }] from a hidden field
});
export type State = { errors?: Record&lt;string, string[]&gt;; message?: string };

export async function placeOrder(_prev: State, form: FormData): Promise&lt;State&gt; {
  const parsed = Schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };
  const items = z.array(z.object({ id: z.string(), qty: z.number().int().min(1).max(10) })).parse(JSON.parse(parsed.data.lines));

  const products = await getProductsByIds(items.map(i =&gt; i.id));          // 1. prices from OUR database
  const total = items.reduce((sum, i) =&gt; sum + products[i.id].price * i.qty, 0);
  const stockOk = await reserveStock(items);                               // 2. atomic reservation
  if (!stockOk) return { message: 'Some items just went out of stock. Please review your cart.' };

  const order = await createOrder({ ...parsed.data, items, total, status: 'pending_payment' });
  const session = await createPaymentSession({ orderId: order.id, amount: total, currency: 'INR' }); // 3. gateway
  revalidateTag('stock');
  redirect(session.url);                                                   // 4. hosted payment page
}

// app/checkout/CheckoutForm.tsx
'use client';
const [state, action, pending] = useActionState(placeOrder, {});
// &lt;form action={action}&gt; ... &lt;button disabled={pending}&gt;Pay now&lt;/button&gt; ... {state.errors?.phone}</code></pre>
      <p>Note <code>redirect()</code> works by throwing, so do not wrap it in <code>try/catch</code>. Use an idempotency key (the order id) when calling the gateway so a double click does not create two payments.</p>` },
    { h: 'Caching and revalidation', p: `
      <p>Think in three layers: <b>data cache</b> (results of <code>fetch</code> or cached functions), <b>full-route cache</b> (pre-rendered HTML/RSC payload of static pages) and the <b>CDN/browser cache</b>.</p>
      <ul>
        <li><b>Time-based (ISR):</b> <code>fetch(url, { next: { revalidate: 3600 } })</code> or <code>export const revalidate = 3600</code>. After the time passes, the next visitor still gets the cached page while a fresh one is built in the background (stale-while-revalidate).</li>
        <li><b>On-demand:</b> tag the fetches (<code>tags: ['products']</code>) and call <code>revalidateTag('products')</code> or <code>revalidatePath('/products/kettle')</code> from a webhook that your CMS or admin calls when a product changes, or from a Server Action after an update.</li>
        <li><b>Per-user pages</b> (cart, account, order history) read cookies or headers, which makes them dynamic; do not cache them in shared caches.</li>
        <li><b>Stock and price:</b> show cached values for speed, but <b>re-check at add-to-cart and checkout</b> on the server.</li>
        <li><b>Version differences:</b> in Next.js 15 <code>fetch</code> is not cached by default and you opt in; Next.js 16 adds <b>Cache Components</b> (the <code>'use cache'</code> directive with <code>cacheLife</code> and <code>cacheTag</code>) as the newer model, and the exact <code>revalidateTag</code> signature changed. Check the docs for the version you install.</li>
        <li><b>Multiple instances:</b> each server has its own cache by default. For a fleet, configure a shared cache handler (for example Redis) or rely on a CDN in front plus on-demand revalidation.</li>
      </ul>` },
    { h: 'SEO and images', p: `
      <ul>
        <li><b>Metadata:</b> <code>generateMetadata</code> per page (title, description, canonical, Open Graph). Unique titles beat keyword stuffing.</li>
        <li><b>Crawlability:</b> <code>app/sitemap.ts</code> (all product URLs, lastModified) and <code>app/robots.ts</code>. Use clean slugs (<code>/products/steel-kettle-1-5l</code>), real 404s for missing products and 301 redirects for renamed ones. Paginated and filtered lists get canonical tags to avoid duplicate-content penalties.</li>
        <li><b>Structured data:</b> JSON-LD <code>Product</code>, <code>Offer</code>, <code>AggregateRating</code> and <code>BreadcrumbList</code>, which enable rich results.</li>
        <li><b>Images:</b> <code>next/image</code> resizes, converts to WebP/AVIF, lazy-loads and prevents layout shift. Set <code>sizes</code> accurately (otherwise phones download desktop images), add <code>priority</code> only to the hero/LCP image, write real <code>alt</code> text, and allow the CDN host in <code>images.remotePatterns</code>.</li>
        <li><b>Fonts:</b> <code>next/font</code> self-hosts fonts and removes the external request; subset for the scripts you need.</li>
        <li><b>Core Web Vitals targets:</b> LCP under 2.5 s, INP under 200 ms, CLS under 0.1, measured on real phones (field data) as well as Lighthouse.</li>
        <li><b>Internationalisation:</b> <code>lang="en-IN"</code>, prices with <code>Intl.NumberFormat('en-IN')</code>; add Hindi with a library such as next-intl if needed.</li>
      </ul>` },
    { h: 'Payments: how the integration really works', p: `
      <p>Use a payment gateway\'s <b>hosted checkout</b> or SDK (Indian options include UPI-capable gateways such as Razorpay or PayU; globally Stripe or Adyen). You never touch card numbers, which keeps your <b>PCI DSS</b> scope small. The flow is always:</p>
      <ol>
        <li><b>Create the order on your server</b> with the total you calculated, status <code>pending_payment</code>.</li>
        <li><b>Ask the gateway to create a payment session/order</b> (server to server, with your secret key and an idempotency key). You get a session id or URL.</li>
        <li><b>Send the customer to pay</b> (redirect to the hosted page, or open the gateway\'s checkout widget with the public key and session id).</li>
        <li><b>The gateway calls your webhook</b> (<code>POST /api/webhooks/payment</code>) with the result and a <b>signature</b>. Verify the signature using the raw request body and your webhook secret. Then mark the order <code>paid</code>, release the cart, and send the confirmation. This step must be <b>idempotent</b> (the gateway retries).</li>
        <li><b>The return page</b> only <i>reads</i> the order status from your database and shows "paid", "pending" or "failed". It never decides payment on its own from query-string flags.</li>
      </ol>
<pre><code>// app/api/webhooks/payment/route.ts
import crypto from 'node:crypto';
export async function POST(req: Request) {
  const raw = await req.text();                                  // raw body is needed for the signature
  const sig = req.headers.get('x-signature') ?? '';
  const expected = crypto.createHmac('sha256', process.env.PAYMENT_WEBHOOK_SECRET!).update(raw).digest('hex');
  const ok = sig.length === expected.length &amp;&amp; crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ok) return new Response('invalid signature', { status: 400 });

  const event = JSON.parse(raw);
  await markOrderPaidOnce(event.orderId, event.paymentId);       // upsert keyed by paymentId: safe on retries
  return new Response('ok');                                      // respond fast, do slow work in a queue
}</code></pre>
      <p>The exact header names and signature scheme differ per gateway; follow its documentation. Also handle <b>abandoned payments</b> (a scheduled job cancels unpaid orders after N minutes and releases stock), <b>refunds</b> and <b>reconciliation</b> against the gateway\'s settlement reports.</p>` },
    { h: 'Deployment', p: `
      <ul>
        <li><b>Vercel:</b> simplest for Next.js (ISR, image optimisation, previews). Watch usage-based costs for images and function time.</li>
        <li><b>Azure Container Apps (or App Service):</b> build the <code>standalone</code> output into a container, push to Azure Container Registry, run with <code>minReplicas: 1</code> to avoid cold starts on a shop, scale on HTTP concurrency. Put <b>Azure Front Door</b> or a CDN in front to cache static assets and images; secrets in Key Vault references; managed identity to the database.</li>
        <li><b>Image optimisation</b> uses CPU on your server: with self-hosting, cache aggressively, set <code>minimumCacheTTL</code>, or use a CDN/image service.</li>
        <li><b>Multi-instance ISR:</b> use a shared cache handler or accept short per-instance staleness; call <code>revalidateTag</code> from a webhook that reaches all instances (or use a shared handler).</li>
        <li><b>Environments:</b> staging with the gateway\'s test mode, production with live keys; feature flags for risky checkout changes; synthetic checks that load the home page and a product page every minute.</li>
        <li><b>Observability:</b> log order id and payment id on every step, alert on webhook failures and payment-success rate drops, track Web Vitals per route.</li>
      </ul>` },
  ],
  terms: [
    ['Server Component', 'A component rendered only on the server; it can read databases and secrets, and sends no JavaScript for itself to the browser.'],
    ['Client Component', 'A component marked <code>\'use client\'</code> that runs in the browser for interactivity (cart button, gallery).'],
    ['ISR', 'Incremental Static Regeneration: serve a cached static page and rebuild it in the background after a time or on demand.'],
    ['generateStaticParams', 'Next.js function that lists dynamic route params (such as product slugs) to pre-render at build time.'],
    ['revalidateTag / revalidatePath', 'Next.js functions that mark cached data or pages stale so they are rebuilt on the next request.'],
    ['Server Action', 'A server function (<code>\'use server\'</code>) callable from a form or event; effectively a public POST endpoint.'],
    ['useActionState', 'React 19 hook that connects a form to an action and returns state, the action and a pending flag.'],
    ['JSON-LD', 'Structured data in a script tag that describes the product, price and availability to search engines.'],
    ['LCP', 'Largest Contentful Paint: when the biggest visible element (often the product image) is drawn. Target under 2.5 s.'],
    ['Hosted checkout', 'A payment page run by the gateway; card data never touches your servers.'],
    ['Webhook', 'A server-to-server HTTP call from the gateway to your endpoint, announcing payment results.'],
    ['Idempotency', 'Doing the same operation twice has the same effect as once; essential for payment webhooks and retries.'],
    ['PCI DSS', 'Security standard for handling card data; hosted checkout greatly reduces your scope.'],
    ['Standalone output', 'Next.js build output that includes a minimal server for Docker deployments.'],
    ['Canonical URL', 'The preferred URL of a page, declared so search engines do not treat variants as duplicates.'],
  ],
  links: [
    ['Next.js docs: App Router', 'https://nextjs.org/docs/app'],
    ['Next.js: Caching and revalidating', 'https://nextjs.org/docs/app/getting-started/caching-and-revalidating'],
    ['Next.js: Metadata and OG images', 'https://nextjs.org/docs/app/getting-started/metadata-and-og-images'],
    ['Next.js: Image component', 'https://nextjs.org/docs/app/api-reference/components/image'],
    ['React: useActionState', 'https://react.dev/reference/react/useActionState'],
    ['Schema.org Product', 'https://schema.org/Product'],
    ['Zustand', 'https://zustand.docs.pmnd.rs/'],
    ['web.dev: Core Web Vitals', 'https://web.dev/articles/vitals'],
    ['Azure Container Apps', 'https://learn.microsoft.com/azure/container-apps/overview'],
  ],

  arch: [
    {
      id: 'shop', title: 'Storefront: browsing path and checkout path', vb: [360, 520],
      desc: 'Shoppers (left) mostly get cached pages from the CDN; a few misses render on the Next.js server, which reads the catalogue. Buyers (right) submit checkout to a Server Action, which creates an order and a payment session with the gateway.',
      normal: 'Normal day: most page views are CDN hits, orders flow through the payment gateway into the orders database.',
      zones: [{ label: 'Browsing', x: 4, y: 76, w: 196, h: 280, tone: 'net' }, { label: 'Checkout', x: 214, y: 76, w: 142, h: 340, tone: 'sec' }],
      nodes: [
        { id: 'shopper', label: 'Shopper', sub: 'browsing', icon: '🛒', x: 100, y: 38, kind: 'source', rate: 1.5,
          info: { what: 'A visitor on a phone viewing home, category and product pages.' } },
        { id: 'buyer', label: 'Buyer', sub: 'pays', icon: '💳', x: 285, y: 38, kind: 'source', rate: 0.4,
          info: { what: 'A shopper who pressed "Pay now". About 2–4% of visits.' } },
        { id: 'cdn', label: 'CDN', sub: 'edge cache', icon: '🌐', x: 100, y: 118, conc: 14, cap: 24,
          info: { what: 'Serves pre-rendered pages and images from the nearest city.', how: ['HTML revalidated via ISR', 'Images cached for long periods'], breaks: ['Caching personalised pages by mistake'] } },
        { id: 'hit', label: 'Cached page', sub: 'static HTML', icon: '📄', x: 52, y: 206, w: 92, kind: 'store', conc: 14, cap: 30,
          info: { what: 'The page came straight from the edge: fast and cheap.' } },
        { id: 'next', label: 'Next server', sub: 'RSC render', icon: '⚛️', x: 152, y: 206, w: 92, retries: 1, retryDelay: 0.8, conc: 6, cap: 9,
          info: { what: 'Renders product pages on a cache miss (or revalidation) as Server Components and stores the result.', how: ['Reads the catalogue with tagged fetch', 'Streams the page with Suspense boundaries'], breaks: ['Every request dynamic by accident (cookies read in layout)'] } },
        { id: 'cat', label: 'Catalog API', sub: 'products, stock', icon: '📚', x: 152, y: 300, w: 92, kind: 'ext', conc: 6, cap: 8,
          info: { what: 'Product data service or CMS.' } },
        { id: 'action', label: 'Server Action', sub: 'placeOrder()', icon: '⚙️', x: 285, y: 118, w: 100, conc: 6, cap: 10,
          info: { what: 'Validates input, recomputes prices from the database, reserves stock, creates the order.', breaks: ['Trusting the price sent by the browser'] } },
        { id: 'pay', label: 'Payment gateway', sub: 'hosted checkout', icon: '🏦', x: 285, y: 206, w: 100, kind: 'ext', retries: 2, retryDelay: 0.8, conc: 5, cap: 6,
          info: { what: 'Creates a payment session; handles UPI, cards and netbanking; later calls your webhook.', cost: 'Per-transaction fee (a percentage plus a fixed amount; varies by method).', breaks: ['Gateway outage or slow response at peak'] } },
        { id: 'orders', label: 'Orders DB', sub: 'paid via webhook', icon: '🗄️', x: 285, y: 300, w: 100, kind: 'store', conc: 8, cap: 14,
          info: { what: 'Orders move pending_payment to paid when the signed webhook arrives.' } },
        { id: 'pf', label: 'Payment failed', sub: 'retry screen', icon: '⚠️', x: 285, y: 390, w: 100, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'The customer sees a clear message and can retry; stock reservation is released later by a job.' } },
      ],
      links: [
        { from: 'shopper', to: 'cdn' },
        { from: 'cdn', to: 'hit', w: 5, label: 'hit' },
        { from: 'cdn', to: 'next', w: 1, label: 'miss', at: 0.5 },
        { from: 'next', to: 'cat', sync: true },
        { from: 'buyer', to: 'action', label: 'POST' },
        { from: 'action', to: 'pay', sync: true, label: 'create session' },
        { from: 'pay', to: 'orders', label: 'webhook: paid' },
        { from: 'action', to: 'pf', fail: true, label: 'gateway error', via: [[352, 118], [352, 390]] },
      ],
      scenarios: [
        { id: 'catdown', label: 'Catalog API down', down: ['cat'], desc: '<b>The catalogue service fails.</b> Cached pages (most views) are unaffected. Only misses and revalidations fail; Next.js keeps serving the last good page for revalidations (stale-if-error behaviour), which is why ISR is resilient.' },
        { id: 'gwdown', label: 'Gateway down', down: ['pay'], desc: '<b>The payment gateway is down.</b> The action retries (amber), then shows the "payment failed, try again" screen (red). Browsing is unaffected. Show a banner and offer cash-on-delivery or retry later.' },
        { id: 'gwslow', label: 'Gateway slow', slow: { pay: 0.2 }, desc: '<b>The gateway is slow at peak.</b> Checkout requests queue and customers wait. Show a spinner, disable the button to prevent double submits, and set a timeout.' },
        { id: 'sale', label: 'Sale ×6', load: 6, desc: '<b>Festival sale.</b> CDN hits scale easily. The server and gateway are the limits: pre-render top products, warm caches, scale replicas ahead of time and queue webhook work.' },
      ],
    },
  ],

  flows: [
    {
      title: 'From "Pay now" to a paid order', diagram: 'shop',
      steps: [
        { t: 'The form posts to the Server Action', links: ['buyer>action'], d: '<p>The browser sends the form (address, phone, a hidden JSON of cart ids and quantities). Next.js routes it to <code>placeOrder</code> with a POST and checks the <code>Origin</code> header.</p>' },
        { t: 'Validate, then recompute everything', nodes: ['action'], d: '<p>Zod validates fields. The action loads the products by id from the database, calculates the total itself and reserves stock atomically. Cart prices from the browser are ignored.</p>', warn: 'If the action reads the price from the request, anyone can buy a laptop for ₹1.' },
        { t: 'Create the order and payment session', links: ['action>pay'], d: '<p>An order row is created as <code>pending_payment</code>. The action calls the gateway server to server (secret key, idempotency key = order id) and receives a hosted-checkout URL.</p>' },
        { t: 'Customer pays on the gateway page', nodes: ['pay'], d: '<p>The user is redirected. UPI app, card or netbanking happens entirely at the gateway.</p>' },
        { t: 'Signed webhook marks the order paid', links: ['pay>orders'], d: '<p>The gateway POSTs the result to <code>/api/webhooks/payment</code>. You verify the HMAC signature on the raw body, then idempotently set <code>paid</code> keyed by payment id, and enqueue the confirmation email.</p>', tip: 'Respond quickly with 200; do slow work (email, invoice PDF, ERP sync) from a queue.' },
        { t: 'The success page reads the truth', nodes: ['orders'], d: '<p>The customer returns to <code>/orders/123</code>, a dynamic page that reads the status from your database. If the webhook has not arrived yet, show "confirming payment" and poll for a few seconds.</p>' },
        { t: 'Failure path', links: ['action>pf'], d: '<p>If the gateway call fails, the action returns a friendly error state; the stock reservation expires; a scheduled job cancels abandoned orders.</p>' },
      ],
    },
    {
      title: 'A product page request', diagram: 'shop',
      steps: [
        { t: 'The request reaches the nearest CDN edge', links: ['shopper>cdn'], d: '<p>DNS points to the CDN. TLS terminates at the edge close to the user.</p>' },
        { t: 'Hit: pre-rendered HTML', links: ['cdn>hit'], d: '<p>Most requests are answered from cache in tens of milliseconds. The HTML already contains the product, price, metadata and JSON-LD.</p>' },
        { t: 'Miss or stale: the server renders', links: ['cdn>next'], d: '<p>Next.js renders the Server Component tree. Suspense boundaries let the shell stream first while slower parts (reviews, recommendations) arrive later.</p>' },
        { t: 'Data from the catalogue', links: ['next>cat'], d: '<p>The tagged <code>fetch</code> reads the product; the result is stored in the data cache for an hour or until <code>revalidateTag(\'product:slug\')</code> is called by the admin or CMS webhook.</p>' },
        { t: 'Hydrate only the islands', nodes: ['next'], d: '<p>The browser downloads JavaScript only for Client Components (add-to-cart, gallery). Everything else stays plain HTML, so the page is interactive quickly.</p>' },
      ],
    },
  ],

  playground: [
    {
      title: 'Cart with a reducer and rupee formatting',
      desc: 'A cart built with <code>useReducer</code> and context-free props: add, change quantity, remove, with totals formatted for India using <code>Intl.NumberFormat(\'en-IN\')</code>. The real app does the same with Zustand and recomputes totals on the server.',
      try: ['Add items and watch the badge and total update.', 'Reduce a quantity to 0 and see the line removed.', 'Add a free-shipping rule above ₹5,000.', 'Persist the cart to localStorage in an effect.'],
      code: `const { useReducer } = React;

const PRODUCTS = [
  { id: 'k1', name: 'Steel kettle 1.5 L', price: 1499 },
  { id: 'l1', name: 'Study lamp', price: 2299 },
  { id: 'm1', name: 'Yoga mat', price: 899 },
];
const inr = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

function reducer(lines, a) {
  switch (a.type) {
    case 'add': {
      const hit = lines.find(l => l.id === a.p.id);
      return hit ? lines.map(l => (l.id === a.p.id ? { ...l, qty: l.qty + 1 } : l)) : [...lines, { ...a.p, qty: 1 }];
    }
    case 'qty': return lines.map(l => (l.id === a.id ? { ...l, qty: a.qty } : l)).filter(l => l.qty > 0);
    default: return lines;
  }
}

function App() {
  const [lines, dispatch] = useReducer(reducer, []);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.qty * l.price, 0);
  return (
    <div style={{ fontFamily: 'sans-serif', fontSize: 14 }}>
      <div>{PRODUCTS.map(p => (
        <button key={p.id} onClick={() => dispatch({ type: 'add', p })} style={{ margin: 3 }}>
          + {p.name} ({inr(p.price)})
        </button>))}</div>
      <h3>🛒 Cart ({count})</h3>
      {lines.length === 0 && <p>Your cart is empty.</p>}
      {lines.map(l => (
        <div key={l.id}>{l.name} ×{' '}
          <button aria-label={'Decrease ' + l.name} onClick={() => dispatch({ type: 'qty', id: l.id, qty: l.qty - 1 })}>−</button>
          {' '}{l.qty}{' '}
          <button aria-label={'Increase ' + l.name} onClick={() => dispatch({ type: 'qty', id: l.id, qty: l.qty + 1 })}>+</button>
          {' '}= {inr(l.qty * l.price)}</div>))}
      <p><b>Total: {inr(total)}</b></p>
    </div>
  );
}`,
    },
    {
      title: 'Optimistic add-to-cart with rollback',
      desc: 'The count updates immediately; a fake server confirms after a delay and sometimes says "out of stock", in which case the UI rolls back and shows a message. React 19 wraps this pattern in <code>useOptimistic</code>.',
      try: ['Click Add several times: the count jumps instantly.', 'When the server rejects, the count returns to the real value.', 'Make the failure rate 0 or 100%.', 'Disable the button while a request is in flight and compare the feel.'],
      code: `const { useState, useRef } = React;

const serverAdd = () => new Promise((resolve, reject) =>
  setTimeout(() => (Math.random() < 0.3 ? reject(new Error('Out of stock')) : resolve()), 900));

function App() {
  const [confirmed, setConfirmed] = useState(0);
  const [pending, setPending] = useState(0);
  const [msg, setMsg] = useState('');
  const shown = confirmed + pending;

  async function add() {
    setMsg('');
    setPending(p => p + 1);
    try {
      await serverAdd();
      setConfirmed(c => c + 1);
    } catch (e) {
      setMsg('⚠ ' + e.message + ' — item removed from cart');
    } finally {
      setPending(p => p - 1);
    }
  }
  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      <button onClick={add}>Add kettle to cart</button>
      <p>🛒 Items in cart: <b>{shown}</b> {pending > 0 && <i style={{ color: '#888' }}>(confirming {pending}…)</i>}</p>
      <p role="status" style={{ color: '#b00020', minHeight: 20 }}>{msg}</p>
    </div>
  );
}`,
    },
    {
      title: 'Product search that stays responsive',
      desc: 'Filtering 5,000 products as you type, using <code>useDeferredValue</code> so typing stays instant while the heavy list updates a moment later. The dimmed list shows the deferred state.',
      try: ['Type quickly: the input never lags.', 'Replace useDeferredValue(query) with query and compare the typing feel.', 'Add a price filter that also uses a deferred value.', 'Show a "no results" message.'],
      code: `const { useState, useDeferredValue, useMemo, memo } = React;

const NAMES = ['Kettle', 'Lamp', 'Mat', 'Bottle', 'Chair', 'Desk', 'Pillow', 'Curtain'];
const PRODUCTS = Array.from({ length: 5000 }, (_, i) => ({ id: i, name: NAMES[i % 8] + ' ' + (1000 + i) }));

const List = memo(function List({ query }) {
  const items = useMemo(() => {
    const q = query.toLowerCase();
    let n = 0;
    const out = PRODUCTS.filter(p => p.name.toLowerCase().includes(q));
    while (n < 30000) n++;            // pretend each filter pass is slow
    return out.slice(0, 60);
  }, [query]);
  return <ul style={{ margin: 0, paddingLeft: 18 }}>{items.map(p => <li key={p.id}>{p.name}</li>)}</ul>;
});

function App() {
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  return (
    <div style={{ fontFamily: 'sans-serif', fontSize: 14 }}>
      <input placeholder="Search products…" value={query} onChange={e => setQuery(e.target.value)} />
      <p>Showing results for: <b>{deferred || '(all)'}</b>{query !== deferred && ' …updating'}</p>
      <div style={{ opacity: query !== deferred ? 0.5 : 1 }}><List query={deferred} /></div>
    </div>
  );
}`,
    },
  ],

  options: {
    intro: 'How should each kind of page be rendered? The right answer differs <b>per page</b> in a shop.',
    cols: ['', 'Static (SSG)', 'ISR (static + revalidate)', 'Dynamic SSR', 'Client-side (CSR)', 'Streaming RSC (Suspense / PPR)'],
    rows: [
      ['Speed (TTFB)', 'Fastest (CDN)', 'Fastest (CDN, background refresh)', 'Slower (server work each request)', 'Fast HTML, slow content', 'Fast shell, content streams in'],
      ['SEO', 'Excellent', 'Excellent', 'Excellent', 'Weak (content after JS)', 'Excellent'],
      ['Freshness', 'Until next build', 'Minutes or on demand', 'Always fresh', 'Always fresh', 'Mixed per part'],
      ['Personalised', 'No', 'No', 'Yes', 'Yes', 'Yes (dynamic holes)'],
      ['Server cost', 'Lowest', 'Low', 'Highest', 'Low (API cost instead)', 'Medium'],
      ['Shop use', 'Policy pages, blog', 'Home, categories, products', 'Search, account, checkout', 'Cart widget, filters UI', 'Product page with live stock and reviews'],
    ],
    best: [
      { name: 'ISR', when: 'Catalogue pages: speed and SEO with data that changes every few minutes or on an admin action.' },
      { name: 'Dynamic SSR', when: 'Personal or always-fresh pages: account, orders, checkout, search.' },
      { name: 'Streaming RSC', when: 'A mostly static page with a few slow or personalised parts you do not want to block the shell.' },
      { name: 'CSR islands', when: 'Highly interactive widgets: cart drawer, gallery, filters.' },
    ],
  },
  decide: {
    title: 'How should this shop page be rendered?', start: 'q1',
    nodes: {
      q1: { q: 'Is the content different for each logged-in user (cart, account, orders)?', a: [['Yes', 'rDynamic'], ['No', 'q2']] },
      q2: { q: 'Does it need to rank in search engines?', a: [['No (behind a login or purely interactive)', 'rClient'], ['Yes', 'q3']] },
      q3: { q: 'Does the data change more than once a minute (live stock, flash-sale price)?', a: [['Yes', 'q4'], ['No', 'rISR']] },
      q4: { q: 'Can a cached shell load first, with the live part streamed in?', a: [['Yes', 'rStream'], ['No', 'rDynamic']] },
      rDynamic: { r: 'Dynamic SSR, no shared cache', why: 'Read cookies/session on the server and mark the response <code>no-store</code>.' },
      rClient: { r: 'Client Component or SPA route', why: 'Interactive and not indexed; fetch with TanStack Query or a Server Action.' },
      rISR: { r: 'Static + ISR with tag revalidation', why: 'Best speed and SEO; revalidate on admin changes.' },
      rStream: { r: 'Streaming Server Components', why: 'Static shell from cache; live stock/price inside Suspense.' },
    },
  },

  cost: {
    measure: { suffix: ' ms', per: ' to Largest Contentful Paint (4G phone)', unit: 'ms' },
    note: 'Rough model: about 0.8 ms per KB of image on a decent 4G link, about 3 ms per KB of JavaScript to download and run, plus fixed server and network times. Edit the unit costs from your own measurements.',
    tipsTitle: 'How to improve LCP',
    intro: 'Compare how the rendering choice changes the <b>time until the product image appears</b> (LCP).',
    inputs: [
      { id: 'img', label: 'Hero image size (after optimisation)', min: 20, max: 800, val: 120, unit: 'KB' },
      { id: 'js', label: 'JavaScript needed before content (gzipped)', min: 20, max: 600, val: 150, unit: 'KB' },
      { id: 'api', label: 'Catalogue API response time', min: 20, max: 1500, val: 250, unit: 'ms' },
      { id: 'ttfb', label: 'Network round trip to the nearest server / edge', min: 20, max: 400, val: 80, unit: 'ms' },
    ],
    plans: [
      { name: 'Client-rendered SPA', note: 'HTML shell, then JS, then API, then image', items: [
        { label: 'Static HTML shell (edge)', unit: 'ms', price: 1, qty: v => v.ttfb },
        { label: 'Download + run JavaScript', unit: 'KB', price: 3, qty: v => v.js },
        { label: 'Fetch product data', unit: 'ms', price: 1, qty: v => v.api + v.ttfb },
        { label: 'Download hero image', unit: 'KB', price: 0.8, qty: v => v.img },
      ] },
      { name: 'Server rendering on every request', note: 'HTML contains the image tag', items: [
        { label: 'Server render incl. data fetch + round trip', unit: 'ms', price: 1, qty: v => v.ttfb + v.api + 60 },
        { label: 'Download hero image', unit: 'KB', price: 0.8, qty: v => v.img },
      ] },
      { name: 'Static + ISR from the CDN', note: 'cached HTML, preloaded image', items: [
        { label: 'Cached HTML from the edge', unit: 'ms', price: 1, qty: v => v.ttfb },
        { label: 'Download hero image (priority, correct size)', unit: 'KB', price: 0.8, qty: v => v.img },
      ] },
    ],
    tips: [
      'LCP is usually the product image: serve AVIF/WebP at the displayed size, set <code>sizes</code>, and use <code>priority</code> on that one image.',
      'Cached HTML from the CDN beats any server render. Use ISR with on-demand revalidation for the catalogue.',
      'Client-rendered product pages wait for JS and an API call before the image can even start: avoid for SEO pages.',
      'Keep third-party scripts (chat, analytics, ads) out of the critical path with <code>next/script</code> and <code>afterInteractive</code> or lazy strategies.',
    ],
  },

  build: {
    intro: 'Build a small but realistic storefront slice with Next.js: a cached product page, a client cart, a Server Action checkout that recomputes prices, a payment webhook, SEO files and a container deployment.',
    arch: '<code>/products/[slug]</code> (RSC + ISR) → <code>AddToCart</code> island → <code>/checkout</code> (Server Action) → gateway → <code>/api/webhooks/payment</code> → orders table.',
    steps: [
      { t: 'Create the app', d: 'TypeScript, App Router, Tailwind, ESLint.',
        shell: 'npx create-next-app@latest fabrikam-shop --ts --app --eslint --tailwind --src-dir --import-alias "@/*"\ncd fabrikam-shop\nnpm install zustand zod\nnpm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @playwright/test' },
      { t: 'Product page with metadata and tagged caching', d: 'See the full code in the Read section; the key parts are shown here.',
        code: '// src/lib/catalog.ts\nimport { cache } from \'react\';\nexport const getProduct = cache(async (slug: string) => {\n  const res = await fetch(process.env.CATALOG_URL + \'/products/\' + slug, {\n    next: { revalidate: 3600, tags: [\'products\', \'product:\' + slug] },\n  });\n  if (res.status === 404) return null;\n  if (!res.ok) throw new Error(\'Catalog \' + res.status);\n  return res.json() as Promise<{ id: string; slug: string; name: string; price: number; summary: string; images: { url: string; alt: string }[]; inStock: boolean }>;\n});\n\n// src/app/products/[slug]/page.tsx  -> async Server Component using getProduct(), generateMetadata(), notFound()' },
      { t: 'Client cart island', d: 'Only this component ships JavaScript for cart behaviour.',
        code: '// src/components/AddToCart.tsx\n\'use client\';\nimport { useCart } from \'@/lib/cart-store\';\n\nexport function AddToCart({ product }: { product: { id: string; name: string; price: number } }) {\n  const add = useCart(s => s.add);\n  return <button className="btn" onClick={() => add(product)}>Add to cart</button>;\n}' },
      { t: 'Checkout action, with price recomputation', d: 'The action never reads a price from the form.',
        code: '// src/app/checkout/actions.ts\n\'use server\';\nimport { z } from \'zod\';\nimport { redirect } from \'next/navigation\';\n\nconst Items = z.array(z.object({ id: z.string(), qty: z.number().int().min(1).max(10) })).min(1);\n\nexport async function placeOrder(_prev: unknown, form: FormData) {\n  const items = Items.safeParse(JSON.parse(String(form.get(\'lines\') ?? \'[]\')));\n  if (!items.success) return { message: \'Your cart is empty or invalid.\' };\n  const prices = await getPrices(items.data.map(i => i.id));        // from OUR database\n  const total = items.data.reduce((s, i) => s + prices[i.id] * i.qty, 0);\n  const order = await createOrder({ items: items.data, total, status: \'pending_payment\' });\n  const session = await createPaymentSession({ orderId: order.id, amount: total, currency: \'INR\' });\n  redirect(session.url);\n}' },
      { t: 'SEO files', d: 'Sitemap and robots generated from the catalogue.',
        code: '// src/app/sitemap.ts\nimport type { MetadataRoute } from \'next\';\nexport default async function sitemap(): Promise<MetadataRoute.Sitemap> {\n  const slugs = await getAllSlugs();\n  return [\n    { url: \'https://shop.contoso.example/\', changeFrequency: \'daily\', priority: 1 },\n    ...slugs.map(s => ({ url: \'https://shop.contoso.example/products/\' + s, changeFrequency: \'daily\' as const })),\n  ];\n}\n\n// src/app/robots.ts\nimport type { MetadataRoute } from \'next\';\nexport default function robots(): MetadataRoute.Robots {\n  return { rules: { userAgent: \'*\', allow: \'/\', disallow: [\'/cart\', \'/checkout\', \'/account\'] }, sitemap: \'https://shop.contoso.example/sitemap.xml\' };\n}' },
      { t: 'Test the money rules', d: 'The most important tests are on the server logic.',
        test: '// src/lib/pricing.test.ts\nimport { describe, it, expect } from \'vitest\';\nimport { computeTotal } from \'./pricing\';\n\ndescribe(\'computeTotal\', () => {\n  it(\'ignores client-supplied prices\', () => {\n    const total = computeTotal([{ id: \'k1\', qty: 2 }], { k1: 1499 });\n    expect(total).toBe(2998);\n  });\n  it(\'rejects unknown products\', () => {\n    expect(() => computeTotal([{ id: \'zzz\', qty: 1 }], {})).toThrow();\n  });\n});' },
      { t: 'Container image and Azure deployment', d: 'Standalone output, a small image, Container Apps with at least one replica.',
        config: '// next.config.ts\nimport type { NextConfig } from \'next\';\nconst config: NextConfig = {\n  output: \'standalone\',\n  images: { remotePatterns: [{ protocol: \'https\', hostname: \'images.contoso.example\' }] },\n};\nexport default config;',
        cli: 'az acr create -g rg-shop-prod -n acrshopprod01 --sku Basic\naz acr build -r acrshopprod01 -t shop:1.0.0 .\naz containerapp env create -g rg-shop-prod -n cae-shop-prod -l centralindia\naz containerapp create -g rg-shop-prod -n ca-shop-web --environment cae-shop-prod \\\n  --image acrshopprod01.azurecr.io/shop:1.0.0 --target-port 3000 --ingress external \\\n  --registry-server acrshopprod01.azurecr.io --registry-identity system \\\n  --min-replicas 1 --max-replicas 10 --scale-rule-name http --scale-rule-type http --scale-rule-http-concurrency 50' },
    ],
    verify: [
      'View-source on a product page shows the title, price, JSON-LD and the hero image tag (server-rendered).',
      'Changing a price in the catalogue and calling <code>revalidateTag(\'products\')</code> updates the page without a redeploy.',
      'Editing the hidden "lines" field in DevTools to a cheaper price changes nothing: the server recomputes the total.',
      'Replaying the same webhook payload twice marks the order paid only once.',
      'Lighthouse on a throttled phone gives LCP under 2.5 s on the product page.',
    ],
  },

  pitfalls: [
    { t: 'Trusting the cart total from the browser', symptom: 'Orders appear with absurdly low totals.', cause: 'The Server Action read the price from the form or request body.', fix: 'Send only ids and quantities; compute prices from the database on the server.' },
    { t: 'Marking an order paid on the return page', symptom: 'Orders marked paid though the payment failed or was never made.', cause: 'The success URL or query string was treated as proof of payment.', fix: 'Only the signed webhook (or a server-side status query to the gateway) sets paid.' },
    { t: 'Non-idempotent webhook', symptom: 'Duplicate confirmation emails, double stock deduction.', cause: 'The gateway retried and the handler processed each delivery as new.', fix: 'Key updates on the payment id, use upserts or a unique constraint, and ignore repeats.' },
    { t: 'Whole site accidentally dynamic', symptom: 'Pages are slow and the server is busy though content rarely changes.', cause: 'Reading <code>cookies()</code> or <code>headers()</code> in the root layout, or <code>no-store</code> fetches.', fix: 'Move personal bits into Client Components or Suspense-wrapped components; keep layouts static.' },
    { t: 'Stale prices after an admin edit', symptom: 'The shop still shows the old price for an hour.', cause: 'Only time-based revalidation; no on-demand call.', fix: 'Tag fetches and call <code>revalidateTag</code> from the admin/CMS webhook; re-check price at checkout anyway.' },
    { t: 'Hydration mismatch on the cart badge', symptom: 'Console warns that the server HTML did not match the client.', cause: 'localStorage cart read during the first render.', fix: 'Render 0 first and read the persisted cart after mount (or use skipHydration and rehydrate).' },
    { t: 'Oversized or unsized product images', symptom: 'Poor LCP and layout shift on phones.', cause: 'Missing <code>sizes</code>, huge originals, no width/height, <code>priority</code> on every image.', fix: 'Correct <code>sizes</code>, optimised formats, explicit dimensions, priority only on the hero.' },
    { t: 'Leaking secrets to client components', symptom: 'Gateway secret or internal fields appear in the page payload.', cause: 'Passing whole objects as props to Client Components, or using NEXT_PUBLIC_ for a secret.', fix: 'Pass minimal DTOs; keep secrets in server-only modules; review what crosses the client boundary.' },
    { t: 'Cache not shared across instances', symptom: 'Different users see different versions of a page after revalidation.', cause: 'Each container has its own ISR cache.', fix: 'Shared cache handler, or CDN + on-demand revalidation that reaches all instances.' },
  ],

  checklist: [
    'Product and category pages are server-rendered with unique titles, descriptions, canonical URLs and JSON-LD.',
    'Catalogue fetches are tagged; admin/CMS changes call <code>revalidateTag</code>; price and stock are re-checked at checkout.',
    'Cart state is client-side with a minimal selector for the header badge; no hydration mismatch.',
    'Checkout Server Action authenticates (if needed), validates with Zod, recomputes totals and reserves stock.',
    'Payment is confirmed only by a verified, idempotent webhook; abandoned orders and stock reservations expire.',
    'Images use <code>next/image</code> with correct <code>sizes</code>; only the LCP image has <code>priority</code>.',
    'Sitemap, robots and structured data are generated; private pages are disallowed and <code>noindex</code>.',
    'Secrets live in server-only modules or Key Vault; only minimal DTOs reach Client Components.',
    'Deployment keeps at least one replica warm, uses a CDN, and has a shared or webhook-based revalidation plan.',
    'Monitoring: Web Vitals by route, webhook failure alerts, payment success rate, error tracking with order ids.',
  ],
  quiz: [
    { q: 'Which pages should be static or ISR in a shop?', a: ['Cart and account', 'Home, categories and product pages', 'Checkout only', 'None, shops must be dynamic'], c: 1, why: 'Catalogue pages are the same for everyone, need SEO and speed; cart and account are personal.' },
    { q: 'What should the Server Action receive from the cart?', a: ['Product ids and quantities', 'Ids with prices and a total', 'The whole cart object including prices', 'Only a total'], c: 0, why: 'Prices must come from the server\'s own data.' },
    { q: 'How does an order become "paid"?', a: ['When the customer lands on the success URL', 'When a signed webhook from the gateway is verified', 'When the browser says so', 'After 5 minutes'], c: 1, why: 'Only server-to-server, signature-verified confirmation is trustworthy.' },
    { q: 'What does revalidateTag(\'products\') do?', a: ['Deletes the database rows', 'Marks cached data with that tag stale so it is refetched', 'Restarts the server', 'Clears browser cookies'], c: 1, why: 'On-demand revalidation refreshes pages whose data carries that tag.' },
    { q: 'Which image gets the <code>priority</code> prop?', a: ['All images', 'The hero (LCP) image only', 'Only thumbnails', 'Images below the fold'], c: 1, why: 'Priority preloads the LCP image; applying it everywhere removes the benefit.' },
    { q: 'Why render a count of 0 first in a localStorage-backed cart badge?', a: ['To save memory', 'The server has no localStorage; matching the server HTML avoids hydration mismatch', 'Because zero is faster', 'React requires it'], c: 1, why: 'Client-only data differs from the server render, so read it after mount.' },
    { q: 'Why must the webhook handler be idempotent?', a: ['Gateways may deliver the same event more than once', 'To make it faster', 'To skip signature checks', 'Because Next.js requires it'], c: 0, why: 'Retries are normal; processing twice must not double-charge or double-ship.' },
  ],
  related: ['server-components', 'frameworks', 'forms', 'performance', 'security', 'deploy'],
});
