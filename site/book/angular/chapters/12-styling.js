BOOK.add({
  id: 'styling', part: 12, order: 1, icon: '🎨', minutes: 40,
  title: 'Styling & theming',
  tagline: 'View encapsulation inside out, :host and ::ng-deep, global styles, CSS variables, SCSS, Tailwind and dark mode.',
  summary: 'Angular scopes component CSS by default so one component\'s <code>.title</code> does not leak into another. It does this at <b>compile time and render time</b> by rewriting selectors and stamping attributes on elements. This chapter explains that mechanism, the three encapsulation modes, how to style across component boundaries <b>without</b> <code>::ng-deep</code>, and how to build themes (design tokens as CSS variables, dark mode, Sass, Tailwind).',
  analogy: 'Emulated encapsulation is <b>name tags at a conference</b>. Each component gets a unique tag (<code>_ngcontent-ng-c123</code>); every element wears it; each CSS rule is rewritten to say "only for people wearing tag 123". ShadowDom is a <b>separate room with a locked door</b>. None is a <b>loudspeaker</b>: everyone hears it. CSS variables are the <b>shared thermostat</b>: they pass through any door.',
  points: [
    'Default is <code>ViewEncapsulation.Emulated</code>: selectors become <code>.title[_ngcontent-ng-cX]</code>, elements get the attribute, the host element gets <code>_nghost-ng-cX</code>. Plain CSS, no Shadow DOM.',
    '<code>ShadowDom</code> uses a real shadow root (strong isolation; global styles do not enter). <code>None</code> makes the component\'s CSS global. <code>ExperimentalIsolatedShadowDom</code> also exists in the 22.3 enum (experimental).',
    '<code>:host</code> styles the component\'s own element; <code>:host-context(.dark)</code> reacts to an ancestor; <code>::ng-deep</code> pierces into children and is <b>deprecated</b> (still works).',
    '<b>CSS custom properties</b> (<code>--brand</code>) inherit through everything, including Shadow DOM: the clean way to theme across component boundaries.',
    'Global styles live in <code>styles.css</code> / <code>styles.scss</code> (listed in <code>angular.json</code>); use them for tokens, reset, typography and utility classes.',
    'Sass: choose <code>--style=scss</code> at <code>ng new</code>; <code>styleUrl</code> (singular) points a component at its file. Tailwind v4 needs one PostCSS plugin and <code>@import "tailwindcss"</code>.',
    '<b>Recommended default:</b> Emulated components + global design tokens as CSS variables + (optionally) Tailwind utilities; dark mode with <code>color-scheme</code> and a <code>data-theme</code> attribute.',
  ],
  read: [
    { h: 'How Emulated encapsulation works inside', p: `
      <p>Browsers have no "component scope" in plain CSS, so Angular fakes it in four steps:</p>
      <ol>
        <li><b>Assign an id.</b> At build time the compiler gives each component a unique id (in output it looks like <code>ng-c</code> followed by a number). The id is stored in the component definition.</li>
        <li><b>Rewrite the CSS.</b> The compiler\'s <code>ShadowCss</code> transforms every selector. <code>.title { color: teal }</code> becomes <code>.title[_ngcontent-ng-c123] { color: teal }</code>. <code>:host</code> becomes <code>[_nghost-ng-c123]</code>; <code>:host-context(.dark)</code> becomes <code>.dark[_nghost-ng-c123], .dark [_nghost-ng-c123]</code>.</li>
        <li><b>Stamp the DOM.</b> When Angular creates an element for this component\'s template, the renderer (<code>DomRendererFactory2</code>, an <code>EmulatedEncapsulationDomRenderer2</code> for this component type) adds the <code>_ngcontent-ng-c123</code> attribute. The component\'s host element gets <code>_nghost-ng-c123</code>.</li>
        <li><b>Inject the style once.</b> A <code>SharedStylesHost</code> adds a <code>&lt;style&gt;</code> element to <code>&lt;head&gt;</code> the first time the component is used (not per instance) and, by default, removes it when the last instance is destroyed (<code>REMOVE_STYLES_ON_COMPONENT_DESTROY</code>).</li>
      </ol>
      <p>Consequences you can explain from this:</p>
      <ul>
        <li>A parent\'s rule does <b>not</b> reach a child\'s inner elements: they wear the child\'s tag, not the parent\'s.</li>
        <li>A parent <b>can</b> style the child\'s <b>host element</b> (<code>app-card { margin: 8px }</code>): the host element is created in the parent\'s template, so it wears the parent\'s tag.</li>
        <li>Projected content (<code>&lt;ng-content&gt;</code>) is written in the <b>parent\'s</b> template, so it wears the parent\'s tag, and the parent\'s styles apply to it, not the card\'s.</li>
        <li>Specificity grows by one attribute selector: a global <code>.title</code> loses against the component\'s <code>.title[_ngcontent-...]</code>.</li>
        <li>Everything is ordinary CSS: DevTools shows the attributes, and you can run the playground below to print the real rewritten CSS.</li>
      </ul>` },
    { h: 'The three (four) encapsulation modes', p: `
      <table><tr><th>Mode</th><th>How</th><th>Global styles enter?</th><th>Component styles leak out?</th><th>Use for</th></tr>
      <tr><td><code>Emulated</code> (default)</td><td>Attribute rewriting</td><td>Yes</td><td>No</td><td>Almost everything</td></tr>
      <tr><td><code>None</code></td><td>Plain global <code>&lt;style&gt;</code></td><td>Yes</td><td><b>Yes</b></td><td>Library theme components, the root layout, when you want global CSS authored next to a component</td></tr>
      <tr><td><code>ShadowDom</code></td><td>Real shadow root on the host</td><td><b>No</b> (only inherited properties and CSS variables)</td><td>No</td><td>Embeddable widgets, micro-frontends, Angular Elements</td></tr>
      <tr><td><code>ExperimentalIsolatedShadowDom</code></td><td>Shadow DOM variant, named experimental in the enum</td><td>No</td><td>No</td><td>Do not rely on it in production without reading its docs</td></tr></table>
<pre><code>@Component({
  selector: 'app-badge',
  encapsulation: ViewEncapsulation.ShadowDom,
  styles: \`:host { display: inline-block } .dot { background: var(--badge, tomato) }\`,
  template: \`&lt;span class="dot"&gt;&lt;/span&gt;&lt;slot&gt;&lt;/slot&gt;\`,
})
export class Badge {}</code></pre>
      <p class="note">With ShadowDom, global CSS such as a CSS reset, Tailwind utilities or a UI kit\'s stylesheet <b>does not apply inside</b>. Inherited properties (font, colour) and CSS variables do. That is the main reason people avoid ShadowDom for normal app components.</p>` },
    { h: ':host, :host-context, ::ng-deep and the alternatives', p: `
<pre><code>:host { display: block; }                       /* the component's own element */
:host(.compact) { padding: 4px; }               /* host with a class */
:host(:hover) { background: #f5f5f5; }
:host-context(.dark) .title { color: #fff; }     /* an ancestor has .dark */
:host ::ng-deep .mat-mdc-tab-header { top: 0 }   /* pierce into children (deprecated) */</code></pre>
      <p><b>Always set <code>display</code> on <code>:host</code></b>: custom elements are <code>display: inline</code> by default, so <code>width</code> and <code>margin</code> behave oddly.</p>
      <p><code>::ng-deep</code> removes the child-scoping attribute from the rest of the selector, so it leaks globally if you do not prefix it with <code>:host</code>. It is <b>deprecated</b> (kept for compatibility; no removal date in the docs I know of: check the style guide). Prefer, in order:</p>
      <ol>
        <li><b>CSS variables</b> that the child exposes (<code>--card-bg</code>): the child reads <code>var(--card-bg, white)</code>, the parent sets it. UI kits (Material tokens such as <code>--mat-sys-*</code> and component tokens) are built this way.</li>
        <li><b>Inputs and classes</b>: the child gets <code>variant="danger"</code> and applies its own class.</li>
        <li><b>Global style</b> with a specific class for rare overrides (a stylesheet imported in <code>angular.json</code>).</li>
        <li><b><code>ViewEncapsulation.None</code></b> on the one component whose styles are meant to be global.</li>
        <li><b>CSS parts</b> (<code>::part()</code>) when the child uses Shadow DOM.</li>
      </ol>` },
    { h: 'Global styles, class and style bindings', p: `
      <p>Global files are listed in <code>angular.json</code> under <code>architect.build.options.styles</code> (<code>src/styles.css</code> by default). Third-party CSS goes there too, or is <code>@import</code>ed from <code>styles.scss</code>. Component CSS: <code>styleUrl: './x.css'</code> (a single file), <code>styleUrls</code> (array), or inline <code>styles</code>.</p>
<pre><code>&lt;div class="card" [class.selected]="selected()" [class]="{ big: isBig(), dim: !active() }"
     [style.width.px]="w()" [style.--accent]="accent()"&gt;&lt;/div&gt;

// host bindings (preferred over @HostBinding)
@Component({ selector: 'app-row', host: { '[class.odd]': 'odd()', '[attr.aria-selected]': 'selected()' }, template: '' })</code></pre>
      <p>Binding a CSS variable per element (<code>[style.--accent]</code>) is a clean way to pass dynamic values into CSS. Legacy <code>ngClass</code>/<code>ngStyle</code> still work, but <code>[class.x]</code> and <code>[style.x]</code> are lighter.</p>` },
    { h: 'Theming with CSS variables and dark mode', p: `
      <p>A theme is a set of <b>design tokens</b>: named values (colours, spacing, radii, fonts). Define them as CSS custom properties on <code>:root</code>, redefine them for dark mode, and use them everywhere with <code>var(--token)</code>.</p>
<pre><code>:root {
  color-scheme: light dark;                 /* native form controls & scrollbars follow */
  --bg: #fff; --fg: #1b1b1f; --brand: #1a73e8; --radius: 8px;
}
:root[data-theme='dark'] { --bg: #121317; --fg: #ececf1; --brand: #8ab4f8; }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) { --bg: #121317; --fg: #ececf1; --brand: #8ab4f8; }
}
body { background: var(--bg); color: var(--fg); }
.btn { background: var(--brand); border-radius: var(--radius); }</code></pre>
<pre><code>// theme.service.ts: a signal that drives the attribute and is remembered
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal&lt;'light' | 'dark' | 'system'&gt;(
    (localStorage.getItem('theme') as any) ?? 'system');
  constructor() {
    effect(() =&gt; {
      const t = this.theme();
      localStorage.setItem('theme', t);
      document.documentElement.dataset['theme'] = t === 'system' ? '' : t;
    });
  }
}</code></pre>
      <ul>
        <li><b>Avoid the flash of the wrong theme:</b> set the attribute in a tiny inline script in <code>index.html</code> before the app boots (read <code>localStorage</code> there). With SSR, read the preference from a cookie on the server.</li>
        <li><b>The <code>light-dark(a, b)</code> CSS function</b> (with <code>color-scheme</code> set) picks a value per scheme in one declaration; it is supported by current evergreen browsers, but check your support matrix.</li>
        <li>Because variables inherit, a <b>subtree theme</b> is just a class on a container (<code>&lt;section class="inverse"&gt;</code>).</li>
        <li><b>Contrast:</b> test both themes against WCAG AA (4.5:1 for body text).</li>
      </ul>` },
    { h: 'Sass, CSS preprocessors and the Angular CLI', p: `
      <p>Angular CLI compiles <b>Sass (scss)</b> natively. Choose it at creation (<code>ng new --style=scss</code>) or change <code>inlineStyleLanguage</code> and <code>schematics</code> defaults in <code>angular.json</code>. Use the modern module system: <code>@use</code> / <code>@forward</code> (not the deprecated <code>@import</code>).</p>
<pre><code>// src/styles/_tokens.scss
$space: 8px;
@function sp($n) { @return $n * $space; }

// component.scss
@use '../styles/tokens' as t;
:host { display: block; padding: t.sp(2); }</code></pre>
      <p>Shared partials can be reached by short paths with <code>stylePreprocessorOptions.includePaths</code> in <code>angular.json</code>. Sass variables are <b>compile-time</b>: they cannot change at runtime. Use <b>CSS variables for anything that must change in the browser</b> (theme, user choice) and Sass for maths, mixins and loops. Less and Stylus are also supported but rarely chosen now.</p>` },
    { h: 'Tailwind CSS in Angular', p: `
      <p>Tailwind v4 is set up with one PostCSS plugin (the official Angular guide describes the same steps):</p>
<pre><code>npm install tailwindcss @tailwindcss/postcss postcss

// .postcssrc.json (project root)
{ "plugins": { "@tailwindcss/postcss": {} } }

/* src/styles.css */
@import "tailwindcss";</code></pre>
      <p>Then use utilities in templates: <code>&lt;button class="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"&gt;</code>. They are <b>global classes</b>, so they work inside Emulated components. Tailwind scans your source files and emits only the classes found, so the CSS stays small.</p>
      <ul>
        <li><b>Dynamic class names:</b> Tailwind cannot see <code>'bg-' + color</code>. Write whole class names in a lookup object.</li>
        <li><b><code>@apply</code> inside component styles</b> needs <code>@reference "../../styles.css";</code> at the top in v4, because component CSS is compiled separately.</li>
        <li><b>Theming</b>: define tokens in <code>@theme { --color-brand: ... }</code> and they become both CSS variables and utilities. Dark mode with the <code>dark:</code> variant follows <code>prefers-color-scheme</code> by default; use a custom variant on <code>data-theme</code> for a manual switch.</li>
        <li>Tailwind v3 used <code>tailwind.config.js</code> and PostCSS directives; many projects still do. The class names are the same.</li>
      </ul>` },
    { h: 'Approaches compared and what to choose', p: `
      <ul>
        <li><b>Component CSS + tokens (default):</b> lowest magic, works everywhere, great for design-system work.</li>
        <li><b>Tailwind utilities:</b> fastest to build UI, consistent spacing/colour scale; verbose templates; combine with component extraction (a <code>Button</code> component) and tokens.</li>
        <li><b>A UI kit\'s theme (Material, PrimeNG ...):</b> theme with the kit\'s tokens (next chapter) instead of overriding its inner classes.</li>
        <li><b>ShadowDom everywhere:</b> only for embeddable widgets.</li>
        <li><b>CSS Modules / CSS-in-JS:</b> not idiomatic in Angular; the built-in encapsulation already solves scoping.</li>
      </ul>
      <p>Budgets: the CLI default <code>anyComponentStyle</code> budget warns at about 4 kB and errors at about 8 kB per component stylesheet (check your <code>angular.json</code>). A big component stylesheet usually means missing shared tokens or utilities.</p>` },
  ],
  terms: [
    ['View encapsulation', 'How component styles are scoped: Emulated, None, ShadowDom (or the experimental isolated variant).'],
    ['Emulated', 'Default. Selectors are rewritten with an attribute (<code>[_ngcontent-ng-cX]</code>) that Angular puts on the component\'s elements.'],
    ['_ngcontent / _nghost', 'The attributes Angular adds to inner elements and to the host element for Emulated styles.'],
    ['ShadowCss', 'The compiler component that rewrites selectors for Emulated encapsulation.'],
    ['SharedStylesHost', 'The service that adds each component\'s <code>&lt;style&gt;</code> once and removes it when the last instance is destroyed.'],
    [':host', 'Selector for the component\'s own host element.'],
    [':host-context()', 'Selector that matches the host when an ancestor matches a selector (<code>.dark</code>).'],
    ['::ng-deep', 'Deprecated Angular combinator that removes scoping for the rest of the selector, letting styles reach child components.'],
    ['CSS custom property (variable)', '<code>--name: value</code>, read with <code>var(--name)</code>; inherits through the DOM and Shadow DOM.'],
    ['Design token', 'A named design decision (colour, spacing, radius) stored as a variable and reused everywhere.'],
    ['color-scheme', 'CSS property telling the browser which schemes the page supports so native controls adapt.'],
    ['light-dark()', 'CSS function returning one of two values depending on the used colour scheme.'],
    ['styleUrl', 'Component metadata property for a single external stylesheet (replaces <code>styleUrls</code> in most code).'],
    ['inlineStyleLanguage', 'angular.json option that sets the language (<code>css</code>, <code>scss</code>) of inline <code>styles</code>.'],
    ['@reference (Tailwind v4)', 'Directive that lets component CSS use <code>@apply</code> and theme values from the main stylesheet.'],
    ['anyComponentStyle budget', 'CLI build budget that warns or fails when a single component stylesheet is too big.'],
  ],
  links: [
    ['Component styling', 'https://angular.dev/guide/components/styling'],
    ['Using Tailwind CSS with Angular', 'https://angular.dev/guide/tailwind'],
    ['MDN: CSS custom properties', 'https://developer.mozilla.org/docs/Web/CSS/Using_CSS_custom_properties'],
    ['MDN: light-dark()', 'https://developer.mozilla.org/docs/Web/CSS/color_value/light-dark'],
    ['Sass: the module system', 'https://sass-lang.com/documentation/at-rules/use/'],
  ],
  related: ['components', 'ui-libraries', 'animations', 'accessibility'],

  arch: [
    {
      id: 'emulated', title: 'Emulated styles at runtime', vb: [360, 520],
      labels: { sent: 'components created', done: 'styled', waiting: 'waiting', retry: 'retries', dlq: 'unstyled', failed: 'dropped' },
      desc: 'What happens when a component with Emulated encapsulation is created: the renderer for its type is fetched, its style is added to <code>&lt;head&gt;</code> <b>once</b>, and each element gets the <code>_ngcontent</code> attribute so the browser can match the rewritten selectors.',
      normal: 'Normal page: many component instances, one stylesheet per component type.',
      zones: [{ label: 'Angular runtime', x: 8, y: 8, w: 344, h: 270, tone: 'sec' }, { label: 'Browser', x: 8, y: 286, w: 344, h: 224, tone: 'net' }],
      nodes: [
        { id: 'create', label: 'New component', sub: 'a card, a row...', icon: '🧱', x: 180, y: 46, kind: 'source', rate: 1.4,
          info: { what: 'Angular instantiates a component, for example one row of a list.' } },
        { id: 'rf', label: 'Renderer factory', sub: 'per component type', icon: '🏭', x: 180, y: 126, w: 130, fanout: true, conc: 8, cap: 30,
          info: { what: '<code>DomRendererFactory2</code> returns a cached renderer for the component type (the encapsulation mode decides which class). The first call per type also registers its styles.', how: ['Emulated: adds the id and the attribute names', 'ShadowDom: attaches a shadow root'] } },
        { id: 'host', label: 'Shared styles', sub: 'add once', icon: '📎', x: 90, y: 214, conc: 4, cap: 12,
          info: { what: '<code>SharedStylesHost</code> appends one <code>&lt;style&gt;</code> per component type and counts usage; the style is removed when the last instance is destroyed.', breaks: ['Huge component stylesheets are parsed on first use'] } },
        { id: 'el', label: 'Element + attrs', sub: '_ngcontent-ng-c1', icon: '🏷️', x: 270, y: 214, conc: 8, cap: 30,
          info: { what: 'For each element in the template the renderer calls <code>setAttribute(\'_ngcontent-ng-cX\', \'\')</code>. The host element gets <code>_nghost-ng-cX</code>.' } },
        { id: 'head', label: 'Head style tag', sub: 'rewritten CSS', icon: '📄', x: 90, y: 340, kind: 'store', conc: 20, cap: 60,
          info: { what: 'Contains rules like <code>.title[_ngcontent-ng-c1] { color: teal }</code> made by <code>ShadowCss</code> at build time.' } },
        { id: 'match', label: 'Style matching', sub: 'browser engine', icon: '🎯', x: 270, y: 340, kind: 'store', conc: 6, cap: 12,
          info: { what: 'The browser matches attribute selectors against elements. Many deeply nested selectors make style recalculation slower.', breaks: ['Overly broad selectors on huge DOMs'] } },
        { id: 'paint', label: 'Paint', sub: 'what the user sees', icon: '🖼️', x: 180, y: 440, kind: 'store', conc: 20, cap: 60,
          info: { what: 'The element renders with the scoped style applied.' } },
      ],
      links: [
        { from: 'create', to: 'rf' },
        { from: 'rf', to: 'host', label: 'styles' },
        { from: 'rf', to: 'el', label: 'attrs' },
        { from: 'host', to: 'head' },
        { from: 'el', to: 'match' },
        { from: 'head', to: 'paint', via: [[90, 400], [180, 400]] },
        { from: 'match', to: 'paint', via: [[270, 400], [180, 400]] },
      ],
      scenarios: [
        { id: 'many', label: '500 rows ×4', load: 4, desc: '<b>A long list.</b> Instances multiply but the style is added once per type, so only the attribute stamping scales with the list size.' },
        { id: 'slowmatch', label: 'Heavy selectors', slow: { match: 0.08 }, desc: '<b>Complex selectors on a large DOM.</b> Style matching becomes the bottleneck. Flatten selectors, avoid deep descendants and universal selectors.' },
      ],
    },
  ],

  flows: [
    {
      title: 'From component CSS to pixels', diagram: 'emulated',
      steps: [
        { t: 'Build time: rewrite', d: '<p>The compiler assigns the component an id and runs <code>ShadowCss</code> on its styles. The result is stored in the component definition: <code>styles</code> plus the encapsulation mode.</p>' },
        { t: 'Create the component', links: ['create>rf'], d: '<p>When the first instance is created, Angular asks the renderer factory for a renderer for this component type.</p>' },
        { t: 'Register styles once', links: ['rf>host', 'host>head'], d: '<p>The shared styles host appends the <code>&lt;style&gt;</code> to <code>&lt;head&gt;</code> if no other instance already did.</p>', tip: 'Open DevTools, Elements, head: one style per component type, not per instance.' },
        { t: 'Stamp elements', links: ['rf>el'], d: '<p>Every created element gets <code>_ngcontent-ng-cX</code>; the host element gets <code>_nghost-ng-cX</code>.</p>' },
        { t: 'Browser matches', links: ['el>match', 'head>paint', 'match>paint'], d: '<p>Normal CSS matching with the extra attribute. The element paints with the scoped rules.</p>' },
        { t: 'Destroy', nodes: ['host'], d: '<p>When the last instance of the component is destroyed, the style element is removed (default behaviour).</p>' },
      ],
    },
  ],

  options: {
    intro: 'Ways to style an Angular app. They combine: tokens plus Emulated component CSS plus optionally Tailwind is the common modern stack.',
    cols: ['', 'Component CSS (Emulated)', 'Global CSS / tokens', 'Tailwind utilities', 'ShadowDom', 'UI kit theme'],
    rows: [
      ['Scoping', 'Automatic by attribute', 'None (global)', 'Global classes', 'Real shadow root', 'Kit-defined'],
      ['Theming', 'Read CSS variables', 'Define CSS variables', '<code>@theme</code> tokens', 'Variables pass through', 'Kit tokens'],
      ['Cross-component styling', 'Variables, inputs; avoid <code>::ng-deep</code>', 'Easy', 'Easy (classes)', 'Hard (<code>::part</code>)', 'Tokens/mixins'],
      ['Build size', 'Per component', 'One file', 'Only used classes', 'Per component', 'Kit CSS'],
      ['Works with global resets / kits', 'Yes', 'Yes', 'Yes', '<b>No</b>', 'n/a'],
      ['Learning curve', 'Low', 'Low', 'Medium (utility names)', 'Medium', 'Medium'],
      ['Best for', 'App components', 'Tokens, reset, typography', 'Rapid UI, design-system apps', 'Embeddable widgets', 'Admin and enterprise UI'],
    ],
    best: [
      { name: 'Component CSS + tokens', when: 'The default. Keep each component\'s CSS small and read colours and spacing from variables.' },
      { name: 'Tailwind', when: 'You want speed and a constrained scale, and your team is comfortable with utility classes. Extract repeated markup into components.' },
      { name: 'ShadowDom', when: 'A widget embedded in other people\'s pages or a micro-frontend that must not be styled from outside.' },
      { name: 'View Encapsulation None', when: 'A theme or layout component whose CSS is intentionally global.' },
    ],
  },
  decide: {
    title: 'How should I style this?', start: 'q1',
    nodes: {
      q1: { q: 'Is it an embeddable widget that must not be affected by host page CSS?', a: [['Yes', 'rShadow'], ['No, a normal app', 'q2']] },
      q2: { q: 'Do you use a UI kit (Material, PrimeNG ...) for most components?', a: [['Yes', 'rKit'], ['No, custom design', 'q3']] },
      q3: { q: 'Does the team want utility classes in templates?', a: [['Yes', 'rTw'], ['No, semantic CSS', 'rComp']] },
      rShadow: { r: 'ViewEncapsulation.ShadowDom', why: 'Real isolation; expose variables and <code>::part</code> for customisation.' },
      rKit: { r: 'Kit theme tokens + small component CSS', why: 'Use the kit\'s theming API; avoid overriding inner classes with <code>::ng-deep</code>.' },
      rTw: { r: 'Tailwind + tokens', why: 'Utilities for layout, tokens for brand; components for repeated patterns.' },
      rComp: { r: 'Emulated component CSS + global tokens', why: 'Simple, scoped and themeable with variables.' },
    },
  },

  cost: {
    measure: { suffix: ' KB', per: ' of CSS shipped on first load', unit: 'KB' },
    tipsTitle: 'Keeping CSS small',
    note: 'Rough estimate only. Real size depends on your rules; check the build output and the angular.json budgets.',
    intro: 'Estimate the first-load CSS. Component styles are only loaded with their component (and with lazy routes, with the lazy chunk), while a global kit stylesheet is always loaded.',
    inputs: [
      { id: 'comps', label: 'Components on the first screen', min: 1, max: 100, val: 25, unit: 'components' },
      { id: 'kb', label: 'Average CSS per component', min: 0.2, max: 8, val: 1.5, log: true, unit: 'KB' },
      { id: 'themes', label: 'Themes bundled (light, dark, brand...)', min: 1, max: 6, val: 2, unit: 'themes' },
    ],
    plans: [
      { name: 'Component CSS + tokens', note: 'tokens are small and shared', items: [
        { label: 'Component styles', unit: 'KB', price: 1, qty: v => v.comps * v.kb },
        { label: 'Token file per theme (about 1 KB)', unit: 'KB', price: 1, qty: v => v.themes * 1 } ] },
      { name: 'Tailwind (purged)', note: 'only the utilities you use; component CSS shrinks', items: [
        { label: 'Utilities used (about 10-30 KB)', unit: 'KB', price: 1, qty: v => 20 },
        { label: 'Remaining component CSS (about 20%)', unit: 'KB', price: 1, qty: v => v.comps * v.kb * 0.2 } ] },
      { name: 'Full UI kit theme + custom CSS', note: 'kit CSS is global; sizes depend on the kit and theme count', items: [
        { label: 'Kit global theme (about 40-80 KB per theme, estimate)', unit: 'KB', price: 1, qty: v => v.themes * 40 },
        { label: 'Your component CSS', unit: 'KB', price: 1, qty: v => v.comps * v.kb } ] },
    ],
    tips: ['Lazy-load routes so their component styles load with the chunk.', 'Avoid pasting the same rules in many components: move them to tokens or utilities.', 'Remove unused kit modules; import only the components you use.', 'Keep the <code>anyComponentStyle</code> budget; a warning means a component is doing too much.'],
  },

  playground: [
    {
      title: 'Inspect real Emulated encapsulation',
      desc: 'Prints the <b>rewritten CSS</b> that Angular put in <code>&lt;head&gt;</code> and the attributes on a child, its host and projected content. Compare the selector with what you wrote.',
      try: ['Find <code>[_ngcontent-...]</code> on the .title rule.', 'See that the projected <code>&lt;p&gt;</code> wears the <b>root</b> tag, not the card\'s.', 'Change <code>:host</code> to <code>:host(.big)</code> and add <code>class="big"</code> in the root template.'],
      code: `import { Component, signal, afterNextRender } from '@angular/core';

@Component({
  selector: 'app-card',
  styles: [':host { display: block; border: 1px solid #888 } .title { color: teal }'],
  template: '<h4 class="title">Card</h4><ng-content />',
})
export class Card {}

@Component({
  selector: 'app-root',
  imports: [Card],
  styles: ['p { color: crimson }'],
  template: '<app-card><p>projected</p></app-card><pre style="font-size:11px">{{ report() }}</pre>',
})
export class App {
  report = signal('');
  constructor() {
    afterNextRender(() => {
      const css = [...document.querySelectorAll('style')].map(s => s.textContent || '')
        .filter(t => t.includes('teal') || t.includes('crimson')).join(' | ');
      const attrs = (sel: string) => sel + ': ' + document.querySelector(sel)!.getAttributeNames().join(', ');
      this.report.set(css + '\\n' + attrs('app-card') + '\\n' + attrs('app-card h4') + '\\n' + attrs('app-card p'));
    });
  }
}` },
    {
      title: 'Theming with CSS variables and a signal',
      desc: 'Tokens are variables on the component host. A signal picks the theme through a host attribute; the child reads only <code>var(--...)</code>. Nothing is overridden with <code>::ng-deep</code>.',
      try: ['Click the buttons to switch theme.', 'Add a "high contrast" theme block.', 'Add a new token <code>--radius</code> and use it in the card.'],
      code: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-card',
  styles: [':host { display: block; padding: 12px; border-radius: 8px; background: var(--surface, #fff); color: var(--text, #111); border: 2px solid var(--accent, #07c) }'],
  template: '<b>Card</b> reads only variables <ng-content />',
})
export class Card {}

@Component({
  selector: 'app-root',
  imports: [Card],
  host: { '[attr.data-theme]': 'theme()' },
  styles: [\`
    :host { display: block; padding: 12px; background: var(--bg); color: var(--text) }
    :host { --bg: #eef; --surface: #fff; --text: #111; --accent: #07c }
    :host([data-theme=dark]) { --bg: #111; --surface: #222; --text: #eee; --accent: #6cf }
    :host([data-theme=warm]) { --bg: #fff3e0; --surface: #ffe0b2; --text: #3e2723; --accent: #e65100 }
  \`],
  template: \`
    @for (t of themes; track t) { <button (click)="theme.set(t)">{{ t }}</button> }
    <app-card>theme = {{ theme() }}</app-card>
  \`,
})
export class App {
  themes = ['light', 'dark', 'warm'];
  theme = signal('light');
}` },
    {
      title: 'Encapsulation modes: None leaks, ShadowDom isolates',
      desc: 'Three paragraphs use the same class. A component with <code>ViewEncapsulation.None</code> defines it as green globally; a <code>ShadowDom</code> component defines it as blue inside its shadow root. The report prints the real computed colours.',
      try: ['See that the root paragraph turned green (leak) while the shadow one stays blue.', 'Switch the Leaky component to Emulated: the leak disappears.', 'In the Shadow component use a CSS variable from the root and see it pass through.'],
      code: `import { Component, ViewEncapsulation, signal, afterNextRender } from '@angular/core';

@Component({
  selector: 'app-leaky', encapsulation: ViewEncapsulation.None,
  styles: ['.x { color: rgb(0, 128, 0) }'],
  template: '<p class="x">none: inner</p>',
})
export class Leaky {}

@Component({
  selector: 'app-shadow', encapsulation: ViewEncapsulation.ShadowDom,
  styles: ['.x { color: rgb(0, 0, 255) }'],
  template: '<p class="x">shadow: inner</p>',
})
export class Shadow {}

@Component({
  selector: 'app-root',
  imports: [Leaky, Shadow],
  template: '<p class="x" id="root">root paragraph</p><app-leaky /><app-shadow /><pre>{{ out() }}</pre>',
})
export class App {
  out = signal('');
  constructor() {
    afterNextRender(() => {
      const c = (e: Element | null) => (e ? getComputedStyle(e).color : 'n/a');
      const shadowP = document.querySelector('app-shadow')?.shadowRoot?.querySelector('p') ?? null;
      this.out.set('root: ' + c(document.querySelector('#root')) + '\\nnone: ' + c(document.querySelector('app-leaky p')) + '\\nshadow: ' + c(shadowP));
    });
  }
}` },
  ],

  build: {
    intro: 'Set up a themeable, Tailwind-ready app: design tokens, a theme service with dark mode, a token-driven component and a style budget.',
    arch: 'Angular CLI app with <code>styles.css</code> (tokens + Tailwind import), a <code>ThemeService</code>, and a <code>Button</code> component that reads variables only.',
    verify: [
      'Switching the theme changes all colours without a reload and survives a refresh, with no flash of the wrong theme.',
      'No <code>::ng-deep</code> in the code base (search for it).',
      'DevTools shows one style element per component type.',
      'The build passes the component style budget.',
    ],
    steps: [
      { t: 'Create the project and add Tailwind', shell: 'ng new shop-ui --style=css\ncd shop-ui\nnpm install tailwindcss @tailwindcss/postcss postcss' },
      { t: 'PostCSS and global stylesheet', code: `// .postcssrc.json
{ "plugins": { "@tailwindcss/postcss": {} } }

/* src/styles.css */
@import "tailwindcss";

:root { color-scheme: light dark; --bg: #fff; --fg: #1b1b1f; --brand: #1a73e8; --radius: 8px; }
:root[data-theme='dark'] { --bg: #121317; --fg: #ececf1; --brand: #8ab4f8; }
body { background: var(--bg); color: var(--fg); }` },
      { t: 'Remove the theme flash', d: 'Run before Angular boots: add to <code>index.html</code> inside <code>&lt;head&gt;</code>.', code: `<script>
  try {
    var t = localStorage.getItem('theme');
    if (t === 'dark' || t === 'light') document.documentElement.dataset.theme = t;
  } catch (e) {}
</script>` },
      { t: 'Theme service', code: `// src/app/theme.service.ts
import { Injectable, effect, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<'light' | 'dark'>(
    (localStorage.getItem('theme') as 'light' | 'dark') ??
      (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  constructor() {
    effect(() => {
      document.documentElement.dataset['theme'] = this.theme();
      localStorage.setItem('theme', this.theme());
    });
  }
  toggle() { this.theme.update(t => (t === 'dark' ? 'light' : 'dark')); }
}` },
      { t: 'A token-driven component', code: `// src/app/button.ts
import { Component, input } from '@angular/core';

@Component({
  selector: 'button[app-btn]',
  host: { '[class.danger]': 'variant() === "danger"' },
  styles: [\`
    :host { background: var(--btn-bg, var(--brand)); color: #fff; border: 0; border-radius: var(--radius);
            padding: 8px 14px; cursor: pointer; }
    :host(.danger) { --btn-bg: #c62828; }
    :host(:focus-visible) { outline: 3px solid var(--brand); outline-offset: 2px; }
  \`],
  template: '<ng-content />',
})
export class Button { variant = input<'primary' | 'danger'>('primary'); }` },
      { t: 'Budget for component styles', config: `// angular.json (build > configurations > production)
"budgets": [
  { "type": "initial", "maximumWarning": "500kB", "maximumError": "1MB" },
  { "type": "anyComponentStyle", "maximumWarning": "4kB", "maximumError": "8kB" }
]` },
    ],
  },

  pitfalls: [
    { t: 'Parent styles do not reach the child', symptom: 'A rule in the parent has no effect on an element inside a child component.', cause: 'Inner elements wear the child\'s <code>_ngcontent</code> tag.', fix: 'Use CSS variables, an input, or a global class; avoid <code>::ng-deep</code>.' },
    { t: '::ng-deep leaks globally', symptom: 'Changing one page alters another.', cause: '<code>::ng-deep</code> without a <code>:host</code> prefix is a global selector.', fix: 'Always write <code>:host ::ng-deep ...</code> if you must use it, and plan to replace it.' },
    { t: 'Projected content not styled by the card', symptom: 'Card CSS for <code>p</code> does not apply to projected paragraphs.', cause: 'Projected nodes belong to the parent\'s template.', fix: 'Style them in the parent, use <code>::slotted</code> with ShadowDom, or provide a class.' },
    { t: 'Host element has the wrong size', symptom: 'Width and margin ignored on a component tag.', cause: 'Custom elements are <code>display: inline</code>.', fix: '<code>:host { display: block }</code> (or flex/grid).' },
    { t: 'ShadowDom ignores your global CSS', symptom: 'Tailwind or kit styles do not apply in a component.', cause: 'Shadow roots do not receive global stylesheets.', fix: 'Use Emulated, or load the CSS inside the component styles.' },
    { t: 'Tailwind class missing in production', symptom: 'A dynamic class like <code>bg-{{ color }}-500</code> is not styled.', cause: 'The scanner needs the full literal class name in your source.', fix: 'Use a lookup object with full class names.' },
    { t: 'Flash of the wrong theme', symptom: 'Dark users see a white flash on load.', cause: 'The theme is applied after Angular boots.', fix: 'Set the <code>data-theme</code> attribute in an inline script in <code>index.html</code> (or from a cookie on the server).' },
    { t: 'Sass @import deprecation warnings', symptom: 'Build warns about <code>@import</code>.', cause: 'Sass is removing global <code>@import</code>.', fix: 'Migrate to <code>@use</code> and <code>@forward</code>.' },
  ],

  checklist: [
    'Components use Emulated encapsulation unless there is a reason; no unexplained <code>ViewEncapsulation.None</code>.',
    'There is no <code>::ng-deep</code> (or each use is tracked with a ticket).',
    'Colours, spacing and radii come from CSS variables defined once.',
    'Dark mode: <code>color-scheme</code> set, no flash on load, contrast checked in both themes.',
    '<code>:host { display: ... }</code> set for every component.',
    'Style budgets in <code>angular.json</code> are enabled and respected.',
    'Tailwind class names are written in full; <code>@reference</code> used for <code>@apply</code> in components.',
    'Focus styles (<code>:focus-visible</code>) exist for every interactive component.',
  ],
  quiz: [
    { q: 'How does Emulated encapsulation scope a rule like <code>.title { color: teal }</code>?', a: ['It uses Shadow DOM', 'It rewrites the selector with an attribute such as <code>[_ngcontent-ng-cX]</code> and adds that attribute to the component\'s elements', 'It adds inline styles', 'It prefixes class names with a hash at runtime in the browser'], c: 1, why: 'The compiler rewrites the CSS; the renderer stamps the attribute on elements.' },
    { q: 'Why can a parent style a child component\'s host element but not its inner elements?', a: ['Angular allows it by special rule', 'The host element is created in the parent\'s template and wears the parent\'s attribute; inner elements wear the child\'s', 'Because of z-index', 'It cannot style the host either'], c: 1, why: 'Attribute scoping follows which template created the element.' },
    { q: 'Which mode lets global stylesheets apply inside a component but leaks the component\'s CSS to the whole page?', a: ['Emulated', 'ShadowDom', 'None', 'All of them'], c: 2, why: '<code>ViewEncapsulation.None</code> injects plain global CSS.' },
    { q: 'What passes through a Shadow DOM boundary?', a: ['All global class selectors', 'Inherited properties and CSS custom properties', 'Nothing', 'Only inline styles'], c: 1, why: 'That is why variables are the right theming tool for isolated widgets.' },
    { q: 'What is the recommended replacement for most <code>::ng-deep</code> uses?', a: ['<code>!important</code>', 'CSS variables, inputs/classes, or a global class', 'inline styles everywhere', 'Disabling encapsulation globally'], c: 1, why: '<code>::ng-deep</code> is deprecated; expose tokens instead.' },
    { q: 'Why must component styles be <code>:host { display: block }</code>?', a: ['It is required by the compiler', 'Custom element tags are inline by default', 'Otherwise styles are not injected', 'For SSR only'], c: 1, why: 'Inline elements ignore width and vertical margin.' },
    { q: 'Where do Sass variables stop being useful for theming?', a: ['They work at runtime in the browser', 'They are compile-time; runtime theming needs CSS variables', 'They only work with ShadowDom', 'They cannot be used in components'], c: 1, why: 'Sass compiles away; CSS custom properties exist at runtime.' },
  ],
});

BOOK.add({
  id: 'ui-libraries', part: 12, order: 2, icon: '🧰', minutes: 45,
  title: 'UI component libraries & the CDK',
  tagline: 'Material, CDK, headless primitives, PrimeNG, Taiga UI, Spartan, NG-ZORRO, Clarity: what each is, how the CDK works inside, and how to choose.',
  summary: 'Buttons, dialogs, menus, tables, date pickers and virtual lists are expensive to build well (keyboard support, screen readers, focus, RTL, positioning, touch). Angular teams usually pick a <b>styled kit</b> (Material, PrimeNG, NG-ZORRO, Taiga UI, Clarity) or a <b>headless layer</b> (the CDK, Angular Aria, Spartan Brain) and style it themselves. This chapter explains the layers, shows how the CDK\'s overlay, portal, focus and virtual-scroll machinery works, and gives a comparison to choose from.',
  analogy: 'Building UI is like opening a restaurant. A <b>styled kit</b> is a fully fitted franchise kitchen with a menu: fast, consistent, a bit hard to change. A <b>headless library</b> is a professional kitchen with no decoration: all the hard equipment (the stoves, the safety) is there, and you design the dining room. <b>Doing it yourself</b> means making the stoves too.',
  points: [
    'Three layers: <b>behaviour</b> (CDK, Angular Aria, Spartan Brain: keyboard, focus, ARIA, positioning), <b>styling</b> (Material, PrimeNG, Helm, Tailwind classes), <b>application components</b> (yours).',
    '<b>Angular CDK</b> (<code>@angular/cdk</code>) is the behaviour layer used by Angular Material: overlay, portal, a11y (focus trap, live announcer, key managers), drag-drop, scrolling (virtual scroll), table, tree, dialog, menu, listbox, stepper, layout and test harnesses.',
    '<b>Angular Material</b> is the official styled kit. Its theming in recent versions uses Material Design 3 and <b>CSS system tokens</b> (<code>--mat-sys-*</code>); you configure it with a Sass mixin and override tokens, not inner classes.',
    '<b>Angular Aria</b> (<code>@angular/aria</code>) is an official <b>headless</b> package of accessible directives (listbox, tabs, menu, tree, accordion, combobox...). It is new: check its status and API on angular.dev.',
    'Other popular choices: <b>PrimeNG</b> (huge, themeable, styled or unstyled), <b>Taiga UI</b> (modular, strong a11y focus), <b>Spartan</b> (shadcn-style: headless brain + Tailwind helm components you own), <b>NG-ZORRO</b> (Ant Design, enterprise), <b>Clarity</b> (enterprise design system).',
    'Whatever you choose: <b>wrap the library</b> in your own components for the 10 to 20 controls you use most, so a later switch touches one folder.',
    '<b>Recommended default:</b> Angular Material + CDK for an official, accessible, well-maintained base (or Spartan/headless if you need a fully custom design with Tailwind).',
  ],
  read: [
    { h: 'The layers: behaviour, styling, application', p: `
      <p>A "select" looks simple but needs: open on click/Enter/Space, arrow keys, type-ahead, Escape to close, focus return, <code>aria-expanded</code>, <code>aria-activedescendant</code>, positioning that flips near the screen edge, scroll handling, RTL, touch, and a screen-reader announcement. That is the <b>behaviour</b>. How it looks is the <b>styling</b>.</p>
      <table><tr><th>Approach</th><th>You get</th><th>You still write</th><th>Examples</th></tr>
      <tr><td>Styled kit</td><td>Behaviour + a look</td><td>Theming and overrides</td><td>Material, PrimeNG, NG-ZORRO, Taiga UI, Clarity</td></tr>
      <tr><td>Headless</td><td>Behaviour (a11y, keyboard, focus, positioning)</td><td>All CSS and markup</td><td>CDK, Angular Aria, Spartan Brain</td></tr>
      <tr><td>Copy-in components</td><td>Source files styled with Tailwind that you own</td><td>Maintenance of those files</td><td>Spartan Helm (shadcn-style)</td></tr>
      <tr><td>From scratch</td><td>Nothing</td><td>Everything including a11y</td><td>Only for tiny apps or learning</td></tr></table>` },
    { h: 'How the CDK works inside: Overlay, Portal, positioning', p: `
      <p><b>The problem:</b> a dropdown inside a card with <code>overflow: hidden</code> or a parent with <code>transform</code> gets clipped or mispositioned. The fix is to render the panel <b>elsewhere in the DOM</b> (a top-level container) and position it with coordinates computed from the trigger.</p>
      <ul>
        <li><b>Overlay container.</b> <code>OverlayContainer</code> lazily creates one <code>&lt;div class="cdk-overlay-container"&gt;</code> as a child of <code>&lt;body&gt;</code> (position fixed, covers the viewport, <code>pointer-events: none</code>). Each overlay is a pane (<code>cdk-overlay-pane</code>) inside it.</li>
        <li><b>Portal.</b> A portal is "content that can be rendered somewhere else". <code>ComponentPortal</code> creates a component, <code>TemplatePortal</code> stamps an <code>&lt;ng-template&gt;</code>; a <b>portal outlet</b> (<code>DomPortalOutlet</code> for overlays, <code>CdkPortalOutlet</code> in templates) attaches it to a DOM node. The component\'s injector is still the original one, so DI and signals work as usual.</li>
        <li><b>OverlayRef.</b> <code>overlay.create(config)</code> returns an <code>OverlayRef</code>: <code>attach(portal)</code>, <code>detach()</code>, <code>dispose()</code>, <code>backdropClick()</code>, <code>keydownEvents()</code>, <code>outsidePointerEvents()</code>, <code>updatePosition()</code>.</li>
        <li><b>Position strategy.</b> <code>GlobalPositionStrategy</code> places an overlay relative to the viewport (dialogs: centred). <code>FlexibleConnectedPositionStrategy</code> connects an overlay to an origin element with a <b>list of preferred positions</b> (origin point, overlay point, offsets). On each update it measures the origin and overlay, picks the first position that fits in the viewport, otherwise the one with the most visible area, and can push or flip.</li>
        <li><b>Scroll strategy.</b> <code>reposition</code> (follow the origin while scrolling), <code>close</code>, <code>block</code> (disable page scroll), <code>noop</code>.</li>
        <li><b>Dismissal.</b> Keyboard and outside-click dispatchers are single global listeners that route Escape and outside clicks to the <b>top-most</b> overlay only, so stacked dialogs close one at a time.</li>
      </ul>
<pre><code>private overlay = inject(Overlay);

open(origin: HTMLElement) {
  const ref = this.overlay.create({
    positionStrategy: this.overlay.position().flexibleConnectedTo(origin).withPositions([
      { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top' },     // below
      { originX: 'start', originY: 'top',    overlayX: 'start', overlayY: 'bottom' },  // flip above
    ]),
    scrollStrategy: this.overlay.scrollStrategies.reposition(),
    hasBackdrop: true,
    backdropClass: 'cdk-overlay-transparent-backdrop',
  });
  ref.attach(new ComponentPortal(MenuPanel));
  ref.backdropClick().subscribe(() =&gt; ref.dispose());
}</code></pre>
      <p>In templates the same thing is declarative: <code>&lt;button cdkOverlayOrigin #o="cdkOverlayOrigin"&gt;</code> and <code>&lt;ng-template [cdkConnectedOverlay]="..." [cdkConnectedOverlayOpen]="open()"&gt;</code>.</p>` },
    { h: 'CDK: accessibility, drag and drop, virtual scrolling, dialog and more', p: `
      <table><tr><th>Entry point</th><th>What it gives you</th></tr>
      <tr><td><code>@angular/cdk/a11y</code></td><td><code>cdkTrapFocus</code> (keeps Tab inside a dialog), <code>LiveAnnouncer</code> (screen reader messages), <code>FocusMonitor</code> (keyboard vs mouse focus), <code>ListKeyManager</code> / <code>FocusKeyManager</code> / <code>ActiveDescendantKeyManager</code> (arrow-key navigation), <code>InteractivityChecker</code></td></tr>
      <tr><td><code>@angular/cdk/drag-drop</code></td><td><code>cdkDrag</code>, <code>cdkDropList</code>, <code>moveItemInArray</code>, <code>transferArrayItem</code>, drop lists connected for kanban boards, handles, placeholders</td></tr>
      <tr><td><code>@angular/cdk/scrolling</code></td><td><code>cdk-virtual-scroll-viewport</code> with <code>*cdkVirtualFor</code>, <code>ScrollDispatcher</code>, <code>CdkScrollable</code></td></tr>
      <tr><td><code>@angular/cdk/dialog</code>, <code>menu</code>, <code>listbox</code>, <code>stepper</code>, <code>accordion</code></td><td>Unstyled primitives with the behaviour of dialogs, menus, listboxes, steppers and accordions</td></tr>
      <tr><td><code>@angular/cdk/table</code>, <code>tree</code></td><td>Unstyled table and tree engines (Material\'s <code>mat-table</code> and <code>mat-tree</code> are built on them)</td></tr>
      <tr><td><code>@angular/cdk/layout</code></td><td><code>BreakpointObserver</code> (media queries as observables)</td></tr>
      <tr><td><code>@angular/cdk/clipboard</code>, <code>text-field</code>, <code>observers</code>, <code>platform</code>, <code>bidi</code></td><td>Copy to clipboard, textarea autosize/autofill, observe DOM changes, platform checks, RTL</td></tr>
      <tr><td><code>@angular/cdk/testing</code></td><td><b>Component harnesses</b>: test through a stable API (<code>MatButtonHarness.with({ text: 'Save' })</code>) instead of CSS selectors</td></tr></table>
<pre><code>// virtual scroll: only the visible rows exist in the DOM
&lt;cdk-virtual-scroll-viewport itemSize="48" style="height: 400px"&gt;
  &lt;div *cdkVirtualFor="let order of orders()" class="row"&gt;{{ order.id }}&lt;/div&gt;
&lt;/cdk-virtual-scroll-viewport&gt;

// drag-drop reorder
&lt;div cdkDropList (cdkDropListDropped)="drop($event)"&gt;
  @for (t of tasks(); track t) { &lt;div cdkDrag&gt;{{ t }}&lt;/div&gt; }
&lt;/div&gt;
drop(e: CdkDragDrop&lt;string[]&gt;) {
  this.tasks.update(a =&gt; { const c = [...a]; moveItemInArray(c, e.previousIndex, e.currentIndex); return c; });
}</code></pre>
      <p>Virtual scroll renders a window of items: a spacer gives the full scroll height, the rendered items are shifted with a transform, and the range is recomputed from <code>scrollTop</code> and <code>itemSize</code> (the fixed-size strategy). The playground below rebuilds this idea in a few lines. For variable heights use a different strategy (Material\'s autosize strategy is experimental; check the docs).</p>` },
    { h: 'Angular Material and Material 3 theming', p: `
      <p>Install with <code>ng add @angular/material</code> (it adds the package, a theme, fonts and animation setup depending on version). Components are standalone: import only what you use (<code>MatButton</code>, <code>MatDialog</code>, <code>MatTableModule</code>...).</p>
<pre><code>// styles.scss (Material 19.2+ style: the exact mixin names vary by version, check your docs)
@use '@angular/material' as mat;

html {
  color-scheme: light dark;
  @include mat.theme((
    color: mat.$azure-palette,
    typography: Roboto,
    density: 0,
  ));
}
/* override one component's tokens, not its classes */
.danger-button { @include mat.button-overrides((filled-container-color: #b3261e)); }</code></pre>
      <p>Material 3 exposes <b>system tokens</b> as CSS variables (<code>--mat-sys-primary</code>, <code>--mat-sys-surface</code>, <code>--mat-sys-corner-medium</code>) and <b>component tokens</b> that you override with the <code>*-overrides</code> mixins. Dark mode is the <code>color-scheme</code> plus the <code>light-dark()</code> values inside the generated tokens. Because everything is a CSS variable you can also set a token on any element for a local theme.</p>
<pre><code>@Component({ imports: [MatButton, MatDialogModule], template: \`&lt;button mat-flat-button (click)="open()"&gt;Delete&lt;/button&gt;\` })
export class Page {
  private dialog = inject(MatDialog);
  open() { this.dialog.open(ConfirmDialog, { data: { name: 'Order 42' }, autoFocus: 'first-tabbable' }).afterClosed().subscribe(ok =&gt; ok &amp;&amp; this.delete()); }
}

// harness test
const loader = TestbedHarnessEnvironment.loader(fixture);
const button = await loader.getHarness(MatButtonHarness.with({ text: 'Delete' }));
await button.click();</code></pre>
      <p>Strengths: official, version-aligned with Angular, strong a11y, harnesses. Costs: a recognisable Material look, heavier customisation for fully bespoke brands, and component API changes at major versions (read the update guide).</p>` },
    { h: 'Angular Aria and headless primitives', p: `
      <p><b>Angular Aria</b> (<code>@angular/aria</code>) is an official package of <b>headless directives</b>: you write the markup and CSS, the directives supply keyboard handling, focus management and ARIA attributes. Typical patterns: accordion, combobox, grid, listbox, menu, tabs, toolbar and tree. It is a newer package; confirm its stability label and the exact directive names in the official guide for your version before you depend on it.</p>
      <p>Headless libraries exist because the hard 80% of a component (accessibility, interaction) is <b>invisible</b>. Pros: total design freedom, small CSS, works with Tailwind. Cons: you own visual states (hover, focus ring, disabled, loading), and a gap in your CSS is an accessibility bug.</p>
<pre><code>&lt;!-- shape of a headless tabs component (directive names vary by library; see its docs) --&gt;
&lt;div ngTabs&gt;
  &lt;div ngTabList&gt; &lt;button ngTab value="a"&gt;Orders&lt;/button&gt; &lt;button ngTab value="b"&gt;Returns&lt;/button&gt; &lt;/div&gt;
  &lt;div ngTabPanel value="a"&gt;...&lt;/div&gt;
&lt;/div&gt;</code></pre>` },
    { h: 'PrimeNG, Taiga UI, Spartan, NG-ZORRO, Clarity', p: `
      <ul>
        <li><b>PrimeNG</b>: one of the largest component sets (data table, tree, charts, file upload, editors). Modern versions have a <b>design-token theming engine</b> with presets (for example Aura, Material, Lara, Nora) configured with <code>providePrimeNG({ theme: { preset: Aura } })</code>, plus an unstyled mode. Great for dashboards and back-office; a lot of surface to learn. MIT-licensed core; optional paid templates and support exist.</li>
        <li><b>Taiga UI</b>: modular, accessibility- and mobile-aware, with its own design tokens and many unusual components (inputs for phone, dates, money). Open source (Apache-2.0, verify in the repo). Smaller community than Material or PrimeNG, but consistently modern.</li>
        <li><b>Spartan (spartan.ng)</b>: "shadcn for Angular". <b>Brain</b> packages provide headless, accessible behaviour; <b>Helm</b> components are styled with Tailwind and <b>generated into your repository</b> by a CLI, so you own and edit them. Best fit for a custom design system on Tailwind; you take on maintenance.</li>
        <li><b>NG-ZORRO</b>: the Angular implementation of Ant Design. Very rich enterprise components (tables, forms, tree select, upload). MIT. Visual style is distinctly Ant; theming via Less/CSS variables, check the current docs.</li>
        <li><b>Clarity</b>: an enterprise design system (an open-source Angular component library plus design guidance), with strong data-grid and layout components. Check its current licence and release cadence in the repo before adopting.</li>
        <li><b>Ionic</b> (not in the table): mobile-style components with Capacitor; a different category (hybrid apps).</li>
      </ul>
      <p class="note">Library facts (licences, release cadence, version support) change. Treat the table in <b>Approaches</b> as a starting map and verify on each project\'s site and GitHub before you commit.</p>` },
    { h: 'Choosing, integrating and not getting locked in', p: `
      <ol>
        <li><b>Check version support:</b> the library must support your Angular major (and zoneless/signals) and publish regularly. Look at the last release date and open issues.</li>
        <li><b>Check accessibility:</b> keyboard test a select, a dialog and a menu from the demo site, then run a screen reader on one.</li>
        <li><b>Check forms integration:</b> inputs should be <code>ControlValueAccessor</code> components (<code>formControl</code>, <code>ngModel</code>) and, ideally, work with Signal Forms through <code>[formField]</code>.</li>
        <li><b>Check theming:</b> can you apply your brand with tokens/variables, not by overriding internals?</li>
        <li><b>Check cost:</b> bundle impact of importing 5 components, SSR and hydration support, RTL support.</li>
        <li><b>Wrap it:</b> create <code>app-button</code>, <code>app-select</code>, <code>app-dialog</code> that delegate to the library. Features differ, so keep the wrapper API small and your own.</li>
        <li><b>Do not mix two kits</b> unless one is only the CDK: two global stylesheets and two focus models fight each other.</li>
      </ol>` },
  ],
  terms: [
    ['Angular CDK', 'Component Dev Kit: behaviour primitives (overlay, a11y, drag-drop, scrolling, table...) that Angular Material is built on and anyone can use.'],
    ['Overlay', 'CDK service that renders content in a top-level container above the page and positions it (menus, dialogs, tooltips).'],
    ['OverlayRef', 'Handle returned by <code>overlay.create()</code>: attach, detach, dispose, backdrop and keyboard events.'],
    ['Portal', 'Content that can be rendered into a different place in the DOM: <code>ComponentPortal</code> or <code>TemplatePortal</code>.'],
    ['Position strategy', 'The rule for where an overlay goes: global (viewport) or flexible connected (relative to an origin, with fallbacks).'],
    ['Scroll strategy', 'What an open overlay does when the page scrolls: reposition, close, block or noop.'],
    ['Focus trap', 'A region that keeps keyboard focus inside (<code>cdkTrapFocus</code>), used for modal dialogs.'],
    ['LiveAnnouncer', 'CDK service that speaks a message to screen readers through an ARIA live region.'],
    ['Virtual scroll', 'Rendering only the visible window of a long list; a spacer keeps the scrollbar correct.'],
    ['Component harness', 'A test API that hides a component\'s DOM structure (<code>MatSelectHarness</code>).'],
    ['Design token', 'A named style value (<code>--mat-sys-primary</code>) used to theme components without overriding their CSS.'],
    ['Headless component', 'A component or directive that supplies behaviour and accessibility but no visual styling.'],
    ['Angular Aria', 'Official package of headless accessible directives (<code>@angular/aria</code>); check its stability label.'],
    ['Brain / Helm (Spartan)', 'Spartan\'s headless behaviour packages (Brain) and Tailwind-styled, generated components (Helm).'],
    ['ControlValueAccessor', 'The forms interface a UI-kit input implements so it works with <code>formControl</code>/<code>ngModel</code>.'],
    ['Density (Material)', 'A setting that makes components more compact (negative values) for data-heavy screens.'],
  ],
  links: [
    ['Angular Material', 'https://material.angular.dev/'],
    ['Angular CDK overlay', 'https://material.angular.dev/cdk/overlay/overview'],
    ['Angular Aria', 'https://angular.dev/guide/aria/overview'],
    ['PrimeNG', 'https://primeng.org/'],
    ['Taiga UI', 'https://taiga-ui.dev/'],
    ['Spartan', 'https://www.spartan.ng/'],
    ['NG-ZORRO', 'https://ng.ant.design/'],
    ['Clarity', 'https://clarity.design/'],
  ],
  related: ['styling', 'animations', 'accessibility', 'forms-approaches'],

  arch: [
    {
      id: 'overlay', title: 'How a CDK overlay opens', vb: [360, 540],
      labels: { sent: 'open requests', done: 'panels open', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      desc: 'A click opens a menu. The CDK <code>Overlay</code> creates a pane in a body-level container, computes a position from the trigger, attaches a portal and traps focus. Tap a box for details.',
      normal: 'Normal use: every click opens a correctly positioned, focus-managed panel.',
      zones: [{ label: 'CDK Overlay', x: 8, y: 160, w: 344, h: 200, tone: 'sec' }, { label: 'Accessibility', x: 8, y: 368, w: 344, h: 164, tone: 'net' }],
      nodes: [
        { id: 'click', label: 'User clicks', sub: 'trigger button', icon: '👆', x: 180, y: 46, kind: 'source', rate: 0.9,
          info: { what: 'Click, Enter or Space on the trigger element.' } },
        { id: 'trig', label: 'Trigger', sub: 'cdkOverlayOrigin', icon: '🎯', x: 180, y: 118, conc: 6, cap: 20,
          info: { what: 'Your button. Its bounding box is the origin for positioning.' } },
        { id: 'ovl', label: 'Overlay.create', sub: 'OverlayRef', icon: '🪟', x: 180, y: 198, fanout: true, conc: 6, cap: 20,
          info: { what: 'Creates the pane element in the overlay container and returns an <code>OverlayRef</code>.', how: ['Config: position strategy, scroll strategy, backdrop, panel class'], see: 'di' } },
        { id: 'pos', label: 'Position', sub: 'flexible connected', icon: '📐', x: 90, y: 286, conc: 4, cap: 12,
          info: { what: 'Measures origin and overlay, tries the preferred positions in order, picks the first that fits the viewport and applies <code>top/left</code> (or transform).', breaks: ['Overlay larger than the viewport: set <code>maxHeight</code> and scrolling'] } },
        { id: 'port', label: 'Portal attach', sub: 'ComponentPortal', icon: '🚪', x: 270, y: 286, conc: 4, cap: 12,
          info: { what: 'Creates the panel component (or stamps the template) inside the pane with the original injector.', breaks: ['Missing providers: NG0201 in the panel because the injector differs from what you assumed'] } },
        { id: 'cont', label: 'Overlay container', sub: 'div in body', icon: '📦', x: 180, y: 336, w: 130, conc: 8, cap: 30,
          info: { what: 'A fixed, full-screen, click-through div appended to <code>&lt;body&gt;</code>, so no ancestor\'s <code>overflow</code> or <code>transform</code> can clip the panel.' } },
        { id: 'trap', label: 'Focus trap', sub: 'cdkTrapFocus', icon: '🔒', x: 180, y: 418, conc: 6, cap: 20,
          info: { what: 'Moves focus into the panel and keeps Tab inside; Escape and backdrop click dismiss, and focus returns to the trigger.', how: ['<code>FocusTrap</code>, <code>FocusMonitor</code>'], see: 'accessibility' } },
        { id: 'open', label: 'Panel open', sub: 'usable by keyboard', icon: '✅', x: 90, y: 490, kind: 'store', conc: 20, cap: 60,
          info: { what: 'The panel is visible, positioned, focusable and announced.' } },
        { id: 'err', label: 'Error', sub: 'attach failed', icon: '⚠️', x: 270, y: 490, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'For example a missing provider or a disposed trigger. The user sees nothing and the console shows the error.' } },
      ],
      links: [
        { from: 'click', to: 'trig' },
        { from: 'trig', to: 'ovl' },
        { from: 'ovl', to: 'pos', label: 'position' },
        { from: 'ovl', to: 'port', label: 'attach' },
        { from: 'pos', to: 'cont', via: [[90, 336]] },
        { from: 'port', to: 'cont', via: [[270, 336]] },
        { from: 'cont', to: 'trap' },
        { from: 'trap', to: 'open', via: [[180, 460], [90, 460]] },
        { from: 'ovl', to: 'err', fail: true, label: 'throws', via: [[348, 198], [348, 490]] },
      ],
      scenarios: [
        { id: 'rapid', label: 'Rapid opening ×4', load: 4, desc: '<b>Many opens.</b> The position and portal stages are the slowest. Reuse one overlay ref and toggle it instead of creating new ones.' },
        { id: 'broken', label: 'Attach fails', down: ['port'], desc: '<b>The portal throws</b> (for example a missing provider). Nothing opens; items end in the error counter.' },
        { id: 'slowpos', label: 'Heavy layout', slow: { pos: 0.15 }, desc: '<b>Slow position calculation</b> on a heavy page: forced layout reads dominate. Reduce DOM size and avoid layout thrash.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Opening a menu with the CDK Overlay', diagram: 'overlay',
      steps: [
        { t: 'Click on the trigger', links: ['click>trig'], d: '<p>Your handler (or <code>cdkConnectedOverlay</code>\'s open binding) asks the Overlay service for a pane.</p>' },
        { t: 'Create the overlay', links: ['trig>ovl'], d: '<p><code>overlay.create(config)</code> builds a pane element, wires strategies and returns an <code>OverlayRef</code>.</p>' },
        { t: 'Attach the portal', links: ['ovl>port'], d: '<p>A <code>ComponentPortal</code> instantiates your panel component inside the pane. The panel is part of Angular\'s tree: signals, inputs and DI work normally.</p>', warn: 'The panel gets the injector you pass (or the overlay\'s); provide what it needs.' },
        { t: 'Compute the position', links: ['ovl>pos', 'pos>cont'], d: '<p>The flexible connected strategy measures and applies the first fitting position; the scroll strategy listens for scrolling.</p>' },
        { t: 'Render in the container', links: ['port>cont'], d: '<p>The pane lives in <code>.cdk-overlay-container</code> under <code>&lt;body&gt;</code>.</p>' },
        { t: 'Trap and move focus', links: ['cont>trap'], d: '<p>Focus moves into the panel (first tabbable element), Tab stays inside while it is modal.</p>' },
        { t: 'Open and ready', links: ['trap>open'], d: '<p>The panel is usable by keyboard and screen reader. Escape, backdrop click or selection calls <code>dispose()</code> and focus returns to the trigger.</p>' },
      ],
    },
  ],

  options: {
    intro: 'A map, not a verdict. Verify licences, versions and features on each project\'s site and repo before choosing (they change).',
    cols: ['', 'Angular Material + CDK', 'PrimeNG', 'Taiga UI', 'Spartan', 'NG-ZORRO', 'Clarity', 'CDK / Aria only'],
    rows: [
      ['Kind', 'Styled kit + behaviour layer', 'Styled or unstyled kit', 'Styled kit', 'Headless brain + copy-in styled helm', 'Styled kit (Ant Design)', 'Design system + components', 'Headless behaviour'],
      ['Licence (verify)', 'MIT', 'MIT core', 'Apache-2.0', 'MIT', 'MIT', 'Open source (check repo)', 'MIT'],
      ['Theming', 'M3 tokens, Sass mixins, CSS variables', 'Design tokens, presets', 'Tokens, CSS variables', 'Tailwind + your CSS', 'Less / CSS variables', 'CSS variables (check)', 'All yours'],
      ['Accessibility', 'Strong, official', 'Good, varies by component', 'Strong focus', 'Strong in Brain', 'Varies', 'Good', 'Strong behaviour, your visuals'],
      ['Component count', 'Core set (about 40)', 'Very large (80+)', 'Large', 'Growing', 'Very large', 'Large', 'Primitives only'],
      ['Data table / grid', 'mat-table (basic), CDK table', 'Rich table', 'Table', 'Table on CDK/TanStack', 'Rich table', 'Strong datagrid', 'CDK table'],
      ['Tailwind-friendly', 'Possible, awkward', 'Unstyled mode', 'Partly', 'Yes (built for it)', 'Awkward', 'Awkward', 'Yes'],
      ['Customisation effort', 'Medium', 'Medium', 'Medium', 'Low (you own the code)', 'High to leave Ant look', 'High', 'High (all CSS)'],
      ['Best for', 'Most apps, official default', 'Dashboards, back office', 'Consumer apps needing polish', 'Custom design on Tailwind', 'Enterprise Ant style', 'Enterprise/VMware-style UIs', 'Design systems, custom brands'],
    ],
    best: [
      { name: 'Angular Material + CDK', when: 'You want an official, accessible, version-aligned base with first-class harness testing; you can accept or restyle the Material look with tokens.' },
      { name: 'PrimeNG', when: 'A dashboard or back office with many data-heavy components and you value breadth and presets.' },
      { name: 'Spartan / headless + Tailwind', when: 'You have a bespoke design system and want to own every component while keeping accessible behaviour.' },
      { name: 'NG-ZORRO', when: 'Your product team already uses Ant Design or you need its enterprise components.' },
      { name: 'Taiga UI', when: 'You want a modern, polished and modular kit with strong a11y and unusual inputs.' },
      { name: 'Clarity', when: 'An enterprise tool with strong datagrid needs and the Clarity design language fits.' },
      { name: 'CDK only', when: 'A design system team that builds its own styled components on top of the accessible primitives.' },
    ],
  },
  decide: {
    title: 'Which UI library?', start: 'q1',
    nodes: {
      q1: { q: 'Do you have a bespoke brand/design system to implement exactly?', a: [['Yes', 'q2'], ['No, a standard look is fine', 'q3']] },
      q2: { q: 'Do you use Tailwind and want to own component code?', a: [['Yes', 'rSpartan'], ['No', 'rCdk']] },
      q3: { q: 'Is the app a data-heavy admin or dashboard?', a: [['Yes', 'q4'], ['No, a general product', 'rMaterial']] },
      q4: { q: 'Do you need the broadest ready-made component set?', a: [['Yes', 'rPrime'], ['No, an official default is enough', 'rMaterial']] },
      rSpartan: { r: 'Spartan (Brain + Helm) or Angular Aria + Tailwind', why: 'Accessible behaviour with code you own. Budget time to maintain the components.' },
      rCdk: { r: 'CDK / Angular Aria + your own components', why: 'Build a small design system on accessible primitives.' },
      rMaterial: { r: 'Angular Material + CDK', why: 'Official, accessible, aligned with Angular releases; theme it with tokens.' },
      rPrime: { r: 'PrimeNG (or NG-ZORRO / Clarity for those design languages)', why: 'Breadth for admin UIs; use the token-based theme and wrap the controls you use most.' },
    },
  },

  cost: {
    measure: { suffix: ' days', per: ' of developer time for the component set', unit: 'days' },
    tipsTitle: 'Cutting UI build time',
    note: 'Illustrative effort model with editable numbers, not a benchmark. Per-component days are rough guesses for a team that has done it before.',
    intro: 'Estimate the effort to deliver N interactive components (select, dialog, menu, tabs, date input...) with accessibility, keyboard and theming. The numbers are editable guesses.',
    inputs: [
      { id: 'n', label: 'Interactive components needed', min: 3, max: 60, val: 15, unit: 'components' },
      { id: 'a11y', label: 'Days to make one component fully accessible from scratch', min: 0.5, max: 6, val: 2, unit: 'days' },
      { id: 'brand', label: 'Days to theme a kit to your brand', min: 1, max: 20, val: 5, unit: 'days' },
    ],
    plans: [
      { name: 'Build everything yourself', note: 'markup, behaviour, accessibility, tests', items: [
        { label: 'Build (about 2 days each)', unit: 'day', price: 1, qty: v => v.n * 2 },
        { label: 'Accessibility work', unit: 'day', price: 1, qty: v => v.n * v.a11y } ] },
      { name: 'Headless (CDK / Aria / Spartan Brain)', note: 'behaviour included, you style', items: [
        { label: 'Styling and states (about 1 day each)', unit: 'day', price: 1, qty: v => v.n * 1 },
        { label: 'Accessibility review (about 0.3 each)', unit: 'day', price: 1, qty: v => v.n * 0.3 } ] },
      { name: 'Styled kit (Material, PrimeNG...)', note: 'fast, then brand theming and wrappers', items: [
        { label: 'Use and wrap (about 0.4 day each)', unit: 'day', price: 1, qty: v => v.n * 0.4 },
        { label: 'Theme to your brand', unit: 'day', price: 1, qty: v => v.brand },
        { label: 'Learning the kit', unit: 'day', price: 1, qty: v => 3 } ] },
    ],
    tips: ['Wrap the 10 most used controls once; the rest can use the kit directly.', 'Buy accessibility with behaviour libraries, then spend your time on design.', 'Prefer tokens over overrides: they survive upgrades.', 'Include the cost of upgrades: kits follow Angular majors.'],
  },

  playground: [
    {
      title: 'An overlay-like popover with the same behaviours',
      desc: 'What the CDK overlay adds, in plain Angular: open/close state, <b>Escape</b> and <b>outside click</b> to dismiss, <b>focus return</b> to the trigger, and ARIA attributes. (The real CDK also moves the pane to a body-level container and positions it.)',
      try: ['Open the menu, press Escape: it closes and focus returns to the button.', 'Click outside to close.', 'Open the menu, then press Tab: add a focus trap by looping focus inside.'],
      code: `import { Component, signal, viewChild, ElementRef } from '@angular/core';

@Component({
  selector: 'app-root',
  host: { '(document:keydown.escape)': 'close()', '(document:click)': 'onDoc($event)' },
  styles: ['.wrap { position: relative; display: inline-block } .panel { position: absolute; top: 100%; left: 0; background: #fff; border: 1px solid #888; padding: 6px; min-width: 120px; z-index: 5 }'],
  template: \`
    <div class="wrap" #wrap>
      <button #trigger aria-haspopup="menu" [attr.aria-expanded]="open()" (click)="toggle()">Actions</button>
      @if (open()) {
        <div class="panel" role="menu">
          <button role="menuitem" (click)="pick('Edit')">Edit</button><br>
          <button role="menuitem" (click)="pick('Delete')">Delete</button>
        </div>
      }
    </div>
    <p>last: {{ last() }}</p>
  \`,
})
export class App {
  open = signal(false); last = signal('-');
  trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  wrap = viewChild.required<ElementRef<HTMLElement>>('wrap');
  toggle() { this.open.update(o => !o); }
  close() { if (this.open()) { this.open.set(false); this.trigger().nativeElement.focus(); } }
  onDoc(e: Event) { if (this.open() && !this.wrap().nativeElement.contains(e.target as Node)) this.open.set(false); }
  pick(x: string) { this.last.set(x); this.close(); }
}` },
    {
      title: 'Virtual scroll from scratch',
      desc: 'The idea behind <code>cdk-virtual-scroll-viewport</code>: 10,000 items, but only the visible window is in the DOM. The range is a <code>computed</code> of <code>scrollTop</code>.',
      try: ['Scroll and watch the rendered count stay small.', 'Change <code>itemSize</code> and the viewport height.', 'Increase the buffer to render a few extra rows.'],
      code: `import { Component, signal, computed } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <p>rendered rows: {{ visible().length }} of {{ total }} (first index {{ start() }})</p>
    <div style="height:200px; overflow:auto; border:1px solid #888" (scroll)="top.set($any($event.target).scrollTop)">
      <div [style.height.px]="total * itemSize" style="position:relative">
        <div [style.transform]="'translateY(' + start() * itemSize + 'px)'">
          @for (r of visible(); track r) { <div [style.height.px]="itemSize">Row {{ r }}</div> }
        </div>
      </div>
    </div>
  \`,
})
export class App {
  total = 10000; itemSize = 24; viewport = 200; buffer = 3;
  top = signal(0);
  start = computed(() => Math.max(0, Math.floor(this.top() / this.itemSize) - this.buffer));
  visible = computed(() => {
    const end = Math.min(this.total, Math.ceil((this.top() + this.viewport) / this.itemSize) + this.buffer);
    return Array.from({ length: end - this.start() }, (_, i) => this.start() + i);
  });
}` },
    {
      title: 'Headless tabs with roving tabindex',
      desc: 'The behaviour a headless library supplies: ARIA roles, one tab stop, <b>arrow keys / Home / End</b> to move, and automatic activation. You supply the CSS.',
      try: ['Tab into the list, then use Left and Right arrows.', 'Press Home and End.', 'Add manual activation: only Enter or Space selects.'],
      code: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  styles: ['[role=tab] { border: 0; padding: 6px 12px; background: #eee } [role=tab][aria-selected=true] { background: #07c; color: #fff }'],
  template: \`
    <div role="tablist" aria-label="Sections" (keydown)="onKey($event)">
      @for (t of tabs; track t; let i = $index) {
        <button role="tab" [id]="'tab-' + i" [attr.aria-selected]="i === active()" [attr.aria-controls]="'panel-' + i"
                [tabindex]="i === active() ? 0 : -1" (click)="select(i)">{{ t }}</button>
      }
    </div>
    <div role="tabpanel" [id]="'panel-' + active()" [attr.aria-labelledby]="'tab-' + active()" tabindex="0">
      Content of {{ tabs[active()] }}
    </div>
  \`,
})
export class App {
  tabs = ['Orders', 'Returns', 'Reports'];
  active = signal(0);
  select(i: number) { this.active.set(i); setTimeout(() => document.getElementById('tab-' + i)?.focus()); }
  onKey(e: KeyboardEvent) {
    const n = this.tabs.length, a = this.active();
    const next = e.key === 'ArrowRight' ? (a + 1) % n : e.key === 'ArrowLeft' ? (a - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (next >= 0) { e.preventDefault(); this.select(next); }
  }
}` },
  ],

  build: {
    intro: 'Add Angular Material with a token theme, a dialog and a CDK virtual list, wrap one control in your own component, and write a harness-based test.',
    arch: 'Angular CLI app with <code>@angular/material</code> and <code>@angular/cdk</code>, an <code>app-confirm</code> wrapper over <code>MatDialog</code>, and a virtual scroll list.',
    verify: [
      'The dialog traps focus, closes with Escape and returns focus to the button.',
      'The list with 10,000 items renders fewer than 50 DOM rows.',
      'Changing the theme tokens changes all Material components without editing their CSS.',
      'The harness test passes without any CSS selectors.',
    ],
    steps: [
      { t: 'Create the app and add Material', shell: 'ng new orders-ui --style=scss\ncd orders-ui\nng add @angular/material\nnpm ls @angular/cdk @angular/material' },
      { t: 'Theme with tokens', d: 'Mixin names differ by version; the schematic writes the correct one for your install.', code: `// src/styles.scss
@use '@angular/material' as mat;

html {
  color-scheme: light dark;
  @include mat.theme((
    color: mat.$azure-palette,
    typography: Roboto,
    density: 0,
  ));
}
body { margin: 0; background: var(--mat-sys-surface); color: var(--mat-sys-on-surface); }` },
      { t: 'A wrapper around the dialog', d: 'Your app talks to <code>ConfirmService</code>; the library stays behind it.', code: `// confirm.service.ts
import { Injectable, inject } from '@angular/core';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import { Component } from '@angular/core';
import { firstValueFrom } from 'rxjs';

@Component({
  imports: [MatDialogModule, MatButton],
  template: \`
    <h2 mat-dialog-title>Are you sure?</h2>
    <mat-dialog-content>This cannot be undone.</mat-dialog-content>
    <mat-dialog-actions>
      <button matButton mat-dialog-close>Cancel</button>
      <button matButton="filled" [mat-dialog-close]="true" cdkFocusInitial>Delete</button>
    </mat-dialog-actions>\`,
})
export class ConfirmDialog {}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private dialog = inject(MatDialog);
  async ask(): Promise<boolean> {
    return !!(await firstValueFrom(this.dialog.open(ConfirmDialog, { autoFocus: 'first-tabbable' }).afterClosed()));
  }
}` },
      { t: 'CDK virtual list', code: `// orders-list.ts
import { Component } from '@angular/core';
import { ScrollingModule } from '@angular/cdk/scrolling';

@Component({
  selector: 'app-orders-list',
  imports: [ScrollingModule],
  styles: ['.vp { height: 400px } .row { height: 48px; display: flex; align-items: center }'],
  template: \`
    <cdk-virtual-scroll-viewport itemSize="48" class="vp">
      <div *cdkVirtualFor="let o of orders" class="row">Order #{{ o }}</div>
    </cdk-virtual-scroll-viewport>\`,
})
export class OrdersList {
  orders = Array.from({ length: 10000 }, (_, i) => i + 1);
}` },
      { t: 'Test with harnesses', test: `import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Page } from './page';

it('opens the confirm dialog', async () => {
  const fixture = TestBed.createComponent(Page);
  const loader = TestbedHarnessEnvironment.loader(fixture);
  const button = await loader.getHarness(MatButtonHarness.with({ text: 'Delete' }));
  await button.click();
  expect(document.querySelector('mat-dialog-container')).not.toBeNull();
});` },
    ],
  },

  pitfalls: [
    { t: 'Overlay or dialog unstyled / invisible', symptom: 'The panel appears at the bottom of the page or without a backdrop.', cause: 'The kit\'s theme (overlay CSS) was not loaded in global styles.', fix: 'Make sure the theme/CDK overlay styles are included in <code>styles</code> (the schematic does this).' },
    { t: 'Overriding internal classes with ::ng-deep', symptom: 'A kit upgrade breaks your custom look.', cause: 'Internal class names are not public API.', fix: 'Use the kit\'s tokens and override mixins, or wrap the component.' },
    { t: 'NG0201 inside an overlay panel', symptom: 'No provider found in a menu or dialog content.', cause: 'The overlay content uses a different injector than the opener.', fix: 'Pass an injector (<code>Injector.create</code> / the <code>injector</code> option), or provide the service in root.' },
    { t: 'Virtual scroll shows blank space', symptom: 'Rows missing or the viewport has zero height.', cause: 'The viewport has no explicit height or <code>itemSize</code> does not match real row height.', fix: 'Give the viewport a fixed height and an accurate <code>itemSize</code>.' },
    { t: 'Focus is lost after closing a dialog', symptom: 'Keyboard users restart from the top of the page.', cause: 'The trigger was removed or focus restore was disabled.', fix: 'Keep the trigger in the DOM, keep <code>restoreFocus</code> on.' },
    { t: 'Two UI kits fighting', symptom: 'Doubled resets, inconsistent focus rings and fonts.', cause: 'Two global stylesheets and two design systems.', fix: 'Pick one kit; use only the CDK from the other ecosystem.' },
    { t: 'Whole kit imported for one widget', symptom: 'Large bundles.', cause: 'Importing a module that re-exports everything.', fix: 'Use standalone imports of individual components and check the bundle analyzer.' },
    { t: 'Headless component with no focus style', symptom: 'Keyboard users cannot see where they are.', cause: 'No visual style was written for <code>:focus-visible</code>.', fix: 'Add visible focus, disabled and error states to every primitive you style.' },
  ],

  checklist: [
    'Library licence, last release and Angular version support were checked.',
    'Keyboard and screen reader test of one select, one dialog and one menu passed.',
    'Inputs work with your forms approach (CVA with reactive forms and with <code>[formField]</code> if used).',
    'Theme uses tokens, not overrides of internal classes; dark mode works.',
    'Controls you use often are wrapped in your own components.',
    'Only standalone components you use are imported; bundle size reviewed.',
    'Overlays: Escape, outside click and focus return work; scroll strategy chosen.',
    'Tests use harnesses (or role-based queries), not CSS selectors.',
  ],
  quiz: [
    { q: 'Why does the CDK overlay render content in a container under <code>&lt;body&gt;</code>?', a: ['It is faster', 'So no ancestor\'s <code>overflow</code> or <code>transform</code> can clip or offset the panel', 'Because Angular forbids nested components', 'For SSR'], c: 1, why: 'The overlay container is a fixed, top-level layer.' },
    { q: 'What does a <code>FlexibleConnectedPositionStrategy</code> do?', a: ['Centres in the viewport only', 'Tries a list of preferred positions relative to an origin and picks the first that fits', 'Animates the panel', 'Blocks scrolling'], c: 1, why: 'It measures origin, overlay and viewport and falls back through the list.' },
    { q: 'What is a headless library?', a: ['One without a license', 'It supplies behaviour and accessibility but no visual styling', 'A server-side only library', 'A library without TypeScript'], c: 1, why: 'You write the CSS; it supplies keyboard, focus and ARIA.' },
    { q: 'How should you customise Material 3 components?', a: ['<code>::ng-deep</code> on internal classes', 'Theme tokens (<code>--mat-sys-*</code>) and the override mixins', 'Editing node_modules', 'Using !important everywhere'], c: 1, why: 'Tokens are the supported API and survive upgrades.' },
    { q: 'What makes virtual scrolling fast with 10,000 items?', a: ['It loads items from the server', 'Only the visible window of rows exists in the DOM', 'It converts items to canvas', 'It disables change detection'], c: 1, why: 'A spacer keeps the scroll height; only the window is rendered.' },
    { q: 'Why wrap a UI-kit control in your own component?', a: ['It is required', 'A later switch or upgrade touches one place and you control the API', 'It makes it accessible', 'It reduces bundle size automatically'], c: 1, why: 'The wrapper isolates the app from kit-specific APIs.' },
    { q: 'What is the safest statement about <code>@angular/aria</code>?', a: ['It is a styled kit', 'It is an official headless package; check its stability and API in the official docs for your version', 'It replaces the CDK entirely', 'It only works with Material'], c: 1, why: 'It is newer, so verify its status before depending on it.' },
  ],
});


BOOK.add({
  id: 'animations', part: 12, order: 3, icon: '🎬', minutes: 40,
  title: 'Animations',
  tagline: 'Native CSS with animate.enter / animate.leave, the legacy @angular/animations package and its migration, and router View Transitions.',
  summary: 'Modern Angular animates with the <b>browser\'s own tools</b>: CSS transitions and keyframes, plus two template features, <code>animate.enter</code> and <code>animate.leave</code>, that add classes when an element is inserted and <b>delay its removal</b> until the leave animation ends. The older <code>@angular/animations</code> package (<code>trigger</code>, <code>state</code>, <code>transition</code>) is the legacy path you will meet in existing code, and route changes can use the browser <b>View Transitions API</b> through <code>withViewTransitions()</code>.',
  analogy: 'Entering and leaving are like a <b>stage door</b>. <code>animate.enter</code> tells the actor how to walk on. <code>animate.leave</code> is a stagehand who holds the curtain until the actor has finished walking off, and only then clears the stage. The old animation package was a <b>whole choreography department</b> with its own script language; now you use the browser\'s native moves and Angular only handles the curtain.',
  points: [
    '<b>CSS first:</b> transitions and <code>@keyframes</code> run on the browser\'s compositor and need no JavaScript. Angular adds the missing part: knowing when an element is added or about to be removed.',
    '<code>animate.enter="class"</code> adds a CSS class when the element is inserted; <code>animate.leave="class"</code> adds a class when removal starts and Angular keeps the element until the animation or transition ends. Both also accept an expression (<code>[animate.leave]</code>) and an event form (<code>(animate.leave)="fn($event)"</code>) with an <code>animationComplete()</code> callback.',
    'Angular decides when the leave is over by reading the element\'s computed animation/transition durations (and listening for the end events). A safety timeout exists (<code>MAX_ANIMATION_TIMEOUT</code>, default 4000 ms in the 22.3 sources).',
    '<code>@angular/animations</code> (<code>trigger</code>, <code>state</code>, <code>transition</code>, <code>animate</code>, <code>query</code>, <code>stagger</code>) is the <b>legacy</b> engine. It is deprecated in recent versions in favour of native CSS (check the deprecation notice and timeline on angular.dev). Existing apps keep working while you migrate.',
    '<code>provideRouter(routes, withViewTransitions())</code> wraps navigations in <code>document.startViewTransition</code> where the browser supports it; style with <code>::view-transition-*</code> pseudo-elements.',
    '<b>Performance rule:</b> animate <code>transform</code> and <code>opacity</code> only; avoid animating <code>width</code>, <code>height</code>, <code>top</code>, <code>left</code>, <code>margin</code>. Respect <code>prefers-reduced-motion</code>.',
    '<b>Recommended default:</b> CSS transitions/keyframes + <code>animate.enter</code>/<code>animate.leave</code> for add/remove, <code>withViewTransitions()</code> for route changes, and no <code>@angular/animations</code> in new code.',
  ],
  read: [
    { h: 'Why animation is tied to the DOM lifecycle', p: `
      <p>Most UI motion is easy: change a class and let a CSS transition run. The hard case is <b>removal</b>. If Angular deletes a node immediately (<code>@if</code> turning false, an <code>@for</code> item removed, a route component destroyed), there is nothing left to animate. The animation engine\'s real job is therefore to <b>intercept removal</b>, let the leave animation finish, then remove the node.</p>
      <p>Three kinds of motion, three tools:</p>
      <table><tr><th>Kind</th><th>Example</th><th>Tool</th></tr>
      <tr><td>State change on a live element</td><td>hover, expand/collapse, selected</td><td>CSS class/attribute + <code>transition</code></td></tr>
      <tr><td>Enter / leave of an element</td><td>toast appears, list item deleted</td><td><code>animate.enter</code> / <code>animate.leave</code> (or legacy <code>:enter</code>/<code>:leave</code>)</td></tr>
      <tr><td>Whole-page change</td><td>route to route, shared element</td><td>View Transitions API / <code>withViewTransitions()</code></td></tr></table>` },
    { h: 'How animate.enter and animate.leave work inside', p: `
      <p>The compiler turns the attributes into instructions (in the 22.3 sources: <code>ɵɵanimateEnter</code>, <code>ɵɵanimateLeave</code>, and listener variants for the event form). At runtime:</p>
      <ol>
        <li><b>Enter:</b> when the element is created and inserted, the runtime adds your class(es). Your CSS (keyframes, or a transition with <code>@starting-style</code>) runs. Angular reads the longest animation/transition on the element (from the animations list or from computed styles) and, once it ends, removes the enter classes.</li>
        <li><b>Leave:</b> when the node is about to be removed (<code>@if</code> false, <code>@for</code> item gone, view destroyed), the runtime <b>registers the element as "leaving"</b>, adds the leave class(es), computes the longest animation/transition, and <b>postpones the DOM removal</b> until it finishes (or the maximum timeout passes). Then the node is removed for real.</li>
        <li><b>No animation defined:</b> if the class has no animation or transition, there is nothing to wait for and the element is removed immediately.</li>
        <li><b>Disabled animations:</b> an <code>ANIMATIONS_DISABLED</code> token exists (used in tests, so nothing waits); it is exported by <code>@angular/core</code>.</li>
        <li><b>Event form:</b> <code>(animate.leave)="onLeave($event)"</code> gives you an event with the <code>target</code> element and an <code>animationComplete()</code> function. You run any animation (for example the Web Animations API) and call <code>animationComplete()</code> when done; Angular then removes the node.</li>
      </ol>
<pre><code>&lt;!-- 1. class form --&gt;
@if (open()) {
  &lt;div class="toast" animate.enter="slide-in" animate.leave="slide-out"&gt;Saved&lt;/div&gt;
}

&lt;!-- 2. expression form (class chosen at runtime) --&gt;
&lt;div [animate.leave]="danger() ? 'shake-out' : 'fade-out'"&gt;...&lt;/div&gt;

&lt;!-- 3. event form with the Web Animations API --&gt;
&lt;div (animate.leave)="leave($event)"&gt;...&lt;/div&gt;
leave(e: AnimationCallbackEvent) {
  e.target.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250 }).finished.then(() =&gt; e.animationComplete());
}</code></pre>
<pre><code>.slide-in  { animation: slideIn 250ms ease-out; }
.slide-out { animation: slideOut 200ms ease-in forwards; }
@keyframes slideIn  { from { opacity: 0; transform: translateY(8px); } }
@keyframes slideOut { to   { opacity: 0; transform: translateX(24px); } }
@media (prefers-reduced-motion: reduce) { .slide-in, .slide-out { animation-duration: 1ms; } }</code></pre>
      <p class="note">The version in which <code>animate.enter</code>/<code>animate.leave</code> became the recommended path and when they left developer preview should be confirmed on angular.dev for your version; the runtime support itself is present in the 22.3 sources used by this book.</p>` },
    { h: 'Native CSS building blocks', p: `
      <ul>
        <li><b>Transitions:</b> <code>transition: transform 200ms ease, opacity 200ms</code>; trigger by changing a class, attribute or CSS variable (<code>[class.open]="open()"</code>).</li>
        <li><b>Keyframes</b> for multi-step motion; <code>animation-fill-mode: forwards</code> keeps the end state while leaving.</li>
        <li><b><code>@starting-style</code></b> (modern browsers) defines the "before first render" values so a plain transition can animate an element that was just inserted, without keyframes.</li>
        <li><b><code>transition-behavior: allow-discrete</code></b> lets <code>display</code> and <code>overlay</code> animate (popover/dialog exit animations). Check browser support for your audience.</li>
        <li><b>Expand/collapse of unknown height:</b> animate <code>grid-template-rows</code> from <code>0fr</code> to <code>1fr</code> with an inner <code>overflow: hidden</code> child; this avoids animating <code>height: auto</code>. Newer CSS features such as <code>interpolate-size</code> may simplify this later.</li>
        <li><b>Scroll-driven animations</b> (<code>animation-timeline: scroll()</code>) exist in recent browsers; treat as progressive enhancement.</li>
        <li><b>Stagger</b> with a CSS variable: <code>style="--i: 3"</code> and <code>animation-delay: calc(var(--i) * 60ms)</code> (<code>[style.--i]="$index"</code>).</li>
        <li><b>JS-driven:</b> the Web Animations API (<code>element.animate()</code>) gives you a promise and control; use it from <code>afterNextRender</code> or the event form of <code>animate.leave</code>.</li>
      </ul>` },
    { h: 'Legacy @angular/animations and how it works inside', p: `
      <p>The old package has its own DSL compiled to Web Animations at runtime. You will meet it in existing code:</p>
<pre><code>// app.config.ts (old)
providers: [provideAnimationsAsync()]            // or provideAnimations() / BrowserAnimationsModule

// component
import { trigger, state, style, transition, animate } from '@angular/animations';
@Component({
  animations: [
    trigger('fade', [
      transition(':enter', [ style({ opacity: 0 }), animate('200ms ease-out', style({ opacity: 1 })) ]),
      transition(':leave', [ animate('150ms ease-in', style({ opacity: 0 })) ]),
    ]),
  ],
  template: \`@if (open()) { &lt;div @fade&gt;Hello&lt;/div&gt; }\`,
})</code></pre>
      <p>Inside: <code>trigger()</code> metadata is compiled into an <b>animation engine</b> (<code>AnimationEngine</code> in a special renderer that wraps the DOM renderer). Bindings like <code>[@fade]</code> become "property triggers" that the engine receives with the old and new state; it builds a timeline, runs it through a web-animations driver and defers DOM removal until it ends. <code>query()</code> and <code>stagger()</code> select child elements by CSS selector at runtime. Because it is a separate renderer plus engine, it adds JavaScript weight and is harder to debug than CSS.</p>
      <p><b>Status:</b> the package is deprecated in current Angular in favour of native CSS animations (confirm the exact version and removal plan in the deprecation notice). In the 22.3 platform-browser sources used by this book the old <code>provideAnimations</code> helpers are no longer exported from <code>@angular/platform-browser</code>; the animations package ships separately, so check what your version provides before relying on it in a new project.</p>` },
    { h: 'Migrating from @angular/animations', p: `
      <table><tr><th>Legacy</th><th>Replace with</th></tr>
      <tr><td><code>transition(':enter', [style(...), animate(...)])</code></td><td><code>animate.enter="my-class"</code> + CSS keyframes or <code>@starting-style</code></td></tr>
      <tr><td><code>transition(':leave', [animate(...)])</code></td><td><code>animate.leave="my-class"</code> + CSS</td></tr>
      <tr><td><code>state('open', style(...))</code> + <code>[@x]="state"</code></td><td><code>[class.open]</code> or <code>[attr.data-state]</code> + CSS transition</td></tr>
      <tr><td><code>query(':enter')</code> + <code>stagger(60)</code></td><td><code>animate.enter</code> on each item + <code>animation-delay: calc(var(--i) * 60ms)</code></td></tr>
      <tr><td>Route animations (<code>trigger</code> on the router outlet)</td><td><code>withViewTransitions()</code> + <code>::view-transition-*</code> CSS</td></tr>
      <tr><td><code>AnimationBuilder</code> (programmatic)</td><td>Web Animations API (<code>element.animate()</code>)</td></tr>
      <tr><td><code>provideAnimationsAsync()</code> / <code>BrowserAnimationsModule</code></td><td>Remove once nothing uses <code>@angular/animations</code></td></tr>
      <tr><td>Unit tests with <code>NoopAnimationsModule</code></td><td>No setup needed for CSS; animations can be disabled with the token or by CSS</td></tr></table>
      <p>Migrate one component at a time (the two systems can coexist), delete the <code>animations: []</code> metadata when done, and finally remove the provider and the package.</p>` },
    { h: 'View Transitions with the router', p: `
      <p>The browser API <code>document.startViewTransition(update)</code> takes a snapshot of the old page, runs your DOM update, snapshots the new page and cross-fades between them (customisable with CSS). The router can use it for navigations:</p>
<pre><code>// app.config.ts
provideRouter(routes, withViewTransitions({
  skipInitialTransition: true,                       // no animation on first load
  onViewTransitionCreated: ({ transition, from, to }) =&gt; {
    // e.g. mark direction for CSS: document.documentElement.dataset['nav'] = ...
    transition.finished.finally(() =&gt; delete document.documentElement.dataset['nav']);
  },
}))</code></pre>
<pre><code>/* global CSS */
::view-transition-old(root) { animation: 180ms ease-in both fade-out; }
::view-transition-new(root) { animation: 220ms ease-out both fade-in; }

/* shared element: give both pages' element the same name */
.product-thumb { view-transition-name: product-123; }   /* must be unique on the page */</code></pre>
      <p>How the router does it (22.3 sources): the router checks <code>document.startViewTransition</code> exists (otherwise it navigates normally), starts the transition and updates the view inside its callback, and resolves when the new view has rendered and been stable, then calls your <code>onViewTransitionCreated</code>. Because the API snapshots, keep the DOM update <b>synchronous inside the callback</b>; the router handles that for navigation. If you use the API yourself with signals, flush rendering inside the callback (for example <code>inject(ApplicationRef).tick()</code>), as the playground shows.</p>
      <ul>
        <li><code>view-transition-name</code> must be unique per element at a time; for lists generate names with a binding: <code>[style.view-transition-name]="'item-' + id"</code>.</li>
        <li>Support is broad in current Chromium browsers and growing in others; since it is progressive enhancement, unsupported browsers just skip it.</li>
        <li>Cross-document transitions (multi-page sites) are a separate CSS opt-in; not needed for an SPA.</li>
      </ul>` },
    { h: 'Performance and accessibility of animations', p: `
      <ul>
        <li><b>Compositor-friendly properties:</b> <code>transform</code> and <code>opacity</code> can be animated on the GPU without layout or paint. Animating <code>width</code>/<code>height</code>/<code>top</code>/<code>left</code>/<code>margin</code> triggers layout every frame; <code>background</code>, <code>box-shadow</code>, <code>filter</code> trigger paint.</li>
        <li><b>FLIP</b> (First, Last, Invert, Play): to animate layout changes (reorder a list) measure before and after, then animate the <code>transform</code> difference.</li>
        <li><b><code>will-change</code></b> sparingly, only on elements about to animate; too many promoted layers cost memory.</li>
        <li><b>Do not drive animation from change detection:</b> avoid updating a signal every frame to move an element; use CSS or <code>element.animate()</code>. In zoneless apps CD does not run per frame anyway, but a signal update per frame will schedule renders.</li>
        <li><b>Avoid leaving animations that block UX:</b> keep exits short (150-250 ms) so repeated actions do not queue visually; a stuck exit holds the node (and its component) in memory until the timeout.</li>
        <li><b>Accessibility:</b> honour <code>prefers-reduced-motion</code> (shorten or remove), never rely on motion alone to convey meaning, avoid flashing (more than 3 flashes per second), do not trap focus in a leaving element.</li>
        <li><b>Test:</b> check the Performance panel for long frames, and test on a low-end phone.</li>
      </ul>` },
  ],
  terms: [
    ['animate.enter', 'Template attribute that adds CSS class(es) when an element is inserted, and removes them when the animation ends.'],
    ['animate.leave', 'Template attribute that adds class(es) when removal starts and postpones DOM removal until the animation or transition finishes.'],
    ['animationComplete()', 'Function on the event of <code>(animate.leave)</code> that you call when your own animation ends so Angular can remove the node.'],
    ['AnimationCallbackEvent', 'The event type given to <code>(animate.enter)</code> / <code>(animate.leave)</code> handlers: the target element and <code>animationComplete()</code>.'],
    ['MAX_ANIMATION_TIMEOUT', 'Injection token: the longest Angular will wait for a leave animation (default 4000 ms in the 22.3 sources).'],
    ['ANIMATIONS_DISABLED', 'Injection token that disables waiting for animations (used in tests).'],
    ['@keyframes', 'CSS rule that defines the steps of an animation referenced by <code>animation-name</code>.'],
    ['@starting-style', 'CSS rule giving the starting values for an element\'s first style, so transitions can run on insertion.'],
    ['Compositor', 'The browser thread that moves and blends layers; animating <code>transform</code> and <code>opacity</code> stays there and is cheap.'],
    ['FLIP', 'First-Last-Invert-Play: a technique to animate layout changes using transforms.'],
    ['Web Animations API', 'JavaScript API (<code>element.animate(keyframes, options)</code>) that runs animations with promises and control.'],
    ['View Transitions API', 'Browser API (<code>document.startViewTransition</code>) that animates between two DOM states using snapshots.'],
    ['withViewTransitions()', 'Router feature that wraps navigation in a view transition when supported.'],
    ['view-transition-name', 'CSS property that names an element so the old and new versions morph into each other.'],
    ['@angular/animations', 'The legacy animation package with <code>trigger</code>, <code>state</code>, <code>transition</code>; deprecated in favour of native CSS.'],
    ['prefers-reduced-motion', 'Media query that detects the user\'s OS setting to reduce motion.'],
  ],
  links: [
    ['Angular animations guide', 'https://angular.dev/guide/animations'],
    ['Migrating away from @angular/animations', 'https://angular.dev/guide/animations/migration'],
    ['Router: view transitions', 'https://angular.dev/guide/routing/route-transition-animations'],
    ['MDN: View Transition API', 'https://developer.mozilla.org/docs/Web/API/View_Transition_API'],
    ['MDN: Using CSS animations', 'https://developer.mozilla.org/docs/Web/CSS/CSS_animations/Using_CSS_animations'],
    ['web.dev: Animations guide', 'https://web.dev/articles/animations-guide'],
  ],
  related: ['styling', 'ui-libraries', 'routing-advanced', 'performance'],

  arch: [
    {
      id: 'enterleave', title: 'Enter and leave pipeline', vb: [360, 520],
      labels: { sent: 'state changes', done: 'finished', waiting: 'waiting', retry: 'retries', dlq: 'forced removals', failed: 'dropped' },
      desc: 'A signal change adds or removes an element. <code>animate.enter</code> stamps classes on insertion; <code>animate.leave</code> <b>holds the node</b> until the animation ends, then removes it. A timeout forces removal if nothing finishes.',
      normal: 'Normal use: elements animate in, animate out, and are removed when each animation ends.',
      zones: [{ label: 'Angular', x: 8, y: 8, w: 344, h: 200, tone: 'sec' }, { label: 'Browser', x: 8, y: 216, w: 344, h: 296, tone: 'net' }],
      nodes: [
        { id: 'toggle', label: 'State change', sub: 'signal.set', icon: '🔀', x: 180, y: 46, kind: 'source', rate: 1,
          info: { what: 'A signal changes: an item is added, an <code>@if</code> becomes false, a route changes.' } },
        { id: 'cd', label: 'Render', sub: 'template update', icon: '🔄', x: 180, y: 126, fanout: true, conc: 8, cap: 30,
          info: { what: 'Change detection reconciles the view: new nodes are created, removed nodes are marked for removal.' } },
        { id: 'enter', label: 'animate.enter', sub: 'add class', icon: '➡️', x: 90, y: 270, conc: 8, cap: 30,
          info: { what: 'The runtime adds your class(es) after insertion. CSS runs; the runtime reads the longest animation and removes the classes at the end.', how: ['<code>animate.enter="slide-in"</code>'] } },
        { id: 'leave', label: 'animate.leave', sub: 'hold + class', icon: '⬅️', x: 270, y: 270, conc: 8, cap: 30,
          info: { what: 'The runtime registers the node as leaving, adds the leave classes and computes how long to wait.' } },
        { id: 'comp', label: 'Compositor', sub: 'transform, opacity', icon: '🎞️', x: 90, y: 360, kind: 'store', conc: 20, cap: 60,
          info: { what: 'The browser runs the animation off the main thread when only <code>transform</code>/<code>opacity</code> change.', breaks: ['Animating <code>height</code> or <code>top</code> forces layout on the main thread each frame'] } },
        { id: 'wait', label: 'Wait for end', sub: 'animationend', icon: '⏱️', x: 270, y: 360, queue: true, qmax: 20, conc: 4, cap: 4, maxDelivery: 2, lock: 1,
          info: { what: 'Angular listens for <code>animationend</code> / <code>transitionend</code> (and a computed-duration timer). Nodes wait here, still in the DOM.', breaks: ['A very long animation keeps many removed items alive: memory and UI clutter'] } },
        { id: 'gone', label: 'Removed', sub: 'node deleted', icon: '🗑️', x: 270, y: 450, kind: 'store', conc: 20, cap: 60,
          info: { what: 'The DOM node and its component are destroyed after the animation.' } },
        { id: 'force', label: 'Timeout', sub: 'forced removal', icon: '⚠️', x: 90, y: 450, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'If the end never arrives, the maximum animation timeout (<code>MAX_ANIMATION_TIMEOUT</code>) removes the node anyway.' } },
      ],
      links: [
        { from: 'toggle', to: 'cd' },
        { from: 'cd', to: 'enter', label: 'insert', via: [[90, 126]] },
        { from: 'cd', to: 'leave', label: 'remove', via: [[270, 126]] },
        { from: 'enter', to: 'comp' },
        { from: 'leave', to: 'wait' },
        { from: 'wait', to: 'gone' },
        { from: 'wait', to: 'force', fail: true, label: 'timeout', via: [[180, 405], [90, 405]] },
      ],
      scenarios: [
        { id: 'rapid', label: 'Rapid changes ×4', load: 4, desc: '<b>Many removals at once.</b> Nodes pile up in "Wait for end" because each exit takes time. Keep exits short.' },
        { id: 'slow', label: 'Long animations', slow: { wait: 0.15 }, desc: '<b>Very long leave animations.</b> The waiting count grows: removed items linger in the DOM.' },
        { id: 'stuck', label: 'Animation never ends', down: ['wait'], desc: '<b>The end event never arrives</b> (for example the element is hidden). The timeout forces removal (red counter).' },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens when an @if with animate.leave turns false', diagram: 'enterleave',
      steps: [
        { t: 'Signal changes', links: ['toggle>cd'], d: '<p><code>open.set(false)</code> schedules a render (zoneless: signal-driven).</p>' },
        { t: 'Render marks the node for removal', links: ['cd>leave'], d: '<p>The <code>@if</code> block would normally remove the node now. Because the element has <code>animate.leave</code>, the runtime registers it as <b>leaving</b> and keeps it in the DOM.</p>' },
        { t: 'Leave classes added', nodes: ['leave'], d: '<p>Your <code>fade-out</code> class is added; the browser starts the animation or transition.</p>', tip: 'Use animation-fill-mode: forwards so the element stays at the end state until removed.' },
        { t: 'Angular waits', links: ['leave>wait'], d: '<p>It reads the longest animation/transition from the element (computed styles or the animations list) and waits for the matching end event, up to the maximum timeout.</p>' },
        { t: 'Removal', links: ['wait>gone'], d: '<p>The node is removed for real and its component/embedded view destroyed.</p>' },
        { t: 'If the end never comes', links: ['wait>force'], d: '<p>The timeout fires and removes the node so the UI cannot get stuck.</p>', warn: 'An element with no animation defined is removed immediately; do not expect a delay.' },
      ],
    },
  ],

  options: {
    intro: 'How to animate in Angular today, and what you give up with each.',
    cols: ['', 'CSS transitions / keyframes', 'animate.enter / animate.leave', 'Web Animations API', 'View Transitions', '@angular/animations (legacy)'],
    rows: [
      ['Good for', 'State changes on existing elements', 'Add and remove of elements', 'Programmatic, sequenced, interruptible motion', 'Page and route changes, shared elements', 'Existing apps'],
      ['Handles removal timing', 'No', 'Yes', 'With <code>(animate.leave)</code> + <code>animationComplete()</code>', 'Snapshots, so yes', 'Yes'],
      ['Where it runs', 'Browser (compositor)', 'Browser (compositor)', 'Browser', 'Browser', 'JS engine + Web Animations'],
      ['Bundle cost', 'None', 'None (in core)', 'None', 'None', 'Extra JS and renderer'],
      ['Learning curve', 'Low', 'Low', 'Medium', 'Medium', 'High (own DSL)'],
      ['Support', 'Universal', 'Angular version-dependent (check)', 'Universal', 'Chromium broad; progressive enhancement', 'Deprecated'],
      ['Testing', 'Easy (disable by CSS/token)', 'Easy', 'Medium', 'Hard to assert', 'Noop module'],
      ['Recommended', 'Yes, default', 'Yes, for enter/leave', 'When CSS is not enough', 'For route transitions', 'Migrate away'],
    ],
    best: [
      { name: 'CSS transitions', when: 'Hover, focus, expand/collapse, any state change on an element that stays in the DOM.' },
      { name: 'animate.enter / animate.leave', when: 'Toasts, list items, modals, anything created or destroyed by control flow.' },
      { name: 'Web Animations API', when: 'Sequences, gesture-driven or interruptible motion, or when you need a promise.' },
      { name: 'View Transitions', when: 'Route changes and shared-element effects; accept graceful absence in older browsers.' },
      { name: 'Legacy @angular/animations', when: 'Only to keep existing code running while you migrate.' },
    ],
  },
  decide: {
    title: 'How should I animate this?', start: 'q1',
    nodes: {
      q1: { q: 'Is the element created or destroyed by Angular (<code>@if</code>, <code>@for</code>, route)?', a: [['Yes, enter/leave', 'q2'], ['No, it stays and changes state', 'rCss']] },
      q2: { q: 'Is it a whole-page or route change?', a: [['Yes', 'rVt'], ['No, one element or a list item', 'q3']] },
      q3: { q: 'Can CSS keyframes or a transition describe it?', a: [['Yes', 'rEnterLeave'], ['No, it needs JS control', 'rWaapi']] },
      rCss: { r: 'CSS transition on a class or attribute', why: 'Simplest and fastest. Bind <code>[class.open]</code> and write the transition in CSS.' },
      rVt: { r: 'withViewTransitions()', why: 'The router wraps navigations in a view transition; style with <code>::view-transition-*</code>.' },
      rEnterLeave: { r: 'animate.enter / animate.leave with CSS', why: 'Angular holds the node until the CSS animation ends.' },
      rWaapi: { r: '(animate.leave) event + Web Animations API', why: 'Run <code>element.animate()</code> and call <code>animationComplete()</code>.' },
    },
  },

  cost: {
    measure: { suffix: ' ms', per: ' of main-thread work per animated frame', unit: 'ms' },
    tipsTitle: 'Keeping animation at 60 fps',
    note: 'Illustrative heuristic with editable numbers, not a benchmark: each property class has a rough per-element, per-frame cost on the main thread. A frame budget at 60 fps is about 16 ms.',
    intro: 'Compare animating many elements with different properties. Layout-triggering properties cost the main thread every frame; transform and opacity are composited.',
    inputs: [
      { id: 'n', label: 'Elements animating at the same time', min: 1, max: 300, val: 40, unit: 'elements' },
      { id: 'layout', label: 'Layout cost per element per frame', min: 0.01, max: 0.5, val: 0.08, log: true, unit: 'ms' },
      { id: 'paint', label: 'Paint cost per element per frame', min: 0.01, max: 0.4, val: 0.04, log: true, unit: 'ms' },
    ],
    plans: [
      { name: 'Animate width / top / margin', note: 'layout + paint + composite every frame', items: [{ label: 'Layout and paint', unit: 'ms', price: 1, qty: v => v.n * (v.layout + v.paint) }] },
      { name: 'Animate background / box-shadow', note: 'paint + composite', items: [{ label: 'Paint', unit: 'ms', price: 1, qty: v => v.n * v.paint }] },
      { name: 'Animate transform / opacity', note: 'compositor only (main thread nearly idle)', items: [{ label: 'Style/commit overhead (about 0.002 ms)', unit: 'ms', price: 1, qty: v => v.n * 0.002 }] },
    ],
    tips: ['Stay under about 10 ms of main-thread work per frame to leave room for scripting.', 'Animate fewer elements: stagger, or only the visible ones.', 'Use FLIP for layout changes.', 'Reduce motion for <code>prefers-reduced-motion</code>.'],
  },

  playground: [
    {
      title: 'animate.enter and animate.leave with CSS keyframes',
      desc: 'Items fade/slide in on insert and slide out on removal. Angular <b>keeps the removed node</b> until the leave animation ends. Click an item to remove it.',
      try: ['Add several items quickly and remove them.', 'Change the leave duration to 1500 ms and see removal delayed.', 'Remove the <code>animate.leave</code> attribute: items vanish instantly.'],
      code: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  styles: [\`
    .box { padding: 8px; margin: 4px 0; background: #cfe8ff; cursor: pointer; width: 220px }
    .slide-in { animation: slideIn 300ms ease-out }
    .slide-out { animation: slideOut 400ms ease-in forwards }
    @keyframes slideIn { from { opacity: 0; transform: translateY(-10px) } }
    @keyframes slideOut { to { opacity: 0; transform: translateX(40px) } }
    @media (prefers-reduced-motion: reduce) { .slide-in, .slide-out { animation-duration: 1ms } }
  \`],
  template: \`
    <button (click)="add()">Add item</button>
    @for (i of items(); track i) {
      <div class="box" animate.enter="slide-in" animate.leave="slide-out" (click)="remove(i)">Item {{ i }} (click to remove)</div>
    }
  \`,
})
export class App {
  next = 3;
  items = signal([1, 2]);
  add() { this.items.update(a => [...a, this.next++]); }
  remove(i: number) { this.items.update(a => a.filter(x => x !== i)); }
}` },
    {
      title: 'Event form with the Web Animations API',
      desc: '<code>(animate.leave)</code> hands you the element and <code>animationComplete()</code>. You run any animation and tell Angular when it is done.',
      try: ['Toggle the card: it shrinks out, then is removed.', 'Change the keyframes to rotate.', 'Forget to call <code>animationComplete()</code> and watch the timeout remove it later.'],
      code: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="show.update(v => !v)">Toggle</button>
    @if (show()) {
      <div style="padding:12px;background:#ffe0b2;width:200px;margin-top:8px"
           (animate.enter)="onEnter($event)" (animate.leave)="onLeave($event)">I animate with WAAPI</div>
    }
    <p>log: {{ log() }}</p>
  \`,
})
export class App {
  show = signal(true);
  log = signal('');
  onEnter(e: { target: Element; animationComplete: () => void }) {
    e.target.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
    this.log.update(l => l + 'enter ');
    e.animationComplete();
  }
  onLeave(e: { target: Element; animationComplete: () => void }) {
    this.log.update(l => l + 'leave ');
    e.target.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.6)' }], { duration: 350 })
      .finished.then(() => e.animationComplete());
  }
}` },
    {
      title: 'Expand/collapse and a View Transition',
      desc: 'Left: height-free expand with <code>grid-template-rows</code> (a CSS transition on a class). Right: a manual <code>document.startViewTransition</code> that cross-fades the content; the DOM update is flushed with <code>ApplicationRef.tick()</code> inside the callback.',
      try: ['Toggle the details panel.', 'Press Next page: content cross-fades (if the browser supports it).', 'Style <code>::view-transition-old(root)</code> in the styles to slow it down.'],
      code: `import { Component, signal, inject, ApplicationRef } from '@angular/core';

@Component({
  selector: 'app-root',
  styles: [\`
    .panel { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 250ms ease }
    .panel.open { grid-template-rows: 1fr }
    .panel > div { overflow: hidden }
    @media (prefers-reduced-motion: reduce) { .panel { transition: none } }
  \`],
  template: \`
    <button (click)="open.update(v => !v)" [attr.aria-expanded]="open()">Details</button>
    <div class="panel" [class.open]="open()"><div><p>Hidden details. No height animation, only a grid track.</p></div></div>
    <hr>
    <button (click)="next()">Next page</button>
    <h3 style="view-transition-name: title">Page {{ page() }}</h3>
    <p>transitions supported: {{ supported }}</p>
  \`,
})
export class App {
  app = inject(ApplicationRef);
  open = signal(false);
  page = signal(1);
  supported = typeof (document as any).startViewTransition === 'function';
  next() {
    const update = () => { this.page.update(p => p + 1); this.app.tick(); };
    if (this.supported) (document as any).startViewTransition(update); else update();
  }
}` },
  ],

  build: {
    intro: 'Build a notifications list with animated enter/leave, a reduced-motion fallback and route view transitions.',
    arch: 'A <code>ToastList</code> component using <code>animate.enter</code>/<code>animate.leave</code>, global CSS keyframes, and <code>withViewTransitions()</code> in the router config.',
    verify: [
      'Toasts slide in and out; the removed node exists in the DOM until the animation ends.',
      'With "reduce motion" enabled in the OS or DevTools rendering panel, motion is minimal.',
      'Route changes cross-fade in a supporting browser and still work in others.',
      'Performance panel shows no layout work during the animations.',
    ],
    steps: [
      { t: 'Create the component', shell: 'ng new toasts --style=css\ncd toasts\nng generate component toast-list' },
      { t: 'Keyframes in global styles', d: 'Global so several components can reuse them.', code: `/* src/styles.css */
.toast-in  { animation: toastIn 250ms ease-out; }
.toast-out { animation: toastOut 200ms ease-in forwards; }
@keyframes toastIn  { from { opacity: 0; transform: translateY(12px) scale(.98); } }
@keyframes toastOut { to   { opacity: 0; transform: translateX(24px); } }
@media (prefers-reduced-motion: reduce) {
  .toast-in, .toast-out { animation-duration: 1ms; }
}` },
      { t: 'The component', code: `// toast-list.ts
import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-toast-list',
  styles: ['.toast { background: #333; color: #fff; padding: 10px 14px; border-radius: 8px; margin-top: 8px }'],
  template: \`
    <div aria-live="polite">
      @for (t of toasts(); track t.id) {
        <div class="toast" animate.enter="toast-in" animate.leave="toast-out">
          {{ t.text }} <button (click)="dismiss(t.id)" aria-label="Dismiss">x</button>
        </div>
      }
    </div>
    <button (click)="push()">Show toast</button>\`,
})
export class ToastList {
  private n = 0;
  toasts = signal<{ id: number; text: string }[]>([]);
  push() {
    const id = ++this.n;
    this.toasts.update(a => [...a, { id, text: 'Saved #' + id }]);
    setTimeout(() => this.dismiss(id), 4000);
  }
  dismiss(id: number) { this.toasts.update(a => a.filter(t => t.id !== id)); }
}` },
      { t: 'Router view transitions', code: `// app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideRouter, withViewTransitions } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes, withViewTransitions({ skipInitialTransition: true }))],
};

/* styles.css */
::view-transition-old(root) { animation: 150ms ease-in both toastOut; }
::view-transition-new(root) { animation: 200ms ease-out both toastIn; }` },
      { t: 'Test without waiting for animations', d: 'CSS animations do not need a special module. Assert the final state and use fake timers if needed.', test: `import { TestBed } from '@angular/core/testing';
import { ToastList } from './toast-list';

it('adds and removes a toast', () => {
  const fixture = TestBed.createComponent(ToastList);
  const c = fixture.componentInstance;
  c.push();
  expect(c.toasts().length).toBe(1);
  c.dismiss(1);
  expect(c.toasts().length).toBe(0);
});` },
    ],
  },

  pitfalls: [
    { t: 'Leave animation does nothing', symptom: 'The element disappears instantly.', cause: 'The class has no animation or transition, or the element is not the one being removed (a wrapper is).', fix: 'Put <code>animate.leave</code> on the element removed by <code>@if</code>/<code>@for</code> and define a real <code>animation</code> or <code>transition</code>.' },
    { t: 'Element reappears at full opacity before removal', symptom: 'A flash at the end of the exit.', cause: 'The keyframes do not keep the end state.', fix: 'Add <code>animation-fill-mode: forwards</code> to the leave class.' },
    { t: 'Items linger after clicking fast', symptom: 'Removed rows stay visible for a while.', cause: 'Long leave animations on many elements.', fix: 'Shorten exits (150-250 ms), or make them non-blocking.' },
    { t: 'Layout jumps when the item leaves', symptom: 'Siblings jump up after the animation.', cause: 'The node keeps its space during the exit and then disappears.', fix: 'Animate height via the grid-rows trick, or use FLIP to animate siblings.' },
    { t: 'View transition shows no change', symptom: 'The page updates without animation.', cause: 'The DOM update happened after the callback returned (async rendering).', fix: 'Update synchronously inside the callback (the router does this); flush with <code>ApplicationRef.tick()</code> when calling the API yourself.' },
    { t: 'Duplicate view-transition-name', symptom: 'The transition is skipped.', cause: 'Two elements share the same name at the same time.', fix: 'Make names unique, e.g. <code>[style.view-transition-name]="\'item-\' + id"</code>.' },
    { t: 'Legacy trigger error NG05105 style messages', symptom: 'A message that a synthetic property <code>@trigger</code> was found but no animation provider is set.', cause: 'Code uses <code>@angular/animations</code> but the provider was removed.', fix: 'Either keep the provider while migrating or complete the migration to CSS.' },
    { t: 'Animations ignore the OS reduce-motion setting', symptom: 'Users with vestibular sensitivity get large motion.', cause: 'No <code>prefers-reduced-motion</code> rule.', fix: 'Add a media query that shortens or removes movement.' },
  ],

  checklist: [
    'New code uses CSS plus <code>animate.enter</code>/<code>animate.leave</code>; no new <code>@angular/animations</code> usage.',
    'Only <code>transform</code> and <code>opacity</code> are animated for motion; layout properties are avoided.',
    'Every motion has a <code>prefers-reduced-motion</code> alternative.',
    'Exit animations are short and use <code>animation-fill-mode: forwards</code> (or a transition end state).',
    'Route transitions use <code>withViewTransitions()</code> and degrade gracefully.',
    '<code>view-transition-name</code> values are unique and dynamic where needed.',
    'Existing legacy animations are listed and migrated component by component.',
    'Animations are checked in the Performance panel on a low-end device.',
  ],
  quiz: [
    { q: 'What problem do <code>animate.enter</code> and <code>animate.leave</code> solve?', a: ['They make CSS faster', 'Angular removes elements immediately, so leave animations need the removal to be delayed until the animation ends', 'They replace the router', 'They run animations on the server'], c: 1, why: 'The leave runtime registers the node as leaving and postpones removal.' },
    { q: 'How does Angular know when a leave animation has finished?', a: ['It waits a fixed 1 second', 'It reads the longest animation/transition and listens for the end events, with a maximum timeout', 'It polls the DOM', 'It asks the user'], c: 1, why: 'It uses computed durations and end events; a maximum timeout guards against stuck animations.' },
    { q: 'Which properties are cheapest to animate?', a: ['width and height', 'transform and opacity', 'margin and padding', 'box-shadow and background'], c: 1, why: 'They can be composited on the GPU without layout or paint.' },
    { q: 'What is the status of <code>@angular/animations</code> in recent Angular?', a: ['Required for all animations', 'Deprecated in favour of native CSS; keep it only while migrating', 'Removed from npm', 'Only for SSR'], c: 1, why: 'Check the exact deprecation notice for your version; new code should use CSS.' },
    { q: 'What does <code>withViewTransitions()</code> do?', a: ['Adds route guards', 'Wraps navigations in <code>document.startViewTransition</code> when supported', 'Preloads routes', 'Animates with Web Animations only'], c: 1, why: 'The router starts a view transition and updates the view in its callback.' },
    { q: 'How do you animate an element\'s removal with your own JavaScript animation?', a: ['<code>(animate.leave)="fn($event)"</code> and call <code>animationComplete()</code> when done', 'setTimeout before the signal change', 'Not possible', 'Use ngOnDestroy and block the thread'], c: 0, why: 'The event form gives you the element and a completion callback.' },
    { q: 'Why can a view transition silently not animate when you call the API yourself with a signal?', a: ['Signals are not supported', 'The DOM update did not happen synchronously inside the callback', 'startViewTransition only works for routes', 'The browser disables it for forms'], c: 1, why: 'The API snapshots after the callback; flush rendering (<code>ApplicationRef.tick()</code>) inside it.' },
  ],
});

