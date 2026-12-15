// Part 5 - Change detection & the compiler (change-detection, compiler-ivy)
BOOK.add({
  id: 'change-detection', part: 5, order: 1, icon: '🔄', minutes: 50,
  title: 'Change detection: zone.js, OnPush and zoneless',
  tagline: 'How Angular knows the screen is out of date, who tells it, and which views it re-checks: from zone.js monkey patching to signals and the zoneless scheduler.',
  summary: '<b>Change detection (CD)</b> is the process of finding which template bindings have new values and updating the DOM. Two questions matter: <b>when</b> does Angular run a pass (zone.js patching in the past, a notification-driven <b>scheduler</b> today) and <b>which views</b> does it check (everything, <b>OnPush</b> views only when dirty, or just the views whose <b>signals</b> changed). Modern Angular defaults to zoneless + signals.',
  analogy: 'Imagine a building inspector. In the <b>zone.js era</b> a doorbell rang after <i>every</i> thing that happened anywhere (a delivery, a window opening) and the inspector re-checked <b>every room</b>. With <b>OnPush</b> the inspector skips rooms with a "nothing changed" sign. With <b>signals + zoneless</b> only the room where something actually changed rings the bell, and the inspector goes straight to that room.',
  points: [
    'CD walks a tree of <b>views</b> (one per component instance). For each binding it compares the new value with the one stored last time and writes to the DOM only if it differs.',
    '<b>zone.js</b> patched browser async APIs (timers, promises, events, XHR) so Angular got a signal after <i>any</i> async task. Simple, but it triggers far more passes than needed.',
    '<b>Default/Eager</b> views are checked on every pass. <b>OnPush</b> views are checked only when dirty: an input reference changed, an event fired in them, a signal they read changed, <code>markForCheck</code> or the <code>async</code> pipe.',
    '<b>Signals</b> make views <i>reactive consumers</i>: when a signal read in a template changes, Angular marks exactly that view (and the path to it) for refresh.',
    '<b>Zoneless</b> (<code>provideZonelessChangeDetection()</code>, the default for new apps since v21) removes zone.js. A <b>scheduler</b> runs a pass when something <i>notifies</i> it: signal changes, <code>markForCheck</code>, template events, <code>async</code> pipe, <code>setInput</code>, view attach/detach.',
    'A plain field changed in <code>setTimeout</code> does <b>not</b> refresh a zoneless app. Use signals (or call <code>markForCheck</code>).',
    '<b>NG0100 ExpressionChangedAfterItHasBeenChecked</b> is a dev-mode check that a value changed between the check and a second verification pass: it signals state changing during rendering.',
    'The modern default: <b>signals + OnPush-style components + zoneless</b>. Migrate old apps in steps; each step is safe on its own.',
  ],
  read: [
    { h: 'What change detection is: the view tree and bindings', p: `
      <p>Each component instance has a <b>view</b>: an array-like structure (an <code>LView</code>) holding its DOM nodes, directive instances and <b>the previous value of every binding</b>. Views form a tree matching your components, plus embedded views for <code>@if</code>, <code>@for</code> blocks and routed components.</p>
      <p>A CD pass runs each dirty view's compiled template function in <b>update mode</b>. For a binding like <code>{{ total() }}</code> the generated code is roughly: <i>read the new value → compare with the stored old value (<code>Object.is</code>) → if different, write the DOM text and store it</i>. No diff of trees, just one comparison per binding.</p>
      <ul>
        <li><b>Top-down, one pass:</b> parents are checked before children. Data flows down through inputs.</li>
        <li><b>Lifecycle hooks happen during the pass:</b> <code>ngOnChanges</code>/<code>ngOnInit</code>/<code>ngDoCheck</code> before a child's template runs; <code>ngAfterViewInit</code>/<code>ngAfterViewChecked</code> after.</li>
        <li>The pass is driven by <code>ApplicationRef.tick()</code> (you can call it manually; the scheduler calls it automatically).</li>
        <li>In <b>development mode</b> a second pass (<code>checkNoChanges</code>) verifies that nothing changed during the first. This is where NG0100 comes from.</li>
      </ul>` },
    { h: 'How zone.js triggered change detection (monkey patching)', p: `
      <p>Browsers do not tell a framework "your data changed". Before signals, Angular solved it with <b>zone.js</b>:</p>
      <ol>
        <li>zone.js <b>monkey patches</b> async browser APIs when the script loads: <code>setTimeout</code>, <code>setInterval</code>, <code>Promise</code>, <code>addEventListener</code>, <code>XMLHttpRequest</code>, <code>fetch</code>, <code>requestAnimationFrame</code> and more. Each patched function remembers the current <i>zone</i> and runs your callback inside it.</li>
        <li>Angular creates an <code>NgZone</code> (a forked child zone) and runs your app code inside it.</li>
        <li>When a task inside the zone finishes and no microtasks are left, the zone fires <code>onMicrotaskEmpty</code>. Angular subscribes to it and calls <code>ApplicationRef.tick()</code>.</li>
        <li><code>tick()</code> checks <b>all</b> Default views from the root down.</li>
      </ol>
      <p>This made Angular feel magical: change <i>any</i> field anywhere in any async callback and the screen updates. The costs:</p>
      <ul>
        <li><b>Too many passes.</b> A timer, a mouse-move listener, a WebSocket message or a third-party library all trigger a full-tree check even if no data changed.</li>
        <li><b>Bundle and startup cost:</b> zone.js is an extra polyfill and patches every async API.</li>
        <li><b>Native <code>async/await</code> cannot be patched</b>, so the build downlevels it to promises when zone.js is used.</li>
        <li><b>Debugging:</b> long async stack traces, surprise passes, libraries that must be run with <code>ngZone.runOutsideAngular()</code> to stop them triggering CD.</li>
      </ul>
      <p>The escape hatch for noisy code was <code>NgZone.runOutsideAngular(() =&gt; ...)</code> and, at the app level, <code>provideZoneChangeDetection({ eventCoalescing: true })</code> to merge bursts of events into one pass.</p>` },
    { h: 'Default (Eager) vs OnPush: which views are checked', p: `
      <table><tr><th></th><th>Default / Eager</th><th>OnPush</th></tr>
      <tr><td>Checked when the parent view is checked?</td><td><b>Yes, always</b></td><td>Only if <b>dirty</b></td></tr>
      <tr><td>Marked dirty by</td><td>n/a (always checked)</td><td>(1) an <b>input reference</b> changed, (2) a <b>DOM event handled in its template</b> (or a child\'s), (3) a <b>signal read in its template</b> changed, (4) <code>markForCheck()</code>, (5) the <code>async</code> pipe emitted</td></tr>
      <tr><td>Mutating an object input in place</td><td>Shows the change</td><td>Does <b>not</b> show it (same reference)</td></tr>
      <tr><td>Cost</td><td>Every binding re-evaluated each pass</td><td>Clean subtrees skipped entirely</td></tr></table>
      <pre><code>@Component({
  selector: 'app-price-tag',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '{{ price() | currency }}',
})
export class PriceTag { price = input.required&lt;number&gt;(); }</code></pre>
      <p>Inside Angular the strategy is a flag on the component definition. Views carry state bits such as <i>Dirty</i> and <i>CheckAlways</i>. An OnPush view has <i>CheckAlways</i> off, so the walk skips it unless it was marked <i>Dirty</i> (or a signal it reads fired). After a refresh the Dirty bit is cleared.</p>
      <p class="note"><b>Version note:</b> in Angular 22 the old default strategy was renamed <code>ChangeDetectionStrategy.Eager</code> (<code>Default</code> remains as an alias) and, per the source of the 22.x packages used in this book, components that do not specify a strategy are now <b>OnPush</b>. Existing projects get an explicit <code>Eager</code> from <code>ng update</code> so behaviour does not change. If you maintain older code, check your version's migration notes; on older versions you must write <code>OnPush</code> yourself.</p>` },
    { h: 'Signals and local change detection', p: `
      <p>A template is compiled to a function; Angular runs it inside a <b>reactive context</b> (a "consumer"). Every signal read while the template executes is recorded as a dependency of that view. When one of those signals later changes:</p>
      <ol>
        <li>The signal tells its consumers they are <b>dirty</b>. For a view this means: <i>mark this view for refresh</i> and mark every ancestor as "has a descendant to refresh" (a traversal flag), up to the root.</li>
        <li>The <b>scheduler</b> is notified so a pass runs soon.</li>
        <li>During the pass, the walk <b>only descends along flagged paths</b> and refreshes only the views whose signals fired, even if they are OnPush and their parents are clean. Everything else is skipped without being evaluated.</li>
      </ol>
      <p>This is <b>local change detection</b>: cost is proportional to the amount that changed, not to the size of the tree. It is the foundation that lets zone.js go away: the framework no longer needs to guess, because signals tell it.</p>
      <pre><code>@Component({
  selector: 'app-cart-badge',
  template: '&lt;span&gt;{{ count() }}&lt;/span&gt;',
})
export class CartBadge {
  private cart = inject(CartStore);
  count = this.cart.itemCount;      // a computed signal
}
// cart.add() changes a signal -&gt; only CartBadge's view is refreshed</code></pre>` },
    { h: 'The zoneless scheduler: what schedules a CD run', p: `
      <p>Without zone.js nobody listens to the browser. Instead, anything that makes a view stale calls the <b>change detection scheduler</b> (<code>ChangeDetectionScheduler.notify(source)</code>). These sources notify it:</p>
      <table><tr><th>Source</th><th>Example</th></tr>
      <tr><td>A signal read in a template changes</td><td><code>count.set(1)</code> with <code>{{ count() }}</code> in the template</td></tr>
      <tr><td>A DOM event handled by a template listener</td><td><code>(click)="save()"</code></td></tr>
      <tr><td><code>ChangeDetectorRef.markForCheck()</code></td><td>After updating a plain field from a callback</td></tr>
      <tr><td>The <code>async</code> pipe receives a value</td><td><code>{{ items$ | async }}</code></td></tr>
      <tr><td><code>ComponentRef.setInput()</code>, views attached/detached</td><td>Router activating a component, <code>@if</code> toggling</td></tr>
      <tr><td>Root <code>effect()</code>s and after-render hooks that mark views</td><td><code>afterRenderEffect</code></td></tr></table>
      <p><b>Not</b> on the list: a plain <code>setTimeout</code>, <code>setInterval</code>, a resolved Promise or a WebSocket callback that changes an ordinary field. If you want the UI to update, put the state in a signal.</p>
      <p><b>How it schedules:</b> <code>notify()</code> sets a dirty flag and, if no run is already scheduled, schedules one. The callback is a race between <code>requestAnimationFrame</code> and a <code>setTimeout</code>: whichever fires first runs the pass (so it works in background tabs where rAF is paused). If a notification arrives during or just after a pass, a microtask is used. Ten signal writes in one click handler produce <b>one</b> pass because the second to tenth notifications find a run already scheduled. When it fires, <code>ApplicationRef.tick()</code> runs: flush root effects → refresh dirty views → run <code>afterEveryRender</code> hooks, repeating while views are still dirty (with a safety limit: error NG0103 for infinite loops).</p>
      <p>The same scheduler also exists in <b>zone</b> apps ("hybrid" mode), so signal-driven updates work there too.</p>` },
    { h: 'ChangeDetectorRef and ApplicationRef APIs', p: `
      <table><tr><th>API</th><th>What it does</th><th>Use for</th></tr>
      <tr><td><code>cdr.markForCheck()</code></td><td>Marks this view and its ancestors dirty and notifies the scheduler</td><td>After changing non-signal state from async code</td></tr>
      <tr><td><code>cdr.detectChanges()</code></td><td>Runs CD <b>now</b> on this view and its children</td><td>Rare: force a render, tests, third-party callbacks</td></tr>
      <tr><td><code>cdr.detach()</code> / <code>reattach()</code></td><td>Remove/add the view from the CD walk</td><td>Very hot views you update manually (rare)</td></tr>
      <tr><td><code>cdr.checkNoChanges()</code></td><td>Dev-mode verification pass</td><td>Debugging NG0100</td></tr>
      <tr><td><code>appRef.tick()</code></td><td>Run a whole-app pass now</td><td>Tests, special integrations</td></tr>
      <tr><td><code>appRef.whenStable()</code></td><td>Promise resolved when no pending tasks</td><td>Tests, SSR waiting</td></tr>
      <tr><td><code>afterNextRender()</code> / <code>afterEveryRender()</code></td><td>Callbacks after Angular finished rendering (browser only)</td><td>Measure DOM, focus, third-party widgets</td></tr>
      <tr><td><code>NgZone.run / runOutsideAngular</code></td><td>Zone apps only: control zone entry</td><td>Legacy noisy libraries</td></tr></table>
      <pre><code>export class Chat {
  private cdr = inject(ChangeDetectorRef);
  messages: string[] = [];                    // plain field
  constructor() {
    socket.onmessage = m =&gt; {                 // not a template event, not a signal
      this.messages = [...this.messages, m.data];
      this.cdr.markForCheck();                // tell Angular
    };
  }
}   // better: messages = signal&lt;string[]&gt;([]) and messages.update(...)</code></pre>` },
    { h: 'ExpressionChangedAfterItHasBeenChecked (NG0100)', p: `
      <p>In dev mode, right after the pass Angular runs <code>checkNoChanges()</code>: it re-evaluates every binding without writing and compares. If a value differs it throws <b>NG0100</b>: <i>Expression has changed after it was checked. Previous value: 'A'. Current value: 'B'</i>.</p>
      <p><b>Why:</b> data flows top-down in one pass. If a child (or a lifecycle hook, or a getter with side effects) changes something a parent already rendered, the screen would show stale data. The check catches the inconsistency instead of hiding it.</p>
      <table><tr><th>Typical cause</th><th>Fix</th></tr>
      <tr><td>Child sets a parent field in <code>ngAfterViewInit</code> / <code>ngOnInit</code> that the parent already displayed</td><td>Move state up/down; use a signal; compute in the parent; or schedule via <code>afterNextRender</code> + signal</td></tr>
      <tr><td>A template calls a method/getter returning a new value each time (<code>Math.random()</code>, <code>new Date()</code>)</td><td>Compute once into a signal/<code>computed</code></td></tr>
      <tr><td>A service emits during rendering (e.g. toggling a loading flag inside a pipe or getter)</td><td>Emit from event handlers or async code, not during render</td></tr>
      <tr><td>Calling <code>detectChanges()</code> in a hook after values moved</td><td>Restructure rather than force</td></tr></table>
      <p>Do <b>not</b> fix it with <code>setTimeout</code> everywhere or by wrapping in <code>detectChanges</code>: that hides the design problem. With zoneless there is also <code>provideCheckNoChangesConfig({ exhaustive: true })</code> (dev only; optionally with an <code>interval</code>) to also verify views that were <i>not</i> refreshed, catching state changes that bypass notifications.</p>` },
    { h: 'Migrating to zoneless: a safe path', p: `
      <ol>
        <li><b>Adopt OnPush everywhere</b> (or make it the default in your lint rules). A component that works with OnPush works zoneless: that is the best test.</li>
        <li><b>Move state to signals.</b> Replace plain fields that templates read with <code>signal</code>/<code>computed</code>/<code>input()</code>; use <code>toSignal</code> for observables or the <code>async</code> pipe.</li>
        <li><b>Find leftovers:</b> grep for <code>NgZone</code>, <code>onStable</code>, <code>onMicrotaskEmpty</code>, <code>runOutsideAngular</code>, <code>setTimeout</code> that mutate fields. Replace waits with <code>afterNextRender</code>; <code>runOutsideAngular</code> becomes unnecessary.</li>
        <li><b>Switch the provider:</b> add <code>provideZonelessChangeDetection()</code> (the default in new apps; in older versions it was experimental/developer preview: check your version). Optionally enable <code>provideCheckNoChangesConfig({ exhaustive: true })</code> in dev.</li>
        <li><b>Remove zone.js</b> from the <code>polyfills</code> of <code>angular.json</code> (build and test) and from <code>polyfills.ts</code>/imports. Angular logs warning NG0914 in dev if zone.js is still loaded while zoneless is enabled.</li>
        <li><b>Test</b> libraries you use (Material/CDK and most modern libraries support zoneless; older ones may rely on zone and need <code>markForCheck</code> shims).</li>
      </ol>
      <p>Intermediate state: zone.js + signals + OnPush ("hybrid") is fully supported and a fine place to stop for a while.</p>` },
  ],
  terms: [
    ['Change detection (CD)', 'The process of finding changed bindings and updating the DOM.'],
    ['View / LView', 'The runtime structure for one component instance (or embedded block): DOM nodes, directives, and the last value of every binding.'],
    ['tick()', '<code>ApplicationRef.tick()</code>: one whole change-detection pass over dirty views.'],
    ['zone.js', 'A library that patches async APIs so frameworks can run code after any async task. Optional in modern Angular.'],
    ['NgZone', 'Angular\'s wrapper around a zone; emits events like <code>onMicrotaskEmpty</code> that used to trigger <code>tick()</code>.'],
    ['Default / Eager', 'The strategy where a view is checked on every pass that reaches it. <code>Eager</code> is the new name; <code>Default</code> is an alias.'],
    ['OnPush', 'The strategy where a view is checked only when it is dirty (input change, event, signal, markForCheck).'],
    ['Dirty / marking', 'A flag on a view meaning "refresh me in the next pass". Ancestors get a traversal flag.'],
    ['Reactive consumer', 'Code (a template, computed, effect) that records which signals it reads and is notified when they change.'],
    ['Local change detection', 'Refreshing only the views whose signals changed, rather than whole subtrees.'],
    ['Zoneless', 'Running without zone.js: <code>provideZonelessChangeDetection()</code>; updates are notification driven.'],
    ['Scheduler', '<code>ChangeDetectionScheduler</code>: receives notifications and schedules one coalesced <code>tick()</code>.'],
    ['markForCheck', 'Marks a view (and ancestors) dirty and notifies the scheduler.'],
    ['detectChanges', 'Runs change detection synchronously on a view and its children.'],
    ['NG0100', 'ExpressionChangedAfterItHasBeenChecked: a binding changed between the check pass and the dev-mode verification pass.'],
    ['Coalescing', 'Merging many notifications (events, signal writes) into one pass.'],
    ['afterNextRender / afterEveryRender', 'Hooks that run after Angular has rendered; the zoneless replacement for <code>NgZone.onStable</code> waits.'],
  ],
  links: [
    ['angular.dev: Change detection', 'https://angular.dev/best-practices/runtime-performance'],
    ['angular.dev: Zoneless Angular', 'https://angular.dev/guide/zoneless'],
    ['angular.dev: Skipping component subtrees (OnPush)', 'https://angular.dev/best-practices/skipping-subtrees'],
    ['angular.dev: Slow computations / zone pollution', 'https://angular.dev/best-practices/slow-computations'],
    ['angular.dev: Error NG0100', 'https://angular.dev/errors/NG0100'],
    ['angular.dev: Signals', 'https://angular.dev/guide/signals'],
  ],

  arch: [
    {
      id: 'cdflow', title: 'Event → signal → dirty → scheduler → refresh', vb: [360, 580],
      desc: 'The zoneless, signals-based path. A click sets a <b>signal</b>; the signal marks the views that read it <b>dirty</b> and triggers an <b>effect</b>; the <b>scheduler</b> coalesces notifications into one pass; only <b>dirty views</b> are refreshed; the DOM is patched. Try a burst of events or a heavy view.',
      normal: 'Normal: each event marks a small part of the tree; one pass per frame refreshes only that part.',
      labels: { sent: 'events', done: 'DOM updated', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      zones: [{ label: 'Your code', x: 6, y: 6, w: 348, h: 200, tone: 'ext' }, { label: 'Angular runtime', x: 6, y: 214, w: 348, h: 360, tone: 'net' }],
      nodes: [
        { id: 'ev', label: 'DOM event', sub: '(click)', icon: '🖱️', x: 180, y: 40, kind: 'source', rate: 1.2,
          info: { what: 'A template listener fires. Handling an event in a template also marks the owning view dirty.' } },
        { id: 'hand', label: 'Handler', sub: 'cart.add()', icon: '🧩', x: 180, y: 112, conc: 6, cap: 12,
          info: { what: 'Your method runs and writes state.', how: ['Signals: <code>set</code>/<code>update</code>', 'Plain fields change nothing for Angular'] } },
        { id: 'sig', label: 'signal.set()', sub: 'version++', icon: '📶', x: 180, y: 184, fanout: true, conc: 8, cap: 20,
          info: { what: 'The signal stores the new value and notifies <b>all</b> its consumers: the views reading it and any effects.', how: ['Equality check first: setting the same value notifies nobody'], see: 'signals' } },
        { id: 'mark', label: 'Mark dirty', sub: 'view + ancestors', icon: '🚩', x: 270, y: 262, conc: 6, cap: 12, w: 100,
          info: { what: 'The consuming view gets the dirty/refresh flag; every ancestor gets a "has child to refresh" flag so the walk can find it. Then <code>scheduler.notify()</code>.' } },
        { id: 'eff', label: 'effect()', sub: 'queued side effect', icon: '✨', x: 90, y: 262, conc: 2, cap: 6, w: 100,
          info: { what: 'Effects are queued and flushed at the start of the next pass, so they see consistent state.', see: 'signals' } },
        { id: 'side', label: 'Side effect', sub: 'log / storage', icon: '💾', x: 90, y: 345, kind: 'store', w: 100, conc: 6, cap: 20,
          info: { what: 'What the effect does: write to localStorage, log, call a non-Angular API.' } },
        { id: 'sched', label: 'Scheduler', sub: 'coalesce to 1 tick', icon: '⏱️', x: 270, y: 345, queue: true, qmax: 14, conc: 1, cap: 4, w: 100,
          info: { what: 'Collects notifications; schedules one run (rAF/timeout race). Many writes in one task = one pass.', see: 'change-detection' } },
        { id: 'ref', label: 'Refresh views', sub: 'only dirty ones', icon: '🔄', x: 270, y: 432, conc: 2, cap: 4, w: 100,
          info: { what: '<code>ApplicationRef.tick()</code>: flush effects, then walk flagged paths and run the update-mode template of dirty views. Clean subtrees are skipped.' } },
        { id: 'dom', label: 'DOM patch', sub: 'changed nodes only', icon: '🖥️', x: 180, y: 520, kind: 'store', w: 110, conc: 8, cap: 30,
          info: { what: 'Bindings whose value changed write to the DOM. Unchanged ones do nothing.' } },
      ],
      links: [
        { from: 'ev', to: 'hand' }, { from: 'hand', to: 'sig', label: 'set' },
        { from: 'sig', to: 'mark', label: 'consumers' }, { from: 'sig', to: 'eff', label: 'effects' },
        { from: 'eff', to: 'side' }, { from: 'mark', to: 'sched', label: 'notify' },
        { from: 'sched', to: 'ref', label: 'tick' }, { from: 'ref', to: 'dom', label: 'patch' },
      ],
      scenarios: [
        { id: 'burst', label: 'Event storm ×5', load: 5, desc: '<b>Five times more events.</b> The scheduler queue fills but <b>coalescing</b> keeps the number of passes low. Watch "waiting" at the scheduler. If a pass is costly, OnPush/signals keep each pass small.' },
        { id: 'heavy', label: 'Heavy view', slow: { ref: 0.15 }, desc: '<b>One pass is slow</b> (a huge table re-evaluated). Notifications back up behind it. Fix: split the component, use <code>@for</code> with <code>track</code>, <code>computed</code> instead of method calls, or <code>@defer</code>.' },
        { id: 'slowdom', label: 'Slow DOM writes', slow: { dom: 0.02 }, load: 3, desc: '<b>DOM updates are slow</b> (layout thrashing, huge lists). The refresh step stalls on the DOM. Use virtual scrolling and avoid forcing layout in hooks.' },
      ],
    },
    {
      id: 'zonepath', title: 'The zone.js era: every async task ticks', vb: [360, 560],
      desc: 'How classic Angular worked. <b>Any</b> async task (click, timer, WebSocket) runs in the zone; when it ends, the zone tells Angular, and a full pass checks <b>Eager (Default) views every time</b>. OnPush views are skipped when clean. Compare the work done in the two view boxes.',
      normal: 'Normal: events and timers each trigger a pass; Eager views are checked every time, OnPush views are mostly skipped.',
      labels: { sent: 'async tasks', done: 'checks done', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      zones: [{ label: 'Browser (patched by zone.js)', x: 6, y: 6, w: 348, h: 150, tone: 'ext' }],
      nodes: [
        { id: 'click', label: 'Click', sub: 'user event', icon: '🖱️', x: 90, y: 48, kind: 'source', rate: 0.8,
          info: { what: 'A user event. Both real events and the next kind of source call into the zone.' } },
        { id: 'timer', label: 'Timers/Sockets', sub: 'setInterval, WS', icon: '⏲️', x: 270, y: 48, kind: 'source', rate: 1.6, w: 110,
          info: { what: 'Background async work that usually does not change data, but still triggers a pass in a zone app.', breaks: ['Polling every 200 ms = 5 full passes per second'] } },
        { id: 'zone', label: 'zone.js', sub: 'patched APIs', icon: '🧵', x: 180, y: 128, conc: 8, cap: 20,
          info: { what: 'Intercepts the task, runs your callback in the Angular zone and reports when it is done.' } },
        { id: 'ngz', label: 'NgZone', sub: 'onMicrotaskEmpty', icon: '🚨', x: 180, y: 205, conc: 6, cap: 12,
          info: { what: 'Emits <code>onMicrotaskEmpty</code> when the task and its microtasks are finished. <code>ApplicationRef</code> reacts with <code>tick()</code>.' } },
        { id: 'tick', label: 'tick()', sub: 'walk the tree', icon: '🔄', x: 180, y: 285, fanout: true, queue: true, qmax: 10, conc: 1, cap: 4,
          info: { what: 'A full top-down pass. It visits Eager views always and OnPush views only if dirty.', see: 'change-detection' } },
        { id: 'eager', label: 'Eager views', sub: 'always checked', icon: '🐢', x: 90, y: 385, conc: 1, cap: 2, w: 110,
          info: { what: 'Views using the old Default strategy. Every binding is re-evaluated on every pass.', breaks: ['Cost grows with component count x pass frequency'] } },
        { id: 'push', label: 'OnPush views', sub: 'skipped if clean', icon: '🐇', x: 270, y: 385, conc: 6, cap: 20, w: 110,
          info: { what: 'Clean OnPush views are skipped without evaluating their bindings.' } },
        { id: 'dom', label: 'DOM', sub: 'updated if changed', icon: '🖥️', x: 180, y: 495, kind: 'store', w: 110, conc: 8, cap: 30,
          info: { what: 'Only changed bindings write to the DOM.' } },
      ],
      links: [
        { from: 'click', to: 'zone' }, { from: 'timer', to: 'zone' }, { from: 'zone', to: 'ngz' }, { from: 'ngz', to: 'tick' },
        { from: 'tick', to: 'eager', label: 'always' }, { from: 'tick', to: 'push', label: 'if dirty' },
        { from: 'eager', to: 'dom', via: [[90, 440], [150, 470]] }, { from: 'push', to: 'dom', via: [[270, 440], [210, 470]] },
      ],
      scenarios: [
        { id: 'chatty', label: 'Chatty timers ×3', load: 3, desc: '<b>Lots of background async activity.</b> Each timer/socket tick forces a pass, so the Eager views box saturates (waiting grows). This is the classic zone.js performance trap: fix with OnPush, signals, <code>runOutsideAngular</code> or zoneless.' },
        { id: 'bigtree', label: 'Huge tree', slow: { eager: 0.25 }, desc: '<b>A very large Eager subtree.</b> Each pass takes long, so everything queues behind it. Making the views OnPush shifts work to the cheap right branch.' },
      ],
    },
  ],

  flows: [
    {
      title: 'One signal write, end to end (zoneless)', diagram: 'cdflow',
      steps: [
        { t: 'A template event fires', nodes: ['ev'], d: '<p>The compiled listener marks the owning view dirty before running your handler.</p>' },
        { t: 'Your handler writes a signal', links: ['ev>hand', 'hand>sig'], d: '<p><code>count.update(c =&gt; c + 1)</code>. The signal compares with <code>Object.is</code> (or a custom <code>equal</code>); if the value really changed, its version increases.</p>' },
        { t: 'Consumers are notified', links: ['sig>mark', 'sig>eff'], d: '<p>Two kinds of consumers exist: <b>views</b> (templates that read the signal) and <b>effects</b>. Both are notified synchronously; no work is done yet, they are only marked.</p>', tip: 'Writing a signal nobody reads costs almost nothing.' },
        { t: 'Views and ancestors are flagged', nodes: ['mark'], d: '<p>The consuming view gets "needs refresh"; ancestors get "has descendants to refresh" so the walk can find it. OnPush parents above remain clean for their own bindings.</p>' },
        { t: 'The scheduler is told', links: ['mark>sched'], d: '<p>It schedules a single run (rAF/timeout race). More writes before it fires add no extra passes.</p>' },
        { t: 'The pass runs', links: ['sched>ref', 'eff>side'], d: '<p><code>tick()</code>: flush queued effects (they may write more signals; the loop repeats if views got dirty again), then refresh flagged views top-down.</p>', warn: 'An effect that unconditionally writes a signal it reads loops forever. Angular reports an error after a safety limit.' },
        { t: 'The DOM is patched', links: ['ref>dom'], d: '<p>Each binding in each refreshed view is compared with its stored previous value, and only changed ones touch the DOM. The browser paints. In dev mode a verification pass (<code>checkNoChanges</code>) follows.</p>' },
      ],
    },
    {
      title: 'How a zone-based app reacts to a timer', diagram: 'zonepath',
      steps: [
        { t: 'A timer fires', links: ['timer>zone'], d: '<p>zone.js patched <code>setInterval</code>, so the callback runs inside the Angular zone.</p>' },
        { t: 'The zone reports completion', links: ['zone>ngz'], d: '<p>When the task and its microtasks finish, <code>NgZone</code> emits <code>onMicrotaskEmpty</code>, even if your callback changed nothing.</p>' },
        { t: 'A full tick starts', links: ['ngz>tick'], d: '<p><code>ApplicationRef.tick()</code> walks the whole tree from the root.</p>' },
        { t: 'Eager views are all re-checked', links: ['tick>eager'], d: '<p>Every binding in every Eager view is evaluated and compared, every time.</p>', warn: 'Polling or animation timers multiply this cost.' },
        { t: 'OnPush views are skipped', links: ['tick>push'], d: '<p>Clean OnPush views are skipped without being evaluated.</p>' },
        { t: 'Rare writes reach the DOM', links: ['eager>dom', 'push>dom'], d: '<p>Most checks find nothing new and write nothing: the work was wasted. Signals + zoneless remove that waste.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Three realistic setups. The recommended modern default is <b>zoneless + signals</b>, adopted gradually.',
    cols: ['', 'zone.js + Default (Eager)', 'zone.js + OnPush', 'Zoneless + signals'],
    rows: [
      ['What triggers a pass', 'Every async task in the zone', 'Every async task in the zone', 'Notifications: signals, template events, markForCheck, async pipe'],
      ['Which views are checked', 'All', 'Only dirty OnPush views (+ ancestors)', 'Only views whose signals changed (+ path)'],
      ['Mental model', 'Change anything anywhere and it updates', 'Immutable inputs, markForCheck, async pipe', 'State lives in signals; plain fields are invisible'],
      ['Bundle / startup', 'zone.js included', 'zone.js included', 'No zone.js (smaller, faster start)'],
      ['Third-party libs', 'Just work', 'Just work (mostly)', 'Must use signals/markForCheck; modern libs are fine'],
      ['Debugging', 'Zone stack traces; surprise passes', 'Surprise "not updating" bugs', 'Clear stack traces; "not updating" = missing notification'],
      ['Performance on big apps', 'Worst', 'Good', 'Best'],
      ['Status', 'Legacy', 'Solid stepping stone', 'Default for new apps (v21+)'],
    ],
    best: [
      { name: 'Zoneless + signals', when: 'New apps and the target for every migration. Best performance, simplest mental model, smaller bundle.' },
      { name: 'zone.js + OnPush (+ signals)', when: 'An existing app with libraries that still depend on zone.js. Prepares you for zoneless; make OnPush the rule.' },
      { name: 'zone.js + Default', when: 'Only legacy code you have not touched. Works, but costs more CPU and hides state-flow bugs.' },
    ],
  },
  decide: {
    title: 'Which change detection setup?', start: 'q1',
    nodes: {
      q1: { q: 'Is this a new application?', a: [['Yes', 'rZoneless'], ['No, existing app', 'q2']] },
      q2: { q: 'Do all your key libraries work without zone.js?', a: [['Yes or not sure', 'q3'], ['No, a critical one needs zone.js', 'rHybrid']] },
      q3: { q: 'Are your components OnPush-compatible (signals, immutable inputs, async pipe)?', a: [['Yes', 'rMigrate'], ['No', 'rOnPush']] },
      rZoneless: { r: 'Zoneless + signals + OnPush-style components', why: 'The default for new apps. Nothing to unlearn.' },
      rMigrate: { r: 'Switch to zoneless now', why: 'Add <code>provideZonelessChangeDetection()</code>, remove zone.js, fix any plain-field updates, turn on exhaustive check-no-changes in dev.' },
      rOnPush: { r: 'Move to OnPush first', why: 'Convert components to OnPush and signals one feature at a time. Then go zoneless.' },
      rHybrid: { r: 'zone.js + OnPush + signals (hybrid)', why: 'Keep zone for the library, still benefit from signals and OnPush. Revisit when the library supports zoneless.' },
    },
  },

  cost: {
    intro: 'A <b>CPU budget</b> for change detection in an app that has <code>N</code> components. The numbers are an <b>illustrative model</b>, not a measurement: measure your own app with the Angular DevTools profiler. It shows why zone.js + Default gets expensive when many async tasks fire.',
    measure: { suffix: ' ms', per: ' of CD work per second', unit: 'ms' },
    inputs: [
      { id: 'ev', label: 'Async tasks per second (events, timers, sockets)', min: 1, max: 200, val: 30, log: true, unit: '/s' },
      { id: 'n', label: 'Components on screen', min: 50, max: 5000, val: 600, log: true, unit: '' },
      { id: 'dirty', label: 'Components that really changed per task', min: 1, max: 100, val: 4, unit: '' },
      { id: 'us', label: 'Cost to check one component', min: 1, max: 50, val: 6, unit: 'µs' },
    ],
    plans: [
      { name: 'zone.js + Default', note: 'every task checks every component', items: [
        { label: 'Full passes', unit: 'ms', price: 1, qty: v => v.ev * v.n * v.us / 1000 },
      ] },
      { name: 'zone.js + OnPush', note: 'dirty views plus walking the path to them (about 10% of N)', items: [
        { label: 'Dirty views', unit: 'ms', price: 1, qty: v => v.ev * v.dirty * v.us / 1000 },
        { label: 'Walk and skip clean views', unit: 'ms', price: 1, qty: v => v.ev * v.n * 0.1 * v.us / 1000 },
      ] },
      { name: 'Zoneless + signals', note: 'only notified views; bursts coalesced (assume half the passes)', items: [
        { label: 'Dirty views', unit: 'ms', price: 1, qty: v => v.ev * 0.5 * v.dirty * v.us / 1000 },
        { label: 'Flagged-path walk', unit: 'ms', price: 1, qty: v => v.ev * 0.5 * v.dirty * 3 * v.us / 1000 },
      ] },
    ],
    tips: [
      'In a zone app, run polling and animation code with <code>runOutsideAngular</code>, or move to zoneless so it cannot trigger passes at all.',
      'Prefer <code>computed()</code> or pure pipes over calling methods in templates: methods run on every pass.',
      'Use <code>@for ... track</code> with a stable key so list updates move DOM nodes instead of recreating them.',
      'Profile with <b>Angular DevTools</b> (Profiler tab) to see which components are checked and how long each takes.',
    ],
  },

  build: {
    intro: 'Convert a small feature from zone + Default to OnPush + signals, then switch the app to zoneless.',
    arch: 'A "live stock" widget that updates from a timer: first the zone way, then the signals way, then zoneless.',
    verify: ['The widget still updates after zone.js is removed.', 'Angular DevTools shows only the widget being refreshed on each tick.', 'No NG0100 errors in the console.'],
    steps: [
      { t: 'Start with the zone-style component', code: '@Component({ selector: \'app-price\', template: \'<p>{{ price }}</p>\' })\nexport class Price {\n  price = 100;                                    // plain field\n  constructor() { setInterval(() => this.price += 1, 1000); }  // works only because of zone.js\n}' },
      { t: 'Convert to a signal and OnPush', code: '@Component({\n  selector: \'app-price\',\n  changeDetection: ChangeDetectionStrategy.OnPush,\n  template: \'<p>{{ price() }}</p>\',\n})\nexport class Price {\n  price = signal(100);\n  constructor() {\n    const id = setInterval(() => this.price.update(p => p + 1), 1000);\n    inject(DestroyRef).onDestroy(() => clearInterval(id));   // clean up the timer\n  }\n}' },
      { t: 'Enable zoneless and the strict dev check', code: '// src/app/app.config.ts\nexport const appConfig: ApplicationConfig = {\n  providers: [\n    provideZonelessChangeDetection(),            // already the default in new apps\n    provideCheckNoChangesConfig({ exhaustive: true }),   // dev only: catch missing notifications\n    provideBrowserGlobalErrorListeners(),\n  ],\n};' },
      { t: 'Remove zone.js', config: '// angular.json -> build and test targets\n"polyfills": []        // remove "zone.js" and "zone.js/testing"\n\n// package.json: npm uninstall zone.js' },
      { t: 'Run the tests and the app', shell: 'ng test\nng serve\n# open Angular DevTools > Profiler to see which components are refreshed' },
    ],
  },

  pitfalls: [
    { t: 'UI does not update after a timeout (zoneless)', symptom: 'Data changes in the console but the screen stays old until another event.', cause: 'A plain field was changed in <code>setTimeout</code>/a Promise/a socket callback; nothing notified the scheduler.', fix: 'Store it in a <code>signal</code>, or call <code>markForCheck()</code> after the change.' },
    { t: 'OnPush component ignores a mutation', symptom: 'You push into an array passed as input and nothing changes.', cause: 'OnPush compares the input <b>reference</b>; it is the same array.', fix: 'Create a new array/object (<code>[...list, x]</code>) or use signals.' },
    { t: 'NG0100 ExpressionChangedAfterItHasBeenChecked', symptom: 'Console error in dev mode about previous vs current value.', cause: 'State changed during rendering (a child hook updating the parent, a getter returning new values).', fix: 'Move state changes into event handlers/async code, use a signal, or compute in the parent. Avoid setTimeout hacks.' },
    { t: 'NG0103 infinite change detection', symptom: 'Error: Infinite change detection while refreshing application views.', cause: 'A hook, effect or template keeps marking views dirty (e.g. <code>markForCheck</code> on every render, or an effect writing the signal it reads).', fix: 'Break the loop: only mark when state really changed, use <code>untracked</code>, move writes out of effects.' },
    { t: 'Method calls in templates', symptom: 'Slow typing/scrolling; console logs from a method fire constantly.', cause: 'Template methods run on every check of that view.', fix: 'Use <code>computed()</code> or a pure pipe so the work reruns only when inputs change.' },
    { t: 'Third-party widget triggers constant passes (zone)', symptom: 'High CPU while the page is idle.', cause: 'Its timers/listeners run inside the Angular zone.', fix: 'Create/attach it in <code>runOutsideAngular</code>, or go zoneless.' },
    { t: 'Relying on NgZone.onStable', symptom: 'Code waiting for "stable" never fires or fires at odd times after removing zone.js.', cause: 'NgZone is a no-op in zoneless apps.', fix: 'Use <code>afterNextRender</code>/<code>afterEveryRender</code> or <code>ApplicationRef.whenStable()</code>.' },
    { t: 'Forcing <code>detectChanges()</code> everywhere', symptom: 'Works, but rendering is slow and order-dependent.', cause: 'It bypasses the scheduler and can render partially.', fix: 'Let the scheduler work; use signals; keep <code>detectChanges</code> for tests and special integrations.' },
  ],
  checklist: [
    'New components are OnPush-style (or you are on a version where it is the default) and read state from signals.',
    'Plain fields that templates read are replaced by signals or <code>computed</code>.',
    'Inputs are immutable data or signals; no in-place mutation.',
    'Async code that changes state uses signals, <code>toSignal</code>, or the <code>async</code> pipe.',
    'No <code>NgZone.onStable</code>/<code>onMicrotaskEmpty</code> dependence; <code>afterNextRender</code> is used instead.',
    'Dev builds enable <code>provideCheckNoChangesConfig({ exhaustive: true })</code> while migrating.',
    'zone.js is removed from polyfills once all libraries are verified.',
    'Heavy pages were profiled with Angular DevTools; no work happens in template method calls.',
  ],
  quiz: [
    { q: 'In a zoneless app, which of these will NOT refresh the view by itself?', a: ['Calling <code>count.set(1)</code> when the template reads <code>count()</code>', 'A template (click) handler', 'Changing a plain field inside setTimeout', 'The async pipe receiving a value'], c: 2, why: 'A plain field change inside a timer notifies nobody. Signals, template events and the async pipe all notify the scheduler.' },
    { q: 'How did zone.js tell Angular that something might have changed?', a: ['It watched the DOM with MutationObserver', 'It patched async APIs and emitted onMicrotaskEmpty after tasks, which triggered tick()', 'It compared the whole state tree every second', 'The developer called detectChanges'], c: 1, why: 'Monkey patching of timers/promises/events let NgZone know when a task finished.' },
    { q: 'Which does NOT mark an OnPush component dirty?', a: ['An input reference changes', 'A click handled in its template', 'Mutating an object property inside the same input object', 'markForCheck()'], c: 2, why: 'In-place mutation keeps the same reference, so OnPush does not see it.' },
    { q: 'What does the zoneless scheduler do when you set a signal ten times in one click handler?', a: ['Runs ten passes', 'Coalesces them into one scheduled pass', 'Throws NG0103', 'Ignores them all'], c: 1, why: 'The first notification schedules a run; the rest find one already scheduled.' },
    { q: 'NG0100 means…', a: ['A component failed to load', 'A binding value changed between the check and the dev-mode verification pass', 'zone.js is missing', 'A route is invalid'], c: 1, why: 'ExpressionChangedAfterItHasBeenChecked flags state that changed during rendering.' },
    { q: 'What is "local change detection" with signals?', a: ['Checking only the root component', 'Refreshing only the views whose signals changed, plus the path to them', 'Running CD in a web worker', 'Disabling the DOM'], c: 1, why: 'Signal-reading views are marked directly; clean branches are skipped.' },
    { q: 'What replaces <code>NgZone.onStable</code> waits in zoneless apps?', a: ['setTimeout(0)', 'afterNextRender / afterEveryRender or ApplicationRef.whenStable()', 'ngOnDestroy', 'Nothing, it still works'], c: 1, why: 'NgZone does not drive rendering anymore; render hooks tell you when Angular has finished.' },
    { q: 'Best migration order for an old zone-based app?', a: ['Remove zone.js first, fix errors later', 'OnPush + signals first, then enable zoneless and remove zone.js', 'Rewrite in another framework', 'Turn off strict mode'], c: 1, why: 'Components that work under OnPush are already zoneless-friendly; removal is then a small step.' },
  ],

  playground: [
    {
      title: 'Plain field vs signal in a timer (zoneless)',
      desc: 'The same "update after 300 ms" written three ways. Only the signal and the <code>markForCheck</code> version refresh the screen. The plain-field version changes its value (see the Console) but the view stays stale.',
      try: ['Click "plain field" and watch: the Console prints the new value, the screen does not change.', 'Then click anything else that triggers a render: the stale value suddenly appears.', 'Replace the plain field with a signal.'],
      code: `import { Component, signal, inject, ChangeDetectorRef } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="plainLater()">plain field (+1 after 300ms)</button>
    <button (click)="signalLater()">signal (+1 after 300ms)</button>
    <button (click)="markLater()">plain + markForCheck</button>
    <p>plain: {{ plain }} | signal: {{ sig() }} | marked: {{ marked }}</p>
    <p style="color:#888">last click label: {{ last() }}</p>
  \`,
})
export class App {
  private cdr = inject(ChangeDetectorRef);
  plain = 0; marked = 0;
  sig = signal(0);
  last = signal('-');
  plainLater() { this.last.set('plain'); setTimeout(() => { this.plain++; console.log('plain is now', this.plain, '(screen not told)'); }, 300); }
  signalLater() { this.last.set('signal'); setTimeout(() => { this.sig.update(v => v + 1); console.log('signal is now', this.sig()); }, 300); }
  markLater() { this.last.set('mark'); setTimeout(() => { this.marked++; this.cdr.markForCheck(); console.log('marked is now', this.marked); }, 300); }
}`,
    },
    {
      title: 'Eager vs OnPush child: who gets checked?',
      desc: 'Two children read nothing reactive. The parent signal changes; the <b>Eager</b> child is re-checked on every parent refresh, the <b>OnPush</b> child only when its input reference changes. Each child logs from its template.',
      try: ['Click "bump parent": the Console shows the Eager child logging, the OnPush child not.', 'Click "new input object": now the OnPush child logs too.', 'Switch the OnPush child to <code>Eager</code> and click again.'],
      code: `import { Component, ChangeDetectionStrategy, input, signal } from '@angular/core';

@Component({
  selector: 'eager-child',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: \`<p>Eager child: {{ data().label }}{{ log('Eager child checked') }}</p>\`,
})
class EagerChild {
  data = input.required<{ label: string }>();
  log(m: string) { console.log(m); return ''; }
}

@Component({
  selector: 'push-child',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`<p>OnPush child: {{ data().label }}{{ log('OnPush child checked') }}</p>\`,
})
class PushChild {
  data = input.required<{ label: string }>();
  log(m: string) { console.log(m); return ''; }
}

@Component({
  selector: 'app-root',
  imports: [EagerChild, PushChild],
  template: \`
    <button (click)="n.update(v => v + 1)">bump parent ({{ n() }})</button>
    <button (click)="obj.set({ label: 'new ' + n() })">new input object</button>
    <eager-child [data]="obj()" /><push-child [data]="obj()" />
  \`,
})
export class App {
  n = signal(0);
  obj = signal({ label: 'initial' });
}`,
    },
    {
      title: 'Coalescing and NG0100 in action',
      desc: 'Ten signal writes in one click produce <b>one</b> render pass (see the <code>afterEveryRender</code> log). The second button reproduces <b>NG0100</b> safely: it forces a render, changes a plain field, and runs <code>checkNoChanges()</code> inside try/catch to show the error text.',
      try: ['Click "10 writes" and count the "render pass" log lines: one per click.', 'Click "provoke NG0100" and read the error message in the page.', 'Fix it by making <code>value</code> a signal and watch the error disappear.'],
      code: `import { Component, signal, inject, ChangeDetectorRef, afterEveryRender } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="tenWrites()">10 writes</button>
    <button (click)="provoke()">provoke NG0100</button>
    <p>counter: {{ counter() }}</p>
    <p>value (plain field): {{ value }}</p>
    <pre style="white-space:pre-wrap;color:#b00">{{ error() }}</pre>
  \`,
})
export class App {
  private cdr = inject(ChangeDetectorRef);
  counter = signal(0);
  value = 1;
  error = signal('');
  constructor() { afterEveryRender(() => console.log('render pass done')); }
  tenWrites() { for (let i = 0; i < 10; i++) this.counter.update(c => c + 1); }
  provoke() {
    this.cdr.detectChanges();           // renders value = 1
    this.value = 2;                     // changed AFTER it was checked
    try { this.cdr.checkNoChanges(); this.error.set('no error'); }
    catch (e: any) { this.error.set(String(e.message).slice(0, 200)); }
  }
}`,
    },
  ],
});

BOOK.add({
  id: 'compiler-ivy', part: 5, order: 2, icon: '⚙️', minutes: 50,
  title: 'The compiler & Ivy rendering',
  tagline: 'How your template becomes JavaScript instructions, how Ivy updates the DOM without a virtual DOM, and what AOT, JIT, tree shaking and partial compilation mean.',
  summary: 'Angular is a <b>compiler</b> as much as a runtime. At build time (AOT) it turns each <code>@Component</code> into a static definition (<code>ɵcmp</code>) with a <b>template function</b> made of small instructions. At runtime the <b>Ivy</b> engine runs those instructions against per-instance data (<code>LView</code>) and patches the real DOM directly. The result is small, tree-shakable, fast code without a virtual DOM.',
  analogy: 'A template is a <b>recipe</b>. A virtual-DOM framework hands the chef the recipe every time and compares two finished dishes to see what differs. Angular\'s compiler <b>pre-writes a step list</b>: "first time: lay the table (creation mode); every later time: check only the salt and the sauce (update mode) and fix just those". Nothing to compare except the few ingredients that could change.',
  points: [
    '<b>AOT</b> (ahead-of-time) compiles templates during <code>ng build</code>: errors appear at build time and no compiler ships to the browser. <b>JIT</b> compiles in the browser at runtime (tests, playgrounds).',
    'The compiler adds static fields to your classes: <code>ɵfac</code> (factory), <code>ɵcmp</code> (component definition), <code>ɵprov</code> (provider), <code>ɵdir</code>, <code>ɵpipe</code>, <code>ɵmod</code>/<code>ɵinj</code>.',
    'A template becomes a <b>template function</b> with two modes: <b>creation</b> (runs once, builds DOM and directive instances) and <b>update</b> (runs each pass, evaluates bindings).',
    'Instructions are plain functions such as <code>ɵɵelementStart</code>, <code>ɵɵtext</code>, <code>ɵɵproperty</code>, <code>ɵɵtextInterpolate</code>, <code>ɵɵlistener</code>, <code>ɵɵconditional</code>, <code>ɵɵrepeater</code>. Only the ones you use end up in the bundle (<b>tree shaking</b>).',
    '<b>TView</b> = shared static description of a template (one per component type). <b>LView</b> = per-instance data: DOM nodes, directives, previous binding values.',
    '<b>Incremental DOM</b>: instructions walk the existing structure and patch it in place, allocating almost nothing. There is no virtual tree to build and diff.',
    'Libraries ship in <b>partial compilation</b> format; the application\'s build "links" them to the final form so library code works across Angular versions.',
  ],
  read: [
    { h: 'AOT vs JIT: when the compiler runs', p: `
      <table><tr><th></th><th>AOT (ahead of time)</th><th>JIT (just in time)</th></tr>
      <tr><td>When</td><td>During <code>ng build</code>/<code>ng serve</code></td><td>In the browser when the component is first used</td></tr>
      <tr><td>Compiler in the browser bundle?</td><td>No</td><td>Yes (<code>@angular/compiler</code>, large)</td></tr>
      <tr><td>Template errors</td><td>Build time (with strict type checking)</td><td>Runtime, when rendered</td></tr>
      <tr><td>Used for</td><td>Production <i>and</i> development builds (default since Ivy)</td><td>Unit tests (TestBed), the playgrounds in this book, dynamic component compilation</td></tr>
      <tr><td>Startup</td><td>Fast: code is ready to run</td><td>Slower: compiles templates first</td></tr></table>
      <p>Both use the same compiler code and produce the same kind of definitions. In JIT, a decorator such as <code>@Component</code> stores the metadata and the first time the class is used, Angular compiles it and installs the <code>ɵcmp</code> getter. That is why you can inspect <code>MyComponent.ɵcmp</code> in the playground below.</p>` },
    { h: 'What the compiler emits for a component', p: `
      <p>Given this source:</p>
      <pre><code>@Component({
  selector: 'app-counter',
  template: \`
    &lt;button (click)="inc()"&gt;Clicked {{ count() }} times&lt;/button&gt;
    @if (count() &gt; 3) { &lt;p&gt;Wow&lt;/p&gt; }
  \`,
})
export class Counter { count = signal(0); inc() { this.count.update(c =&gt; c + 1); } }</code></pre>
      <p>the compiler generates (simplified, names and arguments vary by version):</p>
      <pre><code>static ɵfac = function Counter_Factory(t) { return new (t || Counter)(); };
static ɵcmp = ɵɵdefineComponent({
  type: Counter, selectors: [['app-counter']],
  decls: 3,          // how many slots creation mode allocates
  vars: 2,           // how many binding slots update mode uses
  template: function Counter_Template(rf, ctx) {
    if (rf &amp; 1) {                       // CREATION mode (first time only)
      ɵɵelementStart(0, 'button');
      ɵɵlistener('click', function () { return ctx.inc(); });
      ɵɵtext(1);
      ɵɵelementEnd();
      ɵɵconditionalCreate(2, Counter_Conditional_0_Template, 2, 0, 'p');
    }
    if (rf &amp; 2) {                       // UPDATE mode (every pass)
      ɵɵadvance(1);
      ɵɵtextInterpolate1('Clicked ', ctx.count(), ' times');
      ɵɵconditional(ctx.count() &gt; 3 ? 2 : -1);
    }
  },
});</code></pre>
      <ul>
        <li><b><code>rf</code> (render flags):</b> <code>1</code> = creation, <code>2</code> = update. The same function does both jobs.</li>
        <li><b><code>decls</code>/<code>vars</code></b> let Angular pre-size the <code>LView</code> arrays: no growing arrays at runtime.</li>
        <li><b><code>ɵɵadvance(n)</code></b> moves the "selected node" pointer forward so the next binding instruction writes into the right node.</li>
        <li><b>Control flow</b> blocks become child templates: <code>ɵɵconditional</code> chooses which embedded view to show; <code>@for</code> uses <code>ɵɵrepeaterCreate</code>/<code>ɵɵrepeater</code> with the <code>track</code> expression.</li>
        <li>Newer versions emit DOM-only variants (<code>ɵɵdomElementStart</code>, <code>ɵɵdomProperty</code>, <code>ɵɵdomListener</code>) for elements that have no directives, which are even lighter. The exact instruction names are <b>private API</b> and change between versions; learn the shape, not the names.</li>
      </ul>` },
    { h: 'TView and LView: static blueprint vs live data', p: `
      <p>Two structures make Ivy work:</p>
      <table><tr><th></th><th>TView (static)</th><th>LView (per instance)</th></tr>
      <tr><td>One per</td><td>Template (component type)</td><td>Component instance / embedded view</td></tr>
      <tr><td>Contains</td><td>TNodes (element metadata: tag name, attributes, directive indices, input maps), the blueprint, hook lists, query definitions, first-create-pass results</td><td>The actual DOM nodes, directive instances, previous binding values, parent/child links, injector, flags (dirty, attached, creation mode)</td></tr>
      <tr><td>Created</td><td>Once, lazily on the first creation pass, then shared</td><td>Every time a component is created</td></tr></table>
      <p>An <code>LView</code> is essentially one flat array: a header (flags, parent, TView, context, injector...) followed by one slot per node and per binding. Rendering a 10,000-row list means 10,000 small arrays plus DOM nodes: cheap, and good for the garbage collector and for stable shapes the JavaScript engine can optimise.</p>
      <p>A <b>binding update</b> is therefore: <i>compute the new value → compare with <code>lView[bindingIndex]</code> → if different, store it and write to <code>tNode</code>'s DOM element</i>. This is the code behind <code>ɵɵtextInterpolate</code> and <code>ɵɵproperty</code>. Change detection (see the previous chapter) simply decides <i>which LViews</i> to run the update half of the template for.</p>` },
    { h: 'Incremental DOM vs virtual DOM', p: `
      <table><tr><th></th><th>Virtual DOM (React-style)</th><th>Incremental DOM (Angular Ivy)</th></tr>
      <tr><td>Update idea</td><td>Run the component; build a new tree of objects; diff old vs new; patch the real DOM</td><td>Run compiled instructions; compare each binding with its stored value; write only changed values to the real DOM</td></tr>
      <tr><td>Memory on update</td><td>Allocates a new virtual tree every render</td><td>Allocates (almost) nothing</td></tr>
      <tr><td>Work grows with</td><td>Size of the rendered tree</td><td>Number of bindings checked (and less with signals + OnPush)</td></tr>
      <tr><td>Needs a compiler?</td><td>Optional (JSX transform)</td><td>Yes, essential</td></tr>
      <tr><td>Template analysis</td><td>Runtime</td><td>Build time: the compiler knows exactly which nodes can change</td></tr></table>
      <p>"Incremental DOM" means the instruction stream <i>walks the DOM it already created</i> and mutates it in place. Because the compiler turned templates into static instruction lists, Angular knows at build time which text nodes and attributes are dynamic: the static parts are created once and never touched again. This is conceptually close to what Svelte and Solid do (compile-time knowledge) and differs from a runtime diff.</p>
      <p class="note">None of this makes Angular automatically "faster" than a virtual-DOM library in every case. The practical win is predictable memory use, small instruction code and the ability to update at the granularity of single bindings or single views (signals).</p>` },
    { h: 'Tree shaking: why instructions are separate functions', p: `
      <p>Each instruction is an exported function: <code>ɵɵtext</code>, <code>ɵɵconditional</code>, <code>ɵɵdefer</code>, <code>ɵɵrepeater</code>... The compiled code <code>import</code>s only what each template uses, so the bundler (esbuild) can <b>drop everything else</b>:</p>
      <ul>
        <li>No <code>@defer</code> in your app → the <code>ɵɵdefer*</code> runtime is removed.</li>
        <li>No animations package used → none shipped. Unused pipes, directives and services (<code>providedIn: 'root'</code> services that nothing injects) disappear.</li>
        <li><b>Standalone components</b> list their dependencies in <code>imports</code>, so the compiler and bundler know exactly which directives a template needs (no module graph guessing).</li>
        <li>Static <code>ɵfac</code>/<code>ɵcmp</code> fields are marked side-effect free so unused classes are removed whole.</li>
      </ul>
      <p>You can only shrink what is loaded lazily or unused: route-level <code>loadComponent</code> and <code>@defer</code> split <i>your</i> code into chunks that are fetched on demand. See the Performance part.</p>` },
    { h: 'Template type checking and extended diagnostics', p: `
      <p>After parsing a template, the compiler does two more jobs besides code generation:</p>
      <ul>
        <li><b>Type-check block:</b> a hidden TypeScript function mirrors the template (every <code>{{ }}</code>, <code>[input]</code>, <code>(output)</code> and pipe becomes a typed expression). With <code>strictTemplates</code> this catches mistyped property names, wrong input types and wrong event payloads at build time (see the TypeScript chapter).</li>
        <li><b>Extended diagnostics:</b> extra checks configured under <code>angularCompilerOptions.extendedDiagnostics</code>, for example an unnecessary <code>?.</code> on a non-nullable value, an <code>@for</code> without a sensible <code>track</code>, an input that is bound but the component never declares, or a <code>[(ngModel)]</code> misuse. Each check can be set to <code>error</code>, <code>warning</code> or <code>suppress</code>.</li>
        <li><b>Language service:</b> the same analysis powers editor completions and error squiggles in templates.</li>
      </ul>` },
    { h: 'Partial compilation: how libraries are built and linked', p: `
      <p>A library (Angular Material, your design system) is compiled at <i>its</i> build time, but the application that uses it may run a <b>different Angular minor version</b>. Compiling the library fully would lock it to one runtime. So libraries are built in <b>partial compilation</b> mode: instead of final instructions, they ship declarations such as <code>ɵɵngDeclareComponent({ version, minVersion, type, template, dependencies... })</code> that keep the template as data plus metadata.</p>
      <ol>
        <li><b>Library build</b> (<code>ng build my-lib</code>) → <code>.mjs</code> files with <code>ɵɵngDeclare*</code> calls (partial output).</li>
        <li><b>Application build:</b> when bundling, a <b>linker</b> (an esbuild/Babel plugin in the CLI) finds those declarations and compiles them to the full <code>ɵɵdefineComponent</code> form using <i>the application's</i> compiler.</li>
        <li>The result matches your Angular version and benefits from its optimisations. This is why a library built with an older compiler keeps working, and why an error like "partial declaration of ... is compiled with a version newer than installed" appears if the library is newer than your Angular.</li>
      </ol>
      <p>Your own application code is compiled fully (AOT) directly; only <i>published libraries</i> use the partial format.</p>` },
    { h: 'The build pipeline end to end', p: `
      <ol>
        <li><b>Parse and analyse</b> TypeScript with the TypeScript program: find decorators and signal functions, resolve <code>imports</code> of standalone components.</li>
        <li><b>Template parse</b> to an AST; <b>type-check</b> with the TCB; run extended diagnostics.</li>
        <li><b>Generate</b> <code>ɵfac</code>/<code>ɵcmp</code>/<code>ɵprov</code> and template functions; <b>erase types</b> and decorators; apply optimisations (pure annotations, constant pooling of repeated literals).</li>
        <li><b>Link</b> partial libraries (see above).</li>
        <li><b>Bundle</b> with esbuild: tree shake, split lazy chunks, minify, hash.</li>
        <li><b>Output</b> static files (+ server bundle for SSR). The browser runs only the instructions and the small Ivy runtime.</li>
      </ol>
      <p>Understanding this also explains "why is my build slow": step 1–2 (full type-checking of TypeScript and every template) dominate; esbuild is the fast part.</p>` },
  ],
  terms: [
    ['AOT', 'Ahead-of-time compilation: templates compiled at build time. The default for Angular builds.'],
    ['JIT', 'Just-in-time compilation: templates compiled in the browser when first used. Used by tests and this book\'s playground.'],
    ['Ivy', 'Angular\'s compiler and rendering engine (since v9). Generates instruction-based template functions.'],
    ['ɵcmp / ɵfac / ɵprov', 'Static fields generated on component, factory and provider definitions. The <code>ɵ</code> prefix marks private APIs.'],
    ['Template function', 'The compiled function of a template, called with render flags for creation or update.'],
    ['Creation mode / update mode', 'The two halves of a template function: run once to build DOM (creation), run each pass to refresh bindings (update).'],
    ['Instruction (ɵɵ...)', 'A small runtime function called by compiled templates, like <code>ɵɵtext</code> or <code>ɵɵproperty</code>.'],
    ['TView', 'Static, shared description of a template: node metadata, directive info, hooks.'],
    ['LView', 'Per-instance runtime array: DOM nodes, directive instances, previous binding values and flags.'],
    ['Incremental DOM', 'Updating the existing DOM in place by running instructions, instead of diffing a virtual tree.'],
    ['Tree shaking', 'Dropping unused exports from the bundle. Possible because instructions are individual functions.'],
    ['Partial compilation', 'A library output format (<code>ɵɵngDeclare*</code>) that is linked to final code by the application build.'],
    ['Linker', 'The build step that converts partial declarations from libraries into fully compiled code.'],
    ['Type-check block (TCB)', 'Hidden TypeScript generated from a template for strict type checking.'],
    ['Extended diagnostics', 'Additional compile-time checks for suspicious template code with configurable severity.'],
    ['Constant pool', 'Shared literals/arrays the compiler hoists out of template functions so they are created once.'],
  ],
  links: [
    ['angular.dev: Compiler options', 'https://angular.dev/reference/configs/angular-compiler-options'],
    ['angular.dev: Template type checking', 'https://angular.dev/tools/cli/template-typecheck'],
    ['angular.dev: Extended diagnostics', 'https://angular.dev/extended-diagnostics'],
    ['angular.dev: Libraries (partial compilation)', 'https://angular.dev/tools/libraries/creating-libraries'],
    ['angular.dev: Build system', 'https://angular.dev/tools/cli/build'],
    ['angular.dev: Angular DevTools', 'https://angular.dev/tools/devtools'],
  ],

  arch: [
    {
      id: 'ivyrun', title: 'Ivy: creation mode vs update mode', vb: [360, 560],
      desc: 'Each time a view is checked its template function runs. The <b>first run</b> is <b>creation</b> (build DOM, instantiate directives); later runs are <b>update</b>: every binding is <b>compared</b> with its stored value and <b>only changes reach the DOM</b>. The right-hand grey box counts bindings that needed no DOM work. Try heavy load or slow DOM writes.',
      normal: 'Normal: most update passes find unchanged bindings and skip the DOM; a few write.',
      labels: { sent: 'view checks', done: 'DOM writes', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      zones: [{ label: 'Compiled template function', x: 6, y: 100, w: 348, h: 270, tone: 'net' }],
      nodes: [
        { id: 'cd', label: 'CD refreshes view', sub: 'tick()', icon: '🔄', x: 180, y: 44, kind: 'source', rate: 1.5, w: 130,
          info: { what: 'Change detection decides a view needs checking and calls its template function.', see: 'change-detection' } },
        { id: 'tpl', label: 'Template fn', sub: 'Counter_Template(rf, ctx)', icon: '📜', x: 180, y: 135, conc: 6, cap: 14, w: 150,
          info: { what: 'The compiled function. <code>rf &amp; 1</code> = creation, <code>rf &amp; 2</code> = update.', how: ['Creation runs once per view instance', 'Update runs on every refresh'] } },
        { id: 'create', label: 'Creation mode', sub: 'ɵɵelementStart, ɵɵtext', icon: '🏗️', x: 90, y: 230, conc: 3, cap: 5, w: 130,
          info: { what: 'Creates DOM nodes, instantiates directives, registers listeners, fills the LView.', breaks: ['Expensive: happens when a view is first shown, e.g. <code>@if</code> becomes true'] } },
        { id: 'update', label: 'Update mode', sub: 'ɵɵadvance, ɵɵproperty', icon: '🔁', x: 270, y: 230, conc: 6, cap: 12, w: 130,
          info: { what: 'Evaluates each dynamic binding expression in order.' } },
        { id: 'cmp', label: 'Compare binding', sub: 'Object.is(new, old)', icon: '⚖️', x: 270, y: 315, conc: 8, cap: 20, w: 130,
          info: { what: 'Each binding has a slot in the LView holding its last value. If unchanged nothing else happens.', how: ['Cheap: one comparison per binding'] } },
        { id: 'skip', label: 'No change', sub: 'skipped', icon: '💤', x: 90, y: 400, kind: 'store', w: 110, conc: 20, cap: 60,
          info: { what: 'The common case: nothing to write. No allocation, no DOM access.' } },
        { id: 'dom', label: 'DOM write', sub: 'text / prop / class', icon: '🖥️', x: 270, y: 420, kind: 'store', w: 110, conc: 6, cap: 20,
          info: { what: 'Only changed values: <code>textContent</code>, a property, an attribute, a class toggle.' } },
        { id: 'oops', label: 'Render error', sub: 'ErrorHandler', icon: '🛑', x: 180, y: 505, kind: 'dlq', queue: true, qmax: 10, w: 110,
          info: { what: 'An exception in a template expression (e.g. reading a property of undefined) propagates to the application ErrorHandler.' } },
      ],
      links: [
        { from: 'cd', to: 'tpl' }, { from: 'tpl', to: 'create', label: 'rf=1', w: 1 }, { from: 'tpl', to: 'update', label: 'rf=2', w: 5 },
        { from: 'create', to: 'skip', label: 'built', via: [[90, 290]] }, { from: 'update', to: 'cmp' },
        { from: 'cmp', to: 'skip', label: 'same', w: 5, via: [[200, 360], [130, 400]] }, { from: 'cmp', to: 'dom', label: 'changed', w: 1 },
        { from: 'tpl', to: 'oops', fail: true, label: 'throws', via: [[20, 135], [20, 505]] },
      ],
      scenarios: [
        { id: 'heavy', label: 'Heavy load ×4', load: 4, desc: '<b>Four times more view checks.</b> The cheap compare step keeps up because it only does one comparison per binding. Creation mode is the slowest part: avoid re-creating views (stable <code>@for</code> tracking, <code>@if</code> churn).' },
        { id: 'slowdom', label: 'Slow DOM writes', slow: { dom: 0.01 }, load: 3, desc: '<b>DOM updates are slow</b> (layout, huge lists). Comparison stays cheap but fewer writes complete per second. Reduce what changes per pass or virtualise the list.' },
        { id: 'churn', label: 'View churn', slow: { create: 0.05 }, load: 3, desc: '<b>Creation mode is slow</b> (big components appearing and disappearing). Creating views costs far more than updating them: keep them alive or <code>@defer</code> them.' },
      ],
    },
    {
      id: 'pipeline', title: 'Build pipeline: app code + library code', vb: [360, 580],
      desc: 'Your code is compiled directly (AOT). Libraries arrive in partial form and are <b>linked</b> during the build. Then esbuild tree shakes and bundles. Try a library compiled by a newer Angular than yours.',
      normal: 'Normal: both streams reach the bundle.',
      labels: { sent: 'inputs', done: 'bundled', waiting: 'waiting', retry: 'retries', dlq: 'build errors', failed: 'dropped' },
      zones: [{ label: 'Angular compiler', x: 6, y: 100, w: 348, h: 190, tone: 'net' }],
      nodes: [
        { id: 'app', label: 'Your .ts/.html', sub: 'components', icon: '📝', x: 90, y: 44, kind: 'source', rate: 1.2,
          info: { what: 'Your application source.' } },
        { id: 'lib', label: 'Library .mjs', sub: 'partial format', icon: '📚', x: 270, y: 44, kind: 'source', rate: 0.7,
          info: { what: 'Packages from npm built in partial compilation mode: <code>ɵɵngDeclareComponent</code> etc.' } },
        { id: 'aot', label: 'AOT compile', sub: 'ngtsc', icon: '🧮', x: 90, y: 150, conc: 2, cap: 3, w: 110,
          info: { what: 'Reads decorators, type-checks templates, generates <code>ɵcmp</code> + template functions.', see: 'ng-typescript' } },
        { id: 'link', label: 'Linker', sub: 'partial → full', icon: '🔗', x: 270, y: 150, conc: 2, cap: 3, w: 110, retries: 1, retryDelay: 1,
          info: { what: 'Converts partial declarations to full definitions using the installed compiler version.', breaks: ['A library compiled with a newer Angular than installed fails here'] } },
        { id: 'tree', label: 'esbuild', sub: 'tree shake + chunks', icon: '⚡', x: 180, y: 250, conc: 3, cap: 6, w: 120,
          info: { what: 'Bundles, drops unused instructions and code, splits lazy chunks, minifies.' } },
        { id: 'bundle', label: 'Bundle', sub: 'dist/browser', icon: '📦', x: 180, y: 350, kind: 'store', w: 110, conc: 6, cap: 20,
          info: { what: 'Static files ready to deploy.' } },
        { id: 'err', label: 'Build error', sub: 'NG#### message', icon: '🛑', x: 180, y: 450, kind: 'dlq', queue: true, qmax: 12, w: 110,
          info: { what: 'The compiler stops and reports the problem with a file and line.' } },
      ],
      links: [
        { from: 'app', to: 'aot' }, { from: 'lib', to: 'link' }, { from: 'aot', to: 'tree', via: [[90, 220]] },
        { from: 'link', to: 'tree', via: [[270, 220]] }, { from: 'tree', to: 'bundle' },
        { from: 'lib', to: 'err', fail: true, label: 'version', via: [[335, 44], [335, 450]] },
        { from: 'app', to: 'err', fail: true, label: 'type error', via: [[25, 44], [25, 450]] },
      ],
      scenarios: [
        { id: 'oldlib', label: 'Library too new', down: ['link'], desc: '<b>The linker fails</b>: a package was compiled with a newer Angular than the one installed. The build reports the version mismatch. Fix: upgrade Angular or pin the library version.' },
        { id: 'tserr', label: 'Template error', down: ['aot'], desc: '<b>Your own template has a type error.</b> The AOT step fails and the build stops before bundling.' },
        { id: 'monorepo', label: 'Big monorepo ×3', load: 3, slow: { aot: 0.4 }, desc: '<b>Many files at once.</b> The compiler is the narrow part; the bundler is fast. Incremental builds and libraries compiled once help.' },
      ],
    },
  ],

  flows: [
    {
      title: 'From template text to DOM update', diagram: 'ivyrun',
      steps: [
        { t: 'Change detection chooses a view', nodes: ['cd'], d: '<p>A dirty view needs refreshing. Angular fetches its <code>LView</code> and calls the template function stored on its <code>ɵcmp</code> definition.</p>' },
        { t: 'The template function is called', links: ['cd>tpl'], d: '<p><code>template(rf, ctx)</code> is called with the render flag (1 = creation, 2 = update) and the component instance as <code>ctx</code>.</p>' },
        { t: 'First time: creation mode', links: ['tpl>create'], d: '<p>Instructions create DOM nodes (<code>ɵɵelementStart</code>), text nodes, attach listeners and instantiate directives and child components, which get their own LViews. <code>decls</code> told Angular how many slots to allocate.</p>', tip: 'Creation happens once per view instance, not per pass.' },
        { t: 'Every time: update mode', links: ['tpl>update'], d: '<p>The same function runs again with <code>rf = 2</code>. <code>ɵɵadvance(n)</code> selects the node; binding instructions evaluate your expressions (<code>count()</code> reads a signal).</p>' },
        { t: 'Compare with the previous value', links: ['update>cmp'], d: '<p>The new value is compared with the slot in the LView. This one comparison per binding is the whole "diff".</p>' },
        { t: 'Usually: nothing to do', links: ['cmp>skip'], d: '<p>Unchanged bindings do not allocate or touch the DOM.</p>' },
        { t: 'Sometimes: a minimal DOM write', links: ['cmp>dom'], d: '<p>A changed binding stores the new value and writes one text node, property, attribute or class. That is the "incremental" part of incremental DOM.</p>' },
      ],
    },
    {
      title: 'Compiling and linking a build', diagram: 'pipeline',
      steps: [
        { t: 'Your code enters the compiler', links: ['app>aot'], d: '<p>ngtsc parses components, resolves standalone <code>imports</code>, type-checks templates and emits <code>ɵcmp</code> with template functions.</p>' },
        { t: 'Libraries arrive as partial code', links: ['lib>link'], d: '<p>Packages from npm contain <code>ɵɵngDeclareComponent</code>/<code>ɵɵngDeclareFactory</code>: templates as data, not instructions.</p>' },
        { t: 'The linker finishes them', nodes: ['link'], d: '<p>It compiles each declaration with <i>your</i> installed compiler, so library components match your runtime.</p>', warn: 'Mismatched versions fail at this step.' },
        { t: 'esbuild bundles', links: ['aot>tree', 'link>tree'], d: '<p>Both streams join. Unused instructions, pipes, directives and services are removed; dynamic <code>import()</code> boundaries become lazy chunks.</p>' },
        { t: 'Static files are written', links: ['tree>bundle'], d: '<p>The output is ready for any static host or for the SSR server.</p>' },
      ],
    },
  ],

  options: {
    intro: 'How the compiler is used and how rendering approaches differ. For apps, AOT is simply the default; the interesting comparison is how the update model compares with other frameworks.',
    cols: ['', 'AOT (Angular default)', 'JIT', 'Virtual DOM (React-style)', 'Compile-time reactive (Svelte/Solid-style)'],
    rows: [
      ['Where templates are compiled', 'Build time', 'Browser at runtime', 'Not compiled (JSX → function calls)', 'Build time'],
      ['Update mechanism', 'Instructions compare bindings, patch DOM', 'Same, after compile', 'Diff virtual trees, patch DOM', 'Fine-grained subscriptions update nodes directly'],
      ['Runtime size', 'Small Ivy runtime; instructions tree shaken', 'Large (compiler included)', 'Medium runtime', 'Very small'],
      ['Startup', 'Fast', 'Slow', 'Fast', 'Fast'],
      ['Errors found', 'Build time', 'When rendered', 'Runtime / type checks via TS', 'Build time'],
      ['Best for', 'Every production Angular app', 'Tests, playgrounds, rare dynamic compile', 'Flexible UI trees', 'Fine-grained reactive UIs'],
    ],
    best: [
      { name: 'AOT', when: 'Always for real apps (dev and prod). Faster start, smaller bundle, build-time errors.' },
      { name: 'JIT', when: 'Unit tests via TestBed, runnable examples like this book, and very rare cases that compile components at runtime.' },
      { name: 'Virtual DOM', when: 'Shown for comparison. In Angular you do not have one; signals and OnPush give you targeted updates instead.' },
      { name: 'Compile-time reactive', when: 'Shown for comparison. Angular signals move Angular toward this fine-grained model while keeping templates compiled.' },
    ],
  },
  decide: {
    title: 'Do I need to care about the compiler?', start: 'q1',
    nodes: {
      q1: { q: 'Is your build or ng serve failing with an NG#### error?', a: [['Yes', 'rErr'], ['No', 'q2']] },
      q2: { q: 'Is the production bundle larger than expected?', a: [['Yes', 'rTree'], ['No', 'q3']] },
      q3: { q: 'Are you publishing a reusable component library?', a: [['Yes', 'rLib'], ['No', 'q4']] },
      q4: { q: 'Are you writing tests or dynamic component creation code?', a: [['Yes', 'rJit'], ['No', 'rNone']] },
      rErr: { r: 'Read the NG error code on angular.dev/errors', why: 'Codes map to a precise cause (template syntax, imports missing, type mismatch). Check <code>imports</code> and strict template output first.' },
      rTree: { r: 'Analyse the bundle and tree shaking', why: 'Run <code>ng build --stats-json</code> and inspect with a bundle analyser; look for libraries imported whole, services eagerly provided, missing lazy routes.' },
      rLib: { r: 'Use ng-packagr (partial compilation by default)', why: 'Build libraries in partial mode so apps on compatible Angular versions can link them.' },
      rJit: { r: 'JIT is fine here', why: 'TestBed uses JIT; that is why tests need <code>imports</code> and <code>compileComponents</code> awareness for external templates.' },
      rNone: { r: 'Nothing to do', why: 'The CLI picks AOT, strict checks and tree shaking for you.' },
    },
  },

  build: {
    intro: 'Look at what the compiler really produced for your app, then verify tree shaking and build a partial-mode library.',
    arch: 'An app built unminified so you can read the generated template functions, plus a tiny library built in partial mode.',
    verify: ['You can find <code>ɵɵdefineComponent</code> and <code>ɵɵtext</code> in the output of your own component.', 'The library output contains <code>ɵɵngDeclareComponent</code>.', 'A feature you did not use (for example <code>@defer</code>) leaves no <code>ɵɵdefer</code> code in the bundle.'],
    steps: [
      { t: 'Build without minification', shell: 'ng new lab --style=css --ssr=false\ncd lab\nng build --configuration=development --output-hashing=none\n# development config keeps names readable' },
      { t: 'Find your component in the output', d: '<p>Open <code>dist/lab/browser/main.js</code> (or a chunk) and search for your component name. You will see <code>ɵɵdefineComponent</code>, <code>decls</code>, <code>vars</code> and a template function with <code>if (rf &amp; 1)</code> / <code>if (rf &amp; 2)</code>.</p>', shell: '# PowerShell\nSelect-String -Path dist/lab/browser/*.js -Pattern "ɵɵdefineComponent" | Select-Object -First 3' },
      { t: 'Check tree shaking', d: '<p>Build for production and search again: unused instructions are gone. Add an <code>@defer</code> block, rebuild, and notice the new instructions and lazy chunk appear.</p>', shell: 'ng build\n# note the lazy chunk files after adding @defer or loadComponent' },
      { t: 'Turn on extended diagnostics', config: '// tsconfig.json\n"angularCompilerOptions": {\n  "strictTemplates": true,\n  "extendedDiagnostics": {\n    "defaultCategory": "warning",\n    "checks": { "optionalChainNotNullable": "error" }\n  }\n}' },
      { t: 'Create and build a library (partial mode)', shell: 'ng generate library ui-kit\nng build ui-kit\n# open dist/ui-kit/fesm2022/*.mjs and search for ɵɵngDeclareComponent' },
    ],
  },

  pitfalls: [
    { t: 'Template runs but a property is undefined', symptom: 'Runtime error "Cannot read properties of undefined" from a template expression.', cause: 'Data arrives later and the template assumed it exists; strict templates only type the declared shape.', fix: 'Model "not loaded yet" in the type (<code>T | null</code>) and use <code>@if (x(); as v)</code> or <code>?.</code>.' },
    { t: 'NG8001 / NG8002: unknown element or property', symptom: '<code>app-card is not a known element</code> or <code>Can\'t bind to \'x\' since it isn\'t a known property</code>.', cause: 'The component/directive was not added to the standalone component\'s <code>imports</code> (or the input does not exist).', fix: 'Add it to <code>imports: []</code>. For web components use <code>CUSTOM_ELEMENTS_SCHEMA</code>.' },
    { t: 'Library compiled with a newer Angular', symptom: 'Build error about a partial declaration needing a newer compiler version.', cause: 'The linker cannot handle declarations from a newer compiler than installed.', fix: 'Upgrade Angular, or install an older compatible library version.' },
    { t: 'Using private ɵ APIs', symptom: 'App breaks after an Angular upgrade.', cause: '<code>ɵ</code>-prefixed APIs are internal and change without notice.', fix: 'Use public APIs only. Reading <code>ɵcmp</code> is fine for learning and debugging, not for production logic.' },
    { t: 'JIT sneaking into production', symptom: 'Huge bundle, "JIT compiler unavailable" or compiler included.', cause: 'Importing <code>@angular/compiler</code> or compiling templates dynamically.', fix: 'Stay with AOT; avoid runtime template compilation; remove stray <code>import \'@angular/compiler\'</code>.' },
    { t: 'Creating and destroying big views constantly', symptom: 'Jank when toggling parts of the page.', cause: 'Creation mode is much more expensive than update mode; <code>@if</code> or tracking by identity recreates views.', fix: 'Track <code>@for</code> by a stable id, hide with CSS/state when appropriate, or <code>@defer</code> heavy parts.' },
    { t: 'Method calls and heavy expressions in templates', symptom: 'High CPU during change detection.', cause: 'Binding expressions run on every update pass of that view.', fix: 'Use <code>computed()</code> or pure pipes so work reruns only when inputs change.' },
  ],
  checklist: [
    'Builds use AOT (the CLI default); JIT is only for tests and special cases.',
    '<code>strictTemplates</code> and a sensible set of extended diagnostics are on.',
    'The standalone component <code>imports</code> list is accurate (no "unknown element" workarounds).',
    'Bundle size is checked after major changes (<code>ng build</code> output and budgets).',
    'Routes and heavy blocks are lazy (<code>loadComponent</code>, <code>@defer</code>).',
    'No dependency on private <code>ɵ</code> APIs in application logic.',
    'Libraries you publish are built with ng-packagr in partial mode.',
    'The team knows how to find the generated code when debugging (<code>ɵcmp</code>, dev build).',
  ],
  quiz: [
    { q: 'What does AOT do?', a: ['Compiles templates in the browser', 'Compiles templates during the build', 'Removes TypeScript types only', 'Minifies CSS'], c: 1, why: 'Ahead-of-time compilation happens at build time so the browser receives ready-to-run code.' },
    { q: 'What are the two modes of a compiled template function?', a: ['Read and write', 'Creation and update', 'Server and client', 'Eager and lazy'], c: 1, why: 'Creation (<code>rf &amp; 1</code>) builds DOM once; update (<code>rf &amp; 2</code>) re-evaluates bindings.' },
    { q: 'Which statement about Ivy\'s update model is true?', a: ['It builds a new virtual tree on every update', 'It compares each binding with its stored value and writes only changes to the DOM', 'It re-creates the whole DOM each time', 'It uses innerHTML'], c: 1, why: 'This is incremental DOM: per-binding comparison with in-place patching.' },
    { q: 'What is the difference between TView and LView?', a: ['TView is per instance, LView is shared', 'TView is the static shared template description, LView is per-instance runtime data', 'They are identical', 'TView is only for tests'], c: 1, why: 'One TView per template; one LView per component instance.' },
    { q: 'Why are instructions separate exported functions?', a: ['To make the code longer', 'So bundlers can tree shake the ones you do not use', 'Because JavaScript requires it', 'To enable virtual DOM'], c: 1, why: 'Only imported instructions are kept in the bundle.' },
    { q: 'What does the linker do?', a: ['Links CSS files', 'Converts partially compiled library code into fully compiled code during the app build', 'Creates npm links', 'Resolves URLs'], c: 1, why: 'Libraries ship partial declarations; the app build links them with its own compiler version.' },
    { q: 'Where does strict template type checking come from?', a: ['A hidden type-check block generated from each template', 'Browser DevTools', 'zone.js', 'The router'], c: 0, why: 'The compiler mirrors the template in TypeScript and lets the TS checker validate it.' },
  ],

  playground: [
    {
      title: 'Peek at ɵcmp and the generated template function',
      desc: 'The playground uses JIT, so the compiled definition is available. This example prints the component definition fields (<code>decls</code>, <code>vars</code>, selectors) and the compiled <b>template function source</b>: look for <code>rf &amp; 1</code> (creation) and <code>rf &amp; 2</code> (update) and the <code>ɵɵ</code> instructions.',
      try: ['Add another binding and watch <code>vars</code> increase.', 'Add an <code>@if</code> block: a new child template function appears.', 'Change the template to have only static text and compare.'],
      code: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-counter',
  template: \`<button (click)="inc()">Clicked {{ count() }} times</button>
    @if (count() > 3) { <p>Wow</p> }\`,
})
class Counter {
  count = signal(0);
  inc() { this.count.update(c => c + 1); }
}

@Component({
  selector: 'app-root',
  imports: [Counter],
  template: \`<app-counter /><h4>Compiled definition</h4><pre style="white-space:pre-wrap;font-size:11px">{{ info }}</pre>\`,
})
export class App {
  info = (() => {
    const def = (Counter as any).ɵcmp;
    const head = 'selectors: ' + JSON.stringify(def.selectors) + '\\ndecls: ' + def.decls + ', vars: ' + def.vars +
      '\\nstandalone: ' + def.standalone + ', onPush: ' + def.onPush + '\\n\\n';
    return head + String(def.template).slice(0, 900);
  })();
}`,
    },
    {
      title: 'Lifecycle hooks and render counts',
      desc: 'A parent and a child log every lifecycle hook so you can see the order Ivy calls them in during creation and update passes. Open the Console, then click the button.',
      try: ['Compare the first-pass order with the second: which hooks run only once?', 'Make the child <code>OnPush</code> and click "bump parent": does <code>ngDoCheck</code> still run?', 'Add a second child and observe the order between siblings.'],
      code: `import { Component, input, signal, OnInit, DoCheck, AfterViewInit, AfterViewChecked, OnChanges } from '@angular/core';

@Component({ selector: 'app-child', template: '<span>child value: {{ v() }}</span>' })
class Child implements OnChanges, OnInit, DoCheck, AfterViewInit, AfterViewChecked {
  v = input(0);
  ngOnChanges() { console.log('  child ngOnChanges'); }
  ngOnInit() { console.log('  child ngOnInit'); }
  ngDoCheck() { console.log('  child ngDoCheck'); }
  ngAfterViewInit() { console.log('  child ngAfterViewInit'); }
  ngAfterViewChecked() { console.log('  child ngAfterViewChecked'); }
}

@Component({
  selector: 'app-root',
  imports: [Child],
  template: \`<button (click)="n.update(x => x + 1)">bump parent</button> <app-child [v]="n()" />\`,
})
export class App implements OnInit, DoCheck, AfterViewInit, AfterViewChecked {
  n = signal(0);
  ngOnInit() { console.log('parent ngOnInit'); }
  ngDoCheck() { console.log('parent ngDoCheck'); }
  ngAfterViewInit() { console.log('parent ngAfterViewInit'); }
  ngAfterViewChecked() { console.log('parent ngAfterViewChecked'); }
}`,
    },
    {
      title: 'Incremental DOM: unchanged bindings never touch the DOM',
      desc: 'A <code>MutationObserver</code> watches one element. Setting the signal to the <b>same</b> value causes no DOM mutation (the binding comparison finds no change); setting a <b>new</b> value causes exactly one text update.',
      try: ['Click "same value" several times: the mutation count stays the same.', 'Click "new value": it goes up by one.', 'Bind a second expression in the observed element and see both update in one pass.'],
      code: `import { Component, signal, viewChild, ElementRef, afterNextRender } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="value.set(10)">same value (10)</button>
    <button (click)="value.update(v => v + 1)">new value</button>
    <p>Observed element: <b #target>{{ value() }}</b></p>
    <p>DOM mutations seen on it: <b>{{ mutations() }}</b></p>
  \`,
})
export class App {
  value = signal(10);
  mutations = signal(0);
  target = viewChild.required<ElementRef<HTMLElement>>('target');
  constructor() {
    afterNextRender(() => {
      new MutationObserver(list => this.mutations.update(m => m + list.length))
        .observe(this.target().nativeElement, { childList: true, characterData: true, subtree: true });
    });
  }
}`,
    },
  ],
});



