BOOK.add({
  id: 'build-tooling', part: 18, order: 1, icon: '🛠️', minutes: 40,
  title: 'Build system & tooling',
  tagline: 'The application builder (esbuild), the Vite dev server, angular.json, environments vs runtime config, budgets, source maps, HMR, ESLint, Prettier, ng update, DevTools and AI tooling.',
  summary: 'Between your TypeScript + templates and the files a browser runs sits the <b>Angular build</b>: the Angular compiler turns templates into instructions, <b>esbuild</b> bundles, splits into hashed chunks and minifies, and a <b>Vite</b>-based dev server gives you fast rebuilds and hot module replacement. Knowing what each stage does tells you why a build is slow, why a bundle is big, and where configuration belongs.',
  analogy: 'The build is a print shop. The Angular compiler is the typesetter (templates become ready-to-print plates), esbuild is the press that prints and binds it into chapters (chunks), the content hash is the ISBN on each chapter, and budgets are the page limits the publisher enforces before the book ships. The dev server is a proofing desk that reprints only the page you changed.',
  points: [
    '<b>The default builder is <code>@angular/build:application</code></b> (esbuild + the Angular compiler). It builds the browser bundle, and optionally the server bundle and prerendered pages, in one step. The older webpack-based <code>browser</code> builder is the legacy path you meet in old workspaces.',
    '<b><code>ng serve</code> uses a Vite dev server</b> in front of the same esbuild build. It rebuilds incrementally, serves from memory and can hot-replace styles and templates (HMR) without a full reload.',
    '<b>Configuration lives in <code>angular.json</code></b>: <code>options</code> are the defaults, <code>configurations</code> (production, development, staging) override them. <code>production</code> is the default for <code>ng build</code>; <code>development</code> for <code>ng serve</code>.',
    '<b>Two ways to vary settings per environment:</b> build-time (<code>fileReplacements</code> / a defines file; one artifact per environment) or runtime (a <code>config.json</code> loaded at startup; one artifact for all). Runtime config is the modern default for "build once, deploy many".',
    '<b>Budgets</b> fail or warn the build when the initial bundle or a component style grows past a limit. They are the cheapest performance guard you can add.',
    '<b>Tooling is part of the framework:</b> <code>ng update</code> runs migrations (schematics) that rewrite your code, <code>angular-eslint</code> lints TS and templates, Prettier formats, Angular DevTools inspects components, signals and injectors at runtime.',
    '<b>Never ship secrets in the bundle.</b> Anything in <code>environment.ts</code> or <code>config.json</code> is public to every visitor.',
  ],
  read: [
    { h: 'The pipeline: from source to dist/', p: `
      <p>When you run <code>ng build</code>, the CLI reads <code>angular.json</code>, picks the builder for the <code>build</code> target and runs roughly these stages. Nothing here is magic; each stage has one job:</p>
      <ol>
        <li><b>Analyse &amp; type-check.</b> The TypeScript program is created from <code>tsconfig.app.json</code>. The Angular compiler (<b>ngtsc</b>) plugs into it and type-checks <i>templates</i> too (with <code>strictTemplates</code> it checks bindings, inputs and control flow like real code). Errors here are the "NG..." and "TS..." messages that stop a build.</li>
        <li><b>AOT compile.</b> Each <code>@Component</code> is compiled from decorator metadata + template into a static definition (<code>ɵcmp</code>) holding <b>template instructions</b> (<code>ɵɵelementStart</code>, <code>ɵɵtext</code>, <code>ɵɵadvance</code>, <code>ɵɵproperty</code> ...). This is why the browser needs no template compiler and why the output is small and tree-shakable (see <i>The compiler &amp; Ivy</i>).</li>
        <li><b>Bundle with esbuild.</b> esbuild follows imports from <code>main.ts</code>, resolves npm packages, <b>tree-shakes</b> unused exports, and creates <b>chunks</b>: one initial chunk set plus one chunk per dynamic <code>import()</code> (lazy routes, <code>@defer</code> blocks, <code>loadComponent</code>).</li>
        <li><b>Optimise.</b> Minify, mangle names, remove dead code, inline critical CSS and font files (<code>optimization</code> options), downlevel to your browserslist targets, and add <b>content hashes</b> to file names (<code>outputHashing: "all"</code> in production).</li>
        <li><b>Check budgets</b> against <code>angular.json</code> limits and print the size table.</li>
        <li><b>Emit.</b> Files go to <code>dist/&lt;project&gt;/browser</code>. With SSR there is also <code>dist/&lt;project&gt;/server</code>, and prerendered routes become static HTML files.</li>
      </ol>
<pre><code>dist/shop/browser/
  index.html                 (references hashed files; small)
  main-4F2A9C1B.js           (app code + framework: the initial bundle)
  chunk-7QX1D3LM.js          (shared code between lazy chunks)
  orders-routes-B8E0AA41.js  (a lazy route, loaded on navigation)
  styles-5P0RW2TT.css
  3rdpartylicenses.txt
  media/ (fonts, images)</code></pre>
      <p>Hash and chunk names are generated, so never hard-code them. The CLI prints an <b>initial</b> and a <b>lazy</b> table with raw and estimated transfer size; the "estimated transfer" is what matters on the network (gzip/brotli).</p>
      <p class="note">Exact file naming (for example the <code>chunk-</code> prefix) and the CSR file name when SSR is on can differ between Angular versions. Look at your own <code>dist</code> and do not depend on the names.</p>` },
    { h: 'Inside the application builder and the dev server', p: `
      <p>The <b>application builder</b> replaced the webpack-based <code>browser</code> builder as the default for new projects (it became the default in Angular 17 and is the standard path today). Why it is faster: esbuild is written in Go and works in parallel; the Angular compiler runs in a worker; results are cached in <code>.angular/cache</code>; and in watch mode only the changed files and their dependents are recompiled (incremental).</p>
      <table>
        <tr><th></th><th><code>application</code> (esbuild)</th><th>legacy <code>browser</code> (webpack)</th></tr>
        <tr><td>Speed</td><td>Much faster cold build and rebuild</td><td>Slower, more memory</td></tr>
        <tr><td>SSR / prerender</td><td>Built in (one builder builds browser + server)</td><td>Separate <code>server</code> builder and Universal setup</td></tr>
        <tr><td>Dev server</td><td>Vite (HMR for styles and templates)</td><td>webpack-dev-server</td></tr>
        <tr><td>Extension</td><td>Esbuild plugins (limited), define, loader options, <code>externalDependencies</code></td><td>Large webpack plugin ecosystem, custom webpack builders</td></tr>
        <tr><td>Status</td><td>Recommended default</td><td>Maintenance/legacy; migrate with <code>ng update</code></td></tr>
      </table>
      <p><b>The Vite dev server.</b> <code>ng serve</code> starts a Vite server that serves the bundles produced by the esbuild build, <i>from memory</i>. Vite adds: a WebSocket for live reload, <b>HMR</b> (module replacement), dependency <b>pre-bundling</b> of node_modules (so hundreds of tiny files from a package become one), a <b>proxy</b> (<code>proxyConfig</code>) to your backend, and SSR dev mode when the app has a server entry. What is replaced without a page reload: component <b>styles</b> (always, in practice) and, in recent versions, component <b>templates</b> too (state of the component is kept). Changing a component's TypeScript class falls back to a full reload.</p>
      <p><b>Dev vs production builds.</b> Development: no minification, no hashing, source maps on, <code>optimization: false</code>, fast. Production: everything optimised. Never measure performance on <code>ng serve</code>; always on a production build served as static files.</p>
<pre><code>ng build                          # production configuration (the default)
ng build --configuration development
ng build --stats-json             # writes stats.json for a bundle analyser
ng serve --port 4300 --open
ng serve --configuration staging</code></pre>` },
    { h: 'angular.json: targets, options and configurations', p: `
      <p><code>angular.json</code> describes <b>projects</b>; each project has <b>architect targets</b> (<code>build</code>, <code>serve</code>, <code>test</code>, <code>lint</code> ...). A target has a <code>builder</code>, shared <code>options</code> and named <code>configurations</code> that override options. <code>defaultConfiguration</code> says which one applies if you do not pass <code>--configuration</code>.</p>
<pre><code>{
  "projects": { "shop": {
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
              { "type": "initial", "maximumWarning": "500kB", "maximumError": "1MB" },
              { "type": "anyComponentStyle", "maximumWarning": "4kB", "maximumError": "8kB" }
            ],
            "outputHashing": "all"
          },
          "staging": { "optimization": true, "sourceMap": true,
            "fileReplacements": [{ "replace": "src/environments/environment.ts",
                                   "with": "src/environments/environment.staging.ts" }] },
          "development": { "optimization": false, "extractLicenses": false, "sourceMap": true }
        },
        "defaultConfiguration": "production"
      },
      "serve": {
        "builder": "@angular/build:dev-server",
        "configurations": {
          "production":  { "buildTarget": "shop:build:production" },
          "development": { "buildTarget": "shop:build:development" } },
        "defaultConfiguration": "development"
      }
    } } }
}</code></pre>
      <ul>
        <li><b>Builder ids</b> moved from <code>@angular-devkit/build-angular:*</code> to <code>@angular/build:*</code> in recent versions; <code>ng update</code> migrates them. Both spellings exist in real projects.</li>
        <li><b>Key build options:</b> <code>browser</code> (entry), <code>server</code> + <code>ssr</code> (SSR entry), <code>prerender</code>, <code>outputMode</code> (static vs server output when SSR is on), <code>polyfills</code>, <code>optimization</code>, <code>sourceMap</code>, <code>outputHashing</code>, <code>baseHref</code>, <code>deployUrl</code>, <code>subresourceIntegrity</code>, <code>statsJson</code>, <code>externalDependencies</code>.</li>
        <li><b>Targets are open-ended:</b> you can add <code>"build": { "configurations": { "qa": {...} } }</code> and call <code>ng build -c qa</code>. In Nx or large repos, targets are also described in <code>project.json</code>.</li>
      </ul>` },
    { h: 'Environments: build-time replacement vs runtime config', p: `
      <p>Every app needs values that differ per environment: the API base URL, a feature-flag service key, the telemetry connection string. Angular offers two shapes, and your choice affects your whole pipeline.</p>
      <p><b>Approach 1: build-time (<code>fileReplacements</code>).</b> You keep <code>environment.ts</code> and <code>environment.staging.ts</code>; the build swaps one for the other. New projects do not create the folder by default any more; generate it with <code>ng generate environments</code>.</p>
<pre><code>// src/environments/environment.ts
export const environment = { production: false, apiUrl: 'http://localhost:3000' };

// anywhere
import { environment } from '../environments/environment';
this.http.get(environment.apiUrl + '/bookings');</code></pre>
      <p>Cheap and type-safe, but it produces a <b>different artifact per environment</b>: what you tested in staging is not the bundle that runs in production. That breaks "build once, promote the same artifact".</p>
      <p><b>Approach 2: runtime config.</b> Ship one bundle plus <code>/config.json</code> (not hashed, <code>no-store</code>). The app loads it <i>before</i> it renders, using <code>provideAppInitializer</code>, and exposes it as an injectable. The deployment step (or the container entrypoint) writes the right <code>config.json</code> for each environment.</p>
<pre><code>// app.config.ts
export const APP_CONFIG = new InjectionToken&lt;AppConfig&gt;('APP_CONFIG');
let loaded: AppConfig;

export const appConfig: ApplicationConfig = {
  providers: [
    provideAppInitializer(async () => {
      loaded = await fetch('/config.json', { cache: 'no-store' }).then(r =&gt; r.json());
    }),
    { provide: APP_CONFIG, useFactory: () =&gt; loaded },
  ],
};</code></pre>
      <p>The app does not render until the initializer promise resolves (see the live playground). Keep <code>config.json</code> tiny, validate it, and have safe defaults or an explicit error screen if it fails to load.</p>
      <p><b>Other options:</b> inline a <code>&lt;script&gt;window.__CONFIG__ = ...&lt;/script&gt;</code> in <code>index.html</code> written at deploy time (no extra request, but the HTML is then environment-specific); with SSR, read <code>process.env</code> on the server and transfer the values to the client with <code>TransferState</code>; or use the builder's <code>define</code> option for compile-time constants. <b>All of these are public.</b> A secret belongs in a backend, never in the bundle.</p>` },
    { h: 'Budgets, bundle analysis and what makes bundles big', p: `
      <p>A <b>budget</b> is a size rule checked at the end of the build. <code>type: "initial"</code> measures the JavaScript and CSS needed for first load; <code>anyComponentStyle</code> catches giant component CSS; <code>bundle</code>, <code>allScript</code>, <code>any</code> and <code>anyScript</code> target other sets. A warning prints; an error fails <code>ng build</code> and therefore your CI. The defaults generated by the CLI (about 500 kB warning, 1 MB error for initial) are a starting point; tighten them as you measure.</p>
      <p><b>Find what is inside:</b> run <code>ng build --stats-json</code> and open <code>dist/.../stats.json</code> in an esbuild-compatible analyser (for example the esbuild bundle analyzer web tool, or <code>source-map-explorer</code> on the source maps). Typical culprits and the usual cure:</p>
      <table>
        <tr><th>Finding</th><th>Cure</th></tr>
        <tr><td>One huge chart/editor/PDF library in the initial chunk</td><td>Load it lazily: <code>@defer</code>, <code>loadComponent</code>, or a dynamic <code>import()</code> inside the feature</td></tr>
        <tr><td>Whole icon set or <code>moment</code>/<code>lodash</code> imported</td><td>Import single functions/icons; use <code>date-fns</code> or native <code>Intl</code></td></tr>
        <tr><td>Every route in <code>app.routes.ts</code> imports its component directly</td><td>Use <code>loadComponent</code> / <code>loadChildren</code> so each page is its own chunk</td></tr>
        <tr><td>Large global CSS (a whole UI kit theme)</td><td>Include only used component styles; split critical CSS</td></tr>
        <tr><td>Duplicate versions of a package</td><td><code>npm dedupe</code>, align versions, check peer dependencies</td></tr>
        <tr><td>RxJS operators imported from the wrong path (old code)</td><td>Import from <code>'rxjs'</code> and <code>'rxjs/operators'</code>; modern RxJS tree-shakes well</td></tr>
      </table>
      <p>Treat the budget table in the Budget tab as a calculator for the user-visible cost of a size increase.</p>` },
    { h: 'Source maps, HMR and debugging', p: `
      <p><b>Source maps</b> connect minified code to your TypeScript. In <code>angular.json</code> <code>sourceMap</code> can be <code>true</code>, <code>false</code> or an object: <code>{ "scripts": true, "styles": true, "hidden": true, "vendor": false }</code>. <b>Hidden</b> maps are generated but not referenced from the bundle: upload them to your error tracker (so stack traces are readable) and do not publish them on the web server if you do not want your code readable by everyone. In development they are on by default, which is why you can set breakpoints in <code>.ts</code> files in the browser.</p>
      <p><b>HMR.</b> Styles hot-replace in place. Template HMR (recent versions) swaps the compiled template of a component and re-renders it while keeping the component instance and its signals, so you keep the state you were testing. It works only in the dev server. If the dev server prints that an update needs a reload (for example after you change decorator metadata or providers) it reloads; that is expected, not a bug. You can turn it off with <code>ng serve --no-hmr</code> when debugging a strange state problem.</p>
      <p><b>Angular DevTools</b> (a Chrome/Edge extension) adds an "Angular" tab: the <b>component tree</b> with inputs/outputs/state, a <b>profiler</b> that records change detection runs and how long each component took, and an <b>injector tree</b> showing which providers exist at each level. Recent versions also visualise signal dependencies; check the extension's notes. It works on development builds; production builds hide much of that information.</p>
      <p><b>Console helpers in dev mode:</b> <code>ng.getComponent($0)</code>, <code>ng.getOwningComponent</code>, <code>ng.getInjector($0)</code>, <code>ng.applyChanges(cmp)</code> are available on <code>window.ng</code> for the selected DOM element (<code>$0</code>) in a dev build. They are debugging helpers, not API for your code.</p>` },
    { h: 'Lint, format, schematics and ng update', p: `
      <p><b>ESLint with angular-eslint.</b> TSLint is gone. Add the official rules with <code>ng add angular-eslint</code>; it creates an <code>eslint.config.js</code> (flat config) and a <code>lint</code> target. The package lints both TypeScript and <b>templates</b> (accessibility rules like <code>template/alt-text</code>, <code>template/click-events-have-key-events</code>, and <code>template/prefer-control-flow</code>, <code>template/prefer-ngsrc</code>), and component rules such as <code>prefer-standalone</code>, <code>prefer-on-push-component-change-detection</code>, <code>prefer-inject</code>, <code>no-empty-lifecycle-method</code>. Rule names and which ones are in the recommended set change between releases; read the generated config.</p>
<pre><code>// eslint.config.js (shape)
const eslint = require('@eslint/js');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = tseslint.config(
  { files: ['**/*.ts'],
    extends: [eslint.configs.recommended, ...tseslint.configs.recommended,
              ...angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'app', style: 'camelCase' }],
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'app', style: 'kebab-case' }],
    } },
  { files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility] },
);</code></pre>
      <p><b>Prettier</b> formats; ESLint finds problems. Keep formatting out of ESLint (do not use lint rules for whitespace), run <code>prettier --check .</code> in CI and format on save locally. Add a <code>.prettierrc</code> with <code>singleQuote</code> and let the Angular parser format templates. Use a pre-commit hook (lint-staged) to keep diffs clean.</p>
      <p><b>Schematics</b> are code generators that modify your workspace: <code>ng generate component</code>, <code>ng add</code> (install a package and run its setup), and <b>migrations</b>. <code>ng update</code> upgrades packages <i>and</i> runs migration schematics that rewrite your source (for example the control-flow migration, standalone migration, <code>inject()</code> migration, signal inputs/queries/outputs migrations). The safe routine:</p>
<pre><code>git switch -c chore/angular-upgrade        # clean working tree first
ng update                                  # lists what can be updated
ng update @angular/core @angular/cli       # one major version at a time
# optional, separate commits:
ng generate @angular/core:control-flow
ng generate @angular/core:inject
ng generate @angular/core:signal-input-migration
ng generate @angular/core:standalone</code></pre>
      <p>Use the interactive guide at <b>angular.dev/update-guide</b> to see the steps between your version and the target; upgrade <b>one major at a time</b>, run tests, commit, repeat. Exact migration names change between versions; run <code>ng generate @angular/core: --help</code> in your project to list what exists.</p>` },
    { h: 'Testing target, CI cache and AI-assisted tooling', p: `
      <p><b>Unit tests.</b> New projects use Vitest through the <code>@angular/build:unit-test</code> builder in recent versions (earlier: Karma + Jasmine; Jest is a popular community choice). <code>ng test</code> runs it. See the testing chapters.</p>
      <p><b>CI speed.</b> Cache <code>node_modules</code> (via the package manager cache) and <code>.angular/cache</code> between runs; run <code>npm ci</code>, not <code>npm install</code>. The CLI cache is on by default locally; in CI you opt in by restoring the folder. Run lint, unit tests and build in parallel jobs if the time matters.</p>
      <p><b>AI tooling (hedged, fast-moving).</b> The Angular team publishes context for coding assistants: an <code>llms.txt</code> index on angular.dev, and the CLI has had an experimental <b>MCP server</b> (<code>ng mcp</code>) that exposes tools such as searching the docs, listing workspace projects and best practices to MCP-capable editors. You register it in your editor's MCP configuration. Treat it as experimental: commands and tool names can change, and generated code still needs review. A repository-level instruction file (for example <code>AGENTS.md</code> or your editor's rules file) that states "standalone components, signals, <code>inject()</code>, new control flow, OnPush/zoneless" improves assistant output a lot, because models are trained on years of NgModule-era code.</p>
      <p><b>Other useful CLI commands:</b> <code>ng generate component orders/list --skip-tests</code>, <code>ng add @angular/ssr</code>, <code>ng add @angular/pwa</code>, <code>ng analytics disable</code>, <code>ng cache clean</code>, <code>ng doc ...</code> (opens docs), <code>ng version</code>, <code>ng extract-i18n</code>.</p>` },
  ],
  terms: [
    ['Application builder', 'The <code>@angular/build:application</code> builder: Angular compiler + esbuild, builds browser, server and prerendered output together. The default for new projects.'],
    ['esbuild', 'A very fast bundler written in Go that the application builder uses for bundling, tree shaking, minification and code splitting.'],
    ['Vite dev server', 'The server behind <code>ng serve</code>: serves the build from memory, pre-bundles dependencies, proxies to your API and supports HMR.'],
    ['HMR', 'Hot module replacement: swapping changed styles or templates in the running page without a full reload, keeping state.'],
    ['ngtsc', 'The Angular compiler that runs on top of the TypeScript compiler: type-checks templates and produces the AOT definitions (<code>ɵcmp</code>, <code>ɵfac</code>).'],
    ['AOT', 'Ahead-of-time compilation: templates are compiled during the build instead of in the browser. The default.'],
    ['Chunk', 'A JavaScript file produced by code splitting. Lazy routes and <code>@defer</code> blocks become their own chunks.'],
    ['Content hash', 'A fingerprint of file content put in the file name, for cache busting: <code>main-4F2A9C1B.js</code>.'],
    ['Tree shaking', 'Removing exports that no code imports. Works best with ES modules and side-effect-free packages.'],
    ['Budget', 'A size limit in <code>angular.json</code> (initial bundle, component styles ...) that warns or fails the build.'],
    ['Configuration', 'A named set of option overrides on a target (<code>production</code>, <code>development</code>, <code>staging</code>).'],
    ['fileReplacements', 'Build-time swap of one source file for another per configuration, classically used for <code>environment.ts</code>.'],
    ['Runtime config', 'Settings fetched as <code>config.json</code> at startup instead of baked into the bundle, so one build serves many environments.'],
    ['Schematic', 'A code generator or migration run by the CLI (<code>ng generate</code>, <code>ng add</code>, <code>ng update</code>).'],
    ['Source map', 'A file mapping minified code back to original TypeScript for debugging. "Hidden" maps are generated but not linked from the bundle.'],
    ['angular-eslint', 'The official ESLint plugin and config for Angular TypeScript and template linting.'],
    ['Angular DevTools', 'Browser extension showing the component tree, profiler and injector tree of a running dev build.'],
  ],
  links: [
    ['Angular CLI build', 'https://angular.dev/tools/cli/build'],
    ['Angular CLI: angular.json workspace configuration', 'https://angular.dev/reference/configs/workspace-config'],
    ['Build environments', 'https://angular.dev/tools/cli/environments'],
    ['Dev server and HMR', 'https://angular.dev/tools/cli/serve'],
    ['Update guide', 'https://angular.dev/update-guide'],
    ['Schematics', 'https://angular.dev/tools/cli/schematics'],
    ['angular-eslint on GitHub', 'https://github.com/angular-eslint/angular-eslint'],
    ['Angular DevTools', 'https://angular.dev/tools/devtools'],
    ['Angular and AI (llms.txt, MCP)', 'https://angular.dev/ai'],
    ['esbuild documentation', 'https://esbuild.github.io/'],
  ],

  arch: [
    {
      id: 'build', title: 'ng build and ng serve, stage by stage', vb: [360, 520],
      desc: 'Left column: a CI run of <code>ng build</code> flowing through compile, bundle, split and budget checks into <code>dist/</code>. Right column: a file save in <code>ng serve</code> going through the Vite dev server to the browser. Failures end in the red "Build failed" box. Tap a box to read what the stage does.',
      normal: 'Normal day: builds pass every stage and reach dist/; saves hot-replace in the browser.',
      zones: [{ label: 'ng build (application builder)', x: 8, y: 80, w: 150, h: 372, tone: 'net' }],
      nodes: [
        { id: 'ci', label: 'CI: ng build', sub: 'every push', icon: '🏗️', x: 90, y: 40, kind: 'source', rate: 1,
          info: { what: 'A pipeline run that executes <code>ng build</code> for production.', how: ['Starts from a clean checkout and <code>npm ci</code>', 'Restores <code>.angular/cache</code> if you cached it'] } },
        { id: 'ngc', label: 'Angular compiler', sub: 'ngtsc + templates', icon: '🧩', x: 90, y: 120, w: 112, conc: 2, cap: 1.6,
          info: { what: 'Type-checks TypeScript and templates and compiles components to template instructions (AOT).', how: ['<code>strictTemplates</code> checks bindings', 'Emits <code>ɵcmp</code> and <code>ɵfac</code> static definitions'], cost: 'Usually the slowest stage on large apps; incremental in watch mode.', breaks: ['Template type error: NG8002 / NG9 codes', 'Missing import in a standalone component: NG8001'], see: 'compiler-ivy' } },
        { id: 'esb', label: 'esbuild', sub: 'bundle + shake', icon: '⚡', x: 90, y: 200, w: 112, conc: 3, cap: 2.5,
          info: { what: 'Follows imports, tree-shakes, bundles, splits on every dynamic <code>import()</code> and minifies.', how: ['Runs in parallel native code', 'Honours <code>browserslist</code> targets'] } },
        { id: 'chunk', label: 'Chunks + hash', sub: 'initial + lazy', icon: '📦', x: 90, y: 280, w: 112, conc: 4, cap: 4,
          info: { what: 'Names each output file with a hash of its content and writes the initial and lazy chunk lists.', how: ['<code>outputHashing: "all"</code> in production', 'Lazy chunks load on route activation or when a <code>@defer</code> trigger fires'] } },
        { id: 'bud', label: 'Budget check', sub: 'size limits', icon: '⚖️', x: 90, y: 360, w: 112, conc: 4, cap: 5,
          info: { what: 'Compares initial bundle and component style sizes with <code>budgets</code>.', how: ['Warning: prints, build passes', 'Error: build fails, CI is red'], breaks: ['A new library lands in the initial bundle and blows the budget'] } },
        { id: 'dist', label: 'dist/browser', sub: 'static files', icon: '📁', x: 90, y: 440, w: 112, kind: 'store', conc: 6, cap: 8,
          info: { what: 'The deployable output: <code>index.html</code>, hashed JS and CSS, media.', how: ['Upload this folder to a CDN or bake it into an nginx image'] }, },
        { id: 'save', label: 'File save', sub: 'ng serve', icon: '💾', x: 270, y: 40, kind: 'source', rate: 0.8,
          info: { what: 'You edit a component and save.' } },
        { id: 'vite', label: 'Vite server', sub: 'in-memory build', icon: '🔥', x: 270, y: 120, w: 100, conc: 2, cap: 2,
          info: { what: 'Rebuilds only the changed files (incremental esbuild + Angular compiler) and serves them from memory.', how: ['Pre-bundles node_modules once', 'Pushes an update over a WebSocket'] } },
        { id: 'hmr', label: 'Browser HMR', sub: 'styles / templates', icon: '🌐', x: 270, y: 200, w: 100, kind: 'store', conc: 6, cap: 8,
          info: { what: 'The page swaps the changed style or template and keeps component state. A TypeScript change may trigger a full reload instead.' } },
        { id: 'err', label: 'Build failed', sub: 'red CI / overlay', icon: '⛔', x: 270, y: 330, w: 100, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'Compile error, bundler error or budget error. CI stops here and nothing is deployed; in <code>ng serve</code> an error overlay appears.' } },
      ],
      links: [
        { from: 'ci', to: 'ngc' },
        { from: 'ngc', to: 'esb', label: 'JS' },
        { from: 'esb', to: 'chunk' },
        { from: 'chunk', to: 'bud' },
        { from: 'bud', to: 'dist', label: 'pass' },
        { from: 'ngc', to: 'err', fail: true, label: 'type error', via: [[200, 120], [200, 330]] },
        { from: 'bud', to: 'err', fail: true, label: 'budget', via: [[200, 360], [200, 340]] },
        { from: 'save', to: 'vite' },
        { from: 'vite', to: 'hmr', label: 'update' },
      ],
      scenarios: [
        { id: 'typeerr', label: 'Template error', down: ['ngc'], desc: '<b>The Angular compiler reports an error</b> (for example an unknown component in a template). Every build fails in the first stage and ends in <b>Build failed</b>: that is by design, a template mistake never reaches production.' },
        { id: 'budget', label: 'Budget exceeded', down: ['bud'], desc: '<b>The initial bundle is above its error budget.</b> Compile, bundle and split all succeed, but the check fails the build. Fix by lazy-loading the heavy library, not by raising the limit.' },
        { id: 'big', label: 'Huge app, x4 pushes', load: 4, slow: { esb: 0.4 }, desc: '<b>A large workspace and four times more pushes.</b> The compiler and bundler are the bottleneck: work waits. Remedies: cache <code>.angular/cache</code>, cancel superseded runs, split the app into libraries, enable parallel jobs.' },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens during ng build', diagram: 'build',
      steps: [
        { t: 'The CLI reads angular.json', nodes: ['ci'], d: '<p>It finds the <code>build</code> target, the builder (<code>@angular/build:application</code>) and merges <code>options</code> with the chosen configuration (<code>production</code> by default). Unknown option names are rejected immediately.</p>' },
        { t: 'Type-check and AOT compile', links: ['ci>ngc'], d: '<p>TypeScript builds its program; ngtsc checks every template against its class (inputs, outputs, signals, control flow, pipes) and writes static component definitions. The result is plain JavaScript with template <b>instructions</b>, not HTML strings.</p>', warn: 'Turn on <code>strictTemplates</code> in <code>tsconfig.json</code> (<code>angularCompilerOptions</code>). It finds bugs that would otherwise show up as blank bindings.' },
        { t: 'Bundle and tree-shake', links: ['ngc>esb'], d: '<p>esbuild walks imports from <code>main.ts</code>. Anything not reachable is dropped. Each <code>import()</code> (router <code>loadComponent</code>, <code>@defer</code>) becomes a split point.</p>' },
        { t: 'Hash, minify, split', links: ['esb>chunk'], d: '<p>Output files get content hashes, code is minified and licenses are extracted. Shared modules used by several lazy chunks move to a common chunk so they are downloaded once.</p>' },
        { t: 'Budgets decide pass or fail', links: ['chunk>bud'], d: '<p>Sizes are summed per budget rule. A warning prints a yellow line; an error stops the build with a non-zero exit code, which turns your CI job red.</p>', tip: 'Add a budget for <code>anyComponentStyle</code> too; one pasted theme file can add 100 kB of CSS.' },
        { t: 'dist/ is written', links: ['bud>dist'], d: '<p>The browser folder is a self-contained static site. Upload it as-is, with the cache headers from the Deploying chapter. If SSR is enabled the same build also emits the server bundle.</p>' },
        { t: 'Or it fails early', links: ['ngc>err'], d: '<p>A compile error stops the run before bundling, saving CI minutes. The message includes an <code>NG</code> or <code>TS</code> code, the file and line; the Errors reference chapter explains common ones.</p>' },
      ],
    },
    {
      title: 'A save in ng serve', diagram: 'build',
      steps: [
        { t: 'You save a file', links: ['save>vite'], d: '<p>A file watcher notices the change. Only that file and the modules that import it need work.</p>' },
        { t: 'Incremental rebuild', nodes: ['vite'], d: '<p>The Angular compiler recompiles the changed component, esbuild re-bundles the affected output and the Vite server updates its in-memory files. No disk writes, so it is quick.</p>' },
        { t: 'The browser is told', links: ['vite>hmr'], d: '<p>Over a WebSocket the browser receives an update message. For a style or (in recent versions) a template change it fetches the new module and applies it in place; your component state and scroll position stay.</p>', tip: 'If an edit forces a full reload, look at what you changed: providers, decorator metadata or the class shape usually cannot hot-swap.' },
      ],
    },
  ],

  playground: [
    {
      title: 'Budget gate: sizes in, pass or fail out',
      desc: 'A tiny model of <code>angular.json</code> budgets. Edit the chunk sizes and the limits: the build status is a <code>computed</code> over the signals, exactly like the CLI sums the initial chunks and compares them with <code>maximumWarning</code> and <code>maximumError</code>.',
      try: ['Raise "charts" to 400: the build turns to a warning, then an error.', 'Mark charts as lazy (the lazy checkbox): the initial total drops and the build passes.', 'Change the limits to 300 and 600 kB.', 'Add a fifth chunk to the list.'],
      code: `import { Component, signal, computed } from '@angular/core';

type Chunk = { name: string; kb: number; lazy: boolean };

@Component({
  selector: 'app-root',
  template: \`
    <h3>Initial bundle budget</h3>
    @for (c of chunks(); track c.name) {
      <div>
        <b>{{ c.name }}</b>
        <input type="number" [value]="c.kb" (input)="setKb(c.name, +$any($event.target).value)" style="width:70px"> kB
        <label><input type="checkbox" [checked]="c.lazy" (change)="toggleLazy(c.name)"> lazy</label>
      </div>
    }
    <p>Initial total: <b>{{ initialKb() }} kB</b> (warning at {{ warn }} kB, error at {{ error }} kB)</p>
    <p>Status: <b>{{ status() }}</b></p>
  \`,
})
export class App {
  warn = 500;
  error = 1000;
  chunks = signal<Chunk[]>([
    { name: 'framework', kb: 180, lazy: false },
    { name: 'app shell', kb: 140, lazy: false },
    { name: 'charts', kb: 320, lazy: false },
    { name: 'admin', kb: 90, lazy: true },
  ]);
  initialKb = computed(() => this.chunks().filter(c => !c.lazy).reduce((s, c) => s + c.kb, 0));
  status = computed(() => {
    const t = this.initialKb();
    return t > this.error ? 'BUILD FAILED (error budget)' : t > this.warn ? 'passed with WARNING' : 'passed';
  });
  setKb(name: string, kb: number) { this.chunks.update(l => l.map(c => c.name === name ? { ...c, kb } : c)); }
  toggleLazy(name: string) { this.chunks.update(l => l.map(c => c.name === name ? { ...c, lazy: !c.lazy } : c)); }
}` },
    {
      title: 'Runtime config loaded before the app renders',
      desc: 'The "build once, deploy many" pattern with <code>provideAppInitializer</code>. The initializer simulates fetching <code>/config.json</code> (a Promise with a delay). Angular waits for it, so the component can inject the loaded config synchronously.',
      try: ['Change the simulated environment in <code>fakeFetchConfig</code> to "production".', 'Make the fetch reject and show a fallback in the service.', 'Add a feature flag and show it with @if.', 'Think: why must the real file be served with no-store?'],
      code: `import { Component, Injectable, inject, signal, provideAppInitializer } from '@angular/core';

type AppConfig = { env: string; apiUrl: string; features: { betaDashboard: boolean } };

function fakeFetchConfig(): Promise<AppConfig> {
  return new Promise(res => setTimeout(() => res({
    env: 'staging', apiUrl: 'https://api-stg.shop.example', features: { betaDashboard: true },
  }), 600));
}

@Injectable({ providedIn: 'root' })
class ConfigService {
  readonly config = signal<AppConfig | null>(null);
  async load() { this.config.set(await fakeFetchConfig()); console.log('config loaded before first render'); }
}

const appProviders = [provideAppInitializer(() => inject(ConfigService).load())];

@Component({
  selector: 'app-root',
  template: \`
    <h3>Environment: {{ cfg()?.env }}</h3>
    <p>API: <code>{{ cfg()?.apiUrl }}</code></p>
    @if (cfg()?.features?.betaDashboard) { <p>Beta dashboard enabled</p> }
  \`,
})
export class App {
  cfg = inject(ConfigService).config;
}` },
    {
      title: 'Content hashing: why file names change',
      desc: 'A small, real hash function (FNV-1a) turns file content into the name suffix. Edit the source text: a different content gives a different file name, so a CDN or browser sees a brand new URL and fetches it, while unchanged files keep their old name and stay cached.',
      try: ['Type a space at the end of main: the main file name changes, vendor keeps its name.', 'Switch hashing off: the name never changes, so a long-cached file would be stale.', 'Copy the same text into both files: do the hashes match?'],
      code: `import { Component, signal, computed } from '@angular/core';

function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

@Component({
  selector: 'app-root',
  template: \`
    <label><input type="checkbox" [checked]="hashing()" (change)="hashing.set(!hashing())"> outputHashing: all</label>
    @for (f of files(); track f.base) {
      <div style="margin:6px 0">
        <b>{{ f.base }}</b><br>
        <textarea rows="2" cols="34" [value]="f.src" (input)="edit(f.base, $any($event.target).value)"></textarea><br>
        file name: <code>{{ f.out }}</code>
      </div>
    }
  \`,
})
export class App {
  hashing = signal(true);
  sources = signal<Record<string, string>>({ main: 'start the app, then render routes', vendor: 'framework code v22' });
  files = computed(() => Object.entries(this.sources()).map(([base, src]) => ({
    base, src, out: this.hashing() ? base + '-' + fnv1a(src) + '.js' : base + '.js',
  })));
  edit(base: string, value: string) { this.sources.update(s => ({ ...s, [base]: value })); }
}` },
  ],

  options: {
    intro: 'The setting every team must decide early: <b>how does the app learn its environment-specific values</b> (API URL, keys, flags)? The table compares the realistic approaches; the recommended modern default is a <b>runtime config.json</b> loaded by an app initializer.',
    cols: ['', 'fileReplacements (environment.ts)', 'Runtime config.json', 'Inline window.__CONFIG__ in index.html', 'SSR server env + TransferState', 'Define / compile-time constants'],
    rows: [
      ['How it works', 'Build swaps a source file per configuration', 'Fetch a JSON file before bootstrap, expose via DI', 'Deploy step writes a script tag into index.html', 'Server reads <code>process.env</code>, sends values to the client in HTML', 'Builder replaces identifiers with literal values'],
      ['Artifacts', 'One per environment', 'One for all', 'One, but index.html differs', 'One image/server for all', 'One per value set'],
      ['Extra request', 'None', 'One small request (blocks first render)', 'None', 'None for client', 'None'],
      ['Type safety', 'Excellent (compile time)', 'Good if you validate/parse at load', 'Needs a global typing', 'Good (shared type)', 'Good'],
      ['Tests what you ship?', 'No: staging build differs from prod', 'Yes: promote the same files', 'Yes (HTML aside)', 'Yes', 'No'],
      ['Change without rebuild', 'No', 'Yes (edit the JSON)', 'Yes (rewrite HTML)', 'Yes (restart/redeploy)', 'No'],
      ['Best when', 'Small app, one deploy target, simple pipeline', 'Several environments, promotion pipeline, containers', 'You cannot afford the extra request', 'App already uses SSR', 'Build flags such as a version or commit hash'],
    ],
    best: [
      { name: 'Runtime config.json (recommended default)', when: 'You have dev/staging/production and want to promote one tested artifact. Load it with <code>provideAppInitializer</code>, no-store caching, validate it.' },
      { name: 'fileReplacements', when: 'A small single-environment app, or values that truly never change after build (feature switches for the build itself).' },
      { name: 'Inline script in index.html', when: 'You need config before any network call and control the HTML at deploy time.' },
      { name: 'SSR env + TransferState', when: 'You already run a Node server and want secrets-free values from process env on the server.' },
      { name: 'Define constants', when: 'Version numbers and commit hashes injected at build time (<code>define</code> option of the builder).' },
    ],
  },
  decide: {
    title: 'Where should environment settings live?', start: 'q1',
    nodes: {
      q1: { q: 'Do you promote the same build through several environments?', a: [['Yes', 'q2'], ['No, one environment', 'rFile']] },
      q2: { q: 'Does the app already run on a Node server (SSR)?', a: [['Yes', 'rSsr'], ['No, static hosting', 'q3']] },
      q3: { q: 'Can the first screen wait for one small JSON request?', a: [['Yes', 'rJson'], ['No', 'rInline']] },
      rFile: { r: 'fileReplacements environment files', why: 'Simple and type-safe. Make sure no secret ends up in the files, because they are public in the bundle.' },
      rSsr: { r: 'Server environment variables + TransferState', why: 'The server reads them at runtime and hands the safe subset to the browser in the rendered HTML.' },
      rJson: { r: 'Runtime config.json + provideAppInitializer', why: 'One artifact for all environments, edited by the deployment step. Serve it with no-store.' },
      rInline: { r: 'Inline <code>window.__CONFIG__</code> in index.html', why: 'No extra request; the deployment writes environment values into the HTML, which must then be revalidated on every load.' },
    },
  },

  cost: {
    intro: 'What does a heavier initial bundle cost the <b>user</b>? Enter your first-load size and see approximate time spent downloading and running it on different networks. Values are rough rules of thumb (editable): they ignore HTTP/2 parallelism, caching and server latency, so use real measurements (Lighthouse, DevTools) before deciding.',
    measure: { suffix: ' ms', per: ' per first visit', unit: 'ms' },
    note: 'Numbers are estimates per first, uncached visit. A repeat visit with hashed files cached costs almost nothing.',
    tipsTitle: 'Ways to cut the cost',
    inputs: [
      { id: 'kb', label: 'Initial JS + CSS, transferred (brotli/gzip)', min: 50, max: 2000, val: 320, unit: 'kB' },
      { id: 'lazy', label: 'Lazy chunk needed for the first screen', min: 0, max: 800, val: 60, unit: 'kB' },
      { id: 'rtt', label: 'Sequential round trips (HTML, JS, lazy chunk, API)', min: 1, max: 12, val: 4, unit: 'trips' },
    ],
    plans: [
      { name: 'Fast 4G / Wi-Fi (about 9 Mbps)', note: 'urban phone or office', items: [
        { label: 'Download', note: 'about 1 ms per kB', unit: 'kB', price: 1, qty: v => v.kb + v.lazy },
        { label: 'Round-trip latency', note: 'about 60 ms each', unit: 'trips', price: 60, qty: v => v.rtt },
        { label: 'Parse and run on a mid phone', note: 'about 1.2 ms per kB (JS is about 3-4x larger unzipped)', unit: 'kB', price: 1.2, qty: v => v.kb + v.lazy },
      ] },
      { name: 'Slow 4G (about 1.6 Mbps)', note: 'crowded or weak signal', items: [
        { label: 'Download', note: 'about 5 ms per kB', unit: 'kB', price: 5, qty: v => v.kb + v.lazy },
        { label: 'Round-trip latency', note: 'about 150 ms each', unit: 'trips', price: 150, qty: v => v.rtt },
        { label: 'Parse and run on a mid phone', unit: 'kB', price: 1.2, qty: v => v.kb + v.lazy },
      ] },
      { name: '3G (about 400 kbps)', note: 'rural or congested', noBest: true, items: [
        { label: 'Download', note: 'about 20 ms per kB', unit: 'kB', price: 20, qty: v => v.kb + v.lazy },
        { label: 'Round-trip latency', note: 'about 300 ms each', unit: 'trips', price: 300, qty: v => v.rtt },
        { label: 'Parse and run on a low-end phone', note: 'about 2.5 ms per kB', unit: 'kB', price: 2.5, qty: v => v.kb + v.lazy },
      ] },
    ],
    tips: [
      'Every 100 kB removed from the initial bundle saves roughly 0.1 s on fast 4G but 0.5 s on slow 4G, plus parse time on weak phones. Measure on the slowest phone your users have.',
      'Lazy routes and <code>@defer</code> keep rarely used code out of the first load. Preload the next likely chunk with <code>withPreloading</code> or prefetch triggers.',
      'Fewer sequential round trips matter more than size on high-latency links: avoid waterfalls (HTML then JS then config.json then API). A runtime config.json request adds a trip; consider inlining it or preloading it with <code>&lt;link rel="preload"&gt;</code>.',
      'SSR and prerender improve when the user <i>sees</i> content, not the bytes: the HTML is meaningful before the JS arrives.',
      'Set budgets in angular.json to the size you can afford, so regressions fail the build instead of reaching users.',
    ],
  },

  build: {
    intro: 'Set up a small workspace the way a team would: a production budget, runtime config loaded at startup, ESLint + Prettier, and a safe upgrade routine. You can do all of this on a fresh <code>ng new</code>.',
    arch: 'angular.json (budgets, configurations) + <code>public/config.json</code> loaded by <code>provideAppInitializer</code> + <code>angular-eslint</code> + Prettier + <code>ng update</code> routine.',
    steps: [
      { t: 'Create the workspace', d: 'The CLI asks about styles, SSR and a few options. Accept the defaults for now; the project uses the application builder and standalone components.',
        shell: 'npm install -g @angular/cli\nng new shop --style=css --ssr=false\ncd shop\nng build   # first production build: read the initial/lazy size table\nng serve --open' },
      { t: 'Tighten the budgets', d: 'Edit the production configuration of the <code>build</code> target. Start slightly above your current size and lower the limits as you improve.',
        config: '"configurations": {\n  "production": {\n    "budgets": [\n      { "type": "initial", "maximumWarning": "350kB", "maximumError": "600kB" },\n      { "type": "anyComponentStyle", "maximumWarning": "3kB", "maximumError": "6kB" }\n    ],\n    "outputHashing": "all"\n  }\n}' },
      { t: 'Runtime config with an app initializer', d: 'Put <code>config.json</code> in <code>public/</code> (it is copied to <code>dist</code> unhashed). Load it before the app renders and provide it as a token.',
        code: '// public/config.json\n// { "apiUrl": "https://api.shop.example", "env": "production" }\n\n// src/app/app.config.ts\nimport { ApplicationConfig, InjectionToken, provideAppInitializer, provideZonelessChangeDetection } from \'@angular/core\';\nimport { provideRouter } from \'@angular/router\';\nimport { provideHttpClient, withFetch } from \'@angular/common/http\';\nimport { routes } from \'./app.routes\';\n\nexport interface AppConfig { apiUrl: string; env: string }\nexport const APP_CONFIG = new InjectionToken<AppConfig>(\'APP_CONFIG\');\nlet loaded: AppConfig | undefined;\n\nexport const appConfig: ApplicationConfig = {\n  providers: [\n    provideZonelessChangeDetection(),\n    provideRouter(routes),\n    provideHttpClient(withFetch()),\n    provideAppInitializer(async () => {\n      const res = await fetch(\'/config.json\', { cache: \'no-store\' });\n      if (!res.ok) throw new Error(\'config.json \' + res.status);\n      loaded = await res.json();\n    }),\n    { provide: APP_CONFIG, useFactory: () => loaded as AppConfig },\n  ],\n};' },
      { t: 'Add ESLint and Prettier', d: 'angular-eslint adds a flat config and the <code>lint</code> target. Prettier handles formatting only.',
        shell: 'ng add angular-eslint\nnpm install -D prettier\necho {"singleQuote": true, "printWidth": 100} > .prettierrc\nng lint\nnpx prettier --check "src/**/*.{ts,html,css}"' },
      { t: 'Analyse the bundle', d: 'Produce the stats file and inspect which package or route contributes most to the initial chunk.',
        shell: 'ng build --stats-json\n# open dist/shop/stats.json in an esbuild bundle analyzer, or:\nnpx source-map-explorer "dist/shop/browser/*.js"   # needs sourceMap enabled' },
      { t: 'A safe upgrade routine', d: 'One major version per branch, tests green before and after, migrations in separate commits so you can review the rewrites.',
        shell: 'git switch -c chore/ng-update\nng update @angular/core @angular/cli\nnpm test\nng generate @angular/core:control-flow   # if you still have *ngIf\ngit add -A && git commit -m "Angular upgrade"' },
    ],
    verify: [
      '<code>ng build</code> prints an initial-chunk size and fails when you temporarily set <code>maximumError</code> to <code>10kB</code>.',
      '<code>dist/shop/browser/config.json</code> exists and editing it changes the running app without rebuilding.',
      '<code>ng lint</code> passes, and a template with an <code>&lt;img&gt;</code> without <code>alt</code> is reported (if the accessibility rules are enabled).',
      'Changing a component style in <code>ng serve</code> updates the page without a full reload.',
    ],
  },

  pitfalls: [
    { t: 'Secrets in environment files', symptom: 'A scanner finds an API key in <code>main-*.js</code>.', cause: 'Everything in <code>environment.ts</code>, <code>config.json</code> or <code>define</code> is shipped to every browser.', fix: 'Keep secrets on the server; call a backend that holds them. Rotate any key that was shipped.' },
    { t: 'Staging passes, production breaks', symptom: 'Same code, different behaviour per environment.', cause: 'Separate builds per environment via fileReplacements, so production runs a bundle nobody tested.', fix: 'Build once, promote the artifact, vary only runtime config.' },
    { t: 'Raising the budget instead of fixing the cause', symptom: 'Budget limits drift up every quarter.', cause: 'A warning is "fixed" by editing <code>angular.json</code>.', fix: 'Find the chunk in the stats file and lazy-load it; review budget changes in code review.' },
    { t: 'Config request blocks the first paint', symptom: 'A blank screen for a second on slow networks.', cause: '<code>provideAppInitializer</code> awaits <code>config.json</code> before anything renders.', fix: 'Keep the file tiny and cached by the CDN edge with revalidation, preload it, or show a static loader in <code>index.html</code>.' },
    { t: 'Dev build measured for performance', symptom: 'Great Lighthouse score locally becomes poor in production, or the opposite.', cause: '<code>ng serve</code> is unminified and has HMR code.', fix: 'Measure the production build served as static files.' },
    { t: 'Upgrading several majors at once', symptom: 'A long list of compile errors and failing tests after <code>ng update</code>.', cause: 'Skipping versions bypasses the migrations written for each step.', fix: 'Use the update guide; one major at a time; run tests and commit between steps.' },
    { t: 'Old webpack customisations', symptom: 'Custom webpack config or builder does not run after moving to the application builder.', cause: 'esbuild does not use webpack plugins.', fix: 'Replace with builder options (<code>define</code>, <code>loader</code>, <code>externalDependencies</code>), an esbuild plugin, or a post-build script.' },
    { t: 'Source maps published unintentionally', symptom: 'Anyone can read your original TypeScript in the browser.', cause: '<code>sourceMap: true</code> on a production deploy with public hosting.', fix: 'Use <code>"hidden": true</code>, upload maps to the error tracker, and do not deploy <code>*.map</code> files to public hosting.' },
    { t: 'CI is slow every time', symptom: 'A 10 minute build for a small change.', cause: 'No dependency or <code>.angular/cache</code> cache; <code>npm install</code> instead of <code>npm ci</code>.', fix: 'Cache both folders, use <code>npm ci</code>, cancel superseded runs.' },
  ],

  checklist: [
    'The production build uses the application builder; <code>outputHashing: "all"</code> is on.',
    'Budgets exist for <code>initial</code> and <code>anyComponentStyle</code> and fail the CI build.',
    '<code>strictTemplates</code> and TypeScript strict mode are enabled.',
    'Environment values come from runtime config (or are non-secret build constants); no secrets in the bundle.',
    'Source maps are hidden and uploaded to the error tracker; <code>*.map</code> files are not deployed publicly.',
    '<code>angular-eslint</code> (TS + templates) and Prettier run in CI and as a pre-commit hook.',
    '<code>ng update</code> is done one major at a time, with migrations committed separately; the Angular update guide was consulted.',
    '<code>.angular/cache</code> and the package cache are restored in CI; <code>npm ci</code> is used.',
    'Performance is measured on production builds; the bundle is analysed (stats.json) before releases.',
    'A repository instruction file tells AI assistants your conventions (standalone, signals, <code>inject()</code>, control flow).',
  ],
  quiz: [
    { q: 'Which builder is the default for new Angular projects?', a: ['webpack <code>browser</code>', '<code>@angular/build:application</code> (esbuild)', 'Rollup', 'Parcel'], c: 1, why: 'The application builder uses the Angular compiler with esbuild and a Vite dev server.' },
    { q: 'Where is the hash in <code>main-4F2A9C1B.js</code> derived from?', a: ['The build date', 'The git commit', 'The file content', 'A random number every build'], c: 2, why: 'Content hashing changes the name only when the content changes, which is what makes long cache lifetimes safe.' },
    { q: 'What does a budget of type <code>initial</code> with <code>maximumError</code> do?', a: ['Limits runtime memory', 'Fails the build if the initial bundle is bigger', 'Limits the number of routes', 'Compresses the files'], c: 1, why: 'Budgets are build-time size checks; an error budget returns a non-zero exit code.' },
    { q: 'Which approach lets you promote one build through staging and production?', a: ['fileReplacements per environment', 'Runtime config.json loaded at startup', 'Editing main.ts per environment', 'Different angular.json per environment'], c: 1, why: 'With runtime config the bundle is identical; only the small config file differs.' },
    { q: 'What happens to state when a template change is hot-replaced in <code>ng serve</code>?', a: ['Always lost', 'The component instance and state are normally kept', 'The browser always reloads', 'The server restarts'], c: 1, why: 'HMR swaps the compiled template/style in place. Class changes may still need a reload.' },
    { q: 'What does <code>ng update @angular/core @angular/cli</code> do besides bumping versions?', a: ['Nothing else', 'Runs migration schematics that rewrite your code', 'Deletes node_modules', 'Publishes the app'], c: 1, why: 'Migrations adapt your source to API changes; review them as a diff.' },
    { q: 'Why should secrets never be placed in <code>environment.ts</code> or <code>config.json</code>?', a: ['They are too long', 'They are shipped to every user\'s browser', 'Angular encrypts them wrongly', 'The CLI rejects them'], c: 1, why: 'Front-end code and its configuration are public; keep secrets in a backend.' },
    { q: 'Which is the best way to measure real-world bundle performance?', a: ['Time <code>ng serve</code>', 'A production build served statically, tested with throttling', 'Count lines of code', 'Look at node_modules size'], c: 1, why: 'The dev build is unoptimised and includes dev-server code.' },
  ],
  related: ['deploy-hosting', 'performance', 'defer-lazy', 'compiler-ivy', 'migration', 'unit-testing'],
});

BOOK.add({
  id: 'deploy-hosting', part: 18, order: 2, icon: '🚀', minutes: 45,
  title: 'Deploying & hosting',
  tagline: 'Static hosts and SPA fallback, SSR on App Service, Container Apps or Cloud Run, Docker + nginx, CDN cache headers, CI/CD, runtime config, version skew and rollbacks.',
  summary: 'An Angular app ships as <b>static files</b> (client-side rendering, prerendering) or as a <b>Node server plus static files</b> (SSR). Deployment is mostly four decisions: <b>where</b> it runs, how <b>routes</b> are handled by the host (SPA fallback), how files are <b>cached</b>, and how you <b>roll back</b>. Get those right and the choice of vendor matters much less.',
  analogy: 'Deploying is stocking shop shelves. The hashed files are products with a printed batch number that can sit on the shelf for a year; <code>index.html</code> is the price list pinned at the entrance, which staff re-check every morning. The CDN is a set of neighbourhood storerooms, and a rollback is putting yesterday\'s price list back on the board.',
  points: [
    '<b><code>ng build</code> output is a static folder</b> (<code>dist/&lt;app&gt;/browser</code>). Any file host works if it supports the <b>SPA fallback</b>: unknown paths return <code>index.html</code> so the Angular router can take over.',
    '<b>Caching rule:</b> hashed files (<code>*.js</code>, <code>*.css</code>) = <code>public, max-age=31536000, immutable</code>; <code>index.html</code> and <code>config.json</code> = <code>no-cache</code> / <code>no-store</code>.',
    '<b>SSR needs a Node process.</b> Host it on App Service, Container Apps, Cloud Run, a VM or any container platform; serve the <code>browser</code> folder through a CDN in front.',
    '<b>Docker pattern:</b> multi-stage build, then either nginx serving the static folder (small, fast) or a Node image running <code>server.mjs</code> for SSR.',
    '<b>Runtime config</b> (<code>config.json</code>) keeps one image for all environments; the entrypoint or deploy step writes it.',
    '<b>Version skew</b> is the classic production bug: an old tab asks for a lazy chunk the new deploy deleted. Keep old assets for days and reload once on chunk errors.',
    '<b>Rollback = redeploy the previous artifact</b> (or shift traffic to the previous revision/slot). Practise it before you need it.',
  ],
  read: [
    { h: 'What you actually deploy', p: `
      <p>There are three output shapes. Which one you get depends on whether SSR or prerendering is enabled in the application builder (see the rendering chapters).</p>
      <table>
        <tr><th>Mode</th><th>Output</th><th>Needs a server?</th><th>Typical host</th></tr>
        <tr><td><b>CSR (client-side)</b></td><td><code>dist/app/browser</code>: index.html + hashed JS/CSS</td><td>No, static files</td><td>Any static host / CDN / nginx</td></tr>
        <tr><td><b>Prerender (SSG)</b></td><td>Same folder plus an HTML file per prerendered route (<code>about/index.html</code> ...)</td><td>No</td><td>Static host; no fallback needed for prerendered routes, but still for dynamic ones</td></tr>
        <tr><td><b>SSR</b></td><td><code>browser</code> + <code>server/server.mjs</code> (Node entry)</td><td>Yes, Node</td><td>Container platform, App Service, Cloud Run, VM; or serverless via an adapter</td></tr>
      </table>
      <p>With SSR the server process renders HTML per request (and can serve the static files itself, though a CDN is better at that). Start it with <code>node dist/app/server/server.mjs</code>; the generated server reads <code>PORT</code> from the environment (default 4000). The generated server is Express by default; the framework core (<code>@angular/ssr</code>) is server-agnostic, so other runtimes need an adapter or small custom entry. The recommended default: <b>CSR for authenticated app areas, SSR or prerender only for public, SEO-relevant pages</b> (see the Case study chapter).</p>` },
    { h: 'Static hosting and the SPA fallback', p: `
      <p>When a visitor opens or refreshes <code>https://shop.example/orders/42</code>, the <b>server</b> receives that path. There is no file called <code>orders/42</code>, so a plain static host answers 404. Angular's router lives in the browser and has not even started. The fix is a <b>fallback rule</b>: for paths that are not real files, return <code>index.html</code> with status 200; the browser then boots Angular, which reads the URL and renders the right route.</p>
      <p>Rules that every host config must respect: do <b>not</b> rewrite real files (a missing <code>main-XYZ.js</code> must be a real 404, not HTML, otherwise you get <code>Unexpected token '&lt;'</code>), and do not rewrite your <code>/api</code> paths if they share the host.</p>
<pre><code># nginx
location / { try_files $uri $uri/ /index.html; }

# Netlify: public/_redirects (or netlify.toml)
/*   /index.html   200

# Firebase Hosting: firebase.json
{ "hosting": { "public": "dist/shop/browser",
  "rewrites": [{ "source": "**", "destination": "/index.html" }] } }

# Vercel: vercel.json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }

# Azure Static Web Apps: staticwebapp.config.json (see Build)
{ "navigationFallback": { "rewrite": "/index.html",
    "exclude": ["/*.{js,css,png,jpg,svg,ico,webp,json,woff2}"] } }

# GitHub Pages: no rewrites. Build with the repo path and copy the
# file as 404.html so unknown paths load the app:
ng build --base-href /shop/ &amp;&amp; cp dist/shop/browser/index.html dist/shop/browser/404.html

# S3 + CloudFront: custom error responses for 403 and 404 returning
# /index.html with status 200 (note: this also hides real API 404s if the
# API shares the distribution; give the API its own behaviour/origin)</code></pre>
      <p><b>Alternative: hash routing.</b> <code>withHashLocation()</code> puts the route after <code>#</code> (<code>/#/orders/42</code>) so the server never sees it and no fallback is needed. It works anywhere, but URLs are uglier and the router cannot be used for SEO. Use it only when you cannot change the host.</p>` },
    { h: 'Hosting options compared', p: `
      <table>
        <tr><th>Host</th><th>Good at</th><th>Watch out for</th></tr>
        <tr><td><b>Azure Static Web Apps</b></td><td>Free tier, global CDN, PR preview environments, built-in auth (Entra ID, GitHub), a managed Functions API, <code>staticwebapp.config.json</code></td><td>Plan limits (bandwidth, preview count); SSR support is limited, use Container Apps for full SSR</td></tr>
        <tr><td><b>Firebase Hosting</b></td><td>Simple CLI deploy, CDN, preview channels, rewrites to Cloud Run / Functions</td><td>Egress billing on the Blaze plan; Angular SSR needs Cloud Run or its framework integration</td></tr>
        <tr><td><b>Netlify / Vercel</b></td><td>Git-based deploys, previews, edge functions; Angular SSR through adapters</td><td>Per-seat and usage pricing; adapters are vendor-specific</td></tr>
        <tr><td><b>GitHub Pages</b></td><td>Free for public repos, trivially simple</td><td>No rewrites (404.html trick), no custom headers, limited bandwidth</td></tr>
        <tr><td><b>S3 + CloudFront / Blob + Front Door / GCS + Cloud CDN</b></td><td>Cheap, scalable, full header control</td><td>You assemble fallback, headers, invalidation and TLS yourself (Infrastructure as Code helps)</td></tr>
        <tr><td><b>Container platforms</b> (Azure Container Apps, Cloud Run, App Service)</td><td>Run SSR or a Node BFF; revisions or slots for safe releases; scale rules</td><td>Cold starts when scaled to zero; you own the image and patching</td></tr>
        <tr><td><b>Your own nginx on a VM</b></td><td>Total control, predictable cost</td><td>You patch, monitor and scale it</td></tr>
      </table>
      <p>Default recommendation: <b>CSR app → static host + CDN</b> (SWA, Firebase Hosting, Netlify, or CloudFront). <b>SSR → container platform</b> with a CDN in front for <code>/browser</code> assets. Keep the front end and the API on separate scale units; the API usually dominates cost and risk.</p>` },
    { h: 'CDN caching: hashed files vs index.html', p: `
      <p>The application builder names files by content hash in production, so a given URL never changes meaning. That lets you split files into two cache classes:</p>
      <table>
        <tr><th>File</th><th>Header</th><th>Why</th></tr>
        <tr><td><code>main-*.js</code>, <code>chunk-*.js</code>, <code>styles-*.css</code>, hashed fonts</td><td><code>Cache-Control: public, max-age=31536000, immutable</code></td><td>The name changes when the content changes; the browser never needs to ask again.</td></tr>
        <tr><td><code>index.html</code></td><td><code>Cache-Control: no-cache</code></td><td>It points to the newest hashed files. The browser keeps a copy but revalidates (ETag, cheap 304) every time.</td></tr>
        <tr><td><code>config.json</code></td><td><code>no-store</code> (or no-cache)</td><td>Environment values must be fresh.</td></tr>
        <tr><td>Unhashed images and favicons in <code>public/</code></td><td><code>max-age</code> of hours or days</td><td>Names are stable, so keep the lifetime short, or import them from code to get a hash.</td></tr>
        <tr><td><code>ngsw.json</code> (if a service worker is used)</td><td><code>no-cache</code></td><td>The service worker must see updates immediately.</td></tr>
      </table>
      <p>Turn on Brotli (or gzip) at the CDN or nginx; images should be sized and use modern formats (<code>NgOptimizedImage</code>, see Performance). On every deploy upload the new hashed files <b>first</b> and <code>index.html</code> <b>last</b>, so no visitor can get an index.html that references files not yet uploaded. If your CDN cached <code>index.html</code>, purge that one path after deploy.</p>
      <p><b>Version skew:</b> a visitor has the old <code>index.html</code> open (tab left open overnight). You deploy and the old chunks are deleted. They click a lazy route and the browser requests <code>chunk-OLD.js</code>: <b>"Failed to fetch dynamically imported module"</b>. Mitigations: keep the previous deploy's hashed files for several days (upload without deleting), and handle the navigation error by reloading once, as in the playground and the Build steps.</p>` },
    { h: 'Docker, nginx and SSR containers', p: `
      <p><b>Static image (CSR):</b> build in one stage, copy the folder into a small nginx image. The image has no Node, so it is tiny and has a small attack surface.</p>
<pre><code># Dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build -- --configuration production

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/shop/browser /usr/share/nginx/html
EXPOSE 80</code></pre>
<pre><code># nginx.conf
server {
  listen 80;
  root /usr/share/nginx/html;
  index index.html;

  gzip on;
  gzip_types text/css application/javascript application/json image/svg+xml;

  # hashed build output: cache for a year
  location ~* \\.(?:js|css|woff2?|svg|png|jpg|webp|avif)$ {
    try_files $uri =404;
    add_header Cache-Control "public, max-age=31536000, immutable";
  }
  # runtime config: never cache
  location = /config.json {
    add_header Cache-Control "no-store";
  }
  # SPA fallback and index.html: always revalidate
  location / {
    try_files $uri $uri/ /index.html;
    add_header Cache-Control "no-cache";
  }
}</code></pre>
      <p class="note">nginx gotcha: <code>add_header</code> in a <code>location</code> <b>replaces</b> headers defined at <code>server</code> level. Repeat security headers (CSP, <code>X-Content-Type-Options</code>) in each location or use an <code>include</code> file. Unhashed images in <code>public/</code> would get the year-long rule above; hash them or use a separate location.</p>
      <p><b>SSR image:</b> the runtime stage needs Node, the <code>dist</code> folder and nothing else.</p>
<pre><code>FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=4000
COPY --from=build /app/dist/shop ./dist/shop
COPY --from=build /app/package*.json ./
RUN npm ci --omit=dev
USER node
EXPOSE 4000
CMD ["node", "dist/shop/server/server.mjs"]</code></pre>
      <p>Cloud Run and Container Apps tell the container which port to use (<code>PORT</code> on Cloud Run; set the target port on Container Apps). Run behind HTTPS termination, add a health endpoint, set CPU/memory requests, and put a CDN in front for <code>/browser</code> files. Server-side rendered responses that are the same for everyone can be cached at the CDN with a short <code>s-maxage</code>; anything personalised must not be.</p>` },
    { h: 'Runtime config in containers and static hosts', p: `
      <p>"Build once, deploy many" means the image contains no environment values. Two common ways to inject them:</p>
      <ul>
        <li><b>Entrypoint substitution.</b> Ship <code>config.template.json</code> and generate <code>config.json</code> at container start. The official nginx image runs scripts in <code>/docker-entrypoint.d/</code> and processes <code>*.template</code> files with <code>envsubst</code> from <code>/etc/nginx/templates</code>.</li>
        <li><b>Deploy-step write.</b> For a static host, the pipeline writes <code>config.json</code> into the folder (or uploads it as a separate blob) right before publishing to that environment.</li>
      </ul>
<pre><code># Dockerfile addition (the nginx image runs executable *.sh files in /docker-entrypoint.d/ at start)
COPY config.json.template /etc/config.json.template
COPY 40-config.sh /docker-entrypoint.d/40-config.sh
RUN chmod +x /docker-entrypoint.d/40-config.sh

# 40-config.sh
#!/bin/sh
envsubst '$API_URL $ENV_NAME' &lt; /etc/config.json.template &gt; /usr/share/nginx/html/config.json

# run:  docker run -e API_URL=https://api.shop.example -e ENV_NAME=staging ...</code></pre>
      <p>Keep the schema small and non-secret. The Angular side is the <code>provideAppInitializer</code> pattern from the previous chapter.</p>` },
    { h: 'CI/CD pipelines', p: `
      <p>A pipeline turns a commit into a verified, deployed artifact. The stages are the same on GitHub Actions, Azure DevOps, GitLab or Jenkins:</p>
      <ol>
        <li><b>Install</b> with the lock file (<code>npm ci</code>) and caches.</li>
        <li><b>Quality gates:</b> <code>ng lint</code>, <code>ng test --watch=false</code> (unit tests), a type check, budgets via <code>ng build</code>.</li>
        <li><b>Build once.</b> Keep <code>dist/</code> as the pipeline <b>artifact</b>; later stages deploy that artifact, they do not rebuild.</li>
        <li><b>Preview deploy</b> on pull requests (SWA, Firebase preview channels, Netlify previews) and run end-to-end tests against it.</li>
        <li><b>Production deploy</b> on merge, behind an approval gate (GitHub Environments / Azure DevOps environments).</li>
        <li><b>Post-deploy:</b> smoke test, upload source maps to the error tracker, tag the release in monitoring.</li>
      </ol>
      <p>Authenticate to the cloud without long-lived secrets using <b>OIDC federation</b> (GitHub Actions to Azure/AWS/GCP issues short-lived tokens). Use <code>concurrency</code> to cancel superseded runs. Full working YAML for GitHub Actions and Azure DevOps is in the Build tab.</p>` },
    { h: 'Rollbacks, releases and monitoring', p: `
      <p><b>Rollback options, fastest first:</b></p>
      <ul>
        <li><b>Traffic shift:</b> Container Apps revisions, Cloud Run revisions, App Service slot swap, Front Door weighted origins. Seconds, no rebuild.</li>
        <li><b>Redeploy the previous artifact</b> from the pipeline (re-run the last good run). Universal; works on every static host.</li>
        <li><b>Revert and redeploy</b> (<code>git revert</code>): slower, but leaves a clean history.</li>
        <li><b>Feature flags:</b> turn off a risky feature at runtime (flag in <code>config.json</code> or a flag service) without any deploy.</li>
      </ul>
      <p>Make rollback boring: keep the last several builds and their hashed assets; deploy backward-compatible API changes <b>before</b> the front end that needs them (expand, then contract); never couple a front-end rollback to a database migration. <b>Monitoring:</b> a browser SDK (Application Insights, Sentry or similar) for exceptions, route timing and Web Vitals, with the release version tagged on every event; a synthetic check of the home page; alerts on error rate and failed API calls. Angular lets you plug a global <code>ErrorHandler</code> (and in recent versions <code>provideBrowserGlobalErrorListeners()</code>) to forward errors to the tracker.</p>
<pre><code>// handle "stale chunk after deploy": reload once
provideRouter(routes, withNavigationErrorHandler(({ error }) =&gt; {
  const msg = String((error as Error)?.message ?? error);
  if (/dynamically imported module|Loading chunk/i.test(msg) &amp;&amp; !sessionStorage.getItem('reloaded')) {
    sessionStorage.setItem('reloaded', '1');
    location.reload();               // fetches the new index.html
  }
}))</code></pre>
      <p>Angular's optional service worker (<code>@angular/service-worker</code>, <code>SwUpdate</code>) can announce "a new version is available" and offer a refresh; it also adds offline caching, and with it comes the responsibility to avoid trapping users on an old version.</p>` },
  ],
  terms: [
    ['SPA fallback', 'Host rule that returns <code>index.html</code> for paths that are not real files, so deep links and refreshes work.'],
    ['CDN', 'Content delivery network: servers around the world that cache and serve files near the user.'],
    ['Cache-Control', 'HTTP header that tells browsers and CDNs how long to reuse a response (<code>max-age</code>, <code>no-cache</code>, <code>immutable</code>).'],
    ['immutable', 'A <code>Cache-Control</code> hint that the file at this URL will never change, so browsers skip revalidation.'],
    ['ETag / 304', 'A version tag for a response; the browser asks "still this?" and gets a tiny 304 Not Modified if so.'],
    ['Version skew', 'A mismatch between the HTML/JS a user already loaded and the files now on the server, typically a missing lazy chunk after a deploy.'],
    ['Multi-stage Docker build', 'A Dockerfile with a build stage (Node) and a small runtime stage (nginx or Node) that only copies the output.'],
    ['Runtime config', 'Environment values supplied when the app starts (<code>config.json</code>) instead of baked into the bundle.'],
    ['Preview environment', 'A temporary deployment of a pull request with its own URL for review and end-to-end tests.'],
    ['OIDC federation', 'Letting a CI job log in to a cloud with a short-lived token instead of a stored secret.'],
    ['Revision / slot', 'A versioned deployment (Container Apps or Cloud Run revision, App Service slot) that you can route traffic to or swap back.'],
    ['Prerender (SSG)', 'Rendering routes to static HTML files at build time.'],
    ['SSR server entry', '<code>server.mjs</code>: the Node program that renders Angular pages per request.'],
    ['Blue/green', 'Running old and new versions side by side and switching traffic, which makes rollback instant.'],
    ['Health check', 'A URL the platform calls to know the container is ready and alive.'],
  ],
  links: [
    ['Deploying an Angular app', 'https://angular.dev/tools/cli/deployment'],
    ['Server-side and hybrid rendering', 'https://angular.dev/guide/ssr'],
    ['Angular service worker', 'https://angular.dev/ecosystem/service-workers'],
    ['Azure Static Web Apps configuration', 'https://learn.microsoft.com/azure/static-web-apps/configuration'],
    ['Azure Container Apps overview', 'https://learn.microsoft.com/azure/container-apps/overview'],
    ['Firebase Hosting', 'https://firebase.google.com/docs/hosting'],
    ['Cloud Run: deploy a container', 'https://cloud.google.com/run/docs/deploying'],
    ['MDN: HTTP caching', 'https://developer.mozilla.org/docs/Web/HTTP/Caching'],
    ['nginx official image (templates)', 'https://hub.docker.com/_/nginx'],
    ['GitHub Actions: deploy to Azure with OIDC', 'https://learn.microsoft.com/azure/developer/github/connect-from-azure-openid-connect'],
  ],

  arch: [
    {
      id: 'path', title: 'A visit: CDN, static files, SSR and the API', vb: [360, 500],
      desc: 'A browser asks the CDN edge. Hashed files and <code>index.html</code> come from cache or the static origin; public pages that need SEO go to an SSR server; data calls go to the API and database. When the API fails the page shows an error state with retry.',
      normal: 'Normal day: most requests are cache hits, a few reach the origin or the SSR server.',
      zones: [{ label: 'Cloud region', x: 8, y: 160, w: 344, h: 250, tone: 'net' }],
      nodes: [
        { id: 'user', label: 'Visitor', sub: 'phone, 4G', icon: '📱', x: 180, y: 36, kind: 'source', rate: 1.6,
          info: { what: 'A browser opening the app, then using it.' } },
        { id: 'cdn', label: 'CDN edge', sub: 'nearest city', icon: '🌐', x: 180, y: 112, conc: 14, cap: 24, retries: 1, retryDelay: 0.8,
          info: { what: 'Global edge servers that serve cached files without troubling your origin.', how: ['Hashed files cached for a year', '<code>index.html</code> revalidated every time (cheap 304)', 'Can cache SSR HTML for anonymous pages with <code>s-maxage</code>'], cost: 'Egress and request charges dominate hosting cost at scale.', breaks: ['<code>index.html</code> cached too long: users stuck on an old version'] } },
        { id: 'hit', label: 'Cached files', sub: 'JS, CSS, images', icon: '📦', x: 65, y: 205, w: 96, kind: 'store', conc: 14, cap: 30,
          info: { what: 'Answered straight from edge memory or disk.' } },
        { id: 'origin', label: 'Static origin', sub: 'storage / nginx', icon: '🏠', x: 180, y: 205, w: 96, conc: 6, cap: 10,
          info: { what: 'Where the files live. Only cache misses and revalidations arrive.' } },
        { id: 'ssr', label: 'SSR server', sub: 'Node, public pages', icon: '🖥️', x: 295, y: 205, w: 96, conc: 3, cap: 4, maxWait: 6,
          info: { what: 'Renders HTML for public routes (<code>server.mjs</code>).', how: ['CPU-bound: each render uses a core for tens of ms', 'Scale by replicas', 'Call the API server-side with the same base URL config'], cost: 'You pay for running containers, unlike static files.', breaks: ['Slow API makes every render slow', 'Unbounded queue: rejects with 503 under a spike'], see: 'hydration' } },
        { id: 'api', label: 'API', sub: '/api, REST', icon: '⚡', x: 295, y: 300, w: 96, conc: 5, cap: 8, maxWait: 10,
          info: { what: 'The backend used by the app and by SSR.' } },
        { id: 'db', label: 'Database', sub: 'SQL / NoSQL', icon: '🗄️', x: 295, y: 380, w: 96, kind: 'store', conc: 8, cap: 14,
          info: { what: 'Application data.' } },
        { id: 'err', label: 'Error state', sub: 'retry UI', icon: '🛟', x: 100, y: 440, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'The page shows a friendly message and a retry button instead of a blank screen.' } },
      ],
      links: [
        { from: 'user', to: 'cdn', label: 'HTTPS' },
        { from: 'cdn', to: 'hit', w: 6, label: 'hit' },
        { from: 'cdn', to: 'origin', w: 1, label: 'miss', at: 0.4 },
        { from: 'cdn', to: 'ssr', w: 2, sync: true, label: 'HTML' },
        { from: 'ssr', to: 'api', sync: true, label: 'data' },
        { from: 'api', to: 'db', sync: true },
        { from: 'cdn', to: 'err', fail: true, label: '5xx', via: [[14, 112], [14, 440]] },
      ],
      scenarios: [
        { id: 'origindown', label: 'Origin down', down: ['origin'], desc: '<b>The static origin is unavailable.</b> Cached hashed files keep being served from the edge so most users do not notice; only cache misses fail. Long cache lifetimes add resilience.' },
        { id: 'ssrdown', label: 'SSR server down', down: ['ssr'], desc: '<b>The SSR server crashes.</b> Static files still load, but server-rendered routes fail (red). A good setup falls back to the CSR <code>index.html</code> for those routes or serves cached HTML, and runs at least two replicas.' },
        { id: 'slowapi', label: 'Slow API', slow: { api: 0.03 }, desc: '<b>The API slows down.</b> SSR renders wait for it, slots stay busy and the SSR server starts rejecting (watch waiting and errors). Add timeouts, cache API responses and keep the SSR timeout shorter than the CDN timeout.' },
        { id: 'launch', label: 'Launch day x8', load: 8, desc: '<b>Traffic times eight.</b> Static delivery barely notices; the SSR server and API saturate first. Cache anonymous HTML at the CDN and scale replicas on request concurrency.' },
      ],
    },
    {
      id: 'ci', title: 'CI/CD: from commit to production', vb: [360, 480],
      desc: 'Every push builds and tests once. Pull requests deploy to a preview; merges deploy the same artifact to production. A red gate stops everything.',
      normal: 'Normal day: builds pass; PRs go to previews, merges to production.',
      zones: [{ label: 'Pipeline', x: 8, y: 76, w: 344, h: 250, tone: 'net' }],
      nodes: [
        { id: 'push', label: 'Push / PR', sub: 'developers', icon: '👩‍💻', x: 180, y: 36, kind: 'source', rate: 0.8,
          info: { what: 'Commits and pull requests from the team.' } },
        { id: 'build', label: 'Build job', sub: 'npm ci + ng build', icon: '🏗️', x: 180, y: 112, conc: 2, cap: 1.2,
          info: { what: 'Installs dependencies (cached), lints, builds with budgets and publishes <code>dist/</code> as the artifact.', how: ['Cache <code>node_modules</code> and <code>.angular/cache</code>', '<code>concurrency</code> cancels superseded runs'], breaks: ['A small runner pool queues every PR when the team is busy'] } },
        { id: 'test', label: 'Tests', sub: 'unit + e2e', icon: '🧪', x: 180, y: 190, conc: 3, cap: 2.5,
          info: { what: 'Unit tests, and end-to-end tests against the preview.' } },
        { id: 'deploy', label: 'Deploy step', sub: 'upload artifact', icon: '📤', x: 180, y: 268, conc: 3, cap: 3,
          info: { what: 'Uploads the same artifact; hashed files first, <code>index.html</code> last. PR: preview. main: production.' } },
        { id: 'prev', label: 'Preview env', sub: 'pr-42 URL', icon: '👀', x: 80, y: 360, w: 96, kind: 'store', conc: 6, cap: 12,
          info: { what: 'A temporary site per PR so reviewers click the real thing. Point it at a staging API.' } },
        { id: 'prod', label: 'Production', sub: 'live site', icon: '🌍', x: 280, y: 360, w: 96, kind: 'store', conc: 6, cap: 12,
          info: { what: 'What users see. Keep the previous artifact to roll back.' } },
        { id: 'block', label: 'Blocked', sub: 'fix and re-push', icon: '⛔', x: 296, y: 112, w: 96, kind: 'dlq', queue: true, qmax: 30,
          info: { what: 'A red build. Branch protection prevents merge; nothing reaches users.' } },
      ],
      links: [
        { from: 'push', to: 'build' },
        { from: 'build', to: 'test', label: 'artifact' },
        { from: 'test', to: 'deploy' },
        { from: 'deploy', to: 'prev', w: 3, label: 'PR' },
        { from: 'deploy', to: 'prod', w: 1, label: 'main' },
        { from: 'build', to: 'block', fail: true, label: 'red' },
      ],
      scenarios: [
        { id: 'redtests', label: 'Tests failing', down: ['test'], desc: '<b>The test gate fails.</b> Nothing is deployed; items end in <b>Blocked</b>. A bad change never reaches the preview or production.' },
        { id: 'busy', label: 'Busy Monday x6', load: 6, desc: '<b>Six times more pushes.</b> The build job is the bottleneck and a queue forms. Fix with caches, parallel jobs, bigger runners and cancelling superseded runs.' },
        { id: 'deploydown', label: 'Deploy fails', down: ['deploy'], desc: '<b>The deploy step fails</b> (expired credential, service issue). Production stays on the last good version. Alert on failed deployments.' },
      ],
    },
  ],

  flows: [
    {
      title: 'One visit, DNS to data', diagram: 'path',
      steps: [
        { t: 'The browser asks the CDN', links: ['user>cdn'], d: '<p>DNS points the domain to the CDN. TLS ends at the nearest edge, so the handshake is short even on mobile.</p>' },
        { t: 'index.html is revalidated', links: ['cdn>origin'], d: '<p>The browser sends <code>If-None-Match</code> with the ETag. The edge or origin returns <b>304</b> when unchanged, or the new HTML. This is how a deploy reaches users within seconds.</p>' },
        { t: 'Hashed files come from the edge', links: ['cdn>hit'], d: '<p><code>main-4F2A9C1B.js</code> is <code>immutable</code>: the browser does not even ask again for a year; the edge serves it from memory.</p>', tip: 'DevTools Network: "(disk cache)" or "(memory cache)" shows the browser reused it; the response header <code>x-cache</code> (CDN dependent) shows an edge hit.' },
        { t: 'A public page is server-rendered', links: ['cdn>ssr'], d: '<p>For routes that need SEO or fast first paint the CDN forwards to the SSR server. It renders HTML using the same Angular code, calling the API during render.</p>' },
        { t: 'The server calls the API', links: ['ssr>api', 'api>db'], d: '<p>Data fetched during rendering is serialised into the page (<code>TransferState</code>) so the browser does not repeat the same requests after hydration.</p>' },
        { t: 'Failure handling', links: ['cdn>err'], d: '<p>On a 5xx the app shows an error state with retry. The shell and cached pages remain usable.</p>' },
      ],
    },
    {
      title: 'From commit to production', diagram: 'ci',
      steps: [
        { t: 'Push a branch, open a pull request', links: ['push>build'], d: '<p>The workflow starts. A <code>concurrency</code> group cancels older runs on the same branch.</p>' },
        { t: 'Build and check once', nodes: ['build'], d: '<p><code>npm ci</code>, lint, <code>ng build</code> (budgets inside). The same <code>dist/</code> goes to every later step.</p>' },
        { t: 'Run the gate', links: ['build>test'], d: '<p>Unit tests, optionally e2e on the preview. A failure marks the PR red.</p>', warn: 'Mark these checks as <b>required</b> in branch protection, or the gate can be bypassed.' },
        { t: 'Deploy a preview', links: ['test>deploy', 'deploy>prev'], d: '<p>The preview URL is posted on the PR. Reviewers and e2e tests use the real build.</p>' },
        { t: 'Merge: production', links: ['deploy>prod'], d: '<p>On merge the same artifact goes to production, behind an approval if required. Closing a PR deletes its preview.</p>' },
        { t: 'Red build: blocked', links: ['build>block'], d: '<p>Nothing is deployed; the author is notified and fixes the branch.</p>' },
      ],
    },
  ],

  playground: [
    {
      title: 'Cache headers and stale deployments',
      desc: 'A mini browser-cache simulator. Deploy new versions and click "Visit". Toggle whether <code>index.html</code> is cached for a year and whether file names carry a hash, and find the combinations that leave users on an old version.',
      try: ['no-cache index + hashed names: deploy, visit, always the newest.', 'Tick "index cached 1 year": after a deploy users stay on the old version.', 'Untick hashing: even with a fresh index.html the old app.js is reused.', 'Tick "delete old files" with hashed names and visit with a stale index: 404.'],
      code: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <label><input type="checkbox" [checked]="indexLong()" (change)="indexLong.set(!indexLong())"> index.html cached 1 year (bad)</label><br>
    <label><input type="checkbox" [checked]="hashed()" (change)="hashed.set(!hashed())"> hashed file names (good)</label><br>
    <label><input type="checkbox" [checked]="deleteOld()" (change)="deleteOld.set(!deleteOld())"> delete old files on deploy</label>
    <p>Server version: <b>v{{ server() }}</b></p>
    <button (click)="deploy()">Deploy new version</button>
    <button (click)="visit()">Visit site</button>
    <button (click)="reset()">Clear browser cache</button>
    <ol>@for (l of log(); track $index) { <li>{{ l }}</li> }</ol>
  \`,
})
export class App {
  server = signal(1);
  indexLong = signal(false);
  hashed = signal(true);
  deleteOld = signal(false);
  cache: Record<string, number> = {};
  log = signal<string[]>([]);
  deploy() { this.server.update(v => v + 1); }
  reset() { this.cache = {}; this.log.set([]); }
  visit() {
    const out: string[] = [];
    let html = this.cache['html'];
    if (html && this.indexLong()) out.push('index.html from cache (v' + html + ')');
    else { html = this.server(); this.cache['html'] = html; out.push('index.html from network (v' + html + ')'); }
    const name = this.hashed() ? 'main.v' + html + '.js' : 'main.js';
    if (this.cache[name]) out.push(name + ' from cache, runs v' + this.cache[name]);
    else if (this.hashed() && html !== this.server() && this.deleteOld()) out.push(name + ' 404: old chunk deleted, app breaks');
    else { this.cache[name] = this.hashed() ? html : this.server(); out.push(name + ' from network, runs v' + this.cache[name]); }
    this.log.update(l => [out.join('  |  '), ...l].slice(0, 6));
  }
}` },
    {
      title: 'SPA fallback: which request gets index.html?',
      desc: 'A host-rule simulator. Pick a path and a rule. A correct fallback returns <code>index.html</code> for client-side routes but a real 404 for a missing file; a careless <code>/*</code> rewrite turns missing JavaScript into HTML (the <code>Unexpected token &lt;</code> error).',
      try: ['Request /orders/42 with "no fallback": 404 on refresh.', 'Switch to "rewrite everything": /main-OLD.js returns HTML with status 200.', 'Choose "smart fallback": routes work and missing files are real 404s.', 'Add /api/orders to the list and see how an API path should be excluded.'],
      code: `import { Component, signal, computed } from '@angular/core';

const FILES = ['/index.html', '/main-4F2A9C1B.js', '/styles-5P0RW2TT.css', '/favicon.ico'];
type Rule = 'none' | 'all' | 'smart';

@Component({
  selector: 'app-root',
  template: \`
    <label>Rule
      <select (change)="rule.set($any($event.target).value)">
        <option value="none">no fallback</option>
        <option value="all">rewrite everything to index.html</option>
        <option value="smart" selected>smart fallback</option>
      </select></label>
    <ul>
      @for (r of results(); track r.path) {
        <li>GET <code>{{ r.path }}</code> returns <b>{{ r.status }}</b> {{ r.body }}</li>
      }
    </ul>
  \`,
})
export class App {
  rule = signal<Rule>('smart');
  paths = ['/', '/orders/42', '/main-4F2A9C1B.js', '/main-OLD00000.js', '/api/orders'];
  serve(path: string, rule: Rule) {
    if (path === '/') path = '/index.html';
    if (FILES.includes(path)) return { path, status: 200, body: 'the file' };
    const looksLikeFile = /\\.[a-z0-9]+$/i.test(path) || path.startsWith('/api/');
    if (rule === 'all' || (rule === 'smart' && !looksLikeFile)) return { path, status: 200, body: 'index.html (Angular boots)' };
    return { path, status: 404, body: looksLikeFile ? 'real 404' : 'Not Found: the refresh bug' };
  }
  results = computed(() => this.paths.map(p => this.serve(p, this.rule())));
}` },
    {
      title: 'Blue/green traffic shift and rollback',
      desc: 'Two revisions of the app run side by side. Move the traffic slider to canary the new revision; if its error rate looks bad, roll back with one click. This is the idea behind Container Apps revisions, Cloud Run traffic splitting, and App Service slots.',
      try: ['Move to 10 % and press "Simulate traffic" several times.', 'Mark v2 as buggy (30 % errors): watch the error rate rise with the share of traffic.', 'Press Roll back and see the errors disappear immediately.', 'Think: what would rollback cost if v2 had run a database migration?'],
      code: `import { Component, signal, computed } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <p>Traffic to v2 (new): <b>{{ share() }}%</b></p>
    <input type="range" min="0" max="100" step="10" [value]="share()" (input)="share.set(+$any($event.target).value)">
    <label><input type="checkbox" [checked]="buggy()" (change)="buggy.set(!buggy())"> v2 has a bug (30% errors)</label><br>
    <button (click)="simulate()">Simulate 100 requests</button>
    <button (click)="share.set(0)">Roll back to v1</button>
    <p>v1 served {{ v1() }}, v2 served {{ v2() }}, errors {{ errors() }}</p>
    <p>Error rate: <b>{{ rate() }}%</b> @if (rate() > 5) { <b style="color:#b91c1c">ALERT: roll back</b> }</p>
  \`,
})
export class App {
  share = signal(0);
  buggy = signal(true);
  v1 = signal(0);
  v2 = signal(0);
  errors = signal(0);
  rate = computed(() => {
    const total = this.v1() + this.v2();
    return total ? Math.round((this.errors() / total) * 100) : 0;
  });
  simulate() {
    let a = 0, b = 0, e = 0;
    for (let i = 0; i < 100; i++) {
      if (Math.random() * 100 < this.share()) { b++; if (this.buggy() && Math.random() < 0.3) e++; } else a++;
    }
    this.v1.update(x => x + a); this.v2.update(x => x + b); this.errors.update(x => x + e);
  }
}` },
  ],

  options: {
    intro: 'Where should this Angular app run? Match the host to the <b>rendering model</b> (CSR, prerender, SSR) and to the cloud your team already uses.',
    cols: ['', 'Azure Static Web Apps', 'Firebase Hosting', 'Netlify / Vercel', 'S3 + CloudFront', 'Container Apps / Cloud Run', 'App Service', 'nginx on a VM'],
    rows: [
      ['Best for', 'CSR/prerendered apps with a Functions API, Entra ID sign-in', 'CSR and prerender, quick start', 'Git-driven teams, previews, edge functions', 'Cheap, scalable static with full control', 'SSR and BFF in containers', 'Steady SSR or API + web, slots', 'Predictable cost, full control'],
      ['SSR support', 'Limited, use containers', 'Via Cloud Run / Functions', 'Via adapters', 'Via Lambda/containers behind it', 'Full (your Node image)', 'Full (Node)', 'Full (run Node + nginx)'],
      ['SPA fallback', '<code>navigationFallback</code>', '<code>rewrites</code>', '<code>_redirects</code> / rewrites', 'Custom error responses', 'Your nginx / Node server', 'Server code / web.config', '<code>try_files</code>'],
      ['Preview per PR', 'Yes', 'Preview channels', 'Yes', 'Build your own', 'Revisions, own pipeline', 'Slots', 'No'],
      ['Scale to zero', 'n/a (static)', 'n/a (static)', 'Yes', 'n/a (static)', 'Yes', 'No', 'No'],
      ['Rollback', 'Redeploy earlier commit', 'Roll back a release in console', 'Publish an earlier deploy', 'Re-upload previous build, invalidate', 'Shift traffic to previous revision', 'Slot swap', 'Switch symlink / restore'],
      ['Effort to operate', 'Low', 'Low', 'Low', 'Medium', 'Medium', 'Medium', 'High'],
    ],
    best: [
      { name: 'Static host + CDN (recommended default for CSR)', when: 'An authenticated app or dashboard with a separate API. SWA if you are on Azure, Firebase Hosting or Netlify otherwise.' },
      { name: 'Container platform (recommended for SSR)', when: 'Public pages need SSR; you want revisions and scale rules. Put a CDN in front for <code>/browser</code> assets.' },
      { name: 'App Service', when: 'Your estate already runs on it, steady traffic, slot-based releases.' },
      { name: 'S3 + CloudFront', when: 'You want the lowest per-GB cost and full header control, and have IaC to manage it.' },
      { name: 'nginx on a VM', when: 'On-premises or regulated environments with fixed capacity.' },
    ],
  },
  decide: {
    title: 'Where should I host this Angular app?', start: 'q1',
    nodes: {
      q1: { q: 'Do you need server rendering (SEO pages, fast first paint on slow devices)?', a: [['Yes', 'q2'], ['No, a client-side or prerendered app', 'q3']] },
      q2: { q: 'Is traffic spiky or low most of the day?', a: [['Yes', 'rContainer'], ['No, steady', 'rAppService']] },
      q3: { q: 'Are you standardised on Azure with Entra ID sign-in?', a: [['Yes', 'rSwa'], ['No', 'q4']] },
      q4: { q: 'Do you want zero infrastructure work?', a: [['Yes', 'rNetlify'], ['No, lowest cost and full control', 'rCloudFront']] },
      rContainer: { r: 'Container Apps / Cloud Run with a CDN in front', why: 'Scale to zero, revisions for blue/green, pay per use. Serve <code>/browser</code> from the CDN.' },
      rAppService: { r: 'App Service (Linux, Node) with slots', why: 'Predictable cost and slot swaps for safe releases.' },
      rSwa: { r: 'Azure Static Web Apps', why: 'Free to start, GitHub previews, built-in Entra ID auth and an optional Functions API.' },
      rNetlify: { r: 'Netlify, Firebase Hosting or Vercel', why: 'Git push to deploy, previews and a global CDN with minimal configuration.' },
      rCloudFront: { r: 'Object storage + CDN (S3 + CloudFront, Blob + Front Door)', why: 'Cheapest bandwidth, full header control; manage it with Infrastructure as Code.' },
    },
  },

  cost: {
    intro: 'Rough monthly <b>hosting</b> cost to serve an Angular app. Prices are approximate pay-as-you-go list prices (editable, USD; use the currency switch for INR); they change, so verify before deciding. Static options only serve files; the SSR options also run a Node server (assumed one server-rendered request per visit, about 60 ms of CPU each, an average 0.5 vCPU / 1 GiB container). The API and database are not included.',
    inputs: [
      { id: 'visits', label: 'Visits per month', min: 1000, max: 20000000, val: 100000, log: true, unit: '/month' },
      { id: 'mb', label: 'Data per visit (first load average)', min: 0.2, max: 5, val: 0.9, unit: 'MB' },
      { id: 'ssr', label: 'Server-rendered requests per visit', min: 0, max: 5, val: 1, unit: 'req' },
    ],
    plans: [
      { name: 'Azure Static Web Apps', note: 'Free below ~100 GB, else Standard', items: [
        { label: 'Standard plan (needed above ~100 GB/month)', unit: 'app-month', price: 9, qty: v => (v.visits * v.mb / 1024 > 100 ? 1 : 0) },
        { label: 'Bandwidth above 100 GB (Standard)', note: 'about', unit: 'GB', price: 0.15, qty: v => Math.max(0, v.visits * v.mb / 1024 - 100) },
      ] },
      { name: 'Firebase Hosting (Blaze)', note: 'static, pay as you go', items: [
        { label: 'Storage (about 0.05 GB of builds)', unit: 'GB', price: 0.026, qty: v => 0.05 },
        { label: 'Transfer above ~10 GB free', note: 'about', unit: 'GB', price: 0.15, qty: v => Math.max(0, v.visits * v.mb / 1024 - 10) },
      ] },
      { name: 'S3 + CloudFront', note: 'static, bandwidth from CDN', items: [
        { label: 'CloudFront transfer above 1 TB free tier', note: 'about; varies by region', unit: 'GB', price: 0.085, qty: v => Math.max(0, v.visits * v.mb / 1024 - 1024) },
        { label: 'HTTPS requests (about 12 requests per visit)', note: 'about 1 million free', unit: 'million', price: 1.0, qty: v => Math.max(0, v.visits * 12 / 1e6 - 10) },
        { label: 'S3 storage + requests (small)', unit: 'month', price: 0.5, qty: v => 1 },
      ] },
      { name: 'Azure Container Apps (SSR)', note: 'consumption, scale to zero', items: [
        { label: 'Requests above 2M free', unit: 'million', price: 0.4, qty: v => Math.max(0, v.visits * v.ssr / 1e6 - 2) },
        { label: 'vCPU-seconds above 180k free', unit: 'vCPU-s', price: 0.000024, qty: v => Math.max(0, v.visits * v.ssr * 0.06 * 0.5 - 180000) },
        { label: 'Memory GiB-seconds above 360k free', unit: 'GiB-s', price: 0.000003, qty: v => Math.max(0, v.visits * v.ssr * 0.06 * 1 - 360000) },
        { label: 'Container registry (Basic)', unit: 'month', price: 5, qty: v => 1 },
        { label: 'Egress above 100 GB', note: 'about', unit: 'GB', price: 0.087, qty: v => Math.max(0, v.visits * v.mb / 1024 - 100) },
      ] },
      { name: 'Azure App Service (SSR)', note: 'Linux B1, always on', items: [
        { label: 'B1 Linux plan (about)', unit: 'month', price: 13, qty: v => Math.max(1, Math.ceil(v.visits * v.ssr / 2.5e6)) },
        { label: 'Egress above 100 GB', note: 'about', unit: 'GB', price: 0.087, qty: v => Math.max(0, v.visits * v.mb / 1024 - 100) },
      ] },
    ],
    tips: [
      'For static sites bandwidth dominates. Cut it first: smaller bundles, lazy routes, modern image formats, Brotli, long cache lifetimes on hashed files.',
      'A good CDN cache-hit ratio makes SSR cheaper: cache anonymous HTML with a short <code>s-maxage</code> and let the origin handle the rest.',
      'Free plans have quotas and terms (for example non-commercial use on some hobby plans). Read them before launching a business site.',
      'The API, database and observability usually cost more than front-end hosting; budget them separately.',
      'Set budget alerts in the cloud cost tool so a bot crawl or viral post does not become a surprise bill.',
    ],
  },

  build: {
    intro: 'Ship an Angular app three ways: a static Azure Static Web Apps deployment with GitHub Actions, a Docker + nginx image with runtime config, and an SSR container. The same hardening applies everywhere: fallback, cache headers, runtime config, stale-chunk recovery, rollback.',
    arch: 'GitHub repo → Actions (lint, test, build once) → artifact → Static Web Apps (production + preview per PR) or container registry → container platform (revisions).',
    steps: [
      { t: 'Build locally and test the real output', d: 'Serve the production output with any static server and refresh a deep link. This catches fallback and base-href mistakes before CI does.',
        shell: 'ng build\nnpx http-server dist/shop/browser -p 8080 --proxy http://localhost:8080?   # SPA fallback: unknown paths return index.html\n# open http://localhost:8080/orders/42 and refresh' },
      { t: 'Static Web Apps config', d: 'Put <code>staticwebapp.config.json</code> in <code>public/</code> so it is copied to the build output. It provides SPA fallback, cache headers and security headers.',
        config: '{\n  "navigationFallback": {\n    "rewrite": "/index.html",\n    "exclude": ["/api/*", "/*.{js,css,png,jpg,gif,svg,ico,webp,json,woff2,map}"]\n  },\n  "routes": [\n    { "route": "/index.html", "headers": { "cache-control": "no-cache" } },\n    { "route": "/config.json", "headers": { "cache-control": "no-store" } },\n    { "route": "/*.js", "headers": { "cache-control": "public, max-age=31536000, immutable" } },\n    { "route": "/*.css", "headers": { "cache-control": "public, max-age=31536000, immutable" } }\n  ],\n  "globalHeaders": {\n    "X-Content-Type-Options": "nosniff",\n    "Referrer-Policy": "strict-origin-when-cross-origin"\n  }\n}' },
      { t: 'GitHub Actions: gates, build once, deploy', d: 'Required checks protect <code>main</code>. The deploy action uploads the already built folder; a second job closes the preview when the PR closes. The token is stored as a repository secret.',
        code: 'name: ci-cd\non:\n  push: { branches: [main] }\n  pull_request: { types: [opened, synchronize, reopened, closed], branches: [main] }\nconcurrency:\n  group: swa-${{ github.ref }}\n  cancel-in-progress: true\njobs:\n  build_and_deploy:\n    if: github.event_name == \'push\' || github.event.action != \'closed\'\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with: { node-version: 22, cache: npm }\n      - uses: actions/cache@v4\n        with: { path: .angular/cache, key: ng-${{ hashFiles(\'package-lock.json\') }} }\n      - run: npm ci\n      - run: npx ng lint\n      - run: npx ng test --watch=false\n      - run: npx ng build\n      - uses: Azure/static-web-apps-deploy@v1\n        with:\n          azure_static_web_apps_api_token: ${{ secrets.AZURE_STATIC_WEB_APPS_API_TOKEN }}\n          repo_token: ${{ secrets.GITHUB_TOKEN }}\n          action: upload\n          app_location: dist/shop/browser\n          skip_app_build: true\n  close_preview:\n    if: github.event_name == \'pull_request\' && github.event.action == \'closed\'\n    runs-on: ubuntu-latest\n    steps:\n      - uses: Azure/static-web-apps-deploy@v1\n        with:\n          azure_static_web_apps_api_token: ${{ secrets.AZURE_STATIC_WEB_APPS_API_TOKEN }}\n          action: close' },
      { t: 'Azure DevOps pipeline (alternative)', d: 'The same stages as YAML for Azure Pipelines. Publish the build output as a pipeline artifact and deploy that exact artifact from a deployment job in an environment (add approvals on the environment).',
        code: 'trigger: [main]\npool: { vmImage: ubuntu-latest }\nstages:\n- stage: build\n  jobs:\n  - job: build\n    steps:\n    - task: NodeTool@0\n      inputs: { versionSpec: \'22.x\' }\n    - script: npm ci\n    - script: npx ng lint\n    - script: npx ng test --watch=false\n    - script: npx ng build\n    - publish: dist/shop/browser\n      artifact: web\n- stage: deploy_prod\n  dependsOn: build\n  jobs:\n  - deployment: prod\n    environment: shop-prod   # approvals and checks live on the environment\n    strategy:\n      runOnce:\n        deploy:\n          steps:\n          - download: current\n            artifact: web\n          - script: echo "upload $(Pipeline.Workspace)/web to the host here"' },
      { t: 'Docker + nginx with runtime config', d: 'One image for all environments. An entrypoint script in <code>/docker-entrypoint.d/</code> renders <code>config.json</code> from a template with <code>envsubst</code> and the container environment at start.',
        shell: 'docker build -t shop-web:1.0.0 .\ndocker run --rm -p 8080:80 -e API_URL=https://api-stg.shop.example shop-web:1.0.0\ncurl -I http://localhost:8080/index.html          # cache-control: no-cache\ncurl -I http://localhost:8080/main-XXXX.js        # cache-control: immutable\ncurl -I http://localhost:8080/orders/42           # 200, index.html (fallback)' },
      { t: 'SSR container to a container platform', d: 'Add SSR, build the Node image shown in Read, push it and deploy. Container Apps keeps previous revisions so rollback is a traffic switch.',
        shell: 'ng add @angular/ssr\nng build                     # browser + server output\ndocker build -t shop-ssr:1.0.0 -f Dockerfile.ssr .\n\n# Azure Container Apps (example)\naz group create -n rg-shop-web-prod -l centralindia\naz containerapp up -n ca-shop-web -g rg-shop-web-prod --image <registry>/shop-ssr:1.0.0 --target-port 4000 --ingress external\n\n# rollback: send all traffic to the previous revision\naz containerapp revision list -n ca-shop-web -g rg-shop-web-prod -o table\naz containerapp ingress traffic set -n ca-shop-web -g rg-shop-web-prod --revision-weight <previous-revision>=100' },
      { t: 'Recover from stale chunks and tag releases', d: 'Add the navigation error handler from Read and send the release id (commit SHA) with every error event so you know which version failed.',
        code: '// app.config.ts\nprovideRouter(routes, withNavigationErrorHandler(({ error }) => {\n  const msg = String((error as Error)?.message ?? error);\n  if (/dynamically imported module|Loading chunk/i.test(msg) && !sessionStorage.getItem(\'chunk-reload\')) {\n    sessionStorage.setItem(\'chunk-reload\', \'1\');\n    location.reload();\n  }\n}))' },
    ],
    verify: [
      'A deep link such as <code>/orders/42</code> works after refresh, and a missing <code>.js</code> returns a real 404, not HTML.',
      'Network tab: hashed files show <code>cache-control: ... immutable</code>; <code>index.html</code> shows <code>no-cache</code>; <code>config.json</code> shows <code>no-store</code>.',
      'Opening a pull request creates a preview URL; closing the PR removes it; a failing test blocks the merge.',
      'Rolling back (previous revision or previous artifact) is documented and has been tested in staging.',
    ],
  },

  pitfalls: [
    { t: '404 on refresh', symptom: 'Opening <code>/orders/42</code> directly shows "Not Found", but navigating inside the app works.', cause: 'The host has no SPA fallback.', fix: 'Configure fallback (SWA <code>navigationFallback</code>, nginx <code>try_files</code>, rewrites), excluding real files and API paths.' },
    { t: 'Unexpected token "<"', symptom: 'White screen; console shows a JavaScript syntax error at character 1.', cause: 'A missing <code>.js</code> file was answered by the fallback with index.html.', fix: 'Exclude files and assets from the fallback so missing files return 404; check <code>--base-href</code>.' },
    { t: 'Users stuck on an old version', symptom: 'Fixes are deployed but some users see the old app for days.', cause: 'index.html cached with a long lifetime, or a service worker serving the old shell.', fix: '<code>no-cache</code> for index.html; hashed names for the rest; for the service worker provide an update prompt via <code>SwUpdate</code>.' },
    { t: 'Failed to fetch dynamically imported module', symptom: 'After a deploy, lazy routes fail for users who had the app open.', cause: 'Old chunks were deleted while an old index.html is still in the tab.', fix: 'Keep previous assets for several days; reload once on navigation error.' },
    { t: 'Wrong base href', symptom: 'Assets 404 when hosted under <code>/shop/</code>, or router links drop the prefix.', cause: '<code>baseHref</code> not set at build time (or index.html <code>&lt;base href&gt;</code> wrong).', fix: 'Build with <code>--base-href /shop/</code> and test the built folder under that path.' },
    { t: 'nginx drops security headers', symptom: 'CSP header missing on some responses.', cause: '<code>add_header</code> in a <code>location</code> replaces the server-level ones.', fix: 'Repeat headers per location or include a shared snippet.' },
    { t: 'Preview environments using production data', symptom: 'A reviewer changes real records from a PR preview.', cause: 'Previews use the production API.', fix: 'Point previews to a staging API through runtime config.' },
    { t: 'SSR cold start and timeouts', symptom: 'First request after idle takes seconds, or the CDN returns 504.', cause: 'Scale to zero; slow upstream API inside the render.', fix: 'Keep one replica warm, set render and API timeouts below the CDN timeout, and cache anonymous HTML.' },
    { t: 'Serverless surprise bill', symptom: 'Costs jump after a bot crawl.', cause: 'Uncached SSR, no limits or alerts.', fix: 'Cache at the CDN, rate-limit, set budgets and alerts.' },
  ],

  checklist: [
    'The production build is served locally and tested on a deep link and a missing file (real 404).',
    'Hashed files are <code>immutable, max-age=1 year</code>; <code>index.html</code> is <code>no-cache</code>; <code>config.json</code> is <code>no-store</code>.',
    'No secrets in the bundle or <code>config.json</code>; environment values come from runtime config.',
    'CI runs lint, tests and a budgeted build on every pull request; required checks are enforced.',
    'Build once; the same artifact is promoted to every environment.',
    'Every PR gets a preview environment pointing at a staging API.',
    'Security headers (CSP, nosniff, referrer policy) are set at the host or CDN, for every location.',
    'Old hashed assets are kept for days; the router reloads once on a stale chunk error.',
    'Errors and Web Vitals go to a monitoring tool with the release id; alerts exist for error rate and availability.',
    'Rollback is documented and rehearsed (previous revision, slot or artifact); cost alerts and budgets are on.',
  ],
  quiz: [
    { q: 'Which Cache-Control is best for <code>main-4F2A9C1B.js</code>?', a: ['no-store', 'no-cache', 'public, max-age=31536000, immutable', 'max-age=60'], c: 2, why: 'The hash changes with content, so the file at that URL never changes and can be cached for a year.' },
    { q: 'Why does a SPA host need a fallback rule?', a: ['To compress files', 'To return index.html for client-side routes on refresh', 'To enable HTTPS', 'To run the compiler'], c: 1, why: 'The server sees /orders/42 and has no file for it; index.html lets Angular boot and route.' },
    { q: 'Which Cache-Control fits <code>index.html</code>?', a: ['immutable, 1 year', 'no-cache (revalidate each time)', 'public, max-age=31536000', 'none; a hash is added'], c: 1, why: 'It points to the newest hashed files, so it must be revalidated; a 304 keeps it cheap.' },
    { q: 'Users get "Failed to fetch dynamically imported module" after a deploy. Best fix?', a: ['Set index.html max-age to 1 year', 'Keep old assets for a while and reload once on the error', 'Remove code splitting', 'Disable HTTPS'], c: 1, why: 'Old tabs reference deleted chunks; retaining them and recovering with a reload gets the new index.html.' },
    { q: 'Which hosting is the natural home for Angular SSR with spiky traffic?', a: ['A static website container only', 'A container platform with scale rules and a CDN in front', 'GitHub Pages', 'A USB stick'], c: 1, why: 'SSR needs a Node process; container platforms scale it and keep revisions for rollback.' },
    { q: 'What is the safest rollback?', a: ['Edit files on the server', 'Shift traffic to the previous revision or redeploy the last good artifact', 'Delete the CDN', 'Wait for caches to expire'], c: 1, why: 'Known-good artifacts or revisions are fast and repeatable.' },
    { q: 'Why upload <code>index.html</code> last during a deploy?', a: ['Alphabetical order', 'So no visitor receives an index.html that references files not yet uploaded', 'To save bandwidth', 'Hosts require it'], c: 1, why: 'The new hashed files must exist before anything points to them.' },
    { q: 'How do you keep one Docker image for staging and production?', a: ['Build twice with different flags', 'Load runtime config (config.json) written at start or deploy time', 'Hard-code URLs in main.ts', 'Use two Dockerfiles'], c: 1, why: 'Build once, vary only the small non-secret config.' },
  ],
  related: ['build-tooling', 'rendering-approaches', 'hydration', 'performance', 'security', 'case-portal'],
});
