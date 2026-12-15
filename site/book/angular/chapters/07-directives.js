// Part 7 — Directives & pipes
BOOK.add({
  id: 'directives', part: 7, order: 1, icon: '🧲', minutes: 45,
  title: 'Directives: attribute, structural & host',
  tagline: 'Add behaviour to existing elements, create or remove views with ng-template, compose behaviour with host directives, and know when a directive beats a component or a pipe.',
  summary: 'A <b>directive</b> is a class that Angular attaches to an element when its selector matches. An <b>attribute directive</b> changes the host element (classes, styles, listeners). A <b>structural directive</b> controls <i>whether and how often</i> a template is rendered, using <code>TemplateRef</code> and <code>ViewContainerRef</code>. <b>Host directives</b> let a component or directive reuse other directives without the user writing them.',
  analogy: 'A component is a <b>whole room</b> with its own furniture. An attribute directive is a <b>sticker or a smart plug</b> you put on something that already exists: it adds a behaviour (glow on hover) without replacing the object. A structural directive is a <b>stamp and eraser</b>: it decides how many copies of a pattern appear on the page.',
  points: [
    'Component = directive + template. Without a template you use <code>@Directive</code>; selectors for directives are normally <b>attributes</b> with an app prefix: <code>[appHighlight]</code>.',
    'Prefer the <code>host</code> metadata (<code>host: { \'[class.x]\': \'cond()\', \'(click)\': \'go()\' }</code>) over <code>@HostBinding</code>/<code>@HostListener</code>; it is the recommended style.',
    'Use <code>input()</code> for directive inputs. A directive input can share the directive\'s selector name via <code>alias</code>: <code>input(\'gold\', { alias: \'appHighlight\' })</code>.',
    'A <b>structural directive</b> (<code>*appFoo</code>) is sugar: the <code>*</code> wraps the element in an <code>&lt;ng-template&gt;</code>, which the directive receives as <code>TemplateRef</code> and renders through <code>ViewContainerRef.createEmbeddedView()</code>.',
    'The <b>microsyntax</b> <code>*dir="expr; let x = key; opt: value"</code> maps to inputs <code>dir</code>, <code>dirOpt</code> and context variables. Add a static <code>ngTemplateContextGuard</code> so templates get typed variables.',
    '<b>Host directives</b> (<code>hostDirectives: [...]</code>) apply standalone directives to a component\'s or directive\'s host element and can re-expose chosen inputs/outputs.',
    'For conditionals and loops use the built-in <code>@if</code>/<code>@for</code>; write your own structural directive only for genuinely reusable view-container logic (permissions, feature flags, portals).',
  ],
  read: [
    { h: 'Attribute directives with host metadata', p: `
      <pre><code>@Directive({
  selector: '[appHighlight]',
  host: {
    '[style.background]': 'active() ? (color() || 'gold') : null',
    '(mouseenter)': 'active.set(true)',
    '(mouseleave)': 'active.set(false)',
  },
})
export class Highlight {
  color = input('gold', { alias: 'appHighlight' });   // &lt;p appHighlight="pink"&gt;
  active = signal(false);
}</code></pre>
      <p>The <code>host</code> object is the same mechanism components use. Keys in brackets are bindings, keys in parentheses are listeners (with key filters like <code>(keydown.escape)</code>), plain keys are static attributes. <code>@HostBinding('class.on')</code> and <code>@HostListener('click', ['$event'])</code> still work and compile to identical instructions; the migration is mechanical and the style guide prefers <code>host</code>.</p>
      <p>Things a directive can inject: <code>ElementRef</code> (the host node), <code>Renderer2</code>, <code>ViewContainerRef</code>, <code>TemplateRef</code>, <code>DestroyRef</code>, services, and other directives on the same element (<code>inject(NgControl, { optional: true })</code>, <code>inject(Highlight, { self: true })</code>). Prefer bindings over writing <code>nativeElement</code> directly: bindings work with SSR and are checked by the compiler; direct DOM writes need <code>Renderer2</code> or <code>afterNextRender</code> and are not tracked.</p>
      <p><b><code>exportAs</code></b> lets a template grab the instance: <code>@Directive({ selector: '[appToggle]', exportAs: 'toggle' })</code> then <code>&lt;div appToggle #t="toggle"&gt;{{ t.on() }}&lt;/div&gt;</code>.</p>` },
    { h: 'How directives work inside', p: `
      <ol>
        <li><b>Definition.</b> The compiler turns <code>@Directive</code> into a static <code>ɵdir</code> (via <code>ɵɵdefineDirective</code>) containing the selector, input/output maps, a factory and a <code>hostBindings</code> function.</li>
        <li><b>Matching happens at compile time.</b> While compiling a template, Angular knows which directives are in scope (the component\'s <code>imports</code>) and matches each element\'s tag, attributes and classes against every selector once. The runtime does not search selectors; the compiled template already lists the directive indexes for each element (<code>ɵɵelementStart(0, 'p', ..., directivesList)</code>).</li>
        <li><b>Instantiation order.</b> At creation, the element\'s component (if any) is created first, then directives in the order of matching, each by its factory, with dependencies resolved from the <b>node injector</b> of that element.</li>
        <li><b>Host bindings</b> run in the same update pass as the element\'s own bindings, via the directive\'s <code>hostBindings</code> function (instructions such as <code>ɵɵclassProp</code>, <code>ɵɵstyleProp</code>, <code>ɵɵdomProperty</code>); listeners are registered once at creation.</li>
        <li><b>Inputs</b> are written by the template\'s property-binding instructions into the instance: a plain field, a setter or an input signal.</li>
      </ol>
      <p>Because matching is static, adding an attribute at runtime with <code>setAttribute('appHighlight', '')</code> does <b>not</b> attach the directive. Directives are part of the compiled template.</p>` },
    { h: 'Structural directives: ng-template, TemplateRef, ViewContainerRef', p: `
      <p>The asterisk is syntactic sugar:</p>
      <pre><code>&lt;li *appRepeat="3; let i = index"&gt;Row {{ i }}&lt;/li&gt;

&lt;!-- desugars to --&gt;
&lt;ng-template [appRepeat]="3" let-i="index"&gt;&lt;li&gt;Row {{ i }}&lt;/li&gt;&lt;/ng-template&gt;</code></pre>
      <p>The directive is then attached to the <b>comment anchor</b> that replaces the template in the DOM. It injects two things and does its job:</p>
      <pre><code>@Directive({ selector: '[appRepeat]' })
export class Repeat {
  appRepeat = input.required&lt;number&gt;();
  private tpl = inject&lt;TemplateRef&lt;RepeatCtx&gt;&gt;(TemplateRef);   // the compiled template to stamp
  private vcr = inject(ViewContainerRef);                       // the place (anchor) to insert views

  static ngTemplateContextGuard(_dir: Repeat, _ctx: unknown): _ctx is RepeatCtx { return true; }

  constructor() {
    effect(() =&gt; {
      const n = this.appRepeat();
      this.vcr.clear();
      for (let i = 0; i &lt; n; i++) this.vcr.createEmbeddedView(this.tpl, { $implicit: i + 1, index: i, count: n });
    });
  }
}
interface RepeatCtx { $implicit: number; index: number; count: number; }</code></pre>
      <table><tr><th>API</th><th>Role</th></tr>
      <tr><td><code>TemplateRef</code></td><td>Handle to the compiled template; <code>createEmbeddedView(context)</code> stamps a view.</td></tr>
      <tr><td><code>ViewContainerRef</code></td><td>A list of views anchored at a spot in the DOM: <code>createEmbeddedView</code>, <code>createComponent</code>, <code>insert</code>, <code>move</code>, <code>detach</code>, <code>remove</code>, <code>clear</code>, <code>get</code>, <code>length</code>.</td></tr>
      <tr><td>Context</td><td>Plain object; <code>$implicit</code> feeds a bare <code>let x</code>, other keys feed <code>let y = key</code>.</td></tr></table>
      <p><b>Microsyntax.</b> <code>*appRepeat="3; let i = index; gap: 10; as total"</code> is parsed as: first expression binds to input <code>appRepeat</code>; <code>gap: 10</code> binds to input <code>appRepeatGap</code> (selector name + capitalised key); <code>let i = index</code> declares a context variable; <code>as total</code> reuses the primary context value. <code>*ngIf="cond; else tpl"</code> works the same way (<code>ngIfElse</code>).</p>
      <p><b>Type-checking.</b> <code>ngTemplateContextGuard</code> (a static method returning a type predicate) tells the template checker the type of the context so <code>let-i</code> is a <code>number</code>. <code>static ngTemplateGuard_appRepeat: 'binding'</code> narrows the bound expression the way <code>NgIf</code> does. The built-in <code>NgIf</code> and <code>NgForOf</code> use these.</p>
      <p class="note">The structural directive does not change what is <i>in scope</i> for the template: the stamped view sees the template of the place where it was written, plus context variables.</p>` },
    { h: 'Host directives: composition instead of inheritance', p: `
      <p>Before host directives, sharing behaviour between components meant base classes (fragile) or repeating attributes on every use. Now a component or directive can <b>declare</b> other standalone directives to be applied to its host element:</p>
      <pre><code>@Component({
  selector: 'button[appFancy]',
  hostDirectives: [
    FocusRing,                                                   // applied, inputs/outputs hidden
    { directive: Tooltip, inputs: ['tip: hint'], outputs: [] },  // expose Tooltip.tip as "hint"
  ],
  template: \`&lt;ng-content /&gt;\`,
})
export class FancyButton {}</code></pre>
      <ul>
        <li>The host directive must be <b>standalone</b>; it is instantiated for every host and gets its own host bindings and DI.</li>
        <li>Its inputs and outputs are <b>not</b> exposed unless you list them (optionally with an alias <code>'name: alias'</code>).</li>
        <li>Host directives can themselves have host directives; Angular resolves the chain and runs them <b>before</b> the declaring class\'s own bindings.</li>
        <li>A directive used only as a host directive may omit its <code>selector</code>.</li>
        <li>Host directives can be injected by the host (<code>inject(Tooltip)</code>), which gives clean composition (focus management + tooltip + disabled state as building blocks; this is how headless UI libraries are built).</li>
      </ul>` },
    { h: 'Built-in directives and what replaced them', p: `
      <table><tr><th>Built-in</th><th>Modern replacement / guidance</th></tr>
      <tr><td><code>NgClass</code> (<code>[ngClass]</code>)</td><td><code>[class.x]</code> and <code>[class]="{...}"</code>. Keep <code>NgClass</code> only for old code or very dynamic maps; it is now rarely needed.</td></tr>
      <tr><td><code>NgStyle</code> (<code>[ngStyle]</code>)</td><td><code>[style.prop.unit]</code> and <code>[style]="{...}"</code>.</td></tr>
      <tr><td><code>NgIf</code>, <code>NgForOf</code>, <code>NgSwitch</code></td><td><code>@if</code>, <code>@for</code>, <code>@switch</code> (see Control flow).</td></tr>
      <tr><td><code>NgTemplateOutlet</code>, <code>NgComponentOutlet</code></td><td>Still the way to render a template or component dynamically.</td></tr>
      <tr><td><code>NgOptimizedImage</code> (<code>ngSrc</code>)</td><td>Recommended for images: lazy loading, srcset, preconnect hints, size warnings.</td></tr>
      <tr><td><code>RouterLink</code>, <code>RouterOutlet</code>, <code>NgModel</code>, <code>FormControlName</code></td><td>Directives from other packages; same mechanics (selector match, host bindings).</td></tr></table>
      <p><b>Why bindings beat NgClass/NgStyle:</b> the class/style bindings are compiled to dedicated instructions with defined precedence against static and host bindings and no runtime differ; the directives run a key-value differ every check.</p>` },
    { h: 'Directive vs component vs pipe', p: `
      <table><tr><th>Need</th><th>Use</th><th>Why</th></tr>
      <tr><td>New UI with its own template and styles</td><td>Component</td><td>Owns a view and encapsulated CSS.</td></tr>
      <tr><td>Behaviour on an existing element (hover, focus trap, auto-resize, permission check on host)</td><td>Attribute directive</td><td>No new DOM; stacks with other directives.</td></tr>
      <tr><td>Add, remove or repeat a template</td><td>Structural directive (rarely custom)</td><td>Needs <code>ViewContainerRef</code>.</td></tr>
      <tr><td>Reusable behaviour bundle for several components</td><td>Host directive</td><td>Composition without inheritance.</td></tr>
      <tr><td>Transform a value for display</td><td>Pipe or <code>computed</code></td><td>Pure function; no DOM.</td></tr>
      <tr><td>Logic with no UI and no element</td><td>Service</td><td>Directives are tied to elements.</td></tr></table>` },
    { h: 'Testing and SSR notes', p: `
      <ul>
        <li><b>Test a directive</b> with a tiny host component in the test: <code>@Component({ imports: [Highlight], template: '&lt;p appHighlight&gt;x&lt;/p&gt;' }) class Host {}</code>, create it with <code>TestBed.createComponent</code>, dispatch events on the element and assert on classes or styles.</li>
        <li><b>SSR.</b> Directives run on the server too. Avoid <code>window</code>/<code>document</code> in constructors and listeners; do DOM measuring in <code>afterNextRender</code>. Use <code>Renderer2</code> or host bindings so the server DOM implementation works.</li>
        <li><b>Accessibility.</b> A directive that changes behaviour must keep semantics: set <code>role</code>, <code>tabindex</code>, keyboard handlers and ARIA attributes via <code>host</code>.</li>
      </ul>` },
  ],
  terms: [
    ['Directive', 'A class with a selector that adds behaviour to an element. A component is a directive with a template.'],
    ['Attribute directive', 'A directive that changes the appearance or behaviour of its host element, e.g. <code>[appHighlight]</code>.'],
    ['Structural directive', 'A directive that renders, repeats or removes a template via <code>TemplateRef</code> and <code>ViewContainerRef</code>; written with a <code>*</code>.'],
    ['Host element', 'The element in the template that matched the directive\'s selector.'],
    ['host metadata', 'The <code>host</code> object on <code>@Directive</code>/<code>@Component</code> declaring host bindings, listeners and static attributes.'],
    ['TemplateRef', 'Handle to a compiled <code>&lt;ng-template&gt;</code>, used to create embedded views.'],
    ['ViewContainerRef', 'A container anchored in the DOM that holds views (embedded views and dynamic components).'],
    ['Embedded view', 'An instance of a template with its own context and DOM nodes.'],
    ['Microsyntax', 'The mini-language of a <code>*directive="..."</code> expression: expression, <code>let</code>, <code>as</code>, and <code>key: value</code> options.'],
    ['ngTemplateContextGuard', 'Static method giving the type-checker the type of a structural directive\'s template context.'],
    ['Host directive', 'A standalone directive applied to a host element by another component or directive through <code>hostDirectives</code>.'],
    ['exportAs', 'Name under which a directive instance can be referenced in templates: <code>#t="name"</code>.'],
    ['Renderer2', 'Abstraction for safely creating and changing DOM nodes across platforms (browser, server).'],
  ],
  links: [
    ['angular.dev: Attribute directives', 'https://angular.dev/guide/directives'],
    ['angular.dev: Structural directives', 'https://angular.dev/guide/directives/structural-directives'],
    ['angular.dev: Directive composition API', 'https://angular.dev/guide/directives/directive-composition-api'],
    ['angular.dev: Built-in directives', 'https://angular.dev/guide/directives'],
    ['angular.dev: ViewContainerRef API', 'https://angular.dev/api/core/ViewContainerRef'],
    ['angular.dev: NgOptimizedImage', 'https://angular.dev/guide/image-optimization'],
  ],
  related: ['pipes', 'projection-lifecycle', 'components', 'di-advanced'],

  arch: [
    {
      id: 'attr', title: 'An attribute directive at work', vb: [360, 560],
      desc: 'The compiler matched <code>appHighlight</code> to a <code>&lt;p&gt;</code> at build time. At runtime the directive is instantiated with the host\'s injector. Its <b>host listeners</b> set a signal, and its <b>host bindings</b> write the style on the next check.',
      normal: 'Normal: instance created once; each hover updates a signal and one style binding.',
      labels: { sent: 'events', done: 'DOM writes', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      zones: [{ label: 'Host element: p appHighlight', x: 8, y: 150, w: 344, h: 300, tone: 'net' }],
      nodes: [
        { id: 'tpl', label: 'Template', sub: 'creation pass', icon: '📄', x: 100, y: 40, kind: 'source', rate: 0.6, w: 110,
          info: { what: 'The compiled template lists the directive for this element (matched at compile time).' } },
        { id: 'evt', label: 'mouseenter', sub: 'user hover', icon: '🖱️', x: 270, y: 40, kind: 'source', rate: 1.4, w: 96,
          info: { what: 'DOM events on the host element.' } },
        { id: 'inst', label: 'new Highlight()', sub: 'factory + DI', icon: '🧱', x: 100, y: 210, conc: 4, cap: 8, w: 110,
          info: { what: 'Created by the directive factory with <code>inject()</code> resolving from this element\'s node injector.', breaks: ['Missing provider: NG0201'], see: 'di' } },
        { id: 'lis', label: 'Host listener', sub: '(mouseenter)', icon: '👂', x: 270, y: 210, conc: 6, cap: 12, w: 96,
          info: { what: 'Registered once at creation by the directive\'s <code>hostBindings</code> function.' } },
        { id: 'sig', label: 'signal.set', sub: 'active = true', icon: '✍️', x: 180, y: 290, conc: 6, cap: 12,
          info: { what: 'Updates directive state; marks the view for refresh.' } },
        { id: 'hb', label: 'Host bindings', sub: 'style / class', icon: '🧮', x: 180, y: 370, queue: true, qmax: 20, conc: 2, cap: 5,
          info: { what: 'During change detection <code>[style.background]</code> is re-evaluated and compared.' } },
        { id: 'dom', label: 'DOM element', sub: 'on screen', icon: '🖥️', x: 180, y: 480, kind: 'store', w: 110, conc: 10, cap: 30,
          info: { what: 'Only the changed style is written.' } },
        { id: 'err', label: 'NG0201', sub: 'no provider', icon: '🛑', x: 275, y: 130, kind: 'dlq', queue: true, qmax: 20, w: 80,
          info: { what: 'Directive cannot be created because an injected token has no provider.', see: 'ref-errors' } },
      ],
      links: [
        { from: 'tpl', to: 'inst', sync: true, label: 'create' },
        { from: 'inst', to: 'hb', label: 'initial', via: [[60, 300], [60, 370]] },
        { from: 'evt', to: 'lis', label: 'DOM event' },
        { from: 'lis', to: 'sig' },
        { from: 'sig', to: 'hb', label: 'dirty' },
        { from: 'hb', to: 'dom' },
        { from: 'tpl', to: 'err', fail: true, label: 'throws' },
      ],
      scenarios: [
        { id: 'storm', label: 'Hover storm ×4', load: 4, desc: '<b>The mouse sweeps over many elements quickly.</b> Signal writes are cheap and coalesce: the host-binding step handles many events in one pass.' },
        { id: 'noprov', label: 'Missing provider', down: ['inst'], desc: '<b>The directive injects a service that is not provided.</b> The directive is never created (NG0201) and no behaviour is attached; the element still renders.' },
        { id: 'slowcd', label: 'Heavy page', slow: { hb: 0.2 }, desc: '<b>Change detection is slow</b> because the page is large. Host bindings wait in the queue and the highlight lags. Use OnPush and keep directive bindings cheap.' },
      ],
    },
    {
      id: 'struct', title: 'A structural directive stamping views', vb: [360, 520],
      desc: 'Your condition or count changes. The directive (attached to the <code>&lt;ng-template&gt;</code> anchor) either <b>creates</b> an embedded view from its <code>TemplateRef</code> through the <code>ViewContainerRef</code>, or <b>clears</b> views. Compare with <code>@if</code>, which does the same inside the compiler.',
      normal: 'Normal: changes lead to a mix of view creations and removals.',
      labels: { sent: 'changes', done: 'views live', waiting: 'waiting', retry: 'retries', dlq: 'views destroyed', failed: 'dropped' },
      zones: [{ label: 'ng-template anchor', x: 8, y: 150, w: 344, h: 270, tone: 'sec' }],
      nodes: [
        { id: 'chg', label: 'Input changes', sub: '*appRepeat="n"', icon: '🎛️', x: 180, y: 40, kind: 'source', rate: 1,
          info: { what: 'The bound expression changes (a signal, a permission flag, a count).' } },
        { id: 'dir', label: 'Directive', sub: 'input / effect', icon: '🧲', x: 180, y: 115, conc: 4, cap: 8,
          info: { what: 'Receives the new value through its input and decides what to render.' } },
        { id: 'vcr', label: 'ViewContainerRef', sub: 'anchor in DOM', icon: '📍', x: 180, y: 200, kind: 'sec', conc: 4, cap: 8, w: 120,
          info: { what: 'Holds the list of views; supports create, insert, move, remove, clear.' } },
        { id: 'create', label: 'createEmbeddedView', sub: 'TemplateRef + ctx', icon: '🆕', x: 100, y: 300, w: 110, conc: 2, cap: 3, maxWait: 10,
          info: { what: 'Stamps a view from the template with a context object; creation pass runs, then it joins change detection.' } },
        { id: 'clear', label: 'clear / remove', sub: 'destroy views', icon: '🗑️', x: 270, y: 300, kind: 'dlq', queue: true, qmax: 30, w: 96,
          info: { what: 'Destroys the views; their cleanup callbacks run.' } },
        { id: 'dom', label: 'DOM', sub: 'rows on screen', icon: '🖥️', x: 180, y: 400, kind: 'store', w: 110, conc: 10, cap: 30,
          info: { what: 'Nodes appear after the anchor comment.' } },
      ],
      links: [
        { from: 'chg', to: 'dir' },
        { from: 'dir', to: 'vcr' },
        { from: 'vcr', to: 'create', w: 3, label: 'render' },
        { from: 'vcr', to: 'clear', w: 1, label: 'hide' },
        { from: 'create', to: 'dom' },
      ],
      scenarios: [
        { id: 'flap', label: 'Flapping ×4', load: 4, desc: '<b>The condition flips four times as often</b> (a feature flag polled aggressively). Creating views is the expensive path and queues up. Debounce the source or keep the view and hide it with CSS.' },
        { id: 'heavy', label: 'Heavy template', slow: { create: 0.2 }, desc: '<b>The stamped template is expensive.</b> Create waits; consider <code>@defer</code> or simpler markup.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Matching and running an attribute directive', diagram: 'attr',
      steps: [
        { t: 'Compile time: selector matching', nodes: ['tpl'], d: '<p>When the template is compiled, every element is matched against the selectors of directives in scope. The result is baked into the template function as a list of directive indexes for that element.</p>', tip: 'This is why <code>imports</code> matters: a directive not imported never matches.' },
        { t: 'Creation: the directive is instantiated', links: ['tpl>inst'], d: '<p>Angular calls the directive factory. Dependencies come from the node injector of the host element; sibling directives on the same element are visible.</p>' },
        { t: 'Host bindings are registered', nodes: ['inst'], d: '<p>The <code>hostBindings</code> function runs in creation mode (registers <code>(mouseenter)</code>) and in update mode (evaluates <code>[style.background]</code>) on every check.</p>' },
        { t: 'The user hovers', links: ['evt>lis', 'lis>sig'], d: '<p>The listener calls <code>active.set(true)</code>. In zoneless apps the listener wrapper also notifies the scheduler.</p>' },
        { t: 'Change detection runs the host bindings', links: ['sig>hb'], d: '<p>The host binding re-evaluates its expression, compares with the stored value and decides whether the DOM changes.</p>' },
        { t: 'One style write', links: ['hb>dom'], d: '<p>Only <code>style.background</code> is written. Static attributes and other bindings are untouched.</p>' },
      ],
    },
    {
      title: 'What *appRepeat="3" does', diagram: 'struct',
      steps: [
        { t: 'Compiler desugars the asterisk', nodes: ['dir'], d: '<p><code>&lt;li *appRepeat="3"&gt;</code> becomes <code>&lt;ng-template [appRepeat]="3"&gt;&lt;li&gt;&lt;/li&gt;&lt;/ng-template&gt;</code>. The directive attaches to the template, which renders as a comment anchor.</p>' },
        { t: 'The input arrives', links: ['chg>dir'], d: '<p>The binding writes <code>3</code> into the <code>appRepeat</code> input; an <code>effect</code> (or <code>ngOnChanges</code>/setter in older code) reacts.</p>' },
        { t: 'Ask the container', links: ['dir>vcr'], d: '<p>The directive uses its injected <code>ViewContainerRef</code>, which points at the anchor in the DOM.</p>' },
        { t: 'Stamp views', links: ['vcr>create', 'create>dom'], d: '<p><code>createEmbeddedView(templateRef, context)</code> runs the template\'s creation pass; context keys become <code>let</code> variables. The nodes are inserted after the anchor.</p>' },
        { t: 'Clear on change', links: ['vcr>clear'], d: '<p><code>clear()</code> destroys the existing views (running their cleanups) before new ones are made, or removes a single view with <code>remove(index)</code>.</p>', warn: 'Re-creating all views on every change is expensive; update the context of existing views when you can.' },
      ],
    },
  ],

  options: {
    intro: 'Ways to reuse behaviour across templates. Modern default: <b>host-metadata attribute directives, composed with host directives</b>.',
    cols: ['', 'Attribute directive', 'Structural directive', 'Host directive', 'Component', 'Base class (inheritance)', 'Pipe / computed'],
    rows: [
      ['Adds', 'Behaviour on existing element', 'Render / repeat / remove a template', 'Bundle of behaviours on a host', 'New UI + template', 'Shared code in subclasses', 'Value transformation'],
      ['Touches DOM', 'Host element only', 'Creates views', 'Host element', 'Own view', 'Depends', 'No'],
      ['Composable', 'Many per element', 'One <code>*</code> per element', 'Yes, nested', 'One component per element', 'Single inheritance', 'Chainable pipes'],
      ['Syntax cost', 'Attribute', '<code>*name</code> + microsyntax', 'In metadata, invisible to users', 'Element', 'None', '<code>| pipe</code>'],
      ['Testability', 'Small host test', 'Host test', 'Through the component', 'High', 'Awkward', 'Very high'],
      ['Status', 'Recommended', 'Rarely custom; use @if/@for', 'Recommended for composition', 'Default for UI', 'Avoid for new code', 'Recommended for display'],
    ],
    best: [
      { name: 'Attribute directive + host metadata', when: 'Hover/focus effects, auto-focus, click-outside, input masks, ARIA helpers.' },
      { name: 'Structural directive', when: 'Permission or feature-flag rendering, portals, custom virtual-scroll style containers. Built-in <code>@if</code>/<code>@for</code> otherwise.' },
      { name: 'Host directives', when: 'Several components should share the same behaviour bundle (focus ring + disabled + tooltip).' },
      { name: 'Component', when: 'There is real markup and styling to encapsulate.' },
      { name: 'Pipe / computed', when: 'It is only a display transformation.' },
    ],
  },
  decide: {
    title: 'Directive, component, pipe or service?', start: 'q1',
    nodes: {
      q1: { q: 'Does it need its own template and styles?', a: [['Yes', 'rComp'], ['No', 'q2']] },
      q2: { q: 'Is it only turning a value into another value for display?', a: [['Yes', 'rPipe'], ['No', 'q3']] },
      q3: { q: 'Does it need to add or remove template content?', a: [['Yes', 'rStruct'], ['No', 'q4']] },
      q4: { q: 'Is it behaviour tied to an element (events, classes, attributes, focus)?', a: [['Yes', 'q5'], ['No', 'rService']] },
      q5: { q: 'Do several components need the same bundle of behaviours?', a: [['Yes', 'rHost'], ['No', 'rAttr']] },
      rComp: { r: 'Component', why: 'Own view, encapsulated CSS, clear inputs and outputs.' },
      rPipe: { r: 'Pipe (or <code>computed()</code>)', why: 'Pure and cached; no DOM needed.' },
      rStruct: { r: 'Built-in <code>@if</code>/<code>@for</code>, else a custom structural directive', why: 'Custom only for reusable container logic.' },
      rAttr: { r: 'Attribute directive with <code>host</code> metadata', why: 'Smallest unit of reusable element behaviour.' },
      rHost: { r: 'Host directives composed into a component', why: 'Composition without inheritance; hide inputs you do not want to expose.' },
      rService: { r: 'Injectable service', why: 'Logic without an element belongs in DI.' },
    },
  },

  build: {
    intro: 'Build three small, reusable pieces: a <b>click-outside</b> attribute directive, a <b>permission</b> structural directive, and a <b>host-directive</b> button.',
    arch: 'Files under <code>src/app/shared/</code>: <code>click-outside.ts</code>, <code>has-role.ts</code>, <code>focus-ring.ts</code>, <code>action-button.ts</code>.',
    steps: [
      { t: 'Generate directive files', shell: 'ng generate directive shared/click-outside\nng generate directive shared/has-role\nng generate directive shared/focus-ring\nng generate component shared/action-button' },
      { t: 'Click-outside attribute directive', d: 'Listens on the document with a host listener and emits an output.',
        code: `// shared/click-outside.ts
import { Directive, ElementRef, inject, output } from '@angular/core';

@Directive({
  selector: '[appClickOutside]',
  host: { '(document:click)': 'onDoc($event)' },
})
export class ClickOutside {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  appClickOutside = output<MouseEvent>();
  onDoc(e: MouseEvent) {
    if (!this.el.nativeElement.contains(e.target as Node)) this.appClickOutside.emit(e);
  }
}` },
      { t: 'Permission structural directive', d: 'Renders its template only if the current user has a role. Updates when the signal changes.',
        code: `// shared/has-role.ts
import { Directive, TemplateRef, ViewContainerRef, effect, inject, input, signal } from '@angular/core';

export const currentRoles = signal<string[]>(['viewer']);   // in real code: an injectable AuthService

@Directive({ selector: '[appHasRole]' })
export class HasRole {
  appHasRole = input.required<string>();
  private tpl = inject(TemplateRef);
  private vcr = inject(ViewContainerRef);
  constructor() {
    effect(() => {
      const allowed = currentRoles().includes(this.appHasRole());
      this.vcr.clear();
      if (allowed) this.vcr.createEmbeddedView(this.tpl);
    });
  }
}` },
      { t: 'Compose with host directives', d: 'The button reuses <code>FocusRing</code> and exposes only <code>disabled</code> of another directive.',
        code: `// shared/action-button.ts
import { Component } from '@angular/core';
import { FocusRing } from './focus-ring';

@Component({
  selector: 'button[appAction]',
  hostDirectives: [FocusRing],
  host: { class: 'action' },
  template: \`<ng-content />\`,
})
export class ActionButton {}` },
      { t: 'Test a directive through a host', d: 'Dispatch a document click and assert the output fired.',
        test: `@Component({ imports: [ClickOutside], template: '<div appClickOutside (appClickOutside)="n = n + 1"></div>' })
class Host { n = 0; }

it('emits when clicking outside', () => {
  const f = TestBed.createComponent(Host);
  f.detectChanges();
  document.body.click();
  expect(f.componentInstance.n).toBe(1);
});` },
    ],
    verify: ['Clicking elsewhere on the page emits <code>appClickOutside</code>.', 'Changing <code>currentRoles</code> shows or hides the guarded block.', 'Every <code>button[appAction]</code> shows the focus ring without extra attributes.'],
  },

  pitfalls: [
    { t: 'Directive not applied', symptom: 'Nothing happens; no error.', cause: 'The directive is not in the <code>imports</code> of the component using it, or the selector misses (a typo, wrong brackets).', fix: 'Import it; check the selector. Unknown <i>property bindings</i> do error, plain attributes silently do not.' },
    { t: 'Directly mutating nativeElement', symptom: 'Works in the browser, breaks in SSR or tests; fights with Angular\'s own class/style handling.', cause: 'Direct DOM writes bypass Angular.', fix: 'Use host bindings or <code>Renderer2</code>; measure in <code>afterNextRender</code>.' },
    { t: 'Recreating all views on every change', symptom: 'Flicker and lost state in a custom structural directive.', cause: '<code>clear()</code> then <code>createEmbeddedView</code> each time.', fix: 'Create once and update the view context, or only clear when the condition flips.' },
    { t: 'Listener leaks with document listeners', symptom: 'Handlers keep running after the component is gone.', cause: 'Manual <code>addEventListener</code> without cleanup.', fix: 'Use <code>host: { \'(document:click)\': ... }</code>, which Angular removes automatically.' },
    { t: 'Two structural directives on one element', symptom: 'Template parse error: can\'t have multiple template bindings on one element.', cause: 'Only one <code>*</code> per element.', fix: 'Wrap with <code>&lt;ng-container *dirA&gt;</code> or use blocks.' },
    { t: 'Host directive inputs not available', symptom: 'Binding to the host directive\'s input says it is not a known property.', cause: 'Inputs are hidden unless exposed.', fix: 'List them in <code>inputs: [\'tip: hint\']</code>; host directive must be standalone.' },
    { t: 'Inheritance for sharing behaviour', symptom: 'Base classes grow hooks and conflicts.', cause: 'Single inheritance does not compose.', fix: 'Host directives or services.' },
  ],
  checklist: [
    'Directive selectors use an app prefix and attribute style: <code>[appName]</code>.',
    'Host bindings and listeners are in the <code>host</code> metadata.',
    'No direct <code>nativeElement</code> writes; Renderer2 or bindings used.',
    'Directive inputs are <code>input()</code>; outputs <code>output()</code>.',
    'Structural directives provide <code>ngTemplateContextGuard</code> when they have a context.',
    'Composition uses <code>hostDirectives</code> rather than base classes.',
    'Document-level listeners use <code>(document:event)</code> host keys.',
    'Directives tested through a small host component; SSR-safe.',
  ],
  quiz: [
    { q: 'What does <code>*appRepeat="3"</code> desugar to?', a: ['<code>&lt;div appRepeat="3"&gt;</code>', '<code>&lt;ng-template [appRepeat]="3"&gt;...&lt;/ng-template&gt;</code>', '<code>@for</code>', 'A component'], c: 1, why: 'The element is wrapped in an <code>ng-template</code> that the directive controls.' },
    { q: 'Which two things does a structural directive typically inject?', a: ['ElementRef and Renderer2', 'TemplateRef and ViewContainerRef', 'Router and Location', 'NgZone and ApplicationRef'], c: 1, why: 'The template to stamp and the container to insert into.' },
    { q: 'When does Angular match directive selectors to elements?', a: ['Every change detection', 'At compile time', 'When the element is clicked', 'On DOMContentLoaded'], c: 1, why: 'The compiled template already lists directives per element.' },
    { q: 'How do you expose a host directive\'s input under a new name?', a: ['<code>hostDirectives: [{ directive: Tip, inputs: [\'tip: hint\'] }]</code>', '<code>@Input(\'hint\') on the host</code>', 'Not possible', 'Use ElementRef'], c: 0, why: 'The composition API lists exposed inputs with an optional alias.' },
    { q: 'Which is preferred for a conditional class today?', a: ['<code>[ngClass]</code>', '<code>[class.active]="cond"</code>', '<code>setAttribute</code>', '<code>@HostBinding</code> only'], c: 1, why: 'Class bindings are compiled to dedicated instructions.' },
    { q: 'Why add a static <code>ngTemplateContextGuard</code>?', a: ['Runtime security', 'So the template type-checker knows the context variable types', 'To speed up change detection', 'To enable SSR'], c: 1, why: 'It narrows the context type for <code>let-</code> variables.' },
    { q: 'Where do you put a <code>document:click</code> listener in a directive?', a: ['In <code>host</code> as <code>\'(document:click)\'</code>', 'In the constructor with addEventListener and no cleanup', 'In a pipe', 'In index.html'], c: 0, why: 'Angular registers and removes it with the directive.' },
  ],

  playground: [
    {
      title: 'Attribute directive with host metadata',
      desc: 'A highlight directive whose alias input is also its selector. State is a signal; the host binds the style; hover listeners set the signal.',
      try: ['Hover each paragraph.', 'Change the color string.', 'Add a <code>(click)</code> host listener that toggles a locked state.'],
      code: `import { Component, Directive, input, signal } from '@angular/core';

@Directive({
  selector: '[appHighlight]',
  exportAs: 'highlight',
  host: {
    '[style.background]': 'active() ? (color() || "gold") : null',
    '[style.cursor]': '"pointer"',
    '(mouseenter)': 'active.set(true)',
    '(mouseleave)': 'active.set(false)',
  },
})
class Highlight {
  color = input('gold', { alias: 'appHighlight' });
  active = signal(false);
}

@Component({
  selector: 'app-root',
  imports: [Highlight],
  template: \`
    <p appHighlight>Default gold</p>
    <p appHighlight="lightblue" #h="highlight">Light blue (hovered: {{ h.active() }})</p>
    <p [appHighlight]="'pink'">Pink via binding</p>
  \`,
})
export class App {}` },
    {
      title: 'Your own structural directive (*appRepeat)',
      desc: 'Uses <code>TemplateRef</code> + <code>ViewContainerRef</code> and a typed context with <code>ngTemplateContextGuard</code>. Microsyntax: <code>let i = index</code>, <code>let total = count</code>.',
      try: ['Click + and -.', 'Switch the directive body to a <code>&lt;li&gt;</code> with <code>$implicit</code>.', 'Make it update existing views instead of clearing.'],
      code: `import { Component, Directive, TemplateRef, ViewContainerRef, effect, inject, input, signal } from '@angular/core';

interface RepeatCtx { $implicit: number; index: number; count: number; }

@Directive({ selector: '[appRepeat]' })
class Repeat {
  appRepeat = input.required<number>();
  private tpl = inject<TemplateRef<RepeatCtx>>(TemplateRef);
  private vcr = inject(ViewContainerRef);
  static ngTemplateContextGuard(_d: Repeat, _c: unknown): _c is RepeatCtx { return true; }
  constructor() {
    effect(() => {
      const n = this.appRepeat();
      this.vcr.clear();
      for (let i = 0; i < n; i++) this.vcr.createEmbeddedView(this.tpl, { $implicit: i + 1, index: i, count: n });
    });
  }
}

@Component({
  selector: 'app-root',
  imports: [Repeat],
  template: \`
    <button (click)="n.update(v => Math.max(0, v - 1))">-</button> {{ n() }} <button (click)="n.update(v => v + 1)">+</button>
    <ul><li *appRepeat="n(); let num; let idx = index; let total = count">#{{ num }} (index {{ idx }} of {{ total }})</li></ul>
  \`,
})
export class App { n = signal(3); Math = Math; }` },
    {
      title: 'Host directives: compose behaviour, expose one input',
      desc: 'A component adds a <code>FocusRing</code> directive and a <code>Tooltip</code> directive to its own host. Only the tooltip\'s <code>tip</code> input is exposed, renamed to <code>hint</code>. Inspect the button in DevTools.',
      try: ['Tab to the button to see the ring.', 'Try binding <code>[tip]</code> on the button: it is not exposed.', 'Add a third host directive.'],
      code: `import { Component, Directive, ElementRef, inject, input, signal } from '@angular/core';

@Directive({
  host: { '[class.ring]': 'focused()', '(focusin)': 'focused.set(true)', '(focusout)': 'focused.set(false)' },
})
class FocusRing { focused = signal(false); }

@Directive({ host: { '[attr.title]': 'tip()' } })
class Tooltip {
  tip = input('');
  constructor() { console.log('Tooltip attached to', inject(ElementRef).nativeElement.tagName); }
}

@Component({
  selector: 'button[fancy]',
  hostDirectives: [FocusRing, { directive: Tooltip, inputs: ['tip: hint'] }],
  styles: \`:host { padding: 6px 12px; } :host(.ring) { outline: 3px solid royalblue; }\`,
  template: \`<ng-content />\`,
})
class FancyButton {}

@Component({
  selector: 'app-root',
  imports: [FancyButton],
  template: \`<button fancy hint="Saves your work">Save</button> <button fancy hint="Throws it away">Discard</button>\`,
})
export class App {}` },
  ],
});

BOOK.add({
  id: 'pipes', part: 7, order: 2, icon: '🚰', minutes: 40,
  title: 'Pipes',
  tagline: 'Built-in and custom pipes, pure vs impure and how memoisation works, the async pipe internals, locale data, and when a computed signal is better.',
  summary: 'A <b>pipe</b> is a small class with a <code>transform()</code> method that turns a value into a display value inside a template: <code>{{ price | currency }}</code>. <b>Pure</b> pipes (the default) re-run only when their input values change by identity, so Angular can <b>memoise</b> them; <b>impure</b> pipes (<code>async</code>, <code>json</code>, <code>keyvalue</code>, <code>slice</code>) run on every check and keep internal state.',
  analogy: 'A pure pipe is a <b>pocket calculator with a memory key</b>: you give it the same numbers and it just shows the last answer. An impure pipe is a <b>clerk who must re-check the shelf every time</b> you walk past, because the contents might have changed without anyone telling the clerk.',
  points: [
    'Use pipes (or <code>computed()</code>) for <b>display formatting</b>: dates, numbers, currency, text case. They keep templates readable and logic testable.',
    'The default is <b>pure</b>: <code>transform</code> runs again only when the input value or any pipe argument has a new identity (<code>Object.is</code>). Mutating an array in place does not re-run a pure pipe.',
    '<b>Impure</b> pipes (<code>pure: false</code>) run on every change detection pass. Built-in impure pipes: <code>async</code>, <code>json</code>, <code>keyvalue</code>, <code>slice</code>. Avoid writing expensive impure pipes.',
    'Every <b>use</b> of a pipe in a template gets its <b>own pipe instance</b>, so pipes can hold state (the async pipe holds a subscription).',
    '<code>async</code> subscribes, stores the latest value, calls <code>markForCheck()</code> on emissions and unsubscribes on destroy; it returns <code>null</code> until the first value.',
    'The default locale is <code>en-US</code>. For other locales register locale data (<code>registerLocaleData</code>) and set <code>LOCALE_ID</code>, or pass a locale argument.',
    'In modern signal code a <code>computed()</code> in the class often replaces a pipe: it is cached too, testable without a template, and not limited to display.',
  ],
  read: [
    { h: 'Built-in pipes at a glance', p: `
      <table><tr><th>Pipe</th><th>Example</th><th>Notes</th></tr>
      <tr><td><code>date</code></td><td><code>{{ d | date:'mediumDate' }}</code>, <code>date:'yyyy-MM-dd HH:mm':'+0530'</code></td><td>Format names (<code>short</code>, <code>medium</code>, <code>longDate</code>...) or tokens; optional timezone and locale arguments. Accepts Date, ISO string, number.</td></tr>
      <tr><td><code>currency</code></td><td><code>{{ p | currency:'INR':'symbol':'1.0-0':'en-IN' }}</code></td><td>Arguments: currency code, display (<code>symbol</code>, <code>code</code>, <code>symbol-narrow</code>), digits info, locale.</td></tr>
      <tr><td><code>number</code> (DecimalPipe)</td><td><code>{{ n | number:'1.2-2' }}</code></td><td><code>minInt.minFraction-maxFraction</code>. Note the pipe name is <code>number</code>.</td></tr>
      <tr><td><code>percent</code></td><td><code>{{ 0.256 | percent:'1.0-1' }}</code></td><td>Multiplies by 100.</td></tr>
      <tr><td><code>uppercase</code>, <code>lowercase</code>, <code>titlecase</code></td><td><code>{{ s | titlecase }}</code></td><td>Simple case transforms (locale-unaware).</td></tr>
      <tr><td><code>slice</code></td><td><code>{{ list | slice:0:3 }}</code></td><td>Works on arrays and strings; impure.</td></tr>
      <tr><td><code>json</code></td><td><code>&lt;pre&gt;{{ obj | json }}&lt;/pre&gt;</code></td><td>Debugging only; impure.</td></tr>
      <tr><td><code>keyvalue</code></td><td><code>@for (e of obj | keyvalue; track e.key)</code></td><td>Objects and Maps to <code>{ key, value }</code> list, sorted by key by default; second arg is a compare function. Impure (has an internal differ).</td></tr>
      <tr><td><code>i18nPlural</code>, <code>i18nSelect</code></td><td><code>{{ n | i18nPlural: map }}</code></td><td>Plural / gender message selection with a mapping object (<code>'=0'</code>, <code>'=1'</code>, <code>other</code>, <code>#</code> placeholder).</td></tr>
      <tr><td><code>async</code></td><td><code>{{ data$ | async }}</code></td><td>Observable or Promise to latest value. Impure.</td></tr></table>
      <p>Import what you use in the component\'s <code>imports</code> (<code>DatePipe</code>, <code>CurrencyPipe</code>, <code>DecimalPipe</code>, <code>PercentPipe</code>, <code>AsyncPipe</code>, <code>JsonPipe</code>, <code>KeyValuePipe</code>, <code>SlicePipe</code>, <code>TitleCasePipe</code>, <code>UpperCasePipe</code>, <code>LowerCasePipe</code>, <code>I18nPluralPipe</code>, <code>I18nSelectPipe</code>). Pipe precedence: <code>a | p1 | p2</code> chains left to right, and a pipe binds looser than a ternary, so write <code>(cond ? a : b) | uppercase</code>.</p>` },
    { h: 'How pipes work inside', p: `
      <p>A pipe class is compiled to a <code>ɵpipe</code> definition (<code>ɵɵdefinePipe</code>) with a <code>name</code>, <code>pure</code> flag and a factory. For the template <code>{{ price() | currency:'USD' }}</code> the compiler emits:</p>
      <pre><code>// creation pass, once per use
ɵɵpipe(5, 'currency');                       // instantiate the pipe: a new CurrencyPipe(locale, ...)
// update pass, every check
ɵɵtextInterpolate(ɵɵpipeBind2(5, 6, ctx.price(), 'USD'));</code></pre>
      <p><code>ɵɵpipeBind1..4</code>/<code>ɵɵpipeBindV</code> take the pipe\'s slot, a binding slot, the value and arguments. For a <b>pure</b> pipe the runtime stores the last arguments in the view\'s binding slots, compares with <code>Object.is</code>, and calls <code>transform</code> <b>only if something changed</b>; otherwise it returns the stored result. For an <b>impure</b> pipe it always calls <code>transform</code>. That is the whole mechanism of "memoisation", and it is memoisation of <b>one</b> previous call per usage, not a cache keyed by arguments.</p>
      <p>Because the pipe is instantiated <b>per use</b> in the template, two <code>| async</code> expressions create two subscriptions, and pipe fields are not shared. Pipes may <code>inject()</code> services (the built-in locale pipes inject <code>LOCALE_ID</code>).</p>` },
    { h: 'Pure vs impure and the array-mutation trap', p: `
      <pre><code>@Pipe({ name: 'only' })                 // pure (default)
export class OnlyPipe implements PipeTransform {
  transform(list: Item[], kind: string): Item[] {
    return list.filter(i =&gt; i.kind === kind);   // new array each CALL, but called only when list or kind identity changes
  }
}</code></pre>
      <p><b>The trap:</b> <code>items.push(x)</code> keeps the same array identity, so <code>items | only:'a'</code> does not update. Fix by replacing the array (<code>items = [...items, x]</code> or a signal <code>update</code>). Making the pipe <code>pure: false</code> "fixes" it but runs <code>filter</code> on every check of the view, which can be hundreds of times per second for a busy page. The Angular team removed the old <code>filter</code> and <code>orderBy</code> pipes for exactly this reason.</p>
      <table><tr><th></th><th>Pure</th><th>Impure</th></tr>
      <tr><td>Runs</td><td>When input identity changes</td><td>Every change detection pass</td></tr>
      <tr><td>Detects in-place mutation</td><td>No</td><td>Yes (if transform inspects the contents)</td></tr>
      <tr><td>Cost</td><td>Near zero when unchanged</td><td>Proportional to passes</td></tr>
      <tr><td>Has state</td><td>Should not</td><td>May (async subscription)</td></tr>
      <tr><td>Use for</td><td>Formatting, mapping</td><td>Streams, deep-state inspection</td></tr></table>
      <p>Make the result <b>deterministic</b> in a pure pipe: depending on <code>Date.now()</code> or a service value that changes means the result goes stale because the pipe is not re-run.</p>` },
    { h: 'Writing a custom pipe', p: `
      <pre><code>@Pipe({ name: 'initials' })
export class InitialsPipe implements PipeTransform {
  transform(name: string | null | undefined, max = 2): string {
    if (!name) return '';
    return name.split(/\\s+/).filter(Boolean).slice(0, max).map(w =&gt; w[0].toUpperCase()).join('');
  }
}
// {{ user.name | initials }}   {{ user.name | initials:3 }}</code></pre>
      <ul>
        <li>Standalone by default; list it in the component\'s <code>imports</code>.</li>
        <li><code>transform(value, ...args)</code>; the first parameter is the left side. Type your parameters; strict templates check them.</li>
        <li>Handle <code>null</code>/<code>undefined</code> (inputs are often async).</li>
        <li>Inject services with <code>inject()</code> (for example a <code>TranslateService</code>); then the pipe is only pure if the service value cannot change.</li>
        <li><b>Test</b> as a plain class: <code>expect(new InitialsPipe().transform('Ana Bose')).toBe('AB')</code>. If it uses <code>inject()</code>, run it with <code>TestBed.runInInjectionContext</code>.</li>
        <li>The name should be <b>lowerCamelCase</b> and unique within scope. A pipe is not a place for side effects or HTTP.</li>
      </ul>` },
    { h: 'The async pipe, inside', p: `
      <p><code>AsyncPipe</code> is impure and stateful. In outline (from the Angular source):</p>
      <ol>
        <li>First <code>transform(obs)</code>: no subscription yet, so it <b>subscribes</b> (using a Promise strategy or a subscribable strategy) and returns the stored <code>_latestValue</code>, initially <code>null</code>.</li>
        <li>Each emission runs <code>_updateLatestValue</code>, stores the value and calls <b><code>ChangeDetectorRef.markForCheck()</code></b>, which schedules a refresh of this view and its ancestors. This is why the async pipe works with OnPush and zoneless apps.</li>
        <li>Every later <code>transform(obs)</code> call (every check, since it is impure) just compares references: same object returns the stored value; a <b>different</b> observable disposes the old subscription, resets to <code>null</code> and subscribes to the new one.</li>
        <li><code>ngOnDestroy</code> unsubscribes. Errors thrown by the stream go to the application error handler.</li>
      </ol>
      <p><b>Consequences.</b> (1) Create the observable <b>once</b> (a field), never inline <code>{{ http.get(...) | async }}</code> or <code>obs$.pipe(...)</code> in the template: a new observable every check means resubscribing forever. (2) Each <code>| async</code> is a separate subscription; use <code>@let user = user$ | async;</code> or <code>@if (user$ | async; as user)</code> to subscribe once. (3) The result is <code>null</code> before the first emission, so guard or use a default. (4) It does not handle <b>signals</b>: just call them. In modern code prefer <code>toSignal(obs$)</code> in the class and read the signal in the template; use <code>async</code> when the stream is already in the template-facing API.</p>` },
    { h: 'Pipes vs computed signals: approaches', p: `
      <table><tr><th></th><th>Pure pipe</th><th><code>computed()</code> in class</th><th>Method in template</th><th>Impure pipe</th></tr>
      <tr><td>When it runs</td><td>Input identity changes</td><td>A read signal changes</td><td>Every pass</td></tr>
      <tr><td>Where logic lives</td><td>Reusable class, any template</td><td>One component / store</td><td>One component</td></tr>
      <tr><td>Reuse in many templates</td><td>Excellent</td><td>Needs a shared helper</td><td>Poor</td></tr>
      <tr><td>Parameters from template</td><td>Yes (<code>| fmt:arg</code>)</td><td>No (fixed to signals)</td><td>Yes</td></tr>
      <tr><td>Works on row values inside <code>@for</code></td><td>Yes</td><td>Awkward (needs per-row computed)</td><td>Yes but costly</td></tr>
      <tr><td>Usable outside templates</td><td>Instantiate manually</td><td>Yes</td><td>Yes</td></tr></table>
      <p><b>Rule of thumb:</b> formatting a value you see inside a template (a row\'s date, a price) is a <b>pure pipe</b>. Deriving a whole collection or state (filtered, sorted, totals) from signals is a <b>computed</b>. Never filter or sort inside the template with a method.</p>` },
    { h: 'Locale data, time zones and number formats', p: `
      <p><code>DatePipe</code>, <code>CurrencyPipe</code>, <code>DecimalPipe</code> and <code>PercentPipe</code> use the app\'s <b>locale</b>. Only <code>en-US</code> data is bundled. For anything else:</p>
      <pre><code>// main.ts / app.config.ts
import { registerLocaleData } from '@angular/common';
import localeEnIN from '@angular/common/locales/en-IN';
registerLocaleData(localeEnIN);

export const appConfig: ApplicationConfig = {
  providers: [{ provide: LOCALE_ID, useValue: 'en-IN' }],
};
// {{ 1234567.5 | currency:'INR' }}  gives  ₹12,34,567.50  (lakh grouping from the locale)</code></pre>
      <ul>
        <li>Pass a locale per pipe call instead of globally: <code>{{ v | currency:'EUR':'symbol':'1.2-2':'de' }}</code> (still requires registered data for <code>de</code>).</li>
        <li><b>Time zones.</b> The date pipe shows the browser\'s local zone by default. Pass <code>'UTC'</code> or an offset such as <code>'+0530'</code> as the third argument, or set app-wide defaults through the <code>DATE_PIPE_DEFAULT_OPTIONS</code> injection token (<code>{ dateFormat, timezone }</code>).</li>
        <li><b>Outside templates</b> use the functions <code>formatDate</code>, <code>formatCurrency</code>, <code>formatNumber</code> from <code>@angular/common</code>.</li>
        <li><b>Full i18n</b> (translated text, ICU plurals) is a separate topic: see the i18n chapter; pipes only format values.</li>
      </ul>` },
    { h: 'Pitfalls specific to pipes in templates', p: `
      <ul>
        <li><b>Pipe in an event binding is not allowed.</b> Pipes are for value expressions. Compute in the class for handlers.</li>
        <li><b>Chained pipes allocate.</b> <code>list | slice:0:10 | keyvalue</code> are impure; avoid running them on big collections every pass.</li>
        <li><b>Argument identity.</b> <code>{{ v | fmt: { a: 1 } }}</code>: the literal object is memoised by the compiler (<code>pureFunction</code>), so it does not defeat purity; a variable that creates a new object each check does.</li>
        <li><b>Sorting/filtering in pipes</b> hides cost and makes pagination and tests hard: move to <code>computed()</code> or the store.</li>
      </ul>` },
  ],
  terms: [
    ['Pipe', 'A class with <code>transform()</code> used in templates with <code>value | name:arg</code> to format a value.'],
    ['PipeTransform', 'The interface a pipe implements: <code>transform(value, ...args)</code>.'],
    ['Pure pipe', 'Default. Re-run only when its input value or arguments change by identity; result is reused otherwise.'],
    ['Impure pipe', '<code>@Pipe({ pure: false })</code>. Runs on every change detection pass; can hold state.'],
    ['Memoisation', 'Reusing the last result when inputs are unchanged. Pure pipes remember only the last call per use.'],
    ['pipeBind', 'Internal template instruction (<code>ɵɵpipeBind1..4</code>) that invokes a pipe with change detection logic.'],
    ['Async pipe', 'Impure pipe that subscribes to an Observable or Promise, exposes its latest value and unsubscribes on destroy.'],
    ['markForCheck', '<code>ChangeDetectorRef</code> method that flags the view and its ancestors for the next check; used by the async pipe.'],
    ['LOCALE_ID', 'Injection token for the app locale used by locale-aware pipes. Default <code>en-US</code>.'],
    ['registerLocaleData', 'Function that registers locale data (from <code>@angular/common/locales/*</code>) so pipes can format for it.'],
    ['Digits info', 'The <code>\'1.2-2\'</code> format string of number pipes: min integer digits, min and max fraction digits.'],
    ['i18nPlural', 'Pipe picking a message from a map by plural category, replacing <code>#</code> with the value.'],
    ['KeyValue differ', 'Internal change detector of <code>keyvalue</code> that keeps the result array stable when content is unchanged.'],
    ['toSignal', 'Function from <code>rxjs-interop</code> that turns an observable into a signal; an alternative to <code>async</code>.'],
  ],
  links: [
    ['angular.dev: Pipes', 'https://angular.dev/guide/templates/pipes'],
    ['angular.dev: Custom pipes', 'https://angular.dev/guide/templates/pipes'],
    ['angular.dev: DatePipe API', 'https://angular.dev/api/common/DatePipe'],
    ['angular.dev: AsyncPipe API', 'https://angular.dev/api/common/AsyncPipe'],
    ['angular.dev: Locales and i18n formatting', 'https://angular.dev/guide/i18n/format-data-locale'],
    ['angular.dev: toSignal', 'https://angular.dev/api/core/rxjs-interop/toSignal'],
  ],
  related: ['directives', 'templates', 'rxjs-interop', 'i18n'],

  arch: [
    {
      id: 'pipe', title: 'A pure pipe and its memo', vb: [360, 540],
      desc: 'Change detection evaluates the pipe binding. For a <b>pure</b> pipe the runtime first compares the input with the one stored last time: same identity returns the <b>cached result</b>; different calls <code>transform()</code>. An <b>impure</b> pipe would send every pass down the expensive branch.',
      normal: 'Normal: most passes are cache hits; a few really call transform.',
      labels: { sent: 'CD passes', done: 'bindings done', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      zones: [{ label: 'ɵɵpipeBind', x: 8, y: 195, w: 344, h: 220, tone: 'sec' }],
      nodes: [
        { id: 'src', label: 'Check pass', sub: 'any signal/event', icon: '🔄', x: 180, y: 40, kind: 'source', rate: 2,
          info: { what: 'A change detection pass reaches the view that uses the pipe. This happens whether or not the pipe\'s input changed.' } },
        { id: 'cd', label: 'Update block', sub: 'bindings run', icon: '🧮', x: 180, y: 120, queue: true, qmax: 20, conc: 3, cap: 6,
          info: { what: 'The update half of the template evaluates the expression and reaches <code>ɵɵpipeBind1</code>.' } },
        { id: 'bind', label: 'pipeBind', sub: 'compare args', icon: '⚖️', x: 180, y: 220, kind: 'sec', conc: 6, cap: 20,
          info: { what: 'Pure pipe: compare the value and arguments with the stored ones using <code>Object.is</code>.', how: ['Impure: skip the comparison and always call transform'] } },
        { id: 'hit', label: 'Cached result', sub: 'no work', icon: '💾', x: 90, y: 330, w: 100, conc: 10, cap: 40,
          info: { what: 'Inputs unchanged: the stored result is returned.' } },
        { id: 'run', label: 'transform()', sub: 'real work', icon: '⚙️', x: 270, y: 330, w: 100, conc: 2, cap: 3, maxWait: 8,
          info: { what: 'Your pipe method runs, and its result is stored.', breaks: ['Expensive transform + impure = a slow screen'] } },
        { id: 'dom', label: 'Text binding', sub: 'compare, write', icon: '🖥️', x: 180, y: 450, kind: 'store', w: 110, conc: 10, cap: 30,
          info: { what: 'The binding compares the pipe result with its stored value and writes the DOM if different.' } },
        { id: 'err', label: 'Pipe error', sub: 'invalid argument', icon: '🛑', x: 295, y: 220, kind: 'dlq', queue: true, qmax: 10, w: 90,
          info: { what: 'For example <code>InvalidPipeArgument</code> when the date pipe gets a non-date.' } },
      ],
      links: [
        { from: 'src', to: 'cd' },
        { from: 'cd', to: 'bind' },
        { from: 'bind', to: 'hit', w: 8, label: 'same args' },
        { from: 'bind', to: 'run', w: 2, label: 'changed' },
        { from: 'hit', to: 'dom' },
        { from: 'run', to: 'dom' },
        { from: 'bind', to: 'err', fail: true },
      ],
      scenarios: [
        { id: 'storm', label: 'CD storm ×4', load: 4, desc: '<b>Four times more passes</b> (a busy page). Pure pipes stay cheap because nearly all of them hit the cache; an impure pipe would call transform on all of them.' },
        { id: 'heavy', label: 'Heavy transform', slow: { run: 0.2 }, desc: '<b>transform is slow</b> (sorting a big list). Only the changed branch suffers because of purity; fix by moving to a <code>computed()</code> and not recomputing needlessly.' },
        { id: 'bad', label: 'Bad argument', down: ['run'], desc: '<b>transform throws</b> (for example a malformed date string). The error handler logs it and the binding is left unchanged.' },
      ],
    },
    {
      id: 'async', title: 'The async pipe', vb: [360, 540],
      desc: 'An observable emits. The <b>AsyncPipe instance</b> stores the value and calls <code>markForCheck()</code>, change detection runs once, and the template shows the new value. Errors go to the application error handler.',
      normal: 'Normal: emission, store, markForCheck, one coalesced check, DOM update.',
      labels: { sent: 'emissions', done: 'rendered', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      zones: [{ label: 'AsyncPipe instance (per template use)', x: 8, y: 105, w: 344, h: 185, tone: 'net' }],
      nodes: [
        { id: 'obs', label: 'Observable', sub: 'http / interval', icon: '📡', x: 180, y: 40, kind: 'source', rate: 1.5,
          info: { what: 'A stream such as <code>http.get()</code>, a service subject, or <code>interval()</code>. Create it once, not in the template.' } },
        { id: 'pipe', label: 'AsyncPipe', sub: '_latestValue', icon: '🚰', x: 180, y: 150, conc: 6, cap: 12, w: 110,
          info: { what: 'Subscribed on the first transform; stores each value.', how: ['New observable instance: unsubscribe, reset to null, subscribe again'] } },
        { id: 'mark', label: 'markForCheck', sub: 'flag the view', icon: '🚩', x: 180, y: 235, kind: 'sec', conc: 6, cap: 20,
          info: { what: 'Marks the view and its ancestors dirty so OnPush and zoneless apps refresh.' } },
        { id: 'cd', label: 'CD pass', sub: 'coalesced', icon: '🔄', x: 180, y: 330, queue: true, qmax: 20, conc: 2, cap: 4,
          info: { what: 'One pass handles several emissions that happened before it ran.' } },
        { id: 'dom', label: 'Template', sub: 'shows value', icon: '🖥️', x: 180, y: 430, kind: 'store', w: 110, conc: 10, cap: 30,
          info: { what: 'The bound text or block updates.' } },
        { id: 'err', label: 'ErrorHandler', sub: 'stream error', icon: '🛑', x: 295, y: 150, kind: 'dlq', queue: true, qmax: 10, w: 90,
          info: { what: 'Errors from the stream are passed to the application error handler.', see: 'ref-errors' } },
      ],
      links: [
        { from: 'obs', to: 'pipe', label: 'next(v)' },
        { from: 'pipe', to: 'mark' },
        { from: 'mark', to: 'cd', label: 'schedule' },
        { from: 'cd', to: 'dom' },
        { from: 'obs', to: 'err', fail: true, label: 'error', via: [[330, 40], [330, 120]] },
      ],
      scenarios: [
        { id: 'fast', label: 'Fast stream ×5', load: 5, desc: '<b>The stream emits five times as fast</b> (a ticker). Each emission calls <code>markForCheck()</code>, but checks are coalesced, so the CD queue absorbs the burst. Use <code>auditTime</code>/<code>throttleTime</code> if the UI does not need every value.' },
        { id: 'slowcd', label: 'Heavy view', slow: { cd: 0.2 }, desc: '<b>The view is expensive to check.</b> Emissions queue up behind change detection. Split components, use OnPush, or reduce emission rate.' },
        { id: 'errs', label: 'Stream errors', down: ['pipe'], desc: '<b>The pipe cannot deliver</b> (error path). The failure is reported to the error handler and the last value stays on screen. Add <code>catchError</code> in the stream to show a friendly state.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Pure pipe: cache hit and miss', diagram: 'pipe',
      steps: [
        { t: 'A pass reaches the view', links: ['src>cd'], d: '<p>Any signal or event can trigger a pass on a view that contains <code>{{ price() | currency }}</code>, even if <code>price()</code> did not change.</p>' },
        { t: 'The update block calls pipeBind', links: ['cd>bind'], d: '<p>The instruction receives the pipe\'s slot, a binding slot, the value and the arguments.</p>' },
        { t: 'Compare with the last call', nodes: ['bind'], d: '<p>Each argument is compared with <code>Object.is</code> against the values stored in the view\'s binding slots.</p>' },
        { t: 'Hit: reuse the result', links: ['bind>hit', 'hit>dom'], d: '<p>All equal: the stored result is returned without calling <code>transform</code>.</p>', tip: 'This is why a pure pipe is nearly free on unchanged data.' },
        { t: 'Miss: call transform', links: ['bind>run', 'run>dom'], d: '<p>Something changed (new array reference, new date): <code>transform</code> runs and the result is stored for next time.</p>', warn: 'Mutating an array in place does not change its identity: the pure pipe will not re-run.' },
        { t: 'The text binding compares again', nodes: ['dom'], d: '<p>The interpolation then compares the pipe\'s result with what is in the DOM and writes only if different.</p>' },
      ],
    },
    {
      title: 'Async pipe from subscribe to unsubscribe', diagram: 'async',
      steps: [
        { t: 'First transform subscribes', links: ['obs>pipe'], d: '<p>During the first check the pipe receives the observable and subscribes. It returns <code>null</code> because nothing has arrived yet.</p>' },
        { t: 'A value arrives', nodes: ['pipe'], d: '<p>The subscription callback stores <code>_latestValue</code>.</p>' },
        { t: 'markForCheck', links: ['pipe>mark'], d: '<p>The pipe calls <code>markForCheck()</code>, flagging the view and its ancestors so an OnPush view is not skipped.</p>' },
        { t: 'Change detection runs', links: ['mark>cd', 'cd>dom'], d: '<p>On the next scheduled pass <code>transform(obs)</code> is called again (impure), sees the same observable and returns the stored value.</p>' },
        { t: 'Switching the observable', nodes: ['pipe'], d: '<p>If the expression now yields a different observable object, the pipe disposes the old subscription, resets to <code>null</code> and subscribes to the new one.</p>', warn: 'An inline <code>obs$.pipe(...)</code> in the template creates a new observable each pass, causing endless resubscription.' },
        { t: 'Destroy', nodes: ['pipe'], d: '<p><code>ngOnDestroy</code> unsubscribes. No manual cleanup is needed.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Where should a display transformation or async value live? Default: <b>pure pipe for per-value formatting, <code>computed()</code> or <code>toSignal</code> for collections and streams</b>.',
    cols: ['', 'Pure pipe', 'Impure pipe', 'computed() / toSignal()', 'async pipe', 'Method in template', 'Pre-format in store/service'],
    rows: [
      ['Runs when', 'Input identity changes', 'Every pass', 'A signal read changes', 'Observable emits', 'Every pass', 'When data changes'],
      ['Reuse across templates', 'High', 'High', 'Medium', 'High', 'Low', 'Medium'],
      ['Per-row formatting in @for', 'Excellent', 'Costly', 'Awkward', 'Not for formatting', 'Costly', 'Pre-mapped rows'],
      ['Needs subscription management', 'No', 'No', 'toSignal handles it', 'Handled', 'No', 'No'],
      ['Test as plain code', 'Yes', 'Yes', 'Yes', 'Needs async', 'Needs component', 'Yes'],
      ['Verdict', 'Default for formatting', 'Avoid unless stateful', 'Default for derived data', 'Fine for streams', 'Only trivial getters', 'Good for heavy mapping'],
    ],
    best: [
      { name: 'Pure pipe', when: 'Dates, currency, initials, file sizes, truncation: small value transforms used in many places.' },
      { name: 'computed / toSignal', when: 'Filtering, sorting, totals, or a stream you want as a signal; one place, cached.' },
      { name: 'async pipe', when: 'You already expose an observable and want an automatic subscription in the template.' },
      { name: 'Impure pipe', when: 'You truly need to look inside a mutable structure or hold state. Rare; measure the cost.' },
      { name: 'Pre-format in the service', when: 'A big list needs expensive per-row formatting; do it once when data arrives.' },
    ],
  },
  decide: {
    title: 'How do I format or derive this value?', start: 'q1',
    nodes: {
      q1: { q: 'Is it an Observable or Promise you need to show?', a: [['Yes', 'q2'], ['No', 'q3']] },
      q2: { q: 'Do you want it as a signal for other logic too?', a: [['Yes', 'rToSignal'], ['No', 'rAsync']] },
      q3: { q: 'Is it a collection derived from signals (filter, sort, total)?', a: [['Yes', 'rComputed'], ['No', 'q4']] },
      q4: { q: 'Is it a single value formatted for display, reused in several templates?', a: [['Yes', 'q5'], ['No', 'rComputed']] },
      q5: { q: 'Does the formatting depend on mutable data you cannot replace?', a: [['Yes', 'rImpure'], ['No', 'rPure']] },
      rToSignal: { r: '<code>toSignal(obs$)</code> in the class', why: 'Signals read in templates and composable with computed; automatic unsubscribe.' },
      rAsync: { r: '<code>obs$ | async</code> (with <code>@let</code>)', why: 'Zero-boilerplate subscription management in the template; subscribe once with <code>@let</code>.' },
      rComputed: { r: '<code>computed()</code>', why: 'Cached derivation, testable, not tied to a template.' },
      rPure: { r: 'Pure custom or built-in pipe', why: 'Memoised, reusable, easy to unit test.' },
      rImpure: { r: 'Impure pipe (last resort)', why: 'Runs on every pass; keep it tiny or restructure data to be immutable.' },
    },
  },

  cost: {
    intro: 'A <b>change-detection budget</b> for formatting rows in a table. Compare a method call, an impure pipe, a pure pipe and a precomputed signal for <b>one</b> change detection pass.',
    measure: { suffix: ' ms', per: ' per pass', unit: 'ms' },
    inputs: [
      { id: 'rows', label: 'Rows formatted on screen', min: 10, max: 5000, val: 500, log: true, unit: '' },
      { id: 'cost', label: 'Cost of one transform (formatting call)', min: 0.001, max: 0.2, val: 0.01, unit: 'ms' },
      { id: 'changed', label: 'Share of rows whose value changed', min: 0, max: 100, val: 5, unit: '%' },
    ],
    plans: [
      { name: 'Method in template', note: 'runs for every row, every pass', items: [
        { label: 'Calls', unit: 'ms', price: 1, qty: v => v.rows * v.cost },
      ] },
      { name: 'Impure pipe', note: 'same as a method plus a little pipe overhead', noBest: true, items: [
        { label: 'transform calls', unit: 'ms', price: 1, qty: v => v.rows * v.cost },
        { label: 'pipe dispatch (about 0.001 ms per row)', unit: 'ms', price: 0.001, qty: v => v.rows },
      ] },
      { name: 'Pure pipe', note: 'only changed rows call transform', items: [
        { label: 'Argument comparisons (about 0.0005 ms per row)', unit: 'ms', price: 0.0005, qty: v => v.rows },
        { label: 'transform for changed rows', unit: 'ms', price: 1, qty: v => v.rows * v.changed / 100 * v.cost },
      ] },
      { name: 'Pre-formatted by computed()', note: 'work happens when data changes, not per pass', items: [
        { label: 'Reading the signal (about 0.0003 ms per row)', unit: 'ms', price: 0.0003, qty: v => v.rows },
      ] },
    ],
    tips: [
      'Costs here are estimates; the shape is what matters: method and impure pipes scale with passes, pure pipes with changes.',
      'Replace arrays instead of mutating them so pure pipes and OnPush can skip work.',
      'Format once when data arrives if the same text is shown many times.',
      'Use Angular DevTools profiler to confirm a pipe is really the hot spot before rewriting.',
    ],
  },

  build: {
    intro: 'Build a <b>formatting toolkit</b>: a custom <code>fileSize</code> pipe, a locale setup for India, and a table that uses pure pipes plus the async pipe once with <code>@let</code>.',
    arch: 'Files: <code>file-size.pipe.ts</code>, <code>app.config.ts</code> (locale), <code>files-page.ts</code> (table).',
    steps: [
      { t: 'Generate the pipe', shell: 'ng generate pipe shared/file-size' },
      { t: 'Write the pipe', d: 'Pure, null-safe and typed.',
        code: `// shared/file-size.pipe.ts
import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'fileSize' })
export class FileSizePipe implements PipeTransform {
  private units = ['B', 'KB', 'MB', 'GB'];
  transform(bytes: number | null | undefined, digits = 1): string {
    if (bytes == null || isNaN(bytes)) return '';
    let v = bytes, i = 0;
    while (v >= 1024 && i < this.units.length - 1) { v /= 1024; i++; }
    return v.toFixed(i === 0 ? 0 : digits) + ' ' + this.units[i];
  }
}` },
      { t: 'Register locale data', d: 'Use Indian number grouping and rupee formatting app-wide.',
        code: `// app.config.ts
import { ApplicationConfig, LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEnIN from '@angular/common/locales/en-IN';

registerLocaleData(localeEnIN);

export const appConfig: ApplicationConfig = {
  providers: [{ provide: LOCALE_ID, useValue: 'en-IN' }],
};` },
      { t: 'The table page', d: 'One subscription with <code>@let</code>, pure pipes per cell.',
        code: `// files-page.ts
import { Component, inject } from '@angular/core';
import { AsyncPipe, DatePipe, CurrencyPipe } from '@angular/common';
import { FileSizePipe } from '../shared/file-size.pipe';
import { FilesApi } from './files-api';

@Component({
  selector: 'app-files-page',
  imports: [AsyncPipe, DatePipe, CurrencyPipe, FileSizePipe],
  template: \`
    @let files = files$ | async;
    @if (files) {
      <table>
        @for (f of files; track f.id) {
          <tr><td>{{ f.name }}</td><td>{{ f.bytes | fileSize }}</td><td>{{ f.updated | date:'mediumDate' }}</td><td>{{ f.price | currency:'INR':'symbol':'1.0-0' }}</td></tr>
        }
      </table>
    } @else { <p>Loading...</p> }
  \`,
})
export class FilesPage { files$ = inject(FilesApi).list(); }` },
      { t: 'Unit-test the pipe', d: 'A pipe is a plain class.',
        test: `import { FileSizePipe } from './file-size.pipe';

describe('FileSizePipe', () => {
  const pipe = new FileSizePipe();
  it('formats bytes', () => expect(pipe.transform(1536)).toBe('1.5 KB'));
  it('handles null', () => expect(pipe.transform(null)).toBe(''));
});` },
    ],
    verify: ['Prices show Indian grouping, for example <code>₹12,34,567</code>.', 'DevTools shows the observable subscribed once (one network request).', '<code>ng test</code> passes the pipe tests.'],
  },

  pitfalls: [
    { t: 'Pure pipe does not update', symptom: 'You push to an array and the list shown through a pipe stays the same.', cause: 'Same reference; the pure pipe is memoised.', fix: 'Replace the array (<code>[...list, x]</code>) or use a signal and <code>computed()</code>.' },
    { t: 'Expensive impure pipe', symptom: 'The page slows as it grows; profiler shows transform called thousands of times.', cause: '<code>pure: false</code> runs every pass.', fix: 'Make it pure with immutable inputs, or use <code>computed()</code>.' },
    { t: 'Async pipe resubscribes endlessly', symptom: 'Network requests every few milliseconds, or flicker.', cause: 'A new observable is created in the template (<code>http.get() | async</code> or an inline <code>.pipe()</code>).', fix: 'Create the observable once as a field or use <code>toSignal</code>.' },
    { t: 'Multiple async pipes on one stream', symptom: 'Duplicate HTTP calls.', cause: 'Each <code>| async</code> subscribes separately.', fix: '<code>@let</code> / <code>@if (x$ | async; as x)</code>, or <code>shareReplay</code> in the stream.' },
    { t: 'Wrong locale output', symptom: 'Dates in US format or <code>NG0701: Missing locale data</code>.', cause: 'Locale data not registered or <code>LOCALE_ID</code> missing.', fix: '<code>registerLocaleData(...)</code> and provide <code>LOCALE_ID</code>.' },
    { t: 'InvalidPipeArgument', symptom: 'Error like "Unable to convert ... into a date" or "InvalidPipeArgument".', cause: 'Passing a malformed string or object to date, number or async.', fix: 'Validate/normalise data before display; guard nulls.' },
    { t: 'Dates off by a day', symptom: 'A date-only value (<code>2026-03-01</code>) shows the previous day in some zones.', cause: 'Parsed as UTC midnight then shown in local time.', fix: 'Pass a timezone (<code>date:\'mediumDate\':\'UTC\'</code>) or store full timestamps.' },
    { t: 'Pipe with side effects', symptom: 'Unpredictable results and ExpressionChanged errors.', cause: 'Pipes run during checking and must be idempotent.', fix: 'No HTTP, no state writes in <code>transform</code>.' },
  ],
  checklist: [
    'Formatting uses pure pipes or <code>computed()</code>; no method calls with real work in templates.',
    'Collections are replaced, not mutated, so pure pipes update.',
    'No custom impure pipe unless measured and justified.',
    'Each async source is subscribed once per template (<code>@let</code> or <code>toSignal</code>).',
    'Observables used with <code>async</code> are created once, not in the template.',
    'Locale data registered and <code>LOCALE_ID</code> set for the target market; time zones explicit where it matters.',
    'Custom pipes are null-safe, typed and unit tested as plain classes.',
    'No filtering or sorting inside pipes on big lists.',
  ],
  quiz: [
    { q: 'When does a pure pipe re-run <code>transform</code>?', a: ['Every change detection', 'When its input value or an argument changes identity', 'Only on click', 'Never after the first call'], c: 1, why: 'Pure pipes compare arguments with <code>Object.is</code> and reuse the previous result otherwise.' },
    { q: 'Which built-in pipes are impure?', a: ['date, currency', 'async, json, keyvalue, slice', 'uppercase, lowercase', 'percent, number'], c: 1, why: 'These need to observe changing content or hold state.' },
    { q: 'What does the async pipe call to make OnPush views refresh?', a: ['detectChanges()', 'markForCheck()', 'NgZone.run()', 'window.location.reload()'], c: 1, why: 'It flags the view and ancestors for the next check.' },
    { q: 'How many pipe instances does <code>{{ a | date }} {{ b | date }}</code> create?', a: ['One shared', 'One per usage in the template', 'One per app', 'Zero'], c: 1, why: 'Each pipe usage is instantiated separately in the creation pass.' },
    { q: 'You mutate <code>items.push(x)</code> and <code>items | only:\'a\'</code> does not update. Best fix?', a: ['Make the pipe impure', 'Replace the array immutably or use a computed signal', 'Call ChangeDetectorRef.detectChanges everywhere', 'Disable OnPush'], c: 1, why: 'Immutability keeps pure pipes and OnPush effective.' },
    { q: 'How do you get Indian number grouping in the currency pipe?', a: ['It is automatic', 'Register <code>en-IN</code> locale data and set LOCALE_ID or pass the locale', 'Use titlecase', 'Install a polyfill'], c: 1, why: 'Only en-US data ships by default.' },
    { q: 'Which is better for a filtered, sorted list derived from signals?', a: ['A pure pipe in the template', 'A <code>computed()</code>', 'An impure pipe', 'A method in the template'], c: 1, why: 'computed() caches and is testable; collection derivation belongs in the class.' },
  ],

  playground: [
    {
      title: 'Built-in pipes in action',
      desc: 'A tour of date, currency, number, percent, case pipes, slice, json, keyvalue and i18nPlural. Format strings are shown next to results. Default locale is en-US.',
      try: ['Change the digits info, for example <code>\'1.0-0\'</code>.', 'Change the plural map text.', 'Sort keyvalue by value with a compare function field.'],
      code: `import { Component } from '@angular/core';
import { DatePipe, CurrencyPipe, DecimalPipe, PercentPipe, TitleCasePipe, UpperCasePipe, SlicePipe, JsonPipe, KeyValuePipe, I18nPluralPipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [DatePipe, CurrencyPipe, DecimalPipe, PercentPipe, TitleCasePipe, UpperCasePipe, SlicePipe, JsonPipe, KeyValuePipe, I18nPluralPipe],
  template: \`
    <p>date: {{ when | date:'yyyy-MM-dd HH:mm' }} | {{ when | date:'mediumDate' }}</p>
    <p>currency: {{ 1234.5 | currency:'USD' }} | {{ 1234.5 | currency:'EUR':'code':'1.0-0' }}</p>
    <p>number: {{ 3.14159 | number:'1.2-2' }} | percent: {{ 0.256 | percent:'1.0-1' }}</p>
    <p>case: {{ 'hello big world' | titlecase }} | {{ 'shout' | uppercase }}</p>
    <p>slice: {{ items | slice:1:3 }} | json: {{ obj | json }}</p>
    <p>plural: {{ n | i18nPlural: map }}</p>
    <ul>@for (e of obj | keyvalue; track e.key) { <li>{{ e.key }} = {{ e.value }}</li> }</ul>
  \`,
})
export class App {
  when = new Date(2026, 11, 25, 10, 30);
  items = ['a', 'b', 'c', 'd'];
  obj = { zeta: 1, alpha: 2 };
  n = 3;
  map = { '=0': 'No items', '=1': 'One item', other: '# items' };
}` },
    {
      title: 'Pure vs impure pipes, with call counters',
      desc: 'Two pipes do the same work; one is pure, one impure. Mutate the array in place and see who updates. Press "Show call counts": the impure pipe is called on every check, even for the unrelated "Re-render" button. Open the Console.',
      try: ['Click "push (mutate)": only the impure pipe updates.', 'Click "replace (new array)": both update.', 'Click "Re-render" several times, then show counts.'],
      code: `import { Component, Pipe, PipeTransform, signal } from '@angular/core';

const calls = { pure: 0, impure: 0 };

@Pipe({ name: 'evens' })
class EvensPure implements PipeTransform {
  transform(list: number[]) { calls.pure++; return list.filter(n => n % 2 === 0).join(','); }
}
@Pipe({ name: 'evensImpure', pure: false })
class EvensImpure implements PipeTransform {
  transform(list: number[]) { calls.impure++; return list.filter(n => n % 2 === 0).join(','); }
}

@Component({
  selector: 'app-root',
  imports: [EvensPure, EvensImpure],
  template: \`
    <p>list: {{ nums.join(',') }}</p>
    <p>pure evens: {{ nums | evens }}</p>
    <p>impure evens: {{ nums | evensImpure }}</p>
    <button (click)="nums.push(nums.length + 1)">push (mutate)</button>
    <button (click)="nums = [...nums, nums.length + 1]">replace (new array)</button>
    <button (click)="tick.update(t => t + 1)">Re-render ({{ tick() }})</button>
    <button (click)="show()">Show call counts</button> <small>{{ info() }}</small>
  \`,
})
export class App {
  nums = [1, 2, 3, 4];
  tick = signal(0);
  info = signal('');
  show() { this.info.set('pure calls: ' + calls.pure + ', impure calls: ' + calls.impure); console.log(calls); }
}` },
    {
      title: 'async pipe, toSignal and computed',
      desc: 'Three ways to show async data: <code>@let x = obs$ | async</code> (one subscription), <code>toSignal</code> with a <code>computed</code>, and a custom pure pipe for display. The stream is simulated with <code>delay</code> and <code>interval</code>.',
      try: ['Replace <code>@let</code> with two separate <code>| async</code> usages and count subscriptions in the Console.', 'Change <code>take(6)</code>.', 'Make the initials pipe uppercase only the first letter.'],
      code: `import { Component, Pipe, PipeTransform, computed } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { of, interval } from 'rxjs';
import { delay, take, tap } from 'rxjs/operators';

@Pipe({ name: 'initials' })
class Initials implements PipeTransform {
  transform(name: string | null | undefined) { return (name ?? '').split(' ').map(w => w[0] ?? '').join('').toUpperCase(); }
}

@Component({
  selector: 'app-root',
  imports: [AsyncPipe, Initials],
  template: \`
    @let user = user$ | async;
    @if (user) { <p>User: {{ user.name }} ({{ user.name | initials }})</p> } @else { <p>Loading user...</p> }
    <p>Ticks (signal): {{ ticks() }} | doubled: {{ doubled() }}</p>
  \`,
})
export class App {
  user$ = of({ name: 'Asha Rao' }).pipe(tap(() => console.log('subscribed to user$')), delay(600));
  ticks = toSignal(interval(500).pipe(take(6)), { initialValue: -1 });
  doubled = computed(() => this.ticks() * 2);
}` },
  ],
});
