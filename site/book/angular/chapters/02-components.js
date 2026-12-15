// Part 2 — Components & templates
BOOK.add({
  id: 'components', part: 2, order: 1, icon: '🧩', minutes: 40,
  title: 'Components in depth',
  tagline: 'What @Component really configures, how an instance, its host element and its view get created, and how to split smart from presentational pieces.',
  summary: 'A <b>component</b> is a class plus a template plus metadata. Angular compiles it into a <b>definition</b> (<code>ɵcmp</code>) that knows how to create the host element, build the class instance with dependency injection, and create and update a <b>view</b>. Understanding those three objects (host, instance, view) explains inputs, change detection, DI scoping and styling.',
  analogy: 'A component is like a <b>shop counter</b>. The <b>host element</b> is the counter itself in the shop floor plan (<code>&lt;app-card&gt;</code>), the <b>instance</b> is the clerk who knows the data and the rules, and the <b>view</b> is the display case the clerk keeps tidy. The parent decides <i>where</i> the counter stands and what stock it hands over (inputs); the clerk calls out when something happens (outputs).',
  points: [
    'Every component = <b>class + template + metadata</b>. The metadata lives in <code>@Component({...})</code>; the compiler turns it into a static <code>ɵcmp</code> definition on the class.',
    'In modern Angular components are <b>standalone</b> by default: they list what their template uses in <code>imports</code>. <code>standalone: true</code> is no longer written.',
    'A component has <b>three runtime parts</b>: the host DOM element, the class instance, and the view (a per-instance <code>LView</code> built from a shared <code>TView</code>).',
    'Selectors can match an <b>element</b> (<code>app-card</code>), an <b>attribute</b> (<code>[appCard]</code>), a <b>class</b> or a <b>combination</b>; for components prefer an element selector with an app prefix.',
    '<code>changeDetection: ChangeDetectionStrategy.OnPush</code> is the recommended default: the view is checked only when an input signal changes, an event fires, a signal read in the template changes, or you mark it dirty.',
    '<code>host: { ... }</code> in the metadata replaces <code>@HostBinding</code>/<code>@HostListener</code> and is the recommended way to set classes, attributes and listeners on the host element.',
    '<b>Smart (container)</b> components own data and talk to services; <b>presentational</b> components get inputs, emit outputs and know nothing about services. This split keeps UI easy to test and reuse.',
  ],
  read: [
    { h: 'Anatomy of @Component', p: `
      <p>This is a complete, modern component. Every metadata field is optional except <code>template</code>/<code>templateUrl</code> (and even a selector is optional if the component is only rendered by the router or <code>createComponent</code>).</p>
      <pre><code>import { Component, ChangeDetectionStrategy, ViewEncapsulation, input, output } from '@angular/core';
import { CurrencyPipe } from '@angular/common';

@Component({
  selector: 'app-product-card',            // how a parent template names it
  imports: [CurrencyPipe],                 // everything the TEMPLATE uses
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.Emulated,   // the default
  host: { class: 'card', '[class.sale]': 'onSale()', '(click)': 'select.emit(sku())' },
  template: \`
    &lt;h3&gt;{{ name() }}&lt;/h3&gt;
    &lt;p&gt;{{ price() | currency }}&lt;/p&gt;
  \`,
  styles: \`:host { display: block; } h3 { margin: 0; }\`,
  providers: [],                           // services scoped to THIS component instance
})
export class ProductCard {
  sku = input.required&lt;string&gt;();
  name = input.required&lt;string&gt;();
  price = input(0);
  onSale = input(false);
  select = output&lt;string&gt;();
}</code></pre>
      <table><tr><th>Field</th><th>What it does</th></tr>
      <tr><td><code>selector</code></td><td>CSS selector the compiler matches in other templates. Element, <code>[attr]</code>, <code>.class</code>, <code>:not(...)</code>, or a comma list.</td></tr>
      <tr><td><code>template</code> / <code>templateUrl</code></td><td>Inline HTML or a file. Both are compiled ahead of time by the CLI.</td></tr>
      <tr><td><code>styles</code> / <code>styleUrl</code></td><td>CSS scoped by <code>encapsulation</code>. <code>styleUrl</code> (singular) is the modern single-file form.</td></tr>
      <tr><td><code>imports</code></td><td>Other standalone components, directives, pipes (and NgModules) that the template may use. Not in <code>imports</code> = unknown element error.</td></tr>
      <tr><td><code>host</code></td><td>Bindings and listeners on the host element itself (see below).</td></tr>
      <tr><td><code>changeDetection</code></td><td><code>Default</code> or <code>OnPush</code>. See the Change detection chapter.</td></tr>
      <tr><td><code>encapsulation</code></td><td><code>Emulated</code> (default), <code>None</code>, <code>ShadowDom</code>. Recent versions also list an experimental isolated shadow-DOM mode; treat it as experimental.</td></tr>
      <tr><td><code>providers</code> / <code>viewProviders</code></td><td>Instance-scoped DI. <code>viewProviders</code> are hidden from projected content.</td></tr>
      <tr><td><code>hostDirectives</code></td><td>Directives applied to the host element as part of this component (see Directives chapter).</td></tr></table>` },
    { h: 'How it works inside: host, instance, view', p: `
      <p>The AOT compiler (or the JIT compiler in the playground) turns a component class into a static definition, <code>ɵcmp</code>, created with <code>ɵɵdefineComponent</code>. It holds: the selector, input/output maps, a <b>factory</b> that calls <code>new MyComponent()</code> with injected dependencies, the compiled <b>template function</b>, the number of binding slots, and the styles.</p>
      <p>When a parent template contains <code>&lt;app-product-card /&gt;</code>, running that template's <b>creation pass</b> does this, in order:</p>
      <ol>
        <li><b>Create the host element</b> (<code>document.createElement('app-product-card')</code>) with <code>ɵɵelementStart</code>. Matching selectors found at compile time tell Angular which directives live on this element.</li>
        <li><b>Instantiate the class</b> by calling the factory. <code>inject()</code> calls inside the constructor and field initialisers resolve through the <b>node injector</b> of this element, then parents, then the environment injector.</li>
        <li><b>Create the view</b>: a new <code>LView</code> (an array holding all per-instance state: DOM nodes, binding values, child views) built from the component's shared <code>TView</code> (static data created once per component class: instruction opcodes, directive defs, binding slot counts).</li>
        <li>Run the component template's own <b>creation pass</b> (create child elements, text nodes, listeners).</li>
        <li>Later <b>update passes</b> (change detection) run the template again in update mode: each binding instruction compares its new value to the stored one and writes to the DOM only if different.</li>
      </ol>
      <p>Nothing is a virtual DOM: Angular has a <b>static template</b>, and only <i>bindings</i> are tracked per instance. This is why a component with ten bindings costs ten comparisons per check, regardless of how many static nodes it contains.</p>
      <p class="note">Inputs are set <b>after</b> the constructor. Do not read <code>input()</code> signals in the constructor body expecting values; read them inside <code>computed</code>/<code>effect</code>, or in <code>ngOnInit</code>.</p>` },
    { h: 'The component tree and how data flows', p: `
      <p>Components form a tree that mirrors the template nesting. Two directions, two mechanisms:</p>
      <ul>
        <li><b>Down: inputs.</b> The parent binds <code>[name]="p.name"</code>. With signal inputs the child reads <code>name()</code>; it is a read-only signal the parent writes.</li>
        <li><b>Up: outputs.</b> The child calls <code>select.emit(value)</code>; the parent handles <code>(select)="onSelect($event)"</code>. Outputs are <i>not</i> DOM events; they do not bubble.</li>
        <li><b>Both ways: <code>model()</code></b> declares an input plus a matching <code>xChange</code> output so the parent can write <code>[(x)]="value"</code>.</li>
      </ul>
      <pre><code>// child
export class QtyStepper {
  qty = model(1);              // parent: &lt;app-qty-stepper [(qty)]="line.qty" /&gt;
  inc() { this.qty.update(q =&gt; q + 1); }
}</code></pre>
      <p>Deeper sharing (cousins, whole pages) goes through <b>services</b> with signals, not through long input chains. Content that wraps other content uses <b>projection</b> (next chapters).</p>` },
    { h: 'Host element: host metadata vs @HostBinding', p: `
      <p>The element that carries your selector is the <b>host</b>. It belongs to the parent's template, but your class may style it, set attributes on it and listen to it. The recommended way is the <code>host</code> metadata object:</p>
      <pre><code>@Component({
  selector: 'app-badge',
  host: {
    role: 'status',                         // static attribute
    class: 'badge',                         // static class
    '[class.urgent]': 'urgent()',           // class binding
    '[attr.aria-label]': 'label()',         // attribute binding
    '[style.opacity]': 'dim() ? 0.5 : 1',   // style binding
    '(keydown.escape)': 'dismiss()',        // listener (with key filter)
  },
  template: \`{{ label() }}\`,
})
export class Badge { /* inputs... */ }</code></pre>
      <p><code>@HostBinding('class.urgent')</code> and <code>@HostListener('click')</code> still work and compile to the same instructions. The style guide now prefers <code>host</code> because it is checked by the template type-checker, sits next to the other metadata, and does not need decorators on class members. The <code>ng update</code> migrations and angular-eslint rule <code>prefer-host-metadata-property</code> (check your version) can convert them.</p>` },
    { h: 'Smart vs presentational components', p: `
      <p>This is a design habit, not a framework feature.</p>
      <table><tr><th></th><th>Smart (container / page)</th><th>Presentational (UI / dumb)</th></tr>
      <tr><td>Knows about</td><td>Services, router, state, HTTP</td><td>Only its inputs and outputs</td></tr>
      <tr><td>Data in</td><td><code>inject(Service)</code>, route data</td><td><code>input()</code></td></tr>
      <tr><td>Events out</td><td>Calls service methods</td><td><code>output()</code></td></tr>
      <tr><td>Reuse</td><td>Low (one page)</td><td>High (design system)</td></tr>
      <tr><td>Testing</td><td>Provide fake services</td><td>Set inputs, click, assert emit</td></tr>
      <tr><td>Change detection</td><td>OnPush + signals</td><td>OnPush</td></tr></table>
      <p>Do not over-apply it. A tiny component used once does not need a container above it. Split when the presentational part is reused, is awkward to test, or the file passes about 200 lines.</p>` },
    { h: 'Composition approaches compared', p: `
      <p>There are four ways for one component to use another. Choosing well avoids "prop drilling" and "config-object components with 30 inputs".</p>
      <table><tr><th>Approach</th><th>How</th><th>Use when</th></tr>
      <tr><td>Inputs / outputs</td><td><code>&lt;app-card [item]="x" (pick)="..."&gt;</code></td><td>Data and events between parent and child. Default.</td></tr>
      <tr><td>Content projection</td><td><code>&lt;app-card&gt;&lt;h3 title&gt;...&lt;/h3&gt;&lt;/app-card&gt;</code></td><td>The parent supplies <i>markup</i> (layout shells, cards, dialogs).</td></tr>
      <tr><td>Template inputs</td><td>Pass an <code>&lt;ng-template&gt;</code> and render it with <code>ngTemplateOutlet</code></td><td>The child owns repetition but the parent owns the look of each item (custom row, custom option).</td></tr>
      <tr><td>Injected service / DI</td><td><code>inject(CartStore)</code></td><td>Distant components need the same state; avoids drilling.</td></tr>
      <tr><td>Dynamic creation</td><td><code>createComponent</code>, <code>NgComponentOutlet</code>, router outlet</td><td>The component type is only known at runtime (widgets, routes, dialogs).</td></tr></table>` },
    { h: 'File layout and naming (style guide)', p: `
      <p>The current official style guide recommends <b>feature folders</b> and short, suffix-free names for new code (newer CLI versions also stopped adding <code>.component</code> to generated file names; check your version):</p>
      <pre><code>src/app/
  app.ts                 app.config.ts      app.routes.ts
  catalog/
    catalog-page.ts      catalog-page.html   catalog-page.css      catalog-page.spec.ts
    product-card.ts      product-card.html   product-card.css
    catalog-store.ts     (service with signals)
    product.ts           (interface / model)</code></pre>
      <ul>
        <li>One concept per file; file name = class name in kebab-case.</li>
        <li>Selector prefix <code>app-</code> (or a library prefix); element selector for components, attribute selector for directives.</li>
        <li>Keep a component under about 200 lines; extract helpers/services before extracting components.</li>
        <li>Template/CSS in separate files once past roughly 5 lines; inline for tiny ones.</li>
        <li>Group by feature (catalog, cart, account), not by type (all components in one folder).</li>
      </ul>` },
    { h: 'Encapsulation: how component CSS is scoped', p: `
      <p>With <code>Emulated</code> (default), the compiler adds a unique attribute to every element of the component, <code>_ngcontent-abc-c12</code>, and rewrites selectors to <code>h3[_ngcontent-abc-c12]</code>. The host gets <code>_nghost-abc-c12</code>, which <code>:host</code> targets. Parent styles do <b>not</b> reach into the child's view, and child styles do not leak out. <code>None</code> turns scoping off (styles become global). <code>ShadowDom</code> uses a real shadow root, giving true isolation and no global CSS inheritance except custom properties.</p>
      <p>To theme children from outside use <b>CSS custom properties</b> (they inherit through any boundary), not <code>::ng-deep</code> (deprecated, kept for compatibility).</p>` },
  ],
  terms: [
    ['Component', 'A directive with a template. Class + metadata compiled into a definition (<code>ɵcmp</code>).'],
    ['Standalone', 'A component that declares its own dependencies in <code>imports</code> instead of belonging to an NgModule. The default in modern Angular.'],
    ['Selector', 'CSS selector matched against elements in templates to decide where a component or directive applies.'],
    ['Host element', 'The DOM element a component is attached to, e.g. <code>&lt;app-card&gt;</code>. Owned by the parent template.'],
    ['View', 'The component\'s own DOM and binding state, created from its template. Implemented as an <code>LView</code>.'],
    ['TView', 'The static, shared description of a template (instructions, slot counts, directive defs). One per component class.'],
    ['LView', 'The per-instance array holding DOM nodes, binding values and child views for one component or embedded view.'],
    ['Node injector', 'The DI scope tied to an element in the template; lookups walk up element parents then to the environment injector.'],
    ['Input / output', 'The component\'s public API: values in (<code>input()</code>), events out (<code>output()</code>), both ways (<code>model()</code>).'],
    ['OnPush', 'A change detection strategy that skips a view unless an input signal, event, read signal or explicit mark makes it dirty.'],
    ['Encapsulation', 'How component CSS is scoped: Emulated (attribute rewrite), None, or ShadowDom.'],
    ['Smart / presentational', 'A split between components that own data and services and components that only render inputs and emit outputs.'],
    ['Host metadata', 'The <code>host</code> object of <code>@Component</code> that sets attributes, classes, styles and listeners on the host element.'],
  ],
  links: [
    ['angular.dev: Components', 'https://angular.dev/guide/components'],
    ['angular.dev: Component selectors', 'https://angular.dev/guide/components/selectors'],
    ['angular.dev: Host elements', 'https://angular.dev/guide/components/host-elements'],
    ['angular.dev: Style guide', 'https://angular.dev/style-guide'],
    ['angular.dev: Inputs', 'https://angular.dev/guide/components/inputs'],
    ['angular.dev: Outputs', 'https://angular.dev/guide/components/outputs'],
  ],
  related: ['templates', 'signal-components', 'change-detection', 'di'],

  arch: [
    {
      id: 'create', title: 'Creating one component', vb: [360, 560],
      desc: 'The parent\'s template reaches <code>&lt;app-product-card&gt;</code>. Angular creates the host element, <b>injects</b> the constructor dependencies, builds the instance, creates its view and runs the template. Each dot is one card being created. Use the scenarios to see what breaks.',
      normal: 'Normal: each card flows host → inject → instance → view → template → DOM.',
      labels: { sent: 'cards', done: 'rendered', waiting: 'waiting', retry: 'retries', dlq: 'NG0201', failed: 'dropped' },
      zones: [{ label: 'Angular runtime', x: 8, y: 80, w: 344, h: 400, tone: 'sec' }],
      nodes: [
        { id: 'parent', label: 'Parent view', sub: 'template creation', icon: '📄', x: 180, y: 40, kind: 'source', rate: 1,
          info: { what: 'The parent template function in creation mode meets <code>&lt;app-product-card&gt;</code> and asks the runtime to create it.' } },
        { id: 'host', label: 'Host element', sub: 'createElement', icon: '🏷️', x: 180, y: 120, conc: 4, cap: 6,
          info: { what: 'A real DOM element with the selector\'s tag. Directives matched at compile time are attached to it.', how: ['<code>ɵɵelementStart</code> creates it', 'Static host attributes and classes are applied now'] } },
        { id: 'di', label: 'Inject deps', sub: 'node injector', icon: '💉', x: 180, y: 200, kind: 'sec', conc: 4, cap: 6,
          info: { what: 'The factory runs <code>inject()</code> for every dependency. Lookup: this element\'s injector, parents, then the environment injector.', breaks: ['No provider found: <b>NG0201</b> and the component is not created'], see: 'di' } },
        { id: 'inst', label: 'new Class()', sub: 'instance + fields', icon: '🧱', x: 180, y: 280, conc: 4, cap: 6,
          info: { what: 'Constructor and field initialisers run. Signals, <code>computed</code> and <code>effect</code> are created here. Inputs are not set yet.' } },
        { id: 'view', label: 'Create view', sub: 'LView from TView', icon: '🗂️', x: 180, y: 360, conc: 3, cap: 5,
          info: { what: 'A new LView array is allocated from the shared TView. It will hold DOM nodes and binding values.' } },
        { id: 'tpl', label: 'Template pass', sub: 'create + update', icon: '🖌️', x: 180, y: 440, conc: 2, cap: 3, maxWait: 12,
          info: { what: 'Creation pass builds child elements and listeners; first update pass evaluates bindings and fills text and properties.', breaks: ['A heavy template (many bindings, big loops) makes this the bottleneck'] } },
        { id: 'dom', label: 'DOM', sub: 'on screen', icon: '🖥️', x: 180, y: 520, kind: 'store', w: 110, conc: 10, cap: 30,
          info: { what: 'The result: real DOM nodes attached under the parent.' } },
        { id: 'err', label: 'NG0201', sub: 'no provider', icon: '🛑', x: 295, y: 120, kind: 'dlq', queue: true, qmax: 20, w: 96,
          info: { what: 'Angular throws <code>NG0201: No provider found</code>. The nearest <code>ErrorHandler</code> logs it and the component is missing.', see: 'ref-errors' } },
      ],
      links: [
        { from: 'parent', to: 'host', label: 'creation' },
        { from: 'host', to: 'di', sync: true, label: 'factory' },
        { from: 'di', to: 'inst' },
        { from: 'inst', to: 'view' },
        { from: 'view', to: 'tpl' },
        { from: 'tpl', to: 'dom' },
        { from: 'host', to: 'err', fail: true, label: 'throws' },
      ],
      scenarios: [
        { id: 'many', label: 'List of 4× cards', load: 4, desc: '<b>A big list creates cards 4× faster.</b> The template pass is the narrow part, so work queues up. Fix: fewer bindings per card, <code>@defer</code>, virtual scrolling, or paging.' },
        { id: 'noprov', label: 'Missing provider', down: ['di'], desc: '<b>A required service is not provided.</b> Injection fails, the item goes to the error node: <code>NG0201 No provider found</code>. Fix: <code>providedIn: \'root\'</code> or add it to <code>providers</code>.' },
        { id: 'heavy', label: 'Heavy template', slow: { tpl: 0.2 }, desc: '<b>The template is very expensive.</b> Cards pile up before the template pass. Look for functions called in bindings, big pipes, or huge unvirtualised loops.' },
      ],
    },
    {
      id: 'tree', title: 'Smart parent, presentational child', vb: [360, 560],
      desc: 'A click in the child <code>output</code> travels up to the smart container, which updates a signal in the store. The signal change marks the container view and the OnPush child dirty, so only those re-render.',
      normal: 'Normal: click → output → container → store signal → change detection → DOM.',
      labels: { sent: 'clicks', done: 'updated', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      zones: [{ label: 'Your components', x: 8, y: 80, w: 344, h: 250, tone: 'net' }],
      nodes: [
        { id: 'click', label: 'User click', sub: 'on the card', icon: '🖱️', x: 180, y: 40, kind: 'source', rate: 1,
          info: { what: 'A DOM click listener on the child\'s element.' } },
        { id: 'card', label: 'ProductCard', sub: 'presentational', icon: '🃏', x: 90, y: 130, conc: 4, cap: 8,
          info: { what: 'Calls <code>this.select.emit(sku)</code>. It knows nothing about the store.' } },
        { id: 'page', label: 'CatalogPage', sub: 'smart container', icon: '🧠', x: 270, y: 130, conc: 4, cap: 8,
          info: { what: 'Handles <code>(select)</code> and calls the store. Passes results back down through inputs.' } },
        { id: 'store', label: 'CatalogStore', sub: 'signal state', icon: '📦', x: 270, y: 215, kind: 'store', w: 104, conc: 4, cap: 8,
          info: { what: 'Holds <code>selected = signal(null)</code>. Writing the signal notifies the reactive graph.', see: 'signals' } },
        { id: 'graph', label: 'Reactive graph', sub: 'marks views dirty', icon: '🕸️', x: 180, y: 300, kind: 'sec', conc: 6, cap: 12,
          info: { what: 'Signals read in templates register the view as a consumer; a set marks those views for refresh and schedules change detection.' } },
        { id: 'cd', label: 'Change detect', sub: 'OnPush check', icon: '🔄', x: 180, y: 380, queue: true, qmax: 20, conc: 2, cap: 4,
          info: { what: 'One scheduled pass. Only dirty OnPush views are re-checked; clean subtrees are skipped.', see: 'change-detection' } },
        { id: 'dom', label: 'DOM update', sub: 'binding writes', icon: '🖥️', x: 180, y: 460, kind: 'store', w: 110, conc: 10, cap: 30,
          info: { what: 'Only bindings whose values changed write to the DOM.' } },
      ],
      links: [
        { from: 'click', to: 'card', label: 'DOM event' },
        { from: 'card', to: 'page', label: 'output()' },
        { from: 'page', to: 'store', label: 'set' },
        { from: 'store', to: 'graph', label: 'notify' },
        { from: 'graph', to: 'cd', label: 'schedule' },
        { from: 'cd', to: 'dom' },
      ],
      scenarios: [
        { id: 'burst', label: 'Click storm ×4', load: 4, desc: '<b>Many clicks per second.</b> Signal writes are cheap and change detection <b>coalesces</b> them: several sets before the next tick cost one pass. Watch the CD queue absorb the burst.' },
        { id: 'slowcd', label: 'Heavy page', slow: { cd: 0.2 }, desc: '<b>Change detection is slow</b> (a huge template or non-OnPush tree). The queue grows. Fix: OnPush everywhere, <code>@for</code> with <code>track</code>, move work out of template calls.' },
      ],
    },
  ],

  flows: [
    {
      title: 'From <app-product-card> to pixels', diagram: 'create',
      steps: [
        { t: 'Parent template runs in creation mode', nodes: ['parent'], d: '<p>The first time a parent view is created, its template function runs with the <i>create</i> flag. It reaches the card tag and calls <code>ɵɵelementStart</code> with the tag name and the index of the node.</p>' },
        { t: 'Host element is created', links: ['parent>host'], d: '<p>A real element is made and attached. Angular already knows (from compile-time selector matching) which directive/component definitions apply to it, so there is no runtime selector search.</p>' },
        { t: 'Dependencies are injected', links: ['host>di'], d: '<p>The component\'s factory calls <code>inject()</code> for each dependency. The <b>node injector</b> of this element is searched first, then parent elements up the tree, then the environment injector (root, platform).</p>', warn: 'A missing provider throws NG0201 here, before the constructor body runs.' },
        { t: 'Instance is constructed', links: ['di>inst'], d: '<p>Constructor and field initialisers run. <code>input()</code> and <code>model()</code> are created as empty signal-like functions; the parent has not written values yet.</p>' },
        { t: 'View is allocated', links: ['inst>view'], d: '<p>An <code>LView</code> is created from the component\'s <code>TView</code>. All instances of this component share the TView; each instance has its own LView.</p>' },
        { t: 'Template creation pass', links: ['view>tpl'], d: '<p>Child elements, text nodes and event listeners are created. Child components repeat this whole process recursively.</p>' },
        { t: 'First update pass and DOM', links: ['tpl>dom'], d: '<p>Bindings are evaluated, stored in the LView and written to the DOM. From now on, change detection only re-runs the <i>update</i> part and compares values.</p>', tip: 'Use <code>ng.getComponent($0)</code> in the browser console (dev mode) to inspect the live instance of a selected element.' },
      ],
    },
    {
      title: 'A click flows up, new data flows down', diagram: 'tree',
      steps: [
        { t: 'DOM event', links: ['click>card'], d: '<p>The child template registered a listener with <code>ɵɵlistener</code>. In zoneless apps the listener wrapper also notifies the scheduler that something happened.</p>' },
        { t: 'Child emits an output', links: ['card>page'], d: '<p><code>select.emit(sku)</code> calls the parent\'s <code>(select)</code> handler synchronously. Outputs do not bubble in the DOM.</p>' },
        { t: 'Container updates state', links: ['page>store'], d: '<p>The handler calls the store, which does <code>selected.set(sku)</code>.</p>' },
        { t: 'Signal graph reacts', links: ['store>graph'], d: '<p>Every view whose template read <code>selected()</code> is marked dirty (including the ancestors up to the root so they get traversed).</p>' },
        { t: 'One change detection pass', links: ['graph>cd', 'cd>dom'], d: '<p>The scheduler batches all notifications into a single pass; dirty OnPush views refresh, input signals of children receive new values, and only changed bindings touch the DOM.</p>' },
      ],
    },
  ],

  options: {
    intro: 'The realistic ways to structure components for a feature. The modern default is <b>standalone, OnPush, signal inputs, host metadata</b>.',
    cols: ['', 'Standalone + signals (modern)', 'NgModule declared (legacy)', 'Decorator inputs (@Input)', 'Everything in one big component'],
    rows: [
      ['Declaration', '<code>imports: [...]</code> on the component', '<code>declarations</code> in an NgModule', 'Same as left; API shape differs', 'One class, one huge template'],
      ['Tree-shaking', 'Excellent (explicit imports)', 'Coarser (module granularity)', 'Unaffected', 'Poor'],
      ['Input reading', '<code>name()</code> signal; works with <code>computed</code>/<code>effect</code>', 'Plain field', 'Plain field; <code>ngOnChanges</code> to react', 'n/a'],
      ['Testing', 'Easy: set inputs, query DOM', 'Needs TestBed module setup', 'Same as legacy', 'Hard'],
      ['Lazy loading', '<code>loadComponent</code>, <code>@defer</code>', '<code>loadChildren</code> modules', 'Either', 'None'],
      ['Status', 'Recommended default', 'Legacy you will meet; migrate with <code>ng generate @angular/core:standalone</code>', 'Still supported; migrate with the signal-input schematics', 'Anti-pattern'],
    ],
    best: [
      { name: 'Standalone + signal inputs + OnPush', when: 'All new code. Smallest bundles, clearest data flow, ready for zoneless.' },
      { name: 'NgModule', when: 'Existing apps or libraries you cannot migrate yet. Mixed apps work: standalone components can import modules and vice versa.' },
      { name: '@Input decorators', when: 'Large legacy components mid-migration, or libraries supporting old Angular versions.' },
      { name: 'Smart + presentational split', when: 'A page has reusable parts or logic you want to test without the DOM.' },
    ],
  },
  decide: {
    title: 'How should this UI piece be built?', start: 'q1',
    nodes: {
      q1: { q: 'Will the parent supply <b>markup</b> (a title, an icon, a custom body)?', a: [['Yes', 'rProject'], ['No', 'q2']] },
      q2: { q: 'Does the child repeat something and the parent must style each item?', a: [['Yes', 'rTemplate'], ['No', 'q3']] },
      q3: { q: 'Is the type of component only known at runtime?', a: [['Yes', 'rDynamic'], ['No', 'q4']] },
      q4: { q: 'Does it need services, routing or HTTP?', a: [['Yes', 'rSmart'], ['No', 'rPres']] },
      rProject: { r: 'Content projection (<code>&lt;ng-content&gt;</code>)', why: 'Layout shells, cards and dialogs: the parent decides what goes in the slots.' },
      rTemplate: { r: 'Template input + <code>ngTemplateOutlet</code>', why: 'The child owns the loop and state, the parent owns how a row looks.' },
      rDynamic: { r: 'Router outlet, <code>NgComponentOutlet</code> or <code>createComponent</code>', why: 'Dynamic creation with lazy loading for pages, widgets and dialogs.' },
      rSmart: { r: 'Smart container component', why: 'Inject services, hold state in signals, pass plain data down to presentational children.' },
      rPres: { r: 'Presentational component (inputs and outputs)', why: 'Pure UI: easy to test, reuse and document in Storybook.' },
    },
  },

  cost: {
    intro: 'A <b>change-detection budget</b>: how long one pass takes when many components are checked. OnPush skips clean subtrees, so it matters most in big trees.',
    measure: { suffix: ' ms', per: ' per change detection pass', unit: 'ms' },
    inputs: [
      { id: 'comps', label: 'Components on screen', min: 10, max: 5000, val: 800, log: true, unit: '' },
      { id: 'binds', label: 'Bindings per component', min: 1, max: 40, val: 8, unit: '' },
      { id: 'dirty', label: 'Share of components that really changed', min: 1, max: 100, val: 5, unit: '%' },
    ],
    plans: [
      { name: 'Default strategy, everything checked', note: 'about 0.002 ms per binding comparison, rough', items: [
        { label: 'Binding comparisons', unit: 'ms', price: 0.002, qty: v => v.comps * v.binds },
      ] },
      { name: 'OnPush, only dirty subtrees', note: 'clean components are skipped', items: [
        { label: 'Binding comparisons in dirty views', unit: 'ms', price: 0.002, qty: v => v.comps * v.binds * v.dirty / 100 },
        { label: 'Walking clean parents (about 5% overhead)', unit: 'ms', price: 0.002, qty: v => v.comps * v.binds * 0.05 },
      ] },
    ],
    tips: [
      'Use <b>OnPush</b> in every component; it is the default in new CLI projects in recent versions (check yours) and required for fine-grained zoneless updates.',
      'Never call methods that allocate (filter/map/sort) from templates; use <code>computed()</code>.',
      'Use the Angular DevTools profiler to see which components were checked and why.',
      'Numbers here are rough: measure with DevTools on your real screen.',
    ],
  },

  build: {
    intro: 'Build a small <b>catalog</b> feature with a smart page and a presentational product card, using the Angular CLI.',
    arch: 'Three files: <code>product-card.ts</code> (presentational, OnPush, host metadata), <code>catalog-page.ts</code> (smart, signals, <code>@for</code>), and a store service.',
    steps: [
      { t: 'Create the project', d: 'Standalone, signals and zoneless are the defaults in recent CLI versions. Accept the prompts for your preferences.',
        shell: 'npm install -g @angular/cli\nng new shop --style=css --ssr=false\ncd shop\nng generate component catalog/product-card\nng generate component catalog/catalog-page\nng generate service catalog/catalog-store' },
      { t: 'Presentational card', d: 'Inputs in, one output out. No services.',
        code: `// src/app/catalog/product-card.ts
import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CurrencyPipe } from '@angular/common';

@Component({
  selector: 'app-product-card',
  imports: [CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'card', '[class.selected]': 'selected()', '(click)': 'pick.emit(sku())' },
  template: \`<h3>{{ name() }}</h3><p>{{ price() | currency }}</p>\`,
  styles: \`:host { display: block; padding: 12px; border: 1px solid #ccc; } :host(.selected) { border-color: green; }\`,
})
export class ProductCard {
  sku = input.required<string>();
  name = input.required<string>();
  price = input(0);
  selected = input(false);
  pick = output<string>();
}` },
      { t: 'Store service', d: 'State lives in signals; the page only reads and calls methods.',
        code: `// src/app/catalog/catalog-store.ts
import { Injectable, signal, computed } from '@angular/core';

export interface Product { sku: string; name: string; price: number; }

@Injectable({ providedIn: 'root' })
export class CatalogStore {
  readonly products = signal<Product[]>([
    { sku: 'a1', name: 'Mug', price: 8 }, { sku: 'b2', name: 'Lamp', price: 35 },
  ]);
  readonly selectedSku = signal<string | null>(null);
  readonly selected = computed(() => this.products().find(p => p.sku === this.selectedSku()) ?? null);
  select(sku: string) { this.selectedSku.set(sku); }
}` },
      { t: 'Smart page', d: 'It injects the store and wires inputs and outputs.',
        code: `// src/app/catalog/catalog-page.ts
import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { ProductCard } from './product-card';
import { CatalogStore } from './catalog-store';

@Component({
  selector: 'app-catalog-page',
  imports: [ProductCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`
    @for (p of store.products(); track p.sku) {
      <app-product-card [sku]="p.sku" [name]="p.name" [price]="p.price"
        [selected]="p.sku === store.selectedSku()" (pick)="store.select($event)" />
    }
    @if (store.selected(); as s) { <p>Selected: {{ s.name }}</p> }
  \`,
})
export class CatalogPage {
  protected readonly store = inject(CatalogStore);
}` },
      { t: 'Test the card', d: 'A presentational component is tested by setting inputs and clicking. With <code>fixture.componentRef.setInput</code> you can drive signal inputs.',
        test: `// product-card.spec.ts (Vitest runner in new projects)
import { TestBed } from '@angular/core/testing';
import { ProductCard } from './product-card';

it('emits the sku on click', () => {
  const fixture = TestBed.createComponent(ProductCard);
  fixture.componentRef.setInput('sku', 'a1');
  fixture.componentRef.setInput('name', 'Mug');
  let got = '';
  fixture.componentInstance.pick.subscribe(v => (got = v));
  fixture.nativeElement.click();
  expect(got).toBe('a1');
});` },
    ],
    verify: ['<code>ng serve</code>: clicking a card highlights it and shows the name.', 'Angular DevTools: the card is OnPush; clicking one card re-checks only the page and the affected cards.', '<code>ng test</code> passes.'],
  },

  pitfalls: [
    { t: 'NG0303 / unknown element', symptom: 'Console error: <code>\'app-card\' is not a known element</code> or <code>Can\'t bind to \'x\' since it isn\'t a known property</code>.', cause: 'The component is not in the <code>imports</code> of the component that uses it (standalone), or the input name is misspelled.', fix: 'Add the class to <code>imports</code>. Check the exact input name (and alias).' },
    { t: 'Reading input() in the constructor', symptom: 'Required input has no value yet, <code>NG0950</code>-style error, or undefined.', cause: 'Inputs are written after the instance is constructed.', fix: 'Read them in <code>computed</code>, <code>effect</code> or <code>ngOnInit</code>.' },
    { t: 'Everything in one component', symptom: 'A 900-line template, slow checks, impossible tests.', cause: 'No split between data owner and UI.', fix: 'Extract presentational children and a store service; use OnPush.' },
    { t: 'Styles do not reach a child', symptom: 'Your CSS has no effect on a child component\'s inner element.', cause: 'Emulated encapsulation: the attribute scoping blocks it.', fix: 'Expose CSS custom properties from the child, or use <code>:host</code> and a class on the host. Avoid <code>::ng-deep</code>.' },
    { t: 'Expensive work in the template', symptom: 'Typing is laggy; DevTools shows methods called hundreds of times.', cause: 'Methods in bindings run on every check.', fix: 'Use <code>computed()</code> or a pure pipe.' },
    { t: 'Output named like a DOM event', symptom: 'Handler runs twice or at unexpected times.', cause: 'An output named <code>click</code> plus a native click on the host both reach <code>(click)</code>.', fix: 'Use distinct names such as <code>pick</code>, <code>closed</code>. Avoid native event names.' },
    { t: 'Mutating an input object', symptom: 'Parent data changes mysteriously, OnPush child not updating.', cause: 'Children mutate an object passed down; the reference does not change.', fix: 'Treat inputs as read-only; emit changes upward and create new objects.' },
  ],
  checklist: [
    'Components are standalone with an explicit <code>imports</code> array.',
    'Every component uses <code>ChangeDetectionStrategy.OnPush</code>.',
    'Inputs are <code>input()</code>/<code>input.required()</code>; outputs are <code>output()</code>; two-way uses <code>model()</code>.',
    'Host bindings and listeners use the <code>host</code> metadata object.',
    'Presentational components inject no services other than UI helpers.',
    'No heavy method calls in templates; derived values are <code>computed()</code>.',
    'Selector prefix is consistent (<code>app-</code> or your library prefix).',
    'Files are grouped by feature; each file is under about 200 lines.',
  ],
  quiz: [
    { q: 'Which object holds the per-instance DOM nodes and binding values of a component?', a: ['TView', 'LView', 'ɵcmp', 'NgModule'], c: 1, why: 'Each instance has an LView array; the TView is the shared static description.' },
    { q: 'What do you write for a component that uses <code>CurrencyPipe</code> in its template (standalone)?', a: ['Add it to <code>declarations</code>', 'Add it to <code>imports</code> of the component', 'Nothing, pipes are global', 'Add it to <code>providers</code>'], c: 1, why: 'Standalone components list everything their template uses in <code>imports</code>.' },
    { q: 'When are signal inputs given their first value?', a: ['Before the constructor', 'In the constructor body', 'After the instance is created, when the parent binds', 'Only at ngOnDestroy'], c: 2, why: 'The instance is built first; the parent then writes the inputs.' },
    { q: 'What is the recommended modern way to add a class to the host element conditionally?', a: ['<code>@HostBinding</code> only', '<code>host: { \'[class.x]\': \'cond()\' }</code>', 'document.querySelector', 'ElementRef.nativeElement.classList in ngDoCheck'], c: 1, why: 'The <code>host</code> metadata is type-checked and replaces the decorators.' },
    { q: 'What does Emulated encapsulation do?', a: ['Uses a real shadow root', 'Rewrites selectors with unique attributes per component', 'Makes styles global', 'Disables CSS'], c: 1, why: 'Elements get <code>_ngcontent-*</code> attributes and selectors are rewritten to match them.' },
    { q: 'A child needs data from a service three levels up. Best approach?', a: ['Pass inputs through every level', 'Inject the service in the child', 'Use localStorage', 'Use ElementRef to read the parent'], c: 1, why: 'DI avoids prop drilling; provide the service at the right scope.' },
    { q: 'What error appears when a constructor dependency has no provider?', a: ['NG0100', 'NG0201', 'NG0303 only', 'None, it is undefined'], c: 1, why: 'NG0201 is "No provider found".' },
  ],

  playground: [
    {
      title: 'Smart parent + presentational child',
      desc: 'The card knows nothing about the store: inputs in, <code>output</code> out. The page owns state in a signal. Open the Console to see the events.',
      try: ['Click a card: the selected name appears below.', 'Add a third product to the <code>products</code> array.', 'Make the card emit a second output, <code>remove</code>, and handle it in the page.'],
      code: `import { Component, ChangeDetectionStrategy, signal, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.on]': 'selected()', '(click)': 'pick.emit(sku())', style: 'display:block;border:1px solid #999;padding:6px;margin:4px;cursor:pointer' },
  template: \`<b>{{ name() }}</b> - {{ price() }} USD\`,
})
class Card {
  sku = input.required<string>();
  name = input.required<string>();
  price = input(0);
  selected = input(false);
  pick = output<string>();
}

@Component({
  selector: 'app-root',
  imports: [Card],
  template: \`
    @for (p of products(); track p.sku) {
      <app-card [sku]="p.sku" [name]="p.name" [price]="p.price" [selected]="p.sku === sel()" (pick)="choose($event)" />
    }
    <p>Selected: {{ current()?.name ?? 'nothing' }}</p>
  \`,
})
export class App {
  products = signal([{ sku: 'a1', name: 'Mug', price: 8 }, { sku: 'b2', name: 'Lamp', price: 35 }]);
  sel = signal<string | null>(null);
  current = computed(() => this.products().find(p => p.sku === this.sel()));
  choose(s: string) { console.log('picked', s); this.sel.set(s); }
}` },
    {
      title: 'Host metadata and encapsulation',
      desc: 'A badge styles and labels its own host element through <code>host</code>. Its CSS is scoped: the page\'s <code>h3</code> rule does not leak into the badge and the badge\'s <code>span</code> rule stays inside.',
      try: ['Toggle <code>urgent</code> and inspect the host element in DevTools.', 'Change <code>encapsulation</code> to <code>ViewEncapsulation.None</code> and watch the red spans leak to the page.', 'Press Escape while the badge is focused.'],
      code: `import { Component, ViewEncapsulation, input, signal } from '@angular/core';

@Component({
  selector: 'app-badge',
  encapsulation: ViewEncapsulation.Emulated,
  host: { role: 'status', tabindex: '0', '[class.urgent]': 'urgent()', '[attr.aria-label]': 'label()', '(keydown.escape)': 'hide()' },
  template: \`<span>{{ label() }}</span>\`,
  styles: \`:host { display: inline-block; padding: 2px 8px; background: #def; } :host(.urgent) { background: #fcc; } span { color: red; }\`,
})
class Badge {
  label = input('info');
  urgent = input(false);
  hide() { console.log('escape pressed'); }
}

@Component({
  selector: 'app-root',
  imports: [Badge],
  template: \`
    <h3>Host + scoped styles</h3>
    <span>Page span (stays black)</span>
    <app-badge label="Normal" /> <app-badge [label]="'Urgent'" [urgent]="u()" />
    <button (click)="u.set(!u())">Toggle urgent ({{ u() }})</button>
  \`,
})
export class App { u = signal(true); }` },
    {
      title: 'Two-way model() and a service shared by siblings',
      desc: 'A stepper uses <code>model()</code> for <code>[(qty)]</code>. A service holds the cart total as a signal so two unrelated components stay in sync without input drilling.',
      try: ['Click + and - and watch the total.', 'Add a second <code>app-stepper</code> bound to another line.', 'Log inside <code>computed</code> to see how often it runs.'],
      code: `import { Component, Injectable, inject, model, signal, computed } from '@angular/core';

@Injectable({ providedIn: 'root' })
class Cart {
  qty = signal(1);
  total = computed(() => this.qty() * 12);
}

@Component({
  selector: 'app-stepper',
  template: \`<button (click)="qty.update(q => Math.max(0, q - 1))">-</button> {{ qty() }} <button (click)="qty.update(q => q + 1)">+</button>\`,
})
class Stepper {
  qty = model(1);
  protected Math = Math;
}

@Component({ selector: 'app-summary', template: \`<b>Total: {{ cart.total() }}</b>\` })
class Summary { cart = inject(Cart); }

@Component({
  selector: 'app-root',
  imports: [Stepper, Summary],
  template: \`<app-stepper [(qty)]="cart.qty" /> <app-summary />\`,
})
export class App { cart = inject(Cart); }` },
  ],
});

BOOK.add({
  id: 'templates', part: 2, order: 2, icon: '🧾', minutes: 40,
  title: 'Templates & bindings',
  tagline: 'Interpolation, property/attribute/class/style/event bindings, two-way binding, @let, and how a template compiles into create and update instructions.',
  summary: 'An Angular <b>template</b> is HTML plus <b>bindings</b>: little expressions that connect your class to the DOM. The compiler turns the template into a function with two halves, a <b>creation</b> half (build nodes once) and an <b>update</b> half (re-check bindings). A binding writes to the DOM only when its value changed since last time.',
  analogy: 'A template is a <b>printed form with blanks</b>. The static text never changes (printed once). Each blank (binding) has a number; every time the clerk checks the form, they compare the answer for blank 7 with what is already written and only erase and rewrite if it differs.',
  points: [
    'Four binding families: <b>interpolation</b> <code>{{ x }}</code>, <b>property</b> <code>[prop]</code>, <b>event</b> <code>(event)</code>, <b>two-way</b> <code>[(x)]</code> (a banana-in-a-box).',
    '<code>[prop]</code> sets a <b>DOM property</b>, not an HTML attribute. For attributes that have no property (ARIA, <code>colspan</code>, SVG) use <code>[attr.name]</code>.',
    '<code>[class.name]</code>, <code>[class]</code>, <code>[style.width.px]</code> and <code>[style]</code> are preferred over <code>NgClass</code>/<code>NgStyle</code>.',
    'Template expressions are a <b>restricted subset of JavaScript</b>: no <code>new</code>, no <code>++</code>, no bitwise ops, no direct access to globals. They should be side-effect free and cheap.',
    '<code>?.</code> (safe navigation) and <code>??</code> prevent null errors; the non-null assertion <code>!</code> only silences the type checker.',
    '<code>@let</code> declares a read-only template variable from an expression, evaluated on each check; use it to name a repeated expression or an <code>async</code> result.',
    'Strict template type-checking (<code>strictTemplates</code>) checks every binding against your class types at build time.',
  ],
  read: [
    { h: 'The four binding families', p: `
      <table><tr><th>Syntax</th><th>Direction</th><th>Example</th><th>Compiles to</th></tr>
      <tr><td><code>{{ expr }}</code></td><td>class → text</td><td><code>&lt;h1&gt;{{ title() }}&lt;/h1&gt;</code></td><td><code>ɵɵtextInterpolate</code> family</td></tr>
      <tr><td><code>[prop]="expr"</code></td><td>class → DOM property / input</td><td><code>&lt;img [src]="url()"&gt;</code></td><td><code>ɵɵproperty</code> / <code>ɵɵdomProperty</code></td></tr>
      <tr><td><code>[attr.x]</code>, <code>[class.x]</code>, <code>[style.x]</code></td><td>class → attribute, class, style</td><td><code>[class.active]="on()"</code></td><td><code>ɵɵattribute</code>, <code>ɵɵclassProp</code>, <code>ɵɵstyleProp</code></td></tr>
      <tr><td><code>(event)="stmt"</code></td><td>DOM / output → class</td><td><code>(click)="save()"</code></td><td><code>ɵɵlistener</code> (creation only)</td></tr>
      <tr><td><code>[(x)]="field"</code></td><td>both</td><td><code>[(qty)]="line.qty"</code></td><td><code>ɵɵtwoWayProperty</code> + <code>ɵɵtwoWayBindingSet</code> + listener</td></tr></table>
      <p>The instruction names are internal and can change between versions, but looking at them (see "How bindings compile") makes the mental model solid.</p>` },
    { h: 'Property, attribute, class and style bindings', p: `
      <p><b>Property vs attribute.</b> HTML attributes initialise the DOM; DOM <i>properties</i> are the live values. <code>&lt;input value="a"&gt;</code> sets the starting attribute; typing changes the property. Angular binds <b>properties</b>: <code>&lt;input [value]="name()"&gt;</code>. Use <code>[attr.aria-label]="label()"</code> when there is no property, and note that <code>[attr.x]="null"</code> <b>removes</b> the attribute.</p>
      <pre><code>&lt;button [disabled]="saving()" [attr.aria-busy]="saving()"&gt;Save&lt;/button&gt;

&lt;!-- classes --&gt;
&lt;li [class.done]="todo.done"&gt;                 &lt;!-- one class on/off --&gt;
&lt;li class="row" [class]="{ done: todo.done, late: late() }"&gt;   &lt;!-- object, merges with static class --&gt;
&lt;li [class]="['row', size()]"&gt;               &lt;!-- array or string also fine --&gt;

&lt;!-- styles --&gt;
&lt;div [style.width.px]="w()" [style.color]="warn() ? 'red' : null"&gt;
&lt;div [style]="{ 'background-color': bg(), opacity: o() }"&gt;</code></pre>
      <p>Angular merges static <code>class="a"</code>, <code>[class.b]</code>, <code>[class]</code>, host bindings and directive bindings in a defined precedence order (template binding beats host binding beats static) so they do not overwrite each other. That is why these are better than <code>NgClass</code>/<code>NgStyle</code>, which exist mostly for legacy code.</p>
      <p><b>Sanitisation.</b> Bindings to <code>[innerHTML]</code>, <code>[href]</code>, <code>[src]</code> of scripts and styles are sanitised by Angular's security layer. Never bypass it with <code>bypassSecurityTrust*</code> on user input (see the Security chapter).</p>` },
    { h: 'Event binding and $event', p: `
      <p><code>(click)="add()"</code> registers a listener <b>once</b>, at creation time. The statement may be several statements separated by <code>;</code> and may <b>assign</b> (<code>(click)="open = !open"</code>), which expressions in property bindings may not.</p>
      <ul>
        <li><code>$event</code> is the DOM event (or the value emitted by an <code>output()</code> on a component). Type it in the handler: <code>onInput(e: Event) { const v = (e.target as HTMLInputElement).value; }</code>.</li>
        <li><b>Key filters</b>: <code>(keydown.enter)</code>, <code>(keydown.shift.tab)</code>, <code>(keyup.escape)</code>.</li>
        <li><b>Global targets</b>: <code>(window:resize)</code>, <code>(document:keydown.escape)</code>. They are registered and removed with the component automatically.</li>
        <li>Prefer a template reference for simple reads: <code>&lt;input #q&gt; &lt;button (click)="search(q.value)"&gt;</code> instead of an <code>$event.target</code> cast.</li>
        <li>In zoneless apps the template listener wrapper itself notifies the scheduler, so a handler that sets a signal re-renders with no extra code.</li>
      </ul>` },
    { h: 'Two-way binding: what [(x)] really is', p: `
      <p><code>[(qty)]="line.qty"</code> is only sugar for two bindings: <code>[qty]="line.qty"</code> and <code>(qtyChange)="line.qty = $event"</code>. Three ways to supply the pair:</p>
      <ul>
        <li><b><code>model()</code></b> on a component or directive: declares the input and the <code>xChange</code> output together. The parent may bind a <b>signal</b> directly (<code>[(qty)]="qtySignal"</code>) and Angular reads and writes it.</li>
        <li><b><code>input()</code> + <code>output()</code></b> named <code>qty</code> / <code>qtyChange</code>: equivalent, explicit.</li>
        <li><b><code>[(ngModel)]</code></b> from <code>FormsModule</code>: the template-driven forms directive, which is not the same as <code>model()</code>.</li>
      </ul>
      <p class="note">Two-way binding is good for tiny leaf controls (steppers, toggles, dialogs' open flag). For big forms use Reactive or Signal Forms so validation, dirty tracking and submit live in one model.</p>` },
    { h: 'Template reference variables', p: `
      <p><code>#name</code> gives a name to a node, readable anywhere in the same template (and inner templates), but not in the class unless you query it.</p>
      <table><tr><th>Put it on</th><th>It refers to</th></tr>
      <tr><td>a plain element <code>&lt;input #q&gt;</code></td><td>the DOM element (<code>HTMLInputElement</code>)</td></tr>
      <tr><td>a component <code>&lt;app-map #m&gt;</code></td><td>the component instance (call <code>m.zoomIn()</code>)</td></tr>
      <tr><td>with a value <code>#f="ngForm"</code></td><td>the directive whose <code>exportAs</code> matches</td></tr>
      <tr><td><code>&lt;ng-template #t&gt;</code></td><td>a <code>TemplateRef</code></td></tr></table>
      <p>Scope rule: a variable declared inside a <code>@for</code>/<code>@if</code>/<code>&lt;ng-template&gt;</code> block is visible only inside it; the block can read variables from outside.</p>` },
    { h: 'Template expressions: what is allowed', p: `
      <p>Expressions are parsed by Angular's own parser, not JavaScript's, and run against the <b>component instance</b> as <code>this</code> (without writing <code>this.</code>).</p>
      <table><tr><th>Works</th><th>Does not work</th></tr>
      <tr><td>Literals, arithmetic, comparison, <code>&amp;&amp; || !</code>, ternary, <code>??</code></td><td><code>new</code>, <code>++</code>/<code>--</code>, bitwise <code>| &amp; ^ ~ &lt;&lt;</code> (the single <code>|</code> is the pipe)</td></tr>
      <tr><td>Property reads, method calls, array/object literals, <code>?.</code>, <code>?.[ ]</code>, <code>?.()</code></td><td>Direct use of globals such as <code>Math</code>, <code>window</code>, <code>console</code> (expose them as a field)</td></tr>
      <tr><td>Pipes <code>value | pipe:arg</code></td><td>Chained assignments and declarations outside event bindings</td></tr>
      <tr><td>Recent versions: template literals, <code>typeof</code>, <code>in</code>, <code>void</code>, exponent <code>**</code>, simple arrow functions (check the docs for the exact version that introduced each)</td><td><code>function</code> declarations, classes, regex literals</td></tr></table>
      <p><b>Rules of good expressions.</b> Fast (they run on every check), side-effect free (never change state while rendering), idempotent (same inputs, same output). Replace logic with <code>computed()</code> in the class.</p>
      <p><b>Safe navigation.</b> <code>user()?.address?.city</code> returns <code>undefined</code> if any step is null or undefined. <code>a ?? 'n/a'</code> handles <code>null</code>/<code>undefined</code> only (not <code>0</code> or empty string). The non-null assertion <code>user()!.name</code> does nothing at runtime; it only tells the type checker "trust me", so use it sparingly.</p>
      <p><b>Template literals</b> work in recent versions: <code>{{ \`Hello \${name()}\` }}</code>, handy for building a string or an id without a method.</p>` },
    { h: '@let: naming an expression', p: `
      <p><code>@let</code> declares a variable in the template; it is scoped to the current view (and children), cannot be reassigned, and is re-evaluated every time that view is checked.</p>
      <pre><code>&lt;!-- avoid repeating the async result --&gt;
@let user = user$ | async;
@if (user) {
  &lt;h2&gt;{{ user.name }}&lt;/h2&gt;
  &lt;p&gt;{{ user.email }}&lt;/p&gt;
}

@let total = cart().items.length * price();
&lt;p&gt;Total: {{ total | currency }}&lt;/p&gt;</code></pre>
      <p>Compared with <code>computed()</code> in the class: <code>@let</code> is local to a template and may use pipes and block variables (<code>$index</code>, <code>@for</code> item); <code>computed()</code> is cached across checks and testable. Use <code>computed()</code> for real logic and <code>@let</code> for tidy-ups.</p>` },
    { h: 'How bindings compile to update instructions', p: `
      <p>Take this template:</p>
      <pre><code>&lt;h1 [class.big]="isBig()"&gt;Hi {{ name() }}&lt;/h1&gt;
&lt;button (click)="go()"&gt;Go&lt;/button&gt;</code></pre>
      <p>The compiler emits (simplified) a function with two blocks:</p>
      <pre><code>template(rf, ctx) {
  if (rf &amp; 1) {                          // CREATE: runs once per view
    ɵɵelementStart(0, 'h1'); ɵɵtext(1); ɵɵelementEnd();
    ɵɵelementStart(2, 'button'); ɵɵlistener('click', () =&gt; ctx.go()); ɵɵtext(3, 'Go'); ɵɵelementEnd();
  }
  if (rf &amp; 2) {                          // UPDATE: runs on every check of this view
    ɵɵclassProp('big', ctx.isBig());
    ɵɵadvance();
    ɵɵtextInterpolate1('Hi ', ctx.name(), '');
  }
}</code></pre>
      <p>Each update instruction owns a <b>binding slot</b> in the view's <code>LView</code> array. It evaluates the expression, calls an internal "binding updated?" check (identity comparison with <code>Object.is</code> against the stored value) and writes to the DOM <b>only if different</b>. Static text and the listener are never touched again. This is why a template with 200 static nodes and 5 bindings costs only 5 comparisons per check.</p>
      <p>Signals change how the view is <i>scheduled</i>, not the instructions: when a signal read inside the template changes, the view is marked dirty and re-run; the same update block executes. Dev mode additionally runs a second "checkNoChanges" pass to catch expressions whose value changes during a check (the famous <code>NG0100</code>).</p>
      <p>Pure pipes and literal arrays/objects in templates compile to memoised instructions (<code>ɵɵpureFunction1</code>, <code>ɵɵpipeBind1</code>), so <code>[opts]="{ a: x() }"</code> does not create a new object on every check unless <code>x()</code> changed.</p>` },
    { h: 'Type-checking and tooling', p: `
      <p>With <code>"strictTemplates": true</code> in <code>angularCompilerOptions</code> (on by default in new projects), the compiler generates a hidden TypeScript "type-check block" for each template and checks every binding: unknown properties, wrong input types, nullability of <code>@if</code> narrowed values, <code>$event</code> types, even <code>@for</code> item types. The Angular language service in your editor shows the same errors, offers completion inside templates and renames symbols across files. Use <code>ng build</code> in CI so template errors fail the build, not production.</p>` },
  ],
  terms: [
    ['Interpolation', '<code>{{ expr }}</code>: evaluates an expression, converts it to a string and writes it into a text node. <code>null</code>/<code>undefined</code> print as empty.'],
    ['Property binding', '<code>[prop]="expr"</code>: sets a DOM property or a component/directive input.'],
    ['Attribute binding', '<code>[attr.name]="expr"</code>: sets an HTML attribute (for ARIA, SVG, colspan). A <code>null</code> value removes it.'],
    ['Class / style binding', '<code>[class.x]</code>, <code>[class]</code>, <code>[style.x]</code>, <code>[style]</code>: toggle classes or set inline styles, merged with static ones.'],
    ['Event binding', '<code>(event)="statement"</code>: runs a statement when a DOM event or output fires; <code>$event</code> is the payload.'],
    ['Two-way binding', '<code>[(x)]</code>: sugar for <code>[x]</code> plus <code>(xChange)</code>. Provided by <code>model()</code> or an input/output pair.'],
    ['Template reference variable', '<code>#name</code>: names an element, component, directive or <code>TemplateRef</code> inside the template.'],
    ['Safe navigation', '<code>a?.b</code>: short-circuits to <code>undefined</code> when <code>a</code> is null or undefined.'],
    ['Nullish coalescing', '<code>a ?? b</code>: uses <code>b</code> only when <code>a</code> is null or undefined.'],
    ['@let', 'Template-local, read-only variable computed from an expression; re-evaluated each time the view is checked.'],
    ['Creation / update mode', 'The two halves of a compiled template function: build nodes once, then re-check bindings on every change detection.'],
    ['Binding slot', 'A reserved index in the view\'s <code>LView</code> that stores the last value of one binding, used to detect changes.'],
    ['strictTemplates', 'Compiler option that type-checks every template binding against component types.'],
    ['Sanitisation', 'Angular\'s built-in cleaning of values bound to risky sinks such as <code>innerHTML</code> and <code>href</code>.'],
  ],
  links: [
    ['angular.dev: Templates overview', 'https://angular.dev/guide/templates'],
    ['angular.dev: Binding dynamic text, properties and attributes', 'https://angular.dev/guide/templates/binding'],
    ['angular.dev: Event listeners', 'https://angular.dev/guide/templates/event-listeners'],
    ['angular.dev: Two-way binding', 'https://angular.dev/guide/templates/two-way-binding'],
    ['angular.dev: Variables (@let and #refs)', 'https://angular.dev/guide/templates/variables'],
    ['angular.dev: Expression syntax', 'https://angular.dev/guide/templates/expression-syntax'],
  ],
  related: ['control-flow', 'components', 'pipes', 'compiler-ivy'],

  arch: [
    {
      id: 'bind', title: 'A binding update, step by step', vb: [360, 560],
      desc: 'A signal read in the template changes. The view is marked dirty, change detection re-runs its <b>update block</b>, each binding compares with its stored value, and <b>only changed</b> bindings write to the DOM.',
      normal: 'Normal: set → dirty → update block → compare → DOM write.',
      labels: { sent: 'signal sets', done: 'DOM writes', waiting: 'waiting', retry: 'retries', dlq: 'skipped', failed: 'dropped' },
      zones: [{ label: 'Compiled template', x: 8, y: 190, w: 344, h: 250, tone: 'sec' }],
      nodes: [
        { id: 'set', label: 'signal.set()', sub: 'e.g. name', icon: '✍️', x: 180, y: 40, kind: 'source', rate: 1.2,
          info: { what: 'Any write to a signal read by the template, or a template event, or <code>markForCheck()</code>.' } },
        { id: 'dirty', label: 'Mark dirty', sub: 'reactive consumer', icon: '🚩', x: 180, y: 115, kind: 'sec', conc: 6, cap: 12,
          info: { what: 'The view\'s reactive consumer is marked; ancestors get a "has dirty children" flag so traversal reaches it.' } },
        { id: 'cd', label: 'CD pass', sub: 'scheduled once', icon: '🔄', x: 180, y: 190, queue: true, qmax: 20, conc: 2, cap: 4,
          info: { what: 'The scheduler batches many sets into one pass (microtask / animation frame).', see: 'change-detection' } },
        { id: 'upd', label: 'Update block', sub: 'ɵɵproperty ...', icon: '🧮', x: 180, y: 270, conc: 4, cap: 8,
          info: { what: 'The update half of the compiled template runs and evaluates each binding expression.' } },
        { id: 'cmp', label: 'Compare', sub: 'Object.is vs slot', icon: '⚖️', x: 180, y: 350, conc: 4, cap: 10,
          info: { what: 'The new value is compared with the previous one stored in the LView slot.', how: ['Same value: nothing happens', 'Different: store it and write'] } },
        { id: 'dom', label: 'DOM write', sub: 'text / property', icon: '🖥️', x: 180, y: 430, kind: 'store', w: 110, conc: 10, cap: 30,
          info: { what: 'The only step that touches the DOM, and only for changed bindings.' } },
        { id: 'skip', label: 'No change', sub: 'skipped', icon: '⏭️', x: 295, y: 350, kind: 'dlq', queue: true, qmax: 30, w: 96,
          info: { what: 'Bindings whose value did not change cost one comparison and no DOM work.' } },
      ],
      links: [
        { from: 'set', to: 'dirty' },
        { from: 'dirty', to: 'cd', label: 'schedule' },
        { from: 'cd', to: 'upd' },
        { from: 'upd', to: 'cmp' },
        { from: 'cmp', to: 'dom', label: 'changed' },
        { from: 'cmp', to: 'skip', fail: true, label: 'same' },
      ],
      scenarios: [
        { id: 'burst', label: 'Burst of sets ×4', load: 4, desc: '<b>Many signal writes per second.</b> They are coalesced: the CD queue grows but each pass handles all of them. Writing to a signal 100 times in a loop costs one render, not 100.' },
        { id: 'heavy', label: 'Heavy expressions', slow: { upd: 0.2 }, desc: '<b>The update block is slow</b> because expressions call expensive methods. Move the work to <code>computed()</code> or a pure pipe.' },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens when a bound value changes', diagram: 'bind',
      steps: [
        { t: 'A signal is written', nodes: ['set'], d: '<p>A click handler runs <code>name.set(\'Ana\')</code>. The signal increments its version and notifies its consumers.</p>' },
        { t: 'The view is marked dirty', links: ['set>dirty'], d: '<p>The template of the component reads <code>name()</code>, so the view registered as a consumer. It is flagged <code>RefreshView</code>; ancestors are flagged so traversal reaches it.</p>' },
        { t: 'Change detection is scheduled', links: ['dirty>cd'], d: '<p>In zoneless mode a scheduler coalesces notifications and runs a pass on the next tick (microtask or animation frame, whichever comes first).</p>' },
        { t: 'The update block runs', links: ['cd>upd'], d: '<p>Angular executes the compiled template with the "update" flag. Each instruction (<code>ɵɵtextInterpolate1</code>, <code>ɵɵproperty</code>...) evaluates its expression.</p>' },
        { t: 'Compare with the stored value', links: ['upd>cmp'], d: '<p>The previous value lives in a numbered slot. <code>Object.is(new, old)</code> decides.</p>', tip: 'This is why mutating an array in place does not update <code>[items]="list"</code>: the reference is the same.' },
        { t: 'Write only what changed', links: ['cmp>dom', 'cmp>skip'], d: '<p>A different value sets the text node or property; an identical value is skipped. Dev mode then re-checks to ensure nothing changed during the pass.</p>', warn: 'Changing state while a view is being checked produces NG0100 ExpressionChangedAfterItHasBeenChecked in dev mode.' },
      ],
    },
  ],

  options: {
    intro: 'Different ways to keep a piece of UI state and the DOM in sync. The modern default is <b>signals read directly in the template</b>.',
    cols: ['', 'Signals in template', 'Method call in template', 'Pure pipe', 'async pipe (observable)', 'Manual DOM / ElementRef'],
    rows: [
      ['How', '<code>{{ total() }}</code>', '<code>{{ calc(x) }}</code>', '<code>{{ x | fmt }}</code>', '<code>{{ data$ | async }}</code>', '<code>el.nativeElement.textContent = ...</code>'],
      ['Reruns when', 'A read signal changes', 'Every check of the view', 'Only when input reference changes', 'When the observable emits', 'You call it'],
      ['Cost', 'Cached by computed', 'Can be expensive each pass', 'Memoised', 'Subscription managed for you', 'You manage everything'],
      ['Testability', 'High', 'Medium', 'High (plain class)', 'Medium', 'Low'],
      ['Zoneless friendly', 'Yes', 'Yes', 'Yes', 'Yes (markForCheck)', 'No automatic refresh'],
      ['Verdict', 'Default', 'Only for trivial, cheap getters', 'Formatting values', 'RxJS streams', 'Avoid; use Renderer2 or bindings'],
    ],
    best: [
      { name: 'Signals + computed', when: 'Any derived data. Cached and tracked precisely.' },
      { name: 'Pure pipe', when: 'Formatting the same value in several places (dates, currency, initials).' },
      { name: 'async pipe', when: 'A stream you do not want to convert to a signal, e.g. from an existing RxJS service. Or use <code>toSignal</code>.' },
      { name: 'Method in template', when: 'Event handlers always. Value methods only if trivial and cheap.' },
    ],
  },
  decide: {
    title: 'Which binding should I use?', start: 'q1',
    nodes: {
      q1: { q: 'Are you reacting to something the user did?', a: [['Yes', 'rEvent'], ['No', 'q2']] },
      q2: { q: 'Is the target a <b>component input</b> or a <b>DOM property</b>?', a: [['Yes', 'rProp'], ['No', 'q3']] },
      q3: { q: 'Is the target a class or a style?', a: [['Yes', 'rClass'], ['No', 'q4']] },
      q4: { q: 'Is it an ARIA / SVG / colspan attribute with no DOM property?', a: [['Yes', 'rAttr'], ['No', 'rText']] },
      rEvent: { r: '<code>(event)="handler($event)"</code>', why: 'Use key filters like <code>(keydown.enter)</code>. For component outputs, <code>$event</code> is the emitted value. Two-way for small leaf controls: <code>[(x)]</code>.' },
      rProp: { r: '<code>[prop]="expr"</code>', why: 'Writes the DOM property or the input signal; compare by identity.' },
      rClass: { r: '<code>[class.x]</code> / <code>[class]</code> / <code>[style.x.unit]</code>', why: 'Merged with static and host bindings; no NgClass needed.' },
      rAttr: { r: '<code>[attr.name]="expr"</code>', why: 'Sets the attribute; <code>null</code> removes it.' },
      rText: { r: '<code>{{ expr }}</code>', why: 'Text interpolation, safely escaped.' },
    },
  },

  build: {
    intro: 'Build a <b>live profile editor</b> that demonstrates every binding family with strict template type-checking.',
    arch: 'One standalone component, a typed <code>User</code> model, <code>strictTemplates</code> on, and a test that clicks and asserts the DOM.',
    steps: [
      { t: 'Create and enable strict templates', d: 'New projects already have strict mode. Verify it.',
        shell: 'ng new profile --style=css\ncd profile\nng generate component profile-editor',
        config: '// tsconfig.json (excerpt)\n{\n  "angularCompilerOptions": {\n    "strictTemplates": true,\n    "strictInjectionParameters": true\n  }\n}' },
      { t: 'The component', d: 'All binding families in one small file.',
        code: `// src/app/profile-editor/profile-editor.ts
import { Component, ChangeDetectionStrategy, signal, computed } from '@angular/core';

@Component({
  selector: 'app-profile-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile-editor.html',
})
export class ProfileEditor {
  name = signal('');
  bio = signal('');
  readonly max = 80;
  left = computed(() => this.max - this.bio().length);
  tooLong = computed(() => this.left() < 0);
  onName(e: Event) { this.name.set((e.target as HTMLInputElement).value); }
}` },
      { t: 'The template', d: 'Property, attribute, class, style, event, <code>@let</code> and a reference variable.',
        code: `<!-- profile-editor.html -->
<label>Name <input [value]="name()" (input)="onName($event)" #nameBox></label>
<textarea [value]="bio()" (input)="bio.set($any($event.target).value)" [attr.maxlength]="max + 20"></textarea>
@let remaining = left();
<p [class.bad]="tooLong()" [style.font-weight]="tooLong() ? 700 : 400">{{ remaining }} characters left</p>
<button (click)="nameBox.focus()" [disabled]="!name()">Focus name</button>
<p>Hello, {{ name() || 'stranger' }}</p>` },
      { t: 'Test the bindings', d: 'Use the real DOM and let Angular finish change detection.',
        test: `import { TestBed } from '@angular/core/testing';
import { ProfileEditor } from './profile-editor';

it('shows characters left', async () => {
  const f = TestBed.createComponent(ProfileEditor);
  f.componentInstance.bio.set('hello');
  await f.whenStable();
  expect(f.nativeElement.textContent).toContain('75 characters left');
});` },
    ],
    verify: ['Typing updates "Hello, ..." immediately.', 'Going past 80 characters turns the counter red and bold.', '<code>ng build</code> fails if you misspell a binding (try <code>[disabld]</code>).'],
  },

  pitfalls: [
    { t: 'NG0100 ExpressionChangedAfterItHasBeenChecked', symptom: 'Dev-mode error after a value changes during rendering.', cause: 'A binding changed state (a getter, a child setting a parent signal) between the check and the dev re-check.', fix: 'Derive values with <code>computed()</code>; do not mutate state in getters, hooks that run mid-check, or pipes.' },
    { t: 'Binding an attribute with []', symptom: '<code>Can\'t bind to \'colspan\' since it isn\'t a known property of \'td\'</code> or ARIA attribute ignored.', cause: 'Property binding targets DOM properties.', fix: 'Use <code>[attr.colspan]</code>, <code>[attr.aria-label]</code>.' },
    { t: 'Mutating arrays in place', symptom: 'The list does not update with OnPush.', cause: 'Same reference, so the binding compare finds no change.', fix: 'Replace immutably (<code>list.update(l =&gt; [...l, x])</code>) or use a signal.' },
    { t: 'Using globals in expressions', symptom: 'Property \'Math\' does not exist on type, or undefined at runtime.', cause: 'Template expressions only see the component instance.', fix: 'Expose it: <code>protected readonly Math = Math;</code>.' },
    { t: 'Calling expensive methods in bindings', symptom: 'Typing lags; the method shows many calls in the profiler.', cause: 'Value methods run on every check.', fix: '<code>computed()</code>, pure pipe, or precompute in the store.' },
    { t: 'Wrong two-way syntax', symptom: 'Binding to <code>[(ngModel)]</code> fails, "no provider" for NgModel.', cause: 'FormsModule not imported, or the order is <code>([x])</code>.', fix: 'Write banana-in-a-box <code>[(x)]</code> and import <code>FormsModule</code> for ngModel.' },
    { t: 'Overusing !', symptom: 'Runtime "cannot read properties of null" in a template.', cause: 'The non-null assertion only hides the type error.', fix: 'Use <code>@if (x(); as v)</code> or <code>?.</code> and <code>??</code>.' },
  ],
  checklist: [
    '<code>strictTemplates</code> is on and CI runs <code>ng build</code>.',
    'No method calls with real work in value bindings; use <code>computed()</code>.',
    'Classes and styles use <code>[class.x]</code>/<code>[style.x]</code> rather than NgClass/NgStyle.',
    'ARIA attributes bound with <code>[attr.aria-*]</code>.',
    'Event handlers are short; logic lives in the class or a service.',
    'No <code>bypassSecurityTrust*</code> on user data.',
    'Arrays and objects are replaced, not mutated.',
    '<code>@let</code> used only for readability, not for business logic.',
  ],
  quiz: [
    { q: 'What is <code>[(qty)]="x"</code> sugar for?', a: ['<code>[qty]="x"</code> and <code>(qtyChange)="x = $event"</code>', '<code>(qty)="x"</code> only', '<code>[ngModel]</code>', 'A structural directive'], c: 0, why: 'Two-way binding is an input plus an output named with the Change suffix.' },
    { q: 'Which sets the ARIA label?', a: ['<code>[aria-label]="t"</code>', '<code>[attr.aria-label]="t"</code>', '<code>{{ aria-label = t }}</code>', '<code>(aria-label)="t"</code>'], c: 1, why: 'ARIA has no DOM property here; use attribute binding.' },
    { q: 'When does an update instruction write to the DOM?', a: ['Every check', 'Only if the new value differs from the stored one', 'Only on click', 'Only in production'], c: 1, why: 'Each binding slot compares by identity first.' },
    { q: 'What does <code>[attr.x]="null"</code> do?', a: ['Sets x="null"', 'Removes the attribute', 'Throws', 'Sets x=""'], c: 1, why: 'A null or undefined attribute binding removes the attribute.' },
    { q: 'Which is NOT allowed in a property binding expression?', a: ['Ternary', 'Pipe', '<code>count++</code>', 'Safe navigation'], c: 2, why: 'Increment and decrement operators are not supported in template expressions.' },
    { q: 'What does <code>@let</code> give you?', a: ['A writable variable shared across components', 'A read-only variable scoped to the template, re-evaluated each check', 'A cached computed signal', 'A lifecycle hook'], c: 1, why: 'It is a convenience for naming an expression; use computed() for cached logic.' },
    { q: 'How do you use <code>Math.max</code> in a template?', a: ['Directly, globals are available', 'Expose it as a field on the component', 'Import it in imports', 'It is impossible'], c: 1, why: 'Templates only see the component instance.' },
  ],

  playground: [
    {
      title: 'Every binding family',
      desc: 'Interpolation, property, attribute, class, style, event with <code>$event</code>, key filter, reference variable and <code>@let</code> in one small component.',
      try: ['Type in the box and watch the counter.', 'Press Enter inside the box.', 'Change <code>[style.width.px]</code> to a computed width.', 'Inspect the button: <code>aria-label</code> is an attribute.'],
      code: `import { Component, signal, computed } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <input #box [value]="text()" (input)="text.set(box.value)" (keydown.enter)="add()" placeholder="type, press Enter">
    <button (click)="add()" [disabled]="!text()" [attr.aria-label]="'Add ' + text()">Add</button>
    @let n = text().length;
    <p [class.warn]="n > 10" [style.width.px]="120 + n * 6" [style.background]="n > 10 ? '#fcc' : '#cfc'">
      {{ n }} chars - hello {{ text() || 'stranger' }}
    </p>
    <ul>@for (t of items(); track $index) { <li>{{ t }}</li> }</ul>
  \`,
})
export class App {
  text = signal('');
  items = signal<string[]>([]);
  add() { if (this.text()) { this.items.update(l => [...l, this.text()]); this.text.set(''); } }
}` },
    {
      title: 'Expressions: ?., ??, typeof, in and template literals',
      desc: 'A small tour of what the template expression language supports in this version. Fields that are missing do not crash thanks to <code>?.</code> and <code>??</code>.',
      try: ['Set <code>user</code> to <code>null</code> and see no error.', 'Change the template literal.', 'Expose <code>Math</code> and use <code>Math.round</code>.'],
      code: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: '<p>City: {{ user()?.address?.city ?? \\'unknown\\' }}</p>' +
    '<p>Literal: {{ \`Hi \${user()?.name}, you have \${count()} items\` }}</p>' +
    '<p>typeof: {{ typeof count() }} / in: {{ \\'name\\' in (user() ?? {}) }}</p>' +
    '<p>Power: {{ count() ** 2 }}</p>' +
    '<button (click)="user.set(null)">null user</button> <button (click)="count.update(c => c + 1)">+1</button>',
})
export class App {
  user = signal<{ name: string; address?: { city: string } } | null>({ name: 'Ana', address: { city: 'Pune' } });
  count = signal(3);
}` },
    {
      title: 'Two-way [(x)] with model() and a signal',
      desc: 'A toggle component exposes <code>model(false)</code>; the parent binds a <b>signal</b> straight into <code>[(on)]</code>. Both stay in sync.',
      try: ['Click the child toggle and the outer button.', 'Add a second toggle bound to the same signal.', 'Add <code>effect(() =&gt; console.log(this.on()))</code> in the parent.'],
      code: `import { Component, model, signal } from '@angular/core';

@Component({
  selector: 'app-toggle',
  template: \`<button (click)="on.set(!on())">{{ on() ? 'ON' : 'OFF' }}</button>\`,
})
class Toggle { on = model(false); }

@Component({
  selector: 'app-root',
  imports: [Toggle],
  template: \`
    <app-toggle [(on)]="flag" /> <app-toggle [(on)]="flag" />
    <p>Parent sees: {{ flag() }}</p>
    <button (click)="flag.set(!flag())">Flip from parent</button>
  \`,
})
export class App { flag = signal(false); }` },
  ],
});

BOOK.add({
  id: 'control-flow', part: 2, order: 3, icon: '🔀', minutes: 35,
  title: 'Built-in control flow',
  tagline: '@if, @for with track, @switch and @let: how the compiler turns blocks into views, why track decides DOM reuse, and how to migrate from *ngIf/*ngFor.',
  summary: '<b>Control flow blocks</b> (<code>@if</code>, <code>@for</code>, <code>@switch</code>) are part of the template language, not directives. The compiler turns each branch into an <b>embedded view</b> template and emits dedicated instructions (<code>ɵɵconditional</code>, <code>ɵɵrepeater</code>). In a loop, the <code>track</code> expression gives each item an identity so Angular can <b>reuse, move, create or destroy</b> DOM instead of rebuilding it.',
  analogy: 'A <code>@for</code> is a <b>hotel front desk with room keys</b>. <code>track</code> is the guest\'s name on the key. When guests swap order in the queue, a desk that tracks by <i>name</i> hands each their own room back (reuse). A desk that tracks by <i>queue position</i> keeps the rooms where they are and replaces what is inside them (also reuse, but of the wrong things). Giving every guest a new fake name each day means everybody is checked out and re-checked in (destroy and create).',
  points: [
    'Control flow needs <b>no imports</b> and is built into the template compiler; <code>*ngIf</code>, <code>*ngFor</code> and <code>ngSwitch</code> are the older directive-based forms, now legacy.',
    '<code>@for</code> <b>requires</b> <code>track</code>. Prefer a stable unique id (<code>track item.id</code>). <code>track $index</code> is fine for static lists; <code>track item</code> (identity) re-creates DOM when objects are re-fetched.',
    '<code>@for</code> offers implicit variables: <code>$index</code>, <code>$count</code>, <code>$first</code>, <code>$last</code>, <code>$even</code>, <code>$odd</code>, plus an <code>@empty</code> block.',
    '<code>@if (expr; as alias)</code> narrows types and stores the value; chain with <code>@else if</code> and <code>@else</code>.',
    '<code>@switch</code> compares with <code>===</code>, has no fall-through and a <code>@default</code>.',
    'The migration is automatic: <code>ng generate @angular/core:control-flow</code> rewrites templates and is safe to run on a clean git tree.',
    'Conditionally rendered content is <b>created and destroyed</b>, not hidden; <code>[hidden]</code>/CSS only hides. Pick based on whether state must be kept.',
  ],
  read: [
    { h: '@if, @else if, @else and "as"', p: `
      <pre><code>@if (user(); as u) {
  &lt;h2&gt;Welcome, {{ u.name }}&lt;/h2&gt;
} @else if (loading()) {
  &lt;app-spinner /&gt;
} @else {
  &lt;a routerLink="/login"&gt;Sign in&lt;/a&gt;
}</code></pre>
      <p>The condition is any template expression; it is tested with JavaScript truthiness. <code>; as u</code> stores the <b>result of the expression</b> (the user object, not <code>true</code>) in a block-scoped alias and narrows its type inside the block. It also works for observables with <code>async</code>: <code>@if (user$ | async; as u)</code>, though a signal or <code>@let</code> is cleaner.</p>
      <p>Compared with <code>*ngIf</code>, the new block has first-class <code>@else if</code> (no <code>ng-template #else</code> references) and the type narrowing works without the <code>ngTemplateGuard</code> trick.</p>` },
    { h: '@for in detail', p: `
      <pre><code>@for (p of products(); track p.id; let i = $index, last = $last) {
  &lt;app-row [product]="p" [class.zebra]="$odd" /&gt;
  @if (!last) { &lt;hr&gt; }
} @empty {
  &lt;p&gt;No products yet.&lt;/p&gt;
}</code></pre>
      <table><tr><th>Variable</th><th>Meaning</th></tr>
      <tr><td><code>$index</code></td><td>Zero-based position</td></tr>
      <tr><td><code>$count</code></td><td>Total number of items</td></tr>
      <tr><td><code>$first</code>, <code>$last</code></td><td>Booleans for the ends</td></tr>
      <tr><td><code>$even</code>, <code>$odd</code></td><td>Index parity</td></tr></table>
      <p>The collection can be an array or any iterable (Set, Map entries, generator results). If it is <code>null</code>/<code>undefined</code> or empty, <code>@empty</code> renders. Alias implicit variables with <code>let name = $index</code>; the names <code>$index</code> etc. are always available.</p>
      <p><b>track is mandatory</b> on purpose: legacy <code>*ngFor</code> tracked by object identity by default, which silently rebuilt the whole list when data was reloaded. Forcing the author to choose avoids that.</p>
      <ul>
        <li><code>track item.id</code>: best. Stable across reloads.</li>
        <li><code>track $index</code>: only for lists that never reorder or insert in the middle (pagination chips, fixed rows).</li>
        <li><code>track item</code>: identity; fine for primitives (strings, numbers) and for objects that keep the same reference. Dev mode warns when it causes mass re-creation.</li>
        <li><code>track fn($index, item)</code>: a function call is also allowed when you need a composite key.</li>
      </ul>` },
    { h: 'Why track matters: DOM reuse', p: `
      <p>Each iteration is an <b>embedded view</b> (a small template instance with its own DOM nodes, bindings and child components). After the collection changes, Angular wants to turn the old list of views into the new list with the fewest operations. The key from <code>track</code> is how it matches old views to new items:</p>
      <table><tr><th>Situation</th><th>With a good key</th><th>With the wrong key</th></tr>
      <tr><td>Item reordered</td><td>View is <b>moved</b> in the DOM, state (focus, typed text, animation) travels with it</td><td>View stays; its bindings are rewritten with a different item, so typed text and child state stay in the wrong row</td></tr>
      <tr><td>Item removed</td><td>That one view is destroyed</td><td>Last view destroyed, others re-bound</td></tr>
      <tr><td>Data re-fetched (new objects, same ids)</td><td>Views reused, only changed bindings update</td><td>(<code>track item</code>) every view destroyed and rebuilt: DOM thrash, lost focus, lost scroll</td></tr></table>
      <p>If two items return the same key, Angular warns in dev mode (duplicate keys) because it cannot match them reliably.</p>` },
    { h: 'How it works inside', p: `
      <p><b>@if / @switch</b> compile to a single <code>ɵɵconditional</code> instruction per block group. In the creation pass, each branch becomes its own template function (an embedded view definition). In the update pass the instruction evaluates the condition, <b>chooses a branch index</b> (or none), and the runtime keeps exactly one embedded view in an internal container: if the index changed, the old view is destroyed and the new one created; if it is the same branch, nothing is recreated and its bindings are simply refreshed with the rest of the parent.</p>
      <p><b>@for</b> compiles to <code>ɵɵrepeaterCreate</code> (creation: registers the item template, the track function and the empty template) and <code>ɵɵrepeater(collection)</code> (update). Inside, a reconcile algorithm walks the old views and new items together from both ends, then uses a key map for what is left in the middle, deciding for each key: reuse in place, <b>move</b>, <b>create</b> or <b>destroy</b>. The track expression is compiled to a function; the common cases <code>track $index</code> and <code>track item</code> use dedicated fast helpers (<code>ɵɵrepeaterTrackByIndex</code>, <code>ɵɵrepeaterTrackByIdentity</code>).</p>
      <p>When a view is reused with a new item, only its context (<code>$implicit</code>, <code>$index</code>...) is updated, and the normal binding comparison then decides which DOM writes happen. So reuse is cheap even when the data changed.</p>
      <p class="note">Blocks are also a hydration-friendly structure: the compiler knows the exact branches, so server-rendered DOM can be matched without the heuristics <code>*ngIf</code> needed.</p>` },
    { h: '@switch', p: `
      <pre><code>@switch (status()) {
  @case ('paid')     { &lt;span class="ok"&gt;Paid&lt;/span&gt; }
  @case ('pending')  { &lt;span class="wait"&gt;Pending&lt;/span&gt; }
  @default           { &lt;span class="bad"&gt;Unknown&lt;/span&gt; }
}</code></pre>
      <p>Cases are compared with strict equality (<code>===</code>), only one branch renders, there is no fall-through and no <code>break</code>. With a union type <code>'paid' | 'pending'</code> the type-checker can flag a missing case when you omit <code>@default</code> in recent versions (exhaustive checking support has been improving; check your version). For many cases consider a lookup object or component map instead.</p>` },
    { h: 'Legacy: *ngIf, *ngFor, ngSwitch and the migration', p: `
      <table><tr><th>Legacy</th><th>Modern</th></tr>
      <tr><td><code>&lt;div *ngIf="a; else b"&gt;</code> + <code>&lt;ng-template #b&gt;</code></td><td><code>@if (a) {...} @else {...}</code></td></tr>
      <tr><td><code>*ngFor="let x of xs; trackBy: fn; let i = index"</code></td><td><code>@for (x of xs; track x.id; let i = $index)</code></td></tr>
      <tr><td><code>[ngSwitch]</code>, <code>*ngSwitchCase</code>, <code>*ngSwitchDefault</code></td><td><code>@switch</code>, <code>@case</code>, <code>@default</code></td></tr>
      <tr><td>Import <code>NgIf</code>, <code>NgForOf</code>, <code>NgSwitch...</code> or <code>CommonModule</code></td><td>Nothing to import</td></tr></table>
      <p>The structural directives are still exported and working, and the Angular team has deprecated them in recent versions in favour of blocks; expect them to remain for a while for compatibility. To migrate a project:</p>
      <pre><code>ng generate @angular/core:control-flow            # prompts for the path
ng generate @angular/core:control-flow --path=src/app/legacy</code></pre>
      <p>Review the diff: the schematic adds <code>track</code> using the old <code>trackBy</code> function or <code>$index</code> as a safe default, which you should then improve to a real id. Remove now-unused <code>NgIf</code>/<code>NgFor</code>/<code>CommonModule</code> imports (the schematic can clean them; lint rules also report them).</p>` },
    { h: 'Choosing between "not rendered" and "hidden"', p: `
      <p>Blocks <b>destroy</b> the content when the condition is false: its component instances are destroyed (cleanup runs), their state is lost, inputs are re-set on recreation. CSS hiding keeps everything alive.</p>
      <table><tr><th></th><th><code>@if</code></th><th><code>[hidden]</code> / CSS class</th></tr>
      <tr><td>DOM / component state</td><td>Destroyed and recreated</td><td>Kept</td></tr>
      <tr><td>Initial cost when hidden</td><td>None</td><td>Full creation</td></tr>
      <tr><td>Change detection while hidden</td><td>None</td><td>Still checked</td></tr>
      <tr><td>Good for</td><td>Dialogs, tabs with heavy content, permissions</td><td>Tabs that must keep scroll or form state, instant toggles</td></tr></table>
      <p>For delayed loading of heavy parts use <code>@defer</code> (see the Defer chapter); it is a control-flow-like block with triggers.</p>` },
  ],
  terms: [
    ['Control flow block', 'Built-in template syntax (<code>@if</code>, <code>@for</code>, <code>@switch</code>) compiled directly, without directives.'],
    ['Embedded view', 'A template instance created from an <code>ng-template</code> or a block branch, with its own nodes, bindings and context.'],
    ['track expression', 'The expression in <code>@for</code> that returns an identity key for each item, used to match old and new views.'],
    ['$index / $count', 'Implicit <code>@for</code> variables: current position and total length.'],
    ['@empty', 'Block rendered by <code>@for</code> when the collection is null, undefined or empty.'],
    ['@else if', 'Additional condition branch in an <code>@if</code> chain.'],
    ['Alias (as)', '<code>@if (expr; as x)</code> stores the truthy value of the expression in <code>x</code> inside the block.'],
    ['Reconciliation', 'Matching old views to new items by key and applying the fewest create, move and destroy operations.'],
    ['ɵɵconditional', 'Internal instruction that picks which branch of an @if/@switch should have a live view.'],
    ['ɵɵrepeater', 'Internal instruction that updates the views of an @for loop from the current collection.'],
    ['trackBy', 'The legacy <code>*ngFor</code> option, a function of (index, item), now replaced by the track expression.'],
    ['Control-flow schematic', '<code>ng generate @angular/core:control-flow</code>: automated migration from structural directives to blocks.'],
    ['Narrowing', 'TypeScript removing null/undefined inside a block because the condition proved it.'],
  ],
  links: [
    ['angular.dev: Control flow', 'https://angular.dev/guide/templates/control-flow'],
    ['angular.dev: Migrating to built-in control flow', 'https://angular.dev/reference/migrations/control-flow'],
    ['angular.dev: @defer', 'https://angular.dev/guide/templates/defer'],
    ['angular.dev: Variables', 'https://angular.dev/guide/templates/variables'],
  ],
  related: ['templates', 'projection-lifecycle', 'defer-lazy', 'performance'],

  arch: [
    {
      id: 'foreach', title: '@for reconciliation', vb: [360, 560],
      desc: 'A new array arrives. Angular computes the <b>key</b> of each item with the <code>track</code> expression and matches it against the keys of existing views. Most matches are <b>reused</b>, some are created or destroyed. With a bad track expression, almost everything is created and destroyed.',
      normal: 'Normal (track by id): mostly reuse, a few creates and destroys.',
      labels: { sent: 'updates', done: 'rows done', waiting: 'waiting', retry: 'retries', dlq: 'destroyed', failed: 'dropped' },
      zones: [{ label: 'ɵɵrepeater', x: 8, y: 180, w: 344, h: 230, tone: 'sec' }],
      nodes: [
        { id: 'src', label: 'New array', sub: 'signal.set(list)', icon: '📋', x: 180, y: 40, kind: 'source', rate: 1.5,
          info: { what: 'The collection expression yields a new array or iterable (from an API, a filter, a user action).' } },
        { id: 'cd', label: 'Change detect', sub: 'update pass', icon: '🔄', x: 180, y: 115, queue: true, qmax: 20, conc: 2, cap: 4,
          info: { what: 'The parent view update runs and reaches the <code>ɵɵrepeater</code> instruction.' } },
        { id: 'keys', label: 'Compute keys', sub: 'track expression', icon: '🔑', x: 180, y: 200, conc: 4, cap: 10,
          info: { what: 'The compiled track function is called per item. Cheap for <code>$index</code> and identity.', breaks: ['Duplicate keys: dev warning and wrong matching', 'Fresh object identities with <code>track item</code> never match'] } },
        { id: 'diff', label: 'Reconcile', sub: 'match old and new', icon: '🧩', x: 180, y: 280, kind: 'sec', conc: 3, cap: 6,
          info: { what: 'Walks heads and tails, then uses a key map for the middle.', see: 'compiler-ivy' } },
        { id: 'reuse', label: 'Reuse view', sub: 'update context', icon: '♻️', x: 70, y: 370, w: 96, conc: 8, cap: 20,
          info: { what: 'The existing embedded view stays; its <code>$implicit</code> and <code>$index</code> are refreshed and bindings re-compared. Moved views are re-inserted in the DOM, not rebuilt.' } },
        { id: 'create', label: 'Create view', sub: 'new DOM + child', icon: '🆕', x: 180, y: 370, w: 96, conc: 2, cap: 3, maxWait: 10,
          info: { what: 'A new embedded view: create nodes, instantiate child components, run their first render. The expensive path.' } },
        { id: 'destroy', label: 'Destroy view', sub: 'cleanup, remove', icon: '🗑️', x: 290, y: 370, w: 96, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'The view\'s DOM is removed and <code>ngOnDestroy</code>/<code>DestroyRef</code> callbacks of its children run.' } },
        { id: 'dom', label: 'DOM', sub: 'final list', icon: '🖥️', x: 180, y: 480, kind: 'store', w: 110, conc: 10, cap: 30,
          info: { what: 'The rendered rows, in the new order.' } },
      ],
      links: [
        { from: 'src', to: 'cd' },
        { from: 'cd', to: 'keys' },
        { from: 'keys', to: 'diff' },
        { from: 'diff', to: 'reuse', w: 8, label: 'same key' },
        { from: 'diff', to: 'create', w: 2, label: 'new key' },
        { from: 'diff', to: 'destroy', w: 1, label: 'gone' },
        { from: 'reuse', to: 'dom' },
        { from: 'create', to: 'dom' },
      ],
      scenarios: [
        { id: 'reload', label: 'Bad track: reload', load: 3, slow: { create: 0.12 }, desc: '<b>Simulates <code>track item</code> with objects re-fetched on every poll.</b> Every item looks new, so the expensive <i>Create view</i> path is overloaded (it is slow here) while destroys pile up. Switch to <code>track item.id</code>.' },
        { id: 'big', label: 'Huge list ×4', load: 4, desc: '<b>Four times more updates.</b> Even with reuse, the reconcile step and the CD queue become the narrow part. Use pagination, virtual scrolling (CDK) or <code>@defer</code> for off-screen parts.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Reordering a list with track item.id', diagram: 'foreach',
      steps: [
        { t: 'New array arrives', links: ['src>cd'], d: '<p>A sort button runs <code>items.update(l =&gt; [...l].sort(byPrice))</code>. A new array reference is written to the signal, which marks the view dirty.</p>' },
        { t: 'Change detection reaches the repeater', links: ['cd>keys'], d: '<p>The update block calls <code>ɵɵrepeater(items())</code>. Angular iterates the collection once.</p>' },
        { t: 'Keys are computed', nodes: ['keys'], d: '<p>For every item the compiled track function returns <code>item.id</code>. Ids are unique, so the key map is reliable.</p>', tip: 'Ids from your API or database are ideal keys.' },
        { t: 'Old views are matched to keys', links: ['keys>diff'], d: '<p>Angular compares the previous key sequence with the new one. Same keys in a new order mean <b>moves</b>, not creations.</p>' },
        { t: 'Reuse and move', links: ['diff>reuse', 'reuse>dom'], d: '<p>Each matching view is kept; moved views are re-inserted in their new position. Typed text, focus, scroll position and child component state travel with the row. Only the context (<code>$index</code>) is refreshed.</p>' },
        { t: 'Create and destroy only the difference', links: ['diff>create', 'diff>destroy', 'create>dom'], d: '<p>A new product gets a new view; a deleted one has its view destroyed and its <code>DestroyRef</code> callbacks run.</p>', warn: 'With <code>track $index</code> a sort would rebind every row to a different item instead: fast, but input state ends up in the wrong rows.' },
      ],
    },
  ],

  options: {
    intro: 'Which <b>track</b> expression and which syntax to use. Blocks (<code>@for</code>) are the modern default; the choice of key is the real decision.',
    cols: ['', 'track item.id', 'track $index', 'track item (identity)', 'Legacy *ngFor (+ trackBy)', 'Virtual scroll (CDK)'],
    rows: [
      ['Reorder / insert', 'Moves views, state follows item', 'Rebinds every view after the change', 'Moves views if same objects', 'Same as identity unless trackBy', 'Only visible rows rendered'],
      ['Data re-fetched', 'Views reused', 'Views reused (positionally)', 'All views recreated', 'All recreated by default', 'Reused'],
      ['Needs unique key', 'Yes', 'No', 'No', 'Optional', 'Yes (trackBy)'],
      ['Best for', 'Almost all lists from a server', 'Static lists, chips, skeletons', 'Lists of strings/numbers', 'Legacy code only', '1,000+ rows'],
      ['Risk', 'Duplicate ids', 'State on wrong rows', 'DOM thrash, lost focus', 'Silent perf problems', 'Extra complexity, fixed row height'],
    ],
    best: [
      { name: '@for + track item.id', when: 'Default for any list with an id. Safe for reorder, insert and refetch.' },
      { name: '@for + track $index', when: 'The list is static or only appended to, and rows hold no local state.' },
      { name: 'track item', when: 'Primitives (strings, numbers) or objects whose reference you keep stable.' },
      { name: 'Virtual scrolling', when: 'Thousands of rows: render only the visible window (<code>@angular/cdk/scrolling</code>).' },
      { name: '*ngFor', when: 'Only if you cannot migrate yet; run the schematic when you can.' },
    ],
  },
  decide: {
    title: 'How do I render this list?', start: 'q1',
    nodes: {
      q1: { q: 'More than about 1,000 rows visible in scrolling content?', a: [['Yes', 'rVirtual'], ['No', 'q2']] },
      q2: { q: 'Do items have a stable unique id?', a: [['Yes', 'rId'], ['No', 'q3']] },
      q3: { q: 'Are the items primitives (strings, numbers) or objects kept by reference?', a: [['Yes', 'rItem'], ['No', 'q4']] },
      q4: { q: 'Is the list static (never reordered or inserted into) and rows hold no state?', a: [['Yes', 'rIndex'], ['No', 'rAddId']] },
      rVirtual: { r: 'CDK virtual scroll with <code>@for</code> and a track id', why: 'Renders only visible rows so the DOM stays small.' },
      rId: { r: '<code>@for (x of xs; track x.id)</code>', why: 'Stable identity: reuse, move and preserve state.' },
      rItem: { r: '<code>@for (x of xs; track x)</code>', why: 'Identity is the value itself; no extra id needed.' },
      rIndex: { r: '<code>@for (x of xs; track $index)</code>', why: 'Cheapest and safe because nothing reorders.' },
      rAddId: { r: 'Add an id to your data, then track it', why: 'Generate one when you load the data (a client uuid) rather than tracking by index.' },
    },
  },

  cost: {
    intro: 'A rough <b>render budget</b> for a list refresh (for example polling an API every few seconds). Compare tracking strategies for the same data.',
    measure: { suffix: ' ms', per: ' per refresh', unit: 'ms' },
    inputs: [
      { id: 'rows', label: 'Rows in the list', min: 10, max: 5000, val: 500, log: true, unit: '' },
      { id: 'changed', label: 'Rows whose data really changed', min: 0, max: 100, val: 5, unit: '%' },
      { id: 'create', label: 'Cost to create one row (DOM + child components)', min: 0.01, max: 1, val: 0.08, unit: 'ms' },
    ],
    plans: [
      { name: 'track item.id', note: 'reuse all rows, update changed ones', items: [
        { label: 'Key matching', unit: 'ms', price: 0.001, qty: v => v.rows },
        { label: 'Rewrite changed bindings (about 0.01 ms per row)', unit: 'ms', price: 0.01, qty: v => v.rows * v.changed / 100 },
      ] },
      { name: 'track $index', note: 'positionally reused', items: [
        { label: 'Key matching (cheapest)', unit: 'ms', price: 0.0003, qty: v => v.rows },
        { label: 'Rewrite changed bindings', unit: 'ms', price: 0.01, qty: v => v.rows * v.changed / 100 },
      ] },
      { name: 'track item (new objects every time)', note: 'every row destroyed and created', noBest: true, items: [
        { label: 'Destroy rows (about 0.03 ms each)', unit: 'ms', price: 0.03, qty: v => v.rows },
        { label: 'Create rows', unit: 'row', price: 1, qty: v => v.rows * v.create },
      ] },
    ],
    tips: [
      'The numbers are order-of-magnitude estimates; profile with Angular DevTools or the Chrome Performance panel.',
      'A pure tracking fix (<code>track item.id</code>) often removes the biggest cost on polled lists.',
      'Add CDK virtual scroll once rows exceed what fits on a few screens.',
      'Keep row components OnPush and their templates light; creation cost is per row.',
    ],
  },

  build: {
    intro: 'Build a <b>sortable order list</b> with <code>@for</code>, <code>@empty</code>, <code>@switch</code> status badges, then migrate a legacy template with the schematic.',
    arch: 'Standalone <code>OrderList</code> with a signal of orders, a sort mode, and a status badge using <code>@switch</code>.',
    steps: [
      { t: 'Generate the component', shell: 'ng generate component orders/order-list' },
      { t: 'Component class', d: 'State is a signal; sorting is a <code>computed</code>.',
        code: `// order-list.ts
import { Component, ChangeDetectionStrategy, signal, computed } from '@angular/core';

type Status = 'paid' | 'pending' | 'failed';
interface Order { id: string; customer: string; total: number; status: Status; }

@Component({
  selector: 'app-order-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './order-list.html',
})
export class OrderList {
  orders = signal<Order[]>([
    { id: 'o1', customer: 'Asha', total: 40, status: 'paid' },
    { id: 'o2', customer: 'Ben', total: 15, status: 'pending' },
  ]);
  desc = signal(false);
  sorted = computed(() => [...this.orders()].sort((a, b) => (this.desc() ? b.total - a.total : a.total - b.total)));
}` },
      { t: 'Template with blocks', d: 'Track by id; the badge uses <code>@switch</code>; <code>@empty</code> handles no data.',
        code: `<!-- order-list.html -->
<button (click)="desc.set(!desc())">Sort {{ desc() ? 'ascending' : 'descending' }}</button>
<ul>
  @for (o of sorted(); track o.id; let last = $last) {
    <li>
      {{ o.customer }}: {{ o.total }}
      @switch (o.status) {
        @case ('paid') { <b>Paid</b> }
        @case ('pending') { <i>Pending</i> }
        @default { <u>Failed</u> }
      }
      @if (last) { <small>(last)</small> }
    </li>
  } @empty {
    <li>No orders.</li>
  }
</ul>` },
      { t: 'Migrate legacy templates', d: 'Run the schematic on a clean git tree, then replace automatic <code>track $index</code> with real ids.',
        shell: 'git status   # make sure the tree is clean\nng generate @angular/core:control-flow\ngit diff --stat\nng build' },
    ],
    verify: ['Sorting reorders rows; typed text inside a row input (if you add one) stays with its row.', 'Emptying <code>orders</code> shows "No orders."', 'No <code>NgIf</code>/<code>NgFor</code> imports remain after migration.'],
  },

  pitfalls: [
    { t: '@for without track', symptom: 'Compile error saying the @for loop must have a "track" expression.', cause: 'Track is mandatory.', fix: 'Add <code>track item.id</code> (or <code>$index</code> for static lists).' },
    { t: 'Duplicate keys', symptom: 'Console warning about duplicate keys; rows wrong after changes.', cause: 'Two items return the same track value.', fix: 'Track a unique field or a composite key function.' },
    { t: 'track item with fresh objects', symptom: 'List flickers on every poll; inputs lose focus; dev warning about re-creating the entire collection.', cause: 'API returns new object instances; identity never matches.', fix: '<code>track item.id</code>.' },
    { t: 'track $index with local state', symptom: 'After deleting row 2, typed text or expanded state appears on the wrong item.', cause: 'Views are reused by position.', fix: 'Track a stable id.' },
    { t: 'Using @if for visibility that must keep state', symptom: 'A tab\'s scroll position or form input resets every time you switch.', cause: 'The branch is destroyed when false.', fix: 'Keep it rendered and hide with a class/<code>[hidden]</code>, or store state in a service/signal.' },
    { t: 'Expecting fall-through in @switch', symptom: 'Two cases meant to share a branch only match one.', cause: 'There is no fall-through.', fix: 'Use an <code>@if</code> with <code>||</code>, or compute a category in the class.' },
    { t: 'Mutating the array in place', symptom: 'List does not refresh with OnPush.', cause: '<code>push()</code>/<code>splice()</code> keep the same reference.', fix: 'Replace the array: <code>list.update(l =&gt; [...l, x])</code>.' },
  ],
  checklist: [
    'Every <code>@for</code> tracks a stable unique id (or <code>$index</code> for static lists).',
    '<code>@empty</code> handles the no-data state with a real message.',
    'No leftover <code>NgIf</code>, <code>NgFor</code>, <code>NgSwitch</code> or <code>CommonModule</code> imports.',
    'Alias results with <code>@if (x; as y)</code> instead of repeating <code>x()</code>.',
    'Lists with thousands of rows use virtual scrolling or paging.',
    'Row components are OnPush with light templates.',
    'State that must survive hiding is not inside an <code>@if</code> branch.',
    'Schematic migration diff reviewed and tracks improved.',
  ],
  quiz: [
    { q: 'What does <code>track</code> do in <code>@for</code>?', a: ['Sorts the list', 'Gives each item an identity so views can be reused or moved', 'Subscribes to an observable', 'Limits the loop count'], c: 1, why: 'The key matches old views to new items during reconciliation.' },
    { q: 'You re-fetch the same orders every 5 seconds and use <code>track order</code>. What happens?', a: ['Rows are reused', 'Every row is destroyed and re-created', 'Compile error', 'Only the first row updates'], c: 1, why: 'New object instances have a new identity, so nothing matches.' },
    { q: 'Which variable tells you the total length inside @for?', a: ['<code>$length</code>', '<code>$count</code>', '<code>$total</code>', '<code>$size</code>'], c: 1, why: '<code>$count</code>, with <code>$index</code>, <code>$first</code>, <code>$last</code>, <code>$even</code>, <code>$odd</code>.' },
    { q: 'How does <code>@switch</code> compare values?', a: ['<code>==</code>', '<code>===</code>', 'By reference to an enum', 'With regex'], c: 1, why: 'Strict equality; there is no fall-through.' },
    { q: 'Command to migrate to control-flow blocks?', a: ['<code>ng update --control-flow</code>', '<code>ng generate @angular/core:control-flow</code>', '<code>ng migrate blocks</code>', 'npm run migrate'], c: 1, why: 'It is a schematic from <code>@angular/core</code>.' },
    { q: 'You need text typed into a row to stay with the row when sorting. Which track?', a: ['<code>$index</code>', '<code>item.id</code>', 'None needed', '<code>$even</code>'], c: 1, why: 'With a stable id the view (and its DOM state) is moved with the item.' },
    { q: 'What does <code>@if (user(); as u)</code> store in <code>u</code>?', a: ['<code>true</code>', 'The value of <code>user()</code>', 'The previous value', 'A signal'], c: 1, why: 'The alias holds the expression result and narrows its type.' },
  ],

  playground: [
    {
      title: 'track $index vs track id: where does typed text go?',
      desc: 'Two lists of the same items, each row with its own <b>uncontrolled</b> input. Type something in each row, then press <b>Reverse</b>. The left list reuses views by position (text stays in the slot), the right list moves views with their items (text follows). The Console shows how many row components were created.',
      try: ['Type different text in each row, then Reverse.', 'Click "Reload" to replace objects with copies: the id list keeps the rows, a third list tracked by item would recreate them.', 'Change the first list to <code>track item</code> and click Reload: watch the created counter jump.'],
      code: `import { Component, signal, input } from '@angular/core';

const created = { idx: 0, id: 0, ident: 0 };

@Component({
  selector: 'app-row',
  template: \`<label>{{ name() }} <input placeholder="type here"></label>\`,
})
class Row {
  name = input.required<string>();
  kind = input.required<'idx' | 'id' | 'ident'>();
  constructor() { queueMicrotask(() => { created[this.kind()]++; }); }
}

@Component({
  selector: 'app-root',
  imports: [Row],
  template: \`
    <button (click)="reverse()">Reverse</button> <button (click)="reload()">Reload (new objects)</button>
    <button (click)="show()">Show created counts</button> <small>{{ counts() }}</small>
    <div style="display:flex;gap:24px">
      <div><b>track $index</b>
        @for (p of items(); track $index) { <div><app-row [name]="p.name" kind="idx" /></div> }
      </div>
      <div><b>track p.id</b>
        @for (p of items(); track p.id) { <div><app-row [name]="p.name" kind="id" /></div> }
      </div>
      <div><b>track p (identity)</b>
        @for (p of items(); track p) { <div><app-row [name]="p.name" kind="ident" /></div> }
      </div>
    </div>
  \`,
})
export class App {
  items = signal([{ id: 1, name: 'Asha' }, { id: 2, name: 'Ben' }, { id: 3, name: 'Chen' }]);
  counts = signal('');
  reverse() { this.items.update(l => [...l].reverse()); }
  reload() { this.items.update(l => l.map(p => ({ ...p }))); }
  show() { this.counts.set('created: ' + JSON.stringify(created)); console.log(created); }
}` },
    {
      title: '@if / @else if / @else with as, @switch and @empty',
      desc: 'A tiny order viewer using every block. Notice the alias <code>as o</code> narrowing the nullable <code>order()</code>, the <code>@empty</code> fallback and <code>$first</code>/<code>$last</code>.',
      try: ['Click "Clear" to hit <code>@empty</code>.', 'Switch the status with the buttons.', 'Add another <code>@case</code>.'],
      code: `import { Component, signal } from '@angular/core';

type Status = 'paid' | 'pending' | 'failed';

@Component({
  selector: 'app-root',
  template: \`
    @if (order(); as o) {
      <h3>Order {{ o.id }}</h3>
      @switch (o.status) {
        @case ('paid') { <p>Paid. Thank you!</p> }
        @case ('pending') { <p>Waiting for payment...</p> }
        @default { <p>Payment failed.</p> }
      }
      <ul>
        @for (l of o.lines; track l.sku; let i = $index, first = $first, last = $last) {
          <li>{{ i + 1 }}. {{ l.name }} {{ first ? '(first)' : '' }}{{ last ? '(last)' : '' }}</li>
        } @empty { <li>No lines.</li> }
      </ul>
    } @else if (loading()) {
      <p>Loading...</p>
    } @else {
      <p>No order.</p>
    }
    <button (click)="set('paid')">paid</button> <button (click)="set('pending')">pending</button>
    <button (click)="set('failed')">failed</button> <button (click)="order.set(null)">Clear</button>
  \`,
})
export class App {
  loading = signal(false);
  order = signal<{ id: string; status: Status; lines: { sku: string; name: string }[] } | null>({
    id: 'A-100', status: 'pending', lines: [{ sku: 'm', name: 'Mug' }, { sku: 'l', name: 'Lamp' }],
  });
  set(s: Status) { this.order.update(o => (o ? { ...o, status: s } : o)); }
}` },
    {
      title: 'Legacy *ngIf / *ngFor next to blocks',
      desc: 'The same output with the legacy directives (which need imports) and with built-in blocks (no imports). Use this to recognise old code when reading it.',
      try: ['Remove <code>NgIf</code> from imports and read the compile error.', 'Add <code>trackBy</code> to the legacy loop.', 'Compare how much shorter the block version is.'],
      code: `import { Component, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [NgIf, NgFor],
  template: \`
    <h4>Legacy</h4>
    <ul *ngIf="items().length; else none"><li *ngFor="let x of items(); let i = index; trackBy: byId">{{ i }}: {{ x.n }}</li></ul>
    <ng-template #none><p>empty</p></ng-template>
    <h4>Blocks</h4>
    @if (items().length) { <ul>@for (x of items(); track x.id; let i = $index) { <li>{{ i }}: {{ x.n }}</li> }</ul> } @else { <p>empty</p> }
    <button (click)="items.set([])">clear</button>
  \`,
})
export class App {
  items = signal([{ id: 1, n: 'a' }, { id: 2, n: 'b' }]);
  byId(i: number, x: { id: number }) { return x.id; }
}` },
  ],
});

BOOK.add({
  id: 'projection-lifecycle', part: 2, order: 4, icon: '🔄', minutes: 45,
  title: 'Content projection & lifecycle',
  tagline: 'ng-content slots, ng-template outlets, content vs view queries, the exact lifecycle hook order, DestroyRef and afterNextRender.',
  summary: '<b>Content projection</b> lets a parent hand <i>markup</i> to a component, which places it in <code>&lt;ng-content&gt;</code> slots. The <b>lifecycle</b> is the ordered set of moments Angular calls your code: creation, input changes, checks, DOM ready, destruction. Modern Angular keeps the hooks for compatibility but pushes you toward <b>signals</b>, <code>DestroyRef</code> and <code>afterNextRender</code>.',
  analogy: 'Projection is a <b>picture frame with openings</b>. The frame (component) decides the layout and the number of openings (slots); the photographer (parent) decides which photo goes in each. The lifecycle is the <b>life of the exhibition</b>: building the frame, hanging it, re-checking the lighting every day, and finally taking it down and cleaning up.',
  points: [
    '<code>&lt;ng-content&gt;</code> marks where projected content appears. Use <code>select="..."</code> for named slots, <code>ngProjectAs</code> to disguise an element, and put default text inside the tag as <b>fallback content</b>.',
    'Projected content is <b>created by the parent</b> (in the parent\'s context, with the parent\'s injector and styles) even if the slot is never displayed. For lazy content pass an <code>&lt;ng-template&gt;</code> instead.',
    '<code>&lt;ng-template&gt;</code> + <code>ngTemplateOutlet</code> renders a template on demand with a <b>context</b> (<code>$implicit</code> and named values); it is how components let callers customise each row.',
    '<b>Content queries</b> (<code>contentChild</code>, <code>contentChildren</code>) look at projected content; <b>view queries</b> (<code>viewChild</code>, <code>viewChildren</code>) look at the component\'s own template.',
    'Hook order for one component: constructor, <code>ngOnChanges</code>, <code>ngOnInit</code>, <code>ngDoCheck</code>, <code>ngAfterContentInit/Checked</code>, <code>ngAfterViewInit/Checked</code>, ... <code>ngOnDestroy</code>.',
    'Clean up with <code>inject(DestroyRef).onDestroy(...)</code> or <code>takeUntilDestroyed</code>; touch the DOM after rendering with <code>afterNextRender</code> / <code>afterEveryRender</code>, never in the constructor.',
    'Prefer <code>computed</code>/<code>effect</code>/<code>linkedSignal</code> over <code>ngOnChanges</code>, and <code>afterNextRender</code> over <code>ngAfterViewInit</code> for browser-only DOM work (it also skips the server).',
  ],
  read: [
    { h: 'ng-content: single slot, multi-slot, fallback', p: `
      <pre><code>// card.ts
@Component({
  selector: 'app-card',
  template: \`
    &lt;header&gt;&lt;ng-content select="[card-title]"&gt;Untitled&lt;/ng-content&gt;&lt;/header&gt;   &lt;!-- slot + fallback --&gt;
    &lt;section&gt;&lt;ng-content /&gt;&lt;/section&gt;                                         &lt;!-- default slot: everything else --&gt;
    &lt;footer&gt;&lt;ng-content select="app-card-actions, [card-actions]" /&gt;&lt;/footer&gt;
  \`,
})
export class Card {}

// usage
&lt;app-card&gt;
  &lt;h3 card-title&gt;Order 42&lt;/h3&gt;
  &lt;p&gt;Two items, shipped today.&lt;/p&gt;
  &lt;button card-actions&gt;Track&lt;/button&gt;
&lt;/app-card&gt;</code></pre>
      <ul>
        <li><b><code>select</code></b> takes a CSS selector: element (<code>h3</code>), class (<code>.x</code>), attribute (<code>[card-title]</code>, <code>[a=b]</code>), <code>:not(...)</code> and comma lists. Nodes matching no slot go to the slot without <code>select</code>; if there is none they are not rendered.</li>
        <li><b>Fallback content</b> (default markup inside <code>&lt;ng-content&gt;</code>) shows only when nothing was projected into that slot. Supported in recent versions (v18+).</li>
        <li><b><code>ngProjectAs="[card-title]"</code></b> lets a wrapper element (<code>&lt;ng-container ngProjectAs="[card-title]"&gt;</code>) match a slot it would not match otherwise, because <code>select</code> only looks at the <i>top-level</i> nodes passed in.</li>
        <li>You cannot put one <code>&lt;ng-content&gt;</code> inside an <code>@if</code> and expect lazy content: the content already exists. And rendering the same slot twice only shows it in the last place.</li>
      </ul>` },
    { h: 'How projection works inside', p: `
      <p>Projection is resolved at <b>compile time and creation time</b>, not by moving DOM at runtime:</p>
      <ol>
        <li>The compiler of the <i>host component</i> (Card) collects its <code>&lt;ng-content&gt;</code> tags and their selectors into a projection definition (<code>ɵɵprojectionDef</code>), giving each slot an index.</li>
        <li>The compiler of the <i>parent</i> (the template using <code>&lt;app-card&gt;</code>) knows the child nodes of that tag. For each, it decides at compile time which slot it belongs to (by matching selectors) and emits them as that element's <b>projectable nodes</b>.</li>
        <li>At runtime the parent's creation pass <b>creates all the child nodes</b> (elements, text, even child components) in the <b>parent's view</b>, bound to the <b>parent's component instance</b>. They are not yet attached anywhere visible.</li>
        <li>When the Card view is created, each <code>&lt;ng-content&gt;</code> is the instruction <code>ɵɵprojection(slotIndex)</code>, which <b>appends</b> the already created nodes of that slot into the Card's DOM.</li>
      </ol>
      <p>Consequences: projected expressions evaluate against the <b>parent</b> (<code>{{ order.id }}</code> means the parent's order); projected component instances are created even if the slot is not shown, and their change detection belongs to the parent view; <code>ElementRef</code>s of projected nodes exist from the start; styles of the parent (not Card) scope projected markup.</p>
      <p class="note">If you want content created only when needed (tabs, accordions, dialogs), pass an <code>&lt;ng-template&gt;</code> and instantiate it with <code>ngTemplateOutlet</code> or <code>ViewContainerRef</code>. That is the only lazy projection mechanism.</p>` },
    { h: 'ng-template and ngTemplateOutlet', p: `
      <p><code>&lt;ng-template&gt;</code> compiles its content into a template function but renders <b>nothing</b>. Anyone holding its <code>TemplateRef</code> can stamp out an <b>embedded view</b> from it, as many times as they like, each with its own context object.</p>
      <pre><code>// list.ts: the list owns the loop, the caller owns the look of a row
@Component({
  selector: 'app-list',
  imports: [NgTemplateOutlet],
  template: \`
    @for (item of items(); track item.id) {
      &lt;ng-container [ngTemplateOutlet]="row() ?? plain" [ngTemplateOutletContext]="{ $implicit: item, index: $index }" /&gt;
    }
    &lt;ng-template #plain let-item&gt;{{ item.name }}&lt;/ng-template&gt;
  \`,
})
export class List {
  items = input.required&lt;{ id: number; name: string }[]&gt;();
  row = contentChild(TemplateRef);          // the caller's &lt;ng-template&gt;
}

// usage
&lt;app-list [items]="products()"&gt;
  &lt;ng-template let-p let-i="index"&gt;&lt;b&gt;{{ i + 1 }}.&lt;/b&gt; {{ p.name }}&lt;/ng-template&gt;
&lt;/app-list&gt;</code></pre>
      <p><code>let-p</code> binds the <code>$implicit</code> key; <code>let-i="index"</code> binds the named key <code>index</code>. <code>NgTemplateOutlet</code> also accepts <code>ngTemplateOutletInjector</code> to give the embedded view a custom injector. <code>&lt;ng-container&gt;</code> is an invisible grouping element: no DOM node, handy to host an outlet or a structural directive.</p>
      <p>Related: <code>NgComponentOutlet</code> renders a component class chosen at runtime, and <code>createComponent()</code> with <code>ViewContainerRef</code> does it imperatively.</p>` },
    { h: 'Content children vs view children (queries)', p: `
      <table><tr><th></th><th>View query</th><th>Content query</th></tr>
      <tr><td>Looks at</td><td>The component\'s <b>own template</b></td><td>Nodes <b>projected</b> into the component by its parent</td></tr>
      <tr><td>Signal API</td><td><code>viewChild()</code>, <code>viewChildren()</code></td><td><code>contentChild()</code>, <code>contentChildren()</code></td></tr>
      <tr><td>Decorators (legacy)</td><td><code>@ViewChild</code>, <code>@ViewChildren</code></td><td><code>@ContentChild</code>, <code>@ContentChildren</code></td></tr>
      <tr><td>Hook when results are first final (decorator API)</td><td><code>ngAfterViewInit</code></td><td><code>ngAfterContentInit</code></td></tr>
      <tr><td>Predicate</td><td>Component/directive class, <code>TemplateRef</code>, or a <code>#ref</code> name string</td><td>Same</td></tr></table>
      <pre><code>export class Tabs {
  panes = contentChildren(Pane);                         // Signal&lt;readonly Pane[]&gt;
  active = signal(0);
  current = computed(() =&gt; this.panes()[this.active()]);   // reactive, no hook needed
  box = viewChild&lt;ElementRef&lt;HTMLElement&gt;&gt;('box');         // Signal&lt;ElementRef | undefined&gt;
  boxRequired = viewChild.required&lt;ElementRef&gt;('box');   // throws if absent
}</code></pre>
      <p>Signal queries are <b>reactive</b>: read them in <code>computed</code>/<code>effect</code>/template and they update when the matched set changes. There is no need to wait for a hook; <code>contentChildren(Pane, { descendants: true })</code> controls whether nested descendants are included (the default for <code>contentChildren</code> is direct children only).</p>` },
    { h: 'Lifecycle hooks: the order', p: `
      <table><tr><th>#</th><th>Hook</th><th>When</th><th>Typical use</th></tr>
      <tr><td>1</td><td><code>constructor</code></td><td>Instance created; <code>inject()</code> available; inputs not set</td><td>DI, create signals, <code>effect</code>s, subscribe with <code>takeUntilDestroyed</code></td></tr>
      <tr><td>2</td><td><code>ngOnChanges</code></td><td>Before <code>ngOnInit</code> and whenever a bound <i>decorator</i> input changes (with <code>SimpleChanges</code>)</td><td>React to input changes. With signal inputs prefer <code>computed</code>/<code>effect</code></td></tr>
      <tr><td>3</td><td><code>ngOnInit</code></td><td>Once, after the first inputs are set</td><td>Initial setup that needs inputs (legacy style; often replaced by <code>computed</code> or <code>resource</code>)</td></tr>
      <tr><td>4</td><td><code>ngDoCheck</code></td><td>Every change detection pass of this component</td><td>Custom dirty checks (rare)</td></tr>
      <tr><td>5</td><td><code>ngAfterContentInit</code></td><td>Once, after projected content is initialised</td><td>Work with <code>@ContentChild</code> results</td></tr>
      <tr><td>6</td><td><code>ngAfterContentChecked</code></td><td>After every check of projected content</td><td>Rare</td></tr>
      <tr><td>7</td><td><code>ngAfterViewInit</code></td><td>Once, after the component\'s view and child views are initialised</td><td>Legacy place for DOM access and <code>@ViewChild</code></td></tr>
      <tr><td>8</td><td><code>ngAfterViewChecked</code></td><td>After every check of the view</td><td>Rare</td></tr>
      <tr><td>9</td><td><code>ngOnDestroy</code></td><td>Just before removal</td><td>Cleanup; prefer <code>DestroyRef</code></td></tr></table>
      <p><b>Parent and child order.</b> On the first pass: parent constructor, then (as the parent template is created) the child constructor, then parent's update pass sets the child inputs: child <code>ngOnChanges</code>, <code>ngOnInit</code>, <code>ngDoCheck</code>; then the content hooks, then the child's own view is refreshed (grandchildren go through the same steps), and finally <code>ngAfterViewInit</code>/<code>ngAfterViewChecked</code>. A child's <code>AfterView</code> hooks therefore fire <b>before</b> its parent's. On destruction, <code>ngOnDestroy</code> runs for the removed tree.</p>
      <p>Signal inputs, <code>model()</code> and <code>effect</code> do not replace the hooks one-to-one, but they remove most reasons to use <code>ngOnChanges</code>, <code>ngOnInit</code> and <code>ngDoCheck</code>.</p>` },
    { h: 'DestroyRef, afterNextRender and afterEveryRender', p: `
      <p><b>DestroyRef</b> is an injectable that fires callbacks when the owning scope (component, directive, injector) is destroyed. It works in any injection context, including inside services and helper functions, which <code>ngOnDestroy</code> cannot.</p>
      <pre><code>export class Ticker {
  private destroyRef = inject(DestroyRef);
  constructor() {
    const id = setInterval(() =&gt; this.tick(), 1000);
    this.destroyRef.onDestroy(() =&gt; clearInterval(id));          // registered right next to creation
    interval(5000).pipe(takeUntilDestroyed()).subscribe(...);     // from rxjs-interop
  }
}</code></pre>
      <p><b>Render callbacks</b> run after Angular has finished updating the DOM, <b>only in the browser</b> (never during SSR), and need an injection context (constructor or field initialiser) or an explicit <code>{ injector }</code>:</p>
      <table><tr><th>API</th><th>Runs</th><th>Use</th></tr>
      <tr><td><code>afterNextRender(cb)</code></td><td>Once, after the next render</td><td>Focus an input, init a chart or map library, measure size once</td></tr>
      <tr><td><code>afterEveryRender(cb)</code></td><td>After every render</td><td>Keep a third-party widget in sync; keep cheap</td></tr>
      <tr><td><code>afterRenderEffect(cb)</code></td><td>After render, re-runs only when the signals it reads change</td><td>Signal-driven DOM sync with phases</td></tr></table>
      <pre><code>constructor() {
  afterNextRender({
    earlyRead: () =&gt; this.box().nativeElement.offsetWidth,         // read layout first
    write: (width) =&gt; { this.chart.resize(width); },               // then write
  });
}</code></pre>
      <p>Callbacks can be given as a single function or as a <b>phase spec</b> with <code>earlyRead</code>, <code>write</code>, <code>mixedReadWrite</code>, <code>read</code>; all components' phases run in that order so reading after writing (layout thrash) is avoided. The return value of one phase is passed to the next. Never change signals that feed the template in a way that forces endless re-renders.</p>` },
    { h: 'Hooks vs signals and effects: approaches', p: `
      <table><tr><th>You want to...</th><th>Legacy hook</th><th>Modern approach</th></tr>
      <tr><td>Derive data from inputs</td><td><code>ngOnChanges</code></td><td><code>computed(() =&gt; f(this.input()))</code></td></tr>
      <tr><td>Reset local state when an input changes</td><td><code>ngOnChanges</code> + assignment</td><td><code>linkedSignal</code></td></tr>
      <tr><td>Load data when an input changes</td><td><code>ngOnInit</code>/<code>ngOnChanges</code> + subscribe</td><td><code>resource</code> / <code>httpResource</code> with signal params</td></tr>
      <tr><td>Side effect when a signal changes (log, sync to storage)</td><td><code>ngDoCheck</code>/<code>ngOnChanges</code></td><td><code>effect()</code> (for work that is not DOM)</td></tr>
      <tr><td>Touch DOM once it exists</td><td><code>ngAfterViewInit</code></td><td><code>afterNextRender</code></td></tr>
      <tr><td>React to projected children changing</td><td><code>ngAfterContentChecked</code></td><td><code>contentChildren()</code> signal + <code>computed</code></td></tr>
      <tr><td>Clean up</td><td><code>ngOnDestroy</code></td><td><code>inject(DestroyRef).onDestroy</code>, <code>takeUntilDestroyed</code>, effect cleanup function</td></tr></table>
      <p class="note">Effects are for syncing to the <i>outside world</i> (storage, logging, a canvas). Setting another signal inside an effect to "derive" state is a smell: use <code>computed</code> or <code>linkedSignal</code>. In recent versions effects belonging to a component run during change detection, before that component\'s template is checked (check the effect docs for the exact timing in your version).</p>` },
    { h: 'Component styling and DI with projection', p: `
      <ul>
        <li><b>Styles.</b> Projected markup carries the <i>parent\'s</i> scope attribute. Card\'s CSS will not style <code>&lt;h3 card-title&gt;</code>. Style projected markup from the parent, give Card CSS custom properties the parent can set, or use <code>::slotted()</code> when Card uses ShadowDom encapsulation.</li>
        <li><b>DI.</b> Projected components look up the injector tree <b>via the parent\'s element tree</b> in the declaration site, but a directive on <code>&lt;app-card&gt;</code> is reachable from its content with <code>inject(Card)</code> because the content element sits inside the card element in the node tree. <code>viewProviders</code> of Card are <b>not</b> visible to projected content; <code>providers</code> are.</li>
        <li><b>Change detection.</b> A projected component is checked with its declaring (parent) view, so an OnPush Card does not stop updates inside projected content that the parent owns.</li>
      </ul>` },
  ],
  terms: [
    ['Content projection', 'Passing markup from a parent into a component\'s <code>&lt;ng-content&gt;</code> slots.'],
    ['ng-content', 'Placeholder in a component template where projected nodes are inserted. Supports <code>select</code> and fallback content.'],
    ['ngProjectAs', 'Attribute that makes a node match a different <code>select</code> than its real selector.'],
    ['ng-template', 'An inert template definition that renders nothing until instantiated with a <code>TemplateRef</code>.'],
    ['ng-container', 'A grouping element that produces no DOM node; hosts outlets and structural directives.'],
    ['ngTemplateOutlet', 'Directive that stamps an embedded view from a <code>TemplateRef</code> with an optional context.'],
    ['Template context', 'The object passed to an embedded view: <code>$implicit</code> plus named keys, read with <code>let-x</code> / <code>let-y="key"</code>.'],
    ['Content query', '<code>contentChild</code> / <code>contentChildren</code>: finds nodes projected into the component.'],
    ['View query', '<code>viewChild</code> / <code>viewChildren</code>: finds nodes in the component\'s own template.'],
    ['Lifecycle hook', 'A method Angular calls at a defined moment: <code>ngOnInit</code>, <code>ngOnDestroy</code>, etc.'],
    ['SimpleChanges', 'The argument of <code>ngOnChanges</code> mapping input names to previous and current values.'],
    ['DestroyRef', 'Injectable providing <code>onDestroy(cb)</code> for the current component, directive or injector scope.'],
    ['afterNextRender', 'Registers a callback to run once after the next render; browser only; injection context required.'],
    ['afterEveryRender', 'Like <code>afterNextRender</code> but runs after every render.'],
    ['Render phase', 'Ordered stage of render callbacks: <code>earlyRead</code>, <code>write</code>, <code>mixedReadWrite</code>, <code>read</code>.'],
    ['Embedded view', 'A view created from an <code>ng-template</code>, inserted into a container.'],
  ],
  links: [
    ['angular.dev: Content projection', 'https://angular.dev/guide/components/content-projection'],
    ['angular.dev: Component lifecycle', 'https://angular.dev/guide/components/lifecycle'],
    ['angular.dev: Queries', 'https://angular.dev/guide/components/queries'],
    ['angular.dev: Referencing component children with queries', 'https://angular.dev/guide/components/queries'],
    ['angular.dev: ngTemplateOutlet API', 'https://angular.dev/api/common/NgTemplateOutlet'],
    ['angular.dev: afterNextRender API', 'https://angular.dev/api/core/afterNextRender'],
  ],
  related: ['components', 'directives', 'signal-components', 'change-detection'],

  arch: [
    {
      id: 'hooks', title: 'One component, first pass to destroy', vb: [360, 600],
      desc: 'A parent creates a child with bound inputs. Follow one instance through <b>creation, input setting, checks, DOM-ready callbacks</b> and finally destruction. Each dot is one component lifetime.',
      normal: 'Normal: every instance walks the whole chain and ends in a clean destroy.',
      labels: { sent: 'created', done: 'rendered', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      zones: [{ label: 'Per change detection pass', x: 8, y: 170, w: 344, h: 250, tone: 'sec' }],
      nodes: [
        { id: 'new', label: 'constructor', sub: 'inject() ready', icon: '🏗️', x: 180, y: 38, kind: 'source', rate: 1,
          info: { what: 'Instance built by the factory; signals and effects created; <b>inputs not set yet</b>.' } },
        { id: 'chg', label: 'ngOnChanges', sub: 'inputs written', icon: '📥', x: 180, y: 104, conc: 6, cap: 12,
          info: { what: 'Called before <code>ngOnInit</code> and on every decorator-input change, with <code>SimpleChanges</code>.' } },
        { id: 'init', label: 'ngOnInit', sub: 'once', icon: '🚀', x: 180, y: 170, conc: 6, cap: 12, retries: 1, retryDelay: 1,
          info: { what: 'Runs once after the first inputs. Errors thrown here are reported to the error handler.' } },
        { id: 'check', label: 'ngDoCheck', sub: 'every pass', icon: '🔎', x: 180, y: 236, conc: 6, cap: 12,
          info: { what: 'Runs on every pass of the parent, before this view is checked.' } },
        { id: 'content', label: 'AfterContent*', sub: 'projected nodes', icon: '📎', x: 180, y: 302, conc: 6, cap: 12,
          info: { what: 'Projected content is initialised/checked. Content queries resolved.' } },
        { id: 'view', label: 'Template pass', sub: 'children refresh', icon: '🖌️', x: 180, y: 368, queue: true, qmax: 20, conc: 3, cap: 5,
          info: { what: 'The component template is updated and child components go through the same steps.' } },
        { id: 'after', label: 'AfterView*', sub: 'afterNextRender', icon: '✅', x: 180, y: 434, conc: 6, cap: 12,
          info: { what: '<code>ngAfterViewInit</code> then render callbacks (<code>afterNextRender</code>) once the DOM is final.' } },
        { id: 'destroy', label: 'ngOnDestroy', sub: 'DestroyRef', icon: '🧹', x: 180, y: 500, kind: 'store', w: 110, conc: 10, cap: 30,
          info: { what: 'Teardown: <code>ngOnDestroy</code>, <code>DestroyRef.onDestroy</code> callbacks, effect cleanups, subscriptions via <code>takeUntilDestroyed</code>.' } },
        { id: 'err', label: 'ErrorHandler', sub: 'logs, continues', icon: '🛑', x: 295, y: 170, kind: 'dlq', queue: true, qmax: 20, w: 96,
          info: { what: 'An exception in a hook is reported to <code>ErrorHandler</code>.', see: 'ref-errors' } },
      ],
      links: [
        { from: 'new', to: 'chg', label: 'parent binds' },
        { from: 'chg', to: 'init' },
        { from: 'init', to: 'check' },
        { from: 'check', to: 'content' },
        { from: 'content', to: 'view' },
        { from: 'view', to: 'after' },
        { from: 'after', to: 'destroy', label: 'removed' },
        { from: 'chg', to: 'err', fail: true, label: 'throws' },
      ],
      scenarios: [
        { id: 'many', label: 'Lots of children ×4', load: 4, desc: '<b>A big list instantiates 4× more components.</b> The shared template pass becomes the queue. Cheap hooks matter: avoid work in <code>ngDoCheck</code> and the <code>AfterViewChecked</code> hooks.' },
        { id: 'throws', label: 'ngOnChanges throws', down: ['init'], desc: '<b>A hook throws.</b> The item ends in the error handler. In a real app the exception is logged by <code>ErrorHandler</code> and the component may be left half-initialised.' },
        { id: 'slowview', label: 'Heavy template', slow: { view: 0.2 }, desc: '<b>The template pass is slow.</b> Everything before waits; the after-render callbacks fire late. Split the component or defer parts.' },
      ],
    },
    {
      id: 'project', title: 'Content projection', vb: [360, 560],
      desc: 'The parent <b>creates</b> the child nodes of <code>&lt;app-card&gt;</code> in its own context, sorts them into slots by <code>select</code>, and the card\'s view appends each group where its <code>&lt;ng-content&gt;</code> sits.',
      normal: 'Normal: content nodes are created, matched to slots and appended.',
      labels: { sent: 'nodes', done: 'placed', waiting: 'waiting', retry: 'retries', dlq: 'not rendered', failed: 'dropped' },
      zones: [{ label: 'Card view (host component)', x: 8, y: 300, w: 344, h: 190, tone: 'net' }],
      nodes: [
        { id: 'parent', label: 'Parent view', sub: 'writes the tags', icon: '📄', x: 180, y: 40, kind: 'source', rate: 1.2,
          info: { what: 'The parent template contains <code>&lt;app-card&gt;&lt;h3 card-title&gt;..&lt;/h3&gt;&lt;p&gt;..&lt;/p&gt;&lt;/app-card&gt;</code>.' } },
        { id: 'create', label: 'Create nodes', sub: 'parent context', icon: '🏭', x: 180, y: 120, conc: 4, cap: 8, queue: true, qmax: 30,
          info: { what: 'All child nodes are created at once with the parent\'s injector and instance, <b>even for slots that never display</b>.', breaks: ['Heavy projected components cost time even if hidden'] } },
        { id: 'match', label: 'Match select', sub: 'compile-time map', icon: '🧭', x: 180, y: 200, kind: 'sec', conc: 6, cap: 12,
          info: { what: 'Which slot each node belongs to was decided by the compiler from <code>select</code> selectors.' } },
        { id: 'title', label: 'Title slot', sub: 'select=[card-title]', icon: '🏷️', x: 70, y: 370, w: 96, conc: 6, cap: 12,
          info: { what: '<code>ɵɵprojection(1)</code>: appends the matched nodes here, or shows fallback content if empty.' } },
        { id: 'body', label: 'Default slot', sub: 'everything else', icon: '📦', x: 180, y: 370, w: 96, conc: 6, cap: 12,
          info: { what: '<code>ng-content</code> without select receives all unmatched nodes.' } },
        { id: 'drop', label: 'No slot', sub: 'not shown', icon: '🚫', x: 290, y: 370, w: 96, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'If there is no matching slot and no default slot, nodes exist but are never inserted into the DOM.' } },
        { id: 'dom', label: 'Card DOM', sub: 'visible result', icon: '🖥️', x: 180, y: 450, kind: 'store', w: 110, conc: 10, cap: 30,
          info: { what: 'The final structure: card markup with projected nodes inserted.' } },
      ],
      links: [
        { from: 'parent', to: 'create' },
        { from: 'create', to: 'match' },
        { from: 'match', to: 'title', w: 2 },
        { from: 'match', to: 'body', w: 6 },
        { from: 'match', to: 'drop', w: 1 },
        { from: 'title', to: 'dom' },
        { from: 'body', to: 'dom' },
      ],
      scenarios: [
        { id: 'heavy', label: 'Heavy content', slow: { create: 0.2 }, desc: '<b>Projected content is expensive to create</b> (a chart, a big table). It is still created eagerly. Pass an <code>ng-template</code> and render it only when needed.' },
        { id: 'many', label: 'Many cards ×3', load: 3, desc: '<b>Three times as many nodes.</b> Creation is the narrow step; projection itself (appending) is nearly free.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A component\'s life, in hook order', diagram: 'hooks',
      steps: [
        { t: 'Constructed', nodes: ['new'], d: '<p>The factory runs <code>new MyComponent()</code>. Field initialisers create signals, <code>effect()</code>s and inject services. Inputs are still empty.</p>', warn: 'Do not read decorator inputs here; for signal inputs read them inside computed/effect.' },
        { t: 'Inputs arrive', links: ['new>chg'], d: '<p>The parent\'s update pass writes input values. For decorator inputs, <code>ngOnChanges</code> receives a <code>SimpleChanges</code> map with <code>previousValue</code>, <code>currentValue</code>, <code>firstChange</code>.</p>' },
        { t: 'ngOnInit and ngDoCheck', links: ['chg>init', 'init>check'], d: '<p><code>ngOnInit</code> runs once; <code>ngDoCheck</code> runs on every pass even with OnPush (it is called by the parent\'s pass).</p>' },
        { t: 'Content hooks', links: ['check>content'], d: '<p>After the parent finished its own update, projected content is considered ready: <code>ngAfterContentInit</code> once, <code>ngAfterContentChecked</code> every time.</p>' },
        { t: 'The view is refreshed', links: ['content>view'], d: '<p>Angular updates the component template and recurses into child components, which each do steps 2-4.</p>' },
        { t: 'View hooks and render callbacks', links: ['view>after'], d: '<p><code>ngAfterViewInit</code> / <code>ngAfterViewChecked</code> run when the view and all children are done. Then, once the browser DOM is updated, <code>afterNextRender</code> callbacks fire.</p>', tip: 'DOM measuring, focusing and third-party widget setup belong in <code>afterNextRender</code>.' },
        { t: 'Destruction', links: ['after>destroy'], d: '<p>When an <code>@if</code> branch ends or the route changes, <code>ngOnDestroy</code> and <code>DestroyRef</code> callbacks run and effects stop.</p>' },
      ],
    },
    {
      title: 'How <ng-content> receives nodes', diagram: 'project',
      steps: [
        { t: 'The parent writes children inside the tag', nodes: ['parent'], d: '<p>Everything between <code>&lt;app-card&gt;</code> and <code>&lt;/app-card&gt;</code> belongs to the <b>parent</b> template.</p>' },
        { t: 'Nodes are created eagerly', links: ['parent>create'], d: '<p>The parent\'s creation pass instantiates all those nodes in its own view and context.</p>' },
        { t: 'Compile-time slot matching', links: ['create>match'], d: '<p>The selector map from <code>ɵɵprojectionDef</code> was used by the compiler to attach a slot index to each child group.</p>' },
        { t: 'Slots receive their nodes', links: ['match>title', 'match>body'], d: '<p>When Card\'s view is created, each <code>ɵɵprojection(i)</code> appends the nodes of slot <code>i</code>.</p>', tip: 'Empty slot: the fallback content inside <code>&lt;ng-content&gt;</code> is rendered.' },
        { t: 'Unmatched nodes', links: ['match>drop'], d: '<p>No default slot? These nodes are created but not displayed.</p>', warn: 'Hidden does not mean free: they still ran constructors and bindings.' },
        { t: 'Result', links: ['title>dom', 'body>dom'], d: '<p>A normal DOM tree. Change detection of projected content follows its declaring (parent) view.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Ways to let a caller customise a component, and ways to run code at the right moment. Modern default: <b>content projection for markup, signals for data, <code>afterNextRender</code> for DOM</b>.',
    cols: ['', 'ng-content slots', 'Template input (ng-template + outlet)', 'Inputs only', 'Dynamic component outlet', 'Lifecycle hooks', 'Signals + render callbacks'],
    rows: [
      ['Caller supplies', 'Static markup', 'Per-item markup with context', 'Data', 'A component type', 'n/a', 'n/a'],
      ['Created when', 'Always (eager)', 'Only when rendered', 'n/a', 'On demand', 'n/a', 'n/a'],
      ['Context access', 'Parent only', 'Parent plus the context you pass', 'n/a', 'Via inputs', 'n/a', 'n/a'],
      ['Reacts to data change', 'n/a', 'n/a', 'n/a', 'n/a', '<code>ngOnChanges</code> / <code>DoCheck</code>', '<code>computed</code>, <code>effect</code>, <code>linkedSignal</code>'],
      ['DOM access', 'n/a', 'n/a', 'n/a', 'n/a', '<code>ngAfterViewInit</code>', '<code>afterNextRender</code> (SSR-safe)'],
      ['Use for', 'Cards, dialogs, layout shells', 'Lists, tables, select options', 'Simple widgets', 'Plugins, dashboards, routing-like', 'Legacy code', 'New code'],
    ],
    best: [
      { name: 'ng-content', when: 'The parent provides fixed markup for fixed slots. Simplest and readable.' },
      { name: 'ng-template + ngTemplateOutlet', when: 'Content is per item, or must be created lazily, or needs context from the child.' },
      { name: 'Signals, computed, effect', when: 'Replacing <code>ngOnChanges</code>/<code>ngOnInit</code> logic; derive state declaratively.' },
      { name: 'afterNextRender', when: 'First DOM access: focus, measure, third-party widgets. Also keeps SSR safe.' },
      { name: 'Hooks', when: 'You maintain existing classes or need <code>ngDoCheck</code>-style custom checks.' },
    ],
  },
  decide: {
    title: 'How should the caller customise this component?', start: 'q1',
    nodes: {
      q1: { q: 'Does the caller provide markup (not just data)?', a: [['Yes', 'q2'], ['No', 'rInput']] },
      q2: { q: 'Is it repeated per item, or must it be created lazily or use data owned by the child?', a: [['Yes', 'rTemplate'], ['No', 'q3']] },
      q3: { q: 'Is the component type chosen at runtime?', a: [['Yes', 'rOutlet'], ['No', 'rContent']] },
      rInput: { r: 'Plain inputs and outputs', why: 'If the caller only needs to change data, markup customisation adds nothing.' },
      rTemplate: { r: '<code>ng-template</code> input + <code>ngTemplateOutlet</code> with context', why: 'Lazy, repeatable, and the child can pass item data via the context.' },
      rOutlet: { r: '<code>NgComponentOutlet</code> / router outlet / <code>createComponent</code>', why: 'Dynamic creation of a component by class.' },
      rContent: { r: '<code>&lt;ng-content&gt;</code> (with select slots)', why: 'Fixed markup, readable usage, zero indirection.' },
    },
  },

  build: {
    intro: 'Build a reusable <b>Panel</b> component with title slot, default slot, fallback content and a lazily rendered detail template, plus a <code>DestroyRef</code> cleanup and an <code>afterNextRender</code> focus.',
    arch: 'A <code>panel.ts</code> component, used from an <code>app.ts</code> page. It demonstrates slots, a template input and render callbacks.',
    steps: [
      { t: 'Generate', shell: 'ng generate component shared/panel' },
      { t: 'The Panel component', d: 'Slots, fallback, content child template and a focus after first render.',
        code: `// shared/panel.ts
import { Component, ChangeDetectionStrategy, contentChild, TemplateRef, viewChild, ElementRef, afterNextRender, signal, inject, DestroyRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

@Component({
  selector: 'app-panel',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`
    <header><ng-content select="[panel-title]">Untitled panel</ng-content></header>
    <section><ng-content /></section>
    <button #more (click)="open.set(!open())">{{ open() ? 'Hide' : 'Show' }} details</button>
    @if (open() && detail(); as tpl) {
      <ng-container [ngTemplateOutlet]="tpl" [ngTemplateOutletContext]="{ $implicit: 'extra info' }" />
    }
  \`,
})
export class Panel {
  open = signal(false);
  detail = contentChild(TemplateRef);
  more = viewChild.required<ElementRef<HTMLButtonElement>>('more');
  constructor() {
    afterNextRender(() => this.more().nativeElement.focus());
    inject(DestroyRef).onDestroy(() => console.log('panel destroyed'));
  }
}` },
      { t: 'Use it', d: 'The detail template is created only when the user opens it.',
        code: `<app-panel>
  <h3 panel-title>Order 42</h3>
  <p>Shipped today.</p>
  <ng-template let-info><p>Details: {{ info }}</p></ng-template>
</app-panel>` },
      { t: 'Test the slots', d: 'Create a host component in the test with projected markup and query the DOM.',
        test: `@Component({ imports: [Panel], template: '<app-panel><h3 panel-title>T</h3>body</app-panel>' })
class Host {}

it('projects title and body', () => {
  const f = TestBed.createComponent(Host);
  f.detectChanges();
  const el: HTMLElement = f.nativeElement;
  expect(el.querySelector('header')!.textContent).toContain('T');
  expect(el.querySelector('section')!.textContent).toContain('body');
});` },
    ],
    verify: ['The "Show details" button is focused after the page renders.', 'Without a <code>panel-title</code> element the header shows "Untitled panel".', 'Console prints "panel destroyed" when you navigate away.'],
  },

  pitfalls: [
    { t: 'Content created but never shown', symptom: 'A hidden projected component still makes HTTP calls or runs expensive constructors.', cause: 'Projected nodes are created eagerly by the parent.', fix: 'Pass an <code>&lt;ng-template&gt;</code> and render it with <code>ngTemplateOutlet</code> when needed (or <code>@defer</code> in the parent).' },
    { t: 'Using DOM in the constructor or ngOnInit', symptom: 'Cannot read properties of undefined when touching a <code>viewChild</code> or <code>ElementRef</code> content.', cause: 'The view is not rendered yet; on the server it never is.', fix: 'Use <code>afterNextRender</code>; guard browser-only globals.' },
    { t: 'NG0100 from hooks', symptom: 'ExpressionChangedAfterItHasBeenChecked after changing state in <code>ngAfterViewInit</code>.', cause: 'State changed after the view was checked in dev mode.', fix: 'Use signals (they schedule another pass) or move the logic earlier; do not mutate plain fields read by the template.' },
    { t: 'Memory leaks', symptom: 'Timers, listeners or subscriptions keep firing after navigation.', cause: 'No cleanup registered.', fix: '<code>inject(DestroyRef).onDestroy</code>, <code>takeUntilDestroyed()</code>, effect cleanup callback.' },
    { t: 'Slot never fills', symptom: 'Your content does not appear in a named slot.', cause: '<code>select</code> matches only top-level projected nodes; your element is wrapped in <code>&lt;div&gt;</code> or <code>@if</code>.', fix: 'Put the attribute on the top-level node or use <code>ngProjectAs</code>.' },
    { t: 'Same ng-content twice', symptom: 'Content appears only in the second slot.', cause: 'Nodes can be projected once.', fix: 'Use <code>ng-template</code> and outlet for repetition.' },
    { t: 'Heavy work in ngDoCheck / AfterViewChecked', symptom: 'Typing is sluggish.', cause: 'These run on every pass.', fix: 'Remove, or move to computed signals and <code>afterEveryRender</code> with cheap callbacks.' },
    { t: 'afterNextRender outside injection context', symptom: 'Error: afterNextRender can only be used in an injection context.', cause: 'Called from a method or setTimeout.', fix: 'Call it in the constructor/field initialiser, or pass <code>{ injector }</code>.' },
  ],
  checklist: [
    'Layout components use <code>&lt;ng-content&gt;</code> with selectors; repeated or lazy content uses <code>ng-template</code>.',
    'Fallback content is provided for optional slots.',
    'Heavy projected children are not created eagerly if they may stay hidden.',
    'Queries use the signal APIs (<code>viewChild</code>, <code>contentChildren</code>).',
    'No DOM access in the constructor; <code>afterNextRender</code> used instead.',
    'Every timer, listener and subscription is cleaned up with <code>DestroyRef</code> or <code>takeUntilDestroyed</code>.',
    '<code>ngOnChanges</code>/<code>ngOnInit</code> replaced by <code>computed</code>/<code>effect</code>/<code>resource</code> in new code.',
    'No heavy logic in <code>ngDoCheck</code> or <code>ngAfterViewChecked</code>.',
  ],
  quiz: [
    { q: 'Where is projected content created and in which context?', a: ['In the card, with the card\'s instance', 'In the parent, with the parent\'s instance, even if the slot is not rendered', 'Lazily when the slot shows', 'In a web worker'], c: 1, why: 'The parent creates the nodes eagerly and the card only appends them.' },
    { q: 'What is the first hook that has input values available?', a: ['constructor', 'ngOnChanges (decorator inputs) / ngOnInit', 'ngAfterViewInit', 'ngDoCheck'], c: 1, why: 'Inputs are written after the constructor.' },
    { q: 'Which pair always runs after every change detection pass of the component?', a: ['ngOnInit, ngOnDestroy', 'ngDoCheck, ngAfterViewChecked', 'ngOnChanges only', 'afterNextRender'], c: 1, why: '<code>ngDoCheck</code> and the <code>*Checked</code> hooks repeat; Init hooks run once.' },
    { q: 'Where should you focus an input right after first render?', a: ['constructor', 'afterNextRender', 'ngOnDestroy', 'A template expression'], c: 1, why: 'The DOM exists and the callback is browser-only.' },
    { q: 'How do you register cleanup without implementing <code>OnDestroy</code>?', a: ['<code>inject(DestroyRef).onDestroy(fn)</code>', '<code>window.onunload</code>', '<code>setTimeout</code>', 'A pipe'], c: 0, why: 'DestroyRef works in components, services and functions.' },
    { q: 'Which gives <b>lazy</b> customisation by the caller?', a: ['<code>ng-content</code>', '<code>ng-template</code> + <code>ngTemplateOutlet</code>', '<code>[hidden]</code>', 'Content in an <code>@if</code> inside the parent only'], c: 1, why: 'A template is only instantiated when rendered.' },
    { q: 'What does fallback content in <code>&lt;ng-content&gt;Default&lt;/ng-content&gt;</code> do?', a: ['Always renders', 'Renders only when nothing is projected into that slot', 'Is ignored', 'Throws'], c: 1, why: 'Fallback is shown for empty slots.' },
  ],

  playground: [
    {
      title: 'Multi-slot card with fallback and ngProjectAs',
      desc: 'A card with a title slot (with fallback text), a default slot and an actions slot. The second card has no title, so the fallback shows. <code>ng-container ngProjectAs</code> lets a wrapper land in a slot.',
      try: ['Remove the <code>card-title</code> attribute from the first card.', 'Add a second <code>card-actions</code> button.', 'Change the actions slot to <code>select=".act"</code> and add class <code>act</code>.'],
      code: `import { Component } from '@angular/core';

@Component({
  selector: 'app-card',
  template: \`
    <header style="font-weight:bold"><ng-content select="[card-title]">Untitled card</ng-content></header>
    <div><ng-content /></div>
    <footer><ng-content select="[card-actions]" /></footer>
  \`,
  styles: \`:host { display: block; border: 1px solid #888; padding: 8px; margin: 6px 0; }\`,
})
class Card {}

@Component({
  selector: 'app-root',
  imports: [Card],
  template: \`
    <app-card>
      <span card-title>Order 42</span>
      <p>Two items, shipped today.</p>
      <button card-actions>Track</button>
    </app-card>
    <app-card>
      <p>No title given: fallback shows.</p>
      <ng-container ngProjectAs="[card-actions]"><button>Wrapped action</button></ng-container>
    </app-card>
  \`,
})
export class App {}` },
    {
      title: 'ng-template, ngTemplateOutlet and contentChild',
      desc: 'The list owns the loop; the caller supplies a row template that receives <code>$implicit</code> and <code>index</code> through the context. Without a template it falls back to a default row.',
      try: ['Delete the <code>ng-template</code> to see the fallback row.', 'Add <code>last: $last</code> to the context and use <code>let-last="last"</code>.', 'Pass a second template through a named reference.'],
      code: `import { Component, input, contentChild, TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

@Component({
  selector: 'app-list',
  imports: [NgTemplateOutlet],
  template: \`
    @for (it of items(); track it.id) {
      <div><ng-container [ngTemplateOutlet]="row() ?? plain" [ngTemplateOutletContext]="{ $implicit: it, index: $index }" /></div>
    }
    <ng-template #plain let-it>{{ it.name }}</ng-template>
  \`,
})
class List {
  items = input.required<{ id: number; name: string }[]>();
  row = contentChild(TemplateRef);
}

@Component({
  selector: 'app-root',
  imports: [List],
  template: \`
    <app-list [items]="products">
      <ng-template let-p let-i="index"><b>{{ i + 1 }}.</b> {{ p.name }}</ng-template>
    </app-list>
    <hr>
    <app-list [items]="products" />
  \`,
})
export class App { products = [{ id: 1, name: 'Mug' }, { id: 2, name: 'Lamp' }]; }` },
    {
      title: 'Hook order, with a log you can read',
      desc: 'A child with a decorator input logs every hook to the Console. Toggle it, change the input, and read the order. <code>ngDoCheck</code>/<code>*Checked</code> repeat; <code>Init</code> hooks do not.',
      try: ['Open the Console and click "Change input".', 'Click "Toggle child" twice to see destroy then create again.', 'Add <code>ngAfterContentInit</code> output using projected content.'],
      code: `import { Component, Input, signal, SimpleChanges, OnChanges, OnInit, DoCheck, AfterContentInit, AfterViewInit, OnDestroy } from '@angular/core';

@Component({ selector: 'app-child', template: '<p>child: {{ label }}</p><ng-content />' })
class Child implements OnChanges, OnInit, DoCheck, AfterContentInit, AfterViewInit, OnDestroy {
  @Input() label = '';
  constructor() { console.log('1 constructor (label=' + this.label + ')'); }
  ngOnChanges(c: SimpleChanges) { console.log('2 ngOnChanges', Object.keys(c).join(',')); }
  ngOnInit() { console.log('3 ngOnInit'); }
  ngDoCheck() { console.log('4 ngDoCheck'); }
  ngAfterContentInit() { console.log('5 ngAfterContentInit'); }
  ngAfterViewInit() { console.log('6 ngAfterViewInit'); }
  ngOnDestroy() { console.log('9 ngOnDestroy'); }
}

@Component({
  selector: 'app-root',
  imports: [Child],
  template: \`
    <button (click)="show.set(!show())">Toggle child</button>
    <button (click)="n.set(n() + 1)">Change input</button>
    @if (show()) { <app-child [label]="'v' + n()"><i>projected</i></app-child> }
  \`,
})
export class App { show = signal(true); n = signal(0); }` },
    {
      title: 'DestroyRef, afterNextRender and viewChild',
      desc: 'A component starts a timer and registers cleanup with <code>DestroyRef</code> right next to it. <code>afterNextRender</code> focuses an input once the DOM exists. Toggle the component and watch the Console.',
      try: ['Toggle off: "timer stopped" is logged and the ticks stop.', 'Replace <code>afterNextRender</code> by a focus in the constructor and see it fail.', 'Use the phase spec <code>{ read: ... }</code>.'],
      code: `import { Component, signal, inject, DestroyRef, afterNextRender, viewChild, ElementRef } from '@angular/core';

@Component({
  selector: 'app-clock',
  template: \`<input #box placeholder="focused after render"> ticks: {{ ticks() }}\`,
})
class Clock {
  ticks = signal(0);
  box = viewChild.required<ElementRef<HTMLInputElement>>('box');
  constructor() {
    const id = setInterval(() => this.ticks.update(t => t + 1), 500);
    inject(DestroyRef).onDestroy(() => { clearInterval(id); console.log('timer stopped'); });
    afterNextRender(() => { this.box().nativeElement.focus(); console.log('focused after first render'); });
  }
}

@Component({
  selector: 'app-root',
  imports: [Clock],
  template: \`<button (click)="on.set(!on())">{{ on() ? 'Remove' : 'Add' }} clock</button> @if (on()) { <app-clock /> }\`,
})
export class App { on = signal(true); }` },
  ],
});
