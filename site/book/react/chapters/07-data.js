BOOK.add({
  id: 'data-fetching', part: 7, order: 1, icon: '📡', minutes: 45,
  title: 'Data fetching & server state',
  tagline: 'From fetch-in-useEffect to TanStack Query, SWR, RTK Query, loaders, GraphQL, tRPC and real-time.',
  summary: 'Most React apps are a view over <b>server state</b>: data that lives on a server, can change without you, and is shared by many screens. It needs <b>caching, deduping, retries, invalidation and background refresh</b> that plain <code>fetch</code> in <code>useEffect</code> does not give you. In 2026 the default answer is a <b>server-state library</b> (TanStack Query, SWR, RTK Query) or a <b>framework loader / Server Component</b>.',
  analogy: 'Server state is like <b>stock in a shop</b> that the warehouse controls. Your app only holds a <b>photocopy of the stock sheet</b> (the cache). A good library knows how old the photocopy is (staleTime), refreshes it when you come back to the counter (refetch on focus), re-copies it after you change something (invalidation) and does not phone the warehouse five times for the same page (dedupe).',
  points: [
    '<b>Server state</b> (remote, shared, can go stale) is different from <b>UI state</b> (open modal, input text). Do not mix them in one store.',
    'Fetch-in-effect works for demos but gets races, duplicate requests, no cache and lots of boilerplate. If you do it, use abort and handle <b>loading, error, empty</b>.',
    '<b>TanStack Query v5</b>: <code>useQuery({ queryKey, queryFn })</code>, keys identify data, <code>staleTime</code> (how long fresh), <code>gcTime</code> (how long unused data stays), mutations + <code>invalidateQueries</code>, optimistic updates, infinite queries, prefetching.',
    '<b>SWR</b> is the smaller "stale-while-revalidate" hook; <b>RTK Query</b> fits if you already use Redux Toolkit; frameworks add <b>loaders</b> and <b>Server Components</b>.',
    'Every request has four outcomes the UI must design for: <b>loading</b>, <b>success</b>, <b>empty</b>, <b>error</b>.',
    '<b>REST</b> is the default; <b>GraphQL</b> when clients need flexible shapes; <b>tRPC</b> for end-to-end TypeScript types in a full-stack TS app.',
    'Real-time: <b>WebSockets</b> (two-way), <b>Server-Sent Events</b> (server to client), or polling. Feed updates into the same cache.',
  ],
  read: [
    { h: 'Server state vs client state', p: `
      <table><tr><th></th><th>Client (UI) state</th><th>Server state</th></tr>
      <tr><td>Examples</td><td>Is the menu open? Text in a box. Selected tab.</td><td>Product list, user profile, orders.</td></tr>
      <tr><td>Owner</td><td>Your app</td><td>The server / database</td></tr>
      <tr><td>Can change without you?</td><td>No</td><td>Yes (other users, other tabs, background jobs)</td></tr>
      <tr><td>Needs</td><td><code>useState</code>, context, Zustand</td><td>Caching, refetching, deduping, retries, invalidation, pagination</td></tr>
      <tr><td>Tools</td><td>React itself</td><td>TanStack Query, SWR, RTK Query, framework loaders</td></tr></table>
      <p>Putting server data in Redux or context by hand means you re-implement a cache badly. Many teams delete half of their global store when they adopt a server-state library.</p>` },
    { h: 'Fetch in useEffect and why it is not enough', p: `
      <pre><code>function Products() {
  const [state, setState] = useState({ status: 'loading', data: [], error: null });
  useEffect(() =&gt; {
    const controller = new AbortController();
    fetch('/api/products', { signal: controller.signal })
      .then(r =&gt; { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(data =&gt; setState({ status: 'success', data, error: null }))
      .catch(error =&gt; { if (error.name !== 'AbortError') setState({ status: 'error', data: [], error }); });
    return () =&gt; controller.abort();
  }, []);
  if (state.status === 'loading') return &lt;Spinner /&gt;;
  if (state.status === 'error') return &lt;p role="alert"&gt;Could not load.&lt;/p&gt;;
  if (state.data.length === 0) return &lt;p&gt;No products yet.&lt;/p&gt;;
  return &lt;ul&gt;{state.data.map(p =&gt; &lt;li key={p.id}&gt;{p.name}&lt;/li&gt;)}&lt;/ul&gt;;
}</code></pre>
      <p>That is about 15 lines for one request, and it still has problems:</p>
      <ul>
        <li><b>No cache</b>: go to another page and back, it loads again with a spinner.</li>
        <li><b>No dedupe</b>: three components asking for the same data send three requests.</li>
        <li><b>Waterfalls</b>: a child fetches only after the parent has rendered and fetched; each level adds a full round trip.</li>
        <li><b>No retry, no refetch on focus/reconnect, no background refresh</b>, no pagination helpers.</li>
        <li>Races if inputs change (solved only with careful cleanup).</li>
        <li>Fetching starts <b>after</b> JS loads and renders, so it is slower than loaders that start at navigation time.</li>
      </ul>
      <p><b>The four states:</b> always design loading (skeleton, not just spinner), error (message + retry), empty (helpful text + action) and success. Many bugs are "forgot the empty state".</p>` },
    { h: 'TanStack Query v5: the essentials', p: `
      <pre><code>// main.jsx
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 2 } },
});
root.render(
  &lt;QueryClientProvider client={queryClient}&gt;&lt;App /&gt;&lt;/QueryClientProvider&gt;
);

// a query
function Products({ category }) {
  const { data, isPending, isError, error, isFetching, refetch } = useQuery({
    queryKey: ['products', { category }],      // identity of the data
    queryFn: ({ signal }) =&gt; getProducts(category, signal),   // returns a promise
  });
  if (isPending) return &lt;Skeleton /&gt;;
  if (isError) return &lt;ErrorBox error={error} onRetry={refetch} /&gt;;
  return &lt;List items={data} dim={isFetching} /&gt;;
}</code></pre>
      <ul>
        <li><b>Query key</b>: an array that uniquely identifies the data and its inputs. Same key = same cache entry (shared, deduped). Changing a value inside the key triggers a new fetch.</li>
        <li><b><code>staleTime</code></b> (default 0): how long data counts as <i>fresh</i>. Fresh data is served without refetching. Stale data is still shown instantly and refetched in the background on mount, window focus or reconnect.</li>
        <li><b><code>gcTime</code></b> (default 5 minutes; called <code>cacheTime</code> in v4): how long <i>unused</i> (no component subscribed) data stays in memory before garbage collection.</li>
        <li><b>Status</b>: <code>isPending</code> (no data yet; v5 name), <code>isError</code>, <code>isSuccess</code>; separately <code>isFetching</code> (a request is running, also background refreshes). v5 <code>isLoading</code> = <code>isFetching &amp;&amp; isPending</code>.</li>
        <li><b>Retries</b>: failed queries retry 3 times with exponential back-off by default. <code>queryFn</code> must throw on HTTP errors (<code>fetch</code> does not).</li>
        <li><b>v5 API</b>: a single object argument everywhere; <code>placeholderData: keepPreviousData</code> keeps the old page visible while the next one loads; <code>useSuspenseQuery</code> for Suspense mode; <code>queryFn</code> receives <code>{ signal }</code> for cancellation.</li>
        <li><b>DevTools</b>: <code>@tanstack/react-query-devtools</code> shows every key, state and age.</li>
      </ul>
      <p class="note"><b>Tip:</b> wrap queries in your own hooks (<code>useProducts(category)</code>) and keep keys in one place (a key factory) so invalidation stays consistent.</p>` },
    { h: 'Mutations, invalidation and optimistic updates', p: `
      <pre><code>function useAddTodo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (title) =&gt; api.post('/todos', { title }),
    onSuccess: () =&gt; qc.invalidateQueries({ queryKey: ['todos'] }),  // refetch lists
  });
}

// optimistic update (cache-based)
useMutation({
  mutationFn: toggleTodo,
  onMutate: async (id) =&gt; {
    await qc.cancelQueries({ queryKey: ['todos'] });          // stop in-flight refetches
    const previous = qc.getQueryData(['todos']);
    qc.setQueryData(['todos'], (old) =&gt; old.map(t =&gt; t.id === id ? { ...t, done: !t.done } : t));
    return { previous };                                      // context for rollback
  },
  onError: (err, id, ctx) =&gt; qc.setQueryData(['todos'], ctx.previous),
  onSettled: () =&gt; qc.invalidateQueries({ queryKey: ['todos'] }),
});</code></pre>
      <p>Mutations do not cache. After they succeed you either <b>invalidate</b> (mark stale and refetch) or <b>write the response into the cache</b> with <code>setQueryData</code>. In v5 there is also a simpler optimistic pattern: render from <code>mutation.variables</code> while <code>isPending</code>, no cache edits and no rollback code. For React 19 forms you can also use <code>useOptimistic</code>.</p>
      <p><b>Infinite queries</b> for "load more" lists:</p>
      <pre><code>const q = useInfiniteQuery({
  queryKey: ['feed'],
  queryFn: ({ pageParam, signal }) =&gt; getFeed(pageParam, signal),
  initialPageParam: 0,                        // required in v5
  getNextPageParam: (lastPage) =&gt; lastPage.nextCursor ?? undefined,
});
// q.data.pages is an array of pages; q.fetchNextPage(); q.hasNextPage</code></pre>
      <p><b>Prefetching</b>: <code>queryClient.prefetchQuery(...)</code> on hover or in a route loader fills the cache before the user arrives, so the screen opens instantly.</p>` },
    { h: 'SWR, RTK Query and framework loaders', p: `
      <table><tr><th>Tool</th><th>Style</th><th>Pick when</th></tr>
      <tr><td><b>TanStack Query</b></td><td>Hooks, rich cache control, mutations, infinite, devtools</td><td>The default for client-side React.</td></tr>
      <tr><td><b>SWR</b></td><td><code>useSWR(key, fetcher)</code>, stale-while-revalidate, tiny API, <code>mutate</code></td><td>Small apps, simple needs, Next.js projects that like its minimalism.</td></tr>
      <tr><td><b>RTK Query</b></td><td><code>createApi</code> endpoints with generated hooks, tag-based invalidation (<code>providesTags</code> / <code>invalidatesTags</code>)</td><td>You already use Redux Toolkit and want one store.</td></tr>
      <tr><td><b>Router loaders</b> (React Router v7, TanStack Router)</td><td>Fetch is started by the route <i>before</i> rendering; data read with <code>useLoaderData</code></td><td>Remove waterfalls; combine with TanStack Query for caching.</td></tr>
      <tr><td><b>Server Components</b> (Next.js App Router, RSC frameworks)</td><td><code>async</code> components fetch on the server; no client JS for the data</td><td>Read-heavy pages, SEO, hiding secrets. Use Query on the client for interactive data.</td></tr></table>
      <p>These are not mutually exclusive: a common 2026 setup is <b>server-render the first view</b> (RSC or loader) and <b>hydrate a Query cache</b> for interactive updates.</p>` },
    { h: 'REST, GraphQL and tRPC', p: `
      <table><tr><th></th><th>REST</th><th>GraphQL</th><th>tRPC</th></tr>
      <tr><td>Shape</td><td>Many endpoints, server decides response</td><td>One endpoint, client asks for exact fields</td><td>Call server functions as typed procedures</td></tr>
      <tr><td>Strengths</td><td>Simple, cacheable by HTTP, universal</td><td>No over/under-fetching, one round trip for nested data, strong schema</td><td>End-to-end TypeScript types, no codegen</td></tr>
      <tr><td>Costs</td><td>Multiple round trips, many endpoints</td><td>Server complexity, caching harder, N+1 risk</td><td>TS monorepo only; clients must be TS</td></tr>
      <tr><td>Client libraries</td><td>fetch, axios, TanStack Query</td><td>Apollo Client (normalised cache), urql (lighter), Relay (fragments, strict, performance)</td><td>@trpc/react-query (wraps TanStack Query)</td></tr></table>
      <p>Choose REST (with an OpenAPI spec and generated types) unless you have a clear reason. GraphQL pays off with many client types or deeply nested, varied screens. tRPC shines for a Next.js full-stack app owned by one team.</p>` },
    { h: 'Real-time: polling, SSE and WebSockets', p: `
      <ul>
        <li><b>Polling</b>: <code>refetchInterval: 5000</code> in TanStack Query. Simple and robust for dashboards.</li>
        <li><b>Server-Sent Events (SSE)</b>: one-way server → browser stream over plain HTTP (<code>EventSource</code>), auto-reconnect built in. Good for notifications, progress, live feeds, and AI token streaming.</li>
        <li><b>WebSocket</b>: two-way persistent connection. Needed for chat, collaboration, games.</li>
      </ul>
      <p>Wire events into the cache instead of component state: on a message call <code>queryClient.setQueryData(['messages', roomId], old =&gt; [...old, msg])</code> or <code>invalidateQueries</code>. Open the connection in an effect with cleanup (or <code>useSyncExternalStore</code>), reconnect with back-off, and re-fetch on reconnect to fill the gap.</p>` },
    { h: 'Designing the whole request path', p: `
      <ol>
        <li><b>Where does the fetch start?</b> Prefer navigation time (loader/prefetch/server) over "after first render".</li>
        <li><b>Avoid waterfalls</b>: start independent requests in parallel (<code>useQueries</code>, <code>Promise.all</code>, parallel route loaders).</li>
        <li><b>Cache deliberately</b>: pick <code>staleTime</code> per data type (profile: minutes; stock level: seconds; static config: hours).</li>
        <li><b>Handle errors by type</b>: 401 → login, 404 → "not found" screen, 5xx/network → retry UI. Do not retry 4xx.</li>
        <li><b>Validate at the boundary</b>: parse API responses with Zod (or similar) so bad data fails in one place.</li>
        <li><b>Secure it</b>: auth tokens in HTTP-only cookies when possible; never put secrets in client code.</li>
        <li><b>Observe</b>: log failures and slow calls (Sentry, OpenTelemetry web).</li>
      </ol>` },
  ],
  terms: [
    ['Server state', 'Data owned by a server that your UI only mirrors; can change without the client knowing and is shared between screens.'],
    ['Query key', 'Array that identifies cached data in TanStack Query, e.g. <code>[\'todos\', { status: \'open\' }]</code>.'],
    ['staleTime', 'How long fetched data is treated as fresh and not refetched. Default 0 in TanStack Query.'],
    ['gcTime', 'How long unused cached data stays in memory (default 5 min). Called cacheTime before v5.'],
    ['Stale-while-revalidate', 'Show cached data immediately, refresh it in the background, then update the UI.'],
    ['Invalidation', 'Marking cached data stale so active queries refetch it, usually after a mutation.'],
    ['Optimistic update', 'Updating the UI before the server confirms, and rolling back if it fails.'],
    ['Deduplication', 'Merging identical simultaneous requests into one network call.'],
    ['Request waterfall', 'Requests that must run one after another because each starts after the previous screen rendered.'],
    ['Infinite query', 'A query whose data is a list of pages loaded with a cursor or page param.'],
    ['Prefetch', 'Loading data into the cache before it is needed (on hover, in a loader).'],
    ['Loader', 'Route-level function that fetches data when navigation starts (React Router, TanStack Router).'],
    ['GraphQL', 'Query language and runtime where the client specifies the fields it needs from one endpoint.'],
    ['tRPC', 'TypeScript RPC library that shares server function types with the client without code generation.'],
    ['SSE', 'Server-Sent Events: one-way streaming from server to browser using <code>EventSource</code>.'],
    ['WebSocket', 'Persistent two-way connection between browser and server.'],
  ],
  links: [
    ['TanStack Query docs (React)', 'https://tanstack.com/query/latest/docs/framework/react/overview'],
    ['TanStack Query: important defaults', 'https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults'],
    ['TanStack Query: optimistic updates', 'https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates'],
    ['SWR', 'https://swr.vercel.app/'],
    ['RTK Query overview', 'https://redux-toolkit.js.org/rtk-query/overview'],
    ['React Router: data loading', 'https://reactrouter.com/start/framework/data-loading'],
    ['react.dev: fetching data (Suspense & use)', 'https://react.dev/reference/react/use'],
    ['tRPC', 'https://trpc.io/docs'],
  ],

  arch: [
    {
      id: 'querypath', title: 'Components → cache → network → API', vb: [360, 600],
      desc: 'Three components ask for the same data. The <b>query cache</b> dedupes them into one request, serves fresh data instantly and retries failures. If retries run out, the error goes to an <b>error boundary</b>. Try each scenario.',
      normal: 'Normal: many component reads, few network calls; most are cache hits.',
      labels: { sent: 'reads', done: 'served', waiting: 'waiting', retry: 'retries', dlq: 'error UI', failed: 'dropped' },
      zones: [{ label: 'Browser', x: 8, y: 80, w: 344, h: 230, tone: 'net' }, { label: 'Network / server', x: 8, y: 350, w: 344, h: 240, tone: 'ext' }],
      nodes: [
        { id: 'comps', label: 'Components', sub: 'useQuery(key)', icon: '🧩', x: 180, y: 36, kind: 'source', rate: 2.4,
          info: { what: 'List, header and detail all read <code>[\'products\']</code>. Each render of each component is a read.' } },
        { id: 'cache', label: 'Query cache', sub: 'dedupe + fresh?', icon: '🗃️', x: 180, y: 130, conc: 10, cap: 20, retries: 2, retryDelay: 1,
          info: { what: 'Holds data by key with its age. Fresh → return immediately. Stale → return and refetch. In-flight → join the existing request.', how: ['<code>staleTime</code> decides fresh vs stale', '<code>retry</code> with exponential back-off'], breaks: ['<code>staleTime: 0</code> everywhere = a request on every mount'], see: 'state-libraries' } },
        { id: 'hit', label: 'Cache hit', sub: 'instant data', icon: '⚡', x: 70, y: 230, w: 100, kind: 'store', conc: 12, cap: 40,
          info: { what: 'Data served from memory, no network. This is what makes navigation feel instant.' } },
        { id: 'fetcher', label: 'queryFn', sub: 'fetch + abort', icon: '📤', x: 290, y: 230, w: 100, conc: 3, cap: 4, retries: 2, retryDelay: 1,
          info: { what: 'Your function that calls the API. Throws on non-2xx so the library can retry.' } },
        { id: 'net', label: 'Network', sub: 'latency, offline', icon: '📶', x: 290, y: 330, w: 100, kind: 'ext', conc: 4, cap: 6,
          info: { what: 'The internet. Slow on mobile (4G/3G), sometimes offline.' } },
        { id: 'api', label: 'API', sub: 'rate limited', icon: '🖥️', x: 290, y: 420, w: 100, kind: 'ext', conc: 3, cap: 4, maxWait: 4,
          info: { what: 'Your backend. Rejects with 429/503 when overloaded.', breaks: ['Every cache miss under load hits this'] } },
        { id: 'db', label: 'Database', sub: 'source of truth', icon: '🗄️', x: 290, y: 510, w: 100, kind: 'store', conc: 6, cap: 12,
          info: { what: 'Where the real data lives.' } },
        { id: 'boundary', label: 'Error boundary', sub: 'fallback UI + retry', icon: '🛑', x: 90, y: 420, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Shows an error message with a Retry button after retries are exhausted.', see: 'suspense-errors' } },
      ],
      links: [
        { from: 'comps', to: 'cache', label: 'read' },
        { from: 'cache', to: 'hit', label: 'fresh', w: 4 },
        { from: 'cache', to: 'fetcher', label: 'stale / miss', w: 1 },
        { from: 'cache', to: 'fetcher', fail: true, label: 'cache off', bend: 30 },
        { from: 'fetcher', to: 'net', sync: true },
        { from: 'net', to: 'api', sync: true },
        { from: 'api', to: 'db' },
        { from: 'fetcher', to: 'boundary', fail: true, label: 'retries used', via: [[180, 300], [90, 300]] },
      ],
      scenarios: [
        { id: 'apidown', label: 'API down', down: ['api'], desc: '<b>The API is unreachable.</b> The query function retries with back-off (amber) and then the error reaches the <b>error boundary</b> (red). Cached fresh data still renders, so unaffected screens keep working.' },
        { id: 'slow', label: 'Slow network', slow: { net: 0.15, api: 0.3 }, desc: '<b>4G becomes 2G.</b> Cache hits stay instant; misses are slow and wait. Show skeletons, keep previous data (<code>placeholderData</code>), and do not block on background refetches.' },
        { id: 'nocache', label: 'Cache off', down: ['hit'], desc: '<b>Imagine <code>staleTime: 0</code> and no sharing.</b> The cache cannot serve hits, so every read goes to the network and API. Compare "Cache hit" and "API" counts with Normal.' },
        { id: 'crowd', label: '10× users', load: 4, desc: '<b>Traffic multiplies.</b> Deduping and fresh hits protect the API, but misses queue at the narrowest point and the API rejects (429). Add longer staleTime, CDN caching, rate-limit handling.' },
      ],
    },
  ],

  flows: [
    {
      title: 'One useQuery call, start to finish', diagram: 'querypath',
      steps: [
        { t: 'Component renders and subscribes', links: ['comps>cache'], d: '<p><code>useQuery({ queryKey: [\'products\'], queryFn })</code> subscribes the component to the cache entry for that key.</p>' },
        { t: 'Cache decides: fresh, stale, or missing', nodes: ['cache'], d: '<p><b>Fresh</b> (younger than <code>staleTime</code>): return data, no request. <b>Stale</b>: return the old data immediately and refetch in the background. <b>Missing</b>: status is <code>pending</code> until the first response.</p>' },
        { t: 'Fresh data is a cache hit', links: ['cache>hit'], d: '<p>The component renders at once. Other components with the same key get the same data, no extra request.</p>' },
        { t: 'Miss: one request for everyone', links: ['cache>fetcher'], d: '<p>If three components mount together, the cache sends <b>one</b> request and all three wait for it (deduplication).</p>' },
        { t: 'Request travels to the API', links: ['fetcher>net', 'net>api', 'api>db'], d: '<p>The queryFn calls <code>fetch</code> with an <code>AbortSignal</code> so it can be cancelled when nobody needs the data. The server reads the database and answers JSON.</p>', tip: 'Throw an Error for non-2xx responses; fetch does not do it for you.' },
        { t: 'Failure: retry with back-off', nodes: ['fetcher', 'cache'], d: '<p>On network errors or 5xx the library retries (default 3 times, doubling the delay). Do not retry 4xx client errors such as 401 or 404: set <code>retry</code> to a function.</p>' },
        { t: 'Retries exhausted: error UI', links: ['fetcher>boundary'], d: '<p><code>isError</code> becomes true. Show a message and a Retry button, or throw to an error boundary with <code>throwOnError</code> / <code>useSuspenseQuery</code>.</p>' },
        { t: 'Later: refetch triggers', nodes: ['cache'], d: '<p>Stale data is refreshed on window focus, reconnect, remount, an interval, or when you call <code>invalidateQueries</code> after a mutation.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Choosing how to load server data in a React app.',
    cols: ['', 'fetch + useEffect', 'TanStack Query', 'SWR', 'RTK Query', 'Router loaders', 'Server Components'],
    rows: [
      ['Cache + dedupe', 'No', 'Yes, configurable', 'Yes', 'Yes (tags)', 'Per navigation', 'Per request (server)'],
      ['Mutations helper', 'No', 'useMutation', 'useSWRMutation / mutate', 'Mutation endpoints', 'Actions', 'Server Functions'],
      ['Infinite / pagination', 'DIY', 'useInfiniteQuery', 'useSWRInfinite', 'Manual merge', 'DIY', 'Server-side'],
      ['Devtools', 'No', 'Yes', 'Partial', 'Redux DevTools', 'Router tools', 'Framework tools'],
      ['Bundle size', '0', 'Medium', 'Small', 'Part of RTK', 'Router', 'No client cost'],
      ['Best for', 'Demos', 'Most SPAs and dashboards', 'Small/simple apps', 'Existing Redux apps', 'No waterfalls on navigation', 'Read-heavy, SEO pages'],
    ],
    best: [
      { name: 'TanStack Query', when: 'Interactive client app with lists, forms, optimistic updates and many screens sharing data. Default choice.' },
      { name: 'SWR', when: 'You want the smallest API that gives cache + revalidate.' },
      { name: 'RTK Query', when: 'The project already uses Redux Toolkit and wants one mental model.' },
      { name: 'Loaders + Query', when: 'Routing library supports it: start fetches at navigation to remove waterfalls, keep Query for caching.' },
      { name: 'Server Components', when: 'Pages mostly display data, need SEO and speed, and secrets/DB access should stay on the server.' },
    ],
  },
  decide: {
    title: 'How should I fetch this?', start: 'q1',
    nodes: {
      q1: { q: 'Are you using a framework with Server Components or loaders (Next.js, React Router framework mode)?', a: [['Yes', 'q2'], ['No, a Vite SPA', 'q3']] },
      q2: { q: 'Is the data mostly read-only or SEO critical (pages, catalogue)?', a: [['Yes', 'rRsc'], ['No, highly interactive', 'rLoaderQuery']] },
      q3: { q: 'Do you already use Redux Toolkit for app state?', a: [['Yes', 'rRtk'], ['No', 'q4']] },
      q4: { q: 'Do you need mutations, optimistic updates, infinite lists and devtools?', a: [['Yes', 'rTanstack'], ['No, a few simple GETs', 'rSwr']] },
      rRsc: { r: 'Server Components (async components) + Suspense', why: 'Data is fetched on the server, no client cache needed for read-only views.' },
      rLoaderQuery: { r: 'Loaders to prefetch + TanStack Query on the client', why: 'Start requests at navigation and keep interactive data in a shared cache.' },
      rRtk: { r: 'RTK Query', why: 'Same store, tag-based invalidation, generated hooks.' },
      rTanstack: { r: 'TanStack Query v5', why: 'Complete toolkit for server state; wrap in custom hooks with a key factory.' },
      rSwr: { r: 'SWR', why: 'Tiny hook with stale-while-revalidate; enough for simple reads.' },
    },
  },

  cost: {
    intro: 'A <b>network budget</b> for one screen: how long users wait (and how many requests your API serves) depending on caching. Edit the numbers to match your app.',
    measure: { suffix: ' ms', per: ' per screen open (wait)', unit: 'ms' },
    inputs: [
      { id: 'calls', label: 'Distinct API calls on the screen', min: 1, max: 20, val: 4, unit: '' },
      { id: 'rtt', label: 'Round trip per request (4G ~ 150–400)', min: 20, max: 1500, val: 300, log: true, unit: 'ms' },
      { id: 'hit', label: 'Cache hit rate', min: 0, max: 95, val: 70, unit: '%' },
    ],
    plans: [
      { name: 'Waterfall in effects', note: 'each request starts after the previous renders', items: [
        { label: 'Sequential round trips', unit: 'ms', price: 1, qty: v => v.calls * v.rtt },
      ] },
      { name: 'Parallel, no cache', note: 'loader / useQueries', items: [
        { label: 'One round trip (all in parallel)', unit: 'ms', price: 1, qty: v => v.rtt },
      ] },
      { name: 'Parallel + cache', note: 'expected wait with cache hit rate', items: [
        { label: 'Misses wait a round trip', unit: 'ms', price: 1, qty: v => v.rtt * (1 - v.hit / 100) },
        { label: 'Hits render from memory', unit: 'ms', price: 1, qty: v => 2 },
      ] },
    ],
    tips: [
      'Waterfalls multiply latency: 4 chained calls at 300 ms is 1.2 seconds before content.',
      'On mobile networks, round trips dominate; fewer, parallel, cached requests win.',
      'Raise <code>staleTime</code> for data that rarely changes; keep it low for prices and stock.',
      'Prefetch on hover or in the route loader to make "next page" feel instant.',
    ],
  },

  playground: [
    {
      title: 'Loading, error, empty and success',
      desc: 'A fake API with a delay and random failures, fetched in an effect with a race guard. Switch the scenario to see all four UI states. This is the hand-written version a library replaces.',
      try: ['Pick "empty" and "error" and read the states.', 'Click "Reload" several times quickly: the guard prevents stale state.', 'Add a retry that tries up to 3 times before showing the error.'],
      code: `const { useState, useEffect } = React;

function fakeApi(scenario) {
  return new Promise((resolve, reject) => setTimeout(() => {
    if (scenario === 'error') reject(new Error('HTTP 503'));
    else if (scenario === 'empty') resolve([]);
    else resolve([{ id: 1, name: 'Masala tea' }, { id: 2, name: 'Filter coffee' }]);
  }, 900));
}

function App() {
  const [scenario, setScenario] = useState('ok');
  const [nonce, setNonce] = useState(0);
  const [s, setS] = useState({ status: 'loading', data: [], error: null });

  useEffect(() => {
    let ignore = false;
    console.log('fetching (' + scenario + ')');
    setS({ status: 'loading', data: [], error: null });
    fakeApi(scenario).then(
      data => { if (!ignore) setS({ status: 'success', data: data, error: null }); },
      error => { if (!ignore) setS({ status: 'error', data: [], error: error }); }
    );
    return () => { ignore = true; };
  }, [scenario, nonce]);

  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <div>
        {['ok', 'empty', 'error'].map(x => (
          <label key={x} style={{ marginRight: 10 }}>
            <input type="radio" checked={scenario === x} onChange={() => setScenario(x)} /> {x}
          </label>
        ))}
        <button onClick={() => setNonce(nonce + 1)}>Reload</button>
      </div>
      {s.status === 'loading' && <p>⏳ Loading skeleton…</p>}
      {s.status === 'error' && <p role="alert" style={{ color: 'crimson' }}>Could not load ({s.error.message}). <button onClick={() => setNonce(nonce + 1)}>Retry</button></p>}
      {s.status === 'success' && s.data.length === 0 && <p>No items yet. Add your first one!</p>}
      {s.status === 'success' && s.data.length > 0 && <ul>{s.data.map(i => <li key={i.id}>{i.name}</li>)}</ul>}
    </div>
  );
}`,
    },
    {
      title: 'A tiny query cache: dedupe, staleTime, invalidation',
      desc: 'A 30-line cache that behaves like TanStack Query in miniature. Two components with the same key share one request. Fresh data is served instantly; invalidate forces a refetch. Watch the Console for network calls.',
      try: ['Mount both boxes: only one "NETWORK" line appears (dedupe).', 'Toggle a box off and on within 5 s: cache hit, no network.', 'Wait over 5 s and toggle: stale, so it refetches.', 'Click "Invalidate".'],
      code: `const { useState, useEffect } = React;

const STALE_MS = 5000;
const cache = {};            // key -> { data, at, promise, subs }
function getEntry(key) { return cache[key] || (cache[key] = { data: undefined, at: 0, promise: null, subs: new Set() }); }

function fetchKey(key) {
  const e = getEntry(key);
  if (e.promise) return e.promise;                       // dedupe in-flight
  console.log('NETWORK request for ' + key);
  e.promise = new Promise(r => setTimeout(() => r('price at ' + new Date().toLocaleTimeString()), 800))
    .then(d => { e.data = d; e.at = Date.now(); e.promise = null; e.subs.forEach(f => f()); });
  return e.promise;
}
function invalidate(key) { getEntry(key).at = 0; fetchKey(key); }

function useQ(key) {
  const [, force] = useState(0);
  useEffect(() => {
    const e = getEntry(key);
    const sub = () => force(x => x + 1);
    e.subs.add(sub);
    if (Date.now() - e.at > STALE_MS) fetchKey(key);     // stale or missing
    else console.log('cache hit for ' + key);
    return () => e.subs.delete(sub);
  }, [key]);
  return getEntry(key).data;
}

function Box({ name }) {
  const data = useQ('price');
  return <p>{name}: {data || 'loading…'}</p>;
}

function App() {
  const [a, setA] = useState(true);
  const [b, setB] = useState(true);
  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 6 }}>
      <label><input type="checkbox" checked={a} onChange={e => setA(e.target.checked)} /> show A</label>
      <label><input type="checkbox" checked={b} onChange={e => setB(e.target.checked)} /> show B</label>
      <button onClick={() => invalidate('price')}>Invalidate</button>
      {a && <Box name="A" />}
      {b && <Box name="B" />}
    </div>
  );
}`,
    },
    {
      title: 'Optimistic update with rollback',
      desc: 'Toggle a favourite. The UI changes immediately; a fake server takes 800 ms and fails 40% of the time, in which case the UI rolls back and shows an error. This is the pattern behind <code>onMutate</code> / <code>onError</code>.',
      try: ['Click a few times and watch rollbacks.', 'Set the failure rate to 0 or 1.', 'Disable the button while a request is pending for that row.'],
      code: `const { useState } = React;

function saveFavourite(id, value) {
  return new Promise((resolve, reject) => setTimeout(() => {
    if (Math.random() < 0.4) reject(new Error('Server said no'));
    else resolve();
  }, 800));
}

function App() {
  const [items, setItems] = useState([{ id: 1, name: 'Biryani', fav: false }, { id: 2, name: 'Dosa', fav: true }]);
  const [msg, setMsg] = useState('');

  async function toggle(id) {
    const previous = items;                                   // snapshot for rollback
    const next = items.map(i => i.id === id ? { ...i, fav: !i.fav } : i);
    setItems(next);                                           // optimistic
    setMsg('');
    try {
      await saveFavourite(id, !previous.find(i => i.id === id).fav);
    } catch (e) {
      setItems(previous);                                     // rollback
      setMsg('Could not save: ' + e.message);
    }
  }
  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      {items.map(i => <button key={i.id} onClick={() => toggle(i.id)}>{i.fav ? '★' : '☆'} {i.name}</button>)}
      {msg && <p role="alert" style={{ color: 'crimson' }}>{msg}</p>}
    </div>
  );
}`,
    },
  ],

  build: {
    intro: 'Build a small product screen with TanStack Query v5: a list with caching, a mutation with optimistic update, prefetch on hover, and a global error UI.',
    arch: 'Vite + React + <code>@tanstack/react-query</code>. A fake API (json-server or MSW) at <code>/api/products</code>.',
    steps: [
      { t: 'Install', d: 'Query plus devtools.',
        shell: 'npm create vite@latest query-lab -- --template react\ncd query-lab\nnpm install @tanstack/react-query @tanstack/react-query-devtools' },
      { t: 'Provide the QueryClient', d: 'Set sensible defaults: a 30 second staleTime and no retry on 4xx.',
        code: '// src/main.jsx\nimport { StrictMode } from \'react\';\nimport { createRoot } from \'react-dom/client\';\nimport { QueryClient, QueryClientProvider } from \'@tanstack/react-query\';\nimport { ReactQueryDevtools } from \'@tanstack/react-query-devtools\';\nimport App from \'./App\';\n\nconst queryClient = new QueryClient({\n  defaultOptions: {\n    queries: {\n      staleTime: 30_000,\n      retry: (count, err) => (err.status >= 400 && err.status < 500 ? false : count < 2),\n    },\n  },\n});\n\ncreateRoot(document.getElementById(\'root\')).render(\n  <StrictMode>\n    <QueryClientProvider client={queryClient}>\n      <App />\n      <ReactQueryDevtools initialIsOpen={false} />\n    </QueryClientProvider>\n  </StrictMode>\n);' },
      { t: 'API helper that throws on errors', d: 'fetch does not reject on 404 or 500. Make it throw an error carrying the status.',
        code: '// src/api.js\nexport async function api(path, options) {\n  const res = await fetch(\'/api\' + path, {\n    headers: { \'Content-Type\': \'application/json\' },\n    ...options,\n  });\n  if (!res.ok) {\n    const err = new Error(\'HTTP \' + res.status);\n    err.status = res.status;\n    throw err;\n  }\n  return res.status === 204 ? null : res.json();\n}\n\nexport const productKeys = {\n  all: [\'products\'],\n  list: (category) => [\'products\', { category }],\n  detail: (id) => [\'products\', id],\n};' },
      { t: 'Query hook and component', d: 'Keep the previous list visible while a new category loads.',
        code: '// src/useProducts.js\nimport { useQuery, keepPreviousData } from \'@tanstack/react-query\';\nimport { api, productKeys } from \'./api\';\n\nexport function useProducts(category) {\n  return useQuery({\n    queryKey: productKeys.list(category),\n    queryFn: ({ signal }) => api(\'/products?category=\' + encodeURIComponent(category), { signal }),\n    placeholderData: keepPreviousData,\n  });\n}' },
      { t: 'Optimistic mutation', d: 'Toggle favourite with rollback and a final refetch.',
        code: '// src/useToggleFavourite.js\nimport { useMutation, useQueryClient } from \'@tanstack/react-query\';\nimport { api, productKeys } from \'./api\';\n\nexport function useToggleFavourite(category) {\n  const qc = useQueryClient();\n  const key = productKeys.list(category);\n  return useMutation({\n    mutationFn: (p) => api(\'/products/\' + p.id, { method: \'PATCH\', body: JSON.stringify({ fav: !p.fav }) }),\n    onMutate: async (p) => {\n      await qc.cancelQueries({ queryKey: key });\n      const previous = qc.getQueryData(key);\n      qc.setQueryData(key, (old) => old.map(x => x.id === p.id ? { ...x, fav: !x.fav } : x));\n      return { previous };\n    },\n    onError: (_e, _p, ctx) => qc.setQueryData(key, ctx.previous),\n    onSettled: () => qc.invalidateQueries({ queryKey: key }),\n  });\n}' },
      { t: 'Prefetch on hover and test with MSW', d: 'Prefetch the detail when the pointer enters a row; test loading/error/success with Mock Service Worker so tests use the real hook.',
        code: '// in a row component\nconst qc = useQueryClient();\n<li onMouseEnter={() => qc.prefetchQuery({\n  queryKey: productKeys.detail(p.id),\n  queryFn: () => api(\'/products/\' + p.id),\n})}>{p.name}</li>' },
    ],
    verify: [
      'DevTools show one entry per key; two components with the same key cause one request.',
      'Switching category back and forth is instant after the first load (within staleTime).',
      'With the API stopped, the list shows an error with Retry, and cached data for other keys still works.',
      'A failed toggle rolls back the star and shows an error.',
    ],
  },

  pitfalls: [
    { t: 'fetch does not throw on 404/500', symptom: 'The query shows "success" with an error JSON as data.', cause: '<code>fetch</code> only rejects on network failures.', fix: 'Check <code>res.ok</code> and throw an error with the status in your queryFn.' },
    { t: 'Unstable or missing query key inputs', symptom: 'Wrong data after changing a filter, or refetch on every render.', cause: 'Variables used in the queryFn are missing from the key, or keys contain new objects with changing identity (Date, class instances).', fix: 'Include every input in the key; use plain serialisable values.' },
    { t: 'Copying query data into state', symptom: 'UI does not update after refetch.', cause: '<code>useState(data)</code> copies the first value only.', fix: 'Use <code>data</code> directly or derive from it; use <code>select</code> to transform.' },
    { t: 'staleTime 0 everywhere', symptom: 'Network flooded; spinners on every navigation.', cause: 'Default makes data stale immediately.', fix: 'Set a sensible default (30 s–5 min) and tune per query.' },
    { t: 'Request waterfalls', symptom: 'Content appears in steps, total time is the sum of requests.', cause: 'Child components fetch only after parent data arrives.', fix: 'Fetch in parallel (loaders, <code>useQueries</code>), prefetch, or move fetching to the server.' },
    { t: 'No empty or error state', symptom: 'A blank area or crash when the list is empty or the API fails.', cause: 'Only the happy path was built.', fix: 'Always design all four states and test them (MSW).' },
    { t: 'Optimistic update without rollback', symptom: 'UI shows a change the server rejected.', cause: 'No <code>onError</code> restore or final invalidate.', fix: 'Snapshot in <code>onMutate</code>, restore on error, invalidate in <code>onSettled</code>.' },
    { t: 'Tokens in localStorage and secrets in the bundle', symptom: 'Security review failure; leaked API keys.', cause: 'Anything in client JS is public; localStorage is readable by XSS.', fix: 'Keep secrets on the server; prefer HTTP-only secure cookies and a backend-for-frontend.' },
  ],

  checklist: [
    'Server state goes through a server-state library or framework loader, not hand-written effects.',
    'Every query shows loading (skeleton), error (retry), empty and success states.',
    'Query keys include all inputs and are created by a key factory.',
    '<code>staleTime</code> and <code>gcTime</code> are chosen per data type, not left at defaults blindly.',
    'The fetch layer throws on non-2xx, passes the abort signal and does not retry 4xx.',
    'Independent requests run in parallel; known waterfalls are removed by loaders or prefetching.',
    'Mutations invalidate or update the right keys; optimistic updates roll back on error.',
    'Responses are validated (Zod) at the boundary; secrets never ship in client code.',
    'Real-time connections reconnect with back-off and refetch to fill gaps.',
  ],
  quiz: [
    { q: 'What is "server state"?', a: ['Data in useState', 'Remote data you mirror, which can change without you', 'The state of the web server CPU', 'Redux data only'], c: 1, why: 'Server state is owned elsewhere, can go stale and needs caching and refetching.' },
    { q: 'In TanStack Query v5, how long does unused cached data stay by default?', a: ['0 seconds', 'About 5 minutes (gcTime)', 'Forever', '1 hour'], c: 1, why: '<code>gcTime</code> defaults to 5 minutes (it was called cacheTime before v5).' },
    { q: 'What does staleTime control?', a: ['How long data stays in memory', 'How long data is considered fresh and not refetched', 'The request timeout', 'Retry count'], c: 1, why: 'Fresh data is served without a refetch; stale data is refetched on triggers like mount or focus.' },
    { q: 'Three components mount together with the same query key. How many requests?', a: ['Three', 'One (deduplicated)', 'Zero', 'Depends on StrictMode only'], c: 1, why: 'The cache joins identical in-flight requests.' },
    { q: 'After a successful POST that adds a todo, the list should…', a: ['Reload the whole page', 'Be invalidated (queryClient.invalidateQueries) so it refetches', 'Never change', 'Be stored in localStorage'], c: 1, why: 'Invalidation marks data stale and refetches active queries.' },
    { q: 'Why does fetch in useEffect often create "waterfalls"?', a: ['fetch is slow', 'Children fetch only after parents have rendered and loaded', 'Effects run twice', 'JSON is large'], c: 1, why: 'Each level waits for the previous one; loaders and prefetching start requests earlier and in parallel.' },
    { q: 'Which is a sound reason to choose tRPC?', a: ['You need public REST APIs for partners', 'A TypeScript full-stack app wanting end-to-end types without codegen', 'You need caching by CDN', 'You use Java on the server'], c: 1, why: 'tRPC shares types between a TS server and client.' },
    { q: 'Best transport for one-way live notifications over plain HTTP?', a: ['WebSocket only', 'Server-Sent Events', 'FTP', 'localStorage events'], c: 1, why: 'SSE is simple, one-way and auto-reconnects.' },
  ],
  related: ['effects', 'custom-hooks', 'suspense-errors', 'state-libraries', 'routing', 'server-components'],
});

BOOK.add({
  id: 'suspense-errors', part: 7, order: 2, icon: '⏳', minutes: 40,
  title: 'Suspense, lazy, use() & error boundaries',
  tagline: 'Declarative loading and failure: fallbacks, code splitting, streaming, error boundaries and transitions.',
  summary: '<b>Suspense</b> lets a component say "I am not ready yet" and lets a parent <code>&lt;Suspense fallback&gt;</code> decide what to show meanwhile. <b>Error boundaries</b> do the same for failures. Together they replace dozens of <code>if (loading) ... if (error) ...</code> checks with a few well-placed boundaries, and they enable <b>code splitting</b> (<code>lazy</code>), <b>streaming server rendering</b> and the React 19 <code>use()</code> API.',
  analogy: 'A restaurant kitchen has a <b>"your table will be ready soon" board</b> (Suspense fallback): if a dish is not ready, only that table sees the board while others eat. If the cook drops the dish (an error), the <b>manager</b> (error boundary) apologises at that table and offers a replacement, instead of closing the whole restaurant.',
  points: [
    'A component <b>suspends</b> when something it needs (code from <code>lazy</code>, data from a Suspense-enabled library or <code>use(promise)</code>) is not ready. The nearest <code>&lt;Suspense&gt;</code> above it shows its <code>fallback</code>.',
    'Place boundaries where a <b>loading placeholder makes sense</b>: per page, per widget. Nested boundaries let the shell appear first and the slow parts fill in.',
    '<code>lazy(() =&gt; import(\'./Chart\'))</code> splits code so users download it only when needed. It needs a Suspense boundary.',
    '<b>React 19 <code>use(promise)</code></b> reads a promise during render (and suspends). The promise must be <b>stable</b>: created outside render, in a cache, or passed from a Server Component.',
    '<b>Error boundaries</b> catch errors thrown while rendering their children. They are still <b>class components</b> — use the <code>react-error-boundary</code> package in practice. They do <b>not</b> catch errors in event handlers, async callbacks or the server.',
    'Offer a way to <b>recover</b>: a Retry button that resets the boundary and refetches; reset automatically when inputs change (<code>resetKeys</code>).',
    '<code>useTransition</code> / <code>useDeferredValue</code> keep the old screen visible instead of flashing a fallback when switching content.',
  ],
  read: [
    { h: 'What "suspending" means', p: `
      <p>Normally render is synchronous: a component returns JSX. With Suspense a component may instead <b>pause rendering</b> because it is waiting for something. React catches this, renders the nearest <code>&lt;Suspense fallback&gt;</code> instead, and <b>retries the paused component when the promise resolves</b>.</p>
      <pre><code>&lt;Suspense fallback={&lt;ProductSkeleton /&gt;}&gt;
  &lt;ProductDetails id={id} /&gt;     {/* may suspend while loading */}
&lt;/Suspense&gt;</code></pre>
      <p>What can suspend:</p>
      <ul>
        <li><code>lazy()</code> components while their JavaScript chunk downloads.</li>
        <li><b>Suspense-enabled data</b>: <code>useSuspenseQuery</code> (TanStack Query), Relay, framework data APIs, Server Components' async data.</li>
        <li><code>use(promise)</code> in React 19.</li>
      </ul>
      <p><b>What does not suspend:</b> a plain <code>fetch</code> in <code>useEffect</code> — Suspense cannot see it. Also never create the promise inside the component on every render and pass it to <code>use</code>: each render makes a new promise and React loops.</p>` },
    { h: 'Lazy loading and code splitting', p: `
      <pre><code>import { lazy, Suspense } from 'react';

const Chart = lazy(() =&gt; import('./Chart'));       // separate JS file (chunk)

function Dashboard() {
  const [showChart, setShowChart] = useState(false);
  return (
    &lt;&gt;
      &lt;button onClick={() =&gt; setShowChart(true)}&gt;Show chart&lt;/button&gt;
      {showChart &amp;&amp; (
        &lt;Suspense fallback={&lt;p&gt;Loading chart…&lt;/p&gt;}&gt;
          &lt;Chart /&gt;
        &lt;/Suspense&gt;
      )}
    &lt;/&gt;
  );
}</code></pre>
      <ul>
        <li>The imported module must have a <b>default export</b> that is a component. For named exports: <code>lazy(() =&gt; import('./x').then(m =&gt; ({ default: m.Chart })))</code>.</li>
        <li><b>Where to split:</b> routes first (each page its own chunk), then heavy, rarely used widgets (charts, rich-text editors, maps, PDF viewers, modals).</li>
        <li>Declare <code>lazy</code> at <b>module level</b>, never inside a component (it would reset on each render).</li>
        <li>Bundlers (Vite, webpack) create the chunks automatically from <code>import()</code>. Router libraries and frameworks do route-level splitting for you.</li>
        <li><b>Chunk load failure</b> (offline, a new deploy removed old files) throws during render: catch it with an error boundary and offer "Reload".</li>
        <li><b>Preload</b> on hover or idle: call the same <code>import('./Chart')</code> early so the click feels instant.</li>
      </ul>` },
    { h: 'Designing fallbacks and nested boundaries', p: `
      <p>A fallback is part of your UI design. Good fallbacks look like the final layout (<b>skeletons</b> with the same size) so the page does not jump. Avoid a full-page spinner for everything.</p>
      <pre><code>&lt;Suspense fallback={&lt;PageSkeleton /&gt;}&gt;          {/* outer: whole page */}
  &lt;Header /&gt;
  &lt;Suspense fallback={&lt;FeedSkeleton /&gt;}&gt;        {/* inner: just the feed */}
    &lt;Feed /&gt;
  &lt;/Suspense&gt;
  &lt;Suspense fallback={&lt;SidebarSkeleton /&gt;}&gt;     {/* independent: sidebar */}
    &lt;Sidebar /&gt;
  &lt;/Suspense&gt;
&lt;/Suspense&gt;</code></pre>
      <ul>
        <li>When a component suspends, React uses the <b>nearest</b> boundary above it. Siblings in different boundaries load and appear independently (good for perceived speed).</li>
        <li>Too many boundaries cause a "popcorn" effect of things popping in. Group things that should appear together; since React 19 sibling boundaries are revealed in a coordinated way during initial render.</li>
        <li>Once content has been shown, re-suspending (for example because a prop changed) would <b>hide it again</b> behind the fallback. Avoid that with transitions (below).</li>
        <li>Fallbacks must be fast and cheap: no data fetching inside them.</li>
      </ul>` },
    { h: 'use() in React 19', p: `
      <pre><code>import { use, Suspense } from 'react';

function Comments({ commentsPromise }) {
  const comments = use(commentsPromise);      // suspends until resolved; throws if rejected
  return &lt;ul&gt;{comments.map(c =&gt; &lt;li key={c.id}&gt;{c.text}&lt;/li&gt;)}&lt;/ul&gt;;
}

// Server Component creates the promise and passes it down (stable across renders)
async function Page({ id }) {
  const commentsPromise = getComments(id);    // not awaited: start early
  return (
    &lt;Suspense fallback={&lt;p&gt;Loading comments…&lt;/p&gt;}&gt;
      &lt;Comments commentsPromise={commentsPromise} /&gt;
    &lt;/Suspense&gt;
  );
}</code></pre>
      <ul>
        <li><code>use</code> reads a <b>promise</b> or a <b>context</b>. Unlike hooks it can be called inside <code>if</code> and loops (still only in components/hooks).</li>
        <li>A <b>rejected</b> promise throws at that point, so an error boundary catches it.</li>
        <li><b>Promise identity matters.</b> In a Client Component do not write <code>use(fetch(...))</code>; the promise would be new each render. Pass it from a Server Component, or create it in a cache (TanStack Query, a <code>cache()</code>-style memo, a router loader).</li>
        <li><code>use(Context)</code> can replace <code>useContext</code> and can be called conditionally.</li>
      </ul>` },
    { h: 'Streaming and server rendering', p: `
      <p>With server rendering, Suspense also controls <b>streaming HTML</b>. The server sends the shell with fallbacks immediately; when a slow part is ready it streams the real HTML and a tiny script swaps it in. The browser can also <b>hydrate</b> the already-arrived parts first and prioritise whatever the user clicks.</p>
      <ul>
        <li>APIs: <code>renderToPipeableStream</code> (Node) and <code>renderToReadableStream</code> (edge/web streams) in <code>react-dom/server</code>. Frameworks (Next.js, React Router) wrap this: you just add Suspense boundaries or <code>loading.js</code> files.</li>
        <li>Benefit: a fast first byte and first paint even when one query is slow. Fast data does not wait for slow data.</li>
        <li>An error thrown in a streamed part before the shell is sent can fail the whole response; after the shell, the closest boundary falls back to client rendering.</li>
      </ul>` },
    { h: 'Error boundaries', p: `
      <p>An error thrown while <b>rendering</b>, in lifecycle methods or constructors of any descendant unmounts that subtree and goes to the nearest <b>error boundary</b>. Without one, React unmounts the <b>whole app</b> (blank screen).</p>
      <pre><code>// the minimal class version (legacy API you will meet)
class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { reportError(error, info.componentStack); }
  render() {
    return this.state.error
      ? &lt;button onClick={() =&gt; this.setState({ error: null })}&gt;Try again&lt;/button&gt;
      : this.props.children;
  }
}

// in practice use react-error-boundary
import { ErrorBoundary } from 'react-error-boundary';
&lt;ErrorBoundary
  FallbackComponent={({ error, resetErrorBoundary }) =&gt; (
    &lt;div role="alert"&gt;&lt;p&gt;Something went wrong: {error.message}&lt;/p&gt;
      &lt;button onClick={resetErrorBoundary}&gt;Retry&lt;/button&gt;&lt;/div&gt;)}
  onReset={() =&gt; queryClient.resetQueries()}
  resetKeys={[userId]}                    // auto-reset when these change
  onError={(error, info) =&gt; logToService(error, info)}
&gt;
  &lt;Profile /&gt;
&lt;/ErrorBoundary&gt;</code></pre>
      <p><b>What boundaries do NOT catch:</b> errors in event handlers (use try/catch and state), in <code>setTimeout</code>/promises you start yourself (set state or call <code>showBoundary(error)</code> from <code>useErrorBoundary()</code>), errors in the boundary itself, and server-side errors outside React rendering.</p>
      <p><b>React 19</b> improved error reporting: no more duplicated logs, and <code>createRoot</code>/<code>hydrateRoot</code> accept <code>onCaughtError</code> (errors caught by a boundary), <code>onUncaughtError</code> and <code>onRecoverableError</code> callbacks so you can send them to your logging service in one place.</p>` },
    { h: 'Reset and recovery strategies', p: `
      <table><tr><th>Strategy</th><th>How</th><th>Use for</th></tr>
      <tr><td>Manual retry</td><td>Button calls <code>resetErrorBoundary</code></td><td>Transient network failures</td></tr>
      <tr><td>Reset on input change</td><td><code>resetKeys={[id]}</code></td><td>Navigating to another record after an error</td></tr>
      <tr><td>Reset the data cache too</td><td><code>onReset</code> → <code>queryClient.resetQueries()</code> / <code>QueryErrorResetBoundary</code></td><td>With Suspense queries; otherwise the failed query rethrows</td></tr>
      <tr><td>Key the boundary</td><td><code>&lt;ErrorBoundary key={route}&gt;</code></td><td>Reset on route change</td></tr>
      <tr><td>Full reload</td><td><code>location.reload()</code></td><td>Chunk load errors after a deploy</td></tr>
      <tr><td>Graceful degradation</td><td>Fallback that renders a simpler version</td><td>Non-essential widgets (recommendations)</td></tr></table>
      <p><b>Layering:</b> one boundary around the whole app (last resort, "reload" page), one per route/page, and small ones around risky or optional widgets so a broken chart does not take down the page. Log every caught error with context (route, user id, component stack).</p>` },
    { h: 'Transitions: avoid fallback flashes', p: `
      <p>When something that is already visible suspends again (the user picks another tab and the new tab needs data), React normally hides the content and shows the fallback. That is jarring. Mark the update as a <b>transition</b> and React keeps the old screen until the new one is ready.</p>
      <pre><code>const [tab, setTab] = useState('posts');
const [isPending, startTransition] = useTransition();

function select(next) {
  startTransition(() =&gt; setTab(next));     // keep showing the current tab while loading
}
&lt;div style={{ opacity: isPending ? 0.6 : 1 }}&gt;
  &lt;Suspense fallback={&lt;Skeleton /&gt;}&gt;{tab === 'posts' ? &lt;Posts /&gt; : &lt;Photos /&gt;}&lt;/Suspense&gt;
&lt;/div&gt;</code></pre>
      <ul>
        <li>Transitions do not show a fallback for <b>already revealed</b> boundaries; they do show it for brand new ones that have never displayed content.</li>
        <li><code>useDeferredValue(query)</code> does the same for search boxes: the old results stay while the new ones load.</li>
        <li>In React 19, <code>startTransition</code> can take an <b>async function</b> (an "Action"): <code>isPending</code> stays true until the promise settles, and errors go to the nearest error boundary.</li>
        <li>Router navigations in React Router and Next.js are wrapped in transitions for you.</li>
      </ul>` },
  ],
  terms: [
    ['Suspense', 'Component that shows a fallback while descendants are not ready (loading code or data).'],
    ['Fallback', 'The placeholder UI passed to <code>&lt;Suspense fallback=...&gt;</code> while it waits.'],
    ['Suspend', 'To pause rendering because something is not ready; React shows the nearest fallback and retries later.'],
    ['lazy', '<code>React.lazy(() =&gt; import(...))</code>: defers loading a component\'s code until first render.'],
    ['Code splitting', 'Breaking the bundle into chunks loaded on demand.'],
    ['Chunk', 'A separate JavaScript file produced by the bundler for a dynamic import.'],
    ['use()', 'React 19 API that reads a promise (suspending) or a context, callable conditionally.'],
    ['Error boundary', 'A component that catches rendering errors in its subtree and shows fallback UI.'],
    ['react-error-boundary', 'Popular package giving a function-friendly <code>ErrorBoundary</code>, <code>resetKeys</code> and <code>useErrorBoundary</code>.'],
    ['resetKeys', 'Array prop on <code>ErrorBoundary</code>: when any value changes the boundary resets automatically.'],
    ['Streaming SSR', 'Server sends HTML in pieces as Suspense boundaries resolve.'],
    ['Hydration', 'Attaching React event handling to server-rendered HTML in the browser.'],
    ['useTransition', 'Hook to mark state updates as non-urgent and get an <code>isPending</code> flag; avoids re-showing fallbacks.'],
    ['useDeferredValue', 'Hook returning a value that lags behind while a slow update catches up.'],
    ['Skeleton', 'A grey placeholder shaped like the final content, used as a fallback.'],
    ['onCaughtError', 'React 19 root option called when an error boundary catches an error; useful for central logging.'],
  ],
  links: [
    ['react.dev: Suspense', 'https://react.dev/reference/react/Suspense'],
    ['react.dev: lazy', 'https://react.dev/reference/react/lazy'],
    ['react.dev: use', 'https://react.dev/reference/react/use'],
    ['react.dev: useTransition', 'https://react.dev/reference/react/useTransition'],
    ['react.dev: catching rendering errors with an error boundary', 'https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary'],
    ['react-error-boundary (GitHub)', 'https://github.com/bvaughn/react-error-boundary'],
    ['TanStack Query: suspense', 'https://tanstack.com/query/latest/docs/framework/react/guides/suspense'],
    ['react-dom/server: renderToPipeableStream', 'https://react.dev/reference/react-dom/server/renderToPipeableStream'],
  ],

  arch: [
    {
      id: 'suspense', title: 'Suspend, fallback, resolve or fail', vb: [360, 560],
      desc: 'A page navigation renders a component that needs data. It <b>suspends</b>, the Suspense boundary shows the <b>fallback</b>, and when the data resolves React re-renders the real content. If the data fails, the <b>error boundary</b> takes over. Try the scenarios.',
      normal: 'Normal: each visit suspends briefly, then content is shown.',
      labels: { sent: 'navigations', done: 'content shown', waiting: 'waiting', retry: 'retries', dlq: 'error UI', failed: 'dropped' },
      zones: [{ label: 'Boundaries', x: 8, y: 80, w: 344, h: 250, tone: 'net' }],
      nodes: [
        { id: 'nav', label: 'Navigate', sub: 'user opens a page', icon: '🧭', x: 180, y: 36, kind: 'source', rate: 1,
          info: { what: 'A click, route change or tab switch that needs new content.' } },
        { id: 'comp', label: 'Page component', sub: 'reads data', icon: '📄', x: 180, y: 120, conc: 6, cap: 8,
          info: { what: 'Calls <code>use(promise)</code> / <code>useSuspenseQuery</code>; if not ready it throws the promise to React.', how: ['Never fetch inside the fallback'], see: 'data-fetching' } },
        { id: 'sus', label: 'Suspense', sub: 'shows fallback', icon: '⏳', x: 180, y: 190, kind: 'queue', queue: true, qmax: 30, cap: 10, maxDelivery: 3, lock: 1,
          info: { what: 'Holds the waiting part and shows <code>fallback</code>. Items waiting here are users looking at a skeleton.', how: ['Nested boundaries reveal independently'], breaks: ['One giant boundary = whole page blank while the slowest part loads'] } },
        { id: 'res', label: 'Loader', sub: 'promise / import()', icon: '🔄', x: 180, y: 262, conc: 3, cap: 4, retries: 1, retryDelay: 1,
          info: { what: 'The code that starts the request and hands React the promise.' } },
        { id: 'data', label: 'Data / chunk', sub: 'network request', icon: '📦', x: 180, y: 334, kind: 'ext', conc: 3, cap: 3, maxWait: 6,
          info: { what: 'The JS chunk (<code>lazy</code>) or the API response the component waits for.', breaks: ['Slow: skeleton stays longer', 'Down: promise rejects, error boundary shows'] } },
        { id: 'ui', label: 'Content', sub: 'resolved render', icon: '✅', x: 180, y: 410, kind: 'store', conc: 10, cap: 30, w: 110,
          info: { what: 'React retries rendering the suspended component; it now has its data and is committed.' } },
        { id: 'eb', label: 'Error boundary', sub: 'fallback + Retry', icon: '🛑', x: 295, y: 480, kind: 'dlq', queue: true, qmax: 20, w: 110,
          info: { what: 'Catches the thrown error, shows a message, and can reset (<code>resetErrorBoundary</code>) to try again.', see: 'effects' } },
        { id: 'log', label: 'Logger', sub: 'onCaughtError', icon: '🪵', x: 65, y: 480, kind: 'store', conc: 10, cap: 30, w: 96,
          info: { what: 'Central error reporting (Sentry, console) from <code>onCaughtError</code> / <code>onError</code>.' } },
      ],
      links: [
        { from: 'nav', to: 'comp' },
        { from: 'comp', to: 'sus', label: 'suspends' },
        { from: 'sus', to: 'res', label: 'wait' },
        { from: 'res', to: 'data', sync: true },
        { from: 'data', to: 'ui', label: 'resolved' },
        { from: 'sus', to: 'eb', fail: true, label: 'rejected', via: [[330, 190], [330, 440]] },
        { from: 'eb', to: 'log', dash: true, fail: true, label: 'report', via: [[180, 520]] },
      ],
      scenarios: [
        { id: 'slow', label: 'Slow network', slow: { data: 0.15 }, desc: '<b>The chunk or API is very slow.</b> The Suspense queue (users looking at skeletons) grows. Good fallbacks, small chunks and prefetching make this tolerable.' },
        { id: 'down', label: 'API / chunk fails', down: ['data'], desc: '<b>The request fails.</b> After retry the promise rejects and the <b>error boundary</b> (red) takes over, with a Retry button. Without a boundary the whole app would unmount.' },
        { id: 'many', label: 'Burst ×5', load: 5, desc: '<b>Many navigations at once.</b> The data layer saturates (maxWait rejections) and some requests fail. A shared cache dedupes identical requests.' },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens when a component suspends', diagram: 'suspense',
      steps: [
        { t: 'User navigates', links: ['nav>comp'], d: '<p>A route change or click renders a component that needs data or a lazy chunk.</p>' },
        { t: 'The component suspends', links: ['comp>sus'], d: '<p>During render it calls <code>use(promise)</code> (or a Suspense query). The promise is pending, so React stops rendering this component and walks up the tree to find a <code>&lt;Suspense&gt;</code>.</p>', tip: 'The rest of the page outside that boundary is unaffected.' },
        { t: 'Fallback is shown', nodes: ['sus'], d: '<p>The boundary renders its <code>fallback</code>. The user sees a skeleton. React also keeps the suspended work and subscribes to the promise.</p>', warn: 'A fallback must not itself suspend or fetch.' },
        { t: 'Data / chunk arrives', links: ['sus>res', 'res>data', 'data>ui'], d: '<p>When the promise resolves, React re-renders the suspended subtree. This time <code>use</code> returns the value and the component renders real UI, replacing the fallback.</p>' },
        { t: 'Or it rejects', links: ['sus>eb'], d: '<p>If the promise rejects, <code>use</code> throws the error during render. The nearest error boundary replaces the subtree with its fallback UI.</p>' },
        { t: 'Report and recover', links: ['eb>log'], d: '<p>The boundary calls <code>onError</code> (and React calls <code>onCaughtError</code>); you log the error. The user clicks Retry: <code>resetErrorBoundary</code> clears the error, your <code>onReset</code> clears the failed query, and the cycle starts again.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Loading and failure handling styles in React.',
    cols: ['', 'if (loading) in each component', 'Suspense boundaries', 'Suspense + transition', 'Error: try/catch in handlers', 'Error boundary'],
    rows: [
      ['Scope', 'Per component', 'Per subtree', 'Per navigation', 'Per handler', 'Per subtree'],
      ['Boilerplate', 'High', 'Low', 'Low', 'Medium', 'Low'],
      ['Coordination', 'Manual', 'Automatic', 'Automatic, no flash', 'Manual', 'Automatic'],
      ['Catches', 'Your own flags', 'Not-ready data/code', 'Same, keeps old UI', 'Event handler errors, async work', 'Render errors, rejected use()/suspense queries'],
      ['Server streaming', 'No', 'Yes', 'Yes', 'No', 'Partly'],
    ],
    best: [
      { name: 'Suspense + skeleton', when: 'Any lazy component or Suspense-enabled data; place a boundary per page region.' },
      { name: 'Transition', when: 'Switching tabs, filters, routes where the old content is still useful while the new loads.' },
      { name: 'Error boundary (react-error-boundary)', when: 'At app, route and risky-widget level, with reset logic and logging.' },
      { name: 'try/catch + state', when: 'Errors from event handlers and async actions (submit failed, toast).' },
    ],
  },
  decide: {
    title: 'Where do loading and error states go?', start: 'q1',
    nodes: {
      q1: { q: 'Is it a loading state for code or data that blocks rendering?', a: [['Yes', 'q2'], ['No, it is a failure', 'q4']] },
      q2: { q: 'Is the content already visible and being replaced (tab, filter, route)?', a: [['Yes', 'rTransition'], ['No, first time', 'rSuspense']] },
      q4: { q: 'Did it happen during render (or a rejected use()/suspense query)?', a: [['Yes', 'rBoundary'], ['No, in an event handler or async callback', 'rTry']] },
      rTransition: { r: 'useTransition / useDeferredValue + Suspense', why: 'Keep the current UI and show a subtle pending indicator; no fallback flash.' },
      rSuspense: { r: 'Suspense with a skeleton fallback', why: 'Nest boundaries so the shell appears first and slow parts fill in.' },
      rBoundary: { r: 'Error boundary with reset', why: 'Use react-error-boundary: resetKeys, onReset to clear the cache, onError to log.' },
      rTry: { r: 'try/catch and error state (toast or inline)', why: 'Error boundaries do not catch these; call showBoundary only if the whole section should fail.' },
    },
  },

  cost: {
    intro: 'A <b>bundle budget</b> for code splitting: how long users wait on a mobile network for the first screen depending on what you ship up front. Edit the sizes (gzip KB).',
    measure: { suffix: ' ms', per: ' to download + parse', unit: 'ms' },
    inputs: [
      { id: 'core', label: 'Core app code (gzip)', min: 20, max: 600, val: 120, unit: 'KB' },
      { id: 'heavy', label: 'Heavy widgets: chart, editor, map (gzip)', min: 0, max: 800, val: 300, unit: 'KB' },
      { id: 'speed', label: 'Network speed (4G ≈ 150, slow 3G ≈ 50)', min: 20, max: 400, val: 150, unit: 'KB/s' },
    ],
    plans: [
      { name: 'One big bundle', note: 'everything up front', items: [
        { label: 'Download (KB at speed)', unit: 'ms', price: 1, qty: v => (v.core + v.heavy) / v.speed * 1000 },
        { label: 'Parse + run (about 1 ms per KB on mid phone)', unit: 'KB', price: 1, qty: v => (v.core + v.heavy) },
      ] },
      { name: 'lazy() heavy widgets', note: 'download on demand', items: [
        { label: 'Download core only', unit: 'ms', price: 1, qty: v => v.core / v.speed * 1000 },
        { label: 'Parse + run core', unit: 'KB', price: 1, qty: v => v.core },
      ] },
      { name: 'lazy() + prefetch on idle', note: 'first screen same as above, widgets already cached when used', items: [
        { label: 'Download core only', unit: 'ms', price: 1, qty: v => v.core / v.speed * 1000 },
        { label: 'Parse + run core', unit: 'KB', price: 1, qty: v => v.core },
      ] },
    ],
    tips: [
      'Budget: aim for under about 170 KB gzip of JavaScript for the first load on a mid-range phone.',
      'Split by route first; then by rarely used heavy widgets.',
      'Check with <code>vite build</code> output or <code>rollup-plugin-visualizer</code> to see what is in each chunk.',
      'Prefetch chunks on hover or <code>requestIdleCallback</code> so the click does not wait.',
    ],
  },

  playground: [
    {
      title: 'lazy + nested Suspense boundaries',
      desc: 'Two "slow" lazy components in separate boundaries, simulated with a delayed promise. They appear independently. Move the boundary to the outside to see them wait for each other.',
      try: ['Click "Load widgets" and watch them pop in separately.', 'Wrap both in ONE Suspense and compare.', 'Change the delays.'],
      code: `const { useState, lazy, Suspense } = React;

function slowImport(label, ms) {
  return new Promise(res => setTimeout(() => {
    console.log(label + ' chunk arrived');
    res({ default: () => <div style={{ padding: 8, background: '#e8f5e9' }}>{label} loaded ✔</div> });
  }, ms));
}

const Chart = lazy(() => slowImport('Chart', 1200));
const MapView = lazy(() => slowImport('Map', 2500));

const Skeleton = ({ label }) => <div style={{ padding: 8, background: '#eee' }}>⏳ {label}…</div>;

function App() {
  const [show, setShow] = useState(false);
  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <button onClick={() => setShow(true)}>Load widgets</button>
      {show && (
        <>
          <Suspense fallback={<Skeleton label="chart" />}><Chart /></Suspense>
          <Suspense fallback={<Skeleton label="map" />}><MapView /></Suspense>
        </>
      )}
    </div>
  );
}`,
    },
    {
      title: 'Error boundary with reset',
      desc: 'A widget that throws during render 60% of the time. The boundary shows a fallback with a Retry button, and also resets automatically when the "user" changes (the resetKeys idea). A hand-written class boundary is used because the book runs without extra packages.',
      try: ['Click "Retry" until it works.', 'Switch the user: the boundary resets by itself.', 'Throw inside the click handler instead and see that the boundary does NOT catch it.'],
      code: `const { useState } = React;

class Boundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error: error }; }
  componentDidCatch(error) { console.log('logged: ' + error.message); }
  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }
  render() {
    if (this.state.error) {
      return (
        <div role="alert" style={{ color: 'crimson' }}>
          Something went wrong: {this.state.error.message}{' '}
          <button onClick={() => this.setState({ error: null })}>Retry</button>
        </div>
      );
    }
    return this.props.children;
  }
}

function Profile({ user }) {
  if (Math.random() < 0.6) throw new Error('Failed to render ' + user);
  return <p>✔ Profile of <b>{user}</b></p>;
}

function App() {
  const [user, setUser] = useState('asha');
  const [clickErr, setClickErr] = useState('');
  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <select value={user} onChange={e => setUser(e.target.value)}>
        <option>asha</option><option>ravi</option><option>meena</option>
      </select>
      <Boundary resetKey={user}><Profile user={user} /></Boundary>
      <button onClick={() => { try { throw new Error('click failed'); } catch (e) { setClickErr(e.message); } }}>
        Handler error (use try/catch)
      </button>
      {clickErr && <p style={{ color: 'crimson' }}>{clickErr}</p>}
    </div>
  );
}`,
    },
    {
      title: 'Suspense data + useTransition (no fallback flash)',
      desc: 'A tiny Suspense-compatible resource (it throws a promise while loading). Switch tabs with and without a transition: without it the content is replaced by the fallback every time; with it the old tab stays with a dimmed look.',
      try: ['Toggle "use transition" off and switch tabs.', 'Turn it on and switch again.', 'Switch back to a visited tab: it is cached, so instant.'],
      code: `const { useState, useTransition, Suspense } = React;

const cache = {};
function read(key, ms) {
  if (!cache[key]) {
    const e = cache[key] = { status: 'pending' };
    e.promise = new Promise(r => setTimeout(() => r('Content of ' + key), ms))
      .then(v => { e.status = 'done'; e.value = v; });
  }
  const e = cache[key];
  if (e.status === 'pending') throw e.promise;
  return e.value;
}

function Tab({ name }) {
  const text = read(name, 1200);
  return <p style={{ padding: 8, background: '#e3f2fd' }}>{text}</p>;
}

function App() {
  const [tab, setTab] = useState('Posts');
  const [useIt, setUseIt] = useState(true);
  const [pending, start] = useTransition();
  function go(t) { if (useIt) start(() => setTab(t)); else setTab(t); }
  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <label><input type="checkbox" checked={useIt} onChange={e => setUseIt(e.target.checked)} /> use transition</label>
      <div>{['Posts', 'Photos', 'Videos'].map(t => (
        <button key={t} onClick={() => go(t)} style={{ fontWeight: t === tab ? 'bold' : 'normal', marginRight: 6 }}>{t}</button>
      ))}</div>
      <div style={{ opacity: pending ? 0.5 : 1 }}>
        <Suspense fallback={<p>⏳ Loading…</p>}><Tab name={tab} /></Suspense>
      </div>
    </div>
  );
}`,
    },
  ],

  build: {
    intro: 'Add route-level code splitting, a Suspense query, and error boundaries with reset to a Vite app using React Router, TanStack Query v5 and <code>react-error-boundary</code>.',
    arch: 'App shell with an app-level boundary; each route lazy-loaded inside Suspense; a <code>QueryErrorResetBoundary</code> so Retry also clears failed queries.',
    steps: [
      { t: 'Install', d: 'Router, Query and the boundary helper.',
        shell: 'npm create vite@latest suspense-lab -- --template react\ncd suspense-lab\nnpm install react-router @tanstack/react-query react-error-boundary' },
      { t: 'Lazy routes with a skeleton', d: 'Each page is its own chunk. Declare <code>lazy</code> at module level.',
        code: '// src/App.jsx\nimport { lazy, Suspense } from \'react\';\nimport { BrowserRouter, Routes, Route } from \'react-router\';\n\nconst Home = lazy(() => import(\'./pages/Home\'));\nconst Products = lazy(() => import(\'./pages/Products\'));\n\nexport default function App() {\n  return (\n    <BrowserRouter>\n      <Suspense fallback={<p>Loading page…</p>}>\n        <Routes>\n          <Route path="/" element={<Home />} />\n          <Route path="/products" element={<Products />} />\n        </Routes>\n      </Suspense>\n    </BrowserRouter>\n  );\n}' },
      { t: 'A Suspense query inside the page', d: '<code>useSuspenseQuery</code> never returns undefined data: it suspends while loading and throws on error.',
        code: '// src/pages/Products.jsx\nimport { useSuspenseQuery } from \'@tanstack/react-query\';\n\nfunction List() {\n  const { data } = useSuspenseQuery({\n    queryKey: [\'products\'],\n    queryFn: () => fetch(\'/api/products\').then(r => { if (!r.ok) throw new Error(\'HTTP \' + r.status); return r.json(); }),\n  });\n  return <ul>{data.map(p => <li key={p.id}>{p.name}</li>)}</ul>;\n}\n\nexport default function Products() {\n  return <List />;\n}' },
      { t: 'Error boundary that also resets the query', d: '<code>QueryErrorResetBoundary</code> lets Retry clear the failed query so it refetches.',
        code: '// src/Guard.jsx\nimport { Suspense } from \'react\';\nimport { ErrorBoundary } from \'react-error-boundary\';\nimport { QueryErrorResetBoundary } from \'@tanstack/react-query\';\n\nexport function Guard({ children, fallback }) {\n  return (\n    <QueryErrorResetBoundary>\n      {({ reset }) => (\n        <ErrorBoundary\n          onReset={reset}\n          onError={(e) => console.error(e)}\n          fallbackRender={({ error, resetErrorBoundary }) => (\n            <div role="alert">\n              <p>Could not load: {error.message}</p>\n              <button onClick={resetErrorBoundary}>Retry</button>\n            </div>\n          )}\n        >\n          <Suspense fallback={fallback}>{children}</Suspense>\n        </ErrorBoundary>\n      )}\n    </QueryErrorResetBoundary>\n  );\n}\n\n// usage: <Guard fallback={<p>Loading list…</p>}><List /></Guard>' },
      { t: 'Central error reporting (React 19)', d: 'Send boundary-caught and uncaught errors to one function.',
        code: '// src/main.jsx\nimport { createRoot } from \'react-dom/client\';\nimport App from \'./App\';\n\ncreateRoot(document.getElementById(\'root\'), {\n  onCaughtError: (error, info) => report(\'caught\', error, info.componentStack),\n  onUncaughtError: (error, info) => report(\'uncaught\', error, info.componentStack),\n  onRecoverableError: (error) => report(\'recoverable\', error),\n}).render(<App />);\n\nfunction report(kind, error, stack) { console.error(kind, error, stack); /* send to your logger */ }' },
    ],
    verify: [
      'The build output lists a separate chunk per page; the first load downloads only the home chunk.',
      'Throttle the network (DevTools, Slow 4G): the skeleton shows, then content.',
      'Stop the API: the boundary shows "Could not load", and Retry works once the API is back.',
      'Switching routes does not blank the app; errors are logged once.',
    ],
  },

  pitfalls: [
    { t: 'Missing Suspense boundary', symptom: '"A component suspended while responding to synchronous input" (in older versions) or the whole root shows nothing/falls back.', cause: 'lazy or a suspending query with no boundary above it, or a sync update that suspends.', fix: 'Add a boundary; wrap updates that load new content in <code>startTransition</code>.' },
    { t: 'New promise on every render', symptom: 'Infinite loading or an endless render loop with <code>use()</code>.', cause: '<code>use(fetch(url))</code> inside a Client Component creates a new promise each time.', fix: 'Create the promise outside render (cache, loader, Server Component) and pass it in.' },
    { t: 'One boundary around everything', symptom: 'A tiny slow widget blanks the whole page.', cause: 'The nearest boundary is the root.', fix: 'Add nested boundaries per region; keep the shell visible.' },
    { t: 'Fallback flash on tab/filter change', symptom: 'Content disappears and a spinner appears every time.', cause: 'An already-visible boundary re-suspends.', fix: 'Use <code>startTransition</code> or <code>useDeferredValue</code>.' },
    { t: 'Error boundary not catching', symptom: 'Click handler or timeout errors crash or are ignored.', cause: 'Boundaries only catch render-phase errors.', fix: 'try/catch in handlers and set error state, or <code>useErrorBoundary().showBoundary(e)</code>.' },
    { t: 'Retry loops back to the same error', symptom: 'Retry button shows the error immediately again.', cause: 'The failed query/promise result is cached and rethrown.', fix: 'Reset the data layer in <code>onReset</code> (<code>QueryErrorResetBoundary</code>, clear your promise cache).' },
    { t: 'Chunk load errors after a deploy', symptom: '"Failed to fetch dynamically imported module" for users with an old tab.', cause: 'Hashed file names changed; old chunks were deleted.', fix: 'Catch with an error boundary and offer a reload; keep old assets for a while; version your deploys.' },
    { t: 'No error reporting', symptom: 'Users see the fallback but the team never hears about it.', cause: 'Errors swallowed by the boundary.', fix: 'Log in <code>onError</code> / <code>onCaughtError</code> with route and user context.' },
  ],

  checklist: [
    'Every route is lazy-loaded and wrapped in a Suspense boundary with a skeleton that matches the layout.',
    'Boundaries are nested sensibly: app, route, and widget level.',
    'Navigation and filter changes use transitions so visible content is not replaced by fallbacks.',
    'Promises given to <code>use()</code> are stable (cache, loader or Server Component).',
    'Error boundaries exist at app, route and risky widget level with a Retry and auto reset (<code>resetKeys</code>).',
    'Retry also clears the data cache (<code>QueryErrorResetBoundary</code>).',
    'Errors from event handlers and async actions are handled with try/catch and visible messages.',
    'All caught and uncaught errors are reported centrally with context.',
    'Chunk load failures lead to a "new version, reload" experience.',
  ],
  quiz: [
    { q: 'What does a component do when it "suspends"?', a: ['Throws a normal error', 'Pauses rendering so the nearest Suspense boundary shows its fallback', 'Unmounts the app', 'Skips rendering forever'], c: 1, why: 'React shows the nearest fallback and retries rendering when the promise resolves.' },
    { q: 'Which can NOT be caught by an error boundary?', a: ['Error thrown in render', 'Error in a child\'s render', 'Error in an onClick handler', 'Rejected promise passed to use()'], c: 2, why: 'Event handler errors are outside the render phase; use try/catch.' },
    { q: 'Why is use(fetch(url)) inside a Client Component a bug?', a: ['fetch is not allowed', 'A new promise is created each render', 'use only works in loops', 'It is too fast'], c: 1, why: 'The promise identity changes every render, so React cannot cache it.' },
    { q: 'How do you avoid hiding visible content behind a fallback when switching tabs?', a: ['Remove Suspense', 'startTransition (useTransition) for the tab change', 'Use a bigger spinner', 'Disable StrictMode'], c: 1, why: 'Transitions keep the current UI until the new content is ready.' },
    { q: 'What must a lazy() module export?', a: ['A named export called Component', 'A default export that is a component', 'A class', 'JSON'], c: 1, why: 'lazy expects a promise of a module with a default export.' },
    { q: 'What does resetKeys on ErrorBoundary do?', a: ['Clears localStorage', 'Resets the boundary when any listed value changes', 'Re-runs effects', 'Retries 3 times'], c: 1, why: 'It lets the boundary recover automatically, e.g. when the user navigates to another record.' },
    { q: 'Where should you put Suspense boundaries?', a: ['Only at the root', 'Around regions that can load independently, nested', 'Inside the fallback', 'Inside event handlers'], c: 1, why: 'Nested boundaries show the shell early and let slow parts fill in.' },
    { q: 'Which React 19 root option reports errors caught by error boundaries?', a: ['onError', 'onCaughtError', 'onRender', 'onHydrate'], c: 1, why: '<code>onCaughtError</code>, <code>onUncaughtError</code> and <code>onRecoverableError</code> are passed to createRoot/hydrateRoot.' },
  ],
  related: ['data-fetching', 'effects', 'routing', 'server-components', 'performance', 'react-19'],
});



