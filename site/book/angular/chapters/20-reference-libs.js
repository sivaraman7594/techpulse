/* Part 20 (reference): ecosystem directory and RxJS operator catalog. */
(function () {
  var NPM = 'https://www.npmjs.com/package/';
  var A = 'Active', M = 'Maintenance', D = 'Deprecated', V = 'Verify';
  var items = [];
  // L(category, dev, rows) ; row = [name, pkg, status, licence, short, use, avoid, alt, see, link?]
  function L(cat, dev, rows) {
    rows.forEach(function (r) {
      var pkg = r[1], install = '', name = '';
      if (pkg !== '-') {
        if (/^(ng add|npx) /.test(pkg)) { install = pkg; name = pkg.split(' ').pop(); }
        else { name = pkg.split(' ')[0]; install = 'npm i ' + (dev ? '-D ' : '') + pkg; }
      }
      var o = { name: r[0], short: r[4], cat: cat, status: r[2], licence: r[3], purpose: r[4], use: r[5], avoid: r[6], alt: r[7] };
      if (install) o.code = install;
      if (r[8]) o.see = r[8];
      var lk = r[9] || (name ? NPM + name : '');
      if (lk) o.link = lk;
      items.push(o);
    });
  }

  L('State management', false, [
    ['NgRx Store', '@ngrx/store', A, 'MIT', 'Redux-style global store: actions, reducers, memoised selectors, built on RxJS.', 'Large apps, many teams, you want one traceable flow of actions and time-travel debugging.', 'Small apps or purely local state; the ceremony is heavy.', 'NGXS, Elf, NgRx SignalStore, a signals service', 'state-libraries'],
    ['NgRx Effects', '@ngrx/effects', A, 'MIT', 'Side effects (HTTP, storage) as RxJS streams that react to dispatched actions.', 'You already use NgRx Store and need async work outside reducers.', 'No Store in the app; use a service or resource() instead.', 'Plain services, SignalStore rxMethod', 'state-libraries'],
    ['NgRx Entity', '@ngrx/entity', A, 'MIT', 'Adapter that stores collections as id map plus ordered ids, with CRUD helpers.', 'Lists of records by id (orders, users) inside Store or SignalStore.', 'Tiny lists where a plain array is fine.', 'Hand-written reducers', 'state-libraries'],
    ['NgRx Router Store', '@ngrx/router-store', A, 'MIT', 'Connects the Angular Router to the Store so route params become selectors.', 'You select state by route params inside NgRx.', 'No NgRx; read ActivatedRoute or inject route inputs.', 'withComponentInputBinding', 'routing'],
    ['NgRx Store DevTools', '@ngrx/store-devtools', A, 'MIT', 'Connects Store to the Redux DevTools browser extension (time travel, action log).', 'Debugging NgRx state in development.', 'Production builds; set logOnly or omit.', 'Angular DevTools (components only)', 'state-libraries'],
    ['NgRx SignalStore', '@ngrx/signals', A, 'MIT', 'Signal-based store built from features: withState, withComputed, withMethods, withHooks.', 'New code that wants a lightweight, signal-native store with optional structure.', 'You need a global action log across many teams (Store fits better).', 'NgRx Store, Elf, service with signals', 'state-libraries'],
    ['NgRx ComponentStore', '@ngrx/component-store', V, 'MIT', 'Small store scoped to a component or feature, with updaters and effects.', 'Existing code that already uses it.', 'New code: SignalStore is the usual recommendation; check the NgRx docs for current status.', 'SignalStore', 'state-libraries'],
    ['NgRx Data', '@ngrx/data', V, 'MIT', 'Convention-based entity data access on top of Store, Effects and Entity.', 'Legacy CRUD-heavy apps already using it.', 'New projects; usage has declined, check current status.', 'TanStack Query, httpResource, SignalStore', 'data-patterns'],
    ['NgRx Operators', '@ngrx/operators', A, 'MIT', 'Helper RxJS operators such as tapResponse for safe effect handlers.', 'Handling success and error in effects or rxMethod without killing the stream.', 'You do not use NgRx.', 'catchError inside the inner pipe', 'rxjs'],
    ['NgRx ESLint plugin', '@ngrx/eslint-plugin', A, 'MIT', 'Lint rules that catch common NgRx mistakes (effects, selectors, actions).', 'Teams using NgRx.', 'No NgRx.', 'Manual review', 'state-libraries'],
    ['NgRx Toolkit', '@angular-architects/ngrx-toolkit', A, 'MIT', 'Community extras for SignalStore (DevTools integration, redux-style helpers, storage).', 'You use SignalStore and want extra features.', 'Basic stores; keep dependencies small.', 'Custom signalStoreFeature', 'state-libraries'],
    ['NGXS', '@ngxs/store', A, 'MIT', 'Class and decorator based store with states, actions and selectors, less boilerplate than Redux.', 'Teams that like classes and decorators and want an NgRx alternative.', 'You want signal-first stores with minimal code.', 'NgRx, Elf', 'state-libraries'],
    ['NGXS plugins', '@ngxs/storage-plugin @ngxs/router-plugin @ngxs/form-plugin', A, 'MIT', 'Official plugins for persisting state, syncing router and forms to the store.', 'You already use NGXS.', 'No NGXS.', 'Hand-written persistence', 'state-libraries'],
    ['Elf', '@ngneat/elf', A, 'MIT', 'Small reactive store built on RxJS with tree-shakeable features (entities, requests status).', 'You want a light store with a functional API.', 'You want a huge ecosystem or enforced structure.', 'SignalStore, NGXS', 'state-libraries'],
    ['Akita', '@datorama/akita', D, 'Apache-2.0', 'Older store with queries and entities; the author moved on to Elf.', 'Only to maintain an existing app.', 'New code. Plan a migration to SignalStore or Elf.', 'Elf, SignalStore', 'state-libraries'],
    ['TanStack Query (Angular)', '@tanstack/angular-query-experimental', A, 'MIT', 'Server-state cache: queries, mutations, background refetch, signals API. Package name contains experimental.', 'Lots of GET data that needs caching, retries, invalidation, optimistic updates.', 'Client-only UI state.', 'httpResource, NgRx Data, services with shareReplay', 'data-patterns'],
    ['RxAngular State', '@rx-angular/state', V, 'MIT', 'Reactive local state helper from the RxAngular toolbox.', 'Existing RxAngular users.', 'New code that can use signals directly.', 'Signals, SignalStore', 'state-libraries'],
    ['RxAngular Template', '@rx-angular/template', V, 'MIT', 'Rx-first template directives (rxLet, rxFor) built for non-blocking rendering.', 'Very large lists in zone-based apps.', 'Zoneless or signal apps: built-in @for and signals cover most needs.', 'Built-in control flow, CDK virtual scroll', 'performance'],
    ['TanStack Store', '@tanstack/angular-store', V, 'MIT', 'Tiny framework-agnostic store with Angular bindings.', 'Sharing a store across frameworks.', 'A single Angular app; signals are enough.', 'signal(), SignalStore', 'state-libraries'],
    ['ngrx-forms', 'ngrx-forms', M, 'MIT', 'Keeps form state in the NgRx Store.', 'Forms that must be fully time-travelled in NgRx.', 'Most forms; reactive or signal forms are simpler.', 'Reactive Forms, Signal Forms', 'forms-approaches'],
    ['Immer', 'immer', A, 'MIT', 'Write immutable updates as if mutating a draft; works with any store or signal.set.', 'Deeply nested state updates.', 'Flat state where spread is clear.', 'Spread syntax, structuredClone', 'state-services'],
    ['Signals service pattern', '-', A, 'Part of Angular', 'A root service holding signal() and computed() plus methods; no library.', 'Most apps. Start here before adding a library.', 'Cross-team traceability needs.', 'SignalStore, NgRx Store', 'state-services', 'https://angular.dev/guide/signals'],
    ['rxjs-interop', '-', A, 'Part of Angular', 'toSignal, toObservable, takeUntilDestroyed, rxResource, outputFromObservable.', 'Bridging RxJS streams and signals.', 'Nothing to avoid; just avoid converting back and forth in loops.', 'Manual subscribe', 'rxjs-interop', 'https://angular.dev/ecosystem/rxjs-interop'],
  ]);

  L('UI kits & components', false, [
    ['Angular Material', 'ng add @angular/material', A, 'MIT', 'Official Material Design components with theming and accessibility built in.', 'Business apps that want an official, well-tested kit.', 'Highly custom brand design that fights Material.', 'PrimeNG, Taiga UI, Spartan', 'ui-libraries'],
    ['Angular CDK', '@angular/cdk', A, 'MIT', 'Behaviour toolkit without styling: overlay, a11y, drag-drop, virtual scroll, portal, table.', 'Building your own design system.', 'Nothing; it is the base layer.', 'Spartan brain, Angular Aria', 'ui-libraries'],
    ['Material date adapters', '@angular/material-moment-adapter @angular/material-luxon-adapter @angular/material-date-fns-adapter', A, 'MIT', 'Date adapters for the Material datepicker.', 'Datepicker with a date library of your choice.', 'Native Date is enough.', 'Native adapter', 'ui-libraries'],
    ['PrimeNG', 'primeng', A, 'MIT', 'Very large component suite (tables, trees, charts, forms) with themes and a design-token system.', 'Data-heavy admin apps needing many ready components.', 'You need a minimal bundle or strict Material look.', 'Angular Material, NG-ZORRO', 'ui-libraries'],
    ['PrimeIcons', 'primeicons', A, 'MIT', 'Icon font used by PrimeNG.', 'Using PrimeNG.', 'Other kits; use SVG icons.', 'ng-icons', 'ui-libraries'],
    ['Taiga UI', '@taiga-ui/core @taiga-ui/kit', A, 'Apache-2.0', 'Modular UI kit with many components and good tree-shaking.', 'Apps wanting a modern, complete kit outside Material.', 'You need a long hiring pool for the kit.', 'PrimeNG, Angular Material', 'ui-libraries'],
    ['Spartan UI', '@spartan-ng/brain', A, 'MIT', 'Accessible unstyled primitives (brain) plus Tailwind styled helmet, shadcn style, copy into your repo.', 'Custom-branded design systems with Tailwind.', 'You want zero-effort drop-in components.', 'CDK + Tailwind, Taiga UI', 'ui-libraries'],
    ['NG-ZORRO', 'ng-zorro-antd', A, 'MIT', 'Angular implementation of Ant Design.', 'Enterprise dashboards in the Ant Design style.', 'Different visual language needed.', 'PrimeNG, Material', 'ui-libraries'],
    ['Clarity', '@clr/angular', V, 'MIT', 'Enterprise design system with Angular components and icons.', 'Admin tools in that visual style.', 'Consumer-facing branded sites.', 'Material, PrimeNG', 'ui-libraries'],
    ['Ionic Framework', '@ionic/angular', A, 'MIT', 'Mobile-style UI components that run in browser and native shells via Capacitor.', 'Cross-platform mobile apps with Angular skills.', 'Desktop-first dashboards.', 'NativeScript, Angular Material', 'ui-libraries'],
    ['Kendo UI for Angular', '@progress/kendo-angular-grid', A, 'Commercial', 'Commercial suite: grid, scheduler, charts, editors, with support.', 'Budget for licences and need vendor support.', 'Free-only constraints.', 'AG Grid, PrimeNG, Syncfusion', 'ui-libraries'],
    ['DevExtreme (Angular)', 'devextreme-angular', A, 'Commercial', 'Commercial components with strong data grid, pivot and charts.', 'Data-entry apps and vendor support.', 'Free-only constraints.', 'Kendo, Syncfusion', 'ui-libraries'],
    ['Syncfusion Angular', '@syncfusion/ej2-angular-grids', A, 'Commercial (community licence for small teams)', 'Large commercial suite; check community licence terms.', 'Need many specialised widgets quickly.', 'You must avoid licence tracking.', 'Kendo, DevExtreme', 'ui-libraries'],
    ['Ignite UI for Angular', 'igniteui-angular', V, 'Commercial / MIT split, check', 'Component suite with grid, charts and layouts.', 'Existing users.', 'Unclear licence fit.', 'Kendo, PrimeNG', 'ui-libraries'],
    ['ng-bootstrap', '@ng-bootstrap/ng-bootstrap', A, 'MIT', 'Bootstrap components written natively in Angular (no jQuery).', 'You already use Bootstrap CSS.', 'Need rich enterprise widgets.', 'ngx-bootstrap', 'ui-libraries'],
    ['ngx-bootstrap', 'ngx-bootstrap', M, 'MIT', 'Another Bootstrap component library for Angular.', 'Existing apps using it.', 'New projects; compare ng-bootstrap.', 'ng-bootstrap', 'ui-libraries'],
    ['Nebular', '@nebular/theme', M, 'MIT', 'Theme system and components from an earlier era; slower release pace.', 'Maintaining an existing app.', 'New projects.', 'Material, Taiga UI', 'ui-libraries'],
    ['Carbon for Angular', 'carbon-components-angular', A, 'Apache-2.0', 'Angular components for the Carbon design system.', 'Apps that follow Carbon design.', 'Different design language.', 'Clarity', 'ui-libraries'],
    ['Angular Material Extensions', '@ng-matero/extensions', V, 'MIT', 'Extra Material-style components (select, datetimepicker, grid).', 'Missing pieces in Material.', 'You can compose with CDK.', 'PrimeNG', 'ui-libraries'],
    ['Tailwind CSS', 'tailwindcss', A, 'MIT', 'Utility-first CSS; official Angular guide exists.', 'Fast custom styling with design tokens.', 'Team prefers component-scoped CSS only.', 'Component styles, Sass', 'styling'],
    ['daisyUI', 'daisyui', A, 'MIT', 'Tailwind plugin that adds semantic component classes.', 'Tailwind projects wanting quick components.', 'Non-Tailwind projects.', 'Spartan, hand-written', 'styling'],
    ['Angular Aria', '@angular/aria', V, 'MIT', 'Headless accessible patterns from the Angular team. Check angular.dev for current status.', 'Building accessible custom widgets.', 'You need styled components today.', 'CDK a11y, Spartan brain', 'accessibility', 'https://angular.dev'],
    ['Lucide Angular', 'lucide-angular', A, 'ISC', 'Lucide SVG icons as Angular components.', 'Consistent line icons with small bundles.', 'Need brand icon sets.', 'ng-icons', 'ui-libraries'],
    ['ng-icons', '@ng-icons/core @ng-icons/lucide', A, 'MIT', 'Icon toolkit with many sets (Lucide, Heroicons, Bootstrap) loaded on demand.', 'Choosing icon sets and tree-shaking them.', 'Single custom SVG sprite.', 'lucide-angular, mat-icon', 'ui-libraries'],
    ['Angular Material icons font', 'material-icons', A, 'Apache-2.0', 'Icon font used by MatIcon.', 'Quick Material icon use.', 'Bundle-size sensitive apps; prefer SVG icons.', 'SVG registry, ng-icons', 'ui-libraries'],
    ['ng-select', '@ng-select/ng-select', A, 'MIT', 'Select, multiselect and typeahead component with virtual scroll.', 'Searchable dropdowns outside a full kit.', 'Already in a kit with its own select.', 'mat-select, p-select', 'forms-approaches'],
    ['ngx-sonner', 'ngx-sonner', V, 'MIT', 'Toast notifications port of the Sonner library.', 'Modern stacked toasts.', 'Kit already has toasts.', 'ngx-toastr, hot-toast', 'ui-libraries'],
    ['ngx-skeleton-loader', 'ngx-skeleton-loader', A, 'MIT', 'Skeleton placeholders while data loads.', 'Perceived-speed loading states.', 'Your kit has skeletons.', 'CSS shimmer', 'ui-libraries'],
    ['ngx-spinner', 'ngx-spinner', A, 'MIT', 'Loading overlays and spinners.', 'Quick spinners.', 'Prefer skeletons or inline progress.', 'mat-progress-spinner', 'ui-libraries'],
  ]);

  L('Grids, charts & maps', false, [
    ['AG Grid', 'ag-grid-angular ag-grid-community', A, 'MIT (Community) / Commercial (Enterprise)', 'High-performance data grid: sorting, grouping, virtual rows, Excel-like features in Enterprise.', 'Big tables, pivoting, inline editing.', 'Simple tables; use mat-table or plain HTML.', 'PrimeNG Table, TanStack Table, Kendo Grid', 'ui-libraries'],
    ['TanStack Table (Angular)', '@tanstack/angular-table', A, 'MIT', 'Headless table logic (sorting, filter, pagination) with your own markup.', 'Fully custom table UI.', 'You want a ready table.', 'AG Grid, mat-table', 'ui-libraries'],
    ['Angular Material Table', '@angular/material', A, 'MIT', 'mat-table on top of CDK table with sort and paginator.', 'Standard business tables.', 'Thousands of rows with pivoting.', 'AG Grid', 'ui-libraries'],
    ['ngx-datatable', '@swimlane/ngx-datatable', M, 'MIT', 'Older flexible data table with virtual scroll.', 'Existing apps.', 'New code; consider alternatives.', 'AG Grid, TanStack Table', 'ui-libraries'],
    ['Handsontable', '@handsontable/angular-wrapper', A, 'Commercial / non-commercial licence, check', 'Spreadsheet-like editable grid.', 'Excel-style data entry.', 'Free commercial use needed.', 'AG Grid Enterprise', 'ui-libraries'],
    ['ngx-charts', '@swimlane/ngx-charts', M, 'MIT', 'Declarative SVG charts built with Angular and D3.', 'Simple charts in Angular style.', 'Very large datasets or canvas speed.', 'ngx-echarts, ng2-charts', 'ui-libraries'],
    ['ng2-charts', 'ng2-charts chart.js', A, 'MIT', 'Angular wrapper for Chart.js (canvas).', 'Common bar, line, pie charts.', 'Complex interactive visualisation.', 'ngx-echarts, ApexCharts', 'ui-libraries'],
    ['Chart.js', 'chart.js', A, 'MIT', 'Canvas chart library used directly or via ng2-charts.', 'Lightweight charts.', 'Heavy interaction.', 'ECharts', 'ui-libraries'],
    ['ngx-echarts', 'ngx-echarts echarts', A, 'MIT', 'Angular directive for Apache ECharts (rich charts, large data).', 'Dashboards with many chart types.', 'Tiny bundle budgets.', 'ng2-charts', 'ui-libraries'],
    ['ng-apexcharts', 'ng-apexcharts apexcharts', A, 'MIT (ng wrapper); check ApexCharts licence terms', 'Wrapper for ApexCharts with modern look.', 'Pretty dashboard charts.', 'Licence unclear for your use.', 'ECharts, Chart.js', 'ui-libraries'],
    ['Highcharts Angular', 'highcharts-angular highcharts', A, 'Wrapper MIT; Highcharts is commercial for business use', 'Wrapper for Highcharts.', 'Rich charts with vendor support.', 'Free-only constraint.', 'ECharts', 'ui-libraries'],
    ['D3', 'd3', A, 'ISC', 'Low-level data visualisation primitives used inside Angular components.', 'Custom visualisations.', 'Standard charts.', 'ngx-charts, ECharts', 'ui-libraries'],
    ['Plotly Angular', 'angular-plotly.js plotly.js', V, 'MIT', 'Plotly charts via a wrapper; check wrapper activity.', 'Scientific charts.', 'Small bundles.', 'ECharts', 'ui-libraries'],
    ['FullCalendar Angular', '@fullcalendar/angular', A, 'MIT core; some plugins commercial', 'Calendar and scheduler views.', 'Booking and scheduling UIs.', 'Resource timeline without a licence.', 'angular-calendar', 'ui-libraries'],
    ['angular-calendar', 'angular-calendar', M, 'MIT', 'Month, week and day calendar component.', 'Simple calendars.', 'Heavy scheduling.', 'FullCalendar', 'ui-libraries'],
    ['Angular Google Maps', '@angular/google-maps', A, 'MIT', 'Official components for Google Maps JavaScript API.', 'Maps with the Google platform.', 'You avoid the Google Maps terms.', 'ngx-leaflet, MapLibre', 'ui-libraries'],
    ['ngx-leaflet', '@bluehalo/ngx-leaflet leaflet', V, 'MIT', 'Directives for Leaflet maps. Package scope has changed over time; check the repo.', 'Open-source maps.', 'Vector-tile 3D maps.', 'MapLibre', 'ui-libraries'],
    ['MapLibre for Angular', '@maplibre/ngx-maplibre-gl maplibre-gl', V, 'MIT/BSD', 'Vector maps through a wrapper; check the wrapper repository.', 'Vector-tile maps.', 'Basic markers only.', 'Leaflet', 'ui-libraries'],
    ['CDK Virtual Scroll', '@angular/cdk', A, 'MIT', 'cdk-virtual-scroll-viewport renders only visible rows.', 'Long lists.', 'Short lists.', 'ngx-virtual-scroller (legacy)', 'performance'],
    ['ngx-infinite-scroll', 'ngx-infinite-scroll', A, 'MIT', 'Directive that fires events when the user scrolls near the end.', 'Infinite lists with paging.', 'Very long lists need virtualisation too.', 'IntersectionObserver directive', 'performance'],
    ['ngx-graph', '@swimlane/ngx-graph', M, 'MIT', 'Graph and flow layouts.', 'Simple node diagrams.', 'Heavy editors.', 'D3, JointJS', 'ui-libraries'],
    ['ngx-gantt', '@worktile/gantt', V, 'MIT', 'Gantt chart component.', 'Project timelines.', 'Free-only needs beyond this.', 'DHTMLX Gantt', 'ui-libraries'],
  ]);

  L('Forms & validation', false, [
    ['Reactive Forms', '-', A, 'Part of Angular', 'FormControl, FormGroup, FormArray with validators in code.', 'Complex forms in existing apps.', 'Nothing; it is stable.', 'Signal Forms, template-driven', 'reactive-forms', 'https://angular.dev/guide/forms/reactive-forms'],
    ['Signal Forms', '-', V, 'Part of Angular', 'Signal-based form model in @angular/forms/signals. Newer: check stability on angular.dev.', 'New forms when stability fits your risk.', 'Critical forms if API still labelled experimental.', 'Reactive Forms', 'signal-forms', 'https://angular.dev/guide/forms'],
    ['Template-driven Forms', '-', A, 'Part of Angular', 'ngModel based forms with FormsModule.', 'Very small forms.', 'Dynamic or complex validation.', 'Reactive Forms', 'forms-approaches', 'https://angular.dev/guide/forms/template-driven-forms'],
    ['ngx-formly', '@ngx-formly/core', A, 'MIT', 'Build forms from JSON config with UI-kit bindings.', 'Dynamic server-defined forms.', 'Static forms; adds a layer.', 'Hand-built reactive forms', 'forms-approaches'],
    ['ngx-mask', 'ngx-mask', A, 'MIT', 'Input mask directive (phone, dates, currency).', 'Masked inputs.', 'Server-side-only validation.', 'Custom directive', 'forms-approaches'],
    ['ng-select forms', '@ng-select/ng-select', A, 'MIT', 'Select component works with forms.', 'Search dropdowns.', 'See kit select.', 'mat-select', 'forms-approaches'],
    ['ngx-mat-select-search', 'ngx-mat-select-search', V, 'MIT', 'Search box inside mat-select.', 'Material selects with many options.', 'Autocomplete suits better.', 'mat-autocomplete', 'forms-approaches'],
    ['@ngneat/reactive-forms', '@ngneat/reactive-forms', V, 'MIT', 'Typed extras for reactive forms (now partly built in). Check status.', 'Legacy typed-forms needs.', 'New code with built-in typed forms.', 'Built-in typed forms', 'reactive-forms'],
    ['rxweb validators', '@rxweb/reactive-form-validators', M, 'MIT', 'Large set of decorators and validators.', 'Existing apps.', 'New code; write small validators.', 'Zod, custom validators', 'reactive-forms'],
    ['Zod', 'zod', A, 'MIT', 'Schema validation, shareable between client and server.', 'One schema for forms and API payloads.', 'Simple built-in validators suffice.', 'Valibot', 'signal-forms'],
    ['Valibot', 'valibot', A, 'MIT', 'Modular schema validation with tiny bundle size.', 'Small bundles, Standard Schema.', 'Team already on Zod.', 'Zod', 'signal-forms'],
    ['libphonenumber-js', 'libphonenumber-js', A, 'MIT', 'Parse and validate phone numbers.', 'International phone inputs.', 'Basic regex is enough.', 'ngx-intl-tel-input', 'forms-approaches'],
    ['ngx-intl-tel-input', 'ngx-intl-tel-input', V, 'MIT', 'Phone input with flags; check maintenance.', 'Phone input UI.', 'Custom UI.', 'libphonenumber-js', 'forms-approaches'],
    ['ngx-color-picker', 'ngx-color-picker', A, 'MIT', 'Colour picker directive.', 'Theming UIs.', 'Native input type color works.', 'input color', 'forms-approaches'],
    ['ngx-editor', 'ngx-editor', A, 'MIT', 'Rich text editor based on ProseMirror.', 'Simple rich text.', 'Heavy collaborative editing.', 'ngx-quill, TinyMCE', 'forms-approaches'],
    ['ngx-dropzone', 'ngx-dropzone', M, 'MIT', 'Drag and drop file upload area.', 'Existing apps.', 'New code; CDK drag-drop or native file input.', 'Native input', 'forms-approaches'],
    ['Angular CDK A11y', '@angular/cdk', A, 'MIT', 'Focus trap, live announcer, key manager used by form widgets.', 'Accessible custom controls.', 'Nothing.', 'Spartan brain', 'accessibility'],
    ['ngx-currency', 'ngx-currency', V, 'MIT', 'Currency input mask directive.', 'Money inputs.', 'Use ngx-mask or Intl.', 'ngx-mask', 'forms-approaches'],
  ]);

  L('i18n & localisation', false, [
    ['Angular i18n ($localize)', 'ng add @angular/localize', A, 'MIT', 'Built-in compile-time i18n: i18n attributes, $localize, ng extract-i18n, one build per locale.', 'Static text translated at build, best runtime speed.', 'Users switch language at runtime without reload.', 'Transloco, ngx-translate', 'i18n', 'https://angular.dev/guide/i18n'],
    ['Intl API', '-', A, 'Browser standard', 'Intl.DateTimeFormat, NumberFormat, PluralRules, RelativeTimeFormat.', 'Formatting dates and numbers without libraries.', 'Old browser targets.', 'date-fns locales', 'i18n', 'https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl'],
    ['Transloco', '@jsverse/transloco', A, 'MIT', 'Runtime i18n with JSON files, lazy scopes, pipe and structural directive. Older package name @ngneat/transloco.', 'Runtime language switching and lazy translation files.', 'You prefer compile-time i18n.', 'ngx-translate, $localize', 'i18n'],
    ['Transloco plugins', '@jsverse/transloco-persist-lang @jsverse/transloco-messageformat', V, 'MIT', 'Persist selected language, ICU message format support.', 'Extending Transloco.', 'Basic needs.', 'Own service', 'i18n'],
    ['ngx-translate', '@ngx-translate/core @ngx-translate/http-loader', A, 'MIT', 'Popular runtime translation library with loaders; large installed base.', 'Existing apps or runtime language switching.', 'New code may prefer Transloco or built-in.', 'Transloco', 'i18n'],
    ['ngx-translate MessageFormat', 'ngx-translate-messageformat-compiler', V, 'MIT', 'ICU MessageFormat compiler for ngx-translate.', 'Plurals and genders.', 'Simple strings.', 'Transloco messageformat', 'i18n'],
    ['Tolgee', '@tolgee/ngx', V, 'MIT core', 'Translation tooling with in-context editing; hosted option.', 'Translators editing in context.', 'Offline-only build.', 'Transloco', 'i18n'],
    ['angular-i18next', 'angular-i18next i18next', V, 'MIT', 'i18next integration; check wrapper maintenance.', 'Teams standardised on i18next.', 'Angular-first teams.', 'Transloco', 'i18n'],
    ['angular-l10n', 'angular-l10n', V, 'MIT', 'Older runtime localisation library.', 'Existing apps.', 'New projects.', 'Transloco', 'i18n'],
    ['messageformat', 'messageformat', A, 'MIT', 'ICU MessageFormat runtime for plural rules.', 'Complex plurals outside Angular built-ins.', 'Simple strings.', 'ICU in Angular i18n', 'i18n'],
  ]);

  L('Authentication & security', false, [
    ['angular-oauth2-oidc', 'angular-oauth2-oidc', A, 'MIT', 'OAuth 2 and OpenID Connect client with code flow and PKCE.', 'Custom OIDC provider.', 'You prefer a vendor SDK.', 'angular-auth-oidc-client', 'security'],
    ['angular-auth-oidc-client', 'angular-auth-oidc-client', A, 'MIT', 'Certified OIDC client with standalone providers.', 'OIDC with solid defaults.', 'Vendor SDK fits.', 'angular-oauth2-oidc', 'security'],
    ['oidc-client-ts', 'oidc-client-ts', A, 'Apache-2.0', 'Framework-agnostic OIDC client used under the hood by others.', 'Own wrapper.', 'Use an Angular wrapper instead.', 'angular-auth-oidc-client', 'security'],
    ['MSAL Angular', '@azure/msal-angular @azure/msal-browser', A, 'MIT', 'Microsoft identity platform sign-in with guard and interceptor.', 'Microsoft Entra ID sign-in.', 'Other identity providers.', 'angular-oauth2-oidc', 'security'],
    ['Auth0 Angular SDK', '@auth0/auth0-angular', A, 'MIT', 'Official SDK for Auth0 tenants, with AuthGuard and interceptor.', 'You use Auth0.', 'Other providers.', 'angular-auth-oidc-client', 'security'],
    ['keycloak-angular', 'keycloak-angular keycloak-js', A, 'MIT', 'Keycloak adapter with guard and interceptor.', 'Self-hosted Keycloak.', 'Other providers.', 'angular-oauth2-oidc', 'security'],
    ['Okta Angular', '@okta/okta-angular', A, 'Apache-2.0', 'SDK for Okta sign-in.', 'You use Okta.', 'Other providers.', 'angular-auth-oidc-client', 'security'],
    ['AngularFire', '@angular/fire', A, 'MIT', 'Official Firebase bindings (auth, Firestore, storage) with standalone providers.', 'Firebase backends.', 'Other backends.', 'Supabase JS', 'data-patterns'],
    ['Supabase JS', '@supabase/supabase-js', A, 'MIT', 'Client for Supabase (auth, database, storage), wrapped in an Angular service.', 'Supabase backend.', 'Other backends.', 'AngularFire', 'data-patterns'],
    ['AWS Amplify JS', 'aws-amplify', A, 'Apache-2.0', 'Auth, storage and API helpers for AWS; used from Angular services.', 'AWS Cognito backed apps.', 'Other backends.', 'angular-auth-oidc-client', 'security'],
    ['angularx-social-login', '@abacritt/angularx-social-login', V, 'MIT', 'Social sign-in buttons and providers.', 'Quick social login.', 'Full OIDC code flow needs.', 'OIDC clients', 'security'],
    ['@auth0/angular-jwt', '@auth0/angular-jwt', M, 'MIT', 'JWT interceptor and helper for token handling.', 'Legacy token flows.', 'Browser token storage risk; prefer cookie sessions or BFF.', 'Own interceptor', 'security'],
    ['ngx-permissions', 'ngx-permissions', A, 'MIT', 'Role and permission directives and router guards.', 'UI gating by roles.', 'Server must still enforce.', 'Custom directive', 'security'],
    ['ngx-cookie-service', 'ngx-cookie-service', A, 'MIT', 'Read and write cookies; SSR variant exists.', 'Cookie preferences.', 'Auth cookies should be HttpOnly (server-set).', 'document.cookie', 'security'],
    ['DOMPurify', 'dompurify', A, 'Apache-2.0 / MPL-2.0', 'HTML sanitiser for untrusted HTML beyond Angular built-in sanitisation.', 'Rich text from users.', 'Plain text only.', 'Angular DomSanitizer', 'security'],
  ]);

  L('Testing', true, [
    ['Vitest', 'vitest jsdom', A, 'MIT', 'Fast Vite-based test runner; default for new Angular projects in recent versions via the unit-test builder.', 'New projects and migrations from Karma.', 'You rely on browser-only Karma behaviour.', 'Jest, Karma', 'unit-testing', 'https://angular.dev/guide/testing'],
    ['Analog Vitest plugin', '@analogjs/vitest-angular', A, 'MIT', 'Runs Angular tests in Vitest outside the CLI builder.', 'Nx or Vite based projects.', 'The CLI builder is enough.', 'CLI unit-test builder', 'unit-testing'],
    ['Jest + jest-preset-angular', 'jest jest-preset-angular', M, 'MIT', 'Jest runner with Angular preset; widely used legacy default.', 'Existing Jest suites.', 'Greenfield; Vitest is the CLI default.', 'Vitest', 'unit-testing'],
    ['Karma', 'karma', D, 'MIT', 'Browser test runner previously default; deprecated upstream.', 'Maintaining old suites during migration.', 'New projects.', 'Vitest, Jest', 'unit-testing'],
    ['Jasmine', 'jasmine-core', M, 'MIT', 'BDD framework used with Karma historically.', 'Existing specs.', 'New suites; Vitest syntax is similar.', 'Vitest', 'unit-testing'],
    ['Playwright', '@playwright/test', A, 'Apache-2.0', 'Cross-browser end-to-end testing with auto-wait, tracing and parallel runs.', 'E2E and component-flow tests.', 'Unit logic.', 'Cypress, WebdriverIO', 'e2e-testing'],
    ['Cypress', 'cypress', A, 'MIT (runner); cloud paid', 'E2E runner with time-travel UI and component testing.', 'Teams that like its interactive runner.', 'Multi-tab flows need workarounds.', 'Playwright', 'e2e-testing'],
    ['WebdriverIO', 'webdriverio', A, 'MIT', 'WebDriver and BiDi based browser automation.', 'Mobile and grid setups.', 'Simpler Playwright suffices.', 'Playwright', 'e2e-testing'],
    ['Protractor', 'protractor', D, 'MIT', 'Former Angular E2E tool, end of life.', 'Never in new code.', 'Always; migrate.', 'Playwright, Cypress', 'e2e-testing'],
    ['Testing Library Angular', '@testing-library/angular', A, 'MIT', 'User-centric queries (getByRole) for component tests.', 'Behaviour tests that survive refactors.', 'Testing internals.', 'TestBed + harnesses', 'unit-testing'],
    ['ng-mocks', 'ng-mocks', A, 'MIT', 'Mock components, directives, pipes and providers easily.', 'Isolating a component from heavy children.', 'Tiny specs.', 'Manual stubs', 'unit-testing'],
    ['Spectator', '@ngneat/spectator', A, 'MIT', 'Less boilerplate for TestBed with helpers for events and queries.', 'Large suites with repeated setup.', 'You prefer Testing Library.', 'Testing Library', 'unit-testing'],
    ['Angular TestBed', '@angular/core/testing', A, 'Part of Angular', 'Built-in testing module: ComponentFixture, injection, zoneless support.', 'Always as base.', 'Nothing.', 'Spectator', 'unit-testing'],
    ['Component Harnesses (CDK)', '@angular/cdk', A, 'MIT', 'Stable test APIs for Material components, independent of DOM.', 'Testing Material or building harnesses for your kit.', 'Non-Material.', 'DOM queries', 'unit-testing'],
    ['HttpTestingController', '-', A, 'Part of Angular', 'Mock HttpClient responses in tests via provideHttpClientTesting.', 'Service and interceptor tests.', 'E2E.', 'MSW', 'unit-testing', 'https://angular.dev/guide/http/testing'],
    ['Mock Service Worker', 'msw', A, 'MIT', 'Intercept network at the service-worker or Node level with real handlers.', 'Sharing mocks between tests, Storybook and dev.', 'Tiny service tests.', 'HttpTestingController', 'unit-testing'],
    ['Storybook', 'npx storybook@latest init', A, 'MIT', 'Isolated component workshop with docs, interaction and visual tests.', 'Design systems and shared component libraries.', 'Small apps.', 'Compodoc, Chromatic', 'unit-testing', 'https://storybook.js.org'],
    ['axe-core', 'axe-core @axe-core/playwright', A, 'MPL-2.0', 'Automated accessibility checks in tests.', 'Catching common a11y issues early.', 'Replace manual audits.', 'Lighthouse', 'accessibility'],
    ['Lighthouse CI', '@lhci/cli', A, 'Apache-2.0', 'Performance and a11y budgets in CI.', 'Regression guards on pages.', 'Local dev only.', 'WebPageTest', 'performance'],
    ['Stryker', '@stryker-mutator/core', A, 'Apache-2.0', 'Mutation testing to find weak tests.', 'Critical logic.', 'Huge suites without time.', 'Coverage reports', 'unit-testing'],
    ['Faker', '@faker-js/faker', A, 'MIT', 'Generate fake data for tests and demos.', 'Seeding fixtures.', 'Real production data.', 'Hand-written fixtures', 'unit-testing'],
    ['jsdom / happy-dom', 'jsdom happy-dom', A, 'MIT', 'Simulated browser DOM for Node runners.', 'Fast unit tests.', 'Layout-dependent logic needs a real browser.', 'Vitest browser mode', 'unit-testing'],
    ['Vitest Browser Mode', '@vitest/browser', V, 'MIT', 'Run tests in a real browser. Check Angular CLI support status.', 'Layout and CSS dependent tests.', 'Simple unit tests.', 'Playwright component tests', 'unit-testing'],
  ]);

  L('Tooling & workspace', true, [
    ['Angular CLI', '@angular/cli', A, 'MIT', 'ng new, generate, serve, build, test, update; esbuild-based application builder.', 'Always.', 'Nothing.', 'Nx', 'ng-workspace-cli', 'https://angular.dev/cli'],
    ['Nx', 'nx', A, 'MIT', 'Monorepo tooling with caching, affected builds, generators and module boundaries.', 'Several apps and libs, CI speed.', 'Single small app.', 'Angular CLI workspaces, Turborepo', 'monorepo-microfrontends'],
    ['Nx Cloud', 'nx-cloud', A, 'Service with free tier', 'Remote cache and distributed task execution for Nx.', 'CI times in monorepos.', 'Private network constraints.', 'Self-hosted cache', 'monorepo-microfrontends'],
    ['Turborepo', 'turbo', A, 'MIT', 'Task runner with remote caching for JS monorepos.', 'Polyglot JS monorepos.', 'Angular-first workspace; Nx has Angular generators.', 'Nx', 'monorepo-microfrontends'],
    ['angular-eslint', 'ng add angular-eslint', A, 'MIT', 'ESLint rules and template parser for Angular.', 'Every project.', 'Nothing.', 'TSLint (removed)', 'build-tooling', 'https://github.com/angular-eslint/angular-eslint'],
    ['typescript-eslint', 'typescript-eslint', A, 'MIT', 'TypeScript parser and rules for ESLint.', 'Used together with angular-eslint.', 'Nothing.', 'Biome (partial)', 'build-tooling'],
    ['ESLint', 'eslint', A, 'MIT', 'Linting engine, flat config in current versions.', 'Always.', 'Nothing.', 'Biome', 'build-tooling'],
    ['Prettier', 'prettier', A, 'MIT', 'Opinionated formatter with Angular template support.', 'Stop style debates.', 'Nothing.', 'Biome, dprint', 'build-tooling'],
    ['Stylelint', 'stylelint', A, 'MIT', 'CSS and SCSS linter.', 'Design system rules.', 'Small apps.', 'Prettier only', 'styling'],
    ['Husky + lint-staged', 'husky lint-staged', A, 'MIT', 'Git hooks that lint changed files.', 'Block bad commits.', 'CI-only workflows.', 'lefthook', 'build-tooling'],
    ['commitlint', '@commitlint/cli @commitlint/config-conventional', A, 'MIT', 'Enforce commit message format.', 'Automated changelogs.', 'Small teams without releases.', 'Manual review', 'build-tooling'],
    ['Compodoc', '@compodoc/compodoc', A, 'MIT', 'Generates documentation and dependency graphs from Angular code.', 'Onboarding and architecture docs.', 'Public API docs for libs: use TypeDoc or Storybook.', 'Storybook docs', 'app-architecture'],
    ['source-map-explorer', 'source-map-explorer', M, 'Apache-2.0', 'Treemap of bundle contents from source maps.', 'Finding heavy dependencies.', 'ng build stats with esbuild analyser is enough.', 'esbuild-visualizer', 'performance'],
    ['esbuild bundle analyzer', '-', A, 'Web tool', 'Upload ng build --stats-json to the esbuild analyser site to see sizes.', 'Quick check of what is in each chunk.', 'Private projects if upload is a concern (it is client-side).', 'source-map-explorer', 'performance', 'https://esbuild.github.io/analyze/'],
    ['webpack-bundle-analyzer', 'webpack-bundle-analyzer', M, 'MIT', 'Treemap for webpack stats.', 'Legacy webpack builders.', 'New esbuild apps.', 'esbuild analyser', 'performance'],
    ['Angular DevTools', '-', A, 'Browser extension', 'Chrome/Edge/Firefox extension to inspect component tree, injector tree, profiler and signals.', 'Debugging change detection and DI.', 'Production profiling.', 'Browser performance panel', 'change-detection', 'https://angular.dev/tools/devtools'],
    ['Angular Language Service', '@angular/language-service', A, 'MIT', 'Editor support for templates: types, completions, diagnostics.', 'Always in your IDE.', 'Nothing.', 'None', 'templates', 'https://angular.dev/tools/language-service'],
    ['ng-packagr', 'ng-packagr', A, 'MIT', 'Builds Angular libraries in partial-Ivy format.', 'Publishing libraries.', 'Apps.', 'Nx library builders', 'app-architecture'],
    ['Angular Schematics', '@angular-devkit/schematics-cli', A, 'MIT', 'Code generators for ng generate and ng add.', 'Team scaffolds and migrations.', 'One-off scripts.', 'Nx generators', 'migration'],
    ['Nx generators', '@nx/angular', A, 'MIT', 'Nx plugin with Angular generators and executors.', 'Nx workspaces.', 'Plain CLI projects.', 'Angular schematics', 'monorepo-microfrontends'],
    ['Sheriff', '@softarc/sheriff-core', V, 'MIT', 'Module boundary rules between folders and libraries.', 'Enforcing architecture without Nx.', 'Nx already enforces boundaries.', 'Nx enforce-module-boundaries', 'app-architecture'],
    ['Knip', 'knip', A, 'ISC', 'Finds unused files, exports and dependencies.', 'Cleanup in big repos.', 'Tiny repos.', 'depcheck', 'app-architecture'],
    ['Madge', 'madge', M, 'MIT', 'Circular dependency detection and graphs.', 'Finding import cycles.', 'Use ESLint import rules.', 'eslint-plugin-import', 'app-architecture'],
    ['ng-openapi-gen', 'ng-openapi-gen', A, 'MIT', 'Generate typed Angular services and models from OpenAPI.', 'API-first backends.', 'Hand-maintained APIs.', 'OpenAPI Generator, Orval', 'data-patterns'],
    ['OpenAPI Generator', '@openapitools/openapi-generator-cli', A, 'Apache-2.0', 'Generate Angular client code from OpenAPI specs.', 'Many languages from one spec.', 'Small simple APIs.', 'ng-openapi-gen', 'data-patterns'],
    ['Orval', 'orval', A, 'MIT', 'Generate typed clients (Angular supported) from OpenAPI.', 'Typed clients plus mock data.', 'No OpenAPI spec.', 'ng-openapi-gen', 'data-patterns'],
    ['GraphQL Code Generator', '@graphql-codegen/cli', A, 'MIT', 'Typed GraphQL operations and Angular services.', 'GraphQL backends.', 'REST backends.', 'Apollo Angular', 'data-patterns'],
    ['Renovate / Dependabot', '-', A, 'Services', 'Automated dependency update pull requests.', 'Keeping Angular and libs current.', 'Without CI to verify updates.', 'ng update manually', 'migration', 'https://docs.renovatebot.com'],
    ['Angular Update Guide', '-', A, 'Web tool', 'Step-by-step upgrade checklist between versions.', 'Before every ng update.', 'Nothing.', 'ng update only', 'migration', 'https://angular.dev/update-guide'],
    ['Bazel for Angular', '@angular/bazel', D, 'Apache-2.0', 'Previously supported build; removed from the CLI path.', 'Never for new projects.', 'Always avoid.', 'Nx, CLI', 'build-tooling'],
  ]);

  L('Build, microfrontends & meta-frameworks', false, [
    ['Application builder (esbuild)', '@angular/build', A, 'MIT', 'Default builder: esbuild + Vite dev server, SSR support.', 'All new apps.', 'Legacy webpack-only plugins.', 'Webpack builders', 'build-tooling', 'https://angular.dev/tools/cli/build-system-migration'],
    ['Webpack builders (legacy)', '@angular-devkit/build-angular', M, 'MIT', 'Older builders including browser builder with webpack.', 'Needing webpack plugins during migration.', 'New apps.', 'Application builder', 'build-tooling'],
    ['Native Federation', '@angular-architects/native-federation', A, 'MIT', 'Microfrontends with browser-native import maps; works with esbuild builder.', 'Microfrontends on the application builder.', 'Monolith apps.', 'Module Federation, single-spa', 'monorepo-microfrontends'],
    ['Module Federation plugin', '@angular-architects/module-federation', M, 'MIT', 'Webpack Module Federation for Angular; tied to the webpack builder.', 'Existing webpack MFEs.', 'New esbuild apps.', 'Native Federation', 'monorepo-microfrontends'],
    ['Module Federation Enhanced', '@module-federation/enhanced', V, 'MIT', 'Bundler-agnostic Module Federation runtime and plugins. Check Angular support in docs.', 'Rspack or Vite based MFEs.', 'Plain Angular CLI apps.', 'Native Federation', 'monorepo-microfrontends'],
    ['single-spa Angular', 'single-spa-angular', M, 'MIT', 'Host multiple frameworks under single-spa.', 'Multi-framework portals.', 'One framework.', 'Native Federation', 'monorepo-microfrontends'],
    ['Angular Elements', '@angular/elements', A, 'MIT', 'Package components as custom elements (web components).', 'Embedding in non-Angular pages.', 'Pure Angular apps.', 'Native web components', 'monorepo-microfrontends'],
    ['ngx-build-plus', 'ngx-build-plus', M, 'MIT', 'Extend the legacy webpack build with extra config.', 'Old webpack builds.', 'Application builder projects.', 'Custom esbuild plugins', 'build-tooling'],
    ['@angular-builders/custom-webpack', '@angular-builders/custom-webpack', M, 'MIT', 'Custom webpack config for CLI builds.', 'Legacy webpack builds.', 'New esbuild apps.', 'Builder plugins', 'build-tooling'],
    ['Analog', '@analogjs/platform', A, 'MIT', 'Angular meta-framework: Vite, file-based routing, SSR, API routes, content.', 'Full-stack Angular with Vite.', 'You want only the official CLI.', 'Angular CLI + SSR', 'rendering-approaches', 'https://analogjs.org'],
    ['Analog Content', '@analogjs/content', A, 'MIT', 'Markdown content collections for Analog sites.', 'Blogs and docs in Analog.', 'No Analog.', 'ngx-markdown', 'rendering-approaches'],
    ['Vite', 'vite', A, 'MIT', 'Dev server and bundler used by the Angular dev server and Analog.', 'Understanding the dev tooling.', 'Nothing.', 'Webpack', 'build-tooling'],
    ['esbuild', 'esbuild', A, 'MIT', 'Fast bundler used by the application builder.', 'Custom plugin tasks.', 'Nothing.', 'Rolldown', 'build-tooling'],
    ['Rspack / Rsbuild', '@rspack/core', V, 'MIT', 'Rust bundler compatible with webpack plugins. Angular support is community-level; check.', 'Webpack migration speed-ups.', 'Standard CLI apps.', 'esbuild builder', 'build-tooling'],
    ['Lerna', 'lerna', M, 'MIT', 'Monorepo publishing tool now maintained alongside Nx.', 'Publishing many packages.', 'App monorepos.', 'Nx release', 'monorepo-microfrontends'],
    ['pnpm', 'pnpm', A, 'MIT', 'Fast disk-efficient package manager with workspaces.', 'Monorepos.', 'Nothing.', 'npm, Yarn', 'monorepo-microfrontends'],
  ]);

  L('SSR, PWA & hosting', false, [
    ['@angular/ssr', 'ng add @angular/ssr', A, 'MIT', 'Official SSR, prerendering (SSG) and hydration with the application builder.', 'SEO, first paint, social cards.', 'Authenticated dashboards behind login.', 'Analog, client-only SPA', 'rendering-approaches', 'https://angular.dev/guide/ssr'],
    ['Angular Universal', '@nguniversal/express-engine', D, 'MIT', 'Old SSR package; merged into @angular/ssr.', 'Never.', 'Always; migrate.', '@angular/ssr', 'rendering-approaches'],
    ['@angular/service-worker', 'ng add @angular/pwa', A, 'MIT', 'ngsw: caching strategies, offline, SwUpdate, push notifications.', 'Installable offline-capable apps.', 'Apps needing complex custom caching logic.', 'Workbox', 'deploy-hosting', 'https://angular.dev/ecosystem/service-workers'],
    ['Workbox', 'workbox-build workbox-window', A, 'MIT', 'Service worker toolkit with routing and strategies; custom approach.', 'Custom offline strategies.', 'Simple needs; ngsw is enough.', '@angular/service-worker', 'deploy-hosting'],
    ['Scully', '@scullyio/ng-lib', M, 'MIT', 'Static site generator for Angular, largely superseded by built-in prerender.', 'Existing sites.', 'New projects.', '@angular/ssr prerender, Analog', 'rendering-approaches'],
    ['web-vitals', 'web-vitals', A, 'Apache-2.0', 'Measure LCP, INP, CLS in the browser.', 'Real user monitoring.', 'Lab only.', 'Lighthouse', 'performance'],
    ['Sentry Angular', '@sentry/angular', A, 'MIT (SDK)', 'Error and performance monitoring with an ErrorHandler.', 'Production error tracking.', 'You have no place for telemetry.', 'OpenTelemetry', 'security'],
    ['OpenTelemetry Web', '@opentelemetry/sdk-trace-web', A, 'Apache-2.0', 'Vendor-neutral tracing in the browser.', 'End-to-end traces.', 'Small apps.', 'Sentry', 'performance'],
    ['Azure Static Web Apps CLI', '@azure/static-web-apps-cli', A, 'MIT', 'Local emulation and deploy for Azure Static Web Apps.', 'Hosting Angular on Azure.', 'Other hosts.', 'Netlify CLI', 'deploy-hosting'],
    ['Firebase Hosting', 'firebase-tools', A, 'MIT (CLI)', 'Static and SSR hosting with CDN; ng add @angular/fire integrates it.', 'Quick global hosting.', 'Other cloud policy.', 'Azure SWA, Netlify', 'deploy-hosting'],
    ['Express', 'express', A, 'MIT', 'Node server used by the generated SSR server file.', 'Custom SSR server code.', 'Edge runtimes without Node.', 'Hono, Fastify', 'rendering-approaches'],
    ['angular-cli-ghpages', 'angular-cli-ghpages', A, 'MIT', 'Deploy builds to GitHub Pages.', 'Demos and docs.', 'Production apps needing headers.', 'Cloud hosting', 'deploy-hosting'],
    ['ngx-cookie-service-ssr', 'ngx-cookie-service-ssr', V, 'MIT', 'SSR-aware cookie service.', 'Cookies during SSR.', 'No SSR.', 'REQUEST token', 'rendering-approaches'],
  ]);

  L('HTTP, data & real-time', false, [
    ['Apollo Angular', 'apollo-angular @apollo/client graphql', A, 'MIT', 'GraphQL client with cache and Angular providers.', 'GraphQL backends.', 'REST.', 'urql-based wrappers', 'data-patterns'],
    ['Dexie', 'dexie', A, 'Apache-2.0', 'IndexedDB wrapper with a friendly query API.', 'Offline data.', 'Small key-value (use localStorage).', 'idb, RxDB', 'data-patterns'],
    ['RxDB', 'rxdb', A, 'Apache-2.0 core', 'Reactive local database with replication; works with signals via observables.', 'Offline-first sync.', 'Simple caching.', 'Dexie', 'data-patterns'],
    ['idb', 'idb', A, 'ISC', 'Tiny promise wrapper for IndexedDB.', 'Small custom stores.', 'Complex queries.', 'Dexie', 'data-patterns'],
    ['ngx-socket-io', 'ngx-socket-io', M, 'MIT', 'Socket.IO integration returning observables.', 'Socket.IO servers.', 'Plain WebSocket servers.', 'rxjs/webSocket', 'data-patterns'],
    ['socket.io-client', 'socket.io-client', A, 'MIT', 'Direct client wrapped in your own service.', 'Socket.IO with control.', 'Native WebSocket is enough.', 'ngx-socket-io', 'data-patterns'],
    ['SignalR client', '@microsoft/signalr', A, 'MIT', 'Real-time hub connection for ASP.NET servers.', 'ASP.NET Core back ends.', 'Other stacks.', 'WebSocket, SSE', 'data-patterns'],
    ['HttpClient', '-', A, 'Part of Angular', 'Typed observable HTTP with interceptors, provideHttpClient(withFetch()).', 'All HTTP calls.', 'Nothing.', 'httpResource, TanStack Query', 'http-client', 'https://angular.dev/guide/http'],
    ['httpResource', '-', V, 'Part of Angular', 'Signal-based HTTP resource built on resource(); check stability on angular.dev.', 'Reading data tied to signals.', 'Mutations (use HttpClient).', 'TanStack Query', 'resource', 'https://angular.dev/guide/http/http-resource'],
    ['ngx-indexed-db', 'ngx-indexed-db', V, 'MIT', 'Angular wrapper for IndexedDB.', 'Simple offline store.', 'Query heavy.', 'Dexie', 'data-patterns'],
    ['ngx-logger', 'ngx-logger', A, 'MIT', 'Configurable logging service with server posting.', 'Central logging.', 'console is enough.', 'Own service', 'security'],
    ['axios', 'axios', A, 'MIT', 'Promise HTTP client, rarely needed in Angular.', 'Shared code with non-Angular code.', 'Angular apps; HttpClient has interceptors and testing.', 'HttpClient', 'http-client'],
    ['Mockoon / json-server', 'json-server', M, 'MIT', 'Quick fake REST API for prototypes.', 'Demos and early UI work.', 'Contract testing.', 'MSW', 'data-patterns'],
  ]);

  L('Utilities & content', false, [
    ['date-fns', 'date-fns', A, 'MIT', 'Modular date functions, immutable and tree-shakeable.', 'Date maths with small bundles.', 'Time zones heavy (use Luxon or Temporal).', 'Luxon, Day.js', 'pipes'],
    ['Luxon', 'luxon', A, 'MIT', 'Date and time with time zones via Intl.', 'Time-zone aware scheduling.', 'Bundle size sensitive.', 'date-fns', 'pipes'],
    ['Day.js', 'dayjs', A, 'MIT', 'Small Moment-like API.', 'Quick migration from Moment.', 'Deep time-zone logic.', 'date-fns', 'pipes'],
    ['Moment.js', 'moment', M, 'MIT', 'Legacy date library in maintenance mode; large bundle.', 'Maintaining old code.', 'New code.', 'date-fns, Luxon', 'pipes'],
    ['Temporal polyfill', '@js-temporal/polyfill', V, 'ISC', 'Polyfill for the Temporal proposal; check native availability.', 'Future-proof dates.', 'Bundle-size limits.', 'Luxon', 'pipes'],
    ['ngxtension', 'ngxtension', A, 'MIT', 'Community utilities for signals: computedFrom, injectParams, derivedAsync and more.', 'Filling signal-API gaps.', 'Core APIs are enough.', 'Hand-written helpers', 'signals'],
    ['ngx-toastr', 'ngx-toastr', A, 'MIT', 'Toast notifications with animations.', 'Quick notifications.', 'Kit has snackbars.', 'MatSnackBar, hot-toast', 'ui-libraries'],
    ['HotToast', '@ngneat/hot-toast', V, 'MIT', 'Small toast library.', 'Lightweight toasts.', 'Kit toast.', 'ngx-toastr', 'ui-libraries'],
    ['ngx-markdown', 'ngx-markdown marked', A, 'MIT', 'Render Markdown in templates, with Prism highlighting.', 'Docs and blog content.', 'Rich editing.', 'marked directly', 'security'],
    ['marked', 'marked', A, 'MIT', 'Markdown parser (used inside ngx-markdown).', 'Custom markdown pipes.', 'Untrusted input without sanitising.', 'markdown-it', 'security'],
    ['ngx-quill', 'ngx-quill quill', A, 'MIT', 'Quill rich text editor wrapper.', 'Rich text editing.', 'Collaborative editing.', 'ngx-editor, TipTap', 'forms-approaches'],
    ['TinyMCE Angular', '@tinymce/tinymce-angular', A, 'MIT wrapper; editor licensing varies', 'Wrapper for TinyMCE.', 'Full-featured editor.', 'Licence fit unclear.', 'ngx-quill', 'forms-approaches'],
    ['ngx-monaco-editor-v2', 'ngx-monaco-editor-v2', V, 'MIT', 'Monaco code editor wrapper.', 'Code editing in browser.', 'Simple textarea.', 'CodeMirror', 'ui-libraries'],
    ['ngx-highlightjs', 'ngx-highlightjs highlight.js', A, 'MIT', 'Syntax highlighting directive.', 'Code blocks.', 'Server-rendered highlighting.', 'Prism', 'ui-libraries'],
    ['ngx-lottie', 'ngx-lottie lottie-web', A, 'MIT', 'Lottie animations.', 'Designer-made animations.', 'CSS animations suffice.', 'Angular animations', 'animations'],
    ['ngx-image-cropper', 'ngx-image-cropper', A, 'MIT', 'Image cropping component.', 'Avatar upload.', 'Server-side resize only.', 'Cropper.js', 'ui-libraries'],
    ['ng2-pdf-viewer', 'ng2-pdf-viewer', A, 'MIT', 'PDF viewer based on pdf.js.', 'Embedded PDFs.', 'Advanced annotation.', 'ngx-extended-pdf-viewer', 'ui-libraries'],
    ['ngx-extended-pdf-viewer', 'ngx-extended-pdf-viewer', A, 'Apache-2.0 / commercial support', 'Feature-rich pdf.js wrapper.', 'Form filling and printing.', 'Simple viewing.', 'ng2-pdf-viewer', 'ui-libraries'],
    ['pdfmake', 'pdfmake', A, 'MIT', 'Generate PDFs in the browser from JSON.', 'Reports client-side.', 'Server-rendered PDFs.', 'jsPDF', 'ui-libraries'],
    ['jsPDF', 'jspdf', A, 'MIT', 'Client PDF generation.', 'Simple PDFs.', 'Complex layout.', 'pdfmake', 'ui-libraries'],
    ['ExcelJS', 'exceljs', A, 'MIT', 'Create and read Excel files in the browser.', 'Export tables.', 'Huge files.', 'CSV export', 'ui-libraries'],
    ['PapaParse', 'papaparse', A, 'MIT', 'Fast CSV parsing.', 'Import CSV files.', 'JSON only.', 'Custom parser', 'ui-libraries'],
    ['file-saver', 'file-saver', M, 'MIT', 'Save blobs as files; simple anchor download often enough today.', 'Older browsers.', 'New code.', 'Anchor download attribute', 'ui-libraries'],
    ['ngx-sortablejs', 'ngx-sortablejs sortablejs', M, 'MIT', 'Sortable lists via Sortable.js.', 'Existing code.', 'CDK drag-drop does it natively.', 'CDK DragDrop', 'ui-libraries'],
    ['CDK DragDrop', '@angular/cdk', A, 'MIT', 'Drag and drop with lists and sorting.', 'Kanban, reorder.', 'Touch-heavy custom physics.', 'SortableJS', 'ui-libraries'],
    ['lodash-es', 'lodash-es', A, 'MIT', 'Utility functions as ES modules.', 'Complex data helpers.', 'Native methods cover most.', 'es-toolkit', 'performance'],
    ['es-toolkit', 'es-toolkit', A, 'MIT', 'Modern smaller replacement for lodash.', 'Modern helper set.', 'Existing lodash code.', 'lodash-es', 'performance'],
    ['uuid', 'uuid', A, 'MIT', 'UUID generation; crypto.randomUUID() is native.', 'Specific versions.', 'Random ids only.', 'crypto.randomUUID', 'security'],
    ['Driver.js', 'driver.js', A, 'MIT', 'Product tours and highlights.', 'Onboarding.', 'Simple help text.', 'Shepherd', 'ui-libraries'],
    ['ngx-device-detector', 'ngx-device-detector', A, 'MIT', 'Detect device and browser.', 'Analytics hints.', 'Feature detection and CSS media queries.', 'Media queries', 'ui-libraries'],
    ['ngx-scrollbar', 'ngx-scrollbar', A, 'MIT', 'Custom scrollbars and virtual scroll.', 'Branded scrollbars.', 'Native scrolling.', 'CSS scrollbar', 'ui-libraries'],
    ['@ngneat/falso', '@ngneat/falso', V, 'MIT', 'Fake data generator for tests.', 'Seed data.', 'Real data.', 'Faker', 'unit-testing'],
    ['RxJS', 'rxjs', A, 'Apache-2.0', 'Reactive streams used by HttpClient, Router, forms and effects.', 'Async streams, events, multicasting.', 'Simple single values (use signals).', 'Signals, Promises', 'rxjs'],
  ]);

  L('Mobile & desktop', false, [
    ['Capacitor', '@capacitor/core @capacitor/cli', A, 'MIT', 'Native runtime and plugins to ship web apps to iOS and Android.', 'Turning an Angular app into a mobile app.', 'Heavy native UI requirements.', 'NativeScript, Cordova', 'deploy-hosting', 'https://capacitorjs.com'],
    ['Ionic Angular toolkit', '@ionic/angular-toolkit', A, 'MIT', 'Schematics for Ionic projects.', 'Ionic apps.', 'No Ionic.', 'Capacitor plain', 'ui-libraries'],
    ['Cordova', 'cordova', M, 'Apache-2.0', 'Older hybrid platform, in maintenance; Capacitor is the common successor.', 'Existing apps.', 'New mobile apps.', 'Capacitor', 'deploy-hosting'],
    ['NativeScript Angular', '@nativescript/angular', A, 'MIT', 'Native UI controls with Angular (not web DOM).', 'Real native UI from Angular skills.', 'You want to reuse web components.', 'Ionic, Capacitor', 'ui-libraries'],
    ['Electron', 'electron', A, 'MIT', 'Desktop apps using Chromium and Node.', 'Desktop apps with broad web features.', 'Small footprint required.', 'Tauri', 'deploy-hosting'],
    ['electron-builder', 'electron-builder', A, 'MIT', 'Package and sign Electron installers.', 'Shipping Electron apps.', 'Other runtimes.', 'Electron Forge', 'deploy-hosting'],
    ['Tauri', '@tauri-apps/cli @tauri-apps/api', A, 'MIT / Apache-2.0', 'Rust-based desktop and mobile shells using the system webview; small installers.', 'Small footprint desktop apps.', 'You need a bundled Chromium.', 'Electron', 'deploy-hosting', 'https://tauri.app'],
    ['Awesome Cordova Plugins', '@awesome-cordova-plugins/core', M, 'MIT', 'Wrappers for Cordova plugins (formerly Ionic Native).', 'Cordova plugin use.', 'New Capacitor apps.', 'Capacitor plugins', 'deploy-hosting'],
    ['Capacitor community plugins', '@capacitor-community/electron', V, 'MIT', 'Community plugins; check each for maintenance and platform support.', 'Missing official plugin.', 'Unmaintained plugins.', 'Own plugin', 'deploy-hosting'],
    ['PWA (installable)', '-', A, 'Web standard', 'Manifest plus service worker for installable web apps; no store needed.', 'Light mobile presence.', 'Deep device APIs.', 'Capacitor', 'deploy-hosting', 'https://web.dev/progressive-web-apps/'],
    ['Nx Electron / Tauri plugins', '-', V, 'Community', 'Community generators for desktop shells in Nx. Names vary; check the Nx plugin registry.', 'Desktop in monorepos.', 'Production use without review.', 'Manual setup', 'monorepo-microfrontends', 'https://nx.dev/plugin-registry'],
  ]);

  BOOK.add({
    id: 'ref-libraries', part: 20, order: 10, icon: '📚', minutes: 25,
    title: 'Libraries & tools directory',
    tagline: 'About two hundred Angular ecosystem libraries and tools: what each is for, when to use it, when to skip it.',
    summary: 'A searchable directory of the Angular ecosystem: state, UI kits, grids and charts, forms, i18n, auth, testing, tooling, microfrontends, SSR and PWA, utilities, mobile and desktop. Each entry has a status, a licence (where known), alternatives, an install line and a link. <b>Open the Catalog tab and filter by category or status.</b>',
    analogy: 'Think of a hardware shop aisle map. You do not read every shelf; you walk to the aisle, compare two or three options, and check the label (licence and last updated date) before you buy.',
    points: [
      'Start with what Angular already ships: signals, Reactive Forms, HttpClient, Router, CDK, built-in i18n. Add a library only for a real gap.',
      'Status changes fast. Treat entries marked <b>Verify</b> as "check the repository and release notes first".',
      'Licence matters: several data grids and suites are commercial or dual licensed.',
      'Prefer packages that support standalone components, signals and the application builder; avoid NgModule-only or webpack-only libraries in new work.',
      'Every dependency is a long-term cost: updates, security patches, bundle size.',
    ],
    read: [
      { h: 'How to read an entry', p: '<p>Each card has a short summary, then <b>Use it when</b> and <b>Avoid when</b>, a <b>status</b>, a <b>licence</b>, and <b>alternatives</b>. The install line is a starting point; always follow the project README because peer-dependency ranges follow Angular major versions.</p><p class="note">This list is a guide, not a promise. Package names, ownership and status change. Where we were unsure the status says <b>Verify</b>.</p>' },
      { h: 'Status words', p: '<table><tr><th>Status</th><th>Meaning</th></tr><tr><td>Active</td><td>Regular releases and supports recent Angular versions, as far as we know.</td></tr><tr><td>Maintenance</td><td>Works, receives fixes, but few new features or slow Angular upgrades. OK for existing code.</td></tr><tr><td>Deprecated</td><td>Officially replaced or end of life. Plan a migration.</td></tr><tr><td>Verify</td><td>We are not sure of the current state; check before depending on it.</td></tr></table>' },
      { h: 'A short selection checklist', p: '<ol><li>Does Angular already do this (signals, CDK, forms, Router)?</li><li>Does it support your Angular major version and standalone APIs?</li><li>When was the last release and how many open security issues?</li><li>What does it add to the bundle? Check with the esbuild analyser.</li><li>What is the licence and who supports it?</li><li>Can you remove it later without rewriting the app? Wrap it in your own service or component.</li></ol>' },
      { h: 'Typical stacks', p: '<ul><li><b>Small app:</b> Angular + signals service + Reactive Forms + Angular Material.</li><li><b>Enterprise dashboard:</b> Angular + NgRx SignalStore or Store + PrimeNG or Material + AG Grid + Playwright + Nx.</li><li><b>Content site:</b> Angular SSR or Analog + ngx-markdown.</li><li><b>Mobile:</b> Angular + Ionic + Capacitor.</li></ul>' },
    ],
    terms: [
      ['Headless component', 'A component that gives behaviour and accessibility but no styling (CDK, Spartan brain).'],
      ['Peer dependency', 'A package your app must install at a compatible version, usually tied to the Angular major.'],
      ['Tree-shaking', 'Removing unused code at build time. Library design decides how well it works.'],
      ['Dual licence', 'Free community edition plus paid enterprise edition, as with some grids and chart suites.'],
      ['Schematic', 'Code generator run by ng add or ng generate that changes your project for you.'],
      ['Microfrontend', 'Splitting a large app into separately deployed pieces loaded at runtime.'],
      ['Server state', 'Data owned by the backend that you cache on the client (TanStack Query, httpResource).'],
    ],
    links: [['Angular ecosystem on angular.dev', 'https://angular.dev/ecosystem'], ['Angular update guide', 'https://angular.dev/update-guide'], ['npm', 'https://www.npmjs.com']],
    related: ['ui-libraries', 'state-libraries', 'unit-testing', 'monorepo-microfrontends'],
    quiz: [
      { q: 'You need one list of orders shared by two screens. First step?', a: ['Install NgRx Store', 'Try a root service with signals', 'Use localStorage'], c: 1, why: 'A signals service is the simplest start; add a store library if traceability or scale demands it.' },
      { q: 'What does the status Verify mean here?', a: ['The package is deprecated', 'We are unsure; check the repo before use', 'It needs a licence'], c: 1, why: 'It flags entries where current status could not be confirmed.' },
      { q: 'Which is a headless library?', a: ['PrimeNG', 'Angular CDK', 'Kendo UI'], c: 1, why: 'The CDK ships behaviour without visual styling.' },
      { q: 'Which test runner is deprecated upstream?', a: ['Vitest', 'Karma', 'Playwright'], c: 1, why: 'Karma is deprecated; recent Angular uses Vitest for new projects.' },
      { q: 'Why wrap a third-party widget in your own component?', a: ['It is faster', 'Easier to swap or upgrade later', 'Angular requires it'], c: 1, why: 'A wrapper isolates the dependency and limits the blast radius of change.' },
    ],
    catalog: {
      intro: 'Search by name, purpose or alternative. Filter by <b>category</b> or <b>status</b>. Statuses and licences are best-effort and change over time.',
      groupBy: 'cat',
      filters: ['cat', 'status'],
      filterLabels: { cat: 'Category', status: 'Status' },
      fields: [['use', 'Use it when'], ['avoid', 'Avoid when'], ['status', 'Status'], ['licence', 'Licence'], ['alt', 'Alternatives']],
      note: 'Entries marked <b>Verify</b> need a quick check of the project repository. Install lines are starting points; follow each project README for your Angular version.',
      items: items,
    },
  });

  // ---------------------------------------------------------------- RxJS catalog
  var rx = [];
  var RD = 'https://rxjs.dev/api/index/';
  // r(name, kind, replacedBy, short, marble, code, angularUse, see, type)
  function r(name, kind, rep, short, marble, code, ng, see, type) {
    var o = { name: name, short: short, kind: kind, dep: rep ? 'Deprecated' : 'Current', purpose: short, marble: marble, ng: ng, link: RD + (type || 'function') + '/' + name.split(' ')[0].replace(/\(\)/g, '') };
    if (rep) o.replace = rep;
    if (code) o.code = code;
    if (see) o.see = see;
    rx.push(o);
  }
  var I = 'rxjs-interop', X = 'rxjs';

  // creation
  r('of', 'creation', '', 'Emit the given values one after another, then complete.', 'of(1,2,3)  ->  (123|)', "of(1, 2, 3).subscribe(console.log);", 'Stub an HTTP response in tests: of(data).pipe(delay(300)).', X);
  r('from', 'creation', '', 'Turn an array, Promise, iterable or Observable-like into an Observable.', 'from([1,2])  ->  (12|)', "from(fetch('/api/items').then(r => r.json()))", 'Wrap a Promise API (fetch, Clipboard) so it fits a pipe.', X);
  r('fromEvent', 'creation', '', 'Observable of DOM or EventEmitter events.', '--c--c---c-->', "fromEvent(window, 'resize').pipe(debounceTime(200))", 'Listen to window or document events inside a service; prefer template (event) bindings in components.', X);
  r('fromEventPattern', 'creation', '', 'Build an event Observable from custom add/remove handler functions.', '--e--e-->', "fromEventPattern(h => api.on('x', h), h => api.off('x', h))", 'Wrap third-party libraries that have on/off APIs.', X);
  r('interval', 'creation', '', 'Emit 0, 1, 2 ... every N milliseconds, never completes.', 'interval(1000)  ->  --0--1--2-->', "interval(1000).pipe(take(3))", 'Polling timers; remember to unsubscribe (takeUntilDestroyed).', X);
  r('timer', 'creation', '', 'Emit after a delay, optionally repeating at an interval.', 'timer(2,1)  ->  --0-1-2-3-->', "timer(0, 5000).pipe(switchMap(() => http.get('/api/status')))", 'Polling with an initial immediate call.', X);
  r('range', 'creation', '', 'Emit a sequence of consecutive integers.', 'range(1,3)  ->  (123|)', "range(1, 3).subscribe(console.log);", 'Generate test data or loop counters in streams.', X);
  r('generate', 'creation', '', 'Emit values from a loop-like state machine (initial, condition, iterate).', 'generate(0,x=>x<3,x=>x+1)  ->  (012|)', "generate({ initialState: 0, condition: x => x < 3, iterate: x => x + 1 })", 'Rare; custom sequences without a library.', X);
  r('defer', 'creation', '', 'Create the source Observable at subscribe time, per subscriber.', 'defer(() => of(Date.now()))', "defer(() => of(Date.now()))", 'Make a Promise lazy: defer(() => from(load())) so it runs only on subscribe.', X);
  r('throwError', 'creation', '', 'Emit an error immediately. Pass a factory function.', 'throwError(() => e)  ->  X', "throwError(() => new Error('nope'))", 'Return from catchError after mapping to a friendly error.', X);
  r('EMPTY', 'creation', '', 'A constant Observable that completes right away without values.', 'EMPTY  ->  |', "catchError(() => EMPTY)", 'Swallow errors in an effect so the outer stream stays alive.', X, 'const');
  r('NEVER', 'creation', '', 'A constant Observable that never emits and never completes.', 'NEVER  ->  ------>', "NEVER.pipe(startWith(0))", 'Placeholder in conditional streams, e.g. pause polling.', X, 'const');
  r('empty()', 'creation', 'Use the EMPTY constant.', 'Function form of an empty Observable.', 'empty()  ->  |', "empty()", 'Not used in new code.', X);
  r('never()', 'creation', 'Use the NEVER constant.', 'Function form of a never-ending Observable.', 'never()  ->  ------>', "never()", 'Not used in new code.', X);
  r('iif', 'creation', '', 'Choose between two Observables when subscribed.', 'iif(() => c, a$, b$)', "iif(() => isAdmin, admin$, user$)", 'Pick a data source per condition inside a switchMap.', X);
  r('using', 'creation', '', 'Create a resource with a source and dispose it on unsubscribe.', 'using(res, r => src$)', "using(() => lock.acquire(), l => work$)", 'Rare; scoped resources like web workers.', X);
  r('bindCallback', 'creation', '', 'Wrap a callback-style function into one returning an Observable.', 'f(cb)  ->  --v|', "const read = bindCallback(fs.readFile)", 'Wrap old callback APIs (geolocation, legacy SDKs).', X);
  r('bindNodeCallback', 'creation', '', 'Same for Node-style (err, value) callbacks.', 'f(err,v)  ->  --v|', "const read = bindNodeCallback(fs.readFile)", 'Rare in browsers; useful in SSR code.', X);
  r('pairs', 'creation', 'Use from(Object.entries(obj)).', 'Emit [key, value] pairs of an object.', 'pairs({a:1})  ->  (a1|)', "pairs({ a: 1, b: 2 })", 'Not used in new code.', X);
  r('scheduled', 'creation', '', 'Like from, but emissions run on a given scheduler.', 'scheduled([1,2], asyncScheduler)', "scheduled([1, 2, 3], asyncScheduler)", 'Make emissions async for UI-friendly tests.', X);
  r('animationFrames', 'creation', '', 'Emit timestamps on every animation frame.', 'raf -> --t--t--t-->', "animationFrames().pipe(takeUntilDestroyed())", 'Animations and smooth counters; unsubscribe when the component is destroyed.', X);
  r('ajax', 'creation', '', 'XHR based HTTP as an Observable (import from rxjs/ajax).', 'ajax(url)  ->  ---res|', "ajax.getJSON('/api/items')", 'Not needed in Angular: use HttpClient (it has interceptors and testing).', 'http-client');
  r('webSocket', 'creation', '', 'Create a WebSocketSubject for two-way messages (rxjs/webSocket).', 'ws  ->  m--m--m-->', "const ws = webSocket('wss://example.test/live')", 'Live feeds; wrap in a service with retry and auto-reconnect.', 'data-patterns');
  r('fromFetch', 'creation', '', 'fetch as an Observable with abort on unsubscribe (rxjs/fetch).', 'fetch  ->  ---res|', "fromFetch('/api/items')", 'Cancelable fetch outside HttpClient.', 'http-client');

  // combination
  r('combineLatest', 'combination', '', 'Emit an array of the latest value from each source whenever any emits (after all have emitted once).', 'a: --1--2---  b: ---A----B\n->  ---[1A][2A]-[2B]', "combineLatest([a$, b$]).pipe(map(([a, b]) => a + b))", 'Combine filter, sort and page streams into one view model; or toSignal of the result.', X);
  r('merge', 'combination', '', 'Interleave values from several sources as they arrive.', 'a: --1---3  b: ----2---4\n->  --1-2-3-4', "merge(click$, key$)", 'Combine several user triggers into one refresh stream.', X);
  r('concat', 'combination', '', 'Subscribe to sources one after another, in order.', 'a: --1|  b: --2|\n->  --1--2|', "concat(login$, loadProfile$)", 'Run steps in strict order.', X);
  r('zip', 'combination', '', 'Pair values by index across sources.', 'a: -1--2-3  b: --A-B\n->  --[1A]-[2B]', "zip(names$, ages$)", 'Rare; pairing parallel results by position.', X);
  r('race', 'combination', '', 'Mirror the first source that emits; ignore the rest.', 'a: ---1  b: --2\n->  --2', "race(cache$, network$)", 'First answer wins, e.g. cache versus network.', X);
  r('forkJoin', 'combination', '', 'Wait for all sources to complete, then emit the last value of each once.', 'a: -1-2|  b: --A|\n->  ----[2A]|', "forkJoin({ user: user$, orders: orders$ })", 'Load several HTTP calls in parallel for a page; use the object form.', 'http-client');
  r('combineLatestWith', 'combination', '', 'Pipeable form of combineLatest: this stream plus others.', 'a.pipe(combineLatestWith(b))', "a$.pipe(combineLatestWith(b$))", 'Add another stream into a chain.', X);
  r('mergeWith', 'combination', '', 'Pipeable merge.', 'a.pipe(mergeWith(b))', "a$.pipe(mergeWith(b$))", 'Add extra triggers to a stream.', X);
  r('concatWith', 'combination', '', 'Pipeable concat: after this completes, subscribe to the next.', 'a.pipe(concatWith(b))', "a$.pipe(concatWith(b$))", 'Append a follow-up step.', X);
  r('zipWith', 'combination', '', 'Pipeable zip.', 'a.pipe(zipWith(b))', "a$.pipe(zipWith(b$))", 'Rare.', X);
  r('raceWith', 'combination', '', 'Pipeable race.', 'a.pipe(raceWith(b))', "a$.pipe(raceWith(b$))", 'Timeout-style alternative sources.', X);
  r('startWith', 'combination', '', 'Prepend values before the source emits.', '--2-3  startWith(1)  ->  1-2-3', "valueChanges.pipe(startWith(control.value))", 'Emit the initial form value so the UI shows data before the first edit.', 'reactive-forms');
  r('endWith', 'combination', '', 'Append values after the source completes.', 'a|  endWith(9)  ->  a(9|)', "load$.pipe(endWith('done'))", 'Rare; signal completion.', X);
  r('withLatestFrom', 'combination', '', 'On each source emission, add the latest value of other streams (does not trigger on them).', 'a: --1---2  b: -A--B\n->  --[1A]-[2B]', "save$.pipe(withLatestFrom(formValue$))", 'Combine an action with current state, e.g. click Save with latest form value.', X);
  r('combineLatestAll', 'combination', '', 'Collect inner Observables then combineLatest them.', 'higher-order -> combineLatest', "of(a$, b$).pipe(combineLatestAll())", 'Dynamic list of streams.', X);
  r('combineAll', 'combination', 'Use combineLatestAll.', 'Old name of combineLatestAll.', 'same', "of(a$, b$).pipe(combineAll())", 'Replace in old code.', X);
  r('concatAll', 'combination', '', 'Flatten higher-order Observable, one inner at a time in order.', 'ordered flatten', "of(a$, b$).pipe(concatAll())", 'Rare; usually concatMap.', X);
  r('mergeAll', 'combination', '', 'Flatten higher-order Observable, all inners at once (optional concurrency).', 'parallel flatten', "of(a$, b$).pipe(mergeAll(2))", 'Rare; usually mergeMap.', X);
  r('switchAll', 'combination', '', 'Flatten, switching to the newest inner and cancelling the previous one.', 'latest wins', "events$.pipe(map(toRequest), switchAll())", 'Rare; usually switchMap.', X);
  r('exhaustAll', 'combination', '', 'Flatten, ignoring new inners while one is still running.', 'first wins', "clicks$.pipe(map(save), exhaustAll())", 'Rare; usually exhaustMap.', X);
  r('exhaust', 'combination', 'Use exhaustAll.', 'Old name of exhaustAll.', 'same', "clicks$.pipe(map(save), exhaust())", 'Replace in old code.', X);
  r('zipAll', 'combination', '', 'Collect inners then zip them.', 'zip of inners', "of(a$, b$).pipe(zipAll())", 'Rare.', X);
  r('onErrorResumeNext', 'combination', '', 'Continue with next source when one errors or completes, ignoring errors (function form).', 'a X  b  ->  a b', "onErrorResumeNext(a$, b$)", 'Best-effort fallbacks.', X);
  r('onErrorResumeNextWith', 'combination', '', 'Pipeable form that moves to the next source on error or completion.', 'a.pipe(onErrorResumeNextWith(b))', "a$.pipe(onErrorResumeNextWith(b$))", 'Best-effort fallbacks inside a pipe.', X);

  // transformation
  r('map', 'transformation', '', 'Transform each value with a function.', '--1--2  map(x=>x*10)  ->  --10--20', "http.get('/api/u').pipe(map(r => r.name))", 'Shape API data into view models.', X);
  r('mapTo', 'transformation', 'Use map(() => value).', 'Replace every value with a constant.', '--x--x  mapTo(1)  ->  --1--1', "clicks$.pipe(mapTo(1))", 'Replace in old code.', X);
  r('pluck', 'transformation', 'Use map(x => x.prop) or optional chaining.', 'Extract a nested property by path.', '--{a:1}  pluck(a)  ->  --1', "user$.pipe(pluck('name'))", 'Replace in old code; map is type safe.', X);
  r('switchMap', 'transformation', '', 'Map to an inner Observable and cancel the previous inner on each new value.', 'src: --a---b\n->  --A1--B1B2', "search$.pipe(switchMap(q => http.get('/api/s?q=' + q)))", 'Type-ahead search and route-param loading: new input cancels the old request. Safe for reads, risky for writes.', X);
  r('mergeMap', 'transformation', '', 'Map to inner Observables and run them all in parallel (optional concurrency limit).', 'src: -a-b\n->  -A-AB-B', "ids$.pipe(mergeMap(id => http.get('/api/i/' + id), 4))", 'Parallel requests with a limit; order not guaranteed.', X);
  r('flatMap', 'transformation', 'Use mergeMap.', 'Alias of mergeMap.', 'same as mergeMap', "src$.pipe(flatMap(f))", 'Replace in old code.', X);
  r('concatMap', 'transformation', '', 'Map to inners and run them one at a time, preserving order.', 'queue order', "saves$.pipe(concatMap(s => http.post('/api/s', s)))", 'Writes where order matters, e.g. save queue.', X);
  r('exhaustMap', 'transformation', '', 'Map to an inner and ignore new source values until it finishes.', 'ignore while busy', "submit$.pipe(exhaustMap(() => http.post('/api/o', body)))", 'Prevent double submit on a button.', X);
  r('concatMapTo', 'transformation', 'Use concatMap(() => inner).', 'concatMap to a fixed inner.', 'same', "clicks$.pipe(concatMapTo(x$))", 'Replace in old code.', X);
  r('mergeMapTo', 'transformation', 'Use mergeMap(() => inner).', 'mergeMap to a fixed inner.', 'same', "clicks$.pipe(mergeMapTo(x$))", 'Replace in old code.', X);
  r('switchMapTo', 'transformation', 'Use switchMap(() => inner).', 'switchMap to a fixed inner.', 'same', "clicks$.pipe(switchMapTo(x$))", 'Replace in old code.', X);
  r('scan', 'transformation', '', 'Running accumulator that emits every intermediate result.', '--1--2--3  scan(+)  ->  --1--3--6', "actions$.pipe(scan((state, a) => reduce(state, a), init))", 'Build a mini store: actions in, state out.', X);
  r('mergeScan', 'transformation', '', 'scan where the accumulator function returns an Observable.', 'async scan', "src$.pipe(mergeScan((acc, v) => of(acc + v), 0))", 'Rare; async accumulation.', X);
  r('switchScan', 'transformation', '', 'scan where the accumulator returns an Observable, switching to the newest.', 'async scan, latest wins', "src$.pipe(switchScan((acc, v) => of(acc + v), 0))", 'Rare; new in RxJS 7.', X);
  r('buffer', 'transformation', '', 'Collect values into arrays, emitting when a notifier emits.', 'a:-1-2-3-4  n:---n---n\n->  ---[12]---[34]', "src$.pipe(buffer(flush$))", 'Batch events and send once.', X);
  r('bufferCount', 'transformation', '', 'Collect N values into arrays.', '1,2,3,4  bufferCount(2)  ->  [12][34]', "src$.pipe(bufferCount(10))", 'Batch logging.', X);
  r('bufferTime', 'transformation', '', 'Collect values into arrays every N ms.', 'time windows -> arrays', "events$.pipe(bufferTime(1000))", 'Batch analytics events each second.', X);
  r('bufferToggle', 'transformation', '', 'Collect values between an opening and closing notifier.', 'open ... close -> array', "src$.pipe(bufferToggle(open$, () => close$))", 'Rare.', X);
  r('bufferWhen', 'transformation', '', 'Collect values until a dynamically created closing Observable emits.', 'closing factory -> array', "src$.pipe(bufferWhen(() => timer(1000)))", 'Rare.', X);
  r('window', 'transformation', '', 'Like buffer, but emits Observables instead of arrays.', 'notifier -> inner streams', "src$.pipe(window(n$))", 'Rare.', X);
  r('windowCount', 'transformation', '', 'Emit inner Observables of N values each.', 'count -> inner streams', "src$.pipe(windowCount(3))", 'Rare.', X);
  r('windowTime', 'transformation', '', 'Emit inner Observables per time span.', 'time -> inner streams', "src$.pipe(windowTime(1000))", 'Rare.', X);
  r('windowToggle', 'transformation', '', 'Emit inner Observables between open and close signals.', 'open/close -> inner', "src$.pipe(windowToggle(o$, () => c$))", 'Rare.', X);
  r('windowWhen', 'transformation', '', 'Emit inner Observables closed by a factory Observable.', 'factory -> inner', "src$.pipe(windowWhen(() => timer(1000)))", 'Rare.', X);
  r('groupBy', 'transformation', '', 'Split a stream into grouped Observables by key.', 'by key -> GroupedObservable', "orders$.pipe(groupBy(o => o.status))", 'Group events by id before mergeMap.', X);
  r('pairwise', 'transformation', '', 'Emit the previous and current value as a pair.', '1-2-3  ->  --[1,2][2,3]', "scroll$.pipe(pairwise())", 'Detect direction or compute change.', X);
  r('expand', 'transformation', '', 'Recursively map each emitted value to a new Observable and emit everything.', 'recursion', "page$.pipe(expand(p => p.next ? load(p.next) : EMPTY))", 'Follow pagination links until the last page.', 'data-patterns');
  r('toArray', 'transformation', '', 'Collect all values into one array when the source completes.', '1-2-3|  ->  ------[123]|', "of(1, 2, 3).pipe(toArray())", 'Turn a finite stream into a list.', X);
  r('materialize', 'transformation', '', 'Turn next, error, complete into Notification objects.', 'events -> notifications', "src$.pipe(materialize())", 'Logging every event type.', X);
  r('dematerialize', 'transformation', '', 'Reverse of materialize.', 'notifications -> events', "notes$.pipe(dematerialize())", 'Rare.', X);

  // filtering
  r('filter', 'filtering', '', 'Let only values that pass a predicate through.', '1-2-3-4  filter(even)  ->  --2---4', "valid$.pipe(filter(Boolean))", 'Ignore empty search text or null values.', X);
  r('take', 'filtering', '', 'Take the first N values then complete.', '1-2-3-4  take(2)  ->  1-2|', "route$.pipe(take(1))", 'One-shot reads; limit polling attempts.', X);
  r('takeLast', 'filtering', '', 'Emit only the last N values when the source completes.', '1-2-3|  takeLast(2)  ->  ---(23|)', "src$.pipe(takeLast(2))", 'Rare.', X);
  r('takeUntil', 'filtering', '', 'Complete when a notifier emits.', 'src  n:--n  ->  completes at n', "data$.pipe(takeUntil(destroy$))", 'Older unsubscribe pattern; prefer takeUntilDestroyed().', I);
  r('takeWhile', 'filtering', '', 'Take values while the predicate is true, then complete.', '1-2-3-4  <3  ->  1-2|', "poll$.pipe(takeWhile(s => !s.done, true))", 'Poll until a job reaches a final state.', X);
  r('skip', 'filtering', '', 'Skip the first N values.', '1-2-3  skip(1)  ->  --2-3', "control.valueChanges.pipe(skip(1))", 'Ignore the initial replayed value.', X);
  r('skipLast', 'filtering', '', 'Skip the last N values.', 'skipLast(1)', "src$.pipe(skipLast(1))", 'Rare.', X);
  r('skipUntil', 'filtering', '', 'Skip values until a notifier emits.', 'ignore until n', "src$.pipe(skipUntil(ready$))", 'Ignore events until the app is ready.', X);
  r('skipWhile', 'filtering', '', 'Skip values while the predicate is true.', 'skip while true', "src$.pipe(skipWhile(v => v < 3))", 'Rare.', X);
  r('first', 'filtering', '', 'Emit the first value (or first matching) then complete; errors if none.', '1-2-3  first()  ->  1|', "route$.pipe(first())", 'Prefer take(1) if an empty source is possible; or firstValueFrom for Promises.', X);
  r('last', 'filtering', '', 'Emit the last value when the source completes; errors if empty.', '1-2-3|  ->  ---3|', "src$.pipe(last())", 'Final result of a progress stream.', X);
  r('single', 'filtering', '', 'Emit the only value matching; error if none or many.', 'exactly one', "src$.pipe(single(v => v.id === 1))", 'Assertions in tests.', X);
  r('elementAt', 'filtering', '', 'Emit only the value at an index.', 'elementAt(2)', "src$.pipe(elementAt(2))", 'Rare.', X);
  r('distinct', 'filtering', '', 'Emit values not seen before (optionally by key).', '1-1-2-1  ->  1---2', "ids$.pipe(distinct())", 'De-duplicate ids; memory grows, so use flush notifier for long streams.', X);
  r('distinctUntilChanged', 'filtering', '', 'Skip a value equal to the previous one.', '1-1-2-2-1  ->  1---2---1', "query$.pipe(distinctUntilChanged())", 'Avoid repeated requests when input is unchanged. Signals do this by default.', X);
  r('distinctUntilKeyChanged', 'filtering', '', 'distinctUntilChanged comparing one property.', 'by key', "user$.pipe(distinctUntilKeyChanged('id'))", 'React only when an id changes.', X);
  r('debounceTime', 'filtering', '', 'Emit a value only after a quiet period.', '-a-b-c----  debounce 3  ->  ------c', "input.valueChanges.pipe(debounceTime(300))", 'Search boxes: wait until the user stops typing.', X);
  r('debounce', 'filtering', '', 'Like debounceTime but the quiet period comes from an Observable.', 'dynamic duration', "src$.pipe(debounce(() => timer(300)))", 'Variable debounce.', X);
  r('throttleTime', 'filtering', '', 'Emit a value, then ignore values for N ms.', 'rate limit (leading)', "scroll$.pipe(throttleTime(100))", 'Limit scroll or resize handlers.', X);
  r('throttle', 'filtering', '', 'Rate limit with a duration Observable.', 'dynamic throttle', "src$.pipe(throttle(() => interval(100)))", 'Variable throttle.', X);
  r('auditTime', 'filtering', '', 'After a value, wait N ms then emit the latest value.', 'trailing rate limit', "move$.pipe(auditTime(16))", 'Smooth pointer or drag events per frame.', X);
  r('audit', 'filtering', '', 'auditTime with an Observable duration.', 'dynamic audit', "src$.pipe(audit(() => animationFrames()))", 'Sample once per frame.', X);
  r('sample', 'filtering', '', 'Emit the latest value whenever a notifier emits.', 'latest on tick', "value$.pipe(sample(tick$))", 'Periodic snapshots.', X);
  r('sampleTime', 'filtering', '', 'Emit the latest value every N ms.', 'latest every N ms', "value$.pipe(sampleTime(1000))", 'Periodic snapshots.', X);
  r('ignoreElements', 'filtering', '', 'Ignore all values, keep only complete or error.', '1-2-3|  ->  ------|', "save$.pipe(ignoreElements())", 'Wait for completion only.', X);
  r('partition', 'filtering', '', 'Split a source into two Observables by predicate (function form).', '[matches, rest]', "const [even$, odd$] = partition(src$, n => n % 2 === 0)", 'Rare; splitting one source in two.', X);

  // conditional
  r('defaultIfEmpty', 'conditional', '', 'Emit a default if the source completes without values.', '|  ->  (d|)', "find$.pipe(defaultIfEmpty(null))", 'Provide a fallback when nothing matched.', X);
  r('every', 'conditional', '', 'Emit true if all values pass, else false.', 'all pass?', "src$.pipe(every(v => v > 0))", 'Validate a finite stream.', X);
  r('find', 'conditional', '', 'Emit the first value that passes a predicate, then complete.', 'first match', "items$.pipe(find(i => i.id === id))", 'Look up an item in a stream.', X);
  r('findIndex', 'conditional', '', 'Emit the index of the first match.', 'index of match', "src$.pipe(findIndex(v => v > 2))", 'Rare.', X);
  r('isEmpty', 'conditional', '', 'Emit true if the source completes with no values.', 'empty?', "src$.pipe(isEmpty())", 'Check a finished stream for results.', X);
  r('sequenceEqual', 'conditional', '', 'Compare two streams and emit true or false when both complete.', 'a vs b', "a$.pipe(sequenceEqual(b$))", 'Tests.', X);

  // error
  r('catchError', 'error', '', 'Handle an error by returning a replacement Observable (or rethrow).', '--1--X  ->  --1--(fallback|)', "http.get(u).pipe(catchError(() => of([])))", 'Per-request fallback. Put it on the inner stream so the outer stream survives.', 'http-client');
  r('retry', 'error', '', 'Resubscribe on error N times, or with a delay config.', '--X  retry(2)  ->  retries', "http.get(u).pipe(retry({ count: 3, delay: 1000 }))", 'Retry idempotent GETs with back-off; never blindly retry POST.', 'http-client');
  r('retryWhen', 'error', 'Use retry({ delay }).', 'Retry using a notifier stream.', 'custom retry', "src$.pipe(retryWhen(e => e.pipe(delay(1000))))", 'Replace with retry({ delay: ... }).', X);
  r('throwIfEmpty', 'error', '', 'Throw an error if the source completes with no values.', '|  ->  X', "src$.pipe(throwIfEmpty(() => new Error('none')))", 'Assert a resolver found data.', 'routing-advanced');
  r('timeout', 'error', '', 'Error (or switch to a fallback) if the source is too slow.', '--(slow)  ->  X', "http.get(u).pipe(timeout(5000))", 'Fail slow requests so the UI can react.', 'http-client');
  r('timeoutWith', 'error', 'Use timeout({ first, with }).', 'Switch to another source on timeout.', 'fallback on timeout', "src$.pipe(timeoutWith(1000, other$))", 'Replace with timeout config.', X);
  r('repeat', 'error', '', 'Resubscribe after completion N times (or with a delay config).', 'a|  repeat(2) -> aa|', "ping$.pipe(repeat({ delay: 5000 }))", 'Polling that restarts after each completed request.', X);
  r('repeatWhen', 'error', 'Use repeat({ delay }).', 'Repeat with a notifier stream.', 'custom repeat', "src$.pipe(repeatWhen(n => n.pipe(delay(1000))))", 'Replace with repeat config.', X);

  // utility
  r('tap', 'utility', '', 'Run a side effect for each notification without changing values.', 'passes through', "src$.pipe(tap(v => console.log(v)))", 'Logging, setting a loading flag; keep it light.', X);
  r('delay', 'utility', '', 'Shift every value in time.', '-a-b  delay 2  ->  ---a-b', "of(data).pipe(delay(500))", 'Simulate latency in playgrounds and tests.', X);
  r('delayWhen', 'utility', '', 'Delay each value by a duration Observable.', 'dynamic delay', "src$.pipe(delayWhen(v => timer(v * 100)))", 'Rare.', X);
  r('finalize', 'utility', '', 'Run a callback on complete, error or unsubscribe.', 'cleanup', "load$.pipe(finalize(() => this.loading.set(false)))", 'Reset a loading flag whatever the outcome.', X);
  r('timeInterval', 'utility', '', 'Wrap each value with the time since the previous one.', 'values with gap', "src$.pipe(timeInterval())", 'Debug timing.', X);
  r('timestamp', 'utility', '', 'Wrap each value with a timestamp.', 'value + time', "src$.pipe(timestamp())", 'Logging.', X);
  r('observeOn', 'utility', '', 'Re-emit values on a given scheduler.', 'emit on scheduler', "src$.pipe(observeOn(asapScheduler))", 'Rare; change emission timing.', X);
  r('subscribeOn', 'utility', '', 'Subscribe to the source on a given scheduler.', 'subscribe on scheduler', "src$.pipe(subscribeOn(asyncScheduler))", 'Rare.', X);
  r('toPromise (method)', 'utility', 'Use firstValueFrom or lastValueFrom.', 'Observable method that returned a Promise of the last value.', 'src -> Promise', "const v = await src$.toPromise();", 'Do not use; removed in RxJS 8.', X);
  r('firstValueFrom', 'utility', '', 'Promise of the first value (rejects with EmptyError if none).', 'src -> Promise(first)', "const user = await firstValueFrom(user$);", 'Use inside async functions, e.g. guards or resolvers; has a default option.', X);
  r('lastValueFrom', 'utility', '', 'Promise of the last value when the source completes.', 'src -> Promise(last)', "const done = await lastValueFrom(upload$);", 'Await a finite HTTP stream.', X);
  r('pipe', 'utility', '', 'Compose functions left to right (also the Observable method).', 'pipe(f, g)', "const fn = pipe(map(x => x + 1), filter(Boolean))", 'Reusable operator chains in utility files.', X);
  r('identity', 'utility', '', 'Returns its argument unchanged.', 'x -> x', "src$.pipe(map(identity))", 'Default projection.', X);
  r('noop', 'utility', '', 'A function that does nothing.', 'void', "subscribe({ error: noop })", 'Rare; silence a callback.', X);
  r('isObservable', 'utility', '', 'Check whether a value is an RxJS Observable.', 'boolean', "isObservable(x)", 'Guards and resolvers accepting Observable or value.', X);
  r('config', 'utility', '', 'Global RxJS settings (onUnhandledError, onStoppedNotification).', 'global config', "config.onUnhandledError = e => log(e)", 'Global error logging hook.', X, 'const');

  // multicasting
  r('share', 'multicasting', '', 'Share one subscription to the source among many subscribers; resets when refcount hits zero (configurable).', 'src shared', "http.get(u).pipe(share())", 'Avoid duplicate requests when several subscribers use the same stream.', X);
  r('shareReplay', 'multicasting', '', 'Share and replay the last N values to late subscribers.', 'shared + replay', "http.get(u).pipe(shareReplay({ bufferSize: 1, refCount: true }))", 'Cache a config call in a service. Set refCount to avoid leaks.', 'data-patterns');
  r('connect', 'multicasting', '', 'Share a source with a selector function, then merge branches.', 'selector sharing', "src$.pipe(connect(s => merge(s.pipe(take(1)), s.pipe(skip(1)))))", 'Rare; one subscription for several branches.', X);
  r('connectable', 'multicasting', '', 'Create a ConnectableObservable you start manually with connect().', 'manual start', "const c = connectable(src$); c.connect();", 'Rare.', X);
  r('multicast', 'multicasting', 'Use share, connect or connectable.', 'Old multicasting through a Subject.', 'legacy', "src$.pipe(multicast(new Subject()))", 'Replace in old code.', X);
  r('publish', 'multicasting', 'Use share or connect.', 'Old multicast with a Subject.', 'legacy', "src$.pipe(publish())", 'Replace in old code.', X);
  r('publishBehavior', 'multicasting', 'Use share with a BehaviorSubject connector.', 'Old multicast with a BehaviorSubject.', 'legacy', "src$.pipe(publishBehavior(0))", 'Replace in old code.', X);
  r('publishLast', 'multicasting', 'Use share with an AsyncSubject connector.', 'Old multicast with an AsyncSubject.', 'legacy', "src$.pipe(publishLast())", 'Replace in old code.', X);
  r('publishReplay', 'multicasting', 'Use shareReplay.', 'Old multicast with a ReplaySubject.', 'legacy', "src$.pipe(publishReplay(1), refCount())", 'Replace with shareReplay.', X);
  r('refCount', 'multicasting', 'Use share.', 'Auto connect and disconnect for a ConnectableObservable.', 'legacy', "c$.pipe(refCount())", 'Replace in old code.', X);

  // math
  r('count', 'math', '', 'Emit the number of values when the source completes.', '1-2-3|  ->  ---3|', "items$.pipe(count())", 'Counting a finite stream.', X);
  r('max', 'math', '', 'Emit the largest value when the source completes.', '1-5-3|  ->  ---5|', "nums$.pipe(max())", 'Rare.', X);
  r('min', 'math', '', 'Emit the smallest value when the source completes.', '4-2-3|  ->  ---2|', "nums$.pipe(min())", 'Rare.', X);
  r('reduce', 'math', '', 'Accumulate all values and emit only the final result on completion.', '1-2-3|  reduce(+)  ->  ---6|', "nums$.pipe(reduce((a, n) => a + n, 0))", 'Final total of a finite stream; use scan for running totals.', X);

  // subject
  r('Subject', 'subject', '', 'Observable and Observer in one: multicasts values pushed with next().', 's.next(1)  ->  all subscribers see 1', "const s = new Subject<string>(); s.next('x');", 'Event bus inside a service. Expose asObservable(), not the Subject.', X, 'class');
  r('BehaviorSubject', 'subject', '', 'Subject that holds a current value and replays it to new subscribers.', 'initial 0, new subscriber gets latest', "const user$ = new BehaviorSubject<User | null>(null);", 'Classic state holder; signals now cover most cases.', 'state-services', 'class');
  r('ReplaySubject', 'subject', '', 'Subject that replays the last N values (optionally within a time window).', 'new subscriber gets N values', "new ReplaySubject<number>(3)", 'Late subscribers need recent history.', X, 'class');
  r('AsyncSubject', 'subject', '', 'Emits only the last value, and only when completed.', 'last value on complete', "const a = new AsyncSubject<number>();", 'Rare.', X, 'class');
  r('WebSocketSubject', 'subject', '', 'Subject returned by webSocket() for sending and receiving.', 'two-way', "ws.next({ type: 'ping' })", 'Real-time channels.', 'data-patterns', 'class');
  r('ConnectableObservable', 'subject', 'Use connectable() or share().', 'Observable that starts on connect(); old multicast result.', 'legacy', "c.connect()", 'Replace in old code.', X, 'class');

  // scheduler
  r('asyncScheduler', 'scheduler', '', 'Run work with setInterval or setTimeout (macrotask).', 'async', "scheduled([1,2], asyncScheduler)", 'Default for time operators.', X, 'const');
  r('asapScheduler', 'scheduler', '', 'Run work on the microtask queue.', 'microtask', "observeOn(asapScheduler)", 'Run after current sync code.', X, 'const');
  r('queueScheduler', 'scheduler', '', 'Run work synchronously, queued to avoid recursion.', 'sync queue', "observeOn(queueScheduler)", 'Rare.', X, 'const');
  r('animationFrameScheduler', 'scheduler', '', 'Run work on requestAnimationFrame.', 'raf', "observeOn(animationFrameScheduler)", 'Smooth UI updates.', X, 'const');
  r('VirtualTimeScheduler', 'scheduler', '', 'Fake time for tests; the base of TestScheduler.', 'virtual time', "new VirtualTimeScheduler()", 'Test code that uses delays without waiting.', 'unit-testing', 'class');
  r('TestScheduler', 'scheduler', '', 'Marble-testing helper (import from rxjs/testing).', 'marble tests', "new TestScheduler((a, e) => expect(a).toEqual(e))", 'Test stream timing with marble strings.', 'unit-testing', 'class');
  r('Scheduler', 'scheduler', '', 'Base class describing schedulers.', 'class', "Scheduler", 'Not used directly.', X, 'class');

  // type
  r('Observable', 'type', '', 'The core type: a lazy push collection you subscribe to.', 'cold until subscribe', "new Observable(sub => { sub.next(1); sub.complete(); })", 'Return type of HttpClient and Router events.', X, 'class');
  r('Subscription', 'type', '', 'Handle returned by subscribe(); call unsubscribe() to stop.', 'unsubscribe', "const s = src$.subscribe(); s.unsubscribe();", 'Prefer takeUntilDestroyed and the async pipe over manual handling.', I, 'class');
  r('Subscriber', 'type', '', 'Observer plus Subscription used inside new Observable().', 'class', "new Observable(sub => sub.next(1))", 'Custom Observables.', X, 'class');
  r('Notification', 'type', '', 'Object describing next, error or complete (from materialize).', 'class', "Notification.createNext", 'Rare.', X, 'class');
  r('NotificationKind', 'type', 'Use the string kinds N, E, C.', 'Enum for notification kind.', 'enum', "NotificationKind.NEXT", 'Replace in old code.', X, 'enum');
  r('Observer', 'type', '', 'Interface with next, error, complete callbacks.', 'interface', "{ next: v => {}, error: e => {}, complete: () => {} }", 'Pass an object to subscribe().', X, 'interface');
  r('OperatorFunction', 'type', '', 'Type: function from Observable of T to Observable of R.', 'type', "const op: OperatorFunction<number, string> = map(String)", 'Typing custom operators.', X, 'interface');
  r('MonoTypeOperatorFunction', 'type', '', 'Operator that keeps the same value type.', 'type', "const f: MonoTypeOperatorFunction<number> = filter(Boolean)", 'Typing reusable filters.', X, 'interface');
  r('ObservableInput', 'type', '', 'Anything RxJS accepts as a source: Observable, Promise, array, iterable.', 'type', "from(x as ObservableInput<number>)", 'Typing helper parameters.', X, 'type-alias');
  r('Unsubscribable / SubscriptionLike', 'type', '', 'Minimal interfaces for things with unsubscribe().', 'interface', "const s: Unsubscribable = src$.subscribe()", 'Typing stored subscriptions.', X, 'interface');
  r('EmptyError', 'type', '', 'Error from first, last or firstValueFrom on an empty source.', 'error class', "firstValueFrom(src$, { defaultValue: null })", 'Handle by passing defaultValue.', X, 'interface');
  r('TimeoutError', 'type', '', 'Error thrown by timeout.', 'error class', "catchError(e => e instanceof TimeoutError ? retry$ : throwError(() => e))", 'Tell timeouts from HTTP errors.', X, 'interface');
  r('ArgumentOutOfRangeError / NotFoundError / SequenceError', 'type', '', 'Errors from elementAt, find (single), and single.', 'error classes', "single() -> NotFoundError", 'Rare.', X, 'interface');
  r('ObjectUnsubscribedError', 'type', '', 'Error when using a Subject after it was unsubscribed.', 'error class', "subject.unsubscribe(); subject.next(1)", 'Indicates a lifecycle bug.', X, 'interface');
  r('UnsubscriptionError', 'type', '', 'Aggregates errors thrown while unsubscribing.', 'error class', "UnsubscriptionError", 'Rare.', X, 'interface');
  r('async / asap / queue / animationFrame', 'scheduler', '', 'Short const aliases of the four schedulers (async, asap, queue, animationFrame).', 'aliases', "import { asyncScheduler } from 'rxjs'", 'Prefer the full names for clarity.', X, 'const');

  BOOK.add({
    id: 'ref-rxjs', part: 20, order: 11, icon: '🔀', minutes: 30,
    title: 'RxJS operators & functions',
    tagline: 'Every RxJS 7.8 creation function, operator, subject and scheduler, with a marble line, an example and an Angular use.',
    summary: 'A catalog of the RxJS 7.8 public API, filterable by kind (creation, transformation, filtering, combination, error, utility, multicasting, conditional, math, subject, scheduler, type) and by deprecated status. Angular itself uses RxJS in HttpClient, the Router, form <code>valueChanges</code> and the interop helpers, even though signals now handle most UI state.',
    analogy: 'Streams are pipes with valves. Creation functions are taps, operators are the fittings (filters, mixers, splitters), and subscribe() is opening the tap at the other end. Nothing flows until someone subscribes.',
    points: [
      'Observables are lazy and can emit many values over time; signals hold one current value. Use signals for state, RxJS for events and async flows.',
      'Pick the flattening operator by intent: switchMap (latest wins), concatMap (in order), mergeMap (parallel), exhaustMap (ignore while busy).',
      'Always end subscriptions: async pipe, toSignal, or takeUntilDestroyed.',
      'Put catchError on the inner request so one failure does not kill the outer stream.',
      'Several older operators are deprecated in 7.x (mapTo, pluck, flatMap, publish family, retryWhen and others). The catalog marks them.',
    ],
    read: [
      { h: 'How to read a marble line', p: '<p>Marble diagrams draw time left to right. A dash is a tick of time, letters or digits are values, <code>|</code> is completion, and <code>X</code> is an error. Our lines are text sketches, not exact timing. For example <code>--1--2--3|</code> means three values and then complete.</p>' },
      { h: 'Choosing a flattening operator', p: '<table><tr><th>Operator</th><th>Behaviour</th><th>Use for</th></tr><tr><td>switchMap</td><td>Cancel previous inner</td><td>Search, route params (reads)</td></tr><tr><td>concatMap</td><td>One at a time, in order</td><td>Save queue</td></tr><tr><td>mergeMap</td><td>All in parallel</td><td>Independent calls with a concurrency limit</td></tr><tr><td>exhaustMap</td><td>Ignore while busy</td><td>Submit buttons</td></tr></table>' },
      { h: 'RxJS and signals together', p: '<p>Use <code>toSignal(obs$)</code> to read a stream in a template, <code>toObservable(signal)</code> to feed a signal into a pipe, and <code>takeUntilDestroyed()</code> to unsubscribe when a component or service is destroyed. For simple HTTP reads <code>httpResource</code> or <code>resource</code> may replace a whole pipe.</p>' },
      { h: 'Deprecations to know', p: '<p>In 7.x these are deprecated and planned for removal in 8: <code>mapTo</code>, <code>pluck</code>, <code>flatMap</code>, <code>concatMapTo</code>, <code>mergeMapTo</code>, <code>switchMapTo</code>, <code>exhaust</code>, <code>combineAll</code>, <code>retryWhen</code>, <code>repeatWhen</code>, <code>timeoutWith</code>, <code>multicast</code>, <code>publish*</code>, <code>refCount</code>, <code>ConnectableObservable</code>, <code>toPromise()</code>, <code>empty()</code>, <code>never()</code>, <code>pairs</code>, and the operator forms of <code>concat</code>, <code>merge</code>, <code>zip</code>, <code>race</code>, <code>combineLatest</code> and <code>partition</code> from <code>rxjs/operators</code>. Also deprecated: passing a scheduler or result selector to creation functions, and subscribe with three callbacks. Confirm each on rxjs.dev for your installed version.</p>' },
    ],
    terms: [
      ['Observable', 'A lazy producer of zero or more values over time.'],
      ['Subscription', 'The running connection to an Observable; unsubscribe to stop it.'],
      ['Operator', 'A function that takes an Observable and returns a new one.'],
      ['Cold / hot', 'Cold Observables start per subscriber; hot ones share a running source.'],
      ['Higher-order Observable', 'An Observable that emits other Observables; flattened by switchAll, mergeAll and friends.'],
      ['Marble diagram', 'A text or drawn timeline of emissions used to explain operators.'],
      ['Scheduler', 'Decides when emissions run (sync, microtask, macrotask, animation frame).'],
      ['Multicasting', 'Sharing one source execution among many subscribers (share, shareReplay).'],
    ],
    links: [['RxJS documentation', 'https://rxjs.dev'], ['Operator decision tree', 'https://rxjs.dev/operator-decision-tree'], ['Angular RxJS interop', 'https://angular.dev/ecosystem/rxjs-interop']],
    related: ['rxjs', 'rxjs-interop', 'data-patterns'],
    playground: [
      {
        title: 'Real operators in action',
        desc: 'Runs real RxJS operators and shows the output lines. Compare switchMap-style cancelling with concatMap ordering.',
        try: ['Change concatMap to mergeMap and watch the order.', 'Change the bufferCount size.', 'Add a filter before scan.'],
        code: `import { Component, signal } from '@angular/core';
import { from, of, timer, combineLatest } from 'rxjs';
import { map, filter, scan, take, concatMap, delay, bufferCount, startWith, distinctUntilChanged } from 'rxjs/operators';

@Component({
  selector: 'app-root',
  template: \`
    <h3>RxJS output</h3>
    @for (l of lines(); track $index) { <div>{{ l }}</div> }
  \`,
})
export class App {
  lines = signal<string[]>([]);
  log(s: string) { this.lines.update(l => [...l, s]); }

  constructor() {
    from([1, 2, 3, 4, 5, 6]).pipe(
      filter(n => n % 2 === 0),
      map(n => n * 10),
      scan((sum, n) => sum + n, 0)
    ).subscribe(v => this.log('scan total: ' + v));

    from([1, 2, 3, 4, 5]).pipe(bufferCount(2))
      .subscribe(b => this.log('bufferCount: [' + b.join(',') + ']'));

    from(['a', 'b', 'c']).pipe(
      concatMap(x => of(x.toUpperCase()).pipe(delay(100)))
    ).subscribe(v => this.log('concatMap: ' + v));

    of(1, 1, 2, 2, 3).pipe(distinctUntilChanged(), startWith(0))
      .subscribe(v => this.log('distinct: ' + v));

    combineLatest([timer(0, 100).pipe(take(3)), timer(50, 150).pipe(take(2))])
      .subscribe(([a, b]) => this.log('combineLatest: ' + a + ' and ' + b));
  }
}`,
      },
    ],
    quiz: [
      { q: 'A search box should cancel the previous request when the user types again. Which operator?', a: ['mergeMap', 'switchMap', 'concatMap'], c: 1, why: 'switchMap unsubscribes from the previous inner Observable, which cancels the HTTP request.' },
      { q: 'A Save button must ignore extra clicks while a save is running. Which operator?', a: ['exhaustMap', 'switchMap', 'mergeAll'], c: 0, why: 'exhaustMap ignores new source values until the current inner completes.' },
      { q: 'Which is the replacement for the deprecated toPromise()?', a: ['firstValueFrom / lastValueFrom', 'from(promise)', 'defer()'], c: 0, why: 'toPromise is deprecated; the new functions make the first or last choice explicit.' },
      { q: 'What does withLatestFrom do?', a: ['Triggers when the other stream emits', 'Adds the latest value of another stream when the source emits', 'Waits for both to complete'], c: 1, why: 'Only the source triggers output; the other stream just supplies its most recent value.' },
      { q: 'Which operator caches the last HTTP result for late subscribers?', a: ['share()', 'shareReplay({ bufferSize: 1, refCount: true })', 'tap()'], c: 1, why: 'shareReplay replays the last value; refCount avoids keeping the source alive forever.' },
    ],
    catalog: {
      intro: 'Search for an operator or function; filter by <b>kind</b> or <b>deprecated</b> status. Marble lines are sketches, not exact timings.',
      groupBy: 'kind',
      filters: ['kind', 'dep'],
      filterLabels: { kind: 'Kind', dep: 'Status' },
      fields: [['purpose', 'What it does'], ['marble', 'Marble sketch'], ['ng', 'Angular use'], ['replace', 'Use instead']],
      note: 'Based on the RxJS 7.8 export list. Items marked Deprecated are planned for removal in 8; confirm details on rxjs.dev for your version. Some functions (ajax, webSocket, fromFetch, TestScheduler) live in separate entry points such as <code>rxjs/ajax</code>.',
      items: rx,
    },
  });
})();
