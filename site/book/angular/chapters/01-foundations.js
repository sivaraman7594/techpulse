// Part 1 - Foundations & architecture (ng-big-picture, ng-workspace-cli, ng-typescript)
BOOK.add({
  id: 'ng-big-picture', part: 1, order: 1, icon: '🅰️', minutes: 45,
  title: 'Angular, the big picture',
  tagline: 'A complete platform: components, templates, signals, DI, router, forms, HTTP, a compiler and a CLI that fit together by design.',
  summary: 'Angular is a <b>TypeScript application platform</b> from Google (open source, MIT licence). Where a library such as React only draws UI, Angular ships the <b>whole toolbox</b>: a component model, a template compiler, a reactivity system (signals), dependency injection, a router, forms, an HTTP client, testing utilities, SSR and a CLI. Because the pieces are designed together, large teams get one consistent way to build apps.',
  analogy: 'A UI library is like <b>buying an engine</b>: you still choose the chassis, wheels and dashboard yourself. Angular is <b>a car with a service manual</b>: engine (rendering), steering (router), fuel line (HTTP), dashboard (forms), and a factory (CLI) that builds more of the same model. You trade some freedom for a lot of consistency.',
  points: [
    'Angular is a <b>platform</b>, not just a view library: component model + compiler + DI + router + forms + HttpClient + CLI + testing + SSR, versioned and upgraded together.',
    'Everything you see on screen is a <b>component</b>: a TypeScript class + an HTML template + optional styles. Components form a <b>tree</b>, and each has its own <b>view</b>.',
    '<b>Templates are compiled</b> ahead of time into small JavaScript functions that update the real DOM directly (the "Ivy" engine). There is no virtual DOM.',
    '<b>Signals</b> are the modern reactivity primitive. In current Angular, signals tell the framework exactly which views need refreshing, and <b>zoneless</b> change detection (no zone.js) is the default for new apps.',
    '<b>Dependency injection</b> (<code>inject()</code>) wires services to components through a hierarchy of injectors. It is the backbone of the architecture.',
    '<b>Boot sequence:</b> <code>main.ts</code> → <code>bootstrapApplication</code> → platform injector → environment (root) injector → initializers → create the root component → first change detection → DOM on screen.',
    '<b>Release cadence:</b> a major version about every six months, each supported for a long window. <code>ng update</code> migrates your code; upgrades are routine, not rewrites.',
    '"Modern Angular" (roughly v14 to v22) = standalone components, signals, built-in control flow, <code>inject()</code>, functional guards/interceptors, the esbuild-based builder and zoneless. NgModules and zone.js are <b>legacy you will still meet</b>.',
  ],
  read: [
    { h: 'Platform vs library: what Angular actually includes', p: `
      <p>"Angular" is a set of npm packages that share one version number and are tested together. You install them once and they cover most of what a business web app needs.</p>
      <table><tr><th>Piece</th><th>Package</th><th>Job</th></tr>
      <tr><td>Core</td><td><code>@angular/core</code></td><td>Components, signals, DI, change detection, lifecycle hooks, the runtime for compiled templates.</td></tr>
      <tr><td>Common</td><td><code>@angular/common</code></td><td>Pipes (<code>date</code>, <code>currency</code>...), <code>NgOptimizedImage</code>, <code>HttpClient</code> (in <code>/http</code>), location services.</td></tr>
      <tr><td>Compiler</td><td><code>@angular/compiler</code> + <code>compiler-cli</code></td><td>Turns templates and decorators into JavaScript at build time (AOT). In JIT mode it runs in the browser.</td></tr>
      <tr><td>Platform</td><td><code>@angular/platform-browser</code> (+ <code>platform-server</code>)</td><td>Creates the app, talks to the DOM, <code>bootstrapApplication</code>, hydration, SSR.</td></tr>
      <tr><td>Router</td><td><code>@angular/router</code></td><td>URL ↔ component mapping, guards, resolvers, lazy loading.</td></tr>
      <tr><td>Forms</td><td><code>@angular/forms</code></td><td>Template-driven forms, reactive forms and (newer) signal-based forms in <code>/signals</code>.</td></tr>
      <tr><td>CLI</td><td><code>@angular/cli</code></td><td>The <code>ng</code> command: create, serve, build, test, generate, update.</td></tr>
      <tr><td>Extras</td><td><code>@angular/cdk</code>, <code>@angular/material</code>, <code>@angular/ssr</code>, <code>@angular/service-worker</code></td><td>Behaviour primitives, UI components, SSR helpers, PWA support.</td></tr></table>
      <p>Because Angular ships answers for routing, forms, HTTP and testing, two Angular apps written by different teams look alike. That is the main reason enterprises choose it. The cost is a larger learning surface than a "just render UI" library.</p>` },
    { h: 'The building blocks and how they fit', p: `
      <ul>
        <li><b>Component</b> – a class decorated with <code>@Component</code>. It owns a <i>template</i> (HTML with bindings), <i>styles</i> and <i>state</i> (usually signals).</li>
        <li><b>Template</b> – HTML plus <code>{{ expression }}</code>, <code>[property]="value"</code>, <code>(event)="handler()"</code>, and built-in control flow <code>@if</code>, <code>@for</code>, <code>@switch</code>, <code>@defer</code>.</li>
        <li><b>Signal</b> – a reactive value: <code>count = signal(0)</code>, read with <code>count()</code>, change with <code>set</code>/<code>update</code>. <code>computed()</code> derives values; <code>effect()</code> runs side effects.</li>
        <li><b>Service</b> – a plain class registered with the injector (<code>@Injectable({ providedIn: 'root' })</code>). Holds shared state and talks to APIs.</li>
        <li><b>Dependency injection</b> – a component asks for what it needs with <code>inject(OrderService)</code>; Angular finds or creates the instance.</li>
        <li><b>Router</b> – maps URLs to components, runs guards, lazy-loads code.</li>
        <li><b>Forms</b> – models for user input with validation.</li>
        <li><b>HttpClient</b> – typed HTTP with interceptors.</li>
      </ul>
      <pre><code>import { Component, signal, computed, inject } from '@angular/core';
import { OrderService } from './order.service';

@Component({
  selector: 'app-order-summary',
  template: \`
    &lt;h2&gt;{{ title() }}&lt;/h2&gt;
    @for (line of lines(); track line.sku) {
      &lt;p&gt;{{ line.sku }} x {{ line.qty }}&lt;/p&gt;
    }
    &lt;button (click)="addOne()"&gt;Add&lt;/button&gt;
  \`,
})
export class OrderSummary {
  private orders = inject(OrderService);      // DI
  lines = this.orders.lines;                  // a signal owned by the service
  title = computed(() =&gt; 'Order (' + this.lines().length + ' lines)');
  addOne() { this.orders.add('SKU-1'); }
}</code></pre>
      <p>Read it top to bottom: DI gives the component a service, a signal holds state, <code>computed</code> derives the title, the template reads signals, and the click handler changes the state. Angular then updates only what changed.</p>` },
    { h: 'How a running app is organised', p: `
      <p>Look at the <b>Live diagram</b> tab. At runtime an Angular app is three trees working together:</p>
      <ol>
        <li><b>The component/view tree</b> – every component instance owns a view (an <code>LView</code> in Angular's internals). Change detection walks this tree.</li>
        <li><b>The injector tree</b> – element injectors (one per component/directive host in the DOM), environment injectors (root, route-level, lazy), and above them the platform injector. <code>inject()</code> walks <i>up</i> this tree.</li>
        <li><b>The reactive graph</b> – signals, <code>computed</code> values and effects, linked by "who read whom". A signal write marks only its consumers dirty.</li>
      </ol>
      <p>Around them sit the <b>scheduler</b> (decides <i>when</i> to refresh views), the <b>renderer</b> (talks to the DOM), the <b>router</b> (creates and destroys parts of the component tree as the URL changes) and <b>HttpClient</b> with its interceptor chain.</p>
      <p>A typical event: the user clicks → a listener compiled from your template runs your handler → you set a signal → the signal marks the views that read it → the scheduler schedules a change-detection pass → Angular re-executes the update part of those templates → only the changed DOM nodes are touched.</p>` },
    { h: 'Boot sequence in depth', p: `
      <p>What happens between <code>ng serve</code> opening the page and the first pixel? This is the actual order in Angular's source:</p>
      <pre><code>// main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig).catch(err =&gt; console.error(err));</code></pre>
      <ol>
        <li><b>Platform creation.</b> <code>bootstrapApplication</code> creates (or reuses) a <b>platform injector</b>: services shared by every app on the page (the platform itself, the global error listener plumbing). For the browser this is <code>platformBrowser</code>.</li>
        <li><b>Environment injector.</b> A new <b>environment (root) injector</b> is built from the browser providers + zoneless change detection (the default in current versions) + your <code>appConfig.providers</code> (router, HttpClient, interceptors, your own tokens). Its parent is the platform injector.</li>
        <li><b>Environment initializers</b> run (<code>provideEnvironmentInitializer</code>), then the <b>app initializers</b> (<code>provideAppInitializer</code>, formerly the <code>APP_INITIALIZER</code> token). Async initializers (load config, fetch the user) <b>block bootstrap</b> until their promises/observables finish.</li>
        <li><b>Root component creation.</b> Angular looks up the <code>ɵcmp</code> definition the compiler generated for <code>App</code>, finds the host element matching its <code>selector</code> (<code>&lt;app-root&gt;</code> in <code>index.html</code>), creates the component instance (running its constructor and field initialisers inside an injection context) and its <b>root view</b>.</li>
        <li><b>First change detection.</b> The root view is attached to <code>ApplicationRef</code> and <code>tick()</code> runs: template <i>creation mode</i> builds DOM nodes, then <i>update mode</i> evaluates bindings. Lifecycle hooks (<code>ngOnInit</code>...) fire at their points.</li>
        <li><b>Render + after-render hooks.</b> The DOM is attached; <code>afterNextRender</code> callbacks run; the router performs its initial navigation and activates the first route component (which creates more views). <code>APP_BOOTSTRAP_LISTENER</code>s are notified.</li>
      </ol>
      <p class="note">Because async app initializers block step 4, a slow "load config" call delays the <b>first paint</b>. Keep initializers short, or render a shell and load the rest later.</p>` },
    { h: 'Angular vs React vs Vue: the real differences', p: `
      <table><tr><th></th><th>Angular</th><th>React</th><th>Vue</th></tr>
      <tr><td>Nature</td><td>Full platform (batteries included)</td><td>UI library; you assemble the rest</td><td>Progressive framework; core + official router/state</td></tr>
      <tr><td>Language</td><td>TypeScript first</td><td>JS or TS with JSX</td><td>JS or TS with SFC templates</td></tr>
      <tr><td>Templates</td><td>HTML templates compiled to instructions</td><td>JSX (JavaScript describes UI)</td><td>HTML-like templates compiled to render functions</td></tr>
      <tr><td>Update model</td><td>Compiled instructions mutate the real DOM; signals + change detection decide what to re-run</td><td>Re-render a function, diff a virtual DOM</td><td>Fine-grained reactivity + virtual DOM</td></tr>
      <tr><td>State</td><td>Signals (built in), services via DI; RxJS for streams</td><td>Hooks, then external libraries</td><td>refs/reactive, Pinia</td></tr>
      <tr><td>Dependency injection</td><td>First-class, hierarchical</td><td>Context (manual)</td><td>provide/inject</td></tr>
      <tr><td>Routing, forms, HTTP</td><td>Official, in the box</td><td>Third-party / frameworks</td><td>Official router; others third-party</td></tr>
      <tr><td>Best fit</td><td>Large, long-lived, multi-team business apps</td><td>Flexible products, huge ecosystem</td><td>Teams wanting gentle learning curve</td></tr></table>
      <p>None is "best". Pick Angular when <b>consistency, structure and long-term upgrade paths</b> matter more than assembling your own stack. Note that signals brought Angular's reactivity much closer to Vue and Solid-style fine-grained updates than to React's re-render model.</p>` },
    { h: 'Releases, versioning and long-term support', p: `
      <ul>
        <li><b>Semantic versioning:</b> major (breaking, with migrations), minor (features, every few weeks), patch (fixes).</li>
        <li><b>Cadence:</b> a new major roughly <b>every six months</b>. Each major is actively supported for about six months, then in long-term support for about twelve more (so roughly 18 months of security fixes). Check <code>angular.dev/reference/releases</code> for the exact schedule.</li>
        <li><b>Upgrade tool:</b> <code>ng update @angular/core @angular/cli</code> runs <b>schematics</b> that rewrite your code for breaking changes. Upgrade one major at a time; do not skip.</li>
        <li><b>Feature maturity labels:</b> APIs move through <i>experimental → developer preview → stable</i>. Only stable APIs follow the semver deprecation policy. Always check the label before depending on a newer API (for example signal forms or <code>resource</code> in the version you use).</li>
        <li><b>Rule of thumb:</b> stay within one or two majors of the latest; the longer you wait, the bigger each jump.</li>
      </ul>` },
    { h: 'Modern Angular (v14 to v22) vs legacy', p: `
      <p>Angular changed a lot. Tutorials older than about 2023 teach a style you will now treat as legacy. The broad timeline (dates and exact stability labels: confirm on angular.dev):</p>
      <table><tr><th>Era</th><th>What arrived</th></tr>
      <tr><td>v14–v15</td><td>Standalone components (preview, then stable), <code>inject()</code> in more places, functional router guards, directive composition API.</td></tr>
      <tr><td>v16–v17</td><td>Signals (preview), required inputs, new <b>control flow</b> (<code>@if/@for/@switch</code>), <code>@defer</code>, the esbuild/Vite application builder, SSR built in.</td></tr>
      <tr><td>v18–v19</td><td>Zoneless experiments, standalone becomes the default (no <code>standalone: true</code> needed), <code>linkedSignal</code>/<code>resource</code> experiments, incremental hydration preview.</td></tr>
      <tr><td>v20–v21</td><td>Core signal APIs stable, new file-name style (<code>app.ts</code>), zoneless the default for new apps, Vitest as default unit-test runner, signal forms introduced.</td></tr>
      <tr><td>v22</td><td>Continued maturation; components default to the <b>OnPush</b> behaviour and the old default strategy is spelled <code>ChangeDetectionStrategy.Eager</code> (verify in your version's migration notes).</td></tr></table>
      <table><tr><th>Legacy you will meet</th><th>Modern replacement</th></tr>
      <tr><td>NgModules (<code>@NgModule</code>)</td><td>Standalone components + <code>app.config.ts</code></td></tr>
      <tr><td><code>*ngIf</code>, <code>*ngFor</code></td><td><code>@if</code>, <code>@for (... ; track ...)</code></td></tr>
      <tr><td>zone.js</td><td>Zoneless + signals</td></tr>
      <tr><td>Constructor injection</td><td><code>inject()</code></td></tr>
      <tr><td>Class-based guards/interceptors</td><td>Functional guards and interceptors</td></tr>
      <tr><td><code>@Input()</code>/<code>@Output()</code> decorators</td><td><code>input()</code>/<code>output()</code>/<code>model()</code></td></tr>
      <tr><td>Karma + Jasmine, Protractor</td><td>Vitest (or Jest) + Playwright/Cypress</td></tr></table>
      <p class="note">Both styles still compile. New code should use the modern column; old code is migrated gradually with <code>ng update</code> schematics (see the <b>migration</b> chapter later in the book).</p>` },
  ],
  terms: [
    ['Platform', 'The outermost Angular context for a page. It holds services shared by all apps on the page. Created by <code>platformBrowser</code> during bootstrap.'],
    ['Component', 'A class with <code>@Component</code> metadata: selector, template, styles. The unit of UI in Angular.'],
    ['Template', 'The HTML of a component with bindings and control flow. Compiled to JavaScript instructions at build time.'],
    ['Signal', 'A reactive value read by calling it (<code>count()</code>). Angular tracks which views and computations read it.'],
    ['Dependency injection (DI)', 'A pattern where a class asks for what it needs (<code>inject(Service)</code>) and the framework supplies it from a hierarchy of injectors.'],
    ['Injector', 'A lookup table from tokens to instances. Angular has element, environment and platform injectors forming a tree.'],
    ['Standalone component', 'A component that lists its own template dependencies in <code>imports</code> and needs no NgModule. The default in modern Angular.'],
    ['NgModule', 'The older packaging unit that declared components and providers. Still supported, no longer needed.'],
    ['Change detection', 'The process of checking which bindings changed and updating the DOM accordingly.'],
    ['Zone.js', 'A library that patches async browser APIs so Angular knew "something might have changed". Optional since zoneless change detection.'],
    ['Ivy', 'The name of Angular\'s current compiler and rendering engine (default since v9). Generates small instruction-based template functions.'],
    ['AOT / JIT', 'Ahead-of-time compilation at build time (the default) vs just-in-time compilation in the browser (used for tests and playgrounds).'],
    ['ApplicationRef', 'The runtime object that owns the root views and runs <code>tick()</code> (one change-detection pass).'],
    ['Application initializer', 'A function registered with <code>provideAppInitializer</code> that runs before the root component is created; async ones delay bootstrap.'],
    ['Schematic', 'A code generator/transformer used by <code>ng generate</code>, <code>ng add</code> and <code>ng update</code>.'],
    ['Builder', 'A CLI plugin that performs a task (build, serve, test). The default is the esbuild-based <code>application</code> builder.'],
  ],
  links: [
    ['angular.dev: What is Angular?', 'https://angular.dev/overview'],
    ['angular.dev: Essentials', 'https://angular.dev/essentials'],
    ['angular.dev: Releases and support', 'https://angular.dev/reference/releases'],
    ['angular.dev: Roadmap', 'https://angular.dev/roadmap'],
    ['angular.dev: Application bootstrap (app.config)', 'https://angular.dev/guide/di/dependency-injection'],
    ['angular.dev: Update guide', 'https://angular.dev/update-guide'],
  ],

  arch: [
    {
      id: 'app', title: 'Inside a running Angular app', vb: [360, 560],
      desc: 'A user clicks. The compiled <b>listener</b> calls your component, which updates a <b>signal</b> and/or calls <b>HttpClient</b>. Signal writes notify the <b>scheduler</b>, which batches a change-detection pass that updates the <b>DOM</b>. Tap any box for how it works. Try the scenarios: the API going down, slow, or a burst of clicks.',
      normal: 'Normal: clicks update signals (fast path) and sometimes call the API; the scheduler batches the DOM refreshes.',
      labels: { sent: 'events', done: 'rendered', waiting: 'waiting', retry: 'retries', dlq: 'error handler', failed: 'dropped' },
      zones: [{ label: 'Browser', x: 6, y: 6, w: 348, h: 200, tone: 'ext' }, { label: 'Angular runtime', x: 6, y: 214, w: 348, h: 340, tone: 'net' }],
      nodes: [
        { id: 'user', label: 'User', sub: 'click / type', icon: '🖱️', x: 180, y: 40, kind: 'source', rate: 1.2,
          info: { what: 'A real DOM event: click, keypress, input, submit.', how: ['The browser dispatches the event to the element', 'Angular added the listener when the view was created'] } },
        { id: 'listen', label: 'Listener', sub: '(click)="add()"', icon: '👂', x: 180, y: 118, conc: 6, cap: 12,
          info: { what: 'A listener generated from your template (<code>ɵɵlistener</code>). It marks the owning view for check and then calls your handler.', how: ['In templates, <code>(click)="add()"</code> compiles to a listener instruction', 'Marking the view dirty also notifies the scheduler'], see: 'compiler-ivy' } },
        { id: 'comp', label: 'Component', sub: 'handler + state', icon: '🧩', x: 180, y: 262, conc: 6, cap: 10,
          info: { what: 'Your class. The handler writes to signals or calls a service.', how: ['<code>inject()</code> gave it its services', 'Signals hold the state'], see: 'ng-typescript' } },
        { id: 'http', label: 'HttpClient', sub: 'interceptors', icon: '📡', x: 80, y: 342, conc: 3, cap: 3, retries: 2, retryDelay: 1,
          info: { what: 'Typed HTTP. Requests pass through the interceptor chain (auth header, logging, retry) before the browser sends them.', how: ['Returns an Observable, or use <code>httpResource</code>'], breaks: ['Server errors surface as <code>HttpErrorResponse</code>'], see: 'http-client' } },
        { id: 'api', label: 'Backend API', sub: 'REST / JSON', icon: '🌐', x: 80, y: 430, kind: 'ext', conc: 3, cap: 3, maxWait: 5,
          info: { what: 'Your server. It can be slow, fail or throttle.', breaks: ['5xx or timeout: the interceptor retries, then the error handler runs'] } },
        { id: 'sig', label: 'Signals', sub: 'reactive graph', icon: '📶', x: 280, y: 342, conc: 8, cap: 20,
          info: { what: 'Writing a signal marks every consumer (computed values, template bindings, effects) dirty. Nothing else is touched.', how: ['A template reading <code>count()</code> is a consumer of <code>count</code>', 'The view is marked for refresh, and the scheduler is notified'], see: 'signals' } },
        { id: 'sched', label: 'Scheduler', sub: 'batches updates', icon: '⏱️', x: 280, y: 430, queue: true, qmax: 12, conc: 1, cap: 4,
          info: { what: 'Collapses many notifications into one change-detection run, scheduled just before the next frame (a race between <code>requestAnimationFrame</code> and a timeout).', how: ['Many signal writes in one task become one tick', 'Runs <code>ApplicationRef.tick()</code>'], see: 'change-detection' } },
        { id: 'cd', label: 'Change detect', sub: 'refresh dirty views', icon: '🔄', x: 280, y: 498, conc: 2, cap: 5,
          info: { what: 'Walks the view tree and re-runs the <i>update</i> part of the templates of dirty views only.', see: 'change-detection' } },
        { id: 'dom', label: 'DOM', sub: 'what user sees', icon: '🖥️', x: 150, y: 520, kind: 'store', w: 90, h: 36, conc: 8, cap: 30,
          info: { what: 'The real DOM. Angular patches individual text nodes, properties and attributes: no virtual DOM diff.' } },
        { id: 'err', label: 'ErrorHandler', sub: 'logs / reports', icon: '🛑', x: 62, y: 262, kind: 'dlq', queue: true, qmax: 20, w: 84,
          info: { what: 'The application <code>ErrorHandler</code>. Uncaught errors from handlers, effects and failed requests end up here (it logs to the console by default; plug in your reporting service).', see: 'ref-errors' } },
      ],
      links: [
        { from: 'user', to: 'listen', label: 'event' },
        { from: 'listen', to: 'comp' },
        { from: 'comp', to: 'sig', label: 'set()', w: 3, via: [[280, 262]] },
        { from: 'comp', to: 'http', label: 'GET', w: 1 },
        { from: 'http', to: 'api', sync: true, label: 'request' },
        { from: 'api', to: 'sig', label: 'response', via: [[190, 386]] },
        { from: 'http', to: 'err', fail: true, label: 'error' },
        { from: 'sig', to: 'sched', label: 'notify' },
        { from: 'sched', to: 'cd', label: 'tick' },
        { from: 'cd', to: 'dom', label: 'patch' },
      ],
      scenarios: [
        { id: 'apidown', label: 'API down', down: ['api'], desc: '<b>The backend is unreachable.</b> HttpClient retries (via an interceptor) and finally the failure goes to the <b>ErrorHandler</b>. The signal path keeps working: local interactions stay responsive.' },
        { id: 'slowapi', label: 'API slow', slow: { api: 0.05 }, load: 2, desc: '<b>The API is very slow.</b> Requests occupy HttpClient\'s limited slots for a long time (fewer complete) while the rest of the UI stays smooth. Show loading states with signals; cancel obsolete requests.' },
        { id: 'burst', label: 'Burst of events ×4', load: 4, slow: { cd: 0.5 }, desc: '<b>Many events, slower rendering.</b> The scheduler box fills: notifications wait and are <b>coalesced</b> into fewer passes. If a pass is expensive, use OnPush/signals so each pass touches less.' },
      ],
    },
    {
      id: 'boot', title: 'Boot sequence', vb: [360, 560],
      desc: 'From <code>main.ts</code> to the first rendered frame. Each box is a real step inside <code>bootstrapApplication</code>. Use the scenarios to see how a slow or failing <b>app initializer</b> delays the first paint.',
      normal: 'Normal: every step is quick and the first render appears.',
      labels: { sent: 'boots', done: 'rendered', waiting: 'waiting', retry: 'retries', dlq: 'boot error', failed: 'dropped' },
      zones: [{ label: 'Browser downloads JS', x: 6, y: 6, w: 348, h: 76, tone: 'ext' }],
      nodes: [
        { id: 'main', label: 'main.ts', sub: 'bootstrapApplication', icon: '📄', x: 180, y: 44, kind: 'source', rate: 0.8, w: 130,
          info: { what: 'The entry file. Calls <code>bootstrapApplication(App, appConfig)</code>.' } },
        { id: 'plat', label: 'Platform', sub: 'platform injector', icon: '🏗️', x: 180, y: 118, conc: 4, cap: 10,
          info: { what: 'A platform injector is created (or reused). It holds services shared by all apps on the page.', how: ['<code>platformBrowser</code>'] } },
        { id: 'env', label: 'Root injector', sub: 'environment inj.', icon: '🗝️', x: 180, y: 190, conc: 4, cap: 10,
          info: { what: 'The environment injector is built from browser providers, change detection, and your <code>appConfig.providers</code> (router, HttpClient...).', see: 'di' } },
        { id: 'init', label: 'App initializers', sub: 'provideAppInitializer', icon: '⚙️', x: 180, y: 262, conc: 2, cap: 4, retries: 1, retryDelay: 1, w: 120,
          info: { what: 'Environment initializers then app initializers run. Async ones must finish before the root component is created.', how: ['Return a Promise/Observable to block'], breaks: ['A slow initializer delays first paint', 'A failing one aborts bootstrap'] } },
        { id: 'cfg', label: 'Config API', sub: 'optional fetch', icon: '🌐', x: 295, y: 262, kind: 'ext', conc: 2, cap: 2, maxWait: 4, w: 96,
          info: { what: 'An optional remote call made by an initializer (load runtime config, current user).', breaks: ['Down or slow: bootstrap waits or fails'] } },
        { id: 'root', label: 'Root component', sub: 'create + view', icon: '🧩', x: 180, y: 340, conc: 3, cap: 8,
          info: { what: 'Angular reads the compiled definition (<code>ɵcmp</code>), finds <code>&lt;app-root&gt;</code>, runs the constructor in an injection context and creates the root view.', see: 'compiler-ivy' } },
        { id: 'cd1', label: 'First tick', sub: 'creation + update', icon: '🔄', x: 180, y: 412, conc: 3, cap: 8,
          info: { what: 'The root view is attached to ApplicationRef and <code>tick()</code> runs. Creation mode builds DOM, update mode evaluates bindings; child components are created along the way.', see: 'change-detection' } },
        { id: 'paint', label: 'First paint', sub: 'DOM on screen', icon: '🖥️', x: 180, y: 490, kind: 'store', w: 110, conc: 10, cap: 30,
          info: { what: 'The browser paints. Then <code>afterNextRender</code> callbacks run and the router finishes the initial navigation.' } },
        { id: 'boom', label: 'Boot error', sub: 'ErrorHandler', icon: '🛑', x: 60, y: 262, kind: 'dlq', queue: true, qmax: 10, w: 90,
          info: { what: 'If an initializer rejects, the bootstrap promise rejects. Your <code>.catch()</code> in main.ts is the last line of defence; the page stays blank.' } },
      ],
      links: [
        { from: 'main', to: 'plat' }, { from: 'plat', to: 'env' }, { from: 'env', to: 'init' },
        { from: 'init', to: 'cfg', sync: true, label: 'fetch', at: 0.55 },
        { from: 'init', to: 'root' }, { from: 'root', to: 'cd1' }, { from: 'cd1', to: 'paint' },
        { from: 'init', to: 'boom', fail: true, label: 'rejects' },
      ],
      scenarios: [
        { id: 'slowcfg', label: 'Slow config API', slow: { cfg: 0.1 }, desc: '<b>The config endpoint is slow.</b> The initializer waits, so the whole app waits: first paint is delayed by the slowest initializer. Move non-critical loads out of initializers.' },
        { id: 'cfgdown', label: 'Config API down', down: ['cfg'], desc: '<b>The config endpoint fails.</b> The initializer retries once, then bootstrap fails and the page stays blank (red box). Provide defaults or a graceful error page.' },
        { id: 'reload', label: 'Many tabs ×3', load: 3, desc: '<b>More boots per second</b> (many tabs or a busy device). Steps are cheap, so everything keeps up; the visible limit is the initializer slots.' },
      ],
    },
  ],

  flows: [
    {
      title: 'From click to new pixels', diagram: 'app',
      desc: 'The life of one user interaction in a modern (signals + zoneless) app.',
      steps: [
        { t: 'The browser dispatches the event', links: ['user>listen'], d: '<p>The user taps a button. The browser fires <code>click</code> on that element. Angular attached a listener when the component\'s view was created.</p>' },
        { t: 'The compiled listener runs', nodes: ['listen'], d: '<p>The template <code>(click)="add()"</code> was compiled into a listener instruction. Before calling your code it marks the <b>owning view dirty</b> (so even OnPush components get refreshed after their own events) and notifies the scheduler.</p>' },
        { t: 'Your handler runs', links: ['listen>comp'], d: '<p>Your method runs inside an injection context where possible. It typically calls <code>signal.set()</code>/<code>update()</code> or a service method.</p>' },
        { t: 'A signal changes', links: ['comp>sig'], d: '<p>The signal stores the new value and bumps its version. Every <b>consumer</b> that read it last time (a template binding, a <code>computed</code>) is marked dirty; nothing else is.</p>', tip: 'Fine-grained tracking is why signals make updates cheaper than "check everything".' },
        { t: 'Optional: call the API', links: ['comp>http', 'http>api'], d: '<p>If the handler needs data it calls <code>HttpClient</code>. The request goes through interceptors (auth, retry) and out to the backend. The response will later write another signal.</p>', warn: 'Always handle errors; unhandled ones go to the ErrorHandler.' },
        { t: 'The scheduler is notified', links: ['sig>sched'], d: '<p>Marking a view dirty tells the <b>change detection scheduler</b>. It does not render immediately: it waits (until just before the next frame) so several writes collapse into <b>one</b> pass.</p>' },
        { t: 'Change detection runs', links: ['sched>cd'], d: '<p><code>ApplicationRef.tick()</code> walks the view tree. Dirty views re-run the update half of their template functions; clean branches are skipped.</p>' },
        { t: 'Only changed DOM is touched', links: ['cd>dom'], d: '<p>Each binding compares the new value with the previous one and writes to the DOM only if it differs: one text node, one attribute. The browser paints on the next frame.</p>' },
      ],
    },
    {
      title: 'Bootstrapping an application', diagram: 'boot',
      steps: [
        { t: 'main.ts starts', nodes: ['main'], d: '<p>The browser loads the bundle and executes <code>main.ts</code>. It calls <code>bootstrapApplication(App, appConfig)</code>.</p>' },
        { t: 'Create the platform', links: ['main>plat'], d: '<p>Angular creates (or reuses) the <b>platform injector</b>, shared by every application on the page.</p>' },
        { t: 'Build the environment injector', links: ['plat>env'], d: '<p>A root <b>environment injector</b> is created from the browser defaults + your <code>providers</code>. Services with <code>providedIn: \'root\'</code> will live here.</p>' },
        { t: 'Run initializers', links: ['env>init'], d: '<p><code>provideEnvironmentInitializer</code> and <code>provideAppInitializer</code> functions run in an injection context. Anything async is awaited before continuing.</p>', warn: 'Slow initializers delay the first paint.' },
        { t: 'Optional config fetch', links: ['init>cfg'], d: '<p>A common use: fetch runtime configuration so one build can run in many environments.</p>' },
        { t: 'Create the root component', links: ['init>root'], d: '<p>Angular instantiates <code>App</code> (<code>ɵcmp</code> def, constructor, field initialisers) against the <code>&lt;app-root&gt;</code> element and creates its root view.</p>' },
        { t: 'First change detection', links: ['root>cd1'], d: '<p>The root view is attached to <code>ApplicationRef</code>; <code>tick()</code> builds the DOM (creation mode) and evaluates bindings (update mode). Child components are created as their selectors are met.</p>' },
        { t: 'First paint', links: ['cd1>paint'], d: '<p>The page appears. Afterwards <code>afterNextRender</code> hooks run and the router completes its initial navigation, activating the first route component.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Which front-end foundation fits your project? The honest answer depends on team size, lifetime and how much structure you want built in.',
    cols: ['', 'Angular', 'React (+ framework)', 'Vue', 'Server-rendered + sprinkles'],
    rows: [
      ['What you get', 'Full platform with official router, forms, HTTP, DI, testing, CLI', 'Rendering library; routing, data and build come from a framework or libraries', 'Core + official router and store', 'HTML from the server, a little JS where needed'],
      ['Learning curve', 'Steeper (TypeScript, DI, templates, RxJS, signals)', 'Moderate, but many choices', 'Gentle', 'Lowest'],
      ['Consistency across teams', 'Very high', 'Depends on conventions you set', 'High', 'High'],
      ['Long-lived enterprise apps', 'Strong: opinionated structure, scheduled upgrades with migrations', 'Strong ecosystem, structure is DIY', 'Good', 'Good for content sites'],
      ['Highly interactive apps', 'Excellent', 'Excellent', 'Excellent', 'Limited'],
      ['Risk', 'More concepts up front; bigger baseline bundle', 'Choice fatigue, version churn in libs', 'Smaller enterprise ecosystem', 'Hard to build rich UIs'],
    ],
    best: [
      { name: 'Angular', when: 'A large or long-lived business app (dealer portal, admin dashboards, back-office tools) built by several teams that benefit from one set of conventions, strong typing and scheduled upgrades.' },
      { name: 'React + framework', when: 'You want maximum flexibility, an existing React skill base or a React-only ecosystem library.' },
      { name: 'Vue', when: 'A small team that wants a gentle learning curve and quick results.' },
      { name: 'Server-rendered + sprinkles', when: 'Content sites and simple forms where a full SPA is overkill.' },
    ],
  },
  decide: {
    title: 'Should this project use Angular?', start: 'q1',
    nodes: {
      q1: { q: 'Is it mostly a content website with little interactivity?', a: [['Yes', 'rServer'], ['No', 'q2']] },
      q2: { q: 'Will several developers or teams work on it for years?', a: [['Yes', 'q3'], ['No, a small team / short project', 'q4']] },
      q3: { q: 'Do you want routing, forms, HTTP, DI and testing to come as one tested set?', a: [['Yes', 'rAngular'], ['No, we prefer choosing each piece', 'rReact']] },
      q4: { q: 'Does the team already know TypeScript and Angular?', a: [['Yes', 'rAngular'], ['No', 'rEither']] },
      rServer: { r: 'Server-rendered pages (+ small JS)', why: 'A SPA adds cost without much benefit for mostly static content. Angular SSR can also work if you need app-like parts later.' },
      rAngular: { r: 'Angular (modern: standalone, signals, zoneless)', why: 'Consistent structure, typed end to end, official solutions for every layer, routine upgrades with <code>ng update</code>.' },
      rReact: { r: 'React with a framework / routing library', why: 'Maximum flexibility if you accept owning the architecture decisions.' },
      rEither: { r: 'Angular or Vue/React: prototype both for a day', why: 'With a small team and no prior skills, learning curve and hiring matter more than features. Angular still pays off if the app will grow.' },
    },
  },

  cost: {
    intro: 'A <b>startup budget</b>: how long does the initial JavaScript take to download and parse on different connections? Use your <code>ng build</code> "initial total" (gzip/brotli size) as the input. Values are rough models: CPU cost depends heavily on the device.',
    measure: { suffix: ' ms', per: ' to load initial JS', unit: 'ms' },
    inputs: [
      { id: 'kb', label: 'Initial JS transfer size (compressed)', min: 50, max: 1500, val: 220, log: true, unit: 'KB' },
      { id: 'cpu', label: 'Parse/execute cost on the device', min: 1, max: 8, val: 3, unit: 'ms per KB' },
    ],
    plans: [
      { name: 'Fast Wi-Fi (about 40 Mbps)', note: 'desktop / office', items: [
        { label: 'Download', unit: 'ms', price: 1, qty: v => v.kb * 8 / 40 },
        { label: 'Parse + execute', unit: 'ms', price: 1, qty: v => v.kb * v.cpu * 0.5 },
      ] },
      { name: '4G (about 9 Mbps)', note: 'typical phone', items: [
        { label: 'Download', unit: 'ms', price: 1, qty: v => v.kb * 8 / 9 },
        { label: 'Parse + execute', unit: 'ms', price: 1, qty: v => v.kb * v.cpu },
      ] },
      { name: 'Slow 3G (about 1.6 Mbps)', note: 'poor coverage, low-end phone', noBest: true, items: [
        { label: 'Download', unit: 'ms', price: 1, qty: v => v.kb * 8 / 1.6 },
        { label: 'Parse + execute', unit: 'ms', price: 1, qty: v => v.kb * v.cpu * 2 },
      ] },
    ],
    tips: [
      'A fresh Angular app\'s initial bundle is typically in the low hundreds of KB compressed; your own code and libraries dominate after that.',
      'Lazy-load routes (<code>loadComponent</code>) and use <code>@defer</code> so the initial bundle stays small.',
      'Set bundle <b>budgets</b> in <code>angular.json</code> so the build warns or fails when the bundle grows.',
      'Dropping zone.js (zoneless) removes a polyfill from the bundle and from the startup path.',
    ],
  },

  build: {
    intro: 'Create a new modern Angular app with the CLI, read its entry files, and add a boot-time initializer so you can see the sequence yourself.',
    arch: 'A standalone, zoneless app that logs the boot order: initializer → root component constructor → first render.',
    verify: ['Open the browser console: logs appear in the order described in the Read tab.', '<code>ng build</code> prints an "initial total" size you can compare with the Budget tab.'],
    steps: [
      { t: 'Install the CLI and create the app', d: '<p>Node.js LTS is required. Accept the defaults, or choose them with flags.</p>', shell: 'npm install -g @angular/cli\nng new shop --style=css --ssr=false\ncd shop\nng serve' },
      { t: 'Read main.ts and app.config.ts', d: '<p>These two files are the whole "boot" story. Providers you add to <code>app.config.ts</code> go into the environment injector.</p>', code: '// src/main.ts\nimport { bootstrapApplication } from \'@angular/platform-browser\';\nimport { appConfig } from \'./app/app.config\';\nimport { App } from \'./app/app\';\n\nbootstrapApplication(App, appConfig).catch(err => console.error(err));\n\n// src/app/app.config.ts\nimport { ApplicationConfig, provideBrowserGlobalErrorListeners } from \'@angular/core\';\nimport { provideRouter } from \'@angular/router\';\nimport { routes } from \'./app.routes\';\n\nexport const appConfig: ApplicationConfig = {\n  providers: [provideBrowserGlobalErrorListeners(), provideRouter(routes)],\n};' },
      { t: 'Add an app initializer', d: '<p>Return a promise to block bootstrap, or return nothing for a synchronous step.</p>', code: '// src/app/app.config.ts (add to providers)\nimport { provideAppInitializer, inject } from \'@angular/core\';\n\nprovideAppInitializer(() => {\n  console.log(\'1. app initializer runs (before root component)\');\n  return new Promise<void>(resolve => setTimeout(resolve, 300)); // simulate loading config\n}),' },
      { t: 'Log the component side', d: '<p>The constructor runs when the root component is created; <code>afterNextRender</code> runs after the first DOM is ready.</p>', code: '// src/app/app.ts\nimport { Component, afterNextRender } from \'@angular/core\';\n\n@Component({ selector: \'app-root\', template: \'<h1>Shop</h1>\' })\nexport class App {\n  constructor() {\n    console.log(\'2. App constructor\');\n    afterNextRender(() => console.log(\'3. first render finished\'));\n  }\n}' },
      { t: 'Build and check the size', d: '<p>The build prints each chunk and the initial total.</p>', shell: 'ng build\n# look for "Initial total" in the output' },
    ],
  },

  pitfalls: [
    { t: 'Following an old tutorial', symptom: 'Code with <code>@NgModule</code>, <code>*ngIf</code> and constructor injection does not match what the CLI generates.', cause: 'Angular changed a lot since about 2022; older material teaches the legacy style.', fix: 'Prefer angular.dev and sources from the last two years. Legacy code still runs; use the modern forms for new code.' },
    { t: 'Heavy work in app initializers', symptom: 'Blank page for seconds before anything shows.', cause: 'Async initializers block creation of the root component.', fix: 'Load only what is needed to start. Render a shell and fetch the rest after bootstrap (resolvers, <code>resource</code>, <code>@defer</code>).' },
    { t: 'No catch on bootstrap', symptom: 'Blank page and an unhandled promise error in the console only.', cause: 'A failing provider or initializer rejects the bootstrap promise.', fix: 'Keep the <code>.catch</code> in <code>main.ts</code> and show a minimal static error message in <code>index.html</code>.' },
    { t: 'Skipping major versions when upgrading', symptom: '<code>ng update</code> refuses or the app breaks in many places.', cause: 'Migrations are written for one major at a time.', fix: 'Upgrade one major at a time, commit after each, run tests and the build in between.' },
    { t: 'Assuming Angular re-renders everything', symptom: 'Over-optimising or fearing "digest cycles" from AngularJS.', cause: 'Mixing up AngularJS (v1) with Angular (v2+). Current Angular updates specific bindings with compiled instructions and signals.', fix: 'Learn the change-detection chapter; use signals and OnPush-style components.' },
    { t: 'Putting everything in the root module/config', symptom: 'A huge <code>app.config.ts</code> and slow first load.', cause: 'Every provider and import is in the initial bundle.', fix: 'Provide features per route (<code>providers</code> on a route) and lazy load feature areas.' },
  ],
  checklist: [
    'New projects use <b>standalone</b> components, signals and the <b>application</b> builder (the CLI defaults).',
    'Providers live in <code>app.config.ts</code>; feature providers are scoped to routes.',
    'App initializers are short and have an error path.',
    'The team follows one style guide (file names, folder layout) and ESLint (<code>angular-eslint</code>).',
    'Bundle <b>budgets</b> are set in <code>angular.json</code>.',
    'You know your Angular major version, its support window and the next upgrade date.',
    'Experimental/preview APIs are used knowingly, and noted in the code base.',
    'There is a plan for legacy patterns (NgModules, zone.js, <code>*ngIf</code>): migrate gradually with schematics.',
  ],
  quiz: [
    { q: 'Which statement best describes Angular?', a: ['A small library that only renders views', 'A TypeScript platform with components, DI, router, forms, HTTP and a CLI', 'A CSS framework', 'A state-management library'], c: 1, why: 'Angular is a full application platform; the pieces are designed and versioned together.' },
    { q: 'In the boot sequence, what runs before the root component is created?', a: ['The first change detection', 'Environment and app initializers', 'The router\'s first navigation', 'afterNextRender callbacks'], c: 1, why: 'Initializers run first; async ones delay bootstrap. First change detection and afterNextRender come after the component exists.' },
    { q: 'How does current Angular update the DOM?', a: ['It diffs a virtual DOM tree', 'It re-renders the whole page', 'Compiled template instructions update only the bindings that changed', 'It uses innerHTML for every update'], c: 2, why: 'Ivy compiles templates into instructions that patch individual DOM nodes.' },
    { q: 'What is the role of <code>inject()</code>?', a: ['Injects CSS into the page', 'Asks the injector hierarchy for an instance of a token', 'Creates a new component', 'Starts change detection'], c: 1, why: '<code>inject(Token)</code> looks the token up in the current injector chain (element, environment, platform).' },
    { q: 'About how often does Angular ship a new major version?', a: ['Every month', 'About every six months', 'Every three years', 'Only when Google decides, with no schedule'], c: 1, why: 'Majors come roughly twice a year, with a published support window.' },
    { q: 'Which of these is "legacy you will meet" rather than the modern default?', a: ['Signals', '@if / @for', 'NgModules and *ngIf', 'inject()'], c: 2, why: 'NgModules and structural directives like *ngIf still work but have modern replacements.' },
    { q: 'You see a blank page and a rejected bootstrap promise. A likely cause is…', a: ['A CSS error', 'An app initializer or provider threw / rejected', 'Too many components', 'Signals are disabled'], c: 1, why: 'Initializer failures reject the bootstrap promise, so the root component is never created.' },
  ],

  playground: [
    {
      title: 'Watch the boot order',
      desc: 'An app initializer, a root-scoped service, the component and an <code>afterNextRender</code> callback each log a line. Open the Console and compare the order with the boot sequence in the Read tab.',
      try: ['Change the initializer to return a Promise that resolves after 500 ms: the component constructor now waits.', 'Move the service injection so it is created lazily (only when used): when does its log line appear?', 'Add a second initializer and watch both run before the component.'],
      code: `import { Component, Injectable, inject, provideAppInitializer, afterNextRender, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
class Clock {
  readonly started = Date.now();
  constructor() { console.log('2. Clock service created (root injector, on first inject)'); }
}

const appProviders = [
  provideAppInitializer(() => {
    console.log('1. app initializer runs before the root component');
    return new Promise<void>(resolve => setTimeout(resolve, 150));
  }),
];

@Component({
  selector: 'app-root',
  template: \`<h3>Boot order</h3><p>Open the Console. Rendered at tick {{ tick() }}.</p>\`,
})
export class App {
  private clock = inject(Clock);
  tick = signal(0);
  constructor() {
    console.log('3. App constructor (root view being created)');
    afterNextRender(() => { console.log('4. afterNextRender: first DOM is ready'); this.tick.set(1); });
  }
  ngOnInit() { console.log('3b. ngOnInit'); }
}`,
    },
    {
      title: 'The building blocks together',
      desc: 'A tiny shop screen using a service (DI), signals, <code>computed</code>, a child component with <code>input()</code> / <code>output()</code>, and built-in control flow.',
      try: ['Add a "remove" button using the child output to remove an item from the service.', 'Add a <code>computed</code> total with a different price per item.', 'Wrap the list in <code>@if (items().length)</code> with an <code>@else</code> branch.'],
      code: `import { Component, Injectable, inject, input, output, signal, computed } from '@angular/core';

@Injectable({ providedIn: 'root' })
class Cart {
  readonly items = signal([{ sku: 'Pen', price: 3 }, { sku: 'Book', price: 12 }]);
  readonly total = computed(() => this.items().reduce((s, i) => s + i.price, 0));
  add(sku: string, price: number) { this.items.update(l => [...l, { sku, price }]); }
  remove(sku: string) { this.items.update(l => l.filter(i => i.sku !== sku)); }
}

@Component({
  selector: 'cart-line',
  template: \`<li>{{ sku() }} - {{ price() }} <button (click)="removed.emit(sku())">remove</button></li>\`,
})
class CartLine {
  sku = input.required<string>();
  price = input(0);
  removed = output<string>();
}

@Component({
  selector: 'app-root',
  imports: [CartLine],
  template: \`
    <h3>Cart ({{ cart.items().length }})</h3>
    <ul>@for (i of cart.items(); track i.sku) { <cart-line [sku]="i.sku" [price]="i.price" (removed)="cart.remove($event)" /> }
      @empty { <li>Empty</li> }</ul>
    <p>Total: {{ cart.total() }}</p>
    <button (click)="cart.add('Mug', 8)">Add mug</button>
  \`,
})
export class App { cart = inject(Cart); }`,
    },
  ],
});

BOOK.add({
  id: 'ng-workspace-cli', part: 1, order: 2, icon: '🧰', minutes: 40,
  title: 'Workspace, CLI & project anatomy',
  tagline: 'What <code>ng new</code> creates, what every file does, how the build pipeline works, and how to keep a project tidy.',
  summary: 'The <b>Angular CLI</b> (<code>ng</code>) creates projects, serves them with a fast dev server, builds for production, runs tests, generates code and upgrades your app. A <b>workspace</b> is the folder with <code>angular.json</code>; it holds one or many <b>projects</b> (apps or libraries). Knowing the anatomy turns the CLI from magic into a tool you control.',
  analogy: 'The CLI is a <b>site foreman</b> with a toolbox. <code>angular.json</code> is the building plan, <b>builders</b> are the crews (one lays the foundation = build, one hosts the viewing = serve), and <b>schematics</b> are prefab parts the foreman can drop in or retrofit (generate, add, update).',
  points: [
    '<code>ng new</code> creates a workspace with one app. Sensible defaults: standalone components, signals-ready, zoneless, the <b>application builder</b>, a test runner and strict TypeScript.',
    'The key files are <code>src/main.ts</code> (boot), <code>app.config.ts</code> (providers), <code>app.routes.ts</code> (routes), <code>app.ts</code> (root component), <code>angular.json</code> (build plan) and <code>tsconfig*.json</code>.',
    'The <b>application builder</b> uses <b>esbuild</b> for bundling and a <b>Vite</b>-based dev server: very fast rebuilds, HMR for styles/templates, SSR support.',
    '<b>Schematics</b> generate and transform code: <code>ng generate</code> (new files), <code>ng add</code> (install + configure a library), <code>ng update</code> (migrate your code).',
    'File names follow the current style guide: kebab-case, one concept per file, tests next to the code (<code>*.spec.ts</code>). Newer CLIs do not add a <code>.component</code> suffix by default.',
    'Environment-specific settings: use build configurations (<code>fileReplacements</code>) or, better, <b>runtime config</b> loaded at startup, so one build runs everywhere.',
    'Project shapes: standalone app (the default), legacy NgModule app, or a multi-project workspace / monorepo.',
  ],
  read: [
    { h: 'ng new: the options that matter', p: `
      <pre><code>ng new shop                       # interactive prompts
ng new shop --style=scss --routing --ssr=false
ng new shop --skip-tests --inline-template --inline-style   # tiny components
ng new --create-application=false workspace   # empty workspace, add apps later
ng new shop --package-manager=pnpm --skip-git</code></pre>
      <table><tr><th>Option</th><th>Meaning</th></tr>
      <tr><td><code>--style</code></td><td>css, scss, sass or less. CSS is fine; SCSS if you want variables/mixins.</td></tr>
      <tr><td><code>--routing</code></td><td>Create <code>app.routes.ts</code> and <code>provideRouter</code>.</td></tr>
      <tr><td><code>--ssr</code></td><td>Add server-side rendering (<code>@angular/ssr</code>, a server entry, and hydration). See the SSR part of the book.</td></tr>
      <tr><td><code>--zoneless</code></td><td>Available in recent CLIs; modern versions already default to zoneless. Check <code>ng new --help</code> for your version.</td></tr>
      <tr><td><code>--prefix</code></td><td>Selector prefix, default <code>app</code>. Use a team prefix (<code>shop-</code>) for libraries.</td></tr>
      <tr><td><code>--skip-tests</code>, <code>--inline-*</code></td><td>Skip spec files; keep template/styles inside the .ts file.</td></tr>
      <tr><td><code>--package-manager</code></td><td>npm, yarn, pnpm or bun.</td></tr></table>
      <p class="note">Option names and defaults drift between CLI versions. <code>ng new --help</code> and <code>ng generate component --help</code> always show the truth for the version you have installed.</p>` },
    { h: 'Anatomy of a new project', p: `
      <pre><code>shop/
├─ angular.json            # workspace + project config: builders, assets, budgets
├─ package.json            # dependencies and scripts (start, build, test)
├─ tsconfig.json           # base TypeScript + Angular compiler options
├─ tsconfig.app.json       # app compile: which files, "types"
├─ tsconfig.spec.json      # test compile
├─ public/                 # static files copied as-is (favicon, images)
└─ src/
   ├─ index.html           # the single HTML page, contains &lt;app-root&gt;
   ├─ main.ts              # entry: bootstrapApplication(App, appConfig)
   ├─ styles.css           # global styles
   └─ app/
      ├─ app.ts            # root component class
      ├─ app.html          # its template
      ├─ app.css           # its styles
      ├─ app.spec.ts       # its test
      ├─ app.config.ts     # application-wide providers (router, http...)
      └─ app.routes.ts     # route table</code></pre>
      <ul>
        <li><b><code>index.html</code></b> is the only HTML page. The build injects the script and style tags. <code>&lt;app-root&gt;</code> is where the root component renders.</li>
        <li><b><code>main.ts</code></b> boots the app (see the previous chapter). Keep it tiny.</li>
        <li><b><code>app.config.ts</code></b> exports an <code>ApplicationConfig</code> whose <code>providers</code> become the root environment injector: <code>provideRouter</code>, <code>provideHttpClient</code>, <code>provideBrowserGlobalErrorListeners</code>, your own tokens.</li>
        <li><b><code>app.routes.ts</code></b> exports a <code>Routes</code> array.</li>
        <li><b><code>public/</code></b> replaced the old <code>src/assets</code> folder in recent versions (older projects still use <code>assets</code>).</li>
      </ul>` },
    { h: 'angular.json: the build plan', p: `
      <p><code>angular.json</code> describes each <b>project</b> and the <b>targets</b> you can run (<code>ng build</code> runs the <code>build</code> target). Each target names a <b>builder</b> and its options, plus named <b>configurations</b> (production, development).</p>
      <pre><code>{
  "projects": {
    "shop": {
      "architect": {
        "build": {
          "builder": "@angular/build:application",
          "options": {
            "browser": "src/main.ts",
            "tsConfig": "tsconfig.app.json",
            "assets": [{ "glob": "**/*", "input": "public" }],
            "styles": ["src/styles.css"]
          },
          "configurations": {
            "production": {
              "budgets": [
                { "type": "initial", "maximumWarning": "500kB", "maximumError": "1MB" }
              ],
              "outputHashing": "all"
            },
            "development": { "optimization": false, "sourceMap": true }
          },
          "defaultConfiguration": "production"
        },
        "serve": { "builder": "@angular/build:dev-server" },
        "test":  { "builder": "@angular/build:unit-test" }
      }
    }
  }
}</code></pre>
      <p>The builder package names changed over time: older projects use <code>@angular-devkit/build-angular:browser</code> (webpack) or <code>:application</code>; modern ones use <code>@angular/build:application</code>. The test builder depends on your runner (<code>unit-test</code> for Vitest in recent versions, <code>karma</code> for legacy projects). Verify against your generated file.</p>
      <p><b>Budgets</b> are guard rails: the build warns or fails when the initial bundle or a component style grows past a limit.</p>` },
    { h: 'How the application builder works inside', p: `
      <p>Run <code>ng build</code> and this pipeline executes (see the <b>Live diagram</b> tab):</p>
      <ol>
        <li><b>Angular compiler (ngtsc)</b> type-checks your TypeScript <i>and your templates</i>, then transforms decorators into generated static fields (<code>ɵcmp</code>, <code>ɵfac</code>, <code>ɵinj</code>) and compiles each template into a function. Errors here are what you see in the terminal as <code>NG...</code> or <code>TS...</code> messages.</li>
        <li><b>esbuild</b> bundles the result, resolves imports, tree-shakes unused code and splits <b>lazy chunks</b> at each dynamic <code>import()</code> (which is what <code>loadComponent</code> uses). It also minifies and hashes file names.</li>
        <li><b>Output</b> goes to <code>dist/shop/browser</code> (and <code>server</code> when SSR is on). <code>index.html</code> gets the script and preload tags.</li>
      </ol>
      <p>In <code>ng serve</code> a <b>Vite-based dev server</b> sits on top: it serves bundles from memory, rebuilds only what changed on every save, pushes updates to the browser over a WebSocket, and applies <b>hot module replacement</b> to templates and styles so the page keeps its state. A TypeScript or template error appears as an overlay in the browser and as a message in the terminal.</p>
      <p class="note">Before Angular 17 the default builder was webpack-based (<code>browser</code> builder). Existing projects can migrate with <code>ng update</code> (see "Migration" later). The esbuild pipeline is typically much faster for both dev rebuilds and production builds.</p>` },
    { h: 'Schematics: ng generate, add and update', p: `
      <p>A <b>schematic</b> is a small program that reads your project's files and writes changes. It is how the CLI scaffolds and upgrades code.</p>
      <pre><code>ng generate component orders/order-list     # new component in src/app/orders/
ng g service orders/order-api               # alias: g = generate
ng g guard auth --functional                 # functional guard
ng g interceptor auth
ng g pipe money
ng g directive highlight
ng g environments                            # adds src/environments/*
ng add @angular/material                     # install + configure a library
ng update                                    # list what can be updated
ng update @angular/core @angular/cli         # run migration schematics</code></pre>
      <ul>
        <li><b><code>ng generate</code></b> creates files (a component creates <code>.ts</code>, <code>.html</code>, <code>.css</code>, <code>.spec.ts</code>). Add <code>--dry-run</code> to preview without writing.</li>
        <li><b><code>ng add</code></b> installs a package and runs its <i>ng-add</i> schematic (for example adds Material and a theme).</li>
        <li><b><code>ng update</code></b> bumps packages and runs migration schematics that rewrite your code for breaking changes. Commit a clean working tree first.</li>
      </ul>
      <p>Defaults for generation (for example "always inline templates") live in the <code>schematics</code> section of <code>angular.json</code>.</p>` },
    { h: 'File naming and folder structure (current style guide)', p: `
      <p>The official style guide favours <b>simple, consistent names</b>:</p>
      <ul>
        <li><b>kebab-case</b> file names, one main class per file: <code>order-list.ts</code> (class <code>OrderList</code>).</li>
        <li>Template and styles sit beside the component with the same base name: <code>order-list.html</code>, <code>order-list.css</code>, test <code>order-list.spec.ts</code>.</li>
        <li>Recent CLIs generate components, directives and services <b>without</b> the old <code>.component</code>/<code>.service</code> suffix (class names without <code>Component</code> too). Older projects and many teams keep suffixes (<code>order-list.component.ts</code>, class <code>OrderListComponent</code>). Either is valid: pick one rule and enforce it with ESLint.</li>
        <li><b>Organise by feature, not by type</b>: <code>orders/</code> (components, service, routes, tests together), <code>shared/</code> (reusable UI), <code>core/</code> (app-wide singletons like auth).</li>
        <li>A feature folder can export its own route array and be lazy-loaded.</li>
      </ul>
      <pre><code>src/app/
├─ core/            auth.ts, error-handler.ts, interceptors/
├─ shared/          button/, pipes/, directives/
├─ orders/          order-list.ts, order-detail.ts, order-api.ts, orders.routes.ts
└─ app.config.ts, app.routes.ts, app.ts</code></pre>` },
    { h: 'Environments and configuration', p: `
      <p>Apps need different settings per environment (API URL, feature flags). Three approaches:</p>
      <table><tr><th>Approach</th><th>How</th><th>Trade-off</th></tr>
      <tr><td><b>fileReplacements</b></td><td><code>ng g environments</code> creates <code>environment.ts</code> and <code>environment.development.ts</code>; the build swaps files per configuration.</td><td>Simple, but one build per environment, and secrets must never be in it (it is public JavaScript).</td></tr>
      <tr><td><b>Runtime config</b></td><td>Fetch <code>/config.json</code> in an app initializer and expose it via a service or token.</td><td>One build artifact promoted dev → test → prod. Small delay at startup.</td></tr>
      <tr><td><b>Build-time defines</b></td><td>The application builder supports <code>define</code> to replace global identifiers at build time.</td><td>Good for flags; still build-time.</td></tr></table>
      <p class="note">Anything in the browser bundle is public. API <b>URLs</b> and public keys are fine; passwords and private keys never are.</p>` },
    { h: 'Project shapes: standalone, NgModule, workspace', p: `
      <ul>
        <li><b>Standalone app (default):</b> <code>bootstrapApplication(App, appConfig)</code>. Components import what they use. No modules. Best for new code.</li>
        <li><b>NgModule app (legacy):</b> <code>platformBrowserDynamic().bootstrapModule(AppModule)</code>; components are <code>declarations</code> of modules. Still supported; migrate with <code>ng generate @angular/core:standalone</code> (the standalone migration schematic).</li>
        <li><b>Multi-project workspace:</b> several apps and libraries under <code>projects/</code>, sharing one <code>node_modules</code> (<code>ng generate application</code> / <code>library</code>). Good for a small suite.</li>
        <li><b>Monorepo tooling (Nx etc.):</b> adds task caching, "affected" builds and boundaries for larger organisations (see the monorepo chapter).</li>
      </ul>` },
  ],
  terms: [
    ['Workspace', 'A folder with <code>angular.json</code> that holds one or more projects.'],
    ['Project', 'An application or library inside a workspace.'],
    ['angular.json', 'The workspace configuration: projects, targets, builders, options and configurations.'],
    ['Target', 'A named task of a project (build, serve, test, lint) run with <code>ng run</code> or an alias like <code>ng build</code>.'],
    ['Builder', 'The plugin that executes a target. The default for apps is <code>@angular/build:application</code>.'],
    ['Configuration', 'A named set of option overrides for a target, such as production or development.'],
    ['Schematic', 'A code generator or transformer used by <code>ng generate/add/update</code>.'],
    ['esbuild', 'A very fast bundler written in Go; the application builder uses it to bundle, tree-shake and minify.'],
    ['Vite', 'A dev-server tool; Angular\'s dev server uses it to serve from memory and push updates (HMR).'],
    ['HMR', 'Hot module replacement: applying changed templates/styles in the running page without a full reload.'],
    ['Budget', 'A size limit in <code>angular.json</code>; exceeding it warns or fails the build.'],
    ['fileReplacements', 'A build option that swaps one source file for another (for example environment files).'],
    ['ApplicationConfig', 'The object exported by <code>app.config.ts</code> that holds root providers.'],
    ['public/', 'Folder of static files copied unchanged to the output (older projects used <code>src/assets</code>).'],
    ['Style guide', 'The official recommendations on names, structure and code style at angular.dev/style-guide.'],
  ],
  links: [
    ['angular.dev: Angular CLI', 'https://angular.dev/tools/cli'],
    ['angular.dev: ng new', 'https://angular.dev/cli/new'],
    ['angular.dev: Workspace configuration', 'https://angular.dev/reference/configs/workspace-config'],
    ['angular.dev: Build system migration', 'https://angular.dev/tools/cli/build-system-migration'],
    ['angular.dev: Style guide', 'https://angular.dev/style-guide'],
    ['angular.dev: Schematics', 'https://angular.dev/tools/cli/schematics'],
  ],

  arch: [
    {
      id: 'toolchain', title: 'ng serve: from save to browser', vb: [360, 560],
      desc: 'You save a file. The <b>watcher</b> notices, the <b>Angular compiler</b> checks and compiles it, <b>esbuild</b> rebuilds the affected bundles, the <b>Vite dev server</b> pushes the update to the browser. Try a type error, a slow machine, or saving in bursts.',
      normal: 'Normal: each save is compiled incrementally and reaches the browser within a fraction of a second.',
      labels: { sent: 'saves', done: 'in browser', waiting: 'waiting', retry: 'retries', dlq: 'error overlay', failed: 'dropped' },
      zones: [{ label: 'Your editor', x: 6, y: 6, w: 348, h: 84, tone: 'ext' }, { label: 'ng serve (Node.js)', x: 6, y: 100, w: 348, h: 300, tone: 'net' }, { label: 'Browser', x: 6, y: 410, w: 348, h: 144, tone: 'ext' }],
      nodes: [
        { id: 'save', label: 'File saved', sub: 'order-list.ts', icon: '💾', x: 180, y: 50, kind: 'source', rate: 1.2,
          info: { what: 'You (or a formatter) save a .ts, .html or .css file.' } },
        { id: 'watch', label: 'Watcher', sub: 'detects change', icon: '👀', x: 180, y: 135, conc: 6, cap: 15,
          info: { what: 'The file watcher notices the change and asks the builder for an incremental rebuild of only the affected files.' } },
        { id: 'ngc', label: 'Angular compiler', sub: 'types + templates', icon: '🧮', x: 100, y: 230, conc: 2, cap: 3, w: 110, retries: 1, retryDelay: 1,
          info: { what: 'ngtsc type-checks TypeScript and templates and generates the static definitions and template functions.', how: ['Incremental: unchanged files are reused'], breaks: ['A type or template error stops the update and shows an error overlay'], see: 'compiler-ivy' } },
        { id: 'esb', label: 'esbuild', sub: 'bundle + chunks', icon: '⚡', x: 260, y: 230, conc: 3, cap: 6,
          info: { what: 'Bundles modules, splits lazy chunks at <code>import()</code>, tree-shakes. Production adds minification and hashing.' } },
        { id: 'vite', label: 'Vite dev server', sub: 'serves from memory', icon: '🛰️', x: 180, y: 325, conc: 4, cap: 8, w: 110,
          info: { what: 'Serves bundles from memory and pushes an update message over a WebSocket.', how: ['Template/style changes can be hot-replaced without a reload'] } },
        { id: 'br', label: 'Browser', sub: 'HMR / reload', icon: '🌐', x: 180, y: 440, kind: 'store', conc: 6, cap: 20,
          info: { what: 'Receives the update: swaps the changed template/style (HMR) or reloads the page when needed.' } },
        { id: 'ovl', label: 'Error overlay', sub: 'NG / TS error', icon: '🛑', x: 60, y: 500, kind: 'dlq', queue: true, qmax: 15, w: 96,
          info: { what: 'Compile errors are printed to the terminal and shown in the browser. The app stays on the last good build.' } },
      ],
      links: [
        { from: 'save', to: 'watch' }, { from: 'watch', to: 'ngc', label: 'ts/html' }, { from: 'watch', to: 'esb', label: 'css/assets', w: 1 },
        { from: 'ngc', to: 'esb', label: 'JS', via: [[100, 280], [260, 280]] }, { from: 'esb', to: 'vite', label: 'bundles' },
        { from: 'vite', to: 'br', label: 'HMR push' }, { from: 'watch', to: 'ovl', fail: true, label: 'error', via: [[20, 135], [20, 500]] },
      ],
      scenarios: [
        { id: 'typeerr', label: 'Type error', down: ['ngc'], desc: '<b>The compiler fails</b> (for example a wrong binding). Nothing new reaches the browser; an <b>error overlay</b> appears. The page keeps running the last good build.' },
        { id: 'slow', label: 'Slow machine', slow: { ngc: 0.08, esb: 0.1 }, load: 2, desc: '<b>The compiler and bundler are slow</b> (big project, low-powered laptop). Fewer saves reach the browser per second: the pipeline is the bottleneck. Remedies: faster disk, more RAM, split the project, disable type-check-heavy extensions.' },
        { id: 'burst', label: 'Save burst ×4', load: 4, desc: '<b>Auto-save or format-on-save fires many events.</b> Incremental builds keep up because each one is small; the dev server batches updates.' },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens when you save a component', diagram: 'toolchain',
      steps: [
        { t: 'You save a file', nodes: ['save'], d: '<p>An editor writes <code>order-list.html</code> to disk.</p>' },
        { t: 'The watcher notices', links: ['save>watch'], d: '<p>The builder is listening for file system events and maps the file to the part of the dependency graph that changed.</p>' },
        { t: 'The compiler reprocesses it', links: ['watch>ngc'], d: '<p>Only the changed template and the components that depend on it are re-analysed and re-compiled. Types are checked; errors are collected.</p>', tip: 'Incremental builds make this feel instant even in large projects.' },
        { t: 'esbuild re-bundles', links: ['ngc>esb'], d: '<p>The new JavaScript is bundled into the affected chunks. Unchanged chunks are not rebuilt.</p>' },
        { t: 'Dev server pushes the update', links: ['esb>vite'], d: '<p>Vite serves the new bundle from memory and tells connected browsers over a WebSocket.</p>' },
        { t: 'Browser applies it', links: ['vite>br'], d: '<p>For template and style edits the browser applies a hot update and keeps component state; for other changes it reloads. If compilation failed, the overlay shows the error instead.</p>', warn: 'If HMR seems stale after a config change, restart <code>ng serve</code>.' },
      ],
    },
  ],

  options: {
    intro: 'Choose how to structure the project and how to handle configuration. These decisions are cheap on day one and expensive to change later.',
    cols: ['', 'Standalone app', 'NgModule app (legacy)', 'Multi-project workspace', 'Nx / monorepo tooling'],
    rows: [
      ['Typical use', 'New single apps (default)', 'Existing older apps', 'A small suite of apps + shared libraries', 'Many apps/libraries, several teams'],
      ['Boilerplate', 'Lowest', 'Highest (modules + declarations)', 'Low per project', 'Low, plus tool config'],
      ['Build speed', 'Application builder (esbuild)', 'Same builder possible after migration', 'Per project', 'Cached + affected-only'],
      ['Sharing code', 'Import files', 'Import modules', 'Libraries under <code>projects/</code>', 'Libraries with enforced boundaries'],
      ['Learning curve', 'Lowest', 'Moderate', 'Moderate', 'Highest'],
      ['Risk', 'Few', 'Fading support in tutorials/libraries', 'Library build/publish setup', 'Tooling to maintain'],
    ],
    best: [
      { name: 'Standalone app', when: 'Every new application. It is what the CLI generates and what all current docs assume.' },
      { name: 'NgModule app', when: 'Only existing code. Migrate gradually with the standalone schematic; do not start new apps this way.' },
      { name: 'Multi-project workspace', when: 'A few apps that share UI or domain libraries and are deployed together.' },
      { name: 'Nx / monorepo tooling', when: 'Many apps/libs, CI time is painful, you need module boundaries and caching.' },
    ],
  },
  decide: {
    title: 'How should I set up this project?', start: 'q1',
    nodes: {
      q1: { q: 'Is it a new project?', a: [['Yes', 'q2'], ['No, existing NgModule app', 'rMigrate']] },
      q2: { q: 'More than one deployable app, or shared libraries between teams?', a: [['No, one app', 'rStandalone'], ['Yes', 'q3']] },
      q3: { q: 'Is CI time or code ownership across many teams a pain?', a: [['Yes', 'rNx'], ['Not yet', 'rWorkspace']] },
      rStandalone: { r: 'Single standalone app (ng new)', why: 'Simplest, fully supported, easy to grow into a workspace later.' },
      rWorkspace: { r: 'Angular workspace with projects/', why: 'Built into the CLI; no extra tooling to learn.' },
      rNx: { r: 'Nx (or similar) monorepo', why: 'Caching, affected builds and enforceable boundaries pay for themselves at scale.' },
      rMigrate: { r: 'Keep running, migrate step by step', why: 'Use <code>ng update</code> and the standalone migration schematic; then move to the application builder.' },
    },
  },

  cost: {
    intro: 'The CLI runs in <b>CI</b> on every push. Estimate the monthly <b>runner cost</b> of installing, building and testing. Prices are about the hosted Linux 2-core rate per minute; check your CI provider.',
    inputs: [
      { id: 'runs', label: 'Pipeline runs per month', min: 50, max: 20000, val: 1500, log: true, unit: '/month' },
      { id: 'min', label: 'Minutes per run without caching', min: 2, max: 40, val: 10, unit: 'min' },
    ],
    plans: [
      { name: 'No cache', note: 'fresh npm install + full build + tests each run', items: [
        { label: 'Runner minutes', unit: 'minute', price: 0.008, qty: v => v.runs * v.min },
      ] },
      { name: 'Dependency + build cache', note: 'about 40% less time', items: [
        { label: 'Runner minutes', unit: 'minute', price: 0.008, qty: v => v.runs * v.min * 0.6 },
      ] },
      { name: 'Affected-only (monorepo tool)', note: 'about 70% less time on multi-project repos', items: [
        { label: 'Runner minutes', unit: 'minute', price: 0.008, qty: v => v.runs * v.min * 0.3 },
        { label: 'Tool / remote cache subscription (optional)', unit: 'month', price: 0, qty: () => 1 },
      ] },
    ],
    tips: [
      'Cache <code>node_modules</code> (or the package-manager store) and the Angular/esbuild cache directory between runs.',
      'Run lint, unit tests and build in <b>parallel</b> jobs.',
      'Use <code>npm ci</code> (not <code>npm install</code>) for reproducible, faster installs.',
      'The application builder is generally faster than the old webpack builder: moving to it lowers CI time too.',
    ],
  },

  build: {
    intro: 'Generate a feature, inspect what the schematic wrote, set a budget and add runtime config.',
    arch: 'A standalone app with an <code>orders</code> feature folder, a lazy route, a bundle budget and a runtime <code>config.json</code>.',
    verify: ['<code>ng build</code> succeeds and shows a lazy chunk for the orders route.', 'Lowering the budget to 100kB makes the build warn.', 'Changing <code>public/config.json</code> changes the API URL without rebuilding.'],
    steps: [
      { t: 'Create the project and a feature', shell: 'ng new shop --style=css --routing\ncd shop\nng g component orders/order-list --dry-run   # preview\nng g component orders/order-list\nng g service orders/order-api' },
      { t: 'Add a lazy route', d: '<p><code>loadComponent</code> becomes a dynamic <code>import()</code>, so esbuild emits a separate chunk.</p>', code: '// src/app/app.routes.ts\nimport { Routes } from \'@angular/router\';\n\nexport const routes: Routes = [\n  { path: \'orders\', loadComponent: () => import(\'./orders/order-list\').then(m => m.OrderList) },\n  { path: \'\', redirectTo: \'orders\', pathMatch: \'full\' },\n];' },
      { t: 'Set a bundle budget', config: '// angular.json -> projects.shop.architect.build.configurations.production\n"budgets": [\n  { "type": "initial", "maximumWarning": "300kB", "maximumError": "600kB" },\n  { "type": "anyComponentStyle", "maximumWarning": "4kB", "maximumError": "8kB" }\n]' },
      { t: 'Load runtime configuration', d: '<p>Put <code>config.json</code> in <code>public/</code> and fetch it before the app starts.</p>', code: '// public/config.json\n{ "apiUrl": "https://api.example.test" }\n\n// src/app/app.config.ts (add to providers)\nprovideAppInitializer(async () => {\n  const cfg = await (await fetch(\'/config.json\')).json();\n  inject(Settings).apiUrl.set(cfg.apiUrl);\n}),' },
      { t: 'Build and inspect', shell: 'ng build\nng build --configuration=development\nng serve --open' },
    ],
  },

  pitfalls: [
    { t: 'Committing environment secrets', symptom: 'A token appears in the public bundle.', cause: 'Everything in <code>environment.ts</code> is compiled into JavaScript shipped to the browser.', fix: 'Keep secrets on the server. Put only public values (API base URL) in the front end.' },
    { t: 'Editing files in <code>dist/</code> or <code>.angular/</code>', symptom: 'Changes vanish or builds act strangely.', cause: 'They are generated outputs and caches.', fix: 'Never edit them; add them to <code>.gitignore</code>. Delete <code>.angular/cache</code> if you suspect a stale cache.' },
    { t: 'Old builder in angular.json', symptom: 'Slow builds; docs mention options your file does not have.', cause: 'The project still uses the webpack-based <code>browser</code> builder.', fix: 'Migrate to <code>@angular/build:application</code> (see the build-system migration guide, or <code>ng update</code> prompts).' },
    { t: 'Running <code>ng update</code> with uncommitted changes', symptom: 'Hard to tell which changes came from the migration.', cause: 'Schematics rewrite many files.', fix: 'Commit first; run the update; review the diff; commit again.' },
    { t: 'Everything in one huge module/folder', symptom: 'Slow navigation through the code, circular imports.', cause: 'No feature boundaries.', fix: 'Organise by feature; export a route array per feature; lint boundaries (Nx or ESLint rules).' },
    { t: 'Different Node/CLI versions per developer', symptom: '"Works on my machine" build failures.', cause: 'Angular supports specific Node ranges per version.', fix: 'Pin Node (<code>.nvmrc</code>/<code>engines</code>) and the CLI version in <code>package.json</code>; use <code>npm ci</code> in CI.' },
  ],
  checklist: [
    'Node and CLI versions are pinned and match the Angular version.',
    '<code>angular.json</code> uses the application builder and has production <b>budgets</b>.',
    'Folders are organised by feature; routes are lazy-loaded per feature.',
    'File naming follows one rule enforced by ESLint (suffix or no suffix).',
    'Environment-specific values come from runtime config or build configurations; no secrets in the bundle.',
    'CI uses <code>npm ci</code>, caches dependencies and runs lint, test and build in parallel.',
    '<code>.angular/</code> and <code>dist/</code> are ignored by git.',
    'Updates are done with <code>ng update</code>, one major version at a time, on a clean working tree.',
  ],
  quiz: [
    { q: 'Which file configures builders, assets and budgets?', a: ['tsconfig.json', 'angular.json', 'package.json', 'main.ts'], c: 1, why: '<code>angular.json</code> describes projects, targets, builders and options.' },
    { q: 'What does the application builder use to bundle code?', a: ['webpack only', 'esbuild', 'Rollup only', 'Babel'], c: 1, why: 'The <code>application</code> builder bundles with esbuild; the dev server is Vite-based.' },
    { q: 'Which command applies migration schematics when upgrading Angular?', a: ['ng add', 'ng generate', 'ng update', 'ng build'], c: 2, why: '<code>ng update</code> bumps packages and runs migrations.' },
    { q: 'Why is runtime config often better than <code>fileReplacements</code>?', a: ['It is faster to type', 'One build artifact can be promoted across environments', 'It hides secrets securely in the browser', 'It removes the need for HTTP'], c: 1, why: 'Runtime config loads values at startup so you build once and deploy the same bundle everywhere. It does not make secrets safe in the browser.' },
    { q: 'What does <code>ng generate component orders/order-list --dry-run</code> do?', a: ['Creates the component', 'Shows what would be created without writing files', 'Deletes the component', 'Runs the tests'], c: 1, why: '<code>--dry-run</code> previews the schematic output.' },
    { q: 'Where do you put root-level providers like <code>provideRouter</code> in a standalone app?', a: ['index.html', 'app.config.ts', 'angular.json', 'styles.css'], c: 1, why: '<code>app.config.ts</code> exports the <code>ApplicationConfig</code> passed to <code>bootstrapApplication</code>.' },
    { q: 'A bundle budget set to "maximumError" will…', a: ['Only log a message', 'Fail the build when exceeded', 'Delete the large files', 'Change tree shaking'], c: 1, why: 'Warnings log; errors fail the build.' },
  ],

  playground: [
    {
      title: 'app.config.ts shape: providers as data',
      desc: 'In a real project <code>app.config.ts</code> exports an <code>ApplicationConfig</code>. The playground takes the same list from <code>appProviders</code>. Here a typed <code>InjectionToken</code> and a factory provider show how config reaches components.',
      try: ['Change the <code>apiUrl</code> and watch the component update.', 'Add a second token (<code>FEATURE_FLAGS</code>) and read it with <code>inject</code>.', 'Replace <code>useValue</code> with <code>useFactory</code> that reads from another service.'],
      code: `import { Component, InjectionToken, inject, ApplicationConfig } from '@angular/core';

interface Settings { apiUrl: string; version: string; }
export const SETTINGS = new InjectionToken<Settings>('SETTINGS');

const appConfig: ApplicationConfig = {
  providers: [
    { provide: SETTINGS, useValue: { apiUrl: 'https://api.example.test', version: '1.4.0' } },
  ],
};
const appProviders = appConfig.providers;

@Component({
  selector: 'app-root',
  template: \`<h3>Settings from app.config</h3>
    <p>API: <code>{{ s.apiUrl }}</code></p><p>Version: {{ s.version }}</p>\`,
})
export class App {
  s = inject(SETTINGS);
}`,
    },
    {
      title: 'Runtime config loaded by an app initializer',
      desc: 'One build, many environments: an app initializer "fetches" config (simulated with a promise) before the root component is created, so every component sees real values.',
      try: ['Change the delay to 1500 ms: the page appears later because bootstrap waits.', 'Make the loader reject: what happens to the page? (See the Console.)', 'Add a default value so the app still works if loading fails (try/catch).'],
      code: `import { Component, Injectable, inject, signal, provideAppInitializer } from '@angular/core';

@Injectable({ providedIn: 'root' })
class Settings {
  readonly apiUrl = signal('(not loaded)');
  async load() {
    // pretend: const cfg = await (await fetch('/config.json')).json();
    const cfg = await new Promise<{ apiUrl: string }>(r => setTimeout(() => r({ apiUrl: 'https://api.prod.example.test' }), 400));
    this.apiUrl.set(cfg.apiUrl);
    console.log('config loaded', cfg);
  }
}

const appProviders = [provideAppInitializer(() => inject(Settings).load())];

@Component({
  selector: 'app-root',
  template: \`<h3>Runtime config</h3><p>API base: <code>{{ settings.apiUrl() }}</code></p>\`,
})
export class App {
  settings = inject(Settings);
  constructor() { console.log('component created with', this.settings.apiUrl()); }
}`,
    },
  ],
});

BOOK.add({
  id: 'ng-typescript', part: 1, order: 3, icon: '🔷', minutes: 40,
  title: 'TypeScript for Angular',
  tagline: 'The TypeScript features Angular leans on, what decorators really do, and how strict templates catch bugs before the browser does.',
  summary: 'Angular is written in TypeScript and designed for it. Classes hold your logic, <b>decorators</b> attach metadata the compiler reads, <b>generics</b> type signals, tokens and HTTP calls, and <b>strict mode</b> plus <b>strict templates</b> make the compiler check your HTML bindings like code. Learning the handful of TypeScript features Angular uses makes errors readable and refactors safe.',
  analogy: 'TypeScript is a <b>spell-checker and grammar checker for your whole app</b>, not only the .ts files: with strict templates it also proofreads the HTML. The decorator is a <b>label on a box</b>: it tells the compiler "this class is a component with this template", and the compiler turns the label into instructions.',
  points: [
    '<b>Classes</b> are the unit: components, services, directives, pipes. Fields hold state (usually signals), methods handle events.',
    '<b>Decorators</b> (<code>@Component</code>, <code>@Injectable</code>, <code>@Directive</code>, <code>@Pipe</code>) are metadata. In AOT builds the compiler reads them <b>statically</b> and replaces them with generated static fields such as <code>ɵcmp</code> and <code>ɵfac</code>: no decorator code runs at runtime.',
    '<b>Generics</b> carry types through APIs: <code>signal&lt;User | null&gt;(null)</code>, <code>inject&lt;T&gt;</code>, <code>InjectionToken&lt;T&gt;</code>, <code>http.get&lt;Order[]&gt;(url)</code>.',
    'Turn on <b>strict</b> and <b>strictTemplates</b>. Strict templates type-check every binding, input, output and pipe in your HTML.',
    'Templates do not narrow signal calls: <code>@if (user(); as u) { {{ u.name }} }</code> (or <code>@let</code>) gives a narrowed local name.',
    '<code>inject()</code> is typed by its token: a class gives that class, an <code>InjectionToken&lt;T&gt;</code> gives <code>T</code>, <code>{ optional: true }</code> adds <code>| null</code>.',
    'Use <b>discriminated unions</b> for UI state (<code>loading | ok | error</code>) so impossible states cannot be represented.',
  ],
  read: [
    { h: 'Classes, fields and the parts of a component class', p: `
      <p>Every Angular building block is a class. Modern Angular favours <b>field initialisers</b> and <code>inject()</code> over constructors:</p>
      <pre><code>@Component({ selector: 'app-todo-list', template: '...' })
export class TodoList {
  private readonly api = inject(TodoApi);              // dependency
  readonly todos = signal&lt;Todo[]&gt;([]);                // state
  readonly open = computed(() =&gt; this.todos().filter(t =&gt; !t.done));
  readonly filter = input&lt;'all' | 'open'&gt;('all');     // input from parent
  readonly selected = output&lt;Todo&gt;();                 // event to parent

  select(t: Todo) { this.selected.emit(t); }
}</code></pre>
      <ul>
        <li><b>Access modifiers</b> (<code>private</code>, <code>protected</code>, <code>readonly</code>) matter: templates can only use <code>public</code> and <code>protected</code> members (a <code>private</code> member used in a template is a compile error). Prefer <code>protected</code> for template-only members.</li>
        <li><b>Field initialisers run in an injection context</b>: that is why <code>inject()</code>, <code>signal()</code>, <code>input()</code> and <code>effect()</code> work there, and why they are not allowed in arbitrary methods.</li>
        <li><b>Constructor injection</b> (<code>constructor(private http: HttpClient)</code>) still works but depends on TypeScript emitting parameter type metadata. <code>inject()</code> avoids that and is easier to type and to reuse in functions.</li>
        <li><b>Inheritance</b> works, but prefer composition (services, directive composition) over deep class trees.</li>
      </ul>` },
    { h: 'Decorators: what they really do at compile time', p: `
      <p>Decorators look like runtime code, but in Angular they are <b>compile-time instructions</b>. The Angular compiler (ngtsc) parses the decorator arguments from the source <i>without executing them</i>, and generates static members on the class:</p>
      <pre><code>// what you write
@Component({ selector: 'app-badge', template: '&lt;b&gt;{{ label() }}&lt;/b&gt;' })
export class Badge { label = input(''); }

// roughly what the compiler emits (simplified)
export class Badge {
  label = input('');
  static ɵfac = function Badge_Factory(t) { return new (t || Badge)(); };
  static ɵcmp = ɵɵdefineComponent({
    type: Badge, selectors: [['app-badge']], inputs: { label: [1, 'label'] },
    decls: 2, vars: 1,
    template: function Badge_Template(rf, ctx) { /* create + update instructions */ }
  });
}</code></pre>
      <table><tr><th>Decorator</th><th>Generated</th><th>Purpose</th></tr>
      <tr><td><code>@Component</code> / <code>@Directive</code> / <code>@Pipe</code></td><td><code>ɵcmp</code> / <code>ɵdir</code> / <code>ɵpipe</code> + <code>ɵfac</code></td><td>Describe the unit and how to create it.</td></tr>
      <tr><td><code>@Injectable</code></td><td><code>ɵprov</code> + <code>ɵfac</code></td><td>Register a provider and its default scope (<code>providedIn</code>).</td></tr>
      <tr><td><code>@NgModule</code></td><td><code>ɵmod</code> + <code>ɵinj</code></td><td>Legacy grouping.</td></tr>
      <tr><td><code>@Input()</code> / <code>@Output()</code> / <code>@ViewChild()</code></td><td>entries inside <code>ɵcmp</code></td><td>Older decorator-based API. Signal functions <code>input()</code>, <code>output()</code>, <code>viewChild()</code> replace them: the compiler recognises these calls instead of decorators.</td></tr></table>
      <p>Angular uses TypeScript's classic ("experimental") decorator syntax (<code>experimentalDecorators</code> in tsconfig) rather than the newer TC39 decorators, because the compiler needs static metadata. Because the AOT compiler removes the decorators, none of this costs runtime.</p>
      <p class="note">In JIT mode (tests, the playground in this book) the same information is processed in the browser when the class is first used. You can read the result: <code>(App as any).ɵcmp</code>. See the compiler chapter.</p>` },
    { h: 'Generics: carrying types through the API', p: `
      <p>Almost every Angular API is generic so your types flow through:</p>
      <pre><code>const user = signal&lt;User | null&gt;(null);            // WritableSignal&lt;User | null&gt;
const name = computed(() =&gt; user()?.name ?? 'guest'); // Signal&lt;string&gt;

const API_URL = new InjectionToken&lt;string&gt;('API_URL');
const url = inject(API_URL);                         // string

this.http.get&lt;Order[]&gt;('/api/orders');                // Observable&lt;Order[]&gt;

const qty = input.required&lt;number&gt;();                // InputSignal&lt;number&gt;
const changed = output&lt;{ id: string; qty: number }&gt;();// OutputEmitterRef&lt;...&gt;
const value = model&lt;string&gt;('');                      // ModelSignal&lt;string&gt;

class Repo&lt;T extends { id: string }&gt; {                 // your own generic service
  private items = new Map&lt;string, T&gt;();
  save(x: T) { this.items.set(x.id, x); }
}</code></pre>
      <p>Know three signal types: <code>Signal&lt;T&gt;</code> (read-only, what <code>computed</code> returns and what you should <i>expose</i>), <code>WritableSignal&lt;T&gt;</code> (has <code>set/update</code>, keep it private) and <code>InputSignal&lt;T&gt;</code> (read-only inside the component, set by the parent).</p>
      <p><b>Note:</b> <code>HttpClient.get&lt;T&gt;</code> only <i>asserts</i> the type; it does not validate the JSON at runtime. Validate untrusted data with a schema library at the boundary if it matters.</p>` },
    { h: 'Strict mode and strict templates', p: `
      <p>New CLI projects enable the strictest settings. Keep them on.</p>
      <pre><code>// tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitOverride": true,
    "noPropertyAccessFromIndexSignature": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "isolatedModules": true,
    "experimentalDecorators": true,
    "target": "ES2022",
    "module": "preserve"
  },
  "angularCompilerOptions": {
    "strictInjectionParameters": true,
    "strictInputAccessModifiers": true,
    "strictTemplates": true
  }
}</code></pre>
      <table><tr><th>Setting</th><th>Effect</th></tr>
      <tr><td><code>strict</code></td><td>Turns on <code>strictNullChecks</code>, <code>noImplicitAny</code>, strict function types, etc. The core safety net.</td></tr>
      <tr><td><code>strictTemplates</code></td><td>Type-checks templates strictly: input types, output event types, <code>*ngFor</code>/<code>@for</code> item types, pipe arguments, null in bindings.</td></tr>
      <tr><td><code>strictInjectionParameters</code></td><td>Errors when a constructor parameter cannot be resolved.</td></tr>
      <tr><td><code>strictInputAccessModifiers</code></td><td>Errors when a template binds to a <code>private</code>/<code>protected</code>/<code>readonly</code> input incorrectly.</td></tr>
      <tr><td><code>extendedDiagnostics</code></td><td>Extra compile-time warnings (for example a nullish operator on a non-nullable value, missing <code>track</code>).</td></tr></table>
      <p><b>How strict templates work inside:</b> for every component the compiler generates a hidden <i>type-check block</i> (TCB): a TypeScript function that mirrors your template, where each binding becomes a real TypeScript expression against your component class. The ordinary TypeScript checker then checks that function, and Angular maps any error back to the exact line in your <code>.html</code>. That is why a typo like <code>{{ user.nmae }}</code> is a build error instead of an empty string at runtime.</p>` },
    { h: 'Narrowing in templates: signals, @if as, @let and unions', p: `
      <p>TypeScript narrows a variable after a check. It <b>cannot</b> narrow a function call result, and a signal is read by calling it. So this does not compile under <code>strictTemplates</code>:</p>
      <pre><code>@if (user()) {
  &lt;p&gt;{{ user().name }}&lt;/p&gt;     &lt;!-- error: user() is possibly null --&gt;
}</code></pre>
      <p>Three clean fixes:</p>
      <pre><code>@if (user(); as u) { &lt;p&gt;{{ u.name }}&lt;/p&gt; }          &lt;!-- alias narrows --&gt;

@let u = user();                                      &lt;!-- local constant --&gt;
@if (u) { &lt;p&gt;{{ u.name }}&lt;/p&gt; }

&lt;p&gt;{{ user()?.name }}&lt;/p&gt;                              &lt;!-- optional chaining --&gt;</code></pre>
      <p><b>Discriminated unions</b> model UI state so the template only sees valid combinations:</p>
      <pre><code>type State =
  | { kind: 'loading' }
  | { kind: 'ok'; orders: Order[] }
  | { kind: 'error'; message: string };

@let s = state();
@if (s.kind === 'ok') { @for (o of s.orders; track o.id) { ... } }
@else if (s.kind === 'error') { &lt;p&gt;{{ s.message }}&lt;/p&gt; }</code></pre>
      <p>Also useful: the <b>non-null assertion</b> <code>!</code> (use rarely, it silences the checker), <code>$any(x)</code> in a template as an escape hatch (a code smell), and <code>NgTemplateOutlet</code> context typing via a static <code>ngTemplateContextGuard</code> in your directive.</p>` },
    { h: 'Utility types you will actually use', p: `
      <table><tr><th>Type</th><th>Use in Angular code</th></tr>
      <tr><td><code>Partial&lt;T&gt;</code></td><td>Update payloads, form patch values: <code>form.patchValue(x as Partial&lt;Order&gt;)</code>.</td></tr>
      <tr><td><code>Pick&lt;T, K&gt;</code> / <code>Omit&lt;T, K&gt;</code></td><td>A "create" DTO without the server-generated id: <code>Omit&lt;Order, 'id'&gt;</code>.</td></tr>
      <tr><td><code>Readonly&lt;T&gt;</code> / <code>readonly T[]</code></td><td>Expose state that must not be mutated: <code>Signal&lt;readonly Todo[]&gt;</code>.</td></tr>
      <tr><td><code>Record&lt;K, V&gt;</code></td><td>Lookup tables, map of errors by field.</td></tr>
      <tr><td><code>ReturnType&lt;F&gt;</code>, <code>Awaited&lt;T&gt;</code></td><td>Derive types from factory functions and promises.</td></tr>
      <tr><td><code>NonNullable&lt;T&gt;</code></td><td>After you have checked for null.</td></tr>
      <tr><td><code>satisfies</code> operator</td><td>Check an object against a type but keep its precise literal type, e.g. route tables and config objects.</td></tr></table>
      <pre><code>export const routes = [
  { path: 'orders', title: 'Orders' },
] satisfies Routes;           // checked, but 'orders' stays a literal type</code></pre>` },
    { h: 'inject() and typed dependency injection', p: `
      <p><code>inject()</code> is a generic function whose return type follows the token:</p>
      <pre><code>const api = inject(OrderApi);                    // OrderApi
const url = inject(API_URL);                     // string (InjectionToken&lt;string&gt;)
const log = inject(Logger, { optional: true });  // Logger | null
const parent = inject(Parent, { skipSelf: true, optional: true });
const el = inject(ElementRef&lt;HTMLInputElement&gt;);
const destroyRef = inject(DestroyRef);</code></pre>
      <ul>
        <li>An <b>InjectionToken&lt;T&gt;</b> is how you inject non-class values (config, functions, interfaces: interfaces vanish at runtime, so they cannot be tokens themselves).</li>
        <li><code>inject()</code> must run in an <b>injection context</b>: a constructor, a field initialiser, a factory function, or code wrapped in <code>runInInjectionContext(injector, fn)</code>. Elsewhere it throws error NG0203.</li>
        <li>This is what makes <b>functional</b> guards, resolvers and interceptors possible: they are plain functions that call <code>inject()</code> at their top.</li>
      </ul>` },
    { h: 'Types for component APIs: input, output, model, transforms', p: `
      <pre><code>readonly size = input&lt;'sm' | 'md' | 'lg'&gt;('md');                 // union input
readonly disabled = input(false, { transform: booleanAttribute }); // &lt;x disabled&gt; works
readonly count = input(0, { transform: numberAttribute });         // count="3" becomes 3
readonly id = input.required&lt;string&gt;();                           // parent must pass it
readonly value = model&lt;number&gt;(0);                               // two-way: [(value)]
readonly saved = output&lt;{ id: string }&gt;();                       // (saved)="..."</code></pre>
      <p>With <code>strictTemplates</code> the parent's binding is checked against these types: <code>&lt;app-badge size="huge" /&gt;</code> fails to compile because <code>'huge'</code> is not in the union. A <b>transform</b> widens what the parent may pass (a string attribute) while the component still sees the clean type. Built-in transform helpers: <code>booleanAttribute</code> and <code>numberAttribute</code>.</p>` },
    { h: 'tsconfig options that matter (and what to leave alone)', p: `
      <ul>
        <li><b>target: ES2022</b> – modern syntax (class fields, top-level await) is kept; the builder handles browser support through its browserslist.</li>
        <li><b>module: preserve / ES2022</b> and <b>moduleResolution: bundler</b> – the bundler (esbuild) resolves imports.</li>
        <li><b>experimentalDecorators: true</b> – required for Angular's decorator style.</li>
        <li><b>isolatedModules</b> – each file must be understandable alone (needed by fast transpilers; forces <code>import type</code>/<code>export type</code> for type-only re-exports).</li>
        <li><b>skipLibCheck: true</b> – skip type-checking of <code>.d.ts</code> files in node_modules (faster, usual default).</li>
        <li><b>paths</b> – aliases like <code>"@shop/*": ["src/app/*"]</code> to avoid <code>../../../</code> imports. Keep them few and consistent.</li>
        <li><b>Do not</b> disable <code>strict</code> to "make errors go away". Fix the types or use a narrow, commented escape hatch.</li>
      </ul>
      <p>Three tsconfig files: the base <code>tsconfig.json</code>, <code>tsconfig.app.json</code> (what gets compiled for the app) and <code>tsconfig.spec.json</code> (for tests, adds test types).</p>` },
  ],
  terms: [
    ['Decorator', 'A <code>@Something()</code> annotation on a class or member. Angular reads it at build time and generates static definitions.'],
    ['ɵcmp / ɵfac / ɵprov', 'Static fields the compiler adds to classes: the component definition, factory function and provider definition.'],
    ['Generic', 'A type parameter such as <code>signal&lt;T&gt;</code> that lets one API work for many types.'],
    ['strictTemplates', 'An <code>angularCompilerOptions</code> flag that type-checks every template binding strictly.'],
    ['Type-check block (TCB)', 'The generated TypeScript function the compiler uses to check a template against its component class.'],
    ['Type narrowing', 'TypeScript refining a type after a check (e.g. <code>if (x)</code> removes null).'],
    ['Discriminated union', 'A union whose members share a literal property (<code>kind</code>) so checking it narrows to one member.'],
    ['InjectionToken', 'A typed key for providing non-class values through DI.'],
    ['Injection context', 'Code that runs while Angular is creating something and where <code>inject()</code> is allowed.'],
    ['Input transform', 'A function on <code>input()</code> that converts the value the parent passes (string) into the type the component uses.'],
    ['satisfies', 'A TypeScript operator that checks a value against a type without widening the value\'s own type.'],
    ['isolatedModules', 'A tsconfig flag requiring each file to be compilable alone; needed for fast per-file transpilers.'],
    ['Utility type', 'Built-in generic types like <code>Partial</code>, <code>Pick</code>, <code>Omit</code>, <code>Record</code>.'],
    ['experimentalDecorators', 'The tsconfig flag enabling the classic decorator syntax Angular uses.'],
  ],
  links: [
    ['angular.dev: Template type checking', 'https://angular.dev/tools/cli/template-typecheck'],
    ['angular.dev: TypeScript configuration', 'https://angular.dev/reference/configs/angular-compiler-options'],
    ['angular.dev: Inputs and outputs', 'https://angular.dev/guide/components/inputs'],
    ['angular.dev: Dependency injection', 'https://angular.dev/guide/di'],
    ['typescriptlang.org: Handbook', 'https://www.typescriptlang.org/docs/handbook/intro.html'],
    ['typescriptlang.org: Utility types', 'https://www.typescriptlang.org/docs/handbook/utility-types.html'],
  ],

  arch: [
    {
      id: 'tscompile', title: 'From TypeScript to checked, compiled code', vb: [360, 560],
      desc: 'Your files pass through the <b>Angular compiler</b>: it reads decorators statically, builds a type-check block for each template, asks <b>TypeScript</b> to check everything, and emits JavaScript with generated <code>ɵcmp</code>. Try a template type error or a huge project.',
      normal: 'Normal: files compile, types and templates pass, JavaScript is emitted.',
      labels: { sent: 'files', done: 'compiled', waiting: 'waiting', retry: 'retries', dlq: 'build errors', failed: 'dropped' },
      zones: [{ label: 'ngtsc (Angular compiler)', x: 6, y: 100, w: 348, h: 330, tone: 'net' }],
      nodes: [
        { id: 'src', label: 'Source files', sub: '.ts + .html', icon: '📝', x: 180, y: 46, kind: 'source', rate: 1.2,
          info: { what: 'Component classes with decorators, templates, services.' } },
        { id: 'meta', label: 'Read metadata', sub: 'decorators (static)', icon: '🏷️', x: 180, y: 140, conc: 4, cap: 8, w: 120,
          info: { what: 'ngtsc parses decorators and the calls to <code>input()</code>, <code>output()</code>, <code>viewChild()</code> without running your code.', how: ['Builds a model of each component: selector, inputs, imports, template'] } },
        { id: 'tcb', label: 'Template TCB', sub: 'type-check block', icon: '🔍', x: 90, y: 240, conc: 2, cap: 3, w: 110,
          info: { what: 'Each template becomes a hidden TypeScript function mirroring the bindings, so strict templates are checked by the normal TypeScript checker.', breaks: ['<code>{{ user.nmae }}</code> or a wrong input type fails the build'] } },
        { id: 'tsc', label: 'TypeScript check', sub: 'strict mode', icon: '🔷', x: 270, y: 240, conc: 2, cap: 3, w: 100, retries: 1, retryDelay: 1,
          info: { what: 'The regular TypeScript type checker for your classes (strict on).', breaks: ['Null possibilities, wrong argument types, missing members'] } },
        { id: 'emit', label: 'Emit JS', sub: 'ɵcmp + ɵfac', icon: '⚙️', x: 180, y: 340, conc: 3, cap: 6,
          info: { what: 'Types are erased. Decorators are replaced by static definitions and compiled template functions.', see: 'compiler-ivy' } },
        { id: 'out', label: 'Bundle', sub: 'esbuild', icon: '📦', x: 180, y: 480, kind: 'store', conc: 6, cap: 20,
          info: { what: 'The generated JavaScript goes to esbuild for bundling and tree shaking.', see: 'ng-workspace-cli' } },
        { id: 'errs', label: 'Build errors', sub: 'NG#### / TS####', icon: '🛑', x: 300, y: 340, kind: 'dlq', queue: true, qmax: 20, w: 90,
          info: { what: 'Errors carry a code. <code>TS####</code> come from TypeScript, <code>NG####</code> from the Angular compiler. The message points to the exact line in the template or class.' } },
      ],
      links: [
        { from: 'src', to: 'meta' }, { from: 'meta', to: 'tcb', label: 'templates', w: 1 }, { from: 'meta', to: 'tsc', label: 'classes', w: 1 },
        { from: 'tcb', to: 'emit', via: [[90, 300]] }, { from: 'tsc', to: 'emit', via: [[270, 300]] }, { from: 'emit', to: 'out' },
        { from: 'meta', to: 'errs', fail: true, label: 'error', via: [[300, 140]] },
      ],
      scenarios: [
        { id: 'tpl', label: 'Template type error', down: ['tcb'], desc: '<b>A binding does not type-check</b> (typo, wrong type, possibly-null). The TCB step fails and the build stops with an <code>NG</code>/<code>TS</code> error pointing into the HTML.' },
        { id: 'big', label: 'Huge project', slow: { tcb: 0.1, tsc: 0.1 }, load: 2, desc: '<b>Thousands of files, slow type-checking.</b> Fewer files complete per second and the checks become the bottleneck. Remedies: incremental builds, project references/libraries, fewer heavy generic types.' },
        { id: 'tserr', label: 'Null error in class', down: ['tsc'], desc: '<b>strictNullChecks catches a bug</b> before runtime. Nothing is emitted. Fix the type; do not silence it with <code>!</code> unless you are sure.' },
      ],
    },
  ],

  flows: [
    {
      title: 'How a typo in a template becomes a build error', diagram: 'tscompile',
      steps: [
        { t: 'You write a binding', nodes: ['src'], d: '<p>In <code>order.html</code>: <code>{{ order.totl }}</code>. The browser would show an empty string at runtime.</p>' },
        { t: 'The compiler reads the component', links: ['src>meta'], d: '<p>ngtsc statically reads <code>@Component</code>, finds the template and the class it belongs to.</p>' },
        { t: 'A type-check block is generated', links: ['meta>tcb'], d: '<p>It writes hidden TypeScript like <code>const _t1 = ctx.order; _t1.totl;</code> keeping a source map to your HTML.</p>' },
        { t: 'TypeScript checks it', nodes: ['tcb'], d: '<p>TypeScript reports <code>Property \'totl\' does not exist on type Order</code>. Angular translates the position back to the template line.</p>' },
        { t: 'The build fails early', links: ['meta>errs'], d: '<p>You see the error in the terminal and editor, before any user does.</p>', tip: 'The Angular Language Service shows the same errors live in your editor.' },
        { t: 'Fix it and the pipeline continues', links: ['tcb>emit', 'emit>out'], d: '<p>With <code>order.total</code> the check passes, types are erased, <code>ɵcmp</code> is emitted and esbuild bundles the result.</p>' },
      ],
    },
  ],

  options: {
    intro: 'How strict should you be, and how should you model state types? The recommended default is the strictest setting from day one.',
    cols: ['', 'strict + strictTemplates', 'strict only', 'Non-strict', 'Strict + runtime validation (schema)'],
    rows: [
      ['What it catches', 'Class errors <b>and</b> template binding errors', 'Class errors only', 'Little', 'Wrong data at runtime too'],
      ['Setup cost', 'Default in new CLI apps', 'One flag fewer', 'None', 'A schema library + boundary code'],
      ['Migration of old apps', 'Gradual: fix errors per feature', 'Easier first step', 'n/a', 'Add at API edges'],
      ['Refactor safety', 'Highest', 'High for classes', 'Low', 'Highest at boundaries'],
      ['Risk', 'More upfront errors in old code', 'Template typos reach users', 'Bugs reach users', 'Extra code and dependencies'],
    ],
    best: [
      { name: 'strict + strictTemplates', when: 'Always for new apps. It is the CLI default and what all docs assume.' },
      { name: 'strict only', when: 'A legacy app you are tightening step by step; turn strictTemplates on next.' },
      { name: 'Non-strict', when: 'Almost never. Temporary during a migration, with a ticket to remove it.' },
      { name: 'Strict + schema validation', when: 'Data crossing a trust boundary (public API, user uploads, local storage) where a wrong shape would break the UI.' },
    ],
  },
  decide: {
    title: 'How do I type this piece of UI state?', start: 'q1',
    nodes: {
      q1: { q: 'Does the state have several mutually exclusive situations (loading, loaded, error)?', a: [['Yes', 'rUnion'], ['No', 'q2']] },
      q2: { q: 'Can the value be missing (null/undefined)?', a: [['Yes', 'q3'], ['No', 'rPlain']] },
      q3: { q: 'Are you reading it in a template?', a: [['Yes', 'rNarrow'], ['No', 'rOpt']] },
      rUnion: { r: 'Discriminated union + <code>@let</code>/<code>@if</code>', why: 'Each branch sees exactly the fields that exist; impossible states (loading with data and error) cannot occur.' },
      rPlain: { r: 'Plain <code>signal&lt;T&gt;(initial)</code>', why: 'No null handling needed.' },
      rNarrow: { r: '<code>@if (x(); as v)</code> or <code>@let</code>', why: 'Signal calls are not narrowed by TypeScript; a local alias is.' },
      rOpt: { r: 'Optional chaining and nullish defaults in the class', why: '<code>x()?.name ?? \'guest\'</code> keeps types honest without assertions.' },
    },
  },

  build: {
    intro: 'Turn on the strict settings, then provoke and read the errors the compiler gives you.',
    arch: 'A component with a typed token, a typed signal input and a discriminated-union state, plus deliberate mistakes to see the compiler catch them.',
    verify: ['Each deliberate mistake produces a build error with a TS or NG code.', 'After fixing, <code>ng build</code> passes.'],
    steps: [
      { t: 'Confirm strict settings', config: '// tsconfig.json\n"compilerOptions": { "strict": true, "noImplicitOverride": true, "noPropertyAccessFromIndexSignature": true }\n// angularCompilerOptions\n"strictTemplates": true, "strictInjectionParameters": true' },
      { t: 'Write a typed component', code: 'type State =\n  | { kind: \'loading\' }\n  | { kind: \'ok\'; orders: { id: string; total: number }[] }\n  | { kind: \'error\'; message: string };\n\n@Component({\n  selector: \'app-orders\',\n  template: `\n    @let s = state();\n    @if (s.kind === \'ok\') {\n      @for (o of s.orders; track o.id) { <p>{{ o.id }}: {{ o.total }}</p> }\n    } @else if (s.kind === \'error\') { <p>{{ s.message }}</p> }\n    @else { <p>Loading...</p> }\n  `,\n})\nexport class Orders {\n  state = signal<State>({ kind: \'loading\' });\n}' },
      { t: 'Break it on purpose', d: '<p>Try each, read the message, then undo:</p><ul><li><code>{{ o.totl }}</code> → property does not exist.</li><li>Inside <code>kind === \'error\'</code>, use <code>s.orders</code> → not on that union member.</li><li>Make <code>state</code> <code>private</code> and keep it in the template → compile error.</li></ul>' },
      { t: 'Type an input with a transform', code: 'export class Badge {\n  readonly size = input<\'sm\' | \'md\'>(\'md\');\n  readonly count = input(0, { transform: numberAttribute });\n}\n// <app-badge size="huge" />   -> error: not assignable\n// <app-badge count="3" />     -> ok, becomes number 3' },
      { t: 'Build', shell: 'ng build' },
    ],
  },

  pitfalls: [
    { t: '<code>@if (user()) { user().name }</code> fails', symptom: 'Template error: Object is possibly null.', cause: 'TypeScript does not narrow a function call (the signal read).', fix: 'Use <code>@if (user(); as u)</code>, <code>@let</code>, or <code>user()?.name</code>.' },
    { t: 'Using <code>any</code> and <code>$any()</code> to silence errors', symptom: 'Bugs reappear at runtime; refactors are scary.', cause: 'The checker was turned off locally.', fix: 'Give the data a type. If you truly need an escape hatch, keep it tiny and comment why.' },
    { t: 'Private member used in a template', symptom: 'Error: Property is private and only accessible within class.', cause: 'Templates are compiled as code outside the class body.', fix: 'Make it <code>protected</code> (template-visible, not part of the public API).' },
    { t: 'Believing <code>http.get&lt;T&gt;</code> validates data', symptom: 'Runtime errors: <code>undefined</code> is not a function on API data.', cause: 'The generic is a compile-time promise only.', fix: 'Validate at the edge (schema) or write defensive mappers; keep DTO types separate from domain types.' },
    { t: 'Interface as an injection token', symptom: 'Error: interface cannot be used as a value.', cause: 'Interfaces are erased at runtime.', fix: 'Use <code>InjectionToken&lt;MyInterface&gt;</code> or an abstract class.' },
    { t: '<code>inject()</code> called in a method', symptom: 'NG0203: inject() must be called from an injection context.', cause: 'Methods run later, outside Angular\'s creation phase.', fix: 'Call <code>inject()</code> in a field initialiser or constructor and keep the result, or use <code>runInInjectionContext</code>.' },
    { t: 'Turning strictTemplates off to ship faster', symptom: 'A flood of small template bugs in production.', cause: 'Binding mistakes are no longer checked.', fix: 'Leave it on; fix errors feature by feature in old apps.' },
  ],
  checklist: [
    '<code>strict</code> and <code>strictTemplates</code> are on.',
    'Writable signals are private; components expose read-only <code>Signal&lt;T&gt;</code>.',
    'UI state with several situations is a discriminated union.',
    'Templates use <code>@if (x(); as v)</code> or <code>@let</code> instead of repeated casts.',
    'Non-class dependencies use <code>InjectionToken&lt;T&gt;</code> with a clear name.',
    'Untrusted API data is validated at the boundary.',
    'No stray <code>any</code>, <code>$any()</code> or non-null <code>!</code> without a comment.',
    'ESLint (<code>angular-eslint</code> + <code>typescript-eslint</code>) runs in CI.',
  ],
  quiz: [
    { q: 'What happens to <code>@Component</code> decorators in an AOT build?', a: ['They run at runtime in the browser', 'The compiler reads them statically and generates static definitions like ɵcmp', 'They are converted to CSS', 'They are ignored completely'], c: 1, why: 'AOT reads the metadata at build time and emits <code>ɵcmp</code>/<code>ɵfac</code>; no decorator code needs to run.' },
    { q: 'Which flag makes the compiler type-check your HTML bindings?', a: ['noImplicitAny', 'strictTemplates', 'skipLibCheck', 'isolatedModules'], c: 1, why: '<code>strictTemplates</code> (in <code>angularCompilerOptions</code>) turns on strict template type checking.' },
    { q: 'How do you safely read <code>user().name</code> in a template when <code>user</code> is <code>Signal&lt;User | null&gt;</code>?', a: ['<code>@if (user(); as u) { {{ u.name }} }</code>', 'Cast with $any everywhere', 'Disable strict mode', 'Call user.get()'], c: 0, why: 'The alias gives a narrowed local variable; the call itself cannot be narrowed.' },
    { q: 'What type does <code>inject(Logger, { optional: true })</code> return?', a: ['Logger', 'Logger | null', 'Promise<Logger>', 'unknown'], c: 1, why: 'Optional injection returns null when no provider exists.' },
    { q: 'Why can\'t an interface be an injection token?', a: ['Interfaces are slow', 'Interfaces do not exist at runtime', 'Angular forbids TypeScript interfaces', 'Tokens must be strings'], c: 1, why: 'Types are erased; use an <code>InjectionToken&lt;T&gt;</code> or an abstract class.' },
    { q: 'Where is <code>inject()</code> allowed?', a: ['Anywhere, at any time', 'Only in templates', 'In an injection context such as a constructor, field initialiser or factory', 'Only inside services'], c: 2, why: '<code>inject()</code> requires an active injection context (otherwise NG0203).' },
    { q: 'What does <code>input(0, { transform: numberAttribute })</code> do?', a: ['Makes the input required', 'Converts a string attribute like "3" into the number 3', 'Blocks numbers', 'Makes it two-way bound'], c: 1, why: 'A transform converts the value the parent passes into the type the component uses.' },
  ],

  playground: [
    {
      title: 'Generics, tokens and typed inject()',
      desc: 'A generic <code>Repo&lt;T&gt;</code> class, an <code>InjectionToken&lt;string&gt;</code> and an optional dependency. Hover types in your editor mentally: <code>inject(API_URL)</code> is a string, the optional one is <code>Logger | null</code>.',
      try: ['Add a second entity type and a second repo instance.', 'Remove the <code>Logger</code> provider and see the fallback text.', 'Change the token value and watch the output.'],
      code: `import { Component, InjectionToken, inject, signal, computed } from '@angular/core';

interface Item { id: string; name: string; }
class Repo<T extends { id: string }> {
  private data = signal<readonly T[]>([]);
  readonly all = this.data.asReadonly();
  save(x: T) { this.data.update(l => [...l, x]); }
}

export const API_URL = new InjectionToken<string>('API_URL');
class Logger { log(m: string) { console.log('[log]', m); } }

const appProviders = [{ provide: API_URL, useValue: 'https://api.example.test/v1' }];

@Component({
  selector: 'app-root',
  template: \`
    <p>API_URL (string): {{ url }}</p>
    <p>Logger: {{ logger ? 'present' : 'not provided (null)' }}</p>
    <button (click)="add()">Save item</button>
    <p>{{ summary() }}</p>
  \`,
})
export class App {
  url = inject(API_URL);
  logger = inject(Logger, { optional: true });
  repo = new Repo<Item>();
  summary = computed(() => this.repo.all().length + ' item(s): ' + this.repo.all().map(i => i.name).join(', '));
  add() { this.repo.save({ id: String(this.repo.all().length + 1), name: 'Item ' + (this.repo.all().length + 1) }); }
}`,
    },
    {
      title: 'Narrowing in templates: @let, @if as and unions',
      desc: 'A discriminated-union state and a nullable signal. Both patterns give the template a narrowed local name so strict templates are happy.',
      try: ['Click through the three states.', 'Replace <code>@let s = state()</code> with direct <code>state().kind</code> checks: in a real strict build the narrowing would not work.', 'Add a fourth state kind <code>empty</code> and handle it in the template.'],
      code: `import { Component, signal } from '@angular/core';

type State =
  | { kind: 'loading' }
  | { kind: 'ok'; orders: { id: string; total: number }[] }
  | { kind: 'error'; message: string };

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="state.set({ kind: 'loading' })">loading</button>
    <button (click)="state.set({ kind: 'ok', orders: [{ id: 'A1', total: 40 }, { id: 'A2', total: 15 }] })">ok</button>
    <button (click)="state.set({ kind: 'error', message: 'Server said no' })">error</button>
    @let s = state();
    @if (s.kind === 'ok') {
      <ul>@for (o of s.orders; track o.id) { <li>{{ o.id }}: {{ o.total }}</li> }</ul>
    } @else if (s.kind === 'error') {
      <p style="color:#b00">{{ s.message }}</p>
    } @else { <p>Loading...</p> }
    <hr>
    <button (click)="user.set(user() ? null : { name: 'Asha' })">toggle user</button>
    @if (user(); as u) { <p>Hello {{ u.name }}</p> } @else { <p>No user</p> }
  \`,
})
export class App {
  state = signal<State>({ kind: 'loading' });
  user = signal<{ name: string } | null>(null);
}`,
    },
    {
      title: 'Input transforms and the compiler\'s view of a component',
      desc: 'Signal input with <code>numberAttribute</code> and <code>booleanAttribute</code> transforms, plus a peek at the definition the compiler produced: <code>ɵcmp</code> holds the selectors and counts.',
      try: ['Pass <code>count="abc"</code>: what does numberAttribute give? (NaN)', 'Log <code>Object.keys(Badge.ɵcmp.inputs)</code>.', 'Rename the input with <code>{ alias: \'n\' }</code> and bind <code>[n]</code>.'],
      code: `import { Component, input, numberAttribute, booleanAttribute } from '@angular/core';

@Component({
  selector: 'app-badge',
  template: \`<b [style.opacity]="muted() ? 0.4 : 1">{{ label() }}: {{ count() + 1 }} (count + 1)</b>\`,
})
class Badge {
  label = input('items');
  count = input(0, { transform: numberAttribute });
  muted = input(false, { transform: booleanAttribute });
}

@Component({
  selector: 'app-root',
  imports: [Badge],
  template: \`
    <app-badge count="41" label="Answer" />
    <app-badge count="2" muted />
    <pre>{{ info }}</pre>
  \`,
})
export class App {
  info = 'selectors: ' + JSON.stringify((Badge as any).ɵcmp.selectors) + '\\ninputs: ' + Object.keys((Badge as any).ɵcmp.inputs).join(', ');
}`,
    },
  ],
});




