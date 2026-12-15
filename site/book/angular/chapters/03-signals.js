BOOK.add({
  id: 'signals', part: 3, order: 1, icon: '📡', minutes: 45,
  title: 'Signals in depth',
  tagline: 'signal, computed, effect, untracked, linkedSignal — and the reactive graph that makes them glitch-free and lazy.',
  summary: 'A <b>signal</b> is a box holding a value that <b>tells Angular who read it</b>. Because every read is tracked, Angular knows exactly which computed values, effects and template bindings depend on which signal, and can update only those. Signals are the foundation of modern Angular: zoneless change detection, signal inputs, <code>resource()</code> and Signal Forms are all built on the same reactive graph.',
  analogy: 'A signal is a <b>cell in a spreadsheet</b>. <code>signal(5)</code> is a typed-in number. <code>computed(() =&gt; A1 * 2)</code> is a formula cell: it remembers which cells it used, recalculates only when one of them changes, and is only worked out when somebody looks at it. An <code>effect</code> is a <b>macro that fires after the sheet settles</b> (for example "send an email when the total changes").',
  points: [
    '<code>signal(v)</code> is writable state: read with <code>s()</code>, write with <code>s.set(v)</code> or <code>s.update(fn)</code>. Reading inside a reactive context (computed, effect, template) <b>registers a dependency automatically</b>; there is no dependency array.',
    '<code>computed(() =&gt; ...)</code> is <b>derived, read-only, lazy and memoised</b>. It runs only when read, caches its result, and recomputes only if a dependency really changed.',
    '<code>effect(() =&gt; ...)</code> is for <b>side effects</b> (logging, localStorage, a non-Angular widget, canvas). It is scheduled by Angular and re-runs when any signal it read changes. It is <b>not</b> the way to derive state.',
    '<code>linkedSignal</code> is a <b>writable computed</b>: its value resets from a source signal whenever the source changes, but the user may overwrite it in between (selected item, current page).',
    '<code>untracked(() =&gt; ...)</code> reads signals without creating a dependency. Use it inside effects/computed when you need a value but must not re-run because of it.',
    'Inside: signals are <b>producers</b>, computed/effects/templates are <b>consumers</b>. A write bumps a version number and <b>pushes a dirty flag</b> down the graph; actual values are <b>pulled lazily</b> when read. That is why you never see a half-updated ("glitch") state.',
    'Rule of thumb: <b>signals for state, computed for derivation, effects only to leave Angular</b>. Anything that feels like "when A changes set B" should be a <code>computed</code> or <code>linkedSignal</code>.',
  ],
  read: [
    { h: 'Why signals exist: knowing who depends on what', p: `
      <p>Classic Angular change detection answered "did anything change?" by <b>walking the whole component tree</b> after any event (with zone.js noticing the events) and re-checking every binding. That is simple but coarse: Angular did not know <i>which</i> data a template used.</p>
      <p>A signal flips this. The template is itself a <b>consumer</b>: while it renders, every <code>count()</code> call tells the runtime "this view read <code>count</code>". When <code>count.set()</code> runs later, Angular marks <b>exactly that view</b> for refresh. No tree-walk guessing, no zone.js patching timers just to learn "something may have changed". This is what makes <b>zoneless</b> apps (the default for new apps since v21) possible and cheap.</p>
      <table><tr><th></th><th>Plain field + zone.js</th><th>Signal</th></tr>
      <tr><td>How Angular learns of a change</td><td>zone.js patched an event/timer/promise, then check everything</td><td><code>set()</code> notifies the views that read it</td></tr>
      <tr><td>Granularity</td><td>component tree (OnPush narrows it)</td><td>per consumer (view, computed, effect)</td></tr>
      <tr><td>Derived values</td><td>getters re-run every check</td><td><code>computed</code> cached until a dependency changes</td></tr>
      <tr><td>Works without zone.js</td><td>No (field mutation is invisible)</td><td>Yes</td></tr></table>` },
    { h: 'signal(): writable state', p: `
      <pre><code>import { signal } from '@angular/core';

const count = signal(0);            // WritableSignal&lt;number&gt;
count();                            // 0   read (a function call!)
count.set(5);                       // replace
count.update(c =&gt; c + 1);          // derive from previous value
const ro = count.asReadonly();      // expose read-only to the outside

// objects: always replace, never mutate
const user = signal({ name: 'Asha', plan: 'free' });
user.update(u =&gt; ({ ...u, plan: 'pro' }));   // OK: new reference
user().plan = 'pro';                         // BAD: nobody is notified</code></pre>
      <p>Why the function-call syntax? A signal is a <b>getter function</b> carrying a hidden reference to its graph node. The call is what lets the runtime know "the currently running consumer read me". In templates you write <code>{{ count() }}</code>.</p>
      <p><b>Equality.</b> <code>set()</code> compares the new value with the old using <code>Object.is</code> by default. Equal → nothing happens, nobody is notified. Pass <code>{ equal: fn }</code> to change that (see the equality section). Signals can hold <i>anything</i>, including arrays and objects; because comparison is by reference, an in-place mutation is not seen.</p>
      <p class="note">Signals are synchronous. <code>count.set(5); count()</code> is 5 on the very next line. Nothing is "batched" for reads; batching only happens for <b>when effects and views re-run</b>.</p>` },
    { h: 'computed(): derived, lazy and cached', p: `
      <pre><code>const price = signal(100);
const qty = signal(2);
const total = computed(() =&gt; price() * qty());        // not run yet!
const label = computed(() =&gt; total() &gt; 250 ? 'big' : 'small');

total();      // first read: runs the function, caches 200
total();      // cached, function NOT run again
qty.set(3);   // total is now marked stale, still not recomputed
total();      // read: recomputed to 300</code></pre>
      <p>Three properties matter:</p>
      <ul>
        <li><b>Lazy</b> – never computed until somebody reads it. An unused <code>computed</code> costs nothing.</li>
        <li><b>Memoised</b> – the result is cached; the function re-runs only if a signal it <i>actually read last time</i> changed.</li>
        <li><b>Dynamic dependencies</b> – dependencies are re-discovered on each run. In <code>cond() ? a() : b()</code> only <code>cond</code> and one branch are dependencies; the other signal does not wake it.</li>
      </ul>
      <p>A computed must be <b>pure</b> (no writes, no HTTP, no <code>console.log</code> in real code). Writing a signal inside <code>computed</code> is an error. If it throws, the error is cached and re-thrown to every reader until a dependency changes. A computed that reads itself is a cycle error.</p>` },
    { h: 'How it works inside: producers, consumers, versions', p: `
      <p>Angular's signal runtime (a small framework-neutral package, shared in spirit with other frameworks' signal proposals) is a <b>directed graph of nodes</b>. Every node is a <b>producer</b> (has a value others read), a <b>consumer</b> (reads others), or both:</p>
      <table><tr><th>Node</th><th>Producer?</th><th>Consumer?</th><th>Holds</th></tr>
      <tr><td><code>signal</code></td><td>yes</td><td>no</td><td>value + <b>version</b></td></tr>
      <tr><td><code>computed</code></td><td>yes</td><td>yes</td><td>cached value + version + list of producers it read</td></tr>
      <tr><td><code>effect</code></td><td>no</td><td>yes</td><td>list of producers + the effect function</td></tr>
      <tr><td>template (a view)</td><td>no</td><td>yes</td><td>list of signals read during its last render</td></tr></table>
      <p><b>1. Tracking.</b> The runtime keeps a global "active consumer". When a consumer function runs it becomes active; every signal read inside records itself as a producer of that consumer (and remembers the producer's <b>version</b> at that moment). On the next run the list is rebuilt, which is how dependencies stay dynamic.</p>
      <p><b>2. Write = bump + push dirty.</b> <code>set()</code> compares values; if different it increments the signal's <b>version</b> and walks the <b>live consumers</b> telling each "you might be stale" (<i>marked dirty</i>). A computed passes the "maybe stale" message to its own consumers, but <b>does not recompute</b>. Effects and views, when told, ask the scheduler to run them later.</p>
      <p><b>3. Read = pull.</b> When something reads a dirty computed, it first checks its producers: "has any producer's version changed since I last saw it?" (recursively asking dirty computed producers to refresh first). If every version is unchanged, the cached value is reused. If one changed, the function re-runs; <b>if the new result is <code>equal</code> to the old one, the computed's own version is not bumped</b>, so downstream consumers are spared too.</p>
      <p><b>Push-dirty / pull-value</b> is the key idea: the cheap part (a boolean flag) is pushed eagerly so nothing is missed; the expensive part (recomputing) is pulled lazily so only what is read is computed, and exactly once.</p>
      <p class="note">The "live consumer" detail: a computed registers itself with its producers only while something reactive is observing it. A computed that nobody watches holds no back-links, so it can be garbage-collected like any normal object. That is why signals do not need manual unsubscribe.</p>` },
    { h: 'Glitch-free: the diamond problem', p: `
      <p>Take <code>a</code>; <code>b = computed(a * 2)</code>; <code>c = computed(a + 1)</code>; <code>d = computed(b + c)</code>; an effect reads <code>d</code>. When <code>a</code> changes, an eager "push the new value" system could run <code>d</code> twice: once with new <code>b</code> and old <code>c</code> (a <b>glitch</b>: a combination that never existed), then again.</p>
      <p>Signals avoid this because <b>nothing is recomputed during the push</b>. The write only flags <code>b</code>, <code>c</code>, <code>d</code> and the effect as dirty. Later, when the effect runs and reads <code>d</code>, <code>d</code> pulls <code>b</code> (recomputed from the new <code>a</code>) and <code>c</code> (same) and runs <b>once</b> with a consistent snapshot. The same is true if you write two signals one after the other: the effect/view sees the final state, not the middle.</p>
      <pre><code>const first = signal('Ada'), last = signal('Lovelace');
const full = computed(() =&gt; first() + ' ' + last());
effect(() =&gt; console.log(full()));   // runs once at start

first.set('Grace');
last.set('Hopper');
// effect runs ONCE later, prints "Grace Hopper".
// "Grace Lovelace" is never observed.</code></pre>` },
    { h: 'effect(): scheduling and cleanup', p: `
      <pre><code>@Component({ /* ... */ })
export class Chart {
  data = input.required&lt;number[]&gt;();
  private canvas = viewChild.required&lt;ElementRef&gt;('c');

  constructor() {
    effect((onCleanup) =&gt; {
      const handle = drawChart(this.canvas().nativeElement, this.data());
      onCleanup(() =&gt; handle.destroy());     // runs before the next run and on destroy
    });
  }
}</code></pre>
      <ul>
        <li><b>Where you may create one:</b> an <b>injection context</b> – a constructor, a field initialiser, or <code>runInInjectionContext</code>. Elsewhere pass <code>{ injector }</code>. This ties its life to the component/service: it is destroyed with it (<code>manualCleanup: true</code> opts out).</li>
        <li><b>When it runs:</b> never synchronously inside <code>set()</code>. It is queued and run by Angular during change detection. In recent versions, effects created in a component run as part of <b>that component's</b> refresh (before its template updates), while effects created in services/root run in a separate flush before the app's views refresh. Multiple writes between runs collapse into one run.</li>
        <li><b>Initial run:</b> once, after creation, to discover dependencies.</li>
        <li><b>Cleanup:</b> the callback you pass to <code>onCleanup</code> runs before every re-run and when the effect is destroyed. Use it for timers, listeners, subscriptions.</li>
        <li><b>Writing signals inside effects</b> is allowed in current versions (the old <code>allowSignalWrites</code> flag is deprecated and ignored), but it is a smell: it usually means you wanted <code>computed</code> or <code>linkedSignal</code>.</li>
        <li><b>Dependencies are only what is read synchronously.</b> A signal read after an <code>await</code> or inside a <code>setTimeout</code> is <b>not tracked</b>. Read what you need first, then go async.</li>
        <li><b>Errors</b> thrown in an effect are routed to the application <code>ErrorHandler</code>; the effect stays alive and can run again.</li>
        <li><b><code>afterRenderEffect</code></b> is the variant that runs after the DOM is rendered (measure, focus, third-party DOM libraries) and is phase-aware; <b><code>afterNextRender</code></b> runs once.</li>
      </ul>` },
    { h: 'When NOT to use effect', p: `
      <p>Effects are an <b>escape hatch to the outside world</b>, not a reactive assignment operator. Typical misuse and the fix:</p>
      <table><tr><th>You wrote</th><th>Use instead</th></tr>
      <tr><td><code>effect(() =&gt; this.fullName.set(first() + ' ' + last()))</code></td><td><code>fullName = computed(() =&gt; first() + ' ' + last())</code></td></tr>
      <tr><td>effect that resets <code>selected</code> when <code>items</code> changes</td><td><code>selected = linkedSignal(...)</code></td></tr>
      <tr><td>effect that calls <code>http.get</code> when <code>id</code> changes and stores the result in a signal</td><td><code>resource()</code> / <code>httpResource()</code> (see chapter "Async signals")</td></tr>
      <tr><td>effect that calls the parent when state changes</td><td>emit an <code>output()</code> from the event handler that changed it, or use <code>model()</code></td></tr>
      <tr><td>effect that updates another component's field</td><td>share a signal through a service</td></tr>
      <tr><td>effect chains (A sets B, B's effect sets C)</td><td>one <code>computed</code> chain</td></tr></table>
      <p><b>Legit uses:</b> sync to <code>localStorage</code>, update <code>document.title</code>, push data into a canvas/chart/map library, logging/analytics, start/stop a non-Angular subscription, call an imperative API when a signal changes.</p>` },
    { h: 'untracked and reading without depending', p: `
      <p><code>untracked(() =&gt; expr)</code> runs the function with the active consumer cleared: signals read inside are <b>not</b> registered as dependencies.</p>
      <pre><code>effect(() =&gt; {
  const user = this.user();                       // tracked: re-run when user changes
  const theme = untracked(() =&gt; this.theme());    // read but NOT a trigger
  analytics.track('profile-view', user.id, theme);
});</code></pre>
      <p>Everything an effect <i>calls</i> is also tracked (a service method that reads a signal makes your effect depend on it). If you call into code you do not control, wrap the call in <code>untracked</code>. Writes done through <code>.set()</code> are fine without it.</p>` },
    { h: 'linkedSignal: writable derived state', p: `
      <p>Problem: a list of options changes, and the <code>selected</code> option must reset (or be kept if still valid), but the user can also click to change it. A <code>computed</code> cannot be written; a signal + effect is the anti-pattern above. <code>linkedSignal</code> is both: <b>computed from a source, and writable</b>.</p>
      <pre><code>// short form: resets to the first option whenever options() changes
selected = linkedSignal(() =&gt; this.options()[0]);

// long form: keep the previous choice if it still exists
selected = linkedSignal&lt;string[], string&gt;({
  source: this.options,
  computation: (opts, previous) =&gt;
    previous &amp;&amp; opts.includes(previous.value) ? previous.value : opts[0],
});

selected.set('south');   // user override; stays until the source changes</code></pre>
      <p>Inside, it is a computed node whose <i>computation re-runs when the source changes</i> but which also accepts <code>set</code>/<code>update</code>, replacing its cached value. <code>previous</code> gives the earlier source and value, which is how you implement "keep if still valid". Typical uses: selected row, current page that resets on filter change, editable copy of an input value, a form field's draft text.</p>` },
    { h: 'Equality functions and objects', p: `
      <p>All three of <code>signal</code>, <code>computed</code> and <code>linkedSignal</code> accept <code>{ equal }</code>:</p>
      <pre><code>const point = signal({ x: 0, y: 0 }, {
  equal: (a, b) =&gt; a.x === b.x &amp;&amp; a.y === b.y,
});
point.set({ x: 0, y: 0 });   // "equal" -> no notification, no re-run</code></pre>
      <p>Use it to stop pointless work when a source produces new-but-equal objects (a polling API returning identical JSON, a computed building a new array each time). Do not deep-compare big structures on every write; prefer immutable updates and cheap checks (ids, versions).</p>
      <p><b>Reading <code>computed</code> equality:</b> if a computed recomputes to an <i>equal</i> value, downstream consumers are not woken. So <code>isEmpty = computed(() =&gt; items().length === 0)</code> only notifies views when emptiness flips, not on every item added.</p>` },
    { h: 'Signals vs RxJS vs plain fields (and toSignal)', p: `
      <p>They solve different problems. Signals model <b>state that has a current value</b>; RxJS models <b>streams of events over time</b> (cancellation, debounce, retry, combining async sources).</p>
      <ul>
        <li>State shown in a template → <b>signal</b>. It always has a value, reads are synchronous, no subscribe/unsubscribe, no <code>async</code> pipe.</li>
        <li>Event streams with time semantics → <b>RxJS</b>, then convert the <i>result</i> into a signal at the edge with <code>toSignal()</code> (chapter "Signals ↔ RxJS interop").</li>
        <li>A plain field is fine for <b>constants and non-rendered data</b>. In a zoneless app a plain field that changes will not refresh the view.</li>
      </ul>
      <p><b>Anti-pattern map:</b> do not wrap every value in an observable "for consistency", and do not rewrite debounce/retry/switchMap logic as hand-rolled effects. Mix freely; convert at the boundary.</p>
      <p>Signals also have an official debugging story: Angular DevTools shows the signal graph for a component, and you can pass <code>{ debugName }</code> to a signal for readable names in tooling.</p>` },
    { h: 'Beyond local state: signal-based APIs you will meet', p: `
      <ul>
        <li><b>Inputs, outputs, models, queries</b> (next chapter): the component API as signals.</li>
        <li><b>resource / rxResource / httpResource</b>: async data with <code>status</code>, <code>value</code>, <code>error</code> signals.</li>
        <li><b>Signal Forms</b> (<code>@angular/forms/signals</code>): form state as a signal tree. Check angular.dev for its current stability label.</li>
        <li><b>Stores</b>: NgRx SignalStore (<code>@ngrx/signals</code>) is a signal-first state container; services that expose <code>asReadonly()</code> signals are the lightweight version.</li>
        <li><b>Router</b>: component input binding (<code>withComponentInputBinding</code>) feeds route params into <code>input()</code>s.</li>
        <li><b>Testing:</b> signals are synchronous, so unit tests read them directly. For effects, call <code>TestBed.tick()</code> (or <code>fixture.detectChanges()</code>) to flush them.</li>
      </ul>` },
  ],
  terms: [
    ['Signal', 'A reactive value container. Read by calling it, written with <code>set</code>/<code>update</code>; reads inside reactive contexts are tracked.'],
    ['WritableSignal', 'A signal you can write to. <code>asReadonly()</code> gives a read-only view to expose from services.'],
    ['computed', 'Read-only derived signal. Lazy, memoised, with dynamically discovered dependencies.'],
    ['effect', 'A side-effect function that re-runs (scheduled by Angular) when signals it read change. Must be created in an injection context.'],
    ['linkedSignal', 'Writable signal whose value is recomputed from a source signal when the source changes, but can also be set manually.'],
    ['untracked', 'Runs a function without registering signal reads as dependencies of the current consumer.'],
    ['Producer / consumer', 'Producers hold values (signal, computed). Consumers read them (computed, effect, template). A computed is both.'],
    ['Reactive context', 'Code running as a consumer (computed, effect, template render). Reads here are tracked.'],
    ['Version number', 'Counter on each producer incremented when its value changes. Consumers compare versions to know whether to recompute.'],
    ['Push-dirty / pull-value', 'Writes push a cheap "stale" flag down the graph; real recomputation is pulled lazily when something reads.'],
    ['Glitch', 'Observing an inconsistent intermediate state (new B with old C). The pull model avoids glitches.'],
    ['Equality function', 'The <code>equal</code> option deciding whether a new value counts as a change. Default is <code>Object.is</code>.'],
    ['Injection context', 'A place where <code>inject()</code> works (constructor, field initialiser). Needed to create effects so they know their owner.'],
    ['onCleanup', 'Callback argument of an effect for registering teardown that runs before the next run or on destroy.'],
    ['afterRenderEffect', 'An effect variant that runs after Angular has rendered the DOM, for measuring or driving DOM libraries.'],
    ['Zoneless', 'Change detection driven by signals and framework events instead of zone.js patching. Default for new apps in recent versions.'],
  ],
  links: [
    ['angular.dev: Signals overview', 'https://angular.dev/guide/signals'],
    ['angular.dev: Dependent state with linkedSignal', 'https://angular.dev/guide/signals/linked-signal'],
    ['angular.dev: Effects', 'https://angular.dev/guide/signals#effects'],
    ['angular.dev: Zoneless change detection', 'https://angular.dev/guide/zoneless'],
    ['angular.dev: Roadmap', 'https://angular.dev/roadmap'],
    ['TC39 Signals proposal (background)', 'https://github.com/tc39/proposal-signals'],
  ],

  arch: [
    {
      id: 'graph', title: 'The reactive graph', vb: [360, 580],
      desc: 'A click writes <code>count</code>. Watch <b>push</b> (dirty flags fan out to <code>double</code> and <code>label</code>) and <b>pull</b> (the effect and template read values only when they run). Effects are queued; the template marks its view for change detection, which patches the DOM once.',
      normal: 'Normal day: each write flows through the graph; the effect queue keeps up and the DOM is patched once per tick.',
      labels: { sent: 'writes', done: 'DOM updates', waiting: 'queued', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      zones: [{ label: 'Reactive graph', x: 8, y: 150, w: 344, h: 200, tone: 'net' }],
      nodes: [
        { id: 'click', label: 'Click', sub: 'user event', icon: '🖱️', x: 180, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'A template event handler calls <code>count.update(c =&gt; c + 1)</code>. With zoneless change detection the listener itself tells Angular to schedule a tick.' } },
        { id: 'set', label: 'count.set()', sub: 'producer, v+1', icon: '✍️', x: 180, y: 108, conc: 4, cap: 10,
          info: { what: 'The write: compare with <code>Object.is</code> (or your <code>equal</code>); if different, bump the version.', how: ['Equal value = nothing happens', 'Never mutates objects in place'], breaks: ['Mutating an array/object in place: same reference, no notification'], see: 'signals' } },
        { id: 'fan', label: 'Mark dirty', sub: 'push phase', icon: '📣', x: 180, y: 182, fanout: true, conc: 6, cap: 20,
          info: { what: 'The cheap push: every live consumer is flagged "maybe stale". Nothing is recomputed here.', how: ['A computed forwards the flag to its own consumers', 'This is why diamond graphs are glitch-free'] } },
        { id: 'dbl', label: 'double', sub: 'computed, lazy', icon: '🧮', x: 90, y: 262, w: 96, conc: 4, cap: 8,
          info: { what: '<code>computed(() =&gt; count() * 2)</code>. Re-runs only when read AND a dependency version changed.', how: ['Result cached', 'Equal result = downstream not woken'], breaks: ['Writing a signal inside a computed throws'] } },
        { id: 'lbl', label: 'label', sub: 'computed, lazy', icon: '🏷️', x: 270, y: 262, w: 96, conc: 4, cap: 8,
          info: { what: 'A second computed over the same signal. It is only calculated when the template reads it.' } },
        { id: 'eff', label: 'effect()', sub: 'queued, runs later', icon: '⚡', x: 90, y: 336, w: 96, kind: 'queue', queue: true, qmax: 20, conc: 1, cap: 3,
          info: { what: 'An effect is scheduled, not run inside <code>set()</code>. Many writes before the flush = one run.', how: ['Read dependencies synchronously', '<code>onCleanup</code> runs before each re-run'], cost: 'Keep effect bodies small; heavy work belongs elsewhere.', breaks: ['Throws -> routed to ErrorHandler', 'Slow effect body delays the tick'] } },
        { id: 'tpl', label: 'Template', sub: 'view consumer', icon: '🧩', x: 270, y: 336, w: 96, conc: 4, cap: 10,
          info: { what: 'The component template is a consumer. A signal change marks <b>that view</b> dirty so the next tick refreshes it.', see: 'change-detection' } },
        { id: 'cd', label: 'Tick', sub: 'change detection', icon: '🔄', x: 180, y: 420, conc: 2, cap: 6,
          info: { what: 'The scheduler coalesces notifications into one tick: runs component effects, then refreshes dirty views.' } },
        { id: 'dom', label: 'DOM', sub: 'patched once', icon: '🖥️', x: 235, y: 500, kind: 'store', w: 110, conc: 10, cap: 30,
          info: { what: 'Only the bindings that read changed signals are updated.' } },
        { id: 'err', label: 'ErrorHandler', sub: 'effect threw', icon: '🛑', x: 80, y: 500, kind: 'dlq', queue: true, qmax: 20, w: 96,
          info: { what: 'Errors thrown inside an effect are reported to the global ErrorHandler; the app keeps running.' } },
      ],
      links: [
        { from: 'click', to: 'set', label: 'update' },
        { from: 'set', to: 'fan' },
        { from: 'fan', to: 'dbl', label: 'dirty' },
        { from: 'fan', to: 'lbl', label: 'dirty' },
        { from: 'dbl', to: 'eff', label: 'read' },
        { from: 'lbl', to: 'tpl', label: 'read' },
        { from: 'eff', to: 'cd', label: 'side effect' },
        { from: 'tpl', to: 'cd', label: 'view dirty' },
        { from: 'cd', to: 'dom', label: 'patch', },
        { from: 'dbl', to: 'err', fail: true, label: 'throws', via: [[18, 262], [18, 500]] },
      ],
      scenarios: [
        { id: 'burst', label: 'Burst of writes ×4', load: 4, desc: '<b>Writes arrive 4× faster.</b> The effect queue is the narrow part and fills (watch the bar). In real Angular many writes between flushes <b>coalesce</b> into one effect run, so a hot signal is cheaper than this model suggests; still, a slow effect body makes ticks late.' },
        { id: 'slowfx', label: 'Slow effect body', slow: { eff: 0.25 }, desc: '<b>The effect does heavy work</b> (drawing a big chart). It backs up and delays the tick for everything behind it. Fix: do less in the effect, move work to a worker or <code>afterRenderEffect</code>, debounce the source.' },
        { id: 'throw', label: 'Effect throws', down: ['eff'], desc: '<b>The effect throws.</b> Errors go to the ErrorHandler (red); computeds and the template are unaffected because they are different consumers of the same signal.' },
      ],
    },
  ],

  flows: [
    {
      title: 'What really happens on count.set(…)', diagram: 'graph',
      steps: [
        { t: 'User action', links: ['click>set'], d: '<p>A click listener runs <code>count.update(c =&gt; c + 1)</code>. The listener is a template event, so Angular also knows to schedule a tick afterwards (no zone.js needed).</p>' },
        { t: 'Compare and bump the version', nodes: ['set'], d: '<p>The signal compares old and new with <code>Object.is</code> (or your <code>equal</code>). Different → <b>version++</b>. Same → stop here; nobody is notified.</p>', tip: 'This is why you must replace objects and arrays, not mutate them.' },
        { t: 'Push the dirty flag', links: ['set>fan', 'fan>dbl', 'fan>lbl'], d: '<p>The signal walks its <b>live consumers</b> and marks them "maybe stale". Computeds pass the flag on to their own consumers. <b>No user function runs yet.</b></p>' },
        { t: 'Schedule effect and view', links: ['dbl>eff', 'lbl>tpl'], d: '<p>The effect is queued with the scheduler; the template view is flagged for refresh. Writes done before the flush share one run.</p>' },
        { t: 'The tick runs', links: ['eff>cd', 'tpl>cd'], d: '<p>Change detection runs the pending effects (component effects as part of their component\'s refresh), then refreshes dirty views.</p>' },
        { t: 'Pull: effect reads <code>double()</code>', nodes: ['dbl'], d: '<p>Now the effect reads <code>double()</code>. The computed asks its producers "did your version change?" Yes → it recomputes once and caches. If the result is equal to the old value, downstream stays asleep.</p>' },
        { t: 'Pull: template reads <code>label()</code>', nodes: ['lbl', 'tpl'], d: '<p>The view re-renders only the bindings that depend on dirty signals. Unchanged bindings are not touched.</p>' },
        { t: 'DOM patched once', links: ['cd>dom'], d: '<p>All changes land in a single patch. Because values were pulled after all writes, the user never sees a half-updated combination.</p>', warn: 'An effect that sets another signal causes another round (a second tick) — a sign it should be a computed.' },
      ],
    },
  ],

  options: {
    intro: 'How should a piece of reactive state be modelled? Choose by the <b>shape of the problem</b>: value over time, or event stream.',
    cols: ['', 'Plain field', 'signal / computed', 'BehaviorSubject + async pipe', 'RxJS stream + toSignal', 'Signal store (SignalStore etc.)'],
    rows: [
      ['Has a current value', 'Yes', 'Yes (always)', 'Yes (<code>.value</code>)', 'Signal side yes; needs initial value', 'Yes'],
      ['Works zoneless', 'No (not seen)', 'Yes', 'Yes with <code>async</code> pipe', 'Yes', 'Yes'],
      ['Derived values', 'Getter, re-runs every check', '<code>computed</code>, cached', '<code>map</code>/<code>combineLatest</code>', 'Operators then signal', 'Computed state'],
      ['Time operators (debounce, retry, switchMap)', 'No', 'No (use RxJS or resource)', 'Yes', 'Yes', 'Via rxMethod'],
      ['Subscription management', 'None', 'None', 'async pipe / takeUntilDestroyed', 'Automatic with toSignal', 'Automatic'],
      ['Boilerplate', 'Lowest', 'Low', 'Medium', 'Medium', 'Higher, but structured'],
      ['Best for', 'Constants, non-rendered data', 'Local and shared UI state', 'Legacy code, stream-heavy features', 'Search, polling, websockets', 'Shared feature state with methods'],
    ],
    best: [
      { name: 'signal + computed', when: '<b>Recommended default</b> for component and service state that is shown in templates. Synchronous, tracked, no subscriptions.' },
      { name: 'effect', when: 'Only to leave Angular: storage, title, canvas, third-party widgets, logging.' },
      { name: 'linkedSignal', when: 'Derived state the user may override (selection, page index, draft copy).' },
      { name: 'RxJS stream + toSignal', when: 'Events over time: typing, polling, websockets. Keep the operators in RxJS, expose a signal.' },
      { name: 'BehaviorSubject', when: 'Existing code you are not ready to migrate. For new code a <code>signal</code> is simpler.' },
      { name: 'Signal store', when: 'State shared across many components with named methods and derived data (see state chapters).' },
    ],
  },
  decide: {
    title: 'Which reactive primitive?', start: 'q1',
    nodes: {
      q1: { q: 'Is it a value that must be shown in the UI or used by other code?', a: [['Yes', 'q2'], ['No, it is a side effect on the outside world', 'rEffect']] },
      q2: { q: 'Can it be calculated from other signals?', a: [['Yes', 'q3'], ['No, it is independent state', 'rSignal']] },
      q3: { q: 'Should the user be able to overwrite it between source changes?', a: [['Yes', 'rLinked'], ['No', 'q4']] },
      q4: { q: 'Does it need time-based logic (debounce, retry, cancel previous)?', a: [['Yes', 'rRx'], ['No', 'rComputed']] },
      rEffect: { r: 'effect() (or afterRenderEffect)', why: 'Only for talking to something outside Angular. Add <code>onCleanup</code> for anything you start.' },
      rSignal: { r: 'signal()', why: 'Independent writable state. Update with immutable values.' },
      rLinked: { r: 'linkedSignal()', why: 'Derived from a source and resettable, but writable by the user.' },
      rRx: { r: 'RxJS operators, then toSignal() or rxResource()', why: 'Operators like <code>debounceTime</code> and <code>switchMap</code> are the right tools; hand the final value to the template as a signal.' },
      rComputed: { r: 'computed()', why: 'Pure, lazy, cached derivation. Never write signals inside it.' },
    },
  },

  cost: {
    intro: 'A <b>performance budget</b> for updates. Estimate the work done on one interaction in a screen with many components: the old "check everything" model versus signal-driven updates. Numbers are illustrative; measure in Angular DevTools.',
    measure: { suffix: ' ms', per: ' per interaction', unit: 'ms' },
    inputs: [
      { id: 'comps', label: 'Components on screen', min: 50, max: 5000, val: 800, log: true, unit: '' },
      { id: 'bind', label: 'Bindings per component', min: 1, max: 40, val: 8, unit: '' },
      { id: 'dirty', label: 'Components really affected by the change', min: 1, max: 100, val: 5, unit: '' },
    ],
    plans: [
      { name: 'Default CD (zone.js), whole tree', note: 'every binding re-checked after any event', items: [
        { label: 'Binding checks (about 0.0004 ms each)', unit: 'ms', price: 0.0004, qty: v => v.comps * v.bind },
        { label: 'Getter / pipe re-evaluation (10% of bindings)', unit: 'ms', price: 0.001, qty: v => v.comps * v.bind * 0.1 },
      ] },
      { name: 'OnPush + zone.js', note: 'only dirty subtrees and their ancestors', items: [
        { label: 'Traversal of component tree (cheap)', unit: 'ms', price: 0.0008, qty: v => v.comps },
        { label: 'Binding checks in affected components', unit: 'ms', price: 0.0004, qty: v => v.dirty * v.bind * 2 },
      ] },
      { name: 'Signals + zoneless', note: 'only views that read the changed signal', items: [
        { label: 'Marking dirty ancestors', unit: 'ms', price: 0.0008, qty: v => v.dirty * 4 },
        { label: 'Binding checks in affected views', unit: 'ms', price: 0.0004, qty: v => v.dirty * v.bind },
        { label: 'computed recomputes (about 1 per affected view)', unit: 'ms', price: 0.002, qty: v => v.dirty },
      ] },
    ],
    tips: [
      'The biggest win is not micro-optimising signals, but <b>letting Angular skip untouched components</b>: signals plus OnPush-style views do this by construction.',
      'Keep <code>computed</code> functions cheap and pure; expensive work is cached but still runs once per change.',
      'Avoid effect chains: each effect that sets a signal schedules another round.',
      'Use <code>equal</code> on computeds that build new arrays/objects so unchanged results do not wake views.',
      'Verify with Angular DevTools (profiler and signal graph), not by guessing.',
    ],
  },

  playground: [
    {
      title: 'Lazy computed, effect and untracked',
      desc: 'Open the Console. <code>total</code> and <code>label</code> are computeds; the effect reads <code>total</code> but reads <code>note</code> through <code>untracked</code>. Click each button and read which lines log.',
      try: ['Click <b>note</b>: the template re-renders, but the effect does <b>not</b> re-run (untracked).', 'Click <b>price</b> twice quickly: "computed total" logs once per refresh, not per click, because computeds are lazy and effects coalesce.', 'Remove <code>untracked(...)</code> around <code>note</code> and click note again.', 'Change the label template to <code>@if (false) {{ label() }}</code> and see that "computed label" stops logging (nobody reads it).'],
      code: `import { Component, signal, computed, effect, untracked } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="price.update(p => p + 10)">price {{ price() }}</button>
    <button (click)="qty.update(q => q + 1)">qty {{ qty() }}</button>
    <button (click)="note.set(note() + '!')">note: {{ note() }}</button>
    <p>total = {{ total() }} | label = {{ label() }}</p>
  \`,
})
export class App {
  price = signal(100);
  qty = signal(1);
  note = signal('hi');
  total = computed(() => { console.log('computed total'); return this.price() * this.qty(); });
  label = computed(() => { console.log('computed label'); return this.total() > 250 ? 'big' : 'small'; });

  constructor() {
    effect(() => {
      console.log('effect: total =', this.total(), '| note (untracked) =', untracked(this.note));
    });
  }
}`,
    },
    {
      title: 'linkedSignal: selection that resets',
      desc: 'The list of options changes; the selection should reset, but be <b>kept</b> when it still exists. <code>linkedSignal</code> does both and stays writable.',
      try: ['Select "south", then press "Region B": selection survives only if it exists there.', 'Switch to the short form <code>linkedSignal(() =&gt; this.options()[0])</code> and compare.', 'Click an option: <code>selected.set</code> overrides the computed value.'],
      code: `import { Component, signal, linkedSignal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="options.set(['north', 'south', 'east'])">Region A</button>
    <button (click)="options.set(['south', 'west'])">Region B</button>
    <button (click)="options.set(['central'])">Region C</button>
    <div>
      @for (o of options(); track o) {
        <button [class.on]="o === selected()" (click)="selected.set(o)">{{ o }}</button>
      }
    </div>
    <p>Selected: <b>{{ selected() }}</b></p>
  \`,
  styles: ['.on { background: #1976d2; color: white; }'],
})
export class App {
  options = signal(['north', 'south', 'east']);
  selected = linkedSignal<string[], string>({
    source: this.options,
    computation: (opts, previous) =>
      previous && opts.includes(previous.value) ? previous.value : opts[0],
  });
}`,
    },
    {
      title: 'effect cleanup and equality functions',
      desc: 'An effect that debounces with a timer and cleans it up, and a point signal with a custom <code>equal</code> so "same coordinates" does not notify.',
      try: ['Type fast: only the last text is copied after 400 ms because <code>onCleanup</code> clears the previous timer.', 'Click "set same point": the computed count does not grow (equal).', 'Click "set new point": it does.'],
      code: `import { Component, signal, computed, effect } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <input placeholder="type..." [value]="text()" (input)="text.set($any($event.target).value)" />
    <p>Typed: {{ text() }} | settled: <b>{{ settled() }}</b></p>
    <button (click)="point.set({ x: 1, y: 1 })">set same point</button>
    <button (click)="point.set({ x: point().x + 1, y: 1 })">set new point</button>
    <p>point {{ pointText() }} (computed ran {{ runs }} times)</p>
  \`,
})
export class App {
  text = signal('');
  settled = signal('');
  point = signal({ x: 1, y: 1 }, { equal: (a, b) => a.x === b.x && a.y === b.y });
  runs = 0;
  pointText = computed(() => { this.runs++; return this.point().x + ',' + this.point().y; });

  constructor() {
    effect((onCleanup) => {
      const value = this.text();
      const t = setTimeout(() => this.settled.set(value), 400);
      onCleanup(() => clearTimeout(t));
    });
  }
}`,
    },
  ],

  build: {
    intro: 'Build a small cart with signal state, computed totals, a linkedSignal quantity draft and one honest effect (persisting to localStorage).',
    arch: 'A standalone <code>CartStore</code> service holding a <code>signal</code> of items, <code>computed</code> totals, and a component that reads them. One <code>effect</code> persists the cart.',
    steps: [
      { t: 'Create the project', d: 'The CLI creates a standalone, zoneless-ready app with the modern builder.',
        shell: 'npm install -g @angular/cli\nng new cart-lab --style=css --ssr=false\ncd cart-lab\nng generate service cart\nng serve' },
      { t: 'State: a signal and computeds', d: 'Keep the writable signal private and expose a readonly view plus derived values.',
        code: `// src/app/cart.ts
import { Injectable, computed, effect, signal } from '@angular/core';

export interface Line { id: number; name: string; price: number; qty: number; }

@Injectable({ providedIn: 'root' })
export class Cart {
  private readonly _lines = signal<Line[]>(this.load());
  readonly lines = this._lines.asReadonly();
  readonly count = computed(() => this._lines().reduce((n, l) => n + l.qty, 0));
  readonly total = computed(() => this._lines().reduce((s, l) => s + l.price * l.qty, 0));
  readonly isEmpty = computed(() => this._lines().length === 0);

  constructor() {
    // the one legitimate effect: leave Angular (localStorage)
    effect(() => localStorage.setItem('cart', JSON.stringify(this._lines())));
  }

  add(item: Omit<Line, 'qty'>) {
    this._lines.update(ls => {
      const hit = ls.find(l => l.id === item.id);
      return hit ? ls.map(l => l.id === item.id ? { ...l, qty: l.qty + 1 } : l)
                 : [...ls, { ...item, qty: 1 }];
    });
  }
  remove(id: number) { this._lines.update(ls => ls.filter(l => l.id !== id)); }

  private load(): Line[] {
    try { return JSON.parse(localStorage.getItem('cart') ?? '[]'); } catch { return []; }
  }
}` },
      { t: 'Component using the store', d: 'The template reads signals directly; no subscriptions, no async pipe.',
        code: `// src/app/app.ts
import { Component, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Cart } from './cart';

@Component({
  selector: 'app-root',
  imports: [CurrencyPipe],
  template: \`
    <h1>Cart ({{ cart.count() }})</h1>
    @if (cart.isEmpty()) { <p>Your cart is empty.</p> }
    @for (l of cart.lines(); track l.id) {
      <p>{{ l.name }} x {{ l.qty }} = {{ l.price * l.qty | currency }}
         <button (click)="cart.remove(l.id)">remove</button></p>
    }
    <p><b>Total: {{ cart.total() | currency }}</b></p>
    <button (click)="cart.add({ id: 1, name: 'Notebook', price: 4.5 })">Add notebook</button>
    <button (click)="cart.add({ id: 2, name: 'Pen', price: 1.2 })">Add pen</button>
  \`,
})
export class App { cart = inject(Cart); }` },
      { t: 'Add a linkedSignal draft', d: 'A per-line quantity editor that resets when the line changes but stays editable.',
        code: `// inside a LineEditor component
qty = input.required<number>();
draft = linkedSignal(() => this.qty());   // resets when the input changes
// template: <input type="number" [value]="draft()" (input)="draft.set(+$any($event.target).value)" />` },
      { t: 'Test it without a browser', d: 'Signals are synchronous: assert directly. Effects need a flush with <code>TestBed.tick()</code> (or <code>fixture.detectChanges()</code>).',
        test: `// src/app/cart.spec.ts (Vitest/Jasmine style)
import { TestBed } from '@angular/core/testing';
import { Cart } from './cart';

it('totals update', () => {
  const cart = TestBed.inject(Cart);
  cart.add({ id: 1, name: 'Pen', price: 2 });
  cart.add({ id: 1, name: 'Pen', price: 2 });
  expect(cart.total()).toBe(4);
  TestBed.tick();   // flush effects
  expect(localStorage.getItem('cart')).toContain('"qty":2');
});` },
    ],
    verify: [
      'Adding the same item twice changes <code>qty</code>, not the number of lines.',
      'Reloading the page restores the cart (effect + <code>load()</code>).',
      'No <code>subscribe</code>, no <code>ngOnDestroy</code>, no manual change detection anywhere.',
      'The app still updates with zone.js removed (zoneless): signals drive the view.',
    ],
  },

  pitfalls: [
    { t: 'Mutating objects inside a signal', symptom: 'You push into an array or change a field and the screen does not update.', cause: 'The reference did not change, so <code>Object.is</code> says "equal"; no notification.', fix: 'Replace: <code>items.update(a =&gt; [...a, x])</code>, <code>user.update(u =&gt; ({ ...u, plan }))</code>. Or give the signal a custom <code>equal</code> if you really must mutate.' },
    { t: 'Using effect to derive state', symptom: 'Flicker, double renders, state out of sync for a tick, hard-to-follow update chains.', cause: '<code>effect(() =&gt; b.set(f(a())))</code> runs later than the template; the view first shows stale b.', fix: 'Use <code>computed</code> (read-only) or <code>linkedSignal</code> (writable).' },
    { t: 'Effect created outside an injection context', symptom: 'NG0203: "effect() can only be used within an injection context".', cause: 'Calling <code>effect</code> in a method, callback, or after an <code>await</code>.', fix: 'Create it in the constructor/field initialiser, or pass <code>{ injector }</code> (or use <code>runInInjectionContext</code>).' },
    { t: 'Reads after await are not tracked', symptom: 'An effect runs once and never again, even though a signal it "uses" changes.', cause: 'Only signals read <b>synchronously</b> during the run are dependencies.', fix: 'Read signals at the top of the effect into local variables, then do the async work.' },
    { t: 'Writing a signal inside computed', symptom: 'Error: "Writing to signals is not allowed in a computed".', cause: 'Computeds must be pure.', fix: 'Move the write into an event handler, effect (last resort) or model it as <code>linkedSignal</code>.' },
    { t: 'Forgetting to call the signal', symptom: 'The template prints <code>[Signal: 5]</code> or a function body; conditions always truthy.', cause: '<code>{{ count }}</code> instead of <code>{{ count() }}</code>; <code>@if (loading)</code> instead of <code>loading()</code>.', fix: 'Always call. Strict template type-checking catches many cases.' },
    { t: 'Heavy or throwing computed', symptom: 'UI jank on every change, or the same error thrown from every reader.', cause: 'Expensive work in a computed that depends on a hot signal; errors are cached.', fix: 'Narrow dependencies, split into smaller computeds, add <code>equal</code>, move big work to a worker/resource.' },
    { t: 'Infinite effect loop', symptom: 'The tab freezes; the effect keeps re-running.', cause: 'The effect writes a signal that it also reads.', fix: 'Read the dependency inside <code>untracked</code> if it is not a trigger, or redesign with <code>computed</code>.' },
    { t: 'Plain field in a zoneless app', symptom: 'A value updated in <code>setTimeout</code>/a promise never appears on screen.', cause: 'No zone.js to notice; plain fields are invisible.', fix: 'Make it a signal (or call <code>markForCheck</code> in legacy code).' },
  ],

  checklist: [
    'State shown in templates is a <b>signal</b>; derived values are <b>computed</b>; nothing is derived with effects.',
    'Writable signals are private in services; the public API is <code>asReadonly()</code> plus methods.',
    'Objects and arrays inside signals are replaced immutably.',
    'Every <code>effect</code> leaves Angular (storage, DOM library, logging) and uses <code>onCleanup</code> for timers/listeners.',
    'Dependencies in effects are read synchronously; non-trigger reads use <code>untracked</code>.',
    'Effects are created in an injection context (constructor/field) or with an explicit <code>injector</code>.',
    '<code>linkedSignal</code> is used for "derived but overridable" state instead of signal + effect.',
    'Computeds that build new objects have an <code>equal</code> function if downstream work is costly.',
    'No component relies on a plain field changing in a timer/promise.',
  ],
  quiz: [
    { q: 'You need <code>fullName</code> from <code>first</code> and <code>last</code> signals. What is the right tool?', a: ['effect that sets a fullName signal', 'computed', 'BehaviorSubject', 'untracked'], c: 1, why: 'Pure derivation is exactly what <code>computed</code> is for: lazy, cached, no side effects.' },
    { q: 'When does the function of a <code>computed</code> run?', a: ['Immediately when a dependency is set', 'Every change detection', 'Lazily when read, and only if a dependency changed', 'Only once'], c: 2, why: 'Writes only mark it dirty; the value is pulled on read and cached.' },
    { q: 'You do <code>items().push(x)</code> on a signal holding an array. What happens?', a: ['Views update', 'Nothing: same reference, no notification', 'Error', 'The effect re-runs'], c: 1, why: 'Use <code>update(a =&gt; [...a, x])</code>. Signals detect change by reference (or your equal function).' },
    { q: 'What does <code>untracked(() =&gt; theme())</code> do inside an effect?', a: ['Stops the effect', 'Reads <code>theme</code> without making it a dependency', 'Makes theme writable', 'Defers the read to next tick'], c: 1, why: 'It clears the active consumer, so no dependency is recorded.' },
    { q: 'Why are signal graphs "glitch-free"?', a: ['Values are pushed eagerly in topological order', 'Writes push dirty flags, values are pulled lazily once', 'Effects run synchronously', 'zone.js batches updates'], c: 1, why: 'Recomputation happens on read, after all writes, so no inconsistent intermediate combination is observed.' },
    { q: 'Which is a legitimate use of effect?', a: ['Computing a total from items', 'Resetting a selection when a list changes', 'Writing the cart to localStorage', 'Calling a parent callback after a click'], c: 2, why: 'Persisting to storage is a side effect on the outside world. The others are computed/linkedSignal/output cases.' },
    { q: 'An effect reads a signal after <code>await</code>. What is wrong?', a: ['Nothing', 'That read is not tracked', 'It throws', 'The effect runs twice'], c: 1, why: 'Tracking only covers the synchronous part of the function.' },
    { q: 'What is the difference between <code>computed</code> and <code>linkedSignal</code>?', a: ['None', 'linkedSignal is writable and resets from a source', 'computed is async', 'linkedSignal is eager'], c: 1, why: 'linkedSignal is derived like computed but accepts set/update to override until the source changes.' },
  ],
  related: ['signal-components', 'resource', 'rxjs-interop', 'change-detection', 'state-services'],
});

BOOK.add({
  id: 'signal-components', part: 3, order: 2, icon: '🔌', minutes: 40,
  title: 'Signal inputs, outputs, model & queries',
  tagline: 'The whole component API as signals: input(), output(), model(), viewChild(), contentChildren() — and how to migrate from decorators.',
  summary: 'Modern components describe their public API with <b>functions instead of decorators</b>: <code>input()</code> and <code>input.required()</code> for data in, <code>output()</code> for events out, <code>model()</code> for two-way binding, and <code>viewChild()</code> / <code>contentChildren()</code> for reaching into the view. Inputs and queries are <b>read-only signals</b>, so they plug straight into <code>computed</code> and <code>effect</code> and replace <code>ngOnChanges</code>.',
  analogy: 'A component is a <b>shop counter with a letterbox</b>. <code>input()</code> is the letterbox: whatever the parent posts shows up as a value you can read, and you are told whenever a new letter arrives. <code>output()</code> is the <b>bell</b> you ring to tell the parent something happened. <code>model()</code> is a <b>shared whiteboard</b> both sides can write on. Queries are your <b>peephole</b> into the shelves behind you.',
  points: [
    '<code>input&lt;T&gt;(default)</code> returns a <b>read-only <code>InputSignal&lt;T&gt;</code></b>; <code>input.required&lt;T&gt;()</code> has no default and the compiler errors if the parent forgets it.',
    'Because an input is a signal, derive from it with <code>computed</code>; you rarely need <code>ngOnChanges</code> or setters any more.',
    '<code>input(x, { alias, transform })</code>: rename the binding, or coerce incoming values (<code>booleanAttribute</code>, <code>numberAttribute</code>).',
    '<code>output&lt;T&gt;()</code> gives an <code>OutputEmitterRef</code>: call <code>.emit(value)</code>. Not an <code>EventEmitter</code>, not an Observable (use <code>outputFromObservable</code>/<code>outputToObservable</code> to bridge).',
    '<code>model&lt;T&gt;()</code> is a <b>writable</b> input plus an automatic <code>valueChange</code> output, so parents can use <code>[(value)]="sig"</code>.',
    '<code>viewChild</code>, <code>viewChildren</code>, <code>contentChild</code>, <code>contentChildren</code> return <b>signals</b>: no <code>ngAfterViewInit</code> needed; they update when the DOM changes.',
    'All of these are <b>compile-time recognised</b> function calls: they must be class field initialisers and called directly (not wrapped, not conditional).',
    'Migration is automated by Angular CLI schematics; the old decorators still work, so migrate gradually.',
  ],
  read: [
    { h: 'From decorators to functions: why', p: `
      <p>The decorator API (<code>@Input()</code>, <code>@Output()</code>, <code>@ViewChild()</code>) stores data in <b>plain mutable fields</b> that Angular overwrites behind your back. You learn about changes through lifecycle hooks (<code>ngOnChanges</code>), and querying results exist only after a specific hook (<code>ngAfterViewInit</code>). That made reactive code awkward and blocked zoneless, fine-grained change detection.</p>
      <p>The function API turns each member into a <b>signal</b>. Angular still writes the value (you cannot), but you read it like any other signal and everything downstream (computeds, effects, template bindings) is tracked automatically.</p>
      <table><tr><th>Need</th><th>Decorator era</th><th>Signal era</th></tr>
      <tr><td>Data in</td><td><code>@Input() name!: string</code></td><td><code>name = input.required&lt;string&gt;()</code></td></tr>
      <tr><td>React to a change</td><td><code>ngOnChanges</code> / setter</td><td><code>computed</code> / <code>effect</code> / <code>linkedSignal</code></td></tr>
      <tr><td>Event out</td><td><code>@Output() saved = new EventEmitter&lt;T&gt;()</code></td><td><code>saved = output&lt;T&gt;()</code></td></tr>
      <tr><td>Two-way</td><td><code>@Input() v</code> + <code>@Output() vChange</code></td><td><code>v = model&lt;T&gt;()</code></td></tr>
      <tr><td>Reach a child/element</td><td><code>@ViewChild('x') x!: ElementRef</code> (valid after view init)</td><td><code>x = viewChild.required&lt;ElementRef&gt;('x')</code></td></tr>
      <tr><td>Projected content</td><td><code>@ContentChildren(Tab) tabs!: QueryList&lt;Tab&gt;</code></td><td><code>tabs = contentChildren(Tab)</code></td></tr></table>` },
    { h: 'input() and input.required()', p: `
      <pre><code>@Component({
  selector: 'app-price',
  template: \`&lt;span [class.sale]="onSale()"&gt;{{ shown() | currency:currency() }}&lt;/span&gt;\`,
})
export class Price {
  amount = input.required&lt;number&gt;();                  // must be bound
  currency = input('INR');                               // optional, default 'INR'
  discount = input(0, { transform: numberAttribute });   // "10" -> 10
  onSale = input(false, { transform: booleanAttribute, alias: 'sale' });

  shown = computed(() =&gt; this.amount() * (1 - this.discount() / 100));
}
// parent: &lt;app-price [amount]="p.price" currency="USD" discount="10" sale /&gt;</code></pre>
      <ul>
        <li><b>Type:</b> <code>input&lt;string&gt;()</code> is <code>string | undefined</code>; <code>input('x')</code> infers <code>string</code>; <code>input.required&lt;string&gt;()</code> is <code>string</code>.</li>
        <li><b>Read-only:</b> there is no <code>.set()</code> on an input. If the child needs a local editable copy, use <code>linkedSignal(() =&gt; this.value())</code> or <code>model()</code>.</li>
        <li><b>Timing:</b> inputs are set <b>after construction</b>. Reading a required input in the constructor or a field initialiser (outside a reactive function) throws (NG0950); read it inside <code>computed</code>, <code>effect</code> or the template.</li>
        <li><b>transform</b> runs on every incoming value and must be a pure function with the input type as parameter. Built-ins <code>booleanAttribute</code> (so <code>&lt;x sale&gt;</code> works) and <code>numberAttribute</code> cover most cases.</li>
        <li><b>alias</b> changes the binding name only; prefer the same name as the field.</li>
        <li><b>Router:</b> with <code>provideRouter(routes, withComponentInputBinding())</code>, route params, query params and resolver data bind to inputs of the routed component by name.</li>
      </ul>` },
    { h: 'How it works inside: the input is a signal Angular writes', p: `
      <p>For each input the compiler records metadata (<code>isSignal: true</code>, name, alias, required, transform). Compile-time (AOT) or, in the playground, a small JIT transform, discovers these by reading the source because the call <code>input(...)</code> is just a normal function at runtime.</p>
      <p>At runtime <code>input()</code> returns an <b><code>InputSignal</code></b>: a <i>signal node</i> whose value only the framework can set. When a parent template binding <code>[amount]="expr"</code> is refreshed, Angular evaluates the expression and, if the value changed, applies the <b>transform</b> and writes the node (bumping its version). Everything that read <code>amount()</code> is notified exactly as with a normal signal: the child's computeds, effects and its template bindings.</p>
      <p>That is why there is no <code>ngOnChanges</code> need: "react when the input changes" is a <code>computed</code> or <code>effect</code> that reads it. And because the child view only depends on the signals it reads, a parent change that does not alter a given input does not touch the child at all.</p>
      <p class="note"><code>ngOnChanges</code> still exists and fires for signal inputs too, but <code>SimpleChanges</code> will not tell you more than the signal does; prefer signals.</p>` },
    { h: 'output(): events out (and bridging to RxJS)', p: `
      <pre><code>export class Rating {
  value = input.required&lt;number&gt;();
  rated = output&lt;number&gt;();                       // OutputEmitterRef&lt;number&gt;
  cleared = output();                              // no payload
  pick(n: number) { this.rated.emit(n); }
}
// parent: &lt;app-rating [value]="3" (rated)="save($event)" (cleared)="reset()" /&gt;</code></pre>
      <ul>
        <li><b>Not an Observable.</b> <code>OutputEmitterRef</code> has <code>emit()</code> and <code>subscribe()</code> but no operators and no <code>next</code>. It is cleaned up automatically when the component is destroyed. Emitting from a destroyed component throws, which catches leaks.</li>
        <li><b>Bridge in:</b> <code>outputFromObservable(obs$)</code> (from <code>@angular/core/rxjs-interop</code>) turns a stream into an output: <code>searched = outputFromObservable(this.term$.pipe(debounceTime(300)))</code>.</li>
        <li><b>Bridge out:</b> <code>outputToObservable(comp.rated)</code> gives an Observable of an output (useful when composing with <code>createComponent</code> or tests).</li>
        <li><b>Alias:</b> <code>output({ alias: 'ratedChange' })</code>.</li>
        <li><b>Naming rule:</b> do not prefix with <code>on</code> and do not clash with native DOM event names (<code>click</code>, <code>input</code>) unless you mean to shadow them.</li>
        <li>You may still use <code>EventEmitter</code> with <code>@Output()</code>; new code should not.</li>
      </ul>` },
    { h: 'model(): two-way binding without boilerplate', p: `
      <pre><code>@Component({
  selector: 'app-stepper',
  template: \`
    &lt;button (click)="value.update(v =&gt; v - 1)"&gt;-&lt;/button&gt;
    {{ value() }}
    &lt;button (click)="value.update(v =&gt; v + 1)"&gt;+&lt;/button&gt;\`,
})
export class Stepper {
  value = model(0);                // writable + emits "valueChange"
}
// parent:  &lt;app-stepper [(value)]="qty" /&gt;     (qty is a WritableSignal)
// or:      &lt;app-stepper [value]="qty()" (valueChange)="qty.set($event)" /&gt;</code></pre>
      <p><code>model()</code> declares <b>both</b> an input named <code>value</code> and an output named <code>valueChange</code>. Writing inside the child (<code>set</code>/<code>update</code>) updates the local value <b>and</b> emits <code>valueChange</code>; a new value from the parent updates the signal. The "banana-in-a-box" <code>[(x)]</code> works with a signal in the parent: Angular writes back to it on emit. <code>model.required&lt;T&gt;()</code> exists for mandatory two-way props.</p>
      <p><b>Use it for</b> reusable form-like controls (stepper, toggle, rating, dialog <code>open</code>). <b>Do not use it</b> to pass data deep through many levels (use a service or signal store) or as a replacement for events that are not "state" (use <code>output()</code>). Prefer <b>one</b> owner of truth: the parent holds the signal, the child edits it through the model.</p>` },
    { h: 'Signal queries: viewChild, viewChildren, contentChild, contentChildren', p: `
      <table><tr><th>Function</th><th>Looks in</th><th>Returns</th></tr>
      <tr><td><code>viewChild(x)</code></td><td>the component's own template</td><td><code>Signal&lt;T | undefined&gt;</code></td></tr>
      <tr><td><code>viewChild.required(x)</code></td><td>own template</td><td><code>Signal&lt;T&gt;</code> (throws if absent when read)</td></tr>
      <tr><td><code>viewChildren(x)</code></td><td>own template</td><td><code>Signal&lt;readonly T[]&gt;</code></td></tr>
      <tr><td><code>contentChild(x)</code> / <code>.required</code></td><td>content projected into <code>&lt;ng-content&gt;</code> by the parent</td><td><code>Signal&lt;T | undefined&gt;</code></td></tr>
      <tr><td><code>contentChildren(x)</code></td><td>projected content</td><td><code>Signal&lt;readonly T[]&gt;</code></td></tr></table>
      <pre><code>export class Form {
  nameInput = viewChild&lt;ElementRef&lt;HTMLInputElement&gt;&gt;('nameInput');   // template ref #nameInput
  rows = viewChildren(Row);                                         // component type
  total = computed(() =&gt; this.rows().reduce((s, r) =&gt; s + r.amount(), 0));

  constructor() {
    effect(() =&gt; this.nameInput()?.nativeElement.focus());          // reacts when the element appears
  }
}
export class Tabs {
  tabs = contentChildren(Tab, { descendants: true });               // default is direct children only
  panel = contentChild('panel', { read: ElementRef });              // read: pick what to get back
}</code></pre>
      <ul>
        <li><b>Locator:</b> a component/directive class, or a template reference name string. <code>{ read: Token }</code> chooses what you get (e.g. <code>ElementRef</code> or <code>ViewContainerRef</code> of that node).</li>
        <li><b>Reactive:</b> results are signals, so a <code>computed</code> over <code>rows()</code> updates when rows are added or removed by <code>@if</code>/<code>@for</code>. No <code>QueryList.changes</code> subscription.</li>
        <li><b>Timing:</b> before the view is created the value is <code>undefined</code> (or empty array); a <code>.required</code> query throws if read too early. Read it from effects, computeds, event handlers, or <code>afterNextRender</code>, not the constructor body.</li>
        <li><b><code>static</code> option is gone:</b> signal queries have no static/dynamic distinction, they simply update.</li>
        <li><b><code>@if</code> content:</b> an element inside a false <code>@if</code> is not in the query result.</li>
      </ul>` },
    { h: 'Comparison with decorators, and when to keep them', p: `
      <p>The decorator forms keep working and Angular continues to support them, but the Angular team recommends the function forms for new code. Real differences:</p>
      <ul>
        <li><b>Types:</b> a required signal input is enforced by the template compiler (error if unbound); <code>@Input() x!: T</code> is a lie the compiler cannot verify.</li>
        <li><b>Lifecycle:</b> decorator queries are only safe after <code>ngAfterViewInit</code>; signal queries are safe whenever read reactively.</li>
        <li><b>Immutability:</b> signal inputs cannot be assigned by the child, which removes a class of "who changed my input" bugs.</li>
        <li><b>Change detection:</b> signal inputs integrate with zoneless/OnPush skipping; setter-based inputs do not give fine-grained dependency tracking.</li>
        <li><b>Inheritance and mixins:</b> signal members are field initialisers; that works with inheritance, but each must be a direct <code>input()</code> call (no helper that returns one).</li>
        <li><b>Third-party libraries</b> compiled with decorators remain fully compatible with signal-based parents.</li>
      </ul>
      <p class="note">Dynamic creation has first-class support: <code>createComponent(Cmp, { bindings: [inputBinding('amount', () =&gt; 5), outputBinding('rated', fn), twoWayBinding('value', sig)] })</code> (these helpers exist in the core package; check angular.dev for the exact signature in your version).</p>` },
    { h: 'Migrating with the schematics', p: `
      <p>Angular ships automated migrations. Run on a clean git tree and review the diff:</p>
      <pre><code>ng generate @angular/core:signal-input-migration     # @Input -> input()
ng generate @angular/core:output-migration           # @Output -> output()
ng generate @angular/core:signal-queries-migration   # @ViewChild/@ContentChild(ren) -> signal queries
ng generate @angular/core:signals                    # interactive menu that runs the above</code></pre>
      <ul>
        <li>Inputs used with setters or assigned in TypeScript are skipped or need manual work (the tool can run in <code>--best-effort-mode</code> and will leave a TODO).</li>
        <li>Code that does <code>this.name</code> now needs <code>this.name()</code>: the schematic rewrites usages in the class, templates and host bindings; check spec files and anything accessing the component from outside.</li>
        <li><code>ngOnChanges</code> logic is not rewritten into <code>computed</code>; do that by hand where it pays off.</li>
        <li>Migrate <b>leaf components first</b>, run tests, commit in small steps. There is no deadline: both styles coexist.</li>
      </ul>` },
    { h: 'Patterns and API design for reusable components', p: `
      <ul>
        <li><b>Keep inputs small and primitive;</b> pass an object only when the child genuinely needs all of it, otherwise every change re-evaluates more.</li>
        <li><b>Derive, do not copy:</b> <code>label = computed(() =&gt; this.name().toUpperCase())</code> instead of an effect writing a second field.</li>
        <li><b>Editable copy:</b> <code>draft = linkedSignal(() =&gt; this.value())</code>, then emit <code>saved</code> on submit.</li>
        <li><b>Controlled vs uncontrolled:</b> <code>model()</code> for controlled-by-parent; internal state signal + <code>output()</code> for uncontrolled.</li>
        <li><b>Host bindings</b> can read signals too: <code>host: { '[class.active]': 'active()' }</code>.</li>
        <li><b>Composition:</b> prefer content projection + <code>contentChildren</code> for compound components (tabs, accordion, menu) over passing arrays of configuration.</li>
        <li><b>Directives</b> use the same APIs: a <code>[appTooltip]</code> directive can declare <code>text = input.required&lt;string&gt;({ alias: 'appTooltip' })</code>.</li>
      </ul>` },
  ],
  terms: [
    ['input()', 'Function that declares a signal-based component/directive input. Returns a read-only <code>InputSignal</code>.'],
    ['input.required()', 'Variant without default; the template compiler requires the parent to bind it.'],
    ['InputSignal', 'The read-only signal type returned by <code>input()</code>; only Angular writes it.'],
    ['transform', 'Pure function applied to incoming input values (e.g. <code>booleanAttribute</code>, <code>numberAttribute</code>).'],
    ['alias', 'Public binding name different from the field name, set in the options object.'],
    ['output()', 'Function that declares an event output; returns an <code>OutputEmitterRef</code> with <code>emit()</code>.'],
    ['OutputEmitterRef', 'Lightweight emitter used by <code>output()</code>; not an RxJS Observable, auto-cleaned on destroy.'],
    ['outputFromObservable / outputToObservable', 'Interop helpers (<code>@angular/core/rxjs-interop</code>) that turn an Observable into an output and an output into an Observable.'],
    ['model()', 'Writable input paired with a <code>&lt;name&gt;Change</code> output; enables <code>[(name)]</code> two-way binding.'],
    ['Two-way binding', 'Syntax <code>[(x)]="sig"</code>: shorthand for <code>[x]="sig()"</code> plus <code>(xChange)="sig.set($event)"</code>.'],
    ['viewChild / viewChildren', 'Signal queries over the component\'s own template (single or list).'],
    ['contentChild / contentChildren', 'Signal queries over content projected by the parent through <code>&lt;ng-content&gt;</code>.'],
    ['Query locator', 'The thing you search for: a component/directive class or a template reference variable name.'],
    ['read option', 'Query option choosing which token to return for the match (<code>ElementRef</code>, <code>ViewContainerRef</code>, a directive...).'],
    ['descendants', 'Option for content queries; <code>true</code> also finds nested matches, default is direct children.'],
    ['withComponentInputBinding', 'Router feature that binds route/query params and resolver data to component inputs by name.'],
  ],
  links: [
    ['angular.dev: Signal inputs', 'https://angular.dev/guide/signals/inputs'],
    ['angular.dev: Custom events with outputs', 'https://angular.dev/guide/components/outputs'],
    ['angular.dev: Model inputs (two-way)', 'https://angular.dev/guide/signals/model'],
    ['angular.dev: Signal queries', 'https://angular.dev/guide/signals/queries'],
    ['angular.dev: Migrations', 'https://angular.dev/reference/migrations'],
    ['angular.dev: RxJS interop with component outputs', 'https://angular.dev/ecosystem/rxjs-interop/output-interop'],
  ],

  arch: [
    {
      id: 'api', title: 'Input down, output up', vb: [360, 560],
      desc: 'A parent signal feeds a child <code>input()</code>; the child derives with <code>computed</code>; a click calls <code>output().emit</code> and the parent handler writes the signal again. Pick <b>Required input missing</b> to see what happens when a binding is absent.',
      normal: 'Normal day: values flow down through the input, events flow back up through the output.',
      labels: { sent: 'changes', done: 'rendered / handled', waiting: 'waiting', retry: 'retries', dlq: 'NG0950', failed: 'dropped' },
      zones: [{ label: 'Parent', x: 8, y: 80, w: 150, h: 380, tone: 'ext' }, { label: 'Child component', x: 198, y: 80, w: 154, h: 380, tone: 'net' }],
      nodes: [
        { id: 'user', label: 'User types', sub: 'in parent', icon: '⌨️', x: 85, y: 36, kind: 'source', rate: 1.2, w: 110,
          info: { what: 'Any event in the parent that changes state: typing, selecting, a route change.' } },
        { id: 'psig', label: 'qty signal', sub: 'parent state', icon: '📡', x: 85, y: 120, w: 110, conc: 4, cap: 10,
          info: { what: 'The parent\'s writable signal, the single owner of the truth.' } },
        { id: 'bind', label: '[qty]="qty()"', sub: 'binding', icon: '🔗', x: 85, y: 200, w: 110, conc: 4, cap: 10,
          info: { what: 'The parent template evaluates the expression during its refresh and writes the child input if the value changed.', breaks: ['Forgetting <code>()</code> binds the signal function, not its value'] } },
        { id: 'inp', label: 'input()', sub: 'InputSignal', icon: '📥', x: 275, y: 200, w: 110, conc: 4, cap: 10,
          info: { what: 'Read-only signal node written by Angular. Applies <code>transform</code> first.', how: ['Set after construction', 'Required inputs have no default'], breaks: ['Required input never bound: compile error; read too early: NG0950'] } },
        { id: 'cmp', label: 'computed', sub: 'derive in child', icon: '🧮', x: 275, y: 282, w: 110, conc: 4, cap: 8,
          info: { what: '<code>computed(() =&gt; qty() * price())</code>: replaces <code>ngOnChanges</code>.' } },
        { id: 'ctpl', label: 'Child view', sub: 'template', icon: '🧩', x: 275, y: 364, w: 110, conc: 3, cap: 6,
          info: { what: 'Child bindings read the computed; only this view refreshes.' } },
        { id: 'out', label: 'output()', sub: 'emit(value)', icon: '🔔', x: 85, y: 364, w: 110, conc: 4, cap: 10,
          info: { what: 'A click in the child calls <code>rated.emit(n)</code>. Listeners in the parent template run synchronously.' } },
        { id: 'handler', label: 'Parent handler', sub: '(rated)="save()"', icon: '📤', x: 85, y: 440, kind: 'store', w: 110,
          info: { what: 'The parent decides what to do: usually <code>qty.set($event)</code>, which closes the loop.' } },
        { id: 'err', label: 'NG0950', sub: 'input not set', icon: '🛑', x: 275, y: 440, kind: 'dlq', queue: true, qmax: 20, w: 100,
          info: { what: 'Reading a required input before a value exists (for example in a constructor) throws.', how: ['Read inside computed/effect/template instead'] } },
      ],
      links: [
        { from: 'user', to: 'psig', label: 'set' },
        { from: 'psig', to: 'bind' },
        { from: 'bind', to: 'inp', label: 'write' },
        { from: 'inp', to: 'cmp' },
        { from: 'cmp', to: 'ctpl' },
        { from: 'ctpl', to: 'out', label: 'click', at: 0.5 },
        { from: 'out', to: 'handler', label: 'emit' },
        { from: 'bind', to: 'err', fail: true, via: [[180, 240], [275, 240]], label: 'unset' },
      ],
      scenarios: [
        { id: 'missing', label: 'Required input missing', down: ['inp'], desc: '<b>The input is not available</b> (not bound, or read too early). Items fall to the red NG0950 box. With a template binding the compiler catches a missing required input at build time; the runtime error appears when you read it in a constructor.' },
        { id: 'rapid', label: 'Rapid changes ×4', load: 4, desc: '<b>Parent state changes 4× faster.</b> Only the views that read the changed signals are refreshed; a child whose inputs did not change is skipped entirely.' },
        { id: 'slowchild', label: 'Slow child view', slow: { ctpl: 0.25 }, desc: '<b>The child template is heavy.</b> Work backs up at the child; the parent is unaffected. Fix: split the child, use <code>@defer</code>, narrow what the input contains.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A change travels down, an event travels up', diagram: 'api',
      steps: [
        { t: 'Parent state changes', links: ['user>psig'], d: '<p>An event handler runs <code>qty.set(3)</code>. The parent view, which read <code>qty()</code>, is marked dirty.</p>' },
        { t: 'Parent view refreshes', links: ['psig>bind'], d: '<p>On the next tick the parent evaluates <code>[qty]="qty()"</code>.</p>' },
        { t: 'Angular writes the child input', links: ['bind>inp'], d: '<p>If the value differs from the previous binding value, Angular applies the input <b>transform</b> and writes the input signal node (version++).</p>', tip: 'Only the child that reads this input is notified.' },
        { t: 'Child derives and re-renders', links: ['inp>cmp', 'cmp>ctpl'], d: '<p>Computeds that read <code>qty()</code> are marked stale, recomputed when the child template reads them, and the child view patches the DOM.</p>' },
        { t: 'User interacts with the child', nodes: ['ctpl'], d: '<p>A click handler in the child decides to tell the parent, e.g. <code>this.rated.emit(5)</code>.</p>' },
        { t: 'Output notifies the parent', links: ['ctpl>out', 'out>handler'], d: '<p><code>emit</code> calls every listener registered by parent templates, synchronously. The parent handler updates its signal, closing the loop.</p>', warn: 'The child never mutates the input; it asks the parent (or a model) to change it.' },
      ],
    },
  ],

  options: {
    intro: 'Several ways to move data and events between components. The modern default is the signal functions; the others have specific roles.',
    cols: ['', '@Input / @Output decorators', 'input() / output()', 'model()', 'Shared service / store', 'Router bound inputs'],
    rows: [
      ['Direction', 'Parent to child / child to parent', 'Same', 'Both (two-way)', 'Anywhere', 'Route to component'],
      ['Value is a signal', 'No (plain field)', 'Yes (read-only)', 'Yes (writable)', 'Yes (your design)', 'Yes (it is an input)'],
      ['React to change', 'ngOnChanges / setter', 'computed / effect', 'computed / effect', 'computed / effect', 'computed / effect'],
      ['Required enforcement', 'No', 'Yes (<code>input.required</code>)', 'Yes (<code>model.required</code>)', 'n/a', 'n/a'],
      ['Zoneless friendly', 'Only with OnPush discipline', 'Yes', 'Yes', 'Yes', 'Yes'],
      ['Coupling', 'Explicit, local', 'Explicit, local', 'Explicit, two-way', 'Implicit, global', 'Explicit via route'],
      ['Use for', 'Legacy code', '<b>Default</b> for data in, events out', 'Reusable controls (toggle, stepper, dialog open)', 'Siblings, deep trees, cross-feature state', 'Page components reading URL data'],
    ],
    best: [
      { name: 'input() + output()', when: '<b>Recommended default.</b> One-way data flow: data down, events up.' },
      { name: 'model()', when: 'A control whose value both sides edit: <code>[(value)]</code>. Keep one owner (the parent signal).' },
      { name: 'Shared service with signals', when: 'Components that are far apart or siblings; avoid threading data through many layers ("prop drilling").' },
      { name: 'withComponentInputBinding', when: 'Routed components that need <code>:id</code>, query params or resolver data without injecting <code>ActivatedRoute</code>.' },
      { name: 'Decorators', when: 'Existing code and libraries; migrate gradually with the schematics.' },
    ],
  },
  decide: {
    title: 'How should these two components talk?', start: 'q1',
    nodes: {
      q1: { q: 'Is the parent directly rendering the child (parent/child relation)?', a: [['Yes', 'q2'], ['No (siblings, far apart)', 'rService']] },
      q2: { q: 'Does the child only need to <b>receive</b> data?', a: [['Yes', 'rInput'], ['No, it also changes it', 'q3']] },
      q3: { q: 'What does the child need to tell the parent?', a: [['A new value of state the parent owns (value, open/closed)', 'rModel'], ['An event (saved, deleted)', 'rOutput'], ['Nothing; the parent needs to call or measure the child', 'rQuery']] },
      rInput: { r: 'input() / input.required()', why: 'Read-only signal; derive with computed.' },
      rModel: { r: 'model()', why: 'Two-way binding with a single source of truth in the parent.' },
      rOutput: { r: 'output()', why: 'Events up. The parent decides how to react.' },
      rQuery: { r: 'viewChild() / contentChildren()', why: 'Signal queries; prefer inputs/outputs when possible and queries only for imperative needs (focus, scroll).' },
      rService: { r: 'Shared service holding signals', why: 'Avoids prop drilling; expose readonly signals and methods.' },
    },
  },

  cost: {
    intro: 'A <b>migration effort budget</b> (person-hours). Moving a codebase from decorators to signal APIs is mostly mechanical; estimate how much you can automate.',
    measure: { suffix: ' h', per: ' total', unit: 'h' },
    inputs: [
      { id: 'inputs', label: '@Input properties', min: 10, max: 2000, val: 300, log: true, unit: '' },
      { id: 'outputs', label: '@Output properties', min: 5, max: 1000, val: 120, log: true, unit: '' },
      { id: 'queries', label: '@ViewChild/@ContentChild usages', min: 5, max: 1000, val: 80, log: true, unit: '' },
      { id: 'skip', label: 'Share the schematics cannot convert (%)', min: 0, max: 60, val: 15, unit: '%' },
    ],
    plans: [
      { name: 'Manual rewrite', note: 'about 6 minutes per member, plus fixing usages', items: [
        { label: 'Members rewritten by hand', unit: 'hours', price: 0.1, qty: v => v.inputs + v.outputs + v.queries },
        { label: 'Fixing templates, specs and usages', unit: 'hours', price: 0.15, qty: v => v.inputs + v.queries },
      ] },
      { name: 'Schematics + manual leftovers', note: 'run migrations, review diffs, fix the rest', items: [
        { label: 'Run, review and fix diffs (about 1 min per member)', unit: 'hours', price: 0.017, qty: v => v.inputs + v.outputs + v.queries },
        { label: 'Hand-migrating what the tool skipped (about 15 min each)', unit: 'hours', price: 0.25, qty: v => (v.inputs + v.outputs + v.queries) * v.skip / 100 },
        { label: 'Test fixes', unit: 'hours', price: 0.05, qty: v => v.inputs * v.skip / 100 },
      ] },
      { name: 'Leave decorators, migrate only new code', note: 'zero effort now; mixed style later', noBest: true, items: [
        { label: 'Convention docs and lint rule', unit: 'hours', price: 4, qty: v => 1 },
      ] },
    ],
    tips: [
      'Run the schematics per folder or per feature and commit each; reviewing a 5-file diff is easy, a 500-file diff is not.',
      'Convert <b>leaf</b> components first; components used by many parents have more call sites to touch.',
      'You do not have to migrate everything; the two styles interoperate fully.',
      'Add a lint rule (for example in angular-eslint) so new code uses <code>input()</code>/<code>output()</code>.',
    ],
  },

  playground: [
    {
      title: 'input.required, transform, alias and output',
      desc: 'A rating widget. <code>value</code> is required, <code>max</code> uses an alias and a numeric transform, <code>rated</code> is an output. The parent owns the state and updates it on <code>(rated)</code>.',
      try: ['Click a star: the child emits, the parent sets the signal, the input flows back down.', 'Change <code>outOf="5"</code> to <code>outOf="8"</code> in the parent template (a string is converted by <code>numberAttribute</code>).', 'Remove <code>[value]</code> from the parent: the template compiler reports the missing required input (check the Console).'],
      code: `import { Component, signal, computed, input, output, numberAttribute } from '@angular/core';

@Component({
  selector: 'app-rating',
  template: \`
    @for (s of stars(); track s) {
      <button (click)="rated.emit(s)">{{ s <= value() ? '★' : '☆' }}</button>
    }
    <small> {{ value() }} / {{ max() }}</small>
  \`,
})
export class Rating {
  value = input.required<number>();
  max = input(5, { alias: 'outOf', transform: numberAttribute });
  rated = output<number>();
  stars = computed(() => Array.from({ length: this.max() }, (_, i) => i + 1));
}

@Component({
  selector: 'app-root',
  imports: [Rating],
  template: \`
    <h3>Rate this shop</h3>
    <app-rating [value]="score()" outOf="5" (rated)="score.set($event)" />
    <p>Parent state: {{ score() }}</p>
  \`,
})
export class App {
  score = signal(2);
}`,
    },
    {
      title: 'model(): two-way binding',
      desc: 'A stepper using <code>model()</code>. The parent binds with <code>[(value)]</code> to its own signal and can also change it from outside.',
      try: ['Press + and - in the stepper: the parent text updates (writes back through <code>valueChange</code>).', 'Press "Reset to 10" in the parent: the child updates.', 'Replace <code>[(value)]="qty"</code> with <code>[value]="qty()" (valueChange)="qty.set($event)"</code>: same behaviour.'],
      code: `import { Component, signal, model } from '@angular/core';

@Component({
  selector: 'app-stepper',
  template: \`
    <button (click)="value.update(v => v - 1)">-</button>
    <b> {{ value() }} </b>
    <button (click)="value.update(v => v + 1)">+</button>
  \`,
})
export class Stepper {
  value = model(0);
}

@Component({
  selector: 'app-root',
  imports: [Stepper],
  template: \`
    <app-stepper [(value)]="qty" />
    <p>Parent sees qty = {{ qty() }}</p>
    <button (click)="qty.set(10)">Reset to 10</button>
  \`,
})
export class App {
  qty = signal(1);
}`,
    },
    {
      title: 'Signal queries: contentChildren and viewChild',
      desc: 'A tab group collects its projected <code>app-tab</code> children with <code>contentChildren</code> and derives the current tab with <code>computed</code>. The root uses <code>viewChild</code> to call the group.',
      try: ['Click the tab buttons.', 'Add a fourth <code>&lt;app-tab&gt;</code> in the root template: the buttons update without any subscription.', 'Wrap one tab in <code>@if (showPrices())</code> and toggle it: the query result changes.'],
      code: `import { Component, signal, computed, input, contentChildren, viewChild } from '@angular/core';

@Component({ selector: 'app-tab', template: '' })
export class Tab {
  label = input.required<string>();
  body = input('');
}

@Component({
  selector: 'app-tabs',
  template: \`
    @for (t of tabs(); track t.label(); let i = $index) {
      <button [disabled]="i === index()" (click)="index.set(i)">{{ t.label() }}</button>
    }
    <p>{{ current()?.body() }}</p>
    <ng-content />
  \`,
})
export class Tabs {
  tabs = contentChildren(Tab);
  index = signal(0);
  current = computed(() => this.tabs()[this.index()]);
  select(i: number) { this.index.set(i); }
}

@Component({
  selector: 'app-root',
  imports: [Tabs, Tab],
  template: \`
    <app-tabs>
      <app-tab label="Info" body="Opening hours 9-5" />
      <app-tab label="Prices" body="Coffee 3, tea 2" />
      <app-tab label="Map" body="Next to the station" />
    </app-tabs>
    <button (click)="group().select(2)">Jump to Map</button>
  \`,
})
export class App {
  group = viewChild.required(Tabs);
}`,
    },
  ],

  build: {
    intro: 'Build a reusable, signal-based <code>Rating</code> control and use it in a form-like parent; then migrate an old decorator component with the schematic.',
    arch: 'Two standalone components: <code>Rating</code> (input.required, output, model) and a parent page. A third step runs the migration schematic on a legacy component.',
    steps: [
      { t: 'Generate the component', d: 'Standalone is the default; the CLI creates the class, template and spec.',
        shell: 'ng generate component rating\n# creates src/app/rating/rating.ts (+ .html, .css, .spec.ts)' },
      { t: 'Write the signal API', d: 'A model for the value, an input for the maximum, an output for "committed" events.',
        code: `// src/app/rating/rating.ts
import { Component, computed, input, model, numberAttribute, output } from '@angular/core';

@Component({
  selector: 'app-rating',
  template: \`
    @for (s of stars(); track s) {
      <button type="button" [attr.aria-pressed]="s <= value()"
              (click)="pick(s)">{{ s <= value() ? '★' : '☆' }}</button>
    }
  \`,
})
export class Rating {
  value = model(0);                                         // [(value)]
  max = input(5, { transform: numberAttribute });           // max="10" works
  committed = output<number>();                             // (committed)="..."
  stars = computed(() => Array.from({ length: this.max() }, (_, i) => i + 1));

  pick(n: number) {
    this.value.set(n);
    this.committed.emit(n);
  }
}` },
      { t: 'Use it in a parent', d: 'The parent owns one signal and listens for the commit event.',
        code: `// src/app/app.ts
import { Component, signal } from '@angular/core';
import { Rating } from './rating/rating';

@Component({
  selector: 'app-root',
  imports: [Rating],
  template: \`
    <app-rating [(value)]="score" max="7" (committed)="log($event)" />
    <p>Score: {{ score() }}</p>
  \`,
})
export class App {
  score = signal(3);
  log(n: number) { console.log('committed', n); }
}` },
      { t: 'Migrate a legacy component', d: 'Run the schematics on a clean git tree and read the diff before committing.',
        shell: 'git status                      # must be clean\nng generate @angular/core:signal-input-migration\nng generate @angular/core:output-migration\nng generate @angular/core:signal-queries-migration\nng test                         # fix call sites that now need ()' },
      { t: 'Test the component API', d: 'Set inputs through the fixture\'s component reference with <code>setInput</code> and read outputs with a spy.',
        test: `// rating.spec.ts
const fixture = TestBed.createComponent(Rating);
fixture.componentRef.setInput('max', 3);
const spy = vi.fn();
fixture.componentInstance.committed.subscribe(spy);
fixture.detectChanges();
fixture.nativeElement.querySelectorAll('button')[1].click();
expect(spy).toHaveBeenCalledWith(2);` },
    ],
    verify: [
      'Omitting a required input in a parent template produces a compile error.',
      'Two-way binding updates the parent signal; programmatic changes in the parent update the child.',
      'No <code>ngOnChanges</code>, <code>ngAfterViewInit</code> or <code>EventEmitter</code> is needed anywhere in the new code.',
    ],
  },

  pitfalls: [
    { t: 'Assigning to an input', symptom: 'TypeScript error "Property set does not exist" or runtime failure when writing <code>this.name = x</code>.', cause: 'Signal inputs are read-only.', fix: 'Use <code>linkedSignal(() =&gt; this.name())</code> for a local copy or <code>model()</code> if the parent should see the change.' },
    { t: 'Reading an input too early', symptom: 'NG0950 "Input is required but no value is available yet".', cause: 'Reading <code>this.amount()</code> in the constructor or a field initialiser outside a reactive function.', fix: 'Read it inside <code>computed</code>, <code>effect</code> or the template.' },
    { t: 'Wrapping input() in a helper', symptom: 'The input is silently not recognised: the binding does nothing or the compiler complains.', cause: 'The compiler only recognises direct <code>input()</code> calls as field initialisers.', fix: 'Write <code>x = input(...)</code> literally; build shared behaviour with directives or composition.' },
    { t: 'Using model() for everything', symptom: 'Hard-to-follow ping-pong between components, values changing from two places.', cause: 'Two-way binding makes data flow both ways.', fix: 'Default to input + output; use <code>model</code> only for control-like components with one clear owner.' },
    { t: 'Reading a viewChild in the constructor', symptom: 'Value is <code>undefined</code> or <code>.required</code> throws.', cause: 'The view has not been created yet.', fix: 'Read from <code>effect</code>, <code>computed</code> or <code>afterNextRender</code>.' },
    { t: 'Forgetting the call in templates after migration', symptom: 'The UI shows function text or conditions are always truthy.', cause: '<code>{{ title }}</code> instead of <code>{{ title() }}</code>.', fix: 'Call it. Run the migration schematic, which rewrites templates, and keep strict templates on.' },
    { t: 'contentChildren returns nothing', symptom: 'The query list is empty although children exist.', cause: 'The matches are nested deeper than direct children, or they are in the component\'s own template (that is <code>viewChildren</code>).', fix: 'Add <code>{ descendants: true }</code> or use the correct query kind.' },
    { t: 'Mutating an object input', symptom: 'Parent and child both change the same object; updates look random.', cause: 'Objects are shared by reference.', fix: 'Treat inputs as immutable; emit an output with the changed copy.' },
  ],

  checklist: [
    'New components use <code>input()</code>/<code>input.required()</code>, <code>output()</code>, <code>model()</code>, never decorators.',
    'Required data is <code>input.required</code>, so a missing binding fails at compile time.',
    'Derived values from inputs are <code>computed</code>, not setters or <code>ngOnChanges</code>.',
    'Local editable copies use <code>linkedSignal</code>; inputs are never assigned.',
    '<code>model()</code> is used for control-like components with a single owning parent signal.',
    'Queries are read reactively (effect/computed/handlers), not in constructors.',
    'Outputs carry plain data (an event), not component instances or callbacks.',
    'A migration plan exists: schematics per feature, tests green after each step.',
  ],
  quiz: [
    { q: 'How do you declare a mandatory input in the modern API?', a: ['@Input({ required: true })', 'input.required&lt;T&gt;()', 'input&lt;T&gt;(required)', 'model&lt;T&gt;()'], c: 1, why: 'input.required has no default and the template compiler checks that the parent binds it.' },
    { q: 'Can a child call <code>this.name.set()</code> on an <code>input()</code>?', a: ['Yes', 'No, it is read-only', 'Only in ngOnInit', 'Only with transform'], c: 1, why: 'Inputs are written by Angular only. Use linkedSignal for a local copy or model() for two-way.' },
    { q: 'What does <code>model()</code> create?', a: ['Only an input', 'An input and an output named xChange', 'An Observable', 'A service'], c: 1, why: 'The pair enables [(x)] two-way binding.' },
    { q: 'Which replaces most uses of <code>ngOnChanges</code>?', a: ['effect only', 'computed/effect over signal inputs', 'A setter on the input', 'Nothing'], c: 1, why: 'Inputs are signals; reading them in computed/effect makes them reactive.' },
    { q: 'How do you convert a string attribute <code>max="10"</code> into a number input?', a: ['A pipe', 'input(5, { transform: numberAttribute })', 'parseInt in the template', 'Not possible'], c: 1, why: 'transform runs on every incoming value.' },
    { q: 'Which query finds elements the parent projected with <code>&lt;ng-content&gt;</code>?', a: ['viewChildren', 'contentChildren', 'inject', 'output'], c: 1, why: 'View queries look in your own template; content queries look in projected content.' },
    { q: 'What is <code>OutputEmitterRef</code> compared with <code>EventEmitter</code>?', a: ['The same thing', 'A lighter emitter that is not an Observable', 'A signal', 'A subject'], c: 1, why: 'It has emit/subscribe only; use outputToObservable when you need RxJS.' },
    { q: 'Why is reading a signal query in the constructor a bug?', a: ['Queries are async', 'The view does not exist yet', 'Signals cannot be read there', 'It runs twice'], c: 1, why: 'The result is empty until the view is created; read reactively instead.' },
  ],
  related: ['signals', 'resource', 'components', 'projection-lifecycle', 'routing'],
});

BOOK.add({
  id: 'resource', part: 3, order: 3, icon: '⏳', minutes: 45,
  title: 'Async signals: resource, rxResource & httpResource',
  tagline: 'Load async data as signals: params in, value / status / error out, with cancellation, reload and no race conditions.',
  summary: 'A <b>resource</b> connects an <b>async loader</b> to <b>signals</b>. You say which signals decide <i>what</i> to load (<code>params</code>) and <i>how</i> (<code>loader</code>); Angular re-runs the loader when the params change, <b>cancels or ignores the previous load</b>, and exposes <code>value()</code>, <code>status()</code>, <code>error()</code> and <code>isLoading()</code> as signals. <code>rxResource</code> does the same with Observables and <code>httpResource</code> with <code>HttpClient</code>.',
  analogy: 'A resource is a <b>waiter who refills your table whenever you change your order</b>. When you swap "tea" for "coffee" while the tea is still being poured, the waiter drops the tea (aborts it), fetches the coffee, and the table only ever shows the order you finally asked for. <code>status</code> is the little light on the kitchen door: idle, loading, resolved, error.',
  points: [
    '<code>resource({ params, loader })</code>: <code>params</code> is a reactive function; when its signals change the <code>loader</code> runs again with <code>{ params, abortSignal, previous }</code>.',
    '<b>Races are handled for you:</b> a new load aborts the previous one (<code>abortSignal</code>), and results from superseded loads are discarded even if your loader ignores the abort signal.',
    'Outputs are signals: <code>value</code>, <code>status</code>, <code>error</code>, <code>isLoading</code>, <code>hasValue()</code>, plus <code>reload()</code> and local <code>set()/update()</code>.',
    '<b><code>params</code> returning <code>undefined</code> means "idle"</b>: the loader does not run. Use it for "wait until the user typed something".',
    '<code>rxResource({ params, stream })</code> takes an <b>Observable</b>-returning <code>stream</code> (and can emit many values); <code>httpResource(() =&gt; url)</code> goes through <code>HttpClient</code> and its interceptors.',
    '<b>Read <code>value()</code> carefully:</b> in the <code>error</code> state reading it <b>throws</b>. Guard with <code>hasValue()</code> or check <code>status()</code> first.',
    'Resources are for <b>reading</b> data. Writes (POST/PUT/DELETE) are still done with <code>HttpClient</code> in event handlers, then <code>reload()</code> or <code>set()</code> the resource.',
    'The resource APIs are newer than signals themselves: check the stability labels on angular.dev for your version before building on them in critical paths.',
  ],
  read: [
    { h: 'The problem resource solves', p: `
      <p>Loading data in a component used to mean: an <code>ngOnInit</code> or effect, an <code>HttpClient</code> call, a <code>subscribe</code>, a <code>loading</code> boolean, an <code>error</code> field, <code>takeUntilDestroyed</code>, and a <code>switchMap</code> if the input can change. Every team re-wrote the same loading state machine, and forgot the race condition.</p>
      <p><b>Race condition:</b> the user clicks product 1, then quickly product 2. Two requests fly; request 1 is slow and finishes last. If you assign results as they arrive, the screen shows product 1 while the URL says 2. A resource makes "latest wins" the default.</p>
      <p>A resource is the <b>reactive version of "fetch when inputs change"</b>: dependencies are signals, results are signals, and the lifecycle is tied to the injector (destroyed with the component).</p>` },
    { h: 'resource(): params, loader and the result signals', p: `
      <pre><code>import { resource, signal } from '@angular/core';

export class UserPage {
  id = signal(1);

  user = resource({
    params: () =&gt; this.id(),                                  // reactive; undefined = idle
    loader: async ({ params: id, abortSignal }) =&gt; {
      const res = await fetch('/api/users/' + id, { signal: abortSignal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return (await res.json()) as User;
    },
    defaultValue: undefined,                                  // optional initial value
  });
}</code></pre>
      <pre><code>&lt;!-- template --&gt;
@switch (user.status()) {
  @case ('loading') { &lt;p&gt;Loading...&lt;/p&gt; }
  @case ('error')   { &lt;p&gt;Failed: {{ user.error()?.message }}&lt;/p&gt; &lt;button (click)="user.reload()"&gt;Retry&lt;/button&gt; }
  @default          { @if (user.hasValue()) { &lt;h2&gt;{{ user.value().name }}&lt;/h2&gt; } }
}</code></pre>
      <p><b>Options</b> (confirmed in the Angular 22 source): <code>params</code> (older name <code>request</code>, still accepted but renamed), <code>loader</code>, <code>stream</code> (streaming variant, below), <code>defaultValue</code>, <code>equal</code> (equality for the value signal), <code>injector</code> (when created outside an injection context), <code>debugName</code>. A resource must be created in an injection context (field initialiser or constructor) or with <code>injector</code>.</p>
      <p><b>Result members:</b></p>
      <table><tr><th>Member</th><th>Meaning</th></tr>
      <tr><td><code>value()</code></td><td>Latest value, or <code>defaultValue</code>/<code>undefined</code>. Writable signal (<code>set</code>/<code>update</code>). <b>Throws in error state.</b></td></tr>
      <tr><td><code>hasValue()</code></td><td><code>true</code> when not in error and the value is not <code>undefined</code>. Also a type guard.</td></tr>
      <tr><td><code>status()</code></td><td><code>'idle'</code>, <code>'loading'</code>, <code>'reloading'</code>, <code>'resolved'</code>, <code>'error'</code> or <code>'local'</code> (value was set manually).</td></tr>
      <tr><td><code>isLoading()</code></td><td><code>true</code> for <code>loading</code> and <code>reloading</code>.</td></tr>
      <tr><td><code>error()</code></td><td>The thrown error (wrapped if it was not an <code>Error</code>), else <code>undefined</code>.</td></tr>
      <tr><td><code>reload()</code></td><td>Re-run the loader with the same params. Returns <code>false</code> if idle or already loading.</td></tr>
      <tr><td><code>set()</code> / <code>update()</code></td><td>Overwrite the value locally (optimistic update); status becomes <code>local</code>.</td></tr>
      <tr><td><code>snapshot</code></td><td>A signal of <code>{ status, value | error }</code> for passing the whole state along (recent addition; check docs for your version).</td></tr>
      <tr><td><code>destroy()</code></td><td>Aborts the current load and stops reacting. Automatic on injector destroy.</td></tr></table>` },
    { h: 'How it works inside', p: `
      <p>A resource is built from <b>two signals and one effect</b>:</p>
      <ol>
        <li><b>Params signal.</b> Your <code>params</code> function is wrapped in a <code>computed</code>. Any signal it reads is a dependency. If it returns <code>undefined</code> the resource is <code>idle</code>.</li>
        <li><b>State signal</b> (a <code>linkedSignal</code> over the params): whenever params change it resets to <code>status: 'loading'</code> and <b>drops the old value</b> (so you see <code>defaultValue</code>, not stale data for a different key). Calling <code>reload()</code> instead keeps the same params and old value, and the status becomes <code>'reloading'</code>.</li>
        <li><b>Load effect.</b> An internal <code>effect</code> reads the params and, when status is <code>loading</code>, <b>aborts any in-flight load</b> (<code>AbortController.abort()</code>) and calls your <code>loader</code> <b>untracked</b> (so signals read inside the loader do <i>not</i> become dependencies; everything the load needs must flow through <code>params</code>).</li>
        <li><b>Discard guard.</b> When the promise settles, Angular checks "was this load aborted, or are the params different now?" If so the result is thrown away. That is why a loader that ignores <code>abortSignal</code> is still race-safe.</li>
        <li><b>Result</b> is stored; <code>value</code>, <code>status</code>, <code>error</code> are <code>computed</code>s over the state, so templates update normally.</li>
      </ol>
      <p>Other details:</p>
      <ul>
        <li>Because the loader is started by an <b>effect</b>, it runs after change detection, not synchronously inside the <code>set()</code> that changed the params.</li>
        <li>The load registers a <b>pending task</b> with Angular, so SSR and app stability (<code>whenStable</code>) wait for it.</li>
        <li>A <b>nested resource inside <code>params</code></b> throws: create resources in injection contexts, not in other resources' params. To depend on another resource's result in <code>params</code>, the Angular 22 source provides a <code>chain</code> helper in the params context that pauses (idle/loading) or propagates errors; see the docs for the current shape.</li>
        <li>Debouncing: do it on the signal (a small RxJS <code>toSignal(debounceTime)</code>, or the newer <code>debounced()</code> helper which returns a resource-like object). Hedged: it is a recent addition, check angular.dev for its status.</li>
      </ul>` },
    { h: 'rxResource: Observables and streaming', p: `
      <pre><code>import { rxResource } from '@angular/core/rxjs-interop';

results = rxResource({
  params: () =&gt; this.term() || undefined,                        // idle on empty
  stream: ({ params: term }) =&gt; this.api.search(term),           // returns an Observable
});

prices = rxResource({                                            // many values over time
  params: () =&gt; this.symbol(),
  stream: ({ params }) =&gt; this.socket.prices$(params),
});</code></pre>
      <p>Note the option name: in <code>rxResource</code> you pass <b><code>stream</code></b> (returning an Observable), not <code>loader</code>. Angular subscribes, mirrors each emission into <code>value()</code>, <b>unsubscribes when params change or the resource is destroyed</b> (the abort signal drives that), and turns an Observable error into the <code>error</code> state. An Observable that <b>completes without emitting</b> becomes an error ("completed before producing a value").</p>
      <p><b>Streaming:</b> the core <code>resource()</code> also accepts a <code>stream</code> option (an async function returning a <i>signal</i> of <code>{ value }</code> / <code>{ error }</code>), but you will almost always reach for <code>rxResource</code> for multi-value sources such as websockets and polling.</p>
      <p>Use <code>rxResource</code> when your data layer already returns Observables (HttpClient services, websockets) or when you need operators like <code>retry</code>, <code>timer</code> polling, or <code>combineLatest</code> inside the load.</p>` },
    { h: 'httpResource: HttpClient with a resource on top', p: `
      <pre><code>import { httpResource } from '@angular/common/http';

export class ProductList {
  q = signal('');
  page = signal(1);

  products = httpResource&lt;Product[]&gt;(
    () =&gt; this.q().length &lt; 2 ? undefined : ({
      url: '/api/products',
      params: { q: this.q(), page: this.page() },
      headers: { 'X-Client': 'shop-web' },
    }),
    { defaultValue: [] },
  );
}
// template: products.value(), products.isLoading(), products.error(), products.statusCode(), products.headers()</code></pre>
      <ul>
        <li><b>First argument:</b> a URL string, or a function returning a URL string / request object (<code>url</code>, <code>method</code>, <code>body</code>, <code>params</code>, <code>headers</code>, <code>withCredentials</code>, <code>reportProgress</code>, <code>context</code>, <code>transferCache</code>, <code>timeout</code>, ...) or <code>undefined</code> (idle). The function is reactive: it is the <code>params</code>.</li>
        <li><b>Options:</b> <code>defaultValue</code>, <code>parse</code> (map/validate the body, e.g. with a schema library, before it becomes <code>value</code>), <code>equal</code>, <code>injector</code>, <code>debugName</code>.</li>
        <li><b>Extra signals:</b> <code>statusCode()</code>, <code>headers()</code>, <code>progress()</code> (with <code>reportProgress</code>).</li>
        <li><b>Variants:</b> <code>httpResource.text()</code>, <code>httpResource.blob()</code>, <code>httpResource.arrayBuffer()</code>.</li>
        <li><b>Goes through <code>HttpClient</code>:</b> you need <code>provideHttpClient()</code>; <b>interceptors run</b> (auth headers, error mapping, logging), <code>HttpTestingController</code> works in tests, and it participates in SSR transfer cache.</li>
        <li><b>Only for reads.</b> A non-GET method is possible but the resource would re-run whenever params change, so mutations belong in explicit calls, not in a reactive resource.</li>
      </ul>` },
    { h: 'Loading UX: status, default values and refreshing', p: `
      <ul>
        <li><b>First load:</b> <code>status</code> is <code>loading</code>, <code>value</code> is the default. Show a skeleton.</li>
        <li><b>Params change:</b> old value is dropped (<code>loading</code>). If you prefer "keep old page visible while next loads", copy the last good value into your own signal or use <code>linkedSignal</code> over <code>value</code>.</li>
        <li><b>Refresh button:</b> <code>reload()</code> gives <code>reloading</code> with the previous value retained: show a spinner on top of existing content.</li>
        <li><b>Error:</b> show the message and a Retry that calls <code>reload()</code>. Remember <code>value()</code> throws here; check <code>hasValue()</code>.</li>
        <li><b>Optimistic update:</b> <code>todos.update(list =&gt; [...list, draft])</code> immediately, call the API, then <code>todos.reload()</code>. If the API fails, <code>reload()</code> restores truth.</li>
        <li><b>Empty:</b> <code>hasValue()</code> true but an empty array is a legitimate "resolved empty": handle it separately from <code>idle</code>.</li>
      </ul>
      <p class="note">Resources have no built-in <b>cache</b> across params or components: switching from id 1 to 2 and back loads 1 again. For caching, dedupe and background refetching, put the call behind a service that caches, or use a dedicated query library (compared below).</p>` },
    { h: 'Approaches compared: resource vs HttpClient + toSignal vs stores vs query libraries', p: `
      <table><tr><th></th><th>resource / httpResource</th><th>HttpClient + toSignal</th><th>NgRx (Effects or SignalStore)</th><th>TanStack Query</th></tr>
      <tr><td>Reactive to param signals</td><td>Built in</td><td>Compose <code>toObservable</code> + <code>switchMap</code> + <code>toSignal</code></td><td>Effects/rxMethod with switchMap</td><td>Query key signals</td></tr>
      <tr><td>Race handling</td><td>Automatic (abort + discard)</td><td>Your <code>switchMap</code></td><td>Your <code>switchMap</code></td><td>Automatic</td></tr>
      <tr><td>Loading/error state</td><td><code>status</code>, <code>error</code></td><td>Hand-written</td><td>Hand-written in store state</td><td>Built in</td></tr>
      <tr><td>Cache / dedupe / stale-while-revalidate</td><td>No</td><td>Manual (<code>shareReplay</code>)</td><td>Manual</td><td>Built in</td></tr>
      <tr><td>Retry / polling / refetch on focus</td><td>Manual (<code>rxResource</code> + operators)</td><td>RxJS operators</td><td>Effects</td><td>Built in</td></tr>
      <tr><td>Mutations</td><td>Not covered</td><td><code>HttpClient</code> directly</td><td>Actions + effects</td><td><code>mutation</code> API</td></tr>
      <tr><td>Extra dependency</td><td>None (core)</td><td>None</td><td>NgRx packages</td><td>Library (check the Angular adapter status)</td></tr>
      <tr><td>Best size of app</td><td>Small to medium, component-local reads</td><td>Any, when you want pure RxJS</td><td>Large, strict shared state</td><td>Data-heavy apps with lots of server state</td></tr></table>
      <p><b>Recommended modern default:</b> <code>httpResource</code> (or <code>resource</code> + a typed service) for component-level reads; <code>HttpClient</code> for mutations; add a query library only when you need caching and background refetching across the app. Hand-rolled <code>BehaviorSubject</code> + <code>subscribe</code> loading flags are the legacy approach.</p>` },
    { h: 'Testing and SSR notes', p: `
      <ul>
        <li><b>Testing httpResource:</b> use <code>provideHttpClient()</code> and <code>provideHttpClientTesting()</code>; trigger a tick (<code>TestBed.tick()</code> or <code>await fixture.whenStable()</code>) so the load effect issues the request, then <code>httpMock.expectOne(url).flush(data)</code> and tick again.</li>
        <li><b>Testing resource:</b> give the loader a fake service; await <code>fixture.whenStable()</code> since the load registers a pending task.</li>
        <li><b>SSR:</b> the pending task makes the server wait for the data. <code>httpResource</code> can reuse the <b>HTTP transfer cache</b> so the browser does not refetch what the server already loaded (enable with <code>withHttpTransferCache</code> as usual).</li>
        <li><b>Do not</b> start a resource in <code>ngOnInit</code> or a click handler: it is a declaration that belongs in a field initialiser or constructor.</li>
      </ul>` },
  ],
  terms: [
    ['resource()', 'Core API that ties an async loader to signals. Returns a <code>ResourceRef</code> with value/status/error signals.'],
    ['params', 'Reactive function whose signals decide what to load. Returning <code>undefined</code> keeps the resource idle.'],
    ['loader', 'Async function <code>({ params, abortSignal, previous }) =&gt; Promise&lt;T&gt;</code> that fetches the data.'],
    ['abortSignal', 'An <code>AbortSignal</code> passed to the loader; aborted when params change or the resource is destroyed.'],
    ['status', 'Resource state: <code>idle</code>, <code>loading</code>, <code>reloading</code>, <code>resolved</code>, <code>error</code>, <code>local</code>.'],
    ['reload()', 'Re-runs the loader with the same params; status becomes <code>reloading</code> and the old value is kept.'],
    ['hasValue()', 'True when the resource is not in error and its value is defined; a type guard for <code>value()</code>.'],
    ['rxResource', 'Variant in <code>@angular/core/rxjs-interop</code> using a <code>stream</code> function returning an Observable.'],
    ['httpResource', 'Variant in <code>@angular/common/http</code> that issues requests through <code>HttpClient</code>, exposing <code>statusCode</code>, <code>headers</code>, <code>progress</code>.'],
    ['Race condition', 'Two async operations finish in the wrong order and the stale result overwrites the fresh one. Resources prevent it with abort and discard.'],
    ['Pending task', 'A unit of async work registered with Angular so SSR and <code>whenStable</code> wait for it.'],
    ['defaultValue', 'Value used before the first load and while loading new params; makes <code>value()</code> non-undefined.'],
    ['parse', 'httpResource option to transform or validate the response body before it becomes the value.'],
    ['Optimistic update', 'Updating the UI (via <code>set</code>/<code>update</code>) before the server confirms, then reconciling with <code>reload()</code>.'],
    ['Idle', 'Status when <code>params</code> returned <code>undefined</code>: nothing is loading and no value is expected.'],
    ['TanStack Query', 'Third-party server-state library (cache, dedupe, refetch, mutations) with an Angular adapter.'],
  ],
  links: [
    ['angular.dev: Async reactivity with resources', 'https://angular.dev/guide/signals/resource'],
    ['angular.dev: HttpClient', 'https://angular.dev/guide/http'],
    ['angular.dev: httpResource', 'https://angular.dev/guide/http/http-resource'],
    ['angular.dev: RxJS interop (rxResource)', 'https://angular.dev/ecosystem/rxjs-interop'],
    ['angular.dev: Roadmap (stability labels)', 'https://angular.dev/roadmap'],
    ['TanStack Query for Angular', 'https://tanstack.com/query/latest/docs/framework/angular/overview'],
  ],

  arch: [
    {
      id: 'load', title: 'One resource load cycle', vb: [360, 590],
      desc: 'A signal (say <code>productId</code>) changes. The params computed re-evaluates, the internal effect <b>aborts the previous load</b> and starts the loader against the API, and the result lands in the state signals. Use the scenarios to see slow APIs and failures.',
      normal: 'Normal day: each id change runs one load and the template shows the value.',
      labels: { sent: 'param changes', done: 'resolved', waiting: 'loading', retry: 'retries', dlq: 'error state', failed: 'dropped' },
      zones: [{ label: 'Network', x: 8, y: 300, w: 344, h: 80, tone: 'ext' }],
      nodes: [
        { id: 'user', label: 'Id changes', sub: 'signal.set()', icon: '🖱️', x: 180, y: 36, kind: 'source', rate: 1,
          info: { what: 'Any signal read by <code>params</code>: a route param, a search box, a page number.' } },
        { id: 'par', label: 'params()', sub: 'computed', icon: '🧮', x: 180, y: 108, conc: 4, cap: 10,
          info: { what: 'Your <code>params</code> function in a computed. <code>undefined</code> means idle.', how: ['Re-evaluates only when its signals change'] } },
        { id: 'eff', label: 'Load effect', sub: 'abort + start', icon: '⚡', x: 180, y: 182, conc: 4, cap: 8,
          info: { what: 'An internal effect: aborts the in-flight load, then calls the loader untracked.', how: ['<code>AbortController.abort()</code> on the previous load', 'Discard guard drops results from superseded loads'], see: 'signals' } },
        { id: 'ldr', label: 'loader()', sub: 'async function', icon: '📞', x: 180, y: 256, conc: 3, cap: 4, retries: 1, retryDelay: 1,
          info: { what: 'Your function. Receives <code>{ params, abortSignal, previous }</code>. Pass <code>abortSignal</code> to <code>fetch</code> so the browser cancels the request.', breaks: ['Reading signals inside the loader does not track them: pass them via params'] } },
        { id: 'api', label: 'API', sub: 'server / backend', icon: '🌐', x: 180, y: 340, kind: 'ext', conc: 3, cap: 3, maxWait: 5,
          info: { what: 'The backend. Latency varies, which is what creates race conditions.', breaks: ['Slow: many loads overlap (aborted ones are cancelled)', 'Down or 5xx: loader throws'] } },
        { id: 'state', label: 'value / status', sub: 'state signals', icon: '📦', x: 180, y: 424, conc: 6, cap: 20,
          info: { what: 'The result stored as signals: <code>value</code>, <code>status</code>, <code>error</code>, <code>isLoading</code>.' } },
        { id: 'tpl', label: 'Template', sub: 'shows result', icon: '🖥️', x: 180, y: 500, kind: 'store', w: 110, conc: 10, cap: 30,
          info: { what: '<code>@if (res.hasValue())</code>, <code>@switch (res.status())</code> ...' } },
        { id: 'err', label: 'Error state', sub: 'status = error', icon: '🛑', x: 295, y: 256, kind: 'dlq', queue: true, qmax: 20, w: 96,
          info: { what: 'The loader threw. <code>error()</code> holds the error; <code>value()</code> now throws if read.', how: ['Show message + Retry (<code>reload()</code>)'] } },
      ],
      links: [
        { from: 'user', to: 'par', label: 'set' },
        { from: 'par', to: 'eff', label: 'new params' },
        { from: 'eff', to: 'ldr', label: 'untracked' },
        { from: 'ldr', to: 'api', sync: true, label: 'GET' },
        { from: 'api', to: 'state' },
        { from: 'state', to: 'tpl' },
        { from: 'ldr', to: 'err', fail: true, label: 'throws' },
      ],
      scenarios: [
        { id: 'fast', label: 'Fast clicking ×4', load: 4, desc: '<b>Ids change 4× faster</b> than the API can answer. In the real runtime each new id <b>aborts</b> the previous load, so only the last one finishes; the model here shows the load piling at the API (waiting/rejections). Debounce the signal if the backend cost matters.' },
        { id: 'slow', label: 'API slow', slow: { api: 0.15 }, desc: '<b>The API takes seconds.</b> Status stays <code>loading</code> longer. Without abort/discard, answers arriving out of order would show stale data; resource keeps "latest wins".' },
        { id: 'down', label: 'API down', down: ['api'], desc: '<b>Every request fails.</b> The loader retries (as configured in this model), then the resource enters the <b>error</b> state (red). The template shows the message; Retry calls <code>reload()</code>.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Param change, abort and result', diagram: 'load',
      steps: [
        { t: 'A param signal changes', links: ['user>par'], d: '<p><code>this.id.set(2)</code>. Anything read inside <code>params</code> is a dependency.</p>' },
        { t: 'params() recomputes', nodes: ['par'], d: '<p>The computed yields <code>2</code>. If it returned <code>undefined</code> the resource would go <code>idle</code> and nothing would load.</p>' },
        { t: 'State resets to loading', links: ['par>eff'], d: '<p>The state signal links to the new params: status <code>loading</code> and the old value is dropped (a reload would instead keep it, <code>reloading</code>).</p>' },
        { t: 'Abort the previous load', nodes: ['eff'], d: '<p>The load effect calls <code>abort()</code> on the in-flight request\'s <code>AbortController</code>. A <code>fetch</code> given <code>abortSignal</code> is cancelled by the browser.</p>', tip: 'Even if the old loader ignores the signal, its result is discarded when it settles.' },
        { t: 'Run the loader (untracked)', links: ['eff>ldr', 'ldr>api'], d: '<p>Your loader is called with <code>{ params: 2, abortSignal }</code>. It runs untracked, so signals read inside do not become dependencies. A pending task is registered for SSR and <code>whenStable</code>.</p>' },
        { t: 'Result arrives', links: ['api>state'], d: '<p>The promise resolves. Angular checks that this load is still current, then stores the value: status <code>resolved</code>.</p>', warn: 'If it was superseded (aborted or params changed) the result is silently dropped.' },
        { t: 'Template updates', links: ['state>tpl'], d: '<p>Bindings reading <code>value()</code>, <code>status()</code> or <code>isLoading()</code> refresh like any signal reader.</p>' },
        { t: 'Or: the loader throws', links: ['ldr>err'], d: '<p>An exception or rejected promise becomes <code>status: \'error\'</code> and <code>error()</code>. Reading <code>value()</code> now throws; use <code>hasValue()</code> or check status first.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Five realistic ways to load server data in a modern Angular app.',
    cols: ['', 'httpResource / resource', 'rxResource', 'HttpClient + RxJS + toSignal', 'Store (NgRx / SignalStore)', 'TanStack Query'],
    rows: [
      ['Setup cost', 'Lowest (core)', 'Low (core)', 'Low', 'High', 'Medium (library)'],
      ['Race handling', 'Automatic', 'Automatic', 'Manual switchMap', 'Manual switchMap', 'Automatic'],
      ['Caching / dedupe', 'None', 'None', 'Manual', 'Manual (entity cache)', 'Built in'],
      ['Streaming / websockets', 'Limited', '<b>Yes</b>', '<b>Yes</b>', 'Yes (effects)', 'Via custom'],
      ['Retries, polling', 'Manual', 'RxJS operators', 'RxJS operators', 'Effects', 'Built in'],
      ['Mutations', 'No', 'No', 'HttpClient', 'Actions', 'Built in'],
      ['Interceptors / SSR cache', 'Yes (HttpClient)', 'If your stream uses HttpClient', 'Yes', 'Yes', 'Via your fetch function'],
      ['Best for', 'Component-level reads', 'Observable-based data layers, live data', 'Fine-grained RxJS control', 'Large shared state with audit trail', 'Cache-heavy dashboards'],
    ],
    best: [
      { name: 'httpResource', when: '<b>Recommended default</b> for GET data driven by signals (route id, filters, page).' },
      { name: 'resource + service', when: 'Your data layer is a promise-based API (fetch, SDK) or you want to map/validate in one place.' },
      { name: 'rxResource', when: 'Your services return Observables, or the source emits many values (live prices, notifications).' },
      { name: 'HttpClient + toSignal', when: 'You need operator pipelines (retry with backoff, combineLatest, polling) and then expose a signal.' },
      { name: 'Store', when: 'Server data must be shared, normalised and shown in many places with strict update rules.' },
      { name: 'TanStack Query', when: 'You want caching, background refetch and mutation helpers without building them. Check the Angular adapter\'s current status before committing.' },
    ],
  },
  decide: {
    title: 'How should I load this data?', start: 'q1',
    nodes: {
      q1: { q: 'Is it a read (GET), driven by signals in the component?', a: [['Yes', 'q2'], ['No, it is a write (POST/PUT/DELETE)', 'rWrite']] },
      q2: { q: 'Does the source emit multiple values over time (socket, polling stream)?', a: [['Yes', 'rRx'], ['No', 'q3']] },
      q3: { q: 'Do you need app-wide caching, dedupe and background refetch?', a: [['Yes', 'rQuery'], ['No', 'q4']] },
      q4: { q: 'Is the call an HTTP request that should use interceptors?', a: [['Yes', 'rHttp'], ['No (SDK / promise API)', 'rRes']] },
      rWrite: { r: 'HttpClient in an event handler (then reload() or set())', why: 'Resources are for reactive reads. Do the mutation explicitly and refresh the read.' },
      rRx: { r: 'rxResource (or toSignal over a stream)', why: 'Each emission updates <code>value()</code>; unsubscribes on param change.' },
      rQuery: { r: 'A query library or a caching service', why: 'Resources do not cache across params or components.' },
      rHttp: { r: 'httpResource', why: 'Goes through HttpClient, interceptors and SSR transfer cache; exposes statusCode and headers.' },
      rRes: { r: 'resource() with a loader', why: 'Promise-based loader with <code>abortSignal</code> support.' },
    },
  },

  cost: {
    intro: 'A <b>latency budget</b>: how long users wait when moving between items (product pages, tabs) with different loading strategies. Cache hits remove the network entirely.',
    measure: { suffix: ' ms', per: ' per session', unit: 'ms' },
    inputs: [
      { id: 'rtt', label: 'API round trip', min: 30, max: 2000, val: 300, log: true, unit: 'ms' },
      { id: 'views', label: 'Item views per session', min: 1, max: 100, val: 20, unit: '' },
      { id: 'repeat', label: 'Share of views that revisit an item (%)', min: 0, max: 90, val: 40, unit: '%' },
    ],
    plans: [
      { name: 'resource, no cache', note: 'every view loads', items: [
        { label: 'Network waits', unit: 'ms', price: 1, qty: v => v.views * v.rtt },
      ] },
      { name: 'resource + shared cache service', note: 'revisits are instant', items: [
        { label: 'Network waits (misses only)', unit: 'ms', price: 1, qty: v => v.views * (1 - v.repeat / 100) * v.rtt },
        { label: 'Cache lookups', unit: 'ms', price: 1, qty: v => v.views * 0.5 },
      ] },
      { name: 'Query library (stale-while-revalidate)', note: 'instant UI plus background refresh', items: [
        { label: 'Blocking waits (first view only, about 1 in 4 misses)', unit: 'ms', price: 1, qty: v => v.views * (1 - v.repeat / 100) * v.rtt * 0.8 },
        { label: 'Cache reads', unit: 'ms', price: 1, qty: v => v.views * 0.5 },
      ] },
    ],
    tips: [
      'Abort on param change saves bandwidth and server work when users click quickly; pass <code>abortSignal</code> to <code>fetch</code>.',
      'Debounce typed params (250-300 ms) so only the settled text is requested.',
      'Prefetch likely next items in the background and put them in your cache service.',
      'Show skeletons for <code>loading</code> and keep previous content visible for <code>reloading</code> to improve perceived speed.',
    ],
  },

  playground: [
    {
      title: 'resource(): params, loader, abort and reload',
      desc: 'A fake user API answers after a random delay and fails for user 3. Click ids quickly: the previous request is <b>aborted</b> (see the Console) and only the last one is shown. Watch <code>status</code> change.',
      try: ['Click 1, 2, 4 quickly: earlier ones log "aborted request".', 'Click 3: the error state appears and <code>value()</code> is guarded with <code>hasValue()</code>.', 'Press Reload: status becomes <code>reloading</code> and the old name stays visible.', 'Remove <code>abortSignal</code> use from <code>fakeUser</code>: results of old loads are still discarded by the resource.'],
      code: `import { Component, signal, resource, effect } from '@angular/core';

function fakeUser(id: number, abort: AbortSignal): Promise<{ id: number; name: string }> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(
      () => (id === 3 ? reject(new Error('User 3 is broken')) : resolve({ id, name: 'User #' + id })),
      400 + Math.random() * 1000);
    abort.addEventListener('abort', () => {
      clearTimeout(t);
      console.log('aborted request for user', id);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });
}

@Component({
  selector: 'app-root',
  template: \`
    @for (n of [1, 2, 3, 4]; track n) { <button (click)="id.set(n)">user {{ n }}</button> }
    <button (click)="user.reload()">Reload</button>
    <p>status: <b>{{ user.status() }}</b> | loading: {{ user.isLoading() }}</p>
    @if (user.error(); as e) { <p style="color:#c62828">Error: {{ e.message }}</p> }
    @if (user.hasValue()) { <h3>{{ user.value().name }}</h3> }
  \`,
})
export class App {
  id = signal(1);
  user = resource({
    params: () => this.id(),
    loader: ({ params, abortSignal }) => fakeUser(params, abortSignal),
  });
  constructor() { effect(() => console.log('status ->', this.user.status())); }
}`,
    },
    {
      title: 'rxResource: idle params and a streaming source',
      desc: 'A search box whose <code>params</code> is <code>undefined</code> while empty (status <code>idle</code>), and a live ticker that emits a new value every second through <code>stream</code>.',
      try: ['Type "co": the search goes idle → loading → resolved.', 'Clear the box: back to <code>idle</code>.', 'Toggle the ticker: each emission updates <code>value()</code>; turning it off unsubscribes (params becomes undefined).'],
      code: `import { Component, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of, interval } from 'rxjs';
import { delay, map } from 'rxjs/operators';

const CATALOG = ['coffee', 'cocoa', 'cola', 'tea', 'toast', 'cookie'];

@Component({
  selector: 'app-root',
  template: \`
    <input placeholder="search..." [value]="term()" (input)="term.set($any($event.target).value)" />
    <p>search status: <b>{{ results.status() }}</b></p>
    <ul>@for (r of results.value() ?? []; track r) { <li>{{ r }}</li> }</ul>
    <hr />
    <button (click)="live.set(!live())">{{ live() ? 'Stop' : 'Start' }} ticker</button>
    <p>ticker: <b>{{ ticker.value() ?? '-' }}</b> ({{ ticker.status() }})</p>
  \`,
})
export class App {
  term = signal('');
  live = signal(false);

  results = rxResource({
    params: () => this.term().trim() || undefined,
    stream: ({ params }) => of(CATALOG.filter(c => c.startsWith(params))).pipe(delay(500)),
  });

  ticker = rxResource({
    params: () => (this.live() ? true : undefined),
    stream: () => interval(1000).pipe(map(n => 100 + n)),
  });
}`,
    },
    {
      title: 'httpResource through a fake backend interceptor',
      desc: 'Real <code>httpResource</code> and <code>HttpClient</code>; the "server" is an interceptor that answers after a delay. <code>params</code> returns <code>undefined</code> for short text (idle). The word <b>fail</b> triggers a 500.',
      try: ['Type "c" (idle), then "co", then "fail".', 'See <code>statusCode()</code> change to 200 / 500.', 'Change <code>defaultValue: []</code> to remove it and see <code>value()</code> become undefined while loading.'],
      code: `import { Component, signal } from '@angular/core';
import { provideHttpClient, withInterceptors, httpResource, HttpResponse, HttpErrorResponse } from '@angular/common/http';
import { of, throwError, timer } from 'rxjs';
import { delay, mergeMap } from 'rxjs/operators';

const NAMES = ['coffee beans', 'cocoa', 'cold brew', 'tea', 'toast'];

const fakeBackend = (req: any, next: any) => {
  const q = req.params.get('q') ?? '';
  if (q === 'fail') {
    return timer(400).pipe(mergeMap(() => throwError(() => new HttpErrorResponse({ status: 500, url: req.url }))));
  }
  const body = NAMES.filter(n => n.includes(q));
  return of(new HttpResponse({ status: 200, body })).pipe(delay(500));
};

const appProviders = [provideHttpClient(withInterceptors([fakeBackend]))];

@Component({
  selector: 'app-root',
  template: \`
    <input placeholder="at least 2 letters" (input)="q.set($any($event.target).value)" />
    <p>status: <b>{{ items.status() }}</b> | http: {{ items.statusCode() ?? '-' }}</p>
    @if (items.error()) { <p style="color:#c62828">Request failed</p> }
    <ul>@for (n of items.value(); track n) { <li>{{ n }}</li> }</ul>
  \`,
})
export class App {
  q = signal('');
  items = httpResource<string[]>(
    () => (this.q().length < 2 ? undefined : { url: '/api/products', params: { q: this.q() } }),
    { defaultValue: [] },
  );
}`,
    },
  ],

  build: {
    intro: 'Build a product list with a search box and detail pane using <code>httpResource</code>, with loading, error, retry and an optimistic update, and test it with <code>HttpTestingController</code>.',
    arch: 'A typed <code>Product</code> model, an <code>httpResource</code> list driven by a search signal, a detail resource driven by a selected id, and a spec using the testing backend.',
    steps: [
      { t: 'Create the project and provide HttpClient', d: 'Standalone app; add the HTTP providers once.',
        shell: 'ng new shop-lab --style=css --ssr=false\ncd shop-lab\nng generate component product-list',
        code: `// src/app/app.config.ts
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';

export const appConfig: ApplicationConfig = {
  providers: [provideBrowserGlobalErrorListeners(), provideHttpClient(withFetch())],
};` },
      { t: 'The list resource', d: 'Params return <code>undefined</code> until the text is long enough; <code>defaultValue</code> keeps the template simple.',
        code: `// src/app/product-list/product-list.ts
import { Component, signal } from '@angular/core';
import { httpResource } from '@angular/common/http';

export interface Product { id: number; name: string; price: number; }

@Component({
  selector: 'app-product-list',
  template: \`
    <input placeholder="search" (input)="q.set($any($event.target).value)" />
    @switch (products.status()) {
      @case ('idle') { <p>Type at least 2 letters.</p> }
      @case ('loading') { <p>Loading...</p> }
      @case ('error') { <p role="alert">Could not load. <button (click)="products.reload()">Retry</button></p> }
      @default {
        @for (p of products.value(); track p.id) {
          <button (click)="selected.set(p.id)">{{ p.name }}</button>
        } @empty { <p>No matches.</p> }
      }
    }
    @if (detail.hasValue()) { <h3>{{ detail.value().name }}: {{ detail.value().price }}</h3> }
  \`,
})
export class ProductList {
  q = signal('');
  selected = signal<number | undefined>(undefined);

  products = httpResource<Product[]>(
    () => (this.q().length < 2 ? undefined : { url: '/api/products', params: { q: this.q() } }),
    { defaultValue: [] },
  );
  detail = httpResource<Product>(() => {
    const id = this.selected();
    return id === undefined ? undefined : '/api/products/' + id;
  });
}` },
      { t: 'Optimistic update after a write', d: 'Mutations stay explicit: call the API, then update or reload the resource.',
        code: `// inside the component
private http = inject(HttpClient);

rename(p: Product, name: string) {
  const before = this.products.value();
  this.products.update(list => list.map(x => (x.id === p.id ? { ...x, name } : x)));   // optimistic
  this.http.put('/api/products/' + p.id, { ...p, name }).subscribe({
    error: () => this.products.set(before),     // roll back
    complete: () => this.products.reload(),     // reconcile with the server
  });
}` },
      { t: 'Test with the HTTP testing backend', d: 'Flush effects so the request is issued, answer it, flush again.',
        test: `// product-list.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

it('loads products when the query is long enough', async () => {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(ProductList);
  fixture.componentInstance.q.set('co');
  TestBed.tick();                                             // runs the load effect
  const http = TestBed.inject(HttpTestingController);
  http.expectOne(r => r.url === '/api/products' && r.params.get('q') === 'co')
      .flush([{ id: 1, name: 'coffee', price: 3 }]);
  await fixture.whenStable();
  expect(fixture.componentInstance.products.value().length).toBe(1);
});` },
    ],
    verify: [
      'Typing quickly in the browser DevTools Network tab shows earlier requests as cancelled.',
      'With the API stopped, the Retry button appears and works once the API is back.',
      'No <code>subscribe</code> is needed for reads; mutations are the only HttpClient subscriptions.',
      'Reading <code>value()</code> is always guarded by <code>hasValue()</code> or status checks.',
    ],
  },

  pitfalls: [
    { t: 'Reading value() in the error state', symptom: 'The template throws "Resource is currently in an error state" and the view breaks.', cause: '<code>value()</code> re-throws the load error.', fix: 'Check <code>status()</code>, use <code>hasValue()</code>, or read <code>error()</code> first. Provide a Retry.' },
    { t: 'Reading signals inside the loader', symptom: 'Changing a signal does not reload the data.', cause: 'The loader runs untracked; only <code>params</code> is reactive.', fix: 'Read all signals in <code>params</code> and return them (an object for several), then use them from <code>params</code> in the loader.' },
    { t: 'Params returns a new object every time for the same data', symptom: 'The resource reloads more than expected.', cause: 'Any re-evaluation of <code>params</code> that yields a new object is a new request.', fix: 'Return primitives where possible, and keep the params function dependent only on the signals that truly define the request.' },
    { t: 'Expecting a cache', symptom: 'Going back to a previous id shows a spinner again; many repeated requests.', cause: 'Resources do not cache across params or instances.', fix: 'Add a caching service or a query library; or keep the last good value in a <code>linkedSignal</code>.' },
    { t: 'Starting a resource outside an injection context', symptom: 'NG0203 error when calling <code>resource()</code> in <code>ngOnInit</code> or a click handler.', cause: 'It needs an injector for lifecycle and its internal effect.', fix: 'Declare it as a field or in the constructor, or pass <code>{ injector }</code>.' },
    { t: 'Using rxResource with loader', symptom: 'Type error or "Must provide stream option".', cause: '<code>rxResource</code> takes <code>stream</code>, not <code>loader</code> (the older name in early previews).', fix: 'Rename to <code>stream</code> and return an Observable. Old tutorials may use <code>request</code>/<code>loader</code>; current names are <code>params</code>/<code>stream</code>.' },
    { t: 'Observable completes without a value', symptom: 'Error "Resource completed before producing a value".', cause: 'The <code>stream</code> Observable completed (e.g. <code>EMPTY</code>) with no emission.', fix: 'Emit at least one value, or <code>defaultIfEmpty</code>.' },
    { t: 'Using resource for mutations', symptom: 'A POST fires again when unrelated signals change; double submits.', cause: 'A resource re-runs whenever its params change.', fix: 'Use <code>HttpClient</code> in the click handler, then <code>reload()</code> the read resource.' },
    { t: 'Building on a moving API without checking', symptom: 'Option or type names differ from a blog post.', cause: 'resource APIs evolved (<code>request</code> to <code>params</code>, <code>loader</code> to <code>stream</code> for rxResource, new helpers).', fix: 'Check angular.dev for your installed version and run <code>ng update</code> for migrations.' },
  ],

  checklist: [
    'Reads use <code>httpResource</code>/<code>resource</code>; writes use <code>HttpClient</code> in handlers.',
    'Every <code>params</code> function returns <code>undefined</code> when the request should not run.',
    '<code>abortSignal</code> is forwarded to <code>fetch</code> (or the stream unsubscribes) so stale requests are cancelled.',
    'Templates handle idle, loading, reloading, error (with Retry) and empty states.',
    '<code>value()</code> is only read after <code>hasValue()</code> or a status check.',
    'Typed params are debounced before they reach <code>params</code>.',
    'A cache strategy exists for repeated navigation (service or library) where it matters.',
    'Tests flush effects (<code>TestBed.tick()</code>) and use the HTTP testing backend.',
  ],
  quiz: [
    { q: 'What happens when the signals read by <code>params</code> change while a load is running?', a: ['Both loads finish and the last to arrive wins', 'The old load is aborted/discarded and a new one starts', 'The new load waits', 'Nothing'], c: 1, why: 'The load effect aborts the previous AbortController and a discard guard ignores superseded results.' },
    { q: 'How do you keep a resource from loading until the user typed something?', a: ['Wrap in @if', 'Return undefined from params', 'Throw in the loader', 'Set defaultValue'], c: 1, why: 'An undefined params value puts the resource in the idle state.' },
    { q: 'Which option name does <code>rxResource</code> use for the Observable-returning function?', a: ['loader', 'stream', 'source', 'observable'], c: 1, why: 'rxResource({ params, stream }); loader is for plain resource().' },
    { q: 'What does <code>reload()</code> do to the old value?', a: ['Clears it', 'Keeps it and sets status to reloading', 'Throws', 'Sets status to idle'], c: 1, why: 'Same params, previous value retained while the status is reloading.' },
    { q: 'What happens when you read <code>value()</code> in the error state?', a: ['Returns undefined', 'Returns the last value', 'It throws', 'Returns the error'], c: 2, why: 'Guard with hasValue() or read error().' },
    { q: 'Why are signals read inside the loader not dependencies?', a: ['Bug', 'The loader is run untracked; params is the reactive part', 'They are cached', 'Signals cannot be read async'], c: 1, why: 'Everything that should trigger a reload must be read in params.' },
    { q: 'Does httpResource use interceptors?', a: ['No, it bypasses HttpClient', 'Yes, it issues requests through HttpClient', 'Only for POST', 'Only with SSR'], c: 1, why: 'It wraps HttpClient, so interceptors, testing and the SSR transfer cache apply.' },
    { q: 'Best tool for a POST that creates an order?', a: ['httpResource with method POST', 'rxResource', 'HttpClient in the submit handler, then reload the read resource', 'effect'], c: 2, why: 'Mutations should be explicit user-triggered calls, not reactive reads.' },
  ],
  related: ['signals', 'rxjs-interop', 'http-client', 'data-patterns', 'state-libraries'],
});
