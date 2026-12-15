BOOK.add({
  id: 'performance', part: 13, order: 1, icon: '⚡', minutes: 45,
  title: 'Performance: measuring and fixing',
  tagline: 'Core Web Vitals, the change-detection cost model, OnPush / zoneless / signals, @for track, images, bundle budgets and memory leaks.',
  summary: 'A fast Angular app is rarely about clever tricks. It is about <b>measuring</b> the right thing (load speed, interaction speed, layout stability), finding the <b>one big cause</b> (too much JavaScript, too many views checked on every event, a huge list, a late hero image) and fixing that. This chapter explains how Angular spends time inside (change detection, template functions, the reactive graph) and gives a repeatable routine with the tools.',
  analogy: 'A shop with a stock-taker. <b>Default change detection</b> is a stock-taker who walks the whole shop after every customer sneeze and counts every shelf. <b>OnPush + signals</b> is a stock-taker who is only called to the shelf whose label changed. You do not speed the shop up by buying a faster stock-taker; you stop sending him to shelves that did not change. And you time him first, so you know it was the stock-taking (and not the slow delivery truck, i.e. the bundle) that hurt.',
  points: [
    '<b>Measure first.</b> Lighthouse, Chrome Performance panel, <b>Angular DevTools profiler</b>, real-user <code>web-vitals</code>. Optimising without a number is guessing.',
    'Core Web Vitals: <b>LCP</b> (loading, good ≤ 2.5 s), <b>INP</b> (responsiveness, good ≤ 200 ms), <b>CLS</b> (stability, good ≤ 0.1), at the 75th percentile of real users.',
    'Angular cost model: an event marks views dirty, then change detection <b>runs template functions for every checked view</b>. Cost = views checked × work per binding.',
    '<b>OnPush + signals + zoneless</b> shrink the "views checked" number: only views that read a changed signal are refreshed.',
    '<b>Do not call methods in templates</b> for real work: use <code>computed()</code>, a pure pipe or precomputed data.',
    '<code>@for</code> needs a stable <code>track</code> (an id). Tracking by identity of re-fetched objects destroys and rebuilds every row.',
    '<b>Ship less JavaScript</b>: lazy routes, <code>@defer</code>, budgets in <code>angular.json</code>, a bundle analyser. Use <code>NgOptimizedImage</code> with <code>priority</code> on the LCP image.',
    'Memory leaks in Angular are almost always <b>unreleased subscriptions, listeners or timers</b>: use <code>DestroyRef</code>, <code>takeUntilDestroyed</code>, <code>effect</code> cleanup.',
  ],
  read: [
    { h: 'Step 0: what does "slow" mean?', p: `
      <p>"Slow" is three different problems with three different fixes:</p>
      <table><tr><th>Problem</th><th>Metric</th><th>Good</th><th>Typical Angular cause</th><th>Fix direction</th></tr>
      <tr><td>Page appears late</td><td><b>LCP</b></td><td>≤ 2.5 s</td><td>Big initial bundle, empty-shell CSR, data waterfall, hero image lazy-loaded</td><td>Lazy routes, <code>@defer</code>, SSR/SSG, <code>NgOptimizedImage priority</code>, parallel fetching</td></tr>
      <tr><td>Taps and typing lag</td><td><b>INP</b></td><td>≤ 200 ms</td><td>Long tasks: a huge view tree re-checked per event, method calls in templates, big lists</td><td>OnPush/signals/zoneless, <code>computed</code>, virtual scroll, move work to a Web Worker</td></tr>
      <tr><td>Things jump around</td><td><b>CLS</b></td><td>≤ 0.1</td><td>Images without size, late banners, font swap</td><td><code>width</code>/<code>height</code> (or <code>fill</code>), skeletons of final size</td></tr></table>
      <p>Poor thresholds are LCP over 4 s, INP over 500 ms, CLS over 0.25. They are measured on <b>real users</b> at the 75th percentile, so a fast laptop hides the problem: test on a mid-range phone profile (CPU 4× slowdown, "Fast 4G").</p>
      <p><b>SPA caveat:</b> the browser measures LCP once per full page load. Route changes inside an Angular app are "soft navigations": they are not re-measured as page loads (browser support for soft navigations is still evolving), so a SPA can score well on LCP and still feel slow between routes. INP, however, covers every interaction during the whole visit, which is why it is the metric Angular teams fight most.</p>
      <p><b>Lab vs field:</b> Lighthouse and DevTools are <i>lab</i> data (one device, repeatable). The <code>web-vitals</code> library, Chrome UX Report and your telemetry are <i>field</i> data. Debug with lab, decide with field.</p>` },
    { h: 'The tools', p: `
      <ul>
        <li><b>Lighthouse</b>: score plus a list of opportunities. Run on a <b>production build</b> in an incognito window.</li>
        <li><b>Chrome DevTools, Performance panel</b>: record a load or an interaction. Look for <b>long tasks</b> (over 50 ms), the main-thread flame chart, layout/paint cost. In recent Chrome versions Angular can add its own named tracks to this panel (check angular.dev for the current "custom performance tracks" status).</li>
        <li><b>Angular DevTools</b> (browser extension, Chrome/Firefox): the <b>Profiler</b> tab records change-detection cycles, shows a flame graph per cycle, which component and directive took how long and <b>which cycle was triggered by what</b>. The <b>Components</b> tab shows the tree, inputs, signals and injector; the Injector Tree helps DI problems. It only works on a <b>development</b> build (it needs the debug APIs), so use it to find <i>which</i> component is hot and the Performance panel on a prod build to confirm.</li>
        <li><b>Bundle analysis</b>: <code>ng build --stats-json</code> then the esbuild bundle analyzer (upload <code>stats.json</code> to esbuild.github.io/analyze), or <code>source-map-explorer</code> on a build with source maps. Both show which package eats KB.</li>
        <li><b>In code</b>: <code>web-vitals</code> (<code>onLCP</code>, <code>onINP</code>, <code>onCLS</code>), <code>performance.mark/measure</code>.</li>
      </ul>
<pre><code>// real-user monitoring: bootstrap once, send numbers to your backend
// npm i web-vitals
import { onLCP, onINP, onCLS } from 'web-vitals';
const send = (m: { name: string; value: number; id: string }) =&gt;
  navigator.sendBeacon('/vitals', JSON.stringify({ name: m.name, value: m.value, id: m.id }));
onLCP(send); onINP(send); onCLS(send);</code></pre>` },
    { h: 'How Angular spends time inside: the change-detection cost model', p: `
      <p>Every update reaches the screen through the same pipeline, and time can be lost at each step:</p>
      <ol>
        <li><b>Event</b>: a listener in a template runs your handler (a slow handler = slow INP).</li>
        <li><b>Mark dirty</b>: either zone.js noticed an async task finished (zone apps), or a <b>signal</b> that a template reads changed (it marks that view as needing refresh), or <code>markForCheck()</code> / the <code>async</code> pipe did.</li>
        <li><b>Scheduler</b>: Angular schedules <b>one</b> change-detection tick (it coalesces many changes into one; zoneless uses its own scheduler with <code>requestAnimationFrame</code>/timer racing, zone apps use <code>NgZone.onMicrotaskEmpty</code>).</li>
        <li><b>Change detection walk</b>: Angular walks the view tree from the root. For each <b>checked</b> view it runs the compiled template function in <i>update mode</i>: every binding expression is re-evaluated and compared with its previous value; only changed bindings touch the DOM.</li>
        <li><b>Browser</b>: style, layout, paint.</li>
      </ol>
      <p><b>Which views are checked?</b></p>
      <table><tr><th>Strategy</th><th>View is checked when</th></tr>
      <tr><td><code>ChangeDetectionStrategy.Default</code></td><td>Its parent is checked, always (the whole tree below a dirty point)</td></tr>
      <tr><td><code>OnPush</code></td><td>An input reference changed, an event came from its template, an <code>async</code> pipe or <code>markForCheck</code> marked it, <b>or a signal read in its template changed</b></td></tr>
      <tr><td>Zoneless (any component)</td><td>Same rules as OnPush are what actually trigger a tick; Default components still re-check when an ancestor is refreshed, so mixing is safe but not as cheap</td></tr></table>
      <p>With signals, a view that reads <code>count()</code> in its template becomes a <b>reactive consumer</b>: the signal graph marks <i>that view</i> (and its ancestors up to the root, as "has dirty descendants") rather than the whole tree. The walk then skips every OnPush subtree that is clean. That is why a design built from small OnPush/signal components scales: the cost of an event is proportional to what <i>changed</i>, not to the size of the app.</p>
      <p>Open the <b>Live diagram</b> tab: it shows this pipeline with a heavy-template tree as a scenario and the same tree after OnPush/signals. The rule is the same as in any UI framework: <b>do less work, less often</b>.</p>
      <p>Dev mode adds a second pass (<code>checkNoChanges</code>) that re-evaluates every binding to detect values that changed mid-pass (NG0100). It doubles the template function calls you see in dev builds, so never judge performance on <code>ng serve</code> numbers.</p>` },
    { h: 'Template hygiene: methods, computed and pure pipes', p: `
      <p>A template expression such as <code>{{ total() }}</code> runs <b>every time its view is checked</b>, even if nothing it depends on changed. If <code>total()</code> is a <i>method</i> that loops over 5,000 items, it runs on every tick, in dev twice. Three ways to avoid the repeated work:</p>
      <table><tr><th>Approach</th><th>Recomputes when</th><th>Notes</th></tr>
      <tr><td>Method call <code>{{ calc(items) }}</code></td><td>Every check of that view</td><td>Fine for trivial reads (a getter returning a field); a trap for real work</td></tr>
      <tr><td><b><code>computed()</code></b></td><td>Only when a signal it read changed; memoised and lazy</td><td><b>Recommended default.</b> Free when read again with no change</td></tr>
      <tr><td>Pure pipe <code>{{ items | total }}</code></td><td>Only when the input <i>reference</i> changes</td><td>Good for formatting; mutating the array in place will <b>not</b> re-run it</td></tr>
      <tr><td>Precompute in the service / resolver</td><td>Once, when data arrives</td><td>Best for heavy transforms that do not depend on UI state</td></tr></table>
<pre><code>// slow: runs the filter on every change-detection check of this view
template: \`@for (p of visible(); track p.id) { ... }\`
visible() { return this.products.filter(p =&gt; p.price &lt; this.max); }   // method: re-run every tick

// fast: memoised, re-run only if products() or max() change
visible = computed(() =&gt; this.products().filter(p =&gt; p.price &lt; this.max()));</code></pre>
      <p>Also: <b>do not create new objects/arrays/functions in the template</b> (<code>[options]="{ a: 1 }"</code>, <code>[items]="list.slice(0,5)"</code>) because the child sees a new reference on every check and re-runs its own work. Hoist them into a field or a <code>computed</code>. And remember a signal read in a template costs almost nothing, so many small <code>computed</code>s beat one big method.</p>` },
    { h: 'Lists: @for track, virtual scroll, pagination', p: `
      <p><code>@for</code> keeps a list of embedded views and, on every change, <b>diffs the old and new collection using the track expression</b>. Same key = reuse the view (move it, update its context); new key = create a view; missing key = destroy it.</p>
<pre><code>@for (p of products(); track p.id) {          // best: stable business id
  &lt;app-product-row [product]="p" /&gt;
}
@for (c of constantColumns; track $index) {  // ok only for static lists that never reorder
  &lt;th&gt;{{ c }}&lt;/th&gt;
}
@for (p of products(); track p) { ... }       // identity: a re-fetch gives new objects = rebuild ALL rows</code></pre>
      <p>Consequences of a bad <code>track</code>: every row component is destroyed and re-created (state lost, focus lost, input text lost, animations restart, high GC). The Try it tab counts row constructions for both cases. <code>@for</code> <i>requires</i> a track expression (a compile error without it), which is the framework telling you this matters; the old <code>*ngFor</code> defaulted to identity.</p>
      <p><b>When the list is really big (thousands):</b></p>
      <ul>
        <li><b>CDK virtual scroll</b> (<code>@angular/cdk/scrolling</code>): <code>&lt;cdk-virtual-scroll-viewport itemSize="48" class="viewport"&gt;</code> with <code>*cdkVirtualFor</code>. It renders only the rows in view plus a buffer and fakes the scrollbar with a spacer. Needs a fixed height on the viewport; variable heights use <code>autosize</code> strategies (experimental) or a fixed size.</li>
        <li><b>Pagination / "load more" / server filtering</b>: often cheaper and better for accessibility and find-in-page than virtualising.</li>
        <li><b><code>content-visibility: auto</code></b> in CSS lets the browser skip rendering off-screen blocks of long static content.</li>
        <li><b>Keep rows cheap</b>: OnPush rows with signal inputs, no method calls, no nested heavy pipes.</li>
      </ul>` },
    { h: 'Images, fonts and layout stability: NgOptimizedImage', p: `
      <p><code>NgOptimizedImage</code> (<code>import { NgOptimizedImage } from '@angular/common'</code>, attribute <code>ngSrc</code>) automates the image best practices and warns in dev mode when you break them:</p>
<pre><code>&lt;!-- the LCP (hero) image: preloaded and fetchpriority=high, never lazy --&gt;
&lt;img ngSrc="hero.jpg" width="1200" height="600" priority alt="Summer sale" /&gt;

&lt;!-- below the fold: lazy by default, with a responsive srcset when a loader is configured --&gt;
&lt;img ngSrc="products/{{p.id}}.jpg" width="400" height="300" sizes="(max-width: 600px) 100vw, 400px" alt="{{p.name}}" /&gt;

&lt;!-- unknown size: fill the positioned parent --&gt;
&lt;div class="card" style="position: relative; height: 200px"&gt;&lt;img ngSrc="banner.jpg" fill alt="" /&gt;&lt;/div&gt;</code></pre>
      <ul>
        <li><b><code>width</code> + <code>height</code></b> (or <code>fill</code>) are required: the browser reserves the space, which is the cheapest CLS fix.</li>
        <li><b><code>priority</code></b> marks the LCP image: eager, <code>fetchpriority="high"</code>, and (with SSR) a preload hint. Use it on one or two images only. The dev-mode check warns when the image that became your LCP element lacks it.</li>
        <li><b>Loaders</b> generate resized URLs for an image CDN: <code>provideImgixLoader</code>, <code>provideCloudinaryLoader</code>, <code>provideCloudflareLoader</code>, <code>provideImageKitLoader</code>, or your own <code>IMAGE_LOADER</code>. Without a loader you still get the dev-mode checks and lazy loading but no <code>srcset</code>.</li>
        <li><b>placeholder</b> shows a blurred low-res preview while the real image loads (small, inline data URL).</li>
        <li><b>Fonts</b>: self-host, subset, WOFF2, <code>font-display: swap</code>, preload one or two critical files. The Angular build can inline critical font CSS from Google Fonts at build time (<code>optimization.fonts.inline</code>, on by default in production).</li>
        <li><b>Third-party scripts</b> (analytics, chat, tag manager) are a top INP killer: load them late, after interaction or inside <code>@defer</code>/an idle callback.</li>
      </ul>` },
    { h: 'Bundle budgets, analysis and shipping less JavaScript', p: `
      <p>JavaScript is the most expensive byte: download, parse, compile, execute, mostly on a phone CPU. A typical routine:</p>
      <ol>
        <li><b>Set a budget</b> in <code>angular.json</code>; the build warns or fails when exceeded. This is the cheapest regression guard:</li>
      </ol>
<pre><code>// angular.json  (projects.shop.architect.build.configurations.production)
"budgets": [
  { "type": "initial", "maximumWarning": "300kB", "maximumError": "500kB" },
  { "type": "anyComponentStyle", "maximumWarning": "4kB", "maximumError": "8kB" }
]
// "initial" = all JS+CSS needed for first paint (after minification, before gzip)</code></pre>
      <ol start="2">
        <li><b>Analyse</b>: <code>ng build --stats-json</code> and drop <code>dist/.../stats.json</code> into the esbuild analyzer; or <code>npx source-map-explorer dist/shop/browser/*.js</code> after building with <code>--source-map</code>. Find the top five packages.</li>
        <li><b>Split by route</b> (<code>loadComponent</code> / <code>loadChildren</code>) and by widget with <code>@defer</code> (see the next chapter).</li>
        <li><b>Prefer lighter libraries</b>: native <code>Intl</code> or <code>date-fns</code> over moment; import single functions; avoid pulling a whole UI kit for one button. Tree-shaking works with ES modules and named imports; barrels that re-export everything and CommonJS dependencies defeat it (the build prints a CommonJS warning).</li>
        <li><b>Import RxJS operators from <code>'rxjs'</code></b> (v7.2+ exports them from the root) and avoid importing large locale data you do not use.</li>
        <li><b>Compress and cache</b>: Brotli/gzip at the CDN, hashed file names with <code>Cache-Control: immutable</code>, HTTP/2 or 3. The application builder already emits hashed chunks and <code>modulepreload</code> links for the lazy chunks the first route needs.</li>
        <li><b>Do not start the app late</b>: avoid <code>APP_INITIALIZER</code> / <code>provideAppInitializer</code> that waits on slow HTTP before first render; fetch config in parallel or render a shell.</li>
      </ol>
      <p>The Budget tab turns KB into a rough load time so you can see what 100 KB is worth on a slow phone.</p>` },
    { h: 'Zone.js apps: runOutsideAngular, coalescing, and why zoneless fixes it', p: `
      <p>In a <b>zone.js</b> app, <i>every</i> patched async task (a <code>setTimeout</code>, a <code>mousemove</code> listener, a websocket message) that finishes triggers a full change-detection tick, whether or not any state changed. Classic traps: a scroll or mousemove handler, a <code>setInterval</code> animation, a chart library that registers many listeners.</p>
<pre><code>private zone = inject(NgZone);
ngOnInit() {
  // no change detection for these 60 events a second
  this.zone.runOutsideAngular(() =&gt; {
    window.addEventListener('scroll', this.onScroll, { passive: true });
  });
}
onScroll = () =&gt; {
  if (this.shouldShowButton()) {
    this.zone.run(() =&gt; this.showTop.set(true));   // re-enter only when state really changes
  }
};

// app.config.ts: fewer ticks for bursts of events on the same element
provideZoneChangeDetection({ eventCoalescing: true, runCoalescing: true })</code></pre>
      <p><b>Zoneless</b> (the default for new apps in current versions, <code>provideZonelessChangeDetection()</code>) removes the problem at the root: nothing triggers change detection unless a signal read by a template changed, an event listener in a template fired, <code>markForCheck</code>/<code>async</code> pipe ran, or <code>ChangeDetectorRef.detectChanges</code>/<code>ApplicationRef.tick</code> was called. A scroll handler that sets no signal costs no tick. Benefits: no monkey-patched browser APIs, smaller bundle (no zone.js, about 30 KB less before gzip), cleaner stack traces, and better compatibility with native <code>async/await</code>. The cost: code that mutates plain fields from timers will not update the screen; use signals. <code>runOutsideAngular</code> still exists for zone apps and is a harmless no-op-style wrapper when zoneless.</p>` },
    { h: 'Memory leaks and long-session health', p: `
      <p>A SPA lives for hours. A small leak per route change becomes a slow, janky tab. The usual Angular leaks:</p>
      <ul>
        <li><b>Subscriptions never unsubscribed</b> (a <code>subscribe()</code> on a long-lived observable inside a component). Fix: the <code>async</code> pipe, <code>toSignal()</code>, or <code>.pipe(takeUntilDestroyed())</code> (call it in an injection context, or pass a <code>DestroyRef</code>).</li>
        <li><b>Manual DOM listeners / timers / observers</b> (<code>addEventListener</code>, <code>setInterval</code>, <code>ResizeObserver</code>, <code>IntersectionObserver</code>) not removed. Fix: <code>inject(DestroyRef).onDestroy(() =&gt; ...)</code>, or use <code>effect((onCleanup) =&gt; { ...; onCleanup(() =&gt; ...) })</code>, or the template <code>(event)</code> syntax which Angular cleans up for you; <code>renderer.listen</code> returns an unlisten function.</li>
        <li><b>Services holding component references</b> or growing caches/Subjects. Cap caches; prefer signals in services over ever-growing arrays.</li>
        <li><b>Detached DOM</b>: a removed node still referenced from a closure, a global or a service.</li>
        <li><b>Third-party widgets</b> (maps, charts) created in <code>ngOnInit</code> without a <code>destroy()</code>.</li>
      </ul>
<pre><code>export class LiveFeed {
  private destroyRef = inject(DestroyRef);
  private socket = inject(SocketService);
  messages = signal&lt;string[]&gt;([]);
  constructor() {
    this.socket.stream$.pipe(takeUntilDestroyed()).subscribe(m =&gt; this.messages.update(a =&gt; [...a.slice(-99), m]));
    const id = setInterval(() =&gt; this.ping(), 30000);
    this.destroyRef.onDestroy(() =&gt; clearInterval(id));
  }
}</code></pre>
      <p><b>Finding a leak:</b> DevTools, Memory tab: take a heap snapshot, navigate to the suspect route and back several times, force GC, take another snapshot, and compare "objects allocated between snapshots", looking for your component class names ("Detached" DOM nodes filter). Component instance counts that keep growing across navigations are the proof.</p>` },
    { h: 'A performance routine that works', p: `
      <ol>
        <li><b>Set targets</b> (LCP, INP, CLS, JS budget) and a device profile.</li>
        <li><b>Measure</b> the real problem: Lighthouse for load, Performance panel for slow interactions, Angular DevTools for the hot component.</li>
        <li><b>Fix the biggest cause first</b>: usually remove or lazy-load JavaScript, fix the LCP image, replace method calls by <code>computed</code>, add a real <code>track</code>, make the hot subtree OnPush/signals, virtualise one list.</li>
        <li><b>Re-measure</b>; keep the change only if the number improved.</li>
        <li><b>Prevent regressions</b>: <code>budgets</code> in the build, Lighthouse CI, <code>web-vitals</code> in production with alerts.</li>
      </ol>
      <p class="note"><b>Premature optimisation warning:</b> most components are fast enough. Signals and OnPush are good defaults because they are cheap to write and hard to misuse, not because every view needs tuning. Do not add workers, virtualisation or custom strategies without a measurement.</p>` },
  ],
  terms: [
    ['LCP', 'Largest Contentful Paint: when the biggest visible element is drawn. Good: 2.5 s or less.'],
    ['INP', 'Interaction to Next Paint: delay from a tap/click/key to the next paint, worst case over the visit. Good: 200 ms or less.'],
    ['CLS', 'Cumulative Layout Shift: how much content jumps while loading. Good: 0.1 or less.'],
    ['Long task', 'Main-thread work over 50 ms; it blocks input and hurts INP.'],
    ['Change detection', 'Angular walking the view tree and re-evaluating template bindings to update the DOM.'],
    ['OnPush', '<code>ChangeDetectionStrategy.OnPush</code>: the view is checked only when an input reference changes, an event fires in it, it is marked dirty, or a signal it reads changes.'],
    ['Zoneless', 'Running without zone.js. Change detection is triggered by signals, template events, <code>markForCheck</code>, the <code>async</code> pipe and explicit ticks.'],
    ['track expression', 'The key <code>@for</code> uses to match old and new items so it can reuse views instead of rebuilding them.'],
    ['computed()', 'A memoised, lazy derived signal; recalculates only when a signal it read changes.'],
    ['Pure pipe', 'A pipe re-run only when its input reference changes. The default for <code>@Pipe</code>.'],
    ['NgOptimizedImage', 'Directive (<code>ngSrc</code>) that enforces image best practices: size, <code>priority</code>, lazy loading, loaders and <code>srcset</code>.'],
    ['Performance budget', 'A size or time limit enforced by the build (<code>budgets</code> in <code>angular.json</code>) or CI.'],
    ['runOutsideAngular', '<code>NgZone</code> method that runs code without triggering change detection (zone apps).'],
    ['Virtual scroll', 'Rendering only the rows in view (CDK <code>cdk-virtual-scroll-viewport</code>) while faking the full scroll height.'],
    ['Angular DevTools', 'Browser extension with a component tree and a change-detection profiler (dev builds).'],
    ['Heap snapshot', 'A DevTools Memory capture of all live objects, used to find leaks by comparing snapshots.'],
  ],
  links: [
    ['angular.dev: Performance guides', 'https://angular.dev/best-practices/runtime-performance'],
    ['angular.dev: NgOptimizedImage', 'https://angular.dev/guide/image-optimization'],
    ['angular.dev: Zoneless change detection', 'https://angular.dev/guide/zoneless'],
    ['angular.dev: Angular DevTools profiler', 'https://angular.dev/tools/devtools'],
    ['angular.dev: Build budgets', 'https://angular.dev/reference/configs/workspace-config'],
    ['web.dev: Core Web Vitals', 'https://web.dev/articles/vitals'],
    ['web.dev: Optimise INP', 'https://web.dev/articles/optimize-inp'],
    ['web-vitals library', 'https://github.com/GoogleChrome/web-vitals'],
    ['Chrome DevTools: Performance panel', 'https://developer.chrome.com/docs/devtools/performance'],
    ['esbuild bundle analyzer', 'https://esbuild.github.io/analyze/'],
  ],
  related: ['change-detection', 'signals', 'defer-lazy', 'rendering-approaches', 'compiler-ivy', 'build-tooling'],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'cd', title: 'One event: where the time goes', vb: [360, 520],
      labels: { sent: 'events', done: 'frames', waiting: 'waiting', retry: 'retries', dlq: 'janky frames', failed: 'dropped inputs' },
      desc: 'A click or keystroke runs a handler, marks views dirty, waits for the change-detection tick, then Angular checks views and the browser paints. A <b>heavy template</b> (method calls, long list) in a view that is checked on every tick makes the tick queue back up: laggy typing, bad INP.',
      normal: 'Normal day: events flow through and the tick queue stays short.',
      zones: [{ label: 'JavaScript (main thread)', x: 8, y: 8, w: 344, h: 420, tone: 'net' }, { label: 'Browser', x: 8, y: 434, w: 344, h: 78, tone: 'ext' }],
      nodes: [
        { id: 'input', label: 'User input', sub: 'typing / taps', icon: '⌨️', x: 180, y: 50, kind: 'source', rate: 1.5,
          info: { what: 'Key presses and taps. Each needs a visual response quickly (INP).', how: ['Under 200 ms to the next paint is "good"'] } },
        { id: 'handler', label: 'Event handler', sub: '(input)="..."', icon: '🖱️', x: 180, y: 122, conc: 6, cap: 30,
          info: { what: 'The template listener and your handler. Keep it tiny: set a signal, return.', breaks: ['Sorting 10,000 items inside the handler blocks the thread'] } },
        { id: 'sig', label: 'signal.set()', sub: 'mark views dirty', icon: '📡', x: 180, y: 194, kind: 'queue', queue: true, cap: 30, qmax: 24,
          info: { what: 'The write marks the views that read the signal as dirty and asks the scheduler for one tick. Several writes in one event coalesce into one tick. If a tick is slow, new events wait here.', how: ['Zone apps: zone.js notices the task end instead'], see: 'change-detection' } },
        { id: 'tick', label: 'CD tick', sub: 'walk view tree', icon: '🔄', x: 180, y: 266, fanout: true, conc: 3, cap: 8,
          info: { what: 'Angular walks from the root and refreshes <b>checked</b> views. Default views below a dirty point are all checked; OnPush views only if dirty.', how: ['Cost = views checked × work per binding'], see: 'change-detection' } },
        { id: 'cheap', label: 'Small views', sub: 'header, inputs', icon: '🧩', x: 65, y: 342, w: 96, conc: 6, cap: 40,
          info: { what: 'Small components with a few bindings: microseconds each. Hundreds are fine.' } },
        { id: 'heavy', label: 'Heavy template', sub: 'method in {{ }}', icon: '🐌', x: 180, y: 342, w: 96, conc: 2, cap: 4,
          info: { what: 'A template calling <code>filterAndSort()</code> on 5,000 items. It runs on <b>every</b> tick that checks this view (twice in dev).', how: ['Fix: <code>computed()</code>, pure pipe, OnPush + signal inputs'], breaks: ['Runs on every keystroke even if its data did not change'] } },
        { id: 'list', label: 'Long @for', sub: '5,000 rows', icon: '📜', x: 295, y: 342, w: 96, conc: 3, cap: 5,
          info: { what: 'Thousands of row views and DOM nodes. A bad <code>track</code> rebuilds them all.', how: ['<code>track row.id</code>', 'CDK virtual scroll or pagination'], breaks: ['Each tick diffs thousands of rows; scrolling janks'] } },
        { id: 'dom', label: 'DOM writes', sub: 'changed bindings', icon: '🧱', x: 180, y: 412, conc: 6, cap: 20,
          info: { what: 'Only bindings whose value changed touch the DOM. Cost scales with changed nodes, not checked nodes.' } },
        { id: 'paint', label: 'Paint', sub: 'frame shown', icon: '🖼️', x: 140, y: 474, kind: 'store', conc: 10, cap: 40,
          info: { what: 'Browser style, layout, paint. Target: a frame within 16 ms for animation, 200 ms for any interaction.' } },
        { id: 'jank', label: 'Janky frame', sub: 'late or dropped', icon: '🥶', x: 280, y: 474, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Input that waited too long in the queue. The user sees stutter or a frozen input.' } },
      ],
      links: [
        { from: 'input', to: 'handler', label: 'event' },
        { from: 'handler', to: 'sig' },
        { from: 'sig', to: 'tick', label: 'schedule' },
        { from: 'tick', to: 'cheap', sync: true },
        { from: 'tick', to: 'heavy', sync: true },
        { from: 'tick', to: 'list', sync: true },
        { from: 'cheap', to: 'dom', bend: 10 }, { from: 'heavy', to: 'dom' }, { from: 'list', to: 'dom', bend: -10 },
        { from: 'dom', to: 'paint', label: 'paint' },
        { from: 'sig', to: 'jank', fail: true, label: 'too late', via: [[335, 194], [335, 474]] },
      ],
      scenarios: [
        { id: 'heavy', label: 'Method in template', slow: { heavy: 0.2 }, desc: '<b>A template method does the heavy work</b> and Default change detection re-checks it on every tick. The signal queue fills: laggy typing. Fix: <code>computed()</code>, a pure pipe, or OnPush with signal inputs so the view is skipped.' },
        { id: 'biglist', label: 'Big @for list', slow: { list: 0.15 }, desc: '<b>Thousands of rows</b> with <code>track</code> by object identity: every update diffs and rebuilds. Fix: <code>track row.id</code>, OnPush rows, virtual scroll.' },
        { id: 'onpush', label: 'After OnPush + signals', slow: { heavy: 6, list: 4 }, desc: '<b>The heavy views are clean</b> so the walk skips them: they cost almost nothing and the queue stays empty. Compare with the first two scenarios.' },
        { id: 'burst', label: 'Fast typist ×3', load: 3, desc: '<b>Three times more input.</b> Even a modest pipeline starts to queue. Test with bursts, not single keystrokes.' },
      ],
    },
    {
      id: 'load', title: 'Page load path and LCP', vb: [360, 490],
      labels: { sent: 'visits', done: 'LCP painted', waiting: 'waiting', retry: 'retries', dlq: 'blank/late pages', failed: 'dropped' },
      desc: 'A visit loads HTML, then CSS, fonts, the main JavaScript chunk and the hero image in parallel. In a client-rendered app content appears only after JS <b>and</b> the API call. Slow each step in the scenarios to see what delays the largest paint.',
      normal: 'Normal day: the four parallel downloads finish and the page paints.',
      zones: [{ label: 'Network and server', x: 8, y: 80, w: 344, h: 130, tone: 'ext' }, { label: 'Browser main thread', x: 8, y: 222, w: 344, h: 150, tone: 'net' }],
      nodes: [
        { id: 'visit', label: 'User visit', sub: 'tap a link', icon: '📱', x: 180, y: 44, kind: 'source', rate: 1,
          info: { what: 'A real visit on a mid-range phone and 4G.' } },
        { id: 'html', label: 'HTML', sub: 'CDN or server', icon: '📄', x: 180, y: 118, fanout: true, conc: 10, cap: 20,
          info: { what: 'First response. With SSR/SSG it already holds content; with CSR it is a near-empty <code>&lt;app-root&gt;</code> shell.', how: ['TTFB under about 0.8 s is a good target'], see: 'rendering-approaches' } },
        { id: 'bundle', label: 'main.js', sub: 'download + parse', icon: '📦', x: 65, y: 196, w: 96, conc: 4, cap: 3, kind: 'ext',
          info: { what: 'Your initial chunk plus framework. The biggest lever you control.', how: ['Lazy routes', '<code>@defer</code>', 'Budgets in angular.json'], see: 'defer-lazy' } },
        { id: 'css', label: 'CSS + fonts', sub: 'render-blocking', icon: '🎨', x: 180, y: 196, w: 96, conc: 6, cap: 8, kind: 'ext',
          info: { what: 'Styles block painting; web fonts can delay or swap text.', how: ['<code>font-display: swap</code>', 'Inline critical CSS (on by default in prod builds)'] } },
        { id: 'img', label: 'Hero image', sub: 'LCP element', icon: '🖼️', x: 295, y: 196, w: 96, conc: 4, cap: 3, kind: 'ext',
          info: { what: 'Often the LCP element.', how: ['<code>ngSrc</code> + <code>priority</code>', 'Right size via a loader', 'Never lazy'] } },
        { id: 'boot', label: 'Bootstrap', sub: 'run + render', icon: '🅰️', x: 65, y: 282, w: 96, conc: 2, cap: 3,
          info: { what: 'Executes the bundle, creates providers, renders the first route. CPU-bound on phones. With SSR this becomes hydration.' } },
        { id: 'api', label: 'API data', sub: 'fetch after boot', icon: '🌐', x: 65, y: 356, w: 96, kind: 'ext', conc: 3, cap: 3,
          info: { what: 'In CSR the data request starts only after JS ran: a waterfall.', how: ['Start earlier: route resolver, SSR with transfer cache, <code>httpResource</code> at route level'] } },
        { id: 'paint', label: 'LCP paint', sub: 'content visible', icon: '✅', x: 220, y: 432, kind: 'store', conc: 10, cap: 40,
          info: { what: 'The moment the largest element is shown.' } },
        { id: 'blank', label: 'Blank / spinner', sub: 'waiting users', icon: '⏳', x: 70, y: 432, w: 96, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Visits that gave up or still stare at a blank screen.' } },
      ],
      links: [
        { from: 'visit', to: 'html', label: 'GET /' },
        { from: 'html', to: 'bundle' }, { from: 'html', to: 'css' }, { from: 'html', to: 'img' },
        { from: 'bundle', to: 'boot' },
        { from: 'boot', to: 'api', sync: true, label: 'fetch' },
        { from: 'api', to: 'paint', via: [[65, 400], [150, 410]] },
        { from: 'css', to: 'paint' },
        { from: 'img', to: 'paint', bend: -20 },
        { from: 'html', to: 'blank', fail: true, label: 'abandoned', via: [[335, 118], [335, 395], [118, 432]] },
      ],
      scenarios: [
        { id: 'bigjs', label: 'Big bundle', slow: { bundle: 0.2, boot: 0.4 }, desc: '<b>A 1.5 MB initial bundle on a mid-range phone.</b> Download and bootstrap dominate; the API call and content start late. Fix: lazy routes, <code>@defer</code>, drop heavy libraries, SSR.' },
        { id: 'slowapi', label: 'Slow API', slow: { api: 0.2 }, desc: '<b>The API is slow.</b> Shell and image are ready but the content waits for the data fetched after bootstrap. Fix: start the fetch earlier (resolver/SSR), cache, stream.' },
        { id: 'slow3g', label: 'Slow network', slow: { bundle: 0.3, css: 0.4, img: 0.25, api: 0.5 }, desc: '<b>A slow 3G-like connection.</b> All downloads stretch. Smaller assets and a CDN help every step.' },
        { id: 'launch', label: 'Traffic ×4', load: 4, desc: '<b>Campaign traffic.</b> Static assets on a CDN scale easily; per-request SSR and the API are what you must watch.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- flows
  flows: [
    {
      title: 'What happens on one keystroke', diagram: 'cd',
      steps: [
        { t: 'Input event', links: ['input>handler'], d: '<p>The browser queues an <code>input</code> event and runs the listener Angular attached for <code>(input)="..."</code>. Anything slower than a few milliseconds here is wasted.</p>' },
        { t: 'A signal is written', links: ['handler>sig'], d: '<p><code>query.set(value)</code> marks every view whose template (or <code>computed</code>) read <code>query()</code> as dirty and asks the scheduler for a tick. Several writes in one event become <b>one</b> tick.</p>' },
        { t: 'The scheduler runs a tick', links: ['sig>tick'], d: '<p>Zoneless: Angular\'s scheduler races a <code>requestAnimationFrame</code> and a timer and runs <code>ApplicationRef.tick()</code>. Zone apps: <code>onMicrotaskEmpty</code> fires after the handler. Either way: one pass over the view tree.</p>', tip: 'In Angular DevTools, the profiler shows each tick as a bar and what scheduled it.' },
        { t: 'Views are checked', links: ['tick>cheap', 'tick>heavy', 'tick>list'], d: '<p>Cheap views cost nothing. A view calling a heavy method, or a long <code>@for</code>, is the bulk of the time. Default views are all checked; OnPush views only if dirty. The total is what the user waits.</p>', warn: 'Re-checking a whole tree on every keystroke is the most common cause of laggy inputs.' },
        { t: 'Changed bindings hit the DOM', links: ['cheap>dom', 'heavy>dom', 'list>dom'], d: '<p>Angular compares each binding with its previous value and updates only the DOM properties that changed. Lists with thousands of nodes make this heavier.</p>' },
        { t: 'Browser paints', links: ['dom>paint'], d: '<p>Style, layout, paint. If everything finished under about 200 ms the interaction counts as "good" for INP.</p>' },
        { t: 'If the queue backs up', links: ['sig>jank'], d: '<p>New inputs wait while the previous tick still runs. Characters appear late. Fix: do less per tick (computed instead of methods, OnPush, <code>track</code>, virtualise) rather than hoping for a faster device.</p>' },
      ],
    },
    {
      title: 'Loading a page, step by step', diagram: 'load',
      steps: [
        { t: 'Request the HTML', links: ['visit>html'], d: '<p>DNS, TLS, request to the CDN or server. With SSR/SSG the response already contains real content, so users can read before any JavaScript runs.</p>' },
        { t: 'Parallel downloads start', links: ['html>bundle', 'html>css', 'html>img'], d: '<p>The browser finds scripts, styles, fonts and images. <code>NgOptimizedImage priority</code> adds a preload and <code>fetchpriority=high</code> to the hero image so it starts early; the CLI adds <code>modulepreload</code> for the first route chunks.</p>' },
        { t: 'JavaScript executes', links: ['bundle>boot'], d: '<p>The bundle is parsed and run: <code>bootstrapApplication</code> creates the root injector, providers and the first route (CSR renders, SSR hydrates). On a phone this is CPU-bound.</p>' },
        { t: 'Data is requested after boot (CSR)', links: ['boot>api'], d: '<p>The classic waterfall: HTML, JS, API, render. Resolvers, SSR with the HTTP transfer cache, or fetching in parallel remove the middle steps.</p>' },
        { t: 'Everything the largest element needs arrives', links: ['api>paint', 'css>paint', 'img>paint'], d: '<p>LCP is recorded when the biggest element is painted; it depends on CSS, the image or text and the data. The slowest of these decides it.</p>', tip: 'In the Network panel look at what the LCP element depends on and when each request started.' },
        { t: 'Users who leave', links: ['html>blank'], d: '<p>A sizeable share of visitors leave if nothing appears within a few seconds. Speed is a conversion metric, not only a technical one.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Match the technique to the problem. "Effort" is how much code changes; "Risk" is how easy it is to introduce bugs.',
    cols: ['', 'computed / signals', 'OnPush', 'Zoneless', 'Good @for track', 'Virtual scroll', 'Lazy routes / @defer', 'SSR / SSG'],
    rows: [
      ['Fixes', 'Repeated work in templates', 'Whole tree re-checked', 'Ticks from every async task', 'Row rebuilds on refresh', 'Thousands of rows', 'Big initial JS', 'Slow first paint, SEO'],
      ['Helps metric', 'INP', 'INP', 'INP, bundle size', 'INP, memory', 'INP, memory', 'LCP', 'LCP, SEO'],
      ['Effort', 'Low', 'Low (per component)', 'Medium for old apps, none for new', 'Trivial', 'Medium', 'Low-medium', 'High (architecture)'],
      ['Risk', 'Low', 'Stale views if you mutate inputs', 'Plain fields stop updating', 'Low', 'Find-in-page, a11y', 'Loading flicker', 'Server/browser differences'],
      ['Try it', 'First', 'Second (with signals)', 'New apps: default', 'Always', 'Lists of 500+ rows', 'Routes and heavy widgets', 'Public, SEO-sensitive pages'],
    ],
    best: [
      { name: 'computed() / signals in templates', when: 'Always. The recommended default for derived values; replaces most "method in template" and many pure pipes.' },
      { name: 'OnPush', when: 'Every new component (it is cheap to write and the safe default); essential in zone apps.' },
      { name: 'Zoneless', when: 'New apps (default) and old apps once they use signals/OnPush consistently. Removes whole classes of wasted ticks.' },
      { name: 'Real @for track', when: 'Every list whose data is re-fetched or reordered. Use the business id.' },
      { name: 'Virtual scroll or pagination', when: 'More than a few hundred rows. Prefer pagination when users search or print.' },
      { name: 'Lazy routes and @defer', when: 'Initial bundle is over budget; routes and widgets are rarely used.' },
      { name: 'SSR / SSG', when: 'Public pages and slow mobile first paint (see the rendering chapter).' },
    ],
  },
  decide: {
    title: 'What should I fix first?', start: 'q1',
    nodes: {
      q1: { q: 'Is the problem when the page <b>loads</b> or when you <b>interact</b> (type, click, scroll)?', a: [['Loading is slow', 'q2'], ['Interactions are laggy', 'q4'], ['Content jumps around', 'rCls']] },
      q2: { q: 'In the Network panel, is your initial JavaScript over about 300 KB gzip?', a: [['Yes', 'rSplit'], ['No', 'q3']] },
      q3: { q: 'Does content appear only after an API call that starts after JS runs?', a: [['Yes', 'rSsr'], ['No: the hero image or fonts are late', 'rImg']] },
      q4: { q: 'Is the slow thing a list or table with hundreds or thousands of rows?', a: [['Yes', 'rVirt'], ['No', 'q5']] },
      q5: { q: 'In the Angular DevTools profiler, does a typing event check many unrelated components?', a: [['Yes', 'rOnPush'], ['No, one template is simply expensive', 'rHeavy']] },
      rCls: { r: 'Reserve space', why: 'Use <code>NgOptimizedImage</code> with width/height or <code>fill</code>, skeletons of the final size, nothing inserted above existing content, fix font swap.' },
      rSplit: { r: 'Analyse and split the bundle', why: 'Run the analyser, lazy-load routes, wrap heavy widgets in <code>@defer</code>, replace big libraries, set <code>budgets</code>.' },
      rSsr: { r: 'Move data earlier: resolver, SSR/SSG with transfer cache', why: 'Remove the HTML to JS to API waterfall so real content is in the first response or fetched in parallel.' },
      rImg: { r: 'Optimise the LCP image and fonts', why: '<code>ngSrc</code> + <code>priority</code>, right size via a loader, self-hosted subset fonts with <code>font-display: swap</code>.' },
      rVirt: { r: 'Virtualise (or paginate) the list', why: 'CDK virtual scroll renders only visible rows. Also fix <code>track</code> and keep rows OnPush.' },
      rOnPush: { r: 'Make the hot subtree OnPush with signals (or go zoneless)', why: 'Views that read only unchanged signals are skipped by the tree walk.' },
      rHeavy: { r: 'Make it cheaper or non-urgent', why: 'Replace the method with <code>computed()</code>, precompute in the service, defer with <code>@defer</code>, or move the work to a Web Worker or the server.' },
    },
  },

  // ---------------------------------------------------------------- budget
  cost: {
    measure: { suffix: ' ms', per: ' estimated', unit: 'ms' },
    tipsTitle: 'Budget rules of thumb',
    note: 'Simple model for planning, not a prediction. Download = KB × 8 ÷ Mbps. Parse/execute is about 1.5 ms per KB of gzip JS on a mid-range phone (about 4× faster on a laptop). Round trips = number × RTT. Verify with Lighthouse and the Performance panel on a real device.',
    intro: 'Two budgets in one: <b>page load</b> (initial bundle and network) and <b>interaction</b> (views checked × cost per view). Enter your app\'s numbers and compare with the targets: load under about 2.5 s, interaction under 200 ms (aim for under 100 ms).',
    inputs: [
      { id: 'kb', label: 'Initial JavaScript (gzip)', min: 50, max: 3000, val: 450, log: true, unit: 'KB' },
      { id: 'mbps', label: 'Network speed', min: 0.5, max: 50, val: 4, log: true, unit: 'Mbps' },
      { id: 'rtt', label: 'Round-trip time to server', min: 20, max: 800, val: 150, log: true, unit: 'ms' },
      { id: 'trips', label: 'Sequential round trips before content (HTML, JS, API...)', min: 1, max: 8, val: 4, unit: 'trips' },
      { id: 'views', label: 'Views checked per interaction', min: 1, max: 5000, val: 600, log: true, unit: 'views' },
      { id: 'ms', label: 'Average cost of checking one view', min: 0.01, max: 5, val: 0.12, log: true, unit: 'ms' },
      { id: 'skip', label: 'Share of views skipped after OnPush/signals', min: 0, max: 99, val: 85, unit: '%' },
    ],
    plans: [
      { name: 'Page load: one big bundle', note: 'everything shipped on the first page', items: [
        { label: 'Download JavaScript', unit: 'ms', price: 1, qty: v => v.kb * 8 / v.mbps },
        { label: 'Parse and execute JavaScript', unit: 'ms', price: 1, qty: v => v.kb * 1.5 },
        { label: 'Network round trips', unit: 'ms', price: 1, qty: v => v.trips * v.rtt },
      ] },
      { name: 'Page load: lazy routes, 40% initial', note: 'route splitting and @defer, 40% of JS up front', items: [
        { label: 'Download JavaScript', unit: 'ms', price: 1, qty: v => v.kb * 0.4 * 8 / v.mbps },
        { label: 'Parse and execute JavaScript', unit: 'ms', price: 1, qty: v => v.kb * 0.4 * 1.5 },
        { label: 'Network round trips', unit: 'ms', price: 1, qty: v => v.trips * v.rtt },
      ] },
      { name: 'Page load: SSR/SSG + lazy', note: 'content in the first HTML; JS loads after', items: [
        { label: 'HTML round trip (content already inside)', unit: 'ms', price: 1, qty: v => v.rtt * 2 },
        { label: 'Download HTML + CSS (about 40 KB)', unit: 'ms', price: 1, qty: v => 40 * 8 / v.mbps },
      ] },
      { name: 'Interaction: Default, all checked', noBest: true, note: 'before optimising', items: [
        { label: 'Check views per interaction', unit: 'ms', price: 1, qty: v => v.views * v.ms },
      ] },
      { name: 'Interaction: OnPush + signals', noBest: true, note: 'only dirty views are checked', items: [
        { label: 'Remaining checked views', unit: 'ms', price: 1, qty: v => v.views * (1 - v.skip / 100) * v.ms },
      ] },
    ],
    tips: [
      'Mid-range phones are about 4 to 6 times slower than a developer laptop. Multiply local timings.',
      'Every KB of JavaScript costs download <b>and</b> CPU time; 100 KB of images costs only download. Cut JS first.',
      'Sequential round trips are expensive on mobile networks (150 ms or more each): remove waterfalls before shaving bytes.',
      'Aim at under 100 ms of your own work per interaction so the browser has room for style, layout and paint inside 200 ms.',
      'Put the budget in <code>angular.json</code> so the build fails when it grows; reviewing KB by eye does not scale.',
    ],
  },

  // ---------------------------------------------------------------- try it
  playground: [
    {
      title: 'Count the work: method vs computed vs pure pipe',
      desc: 'Three ways to show the same total. A button changes an <b>unrelated</b> signal (<code>ticks</code>), which re-checks the view. Press it several times, then "Show counts": the method re-ran on every check (twice per check in dev mode because of the extra <code>checkNoChanges</code> pass), the <code>computed</code> and the pure pipe ran once. Then press "Add price" to see them recompute when their input really changes.',
      try: ['Click "Unrelated change" five times, then "Show counts".', 'Click "Add price" and show counts again: computed and pipe now ran once more.', 'Change <code>addPrice</code> to mutate with <code>push</code> instead of creating a new array and see what the pure pipe does.', 'Make the method do a loop of 100,000 iterations and feel the cost.'],
      code: `import { Component, signal, computed, Pipe, PipeTransform } from '@angular/core';

const calls = { method: 0, computed: 0, pipe: 0 };

@Pipe({ name: 'sum' })
export class SumPipe implements PipeTransform {
  transform(items: number[]) { calls.pipe++; return items.reduce((a, b) => a + b, 0); }
}

@Component({
  selector: 'app-root',
  imports: [SumPipe],
  template: \`
    <p>method: {{ sumMethod() }} | computed: {{ sum() }} | pipe: {{ prices() | sum }}</p>
    <button (click)="ticks.update(t => t + 1)">Unrelated change ({{ ticks() }})</button>
    <button (click)="addPrice()">Add price</button>
    <button (click)="show()">Show counts</button>
    <pre>{{ report() }}</pre>
  \`,
})
export class App {
  prices = signal([10, 20, 30]);
  ticks = signal(0);
  report = signal('(press Show counts)');
  sum = computed(() => { calls.computed++; return this.prices().reduce((a, b) => a + b, 0); });
  sumMethod() { calls.method++; return this.prices().reduce((a, b) => a + b, 0); }
  addPrice() { this.prices.update(p => [...p, 5]); }
  show() { this.report.set('method ran ' + calls.method + ', computed ran ' + calls.computed + ', pipe ran ' + calls.pipe); console.log(this.report()); }
}` },
    {
      title: 'Default vs OnPush: how many checks?',
      desc: 'Two identical children get the same constant input. The parent has a counter signal. Each child\'s template calls a method that counts how often the view is checked. The <b>Default</b> child is checked on every parent refresh; the <b>OnPush</b> child is skipped because its input did not change and nothing inside it is dirty.',
      try: ['Click "Parent change" 5 times, then "Show checks".', 'Give the OnPush child an input that changes each click (<code>[label]="count()"</code>) and see it get checked again.', 'Add a signal read inside the OnPush child: it will be refreshed when that signal changes, with no parent involvement.', 'Switch the Default child to OnPush.'],
      code: `import { Component, ChangeDetectionStrategy, signal, input } from '@angular/core';

const checks = { dflt: 0, onpush: 0 };

@Component({
  selector: 'app-default',
  template: '<span>Default child: {{ label() }} {{ tick() }}</span>',
})
export class DefaultChild {
  label = input('A');
  tick() { checks.dflt++; return ''; }
}

@Component({
  selector: 'app-onpush',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<span>OnPush child: {{ label() }} {{ tick() }}</span>',
})
export class PushChild {
  label = input('B');
  tick() { checks.onpush++; return ''; }
}

@Component({
  selector: 'app-root',
  imports: [DefaultChild, PushChild],
  template: \`
    <button (click)="count.update(c => c + 1)">Parent change ({{ count() }})</button>
    <button (click)="report.set('Default child checked ' + c.dflt + 'x, OnPush child checked ' + c.onpush + 'x')">Show checks</button>
    <p><app-default label="constant" /></p>
    <p><app-onpush label="constant" /></p>
    <p>{{ report() }}</p>
  \`,
})
export class App {
  count = signal(0);
  report = signal('');
  c = checks;
}` },
    {
      title: '@for track: identity vs id',
      desc: 'A "Refresh from server" button replaces every item with a <b>new object that has the same id</b> (exactly what an HTTP refetch does). With <code>track item</code> (identity) every row component is destroyed and rebuilt; with <code>track item.id</code> the rows are reused. The counter counts constructed row components.',
      try: ['Mode "identity": click Refresh 3 times and read the count (3 × 5 = 15 new rows plus the first 5).', 'Switch to "id" and click Refresh again: the count stops growing.', 'Type in an input inside a row (add one) and see that its text survives only with <code>track item.id</code>.', 'Try <code>track $index</code> and reorder the items to see the difference.'],
      code: `import { Component, signal, input } from '@angular/core';

let rowsCreated = 0;

@Component({
  selector: 'app-row',
  template: '<li>{{ item().name }}</li>',
})
export class Row {
  item = input.required<{ id: number; name: string }>();
  constructor() { rowsCreated++; }
}

@Component({
  selector: 'app-root',
  imports: [Row],
  template: \`
    <label><input type="radio" name="m" [checked]="byId()" (change)="byId.set(true)"> track item.id</label>
    <label><input type="radio" name="m" [checked]="!byId()" (change)="byId.set(false)"> track item (identity)</label>
    <button (click)="refresh()">Refresh from server</button>
    <button (click)="shown.set(rowsCreated)">Show rows constructed</button>
    <p>Rows constructed so far: {{ shown() }}</p>
    <ul>
      @if (byId()) {
        @for (i of items(); track i.id) { <app-row [item]="i" /> }
      } @else {
        @for (i of items(); track i) { <app-row [item]="i" /> }
      }
    </ul>
  \`,
})
export class App {
  byId = signal(true);
  shown = signal(0);
  items = signal(this.make());
  make() { return [1, 2, 3, 4, 5].map(id => ({ id, name: 'Product ' + id })); }
  refresh() { this.items.set(this.make()); }
}` },
  ],

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Make a small shop app measurable and fast: set a budget, analyse the bundle, split a route, fix a template, use <code>NgOptimizedImage</code>, and record real-user Web Vitals.',
    arch: 'Angular CLI app (standalone, zoneless), <code>angular.json</code> budgets, esbuild bundle analyzer, <code>NgOptimizedImage</code>, <code>web-vitals</code>, Lighthouse.',
    verify: [
      'A production build that exceeds the budget prints a warning or error.',
      'The analyzer report lets you name the three largest packages.',
      'Loading the home page no longer downloads the reports chunk (Network panel).',
      'The hero image has <code>fetchpriority="high"</code> and no layout shift.',
      'LCP, INP and CLS values reach your endpoint or console after you interact and leave the page.',
      'Lighthouse (mobile preset, production build) improves versus your first run.',
    ],
    steps: [
      { t: 'Take a baseline', d: 'Always measure a production build, never <code>ng serve</code>.',
        shell: 'ng new perf-lab --style=css --routing --ssr=false\ncd perf-lab\nng generate component reports\nng build --stats-json\nnpx http-server dist/perf-lab/browser -p 4173\n# DevTools > Lighthouse > Mobile > Analyze page load (save the numbers)\n# upload dist/perf-lab/stats.json to https://esbuild.github.io/analyze/' },
      { t: 'Add budgets', d: 'Fail the build when the initial bundle grows past your target.',
        config: '// angular.json, under projects.perf-lab.architect.build.configurations.production\n"budgets": [\n  { "type": "initial", "maximumWarning": "250kB", "maximumError": "400kB" },\n  { "type": "anyComponentStyle", "maximumWarning": "4kB", "maximumError": "8kB" }\n]' },
      { t: 'Lazy-load a route', d: 'Replace an eager import with <code>loadComponent</code>. The chunk is only fetched when the route is visited.',
        code: `// app.routes.ts
import { Routes } from '@angular/router';
import { Home } from './home/home';

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'reports', loadComponent: () => import('./reports/reports').then(m => m.Reports) },
];` },
      { t: 'Fix a slow template', d: 'Replace a method with <code>computed()</code>, give <code>@for</code> a real key, make the component OnPush.',
        code: `// products.ts
import { Component, ChangeDetectionStrategy, computed, input } from '@angular/core';

@Component({
  selector: 'app-products',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`
    @for (p of cheap(); track p.id) { <li>{{ p.name }} {{ p.price }}</li> }
  \`,
})
export class Products {
  products = input.required<{ id: number; name: string; price: number }[]>();
  max = input(100);
  cheap = computed(() => this.products().filter(p => p.price < this.max()));
}` },
      { t: 'Optimise the hero image', d: 'Use <code>ngSrc</code> with size and <code>priority</code> for the LCP image.',
        code: `// home.ts
import { Component } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';

@Component({
  selector: 'app-home',
  imports: [NgOptimizedImage],
  template: \`<img ngSrc="hero.jpg" width="1200" height="600" priority alt="Summer sale" />\`,
})
export class Home {}` },
      { t: 'Record real-user Web Vitals', d: 'Start measuring in <code>main.ts</code>. Send to your own endpoint with <code>sendBeacon</code>.',
        shell: 'npm install web-vitals',
        code: `// main.ts (after bootstrapApplication)
import { onLCP, onINP, onCLS } from 'web-vitals';
const send = (m: { name: string; value: number; id: string }) =>
  navigator.sendBeacon('/vitals', JSON.stringify(m));
onLCP(send); onINP(send); onCLS(send);` },
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'Heavy method call in a template', symptom: 'Typing lags; the profiler shows the same component taking 40 ms per tick.', cause: 'The method runs on every check of the view (twice in dev), even when its inputs did not change.', fix: 'Use <code>computed()</code>, a pure pipe or precomputed data; make the component OnPush.' },
    { t: '@for tracked by object identity', symptom: 'After every refresh, row inputs lose focus and text; scroll jumps; memory churn.', cause: '<code>track item</code> sees new objects from the API as new items, destroying and rebuilding every row view.', fix: '<code>track item.id</code> with a stable business id.' },
    { t: 'Mutating an input or array in place under OnPush', symptom: 'The screen does not update after <code>list.push(x)</code>.', cause: 'OnPush and pure pipes compare references; the same array reference means "no change".', fix: 'Create new arrays/objects (<code>[...list, x]</code>) or use signals (<code>list.update(...)</code>).' },
    { t: 'Plain field changed in a timer (zoneless)', symptom: 'Value changes in the debugger but the UI never updates.', cause: 'Zoneless apps only refresh for signals, template events, async pipe, markForCheck.', fix: 'Store state in a <code>signal</code>.' },
    { t: 'LCP image lazy-loaded', symptom: 'LCP 4 s on a page that downloads quickly.', cause: 'The hero image has <code>loading="lazy"</code> or no priority, so the browser fetches it late.', fix: '<code>NgOptimizedImage</code> with <code>priority</code> on the LCP image only; set width and height.' },
    { t: 'Everything in the initial bundle', symptom: 'Initial JS over 1 MB; budget warnings ignored.', cause: 'Eager imports of every feature route and a heavy chart/editor library used on one screen.', fix: '<code>loadComponent</code>/<code>loadChildren</code>, <code>@defer</code> for widgets, replace big libraries; set an error budget.' },
    { t: 'Profiling the dev server', symptom: 'Numbers look terrible and differ from production.', cause: 'Dev mode runs extra checks (checkNoChanges, assertions) and unminified code.', fix: 'Use Angular DevTools to find the hot component, but confirm timings on a production build.' },
    { t: 'Unreleased subscriptions and listeners', symptom: 'The tab gets slower after navigating around for an hour; heap snapshots show many old component instances.', cause: '<code>subscribe()</code> on a long-lived stream, <code>addEventListener</code> or <code>setInterval</code> with no cleanup.', fix: '<code>takeUntilDestroyed()</code>, <code>DestroyRef.onDestroy</code>, effect <code>onCleanup</code>, or <code>async</code> pipe/<code>toSignal</code>.' },
    { t: 'Third-party script blocks interaction', symptom: 'INP is poor only on pages with the chat widget.', cause: 'A tag manager or widget runs long tasks on the main thread.', fix: 'Load after interaction or idle (<code>@defer (on idle)</code>), audit what it does, or sandbox it in a worker/iframe.' },
  ],
  checklist: [
    'LCP, INP and CLS are measured in production (field data), not only in the lab.',
    '<code>budgets</code> in <code>angular.json</code> fail the build on a large initial bundle.',
    'Every feature route is lazy; heavy widgets use <code>@defer</code>.',
    'Components are OnPush (or the app is zoneless) and derived values use <code>computed()</code>.',
    'No real work in template method calls; no new object/array literals in bindings.',
    'Every <code>@for</code> has <code>track</code> by a stable id.',
    'The LCP image uses <code>NgOptimizedImage</code> with <code>priority</code>; all images have dimensions.',
    'Subscriptions, listeners, timers and third-party widgets are cleaned up on destroy.',
    'Lists above a few hundred rows are paginated or virtualised.',
  ],
  quiz: [
    { q: 'What does an OnPush view skip, compared with a Default view?', a: ['Event listeners', 'Being re-checked when its parent is checked, unless it is dirty', 'The template compiler', 'Dependency injection'], c: 1, why: 'OnPush views are only checked when an input reference changed, an event/async pipe/markForCheck made them dirty, or a signal they read changed.' },
    { q: 'You have <code>{{ expensive(items) }}</code> in a template. Best fix?', a: ['Add <code>setTimeout</code>', 'Replace with <code>computed()</code> over a signal', 'Turn on production mode only', 'Call it in the constructor and ignore updates'], c: 1, why: 'computed() is memoised: it recalculates only when a signal it read changed, not on every change-detection check.' },
    { q: 'Why is <code>track item</code> bad after an HTTP refetch?', a: ['It throws NG0100', 'New objects with the same id count as new items, so all row views are rebuilt', 'It disables OnPush', 'It breaks the router'], c: 1, why: 'Identity tracking cannot match new objects to old rows; use track item.id.' },
    { q: 'Which is true of the LCP image with NgOptimizedImage?', a: ['Mark it lazy to save bandwidth', 'Use the priority attribute so it is preloaded with high fetch priority', 'Omit width and height', 'Convert it to a base64 string in the template'], c: 1, why: '<code>priority</code> makes it eager, adds fetchpriority=high and (with SSR) a preload hint. Width and height are required to avoid layout shift.' },
    { q: 'In a zoneless app, a <code>setTimeout</code> changes a plain class field. What happens?', a: ['The view updates', 'The view does not update', 'An error is thrown', 'The timer is cancelled'], c: 1, why: 'Zoneless refreshes only for signals, template events, async pipe, markForCheck. Use a signal.' },
    { q: 'Where do you set a build-time size limit for the initial bundle?', a: ['<code>package.json</code> scripts', '<code>budgets</code> in <code>angular.json</code>', '<code>tsconfig.json</code>', '<code>polyfills.ts</code>'], c: 1, why: 'Budgets of type initial/anyComponentStyle/bundle warn or fail the build.' },
    { q: 'Why not judge performance on <code>ng serve</code> timings?', a: ['It is always faster', 'Dev mode adds checkNoChanges and unminified code, so numbers differ from production', 'It disables signals', 'It uses a different browser'], c: 1, why: 'Use dev mode and Angular DevTools to find the hot component, then confirm on a production build.' },
    { q: 'Which cleans up a subscription automatically when a component is destroyed?', a: ['<code>take(1)</code> always', '<code>takeUntilDestroyed()</code>', '<code>shareReplay()</code>', '<code>startWith()</code>'], c: 1, why: 'takeUntilDestroyed completes the stream on destroy (in an injection context or with a DestroyRef).' },
  ],
});

BOOK.add({
  id: 'defer-lazy', part: 13, order: 2, icon: '⏳', minutes: 40,
  title: '@defer & lazy loading',
  tagline: 'Load code only when it is needed: @defer triggers and prefetch, placeholder/loading/error blocks, lazy routes and preloading.',
  summary: '<code>@defer</code> is a template block that tells the compiler to move the <b>components, directives and pipes used only inside it</b> into a separate JavaScript chunk and to load it on a trigger (idle, viewport, interaction, hover, a timer, a condition). Together with lazy routes and a preloading strategy it is the main tool for a small initial bundle and a fast first paint.',
  analogy: 'A restaurant kitchen. Lazy loading is <b>not cooking the dessert until someone orders it</b>. <code>@placeholder</code> is the menu card shown meanwhile, <code>@loading</code> is "your dessert is on its way", <code>prefetch</code> is the cook who starts the cake batter when you glance at the dessert menu so it is ready the instant you say yes.',
  points: [
    '<code>@defer</code> splits <b>standalone</b> components, directives and pipes used only inside the block into a lazy chunk, at build time.',
    'Triggers: <code>on idle</code> (default), <code>viewport</code>, <code>interaction</code>, <code>hover</code>, <code>immediate</code>, <code>timer(Nms)</code>, <code>when expr</code>. Each also works as <code>prefetch on ...</code> / <code>prefetch when ...</code>.',
    '<code>@placeholder</code> (shown before), <code>@loading</code> (while fetching), <code>@error</code> (if the chunk fails). <code>minimum</code> and <code>after</code> timers stop flicker.',
    '<b>Prefetch and show are separate</b>: fetch the chunk early (<code>prefetch on idle</code>) but render later (<code>on interaction</code>).',
    'Do not defer what is <b>above the fold</b> or the LCP element: it delays the metric you want to improve.',
    'Routes: <code>loadComponent</code> / <code>loadChildren</code> are lazy; <code>withPreloading(PreloadAllModules)</code> or a custom strategy fetches them in the background.',
    'A deferred dependency that is also referenced elsewhere in the same file <b>stays eager</b>; the compiler tells you in dev builds only indirectly (bundle did not shrink), so check the analyser.',
  ],
  read: [
    { h: 'Why lazy loading, and the two tools', p: `
      <p>Every component you import eagerly is in the <b>initial bundle</b>: it is downloaded and executed before the first page can render. Most of an app is not needed for the first screen: the admin area, a chart, a rich-text editor, a map, a comment section. Angular gives you two levels of laziness:</p>
      <table><tr><th>Tool</th><th>Granularity</th><th>Trigger</th><th>Typical use</th></tr>
      <tr><td><b>Lazy routes</b> (<code>loadComponent</code>, <code>loadChildren</code>)</td><td>A page or a whole feature area</td><td>Navigation to the route (or a preloading strategy)</td><td>Everything behind a URL</td></tr>
      <tr><td><b><code>@defer</code></b></td><td>Part of a template</td><td>Idle, viewport, click, hover, timer, condition</td><td>Heavy widgets, below-the-fold sections, rarely used panels, third-party embeds</td></tr>
      <tr><td><code>import()</code> in code</td><td>Any module or function</td><td>You call it</td><td>Libraries (<code>await import('xlsx')</code>), non-UI code</td></tr></table>
      <p>All three rely on the bundler (esbuild in the application builder) turning each dynamic <code>import()</code> into a separate chunk file with a hashed name. The chapter explains how <code>@defer</code> arranges that automatically.</p>` },
    { h: '@defer syntax: triggers and prefetch', p: `
      <p>A block with the minimal form defers on idle (when the browser is free):</p>
<pre><code>@defer {
  &lt;app-comments [postId]="post().id" /&gt;
}</code></pre>
      <p>You choose when with <code>on</code> (a list of triggers; the first one that fires wins) and <code>when</code> (a boolean expression), and you can fetch earlier with <code>prefetch</code>:</p>
      <table><tr><th>Trigger</th><th>Fires when</th><th>Notes</th></tr>
      <tr><td><code>on idle</code></td><td>The browser reports idle (<code>requestIdleCallback</code>)</td><td>The default. Good for "needed soon but not now"</td></tr>
      <tr><td><code>on viewport</code></td><td>The placeholder (or a referenced element) scrolls into view (<code>IntersectionObserver</code>)</td><td>Below-the-fold sections. Needs a single-root-element <code>@placeholder</code> or an explicit reference <code>on viewport(ref)</code></td></tr>
      <tr><td><code>on interaction</code></td><td>Click or keydown on the placeholder or on a reference element</td><td><code>on interaction(btn)</code> with a template variable <code>#btn</code></td></tr>
      <tr><td><code>on hover</code></td><td>Mouse hover or focus on the placeholder/reference</td><td>Hover gives the chunk a head start before the click</td></tr>
      <tr><td><code>on immediate</code></td><td>As soon as rendering starts</td><td>Splits the chunk but loads it at once (no waiting for idle)</td></tr>
      <tr><td><code>on timer(2s)</code></td><td>After a delay (ms or s)</td><td>Staggering non-critical content</td></tr>
      <tr><td><code>when cond()</code></td><td>The expression first becomes true</td><td>One-way: once loaded it does not go back if the condition turns false again</td></tr></table>
<pre><code>&lt;button #show&gt;Show reviews&lt;/button&gt;

@defer (on interaction(show); prefetch on idle) {
  &lt;app-reviews [productId]="id()" /&gt;
} @placeholder (minimum 300ms) {
  &lt;p&gt;Reviews are hidden&lt;/p&gt;
} @loading (after 120ms; minimum 500ms) {
  &lt;app-spinner /&gt;
} @error {
  &lt;p&gt;Could not load reviews. &lt;button (click)="retry()"&gt;Retry&lt;/button&gt;&lt;/p&gt;
}</code></pre>
      <p><b>Trigger vs prefetch.</b> The plain trigger decides when the deferred content is <i>rendered</i>; <code>prefetch</code> decides when the <i>chunk is downloaded</i>. Splitting them is the pro move: <code>@defer (on viewport; prefetch on idle)</code> downloads in the background, and rendering is instant when the user scrolls there. If you give no prefetch trigger, the chunk is fetched when the main trigger fires.</p>
      <p>Placeholder blocks are optional for <code>idle</code>, <code>immediate</code>, <code>timer</code> and <code>when</code>, but required (or a reference element) for <code>viewport</code>, <code>interaction</code> and <code>hover</code>, because those need an element to watch.</p>` },
    { h: '@placeholder, @loading, @error and flicker control', p: `
      <p>A <code>@defer</code> block has up to four states. Only one is shown at a time:</p>
      <ol>
        <li><b>Placeholder</b> (initial): shown from first render until the trigger fires. Its content is <i>not</i> deferred: it is in the main bundle, so keep it tiny (a skeleton, text, a button). <code>@placeholder (minimum 500ms)</code> keeps it on screen at least 500 ms once shown, to avoid flashing it for a moment if the chunk is already cached.</li>
        <li><b>Loading</b>: shown while the chunk downloads (after the trigger). <code>@loading (after 100ms; minimum 1s)</code>: <code>after</code> waits before showing it at all (if the chunk arrives within 100 ms no spinner ever appears), <code>minimum</code> keeps it for at least that long once shown. Like placeholder, its content is in the main bundle.</li>
        <li><b>Complete</b>: the deferred content, rendered when the chunk is ready.</li>
        <li><b>Error</b>: the dynamic import failed (network, deploy mismatch). Show a retry message. There is no automatic retry; a hard reload loads fresh HTML that references the new chunk names.</li>
      </ol>
      <p>The <code>minimum</code>/<code>after</code> timers are about <b>perceived performance</b>: a spinner that flashes for 30 ms looks worse than none. A common default: <code>@loading (after 150ms; minimum 400ms)</code>.</p>
      <p>Content inside a deferred block is created only once and never destroyed when the trigger condition changes; once loaded, a block stays loaded. Inputs bound inside the block are live as normal, so passing signals into a deferred child works the usual way.</p>` },
    { h: 'How the compiler splits the chunks (inside)', p: `
      <p>This is the part people think is magic. It happens at <b>compile time</b>:</p>
      <ol>
        <li>The Angular compiler parses the template and finds a <code>@defer</code> block. It analyses which <b>standalone components, directives and pipes</b> are used <i>only inside</i> that block (and are listed in the component's <code>imports</code>).</li>
        <li>Those dependencies are <b>removed from the eager imports</b> of the file and replaced by a <b>dependency resolver function</b> that dynamically imports them: <code>() =&gt; [import('./reviews').then(m =&gt; m.Reviews)]</code>. The compiled template calls the runtime instruction <code>ɵɵdefer(...)</code> with that function plus the trigger instructions (<code>ɵɵdeferOnIdle</code>, <code>ɵɵdeferPrefetchOnViewport</code>, ...). You can see these names in the compiler output.</li>
        <li>The bundler sees the dynamic <code>import()</code> and emits a <b>separate chunk</b> for that file and its exclusive dependencies. Shared code (used by both the main bundle and the lazy chunk) goes to a shared chunk or stays in main.</li>
        <li>At runtime, the trigger (an idle callback, an <code>IntersectionObserver</code>, a listener on the placeholder element, a timer, or an effect-like check of the <code>when</code> expression) calls the resolver, the browser fetches the chunk (the builder also emits <code>modulepreload</code> hints for chunks the first route needs, not for deferred ones), Angular renders the <code>@loading</code> block meanwhile and then creates the real content in a new embedded view.</li>
      </ol>
      <p><b>Conditions for splitting to happen:</b></p>
      <ul>
        <li>The dependency must be <b>standalone</b> (not declared in an NgModule that is imported eagerly).</li>
        <li>It must <b>not be referenced outside the defer block</b> in the same component template or class (for example imported only to use in a <code>viewChild</code> type, or used in another non-deferred spot). If it is, it stays eager and the block just delays rendering.</li>
        <li>Dependencies provided through <code>imports</code> of the <b>same</b> component only; a component imported by a parent module chain somewhere else eagerly is not split.</li>
      </ul>
      <p><b>How to verify:</b> build, open the analyser report or just look at the build output table: lazy chunks are listed by name with their size; the initial total should shrink. If it did not, something eager still imports the component.</p>
      <p><b>Dev server and tests:</b> in dev, deferral still works (chunks are served separately). In unit tests, defer blocks render the placeholder by default with the <code>DeferBlockBehavior</code> test setting (<code>Playthrough</code> for real triggers, <code>Manual</code> to control states with <code>fixture.getDeferBlocks()</code> and <code>render(DeferBlockState.Complete)</code>).</p>
      <p><b>SSR:</b> on the server, <code>@defer</code> renders the <b>placeholder</b> only (triggers like viewport and interaction need a browser); the deferred content loads on the client. With <b>incremental hydration</b> (see the hydration chapter) you can render the deferred content on the server too and hydrate it later with <code>hydrate on ...</code> triggers.</p>` },
    { h: 'Lazy routes and the router chunking', p: `
      <p>The router splits code at the <b>route</b> level with two properties:</p>
<pre><code>export const routes: Routes = [
  { path: '', component: Home },                                   // eager: in main
  { path: 'reports',
    loadComponent: () =&gt; import('./reports/reports').then(m =&gt; m.Reports) },   // one lazy component
  { path: 'admin',
    loadChildren: () =&gt; import('./admin/admin.routes').then(m =&gt; m.ADMIN_ROUTES) }, // a lazy feature area with its own routes
];

// a default export lets you drop the .then:
{ path: 'help', loadComponent: () =&gt; import('./help/help') }   // help.ts has: export default class Help {}</code></pre>
      <p><b>Inside:</b> when a navigation matches a lazy route, the router runs the <code>import()</code>, waits for it (this is part of the navigation, before guards and resolvers that need the component run), caches the result on the route config (so second visit is instant), and, for <code>loadChildren</code>, also creates an <b>environment injector</b> for the child routes, so providers declared in the lazy routes' <code>providers: []</code> live only in that area.</p>
      <p><b>Preloading</b> fetches lazy routes in the background after the first render so later navigations feel instant:</p>
<pre><code>provideRouter(routes, withPreloading(PreloadAllModules))   // fetch every lazy route when idle: simple, can waste data

// custom strategy: preload only routes marked data: { preload: true }
@Injectable({ providedIn: 'root' })
export class SelectivePreload implements PreloadingStrategy {
  preload(route: Route, load: () =&gt; Observable&lt;unknown&gt;): Observable&lt;unknown&gt; {
    return route.data?.['preload'] ? load() : of(null);
  }
}
provideRouter(routes, withPreloading(SelectivePreload))</code></pre>
      <p>Strategies you will meet: <code>NoPreloading</code> (the default), <code>PreloadAllModules</code>, a custom one (network-aware: skip on <code>navigator.connection.saveData</code>; on-hover or when-link-visible via community libraries). Playground 2 builds a custom strategy.</p>` },
    { h: '@defer vs lazy route vs import(): choosing', p: `
      <ul>
        <li><b>Whole page or area</b> behind a URL: lazy route. Users expect a navigation delay, and the router handles loading state, guards and errors.</li>
        <li><b>Heavy widget inside a page</b> (chart, editor, map, PDF viewer): <code>@defer</code> with <code>on viewport</code> or <code>on interaction</code> and <code>prefetch on idle</code>.</li>
        <li><b>Below-the-fold sections</b> (reviews, related products, footer widgets): <code>@defer (on viewport)</code> with a fixed-height placeholder (avoids layout shift).</li>
        <li><b>Modal or drawer content</b>: <code>@defer (when open())</code> with <code>prefetch on hover</code> of the button that opens it.</li>
        <li><b>Third-party embeds</b> (chat widget, video player): <code>@defer (on interaction; prefetch on idle)</code> with a "Click to load" facade.</li>
        <li><b>Libraries used in code paths</b> (PDF export, spreadsheet parsing): <code>await import('lib')</code> inside the click handler.</li>
        <li><b>Above the fold / LCP:</b> do not defer. It adds a chunk request after the first render, which delays LCP.</li>
      </ul>
      <p><b>Layout shift:</b> an empty placeholder that is smaller than the final content pushes everything down when the content arrives (CLS). Give placeholders the same height (min-height or a skeleton).</p>` },
    { h: 'Pitfalls of deferring and loading states', p: `
      <ul>
        <li><b>Deferring too much:</b> 40 tiny defer blocks mean 40 small requests; HTTP/2 helps, but each has latency and a flash of placeholder. Defer <i>meaningful</i> weight (tens of KB), not every component.</li>
        <li><b>Chunk waterfalls:</b> a deferred component whose own template defers another one, which fetches data in its constructor... each step starts only after the previous. Prefetch early and fetch data in parallel.</li>
        <li><b>Stale deploys:</b> a user has the old HTML open; you deploy; the old chunk file names are gone and the lazy import returns 404 (<code>ChunkLoadError</code>-style failure). Keep old assets for a while (versioned folders, retention), show the <code>@error</code> block with a reload button, and consider a "new version available" prompt.</li>
        <li><b>Accessibility:</b> placeholder and loading blocks must be meaningful for screen readers (<code>aria-busy</code>, live regions for results) and keyboard users: do not defer something the user is already focused on.</li>
        <li><b>SEO and SSR:</b> crawlers only see what the server rendered: the placeholder. Do not defer content that must be indexed unless you use incremental hydration/SSR of the deferred block.</li>
        <li><b>Tests</b> need an explicit defer behaviour (see above) or they only ever see the placeholder.</li>
      </ul>` },
  ],
  terms: [
    ['@defer', 'Template block whose exclusive dependencies are moved to a lazy chunk and rendered on a trigger.'],
    ['Trigger', 'The event that renders a deferred block: <code>idle</code>, <code>viewport</code>, <code>interaction</code>, <code>hover</code>, <code>immediate</code>, <code>timer</code>, or <code>when</code> a condition.'],
    ['prefetch', 'A trigger list that downloads the chunk early without rendering, e.g. <code>prefetch on idle</code>.'],
    ['@placeholder', 'Content shown before the trigger. Lives in the main bundle; needs an element for viewport/interaction/hover triggers.'],
    ['@loading', 'Content shown while the chunk downloads. <code>after</code> delays showing it, <code>minimum</code> keeps it visible a minimum time.'],
    ['@error', 'Content shown if loading the chunk fails.'],
    ['Chunk', 'A separate JavaScript file produced by the bundler for a dynamic <code>import()</code>.'],
    ['Code splitting', 'Dividing the bundle into chunks that load on demand.'],
    ['Dependency resolver function', 'The function the compiler generates for a defer block: it dynamically imports the deferred components, directives and pipes.'],
    ['loadComponent', 'Router property returning <code>import()</code> of a standalone component; loaded when the route is activated.'],
    ['loadChildren', 'Router property that lazy-loads a set of child routes (and an environment injector for their providers).'],
    ['Preloading strategy', 'A router policy for fetching lazy routes in the background: <code>NoPreloading</code>, <code>PreloadAllModules</code>, or your own.'],
    ['IntersectionObserver', 'Browser API used by the viewport trigger to detect when an element enters view.'],
    ['Facade', 'A cheap stand-in (image + play button) that loads the heavy real thing on interaction.'],
    ['modulepreload', 'A link hint telling the browser to fetch and compile a module early; emitted by the build for chunks the first route needs.'],
  ],
  links: [
    ['angular.dev: Deferrable views', 'https://angular.dev/guide/templates/defer'],
    ['angular.dev: Lazy-loaded routes', 'https://angular.dev/guide/routing/loading-strategies'],
    ['angular.dev: Preloading with the router', 'https://angular.dev/api/router/PreloadingStrategy'],
    ['angular.dev: Incremental hydration', 'https://angular.dev/guide/incremental-hydration'],
    ['web.dev: Code splitting', 'https://web.dev/articles/reduce-javascript-payloads-with-code-splitting'],
  ],
  related: ['performance', 'routing', 'routing-advanced', 'hydration', 'compiler-ivy', 'build-tooling'],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'defer', title: 'Deferred block lifecycle', vb: [360, 520],
      labels: { sent: 'visitors', done: 'content shown', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      desc: 'A visitor sees the <b>placeholder</b>. When a trigger fires, the dependency resolver imports the chunk from the CDN (a network request), the <b>loading</b> block shows, then the real component renders. If the import fails, the <b>error</b> block shows.',
      normal: 'Normal day: triggers fire, chunks download, content appears.',
      zones: [{ label: 'Browser', x: 8, y: 8, w: 344, h: 330, tone: 'net' }, { label: 'Network', x: 8, y: 346, w: 344, h: 166, tone: 'ext' }],
      nodes: [
        { id: 'user', label: 'Visitor', sub: 'scrolls and clicks', icon: '🧑', x: 180, y: 46, kind: 'source', rate: 1.2,
          info: { what: 'A user who sees the page, scrolls and sometimes interacts.' } },
        { id: 'ph', label: '@placeholder', sub: 'in main bundle', icon: '🔲', x: 180, y: 120, conc: 10, cap: 20,
          info: { what: 'Rendered at first paint. Tiny, no heavy dependencies. A viewport trigger observes it; interaction/hover listen on it.', how: ['Give it the final height to avoid CLS'] } },
        { id: 'trig', label: 'Trigger', sub: 'idle/viewport/click', icon: '🎯', x: 180, y: 194, conc: 6, cap: 12,
          info: { what: 'The runtime watches the condition (idle callback, IntersectionObserver, listener, timer or <code>when</code> expression). When it fires, the loader starts.', how: ['<code>prefetch</code> triggers run the same loader earlier, without rendering'] } },
        { id: 'load', label: '@loading', sub: 'spinner (after N ms)', icon: '⏳', x: 70, y: 268, w: 96, conc: 6, cap: 10,
          info: { what: 'Shown while the chunk downloads, only if it takes longer than <code>after</code>, and at least <code>minimum</code> ms.' } },
        { id: 'comp', label: 'Heavy cmp', sub: 'chart / editor', icon: '📊', x: 290, y: 268, w: 96, kind: 'store', conc: 10, cap: 20,
          info: { what: 'The real component, created in a new embedded view when the chunk arrives.' } },
        { id: 'err', label: '@error', sub: 'retry message', icon: '⚠️', x: 180, y: 320, w: 96, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Shown when the dynamic import rejects: offline, a 404 for an old chunk after a deploy.', how: ['Offer a retry or reload button'] } },
        { id: 'res', label: 'Resolver fn', sub: 'import(...)', icon: '🧩', x: 180, y: 376, conc: 4, cap: 6,
          info: { what: 'The compiler-generated function that dynamically imports the deferred dependencies.' } },
        { id: 'cdn', label: 'CDN', sub: 'chunk-ABC123.js', icon: '🌐', x: 180, y: 452, kind: 'ext', conc: 4, cap: 3, sync: true,
          info: { what: 'Serves the hashed chunk file. Cached by the browser after first load.', how: ['<code>Cache-Control: immutable</code>'], breaks: ['Old chunk deleted after a deploy: 404'] } },
      ],
      links: [
        { from: 'user', to: 'ph', label: 'sees' },
        { from: 'ph', to: 'trig' },
        { from: 'trig', to: 'res', label: 'fire', via: [[180, 230], [180, 340]] },
        { from: 'res', to: 'cdn', sync: true, label: 'GET chunk' },
        { from: 'cdn', to: 'load', dash: true, via: [[70, 452]], label: 'wait' },
        { from: 'load', to: 'comp', label: 'ready', bend: -20 },
        { from: 'res', to: 'err', fail: true, label: 'rejected', via: [[290, 376], [290, 320]] },
      ],
      scenarios: [
        { id: 'slow', label: 'Slow network', slow: { cdn: 0.2 }, desc: '<b>The chunk is slow to download.</b> The loading block stays visible longer and requests wait. Prefetch on idle or hover hides this: the chunk is already there when the trigger fires.' },
        { id: 'down', label: 'CDN down / 404', down: ['cdn'], desc: '<b>The chunk cannot be fetched</b> (offline, or an old chunk removed after a deploy). The block ends in <b>@error</b>. Show a retry or reload button.' },
        { id: 'many', label: 'Traffic ×4', load: 4, desc: '<b>Busy day.</b> Chunks are static files on a CDN and scale well; the cost is download time per user, not server load.' },
      ],
    },
    {
      id: 'chunks', title: 'Initial bundle vs lazy chunks', vb: [360, 520],
      labels: { sent: 'navigations', done: 'pages shown', waiting: 'waiting', retry: 'retries', dlq: 'failed loads', failed: 'dropped' },
      desc: 'The first visit loads the <b>main</b> bundle. Navigating to a lazy route runs <code>import()</code>, downloads a route chunk and, inside that page, deferred widgets add their own small chunks. <b>Preloading</b> fetches route chunks in the background so the click feels instant.',
      normal: 'Normal day: main loads, lazy route and widget chunks load on demand.',
      zones: [{ label: 'Router', x: 8, y: 80, w: 344, h: 150, tone: 'net' }, { label: 'Chunk files on CDN', x: 8, y: 300, w: 344, h: 124, tone: 'ext' }],
      nodes: [
        { id: 'nav', label: 'Navigation', sub: 'user clicks link', icon: '🧭', x: 180, y: 44, kind: 'source', rate: 1,
          info: { what: 'The user (or a preloader) navigates.' } },
        { id: 'router', label: 'Router', sub: 'match route', icon: '🛣️', x: 180, y: 118, fanout: false, conc: 6, cap: 12,
          info: { what: 'Matches the URL and finds the route. A lazy route runs its <code>loadComponent</code>/<code>loadChildren</code> function and waits.', see: 'routing' } },
        { id: 'main', label: 'Eager route', sub: 'in main bundle', icon: '🏠', x: 65, y: 196, w: 96, conc: 8, cap: 20,
          info: { what: 'Already downloaded: renders immediately.' } },
        { id: 'lazy', label: 'Lazy route', sub: 'import() chunk', icon: '📦', x: 180, y: 196, w: 96, conc: 3, cap: 5, sync: true,
          info: { what: 'Downloads <code>reports-XYZ.js</code>, caches it on the route config, then activates the component.' } },
        { id: 'pre', label: 'Preloader', sub: 'when idle', icon: '🔮', x: 295, y: 196, w: 96, conc: 2, cap: 3,
          info: { what: 'A <code>PreloadingStrategy</code> that calls the loaders in the background after first render, so the later click is instant.', how: ['<code>PreloadAllModules</code> or a selective custom strategy'] } },
        { id: 'cdn', label: 'CDN', sub: 'hashed chunks', icon: '🌐', x: 180, y: 270, kind: 'ext', conc: 6, cap: 4,
          info: { what: 'Static files with long-lived cache headers.' } },
        { id: 'page', label: 'Page shown', sub: 'component active', icon: '✅', x: 120, y: 350, kind: 'store', conc: 10, cap: 30,
          info: { what: 'The route component is rendered.' } },
        { id: 'widget', label: '@defer widget', sub: 'chart chunk', icon: '📊', x: 270, y: 350, w: 96, conc: 3, cap: 4,
          info: { what: 'Inside the lazy page, a deferred chart downloads its own small chunk when it scrolls into view.', see: 'defer-lazy' } },
        { id: 'fail', label: 'Load failed', sub: 'stale chunk / offline', icon: '💥', x: 180, y: 430, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'The import failed. Navigation errors go to the router\'s error handling (<code>NavigationError</code>); defer blocks show <code>@error</code>.' } },
      ],
      links: [
        { from: 'nav', to: 'router', label: 'URL' },
        { from: 'router', to: 'main', w: 3 },
        { from: 'router', to: 'lazy', w: 3 },
        { from: 'router', to: 'pre', w: 1, dash: true, label: 'idle' },
        { from: 'lazy', to: 'cdn', sync: true },
        { from: 'pre', to: 'cdn', dash: true },
        { from: 'main', to: 'page', via: [[65, 350]] },
        { from: 'cdn', to: 'page' },
        { from: 'page', to: 'widget', label: 'scroll', dash: true },
        { from: 'cdn', to: 'fail', fail: true, via: [[335, 270], [335, 430]] },
      ],
      scenarios: [
        { id: 'cold', label: 'Cold cache, slow net', slow: { lazy: 0.25, cdn: 0.3 }, desc: '<b>First visit on a slow connection.</b> The lazy route waits for its chunk. Fix: preload likely routes, keep chunks small, prefetch on link hover.' },
        { id: 'stale', label: 'After a deploy', down: ['cdn'], desc: '<b>Old chunk names no longer exist</b> (a user kept the tab open across a deploy). Imports fail. Keep old assets for a while, show an error with a reload button, consider a version-check banner.' },
        { id: 'busy', label: 'Traffic ×3', load: 3, desc: '<b>More navigations.</b> The preloader and CDN keep up; watch how the lazy route slot behaves when many users hit an uncached chunk at once.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- flows
  flows: [
    {
      title: 'One deferred block, from first paint to content', diagram: 'defer',
      steps: [
        { t: 'Placeholder renders with the page', links: ['user>ph'], d: '<p>On first render only the <code>@placeholder</code> is created. It is part of the main bundle, so keep it light. The deferred component\'s code has not been downloaded.</p>' },
        { t: 'The runtime watches the trigger', links: ['ph>trig'], d: '<p>For <code>on viewport</code> Angular creates an <code>IntersectionObserver</code> on the placeholder; for <code>on interaction</code> and <code>on hover</code> it adds listeners; for <code>on idle</code> it schedules a <code>requestIdleCallback</code>; for <code>when</code> it re-checks the expression during change detection.</p>', tip: 'Prefetch triggers are watched separately and may fire earlier than the main one.' },
        { t: 'Trigger fires: resolver is called', links: ['trig>res'], d: '<p>The compiler-generated function runs <code>import()</code> for the exclusive dependencies. If prefetch already loaded them, this resolves immediately from the module cache.</p>' },
        { t: 'Chunk request', links: ['res>cdn'], d: '<p>The browser requests the hashed chunk. Hashed names plus <code>immutable</code> cache headers mean a returning user gets it from disk.</p>' },
        { t: 'Loading block (after N ms)', links: ['cdn>load'], d: '<p>If the request is still pending after <code>after</code> ms, the <code>@loading</code> block replaces the placeholder and stays at least <code>minimum</code> ms. A fast response skips it entirely.</p>' },
        { t: 'Content renders', links: ['load>comp'], d: '<p>The chunk resolves, Angular creates the component in a new embedded view, change detection runs, and the block is complete.</p>' },
        { t: 'If the import fails', links: ['res>err'], d: '<p>The promise rejects (offline, 404). The <code>@error</code> block renders. There is no automatic retry, so offer a button that reloads the page.</p>', warn: 'After deploys, old tabs reference chunk names that no longer exist: this is the most common production cause of @error.' },
      ],
    },
    {
      title: 'Navigating to a lazy route', diagram: 'chunks',
      steps: [
        { t: 'Navigation starts', links: ['nav>router'], d: '<p>A link click (or <code>router.navigate</code>) starts a navigation; the router recognises the URL against the route config.</p>' },
        { t: 'Eager or lazy?', links: ['router>main', 'router>lazy'], d: '<p>An eager route is in the main bundle and activates at once. A lazy route has a <code>loadComponent</code> function: the router calls it and waits.</p>' },
        { t: 'Chunk download', links: ['lazy>cdn'], d: '<p>The <code>import()</code> requests <code>chunk-HASH.js</code>. The result is cached on the route config, so revisits skip the network.</p>' },
        { t: 'Preloading in the background', links: ['router>pre', 'pre>cdn'], d: '<p>After the first navigation settles, the preloading strategy decides which other lazy routes to fetch while the app is idle. A later click then finds the chunk already loaded.</p>', tip: 'Use a custom strategy that only preloads the 2-3 most visited routes and respects data-saver mode.' },
        { t: 'Page activates', links: ['cdn>page'], d: '<p>Guards and resolvers run, the component is created in the <code>&lt;router-outlet&gt;</code>.</p>' },
        { t: 'Inside the page: a deferred widget', links: ['page>widget'], d: '<p>A chart in the lazy page is wrapped in <code>@defer (on viewport)</code>. It loads its own small chunk when scrolled into view.</p>' },
        { t: 'Failure handling', links: ['cdn>fail'], d: '<p>If a chunk fails, the router emits a <code>NavigationError</code> (handle it with <code>withNavigationErrorHandler</code> or a global error handler), and defer blocks show <code>@error</code>.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Several ways to keep code out of the initial bundle. They combine: lazy routes for pages, <code>@defer</code> for widgets, <code>import()</code> for libraries.',
    cols: ['', '@defer', 'Lazy route (loadComponent)', 'loadChildren (feature area)', 'import() in code', 'Eager (no splitting)'],
    rows: [
      ['Granularity', 'Part of a template', 'One page', 'A whole feature with routes and providers', 'A module or function', 'Everything'],
      ['Trigger', 'idle, viewport, click, hover, timer, condition', 'Navigation or preloading', 'Navigation or preloading', 'Your code', 'Page load'],
      ['Loading UI', '@placeholder / @loading / @error', 'Router navigation state (you build it)', 'Same', 'You build it', 'None'],
      ['Works in SSR', 'Renders the placeholder (or the content with incremental hydration)', 'Yes: rendered on the server', 'Yes', 'Yes', 'Yes'],
      ['Best for', 'Charts, editors, below-the-fold, embeds', 'Every page except the home page', 'Admin area, big features, scoped providers', 'PDF/Excel export, parsers', 'Small apps, above-the-fold content'],
      ['Watch out', 'Layout shift, too many tiny chunks', 'Waterfall if the page also defers', 'Stale chunks after deploy', 'No type of loading state for free', 'Big initial bundle'],
    ],
    best: [
      { name: '@defer', when: 'A heavy widget or section inside a page. Default pattern: <code>on viewport; prefetch on idle</code> with a same-height placeholder.' },
      { name: 'Lazy route (loadComponent)', when: 'Any page that is not the landing page. The modern default for standalone apps.' },
      { name: 'loadChildren', when: 'A feature area with several routes that should share scoped providers and one chunk graph.' },
      { name: 'import() in code', when: 'A big library used in one handler (export to Excel, markdown parser).' },
      { name: 'Preloading strategy', when: 'You know users will visit certain routes next; start with a selective custom strategy rather than PreloadAllModules on mobile data.' },
    ],
  },
  decide: {
    title: 'How should I load this code lazily?', start: 'q1',
    nodes: {
      q1: { q: 'Is it a <b>page</b> (a URL the user navigates to)?', a: [['Yes', 'rRoute'], ['No, it is part of a page', 'q2']] },
      q2: { q: 'Is it needed for the <b>first paint</b> (above the fold, the LCP element)?', a: [['Yes', 'rEager'], ['No', 'q3']] },
      q3: { q: 'Is it a <b>component or template section</b> rather than a library call?', a: [['Component / section', 'q4'], ['Library function in a handler', 'rImport']] },
      q4: { q: 'When does the user need it?', a: [['When it scrolls into view', 'rViewport'], ['When they click or hover something', 'rInteract'], ['Soon, but not now', 'rIdle']] },
      rRoute: { r: 'loadComponent (or loadChildren for an area)', why: 'Add a preloading strategy if users commonly go there next.' },
      rEager: { r: 'Keep it eager', why: 'Deferring above-the-fold content adds a request after first render and hurts LCP. Make it smaller instead.' },
      rImport: { r: 'Dynamic import() in the handler', why: '<code>const { utils } = await import("./export")</code>. Show your own busy state.' },
      rViewport: { r: '@defer (on viewport; prefetch on idle)', why: 'Give <code>@placeholder</code> the final height to avoid layout shift.' },
      rInteract: { r: '@defer (on interaction(btn); prefetch on hover(btn))', why: 'The chunk starts downloading when the pointer approaches the button.' },
      rIdle: { r: '@defer (on idle) or (on timer)', why: 'Splits the chunk off the critical path and loads it when the browser is free.' },
    },
  },

  // ---------------------------------------------------------------- budget (measure)
  cost: {
    measure: { suffix: ' ms', per: ' to first interaction', unit: 'ms' },
    tipsTitle: 'Rules of thumb for splitting',
    note: 'Model: download = KB × 8 ÷ Mbps, parse/execute about 1.5 ms per gzip KB on a mid-range phone, one request round trip per chunk on the critical path. A deferred chunk that is prefetched costs no waiting at use time.',
    intro: 'How much does <b>@defer and route splitting</b> save before the page is usable? Enter your total JavaScript and the share that is truly needed for the first screen.',
    inputs: [
      { id: 'total', label: 'Total JavaScript of the app (gzip)', min: 100, max: 4000, val: 900, log: true, unit: 'KB' },
      { id: 'first', label: 'Share needed for the first screen', min: 5, max: 100, val: 35, unit: '%' },
      { id: 'mbps', label: 'Network speed', min: 0.5, max: 50, val: 4, log: true, unit: 'Mbps' },
      { id: 'rtt', label: 'Round-trip time', min: 20, max: 800, val: 150, log: true, unit: 'ms' },
      { id: 'wid', label: 'Heavy widget chunk', min: 10, max: 500, val: 120, log: true, unit: 'KB' },
    ],
    plans: [
      { name: 'Eager: everything in main', note: 'no splitting', items: [
        { label: 'Download all JS', unit: 'ms', price: 1, qty: v => v.total * 8 / v.mbps },
        { label: 'Parse/execute all JS', unit: 'ms', price: 1, qty: v => v.total * 1.5 },
        { label: 'One request round trip', unit: 'ms', price: 1, qty: v => v.rtt },
      ] },
      { name: 'Lazy routes only', note: 'first screen share in main', items: [
        { label: 'Download needed JS', unit: 'ms', price: 1, qty: v => v.total * v.first / 100 * 8 / v.mbps },
        { label: 'Parse/execute needed JS', unit: 'ms', price: 1, qty: v => v.total * v.first / 100 * 1.5 },
        { label: 'One request round trip', unit: 'ms', price: 1, qty: v => v.rtt },
      ] },
      { name: 'Routes + @defer widget', note: 'widget chunk also off the critical path', items: [
        { label: 'Download needed JS (minus widget)', unit: 'ms', price: 1, qty: v => Math.max(0, v.total * v.first / 100 - v.wid) * 8 / v.mbps },
        { label: 'Parse/execute needed JS (minus widget)', unit: 'ms', price: 1, qty: v => Math.max(0, v.total * v.first / 100 - v.wid) * 1.5 },
        { label: 'One request round trip', unit: 'ms', price: 1, qty: v => v.rtt },
      ] },
      { name: 'Widget click, not prefetched', noBest: true, note: 'time the user waits when opening the widget', items: [
        { label: 'Chunk round trip + download + parse', unit: 'ms', price: 1, qty: v => v.rtt + v.wid * 8 / v.mbps + v.wid * 1.5 },
      ] },
      { name: 'Widget click, prefetched', noBest: true, note: 'prefetch on idle or hover', items: [
        { label: 'Parse/execute only', unit: 'ms', price: 1, qty: v => v.wid * 1.5 * 0.3 },
      ] },
    ],
    tips: [
      'Lazy routes usually give the biggest win; <code>@defer</code> trims the rest of the critical path.',
      'Prefetch converts the user-visible wait into background work: pair every user-triggered defer with a <code>prefetch</code> trigger.',
      'Too many tiny chunks cost more in round trips than they save in bytes; aim for chunks above roughly 10-20 KB.',
      'Preloading everything on mobile data wastes the user\'s plan; preload selectively.',
    ],
  },

  // ---------------------------------------------------------------- try it
  playground: [
    {
      title: '@defer triggers with placeholder and loading',
      desc: 'Three deferred blocks: one on a <b>timer</b>, one on <b>interaction</b> with a button, one when a <b>condition</b> becomes true. Each child logs its creation, so the Console shows when each block really rendered. (In this single-file playground the "chunk" resolves immediately, so you mostly see triggers; in a real build each block is a separate download.)',
      try: ['Watch the timer block appear after about 1.5 s.', 'Click "Load reviews" to trigger the interaction block.', 'Tick the checkbox to satisfy the <code>when</code> condition.', 'Add <code>prefetch on idle</code> to a block and think about what changes in a real build.'],
      code: `import { Component, signal } from '@angular/core';

@Component({ selector: 'app-chart', template: '<b>Chart ready</b>' })
export class Chart { constructor() { console.log('Chart created'); } }

@Component({ selector: 'app-reviews', template: '<b>Reviews ready</b>' })
export class Reviews { constructor() { console.log('Reviews created'); } }

@Component({ selector: 'app-map', template: '<b>Map ready</b>' })
export class MapCmp { constructor() { console.log('Map created'); } }

@Component({
  selector: 'app-root',
  imports: [Chart, Reviews, MapCmp],
  template: \`
    <h4>1. on timer(1500ms)</h4>
    @defer (on timer(1500ms)) {
      <app-chart />
    } @placeholder { <i>chart placeholder</i> }
      @loading (minimum 300ms) { <i>loading chart...</i> }

    <h4>2. on interaction</h4>
    <button #loadBtn>Load reviews</button>
    @defer (on interaction(loadBtn)) {
      <app-reviews />
    } @placeholder { <i>reviews hidden</i> }

    <h4>3. when condition</h4>
    <label><input type="checkbox" (change)="wanted.set(!wanted())"> show map</label>
    @defer (when wanted()) {
      <app-map />
    } @placeholder { <i>map not requested</i> }
  \`,
})
export class App {
  wanted = signal(false);
}` },
    {
      title: 'Lazy routes with a custom preloading strategy',
      desc: 'Two lazy routes. A custom <code>PreloadingStrategy</code> preloads only the route marked <code>data: { preload: true }</code>. The "loader" simulates a download delay and logs, so you can see <i>Reports</i> loaded in the background right after start while <i>Admin</i> waits until you navigate.',
      try: ['Read the console: "loading reports" appears without any click.', 'Click Admin: only then "loading admin" runs and the route appears after the delay.', 'Mark admin <code>preload: true</code> as well.', 'Replace the strategy by <code>PreloadAllModules</code> from <code>@angular/router</code>.'],
      code: `import { Component, Injectable } from '@angular/core';
import { provideRouter, withPreloading, PreloadingStrategy, Route, RouterLink, RouterOutlet } from '@angular/router';
import { provideLocationMocks } from '@angular/common/testing';
import { Observable, of } from 'rxjs';

@Component({ selector: 'app-reports', template: '<p>Reports page (lazy)</p>' })
export class Reports {}
@Component({ selector: 'app-admin', template: '<p>Admin page (lazy)</p>' })
export class Admin {}
@Component({ selector: 'app-home', template: '<p>Home (eager)</p>' })
export class Home {}

const slow = (name: string, cmp: any) => () => {
  console.log('loading ' + name + ' ...');
  return new Promise<any>(r => setTimeout(() => { console.log(name + ' loaded'); r(cmp); }, 800));
};

@Injectable({ providedIn: 'root' })
export class SelectivePreload implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    return route.data?.['preload'] ? load() : of(null);
  }
}

const routes = [
  { path: '', component: Home },
  { path: 'reports', data: { preload: true }, loadComponent: slow('reports', Reports) },
  { path: 'admin', loadComponent: slow('admin', Admin) },
];
const appProviders = [provideLocationMocks(), provideRouter(routes, withPreloading(SelectivePreload))];

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  template: \`
    <nav><a routerLink="/">Home</a> | <a routerLink="/reports">Reports</a> | <a routerLink="/admin">Admin</a></nav>
    <router-outlet />
  \`,
})
export class App {}` },
  ],

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Split a small shop app: one lazy route, a deferred chart with prefetch, a selective preloading strategy, and proof in the build output.',
    arch: 'Angular CLI app (standalone), lazy <code>loadComponent</code> route, <code>@defer</code> block, custom <code>PreloadingStrategy</code>, build output table.',
    verify: [
      '<code>ng build</code> output lists separate lazy chunk files with sizes.',
      'The initial total is smaller than before you split (compare with the first build).',
      'Network panel: the chart chunk is requested only after scrolling or after idle prefetch.',
      'Going offline and triggering a block shows the <code>@error</code> content.',
    ],
    steps: [
      { t: 'Create the app and a heavy widget', d: 'Pretend the chart pulls a big library.',
        shell: 'ng new defer-lab --style=css --routing --ssr=false\ncd defer-lab\nng generate component reports\nng generate component sales-chart\nng build   # note the initial total in the output table' },
      { t: 'Lazy route', d: 'Load the Reports page only when visited.',
        code: `// app.routes.ts
import { Routes } from '@angular/router';
export const routes: Routes = [
  { path: 'reports', data: { preload: true }, loadComponent: () => import('./reports/reports').then(m => m.Reports) },
];` },
      { t: 'Deferred widget with prefetch', d: 'Import <code>SalesChart</code> in the Reports component and use it only inside the defer block.',
        code: `// reports.ts
import { Component } from '@angular/core';
import { SalesChart } from '../sales-chart/sales-chart';

@Component({
  selector: 'app-reports',
  imports: [SalesChart],
  template: \`
    <h2>Reports</h2>
    @defer (on viewport; prefetch on idle) {
      <app-sales-chart />
    } @placeholder (minimum 300ms) {
      <div style="height: 240px">Chart will load when visible</div>
    } @loading (after 150ms; minimum 400ms) {
      <div style="height: 240px">Loading chart...</div>
    } @error {
      <p>Could not load the chart. <button (click)="reload()">Reload</button></p>
    }
  \`,
})
export class Reports { reload() { location.reload(); } }` },
      { t: 'Selective preloading', d: 'Preload only the routes you mark.',
        code: `// preload.ts
import { Injectable } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { Observable, of } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SelectivePreload implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<unknown>) {
    const saveData = (navigator as any).connection?.saveData;
    return route.data?.['preload'] && !saveData ? load() : of(null);
  }
}

// app.config.ts
// provideRouter(routes, withPreloading(SelectivePreload))` },
      { t: 'Prove it in the build output', d: 'Look for lazy chunk names and a smaller initial total.',
        shell: 'ng build\n# Initial chunk files: main-*.js, polyfills, styles\n# Lazy chunk files:   chunk-*.js, reports-*.js, sales-chart-*.js\nng build --stats-json   # then open dist/defer-lab/stats.json in https://esbuild.github.io/analyze/' },
    ],
  },

  // ---------------------------------------------------------------- pitfalls
  pitfalls: [
    { t: 'The chunk is not split', symptom: 'You added @defer but the initial bundle did not shrink.', cause: 'The component is imported eagerly somewhere else (another template, a <code>viewChild</code> typed by import, an NgModule) or is not standalone.', fix: 'Use it only inside the defer block, make it standalone, rebuild and check the chunk list; reference it by selector only.' },
    { t: 'Layout shift when content arrives', symptom: 'CLS jumps when the deferred section appears.', cause: 'The placeholder is much shorter than the final content.', fix: 'Give <code>@placeholder</code> the final height (min-height or skeleton).' },
    { t: 'Deferring the LCP element', symptom: 'LCP got worse after splitting.', cause: 'The hero or main content is behind <code>@defer</code>, adding a request after first render.', fix: 'Keep above-the-fold content eager; defer what is below.' },
    { t: 'viewport / interaction trigger never fires', symptom: 'The block stays on the placeholder forever.', cause: 'No placeholder element to observe, a placeholder with several root nodes, or the element is <code>display: none</code>.', fix: 'Use a single-root placeholder or reference a real element with <code>on viewport(ref)</code>.' },
    { t: 'Stale chunk after deploy', symptom: 'Some users see @error or a failed navigation right after a release.', cause: 'Their open tab references hashed chunk names that were deleted.', fix: 'Keep previous assets for a retention period, show a reload button in <code>@error</code>, handle <code>NavigationError</code>, add a "new version available" check.' },
    { t: 'Content in the deferred block is missing for crawlers', symptom: 'SEO tools see only the placeholder.', cause: 'SSR renders the placeholder; the content loads on the client.', fix: 'Do not defer indexable content, or use incremental hydration so the server renders the deferred content.' },
    { t: 'Preloading everything on mobile', symptom: 'Heavy data usage right after load; sluggish first interaction.', cause: '<code>PreloadAllModules</code> on a large app.', fix: 'Custom strategy marking only likely next routes; skip when data saver is on.' },
    { t: 'Tests only ever see the placeholder', symptom: 'A unit test cannot find the deferred content.', cause: 'Defer blocks need a triggered state in tests.', fix: 'Configure <code>deferBlockBehavior</code> and render the block state via <code>fixture.getDeferBlocks()</code>.' },
  ],
  checklist: [
    'Every non-landing page is a lazy route (<code>loadComponent</code> / <code>loadChildren</code>).',
    'Heavy widgets and below-the-fold sections use <code>@defer</code> with a placeholder of the final height.',
    'User-triggered defers have a <code>prefetch</code> trigger (idle or hover).',
    '<code>@loading</code> uses <code>after</code> and <code>minimum</code> to avoid flicker; <code>@error</code> offers a reload.',
    'Above-the-fold content and the LCP element are not deferred.',
    'The build output was inspected: lazy chunks exist and the initial total shrank.',
    'A preloading strategy exists (selective, data-saver aware) and old chunks are kept after deploys.',
    'Indexable content is not hidden behind a deferred block (or uses incremental hydration).',
  ],
  quiz: [
    { q: 'What does the compiler do for a <code>@defer</code> block?', a: ['Runs the code on the server only', 'Moves dependencies used only inside the block into a lazy chunk loaded via a dynamic import', 'Disables change detection for the block', 'Converts the block to a route'], c: 1, why: 'It generates a dependency resolver function with import() so the bundler emits a separate chunk.' },
    { q: 'Which trigger is the default when you write <code>@defer { ... }</code> with no <code>on</code>?', a: ['immediate', 'viewport', 'idle', 'interaction'], c: 2, why: 'The default is on idle.' },
    { q: 'What is <code>prefetch on idle</code> for?', a: ['Rendering the block earlier', 'Downloading the chunk early without rendering the block', 'Preloading images', 'Caching HTTP responses'], c: 1, why: 'Prefetch and render triggers are separate: prefetch fetches the code, the main trigger renders it.' },
    { q: 'What do <code>@loading (after 150ms; minimum 400ms)</code> timers do?', a: ['Retry the load after 150 ms', 'Show the loading block only if loading takes over 150 ms, and keep it at least 400 ms', 'Time out the chunk after 400 ms', 'Delay rendering by 550 ms'], c: 1, why: 'after avoids flashing a spinner on fast loads; minimum avoids a blink.' },
    { q: 'Why does a <code>viewport</code> trigger need a placeholder (or reference element)?', a: ['For SEO', 'It needs an element to observe with IntersectionObserver', 'It needs the CSS', 'It needs a route'], c: 1, why: 'The trigger watches the placeholder or the referenced element.' },
    { q: 'Which is the right tool for a whole page behind a URL?', a: ['@defer', 'loadComponent / loadChildren', 'ngSkipHydration', 'NgOptimizedImage'], c: 1, why: 'Routes are lazy through loadComponent and loadChildren; @defer is for parts of a template.' },
    { q: 'What happens to a deferred block during SSR by default?', a: ['The deferred content renders on the server', 'Only the placeholder renders on the server', 'Nothing renders', 'It throws an error'], c: 1, why: 'The server renders the placeholder; use incremental hydration to render and hydrate deferred content.' },
    { q: 'You deferred a component but the bundle did not shrink. Likely cause?', a: ['The component is also imported eagerly elsewhere', 'The trigger is idle', 'You used @error', 'The route is lazy'], c: 0, why: 'A dependency referenced outside the defer block stays in the main bundle.' },
  ],
});
