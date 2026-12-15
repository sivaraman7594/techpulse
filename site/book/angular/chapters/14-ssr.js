BOOK.add({
  id: 'rendering-approaches', part: 14, order: 1, icon: '🖥️', minutes: 45,
  title: 'Rendering approaches: CSR, SSR, SSG, hybrid',
  tagline: 'Where and when the HTML is produced: browser, server per request, build time, or a per-route mix with @angular/ssr.',
  summary: 'An Angular page can be turned into HTML in four places: in the <b>browser</b> (CSR), on a <b>server for each request</b> (SSR), <b>once at build time</b> (SSG / prerender), or <b>route by route</b> (hybrid). The choice changes your first paint, SEO, server cost and hosting. Modern Angular makes it a per-route setting (<code>RenderMode.Client</code>, <code>Server</code>, <code>Prerender</code>) in one config file, so you can mix them in the same app.',
  analogy: 'A bakery. <b>CSR</b> hands you a box of flour and a recipe (JavaScript) and you bake at home: slow first bite, but the bakery is cheap. <b>SSR</b> bakes each loaf to order: fresh and personal, but the bakery needs ovens running. <b>SSG</b> bakes a batch at dawn and puts loaves on a shelf: fastest and cheapest, but a loaf can be hours old. <b>Hybrid</b> is a bakery that does all three depending on the item.',
  points: [
    '<b>CSR</b>: empty shell + JS. Cheapest hosting (static files). Weak first paint and SEO. Fine for logged-in dashboards.',
    '<b>SSR</b>: Node renders the app per request, sends full HTML, the browser then <b>hydrates</b>. Best for fresh, personalised, SEO pages; costs server CPU and a runtime.',
    '<b>SSG / prerender</b>: HTML built once at deploy time. Fastest and cheapest (static host + CDN); content is as fresh as your last build.',
    '<b>Hybrid</b>: set the mode per route with <code>ServerRoute[]</code> and <code>RenderMode.Client | Server | Prerender</code>; wire it with <code>provideServerRendering(withRoutes(serverRoutes))</code>.',
    'Server code runs <b>without a browser</b>: no <code>window</code>, no <code>localStorage</code>. Use <code>isPlatformBrowser</code>, <code>afterNextRender</code> and <code>inject(DOCUMENT)</code>.',
    'The server waits for <b>app stability</b> (pending HTTP, router navigation) before serializing, so slow APIs become slow TTFB.',
    'Hosting follows the choice: static host for CSR/SSG, a Node (or edge/serverless) runtime for SSR. <b>Analog</b> is a Vite-based meta-framework alternative.',
  ],
  read: [
    { h: 'Four ways to produce HTML', p: `
      <table><tr><th></th><th>CSR</th><th>SSR</th><th>SSG (prerender)</th><th>Hybrid (per route)</th></tr>
      <tr><td><b>HTML produced</b></td><td>In the browser, after JS runs</td><td>On the server, per request</td><td>At build time, once</td><td>Each route picks one</td></tr>
      <tr><td><b>First response</b></td><td>Empty <code>&lt;app-root&gt;</code></td><td>Full page</td><td>Full page (a static file)</td><td>Mixed</td></tr>
      <tr><td><b>LCP / first paint</b></td><td>Slowest (JS, then data)</td><td>Fast, but TTFB includes render + API time</td><td>Fastest (CDN file)</td><td>Tuned per page</td></tr>
      <tr><td><b>SEO / link previews</b></td><td>Weak</td><td>Strong</td><td>Strong</td><td>Strong where needed</td></tr>
      <tr><td><b>Fresh / personalised data</b></td><td>Yes (client fetch)</td><td>Yes</td><td>No (rebuild to refresh)</td><td>Yes where SSR</td></tr>
      <tr><td><b>Hosting</b></td><td>Any static host</td><td>Node server, container, serverless/edge</td><td>Any static host</td><td>Needs a server if any route is SSR</td></tr>
      <tr><td><b>Cost at scale</b></td><td>Lowest</td><td>Highest (compute per request)</td><td>Lowest</td><td>Between</td></tr></table>
      <p><b>Rules of thumb:</b> marketing, docs, blog, catalogue pages that change daily or less: <b>SSG</b>. Product pages that change often or depend on the request (price by country, stock): <b>SSR</b> (ideally behind a short CDN cache). Logged-in dashboards with no SEO need: <b>CSR</b>. Most real apps are <b>hybrid</b>: prerender the public pages, SSR a few dynamic ones, leave the app area client-rendered.</p>
      <p>A fifth idea you will hear about is <b>ISR</b> (incremental static regeneration: static pages refreshed in the background). Angular does not ship a built-in ISR; you approximate it by putting a CDN with <code>stale-while-revalidate</code> in front of SSR, or by rebuilding/re-prerendering on a schedule or on a CMS webhook.</p>` },
    { h: 'How it works inside: what the server actually does', p: `
      <p>SSR is not a template engine. The <b>whole Angular application runs on the server</b>, on <code>@angular/platform-server</code>, which provides server implementations of the platform services (a server-side DOM, <code>Location</code>, the renderer). For each request:</p>
      <ol>
        <li><b>The request reaches the Node handler</b> (<code>server.ts</code>). The app engine (<code>AngularNodeAppEngine</code>) matches the URL against your server routes and the app's route table to decide the mode for this URL.</li>
        <li><b>Bootstrap a fresh application instance</b> for this request (a new injector tree, so state never leaks between users) using your <code>main.server.ts</code> bootstrap function with the server config (<code>provideServerRendering(...)</code>). Request data is available through injection tokens such as <code>REQUEST</code> and <code>RESPONSE_INIT</code>.</li>
        <li><b>Router navigates to the URL</b>, runs guards and resolvers, creates components. Constructors, <code>ngOnInit</code>, <code>httpResource</code>/<code>HttpClient</code> calls and effects run as normal. <b>Browser-only hooks do not run</b>: <code>afterNextRender</code> and <code>afterEveryRender</code> callbacks are skipped on the server.</li>
        <li><b>Wait for stability.</b> Angular tracks outstanding work (in-flight HTTP requests, router navigation, <code>PendingTasks</code>, macrotasks in zone apps). When the app is stable, the page is considered ready. A request that never completes means a request that never answers (timeouts matter).</li>
        <li><b>Serialize.</b> The server DOM is turned into a string. Angular also writes: <b>hydration annotations</b> (<code>ngh</code> attributes describing the view structure), a <b>TransferState</b> JSON script containing cached HTTP responses and anything you stored, and, if enabled, the <b>event-replay</b> script. It may inline critical CSS and add preload links.</li>
        <li><b>Send the HTML</b> with status and headers (you can set both per route). The server instance is destroyed.</li>
        <li><b>Browser</b> paints the HTML immediately (before any JS), downloads the bundle, bootstraps and <b>hydrates</b>: it reuses the existing DOM instead of recreating it (next chapter).</li>
      </ol>
      <p><b>What the Live diagram shows:</b> a CDN in front, a cheap static path (prerendered files) and an expensive dynamic path (Node render plus API). When traffic rises, the SSR server saturates first; static files do not. That is the real architectural difference between the approaches.</p>
      <p><b>SSG is the same engine run at build time.</b> <code>ng build</code> starts the server renderer for each prerender route, writes <code>index.html</code> files, and ships them as static assets (output mode <code>static</code>), or alongside a server (output mode <code>server</code>) where the engine serves a prerendered file when one exists for the URL.</p>` },
    { h: 'Setting it up with @angular/ssr', p: `
      <p>New project, or add to an existing one (the schematic creates the files below and updates <code>angular.json</code>):</p>
<pre><code>ng new shop --ssr          # new app with SSR (the CLI also asks about SSG/prerendering)
ng add @angular/ssr        # existing app</code></pre>
      <p>The key files (names as generated in recent versions):</p>
<pre><code>src/main.ts                 // browser bootstrap (provideClientHydration lives in app.config.ts)
src/main.server.ts          // server bootstrap
src/app/app.config.ts       // shared providers: router, http, hydration
src/app/app.config.server.ts// server-only providers: provideServerRendering(withRoutes(serverRoutes))
src/app/app.routes.server.ts// per-route render modes
src/server.ts               // the Node (Express) request handler</code></pre>
<pre><code>// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch()),              // fetch is the recommended backend on the server
    provideClientHydration(withEventReplay()),   // reuse server DOM + replay early clicks
  ],
};

// app.config.server.ts
const serverConfig: ApplicationConfig = {
  providers: [provideServerRendering(withRoutes(serverRoutes))],
};
export const config = mergeApplicationConfig(appConfig, serverConfig);</code></pre>
      <p>Build and run: <code>ng build</code> then <code>node dist/shop/server/server.mjs</code> (the exact output folder and entry name depend on your project and CLI version; the generated <code>package.json</code> has a <code>serve:ssr:shop</code> script). In <code>ng serve</code> SSR is on by default for apps created with <code>--ssr</code>.</p>` },
    { h: 'Route-level render modes (server routes)', p: `
      <p>Instead of one global switch, a <code>ServerRoute[]</code> array assigns a <b>render mode to each URL pattern</b>. It is separate from your <code>Routes</code> (client router) so you can describe server behaviour without touching UI routing. First match wins, so put specific paths before the <code>'**'</code> catch-all.</p>
<pre><code>// app.routes.server.ts
import { RenderMode, ServerRoute, PrerenderFallback } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },                       // home: built once
  { path: 'about', renderMode: RenderMode.Prerender },
  {
    path: 'products/:id',                                                // a page per product, built at deploy time
    renderMode: RenderMode.Prerender,
    async getPrerenderParams() {
      const ids = await fetchAllProductIds();                            // runs at build time, may use inject()
      return ids.map(id =&gt; ({ id }));                                   // [{ id: '1' }, { id: '2' }, ...]
    },
    fallback: PrerenderFallback.Server,                                  // ids not known at build: render on demand
  },
  { path: 'cart', renderMode: RenderMode.Server, headers: { 'Cache-Control': 'no-store' } },  // per request
  { path: 'account/**', renderMode: RenderMode.Client },                 // shell only, browser renders
  { path: '**', renderMode: RenderMode.Server },
];</code></pre>
      <table><tr><th>Mode</th><th>Meaning</th><th>Needs a server at runtime?</th></tr>
      <tr><td><code>RenderMode.Client</code></td><td>CSR for this route: the server sends the app shell only</td><td>No (static file)</td></tr>
      <tr><td><code>RenderMode.Server</code></td><td>SSR per request</td><td>Yes</td></tr>
      <tr><td><code>RenderMode.Prerender</code></td><td>SSG: rendered at build time; parameterised routes need <code>getPrerenderParams()</code></td><td>No, unless the route has a <code>Server</code> fallback</td></tr></table>
      <p>Other per-route options include <code>status</code> and <code>headers</code> (for example a 404 or cache headers). The <code>fallback</code> for prerendered parameterised routes decides what happens to a URL you did not list: <code>PrerenderFallback.Server</code> renders it on demand, <code>Client</code> serves the CSR shell, <code>None</code> returns a 404. Check the <code>@angular/ssr</code> API page for the full property list of your version.</p>
      <p><b>Output mode</b> (in <code>angular.json</code>, <code>outputMode</code> of the application builder): <code>"static"</code> produces only files for a static host (valid when every route is Client or Prerender); <code>"server"</code> also produces the Node server. If your server routes need a runtime and you picked static, the build tells you.</p>` },
    { h: 'Browser-only code, platform checks and request data', p: `
      <p>Code that touches <code>window</code>, <code>document</code>, <code>localStorage</code>, <code>navigator</code>, <code>matchMedia</code> or a DOM-measuring library will throw on the server (<code>ReferenceError: window is not defined</code>). Four rules:</p>
      <ol>
        <li><b>Prefer <code>afterNextRender</code> / <code>afterEveryRender</code></b> for anything that needs the real DOM or the browser (measuring sizes, initialising a chart, focusing an element). They run <b>only in the browser, after Angular rendered</b>, so they are the modern replacement for most platform checks. You must call them in an injection context (constructor or a field initialiser).</li>
        <li><b>Use <code>isPlatformBrowser(inject(PLATFORM_ID))</code></b> (and <code>isPlatformServer</code>) for branching logic, such as reading <code>localStorage</code> only in the browser.</li>
        <li><b>Inject <code>DOCUMENT</code></b> (<code>inject(DOCUMENT)</code>) instead of the global <code>document</code>: the token is the server DOM on the server.</li>
        <li><b>Do not render different content</b> on server and client in the main render path (dates by timezone, random ids, <code>Math.random()</code>, user agent): it causes hydration mismatches. Defer the difference to <code>afterNextRender</code> or store the value in TransferState.</li>
      </ol>
<pre><code>@Component({ selector: 'app-theme-toggle', template: \`&lt;button (click)="flip()"&gt;{{ theme() }}&lt;/button&gt;\` })
export class ThemeToggle {
  private doc = inject(DOCUMENT);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  theme = signal('light');                     // same value on server and client for the first render

  constructor() {
    afterNextRender(() =&gt; {                    // browser only, after the first render
      const saved = localStorage.getItem('theme');
      if (saved) this.theme.set(saved);
    });
  }
  flip() {
    this.theme.update(t =&gt; (t === 'light' ? 'dark' : 'light'));
    if (this.isBrowser) localStorage.setItem('theme', this.theme());
    this.doc.documentElement.dataset['theme'] = this.theme();
  }
}</code></pre>
      <p><b>Request data on the server:</b> inject <code>REQUEST</code> (and <code>RESPONSE_INIT</code> to set status/headers, <code>REQUEST_CONTEXT</code> for values your server passes in) from <code>@angular/core</code>. Use it to forward cookies or an auth header to your API during SSR, and never to build output that differs from what the client can reproduce. <b>HTTP during SSR</b>: relative URLs are resolved against the incoming request origin; use an interceptor to forward authentication; the HTTP transfer cache (hydration chapter) prevents the same call from being repeated in the browser.</p>` },
    { h: 'The Node/Express server', p: `
      <p><code>server.ts</code> is plain Node code. The CLI generates this shape (names as in recent versions; check your generated file):</p>
<pre><code>import { AngularNodeAppEngine, createNodeRequestHandler, isMainModule, writeResponseToNodeResponse } from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

const browserDist = join(import.meta.dirname, '../browser');
const app = express();
const angularApp = new AngularNodeAppEngine();

// 1. static files with long cache (hashed names)
app.use(express.static(browserDist, { maxAge: '1y', index: false, redirect: false }));

// 2. everything else goes through Angular
app.use((req, res, next) =&gt; {
  angularApp.handle(req)                                   // returns a Response (Web standard) or null
    .then(response =&gt; (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

if (isMainModule(import.meta.url)) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, () =&gt; console.log('SSR server on ' + port));
}

export const reqHandler = createNodeRequestHandler(app);   // for serverless / dev-server integration</code></pre>
      <p><b>Why it is built on <code>Request</code>/<code>Response</code>:</b> <code>AngularAppEngine</code> (in <code>@angular/ssr</code>) is runtime-agnostic: it takes a Web <code>Request</code> and returns a Web <code>Response</code>, so the same app can run on Node, Deno, Bun or an edge runtime. <code>AngularNodeAppEngine</code> wraps it for Node's <code>IncomingMessage</code>. For a serverless platform you export a handler that calls <code>angularApp.handle(request)</code>.</p>
      <p><b>Operate it like any Node service:</b> health endpoint, <code>PORT</code> from env, gzip/Brotli (usually at the CDN/reverse proxy), graceful shutdown, structured logs, request timeouts, memory limits (a leaking component can exhaust the server: a leak is amplified by every request), one instance per core or container autoscaling, and <b>cache</b> the output of public pages at a CDN with <code>Cache-Control: s-maxage=60, stale-while-revalidate=300</code> (set in the server route headers or middleware).</p>` },
    { h: 'Hosting implications', p: `
      <table><tr><th>Your choice</th><th>What you deploy</th><th>Where</th><th>Watch out</th></tr>
      <tr><td>All CSR or all prerendered (<code>outputMode: static</code>)</td><td>A folder of files</td><td>Any static host + CDN (Azure Static Web Apps, Firebase Hosting, Netlify, Cloudflare Pages, S3 + CDN, nginx)</td><td>SPA fallback rule for client routes; headers for caching</td></tr>
      <tr><td>SSR (any route <code>Server</code>)</td><td>Static files + a Node server</td><td>Container or PaaS (App Service, Cloud Run, Container Apps, Kubernetes), a VM, or a serverless/edge function</td><td>Cold starts, memory, scaling, TTFB near the API, <b>cost per request</b></td></tr>
      <tr><td>Hybrid</td><td>Same as SSR but most pages never hit the server</td><td>CDN in front, origin serves only dynamic routes</td><td>Cache keys, cookies that vary the response, purging prerendered files on deploy</td></tr></table>
      <ul>
        <li><b>Put the server close to your API</b> (same region): SSR makes the API calls server-side, so latency between them adds to every page.</li>
        <li><b>Always use a CDN</b>: it serves the hashed assets and can cache prerendered and short-lived SSR HTML. A SSR server that serves JS/CSS files itself wastes its CPU.</li>
        <li><b>Security:</b> SSR runs your code with your server's secrets and network access. Validate the incoming <code>Host</code> header (Angular's engine checks allowed hosts; configure the allowed list for your domains in recent versions) and do not forward arbitrary user URLs to server-side HTTP (SSRF).</li>
        <li>The Budget tab compares the monthly bill of a static host against an always-on SSR server and pay-per-request SSR.</li>
      </ul>` },
    { h: 'Analog and other meta-frameworks', p: `
      <p><b>Analog</b> (analogjs.org) is a community meta-framework for Angular built on Vite and Nitro. It adds what Angular itself does not prescribe: <b>file-based routing</b> (files under <code>src/app/pages</code> become routes), <b>API routes</b> (server endpoints in the same repo), content collections (markdown), SSR and SSG with a single config, and deployment presets for many hosts (Node, Netlify, Vercel, Cloudflare, Azure and others via Nitro). It uses the Angular compiler and runs standard Angular components, so your skills and libraries carry over.</p>
      <table><tr><th>Approach</th><th>Choose when</th></tr>
      <tr><td><b><code>@angular/ssr</code> (official)</b></td><td>You want the Angular CLI workflow, route-level render modes, official support and the least extra tooling. <b>Recommended default.</b></td></tr>
      <tr><td><b>Analog</b></td><td>You want file-based routing, built-in API routes, content/blog features, or a Vite-first toolchain and are happy with a community-maintained framework.</td></tr>
      <tr><td><b>Plain CSR + a separate API</b></td><td>Authenticated app, no SEO needs, you want the simplest hosting.</td></tr>
      <tr><td><b>Prerender with a script / a static site generator</b> (legacy tools such as Scully)</td><td>You are maintaining an older project. For new work prefer <code>RenderMode.Prerender</code>.</td></tr></table>
      <p>Whichever you pick, the rendering concepts in this chapter (server runs the app, stability, serialization, hydration) are the same.</p>` },
    { h: 'Choosing and measuring', p: `
      <ol>
        <li><b>Start from the page type</b> (see the decision tree), not from the framework feature.</li>
        <li><b>Measure TTFB and LCP</b> before/after: SSR often improves LCP but can <b>worsen TTFB</b> if the render waits on slow APIs. Stream or cache, or move data fetching to the edge.</li>
        <li><b>Watch hydration cost</b>: SSR HTML paints early but the page is not interactive until the bundle downloads and hydrates; use <code>@defer</code> plus incremental hydration to cut that.</li>
        <li><b>Keep server and client equal</b>: the same code path produces the same DOM; differences belong in <code>afterNextRender</code>.</li>
        <li><b>Test the server build</b>: run <code>node dist/.../server.mjs</code> locally and <code>curl</code> the URL; View Source should contain your content.</li>
      </ol>
      <p class="note"><b>Do not adopt SSR just because it is fashionable.</b> A logged-in internal dashboard gains little from it and pays in operations. For a public catalogue or content site it is usually worth it.</p>` },
  ],
  terms: [
    ['CSR', 'Client-side rendering: the browser builds the DOM from JavaScript.'],
    ['SSR', 'Server-side rendering: a server runs the app per request and returns HTML.'],
    ['SSG / prerender', 'Static site generation: HTML produced at build time for known routes.'],
    ['Hybrid rendering', 'Different render modes for different routes in the same app.'],
    ['ServerRoute', 'An entry of the server-routes config: <code>{ path, renderMode, ... }</code> from <code>@angular/ssr</code>.'],
    ['RenderMode', 'Enum with <code>Client</code>, <code>Server</code> and <code>Prerender</code>.'],
    ['getPrerenderParams', 'Function on a prerender route that returns the parameter sets (ids) to build pages for.'],
    ['provideServerRendering', 'Provider function for the server config; takes <code>withRoutes(serverRoutes)</code>.'],
    ['AngularNodeAppEngine', 'Engine class that turns a Node request into a rendered Angular response (<code>@angular/ssr/node</code>).'],
    ['platform-server', 'Angular platform package that provides the server implementation of DOM, Location and renderer.'],
    ['TTFB', 'Time to first byte; includes server render time in SSR.'],
    ['Hydration', 'Reusing the server-rendered DOM in the browser and attaching behaviour instead of rebuilding.'],
    ['afterNextRender', 'Registers a callback that runs once, in the browser only, after the next render.'],
    ['PLATFORM_ID', 'Injection token identifying the platform (<code>browser</code> or <code>server</code>); used by <code>isPlatformBrowser</code>.'],
    ['ISR', 'Incremental static regeneration: static pages refreshed in the background; approximated with CDN stale-while-revalidate.'],
    ['Analog', 'Community Vite/Nitro based meta-framework for Angular with file-based routing and API routes.'],
  ],
  links: [
    ['angular.dev: Server and hybrid rendering', 'https://angular.dev/guide/ssr'],
    ['angular.dev: Hybrid rendering', 'https://angular.dev/guide/hybrid-rendering'],
    ['angular.dev: Prerendering (SSG)', 'https://angular.dev/guide/prerendering'],
    ['angular.dev: Hydration', 'https://angular.dev/guide/hydration'],
    ['angular.dev: afterNextRender', 'https://angular.dev/api/core/afterNextRender'],
    ['Analog', 'https://analogjs.org'],
    ['web.dev: Rendering on the web', 'https://web.dev/articles/rendering-on-the-web'],
  ],
  related: ['hydration', 'performance', 'defer-lazy', 'deploy-hosting', 'http-client', 'routing'],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'req', title: 'Request path: static vs SSR', vb: [360, 560],
      labels: { sent: 'page requests', done: 'pages served', waiting: 'waiting', retry: 'retries', dlq: 'fallbacks', failed: 'errors' },
      desc: 'Every request hits the CDN. <b>Prerendered and static pages</b> are served straight from storage; <b>SSR pages</b> go to the Node server, which renders the app and calls the API. Raise the traffic or slow the API to see which path saturates.',
      normal: 'Normal day: most requests are served by the CDN, a few reach the SSR server.',
      zones: [{ label: 'Edge', x: 8, y: 80, w: 344, h: 80, tone: 'ext' }, { label: 'Your origin', x: 8, y: 176, w: 344, h: 270, tone: 'net' }],
      nodes: [
        { id: 'user', label: 'Browser', sub: 'GET /products/7', icon: '📱', x: 180, y: 44, kind: 'source', rate: 2,
          info: { what: 'A visitor, a crawler or a link-preview bot requesting a URL.' } },
        { id: 'cdn', label: 'CDN', sub: 'cache + assets', icon: '🌐', x: 180, y: 120, conc: 20, cap: 30,
          info: { what: 'Serves hashed JS/CSS, prerendered HTML and (if you set <code>s-maxage</code>) cached SSR responses. Forwards misses to the origin.', how: ['Cache-Control per route from the server config'] } },
        { id: 'static', label: 'Static HTML', sub: 'prerendered files', icon: '📄', x: 75, y: 210, w: 96, conc: 20, cap: 40,
          info: { what: 'Files produced at build time by <code>RenderMode.Prerender</code>. No compute per request.', how: ['Refreshed on the next build'], see: 'deploy-hosting' } },
        { id: 'ssr', label: 'Node SSR', sub: 'AngularNodeAppEngine', icon: '🟩', x: 285, y: 210, w: 96, conc: 3, cap: 2.5, maxWait: 6,
          info: { what: 'Bootstraps a fresh app instance for the request, navigates the router, waits for stability, serializes HTML. CPU-bound.', how: ['Scale out with instances', 'Cache responses at the CDN'], breaks: ['Slow API makes every render slow', 'Saturated: requests rejected (503) or queued'], see: 'rendering-approaches' } },
        { id: 'api', label: 'API', sub: 'products, stock', icon: '🗄️', x: 285, y: 300, w: 96, kind: 'ext', conc: 6, cap: 8,
          info: { what: 'Your backend. SSR calls it server-side (same region helps), and the answers are written into TransferState.', breaks: ['Slow or down: SSR waits (TTFB grows) or renders an error page'] } },
        { id: 'html', label: 'HTML response', sub: 'content + ngh + state', icon: '🧾', x: 180, y: 370, w: 110, fanout: false, conc: 20, cap: 40,
          info: { what: 'Full HTML with hydration annotations and a TransferState script. The browser paints this before JS arrives.' } },
        { id: 'hyd', label: 'Hydrate', sub: 'JS boots, attaches', icon: '💧', x: 180, y: 440, w: 96, conc: 4, cap: 4,
          info: { what: 'The bundle downloads, Angular bootstraps, matches existing DOM and attaches listeners.', see: 'hydration' } },
        { id: 'live', label: 'Interactive', sub: 'app is live', icon: '✅', x: 180, y: 510, kind: 'store', conc: 20, cap: 40,
          info: { what: 'Clicks work, signals update the DOM, client routing takes over.' } },
        { id: 'shell', label: 'CSR fallback', sub: 'empty shell', icon: '🪫', x: 55, y: 370, w: 90, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'When the SSR server cannot answer, you can serve the client-render shell (or a static error page): slower, but the user still gets the app.', how: ['Configure at the CDN/proxy or per route with <code>RenderMode.Client</code>'] } },
      ],
      links: [
        { from: 'user', to: 'cdn', label: 'GET' },
        { from: 'cdn', to: 'static', w: 4, label: 'hit' },
        { from: 'cdn', to: 'ssr', w: 1, label: 'miss' },
        { from: 'ssr', to: 'api', sync: true, label: 'fetch' },
        { from: 'ssr', to: 'html', via: [[335, 370]] },
        { from: 'static', to: 'html', via: [[75, 300], [130, 340]] },
        { from: 'html', to: 'hyd', label: 'JS' },
        { from: 'hyd', to: 'live' },
        { from: 'ssr', to: 'shell', fail: true, label: 'overload', via: [[340, 250], [340, 340], [55, 340]] },
      ],
      scenarios: [
        { id: 'slowapi', label: 'Slow API', slow: { api: 0.15 }, desc: '<b>The API is slow.</b> The SSR render waits for it (stability), so TTFB for SSR pages grows and the server\'s render slots stay busy. Static pages are unaffected. Fix: cache API data, prerender more, stream, set timeouts.' },
        { id: 'peak', label: 'Traffic ×6', load: 6, desc: '<b>A campaign.</b> The CDN and static files absorb it; the single SSR instance saturates: queue, then rejections and fallbacks. Fix: more instances, CDN caching of SSR output (<code>s-maxage</code>), prerender the hot pages.' },
        { id: 'ssrdown', label: 'SSR server down', down: ['ssr'], desc: '<b>The Node server is down.</b> Prerendered pages still work (static files); dynamic ones fail over to the CSR shell or error. This is the resilience argument for hybrid.' },
      ],
    },
    {
      id: 'build', title: 'Build time: prerender (SSG)', vb: [360, 440],
      labels: { sent: 'routes', done: 'pages built', waiting: 'waiting', retry: 'retries', dlq: 'failed routes', failed: 'dropped' },
      desc: 'At <code>ng build</code> the CLI lists your <b>prerender routes</b>, calls <code>getPrerenderParams()</code> for parameterised ones, renders each URL with the same engine as the server, and writes one <code>index.html</code> per route. A failing route (API down at build time) breaks that page.',
      normal: 'Normal build: every route renders and a static file is produced.',
      zones: [{ label: 'CI build machine', x: 8, y: 8, w: 344, h: 370, tone: 'net' }],
      nodes: [
        { id: 'routes', label: 'Server routes', sub: 'RenderMode.Prerender', icon: '🗺️', x: 180, y: 46, kind: 'source', rate: 1,
          info: { what: 'Routes from <code>app.routes.server.ts</code> marked <code>Prerender</code>, plus the router\'s static paths.' } },
        { id: 'params', label: 'Prerender params', sub: 'getPrerenderParams()', icon: '🧮', x: 180, y: 120, conc: 4, cap: 6,
          info: { what: 'Expands <code>products/:id</code> into a list of concrete URLs. It runs at build time and can call your API or read files.', breaks: ['If it returns 10,000 ids the build renders 10,000 pages'] } },
        { id: 'render', label: 'Render engine', sub: 'same as SSR', icon: '⚙️', x: 180, y: 194, w: 96, conc: 3, cap: 3,
          info: { what: 'Boots the app per URL, waits for stability, serializes. Exactly the SSR path, run once.' } },
        { id: 'api', label: 'API / CMS', sub: 'build-time data', icon: '🗄️', x: 290, y: 194, w: 96, kind: 'ext', conc: 5, cap: 6,
          info: { what: 'The data source called while rendering. Must be reachable from CI.' } },
        { id: 'files', label: 'index.html files', sub: 'dist/browser', icon: '📂', x: 180, y: 270, w: 110, kind: 'store', conc: 10, cap: 30,
          info: { what: 'One file per route plus the shared JS/CSS. Upload to any static host.' } },
        { id: 'bad', label: 'Failed route', sub: 'build error', icon: '💥', x: 180, y: 340, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'A route that could not render (exception, timeout, API error). By default this fails the build.' } },
      ],
      links: [
        { from: 'routes', to: 'params' },
        { from: 'params', to: 'render', label: 'URLs' },
        { from: 'render', to: 'api', sync: true, label: 'fetch' },
        { from: 'render', to: 'files', label: 'write' },
        { from: 'render', to: 'bad', fail: true, label: 'error', via: [[100, 194], [100, 340]] },
      ],
      scenarios: [
        { id: 'apiout', label: 'API down in CI', down: ['api'], desc: '<b>The API is unreachable during the build.</b> Pages that need data fail to prerender. Fix: make the data source reliable in CI, use a content snapshot, or fall back to <code>RenderMode.Client</code> for that route.' },
        { id: 'many', label: 'Many pages', load: 6, desc: '<b>Thousands of product pages.</b> Build time grows with page count. Prerender the popular ones and let <code>PrerenderFallback.Server</code> handle the long tail on demand.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- flows
  flows: [
    {
      title: 'One SSR request, end to end', diagram: 'req',
      steps: [
        { t: 'The URL arrives at the CDN', links: ['user>cdn'], d: '<p>DNS leads to the edge. The CDN looks for a cached object (a hashed asset, a prerendered file, or a cached SSR response).</p>' },
        { t: 'Static or dynamic?', links: ['cdn>static', 'cdn>ssr'], d: '<p>A hit for a prerendered route is served directly. A miss for an <code>RenderMode.Server</code> route is forwarded to the Node origin.</p>', tip: 'Set <code>Cache-Control: s-maxage=60, stale-while-revalidate=300</code> on SSR routes that are the same for everyone.' },
        { t: 'The app runs on the server', links: ['ssr>api'], d: '<p>The engine bootstraps a new app instance, navigates the router, runs resolvers and components. Their HTTP calls go to the API; responses are recorded so they can be transferred to the browser.</p>', warn: 'The render waits for the slowest call: SSR turns API latency into TTFB.' },
        { t: 'The page is serialized', links: ['ssr>html', 'static>html'], d: '<p>When the app is stable, the DOM becomes a string, with hydration annotations, TransferState JSON and (optionally) the event-replay script.</p>' },
        { t: 'The browser paints at once', links: ['html>hyd'], d: '<p>Content is visible before any JavaScript runs (good for LCP and crawlers). The JS bundle downloads in parallel.</p>' },
        { t: 'Hydration', links: ['hyd>live'], d: '<p>The bundle runs, Angular reuses the DOM, attaches listeners and takes over. Clicks made earlier can be replayed if event replay is enabled.</p>' },
        { t: 'If the server is overloaded', links: ['ssr>shell'], d: '<p>A saturated or failing SSR server can fall back to the CSR shell: slower but functional. Plan for it before the campaign, not during.</p>' },
      ],
    },
    {
      title: 'What prerendering does at build time', diagram: 'build',
      steps: [
        { t: 'Collect routes', links: ['routes>params'], d: '<p>The builder reads <code>serverRoutes</code> and finds those with <code>RenderMode.Prerender</code>.</p>' },
        { t: 'Expand parameters', links: ['params>render'], d: '<p>For <code>products/:id</code>, <code>getPrerenderParams()</code> returns <code>[{ id: "1" }, ...]</code>; each becomes a URL to render.</p>' },
        { t: 'Render each URL', links: ['render>api'], d: '<p>The same server engine runs per URL and calls the data source (it must be reachable from CI).</p>' },
        { t: 'Write files', links: ['render>files'], d: '<p>Output is a static file per route. Upload to a static host or let the Node server serve them.</p>' },
        { t: 'Handle failures', links: ['render>bad'], d: '<p>An exception or timeout fails the build, which is a good thing: you find out before users do.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'The real choices, with cost and risk. Most apps combine two or three.',
    cols: ['', 'CSR', 'SSR (RenderMode.Server)', 'SSG (RenderMode.Prerender)', 'Hybrid', 'Analog', 'SSR + CDN cache (ISR-like)'],
    rows: [
      ['First paint', 'Slow', 'Fast', 'Fastest', 'Tuned per route', 'Fast (SSR/SSG)', 'Fast, repeat hits instant'],
      ['SEO', 'Weak', 'Strong', 'Strong', 'Strong where needed', 'Strong', 'Strong'],
      ['Data freshness', 'Live', 'Live', 'At build time', 'Per route', 'Per route', 'Seconds to minutes old'],
      ['Hosting', 'Static', 'Node / container / edge', 'Static', 'Node for dynamic routes', 'Nitro presets (Node, edge, static)', 'Node + CDN'],
      ['Cost', 'Lowest', 'Highest', 'Lowest', 'Medium', 'Depends on preset', 'Medium (cache absorbs load)'],
      ['Complexity', 'Lowest', 'Medium (server, platform checks, hydration)', 'Low-medium (build data)', 'Medium', 'Medium (new framework layer)', 'Medium (cache invalidation)'],
    ],
    best: [
      { name: 'CSR', when: 'Authenticated dashboards and internal tools where SEO is irrelevant and hosting simplicity wins.' },
      { name: 'SSR', when: 'Public pages with per-request data (price by country, availability) that need SEO and a fast first paint.' },
      { name: 'SSG (prerender)', when: 'Content that changes rarely (marketing, docs, blog, catalogue): the cheapest and fastest option. <b>Default for public pages.</b>' },
      { name: 'Hybrid (recommended default for public apps)', when: 'Prerender public pages, SSR the few dynamic ones, CSR the logged-in area. One <code>serverRoutes</code> file.' },
      { name: 'Analog', when: 'You want file-based routing and API routes in one Vite-based project and accept a community framework.' },
      { name: 'SSR behind a CDN cache', when: 'Frequently visited dynamic pages that can be a minute old: you pay compute once per window, not per visitor.' },
    ],
  },
  decide: {
    title: 'Which rendering mode for this route?', start: 'q1',
    nodes: {
      q1: { q: 'Is the page <b>public</b> and should search engines / link previews see its content?', a: [['Yes', 'q2'], ['No, it is behind login', 'rCsr']] },
      q2: { q: 'Is the content the <b>same for every visitor</b> and OK to be as old as the last deploy?', a: [['Yes', 'q3'], ['No: per request, per user or live', 'q4']] },
      q3: { q: 'Is the list of URLs known at build time (or can you list them)?', a: [['Yes', 'rPre'], ['No, too many or unknown', 'rPreFallback']] },
      q4: { q: 'Can it be cached at a CDN for 30 to 300 seconds?', a: [['Yes', 'rSsrCache'], ['No, per-user', 'rSsr']] },
      rCsr: { r: 'RenderMode.Client', why: 'Static files only: simplest hosting. Add a loading skeleton and <code>@defer</code> to keep the first paint decent.' },
      rPre: { r: 'RenderMode.Prerender (+ getPrerenderParams)', why: 'Static files, best performance and cost. Rebuild on content change (webhook).' },
      rPreFallback: { r: 'Prerender the popular pages, <code>fallback: PrerenderFallback.Server</code> for the rest', why: 'The long tail is rendered on demand; popular pages stay static.' },
      rSsrCache: { r: 'RenderMode.Server + <code>Cache-Control: s-maxage</code> at the CDN', why: 'Dynamic, but compute happens once per cache window rather than per visitor.' },
      rSsr: { r: 'RenderMode.Server, <code>no-store</code>', why: 'Per-user HTML needs a render per request. Keep the render cheap and the API near.' },
    },
  },

  // ---------------------------------------------------------------- budget (money)
  cost: {
    intro: 'Monthly <b>hosting cost</b> of the same site on four architectures. Prices are rough pay-as-you-go list prices (USD) and change; edit them. The point is the <i>shape</i>: static is almost flat, SSR scales with instances or requests.',
    inputs: [
      { id: 'views', label: 'Page views per month', min: 1e4, max: 5e7, val: 1e6, log: true, unit: '/month' },
      { id: 'kb', label: 'Average transfer per page view', min: 100, max: 3000, val: 900, log: true, unit: 'KB' },
      { id: 'ssrshare', label: 'Share of views that need SSR (cache misses)', min: 0, max: 100, val: 15, unit: '%' },
      { id: 'inst', label: 'SSR instances needed (always on)', min: 1, max: 20, val: 2, unit: 'instances' },
    ],
    plans: [
      { name: 'Static host (e.g. Static Web Apps Standard)', note: 'CSR or full prerender', items: [
        { label: 'Hosting plan (flat, about)', unit: 'plan', price: 9, qty: v => 1 },
        { label: 'Egress above about 100 GB included', unit: 'GB', price: 0.15, qty: v => Math.max(0, v.views * v.kb / 1e6 - 100) },
      ] },
      { name: 'Object storage + CDN', note: 'static files', items: [
        { label: 'Storage and requests (about)', unit: 'month', price: 2, qty: v => 1 },
        { label: 'CDN egress', unit: 'GB', price: 0.08, qty: v => v.views * v.kb / 1e6 },
      ] },
      { name: 'SSR on always-on app instances + CDN', note: 'e.g. App Service / container, 2 vCPU class', items: [
        { label: 'Instance (about 2 vCPU, per month)', unit: 'instance', price: 60, qty: v => v.inst },
        { label: 'CDN egress for assets and cached HTML', unit: 'GB', price: 0.08, qty: v => v.views * v.kb / 1e6 },
      ] },
      { name: 'SSR serverless (pay per request) + CDN', note: 'cold starts possible', items: [
        { label: 'Invocations for SSR views (about per million)', unit: 'million', price: 1.2, qty: v => v.views * v.ssrshare / 100 / 1e6 },
        { label: 'Compute time (about 200 ms at 0.5 GB per SSR view)', unit: 'GB-s', price: 0.000017, qty: v => v.views * v.ssrshare / 100 * 0.1 },
        { label: 'CDN egress', unit: 'GB', price: 0.08, qty: v => v.views * v.kb / 1e6 },
      ] },
    ],
    tips: [
      'A CDN cache hit costs almost nothing; every SSR render costs CPU. Raising the cache hit rate is the cheapest "scaling".',
      'Prerendering the top 100 pages often removes 80 percent of SSR load.',
      'Egress (the bytes you send) is usually the biggest variable cost on a static site: image optimisation pays back directly.',
      'Always-on instances have a floor cost even at zero traffic; serverless has none but adds cold starts. Compare at your real traffic, not the peak.',
      'Static host free tiers are great for prototypes; check their limits (bandwidth, build minutes, custom domains) before a launch.',
    ],
  },

  // ---------------------------------------------------------------- try it
  playground: [
    {
      title: 'Platform checks and afterNextRender',
      desc: 'Shows the patterns that keep a component safe for SSR: read the platform with <code>PLATFORM_ID</code>, use <code>inject(DOCUMENT)</code>, and put browser-only work in <code>afterNextRender</code>. The playground runs in a browser, so the platform says "browser"; on the server <code>afterNextRender</code> would be skipped and the value would stay at its default.',
      try: ['Read the Console for the order: constructor, then render, then afterNextRender.', 'Replace the <code>afterNextRender</code> callback with direct <code>window.innerWidth</code> in the constructor and imagine it on the server.', 'Add <code>afterEveryRender</code> to log every render.', 'Store the width in a signal and display it with <code>@if</code>.'],
      code: `import { Component, signal, afterNextRender, inject, PLATFORM_ID, ElementRef } from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';

@Component({
  selector: 'app-root',
  template: \`
    <p>Platform: <b>{{ platform }}</b></p>
    <p>Title from DOCUMENT: <b>{{ title }}</b></p>
    <p>Width (set after render, browser only): <b>{{ width() ?? 'not available yet' }}</b></p>
    <div #box style="width: 50%; background: #e0f2fe; padding: 8px">measured box</div>
  \`,
})
export class App {
  private doc = inject(DOCUMENT);
  private el = inject(ElementRef);
  platform = isPlatformBrowser(inject(PLATFORM_ID)) ? 'browser' : 'server';
  title = this.doc.title || '(empty title)';
  width = signal<number | null>(null);

  constructor() {
    console.log('1. constructor runs on server and browser');
    afterNextRender(() => {
      console.log('3. afterNextRender runs in the browser only');
      this.width.set(Math.round((this.el.nativeElement as HTMLElement).getBoundingClientRect().width));
    });
  }
  ngOnInit() { console.log('2. ngOnInit runs on server and browser'); }
}` },
    {
      title: 'Render-mode planner (generates serverRoutes)',
      desc: 'Answer three questions per route and the planner suggests a <code>RenderMode</code> and prints the matching <code>app.routes.server.ts</code> lines. It is a small decision function you can reuse in review. Edit the rules to match your team policy.',
      try: ['Toggle "personalised" for /cart and watch it move to Server with no-store.', 'Add a route with a large number of ids and see the fallback suggestion.', 'Change the rule so every public route prerenders when updated daily.', 'Add a column for cache seconds.'],
      code: `import { Component, signal, computed } from '@angular/core';

interface R { path: string; seo: boolean; personal: boolean; many: boolean; }

function planFor(r: R): string {
  if (!r.seo) return "{ path: '" + r.path + "', renderMode: RenderMode.Client }";
  if (r.personal) return "{ path: '" + r.path + "', renderMode: RenderMode.Server, headers: { 'Cache-Control': 'no-store' } }";
  if (r.many) return "{ path: '" + r.path + "', renderMode: RenderMode.Prerender, getPrerenderParams, fallback: PrerenderFallback.Server }";
  return "{ path: '" + r.path + "', renderMode: RenderMode.Prerender }";
}

@Component({
  selector: 'app-root',
  template: \`
    <table>
      <tr><th>path</th><th>SEO?</th><th>personalised?</th><th>many pages?</th></tr>
      @for (r of routes(); track r.path; let i = $index) {
        <tr>
          <td>{{ r.path }}</td>
          <td><input type="checkbox" [checked]="r.seo" (change)="toggle(i, 'seo')"></td>
          <td><input type="checkbox" [checked]="r.personal" (change)="toggle(i, 'personal')"></td>
          <td><input type="checkbox" [checked]="r.many" (change)="toggle(i, 'many')"></td>
        </tr>
      }
    </table>
    <pre>{{ output() }}</pre>
  \`,
})
export class App {
  routes = signal<R[]>([
    { path: '', seo: true, personal: false, many: false },
    { path: 'products/:id', seo: true, personal: false, many: true },
    { path: 'cart', seo: false, personal: true, many: false },
    { path: 'account/**', seo: false, personal: true, many: false },
  ]);
  output = computed(() => 'export const serverRoutes: ServerRoute[] = [\\n' +
    this.routes().map(r => '  ' + planFor(r) + ',').join('\\n') + '\\n];');
  toggle(i: number, key: 'seo' | 'personal' | 'many') {
    this.routes.update(list => list.map((r, j) => (j === i ? { ...r, [key]: !r[key] } : r)));
  }
}` },
  ],

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Create a shop with hybrid rendering: prerendered home and product pages, a server-rendered cart, a client-only account area, an Express server and a platform-safe component.',
    arch: 'Angular CLI with <code>--ssr</code>, <code>@angular/ssr</code> server routes, Express/Node server, <code>provideClientHydration(withEventReplay())</code>.',
    verify: [
      '<code>curl</code> on a prerendered URL returns full HTML (View Source shows the product name).',
      '<code>/cart</code> is rendered on request (the response changes with the request, headers show <code>no-store</code>).',
      '<code>/account</code> returns only the shell (client-rendered).',
      'The browser console shows no hydration errors (NG05xx) and no "window is not defined" in the server log.',
      'Lighthouse LCP is better than the CSR baseline.',
    ],
    steps: [
      { t: 'Create the app with SSR', d: 'The CLI asks about SSR; choose it (and prerendering if offered).',
        shell: 'ng new shop --ssr --style=css\ncd shop\nng generate component product\nng generate component cart\nng generate component account' },
      { t: 'Define the render modes', d: 'One file decides how each URL is produced.',
        code: `// src/app/app.routes.server.ts
import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'products/:id', renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => [{ id: '1' }, { id: '2' }, { id: '3' }] },
  { path: 'cart', renderMode: RenderMode.Server, headers: { 'Cache-Control': 'no-store' } },
  { path: 'account', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Server },
];` },
      { t: 'Routes and providers', d: 'The shared config enables hydration; the server config wires the route modes.',
        code: `// src/app/app.routes.ts
export const routes: Routes = [
  { path: '', loadComponent: () => import('./home/home').then(m => m.Home) },
  { path: 'products/:id', loadComponent: () => import('./product/product').then(m => m.Product) },
  { path: 'cart', loadComponent: () => import('./cart/cart').then(m => m.Cart) },
  { path: 'account', loadComponent: () => import('./account/account').then(m => m.Account) },
];

// src/app/app.config.ts providers
provideRouter(routes, withComponentInputBinding()),
provideHttpClient(withFetch()),
provideClientHydration(withEventReplay()),` },
      { t: 'Make a component SSR-safe', d: 'No <code>window</code> in the constructor; use <code>afterNextRender</code>.',
        code: `// account.ts
import { Component, signal, afterNextRender } from '@angular/core';

@Component({ selector: 'app-account', template: '<p>Theme: {{ theme() }}</p>' })
export class Account {
  theme = signal('light');
  constructor() {
    afterNextRender(() => this.theme.set(localStorage.getItem('theme') ?? 'light'));
  }
}` },
      { t: 'Build and test the server', d: 'Run the built server, then request each URL with curl.',
        shell: 'ng build\nnode dist/shop/server/server.mjs   # path may differ: see the serve:ssr script in package.json\ncurl -s http://localhost:4000/products/1 | findstr "<h1>"\ncurl -sI http://localhost:4000/cart | findstr -i "cache-control"' },
      { t: 'Deploy', d: 'Static output to a CDN/static host; the Node server to a container or PaaS; put the CDN in front.',
        shell: '# Dockerfile idea (Node 22+):\n# FROM node:22-alpine\n# WORKDIR /app\n# COPY dist/shop ./dist/shop\n# ENV PORT=8080\n# CMD ["node", "dist/shop/server/server.mjs"]' },
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'window is not defined', symptom: 'The server crashes or logs ReferenceError for window/document/localStorage.', cause: 'Browser globals used in constructors, field initialisers or a library at import time.', fix: 'Use <code>afterNextRender</code>, <code>isPlatformBrowser</code>, <code>inject(DOCUMENT)</code>; lazy-load browser-only libraries inside <code>afterNextRender</code>.' },
    { t: 'Slow TTFB after enabling SSR', symptom: 'Pages show text late; TTFB is 2 s.', cause: 'The render waits for slow sequential API calls.', fix: 'Parallelise requests, cache data, prerender the page, add a CDN cache or a short timeout with a fallback.' },
    { t: 'Cross-request data leaks', symptom: 'One user sees another user\'s data.', cause: 'A module-level variable or singleton outside Angular DI keeps request data; or a shared CDN cache for per-user HTML.', fix: 'Keep state in injectables (a fresh injector per request), set <code>Cache-Control: private</code> or <code>no-store</code> for personalised routes.' },
    { t: 'Prerender fails at build', symptom: '<code>ng build</code> fails on a route or hangs.', cause: 'API unreachable from CI, a never-completing request, or an exception during render.', fix: 'Make data reachable in CI, use timeouts, or switch the route to <code>RenderMode.Client</code>/<code>Server</code>.' },
    { t: 'Static host 404 on deep links', symptom: 'Refreshing /products/7 returns 404.', cause: 'A CSR/static output without a SPA fallback rule, or a prerender route not generated.', fix: 'Add the fallback rewrite to <code>index.html</code> (or <code>index.csr.html</code> as generated), or prerender that route.' },
    { t: 'Server and client produce different HTML', symptom: 'NG0500 hydration error in the console.', cause: 'Dates, random values, user agent or localStorage used in the first render.', fix: 'Render the same thing first, then update in <code>afterNextRender</code>, or pass values through TransferState.' },
    { t: 'Duplicate HTTP calls', symptom: 'The same API is called on the server and again in the browser.', cause: 'HTTP transfer cache not enabled (no <code>provideClientHydration</code>) or non-cacheable requests (POST, auth header).', fix: 'Enable hydration; adjust <code>withHttpTransferCacheOptions</code>.' },
    { t: 'Unbounded server memory', symptom: 'The Node process is restarted by the platform every few hours.', cause: 'Subscriptions or timers never cleaned up in components that now run for every request; global caches growing.', fix: 'Clean up with <code>DestroyRef</code>; avoid long timers on the server; cap caches; monitor RSS.' },
  ],
  checklist: [
    'Every route has a deliberate render mode in <code>serverRoutes</code> (not just the catch-all).',
    'Public, stable pages are prerendered; per-user pages use <code>no-store</code>.',
    'No browser globals outside <code>afterNextRender</code> / platform checks.',
    'The SSR server sits behind a CDN; hashed assets are cached for a year.',
    'The server is in the same region as the API; requests have timeouts.',
    '<code>provideClientHydration</code> is enabled and the console shows no hydration errors.',
    'A fallback exists if SSR is down or overloaded.',
    'Cost was estimated for your traffic (static vs always-on vs serverless).',
    'Allowed hosts, headers and cookies forwarding are configured and reviewed.',
  ],
  quiz: [
    { q: 'Which enum gives you server, client and prerender per route?', a: ['<code>ChangeDetectionStrategy</code>', '<code>RenderMode</code>', '<code>ViewEncapsulation</code>', '<code>HydrationMode</code>'], c: 1, why: '<code>RenderMode.Client | Server | Prerender</code> in <code>@angular/ssr</code> are used in <code>ServerRoute</code> entries.' },
    { q: 'What does the server wait for before serializing the page?', a: ['The first click', 'Application stability (pending HTTP and navigation)', 'The CDN cache', 'A 5 second timer'], c: 1, why: 'The app is considered rendered once it is stable, so slow requests delay the response.' },
    { q: 'Where should DOM measuring code run in an SSR app?', a: ['In the constructor', 'In <code>afterNextRender</code> (browser only)', 'In a module-level statement', 'In the <code>server.ts</code> file'], c: 1, why: 'afterNextRender callbacks never run on the server.' },
    { q: 'Which rendering mode needs <b>no</b> server at runtime and gives full HTML?', a: ['RenderMode.Server', 'RenderMode.Prerender', 'Hydration only', 'RenderMode.Edge'], c: 1, why: 'Prerender produces static HTML files at build time.' },
    { q: 'What is <code>getPrerenderParams</code> for?', a: ['Setting cookies', 'Listing the parameter values (ids) for a parameterised prerender route', 'Reading query strings', 'Configuring Express'], c: 1, why: 'It returns the array of param objects, like <code>[{ id: "1" }]</code>, so the build knows which pages to render.' },
    { q: 'You get slow SSR during a campaign. Cheapest first fix?', a: ['Rewrite in CSR', 'Cache SSR output at the CDN with <code>s-maxage</code> and prerender hot pages', 'Disable hydration', 'Remove the API'], c: 1, why: 'Caching and prerendering convert per-request compute into one-time compute.' },
    { q: 'Which is a reason to choose Analog?', a: ['It is required for SSR', 'You want file-based routing and API routes on Vite/Nitro', 'It removes the need for components', 'It replaces TypeScript'], c: 1, why: 'Analog is an optional community meta-framework; @angular/ssr is the official default.' },
    { q: 'A logged-in dashboard with no SEO needs. Best default?', a: ['SSR on every route', 'CSR (RenderMode.Client / static hosting)', 'SSG with 10,000 pages', 'Edge rendering only'], c: 1, why: 'CSR is the cheapest to host and the simplest when SEO and first paint matter less.' },
  ],
});

BOOK.add({
  id: 'hydration', part: 14, order: 2, icon: '💧', minutes: 40,
  title: 'Hydration, incremental hydration & event replay',
  tagline: 'How the browser reuses server HTML, replays early clicks, hydrates parts lazily, and why mismatches (NG05xx) happen.',
  summary: '<b>Hydration</b> is how an SSR page becomes a live Angular app <b>without throwing away the server-rendered DOM</b>. Angular matches its components to existing nodes, attaches listeners and reuses data from <code>TransferState</code>. Newer features add <b>event replay</b> (clicks before hydration are not lost) and <b>incremental hydration</b> (parts of the page hydrate on a trigger like viewport or interaction, using <code>@defer</code>).',
  analogy: 'A flat-pack wardrobe delivered <b>already assembled</b> (the server HTML). Old-style rendering unpacked and rebuilt it in your room anyway (destructive hydration: flicker, wasted work). Hydration just plugs in the electricity and attaches the door handles. Incremental hydration only plugs in the rooms you walk into. If someone moved a wall on the way (the HTML does not match what Angular expects), the electrician reports a <b>mismatch</b>.',
  points: [
    '<b>Destructive</b> (old default): the client deleted the server DOM and rendered again: flicker, layout shift, double work. <b>Non-destructive</b> hydration reuses the DOM.',
    'Enable with <code>provideClientHydration()</code>. Features are composable: <code>withEventReplay()</code>, <code>withIncrementalHydration()</code>, <code>withHttpTransferCacheOptions()</code>, <code>withNoHttpTransferCache()</code>, <code>withI18nSupport()</code>.',
    'Inside: the server writes <code>ngh</code> annotations (view structure, node paths); the client uses them to <b>find</b> existing nodes instead of creating new ones.',
    '<b>Event replay</b>: a tiny inline script records clicks/keys before the bundle is ready and replays them after hydration.',
    '<b>Incremental hydration</b>: <code>@defer (hydrate on viewport)</code> (also <code>idle</code>, <code>interaction</code>, <code>hover</code>, <code>immediate</code>, <code>timer</code>, <code>when</code>, or <code>never</code>) keeps parts dehydrated and ships their JS later.',
    '<b>Mismatch errors</b> (NG0500 family) mean the DOM the browser has differs from what Angular expected: invalid HTML nesting, direct DOM edits, non-deterministic rendering, CDN HTML rewriting.',
    '<code>ngSkipHydration</code> opts one component out (it is re-rendered) and is the escape hatch for DOM-manipulating widgets. <code>TransferState</code> and the HTTP transfer cache stop duplicate API calls.',
  ],
  read: [
    { h: 'Why hydration exists: destructive vs non-destructive', p: `
      <p>SSR sends finished HTML so the user sees content early. But that HTML is <b>dead</b>: no listeners, no signals, no router. The browser still has to run your Angular app. What does the app do with the DOM it finds?</p>
      <table><tr><th></th><th>Destructive (the old way)</th><th>Non-destructive hydration</th></tr>
      <tr><td><b>What happens</b></td><td>Angular bootstraps, <b>removes</b> the server DOM and builds a new one</td><td>Angular <b>reuses</b> the existing nodes and attaches to them</td></tr>
      <tr><td><b>User sees</b></td><td>Flicker, blank flash, layout shift, scroll/focus lost</td><td>No flash; the page just becomes interactive</td></tr>
      <tr><td><b>Work</b></td><td>The whole DOM is created twice (server and client)</td><td>Only listeners and state are attached</td></tr>
      <tr><td><b>Core Web Vitals</b></td><td>CLS and LCP can regress after load</td><td>The SSR LCP is kept; fewer DOM creates</td></tr></table>
      <p>Non-destructive hydration is the modern default for SSR apps and is enabled by one provider:</p>
<pre><code>// app.config.ts
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';

export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes), provideHttpClient(withFetch()), provideClientHydration(withEventReplay())],
};</code></pre>
      <p>In recent project templates the CLI adds this for you when you choose SSR. If you forget it, the app still works but falls back to destructive re-rendering, and in dev mode Angular logs a hint that hydration is not enabled.</p>` },
    { h: 'How hydration works inside', p: `
      <p>Hydration is a <b>cooperation between server and client</b> over a small amount of extra data embedded in the HTML.</p>
      <ol>
        <li><b>Server serialization.</b> After rendering, Angular walks every component view and records, in an <code>ngh</code> attribute on the component host, a compact description: how many child nodes, where containers (<code>@if</code>, <code>@for</code>, <code>@defer</code>, <code>ng-template</code> outlets) are, text-node separators, i18n info, and <b>paths</b> to nodes the client cannot find by simply walking (for example a node reached through projection). Comment nodes (<code>&lt;!--container--&gt;</code>) mark the start of template containers.</li>
        <li><b>TransferState script.</b> A <code>&lt;script type="application/json" id="ng-state"&gt;</code> carries cached HTTP responses and any keys you set.</li>
        <li><b>Browser paints</b> the HTML, loads the bundle, bootstraps. With hydration on, the renderer is told "do not create, adopt".</li>
        <li><b>Matching.</b> When the compiled template function runs for a component in <b>creation mode</b>, each instruction (<code>ɵɵelementStart</code>, <code>ɵɵtext</code>, <code>ɵɵtemplate</code>, ...) asks the hydration layer to <b>locate the existing node</b> using the <code>ngh</code> data and the expected tag/type, instead of calling <code>document.createElement</code>. If the node is found, it is recorded as the view's native node, and listeners and bindings attach to it.</li>
        <li><b>Containers.</b> For <code>@if</code>/<code>@for</code> views already present in the server DOM, Angular rebuilds the embedded <b>view structures</b> over the existing nodes; later, new items are created normally.</li>
        <li><b>Cleanup.</b> Server nodes that were not claimed (for example from a branch that is no longer shown) are removed after the app becomes stable.</li>
        <li><b>Verification.</b> At each step Angular checks the type and tag of the node it found against what it expected. If not equal: a <b>hydration mismatch</b> error (NG05xx) and the affected part falls back to client rendering in production.</li>
      </ol>
      <p><b>Therefore the rules are:</b> the DOM Angular finds must be <b>exactly</b> what the server produced (same elements, same order, same text nodes); nothing outside Angular may change it before hydration; and the HTML must not be rewritten in transit (minifiers that strip comments or whitespace, CDN "optimisations").</p>
      <p><b>What hydration does not do:</b> it does not make your code run less. Every component constructor, effect and subscription still runs in the browser. It saves DOM creation and avoids flicker; the JS download and execute cost remains. That is the motivation for incremental hydration.</p>` },
    { h: 'Hydration features: provideClientHydration and its options', p: `
      <p><code>provideClientHydration(...features)</code> from <code>@angular/platform-browser</code> takes feature functions:</p>
      <table><tr><th>Feature</th><th>What it does</th><th>Use when</th></tr>
      <tr><td><code>withEventReplay()</code></td><td>Captures user events that happen before hydration finishes and replays them afterwards</td><td>Always for SSR pages with early-interactive UI (forms, buttons)</td></tr>
      <tr><td><code>withIncrementalHydration()</code></td><td>Lets <code>@defer</code> blocks be rendered on the server and hydrated later via <code>hydrate</code> triggers</td><td>Big pages where only some parts need interactivity soon</td></tr>
      <tr><td><code>withHttpTransferCacheOptions({...})</code></td><td>Tunes the HTTP transfer cache (for example <code>includePostRequests</code>, a <code>filter</code> function, <code>includeRequestsWithAuthHeaders</code>)</td><td>You want POST (GraphQL) results or authenticated GETs cached</td></tr>
      <tr><td><code>withNoHttpTransferCache()</code></td><td>Turns the transfer cache off</td><td>Responses are large, private or must always be refetched</td></tr>
      <tr><td><code>withI18nSupport()</code></td><td>Enables hydration of templates using i18n blocks</td><td>Localised apps (check current docs for status)</td></tr></table>
<pre><code>provideClientHydration(
  withEventReplay(),
  withIncrementalHydration(),
  withHttpTransferCacheOptions({ includePostRequests: false }),
)</code></pre>
      <p>The <b>HTTP transfer cache</b> is on by default with hydration: on the server, <code>HttpClient</code> GET/HEAD responses are stored in <code>TransferState</code>; in the browser the same request is answered <b>from that cache</b> during the first render, so the API is not called twice and the DOM matches. After the app stabilises the cache is disabled so later calls hit the network. Requests with an <code>Authorization</code> or similar header are not cached unless you opt in.</p>
      <p><b>Event replay inside.</b> The server inlines a few hundred bytes of JavaScript (an <b>event contract</b> based on the <code>jsaction</code> approach) near the top of the page. It attaches <i>one</i> delegating listener per event type at the document root and records events that target elements with Angular listeners. When hydration attaches the real listeners, the recorded events are replayed in order, so a click on "Add to cart" while the bundle downloads is not lost. Without it the click is silently ignored. Replay handles discrete events (click, keydown...), not a half-finished drag or typed text in an input (the browser keeps typed input values anyway).</p>` },
    { h: 'Incremental hydration with @defer hydrate triggers', p: `
      <p>Plain hydration still downloads and runs the JavaScript for the <b>whole page</b> before it becomes interactive. Incremental hydration breaks that up using <code>@defer</code>. A deferred block is <b>rendered on the server</b> (not just its placeholder), shipped as <b>dehydrated HTML</b>, and its JavaScript is fetched and hydrated only when a <code>hydrate</code> trigger fires.</p>
<pre><code>@defer (hydrate on viewport) {
  &lt;app-reviews [productId]="id()" /&gt;          // HTML is in the page; JS loads when scrolled into view
}

@defer (hydrate on interaction; hydrate on timer(5s)) { &lt;app-chat-widget /&gt; }
@defer (hydrate when userIsActive()) { &lt;app-recommendations /&gt; }
@defer (hydrate never) { &lt;app-static-footer /&gt; }      // server HTML stays, never hydrated, no JS</code></pre>
      <table><tr><th>Trigger</th><th>Hydrates when</th></tr>
      <tr><td><code>hydrate on idle</code></td><td>The browser is idle</td></tr>
      <tr><td><code>hydrate on immediate</code></td><td>As soon as possible after bootstrap</td></tr>
      <tr><td><code>hydrate on viewport</code></td><td>The block scrolls into view</td></tr>
      <tr><td><code>hydrate on interaction</code></td><td>The user clicks or presses a key inside it (the event is replayed)</td></tr>
      <tr><td><code>hydrate on hover</code></td><td>Pointer hover or focus</td></tr>
      <tr><td><code>hydrate on timer(Nms)</code></td><td>After a delay</td></tr>
      <tr><td><code>hydrate when expr</code></td><td>The expression becomes true</td></tr>
      <tr><td><code>hydrate never</code></td><td>Never: purely static HTML (server rendered, no client JS for it)</td></tr></table>
      <ul>
        <li><b>Requires SSR and <code>withIncrementalHydration()</code></b>; the feature relies on event replay to catch the click that triggers hydration (check the docs for whether replay is switched on implicitly in your version). Without incremental hydration the <code>hydrate</code> triggers are ignored in dev with a warning.</li>
        <li><b>Nesting:</b> a parent dehydrated block hydrates before its children; hydrating a child triggers its ancestors first. An interaction deep inside nested blocks hydrates the chain from the outside in.</li>
        <li><b>Regular triggers still apply</b> in the browser: <code>on viewport</code> (without <code>hydrate</code>) controls when the deferred <i>client</i> render happens for blocks that were not server-rendered.</li>
        <li><b>Stability:</b> keep dehydrated blocks free of content that the surrounding page depends on.</li>
      </ul>
      <p>The effect: the initial bundle contains the code of the page <b>shell</b> only, and the heavy interactive islands load later. Combined with <code>@defer</code> chunking (previous chapter) it moves much of the hydration cost off the critical path.</p>` },
    { h: 'Hydration mismatch errors (NG0500 family)', p: `
      <p>In dev mode Angular compares the DOM it finds with what it expects and throws a descriptive error; in production it silently falls back to re-creating the DOM for the affected component (still works, loses the benefits). Learn these codes:</p>
      <table><tr><th>Code</th><th>Meaning</th><th>Typical cause</th><th>Fix</th></tr>
      <tr><td><b>NG0500</b></td><td>During hydration Angular expected a node of one type/tag but found another</td><td>Invalid HTML the browser "corrects" (<code>&lt;div&gt;</code> inside <code>&lt;p&gt;</code>, <code>&lt;table&gt;</code> without <code>&lt;tbody&gt;</code>, nested <code>&lt;a&gt;</code>); direct DOM edits; non-deterministic render; third-party scripts/extensions</td><td>Fix the markup; move DOM work to <code>afterNextRender</code>; use <code>ngSkipHydration</code> for the widget</td></tr>
      <tr><td><b>NG0501</b></td><td>Expected more sibling nodes than exist</td><td>Server HTML truncated or altered; different branches rendered</td><td>Make server and client render the same; check proxies</td></tr>
      <tr><td><b>NG0502</b></td><td>Expected an element or comment node at this location but none matched (also node not found at a recorded path)</td><td>Server DOM modified before hydration; missing comment markers</td><td>Do not post-process HTML; keep comments</td></tr>
      <tr><td><b>NG0503</b></td><td>DOM nodes created outside Angular were projected as content (unsupported for hydration)</td><td><code>createComponent(..., { projectableNodes })</code> with hand-made nodes</td><td>Use <code>ngSkipHydration</code> on that host or restructure</td></tr>
      <tr><td><b>NG0504</b></td><td><code>ngSkipHydration</code> was applied to something that is not a component host</td><td>The attribute on a plain <code>&lt;div&gt;</code>, or the wrong element</td><td>Move it to the component host element</td></tr>
      <tr><td><b>NG0507</b></td><td>HTML was modified after the server produced it</td><td>A CDN/minifier removed comment nodes or whitespace</td><td>Disable HTML optimisations for the page; keep comments</td></tr>
      <tr><td><b>NG0509</b></td><td>Could not locate a node using the recorded path</td><td>Structure changed between server and client</td><td>Same as NG0500/NG0502</td></tr>
      <tr><td><b>NG0512</b></td><td>Expected a text node, none found</td><td>Whitespace/text altered; text-only differences</td><td>Keep HTML unmodified</td></tr></table>
      <p>NG0505 and NG0506 relate to the server response lacking hydration data and the app not stabilising in time (messages vary by version); read the message text and the official error reference. Use the <b>Reference: errors</b> chapter for the full list.</p>
      <p><b>The most common real causes, ranked:</b> (1) invalid HTML nesting; (2) code that reads <code>window</code>, dates, time zone or <code>Math.random()</code> to decide what to render; (3) a third-party script or browser extension changing the DOM before hydration; (4) a CDN rewriting HTML; (5) manual DOM manipulation (<code>innerHTML</code>, <code>appendChild</code>) inside a component.</p>
<pre><code>// causes NG0500 (and a hydration warning): value differs between server and browser
template: \`&lt;p&gt;Now: {{ now }}&lt;/p&gt;\`
now = new Date().toLocaleTimeString();

// fix: render something stable first, update in the browser only
now = signal('');
constructor() { afterNextRender(() =&gt; this.now.set(new Date().toLocaleTimeString())); }</code></pre>` },
    { h: 'ngSkipHydration and other escape hatches', p: `
      <p>Some components cannot be hydrated: they build their own DOM (chart libraries, rich-text editors, <code>innerHTML</code> from a CMS, maps). Tell Angular to <b>skip</b> them: it will <b>destroy and recreate</b> that component's DOM on the client (costly: the old destructive behaviour, but only there).</p>
<pre><code>&lt;app-rich-editor ngSkipHydration /&gt;                 &lt;!-- in a template: attribute on the component host --&gt;

@Component({
  selector: 'app-map',
  host: { ngSkipHydration: 'true' },                  // or declare it on the component itself
  template: \`&lt;div #canvas&gt;&lt;/div&gt;\`,
})
export class MapCmp {}</code></pre>
      <ul>
        <li><code>ngSkipHydration</code> works <b>only on component hosts</b>, not on plain elements (that gives NG0504). It also skips the component's children.</li>
        <li>Prefer fixing the cause first. A skipped component re-renders, so it re-flashes and pays the creation cost.</li>
        <li><b>Server-only content:</b> <code>@defer (hydrate never)</code> keeps static HTML with no client JS for it. Good for heavy, non-interactive markup.</li>
        <li><b>Browser-only content:</b> render a placeholder and create the real thing in <code>afterNextRender</code>.</li>
        <li><b>Third-party widgets</b>: insert them in <code>afterNextRender</code> into an element Angular owns, so hydration never sees their DOM.</li>
      </ul>` },
    { h: 'TransferState: carrying data from server to browser', p: `
      <p><code>TransferState</code> (<code>@angular/core</code>) is a typed key-value store that is <b>serialised into the HTML on the server</b> and <b>read back in the browser</b>. HTTP caching uses it automatically, but you can use it for anything expensive or non-deterministic computed on the server: a feature flag set, a random id, a rendered markdown string.</p>
<pre><code>const FLAGS = makeStateKey&lt;string[]&gt;('flags');

@Injectable({ providedIn: 'root' })
export class FlagService {
  private state = inject(TransferState);
  private http = inject(HttpClient);

  flags(): Observable&lt;string[]&gt; {
    if (this.state.hasKey(FLAGS)) {                       // browser, after SSR: no request
      const v = this.state.get(FLAGS, []);
      this.state.remove(FLAGS);                           // one-time use
      return of(v);
    }
    return this.http.get&lt;string[]&gt;('/api/flags').pipe(     // server (or CSR): fetch...
      tap(v =&gt; this.state.set(FLAGS, v)));                // ...and store; harmless in the browser
  }
}</code></pre>
      <p><b>Notes:</b> data must be JSON-serialisable and is visible in the page source (never put secrets in it). With the default HTTP transfer cache you rarely need manual TransferState for plain GETs; use it for non-HTTP values or when you want precise control. The Try it tab simulates the server and client halves.</p>` },
    { h: 'Debugging and measuring hydration', p: `
      <ul>
        <li><b>Dev console:</b> on startup Angular reports how many components were hydrated (and, with incremental hydration, how many blocks are dehydrated). Mismatches are printed with the expected and actual DOM and the component stack.</li>
        <li><b>Angular DevTools:</b> shows a hydration overlay and marks components that were skipped or failed to hydrate.</li>
        <li><b>View Source vs Elements panel:</b> View Source shows the server HTML with <code>ngh</code> attributes; the Elements panel shows the live DOM. Compare when hunting a mismatch.</li>
        <li><b>Disable JavaScript</b> in DevTools to see exactly what the server sent; that is also what crawlers without JS see.</li>
        <li><b>Throttle CPU and network</b> to feel the gap between "visible" and "interactive"; that gap is what event replay covers and incremental hydration shrinks.</li>
        <li><b>Metrics:</b> watch INP (the first interactions can be slow while hydrating) and TBT in Lighthouse; hydration cost shows as long tasks right after load.</li>
      </ul>` },
  ],
  terms: [
    ['Hydration', 'Making server-rendered HTML interactive by reusing its DOM in the browser.'],
    ['Destructive hydration', 'The old behaviour: the client discards the server DOM and renders again.'],
    ['Non-destructive hydration', 'The client adopts existing nodes and attaches listeners without recreating them.'],
    ['provideClientHydration', 'Provider (from <code>@angular/platform-browser</code>) that enables hydration; takes feature functions.'],
    ['withEventReplay', 'Hydration feature that records early user events and replays them after hydration.'],
    ['withIncrementalHydration', 'Hydration feature enabling <code>@defer (hydrate ...)</code> triggers.'],
    ['Incremental hydration', 'Hydrating parts of the page on demand (viewport, interaction, ...) instead of all at once.'],
    ['Dehydrated block', 'A server-rendered <code>@defer</code> block that is still static HTML waiting for its hydrate trigger.'],
    ['ngh', 'Attribute Angular puts on server-rendered component hosts with serialized hydration information.'],
    ['ngSkipHydration', 'Attribute/host flag that makes Angular re-render a component instead of hydrating it.'],
    ['TransferState', 'Key-value store serialised into the HTML on the server and read in the browser.'],
    ['HTTP transfer cache', 'Automatic caching of server HttpClient responses in TransferState so the browser does not repeat them.'],
    ['Hydration mismatch', 'The DOM found in the browser differs from what Angular expected; NG0500 family.'],
    ['Event contract', 'The small script that captures events before hydration (jsaction-style delegation) for later replay.'],
    ['Stability', 'State where no pending HTTP, router navigation or tracked tasks remain; used by SSR before serialising.'],
  ],
  links: [
    ['angular.dev: Hydration', 'https://angular.dev/guide/hydration'],
    ['angular.dev: Incremental hydration', 'https://angular.dev/guide/incremental-hydration'],
    ['angular.dev: Server-side rendering', 'https://angular.dev/guide/ssr'],
    ['angular.dev: Error NG0500', 'https://angular.dev/errors/NG0500'],
    ['angular.dev: TransferState API', 'https://angular.dev/api/core/TransferState'],
    ['angular.dev: HTTP transfer cache', 'https://angular.dev/api/platform-browser/withHttpTransferCacheOptions'],
  ],
  related: ['rendering-approaches', 'defer-lazy', 'http-client', 'ref-errors', 'performance'],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'hyd', title: 'From visible to interactive', vb: [360, 540],
      labels: { sent: 'user events', done: 'handled', waiting: 'buffered', retry: 'retries', dlq: 'lost clicks', failed: 'dropped' },
      desc: 'The server HTML is visible at once. User clicks arrive <b>before</b> the JavaScript is ready. The <b>event contract</b> records them in a buffer; when the bundle has downloaded and hydration finished, the events are <b>replayed</b>. Slow the JS download to see the buffer grow.',
      normal: 'Normal day: the bundle arrives quickly; buffered clicks are replayed.',
      zones: [{ label: 'Browser', x: 8, y: 8, w: 344, h: 440, tone: 'net' }, { label: 'Network', x: 8, y: 454, w: 344, h: 76, tone: 'ext' }],
      nodes: [
        { id: 'user', label: 'User', sub: 'taps things', icon: '👆', x: 180, y: 44, kind: 'source', rate: 1.5,
          info: { what: 'A visitor tapping buttons on a page that looks ready.' } },
        { id: 'html', label: 'Server HTML', sub: 'painted, static', icon: '🧾', x: 180, y: 114, conc: 20, cap: 30,
          info: { what: 'Content is visible but not interactive until hydration.' } },
        { id: 'contract', label: 'Event contract', sub: 'inline script', icon: '🎙️', x: 180, y: 190, kind: 'queue', queue: true, cap: 8, qmax: 24,
          info: { what: 'A tiny script with delegated listeners at the document root. It stores events that target elements with Angular listeners.', how: ['Enabled with <code>withEventReplay()</code>'], breaks: ['Without it the early click is ignored'] } },
        { id: 'hydrate', label: 'Hydrate', sub: 'attach listeners', icon: '💧', x: 180, y: 270, w: 96, conc: 4, cap: 8, sync: true,
          info: { what: 'Angular adopts the DOM nodes (using <code>ngh</code>) and attaches listeners; then triggers replay.', see: 'hydration' } },
        { id: 'js', label: 'JS bundle', sub: 'download + run', icon: '📦', x: 290, y: 270, w: 96, kind: 'ext', conc: 6, cap: 6,
          info: { what: 'Hydration cannot start until the bundle is downloaded, parsed and bootstrapped. This is the slow part on phones.', how: ['Lazy routes and <code>@defer</code> shrink it', 'Incremental hydration delays parts'] } },
        { id: 'live', label: 'Handler runs', sub: 'event replayed', icon: '✅', x: 180, y: 350, kind: 'store', conc: 20, cap: 30,
          info: { what: 'The recorded event is dispatched to the real Angular listener, as if it just happened.' } },
        { id: 'lost', label: 'Ignored click', sub: 'no replay', icon: '🙈', x: 65, y: 350, w: 96, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'What the user experiences without event replay when the bundle is not ready: nothing happens.' } },
        { id: 'cdn', label: 'CDN', sub: 'main-HASH.js', icon: '🌐', x: 290, y: 490, kind: 'ext', conc: 6, cap: 8,
          info: { what: 'Serves the bundle.' } },
      ],
      links: [
        { from: 'user', to: 'html', label: 'tap' },
        { from: 'html', to: 'contract', label: 'captured' },
        { from: 'contract', to: 'hydrate', label: 'when ready', sync: true },
        { from: 'hydrate', to: 'js', sync: true, label: 'needs' },
        { from: 'js', to: 'cdn', sync: true, via: [[335, 270], [335, 490]] },
        { from: 'hydrate', to: 'live', label: 'replay' },
        { from: 'contract', to: 'lost', fail: true, label: 'overflow', via: [[65, 190]] },
      ],
      scenarios: [
        { id: 'slowjs', label: 'Slow bundle', slow: { js: 0.15, cdn: 0.3 }, desc: '<b>A slow connection.</b> Hydration waits for the bundle; the event buffer fills with taps. They replay later, in order. Without event replay they would be lost: this is the benefit. Shrinking the bundle is the real fix.' },
        { id: 'jsdown', label: 'Bundle fails', down: ['js'], desc: '<b>The bundle cannot load</b> (blocked, offline). The page stays static; the buffer overflows. Progressive enhancement (links and forms that work without JS) is what saves the user here.' },
        { id: 'burst', label: 'Tap storm ×4', load: 4, desc: '<b>Impatient users.</b> Many taps arrive before hydration. The buffer is limited: some events may be dropped.' },
      ],
    },
    {
      id: 'incr', title: 'Incremental hydration of a page', vb: [360, 520],
      labels: { sent: 'visitors', done: 'blocks hydrated', waiting: 'waiting', retry: 'retries', dlq: 'never hydrated', failed: 'dropped' },
      desc: 'The shell hydrates first. Sections marked <code>@defer (hydrate on ...)</code> stay as <b>dehydrated HTML</b> until their trigger fires (scrolling, interacting). Each hydration fetches only that block\'s JavaScript. <code>hydrate never</code> blocks never need any.',
      normal: 'Normal day: the shell hydrates; blocks hydrate when scrolled into view or clicked.',
      zones: [{ label: 'Page', x: 8, y: 80, w: 344, h: 300, tone: 'net' }],
      nodes: [
        { id: 'user', label: 'Visitor', sub: 'scrolls and taps', icon: '🧑', x: 180, y: 44, kind: 'source', rate: 1.5,
          info: { what: 'Sees the full page at once. Interacts with some parts only.' } },
        { id: 'shell', label: 'App shell', sub: 'header, nav, layout', icon: '🏠', x: 180, y: 120, fanout: true, conc: 4, cap: 6,
          info: { what: 'Hydrated first, with the main bundle. Owns the router and layout.' } },
        { id: 'viewport', label: 'on viewport', sub: 'reviews block', icon: '👀', x: 65, y: 200, w: 96, conc: 2, cap: 3, sync: true,
          info: { what: '<code>@defer (hydrate on viewport)</code>: an IntersectionObserver on the dehydrated HTML triggers hydration when it is visible.' } },
        { id: 'inter', label: 'on interaction', sub: 'chat widget', icon: '💬', x: 180, y: 200, w: 96, conc: 2, cap: 3, sync: true,
          info: { what: '<code>@defer (hydrate on interaction)</code>: the first click is captured, the block hydrates, then the click is replayed.' } },
        { id: 'never', label: 'hydrate never', sub: 'static footer', icon: '🧱', x: 295, y: 200, w: 96, conc: 6, cap: 20,
          info: { what: 'Server HTML only. No JS shipped for it.' } },
        { id: 'chunk', label: 'Block JS', sub: 'lazy chunks', icon: '📦', x: 120, y: 290, w: 96, kind: 'ext', conc: 4, cap: 3,
          info: { what: 'The deferred component code, fetched on demand.' } },
        { id: 'live', label: 'Interactive', sub: 'hydrated blocks', icon: '✅', x: 180, y: 380, kind: 'store', conc: 20, cap: 30,
          info: { what: 'Blocks that have been hydrated and respond to input.' } },
        { id: 'static', label: 'Stays static', sub: 'no JS needed', icon: '📄', x: 295, y: 290, w: 96, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Blocks that never hydrate. That is intended: they cost no JavaScript.' } },
      ],
      links: [
        { from: 'user', to: 'shell' },
        { from: 'shell', to: 'viewport', label: 'scroll' },
        { from: 'shell', to: 'inter', label: 'click' },
        { from: 'shell', to: 'never' },
        { from: 'viewport', to: 'chunk', sync: true },
        { from: 'inter', to: 'chunk', sync: true },
        { from: 'chunk', to: 'live', via: [[120, 340], [150, 360]] },
        { from: 'never', to: 'static', dash: true },
      ],
      scenarios: [
        { id: 'slowchunk', label: 'Slow chunks', slow: { chunk: 0.2 }, desc: '<b>Block chunks are slow.</b> Triggered blocks wait; interactions inside them are delayed (replayed when ready). Use <code>prefetch</code> triggers to download chunks earlier than hydration.' },
        { id: 'active', label: 'Very active user', load: 3, desc: '<b>Many interactions.</b> More blocks hydrate; the total JS loaded approaches the non-incremental total, but only for what the user used.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- flows
  flows: [
    {
      title: 'A click before hydration finishes', diagram: 'hyd',
      steps: [
        { t: 'The page looks ready', links: ['user>html'], d: '<p>The server HTML is painted. The user cannot tell that there is no JavaScript yet, so they tap "Add to cart".</p>' },
        { t: 'The event contract captures the tap', links: ['html>contract'], d: '<p>The inline script has one delegated listener per event type at the document. It records the event with its target element and the action name from the markup.</p>', warn: 'Only with <code>withEventReplay()</code>. Otherwise the event is simply ignored.' },
        { t: 'The bundle downloads and boots', links: ['hydrate>js', 'js>cdn'], d: '<p>The main bundle is fetched, parsed and executed; <code>bootstrapApplication</code> starts. Hydration cannot begin before this.</p>' },
        { t: 'Hydration adopts the DOM', links: ['contract>hydrate'], d: '<p>Angular walks the components, matches existing nodes with the <code>ngh</code> data and attaches the real listeners.</p>' },
        { t: 'Replay', links: ['hydrate>live'], d: '<p>Recorded events are dispatched to the new listeners in the original order. The cart updates as if the click had just happened.</p>' },
        { t: 'If the buffer overflows', links: ['contract>lost'], d: '<p>Very long waits and many taps can exceed what is kept; reduce the time to hydrate rather than relying on replay.</p>' },
      ],
    },
    {
      title: 'Incremental hydration: a reviews block', diagram: 'incr',
      steps: [
        { t: 'Server renders everything', links: ['user>shell'], d: '<p>The server renders the page including the deferred block, marks the block as dehydrated and records its hydrate triggers.</p>' },
        { t: 'The shell hydrates', links: ['shell>viewport', 'shell>inter'], d: '<p>Only the shell and non-deferred parts hydrate at bootstrap. Dehydrated blocks keep their HTML and are not given listeners.</p>' },
        { t: 'The user scrolls: viewport trigger', links: ['shell>viewport'], d: '<p>An observer notices the block is visible and starts hydration for it.</p>' },
        { t: 'Its code is fetched', links: ['viewport>chunk'], d: '<p>The block\'s chunk loads (you can prefetch it earlier), then Angular adopts its DOM and attaches listeners.</p>', tip: 'Combine <code>hydrate on viewport</code> with <code>prefetch on idle</code> to hide the download.' },
        { t: 'The user clicks the chat: interaction trigger', links: ['shell>inter', 'inter>chunk'], d: '<p>The first click is captured by the event contract, the block hydrates, and the click is replayed so the widget opens.</p>' },
        { t: 'The footer never hydrates', links: ['shell>never', 'never>static'], d: '<p><code>hydrate never</code> keeps the server HTML as is: no JavaScript is downloaded or executed for it.</p>' },
        { t: 'Hydrated blocks are live', links: ['chunk>live'], d: '<p>Each block becomes interactive independently. The page "pays" JavaScript only for what the user touches.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Choose how much of the SSR page hydrates and when. These can be combined in one app.',
    cols: ['', 'No hydration (CSR only)', 'Destructive (legacy)', 'Full hydration', 'Hydration + event replay', 'Incremental hydration', 'ngSkipHydration / hydrate never'],
    rows: [
      ['What happens', 'Browser builds DOM', 'DOM thrown away, rebuilt', 'DOM reused, all components hydrate at once', 'Same + early events replayed', 'Blocks hydrate on triggers', 'Component is skipped or stays static'],
      ['Flicker / CLS', 'None (no SSR)', 'Likely', 'None', 'None', 'None', 'Only for skipped components'],
      ['JS needed up front', 'All', 'All', 'All', 'All', 'Shell + chosen blocks', 'Less'],
      ['Lost early clicks', 'n/a', 'Yes', 'Yes', 'No', 'No (replay)', 'Depends'],
      ['Setup', 'None', 'Default if you forget the provider', '<code>provideClientHydration()</code>', '<code>+ withEventReplay()</code>', '<code>+ withIncrementalHydration()</code> and <code>hydrate</code> triggers', 'Attribute or <code>hydrate never</code>'],
      ['Best for', 'Dashboards', 'Avoid', 'Baseline for SSR', 'Recommended default for SSR', 'Large content/commerce pages', 'DOM-heavy third-party widgets; static footers'],
    ],
    best: [
      { name: 'Full hydration + event replay', when: '<b>Recommended default</b> for SSR apps: no flicker, early taps are not lost. One line in <code>app.config.ts</code>.' },
      { name: 'Incremental hydration', when: 'Long pages with several heavy interactive islands (reviews, recommendations, chat) where first interaction time matters.' },
      { name: 'ngSkipHydration', when: 'A component (chart, editor, map) builds its own DOM and cannot match the server markup.' },
      { name: 'hydrate never', when: 'Static, non-interactive blocks (footer, legal text, article body) that should cost no JS.' },
      { name: 'No SSR at all', when: 'The app is behind login with no SEO need; hydration is not relevant.' },
    ],
  },
  decide: {
    title: 'How should this part of the page hydrate?', start: 'q1',
    nodes: {
      q1: { q: 'Does the component <b>manipulate the DOM itself</b> (chart, editor, map, innerHTML)?', a: [['Yes', 'rSkip'], ['No', 'q2']] },
      q2: { q: 'Is it <b>interactive at all</b> (events, signals changing the view)?', a: [['No: static content', 'rNever'], ['Yes', 'q3']] },
      q3: { q: 'Is it <b>needed at load</b> (above the fold, primary action)?', a: [['Yes', 'rNormal'], ['No, further down or secondary', 'q4']] },
      q4: { q: 'How does the user reach it?', a: [['By scrolling', 'rViewport'], ['By clicking or hovering', 'rInteract'], ['Soon after load, any time', 'rIdle']] },
      rSkip: { r: 'ngSkipHydration on that component', why: 'It will be re-rendered on the client. Better: create the DOM-heavy part in <code>afterNextRender</code>.' },
      rNever: { r: '@defer (hydrate never)', why: 'Server HTML only, no client JavaScript for this block.' },
      rNormal: { r: 'Normal hydration (not deferred)', why: 'Part of the shell; it hydrates with the main bundle, with event replay covering early taps.' },
      rViewport: { r: '@defer (hydrate on viewport)', why: 'Hydrates when visible. Add <code>prefetch on idle</code> if the chunk is large.' },
      rInteract: { r: '@defer (hydrate on interaction)', why: 'The triggering click is replayed after hydration.' },
      rIdle: { r: '@defer (hydrate on idle)', why: 'Hydrates when the main thread is free, off the critical path.' },
    },
  },

  // ---------------------------------------------------------------- budget (measure)
  cost: {
    measure: { suffix: ' ms', per: ' until interactive', unit: 'ms' },
    tipsTitle: 'Hydration budget rules of thumb',
    note: 'Planning model: download = KB × 8 ÷ Mbps; hydration/bootstrap cost ≈ 1.5 ms per gzip KB of JS executed plus about 0.01 ms per hydrated component. Real numbers vary; measure with Lighthouse (TBT) and INP.',
    intro: 'Estimate <b>time until the page is interactive</b> for three strategies: full hydration, incremental hydration (only the shell up front) and no hydration for static blocks. Server-rendered content is visible earlier in all of them; this is about <i>interactivity</i>.',
    inputs: [
      { id: 'kb', label: 'Total JavaScript for the page (gzip)', min: 50, max: 2000, val: 600, log: true, unit: 'KB' },
      { id: 'shell', label: 'Share needed by the shell and primary actions', min: 5, max: 100, val: 40, unit: '%' },
      { id: 'mbps', label: 'Network speed', min: 0.5, max: 50, val: 4, log: true, unit: 'Mbps' },
      { id: 'comps', label: 'Components in the page', min: 10, max: 5000, val: 800, log: true, unit: 'components' },
      { id: 'cpu', label: 'CPU slowdown vs laptop', min: 1, max: 8, val: 4, unit: '×' },
    ],
    plans: [
      { name: 'Full hydration', note: 'all JS before interactive', items: [
        { label: 'Download all JavaScript', unit: 'ms', price: 1, qty: v => v.kb * 8 / v.mbps },
        { label: 'Execute + hydrate everything', unit: 'ms', price: 1, qty: v => (v.kb * 0.4 + v.comps * 0.01) * v.cpu },
      ] },
      { name: 'Incremental hydration', note: 'shell now, blocks later', items: [
        { label: 'Download shell JavaScript', unit: 'ms', price: 1, qty: v => v.kb * v.shell / 100 * 8 / v.mbps },
        { label: 'Execute + hydrate shell', unit: 'ms', price: 1, qty: v => (v.kb * v.shell / 100 * 0.4 + v.comps * v.shell / 100 * 0.01) * v.cpu },
      ] },
      { name: 'Destructive (no hydration provider)', noBest: true, note: 'for comparison: re-renders the DOM', items: [
        { label: 'Download all JavaScript', unit: 'ms', price: 1, qty: v => v.kb * 8 / v.mbps },
        { label: 'Execute + recreate DOM', unit: 'ms', price: 1, qty: v => (v.kb * 0.4 + v.comps * 0.05) * v.cpu },
      ] },
    ],
    tips: [
      'Hydration does not remove JavaScript cost; it saves DOM creation and flicker. Cutting JS (lazy routes, <code>@defer</code>) is what lowers time to interactive.',
      'Incremental hydration pays off most on long pages with several independent heavy blocks.',
      'Event replay makes the gap invisible for early clicks but not for typed text or gestures.',
      'Measure INP on the first interactions after load; hydration long tasks show up there.',
    ],
  },

  // ---------------------------------------------------------------- try it
  playground: [
    {
      title: 'TransferState: server fetches, browser reuses',
      desc: 'Simulates both halves in one page. "Server render" fetches products (800 ms fake API) and stores them in <code>TransferState</code>. "Browser hydrate" then asks the same service: it finds the key and answers <b>instantly with no fetch</b>. Watch the call counter and the Console.',
      try: ['Click "Browser hydrate" first: there is no state, so it fetches.', 'Click "Server render", wait, then "Browser hydrate": instant, no extra fetch.', 'Change the key name in one of the calls to see a cache miss.', 'Remove <code>state.remove(KEY)</code> and think about stale data.'],
      code: `import { Component, Injectable, inject, signal, TransferState, makeStateKey } from '@angular/core';
import { Observable, of, delay, tap } from 'rxjs';

const KEY = makeStateKey<string[]>('products');

@Injectable({ providedIn: 'root' })
export class Products {
  private state = inject(TransferState);
  apiCalls = 0;

  load(): Observable<string[]> {
    if (this.state.hasKey(KEY)) {
      const v = this.state.get(KEY, []);
      this.state.remove(KEY);
      console.log('answered from TransferState, no API call');
      return of(v);
    }
    this.apiCalls++;
    console.log('calling the API...');
    return of(['Mug', 'Lamp', 'Desk']).pipe(delay(800));
  }

  serverStore(): Observable<string[]> {
    return this.load().pipe(tap(v => this.state.set(KEY, v)));
  }
}

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="server()">1. Server render (fetch + store)</button>
    <button (click)="browser()">2. Browser hydrate</button>
    <p>Items: {{ items().join(', ') || '(none)' }}</p>
    <p>API calls so far: {{ calls() }}</p>
  \`,
})
export class App {
  private p = inject(Products);
  items = signal<string[]>([]);
  calls = signal(0);
  server() { this.p.serverStore().subscribe(v => { this.items.set(v); this.calls.set(this.p.apiCalls); }); }
  browser() { this.items.set([]); this.p.load().subscribe(v => { this.items.set(v); this.calls.set(this.p.apiCalls); }); }
}` },
    {
      title: 'Event replay in miniature',
      desc: 'A "server HTML" button is inert until you press <b>Hydrate</b>. Clicks made before are <b>recorded</b> (the event contract) and replayed in order when hydration finishes, just like <code>withEventReplay()</code>. Untick "event replay" to see them lost.',
      try: ['Click "Add to cart" 3 times, then Hydrate: the cart jumps to 3.', 'Untick event replay and repeat: the cart stays at 0.', 'Click after hydration: handled directly.', 'Make hydration slower with a longer timeout.'],
      code: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <label><input type="checkbox" [checked]="replay()" (change)="replay.set(!replay())"> event replay</label>
    <p>
      <button (click)="click()">Add to cart</button>
      <button (click)="hydrate()" [disabled]="hydrated()">Hydrate ({{ hydrated() ? 'done' : 'press me' }})</button>
    </p>
    <p>Cart: <b>{{ cart() }}</b> | recorded events waiting: {{ recorded() }}</p>
  \`,
})
export class App {
  replay = signal(true);
  hydrated = signal(false);
  cart = signal(0);
  recorded = signal(0);

  click() {
    if (this.hydrated()) { this.cart.update(c => c + 1); return; }
    if (this.replay()) this.recorded.update(n => n + 1);     // event contract records it
    else console.log('click ignored: no JS listener yet');
  }

  hydrate() {
    console.log('hydrating...');
    setTimeout(() => {
      this.hydrated.set(true);
      const n = this.recorded();
      for (let i = 0; i < n; i++) this.cart.update(c => c + 1);   // replay in order
      this.recorded.set(0);
      console.log('replayed ' + n + ' events');
    }, 600);
  }
}` },
    {
      title: 'Spot the hydration mismatch',
      desc: 'A tiny "server render vs browser render" comparison. A component that uses the current time or a random number renders different text on each side: that is what triggers NG0500-style mismatches. The fixed version renders a stable value first and fills in the browser-only part afterwards.',
      try: ['Click "Compare renders" for each version.', 'Change the bad version to use <code>Math.random()</code>.', 'Add a second field to the good version that is set in an effect.', 'Think about what Angular would do with the bad one (error in dev, re-render in prod).'],
      code: `import { Component, signal } from '@angular/core';

function badRender(): string { return 'Time: ' + new Date().getMilliseconds() + 'ms'; }   // differs each call
function goodRenderServer(): string { return 'Time: --'; }                                 // stable first render
function goodRenderBrowser(): string { return 'Time: --'; }                                // same first render

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="check('bad')">Compare renders: bad</button>
    <button (click)="check('good')">Compare renders: good</button>
    <pre>{{ log() }}</pre>
  \`,
})
export class App {
  log = signal('');
  check(kind: 'bad' | 'good') {
    const server = kind === 'bad' ? badRender() : goodRenderServer();
    for (let i = 0; i < 2e6; i++) Math.sqrt(i);                      // time passes between server and browser
    const browser = kind === 'bad' ? badRender() : goodRenderBrowser();
    const same = server === browser;
    this.log.update(l => l + kind + ': server="' + server + '" browser="' + browser + '" => ' + (same ? 'OK, hydrates' : 'MISMATCH (NG0500 family)') + '\\n');
  }
}` },
  ],

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Enable hydration with event replay, add incremental hydration to a long product page, tune the HTTP transfer cache, and fix a deliberate mismatch.',
    arch: 'Angular CLI app with SSR, <code>provideClientHydration(withEventReplay(), withIncrementalHydration())</code>, <code>@defer (hydrate ...)</code> blocks, <code>TransferState</code>.',
    verify: [
      'The dev console reports hydrated components and no NG05xx errors.',
      'With the network throttled, a click on a primary button made before the bundle loads still takes effect (event replay).',
      'View Source shows the reviews block HTML; the Network panel shows its chunk only after scrolling.',
      'The API is called once per page (server), not again in the browser.',
    ],
    steps: [
      { t: 'Start from an SSR app', d: 'Create or reuse an app with SSR.',
        shell: 'ng new shop --ssr --style=css\ncd shop\nng generate component reviews' },
      { t: 'Turn on hydration features', d: 'Event replay and incremental hydration in the shared config.',
        code: `// src/app/app.config.ts
import { provideClientHydration, withEventReplay, withIncrementalHydration } from '@angular/platform-browser';

providers: [
  provideRouter(routes),
  provideHttpClient(withFetch()),
  provideClientHydration(withEventReplay(), withIncrementalHydration()),
]` },
      { t: 'Hydrate the reviews on viewport', d: 'The server renders it; the browser hydrates it when visible.',
        code: `// product.html (inline in the component, shown here)
@defer (hydrate on viewport; prefetch on idle) {
  <app-reviews [productId]="id()" />
} @placeholder {
  <div style="height: 300px">Reviews</div>
}
@defer (hydrate never) {
  <app-legal-footer />
}` },
      { t: 'Tune the HTTP transfer cache', d: 'Cache authenticated GETs only if the data is safe to embed in the page.',
        code: `provideClientHydration(
  withEventReplay(),
  withHttpTransferCacheOptions({
    includePostRequests: false,
    filter: (req) => !req.url.includes('/api/private'),
  }),
)` },
      { t: 'Skip a DOM-heavy widget', d: 'A third-party map builds its own DOM, so skip hydration for it.',
        code: `<app-store-map ngSkipHydration />` },
      { t: 'Verify the behaviour', d: 'Throttle the network in DevTools, click early, and inspect the console and Network.',
        shell: 'ng build\nnode dist/shop/server/server.mjs\n# DevTools: Network > Slow 4G; Performance > CPU 4x slowdown\n# Click "Add to cart" immediately after the HTML paints and confirm it still counts' },
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'div inside p (invalid nesting)', symptom: 'NG0500 on a perfectly "working" page.', cause: 'The browser parser auto-closes the <code>&lt;p&gt;</code> when it meets a <code>&lt;div&gt;</code>, so the real DOM differs from Angular\'s expected structure.', fix: 'Use valid HTML (<code>&lt;span&gt;</code> or <code>&lt;div&gt;</code> wrappers), add <code>&lt;tbody&gt;</code> in tables.' },
    { t: 'Time, random or locale in the first render', symptom: 'Text flickers or a mismatch appears in dev.', cause: 'Server and browser compute different values (time zone, <code>Math.random</code>, user agent).', fix: 'Render a stable value first; fill browser-only values in <code>afterNextRender</code>; share via TransferState.' },
    { t: 'CDN or proxy minifies the HTML', symptom: 'NG0507 or random mismatches only in production.', cause: 'The CDN removes comments/whitespace that hydration relies on.', fix: 'Disable HTML minification/rewriting for the app routes.' },
    { t: 'Third-party script edits the DOM', symptom: 'Mismatch errors that only some users see.', cause: 'Browser extensions or tag-manager scripts modify the DOM before hydration.', fix: 'Load third-party scripts after hydration (<code>afterNextRender</code>); wrap their targets in <code>ngSkipHydration</code> hosts.' },
    { t: 'ngSkipHydration everywhere', symptom: 'SSR page flickers and LCP regresses after load.', cause: 'The flag disables hydration for those components, so they are re-rendered.', fix: 'Fix the root cause of the mismatch; keep skip for real DOM-owning widgets only.' },
    { t: 'No event replay', symptom: 'Early clicks do nothing on a slow phone.', cause: '<code>withEventReplay()</code> missing.', fix: 'Add it to <code>provideClientHydration</code>; also reduce JS.' },
    { t: 'Secrets in TransferState', symptom: 'API tokens visible in View Source.', cause: 'Everything stored in TransferState or the HTTP transfer cache is serialised into the HTML.', fix: 'Never store secrets; filter private requests with <code>withHttpTransferCacheOptions({ filter })</code>.' },
    { t: 'hydrate trigger ignored', symptom: 'Deferred blocks hydrate immediately or never as expected.', cause: '<code>withIncrementalHydration()</code> missing or the app is not SSR.', fix: 'Enable the feature and verify in a production SSR build, not only <code>ng serve</code> without SSR.' },
  ],
  checklist: [
    '<code>provideClientHydration</code> is present and the dev console shows hydration succeeded.',
    '<code>withEventReplay()</code> is enabled for SSR apps with early interaction.',
    'HTML is valid (no block elements inside <code>&lt;p&gt;</code>, tables have <code>&lt;tbody&gt;</code>).',
    'No time, random or locale-dependent output in the first render.',
    'DOM-owning widgets use <code>afterNextRender</code> or <code>ngSkipHydration</code> on their host.',
    'CDN/proxy does not rewrite or minify the HTML.',
    'Heavy, non-interactive blocks use <code>hydrate never</code>; heavy interactive blocks use a trigger.',
    'TransferState and the HTTP cache contain no secrets.',
  ],
  quiz: [
    { q: 'What is the difference between destructive and non-destructive hydration?', a: ['Speed of the server', 'Destructive deletes and re-renders server DOM; non-destructive reuses it', 'One works only for routes', 'One uses signals'], c: 1, why: 'Non-destructive hydration adopts existing nodes and attaches listeners without re-creating them.' },
    { q: 'Which provider enables hydration?', a: ['<code>provideHydration()</code>', '<code>provideClientHydration()</code>', '<code>withSSR()</code>', '<code>provideServerRendering()</code>'], c: 1, why: '<code>provideClientHydration(...)</code> from <code>@angular/platform-browser</code>; <code>provideServerRendering</code> is the server side config.' },
    { q: 'What does <code>withEventReplay()</code> do?', a: ['Re-runs effects', 'Records clicks before hydration and replays them after', 'Caches HTTP', 'Disables hydration'], c: 1, why: 'A small inline script captures events; Angular replays them once listeners are attached.' },
    { q: 'Which syntax hydrates a block when it scrolls into view?', a: ['<code>@defer (on viewport)</code> only', '<code>@defer (hydrate on viewport)</code>', '<code>@if (hydrate)</code>', '<code>ngSkipHydration</code>'], c: 1, why: 'The <code>hydrate</code> triggers belong to incremental hydration.' },
    { q: 'You see NG0500. What is the most likely cause?', a: ['A missing provider', 'The DOM does not match what Angular expected (invalid HTML, non-deterministic render, DOM edits)', 'A failing HTTP call', 'A missing route'], c: 1, why: 'NG0500 is the hydration node mismatch error.' },
    { q: 'Where may <code>ngSkipHydration</code> be applied?', a: ['Any element', 'Only on a component host', 'Only in routes', 'Only on <code>@defer</code>'], c: 1, why: 'On a non-component node you get NG0504.' },
    { q: 'What does <code>@defer (hydrate never)</code> mean?', a: ['The block is removed', 'The server HTML stays and no client JS is loaded for it', 'It hydrates on idle', 'It renders only on the client'], c: 1, why: 'The block is static HTML with no hydration cost.' },
    { q: 'Why is TransferState useful?', a: ['It stores secrets safely', 'It carries server-computed data to the browser so work and requests are not repeated', 'It replaces signals', 'It speeds up the router'], c: 1, why: 'The server serialises it into the HTML; the client reads it. Never store secrets in it.' },
  ],
});
