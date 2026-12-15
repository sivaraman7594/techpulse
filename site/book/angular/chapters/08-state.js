BOOK.add({
  id: 'state-services', part: 8, order: 1, icon: '🗃️', minutes: 45,
  title: 'State with services & signals',
  tagline: 'Where state should live, the signal-store-in-a-service pattern, derived state, immutable updates, URL state and persistence, with no library needed.',
  summary: 'Most Angular apps need <b>no state library</b>. Signals give you reactive values; a <b>service</b> gives you a shared home. The standard pattern is a <b>facade service</b>: a <b>private writable signal</b>, <b>public read-only signals and <code>computed</code> values</b>, and <b>methods</b> that are the only way to change it. This chapter shows that pattern, how it works inside, and a decision tree for where each piece of state belongs.',
  analogy: 'A shop till. Customers (components) can <b>look</b> at the display (read-only signals) and press the till\'s buttons (methods), but cannot reach into the cash drawer (the private signal). The till computes the total for you (<code>computed</code>) and prints a receipt copy to a drawer at the back (persistence) without the customers knowing how.',
  points: [
    '<b>Sort state by owner:</b> component-local, shared client state, URL state, server state (cache), form state. Each has a natural home.',
    '<b>Local first:</b> a <code>signal()</code> in the component. Lift it to a service only when a second, distant component needs it.',
    '<b>Facade service:</b> <code>private readonly _items = signal([])</code>, public <code>items = this._items.asReadonly()</code>, <code>computed</code> for derived values, methods to change.',
    '<b>Derive, do not copy:</b> totals, counts, filtered lists are <code>computed()</code>, never a second signal you must keep in sync. Use <code>linkedSignal</code> for derived-but-resettable values.',
    '<b>Update immutably:</b> signals notify when the <b>reference</b> changes. <code>list.push()</code> on a signal\'s array does nothing visible; <code>update(l =&gt; [...l, x])</code> does.',
    '<b>URL is state:</b> filters, page, sort, selected id belong in query/path params so links, refresh and Back work.',
    '<b>Persist with an <code>effect</code></b> (and guard for the server). Persist user choices, not server data.',
    '<b>Server data is not "state you store";</b> it is a cache with loading and error states: use <code>resource</code>/<code>httpResource</code> or a query library (see the HTTP chapters).',
  ],
  read: [
    { h: 'Five kinds of state, five homes', p: `
      <table><tr><th>Kind</th><th>Example</th><th>Home</th><th>Why</th></tr>
      <tr><td><b>Component-local</b></td><td>Menu open, hovered row, tab index</td><td><code>signal()</code> in the component</td><td>Private, dies with the component</td></tr>
      <tr><td><b>Shared client state</b></td><td>Cart, current user, theme, wizard draft</td><td>Root (or scoped) <b>service with signals</b></td><td>Needed by distant components; owned by the browser</td></tr>
      <tr><td><b>URL state</b></td><td>Search text, page, sort, selected product id</td><td>Router path/query params</td><td>Shareable, refresh-safe, Back button works</td></tr>
      <tr><td><b>Server state</b></td><td>Orders, products, profile</td><td><code>httpResource</code> / <code>resource</code> / query library</td><td>Remote, async, goes stale, needs caching and error handling</td></tr>
      <tr><td><b>Form state</b></td><td>Field values, touched, errors</td><td>Forms (reactive or signal forms)</td><td>Has its own validation and dirty tracking</td></tr></table>
      <p>Most "state management problems" are server state kept in the wrong place or one huge shared object holding all five kinds. Split them first, and what is left is small.</p>` },
    { h: 'Local component state', p: `
      <pre><code>@Component({
  selector: 'app-qty',
  template: '&lt;button (click)="dec()"&gt;-&lt;/button&gt; {{ qty() }} &lt;button (click)="inc()"&gt;+&lt;/button&gt; = {{ lineTotal() }}',
})
export class Qty {
  price = input.required&lt;number&gt;();          // data coming in
  qty = signal(1);                             // local state
  lineTotal = computed(() =&gt; this.qty() * this.price());   // derived
  inc() { this.qty.update(q =&gt; q + 1); }
  dec() { this.qty.update(q =&gt; Math.max(1, q - 1)); }
}</code></pre>
      <ul>
        <li><code>signal(initial)</code> holds a value; read by calling it, change with <code>set()</code> / <code>update()</code>.</li>
        <li><code>model()</code> is a two-way bindable signal for state a parent may also control (<code>[(qty)]="x"</code>).</li>
        <li><code>linkedSignal(() =&gt; source())</code> is a writable signal that <b>resets</b> when its source changes: a selected row that clears when the list reloads.</li>
      </ul>
      <p>Because change detection (zoneless or <code>OnPush</code>) is driven by the signals a template read, local signals are all you need for UI to refresh. No <code>markForCheck</code>, no subscriptions to clean.</p>` },
    { h: 'The facade service: how and why it works', p: `
      <pre><code>@Injectable({ providedIn: 'root' })
export class CartStore {
  // 1. state: private, writable
  private readonly _lines = signal&lt;Line[]&gt;([]);

  // 2. public API for reading: read-only views and derived values
  readonly lines = this._lines.asReadonly();
  readonly count = computed(() =&gt; this._lines().reduce((n, l) =&gt; n + l.qty, 0));
  readonly total = computed(() =&gt; this._lines().reduce((s, l) =&gt; s + l.qty * l.price, 0));
  readonly isEmpty = computed(() =&gt; this._lines().length === 0);

  // 3. public API for changing: the ONLY way to write
  add(p: Product) {
    this._lines.update(ls =&gt; {
      const i = ls.findIndex(l =&gt; l.id === p.id);
      return i &lt; 0 ? [...ls, { ...p, qty: 1 }] : ls.map(l =&gt; (l.id === p.id ? { ...l, qty: l.qty + 1 } : l));
    });
  }
  remove(id: number) { this._lines.update(ls =&gt; ls.filter(l =&gt; l.id !== id)); }
  clear() { this._lines.set([]); }
}</code></pre>
      <p><b>How it works inside.</b> A signal is a small node in a <b>reactive graph</b> holding a value and a version number. A <code>computed</code> runs its function lazily, records which signals it read (its <i>dependencies</i>), caches the result, and is marked <i>stale</i> when any dependency changes. A template (or <code>effect</code>) that reads <code>count()</code> becomes a <b>consumer</b>; when <code>_lines</code> changes, only consumers that read it (directly or via a <code>computed</code>) are notified, and the view is scheduled for an update. Nothing walks your whole state tree.</p>
      <ul>
        <li><b><code>asReadonly()</code></b> returns a read-only view of the same signal: components can read but not <code>set</code>. It is the privacy boundary; TypeScript enforces it at compile time.</li>
        <li><b>Methods name intent</b> (<code>add</code>, <code>remove</code>) so business rules (merge duplicate lines, cap quantity) live in <b>one place</b>, easy to test without a component.</li>
        <li><b>Memoised derived values:</b> <code>total</code> recalculates only when <code>_lines</code> changed and only if someone reads it.</li>
        <li><b>Same instance everywhere:</b> <code>providedIn: 'root'</code> means one store for the app (see the DI chapters for scoping it to a route or component instead).</li>
      </ul>` },
    { h: 'Derived state, and linkedSignal', p: `
      <p><b>Rule:</b> store the <i>minimum</i> and compute the rest. A second signal that you must remember to update is a bug waiting to happen.</p>
      <pre><code>// BAD: two sources of truth
items = signal&lt;Item[]&gt;([]);
itemCount = signal(0);                       // someone forgets to update it

// GOOD
items = signal&lt;Item[]&gt;([]);
itemCount = computed(() =&gt; this.items().length);</code></pre>
      <p><code>computed</code> is read-only. When the derived value must also be <b>writable</b> (user can override) and <b>reset</b> when the source changes, use <code>linkedSignal</code>:</p>
      <pre><code>products = signal&lt;Product[]&gt;([]);
selected = linkedSignal(() =&gt; this.products()[0]);     // defaults to the first
// user clicks a row: this.selected.set(p);
// products reloads (new array): selected resets to the new first item automatically</code></pre>
      <p>Filtering and sorting a list is the classic derived value: <code>visible = computed(() =&gt; this.items().filter(matches(this.query())).sort(by(this.sort())))</code>. Keep <code>items</code>, <code>query</code>, <code>sort</code> as the state; <code>visible</code> is never stored.</p>` },
    { h: 'Immutable updates: the rule signals depend on', p: `
      <p>A signal decides "did I change?" by comparing the new value with the old one using <code>Object.is</code> (the default <code>equal</code> function; you can pass your own with the <code>equal</code> option). For arrays and objects that means <b>reference equality</b>.</p>
      <pre><code>const list = signal(['a']);

list().push('b');                      // mutates the same array: same reference, NO notification, UI stale
list.set(list());                      // same reference: ignored
list.update(l =&gt; [...l, 'b']);         // new array: notifies

// objects
user.update(u =&gt; ({ ...u, name: 'Asha' }));                       // copy with change
// nested
state.update(s =&gt; ({ ...s, filter: { ...s.filter, page: 2 } }));   // copy every level you change</code></pre>
      <table><tr><th>Change</th><th>Immutable pattern</th></tr>
      <tr><td>Add to array</td><td><code>[...arr, x]</code></td></tr>
      <tr><td>Remove</td><td><code>arr.filter(i =&gt; i.id !== id)</code></td></tr>
      <tr><td>Update one</td><td><code>arr.map(i =&gt; i.id === id ? { ...i, qty } : i)</code></td></tr>
      <tr><td>Insert / sort</td><td><code>arr.toSorted(cmp)</code>, <code>arr.toSpliced(...)</code> (return new arrays) instead of <code>sort</code>/<code>splice</code></td></tr>
      <tr><td>Deep nested, many levels</td><td>A helper library (for example Immer) or flatten the state shape</td></tr></table>
      <p>Benefits beyond signals: cheap change detection (compare references), safe sharing (nobody else mutates your data), and easy undo (keep old references). Try the third example in <b>Try it</b> to see mutation fail silently.</p>` },
    { h: 'State in the URL', p: `
      <p>If a user could reasonably want to <b>bookmark, share or refresh</b> a view, its state belongs in the URL. Then the URL is the single source of truth and the UI derives from it.</p>
      <pre><code>// routes: { path: 'products', component: ProductList }  // /products?q=tea&amp;sort=price&amp;page=2

export class ProductList {
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  private params = toSignal(this.route.queryParamMap);                 // signal of the current params
  q = computed(() =&gt; this.params()?.get('q') ?? '');
  page = computed(() =&gt; Number(this.params()?.get('page') ?? 1));

  setQuery(q: string) {
    this.router.navigate([], { queryParams: { q, page: 1 }, queryParamsHandling: 'merge' });   // updates the URL
  }
}</code></pre>
      <ul>
        <li><b>Component input binding:</b> with <code>provideRouter(routes, withComponentInputBinding())</code> route and query params arrive as inputs: <code>q = input('')</code> receives <code>?q=</code> (and <code>id = input.required&lt;string&gt;()</code> for <code>:id</code>).</li>
        <li><b>Flow:</b> user types to <code>navigate</code> updates the URL to router emits to the signal changes to <code>computed</code> list updates to view. One direction, no two-way sync to maintain.</li>
        <li><b>Debounce</b> text input before navigating, and use <code>replaceUrl: true</code> so typing does not fill the history.</li>
        <li><b>Do not</b> put large or sensitive data in the URL.</li>
      </ul>` },
    { h: 'Persisting state (localStorage) with an effect', p: `
      <pre><code>@Injectable({ providedIn: 'root' })
export class Prefs {
  private platformId = inject(PLATFORM_ID);
  readonly theme = signal&lt;'light' | 'dark'&gt;(this.read('theme', 'light'));

  constructor() {
    effect(() =&gt; {                                   // runs whenever theme() changes
      const v = this.theme();
      if (isPlatformBrowser(this.platformId)) localStorage.setItem('theme', JSON.stringify(v));
    });
  }
  private read&lt;T&gt;(key: string, fallback: T): T {
    if (!isPlatformBrowser(this.platformId)) return fallback;        // server: no localStorage
    try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; }
  }
}</code></pre>
      <ul>
        <li><b>How the effect works:</b> it is a consumer of the signals it reads; Angular schedules it to run after those change (batched, not on every <code>set</code>). Created in an injection context, so it is cleaned up with the service.</li>
        <li><b>Guard the server</b> (SSR has no <code>localStorage</code>) and wrap in <code>try/catch</code> (private mode, quota, disabled storage).</li>
        <li><b>Version your data</b> (<code>cart.v2</code>) so a shape change does not crash on old values; validate on read.</li>
        <li><b>Persist preferences and drafts, not server data</b> (it goes stale). Never store secrets or tokens in <code>localStorage</code> if XSS is a concern; see the Security chapter.</li>
        <li>Cross-tab sync: listen to the <code>storage</code> event and <code>set</code> the signal.</li>
      </ul>` },
    { h: 'Signals and RxJS in services', p: `
      <p>Both coexist. A good split: <b>signals for state</b> (always has a current value, synchronous reads, great for templates) and <b>RxJS for events and async streams</b> (debounce, switchMap, websockets).</p>
      <table><tr><th>Need</th><th>Use</th></tr>
      <tr><td>Current value, shown in a template</td><td>signal / computed</td></tr>
      <tr><td>HTTP request, cancel previous on new input</td><td><code>httpResource</code>, or RxJS <code>switchMap</code> then <code>toSignal</code></td></tr>
      <tr><td>Debounced search input</td><td>Signal to <code>toObservable()</code> to <code>debounceTime</code> to <code>switchMap</code> to <code>toSignal</code></td></tr>
      <tr><td>Legacy <code>BehaviorSubject</code> store</td><td>Still works; expose with <code>toSignal(subject$)</code> and migrate gradually</td></tr></table>
      <p>See <b>RxJS interop</b> for <code>toSignal</code>, <code>toObservable</code> and <code>takeUntilDestroyed</code>. Prefer one style per store; mixing in the same class is where confusion starts.</p>` },
    { h: 'Scaling this pattern, and when to stop', p: `
      <ul>
        <li><b>Feature stores:</b> one small service per feature (<code>CartStore</code>, <code>FiltersStore</code>), not one global <code>AppStore</code>. Features that must talk inject each other or a facade.</li>
        <li><b>Scope:</b> provide per route or per component when state should reset (DI hierarchy chapter).</li>
        <li><b>Async inside a store:</b> keep <code>loading</code>/<code>error</code> signals next to the data, or delegate to a <code>resource</code>.</li>
        <li><b>Conventions grow:</b> when several people write stores and each invents a different shape, the next chapter\'s libraries (especially <b>NgRx SignalStore</b>) give you the same pattern as a standard toolkit.</li>
        <li><b>Signs you need more:</b> many stores with cross-effects, need for time-travel/devtools, strict audit of every change, or a team that wants enforced structure.</li>
      </ul>` },
  ],
  terms: [
    ['Signal', 'A reactive value holder. Read with <code>s()</code>, write with <code>set</code> / <code>update</code>. Notifies readers when its value changes.'],
    ['computed', 'A read-only signal whose value is derived from other signals; lazy and memoised.'],
    ['linkedSignal', 'A writable signal whose value is derived from a source and resets when the source changes.'],
    ['effect', 'Code that re-runs when the signals it reads change; used for side effects like persistence or logging.'],
    ['asReadonly()', 'Returns a read-only view of a writable signal so outsiders cannot change it.'],
    ['Facade service', 'A service with private writable state and a public read/derive/method API for one feature.'],
    ['Derived state', 'Values calculated from the minimum stored state (totals, filtered lists) instead of stored copies.'],
    ['Immutable update', 'Producing a new object/array for each change instead of mutating in place.'],
    ['Referential equality', 'Comparison by identity (<code>Object.is</code>), which signals use by default to decide whether something changed.'],
    ['Single source of truth', 'Each fact is stored in exactly one place; everything else derives from it.'],
    ['URL state', 'State encoded in path or query parameters so it is shareable and survives refresh.'],
    ['Component input binding', 'Router feature (<code>withComponentInputBinding</code>) that passes route/query params into component inputs.'],
    ['Persistence', 'Saving state (for example to <code>localStorage</code>) so it survives reload.'],
    ['Server state', 'Data owned by a remote system, mirrored locally as a cache with loading/error/stale states.'],
    ['Lifting state up', 'Moving state from a component into a shared parent or service because more than one place needs it.'],
  ],
  links: [
    ['Angular signals overview', 'https://angular.dev/guide/signals'],
    ['linkedSignal', 'https://angular.dev/guide/signals/linked-signal'],
    ['Effects', 'https://angular.dev/guide/signals#effects'],
    ['Router: reading route state', 'https://angular.dev/guide/routing'],
    ['Angular roadmap', 'https://angular.dev/roadmap'],
  ],
  related: ['state-libraries', 'signals', 'resource', 'rxjs-interop', 'di-advanced', 'routing', 'data-patterns'],

  arch: [
    {
      id: 'store', title: 'Signal store flow', vb: [360, 520],
      desc: 'A click calls a store method. The method updates the <b>private signal</b>; the signal notifies its <b>consumers</b>: two <code>computed</code> values, a persistence <code>effect</code>. Computeds feed the template, which updates the DOM. Items are <i>user actions</i>. Tap a box to see what it does.',
      normal: 'Normal: each add updates the signal; count and total recompute, the view refreshes, and the effect saves to storage.',
      labels: { sent: 'actions', done: 'updates', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      nodes: [
        { id: 'src', label: 'Click "Add"', sub: 'user action', icon: '🖱️', x: 180, y: 36, kind: 'source', rate: 1.5, info: { what: 'A template event binding <code>(click)="cart.add(p)"</code>.' } },
        { id: 'cmp', label: 'Component', sub: 'calls a method', icon: '🧩', x: 180, y: 106, w: 112, conc: 4, cap: 12, info: { what: 'Does not touch state directly. It only calls <code>cart.add(product)</code> on the injected store.' } },
        { id: 'meth', label: 'Store.add()', sub: 'business rule', icon: '⚙️', x: 180, y: 176, w: 112, conc: 4, cap: 12, info: { what: 'The one place that knows the rule (merge duplicate lines, cap quantity). Calls <code>_lines.update(...)</code> with a <b>new array</b>.', breaks: ['Mutating the array in place: signal does not notice'] } },
        { id: 'sig', label: '_lines signal', sub: 'private, writable', icon: '🔒', x: 180, y: 246, w: 112, fanout: true, conc: 6, cap: 20, info: { what: 'The source of truth. On a new reference it marks every dependent (computeds, effects, template reads) stale.', how: ['Compared with <code>Object.is</code>', 'Exposed outside only via <code>asReadonly()</code>'], see: 'signals' } },
        { id: 'cnt', label: 'count', sub: 'computed', icon: '🔢', x: 65, y: 326, w: 96, conc: 3, cap: 12, info: { what: 'Sum of quantities. Lazy and memoised: recalculated only if read after a change.' } },
        { id: 'tot', label: 'total', sub: 'computed', icon: '💰', x: 180, y: 326, w: 96, conc: 3, cap: 12, info: { what: 'Sum of price x qty. Cached until <code>_lines</code> changes.', breaks: ['An expensive computed (sorting 50k rows) runs on every change that is read'] } },
        { id: 'eff', label: 'persist', sub: 'effect', icon: '💾', x: 295, y: 326, w: 96, kind: 'queue', queue: true, qmax: 20, info: { what: 'An <code>effect</code> that writes JSON to <code>localStorage</code> whenever <code>_lines</code> changes. Runs after the change, batched by the scheduler.', how: ['Guard with try/catch and platform check'], breaks: ['Slow or full storage: writes back up, UI unaffected'] } },
        { id: 'tpl', label: 'Template', sub: 'reads signals', icon: '📄', x: 122, y: 410, w: 112, conc: 4, cap: 12, info: { what: 'Reads <code>count()</code> and <code>total()</code>; Angular marks this view dirty when either changes.' } },
        { id: 'ls', label: 'localStorage', sub: 'browser', icon: '🗄️', x: 295, y: 410, w: 96, kind: 'store', conc: 2, cap: 4, info: { what: 'Synchronous browser storage; small (a few MB).' } },
        { id: 'dom', label: 'DOM', sub: 'screen', icon: '🖼️', x: 122, y: 478, w: 96, kind: 'store', conc: 8, cap: 30, info: { what: 'Only the changed text nodes are updated.' } },
      ],
      links: [
        { from: 'src', to: 'cmp' }, { from: 'cmp', to: 'meth' }, { from: 'meth', to: 'sig' },
        { from: 'sig', to: 'cnt' }, { from: 'sig', to: 'tot' }, { from: 'sig', to: 'eff' },
        { from: 'cnt', to: 'tpl' }, { from: 'tot', to: 'tpl' }, { from: 'eff', to: 'ls' }, { from: 'tpl', to: 'dom' },
      ],
      scenarios: [
        { id: 'fast', label: 'Rapid clicking x4', load: 4, desc: '<b>Four times the actions.</b> The signal graph keeps up; the template work stays small because only changed values update.' },
        { id: 'slowstore', label: 'Storage slow', slow: { eff: 0.1 }, load: 2, desc: '<b>Persistence lags.</b> The <i>persist</i> queue fills (waiting grows) but the UI path is independent, so the screen keeps updating. Why effects belong off the critical path.' },
        { id: 'heavy', label: 'Heavy computed', slow: { tot: 0.15 }, load: 2, desc: '<b>An expensive <code>total</code>.</b> It becomes the bottleneck for the template. Fix: cheaper derivation, memoise by key, or move it to a Web Worker.' },
      ],
    },
  ],

  flows: [
    {
      title: 'One update, end to end', diagram: 'store',
      desc: 'From the click to the pixels and the saved copy.',
      steps: [
        { t: 'Event reaches the component', links: ['src>cmp'], d: '<p>The template\'s <code>(click)</code> handler runs. In zoneless Angular the handler itself marks the view for check when it triggers a signal write.</p>' },
        { t: 'Component calls a store method', links: ['cmp>meth'], nodes: ['meth'], d: '<p>The component only knows the store\'s <b>public methods</b>. The rule (merge duplicate product lines) is inside the store.</p>' },
        { t: 'The private signal gets a new array', links: ['meth>sig'], nodes: ['sig'], d: '<p><code>_lines.update(ls =&gt; [...])</code> produces a new reference. The signal bumps its version and notifies dependents.</p>', warn: 'Mutating the existing array in place would not notify anyone.' },
        { t: 'Dependents are marked stale', links: ['sig>cnt', 'sig>tot', 'sig>eff'], d: '<p>Nothing is recalculated yet. <code>count</code> and <code>total</code> are flagged stale and the effect is scheduled. This is the "push-pull" design: push a dirty flag, pull values lazily.</p>' },
        { t: 'Template reads the computeds', links: ['cnt>tpl', 'tot>tpl'], nodes: ['tpl'], d: '<p>During the next change-detection pass the template calls <code>count()</code> and <code>total()</code>; each recomputes once and caches.</p>' },
        { t: 'DOM updated and state persisted', links: ['tpl>dom', 'eff>ls'], d: '<p>Only the changed bindings touch the DOM. The effect serialises the lines to <code>localStorage</code> independently.</p>', tip: 'UI latency never depends on persistence speed.' },
      ],
    },
  ],

  playground: [
    { title: 'Cart facade store', desc: 'A root <code>CartStore</code>: private writable signal, read-only public signal, <code>computed</code> count/total, methods, and an <code>effect</code> that persists to <code>localStorage</code> (wrapped in try/catch, because the sandboxed frame may block storage).',
      try: ['Add products and watch count/total.', 'Try <code>store.lines.set([])</code> in the template: the type error shows the privacy boundary (types are not checked here, but at runtime the read-only signal has no <code>set</code>).', 'Add a <code>discount = signal(0)</code> and subtract it inside <code>total</code>.'],
      code: `import { Component, Injectable, computed, effect, inject, signal } from '@angular/core';

interface Line { id: number; name: string; price: number; qty: number }

function load(): Line[] {
  try { return JSON.parse(localStorage.getItem('cart.v1') ?? '[]'); } catch { return []; }
}

@Injectable({ providedIn: 'root' })
class CartStore {
  private readonly _lines = signal<Line[]>(load());
  readonly lines = this._lines.asReadonly();
  readonly count = computed(() => this._lines().reduce((n, l) => n + l.qty, 0));
  readonly total = computed(() => this._lines().reduce((s, l) => s + l.qty * l.price, 0));

  constructor() {
    effect(() => {
      const v = JSON.stringify(this._lines());
      try { localStorage.setItem('cart.v1', v); } catch { /* storage blocked */ }
    });
  }
  add(p: { id: number; name: string; price: number }) {
    this._lines.update(ls => ls.some(l => l.id === p.id)
      ? ls.map(l => (l.id === p.id ? { ...l, qty: l.qty + 1 } : l))
      : [...ls, { ...p, qty: 1 }]);
  }
  remove(id: number) { this._lines.update(ls => ls.filter(l => l.id !== id)); }
}

@Component({
  selector: 'app-root',
  template: \`
    @for (p of products; track p.id) { <button (click)="store.add(p)">Add {{ p.name }} ({{ p.price }})</button> }
    <h4>Cart: {{ store.count() }} items, total {{ store.total() }}</h4>
    <ul>@for (l of store.lines(); track l.id) {
      <li>{{ l.name }} x {{ l.qty }} <button (click)="store.remove(l.id)">remove</button></li>
    } @empty { <li>empty</li> }</ul>
  \`,
})
export class App {
  store = inject(CartStore);
  products = [{ id: 1, name: 'Tea', price: 120 }, { id: 2, name: 'Coffee', price: 180 }, { id: 3, name: 'Mug', price: 350 }];
}` },
    { title: 'State in the URL', desc: 'Search text and sort live in the <b>query string</b>; the list is a <code>computed</code> of the URL signal. Buttons and the input only call <code>router.navigate</code>. (The preview frame has no real URL, so <code>provideLocationMocks()</code> stands in.)',
      try: ['Type in the box: the "URL params" line updates.', 'Click the sort buttons.', 'Add a <code>page</code> param and slice the list.'],
      code: `import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { provideLocationMocks } from '@angular/common/testing';

const appProviders = [provideRouter([]), provideLocationMocks()];

@Component({
  selector: 'app-root',
  template: \`
    <input placeholder="search" [value]="q()" (input)="set({ q: $any($event.target).value })" />
    <button (click)="set({ sort: 'name' })">sort name</button>
    <button (click)="set({ sort: 'price' })">sort price</button>
    <p>URL params: q="{{ q() }}" sort="{{ sort() }}"</p>
    <ul>@for (p of visible(); track p.name) { <li>{{ p.name }} - {{ p.price }}</li> }</ul>
  \`,
})
export class App {
  private router = inject(Router);
  private params = toSignal(inject(ActivatedRoute).queryParamMap);
  all = [{ name: 'Tea', price: 120 }, { name: 'Coffee', price: 180 }, { name: 'Teapot', price: 650 }, { name: 'Mug', price: 350 }];

  q = computed(() => this.params()?.get('q') ?? '');
  sort = computed(() => this.params()?.get('sort') ?? 'name');
  visible = computed(() => {
    const q = this.q().toLowerCase();
    return this.all.filter(p => p.name.toLowerCase().includes(q))
      .sort((a, b) => (this.sort() === 'price' ? a.price - b.price : a.name.localeCompare(b.name)));
  });

  set(params: { q?: string; sort?: string }) {
    this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
  }
}` },
    { title: 'Mutation vs immutable update', desc: 'Why signals need new references. <b>Mutate</b> pushes into the same array: the signal is not notified, the <code>computed</code> does not recompute and the view stays stale. <b>Replace</b> creates a new array and everything updates. <code>linkedSignal</code> resets <code>pick</code> to the first item when the list is replaced.',
      try: ['Click "mutate" 2 times, then "replace": the stale items appear at once.', 'Click an item to pick it, then "replace": pick resets.', 'Pass <code>{ equal: () => false }</code> as an option to <code>signal</code> and see mutate + <code>set</code> notify.'],
      code: `import { Component, computed, linkedSignal, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="mutate()">mutate (push)</button>
    <button (click)="replace()">replace (new array)</button>
    <p>Rendered list: {{ items().join(', ') }}</p>
    <p>computed length: {{ size() }} (ran {{ runs }} times)</p>
    @for (i of items(); track i) { <button (click)="pick.set(i)">{{ i }}</button> }
    <p>picked (linkedSignal): {{ pick() }}</p>
  \`,
})
export class App {
  items = signal(['a']);
  runs = 0;
  size = computed(() => { this.runs++; return this.items().length; });
  pick = linkedSignal(() => this.items()[0]);

  mutate() { this.items().push('m' + this.items().length); }                 // same reference
  replace() { this.items.update(l => [...l, 'r' + l.length]); }              // new reference
}` },
  ],

  options: {
    intro: 'Realistic ways to hold shared client state in Angular, from simplest to most structured. The best choice depends on <b>how much state, how many writers and how much structure the team needs</b>.',
    cols: ['', 'Signals in a component', 'Facade service + signals', 'Service with BehaviorSubject', 'URL / router state', 'Parent to child inputs/outputs'],
    rows: [
      ['Scope', 'One component', 'Whole app / route / component tree', 'Same as facade', 'Whole app, shareable', 'One parent and its children'],
      ['Boilerplate', 'Minimal', 'Low', 'Medium (subscriptions, async pipe)', 'Medium (param parsing)', 'Low'],
      ['Reactivity', 'Fine-grained', 'Fine-grained', 'Stream based', 'Router events to signal', 'Input signals'],
      ['Devtools / time travel', 'No (Angular DevTools shows signals)', 'No', 'No', 'Browser URL', 'No'],
      ['Testing', 'Easy', 'Very easy (plain class)', 'Easy but async', 'Needs router', 'Easy'],
      ['Persistence / sharing', 'None', 'Add an effect', 'Add a tap', 'Free (URL)', 'None'],
      ['Status', 'Recommended default', 'Recommended default', 'Legacy but common', 'Recommended for view state', 'Good for small trees'],
    ],
    best: [
      { name: 'Signals in a component', when: 'UI state only this component cares about (open/closed, current tab, draft text).' },
      { name: 'Facade service + signals', when: 'State shared by distant components: cart, session, preferences, a feature\'s data. The standard answer.' },
      { name: 'BehaviorSubject service', when: 'Existing RxJS-heavy code you are not ready to migrate; wrap with <code>toSignal</code> for templates.' },
      { name: 'URL / router state', when: 'Anything a user would bookmark or share: filters, sort, page, selected id.' },
      { name: 'Inputs and outputs', when: 'Parent owns the state and only a few children need it. Do not create a service for two levels.' },
    ],
  },
  decide: {
    title: 'Where should this state live?', start: 'q1',
    nodes: {
      q1: { q: 'Is it data that comes from a server (lists, entities)?', a: [['Yes', 'rServer'], ['No', 'q2']] },
      q2: { q: 'Is it form input being edited (values, validation, dirty)?', a: [['Yes', 'rForm'], ['No', 'q3']] },
      q3: { q: 'Would a user want to bookmark, share or refresh and keep it (filter, page, selected id)?', a: [['Yes', 'rUrl'], ['No', 'q4']] },
      q4: { q: 'Does only one component (and maybe its direct children) need it?', a: [['Yes', 'rLocal'], ['No', 'q5']] },
      q5: { q: 'Must it be discarded when a feature area or widget goes away?', a: [['Yes', 'rScoped'], ['No', 'q6']] },
      q6: { q: 'Many stores, cross-feature effects, need devtools/time-travel or enforced structure?', a: [['Yes', 'rLib'], ['No', 'rService']] },
      rServer: { r: 'resource / httpResource or a query library', why: 'It is a cache with loading, error and staleness. See HTTP and data patterns.' },
      rForm: { r: 'Reactive or signal forms', why: 'Forms already model values, validity and touched state.' },
      rUrl: { r: 'Router query/path params', why: 'Shareable and refresh-safe; derive the UI from the URL.' },
      rLocal: { r: 'signal() in the component (or inputs/outputs)', why: 'Smallest scope, simplest code.' },
      rScoped: { r: 'Facade service in route or component <code>providers</code>', why: 'Lifetime follows the area; see the DI hierarchy chapter.' },
      rLib: { r: 'A state library (NgRx SignalStore or Store)', why: 'Standard structure, devtools and tooling pay off at this size. See the next chapter.' },
      rService: { r: 'Root facade service with signals', why: 'Private writable signal, readonly + computed, methods. Enough for most apps.' },
    },
  },

  build: {
    intro: 'Build a products page where <b>filters live in the URL</b>, a <b>cart facade</b> is shared by a header badge and a page, and the cart <b>persists</b> to localStorage with an SSR-safe effect.',
    arch: '<code>CartStore</code> (root, signals, persistence) + <code>ProductsPage</code> (URL-driven filters via <code>withComponentInputBinding</code>) + <code>HeaderBadge</code> (reads <code>cart.count</code>).',
    steps: [
      { t: 'Create the project', shell: 'ng new state-demo --style=css --ssr=false\ncd state-demo\nng generate service cart/cart-store\nng generate component products-page\nng generate component header-badge' },
      { t: 'Enable input binding for route params', d: 'Query params become inputs on routed components.',
        code: `// src/app/app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes, withComponentInputBinding())],
};

// src/app/app.routes.ts
import { Routes } from '@angular/router';
export const routes: Routes = [
  { path: 'products', loadComponent: () => import('./products-page/products-page').then(m => m.ProductsPage) },
  { path: '**', redirectTo: 'products' },
];` },
      { t: 'The cart facade', d: 'Private writable signal, readonly exposure, computed, SSR-safe persistence.',
        code: `// src/app/cart/cart-store.ts
import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export interface Line { id: number; name: string; price: number; qty: number }

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly _lines = signal<Line[]>(this.restore());

  readonly lines = this._lines.asReadonly();
  readonly count = computed(() => this._lines().reduce((n, l) => n + l.qty, 0));
  readonly total = computed(() => this._lines().reduce((s, l) => s + l.qty * l.price, 0));

  constructor() {
    effect(() => {
      const lines = this._lines();
      if (!this.browser) return;
      try { localStorage.setItem('cart.v1', JSON.stringify(lines)); } catch { /* quota or blocked */ }
    });
  }

  add(p: Omit<Line, 'qty'>) {
    this._lines.update(ls => ls.some(l => l.id === p.id)
      ? ls.map(l => (l.id === p.id ? { ...l, qty: l.qty + 1 } : l))
      : [...ls, { ...p, qty: 1 }]);
  }

  private restore(): Line[] {
    if (!this.browser) return [];
    try { return JSON.parse(localStorage.getItem('cart.v1') ?? '[]'); } catch { return []; }
  }
}` },
      { t: 'URL-driven page', d: 'Filters are inputs bound from the query string; changing a filter is a navigation.',
        code: `// src/app/products-page/products-page.ts
import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { CartStore } from '../cart/cart-store';

@Component({
  selector: 'app-products-page',
  template: \`
    <input [value]="q()" (input)="go({ q: $any($event.target).value })" placeholder="search" />
    @for (p of visible(); track p.id) { <button (click)="cart.add(p)">Add {{ p.name }}</button> }
    <p>In cart: {{ cart.count() }} (total {{ cart.total() }})</p>
  \`,
})
export class ProductsPage {
  cart = inject(CartStore);
  private router = inject(Router);

  q = input('');                      // bound from ?q= by withComponentInputBinding
  all = [{ id: 1, name: 'Tea', price: 120 }, { id: 2, name: 'Coffee', price: 180 }];
  visible = computed(() => this.all.filter(p => p.name.toLowerCase().includes(this.q().toLowerCase())));

  go(queryParams: Record<string, string>) {
    this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl: true });
  }
}` },
      { t: 'Test the store without any component', test: `// src/app/cart/cart-store.spec.ts
import { TestBed } from '@angular/core/testing';
import { CartStore } from './cart-store';

it('merges duplicate products and computes the total', () => {
  const store = TestBed.inject(CartStore);
  store.add({ id: 1, name: 'Tea', price: 100 });
  store.add({ id: 1, name: 'Tea', price: 100 });
  expect(store.count()).toBe(2);
  expect(store.total()).toBe(200);
});` },
    ],
    verify: [
      'Typing in the search box changes the URL (<code>?q=...</code>); reload keeps the filter; Back works.',
      'Add items, reload: the cart is restored from localStorage.',
      'The header badge and the page show the same count (one store instance).',
      'The store test passes with no component or DOM.',
    ],
  },

  pitfalls: [
    { t: 'Mutating a signal\'s array or object', symptom: 'You push into a list and the screen does not update.', cause: 'Same reference: the signal sees no change.', fix: 'Always <code>set</code>/<code>update</code> with a new array or object (<code>[...a, x]</code>, <code>{ ...o, k }</code>).' },
    { t: 'Exposing the writable signal', symptom: 'Any component can change store state; hard to find who changed it.', cause: 'Public <code>signal()</code> field.', fix: 'Private writable signal + <code>asReadonly()</code> + methods.' },
    { t: 'Storing derived values', symptom: 'Total and list disagree; stale counts.', cause: 'Two sources of truth updated separately.', fix: 'Keep the minimum in signals and use <code>computed</code>.' },
    { t: 'Setting signals inside computed', symptom: 'Error or infinite loop.', cause: 'A <code>computed</code> must be pure; writing to signals in it is forbidden/unsafe.', fix: 'Use <code>linkedSignal</code> for derived-writable, or an <code>effect</code> (sparingly) for side effects.' },
    { t: 'localStorage on the server or in private mode', symptom: 'ReferenceError during SSR, or a crash on first load for some users.', cause: 'No <code>localStorage</code> on the server; blocked storage throws.', fix: 'Platform check plus <code>try/catch</code>; fall back to defaults.' },
    { t: 'Persisting server data', symptom: 'Users see old prices or orders after reload.', cause: 'Cached copy never refreshed.', fix: 'Persist preferences and drafts only; let a resource/query cache own server data.' },
    { t: 'One giant AppStore', symptom: 'Everything depends on everything; tests need the whole world.', cause: 'No feature boundaries.', fix: 'One small store per feature, injected where needed; scope with route/component providers.' },
    { t: 'Filters in a service instead of the URL', symptom: 'Refresh or shared link loses the view; Back does not undo.', cause: 'View state not in the router.', fix: 'Move shareable state to query params and derive from the URL.' },
  ],
  checklist: [
    'State is classified: local, shared, URL, server, form, each in its natural home.',
    'Shared stores expose read-only signals and methods; the writable signal is private.',
    'Derived values are <code>computed</code>; nothing is stored twice.',
    'All updates create new references (no push/splice/sort on signal values).',
    'View-level state worth sharing (filters, page, selected id) lives in the URL.',
    'Persistence uses an effect, with an SSR guard, try/catch and a versioned key.',
    'Server data is handled by <code>resource</code>/<code>httpResource</code> or a query library, not stored by hand.',
    'Stores are small and per feature; scope them when state must reset.',
    'Store logic is unit-tested without components.',
  ],
  quiz: [
    { q: 'You call <code>items().push(x)</code> on a signal holding an array. What happens to the UI?', a: ['It updates normally', 'Nothing: same reference, no notification', 'An error is thrown', 'Only computeds update'], c: 1, why: 'Signals compare by reference; mutation in place keeps the same array so nobody is notified.' },
    { q: 'What does <code>asReadonly()</code> give you?', a: ['A deep clone', 'A view of the signal that cannot be set from outside', 'A computed with caching', 'A signal that never changes'], c: 1, why: 'It exposes the current value reactively but without set/update, the privacy boundary of a facade.' },
    { q: 'Which is the right tool for a value derived from a source but also user-overridable, resetting when the source changes?', a: ['computed', 'effect', 'linkedSignal', 'toSignal'], c: 2, why: 'linkedSignal is writable and recomputes (resets) when its source changes.' },
    { q: 'Where should a "page" and "sort" choice for a product list live?', a: ['A root service', 'localStorage', 'The URL query params', 'A global variable'], c: 2, why: 'Anything users might share, bookmark or refresh belongs in the URL.' },
    { q: 'Why wrap <code>localStorage</code> access in a platform check and try/catch?', a: ['It is faster', 'The server has no localStorage and storage can be blocked', 'Signals require it', 'It prevents duplicates'], c: 1, why: 'SSR has no browser storage, and private modes/quota can throw.' },
    { q: 'Is a <code>computed</code> recalculated every time a dependency changes?', a: ['Yes, immediately', 'Only when read after a change (lazy) and then cached', 'Never', 'Only inside effects'], c: 1, why: 'Computeds are lazy and memoised: marked stale on change, recomputed on the next read.' },
    { q: 'Best home for the list of orders loaded from an API?', a: ['A signal you fill manually in a store', 'A resource / query cache with loading and error states', 'localStorage', 'The URL'], c: 1, why: 'Server state is a cache problem: loading, errors, staleness and refetching.' },
    { q: 'Which statement about facade services is true?', a: ['They need NgRx', 'Methods hold business rules; components only call them', 'They must use BehaviorSubject', 'They cannot be tested without TestBed components'], c: 1, why: 'The facade centralises rules in methods and is a plain class that is easy to test.' },
  ],
});

BOOK.add({
  id: 'state-libraries', part: 8, order: 2, icon: '🧰', minutes: 60,
  title: 'State libraries compared',
  tagline: 'NgRx Store, NgRx SignalStore, NGXS, Elf, TanStack Query and plain services: how each works inside, what it costs, and how to choose.',
  summary: 'When signal services stop being enough, Angular has a mature set of libraries. <b>NgRx Store</b> is the Redux pattern (actions, reducers, selectors, effects) with strong tooling. <b>NgRx SignalStore</b> gives the facade-service pattern a standard, composable, signal-native toolkit. <b>NGXS</b> and <b>Elf</b> are alternatives with different ergonomics, and <b>TanStack Query</b> specialises in <b>server state</b>. This chapter explains the mechanics of each, compares them, and gives a recommendation.',
  analogy: 'Ways to run a warehouse. A <b>plain service</b> is one careful clerk with a notebook. <b>NgRx Store</b> is a full inventory system: every movement is a signed form (action), one rulebook decides the effect (reducer), and every form is archived so you can replay history. <b>SignalStore</b> is a standard shelving kit the clerk assembles. <b>TanStack Query</b> is the supplier-portal clerk who remembers what is already on order and re-checks stale deliveries for you.',
  points: [
    '<b>Do not start with a library.</b> Add one when you feel a specific pain: inconsistent store shapes, cross-feature effects, need for devtools/time travel, large team, audit trail.',
    '<b>NgRx Store:</b> one immutable state tree, changed only by dispatched <b>actions</b> through pure <b>reducers</b>; <b>selectors</b> read; <b>effects</b> do async/side effects. Most boilerplate, most tooling.',
    '<b>NgRx SignalStore</b> (<code>@ngrx/signals</code>): <code>withState</code>, <code>withComputed</code>, <code>withMethods</code>, <code>rxMethod</code>, <code>withEntities</code>. Signals all the way, little boilerplate. The current go-to for new NgRx-style code.',
    '<b>NGXS</b>: decorator/class based (<code>@State</code>, <code>@Action</code>, <code>@Selector</code>); less boilerplate than classic Store, smaller community than NgRx.',
    '<b>Elf</b>: small observable-first store with composable features (<code>withEntities</code>, <code>withProps</code>); plain RxJS, flexible, less opinionated.',
    '<b>TanStack Query</b>: not a client-state store but a <b>server-state cache</b> (fetch, cache, dedupe, refetch, mutations). Often removes most of a store.',
    '<b>Best modern default:</b> signals in services for small/medium apps; <b>SignalStore</b> when you want structure; <b>NgRx Store</b> for very large teams needing strict flow and tooling; a query/resource layer for server data.',
    'Every library here is just a way to hold state and notify readers; the <b>Try it</b> examples rebuild the core mechanics in about 30 lines.',
  ],
  read: [
    { h: 'Before you pick: what pain are you solving?', p: `
      <table><tr><th>Pain</th><th>Cause</th><th>Try first</th></tr>
      <tr><td>"Loading flags and fetch code everywhere"</td><td>Server state handled by hand</td><td><code>resource</code> / <code>httpResource</code> / TanStack Query</td></tr>
      <tr><td>"Everyone writes stores differently"</td><td>No convention</td><td>SignalStore (or a documented facade template)</td></tr>
      <tr><td>"I cannot tell who changed this or when"</td><td>State written from many places</td><td>Private signals + methods; or NgRx Store with devtools</td></tr>
      <tr><td>"Changes in feature A must trigger feature B"</td><td>Cross-feature coupling</td><td>NgRx Store (actions as the shared language) or events</td></tr>
      <tr><td>"We need undo / replay / audit"</td><td>Need history</td><td>NgRx Store + devtools, or snapshots in a signal store</td></tr>
      <tr><td>"Strict architecture for 30 developers"</td><td>Team scale</td><td>NgRx Store conventions + lint rules</td></tr></table>
      <p>Libraries add vocabulary, files and a learning curve. A <b>small facade service per feature</b> (previous chapter) already covers most apps; judge the library against that baseline.</p>` },
    { h: 'NgRx Store: how data really flows', p: `
      <p>NgRx Store is Angular\'s implementation of the <b>Redux</b> pattern, built on RxJS.</p>
      <ol>
        <li>A component <b>dispatches an action</b>: a plain object <code>{ type: '[Cart] Add Item', product }</code>. It describes <i>what happened</i>, not how to change state.</li>
        <li>The action enters an <b>actions stream</b> (an RxJS subject internally). The store feeds it to the <b>reducer</b>, a <b>pure function</b> <code>(state, action) =&gt; newState</code> that never mutates and never does I/O. The store keeps the result as the current state (conceptually a <code>scan</code> over the action stream).</li>
        <li>New state is published. <b>Selectors</b> (<code>createSelector</code>) are memoised functions that pick and derive slices; a component subscribed to a selector only re-emits when <i>that slice\'s value</i> changes (by reference).</li>
        <li>The <b>same action</b> also reaches <b>effects</b> (after reducers have run). An effect listens for certain actions, performs async work (HTTP), and <b>dispatches new actions</b> (<code>loadSuccess</code> / <code>loadFailure</code>) that go back through the reducer.</li>
      </ol>
      <p>Open the <b>Live diagram</b>: notice that the reducer path and the effect path are independent, so a slow API never blocks state updates, and the result of the API comes back as just another action.</p>
      <p><b>Why it exists:</b> one place for state, one way to change it, a log of every change (devtools time travel), testable pure functions. <b>Cost:</b> a lot of ceremony per feature, indirection when debugging ("who handles this action?"), and the discipline to keep reducers pure and state serialisable (NgRx can check both at runtime in development).</p>` },
    { h: 'NgRx Store: the code (modern style)', p: `
      <pre><code>// cart.actions.ts: one group per source, typed events
export const CartActions = createActionGroup({
  source: 'Cart',
  events: {
    'Add Item': props&lt;{ product: Product }&gt;(),
    'Load': emptyProps(),
    'Load Success': props&lt;{ lines: Line[] }&gt;(),
    'Load Failure': props&lt;{ error: string }&gt;(),
  },
});

// cart.feature.ts: reducer + auto-generated selectors in one object
export const cartFeature = createFeature({
  name: 'cart',
  reducer: createReducer(
    { lines: [] as Line[], loading: false, error: null as string | null },
    on(CartActions.load, s =&gt; ({ ...s, loading: true })),
    on(CartActions.loadSuccess, (s, { lines }) =&gt; ({ ...s, lines, loading: false })),
    on(CartActions.loadFailure, (s, { error }) =&gt; ({ ...s, loading: false, error })),
    on(CartActions.addItem, (s, { product }) =&gt; ({ ...s, lines: [...s.lines, { ...product, qty: 1 }] })),
  ),
  extraSelectors: ({ selectLines }) =&gt; ({
    selectCount: createSelector(selectLines, ls =&gt; ls.reduce((n, l) =&gt; n + l.qty, 0)),
  }),
});   // also generates selectCartState, selectLines, selectLoading, selectError

// cart.effects.ts: functional effect
export const loadCart = createEffect(
  (actions$ = inject(Actions), api = inject(CartApi)) =&gt;
    actions$.pipe(
      ofType(CartActions.load),
      exhaustMap(() =&gt; api.load().pipe(
        map(lines =&gt; CartActions.loadSuccess({ lines })),
        catchError(e =&gt; of(CartActions.loadFailure({ error: String(e) }))),
      )),
    ),
  { functional: true },
);

// app.config.ts
providers: [provideStore(), provideState(cartFeature), provideEffects({ loadCart }),
            provideStoreDevtools({ maxAge: 25, logOnly: !isDevMode() })]

// component
export class CartBadge {
  private store = inject(Store);
  count = this.store.selectSignal(cartFeature.selectCount);          // a Signal
  add(p: Product) { this.store.dispatch(CartActions.addItem({ product: p })); }
}</code></pre>
      <ul>
        <li>Packages: <code>@ngrx/store</code>, <code>@ngrx/effects</code>, <code>@ngrx/entity</code>, <code>@ngrx/store-devtools</code>, <code>@ngrx/router-store</code>, <code>@ngrx/operators</code> (<code>tapResponse</code>). Add with <code>ng add @ngrx/store</code>.</li>
        <li><b>Flattening operators decide behaviour:</b> <code>switchMap</code> (cancel previous: search), <code>exhaustMap</code> (ignore while busy: submit/load), <code>concatMap</code> (queue in order: saves), <code>mergeMap</code> (parallel).</li>
        <li><b>Entity adapter</b> (<code>createEntityAdapter</code>) stores collections as <code>{ ids, entities }</code> with ready-made add/update/remove and selectors.</li>
      </ul>` },
    { h: 'NgRx SignalStore: the facade pattern as a toolkit', p: `
      <pre><code>import { signalStore, withState, withComputed, withMethods, withHooks, patchState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';

export const CartStore = signalStore(
  { providedIn: 'root' },
  withState({ lines: [] as Line[], loading: false }),                 // each key becomes a signal
  withComputed(({ lines }) =&gt; ({
    count: computed(() =&gt; lines().reduce((n, l) =&gt; n + l.qty, 0)),
  })),
  withMethods((store, api = inject(CartApi)) =&gt; ({
    add(p: Product) { patchState(store, s =&gt; ({ lines: [...s.lines, { ...p, qty: 1 }] })); },
    load: rxMethod&lt;void&gt;(pipe(                                      // RxJS pipeline, callable as a method
      tap(() =&gt; patchState(store, { loading: true })),
      exhaustMap(() =&gt; api.load().pipe(tapResponse({
        next: lines =&gt; patchState(store, { lines, loading: false }),
        error: () =&gt; patchState(store, { loading: false }),
      }))),
    )),
  })),
  withHooks({ onInit(store) { store.load(); } }),
);

// use
export class CartBadge { store = inject(CartStore); }      // template: {{ store.count() }}, store.lines()</code></pre>
      <p><b>How it works inside.</b> <code>signalStore(...features)</code> builds an injectable class by <b>composing features</b>: each <code>withX</code> receives what the previous features produced (state signals, computeds, methods) and returns more. The state is held in one signal; every top-level key is exposed as its own <b>computed slice</b> (nested objects become "deep signals", so <code>store.user.name()</code> works). <code>patchState(store, partial | updater)</code> is the <b>only</b> way to write (the writable state is hidden from outside), and it merges shallowly, so you spread nested objects yourself. <code>rxMethod</code> turns an RxJS pipeline into a function that accepts a value, a <b>signal</b> or an observable and re-runs the pipeline when a signal input changes.</p>
      <ul>
        <li><b>Entities:</b> <code>withEntities&lt;Product&gt;()</code> from <code>@ngrx/signals/entities</code> adds <code>ids</code>, <code>entityMap</code>, <code>entities</code> and updaters such as <code>addEntity</code>, <code>setAllEntities</code>, <code>updateEntity</code>, <code>removeEntity</code>.</li>
        <li><b>Scope:</b> because it is an injectable, <code>providedIn: 'root'</code> gives a global store; omit it and list the store in a component/route <code>providers</code> for a scoped one.</li>
        <li><b>Custom features</b> (<code>signalStoreFeature</code>) let you share patterns (loading/error, pagination) across stores.</li>
        <li><b>Newer additions</b> in recent <code>@ngrx/signals</code> versions include linked state, a <code>signalMethod</code> helper and an experimental events plugin that brings Redux-style events to SignalStore. Treat these as evolving and check the NgRx docs for their current status.</li>
        <li><b>Devtools:</b> time travel is the Store\'s strength; SignalStore is covered by community/devtools add-ons and Angular DevTools signal inspection. Check the docs for current support.</li>
      </ul>` },
    { h: 'NGXS and Elf', p: `
      <p><b>NGXS</b> keeps the idea of dispatching actions but removes much of the ceremony using classes and decorators:</p>
      <pre><code>export class AddItem { static readonly type = '[Cart] Add item'; constructor(public product: Product) {} }

@State&lt;CartModel&gt;({ name: 'cart', defaults: { lines: [] } })
@Injectable()
export class CartState {
  @Selector() static count(s: CartModel) { return s.lines.reduce((n, l) =&gt; n + l.qty, 0); }

  @Action(AddItem)
  add(ctx: StateContext&lt;CartModel&gt;, { product }: AddItem) {
    ctx.patchState({ lines: [...ctx.getState().lines, { ...product, qty: 1 }] });
  }
}
// config: provideStore([CartState]);   use: store.dispatch(new AddItem(p)); count = store.selectSignal(CartState.count)</code></pre>
      <p>Action handlers live <b>inside</b> the state class and can be async (return an Observable or Promise), so reducer, effect and selectors sit together. Trade-offs: decorators and classes (a style choice), smaller ecosystem and maintainer base than NgRx, and its rules are less strictly enforced. Check the project\'s current release and Angular-version support before adopting.</p>
      <p><b>Elf</b> (from the Akita authors) is a tiny reactive store built from composable <b>features</b> and plain RxJS:</p>
      <pre><code>const store = createStore({ name: 'cart' }, withProps&lt;{ loading: boolean }&gt;({ loading: false }), withEntities&lt;Line&gt;());

store.update(addEntities({ id: 1, name: 'Tea', price: 120, qty: 1 }));       // updaters are functions
const lines$ = store.pipe(selectAllEntities());                             // queries return observables
// toSignal(lines$) to use it in templates</code></pre>
      <p>Pros: no framework lock-in, small, flexible, entity helpers, devtools plugin. Cons: observable-first (convert for signals), you design your own conventions, and a smaller community. Verify maintenance activity before betting a big app on it.</p>` },
    { h: 'TanStack Query for Angular: the server-state specialist', p: `
      <p>Server data (a list from an API) is a <b>cache</b>, not "state you own". TanStack Query manages that cache: fetch on demand, <b>dedupe</b> identical in-flight calls, keep results <b>fresh/stale</b>, <b>refetch</b> on focus or reconnect, retry, and <b>invalidate</b> after mutations.</p>
      <pre><code>// app.config.ts (package name has been "@tanstack/angular-query-experimental"; check the current name)
providers: [provideHttpClient(), provideTanStackQuery(new QueryClient())]

export class Products {
  private http = inject(HttpClient);
  products = injectQuery(() =&gt; ({
    queryKey: ['products'],                                  // cache key (include filters here)
    queryFn: () =&gt; lastValueFrom(this.http.get&lt;Product[]&gt;('/api/products')),
    staleTime: 60_000,                                       // fresh for 1 minute: no refetch
  }));
  private qc = injectQueryClient();
  add = injectMutation(() =&gt; ({
    mutationFn: (p: Product) =&gt; lastValueFrom(this.http.post('/api/products', p)),
    onSuccess: () =&gt; this.qc.invalidateQueries({ queryKey: ['products'] }),   // refetch the list
  }));
}
// template: @if (products.isPending()) {...} @else { @for (p of products.data(); ...) }</code></pre>
      <p>Results are exposed as <b>signals</b> (<code>data()</code>, <code>isPending()</code>, <code>error()</code>). Compare with Angular\'s built-in <code>httpResource</code>: the built-in is lighter and enough for request-per-component data; a query library adds a shared cache, background refetch, mutation helpers and devtools. Use it <b>together with</b> signals/SignalStore for client state, not instead.</p>
      <p class="note">Naming and stability of the Angular adapter have changed over time (it began as "experimental"). Check the TanStack Query docs for the current package and API before adopting.</p>` },
    { h: 'Comparison and a recommendation', p: `
      <ul>
        <li><b>Small app / small team:</b> signal facade services + <code>httpResource</code>. Nothing else.</li>
        <li><b>Medium app, several stores, want a convention:</b> NgRx SignalStore for client state, plus <code>httpResource</code> or TanStack Query for server data.</li>
        <li><b>Large app, big team, strict flow, devtools/audit, cross-feature events:</b> NgRx Store (+ Effects, Entity) with lint rules; SignalStore for local feature stores is a common hybrid.</li>
        <li><b>Existing NGXS or Akita/Elf app:</b> keep it unless a concrete pain justifies migrating; migration cost is real.</li>
        <li><b>Server-heavy dashboards:</b> invest in the query/resource layer first; the client store often shrinks to a few signals.</li>
      </ul>
      <p><b>Migration path that keeps consumers unchanged:</b> expose the same public API (<code>count()</code>, <code>add()</code>) from a facade service whether it is hand-written, SignalStore or backed by NgRx Store. Components depend on the facade, so you can swap the engine later.</p>` },
    { h: 'What the mini versions in Try it show', p: `
      <p>NgRx is not loadable in the playground, so the examples rebuild the mechanics in plain Angular:</p>
      <ul>
        <li><b>Mini Redux store:</b> a <code>signal</code> for state, a pure reducer, <code>dispatch</code>, memoised selectors as <code>computed</code>, an action log and undo. That is the heart of NgRx Store (which uses RxJS streams where we use a signal).</li>
        <li><b>Mini signal store:</b> a function that turns an initial state object into one signal per key, accepts a <code>withComputed</code> and <code>withMethods</code> step and a <code>patch</code> function. That is the heart of SignalStore\'s composition.</li>
        <li><b>Mini effects:</b> an <code>actions$</code> Subject, reducers run first, then an effect pipeline (<code>filter</code>, <code>exhaustMap</code>, <code>catchError</code>) dispatches result actions. Exactly the order NgRx uses.</li>
      </ul>
      <p>Real libraries add: strict runtime checks, devtools, entity helpers, dependency-injection integration, SSR support, lazy feature registration and a large test-utility ecosystem.</p>` },
  ],
  terms: [
    ['Redux pattern', 'One state tree changed only by dispatching actions handled by pure reducers; side effects handled separately.'],
    ['Action', 'A plain object describing something that happened (<code>type</code> plus data).'],
    ['Reducer', 'A pure function <code>(state, action) =&gt; newState</code>; no mutation, no I/O.'],
    ['Selector', 'A memoised function that reads or derives a slice of state; recomputes only when inputs change.'],
    ['Effect', 'NgRx Effects code that listens to actions, performs side effects (HTTP) and dispatches new actions.'],
    ['createFeature', 'NgRx helper that bundles a reducer with auto-generated feature selectors.'],
    ['createActionGroup', 'NgRx helper to define a family of related, typed actions from one source name.'],
    ['Entity adapter', 'NgRx helper storing collections as normalised <code>{ ids, entities }</code> with standard updaters/selectors.'],
    ['SignalStore', 'NgRx <code>@ngrx/signals</code> store built by composing <code>withState</code>, <code>withComputed</code>, <code>withMethods</code> and other features; signal-native.'],
    ['patchState', 'The SignalStore function used to update state (shallow merge or updater function).'],
    ['rxMethod', 'SignalStore helper turning an RxJS pipeline into a method that also accepts signals as input.'],
    ['Deep signals', 'Signals for nested properties of a store state object, created lazily on access.'],
    ['NGXS', 'A state library using decorated classes (<code>@State</code>, <code>@Action</code>, <code>@Selector</code>).'],
    ['Elf', 'A small observable-based store library with composable features (props, entities, ...).'],
    ['TanStack Query', 'Library for server-state: query cache, staleness, refetching, mutations, with an Angular adapter exposing signals.'],
    ['Stale time', 'How long fetched data is considered fresh before a query refetches it.'],
    ['Time travel', 'Devtools feature stepping through past actions/states; natural with the Redux pattern.'],
    ['Facade', 'A stable, small public API in front of any state engine so consumers do not depend on the engine.'],
  ],
  links: [
    ['NgRx documentation', 'https://ngrx.io/docs'],
    ['NgRx Store guide', 'https://ngrx.io/guide/store'],
    ['NgRx Effects', 'https://ngrx.io/guide/effects'],
    ['NgRx SignalStore', 'https://ngrx.io/guide/signals/signal-store'],
    ['NGXS', 'https://www.ngxs.io/'],
    ['Elf', 'https://ngneat.github.io/elf/'],
    ['TanStack Query: Angular', 'https://tanstack.com/query/latest/docs/framework/angular/overview'],
    ['Angular signals guide', 'https://angular.dev/guide/signals'],
  ],
  related: ['state-services', 'signals', 'rxjs', 'rxjs-interop', 'http-client', 'data-patterns', 'app-architecture'],

  arch: [
    {
      id: 'ngrx', title: 'NgRx Store data flow', vb: [360, 520],
      desc: 'A component dispatches an <b>Action</b>. It fans out: the <b>Reducer</b> computes new <b>State</b> immediately (left path), while <b>Effects</b> do the async work (right path) and later dispatch a <b>success</b> or <b>failure</b> action that comes back through the reducer. Selectors feed the view. Items are <i>actions</i>.',
      normal: 'Normal: reducer path is instant; the effect calls the API, and its success action returns to the reducer, so state ends up loaded.',
      labels: { sent: 'dispatched', done: 'view updates', waiting: 'waiting', retry: 'retries', dlq: 'failure actions', failed: 'lost' },
      nodes: [
        { id: 'src', label: 'Component', sub: 'store.dispatch()', icon: '🧩', x: 180, y: 36, kind: 'source', rate: 1.2, info: { what: 'Calls <code>store.dispatch(CartActions.load())</code>. It describes an intent; it does not change state.' } },
        { id: 'act', label: 'Action', sub: 'what happened', icon: '📨', x: 180, y: 106, w: 100, fanout: true, conc: 6, cap: 20, info: { what: 'A plain object <code>{ type, ...payload }</code>. The store sends it to the reducers <b>first</b>, then to effects.', see: 'state-libraries' } },
        { id: 'red', label: 'Reducer', sub: 'pure function', icon: '🧮', x: 90, y: 190, w: 92, conc: 4, cap: 14, info: { what: '<code>(state, action) =&gt; newState</code>. Pure: no HTTP, no mutation. Creates a new object for the changed part of the tree.', breaks: ['Mutating state in place: selectors and the view miss the change', 'Doing I/O inside a reducer'] } },
        { id: 'eff', label: 'Effects', sub: 'side effects', icon: '⚡', x: 270, y: 190, w: 92, retries: 2, retryDelay: 0.5, conc: 2, cap: 3, info: { what: 'RxJS pipelines over the <code>Actions</code> stream: <code>ofType(load)</code> then <code>exhaustMap</code> to the API. Result becomes a new action.', how: ['Operator choice sets concurrency: switchMap / exhaustMap / concatMap / mergeMap', 'Catch errors <b>inside</b> the inner pipe or the effect dies'] } },
        { id: 'st', label: 'State', sub: 'immutable tree', icon: '🌳', x: 90, y: 270, w: 92, conc: 6, cap: 20, info: { what: 'The single source of truth held by the Store. Changes only by reducers.' } },
        { id: 'api', label: 'HTTP API', sub: 'remote', icon: '☁️', x: 270, y: 270, w: 92, kind: 'ext', conc: 2, cap: 1.5, info: { what: 'The server. Called only from effects, never from reducers or components (in this style).', breaks: ['Down or slow: only the effect path suffers; state updates still flow'] } },
        { id: 'sel', label: 'Selector', sub: 'memoised slice', icon: '🔍', x: 90, y: 350, w: 92, conc: 6, cap: 20, info: { what: '<code>createSelector</code> composes slices and caches by input reference; <code>store.selectSignal(sel)</code> gives a Signal.' } },
        { id: 'ok', label: 'loadSuccess', sub: 'result action', icon: '✅', x: 270, y: 350, w: 92, conc: 6, cap: 20, info: { what: 'The effect maps the HTTP response to a new action and dispatches it. It goes through the reducer like any other action.' } },
        { id: 'bad', label: 'loadFailure', sub: 'error action', icon: '❌', x: 180, y: 350, w: 66, kind: 'dlq', info: { what: 'After retries fail, <code>catchError</code> maps the error to a failure action; the reducer stores <code>error</code> and clears <code>loading</code>.' } },
        { id: 'view', label: 'View', sub: 'signals update', icon: '🖼️', x: 90, y: 430, w: 92, kind: 'store', conc: 8, cap: 30, info: { what: 'Templates read selector signals; only affected bindings update.' } },
      ],
      links: [
        { from: 'src', to: 'act' }, { from: 'act', to: 'red' }, { from: 'act', to: 'eff' },
        { from: 'red', to: 'st' }, { from: 'st', to: 'sel' }, { from: 'sel', to: 'view' },
        { from: 'eff', to: 'api', sync: true, label: 'http' }, { from: 'api', to: 'ok' },
        { from: 'ok', to: 'red', via: [[335, 350], [335, 150], [90, 150]] },
        { from: 'eff', to: 'bad', fail: true, via: [[200, 190]] },
      ],
      scenarios: [
        { id: 'down', label: 'API down', down: ['api'], desc: '<b>The server is down.</b> The effect retries, then gives up and emits <i>loadFailure</i> (errors counter). The reducer path stays alive, so the UI can show an error state.' },
        { id: 'slow', label: 'API slow', slow: { api: 0.15 }, desc: '<b>Slow responses.</b> The success action arrives late (watch the API box stay busy) while the reducer/state/selector path is unaffected: the UI stays responsive and a spinner is driven by <code>loading</code> state.' },
        { id: 'burst', label: 'Burst x5', load: 5, desc: '<b>Many actions at once.</b> Reducers are cheap; effects with <code>mergeMap</code> would hammer the API, <code>exhaustMap</code>/<code>switchMap</code> limit it. The effect operator is your concurrency policy.' },
      ],
    },
  ],

  flows: [
    {
      title: 'One action through NgRx Store', diagram: 'ngrx',
      desc: 'Dispatch, reduce, side effect, result action, view.',
      steps: [
        { t: 'Dispatch an action', links: ['src>act'], d: '<p><code>store.dispatch(CartActions.load())</code> creates <code>{ type: \'[Cart] Load\' }</code> and sends it into the store\'s action stream.</p>' },
        { t: 'Reducer runs first', links: ['act>red'], nodes: ['red'], d: '<p>The reducer handles <code>load</code> synchronously: returns <code>{ ...state, loading: true }</code>. Pure and instant.</p>' },
        { t: 'New state published', links: ['red>st', 'st>sel', 'sel>view'], d: '<p>The store emits the new state. Selectors recompute only if their inputs changed; the view shows a spinner because <code>loading</code> is true.</p>' },
        { t: 'The same action reaches effects', links: ['act>eff'], nodes: ['eff'], d: '<p>After reducers, the action is delivered to effects. <code>ofType(load)</code> matches, <code>exhaustMap</code> starts the HTTP call (ignoring repeats while busy).</p>', tip: 'Reducers-before-effects means effects always see state that already includes the action.' },
        { t: 'API call', links: ['eff>api'], nodes: ['api'], d: '<p>The effect calls the service. This is where retries, timeouts and mapping live.</p>' },
        { t: 'Success becomes an action', links: ['api>ok', 'ok>red'], d: '<p><code>map(lines =&gt; loadSuccess({ lines }))</code> and the result is dispatched. The reducer stores <code>lines</code> and sets <code>loading: false</code>; selectors and view update.</p>' },
        { t: 'Failure becomes an action too', links: ['eff>bad'], nodes: ['bad'], d: '<p><code>catchError</code> inside the inner pipe returns <code>loadFailure({ error })</code>. If the error escaped the inner pipe the effect stream would complete and stop handling later actions.</p>', warn: 'Always catch inside the flattening operator.' },
      ],
    },
  ],

  playground: [
    { title: 'Mini Redux store with signals', desc: 'The core of NgRx Store in about 30 lines: a pure reducer, <code>dispatch</code>, memoised selectors (<code>computed</code>), an action log and undo. Open the console: the selector logs only when state it depends on is re-read after a change.',
      try: ['Add a few todos, toggle one, switch the filter; watch the action log.', 'Press undo to step back.', 'Add a <code>remove</code> case to the reducer and a button.'],
      code: `import { Component, Signal, computed, signal } from '@angular/core';

type Action = { type: string; [k: string]: any };
interface Todo { id: number; text: string; done: boolean }
interface State { todos: Todo[]; onlyOpen: boolean }

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'add': return { ...s, todos: [...s.todos, { id: a.id, text: a.text, done: false }] };
    case 'toggle': return { ...s, todos: s.todos.map(t => (t.id === a.id ? { ...t, done: !t.done } : t)) };
    case 'onlyOpen': return { ...s, onlyOpen: a.value };
    default: return s;
  }
}

function createStore<S>(red: (s: S, a: Action) => S, initial: S) {
  const state = signal(initial);
  const log = signal<string[]>([]);
  const past: S[] = [];
  return {
    state: state.asReadonly(), log: log.asReadonly(),
    select: <R>(fn: (s: S) => R): Signal<R> => computed(() => fn(state())),
    dispatch(a: Action) { past.push(state()); state.set(red(state(), a)); log.update(l => [...l, a.type]); },
    undo() { const p = past.pop(); if (p) state.set(p); },
  };
}

@Component({
  selector: 'app-root',
  template: \`
    <input #t placeholder="todo" /> <button (click)="add(t.value); t.value = ''">add</button>
    <button (click)="store.dispatch({ type: 'onlyOpen', value: !onlyOpen() })">only open: {{ onlyOpen() }}</button>
    <button (click)="store.undo()">undo</button>
    <ul>@for (t of visible(); track t.id) {
      <li (click)="store.dispatch({ type: 'toggle', id: t.id })">{{ t.done ? '[x]' : '[ ]' }} {{ t.text }}</li>
    }</ul>
    <p>open: {{ openCount() }} | actions: {{ store.log().join(' > ') }}</p>
  \`,
})
export class App {
  store = createStore(reducer, { todos: [], onlyOpen: false } as State);
  private nextId = 1;
  onlyOpen = this.store.select(s => s.onlyOpen);
  visible = this.store.select(s => (s.onlyOpen ? s.todos.filter(t => !t.done) : s.todos));
  openCount = this.store.select(s => { console.log('selector ran'); return s.todos.filter(t => !t.done).length; });
  add(text: string) { if (text) this.store.dispatch({ type: 'add', id: this.nextId++, text }); }
}` },
    { title: 'Mini signal store (withState / withComputed / withMethods)', desc: 'A small function that mimics how SignalStore composes: each state key becomes a signal, a <code>withComputed</code> step adds derived values, a <code>withMethods</code> step adds methods that change state only through <code>patch</code>. The real <code>@ngrx/signals</code> does the same with more features.',
      try: ['Add a <code>count</code> computed (visible length) and show it.', 'Add a method <code>clear()</code> that resets the query.', 'Try calling <code>store.items.set(...)</code>: slices are read-only computeds.'],
      code: `import { Component, Signal, computed, signal } from '@angular/core';

type Slices<S> = { [K in keyof S]: Signal<S[K]> };

function miniSignalStore<S extends object, C extends object, M extends object>(
  initial: S,
  withComputed: (s: Slices<S>) => C,
  withMethods: (s: Slices<S> & C, patch: (p: Partial<S>) => void) => M,
) {
  const state = signal(initial);
  const patch = (p: Partial<S>) => state.update(s => ({ ...s, ...p }));   // the only writer
  const slices = {} as Slices<S>;
  for (const k of Object.keys(initial) as (keyof S)[]) slices[k] = computed(() => state()[k]);
  const base = { ...slices, ...withComputed(slices) } as Slices<S> & C;
  return { ...base, ...withMethods(base, patch) };
}

const ProductStore = miniSignalStore(
  { query: '', selected: null as string | null, items: ['Tea', 'Coffee', 'Teapot', 'Mug'] },
  s => ({ visible: computed(() => s.items().filter(i => i.toLowerCase().includes(s.query().toLowerCase()))) }),
  (s, patch) => ({
    setQuery: (q: string) => patch({ query: q, selected: null }),
    select: (item: string) => patch({ selected: item }),
  }),
);

@Component({
  selector: 'app-root',
  template: \`
    <input placeholder="filter" (input)="store.setQuery($any($event.target).value)" />
    @for (i of store.visible(); track i) { <button (click)="store.select(i)">{{ i }}</button> }
    <p>query="{{ store.query() }}" selected={{ store.selected() ?? 'none' }}</p>
  \`,
})
export class App {
  store = ProductStore;
}` },
    { title: 'Mini effects: actions$, reducer first, effect second', desc: 'The NgRx order of operations: <code>dispatch</code> runs the reducer, <b>then</b> pushes the action into <code>actions$</code>. An effect pipeline filters <code>load</code>, calls a fake API with <code>exhaustMap</code> and dispatches <code>loadSuccess</code> or <code>loadFailure</code>. Tick the box to make the API fail.',
      try: ['Click Load twice quickly: <code>exhaustMap</code> ignores the second.', 'Replace <code>exhaustMap</code> with <code>switchMap</code> and compare.', 'Move <code>catchError</code> to the outer pipe and see why the effect stops after the first failure.'],
      code: `import { Component, computed, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, of, timer } from 'rxjs';
import { catchError, exhaustMap, filter, map } from 'rxjs/operators';

type Action = { type: string; items?: string[] };
interface State { items: string[]; status: 'idle' | 'loading' | 'ok' | 'error' }

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'load': return { ...s, status: 'loading' };
    case 'loadSuccess': return { items: a.items ?? [], status: 'ok' };
    case 'loadFailure': return { ...s, status: 'error' };
    default: return s;
  }
}

@Component({
  selector: 'app-root',
  template: \`
    <label><input type="checkbox" (change)="failNext.set($any($event.target).checked)" /> make the API fail</label>
    <button (click)="dispatch({ type: 'load' })">Load</button>
    <p>status: {{ state().status }} | items: {{ state().items.join(', ') || 'none' }}</p>
    <p>actions: {{ trail().join(' > ') }}</p>
  \`,
})
export class App {
  private actions$ = new Subject<Action>();
  state = signal<State>({ items: [], status: 'idle' });
  trail = signal<string[]>([]);
  failNext = signal(false);

  constructor() {
    // an "effect": listen for load, call the API, map to a result action
    this.actions$.pipe(
      filter(a => a.type === 'load'),
      exhaustMap(() => timer(700).pipe(
        map(() => { if (this.failNext()) throw new Error('500'); return ['Tea', 'Coffee']; }),
        map((items): Action => ({ type: 'loadSuccess', items })),
        catchError(() => of<Action>({ type: 'loadFailure' })),
      )),
      takeUntilDestroyed(),
    ).subscribe(a => this.dispatch(a));
  }

  dispatch(a: Action) {
    this.state.update(s => reducer(s, a));            // 1. reducers first
    this.trail.update(t => [...t, a.type]);
    this.actions$.next(a);                            // 2. then effects see the action
  }
}` },
  ],

  options: {
    intro: 'The realistic ways to manage state in a modern Angular app. Ratings are general guidance, not benchmarks; verify current versions and support on each project site.',
    cols: ['', 'Plain signal services', 'NgRx SignalStore', 'NgRx Store (+Effects)', 'NGXS', 'Elf', 'TanStack Query'],
    rows: [
      ['Mental model', 'Signals + methods', 'Composed signal store', 'Redux: actions, reducers, effects', 'Actions handled in state classes', 'Observable store + features', 'Server-state cache'],
      ['Boilerplate', 'Lowest', 'Low', 'Highest', 'Medium', 'Low-medium', 'Low'],
      ['Learning curve', 'Low', 'Low-medium', 'High (RxJS + Redux concepts)', 'Medium', 'Medium', 'Low-medium'],
      ['Devtools / time travel', 'Angular DevTools (signals)', 'Add-ons; check current support', 'Excellent (Redux DevTools)', 'Plugin', 'Plugin', 'Own devtools'],
      ['Team size fit', '1-6', '3-20', '10+ (strict conventions)', '3-15', '1-8', 'Any'],
      ['App size fit', 'Small-medium', 'Medium-large', 'Large', 'Medium-large', 'Small-medium', 'Any with server data'],
      ['Server data', 'Pair with resource', 'Pair with resource/Query', 'Effects, or pair with Query', 'Action handlers', 'Manual or plugin', 'Its whole purpose'],
      ['Testing', 'Plain class tests', 'Plain class tests', 'Pure reducers, effect marbles', 'State class tests', 'Plain tests', 'Test with a QueryClient'],
      ['Signals integration', 'Native', 'Native', '<code>selectSignal</code>', '<code>selectSignal</code>', 'Via <code>toSignal</code>', 'Native signals'],
      ['Main risk', 'Inconsistent conventions', 'Newer features still evolving', 'Over-engineering', 'Smaller community', 'Smaller community', 'Not for client-only state'],
    ],
    best: [
      { name: 'Plain signal services', when: 'Default for small and medium apps and for most features. Start here.' },
      { name: 'NgRx SignalStore', when: 'You want a shared convention and less boilerplate than Store, with signals, entities and rxMethod.' },
      { name: 'NgRx Store + Effects', when: 'Large team, many cross-feature interactions, strict flow, audit/time-travel, existing NgRx investment.' },
      { name: 'NGXS', when: 'You already have it, or the team strongly prefers class/decorator style.' },
      { name: 'Elf', when: 'You like observable stores and entity helpers with minimal framework weight.' },
      { name: 'TanStack Query', when: 'Lots of server data needing caching, background refetch and mutation helpers. Combine with signal state.' },
    ],
  },
  decide: {
    title: 'Which state approach?', start: 'q1',
    nodes: {
      q1: { q: 'Is most of your "state" data fetched from a server?', a: [['Yes', 'q1b'], ['No, mostly client/UI state', 'q2']] },
      q1b: { q: 'Do many components share the same server data, needing cache, refetch and mutation helpers?', a: [['Yes', 'rQuery'], ['No, per-component fetches', 'rRes']] },
      q2: { q: 'Small app or a few simple stores?', a: [['Yes', 'rService'], ['No', 'q3']] },
      q3: { q: 'Big team, strict architecture, audit trail or time travel, many cross-feature reactions?', a: [['Yes', 'rStore'], ['No', 'q4']] },
      q4: { q: 'Do you already have NGXS or Elf in the codebase?', a: [['Yes', 'rKeep'], ['No', 'rSignalStore']] },
      rQuery: { r: 'TanStack Query (plus signals for client state)', why: 'Shared cache, dedupe, staleness and mutations. Check the current Angular adapter name/status.' },
      rRes: { r: 'httpResource / resource', why: 'Built in, signal based, enough when data is per component.' },
      rService: { r: 'Signal facade services', why: 'Smallest, easiest, no dependency. See the previous chapter.' },
      rStore: { r: 'NgRx Store + Effects (with SignalStore for local state)', why: 'Actions as a shared language, devtools, enforced structure.' },
      rKeep: { r: 'Keep what you have', why: 'Migrate only for a concrete pain; hide it behind facades so a later move is cheap.' },
      rSignalStore: { r: 'NgRx SignalStore', why: 'Convention and tooling for signal stores with little boilerplate.' },
    },
  },

  cost: {
    intro: 'Rough, illustrative <b>boilerplate lines</b> (actions, reducers, selectors, effects, store classes) to write and maintain across your features. Adjust the lines-per-concept to match your own code; the point is the relative shape, not the numbers.',
    measure: { suffix: ' lines', per: ' of state code (estimate)', unit: 'lines' },
    note: 'These are rule-of-thumb estimates, not measurements. Count a real feature in your repo to calibrate.',
    inputs: [
      { id: 'features', label: 'Features with their own state', min: 1, max: 60, val: 8, unit: '' },
      { id: 'ops', label: 'State operations per feature (add, remove, load, ...)', min: 1, max: 30, val: 6, unit: '' },
    ],
    plans: [
      { name: 'Signal facade service', note: 'one class per feature', items: [
        { label: 'Store class + signals', unit: 'lines', price: 1, qty: v => v.features * 18 },
        { label: 'Methods', unit: 'lines', price: 1, qty: v => v.features * v.ops * 4 } ] },
      { name: 'NgRx SignalStore', note: 'withState/withComputed/withMethods', items: [
        { label: 'Store definition', unit: 'lines', price: 1, qty: v => v.features * 14 },
        { label: 'Methods', unit: 'lines', price: 1, qty: v => v.features * v.ops * 3.5 } ] },
      { name: 'NGXS', note: 'state class + action classes', items: [
        { label: 'State class and selectors', unit: 'lines', price: 1, qty: v => v.features * 20 },
        { label: 'Action class + handler', unit: 'lines', price: 1, qty: v => v.features * v.ops * 6 } ] },
      { name: 'NgRx Store + Effects', note: 'actions, reducer cases, selectors, effects', noBest: true, items: [
        { label: 'Feature setup (state, selectors, provide)', unit: 'lines', price: 1, qty: v => v.features * 30 },
        { label: 'Per operation (action, reducer case, effect)', unit: 'lines', price: 1, qty: v => v.features * v.ops * 11 } ] },
    ],
    tips: [
      'More lines are not automatically worse: they buy explicit flow, tooling and consistency, which matter more as the team grows.',
      'A query/resource layer for server data usually removes the loading-flag and fetch code, which is often half of a store.',
      'Bundle size matters too: check your own build report; NgRx Store with Effects adds noticeably more to a bundle than signal services, SignalStore is much lighter. Measure rather than trust any number.',
    ],
  },

  build: {
    intro: 'Build the same cart three ways in one project, so you can compare: a signal service, an NgRx SignalStore and an NgRx Store feature. Components depend on a small facade, so you can swap the engine.',
    arch: '<code>CartFacade</code> interface (<code>count</code>, <code>lines</code>, <code>add</code>) implemented by a signal service. Then replaced by a <code>SignalStore</code>, and finally by an NgRx Store feature with effects, with components unchanged.',
    steps: [
      { t: 'Create the project and add NgRx', shell: 'ng new state-compare --style=css --ssr=false\ncd state-compare\nng add @ngrx/store\nng add @ngrx/effects\nng add @ngrx/signals\nng add @ngrx/store-devtools', d: '<code>ng add</code> installs the packages and wires <code>provideStore()</code>, <code>provideEffects()</code> into <code>app.config.ts</code>. Check the generated files.' },
      { t: 'The facade contract', d: 'Components inject the abstraction. The engine behind it can change.',
        code: `// src/app/cart/cart-facade.ts
import { Signal } from '@angular/core';

export interface Line { id: number; name: string; price: number; qty: number }

export abstract class CartFacade {
  abstract readonly lines: Signal<Line[]>;
  abstract readonly count: Signal<number>;
  abstract add(p: { id: number; name: string; price: number }): void;
}` },
      { t: 'Engine 1: signal service', code: `// src/app/cart/cart-signals.ts
import { Injectable, computed, signal } from '@angular/core';
import { CartFacade, Line } from './cart-facade';

@Injectable({ providedIn: 'root' })
export class CartSignals extends CartFacade {
  private readonly _lines = signal<Line[]>([]);
  readonly lines = this._lines.asReadonly();
  readonly count = computed(() => this._lines().reduce((n, l) => n + l.qty, 0));
  add(p: { id: number; name: string; price: number }) {
    this._lines.update(ls => ls.some(l => l.id === p.id)
      ? ls.map(l => (l.id === p.id ? { ...l, qty: l.qty + 1 } : l)) : [...ls, { ...p, qty: 1 }]);
  }
}` },
      { t: 'Engine 2: SignalStore', code: `// src/app/cart/cart-signal-store.ts
import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { Line } from './cart-facade';

export const CartSignalStore = signalStore(
  { providedIn: 'root' },
  withState({ lines: [] as Line[] }),
  withComputed(({ lines }) => ({ count: computed(() => lines().reduce((n, l) => n + l.qty, 0)) })),
  withMethods(store => ({
    add(p: { id: number; name: string; price: number }) {
      patchState(store, s => ({
        lines: s.lines.some(l => l.id === p.id)
          ? s.lines.map(l => (l.id === p.id ? { ...l, qty: l.qty + 1 } : l)) : [...s.lines, { ...p, qty: 1 }],
      }));
    },
  })),
);` },
      { t: 'Engine 3: NgRx Store feature + facade', d: 'Actions, reducer, selectors via <code>createFeature</code>; the facade adapts them to signals.',
        code: `// src/app/cart/cart-store.ts
import { Injectable, inject } from '@angular/core';
import { Store, createActionGroup, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { CartFacade, Line } from './cart-facade';

export const CartActions = createActionGroup({
  source: 'Cart',
  events: { 'Add Item': props<{ product: { id: number; name: string; price: number } }>() },
});

export const cartFeature = createFeature({
  name: 'cart',
  reducer: createReducer(
    { lines: [] as Line[] },
    on(CartActions.addItem, (s, { product }) => ({
      lines: s.lines.some(l => l.id === product.id)
        ? s.lines.map(l => (l.id === product.id ? { ...l, qty: l.qty + 1 } : l)) : [...s.lines, { ...product, qty: 1 }],
    })),
  ),
  extraSelectors: ({ selectLines }) => ({
    selectCount: createSelector(selectLines, ls => ls.reduce((n, l) => n + l.qty, 0)),
  }),
});

@Injectable({ providedIn: 'root' })
export class CartViaStore extends CartFacade {
  private store = inject(Store);
  readonly lines = this.store.selectSignal(cartFeature.selectLines);
  readonly count = this.store.selectSignal(cartFeature.selectCount);
  add(p: { id: number; name: string; price: number }) { this.store.dispatch(CartActions.addItem({ product: p })); }
}

// app.config.ts: provideStore(), provideState(cartFeature), provideStoreDevtools({ maxAge: 25 })
//   and { provide: CartFacade, useExisting: CartViaStore }   // pick the engine here` },
      { t: 'Test the reducer and the facade', test: `// src/app/cart/cart-store.spec.ts
import { cartFeature, CartActions } from './cart-store';

it('reducer merges duplicate lines (pure function, no TestBed)', () => {
  const p = { id: 1, name: 'Tea', price: 100 };
  let s = cartFeature.reducer(undefined, { type: '@@init' } as any);
  s = cartFeature.reducer(s, CartActions.addItem({ product: p }));
  s = cartFeature.reducer(s, CartActions.addItem({ product: p }));
  expect(s.lines[0].qty).toBe(2);
});` },
    ],
    verify: [
      'All three engines give the same count in the badge component, with no component changes.',
      'Redux DevTools (browser extension) lists <code>[Cart] Add Item</code> actions and lets you step back in time for the Store engine.',
      'The reducer test runs without TestBed.',
    ],
  },

  pitfalls: [
    { t: 'Adopting NgRx Store for a small app', symptom: 'Hundreds of lines of actions/reducers for a to-do list; slow feature delivery.', cause: 'Pattern is heavier than the problem.', fix: 'Start with signal services or SignalStore; adopt Store when the pain is real.' },
    { t: 'Server data copied into the store by hand', symptom: 'Loading flags, stale lists, duplicated fetch logic everywhere.', cause: 'Using client state tools for a cache problem.', fix: 'Use resource/httpResource or a query library for server data.' },
    { t: 'Mutating state in a reducer', symptom: 'Selectors and views do not update; runtime immutability check errors.', cause: 'In-place changes keep the same reference.', fix: 'Return new objects/arrays; enable NgRx runtime checks in development.' },
    { t: 'Effect stops after the first error', symptom: 'After one failed request the Load button does nothing.', cause: 'Error caught on the outer stream completes it.', fix: 'Put <code>catchError</code> inside the inner (flattening) pipe and return a failure action.' },
    { t: 'Wrong flattening operator', symptom: 'Duplicate saves, race conditions or cancelled requests.', cause: '<code>mergeMap</code>/<code>switchMap</code> chosen by habit.', fix: 'switchMap for latest-wins reads, exhaustMap for ignore-while-busy, concatMap for ordered writes.' },
    { t: 'God store', symptom: 'One huge feature everyone touches; merge conflicts and slow selectors.', cause: 'No feature boundaries.', fix: 'Feature slices/stores with clear ownership; selectors compose across them.' },
    { t: 'Non-serialisable values in state', symptom: 'Devtools and persistence break; runtime check warnings.', cause: 'Putting class instances, Dates, functions or observables in state.', fix: 'Store plain data (ISO strings, ids); keep objects in services.' },
    { t: 'Version drift between NgRx and Angular', symptom: 'Peer-dependency errors on <code>ng update</code>.', cause: 'NgRx packages follow Angular\'s major versions.', fix: 'Update <code>@ngrx/*</code> packages together with Angular, using <code>ng update @ngrx/store</code>.' },
    { t: 'Depending on a library API directly in components', symptom: 'Changing engine means editing every component.', cause: 'No facade.', fix: 'Expose a small facade (signals + methods) in front of the engine.' },
  ],
  checklist: [
    'The pain that justifies a state library is written down; the baseline (signal services) was tried.',
    'Server data is handled by a resource/query layer, not hand-managed in stores.',
    'Reducers are pure; state is plain, serialisable and immutable.',
    'Effects catch errors inside the inner pipe and use the right flattening operator.',
    'Selectors (or computed) do all deriving; components do not recompute.',
    'Stores are per feature with clear ownership; no god store.',
    'Components depend on a facade or signals, not on library internals everywhere.',
    'Devtools are enabled in development; production uses <code>logOnly</code>/off as appropriate.',
    '<code>@ngrx/*</code> versions are upgraded together with Angular.',
  ],
  quiz: [
    { q: 'In NgRx Store, what runs first when an action is dispatched?', a: ['Effects', 'Reducers', 'Selectors only', 'The HTTP service'], c: 1, why: 'Reducers update state first; then the action is delivered to effects, so effects see updated state.' },
    { q: 'Why must a reducer be a pure function?', a: ['For speed only', 'So state changes are predictable, testable and replayable', 'Because TypeScript requires it', 'To avoid decorators'], c: 1, why: 'Same inputs give same output with no side effects, which enables time travel, testing and change detection by reference.' },
    { q: 'What does <code>patchState</code> do in SignalStore?', a: ['Mutates state in place', 'Shallow-merges new values into the store state', 'Creates a new store', 'Dispatches an action'], c: 1, why: 'It is the single writer; nested objects must be spread yourself.' },
    { q: 'Which tool is purpose-built for server-state caching, staleness and refetching?', a: ['NGXS', 'TanStack Query', 'Reducer', 'Elf entities'], c: 1, why: 'A query library models server data as a cache with fresh/stale, dedupe, invalidation.' },
    { q: 'An effect uses <code>exhaustMap</code>. What happens if the action fires again while the first request is running?', a: ['Both run', 'The first is cancelled', 'The second is ignored', 'They are queued'], c: 2, why: 'exhaustMap ignores new emissions until the inner observable completes. switchMap cancels, concatMap queues, mergeMap runs in parallel.' },
    { q: 'Best default for a small or medium app today?', a: ['NgRx Store with Effects', 'Signal facade services (plus resource for server data)', 'Global variables', 'NGXS'], c: 1, why: 'Least code, native reactivity, easy tests. Add libraries when a specific pain appears.' },
    { q: 'Why catch errors <b>inside</b> the flattening operator in an effect?', a: ['It looks neater', 'An error on the outer stream completes it and the effect stops handling actions', 'catchError is faster there', 'NgRx requires it for typing only'], c: 1, why: 'An uncaught error terminates the effect\'s observable; catching inside keeps the outer stream alive.' },
    { q: 'How can you keep components independent of the state engine?', a: ['Use any in types', 'Expose a facade: signals and methods', 'Put state in the template', 'Use only NgRx Store'], c: 1, why: 'A small facade lets you swap a service, SignalStore or Store later without touching components.' },
  ],
});
