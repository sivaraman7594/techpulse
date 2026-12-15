BOOK.add({
  id: 'app-architecture', part: 17, order: 1, icon: '🏛️', minutes: 40,
  title: 'Structuring an Angular app',
  tagline: 'Feature folders, layers and boundaries, smart/presentational components, facades, standalone-first providers, the API layer and runtime configuration.',
  summary: 'Architecture is <b>how you arrange code so many people can change it safely for years</b>. Angular gives you powerful pieces (components, DI, router, signals) but no single mandatory layout. A good structure answers three questions: <b>where does this code live</b>, <b>who may import whom</b>, and <b>where does this state or logic belong</b>. Modern standalone Angular makes this simpler than the NgModule era, because a feature is just a folder with a route file and providers.',
  analogy: 'A hospital is organised in departments (cardiology, radiology), each with its own staff and equipment, plus shared services (pharmacy, records). Patients move through reception to a department and never wander into the pharmacy storage. Feature folders are departments, <code>shared</code> is the common services, and lint rules are the badge readers on the doors.',
  points: [
    '<b>Organise by feature</b> (<code>orders/</code>, <code>cart/</code>) once the app has more than a handful of screens; type folders (<code>components/</code>, <code>services/</code>) scatter one feature across the tree.',
    '<b>Dependencies flow one way:</b> <code>app → features → shared (ui, data-access, util)</code>. Features do not import each other\'s internals. <b>Enforce it with lint</b>, not with a wiki page.',
    '<b>Smart (container) components</b> talk to services and routes; <b>presentational components</b> only take <code>input()</code>s and emit <code>output()</code>s. They are easy to reuse and test.',
    '<b>A facade</b> is a feature service exposing signals and intent methods, hiding the store or HTTP behind it. Use it when logic is shared by several components; skip it for tiny features.',
    '<b>Standalone-first:</b> no NgModules. A feature exposes routes and a <code>provideXxx()</code> function; route-level <code>providers</code> scope services to the lazy feature.',
    '<b>Hide HTTP behind a data-access layer</b> (typed services, DTO-to-model mapping, interceptors). Components never build URLs.',
    '<b>Configuration:</b> build-time <code>environment</code> files for dev/prod switches; <b>runtime <code>config.json</code></b> (loaded in an app initializer) when you want one build deployed to many environments. Never secrets.',
    '<b>Do not over-build.</b> A 6-screen internal tool needs folders and discipline, not a monorepo, facades everywhere and five layers.',
  ],
  read: [
    { h: 'What good structure buys you (and when to stop)', p: `
      <p>You cannot predict the future, but you can keep change cheap. Good structure gives you:</p>
      <ul>
        <li><b>Locality:</b> to change "cancel order" you open one folder, not seven.</li>
        <li><b>Clear boundaries:</b> each feature has a small public surface (its <code>index.ts</code> and routes); everything else is private.</li>
        <li><b>One-way dependencies:</b> no cycles, no <code>utils</code> that import features.</li>
        <li><b>Replaceable edges:</b> HTTP, state library and UI kit are used through thin wrappers, so swapping one is a project, not a rewrite.</li>
        <li><b>Boring consistency:</b> the 40th feature looks like the 4th, so new people can guess where things are.</li>
      </ul>
      <p class="note"><b>Start simple.</b> Begin with feature folders and a <code>shared</code> folder. Add layers, libraries, facades or a monorepo only when pain appears (slow builds, merge conflicts, unclear ownership, repeated bugs from cross-imports) and write down why (an ADR).</p>
      <p>Everything here assumes <b>modern Angular</b>: standalone components, signals, <code>inject()</code>, functional guards and interceptors, <code>provideRouter</code>. If you still have NgModules, the structure ideas are the same; see <a href="#/c/migration">Migrating &amp; modernising</a>.</p>` },
    { h: 'Folder strategies compared', p: `
      <p><b>1. By type.</b> The default in many tutorials. Fine for demos; hurts as the app grows.</p>
<pre><code>src/app/
  components/    (80 files: order-table, cart-icon, ...)
  services/      orders.service.ts  cart.service.ts ...
  models/ pipes/ directives/ guards/</code></pre>
      <p><b>2. By feature (recommended default).</b> Group by business capability. Shared, feature-agnostic code is separate.</p>
<pre><code>src/app/
  app.ts  app.config.ts  app.routes.ts      shell, global providers, top-level routes
  core/                                     singletons: auth, http interceptors, error handler, config
  shared/                                   feature-agnostic: ui/ (buttons, dialogs), pipes/, util/
  features/
    orders/
      orders.routes.ts                      lazy-loaded route config (+ route providers)
      pages/        order-list-page.ts  order-detail-page.ts   (smart/routed components)
      ui/           order-table.ts  order-status-badge.ts     (presentational)
      data-access/  orders-api.ts  orders-facade.ts  order.model.ts
      index.ts                              public API (what other features may import)
    cart/ ...</code></pre>
      <p><b>3. Domain slices / library-per-slice (Nx style).</b> Each slice is a library with a type tag: <code>feature</code> (smart components), <code>ui</code>, <code>data-access</code>, <code>util</code>, grouped by domain (<code>orders</code>, <code>billing</code>). Strict, scalable to many teams, but needs workspace tooling (see <a href="#/c/monorepo-microfrontends">Monorepos &amp; micro-frontends</a>).</p>
      <p><b>4. Layered (domain / application / infrastructure).</b> Ports and adapters borrowed from back-end design: the domain knows nothing of Angular; infrastructure (HTTP) implements an abstract class. It is useful for complex business logic; it is too heavy for CRUD screens.</p>
      <p><b>Naming.</b> Recent CLI versions generate shorter names (a component class <code>OrderList</code> in <code>order-list.ts</code>) instead of <code>.component.ts</code> suffixes; both are valid, so follow your team\'s style guide and keep it consistent.</p>
      <p><b>Rules that make feature folders work:</b> start new code inside the feature; promote to <code>shared</code> only when a <b>third</b> user appears; a feature never imports another feature\'s non-public files; <code>shared</code> never imports a feature; tests and styles sit next to the code.</p>` },
    { h: 'Layers, public APIs and boundary enforcement', p: `
      <p>Layering is a promise about <b>who may import whom</b>. A common, simple version:</p>
      <table><tr><th>Layer</th><th>Contains</th><th>May import</th></tr>
      <tr><td><code>app</code></td><td>Shell, root providers, top-level routes</td><td>everything below</td></tr>
      <tr><td><code>features</code></td><td>Pages and flows (smart components), routes, facades</td><td><code>ui</code>, <code>data-access</code>, <code>util</code> (and public APIs of other features, sparingly)</td></tr>
      <tr><td><code>ui</code> (shared)</td><td>Presentational components, directives, pipes</td><td><code>util</code> only</td></tr>
      <tr><td><code>data-access</code></td><td>API services, DTO mapping, stores</td><td><code>util</code> only</td></tr>
      <tr><td><code>util</code></td><td>Pure functions, types, constants</td><td>nothing</td></tr></table>
      <p>Rules in a document rot. Put them in the linter so a pull request fails when someone crosses a line:</p>
      <ul>
        <li><b>Barrel files / public API:</b> each feature exports through an <code>index.ts</code>; <code>tsconfig</code> <code>paths</code> (<code>@shop/orders</code>) expose only that. Barrels can hurt tree-shaking and build time if overused (barrels that re-export everything); export a <i>small</i> surface.</li>
        <li><b>Nx <code>@nx/enforce-module-boundaries</code></b> with project tags (<code>type:feature</code>, <code>scope:orders</code>) and <code>depConstraints</code>.</li>
        <li><b>Sheriff</b> (<code>@softarc/sheriff</code>) enforces module boundaries without Nx, with a TypeScript config for tags and rules.</li>
        <li><b><code>eslint-plugin-boundaries</code></b> or <code>no-restricted-imports</code> / <code>import/no-restricted-paths</code> for light-weight rules.</li>
        <li><b>Circular dependency checks</b> such as <code>madge --circular</code> or <code>eslint-plugin-import</code> <code>no-cycle</code>.</li>
      </ul>
<pre><code>// eslint.config.js (light version, no extra plugin)
{ files: ['src/app/shared/**/*.ts'],
  rules: { 'no-restricted-imports': ['error', { patterns: [
    { group: ['**/features/**'], message: 'shared must not import features' }] }] } }</code></pre>` },
    { h: 'Smart/presentational components and facades', p: `
      <p><b>Presentational (dumb) components</b> receive data through <code>input()</code> and send events through <code>output()</code>. They have no services and no routing, which makes them reusable and trivially testable. Combined with signals and <code>OnPush</code> (zoneless apps are effectively OnPush everywhere) they are also cheap to render.</p>
      <p><b>Smart (container/page) components</b> are usually routed. They inject a facade or service, read signals and pass slices down. They contain almost no markup logic.</p>
<pre><code>// presentational
@Component({ selector: 'order-table', changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`@for (o of orders(); track o.id) { &lt;tr (click)="select.emit(o.id)"&gt;...&lt;/tr&gt; }\` })
export class OrderTable {
  orders = input.required&lt;Order[]&gt;();
  select = output&lt;number&gt;();
}

// smart page
@Component({ imports: [OrderTable], template: \`&lt;order-table [orders]="f.orders()" (select)="f.open($event)" /&gt;\` })
export class OrderListPage { f = inject(OrdersFacade); }</code></pre>
      <p><b>A facade</b> is a service per feature that exposes <b>state as read-only signals</b> and <b>intent methods</b> (<code>load()</code>, <code>cancel(id)</code>). Behind it can be HttpClient, a signal store (<code>@ngrx/signals</code>), NgRx, or <code>httpResource</code>. The page does not know which. Benefits: one place for loading/error flags and caching, an easy seam for tests (provide a fake facade), freedom to change the state library. Costs: another layer and file; a facade that just forwards one call is noise.</p>
      <table><tr><th>Situation</th><th>Use</th></tr>
      <tr><td>One component, simple fetch</td><td><code>httpResource</code> or a service call in the page</td></tr>
      <tr><td>Several components share the same data and actions</td><td>Facade (signals) per feature</td></tr>
      <tr><td>Complex flows, undo, devtools, many teams</td><td>NgRx or SignalStore behind the facade (see <a href="#/c/state-libraries">State libraries</a>)</td></tr></table>
      <p>Rule of thumb: <b>derive, do not store</b> (use <code>computed</code>), keep UI-only state (open/closed) in the component, keep server data in the facade/resource, and keep navigation state in the URL (route params and query params, with <code>withComponentInputBinding</code> to feed them to inputs).</p>` },
    { h: 'Standalone-first: providers, routes and dependency injection as architecture', p: `
      <p>Without NgModules the <b>route config and providers are the module system</b>:</p>
      <ul>
        <li><b>Root providers</b> live in <code>app.config.ts</code>: <code>provideRouter(routes)</code>, <code>provideHttpClient(withInterceptors([...]))</code>, <code>provideBrowserGlobalErrorListeners()</code>, <code>provideAppInitializer(...)</code>.</li>
        <li><b>Feature routes are lazy</b>: <code>{ path: 'orders', loadChildren: () =&gt; import('./features/orders/orders.routes') }</code> where the file default-exports a <code>Routes</code> array. The bundler makes one chunk per feature.</li>
        <li><b>Route-level providers</b> give a feature its own injector: <code>{ path: 'orders', providers: [OrdersFacade, provideOrdersApi()], children: [...] }</code>. They live as long as the route is active and are discarded with it, so state does not leak between features.</li>
        <li><b>Provider functions</b> are the standalone version of <code>forRoot()</code>: a library or feature exports <code>provideOrders(config)</code> returning <code>EnvironmentProviders</code>, so consumers write one line.</li>
        <li><b>Abstractions as tokens:</b> an <code>abstract class OrdersApi</code> (or <code>InjectionToken</code>) is bound to a real or fake implementation in providers. That is the "ports and adapters" idea expressed with DI, and it makes tests and demos easy (see the first Try it).</li>
      </ul>
<pre><code>// features/orders/orders.routes.ts
export default [
  { path: '', providers: [provideOrdersApi(), OrdersFacade],
    children: [
      { path: '', component: OrderListPage, title: 'Orders' },
      { path: ':id', component: OrderDetailPage, canMatch: [authGuard], resolve: { order: orderResolver } },
    ] },
] satisfies Routes;

// features/orders/data-access/provide-orders-api.ts
export const provideOrdersApi = () =&gt; makeEnvironmentProviders([{ provide: OrdersApi, useClass: HttpOrdersApi }]);</code></pre>
      <p>Where to put a service: <b><code>providedIn: 'root'</code></b> for app-wide singletons (auth, config); <b>route <code>providers</code></b> for feature state that should reset; <b>component <code>providers</code></b> for per-instance state. See <a href="#/c/di-advanced">Advanced DI</a> for injector trees.</p>` },
    { h: 'The API / data-access layer', p: `
      <p>Components should say <b>what</b> they need ("the orders for this filter"), not <b>how</b> to get it (URL, headers, JSON shape). Build three small pieces:</p>
      <ol>
        <li><b>Cross-cutting HTTP concerns as interceptors</b> (<code>core/</code>): base URL, auth token, correlation id, error normalisation, retry for safe GETs, loading indicator. Functional <code>HttpInterceptorFn</code>s registered with <code>withInterceptors</code>.</li>
        <li><b>A typed API service per feature</b> (<code>data-access/</code>): <code>list(filter)</code>, <code>cancel(id)</code> returning domain models. Map DTOs (what the server sends) to models (what the UI wants: dates as <code>Date</code>, money as integer minor units) <i>in one place</i>.</li>
        <li><b>State or resource layer</b>: a facade, store or <code>httpResource</code> that owns loading/error/refresh.</li>
      </ol>
<pre><code>@Injectable({ providedIn: 'root' })
export class HttpOrdersApi extends OrdersApi {
  private http = inject(HttpClient);
  private base = inject(APP_CONFIG).apiUrl;
  list(f: OrderFilter) {
    return this.http.get&lt;OrderDto[]&gt;(this.base + '/orders', { params: { ...f } })
      .pipe(map(rows =&gt; rows.map(toOrder)));            // DTO -&gt; model, one place
  }
}</code></pre>
      <p><b>Generate the client</b> from an OpenAPI spec (for example with <code>openapi-generator</code>, <code>ng-openapi-gen</code> or Orval) so front end and back end cannot drift apart, and wrap the generated client in your own thin service if you want to change it later. Validate untrusted responses at the boundary with a schema library (Zod, Valibot) when the API is not fully under your control. More in <a href="#/c/http-client">HttpClient</a> and <a href="#/c/data-patterns">Data patterns</a>.</p>` },
    { h: 'Configuration, environments and cross-cutting concerns', p: `
      <p><b>Build-time environments.</b> The classic approach: <code>environment.ts</code> and <code>environment.prod.ts</code> swapped by <code>fileReplacements</code> in <code>angular.json</code> (recent CLI projects no longer include environment files by default; generate them with <code>ng generate environments</code>). Simple and tree-shakable, but each environment needs its <b>own build</b>, so the artefact you tested is not the artefact you deploy.</p>
      <p><b>Runtime configuration.</b> Build once, deploy many: the app fetches <code>/config.json</code> (served by the host and different per environment) before it starts, using <code>provideAppInitializer</code>, and exposes it through a token or signal store. Angular waits for the returned Promise/Observable before bootstrapping completes.</p>
<pre><code>export const APP_CONFIG = new InjectionToken&lt;AppConfig&gt;('APP_CONFIG');

provideAppInitializer(async () =&gt; {
  const cfg = await fetch('/config.json').then(r =&gt; r.json());
  inject(ConfigStore).set(cfg);          // or: assign to a value the token factory reads
}),</code></pre>
      <p><b>Rules:</b> config holds URLs, feature flags and public identifiers, <b>never secrets</b> (anything in the browser is public; see <a href="#/c/security">Security</a>); validate the shape at startup and fail with a clear message; give each deployment its own file (container volume, static host rule, or a tiny server route); keep <code>config.json</code> out of the long-term cache.</p>
      <p><b>Other cross-cutting concerns</b> belong in <code>core/</code> with one owner each: a global <b>error handler</b> (<code>ErrorHandler</code> subclass, plus <code>provideBrowserGlobalErrorListeners()</code> for unhandled errors) that reports to your tracker with release and route context; <b>logging</b> behind a small interface; <b>feature flags</b> behind one service so the vendor can change; <b>auth</b> (service + interceptor + guards); <b>i18n</b> and <b>a11y</b> policies (see their chapters). Document decisions in <b>ADRs</b> (short markdown records of context, decision, alternatives, consequences) so the reasons survive staff changes.</p>` },
  ],
  terms: [
    ['Feature folder', 'A folder holding everything for one business capability: pages, UI, data access, routes and tests.'],
    ['Public API (of a feature)', 'What a feature exports from its <code>index.ts</code>. Everything else is private and must not be imported from outside.'],
    ['Smart / container component', 'A component (often routed) that injects services, reads state and passes data to children.'],
    ['Presentational component', 'A component that only takes <code>input()</code>s and emits <code>output()</code>s; no services, easy to test and reuse.'],
    ['Facade', 'A feature service exposing state as signals and intent methods, hiding the store or HTTP behind it.'],
    ['Route-level providers', 'The <code>providers</code> array on a route: gives that route subtree its own injector and scoped services.'],
    ['Provider function', 'A <code>provideXxx()</code> function returning <code>EnvironmentProviders</code>; the standalone replacement for <code>forRoot()</code>.'],
    ['Port and adapter', 'An abstract contract (port) and a concrete implementation (adapter), bound through DI. Lets you swap HTTP for a fake.'],
    ['DTO vs model', 'DTO is the server\'s shape; the model is what the UI uses. Map between them in one place.'],
    ['Barrel file', 'An <code>index.ts</code> that re-exports a module\'s public items; useful for APIs but costly if it re-exports everything.'],
    ['Module boundary rule', 'A lint rule saying which kinds of code may import which (Nx tags, Sheriff, eslint-plugin-boundaries).'],
    ['Environment file', 'Build-time constants selected with <code>fileReplacements</code>; needs one build per environment.'],
    ['Runtime config', 'A JSON file fetched at startup (<code>provideAppInitializer</code>) so one build runs in many environments.'],
    ['ADR', 'Architecture Decision Record: a short document recording one decision with its context and consequences.'],
    ['Layering', 'Layers (<code>app → features → ui/data-access → util</code>) keep dependencies one-way and changes local.'],
  ],
  links: [
    ['Angular: Style guide', 'https://angular.dev/style-guide'],
    ['Angular: Dependency injection', 'https://angular.dev/guide/di'],
    ['Angular: Routing and lazy loading', 'https://angular.dev/guide/routing'],
    ['Angular: Standalone components', 'https://angular.dev/guide/components/importing'],
    ['Nx: Enforce module boundaries', 'https://nx.dev/features/enforce-module-boundaries'],
    ['Sheriff: module boundaries for TypeScript', 'https://sheriff.softarc.io/'],
    ['Angular: HTTP client', 'https://angular.dev/guide/http'],
    ['Architecture Decision Records', 'https://adr.github.io/'],
    ['OpenAPI Generator (typescript-angular)', 'https://openapi-generator.tech/docs/generators/typescript-angular'],
  ],

  arch: [
    {
      id: 'layers', title: 'One request through the layers', vb: [360, 480],
      desc: 'A user action asks a page for data. The page reads <b>signals</b> from a <b>facade</b>; the facade answers from its in-memory state when it can and only goes through the <b>data-access service</b> and interceptors to the API when needed. A failure ends in the <b>global error handler</b>, which reports it.',
      normal: 'Normal day: most reads are answered from facade state; a few go through data-access to the API.',
      zones: [{ label: 'Browser app', x: 8, y: 76, w: 344, h: 270, tone: 'net' }, { label: 'Backend', x: 8, y: 352, w: 344, h: 118, tone: 'ext' }],
      nodes: [
        { id: 'user', label: 'User action', sub: 'click, route change', icon: '👆', x: 180, y: 36, kind: 'source', rate: 1.4,
          info: { what: 'Opening a page, changing a filter, pressing refresh.' } },
        { id: 'page', label: 'Smart page', sub: 'routed component', icon: '🧱', x: 180, y: 112, conc: 8, cap: 14,
          info: { what: 'Injects the facade, reads signals in the template and passes slices to presentational components. Knows nothing about URLs or headers.', breaks: ['Calling HttpClient directly from many pages: duplicated logic and no caching'], see: 'components' } },
        { id: 'facade', label: 'Facade / store', sub: 'signals + intents', icon: '🧠', x: 180, y: 190, retries: 2, retryDelay: 0.8, conc: 8, cap: 14,
          info: { what: 'Owns state for the feature (<code>orders</code>, <code>loading</code>, <code>error</code>) and exposes read-only signals and methods like <code>load()</code>.', how: ['<code>computed</code> derives totals and filters', 'Retries safe reads', 'Could be NgRx, SignalStore or plain signals'], cost: 'Free; the saving is fewer API calls and one place for loading/error logic.', breaks: ['Duplicate state in components and facade', 'Forgetting to refresh after a mutation'], see: 'state-services' } },
        { id: 'ui', label: 'Presentational', sub: 'inputs / outputs', icon: '🖥️', x: 70, y: 268, w: 96, kind: 'store', conc: 8, cap: 20,
          info: { what: 'Pure UI driven by <code>input()</code>s; emits events up. Rendered instantly from facade state.' } },
        { id: 'svc', label: 'Data access', sub: 'typed API + mapping', icon: '🔧', x: 240, y: 268, conc: 6, cap: 10,
          info: { what: 'A typed service that calls <code>HttpClient</code>, maps DTOs to models and returns observables/promises. Interceptors add auth, base URL and correlation id.', see: 'http-client' } },
        { id: 'err', label: 'Error handler', sub: 'report + message', icon: '🛟', x: 70, y: 346, w: 96, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'A global <code>ErrorHandler</code> plus per-feature error state. Reports to a tracker with release and route, and shows a friendly message with retry.', breaks: ['Swallowing errors in the data layer: nothing is reported and the UI shows an empty list'] } },
        { id: 'api', label: 'REST API', sub: 'server', icon: '🔌', x: 240, y: 412, kind: 'ext', conc: 6, cap: 8,
          info: { what: 'The backend: the slowest and least predictable part of most screens.' } },
      ],
      links: [
        { from: 'user', to: 'page' },
        { from: 'page', to: 'facade', label: 'signals' },
        { from: 'facade', to: 'ui', w: 3, label: 'state hit' },
        { from: 'facade', to: 'svc', w: 1, label: 'load', at: 0.4 },
        { from: 'svc', to: 'api', sync: true, label: 'HTTPS' },
        { from: 'facade', to: 'err', fail: true, label: 'after retries', via: [[14, 190], [14, 346]] },
      ],
      scenarios: [
        { id: 'apidown', label: 'API down', down: ['api'], desc: '<b>The backend is down.</b> Reads answered from facade state still render (slightly stale data). Misses fail, the facade retries twice (amber), then the <b>error handler</b> (red) reports and the page shows an error state with retry.' },
        { id: 'slow', label: 'API slow', slow: { api: 0.2 }, desc: '<b>The API answers 5x slower.</b> Only loads that go to the server wait; show skeletons and keep previous data visible while refreshing.' },
        { id: 'spike', label: 'Users x5', load: 5, desc: '<b>Traffic spike.</b> State in the facade and request de-duplication protect the API: many components reading the same signal cause one call.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A screen loads data through the layers', diagram: 'layers',
      steps: [
        { t: 'The page asks by intent', links: ['user>page', 'page>facade'], d: '<p>The routed page injects the facade and reads <code>f.orders()</code>, <code>f.loading()</code> in its template. It never sees a URL or an HTTP verb.</p>' },
        { t: 'The facade checks its state', nodes: ['facade'], d: '<p>If it already holds fresh data for the current filter it returns it at once. Otherwise it starts a load. State is stored in a private <code>signal</code> and exposed as read-only (<code>asReadonly()</code> or <code>computed</code>).</p>', tip: 'Expose signals, keep the writable ones private.' },
        { t: 'State hit: immediate render', links: ['facade>ui'], d: '<p>The presentational component receives the slice through <code>input()</code>. With signals and <code>OnPush</code>/zoneless only the changed bindings update.</p>' },
        { t: 'Miss: through data access and interceptors', links: ['facade>svc', 'svc>api'], d: '<p>The data-access service builds the request, interceptors add the token and a correlation id, the response is mapped from DTO to model.</p>' },
        { t: 'Failure: retry, then report', links: ['facade>err'], d: '<p>Safe reads retry with back-off. After the last failure the facade sets an <code>error</code> signal (UI shows a retry button) and the error is forwarded to the global handler for reporting.</p>', warn: 'Do not swallow errors: map them to a typed error and let the UI decide.' },
      ],
    },
  ],

  playground: [
    {
      title: 'Facade + presentational component + swappable API',
      desc: 'An abstract <code>OrdersApi</code> is bound to a fake in providers (swap it for an HTTP implementation in the real app). The <code>OrdersFacade</code> exposes read-only signals and a derived total. <code>order-list</code> is a presentational component with an <code>input()</code> and an <code>output()</code>.',
      try: ['Click Remove and watch the total change.', 'Add a second fake implementation that fails and bind it in <code>appProviders</code>.', 'Add an <code>error</code> signal to the facade.'],
      code: `import { Component, Injectable, signal, computed, inject, input, output, ChangeDetectionStrategy } from '@angular/core';
import { Observable } from 'rxjs';

interface Order { id: number; item: string; total: number; }

abstract class OrdersApi { abstract list(): Observable<Order[]>; }
@Injectable()
class FakeOrdersApi extends OrdersApi {
  list() {
    return new Observable<Order[]>(sub => {
      setTimeout(() => { sub.next([{ id: 1, item: 'Desk', total: 7999 }, { id: 2, item: 'Lamp', total: 1499 }]); sub.complete(); }, 20);
    });
  }
}
const appProviders = [{ provide: OrdersApi, useClass: FakeOrdersApi }];

@Injectable({ providedIn: 'root' })
class OrdersFacade {
  private api = inject(OrdersApi);
  private _orders = signal<Order[]>([]);
  readonly orders = this._orders.asReadonly();
  readonly loading = signal(true);
  readonly total = computed(() => this._orders().reduce((s, o) => s + o.total, 0));
  constructor() { this.api.list().subscribe(o => { this._orders.set(o); this.loading.set(false); }); }
  remove(id: number) { this._orders.update(l => l.filter(o => o.id !== id)); }
}

@Component({
  selector: 'order-list', changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`<ul>@for (o of orders(); track o.id) {
    <li>{{ o.item }} - {{ o.total }} <button (click)="remove.emit(o.id)">Remove</button></li>
  } @empty { <li>No orders</li> }</ul>\`,
})
class OrderList { orders = input.required<Order[]>(); remove = output<number>(); }

@Component({
  selector: 'app-root', imports: [OrderList],
  template: \`@if (f.loading()) { <p>Loading...</p> } @else {
    <order-list [orders]="f.orders()" (remove)="f.remove($event)" />
    <p>Total: {{ f.total() }}</p> }\`,
})
export class App { f = inject(OrdersFacade); }` },
    {
      title: 'Runtime config with an app initializer',
      desc: 'Build once, deploy many: <code>provideAppInitializer</code> loads configuration before the app renders (here a simulated <code>fetch</code>). Components read it from a store. Angular waits for the returned Promise before it finishes bootstrapping.',
      try: ['Change the simulated delay and see that the page still renders only after config exists.', 'Make the loader throw and show an error screen instead.', 'Use a <code>feature</code> flag to show or hide a block.'],
      code: `import { Component, Injectable, signal, inject, provideAppInitializer } from '@angular/core';

interface AppConfig { apiUrl: string; env: string; features: Record<string, boolean>; }

@Injectable({ providedIn: 'root' })
class ConfigStore {
  readonly value = signal<AppConfig>({ apiUrl: '', env: 'unset', features: {} });
  set(c: AppConfig) { this.value.set(c); }
}

// stands in for: fetch('/config.json').then(r => r.json())
const loadConfig = () => new Promise<AppConfig>(res => setTimeout(() => res({
  apiUrl: 'https://api.shop.example', env: 'staging', features: { newCheckout: true, darkMode: false },
}), 30));

const appProviders = [
  provideAppInitializer(async () => { inject(ConfigStore).set(await loadConfig()); }),
];

@Component({
  selector: 'app-root',
  template: \`
    <p>Environment: <b>{{ cfg().env }}</b></p>
    <p>API: {{ cfg().apiUrl }}</p>
    @if (cfg().features['newCheckout']) { <p>New checkout is ON</p> }
    @if (!cfg().features['darkMode']) { <p>Dark mode is OFF</p> }
  \`,
})
export class App { cfg = inject(ConfigStore).value; }` },
  ],

  options: {
    intro: 'How to lay out and layer an Angular app. They are not exclusive: most teams run <b>feature folders + lint boundaries</b>, and grow to library-per-slice when they have several teams.',
    cols: ['', 'Structure', 'Boundaries enforced by', 'Scales to', 'Cost / overhead', 'Pick when'],
    rows: [
      ['By type (components/, services/ ...)', 'Folders by file kind', 'Nothing', 'Demos, very small apps', 'Lowest at first, grows painful', 'Learning, prototypes, 5 to 10 screens'],
      ['By feature + core/shared (recommended default)', 'Folder per capability, <code>core</code> singletons, <code>shared</code> UI/util', 'Lint rules (<code>no-restricted-imports</code>, Sheriff) + barrels', 'One team to a few teams', 'Low', 'Most business apps'],
      ['Library per slice (Nx style) with tags', 'Libraries typed feature/ui/data-access/util per domain', '<code>@nx/enforce-module-boundaries</code> + project graph + affected builds', 'Many teams, large codebases', 'Workspace tooling, setup and learning', 'Multiple apps or teams sharing domain code'],
      ['Layered / hexagonal (domain-application-infrastructure)', 'Domain code free of Angular; adapters implement ports', 'Folder rules + DI tokens', 'Complex business rules', 'More files and indirection', 'Rich domain logic, long-lived products'],
      ['Feature-Sliced Design', 'Layers app, pages, widgets, features, entities, shared', 'Plugin/lint rules by layer', 'Large teams wanting a formal convention', 'Convention to learn', 'Teams already using it in other front ends'],
    ],
    best: [
      { name: 'Feature folders + core/shared + lint boundaries', when: 'Default for almost every app: simple, local, enforceable.' },
      { name: 'Library-per-slice in a monorepo', when: 'Several apps/teams, need affected builds and ownership.' },
      { name: 'Hexagonal layers', when: 'The business rules are the hard part and must be tested without Angular.' },
    ],
  },
  decide: {
    title: 'How should I structure my app?', start: 'q1',
    nodes: {
      q1: { q: 'How many people/teams change this code?', a: [['One team, fewer than ~15 screens', 'small'], ['One team, bigger app', 'feature'], ['Several teams or several apps', 'q2']] },
      q2: { q: 'Do you need independent ownership and affected-only builds?', a: [['Yes', 'nx'], ['Not yet', 'feature']] },
      small: { r: 'Feature folders, minimal shared', why: 'Keep it simple: a features/ folder, a shared/ folder and one barrel per feature. Skip facades until two components share logic.' },
      feature: { r: 'Feature folders + core/shared + enforced boundaries', why: 'Add Sheriff or no-restricted-imports so the rules are enforced. Introduce facades for shared feature state.' },
      nx: { r: 'Library-per-slice in an Nx (or similar) workspace', why: 'Tags and module-boundary lint, project graph, caching and affected builds. See the Monorepos chapter.' },
    },
  },

  build: {
    intro: 'Create a small app with feature folders, a lazy route with scoped providers, a data-access service, a runtime config file and a boundary lint rule.',
    arch: 'A CLI app with <code>core/</code>, <code>shared/</code> and a lazy <code>features/orders</code> slice, configured at runtime from <code>config.json</code>.',
    verify: ['<code>ng build</code> produces a separate lazy chunk for <code>orders</code>.', 'Changing <code>public/config.json</code> changes the API URL without rebuilding.', 'Importing a feature from <code>shared/</code> makes lint fail.', 'A test replaces <code>OrdersApi</code> with a fake and the page still works.'],
    steps: [
      { t: 'Create the workspace and generate the structure', shell: `ng new shop --routing --style=scss
cd shop
ng generate component features/orders/pages/order-list-page
ng generate component features/orders/ui/order-table
ng generate service features/orders/data-access/orders-api
ng generate service features/orders/data-access/orders-facade` },
      { t: 'Lazy route with scoped providers', code: `// app.routes.ts
export const routes: Routes = [
  { path: 'orders', loadChildren: () => import('./features/orders/orders.routes') },
  { path: '', pathMatch: 'full', redirectTo: 'orders' },
];

// features/orders/orders.routes.ts
export default [
  { path: '', providers: [{ provide: OrdersApi, useClass: HttpOrdersApi }],
    children: [{ path: '', component: OrderListPage, title: 'Orders' }] },
] satisfies Routes;` },
      { t: 'Runtime configuration', code: `// public/config.json  (different per environment)
{ "apiUrl": "https://api.shop.example", "features": { "newCheckout": false } }

// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptors([baseUrlInterceptor, authInterceptor])),
    provideAppInitializer(async () => inject(ConfigStore).set(await (await fetch('/config.json', { cache: 'no-store' })).json())),
  ],
};` },
      { t: 'Boundary lint rule', config: `// eslint.config.js (fragment)
{ files: ['src/app/shared/**/*.ts', 'src/app/core/**/*.ts'],
  rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['**/features/**'], message: 'core/shared must not import features' }] }] } }` },
      { t: 'Test the page with a fake API', test: `it('shows orders from the fake API', async () => {
  TestBed.configureTestingModule({ providers: [{ provide: OrdersApi, useValue: { list: () => of([{ id: 1, item: 'Desk', total: 10 }]) } }] });
  const fixture = TestBed.createComponent(OrderListPage);
  await fixture.whenStable();
  expect(fixture.nativeElement.textContent).toContain('Desk');
});` },
    ],
  },

  pitfalls: [
    { t: 'The giant shared folder', symptom: 'Everything ends up in <code>shared</code>; changing it breaks unrelated features.', cause: 'Code is promoted to shared on first use.', fix: 'Promote on the third use; keep feature-specific code in the feature; add rules that shared imports nothing from features.' },
    { t: 'Feature-to-feature deep imports', symptom: 'Renaming a file in <code>cart</code> breaks <code>orders</code>.', cause: 'Features import each other\'s internals.', fix: 'Export a small public API (<code>index.ts</code>) and enforce it with lint; or compose at the page level.' },
    { t: 'Barrels that re-export everything', symptom: 'Slow builds, circular dependency warnings, bigger bundles.', cause: 'One barrel in <code>shared</code> re-exporting hundreds of items.', fix: 'Use small barrels per feature/lib; import deep inside the same library.' },
    { t: 'HttpClient in components', symptom: 'Duplicated calls, inconsistent error handling, hard tests.', cause: 'No data-access layer.', fix: 'Move calls to typed services; interceptors for cross-cutting concerns; facade or resource for state.' },
    { t: 'Facade that only forwards', symptom: 'Extra file for every service with no logic.', cause: 'Pattern applied everywhere.', fix: 'Use a facade only when several components share state/logic; otherwise inject the data service directly.' },
    { t: 'Environment files baked per build', symptom: 'Staging works, production build breaks; "it worked on my build".', cause: 'The deployed artefact differs from the tested one.', fix: 'Use runtime config for URLs/flags; build once and promote the same artefact.' },
    { t: 'Global singleton state leaking between features', symptom: 'Opening a page shows data from a previous visit.', cause: 'Feature state in <code>providedIn: \'root\'</code> services never reset.', fix: 'Scope state with route-level <code>providers</code> or add a reset on route activation.' },
    { t: 'Over-architecture', symptom: 'Three layers and four files to display one list.', cause: 'Enterprise patterns applied to a small app.', fix: 'Start with feature folders; add structure when pain appears; record why in an ADR.' },
  ],
  checklist: [
    'Feature folders with a small public API; no deep imports across features.',
    'Boundary and cycle rules run in CI (Sheriff / Nx / lint); they fail the build.',
    'Pages are smart; UI components are presentational (<code>input()</code>/<code>output()</code>, OnPush).',
    'Server data goes through a data-access service or resource; DTOs are mapped to models in one place.',
    'Feature routes are lazy; feature state is scoped with route providers where it should reset.',
    'Cross-cutting concerns (auth, errors, logging, flags) live in <code>core/</code> behind small interfaces.',
    'One build, runtime config for environment differences; no secrets in config.',
    'Tests can replace API abstractions with fakes through providers.',
    'Decisions recorded as short ADRs; CODEOWNERS maps folders to teams.',
  ],
  quiz: [
    { q: 'Why prefer feature folders over type folders as an app grows?', a: ['They compile faster', 'A change to one capability touches one folder, and ownership is clear', 'Angular requires them', 'They remove the need for DI'], c: 1, why: 'Locality and boundaries make change cheap and reviews focused.' },
    { q: 'What is a presentational component?', a: ['One that injects HttpClient', 'One that takes <code>input()</code>s and emits <code>output()</code>s and has no service dependencies', 'A component with no template', 'A routed page'], c: 1, why: 'It only renders data it is given and reports user intent upward.' },
    { q: 'What is the purpose of a facade?', a: ['To replace the router', 'To expose feature state as signals and intent methods, hiding HTTP or the store', 'To speed up change detection', 'To lazy load modules'], c: 1, why: 'It gives pages one simple API and an easy seam for swapping implementations or testing.' },
    { q: 'What replaces <code>forRoot()</code> in a standalone app?', a: ['<code>provideXxx()</code> functions returning <code>EnvironmentProviders</code>', '<code>NgModule.forFeature</code>', 'A global variable', 'Decorators'], c: 0, why: 'Provider functions let a library or feature register its providers in one call.' },
    { q: 'What is the main advantage of runtime <code>config.json</code> over <code>environment.ts</code> files?', a: ['Smaller bundle', 'The same build artefact can run in many environments', 'Faster compile', 'It works without HTTP'], c: 1, why: 'Environment files require a build per environment; runtime config lets you promote one tested build.' },
    { q: 'How do you make "shared must not import features" a real rule?', a: ['Write it in a wiki', 'Enforce it with lint (no-restricted-imports, Sheriff, Nx boundaries) in CI', 'Use <code>private</code> keyword', 'Rename folders'], c: 1, why: 'A machine-enforced rule never needs a review comment.' },
    { q: 'Where do route-level <code>providers</code> live and why use them?', a: ['In the root injector forever', 'In a route\'s own injector, scoping services to that lazy subtree so state does not leak', 'Inside templates', 'In <code>index.html</code>'], c: 1, why: 'The route creates an environment injector for its subtree that is discarded with it.' },
  ],
});

BOOK.add({
  id: 'monorepo-microfrontends', part: 17, order: 2, icon: '🧩', minutes: 45,
  title: 'Monorepos, libraries & micro-frontends',
  tagline: 'CLI multi-project workspaces, ng-packagr libraries, Nx (affected, cache, boundaries) and the micro-frontend options: Native Federation, Module Federation, Angular Elements, iframes and route-level composition.',
  summary: 'When more than one app or team shares code, you need a way to <b>share and version it</b>. The options run from a plain Angular CLI workspace with libraries, to an <b>Nx monorepo</b> with a project graph, caching and boundary rules, to <b>micro-frontends</b>, where separate teams build and deploy parts of the UI independently and a shell composes them in the browser. Each step adds power and operational cost; reach for the next one only when the previous hurts.',
  analogy: 'A single shop is easy to run. A shopping mall has many independent shops (micro-frontends) sharing a building (the shell) and common services (electricity, security: shared libraries and a design system). A monorepo is one building authority that keeps the blueprints of every shop in one place, so a fire-code change is applied everywhere at once; the mall only works if every shop follows the same rules for doors and signs.',
  points: [
    '<b>Start with one app.</b> Add libraries inside the same workspace first (<code>ng generate library</code>); this alone fixes most sharing problems.',
    '<b>Nx</b> (or Turborepo/pnpm workspaces) adds a project graph, <b>affected</b> commands and <b>computation caching</b>, so CI only rebuilds and tests what changed.',
    '<b>Boundary rules</b> (tags + lint) keep a monorepo from becoming a big ball of mud.',
    '<b>Libraries</b> are built with <b>ng-packagr</b> in Angular Package Format. Publish to a registry only when consumers live outside the repo; inside a monorepo, import from source.',
    '<b>Micro-frontends solve an organisation problem</b> (teams blocked on one release train), not a code-quality problem. If you have fewer than about 4 teams, you probably do not need them.',
    '<b>Native Federation</b> (ESM + import maps, works with the esbuild builder) is the modern route; <b>Module Federation</b> (webpack/Rspack) is mature; <b>Angular Elements</b>, <b>iframes</b> and plain <b>route-level composition</b> are simpler alternatives.',
    '<b>Always add fallbacks</b> for remotes, share Angular as a singleton with compatible versions, and invest in a shared design system.',
  ],
  read: [
    { h: 'Workspace shapes: from one app to many', p: `
      <p>An Angular <b>workspace</b> is a folder with an <code>angular.json</code> that lists one or more <b>projects</b> (applications and libraries). Growth usually follows this ladder:</p>
      <ol>
        <li><b>One application.</b> <code>ng new shop</code>. Feature folders, one build. Perfect for most products.</li>
        <li><b>Application + libraries in one CLI workspace.</b> <code>ng generate library ui</code> and <code>ng generate application admin</code> create <code>projects/ui</code> and <code>projects/admin</code>. Path mappings in <code>tsconfig.json</code> (<code>"@shop/ui": ["dist/ui"]</code> or the source path) let apps import libraries by name.</li>
        <li><b>Nx workspace</b> (or Nx added onto a CLI workspace with <code>nx init</code>). Adds the project graph, caching, affected commands, generators and boundary lint rules.</li>
        <li><b>Several repositories</b> with published packages (private registry) or federated micro-frontends. Maximum independence, maximum coordination cost.</li>
      </ol>
<pre><code>shop/                         (monorepo)
  apps/
    storefront/               Angular app (customers)
    dealer-portal/            Angular app (partners)
  libs/
    orders/feature-list/      smart components and routes   [type:feature, scope:orders]
    orders/data-access/       API + facade                  [type:data-access, scope:orders]
    shared/ui/                design system components      [type:ui, scope:shared]
    shared/util/              pure helpers                  [type:util, scope:shared]
  nx.json   tsconfig.base.json   package.json</code></pre>
      <p><b>Why a monorepo at all?</b> A change to a shared button lands in <b>one pull request</b> with every consumer updated; one version of Angular and each dependency; refactors across projects with tooling; shared lint, TypeScript and test setup. <b>Costs:</b> tooling to learn, CI that must run only what changed (or it becomes slow), repository size, and permissions (everyone can see everything unless you use CODEOWNERS).</p>` },
    { h: 'Libraries inside Angular: ng-packagr and the Angular Package Format', p: `
      <p>An Angular library is more than a folder of TypeScript. Angular code needs to be compiled by the Angular compiler, and a published library must work with whichever Angular compiler version the <i>consumer</i> uses. That is solved by:</p>
      <ul>
        <li><b>ng-packagr</b>, the tool behind <code>ng build &lt;lib&gt;</code> for libraries, which produces the <b>Angular Package Format (APF)</b>: <code>package.json</code> with an <code>exports</code> map, ES module bundles (FESM), type declarations and metadata.</li>
        <li><b>Partial compilation</b>: libraries are published in a "partial Ivy" form; the consumer\'s build runs the <b>linker</b> to finish compilation for its own Angular version. That is why you never publish full-Ivy output.</li>
        <li><b><code>public-api.ts</code></b>: the single file listing what the library exports. Anything not exported there is private to the library.</li>
        <li><b>Secondary entry points</b>: a sub-folder with its own <code>ng-package.json</code> (for example <code>@shop/ui/dialog</code>) so consumers import and bundle only what they use.</li>
        <li><b>Peer dependencies</b>: <code>@angular/core</code>, <code>@angular/common</code> (version ranges) belong in <code>peerDependencies</code>, never bundled in.</li>
      </ul>
<pre><code>ng generate library ui --prefix=shop
# projects/ui/src/public-api.ts
export * from './lib/button/button';
export * from './lib/dialog/dialog';

# projects/ui/package.json
{ "name": "@shop/ui", "version": "1.4.0",
  "peerDependencies": { "@angular/core": "^22.0.0", "@angular/common": "^22.0.0" },
  "sideEffects": false }

ng build ui          # outputs dist/ui in Angular Package Format
npm publish dist/ui  # to your private registry</code></pre>
      <p><b>Buildable vs source libraries.</b> In a monorepo you can import a library <b>from source</b> through a TypeScript path (fast, no build step, always current) or build it first as a <b>buildable/publishable</b> library (needed for publishing, and lets caches skip it). Default to importing from source inside the repo and publish only what external consumers need. <b>Versioning</b>: use Changesets or <code>nx release</code> for changelogs and semantic versions, and treat the public API like a contract (deprecate before removing).</p>` },
    { h: 'Nx: project graph, affected, caching, boundaries', p: `
      <p><b>Nx</b> is the most widely used monorepo tool in the Angular world (it started as an Angular tool). It works alongside, or in place of, the Angular CLI builders. What it adds:</p>
      <table><tr><th>Feature</th><th>What it does</th><th>Why it matters</th></tr>
      <tr><td><b>Project graph</b></td><td>Analyses imports to know which project depends on which (<code>nx graph</code> draws it)</td><td>Foundation for everything else; reveals cycles and tangles</td></tr>
      <tr><td><b>Affected commands</b></td><td><code>nx affected -t build test lint</code> runs only on projects touched by the change and their dependants</td><td>CI time stays flat as the repo grows</td></tr>
      <tr><td><b>Computation caching</b></td><td>Hashes inputs (source, config, dependencies); a repeated task restores outputs from a local or remote cache (Nx Cloud or self-hosted)</td><td>Teammates and CI never rebuild what somebody already built</td></tr>
      <tr><td><b>Task pipeline</b></td><td>Runs tasks in dependency order, in parallel (<code>dependsOn: ["^build"]</code>)</td><td>Builds libraries before apps automatically</td></tr>
      <tr><td><b>Module boundaries</b></td><td><code>@nx/enforce-module-boundaries</code> lint rule with tags and <code>depConstraints</code></td><td>Architecture rules fail the build</td></tr>
      <tr><td><b>Generators and migrations</b></td><td><code>nx g @nx/angular:library</code>; <code>nx migrate latest</code> updates Nx and Angular plugins together</td><td>Consistent structure and easier upgrades</td></tr></table>
<pre><code>// eslint.config.js (fragment): feature may use ui/data-access/util, never another scope's feature
'@nx/enforce-module-boundaries': ['error', { depConstraints: [
  { sourceTag: 'type:app',         onlyDependOnLibsWithTags: ['type:feature', 'type:ui', 'type:data-access', 'type:util'] },
  { sourceTag: 'type:feature',     onlyDependOnLibsWithTags: ['type:ui', 'type:data-access', 'type:util'] },
  { sourceTag: 'type:ui',          onlyDependOnLibsWithTags: ['type:util'] },
  { sourceTag: 'scope:orders',     onlyDependOnLibsWithTags: ['scope:orders', 'scope:shared'] },
] }]

# CI
npx nx affected -t lint test build --base=origin/main --parallel=3</code></pre>
      <p><b>Alternatives:</b> <b>pnpm/npm workspaces + Turborepo</b> (lighter, JS-only task runner and cache, no Angular generators), plain <b>Angular CLI multi-project</b> (no graph or cache but zero extra tooling), and Bazel (powerful, rarely worth it). The Angular CLI itself has a build cache for repeated builds, but it is not a cross-project task cache like Nx.</p>` },
    { h: 'Micro-frontends: what they are and the five ways to build them', p: `
      <p>A <b>micro-frontend</b> splits one web app into independently built and deployed pieces, owned by different teams (catalog, cart, account), stitched together by a <b>shell</b> (host). Techniques differ in <i>when</i> and <i>how</i> the pieces are joined:</p>
      <table><tr><th>Approach</th><th>How it composes</th><th>Isolation</th><th>Shared deps</th></tr>
      <tr><td><b>Native Federation</b> (<code>@angular-architects/native-federation</code>)</td><td>Runtime ES modules + import maps; a federation manifest points at each remote\'s <code>remoteEntry.json</code>; works with the esbuild application builder</td><td>Medium (same page, same JS context)</td><td>Negotiated singletons (Angular, RxJS)</td></tr>
      <tr><td><b>Module Federation</b> (webpack / Rspack plugin; <code>@angular-architects/module-federation</code>)</td><td>Runtime container: host loads <code>remoteEntry.js</code>, exposed modules are imported lazily</td><td>Medium</td><td>Shared scope with version ranges</td></tr>
      <tr><td><b>Angular Elements</b> (<code>@angular/elements</code>)</td><td>Wrap a component as a Custom Element (<code>createCustomElement</code>); any shell (even non-Angular) uses <code>&lt;shop-cart&gt;</code></td><td>Medium (shared document; optional Shadow DOM)</td><td>Each element bundles its own Angular unless shared by other means</td></tr>
      <tr><td><b>iframes</b></td><td>Each app in its own frame; talk via <code>postMessage</code></td><td><b>Strongest</b> (separate JS and CSS context)</td><td>None shared; duplicated code</td></tr>
      <tr><td><b>Route-level composition</b></td><td>Separate apps on separate paths behind a reverse proxy/CDN rule; navigation is a normal link (full page load)</td><td>Strong (separate pages)</td><td>None at runtime; share a design-system package</td></tr></table>
      <p>Also seen: <b>single-spa</b> (framework-agnostic orchestrator), and the "build-time" option of publishing each feature as an npm library and composing at build (simple, but not independent deploys).</p>
      <p><b>How federation works inside.</b> At build time each remote declares <code>exposes</code> (for example <code>'./routes': './src/app/cart.routes.ts'</code>) and <code>shared</code> (packages like <code>@angular/core</code> with <code>singleton: true</code> and a <code>requiredVersion</code>). It outputs a small <b>manifest</b> (<code>remoteEntry</code>). At runtime the shell reads a <b>federation manifest</b> (a JSON mapping remote names to URLs), fetches the remote\'s manifest, negotiates which version of each shared package to use, and then dynamically imports the exposed module. In the shell\'s router you write: <code>{ path: 'cart', loadChildren: () =&gt; loadRemoteModule('cart', './routes').then(m =&gt; m.routes) }</code>. Because remote URLs live in a runtime manifest, a team can deploy a new remote without rebuilding the shell.</p>
<pre><code>// federation.config.js (remote)
const { withNativeFederation, shareAll } = require('@angular-architects/native-federation/config');
module.exports = withNativeFederation({
  name: 'cart',
  exposes: { './routes': './projects/cart/src/app/cart.routes.ts' },
  shared: { ...shareAll({ singleton: true, strictVersion: true, requiredVersion: 'auto' }) },
});

// shell: app.routes.ts
{ path: 'cart',
  loadChildren: () =&gt; loadRemoteModule('cart', './routes').then(m =&gt; m.routes).catch(() =&gt; import('./remote-down/remote-down.routes')) }</code></pre>` },
    { h: 'Running micro-frontends: contracts, state, styling, versions', p: `
      <ul>
        <li><b>Contract between shell and remote.</b> Keep it tiny: routes, a few inputs, DOM events or a small shared service interface from a <code>contracts</code> library. The more the shell knows about a remote, the less independent it is.</li>
        <li><b>Shared Angular version.</b> Angular is shared as a <b>singleton</b>; remotes and shell must be compatible (usually the same major). That is the main coupling and the reason upgrades need a plan (see <a href="#/c/migration">Migrating &amp; modernising</a>). Federation checks <code>requiredVersion</code> and may load a second copy if ranges conflict, which costs size and can break DI tokens.</li>
        <li><b>State and communication.</b> Prefer the URL, <b>custom events</b> or <code>BroadcastChannel</code> for cross-remote messages, and a shared auth token provided by the shell. Avoid sharing a global store across teams; it recreates the monolith. A shared singleton service works when it comes from one shared library and everyone uses the same version.</li>
        <li><b>Styling.</b> A <b>design system</b> as a versioned library with design tokens (CSS variables) gives a consistent look. Use component-scoped styles or Shadow DOM so a remote\'s CSS cannot leak.</li>
        <li><b>Failure isolation.</b> Wrap each remote load in <code>catch</code>/error routes or <code>@defer</code> with <code>@error</code> states; show "cart unavailable" and keep the rest working. Add timeouts.</li>
        <li><b>Performance.</b> Every remote adds requests and possibly a waterfall (manifest, then chunk). Preload critical remotes, keep shared libraries truly shared, and measure.</li>
        <li><b>Local development and testing.</b> Provide mocks for other remotes; run contract tests; consider an end-to-end suite of the composed app.</li>
        <li><b>SSR.</b> Federation with server-side rendering is possible but more complex; check the current status of your chosen tool.</li>
      </ul>` },
    { h: 'Decision guide: do you need micro-frontends at all?', p: `
      <table><tr><th>Pros</th><th>Cons</th></tr>
      <tr><td>Teams deploy independently on their own cadence</td><td>Runtime complexity: version skew, shared-dependency rules, more network requests</td></tr>
      <tr><td>Smaller, faster builds per team; incremental replacement of a legacy app</td><td>Inconsistent UX unless a design system is strictly shared</td></tr>
      <tr><td>Failure isolation (one remote down, others fine) if you add fallbacks</td><td>Harder local development, testing across remotes, and debugging</td></tr>
      <tr><td>Technology freedom per team (with elements/iframes)</td><td>Performance cost: duplicated libraries, waterfalls, extra JS</td></tr></table>
      <p><b>Try these first:</b> one app with <b>feature folders and enforced boundaries</b>; a <b>monorepo with libraries and affected builds</b> (builds fast, one release train but teams own folders via CODEOWNERS); <b>lazy-loaded routes</b>. If the real pain is "twenty teams wait for one release", then consider micro-frontends. If it is "the build takes 40 minutes", use Nx caching and affected builds instead.</p>
      <p><b>Pick the technique by constraint:</b> same framework and one design system → Native Federation (or Module Federation if you already use webpack); mixed frameworks or embedding widgets in other sites → Angular Elements; hard security or legacy isolation → iframes; completely separate products that only need links → route-level composition behind a proxy.</p>` },
    { h: 'CI, versioning and release in a monorepo', p: `
      <ul>
        <li><b>Run only what changed.</b> <code>nx affected -t lint test build</code> with the base set to the merge target; cache results remotely so every agent shares them.</li>
        <li><b>One version of everything</b> (single Angular version in the root <code>package.json</code>) is the monorepo\'s strongest benefit; avoid per-project dependency versions unless you must.</li>
        <li><b>Release strategies:</b> deploy apps continuously from main (trunk-based) with feature flags; publish libraries with <code>nx release</code> or Changesets (independent or fixed versions) and generate changelogs from conventional commits.</li>
        <li><b>Ownership:</b> <code>CODEOWNERS</code> per folder/library; module-boundary tags per domain; required reviews from owners.</li>
        <li><b>Dependency updates:</b> Renovate/Dependabot with grouped PRs; <code>nx migrate</code> and <code>ng update</code> for framework upgrades (<a href="#/c/migration">Migration</a>).</li>
        <li><b>Contract and visual tests</b> for shared UI libraries (Storybook + visual regression) so a design-system change does not surprise teams.</li>
        <li><b>Micro-frontend pipelines:</b> each remote has its own build and deploy; the shell reads a manifest, so promote by changing the manifest entry (and keep the previous remote version for fast rollback).</li>
      </ul>` },
  ],
  terms: [
    ['Workspace', 'A folder with <code>angular.json</code> (and optionally <code>nx.json</code>) containing one or more applications and libraries.'],
    ['Monorepo', 'One repository holding several apps and libraries that can be changed together.'],
    ['ng-packagr', 'The tool that builds Angular libraries into the Angular Package Format.'],
    ['Angular Package Format (APF)', 'The standard layout of a published Angular library: <code>exports</code> map, FESM bundles, typings, partial-Ivy output.'],
    ['Partial compilation / linker', 'Libraries ship partially compiled code; the app\'s build links it for its own Angular version.'],
    ['public-api.ts', 'The file listing what a library exports; everything else is private.'],
    ['Secondary entry point', 'A sub-package of a library (<code>@shop/ui/dialog</code>) with its own <code>ng-package.json</code> for better tree-shaking.'],
    ['Nx project graph', 'The dependency graph Nx builds by analysing imports; drives affected builds and caching.'],
    ['Affected', 'Only the projects changed by a commit and those that depend on them; <code>nx affected</code> runs tasks for them only.'],
    ['Computation cache', 'Stored task outputs keyed by a hash of inputs; restored instead of re-running (local or remote).'],
    ['Module boundary / tag', 'A label such as <code>scope:orders</code> or <code>type:ui</code> plus lint rules saying which tags may depend on which.'],
    ['Micro-frontend', 'A UI part built and deployed independently by one team and composed with others in the browser.'],
    ['Shell / host and remote', 'The shell loads pieces at runtime; each remote is an independently deployed app exposing modules.'],
    ['Native Federation', 'Runtime federation using ES modules and import maps; works with the esbuild-based Angular builder.'],
    ['Module Federation', 'Webpack/Rspack feature letting one build load another build\'s exposed modules at runtime with shared packages.'],
    ['Angular Elements', 'Package that wraps an Angular component as a standards-based Custom Element.'],
    ['Singleton (shared dependency)', 'A package forced to load once (such as Angular), so DI and change detection work across remotes.'],
  ],
  links: [
    ['Angular: Creating libraries', 'https://angular.dev/tools/libraries/creating-libraries'],
    ['Angular: Angular Package Format', 'https://angular.dev/tools/libraries/angular-package-format'],
    ['Angular: Workspace and project structure', 'https://angular.dev/reference/configs/workspace-config'],
    ['Angular Elements', 'https://angular.dev/guide/elements'],
    ['Nx for Angular', 'https://nx.dev/technologies/angular/intro'],
    ['Nx: Enforce module boundaries', 'https://nx.dev/features/enforce-module-boundaries'],
    ['Native Federation', 'https://github.com/angular-architects/module-federation-plugin/tree/main/libs/native-federation'],
    ['Module Federation docs', 'https://module-federation.io/'],
    ['Micro Frontends (overview)', 'https://micro-frontends.org/'],
  ],

  arch: [
    {
      id: 'mfe', title: 'A shell loading micro-frontends', vb: [360, 480],
      desc: 'The <b>shell</b> reads a federation manifest, then loads three independently deployed <b>remotes</b> (catalog, cart, account) at runtime, each with its own API. When one remote fails to load, the shell shows a <b>fallback</b> and the others keep working.',
      normal: 'Normal day: the shell composes all three remotes.',
      zones: [{ label: 'Each team deploys its own remote', x: 8, y: 160, w: 344, h: 190, tone: 'sec' }],
      nodes: [
        { id: 'user', label: 'Visitor', sub: 'opens the site', icon: '🧑', x: 180, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'A browser loading the shell page.' } },
        { id: 'shell', label: 'Shell app', sub: 'router, auth, manifest', icon: '🏠', x: 180, y: 112, fanout: true, conc: 10, cap: 16,
          info: { what: 'Owns routing, layout, authentication and the shared design system. Reads the federation manifest and loads remotes with <code>loadRemoteModule</code>.', how: ['Shares Angular and RxJS as singletons', 'Wraps each remote in a catch / error route', 'Can retarget a remote by editing the manifest'], breaks: ['Version skew in shared libraries', 'A remote without a fallback can break the whole page'] } },
        { id: 'cat', label: 'Catalog MFE', sub: 'team A', icon: '📚', x: 65, y: 215, w: 96, conc: 4, cap: 8,
          info: { what: 'Remote exposing <code>./routes</code> through its <code>remoteEntry.json</code>. Own repo or library, own pipeline.' } },
        { id: 'cart', label: 'Cart MFE', sub: 'team B', icon: '🛒', x: 180, y: 215, w: 96, conc: 4, cap: 8,
          info: { what: 'Another remote owned by a different team, deployed on its own schedule.' } },
        { id: 'acc', label: 'Account MFE', sub: 'team C', icon: '👤', x: 295, y: 215, w: 96, conc: 4, cap: 8,
          info: { what: 'Third remote. May upgrade at a different time, within the shared version ranges.' } },
        { id: 'a1', label: 'Catalog API', sub: 'team A', icon: '🔌', x: 65, y: 305, w: 96, kind: 'ext', conc: 4, cap: 8, info: { what: 'Backend for catalog.' } },
        { id: 'a2', label: 'Cart API', sub: 'team B', icon: '🔌', x: 180, y: 305, w: 96, kind: 'ext', conc: 4, cap: 8, info: { what: 'Backend for cart.' } },
        { id: 'a3', label: 'Account API', sub: 'team C', icon: '🔌', x: 295, y: 305, w: 96, kind: 'ext', conc: 4, cap: 8, info: { what: 'Backend for account.' } },
        { id: 'fb', label: 'Fallback UI', sub: '"cart unavailable"', icon: '🛟', x: 180, y: 410, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'What the shell shows when a remote fails to load: a message and retry, not a white page.' } },
      ],
      links: [
        { from: 'user', to: 'shell' },
        { from: 'shell', to: 'cat', label: 'load' }, { from: 'shell', to: 'cart' }, { from: 'shell', to: 'acc' },
        { from: 'cat', to: 'a1' }, { from: 'cart', to: 'a2' }, { from: 'acc', to: 'a3' },
        { from: 'shell', to: 'fb', fail: true, label: 'remote failed', via: [[340, 112], [340, 410]] },
      ],
      scenarios: [
        { id: 'cartdown', label: 'Cart remote down', down: ['cart'], desc: '<b>Team B\'s remote fails to load</b> (bad deploy, CDN error). The shell\'s error handling shows the fallback (red) while catalog and account continue. That isolation is the main benefit.' },
        { id: 'slowcart', label: 'Cart remote slow', slow: { cart: 0.2 }, desc: '<b>The cart chunk loads slowly.</b> The route waits unless you show a placeholder (<code>@defer</code> with <code>@placeholder</code>). Remote loading adds a waterfall: manifest, then chunks. Measure it.' },
        { id: 'sale', label: 'Sale x4', load: 4, desc: '<b>Traffic x4.</b> Shell and remote bundles are static files on a CDN and scale easily; the limits are the three APIs.' },
      ],
    },
    {
      id: 'nxci', title: 'Nx affected builds and the cache', vb: [360, 440],
      desc: 'A pull request runs through the <b>project graph</b> to find affected projects. For each task the <b>cache</b> is checked first: a hit restores outputs in milliseconds; a miss runs the task on a <b>runner</b>. Cache hits keep CI fast as the repo grows.',
      normal: 'Normal day: most tasks are cache hits; a few run on the runner.',
      zones: [],
      nodes: [
        { id: 'pr', label: 'Pull request', sub: 'changed files', icon: '🔀', x: 180, y: 36, kind: 'source', rate: 1,
          info: { what: 'A commit or PR. Nx compares it with the base branch (<code>--base=origin/main</code>).' } },
        { id: 'graph', label: 'Project graph', sub: 'what is affected', icon: '🕸️', x: 180, y: 112, conc: 8, cap: 14,
          info: { what: 'Nx reads imports to know which projects depend on which, then selects the projects touched by the change and their dependants.', how: ['<code>nx graph</code> visualises it', 'Boundary lint uses the same data'] } },
        { id: 'cache', label: 'Cache lookup', sub: 'hash of inputs', icon: '🗄️', x: 180, y: 188, conc: 10, cap: 20,
          info: { what: 'Hashes sources, config and dependency hashes. If the same hash was built before (locally or in the remote cache), the stored outputs and logs are replayed.', cost: 'Remote caches may be a paid service (Nx Cloud) or self-hosted storage.', breaks: ['Non-deterministic tasks (timestamps) never hit', 'Missing inputs in <code>nx.json</code> cause stale hits'] } },
        { id: 'hit', label: 'Restored', sub: 'from cache', icon: '⚡', x: 85, y: 290, w: 96, kind: 'store', conc: 20, cap: 40,
          info: { what: 'Outputs restored from cache; the task "ran" in milliseconds.' } },
        { id: 'run', label: 'Runner', sub: 'build / test / lint', icon: '⚙️', x: 275, y: 290, w: 96, conc: 2, cap: 1,
          info: { what: 'Runs the real task in dependency order, in parallel up to the agent\'s limit, then stores outputs in the cache.', how: ['<code>dependsOn: ["^build"]</code> builds libraries first'], cost: 'CI minutes: about the only real cost.', breaks: ['Too few agents: tasks queue up'] } },
        { id: 'done', label: 'Result', sub: 'green / red', icon: '✅', x: 180, y: 390, kind: 'store', conc: 20, cap: 40,
          info: { what: 'Task results reported to the pull request.' } },
      ],
      links: [
        { from: 'pr', to: 'graph' }, { from: 'graph', to: 'cache' },
        { from: 'cache', to: 'hit', w: 3, label: 'hit' }, { from: 'cache', to: 'run', w: 2, label: 'miss' },
        { from: 'hit', to: 'done' }, { from: 'run', to: 'done' },
      ],
      scenarios: [
        { id: 'cold', label: 'Commits x6', load: 6, desc: '<b>A busy day: six times the PRs.</b> Cache hits absorb most of the work; the runner (misses only) starts to queue.' },
        { id: 'slowrun', label: 'Runner slow', slow: { run: 0.1 }, desc: '<b>The CI agent is slow or small.</b> Misses pile up (waiting grows) while hits are unaffected. Add agents or split by <code>--parallel</code>.' },
        { id: 'norun', label: 'No agent', down: ['run'], desc: '<b>No runner available.</b> Cache hits still complete; misses fail, which shows why a warm remote cache also gives resilience.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A micro-frontend page load', diagram: 'mfe',
      steps: [
        { t: 'The visitor loads the shell', links: ['user>shell'], d: '<p>The shell\'s HTML and main bundle come from a CDN. It starts the router, authentication and fetches the <b>federation manifest</b> (a small JSON mapping remote names to their URLs).</p>' },
        { t: 'The route triggers the remote load', links: ['shell>cart'], d: '<p>Navigating to <code>/cart</code> runs <code>loadRemoteModule(\'cart\', \'./routes\')</code>. The runtime fetches the remote\'s <code>remoteEntry.json</code> (what it exposes and which shared packages it needs).</p>', tip: 'Keep the manifest short-lived in the cache so a new remote version is picked up quickly.' },
        { t: 'Shared packages are negotiated', links: ['shell>cat', 'shell>acc'], d: '<p>For each shared package (Angular, RxJS) the runtime picks one version that satisfies every participant. With <code>singleton: true</code> only one copy loads. A mismatch with <code>strictVersion</code> fails early with a clear error.</p>', warn: 'Two copies of Angular means two injector trees and broken tokens.' },
        { t: 'Each remote talks to its own API', links: ['cat>a1', 'cart>a2', 'acc>a3'], d: '<p>Remotes are autonomous: own repository or library, own pipeline, own backend. They talk to the shell through a small contract (inputs, events, shared auth token).</p>' },
        { t: 'A remote fails: contain the damage', links: ['shell>fb'], d: '<p>The <code>catch</code> on the dynamic import (or an <code>@defer</code> <code>@error</code> block) shows a fallback and reports to monitoring while the rest of the page works.</p>', warn: 'Without a fallback, one bad deploy from one team can break everyone.' },
      ],
    },
    {
      title: 'What CI does for a pull request', diagram: 'nxci',
      steps: [
        { t: 'Find what changed', links: ['pr>graph'], d: '<p>The graph maps changed files to projects and walks dependants. Changing <code>shared/ui</code> affects every app that imports it; changing a leaf feature affects only itself and its app.</p>' },
        { t: 'Look in the cache', links: ['graph>cache'], d: '<p>For each (project, task) pair Nx computes a hash of sources, configuration, environment variables you declared and the hashes of dependencies.</p>' },
        { t: 'Hit: replay outputs', links: ['cache>hit', 'hit>done'], d: '<p>Stored build output and terminal output are restored. A task that took four minutes last week finishes in well under a second.</p>' },
        { t: 'Miss: run the task', links: ['cache>run', 'run>done'], d: '<p>The runner executes the task (after its dependencies) and stores the result under the hash.</p>', tip: 'Use a remote cache so every developer and CI agent shares results.' },
        { t: 'Report', nodes: ['done'], d: '<p>Green or red per project. Boundary lint, tests and builds all use the same graph, so a forbidden import fails here and not in code review.</p>' },
      ],
    },
  ],

  playground: [
    {
      title: 'A shell loading remotes with a fallback',
      desc: 'This simulates the shell side of federation: a registry of remote loaders returning Promises of components (real federation does a dynamic <code>import()</code> of a remote URL). The shell renders each with <code>NgComponentOutlet</code> and shows a fallback when a load fails. The "reviews" remote fails on purpose.',
      try: ['Make "reviews" succeed by returning its component.', 'Add a timeout (<code>Promise.race</code>) to every loader.', 'Add a Retry button that calls <code>load</code> again.'],
      code: `import { Component, signal, Type } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';

@Component({ selector: 'cart-remote', template: '<p>Cart remote v2: 3 items</p>' })
class CartRemote {}
@Component({ selector: 'account-remote', template: '<p>Account remote: Hi Asha</p>' })
class AccountRemote {}

const registry: Record<string, () => Promise<Type<unknown>>> = {
  cart: () => new Promise(res => setTimeout(() => res(CartRemote), 20)),
  account: () => Promise.resolve(AccountRemote),
  reviews: () => Promise.reject(new Error('404 remoteEntry.json')),
};

type Slot = { status: 'loading' | 'ready' | 'failed'; comp?: Type<unknown>; error?: string };

@Component({
  selector: 'app-root',
  imports: [NgComponentOutlet],
  template: \`
    @for (n of names; track n) {
      @let s = slots()[n];
      <section><b>{{ n }}</b>:
        @switch (s?.status) {
          @case ('ready') { <ng-container *ngComponentOutlet="s.comp" /> }
          @case ('failed') { <span>Fallback: {{ n }} is unavailable ({{ s.error }})</span> }
          @default { <span>loading...</span> }
        }
      </section>
    }
  \`,
})
export class App {
  names = Object.keys(registry);
  slots = signal<Record<string, Slot>>({});
  constructor() { this.names.forEach(n => this.load(n)); }
  load(name: string) {
    this.slots.update(s => ({ ...s, [name]: { status: 'loading' } }));
    registry[name]().then(
      comp => this.slots.update(s => ({ ...s, [name]: { status: 'ready', comp } })),
      err => this.slots.update(s => ({ ...s, [name]: { status: 'failed', error: err.message } })));
  }
}` },
    {
      title: 'A module-boundary checker (what Nx lint does)',
      desc: 'Projects have tags and dependencies; rules say which tag may depend on which. The component computes violations the way <code>@nx/enforce-module-boundaries</code> does conceptually. Toggle "fix" to remove the bad import.',
      try: ['Click "Fix" and see the violations disappear.', 'Add a rule so <code>type:ui</code> may not depend on <code>type:data-access</code>.', 'Add a new project that depends on an app (should be flagged).'],
      code: `import { Component, signal, computed } from '@angular/core';

interface Proj { name: string; tags: string[]; deps: string[]; }
const rules: Record<string, string[]> = {
  'type:app': ['type:feature', 'type:ui', 'type:data-access', 'type:util'],
  'type:feature': ['type:ui', 'type:data-access', 'type:util'],
  'type:ui': ['type:util'],
  'type:data-access': ['type:util'],
  'type:util': [],
};

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="fixed.update(f => !f)">{{ fixed() ? 'Break it again' : 'Fix' }}</button>
    <h3>Projects</h3>
    @for (p of projects(); track p.name) { <p>{{ p.name }} [{{ p.tags.join(', ') }}] -> {{ p.deps.join(', ') || 'none' }}</p> }
    <h3>Violations: {{ violations().length }}</h3>
    @for (v of violations(); track v) { <p>x {{ v }}</p> } @empty { <p>OK: all dependencies are allowed</p> }
  \`,
})
export class App {
  fixed = signal(false);
  projects = computed<Proj[]>(() => [
    { name: 'storefront', tags: ['type:app'], deps: ['orders-feature', 'ui'] },
    { name: 'orders-feature', tags: ['type:feature'], deps: ['orders-data', 'ui'] },
    { name: 'orders-data', tags: ['type:data-access'], deps: ['util'] },
    { name: 'ui', tags: ['type:ui'], deps: this.fixed() ? ['util'] : ['util', 'orders-feature'] },
    { name: 'util', tags: ['type:util'], deps: [] },
  ]);
  violations = computed(() => {
    const byName = new Map(this.projects().map(p => [p.name, p]));
    const out: string[] = [];
    for (const p of this.projects()) for (const d of p.deps) {
      const target = byName.get(d)!;
      const allowed = p.tags.flatMap(t => rules[t] ?? []);
      if (!target.tags.some(t => allowed.includes(t)))
        out.push(p.name + ' (' + p.tags[0] + ') must not depend on ' + d + ' (' + target.tags[0] + ')');
    }
    return out;
  });
}` },
  ],

  options: {
    intro: 'Two decisions: <b>how to organise the repo</b> and <b>how to compose the UI</b>. Recommended default: <b>one app first, then a monorepo with libraries and boundary rules (Nx)</b>; add micro-frontends only for organisational independence.',
    cols: ['', 'How it works', 'Independent deploys', 'Isolation', 'Complexity', 'Choose when'],
    rows: [
      ['Single app + feature folders', 'One build, lazy routes', 'No', 'Folder rules', 'Low', 'One team, one product (the default)'],
      ['CLI workspace + libraries', 'Several apps and libs in one repo, paths or built packages', 'Per app', 'Library public APIs', 'Low to medium', 'Two or three apps sharing code'],
      ['Nx monorepo', 'Project graph, affected builds, cache, boundary lint', 'Per app', 'Tags + lint', 'Medium (tooling)', 'Many apps/libs, many contributors, CI time matters'],
      ['Native Federation', 'Runtime ES-module remotes with import maps (esbuild builder)', 'Per remote', 'Shared JS context', 'High', 'Several teams, same framework, independent releases, modern builder'],
      ['Module Federation (webpack/Rspack)', 'Runtime container with shared scope', 'Per remote', 'Shared JS context', 'High', 'Existing webpack setup; most mature tooling and docs'],
      ['Angular Elements / web components', 'Custom Elements wrap components', 'Per element bundle', 'DOM-level, optional Shadow DOM', 'Medium', 'Mixed frameworks, widgets embedded in other sites'],
      ['iframes', 'Separate pages embedded in frames', 'Fully', 'Strongest', 'Medium (messaging, sizing, auth)', 'Legacy or untrusted third-party apps'],
      ['Route-level composition (separate apps behind a proxy)', 'Each path is its own app; links do full page loads', 'Fully', 'Strong', 'Low to medium', 'Distinct products on one domain; little cross-page state'],
    ],
    best: [
      { name: 'Nx monorepo with libraries', when: 'Multiple apps or many contributors; you want affected builds and enforced boundaries without runtime complexity.' },
      { name: 'Native Federation / Module Federation', when: 'Several teams need independent deploys of parts of the same app, with one design system and the same Angular version.' },
      { name: 'Angular Elements or iframes', when: 'You must embed in other frameworks or isolate untrusted code.' },
      { name: 'Route-level composition', when: 'The easiest independent deploy: separate apps for separate areas, linked by URLs.' },
    ],
  },
  decide: {
    title: 'How should we split the front end?', start: 'q1',
    nodes: {
      q1: { q: 'Is the pain mainly build time and code sharing (not team independence)?', a: [['Yes', 'q2'], ['No: teams block each other\'s releases', 'q3']] },
      q2: { q: 'More than one app, or many libraries?', a: [['Yes', 'nx'], ['No', 'single']] },
      q3: { q: 'Must the parts share one page and navigation, and are they all Angular?', a: [['Yes', 'fed'], ['No, mixed frameworks or embedded widgets', 'q4'], ['They can be separate pages', 'route']] },
      q4: { q: 'Do you need strong isolation (untrusted or legacy code)?', a: [['Yes', 'iframe'], ['No', 'elements']] },
      single: { r: 'Single app with feature folders and boundary lint', why: 'The simplest thing that works. Use lazy routes and CODEOWNERS for team ownership.' },
      nx: { r: 'Nx (or similar) monorepo with libraries', why: 'Affected builds, caching, boundary rules and generators. One release train but fast and well-structured.' },
      fed: { r: 'Native Federation (or Module Federation)', why: 'Independent deploys inside one page. Share Angular as a singleton, add fallbacks and a shared design system.' },
      elements: { r: 'Angular Elements (web components)', why: 'Framework-neutral composition; each element is its own bundle.' },
      iframe: { r: 'iframes with a postMessage contract', why: 'Strongest isolation at the cost of duplicated code and awkward UX details.' },
      route: { r: 'Route-level composition behind a reverse proxy', why: 'Separate apps per area; a full page load between them; share only a design-system package.' },
    },
  },
  cost: {
    intro: 'Hosted CI is billed per minute. Compare running every task on every PR with <b>affected-only</b> and with <b>affected + cache</b>. Prices are approximate Linux runner rates (about $0.008 per minute for a hosted 2-core runner); change them to your provider\'s price.',
    inputs: [
      { id: 'prs', label: 'Pull requests (runs) per month', min: 20, max: 2000, val: 400, log: true, unit: '/month' },
      { id: 'full', label: 'Full lint+test+build time', min: 3, max: 90, val: 25, unit: 'min' },
      { id: 'aff', label: 'Share of projects affected (avg.)', min: 5, max: 100, val: 25, unit: '%' },
      { id: 'hit', label: 'Cache hit rate on affected tasks', min: 0, max: 95, val: 70, unit: '%' },
    ],
    plans: [
      { name: 'Run everything every time', note: 'No graph, no cache.', noBest: true, items: [
        { label: 'CI minutes', unit: 'min', price: 0.008, qty: v => v.prs * v.full } ] },
      { name: 'Affected only', note: 'Graph selects affected projects; no cache.', items: [
        { label: 'CI minutes', unit: 'min', price: 0.008, qty: v => v.prs * v.full * v.aff / 100 } ] },
      { name: 'Affected + remote cache', note: 'Cache hits replay results. Remote cache service cost is extra and not counted.', items: [
        { label: 'CI minutes', unit: 'min', price: 0.008, qty: v => v.prs * v.full * (v.aff / 100) * (1 - v.hit / 100) } ] },
    ],
    tips: ['Developer waiting time usually costs far more than CI minutes: the main gain is faster feedback.', 'Remote caching may be a paid service (hosted) or self-hosted storage; include that in the comparison.', 'Cache hit rate depends on deterministic tasks and well-declared inputs in the task pipeline.'],
  },

  build: {
    intro: 'Create an Nx workspace with two apps and shared libraries, enforce boundaries, build a publishable library with ng-packagr, and (optionally) add Native Federation to make a shell and a remote.',
    arch: 'A monorepo: <code>apps/storefront</code>, <code>apps/dealer-portal</code>, <code>libs/shared/ui</code>, <code>libs/orders/*</code>, with tags, lint rules and CI using <code>affected</code>.',
    verify: ['<code>nx graph</code> shows the apps depending on the shared libraries and no cycles.', 'Adding a forbidden import makes <code>nx lint</code> fail.', 'Running <code>nx build storefront</code> twice: the second run says "[local cache]".', '<code>ng build ui</code> produces <code>dist/ui</code> with <code>package.json</code> and FESM bundles.'],
    steps: [
      { t: 'Create the workspace and libraries', shell: `npx create-nx-workspace@latest shop --preset=angular-monorepo --appName=storefront
cd shop
npx nx g @nx/angular:application dealer-portal
npx nx g @nx/angular:library libs/shared/ui --standalone
npx nx g @nx/angular:library libs/orders/feature-list --standalone
npx nx g @nx/angular:library libs/orders/data-access --standalone` },
      { t: 'Tag the projects', config: `// libs/shared/ui/project.json (fragment)
{ "tags": ["type:ui", "scope:shared"] }
// libs/orders/feature-list/project.json
{ "tags": ["type:feature", "scope:orders"] }` },
      { t: 'Enforce boundaries', config: `// eslint.config.js (fragment)
'@nx/enforce-module-boundaries': ['error', { depConstraints: [
  { sourceTag: 'type:feature', onlyDependOnLibsWithTags: ['type:ui', 'type:data-access', 'type:util'] },
  { sourceTag: 'type:ui', onlyDependOnLibsWithTags: ['type:util'] },
  { sourceTag: 'scope:orders', onlyDependOnLibsWithTags: ['scope:orders', 'scope:shared'] } ] }]` },
      { t: 'Use the cache and affected', shell: `npx nx build storefront
npx nx build storefront        # second run: cache hit
npx nx affected -t lint test build --base=origin/main` },
      { t: 'A publishable library with ng-packagr (plain CLI workspace)', shell: `ng generate library ui --prefix=shop
ng build ui
cd dist/ui && npm pack   # inspect the tarball before npm publish`, code: `// projects/ui/ng-package.json
{ "$schema": "../../node_modules/ng-packagr/ng-package.schema.json", "dest": "../../dist/ui", "lib": { "entryFile": "src/public-api.ts" } }` },
      { t: 'Optional: Native Federation shell and remote', shell: `ng add @angular-architects/native-federation --project shell --type dynamic-host --port 4200
ng add @angular-architects/native-federation --project cart --type remote --port 4201`, code: `// shell: public/federation.manifest.json
{ "cart": "http://localhost:4201/remoteEntry.json" }

// shell: app.routes.ts
{ path: 'cart', loadChildren: () => loadRemoteModule('cart', './routes').then(m => m.routes) }`, d: '<p>Exact schematic options differ between versions of the plugin; check its README for the current commands.</p>' },
    ],
  },

  pitfalls: [
    { t: 'Two copies of Angular', symptom: 'NullInjectorError or broken change detection only when a remote is loaded.', cause: 'Shared packages not marked singleton, or version ranges that do not overlap.', fix: 'Share Angular with <code>singleton: true</code> and compatible <code>requiredVersion</code>; use <code>strictVersion</code> to fail loudly in testing.' },
    { t: 'Remote without fallback', symptom: 'A bad deploy of one team blanks the whole app.', cause: 'No <code>catch</code> or error route around the dynamic import.', fix: 'Always catch load failures and render a fallback; add timeouts and monitoring.' },
    { t: 'Micro-frontends for a small team', symptom: 'More infrastructure than features; slow local dev.', cause: 'Adopted for fashion, not for team independence.', fix: 'Return to one app with libraries and boundaries; reconsider when teams block each other.' },
    { t: 'Cache never hits', symptom: 'Nx builds are as slow as before.', cause: 'Non-deterministic outputs or missing/over-broad inputs.', fix: 'Declare <code>inputs</code>/<code>outputs</code> correctly, avoid timestamps in builds, and use a remote cache.' },
    { t: 'Library imported from <code>dist</code> and source', symptom: 'Stale code, duplicate classes, tests behave differently.', cause: 'Mixed path mappings.', fix: 'Choose one: source imports inside the monorepo, built packages only for external consumers.' },
    { t: 'Boundaries only in documentation', symptom: 'Everything depends on everything; a small change rebuilds the world.', cause: 'No lint rules or tags.', fix: 'Tag projects and enforce <code>@nx/enforce-module-boundaries</code> in CI.' },
    { t: 'Shared global store across teams', symptom: 'Teams cannot release independently.', cause: 'Remotes read and write one store.', fix: 'Communicate through URL and events; share only a small contract library.' },
    { t: 'CSS leaks between remotes', symptom: 'A remote restyles another team\'s buttons.', cause: 'Global styles in remotes.', fix: 'Use component styles/Shadow DOM and a shared token-based design system.' },
  ],
  checklist: [
    'Splitting decision recorded with the actual pain it solves (build time, ownership, release independence).',
    'Libraries have a <code>public-api.ts</code>, peer dependencies and semantic versions; internal imports come from source.',
    'Projects are tagged and boundary lint rules run in CI.',
    'CI uses affected commands and a (remote) cache; hit rate is monitored.',
    'One Angular version across the workspace; update policy defined.',
    'Micro-frontends: Angular shared as singleton, fallbacks and timeouts for every remote, manifest-based URLs, rollback plan.',
    'A shared design system with tokens; consistent look across remotes.',
    'CODEOWNERS and review rules per library/remote; contract tests for shared APIs.',
    'Local development story documented (run shell + one remote, mock the rest).',
  ],
  quiz: [
    { q: 'What does <code>nx affected -t build</code> do?', a: ['Builds every project', 'Builds only projects changed by the commit and those that depend on them', 'Publishes libraries', 'Deletes the cache'], c: 1, why: 'The project graph identifies the affected set so CI avoids unnecessary work.' },
    { q: 'What is the purpose of partial compilation in published Angular libraries?', a: ['Smaller zip files', 'Let the consumer\'s build link the library for its own Angular version', 'Faster test runs', 'It removes decorators'], c: 1, why: 'Libraries ship partial-Ivy output and the linker in the app\'s build finishes the compilation.' },
    { q: 'What problem do micro-frontends primarily solve?', a: ['Slow TypeScript', 'Teams being blocked on one release train (organisational independence)', 'Memory leaks', 'SEO'], c: 1, why: 'They give independent deploys per team; they do not by themselves improve code quality or performance.' },
    { q: 'Why must Angular be shared as a singleton in federation?', a: ['It is faster', 'Two copies create separate injector trees and break DI and change detection', 'It reduces CSS', 'It is required by npm'], c: 1, why: 'A second Angular instance does not share tokens or the application state of the first.' },
    { q: 'Which composition technique gives the strongest isolation?', a: ['Native Federation', 'Angular Elements', 'iframes', 'Barrel files'], c: 2, why: 'Each iframe has its own JS and CSS context, at the cost of duplication and awkward integration.' },
    { q: 'What does <code>@nx/enforce-module-boundaries</code> do?', a: ['Builds in parallel', 'Fails lint when a project imports something its tags do not allow', 'Generates libraries', 'Minifies code'], c: 1, why: 'It checks imports against <code>depConstraints</code> based on project tags.' },
    { q: 'Inside a monorepo, how should apps usually import a shared library?', a: ['From a published npm tarball', 'From source via TypeScript paths; publish only for external consumers', 'Via iframes', 'Copy and paste'], c: 1, why: 'Source imports are fast and always current; publishing is for consumers outside the repo.' },
  ],
});

BOOK.add({
  id: 'migration', part: 17, order: 3, icon: '🔄', minutes: 40,
  title: 'Migrating & modernising',
  tagline: 'NgModule to standalone, *ngIf to control flow, @Input to input(), constructors to inject(), zones to zoneless, Karma to Vitest, AngularJS to Angular, and a sane ng update policy.',
  summary: 'Angular ships a new major version about every six months and provides <b>schematics</b> (automated code migrations) for most big changes. Staying current is mostly a habit: <b>update one major at a time, run the schematics, keep tests green, and modernise in small pull requests</b>. Bigger jumps, such as rewriting AngularJS (1.x), need a <b>strangler</b> plan rather than a big bang. This chapter is the map: what each migration does, in what order to do it, and how to keep risk low.',
  analogy: 'Renovating an occupied house: you do not demolish it. You replace one room at a time (kitchen, then bathroom), keep the plumbing working (tests), use a licensed contractor\'s tools (schematics) and never turn off the water for everyone at once. AngularJS to Angular is building a new house next door and moving families over street by street (strangler).',
  points: [
    '<b>Stay current.</b> Update every major, one at a time (<code>ng update</code>). Each major gets about 18 months of support (6 active + 12 long-term); falling behind makes every later step bigger and leaves security fixes unavailable.',
    '<b>Use the schematics.</b> Standalone, control flow, <code>inject()</code>, signal inputs/outputs/queries, lazy routes: most have an automated <code>ng generate @angular/core:...</code> migration. Run them, review the diff, commit separately.',
    '<b>Order matters:</b> green tests first, framework updates next, then modernise: standalone → <code>inject()</code> → control flow → signals (inputs, outputs, queries) → OnPush → zoneless → test runner.',
    '<b>Zoneless is a behaviour change</b>, not a syntax change. Components must notify Angular through signals, the <code>async</code> pipe or <code>markForCheck</code>. Move to OnPush first.',
    '<b>Legacy still works.</b> <code>*ngIf</code>, NgModules, <code>@Input()</code> decorators and constructor injection remain supported in current versions; migrate for consistency and performance, not in a panic. Check the deprecation notes for each.',
    '<b>AngularJS (1.x) is end of life</b> (long-term support ended in January 2022). Migrate with a strangler approach (ngUpgrade hybrid or separate apps behind a router), never a flag-day rewrite.',
    '<b>Automate and measure:</b> tests in CI, bundle size and Core Web Vitals before/after, and a short changelog per step.',
  ],
  read: [
    { h: 'Staying current: ng update, support windows and a policy', p: `
      <p>Angular follows <b>semantic versioning</b> with a predictable cadence: a new <b>major</b> roughly every six months, with minor and patch releases between. A major is <b>supported for about 18 months</b> (around 6 months of "active" support and 12 months of "long-term" security fixes); check the official release page for exact dates. Breaking changes are announced early with <b>deprecations</b> and usually shipped with an automated migration.</p>
      <p>The tool is <code>ng update</code>:</p>
<pre><code>git status                                  # must be clean (commit first)
ng update                                   # lists what can be updated
ng update @angular/core@22 @angular/cli@22  # one major at a time
ng update @angular/material@22              # UI kits and libraries after core
npm test &amp;&amp; ng build                       # prove it works, then commit</code></pre>
      <p>Rules that keep updates boring:</p>
      <ul>
        <li><b>One major per pull request.</b> Skipping versions is allowed only by running every intermediate update; the CLI migrations are written for one step at a time.</li>
        <li><b>Read the interactive update guide</b> at <code>angular.dev/update-guide</code>: it lists required Node and TypeScript versions and manual steps for your from/to versions.</li>
        <li><b>Update third-party libraries first or together</b> (NgRx, Material, Nx, your UI kit); check their peer-dependency range. Nx users run <code>nx migrate latest</code>.</li>
        <li><b>Green tests before and after.</b> If coverage is thin, add smoke tests for the main flows before starting.</li>
        <li><b>Schedule it.</b> A recurring "update week" every release (or every second one) beats a yearly crisis. Automate dependency PRs with Renovate or Dependabot, grouped by ecosystem.</li>
        <li><b>Do not mix</b> updating and refactoring in one commit; schematic output should be reviewable as a mechanical diff.</li>
      </ul>` },
    { h: 'The modernisation schematics and in what order', p: `
      <p>The migrations ship inside <code>@angular/core</code> and run as <code>ng generate @angular/core:&lt;name&gt;</code> (names and availability evolve, so run <code>ng generate @angular/core:</code> with no name or read the docs to see your version\'s list). Typical sequence for an older app:</p>
      <table><tr><th>Step</th><th>From</th><th>To</th><th>Command (check current names)</th></tr>
      <tr><td>1</td><td>NgModules</td><td>Standalone components, directives, pipes</td><td><code>ng generate @angular/core:standalone</code> (run its three modes in order: convert, remove NgModules, switch to standalone bootstrap)</td></tr>
      <tr><td>2</td><td>Constructor parameter injection</td><td><code>private x = inject(X)</code></td><td><code>ng generate @angular/core:inject</code></td></tr>
      <tr><td>3</td><td><code>*ngIf</code>, <code>*ngFor</code>, <code>ngSwitch</code></td><td><code>@if</code>, <code>@for</code>, <code>@switch</code> (with required <code>track</code>)</td><td><code>ng generate @angular/core:control-flow</code></td></tr>
      <tr><td>4</td><td><code>@Input()</code>, <code>@Output()</code>, <code>@ViewChild()</code></td><td><code>input()</code>, <code>output()</code>, <code>viewChild()</code></td><td>signal input / output / queries migrations (<code>ng generate @angular/core:signal-input-migration</code> and siblings)</td></tr>
      <tr><td>5</td><td>Eager routes</td><td>Lazy <code>loadComponent</code></td><td><code>ng generate @angular/core:route-lazy-loading</code></td></tr>
      <tr><td>6</td><td>Unused imports in standalone components</td><td>Clean imports</td><td><code>ng generate @angular/core:cleanup-unused-imports</code></td></tr>
      <tr><td>7</td><td><code>HttpClientModule</code>, <code>APP_INITIALIZER</code>, class guards</td><td><code>provideHttpClient</code>, <code>provideAppInitializer</code>, functional guards/interceptors</td><td>Mostly by hand / update notes; the update guide lists them</td></tr>
      <tr><td>8</td><td>Webpack browser builder</td><td>Application builder (esbuild + Vite)</td><td><code>ng update @angular/cli</code> offers the builder migration</td></tr></table>
      <p>Run each schematic on the <b>whole project or a path</b> (<code>--path src/app/orders</code>) to migrate gradually. Each one produces a mechanical diff: commit it alone ("chore: run standalone migration"), run tests, fix leftovers by hand, and keep going. Many are <b>safe to adopt slowly</b>: old and new styles coexist, so migrate feature by feature.</p>
<pre><code>// Before
@Component({ selector: 'app-orders', template: \`&lt;li *ngFor="let o of orders"&gt;{{ o.id }}&lt;/li&gt;\` })
export class OrdersComponent {
  @Input() orders: Order[] = [];
  constructor(private api: OrdersApi) {}
}
// After
@Component({ selector: 'app-orders', template: \`@for (o of orders(); track o.id) { &lt;li&gt;{{ o.id }}&lt;/li&gt; }\` })
export class Orders {
  orders = input&lt;Order[]&gt;([]);
  private api = inject(OrdersApi);
}</code></pre>` },
    { h: 'Zone.js to zoneless change detection', p: `
      <p>Historically <b>zone.js</b> patched browser APIs (events, timers, promises) so Angular knew "something might have changed" and re-checked the whole tree. <b>Zoneless</b> removes that patching: Angular runs change detection only when a <b>notification</b> arrives: a signal read in a template changes, a template event listener runs, the <code>async</code> pipe emits, <code>markForCheck()</code> is called, or a component is created/destroyed. The result is a smaller bundle (no zone.js), cleaner stack traces, and fewer unnecessary checks. New apps use zoneless by default in recent versions, so check what your generated project does.</p>
      <p><b>Migration plan:</b></p>
      <ol>
        <li><b>Adopt signals for template state</b> (<code>signal</code>, <code>computed</code>, signal inputs) and keep using the <code>async</code> pipe for observables, or convert with <code>toSignal</code> (see <a href="#/c/rxjs-interop">RxJS interop</a>).</li>
        <li><b>Switch components to <code>ChangeDetectionStrategy.OnPush</code></b> first. If everything works as OnPush, it will almost certainly work zoneless, because both rely on the same notifications.</li>
        <li><b>Fix plain fields mutated asynchronously</b> (in <code>setTimeout</code>, <code>subscribe</code>, WebSocket callbacks): change them to signals or call <code>markForCheck()</code>. See the third Try it: the field does not update, the signal does.</li>
        <li><b>Replace NgZone-specific code</b> (<code>NgZone.run</code>, <code>onStable</code>, <code>isStable</code> checks) with <code>afterNextRender</code>, <code>PendingTasks</code> or explicit signals.</li>
        <li><b>Enable it:</b> <code>provideZonelessChangeDetection()</code> in <code>app.config.ts</code>, then remove <code>zone.js</code> from the <code>polyfills</code> of <code>angular.json</code> (build and test targets) and from <code>package.json</code> when nothing else needs it.</li>
        <li><b>Tests:</b> use zoneless in <code>TestBed</code> too and <code>await fixture.whenStable()</code> instead of <code>fakeAsync</code>/<code>tick</code> where possible.</li>
        <li><b>Check third-party libraries</b> (UI kits, charts). Most current versions work; older ones may rely on zone and need updating.</li>
      </ol>
<pre><code>// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [provideZonelessChangeDetection(), provideRouter(routes), provideBrowserGlobalErrorListeners()],
};
// angular.json: remove "zone.js" from "polyfills" in build and test options</code></pre>
      <p>A useful intermediate step is <code>provideZoneChangeDetection({ eventCoalescing: true })</code> (fewer checks while still on zones), and, in dev, trying zoneless on one route or in a branch to find breakages early.</p>` },
    { h: 'Testing: Karma to Vitest (or Jest) and other tooling changes', p: `
      <p><b>Karma</b> (a test runner that launches a real browser) is deprecated and no longer the default for new projects. Modern Angular uses <b>Vitest</b> as the default unit-test runner for new projects (through the CLI\'s unit-test builder), with options to run in a real browser through Vitest\'s browser mode; <b>Jest</b> (with <code>jest-preset-angular</code>) remains a very common alternative; <b>Web Test Runner</b> is another. The test <i>API</i> inside the specs is largely the same (<code>describe</code>, <code>it</code>, <code>expect</code>, <code>TestBed</code>); the differences are the runner, mocking utilities (<code>jasmine.createSpy</code> vs <code>vi.fn</code>/<code>jest.fn</code>), and timers.</p>
      <ol>
        <li>Move first to the <b>application builder</b> (esbuild) so the build is the same in app and tests.</li>
        <li>Choose the runner (Vitest recommended for new setups; keep Jest if the team has a big Jest toolchain).</li>
        <li>Convert specs: replace <code>jasmine.createSpyObj</code> / <code>spyOn</code> with the runner\'s equivalents; the CLI team provides an experimental schematic for Jasmine → Vitest, and community codemods exist for Jest. Check current CLI documentation for the name and status before relying on it.</li>
        <li>Migrate in slices: run old and new runners side by side until the last spec moves, then delete Karma config and <code>karma*</code> packages.</li>
        <li>Prefer <b>component tests with real templates</b> (<code>TestBed</code> + <code>fixture</code>) and <b>Playwright</b> for end-to-end (Protractor is gone; see <a href="#/c/e2e-testing">E2E testing</a>).</li>
      </ol>
      <p><b>Other tooling moves:</b> TSLint → ESLint with <code>angular-eslint</code> (<code>ng add angular-eslint</code>); Protractor → Playwright/Cypress; webpack-based builders → application builder; <code>@angular/animations</code> → CSS-based enter/leave animations in newer versions (check the deprecation status in your version); <code>HttpClientModule</code> → <code>provideHttpClient</code>; <code>RouterModule.forRoot</code> → <code>provideRouter</code>.</p>` },
    { h: 'AngularJS (1.x) to Angular: ngUpgrade and the strangler pattern', p: `
      <p><b>AngularJS</b> reached end of long-term support in January 2022: no security patches. If an AngularJS app is still serving users, you carry unpatched risk, so the migration is a priority. There is no "convert" button; the languages, template syntax and architecture differ (scopes and digest cycle vs components and change detection). Two proven strategies:</p>
      <p><b>1. Hybrid with ngUpgrade (<code>@angular/upgrade/static</code>).</b> Run both frameworks in one page. <code>UpgradeModule</code> bootstraps AngularJS inside Angular; <code>downgradeComponent</code> lets AngularJS templates use new Angular components; <code>downgradeInjectable</code> shares Angular services with AngularJS; <code>upgradeComponent</code> (via <code>UpgradeComponent</code>) lets Angular templates use old components. You migrate bottom-up (leaf components first) or route by route. <b>Cost:</b> two change-detection systems, double bundle, hybrid bootstrap tied to NgModules. <b>Prepare first:</b> upgrade to the last AngularJS 1.8, convert directives to <code>.component()</code>, remove <code>$scope</code> use, adopt TypeScript and a module bundler, write tests.</p>
      <p><b>2. Strangler with separate apps (route-level).</b> Keep the old app untouched, build new screens as a <b>new Angular app</b>, and put a router (reverse proxy, CDN rule or a shell) in front that sends each URL to the new or the old app. Over months the new app "strangles" the old one until you can switch it off. Share login (cookie/SSO), a design system and the API. <b>Cost:</b> full page loads between old and new, duplicated shell for a while. <b>Benefit:</b> no hybrid framework tricks, the new code is modern from day one, and failures are isolated.</p>
      <table><tr><th>Question</th><th>Hybrid (ngUpgrade)</th><th>Strangler (separate apps)</th></tr>
      <tr><td>Share UI pieces during migration?</td><td>Yes, in the same page</td><td>Only through links and shared design tokens</td></tr>
      <tr><td>New code style</td><td>Constrained by hybrid bootstrap (NgModule-based)</td><td>Fully modern standalone/zoneless</td></tr>
      <tr><td>Operational complexity</td><td>Medium (one app, two frameworks)</td><td>Medium (two apps, one routing layer)</td></tr>
      <tr><td>Best when</td><td>Pages are tightly interwoven</td><td>Areas are separable (most apps)</td></tr></table>
      <p>Whichever you pick: <b>freeze new features in AngularJS</b>, migrate the screens users touch most (or the riskiest) first, keep a feature flag to roll back, and measure parity with end-to-end tests that run against both versions of a screen.</p>` },
    { h: 'A step-by-step plan for a long-neglected app', p: `
      <ol>
        <li><b>Baseline.</b> Make the build green on a clean machine, pin Node, check in the lockfile, add CI. Record bundle size, test count, and key web-vitals numbers.</li>
        <li><b>Safety net.</b> Add smoke/e2e tests for the five most important flows (Playwright). Fix flaky tests.</li>
        <li><b>Catch up one major at a time</b> with <code>ng update</code>, each in its own PR, using the update guide. Update libraries in step. Fix deprecation warnings as they appear.</li>
        <li><b>Switch the build to the application builder</b> and ESLint if needed.</li>
        <li><b>Standalone</b> schematic; prune NgModules; switch bootstrap to <code>bootstrapApplication</code> and <code>app.config.ts</code>.</li>
        <li><b><code>inject()</code> and control flow</b> schematics; clean unused imports.</li>
        <li><b>Signals</b>: signal inputs/outputs/queries migrations; new code uses <code>signal</code>/<code>computed</code>/<code>resource</code>. Convert services gradually; keep RxJS where streams are the natural model.</li>
        <li><b>OnPush everywhere</b>, then <b>zoneless</b> behind a flag/branch; fix breakages; remove zone.js.</li>
        <li><b>Tests:</b> move the runner; keep coverage stable.</li>
        <li><b>Clean up and lock in:</b> lint rules that forbid the old patterns (<code>no-restricted-syntax</code> for <code>*ngIf</code>, the <code>@angular-eslint/prefer-inject</code>, <code>prefer-standalone</code> and <code>prefer-signals</code> style rules where available), update the team style guide and templates (<code>ng generate</code> defaults), write ADRs.</li>
      </ol>
      <p><b>Risk controls:</b> migrate by <b>vertical slice</b> (one feature at a time), merge small PRs daily instead of one huge branch, run old and new in staging side by side, compare bundle sizes and web-vitals before and after, and always keep a rollback (feature flag or previous artefact).</p>` },
  ],
  terms: [
    ['ng update', 'CLI command that updates Angular packages and runs their migration schematics, one major version at a time.'],
    ['Schematic', 'An automated code transformation (generator or migration) run by the CLI, such as converting to standalone.'],
    ['Major / LTS', 'Angular releases a major about every six months; each is supported about 18 months (active + long-term).'],
    ['Deprecation', 'A feature marked for future removal; it still works but the docs recommend a replacement.'],
    ['Standalone migration', 'Schematic converting NgModule-declared components to standalone and removing modules.'],
    ['Control-flow migration', 'Schematic converting <code>*ngIf</code>/<code>*ngFor</code>/<code>ngSwitch</code> to <code>@if</code>/<code>@for</code>/<code>@switch</code>.'],
    ['inject() migration', 'Schematic replacing constructor parameter injection with <code>inject()</code> calls.'],
    ['Zoneless', 'Change detection driven by signals and explicit notifications, without zone.js patching.'],
    ['provideZonelessChangeDetection', 'Provider that enables zoneless change detection for an application.'],
    ['OnPush', 'Change detection strategy that re-checks a component only on input change, event, signal change or <code>markForCheck</code>.'],
    ['Vitest', 'A fast test runner (Vite based); the default for new Angular projects in recent versions.'],
    ['Karma', 'The older browser-launching test runner; deprecated for new Angular work.'],
    ['AngularJS', 'The 1.x framework (scopes, digest cycle); end of life since January 2022.'],
    ['ngUpgrade', 'Library (<code>@angular/upgrade/static</code>) that runs AngularJS and Angular side by side in one page.'],
    ['Strangler pattern', 'Replacing a legacy app piece by piece behind a router until nothing legacy is left.'],
    ['Codemod', 'A script that rewrites source code automatically; schematics are Angular\'s codemods.'],
  ],
  links: [
    ['Angular: Update guide', 'https://angular.dev/update-guide'],
    ['Angular: Versioning and releases', 'https://angular.dev/reference/releases'],
    ['Angular: Migrations (schematics)', 'https://angular.dev/reference/migrations'],
    ['Angular: Zoneless change detection', 'https://angular.dev/guide/zoneless'],
    ['Angular: Testing', 'https://angular.dev/guide/testing'],
    ['Angular: Upgrading from AngularJS', 'https://angular.dev/upgrade'],
    ['angular-eslint', 'https://github.com/angular-eslint/angular-eslint'],
    ['Playwright', 'https://playwright.dev/docs/intro'],
    ['Strangler Fig pattern (overview)', 'https://martinfowler.com/bliki/StranglerFigApplication.html'],
  ],

  arch: [
    {
      id: 'strangler', title: 'Strangler: old and new side by side', vb: [360, 440],
      desc: 'A router in front of the app sends each URL to the <b>new Angular app</b> or the <b>legacy AngularJS app</b>. Both share the same API and sign-in. As screens are rebuilt, more traffic moves to the new app until the legacy one can be switched off. If the new app has trouble, the router can send traffic back.',
      normal: 'Normal day: most traffic still goes to the legacy app, a growing share to the new app.',
      zones: [{ label: 'Shared backend', x: 8, y: 270, w: 344, h: 80, tone: 'ext' }],
      nodes: [
        { id: 'user', label: 'Visitors', sub: 'all URLs', icon: '🧑', x: 180, y: 36, kind: 'source', rate: 1.5,
          info: { what: 'Users open pages; they should not notice which app serves them.' } },
        { id: 'edge', label: 'Routing layer', sub: 'proxy / CDN / shell', icon: '🔀', x: 180, y: 112, conc: 10, cap: 20,
          info: { what: 'A reverse proxy, CDN rule or Angular shell that maps URL patterns to the new or the old app. The mapping is the migration plan.', how: ['Move one route at a time', 'Feature flag or percentage rollout per route', 'Rollback = change the rule'], breaks: ['Different cookies or auth between apps: users get signed out when they cross over'] } },
        { id: 'new', label: 'New Angular', sub: 'standalone, signals', icon: '🅰️', x: 100, y: 200, w: 100, conc: 6, cap: 8,
          info: { what: 'The modern app: standalone components, signals, zoneless, lazy routes. Owns the migrated screens.', see: 'app-architecture' } },
        { id: 'old', label: 'AngularJS', sub: 'legacy 1.x', icon: '🏚️', x: 260, y: 200, w: 100, conc: 6, cap: 6,
          info: { what: 'The legacy application: no security fixes, aging dependencies. Shrinks over time.', breaks: ['Unpatched libraries: the reason to migrate'] } },
        { id: 'api', label: 'Shared API', sub: 'same backend', icon: '🔌', x: 180, y: 310, kind: 'ext', conc: 8, cap: 12,
          info: { what: 'One backend for both apps, so data and rules stay consistent. Good to introduce API versioning before migrating.' } },
        { id: 'fb', label: 'Rollback', sub: 'send back to old', icon: '🛟', x: 180, y: 396, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'When the new app fails for a route, the routing layer serves the legacy page for that route while the problem is fixed.' } },
      ],
      links: [
        { from: 'user', to: 'edge' },
        { from: 'edge', to: 'new', w: 2, label: 'migrated' }, { from: 'edge', to: 'old', w: 3, label: 'not yet' },
        { from: 'new', to: 'api', sync: true }, { from: 'old', to: 'api', sync: true },
        { from: 'edge', to: 'fb', fail: true, label: 'new failed', via: [[340, 112], [340, 396]] },
      ],
      scenarios: [
        { id: 'newdown', label: 'New app failing', down: ['new'], desc: '<b>The new app has an incident.</b> Requests for migrated routes fail at the new app and the routing layer falls back (red). Rollback by rule is the safety net of a strangler migration.' },
        { id: 'olddown', label: 'Legacy outage', down: ['old'], desc: '<b>The legacy app is down</b> (its hosting, an expired dependency). Migrated routes keep working: independent apps isolate failures, a benefit of not doing a hybrid in one process.' },
        { id: 'spike', label: 'Users x4', load: 4, slow: { old: 0.5 }, desc: '<b>Traffic x4 with a slower legacy app.</b> The legacy side builds a backlog first, which is a good argument to migrate the busiest screens early.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Moving one route from AngularJS to Angular', diagram: 'strangler',
      steps: [
        { t: 'Pick a slice and freeze it', nodes: ['old'], d: '<p>Choose a screen (for example "order history") that is valuable, separable and well understood. Stop adding features to it in AngularJS. Write end-to-end tests against the <b>old</b> screen to define parity.</p>' },
        { t: 'Rebuild it in the new app', nodes: ['new'], d: '<p>Create the feature in the Angular app with a lazy route, a facade and the shared design system. Reuse the same API; add missing endpoints or fields on the backend.</p>', tip: 'Share auth: same cookie domain, or an OIDC session that both apps use.' },
        { t: 'Run the same tests against both', links: ['new>api', 'old>api'], d: '<p>The e2e suite runs against the old and new implementation. Differences are bugs in one of them; fix until parity.</p>' },
        { t: 'Route a small percentage', links: ['edge>new', 'edge>old'], d: '<p>Update the routing rule or feature flag so 5% of users (or internal users) see the new page. Watch errors, performance and support tickets.</p>' },
        { t: 'Ramp up, with rollback ready', links: ['edge>fb'], d: '<p>Increase to 100%. Keep the old route alive for a short period so you can switch back by changing one rule.</p>', warn: 'Do not delete the legacy code until the new route has run cleanly for a release or two.' },
        { t: 'Delete and repeat', nodes: ['old'], d: '<p>Remove the legacy screen, its tests and its libraries. Each removal shrinks the old app until the last route moves and the routing layer can be simplified.</p>' },
      ],
    },
  ],

  playground: [
    {
      title: 'Before and after: *ngFor/@Input vs @for/input()',
      desc: 'The same list written twice: legacy style (<code>NgFor</code>, <code>NgIf</code>, <code>@Input()</code> decorator) and modern style (<code>@for</code> with <code>track</code> and <code>@empty</code>, <code>input()</code>, <code>inject()</code>). Both still run in current Angular; the schematics convert from the first to the second.',
      try: ['Remove <code>track</code> from the modern <code>@for</code> to see the compile error.', 'Make the modern version use <code>input.required</code>.', 'Convert a template of your own with the control-flow schematic and compare.'],
      code: `import { Component, Input, input, inject, Injectable } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';

@Injectable({ providedIn: 'root' })
class Greeter { hello(n: string) { return 'Hello ' + n; } }

// Legacy style
@Component({
  selector: 'legacy-list', imports: [NgFor, NgIf],
  template: \`<ul><li *ngFor="let t of items; trackBy: byId">{{ t.name }}</li></ul>
    <p *ngIf="!items.length">Nothing here</p>\`,
})
class LegacyList {
  @Input() items: { id: number; name: string }[] = [];
  byId = (_: number, t: { id: number }) => t.id;
}

// Modern style
@Component({
  selector: 'modern-list',
  template: \`<ul>@for (t of items(); track t.id) { <li>{{ t.name }}</li> } @empty { <li>Nothing here</li> }</ul>
    <p>{{ greeter.hello('Asha') }}</p>\`,
})
class ModernList {
  items = input<{ id: number; name: string }[]>([]);
  greeter = inject(Greeter);
}

@Component({
  selector: 'app-root', imports: [LegacyList, ModernList],
  template: \`<h3>Legacy</h3><legacy-list [items]="data" />
    <h3>Modern</h3><modern-list [items]="data" />\`,
})
export class App { data = [{ id: 1, name: 'Desk' }, { id: 2, name: 'Lamp' }]; }` },
    {
      title: 'Bridging a legacy RxJS service with toSignal',
      desc: 'A legacy service exposes a <code>BehaviorSubject</code>. New code reads it as a <b>signal</b> with <code>toSignal</code> and derives values with <code>computed</code>, without rewriting the service. This is the usual incremental path from observables to signals.',
      try: ['Click "Add item" and see the count and total update.', 'Replace <code>toSignal</code> with the <code>async</code> pipe and compare.', 'Convert the service itself to a <code>signal</code> and delete the bridge.'],
      code: `import { Component, Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject } from 'rxjs';

// legacy service: still RxJS
@Injectable({ providedIn: 'root' })
class CartService {
  private items$ = new BehaviorSubject<number[]>([1200, 800]);
  readonly cart$ = this.items$.asObservable();
  add(price: number) { this.items$.next([...this.items$.value, price]); }
}

@Component({
  selector: 'app-root',
  template: \`
    <p>Items: {{ count() }} | Total: {{ total() }}</p>
    <button (click)="svc.add(500)">Add item</button>
  \`,
})
export class App {
  svc = inject(CartService);
  items = toSignal(this.svc.cart$, { initialValue: [] as number[] });
  count = computed(() => this.items().length);
  total = computed(() => this.items().reduce((a, b) => a + b, 0));
}` },
    {
      title: 'Zoneless: the plain field that never updates',
      desc: 'Without zone.js, a plain field changed in <code>setTimeout</code> is <b>not</b> rendered, because nothing notifies Angular. The child below is <code>OnPush</code> and changes a plain field; the parent changes a signal. Read the output: the signal line updates, the plain-field line stays stale. (In a Default-strategy component, a later refresh caused by any signal would repaint it and hide the bug, which makes it flaky.)',
      try: ['Change the child field to a signal and watch it update.', 'Keep the field but call <code>inject(ChangeDetectorRef).markForCheck()</code> after changing it.', 'Use the <code>async</code> pipe with an observable instead.'],
      code: `import { Component, ChangeDetectionStrategy, signal } from '@angular/core';

@Component({
  selector: 'plain-field', changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<p>plain field: {{ value }}</p>',
})
class PlainField {
  value = 'not updated yet';
  constructor() {
    setTimeout(() => {
      this.value = 'updated (never shown)';     // no notification: view stays stale
      console.log('timer fired; value =', this.value);
    }, 30);
  }
}

@Component({
  selector: 'app-root', imports: [PlainField],
  template: \`<plain-field /><p>signal: {{ sig() }}</p>\`,
})
export class App {
  sig = signal('not updated yet');
  constructor() { setTimeout(() => this.sig.set('updated'), 30); }   // signal read in template: refreshes
}` },
  ],
  options: {
    intro: 'The realistic ways to modernise or migrate. Recommended default for Angular apps: <b>incremental schematic-driven modernisation</b>, one concern at a time. For AngularJS: <b>strangler (separate apps behind a router)</b> unless pages are deeply interwoven.',
    cols: ['', 'How', 'Risk', 'Speed', 'Cost', 'Choose when'],
    rows: [
      ['Incremental, schematic-driven (recommended)', 'ng update each major, then run core schematics slice by slice', 'Low (small diffs, tests)', 'Steady', 'Low to medium', 'Any Angular 2+ app'],
      ['Big-bang upgrade branch', 'One long branch applies many changes', 'High (merge conflicts, long freeze)', 'Slow to land', 'High', 'Almost never; only for tiny apps'],
      ['Skip versions with a fresh app and port code', 'Generate a new project at latest and move code over', 'Medium', 'Medium', 'Medium', 'Very old app (many majors behind) with simple structure'],
      ['Hybrid ngUpgrade (AngularJS)', 'Both frameworks in one page; downgrade/upgrade components', 'Medium', 'Gradual', 'Medium to high', 'Tightly interwoven AngularJS pages; need to share UI pieces'],
      ['Strangler with separate apps', 'New Angular app behind a routing layer; move routes over', 'Low to medium', 'Gradual', 'Medium', 'AngularJS or any legacy app with separable areas'],
      ['Full rewrite', 'Stop, rebuild everything, switch', 'Very high', 'Slow', 'Very high', 'Rarely; when the product itself is changing'],
    ],
    best: [
      { name: 'Incremental schematic-driven', when: 'Always for Angular to Angular: small PRs, tests green, one concern per step.' },
      { name: 'Strangler (separate apps)', when: 'AngularJS or other legacy front ends; moves value to users early and keeps rollback easy.' },
      { name: 'Hybrid ngUpgrade', when: 'Specific components must be shared inside one page during the transition.' },
    ],
  },
  decide: {
    title: 'How should we migrate?', start: 'q1',
    nodes: {
      q1: { q: 'What are you migrating?', a: [['AngularJS (1.x)', 'q2'], ['Angular 2+ (older version / old style)', 'q3']] },
      q2: { q: 'Can the app be split into separable areas (URLs/sections)?', a: [['Yes', 'strangler'], ['No, pages are tightly interwoven', 'hybrid']] },
      q3: { q: 'How far behind is the version?', a: [['A few majors', 'incremental'], ['Many majors (5+), small app', 'fresh'], ['Many majors, large app', 'incremental']] },
      strangler: { r: 'Strangler with separate apps behind a router', why: 'Modern code from day one, easy rollback, isolated failures. Share auth, API and design tokens.' },
      hybrid: { r: 'Hybrid with ngUpgrade', why: 'Run both frameworks in one page and move components bottom-up. Prepare AngularJS first (components, TypeScript, tests).' },
      incremental: { r: 'ng update one major at a time, then modernise with schematics', why: 'Each step is small and reversible. Follow the order: update, standalone, inject, control flow, signals, OnPush, zoneless, tests.' },
      fresh: { r: 'New project at latest, port the code over', why: 'For small apps this can be faster than 5 sequential updates; keep tests to verify behaviour.' },
    },
  },

  build: {
    intro: 'A hands-on modernisation of an existing Angular app: update one major, run schematics, go zoneless and run tests with the new runner. Run each as its own commit.',
    arch: 'A series of small PRs: update, standalone, inject, control flow, signal inputs, OnPush, zoneless, test runner.',
    verify: ['The build and tests pass after each step.', '<code>grep -r "NgModule" src</code> finds nothing in app code (libraries may still use it).', 'Bundle size does not grow; removing zone.js reduces it.', 'Lint rules prevent the old patterns coming back.'],
    steps: [
      { t: 'Prepare and update one major', shell: `git switch -c chore/update-22 && git status
node --version                           # check the supported Node range in the update guide
ng update @angular/core@22 @angular/cli@22
ng update @angular/material@22           # if used
npm test && ng build` },
      { t: 'Standalone migration (three passes)', shell: `ng generate @angular/core:standalone      # choose: Convert all components, directives and pipes to standalone
ng generate @angular/core:standalone      # choose: Remove unnecessary NgModule classes
ng generate @angular/core:standalone      # choose: Bootstrap the application using standalone APIs
npm test && ng build` },
      { t: 'inject(), control flow, lazy routes', shell: `ng generate @angular/core:inject
ng generate @angular/core:control-flow
ng generate @angular/core:route-lazy-loading
ng generate @angular/core:cleanup-unused-imports
npm test && ng build`, d: '<p>Review the control-flow diff for <code>track</code> expressions: the migration picks <code>$index</code> when it cannot find an id; improve them by hand where a stable id exists.</p>' },
      { t: 'Signal inputs, outputs and queries', shell: `ng generate @angular/core:signal-input-migration
ng generate @angular/core:output-migration
ng generate @angular/core:signal-queries-migration`, d: '<p>Run on one folder at a time (<code>--path</code>). Names may differ by version: list them with <code>ng generate @angular/core:</code>.</p>' },
      { t: 'OnPush, then zoneless', code: `// 1) every component
changeDetection: ChangeDetectionStrategy.OnPush

// 2) app.config.ts
providers: [provideZonelessChangeDetection(), provideRouter(routes)]

// 3) angular.json: remove "zone.js" from build.options.polyfills and test.options.polyfills
// 4) package.json: npm uninstall zone.js`, d: '<p>Run the app and the tests; fix plain fields updated asynchronously (signals, <code>markForCheck</code>, <code>async</code> pipe).</p>' },
      { t: 'Test runner and lint rules', shell: `ng add angular-eslint
# check the CLI docs for the current unit-test builder / Vitest setup, then migrate specs in slices`, config: `// eslint.config.js (fragment): keep old patterns from returning
rules: {
  '@angular-eslint/prefer-inject': 'error',
  '@angular-eslint/prefer-standalone': 'error',
  '@angular-eslint/prefer-on-push-component-change-detection': 'warn',
}`, d: '<p>Rule names come from <code>angular-eslint</code>; confirm each exists in your installed version.</p>' },
    ],
  },

  pitfalls: [
    { t: 'Skipping majors', symptom: '<code>ng update</code> fails or leaves broken code.', cause: 'Updating from 17 straight to 22.', fix: 'Update one major at a time; read the update guide for each step.' },
    { t: 'Mixing refactor and update', symptom: 'A huge PR nobody can review; hard to find which change broke a test.', cause: 'Manual rewrites combined with mechanical migration.', fix: 'Commit schematic output alone, then follow-up fixes separately.' },
    { t: 'Zoneless without OnPush first', symptom: 'Screens stop updating after removing zone.js.', cause: 'Plain fields changed in timers or callbacks; no notification.', fix: 'Convert to signals / <code>async</code> pipe / <code>markForCheck</code>; adopt OnPush before zoneless.' },
    { t: 'Third-party library blocks the update', symptom: 'Peer dependency conflicts.', cause: 'A library lags behind Angular.', fix: 'Check compatibility before the update; replace or fork unmaintained libraries; use <code>--force</code> only as a last resort and test thoroughly.' },
    { t: 'Control-flow migration with weak tracking', symptom: 'List items lose state or rerender unnecessarily.', cause: 'The schematic used <code>$index</code> as <code>track</code>.', fix: 'Use a stable id: <code>track item.id</code>.' },
    { t: 'Hybrid app that never finishes', symptom: 'AngularJS and Angular coexist for years; bundle keeps growing.', cause: 'No schedule or feature freeze for AngularJS.', fix: 'Freeze new features in AngularJS, set milestones per route, track the remaining legacy percentage.' },
    { t: 'Strangler without shared auth', symptom: 'Users are asked to sign in again when moving between old and new pages.', cause: 'Different session mechanisms.', fix: 'Share a cookie/SSO session across both apps before moving the first route.' },
    { t: 'Deleting the legacy too early', symptom: 'A regression after cutover with no way back.', cause: 'Old code removed immediately.', fix: 'Keep the old route behind a flag for a release or two; remove after stable metrics.' },
  ],
  checklist: [
    'Update policy agreed (cadence, owner, one major per PR) and automated dependency PRs are enabled.',
    'CI is green and includes build, lint, unit and a few end-to-end flows before starting a migration.',
    'Each schematic runs in its own commit with tests passing; leftovers fixed in a separate commit.',
    'NgModules removed from app code; bootstrap uses <code>bootstrapApplication</code> and <code>app.config.ts</code>.',
    '<code>@for</code> uses stable <code>track</code> expressions; <code>inject()</code> is used consistently.',
    'Components are OnPush; zoneless enabled and zone.js removed once tests pass.',
    'Test runner decision made (Vitest or Jest) and Karma configuration removed.',
    'For AngularJS: strategy chosen (strangler or hybrid), auth shared, roll-back switch in place, remaining-legacy metric tracked.',
    'Lint rules prevent regression to old patterns; style guide and generators updated.',
  ],
  quiz: [
    { q: 'What is the safest way to update across several Angular majors?', a: ['Edit package.json to the latest and fix errors', 'Run <code>ng update</code> one major at a time, each in its own PR', 'Delete node_modules', 'Use <code>--force</code> everywhere'], c: 1, why: 'Migrations are written per major; one step at a time keeps each change reviewable and reversible.' },
    { q: 'Which command converts <code>*ngIf</code> to <code>@if</code> automatically?', a: ['<code>ng update --control-flow</code>', '<code>ng generate @angular/core:control-flow</code>', '<code>ng build --migrate</code>', 'It cannot be automated'], c: 1, why: 'The control-flow schematic rewrites templates; review the generated <code>track</code> expressions.' },
    { q: 'Why switch to OnPush before going zoneless?', a: ['OnPush is faster to compile', 'Both rely on the same notifications; if a component works as OnPush it will likely work zoneless', 'Zoneless requires decorators', 'OnPush removes signals'], c: 1, why: 'Zoneless only checks views when notified (signals, events, markForCheck), which is exactly how OnPush behaves.' },
    { q: 'What happens to a plain component field changed inside <code>setTimeout</code> in a zoneless app?', a: ['It updates normally', 'The view does not refresh unless a signal, markForCheck or similar notifies Angular', 'An error is thrown', 'It refreshes on the next click only because of zone.js'], c: 1, why: 'Without zone.js nothing tells Angular something changed; use signals.' },
    { q: 'What is the strangler pattern?', a: ['Rewriting everything at once', 'Routing URLs to new or old apps and moving routes over until the legacy app is gone', 'Using iframes only', 'A testing technique'], c: 1, why: 'It replaces a legacy system piece by piece behind a router, with rollback at each step.' },
    { q: 'Which tool runs AngularJS and Angular in the same page?', a: ['ng-packagr', '<code>@angular/upgrade/static</code> (ngUpgrade)', 'Angular Elements only', 'Nx'], c: 1, why: 'ngUpgrade provides UpgradeModule, downgradeComponent and related APIs for hybrid apps.' },
    { q: 'How long is a given Angular major supported (roughly)?', a: ['3 months', 'About 18 months (active + long-term)', '5 years', 'Forever'], c: 1, why: 'About 6 months active plus 12 months long-term support; check the official release page for exact dates.' },
  ],
});
