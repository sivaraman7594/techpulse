BOOK.add({
  id: 'styling', part: 10, order: 1, icon: '🎨', minutes: 40,
  title: 'Styling & UI kits',
  tagline: 'CSS fundamentals, CSS Modules, Tailwind v4, CSS-in-JS, design tokens, dark mode and the component libraries worth knowing.',
  summary: 'React does not care how you style. You choose between <b>plain CSS / CSS Modules</b>, <b>utility classes (Tailwind CSS v4)</b>, <b>CSS-in-JS</b> and ready-made <b>component libraries</b> (MUI, Fluent UI, Ant Design, Chakra, Mantine, shadcn/ui on Radix, Headless UI). The best choice depends on team skills, design needs, and whether you use Server Components. Underneath all of them is the same thing: <b>CSS and the cascade</b>.',
  analogy: 'Styling is clothing for a building full of rooms. Plain CSS is tailoring each room by hand. Tailwind is a wardrobe of ready-cut pieces you combine. CSS-in-JS is a tailor living inside each room. A component library is buying furnished rooms from a catalogue: fast, consistent, but your logo needs permission to hang. Design tokens are the colour swatch book every room must use, so rebranding means changing one page of the book.',
  points: [
    '<b>Learn CSS first.</b> Every approach compiles to CSS; the cascade, specificity, box model, flexbox, grid and custom properties (variables) explain 90% of "why does my style not apply".',
    '<b>CSS Modules</b>: normal CSS files with automatically local class names. Zero runtime, works everywhere, great default.',
    '<b>Tailwind CSS v4</b>: utility classes in JSX, CSS-first config (<code>@theme</code>), only the classes you use ship. Fast to build, needs discipline and a component habit.',
    '<b>Runtime CSS-in-JS</b> (styled-components, Emotion) is flexible but costs JavaScript at runtime and does not fit Server Components. <b>Zero-runtime</b> tools (Vanilla Extract, Panda CSS, StyleX, Linaria) extract CSS at build time.',
    '<b>Design tokens as CSS variables</b> (<code>--color-bg</code>, <code>--space-4</code>) power theming and dark mode without re-rendering React.',
    'For app UIs, a component library gives accessibility and consistency for free. <b>shadcn/ui + Radix</b> copies source into your repo; <b>MUI, Mantine, Ant Design, Chakra, Fluent UI</b> are installed packages.',
    'Respect users: <code>prefers-color-scheme</code>, <code>prefers-reduced-motion</code>, mobile-first responsive design, readable contrast.',
  ],
  read: [
    { h: 'CSS you must know: cascade and specificity', p: `
      <p>When two rules target the same element, the browser picks a winner in this order: <b>origin and importance</b> (<code>!important</code>), then <b>cascade layers</b> (<code>@layer</code>), then <b>specificity</b>, then <b>source order</b> (later wins).</p>
      <table><tr><th>Selector</th><th>Specificity (inline, id, class, element)</th></tr>
      <tr><td><code>p</code></td><td>0,0,0,1</td></tr>
      <tr><td><code>.card</code>, <code>[type=text]</code>, <code>:hover</code></td><td>0,0,1,0</td></tr>
      <tr><td><code>.card .title</code></td><td>0,0,2,0</td></tr>
      <tr><td><code>#header</code></td><td>0,1,0,0</td></tr>
      <tr><td><code>style="..."</code> (inline / React <code>style</code> prop)</td><td>1,0,0,0 (beats any selector without !important)</td></tr>
      <tr><td><code>:where(.card)</code></td><td>0,0,0,0 (always zero: great for library defaults)</td></tr></table>
      <ul>
        <li><b>Inheritance:</b> text properties (<code>color</code>, <code>font</code>) flow down; layout properties (<code>margin</code>, <code>border</code>) do not.</li>
        <li><b>Box model:</b> set <code>box-sizing: border-box</code> globally so width includes padding and border.</li>
        <li><b>Layout:</b> flexbox for one-dimensional rows/columns, grid for two-dimensional layouts, <code>gap</code> for spacing between children (no more margin hacks).</li>
        <li><b>Modern CSS you can use today:</b> custom properties, <code>clamp()</code> for fluid sizes, container queries (<code>@container</code>), <code>:has()</code>, native nesting, <code>@layer</code>, <code>light-dark()</code>, <code>dvh</code> units for mobile browsers.</li>
        <li><b>Debug:</b> browser DevTools → Elements → Styles pane shows which rule won and which were crossed out.</li>
      </ul>
<pre><code>/* global.css */
*, *::before, *::after { box-sizing: border-box; }
:root { --space-4: 1rem; --radius: 8px; }
.card { padding: var(--space-4); border-radius: var(--radius); }
.card:hover { box-shadow: 0 2px 12px rgb(0 0 0 / .15); }</code></pre>
      <p>In React use <code>className</code> (not <code>class</code>). The <code>style</code> prop takes an object with camelCase keys (<code>{{ backgroundColor: 'red' }}</code>) and is best for <b>dynamic values</b> (a progress width, a CSS variable), not for general styling: it cannot do hover, media queries or pseudo-elements.</p>` },
    { h: 'CSS Modules: the safe default', p: `
      <p>A file named <code>Button.module.css</code> exports class names that are rewritten to unique ones (<code>Button_primary__x7Fq2</code>), so styles cannot leak between components. Vite, Next.js and React Router support it with no setup.</p>
<pre><code>/* Button.module.css */
.btn { padding: .5rem 1rem; border-radius: var(--radius); border: 0; }
.primary { background: var(--color-brand); color: white; }
.small { padding: .25rem .5rem; font-size: .875rem; }

// Button.jsx
import styles from './Button.module.css';
function Button({ variant = 'primary', size, ...props }) {
  const cls = [styles.btn, styles[variant], size === 'small' &amp;&amp; styles.small].filter(Boolean).join(' ');
  return &lt;button className={cls} {...props} /&gt;;
}</code></pre>
      <ul>
        <li>Use a tiny helper (<code>clsx</code>) to build conditional class lists.</li>
        <li>Pros: real CSS, full power (media queries, pseudo-classes), no runtime, works with Server Components. Cons: you invent names, theme through variables yourself.</li>
        <li>Use <code>:global(...)</code> to target third-party class names; use <code>composes</code> sparingly.</li>
      </ul>` },
    { h: 'Tailwind CSS v4', p: `
      <p>Tailwind gives you small single-purpose classes: <code>p-4</code>, <code>flex</code>, <code>text-sm</code>, <code>bg-blue-600</code>, <code>hover:bg-blue-700</code>, <code>md:grid-cols-3</code>. You compose them in JSX. Version 4 (2025) is configured <b>in CSS</b> and installed as a Vite plugin.</p>
<pre><code>/* src/index.css */
@import "tailwindcss";

@theme {
  --color-brand: #0a66c2;        /* creates bg-brand, text-brand, border-brand ... */
  --font-display: "Inter", sans-serif;
  --breakpoint-3xl: 120rem;
}

/* class-based dark mode (default is prefers-color-scheme) */
@custom-variant dark (&amp;:where(.dark, .dark *));

// Card.jsx
export function Card({ title, children }) {
  return (
    &lt;section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900"&gt;
      &lt;h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white"&gt;{title}&lt;/h2&gt;
      &lt;div className="text-slate-600 dark:text-slate-300"&gt;{children}&lt;/div&gt;
    &lt;/section&gt;
  );
}</code></pre>
      <ul>
        <li><b>What is new in v4:</b> <code>@import "tailwindcss"</code> instead of three <code>@tailwind</code> directives, theme values defined with <code>@theme</code> become real CSS variables, content files are detected automatically, a new faster engine, first-party Vite plugin (<code>@tailwindcss/vite</code>). A <code>tailwind.config.js</code> is optional and no longer required.</li>
        <li><b>Mobile-first:</b> unprefixed = all sizes; <code>md:</code> = from 768px up.</li>
        <li><b>Dynamic classes:</b> never build names by string concatenation (<code>"bg-" + colour</code>): the scanner cannot see them. Map to full class names (<code>{ red: 'bg-red-600', green: 'bg-green-600' }</code>).</li>
        <li><b>Long class lists:</b> extract a React <b>component</b>, not a CSS class. Use <code>clsx</code> and <code>tailwind-merge</code> (the <code>cn()</code> helper) so a <code>className</code> prop can override defaults. Libraries like <code>class-variance-authority</code> (CVA) or <code>tailwind-variants</code> model variants.</li>
        <li>Pros: speed, consistency, tiny CSS output, no naming. Cons: noisy JSX, learning the vocabulary, team discipline.</li>
      </ul>` },
    { h: 'CSS-in-JS: runtime vs zero-runtime', p: `
      <p>CSS-in-JS lets you write styles next to components, with props and themes in JavaScript.</p>
<pre><code>// styled-components (runtime)
import styled from 'styled-components';
const Button = styled.button\`
  padding: .5rem 1rem;
  background: \${p =&gt; p.$primary ? 'var(--color-brand)' : 'white'};
\`;
&lt;Button $primary&gt;Pay&lt;/Button&gt;</code></pre>
      <table><tr><th>Kind</th><th>Examples</th><th>How</th><th>Trade-off</th></tr>
      <tr><td><b>Runtime</b></td><td>styled-components, Emotion</td><td>Styles are generated and injected as <code>&lt;style&gt;</code> while components render</td><td>Extra JS and render work; needs special setup for SSR; <b>does not work in Server Components</b>. Maintenance status varies: check the repo before choosing for a new project.</td></tr>
      <tr><td><b>Zero-runtime</b></td><td>Vanilla Extract, Panda CSS, StyleX, Linaria</td><td>Styles are written in TypeScript/JS but extracted to static CSS files at build time</td><td>No runtime cost, server-component friendly; build tool setup, less "any value from props" freedom (use CSS variables for dynamic parts)</td></tr>
      <tr><td><b>Utility / modules</b></td><td>Tailwind, CSS Modules</td><td>Static CSS</td><td>Most compatible choice for React 19 and RSC</td></tr></table>
      <p>If you inherit a styled-components or Emotion app (many large UI kits, including MUI, use Emotion), it is fine: keep it, and avoid rewriting without a reason. For <b>new</b> work, prefer static CSS approaches.</p>` },
    { h: 'Design tokens, theming and dark mode', p: `
      <p><b>Design tokens</b> are named design decisions: colours, spacing, radii, font sizes, shadows. Implement them as <b>CSS custom properties</b> in two layers: raw palette (<code>--blue-600</code>) and meaningful roles (<code>--color-bg</code>, <code>--color-text</code>, <code>--color-brand</code>). Components use only the role tokens, so switching a theme means redefining the roles.</p>
<pre><code>:root {
  color-scheme: light dark;              /* native form controls and scrollbars follow the theme */
  --color-bg: #ffffff;  --color-text: #0f172a;  --color-brand: #0a66c2;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { --color-bg: #0b1220; --color-text: #e2e8f0; --color-brand: #5aa9ff; }
}
:root[data-theme="dark"]  { --color-bg: #0b1220; --color-text: #e2e8f0; --color-brand: #5aa9ff; }
body { background: var(--color-bg); color: var(--color-text); }</code></pre>
      <ol>
        <li><b>Default:</b> follow the operating system with <code>prefers-color-scheme</code>.</li>
        <li><b>User choice:</b> a toggle sets <code>document.documentElement.dataset.theme = 'dark'</code> (or a <code>.dark</code> class) and saves to <code>localStorage</code>. Offer "System / Light / Dark".</li>
        <li><b>No flash:</b> run a tiny inline script in <code>&lt;head&gt;</code> that applies the saved theme <b>before</b> first paint; otherwise users see white, then dark.</li>
        <li><b>Why variables win:</b> changing the attribute updates every component in one style recalculation; no React re-render needed. (Putting theme in React context and re-rendering everything works but is slower.)</li>
        <li><b>Contrast:</b> check both themes (4.5:1 for body text). Do not just invert colours.</li>
      </ol>` },
    { h: 'Component libraries: what to expect', p: `
      <p>A UI kit gives you tested, accessible components: buttons, dialogs, selects, date pickers, tables. You trade some design freedom and bundle size for speed.</p>
      <table><tr><th>Library</th><th>Style</th><th>Notes</th></tr>
      <tr><td><b>MUI (Material UI)</b></td><td>Material Design, Emotion-based</td><td>Huge component set incl. DataGrid; deep theming; the most used. Import per component to keep bundles small.</td></tr>
      <tr><td><b>Fluent UI (React v9)</b></td><td>Microsoft Fluent design, Griffel (build-time atomic CSS)</td><td>Natural for apps in the Microsoft 365 / Teams / Azure world; accessible, token based.</td></tr>
      <tr><td><b>Ant Design</b></td><td>Enterprise "admin" look</td><td>Very complete (tables, forms, trees, charts via add-ons); popular for dashboards. Large.</td></tr>
      <tr><td><b>Chakra UI (v3)</b></td><td>Style props, token system</td><td>Friendly API, good accessibility; v3 is a rewrite built on Ark UI primitives.</td></tr>
      <tr><td><b>Mantine</b></td><td>Modern, CSS Modules based</td><td>100+ components and hooks (forms, notifications, dates); great developer experience.</td></tr>
      <tr><td><b>shadcn/ui + Radix</b></td><td>Tailwind classes, copied into your repo</td><td>Not an npm dependency: a CLI adds component source you own and edit. Built on accessible primitives (Radix UI, and also Base UI in newer options).</td></tr>
      <tr><td><b>Headless UI / Radix / React Aria</b></td><td>No styles (headless)</td><td>Behaviour + accessibility only (dialog, menu, combobox, tabs); you style with Tailwind or CSS.</td></tr></table>
      <p><b>How to choose:</b> look at the Catalog tab and the decision tree. Rules of thumb: internal admin app with tight deadline → MUI, Ant Design, Mantine or Fluent. Brand-heavy product with its own design → headless (shadcn/ui, Radix, React Aria) + your tokens. Microsoft ecosystem → Fluent UI. Whatever you pick: wrap it in your own thin components (<code>AppButton</code>), so a later change touches one folder.</p>
      <p class="note">Check Server Component support: libraries that rely on Emotion or on client-only context need <code>'use client'</code> wrappers or special providers in Next.js App Router. Check the current docs of your chosen library.</p>` },
    { h: 'Icons, images and fonts', p: `
      <ul>
        <li><b>Icons:</b> import <b>individual</b> SVG icons from a tree-shakable package (<code>lucide-react</code>, Heroicons, Fluent icons, Material icons). Importing the whole icon pack from a barrel can add hundreds of KB if tree-shaking fails. Decorative icons get <code>aria-hidden="true"</code>; icon-only buttons need an accessible name (<code>aria-label</code>).</li>
        <li><b>Inline SVG</b> can inherit colour with <code>fill="currentColor"</code>, so icons follow text colour and themes.</li>
        <li><b>Fonts:</b> self-host (<code>@fontsource/...</code> or framework font helpers), use <code>font-display: swap</code>, subset to the scripts you need (add Devanagari etc. only when required), prefer variable fonts. See the Performance chapter.</li>
        <li><b>Images:</b> give width/height (or <code>aspect-ratio</code>) to avoid layout shift, use <code>loading="lazy"</code> below the fold, modern formats (WebP/AVIF).</li>
      </ul>` },
    { h: 'Animation and motion', p: `
      <ul>
        <li><b>Start with CSS:</b> <code>transition</code> for state changes (hover, open/close), <code>@keyframes</code> for loops. Animate <code>transform</code> and <code>opacity</code>: the browser can do these on the GPU without re-layout. Avoid animating <code>width</code>, <code>height</code>, <code>top</code> on big lists.</li>
        <li><b>Motion</b> (the library formerly called Framer Motion; import from <code>motion/react</code>) handles what CSS cannot: exit animations (<code>AnimatePresence</code>), layout animations (<code>layout</code> prop), gestures and spring physics.</li>
        <li><b>Reduced motion:</b> respect <code>@media (prefers-reduced-motion: reduce)</code> by turning off or shortening big movements. This is an accessibility requirement for people with vestibular disorders.</li>
        <li>Keep durations short: 150–250 ms for UI feedback, up to about 400 ms for large movements.</li>
      </ul>
<pre><code>.panel { transition: transform .2s ease, opacity .2s ease; }
.panel[data-open="false"] { transform: translateY(8px); opacity: 0; }
@media (prefers-reduced-motion: reduce) { .panel { transition: none; } }

// Motion
import { motion, AnimatePresence } from 'motion/react';
&lt;AnimatePresence&gt;
  {open &amp;&amp; &lt;motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} /&gt;}
&lt;/AnimatePresence&gt;</code></pre>` },
    { h: 'Responsive design for phones first', p: `
      <p>Most users in India open your app on a mid-range Android phone on mobile data. Design for that first.</p>
      <ul>
        <li><b>Mobile-first CSS:</b> write the small-screen layout as the default, then add <code>@media (min-width: 768px)</code> (or Tailwind <code>md:</code>) for larger screens.</li>
        <li><b>Viewport meta:</b> <code>&lt;meta name="viewport" content="width=device-width, initial-scale=1"&gt;</code>. Without it phones render a zoomed-out desktop page.</li>
        <li><b>Fluid sizing:</b> <code>clamp(1rem, 2.5vw, 1.5rem)</code>, <code>%</code>, <code>fr</code> units, <code>grid-template-columns: repeat(auto-fill, minmax(220px, 1fr))</code> for card grids with no breakpoints.</li>
        <li><b>Container queries</b> (<code>@container</code>) let a component adapt to the space it has, not to the screen: better for reusable cards and widgets.</li>
        <li><b>Touch:</b> targets at least 44×44 px, spacing between them, no hover-only features; use <code>dvh</code> instead of <code>vh</code> for full-height screens so the mobile address bar does not hide content.</li>
        <li>Test with DevTools device mode <b>and</b> a real phone; throttle CPU and network.</li>
      </ul>` },
    { h: 'A practical recommendation', p: `
      <ol>
        <li><b>Always:</b> a global reset, tokens as CSS variables, <code>prefers-color-scheme</code> and <code>prefers-reduced-motion</code> support.</li>
        <li><b>Own design, new project:</b> Tailwind v4 + headless/shadcn components, or CSS Modules + Radix.</li>
        <li><b>Internal app, speed matters:</b> MUI, Mantine, Ant Design or Fluent UI; theme with tokens; wrap components.</li>
        <li><b>Server Components / Next.js:</b> prefer static CSS (Tailwind, CSS Modules, zero-runtime). Keep runtime CSS-in-JS in client components only.</li>
        <li><b>Do not mix five systems.</b> One styling approach per app, plus the UI kit\'s theme.</li>
      </ol>` },
  ],
  terms: [
    ['Cascade', 'The rules that decide which CSS declaration wins: importance, layers, specificity, then source order.'],
    ['Specificity', 'A score for how targeted a selector is. An id beats a class; a class beats an element; inline style beats all (without !important).'],
    ['CSS Modules', '<code>*.module.css</code> files whose class names are made unique per file at build time.'],
    ['Utility class', 'A class that does one small job (<code>p-4</code> = padding). Tailwind is built on this idea.'],
    ['Tailwind CSS v4', 'Utility-first CSS framework with CSS-first configuration (<code>@theme</code>) and a faster engine.'],
    ['CSS-in-JS', 'Writing component styles in JavaScript. Runtime (styled-components, Emotion) or zero-runtime (Vanilla Extract, Panda, StyleX).'],
    ['Design token', 'A named design value (colour, spacing, radius) used everywhere instead of hard-coded numbers.'],
    ['CSS custom property', 'A CSS variable declared as <code>--name: value</code> and used as <code>var(--name)</code>. Can change at runtime and cascades.'],
    ['Theme', 'A set of token values. Switching theme = redefining the tokens.'],
    ['prefers-color-scheme', 'Media query that tells whether the OS/browser is in light or dark mode.'],
    ['Headless component', 'A component with behaviour and accessibility but no styling (Radix, Headless UI, React Aria).'],
    ['shadcn/ui', 'A collection of components copied into your project through a CLI, styled with Tailwind, built on Radix primitives.'],
    ['Container query', 'A CSS rule that depends on the size of a parent container instead of the viewport.'],
    ['Mobile-first', 'Writing base styles for small screens and adding rules for larger screens with <code>min-width</code> queries.'],
    ['FOUC / theme flash', 'Flash of unstyled or wrongly themed content before styles/theme are applied.'],
    ['prefers-reduced-motion', 'Media query for users who asked the OS to reduce animation.'],
  ],
  links: [
    ['MDN: Cascade and specificity', 'https://developer.mozilla.org/docs/Web/CSS/CSS_cascade/Specificity'],
    ['Tailwind CSS docs', 'https://tailwindcss.com/docs'],
    ['Tailwind CSS v4 announcement', 'https://tailwindcss.com/blog/tailwindcss-v4'],
    ['shadcn/ui', 'https://ui.shadcn.com/'],
    ['Radix UI primitives', 'https://www.radix-ui.com/primitives'],
    ['MUI', 'https://mui.com/material-ui/'],
    ['Fluent UI React v9', 'https://react.fluentui.dev/'],
    ['Ant Design', 'https://ant.design/'],
    ['Chakra UI', 'https://chakra-ui.com/'],
    ['Mantine', 'https://mantine.dev/'],
    ['Headless UI', 'https://headlessui.com/'],
    ['Motion (animation)', 'https://motion.dev/'],
    ['React: styling with className and style', 'https://react.dev/learn#adding-styles'],
  ],
  related: ['jsx', 'components-props', 'performance', 'accessibility', 'server-components'],

  // ---------------------------------------------------------------- catalog
  catalog: {
    intro: 'A short field guide to the UI libraries you will meet. Use the filters; tap a card for details.',
    groupBy: 'cat',
    filters: ['cat', 'css'],
    filterLabels: { cat: 'Kind', css: 'Styling engine' },
    fields: [['purpose', 'What it is'], ['strengths', 'Strengths'], ['watch', 'Watch out for'], ['use', 'Pick it when']],
    note: 'Versions and features change quickly. Always check the official documentation and the changelog for React 19 and Server Component support.',
    items: [
      { name: 'MUI (Material UI)', short: 'Largest React kit, Material Design, DataGrid, deep theming', cat: 'Full kit', css: 'Emotion (runtime)',
        purpose: 'Component library implementing Material Design, with a theme object and the <code>sx</code> prop.',
        strengths: ['Huge set: forms, tables, date pickers, charts add-ons', 'Strong accessibility and documentation', 'Large community and templates'],
        watch: ['Material look unless you theme heavily', 'Bundle size if you import carelessly', 'Emotion runtime and Server Components need setup'],
        use: 'Internal tools, admin panels, products happy with a Material-like look.', link: 'https://mui.com/material-ui/' },
      { name: 'Fluent UI React v9', short: 'Microsoft Fluent design; Griffel atomic CSS', cat: 'Full kit', css: 'Griffel (build-time atomic CSS)',
        purpose: 'The component library used for Microsoft 365 and Teams style apps. Package <code>@fluentui/react-components</code>.',
        strengths: ['Fits Microsoft 365, Teams and Azure-adjacent apps', 'Accessible, token based theming (<code>FluentProvider</code>)', 'Good performance via atomic CSS'],
        watch: ['Distinct Microsoft look', 'Smaller community than MUI', 'v8 and v9 APIs differ: avoid old tutorials'],
        use: 'Apps embedded in Teams / SharePoint or aligned with Microsoft products.', link: 'https://react.fluentui.dev/' },
      { name: 'Ant Design', short: 'Enterprise admin look, very complete', cat: 'Full kit', css: 'CSS-in-JS (design tokens)',
        purpose: 'Enterprise-class UI language with rich tables, forms, trees, pickers.',
        strengths: ['Very complete for data-heavy back offices', 'Consistent look, i18n built in', 'Form and table components with many features'],
        watch: ['Large bundle', 'Distinct visual style', 'Check docs for the current major version and React 19 notes'],
        use: 'Back-office dashboards with many forms and tables.', link: 'https://ant.design/' },
      { name: 'Chakra UI v3', short: 'Style props and tokens on Ark UI primitives', cat: 'Full kit', css: 'Emotion-based style system',
        purpose: 'Composable components with a token-based theming system.',
        strengths: ['Friendly API and good defaults', 'Accessible primitives', 'Good for design systems'],
        watch: ['v3 was a major rewrite: v2 code needs migration', 'Runtime styling'],
        use: 'Teams that like style props and want fast, consistent UI.', link: 'https://chakra-ui.com/' },
      { name: 'Mantine', short: '100+ components and hooks, modern DX', cat: 'Full kit', css: 'CSS Modules',
        purpose: 'Full UI kit with form, dates, notifications, rich text and utility hooks.',
        strengths: ['Excellent developer experience', 'Static CSS (no runtime CSS-in-JS in recent versions)', 'Hooks library (<code>useDisclosure</code>, <code>useDebouncedValue</code>)'],
        watch: ['Needs PostCSS preset for its CSS functions', 'Own design language'],
        use: 'Product apps that want a complete, modern, themeable kit.', link: 'https://mantine.dev/' },
      { name: 'shadcn/ui', short: 'Copy components into your repo; Tailwind + Radix', cat: 'Copy-in components', css: 'Tailwind',
        purpose: 'A CLI (<code>npx shadcn@latest add button</code>) copies component source files into your project. You own and edit them.',
        strengths: ['Full control, no version lock-in', 'Accessible primitives under the hood', 'Easy to match your brand'],
        watch: ['You maintain the code and its updates', 'Requires Tailwind comfort', 'Many components means many files to keep consistent'],
        use: 'Custom-branded products using Tailwind.', see: 'styling', link: 'https://ui.shadcn.com/' },
      { name: 'Radix UI Primitives', short: 'Unstyled accessible building blocks', cat: 'Headless', css: 'None (you style)',
        purpose: 'Low-level components: Dialog, Dropdown Menu, Popover, Tabs, Tooltip, Select, with keyboard and ARIA handled.',
        strengths: ['Excellent accessibility', 'Composable parts', 'Works with any styling approach'],
        watch: ['You write all the CSS', 'Check animation and portal behaviour in your setup'],
        use: 'Building your own design system.', link: 'https://www.radix-ui.com/primitives' },
      { name: 'Headless UI', short: 'Tailwind Labs headless components', cat: 'Headless', css: 'None (works with Tailwind)',
        purpose: 'Unstyled, accessible components designed to be styled with Tailwind classes (menus, dialogs, listbox, combobox, tabs).',
        strengths: ['Simple API', 'Great Tailwind integration', 'Data attributes for states'],
        watch: ['Smaller set than Radix or React Aria'],
        use: 'Tailwind projects needing a few complex widgets.', link: 'https://headlessui.com/' },
      { name: 'React Aria Components', short: 'Adobe: accessibility-first headless set', cat: 'Headless', css: 'None (you style)',
        purpose: 'Unstyled components and hooks with excellent keyboard, screen reader and internationalisation support, including date and number fields.',
        strengths: ['Best-in-class accessibility and i18n', 'Rich widgets (date pickers, drag and drop)'],
        watch: ['More concepts to learn', 'You provide styles'],
        use: 'Products where accessibility and localisation are first-class requirements.', link: 'https://react-spectrum.adobe.com/react-aria/' },
      { name: 'Tailwind CSS v4', short: 'Utility-first CSS framework', cat: 'CSS approach', css: 'Static CSS',
        purpose: 'Not a component library: a vocabulary of utility classes plus a build step that emits only what you use.',
        strengths: ['Fast iteration, tiny CSS', 'Design tokens through <code>@theme</code>', 'Works with Server Components'],
        watch: ['Noisy markup: extract components', 'Dynamic class names must be complete strings'],
        use: 'Most new projects with their own design.', link: 'https://tailwindcss.com/docs' },
      { name: 'CSS Modules', short: 'Locally scoped plain CSS', cat: 'CSS approach', css: 'Static CSS',
        purpose: 'Plain CSS with automatic scoping by file.',
        strengths: ['Real CSS, no runtime', 'Built into Vite and Next.js', 'Easy to learn'],
        watch: ['You maintain naming and tokens yourself'],
        use: 'Teams who know CSS and want zero lock-in.', link: 'https://github.com/css-modules/css-modules' },
      { name: 'styled-components / Emotion', short: 'Runtime CSS-in-JS', cat: 'CSS approach', css: 'Runtime CSS-in-JS',
        purpose: 'Write CSS in template literals or objects attached to components.',
        strengths: ['Props-driven styles', 'Theming via context', 'Large existing codebases'],
        watch: ['Runtime cost', 'Client components only in RSC frameworks', 'Check maintenance status before a new project'],
        use: 'Existing apps and kits that already depend on them.', link: 'https://emotion.sh/docs/introduction' },
      { name: 'Vanilla Extract / Panda CSS / StyleX', short: 'Zero-runtime, typed styles', cat: 'CSS approach', css: 'Static CSS at build time',
        purpose: 'Author styles in TypeScript; the build extracts static CSS.',
        strengths: ['Type-safe tokens', 'No runtime', 'RSC friendly'],
        watch: ['Build plugin setup', 'Smaller communities than Tailwind'],
        use: 'Design-system teams that want typed styles without runtime cost.', link: 'https://vanilla-extract.style/' },
    ],
  },

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'theme', title: 'Theme switch with CSS variables', vb: [360, 450],
      labels: { sent: 'toggles', done: 'repaints', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'broken toggles' },
      desc: 'The user switches to dark mode. A tiny handler sets <code>data-theme</code> on <code>&lt;html&gt;</code>. Tokens (CSS variables) change once, and every component that uses them is restyled by the browser in one pass. No React re-render is needed.',
      normal: 'Normal day: each toggle repaints the whole app through tokens.',
      zones: [{ label: 'Browser', x: 8, y: 8, w: 344, h: 434, tone: 'net' }],
      nodes: [
        { id: 'tog', label: 'Toggle theme', sub: 'System / Light / Dark', icon: '🌗', x: 180, y: 48, kind: 'source', rate: 0.8,
          info: { what: 'A button or the OS setting changing.', how: ['Save the choice in <code>localStorage</code>', 'Default to <code>prefers-color-scheme</code>'] } },
        { id: 'handler', label: 'Handler', sub: 'set data-theme', icon: '🖱️', x: 180, y: 120, conc: 4, cap: 20,
          info: { what: 'One line: <code>document.documentElement.dataset.theme = "dark"</code>.', breaks: ['Applying the theme only after React hydrates causes a flash; add an inline script in <code>&lt;head&gt;</code>'] } },
        { id: 'html', label: 'html element', sub: 'data-theme attr', icon: '🏷️', x: 180, y: 192, conc: 6, cap: 30,
          info: { what: 'The attribute is the switch. CSS selectors like <code>:root[data-theme="dark"]</code> now match.' } },
        { id: 'vars', label: 'CSS variables', sub: 'tokens redefined', icon: '🎚️', x: 180, y: 264, fanout: true, conc: 6, cap: 30,
          info: { what: 'Role tokens (<code>--color-bg</code>, <code>--color-text</code>) get dark values. Everything that reads <code>var(--color-bg)</code> follows.', how: ['Two layers: palette and role tokens', '<code>color-scheme</code> also darkens native controls'] } },
        { id: 'own', label: 'Own CSS', sub: 'Modules / Tailwind', icon: '🧱', x: 65, y: 342, w: 96, conc: 6, cap: 30,
          info: { what: 'Your static CSS referencing variables: instant.' } },
        { id: 'kit', label: 'UI kit', sub: 'MUI / Fluent...', icon: '🧰', x: 180, y: 342, w: 96, conc: 3, cap: 12,
          info: { what: 'Kits have their own theme object. Some re-generate styles in JS when the theme changes; kits with CSS-variable modes are cheaper.', how: ['MUI: CSS theme variables mode', 'Fluent: <code>FluentProvider</code> with a theme', 'Mantine: <code>data-mantine-color-scheme</code>'], breaks: ['Two sources of truth: your tokens and the kit theme drifting apart'] } },
        { id: 'third', label: 'Charts/maps', sub: 'third-party', icon: '📈', x: 295, y: 342, w: 96, kind: 'ext', conc: 2, cap: 6,
          info: { what: 'Canvas and chart libraries often need colours passed explicitly or a re-render after the theme changes.', breaks: ['Chart stays light on a dark page'] } },
        { id: 'paint', label: 'Repaint', sub: 'style recalc + paint', icon: '🖼️', x: 180, y: 414, kind: 'store', conc: 10, cap: 40,
          info: { what: 'One style recalculation and paint. Check it in the DevTools Performance panel.' } },
      ],
      links: [
        { from: 'tog', to: 'handler' },
        { from: 'handler', to: 'html', label: 'attribute' },
        { from: 'html', to: 'vars' },
        { from: 'vars', to: 'own' }, { from: 'vars', to: 'kit' }, { from: 'vars', to: 'third' },
        { from: 'own', to: 'paint', bend: 18 }, { from: 'kit', to: 'paint' }, { from: 'third', to: 'paint', bend: -18 },
      ],
      scenarios: [
        { id: 'kitslow', label: 'Kit re-generates', slow: { kit: 0.15 }, desc: '<b>The UI kit rebuilds its styles in JavaScript</b> on each theme change. The kit path becomes the slowest: prefer CSS-variable theming modes.' },
        { id: 'broken', label: 'Handler crashed', down: ['handler'], desc: '<b>The handler is broken (a JavaScript error).</b> Toggles are lost, the page stays in the old theme. Keep this code tiny and test it.' },
        { id: 'many', label: 'Heavy page ×4', load: 4, desc: '<b>Many toggles / a very large page.</b> Variable-based themes stay cheap because there is a single recalculation.' },
      ],
    },
    {
      id: 'runtime', title: 'Static CSS vs runtime CSS-in-JS', vb: [360, 430],
      labels: { sent: 'renders', done: 'painted', waiting: 'waiting', retry: 'retries', dlq: 'janky frames', failed: 'dropped' },
      desc: 'Each React render of a styled component goes down two possible paths. With <b>static CSS</b> the class name is already in the stylesheet. With <b>runtime CSS-in-JS</b> the library serialises styles, hashes them and injects a <code>&lt;style&gt;</code> before the browser can paint. Both paths are shown so you can compare.',
      normal: 'Normal day: both paths keep up with a handful of components.',
      zones: [{ label: 'JavaScript', x: 8, y: 80, w: 344, h: 170, tone: 'net' }, { label: 'Browser engine', x: 8, y: 262, w: 344, h: 160, tone: 'ext' }],
      nodes: [
        { id: 'render', label: 'React render', sub: 'styled components', icon: '⚛️', x: 180, y: 42, kind: 'source', rate: 1.2, fanout: true,
          info: { what: 'Components render and need a class name. For this demo each render is copied to both strategies.' } },
        { id: 'static', label: 'Static CSS', sub: 'Modules / Tailwind', icon: '📄', x: 90, y: 128, conc: 8, cap: 40,
          info: { what: 'The class (<code>btn primary</code>) exists in a CSS file built earlier. React only sets <code>className</code>: a string.', how: ['CSS downloads in parallel with JS', 'Cacheable forever'] } },
        { id: 'runtime', label: 'CSS-in-JS', sub: 'serialise + hash', icon: '🧮', x: 270, y: 128, conc: 2, cap: 2.5, maxWait: 3,
          info: { what: 'Interpolates props, serialises the CSS string, computes a hash, checks a cache and inserts rules. Fast per call but it adds up on big lists.', how: ['Cost grows with the number of styled elements rendered', 'Dynamic props create many classes'], breaks: ['500 rows with dynamic props in one render can stall the main thread', 'Not usable in Server Components'] } },
        { id: 'inject', label: 'Inject style', sub: 'insertRule', icon: '💉', x: 270, y: 208, conc: 2, cap: 3,
          info: { what: 'New rules are added to a <code>&lt;style&gt;</code> tag. Each insertion invalidates style data and can force recalculation.' } },
        { id: 'recalc', label: 'Style recalc', sub: 'match selectors', icon: '🔍', x: 180, y: 300, conc: 6, cap: 12,
          info: { what: 'The browser matches selectors to elements and computes styles.' } },
        { id: 'paint', label: 'Paint', sub: 'frame on screen', icon: '🖼️', x: 180, y: 382, kind: 'store', conc: 10, cap: 40,
          info: { what: 'Layout and paint. Target: a frame under 16 ms.' } },
        { id: 'jank', label: 'Dropped frames', sub: 'janky scroll', icon: '🐢', x: 295, y: 382, w: 96, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Work that arrives faster than the main thread can process is delayed or dropped, which the user feels as stutter.' } },
      ],
      links: [
        { from: 'render', to: 'static', label: 'className' },
        { from: 'render', to: 'runtime', label: 'props' },
        { from: 'static', to: 'recalc' },
        { from: 'runtime', to: 'inject' },
        { from: 'inject', to: 'recalc' },
        { from: 'recalc', to: 'paint' },
        { from: 'render', to: 'jank', fail: true, label: 'overload', via: [[348, 42], [348, 382]] },
      ],
      scenarios: [
        { id: 'big', label: 'Long list ×5', load: 5, desc: '<b>A list of hundreds of styled rows.</b> The runtime path saturates and starts dropping work (red) while the static path stays smooth. Virtualise the list and prefer static CSS for repeated items.' },
        { id: 'slowdev', label: 'Slow phone', slow: { runtime: 0.4, recalc: 0.4 }, desc: '<b>A low-end phone is 3-4 times slower than your laptop.</b> The runtime work grows; static CSS only pays for style recalc.' },
        { id: 'calm', label: 'Small page', load: 0.5, desc: '<b>A small page.</b> Both paths are fine. Runtime CSS-in-JS is not "bad": its cost only matters at scale.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- flows
  flows: [
    {
      title: 'Switching to dark mode without a flash', diagram: 'theme',
      steps: [
        { t: 'Before first paint: apply saved theme', nodes: ['html'], d: '<p>An inline script in <code>&lt;head&gt;</code> reads <code>localStorage</code> (or the OS preference) and sets <code>data-theme</code> on <code>&lt;html&gt;</code> <b>before</b> the body renders. This removes the white flash.</p>', tip: 'Keep it five lines, no imports. It must run synchronously.' },
        { t: 'User taps the toggle', links: ['tog>handler'], d: '<p>The handler computes the next value (system, light or dark), writes it to <code>localStorage</code> and to the attribute.</p>' },
        { t: 'The attribute changes', links: ['handler>html'], d: '<p>Selectors such as <code>:root[data-theme="dark"]</code> start to match.</p>' },
        { t: 'Tokens take new values', links: ['html>vars'], d: '<p>Role tokens (<code>--color-bg</code> and friends) are redefined for dark. Any CSS that uses <code>var(--color-bg)</code> now computes a new value.</p>' },
        { t: 'Own CSS, UI kit and charts follow', links: ['vars>own', 'vars>kit', 'vars>third'], d: '<p>Your CSS updates by itself. A kit with CSS-variable mode updates too; others need their provider told. Canvas charts need a redraw with the new colours.</p>', warn: 'Test third-party widgets in both themes.' },
        { t: 'One recalculation, one paint', links: ['own>paint', 'kit>paint', 'third>paint'], d: '<p>The browser recomputes styles once and paints. React did not need to re-render.</p>' },
      ],
    },
    {
      title: 'Why runtime CSS-in-JS costs more', diagram: 'runtime',
      steps: [
        { t: 'Component renders', links: ['render>runtime'], d: '<p>A styled component receives props and calls the library to get a class name.</p>' },
        { t: 'Serialise and hash', nodes: ['runtime'], d: '<p>Template pieces and interpolations are joined into a CSS string, hashed, and looked up in a cache. Many distinct prop combinations mean many cache misses.</p>' },
        { t: 'Inject rules', links: ['runtime>inject'], d: '<p>New rules are inserted into a <code>&lt;style&gt;</code> element in the document head.</p>' },
        { t: 'Browser recalculates styles', links: ['inject>recalc'], d: '<p>Inserted rules invalidate style data. The more rules and elements, the more work.</p>' },
        { t: 'Static CSS path', links: ['render>static', 'static>recalc'], d: '<p>With Modules or Tailwind the CSS file is parsed once; React just sets a class string.</p>', tip: 'For values that change often (a progress bar), set one CSS variable via the <code>style</code> prop instead of generating new classes.' },
        { t: 'Paint', links: ['recalc>paint'], d: '<p>Layout and paint produce the frame. If JavaScript took too long earlier, the frame is late and users see jank.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Styling approaches compared. "Runtime cost" means extra JavaScript work in the browser to produce CSS.',
    cols: ['', 'Plain CSS / Modules', 'Tailwind v4', 'Runtime CSS-in-JS', 'Zero-runtime CSS-in-JS', 'Full UI kit (MUI, Mantine...)', 'shadcn/ui + Radix'],
    rows: [
      ['Learning curve', 'Low (if you know CSS)', 'Medium (vocabulary)', 'Medium', 'Medium–high', 'Low–medium', 'Medium'],
      ['Runtime cost', 'None', 'None', 'Yes', 'None', 'Depends (Emotion: yes; Mantine: no)', 'None'],
      ['Server Components', 'Yes', 'Yes', 'Client only', 'Yes', 'Varies; check docs', 'Mostly (Radix parts are client)'],
      ['Theming / dark mode', 'CSS variables', 'Variables + <code>dark:</code>', 'Theme object / context', 'Typed tokens', 'Theme provider', 'CSS variables (tokens)'],
      ['Speed to first screen', 'Slow–medium', 'Fast', 'Medium', 'Medium', 'Very fast', 'Fast'],
      ['Design freedom', 'Total', 'Total', 'Total', 'Total', 'Limited by the kit', 'Total (you own the code)'],
      ['Accessibility built-in', 'You do it', 'You do it', 'You do it', 'You do it', 'Yes', 'Yes (primitives)'],
      ['Bundle impact', 'Smallest', 'Small CSS', '+ library JS', 'Small', 'Medium–large', 'Small–medium'],
    ],
    best: [
      { name: 'Plain CSS / CSS Modules', when: 'Teams comfortable with CSS; long-lived apps that should have no styling lock-in.' },
      { name: 'Tailwind v4', when: 'New product with custom design, fast iteration, component-based codebase.' },
      { name: 'Runtime CSS-in-JS', when: 'You already use it, or a kit you chose depends on it. Avoid for new Server Component apps.' },
      { name: 'Zero-runtime CSS-in-JS', when: 'Design-system team that wants typed tokens and static CSS output.' },
      { name: 'Full UI kit', when: 'Internal tools and dashboards where speed and accessibility matter more than a unique look.' },
      { name: 'shadcn/ui + Radix', when: 'You want a custom brand, accessible behaviour and full control of the code.' },
    ],
  },
  decide: {
    title: 'How should I style my React app?', start: 'q1',
    nodes: {
      q1: { q: 'Do you have a designer and a custom brand look to implement?', a: [['Yes, custom design', 'q2'], ['No, speed matters more than a unique look', 'q4']] },
      q2: { q: 'Is your team comfortable with utility classes (Tailwind)?', a: [['Yes', 'q3'], ['No, we prefer writing CSS', 'rModules']] },
      q3: { q: 'Do you need complex accessible widgets (dialog, combobox, menu) out of the box?', a: [['Yes', 'rShadcn'], ['Only a few', 'rTw']] },
      q4: { q: 'Are you building for the Microsoft ecosystem (Teams, SharePoint, Microsoft 365)?', a: [['Yes', 'rFluent'], ['No', 'q5']] },
      q5: { q: 'Is it a data-heavy back office (many tables and forms)?', a: [['Yes', 'rAnt'], ['No, a product UI', 'rMantine']] },
      rModules: { r: 'CSS Modules + tokens as CSS variables (+ Radix for complex widgets)', why: 'Plain CSS, no runtime, scoped per component.' },
      rShadcn: { r: 'shadcn/ui (Radix + Tailwind v4)', why: 'Accessible primitives and styled components you own and edit.' },
      rTw: { r: 'Tailwind CSS v4 with your own small components', why: 'Fast and light; add Headless UI or Radix for the few complex widgets.' },
      rFluent: { r: 'Fluent UI React v9', why: 'Matches Microsoft product look and ships accessible components.' },
      rAnt: { r: 'Ant Design (or MUI with DataGrid)', why: 'Very complete tables, forms, filters for back offices.' },
      rMantine: { r: 'Mantine (or MUI / Chakra)', why: 'Complete, modern kit with hooks; theme it with your tokens.' },
    },
  },

  // ---------------------------------------------------------------- budget
  cost: {
    measure: { suffix: ' ms', per: ' styling cost on first load', unit: 'ms' },
    tipsTitle: 'Keeping styling light',
    note: 'Illustrative model with editable numbers: sizes are typical gzip ranges, not guarantees. Download time = KB × 8 ÷ Mbps. Parsing/executing JS is about 1.5 ms per KB gzip on a mid-range phone; parsing CSS is about 0.3 ms per KB. Check your real bundle with a bundle analyser.',
    intro: 'Estimate what each styling approach adds to the first load for a mid-range phone. Change the number of distinct UI components your app uses and the network speed.',
    inputs: [
      { id: 'comps', label: 'Distinct UI components used (button, dialog, ...)', min: 3, max: 80, val: 20, unit: '' },
      { id: 'mbps', label: 'Network speed', min: 0.5, max: 50, val: 4, log: true, unit: 'Mbps' },
    ],
    plans: [
      { name: 'Tailwind v4 (static CSS)', note: 'about 8 KB + 0.3 KB per component of CSS', items: [
        { label: 'Download CSS', unit: 'ms', price: 1, qty: v => (8 + 0.3 * v.comps) * 8 / v.mbps },
        { label: 'Parse CSS', unit: 'ms', price: 1, qty: v => (8 + 0.3 * v.comps) * 0.3 },
      ] },
      { name: 'CSS Modules (static CSS)', note: 'about 1 KB per component, no library', items: [
        { label: 'Download CSS', unit: 'ms', price: 1, qty: v => (1 * v.comps) * 8 / v.mbps },
        { label: 'Parse CSS', unit: 'ms', price: 1, qty: v => (1 * v.comps) * 0.3 },
      ] },
      { name: 'Runtime CSS-in-JS', note: 'about 12 KB library + 0.8 KB JS per component, styles built at runtime', items: [
        { label: 'Download JS', unit: 'ms', price: 1, qty: v => (12 + 0.8 * v.comps) * 8 / v.mbps },
        { label: 'Parse + run JS', unit: 'ms', price: 1, qty: v => (12 + 0.8 * v.comps) * 1.5 },
        { label: 'Serialise styles at first render', note: 'about 0.15 ms per component, and again per variant', unit: 'ms', price: 1, qty: v => v.comps * 0.15 * 3 },
      ] },
      { name: 'Full UI kit', note: 'about 60 KB base + 2.5 KB JS per component used (tree-shaken)', items: [
        { label: 'Download JS', unit: 'ms', price: 1, qty: v => (60 + 2.5 * v.comps) * 8 / v.mbps },
        { label: 'Parse + run JS', unit: 'ms', price: 1, qty: v => (60 + 2.5 * v.comps) * 1.5 },
      ] },
      { name: 'shadcn/ui + Radix', note: 'about 6 KB CSS + 3 KB JS per component (Radix + your copy)', items: [
        { label: 'Download CSS + JS', unit: 'ms', price: 1, qty: v => (6 + 3 * v.comps) * 8 / v.mbps },
        { label: 'Parse + run', unit: 'ms', price: 1, qty: v => (3 * v.comps) * 1.5 + 6 * 0.3 },
      ] },
    ],
    tips: [
      'Static CSS (Tailwind, Modules) costs the least on slow phones: CSS can be parsed in parallel and cached.',
      'A big UI kit is often worth it for the accessibility and time saved; just import per component and avoid pulling the whole icon set.',
      'Run a bundle analyser (<code>rollup-plugin-visualizer</code>, <code>@next/bundle-analyzer</code>) and look at what your kit contributes.',
      'Lazy-load heavy widgets (date pickers, rich text, charts) behind the routes that need them.',
      'Inline only the critical CSS if you use SSR; leave the rest cached.',
    ],
  },

  // ---------------------------------------------------------------- try it
  playground: [
    {
      title: 'Design tokens and a theme toggle',
      desc: 'Colours live in CSS variables on a wrapper. The buttons only change one attribute; React does not re-render the card. It follows the OS preference until you choose.',
      try: ['Toggle the theme and watch the render counter: it stays at 1.', 'Add a new token <code>--accent</code> and use it for the heading.', 'Add a "high contrast" theme.', 'Add <code>transition: background .2s</code> to make the switch smooth.'],
      code: `const { useState, useRef } = React;

const css = [
  '.app { --bg:#fff; --text:#0f172a; --brand:#0a66c2; --card:#f1f5f9; }',
  '.app[data-theme="dark"] { --bg:#0b1220; --text:#e2e8f0; --brand:#5aa9ff; --card:#1e293b; }',
  '.app { background:var(--bg); color:var(--text); padding:16px; border-radius:12px; }',
  '.card { background:var(--card); padding:12px; border-radius:8px; margin:12px 0; }',
  '.btn { background:var(--brand); color:#fff; border:0; padding:6px 12px; border-radius:6px; margin-right:6px; cursor:pointer; }',
].join('\\n');

function App() {
  const renders = useRef(0);
  renders.current += 1;
  const wrap = useRef(null);
  const setTheme = t => { wrap.current.dataset.theme = t; };
  return (
    <div>
      <style>{css}</style>
      <div className="app" ref={wrap} data-theme="light">
        <h3>Tokens in action</h3>
        <div className="card">This card only uses var(--card) and var(--text).</div>
        <button className="btn" onClick={() => setTheme('light')}>Light</button>
        <button className="btn" onClick={() => setTheme('dark')}>Dark</button>
      </div>
      <small>React renders of App: {renders.current}</small>
    </div>
  );
}`,
    },
    {
      title: 'A Button with variants (the pattern behind Tailwind CVA and UI kits)',
      desc: 'Variants and sizes map to class names; the component owns the mapping, callers just pass props. This is exactly what <code>class-variance-authority</code>, shadcn/ui and most kits do.',
      try: ['Add a <code>danger</code> variant.', 'Add a <code>loading</code> prop that shows "..." and disables the button.', 'Allow a <code>className</code> prop to be appended.', 'Make the focus ring visible with <code>:focus-visible</code> and test with the Tab key.'],
      code: `const css = [
  '.btn { font:inherit; border:2px solid transparent; border-radius:8px; cursor:pointer; }',
  '.btn:focus-visible { outline:3px solid #f59e0b; outline-offset:2px; }',
  '.btn:disabled { opacity:.5; cursor:not-allowed; }',
  '.primary { background:#0a66c2; color:#fff; }',
  '.outline { background:transparent; color:#0a66c2; border-color:#0a66c2; }',
  '.ghost { background:transparent; color:#0a66c2; }',
  '.sm { padding:4px 10px; font-size:13px; } .md { padding:8px 16px; } .lg { padding:12px 24px; font-size:18px; }',
].join('\\n');

function Button({ variant = 'primary', size = 'md', className = '', ...props }) {
  const cls = ['btn', variant, size, className].filter(Boolean).join(' ');
  return <button className={cls} {...props} />;
}

function App() {
  const [count, setCount] = React.useState(0);
  return (
    <div>
      <style>{css}</style>
      <p>Clicked: {count}</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <Button onClick={() => setCount(c => c + 1)}>Primary</Button>
        <Button variant="outline" onClick={() => setCount(c => c + 1)}>Outline</Button>
        <Button variant="ghost" size="sm" onClick={() => setCount(0)}>Reset</Button>
        <Button size="lg" disabled>Disabled</Button>
      </div>
    </div>
  );
}`,
    },
    {
      title: 'Responsive grid and a reduced-motion-safe transition',
      desc: 'The grid needs no media queries: <code>auto-fill</code> + <code>minmax</code> adapts to the width. The panel animates with a CSS transition that is switched off for people who prefer reduced motion. Resize the preview to see the grid change.',
      try: ['Resize the browser window or open the preview in a narrow width.', 'Change <code>220px</code> to <code>140px</code> and see more columns.', 'Enable "reduce motion" in your OS settings and notice the panel jumps without animation.', 'Add a hover lift with <code>transform: translateY(-2px)</code>.'],
      code: `const { useState } = React;

const css = [
  '.grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(110px,1fr)); gap:10px; }',
  '.tile { background:#e0f2fe; padding:14px; border-radius:10px; text-align:center; transition:transform .2s ease; }',
  '.tile:hover { transform:translateY(-3px); }',
  '.panel { overflow:hidden; max-height:0; opacity:0; transition:max-height .3s ease, opacity .3s ease; }',
  '.panel.open { max-height:120px; opacity:1; }',
  '@media (prefers-reduced-motion: reduce) { .panel, .tile { transition:none; } }',
].join('\\n');

function App() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <style>{css}</style>
      <button aria-expanded={open} aria-controls="more" onClick={() => setOpen(o => !o)}>
        {open ? 'Hide' : 'Show'} details
      </button>
      <div id="more" className={'panel' + (open ? ' open' : '')}>
        <p>Animations should be short and optional. This one uses max-height and opacity.</p>
      </div>
      <div className="grid" style={{ marginTop: 12 }}>
        {['One', 'Two', 'Three', 'Four', 'Five', 'Six'].map(n => <div className="tile" key={n}>{n}</div>)}
      </div>
    </div>
  );
}`,
    },
  ],

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Set up a Vite app with Tailwind CSS v4, design tokens, a no-flash dark mode toggle and one accessible dialog from a headless library.',
    arch: 'Vite + React + TypeScript, <code>tailwindcss</code> + <code>@tailwindcss/vite</code>, tokens in <code>@theme</code>, theme saved in <code>localStorage</code>, <code>@radix-ui/react-dialog</code> styled with utilities.',
    verify: [
      'Reload with the OS in dark mode: no white flash.',
      'Toggle themes: the choice survives a refresh.',
      'Tab through the dialog: focus is trapped, Esc closes, focus returns to the trigger.',
      'Run a Lighthouse accessibility check on both themes: contrast passes.',
    ],
    steps: [
      { t: 'Create the project and add Tailwind v4', d: 'v4 installs as a Vite plugin; no <code>tailwind.config.js</code> is needed.',
        shell: 'npm create vite@latest ui-demo -- --template react-ts\ncd ui-demo\nnpm install\nnpm install tailwindcss @tailwindcss/vite @radix-ui/react-dialog clsx tailwind-merge' },
      { t: 'Register the plugin and tokens', d: 'Plugin in Vite config; tokens in CSS using <code>@theme</code>; class-based dark variant tied to <code>data-theme</code>.',
        config: `// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({ plugins: [react(), tailwindcss()] });

/* src/index.css */
@import "tailwindcss";

@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));

@theme {
  --color-brand: #0a66c2;
  --color-surface: #ffffff;
  --color-ink: #0f172a;
}
:root[data-theme="dark"] {
  --color-brand: #5aa9ff;
  --color-surface: #0b1220;
  --color-ink: #e2e8f0;
}
body { background: var(--color-surface); color: var(--color-ink); }` },
      { t: 'Prevent the theme flash', d: 'Inline script in <code>index.html</code> before the module script.',
        code: `<!-- index.html, inside <head> -->
<script>
  (function () {
    try {
      var saved = localStorage.getItem('theme');           // 'light' | 'dark' | null (system)
      var dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    } catch (e) {}
  })();
</script>` },
      { t: 'A small component helper and a theme toggle', d: '<code>cn()</code> merges class lists and lets callers override Tailwind classes safely.',
        code: `// src/lib/cn.ts
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

// src/ThemeToggle.tsx
export function ThemeToggle() {
  const toggle = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch {}
  };
  return (
    <button onClick={toggle} className="rounded-lg border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800">
      Toggle theme
    </button>
  );
}` },
      { t: 'An accessible dialog with a headless primitive', d: 'Radix handles focus trap, Escape, scroll lock and ARIA. You provide the look.',
        code: `// src/ConfirmDialog.tsx
import * as Dialog from '@radix-ui/react-dialog';

export function ConfirmDialog({ onConfirm }: { onConfirm: () => void }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger className="rounded-lg bg-brand px-4 py-2 text-white">Delete item</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 w-[90vw] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl bg-surface p-5 shadow-xl">
          <Dialog.Title className="text-lg font-semibold">Delete this item?</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm opacity-80">This cannot be undone.</Dialog.Description>
          <div className="mt-4 flex justify-end gap-2">
            <Dialog.Close className="rounded-lg border px-3 py-1.5">Cancel</Dialog.Close>
            <Dialog.Close onClick={onConfirm} className="rounded-lg bg-red-600 px-3 py-1.5 text-white">Delete</Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}` },
      { t: 'Respect reduced motion and check contrast', d: 'Add a global guard and verify colours in both themes with DevTools.',
        config: `/* src/index.css (append) */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; scroll-behavior: auto !important; }
}
/* DevTools: Elements > Styles > click a colour swatch to see the contrast ratio (aim for 4.5:1 for normal text). */` },
    ],
  },

  pitfalls: [
    { t: 'My style does not apply', symptom: 'You change CSS but the element looks the same.', cause: 'A more specific selector, a later rule, an inline style, a typo in the class name, or the stylesheet is not imported.', fix: 'Open DevTools → Styles, look for crossed-out declarations and the winning rule; lower specificity or reorder instead of reaching for <code>!important</code>.' },
    { t: 'Dynamic Tailwind classes missing', symptom: '<code>className={"bg-" + color + "-500"}</code> shows no background in production.', cause: 'Tailwind scans source text; partial class names are not found.', fix: 'Use complete class names in a lookup object, or set a CSS variable for dynamic colours.' },
    { t: 'Theme flash on load', symptom: 'White page flashes before dark mode applies.', cause: 'Theme is applied after React hydrates.', fix: 'Inline script in <code>&lt;head&gt;</code> that sets the attribute before paint; use <code>color-scheme</code>.' },
    { t: 'Runtime CSS-in-JS in Server Components', symptom: 'Build error about <code>createContext</code>/hooks, or unstyled server-rendered HTML.', cause: 'Runtime styling libraries need client React APIs.', fix: 'Use <code>\'use client\'</code> wrappers and the library\'s SSR registry, or switch to static CSS.' },
    { t: 'Huge bundle from icons', symptom: 'Hundreds of KB of SVG in the bundle.', cause: 'Importing a whole icon set (<code>import * as Icons</code>) or dynamic icon names.', fix: 'Import single icons by name, check the bundle analyser, lazy-load rarely used icon sets.' },
    { t: 'Mixing multiple UI kits', symptom: 'Different fonts, radii and focus styles; duplicated JavaScript.', cause: 'Each library brings its own theme and CSS reset.', fix: 'Pick one kit, wrap components, drive colours from your tokens.' },
    { t: 'Animating layout properties', symptom: 'Janky transitions on phones.', cause: 'Animating <code>height</code>, <code>top</code>, <code>left</code> triggers layout every frame.', fix: 'Animate <code>transform</code> and <code>opacity</code>; use <code>grid-template-rows</code> tricks or Motion layout animations for height.' },
    { t: '100vh on mobile', symptom: 'Bottom buttons hidden behind the browser address bar.', cause: '<code>vh</code> ignores the dynamic mobile toolbar.', fix: 'Use <code>100dvh</code> (with a <code>100vh</code> fallback).' },
    { t: 'Low-contrast dark theme', symptom: 'Grey text unreadable, accessibility audit fails.', cause: 'Dark palette created by inverting or dimming colours.', fix: 'Design dark tokens separately and check contrast ratios (4.5:1).' },
  ],

  checklist: [
    'One styling approach chosen and documented; no ad-hoc mix of three systems.',
    'Design tokens are CSS variables with role names; components do not hard-code colours or spacing.',
    '<code>prefers-color-scheme</code> supported, theme choice saved, no flash on load, both themes pass contrast checks.',
    '<code>prefers-reduced-motion</code> honoured; animations use transform and opacity.',
    'Layout is mobile-first and tested on a real phone; touch targets at least 44 px.',
    'Focus styles are visible (<code>:focus-visible</code>), never removed without replacement.',
    'The UI kit (if any) is wrapped in your own components and imported per component.',
    'Icons are imported individually; fonts are self-hosted, subset and use <code>font-display: swap</code>.',
    'Bundle analyser reviewed: CSS and style-related JavaScript fit the performance budget.',
    'Server Component compatibility of the chosen styling approach has been verified.',
  ],
  quiz: [
    { q: 'Which selector has the highest specificity?', a: ['<code>.card .title</code>', '<code>#header</code>', '<code>p.intro</code>', '<code>:where(#header)</code>'], c: 1, why: 'An id counts more than any number of classes; <code>:where()</code> always contributes zero.' },
    { q: 'What do CSS Modules do?', a: ['Add runtime theming', 'Make class names unique per file at build time', 'Remove the need for CSS', 'Run only on the server'], c: 1, why: 'Class names are rewritten so styles cannot leak between components.' },
    { q: 'Why does <code>className={"bg-" + color}</code> break in Tailwind?', a: ['Tailwind forbids string operators', 'The scanner cannot see the full class name in the source', 'Colours cannot be dynamic', 'It only works in dev'], c: 1, why: 'Tailwind generates CSS only for class names it can find as complete strings.' },
    { q: 'What is the main drawback of runtime CSS-in-JS in modern apps?', a: ['It cannot do hover styles', 'Extra JavaScript work at runtime and no use in Server Components', 'It does not support variables', 'It needs Tailwind'], c: 1, why: 'Styles are generated while rendering on the client, adding cost and needing client-only React APIs.' },
    { q: 'What is the best way to implement dark mode?', a: ['Re-render the app from a context with new inline styles', 'Redefine CSS variables via an attribute or the media query', 'Reload the page with another stylesheet', 'Use <code>!important</code> everywhere'], c: 1, why: 'Tokens as CSS variables switch in a single style recalculation with no React re-render.' },
    { q: 'What does shadcn/ui do differently from MUI?', a: ['It has fewer features and is paid', 'It copies component source into your repo instead of being an installed package', 'It only works in Next.js', 'It uses Emotion'], c: 1, why: 'You own the files; updates are manual but customisation is unlimited.' },
    { q: 'Which properties are cheapest to animate?', a: ['<code>width</code> and <code>height</code>', '<code>top</code> and <code>left</code>', '<code>transform</code> and <code>opacity</code>', '<code>margin</code>'], c: 2, why: 'They can be composited on the GPU without recalculating layout.' },
    { q: 'What is a headless component library?', a: ['One without a server', 'One that provides behaviour and accessibility but no visual styles', 'One that only has hooks for data', 'One that renders on a canvas'], c: 1, why: 'Radix, Headless UI and React Aria give you accessible behaviour; you supply the CSS.' },
  ],
});
