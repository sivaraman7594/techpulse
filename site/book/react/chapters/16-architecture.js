BOOK.add({
  id: 'architecture', part: 16, order: 1, icon: '🏛️', minutes: 40,
  title: 'Architecture for real React apps',
  tagline: 'Folder structure, where state lives, API layers, design systems, monorepos, micro-frontends, telemetry, flags and ADRs.',
  summary: 'Architecture is how you <b>arrange code so many people can change it safely for years</b>. React gives you components and hooks but no folder layout, no data layer and no rules. A good architecture answers three questions: <b>where does this code live</b>, <b>who may import whom</b>, and <b>where does this piece of state belong</b>.',
  analogy: 'Think of a large kitchen. A small home kitchen can keep everything in one drawer. A restaurant needs stations (grill, salad, pastry), a clear pass where plates are handed over, and rules such as "pastry never reaches into the grill\'s fridge". Feature folders are the stations, the public <code>index.ts</code> is the pass, and lint rules are the head chef.',
  points: [
    '<b>Organise by feature, not by file type</b> once the app has more than a handful of screens: <code>features/orders/</code> holds its components, hooks, API calls and tests together.',
    '<b>Dependencies flow one way:</b> <code>app → features → shared</code>. Features do not import each other\'s internals; shared code does not import features. Enforce it with lint.',
    '<b>Put every piece of state in the right home</b>: server data in a query cache, URL state in the router, form state in a form library, tiny UI state in <code>useState</code>.',
    '<b>Hide the network behind a service layer</b> (typed functions and query hooks), so components never build URLs or parse raw responses.',
    '<b>A design system</b> (tokens + accessible primitives + documented components) is what keeps ten teams looking like one product.',
    '<b>Monorepos help sharing; micro-frontends solve team independence, not code quality.</b> Reach for micro-frontends last.',
    '<b>Log and measure from day one</b> (error tracking, web vitals, feature flags). Write <b>ADRs</b> so decisions survive staff changes.',
  ],
  read: [
    { h: 'First principles: what makes architecture good', p: `
      <p>You cannot predict the future, but you can keep change cheap. Good front-end architecture has these properties:</p>
      <ul>
        <li><b>Locality:</b> to change "order cancellation" you open one folder, not twelve.</li>
        <li><b>Clear boundaries:</b> each module has a small public surface (what <code>index.ts</code> exports). Everything else is private.</li>
        <li><b>One-way dependencies:</b> no import cycles, no "utils" that import features.</li>
        <li><b>Replaceable edges:</b> the HTTP library, UI kit, router and state library are used through thin wrappers or conventions, so swapping one is a project, not a rewrite.</li>
        <li><b>Boring consistency:</b> the 50th feature looks like the 5th. New joiners can guess where things are.</li>
      </ul>
      <p class="note"><b>Do not over-build.</b> A 6-screen internal tool does not need layers, a monorepo and micro-frontends. Start simple, split when pain appears (slow builds, merge conflicts, unclear ownership), and write down why.</p>` },
    { h: 'Folder structures: by type vs by feature', p: `
      <p><b>By type</b> groups files by what they are. It is fine for small apps and tutorials, but a single feature is scattered across five folders, and every folder grows huge.</p>
<pre><code>src/
  components/   Button.tsx  OrderTable.tsx  CartIcon.tsx ...  (200 files)
  hooks/        useOrders.ts  useCart.ts ...
  services/     orders.ts  cart.ts ...
  pages/        OrdersPage.tsx  CartPage.tsx ...
  utils/ types/ store/</code></pre>
      <p><b>By feature</b> groups by business capability. Shared, feature-agnostic code is kept separate.</p>
<pre><code>src/
  app/                 providers, router, global styles, app shell
  features/
    orders/
      api/             orders.service.ts  orders.queries.ts  (query keys + hooks)
      components/      OrderTable.tsx  OrderFilters.tsx
      hooks/           useOrderFilters.ts
      routes/          OrdersPage.tsx  OrderDetailPage.tsx
      types.ts
      index.ts         // public API: export { OrdersPage } from './routes/OrdersPage'
    cart/ ...
    auth/ ...
  shared/
    ui/                Button, Dialog, DataTable (design-system primitives)
    lib/               http client, date helpers, logger, env
    hooks/             useDebounce, useMediaQuery</code></pre>
      <p><b>Feature-Sliced Design (FSD)</b> is a formal version with layers <code>app → pages → widgets → features → entities → shared</code>, where a layer may import only from layers below it. It is helpful for large teams that want strict rules; many teams use a lighter "app / features / shared" version.</p>
      <p><b>Rules that make it work:</b> a feature exposes only what is in its <code>index.ts</code>; features do not import each other\'s files (if two need the same thing, move it to <code>shared</code> or compose them in a page); colocate tests and styles with the code; start new code in the feature and promote to <code>shared</code> only on the <b>third</b> use.</p>` },
    { h: 'The state placement map', p: `
      <p>Most "state management" pain comes from keeping everything in one global store. Ask <b>what kind of state is this?</b></p>
      <table><tr><th>Kind of state</th><th>Home</th><th>Why</th></tr>
      <tr><td>Data from a server (lists, details)</td><td><b>TanStack Query</b> (SPA) or <b>Server Components</b> (framework)</td><td>Caching, refetching, loading and error states handled for you</td></tr>
      <tr><td>Filters, page, sort, selected tab, selected id</td><td><b>URL</b> (search params, route params)</td><td>Shareable, back button works, survives refresh</td></tr>
      <tr><td>Form fields and validation</td><td><b>React Hook Form</b> / <code>useActionState</code></td><td>Avoids a re-render per keystroke; built-in validation flow</td></tr>
      <tr><td>Open/closed, hover, input text in one component</td><td><code>useState</code> / <code>useReducer</code></td><td>Smallest scope wins</td></tr>
      <tr><td>Shared UI state across distant components (cart drawer, theme, current user)</td><td><b>Context</b> for rarely-changing values, <b>Zustand</b> / Redux Toolkit for frequently-changing</td><td>Subscribe only to the slice you need</td></tr>
      <tr><td>Derived values (totals, filtered lists)</td><td><b>Compute during render</b> (<code>useMemo</code> only if slow)</td><td>Never store what you can calculate; no sync bugs</td></tr>
      <tr><td>Preferences that persist</td><td>localStorage via Zustand persist, or a server profile</td><td>Survives sessions</td></tr></table>
      <p>If you put server data in Redux or Context, you will rebuild a worse query cache by hand (loading flags, invalidation, deduplication). Use the right tool and the global store becomes small.</p>` },
    { h: 'The API / service layer', p: `
      <p>Components should say <b>what</b> they need ("the orders for this filter"), not <b>how</b> to get it (URL, headers, JSON shape, retries). Create three small layers:</p>
      <ol>
        <li><b>HTTP client</b> (<code>shared/lib/http.ts</code>): base URL, auth header, JSON parsing, timeouts, error normalisation (turn non-2xx into a typed <code>ApiError</code>), request IDs.</li>
        <li><b>Service functions</b> per feature: <code>getOrders(filter)</code>, <code>cancelOrder(id)</code>. Return typed data, validated with Zod at the boundary if the API is not fully trusted.</li>
        <li><b>Query hooks</b> that call the services with TanStack Query, owning the <b>query keys</b> and invalidation.</li>
      </ol>
<pre><code>// shared/lib/http.ts
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export async function http&lt;T&gt;(path: string, init: RequestInit = {}): Promise&lt;T&gt; {
  const res = await fetch(import.meta.env.VITE_API_URL + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers },
    credentials: 'include',
  });
  if (!res.ok) throw new ApiError(res.status, await res.text());
  return res.status === 204 ? (undefined as T) : res.json();
}

// features/orders/api/orders.service.ts
export const getOrders = (f: OrderFilter) =&gt; http&lt;Order[]&gt;('/orders?' + new URLSearchParams(f as any));
export const cancelOrder = (id: string) =&gt; http&lt;void&gt;('/orders/' + id + '/cancel', { method: 'POST' });

// features/orders/api/orders.queries.ts
export const orderKeys = {
  all: ['orders'] as const,
  list: (f: OrderFilter) =&gt; [...orderKeys.all, 'list', f] as const,
};
export const useOrders = (f: OrderFilter) =&gt;
  useQuery({ queryKey: orderKeys.list(f), queryFn: () =&gt; getOrders(f), staleTime: 30_000 });
export function useCancelOrder() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: cancelOrder, onSuccess: () =&gt; qc.invalidateQueries({ queryKey: orderKeys.all }) });
}</code></pre>
      <p>Bonus: generate the typed client from your OpenAPI spec (for example with <code>openapi-typescript</code> or Orval) so front end and back end cannot drift apart. Passing the service through context (or module mocks / MSW) also makes tests easy.</p>` },
    { h: 'Design system and component library', p: `
      <p>A <b>design system</b> is more than a UI kit: it is <b>design tokens</b> (colours, spacing, type, radius as CSS variables), <b>primitives</b> (Button, Input, Dialog, built on accessible headless components), <b>patterns</b> (forms, tables, empty states), and <b>documentation</b> (usage, do/don\'t, accessibility notes).</p>
      <ul>
        <li><b>Start from something:</b> a library such as MUI, Chakra, Mantine or Ant Design, or <b>shadcn/ui</b> (you copy accessible Radix + Tailwind components into your repo and own them) or <b>React Aria</b> for a custom look.</li>
        <li><b>Tokens first.</b> Define <code>--color-primary</code>, <code>--space-2</code>, and so on once; theming and dark mode become variable swaps.</li>
        <li><b>Document in Storybook</b> (or Ladle): every component with its states (hover, disabled, error, loading, empty). It doubles as a visual-test and accessibility-test surface.</li>
        <li><b>Props API:</b> small, consistent, composable (<code>children</code>, slots) rather than 40 boolean flags. Forward <code>ref</code> and spread remaining props to the root element (in React 19, <code>ref</code> is a normal prop).</li>
        <li><b>Distribution:</b> start as <code>shared/ui</code> inside the app; move to a package in a monorepo (<code>packages/ui</code>) when a second app needs it; publish to a private npm registry only when teams are separate.</li>
        <li><b>Governance:</b> someone owns it, changes go through a small review, and breaking changes are versioned (Changesets help).</li>
      </ul>` },
    { h: 'Monorepos: pnpm workspaces, Turborepo, Nx', p: `
      <p>A <b>monorepo</b> keeps several apps and packages in one Git repository, so a shared change (a button prop) lands in one pull request, with one version of React.</p>
<pre><code>shop/
  apps/
    storefront/      (Next.js)
    admin/           (Vite + React Router)
  packages/
    ui/              design system
    api-client/      generated typed client
    config-eslint/   shared lint rules
    config-ts/       shared tsconfig
  pnpm-workspace.yaml
  turbo.json</code></pre>
      <table><tr><th>Tool</th><th>What it does</th><th>Pick when</th></tr>
      <tr><td><b>pnpm workspaces</b></td><td>Links local packages (<code>"@shop/ui": "workspace:*"</code>), one lock file, fast and disk-efficient installs</td><td>Always the base layer</td></tr>
      <tr><td><b>Turborepo</b></td><td>Task runner: runs <code>build</code>/<code>test</code>/<code>lint</code> in dependency order, caches outputs locally and remotely, skips unchanged work</td><td>Light, simple, JS-only monorepo; great default</td></tr>
      <tr><td><b>Nx</b></td><td>Task runner + project graph + generators, "affected" commands, module-boundary lint rules, plugins for many stacks</td><td>Large orgs wanting strong structure and code generation</td></tr></table>
      <p><b>Costs:</b> tooling to learn, CI that must run only what changed, and permissions (everyone sees everything). Use it when two or more apps share code, not for one app.</p>` },
    { h: 'Micro-frontends: use with care', p: `
      <p>A <b>micro-frontend</b> splits one web app into independently built and deployed pieces owned by different teams (catalog, cart, account), stitched together in the browser by a <b>shell</b>. The popular technique is <b>Module Federation</b> (webpack 5, Rspack, and a Vite plugin): a <i>remote</i> exposes modules at runtime from its own URL; the <i>host</i> imports them. React must be shared as a <b>singleton</b>, or you get two Reacts and broken hooks.</p>
      <table><tr><th>Pros</th><th>Cons</th></tr>
      <tr><td>Teams deploy independently, different release cadence</td><td>Runtime complexity: version skew, shared dependency rules, more network requests</td></tr>
      <tr><td>Smaller builds per team, incremental migration of a legacy app</td><td>Inconsistent UX unless a design system is strictly shared</td></tr>
      <tr><td>Failure isolation (one remote down, others fine) if you add fallbacks</td><td>Harder local development, testing across remotes, and debugging</td></tr>
      <tr><td>Technology freedom per team</td><td>Performance cost: duplicated libraries, waterfalls, more JS</td></tr></table>
      <p>Alternatives: <b>one app + clear feature boundaries + monorepo</b> (usually enough), route-level splitting with separate deployments behind a reverse proxy, or iframes for hard isolation. <b>Rule:</b> micro-frontends fix an <i>organisation</i> problem (too many teams blocked on one release train). If you have fewer than about 4 teams, you probably do not need them.</p>` },
    { h: 'Errors, logging and telemetry', p: `
      <p>You cannot fix what you cannot see. Plan four things:</p>
      <ul>
        <li><b>Error boundaries</b> at the app root and around each major widget/route, with a friendly fallback and a "retry" button. They catch render errors, not event-handler or async errors, so also handle those (<code>try/catch</code>, query <code>onError</code>) and listen to <code>window.onerror</code> / <code>unhandledrejection</code>. React 19 adds <code>onCaughtError</code> and <code>onUncaughtError</code> options to <code>createRoot</code> for central reporting.</li>
        <li><b>Error tracking:</b> <b>Sentry</b> (<code>@sentry/react</code>: <code>Sentry.init</code>, <code>Sentry.ErrorBoundary</code>, source-map upload) or <b>Azure Application Insights</b> (<code>@microsoft/applicationinsights-web</code>, with the React plugin). Upload source maps in CI so stack traces are readable.</li>
        <li><b>Performance:</b> Core Web Vitals via the <code>web-vitals</code> library or the SDK (LCP, INP, CLS), plus route-change timings and API timings.</li>
        <li><b>Context:</b> release version, user id (hashed or internal id, <b>no personal data</b>), route, feature flags, a correlation ID sent to the API in a header so front-end errors link to back-end traces.</li>
      </ul>
<pre><code>// main.tsx
createRoot(document.getElementById('root')!, {
  onUncaughtError: (error, info) =&gt; logger.error('uncaught', error, info.componentStack),
  onCaughtError: (error, info) =&gt; logger.warn('caught by boundary', error, info.componentStack),
}).render(&lt;App /&gt;);

// shared/lib/logger.ts: one place that talks to the vendor
export const logger = {
  error: (msg: string, err?: unknown, extra?: unknown) =&gt; { console.error(msg, err); Sentry.captureException(err, { extra: { msg, extra } }); },
  warn: (msg: string, err?: unknown) =&gt; Sentry.captureMessage(msg, 'warning'),
};</code></pre>
      <p>Sample sensibly (for example 10% of traces), scrub personal data, and respect consent rules in your market.</p>` },
    { h: 'Feature flags, scaling the team, and ADRs', p: `
      <p><b>Feature flags</b> let you ship code turned off, enable it for 5% of users or one customer, and switch it off instantly without a deploy. Options: a simple JSON from your API, <b>Azure App Configuration</b> feature management, <b>Unleash</b> / <b>GrowthBook</b> (open source), or hosted services such as LaunchDarkly. Wrap them in <b>one provider and one hook</b> (<code>useFlag('new-checkout')</code>) so the vendor can change. Rules: name flags clearly, give each an owner and an expiry date, and <b>delete the flag and the old code</b> after rollout; stale flags become permanent complexity.</p>
      <p><b>Scaling a codebase and a team:</b></p>
      <ul>
        <li><b>Ownership:</b> a <code>CODEOWNERS</code> file maps folders to teams so reviews go to the right people.</li>
        <li><b>Automated rules over wiki rules:</b> ESLint (<code>no-restricted-imports</code>, <code>eslint-plugin-boundaries</code>, or Nx module boundaries), TypeScript strict mode, a bundle-size check, and tests in CI. A rule a machine enforces never needs a review comment.</li>
        <li><b>Paved road:</b> a project template, generator or example feature that shows the standard way to do routing, data, forms, tests.</li>
        <li><b>Small, frequent merges:</b> trunk-based development with flags beats long-lived branches.</li>
        <li><b>Performance and dependency budgets</b> reviewed regularly; delete dead code.</li>
      </ul>
      <p><b>ADRs (Architecture Decision Records)</b> are short markdown files in <code>docs/adr/0007-use-tanstack-query.md</code>. Each records the <b>context</b>, the <b>decision</b>, the <b>alternatives considered</b> and the <b>consequences</b>. They answer "why on earth did we do this?" two years later and stop the same debate repeating. Keep each to one page and never edit an accepted ADR; supersede it with a new one.</p>
<pre><code># 0007 Use TanStack Query for server state
Status: accepted (2026-03-02)
Context: Redux slices hold API data; we hand-write loading flags and cache invalidation.
Decision: Server data lives in TanStack Query. Redux is kept only for UI state we still need.
Alternatives: RTK Query (fine, but team already knows TanStack), SWR (fewer features).
Consequences: Query keys are defined per feature; mutations must invalidate; devtools added.</code></pre>` },
  ],
  terms: [
    ['Feature folder', 'A folder that holds everything for one business capability: components, hooks, API calls, types and tests.'],
    ['Public API (of a module)', 'What a feature exports from its <code>index.ts</code>. Everything else is private and must not be imported from outside.'],
    ['Feature-Sliced Design', 'A layered folder convention (app, pages, widgets, features, entities, shared) where layers import only from layers below.'],
    ['Service layer', 'Plain functions that call the API and return typed data, so components never build requests.'],
    ['Query key', 'An array that identifies cached server data in TanStack Query, for example <code>[\'orders\', \'list\', filter]</code>.'],
    ['Design tokens', 'Named design values (colours, spacing, fonts) stored as variables so themes change in one place.'],
    ['Headless component', 'Behaviour and accessibility without styling (Radix, React Aria); you supply the look.'],
    ['Monorepo', 'One repository containing several apps and packages that can share code and be changed together.'],
    ['Turborepo / Nx', 'Monorepo task runners that order tasks by dependency and cache results so unchanged work is skipped.'],
    ['Micro-frontend', 'A part of the UI built and deployed independently by one team and composed with others in the browser.'],
    ['Module Federation', 'A bundler feature that lets one app load modules from another app\'s URL at runtime, sharing libraries such as React.'],
    ['Error boundary', 'A component that catches rendering errors in its subtree and shows a fallback UI.'],
    ['Feature flag', 'A runtime switch that turns a feature on or off, per user or percentage, without redeploying.'],
    ['ADR', 'Architecture Decision Record: a short document recording one decision, its context and consequences.'],
    ['CODEOWNERS', 'A file in the repository that assigns folders to people or teams who must review changes.'],
  ],
  links: [
    ['React: Thinking in React', 'https://react.dev/learn/thinking-in-react'],
    ['React: Choosing the state structure', 'https://react.dev/learn/choosing-the-state-structure'],
    ['TanStack Query: Query keys', 'https://tanstack.com/query/latest/docs/framework/react/guides/query-keys'],
    ['Feature-Sliced Design', 'https://feature-sliced.design/'],
    ['Turborepo docs', 'https://turbo.build/repo/docs'],
    ['Nx docs', 'https://nx.dev/getting-started/intro'],
    ['Module Federation', 'https://module-federation.io/'],
    ['Storybook for React', 'https://storybook.js.org/docs/get-started/frameworks/react-vite'],
    ['Sentry for React', 'https://docs.sentry.io/platforms/javascript/guides/react/'],
    ['Architecture Decision Records', 'https://adr.github.io/'],
  ],

  arch: [
    {
      id: 'layers', title: 'One request through the layers', vb: [360, 480],
      desc: 'A user action asks a component for data. The component calls a query hook; the <b>query cache</b> answers from memory when it can, and only goes through the <b>service layer</b> to the API on a miss. If the API keeps failing, the error lands in an <b>error boundary</b> that reports it.',
      normal: 'Normal day: most reads are served from the cache; a few go through the service layer to the API.',
      zones: [{ label: 'Browser', x: 8, y: 76, w: 344, h: 270, tone: 'net' }, { label: 'Backend', x: 8, y: 352, w: 344, h: 118, tone: 'ext' }],
      nodes: [
        { id: 'user', label: 'User action', sub: 'click, route change', icon: '👆', x: 180, y: 36, kind: 'source', rate: 1.4,
          info: { what: 'Anything that makes the UI need data: opening a page, changing a filter, pressing refresh.' } },
        { id: 'comp', label: 'Component', sub: 'feature UI', icon: '🧱', x: 180, y: 112, conc: 8, cap: 14,
          info: { what: 'Renders UI and calls a hook such as <code>useOrders(filter)</code>. Knows nothing about URLs or headers.', breaks: ['Components that call <code>fetch</code> directly: duplicated logic, no caching, hard to test'] } },
        { id: 'cache', label: 'Query cache', sub: 'TanStack Query', icon: '🧠', x: 180, y: 190, retries: 2, retryDelay: 0.8, conc: 8, cap: 14,
          info: { what: 'Stores server data by query key; deduplicates identical requests, refetches stale data, retries failures.', how: ['<code>staleTime</code> decides how long data is considered fresh', 'Default 3 retries with back-off for queries'], cost: 'Free; the saving is fewer API calls and faster screens.', breaks: ['Wrong query keys: stale or mixed-up data', 'Forgotten invalidation after a mutation'] } },
        { id: 'ui', label: 'Rendered UI', sub: 'from cache', icon: '🖥️', x: 70, y: 268, w: 96, kind: 'store', conc: 8, cap: 20,
          info: { what: 'Data shown instantly from cache while a background refresh may run (stale-while-revalidate).' } },
        { id: 'svc', label: 'Service layer', sub: 'typed functions', icon: '🔧', x: 240, y: 268, conc: 6, cap: 10,
          info: { what: 'Plain functions like <code>getOrders(filter)</code> that call the HTTP client and validate the response.', how: ['Adds auth header, base URL, request id', 'Turns non-2xx into <code>ApiError</code>'] } },
        { id: 'eb', label: 'Error boundary', sub: 'fallback + report', icon: '🛟', x: 70, y: 346, w: 96, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Shows a friendly fallback with a retry button and sends the error to Sentry or Application Insights with context.', breaks: ['No boundary: one failed widget blanks the whole page'] } },
        { id: 'api', label: 'REST API', sub: 'server', icon: '🔌', x: 240, y: 412, kind: 'ext', conc: 6, cap: 8,
          info: { what: 'The backend. The slowest and least predictable part of most screens.' } },
      ],
      links: [
        { from: 'user', to: 'comp' },
        { from: 'comp', to: 'cache', label: 'useOrders()' },
        { from: 'cache', to: 'ui', w: 3, label: 'hit' },
        { from: 'cache', to: 'svc', w: 1, label: 'miss', at: 0.4 },
        { from: 'svc', to: 'api', sync: true, label: 'HTTPS' },
        { from: 'cache', to: 'eb', fail: true, label: 'after retries', via: [[14, 190], [14, 346]] },
      ],
      scenarios: [
        { id: 'apidown', label: 'API down', down: ['api'], desc: '<b>The backend is down.</b> Cache hits still render (users see slightly stale data); misses fail, the cache retries twice (amber), then the <b>error boundary</b> (red) shows a fallback and reports the error.' },
        { id: 'slow', label: 'API slow', slow: { api: 0.2 }, desc: '<b>The API answers 5× slower.</b> Only cache misses wait; the layer keeps the rest of the UI snappy. Show skeletons and keep previous data visible while refetching.' },
        { id: 'spike', label: 'Users ×5', load: 5, desc: '<b>Traffic spike.</b> Deduplicated requests and cache hits protect the API: five components asking for the same key make one call.' },
      ],
    },
    {
      id: 'mfe', title: 'Micro-frontends behind a shell', vb: [360, 480],
      desc: 'A shell app loads three independently deployed remotes (catalog, cart, account), each calling its own API. When one remote fails to load, the shell shows a fallback and the others keep working.',
      normal: 'Normal day: the shell composes all three remotes.',
      zones: [{ label: 'Each team deploys its own remote', x: 8, y: 160, w: 344, h: 190, tone: 'sec' }],
      nodes: [
        { id: 'user', label: 'Visitor', sub: 'opens the site', icon: '🧑', x: 180, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'A browser loading the shell page.' } },
        { id: 'shell', label: 'Shell app', sub: 'host, router, auth', icon: '🏠', x: 180, y: 112, fanout: true, conc: 10, cap: 16,
          info: { what: 'Owns routing, layout, authentication and the shared design system. Loads remotes at runtime from their own URLs.', how: ['Wraps each remote in an error boundary + Suspense', 'Shares React as a singleton'], breaks: ['Version skew in shared libraries', 'A remote that is never wrapped in a boundary can break the whole page'] } },
        { id: 'cat', label: 'Catalog MFE', sub: 'team A', icon: '📚', x: 65, y: 215, w: 96, conc: 4, cap: 8,
          info: { what: 'Remote module exposed through Module Federation (<code>remoteEntry.js</code>).' } },
        { id: 'cart', label: 'Cart MFE', sub: 'team B', icon: '🛒', x: 180, y: 215, w: 96, conc: 4, cap: 8,
          info: { what: 'Remote module owned by another team; deployed on its own schedule.' } },
        { id: 'acc', label: 'Account MFE', sub: 'team C', icon: '👤', x: 295, y: 215, w: 96, conc: 4, cap: 8,
          info: { what: 'Another remote. Can use a different release cadence.' } },
        { id: 'a1', label: 'Catalog API', sub: 'team A', icon: '🔌', x: 65, y: 305, w: 96, kind: 'ext', conc: 4, cap: 8, info: { what: 'Backend for catalog.' } },
        { id: 'a2', label: 'Cart API', sub: 'team B', icon: '🔌', x: 180, y: 305, w: 96, kind: 'ext', conc: 4, cap: 8, info: { what: 'Backend for cart.' } },
        { id: 'a3', label: 'Account API', sub: 'team C', icon: '🔌', x: 295, y: 305, w: 96, kind: 'ext', conc: 4, cap: 8, info: { what: 'Backend for account.' } },
        { id: 'fb', label: 'Fallback UI', sub: '"cart unavailable"', icon: '🛟', x: 180, y: 410, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'What the shell shows when a remote fails to load: a message and retry, not a white page.' } },
      ],
      links: [
        { from: 'user', to: 'shell' },
        { from: 'shell', to: 'cat', label: 'load' },
        { from: 'shell', to: 'cart' },
        { from: 'shell', to: 'acc' },
        { from: 'cat', to: 'a1' }, { from: 'cart', to: 'a2' }, { from: 'acc', to: 'a3' },
        { from: 'shell', to: 'fb', fail: true, label: 'remote failed', via: [[340, 112], [340, 410]] },
      ],
      scenarios: [
        { id: 'cartdown', label: 'Cart remote down', down: ['cart'], desc: '<b>Team B\'s remote fails to load</b> (bad deploy, CDN error). The shell\'s boundary shows the fallback (red) while catalog and account continue. That isolation is the main benefit of this design.' },
        { id: 'slowcart', label: 'Cart remote slow', slow: { cart: 0.2 }, desc: '<b>The cart bundle loads slowly.</b> The page waits for it unless you use Suspense with a skeleton. Remote loading adds a network waterfall: measure it.' },
        { id: 'sale', label: 'Sale ×4', load: 4, desc: '<b>Traffic ×4.</b> The shell and each remote scale as static files on a CDN; the real limits are the three APIs.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A screen loads data through the layers', diagram: 'layers',
      steps: [
        { t: 'The component asks by intent', links: ['user>comp', 'comp>cache'], d: '<p>The page renders <code>const { data, isPending, error } = useOrders(filter)</code>. It does not know the URL or the HTTP library.</p>' },
        { t: 'The cache checks its key', nodes: ['cache'], d: '<p>The key <code>[\'orders\', \'list\', filter]</code> is looked up. If the data is <b>fresh</b> (inside <code>staleTime</code>) it is returned at once. If it is <b>stale</b>, it is returned <i>and</i> refetched in the background.</p>', tip: 'Set <code>staleTime</code> per data type; reference data can be minutes, live data seconds.' },
        { t: 'Cache hit: instant render', links: ['cache>ui'], d: '<p>Most renders end here, with no network.</p>' },
        { t: 'Cache miss: through the service layer', links: ['cache>svc', 'svc>api'], d: '<p>The query function <code>getOrders(filter)</code> builds the request through the shared HTTP client: base URL, auth, timeout, request id.</p>' },
        { t: 'Failure: retry, then boundary', links: ['cache>eb'], d: '<p>The cache retries with back-off. After the last failure the hook returns an error, or throws to the nearest <b>error boundary</b> (<code>throwOnError</code> or Suspense mode), which logs it and shows a fallback.</p>', warn: 'Do not swallow errors in the service layer. Normalise them and let the UI decide how to show them.' },
      ],
    },
    {
      title: 'A micro-frontend page load', diagram: 'mfe',
      steps: [
        { t: 'The visitor loads the shell', links: ['user>shell'], d: '<p>The shell\'s HTML and main bundle come from a CDN. It starts the router and authentication.</p>' },
        { t: 'The shell loads remotes at runtime', links: ['shell>cat', 'shell>cart', 'shell>acc'], d: '<p>For each remote route the shell fetches its <code>remoteEntry.js</code> (a small manifest) and then the needed chunks, sharing React and the design system as singletons.</p>', tip: 'Pin shared dependency version ranges; mismatches show up as two copies of React and "invalid hook call".' },
        { t: 'Each remote talks to its own API', links: ['cat>a1', 'cart>a2', 'acc>a3'], d: '<p>Remotes are autonomous: own repo, own pipeline, own backend. They talk to the shell through a small contract (props, events, shared auth token).</p>' },
        { t: 'A remote fails: contain the damage', links: ['shell>fb'], d: '<p>An <code>ErrorBoundary</code> + <code>Suspense</code> around each remote shows a fallback and reports to monitoring, while the rest of the page works.</p>', warn: 'Without per-remote boundaries, one bad deploy from one team takes down everyone.' },
      ],
    },
  ],

  playground: [
    {
      title: 'Feature flags with a provider and a hook',
      desc: 'One <code>FlagProvider</code>, one <code>useFlag</code> hook, and a <code>&lt;Feature&gt;</code> wrapper. Components never know where flags come from, so you can swap the source (JSON, App Configuration, Unleash) later.',
      try: ['Toggle "newCheckout" and watch the UI change without code changes.', 'Add a new flag "darkHeader" and use it in the header style.', 'Make useFlag return false for unknown flags (it already does): why is that the safe default?', 'Add a "percentage rollout" flag using a hash of the user id.'],
      code: `const { useState, createContext, useContext } = React;

const FlagContext = createContext({});
const useFlag = name => !!useContext(FlagContext)[name];
function Feature({ name, children, fallback = null }) {
  return useFlag(name) ? children : fallback;
}

function Checkout() {
  return (
    <Feature name="newCheckout" fallback={<p>🧾 Old checkout (3 steps)</p>}>
      <p>⚡ New one-page checkout</p>
    </Feature>
  );
}

function App() {
  const [flags, setFlags] = useState({ newCheckout: false, promoBanner: true });
  return (
    <FlagContext.Provider value={flags}>
      <div style={{ fontFamily: 'sans-serif' }}>
        {Object.keys(flags).map(k => (
          <label key={k} style={{ display: 'block' }}>
            <input type="checkbox" checked={flags[k]}
              onChange={e => setFlags({ ...flags, [k]: e.target.checked })} /> {k}
          </label>
        ))}
        <Feature name="promoBanner"><div style={{ background: '#ffe9a8', padding: 6, margin: '8px 0' }}>🎉 Festive sale!</div></Feature>
        <Checkout />
      </div>
    </FlagContext.Provider>
  );
}`,
    },
    {
      title: 'Error boundary with telemetry and retry',
      desc: 'A class-based error boundary (still the only way to write one) catches a render error, "reports" it to a fake telemetry service with context, and offers a retry using a <code>key</code> reset.',
      try: ['Click "Break widget" then look at the Console: the report includes the component stack.', 'Click Retry: the boundary resets by changing its key.', 'Wrap the second widget in its own boundary and see the isolation.', 'Add the user id to the report context.'],
      code: `const { useState, Component } = React;

const telemetry = { send: (e, info) => console.log('TELEMETRY', e.message, '| stack:', (info.componentStack || '').trim().split('\\n')[0]) };

class Boundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { telemetry.send(error, info); }
  render() {
    if (this.state.error) {
      return (
        <div role="alert" style={{ border: '1px solid #c33', padding: 8 }}>
          Something went wrong in <b>{this.props.name}</b>.{' '}
          <button onClick={this.props.onRetry}>Retry</button>
        </div>
      );
    }
    return this.props.children;
  }
}

function Widget({ name, broken }) {
  if (broken) throw new Error(name + ' crashed while rendering');
  return <div style={{ padding: 8, border: '1px solid #9a9' }}>{name} is fine ✅</div>;
}

function App() {
  const [broken, setBroken] = useState(false);
  const [key, setKey] = useState(0);
  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <button onClick={() => setBroken(true)}>Break widget A</button>
      <Boundary key={key} name="Widget A" onRetry={() => { setBroken(false); setKey(k => k + 1); }}>
        <Widget name="Widget A" broken={broken} />
      </Boundary>
      <Widget name="Widget B (no boundary)" broken={false} />
    </div>
  );
}`,
    },
    {
      title: 'A service layer you can swap (and test)',
      desc: 'The component depends on an <code>api</code> object from context, not on <code>fetch</code>. Switch between the "real" (slow, flaky) and "fake" (instant) implementations without touching the component. This is exactly how tests and storybooks work.',
      try: ['Switch to "Fake API": results appear instantly.', 'Switch to "Flaky real API" and click Load several times.', 'Add a new method to the service and use it from the component.', 'Think: where would Zod validation go?'],
      code: `const { useState, useContext, createContext } = React;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const realApi = { async getOrders() { await sleep(700); if (Math.random() < 0.4) throw new Error('Network error (503)'); return [{ id: 1, item: 'Kettle' }, { id: 2, item: 'Lamp' }]; } };
const fakeApi = { async getOrders() { return [{ id: 99, item: 'Fixture order' }]; } };

const ApiContext = createContext(realApi);

function Orders() {
  const api = useContext(ApiContext);
  const [state, setState] = useState({ status: 'idle' });
  async function load() {
    setState({ status: 'loading' });
    try { setState({ status: 'ok', data: await api.getOrders() }); }
    catch (e) { setState({ status: 'error', message: e.message }); }
  }
  return (
    <div>
      <button onClick={load}>Load orders</button>
      {state.status === 'loading' && <p>Loading…</p>}
      {state.status === 'error' && <p style={{ color: '#b00020' }}>{state.message}</p>}
      {state.status === 'ok' && <ul>{state.data.map(o => <li key={o.id}>{o.item}</li>)}</ul>}
    </div>
  );
}

function App() {
  const [fake, setFake] = useState(false);
  return (
    <ApiContext.Provider value={fake ? fakeApi : realApi}>
      <div style={{ fontFamily: 'sans-serif' }}>
        <label><input type="checkbox" checked={fake} onChange={e => setFake(e.target.checked)} /> Fake API</label>
        <Orders key={String(fake)} />
      </div>
    </ApiContext.Provider>
  );
}`,
    },
  ],

  options: {
    intro: 'Four common shapes for a React code base. Move right only when the pain on the left is real.',
    cols: ['', 'Single app, by type', 'Single app, by feature', 'Monorepo (apps + packages)', 'Micro-frontends'],
    rows: [
      ['Team size', '1–3', '2–15', '5–50, several apps', '4+ independent teams'],
      ['Deploy independence', 'None', 'None (one release)', 'Per app', 'Per remote'],
      ['Code sharing', 'Easy, uncontrolled', 'Easy, via <code>shared/</code>', 'Packages with versions', 'Hard (contracts, shared singletons)'],
      ['Setup and tooling cost', 'Very low', 'Low', 'Medium (pnpm + Turborepo or Nx)', 'High (federation, versioning, CI per remote)'],
      ['Runtime cost', 'None', 'None', 'None', 'Extra requests and duplicate code risk'],
      ['Main risk', 'Spaghetti as it grows', 'Boundary erosion without lint rules', 'Slow CI without caching', 'Inconsistent UX and version skew'],
    ],
    best: [
      { name: 'Single app, by type', when: 'Prototypes, learning, tiny apps.' },
      { name: 'Single app, by feature', when: 'The default for real products: clear ownership, easy navigation, enforced boundaries.' },
      { name: 'Monorepo', when: 'Two or more apps (storefront and admin) share a design system, API client or config.' },
      { name: 'Micro-frontends', when: 'Many teams blocked on one release train, or migrating a large legacy app piece by piece.' },
    ],
  },
  decide: {
    title: 'How should we structure this project?', start: 'q1',
    nodes: {
      q1: { q: 'Do several separately deployed apps need to share code (design system, API client)?', a: [['Yes', 'q2'], ['No, one app', 'q3']] },
      q2: { q: 'Are there 4+ teams who must release on independent schedules, in one page?', a: [['Yes', 'rMfe'], ['No', 'rMono']] },
      q3: { q: 'More than about 8 screens or more than 2 developers?', a: [['Yes', 'rFeature'], ['No', 'rType']] },
      rMfe: { r: 'Micro-frontends (with a monorepo for shared packages)', why: 'Only after the organisation, not the code, is the bottleneck. Invest in a shared design system and per-remote error boundaries.' },
      rMono: { r: 'Monorepo with pnpm workspaces + Turborepo', why: 'Share <code>ui</code>, <code>api-client</code> and configs; cache builds and tests.' },
      rFeature: { r: 'Single app organised by feature', why: 'Folders per feature with a public index and lint-enforced boundaries.' },
      rType: { r: 'Single app by type (and refactor later)', why: 'Keep it simple; move to feature folders when the components folder passes ~30 files.' },
    },
  },

  build: {
    intro: 'Scaffold a feature-structured Vite + TypeScript app with enforced boundaries, a service layer, a root error boundary and a tiny monorepo config you can grow into.',
    arch: '<code>src/app</code>, <code>src/features/orders</code>, <code>src/shared</code>; ESLint forbids deep imports into features; optional <code>pnpm-workspace.yaml</code> + <code>turbo.json</code>.',
    steps: [
      { t: 'Create the project and the folders', d: 'Vite React-TS with TanStack Query and React Router.',
        shell: 'npm create vite@latest orders-app -- --template react-ts\ncd orders-app\nnpm install @tanstack/react-query react-router\nmkdir -p src/app src/shared/lib src/shared/ui src/features/orders/api src/features/orders/components src/features/orders/routes\ntouch src/features/orders/index.ts' },
      { t: 'Add a path alias', d: 'So imports read <code>@/features/orders</code> instead of long relative paths.',
        config: '// vite.config.ts\nimport { defineConfig } from \'vite\';\nimport react from \'@vitejs/plugin-react\';\nimport { fileURLToPath } from \'node:url\';\n\nexport default defineConfig({\n  plugins: [react()],\n  resolve: { alias: { \'@\': fileURLToPath(new URL(\'./src\', import.meta.url)) } },\n});\n\n// tsconfig.app.json  ->  "compilerOptions": { "baseUrl": ".", "paths": { "@/*": ["src/*"] } }' },
      { t: 'Write the HTTP client, service and query hook', d: 'The three small layers from the Read section.',
        code: '// src/shared/lib/http.ts\nexport class ApiError extends Error {\n  constructor(public status: number, message: string) { super(message); }\n}\nexport async function http<T>(path: string, init: RequestInit = {}): Promise<T> {\n  const res = await fetch((import.meta.env.VITE_API_URL ?? \'\') + path, init);\n  if (!res.ok) throw new ApiError(res.status, await res.text());\n  return res.json();\n}\n\n// src/features/orders/api/orders.ts\nimport { useQuery } from \'@tanstack/react-query\';\nimport { http } from \'@/shared/lib/http\';\nexport type Order = { id: string; item: string; total: number };\nexport const orderKeys = { all: [\'orders\'] as const };\nexport const useOrders = () =>\n  useQuery({ queryKey: orderKeys.all, queryFn: () => http<Order[]>(\'/api/orders\'), staleTime: 30_000 });\n\n// src/features/orders/index.ts  (the only public surface)\nexport { OrdersPage } from \'./routes/OrdersPage\';' },
      { t: 'Enforce the boundary with ESLint', d: 'Other code may import <code>@/features/orders</code> but not its internals.',
        config: '// eslint.config.js (add an object to the array)\n{\n  files: [\'src/**/*.{ts,tsx}\'],\n  ignores: [\'src/features/**\'],\n  rules: {\n    \'no-restricted-imports\': [\'error\', { patterns: [{\n      group: [\'@/features/*/*\'],\n      message: \'Import from the feature index (@/features/<name>) only.\',\n    }] }],\n  },\n}' },
      { t: 'Root providers and error boundary with central reporting', d: 'One place for QueryClient, router and error reporting.',
        code: '// src/main.tsx\nimport { createRoot } from \'react-dom/client\';\nimport { QueryClient, QueryClientProvider } from \'@tanstack/react-query\';\nimport { BrowserRouter } from \'react-router\';\nimport { App } from \'@/app/App\';\n\nconst qc = new QueryClient();\ncreateRoot(document.getElementById(\'root\')!, {\n  onUncaughtError: (e, info) => console.error(\'uncaught\', e, info.componentStack),\n  onCaughtError: (e, info) => console.warn(\'caught\', e, info.componentStack),\n}).render(\n  <QueryClientProvider client={qc}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>\n);' },
      { t: 'Grow into a monorepo when a second app appears', d: 'Move the design system into <code>packages/ui</code> and add a task runner.',
        config: '# pnpm-workspace.yaml\npackages:\n  - \'apps/*\'\n  - \'packages/*\'\n\n// turbo.json\n{\n  "$schema": "https://turbo.build/schema.json",\n  "tasks": {\n    "build": { "dependsOn": ["^build"], "outputs": ["dist/**", ".next/**"] },\n    "test": { "dependsOn": ["^build"] },\n    "lint": {},\n    "dev": { "cache": false, "persistent": true }\n  }\n}\n\n// apps/admin/package.json -> "dependencies": { "@shop/ui": "workspace:*" }' },
      { t: 'Record the decision', d: 'An ADR takes five minutes and saves hours later.',
        code: '# docs/adr/0001-feature-folders.md\nStatus: accepted\nContext: ...components/ grew to 140 files; changes touch 6 folders.\nDecision: organise src/ by feature; lint-enforced public index per feature.\nConsequences: new features copy the orders/ template; shared/ only after 3 uses.' },
    ],
    verify: [
      'Importing <code>@/features/orders/components/OrderTable</code> from another feature fails <code>npm run lint</code>.',
      'Turning the API off makes the orders screen show the error fallback and logs one report.',
      'Opening the orders page twice quickly sends one request (deduplicated by the query key).',
      'A new developer can add a second feature by copying the <code>orders</code> folder shape.',
    ],
  },

  pitfalls: [
    { t: 'Everything global', symptom: 'Every change re-renders the whole app; the store has 80 fields.', cause: 'Server data, form fields and UI flags all stored in one Redux or context store.', fix: 'Use the state placement map: query cache for server data, URL for filters, forms in a form library.' },
    { t: 'Features importing each other\'s internals', symptom: 'Renaming a file in one feature breaks three others; import cycles.', cause: 'No public API and no lint rule.', fix: 'Expose only an <code>index.ts</code>; add <code>no-restricted-imports</code> or Nx/Boundaries rules; compose features in pages.' },
    { t: 'A giant "utils" or "common" folder', symptom: 'Nobody knows what is in it; it imports from features.', cause: 'Dumping ground for anything unclear.', fix: 'Name shared code by purpose (<code>lib/date</code>, <code>ui/</code>); move feature-specific helpers back into the feature.' },
    { t: 'Premature abstraction', symptom: 'A generic <code>DataTable</code> with 30 props that fits nothing well.', cause: 'Abstracting after one use.', fix: 'Duplicate twice, abstract on the third use, and keep the API small and composable.' },
    { t: 'Micro-frontends for a small team', symptom: 'Releases get slower, UX becomes inconsistent, debugging spans four repos.', cause: 'Adopted for fashion rather than an organisational need.', fix: 'Use a modular monolith and monorepo; revisit when team count really blocks releases.' },
    { t: 'Two copies of React in a federated app', symptom: '"Invalid hook call" or context not found only in production.', cause: 'React not configured as a shared singleton between host and remote.', fix: 'Declare react and react-dom as <code>singleton</code> with compatible version ranges and test integration in CI.' },
    { t: 'Telemetry added after the first outage', symptom: 'Users report errors you cannot reproduce; stack traces are minified.', cause: 'No error tracking, no source maps, no release tags.', fix: 'Add the SDK, upload source maps in CI, tag releases, and add a correlation id to API calls.' },
    { t: 'Flags that never die', symptom: 'Code full of if (flags.x) for features launched years ago.', cause: 'No owner or expiry date.', fix: 'Track flags in a list with owners; remove the flag and dead branch right after full rollout.' },
  ],

  checklist: [
    'Folders are organised by feature; each feature exports a small public API from <code>index.ts</code>.',
    'Import direction is enforced by lint (app → features → shared); no cycles.',
    'Every piece of state has a deliberate home (query cache, URL, form library, local state, store).',
    'Components never call <code>fetch</code> directly; a service layer and query hooks own URLs, errors and keys.',
    'Design tokens and primitives live in one place with Storybook documentation and accessibility checks.',
    'Error boundaries exist at app and route/widget level; errors are reported with release, route and correlation id.',
    'Source maps are uploaded privately; Web Vitals are collected.',
    'Feature flags go through one hook, each with an owner and a removal date.',
    'CODEOWNERS, a project template and CI checks (lint, types, tests, bundle size) are in place.',
    'Key decisions are written as ADRs in the repo.',
  ],
  quiz: [
    { q: 'Where should the list of orders fetched from an API live?', a: ['A Redux slice you write by hand', 'Context in the root', 'A server-state cache such as TanStack Query', 'localStorage'], c: 2, why: 'Server state needs caching, refetching and invalidation; query libraries provide these.' },
    { q: 'Where should the selected page and filters of a table live?', a: ['In the URL (search params)', 'In a global store only', 'In a cookie', 'In a ref'], c: 0, why: 'URL state is shareable, works with the back button and survives refresh.' },
    { q: 'What is the purpose of a feature\'s index.ts?', a: ['To speed up builds', 'To define its public API so other code cannot reach into internals', 'To hold all its components', 'It is required by React'], c: 1, why: 'A small public surface keeps boundaries clear and makes refactoring safe.' },
    { q: 'Which problem do micro-frontends mainly solve?', a: ['Slow JavaScript', 'Teams blocked on a single release train', 'Lack of TypeScript', 'SEO'], c: 1, why: 'They give independent deployment to independent teams, at a technical cost.' },
    { q: 'Do error boundaries catch errors thrown in event handlers?', a: ['Yes, all errors', 'No, only errors during rendering, lifecycle and constructors of the subtree', 'Only in production', 'Only in class components'], c: 1, why: 'Handle event and async errors yourself (try/catch, query onError) and report them.' },
    { q: 'What should happen to a feature flag after a full rollout?', a: ['Keep it forever', 'Remove the flag and the old code path', 'Rename it', 'Move it to localStorage'], c: 1, why: 'Stale flags are complexity with no benefit.' },
    { q: 'When should a helper move from a feature into shared/?', a: ['Immediately', 'When a second or third feature really needs it', 'Never', 'When it has tests'], c: 1, why: 'Avoid premature abstraction; promote on actual repeated use.' },
  ],
  related: ['state-libraries', 'data-fetching', 'suspense-errors', 'typescript'],
});
