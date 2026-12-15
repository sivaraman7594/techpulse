BOOK.add({
  id: 'routing', part: 10, order: 1, icon: '🧭', minutes: 50,
  title: 'Router fundamentals',
  tagline: 'Routes, outlets, links, params, lazy loading, redirects and the navigation lifecycle from URL to rendered component.',
  summary: 'The Angular <b>Router</b> maps the URL to a tree of components. You declare a <code>Routes</code> array, register it with <code>provideRouter()</code>, put a <code>&lt;router-outlet&gt;</code> where the page should appear and navigate with <code>routerLink</code> or <code>router.navigate()</code>. Under the hood each navigation is a <b>pipeline</b>: parse the URL into a <code>UrlTree</code>, recognise which routes match, run guards and resolvers, load lazy code, then activate components. Knowing that pipeline explains almost every routing bug.',
  analogy: 'The router is a <b>building receptionist</b>. A visitor arrives with an address (the URL). The receptionist reads it (parse), finds the right office on the directory (recognize), checks the visitor has a pass (guards), fetches the papers the office needs (resolvers), switches on the lights for a rarely used wing (lazy load) and finally walks the visitor in (activate). If the pass is wrong, the visitor is sent to the front desk (redirect) instead.',
  points: [
    '<code>provideRouter(routes, ...features)</code> in <code>app.config.ts</code>; routes are plain objects; components in routes are standalone. <code>RouterModule.forRoot</code> is legacy.',
    '<b>Route order matters</b>: the first match wins, so put specific paths before generic ones and the <code>**</code> wildcard last.',
    '<code>withComponentInputBinding()</code> binds <b>path params, query params, route <code>data</code> and resolved data</b> to the routed component\'s <code>input()</code>s with the same name. No <code>ActivatedRoute</code> subscription needed.',
    '<code>loadComponent</code> / <code>loadChildren</code> with dynamic <code>import()</code> create <b>lazy chunks</b>: the main bundle stays small.',
    '<code>redirectTo</code> can be a string or a <b>function</b> returning a string or <code>UrlTree</code>; it cannot be combined with guards on the same route.',
    'A navigation is a pipeline of events: <code>NavigationStart</code>, <code>RoutesRecognized</code>, <code>GuardsCheckStart/End</code>, <code>ResolveStart/End</code>, <code>ActivationStart/End</code>, <code>NavigationEnd</code> (or Cancel / Error).',
    'Default location strategy is <b>path</b> (<code>/products/3</code>, needs server fallback to <code>index.html</code>); <code>withHashLocation()</code> uses <code>#/products/3</code> and needs no server config.',
    'Page titles: set <code>title</code> on a route (string or function); customise globally with a <code>TitleStrategy</code>.',
  ],
  read: [
    { h: 'Setting up the router', p: `
      <pre><code>// app.routes.ts
import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'products', pathMatch: 'full' },
  { path: 'products', title: 'Products', loadComponent: () =&gt; import('./products/products').then(m =&gt; m.Products) },
  { path: 'products/:id', title: 'Product', loadComponent: () =&gt; import('./products/product-detail').then(m =&gt; m.ProductDetail) },
  { path: 'admin', loadChildren: () =&gt; import('./admin/admin.routes').then(m =&gt; m.ADMIN_ROUTES) },
  { path: '**', loadComponent: () =&gt; import('./not-found').then(m =&gt; m.NotFound) },
];

// app.config.ts
provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }));

// app.ts
@Component({ selector: 'app-root', imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: \`
    &lt;nav&gt;&lt;a routerLink="/products" routerLinkActive="active"&gt;Products&lt;/a&gt;&lt;/nav&gt;
    &lt;router-outlet /&gt;\` })
export class App {}</code></pre>
      <ul>
        <li><b><code>pathMatch: 'full'</code></b> on the empty-path redirect: without it the empty path is a <i>prefix</i> of every URL and you get a redirect loop.</li>
        <li><b>Wildcard</b> <code>**</code> matches anything left; keep it last. Many apps also send the real 404 status from the server when SSR is used.</li>
        <li><b><code>routerLink</code></b> builds a real <code>href</code> (so open-in-new-tab and SEO work) and navigates without a page load. Use it instead of <code>(click)="router.navigate(...)"</code> on non-link elements for accessibility.</li>
        <li><b><code>routerLinkActive</code></b> adds a CSS class when the link\'s URL is active; <code>[routerLinkActiveOptions]="{ exact: true }"</code> for the home link. It can also set <code>aria-current</code> via <code>ariaCurrentWhenActive</code>.</li>
      </ul>` },
    { h: 'How it works inside: the navigation pipeline', p: `
      <p>Every navigation (link click, <code>router.navigate</code>, browser back) becomes a <b>transition</b> run by the router\'s navigation transitions engine. Reading the source in this book\'s vendored Angular 22.3, the order is:</p>
      <ol>
        <li><b>NavigationStart</b>. A newer navigation <i>supersedes</i> an older one that is still running; the old one is cancelled.</li>
        <li><b>Parse</b>: the URL string becomes a <code>UrlTree</code> (segment groups, query params, fragment) through the <code>UrlSerializer</code>.</li>
        <li><b>Recognize</b>: the router walks the <code>Routes</code> config against the tree. This step applies <code>redirectTo</code>, evaluates <code>canMatch</code>, loads lazy <code>loadChildren</code> configs and produces a <code>RouterStateSnapshot</code> (the future tree of <code>ActivatedRouteSnapshot</code>s with params, data). Event: <code>RoutesRecognized</code>.</li>
        <li><b>Guards</b> (<code>GuardsCheckStart</code> ... <code>End</code>): <code>canDeactivate</code> on routes being left, then <code>canActivateChild</code> / <code>canActivate</code> on routes being entered. Any <code>false</code> cancels; a returned <code>UrlTree</code> (or <code>RedirectCommand</code>) starts a new navigation instead.</li>
        <li><b>Resolvers</b> (<code>ResolveStart</code> ... <code>End</code>): <code>resolve</code> functions run, results are merged into <code>route.data</code>.</li>
        <li><b>loadComponent</b>: lazy components are fetched. (They load after guards and resolvers, so a user who fails a guard never downloads the page.)</li>
        <li><b>Activate</b>: <code>ActivationStart</code>, outlets create/reuse components, inputs are bound, <code>ActivationEnd</code>. With view transitions the DOM update is wrapped in <code>document.startViewTransition</code>.</li>
        <li><b>NavigationEnd</b>; the URL is committed to the browser history (by default after success: <code>urlUpdateStrategy: 'deferred'</code>).</li>
      </ol>
      <p>The result is a <b>router state tree</b> of <code>ActivatedRoute</code> objects mirroring the outlet tree. Components are <b>reused</b> when only params change (<code>/products/1</code> to <code>/products/2</code> keeps the same instance, so read params reactively, e.g. via input binding). Any failure raises <code>NavigationError</code> (unhandled exceptions in guards/resolvers/loaders) or <code>NavigationCancel</code> (guard said false, superseded).</p>
      <p class="note">Open the <b>Live diagram</b> tab: each box is one stage, and the scenarios let you break a guard, slow a resolver or lose a lazy chunk.</p>` },
    { h: 'Reading params: the three ways', p: `
      <table><tr><th>Way</th><th>Code</th><th>Notes</th></tr>
      <tr><td><b>Input binding (recommended)</b></td><td><code>id = input.required&lt;string&gt;();</code> with <code>withComponentInputBinding()</code></td><td>Signals; works for path params, query params, <code>data</code> and <code>resolve</code> results. Param names must match input names (or use <code>alias</code>).</td></tr>
      <tr><td><b>ActivatedRoute observables</b></td><td><code>route.paramMap.pipe(map(p =&gt; p.get('id')))</code> or <code>toSignal(route.paramMap)</code></td><td>Reactive; the right choice in services or when inputs are not enabled.</td></tr>
      <tr><td><b>Snapshot</b></td><td><code>route.snapshot.paramMap.get('id')</code></td><td>Read once. <b>Bug-prone</b>: it does not update when the component is reused for a new id.</td></tr></table>
      <pre><code>@Component({ template: \`&lt;h2&gt;Product {{ id() }}&lt;/h2&gt;\` })
export class ProductDetail {
  id = input.required&lt;string&gt;();            // /products/:id
  sort = input&lt;string&gt;();                    // ?sort=price  (query param; undefined when absent)
  product = computed(() =&gt; this.catalog.byId(this.id()));
  private catalog = inject(Catalog);
}</code></pre>
      <p>Link with params: <code>[routerLink]="['/products', p.id]" [queryParams]="{ sort: 'price' }" fragment="reviews"</code>. Programmatic: <code>router.navigate(['/products', id], { queryParams: { sort: 'price' }, queryParamsHandling: 'merge' })</code>. Relative navigation uses <code>{ relativeTo: this.route }</code>.</p>` },
    { h: 'Lazy loading routes', p: `
      <p><code>loadComponent</code> splits one component into its own chunk; <code>loadChildren</code> splits a <b>whole sub-tree</b> (a feature area with its own routes file). Both take a function returning a Promise of the component class or of a <code>Routes</code> array.</p>
      <pre><code>// feature routes file: admin.routes.ts
export const ADMIN_ROUTES: Routes = [
  { path: '', component: AdminShell, children: [
      { path: 'users', loadComponent: () =&gt; import('./users').then(m =&gt; m.Users) },
      { path: 'reports', loadComponent: () =&gt; import('./reports').then(m =&gt; m.Reports) },
  ] },
];</code></pre>
      <p>The build (esbuild-based application builder) turns every dynamic <code>import()</code> into a separate chunk; the router calls it on demand and caches the result. Default exports let you write <code>loadComponent: () =&gt; import('./users')</code>. Preloading (next chapter) can fetch chunks in the background before they are needed. A failed chunk download (offline, deploy replaced the files) is a <code>NavigationError</code>: handle it (see Pitfalls).</p>` },
    { h: 'Redirects, wildcards and 404s', p: `
      <pre><code>const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },              // static redirect
  { path: 'old-shop/:id', redirectTo: ({ params }) =&gt; '/products/' + params['id'] },   // function redirect
  { path: 'profile', redirectTo: () =&gt; inject(Auth).loggedIn() ? '/account' : '/login' }, // can use inject()
  { path: 'home', component: Home },
  { path: '**', component: NotFound, title: 'Not found' },
];</code></pre>
      <ul>
        <li>A <b>function redirect</b> receives a snapshot-like object (<code>params</code>, <code>queryParams</code>, <code>url</code>, <code>data</code>...) and runs in an injection context, so it can <code>inject()</code> a service. It returns a string or a <code>UrlTree</code>. It runs during <b>recognize</b>, before guards, so it is for routing decisions, not for security.</li>
        <li><code>redirectTo</code> cannot be combined with <code>canMatch</code>/<code>canActivate</code> on the same route (the router throws a configuration error). Use a guard that returns a <code>UrlTree</code> instead.</li>
        <li>Redirects with params: <code>':id'</code> in the target path is replaced by the matched value.</li>
      </ul>` },
    { h: 'Location strategies, base href and titles', p: `
      <table><tr><th></th><th>Path (default)</th><th>Hash</th></tr>
      <tr><td>URL</td><td><code>https://shop.example/products/3</code></td><td><code>https://shop.example/#/products/3</code></td></tr>
      <tr><td>Enable</td><td>default; <code>&lt;base href="/"&gt;</code> in <code>index.html</code></td><td><code>provideRouter(routes, withHashLocation())</code></td></tr>
      <tr><td>Server</td><td>Must serve <code>index.html</code> for unknown paths (SPA fallback)</td><td>No config; works on any static host</td></tr>
      <tr><td>SEO / SSR</td><td>Normal URLs; works with SSR</td><td>Crawlers and SSR cannot see the hash; avoid</td></tr>
      <tr><td>Use</td><td>Almost always</td><td>Legacy hosting, embedded webviews, file://</td></tr></table>
      <p><b>Titles</b>: <code>{ path: 'products', title: 'Products' }</code> sets <code>document.title</code> after a successful navigation. A <code>title</code> can be a function (<code>ResolveFn&lt;string&gt;</code>) for dynamic titles. For a suffix on every title provide a custom strategy:</p>
      <pre><code>@Injectable({ providedIn: 'root' })
export class ShopTitleStrategy extends TitleStrategy {
  private title = inject(Title);
  override updateTitle(snapshot: RouterStateSnapshot) {
    const t = this.buildTitle(snapshot);
    this.title.setTitle(t ? t + ' | Shop' : 'Shop');
  }
}
// providers: [{ provide: TitleStrategy, useClass: ShopTitleStrategy }]</code></pre>
      <p>Also configure the router with <code>withRouterConfig({ onSameUrlNavigation: 'reload', paramsInheritanceStrategy: 'always' })</code> when you need these behaviours, and <code>withNavigationErrorHandler(fn)</code> for a global place to handle failed navigations.</p>` },
    { h: 'Router state, programmatic navigation and UrlTree', p: `
      <pre><code>const router = inject(Router);
router.navigate(['/products', 42], { queryParams: { tab: 'reviews' } });   // array of commands
router.navigateByUrl('/products/42?tab=reviews');                          // string url
const tree = router.parseUrl('/products/42?tab=reviews#top');              // UrlTree
tree.queryParams;  // { tab: 'reviews' }   tree.fragment; // 'top'
router.createUrlTree(['/login'], { queryParams: { returnUrl: '/admin' } });  // build without navigating
router.isActive('/products', { paths: 'subset', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' });
router.events.pipe(filter(e =&gt; e instanceof NavigationEnd)).subscribe(e =&gt; track(e.urlAfterRedirects));</code></pre>
      <p><code>navigate()</code> returns a Promise: <code>true</code> if it succeeded, <code>false</code> if cancelled (guard said no), and it rejects on <code>NavigationError</code> unless handled. <code>Router.currentNavigation()</code> tells you if one is in progress. Prefer returning a <code>UrlTree</code> from guards over calling <code>router.navigate</code> inside them: it keeps one navigation in flight and avoids races.</p>` },
  ],
  terms: [
    ['Routes', 'The array of route objects (<code>path</code>, <code>component</code>/<code>loadComponent</code>, <code>children</code>, guards...) that describes the app\'s URL space.'],
    ['provideRouter', 'Registers the Router and its features (<code>withComponentInputBinding</code>, <code>withHashLocation</code>, <code>withPreloading</code>, ...).'],
    ['RouterOutlet', 'The placeholder directive where the routed component is created.'],
    ['routerLink', 'Directive that turns an element into a navigation link and builds its <code>href</code>.'],
    ['routerLinkActive', 'Directive that adds CSS classes while its link (or a child link) matches the current URL.'],
    ['UrlTree', 'Parsed, immutable representation of a URL: segment groups per outlet, query params and fragment.'],
    ['ActivatedRoute', 'Per-outlet object holding the params, query params, data and URL segments of the active route; reactive via observables.'],
    ['Route snapshot', 'A frozen view of a route at one moment (<code>ActivatedRouteSnapshot</code>); not updated when params change.'],
    ['pathMatch', '<code>\'prefix\'</code> (default) or <code>\'full\'</code>; controls whether a path must match the whole remaining URL.'],
    ['Lazy loading', 'Fetching a route\'s code only when it is first visited, via <code>loadComponent</code> / <code>loadChildren</code> and <code>import()</code>.'],
    ['Wildcard route', 'The <code>**</code> path that matches any URL not matched earlier; used for 404 pages.'],
    ['Redirect function', 'A <code>redirectTo</code> that is a function returning a string or UrlTree, evaluated during route recognition.'],
    ['Component input binding', 'Router feature that sets component inputs from route params, query params, data and resolved data.'],
    ['LocationStrategy', 'Decides how the URL is read/written: <code>PathLocationStrategy</code> (default) or <code>HashLocationStrategy</code>.'],
    ['TitleStrategy', 'Service that sets the document title after navigation; replace it to customise the format.'],
    ['Navigation event', 'Events emitted through <code>router.events</code> as a navigation progresses (Start, GuardsCheck, Resolve, End, Cancel, Error).'],
  ],
  links: [
    ['Angular: Routing overview', 'https://angular.dev/guide/routing'],
    ['Angular: Define routes', 'https://angular.dev/guide/routing/define-routes'],
    ['Angular: Common routing tasks', 'https://angular.dev/guide/routing/common-router-tasks'],
    ['Angular: Router reference', 'https://angular.dev/guide/routing/router-reference'],
    ['Angular: Router API', 'https://angular.dev/api/router/Router'],
    ['Angular: Lazy loading', 'https://angular.dev/guide/routing/define-routes#lazily-loaded-routes'],
  ],
  related: ['routing-advanced', 'defer-lazy', 'di', 'signals'],

  arch: [
    {
      id: 'navpipe', title: 'The navigation pipeline', vb: [360, 600],
      desc: 'A navigation flows <b>top to bottom</b>: parse, recognize, guards, resolvers, lazy load, activate, render. Links are <b>sync</b>: each stage waits for the next, so a slow resolver or lost chunk stalls the whole navigation while the <i>old page stays on screen</i>. Red nodes catch redirects and errors.',
      normal: 'Normal: every navigation passes all stages and renders the page.',
      labels: { sent: 'navigations', done: 'rendered', waiting: 'waiting', retry: 'retries', dlq: 'redirect / error', failed: 'dropped' },
      zones: [{ label: 'Router (inside the browser)', x: 8, y: 80, w: 344, h: 440, tone: 'net' }],
      nodes: [
        { id: 'nav', label: 'Navigation', sub: 'click / back / url', icon: '🔗', x: 120, y: 40, kind: 'source', rate: 0.9,
          info: { what: 'A <code>routerLink</code> click, <code>router.navigate()</code>, or the browser back button.' } },
        { id: 'parse', label: 'Parse URL', sub: 'string to UrlTree', icon: '🔤', x: 120, y: 110, conc: 6, cap: 10,
          info: { what: 'The <code>UrlSerializer</code> turns <code>/products/42?tab=a#top</code> into a <code>UrlTree</code>.', how: ['Segments per outlet', 'Query params + fragment'] } },
        { id: 'recog', label: 'Recognize', sub: 'match + redirects', icon: '🧩', x: 120, y: 180, conc: 6, cap: 10,
          info: { what: 'Matches the URL against <code>Routes</code> in order; applies <code>redirectTo</code> (incl. function redirects), <code>canMatch</code>, loads <code>loadChildren</code> configs, builds the target <code>RouterStateSnapshot</code>.', breaks: ['First match wins: wrong route order = wrong page', 'Missing <code>pathMatch: \'full\'</code> on \'\' redirect = loop'] } },
        { id: 'guard', label: 'Guards', sub: 'canActivate etc.', icon: '🛂', x: 120, y: 250, kind: 'sec', conc: 6, cap: 10,
          info: { what: '<code>canDeactivate</code> then <code>canActivateChild</code>/<code>canActivate</code>. May return <code>true</code>, <code>false</code> or a <code>UrlTree</code> to redirect.', how: ['Functional guards use <code>inject()</code>', 'Async guards (Promise/Observable) are awaited'], breaks: ['Observable that never completes blocks navigation forever'] } },
        { id: 'res', label: 'Resolvers', sub: 'fetch route data', icon: '📥', x: 120, y: 320, conc: 3, cap: 4,
          info: { what: '<code>resolve</code> functions load data before the page shows. Results land in <code>route.data</code> (and component inputs with input binding).', breaks: ['Slow resolver = blank wait; add a progress bar from router events'] } },
        { id: 'chunk', label: 'loadComponent', sub: 'lazy chunk', icon: '📦', x: 120, y: 390, kind: 'ext', conc: 4, cap: 6,
          info: { what: 'Dynamic <code>import()</code> of the route\'s chunk, after guards and resolvers.', breaks: ['Offline or a redeploy removed the old chunk: ChunkLoadError / NavigationError'] } },
        { id: 'act', label: 'Activate', sub: 'create + bind', icon: '⚡', x: 120, y: 460, conc: 6, cap: 10,
          info: { what: 'Outlets create or reuse components, bind inputs, then <code>NavigationEnd</code> fires and the URL is committed.' } },
        { id: 'dom', label: 'Page rendered', sub: 'new view visible', icon: '🖥️', x: 120, y: 530, kind: 'store', conc: 6, cap: 10,
          info: { what: 'Change detection renders the new component tree inside the outlet.' } },
        { id: 'redir', label: 'Redirect', sub: 'UrlTree / login', icon: '↪️', x: 295, y: 180, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'A guard returned <code>false</code> or a <code>UrlTree</code>: the current navigation is cancelled and (for a UrlTree) a new one starts.' } },
        { id: 'nerr', label: 'NavigationError', sub: 'error handler', icon: '💥', x: 295, y: 390, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Thrown in a resolver or lazy load: the navigation fails, the old page stays and <code>NavigationError</code> is emitted. Handle with <code>withNavigationErrorHandler</code>.' } },
      ],
      links: [
        { from: 'nav', to: 'parse', sync: true },
        { from: 'parse', to: 'recog', sync: true },
        { from: 'recog', to: 'guard', sync: true },
        { from: 'guard', to: 'res', sync: true },
        { from: 'res', to: 'chunk', sync: true },
        { from: 'chunk', to: 'act', sync: true },
        { from: 'act', to: 'dom' },
        { from: 'recog', to: 'redir', fail: true, label: 'guard no', via: [[295, 215]] },
        { from: 'res', to: 'nerr', fail: true, label: 'load error', via: [[295, 355]] },
      ],
      scenarios: [
        { id: 'guard', label: 'Guard says no', down: ['guard'], desc: '<b>A guard rejects.</b> The pipeline stops after Recognize; the navigation goes to the red Redirect node (login page or cancel). Nothing downstream runs, no lazy chunk is downloaded.' },
        { id: 'slow', label: 'Slow resolver', slow: { res: 0.15 }, desc: '<b>The resolver\'s API is slow.</b> Navigations queue at Resolvers and the user keeps seeing the old page. Show a progress indicator from router events or load data in the component instead.' },
        { id: 'chunk', label: 'Chunk lost', down: ['chunk'], desc: '<b>The lazy chunk cannot be downloaded</b> (offline or a new deploy removed it). The navigation ends in <b>NavigationError</b>. Handle it: show a "reload" message or do a full page reload to pick up the new build.' },
        { id: 'spam', label: 'Click spam ×5', load: 5, desc: '<b>The user clicks around fast.</b> The router only completes the latest navigation and cancels superseded ones. Watch work pile up at the narrowest stages (Resolvers).' },
      ],
    },
  ],

  flows: [
    {
      title: 'One navigation, step by step', diagram: 'navpipe',
      desc: 'From <code>routerLink</code> click on <code>/products/42</code> to the rendered page.',
      steps: [
        { t: 'The click becomes a navigation', links: ['nav>parse'], d: '<p><code>routerLink</code> prevents the full page load and calls <code>router.navigateByUrl</code>. <code>NavigationStart</code> is emitted. If another navigation is running it is cancelled.</p>' },
        { t: 'URL becomes a UrlTree', nodes: ['parse'], d: '<p><code>/products/42?tab=a#top</code> turns into segment <code>products</code> / <code>42</code>, query <code>{ tab: \'a\' }</code> and fragment <code>top</code>.</p>' },
        { t: 'Recognize: find the matching routes', links: ['parse>recog'], d: '<p>The router tries routes top to bottom. It applies redirects, evaluates <code>canMatch</code>, loads <code>loadChildren</code> and captures <code>:id = 42</code>. Event <code>RoutesRecognized</code>.</p>', tip: 'Order routes from specific to general; <code>**</code> last.' },
        { t: 'Guards decide', links: ['recog>guard'], d: '<p><code>canDeactivate</code> on the page being left, then <code>canActivate</code> on the page being entered. <code>true</code> continues. <code>false</code> cancels. A <code>UrlTree</code> starts a new navigation to that URL.</p>', warn: 'Guards are UX, not security. Always enforce access on the server.' },
        { t: 'Resolvers fetch data', links: ['guard>res'], d: '<p>Each <code>resolve</code> function runs; results go into <code>route.data</code>. With input binding they become component inputs.</p>' },
        { t: 'Lazy component is loaded', links: ['res>chunk'], d: '<p><code>import()</code> downloads the chunk (once; cached afterwards).</p>' },
        { t: 'Activate and render', links: ['chunk>act', 'act>dom'], d: '<p>The outlet creates (or reuses) the component, binds inputs, <code>NavigationEnd</code> is emitted, the URL is pushed to history and change detection renders the page. Title strategy sets <code>document.title</code>.</p>' },
        { t: 'Failure paths', links: ['recog>redir', 'res>nerr'], d: '<p>Guard rejection ends in <b>NavigationCancel</b> (or a redirect). Exceptions in resolvers or lazy loads end in <b>NavigationError</b>. The previous page stays visible in both cases.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Ways to organise routing in an Angular app, from the default to special cases.',
    cols: ['', 'Eager routes', 'loadComponent per route', 'loadChildren per feature', 'Hash location', 'Path + SSR', 'Micro-frontend shell'],
    rows: [
      ['First bundle', 'Largest', 'Small', 'Small', 'Same as the rest', 'Same, plus server HTML', 'Shell only'],
      ['Config style', 'Component imported in the routes file', '<code>() =&gt; import()</code> per route', 'Feature <code>*.routes.ts</code> files', 'Feature flag on provideRouter', 'Server renders routes', 'Remote routes loaded at runtime'],
      ['Navigation latency', 'Instant', 'One chunk fetch on first visit', 'One chunk for the feature', '-', '-', 'Remote fetch on first visit'],
      ['Hosting needs', 'SPA fallback', 'SPA fallback', 'SPA fallback', 'None', 'Node/edge server', 'Module/Native federation setup'],
      ['Good for', 'Tiny apps, critical first page', 'Default for pages', 'Large areas with shared shell/guards', 'Legacy hosts, webviews', 'SEO, fast first paint', 'Independent teams (see architecture chapter)'],
    ],
    best: [
      { name: 'loadComponent for pages + loadChildren for feature areas (default)', when: 'Nearly every app. Keep the landing route eager only if it is always the first thing users see.' },
      { name: 'Eager routes', when: 'A very small app or a route that must be instant offline.' },
      { name: 'Path location strategy', when: 'Always, unless the host cannot provide an SPA fallback.' },
      { name: 'Hash location', when: 'Static hosts without rewrite rules, webviews, file protocol.' },
      { name: 'Function redirects', when: 'Legacy URL maps and decisions based on params or a service (not for security).' },
    ],
  },
  decide: {
    title: 'How should I define this route?', start: 'q1',
    nodes: {
      q1: { q: 'Is this a whole feature area (many pages, own guards or providers)?', a: [['Yes', 'rChildren'], ['No, a single page', 'q2']] },
      q2: { q: 'Is the page needed for the very first screen on every visit?', a: [['Yes', 'rEager'], ['No', 'rLazy']] },
      rChildren: { r: 'loadChildren with a feature routes file', why: 'One chunk for the area, route-level providers and guards stay together, easy to move into a library.' },
      rEager: { r: 'component: eager route', why: 'No extra round trip for the landing page. Keep it small.' },
      rLazy: { r: 'loadComponent', why: 'Keeps the main bundle small; combine with a preloading strategy for likely next pages.' },
    },
  },

  cost: {
    intro: 'A <b>bundle budget</b> for the first screen: how long users wait to download your JavaScript, with and without lazy routes. Numbers are rough; edit them.',
    measure: { suffix: ' ms', per: ' until the first two pages work', unit: 'ms' },
    inputs: [
      { id: 'total', label: 'Total app JS (compressed)', min: 100, max: 3000, val: 900, unit: 'KB', log: true },
      { id: 'first', label: 'Share needed by the first route', min: 5, max: 100, val: 30, unit: '%' },
      { id: 'speed', label: 'Network speed (4G ~ 5000, slow 3G ~ 400)', min: 200, max: 20000, val: 3000, log: true, unit: 'Kbit/s' },
    ],
    plans: [
      { name: 'All routes eager', note: 'one big main bundle', items: [{ label: 'Download everything', unit: 'ms', price: 1, qty: v => v.total * 8 / v.speed * 1000 }] },
      { name: 'Lazy routes', note: 'first route now, the next page waits for its chunk (a 15 percent slice)', items: [{ label: 'Download first-route code', unit: 'ms', price: 1, qty: v => v.total * v.first / 100 * 8 / v.speed * 1000 }, { label: 'Request latency per chunk (about)', unit: 'ms', price: 1, qty: v => 160 }, { label: 'Second page chunk on first visit', unit: 'ms', price: 1, qty: v => v.total * 0.15 * 8 / v.speed * 1000 }] },
      { name: 'Lazy + preload others later', note: 'same first load; the next chunk is already there', items: [{ label: 'Download first-route code', unit: 'ms', price: 1, qty: v => v.total * v.first / 100 * 8 / v.speed * 1000 }, { label: 'Request latency (about)', unit: 'ms', price: 1, qty: v => 80 }] },
    ],
    tips: [
      'Parse and execute time on a mid-range phone often exceeds download time; less JS helps twice.',
      'Preloading does not change the first load, it removes the wait for the second page.',
      'Measure with <code>ng build</code> stats and Lighthouse; budgets in <code>angular.json</code> fail the build when a bundle grows too much.',
    ],
  },

  playground: [
    {
      title: 'Routes, links, params and a wildcard',
      desc: 'A real router running in the page (with mocked location). <code>routerLink</code> navigates; <code>withComponentInputBinding()</code> turns the <code>:id</code> path param and the <code>?sort</code> query param into signal inputs; <code>**</code> catches unknown URLs.',
      try: ['Click Product 2 and watch the same component update (it is reused).', 'Add <code>[queryParams]="{ sort: \'price\' }"</code> to a link and read it in the component.', 'Move the <code>**</code> route to the top: everything becomes "not found".'],
      code: `import { Component, input } from '@angular/core';
import { provideRouter, withComponentInputBinding, RouterOutlet, RouterLink, RouterLinkActive, Routes } from '@angular/router';
import { provideLocationMocks } from '@angular/common/testing';

@Component({ selector: 'home-page', template: '<h3>Home</h3><p>Welcome to the shop.</p>' })
class Home {}

@Component({
  selector: 'product-page',
  template: '<h3>Product {{ id() }}</h3><p>sort = {{ sort() ?? "none" }}</p>',
})
class ProductPage {
  id = input.required<string>();
  sort = input<string>();
}

@Component({ selector: 'not-found', template: '<h3>404</h3><p>No such page.</p>' })
class NotFound {}

const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', component: Home, title: 'Home' },
  { path: 'products/:id', component: ProductPage, title: 'Product' },
  { path: '**', component: NotFound },
];

const appProviders = [provideRouter(routes, withComponentInputBinding()), provideLocationMocks()];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  styles: ['a { margin-right: 10px } a.active { font-weight: bold; color: #0a6 }'],
  template: \`
    <nav>
      <a routerLink="/home" routerLinkActive="active">Home</a>
      <a routerLink="/products/1" routerLinkActive="active">Product 1</a>
      <a [routerLink]="['/products', 2]" [queryParams]="{ sort: 'price' }" routerLinkActive="active">Product 2 (sorted)</a>
      <a routerLink="/nowhere">Broken</a>
    </nav>
    <router-outlet />
  \`,
})
export class App {}` },
    {
      title: 'Navigation events, function redirect and lazy load',
      desc: 'Logs every router event so you can see the pipeline order. <code>old-shop/:id</code> uses a <b>function redirect</b>; <code>lazy</code> uses <code>loadComponent</code> with a promise.',
      try: ['Click "Old URL" and compare the events: a redirect happens during recognize.', 'Click "Lazy page": the first visit shows an extra delay before ActivationStart.', 'Add <code>NavigationCancel</code> to the logged event types and navigate twice quickly.'],
      code: `import { Component, inject, signal } from '@angular/core';
import { provideRouter, Router, RouterOutlet, RouterLink, Routes, NavigationStart, RoutesRecognized, GuardsCheckEnd, ResolveEnd, ActivationEnd, NavigationEnd } from '@angular/router';
import { provideLocationMocks } from '@angular/common/testing';

@Component({ selector: 'a-page', template: '<p>Page A</p>' })
class PageA {}
@Component({ selector: 'lazy-page', template: '<p>I was loaded lazily</p>' })
class LazyPage {}
@Component({ selector: 'detail-page', template: '<p>Product detail</p>' })
class Detail {}

const routes: Routes = [
  { path: '', component: PageA, pathMatch: 'full' },
  { path: 'products/:id', component: Detail },
  { path: 'old-shop/:id', redirectTo: ({ params }) => '/products/' + params['id'] },
  { path: 'lazy', loadComponent: () => new Promise<typeof LazyPage>(r => setTimeout(() => r(LazyPage), 300)) },
];
const appProviders = [provideRouter(routes), provideLocationMocks()];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: \`
    <a routerLink="/">A</a> | <a routerLink="/old-shop/7">Old URL</a> | <a routerLink="/lazy">Lazy page</a>
    <router-outlet />
    <ol>@for (l of log(); track $index) { <li>{{ l }}</li> }</ol>
  \`,
})
export class App {
  log = signal<string[]>([]);
  constructor() {
    inject(Router).events.subscribe(e => {
      const name = e.constructor.name;
      if ([NavigationStart, RoutesRecognized, GuardsCheckEnd, ResolveEnd, ActivationEnd, NavigationEnd].some(t => e instanceof t)) {
        const url = (e as any).urlAfterRedirects ?? (e as any).url ?? '';
        this.log.update(l => [...l, name + ' ' + url]);
        console.log(name + ' ' + url);
      }
    });
  }
}` },
    {
      title: 'Inside the UrlTree',
      desc: 'Parse a URL string into the <code>UrlTree</code> the router really uses, and build one back with <code>createUrlTree</code>. Nothing is navigated; this shows what recognition works on.',
      try: ['Change the URL to include two named outlets: <code>/inbox(side:help)</code>.', 'Add matrix params: <code>/products;color=red/42</code>.', 'Use <code>router.createUrlTree([\'/a\', \'b\'], { fragment: \'x\' })</code>.'],
      code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, UrlTree, PRIMARY_OUTLET } from '@angular/router';
import { provideLocationMocks } from '@angular/common/testing';

const appProviders = [provideRouter([]), provideLocationMocks()];

@Component({
  selector: 'app-root',
  template: \`
    <p>URL: <code>{{ url }}</code></p>
    <p>Segments: <b>{{ segments }}</b></p>
    <p>Query params: <b>{{ query }}</b></p>
    <p>Fragment: <b>{{ fragment }}</b></p>
    <p>Rebuilt: <code>{{ rebuilt }}</code></p>
  \`,
})
export class App {
  private router = inject(Router);
  url = '/products/42?sort=price&page=2#reviews';
  tree: UrlTree = this.router.parseUrl(this.url);
  primary = this.tree.root.children[PRIMARY_OUTLET];
  segments = this.primary.segments.map(s => s.path).join(' / ');
  query = JSON.stringify(this.tree.queryParams);
  fragment = this.tree.fragment;
  rebuilt = this.router.serializeUrl(this.router.createUrlTree(['/login'], { queryParams: { returnUrl: this.url } }));
}` },
  ],

  build: {
    intro: 'Build a routed shop shell with lazy feature areas, input-bound params, a function redirect, a 404 page, a title strategy and a navigation progress bar.',
    arch: 'Angular CLI standalone app. <code>app.routes.ts</code> with eager home, lazy <code>products</code> and <code>admin</code> areas. <code>App</code> shows a progress bar driven by router events.',
    verify: ['Network tab: the products chunk loads only on first visit.', 'Reload on <code>/products/42</code>: the page works (server SPA fallback).', 'Unknown URL shows the 404 page and its title.', '<code>/old-shop/7</code> ends up at <code>/products/7</code>.'],
    steps: [
      { t: 'Create the app and features', shell: 'ng new shop --routing --style=css\ncd shop\nng generate component home\nng generate component products/product-list\nng generate component products/product-detail\nng generate component not-found' },
      { t: 'Routes', d: 'Lazy feature area, params, redirects, wildcard last.', code: '// src/app/app.routes.ts\nimport { Routes } from \'@angular/router\';\nimport { Home } from \'./home/home\';\n\nexport const routes: Routes = [\n  { path: \'\', component: Home, title: \'Home\', pathMatch: \'full\' },\n  { path: \'products\', loadChildren: () => import(\'./products/products.routes\').then(m => m.PRODUCT_ROUTES) },\n  { path: \'old-shop/:id\', redirectTo: ({ params }) => \'/products/\' + params[\'id\'] },\n  { path: \'**\', loadComponent: () => import(\'./not-found/not-found\').then(m => m.NotFound), title: \'Not found\' },\n];\n\n// src/app/products/products.routes.ts\nexport const PRODUCT_ROUTES: Routes = [\n  { path: \'\', title: \'Products\', loadComponent: () => import(\'./product-list/product-list\').then(m => m.ProductList) },\n  { path: \':id\', title: \'Product\', loadComponent: () => import(\'./product-detail/product-detail\').then(m => m.ProductDetail) },\n];' },
      { t: 'Router features', d: 'Input binding, scroll restoration and a global error handler.', code: '// src/app/app.config.ts\nimport { provideRouter, withComponentInputBinding, withInMemoryScrolling, withNavigationErrorHandler } from \'@angular/router\';\n\nprovideRouter(\n  routes,\n  withComponentInputBinding(),\n  withInMemoryScrolling({ scrollPositionRestoration: \'enabled\', anchorScrolling: \'enabled\' }),\n  withNavigationErrorHandler(e => console.error(\'Navigation failed\', e)),\n)' },
      { t: 'Detail page with input binding', code: '// src/app/products/product-detail/product-detail.ts\nimport { Component, input } from \'@angular/core\';\n\n@Component({ selector: \'app-product-detail\', template: `<h2>Product {{ id() }}</h2>` })\nexport class ProductDetail {\n  id = input.required<string>();\n}' },
      { t: 'Title strategy', d: 'Append the site name to every title.', code: '// src/app/shop-title.strategy.ts\nimport { Injectable, inject } from \'@angular/core\';\nimport { Title } from \'@angular/platform-browser\';\nimport { RouterStateSnapshot, TitleStrategy } from \'@angular/router\';\n\n@Injectable({ providedIn: \'root\' })\nexport class ShopTitleStrategy extends TitleStrategy {\n  private title = inject(Title);\n  override updateTitle(s: RouterStateSnapshot) {\n    const t = this.buildTitle(s);\n    this.title.setTitle(t ? t + \' | Shop\' : \'Shop\');\n  }\n}\n// app.config.ts providers: { provide: TitleStrategy, useClass: ShopTitleStrategy }' },
      { t: 'Progress bar from router events', d: 'Show while a navigation is running.', code: '// src/app/app.ts\nimport { Component, inject, signal } from \'@angular/core\';\nimport { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router, RouterLink, RouterOutlet } from \'@angular/router\';\n\n@Component({ selector: \'app-root\', imports: [RouterOutlet, RouterLink], template: `\n  @if (busy()) { <div class="bar"></div> }\n  <nav><a routerLink="/">Home</a> <a routerLink="/products">Products</a></nav>\n  <router-outlet />` })\nexport class App {\n  busy = signal(false);\n  constructor() {\n    inject(Router).events.subscribe(e => {\n      if (e instanceof NavigationStart) this.busy.set(true);\n      else if (e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError) this.busy.set(false);\n    });\n  }\n}' },
    ],
  },

  pitfalls: [
    { t: 'Redirect loop on the empty path', symptom: 'Browser hangs or "too many redirects".', cause: '<code>{ path: \'\', redirectTo: \'home\' }</code> without <code>pathMatch: \'full\'</code>; the empty path is a prefix of every URL.', fix: 'Add <code>pathMatch: \'full\'</code>.' },
    { t: 'Wrong page because of route order', symptom: 'A specific URL shows the wrong component or the 404.', cause: 'First match wins; a generic or <code>**</code> route came earlier.', fix: 'Specific first, parameter routes next, wildcard last.' },
    { t: 'Snapshot params go stale', symptom: 'Going from /products/1 to /products/2 changes the URL but not the content.', cause: 'The component was reused and read <code>snapshot.paramMap</code> once.', fix: 'Use input binding, <code>toSignal(route.paramMap)</code> or the observable.' },
    { t: '404 on refresh in production', symptom: 'Deep links work in <code>ng serve</code> but give 404 after deploy.', cause: 'The server does not fall back to <code>index.html</code> for unknown paths.', fix: 'Add the SPA fallback (rewrite rule) or use <code>withHashLocation()</code>; with SSR let the Angular server handle routes.' },
    { t: 'Lazy chunk fails after a deploy', symptom: 'Users with an old tab get "Failed to fetch dynamically imported module".', cause: 'The new release removed the old hashed chunk files.', fix: 'Handle <code>NavigationError</code> (offer a reload), keep old assets for a while, or use the service worker update flow.' },
    { t: 'Base href missing or wrong', symptom: 'Assets or routes break when the app is hosted in a sub-folder.', cause: '<code>&lt;base href&gt;</code> does not match the deployment path.', fix: 'Build with <code>--base-href /shop/</code> (and match the server rule).' },
    { t: 'redirectTo with guards', symptom: 'Router throws an invalid configuration error.', cause: '<code>redirectTo</code> and <code>canMatch</code>/<code>canActivate</code> on one route.', fix: 'Return a <code>UrlTree</code> from the guard, or split into two routes.' },
    { t: 'Using routerLink on non-links without role', symptom: 'Keyboard and screen reader users cannot activate the element.', cause: '<code>routerLink</code> on a <code>div</code>.', fix: 'Put <code>routerLink</code> on <code>a</code> (or a real button) so it is focusable and announced as a link.' },
  ],

  checklist: [
    '<code>provideRouter</code> with <code>withComponentInputBinding()</code>; params read through inputs, not snapshots.',
    'Empty-path redirects use <code>pathMatch: \'full\'</code>; wildcard route is last and has a title.',
    'Pages use <code>loadComponent</code>, features use <code>loadChildren</code>; the landing route is checked against the bundle budget.',
    'Every route has a meaningful <code>title</code> (or a TitleStrategy produces one).',
    'Server has an SPA fallback (or SSR) so deep links and refresh work.',
    'A global navigation error handler / UI covers lazy-load and resolver failures.',
    'Scroll restoration is configured (<code>withInMemoryScrolling</code>) and focus is managed for screen readers on navigation.',
    'Links are real <code>a</code> elements with <code>routerLink</code>; active state uses <code>routerLinkActive</code>.',
  ],

  quiz: [
    { q: 'Why does <code>{ path: \'\', redirectTo: \'home\' }</code> need <code>pathMatch: \'full\'</code>?', a: ['It makes the route lazy', 'The empty path is a prefix of every URL, so without full it redirects endlessly', 'It enables guards', 'It sets the title'], c: 1, why: 'With the default prefix matching the empty path matches everything, including the redirect target.' },
    { q: 'What is the order of the navigation pipeline?', a: ['Activate, guards, resolvers, recognize', 'Parse, recognize, guards, resolvers, load component, activate', 'Resolvers, guards, parse, activate', 'Recognize, activate, guards'], c: 1, why: 'URL to UrlTree, recognize (incl. redirects), guards, resolvers, lazy loadComponent, then activation.' },
    { q: 'What does <code>withComponentInputBinding()</code> do?', a: ['Binds route params, query params and data to component inputs', 'Makes all routes lazy', 'Enables hash URLs', 'Adds animations'], c: 0, why: 'Matching names are set as signal or decorator inputs of the routed component.' },
    { q: 'Navigating from /products/1 to /products/2 on the same route does what to the component?', a: ['Destroys and recreates it', 'Reuses the instance and updates params', 'Reloads the page', 'Throws an error'], c: 1, why: 'The router reuses the component; reading snapshot once causes stale views.' },
    { q: 'Where can a function <code>redirectTo</code> run <code>inject()</code>?', a: ['Nowhere', 'It runs in an injection context, so yes', 'Only in the constructor', 'Only with NgModules'], c: 1, why: 'Redirect functions are run in an injection context and may return a string or UrlTree.' },
    { q: 'Which location strategy needs no server rewrite rules?', a: ['Path', 'Hash', 'Both', 'Neither'], c: 1, why: 'Hash URLs are handled entirely in the browser; path URLs need a fallback to index.html.' },
    { q: 'A guard returns a <code>UrlTree</code>. What happens?', a: ['The navigation continues', 'The current navigation is cancelled and a new one to that URL starts', 'An error is thrown', 'Nothing'], c: 1, why: 'Returning a UrlTree is the recommended way to redirect from a guard.' },
    { q: 'Which statement about lazy loading is true?', a: ['loadComponent loads after guards and resolvers have run', 'It loads at app start', 'It requires NgModules', 'It disables guards'], c: 0, why: 'Users who fail a guard never download the lazy component code.' },
  ],
});

BOOK.add({
  id: 'routing-advanced', part: 10, order: 2, icon: '🛂', minutes: 55,
  title: 'Guards, resolvers & advanced routing',
  tagline: 'Functional guards, resolvers vs loading in the component, nested and named outlets, preloading, view transitions, events, scroll and auth flows.',
  summary: 'Guards and resolvers are <b>functions that run inside the navigation pipeline</b>. A guard answers "may this navigation continue?" (true, false, or a redirect). A resolver fetches data <i>before</i> the page appears. Around them sit the tools for real apps: nested and named outlets, preloading of lazy routes, view transitions, router events for progress bars and analytics, scroll restoration, route-level providers and the login flow.',
  analogy: 'Guards are <b>security doors</b> on a corridor: each opens, stays shut, or points you to another corridor (a redirect). A resolver is a <b>porter</b> who fetches your luggage from the van before you are allowed into the room; you wait in the lobby while he does. Preloading is the hotel quietly <b>preparing the next rooms</b> while you unpack.',
  points: [
    'Guards are <b>functions</b> now: <code>CanActivateFn</code>, <code>CanActivateChildFn</code>, <code>CanDeactivateFn&lt;T&gt;</code>, <code>CanMatchFn</code>. They run in an injection context so you call <code>inject()</code>. Class-based guards are legacy (<code>mapToCanActivate</code> bridges them).',
    'Return <code>true</code> (continue), <code>false</code> (cancel) or a <b><code>UrlTree</code> / <code>RedirectCommand</code></b> (redirect). Async guards return a Promise or Observable that must <b>complete</b> or emit once.',
    '<b><code>canMatch</code></b> decides whether a route is even considered. Because it runs during recognition, a failing <code>canMatch</code> lets the router try the <i>next</i> route with the same path, and the lazy chunk is never downloaded (great for role-based areas).',
    '<b>Resolvers</b> (<code>ResolveFn&lt;T&gt;</code>) block navigation until data is ready; with component input binding the result arrives as an input. Alternative: navigate immediately and load in the component with <code>httpResource</code> and a skeleton.',
    'Nested routes use <code>children</code> + a nested <code>&lt;router-outlet&gt;</code>; <b>named outlets</b> (<code>outlet: \'side\'</code>) render several independent route trees (side panel, modal) at once; the URL shows them as <code>/inbox(side:help)</code>.',
    '<b>Preloading</b> (<code>withPreloading(PreloadAllModules)</code> or your own strategy) downloads lazy chunks in the background after the first load.',
    '<code>withViewTransitions()</code> wraps route changes in the browser View Transitions API; <code>withInMemoryScrolling</code> restores scroll; <code>router.events</code> drives progress bars and analytics.',
    '<b>Guards are UX, not security.</b> The API must enforce authorisation; guards only decide what the UI shows.',
  ],
  read: [
    { h: 'Guard types and what they are for', p: `
      <table><tr><th>Guard</th><th>Runs</th><th>Signature (functional)</th><th>Typical use</th></tr>
      <tr><td><code>canMatch</code></td><td>During <b>recognize</b>, before the route is chosen</td><td><code>(route, segments) =&gt; ...</code></td><td>Feature flags, role-based lazy areas, A/B routes; falls through to the next matching route</td></tr>
      <tr><td><code>canActivate</code></td><td>After recognize, entering a route</td><td><code>(route, state) =&gt; ...</code></td><td>"Must be logged in"; redirect to login</td></tr>
      <tr><td><code>canActivateChild</code></td><td>Entering any child of a route</td><td><code>(childRoute, state) =&gt; ...</code></td><td>One check for a whole area (e.g. <code>/admin/**</code>)</td></tr>
      <tr><td><code>canDeactivate</code></td><td>Leaving a route</td><td><code>(component, currentRoute, currentState, nextState) =&gt; ...</code></td><td>"Unsaved changes" prompt</td></tr></table>
      <pre><code>export const authGuard: CanActivateFn = (route, state) =&gt; {
  const session = inject(Session);
  return session.user()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const managerOnly: CanMatchFn = () =&gt; inject(Session).user()?.role === 'manager';

export const leaveGuard: CanDeactivateFn&lt;Editor&gt; = (editor) =&gt; !editor.dirty() || confirm('Discard changes?');

// routes
{ path: 'account', canActivate: [authGuard], component: Account },
{ path: 'reports', canMatch: [managerOnly], loadChildren: () =&gt; import('./reports/routes') },
{ path: 'reports', component: NoAccess },                 // same path: used when canMatch fails
{ path: 'editor', component: Editor, canDeactivate: [leaveGuard] },</code></pre>
      <p><b>Return a redirect instead of navigating.</b> <code>return router.createUrlTree([...])</code> (or <code>new RedirectCommand(urlTree, { skipLocationChange: true })</code>) cancels the current navigation and starts the new one cleanly. Calling <code>router.navigate()</code> inside a guard starts a <i>second</i> navigation while the first is still running.</p>
      <p>Guard arrays run in order; for <code>canActivate</code> the router runs them and treats any <code>false</code>/redirect as the result (a redirect wins over a plain false). Keep guards small and composable: <code>[authGuard, roleGuard('admin')]</code>.</p>` },
    { h: 'How it works inside: guard execution', p: `
      <p>In the pipeline guards run after <b>recognize</b>. The router first works out which routes are being <b>deactivated</b> and which <b>activated</b> by comparing the old and new snapshot trees (reused routes are skipped unless <code>runGuardsAndResolvers</code> says otherwise). Then, in order:</p>
      <ol>
        <li><code>canDeactivate</code> for routes being left (deepest first),</li>
        <li><code>canActivateChild</code> for parents of entered routes (top down),</li>
        <li><code>canActivate</code> for routes being entered (top down).</li>
      </ol>
      <p>Each guard result is normalised: a boolean, a <code>UrlTree</code>/<code>RedirectCommand</code>, or an Observable/Promise that is turned into <b>one value</b> (the first emission). An observable that never emits freezes the navigation: the old page stays, the user thinks the app is broken. Use <code>take(1)</code>, <code>first()</code> or a timeout.</p>
      <ul>
        <li><b>Events</b>: <code>GuardsCheckStart</code>, <code>GuardsCheckEnd</code> (with <code>shouldActivate</code>), then <code>NavigationCancel</code> (code <code>GuardRejected</code>) or a redirect (<code>NavigationCancel</code> with a redirecting reason, followed by a new <code>NavigationStart</code>).</li>
        <li><b>Reuse rule</b>: navigating between <code>/products/1</code> and <code>/products/2</code> reuses the route, so <code>canActivate</code> does <b>not</b> run again by default. Set <code>runGuardsAndResolvers: 'paramsChange' | 'paramsOrQueryParamsChange' | 'always'</code> when the guard or resolver depends on those.</li>
        <li>Because functional guards are plain functions in an injection context, they are easy to unit test: <code>TestBed.runInInjectionContext(() =&gt; authGuard(route, state))</code>.</li>
      </ul>` },
    { h: 'Resolvers vs loading in the component', p: `
      <pre><code>export const productResolver: ResolveFn&lt;Product&gt; = (route) =&gt; {
  const id = route.paramMap.get('id')!;
  return inject(ProductApi).get(id).pipe(
    catchError(() =&gt; of(new RedirectCommand(inject(Router).parseUrl('/not-found'))))   // redirect on failure
  );
};
{ path: 'products/:id', component: ProductPage, resolve: { product: productResolver } }

// with withComponentInputBinding():  product = input.required&lt;Product&gt;();</code></pre>
      <table><tr><th></th><th>Resolver</th><th>Load in component (httpResource)</th></tr>
      <tr><td>When data loads</td><td>Before the page shows (navigation waits)</td><td>After navigation; page shows at once</td></tr>
      <tr><td>Perceived speed</td><td>Old page stays until data is ready; feels slow on slow APIs</td><td>Skeleton immediately, data streams in</td></tr>
      <tr><td>Error handling</td><td>Central: redirect to 404 / cancel</td><td>In the component: error state, retry button</td></tr>
      <tr><td>Component code</td><td>Simple: data is always there</td><td>Needs loading/error/empty states</td></tr>
      <tr><td>SSR / SEO</td><td>Great: data in the first HTML</td><td>Also fine when the resource finishes before serialisation</td></tr>
      <tr><td>Testing</td><td>Test the function alone</td><td>Test with HttpTestingController</td></tr></table>
      <p><b>Default recommendation:</b> load in the component (skeleton, partial data) for most screens; use a resolver when the page is meaningless without the data (a detail page that must redirect to 404), when you need it for the <b>title</b>, or when the same data feeds guards. A resolver that errors (and does not return a redirect or <code>EMPTY</code>) ends the navigation with <code>NavigationError</code>. Returning <code>EMPTY</code> cancels the navigation silently.</p>` },
    { h: 'Nested and named outlets', p: `
      <pre><code>// nested: AdminShell contains its own &lt;router-outlet&gt;
{ path: 'admin', component: AdminShell, canActivateChild: [adminGuard], children: [
    { path: '', redirectTo: 'users', pathMatch: 'full' },
    { path: 'users', component: Users },
    { path: 'reports', component: Reports },
] }

// named outlet: independent second tree
{ path: 'help', component: Help, outlet: 'side' }
// template:  &lt;router-outlet /&gt;  &lt;router-outlet name="side" /&gt;
// open:      &lt;a [routerLink]="[{ outlets: { side: ['help'] } }]"&gt;Help&lt;/a&gt;
// close:     &lt;a [routerLink]="[{ outlets: { side: null } }]"&gt;Close&lt;/a&gt;
// URL:       /inbox(side:help)</code></pre>
      <ul>
        <li><b>Children share a layout</b>: the parent component stays alive while child routes change (tabs, admin shell).</li>
        <li><b>Componentless routes</b> (no <code>component</code>, only <code>children</code>) group routes to share guards, data or providers without adding an outlet level.</li>
        <li><b>Named outlets</b> suit side panels, chat drawers and modals that have their own URL state. They make URLs ugly; for a simple modal a signal is often better.</li>
        <li><code>paramsInheritanceStrategy</code> controls whether children see the parent\'s params and data (default only for empty-path or componentless parents; <code>'always'</code> passes them down).</li>
        <li>The outlet also accepts <code>routerOutletData</code> to pass data to the routed component via the <code>ROUTER_OUTLET_DATA</code> token (check the docs for the exact signature in your version).</li>
      </ul>` },
    { h: 'Preloading strategies', p: `
      <pre><code>provideRouter(routes, withPreloading(PreloadAllModules))      // all lazy chunks, after the first navigation

// selective: preload only routes marked in data
@Injectable({ providedIn: 'root' })
export class SelectivePreload implements PreloadingStrategy {
  preload(route: Route, load: () =&gt; Observable&lt;any&gt;) {
    return route.data?.['preload'] ? load() : of(null);
  }
}
provideRouter(routes, withPreloading(SelectivePreload));
// { path: 'orders', data: { preload: true }, loadChildren: ... }</code></pre>
      <table><tr><th>Strategy</th><th>Behaviour</th><th>Use when</th></tr>
      <tr><td><code>NoPreloading</code> (default)</td><td>Load on first visit</td><td>Tight data budgets; rarely visited areas</td></tr>
      <tr><td><code>PreloadAllModules</code></td><td>Fetch every lazy route in the background</td><td>Small/medium apps on good networks</td></tr>
      <tr><td>Custom (<code>data.preload</code>, network aware, on hover)</td><td>You decide per route (<code>navigator.connection.saveData</code>, user role)</td><td>Large apps: preload the next likely pages only</td></tr>
      <tr><td><code>@defer (prefetch on ...)</code></td><td>Same idea for components in templates</td><td>Within a page (see the defer chapter)</td></tr></table>
      <p>Preloading uses idle bandwidth after the app is stable, so it should not hurt the first load, but it does cost data for users who never visit those pages: respect "save data".</p>` },
    { h: 'View transitions, scroll restoration and router events', p: `
      <pre><code>provideRouter(routes,
  withViewTransitions(),                                           // browser View Transitions API (check options in the docs)
  withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
)

/* CSS: animate the root swap, or name an element to morph it between pages */
::view-transition-old(root) { animation: fade-out .2s; }
.product-image { view-transition-name: hero; }</code></pre>
      <p><b>View transitions</b>: the router calls <code>document.startViewTransition()</code> around the DOM update (in the activate step), so the browser snapshots old and new states and animates them with CSS. Browsers without support just navigate normally. Give elements a <code>view-transition-name</code> to morph them (list image to detail hero). It replaces most uses of the legacy <code>@angular/animations</code> route animations.</p>
      <p><b>Scroll restoration</b>: the default is no help; <code>'enabled'</code> restores the position on back/forward and scrolls to top on new navigations; <code>anchorScrolling</code> handles <code>#fragment</code> links. The router emits a <code>Scroll</code> event you can listen to for custom behaviour. Also move <b>focus</b> to the new page heading for screen-reader users.</p>
      <pre><code>// progress bar + analytics from events
router.events.pipe(
  filter((e): e is NavigationEnd =&gt; e instanceof NavigationEnd),
  takeUntilDestroyed()
).subscribe(e =&gt; analytics.page(e.urlAfterRedirects));</code></pre>
      <p>Useful events: <code>NavigationStart</code> (start spinner), <code>RoutesRecognized</code>, <code>GuardsCheckEnd</code>, <code>ResolveEnd</code>, <code>ActivationEnd</code>, <code>NavigationEnd</code> / <code>NavigationCancel</code> / <code>NavigationError</code> / <code>NavigationSkipped</code> (stop spinner), <code>RouteConfigLoadStart/End</code> (lazy chunk). <code>withDebugTracing()</code> logs them all while debugging.</p>` },
    { h: 'Route-level providers and data', p: `
      <pre><code>const routes: Routes = [
  { path: 'checkout',
    providers: [CheckoutStore, { provide: PAGE_SIZE, useValue: 20 }],   // new environment injector for this route subtree
    data: { section: 'checkout' },
    children: [ { path: '', component: Cart }, { path: 'pay', component: Pay } ] },
];</code></pre>
      <p><code>providers</code> on a route makes the router create an <b>environment injector</b> for that route (and its children), lazily when it is first needed. Services provided there are <b>shared by the route\'s components</b> and are separate from the root ones: a feature-scoped store without <code>providedIn: 'root'</code>. They live as long as the route configuration (usually the app lifetime); newer versions add router features to clean such injectors up (see <code>withAutoCleanupInjectors</code> in the docs) so check the status for your version. Use an <b>element injector</b> (<code>providers</code> in the component) when state should die with the component. See <a href="#/c/di-advanced">Advanced DI</a>.</p>` },
    { h: 'Authentication flows with the router', p: `
      <ol>
        <li><b>Session service</b> holds the user in a signal and the token (memory; refresh via HTTP-only cookie).</li>
        <li><b>canActivate / canActivateChild guard</b>: if no user, return a <code>UrlTree</code> to <code>/login?returnUrl=...</code>. Validate the <code>returnUrl</code> is a same-app path to avoid open redirects.</li>
        <li><b>Login page</b>: on success navigate to the <code>returnUrl</code> (default <code>/</code>) with <code>router.navigateByUrl</code>.</li>
        <li><b>HTTP interceptor</b>: adds the token; on <b>401</b> clear the session and redirect to login once (see the HttpClient chapter).</li>
        <li><b>Roles</b>: <code>canMatch</code> with <code>data: { roles }</code> to hide lazy areas (the chunk is never downloaded), plus <code>canActivate</code> for finer rules.</li>
        <li><b>Logout</b>: clear session, caches and navigate to <code>/login</code>; reload the app if you must drop every in-memory service.</li>
        <li><b>The server enforces everything.</b> A guard can be bypassed by anyone who edits the JavaScript.</li>
      </ol>
      <p><b>Async checks on a cold start</b>: when the page reloads, the session may need a request (<code>GET /me</code>) before the guard can decide. Make the guard return an Observable/Promise that waits for that restore, or restore the session in an <code>APP_INITIALIZER</code>-style provider (<code>provideAppInitializer</code>) before the first navigation.</p>` },
  ],
  terms: [
    ['CanActivateFn', 'Functional guard type: decides if a route may be entered; returns boolean, UrlTree, RedirectCommand or an async version.'],
    ['CanMatchFn', 'Guard that decides if a route <i>can match</i> at all; failing lets the router try other routes and prevents lazy loading.'],
    ['CanDeactivateFn', 'Guard that runs when leaving a route; receives the component instance (e.g. for unsaved changes).'],
    ['CanActivateChildFn', 'Guard that runs for every child route of the route it is declared on.'],
    ['ResolveFn', 'Function that loads data before a route activates; its result is placed in <code>route.data</code>.'],
    ['RedirectCommand', 'Return value that redirects with options (like <code>skipLocationChange</code>) from a guard or resolver.'],
    ['Named outlet', 'A second (or more) <code>&lt;router-outlet name="x"&gt;</code> showing an independent route tree.'],
    ['Componentless route', 'A route with only <code>children</code>, used to share guards, data or providers.'],
    ['Preloading strategy', 'Policy that decides which lazy routes to download in the background.'],
    ['runGuardsAndResolvers', 'Route option controlling when guards/resolvers re-run for reused routes.'],
    ['View Transitions API', 'Browser API for animated DOM changes; enabled in the router with <code>withViewTransitions()</code>.'],
    ['Route-level providers', '<code>providers</code> on a route creating a route environment injector for its subtree.'],
    ['returnUrl', 'Query parameter holding the page to go back to after login.'],
    ['Router event', 'Objects emitted by <code>router.events</code> such as NavigationStart or ResolveEnd.'],
  ],
  links: [
    ['Angular: Route guards', 'https://angular.dev/guide/routing/route-guards'],
    ['Angular: Data resolvers', 'https://angular.dev/guide/routing/data-resolvers'],
    ['Angular: Router events', 'https://angular.dev/guide/routing/router-reference'],
    ['Angular: Preloading', 'https://angular.dev/guide/routing/define-routes'],
    ['Angular: View transitions in the router', 'https://angular.dev/guide/routing/common-router-tasks'],
    ['MDN: View Transition API', 'https://developer.mozilla.org/docs/Web/API/View_Transition_API'],
  ],
  related: ['routing', 'http-client', 'di-advanced', 'security'],

  arch: [
    {
      id: 'authflow', title: 'Guarded navigation with data', vb: [360, 520],
      desc: 'A navigation enters the router; a <b>guard</b> asks the session service, which may call the <b>auth API</b>; a <b>resolver</b> loads data from the data API; then the page renders. If the guard cannot confirm the user the router redirects to <b>login</b> (red).',
      normal: 'Normal: guard passes, resolver loads, page renders.',
      labels: { sent: 'navigations', done: 'rendered', waiting: 'waiting', retry: 'retries', dlq: 'to login', failed: 'dropped' },
      zones: [{ label: 'Browser', x: 8, y: 20, w: 150, h: 440, tone: 'net' }, { label: 'Services / server', x: 170, y: 150, w: 186, h: 230, tone: 'ext' }],
      nodes: [
        { id: 'nav', label: 'Navigate', sub: 'to /orders', icon: '🔗', x: 83, y: 60, w: 100, kind: 'source', rate: 0.9,
          info: { what: 'The user opens a protected page.' } },
        { id: 'router', label: 'Router', sub: 'recognize', icon: '🧭', x: 83, y: 130, w: 100, conc: 6, cap: 10,
          info: { what: 'Matches the URL, then runs the guards.' } },
        { id: 'guard', label: 'authGuard', sub: 'canActivate', icon: '🛂', x: 83, y: 200, w: 100, kind: 'sec', conc: 6, cap: 10,
          info: { what: 'Functional guard: <code>inject(Session)</code>, returns true or a UrlTree to <code>/login</code>.', breaks: ['Guard that never completes blocks navigation', 'Client-side only: the API must check too'] } },
        { id: 'res', label: 'Resolver', sub: 'orders data', icon: '📥', x: 83, y: 290, w: 100, conc: 3, cap: 4,
          info: { what: 'Loads data before the page shows; result becomes an input.' } },
        { id: 'page', label: 'Page', sub: 'rendered', icon: '🖥️', x: 83, y: 380, w: 100, kind: 'store', conc: 6, cap: 10,
          info: { what: 'The component with data ready.' } },
        { id: 'sess', label: 'Session svc', sub: 'user signal', icon: '🗝️', x: 265, y: 200, w: 100, kind: 'sec', conc: 4, cap: 8,
          info: { what: 'Knows the user, or restores the session with a <code>/me</code> call on a cold start.' } },
        { id: 'auth', label: 'Auth API', sub: 'validate session', icon: '🔐', x: 265, y: 270, w: 100, kind: 'ext', conc: 3, cap: 4,
          info: { what: 'Server that confirms the session or refreshes the token.' } },
        { id: 'data', label: 'Data API', sub: 'orders', icon: '🗄️', x: 265, y: 340, w: 100, kind: 'ext', conc: 2, cap: 2, maxWait: 6,
          info: { what: 'Business data.' } },
        { id: 'login', label: 'Login page', sub: 'UrlTree redirect', icon: '↪️', x: 83, y: 460, w: 100, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Where unauthenticated users land, with <code>returnUrl</code>.' } },
      ],
      links: [
        { from: 'nav', to: 'router', sync: true },
        { from: 'router', to: 'guard', sync: true },
        { from: 'guard', to: 'sess', sync: true, label: 'who?' },
        { from: 'sess', to: 'auth', sync: true },
        { from: 'guard', to: 'res', sync: true },
        { from: 'res', to: 'data', sync: true, label: 'GET', via: [[83, 340]] },
        { from: 'res', to: 'page' },
        { from: 'router', to: 'login', fail: true, label: 'redirect', via: [[20, 130], [20, 460]] },
      ],
      scenarios: [
        { id: 'authdown', label: 'Auth API down', down: ['auth'], desc: '<b>The guard cannot validate the session.</b> It fails closed: users are sent to <b>login</b> (red). Decide on purpose: fail closed (safe) or allow cached sessions for a grace period (friendly).' },
        { id: 'slowdata', label: 'Slow data API', slow: { data: 0.1, res: 0.3 }, desc: '<b>The resolver waits for a slow API.</b> Navigations pile up at the resolver while the old page stays visible. Consider a skeleton + load in the component, or a progress bar from router events.' },
        { id: 'spam', label: 'Click spam ×5', load: 5, desc: '<b>Fast clicking.</b> Each navigation runs the guard and resolver; the router keeps only the newest. Cache the session check and cancel superseded HTTP calls.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A protected route with a resolver', diagram: 'authflow',
      steps: [
        { t: 'Navigation starts', links: ['nav>router'], d: '<p><code>routerLink="/orders"</code> triggers a navigation. The router recognizes <code>orders</code> and sees <code>canActivate: [authGuard]</code> and <code>resolve: { orders }</code>.</p>' },
        { t: 'The guard runs in an injection context', links: ['router>guard'], d: '<p>The router calls <code>authGuard(route, state)</code> inside <code>runInInjectionContext</code>, so <code>inject(Session)</code> works.</p>' },
        { t: 'Ask the session', links: ['guard>sess', 'sess>auth'], d: '<p>Warm session: <code>session.user()</code> answers synchronously. After a reload the service calls <code>/me</code> first, so the guard returns an Observable and the navigation waits.</p>', tip: 'Restore the session once at startup (<code>provideAppInitializer</code>) to keep guards synchronous.' },
        { t: 'Not allowed: redirect', links: ['router>login'], d: '<p>The guard returns <code>router.createUrlTree([\'/login\'], { queryParams: { returnUrl } })</code>. The router cancels this navigation and starts one to the login page.</p>', warn: 'Never trust <code>returnUrl</code> blindly: accept only same-app paths.' },
        { t: 'Allowed: resolvers run', links: ['guard>res', 'res>data'], d: '<p>The resolver calls the API. Navigation is paused; the old page stays visible. On error return a <code>RedirectCommand</code> (404) or <code>EMPTY</code> to cancel.</p>' },
        { t: 'Activate and render', links: ['res>page'], d: '<p>Resolved data is merged into <code>route.data</code> and bound to the component\'s <code>orders</code> input. The page renders with data already there.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Choices you meet when building real route behaviour.',
    cols: ['', 'canActivate', 'canMatch', 'Resolver', 'Load in component', 'Preload all', 'Selective preload'],
    rows: [
      ['Runs', 'After recognize', 'During recognize', 'After guards', 'After activation', 'Idle time after load', 'Idle time, only marked routes'],
      ['Blocks navigation', 'Yes', 'Yes (picks another route)', 'Yes', 'No', 'No', 'No'],
      ['Lazy chunk downloaded on denial?', 'No (loads after guards)', 'No', 'No', '-', '-', '-'],
      ['Best for', 'Login, permission checks', 'Role-based feature areas, flags', 'Data needed to render at all, 404 redirects', 'Most data screens (skeleton UX)', 'Small apps', 'Large apps, mobile data'],
      ['Main risk', 'Observable never completes', 'Silent fall-through to wrong route', 'Slow API = frozen UI', 'Layout shift if no skeleton', 'Wasted bandwidth', 'Needs maintenance of the data flags'],
    ],
    best: [
      { name: 'canActivate + UrlTree redirect for login', when: 'Every app with a protected area. Return the UrlTree; do not navigate inside the guard.' },
      { name: 'canMatch for roles and flags', when: 'You want a whole lazy area to disappear (and not download) for some users.' },
      { name: 'Load in the component (default for data)', when: 'Skeleton screens, partial data, per-widget errors.' },
      { name: 'Resolver', when: 'The page cannot render without the data, you must redirect on missing data, or the title depends on it.' },
      { name: 'Selective preloading', when: 'You know the likely next pages; skip it on save-data connections.' },
    ],
  },
  decide: {
    title: 'Where should this check or data load live?', start: 'q1',
    nodes: {
      q1: { q: 'Is it a yes/no decision about access (login, role, flag)?', a: [['Yes', 'q2'], ['No, it is data', 'q3']] },
      q2: { q: 'Should the route (and its lazy chunk) behave as if it does not exist for denied users, falling through to another route?', a: [['Yes', 'rMatch'], ['No, redirect or show an error', 'rActivate']] },
      q3: { q: 'Is the page useless or must it redirect (404) without this data?', a: [['Yes', 'rResolve'], ['No, a skeleton is fine', 'rComponent']] },
      rMatch: { r: 'canMatch', why: 'Runs during recognition; the chunk is never downloaded; another route with the same path can handle denied users.' },
      rActivate: { r: 'canActivate (return a UrlTree)', why: 'Standard login/permission gate with a clean redirect.' },
      rResolve: { r: 'ResolveFn', why: 'Navigation waits; return a RedirectCommand on missing data; result arrives as an input.' },
      rComponent: { r: 'httpResource / service in the component', why: 'Instant navigation with a skeleton, finer error handling.' },
    },
  },

  playground: [
    {
      title: 'Guards: canActivate, canMatch and canDeactivate',
      desc: 'Real functional guards. <b>Account</b> needs a login (redirect with <code>returnUrl</code>), <b>Reports</b> uses <code>canMatch</code> so non-managers fall through to a second route with the same path, and <b>Editor</b> cannot be left while dirty.',
      try: ['Click "Go to /account" before logging in and watch the redirect.', 'Log in as staff, then manager, and open Reports.', 'Open Editor, mark it dirty, then try to leave.'],
      code: `import { Component, Injectable, inject, signal } from '@angular/core';
import { provideRouter, Router, RouterOutlet, RouterLink, Routes, CanActivateFn, CanMatchFn, CanDeactivateFn, NavigationEnd, NavigationCancel } from '@angular/router';
import { provideLocationMocks } from '@angular/common/testing';

@Injectable({ providedIn: 'root' })
class Session { user = signal<{ name: string; role: string } | null>(null); }

@Component({ selector: 'p-home', template: '<p>Home (public)</p>' }) class Home {}
@Component({ selector: 'p-login', template: '<p>Please log in.</p>' }) class Login {}
@Component({ selector: 'p-account', template: '<p>Account of {{ s.user()?.name }}</p>' }) class Account { s = inject(Session); }
@Component({ selector: 'p-reports', template: '<p>Secret reports</p>' }) class Reports {}
@Component({ selector: 'p-noaccess', template: '<p>No access to reports.</p>' }) class NoAccess {}
@Component({ selector: 'p-editor', template: '<button (click)="dirty.set(!dirty())">dirty: {{ dirty() }}</button>' })
class Editor { dirty = signal(false); }

const authGuard: CanActivateFn = (_r, state) =>
  inject(Session).user() ? true : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
const managerOnly: CanMatchFn = () => inject(Session).user()?.role === 'manager';
const leaveGuard: CanDeactivateFn<Editor> = editor => !editor.dirty();

const routes: Routes = [
  { path: '', component: Home, pathMatch: 'full' },
  { path: 'login', component: Login },
  { path: 'account', component: Account, canActivate: [authGuard] },
  { path: 'reports', component: Reports, canMatch: [managerOnly] },
  { path: 'reports', component: NoAccess },
  { path: 'editor', component: Editor, canDeactivate: [leaveGuard] },
];
const appProviders = [provideRouter(routes), provideLocationMocks()];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: \`
    <button (click)="login('Ann', 'staff')">Log in staff</button>
    <button (click)="login('Max', 'manager')">Log in manager</button>
    <button (click)="session.user.set(null)">Log out</button> user: {{ session.user()?.name ?? 'nobody' }}
    <nav><a routerLink="/">Home</a> | <a routerLink="/account">Account</a> | <a routerLink="/reports">Reports</a> | <a routerLink="/editor">Editor</a></nav>
    <router-outlet />
    <small>URL: {{ url() }} | {{ last() }}</small>
  \`,
})
export class App {
  session = inject(Session);
  url = signal('/');
  last = signal('');
  constructor() {
    inject(Router).events.subscribe(e => {
      if (e instanceof NavigationEnd) { this.url.set(e.urlAfterRedirects); this.last.set('ended'); }
      if (e instanceof NavigationCancel) this.last.set('cancelled (' + e.code + ')');
    });
  }
  login(name: string, role: string) { this.session.user.set({ name, role }); }
}` },
    {
      title: 'Resolver, input binding and route-level providers',
      desc: 'A <code>ResolveFn</code> loads a product before the page shows; with input binding the result arrives as the <code>product</code> input. Ids above 100 return a <code>RedirectCommand</code> to a "missing" page. <code>providers</code> on the route supplies a page-size token.',
      try: ['Click "Product 500" to see the redirect from the resolver.', 'Increase the delay to 1500 ms and watch "navigating..." stay while the old page shows.', 'Add a second provider on the route and inject it.'],
      code: `import { Component, InjectionToken, inject, input, signal } from '@angular/core';
import { provideRouter, withComponentInputBinding, Router, RouterOutlet, RouterLink, Routes, ResolveFn, RedirectCommand, NavigationStart, NavigationEnd } from '@angular/router';
import { provideLocationMocks } from '@angular/common/testing';
import { delay, of } from 'rxjs';

type Product = { id: number; name: string };
const PAGE_SIZE = new InjectionToken<number>('PAGE_SIZE');

const productResolver: ResolveFn<Product | RedirectCommand> = route => {
  const id = Number(route.paramMap.get('id'));
  if (id > 100) return new RedirectCommand(inject(Router).parseUrl('/missing'));
  return of({ id, name: 'Product ' + id }).pipe(delay(400));
};

@Component({ selector: 'p-product', template: '<h3>{{ product().name }}</h3><p>page size from route provider: {{ size }}</p>' })
class ProductPage {
  product = input.required<Product>();
  size = inject(PAGE_SIZE);
}
@Component({ selector: 'p-missing', template: '<h3>Product not found</h3>' }) class Missing {}
@Component({ selector: 'p-start', template: '<p>Start page</p>' }) class Start {}

const routes: Routes = [
  { path: '', component: Start, pathMatch: 'full' },
  { path: 'products/:id', component: ProductPage, resolve: { product: productResolver },
    providers: [{ provide: PAGE_SIZE, useValue: 20 }], title: route => 'Product ' + route.paramMap.get('id') },
  { path: 'missing', component: Missing },
];
const appProviders = [provideRouter(routes, withComponentInputBinding()), provideLocationMocks()];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: \`
    <a routerLink="/">Start</a> | <a routerLink="/products/1">Product 1</a> | <a routerLink="/products/2">Product 2</a> | <a routerLink="/products/500">Product 500</a>
    @if (busy()) { <em> navigating...</em> }
    <router-outlet />
  \`,
})
export class App {
  busy = signal(false);
  constructor() {
    inject(Router).events.subscribe(e => {
      if (e instanceof NavigationStart) this.busy.set(true);
      else if (e instanceof NavigationEnd || e.constructor.name === 'NavigationCancel') this.busy.set(false);
    });
  }
}` },
    {
      title: 'Nested and named outlets',
      desc: 'A parent <code>Shell</code> with child routes and a second <b>named outlet</b> <code>side</code>. The URL shows both trees at once, for example <code>/inbox(side:help)</code>.',
      try: ['Click "Close help": the side outlet empties and the URL changes.', 'Add another side route (<code>tips</code>) and a link for it.', 'Change a link to navigate only the primary outlet.'],
      code: `import { Component, inject, signal } from '@angular/core';
import { provideRouter, Router, RouterOutlet, RouterLink, Routes, NavigationEnd } from '@angular/router';
import { provideLocationMocks } from '@angular/common/testing';

@Component({ selector: 'p-inbox', template: '<p>Inbox: 3 messages</p>' }) class Inbox {}
@Component({ selector: 'p-sent', template: '<p>Sent: 12 messages</p>' }) class Sent {}
@Component({ selector: 'p-help', template: '<aside style="background:#eef;padding:6px">Help panel (named outlet)</aside>' }) class Help {}

@Component({
  selector: 'p-shell',
  imports: [RouterOutlet, RouterLink],
  template: \`
    <h3>Mail</h3>
    <a routerLink="inbox">Inbox</a> | <a routerLink="sent">Sent</a>
    <router-outlet />
  \`,
})
class Shell {}

const routes: Routes = [
  { path: '', redirectTo: 'mail/inbox', pathMatch: 'full' },
  { path: 'mail', component: Shell, children: [
      { path: 'inbox', component: Inbox },
      { path: 'sent', component: Sent },
  ] },
  { path: 'help', component: Help, outlet: 'side' },
];
const appProviders = [provideRouter(routes), provideLocationMocks()];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: \`
    <a [routerLink]="[{ outlets: { side: ['help'] } }]">Open help</a> |
    <a [routerLink]="[{ outlets: { side: null } }]">Close help</a>
    <router-outlet />
    <router-outlet name="side" />
    <small>URL: {{ url() }}</small>
  \`,
})
export class App {
  url = signal('');
  constructor() {
    const router = inject(Router);
    router.events.subscribe(e => { if (e instanceof NavigationEnd) this.url.set(router.url); });
  }
}` },
  ],

  build: {
    intro: 'Add a complete auth flow to the shop: session service, guards, login with returnUrl, a role-based lazy admin area with canMatch, a resolver for product detail, selective preloading and view transitions.',
    arch: '<code>Session</code> (signals) is read by <code>authGuard</code> and <code>adminMatch</code>. <code>productResolver</code> feeds the detail page. Router features: <code>withPreloading</code>, <code>withViewTransitions</code>, <code>withInMemoryScrolling</code>.',
    verify: ['Opening /account while logged out redirects to /login?returnUrl=%2Faccount and returns after login.', 'A staff user cannot download the admin chunk (Network tab) and sees the no-access page.', 'Product detail shows data on first paint; an unknown id lands on the 404 page.', 'Back button restores the scroll position.'],
    steps: [
      { t: 'Session service and guards', d: 'Signals for the user, functional guards, redirect with returnUrl.', code: '// src/app/session.ts\nimport { Injectable, signal } from \'@angular/core\';\nexport interface User { name: string; role: \'staff\' | \'manager\' }\n@Injectable({ providedIn: \'root\' })\nexport class Session { readonly user = signal<User | null>(null); }\n\n// src/app/guards.ts\nimport { inject } from \'@angular/core\';\nimport { CanActivateFn, CanMatchFn, Router } from \'@angular/router\';\nimport { Session } from \'./session\';\n\nexport const authGuard: CanActivateFn = (_r, state) =>\n  inject(Session).user() ? true : inject(Router).createUrlTree([\'/login\'], { queryParams: { returnUrl: state.url } });\n\nexport const adminMatch: CanMatchFn = () => inject(Session).user()?.role === \'manager\';' },
      { t: 'Routes with canMatch fall-through', d: 'Two routes share the path <code>admin</code>; the second catches denied users.', code: '// src/app/app.routes.ts\nexport const routes: Routes = [\n  { path: \'\', component: Home, pathMatch: \'full\' },\n  { path: \'login\', component: Login },\n  { path: \'account\', canActivate: [authGuard], loadComponent: () => import(\'./account\').then(m => m.Account) },\n  { path: \'products/:id\', resolve: { product: productResolver }, data: { preload: true },\n    loadComponent: () => import(\'./product-detail\').then(m => m.ProductDetail) },\n  { path: \'admin\', canMatch: [adminMatch], loadChildren: () => import(\'./admin/admin.routes\').then(m => m.ADMIN_ROUTES) },\n  { path: \'admin\', component: NoAccess },\n  { path: \'**\', component: NotFound },\n];' },
      { t: 'Login with a safe returnUrl', d: 'Accept only paths that start with one slash.', code: '// src/app/login.ts (inside the component class)\nprivate router = inject(Router);\nprivate route = inject(ActivatedRoute);\nsession = inject(Session);\n\nsubmit(name: string) {\n  this.session.user.set({ name, role: name === \'max\' ? \'manager\' : \'staff\' });\n  const target = this.route.snapshot.queryParamMap.get(\'returnUrl\') ?? \'/\';\n  this.router.navigateByUrl(target.startsWith(\'/\') && !target.startsWith(\'//\') ? target : \'/\');\n}' },
      { t: 'Resolver', code: '// src/app/product.resolver.ts\nexport const productResolver: ResolveFn<Product | RedirectCommand> = (route) => {\n  const router = inject(Router);\n  return inject(ProductApi).get(route.paramMap.get(\'id\')!).pipe(\n    catchError(() => of(new RedirectCommand(router.parseUrl(\'/not-found\')))),\n  );\n};' },
      { t: 'Router features', d: 'Selective preloading, view transitions, scroll restoration, input binding.', code: '// src/app/app.config.ts\nprovideRouter(routes,\n  withComponentInputBinding(),\n  withPreloading(SelectivePreload),\n  withViewTransitions(),\n  withInMemoryScrolling({ scrollPositionRestoration: \'enabled\' }),\n)' },
      { t: 'Unit-test a guard', test: 'import { TestBed } from \'@angular/core/testing\';\nimport { provideRouter, Router } from \'@angular/router\';\nimport { authGuard } from \'./guards\';\nimport { Session } from \'./session\';\n\nit(\'redirects anonymous users to login\', () => {\n  TestBed.configureTestingModule({ providers: [provideRouter([])] });\n  const result = TestBed.runInInjectionContext(() => authGuard({} as any, { url: \'/account\' } as any));\n  expect(TestBed.inject(Router).serializeUrl(result as any)).toBe(\'/login?returnUrl=%2Faccount\');\n});' },
    ],
  },

  pitfalls: [
    { t: 'Guard Observable never completes', symptom: 'Click does nothing; the old page stays; no error.', cause: 'The guard returns a long-lived stream (a Subject, a store selector) that never emits-and-completes, or never emits.', fix: 'Use <code>take(1)</code>/<code>first()</code> or <code>toObservable(...).pipe(filter(...), take(1))</code>, add a timeout.' },
    { t: 'router.navigate inside a guard', symptom: 'Flicker, double navigation, console warnings.', cause: 'Starting a second navigation while the first is still running.', fix: 'Return a <code>UrlTree</code> or <code>RedirectCommand</code> from the guard instead.' },
    { t: 'Guard does not re-run on param change', symptom: 'Permission check skipped when going from /orders/1 to /orders/2.', cause: 'The route is reused; guards run only when the route changes.', fix: 'Set <code>runGuardsAndResolvers: \'paramsChange\'</code> (or \'always\') where it matters.' },
    { t: 'Treating guards as security', symptom: 'A user opens the admin API directly and gets data.', cause: 'Authorisation only exists in the browser.', fix: 'Enforce on the server; guards only improve UX.' },
    { t: 'Slow resolver freezes navigation', symptom: 'Users click and nothing happens for seconds.', cause: 'The resolver waits for a slow API and no progress is shown.', fix: 'Show a bar from <code>NavigationStart</code>/<code>End</code> events, or load in the component with a skeleton.' },
    { t: 'Resolver error kills navigation', symptom: '<code>NavigationError</code> in the console; nothing changes.', cause: 'The Observable errored and nobody handled it.', fix: '<code>catchError</code> to a <code>RedirectCommand</code> (404) or <code>EMPTY</code>; set <code>withNavigationErrorHandler</code>.' },
    { t: 'Open redirect through returnUrl', symptom: 'Login links can send users to an attacker site.', cause: '<code>returnUrl</code> is passed to <code>window.location</code> or accepted with a full URL.', fix: 'Use <code>navigateByUrl</code> with in-app paths only; reject anything not starting with a single <code>/</code>.' },
    { t: 'canMatch falls through silently', symptom: 'Denied users see a 404 instead of "no access".', cause: 'No second route with the same path to handle them.', fix: 'Add the fallback route (NoAccess) after the guarded one.' },
    { t: 'Preloading everything on mobile', symptom: 'Data bills and slow second pages on cellular.', cause: '<code>PreloadAllModules</code> on a large app.', fix: 'Selective preloading, honour <code>saveData</code>, preload on hover/viewport.' },
  ],

  checklist: [
    'All guards are functional, small, and return <code>UrlTree</code>/<code>RedirectCommand</code> for redirects.',
    'Async guards complete (<code>take(1)</code>) and have a timeout path.',
    'Sensitive areas are <code>canMatch</code>-protected and enforced on the server.',
    '<code>runGuardsAndResolvers</code> set where checks depend on params or query params.',
    'Resolvers handle errors (redirect or cancel); slow ones show progress.',
    '<code>returnUrl</code> is validated; logout clears session, caches and redirects.',
    'Preloading strategy chosen consciously; saves data on cellular.',
    'Scroll restoration, focus management and (optionally) view transitions configured.',
    'Guards and resolvers have unit tests using <code>TestBed.runInInjectionContext</code>.',
  ],

  quiz: [
    { q: 'What should a guard return to redirect to the login page?', a: ['Call router.navigate and return true', 'A UrlTree (or RedirectCommand)', 'throw an Error', 'false only'], c: 1, why: 'Returning a UrlTree cancels the current navigation and starts a clean one to that URL.' },
    { q: 'Which guard runs during route recognition and lets another route with the same path match?', a: ['canActivate', 'canMatch', 'canDeactivate', 'resolve'], c: 1, why: 'canMatch decides if a route can be matched at all; a failed match tries the next route and avoids downloading the lazy code.' },
    { q: 'A user navigates from /orders/1 to /orders/2 (same route). By default guards:', a: ['Run again', 'Do not run again because the route is reused', 'Always throw', 'Run twice'], c: 1, why: 'Use runGuardsAndResolvers to change this.' },
    { q: 'When is a resolver the better choice than loading in the component?', a: ['Never', 'When the page is meaningless without the data or you must redirect to 404 on missing data', 'When you want faster navigation', 'When using signals'], c: 1, why: 'A resolver blocks navigation, so it suits must-have data. Otherwise skeleton + component loading feels faster.' },
    { q: 'How do named outlets appear in the URL?', a: ['/inbox?side=help', '/inbox(side:help)', '/inbox#help', '/inbox/side/help'], c: 1, why: 'Auxiliary routes are written in parentheses after the primary path.' },
    { q: 'What does <code>withPreloading(PreloadAllModules)</code> do?', a: ['Loads all lazy routes at app start before rendering', 'Fetches lazy route chunks in the background after the first load', 'Disables lazy loading', 'Preloads images'], c: 1, why: 'It downloads lazy chunks in idle time so later navigations are instant.' },
    { q: 'Why can a guard-only protection never be enough?', a: ['Guards are slow', 'The code runs in the browser and can be modified; the API must enforce access', 'Guards cannot read services', 'Guards only work on lazy routes'], c: 1, why: 'Client-side checks only shape the UI.' },
    { q: 'What happens if a resolver\'s Observable errors and is not handled?', a: ['The component renders with empty data', 'The navigation ends with NavigationError and the old page stays', 'The page reloads', 'The guard runs again'], c: 1, why: 'Handle it with catchError and a RedirectCommand/EMPTY or withNavigationErrorHandler.' },
  ],
});
